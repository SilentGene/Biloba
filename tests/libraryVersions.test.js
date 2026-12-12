import test from "node:test";
import assert from "node:assert/strict";
import { gzipSync, gunzipSync } from "node:zlib";
import { archiveText, archiveWithHistory, catalogInfo, planTreeDeletion, libraryInfo, projectInfo } from "../src/library/project.js";
import { unpackVersions, checkpoint, editVersion } from "../src/library/versions.js";
import { projectToToml, readProjectToml } from "../src/io/projectFile.js";
import { drawScaleBar } from "../src/render/scene/scaleBar.js";

test("a BBA carries independent checkpoints and an ordinary current project", () => {
  const project = {
    trees: [{ name: "Cyc2", rooted: true, newick: "(A:1,B:2);" }],
    activeTree: 0,
    datasets: [],
    settings: {},
    notes: "original",
  };
  const info = projectInfo(project);
  const body = projectToToml(project);
  const old = archiveText(project, info);
  assert.deepEqual(unpackVersions(old), { versions: [], body });
  const v1 = checkpoint(body, info, '对照 "A"');
  project.notes = "second";
  const v2 = checkpoint(projectToToml(project), info, "B");
  project.trees[0].name = "Cyc2 edited";
  const archive = archiveText(project, projectInfo(project, info), [v1, v2]);
  const text = gunzipSync(gzipSync(archive)).toString();
  assert.deepEqual(
    libraryInfo(text).versions.map((v) => v.name),
    [v1.name, "B"],
  );
  const opened = unpackVersions(text);
  assert.equal(readProjectToml(opened.body).trees[0].name, "Cyc2 edited");
  assert.equal(readProjectToml(opened.versions[0].text).notes, "original");
  assert.equal(readProjectToml(opened.versions[1].text).notes, "second");
  assert.equal(readProjectToml(text).trees[0].name, "Cyc2 edited");
});

test("the displayed ruler length follows viewport zoom in both directions", () => {
  for (const scale of [0.25, 1, 2.5]) {
    const [line] = drawScaleBar({
      length: 84,
      scale,
      value: 0.2,
      branchWidth: 1,
      createText: () => null,
      createLine: (from, to) => to[0] - from[0],
    });
    assert.equal(line, 84 * scale);
  }
});

test("renaming and deleting by ID preserve the current body and other snapshots, even with duplicate names", () => {
  const project = {
    trees: [{ name: "Tree", newick: "(A:1,B:2);" }],
    activeTree: 0, datasets: [], settings: {}, notes: "saved",
  };
  const info = projectInfo(project);
  const body = projectToToml(project) + "\n# preserve unknown fields and comments\n";
  const a = checkpoint(body, info, "same");
  const b = checkpoint(projectToToml({ ...project, notes: "different" }), info, "same");
  const versions = [a, b];
  const renamed = editVersion(versions, b.id, { type: "rename", name: '  对照 "A"  ' });
  assert.deepEqual(renamed, [a, { ...b, name: '对照 "A"' }]);
  assert.equal(b.name, "same");
  const remaining = editVersion(renamed, a.id, { type: "delete" });
  const content = gunzipSync(gzipSync(archiveWithHistory(body, info, remaining))).toString();
  assert.deepEqual(unpackVersions(content), { versions: [renamed[1]], body });
  assert.deepEqual(libraryInfo(content).versions, [{ id: b.id, name: renamed[1].name, date: b.date }]);
  const last = archiveWithHistory(body, libraryInfo(content), editVersion(remaining, b.id, { type: "delete" }));
  assert.deepEqual(unpackVersions(last), { versions: [], body });
  assert.deepEqual(libraryInfo(last).versions, []);
  assert.equal(readProjectToml(last).notes, "saved");
});

test("history edits reject missing and ambiguous IDs, blank names and unknown actions", () => {
  const v = { id: "one", name: "original" };
  assert.throws(() => editVersion([v], "missing", { type: "delete" }));
  assert.throws(() => editVersion([v, v], v.id, { type: "delete" }));
  assert.throws(() => editVersion([v], v.id, { type: "rename", name: "   " }));
  assert.throws(() => editVersion([v], v.id, { type: "unknown" }));
});

