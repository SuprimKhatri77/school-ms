import "./zod-config";
import { describe, expect, test } from "bun:test";
import { z } from "zod";
import {
  AcademicYearBodySchema,
  CreateSectionBodySchema,
  EnrollBodySchema,
  fieldLabel,
  InstitutionBodySchema,
  LoginBodySchema,
  RegisterBodySchema,
  ResetPasswordBodySchema,
  SetProgramLevelsBodySchema,
  SetUserRolesBodySchema,
  StartImpersonationBodySchema,
  SubjectBodySchema,
  UpdateEnrollmentBodySchema,
  UpdateProgramBodySchema,
  VerifyEmailBodySchema,
} from "@repo/types";
import { toFieldErrors } from "./forms/form-errors";

/** The message a form would show for field, through the same toFieldErrors. */
function messageFor(schema: z.ZodType, body: unknown, field: string) {
  const result = schema.safeParse(body);
  if (result.success) throw new Error(`${field} passed`);
  return toFieldErrors(result.error.issues)[field];
}

describe("error map, by issue code", () => {
  const schema = z.object({
    name: z.string().trim().min(1).max(5),
    reason: z.string().min(3),
    pin: z.string().length(4),
    capacity: z.number().int().min(1).max(10),
    price: z.number().gt(0).lt(100),
    credit_hours: z.number().multipleOf(0.5),
    is_active: z.boolean(),
    tags: z.array(z.string()).min(2).max(3),
    levels: z.array(z.string()).min(1),
    email: z.email(),
    website: z.url(),
    class_teacher_id: z.uuid(),
    starts_on: z.iso.date(),
    created_at: z.iso.datetime(),
    code: z.string().regex(/^[A-Z]+$/),
    calendar: z.enum(["bs", "ad"]),
    success: z.literal(true),
    contact: z.union([z.email(), z.number()]),
    nickname: z.string().refine((value) => value !== "admin"),
  });
  const cases: [string, unknown, string][] = [
    // invalid_type: missing, null and wrong types.
    ["name", undefined, "Name is required"],
    ["name", null, "Name is required"],
    ["name", 5, "Name must be text"],
    ["capacity", "ten", "Capacity must be a number"],
    ["capacity", 1.5, "Capacity must be a whole number"],
    ["is_active", "yes", "Active must be true or false"],
    ["tags", "a", "Tags must be a list"],
    // too_small and too_big for text.
    ["name", "   ", "Name is required"],
    ["reason", "ab", "Reason must be at least 3 characters"],
    ["reason", "", "Reason is required"],
    ["pin", "123", "Pin must be exactly 4 characters"],
    ["name", "abcdef", "Name cannot exceed 5 characters"],
    // too_small and too_big for numbers.
    ["capacity", 0, "Capacity must be at least 1"],
    ["capacity", 11, "Capacity must be at most 10"],
    ["price", 0, "Price must be greater than 0"],
    ["price", 100, "Price must be less than 100"],
    ["credit_hours", 0.3, "Credit hours must be a multiple of 0.5"],
    // too_small and too_big for lists.
    ["tags", ["a"], "Tags needs at least 2 items"],
    ["tags", ["a", "b", "c", "d"], "Tags can have at most 3 items"],
    ["levels", [], "Levels needs at least 1 item"],
    // invalid_format.
    ["email", "nope", "Enter a valid email address"],
    ["email", "", "Email is required"],
    ["website", "nope", "Website must be a valid URL"],
    ["class_teacher_id", "nope", "Class teacher must be a valid ID"],
    ["starts_on", "2026-13-01", "Start date must be a valid date"],
    ["created_at", "yesterday", "Created at must be a valid date and time"],
    ["code", "abc", "Code is invalid"],
    // invalid_value: the allowed values are code, never shown.
    ["calendar", "julian", "Choose a valid calendar"],
    ["calendar", "", "Calendar is required"],
    ["calendar", undefined, "Calendar is required"],
    ["success", false, "Choose a valid success"],
    // invalid_union and a refinement without a message.
    ["contact", true, "Contact is invalid"],
    ["nickname", "admin", "Nickname is invalid"],
  ];

  test.each(cases)("%p = %p", (field, value, message) => {
    expect(messageFor(schema, { [field]: value }, field)).toBe(message);
  });

  test("unknown fields are named by label", () => {
    const strict = z.strictObject({});
    expect(strict.safeParse({ nick_name: 1 }).error?.issues[0]?.message).toBe(
      "Nick name isn't an allowed field",
    );
    expect(strict.safeParse({ a: 1, b: 2 }).error?.issues[0]?.message).toBe(
      "A, B aren't allowed fields",
    );
  });

  test("an invalid item names its list", () => {
    const schema = z.object({ roles: z.array(z.enum(["admin"])) });
    expect(messageFor(schema, { roles: ["admin", "owner"] }, "roles")).toBe(
      "Choose a valid role",
    );
  });

  test("a message set on the schema or check wins", () => {
    const schema = z.object({
      name: z.string().min(2, "Too short"),
      kind: z.enum(["a"], { error: "Pick one" }),
      nickname: z.string().refine((value) => value !== "admin", "Taken"),
    });
    expect(messageFor(schema, { name: "a" }, "name")).toBe("Too short");
    expect(messageFor(schema, { kind: "b" }, "kind")).toBe("Pick one");
    expect(messageFor(schema, { nickname: "admin" }, "nickname")).toBe("Taken");
  });
});

