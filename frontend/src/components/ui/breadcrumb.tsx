import { ChevronRight } from "lucide-react";
import Link from "next/link";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

interface BreadcrumbProps {
  items: readonly BreadcrumbItem[];
}

export function Breadcrumb({ items }: Readonly<BreadcrumbProps>) {
  return (
    <nav aria-label="Breadcrumb">
      <ol className="flex flex-wrap items-center gap-x-3 text-sm text-muted">
        {items.map(({ label, href }, index) => {
          const current = index === items.length - 1;
          return (
            <li className="flex min-w-0 items-center gap-3 [overflow-wrap:anywhere]" key={index}>
              {index > 0 && <ChevronRight aria-hidden="true" className="shrink-0" size={14} />}
              {href && !current ? (
                <Link className="inline-flex min-h-11 items-center text-action underline underline-offset-4" href={href}>{label}</Link>
              ) : <span aria-current={current ? "page" : undefined}>{label}</span>}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
