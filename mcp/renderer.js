// Drawing for the standalone MCP server and the command line (screenshot, export_image): the app
// page itself (./pageServer.js), opened with ?render in a headless Edge or Chrome that is already
// installed, draws the session's state (useAutomationBridge, render mode). So these images are
// drawn by exactly the code the app uses. The browser is driven over the Chrome
// DevTools Protocol with Node's own WebSocket; it starts on the first image and stops after a
// few idle minutes.
//
// Which browser: BILOBA_BROWSER (a path to a Chromium-based browser) or the first of Edge,
// Chrome, Chromium found in the usual places. BILOBA_NO_SANDBOX=1 starts it without its own
// sandbox, which some containers do not allow; it opens nothing but the app page.

import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { servePage } from "./pageServer.js";

// The canvas the tree is fitted to; legends and notes have pixel positions on it. About as large as
// in a maximized window, so that they lie beside the tree as in the app.
export const defaultCanvas = { width: 1400, height: 1000 };
const idleMs = 5 * 60 * 1000;
const startTimeoutMs = 120 * 1000;

export class RendererError extends Error {}

/** Candidate browser executables, most likely first. */
export function browserCandidates(env = process.env, platform = process.platform) {
  const list = [];
  const join = platform === "win32" ? path.win32.join : path.posix.join;
  if (env.BILOBA_BROWSER) list.push(env.BILOBA_BROWSER);
  if (platform === "win32") {
    // MCP clients may start the server with few environment variables (no ProgramFiles(x86)).
    const programFiles = env.PROGRAMFILES || env.ProgramFiles || "C:\\Program Files";
    const programFilesX86 = env["PROGRAMFILES(X86)"] || env["ProgramFiles(x86)"] || `${programFiles.replace(/ \(x86\)$/i, "")} (x86)`;
    const roots = [...new Set([programFilesX86, programFiles, env.LOCALAPPDATA].filter(Boolean))];
    for (const root of roots) {
      list.push(join(root, "Microsoft", "Edge", "Application", "msedge.exe"));
      list.push(join(root, "Google", "Chrome", "Application", "chrome.exe"));
      list.push(join(root, "Chromium", "Application", "chrome.exe"));
    }
  } else if (platform === "darwin") {
    list.push(
      "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
      "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
      "/Applications/Chromium.app/Contents/MacOS/Chromium"
    );
  } else {
    for (const dir of ["/usr/bin", "/usr/local/bin", "/snap/bin"]) {
      for (const name of ["google-chrome", "google-chrome-stable", "chromium", "chromium-browser", "microsoft-edge", "microsoft-edge-stable"]) {
        list.push(join(dir, name));
      }
    }
  }
  return list;
}

function findBrowser() {
  const found = browserCandidates().find((candidate) => existsSync(candidate));
  if (!found) {
    throw new RendererError("Drawing images needs Microsoft Edge, Google Chrome or Chromium on this computer (or BILOBA_BROWSER set to one).");
  }
  return found;
}

function withTimeout(promise, ms, message) {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new RendererError(message)), ms);
    })
  ]).finally(() => clearTimeout(timer));
}

// Starts the browser with DevTools on a pipe (its fds 3 and 4) rather than a port: nothing else
// can connect, and the browser quits by itself when the pipe closes, however this process ends.
function launchBrowser(executable, userDataDir, canvas) {
  const child = spawn(executable, [
    "--headless=new",
    "--remote-debugging-pipe",
    `--user-data-dir=${userDataDir}`,
    "--no-first-run",
    "--no-default-browser-check",
    "--disable-extensions",
    "--disable-background-networking",
    "--disable-sync",
    "--hide-scrollbars",
    "--mute-audio",
    "--lang=en-US",
    ...(process.env.BILOBA_NO_SANDBOX === "1" ? ["--no-sandbox"] : []),
    `--window-size=${canvas.width},${canvas.height}`,
    "about:blank"
  ], { stdio: ["ignore", "ignore", "pipe", "pipe", "pipe"], windowsHide: true });
  let output = "";
  child.stderr.setEncoding("utf8");
  child.stderr.on("data", (text) => {
    output = (output + text).slice(-2000);
  });
  const failed = new Promise((_, reject) => {
    child.on("error", (error) => reject(new RendererError(`Could not start ${executable}: ${error.message}`)));
    child.on("exit", (code) => reject(new RendererError(`The browser (${executable}) stopped (exit code ${code}). ${output.slice(-400)}`)));
  });
  failed.catch(() => {});
  return { child, failed };
}

