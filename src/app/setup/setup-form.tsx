"use client";

import { Field } from "@/components/field";
import { FormError } from "@/components/flash-list";
import { CardFooterRow } from "@/components/page-head";
import { PasswordInput } from "@/components/password-input";
import { SubmitButton } from "@/components/submit-button";
import { Input } from "@/components/ui/input";
import { useFormAction } from "@/lib/use-form-action";
import { createFirstAccount } from "./actions";

export function SetupForm() {
  const { state, key, action, onSubmit } = useFormAction(createFirstAccount);
  return (
    <form key={key} action={action} onSubmit={onSubmit}>
      <FormError error={state.error} />
      <Field label="Username" htmlFor="setup-username" help="3 to 32 letters, numbers, or underscores.">
        <Input
          id="setup-username"
          name="username"
          defaultValue={state.values?.username ?? ""}
          autoComplete="username"
          autoFocus
          required
        />
      </Field>
      <Field label="Password" htmlFor="setup-password" help="At least 8 characters.">
        <PasswordInput id="setup-password" name="password" autoComplete="new-password" required />
      </Field>
      <Field label="Confirm password" htmlFor="setup-confirm">
        <PasswordInput id="setup-confirm" name="confirm" autoComplete="new-password" required />
      </Field>
      <CardFooterRow>
        <SubmitButton className="w-full">Create account</SubmitButton>
      </CardFooterRow>
    </form>
  );
}
