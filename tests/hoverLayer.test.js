import test from "node:test";
import assert from "node:assert/strict";
import paper from "paper/dist/paper-core.js";
import { createHoverLayer, createSceneRecorder } from "../src/render/scene/hoverLayer.js";

const scope = new paper.PaperScope();

function setup() {
  scope.setup(new scope.Size(100, 100));
  const group = new scope.Group();
  let sink = null;
  const add = (name, x = 0) => {
    // Like the symbols, these shapes start out in the active layer.
    const item = new scope.Path.Rectangle({ point: [x, 0], size: [1, 1], data: { name } });
    if (sink) sink.push(item);
    else group.addChild(item);
    return item;
  };
  const collectContent = (draw) => {
    const items = [];
    sink = items;
    try {
      draw();
    } finally {
      sink = null;
    }
    return items;
  };
  const recorder = createSceneRecorder(group);
  const layer = createHoverLayer({ collectContent, contentGroup: group, recorder });
  const visible = () => group.children.filter((item) => item.visible).map((item) => item.data.name);
  return { add, collectContent, group, layer, recorder, visible };
}

test("a replaced piece takes its original's place in the stacking order", () => {
  const { add, layer, recorder, visible } = setup();
  add("background");
  recorder.mark("a", () => add("a"));
  recorder.mark("b", () => {
    add("b1");
    add("b2");
  });
  add("labels");

  layer.replace("b", () => {
    add("B1");
    add("B2");
  });
  layer.commit();
  assert.deepEqual(visible(), ["background", "a", "B1", "B2", "labels"]);

  layer.clear();
  assert.deepEqual(visible(), ["background", "a", "b1", "b2", "labels"]);
});

test("items added at an anchor follow a replacement made at the same place", () => {
  const { add, layer, recorder, visible } = setup();
  recorder.anchor("before-ranges");
  add("range");
  recorder.mark("symbol:1", () => add("symbol"));
  recorder.anchor("node:1");
  add("label");

  layer.insertAt("before-ranges", () => add("shade"));
  layer.replace("symbol:1", () => add("SYMBOL"));
  layer.insertAt("node:1", () => add("halo"));
  layer.commit();
  assert.deepEqual(visible(), ["shade", "range", "SYMBOL", "halo", "label"]);
});

test("a piece that drew nothing is replaced at the place it would have been", () => {
  const { add, layer, recorder, visible } = setup();
  add("first");
  recorder.mark("empty", () => {});
  add("last");

  layer.replace("empty", () => add("new"));
  layer.commit();
  assert.deepEqual(visible(), ["first", "new", "last"]);
});

test("unknown keys are ignored", () => {
  const { add, layer, visible } = setup();
  add("only");
  layer.replace("missing", () => add("never"));
  layer.insertAt("missing", () => add("never"));
  layer.commit();
  assert.deepEqual(visible(), ["only"]);
});

test("changed regions cover what disappeared and what appeared", () => {
  const { add, layer, recorder } = setup();
  recorder.mark("a", () => add("a", 10));
  recorder.mark("b", () => add("b", 50));

  layer.replace("a", () => add("A", 12));
  layer.commit();
  assert.deepEqual(layer.takeChangedRegions(), [
    { left: 10, top: 0, right: 11, bottom: 1 },
    { left: 12, top: 0, right: 13, bottom: 1 }
  ]);
  assert.deepEqual(layer.takeChangedRegions(), []);

  layer.clear();
  layer.replace("b", () => add("B", 50));
  layer.commit();
  assert.deepEqual(layer.takeChangedRegions(), [
    { left: 12, top: 0, right: 51, bottom: 1 },
    { left: 10, top: 0, right: 51, bottom: 1 }
  ]);
});

test("a layer on top of another replaces the base layer's version and restores it on clear", () => {
  const { add, collectContent, group, layer: search, recorder, visible } = setup();
  const hover = createHoverLayer({ base: search, collectContent, contentGroup: group, recorder });
  recorder.mark("text:1", () => add("t1"));
  recorder.mark("text:2", () => add("t2"));

  search.replace("text:1", () => add("T1-match"));
  search.commit();
  hover.replace("text:1", () => add("T1-match-hover"));
  hover.replace("text:2", () => add("T2-hover"));
  hover.commit();
  assert.deepEqual(visible(), ["T1-match-hover", "T2-hover"]);

  hover.clear();
  assert.deepEqual(visible(), ["T1-match", "t2"]);
  search.clear();
  assert.deepEqual(visible(), ["t1", "t2"]);
});

test("paper.js still finds its way around the group after a highlight comes and goes", () => {
  const { add, group, layer, recorder, visible } = setup();
  const activeLayer = scope.project.activeLayer;
  const names = ["a", "b", "c"];
  names.forEach((name) => recorder.mark(name, () => add(name)));
  const consistent = () => group.children.every((item, index) => item.index === index && item.parent === group);

  names.forEach((name) => layer.replace(name, () => add(name.toUpperCase())));
  layer.commit();
  assert.ok(consistent());
  assert.deepEqual(activeLayer.children, [group]);
  const highlighted = group.children[1];

  layer.clear();
  assert.ok(consistent());
  assert.equal(highlighted.parent, null);
  group.children[1].remove();
  assert.deepEqual(visible(), ["a", "c"]);
});

test("the group is rewritten once per highlight, not once per item", () => {
  const { add, group, layer, recorder } = setup();
  const keys = Array.from({ length: 100 }, (_, index) => `link:${index}`);
  keys.forEach((key) => recorder.mark(key, () => add(key)));
  let changes = 0;
  const changed = group._changed;
  group._changed = function count(...args) {
    changes += 1;
    return changed.apply(this, args);
  };
  keys.forEach((key) => layer.replace(key, () => add(key)));
  layer.commit();
  layer.clear();
  // One by one, each item renumbers all later ones: half a minute on a large tree.
  assert.equal(changes, 2);
  assert.equal(group.children.length, keys.length);
});
