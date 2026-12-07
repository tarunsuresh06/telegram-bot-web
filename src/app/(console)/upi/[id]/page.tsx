import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ConfirmSubmit } from "@/components/confirm-submit";
import { Flash } from "@/components/flash";
import { PageHead, Panel } from "@/components/page-head";
import { Button } from "@/components/ui/button";
import { gate } from "@/lib/auth/gate";
import { getUpiAccount } from "@/lib/data/upi";
import { routeId } from "@/lib/route-id";
import { fileExists } from "@/lib/uploads";
import { editUpi, removeUpi, removeUpiQr } from "../actions";
import { UpiForm } from "../upi-form";

export async function generateMetadata({ params }: PageProps<"/upi/[id]">): Promise<Metadata> {
  await gate("console");
  const { id } = await params;
  const account = /^[0-9]+$/.test(id) ? await getUpiAccount(Number(id)) : null;
  return { title: account ? `Edit ${account.upiId}` : "UPI" };
}

export default async function EditUpiPage({ params }: PageProps<"/upi/[id]">) {
  await gate("console");
  const account = await getUpiAccount(routeId((await params).id));
  if (!account) notFound();
  const qrReady = await fileExists(account.qrPath, "qr");
  return (
    <>
      <Flash />
      <PageHead
        title="Edit UPI"
        help="Buyers who already opened a plan keep the UPI they were shown until that checkout is no longer eligible."
        actions={
          <Button variant="secondary" size="sm" asChild>
            <Link href="/upi">Back to UPI</Link>
          </Button>
        }
      />
      <div className="flex flex-col gap-[18px]">
        <UpiForm
          save={editUpi.bind(null, account.id)}
          saved={{
            upiId: account.upiId,
            dailyPaymentLimit: account.dailyPaymentLimit === null ? "" : String(account.dailyPaymentLimit),
            isActive: account.isActive,
          }}
          account={{ id: account.id, upiId: account.upiId, qrReady }}
        />
        {qrReady ? (
          <Panel>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-[0.98rem] font-semibold">Remove the QR image</h3>
                <p className="mt-1 text-[0.9rem] text-subtle-foreground">
                  Buyers will only see the UPI ID until you upload another image.
                </p>
              </div>
              <form action={removeUpiQr.bind(null, account.id)}>
                <Button variant="destructive" size="sm" type="submit">
                  Remove QR
                </Button>
              </form>
            </div>
          </Panel>
        ) : null}
        <Panel className="border-danger-border bg-[linear-gradient(180deg,rgba(239,68,68,0.05),var(--card)_70%)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-[0.98rem] font-semibold">Delete this UPI account</h3>
              <p className="mt-1 text-[0.9rem] text-subtle-foreground">
                Only accounts with no assigned payments can be deleted. Turn off Active to hide one that already has a payment.
              </p>
            </div>
            <form action={removeUpi.bind(null, account.id)}>
              <ConfirmSubmit variant="destructive" question="Delete this UPI account?">
                Delete UPI
              </ConfirmSubmit>
            </form>
          </div>
        </Panel>
      </div>
    </>
  );
}
