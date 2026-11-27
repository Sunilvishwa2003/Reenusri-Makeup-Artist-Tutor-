import type { ComponentProps } from "react";

const tones = {
  neutral: "bg-background text-text",
  rose: "bg-secondary/55 text-action-hover",
  gold: "bg-accent/25 text-text",
};

interface BadgeProps extends ComponentProps<"span"> {
  tone?: keyof typeof tones;
}

export function Badge({ tone = "rose", className = "", ...props }: Readonly<BadgeProps>) {
  return <span className={`inline-block max-w-full rounded-full px-3 py-1 text-sm font-medium [overflow-wrap:anywhere] ${tones[tone]} ${className}`} {...props} />;
}
