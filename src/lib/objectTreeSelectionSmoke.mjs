#!/usr/bin/env node
import assert from "node:assert/strict";
import {
  deletableObjectTreeIds,
  deleteObjectTreeDrawings,
  selectObjectTreeRows,
} from "./objectTreeSelection.ts";
import { pushDrawingUndo, undoDrawing } from "./drawingUndoStack.ts";

const make = (id, extra = {}) => ({
  id,
  kind: "trend",
  a: { time: 1, price: 1 },
  b: { time: 2, price: 2 },
  color: "#fff",
  ...extra,
});
const drawings = [make("a"), make("b", { locked: true }), make("c"), make("d", { hidden: true })];
const order = drawings.map((d) => d.id);

let selected = selectObjectTreeRows([], order, "a", true);
assert.deepEqual(selected, ["a"]);
selected = selectObjectTreeRows(selected, order, "d", true, "a");
assert.deepEqual(selected, ["a", "b", "c", "d"]);
selected = selectObjectTreeRows(selected, order, "c", false);
assert.deepEqual(selected, ["a", "b", "d"]);
assert.deepEqual(selectObjectTreeRows(["d"], order, "a", true, "d"), ["d", "a", "b", "c"]);
assert.deepEqual(selectObjectTreeRows(["a"], order, "missing", true), ["a"]);

assert.deepEqual(deletableObjectTreeIds(drawings, selected), ["a", "d"]);
assert.deepEqual(deletableObjectTreeIds(drawings, selected, true), []);
assert.equal(deleteObjectTreeDrawings(drawings, selected, true), drawings);
assert.equal(deleteObjectTreeDrawings(drawings, ["b", "missing"]), drawings);

const next = deleteObjectTreeDrawings(drawings, selected);
assert.deepEqual(next.map((d) => d.id), ["b", "c"]);
const history = pushDrawingUndo({ undo: [], redo: [] }, drawings, next);
assert.equal(history.stacks.undo.length, 1);
assert.deepEqual(undoDrawing(history.stacks, history.next).current, drawings);

console.log("objectTreeSelectionSmoke: OK");
