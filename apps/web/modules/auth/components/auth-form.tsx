"use client";

import { useState, type SubmitEvent } from "react";
import {
  LoginBodySchema,
  RegisterBodySchema,
  type LoginBody,
  type RegisterBody,
} from "@repo/types";

import { getApiError } from "@/lib/api/errors";
import { mapFieldErrors, toFieldErrors } from "@/lib/forms/form-errors";
import {
  EnvelopeSimpleIcon,
  LockSimpleIcon,
  UserIcon,
} from "@phosphor-icons/react";
import { AuthCardForm, AuthHeading, AuthLink, AuthSwitch } from "./auth-card";
import { AuthSubmit, WellField } from "./auth-fields";

type AuthFormProps =
  | {
      mode: "login";
      isPending: boolean;
      onSubmit: (body: LoginBody) => Promise<unknown>;
    }
  | {
      mode: "register";
      isPending: boolean;
      onSubmit: (body: RegisterBody) => Promise<unknown>;
    };

type FormValues = {
  name: string;
  email: string;
  password: string;
};

const submitLabel = {
  login: { idle: "Sign in", pending: "Signing in…" },
  register: { idle: "Create account", pending: "Creating account…" },
} as const;

export function AuthForm(props: AuthFormProps) {
  const [values, setValues] = useState<FormValues>({
    name: "",
    email: "",
    password: "",
  });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  function updateField(field: keyof FormValues, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setFieldErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  }

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setFieldErrors({});

    try {
      if (props.mode === "register") {
        const parsed = RegisterBodySchema.safeParse(values);
        if (!parsed.success) {
          setFieldErrors(toFieldErrors(parsed.error.issues));
          return;
        }
        await props.onSubmit(parsed.data);
        return;
      }

      const parsed = LoginBodySchema.safeParse({
        email: values.email,
        password: values.password,
      });
      if (!parsed.success) {
        setFieldErrors(toFieldErrors(parsed.error.issues));
        return;
      }
      await props.onSubmit(parsed.data);
    } catch (error) {
      const apiError = getApiError(error);
      if (apiError?.errors?.length) {
        setFieldErrors(mapFieldErrors(apiError.errors));
      }
    }
  }

  const isRegister = props.mode === "register";

  return (
    <AuthCardForm onSubmit={handleSubmit}>
      <AuthHeading
        title={isRegister ? "Create an account to apply" : "Sign in"}
      >
        {isRegister
          ? "For parents and guardians. Students and staff get their sign-in from the school office."
          : "To follow an application, your classes or the school office."}
      </AuthHeading>

      {isRegister && (
        <WellField
          id="name"
          label="Your name"
          icon={UserIcon}
          autoComplete="name"
          placeholder="As on your citizenship"
          value={values.name}
          onChange={(value) => updateField("name", value)}
          error={fieldErrors.name}
        />
      )}

      <WellField
        id="email"
        label="Email"
        type="email"
        icon={EnvelopeSimpleIcon}
        autoComplete="email"
        placeholder={
          isRegister ? "We send the confirmation here" : "name@example.com"
        }
        value={values.email}
        onChange={(value) => updateField("email", value)}
        error={fieldErrors.email}
      />

      <WellField
        id="password"
        label="Password"
        type="password"
        icon={LockSimpleIcon}
        autoComplete={isRegister ? "new-password" : "current-password"}
        placeholder={isRegister ? "At least 8 characters" : undefined}
        value={values.password}
        onChange={(value) => updateField("password", value)}
        error={fieldErrors.password}
        labelAside={
          isRegister ? undefined : (
            <AuthLink
              href="/auth/forgot-password"
              className="text-[13px] font-normal"
            >
              Forgot it?
            </AuthLink>
          )
        }
      />

      <AuthSubmit disabled={props.isPending}>
        {submitLabel[props.mode][props.isPending ? "pending" : "idle"]}
      </AuthSubmit>

      <AuthSwitch>
        {isRegister ? "Already have one?" : "Applying for a child?"}{" "}
        <AuthLink href={isRegister ? "/auth/login" : "/auth/register"}>
          {isRegister ? "Sign in" : "Create an account"}
        </AuthLink>
      </AuthSwitch>
    </AuthCardForm>
  );
}