describe("fieldLabel", () => {
  // Every label:"..." tag on the API's request structs, by JSON field name.
  test.each([
    ["academic_year_id", "Academic year"],
    ["academic_term_id", "Term"],
    ["program_id", "Program"],
    ["program_level_id", "Level"],
    ["class_teacher_id", "Class teacher"],
    ["subject_id", "Subject"],
    ["teacher_id", "Teacher"],
    ["student_id", "Student"],
    ["user_id", "User"],
    ["is_lead", "Lead"],
    ["is_active", "Active"],
    ["short_name", "Short name"],
    ["logo_url", "Logo URL"],
    ["starts_on", "Start date"],
    ["ends_on", "End date"],
    ["ended_on", "End date"],
    ["enrolled_on", "Enrollment date"],
    ["credit_hours", "Credit hours"],
    ["advances_by", "Advances by"],
    ["roll_number", "Roll number"],
    ["roles", "Role"],
    ["permissions", "Permission"],
    ["reason", "Reason"],
  ])("%p is %p, as in the API", (field, label) => {
    expect(fieldLabel([field])).toBe(label);
  });

  test("falls back to the last named key, sentence-cased", () => {
    expect(fieldLabel(["name"])).toBe("Name");
    expect(fieldLabel(["levels", 2, "name"])).toBe("Name");
    expect(fieldLabel(["roles", 0])).toBe("Role");
    expect(fieldLabel(["actor_id"])).toBe("Actor");
    expect(fieldLabel([])).toBe("Value");
    expect(fieldLabel(undefined)).toBe("Value");
  });
});

