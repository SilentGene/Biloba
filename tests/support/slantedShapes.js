// Tree shapes used by the slanted layout tests. [] is a tip; { collapsed: true, children } is a collapsed clade.
const collapsed = { collapsed: true, children: [[], [[], []]] };

export const slantedShapes = [
  [[], []], [[[], []], [[], []]], [[], [[], [[], [[], []]]]],
  [[[], [[], []]], [[], []]], [[[], []], [], [[], []], [[], [[], []]]],
  [collapsed, []], [collapsed, collapsed],
  [[collapsed, []], [[], collapsed]],
  [collapsed, [[], []], collapsed, [], [[], collapsed]],
  [[collapsed, [collapsed, []]], [[], [[], []]]]
];
for (let count = 2; count <= 8; count++) {
  slantedShapes.push(Array.from({ length: count }, (_, index) => index % 3 ? [[], [], []] : collapsed));
}

export function makeTree(shape) {
  let id = 0;
  function build(value) {
    const node = { id: String(id++), length: 1, collapsed: value.collapsed === true };
    node.children = (Array.isArray(value) ? value : value.children).map(build);
    return node;
  }
  return build(shape);
}

export function visibleTree(node) {
  return { ...node, children: node.collapsed ? [] : node.children.map(visibleTree) };
}
