"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { PageSkeleton } from "@/components/app-shell";
import { useStore } from "@/lib/store";

export default function AppHome() {
  const router = useRouter();
  const hasProfile = useStore((s) => Boolean(s.profile));
  useEffect(() => {
    router.replace(hasProfile ? "/app/people" : "/app/onboarding");
  }, [hasProfile, router]);
  return <PageSkeleton />;
}
