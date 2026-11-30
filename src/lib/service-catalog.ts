import { provisionalServiceDefaults } from "@/data/services";
import { serviceCategories, type FeaturedServiceDraft, type Service, type ServiceImage, type ServicePrice } from "@/types/service";

interface ServiceCatalogOptions {
  featuredDrafts?: readonly FeaturedServiceDraft[];
  showDrafts?: boolean;
}

function draftCategory(draft: FeaturedServiceDraft) {
  return draft.category ?? serviceCategories.find((category) => category.toLowerCase() === draft.label.toLowerCase());
}

function draftCover(draft: FeaturedServiceDraft, existing?: ServiceImage | null) {
  if (!draft.image) return null;
  if (existing?.src === draft.image) return { ...existing, alt: draft.imageAlt };
  return { src: draft.image, alt: draft.imageAlt, caption: "Draft image pending approval" };
}

function draftSlug(draft: FeaturedServiceDraft, reserved: Set<string>) {
  const base = draft.name.normalize("NFKD").toLowerCase().replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").slice(0, 70).replace(/^-|-$/g, "") || "service-draft";
  let slug = base;
  for (let index = 2; reserved.has(slug); index++) slug = `${base}-${index}`;
  reserved.add(slug);
  return slug;
}

export function resolveServiceCatalog(
  configured: readonly Service[],
  { featuredDrafts, showDrafts = false }: ServiceCatalogOptions = {},
) {
  const ordered = [...configured].sort((first, second) => first.displayOrder - second.displayOrder);
  const draftsById = new Map(featuredDrafts?.map((draft) => [draft.id, draft]));
  const records = ordered.map((service): Service => {
    const draft = draftsById.get(service.id);
    if (featuredDrafts && !draft) return { ...service, isFeatured: false };
    const featured = { ...service, isFeatured: Boolean(draft) || service.isFeatured };
    if (!showDrafts || !draft) return featured;

    const category = draftCategory(draft) ?? service.category;
    const cover = draftCover(draft, service.coverImage);
    const edited = draft.name !== service.name || draft.details !== service.shortDescription || category !== service.category
      || (cover?.src ?? "") !== (service.coverImage?.src ?? "") || (cover?.alt ?? "") !== (service.coverImage?.alt ?? "");
    return {
      ...featured,
      name: draft.name,
      category,
      shortDescription: draft.details,
      coverImage: cover,
      isApproved: service.isApproved && !edited,
    };
  });

  if (showDrafts && featuredDrafts) {
    const configuredIds = new Set(ordered.map(({ id }) => id));
    const usedSlugs = new Set(ordered.map(({ slug }) => slug));
    for (const draft of featuredDrafts) {
      if (configuredIds.has(draft.id)) continue;
      records.push({
        ...provisionalServiceDefaults,
        id: draft.id,
        slug: draftSlug(draft, usedSlugs),
        name: draft.name,
        category: draftCategory(draft) ?? "Occasion",
        shortDescription: draft.details,
        coverImage: draftCover(draft),
        displayOrder: (ordered.at(-1)?.displayOrder ?? 0) + records.length - ordered.length + 1,
      });
    }
  }

  const visible = records.filter((service) => service.isActive && (service.isApproved || showDrafts));
  const visibleById = new Map(visible.map((service) => [service.id, service]));
  const featured = featuredDrafts
    ? featuredDrafts.flatMap(({ id }) => {
        const service = visibleById.get(id);
        return service ? [service] : [];
      })
    : visible.filter((service) => service.isFeatured);

  return { visible, featured };
}

export function getRelatedServices(current: Service, items: readonly Service[], limit = 3) {
  return items.filter((service) => service.id !== current.id && service.isActive && service.isApproved)
    .sort((first, second) => Number(second.category === current.category) - Number(first.category === current.category)
      || first.displayOrder - second.displayOrder)
    .slice(0, limit);
}

const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2, minimumFractionDigits: 0 });

export function formatServicePrice({ priceInr, priceType }: ServicePrice, approved: boolean) {
  if (!approved || priceType === "enquire" || priceInr === null || !Number.isFinite(priceInr) || priceInr <= 0) {
    return "Enquire for pricing";
  }
  return priceType === "from" ? `From ${inr.format(priceInr)}` : inr.format(priceInr);
}

export function servicePhotoCaption(image: ServiceImage) {
  return image.isIllustrative ? `Illustrative image${image.caption ? ` · ${image.caption}` : ""}` : image.caption;
}
