import type { Metadata } from "next";
import { Dashboard } from "@/components/dashboard/Dashboard";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "Developer dashboard",
  description: "Manage your invite-only Myriad addons: codes, players and visibility.",
  robots: { index: false, follow: false },
};

/** The developer dashboard: everything on it comes from Myriad's API, with the developer's GitHub sign-in. */
export default function DashboardPage() {
  return <Dashboard api={site.api} />;
}
