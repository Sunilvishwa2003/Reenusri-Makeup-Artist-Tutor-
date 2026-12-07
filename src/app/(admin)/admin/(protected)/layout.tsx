import type { ReactNode } from "react";
import Link from "next/link";
import { AdminSidebar } from "@/components/admin/cms/sidebar";
import { Button } from "@/components/ui/button";
import { requireCmsAdmin } from "@/lib/cms/admin";
import { NotificationBell } from "@/components/admin/notifications/notification-bell";
import { getInboxSummary } from "@/lib/notifications/inbox";
import { cmsSignOut } from "../login/actions";

export default async function ProtectedAdminLayout({ children }: Readonly<{ children: ReactNode }>) {
  const { profile } = await requireCmsAdmin();
  const inbox = await getInboxSummary();
  return (
    <div className="min-h-dvh bg-background">
      <a className="sr-only focus:not-sr-only focus:absolute focus:z-10 focus:rounded-lg focus:bg-surface focus:p-4" href="#cms-main">Skip to admin content</a>
      <header className="relative z-[1] flex min-h-18 flex-wrap items-center justify-between gap-2 border-b border-line bg-surface px-4 py-3 sm:px-6">
        <Link className="font-display text-2xl text-inverse" href="/admin">Reenusri <span className="font-sans text-xs font-semibold text-muted">CMS</span></Link>
        <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1">
          <Link className="inline-flex min-h-11 items-center text-sm font-medium text-action" href="/">View website</Link>
          {inbox && <NotificationBell initial={inbox} key={inbox.unread + ":" + inbox.items.map(item => item.id + String(item.read_at)).join(",")} />}
          <details className="relative">
            <summary className="flex min-h-11 max-w-44 cursor-pointer items-center rounded-full border border-line px-3 text-sm font-semibold text-inverse"><span className="truncate">{profile.display_name}</span></summary>
            <div className="absolute right-0 top-full mt-2 w-40 rounded-xl border border-line bg-surface p-2 shadow-md">
              <Link className="flex min-h-11 items-center rounded-md px-3 text-sm hover:bg-background" href="/admin/profile">Admin profile</Link>
              <form action={cmsSignOut}><Button className="w-full justify-start" size="sm" type="submit" variant="ghost">Sign out</Button></form>
            </div>
          </details>
        </div>
      </header>
      <div className="min-h-[calc(100dvh-4.5rem)] lg:flex">
        <AdminSidebar />
        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8" id="cms-main" tabIndex={-1}>
          <div className="mx-auto max-w-7xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
