import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { describeDataset } from "../src/datasets/parse.js";
import { datasetRootOf } from "../src/datasets/toml.js";
import { missingSheetColumns, sheetCellIssue, sheetColumn, sheetSchemas, sheetTypeOrder } from "../src/datasets/columnSchema.js";
import { emptySheet, newDatasetText, sheetDataBody, sheetFromText, sheetToText, sheetsEqual } from "../src/datasets/sheetModel.js";
import { formatClipboardCells, parseClipboardCells } from "../src/datasets/sheetClipboard.js";
import {
  addColumn, addTipRows, autoFillBottom, clearRange, colorByValue, colorGroup, deleteColumns, deleteRows, fillDown,
  fillRange, insertRows, pasteCells, renameColumn, setCell
} from "../src/datasets/sheetEdits.js";
import { datasetGuideText } from "../src/ui/datasetGuide/guideContent.js";

const examples = new URL("../examples/datasets/", import.meta.url);

function exampleTexts() {
  return readdirSync(examples)
    .filter((name) => name.endsWith(".toml"))
    .map((name) => ({ name, text: readFileSync(new URL(name, examples), "utf8") }))
    .filter(({ text }) => sheetSchemas[datasetRootOf(text)]);
}

const heatmap = `[[dataset.heatmap]]
name = "Abundance" # kept
sep = "\\t"
data = """
# head note
id\tA\tB
T1\t0\t0.5
# about T2

T2\t\t1
T3\t2\t3
# tail
"""
`;

test("every example dataset opens as a table and is written back unchanged", () => {
  const found = exampleTexts();
  assert.ok(found.length >= 10);
  for (const { name, text } of found) {
    const sheet = sheetFromText(text);
    assert.ok(sheet.columns.length >= 2, name);
    assert.equal(sheetToText(sheet, text), text, name);
  }
});

test("editing one cell changes only its line", () => {
  for (const { name, text } of exampleTexts()) {
    const sheet = sheetFromText(text);
    if (!sheet.rows.length) continue;
    const edited = setCell(sheet, 0, 0, "Edited_tip");
    const next = sheetToText(edited, text);
    const before = text.split("\n");
    const after = next.split("\n");
    const changed = after.filter((line, index) => line !== before[index]);
    assert.ok(changed.length >= 1 && changed.every((line) => line.includes("Edited_tip")), `${name}: ${changed.join(" | ")}`);
    assert.equal(sheetFromText(next).rows[0].cells[0], "Edited_tip", name);
    describeDataset(next);
  }
});

