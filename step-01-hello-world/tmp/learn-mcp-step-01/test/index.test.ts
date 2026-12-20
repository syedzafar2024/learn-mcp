import { describe, it, expect } from "vitest";
import { exports } from "cloudflare:workers";

describe("MCP Server concurrency", () => {
    it("handles 20 concurrent greet requests without mixing names", async () => {
        const names = Array.from(
            { length: 20 },
            (_, index) => `User${index + 1}`
        );

        const responses = await Promise.all(
            names.map(async (name, index) => {
                const response = await exports.default.fetch(
                    "https://example.com/mcp",
                    {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json",
                            "Accept": "application/json, text/event-stream",
                            "MCP-Protocol-Version": "2026-07-28",
                            "Mcp-Method": "tools/call",
                            "Mcp-Name": "greet",
                        },
                        body: JSON.stringify({
                            jsonrpc: "2.0",
                            id: index + 1,
                            method: "tools/call",
                            params: {
                                name: "greet",
                                arguments: { name },
                                _meta: {
                                    "io.modelcontextprotocol/protocolVersion": "2026-07-28",
                                    "io.modelcontextprotocol/clientCapabilities": {
                                        experimental: {},
                                        sampling: {},
                                        elicitation: {},
                                        roots: {},
                                        extensions: {},
                                    },
                                },
                            },
                        }),
                    }
                );

                const body = await response.text();

                if (response.status !== 200) {
                    throw new Error(`HTTP ${response.status}: ${body}`);
                }

                // Modern responses may be JSON or Server-Sent Events.
                const data = body.includes("data:")
                    ? body
                        .split("\n")
                        .find((line) => line.startsWith("data:"))
                        ?.slice(5)
                        .trim()
                    : body;

                expect(data).toBeDefined();

                const result = JSON.parse(data!);

                return {
                    name,
                    reply: result.result?.content?.[0]?.text,
                };
            })
        );

        expect(responses).toHaveLength(20);

        for (const response of responses) {
            expect(response.reply).toBe(`Hello, ${response.name}!`);
        }
    }, 30000);
});
