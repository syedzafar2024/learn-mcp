import { createMcpHandler, McpServer, fromJsonSchema } from "@modelcontextprotocol/server";
import type { McpServerFactory, McpRequestContext } from "@modelcontextprotocol/server";
import { z } from "zod";
import { listNotesSchema, getNoteSchema, createNoteSchema, deleteNoteSchema, listNotesOutputSchema, getNoteOutputSchema, createNoteOutputSchema, deleteNoteOutputSchema, noteSchema } from "./notes-schemas";
import type { ListNotesInput, ListNotesOutput, GetNoteInput, GetNoteOutput, CreateNoteInput, CreateNoteOutput, DeleteNoteInput, DeleteNoteOutput, Note } from "./notes-schemas";
import { env } from "cloudflare:workers";

// Helper to clear all notes from KV - useful for test isolation
export async function clearKV(kv: NotesKV): Promise<void> {
    let listCursor: string | undefined;
    let hasMore = true;
    while (hasMore) {
        const result = await kv.list({ prefix: "notes:", cursor: listCursor, limit: 1000 });
        if (result.keys) {
            for (const k of result.keys) {
                await kv.delete(k.name);
            }
        }
        hasMore = !result.list_complete && !!result.cursor;
        listCursor = result.cursor;
    }
}

export type { ListNotesInput, ListNotesOutput, GetNoteInput, GetNoteOutput, CreateNoteInput, CreateNoteOutput, DeleteNoteInput, DeleteNoteOutput };

// Define the KV value type for notes
type NotesKVValue = {
    id: string;
    title: string;
    content: string;
    createdAt: string;
};

// Define the KV namespace type
interface NotesKV {
    get(key: string): Promise<string | null>;
    put(key: string, value: string): Promise<void>;
    delete(key: string): Promise<void>;
    list(options?: { prefix?: string; cursor?: string; limit?: number }): Promise<{
        keys: Array<{ name: string }>;
        list_complete: boolean;
        cursor?: string;
    }>;
}

