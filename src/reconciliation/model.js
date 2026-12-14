import { parseNewick } from "../io/newick.js";
import { t } from "../i18nCore.js";

export function walk(node, visit, depth = 0, parent = null) {
  visit(node, depth, parent);
  for (const c of node.children) walk(c, visit, depth + 1, node);
}

function inspect(tree, species, lca) {
  const root = parseNewick(tree.newick);
  const labels = new Set();
  if ((species || lca) && tree.rooted === false)
    throw Error(t("Root the tree first") + " · " + tree.name);
  walk(root, (n) => {
    if (n.children.length) {
      if (
        n.children.length !== 2 &&
        !(n === root && !species && !lca && n.children.length === 3)
      )
        throw Error(t("Resolve polytomies first") + " · " + tree.name);
    } else {
      if (!n.name || labels.has(n.name))
        throw Error(
          t("Missing or duplicate tip") + " · " + tree.name + " · " + n.name,
        );
      labels.add(n.name);
    }
  });
  return { root, labels };
}

function guess(gene, species) {
  if (species.has(gene)) return gene;
  for (let i = gene.length - 1; i > 0; i--)
    if (/[_|.:/-]/.test(gene[i]) && species.has(gene.slice(0, i)))
      return gene.slice(0, i);
}

// Dated ALE internally normalizes the root age to one. Do not feed it
// placeholder lengths or silently treat a substitution tree as a clock tree.
function clockHeight(root) {
  let min = Infinity,
    max = 0;
  function visit(node, distance) {
    if (node !== root && !(Number.isFinite(node.length) && node.length > 0))
      throw Error(
        t("Dated ALE needs positive branch lengths on the species tree."),
      );
    if (!node.children.length) {
      min = Math.min(min, distance);
      max = Math.max(max, distance);
    }
    for (const child of node.children) visit(child, distance + child.length);
  }
  visit(root, 0);
  if (!Number.isFinite(max) || max - min > max * 1e-5)
    throw Error(
      t("The species tree is not ultrametric.") +
        " (" +
        min +
        " – " +
        max +
        ")",
    );
  return max;
}

function encode(node, aliases, species = false, datedRoot = false) {
  const label = node.children.length
    ? "(" +
      node.children.map((n) => encode(n, aliases, species)).join(",") +
      ")"
    : aliases.get(node.name);
  if (datedRoot) return label;
  // ALE requires lengths on every species edge even in its default unscaled model.
  return label + (node.length > 0 ? ":" + node.length : species ? ":1" : "");
}

export function prepare(
  speciesTree,
  geneTree,
  tsv = "",
  lca = false,
  dated = false,
) {
  const s = inspect(speciesTree, true, lca),
    g = inspect(geneTree, false, lca);
  const height = dated ? clockHeight(s.root) : null;
  const links = new Map();
  for (const line of tsv.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const fields = line.split("\t").map((x) => x.trim());
    const [gene, species] = fields;
    if (
      fields.length !== 2 ||
      !s.labels.has(species) ||
      !g.labels.has(gene) ||
      links.has(gene)
    )
      throw Error(t("Invalid mapping row") + " · " + line);
    links.set(gene, species);
  }
  const missing = [];
  for (const gene of g.labels)
    if (!links.has(gene)) {
      const species = guess(gene, s.labels);
      if (species) links.set(gene, species);
      else missing.push(gene);
    }
  if (missing.length)
    throw Error(
      t("Unmapped genes") +
        " (" +
        missing.length +
        ") · " +
        missing.slice(0, 8).join(", "),
    );
  // ALE splits labels at underscores. Use reversible, collision-free aliases even for GTDB names.
  const speciesIds = new Map([...s.labels].map((x, i) => [x, "S" + (i + 1)]));
  const geneIds = new Map(
    [...g.labels].map((x, i) => [
      x,
      speciesIds.get(links.get(x)) + "_G" + (i + 1),
    ]),
  );
  const reverse = (map) =>
    Object.fromEntries([...map].map(([name, id]) => [id, name]));
  return {
    species: s.root,
    height,
    genes: g.root,
    links,
    aliases: { species: reverse(speciesIds), genes: reverse(geneIds) },
    input: {
      species: encode(s.root, speciesIds, true, dated) + ";",
      genes: encode(g.root, geneIds) + ";",
    },
  };
}

