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
  return addUnsupportedMediaType(
    generator.generateDocument({
      openapi: "3.0.3",
      info: {
        title: "School MS API",
        version: "1.0.0",
        description:
          "API for the School MS monorepo (Go/Gin backend). Auth uses HTTP-only cookies for access and refresh tokens.",
      },
      servers: [{ url: "/", description: "Current host" }],
    }),
  );
}
