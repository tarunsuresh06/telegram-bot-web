import Link from "next/link";

import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="auth-glow grid min-h-screen place-items-center px-5">
      <div className="max-w-[430px] text-center">
        <h1 className="mb-1.5 text-[1.5rem] font-bold">Not found</h1>
        <p className="text-[0.9rem] text-subtle-foreground">That page does not exist, or the item was removed.</p>
        <Button asChild className="mt-5">
          <Link href="/">Back to the console</Link>
        </Button>
      </div>
    </div>
  );
}