// Rooted binary LCA reconciliation. Losses are counted below the family origin only.
export function reconcileLca(pair) {
  const parent = new Map(),
    depth = new Map(),
    byName = new Map();
  walk(pair.species, (n, d, p) => {
    depth.set(n, d);
    parent.set(n, p);
    if (!n.children.length) byName.set(n.name, n);
  });
  const events = {},
    totals = { D: 0, L: 0, S: 0 };
  function visit(n) {
    if (!n.children.length) return byName.get(pair.links.get(n.name));
    const [a, b] = n.children.map(visit);
    let x = a,
      y = b;
    while (depth.get(x) > depth.get(y)) x = parent.get(x);
    while (depth.get(y) > depth.get(x)) y = parent.get(y);
    while (x !== y) {
      x = parent.get(x);
      y = parent.get(y);
    }
    const event = x === a || x === b ? "D" : "S";
    const losses =
      depth.get(a) + depth.get(b) - 2 * depth.get(x) - (event === "D" ? 0 : 2);
    totals[event]++;
    totals.L += losses;
    events[n.id] = { event, losses, speciesNode: x.id };
    return x;
  }
  visit(pair.genes);
  return { method: "LCA", events, totals };
}

function invalid() {
  return Error(t("Invalid ALE output"));
}
// Dated .Ts records list an exit followed by an arrival. An arrival with
// no named donor (or branch -1) must not be assigned to a sampled species.
function datedTransfers(source, branches, count) {
  const totals = new Map();
  for (const line of source.split(/\r?\n/)) {
    const token = line.trim();
    if (
      !token ||
      token.startsWith("#") ||
      token.startsWith(";#") ||
      token.startsWith("D|")
    )
      continue;
    const [start, ...ends] = token.split(">");
    if (!ends.length || (start && !start.startsWith("T|"))) throw invalid();
    let donor = start ? start.split("|")[3] : "-1";
    for (const end of ends) {
      const recipient = end.split("|")[2];
      const label = (id) => (id === "-1" ? "?" : branches[id]);
      if (!label(recipient) || !label(donor)) throw invalid();
      const key = donor + ">" + recipient;
      if (!totals.has(key))
        totals.set(key, { from: label(donor), to: label(recipient), n: 0 });
      totals.get(key).n++;
      donor = recipient;
    }
  }
  return [...totals.values()]
    .map(({ from, to, n }) => ({ from, to, mean: n / count }))
    .sort((a, b) => b.mean - a.mean);
}

