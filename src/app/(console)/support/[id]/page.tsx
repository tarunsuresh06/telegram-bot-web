import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Field } from "@/components/field";
import { Flash } from "@/components/flash";
import { CardFooterRow, CardHead, PageHead, Panel } from "@/components/page-head";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { gate } from "@/lib/auth/gate";
import { ticketAutoClosedText } from "@/lib/bot-texts";
import { TICKET_MESSAGE_LIMIT } from "@/lib/constants";
import { closeInactiveTickets, getTicket, listTicketMessages } from "@/lib/data/tickets";
import { getUser } from "@/lib/data/users";
import { displayUser, stamp } from "@/lib/format";
import { routeId } from "@/lib/route-id";
import { cn } from "@/lib/utils";
import { closeTicketNow, replyToTicket } from "../actions";

export async function generateMetadata({ params }: PageProps<"/support/[id]">): Promise<Metadata> {
  return { title: `Ticket #${(await params).id}` };
}

export default async function TicketPage({ params }: PageProps<"/support/[id]">) {
  await gate("console");
  const ticketId = routeId((await params).id);
  await closeInactiveTickets(ticketAutoClosedText);
  const ticket = await getTicket(ticketId);
  if (!ticket) notFound();
  const [buyer, messages] = await Promise.all([getUser(ticket.userId), listTicketMessages(ticketId)]);
  const who = buyer ? displayUser(buyer) : `User ${ticket.userId}`;
  const open = ticket.status === "open";

  return (
    <>
      <Flash />
      <PageHead
        title={`Ticket #${ticket.id}`}
        help={`${who} · ${ticket.userId} · ${ticket.categoryName}`}
        actions={
          <>
            {open ? <Badge variant="ok">Open</Badge> : <Badge variant="neutral">Closed</Badge>}
            <Button variant="secondary" size="sm" asChild>
              <Link href="/support">All tickets</Link>
            </Button>
          </>
        }
      />
      <Panel>
        <div className="flex flex-col gap-3">
          {messages.map((item) => (
            <article
              key={item.id}
              className={cn(
                "rounded-md border border-border bg-muted px-3.5 py-3",
                item.sender === "staff" && "border-ok-border",
              )}
            >
              <div className="mb-1.5 flex justify-between gap-3 text-[0.78rem] text-subtle-foreground">
                <strong>
                  {item.sender === "staff" ? (item.staffLabel ? `Staff · ${item.staffLabel}` : "Staff") : "User"}
                </strong>
                <span>{stamp(item.createdAt)}</span>
              </div>
              <div className="copy-text">{item.message}</div>
            </article>
          ))}
        </div>
      </Panel>

      {open ? (
        <div className="mt-5 grid items-start gap-[18px] wide:grid-cols-2">
          <Panel>
            <form action={replyToTicket.bind(null, ticket.id)}>
              <CardHead title="Reply" />
              <Field
                label="Message to the user"
                htmlFor="ticket-reply"
                help={`The bot sends this to the user. ${TICKET_MESSAGE_LIMIT} characters or fewer.`}
              >
                <Textarea id="ticket-reply" name="message" required />
              </Field>
              <CardFooterRow>
                <Button type="submit">Send reply</Button>
              </CardFooterRow>
            </form>
          </Panel>
          <Panel>
            <form action={closeTicketNow.bind(null, ticket.id)}>
              <CardHead title="Close ticket" />
              <p className="text-[0.9rem] text-subtle-foreground">
                Closing lets this user open a new ticket. They are told in the bot. If they stay quiet, the ticket also closes on
                its own after the auto-close window.
              </p>
              <CardFooterRow>
                <Button variant="destructive" type="submit">
                  Close ticket
                </Button>
              </CardFooterRow>
            </form>
          </Panel>
        </div>
      ) : null}
    </>
  );
}
