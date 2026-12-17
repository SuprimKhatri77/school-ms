import {
  ImpersonationListResponseSchema,
  ImpersonationSessionResponseSchema,
  StartImpersonationBodySchema,
} from "@repo/types";

const exampleSession = {
  id: "9b2e7c4a-1d3f-4e5a-8b6c-7d8e9f0a1b2c",
  actor: {
    id: "1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed",
    name: "Admin User",
    email: "admin@example.com",
  },
  target: {
    id: "550e8400-e29b-41d4-a716-446655440000",
    name: "Jane Doe",
    email: "jane@example.com",
  },
  reason: "Her assignments page shows an error",
  status: "active" as const,
  started_at: "2026-09-01T08:00:00Z",
  expires_at: "2026-09-01T08:15:00Z",
  ip: "203.0.113.7",
  user_agent: "Mozilla/5.0",
};

export const StartImpersonationBody = StartImpersonationBodySchema.openapi(
  "StartImpersonationBody",
  {
    example: {
      user_id: exampleSession.target.id,
      reason: exampleSession.reason,
    },
  },
);

export const ImpersonationSessionResponse =
  ImpersonationSessionResponseSchema.openapi("ImpersonationSessionResponse", {
    example: {
      success: true,
      message: "Impersonation started",
      data: exampleSession,
    },
  });

export const ImpersonationListResponse =
  ImpersonationListResponseSchema.openapi("ImpersonationListResponse", {
    example: {
      success: true,
      message: "Impersonations",
      data: [exampleSession],
      meta: { total: 1, total_pages: 1, page: 1, limit: 20, offset: 0 },
    },
  });
