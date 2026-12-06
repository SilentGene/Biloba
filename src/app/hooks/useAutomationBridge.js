import { useEffect, useMemo, useRef, useState } from "react";
import { listAppResources, readAppResource } from "../../automation/appResources.js";
import { handleMcpMessage } from "../../automation/mcpProtocol.js";
import { createAutomationSession } from "../../automation/session.js";
import { fail, requireActiveTab } from "../../automation/targets.js";
import { appOnlyTools, automationTools } from "../../automation/tools.js";
import { rasterizeSvg } from "../../render/raster.js";
import { editorHistoryReducer } from "../../state/editorState.js";
import { runTreeTask } from "../../workers/treeTaskClient.js";

// The AI connection (Preferences → AI connection): the live MCP endpoint of the desktop app
// (src-tauri/src/mcp.rs) hands each JSON-RPC message to this hook, which runs it with the same
// automation commands as the offline server (src/automation/) on the app's own editor state.
// Edits show at once and are undone with Ctrl+Z like the user's own.

const storageKey = "biloba.mcp";
export const defaultMcpPort = 52718;

function newToken() {
  return `${crypto.randomUUID()}${crypto.randomUUID()}`.replace(/-/g, "");
}

function readSettings() {
  let stored = {};
  try {
    stored = JSON.parse(window.localStorage?.getItem(storageKey) || "{}") || {};
  } catch {}
  return {
    enabled: stored.enabled === true,
    port: Number.isInteger(stored.port) && stored.port > 0 && stored.port < 65536 ? stored.port : defaultMcpPort,
    token: typeof stored.token === "string" && stored.token.length >= 32 ? stored.token : newToken()
  };
}

function writeSettings(settings) {
  try {
    window.localStorage?.setItem(storageKey, JSON.stringify(settings));
  } catch {}
}

// Two frames and a moment, so the drawing shows the latest edit before it is exported.
function afterRender() {
  return new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 60))));
}

export function useAutomationBridge({ appVersion, dispatchEditor, editorState, setStatus, svgRef, t }) {
  const api = typeof window !== "undefined" ? window.biloba : null;
  const available = Boolean(api?.mcp);
  const [settings, setSettings] = useState(readSettings);
  const [server, setServer] = useState({ running: false, port: null, error: "" });
  const [mcpDialogOpen, setMcpDialogOpen] = useState(false);

  // The editor state as the commands see it: updated at once by their own edits.
  const stateRef = useRef(editorState);
  stateRef.current = editorState;
  const helpersRef = useRef({ setStatus, svgRef, t });
  helpersRef.current = { setStatus, svgRef, t };

  const session = useMemo(() => {
    const store = {
      getState: () => stateRef.current,
      dispatch: (action) => {
        const next = editorHistoryReducer(stateRef.current, action);
        if (next === stateRef.current) return;
        stateRef.current = next;
        dispatchEditor({ type: "replace", state: next });
      }
    };
    async function exportedSvg() {
      await afterRender();
      return helpersRef.current.svgRef.current?.exportSvg?.() || fail("The drawing is not ready; try again.");
    }
    return createAutomationSession({
      store,
      host: {
        readText: async (path) => {
          const [file] = await window.biloba.readFiles([path]);
          if (!file) fail(`Could not read ${path}.`);
          return file.content;
        },
        writeText: (path, content) => window.biloba.writeTextFile(path, content)
      },
      context: {
        runTreeTask: (task, args) => runTreeTask(task, args).promise
      },
      extraCommands: {
        screenshot: {
          kind: "read",
          run: async (present, args) => {
            requireActiveTab(present);
            const width = Math.max(200, Math.min(4000, Math.round(Number(args.width) || 1200)));
            const dataUrl = await rasterizeSvg(await exportedSvg(), "png", { width });
            return { result: { image: { data: dataUrl.split(",")[1], mimeType: "image/png" }, width } };
          }
        },
        export_image: {
          kind: "file",
          run: async (present, args) => {
            requireActiveTab(present);
            const path = String(args.path || "") || fail("path is required.");
            const extension = path.split(".").pop().toLowerCase();
            const format = args.format || (extension === "jpeg" ? "jpg" : extension);
            if (!["svg", "png", "jpg", "pdf"].includes(format)) fail("format must be svg, png, jpg or pdf.");
            const svg = await exportedSvg();
            const content = format === "png" || format === "jpg" ? await rasterizeSvg(svg, format) : svg;
            const saved = await window.biloba.writeExportFile(path, format, content);
            return { result: { exported: saved, format } };
          }
        }
      }
    });
  }, [dispatchEditor]);

  const tools = useMemo(() => [...automationTools, ...appOnlyTools], []);

  // Messages are handled one at a time, in the order they came.
  const queueRef = useRef(Promise.resolve());
  useEffect(() => {
    if (!available) return undefined;
    const handlers = {
      serverInfo: { name: "biloba", version: appVersion || "0" },
      tools,
      callTool: async (name, args) => {
        const result = await session.run(name, args);
        if (session.isEdit(name)) helpersRef.current.setStatus(helpersRef.current.t("AI connection: {tool}", { tool: name }));
        return result;
      },
      listResources: listAppResources,
      readResource: readAppResource
    };
    let unlisten = null;
    let cancelled = false;
    api.mcp.onRequest(({ id, body }) => {
      queueRef.current = queueRef.current.then(async () => {
        let reply;
        try {
          reply = await handleMcpMessage(JSON.parse(body), handlers);
        } catch (error) {
          reply = { jsonrpc: "2.0", id: null, error: { code: -32700, message: `Parse error: ${error.message}` } };
        }
        await api.mcp.respond(id, reply ? JSON.stringify(reply) : "");
      }).catch((error) => console.error("AI connection", error));
    }).then((stop) => {
      if (cancelled) stop();
      else unlisten = stop;
    });
    return () => {
      cancelled = true;
      unlisten?.();
    };
  }, [api, appVersion, available, session, tools]);

  // Start or stop the endpoint to match the settings.
  useEffect(() => {
    if (!available) return;
    let stale = false;
    const request = settings.enabled ? api.mcp.start(settings.port, settings.token) : api.mcp.stop();
    request
      .then((status) => {
        if (!stale) setServer({ running: status.running, port: status.port ?? null, error: "" });
      })
      .catch((error) => {
        if (!stale) setServer({ running: false, port: null, error: String(error?.message || error) });
      });
    return () => {
      stale = true;
    };
  }, [api, available, settings.enabled, settings.port, settings.token]);

  function updateSettings(patch) {
    setSettings((current) => {
      const next = { ...current, ...patch };
      writeSettings(next);
      return next;
    });
  }

  return {
    mcp: { available, ...settings, ...server, url: `http://127.0.0.1:${server.port || settings.port}/mcp` },
    mcpDialogOpen,
    renewMcpToken: () => updateSettings({ token: newToken() }),
    setMcpDialogOpen,
    setMcpEnabled: (enabled) => updateSettings({ enabled }),
    setMcpPort: (port) => updateSettings({ port })
  };
}
