import { writeFile } from "node:fs/promises";

export default async function globalTeardown() {
  await writeFile(".artifacts/e2e/global-teardown.json", JSON.stringify({ finishedAt: new Date().toISOString(), pid: process.pid }) + "\n");
}
