import { ImageIcon, MessageSquareIcon, QrCodeIcon, Settings2Icon, UsersIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { ActiveBadge, Copy, Inset, InsetLabel, KpiCard, Quiet, ThumbTile, atLimit, usageText } from "@/components/display";
import { Flash } from "@/components/flash";
import { CardHead, PageHead, Panel } from "@/components/page-head";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { gate } from "@/lib/auth/gate";
import { ticketAutoClosedText } from "@/lib/bot-texts";
import { BOT_IN_GROUP, PLACEHOLDER_GROUP_IDS } from "@/lib/constants";
import { listGroups } from "@/lib/data/groups";
import { listMessages } from "@/lib/data/messages";
import { listAllPlans } from "@/lib/data/plans";
import { listProofImages } from "@/lib/data/proofs";
import { ticketAutoCloseDays } from "@/lib/data/settings";
import { closeInactiveTickets, countOpenTickets } from "@/lib/data/tickets";
import { listUpiUsage } from "@/lib/data/upi";
import { plural } from "@/lib/format";
import { fileExists } from "@/lib/uploads";
import { saveGroupTitle } from "./overview-actions";

export const metadata: Metadata = { title: "Overview" };

export default async function OverviewPage() {
  await gate("console");
  await closeInactiveTickets(ticketAutoClosedText);
  const [messages, plans, groupRows, upiAccounts, proofRows, openTickets, autoCloseDays] = await Promise.all([
    listMessages(),
    listAllPlans(),
    listGroups(),
    listUpiUsage(),
    listProofImages(),
    countOpenTickets(),
    ticketAutoCloseDays(),
  ]);
  const groups = groupRows.map((group) => ({
    group,
    plans: plans.filter((plan) => plan.groupChatId === group.chatId).map((plan) => plan.name),
    placeholder: PLACEHOLDER_GROUP_IDS.has(group.chatId),
  }));
  const proofs = await Promise.all(proofRows.map(async (image) => ({ image, exists: await fileExists(image.filePath) })));
  const activeUpi = upiAccounts.filter((item) => item.account.isActive);
  const activePlans = plans.filter((plan) => plan.isActive).length;
  const placeholderGroups = groups.filter((item) => item.placeholder).length;

  return (
    <>
      <Flash />
      <PageHead
        title="Current content"
        help="Changes here are what buyers see on their next message. Prices are always the current plan price."
        actions={
          <>
            <Button variant="secondary" size="sm" asChild>
              <Link href="/messages">Edit messages</Link>
            </Button>
            <Button size="sm" asChild>
              <Link href="/plans/new">Add plan</Link>
            </Button>
          </>
        }
      />

      <div className="mb-5 grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-3.5 max-wide:grid-cols-2 max-[520px]:grid-cols-1">
        <KpiCard label="Active plans" value={activePlans} sub={`${plans.length} total configured`} />
        <KpiCard
          label="Telegram groups"
          value={groups.length}
          sub={placeholderGroups ? <Badge variant="warn">{placeholderGroups} placeholder</Badge> : "All groups assigned"}
        />
        <KpiCard
          label="UPI accounts"
          value={activeUpi.length}
          sub={`${activeUpi.filter(atLimit).length} at the 24-hour limit`}
        />
        <KpiCard label="Proof images" value={proofs.length} sub="Shown after plan selection" />
        <KpiCard
          label="Open tickets"
          value={openTickets}
          sub={
            autoCloseDays === 0
              ? "Auto-close is off"
              : `Closes after ${plural(autoCloseDays, "day")} with no user reply`
          }
        />
      </div>

      <div className="flex flex-col gap-[18px]">
        <div className="grid items-start gap-5 wide:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
          <Panel>
            <CardHead title="Messages" icon={<MessageSquareIcon />}>
              <Button variant="secondary" size="sm" asChild>
                <Link href="/messages">Edit messages</Link>
              </Button>
            </CardHead>
            <div className="flex flex-col gap-3">
              {(
                [
                  ["Welcome", messages.welcome],
                  ["Short info", messages.short_info],
                  ["Success", messages.approved],
                  ["Rejection", messages.rejected],
                ] as const
              ).map(([label, body]) => (
                <Inset key={label}>
                  <InsetLabel>{label}</InsetLabel>
                  <Copy>{body || "—"}</Copy>
                </Inset>
              ))}
            </div>
          </Panel>

          <div className="flex flex-col gap-[18px]">
            <Panel>
              <CardHead title="UPI" icon={<QrCodeIcon />}>
                <Button variant="secondary" size="sm" asChild>
                  <Link href="/upi">Edit UPI</Link>
                </Button>
              </CardHead>
              {upiAccounts.length ? (
                <div className="flex flex-col gap-3">
                  {upiAccounts.map((item) => (
                    <Inset key={item.account.id}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-[0.88em]">{item.account.upiId}</span>
                        <ActiveBadge active={item.account.isActive} />
                      </div>
                      <Quiet className="mt-1.5">{usageText(item)}</Quiet>
                    </Inset>
                  ))}
                </div>
              ) : (
                <Quiet>No UPI accounts yet.</Quiet>
              )}
            </Panel>

            <Panel>
              <CardHead title="Proof images" icon={<ImageIcon />}>
                <Button variant="secondary" size="sm" asChild>
                  <Link href="/proofs">Edit proofs</Link>
                </Button>
              </CardHead>
              {proofs.length ? (
                <div className="grid grid-cols-[repeat(auto-fill,minmax(110px,1fr))] gap-3">
                  {proofs.map((item, index) =>
                    item.exists ? (
                      <ThumbTile
                        key={item.image.id}
                        src={`/media/proofs/${item.image.id}`}
                        alt={`Proof ${index + 1}`}
                        title={`Click to enlarge proof ${index + 1}`}
                        position={index + 1}
                      />
                    ) : (
                      <Inset key={item.image.id}>
                        <Quiet>Missing file: {item.image.filePath}</Quiet>
                      </Inset>
                    ),
                  )}
                </div>
              ) : (
                <Quiet>No proof images.</Quiet>
              )}
            </Panel>
          </div>
        </div>

        <Panel>
          <CardHead title="Plans" icon={<Settings2Icon />}>
            <Button variant="secondary" size="sm" asChild>
              <Link href="/plans">Manage plans</Link>
            </Button>
          </CardHead>
          {plans.length ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Price</TableHead>
                  <TableHead>Group</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {plans.map((plan) => (
                  <TableRow key={plan.id}>
                    <TableCell>
                      <Link href={`/plans/${plan.id}`} className="font-semibold text-white no-underline hover:underline">
                        {plan.name}
                      </Link>
                    </TableCell>
                    <TableCell className="tabular-nums">
                      <strong>₹{plan.priceInr}</strong>
                    </TableCell>
                    <TableCell>
                      <span className="font-mono text-[0.88em]">{plan.groupChatId ?? "Not set"}</span>{" "}
                      {plan.groupChatId !== null && PLACEHOLDER_GROUP_IDS.has(plan.groupChatId) ? (
                        <Badge variant="warn">Placeholder</Badge>
                      ) : null}
                    </TableCell>
                    <TableCell>
                      <ActiveBadge active={plan.isActive} off="Disabled" />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <Quiet>No plans yet.</Quiet>
          )}
        </Panel>

        <Panel>
          <CardHead title="Groups" icon={<UsersIcon />} />
          <p className="mb-4 text-[0.9rem] text-subtle-foreground">
            One plan uses one group. Groups appear when the bot is added, or when someone sends a message the bot can see. Each
            approval creates a new invite. The link allows 1 person and expires in 1 hour. The link below is only the latest one
            that was issued.
          </p>
          {groups.length ? (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(310px,1fr))] gap-3.5 max-[520px]:grid-cols-1">
              {groups.map(({ group, plans: linked, placeholder }) => (
                <div key={group.id} className="flex flex-col gap-3 rounded-md border border-border bg-black p-4">
                  <div>
                    <h3 className="text-[0.98rem] font-semibold">{group.title || "Untitled group"}</h3>
                    <p className="mt-1 text-[0.9rem] text-subtle-foreground">
                      Chat ID <span className="font-mono text-[0.88em]">{group.chatId}</span>
                    </p>
                    {placeholder ? (
                      <div className="mt-2">
                        <Badge variant="warn" className="h-auto whitespace-normal">
                          Placeholder — approvals will fail until this is a real group
                        </Badge>
                      </div>
                    ) : BOT_IN_GROUP.has(group.botStatus ?? "") ? (
                      <div className="mt-2">
                        <Badge variant="ok">Bot is in</Badge>
                      </div>
                    ) : group.botStatus === "left" || group.botStatus === "kicked" ? (
                      <div className="mt-2">
                        <Badge variant="off">Bot has left</Badge>
                      </div>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[0.82rem] text-muted-foreground">Plans:</span>
                    {linked.length ? (
                      linked.map((name) => (
                        <Badge key={name} variant="neutral">
                          {name}
                        </Badge>
                      ))
                    ) : (
                      <span className="text-[0.82rem] text-muted-foreground">None</span>
                    )}
                  </div>
                  {group.lastInviteLink ? (
                    <Inset>
                      <InsetLabel>Latest invite</InsetLabel>
                      <Copy className="font-mono text-[0.8rem]">{group.lastInviteLink}</Copy>
                      {group.lastInviteExpiresAt ? (
                        <p className="mt-1 text-[0.78rem] text-muted-foreground">Expires {group.lastInviteExpiresAt}</p>
                      ) : null}
                    </Inset>
                  ) : (
                    <p className="text-[0.84rem] text-muted-foreground">No invite has been issued for this group yet.</p>
                  )}
                  <form action={saveGroupTitle.bind(null, group.id)} className="mt-auto flex items-center gap-2">
                    <Input name="title" defaultValue={group.title} placeholder="Group title" aria-label="Group title" className="flex-1" />
                    <Button variant="secondary" size="sm" type="submit" className="whitespace-nowrap">
                      Save title
                    </Button>
                  </form>
                </div>
              ))}
            </div>
          ) : (
            <Quiet>Groups appear when a plan has a group id.</Quiet>
          )}
        </Panel>
      </div>
    </>
  );
}
