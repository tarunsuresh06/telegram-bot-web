"use client";

import { useFormStatus } from "react-dom";

import { Button } from "@/components/ui/button";

/** A submit button that is disabled while its form is being sent. */
export function SubmitButton(props: Omit<React.ComponentProps<typeof Button>, "type">) {
  const { pending } = useFormStatus();
  return <Button {...props} type="submit" disabled={pending || props.disabled} />;
}
