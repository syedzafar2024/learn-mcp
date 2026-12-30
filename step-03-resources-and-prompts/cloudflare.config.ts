import { defineConfig } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

export default defineConfig({
	worker: {
		name: "learn-mcp-step-03",
		compatibilityDate: "2026-12-27",
		entrypoint,
		env: {
		NOTES: {
			type: "kv",
		},
	},
	},
});