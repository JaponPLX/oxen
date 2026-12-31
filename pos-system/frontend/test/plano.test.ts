import { test } from "node:test";
import assert from "node:assert/strict";
import { reset, signIn } from "./helpers.ts";
import { addTable, addZone, COLS, finishDraft, MAX_TABLES, placeTable, rowsOf, ROWS, sendToZone, shortName, startDraft, type Table } from "../src/data/plano.ts";
import * as store from "../src/data/store.ts";

const base: Table[] = [1, 2, 3].map((n) => ({ id: n, name: `Mesa ${n}`, zone: "Salón", col: n - 1, row: 0 }));

test("abrir y guardar sin cambios deja el plano igual", () => {
  assert.deepEqual(finishDraft(startDraft(base)), base);
});
test("una mesa nueva toma el nombre libre, pero no el número interno de otra quitada", () => {
  const d = startDraft(base);
  const next = addTable({ ...d, tables: d.tables.filter((t) => t.id !== 3) }, 0, 5, 1);
  assert.deepEqual(next.tables.at(-1), { id: 4, name: "Mesa 3", zone: 0, col: 5, row: 1 });
  assert.equal(addTable(next, 0, 5, 1), next, "no se ponen dos en el mismo lugar");
});
test("mover a un lugar ocupado cambia las dos de puesto, y nada sale del plano", () => {
  const d = placeTable(startDraft(base), 1, 2, 0);
  assert.deepEqual(d.tables.map((t) => [t.id, t.col]), [[1, 2], [2, 1], [3, 0]]);
  assert.equal(placeTable(d, 1, COLS, 0), d);
  assert.equal(placeTable(d, 1, 0, -1), d);
});
test("zonas: se crean, se renombran, reciben mesas y las vacías no se guardan", () => {
  let d = addZone(addZone(startDraft(base)));
  d = sendToZone(sendToZone(d, 3, 1), 2, 1);
  d = { ...d, zones: d.zones.map((z) => (z.key === 1 ? { ...z, name: " Terraza " } : z)) };
  assert.deepEqual(finishDraft(d).map((t) => [t.id, t.zone, t.col]), [[1, "Salón", 0], [3, "Terraza", 0], [2, "Terraza", 1]]);
});
test("no deja guardar nombres vacíos o repetidos, ni quedarse sin mesas", () => {
  const d = startDraft(base);
  const rename = (name: string) => ({ ...d, tables: d.tables.map((t) => (t.id === 1 ? { ...t, name } : t)) });
  assert.throws(() => finishDraft(rename(" ")), /sin nombre/);
  assert.throws(() => finishDraft(rename("mesa 2")), /dos mesas/);
  assert.throws(() => finishDraft({ ...d, tables: [] }), /al menos una/);
  const z = sendToZone(addZone(d), 2, 1);
  assert.throws(() => finishDraft({ ...z, zones: z.zones.map((x) => ({ ...x, name: "Salón" })) }), /dos zonas/);
});
test("caben hasta 100 mesas y siempre hay dónde ponerlas", () => {
  let d = startDraft(base);
  for (let i = 0; i < 200; i++) d = addTable(d, 0, i % COLS, Math.floor(i / COLS));
  assert.equal(d.tables.length, MAX_TABLES);
  assert.ok(rowsOf(d, 0) <= ROWS);
  assert.equal(finishDraft(d).length, MAX_TABLES);
});
test("la cuenta abierta sigue a la mesa renombrada y no se pierde si la quitan", () => {
  reset();
  store.saveOrderToTable(2, "Mesa 2", [{ productId: 1, name: "X", price: 10, quantity: 1 }]);
  const set = (tables: Table[]) => {
    const p = JSON.parse(localStorage.getItem("mesavia-profile")!);
    p.branches[0].tables = tables;
    localStorage.setItem("mesavia-profile", JSON.stringify(p));
  };
  set(base.map((t) => (t.id === 2 ? { ...t, name: "Barra" } : t)));
  assert.equal(store.getActiveTableOrders()[2].tableName, "Barra");
  set(base.filter((t) => t.id !== 2));
  assert.deepEqual(store.getTables().at(-1), { id: 2, name: "Mesa 2", zone: store.OUTSIDE });
  signIn();
});
test("en el dibujo, 'Mesa 12' es '12' y otros nombres quedan completos", () => {
  assert.deepEqual(["Mesa 12", "mesa A", "Barra 1", "Mesa del patio"].map(shortName), ["12", "A", "Barra 1", "Mesa del patio"]);
});
