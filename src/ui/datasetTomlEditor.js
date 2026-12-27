import { StreamLanguage } from "@codemirror/language";
import { Decoration, EditorView, ViewPlugin, WidgetType } from "@codemirror/view";
import { lintGutter, linter } from "@codemirror/lint";
import { parseToml } from "../utils/parseToml.js";
import { toml as tomlMode } from "@codemirror/legacy-modes/mode/toml";
import { t } from "../i18nCore.js";

export const datasetTomlLanguage = StreamLanguage.define(tomlMode);

export const datasetTomlLinter = linter((view) => {
  const source = view.state.doc.toString();
  if (!source.trim()) return [];
  try {
    parseToml(source);
    return [];
  } catch (error) {
    const lineNumber = Math.min(Math.max(Number(error?.line) || 1, 1), view.state.doc.lines);
    const line = view.state.doc.line(lineNumber);
    const columnOffset = Math.min(Math.max((Number(error?.column) || 1) - 1, 0), line.length);
    const from = line.from + columnOffset;
    const message = String(error?.message || t("Invalid TOML syntax"))
      .split(/\r?\n/, 1)[0]
      .replace(/^Invalid TOML document:\s*/i, "");
    return [{
      from,
      to: line.to > from ? from + 1 : from,
      severity: "error",
      message
    }];
  }
}, { delay: 180 });

// While text is selected the current line is not highlighted (its colour clashes with the selection).
const selectionClass = EditorView.editorAttributes.compute(["selection"], (state) =>
  state.selection.ranges.some((range) => !range.empty) ? { class: "cm-has-selection" } : {});

class WhitespaceMark extends WidgetType {
  constructor(glyph, kind) {
    super();
    this.glyph = glyph;
    this.kind = kind;
  }
  eq(other) { return other.glyph === this.glyph && other.kind === this.kind; }
  toDOM() {
    const span = document.createElement("span");
    span.className = `cm-ws cm-ws-${this.kind}`;
    span.setAttribute("aria-hidden", "true");
    const glyph = document.createElement("span");
    glyph.textContent = this.glyph;
    span.appendChild(glyph);
    return span;
  }
  ignoreEvent() { return true; }
}

const spaceMark = new WhitespaceMark("·", "space");
const tabMark = new WhitespaceMark("→", "tab");
const newlineMark = new WhitespaceMark("↵", "newline");

function whitespaceDecorations(view) {
  const ranges = [];
  for (const { from, to } of view.visibleRanges) {
    let pos = from;
    while (pos <= to) {
      const line = view.state.doc.lineAt(pos);
      const start = Math.max(line.from, from);
      const text = line.text.slice(start - line.from, Math.min(line.to, to) - line.from);
      for (let i = 0; i < text.length; i += 1) {
        const mark = text[i] === " " ? spaceMark : text[i] === "\t" ? tabMark : null;
        if (mark) ranges.push(Decoration.widget({ widget: mark, side: 1 }).range(start + i));
      }
      if (line.to <= to && line.number < view.state.doc.lines) {
        ranges.push(Decoration.widget({ widget: newlineMark, side: 1 }).range(line.to));
      }
      pos = line.to + 1;
    }
  }
  return Decoration.set(ranges, true);
}

// Shows spaces as a dot, tabs as a right arrow and line breaks as a down-left arrow, in grey.
export const showWhitespaceExtension = ViewPlugin.fromClass(class {
  constructor(view) { this.decorations = whitespaceDecorations(view); }
  update(update) {
    if (update.docChanged || update.viewportChanged) this.decorations = whitespaceDecorations(update.view);
  }
}, { decorations: (plugin) => plugin.decorations });

export const datasetTomlExtensions = [datasetTomlLanguage, lintGutter(), datasetTomlLinter, selectionClass];
