import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { CardCopy, CardMedia, type ContentCardProps } from "./content-card";

export interface ServiceCardProps extends ContentCardProps {
  icon?: ReactNode;
  bookingCta?: ContentCardProps["cta"];
  imageCaption?: string;
  imagePriority?: boolean;
  priceLabel?: string;
  isProvisional?: boolean;
  reserveMedia?: boolean;
}

export function ServiceCard({
  image, icon, bookingCta, imageCaption, imagePriority, priceLabel, isProvisional, reserveMedia, as = "article", className, ...copy
}: Readonly<ServiceCardProps>) {
  return (
    <Card as={as} className={`motion-card overflow-hidden ${className ?? ""}`}>
      {image ? (
        <figure className="relative bg-secondary/20">
          <CardMedia className="aspect-[4/3] bg-[#fff8f3]" fit="contain" image={image} priority={imagePriority} sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 50vw" />
          {imageCaption && <figcaption className="absolute end-3 bottom-3 start-3 w-fit rounded-lg bg-surface px-3 py-1.5 text-sm text-muted">{imageCaption}</figcaption>}
        </figure>
      ) : reserveMedia && (
        <div className="grid aspect-video place-items-center bg-linear-to-br from-secondary/45 to-background">
          <span aria-hidden="true" className="grid size-16 place-items-center rounded-full border border-control/60 bg-surface/80 text-action">{icon}</span>
        </div>
      )}
      <div className="p-6 sm:p-7">
        {!image && icon && !reserveMedia && <div aria-hidden="true" className="mb-5 grid size-11 place-items-center rounded-full bg-secondary/40 text-action">{icon}</div>}
        <CardCopy {...copy} secondaryCta={bookingCta}>
          {isProvisional && <Badge className="mt-3" tone="neutral">Provisional service</Badge>}
          {priceLabel && <p className="mt-3 text-sm font-semibold text-inverse">{priceLabel}</p>}
        </CardCopy>
      </div>
    </Card>
  );
}
