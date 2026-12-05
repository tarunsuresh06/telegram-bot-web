"use client";

import Link from "next/link";

import { Field } from "@/components/field";
import { FormError } from "@/components/flash-list";
import { GroupPicker } from "@/components/group-picker";
import { CardFooterRow, Panel } from "@/components/page-head";
import { SubmitButton } from "@/components/submit-button";
import { ToggleRow } from "@/components/toggle-row";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { FormState } from "@/lib/action-state";
import type { Group } from "@/lib/data/types";
import type { PostedPlan } from "@/lib/forms";
import { useFormAction } from "@/lib/use-form-action";

export function PlanForm({
  save,
  saved,
  groups,
  botUsername,
}: {
  save: (previous: FormState<PostedPlan>, form: FormData) => Promise<FormState<PostedPlan>>;
  saved: PostedPlan;
  groups: Group[];
  botUsername: string;
}) {
  const { state, key, action, onSubmit } = useFormAction(save);
  const values = state.values ?? saved;
  return (
    <Panel>
      <form key={key} action={action} onSubmit={onSubmit}>
        <FormError error={state.error} />
        <div className="grid items-start gap-[18px] wide:grid-cols-2">
          <div>
            <Field label="Name" htmlFor="plan-name">
              <Input id="plan-name" name="name" defaultValue={values.name} required />
            </Field>
            <Field label="Description" htmlFor="plan-desc">
              <Textarea id="plan-desc" name="description" defaultValue={values.description} />
            </Field>
            <Field label="Price in rupees" htmlFor="plan-price">
              <Input id="plan-price" name="price_inr" defaultValue={values.priceInr} inputMode="numeric" className="tabular-nums" required />
            </Field>
          </div>
          <div>
            <GroupPicker fieldId="plan-group" groups={groups} selected={values.groupChatId} botUsername={botUsername} />
            <Field label="Group title" htmlFor="plan-group-title" help="Plans that share this group id also share this title.">
              <Input id="plan-group-title" name="group_title" defaultValue={values.groupTitle} />
            </Field>
            <Field label="Sort order" htmlFor="plan-sort">
              <Input id="plan-sort" name="sort_order" defaultValue={values.sortOrder} inputMode="numeric" className="tabular-nums" required />
            </Field>
            <ToggleRow label="Active" help="Visible to buyers in the bot menu" defaultChecked={values.isActive} />
          </div>
        </div>
        <CardFooterRow>
          <SubmitButton>Save plan</SubmitButton>
          <Button variant="secondary" asChild>
            <Link href="/plans">Back</Link>
          </Button>
        </CardFooterRow>
      </form>
    </Panel>
  );
}
