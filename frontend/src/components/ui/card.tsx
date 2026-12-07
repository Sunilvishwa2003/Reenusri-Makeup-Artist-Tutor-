import type { HTMLAttributes } from "react";

interface CardProps extends HTMLAttributes<HTMLElement> {
  as?: "article" | "div" | "li";
  tone?: "surface" | "soft";
}

export function Card({ as: Element = "div", tone = "surface", className = "", ...props }: Readonly<CardProps>) {
  return (
    <Element
      className={`motion-card min-w-0 overflow-hidden rounded-2xl border border-line shadow-soft [overflow-wrap:anywhere] ${tone === "soft" ? "bg-background" : "bg-surface"} ${className}`}
      {...props}
    />
  );
}
