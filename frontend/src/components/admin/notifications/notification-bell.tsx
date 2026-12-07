"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bell } from "lucide-react";
import type { InboxSummary } from "@/lib/notifications/inbox";
import { notificationRelatedHref } from "@reenusri/shared/types/notification";

export function NotificationBell({ initial }: Readonly<{ initial: InboxSummary }>) {
  const [summary, setSummary] = useState(initial);
  useEffect(() => {
    let stopped = false;
    let busy = false;
    async function refresh() {
      if (document.hidden || busy) return;
      busy = true;
      try {
        const response = await fetch("/api/admin/notifications", { cache: "no-store", signal: AbortSignal.timeout(8000) });
        if (response.ok && !stopped) setSummary(await response.json() as InboxSummary);
        else if (response.status === 401 && !stopped) setSummary({ unread: 0, items: [] });
      } catch {
        // Keep the most recent inbox snapshot during a temporary outage.
      } finally { busy = false; }
    }
    const timer = window.setInterval(() => void refresh(), 30000);
    document.addEventListener("visibilitychange", refresh);
    return () => { stopped = true; window.clearInterval(timer); document.removeEventListener("visibilitychange", refresh); };
  }, []);

  return <details className="sm:relative">
    <summary aria-label={"Notifications, " + summary.unread + " unread"} className="relative grid size-11 cursor-pointer list-none place-items-center rounded-full border border-line text-action marker:hidden">
      <Bell aria-hidden="true" size={19} />
      {summary.unread > 0 && <span aria-hidden="true" className="absolute -end-1 -top-1 rounded-full bg-action px-1 text-xs text-white">{summary.unread > 99 ? "99+" : summary.unread}</span>}
    </summary>
    <div className="absolute inset-x-4 top-full z-10 mt-2 max-h-[min(24rem,calc(100dvh-6rem))] overflow-y-auto rounded-xl border border-line bg-surface p-3 shadow-md [overflow-wrap:anywhere] sm:inset-x-auto sm:end-0 sm:w-72 sm:max-w-[calc(100vw-2rem)]">
      <p className="font-semibold">Recent notifications</p>
      {summary.items.length ? <ul className="my-2 divide-y divide-line">
        {summary.items.map(item => <li className="py-2 text-sm [overflow-wrap:anywhere]" key={item.id}>
          <Link className="inline-flex min-h-11 flex-col justify-center text-action underline-offset-4 hover:underline" href={notificationRelatedHref(item) ?? "/admin/notifications"}>
            {item.title}{item.reference && <span className="text-xs text-muted">{item.reference}</span>}
          </Link>
        </li>)}
      </ul> : <p className="my-2 text-sm text-muted">No notifications yet.</p>}
      <Link className="inline-flex min-h-11 items-center text-sm font-semibold text-action underline underline-offset-4" href="/admin/notifications">Open notification centre</Link>
    </div>
  </details>;
}