test("comments and blank lines stay with the row below them", () => {
  const sheet = sheetFromText(heatmap);
  assert.deepEqual(sheet.columns, ["id", "A", "B"]);
  assert.deepEqual(sheet.headNotes, ["# head note"]);
  assert.deepEqual(sheet.rows[1].notes, ["# about T2", ""]);
  assert.deepEqual(sheet.tailNotes, ["# tail"]);
  assert.equal(sheetToText(sheet, heatmap), heatmap);

  const withoutT2 = deleteRows(sheet, 1, 1);
  assert.deepEqual(withoutT2.rows[1].notes, ["# about T2", ""]);
  const text = sheetToText(withoutT2, heatmap);
  assert.match(text, /T1\t0\t0\.5\n# about T2\n\nT3\t2\t3\n# tail/);
  assert.match(text, /name = "Abundance" # kept/);

  const lastGone = deleteRows(sheet, 2, 2);
  assert.deepEqual(lastGone.tailNotes, ["# tail"]);
});

test("a cell that would break the separator switches the data to tabs", () => {
  const spaced = "[[dataset.colored_strip]]\nname = \"S\"\nsep = '\\s'\ndata = \"\"\"\nid strip_label color\nT1 Marine #112233\n\"\"\"\n";
  const sheet = setCell(sheetFromText(spaced), 0, 1, "Deep sea");
  const text = sheetToText(sheet, spaced);
  assert.match(text, /sep = "\\t"/);
  assert.equal(describeDataset(text).rows?.[0]?.label ?? sheetFromText(text).rows[0].cells[1], "Deep sea");
  assert.equal(sheetFromText(text).rows[0].cells[1], "Deep sea");

  const gap = setCell(sheetFromText(spaced), 0, 1, "");
  assert.match(sheetToText(gap, spaced), /sep = "\\t"/);
  assert.deepEqual(sheetFromText(sheetToText(gap, spaced)).rows[0].cells, ["T1", "", "#112233"]);

  const comma = "[[dataset.colored_strip]]\nname = \"S\"\nsep = \",\"\ndata = \"\"\"\nid,strip_label,color\nT1,Marine,#112233\n\"\"\"\n";
  const commaText = sheetToText(setCell(sheetFromText(comma), 0, 1, "Lake, deep"), comma);
  assert.equal(sheetFromText(commaText).rows[0].cells[1], "Lake, deep");

  const noSep = "[[dataset.colored_strip]]\nname = \"S\"\ndata = \"\"\"\nid strip_label\nT1 A\n\"\"\"\n";
  const added = sheetToText(setCell(sheetFromText(noSep), 0, 1, "A B"), noSep);
  assert.match(added, /sep = "\\t"\ndata = /);
});

test("tabs and line breaks inside cells become spaces", () => {
  const sheet = setCell(sheetFromText(heatmap), 0, 0, "Tip\tone\nline");
  assert.equal(sheetFromText(sheetToText(sheet, heatmap)).rows[0].cells[0], "Tip one line");
});

test("a new dataset from an empty sheet", () => {
  for (const root of sheetTypeOrder) {
    let sheet = emptySheet(root);
    assert.deepEqual(sheet.columns, sheetSchemas[root].starter);
    const values = { id: "Tip_A", start: "10", end: "5", level: "1", gene: "nifH", strand: "forward" };
    sheet = sheet.columns.reduce((current, name, index) => setCell(current, 0, index, values[name] ?? (index === 0 ? "Tip_A" : "")), sheet);
    const text = newDatasetText(sheet, "My \"set\"");
    const info = describeDataset(text);
    assert.equal(info.type, root.toUpperCase(), root);
    assert.equal(info.name, "My \"set\"", root);
  }
});

test("sheets compare by their written data", () => {
  const sheet = sheetFromText(heatmap);
  assert.ok(sheetsEqual(sheet, setCell(sheet, 0, 1, "0")));
  assert.ok(!sheetsEqual(sheet, setCell(sheet, 0, 1, "7")));
  assert.equal(sheetDataBody(sheet).rowLines.join(","), "3,6,7");
});

test("clipboard cells as spreadsheets copy them", () => {
  assert.deepEqual(parseClipboardCells("id\tcolor\r\nT1\t#fff\r\n"), [["id", "color"], ["T1", "#fff"]]);
  assert.deepEqual(parseClipboardCells("a\t\tc\n\tb"), [["a", "", "c"], ["", "b"]]);
  assert.deepEqual(parseClipboardCells("\"say \"\"hi\"\"\"\t\"two\nlines\"\t\"x\ty\""), [["say \"hi\"", "two lines", "x y"]]);
  assert.deepEqual(parseClipboardCells("single"), [["single"]]);
  assert.deepEqual(parseClipboardCells("5\" pipe\tb"), [["5\" pipe", "b"]]);
  const rows = [["id", "say \"hi\""], ["", "x"]];
  assert.deepEqual(parseClipboardCells(formatClipboardCells(rows)), rows);
});

test("pasting with a header matches columns by name", () => {
  const sheet = sheetFromText(heatmap);
  const pasted = pasteCells(sheet, 0, 2, [["B", "id", "C"], ["9", "T9", "1"]]);
  assert.deepEqual(pasted.sheet.columns, ["id", "A", "B", "C"]);
  assert.deepEqual(pasted.sheet.rows[0].cells, ["T9", "0", "9", "1"]);
  assert.deepEqual(pasted.addedColumns, ["C"]);
  assert.deepEqual(pasted.unknownColumns, []);

  const strip = emptySheet("colored_strip");
  const unknown = pasteCells(strip, 0, 0, [["ID", "strip_label", "colour"], ["T1", "A", "red"]]);
  assert.deepEqual(unknown.sheet.columns, ["id", "strip_label", "color", "colour"]);
  assert.deepEqual(unknown.unknownColumns, ["colour"]);
  assert.deepEqual(unknown.sheet.rows[0].cells, ["T1", "A", "", "red"]);
});

test("pasting without a header writes from the cell, adding columns only to data tables", () => {
  const sheet = sheetFromText(heatmap);
  const wide = pasteCells(sheet, 3, 1, [["1", "2", "3"], ["4", "5", "6"]]);
  assert.deepEqual(wide.sheet.columns, ["id", "A", "B", "column_3"]);
  assert.equal(wide.sheet.rows.length, 5);
  assert.deepEqual(wide.sheet.rows[4].cells, ["", "4", "5", "6"]);
  assert.deepEqual(wide.range, { top: 3, bottom: 4, left: 1, right: 3 });

  const strip = emptySheet("colored_strip");
  const clipped = pasteCells(strip, 0, 1, [["A", "#fff", "extra"]]);
  assert.equal(clipped.clipped, 1);
  assert.deepEqual(clipped.sheet.columns, ["id", "strip_label", "color"]);
  assert.deepEqual(clipped.sheet.rows[0].cells, ["", "A", "#fff"]);
  // A list of tip names is not a header.
  assert.equal(pasteCells(strip, 0, 0, [["T1"], ["T2"]]).sheet.rows.length, 2);
});

test("fill handle, fill down and clearing", () => {
  let sheet = emptySheet("colored_strip");
  sheet = pasteCells(sheet, 0, 0, [["T1", "A"], ["T2", ""], ["T3", ""], ["T4", ""]]).sheet;
  assert.equal(autoFillBottom(sheet, 0, 1), 3);
  const filled = fillRange(sheet, { top: 0, bottom: 0, left: 1, right: 1 }, { top: 0, bottom: 3, left: 1, right: 1 });
  assert.deepEqual(filled.rows.map((row) => row.cells[1]), ["A", "A", "A", "A"]);
  const pattern = fillRange(setCell(sheet, 1, 1, "B"), { top: 0, bottom: 1, left: 1, right: 1 }, { top: 0, bottom: 3, left: 1, right: 1 });
  assert.deepEqual(pattern.rows.map((row) => row.cells[1]), ["A", "B", "A", "B"]);
  assert.deepEqual(fillDown(sheet, { top: 0, bottom: 2, left: 1, right: 1 }).rows.map((row) => row.cells[1] ?? ""), ["A", "A", "A", ""]);
  assert.equal(fillDown(sheet, { top: 1, bottom: 1, left: 1, right: 1 }).rows[1].cells[1], "A");
  assert.equal(fillDown(sheet, { top: 0, bottom: 0, left: 1, right: 1 }), sheet);
  const cleared = clearRange(filled, { top: 1, bottom: 2, left: 0, right: 1 });
  assert.deepEqual(cleared.rows.map((row) => row.cells.join("|")), ["T1|A", "|", "|", "T4|A"]);
  // The untouched first row stays the same object.
  assert.equal(cleared.rows[0], filled.rows[0]);
});

test("rows and columns", () => {
  const sheet = sheetFromText(heatmap);
  assert.equal(insertRows(sheet, 1, 2).rows.length, 5);
  assert.deepEqual(addColumn(sheet).columns, ["id", "A", "B", "column_3"]);
  assert.deepEqual(addColumn(sheet, "A").columns, ["id", "A", "B", "A_2"]);
  assert.deepEqual(renameColumn(sheet, 1, "Gut").columns, ["id", "Gut", "B"]);
  assert.equal(renameColumn(sheet, 0, "name"), sheet);
  assert.equal(renameColumn(sheet, 1, "B"), sheet);
  const dropped = deleteColumns(sheet, 0, 1);
  assert.deepEqual(dropped.columns, ["id", "B"]);
  assert.deepEqual(dropped.rows[0].cells, ["T1", "0.5"]);
  assert.match(sheetToText(dropped, heatmap), /id\tB\nT1\t0\.5/);
  assert.deepEqual(missingSheetColumns("colored_strip", ["id", "strip_label", "color"]).slice(0, 2), ["strip_style", "start_position"]);
});

test("color by value fills empty cells and keeps each group's color", () => {
  let sheet = emptySheet("colored_strip");
  sheet = pasteCells(sheet, 0, 0, [["T1", "Marine", ""], ["T2", "Soil", "#123456"], ["T3", "Marine", ""], ["T4", "Soil", ""], ["T5", "", ""]]).sheet;
  const { sheet: colored, count, groups } = colorByValue(sheet, { groupColumn: 1, colorColumn: 2, palette: ["#aaaaaa", "#123456", "#bbbbbb"] });
  assert.equal(count, 3);
  assert.equal(groups, 2);
  assert.deepEqual(colored.rows.map((row) => row.cells[2] ?? ""), ["#aaaaaa", "#123456", "#aaaaaa", "#123456", ""]);
  const replaced = colorByValue(sheet, { groupColumn: 1, colorColumn: 2, palette: ["#aaaaaa", "#bbbbbb"], replace: true }).sheet;
  assert.deepEqual(replaced.rows.map((row) => row.cells[2] ?? ""), ["#aaaaaa", "#bbbbbb", "#aaaaaa", "#bbbbbb", ""]);
  const many = colorByValue(pasteCells(emptySheet("colored_strip"), 0, 0, Array.from({ length: 30 }, (_, index) => [`T${index}`, `G${index}`])).sheet, { groupColumn: 1, colorColumn: 2 }).sheet;
  assert.equal(new Set(many.rows.map((row) => row.cells[2])).size, 30);
  assert.ok(many.rows.every((row) => /^#[0-9a-f]{6}$/i.test(row.cells[2])));
  assert.deepEqual(colorGroup(colored, 0, 1, 2, "#ff0000").rows.map((row) => row.cells[2] ?? ""), ["#ff0000", "#123456", "#ff0000", "#123456", ""]);
});

test("add all tips adds the missing ones in tree order", () => {
  let sheet = insertRows(emptySheet("heatmap"), 0, 2);
  sheet = setCell(sheet, 0, 0, "B");
  const { sheet: next, count } = addTipRows(sheet, ["A", "B", "C"]);
  assert.equal(count, 2);
  assert.deepEqual(next.rows.map((row) => row.cells[0]), ["B", "A", "C"]);
  assert.equal(addTipRows(next, ["A", "B"]).count, 0);
});

// A one-row dataset of `root` with `value` in `column`.
function oneRow(root, column, value) {
  const schema = sheetSchemas[root];
  const columns = ["id", column];
  const values = { start: "10", end: "5", gene: "nifH", strand: "forward" };
  for (const required of schema.columns.filter((spec) => spec.required && spec.kind !== "id")) {
    if (!columns.includes(required.key)) columns.push(required.key);
  }
  const cells = columns.map((name, index) => index === 0 ? "Tip_A" : name === column ? value : values[name] ?? "");
  return `[[dataset.${root}]]\nname = "T"\nsep = "\\t"\ndata = """\n${columns.join("\t")}\n${cells.join("\t")}\n"""\n`;
}

test("the column list agrees with what the dataset reader accepts", () => {
  for (const root of sheetTypeOrder) {
    for (const column of sheetSchemas[root].columns) {
      if (column.kind === "id") continue;
      const good = column.kind === "enum" || column.kind === "bool" ? column.values
        : column.kind === "number" ? [String(column.max ?? (column.above ?? column.min ?? 0) + 1)]
          : column.kind === "color" ? ["#123456", "red"] : ["text"];
      for (const value of good) {
        assert.doesNotThrow(() => describeDataset(oneRow(root, column.key, value)), `${root}.${column.key} = ${value}`);
        assert.equal(sheetCellIssue(root, column.key, value, "Tip_A"), null, `${root}.${column.key} = ${value}`);
      }
      if (column.kind === "number" || column.kind === "enum") {
        const bad = column.kind === "enum" ? "Nope" : column.above !== undefined || column.min !== undefined ? "-1" : "abc";
        const issue = sheetCellIssue(root, column.key, bad, "Tip_A");
        assert.ok(issue, `${root}.${column.key} = ${bad}`);
        if (column.strict) {
          assert.equal(issue.level, "error", `${root}.${column.key}`);
          assert.throws(() => describeDataset(oneRow(root, column.key, bad)), `${root}.${column.key} = ${bad}`);
        } else {
          assert.equal(issue.level, "warning", `${root}.${column.key}`);
          assert.doesNotThrow(() => describeDataset(oneRow(root, column.key, bad)), `${root}.${column.key} = ${bad}`);
        }
      }
    }
  }
  assert.equal(sheetColumn("heatmap", "Gut").data, true);
  assert.equal(sheetColumn("leaf_label", "colour"), null);
  assert.equal(sheetCellIssue("heatmap", "Gut", "NA"), null);
  assert.equal(sheetCellIssue("heatmap", "Gut", "high").level, "warning");
  assert.equal(sheetCellIssue("binary", "Gene", "2"), null);
  assert.equal(sheetCellIssue("timescale", "start", "").level, "error");
  assert.equal(sheetCellIssue("node", "shape", "circle"), null);
  assert.equal(sheetCellIssue("leaf_label", "font_style", "bold").level, "error");
  assert.equal(sheetCellIssue("leaf_label", "font_color", "#12").level, "warning");
});

test("the column list agrees with the dataset guide", () => {
  const guide = datasetGuideText("en");
  const names = (cell) => cell.split(/\s*[,/]\s*/).filter((name) => /^[a-z_]+$/.test(name));
  for (const root of sheetTypeOrder) {
    const schema = sheetSchemas[root];
    const keys = new Set(schema.columns.map((column) => column.key));
    const guideColumns = guide.types[root].columns.flatMap(([cell]) => names(cell));
    for (const name of guideColumns) assert.ok(keys.has(name), `${root}: guide column ${name}`);
    const documented = new Set([...guideColumns, ...guide.types[root].settings.map(([key]) => key)]);
    for (const key of keys) if (key !== "id") assert.ok(documented.has(key), `${root}: ${key} is not in the guide`);
  }
});
