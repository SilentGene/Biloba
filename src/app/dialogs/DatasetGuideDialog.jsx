import { Button, Modal } from "antd";
import { Fragment, useRef, useState } from "react";
import { useLanguage } from "../../i18n.jsx";
import { antPopupBaseZIndex } from "../../ui/ColorPicker.jsx";
import { DatasetTypeSymbol } from "../../ui/DatasetTypeSymbols.jsx";
import { datasetGuideText, guideTypeOrder, isColumnName } from "../../ui/datasetGuide/guideContent.js";
import { guideExamples } from "../../ui/datasetGuide/guideExamples.js";
import { GuideIllustration } from "../../ui/datasetGuide/GuideIllustration.jsx";
import { highlightDatasetToml } from "../../ui/datasetGuide/highlightToml.js";
import { useAppContext } from "../AppContext.js";

// isName(index): whether the first cell of that row is a name (shown as code) or a description such
// as "any other column" (shown in italics).
function TwoColumnTable({ head, rows, isName = () => true }) {
  if (!rows.length) return null;
  return (
    <table className="dataset-guide-table">
      <thead>
        <tr>{head.map((cell) => <th key={cell}>{cell}</th>)}</tr>
      </thead>
      <tbody>
        {rows.map((row, rowIndex) => (
          <tr key={row[0]}>
            {row.map((cell, index) => (index === 0 && isName(rowIndex)
              ? <td key={index}><code>{cell}</code></td>
              : <td key={index}>{index === 0 ? <em>{cell}</em> : cell}</td>))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// Copy the example. If the clipboard API refuses, select the text and use the older copy
// command; if that fails too, the text stays selected for Ctrl+C.
async function copyExample(text, pre) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    if (!pre) return false;
    const range = document.createRange();
    range.selectNodeContents(pre);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    try {
      return document.execCommand("copy");
    } catch {
      return false;
    }
  }
}

function ExampleBlock({ guide, type }) {
  const [copied, setCopied] = useState(false);
  const preRef = useRef(null);
  const example = guideExamples[type];
  return (
    <section>
      <div className="dataset-guide-example-head">
        <h4>{guide.exampleHeading} <code>{`${type}.toml`}</code></h4>
        <Button
          size="small"
          onClick={async () => {
            if (!(await copyExample(example, preRef.current))) return;
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
        >
          {copied ? guide.copied : guide.copy}
        </Button>
      </div>
      <pre ref={preRef} className="dataset-guide-example">
        {highlightDatasetToml(example).map((pieces, line) => (
          <Fragment key={line}>
            {line > 0 && "\n"}
            {pieces.map(([kind, text], index) => (kind === "plain"
              ? <Fragment key={index}>{text}</Fragment>
              : <span key={index} className={`toml-${kind}`}>{text}</span>))}
          </Fragment>
        ))}
      </pre>
    </section>
  );
}

function TypePage({ guide, type }) {
  const text = guide.types[type];
  return (
    <article>
      <h3>{text.name} <code className="dataset-guide-root">[[dataset.{type}]]</code></h3>
      <p>{text.summary}</p>
      <GuideIllustration type={type} label={text.name} />
      <h4>{guide.settingsHeading}</h4>
      <TwoColumnTable head={guide.settingHead} rows={text.settings} />
      <h4>{guide.dataHeading}</h4>
      {/* MSA data is aligned FASTA, not a table with an id column. */}
      {type !== "MSA" && <p>{text.columnsNote || guide.columnsNote}</p>}
      <TwoColumnTable head={guide.columnHead} rows={text.columns} isName={(index) => isColumnName(type, index)} />
      <ExampleBlock guide={guide} type={type} />
    </article>
  );
}

function OverviewPage({ guide, onOpen }) {
  const { overview } = guide;
  return (
    <article>
      <h3>{overview.heading}</h3>
      {overview.paragraphs.map((text) => <p key={text}>{text}</p>)}
      <h4>{overview.stepsHeading}</h4>
      <ol>{overview.steps.map((text) => <li key={text}>{text}</li>)}</ol>
      <h4>{overview.typesHeading}</h4>
      <div className="dataset-guide-cards">
        {guideTypeOrder.map((type) => (
          <button key={type} type="button" className="dataset-guide-card" onClick={() => onOpen(type)}>
            <GuideIllustration type={type} label={guide.types[type].name} />
            <strong>{guide.types[type].name}</strong>
            <span>{guide.types[type].summary}</span>
          </button>
        ))}
      </div>
    </article>
  );
}

function FormatPage({ guide }) {
  return (
    <article>
      <h3>{guide.format.heading}</h3>
      {guide.format.paragraphs.map((text) => <p key={text}>{text}</p>)}
      <ExampleBlock guide={guide} type="heatmap" />
    </article>
  );
}

function IdsPage({ guide }) {
  const { ids } = guide;
  return (
    <article>
      <h3>{ids.heading}</h3>
      {ids.paragraphs.map((text) => <p key={text}>{text}</p>)}
      <table className="dataset-guide-table">
        <thead><tr>{ids.head.map((cell) => <th key={cell}>{cell}</th>)}</tr></thead>
        <tbody>
          {ids.rows.map(([id, meaning, usedBy]) => (
            <tr key={id}><td><code>{id}</code></td><td>{meaning}</td><td>{usedBy}</td></tr>
          ))}
        </tbody>
      </table>
      <p>{ids.note}</p>
    </article>
  );
}

// Preferences → Dataset guide, also opened from "New dataset", which stays open below it (hence the
// z-index): what datasets do, which kinds there are, and their file format.
export function DatasetGuideDialog() {
  const { datasetGuideOpen, setDatasetGuideOpen } = useAppContext();
  const { language } = useLanguage();
  const guide = datasetGuideText(language);
  const [page, setPage] = useState("overview");
  const pages = [
    ["overview", guide.nav.overview],
    ["format", guide.nav.format],
    ["ids", guide.nav.ids],
    ...guideTypeOrder.map((type) => [type, guide.types[type].name])
  ];
  return (
    <Modal
      className="dataset-guide-modal"
      open={datasetGuideOpen}
      title={guide.title}
      footer={null}
      width={920}
      centered
      zIndex={antPopupBaseZIndex + 10}
      onCancel={() => setDatasetGuideOpen(false)}
    >
      <div className="dataset-guide">
        <nav className="dataset-guide-nav" aria-label={guide.title}>
          {pages.map(([key, label], index) => (
            <Fragment key={key}>
              {/* The dataset types (from Leaf label on) are set apart from the general pages. */}
              {index === 3 && <hr className="dataset-guide-nav-divider" />}
              <button
                type="button"
                className={page === key ? "active" : ""}
                aria-current={page === key ? "page" : undefined}
                onClick={() => setPage(key)}
              >
                {index >= 3 && <DatasetTypeSymbol type={key} />}
                <span>{label}</span>
              </button>
            </Fragment>
          ))}
        </nav>
        <div className="dataset-guide-content" key={page}>
          {page === "overview" && <OverviewPage guide={guide} onOpen={setPage} />}
          {page === "format" && <FormatPage guide={guide} />}
          {page === "ids" && <IdsPage guide={guide} />}
          {guideTypeOrder.includes(page) && <TypePage guide={guide} type={page} />}
        </div>
      </div>
    </Modal>
  );
}
