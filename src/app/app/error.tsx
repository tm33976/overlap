"use client";

import { RotateCcw } from "lucide-react";
import { Button, EmptyState } from "@/components/ui";

export default function AppError({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <EmptyState title="Something went wrong" action={<Button icon={<RotateCcw className="size-4" />} onClick={reset}>Try again</Button>}>
      {error.message}
    </EmptyState>
  );
}
