// An automation session without the app, for the MCP server (./server.js) and the command line
// (../cli/biloba.js): the editor state in memory, files read and written on this computer, and
// images drawn by the app page in a headless browser (./renderer.js).

import fs from "node:fs/promises";
import path from "node:path";
import { imageCommands } from "../src/automation/imageCommands.js";
import { createAutomationSession } from "../src/automation/session.js";
import { AutomationError } from "../src/automation/targets.js";
import { createRenderer, RendererError } from "./renderer.js";
import { replaceFile } from "./replaceFile.js";

// As TEXT_EXTENSIONS in src-tauri/src/lib.rs.
const writableExtensions = new Set([
  "nwk", "newick", "tree", "trees", "treefile", "tre", "txt", "nex", "nexus", "nxs", "xml", "phyloxml",
  "nexml", "json", "toml", "svg", "csv", "tsv"
]);
// As BINARY_EXTENSIONS there.
const binaryExtensions = new Set(["png", "jpg", "jpeg", "pdf"]);

/**
 * @param {{ root: string, toPath: (filePath: string) => string, canvas?: { width: number, height: number }, log?: (text: string) => void }} options
 *   root: the Biloba folder. toPath: the full path of a path a command was given; throws if it is
 *   not accepted. canvas, log: the renderer's (./renderer.js).
 */
export function createStandaloneSession({ root, toPath, canvas, log }) {
  const renderer = createRenderer({ root, canvas, log });

  async function write(target, data) {
    try {
      await replaceFile(target, data);
    } catch (error) {
      throw new AutomationError(`Could not write ${target}: ${error.message}`);
    }
    return target;
  }

  const host = {
    async readText(filePath) {
      const target = toPath(filePath);
      try {
        return await fs.readFile(target, "utf8");
      } catch (error) {
        throw new AutomationError(`Could not read ${target}: ${error.message}`);
      }
    },
    async writeText(filePath, content) {
      const target = toPath(filePath);
      const extension = path.extname(target).slice(1).toLowerCase();
      if (!writableExtensions.has(extension)) throw new AutomationError(`Biloba does not write .${extension} files.`);
      return write(target, content);
    }
  };

  async function renderImage(present, options) {
    try {
      return await renderer.image(present, options);
    } catch (error) {
      if (error instanceof RendererError) throw new AutomationError(error.message);
      throw error;
    }
  }

  // An export path must end in an extension the app writes for that format.
  function checkTarget(filePath, format) {
    const target = toPath(filePath);
    const extension = path.extname(target).slice(1).toLowerCase();
    const allowed = format === "svg" ? writableExtensions : binaryExtensions;
    if (!allowed.has(extension)) throw new AutomationError(`Biloba does not write ${format} images to .${extension} files.`);
    return target;
  }

  async function writeImage(filePath, image) {
    const target = checkTarget(filePath, image.format);
    return write(target, image.encoding === "utf8" ? image.data : Buffer.from(image.data, "base64"));
  }

  const session = createAutomationSession({ host, extraCommands: imageCommands({ renderImage, writeImage, checkTarget }) });
  return { session, renderer };
}
