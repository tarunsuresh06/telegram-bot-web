import type { Metadata } from "next";

import { Flash } from "@/components/flash";
import { PageHead } from "@/components/page-head";
import { gate } from "@/lib/auth/gate";
import { listMessages } from "@/lib/data/messages";
import { MessagesForm } from "./messages-form";

export const metadata: Metadata = { title: "Messages" };

export default async function MessagesPage() {
  await gate("console");
  return (
    <>
      <Flash />
      <PageHead
        title="Messages"
        help="These texts are sent by the bot. Plan name, price, and description are edited on the plan itself."
      />
      <MessagesForm saved={await listMessages()} />
    </>
  );
}
