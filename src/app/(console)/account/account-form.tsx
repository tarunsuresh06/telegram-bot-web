"use client";

import { Field } from "@/components/field";
import { FormError } from "@/components/flash-list";
import { CardFooterRow, Panel } from "@/components/page-head";
import { PasswordInput } from "@/components/password-input";
import { SubmitButton } from "@/components/submit-button";
import { useFormAction } from "@/lib/use-form-action";
import { changePassword } from "./actions";

export function AccountForm() {
  const { state, key, action, onSubmit } = useFormAction(changePassword);
  return (
    <Panel className="max-w-[520px]">
      <form key={key} action={action} onSubmit={onSubmit}>
        <FormError error={state.error} />
        <Field label="Current password" htmlFor="acc-current">
          <PasswordInput id="acc-current" name="current_password" autoComplete="current-password" required />
        </Field>
        <Field label="New password" htmlFor="acc-new" help="Must be 8 to 200 characters.">
          <PasswordInput id="acc-new" name="password" autoComplete="new-password" required />
        </Field>
        <Field label="Confirm new password" htmlFor="acc-confirm">
          <PasswordInput id="acc-confirm" name="confirm" autoComplete="new-password" required />
        </Field>
        <CardFooterRow>
          <SubmitButton>Change password</SubmitButton>
        </CardFooterRow>
      </form>
    </Panel>
  );
}
