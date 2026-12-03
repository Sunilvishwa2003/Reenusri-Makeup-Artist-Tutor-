import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CardMedia, type ContentCardProps } from "./content-card";

export interface TestimonialCardProps extends Omit<ContentCardProps, "title" | "description"> {
  name?: string;
  quote?: string;
  rating?: number;
}

export function TestimonialCard({ image, name, quote, rating, metadata, cta, as = "article", className = "" }: Readonly<TestimonialCardProps>) {
  return (
    <Card as={as} className={`motion-card p-6 sm:p-8 ${className}`}>
      <figure>
        {rating !== undefined && (
          <div aria-label={`Rated ${rating} out of 5`} className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-action" role="img">
            <Star aria-hidden="true" className="fill-accent text-action" size={18} />
            <span aria-hidden="true">{rating}/5</span>
          </div>
        )}
        {quote && <blockquote className="font-display text-2xl leading-relaxed text-inverse"><p>“{quote}”</p></blockquote>}
        {(image || name || metadata) && (
          <figcaption className={`flex items-center gap-3 text-sm text-muted ${quote ? "mt-4" : ""}`}>
            {image && <CardMedia className="size-12 shrink-0 rounded-full" image={image} sizes="48px" />}
            <div className="min-w-0">
              {name && <p className="font-semibold text-text">{name}</p>}
              {metadata && <p>{metadata}</p>}
            </div>
          </figcaption>
        )}
      </figure>
      {cta && <ButtonLink className="mt-4" href={cta.href} size="sm" variant="outline">{cta.label}</ButtonLink>}
    </Card>
  );
}
import { Star } from "lucide-react";
