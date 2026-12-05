"use client";

import { CalendarDays, Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, useState } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { publicPages, siteNavigation } from "@/lib/site";

export function PublicNavigation() {
  const pathname = usePathname();
  const menuButton = useRef<HTMLButtonElement>(null);
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div
      onKeyDown={(event) => {
        if (event.key === "Escape" && isOpen) {
          setIsOpen(false);
          menuButton.current?.focus();
        }
      }}
    >
      <div className="flex items-center gap-2 lg:hidden">
        <ButtonLink
          aria-label="Book Appointment"
          className="shrink-0 max-[375px]:size-11 max-[375px]:px-0"
          href={publicPages.booking.href}
          onClick={() => setIsOpen(false)}
          size="sm"
        >
          <CalendarDays aria-hidden="true" className="min-[375px]:hidden" size={18} />
          <span className="hidden min-[375px]:inline min-[480px]:hidden">Book</span>
          <span className="hidden min-[480px]:inline">Book Appointment</span>
        </ButtonLink>
        <Button
          aria-controls="primary-navigation"
          aria-expanded={isOpen}
          aria-label={isOpen ? "Close menu" : "Open menu"}
          onClick={() => setIsOpen(!isOpen)}
          ref={menuButton}
          size="icon"
          variant="outline"
        >
          {isOpen ? <X aria-hidden="true" size={21} /> : <Menu aria-hidden="true" size={21} />}
        </Button>
      </div>

      <nav
        aria-label="Primary"
        className={`${isOpen ? "motion-menu-enter block" : "hidden"} absolute inset-x-0 top-full z-30 max-h-[calc(100dvh-4.5rem)] overflow-y-auto overscroll-contain border-b border-line bg-surface px-4 py-3 shadow-soft sm:px-8 lg:static lg:block lg:max-h-none lg:overflow-visible lg:border-0 lg:p-0 lg:shadow-none`}
        id="primary-navigation"
      >
        <ul className="flex flex-col items-stretch gap-1 lg:flex-row lg:items-center lg:gap-1.5 xl:gap-2">
          {siteNavigation.map(({ href, title }) => (
            <li key={href}>
              <Link
                aria-current={pathname === href || (href !== "/" && pathname.startsWith(`${href}/`)) ? "page" : undefined}
                className="flex min-h-10 items-center justify-center rounded-full px-3 text-sm font-medium whitespace-nowrap transition-colors hover:bg-secondary/45 hover:text-action aria-[current=page]:bg-secondary/70 aria-[current=page]:text-action"
                href={href}
                onClick={() => setIsOpen(false)}
              >
                {title}
              </Link>
            </li>
          ))}
          <li className="hidden lg:ml-2 lg:block">
            <ButtonLink className="whitespace-nowrap" href={publicPages.booking.href} onClick={() => setIsOpen(false)} size="sm">
              Book Appointment
            </ButtonLink>
          </li>
        </ul>
      </nav>
    </div>
  );
}
