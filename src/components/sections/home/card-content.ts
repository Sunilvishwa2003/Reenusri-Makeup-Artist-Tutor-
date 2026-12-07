import type { HomeItem } from "@/lib/validation/home-content";

export function toCardContent(item: HomeItem) {
  return {
    title: item.name,
    metadata: item.label,
    description: item.details,
    image: item.image ? { src: item.image, alt: item.imageAlt } : undefined,
  };
}
