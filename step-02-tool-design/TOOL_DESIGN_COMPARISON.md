# Tool Design Comparison: `do_stuff` (bad) vs `create_note` (good)

This step asks you to compare a badly designed tool with a well-designed one. The bad version lives in `src/bad-tool-example.ts` and is **not registered** — it exists only to show what the model sees when a tool is designed carelessly. It is a stub, not a working tool: it accepts data but does not store it, creates no duplicates and deletes nothing, and its only failure path is throwing when its single optional field is missing or empty. The good version is the `create_note` tool registered in `src/index.ts`.

Read them side by side. The difference is not taste. It is a set of decisions that change what the model can do.

---

## 1. Naming

| | Bad: `do_stuff` | Good: `create_note` |
| --- | --- | --- |
| Says what it does | No. "stuff" covers every action imaginable. | Yes. It creates a note. |
| Findable by search | No. A client that loads tools on demand searches names for the user's words. "stuff" matches nothing. | Yes. A user saying "add a note", "log a note", "write a note" or "create a record" will match `create_note` on the words `note` and `create`. |
| Guessable from the name alone | Not reliably. The model would have to call it and get back only "Done." to learn anything, then try something else. | Yes. The model can pick it before it calls anything, and knows the shape roughly. |

The name is a search key as much as an identifier. Some clients — claude.ai among them — load a connector's tools on demand and show the model only the matches for the user's words. A name that does not contain the user's words may never be shown, so the model never gets the chance to use it. In the common case a name that does not match is invisible and one that does is visible — but a client may still keep a tool it decides to keep, so this is an expected outcome, not a guarantee.

A second naming problem: the bad name does not say what it is *for*. Two tools called `do_stuff` would be indistinguishable, so a client with both would be unusable.

## 2. Description

| | Bad: `""` (empty) | Good: "Create a new sales note with title and content" |
| --- | --- | --- |
| When to use it | Nothing. The model has no rule to decide. | The tool name and description together tell the model: this is for creating a note, not listing or deleting one. |
| What it does | Nothing. | It states the effect: a new note is created. |
| Side effects | Nothing at all. The handler stores nothing, creates no duplicates and deletes nothing; it returns the fixed text "Done." The model cannot tell whether this is a read or a write, so it cannot decide whether it needs to ask the user first. | It says a note is created, so the model knows this is a write that changes data. |
| Consequences for the model | The model either guesses, calls it for unrelated things, or avoids it entirely. Unverifiable, and often wrong. | The model uses it when the request is to add content and avoids it when the request is to look at or remove notes. |

A description is a prompt. The model reads it to decide what to call and when. An empty description is the same as no instruction at all: the model falls back on the name and on whatever it guesses about the tool.

## 3. Input validation

| | Bad: `data: z.string().optional()` | Good: `title: z.string().min(1).max(100)`, `content: z.string().min(1).max(2000)` |
| --- | --- | --- |
| Required fields | Nothing is required, so the model can call with no arguments and get a confusing failure — the stub throws on missing or empty data. | Both fields are required. A call that omits one is rejected before the server does any work. |
| Type | A single loose string, no idea which field is which. | Two fields with clear names: `title` and `content`. The model knows what goes where. |
| Length | No limit. A 200,000-character string would be accepted by the schema; the stub would still return its fixed "Done." and store nothing. | 1–100 for the title and 1–2000 for the content. The limits match what the tool actually does, so the schema guards the same thing the code guards. |
| Shape | The model cannot tell whether "data" means the title, the content, both, or a JSON blob. | The model knows what each field means, so it fills in both correctly. Fewer errors, fewer retries. |
| Runtime | Zod runs the schema, so a bad call is rejected with a message the model can read. | Same, but the bounds are meaningful: an empty title or a too-long content fails with a specific message instead of storing junk. |

A loose schema is not more flexible for the user. It just moves the error from a clear, early, schema-level rejection to a late, ambiguous, server-level one. The model then has to repair the call, which costs a turn and often produces the wrong tool instead.

