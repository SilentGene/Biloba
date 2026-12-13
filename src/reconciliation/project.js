import { t } from "../i18nCore.js";
import { parseNewick, withoutRootingComment } from "../io/newick.js";
import {
  nodeName,
  nodeSupport,
  parseNewickTree,
  writeNewickTree,
} from "../io/newickText.js";
import { createNodeRefs } from "../io/nodeRefs.js";
import { datasetFromProjectContent } from "../io/project.js";
import { tomlTextBlock } from "../datasets/toml.js";
import { looksLikeLabelPattern } from "../datasets/matching.js";
import { createDefaultSettings } from "../model/settings.js";
import { walk } from "./model.js";

export const eventColor = { D: "#964793", T: "#cc570f", S: "#247b6b" };

// Match species clades by their children. ALE may rotate them, rescale a
// clock tree or fill missing lengths. Keep the input's actual branch data.
function speciesSource(source, root) {
  const tips = new Map(),
    parents = new Map();
  walk(source.root, (n, _, parent) => {
    if (!n.children.length) tips.set(n.label, n);
    if (parent) parents.set(n, parent);
  });
  const nodes = new Map();
  function match(n) {
    const children = n.children.map(match);
    const original = children.length
      ? parents.get(children[0])
      : tips.get(n.name);
    if (
      !original ||
      children.length !== original.children.length ||
      children.some((c) => parents.get(c) !== original)
    )
      throw Error(t("Invalid ALE output"));
    nodes.set(n.id, original);
    return original;
  }
  if (match(root) !== source.root) throw Error(t("Invalid ALE output"));
  return nodes;
}

function exportTree(view, tree, side, sample) {
  const root = side ? view.genes : view.species;
  const source = parseNewickTree(
    withoutRootingComment(side && sample ? sample : tree.newick),
  );
  const original = !side && sample ? speciesSource(source, root) : null;
  function copy(n) {
    const raw = original
      ? original.get(n.id)
      : source.getNode(Number(n.id.slice(2)));
    const sampledGene = side && sample;
    const annotation = sampledGene ? {} : { ...raw.annotation };
    const event = side && view.events[n.id];
    if (event) {
      annotation.reconciliation = event.event;
      if (event.losses != null) annotation.losses = event.losses;
    }
    let label = n.name;
    if (n.children.length) {
      const support = !sampledGene ? nodeSupport(raw) : undefined;
      if (support !== undefined) annotation.support = support;
      label = [sampledGene ? "" : nodeName(raw), n.branch, event?.event]
        .filter(Boolean)
        .join(" · ");
    }
    return {
      label,
      annotation,
      branchLength: raw.branchLength,
      children: n.children.map(copy),
    };
  }
  const name = [side ? t("Gene tree") : t("Species tree"), tree.name]
    .filter(Boolean)
    .join(" · ");
  return { name, rooted: true, newick: writeNewickTree({ root: copy(root) }) };
}

function addDataset(datasets, type, name, header, rows) {
  if (!rows.length) return;
  const data = [header, ...rows].map((row) => row.join("\t")).join("\n");
  datasets.push(
    datasetFromProjectContent(
      [
        "[[dataset." + type + "]]",
        "name = " + JSON.stringify(name),
        'sep = "\\t"',
        "data = " + tomlTextBlock(data),
      ].join("\n"),
      datasets.length,
    ),
  );
}

// Projects share datasets across their trees. Do not put a gene marker on
// the species tree when the same names occur on both sides.
function token(ref, otherTips, fallback) {
  if (
    !Array.isArray(ref) ||
    ref.some(
      (x) =>
        /[|\t\r\n]/.test(x) ||
        /^n-\d+$/.test(x) ||
        looksLikeLabelPattern(x) ||
        x !== x.trim(),
    )
  )
    return fallback;
  if (otherTips && ref.every((x) => otherTips.has(x))) return null;
  return ref.join("|");
}

