import assert from "node:assert/strict";
import test from "node:test";
import { newickProblem } from "../src/io/newickCheck.js";

test("well-formed trees pass", () => {
  for (const tree of [
    "(A,B);",
    "((A:1,B:2):0.5,C:3);",
    "((A,B),C)",
    "[&R] ((A,B)100:1,C);",
    "('tip (one)':1,\"tip;two\":2);",
    "('it''s',B);",
    "((A[&&NHX:S=human],B),C);"
  ]) {
    assert.equal(newickProblem(tree), null, tree);
  }
});

test("malformed trees are explained", () => {
  assert.match(newickProblem(""), /empty/);
  assert.match(newickProblem("   "), /empty/);
  assert.match(newickProblem("hello"), /no branching/);
  assert.match(newickProblem("((A,B)"), /one "\(" is never closed/);
  assert.match(newickProblem("(((A,B)"), /2 "\(" are never closed/);
  assert.match(newickProblem("(A,B));"), /unexpected "\)" at character 6/);
  assert.match(newickProblem("('A,B);"), /quoted label is never closed/);
  assert.match(newickProblem("((A,B)[comment,C);"), /comment\] is never closed/);
  assert.match(newickProblem("(A,B); junk"), /text after the closing ";"/);
});
