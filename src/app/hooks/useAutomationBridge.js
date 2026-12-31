import { useEffect, useMemo, useRef, useState } from "react";
import { listAppResources, readAppResource } from "../../automation/appResources.js";
import { handleMcpMessage } from "../../automation/mcpProtocol.js";
import { imageCommands } from "../../automation/imageCommands.js";
import { createAutomationSession } from "../../automation/session.js";
import { fail } from "../../automation/targets.js";
import { automationTools, imageTools } from "../../automation/tools.js";
import { exportImageData } from "../../render/imageExport.js";
import { editorHistoryReducer } from "../../state/editorState.js";
import { runTreeTask } from "../../workers/treeTaskClient.js";

// The AI connection (Preferences → AI connection): the live MCP endpoint of the desktop app
// (src-tauri/src/mcp.rs) hands each JSON-RPC message to this hook, which runs it with the same
// automation commands as the standalone server (src/automation/) on the app's own editor state.
// Edits show at once and are undone with Ctrl+Z like the user's own.
// Opened with ?render (by the standalone server, mcp/renderer.js, in a headless browser), the page
// instead offers window.bilobaRender.image(state, options): it draws the given editor state and
// returns it as an image, so the standalone server's screenshots and exports are drawn by the app's own code.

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

const renderMode = typeof window !== "undefined" && new URLSearchParams(window.location.search).has("render");

// Two frames and a moment, so the drawing shows the latest edit before it is exported.
function afterRender() {
  return new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 60))));
}

// The SVG of the drawing once it shows the latest state (the scene is built after React commits).
async function drawnSvg(svgRef) {
  await afterRender();
  for (let tries = 0; !svgRef.current?.exportSvg && tries < 50; tries += 1) await afterRender();
  return svgRef.current?.exportSvg?.() || fail("The drawing is not ready; try again.");
}

export function useAutomationBridge({ appVersion, dispatchEditor, editorState, setStatus, svgRef, t }) {
  const api = typeof window !== "undefined" ? window.biloba : null;
  const available = Boolean(api?.mcp);
  const [settings, setSettings] = useState(readSettings);
  const [server, setServer] = useState({ running: false, port: null, error: "", freePort: null });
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
    return createAutomationSession({
      store,
      host: {
        readText: async (path) => {
          const [file] = await window.biloba.readFiles([path]);
          if (!file) fail(`Could not read ${path}.`);
          return file.content;
        },
        readCurrentText: (path) => window.biloba.readCurrentText(path),
        writeText: (path, content) => window.biloba.writeTextFile(path, content)
      },
      context: {
        runTreeTask: (task, args) => runTreeTask(task, args).promise
      },
      extraCommands: imageCommands({
        renderImage: async (present, { format, width }) => exportImageData(await drawnSvg(helpersRef.current.svgRef), format, { width }),
        writeImage: (path, image) => window.biloba.writeImageFile(path, image)
      })
    });
  }, [dispatchEditor]);

  const tools = useMemo(() => [...automationTools, ...imageTools], []);

  // Render mode (see the top): draw a state handed over by the standalone server.
  useEffect(() => {
    if (!renderMode) return undefined;
    // The canvas fills the browser window, whose size the renderer chooses (styles.css).
    document.documentElement.classList.add("render-mode");
    let svg = null;
    window.bilobaRender = {
      // present: null exports the drawing of the call before in another format.
      async image(present, { format = "png", width = null } = {}) {
        if (present) {
          dispatchEditor({ type: "replace", state: { present, histories: {} } });
          svg = await drawnSvg(helpersRef.current.svgRef);
        }
        return exportImageData(svg, format, { width });
      }
    };
    return () => {
      delete window.bilobaRender;
    };
  }, [dispatchEditor]);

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
        if (!stale) setServer({ running: status.running, port: status.port ?? null, error: "", freePort: null });
      })
      .catch(async (error) => {
        // When the port is taken, find a free one the dialog can offer instead.
        let freePort = null;
        if (settings.enabled) {
          try {
            freePort = (await api.mcp.freePort(settings.port)) ?? null;
          } catch {}
        }
        if (!stale) setServer({ running: false, port: null, error: String(error?.message || error), freePort });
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
