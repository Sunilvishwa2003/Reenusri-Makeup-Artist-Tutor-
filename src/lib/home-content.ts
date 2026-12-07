import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { defaultHomeContent } from "@/data/homepage";
import { storedHomeContentSchema, type StoredHomeContent } from "@/lib/validation/home-content";

function contentFile() {
  const directory = resolve(/* turbopackIgnore: true */ process.env.HOME_CONTENT_DIRECTORY || ".data");
  return { directory, filename: join(directory, "homepage.json") };
}

export async function getHomeContent(): Promise<StoredHomeContent> {
  try {
    const data = await readFile(/* turbopackIgnore: true */ contentFile().filename, "utf8");
    return storedHomeContentSchema.parse(JSON.parse(data));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return { revision: "initial", content: defaultHomeContent };
    }
    throw error;
  }
}

let pendingWrite: Promise<unknown> = Promise.resolve();

export function saveHomeContent(input: StoredHomeContent) {
  const write = pendingWrite.then(async () => {
    const current = await getHomeContent();
    if (current.revision !== input.revision) {
      return null;
    }

    const next = { revision: randomUUID(), content: input.content };
    const { directory, filename } = contentFile();
    const temporary = join(directory, `homepage-${next.revision}.tmp`);
    await mkdir(directory, { recursive: true });
    try {
      await writeFile(temporary, JSON.stringify(next, null, 2), { flag: "wx", mode: 0o600 });
      await rename(temporary, filename);
    } finally {
      await rm(temporary, { force: true });
    }
    return next;
  });
  pendingWrite = write.catch(() => undefined);
  return write;
}
