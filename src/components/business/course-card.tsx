import { GraduationCap } from "lucide-react";
import { Card } from "@/components/ui/card";
import { CardCopy, CardMedia, type ContentCardProps } from "./content-card";

export interface CourseCardProps extends ContentCardProps {
  layout?: "card" | "row";
  mode?: string;
  duration?: string;
  fee?: string;
  batch?: string;
  eagerImage?: boolean;
  secondaryCta?: { href: string; label: string };
}

export function CourseCard({ image, as: Element = "article", className = "", layout = "card", mode, duration, fee, batch, eagerImage, ...copy }: Readonly<CourseCardProps>) {
  const facts = [mode, duration].filter(Boolean).join(" · ");
  const content = <CardCopy {...copy}>
    {facts && <p className="mt-2 text-sm text-muted">{facts}</p>}
    {fee && <p className="mt-2 text-sm font-semibold text-action">{fee}</p>}
    {batch && <p className="mt-2 text-sm text-muted">Upcoming batch · {batch}</p>}
  </CardCopy>;
  if (layout === "row") {
    return (
      <Element className={`flex min-w-0 items-start gap-4 py-5 [overflow-wrap:anywhere] ${className}`}>
        {image
          ? <CardMedia className="size-16 shrink-0 rounded-lg" image={image} sizes="64px" />
          : <GraduationCap aria-hidden="true" className="mt-1 shrink-0 text-action" size={23} strokeWidth={1.55} />}
        <div className="min-w-0">{content}</div>
      </Element>
    );
  }

  return (
    <Card as={Element} className={`motion-card min-w-0 overflow-hidden [overflow-wrap:anywhere] ${className}`}>
      {image && <CardMedia className="aspect-[4/3] bg-[#fff8f3]" fit="contain" image={image} priority={eagerImage} sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 50vw" />}
      <div className="p-6">
        {!image && <GraduationCap aria-hidden="true" className="mb-4 text-action" size={25} strokeWidth={1.55} />}
        {content}
      </div>
    </Card>
  );
}
