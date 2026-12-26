import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { SELF, env } from "cloudflare:test";
import { clearKV } from "../src/index";

// Helper to make MCP tool calls
async function callTool(method: string, params: any) {
	const args = params.arguments || params;
	const response = await SELF.fetch(
		"https://example.com/mcp",
		{
			method: "POST",
			headers: {
				"Content-Type": "application/json",
				"Accept": "application/json, text/event-stream",
				"MCP-Protocol-Version": "2026-07-28",
				"Mcp-Method": "tools/call",
				"Mcp-Name": method,
			},
			body: JSON.stringify({
				jsonrpc: "2.0",
				id: 1,
				method: "tools/call",
				params: {
					name: method,
					arguments: args,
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

	if (response.status !== 200) {
		const body = await response.text();
		throw new Error(`HTTP ${response.status}: ${body}`);
	}

	const text = await response.text();
	const data = text.includes("data:")
		? text.split("\n").find((line) => line.startsWith("data:"))?.slice(5).trim()
		: text;

	const result = JSON.parse(data!);
	return result.result;
}

// Helper to call an arbitrary MCP method (e.g. tools/list)
async function callMethod(method: string, params: any = {}) {
	const response = await SELF.fetch(
		"https://example.com/mcp",
		{
			method: "POST",
			headers: {
				"Content-Type": "application/json",
				"Accept": "application/json, text/event-stream",
				"MCP-Protocol-Version": "2026-07-28",
				"Mcp-Method": method,
			},
			body: JSON.stringify({
				jsonrpc: "2.0",
				id: 2,
				method,
				params: {
					...params,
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

	if (response.status !== 200) {
		const body = await response.text();
		throw new Error(`HTTP ${response.status}: ${body}`);
	}

	const text = await response.text();
	const data = text.includes("data:")
		? text.split("\n").find((line) => line.startsWith("data:"))?.slice(5).trim()
		: text;

	return JSON.parse(data!).result;
}

describe("Notes CRUD operations", () => {
	let createdNoteId: string | null = null;

	beforeEach(async () => {
		// Clean up any existing notes before each test
		// We'll just track what we create
		createdNoteId = null;
	});

	afterEach(async () => {
		// Clean up created note after test
		if (createdNoteId) {
			try {
				await callTool("delete_note", { noteId: createdNoteId });
			} catch {
				// Ignore cleanup errors
			}
		}
	});

	it("can create a note with title and content", async () => {
		const result = await callTool("create_note", {
			name: "create_note",
			arguments: {
				title: "My First Note",
				content: "This is the content of my first note.",
			},
		});

		expect(result).toBeDefined();
		expect(result.content).toBeDefined();
		expect(result.content[0].type).toBe("text");
		expect(result.content[0].text).toContain("My First Note");
		expect(result.structuredContent).toBeDefined();
			expect(result.structuredContent.note).toBeDefined();
		expect(result.structuredContent.note.id).toBeDefined();
		expect(result.structuredContent.note.title).toBe("My First Note");
		expect(result.structuredContent.note.content).toBe("This is the content of my first note.");
		expect(result.structuredContent.note.createdAt).toBeDefined();

		createdNoteId = result.structuredContent.note.id;
	});

	it("can retrieve a created note by ID", async () => {
		// First create a note
		const createResult = await callTool("create_note", {
			name: "create_note",
			arguments: {
				title: "Retrievable Note",
				content: "Content to be retrieved later.",
			},
		});

		expect(createResult.structuredContent).toBeDefined();
		expect(createResult.structuredContent.note).toBeDefined();
		const noteId = createResult.structuredContent.note.id!;

		// Now retrieve it
		const result = await callTool("get_note", {
			name: "get_note",
			arguments: { noteId },
		});

		expect(result).toBeDefined();
		expect(result.structuredContent).toBeDefined();
			expect(result.structuredContent.note).toBeDefined();
		expect(result.structuredContent.note.id).toBe(noteId);
		expect(result.structuredContent.note.title).toBe("Retrievable Note");
		expect(result.structuredContent.note.content).toBe("Content to be retrieved later.");
	});

	it("can list notes after creation", async () => {
		// Create a note first
		await callTool("create_note", {
			name: "create_note",
			arguments: {
				title: "Listable Note",
				content: "Content for listing.",
			},
		});

		// List notes
		const result = await callTool("list_notes", {
			name: "list_notes",
			arguments: {
				cursor: undefined,
				limit: 50,
			},
		});

		expect(result).toBeDefined();
		expect(result.structuredContent).toBeDefined();
		expect(result.structuredContent.notes).toBeDefined();
		expect(Array.isArray(result.structuredContent.notes)).toBe(true);
		expect(result.structuredContent.notes.length).toBeGreaterThan(0);
		expect(result.structuredContent.nextCursor).toBeDefined();

		// Check the note we created is in the list
		const foundNote = result.structuredContent.notes.find(
			(n: any) => n.title === "Listable Note"
		);
		expect(foundNote).toBeDefined();
		expect(foundNote?.title).toBe("Listable Note");
	});

	it("can delete a note", async () => {
		// Create a note
		const createResult = await callTool("create_note", {
			name: "create_note",
			arguments: {
				title: "To Be Deleted",
				content: "This note will be deleted.",
			},
		});

		expect(createResult.structuredContent).toBeDefined();
		expect(createResult.structuredContent.note).toBeDefined();
		const noteId = createResult.structuredContent.note.id!;

		// Delete the note
		const deleteResult = await callTool("delete_note", {
			name: "delete_note",
			arguments: { noteId },
		});

		expect(deleteResult).toBeDefined();
		expect(deleteResult.content).toBeDefined();

		// Try to retrieve the deleted note - should fail
		const getResult = await callTool("get_note", {
			name: "get_note",
			arguments: { noteId },
		});

		expect(getResult.content[0].text).toContain("not found");
	});

	it("rejects whitespace-only title", async () => {
		const result = await callTool("create_note", {
			name: "create_note",
			arguments: {
				title: "   ",
				content: "Some content",
			},
		});

		expect(result.content[0].text).toContain("whitespace-only");
		expect(result.isError).toBe(true);
	});

	it("rejects whitespace-only content", async () => {
		const result = await callTool("create_note", {
			name: "create_note",
			arguments: {
				title: "A title",
				content: "   ",
			},
		});

		expect(result.content[0].text).toContain("whitespace-only");
		expect(result.isError).toBe(true);
	});

	it("limits content to 2000 characters", async () => {
		const longContent = "A".repeat(2001);
		const result = await callTool("create_note", {
			name: "create_note",
			arguments: {
				title: "Long Content Test",
				content: longContent,
			},
		});

		// Should either reject or truncate - depending on Zod validation
		// Zod max(2000) should reject content over 2000 chars
		expect(result.isError).toBe(true);
	});

	it("can list notes with pagination cursor", async () => {
		// Clear KV before this test to ensure isolation
		await clearKV(env.NOTES);

		// Create multiple notes
		for (let i = 0; i < 5; i++) {
			await callTool("create_note", {
				name: "create_note",
				arguments: {
					title: `Note ${i + 1}`,
					content: `Content for note ${i + 1}.`,
				},
			});
		}

		// List with limit of 3
		const result1 = await callTool("list_notes", {
			name: "list_notes",
			arguments: {
				cursor: undefined,
				limit: 3,
			},
		});

		expect(result1.structuredContent.notes.length).toBe(3);
		expect(result1.structuredContent.nextCursor).toBeDefined();

		// List next page
		const result2 = await callTool("list_notes", {
			name: "list_notes",
			arguments: {
				cursor: result1.structuredContent.nextCursor,
				limit: 3,
			},
		});

		expect(result2.structuredContent.notes.length).toBe(2); // remaining 2 notes
		expect(result2.structuredContent.nextCursor).toBeNull(); // no more pages
	});

	it("returns structured content alongside human-readable text", async () => {
		const result = await callTool("create_note", {
			name: "create_note",
			arguments: {
				title: "Structured Note",
				content: "This note has structured data.",
			},
		});

		expect(result.content).toBeDefined();
		expect(Array.isArray(result.content)).toBe(true);
		expect(result.content[0].type).toBe("text");
		expect(result.structuredContent).toBeDefined();
			expect(result.structuredContent.note).toBeDefined();
		expect(result.structuredContent.note.id).toBeDefined();
		expect(result.structuredContent.note.title).toBe("Structured Note");
	});

	it("handles concurrent note creation without conflicts", async () => {
		await clearKV(env.NOTES);
		const names = Array.from({ length: 10 }, (_, i) => `Concurrent${i + 1}`);

		const responses = await Promise.all(
			names.map(async (name) => {
				const result = await callTool("create_note", {
					name: "create_note",
					arguments: {
						title: name,
						content: `Content for ${name}.`,
					},
				});

				expect(result).toBeDefined();
				expect(result.structuredContent).toBeDefined();
				expect(result.structuredContent.note).toBeDefined();
				expect(result.structuredContent.note.id).toBeDefined();
				expect(result.structuredContent.note.title).toBe(name);
				expect(result.structuredContent.note.content).toBe(`Content for ${name}.`);

				return {
					name: result.structuredContent.note.title,
					id: result.structuredContent.note.id,
					content: result.structuredContent.note.content,
				};
			})
		);

		expect(responses).toHaveLength(10);
		// Each should have a unique note
		const ids = responses.map((r) => r.id).filter(Boolean);
		const uniqueIds = new Set(ids);
		expect(uniqueIds.size).toBe(10); // All 10 must be unique UUIDs

		// Verify each note exists in storage with correct content
		for (const r of responses) {
			const getResult = await callTool("get_note", {
				name: "get_note",
				arguments: { noteId: r.id },
			});
			expect(getResult.structuredContent.note.id).toBe(r.id);
			expect(getResult.structuredContent.note.title).toBe(r.name);
			expect(getResult.structuredContent.note.content).toBe(r.content);
		}
	});

	it("returns all expected records without duplicate IDs during pagination", async () => {
		await clearKV(env.NOTES);

		// Create 15 notes for pagination testing
		const createdIds: string[] = [];
		for (let i = 0; i < 15; i++) {
			const result = await callTool("create_note", {
				name: "create_note",
				arguments: {
					title: `Pagination Note ${i + 1}`,
					content: `Content ${i + 1}`,
				},
			});
			createdIds.push(result.structuredContent.note.id);
		}

		// Paginate through all records
		const allIds: string[] = [];
		let cursor: string | null | undefined = undefined;
		let iterations = 0;
		do {
			const result = await callTool("list_notes", {
				name: "list_notes",
				arguments: { cursor: cursor ?? undefined, limit: 5 },
			});
			for (const note of result.structuredContent.notes) {
				allIds.push(note.id);
			}
			cursor = result.structuredContent.nextCursor;
			iterations++;
		} while (cursor !== null && iterations < 10);

		// Verify no duplicates and all records found
		const uniqueIds = new Set(allIds);
		expect(allIds.length).toBe(15);
		expect(uniqueIds.size).toBe(15);
		// All created IDs should be present
		for (const id of createdIds) {
			expect(allIds).toContain(id);
		}
	});

	it("repeated deletion is idempotent", async () => {
		const result = await callTool("create_note", {
			name: "create_note",
			arguments: {
				title: "Idempotent Delete Test",
				content: "This note will be deleted twice.",
			},
		});
		const noteId = result.structuredContent.note.id;

		// First deletion
		const delete1 = await callTool("delete_note", {
			name: "delete_note",
			arguments: { noteId },
		});
		expect(delete1.structuredContent.success).toBe(true);

		// Second deletion (should be idempotent - not an error)
		const delete2 = await callTool("delete_note", {
			name: "delete_note",
			arguments: { noteId },
		});
		expect(delete2.structuredContent.success).toBe(true);
	});

	it("returns error for missing note", async () => {
		const fakeId = "00000000-0000-0000-0000-000000000000";
		const result = await callTool("get_note", {
			name: "get_note",
			arguments: { noteId: fakeId },
		});
		expect(result.isError).toBe(true);
		expect(result.content[0].text).toContain("not found");
	});

	it("handles invalid pagination limit gracefully", async () => {
		await clearKV(env.NOTES);
		await callTool("create_note", {
			name: "create_note",
			arguments: { title: "Limit Test", content: "Content" },
		});

		// Test limit=1
		const result1 = await callTool("list_notes", {
			name: "list_notes",
			arguments: { cursor: undefined, limit: 1 },
		});
		expect(result1.structuredContent.notes.length).toBeLessThanOrEqual(1);

		// Test limit=0 (invalid per schema - should return error)
		const result2 = await callTool("list_notes", {
			name: "list_notes",
			arguments: { cursor: undefined, limit: 0 },
		});
		expect(result2.isError).toBe(true);
	});
});
	describe("list_notes boundary limits", () => {
		beforeEach(async () => {
			await clearKV(env.NOTES);
		});

		it("advertises integer bounds on tools/list", async () => {
			const result = await callMethod("tools/list");
			const tool = result.tools.find((t: any) => t.name === "list_notes");
			expect(tool).toBeDefined();
			const limitSchema = tool.inputSchema.properties.limit;
			expect(limitSchema.type).toBe("integer");
			expect(limitSchema.minimum).toBe(1);
			expect(limitSchema.maximum).toBe(50);
			expect(limitSchema.default).toBe(20);
		});

		it("accepts limit=0 as invalid (boundary below min)", async () => {
			await callTool("create_note", {
				name: "create_note",
				arguments: { title: "Limit Test", content: "Content" },
			});
			const result = await callTool("list_notes", {
				name: "list_notes",
				arguments: { cursor: undefined, limit: 0 },
			});
			expect(result.isError).toBe(true);
			expect(result.content[0].text).toContain("Limit must be between 1 and 50");
		});

		it("accepts limit=1", async () => {
			await callTool("create_note", {
				name: "create_note",
				arguments: { title: "Limit Test", content: "Content" },
			});
			const result = await callTool("list_notes", {
				name: "list_notes",
				arguments: { cursor: undefined, limit: 1 },
			});
			expect(result.isError).not.toBe(true);
			expect(result.structuredContent.notes.length).toBeLessThanOrEqual(1);
		});

		it("accepts limit=20 (default value)", async () => {
			await callTool("create_note", {
				name: "create_note",
				arguments: { title: "Default Limit Test", content: "Content" },
			});
			const result = await callTool("list_notes", {
				name: "list_notes",
				arguments: { cursor: undefined, limit: 20 },
			});
			expect(result.isError).not.toBe(true);
			expect(result.structuredContent.notes.length).toBeLessThanOrEqual(20);
		});

		it("accepts limit=50 (max allowed)", async () => {
			await callTool("create_note", {
				name: "create_note",
				arguments: { title: "Max Limit Test", content: "Content" },
			});
			const result = await callTool("list_notes", {
				name: "list_notes",
				arguments: { cursor: undefined, limit: 50 },
			});
			expect(result.isError).not.toBe(true);
			expect(result.structuredContent.notes.length).toBeLessThanOrEqual(50);
		});

		it("rejects limit=51 (boundary above max)", async () => {
			await callTool("create_note", {
				name: "create_note",
				arguments: { title: "Over Limit Test", content: "Content" },
			});
			const result = await callTool("list_notes", {
				name: "list_notes",
				arguments: { cursor: undefined, limit: 51 },
			});
			expect(result.isError).toBe(true);
			expect(result.content[0].text).toContain("Limit must be between 1 and 50");
		});

		it("omitting limit defaults to 20", async () => {
			await callTool("create_note", {
				name: "create_note",
				arguments: { title: "Omitted Limit Test", content: "Content" },
			});
			const result = await callTool("list_notes", {
				name: "list_notes",
				arguments: { cursor: undefined },
			});
			expect(result.isError).not.toBe(true);
			expect(result.structuredContent.notes.length).toBeLessThanOrEqual(20);
		});
	});

	describe("list_notes text response enrichment", () => {
		beforeEach(async () => {
			await clearKV(env.NOTES);
		});

		it("includes note details in the text response", async () => {
			await callTool("create_note", {
				name: "create_note",
				arguments: {
					title: "Detail Note",
					content: "Some detail content here.",
				},
			});

			const result = await callTool("list_notes", {
				name: "list_notes",
				arguments: { cursor: undefined, limit: 10 },
			});

			expect(result.isError).not.toBe(true);
			const text = result.content[0].text;
			expect(text).toContain("Detail Note");
			expect(text).toContain("Some detail content here.");
			expect(text).toContain("created");
		});

		it("includes next page cursor in text when more pages available", async () => {
			await clearKV(env.NOTES);
			for (let i = 0; i < 4; i++) {
				await callTool("create_note", {
					name: "create_note",
					arguments: {
						title: `Cursor Note ${i + 1}`,
						content: `Content ${i + 1}`,
					},
				});
			}

			const result = await callTool("list_notes", {
				name: "list_notes",
				arguments: { cursor: undefined, limit: 2 },
			});

			const text = result.content[0].text;
			expect(text).toContain("Next page cursor:");
		});

		it("enriched text response co-exists with structuredContent", async () => {
			await callTool("create_note", {
				name: "create_note",
				arguments: {
					title: "Structured Detail",
					content: "Structured content here.",
				},
			});

			const result = await callTool("list_notes", {
				name: "list_notes",
				arguments: { cursor: undefined, limit: 10 },
			});

			expect(result.structuredContent).toBeDefined();
			expect(Array.isArray(result.structuredContent.notes)).toBe(true);
			expect(result.structuredContent.notes.length).toBeGreaterThan(0);
			const text = result.content[0].text;
			expect(text).toContain("Structured Detail");
			expect(text).toContain("Structured content here.");
		});
	});
