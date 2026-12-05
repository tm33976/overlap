import type { Metadata } from "next";
import { PeopleView } from "@/components/people";
import { RequireProfile } from "@/components/require-profile";

export const metadata: Metadata = { title: "People" };

export default function PeoplePage() {
  return (
    <RequireProfile>
      <PeopleView />
    </RequireProfile>
  );
}
