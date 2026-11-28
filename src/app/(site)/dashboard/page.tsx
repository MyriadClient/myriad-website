import type { Metadata } from "next";
import { Dashboard } from "@/components/Dashboard";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "Developer dashboard",
  description: "Manage your invite-only Myriad addons: codes, players and visibility.",
  robots: { index: false, follow: false },
};

/** The developer dashboard: everything on it comes from Myriad's API, with the developer's GitHub sign-in. */
export default function DashboardPage() {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6">
      <Dashboard api={site.api} />
    </main>
  );
}
