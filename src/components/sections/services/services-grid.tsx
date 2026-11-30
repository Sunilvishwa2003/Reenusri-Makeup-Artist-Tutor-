import type { ReactNode } from "react";

export function ServicesGrid({ children }: Readonly<{ children: ReactNode }>) {
  return <ul className="motion-stagger grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{children}</ul>;
}
