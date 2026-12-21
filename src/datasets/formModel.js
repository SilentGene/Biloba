import { datasetLines } from "./table.js";
import { tomlTextBlock } from "./toml.js";
import { t } from "../i18nCore.js";

// Replacing the data block of one dataset's TOML (the table editor, datasets/sheetModel.js).

/**
 * `text` with the data of its one dataset replaced by `body`; everything else (settings, comments)
 * stays as it is.
 * @param {string} text
 * @param {string} body
 */
export function withDatasetData(text, body) {
  const lines = datasetLines(text);
  const start = lines.findIndex((line) => /^\s*data\s*=\s*("""|''')/.test(line));
  if (start < 0) throw new Error(t("The dataset has no data = \"\"\" ... \"\"\" block"));
  const delimiter = lines[start].match(/^\s*data\s*=\s*("""|''')/)[1];
  let end = -1;
  let from = lines[start].indexOf(delimiter) + 3;
  for (let at = start; at < lines.length && end < 0; at += 1) {
    const line = lines[at];
    let index = line.indexOf(delimiter, at === start ? from : 0);
    while (index >= 0) {
      let backslashes = 0;
      while (delimiter === "\"\"\"" && line[index - 1 - backslashes] === "\\") backslashes += 1;
      if (backslashes % 2 === 0) {
        end = at;
        from = index + 3;
        break;
      }
      index = line.indexOf(delimiter, index + 1);
    }
  }
  if (end < 0) throw new Error(t("The data block is not closed"));
  const prefix = lines[start].slice(0, lines[start].search(/\S/));
  const rest = lines[end].slice(from);
  return [...lines.slice(0, start), `${prefix}data = ${tomlTextBlock(body)}${rest}`, ...lines.slice(end + 1)].join("\n");
}
