import { loadEnvFile } from "node:process";
import { existsSync } from "node:fs";
import { createApplication } from "./app";
import { connectDatabase, initializeDatabase } from "./database";

async function main() {
  if (existsSync("../.env.local")) loadEnvFile("../.env.local");
  const key = process.env.MONGO_API_KEY ?? "";
  const frontend = new URL(process.env.MONGO_FRONTEND_ORIGIN ?? "http://localhost:3000").origin;
  if (key.length < 32) throw new Error("Set a server-only MONGO_API_KEY of at least 32 characters.");
  const { client, db } = await connectDatabase();
  try {
    await initializeDatabase(db);
    const app = createApplication(client, db, { key, frontend });
    const port = Number(process.env.BACKEND_PORT ?? process.env.PORT ?? 4000);
    const host = process.env.BACKEND_HOST ?? "127.0.0.1";
    const server = app.listen(port, host, () => console.log("Express CMS listening on port " + port));
    server.on("error", () => { console.error("The Express port is unavailable."); void client.close(); process.exitCode = 1; });
    for (const event of ["SIGTERM", "SIGINT"] as const) process.once(event, () => {
      server.close(() => { void client.close(); });
    });
  } catch (error) {
    await client.close();
    throw error;
  }
}

void main().catch(error => {
  const message = error instanceof Error && (error.message.startsWith("Set ") || error.message.startsWith("Use ") || error.message.startsWith("MongoDB database name"))
    ? error.message : "The Express backend could not initialize MongoDB.";
  console.error(message);
  process.exitCode = 1;
});
