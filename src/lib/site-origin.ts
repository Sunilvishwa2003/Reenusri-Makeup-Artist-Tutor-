export function getSiteOrigin() {
  const siteUrl = URL.parse(process.env.SITE_URL?.trim() ?? "");
  return siteUrl?.protocol === "https:" && !siteUrl.username && !siteUrl.password ? siteUrl.origin : undefined;
}
