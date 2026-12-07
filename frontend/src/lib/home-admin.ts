import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

const sessionName = "reenusri_home_session";
const sessionSeconds = 8 * 60 * 60;

function configuredPassword() {
  const password = process.env.HOME_ADMIN_PASSWORD;
  return password && password.length >= 16 ? password : undefined;
}

export function isHomeAdminConfigured() {
  return Boolean(configuredPassword());
}

function equal(left: string, right: string) {
  const digest = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(digest(left), digest(right));
}

function signature(payload: string, password: string) {
  return createHmac("sha256", password).update(`reenusri-home-admin:${payload}`).digest("base64url");
}

export async function hasHomeAdminSession() {
  const password = configuredPassword();
  const session = (await cookies()).get(sessionName)?.value;
  if (!password || !session || session.length > 120) return false;

  const [expiration, nonce, mac] = session.split(".");
  return /^\d{10}$/.test(expiration) && Number(expiration) > Math.floor(Date.now() / 1000)
    && Boolean(nonce && mac && equal(mac, signature(`${expiration}.${nonce}`, password)));
}

export async function startHomeAdminSession(candidate: FormDataEntryValue | null) {
  const password = configuredPassword();
  if (!password || typeof candidate !== "string" || candidate.length > 512 || !equal(candidate, password)) {
    return false;
  }

  const expiration = Math.floor(Date.now() / 1000) + sessionSeconds;
  const payload = `${expiration}.${randomBytes(16).toString("base64url")}`;
  (await cookies()).set(sessionName, `${payload}.${signature(payload, password)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/admin",
    maxAge: sessionSeconds,
  });
  return true;
}

export async function endHomeAdminSession() {
  (await cookies()).set(sessionName, "", { path: "/admin", maxAge: 0 });
}
