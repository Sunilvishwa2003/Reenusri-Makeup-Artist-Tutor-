import type { NextConfig } from "next";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { deploymentIssues, restrictIndexing } from "./src/lib/deployment-env";
import { securityHeaders } from "./src/lib/http-security";

const projectDirectory = path.dirname(fileURLToPath(import.meta.url));
const issues = deploymentIssues();
if (issues.length) throw new Error("Deployment configuration: " + issues.join(". "));

const config: NextConfig = {
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  poweredByHeader: false,
  outputFileTracingRoot: path.resolve(projectDirectory, ".."),
  turbopack: { root: path.resolve(projectDirectory, "..") },
  async headers() {
    const privateHeaders = [
      { key: "Cache-Control", value: "private, no-store" },
      { key: "X-Robots-Tag", value: "noindex, nofollow" },
    ];
    return [
      { source: "/:path*", headers: [
        ...securityHeaders(),
        ...(restrictIndexing() ? [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] : []),
      ] },
      { source: "/admin/:path*", headers: privateHeaders },
      { source: "/api/admin/:path*", headers: privateHeaders },
    ];
  },
  serverExternalPackages: ["cloudinary", "mediainfo.js"],
  outputFileTracingIncludes: { "/admin/**": ["../node_modules/mediainfo.js/dist/MediaInfoModule.wasm"] },
  experimental: { serverActions: { bodySizeLimit: "23mb" } },
};

export default config;