## 4. Structured output

| | Bad: a plain text string `"Done."` | Good: `structuredContent: { note: { id, title, content, createdAt } }` plus a short text summary |
| --- | --- | --- |
| What the caller gets | One sentence. No data. | The full note, including the new `id` and `createdAt`, in a machine-readable form. |
| Can the model act on it | No. It cannot tell the note's ID, so it cannot reference it in a follow-up such as "delete that note" or "show me that note". | Yes. The model can read the ID and use it in the next tool call. |
| Can a UI or script read it | No. Parsing free text is brittle and usually fails. | Yes. `structuredContent` is defined output the host can render or pass on without parsing prose. |
| Consistency | Free text varies: "Done.", "Done!", "Done, created note X." | Always the same shape, so downstream code can rely on it. |

The good version returns structured content **alongside** a short text summary. The text is for the model and the user; the structured part is for anything that needs the data. Returning only text forces the model to re-derive the ID from prose, which is exactly the failure mode you are trying to avoid.

## 5. Safety annotations

| | Bad: none | Good: `readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false` |
| --- | --- | --- |
| Read vs write | Unknown. The host cannot tell whether calling this changes anything, so it may prompt the user for confirmation on a read, or skip it on a write. | The tool is declared as a write that is not read-only and not destructive: it creates a new record but does not remove or overwrite an existing one. |
| Destructive | Unknown. The model and the host have no signal that a deletion-like tool exists. | `delete_note` declares `destructiveHint: true`, which is what lets the host ask for confirmation before a delete. |
| Retries | Unknown. The stub stores nothing, so a retry cannot create a duplicate here — but the host still cannot tell whether a call succeeded or did nothing. `idempotentHint: false` is the honest answer, but without the other hints the host has no full picture. | The good tools declare the semantics explicitly: `list_notes` and `get_note` are read-only and idempotent; `create_note` is a write that is not idempotent (two calls make two notes); `delete_note` is destructive and idempotent (deleting twice is the same as once). |

Annotations let the host make safe permission and confirmation choices without running the tool. Without them, the host is guessing, and a guess that treats a write as a read can skip the confirmation that protects the user. What annotations do is give the host a signal to work from — whether this call is a read, a write, a deletion, or something that can safely be retried. They do not themselves force a confirmation: the host decides what to do with the signal, and whether it asks the user, depends on the host's own policy. A tool marked destructive may still run without a prompt in a client that never asks. So the annotations make the right choice easier and more consistent; they do not guarantee it.

## 6. Error handling

| | Bad: `throw new Error("fail")` | Good: clear, recoverable text, or `isError` with a message |
| --- | --- | --- |
| What the model sees | An opaque error. It does not know what went wrong or what to do next. | A specific message: "Note title cannot be whitespace-only", "Note 'X' not found. Use create_note to create a new note." |
| Can the model recover | Usually not. It cannot tell whether the input, the server, or the network failed, so it may retry the same failing call or switch to a wrong tool. | Yes. The message tells the model the fix: provide a non-empty title, or create the note first. |
| Partial failures | A thrown exception may surface as a protocol error rather than a tool result, which some clients show as a hard failure. | A tool result with `isError: true` is a normal result the model can read and act on. |
| Logging | No context; the error string is "fail". | The server logs the real error with a tool name, which helps debugging without leaking details to the user. |

A good error is one the model can act on. "fail" has no action in it.

---

## 7. Realistic requests

These are the kinds of prompts a user would actually type. Notice that none of them names a tool.

1. **"Add a note saying the Acme follow-up is due Friday."**
   - `do_stuff`: the model has no idea what to put in `data`, and even if it does, the response gives back no ID, so it cannot later say "delete that note". It may call `do_stuff` for several different requests, but every call returns the same "Done." text and nothing is stored, so no duplicate or other real result is created to show for it.
   - `create_note`: the model sees `create_note` in the tool list with a description that matches "add a note", fills `title` and `content`, and returns the new note with its ID. The next turn can refer to "that note" using the ID.

