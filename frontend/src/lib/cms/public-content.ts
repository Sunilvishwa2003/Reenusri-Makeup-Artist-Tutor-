import "server-only";
import { cache } from "react";
import { connection } from "next/server";
import type { Rows } from "@reenusri/shared/types/database";
import type { HomeItem } from "@/lib/validation/home-content";
import { cmsEnabled } from "@/lib/cms/config";
import { createCmsPublicClient } from "@/lib/cms/client";
import { cmsMediaHref } from "./cloudinary-media-response";

export const getCmsPublicDb = cache(async () => {
  if (!cmsEnabled()) return null;
  await connection();
  return createCmsPublicClient();
});

export const getCmsSettings = cache(async () => {
  const db = await getCmsPublicDb();
  return db ? (await db.from("site_settings").select("*").maybeSingle()).data : null;
});

export const getCmsAssets = cache(async (paths?: readonly string[]) => {
  const db = await getCmsPublicDb();
  if (!db || paths?.length === 0) return new Map<string, Pick<Rows["media_assets"], "path" | "alt_text" | "mime_type">>();
  const assets = db.from("media_assets").select("path,alt_text,mime_type").order("path");
  const result = await (paths ? assets.in("path", [...new Set(paths)]) : assets);
  return new Map((result?.data ?? []).map(row => [row.path, row]));
});

export function publicImage(path: string | null | undefined, assets: Awaited<ReturnType<typeof getCmsAssets>>, fallbackAlt: string) {
  const asset = path && assets.get(path);
  if (!asset || !asset.mime_type.startsWith("image/")) return undefined;
  return { src: cmsMediaHref(asset.path), alt: asset.alt_text || fallbackAlt };
}

export const getCmsCategories = cache(async (kind: "service" | "gallery") => {
  const db = await getCmsPublicDb();
  const result = db && await db.from("categories").select("*").eq("kind", kind).order("display_order").order("title");
  return result?.data ?? [];
});

export const getCmsArtists = cache(async () => {
  const db = await getCmsPublicDb();
  const result = db && await db.from("artists").select("*").order("display_order").order("title");
  return result?.data ?? [];
});

export const getCmsCourses = cache(async () => {
  const db = await getCmsPublicDb();
  const result = db && await db.from("courses").select("*").order("display_order").order("title");
  return result?.data ?? [];
});

export const getCmsImage = cache(async (path: string, fallbackAlt: string) => {
  const db = await getCmsPublicDb();
  const result = db && await db.from("media_assets").select("path,alt_text,mime_type").eq("path", path).maybeSingle();
  const asset = result?.data;
  return asset?.mime_type.startsWith("image/") ? { src: cmsMediaHref(asset.path), alt: asset.alt_text || fallbackAlt } : undefined;
});

export const getCmsTestimonials = cache(async () => {
  const db = await getCmsPublicDb();
  const result = db && await db.from("testimonials").select("*").order("display_order").order("title");
  return result?.data ?? [];
});

export const getCmsHome = cache(async () => {
  const db = await getCmsPublicDb();
  const result = db && await db.from("homepage_sections").select("*").order("display_order").order("section_key");
  return result?.data ?? [];
});

export const getGeneralCmsFaqs = cache(async () => {
  const db = await getCmsPublicDb();
  const result = db && await db.from("faqs").select("id,title,answer").is("service_id", null).is("category_id", null).is("course_id", null)
    .eq("is_academy", false).order("display_order").order("id");
  return (result?.data ?? []).map(item => ({ id: item.id, question: item.title, answer: item.answer, isApproved: true }));
});

type Assets = Awaited<ReturnType<typeof getCmsAssets>>;

export function toCmsCourseCard(row: Rows["courses"], assets: Assets): HomeItem {
  const image = publicImage(row.image_path, assets, row.title);
  return { id: row.id, name: row.title, label: row.level ?? "", details: row.short_description ?? "", image: image?.src ?? "", imageAlt: image?.alt ?? "" };
}

export function toCmsTestimonialCard(row: Rows["testimonials"], assets: Assets): HomeItem {
  const image = publicImage(row.image_path, assets, row.title);
  return { id: row.id, name: row.title, label: row.context ?? "", details: row.quote, image: image?.src ?? "", imageAlt: image?.alt ?? "", rating: row.rating ?? undefined };
}

export function pickFeatured<T extends { id: string }>(rows: readonly T[], ids: readonly string[], featured: (row: T) => boolean, limit = 6) {
  if (!ids.length) return rows.filter(featured).slice(0, limit);
  const byId = new Map(rows.map(row => [row.id, row]));
  return ids.flatMap(id => {
    const row = byId.get(id);
    return row ? [row] : [];
  }).slice(0, limit);
}

export function publicHttpsLink(value: string | null | undefined) {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    if (url.protocol === "https:" && !url.username && !url.password) return url.href;
  } catch {
    return undefined;
  }
}
