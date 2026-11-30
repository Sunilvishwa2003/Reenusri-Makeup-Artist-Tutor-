import assert from "node:assert/strict";
import { test } from "node:test";
import { cloudinaryConfigured, signedCloudinaryUpload, verifyCloudinaryAsset } from "../../backend/cloudinary";

test("Cloudinary configuration accepts a nonempty secret without imposing an undocumented minimum", () => {
  const env = { NODE_ENV: "test" as const, NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME: "example-cloud", CLOUDINARY_API_KEY: "example-key", CLOUDINARY_API_SECRET: "example-secret" };
  assert.equal(cloudinaryConfigured(env), true);
  assert.equal(cloudinaryConfigured({ ...env, CLOUDINARY_API_SECRET: "" }), false);
  assert.equal(cloudinaryConfigured({ ...env, CLOUDINARY_API_SECRET: "has whitespace" }), false);
  assert.equal(cloudinaryConfigured({ ...env, NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME: "invalid cloud" }), false);
});

test("verified Cloudinary metadata must match the upload intent and private delivery", () => {
  const intent = { publicId: "reenusri/test/image", resourceType: "image" as const, mime: "image/png", size: 123 };
  const asset = { public_id: intent.publicId, asset_id: "asset-id", resource_type: "image", type: "authenticated", format: "png", bytes: 123, width: 20, height: 10, version: 1 };
  assert.ok(verifyCloudinaryAsset(asset, intent));
  for (const change of [{ type: "upload" }, { public_id: "other/image" }, { bytes: 124 }, { format: "jpg" }, { width: 0 }, { resource_type: "video" }]) {
    assert.equal(verifyCloudinaryAsset({ ...asset, ...change }, intent), null);
  }
});

test("signed Cloudinary uploads require authenticated delivery and disable overwriting", () => {
  const names = ["NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"] as const;
  const previous = names.map(name => process.env[name]);
  try {
    process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME = "example-cloud";
    process.env.CLOUDINARY_API_KEY = "example-key";
    process.env.CLOUDINARY_API_SECRET = "example-secret";
    const upload = signedCloudinaryUpload({ actor: "00000000-0000-4000-8000-000000000001", id: "00000000-0000-4000-8000-000000000002", mime: "image/png" });
    assert.equal(upload?.fields.type, "authenticated");
    assert.equal(upload?.fields.overwrite, "false");
    assert.ok(upload?.fields.signature);
  } finally {
    names.forEach((name, index) => {
      if (previous[index] === undefined) delete process.env[name];
      else process.env[name] = previous[index];
    });
  }
});
