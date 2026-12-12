import test from "node:test";
import assert from "node:assert/strict";
import { gzipSync, gunzipSync } from "node:zlib";
import { archiveText, archiveWithHistory, libraryInfo, projectInfo } from "../src/library/project.js";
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
