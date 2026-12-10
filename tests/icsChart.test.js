import test from "node:test";
import assert from "node:assert/strict";
import { icsChartCredit, icsChartVersion, icsIntervals, icsRanks } from "../src/datasets/icsChart.js";
import { icsTimescaleText, icsUnitPattern } from "../src/datasets/icsTimescale.js";
import { describeDataset } from "../src/datasets/parse.js";

const find = (rank, name) => icsIntervals[rank].find((row) => row[0] === name);

test("every rank of the ICS chart covers the time line from its oldest interval to 0", () => {
  assert.deepEqual(icsRanks, ["eon", "era", "period", "epoch", "age"]);
  for (const rank of icsRanks) {
    const rows = icsIntervals[rank];
    assert.ok(rows.length > 0, rank);
    rows.forEach(([name, , start, end, color], index) => {
      assert.ok(start > end, `${rank} ${name}`);
      assert.match(color, /^#[0-9A-F]{6}$/, `${rank} ${name}`);
      if (index > 0) assert.equal(rows[index - 1][3], start, `${rank}: ${rows[index - 1][0]} ends where ${name} begins`);
    });
    assert.equal(rows.at(-1)[3], 0, rank);
  }
  assert.match(icsChartCredit, /International Commission on Stratigraphy.*CC BY 4\.0/);
  assert.match(icsChartVersion, /^\d{4}-\d{2}$/);
});

test("the chart has the published boundaries and CGMW colors", () => {
  assert.deepEqual(find("era", "Cenozoic"), ["Cenozoic", "CZ", 66, 0, "#F2F91D"]);
  assert.deepEqual(find("period", "Cretaceous").slice(2), [143.1, 66, "#7FC64E"]);
  assert.deepEqual(find("period", "Quaternary").slice(2, 4), [2.58, 0]);
  assert.deepEqual(find("era", "Mesozoic").slice(2, 4), [251.902, 66]);
  // Series without a name of their own are named after their period.
  assert.deepEqual(find("epoch", "Lower Cretaceous").slice(2, 4), [143.1, 100.5]);
  // Pridoli is both a series and a stage.
  assert.ok(find("epoch", "Pridoli") && find("age", "Pridoli"));
});

test("a timescale dataset is made from the ICS chart for a range of ages", () => {
  const text = icsTimescaleText({ ranks: ["period", "era"], low: 0, high: 47.85 });
  const dataset = describeDataset(text);
  assert.equal(dataset.type, "TIMESCALE");
  assert.equal(dataset.name, `Geological time scale (ICS ${icsChartVersion})`);
  // Coarsest rank on level 1, farthest from the tree; only intervals reaching into 0–47.85 Ma.
  assert.deepEqual(dataset.rows.map((row) => [row.id, row.start, row.end, row.shortLabel, row.level]), [
    ["Cenozoic", 66, 0, "CZ", 1],
    ["Paleogene", 66, 23.04, "E", 2],
    ["Neogene", 23.04, 2.58, "N", 2],
    ["Quaternary", 2.58, 0, "Q", 2]
  ]);
  // Reversed ranges (dates) work the same.
  assert.equal(icsTimescaleText({ ranks: ["era"], low: 47.85, high: 0 }), icsTimescaleText({ ranks: ["era"], low: 0, high: 47.85 }));
  // Nothing in range: no dataset (the chart's series begin at the Cambrian).
  assert.equal(icsTimescaleText({ ranks: ["epoch"], low: 600, high: 700 }), null);
  assert.equal(icsTimescaleText({ ranks: [], low: 0, high: 100 }), null);
});

test("ages in millions of years are recognised by their unit", () => {
  for (const unit of ["Ma", "ma", "Mya", "Myr", "My"]) assert.ok(icsUnitPattern.test(unit), unit);
  for (const unit of ["", "years", "100 Myr", "Ga", "ka"]) assert.ok(!icsUnitPattern.test(unit), unit);
});
