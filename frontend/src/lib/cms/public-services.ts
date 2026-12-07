import "server-only";
import { cache } from "react";
import { getCmsAssets, getCmsCategories, getCmsPublicDb, publicImage } from "./public-content";
import type { Rows } from "@reenusri/shared/types/database";
import type { Service } from "@/types/service";

function serviceView(row: Rows["services"], categories: Rows["categories"][], assets: Awaited<ReturnType<typeof getCmsAssets>>): Service {
  return {
    id: row.id, slug: row.slug, name: row.title,
    category: categories.find(category => category.id === row.category_id)?.title ?? "Makeup and styling",
    shortDescription: row.short_description ?? "", description: row.description,
    coverImage: publicImage(row.cover_path, assets, row.title) ?? null,
    inclusions: Array.isArray(row.inclusions) ? row.inclusions : [], priceInr: row.price_inr, priceType: row.price_type, durationMinutes: row.duration_minutes,
    galleryImages: [], packages: [], faqs: [], isFeatured: row.is_featured, isBookable: row.is_bookable,
    isActive: true, isApproved: true, displayOrder: row.display_order, seoTitle: row.seo_title, seoDescription: row.seo_description,
  };
}

export const getCmsServices = cache(async () => {
  const db = await getCmsPublicDb();
  if (!db) return [];
  const [result, categories] = await Promise.all([
    db.from("services").select("*").order("display_order").order("title"), getCmsCategories("service"),
  ]);
  const rows = result.data ?? [];
  const assets = await getCmsAssets(rows.flatMap(row => row.cover_path ? [row.cover_path] : []));
  return rows.map(row => serviceView(row, categories, assets));
});

export const getCmsServiceBySlug = cache(async (slug: string) => {
  const db = await getCmsPublicDb();
  if (!db || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) return undefined;
  const { data: row } = await db.from("services").select("*").eq("slug", slug).maybeSingle();
  if (!row) return undefined;
  const [categories, packages, directFaqs, categoryFaqs, assignments] = await Promise.all([
    getCmsCategories("service"),
    db.from("service_packages").select("*").eq("service_id", row.id).order("display_order").order("title"),
    db.from("faqs").select("id,title,answer").eq("service_id", row.id).order("display_order").order("id"),
    row.category_id ? db.from("faqs").select("id,title,answer").eq("category_id", row.category_id).is("service_id", null).order("display_order").order("id") : null,
    db.from("artist_services").select("artist_id").eq("service_id", row.id),
  ]);
  const artists = assignments.data?.length
    ? await db.from("artists").select("id,slug,title").in("id", assignments.data.map(item => item.artist_id)).order("display_order").order("title")
    : null;

  const assets = await getCmsAssets([
    ...(row.cover_path ? [row.cover_path] : []),
    ...(packages.data ?? []).flatMap(item => item.cover_path ? [item.cover_path] : []),
  ]);

  const service = serviceView(row, categories, assets);
  return {
    ...service,
    artists: artists?.data?.map(artist => ({ name: artist.title, slug: artist.slug })) ?? [],
    packages: (packages.data ?? []).map(item => ({
      id: item.id, name: item.title, description: item.description, inclusions: Array.isArray(item.inclusions) ? item.inclusions : [],
      priceInr: item.price_inr, priceType: item.price_type, durationMinutes: item.duration_minutes,
      coverImage: publicImage(item.cover_path, assets, item.title) ?? null, isApproved: true,
    })),
    faqs: [...directFaqs.data ?? [], ...categoryFaqs?.data ?? []].map(item => ({ id: item.id, question: item.title, answer: item.answer, isApproved: true })),
  } satisfies Service;
});
