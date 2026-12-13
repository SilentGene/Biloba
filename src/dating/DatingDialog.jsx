import { useEffect, useMemo, useRef, useState } from "react";
import { Modal } from "antd";
import {
  Clock3,
  FileUp,
  FolderOpen,
  GitMerge,
  Play,
  Trash2,
} from "lucide-react";
import { useLanguage } from "../i18n.jsx";
import { archiveText, projectInfo, stem } from "../library/project.js";
import {
  defaults,
  protein,
  topology,
  alignment,
  requestFor,
  timeResult,
  agesTsv,
  unit,
} from "./model.js";
import demo from "./example.fa?raw";
import "./dating.css";

const fmt = (x) => Number(x.toPrecision(5));
const range = (values) => values.map(fmt).join(" – ");
const describe = (n) => n.key + " · " + n.first + " ↔ " + n.last;
function checked(fn) {
  try {
    return { value: fn() };
  } catch (e) {
    return { error: e.message };
  }
}
function Timer() {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const start = Date.now();
    const id = setInterval(
      () => setElapsed(Math.floor((Date.now() - start) / 1000)),
      1000,
    );
    return () => clearInterval(id);
  }, []);
  return (
    <span>
      MCMCtree · {Math.floor(elapsed / 60)}:
      {String(elapsed % 60).padStart(2, "0")}
    </span>
  );
}
function Plot({ info, bounds, active, select, ages }) {
  const labels = info.tips;
  const pitch = Math.max(30, 175 / (labels.length - 1)),
    bottom = 28 + (labels.length - 1) * pitch;
  const width = 510 + Math.max(134, ...labels.map((s) => s.length * 12));
  const scale = ages
    ? Math.max(...Object.values(ages).map((v) => v.hpd[1]), ages.N1.age)
    : Math.max(...info.nodes.map((n) => n.depth)) + 1;
  const x = (n) =>
    n.alias
      ? 492
      : 42 + 450 * (ages ? 1 - ages[n.key].age / scale : n.depth / scale);
  const y = (n) => 28 + n.row * pitch;
  return (
    <div className="dt-plot">
      <svg
        viewBox={`0 0 ${width} ${bottom + 57}`}
        style={{
          minWidth: width,
          width: "100%",
          maxWidth: width * 1.5,
          minHeight: bottom + 57,
          maxHeight: "100%",
        }}
        xmlns="http://www.w3.org/2000/svg"
      >
        {ages &&
          [0, 1, 2, 3, 4].map((i) => (
            <g key={i} transform={`translate(${42 + 112.5 * i} 0)`}>
              <path
                d={`M0 10V${bottom + 18}`}
                stroke="#dce3de"
                strokeDasharray="3 4"
              />
              <text y={bottom + 37} textAnchor="middle" fill="#62746e">
                {fmt(scale * (1 - i / 4))} Ma
              </text>
            </g>
          ))}
        {info.nodes.map((n) => (
          <path
            key={n.key}
            fill="none"
            stroke="#487367"
            strokeWidth="1.6"
            d={`M${x(n.children[0])} ${y(n.children[0])}H${x(n)}V${y(n.children[1])}H${x(n.children[1])}`}
          />
        ))}
        {labels.map((label, i) => (
          <text key={label} x={503} y={32 + i * pitch} fill="#183d35">
            {label}
          </text>
        ))}
        {info.nodes.map((n) => {
          const v = ages?.[n.key],
            chosen = n.key === active;
          const calibrated = bounds[n.key]?.some(Boolean);
          return (
            <g
              key={n.key}
              style={{ cursor: "pointer" }}
              onClick={() => select(n.key)}
            >
              <title>
                {describe(n) +
                  (v
                    ? " · " + fmt(v.age) + " Ma · 95% HPD " + range(v.hpd)
                    : "")}
              </title>
              {v && (
                <line
                  x1={492 - (450 * v.hpd[1]) / scale}
                  x2={492 - (450 * v.hpd[0]) / scale}
                  y1={y(n)}
                  y2={y(n)}
                  stroke="#6e96ca"
                  opacity=".6"
                  strokeWidth="9"
                  strokeLinecap="round"
                />
              )}
              <circle
                cx={x(n)}
                cy={y(n)}
                r={chosen ? 7 : 5}
                fill={chosen ? "#d47d26" : calibrated ? "#24694f" : "white"}
                stroke={chosen ? "#c16d13" : "#24694f"}
                strokeWidth="2"
              />
              {labels.length <= 30 && (
                <text
                  x={x(n) + 9}
                  y={y(n) - 6}
                  fill="#254f41"
                  stroke="white"
                  strokeWidth="3"
                  paintOrder="stroke"
                  fontWeight="600"
                >
                  {v ? fmt(v.age) : n.key}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function DatingDialog({ library, close, reconcile }) {
  const { t } = useLanguage(),
    api = window.biloba;
  const [tree, setTree] = useState(null),
    [file, setFile] = useState(null);
  const [config, setConfig] = useState(defaults),
    [bounds, setBounds] = useState({}),
    [active, setActive] = useState("N1");
  const [busy, setBusy] = useState(""),
    [error, setError] = useState(""),
    [result, setResult] = useState(null),
    [saved, setSaved] = useState(""),
    [ran, setRan] = useState(false);
  const picker = useRef();
  const choices = library.files.flatMap((f) =>
    (f.info?.trees || []).map((v, i) => ({
      f,
      i,
      key: f.rel + "#" + i,
      label: v.name + " · " + f.rel + " [" + (i + 1) + "]",
    })),
  );
  const { value: info, error: treeError } = useMemo(
    () => checked(() => tree && topology(tree)),
    [tree],
  );
  const { value: seq, error: seqError } = useMemo(
    () =>
      checked(
        () => info && file && alignment(file.text, info.tips, config.model),
      ),
    [info, file, config.model],
  );
  const { value: req, error: reqError } = useMemo(
    () => checked(() => info && requestFor(info, seq, bounds, config)),
    [info, seq, bounds, config],
  );
  const problem = treeError || seqError || reqError;
  const clear = () => {
    setError("");
    setResult(null);
    setSaved("");
  };
  async function task(kind, fn) {
    setError("");
    setBusy(kind);
    try {
      await fn();
    } catch (e) {
      setError(String(e?.message || e));
    } finally {
      setBusy("");
    }
  }
  function choose(key) {
    clear();
    setTree(null);
    setFile(null);
    setConfig(defaults);
    setBounds({});
    setActive("N1");
    if (key === "example") {
      setTree({
        name: "Example",
        key,
        newick: "((Taxon_A,Taxon_B),(Taxon_C,Taxon_D));",
        rooted: true,
      });
      setFile({ name: "example.fa", text: demo });
      setConfig({ ...defaults, burnin: 1000, frequency: 2, samples: 2000 });
      setBounds({ N1: [80, 120], N2: [15, 60] });
      return;
    }
    const pick = choices.find((c) => c.key === key);
    if (pick)
      task("read", async () => {
        const { doc, project } = await library.readEntry(pick.f);
        if (!project.trees[pick.i] || doc.revision !== pick.f.revision)
          throw Error(t("Refresh and reopen the project"));
        setTree({ ...project.trees[pick.i], key });
      });
  }
  function loadFile(e) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    clear();
    setFile(null);
    task("read", async () => {
      if (f.size > 150000000) throw Error(t("File too large"));
      setFile({ name: f.name, text: await f.text() });
    });
  }
  function update(k, v) {
    clear();
    setConfig({ ...config, [k]: v });
  }
  function calibrate(key, i, value) {
    clear();
    const values = [...(bounds[key] || ["", ""])];
    values[i] = value;
    setBounds({ ...bounds, [key]: values });
  }
  function run() {
    if (!req || busy) return;
    clear();
    task("run", async () => {
      setRan(true);
      const raw = await api.runDating(req);
      setResult(timeResult(raw, info, req, tree));
      setActive("N1");
    });
  }
  function save(next) {
    task("save", async () => {
      let rel = saved;
      if (!rel) {
        const content = archiveText(
          result.project,
          projectInfo(result.project),
        );
        const entry = await api.library.write({
          dir: library.dir,
          stem: stem(result.tree.name),
          rel: null,
          expected: null,
          content,
        });
        rel = entry.rel;
        setSaved(rel);
      }
      await library.refresh();
      if (next) reconcile({ ...result.tree, key: rel + "#0" });
    });
  }
  const numeric = (key, label, min = 1) => (
    <label key={key}>
      {label}
      <input
        type="number"
        value={config[key]}
        min={min}
        step={min === 1 ? 1 : "any"}
        onChange={(e) => update(key, e.target.value)}
      />
    </label>
  );
  const focus = info?.nodes.find((n) => n.key === active);
  const aa = protein(config.model);
  return (
    <Modal
      open
      centered
      width="94vw"
      footer={null}
      title={"MCMCtree · " + t("Divergence dating")}
      onCancel={close}
      closable={!busy}
      keyboard={!busy}
      mask={{ closable: false }}
    >
      <div className="dt-shell">
        <fieldset disabled={!!busy} className="dt-inputs">
          <div className="dt-line">
            <strong>{t("Species tree")}</strong>
            <button onClick={() => choose("example")}>{t("Example")}</button>
          </div>
          <select
            aria-label={t("Species tree")}
            value={tree?.key || ""}
            onChange={(e) => choose(e.target.value)}
          >
            <option value="">{t("Tree library")}</option>
            {tree?.key === "example" && (
              <option value="example">{t("Example")}</option>
            )}
            {choices.map((c) => (
              <option key={c.key} value={c.key}>
                {c.label}
              </option>
            ))}
          </select>
          <strong>{t("Sequence alignment")}</strong>
          <input type="file" ref={picker} hidden onChange={loadFile} />
          <button
            title={file?.name}
            onClick={() => picker.current.click()}
            disabled={!info}
          >
            <FileUp size={16} />
            <span>{file?.name || t("Choose an alignment")}</span>
          </button>
          <small>
            {seq
              ? info.tips.length +
                " " +
                t("Tips") +
                " × " +
                seq[0].length +
                " " +
                (aa ? "aa" : "nt")
              : "FASTA · PHYLIP"}
          </small>
          <div className="dt-line">
            <select
              aria-label={t("Substitution model")}
              value={config.model}
              onChange={(e) => update("model", e.target.value)}
            >
              {["HKY85", "JC69", "K80", "F81", "F84", "LG", "WAG"].map((m) => (
                <option key={m} value={m}>
                  {protein(m) ? t("Protein") : "DNA"} · {m}
                </option>
              ))}
            </select>
            <label className="dt-gamma">
              <input
                type="checkbox"
                checked={config.gamma}
                onChange={(e) => update("gamma", e.target.checked)}
              />{" "}
              Γ5
            </label>
          </div>
          <small>
            {aa
              ? "CODEML · " + t("Approximate likelihood")
              : t("Exact likelihood")}
          </small>
          <label>
            <strong>{t("Molecular clock")}</strong>
            <select
              value={config.clock}
              onChange={(e) => update("clock", e.target.value)}
            >
              <option value={1}>{t("Strict clock")}</option>
              <option value={2}>{t("Independent rates")}</option>
              <option value={3}>{t("Correlated rates")}</option>
            </select>
          </label>
          <strong>MCMC</strong>
          <div className="dt-grid">
            {numeric("burnin", "burnin")}
            {numeric("frequency", "sampfreq")}
            {numeric("samples", "nsample", 100)}
            {numeric("seed", t("Seed"))}
          </div>
          <strong>{t("Rate prior")} · rgene_gamma</strong>
          <div className="dt-grid">
            {numeric("shape", "α", 1e-6)}
            {numeric("rate", "β", 1e-6)}
          </div>
          <small>
            {t("Mean")} · α / β ={" "}
            {config.rate > 0 ? fmt(config.shape / config.rate) : "–"} / {unit}{" "}
            Ma
          </small>
        </fieldset>
        <div className="dt-view">
          {!info ? (
            <div className="dt-empty">
              <Clock3 size={35} />
              <strong>{t("Divergence dating")}</strong>
              <span>
                {t("Select a rooted species tree and a matching alignment.")}
              </span>
              <button disabled={!!busy} onClick={() => choose("example")}>
                MCMCtree · {t("Example")}
              </button>
            </div>
          ) : (
            <>
              <div className="dt-head">
                <strong>
                  {tree.name} · {info.tips.length} {t("Tips")}
                </strong>
                {result ? (
                  <span>
                    {t("Root age")} <b>{fmt(result.ages.N1.age)} Ma</b> · 95%
                    HPD {range(result.ages.N1.hpd)} Ma
                  </span>
                ) : (
                  <span>{t("Click an internal node to calibrate it.")}</span>
                )}
              </div>
              <Plot
                info={info}
                bounds={bounds}
                active={active}
                select={setActive}
                ages={result?.ages}
              />
              <fieldset className="dt-details" disabled={!!busy}>
                <div className="dt-line">
                  <strong>{t("Soft bounds")} · Ma</strong>
                  <select
                    aria-label={t("Node")}
                    value={active}
                    onChange={(e) => setActive(e.target.value)}
                  >
                    {info.nodes.map((n) => (
                      <option key={n.key} value={n.key}>
                        {describe(n)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="dt-rows">
                  {[
                    info.root,
                    ...(focus === info.root ? [] : [focus]),
                    ...info.nodes.filter(
                      (n) =>
                        n !== info.root &&
                        n !== focus &&
                        bounds[n.key]?.some(Boolean),
                    ),
                  ].map((n) => (
                    <div key={n.key} className="dt-bound">
                      <button
                        title={describe(n)}
                        onClick={() => setActive(n.key)}
                        className={active === n.key ? "dt-current" : ""}
                      >
                        <span>
                          {n === info.root
                            ? "N1 · " + t("Root age") + " *"
                            : describe(n)}
                        </span>
                      </button>
                      {[t("Minimum"), t("Maximum")].map((label, i) => (
                        <input
                          key={i}
                          aria-label={n.key + " " + label}
                          type="number"
                          step="any"
                          min="0"
                          placeholder={label}
                          value={bounds[n.key]?.[i] ?? ""}
                          onChange={(e) => calibrate(n.key, i, e.target.value)}
                        />
                      ))}
                      {n !== info.root && (
                        <button
                          aria-label={t("Remove") + " " + n.key}
                          onClick={() => {
                            clear();
                            setBounds({ ...bounds, [n.key]: [] });
                            setActive("N1");
                          }}
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                {result && (
                  <>
                    <div className="dt-line">
                      <b>
                        {describe(focus)} · {fmt(result.ages[active].age)} Ma
                      </b>
                      <span>95% HPD {range(result.ages[active].hpd)} Ma</span>
                    </div>
                    <small>
                      {result.ess != null && (
                        <b>
                          {t("Minimum ESS")} ≈ {Math.round(result.ess)} ·{" "}
                        </b>
                      )}
                      {t(
                        "Single chain. Compare independent runs and inspect traces.",
                      )}
                    </small>
                  </>
                )}
              </fieldset>
            </>
          )}
        </div>
        <footer>
          <div className="dt-status">
            {error ? (
              <span role="alert">{error}</span>
            ) : busy === "run" ? (
              <Timer />
            ) : (
              saved || problem || ""
            )}
          </div>
          {ran && (
            <button
              disabled={!!busy}
              onClick={() => task("show", () => api.showDating())}
            >
              <FolderOpen size={15} />
              {t("Output folder")}
            </button>
          )}
          {result && (
            <>
              <button
                disabled={!!busy}
                onClick={() =>
                  task("export", () =>
                    api.exportNewick(
                      result.tree.newick,
                      stem(result.tree.name) + ".nwk",
                    ),
                  )
                }
              >
                Newick
              </button>
              <button
                disabled={!!busy}
                onClick={() =>
                  task("export", () =>
                    api.exportAges(
                      agesTsv(info, result.ages),
                      stem(result.tree.name) + ".tsv",
                    ),
                  )
                }
              >
                {t("Node age")} · TSV
              </button>
              <button disabled={!!saved || !!busy} onClick={() => save(false)}>
                {t("Save to library")} · BBA
              </button>
              <button
                className="dt-primary"
                disabled={!!busy}
                onClick={() => save(true)}
              >
                <GitMerge size={16} />
                {t("Reconcile trees")} · Dated
              </button>
            </>
          )}
          {busy === "run" ? (
            <button
              onClick={() =>
                api.cancelDating().catch((e) => setError(String(e)))
              }
            >
              {t("Cancel")}
            </button>
          ) : (
            !result && (
              <button
                className="dt-primary"
                disabled={!req || !!busy}
                onClick={run}
              >
                <Play size={15} />
                {t("Run MCMCtree")}
              </button>
            )
          )}
        </footer>
      </div>
    </Modal>
  );
}
