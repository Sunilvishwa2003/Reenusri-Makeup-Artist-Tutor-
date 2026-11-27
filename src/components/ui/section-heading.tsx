import type { ReactNode } from "react";

interface SectionHeadingProps {
  title: ReactNode;
  description?: ReactNode;
  eyebrow?: ReactNode;
  id?: string;
  as?: "h1" | "h2" | "h3";
  align?: "start" | "center";
  tone?: "default" | "inverse";
  className?: string;
}

export function SectionHeading({
  title,
  description,
  eyebrow,
  id,
  as: Heading = "h2",
  align = "start",
  tone = "default",
  className = "",
}: Readonly<SectionHeadingProps>) {
  const centered = align === "center";
  const inverse = tone === "inverse";
  return (
    <div className={`${centered ? "text-center" : ""} ${className}`}>
      {eyebrow && <p className={`mb-2 text-sm font-semibold tracking-wider uppercase ${inverse ? "text-secondary" : "text-action"}`}>{eyebrow}</p>}
      <Heading className={`font-display text-3xl leading-tight tracking-tight [overflow-wrap:anywhere] sm:text-4xl lg:text-5xl ${inverse ? "text-background" : "text-inverse"}`} id={id}>
        {title}
      </Heading>
      {description && <p className={`mt-4 max-w-xl leading-relaxed sm:text-lg ${centered ? "mx-auto" : ""} ${inverse ? "text-background/85" : "text-muted"}`}>{description}</p>}
    </div>
  );
}
