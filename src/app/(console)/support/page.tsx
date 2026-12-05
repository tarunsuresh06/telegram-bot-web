import type { Metadata } from "next";
import Link from "next/link";

import { Copy } from "@/components/display";
import { Field } from "@/components/field";
import { Flash } from "@/components/flash";
import { CardFooterRow, CardHead, PageHead, Panel } from "@/components/page-head";
import { ToggleRow } from "@/components/toggle-row";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { gate } from "@/lib/auth/gate";
import { ticketAutoClosedText } from "@/lib/bot-texts";
import { MAX_TICKET_AUTO_CLOSE_DAYS } from "@/lib/constants";
import { ticketAutoCloseDays } from "@/lib/data/settings";
import { listSupportCategories } from "@/lib/data/support";
import { closeInactiveTickets, listTickets, type TicketStatus } from "@/lib/data/tickets";
import { displayUser, stamp } from "@/lib/format";
import { addCategory, deleteCategory, saveAutoClose, saveCategory } from "./actions";

export const metadata: Metadata = { title: "Support" };

const LABELS: Record<TicketStatus, string> = { open: "open", closed: "closed", all: "matching" };
const FILTERS: { status: TicketStatus; label: string; href: string }[] = [
  { status: "open", label: "Open", href: "/support" },
  { status: "closed", label: "Closed", href: "/support?status=closed" },
  { status: "all", label: "All", href: "/support?status=all" },
];

export default async function SupportPage({ searchParams }: PageProps<"/support">) {
  await gate("console");
  await closeInactiveTickets(ticketAutoClosedText);
  const requested = (await searchParams).status;
  const status: TicketStatus = requested === "closed" || requested === "all" ? requested : "open";
  const [rows, categories, autoCloseDays] = await Promise.all([
    listTickets(status),
    listSupportCategories(),
    ticketAutoCloseDays(),
  ]);

  return (
    <>
      <Flash />
      <PageHead
        title="Support"
        help="Users open one ticket at a time with /support. Replies from this page are sent through the bot. A ticket closes when staff close it, or after the configured number of days with no reply from the user."
      />
      <div className="mb-4 flex flex-wrap items-center gap-2.5">
        {FILTERS.map((filter) => (
          <Button key={filter.status} size="sm" variant={filter.status === status ? "default" : "secondary"} asChild>
            <Link href={filter.href}>{filter.label}</Link>
          </Button>
        ))}
      </div>

      <section className="overflow-hidden rounded-lg border border-border bg-card">
        {rows.length ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Ticket</TableHead>
                <TableHead>User</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Opened</TableHead>
                <TableHead>Last user reply</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map(({ ticket, user }) => (
                <TableRow key={ticket.id}>
                  <TableCell>
                    <Link href={`/support/${ticket.id}`} className="font-semibold text-white no-underline hover:underline">
                      #{ticket.id}
                    </Link>
                  </TableCell>
                  <TableCell>
                    {user ? displayUser(user) : `User ${ticket.userId}`}
                    <div className="text-[0.82rem] text-muted-foreground">{ticket.userId}</div>
                  </TableCell>
                  <TableCell>{ticket.categoryName}</TableCell>
                  <TableCell className="whitespace-nowrap">{stamp(ticket.createdAt)}</TableCell>
                  <TableCell className="whitespace-nowrap">{stamp(ticket.lastUserMessageAt)}</TableCell>
                  <TableCell>
                    {ticket.status === "open" ? <Badge variant="ok">Open</Badge> : <Badge variant="neutral">Closed</Badge>}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <div className="p-[22px]">
            <Copy>No {LABELS[status]} tickets.</Copy>
          </div>
        )}
      </section>

      <div className="mt-5 grid items-start gap-[18px] wide:grid-cols-2">
        <Panel>
          <form action={saveAutoClose}>
            <CardHead title="Auto-close" />
            <Field
              label="Days with no reply from the user"
              htmlFor="auto-close-days"
              help="The default is 3. Use 0 to leave tickets open until a staff member closes them. The clock starts from the user's last message. A staff reply does not reset it."
            >
              <Input
                id="auto-close-days"
                type="number"
                name="days"
                min={0}
                max={MAX_TICKET_AUTO_CLOSE_DAYS}
                defaultValue={autoCloseDays}
                key={autoCloseDays}
                required
              />
            </Field>
            <CardFooterRow>
              <Button type="submit">Save auto-close</Button>
            </CardFooterRow>
          </form>
        </Panel>

        <Panel>
          <CardHead title="Categories" />
          <p className="text-[0.9rem] text-subtle-foreground">
            Buyers pick one of the active categories. Turn a category off to hide it from new tickets.
          </p>
          {categories.map((category) => (
            <form
              key={`${category.id}:${category.name}:${category.isActive}`}
              action={saveCategory.bind(null, category.id)}
              className="mt-3.5"
            >
              <Field label="Name" htmlFor={`category-${category.id}`}>
                <Input id={`category-${category.id}`} name="name" defaultValue={category.name} required />
              </Field>
              <ToggleRow label="Active" help="Shown when a user opens support" defaultChecked={category.isActive} />
              <CardFooterRow>
                <Button variant="secondary" size="sm" type="submit">
                  Save
                </Button>
                {category.ticketCount === 0 ? (
                  <Button variant="destructive" size="sm" type="submit" formNoValidate formAction={deleteCategory.bind(null, category.id)}>
                    Delete
                  </Button>
                ) : (
                  <span className="text-[0.82rem] text-muted-foreground">Used by {category.ticketCount} ticket(s)</span>
                )}
              </CardFooterRow>
            </form>
          ))}
          <form action={addCategory} className="mt-[18px]">
            <Field label="Add a category" htmlFor="new-category" help="40 characters or fewer, short enough for a Telegram button.">
              <Input id="new-category" name="name" placeholder="Payment Issue" required />
            </Field>
            <Button type="submit" className="mt-3.5">
              Add category
            </Button>
          </form>
        </Panel>
      </div>
    </>
  );
}
