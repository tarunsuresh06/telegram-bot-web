"use client";

import Link from "next/link";

import { QrFrame, Quiet } from "@/components/display";
import { DropZone } from "@/components/drop-zone";
import { Field } from "@/components/field";
import { FormError } from "@/components/flash-list";
import { CardFooterRow, CardHead, Panel } from "@/components/page-head";
import { SubmitButton } from "@/components/submit-button";
import { ToggleRow } from "@/components/toggle-row";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { FormState } from "@/lib/action-state";
import type { PostedUpi } from "@/lib/forms";
import { useFormAction } from "@/lib/use-form-action";

type Save = (previous: FormState<PostedUpi>, form: FormData) => Promise<FormState<PostedUpi>>;

/** The add form on /upi, or the edit form on /upi/[id] when `account` is given. */
export function UpiForm({
  save,
  saved,
  account,
}: {
  save: Save;
  saved: PostedUpi;
  account?: { id: number; upiId: string; qrReady: boolean };
}) {
  const { state, key, action, onSubmit } = useFormAction(save);
  const values = state.values ?? saved;
  return (
    <Panel className={account ? undefined : "mt-[18px]"}>
      <form key={key} action={action} onSubmit={onSubmit}>
        {account ? null : <CardHead title="Add a UPI account" />}
        <FormError error={state.error} />
        <input type="hidden" name="active_field" value="1" />
        <div className="grid items-start gap-x-[18px] wide:grid-cols-2">
          <Field label="UPI ID" htmlFor="upi-id" className="wide:mt-0">
            <Input
              id="upi-id"
              name="upi_id"
              defaultValue={values.upiId}
              placeholder={account ? undefined : "example@upi"}
              className="font-mono"
              required
            />
          </Field>
          <Field
            label="Payments per 24 hours"
            optional
            htmlFor="upi-limit"
            className="wide:mt-0"
            help={
              account
                ? "Counts checkouts shown this UPI in the last 24 hours. Leave blank for no limit."
                : "Counts checkouts shown this UPI in the last 24 hours. Rejected payments do not count."
            }
          >
            <Input
              id="upi-limit"
              name="daily_payment_limit"
              defaultValue={values.dailyPaymentLimit}
              inputMode="numeric"
              placeholder="Blank means no limit"
              className="tabular-nums"
            />
          </Field>
        </div>
        <Field label="QR image" optional htmlFor="upi-qr-input">
          {account ? (
            <DropZone
              id="upi-qr-input"
              name="qr"
              title="Drop a new QR image here or click to browse"
              sub="Leave this empty to keep the current image."
            />
          ) : (
            <DropZone id="upi-qr-input" name="qr" title="Drop QR image here or click to browse" />
          )}
        </Field>
        {account ? (
          account.qrReady ? (
            <QrFrame src={`/media/upi/${account.id}`} alt={`QR for ${account.upiId}`} />
          ) : (
            <Quiet className="mt-3">No QR image.</Quiet>
          )
        ) : null}
        <ToggleRow
          label="Active"
          help={account ? "Off accounts are hidden from new checkouts" : "Off accounts are hidden from buyers"}
          defaultChecked={values.isActive}
        />
        <CardFooterRow>
          <SubmitButton>{account ? "Save UPI" : "Add UPI"}</SubmitButton>
          {account ? (
            <Button variant="secondary" asChild>
              <Link href="/upi">Back</Link>
            </Button>
          ) : null}
        </CardFooterRow>
      </form>
    </Panel>
  );
}
