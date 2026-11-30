import type { ReactNode } from "react";
import { Breadcrumb } from "@/components/ui/breadcrumb";

export function CmsHeading({ title, parent, actions }: Readonly<{ title: string; parent?: { label: string; href: string }; actions?: ReactNode }>) {
  return (
    <div className="mb-6 space-y-3">
      <Breadcrumb items={[{ label: "Admin", href: "/admin" }, ...(parent ? [parent] : []), { label: title }]} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl leading-tight text-inverse break-words sm:text-4xl">{title}</h1>
        {actions}
      </div>
    </div>
  );
}
