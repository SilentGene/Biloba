// phylojs accepts a lot of malformed input (unclosed parentheses, a single word), so check the
// structure before trusting it. Returns a short description of the first problem, or null.
export function newickProblem(source) {
  const text = String(source ?? "").trim();
  if (!text) return "the tree is empty";
  let depth = 0;
  let quote = "";
  let inComment = false;
  let sawBranching = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (quote) {
      if (char === quote) {
        if (text[index + 1] === quote) index += 1;
        else quote = "";
      }
      continue;
    }
    if (inComment) {
      if (char === "]") inComment = false;
      continue;
    }
    if (char === "'" || char === "\"") quote = char;
    else if (char === "[") inComment = true;
    else if (char === "(") {
      depth += 1;
      sawBranching = true;
    } else if (char === ")") {
      depth -= 1;
      if (depth < 0) return `unexpected ")" at character ${index + 1}`;
    } else if (char === ";" && text.slice(index + 1).trim()) {
      return `text after the closing ";" at character ${index + 1}`;
    }
  }
  if (quote) return "a quoted label is never closed";
  if (inComment) return "a [comment] is never closed";
  if (depth > 0) return depth === 1 ? "one \"(\" is never closed" : `${depth} "(" are never closed`;
  if (!sawBranching) return "no branching found; this does not look like a Newick tree";
  return null;
}
