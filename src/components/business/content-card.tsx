import { ResilientImage } from "@/components/ui/resilient-image";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";

interface CardImage {
  src: string;
  alt: string;
}

interface CardAction {
  href: string;
  label: string;
}

export interface ContentCardProps {
  title?: string;
  description?: string;
  metadata?: string;
  image?: CardImage;
  cta?: CardAction;
  as?: "article" | "li";
  className?: string;
}

interface CardMediaProps {
  image: CardImage;
  className: string;
  sizes: string;
  hover?: boolean;
  priority?: boolean;
  fit?: "cover" | "contain";
}

export function CardMedia({ image, className, sizes, hover = false, priority = false, fit = "cover" }: Readonly<CardMediaProps>) {
  return (
    <div className={`relative overflow-hidden bg-secondary/40 ${className}`}>
      <ResilientImage
        alt={image.alt}
        className={`${fit === "contain" ? "object-contain" : "object-cover"} ${hover ? "motion-card-image" : ""}`}
        fetchPriority={priority ? "high" : undefined}
        fill
        loading={priority ? "eager" : "lazy"}
        referrerPolicy="no-referrer"
        sizes={sizes}
        src={image.src}
        unoptimized={!image.src.startsWith("/") || image.src.startsWith("/api/media/")}
      />
    </div>
  );
}

interface CardCopyProps extends Pick<ContentCardProps, "title" | "description" | "metadata" | "cta"> {
  secondaryCta?: CardAction;
  children?: ReactNode;
}

export function CardCopy({ title, description, metadata, cta, secondaryCta, children }: Readonly<CardCopyProps>) {
  return (
    <>
      {metadata && <Badge className="mb-3">{metadata}</Badge>}
      {title && <h3 className="font-display text-2xl leading-tight text-inverse">{title}</h3>}
      {description && <p className={`leading-relaxed text-muted ${title ? "mt-2" : ""}`}>{description}</p>}
      {children}
      {(cta || secondaryCta) && (
        <div className="mt-4 flex flex-wrap gap-2">
          {cta && <ButtonLink aria-label={title ? `${cta.label} for ${title}` : undefined} href={cta.href} size="sm" variant="outline">{cta.label}</ButtonLink>}
          {secondaryCta && <ButtonLink aria-label={title ? `${secondaryCta.label} for ${title}` : undefined} href={secondaryCta.href} size="sm">{secondaryCta.label}</ButtonLink>}
        </div>
      )}
    </>
  );
}
