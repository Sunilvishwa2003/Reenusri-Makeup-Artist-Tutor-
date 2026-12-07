export type MongoSignInFailure = "invalid" | "unavailable" | "misconfigured" | "rate-limited" | "backend-error";

export function adminCookieSecure(isHttps: boolean, isLoopback: boolean) {
  return isHttps || !isLoopback;
}

export async function classifyMongoSignInResponse(response: Response | null): Promise<MongoSignInFailure> {
  if (!response) return "unavailable";
  if (response.status === 429) return "rate-limited";
  if (response.status >= 500) return "unavailable";
  if (response.status === 401) {
    const body = await response.clone().json().catch(() => null) as { message?: unknown } | null;
    return body?.message === "Access denied." ? "misconfigured" : "invalid";
  }
  if (!response.ok) return "backend-error";
  return "backend-error";
}
