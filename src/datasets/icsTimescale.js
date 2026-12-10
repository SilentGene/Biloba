import { icsChartCredit, icsChartVersion, icsIntervals, icsRanks } from "./icsChart.js";

// Units of ages the ICS chart can be laid against: millions of years.
export const icsUnitPattern = /^(ma|mya|myr|my)$/i;

/**
 * A timescale dataset from the ICS chart (icsChart.js): the intervals of the chosen ranks that
 * reach into the ages from `low` to `high` (in Ma), each rank on its own row, the coarsest
 * farthest from the tree (level 1). Null when no interval reaches into that range.
 * @param {{ ranks: string[], low: number, high: number }} options
 * @returns {string | null} The dataset as TOML text.
 */
export function icsTimescaleText({ ranks, low, high }) {
  const chosen = icsRanks.filter((rank) => ranks.includes(rank));
  const from = Math.min(low, high);
  const to = Math.max(low, high);
  const rows = chosen.flatMap((rank, index) => icsIntervals[rank]
    .filter(([, , start, end]) => start > from && end < to)
    .map(([name, code, start, end, color]) => [name, start, end, color, code, index + 1].join("\t")));
  if (!rows.length) return null;
  return `[[dataset.timescale]]
name = "Geological time scale (ICS ${icsChartVersion})"
# ${icsChartCredit}
sep = "\\t"
data = """
id\tstart\tend\tcolor\tshort_label\tlevel
${rows.join("\n")}
"""
`;
}
