import { createMcpHandler, McpServer } from "@modelcontextprotocol/server";
import type { McpServerFactory, McpRequestContext } from "@modelcontextprotocol/server";
import { greetSchema } from "./greet-schema";
import { getTimeSchema } from "./get-time-schema";

export { greetSchema, getTimeSchema };

// Create a new MCP server instance per request
const createServer: McpServerFactory = (_ctx: McpRequestContext) => {
    const server = new McpServer({ name: "my-server", version: "1.0.0" });

    // Greeting tool
    server.registerTool("greet", {
        title: "Greet",
        description: "Returns a personalized greeting",
        inputSchema: greetSchema,
    }, async ({ name }) => ({
        content: [{ type: "text", text: `Hello, ${name}!` }]
    }));

    // Time tool
    server.registerTool("get_time", {
        title: "Get Time",
        description: "Returns the current time in the requested timezone",
        inputSchema: getTimeSchema,
    }, async ({ timezone }) => {
        try {
            const now = new Date();

            const time = new Intl.DateTimeFormat("en-GB", {
                timeZone: timezone || "UTC",
                dateStyle: "full",
                timeStyle: "long",
            }).format(now);

            return {
                content: [{ type: "text", text: time }]
            };
        } catch {
            return {
                content: [{
                    type: "text",
                    text: "Invalid timezone. Please provide a valid IANA timezone, such as Asia/Karachi."
                }],
                isError: true,
            };
        }
    });

    return server;
};

const McpHandler = createMcpHandler(createServer, {
    legacy: "reject",
});

export default {
    async fetch(request: Request): Promise<Response> {
        return McpHandler.fetch(request);
    }
};