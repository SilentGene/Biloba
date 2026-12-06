import test from "node:test";
import assert from "node:assert/strict";
import {
  gitHubPath,
  isGitHubPath,
  isOpenableRepoFile,
  joinRepoPath,
  parentRepoFolder,
  parseGitHubPath,
  projectFileNameForRepo,
  repoFolderName
} from "../src/io/githubPaths.js";
import { abbreviateRecentFolderPath, normalizeRecentFiles } from "../src/io/recentFiles.js";

test("GitHub file paths round-trip", () => {
  const path = gitHubPath("octocat/trees", "/projects/Fig 3.biloba.toml");
  assert.equal(path, "github:octocat/trees/projects/Fig 3.biloba.toml");
  assert.ok(isGitHubPath(path));
  assert.deepEqual(parseGitHubPath(path), { repo: "octocat/trees", path: "projects/Fig 3.biloba.toml" });
});

test("local paths are not GitHub paths", () => {
  for (const path of ["C:\\trees\\a.toml", "/home/me/a.toml", "github", "github:octocat", "github:octocat/trees", "github:octocat/trees/"]) {
    assert.equal(parseGitHubPath(path), null, path);
  }
  assert.equal(isGitHubPath("C:\\github:x"), false);
  assert.equal(isGitHubPath(null), false);
});

test("repository folders join and go up", () => {
  assert.equal(joinRepoPath("", "a.toml"), "a.toml");
  assert.equal(joinRepoPath("/x/y/", "a.toml"), "x/y/a.toml");
  assert.equal(parentRepoFolder("x/y"), "x");
  assert.equal(parentRepoFolder("x"), "");
});

test("project file names get the project extension and refuse bad names", () => {
  assert.equal(projectFileNameForRepo("Fig3"), "Fig3.biloba.toml");
  assert.equal(projectFileNameForRepo(" sub/Fig3.toml "), "sub/Fig3.toml");
  for (const name of ["", "  ", "../a", "a//b", "a:b", "dir/", "a?.toml"]) {
    assert.equal(projectFileNameForRepo(name), null, name);
  }
});

test("only files Biloba can open are listed", () => {
  assert.ok(isOpenableRepoFile("tree.NWK"));
  assert.ok(isOpenableRepoFile("project.biloba.toml"));
  assert.equal(isOpenableRepoFile("README.md"), false);
});

test("GitHub files work in the recent files list", () => {
  const path = gitHubPath("octocat/trees", "a/b.toml");
  const [item] = normalizeRecentFiles([{ path }]);
  assert.equal(item.name, "b.toml");
  assert.equal(item.type, "toml");
  assert.equal(abbreviateRecentFolderPath(path), "github:octocat/trees/a");
});

test("new folder names are single, usable path segments", () => {
  assert.equal(repoFolderName("  2026 papers "), "2026 papers");
  assert.equal(repoFolderName("系统发育"), "系统发育");
  for (const name of ["", "  ", ".", "..", "a/b", "a\\b", "a:b", "what?", "tab\there"]) {
    assert.equal(repoFolderName(name), null, name);
  }
});
