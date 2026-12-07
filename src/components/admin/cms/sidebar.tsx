"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell, CalendarDays, CalendarRange, CircleHelp, Clock3, FileImage, GraduationCap, House,
  Image, LayoutDashboard, Menu, MessageSquare, Package, PanelLeftClose, PanelLeftOpen,
  Settings, Sparkles, Star, Tags, UserRound, Users,
  type LucideIcon,
} from "lucide-react";
import { cmsNavigation } from "@/lib/cms/navigation";
import { cmsSignOut } from "@/app/(admin)/admin/login/actions";

const navigationIcons: Record<string, LucideIcon> = {
  "Overview": LayoutDashboard,
  "Services": Sparkles,
  "Categories": Tags,
  "Artists": Users,
  "Courses": GraduationCap,
  "Gallery": Image,
  "Media Library": FileImage,
  "Packages": Package,
  "Bookings": CalendarDays,
  "Calendar": CalendarRange,
  "Availability": Clock3,
  "Enquiries": MessageSquare,
  "Notifications": Bell,
  "Testimonials": Star,
  "FAQs": CircleHelp,
  "Homepage": House,
  "Website Settings": Settings,
  "Admin Profile": UserRound,
};

function Navigation({ close, compact = false }: Readonly<{ close?: () => void; compact?: boolean }>) {
  const pathname = usePathname();
  return (
    <nav aria-label="CMS sections" className="grid gap-1">
      {cmsNavigation.map(([label, href]) => {
        const active = pathname === href || (href !== "/admin" && pathname.startsWith(`${href}/`));
        const Icon = navigationIcons[label] ?? Sparkles;
        return <Link aria-current={active ? "page" : undefined} aria-label={compact ? label : undefined}
          className={`group flex min-h-11 items-center rounded-lg py-2 text-sm font-medium transition-colors ${compact ? "justify-center px-2" : "gap-3 px-3"} ${active ? "bg-secondary text-inverse" : "text-text hover:bg-background"}`}
          href={href} key={href} onClick={close} title={compact ? label : undefined}>
          <Icon aria-hidden="true" className="shrink-0 text-action group-aria-[current=page]:text-inverse" size={18} />
          <span className={compact ? "sr-only" : "min-w-0 truncate"}>{label}</span>
        </Link>;
      })}
      <form action={cmsSignOut}>
        <button aria-label={compact ? "Log out" : undefined} className={`mt-1 flex min-h-11 w-full items-center rounded-lg py-2 text-start text-sm font-medium text-action hover:bg-background ${compact ? "justify-center px-2" : "gap-3 px-3"}`} title={compact ? "Log out" : undefined} type="submit">
          <span aria-hidden="true" className="text-lg leading-none">â†�</span><span className={compact ? "sr-only" : "min-w-0 truncate"}>Log out</span>
        </button>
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
      <aside className={`hidden shrink-0 border-e border-line bg-surface p-3 transition-[width] duration-300 motion-reduce:transition-none lg:block ${expanded ? "w-56" : "w-16"}`}>
        <button aria-controls="cms-desktop-nav" aria-expanded={expanded} aria-label={expanded ? "Collapse sidebar" : "Expand sidebar"} className="mb-3 grid size-11 place-items-center rounded-md text-action hover:bg-background" onClick={() => setExpanded(!expanded)} type="button"><DesktopIcon aria-hidden size={20} /></button>
        <div id="cms-desktop-nav"><Navigation compact={!expanded} /></div>
      </aside>
    </>
  );
}