// The same field and rule must read exactly as the API's buildMessage and
// typeError put it (apps/api/internal/validator/parse.go, with the label:"..."
// and msg_<rule>:"..." tags on the request structs in internal/handlers). The
// comment on each row names the Go rule it mirrors.
describe("matches the API's messages", () => {
  const long = (n: number) => "a".repeat(n);
  const cases: [string, z.ZodType, [string, unknown, string][]][] = [
    [
      "register",
      RegisterBodySchema,
      [
        ["name", "", "Name is required"], // required
        ["name", "A", "Name must be at least 2 characters"], // min
        ["name", long(51), "Name cannot exceed 50 characters"], // max
        ["name", 5, "Name must be text"], // typeError
        // person_name
        ["name", "R2D2", "Name can only contain letters, spaces, and ' . -"],
        ["email", " ", "Email is required"], // required, after trimming
        ["email", "nope", "Enter a valid email address"], // email
        ["password", "short", "Password must be at least 8 characters"], // min
        ["password", "é".repeat(40), "Password is too long"], // max_bytes
      ],
    ],
    ["login", LoginBodySchema, [["password", "", "Password is required"]]],
    [
      "reset password",
      ResetPasswordBodySchema,
      [
        ["token", undefined, "Reset link is missing"], // msg_required
        ["token", long(129), "Reset link is invalid"], // msg_max
      ],
    ],
    [
      "verify email",
      VerifyEmailBodySchema,
      [["token", "", "Verification link is missing"]], // msg_required
    ],
    [
      "impersonation",
      StartImpersonationBodySchema,
      [
        ["user_id", "1", "User must be a valid ID"], // uuid
        ["reason", "hi", "Reason must be at least 3 characters"], // min
      ],
    ],
    [
      "program levels",
      SetProgramLevelsBodySchema,
      [["levels", [], "Levels needs at least 1 item"]], // min on a list
    ],
    [
      "user roles",
      SetUserRolesBodySchema,
      [
        ["roles", Array(7).fill("admin"), "Role can have at most 6 items"], // max
        ["roles", ["owner"], "Choose a valid role"], // dive,oneof
      ],
    ],
    [
      "program",
      UpdateProgramBodySchema,
      [["advances_by", "month", "Choose a valid advances by"]], // oneof
    ],
    [
      "enrollment",
      UpdateEnrollmentBodySchema,
      [
        ["status", "gone", "Choose a valid status"], // oneof
        ["ended_on", "soon", "End date must be a valid date"], // date_format
      ],
    ],
    [
      "enroll",
      EnrollBodySchema,
      [
        // date_format
        ["enrolled_on", "soon", "Enrollment date must be a valid date"],
        // max
        ["roll_number", long(21), "Roll number cannot exceed 20 characters"],
      ],
    ],
    [
      "institution",
      InstitutionBodySchema,
      [
        ["kind", "castle", "Choose a valid kind"], // oneof
        // max
        ["short_name", long(51), "Short name cannot exceed 50 characters"],
        // https_url
        ["website", "http://example.com", "Website must be an https:// link"],
        [
          "logo_url", // image_url
          "https://example.com/a.png",
          "Logo URL must be an image uploaded to res.cloudinary.com",
        ],
        [
          "timezone", // iana_timezone
          "Mars/Olympus",
          "Timezone must be a time zone such as Asia/Kathmandu",
        ],
        // iso4217
        ["currency", "npr", "Currency must be a currency code such as NPR"],
      ],
    ],
    [
      "academic year",
      AcademicYearBodySchema,
      [
        ["ends_on", undefined, "End date is required"], // required
        // date_format
        ["starts_on", "2026-13-01", "Start date must be a valid date"],
      ],
    ],
    [
      "subject",
      SubjectBodySchema,
      [
        [
          "code", // short_code
          "MATH 101",
          "Code can only contain letters, numbers and hyphens (up to 20)",
        ],
        ["credit_hours", 0, "Credit hours must be at least 0.1"], // gte
        ["credit_hours", 1000, "Credit hours must be at most 999"], // lte
        ["is_active", "yes", "Active must be true or false"], // typeError
      ],
    ],
    [
      "section",
      CreateSectionBodySchema,
      [
        ["program_level_id", "1", "Level must be a valid ID"], // uuid
        ["academic_term_id", "1", "Term must be a valid ID"], // uuid
        ["capacity", 0, "Capacity must be at least 1"], // gte
      ],
    ],
  ];

  for (const [name, schema, rows] of cases) {
    test.each(rows)(`${name}: %p = %p`, (field, value, message) => {
      expect(messageFor(schema, { [field]: value }, field)).toBe(message);
    });
  }
});

describe("a field's own message", () => {
  test("defers to the map for an empty value", () => {
    expect(messageFor(SubjectBodySchema, { code: "" }, "code")).toBe(
      "Code is required",
    );
    expect(
      messageFor(InstitutionBodySchema, { currency: "" }, "currency"),
    ).toBe("Currency is required");
  });

  test("on a URL, leaves its length to the map", () => {
    const website = `https://example.com/${"a".repeat(500)}`;
    expect(messageFor(InstitutionBodySchema, { website }, "website")).toBe(
      "Website cannot exceed 500 characters",
    );
  });

  test("refinements name the field", () => {
    expect(
      messageFor(
        InstitutionBodySchema,
        { website: "https://user:pass@example.com" },
        "website",
      ),
    ).toBe("Website must not contain a user name or password");
    expect(
      messageFor(
        InstitutionBodySchema,
        { logo_url: "https://res.cloudinary.com:8443/a.png" },
        "logo_url",
      ),
    ).toBe("Logo URL must not name a port");
  });

  test("text that isn't a link gets the link's message", () => {
    expect(
      messageFor(InstitutionBodySchema, { website: "nope" }, "website"),
    ).toBe("Website must be an https:// link");
    expect(
      messageFor(InstitutionBodySchema, { logo_url: "nope" }, "logo_url"),
    ).toBe("Logo URL must be an image uploaded to res.cloudinary.com");
  });
});
