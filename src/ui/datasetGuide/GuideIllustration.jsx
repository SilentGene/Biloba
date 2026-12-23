// A small drawing of what each dataset type adds to a tree: the same five-tip tree, plus the
// dataset's effect. Purely illustrative (fixed colors, no real data).

import { geneOutline } from "../../datasets/geneOrder.js";

const tips = [18, 38, 58, 78, 98];
const labelX = 112;

function BaseTree({ labels = true, labelStyle = () => ({}) }) {
  return (
    <g>
      <g stroke="#2a372f" strokeWidth="1.4" fill="none">
        <path d="M14 58 H24 M24 28 V88" />
        <path d="M24 28 H44 M44 18 V38 M44 18 H92 M44 38 H84" />
        <path d="M24 88 H36 M36 68 V98 M36 98 H96 M36 68 H52 M52 58 V78 M52 58 H90 M52 78 H80" />
      </g>
      {labels && tips.map((y, index) => (
        <text key={y} x={labelX} y={y + 4} fontSize="10" fill="#2a372f" {...labelStyle(index)}>
          {`Leaf ${String.fromCharCode(65 + index)}`}
        </text>
      ))}
    </g>
  );
}

const tipEnds = [92, 84, 90, 80, 96];
const trackX = 158;

const drawings = {
  leaf_label: () => (
    <>
      <rect x={labelX - 3} y={tips[1] - 7} width="44" height="14" rx="2" fill="#fff2cc" />
      <BaseTree labelStyle={(index) => (
        index === 0 ? { fill: "#d62728", fontWeight: "bold" }
          : index === 1 ? { fontStyle: "italic" }
            : index === 3 ? { fill: "#336633", fontSize: "12" } : {}
      )} />
    </>
  ),
  node: () => (
    <>
      <BaseTree />
      <circle cx={tipEnds[0]} cy={tips[0]} r="4.5" fill="#d62728" stroke="#000" strokeWidth="1" />
      <circle cx={tipEnds[4]} cy={tips[4]} r="4.5" fill="#d62728" stroke="#000" strokeWidth="1" />
      <path d="M52 50 l2.4 5 5.4.6-4 3.7 1.1 5.3-4.9-2.7-4.9 2.7 1.1-5.3-4-3.7 5.4-.6z" fill="#ffbf00" stroke="#000" strokeWidth="0.8" />
    </>
  ),
  branch: () => (
    <>
      <BaseTree />
      <path d="M24 28 H44 M44 18 V38 M44 18 H92 M44 38 H84" stroke="#d62728" strokeWidth="2.8" fill="none" />
      <path d="M52 78 H80" stroke="#1f77b4" strokeWidth="1.6" strokeDasharray="4 3" fill="none" />
    </>
  ),
  colored_range: () => (
    <>
      <rect x="40" y="10" width="118" height="36" rx="5" fill="#356638" fillOpacity="0.16" stroke="#356638" strokeOpacity="0.42" />
      <rect x="32" y="50" width="126" height="56" rx="5" fill="#1f77b4" fillOpacity="0.16" stroke="#1f77b4" strokeOpacity="0.42" />
      <text x="162" y="31" fontSize="9" fill="#356638">Clade A</text>
      <text x="162" y="81" fontSize="9" fill="#1f77b4">Clade B</text>
      <BaseTree />
    </>
  ),
  colored_strip: () => (
    <>
      <BaseTree />
      <rect x={trackX} y="10" width="12" height="36" fill="#1f77b4" stroke="#000" strokeWidth="0.6" />
      <rect x={trackX} y="50" width="12" height="56" fill="#8c564b" stroke="#000" strokeWidth="0.6" />
      <text x={trackX + 18} y="31" fontSize="9" fill="#2a372f">Marine</text>
      <text x={trackX + 18} y="81" fontSize="9" fill="#2a372f">Soil</text>
    </>
  ),
  heatmap: () => {
    const colors = [["#fce74e", "#2a8f8c", "#430351"], ["#2a8f8c", "#fce74e", "#2a8f8c"], ["#430351", "#2a8f8c", "#fce74e"], ["#fce74e", "#fce74e", "#2a8f8c"], ["#2a8f8c", "#430351", "#000000"]];
    return (
      <>
        <BaseTree />
        {tips.map((y, row) => colors[row].map((color, column) => (
          <rect key={`${row}-${column}`} x={trackX + column * 16} y={y - 7} width="14" height="14" fill={color} />
        )))}
        {["S1", "S2", "S3"].map((name, column) => (
          <text key={name} x={trackX + column * 16 + 2} y="114" fontSize="8" fill="#2a372f">{name}</text>
        ))}
      </>
    );
  },
  bar: () => {
    const values = [[30, 8], [42, 3], [18, 12], [36, 5], [24, 9]];
    return (
      <>
        <BaseTree />
        {tips.map((y, row) => (
          <g key={y}>
            <rect x={trackX} y={y - 6} width={values[row][0]} height="5" fill="#1f77b4" />
            <rect x={trackX} y={y + 1} width={values[row][1]} height="5" fill="#ff7f0e" />
          </g>
        ))}
      </>
    );
  },
  MSA: () => {
    const sequences = ["MKVLAG", "MKVQAG", "MRV-SG", "MKV-AG", "MKILAN"];
    const colors = { M: "#80a0f0", K: "#f01505", R: "#f01505", V: "#80a0f0", I: "#80a0f0", L: "#80a0f0", A: "#80a0f0", Q: "#00ff00", S: "#00ff00", N: "#00ff00", G: "#f09048" };
    return (
      <>
        <BaseTree />
        {tips.map((y, row) => [...sequences[row]].map((residue, column) => (
          <g key={`${row}-${column}`}>
            {colors[residue] && <rect x={trackX + column * 10} y={y - 8} width="10" height="16" fill={colors[residue]} />}
            <text x={trackX + column * 10 + 5} y={y + 3.5} fontSize="9" fontFamily="Courier New, monospace" textAnchor="middle" fill="#000">{residue}</text>
          </g>
        )))}
        {[0.95, 0.9, 0.95, 0.5, 0.75, 0.85].map((value, column) => (
          <rect key={column} x={trackX + column * 10 + 1} y={116 - value * 10} width="8" height={value * 10} fill="#aaaaaa" />
        ))}
      </>
    );
  },
  // Three genes lined up by the red one; one cluster has its last two genes the other way round.
  gene_order: () => {
    const clusters = [
      [[8, 18, 1, 0], [28, 22, 1, 1], [52, 12, 1, 2]],
      [[8, 18, 1, 0], [28, 22, 1, 1], [52, 12, 1, 2]],
      [[0, 7, -1, 2], [8, 18, 1, 0], [28, 22, 1, 1]],
      [[8, 18, 1, 0], [28, 12, -1, 2], [42, 22, -1, 1]],
      [[8, 18, 1, 0], [28, 22, 1, 1]]
    ];
    const colors = ["#d62728", "#1f77b4", "#ffbf00"];
    return (
      <>
        <BaseTree />
        {clusters.map((genes, row) => (
          <g key={tips[row]} stroke="#000" strokeWidth="0.5">
            <path d={`M${trackX + genes[0][0]} ${tips[row]} H${trackX + genes.at(-1)[0] + genes.at(-1)[1]}`} stroke="#808080" strokeWidth="1" />
            {genes.map(([x, width, strand, color]) => (
              <polygon key={x} fill={colors[color]} points={geneOutline("block_arrow", trackX + x, trackX + x + width, tips[row], 11, strand).map((point) => point.map((value) => Number(value.toFixed(2))).join(",")).join(" ")} />
            ))}
          </g>
        ))}
      </>
    );
  },
  // Bands under the tree, the axis below them.
  timescale: () => {
    const bands = [[14, 40, "#FD9A52", "Pg"], [40, 84, "#FFE619", "N"], [84, 96, "#F9F97F", "Q"]];
    return (
      <>
        {[24, 52, 80].map((x) => <path key={x} d={`M${x} 10 V106`} stroke="#d9d9d9" strokeWidth="0.8" />)}
        <BaseTree />
        {bands.map(([x1, x2, color, label]) => (
          <g key={label}>
            <rect x={x1} y="104" width={x2 - x1} height="9" fill={color} stroke="#ffffff" strokeWidth="0.5" />
            <text x={(x1 + x2) / 2} y="111" fontSize="7" textAnchor="middle" fill="#000">{label}</text>
          </g>
        ))}
        <path d="M14 116 H96" stroke="#000" strokeWidth="0.8" />
      </>
    );
  },
  binary: () => {
    const values = [[1, 0, -1], [0, 1, 1], [1, 1, 0], [-1, 0, 1], [1, 0, 1]];
    const colors = ["#f8766d", "#00bfc4", "#7cae00"];
    return (
      <>
        <BaseTree />
        {tips.map((y, row) => values[row].map((value, column) => {
          if (value < 0) return null;
          const x = trackX + 6 + column * 16;
          const props = { key: `${row}-${column}`, fill: value ? colors[column] : "none", stroke: colors[column], strokeWidth: 1.4 };
          if (column === 0) return <rect {...props} x={x - 5} y={y - 5} width="10" height="10" />;
          if (column === 1) return <circle {...props} cx={x} cy={y} r="5" />;
          return <path {...props} d={`M${x} ${y - 6} l1.8 3.8 4.2.5-3.1 2.9.8 4.1-3.7-2.1-3.7 2.1.8-4.1-3.1-2.9 4.2-.5z`} />;
        }))}
      </>
    );
  }
};

export function GuideIllustration({ type, label }) {
  const draw = drawings[type];
  if (!draw) return null;
  return (
    <svg className="dataset-guide-figure" viewBox="0 0 230 120" role="img" aria-label={label}>
      {draw()}
    </svg>
  );
}
