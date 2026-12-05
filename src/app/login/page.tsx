import type { Metadata } from "next";

import { AuthHeader, AuthShell } from "@/components/auth-shell";
import { Panel } from "@/components/page-head";
import { gate } from "@/lib/auth/gate";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage() {
  await gate("login");
  return (
    <AuthShell>
      <Panel>
        <AuthHeader
          eyebrow="Staff access"
          title="Staff log in"
          help="Sign in to manage bot messages, plans, UPI details, and proof images."
        />
        <LoginForm />
      </Panel>
    </AuthShell>
  );
}