// A minimal Chrome DevTools Protocol client on the browser's pipe: JSON messages ended by a NUL
// byte, with flattened sessions.
function connectDevTools(child, log) {
  const writer = /** @type {import("node:stream").Writable} */ (child.stdio[3]);
  const reader = /** @type {import("node:stream").Readable} */ (child.stdio[4]);
  let nextId = 0;
  const pending = new Map();
  let chunks = [];

  function handle(message) {
    if (message.id !== undefined) {
      const waiting = pending.get(message.id);
      if (!waiting) return;
      pending.delete(message.id);
      if (message.error) waiting.reject(new RendererError(`${waiting.method}: ${message.error.message}`));
      else waiting.resolve(message.result);
    } else if (message.method === "Runtime.exceptionThrown") {
      log(`page error: ${message.params.exceptionDetails?.exception?.description || message.params.exceptionDetails?.text}`);
    } else if (message.method === "Runtime.consoleAPICalled" && message.params.type === "error") {
      const text = message.params.args.map((arg) => arg.value ?? arg.description ?? "").join(" ");
      // React and Ant Design's development warnings (Vite serves development builds) are noise here.
      if (!/^Warning: /.test(text)) log(`page console: ${text}`);
    }
  }

  reader.on("data", (data) => {
    let start = 0;
    for (let end = data.indexOf(0); end !== -1; end = data.indexOf(0, start)) {
      chunks.push(data.subarray(start, end));
      const text = Buffer.concat(chunks).toString("utf8");
      chunks = [];
      start = end + 1;
      try {
        handle(JSON.parse(text));
      } catch (error) {
        log(`bad DevTools message: ${error.message}`);
      }
    }
    if (start < data.length) chunks.push(data.subarray(start));
  });
  const closed = () => {
    for (const waiting of pending.values()) waiting.reject(new RendererError("The browser closed."));
    pending.clear();
  };
  reader.on("close", closed);
  writer.on("error", closed);

  return {
    send(method, params = {}, sessionId = undefined) {
      return new Promise((resolve, reject) => {
        nextId += 1;
        pending.set(nextId, { method, resolve, reject });
        writer.write(`${JSON.stringify({ id: nextId, method, params, ...(sessionId ? { sessionId } : {}) })}\0`);
      });
    },
    close: () => writer.end()
  };
}

// Profiles left by servers that were killed (their browser has quit since), after a day.
async function removeStaleProfiles() {
  const dir = os.tmpdir();
  const names = (await fs.readdir(dir).catch(() => [])).filter((name) => name.startsWith("biloba-render-"));
  for (const name of names) {
    const full = path.join(dir, name);
    const info = await fs.stat(full).catch(() => null);
    if (info && Date.now() - info.mtimeMs > 24 * 60 * 60 * 1000) await fs.rm(full, { recursive: true, force: true }).catch(() => {});
  }
}

/**
 * @param {{ root: string, canvas?: { width: number, height: number }, log?: (text: string) => void }} options
 *   root: the Biloba folder (./pageServer.js serves the page from it). canvas: its size in pixels.
 *   log: diagnostics (stderr; never stdout, which carries MCP).
 */
