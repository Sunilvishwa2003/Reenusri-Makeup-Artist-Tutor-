import { spawn } from "node:child_process";
import console from "node:console";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import process from "node:process";
import { setTimeout as delay } from "node:timers/promises";
import { MongoClient } from "mongodb";

const host = "127.0.0.1:37426";
const replica = "reenusriLocal";
const uri = "mongodb://" + host + "/?replicaSet=" + replica;
const directory = resolve("..", ".data", "mongodb");

async function waitForPrimary(child) {
  let initialized = false;
  for (let attempt = 0; attempt < 40; attempt++) {
    if (child.exitCode !== null) throw new Error("The dedicated MongoDB process stopped. Check .data/mongodb/mongod.log.");
    const client = new MongoClient("mongodb://" + host + "/?directConnection=true", { serverSelectionTimeoutMS: 500 });
    try {
      await client.connect();
    } catch {
      await client.close();
      await delay(250);
      continue;
    }
    try {
      const admin = client.db("admin");
      if (!initialized) {
        const state = await admin.command({ serverStatus: 1 });
        if (Number(state.pid) !== child.pid) throw new Error("The local MongoDB port belongs to a different process.");
        const status = await admin.command({ hello: 1 });
        if (status.isreplicaset && !status.setName) {
          await admin.command({ replSetInitiate: { _id: replica, members: [{ _id: 0, host }] } });
        }
        initialized = true;
      }
      if ((await admin.command({ hello: 1 })).isWritablePrimary) return;
    } finally {
      await client.close();
    }
    await delay(250);
  }
  throw new Error("The local replica set did not become ready.");
}

async function writeLocalConfig() {
  const config = [
    "CMS_BACKEND=mongo",
    "MONGO_API_ORIGIN=http://127.0.0.1:4000",
    "MONGO_API_KEY=" + randomBytes(32).toString("base64url"),
    "MONGODB_URI=" + uri,
    "MONGODB_DATABASE=reenusri_dev",
    "MONGO_STAGE=local",
    "MONGO_FRONTEND_ORIGIN=http://localhost:3000",
    "NOTIFICATIONS_MODE=off",
  ];
  try {
    await writeFile(resolve("..", ".env.local"), config.join("\n") + "\n", { flag: "wx", mode: 0o600 });
    console.log("Created the private local configuration.");
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
  }
}

async function main() {
  await mkdir(directory, { recursive: true });
  const child = spawn(process.env.MONGO_LOCAL_BINARY ?? "mongod", [
    "--dbpath", directory, "--bind_ip", "127.0.0.1", "--port", "37426", "--replSet", replica,
    "--logpath", resolve(directory, "mongod.log"), "--logappend",
  ], { windowsHide: true, stdio: "ignore" });
  await once(child, "spawn");
  const exited = once(child, "exit");
  const stop = () => child.kill();
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
  try {
    await waitForPrimary(child);
    await writeLocalConfig();
    console.log("Local Reenusri MongoDB is ready on port 37426.");
    const [code] = await exited;
    if (code !== null && code !== 0) process.exitCode = code;
  } catch (error) {
    stop();
    await exited;
    throw error;
  }
}

void main().catch(error => {
  console.error(error.code === "ENOENT" ? "Set MONGO_LOCAL_BINARY to your installed mongod executable." : error.message);
  process.exitCode = 1;
});
