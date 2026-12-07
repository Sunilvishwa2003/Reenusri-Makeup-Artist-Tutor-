import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";
import { connectDatabase, databaseConfig } from "../backend/database";

async function main() {
  if (existsSync(".env.local")) loadEnvFile(".env.local");
  const config = databaseConfig();
  const host = new URL(config.uri).hostname;
  if (config.stage !== "staging" || config.name !== "reenusri_staging" || !host.endsWith(".mongodb.net")) {
    throw new Error("Refusing to inspect anything except the confirmed Atlas staging database.");
  }
  const { client, db } = await connectDatabase();
  try {
    const credentials = db.collection("admin_credentials");
    const profiles = db.collection("admin_profiles");
    const [credentialCount, profileCount, activeMatches, inactiveMatches, missingProfiles, orphanProfiles] = await Promise.all([
      credentials.countDocuments({}), profiles.countDocuments({}),
      credentials.aggregate([{ $lookup: { from: "admin_profiles", localField: "id", foreignField: "id", as: "profile" } },
        { $match: { "profile.is_active": true } }, { $count: "count" }]).next(),
      credentials.aggregate([{ $lookup: { from: "admin_profiles", localField: "id", foreignField: "id", as: "profile" } },
        { $match: { $or: [{ profile: { $size: 0 } }, { "profile.is_active": false }] } }, { $count: "count" }]).next(),
      credentials.aggregate([{ $lookup: { from: "admin_profiles", localField: "id", foreignField: "id", as: "profile" } },
        { $match: { profile: { $size: 0 } } }, { $count: "count" }]).next(),
      profiles.aggregate([{ $lookup: { from: "admin_credentials", localField: "id", foreignField: "id", as: "credential" } },
        { $match: { credential: { $size: 0 } } }, { $count: "count" }]).next(),
    ]);
    console.log(JSON.stringify({ database: config.name, credentialCount, profileCount,
      activeCredentialProfiles: activeMatches?.count ?? 0, inactiveOrMissingProfiles: inactiveMatches?.count ?? 0,
      missingProfiles: missingProfiles?.count ?? 0, orphanProfiles: orphanProfiles?.count ?? 0 }, null, 2));
  } finally { await client.close(); }
}

void main().catch(error => { console.error(error instanceof Error ? error.message : "Staging administrator verification failed."); process.exitCode = 1; });