2. **"What notes do we have about Acme?"**
   - `do_stuff`: the model may call `do_stuff` because its name is generic, get "Done.", and learn nothing. Or it may not call it at all.
   - `list_notes`: the model picks `list_notes`, gets the notes back, and can quote or filter them.

3. **"Delete the note about Acme."**
   - `do_stuff`: the model cannot tell whether this is the right tool; there is no ID in the response, no destructive signal, and the stub cannot delete anything or store it for later. It may call it and get "Done.", or ask a vague question.
   - `delete_note`: the model finds the note's ID with `list_notes` or `get_note`, then calls `delete_note`, which is marked destructive so the host can confirm with the user first.

4. **"Save this long meeting summary."** (content near the limit)
   - `do_stuff`: the single `data` field has no length limit, so the model may put the whole summary in one blob and lose the distinction between title and body.
   - `create_note`: the model splits it into a title and a content field, and the schema rejects anything over 2000 characters with a clear message, so the model can shorten it and retry.

5. **"What's the note about Q3 pricing?"** (the user already has a note ID from an earlier step)
   - `do_stuff`: no way to fetch by ID; the model may try to cram the ID into `data`, which is a string and may work or may not, with no guarantee.
   - `get_note`: the model picks `get_note` with `noteId`, and gets the exact note back, or a clear "not found" message.

In each case the good tool is called for the right reason because its name and description match the user's words, and its inputs match what the user is asking for. The bad tool is not expected to be matched or told apart from other generic tools, and it returns nothing the model can use next.

---

## 8. Why the good tool gets called correctly more often

The reasons add up:

- **The name carries the user's words.** A request about notes matches `create_note`, `list_notes`, `get_note` and `delete_note` by keyword. `do_stuff` matches nothing, so it is expected to rarely be shown or chosen at all — and when it is, the model cannot tell what it does. This is an expected benefit of a good name, not a guarantee: a client may still surface a tool it decided to keep, and a model may still choose a generic one by mistake.
- **The description answers "when".** The model does not have to infer the use case from the name. "Create a new sales note with title and content" tells it this is the write path for adding content.
- **The schema answers "how".** Required fields and limits mean the model sends a valid call the first time instead of repairing a failed one. A valid first call is cheaper than a retry plus a guess.
- **The structured output answers "what next".** The returned ID lets the model chain a follow-up ("delete that note", "show me that note") instead of starting over.
- **The annotations answer "how careful".** The host can decide whether to confirm a write, and a later delete is marked destructive, which gives the host a signal to ask for confirmation — where the host's own policy calls for it.
- **The errors answer "what to do".** A clear message lets the model correct its call instead of retrying blindly.

The bad tool has none of these, so each one is a place where the model can go wrong. Six failure points versus one well-specified tool.

---

## 9. Rules to take away

1. Name tools the way your users talk, and include the words they would use.
2. Describe when to use the tool and what it does, in one or two sentences. An empty description is no description.
3. Make every input required unless it really is optional, and set limits that match what the tool actually does.
4. Return structured content alongside a short text summary, so the caller can use the data and a human can read the summary.
5. Declare annotations: read-only, destructive, idempotent, and whether the tool reaches beyond the server.
6. Return errors the model can act on, with `isError` and a specific message, rather than throwing opaque failures.

## 10. Trying it yourself

The bad tool is not registered, so you cannot call it through the server. To see the difference, register `registerBadTool` from `src/bad-tool-example.ts` in a scratch copy of the server, connect with the MCP Inspector, and try the five requests above. Then remove the registration and confirm the live server still exposes only `list_notes`, `get_note`, `create_note` and `delete_note`.

The file is kept separate on purpose: it is an example, not part of the server. Importing the file into `src/index.ts` only makes `registerBadTool` available — the file defines the tool but does not add it. The server exposes a tool named `do_stuff` only if `registerBadTool` is actually called with the live `McpServer` and the registration happens; that call is what would add a tool with an empty description, and that is exactly the problem this step is about.
