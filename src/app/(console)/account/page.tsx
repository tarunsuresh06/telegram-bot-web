import type { Metadata } from "next";

import { Flash } from "@/components/flash";
import { PageHead } from "@/components/page-head";
import { gate } from "@/lib/auth/gate";
import { AccountForm } from "./account-form";

export const metadata: Metadata = { title: "Password" };

export default async function AccountPage() {
  const staff = await gate("console");
  return (
    <>
      <Flash />
      <PageHead title="Change password" help={`Update the password for your staff account (${staff.username}).`} />
      <AccountForm />
    </>
  );
}
