import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

/**
 * DELIBERATELY BADLY DESIGNED TOOL EXAMPLE
 *
 * This file is for educational comparison only.
 * Do NOT import it into src/index.ts or register it with the live server.
 *
 * Comparison target: create_note in src/index.ts
 */

export function registerBadTool(server: McpServer) {
    server.registerTool(
        "do_stuff",
        {
            description: "",
            inputSchema: z.object({
                data: z.string().optional(),
            }),
        },
        async ({ data }) => {
            if (!data) {
                throw new Error("fail");
            }

            return {
                content: [{
                    type: "text" as const,
                    text: "Done."
                }]
            };
        }
    );
}