export function createRenderer({ root, canvas = defaultCanvas, log = (text) => console.error(`[biloba render] ${text}`) }) {
  let running = null;
  let idleTimer = null;
  let queue = Promise.resolve();
  let activeChild = null;
  // The state the page shows, as JSON: another format of the same drawing needs no new drawing.
  let drawn = null;

  async function start() {
    const executable = findBrowser();
    const page = await servePage(root);
    if (!page) throw new RendererError("Drawing images needs Biloba's page: run npm install, or npm run build, in the Biloba folder.");
    const parts = { page, child: null, devtools: null, userDataDir: null };
    try {
      await removeStaleProfiles();
      parts.userDataDir = await fs.mkdtemp(path.join(os.tmpdir(), "biloba-render-"));
      const launched = launchBrowser(executable, parts.userDataDir, canvas);
      parts.child = launched.child;
      activeChild = launched.child;
      parts.devtools = connectDevTools(launched.child, log);
      await withTimeout(Promise.race([parts.devtools.send("Browser.getVersion"), launched.failed]), 30000, `The browser (${executable}) did not start.`);
      const { targetId } = await parts.devtools.send("Target.createTarget", { url: "about:blank" });
      const { sessionId } = await parts.devtools.send("Target.attachToTarget", { targetId, flatten: true });
      const send = (method, params) => parts.devtools.send(method, params, sessionId);
      await send("Runtime.enable");
      await send("Page.enable");
      await send("Emulation.setDeviceMetricsOverride", { width: canvas.width, height: canvas.height, deviceScaleFactor: 1, mobile: false });
      // Keep drawing at full speed although nobody looks at the page.
      await send("Emulation.setFocusEmulationEnabled", { enabled: true }).catch(() => {});
      await send("Page.navigate", { url: `${page.url}?render` });
      const evaluate = async (expression) => {
        const reply = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
        if (reply.exceptionDetails) {
          const details = reply.exceptionDetails;
          throw new RendererError(details.exception?.description?.split("\n")[0] || details.text || "The page failed.");
        }
        return reply.result.value;
      };
      // The first load lets Vite prepare the app's modules, which can take a while.
      const deadline = Date.now() + startTimeoutMs;
      while (!(await evaluate("Boolean(window.bilobaRender)").catch(() => false))) {
        if (Date.now() > deadline) throw new RendererError("The Biloba page did not load in the headless browser.");
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
      log(`drawing with ${path.basename(executable)}`);
      return { ...parts, evaluate };
    } catch (error) {
      await stop(parts);
      throw error;
    }
  }

  async function stop(parts) {
    try { parts.devtools?.close(); } catch {}
    if (parts.child && parts.child.exitCode === null) {
      const exited = new Promise((resolve) => parts.child.once("exit", resolve));
      parts.child.kill();
      await withTimeout(exited, 5000, "").catch(() => {});
    }
    await parts.page?.close().catch(() => {});
    if (parts.userDataDir) await fs.rm(parts.userDataDir, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
  }

  async function close() {
    clearTimeout(idleTimer);
    const current = running;
    running = null;
    if (current) await stop(await current.catch(() => ({})));
  }

  function keepAlive() {
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => {
      queue = queue.then(close);
    }, idleMs);
    idleTimer.unref?.();
  }

  /**
   * Draws the active tree of an editor state (an EditorSnapshot) as an image.
   * @param {any} present
   * @param {{ format: string, width?: number | null }} options
   * @returns {Promise<{ format: string, encoding: "utf8" | "base64", data: string }>}
   */
  function image(present, options) {
    const job = queue.then(async () => {
      if (!running) {
        drawn = null;
        running = start();
        running.catch(() => {
          running = null;
        });
      }
      const page = await running;
      try {
        const state = JSON.stringify(present);
        const known = state === drawn;
        drawn = null;
        const result = await page.evaluate(`window.bilobaRender.image(${known ? null : state}, ${JSON.stringify(options)})`);
        drawn = state;
        return result;
      } finally {
        keepAlive();
      }
    });
    queue = job.catch(() => {});
    return job;
  }

  /** Stops the browser at once (when the server exits). */
  function kill() {
    clearTimeout(idleTimer);
    if (activeChild && activeChild.exitCode === null) activeChild.kill();
  }

  return { image, close, kill };
}
