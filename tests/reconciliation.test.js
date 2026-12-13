import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  prepare,
  parseAle,
  viewSample,
  reconcileLca,
  walk,
  untangle,
} from "../src/reconciliation/model.js";

const demo = JSON.parse(
  readFileSync(
    new URL("../src/reconciliation/demo.json", import.meta.url),
    "utf8",
  ),
);
const tree = (newick) => ({ newick, rooted: true });
const species = tree("((A,B),C);");
const labels = (n) => {
  const tips = [];
  walk(n, (x) => {
    if (!x.children.length) tips.push(x.name);
  });
  return tips;
};

test("reversible ALE names handle prefixes, copies and TSV overrides", () => {
  const pair = prepare(tree("(A,A_B);"), tree("((A_B_1,A_B_2),C);"), "C\tA");
  assert.equal(pair.links.get("A_B_1"), "A_B");
  assert.equal(pair.links.get("C"), "A");
  assert.match(pair.input.genes, /S\d_G\d/);
  assert.doesNotMatch(pair.input.genes, /A_B/);
  assert.deepEqual(Object.values(pair.aliases.genes).sort(), [
    "A_B_1",
    "A_B_2",
    "C",
  ]);
  assert.throws(() => prepare(species, tree("(A,X);")), /Unmapped/);
  assert.throws(() => prepare(species, tree("(A,A);")), /duplicate/);
  assert.throws(
    () => prepare(species, tree("(A,B);"), "A\tB\nA\tC"),
    /Invalid mapping/,
  );
  assert.throws(
    () => prepare({ ...species, rooted: false }, tree("(A,B);")),
    /Root/,
  );
  assert.throws(() => prepare(tree("(A,B,C);"), species), /polytomies/);
  assert.doesNotThrow(() => prepare(species, tree("(A,B,C);")));
  assert.throws(
    () => prepare(species, tree("(A,B,C);"), "", true),
    /polytomies/,
  );
});
test("LCA handles missing lineages, duplications and family origins", () => {
  const calc = (n) => reconcileLca(prepare(species, tree(n), "", true)).totals;
  assert.deepEqual(calc("((A,B),C);"), { D: 0, S: 2, L: 0 });
  assert.deepEqual(calc("(A,C);"), { D: 0, S: 1, L: 1 });
  assert.deepEqual(calc("((A_1,A_2),B);"), { D: 1, S: 1, L: 0 });
  assert.deepEqual(calc("((A_1,B),A_2);"), { D: 1, S: 1, L: 1 });
});
test("real ALE fixture round-trips every sampled gene and species label", () => {
  const pair = prepare(...demo.trees);
  assert.equal(pair.input.species, demo.request.species);
  assert.equal(pair.input.genes, demo.request.genes);
  const result = parseAle(demo.raw, pair, 50);
  assert.equal(result.totals.D, 1);
  assert.equal(result.totals.T, 2.24);
  assert.deepEqual(result.rows[0], {
    from: "Taxon_A",
    to: "Taxon_C",
    mean: 0.58,
  });
  for (let i = 0; i < 50; i++) {
    const v = viewSample(pair, result, i);
    assert.deepEqual(labels(v.genes).sort(), labels(pair.genes).sort());
    assert.deepEqual(labels(v.species).sort(), labels(pair.species).sort());
    assert.ok(Object.values(v.events).some((x) => x.event.includes("D")));
  }
  assert.throws(() => parseAle(demo.raw, pair, 51), /Invalid ALE/);
  assert.throws(
    () => parseAle({ rec: "", transfers: "" }, pair, 1),
    /Invalid ALE/,
  );
});
test("untangling rotates sisters without mutating the original", () => {
  const pair = prepare(tree("((A,B),(C,D));"), tree("((D,C),(B,A));"));
  assert.deepEqual(labels(untangle(pair).genes), labels(pair.species));
  assert.deepEqual(labels(pair.genes), ["D", "C", "B", "A"]);
});
