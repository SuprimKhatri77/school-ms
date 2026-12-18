import "./zod-extend.ts";
import { OpenApiGeneratorV3 } from "@asteasolutions/zod-to-openapi";
import { registerPaths } from "./paths/index.ts";
import { registry } from "./registry.ts";
import { registerSchemas } from "./schemas/index.ts";

type OpenAPIDocument = ReturnType<
  InstanceType<typeof OpenApiGeneratorV3>["generateDocument"]
>;

registerSchemas();
registerPaths();

const tags = [
  {
    name: "Authentication",
    description:
      "Register, sign in, verify email, reset a password and manage sessions.",
  },
  {
    name: "Impersonation",
    description:
      "View the app as another user, read-only, to reproduce a problem they report.",
  },
  {
    name: "Institution",
    description: "The institution's profile and settings.",
  },
  {
    name: "Academic calendar",
    description: "Academic years and the terms inside them.",
  },
  {
    name: "Programs and subjects",
    description: "Programs, their levels and the subjects taught.",
  },
  {
    name: "Sections and enrollment",
    description:
      "Sections, their courses and teachers, and student enrollments.",
  },
  {
    name: "Admissions",
    description:
      "Admission rounds, their application forms, and the public list of open rounds.",
  },
  {
    name: "Users and access",
    description: "Look up users and manage their roles and permissions.",
  },
  {
    name: "Teaching",
    description: "What a teacher sees: their courses and the students in them.",
  },
  {
    name: "Assignments",
    description:
      "Write, publish and attach files to a course's assignments, as its teachers.",
  },
  {
    name: "Student",
    description: "What a student sees: their own enrollments.",
  },
  { name: "Health", description: "Liveness and readiness probes." },
];

/** Groups the tags into collapsible sections in Scalar (a vendor extension). */
const tagGroups: { name: string; tags: string[] }[] = [
  { name: "Account", tags: ["Authentication", "Impersonation"] },
  {
    name: "Academic setup",
    tags: [
      "Institution",
      "Academic calendar",
      "Programs and subjects",
      "Sections and enrollment",
    ],
  },
  { name: "Admissions", tags: ["Admissions"] },
  { name: "People", tags: ["Users and access"] },
  { name: "Classroom", tags: ["Teaching", "Assignments", "Student"] },
  { name: "System", tags: ["Health"] },
];

/**
 * Throws when an operation has no tag (or one the document doesn't list), or a
 * tag sits in no group, so nothing can fall out of the sidebar sections.
 */
function assertEveryOperationTagged(document: OpenAPIDocument): void {
  const known = new Set((document.tags ?? []).map((tag) => tag.name));
  const grouped = new Set(tagGroups.flatMap((group) => group.tags));
  for (const name of known) {
    if (!grouped.has(name)) {
      throw new Error(`Tag "${name}" is not in any x-tagGroups group`);
    }
  }
  for (const [path, pathItem] of Object.entries(document.paths ?? {})) {
    for (const [method, operation] of Object.entries(pathItem)) {
      if (
        typeof operation !== "object" ||
        operation === null ||
        !("responses" in operation)
      ) {
        continue;
      }
      const operationTags = operation.tags ?? [];
      if (operationTags.length !== 1 || !known.has(operationTags[0])) {
        throw new Error(
          `${method.toUpperCase()} ${path} needs exactly one tag from the top-level list`,
        );
      }
    }
  }
}

/**
 * The API refuses a body that isn't JSON (a form post from another site can't
 * send JSON without CORS letting it), so every operation with a body can
 * answer 415.
 */
function addUnsupportedMediaType(document: OpenAPIDocument): OpenAPIDocument {
  for (const pathItem of Object.values(document.paths ?? {})) {
    for (const operation of Object.values(pathItem)) {
      if (
        typeof operation !== "object" ||
        operation === null ||
        !("requestBody" in operation) ||
        !("responses" in operation)
      ) {
        continue;
      }
      operation.responses["415"] ??= {
        description: "The body isn't application/json (UNSUPPORTED_MEDIA_TYPE)",
        content: {
          "application/json": {
            schema: { $ref: "#/components/schemas/ApiErrorResponse" },
          },
        },
      };
    }
  }
  return document;
}

export function generateOpenAPIDocument(): OpenAPIDocument {
  const generator = new OpenApiGeneratorV3(registry.definitions);
  const document = addUnsupportedMediaType(
    generator.generateDocument({
      openapi: "3.0.3",
      info: {
        title: "School MS API",
        version: "1.0.0",
        description:
          "API for the School MS monorepo (Go/Gin backend). Auth uses HTTP-only cookies for access and refresh tokens.",
      },
      servers: [{ url: "/", description: "Current host" }],
      tags,
    }),
  );
  assertEveryOperationTagged(document);
  return { ...document, "x-tagGroups": tagGroups };
}
