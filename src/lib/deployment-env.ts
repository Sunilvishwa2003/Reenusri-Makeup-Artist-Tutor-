type DeploymentStage = "local" | "preview" | "staging" | "production";

export function deploymentStage(env: NodeJS.ProcessEnv = process.env): DeploymentStage | null {
  const target = env.VERCEL_TARGET_ENV?.trim() || env.VERCEL_ENV?.trim();
  if (env.VERCEL === "1" && !target) return null;
  const stage = env.DEPLOYMENT_ENV?.trim() || (target === "development" || (!target && env.VERCEL !== "1") ? "local" : "");
  if (stage !== "local" && stage !== "preview" && stage !== "staging" && stage !== "production") return null;
  const targetMatches = target === (stage === "local" ? "development" : stage)
    || (target === "preview" && stage === "staging");
  if (target && !targetMatches) return null;
  return stage;
}

export function restrictIndexing(env: NodeJS.ProcessEnv = process.env) {
  const stage = deploymentStage(env);
  return stage === "preview" || stage === "staging" || stage === null;
}

export function readOrigin(value: string | undefined, allowLoopback = false) {
  const url = URL.parse(value?.trim() ?? "");
  if (!url || url.username || url.password || url.pathname !== "/" || url.search || url.hash) return undefined;
  const loopback = url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  return url.protocol === "https:" || (allowLoopback && loopback) ? url.origin : undefined;
}

export function mongoSelected(env: NodeJS.ProcessEnv = process.env) {
  const backend = env.CMS_BACKEND?.trim();
  return backend === "mongo" || (!backend && Boolean(env.MONGO_API_ORIGIN || env.MONGO_API_KEY));
}

export function mongoApiConfig(env: NodeJS.ProcessEnv = process.env) {
  const stage = deploymentStage(env);
  if (!mongoSelected(env) || !stage) return null;
  const url = readOrigin(env.MONGO_API_ORIGIN, stage === "local");
  const key = env.MONGO_API_KEY?.trim();
  const live = readOrigin(env.MONGO_PRODUCTION_API_ORIGIN);
  const staging = readOrigin(env.MONGO_STAGING_API_ORIGIN);
  if (!url || !key || key.length < 32) return null;
  if (stage === "production" && live !== url) return null;
  if (stage === "staging" && (!staging || staging !== url || url === live)) return null;
  if (stage === "preview" && !live) return null;
  if (stage !== "local" && stage !== "production" && live && url === live) return null;
  return { url, key };
}

export function deploymentIssues(env: NodeJS.ProcessEnv = process.env) {
  const stage = deploymentStage(env);
  if (!stage) return ["DEPLOYMENT_ENV must match the hosting target"];
  if (stage === "local") return [];

  const issues: string[] = [];
  if (!readOrigin(env.SITE_URL)) issues.push("SITE_URL must be an HTTPS origin");
  if (!mongoSelected(env) || !mongoApiConfig(env)) issues.push("MongoDB CMS requires an isolated Express origin and a server-only API key");
  if (env.HOME_ADMIN_PASSWORD?.trim()) issues.push("HOME_ADMIN_PASSWORD is for local development");
  if ((env.NOTIFICATIONS_MODE?.trim() || "off") !== "off") issues.push("External notification delivery is not configured for this MongoDB CMS");
  return issues;
}
