import { config } from "zod/v4/core";

// Browser validation uses the interpreter under the production script policy.
if (typeof window !== "undefined") config({ jitless: true });
