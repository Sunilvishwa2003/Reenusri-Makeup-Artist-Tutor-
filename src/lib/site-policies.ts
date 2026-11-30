export const sitePolicies = [
  { slug: "privacy-policy", title: "Privacy Policy", variable: "SITE_PRIVACY_POLICY_TEXT" },
  { slug: "terms-and-conditions", title: "Terms and Conditions", variable: "SITE_TERMS_AND_CONDITIONS_TEXT" },
  { slug: "booking-policy", title: "Booking Policy", variable: "SITE_BOOKING_POLICY_TEXT" },
] as const;

export function getSitePolicy(slug: string, env: NodeJS.ProcessEnv = process.env) {
  const policy = sitePolicies.find(item => item.slug === slug);
  if (!policy) return undefined;
  return { ...policy, href: "/" + policy.slug, text: env[policy.variable]?.trim() };
}

export function publishedSitePolicies(env: NodeJS.ProcessEnv = process.env) {
  return sitePolicies.filter(policy => env[policy.variable]?.trim()).map(({ slug, title }) => ({ href: "/" + slug, title }));
}
