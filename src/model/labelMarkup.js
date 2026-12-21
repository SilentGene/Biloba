// Italic markup in tip labels: in a leaf_label dataset's new_label, text between <i> and </i>
// is drawn in italics (e.g. "CdhD <i>Methanosarcina</i> (Q8PRQ5.1)"). Tags are case-insensitive
// and do not nest; a tag without its partner is shown as written.

const tagPattern = /<i>([\s\S]*?)<\/i>/gi;

/**
 * Splits a label into runs of plain and italic text. A label without markup is one run.
 * @param {string} text
 * @returns {{ text: string, italic: boolean }[]}
 */
export function labelRuns(text) {
  const value = String(text ?? "");
  const runs = [];
  let last = 0;
  for (const match of value.matchAll(tagPattern)) {
    if (match.index > last) runs.push({ text: value.slice(last, match.index), italic: false });
    if (match[1]) runs.push({ text: match[1], italic: true });
    last = match.index + match[0].length;
  }
  if (last < value.length || !runs.length) runs.push({ text: value.slice(last), italic: false });
  return runs;
}

/** Whether a label has italic markup. */
export function hasLabelMarkup(text) {
  return labelRuns(text).some((run) => run.italic);
}

/** The label as read, without its markup. */
export function plainLabelText(text) {
  return labelRuns(text).map((run) => run.text).join("");
}
