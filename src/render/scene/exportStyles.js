// The styles paper's exportSVG asks every group for, to leave out of its items what they share.
const styleGetters = [
  "FillColor", "FillRule", "StrokeColor", "StrokeWidth", "StrokeCap", "StrokeJoin", "StrokeScaling",
  "MiterLimit", "DashArray", "DashOffset", "FontFamily", "FontWeight", "FontSize", "Justification"
].map((name) => `get${name}`);

/**
 * Runs `exportProject` with every group remembering its styles. A group has a style only if all its
 * items have it, so finding one looks at the items, and exportSVG asks for all of them again for
 * each item: with thousands of items in one group, that took minutes. Nothing may change the scene
 * meanwhile.
 * @template T
 * @param {any} project paper.js project
 * @param {any} Group the class of its groups
 * @param {() => T} exportProject
 * @returns {T}
 */
export function withRememberedGroupStyles(project, Group, exportProject) {
  const groups = project.getItems({ class: Group });
  for (const group of groups) {
    for (const getter of styleGetters) {
      let value;
      let known = false;
      group[getter] = () => {
        if (!known) {
          value = Group.prototype[getter].call(group);
          known = true;
        }
        return value;
      };
    }
  }
  try {
    return exportProject();
  } finally {
    for (const group of groups) {
      for (const getter of styleGetters) delete group[getter];
    }
  }
}
