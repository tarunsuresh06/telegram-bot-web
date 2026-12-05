"use client";

import { QrFrame } from "@/components/display";
import { DropZone } from "@/components/drop-zone";
import { Field } from "@/components/field";
import { FormError } from "@/components/flash-list";
import { GroupPicker } from "@/components/group-picker";
import { MessageField } from "@/components/message-field";
import { SubmitButton } from "@/components/submit-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { LIMITS } from "@/lib/constants";
import type { Group } from "@/lib/data/types";
import type { MessageBodies, PostedPlan } from "@/lib/forms";
import { cn } from "@/lib/utils";
import { useFormAction } from "@/lib/use-form-action";
import { onboardingBack, saveMessagesStep, savePlanStep, saveUpiStep, type UpiStepValues } from "./actions";

/** The Back / Continue row at the bottom of each step. */
export function WizardFooter({ back = true, next = "Continue" }: { back?: boolean; next?: string }) {
  return (
    <div
      className={cn(
        "mt-[22px] flex flex-wrap items-center gap-3 border-t border-border pt-4 max-[520px]:[&>button]:w-full",
        back ? "justify-between" : "justify-end",
      )}
    >
      {back ? (
        <Button variant="secondary" type="submit" formAction={onboardingBack} formNoValidate>
          Back
        </Button>
      ) : null}
      <SubmitButton>{next}</SubmitButton>
    </div>
  );
}

export function MessagesStep({ saved }: { saved: MessageBodies }) {
  const { state, key, action, onSubmit } = useFormAction(saveMessagesStep);
  const values = state.values ?? saved;
  return (
    <form key={key} action={action} onSubmit={onSubmit}>
      <FormError error={state.error} />
      <MessageField
        name="welcome"
        label="Welcome message"
        defaultValue={values.welcome}
        maxChars={LIMITS.message}
        placeholder="Welcome to the channel pass store."
        help={
          <>
            Shown when a buyer sends <span className="font-mono text-[0.88em]">/start</span>.
          </>
        }
        required
      />
      <MessageField
        name="short_info"
        label="Short info"
        defaultValue={values.short_info}
        maxChars={LIMITS.message}
        placeholder="Choose a plan below, pay via UPI, and send your screenshot here."
        help="Shown under the welcome message."
        required
      />
      <div className="mt-4 grid items-start gap-[18px] wide:grid-cols-2">
        <MessageField
          name="approved"
          label="Success message"
          optional
          defaultValue={values.approved}
          maxChars={LIMITS.message}
          tokens={["{plan}", "{link}"]}
          className="mt-0"
          help="Optional. Use {plan} and {link}. Leave this blank to use the standard approval text, which still includes the invite link."
        />
        <MessageField
          name="rejected"
          label="Rejection message"
          optional
          defaultValue={values.rejected}
          maxChars={LIMITS.message}
          tokens={["{plan}"]}
          className="mt-0"
          help="Optional. Use {plan}. Leave this blank to use the standard rejection text."
        />
      </div>
      <WizardFooter back={false} />
    </form>
  );
}

export function UpiStep({ saved, qrReady }: { saved: UpiStepValues; qrReady: boolean }) {
  const { state, key, action, onSubmit } = useFormAction(saveUpiStep);
  const values = state.values ?? saved;
  return (
    <form key={key} action={action} onSubmit={onSubmit}>
      <FormError error={state.error} />
      <Field
        label="UPI ID"
        htmlFor="upi-id"
        help="This becomes the first shop UPI. You can add more after setup. A buyer sees one of the active accounts."
      >
        <Input id="upi-id" name="upi_id" defaultValue={values.upiId} placeholder="merchant@bank" className="font-mono" required />
      </Field>
      <Field
        label="Payments per 24 hours"
        optional
        htmlFor="upi-limit"
        help="Optional. After this many checkouts in 24 hours, buyers are shown another UPI. Leave blank for no limit."
      >
        <Input
          id="upi-limit"
          name="daily_payment_limit"
          defaultValue={values.dailyPaymentLimit}
          inputMode="numeric"
          placeholder="Leave blank for no limit"
          className="tabular-nums"
        />
      </Field>
      <Field label="QR image" optional htmlFor="upi-qr">
        <DropZone id="upi-qr" name="qr" title="Drop QR image here or click to browse" sub="Optional. PNG, JPEG, GIF, or WebP, up to 5 MB." />
      </Field>
      {qrReady ? (
        <div className="mt-4">
          <div className="text-[0.74rem] font-semibold tracking-[0.06em] text-muted-foreground uppercase">Saved QR image</div>
          <QrFrame src="/media/qr" alt="UPI QR" className="mt-1.5" />
        </div>
      ) : null}
      <WizardFooter />
    </form>
  );
}

export function PlanStep({ saved, groups, botUsername }: { saved: PostedPlan; groups: Group[]; botUsername: string }) {
  const { state, key, action, onSubmit } = useFormAction(savePlanStep);
  const values = state.values ?? saved;
  return (
    <form key={key} action={action} onSubmit={onSubmit}>
      <FormError error={state.error} />
      <div className="grid items-start gap-x-[18px] wide:grid-cols-2">
        <Field label="Plan name" htmlFor="plan-name" className="wide:mt-0">
          <Input id="plan-name" name="name" defaultValue={values.name} placeholder="VIP Access" required />
        </Field>
        <Field label="Price in rupees" htmlFor="plan-price" className="wide:mt-0">
          <Input
            id="plan-price"
            name="price_inr"
            defaultValue={values.priceInr}
            inputMode="numeric"
            placeholder="499"
            className="tabular-nums"
            required
          />
        </Field>
      </div>
      <Field label="Description" htmlFor="plan-desc">
        <Textarea id="plan-desc" name="description" defaultValue={values.description} placeholder="What the buyer receives after approval" />
      </Field>
      <div className="mt-4">
        <GroupPicker fieldId="plan-group" groups={groups} selected={values.groupChatId} botUsername={botUsername} />
        <Field
          label="Group title"
          htmlFor="plan-group-title"
          help="Shown inside the admin console to identify this group. Leave this blank to keep the name Telegram already sent."
        >
          <Input id="plan-group-title" name="group_title" defaultValue={values.groupTitle} placeholder="VIP Group" />
        </Field>
      </div>
      <WizardFooter />
    </form>
  );
}
