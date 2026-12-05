"use client";

import { useActionState, useState } from "react";

import { initialFormState, type FormState } from "./action-state";

type FormAction<V> = (previous: FormState<V>, form: FormData) => Promise<FormState<V>>;

/**
 * useActionState for forms whose action either returns an error (to re-render
 * with the posted values) or redirects. A redirect back to the same page keeps
 * this component mounted with the previous state, so state from before the
 * latest submit is ignored: the old error goes away and the fields fall back to
 * the page's fresh values.
 *
 * Render the form as <form key={key} action={action} onSubmit={onSubmit}>.
 */
export function useFormAction<V>(formAction: FormAction<V>) {
  const [state, action] = useActionState(formAction, initialFormState as FormState<V>);
  const [sentAt, setSentAt] = useState(-1);
  const current: FormState<V> = state.nonce > sentAt ? state : { nonce: state.nonce };
  return { state: current, key: state.nonce, action, onSubmit: () => setSentAt(state.nonce) };
}
