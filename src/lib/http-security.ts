import { getSiteOrigin } from "./site-origin";
import { mongoSelected } from "./deployment-env";

export function securityHeaders(env: NodeJS.ProcessEnv = process.env) {
  const backend = URL.parse((mongoSelected(env) ? env.MONGO_API_ORIGIN : env.NEXT_PUBLIC_SUPABASE_URL)?.trim() ?? "");
  const localBackend = backend?.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(backend.hostname);
  const backendSource = backend && !backend.username && !backend.password && (backend.protocol === "https:" || localBackend)
    ? " " + backend.origin : "";
  const dev = env.NODE_ENV === "development";
  const policy = [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline'" + (dev ? " 'unsafe-eval'" : ""),
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self'",
    "img-src 'self' data: blob: https:" + backendSource,
    "media-src 'self' blob: https:" + backendSource,
    "connect-src 'self' https://api.cloudinary.com" + backendSource,
    "frame-src 'self' https://www.google.com https://www.openstreetmap.org",
    "frame-ancestors 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; ");
  return [
    { key: "Content-Security-Policy", value: policy },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
    ...(!dev && getSiteOrigin(env.SITE_URL) ? [{ key: "Strict-Transport-Security", value: "max-age=31536000" }] : []),
  ];
}
