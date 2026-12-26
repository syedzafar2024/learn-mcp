Live MCP Server: https://learn-mcp-step-02.yahya-ai.workers.dev/mcp

# Step 02 - Tool Design

## Project Overview

A remote MCP sales notes management server deployed on Cloudflare Workers using TypeScript and Cloudflare KV storage.

## Implemented Tools

- `create_note`: Create a sales note.
- `get_note`: Retrieve a note by its UUID.
- `list_notes`: List notes using native cursor pagination.
- `delete_note`: Delete a specific note.

## Technical Features

- Modern MCP protocol: 2026-07-28
- Streamable HTTP transport
- Input validation using Zod
- Structured JSON and enriched text responses
- Pagination limit between 1 and 50
- Native Cloudflare KV cursor pagination
- Tool safety annotations
- Recoverable error responses

## Testing Results

| Test | Result |
|---|---|
| Automated tests | 24/24 passed |
| TypeScript validation | Passed |
| Production build | Passed |
| Local MCP Inspector | Passed |
| Remote MCP Inspector | Passed |
| Claude integration | Retrieval passed |
| ChatGPT integration | Passed |
| Create note | Passed |
| List notes | Passed |
| Retrieve note | Passed |
| Cursor pagination | Passed |
| Delete note | Passed |
| Client-side deletion approval | Demonstrated |

## Challenges and Solutions

1. Pagination schema compatibility: Advertised explicit minimum and maximum limits to guide client requests.
2. Client response compatibility: Enriched text responses with note IDs, titles, contents and timestamps while preserving structured output.
3. Cursor pagination: Continued requesting pages until nextCursor returned null, including an empty final page.

## Deployment

- Platform: Cloudflare Workers
- Worker: learn-mcp-step-02
- Storage: Cloudflare KV
- Implementation commit: 390c880
- Deployment version: 32bd8f67-0ce2-4a0c-aeec-7e723269b587

## Security

This server is a public demonstration without application-level authentication. All test records contain fictional demonstration data. Client-side approval does not replace server-side authorization.

## Integration Evidence

- [Claude integration](claude.png)
- [ChatGPT integration](chatgpt.png)
- [Tool design comparison](TOOL_DESIGN_COMPARISON.md)

## Personal Reflection

- What I learned: I learned how to design MCP tools with clear schemas, structured responses, pagination and safety annotations.
- What was difficult and how I resolved it: I faced client compatibility issues and resolved them by correcting schema bounds and enriching text responses.
- What I want to learn next: I want to learn how to build more advanced, secure and reliable MCP applications.
