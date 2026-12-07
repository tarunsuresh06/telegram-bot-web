import { CheckIcon } from "lucide-react";
import type { Metadata } from "next";

import { AuthShell } from "@/components/auth-shell";
import { Copy, Inset, InsetLabel, QrFrame, Quiet, ThumbTile } from "@/components/display";
import { DropZone } from "@/components/drop-zone";
import { Field } from "@/components/field";
import { Panel } from "@/components/page-head";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { gate } from "@/lib/auth/gate";
import { MAX_PROOF_IMAGES, ONBOARDING_LABELS, ONBOARDING_STEPS, type OnboardingStep } from "@/lib/constants";
import { getGroupByChatId, listJoinedGroups } from "@/lib/data/groups";
import { listMessages } from "@/lib/data/messages";
import { listAllPlans } from "@/lib/data/plans";
import { listProofImages } from "@/lib/data/proofs";
import { getSettings } from "@/lib/data/settings";
import { listUpiAccounts } from "@/lib/data/upi";
import { env } from "@/lib/env";
import { plural } from "@/lib/format";
import { currentStep } from "@/lib/onboarding";
import { cn } from "@/lib/utils";
import { fileExists } from "@/lib/uploads";
import { openShop, proofsNext, removeProofStep, uploadProofStep } from "./actions";
import { MessagesStep, PlanStep, UpiStep, WizardFooter } from "./step-forms";

export const metadata: Metadata = { title: "Set up your shop" };

function Steps({ step }: { step: OnboardingStep }) {
  const index = ONBOARDING_STEPS.indexOf(step);
  return (
    <ol aria-label="Setup steps" className="mb-[22px] grid grid-cols-5 gap-2 max-sm:grid-cols-2">
      {ONBOARDING_STEPS.map((key, at) => {
        const current = key === step;
        const done = at < index;
        return (
          <li
            key={key}
            aria-current={current ? "step" : undefined}
            className={cn(
              "flex min-w-0 items-center gap-2 rounded-sm border border-border bg-[#050505] px-2.5 py-[9px] text-[0.8rem] font-medium text-muted-foreground",
              current && "border-primary bg-muted font-semibold text-white",
              done && "border-input bg-card text-zinc-200",
            )}
          >
            <span
              className={cn(
                "grid size-[22px] shrink-0 place-items-center rounded-full border border-input bg-muted text-[0.74rem] font-bold text-muted-foreground tabular-nums",
                current && "border-primary bg-primary text-black",
                done && "border-ok-border bg-ok-bg text-ok",
              )}
            >
              {done ? <CheckIcon className="size-3" strokeWidth={3} aria-hidden /> : at + 1}
            </span>
            <span className="truncate">{ONBOARDING_LABELS[key]}</span>
          </li>
        );
      })}
    </ol>
  );
}

function SlotMeter({ used }: { used: number }) {
  return (
    <div aria-hidden className="mt-3 h-1.5 overflow-hidden rounded-full bg-neutral-900">
      <div className="h-full rounded-full bg-primary" style={{ width: `${Math.round((used / MAX_PROOF_IMAGES) * 100)}%` }} />
    </div>
  );
}

