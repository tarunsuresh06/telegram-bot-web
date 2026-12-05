import type { Metadata } from "next";
import Link from "next/link";

import { ActiveBadge, QrFrame, Quiet, atLimit, usageText } from "@/components/display";
import { Flash } from "@/components/flash";
import { CardHead, Notice, PageHead, Panel } from "@/components/page-head";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { gate } from "@/lib/auth/gate";
import { listUpiUsage } from "@/lib/data/upi";
import { addUpi } from "./actions";
import { UpiForm } from "./upi-form";

export const metadata: Metadata = { title: "UPI" };

export default async function UpiPage() {
  await gate("console");
  const accounts = await listUpiUsage();
  return (
    <>
      <Flash />
      <PageHead
        title="UPI"
        help="One list for the whole shop. A buyer who opens a plan sees one active account, chosen at random from accounts still under their 24-hour payment count."
      />
      <Notice>
        Leave “Payments per 24 hours” blank for no limit. Turning off Active hides an account. Delete is only available when no
        payment was ever assigned to it.
      </Notice>
      {accounts.length ? (
        <div className="flex flex-col gap-[18px]">
          {accounts.map((item) => (
            <Panel key={item.account.id}>
              <CardHead title={<span className="font-mono">{item.account.upiId}</span>}>
                <ActiveBadge active={item.account.isActive} />
                {atLimit(item) ? <Badge variant="warn">At the limit</Badge> : null}
                <Button variant="secondary" size="sm" asChild>
                  <Link href={`/upi/${item.account.id}`}>Edit</Link>
                </Button>
              </CardHead>
              <p className="text-[0.9rem] text-subtle-foreground">{usageText(item)}</p>
              {item.account.qrPath ? (
                <QrFrame src={`/media/upi/${item.account.id}`} alt={`QR for ${item.account.upiId}`} />
              ) : (
                <Quiet>No QR image.</Quiet>
              )}
            </Panel>
          ))}
        </div>
      ) : (
        <Quiet>No UPI accounts yet. Add the first one below.</Quiet>
      )}
      <UpiForm save={addUpi} saved={{ upiId: "", dailyPaymentLimit: "", isActive: true }} />
    </>
  );
}
