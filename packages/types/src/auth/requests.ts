import { z } from "zod";
import { labelled } from "../validation/messages";

const MAX_PASSWORD_BYTES = 72;

// bcrypt rejects passwords over 72 bytes, which can be far fewer than 72
// characters once non-ASCII text is encoded.
const fitsBcrypt = (password: string) =>
  new TextEncoder().encode(password).length <= MAX_PASSWORD_BYTES;

const passwordTooLong = { error: labelled("is too long") };

// Trimmed before the format check, so a pasted address with a trailing space
// passes. The API trims the same way before validating. preprocess keeps
// `format: email` in the generated OpenAPI spec, which .pipe() would drop.
const email = z.preprocess(
  (value) => (typeof value === "string" ? value.trim() : value),
  z.email(),
);

const newPassword = z.string().min(8).refine(fitsBcrypt, passwordTooLong);

// The token comes from an emailed link, so its errors name the link, as the
// API's msg_required and msg_max overrides on these fields do.
const linkToken = (link: string) =>
  z
    .string({ error: `${link} is missing` })
    .min(1, `${link} is missing`)
    .max(128, `${link} is invalid`);

export const RegisterBodySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2)
    .max(50)
    .regex(/^[\p{L}\p{M}]+(?:[ '’.\-]+[\p{L}\p{M}]+)*\.?$/u, {
      error: labelled("can only contain letters, spaces, and ' . -"),
    }),
  email,
  password: newPassword,
});

export type RegisterBody = z.infer<typeof RegisterBodySchema>;

export const LoginBodySchema = z.object({
  email,
  password: z.string().min(1).refine(fitsBcrypt, passwordTooLong),
});

export type LoginBody = z.infer<typeof LoginBodySchema>;

export const ForgotPasswordBodySchema = z.object({
  email,
});

export type ForgotPasswordBody = z.infer<typeof ForgotPasswordBodySchema>;

export const ResetPasswordBodySchema = z.object({
  token: linkToken("Reset link"),
  password: newPassword,
});

export type ResetPasswordBody = z.infer<typeof ResetPasswordBodySchema>;

export const VerifyEmailBodySchema = z.object({
  token: linkToken("Verification link"),
});

export type VerifyEmailBody = z.infer<typeof VerifyEmailBodySchema>;

export const ResendVerificationBodySchema = z.object({
  email,
});

export type ResendVerificationBody = z.infer<
  typeof ResendVerificationBodySchema
>;