export function parseAle(raw, pair, expected) {
  const { rec, transfers } = raw;
  const dated = /^#ALEml using ALE /m.test(rec);
  if (Boolean(pair.height) !== dated) throw invalid();
  const species = rec.match(/^S:\s*(\(.+;)/m)?.[1];
  const logL = Number(rec.match(/^>logl:\s*(\S+)/m)?.[1]);
  const rates = rec
    .match(/^ML[ \t]+(.+)$/m)?.[1]
    .trim()
    .split(/\s+/)
    .slice(0, 3)
    .map(Number);
  const values = rec
    .match(/^Total[ \t]+(.+)$/m)?.[1]
    .trim()
    .split(/\s+/)
    .slice(0, 4)
    .map(Number);
  const samples = rec
    .split(/\r?\n/)
    .map((x) => x.trim())
    .filter((x) => x.startsWith("(") && x.endsWith(";"));
  if (
    !species ||
    !samples.length ||
    samples.length !== expected ||
    rates?.length !== 3 ||
    values?.length !== 4 ||
    ![logL, ...rates, ...values].every(Number.isFinite)
  )
    throw invalid();
  const [D, T, L, S] = values;
  const branches = {};
  walk(parseNewick(species), (n) => {
    branches[n.name] = n.children.length
      ? "#" + n.name
      : pair.aliases.species[n.name];
  });
  const rows = dated
    ? datedTransfers(transfers, branches, expected)
    : transfers
        .split(/\r?\n/)
        .filter((x) => x.trim() && !x.startsWith("#"))
        .map((line) => {
          const [a, b, count] = line.trim().split(/\s+/);
          const label = (id) => branches[id?.split("(")[0]];
          if (!label(a) || !label(b) || !Number.isFinite(Number(count)))
            throw invalid();
          return { from: label(a), to: label(b), mean: Number(count) };
        })
        .sort((a, b) => b.mean - a.mean);
  return {
    method: dated ? "ALEml" : "ALE",
    dated,
    version: rec.match(/using ALE v([\d.]+)/)?.[1],
    logL,
    rates,
    totals: { D, T, L, S },
    species,
    samples,
    rows,
    raw,
  };
}

// Show the sampled topology including transfers followed by loss on a lineage.
// A path linking tips is always a mapping, never a transfer.
export function viewSample(pair, result, index = 0) {
  if (!result) return pair;
  if (result.method === "LCA") return { ...pair, events: result.events };
  const genes = parseNewick(result.samples[index]),
    species = parseNewick(result.species);
  const events = {},
    seen = new Set();
  for (const [root, dict] of [
    [genes, pair.aliases.genes],
    [species, pair.aliases.species],
  ]) {
    walk(root, (n) => {
      const datedGene = result.dated && root === genes;
      const id = datedGene
        ? n.name.match(/^S\d+_G\d+/)?.[0] || ""
        : n.name.split(".")[0];
      const annotations = n.name.slice(id.length).split(".").filter(Boolean);
      if (!n.children.length) {
        if (!Object.hasOwn(dict, id) || seen.has(id)) throw invalid();
        seen.add(id);
        n.name = dict[id];
      } else if (root === species) n.branch = "#" + id;
      if (root === genes) {
        // In .ml_rec T@ is an exit and @ (or Tb@) the arrival. Count
        // each transfer once at the arrival, including unsampled donors.
        const event = datedGene
          ? [...annotations.join(".").matchAll(/(D|T|Tb)?@/g)]
              .filter((m) => m[1] !== "T")
              .map((m) => (m[1] === "D" ? "D" : "T"))
              .join("")
          : annotations
              .filter((a) => /^[DT]@/.test(a))
              .map((a) => a[0])
              .join("");
        if (event)
          events[n.id] = {
            event,
            detail: annotations
              .join(" · ")
              .replace(/S\d+/g, (s) => pair.aliases.species[s] || s),
          };
      }
    });
  }
  if (
    seen.size !==
    Object.keys(pair.aliases.genes).length +
      Object.keys(pair.aliases.species).length
  )
    throw invalid();
  return { ...pair, genes, species, events };
}

// Keep each clade intact. At a fork, prefer the order with fewer inverted tip pairs.
// Ties preserve the source order. Equal ranks represent copies in the same species.
export function untangle(view) {
  const rank = new Map();
  walk(view.species, (n) => {
    if (!n.children.length) rank.set(n.name, rank.size);
  });
  function visit(node) {
    if (!node.children.length)
      return { node, ranks: [rank.get(view.links.get(node.name))] };
    const sub = node.children.map(visit);
    function cost(a, b) {
      let j = 0,
        total = 0;
      for (const r of a.ranks) {
        while (j < b.ranks.length && b.ranks[j] < r) j++;
        total += j;
      }
      return total;
    }
    const orders =
      sub.length === 2
        ? [
            [0, 1],
            [1, 0],
          ]
        : [
            [0, 1, 2],
            [0, 2, 1],
            [1, 0, 2],
            [1, 2, 0],
            [2, 0, 1],
            [2, 1, 0],
          ];
    const scores = orders.map((order) =>
      order.reduce(
        (sum, i, k) =>
          sum +
          order.slice(k + 1).reduce((n, j) => n + cost(sub[i], sub[j]), 0),
        0,
      ),
    );
    const children = orders[scores.indexOf(Math.min(...scores))].map(
      (i) => sub[i].node,
    );
    return {
      node: { ...node, children },
      ranks: sub.flatMap((c) => c.ranks).sort((a, b) => a - b),
    };
  }
  return { ...view, genes: visit(view.genes).node };
}
