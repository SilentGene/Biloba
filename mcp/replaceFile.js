import fs from "node:fs/promises";
import path from "node:path";

/**
 * Writes a file by way of a temporary one beside it, which then takes its place, so that a crash or
 * a full disk while writing leaves the previous file as it was (as replace_file in src-tauri/src/lib.rs).
 * @param {string} filePath
 * @param {string | Uint8Array} data
 */
export async function replaceFile(filePath, data) {
  // Through a link to the file it names, which the rename would otherwise replace.
  const target = await fs.realpath(filePath).catch(() => filePath);
  const previous = await fs.stat(target).catch(() => null);
  // Renaming would get around a read-only file's protection.
  if (previous) await fs.access(target, fs.constants.W_OK);
  const temporary = path.join(path.dirname(target), `.${path.basename(target)}.biloba-tmp`);
  let file;
  try {
    file = await fs.open(temporary, "w");
  } catch (error) {
    // A folder where only the file itself may be changed.
    if (error.code === "EACCES" || error.code === "EPERM") return fs.writeFile(target, data);
    throw error;
  }
  try {
    try {
      await file.writeFile(data);
      await file.sync();
    } finally {
      await file.close();
    }
    if (previous) await fs.chmod(temporary, previous.mode);
    await fs.rename(temporary, target);
  } catch (error) {
    await fs.rm(temporary, { force: true });
    throw error;
  }
}
