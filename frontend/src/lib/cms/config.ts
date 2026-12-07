import "server-only";
import { deploymentStage, mongoApiConfig, mongoSelected, readOrigin } from "@/lib/deployment-env";

/** MongoDB is the sole CMS backend. */
export const cmsEnabled = () => mongoSelected();
export const cmsConfigured = () => Boolean(mongoApiConfig());

export function getCmsOrigin() {
  const origin = process.env.SITE_URL?.trim() || (process.env.NODE_ENV === "development" ? "http://localhost:3000" : "");
  return readOrigin(origin, deploymentStage() === "local") ?? null;
}
