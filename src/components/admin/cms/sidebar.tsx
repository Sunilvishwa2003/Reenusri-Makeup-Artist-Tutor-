"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { cmsNavigation } from "@/lib/cms/navigation";
import { cmsSignOut } from "@/app/(admin)/admin/login/actions";

function Navigation({ close }: Readonly<{ close?: () => void }>) {
  const pathname = usePathname();
  return (
    <nav aria-label="CMS sections" className="grid gap-1">
      {cmsNavigation.map(([label, href]) => {
        const active = pathname === href || (href !== "/admin" && pathname.startsWith(`${href}/`));
        return <Link aria-current={active ? "page" : undefined} className={`flex min-h-11 items-center rounded-lg px-3 py-2 text-sm font-medium ${active ? "bg-secondary text-inverse" : "text-text hover:bg-background"}`} href={href} key={href} onClick={close}>{label}</Link>;
      })}
      <form action={cmsSignOut}>
        <button className="mt-1 flex min-h-11 w-full items-center rounded-lg px-3 py-2 text-start text-sm font-medium text-action hover:bg-background" type="submit">Log out</button>
      </form>
    </nav>
  );
}

export function AdminSidebar() {
  const [expanded, setExpanded] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const DesktopIcon = expanded ? PanelLeftClose : PanelLeftOpen;
  return (
    <>
      <div className="border-b border-line bg-surface px-4 py-2 lg:hidden" onKeyDown={event => {
        if (event.key === "Escape" && mobileOpen) {
          setMobileOpen(false);
          document.getElementById("cms-mobile-menu")?.focus();
        }
      }}>
        <button aria-controls="cms-mobile-nav" aria-expanded={mobileOpen} className="flex min-h-11 items-center gap-2 rounded-md px-2 text-sm font-semibold text-action" id="cms-mobile-menu" onClick={() => setMobileOpen(!mobileOpen)} type="button">
          <Menu aria-hidden size={19} /> CMS menu
        </button>
        <div hidden={!mobileOpen} id="cms-mobile-nav"><Navigation close={() => {
          setMobileOpen(false);
          document.getElementById("cms-main")?.focus();
        }} /></div>
      </div>
      <aside className={`hidden shrink-0 border-e border-line bg-surface p-3 lg:block ${expanded ? "w-56" : "w-16"}`}>
        <button aria-controls="cms-desktop-nav" aria-expanded={expanded} aria-label={expanded ? "Collapse sidebar" : "Expand sidebar"} className="mb-3 grid size-11 place-items-center rounded-md text-action hover:bg-background" onClick={() => setExpanded(!expanded)} type="button"><DesktopIcon aria-hidden size={20} /></button>
        <div hidden={!expanded} id="cms-desktop-nav"><Navigation /></div>
      </aside>
    </>
  );
}
