import type { z } from "zod";

type Issue = z.core.$ZodRawIssue;

/**
 * Field labels the API sets with `label:"..."` on its request structs, keyed by
 * JSON field name. Only labels the fallback in fieldLabel wouldn't produce are
 * listed, so change them together with the API's tags.
 *
 * Why a map keyed by field name rather than a label on each schema: Zod hands
 * the error map the schema that raised the issue (issue.schema), so a registry
 * keyed by schema would work, but a label belongs to the field, not to the
 * schema in it. DateSchema is one instance under starts_on, ends_on and
 * enrolled_on, each with its own label, and the API keys labels by field the
 * same way. .meta() would also put a `label` key into the generated OpenAPI
 * spec. Where a field needs wording of its own in one request, its schema
 * carries the message, which Zod prefers to this map.
 */
const FIELD_LABELS: Record<string, string> = {
  academic_term_id: "Term",
  program_level_id: "Level",
  is_active: "Active",
  is_lead: "Lead",
  logo_url: "Logo URL",
  starts_on: "Start date",
  ends_on: "End date",
  ended_on: "End date",
  enrolled_on: "Enrollment date",
  due_on: "Due date",
  late_policy: "Late work",
  late_penalty_percent: "Late penalty",
  late_until_on: "Late work until",
  late_until_time: "Late work until (time)",
  // The API checks each item of these lists against the allowed values, so its
  // label names one item: "Choose a valid role".
  roles: "Role",
  permissions: "Permission",
};

/**
 * The label for the field at path: its last named key, from FIELD_LABELS or
 * else sentence-cased like the API's humanize ("short_name" is "Short name").
 * An "_id" suffix is dropped, since "Class teacher" names the field better
 * than "Class teacher id". List items take their list's label.
 */
export function fieldLabel(path: readonly PropertyKey[] | undefined): string {
  const key = path?.findLast((part) => typeof part === "string");
  if (key === undefined) return "Value";
  const label = FIELD_LABELS[key];
  if (label) return label;
  const words = key.replace(/_id$/, "").replaceAll("_", " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** "1 item", "3 items", like the API's items(). */
function count(n: number | bigint, noun: string): string {
  return `${n} ${noun}${Number(n) === 1 ? "" : "s"}`;
}

/** Nothing was entered: missing, null, or an empty string. */
function isEmpty(input: unknown): boolean {
  return input === undefined || input === null || input === "";
}

/**
 * The app-wide Zod error map, for z.config({ customError }). It words each
 * issue like the API's buildMessage in apps/api/internal/validator/parse.go, so
 * a form shows the same text whether the browser or the API caught the
 * mistake. Messages set on a schema or check win over this map.
 *
 * An empty string counts as missing ("Name is required"), as the API checks
 * required before a field's other rules. A form should send an optional field
 * left empty as undefined (an empty one fails its format anyway), so an empty
 * string only reaches a required field.
 */
export const zodErrorMap = (issue: Issue): string => {
  const label = fieldLabel(issue.path);

  switch (issue.code) {
    case "invalid_type": {
      if (isEmpty(issue.input)) return `${label} is required`;
      switch (issue.expected) {
        case "string":
          return `${label} must be text`;
        case "int":
          // A number with a fraction, where only whole numbers are allowed.
          return typeof issue.input === "number"
            ? `${label} must be a whole number`
            : `${label} must be a number`;
        case "number":
        case "bigint":
          return `${label} must be a number`;
        case "boolean":
          return `${label} must be true or false`;
        case "array":
        case "tuple":
        case "set":
          return `${label} must be a list`;
        case "date":
          return `${label} must be a valid date`;
        default:
          return `${label} is invalid`;
      }
    }

    case "too_small": {
      const min = issue.minimum;
      switch (issue.origin) {
        case "string":
          if (isEmpty(issue.input) || (Number(min) === 1 && !issue.exact)) {
            return `${label} is required`;
          }
          return issue.exact
            ? `${label} must be exactly ${count(min, "character")}`
            : `${label} must be at least ${count(min, "character")}`;
        case "array":
        case "set":
          return issue.exact
            ? `${label} must have exactly ${count(min, "item")}`
            : `${label} needs at least ${count(min, "item")}`;
        case "number":
        case "int":
        case "bigint":
          return issue.inclusive
            ? `${label} must be at least ${min}`
            : `${label} must be greater than ${min}`;
        case "date":
          return `${label} is too early`;
        default:
          return `${label} is too small`;
      }
    }

    case "too_big": {
      const max = issue.maximum;
      switch (issue.origin) {
        case "string":
          return issue.exact
            ? `${label} must be exactly ${count(max, "character")}`
            : `${label} cannot exceed ${max} characters`;
        case "array":
        case "set":
          return issue.exact
            ? `${label} must have exactly ${count(max, "item")}`
            : `${label} can have at most ${count(max, "item")}`;
        case "number":
        case "int":
        case "bigint":
          return issue.inclusive
            ? `${label} must be at most ${max}`
            : `${label} must be less than ${max}`;
        case "date":
          return `${label} is too late`;
        default:
          return `${label} is too large`;
      }
    }

    case "invalid_format": {
      if (isEmpty(issue.input)) return `${label} is required`;
      switch (issue.format) {
        case "email":
          return "Enter a valid email address";
        case "url":
          return `${label} must be a valid URL`;
        case "uuid":
        case "guid":
          return `${label} must be a valid ID`;
        case "date":
          return `${label} must be a valid date`;
        case "datetime":
          return `${label} must be a valid date and time`;
        case "time":
          return `${label} must be a valid time`;
        default:
          // A pattern says nothing a user can act on; fields with one carry
          // their own message (see labelled).
          return `${label} is invalid`;
      }
    }

    case "invalid_value":
      // A select left on its placeholder sends nothing or "".
      if (isEmpty(issue.input)) return `${label} is required`;
      // The allowed values are code (bs, ad), not words to show a user.
      return `Choose a valid ${label.toLowerCase()}`;

    case "not_multiple_of":
      return `${label} must be a multiple of ${issue.divisor}`;

    case "unrecognized_keys": {
      const names = issue.keys.map((key) => fieldLabel([key])).join(", ");
      return issue.keys.length === 1
        ? `${names} isn't an allowed field`
        : `${names} aren't allowed fields`;
    }

    case "invalid_element":
      return `${label} contains an invalid item`;

    default:
      // invalid_union, invalid_key and refinements without a message.
      return `${label} is invalid`;
  }
};

/**
 * A field's own message for its rule, worded around its label like the API's
 * rule-specific messages: `labelled("must be an https:// link")` reads
 * "Website must be an https:// link". Pass it as a check's or format's error.
 *
 * It answers only for the rule itself (a format, a value or a refinement) on a
 * value that was entered. Anything else returns undefined, so the error map
 * words it: an empty field is "is required" and a too-long one "cannot
 * exceed", as in the API, where those are separate rules. This matters on a
 * format such as z.url(), whose error Zod also asks about the schema's other
 * checks, like max().
 */
export function labelled(rest: string) {
  return (issue: Issue): string | undefined => {
    const own =
      issue.code === "invalid_format" ||
      issue.code === "invalid_value" ||
      issue.code === "custom";
    if (!own || isEmpty(issue.input)) return undefined;
    return `${fieldLabel(issue.path)} ${rest}`;
  };
}
