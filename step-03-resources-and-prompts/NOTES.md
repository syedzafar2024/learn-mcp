https://learn-mcp-step-03.yahya-ai.workers.dev/mcp

# Step 03 - Resources and Prompts

## 1. Project Overview

This project extends the MCP sales notes server with
resources, resource pagination, change notifications,
and reusable prompts.

Technology:
- TypeScript
- Cloudflare Workers
- Cloudflare KV
- MCP SDK 2.6.0
- MCP protocol version 2026-07-28
- Streamable HTTP
- Zod
- Vitest

## 2. MCP Tools

The server provides four tools:

- create_note: Create a sales note.
- get_note: Retrieve a note by UUID.
- list_notes: Retrieve notes with pagination.
- delete_note: Delete a note by UUID.

Input validation and structured responses are implemented.
The delete operation is marked as destructive.

## 3. MCP Resources

Sales notes are exposed as read-only resources using:

note://{id}

Implemented features:

- Resource template discovery.
- Resource listing.
- Resource retrieval by UUID.
- Resource pagination with 20 entries per page.
- Resource-not-found handling.
- Plain-text resource content.

Resources allow users and applications to select existing
information without modifying stored notes.

## 4. Resource Change Notifications

The server calls handler.notify.resourcesChanged()
after successful note creation or deletion.

Notifications are delivered to open, subscribed streams
associated with the same in-process handler.

Manual local notification testing passed.

An external automated integration test is available at:

scripts/test-notifications.mjs

External test results:

- Correct Step 03 server: PASS
- Subscription acknowledged: PASS
- Create-note notification: PASS
- Delete-note notification: PASS

An internal Vitest streaming test encountered a Cloudflare
cross-request I/O restriction and was removed by restoring
the previous passing test file.

Production cross-isolate notification delivery has not
been verified or guaranteed.

## 5. MCP Prompt

Prompt name: summarize_notes

Optional argument: tag

The tag is a topic filter for the summary, not a stored
database field.

The prompt provides instructions for:

1. Executive summary
2. Corporate sales opportunities
3. Payroll opportunities
4. Deposit and liability opportunities
5. Pending actions and bottlenecks
6. Recommended follow-up priorities

It instructs the model to retrieve relevant notes,
follow pagination, avoid inventing information,
and not modify or delete records.

The prompt returns a message template rather than
directly invoking an AI model.

## 6. Primitive Selection

Tools:
Model-controlled operations used for creating,
retrieving, listing, and deleting sales notes.

Resources:
User- or application-selected read-only information
that can be attached as context.

Prompts:
User-selected reusable message templates that are
loaded when requested.

Skills:
Reusable instructions that can be loaded when relevant
by clients supporting skills. They can package broader
workflows and may be more portable across compatible
clients.

MCP prompts remain part of the protocol but are less
commonly exposed by clients.

The current CRUD operations should remain tools.
Individual sales notes are appropriate resources.
The summary workflow is suitable as a prompt and could
also be packaged as a skill for compatible clients.

## 7. Testing Results

Automated Vitest tests: 38/38 passed.

Test coverage:

- Existing tool tests: 24
- Resource tests: 5
- Resource listing tests: 2
- Resource pagination tests: 1
- Prompt tests: 6

Additional verification:

- TypeScript type checking: PASS
- Production build: PASS
- Deployment dry run: PASS
- Cloudflare deployment: PASS
- Remote server discovery: PASS
- External local notification test: PASS

The build produced non-blocking dependency warnings.

## 8. MCP Inspector Verification

Verified against the deployed server:

- Modern MCP protocol connection.
- Tool discovery and note creation.
- Resource template discovery.
- Resource listing and retrieval.
- Prompt discovery and retrieval.

The Inspector was configured to use the Modern
protocol era instead of Legacy.

## 9. Claude Integration

Claude successfully connected to the deployed server
and retrieved fictional sales notes.

A sales note was attached as resource context.

The summary prompt text was attached and used to
generate a structured payroll-focused report.

Duplicate records were identified without counting
the same opportunity twice.

The underlying prompts/get request was not
independently captured at the protocol level.

## 10. ChatGPT Integration

ChatGPT successfully connected through
Yahya-MCP-Step-03.

Verified functionality:

- Sales note retrieval.
- Pagination completion.
- Duplicate identification.
- Structured payroll-focused summary.

Native resource and prompt selection controls were
not visible in the tested ChatGPT interface.

An equivalent natural-language instruction was used
with the available MCP tools.

Native resource and prompt retrieval were verified
separately using MCP Inspector.

## 11. Demonstration Results

The fictional dataset contains two duplicate notes
representing one unique business opportunity:

- Payroll opportunity: 250 employees.
- Potential term deposit: PKR 10 million.
- Next action: Arrange a product presentation.
- Share account opening requirements.

These are demonstration figures, not actual customer
commitments or real banking information.

The duplicate demonstration records were retained
for testing duplicate identification.

## 12. Security and Limitations

The deployed server is a public, unauthenticated
learning demonstration.

Anyone with access to the endpoint may use its
available CRUD operations.

Only fictional demonstration data should be stored.

Do not store real customer information, banking
records, credentials, or confidential documents.

Input validation and prompt instructions are not
substitutes for authentication or authorization.

Authorization is a priority for the next step.

## 13. Screenshot Evidence

- claude.png
- chatgpt.png

## 14. Personal Learning Reflection

- **What I learned:** I learned how to build MCP resources and reusable prompts, manage pagination, and implement change notifications.
- **What was difficult and how I resolved it:** I faced issues connecting to MCP Inspector and resolved them by switching to the Modern protocol mode and testing the live server.
- **What I want to learn next:** I want to learn how to secure MCP servers using Better Auth and Cloudflare D1 for authentication and authorization.
