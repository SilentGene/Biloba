import test from "node:test";
import assert from "node:assert/strict";
import { createHoverLayer, createSceneRecorder } from "../src/render/scene/hoverLayer.js";

// Just enough of paper.js's Group/Item for the hover layer.
class FakeItem {
  constructor(name, x = 0) {
    this.name = name;
    this.parent = null;
    this.visible = true;
    this.strokeBounds = { left: x, top: 0, right: x + 1, bottom: 1, width: 1, height: 1 };
  }

  remove() {
    if (!this.parent) return;
    this.parent.children.splice(this.parent.children.indexOf(this), 1);
    this.parent = null;
  }

  insertAbove(other) {
    this.remove();
    const siblings = other.parent.children;
    siblings.splice(siblings.indexOf(other) + 1, 0, this);
    this.parent = other.parent;
  }
}

class FakeGroup {
  constructor() {
    this.children = [];
  }

  get lastChild() {
    return this.children[this.children.length - 1];
  }

  addChild(item) {
    item.remove();
    this.children.push(item);
    item.parent = this;
  }

  insertChild(index, item) {
    item.remove();
    this.children.splice(index, 0, item);
    item.parent = this;
  }
}

function setup() {
  const group = new FakeGroup();
  let sink = null;
  const add = (name, x) => {
    const item = new FakeItem(name, x);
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
  const visible = () => group.children.filter((item) => item.visible).map((item) => item.name);
  return { add, group, layer, recorder, visible };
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
  assert.deepEqual(visible(), ["shade", "range", "SYMBOL", "halo", "label"]);
});

test("a piece that drew nothing is replaced at the place it would have been", () => {
  const { add, layer, recorder, visible } = setup();
  add("first");
  recorder.mark("empty", () => {});
  add("last");

  layer.replace("empty", () => add("new"));
  assert.deepEqual(visible(), ["first", "new", "last"]);
});

test("unknown keys are ignored", () => {
  const { add, layer, visible } = setup();
  add("only");
  layer.replace("missing", () => add("never"));
  layer.insertAt("missing", () => add("never"));
  assert.deepEqual(visible(), ["only"]);
});

test("changed regions cover what disappeared and what appeared", () => {
  const { add, layer, recorder } = setup();
  recorder.mark("a", () => add("a", 10));
  recorder.mark("b", () => add("b", 50));

  layer.replace("a", () => add("A", 12));
  assert.deepEqual(layer.takeChangedRegions(), [
    { left: 10, top: 0, right: 11, bottom: 1 },
    { left: 12, top: 0, right: 13, bottom: 1 }
  ]);
  assert.deepEqual(layer.takeChangedRegions(), []);

  layer.clear();
  layer.replace("b", () => add("B", 50));
  assert.deepEqual(layer.takeChangedRegions(), [
    { left: 12, top: 0, right: 51, bottom: 1 },
    { left: 10, top: 0, right: 51, bottom: 1 }
  ]);
});

test("a layer on top of another replaces the base layer's version and restores it on clear", () => {
  const { add, group, layer: search, recorder, visible } = setup();
  const collectContent = (draw) => {
    const before = group.children.length;
    draw();
    return group.children.splice(before).map((item) => {
      item.parent = null;
      return item;
    });
  };
  const hover = createHoverLayer({ base: search, collectContent, contentGroup: group, recorder });
  recorder.mark("text:1", () => add("t1"));
  recorder.mark("text:2", () => add("t2"));

  search.replace("text:1", () => add("T1-match"));
  hover.replace("text:1", () => add("T1-match-hover"));
  hover.replace("text:2", () => add("T2-hover"));
  assert.deepEqual(visible(), ["T1-match-hover", "T2-hover"]);

  hover.clear();
  assert.deepEqual(visible(), ["T1-match", "t2"]);
  search.clear();
  assert.deepEqual(visible(), ["t1", "t2"]);
});
