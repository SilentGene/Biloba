import test from "node:test";
import assert from "node:assert/strict";
import { gzipSync, gunzipSync } from "node:zlib";
import { archiveText, libraryInfo, projectInfo } from "../src/library/project.js";
import { unpackVersions, checkpoint } from "../src/library/versions.js";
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
