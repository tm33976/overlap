import type { Metadata } from "next";
import { PageHeader } from "@/components/app-shell";
import { DatabaseView, databaseSummary } from "@/components/database-view";

export const metadata: Metadata = { title: "Database" };

export default function AppDataPage() {
  return (
    <div className="min-h-full">
      <PageHeader title="Database" subtitle={databaseSummary()} />
      <div className="mx-auto max-w-6xl p-5 md:p-7">
        <DatabaseView />
      </div>
    </div>
  );
}
