import type { Metadata } from "next";
import { RequireProfile } from "@/components/require-profile";
import { TrackerView } from "@/components/tracker";

export const metadata: Metadata = { title: "Tracker" };

export default function TrackerPage() {
  return (
    <RequireProfile>
      <TrackerView />
    </RequireProfile>
  );
}
