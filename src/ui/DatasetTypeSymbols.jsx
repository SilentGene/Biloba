// One small drawing per dataset type, colored by what the type does (io/projectDatasetTypes.js):
// green for the types that style the tree, violet for tracks beside the tips, amber for the time
// axis. Shown in the Library's dataset column (a count follows a type that is there more than once)
// and before the type of each dataset in the sidebar's list (app/layout/DatasetList.jsx), in the
// "New dataset" window and in the dataset guide's menu.
import { canonicalDatasetType, datasetTypeKind, datasetTypeSummary } from "../io/projectDatasetTypes.js";

const kindColors = { tree: "#1d9e75", track: "#7f77dd", time: "#ba7517", other: "#8a958d" };

const heatmapCells = [[1, 0.3, 0.7], [0.5, 1, 0.2], [0.8, 0.4, 1]];

// [x, y, opacity] of the MSA drawing's residues: one shade per column (an alignment column);
// the middle of row 2 and the start of row 3 are gaps.
const msaColumnOpacity = { 3.5: 1, 8: 0.5, 12.5: 0.8 };
const msaResidues = [
  [3.5, 4], [8, 4], [12.5, 4],
  [3.5, 8], [12.5, 8],
  [8, 12], [12.5, 12]
].map(([x, y]) => [x, y, msaColumnOpacity[x]]);

// Each drawing in a 16 × 16 box; lines take the color of the kind.
const drawings = {
  leaf_label: (
    <>
      <path d="M1.5 4v6M1.5 4h4.5M1.5 10h2M3.5 8v4M3.5 8h2.5M3.5 12h2.5" strokeWidth="1.2" />
      <path d="M8.5 4h5.5M8.5 8h6.5M8.5 12h4.5" strokeWidth="2.2" />
    </>
  ),
  node: (
    <>
      <path d="M1 8h5M6 4v8M6 4h9M6 12h9" strokeWidth="1.2" />
      <circle cx="6" cy="8" r="2.4" fill="currentColor" stroke="none" />
    </>
  ),
  branch: (
    <>
      <path d="M1 8h5M6 4v8M6 12h9" strokeWidth="1.2" />
      <path d="M6 4h9" strokeWidth="3" />
    </>
  ),
  colored_range: (
    <>
      <rect x="4" y="2" width="12" height="12" rx="1.5" fill="currentColor" fillOpacity="0.25" stroke="none" />
      <path d="M1 8h5M6 5v6M6 5h8M6 11h8" strokeWidth="1.2" />
    </>
  ),
  colored_strip: (
    <>
      <g strokeWidth="2.6" strokeLinecap="butt">
        <path d="M8 2.5A5.5 5.5 0 0 1 12.76 10.75" />
        <path d="M12.76 10.75A5.5 5.5 0 0 1 3.24 10.75" strokeOpacity="0.45" />
        <path d="M3.24 10.75A5.5 5.5 0 0 1 8 2.5" strokeOpacity="0.75" />
      </g>
    </>
  ),
  heatmap: heatmapCells.map((row, rowIndex) => row.map((opacity, column) => (
    <rect
      key={`${rowIndex}-${column}`}
      x={1 + column * 5}
      y={1 + rowIndex * 5}
      width="4.2"
      height="4.2"
      fill="currentColor"
      fillOpacity={opacity}
      stroke="none"
    />
  ))),
  bar: (
    <>
      <path d="M2 1v14" strokeWidth="1.2" />
      <rect x="3" y="2.5" width="11" height="3" fill="currentColor" stroke="none" />
      <rect x="3" y="6.5" width="6" height="3" fill="currentColor" stroke="none" />
      <rect x="3" y="10.5" width="9" height="3" fill="currentColor" stroke="none" />
    </>
  ),
  binary: (
    <>
      <circle cx="8" cy="3" r="2.3" fill="currentColor" stroke="none" />
      <circle cx="8" cy="8" r="2" strokeWidth="1.2" />
      <circle cx="8" cy="13" r="2.3" fill="currentColor" stroke="none" />
    </>
  ),
  // Two gene clusters: arrows on a line.
  gene_order: (
    <>
      <path d="M1 4.5h14M1 11.5h14" strokeWidth="1" />
      <path d="M1.5 2.2h3.5l2.5 2.3-2.5 2.3h-3.5zM9 2.2h3l2.5 2.3-2.5 2.3h-3zM14.5 9.2h-6l-2.5 2.3 2.5 2.3h6z" fill="currentColor" stroke="none" />
    </>
  ),
  // Three sequences, each a line with residues on it; a missing circle is a gap.
  MSA: (
    <>
      <path d="M1 4h14M1 8h14M1 12h14" strokeWidth="1" />
      {msaResidues.map(([x, y, opacity]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="1.9" fill="currentColor" fillOpacity={opacity} stroke="none" />
      ))}
    </>
  ),
  timescale: (
    <>
      <circle cx="8" cy="8" r="6.2" strokeWidth="1.4" />
      <path d="M8 4.6V8l2.6 1.8" strokeWidth="1.4" strokeLinejoin="round" />
    </>
  ),
  // A type Biloba does not know: a plain square.
  other: <rect x="3" y="3" width="10" height="10" rx="2" strokeWidth="1.4" />
};

export function DatasetTypeSymbol({ type, kind = datasetTypeKind(type) }) {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      style={{ color: kindColors[kind] }}
      aria-hidden="true"
    >
      {drawings[canonicalDatasetType(type)] || drawings.other}
    </svg>
  );
}

// The types of one project, told apart by the color of their kind; type names (not translated: they are the
// dataset table names) on hover and for screen readers.
export function DatasetTypeSymbols({ types }) {
  const summary = datasetTypeSummary(types);
  if (!summary.length) return null;
  const name = ({ type, count }) => (count > 1 ? `${type} ×${count}` : type);
  return (
    <span className="dataset-type-symbols" role="img" aria-label={summary.map(name).join(", ")}>
      {summary.map((item) => (
        <span key={item.type} className="dataset-type-symbol" title={name(item)}>
          <DatasetTypeSymbol type={item.type} kind={item.kind} />
          {item.count > 1 && <small>{item.count}</small>}
        </span>
      ))}
    </span>
  );
}
