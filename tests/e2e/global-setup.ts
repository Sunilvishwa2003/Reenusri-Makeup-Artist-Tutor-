import { mkdir, writeFile } from "node:fs/promises";

export default async function globalSetup() {
  await mkdir(".artifacts/e2e", { recursive: true });
  await writeFile(".artifacts/e2e/global-setup.json", JSON.stringify({ startedAt: new Date().toISOString(), pid: process.pid }) + "\n");
}
