import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const rootEnv = fileURLToPath(new URL("../.env.local", import.meta.url));
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);
