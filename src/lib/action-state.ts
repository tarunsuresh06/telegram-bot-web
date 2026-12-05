// What a form's Server Action returns when it re-renders instead of redirecting:
// an error to show, and the posted values to put back in the fields.
export type FormState<V = Record<string, unknown>> = {
  error?: string;
  values?: V;
  /** Changes on every submit, so the form remounts with the returned values. */
  nonce: number;
};

export const initialFormState: FormState = { nonce: 0 };

/** The state for a submit that failed: the error, the values to refill, and a new nonce. */
export function failed<V>(previous: FormState<V>, error: string, values?: V): FormState<V> {
  return { error, values, nonce: previous.nonce + 1 };
}
