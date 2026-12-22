# Step 01 - Hello World MCP Server

## Live MCP Endpoint

https://learn-mcp-step-01.yahya-ai.workers.dev/mcp

## Project Overview

A stateless remote MCP server built with TypeScript, MCP SDK v2, and Cloudflare Workers using Streamable HTTP transport.

## Available Tools

- `greet`: Returns a personalized greeting.
- `get_time`: Returns the current time in the requested timezone, defaulting to UTC.

## Run Locally

```powershell
npm.cmd ci
npm.cmd run dev
```

Local endpoint: http://localhost:5173/mcp

## Testing

```powershell
npm.cmd test -- --run
npm.cmd run check
npm.cmd run build
```

## Deployment

```powershell
npm.cmd run deploy
```

## Validation Results

- Local MCP Inspector: Passed
- Remote MCP Inspector: Passed
- 20 concurrent greeting requests: Passed
- TypeScript validation: Passed
- Production build: Passed
- Cloudflare deployment: Successful
- Invalid timezone error handling: Passed
- Claude integration: Successful
- ChatGPT integration: Successful

## Screenshot Evidence

- claude.png
- chatgpt.png

## Personal Reflection

- What I learned: How to build an MCP server in TypeScript, register tools, and deploy it to Cloudflare.
- What was difficult and how I resolved it: The modern MCP protocol and concurrency tests threw errors. With Claude's help, I corrected the request headers and re-ran the tests, which fixed the issue.
- What I want to learn next: How to build advanced MCP tools, connect external APIs, implement authentication, and develop practical AI agents for banking and business automation.
