import type { Metadata } from "next";

import { AuthHeader, AuthShell } from "@/components/auth-shell";
import { Panel } from "@/components/page-head";
import { gate } from "@/lib/auth/gate";
import { SetupForm } from "./setup-form";

export const metadata: Metadata = { title: "Create staff account" };

export default async function SetupPage() {
  await gate("setup");
  return (
    <AuthShell>
      <Panel>
        <AuthHeader
          eyebrow="Initial setup"
          title="Create the first staff account"
          help="This account can edit plans, messages, UPI details, and proof images. After this, you set up the shop. Nothing is filled in for you."
        />
        <SetupForm />
      </Panel>
    </AuthShell>
  );
}
