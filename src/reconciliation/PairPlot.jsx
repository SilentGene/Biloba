import { useLanguage } from "../i18n.jsx";
import { walk } from "./model.js";

const colors = [
  "#007d76",
  "#c66c32",
  "#7263b0",
  "#287bbb",
  "#b34774",
  "#69933e",
  "#9d7726",
];
const eventColor = { D: "#964793", T: "#cc570f", S: "#247b6b" };

function layout(root, start, tip, height, clock = null) {
  let depth = 0,
    count = 0;
  walk(root, (n, d) => {
    depth = Math.max(depth, d);
    if (!n.children.length) count++;
  });
  const nodes = [],
    tips = new Map(),
    edges = [];
  function visit(node, d, distance = 0) {
    const children = node.children.map((c) =>
      visit(c, d + 1, distance + c.length),
    );
    const x = children.length
      ? start + (tip - start) * (clock ? distance / clock : d / depth)
      : tip;
    const y = children.length
      ? (children[0].y + children.at(-1).y) / 2
      : 68 + ((height - 136) * tips.size) / (count - 1);
    const point = { node, x, y };
    nodes.push(point);
    if (!children.length) tips.set(node.name, point);
    for (const c of children)
      edges.push("M" + x + " " + y + "V" + c.y + "H" + c.x);
    return point;
  }
  visit(root, 0);
  return { nodes, tips, path: edges.join("") };
}

function metrics(root, size) {
  let count = 0,
    width = 0,
    depth = 0;
  walk(root, (n, d) => {
    depth = Math.max(d, depth);
    if (n.children.length) return;
    count++;
    width = Math.max(
      width,
      Array.from(n.name).reduce(
        (sum, c) => sum + (/[a-z0-9_.,-]/.test(c) ? 0.64 : 1),
        0,
      ) * size,
    );
  });
  return {
    width: Math.ceil(width) + 34,
    count,
    span: Math.max(238, depth * 27),
  };
}

export function PairPlot({
  view,
  styles,
  select,
  highlight,
  setHighlight,
  svgRef,
  curves,
  opacity,
  caption,
  titles,
}) {
  const { t } = useLanguage();
  const [s, g] = [
    metrics(view.species, styles[0].size),
    metrics(view.genes, styles[1].size),
  ];
  const height = Math.max(
    420,
    136 +
      Math.max(s.count - 1, g.count - 1) *
        Math.max(26, styles[0].size + 9, styles[1].size + 9),
  );
  const left = 35 + s.span,
    right = left + s.width + 246 + g.width,
    width = right + g.span + 35;
  const trees = [
    layout(
      view.species,
      35,
      left,
      height,
      view.height ? (view.events ? 1 : view.height) : null,
    ),
    layout(view.genes, width - 35, right, height),
  ];
  const palette = new Map(
    [...trees[0].tips.keys()].map((x, i) => [x, colors[i % colors.length]]),
  );
  const copies = new Map();
  for (const x of view.links.values()) copies.set(x, (copies.get(x) || 0) + 1);
  const pick = (x) => setHighlight(highlight === x ? null : x);
  const x1 = left + s.width,
    x2 = right - g.width;
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      ref={svgRef}
      width={width}
      height={height}
      viewBox={[0, 0, width, height].join(" ")}
      fontFamily="Arial, sans-serif"
      fill="#263d38"
    >
      <rect
        width={width}
        height={height}
        fill="white"
        onClick={() => setHighlight(null)}
      />
      <text
        x={width / 2}
        y={height - 16}
        textAnchor="middle"
        fontSize="12"
        fill="#435652"
      >
        {caption}
      </text>
      {[...view.links].map(([gene, sp]) => {
        const a = trees[0].tips.get(sp),
          b = trees[1].tips.get(gene);
        const path =
          "M" +
          x1 +
          " " +
          a.y +
          (curves
            ? "C" +
              (x1 + 110) +
              " " +
              a.y +
              " " +
              (x2 - 110) +
              " " +
              b.y +
              " " +
              x2 +
              " " +
              b.y
            : "L" + x2 + " " + b.y);
        return (
          <path
            key={gene}
            d={path}
            stroke={palette.get(sp)}
            strokeWidth={highlight === sp ? 3.8 : 2}
            strokeDasharray={copies.get(sp) > 1 ? "7 4" : undefined}
            opacity={highlight ? (highlight === sp ? 1 : 0.12) : opacity}
            fill="none"
            cursor="pointer"
            onClick={() => pick(sp)}
          >
            <title>{sp + " ↔ " + gene}</title>
          </path>
        );
      })}
      {trees.map(({ nodes, path }, i) => {
        const style = styles[i],
          dir = i ? -1 : 1;
        return (
          <g key={i} data-side={i} cursor="pointer" onClick={() => select(i)}>
            <text
              x={i ? width - 26 : 26}
              y={30}
              fontWeight="bold"
              fontSize="16"
              fill={style.color}
              textAnchor={i ? "end" : "start"}
            >
              {i ? t("Gene tree") : t("Species tree")} ·{" "}
              {titles[i].slice(0, 37)}
            </text>
            <path
              strokeLinejoin="round"
              d={path}
              stroke={style.color}
              strokeWidth={style.stroke}
              fill="none"
            />
            {nodes.map(({ node, x, y }) => {
              const sp = i ? view.links.get(node.name) : node.name;
              const event = i && view.events?.[node.id];
              return (
                <g key={node.id} transform={"translate(" + x + "," + y + ")"}>
                  {node.children.length === 0 && (
                    <g onClick={() => pick(sp)}>
                      <circle
                        r={highlight === sp ? 5 : 3.5}
                        fill={palette.get(sp) || style.color}
                      />
                      <text
                        x={dir * 10}
                        y={style.size * 0.34}
                        textAnchor={i ? "end" : "start"}
                        fontSize={style.size}
                        fontWeight={highlight === sp ? "bold" : "normal"}
                        fill={style.color}
                      >
                        {node.name}
                      </text>
                    </g>
                  )}
                  {node.branch && (
                    <text y="-5" x="4" fontSize="11" fill={style.color}>
                      {node.branch}
                    </text>
                  )}
                  {event && (
                    <g>
                      <title>
                        {event.detail ||
                          event.event +
                            (event.losses ? " · L × " + event.losses : "")}
                      </title>
                      <circle r="9" fill={eventColor[event.event[0]]} />
                      <text
                        textAnchor="middle"
                        fontSize="11"
                        y="4"
                        fill="white"
                        fontWeight="bold"
                      >
                        {[...new Set(event.event)].join("")}
                      </text>
                      {event.event.length > 1 &&
                        new Set(event.event).size === 1 && (
                          <text x="10" y="-5" fontSize="10">
                            ×{event.event.length}
                          </text>
                        )}
                    </g>
                  )}
                </g>
              );
            })}
          </g>
        );
      })}
    </svg>
  );
}
