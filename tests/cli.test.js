import test from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { serveBuiltPage } from "../mcp/pageServer.js";
import { browserCandidates } from "../mcp/renderer.js";

const program = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "cli", "biloba.js");

// Runs the program in a new folder with the given files.
async function inFolder(files, run) {
  const folder = await fs.mkdtemp(path.join(os.tmpdir(), "biloba-cli-test-"));
  try {
    for (const [name, text] of Object.entries(files)) await fs.writeFile(path.join(folder, name), text);
    await run({
      folder,
      read: (name) => fs.readFile(path.join(folder, name), "utf8"),
      biloba: (...args) => new Promise((resolve) => {
        execFile(process.execPath, [program, ...args], { cwd: folder }, (error, stdout, stderr) => resolve({ code: error?.code ?? 0, stdout, stderr }));
      })
    });
  } finally {
    await fs.rm(folder, { recursive: true, force: true });
  }
}

const files = {
  "tree.nwk": "((A:1,B:2)90:1,(C:1,(D:1,E:1)80:0.5)70:1);",
  "my table.csv": "\uFEFFid,x,y\r\nA,1,2\r\nB,3,4\r\nZ,1,1\r\n",
  "aligned.fasta": ">A\nAC-T\n>B\nACGT\n",
  "steps.json": JSON.stringify([{ command: "collapse", args: { nodes: ["D|E"] } }])
};

test("render applies the edits in order and writes projects and trees without a browser", async () => {
  await inFolder(files, async ({ biloba, folder, read }) => {
    const done = await biloba(
      "render", "tree.nwk", "--reroot", "midpoint", "--set", "layout=radial", "--set", "label_size=14", "--set", "showBootstrap=false",
      "--heatmap", "my table.csv", "--MSA", "aligned.fasta", "--steps", "steps.json", "-o", "out.toml", "-o", "out.nwk"
    );
    assert.equal(done.code, 0, done.stderr);
    // The paths written, one per line, are all there is on stdout.
    assert.deepEqual(done.stdout.trim().split(/\r?\n/).map((line) => path.basename(line)), ["out.toml", "out.nwk"]);
    assert.match(done.stderr, /my table: 1 of 3 rows match no node \(Z\)/);
    const project = await read("out.toml");
    assert.match(project, /layout = "radial"/);
    assert.match(project, /label_size = 14/);
    assert.match(project, /show_bootstrap = false/);
    assert.match(project, /\[\[dataset\.heatmap\]\]\nname = "my table"/);
    assert.match(project, /\[\[dataset\.MSA\]\]\nname = "aligned"/);
    assert.match(project, /collapsed = \[ \[ "D", "E" \] \]/);
    assert.match(await read("out.nwk"), /90:0\.75/);
    // The project can be drawn again, and only what was asked for is written.
    assert.equal((await biloba("render", "out.toml", "--reroot", "A", "-o", "again.toml")).code, 0);
    assert.deepEqual((await fs.readdir(folder)).sort(), [...Object.keys(files), "again.toml", "out.nwk", "out.toml"].sort());
  });
});

test("--clade goes on with one clade of the tree", async () => {
  await inFolder(files, async ({ biloba, read }) => {
    const done = await biloba("render", "tree.nwk", "--clade", "C|E", "--set", "label_size=14", "-o", "clade.toml", "-o", "clade.nwk");
    assert.equal(done.code, 0, done.stderr);
    assert.equal((await read("clade.nwk")).trim(), "(C:1,(D:1,E:1)80:0.5)70;");
    assert.match(await read("clade.toml"), /label_size = 14/);
  });
});

test("mistakes end with a message and exit code 1, and nothing is written", async () => {
  await inFolder(files, async ({ biloba, folder }) => {
    const mistakes = [
      [["render", "tree.nwk"], /-o/],
      [["draw", "tree.nwk", "-o", "a.svg"], /biloba render/],
      [["render", "tree.nwk", "-o", "a.nwk", "-o", "a.pgn"], /a\.pgn/],
      [["render", "missing.nwk", "-o", "a.nwk"], /missing\.nwk/],
      [["render", "tree.nwk", "--set", "layot=radial", "-o", "a.nwk"], /layot/],
      [["render", "tree.nwk", "--set", "layout", "-o", "a.nwk"], /KEY=VALUE/],
      [["render", "tree.nwk", "--heatmap", "steps.json", "-o", "a.nwk"], /id column/],
      [["render", "tree.nwk", "--colour", "red", "-o", "a.nwk"], /--colour/],
      [["render", "tree.nwk", "--canvas", "1400", "-o", "a.nwk"], /WIDTHxHEIGHT/],
      [["render", "tree.nwk", "--canvas", "1400x90000", "-o", "a.nwk"], /200 to 5000/]
    ];
    const results = await Promise.all(mistakes.map(([args]) => biloba(...args)));
    for (const [index, { code, stdout, stderr }] of results.entries()) {
      assert.equal(code, 1, mistakes[index][0].join(" "));
      assert.equal(stdout, "");
      assert.match(stderr, mistakes[index][1]);
    }
    assert.deepEqual((await fs.readdir(folder)).sort(), Object.keys(files).sort());
  });
});

