import assert from "node:assert/strict";
import { test } from "node:test";
import { deploymentIssues, deploymentStage, mongoApiConfig, restrictIndexing } from "../../src/lib/deployment-env.ts";

const key = "a".repeat(32);
const staging = {
  VERCEL: "1", VERCEL_ENV: "preview", DEPLOYMENT_ENV: "staging", CMS_BACKEND: "mongo", MONGO_API_KEY: key,
  SITE_URL: "https://reenusri-staging.vercel.app", MONGO_API_ORIGIN: "https://reenusri-makeu-staging-backend.onrender.com",
  MONGO_STAGING_API_ORIGIN: "https://reenusri-makeu-staging-backend.onrender.com", MONGO_PRODUCTION_API_ORIGIN: "",
  NOTIFICATIONS_MODE: "off",
};

test("Vercel Preview can be explicitly approved as staging", () => {
  assert.equal(deploymentStage(staging), "staging");
  assert.deepEqual(mongoApiConfig(staging), { url: staging.MONGO_API_ORIGIN, key });
  assert.equal(restrictIndexing(staging), true);
  assert.deepEqual(deploymentIssues(staging), []);
});

test("staging rejects production API and missing approved staging origin", () => {
  const production = "https://api.example.com";
  assert.equal(mongoApiConfig({ ...staging, MONGO_API_ORIGIN: production, MONGO_STAGING_API_ORIGIN: production, MONGO_PRODUCTION_API_ORIGIN: production }), null);
  assert.equal(mongoApiConfig({ ...staging, MONGO_STAGING_API_ORIGIN: "" }), null);
  assert.ok(deploymentIssues({ ...staging, MONGO_STAGING_API_ORIGIN: "" }).includes("MongoDB CMS requires an isolated Express origin and a server-only API key"));
});

test("production remains exact and does not accept a staging API", () => {
  const production = { ...staging, VERCEL_ENV: "production", DEPLOYMENT_ENV: "production", SITE_URL: "https://reenusri.example.com", MONGO_API_ORIGIN: "https://api.example.com", MONGO_PRODUCTION_API_ORIGIN: "https://api.example.com" };
  assert.equal(deploymentStage(production), "production");
  assert.deepEqual(mongoApiConfig(production), { url: "https://api.example.com", key });
  assert.equal(mongoApiConfig({ ...production, MONGO_API_ORIGIN: staging.MONGO_API_ORIGIN }), null);
});
