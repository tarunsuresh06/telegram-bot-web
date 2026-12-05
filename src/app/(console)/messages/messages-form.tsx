"use client";

import { FormError } from "@/components/flash-list";
import { MessageField } from "@/components/message-field";
import { CardFooterRow, Panel } from "@/components/page-head";
import { SubmitButton } from "@/components/submit-button";
import { LIMITS, MESSAGE_FIELDS } from "@/lib/constants";
import type { MessageBodies } from "@/lib/forms";
import { useFormAction } from "@/lib/use-form-action";
import { updateMessages } from "./actions";

const TOKENS: Record<string, string[]> = { approved: ["{plan}", "{link}"], rejected: ["{plan}"] };

export function MessagesForm({ saved }: { saved: MessageBodies }) {
  const { state, key, action, onSubmit } = useFormAction(updateMessages);
  const values = state.values ?? saved;
  return (
    <Panel>
      <form key={key} action={action} onSubmit={onSubmit}>
        <FormError error={state.error} />
        {MESSAGE_FIELDS.map(({ key: name, label, help }) => (
          <MessageField
            key={name}
            name={name}
            label={label}
            help={help}
            defaultValue={values[name]}
            maxChars={LIMITS.message}
            tokens={TOKENS[name]}
          />
        ))}
        <CardFooterRow>
          <SubmitButton>Save messages</SubmitButton>
        </CardFooterRow>
      </form>
    </Panel>
  );
}
