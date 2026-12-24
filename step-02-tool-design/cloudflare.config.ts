import { defineConfig } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

export default defineConfig({
	worker: {
		name: "learn-mcp-step-02",
		compatibilityDate: "2026-12-23",
		entrypoint,
		env: {
		NOTES: {
			type: "kv",
		},
	},
	},
});