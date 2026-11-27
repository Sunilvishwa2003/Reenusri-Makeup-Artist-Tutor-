import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { CardCopy, CardMedia, type ContentCardProps } from "./content-card";

export interface ServiceCardProps extends ContentCardProps {
  icon?: ReactNode;
  bookingCta?: ContentCardProps["cta"];
}

export function ServiceCard({ image, icon, bookingCta, as = "article", className, ...copy }: Readonly<ServiceCardProps>) {
  return (
    <Card as={as} className={className}>
      {image && <CardMedia className="aspect-video" image={image} sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" />}
      <div className="p-6 sm:p-7">
        {!image && icon && <div aria-hidden="true" className="mb-5 grid size-11 place-items-center rounded-full bg-secondary/40 text-action">{icon}</div>}
        <CardCopy {...copy} secondaryCta={bookingCta} />
      </div>
    </Card>
  );
}
