import { GraduationCap } from "lucide-react";
import { Card } from "@/components/ui/card";
import { CardCopy, CardMedia, type ContentCardProps } from "./content-card";

export interface CourseCardProps extends ContentCardProps {
  layout?: "card" | "row";
}

export function CourseCard({ image, as: Element = "article", className = "", layout = "card", ...copy }: Readonly<CourseCardProps>) {
  if (layout === "row") {
    return (
      <Element className={`flex min-w-0 items-start gap-4 py-5 [overflow-wrap:anywhere] ${className}`}>
        {image
          ? <CardMedia className="size-16 shrink-0 rounded-lg" image={image} sizes="64px" />
          : <GraduationCap aria-hidden="true" className="mt-1 shrink-0 text-action" size={23} strokeWidth={1.55} />}
        <div className="min-w-0"><CardCopy {...copy} /></div>
      </Element>
    );
  }

  return (
    <Card as={Element} className={className}>
      {image && <CardMedia className="aspect-video" image={image} sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" />}
      <div className="p-6">
        {!image && <GraduationCap aria-hidden="true" className="mb-4 text-action" size={25} strokeWidth={1.55} />}
        <CardCopy {...copy} />
      </div>
    </Card>
  );
}
