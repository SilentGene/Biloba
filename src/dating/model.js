import { t } from "../i18nCore.js";
import { withoutRootingComment } from "../io/newick.js";
import { parseNewickTree, writeNewickTree } from "../io/newickText.js";
import { createDefaultSettings } from "../model/settings.js";

export const defaults = {
  model: "HKY85",
  clock: 2,
  seed: 137,
  burnin: 10000,
  frequency: 10,
  samples: 10000,
  shape: 2,
  rate: 20,
  gamma: false,
};
export const protein = (model) => model === "LG" || model === "WAG";
export const unit = 100; // Ma per PAML time unit, also the unit of the rate prior.
export function topology(tree) {
  if (tree.rooted === false) throw Error(t("Root the tree first"));
  const { root } = parseNewickTree(withoutRootingComment(tree.newick));
  const tips = [],
    seen = new Set(),
    nodes = [];
  function visit(n, depth) {
    n.depth = depth;
    if (!n.children.length) {
      if (!n.label || /[\r\t\n]/.test(n.label) || seen.has(n.label))
        throw Error(t("Missing or duplicate tip") + " · " + (n.label || ""));
      seen.add(n.label);
      tips.push(n.label);
      n.alias = "S" + tips.length;
      n.first = n.last = n.label;
      n.row = tips.length - 1;
    } else {
      if (n.children.length !== 2) throw Error(t("Resolve polytomies first"));
      n.key = "N" + (nodes.length + 1);
      nodes.push(n);
      const [a, b] = n.children;
      visit(a, depth + 1);
      visit(b, depth + 1);
      n.first = a.first;
      n.last = b.last;
      n.row = (a.row + b.row) / 2;
    }
  }
  visit(root, 0);
  if (tips.length < 3 || tips.length > 1025)
    throw Error(t("Select a rooted tree with 3–1,025 tips."));
  return { root, tips, nodes };
}
export function alignment(text, tips, model) {
  const lines = text
    .trim()
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const rows = new Map();
  const invalid = () =>
    Error(
      t("Use aligned FASTA or sequential PHYLIP with one sequence per tip."),
    );
  const exact = new Set(tips);
  function add(header, seq) {
    const name = exact.has(header) ? header : header.split(/\s+/)[0];
    if (!name || rows.has(name))
      throw Error(t("Missing or duplicate tip") + " · " + name);
    rows.set(name, seq.replace(/\s/g, "").toUpperCase());
  }
  if (lines[0]?.startsWith(">")) {
    let name,
      sequence = [];
    for (const line of lines) {
      if (line.startsWith(">")) {
        if (name != null) add(name, sequence.join(""));
        name = line.slice(1).trim();
        sequence = [];
      } else sequence.push(line);
    }
    add(name, sequence.join(""));
  } else {
    const header = lines.shift()?.match(/^(\d+)\s+(\d+)(?:\s+S)?$/i);
    if (!header) throw invalid();
    const size = +header[2];
    for (let i = 0; i < lines.length; i++) {
      const m = lines[i].match(/^(\S+)\s+(.+)$/);
      if (!m) throw invalid();
      let seq = m[2].replace(/\s/g, "");
      while (seq.length < size && i + 1 < lines.length)
        seq += lines[++i].replace(/\s/g, "");
      if (seq.length !== size) throw invalid();
      add(m[1], seq);
    }
    if (rows.size !== +header[1]) throw invalid();
  }
  const missing = tips.filter((x) => !rows.has(x)),
    extra = [...rows.keys()].filter((x) => !exact.has(x));
  if (missing.length || extra.length)
    throw Error(
      [
        missing.length
          ? t("Missing sequences") + " · " + missing.slice(0, 5).join(", ")
          : "",
        extra.length
          ? t("Unknown tips") + " · " + extra.slice(0, 5).join(", ")
          : "",
      ]
        .filter(Boolean)
        .join("\n"),
    );
  const sequences = tips.map((x) => rows.get(x));
  const aa = protein(model);
  const valid = aa ? /^[ARNDCQEGHILKMFPSTWYVX?-]+$/ : /^[ACGTURYSWKMBDHVN?-]+$/;
  for (const [i, seq] of sequences.entries()) {
    if (
      seq.length !== sequences[0].length ||
      !valid.test(seq) ||
      !(aa ? /[ARNDCQEGHILKMFPSTWYV]/ : /[ACGTU]/).test(seq)
    )
      throw Error(
        t("Check sequence type, characters and alignment length.") +
          " · " +
          tips[i],
      );
  }
  if (sequences.length * sequences[0].length > 100000000)
    throw Error(t("Alignment exceeds 100 million characters."));
  return aa ? sequences : sequences.map((s) => s.replaceAll("U", "T"));
}

