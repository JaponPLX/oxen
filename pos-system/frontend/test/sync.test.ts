import { device, newDevices, reset, server, signIn } from "./helpers.ts";
import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import * as store from "../src/data/store.ts";
import { formatPrice, moneyText, parseMoney } from "../src/data/menu.ts";
import { flushAll, getNotices, pendingCount, syncNow } from "../src/data/sync.ts";

const burger = { productId: 1, name: "Hamburguesa", price: 20000, quantity: 2 };
const soda = { productId: 2, name: "Gaseosa", price: 5000, quantity: 1 };
const sum = (items: any[]) => items.reduce((n, i) => n + i.price * i.quantity, 0);
const pay = (id: string, tableNumber: number, items: any[]) =>
  store.saveOrder({ id, tableNumber, items, total: sum(items), amountPaid: sum(items), change: 0, paymentMethod: "efectivo", timestamp: new Date().toISOString(), status: "completed", soldBy: "Ana" });
const settle = async () => { await syncNow(); await syncNow(); };
const qty = (n: number) => Object.fromEntries((store.getActiveTableOrders()[n]?.items ?? []).map((i) => [i.name, i.quantity]));

beforeEach(async () => { await settle(); newDevices(); reset(); });

test("lo que abre un equipo aparece en el otro", async () => {
  store.saveOrderToTable(1, "Mesa 1", [burger]);
  await settle();
  device("B");
  await settle();
  assert.deepEqual(qty(1), { Hamburguesa: 2 });
});

test("dos meseros agregan a la misma mesa a la vez y no se pierde nada", async () => {
  store.saveOrderToTable(1, "Mesa 1", [burger]);
  await settle();
  device("B"); await settle();
  server.online = false;
  store.saveOrderToTable(1, "Mesa 1", [soda]); await settle();
  device("A");
  store.saveOrderToTable(1, "Mesa 1", [burger]);
  server.online = true; await settle();
  device("B"); await settle();
  assert.deepEqual(qty(1), { Hamburguesa: 4, Gaseosa: 1 });
  device("A"); await settle();
  assert.deepEqual(qty(1), { Hamburguesa: 4, Gaseosa: 1 });
});

test("si se corta la conexión justo al enviar, no se cobra ni se agrega dos veces", async () => {
  store.saveOrderToTable(1, "Mesa 1", [burger]);
  await settle();
  server.loseReply = true;
  store.saveOrderToTable(1, "Mesa 1", [soda]);
  await settle(); await settle();
  assert.deepEqual(qty(1), { Hamburguesa: 2, Gaseosa: 1 });
  assert.equal(pendingCount(), 0);
  server.loseReply = true;
  pay("P", 1, [burger, soda]);
  await settle(); await settle();
  assert.equal(server.sales.length, 1);
  assert.equal(store.getTodayOrders().length, 1);
  assert.equal(server.docs["table/1"].data, null);
});

test("si uno cobra mientras otro agrega, lo agregado queda por cobrar", async () => {
  store.saveOrderToTable(1, "Mesa 1", [burger]); await settle();
  device("B"); await settle();
  server.online = false;
  store.saveOrderToTable(1, "Mesa 1", [soda]); await settle();
  server.online = true;
  device("A");
  pay("P", 1, [burger]); await settle();
  assert.deepEqual(qty(1), {});
  device("B"); await settle();
  assert.deepEqual(qty(1), { Gaseosa: 1 });
  device("A"); await settle();
  assert.deepEqual(qty(1), { Gaseosa: 1 });
  assert.equal(server.sales.length, 1);
});

test("cobrar la misma mesa desde dos equipos no duplica la venta", async () => {
  store.saveOrderToTable(1, "Mesa 1", [burger]); await settle();
  device("B"); await settle();
  server.online = false;
  pay("B1", 1, [burger]); await settle();
  device("A");
  pay("A1", 1, [burger]);
  server.online = true; await settle();
  device("B"); await settle();
  assert.equal(server.sales.length, 1);
  assert.equal(store.getTodayOrders().length, 1);
  assert.equal(pendingCount(), 0);
});

test("una venta rechazada avisa y no frena a las demás", async () => {
  store.saveOrderToTable(1, "Mesa 1", [burger]); await settle();
  device("B"); await settle();
  server.online = false;
  store.saveOrderToTable(1, "Mesa 1", [soda]);
  const uid = store.getActiveTableOrders()[1].saleUid;
  pay("B1", 1, [burger, soda]);
  pay("B2", 7, [soda]);
  device("A");
  server.online = true;
  pay("A1", 1, [burger]); await settle();
  assert.equal(server.sales[0].uid, uid);
  device("B"); await settle();
  assert.equal(getNotices().length, 1);
  assert.deepEqual(server.sales.map((s) => s.id), ["A1", "B2"]);
  assert.equal(pendingCount(), 0);
});

test("trasladar y cobrar sin internet se envía bien después", async () => {
  store.saveOrderToTable(1, "Mesa 1", [burger]);
  store.saveOrderToTable(2, "Mesa 2", [soda]); await settle();
  server.online = false;
  store.moveTableOrder(1, 2, "Mesa 2");
  pay("P", 2, [burger, soda]);
  server.online = true; await settle();
  assert.equal(server.docs["table/1"].data, null);
  assert.equal(server.docs["table/2"].data, null);
  assert.equal(pendingCount(), 0);
});

test("sin internet se guarda y se avisa que falta enviar", async () => {
  server.online = false;
  pay("A", 7, [soda]); await settle();
  assert.equal(store.getDailySummary().totalSales, 5000);
  assert.equal(pendingCount(), 1);
  await assert.rejects(flushAll(), /internet/);
  server.online = true;
  await flushAll();
  assert.equal(server.sales.length, 1);
});

test("sin cambios no se envía nada de más", async () => {
  await settle();
  const n = server.requests;
  await syncNow();
  assert.equal(server.requests, n + 1);
});

test("el dinero funciona con y sin decimales", () => {
  assert.equal(parseMoney("12.500"), 12500);
  assert.equal(parseMoney("$ 12.500"), 12500);
  assert.equal(parseMoney(""), null);
  assert.equal(parseMoney("-5"), 5);
  signIn({ currency: "GBP", decimals: 2 });
  assert.equal(parseMoney("12.50"), 1250);
  assert.equal(parseMoney("12,5"), 1250);
  assert.equal(parseMoney("£1,250.00"), 125000);
  assert.equal(parseMoney("1.250,00"), 125000);
  assert.equal(moneyText(1250), "12.50");
  assert.match(formatPrice(1250), /£\s?12,50/);
});
