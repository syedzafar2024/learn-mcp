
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
                        },
                        body: JSON.stringify({
                            jsonrpc: "2.0",
                            id: index + 1,
                            method: "tools/call",
                            params: {
                                name: "greet",
                                arguments: { name },
                            },
                        }),
                    }
                );

                expect(response.status).toBe(200);

                const body = await response.text();

                const dataLine = body
                    .split("\n")
                    .find((line) => line.startsWith("data:"));

                expect(dataLine).toBeDefined();

                const result = JSON.parse(
                    dataLine!.slice(5).trim()
                );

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
