/* global Response */
import assert from "node:assert/strict";
import { test } from "node:test";
import { adminCookieSecure, classifyMongoSignInResponse } from "../../src/lib/mongo-signin-result.ts";

test("admin session cookies are secure on HTTPS and every non-loopback host", () => {
  assert.equal(adminCookieSecure(true, true), true);
  assert.equal(adminCookieSecure(false, true), false);
  assert.equal(adminCookieSecure(false, false), true);
});

test("sign-in distinguishes invalid credentials from API key configuration errors", async () => {
  assert.equal(await classifyMongoSignInResponse(new Response(JSON.stringify({ message: "The credentials could not be verified." }), { status: 401 })), "invalid");
  assert.equal(await classifyMongoSignInResponse(new Response(JSON.stringify({ message: "Access denied." }), { status: 401 })), "misconfigured");
});

test("sign-in separates backend outage, rate limit, and unexpected responses", async () => {
  assert.equal(await classifyMongoSignInResponse(null), "unavailable");
  assert.equal(await classifyMongoSignInResponse(new Response(null, { status: 503 })), "unavailable");
  assert.equal(await classifyMongoSignInResponse(new Response(null, { status: 429 })), "rate-limited");
  assert.equal(await classifyMongoSignInResponse(new Response(null, { status: 400 })), "backend-error");
});
