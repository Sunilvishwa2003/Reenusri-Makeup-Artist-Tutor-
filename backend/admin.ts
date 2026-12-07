import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { MongoServerError } from "mongodb";
import { changePassword, createAdministrator, emailSchema, passwordSchema } from "./auth";
import { connectDatabase, initializeDatabase } from "./database";

class AdminSetupError extends Error {}

async function readAccount(reset: boolean) {
  const email = process.env.CMS_ADMIN_EMAIL;
  const password = process.env.CMS_ADMIN_PASSWORD;
  const displayName = process.env.CMS_ADMIN_DISPLAY_NAME;
  const showPassword = process.argv.includes("--show-password");
  if ((email && password && (reset || displayName)) || !process.stdin.isTTY || !process.stdout.isTTY) {
    return { email, password, displayName };
  }

  let hideInput = false;
  const output = new Writable({
    write(chunk, _encoding, done) {
      if (!hideInput) process.stdout.write(chunk);
      done();
    },
  });
  const prompt = createInterface({ input: process.stdin, output, terminal: true, historySize: 0 });
  const cancelled = new AbortController();
  prompt.once("close", () => cancelled.abort());
  const options = { signal: cancelled.signal };
  async function askPassword(label: string) {
    if (showPassword) return prompt.question(label, options);
    process.stdout.write(label);
    hideInput = true;
    try {
      return await prompt.question("", options);
    } finally {
      hideInput = false;
      process.stdout.write("\n");
    }
  }

  try {
    const address = email ?? await prompt.question("Administrator email: ", options);
    const name = reset ? undefined : displayName ?? await prompt.question("Administrator name: ", options);
    const secret = password ?? await askPassword("New password (at least 12 characters): ");
    if (!password && secret !== await askPassword("Confirm password: ")) {
      throw new AdminSetupError("The passwords do not match. Run the command again.");
    }
    return { email: address, password: secret, displayName: name };
  } finally {
    prompt.close();
  }
}

async function main() {
  if (existsSync("../.env.local")) loadEnvFile("../.env.local");
  const reset = process.argv.includes("--reset-password");
  const input = await readAccount(reset);
  const email = emailSchema.safeParse(input.email?.trim());
  const password = passwordSchema.safeParse(input.password);
  if (!email.success || !password.success || (!reset && (!input.displayName?.trim() || input.displayName.trim().length > 100))) {
    throw new AdminSetupError("Enter a valid email and a password of 12–72 bytes. For a new account, enter a name of up to 100 characters.");
  }
  const { client, db } = await connectDatabase();
  try {
    await initializeDatabase(db);
    if (reset) {
      const account = await db.collection("admin_credentials").findOne({ email: email.data }, { projection: { id: 1 } });
      if (!account) throw new AdminSetupError("No administrator account matches that email. Use admin:create to set up a new account.");
      await changePassword(db, account.id, password.data);
      console.log("Administrator password updated and existing sessions revoked.");
    } else {
      await createAdministrator(client, db, { email: email.data, password: password.data, displayName: input.displayName });
      console.log("Administrator created. Sign in through /admin/login.");
    }
  } finally {
    await client.close();
  }
}

void main().catch(error => {
  if (error instanceof AdminSetupError) console.error(error.message);
  else if (error instanceof MongoServerError && error.code === 11000) console.error("That account already exists. Use admin:reset-password to set a new password.");
  else if (error instanceof Error && error.name === "AbortError") console.error("Administrator setup cancelled.");
  else if (error instanceof MongoServerError) console.error(`MongoDB operation failed (code ${error.code}). Check Atlas credentials and database permissions.`);
  else if (error instanceof Error && /MongoServerSelection|MongoNetwork/.test(error.name)) console.error("Could not connect to the staging Atlas cluster. Check the URI host and Atlas IP access list.");
  else if (error instanceof Error) console.error(`Administrator operation failed (${error.name}). Check staging database access.`);
  else console.error("The administrator operation failed. Check that the configured MongoDB replica set is running.");
  process.exitCode = 1;
});
