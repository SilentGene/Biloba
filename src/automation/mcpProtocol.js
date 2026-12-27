// MCP over JSON-RPC for the app's live endpoint (src-tauri/src/mcp.rs carries the messages; the
// standalone server, mcp/server.js, uses the MCP SDK instead). Handles one message (or a batch) and
// returns the reply object, or null for notifications.

import { AutomationError } from "./targets.js";

export const supportedProtocolVersions = ["2025-06-18", "2025-03-26", "2024-11-05"];

// What an AI client is told when it connects, to the running app or to the standalone server.
const instructions = ({ intro = "", undo = "", disk, last = [] }) => [
  `Biloba views and annotates phylogenetic trees${intro}.`,
  "Call get_session first, then get_tree (format outline) to see the tree and the refs that name its nodes; screenshot shows the drawing.",
  `Every edit applies to the active file and is one undo step${undo}; run_commands makes several edits one step. ${disk}`,
  "Styles, ranges and strips are datasets (TOML tables); read biloba://docs/dataset-format before writing dataset text.",
  "Time trees (dated trees): get_session's time_tree tells whether the tree is shown as one; node ages, node bars, the time axis and grid are view settings (their meanings are in biloba://docs/project-format, where keys are written in snake_case), the geological time scale is add_geological_timescale; read biloba://docs/time-trees.",
  ...last
].join(" ");

export const serverInstructions = instructions({
  intro: "; this connection operates the running app, so the user sees every change",
  undo: " (the user can undo it with Ctrl+Z)",
  disk: "Files change on disk only through save and export_image."
});

export const standaloneInstructions = instructions({
  disk: "Nothing is written to disk until save.",
  last: ["Save as project (.toml) to keep everything; open the saved project in the Biloba app to see it."]
});

/**
 * The MCP result of a command result: its `image` (from screenshot) as image content, everything
 * else as JSON text.
 */
export function toolResult(result) {
  const { image, ...rest } = result && typeof result === "object" ? result : { value: result };
  const content = [];
  if (image?.data) content.push({ type: "image", data: image.data, mimeType: image.mimeType || "image/png" });
  content.push({ type: "text", text: JSON.stringify(rest ?? {}, null, 2) });
  return { content };
}

export function toolError(error) {
  const known = error instanceof AutomationError;
  return { isError: true, content: [{ type: "text", text: known ? error.message : `Biloba error: ${error?.message || error}` }] };
}

const rpcError = (id, code, message) => ({ jsonrpc: "2.0", id, error: { code, message } });

/**
 * @param {any} message A parsed JSON-RPC message or batch.
 * @param {{
 *   serverInfo: { name: string, version: string },
 *   tools: any[],
 *   callTool: (name: string, args: any) => Promise<any>,
 *   listResources: () => Promise<any[]>,
 *   readResource: (uri: string) => Promise<any>
 * }} handlers
 * @returns {Promise<any>} The reply (null when nothing is to be sent back).
 */
export async function handleMcpMessage(message, handlers) {
  if (Array.isArray(message)) {
    const replies = (await Promise.all(message.map((item) => handleMcpMessage(item, handlers)))).filter(Boolean);
    return replies.length ? replies : null;
  }
  if (!message || typeof message !== "object" || message.jsonrpc !== "2.0") return rpcError(null, -32600, "Invalid JSON-RPC message");
  const { id, method, params = {} } = message;
  const isRequest = id !== undefined && id !== null && typeof method === "string";
  if (!isRequest) return null;
  const reply = (result) => ({ jsonrpc: "2.0", id, result });
  try {
    switch (method) {
      case "initialize": {
        const requested = params.protocolVersion;
        return reply({
          protocolVersion: supportedProtocolVersions.includes(requested) ? requested : supportedProtocolVersions[0],
          capabilities: { tools: {}, resources: {} },
          serverInfo: handlers.serverInfo,
          instructions: serverInstructions
        });
      }
      case "ping":
        return reply({});
      case "tools/list":
        return reply({ tools: handlers.tools });
      case "tools/call": {
        if (!handlers.tools.some((tool) => tool.name === params.name)) return reply(toolError(new AutomationError(`Unknown tool "${params.name}".`)));
        try {
          return reply(toolResult(await handlers.callTool(params.name, params.arguments || {})));
        } catch (error) {
          if (!(error instanceof AutomationError)) console.error(error);
          return reply(toolError(error));
        }
      }
      case "resources/list":
        return reply({ resources: await handlers.listResources() });
      case "resources/read":
        return reply({ contents: [await handlers.readResource(params.uri)] });
      default:
        return rpcError(id, -32601, `Method not found: ${method}`);
    }
  } catch (error) {
    return rpcError(id, -32603, error?.message || String(error));
  }
}
