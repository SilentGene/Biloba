// Syntax highlighting for the example dataset files in the dataset guide. Unlike a generic TOML
// highlighter it also looks inside data = """ ... """: the table's header row, its comment lines and
// the id cell of each row (for an alignment, the >name lines) get their own kinds.
//
// highlightDatasetToml(text) returns one array per line of [kind, text] pieces whose texts joined
// give the line back. Kinds: section, key, punct, string, number, boolean, comment, delimiter,
// header, id, plain.

const separatorPattern = (sep) => {
  if (!sep || sep === "\\s" || sep === " ") return /[ \t]+/;
  return new RegExp(sep.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
};

// A setting's value, up to an optional trailing comment. Returns the pieces and, when the value
// opens a multi-line text block, its delimiter.
function valuePieces(text) {
  const pieces = [];
  let rest = text;
  while (rest) {
    const space = rest.match(/^\s+/);
    const block = rest.match(/^("""|''')/);
    const string = rest.match(/^"(?:[^"\\]|\\.)*"|^'[^']*'/);
    const number = rest.match(/^[+-]?\d[\d_]*(?:\.\d+)?(?:[eE][+-]?\d+)?/);
    const boolean = rest.match(/^(?:true|false)\b/);
    let piece;
    if (space) piece = ["plain", space[0]];
    else if (block) {
      pieces.push(["delimiter", block[0]]);
      if (rest.length > 3) pieces.push(["string", rest.slice(3)]);
      return { pieces, opens: block[0] };
    } else if (rest.startsWith("#")) piece = ["comment", rest];
    else if (string) piece = ["string", string[0]];
    else if (boolean) piece = ["boolean", boolean[0]];
    else if (number) piece = ["number", number[0]];
    else if (/^[[\]{},]/.test(rest)) piece = ["punct", rest[0]];
    else piece = ["plain", rest.match(/^[^\s"'#[\]{},]+/)?.[0] || rest[0]];
    pieces.push(piece);
    rest = rest.slice(piece[1].length);
  }
  return { pieces, opens: null };
}

// The first cell of a data row as id, the rest plain.
function rowPieces(line, sep) {
  const match = line.match(separatorPattern(sep));
  if (!match || match.index === 0) return [["id", line]];
  return [["id", line.slice(0, match.index)], ["plain", line.slice(match.index)]];
}

export function highlightDatasetToml(text) {
  const lines = String(text ?? "").split("\n");
  let block = null; // the delimiter of the open data block
  let sawHeader = false;
  let fasta = false; // the block holds an alignment: >name lines and residue lines, no table
  let sep = "\\s";
  return lines.map((line) => {
    if (block) {
      const trimmed = line.trim();
      if (trimmed === block) {
        block = null;
        return [["delimiter", line]];
      }
      if (!trimmed) return [["plain", line]];
      if (trimmed.startsWith("#")) return [["comment", line]];
      if (trimmed.startsWith(">") && !sawHeader) fasta = true;
      if (fasta) return [[trimmed.startsWith(">") ? "id" : "plain", line]];
      if (!sawHeader) {
        sawHeader = true;
        return [["header", line]];
      }
      return rowPieces(line, sep);
    }
    if (!line.trim()) return [["plain", line]];
    if (line.trim().startsWith("#")) return [["comment", line]];
    if (/^\s*\[/.test(line)) return [["section", line]];
    const setting = line.match(/^(\s*)([A-Za-z0-9_-]+|"[^"]*")(\s*=\s*)(.*)$/);
    if (!setting) return [["plain", line]];
    const [, indent, key, equals, value] = setting;
    const { pieces, opens } = valuePieces(value);
    if (key === "sep") {
      const quoted = value.trim().match(/^"((?:[^"\\]|\\.)*)"|^'([^']*)'/);
      if (quoted) sep = quoted[1] !== undefined ? quoted[1].replace(/\\t/g, "\t") : quoted[2];
    }
    if (opens) {
      block = opens;
      sawHeader = false;
      fasta = false;
    }
    return [
      ...(indent ? [["plain", indent]] : []),
      ["key", key],
      ["punct", equals],
      ...pieces
    ];
  });
}
