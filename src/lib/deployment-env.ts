type DeploymentStage = "local" | "preview" | "staging" | "production";

export function deploymentStage(env: NodeJS.ProcessEnv = process.env): DeploymentStage | null {
  const target = env.VERCEL_TARGET_ENV?.trim() || env.VERCEL_ENV?.trim();
  if (env.VERCEL === "1" && !target) return null;
  const stage = env.DEPLOYMENT_ENV?.trim() || (target === "development" || (!target && env.VERCEL !== "1") ? "local" : "");
  if (stage !== "local" && stage !== "preview" && stage !== "staging" && stage !== "production") return null;
  if (target && target !== (stage === "local" ? "development" : stage)) return null;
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
  return env.CMS_BACKEND === "mongo" || Boolean(env.CMS_BACKEND !== "supabase" && (env.MONGO_API_ORIGIN || env.MONGO_API_KEY));
}

export function mongoApiConfig(env: NodeJS.ProcessEnv = process.env) {
  const stage = deploymentStage(env);
  if (!mongoSelected(env) || !stage) return null;
  const url = readOrigin(env.MONGO_API_ORIGIN, stage === "local");
  const key = env.MONGO_API_KEY?.trim();
  const live = readOrigin(env.MONGO_PRODUCTION_API_ORIGIN);
  if (!url || !key || key.length < 32) return null;
  if ((stage === "production" && live !== url) || (stage !== "production" && live === url)
    || (stage !== "local" && !live)) return null;
  return { url, key };
}

const projectRef = /^[a-z0-9]{20}$/;

export function supabaseTargetMatches(env: NodeJS.ProcessEnv = process.env) {
  const stage = deploymentStage(env);
  const origin = readOrigin(env.NEXT_PUBLIC_SUPABASE_URL, stage === "local");
  if (!stage || !origin) return false;
  const active = /^https:\/\/([a-z0-9]{20})\.supabase\.co$/.exec(origin)?.[1];
  const production = env.PRODUCTION_SUPABASE_PROJECT_REF?.trim();
  if (stage === "local") return !production || active !== production;
  const expected = env.SUPABASE_PROJECT_REF?.trim();
  return Boolean(active && expected === active && production && projectRef.test(production)
    && (stage === "production" ? active === production : active !== production));
}

function jwtHasRole(key: string, role: string) {
  const parts = key.split(".");
  if (parts.length !== 3) return false;
  try {
    return JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8")).role === role;
  } catch {
    return false;
  }
}

export function supabasePublicKey(env: NodeJS.ProcessEnv = process.env) {
  const key = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() || env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  return key && (/^sb_publishable_[A-Za-z0-9_-]+$/.test(key) || jwtHasRole(key, "anon")) ? key : undefined;
}

export function supabaseWorkerKey(env: NodeJS.ProcessEnv = process.env) {
  const key = env.SUPABASE_SECRET_KEY?.trim() || env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  return key && (/^sb_secret_[A-Za-z0-9_-]+$/.test(key) || jwtHasRole(key, "service_role")) ? key : undefined;
}

export function deploymentIssues(env: NodeJS.ProcessEnv = process.env) {
  const stage = deploymentStage(env);
  if (!stage) return ["DEPLOYMENT_ENV must match the hosting target"];
  if (stage === "local") return [];

  const issues: string[] = [];
  if (!readOrigin(env.SITE_URL)) issues.push("SITE_URL must be an HTTPS origin");
  if (mongoSelected(env)) {
    if (!mongoApiConfig(env)) issues.push("MongoDB CMS requires an isolated Express origin and a server-only API key");
    if ((env.NOTIFICATIONS_MODE?.trim() || "off") !== "off") issues.push("Keep external notification delivery off with the MongoDB CMS");
    if (env.HOME_ADMIN_PASSWORD?.trim()) issues.push("HOME_ADMIN_PASSWORD is for local development");
    return issues;
  }
  if (!supabaseTargetMatches(env)) issues.push("Supabase URL and project references must match the isolated target");
  if (!supabasePublicKey(env)) issues.push("A valid Supabase publishable or legacy anon key is required");
  if (env.HOME_ADMIN_PASSWORD?.trim()) issues.push("HOME_ADMIN_PASSWORD is for local development");

  const mode = env.NOTIFICATIONS_MODE?.trim() || "off";
  const hasWorkerKey = Boolean(env.SUPABASE_SECRET_KEY?.trim() || env.SUPABASE_SERVICE_ROLE_KEY?.trim());
  const cron = env.CRON_SECRET?.trim() ?? "";
  if ((hasWorkerKey || cron || mode === "test" || mode === "live") && (!supabaseWorkerKey(env) || cron.length < 32)) {
    issues.push("The notification worker requires a server-only Supabase key and CRON_SECRET of at least 32 characters");
  }
  if (mode !== "off" && (stage === "production" ? mode !== "live" : mode !== "test")) {
    issues.push("NOTIFICATIONS_MODE must be off or use the approved delivery mode for this target");
  }
  if (mode === "test" && (env.NOTIFICATIONS_ALLOW_TEST_SENDS !== "1"
    || !(env.NOTIFICATION_TEST_EMAIL?.trim() || env.NOTIFICATION_TEST_WHATSAPP?.trim()))) {
    issues.push("Test delivery requires explicit opt-in and an approved test recipient");
  }
  return issues;
}
