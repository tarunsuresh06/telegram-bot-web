"use client";

import { Field } from "@/components/field";
import { FormError } from "@/components/flash-list";
import { CardFooterRow } from "@/components/page-head";
import { PasswordInput } from "@/components/password-input";
import { SubmitButton } from "@/components/submit-button";
import { Input } from "@/components/ui/input";
import { useFormAction } from "@/lib/use-form-action";
import { login } from "./actions";

export function LoginForm() {
  const { state, key, action, onSubmit } = useFormAction(login);
  return (
    <form key={key} action={action} onSubmit={onSubmit}>
      <FormError error={state.error} />
      <Field label="Username" htmlFor="login-username">
        <Input
          id="login-username"
          name="username"
          defaultValue={state.values?.username ?? ""}
          autoComplete="username"
          autoFocus
          required
        />
      </Field>
      <Field label="Password" htmlFor="login-password">
        <PasswordInput id="login-password" name="password" autoComplete="current-password" required />
      </Field>
      <CardFooterRow>
        <SubmitButton className="w-full">Log in</SubmitButton>
      </CardFooterRow>
    </form>
  );
}
