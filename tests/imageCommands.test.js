import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { imageCommands } from "../src/automation/imageCommands.js";
import { createAutomationSession } from "../src/automation/session.js";
import { imageFormatOfPath } from "../src/render/imageExport.js";
import { editorStateEqual } from "../src/state/editorState.js";
import { browserCandidates, createRenderer } from "../mcp/renderer.js";

function fakeHost() {
  const calls = { rendered: [], written: [], checked: [] };
  return {
    calls,
    host: {
      renderImage: async (present, options) => {
        calls.rendered.push(options);
        return { format: options.format, encoding: options.format === "svg" ? "utf8" : "base64", data: "AAAA" };
      },
      writeImage: async (filePath, image) => {
        calls.written.push({ filePath, image });
        return filePath;
      },
      checkTarget: (filePath, format) => {
        calls.checked.push({ filePath, format });
        if (filePath.endsWith(".exe")) throw new Error("no .exe");
      }
    }
  };
}

test("image formats come from the path's extension", () => {
  assert.equal(imageFormatOfPath("C:\\out\\tree.PNG"), "png");
  assert.equal(imageFormatOfPath("/out/tree.jpeg"), "jpg");
  assert.equal(imageFormatOfPath("/out/tree.pdf"), "pdf");
  assert.equal(imageFormatOfPath("/out.d/tree"), null);
  assert.equal(imageFormatOfPath("/out/tree.toml"), null);
});

test("screenshot and export_image draw the active tree and write it where asked", async () => {
  const { calls, host } = fakeHost();
  const session = createAutomationSession({ extraCommands: imageCommands(host) });
  await assert.rejects(session.run("screenshot", {}), /No tree is open/);
  await session.run("new_tree", { newick: "((A,B),C);" });

  const shot = await session.run("screenshot", { width: 99999 });
  assert.deepEqual(shot, { image: { data: "AAAA", mimeType: "image/png" }, width: 4000 });
  assert.deepEqual(calls.rendered.at(-1), { format: "png", width: 4000 });

  const exported = await session.run("export_image", { path: "/out/tree.jpeg", width: 800 });
  assert.deepEqual(exported, { exported: "/out/tree.jpeg", format: "jpg", width: 800 });
  // Vector formats have no width.
  await session.run("export_image", { path: "/out/tree.pdf", width: 800 });
  assert.deepEqual(calls.rendered.at(-1), { format: "pdf", width: null });

  await assert.rejects(session.run("export_image", { path: "/out/tree" }), /Give format/);
  await assert.rejects(session.run("export_image", { path: "/out/tree.png", format: "gif" }), /format must be/);
  // A path that cannot be written fails before anything is drawn.
  const drawn = calls.rendered.length;
  await assert.rejects(session.run("export_image", { path: "/out/tree.exe", format: "png" }), /no \.exe/);
  assert.equal(calls.rendered.length, drawn);
});

test("the editor state survives the trip to the drawing page as JSON", async () => {
  const session = createAutomationSession();
  await session.run("new_tree", { newick: "((A:1,B:2)90:1,(C:1,(D:1,E:1)80:0.5)70:1);" });
  await session.run("style_nodes", { targets: ["D|E"], scope: "clade", branch: { color: "red", width: 3 } });
  await session.run("add_colored_range", { node: "A|B", color: "green", label: "AB" });
  await session.run("collapse", { nodes: ["D|E"] });
  const { present } = session;
  assert.ok(editorStateEqual(JSON.parse(JSON.stringify(present)), present));
});

test("browsers are looked for in the usual places, BILOBA_BROWSER first", () => {
  const windows = browserCandidates({ BILOBA_BROWSER: "D:\\b.exe", PROGRAMFILES: "C:\\Program Files" }, "win32");
  assert.equal(windows[0], "D:\\b.exe");
  // MCP clients may leave out ProgramFiles(x86); Edge lives there.
  assert.ok(windows.includes(path.win32.join("C:\\Program Files (x86)", "Microsoft", "Edge", "Application", "msedge.exe")));
  assert.ok(browserCandidates({}, "linux").includes("/usr/bin/google-chrome"));
  assert.ok(browserCandidates({}, "darwin").some((candidate) => candidate.includes("Google Chrome.app")));
});

// Draws with a real headless browser and Vite: slow, and needs Edge or Chrome, so only on request
// (BILOBA_RENDER_TEST=1 npm test).
const renderTest = process.env.BILOBA_RENDER_TEST === "1" && browserCandidates().some((candidate) => existsSync(candidate));
test("the standalone renderer draws a state with the app's own code", { skip: !renderTest && "set BILOBA_RENDER_TEST=1", timeout: 180000 }, async () => {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const renderer = createRenderer({ root, log: () => {} });
  const output = await fs.mkdtemp(path.join(os.tmpdir(), "biloba-render-test-"));
  try {
    const session = createAutomationSession({
      extraCommands: imageCommands({
        renderImage: renderer.image,
        writeImage: async (filePath, image) => {
          await fs.writeFile(filePath, image.encoding === "utf8" ? image.data : Buffer.from(image.data, "base64"));
          return filePath;
        }
      })
    });
    await session.run("new_tree", { newick: "((A:1,B:2):1,(C:1,D:1):1);" });
    const shot = await session.run("screenshot", { width: 400 });
    const png = Buffer.from(shot.image.data, "base64");
    assert.equal(png.subarray(1, 4).toString(), "PNG");
    assert.equal(png.readUInt32BE(16), 400);
    await session.run("export_image", { path: path.join(output, "tree.svg") });
    const svg = await fs.readFile(path.join(output, "tree.svg"), "utf8");
    assert.match(svg, /<svg[\s\S]*>A<\/text>/);
    await session.run("export_image", { path: path.join(output, "tree.pdf") });
    assert.equal((await fs.readFile(path.join(output, "tree.pdf"))).subarray(0, 5).toString(), "%PDF-");
  } finally {
    await renderer.close();
    await fs.rm(output, { recursive: true, force: true });
  }
});