export function reconciliationProject({
  trees,
  view,
  result,
  index,
  styles,
  only = null,
}) {
  const sides = only == null ? [0, 1] : [only];
  const sample = result.samples?.[index];
  if (result.samples && !sample) throw Error(t("Invalid ALE output"));
  const datasets = [],
    branches = [],
    labels = [],
    rotations = [];
  const markers = { D: [], T: [], S: [] };
  const names = {
    D: t("Duplication"),
    T: t("Transfer"),
    S: t("Speciation"),
    L: t("Loss"),
  };
  const notes = [
    [
      result.method,
      result.version,
      result.dated && "Dated",
      result.request?.sampler,
    ]
      .filter(Boolean)
      .join(" · "),
    sample && t("Sample") + " " + (index + 1) + " / " + result.samples.length,
    sample &&
      "log L " + result.logL + "   δ / τ / λ   " + result.rates.join(" / "),
    (sample ? t("Mean") + "   " : "") +
      Object.entries(result.totals)
        .map(([k, v]) => names[k] + " " + v)
        .join("   "),
    t("Tip mapping"),
    ...Array.from(view.links, ([gene, species]) => gene + "\t" + species),
  ].filter(Boolean);
  const exported = sides.map((side) => {
    const tree = exportTree(view, trees[side], side, sample);
    const root = side ? view.genes : view.species;
    const other =
      only == null
        ? new Set(side ? view.links.values() : view.links.keys())
        : null;
    // Include species with no corresponding gene, too.
    if (other && side)
      walk(view.species, (n) => {
        if (!n.children.length) other.add(n.name);
      });
    const refs = createNodeRefs(root);
    const parsed = parseNewick(tree.newick);
    const savedRefs = createNodeRefs(parsed);
    const byId = new Map();
    walk(parsed, (n) => byId.set(n.id, n));
    let next = 0;
    function visit(n) {
      const children = n.children.map(visit);
      const id = "n-" + next++;
      const ref = refs.toRef(n.id);
      const key = token(ref, other, only == null ? null : id);
      // Biloba ladderises when parsing. Restore rotations made by Reduce crossings.
      if (
        children.length === 2 &&
        byId.get(id).children[0].id !== children[0]
      ) {
        const rotation = savedRefs.toRef(id);
        if (!other || !rotation.every((x) => other.has(x)))
          rotations.push(rotation);
      }
      const event = side && view.events[n.id];
      if (event) {
        notes.push(
          [
            event.event,
            ...ref,
            event.detail,
            event.losses != null ? "L × " + event.losses : "",
          ]
            .filter(Boolean)
            .join("\t"),
        );
        const k = event.event[0];
        if (key)
          markers[k].push([key, 7, "Circle", eventColor[k], "#ffffff", 1]);
      }
      if (n === root && key && other) {
        const style = styles[side];
        branches.push([key, style.color, style.stroke, "clade"]);
        labels.push([key, style.size, style.color]);
      }
      return id;
    }
    if (side) notes.push(t("Gene tree") + " · D / T / S");
    visit(root);
    return tree;
  });
  if (result.rows?.length) {
    notes.push(t("Transfers per sample"));
    for (const r of result.rows) notes.push([r.from, r.to, r.mean].join("\t"));
  }
  addDataset(
    datasets,
    "branch",
    t("Branches"),
    ["id", "color", "width", "scope"],
    branches,
  );
  addDataset(
    datasets,
    "leaf_label",
    t("Leaf labels"),
    ["id", "font_size", "font_color"],
    labels,
  );
  for (const [k, rows] of Object.entries(markers))
    addDataset(
      datasets,
      "node",
      k + " · " + names[k],
      ["id", "node_size", "shape", "fill", "border_color", "border_width"],
      rows,
    );
  const style = styles[only ?? 0];
  return {
    trees: exported,
    activeTree: 0,
    datasets,
    legends: [],
    rotatedNodes: rotations,
    notes: notes.join("\n"),
    settings: {
      ...createDefaultSettings(),
      leafSorting: "not-sorted",
      nodeLabelSource: "original",
      branchColor: style.color,
      branchWidth: branches.length ? 1 : style.stroke,
      labelColor: style.color,
      labelSize: style.size,
      useBranchLengths: only === 0 && !!view.height,
      showScale: only === 0 && !!view.height,
    },
  };
}
