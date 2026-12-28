import { clearStorage } from "./helpers.ts";
import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { flushSales, getApiToken, getPendingSales, getRejectedSales, setApiToken, setSalesApi } from "../src/data/salesSync.ts";
import { refundOrder, saveOrder } from "../src/data/store.ts";

let sent: any[] = [];
let respond: () => Promise<{ ok: boolean; status: number }>;
const reply = (status: number) => async () => ({ ok: status < 400, status });
const settle = () => new Promise((r) => setTimeout(r, 5));

(globalThis as any).fetch = async (url: string, init: any) => {
  const res = await respond();
  sent.push({ url, auth: init.headers.Authorization, method: init.method, body: JSON.parse(init.body) });
  return res;
};

function sell(id: string) {
  saveOrder({
    id, total: 10000, paymentMethod: "efectivo", amountPaid: 10000, change: 0, status: "completed",
    items: [{ productId: 1, name: "Dali", price: 10000, quantity: 1 }],
    timestamp: new Date().toISOString(), soldBy: "Ana",
    dian: { customer: { docNumber: "123" } } as any,
  });
}

beforeEach(async () => {
  await settle();
  clearStorage();
  sent = [];
  respond = reply(200);
  setSalesApi("/api");
  setApiToken("token-1");
});

test("envía la venta sin los datos del cliente y vacía la cola", async () => {
  sell("A");
  await settle();
  assert.equal(sent.length, 1);
  assert.equal(sent[0].method, "PUT");
  assert.equal(sent[0].auth, "Bearer token-1");
  assert.equal(sent[0].url, `/api/sales/${sent[0].body.uid}`);
  assert.equal("dian" in sent[0].body, false);
  assert.equal(getPendingSales().length, 0);
});

test("sin conexión la venta queda en la cola y se envía después", async () => {
  respond = async () => { throw new TypeError("sin red"); };
  sell("A");
  sell("B");
  await settle();
  assert.equal(getPendingSales().length, 2);
  respond = reply(200);
  await flushSales();
  assert.deepEqual(sent.map((s) => s.body.id), ["A", "B"]);
  assert.equal(getPendingSales().length, 0);
});

test("si el servidor falla, la venta no se pierde", async () => {
  respond = reply(503);
  sell("A");
  await settle();
  assert.equal(getPendingSales().length, 1);
});

test("una venta rechazada se aparta y no bloquea a las demás", async () => {
  respond = reply(503);
  sell("MALA");
  sell("BUENA");
  await settle();
  sent = [];
  let n = 0;
  respond = async () => (n++ === 0 ? { ok: false, status: 400 } : { ok: true, status: 200 });
  await flushSales();
  assert.equal(getPendingSales().length, 0);
  assert.deepEqual(getRejectedSales().map((s) => s.id), ["MALA"]);
});

test("una devolución hecha mientras se envía la venta también se envía", async () => {
  let release = () => {};
  respond = () => new Promise((r) => { release = () => r({ ok: true, status: 200 }); });
  sell("A");
  await settle();
  refundOrder("A", "Error", "Admin", "none");
  respond = reply(200);
  release();
  await settle();
  assert.deepEqual(sent.map((s) => s.body.status), ["completed", "refunded"]);
  assert.equal(sent[0].body.uid, sent[1].body.uid);
  assert.equal(getPendingSales().length, 0);
});

test("con la sincronización apagada no se guarda ni se envía nada", async () => {
  setSalesApi(null);
  sell("A");
  await settle();
  assert.equal(sent.length, 0);
  assert.equal(getPendingSales().length, 0);
});

test("sin sesión la venta espera y se envía al volver a entrar", async () => {
  setApiToken(null);
  sell("A");
  await settle();
  assert.equal(sent.length, 0);
  assert.equal(getPendingSales().length, 1);
  setApiToken("token-2");
  await flushSales();
  assert.equal(sent[0].auth, "Bearer token-2");
  assert.equal(getPendingSales().length, 0);
});

test("si la sesión venció se borra el token y la venta no se pierde", async () => {
  respond = reply(401);
  sell("A");
  await settle();
  assert.equal(getApiToken(), null);
  assert.equal(getPendingSales().length, 1);
});

test("una venta sin permiso queda en la cola y no frena a las demás", async () => {
  respond = reply(503);
  sell("SIN-PERMISO");
  sell("BUENA");
  await settle();
  let n = 0;
  respond = async () => (n++ === 0 ? { ok: false, status: 403 } : { ok: true, status: 200 });
  await flushSales();
  assert.deepEqual(getPendingSales().map((s) => s.id), ["SIN-PERMISO"]);
  assert.equal(getRejectedSales().length, 0);
});
