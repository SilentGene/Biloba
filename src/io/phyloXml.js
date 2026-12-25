import { read } from "phylojs";
import { isSupportText } from "./newickText.js";
import { treeXmlForReader } from "./treeXml.js";

const phylogenyTag = /<phylogeny(?=[\s/>])[^>]*>/g;
const rootedAttribute = /\srooted\s*=\s*(["'])\s*(.*?)\s*\1/;

/**
 * The trees of phyloXML text, each with its name and whether it is marked rooted (null: not marked).
 * phylojs skips phylogenies marked rooted="false", so the marks are read here and taken out first.
 * @param {string} text
 * @returns {{ name: string, rooted: boolean | null, tree: any }[]}
 */
export function readPhyloXmlTrees(text) {
  const marks = [];
  const readable = treeXmlForReader(text, "phyloxml")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(phylogenyTag, (tag) => {
      const value = rootedAttribute.exec(tag)?.[2].toLowerCase();
      marks.push(value === undefined ? null : value === "true" || value === "1");
      return tag.replace(rootedAttribute, "");
    });
  return read(readable, "phyloxml").map((tree, index) => {
    const name = withoutPhylogenyNode(tree);
    tree.applyPreOrder(confidenceAsSupport);
    return { name, rooted: marks[index] ?? null, tree };
  });
}

// phylojs makes the <phylogeny> element itself a node above the root clade. The root clade becomes
// the root here, or every save would add a level. Bare levels between them, which Biloba up to
// 0.7.0 added that way, go too. Returns the phylogeny's name.
function withoutPhylogenyNode(tree) {
  const name = tree.root.label || "";
  let root = tree.root;
  if (root.children.length === 1) root = root.children[0];
  while (root.children.length === 1 && root.children[0].children.length && isBare(root)) root = root.children[0];
  root.parent = undefined;
  tree.root = root;
  return name;
}

// phylojs keeps <confidence type="bootstrap"> as an attribute `confidence_bootstrap`. A clade's first
// one that is a support value becomes its support; others, and those of tips, stay attributes.
function confidenceAsSupport(node) {
  if (!node.children.length) return;
  const key = Object.keys(node.annotation).find((name) => (
    name.startsWith("confidence_") && isSupportText(node.annotation[name])
  ));
  if (!key) return;
  const { [key]: support, ...others } = node.annotation;
  node.annotation = { ...others, support: support.trim() };
}

function isBare(node) {
  return !node.label && node.branchLength === undefined && !Object.keys(node.annotation || {}).length;
}
