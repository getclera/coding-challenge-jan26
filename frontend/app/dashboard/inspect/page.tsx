"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function InspectPage() {
  const router = useRouter();

  useEffect(() => {
    // Redirect to the unified dashboard
    router.push("/dashboard");
  }, [router]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-zinc-50 to-zinc-100 dark:from-zinc-900 dark:to-zinc-950">
      <div className="text-center">
        <div className="text-6xl">🔄</div>
        <p className="mt-4 text-lg font-medium">Redirecting to unified dashboard...</p>
        <p className="mt-2 text-sm text-muted">
          The inspect view has been merged into the main dashboard
        </p>
      </div>
    </div>
  );
}
