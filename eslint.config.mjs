import js from "@eslint/js";
import nextPlugin from "@next/eslint-plugin-next";
import { defineConfig, globalIgnores } from "eslint/config";
import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";

export default defineConfig([
  globalIgnores(["**/.next/**", "**/.npm-cache/**", "**/.artifacts/**", "**/out/**", "**/coverage/**", "**/test-results/**", "**/next-env.d.ts"]),
  js.configs.recommended,
  {
    files: ["frontend/**/*.mjs"],
    languageOptions: { globals: { Buffer: "readonly", File: "readonly", Request: "readonly", URL: "readonly", URLSearchParams: "readonly",
      AbortSignal: "readonly", console: "readonly", document: "readonly", fetch: "readonly", innerWidth: "readonly", process: "readonly", window: "readonly" } },
  },
  {
    files: ["**/*.{ts,tsx}"],
    extends: [tseslint.configs.recommended],
  },
  {
    files: ["frontend/src/**/*.{ts,tsx}"],
    extends: [reactHooks.configs.flat.recommended],
    plugins: { "@next/next": nextPlugin },
    rules: {
      ...nextPlugin.configs.recommended.rules,
      ...nextPlugin.configs["core-web-vitals"].rules,
    },
  },
  { settings: { next: { rootDir: "frontend/" } } },
]);
