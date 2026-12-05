"use client";

import { ErrorView } from "@/components/error-view";

export default function RootError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <div className="auth-glow grid min-h-screen place-items-center px-5">
      <ErrorView retry={retry} />
    </div>
  );
}
