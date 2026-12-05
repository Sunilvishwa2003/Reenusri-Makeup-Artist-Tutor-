import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { loadEnvFile } from "node:process";
import { v2 as cloudinary } from "cloudinary";
import sharp from "sharp";
import { connectDatabase, databaseConfig } from "../backend/database";

const version = "reenusri-demo-v2";
const sourceNames = [
  "tamil-bridal-hero", "engagement-makeup", "reception-makeup", "christian-bridal-makeup", "airbrush-makeup",
  "party-makeup", "bridal-hairstyling", "saree-draping", "bridal-eye-makeup", "makeup-products-brushes",
  "studio-interior-concept", "academy-training", "makeup-practice-session",
];
const theme = (n: number) => n <= 15 ? sourceNames[(n - 1) % 10] : n <= 30 ? sourceNames[(n - 16) % 11] : n <= 45 ? sourceNames[11 + (n % 2)] : sourceNames[(n - 46) % sourceNames.length];
const folder = (n: number) => n <= 15 ? "services" : n <= 30 ? "artists" : n <= 40 ? "academy" : n <= 45 ? "gallery" : n <= 48 ? "packages" : "home";
const checksum = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");

async function main() {
  if (existsSync(".env.local")) loadEnvFile(".env.local");
  const mode = process.argv[2] ?? "dry-run";
  if (!["dry-run", "migrate", "verify", "rollback"].includes(mode)) throw new Error("Choose dry-run, migrate, verify or rollback.");
  const config = databaseConfig();
  const host = new URL(config.uri).hostname;
  const staging = config.stage === "staging" && config.name === "reenusri_staging" && host.endsWith(".mongodb.net") &&
    process.env.SEED_STAGING_HOST === host && process.env.SEED_STAGING_CONFIRM === config.name;
  if (!staging) throw new Error("Demo media migration requires explicitly confirmed Atlas staging.");
  if (process.env.NOTIFICATIONS_MODE !== "off") throw new Error("Disable notifications for staging migration.");
  if (mode === "migrate" && (process.env.MEDIA_STORAGE_PROVIDER !== "cloudinary" || process.env.CLOUDINARY_UPLOADS_ENABLED !== "true")) throw new Error("Enable the staging Cloudinary media provider and uploads.");
  const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !apiSecret) throw new Error("Cloudinary credentials are missing.");
  cloudinary.config({ cloud_name: cloudName, api_key: apiKey, api_secret: apiSecret, secure: true });
  const { client, db } = await connectDatabase();
  try {
    const assets = await db.collection("media_assets").find({ demo_version: version, demo_content: true }).sort({ path: 1 }).toArray();
    if (assets.length < 50) throw new Error(`Expected at least 50 seeded assets; found ${assets.length}.`);
    let migrated = 0;
    let unchanged = 0;
    for (const asset of assets) {
      const n = Number(String(asset._demo_key).replace("image-", ""));
      if (!Number.isInteger(n) || n < 1 || !asset.path || !asset.id) throw new Error("Invalid seeded media identity.");
      const original = await db.collection("cms_files.files").findOne({ filename: `cms-media/${asset.path}` });
      if (!original) throw new Error(`Missing preserved GridFS source for ${asset.path}`);
      const [owner, file] = String(asset.path).split("/");
      const publicId = `reenusri/${owner}/${file.replace(/\.webp$/, "")}`;
      if (!/^reenusri\/[0-9a-f-]{36}\/[0-9a-f-]{36}$/.test(publicId)) throw new Error("Invalid Cloudinary public ID.");
      const visual = theme(n);
      const bytes = await sharp(readFileSync(`public/images/demo-generated/${visual}.webp`))
        .resize(960, 1200, { fit: "cover", position: sharp.strategy.attention })
        .modulate({ brightness: 0.96 + (n % 5) * 0.01, saturation: 0.94 + (n % 7) * 0.01 })
        .webp({ quality: 80, effort: 5 }).toBuffer();
      const hash = checksum(bytes);
      const expectedFolder = `reenusri/staging/${folder(n)}`;
      if (mode === "dry-run") { console.log(`${n}: ${visual} -> ${expectedFolder} (${bytes.length} bytes)`); continue; }
      if (mode === "rollback") {
        if (asset.provider === "cloudinary") {
          await db.collection("media_assets").updateOne({ _id: asset._id, provider: "cloudinary", demo_version: version }, { $set: { provider: "gridfs", size_bytes: original.length, width: 900, height: 1125, updated_at: new Date().toISOString() }, $unset: { cloudinary_public_id: "", cloudinary_asset_id: "", resource_type: "", delivery_type: "", format: "", asset_folder: "", sha256: "" } });
          migrated++;
        } else unchanged++;
        continue;
      }
      if (mode === "verify" && (asset.provider !== "cloudinary" || asset.sha256 !== hash)) throw new Error(`Unmigrated or changed media asset: ${asset.path}`);
      if (mode === "migrate" && asset.provider === "cloudinary" && asset.sha256 === hash) { unchanged++; continue; }
      const remote = await cloudinary.api.resource(publicId, { resource_type: "image", type: "authenticated" }).catch((error: { http_code?: number; error?: { http_code?: number } }) => {
        if ((error.http_code ?? error.error?.http_code) === 404) return null;
        throw error;
      });
      if (mode === "verify" && !remote) throw new Error(`Missing Cloudinary image: ${publicId}`);
      if (remote && (remote.bytes !== bytes.length || remote.format !== "webp")) throw new Error(`Existing Cloudinary ID has different content: ${publicId}`);
      const uploaded = remote ?? await cloudinary.uploader.upload(`data:image/webp;base64,${bytes.toString("base64")}`, {
        public_id: publicId, type: "authenticated", resource_type: "image", overwrite: false,
        asset_folder: expectedFolder, tags: ["reenusri-staging", "generated-demo"],
        context: { demo_sha256: hash, demo_source: visual },
      });
      if (uploaded.bytes !== bytes.length || uploaded.format !== "webp" || uploaded.type !== "authenticated") throw new Error(`Upload verification failed for ${publicId}`);
      if (uploaded.asset_folder && uploaded.asset_folder !== expectedFolder) throw new Error(`Unexpected Cloudinary asset folder for ${publicId}`);
      const url = cloudinary.utils.private_download_url(publicId, "webp", { resource_type: "image", type: "authenticated", expires_at: Math.floor(Date.now() / 1000) + 60, attachment: false });
      const response = await fetch(url, { signal: AbortSignal.timeout(20000) });
      if (!response.ok || checksum(Buffer.from(await response.arrayBuffer())) !== hash) throw new Error(`Signed delivery verification failed for ${publicId}`);
      if (mode === "verify") { unchanged++; continue; }
      await db.collection("media_assets").updateOne({ _id: asset._id, demo_version: version, demo_content: true }, { $set: {
        provider: "cloudinary", cloudinary_public_id: publicId, cloudinary_asset_id: uploaded.asset_id,
        resource_type: "image", delivery_type: "authenticated", format: "webp", asset_folder: expectedFolder,
        title: `Generated ${visual.replaceAll("-", " ")} concept ${n}`,
        alt_text: `Generated ${visual.replaceAll("-", " ")} concept; not client work`,
        size_bytes: bytes.length, width: 960, height: 1200, sha256: hash, updated_at: new Date().toISOString(),
      } });
      migrated++;
      console.log(`${n}: verified and migrated`);
    }
    console.log(`${mode}: ${assets.length} seeded assets; ${migrated} changed; ${unchanged} unchanged.`);
  } finally { await client.close(); }
}

void main().catch(error => {
  const details = error as { message?: string; error?: { message?: string }; http_code?: number };
  console.error(details.message ?? details.error?.message ?? `Migration failed${details.http_code ? ` (HTTP ${details.http_code})` : ""}.`);
  process.exitCode = 1;
});
