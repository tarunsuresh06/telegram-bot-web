"use client";

import { Field } from "@/components/field";
import { FormError } from "@/components/flash-list";
import { CardFooterRow, CardHead, Panel } from "@/components/page-head";
import { PasswordInput } from "@/components/password-input";
import { SubmitButton } from "@/components/submit-button";
import { Input } from "@/components/ui/input";
import { useFormAction } from "@/lib/use-form-action";
import { addStaff } from "./actions";

export function StaffForm() {
  const { state, key, action, onSubmit } = useFormAction(addStaff);
  return (
    <Panel>
      <form key={key} action={action} onSubmit={onSubmit}>
        <CardHead title="Add staff" />
        <FormError error={state.error} />
        <Field label="Username" htmlFor="staff-username" help="3 to 32 letters, numbers, or underscores.">
          <Input id="staff-username" name="username" defaultValue={state.values?.username ?? ""} autoComplete="off" required />
        </Field>
        <Field label="Password" htmlFor="staff-password" help="At least 8 characters.">
          <PasswordInput id="staff-password" name="password" autoComplete="new-password" required />
        </Field>
        <Field label="Confirm password" htmlFor="staff-confirm">
          <PasswordInput id="staff-confirm" name="confirm" autoComplete="new-password" required />
        </Field>
        <CardFooterRow>
          <SubmitButton>Add staff</SubmitButton>
        </CardFooterRow>
      </form>
    </Panel>
  );
}