test("removing a library tree keeps the other descriptions, shared data and project snapshots", () => {
  const project = readProjectToml(`notes = "shared notes"
[trees]
First = '(A,B);'
Second = '(C,D);'
Third = '(E,F);'

[[dataset.heatmap]]
name = "Abundance"
sep = ','
data = """
id,S1
C,123
E,456
"""
`);
  const info = projectInfo(project);
  info.trees.forEach((tree) => { tree.description = "About " + tree.name; });
  const versions = [checkpoint(projectToToml(project), info, "Before")];
  const result = planTreeDeletion({ info }, 1, project, versions);
  assert.equal(result.trash, false);
  const output = unpackVersions(result.content);
  const kept = readProjectToml(output.body);
  assert.deepEqual(kept.trees.map((tree) => tree.name), ["First", "Third"]);
  assert.equal(kept.notes, "shared notes");
  assert.match(output.body, /C\s*[,\t ]\s*123/);
  assert.match(output.body, /E\s*[,\t ]\s*456/);
  assert.deepEqual(output.versions, versions);
  assert.deepEqual(libraryInfo(result.content).trees.map((tree) => tree.description), ["About First", "About Third"]);
  assert.equal(project.trees.length, 3);
});

test("only a matching single-tree entry can send its file to Trash", () => {
  const project = readProjectToml("[trees]\nExample = '(A,B);'\n");
  const info = projectInfo(project);
  assert.deepEqual(planTreeDeletion({ info }, 0, project, []), { trash: true });
  assert.throws(() => planTreeDeletion({ info }, 1, project, []));
  assert.throws(() => planTreeDeletion({ info }, 0, { trees: [{ name: "Other" }] }, []));
  assert.throws(() => planTreeDeletion({ info }, 0, { trees: [...project.trees, ...project.trees] }, []));
});

test("the library counts root, internal nodes and tips for each tree", () => {
  const project = readProjectToml("[trees]\nA = '(a,(b,c));'\nB = '(a,b,c,d,e);'\n");
  const info = projectInfo(project);
  assert.deepEqual(info.trees.map((tree) => tree.nodes), [5, 6]);
  const saved = libraryInfo(archiveText(project, info));
  assert.deepEqual(saved.trees.map((tree) => tree.nodes), [5, 6]);
  assert.deepEqual(saved.trees.map((tree) => tree.branches), [4, 5]);
});

test("legacy library headers count the root without rewriting the BBA or adding it twice", () => {
  const info = libraryInfo("biloba_library = { version = 1, types = [], trees = [{ branches = 0 }, { branches = 6 }, { nodes = 7, branches = 6 }, {}] }\n");
  assert.deepEqual(info.trees.map((tree) => tree.nodes), [1, 7, 7, undefined]);
});

test("the library reports tips, not total nodes, without opening current-format archives", async () => {
  const project = readProjectToml("[trees]\nBinary = '(a,(b,c)95);'\nStar = '(a,b,c,d);'\n");
  const header = archiveText(project, projectInfo(project)).split("\n")[0];
  const info = await catalogInfo({ header }, () => assert.fail("unexpected full read"));
  assert.deepEqual(info.trees.map(({ leaves, nodes }) => [leaves, nodes]), [[3, 5], [4, 5]]);
});

test("old BBA files count tips from each current tree while keeping metadata and ignoring history", async () => {
  const project = readProjectToml("[trees]\nA = '(a,(b,c));'\nB = '(a,b,c,d);'\n");
  const info = projectInfo(project);
  info.trees.forEach((tree) => { delete tree.leaves; });
  delete info.trees[0].nodes;
  info.trees[1].description = "shared study";
  const version = checkpoint("[trees]\nA = '(a,b);'\n", info, "old");
  const content = archiveText(project, info, [version]);
  const entry = { header: content.split("\n")[0], rel: "folder/old.bba", revision: "v1" };
  const result = await catalogInfo(entry, async () => ({ content, revision: "v1" }));
  assert.deepEqual(result.trees.map((tree) => tree.leaves), [3, 4]);
  assert.equal(result.trees[1].description, "shared study");
  assert.equal(result.versions[0].name, "old");
  assert.equal(result.modified, info.modified);
  await assert.rejects(catalogInfo(entry, async () => ({ content, revision: "v2" })));
});
