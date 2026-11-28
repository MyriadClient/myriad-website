"use client";

import Link from "next/link";
import { BookOpen, ChevronsUpDown, Library, LogOut, Package } from "lucide-react";
import { MyriadMark } from "@/components/MyriadMark";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupLabel, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarMenuSkeleton,
  SidebarRail, useSidebar,
} from "@/components/ui/sidebar";
import type { Listing, Session } from "./api";

/** The dashboard's sidebar: the developer's invite-only addons, links out, and who's signed in. */
export function AppSidebar({ session, listings, loading, chosen, onChoose, onSignOut }: {
  session: Session;
  listings: Listing[];
  loading: boolean;
  chosen: string | null;
  onChoose: (id: string) => void;
  onSignOut: () => void;
}) {
  const { isMobile, setOpenMobile } = useSidebar();
  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild tooltip="Myriad">
              <Link href="/">
                <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-accent">
                  <MyriadMark size={18} />
                </div>
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-semibold">Myriad</span>
                  <span className="truncate text-xs text-muted-foreground">Developer dashboard</span>
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Your addons</SidebarGroupLabel>
          <SidebarMenu>
            {loading
              ? Array.from({ length: 2 }, (_, i) => (
                  <SidebarMenuItem key={i}>
                    <SidebarMenuSkeleton showIcon />
                  </SidebarMenuItem>
                ))
              : listings.map((l) => (
                  <SidebarMenuItem key={l.id}>
                    <SidebarMenuButton
                      isActive={l.id === chosen}
                      tooltip={l.name}
                      onClick={() => {
                        onChoose(l.id);
                        if (isMobile) setOpenMobile(false);
                      }}
                    >
                      <Package />
                      <span className="truncate">{l.name}</span>
                      {!l.listed && (
                        <Badge variant="outline" className="ml-auto h-5 px-1.5 text-[10px] group-data-[collapsible=icon]:hidden">
                          Unlisted
                        </Badge>
                      )}
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
            {!loading && listings.length === 0 && <p className="px-2 py-1 text-xs text-muted-foreground group-data-[collapsible=icon]:hidden">No invite-only addons yet.</p>}
          </SidebarMenu>
        </SidebarGroup>

        <SidebarGroup className="mt-auto">
          <SidebarGroupLabel>Help</SidebarGroupLabel>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton asChild tooltip="Invite-only addons">
                <Link href="/docs/develop/library/#invite-only-addons">
                  <BookOpen />
                  <span>Invite-only addons</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <SidebarMenuButton asChild tooltip="The Library">
                <Link href="/library/">
                  <Library />
                  <span>The Library</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <SidebarMenuButton size="lg" className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground">
                  <GitHubAvatar login={session.login} />
                  <div className="grid flex-1 text-left text-sm leading-tight">
                    <span className="truncate font-semibold">{session.login}</span>
                    <span className="truncate text-xs text-muted-foreground">Signed in with GitHub</span>
                  </div>
                  <ChevronsUpDown className="ml-auto size-4" />
                </SidebarMenuButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="min-w-56 rounded-lg" side={isMobile ? "bottom" : "right"} align="end" sideOffset={4}>
                <DropdownMenuLabel className="p-0 font-normal">
                  <div className="flex items-center gap-2 px-1 py-1.5 text-left text-sm">
                    <GitHubAvatar login={session.login} />
                    <div className="grid flex-1 leading-tight">
                      <span className="truncate font-semibold">{session.login}</span>
                      <span className="truncate text-xs text-muted-foreground">Session ends {new Date(session.expires).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}</span>
                    </div>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={onSignOut}>
                  <LogOut />
                  Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}

/** The developer's initials (no picture fetched from GitHub: nothing on this page talks to anyone but Myriad's API). */
function GitHubAvatar({ login }: { login: string }) {
  return (
    <Avatar className="size-8 rounded-lg">
      <AvatarFallback className="rounded-lg bg-sidebar-accent text-xs font-semibold">{login.slice(0, 2).toUpperCase()}</AvatarFallback>
    </Avatar>
  );
}