// Create a new MCP server instance per request
// Access the NOTES binding via cloudflare:workers env (request-scoped, concurrency-safe)
const createServer: McpServerFactory = (_ctx: McpRequestContext) => {
    const server = new McpServer({ name: "learn-mcp-step-02", version: "1.0.0" });
    // env from cloudflare:workers is request-scoped — safe under concurrent requests
    const kv = env.NOTES as NotesKV;

    // Notes tool: list_notes - read-only, lists all sales notes with pagination
    server.registerTool("list_notes", {
        title: "List Notes",
        description: "List all sales notes for Stockroom with native cursor pagination",
        inputSchema: listNotesSchema,
        outputSchema: fromJsonSchema({
            type: "object",
            properties: {
                notes: {
                    type: "array",
                    items: {
                        type: "object",
                        properties: {
                            id: { type: "string", format: "uuid" },
                            title: { type: "string", minLength: 1, maxLength: 100 },
                            content: { type: "string", minLength: 1, maxLength: 2000 },
                            createdAt: { type: "string", format: "date-time" },
                        },
                        required: ["id", "title", "content", "createdAt"],
                    },
                },
                nextCursor: {
                    anyOf: [
                        { type: "string" },
                        { type: "null" },
                    ],
                },
            },
            required: ["notes", "nextCursor"],
        }),
        annotations: {
            readOnlyHint: true,
            destructiveHint: false,
            idempotentHint: true,
            openWorldHint: false,
        },
    }, async ({ cursor, limit }) => {
        try {
            // Use native KV list with prefix filtering and cursor-based pagination
            // Note: KV.list returns keys in lexicographical order
            const result = await kv.list({
                prefix: "notes:",
                limit: limit || 10,
                cursor: cursor || undefined,
            });

            const notes: Note[] = [];
            for (const key of result.keys) {
                const raw = await kv.get(key.name);
                if (raw) {
                    try {
                        const parsed = noteSchema.safeParse(JSON.parse(raw));
                        if (parsed.success) {
                            notes.push(parsed.data);
                        }
                    } catch {
                        // Skip invalid entries
                    }
                }
            }

            const nextCursor = result.list_complete ? null : (result.cursor || null);
            const hasMore = nextCursor !== null;

            let text: string;
            if (notes.length === 0) {
                text = "No sales notes found. Create your first note using the create_note tool.";
            } else {
                const lines = [
                    `Found ${notes.length} note(s)${hasMore ? ` (page of up to ${limit}; more pages available)` : ""}:`,
                    ...notes.map((n) => `- ${n.id}: "${n.title}" — ${n.content} (created ${n.createdAt})`),
                ];
                if (hasMore) {
                    lines.push(`Next page cursor: ${nextCursor}`);
                }
                text = lines.join("\n");
            }

            return {
                content: [{
                    type: "text" as const,
                    text,
                }],
                structuredContent: {
                    notes,
                    nextCursor,
                },
            };
        } catch (error) {
            console.error("list_notes failed:", error);
            return {
                content: [{
                    type: "text" as const,
                    text: "Failed to list notes. Please try again."
                }],
                isError: true,
                structuredContent: {
                    notes: [],
                    nextCursor: null,
                },
            };
        }
    });

    // Notes tool: get_note - read-only, retrieves a specific note by UUID
    server.registerTool("get_note", {
        title: "Get Note",
        description: "Retrieve a specific sales note by its ID",
        inputSchema: getNoteSchema,
        outputSchema: getNoteOutputSchema,
        annotations: {
            readOnlyHint: true,
            destructiveHint: false,
            idempotentHint: true,
            openWorldHint: false,
        },
    }, async ({ noteId }) => {
        try {
            // Read note from KV using the prefixed UUID as key
            const raw = await kv.get(`notes:${noteId}`);
            if (raw) {
                const parsed = noteSchema.safeParse(JSON.parse(raw));

                if (parsed.success) {
                    return {
                        content: [{
                            type: "text" as const,
                            text: `Note "${parsed.data.title}" (ID: ${parsed.data.id}) retrieved successfully.\nContent: ${parsed.data.content}\nCreated: ${parsed.data.createdAt}`
                        }],
                        structuredContent: {
                            note: parsed.data,
                        },
                    };
                }
            }

            return {
                content: [{
                    type: "text" as const,
                    text: `Note "${noteId}" not found. Use create_note to create a new note.`
                }],
                isError: true,
            };
        } catch {
            return {
                content: [{
                    type: "text" as const,
                    text: `Failed to retrieve note "${noteId}". Please try again.`
                }],
                isError: true,
            };
        }
    });

    // Notes tool: create_note - creates a new sales note with validation
    server.registerTool("create_note", {
        title: "Create Note",
        description: "Create a new sales note with title and content",
        inputSchema: createNoteSchema,
        outputSchema: createNoteOutputSchema,
        annotations: {
            readOnlyHint: false,
            destructiveHint: false,
            idempotentHint: false,
            openWorldHint: false,
        },
    }, async ({ title, content }) => {
        try {
            // Validate title and content
            if (!title || title.trim().length === 0) {
                return {
                    content: [{
                        type: "text" as const,
                        text: "Note title cannot be whitespace-only."
                    }],
                    isError: true,
                };
            }

            if (!content || content.trim().length === 0) {
                return {
                    content: [{
                        type: "text" as const,
                        text: "Note content cannot be whitespace-only."
                    }],
                    isError: true,
                };
            }

            // Generate a UUID for the new note
            const noteId = crypto.randomUUID();
            const noteKey = `notes:${noteId}`;

            // Prepare the note data for KV storage
            const now = new Date().toISOString();
            const noteData = {
                id: noteId,
                title,
                content,
                createdAt: now,
            };

            // Write to KV - Workers KV requires string values
            await kv.put(noteKey, JSON.stringify(noteData));

            return {
                content: [{
                    type: "text" as const,
                    text: `Note "${title}" created successfully with ID: ${noteId} (created ${now}).`
                }],
                // Include the note data in the response
                structuredContent: {
                    note: noteData,
                },
            };
        } catch (error) {
            console.error("create_note failed:", error);
            return {
                content: [{
                    type: "text" as const,
                    text: "Failed to create note. Please try again."
                }],
                isError: true,
            };
        }
    });

    // Notes tool: delete_note - deletes a sales note with destructive confirmation
    server.registerTool("delete_note", {
        title: "Delete Note",
        description: "Delete a sales note by its ID",
        inputSchema: deleteNoteSchema,
        outputSchema: deleteNoteOutputSchema,
        annotations: {
            readOnlyHint: false,
            destructiveHint: true,
            idempotentHint: true,
            openWorldHint: false,
        },
    }, async ({ noteId }) => {
        try {
            const noteKey = `notes:${noteId}`;
            // Check if note exists before deleting
            const existing = await kv.get(noteKey);

            if (existing) {
                // Delete from KV
                await kv.delete(noteKey);

                return {
                    content: [{
                        type: "text" as const,
                        text: `Note "${noteId}" deleted successfully.`
                    }],
                    structuredContent: {
                        success: true,
                        message: `Note "${noteId}" deleted successfully.`,
                    },
                };
            }

            // Note doesn't exist - still return success but with a message
            return {
                content: [{
                    type: "text" as const,
                    text: `Note "${noteId}" was not found (already deleted or never created).`
                }],
                structuredContent: {
                    success: true,
                    message: `Note "${noteId}" was not found (already deleted or never created).`,
                },
            };
        } catch {
            return {
                content: [{
                    type: "text" as const,
                    text: `Failed to delete note "${noteId}". Please try again.`
                }],
                isError: true,
            };
        }
    });

    return server;
};

// Each fetch call creates its own handler with a factory that closes over
// the request-scoped env.NOTES, avoiding any module-level mutable state.
export default {
    async fetch(request: Request, env: { NOTES: NotesKV }, ctx: ExecutionContext): Promise<Response> {
        try {
            const serverFactory: McpServerFactory = (_ctx: McpRequestContext) => {
                return createServer(_ctx);
            };
            const handler = createMcpHandler(serverFactory, { legacy: "reject" });
            return await handler.fetch(request);
        } catch {
            return new Response(
                JSON.stringify({ error: "Internal server error: KV access failed" }),
                {
                    status: 500,
                    headers: { "Content-Type": "application/json" },
                }
            );
        }
    }
};