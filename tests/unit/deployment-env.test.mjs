import assert from "node:assert/strict";
import { test } from "node:test";
import {
  deploymentIssues, deploymentStage, readOrigin, restrictIndexing, supabasePublicKey, supabaseTargetMatches, supabaseWorkerKey,
} from "../../src/lib/deployment-env.ts";
import { getSitePolicy, publishedSitePolicies } from "../../src/lib/site-policies.ts";

const productionRef = "a".repeat(20);
const stagingRef = "b".repeat(20);
const production = {
  DEPLOYMENT_ENV: "production",
  VERCEL: "1",
  VERCEL_ENV: "production",
  SITE_URL: "https://approved.example.invalid",
  NEXT_PUBLIC_SUPABASE_URL: `https://${productionRef}.supabase.co`,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_synthetic_fixture",
  SUPABASE_PROJECT_REF: productionRef,
  PRODUCTION_SUPABASE_PROJECT_REF: productionRef,
};
const staging = {
  ...production,
  DEPLOYMENT_ENV: "staging",
  VERCEL_ENV: "preview",
  VERCEL_TARGET_ENV: "staging",
  SITE_URL: "https://staging.example.invalid",
  NEXT_PUBLIC_SUPABASE_URL: `https://${stagingRef}.supabase.co`,
  SUPABASE_PROJECT_REF: stagingRef,
};

test("matches the application stage to the hosting target and protects crawler discovery", () => {
  assert.equal(deploymentStage({}), "local");
  assert.equal(deploymentStage({ VERCEL: "1" }), null);
  assert.equal(deploymentStage({ VERCEL: "1", DEPLOYMENT_ENV: "production" }), null);
  assert.equal(deploymentStage({ VERCEL_ENV: "preview" }), null);
  assert.equal(deploymentStage({ ...production, VERCEL_ENV: "preview" }), null);
  assert.equal(deploymentStage(staging), "staging");
  assert.equal(restrictIndexing(staging), true);
  assert.equal(restrictIndexing({ ...staging, DEPLOYMENT_ENV: "preview", VERCEL_TARGET_ENV: "preview" }), true);
  assert.equal(restrictIndexing(production), false);
});

test("rejects production targets in preview, staging and explicitly isolated local configs", () => {
  assert.deepEqual(deploymentIssues(production), []);
  assert.deepEqual(deploymentIssues(staging), []);
  for (const environment of ["preview", "staging"]) {
    const sameProject = { ...production, DEPLOYMENT_ENV: environment, VERCEL_ENV: "preview", VERCEL_TARGET_ENV: environment };
    assert.equal(supabaseTargetMatches(sameProject), false);
    assert.match(deploymentIssues(sameProject).join(" "), /isolated target/);
  }
  assert.equal(supabaseTargetMatches({ ...production, DEPLOYMENT_ENV: "local", VERCEL_ENV: "" }), false);
  assert.equal(supabaseTargetMatches({ ...staging, NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321" }), false);
  assert.equal(supabaseTargetMatches({ NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321" }), true);
});

test("validates optional worker configuration and excludes credential values from errors", () => {
  const key = "sb_secret_synthetic_fixture";
  assert.equal(supabasePublicKey({ NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key }), undefined);
  assert.equal(supabaseWorkerKey({ SUPABASE_SECRET_KEY: key }), key);
  assert.equal(supabaseWorkerKey({ SUPABASE_SERVICE_ROLE_KEY: key }), key);
  assert.deepEqual(deploymentIssues({ ...production, SUPABASE_SECRET_KEY: key, CRON_SECRET: "x".repeat(32) }), []);
  const broken = deploymentIssues({ ...staging, SUPABASE_SECRET_KEY: key, NOTIFICATIONS_MODE: "live" }).join(" ");
  assert.match(broken, /CRON_SECRET/);
  assert.match(broken, /approved delivery mode/);
  assert.doesNotMatch(broken, /synthetic_fixture/);
  assert.match(deploymentIssues({ ...production, SITE_URL: "https://approved.example.invalid/path" }).join(" "), /SITE_URL/);
  assert.equal(readOrigin("http://localhost:3000", true), "http://localhost:3000");
});

test("only supplied policy text is published and unknown slugs are excluded", () => {
  const env = { SITE_PRIVACY_POLICY_TEXT: "  Synthetic text for QA.  ", SITE_BOOKING_POLICY_TEXT: " " };
  assert.deepEqual(publishedSitePolicies(env), [{ href: "/privacy-policy", title: "Privacy Policy" }]);
  assert.equal(getSitePolicy("privacy-policy", env).text, "Synthetic text for QA.");
  assert.equal(getSitePolicy("booking-policy", env).text, "");
  assert.equal(getSitePolicy("unknown", env), undefined);
});
