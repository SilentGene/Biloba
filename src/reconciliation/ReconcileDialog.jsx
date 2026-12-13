import { useMemo, useRef, useState } from "react";
import { Modal } from "antd";
import { useLanguage } from "../i18n.jsx";
import {
  prepare,
  parseAle,
  viewSample,
  reconcileLca,
  untangle,
} from "./model.js";
import { PairPlot } from "./PairPlot.jsx";
import clockDemo from "./clockDemo.json";
import undatedDemo from "./demo.json";
import { reconciliationProject } from "./project.js";
import { archiveText, projectInfo, stem } from "../library/project.js";
import { projectToToml } from "../io/projectFile.js";
import "./reconcile.css";

const defaults = { samples: "100", seed: "42", delta: "", tau: "", lambda: "" };
const fmt = (n) => Number(n.toPrecision(5));
let binPath = "";

function getRequest(pair, config, engine) {
  const bundled = engine.startsWith("arm");
  const dated = !!pair.height;
  const request = {
    ...pair.input,
    docker: bundled || engine === "docker",
    bundled,
    dated,
  };
  for (const [key, value] of Object.entries(config))
    request[key] = value === "" ? null : Number(value);
  if (dated || engine === "docker") delete request.seed;
  return request;
}

export function ReconcileDialog({ library, close, initialSpecies = null }) {
  const { t } = useLanguage();
  const api = window.biloba;
  const [engine, setEngine] = useState(initialSpecies ? "arm-clock" : "arm"),
    [folder, setFolder] = useState(binPath);
  const [trees, setTrees] = useState([initialSpecies, null]),
    [mapping, setMapping] = useState("");
  const [config, setConfig] = useState(defaults),
    [busy, setBusy] = useState(""),
    [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const [result, setResult] = useState(null),
    [index, setIndex] = useState(0);
  const [side, setSide] = useState(0),
    [highlight, setHighlight] = useState(null);
  const [styles, setStyles] = useState([
    { color: "#246353", size: 15, stroke: 2 },
    { color: "#345985", size: 15, stroke: 2 },
  ]);
  const [curves, setCurves] = useState(true),
    [opacity, setOpacity] = useState(0.8),
    [zoom, setZoom] = useState(100);
  const [reduce, setReduce] = useState(false),
    [single, setSingle] = useState(false);
  const svgRef = useRef(null);
  const choices = library.files.flatMap((f) =>
    (f.info?.trees || []).map((tree, i) => ({
      f,
      i,
      key: f.rel + "#" + i,
      label: tree.name + " · " + f.rel + " [" + (i + 1) + "]",
    })),
  );
  const labels = [t("Species tree"), t("Gene tree")],
    ale = engine !== "lca",
    dated = engine.endsWith("-clock"),
    bundled = engine.startsWith("arm");
  const prepared = useMemo(() => {
    if (!trees.every(Boolean)) return {};
    try {
      return { pair: prepare(...trees, mapping, !ale, dated) };
    } catch (e) {
      return { problem: e.message };
    }
  }, [trees, mapping, ale, dated]);
  const { pair, problem } = prepared;
  const display = useMemo(() => {
    if (!pair) return {};
    try {
      const view = viewSample(pair, result, index);
      return { view: reduce ? untangle(view) : view };
    } catch (e) {
      return { issue: e.message };
    }
  }, [pair, result, index, reduce]);
  const style = styles[side];
  function update(changes) {
    setStyles(styles.map((v, i) => (i === side ? { ...v, ...changes } : v)));
  }
  function clear() {
    setSaved("");
    setResult(null);
    setIndex(0);
    setError("");
    setHighlight(null);
  }
  async function attempt(fn) {
    setError("");
    try {
      await fn();
    } catch (e) {
      const msg = String(e?.message || e);
      setError(
        msg.startsWith("Missing:")
          ? t("Choose the ALE folder or use Docker") + " · " + msg
          : msg === "Cancelled"
            ? ""
            : msg,
      );
    } finally {
      setBusy("");
    }
  }
  function choose(side, key) {
    clear();
    const next = trees.slice();
    next[side] = null;
    setTrees(next);
    const choice = choices.find((c) => c.key === key);
    if (!choice) return;
    setBusy("read");
    attempt(async () => {
      const { doc, project } = await library.readEntry(choice.f);
      const tree = project.trees[choice.i];
      if (!tree || doc.revision !== choice.f.revision)
        throw Error(t("Refresh"));
      setTrees(next.map((v, i) => (i === side ? { ...tree, key } : v)));
    });
  }
  function showDemo(clock = false) {
    const demo = clock ? clockDemo : undatedDemo;
    clear();
    setMapping("");
    setEngine(clock ? "arm-clock" : "arm");
    setTrees(demo.trees.map((x, i) => ({ ...x, key: "demo" + i })));
    setConfig({ ...defaults, samples: String(demo.request.samples) });
    const pair = prepare(...demo.trees, "", false, clock);
    setResult({
      ...parseAle(demo.raw, pair, demo.request.samples),
      demo: true,
      request: demo.request,
    });
  }
  function submit(e) {
    e.preventDefault();
    if (!pair || busy) return;
    clear();
    if (!ale) {
      setResult(reconcileLca(pair));
      return;
    }
    setBusy("ale");
    attempt(async () => {
      const request = getRequest(pair, config, engine);
      const raw = await api.runAle(request);
      if (request.dated && request.bundled) request.sampler = "Biloba Dated 1";
      setResult({ ...parseAle(raw, pair, request.samples), request });
    });
  }
  async function exportFile(format) {
    setSaved("");
    if (format === "BBA" || format === "TOML") {
      setBusy("export");
      const project = reconciliationProject({
        trees,
        view: display.view,
        result,
        index,
        styles,
        only: single ? side : null,
      });
      const base = stem(
        [
          result.method,
          result.samples && index + 1,
          single && labels[side],
          trees[single ? side : 1].name,
        ]
          .filter(Boolean)
          .join("-"),
      );
      const name = base + (format === "BBA" ? ".bba" : ".biloba.toml");
      const ok =
        format === "BBA"
          ? await api.library.export(
              archiveText(project, projectInfo(project)),
              name,
            )
          : await api.saveProject(projectToToml(project), null, name);
      if (ok) {
        setSaved(
          t("Saved {name}", {
            name: typeof ok === "string" ? ok.split("/").pop() : name,
          }),
        );
        if (format === "BBA") await library.refresh();
      }
      return;
    }
    if (format === "JSON") {
      const report = {
        trees,
        aliases: pair.aliases,
        mapping: [...pair.links],
        result,
        styles,
        curves,
        opacity,
        sample: result.samples ? index + 1 : null,
        reduce,
        highlight,
      };
      await api.exportReconciliation(JSON.stringify(report, null, 2));
      return;
    }
    const plot = svgRef.current;
    const copy = plot.cloneNode(true);
    if (single) {
      const tree = plot.querySelectorAll("[data-side]")[side];
      const box = tree.getBBox();
      const w = Math.ceil(box.width) + 52;
      copy.setAttribute("width", w);
      copy.setAttribute(
        "viewBox",
        "0 0 " + w + " " + plot.getAttribute("height"),
      );
      const group = tree.cloneNode(true);
      group.setAttribute("transform", "translate(" + (26 - box.x) + ",0)");
      copy.replaceChildren(copy.querySelector("rect"), group);
    }
    const svg = copy.outerHTML;
    const name =
      "Biloba-" +
      (single ? ["species-", "genes-"][side] : "") +
      (result?.method || "mapping") +
      (result?.samples ? "-" + (index + 1) : "");
    if (format === "SVG") await api.exportSvg(svg, name + ".svg");
    else await api.exportPdf(svg, name + ".pdf");
  }
  const caption = result?.samples
    ? (result.dated ? "ALE Dated · " : "ALE Undated · ") +
      t("Sample") +
      " " +
      (index + 1) +
      " / " +
      result.samples.length +
      "     D · " +
      t("Duplication") +
      "     T · " +
      t("Transfer")
    : result
      ? "LCA     D · " + t("Duplication") + "     S · " + t("Speciation")
      : t("Tip mapping");
  return (
    <Modal
      title={t("Reconcile trees")}
      open
      centered
      width="96vw"
      footer={null}
      closable={!busy}
      keyboard={!busy}
      mask={{ closable: false }}
      onCancel={close}
    >
      <div className="reconcile">
        <div className="rc-settings">
          <form onSubmit={submit}>
            <fieldset disabled={!!busy}>
              <button type="button" onClick={() => showDemo(false)}>
                {t("View ALE example")}
              </button>
              <button type="button" onClick={() => showDemo(true)}>
                {t("View dated example")}
              </button>
              {labels.map((label, i) => (
                <label key={i}>
                  {label}
                  <select
                    aria-label={label}
                    value={trees[i]?.key || ""}
                    onChange={(e) => choose(i, e.target.value)}
                  >
                    <option value="">— {t("Tree library")} —</option>
                    {trees[i]?.key === "demo" + i && (
                      <option value={trees[i].key}>
                        {trees[i].name} · ALE
                      </option>
                    )}
                    {choices.map((c) => (
                      <option
                        key={c.key}
                        value={c.key}
                        disabled={trees[1 - i]?.key === c.key}
                      >
                        {c.label}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
              <details>
                <summary>{t("Tip mapping")} · TSV</summary>
                <small>
                  {t(
                    "Match names or species prefixes. Override with gene TAB species.",
                  )}
                </small>
                <textarea
                  value={mapping}
                  rows={4}
                  placeholder={"Taxon_A_g1\tTaxon_A"}
                  onChange={(e) => {
                    clear();
                    setMapping(e.target.value);
                  }}
                />
                <input
                  aria-label="TSV"
                  type="file"
                  accept=".txt,.tsv"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      setBusy("read");
                      attempt(async () => {
                        const text = await f.text();
                        clear();
                        setMapping(text);
                      });
                    }
                    e.target.value = "";
                  }}
                />
              </details>
              <label>
                {t("Method")}
                <select
                  aria-label={t("Method")}
                  value={engine}
                  onChange={(e) => {
                    clear();
                    setEngine(e.target.value);
                  }}
                >
                  <option value="arm">ALE 1.0 · Undated · Docker ARM64</option>
                  <option value="arm-clock">
                    ALE 1.0 · Dated · Docker ARM64 · B1
                  </option>
                  <option value="ale">ALEml_undated · {t("ALE folder")}</option>
                  <option value="ale-clock">
                    ALEml · Dated · {t("ALE folder")}
                  </option>
                  <option value="docker">ALE 0.4 · Undated · Docker</option>
                  <option value="lca">
                    LCA · {t("Duplication")} + {t("Loss")}
                  </option>
                </select>
              </label>
              {ale && (
                <>
                  {bundled && (
                    <small>
                      {t(
                        "Start Docker Desktop. First run loads the bundled ALE image.",
                      )}
                    </small>
                  )}
                  {dated && (
                    <small>
                      {t(
                        "Use a rooted, ultrametric species tree with time lengths. Dated ALE does not set a seed.",
                      )}
                    </small>
                  )}
                  {engine.startsWith("ale") && (
                    <div className="rc-path">
                      <button
                        type="button"
                        onClick={() =>
                          attempt(async () => {
                            const p = await api.selectAle(false);
                            if (p != null) {
                              binPath = p;
                              setFolder(p);
                            }
                          })
                        }
                      >
                        {t("ALE folder")}
                      </button>
                      {folder ? (
                        <button
                          type="button"
                          onClick={() =>
                            attempt(async () => {
                              await api.selectAle(true);
                              binPath = "";
                              setFolder("");
                            })
                          }
                        >
                          {t("Auto")}
                        </button>
                      ) : (
                        <small>{t("Auto")} · PATH</small>
                      )}
                      {folder && <small>{folder}</small>}
                    </div>
                  )}
                  {engine === "docker" && (
                    <small>
                      Docker · boussau/alesuite · linux/amd64
                      <br />
                      {t("ALE 0.4 ignores the random seed.")}
                    </small>
                  )}
                  <div className="rc-grid">
                    {Object.keys(config).map((key, i) =>
                      key === "seed" &&
                      (dated || engine === "docker") ? null : (
                        <label key={key}>
                          {
                            [
                              t("Samples"),
                              t("Seed"),
                              "δ · D",
                              "τ · T",
                              "λ · L",
                            ][i]
                          }
                          <input
                            type="number"
                            required={i < 2}
                            min={i === 0 ? 1 : 0}
                            max={
                              i === 0 ? 10000 : i === 1 ? 2147483647 : undefined
                            }
                            step={i < 2 ? 1 : "any"}
                            placeholder={t("Auto")}
                            value={config[key]}
                            onChange={(e) => {
                              clear();
                              setConfig({ ...config, [key]: e.target.value });
                            }}
                          />
                        </label>
                      ),
                    )}
                  </div>
                  <small>
                    {t("One input gene tree. Blank rates are estimated.")}
                  </small>
                </>
              )}
              <button className="rc-primary" type="submit" disabled={!pair}>
                {busy === "ale" ? "ALE …" : t("Run reconciliation")}
              </button>
            </fieldset>
          </form>
          {busy === "ale" && (
            <button type="button" onClick={() => api.cancelAle()}>
              {t("Cancel")}
            </button>
          )}
          {result?.rows?.length > 0 && (
            <details open>
              <summary>{t("Transfers per sample")}</summary>
              {result.dated && (
                <small>{t("? indicates an unidentified lineage.")}</small>
              )}
              <table>
                <tbody>
                  {result.rows.map((r, i) => (
                    <tr key={i}>
                      <td>{r.from}</td>
                      <td>→</td>
                      <td>{r.to}</td>
                      <td>{fmt(r.mean)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          )}
        </div>
        <section className="rc-result">
          <div className="rc-toolbar">
            {labels.map((label, i) => (
              <button
                key={i}
                aria-pressed={side === i}
                onClick={() => setSide(i)}
              >
                {label}
              </button>
            ))}
            <input
              type="color"
              aria-label={t("Color")}
              value={style.color}
              onChange={(e) => update({ color: e.target.value })}
            />
            <label>
              {t("Width")}
              <input
                type="range"
                min=".5"
                max="6"
                step=".5"
                value={style.stroke}
                onChange={(e) => update({ stroke: +e.target.value })}
              />
            </label>
            <label>
              {t("Font size")}
              <input
                type="range"
                min="9"
                max="28"
                value={style.size}
                onChange={(e) => update({ size: +e.target.value })}
              />
            </label>
            <label>
              <input
                type="checkbox"
                checked={curves}
                onChange={(e) => setCurves(e.target.checked)}
              />
              {t("Curved links")}
            </label>
            <label>
              <input
                type="checkbox"
                checked={reduce}
                onChange={(e) => setReduce(e.target.checked)}
              />
              {t("Reduce crossings")}
            </label>
            <label>
              {t("Opacity")}
              <input
                type="range"
                min="0"
                max="1"
                step=".05"
                value={opacity}
                onChange={(e) => setOpacity(+e.target.value)}
              />
            </label>
          </div>
          {result && (
            <div className="rc-summary">
              <strong>
                {result.demo ? t("ALE example") : result.method}{" "}
                {result.version && "v" + result.version}{" "}
                {result.dated &&
                  (result.request?.sampler ? "· Dated B1" : "· Dated")}
              </strong>
              {result.raw?.rec.includes("using ALE v0.4 ") && (
                <small>{t("ALE 0.4 ignores the random seed.")}</small>
              )}
              {result.samples && (
                <>
                  <label>
                    {t("Sample")}{" "}
                    <select
                      value={index}
                      onChange={(e) => setIndex(+e.target.value)}
                    >
                      {result.samples.map((_, i) => (
                        <option key={i} value={i}>
                          {i + 1} / {result.samples.length}
                        </option>
                      ))}
                    </select>
                  </label>
                  <span>log L {fmt(result.logL)}</span>
                  <span>δ / τ / λ {result.rates.map(fmt).join(" / ")}</span>
                  <b>{t("Mean")}</b>
                </>
              )}
              {Object.entries(result.totals).map(([k, v]) => (
                <span key={k}>
                  {
                    {
                      D: t("Duplication"),
                      T: t("Transfer"),
                      L: t("Loss"),
                      S: t("Speciation"),
                    }[k]
                  }{" "}
                  <b>{fmt(v)}</b>
                </span>
              ))}
            </div>
          )}
          {(problem || error || display.issue) && (
            <div className="rc-error" role="alert">
              {problem || error || display.issue}
            </div>
          )}
          <div className="rc-plot">
            {display.view ? (
              <div style={{ width: zoom + "%" }}>
                <PairPlot
                  view={display.view}
                  styles={styles}
                  select={setSide}
                  highlight={highlight}
                  setHighlight={setHighlight}
                  svgRef={svgRef}
                  curves={curves}
                  opacity={opacity}
                  caption={caption}
                  titles={trees.map((x) => x.name)}
                />
              </div>
            ) : (
              <div className="rc-empty">
                <b>
                  {t("Species tree")} ↔ {t("Gene tree")}
                </b>
                <p>{t("Select two trees or view the ALE example.")}</p>
              </div>
            )}
          </div>
          <div className="rc-toolbar">
            <small>
              {t(
                "Links show tip mapping. Dashed lines indicate multiple copies.",
              )}
            </small>
            <select
              aria-label="%"
              value={zoom}
              onChange={(e) => setZoom(+e.target.value)}
            >
              {[50, 75, 100, 125, 150, 200, 300, 400].map((n) => (
                <option key={n} value={n}>
                  {n}%
                </option>
              ))}
            </select>
            <span className="rc-exports">{t("Export")}</span>
            <label>
              <input
                type="checkbox"
                checked={single}
                onChange={(e) => setSingle(e.target.checked)}
              />
              {t("Selected tree only")}
            </label>
            {["BBA", "TOML", "SVG", "PDF", "JSON"].map((format) => (
              <button
                key={format}
                className={format === "BBA" ? "rc-primary" : ""}
                disabled={
                  !!busy ||
                  !display.view ||
                  ((format === "BBA" || format === "TOML") && !result) ||
                  (format === "JSON" && (single || !result))
                }
                onClick={() => attempt(() => exportFile(format))}
              >
                {format}
              </button>
            ))}
          </div>
          <small role="status" className="rc-project-hint">
            {saved ||
              t(
                "Editable trees · BBA for the tree library · TOML for original Biloba",
              )}
          </small>
        </section>
      </div>
    </Modal>
  );
}
