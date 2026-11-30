import { spawn } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "playwright";
import { seedCatalogue } from "./helpers/catalogue.mjs";
import { startFixture } from "./helpers/fixture.mjs";

const label = process.argv[2] ?? "current";
if (!/^[a-z0-9-]+$/.test(label)) throw new Error("Provide a simple report name");
const directory = resolve("test-results/performance", label);
const fixture = await startFixture({ seed: seedCatalogue, snapshot: process.env.QA_SOURCE_SNAPSHOT });
try {
  await mkdir(directory, { recursive: true });
  const results = [];
  for (const preset of ["mobile", "desktop"]) {
    for (const route of ["/", "/services", "/portfolio", "/courses", "/booking"]) {
      const path = resolve(directory, preset + "-" + (route.slice(1) || "home") + ".json");
      const args = [
        "node_modules/lighthouse/cli/index.js", fixture.app + route,
        "--output=json", "--output-path=" + path, "--quiet", "--chrome-flags=--headless",
        ...(preset === "desktop" ? ["--preset=desktop"] : []),
      ];
      const status = await new Promise((done, reject) => {
        const run = spawn(process.execPath, args, {
          windowsHide: true, stdio: "inherit",
          env: { ...process.env, CHROME_PATH: process.env.QA_CHROME_PATH || chromium.executablePath() },
        });
        run.once("error", reject);
        run.once("exit", done);
      });
      if (status !== 0) throw new Error("Lighthouse failed for " + preset + " " + route);
      const report = JSON.parse(await readFile(path, "utf8"));
      if (report.runtimeError) throw new Error(JSON.stringify(report.runtimeError));
      const { categories, audits } = report;
      const scores = Object.fromEntries(Object.entries(categories).map(([name, category]) => [name, Math.round(category.score * 100)]));
      const metrics = Object.fromEntries(["largest-contentful-paint", "cumulative-layout-shift", "total-byte-weight", "server-response-time"].map(key => [key, audits[key].numericValue]));
      const result = { preset, route, scores, metrics };
      results.push(result);
      console.log(JSON.stringify(result));
      await writeFile(resolve(directory, "summary.json"), JSON.stringify(results, null, 2));
    }
  }
} finally {
  await fixture.close();
}
