import type { Metadata } from "next";
import { DraftsView } from "@/components/drafts";
import { RequireProfile } from "@/components/require-profile";

export const metadata: Metadata = { title: "Drafts" };

export default function DraftsPage() {
  return (
    <RequireProfile>
      <DraftsView />
    </RequireProfile>
  );
}
