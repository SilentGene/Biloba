// The files open in the web version. A browser file has no path, only a name, so each gets a key
// that serves as its path: the name, numbered when another file has it already.

/**
 * @param {string} name
 * @param {{ has: (path: string) => boolean }} taken
 */
function freePath(name, taken) {
  const dot = name.lastIndexOf(".");
  const [base, extension] = dot > 0 ? [name.slice(0, dot), name.slice(dot)] : [name, ""];
  let path = name;
  for (let count = 2; taken.has(path); count += 1) path = `${base} (${count})${extension}`;
  return path;
}

/**
 * The path of a file, kept in `handles` (path → handle; null for a file that was opened without
 * one, such as a dropped file). A file that is open already keeps its path.
 * @param {Map<string, any>} handles
 * @param {string} name
 * @param {any} [handle]
 * @returns {Promise<string>}
 */
export async function rememberBrowserFile(handles, name, handle = null) {
  if (handle) {
    for (const [path, known] of handles) {
      if (known && await known.isSameEntry(handle)) return path;
    }
  }
  const path = freePath(name, handles);
  handles.set(path, handle);
  return path;
}
