import type { ReactNode } from "react";

export function ServicesGrid({ children }: Readonly<{ children: ReactNode }>) {
  return <ul className="motion-stagger grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3">{children}</ul>;
}
