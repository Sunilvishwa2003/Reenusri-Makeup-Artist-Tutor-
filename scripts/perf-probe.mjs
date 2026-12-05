const routes = ["/", "/about", "/services", "/courses", "/portfolio", "/contact", "/booking", "/admin"];
const base = process.env.PERF_BASE_URL ?? "http://localhost:3000";
for (const pass of ["cold", "warm"]) {
  for (const route of routes) {
    const start = performance.now();
    const response = await fetch(new URL(route, base));
    const bytes = (await response.arrayBuffer()).byteLength;
    console.log(JSON.stringify({ pass, route, status: response.status, ms: Math.round(performance.now() - start), bytes }));
  }
}
/* global fetch, URL, console */
import process from "node:process";
import { performance } from "node:perf_hooks";
