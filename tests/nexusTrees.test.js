import test from "node:test";
import assert from "node:assert/strict";
import { convertTreeFileToTabs } from "../src/io/newick.js";
import { readNexusTrees } from "../src/io/nexusTrees.js";

const open = (content) => convertTreeFileToTabs({ name: "trees.nex", path: "/data/trees.nex", content }, "nexus")
  .map(({ name, rooted, newick }) => ({ name, rooted, newick }));

test("Nexus trees keep their names and [&R] / [&U] marks", () => {
  const tabs = open(`#NEXUS
begin trees;
  tree first = [&R] ((A:1,B:1):1,(C:1,D:1):1);
  tree second = [&U] ((A:1,B:1):1,(C:1,D:1):1);
  tree third = (A:1,B:1,(C:1,D:1):1);
  tree fourth = ((A:1,B:1):1,(C:1,D:1):1);
end;`);
  assert.deepEqual(tabs.map((tab) => tab.name), ["first", "second", "third", "fourth"]);
  // A mark wins; without one a root with two children is rooted.
  assert.deepEqual(tabs.map((tab) => tab.rooted), [true, false, false, true]);
});

test("Nexus tree names may be quoted, starred or follow other comments; UTREE is unrooted", () => {
  const trees = readNexusTrees(`#NEXUS
[ a comment; with a semicolon ]
BEGIN TREES;
  TREE * 'it''s; second' = [&lnP=-3] [&R] ((A,B),(C,D));
  UTREE plain_name = ((A,B),(C,D));
END;`);
  assert.deepEqual(trees.map(({ name, rooted }) => ({ name, rooted })), [
    { name: "it's; second", rooted: true },
    { name: "plain_name", rooted: false }
  ]);
});

test("TRANSLATE tables anywhere in the trees block replace tip numbers", () => {
  const tabs = open(`#NEXUS
begin taxa;
  dimensions ntax=4;
  taxlabels A B 'C x' D;
end;
BEGIN TREES;
  TRANSLATE
    1 A,
    2 B,
    3 'C x',
    4 D;
  tree one = [&R] ((1:1,2:1):1,(3:1,4:1):1);
  tree two = [&R] ((1:1,3:1):1,(2:1,4:1):1);
END;`);
  assert.equal(tabs.length, 2);
  assert.equal(tabs[0].newick, "((A:1,B:1):1,('C x':1,D:1):1);");
  assert.equal(tabs[1].newick, "((A:1,'C x':1):1,(B:1,D:1):1);");
});

test("support values and annotations in Nexus trees are read like Newick", () => {
  const [tab] = open(`#NEXUS
begin trees;
  tree t1 = ((A:1,B:1)95:1,(C:1,D:1)[&support=80]:1);
end;`);
  assert.match(tab.newick, /95/);
  assert.match(tab.newick, /80/);
});

test("a file with no trees block has no trees", () => {
  assert.deepEqual(readNexusTrees("#NEXUS\nbegin taxa; dimensions ntax=2; end;"), []);
  assert.throws(() => open("#NEXUS\nbegin taxa; end;"), /No nexus tree found/);
});