export default async function OnboardingPage() {
  const staff = await gate("onboarding");
  const step = await currentStep(staff.id);
  const [messages, plans, proofRows, accounts, settings] = await Promise.all([
    listMessages(),
    listAllPlans(),
    listProofImages(),
    listUpiAccounts(),
    getSettings(),
  ]);
  const plan = plans[0] ?? null;
  const group = plan?.groupChatId != null ? await getGroupByChatId(plan.groupChatId) : null;
  const proofs = await Promise.all(proofRows.map(async (image) => ({ image, exists: await fileExists(image.filePath, "proofs") })));
  const firstUpi = accounts[0] ?? null;
  const upiLimit = firstUpi?.dailyPaymentLimit ?? null;
  const qrReady = firstUpi !== null && (await fileExists(firstUpi.qrPath, "qr"));

  return (
    <AuthShell wide staff={staff}>
      <Panel>
        <div className="mb-[18px]">
          <div className="mb-2.5 flex items-center justify-between gap-2.5">
            <Badge variant="neutral">
              Step {ONBOARDING_STEPS.indexOf(step) + 1} of {ONBOARDING_STEPS.length}
            </Badge>
            <span className="text-[0.82rem] text-muted-foreground">Shop remains locked until finished</span>
          </div>
          <h1 className="mb-1.5 text-[1.5rem] font-bold">Set up your shop</h1>
          <p className="text-[0.9rem] text-subtle-foreground">Buyers stay out until you finish. These fields start empty.</p>
        </div>

        <Steps step={step} />

        {step === "messages" ? <MessagesStep saved={messages} /> : null}

        {step === "upi" ? (
          <UpiStep
            saved={{ upiId: firstUpi?.upiId ?? "", dailyPaymentLimit: upiLimit === null ? "" : String(upiLimit) }}
            qrReady={qrReady}
          />
        ) : null}

        {step === "plan" ? (
          <PlanStep
            saved={{
              name: plan?.name ?? "",
              description: plan?.description ?? "",
              priceInr: plan ? String(plan.priceInr) : "",
              groupChatId: plan?.groupChatId != null ? String(plan.groupChatId) : "",
              groupTitle: group?.title ?? "",
              sortOrder: "1",
              isActive: true,
            }}
            groups={await listJoinedGroups()}
            botUsername={env().botUsername}
          />
        ) : null}

        {step === "proofs" ? (
          <>
            <Inset className="mb-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[0.9rem] font-semibold text-white">Optional proof gallery</span>
                <Badge variant="neutral" className="tabular-nums">
                  {proofs.length} / {MAX_PROOF_IMAGES} uploaded
                </Badge>
              </div>
              <p className="mt-1 text-[0.9rem] text-subtle-foreground">
                Optional. Buyers see up to {MAX_PROOF_IMAGES} images after they choose a plan. You can skip this step.
              </p>
              <SlotMeter used={proofs.length} />
            </Inset>
            {proofs.length < MAX_PROOF_IMAGES ? (
              <form action={uploadProofStep}>
                <Field label="Proof image" htmlFor="proof-file">
                  <DropZone id="proof-file" name="proof" title="Drop proof image here or click to browse" required />
                </Field>
                <Button variant="secondary" type="submit" className="mt-3.5">
                  Add image
                </Button>
              </form>
            ) : null}
            {proofs.length ? (
              <div className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-3">
                {proofs.map((item, index) =>
                  item.exists ? (
                    <div key={item.image.id} className="flex flex-col overflow-hidden rounded-md border border-border bg-black">
                      <ThumbTile src={`/media/proofs/${item.image.id}`} alt={`Proof ${index + 1}`} title="Click to enlarge" position={index + 1} />
                      <form action={removeProofStep.bind(null, item.image.id)} className="px-2.5 py-2">
                        <Button variant="destructive" size="sm" type="submit" className="w-full">
                          Remove
                        </Button>
                      </form>
                    </div>
                  ) : null,
                )}
              </div>
            ) : (
              <Inset className="mt-3.5 text-center">
                <Quiet>No proof images yet.</Quiet>
              </Inset>
            )}
            <form action={proofsNext}>
              <WizardFooter />
            </form>
          </>
        ) : null}

        {step === "review" ? (
          <>
            <div className="grid gap-3">
              <div className="grid gap-3 wide:grid-cols-2">
                <Inset>
                  <InsetLabel>Welcome</InsetLabel>
                  <Copy>{messages.welcome}</Copy>
                </Inset>
                <Inset>
                  <InsetLabel>Short info</InsetLabel>
                  <Copy>{messages.short_info}</Copy>
                </Inset>
              </div>
              <div className="grid gap-3 wide:grid-cols-2">
                <Inset>
                  <InsetLabel>Success message</InsetLabel>
                  {messages.approved ? <Copy>{messages.approved}</Copy> : <Quiet>Standard approval text (with invite link)</Quiet>}
                </Inset>
                <Inset>
                  <InsetLabel>Rejection message</InsetLabel>
                  {messages.rejected ? <Copy>{messages.rejected}</Copy> : <Quiet>Standard rejection text</Quiet>}
                </Inset>
              </div>
              <div className="grid gap-3 wide:grid-cols-2">
                <Inset>
                  <InsetLabel>UPI</InsetLabel>
                  <Copy className="font-mono">{settings.upiId}</Copy>
                  <Quiet className="mt-1">{upiLimit ? `${upiLimit} payments per 24 hours` : "No 24-hour payment limit"}</Quiet>
                  {qrReady ? (
                    <QrFrame src="/media/qr" alt="UPI QR" className="mt-2.5" />
                  ) : (
                    <Quiet className="mt-1">No QR image.</Quiet>
                  )}
                </Inset>
                <Inset>
                  <InsetLabel>Plan</InsetLabel>
                  {plan ? (
                    <>
                      <Copy>
                        <strong>{plan.name}</strong> · <span className="tabular-nums">₹{plan.priceInr}</span>
                      </Copy>
                      {plan.description ? <p className="mt-1 text-[0.9rem] text-subtle-foreground">{plan.description}</p> : null}
                      <Quiet className="mt-1.5 font-mono">Group {plan.groupChatId}</Quiet>
                    </>
                  ) : (
                    <Quiet>No plan yet.</Quiet>
                  )}
                </Inset>
              </div>
              <Inset>
                <InsetLabel>Proofs</InsetLabel>
                <Copy>{plural(proofs.length, "image")}</Copy>
                {proofs.length ? (
                  <div className="mt-2.5 grid grid-cols-[repeat(auto-fill,minmax(110px,1fr))] gap-3">
                    {proofs.map((item, index) =>
                      item.exists ? (
                        <ThumbTile key={item.image.id} src={`/media/proofs/${item.image.id}`} alt={`Proof ${index + 1}`} position={index + 1} />
                      ) : null,
                    )}
                  </div>
                ) : null}
              </Inset>
            </div>
            <form action={openShop}>
              <WizardFooter next="Open the shop" />
            </form>
          </>
        ) : null}
      </Panel>
    </AuthShell>
  );
}
