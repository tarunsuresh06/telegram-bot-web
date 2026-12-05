import { ConsoleShell } from "@/components/console-shell";
import { gate } from "@/lib/auth/gate";

export default async function ConsoleLayout({ children }: LayoutProps<"/">) {
  // Each page and action checks access itself; this only supplies the username.
  const staff = await gate("console");
  return <ConsoleShell username={staff.username}>{children}</ConsoleShell>;
}