test("the built page is served without any file outside its folder", async () => {
  await inFolder({ "secret.txt": "secret" }, async ({ folder }) => {
    assert.equal(await serveBuiltPage(path.join(folder, "missing")), null);
    const page = path.join(folder, "page");
    await fs.mkdir(path.join(page, "assets"), { recursive: true });
    await fs.writeFile(path.join(page, "index.html"), "<p>page</p>");
    await fs.writeFile(path.join(page, "assets", "a.js"), "1;");
    const server = await serveBuiltPage(page);
    try {
      assert.equal(await (await fetch(`${server.url}?render`)).text(), "<p>page</p>");
      assert.equal((await fetch(`${server.url}assets/a.js`)).headers.get("content-type"), "text/javascript");
      for (const outside of ["..%2fsecret.txt", "..%5csecret.txt", "%2e%2e/secret.txt", "assets", "%"]) {
        assert.equal((await fetch(server.url + outside)).status, 404, outside);
      }
    } finally {
      await server.close();
    }
  });
});

// Draws with a real headless browser, like the renderer's test in imageCommands.test.js.
const renderTest = process.env.BILOBA_RENDER_TEST === "1" && browserCandidates().some((candidate) => existsSync(candidate));
test("render draws every image format", { skip: !renderTest && "set BILOBA_RENDER_TEST=1", timeout: 180000 }, async () => {
  await inFolder(files, async ({ biloba, folder, read }) => {
    const done = await biloba("render", "tree.nwk", "--width", "400", "-o", "a.svg", "-o", "a.png", "-o", "a.jpg", "-o", "a.pdf");
    assert.equal(done.code, 0, done.stderr);
    assert.match(await read("a.svg"), /<svg[\s\S]*>A<\/text>/);
    const png = await fs.readFile(path.join(folder, "a.png"));
    assert.equal(png.readUInt32BE(16), 400);
    assert.equal((await fs.readFile(path.join(folder, "a.jpg"))).readUInt16BE(0), 0xffd8);
    assert.match(await read("a.pdf"), /^%PDF-/);
  });
});

test("--canvas sets the size of the canvas legends and notes are placed on", { skip: !renderTest && "set BILOBA_RENDER_TEST=1", timeout: 180000 }, async () => {
  const steps = [
    { command: "add_legend", args: { title: "Key", x: 1100, y: 40, entries: [{ label: "one", color: "#ff0000" }] } },
    { command: "set_notes", args: { text: "Below", show: true } }
  ];
  await inFolder({ ...files, "legend.json": JSON.stringify(steps) }, async ({ biloba, read }) => {
    const place = async (text, name) => {
      const svg = await read(name);
      const [, x, y] = new RegExp(`<text x="([^"]+)" y="([^"]+)"[^>]*>(?:<tspan[^>]*>)?${text}<`).exec(svg) || assert.fail(svg.slice(-1500));
      return [Number(x), Number(y)];
    };
    const draw = async (name, ...args) => {
      const done = await biloba("render", "tree.nwk", "--steps", "legend.json", ...args, "-o", name);
      assert.equal(done.code, 0, done.stderr);
    };
    await Promise.all([draw("default.svg"), draw("small.svg", "--canvas", "800x600")]);
    // The default canvas has room for the legend where it was put; on the small one it is moved in.
    assert.equal((await place("Key", "default.svg"))[0], 1112);
    assert.equal((await place("Key", "small.svg"))[0], 772);
    // The notes stand at the bottom of the canvas.
    assert.equal(Math.round((await place("Below", "default.svg"))[1] - (await place("Below", "small.svg"))[1]), 400);
  });
});