export function requestFor(info, sequences, bounds, config) {
  const r = { ...config };
  for (const key of [
    "clock",
    "seed",
    "samples",
    "frequency",
    "burnin",
    "rate",
    "shape",
  ])
    r[key] = Number(config[key]);
  const integer = (x, a, b) => Number.isInteger(x) && x >= a && x <= b;
  if (
    !integer(r.seed, 1, 2e9) ||
    !integer(r.clock, 1, 3) ||
    !integer(r.samples, 100, 1e6) ||
    !integer(r.burnin, 1, 1e8) ||
    !integer(r.frequency, 1, 10000) ||
    r.samples * r.frequency + r.burnin > 2e9 ||
    ![r.shape, r.rate].every((n) => n >= 1e-6 && n <= 1e8)
  )
    throw Error(t("Check the MCMC settings and rate prior."));
  if (protein(config.model) && info.tips.length < 4)
    throw Error(t("Protein dating requires at least four tips."));
  let count = 0;
  const scaled = (v) =>
    (v / unit).toFixed(10).replace(/0+$/, "").replace(/\.$/, "");
  function encode(n, upper) {
    if (n.alias) return n.alias;
    const [a, b] = bounds[n.key] || [];
    const has = (a != null && a !== "") || (b != null && b !== "");
    let calibration = "";
    if (has || n === info.root) {
      const lo = Number(a),
        hi = Number(b);
      if (!(lo >= 0.000001 && lo < hi && hi <= 1e8 && lo < upper))
        throw Error(
          n.key +
            " · " +
            t(
              "Enter positive lower and upper ages consistent with the ancestors.",
            ),
        );
      if (++count > 200) throw Error(t("At most 200 calibrations."));
      upper = Math.min(upper, hi);
      calibration = " 'B(" + scaled(lo) + "," + scaled(hi) + ")'";
    }
    return (
      "(" +
      n.children.map((c) => encode(c, upper)).join(",") +
      ")" +
      calibration
    );
  }
  const tree = encode(info.root, Infinity) + ";";
  if (!sequences) throw Error(t("Choose an alignment"));
  return { ...r, names: info.tips, sequences, topology: tree };
}

// Use means from retained draws, not the rounded branch lengths in FigTree.
// Validate both PAML trees against the input before restoring the original labels.
export function timeResult(raw, info, request, source) {
  const bad = () => Error(t("Incomplete or inconsistent MCMCtree output."));
  const text = raw.fig.match(/\bUTREE\s+1\s*=\s*(\([\s\S]*?;)/i)?.[1];
  if (!text || !raw.numbered) throw bad();
  const fig = parseNewickTree(text),
    numbered = parseNewickTree(raw.numbered);
  const ages = {},
    used = new Set();
  function visit(n, f, k) {
    if (
      !f ||
      !k ||
      f.children.length !== n.children.length ||
      k.children.length !== n.children.length
    )
      throw bad();
    if (n.alias) {
      if (f.label !== n.alias || k.label.replace(/^\d+_/, "") !== n.alias)
        throw bad();
      return { label: n.label, children: [], age: 0 };
    }
    const age = raw.means["t_n" + k.label] * unit;
    const hpd = f.annotation?.["95%HPD"]?.map((x) => Number(x) * unit);
    if (
      used.has(k.label) ||
      !Number.isFinite(age) ||
      !hpd ||
      hpd.length !== 2 ||
      !(hpd[0] >= 0 && hpd[0] <= hpd[1] && Number.isFinite(hpd[1]))
    )
      throw bad();
    used.add(k.label);
    ages[n.key] = { age, hpd, parameter: "t_n" + k.label };
    const children = n.children.map((c, i) =>
      visit(c, f.children[i], k.children[i]),
    );
    for (const child of children) {
      child.branchLength = age - child.age;
      if (!(child.branchLength > 0)) throw bad();
    }
    return {
      children,
      age,
      annotation: { height_95_HPD: hpd },
      label: n.label,
    };
  }
  const root = visit(info.root, fig.root, numbered.root);
  if (used.size !== Object.keys(raw.means).length) throw bad();
  const newick = writeNewickTree({ root });
  const name = source.name + " · MCMCtree";
  const tree = { name, newick, rooted: true };
  const notes = [
    raw.version,
    source.name,
    "Ma · 1 PAML = " + unit + " Ma",
    request.model +
      (request.gamma ? " + Γ5" : "") +
      " · clock " +
      request.clock,
    "seed " +
      request.seed +
      " · burnin " +
      request.burnin +
      " · sampfreq " +
      request.frequency +
      " · nsample " +
      request.samples,
    "rgene_gamma " + request.shape + " " + request.rate + " 1",
    request.topology,
    ...request.names.map((v, i) => "S" + (i + 1) + "\t" + v),
  ].join("\n");
  const settings = {
    ...createDefaultSettings(),
    useBranchLengths: true,
    branchLengthsAreTime: "yes",
    timeUnit: "Ma",
    showTimeAxis: true,
    showScale: false,
    showNodeBars: true,
    nodeBarSource: "height_95_HPD",
    nodeLabelSource: "node-age",
    nodeLabelDecimals: 2,
    showBootstrap: true,
  };
  return {
    tree,
    ages,
    ess: raw.ess,
    directory: raw.directory,
    project: {
      trees: [tree],
      activeTree: 0,
      settings,
      datasets: [],
      legends: [],
      notes,
    },
  };
}

export function agesTsv(info, ages) {
  const cells = info.nodes.map((n) => {
    const { age, hpd, parameter } = ages[n.key];
    // Keep labels starting with a formula marker literal in spreadsheet readers.
    const literal = (s) => (/^[=+@-]/.test(s) ? "'" + s : s);
    return [
      n.key,
      parameter,
      literal(n.first),
      literal(n.last),
      age,
      ...hpd,
    ].join("\t");
  });
  return [
    "node\tparameter\tfirst_tip\tlast_tip\tposterior_mean_Ma\tHPD95_lower_Ma\tHPD95_upper_Ma",
    ...cells,
    "",
  ].join("\n");
}
