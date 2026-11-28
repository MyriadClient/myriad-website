import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";

/** The developer dashboard's own shell: an app with a sidebar, not the site's header and footer. */
export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <TooltipProvider delayDuration={0}>
      {children}
      <Toaster position="bottom-right" />
    </TooltipProvider>
  );
}
