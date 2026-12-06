"use client";

import { FileUser } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { useStore } from "@/lib/store";
import { EmptyState } from "./ui";

export function RequireProfile({ children }: { children: ReactNode }) {
  const hasProfile = useStore((s) => Boolean(s.profile));
  if (hasProfile) return <>{children}</>;
  return (
    <EmptyState
      icon={<FileUser className="size-5" />}
      title="Start with your background"
      action={
        <Link href="/app/onboarding" className="inline-flex h-9 items-center rounded-lg bg-brand-600 px-3.5 text-sm font-medium text-white hover:bg-brand-700">
          Upload your CV
        </Link>
      }
    >
      Founders are ranked by what you share with them, so we need your CV first. It stays in your browser.
    </EmptyState>
  );
}
