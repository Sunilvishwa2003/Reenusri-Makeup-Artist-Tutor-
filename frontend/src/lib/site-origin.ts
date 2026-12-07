import { readOrigin } from "./deployment-env";

export function getSiteOrigin(value = process.env.SITE_URL) {
  return readOrigin(value);
}
