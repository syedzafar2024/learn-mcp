import assert from "node:assert/strict";

const URL = "http://localhost:5173/mcp";
const VERSION = "2026-07-28";

const meta = {
    "io.modelcontextprotocol/protocolVersion": VERSION,
    "io.modelcontextprotocol/clientCapabilities": {
        experimental: {},
        sampling: {},
        elicitation: {},
        roots: {},
        extensions: {},
    },
};

async function request(method, params = {}, id = 1, signal) {
    const headers = {
        "Content-Type": "application/json",
        "Accept": "application/json, text/event-stream",
        "MCP-Protocol-Version": VERSION,
        "Mcp-Method": method,
    };

    if (method === "tools/call") {
        headers["Mcp-Name"] = params.name;
    }

    const response = await fetch(URL, {
        method: "POST",
        headers,
        signal: signal ?? AbortSignal.timeout(10000),
        body: JSON.stringify({
            jsonrpc: "2.0",
            id,
            method,
            params: { ...params, _meta: meta },
        }),
    });

    assert.equal(response.status, 200);
    return response;
}

async function rpc(method, params, id) {
    const response = await request(method, params, id);
    const message = await response.json();

    assert.ok(!message.error, JSON.stringify(message.error));
    return message.result;
}

async function tool(name, args, id) {
    return rpc("tools/call", {
        name,
        arguments: args,
    }, id);
}

const controller = new AbortController();
const timer = setTimeout(() => controller.abort(), 30000);

let reader;
let noteId;
let buffer = "";

const decoder = new TextDecoder();

async function nextMessage() {
    while (true) {
        const boundary = buffer.indexOf("\n\n");

        if (boundary >= 0) {
            const frame = buffer.slice(0, boundary);
            buffer = buffer.slice(boundary + 2);

            const data = frame.split("\n")
                .find(line => line.startsWith("data:"));

            if (data) {
                return JSON.parse(data.slice(5).trim());
            }

            continue;
        }

        const chunk = await reader.read();

        assert.ok(!chunk.done, "Subscription closed unexpectedly");

        buffer += decoder.decode(chunk.value, { stream: true });
    }
}

function verifyNotification(message) {
    assert.equal(
        message.method,
        "notifications/resources/list_changed"
    );

    assert.equal(
        message.params._meta["io.modelcontextprotocol/subscriptionId"],
        100
    );
}

try {
    const discovery = await rpc("server/discover", {}, 99);

    assert.equal(
        discovery._meta["io.modelcontextprotocol/serverInfo"].name,
        "learn-mcp-step-03"
    );

    assert.equal(discovery.capabilities.resources.listChanged, true);

    console.log("PASS: Correct Step 03 server");

    const response = await request(
        "subscriptions/listen",
        { notifications: { resourcesListChanged: true } },
        100,
        controller.signal
    );

    assert.match(
        response.headers.get("content-type") ?? "",
        /text\/event-stream/
    );

    reader = response.body.getReader();

    const ack = await nextMessage();

    assert.equal(
        ack.method,
        "notifications/subscriptions/acknowledged"
    );

    assert.equal(ack.params.notifications.resourcesListChanged, true);

    console.log("PASS: Subscription acknowledged");

    const created = await tool("create_note", {
        title: "External Notification Test",
        content: "Fictional integration test data only.",
    }, 102);

    noteId = created.structuredContent.note.id;

    verifyNotification(await nextMessage());

    console.log("PASS: Create-note notification");

    const deleted = await tool("delete_note", { noteId }, 103);

    assert.equal(deleted.structuredContent.success, true);

    noteId = undefined;

    verifyNotification(await nextMessage());

    console.log("PASS: Delete-note notification");
    console.log("SUCCESS: External notification test passed");

} finally {
    clearTimeout(timer);
    controller.abort();

    try {
        await reader?.cancel();
    } catch {
        // Stream may already be closed by the abort.
    }

    if (noteId) {
        const cleanup = await tool("delete_note", { noteId }, 104);
        assert.equal(cleanup.structuredContent.success, true);
    }
}
