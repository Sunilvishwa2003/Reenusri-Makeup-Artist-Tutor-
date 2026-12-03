import { Card } from "@/components/ui/card";
import { CardCopy, CardMedia, type ContentCardProps } from "./content-card";

export interface PortfolioCardProps extends ContentCardProps {
  aspect?: "landscape" | "portrait";
  sizes?: string;
}

export function PortfolioCard({
  image,
  as = "article",
  className = "",
  aspect = "portrait",
  sizes = "(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw",
  ...copy
}: Readonly<PortfolioCardProps>) {
  return (
    <Card as={as} className={`group motion-card overflow-hidden ${className}`}>
      {image && <CardMedia className={`${aspect === "landscape" ? "aspect-[4/3] sm:aspect-video" : "aspect-[4/5]"} motion-card-image`} hover image={image} sizes={sizes} />}
      <div className="p-5 sm:p-6"><CardCopy {...copy} /></div>
    </Card>
  );
}
