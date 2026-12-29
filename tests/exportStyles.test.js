import test from "node:test";
import assert from "node:assert/strict";
import paper from "paper/dist/paper-core.js";
import { withRememberedGroupStyles } from "../src/render/scene/exportStyles.js";

const scope = new paper.PaperScope();
scope.setup(new scope.Size(200, 200));

function circle(options) {
  const item = new scope.Path.Circle(new scope.Point(5, 5), 3);
  Object.assign(item, options);
  return item;
}

test("groups give the same styles while they remember them, and forget them afterwards", () => {
  const items = [circle({ strokeWidth: 2, fillColor: new scope.Color(1, 0, 0) }), circle({ strokeWidth: 2, fillColor: new scope.Color(0, 0, 1) })];
  const inner = new scope.Group(items);
  const outer = new scope.Group([inner]);
  const styles = () => [inner, outer, scope.project.activeLayer].map((group) => [group.getStrokeWidth(), group.getFillColor()]);
  const plain = styles();
  assert.deepEqual(plain[0], [2, undefined]);

  const result = withRememberedGroupStyles(scope.project, scope.Group, () => {
    assert.deepEqual(styles(), plain);
    // Remembered: not looked up again (the scene must not change meanwhile).
    items[1].strokeWidth = 3;
    assert.equal(inner.getStrokeWidth(), 2);
    return "svg";
  });
  assert.equal(result, "svg");
  assert.equal(inner.getStrokeWidth(), undefined);

  assert.throws(() => withRememberedGroupStyles(scope.project, scope.Group, () => { throw new Error("failed"); }), /failed/);
  assert.equal(Object.hasOwn(inner, "getStrokeWidth"), false);
});
