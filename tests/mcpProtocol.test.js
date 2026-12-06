import test from "node:test";
import assert from "node:assert/strict";
import { handleMcpMessage, supportedProtocolVersions, toolResult } from "../src/automation/mcpProtocol.js";
import { createAutomationSession, emptyEditorHistoryState, memoryEditorStore } from "../src/automation/session.js";
import { appOnlyTools, automationTools } from "../src/automation/tools.js";
import { editorHistoryReducer } from "../src/state/editorState.js";

function handlers(session = createAutomationSession()) {
  return {
    serverInfo: { name: "biloba", version: "test" },
    tools: [...automationTools, ...appOnlyTools],
    callTool: (name, args) => session.run(name, args),
    listResources: async () => [{ uri: "biloba://x", name: "x" }],
    readResource: async (uri) => ({ uri, text: "hello" })
  };
}

test("initialize answers with a supported protocol version and the server's capabilities", async () => {
  const reply = await handleMcpMessage({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-03-26", capabilities: {}, clientInfo: { name: "c", version: "1" } } }, handlers());
  assert.equal(reply.id, 1);
  assert.equal(reply.result.protocolVersion, "2025-03-26");
  assert.deepEqual(reply.result.capabilities, { tools: {}, resources: {} });
  const unknown = await handleMcpMessage({ jsonrpc: "2.0", id: 2, method: "initialize", params: { protocolVersion: "1999-01-01" } }, handlers());
  assert.equal(unknown.result.protocolVersion, supportedProtocolVersions[0]);
});

test("notifications get no reply; unknown methods and bad messages get errors", async () => {
  assert.equal(await handleMcpMessage({ jsonrpc: "2.0", method: "notifications/initialized" }, handlers()), null);
  assert.equal((await handleMcpMessage({ jsonrpc: "2.0", id: 3, method: "nope" }, handlers())).error.code, -32601);
  assert.equal((await handleMcpMessage({ id: 3, method: "ping" }, handlers())).error.code, -32600);
  assert.deepEqual((await handleMcpMessage({ jsonrpc: "2.0", id: 4, method: "ping" }, handlers())).result, {});
});

test("tools are listed and called; command errors come back as tool errors", async () => {
  const h = handlers();
  const list = await handleMcpMessage({ jsonrpc: "2.0", id: 1, method: "tools/list" }, h);
  assert.ok(list.result.tools.some((tool) => tool.name === "screenshot"));
  const created = await handleMcpMessage({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "new_tree", arguments: { newick: "((A,B),C);" } } }, h);
  assert.equal(created.result.isError, undefined);
  assert.match(created.result.content[0].text, /"created"/);
  const failed = await handleMcpMessage({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "collapse", arguments: { nodes: ["Q"] } } }, h);
  assert.equal(failed.result.isError, true);
  assert.match(failed.result.content[0].text, /No node "Q"/);
  const unknown = await handleMcpMessage({ jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "nope", arguments: {} } }, h);
  assert.equal(unknown.result.isError, true);
  const batch = await handleMcpMessage([
    { jsonrpc: "2.0", id: 5, method: "ping" },
    { jsonrpc: "2.0", method: "notifications/initialized" },
    { jsonrpc: "2.0", id: 6, method: "resources/read", params: { uri: "biloba://x" } }
  ], h);
  assert.deepEqual(batch.map((item) => item.id), [5, 6]);
  assert.equal(batch[1].result.contents[0].text, "hello");
});

test("a screenshot's image becomes image content", () => {
  const result = toolResult({ image: { data: "AAAA", mimeType: "image/png" }, width: 800 });
  assert.deepEqual(result.content[0], { type: "image", data: "AAAA", mimeType: "image/png" });
  assert.deepEqual(JSON.parse(result.content[1].text), { width: 800 });
});

test("a session on an outside store sees its own edits at once and records undo steps there", async () => {
  // As the app's bridge: the store applies the reducer and hands the result on (here: keeps it).
  let state = emptyEditorHistoryState();
  const forwarded = [];
  const store = {
    getState: () => state,
    dispatch: (action) => {
      const next = editorHistoryReducer(state, action);
      if (next === state) return;
      state = next;
      forwarded.push({ type: "replace", state: next });
    }
  };
  const session = createAutomationSession({ store });
  await session.run("new_tree", { newick: "((A,B),(C,D));", name: "t" });
  const result = await session.run("collapse", { nodes: ["A|B"] });
  assert.equal(result.changed, true);
  assert.equal(state.present.collapsedNodes.length, 1);
  // The "replace" action makes the app's reducer take the state as it is.
  assert.equal(editorHistoryReducer(emptyEditorHistoryState(), forwarded.at(-1)), state);
  await session.run("undo");
  assert.equal(state.present.collapsedNodes.length, 0);
  assert.ok(session.isEdit("collapse") && !session.isEdit("get_tree"));
  assert.equal(memoryEditorStore().getState().present.treeTabs.length, 0);
});
