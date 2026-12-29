// The app page for the headless browser (./renderer.js), on a free port of this computer: from the
// sources by Vite, so it is always current, or, where Vite is not installed (the container of
// ../cli/biloba.def), the built page in dist/.

import fs from "node:fs/promises";
import http from "node:http";
import path from "node:path";

const contentTypes = {
  ".css": "text/css", ".html": "text/html", ".js": "text/javascript", ".png": "image/png", ".svg": "image/svg+xml"
};

/** @typedef {{ url: string, close: () => Promise<void> }} PageServer */

/**
 * @param {string} root The Biloba folder.
 * @returns {Promise<PageServer | null>} null: neither Vite nor a built page is there.
 */
export async function servePage(root) {
  const vite = await import("vite").catch(() => null);
  if (!vite) return serveBuiltPage(path.join(root, "dist"));
  const server = await vite.createServer({
    root,
    configFile: path.join(root, "vite.config.js"),
    logLevel: "silent",
    clearScreen: false,
    server: { host: "127.0.0.1", port: 0, strictPort: false, hmr: false, watch: null }
  });
  try {
    await server.listen();
  } catch (error) {
    await server.close();
    throw error;
  }
  return { url: pageUrl(server.httpServer), close: () => server.close() };
}

/**
 * @param {string} folder
 * @returns {Promise<PageServer | null>}
 */
export async function serveBuiltPage(folder) {
  // Only these files are served: other users of a shared computer can reach the port too.
  const names = await fs.readdir(folder, { recursive: true }).catch(() => []);
  const files = new Map(names.map((name) => [`/${name.replaceAll("\\", "/")}`, path.join(folder, name)]));
  if (!files.has("/index.html")) return null;
  files.set("/", files.get("/index.html"));
  const server = http.createServer(async (request, response) => {
    try {
      const file = files.get(request.url.split("?")[0]);
      const data = await fs.readFile(file);
      response.setHeader("Content-Type", contentTypes[path.extname(file)] || "application/octet-stream");
      response.end(data);
    } catch {
      response.statusCode = 404;
      response.end();
    }
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => resolve());
  });
  return {
    url: pageUrl(server),
    close: async () => {
      server.close();
      server.closeAllConnections();
    }
  };
}

const pageUrl = (server) => `http://127.0.0.1:${server.address().port}/`;
