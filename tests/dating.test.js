import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  topology,
  alignment,
  requestFor,
  defaults,
  timeResult,
  agesTsv,
} from "../src/dating/model.js";
import { archiveText, projectInfo } from "../src/library/project.js";
import { readProjectToml } from "../src/io/projectFile.js";
import { cachedNewickTree } from "../src/io/newick.js";
import { timeTreeInfo } from "../src/model/timeTree.js";
import { prepare } from "../src/reconciliation/model.js";

const example = {
  rooted: true,
  name: "Example",
  newick: "((Taxon_A:2,Taxon_B:3)85:0.5,(Taxon_C:1,Taxon_D:3):4);",
};
const info = topology(example);
const data = readFileSync(
  new URL("../src/dating/example.fa", import.meta.url),
  "utf8",
);
const seq = alignment(data, info.tips, defaults.model);
const bounds = { N1: [80, 120], N2: [15, 60] };
const config = { ...defaults, burnin: 1000, samples: 2000, frequency: 2 };
const req = requestFor(info, seq, bounds, config);
// Retained sample means and FigTree output from PAML 4.10.10 on example.fa.
const raw = JSON.parse(
  readFileSync(new URL("./fixtures/mcmctree.json", import.meta.url), "utf8"),
);
test("rooted binary species tree, fixed topology and calibration units", () => {
  assert.equal(req.topology, "((S1,S2) 'B(0.15,0.6)',(S3,S4)) 'B(0.8,1.2)';");
  assert.equal(req.sequences[0].length, 500);
  for (const newick of ["(A,B,C);", "((A,B),B);", "(A,B);"])
    assert.throws(() => topology({ newick }));
  assert.throws(() => topology({ ...example, rooted: false }));
  for (const limits of [
    {},
    { N1: [0, 5] },
    { N1: [9, 5] },
    { N1: [8, 9], N2: [10, 16] },
    { ...bounds, N3: [10, ""] },
  ])
    assert.throws(() => requestFor(info, seq, limits, config));
  assert.throws(() => requestFor(info, seq, bounds, { ...config, samples: 0 }));
});
test("FASTA and sequential PHYLIP map one unique aligned sequence per tip", () => {
  assert.deepEqual(
    alignment(">B desc\nacgU\n>A\nA-\nGN", ["A", "B"], "HKY85"),
    ["A-GN", "ACGT"],
  );
  assert.deepEqual(alignment("2 4 S\nB  EQ KT\nA  QA\nGT", ["A", "B"], "LG"), [
    "QAGT",
    "EQKT",
  ]);
  for (const s of [
    ">A\nTT\n>A\nTT",
    ">A\nTT",
    ">A\nTT\n>B\nA",
    ">A\nET\n>B\nAC",
    ">A\nAA\n>B\n--",
    ">A\nAC\n>C\nTT",
  ])
    assert.throws(() => alignment(s, ["A", "B"], "HKY85"));
});
test("time tree retains Ma, node intervals and posterior means through BBA and Dated ALE", () => {
  const out = timeResult(raw, info, req, example);
  const restored = readProjectToml(
    archiveText(out.project, projectInfo(out.project)),
  );
  const clock = timeTreeInfo(cachedNewickTree(restored.trees[0].newick));
  assert.ok(clock.ultrametric);
  assert.equal(clock.ageIntervalKey, "height_95_HPD");
  assert.equal(restored.settings.timeUnit, "Ma");
  assert.equal(restored.settings.nodeLabelSource, "node-age");
  assert.ok(Math.abs(clock.height - 101.70853) < 0.0001);
  assert.equal(out.ages.N1.hpd[0], 80.587);
  assert.match(agesTsv(info, out.ages), /N2\tt_n6\tTaxon_A\tTaxon_B\t32\.89/);
  const pair = prepare(
    restored.trees[0],
    { newick: "((Taxon_A_g,Taxon_B_g),(Taxon_C_g,Taxon_D_g));" },
    "",
    false,
    true,
  );
  assert.equal(pair.height, clock.height);
});
test("preserve quoted tip names and reject partial or mismatched runs", () => {
  const source = { ...example, newick: "(('A sp.',B),(C,D));" };
  const other = topology(source);
  const otherReq = requestFor(other, seq, bounds, config);
  const out = timeResult(raw, other, otherReq, source);
  assert.deepEqual(topology(out.tree).tips, other.tips);
  for (const overwrite of [
    { fig: "" },
    { numbered: raw.numbered.replace("S1", "S2") },
    { means: { ...raw.means, t_n6: 2 } },
    { means: {} },
  ])
    assert.throws(() =>
      timeResult({ ...raw, ...overwrite }, info, req, example),
    );
});
