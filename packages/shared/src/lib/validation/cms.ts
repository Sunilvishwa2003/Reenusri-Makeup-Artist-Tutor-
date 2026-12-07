import { z } from "zod";
import "./browser-policy";
import { siteSettingsId } from "@reenusri/shared/lib/cms/constants";
import type { CmsField } from "@reenusri/shared/lib/cms/modules";

export const uuid = z.uuid();
export const cmsRecordId = z.union([uuid, z.literal(siteSettingsId)]);
export const mediaPath = z.string().regex(/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|png|webp|avif|mp4|webm)$/);
const phone = z.string().regex(/^\+?[1-9]\d{7,14}$/);
const httpsUrl = z.url().max(500).pipe(z.string().refine(value => {
  const url = new URL(value);
  return url.protocol === "https:" && !url.username && !url.password;
}));
const slug = z.string().max(120).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);

export function readCmsField(field: CmsField, form: FormData) {
  if (field.kind === "toggle") return { success: true as const, data: form.get(field.name) === "on" };
  if (field.kind === "multiple") return z.array(uuid).max(1000).transform(ids => [...new Set(ids)]).safeParse(form.getAll(field.name));
  const input = form.get(field.name);
  if (input !== null && typeof input !== "string") return { success: false as const };
  const value = input?.trim() ?? "";
  if (!value && !field.required) {
    if (field.kind === "lines") return { success: true as const, data: [] };
    if (field.name === "display_order") return { success: true as const, data: 0 };
    return { success: true as const, data: null };
  }
  switch (field.kind) {
    case "choice": return z.string().refine(v => Boolean(field.options?.some(option => option.value === v))).safeParse(value);
    case "money":
    case "integer": {
      const pattern = field.kind === "integer" ? /^\d+$/ : /^\d+(?:\.\d{1,2})?$/;
      return z.string().regex(pattern).transform(Number).pipe(z.number().min(field.min ?? 0).max(field.max ?? 1000000)).safeParse(value);
    }
    case "lines": return z.array(z.string().min(1).max(400)).max(80).safeParse(value.split(/\r?\n/).map(line => line.trim()).filter(Boolean));
    case "date": return z.iso.date().safeParse(value);
    case "email": return z.email().max(254).safeParse(value);
    case "phone": return phone.safeParse(value);
    case "url": return httpsUrl.safeParse(value);
    case "reference": return uuid.safeParse(value);
    case "image":
    case "media": return mediaPath.safeParse(value);
    default: return (field.name === "slug" ? slug : z.string().min(1).max(field.max ?? 180)).safeParse(value);
  }
}
