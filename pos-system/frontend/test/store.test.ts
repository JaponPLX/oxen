import { reset, server } from "./helpers.ts";
import { beforeEach, test, mock } from "node:test";
import assert from "node:assert/strict";
import * as store from "../src/data/store.ts";
import type { Order, PaymentMethod } from "../src/data/store.ts";
import { syncNow } from "../src/data/sync.ts";

const burger = { productId: 1, name: "Hamburguesa", price: 31000, quantity: 2 };
const soda = { productId: 2, name: "Gaseosa", price: 5000, quantity: 1 };

function sell(id: string, total: number, paymentMethod: PaymentMethod, extra: Partial<Order> = {}) {
  store.saveOrder({
    id, total, paymentMethod, items: [burger], amountPaid: total, change: 0,
    timestamp: new Date().toISOString(), status: "completed", soldBy: "Ana", ...extra,
  });
}
function newDelivery(paymentMethod: PaymentMethod) {
  store.saveOrderToTable(4, "Mesa 4", [burger], "Ana");
  return store.convertTableToDelivery(4, {
    customerName: "Cliente", customerPhone: "300", customerAddress: "Calle 1",
    deliveryFee: 4000, paymentMethod, takenBy: "Ana",
  })!;
}

beforeEach(async () => {
  mock.timers.reset();
  await syncNow();
  reset();
  server.online = false; // estas reglas deben cumplirse también sin internet
});

test("el resumen separa las ventas por medio de pago", () => {
  sell("A", 30000, "efectivo");
  sell("B", 20000, "nequi");
  sell("C", 10000, "tarjeta");
  sell("D", 5000, "datafono");
  const s = store.getDailySummary();
  assert.equal(s.totalSales, 65000);
  assert.equal(s.totalCash, 30000);
  assert.equal(s.totalNequi, 20000);
  assert.equal(s.totalCard, 15000);
  assert.equal(s.totalCash + s.totalOtherMethods, s.totalSales);
});

test("los gastos en efectivo salen del cajón", () => {
  sell("A", 50000, "efectivo");
  store.addExpense("Hielo", 8000);
  assert.equal(store.getDailySummary().currentCashBalance, 42000);
});

test("el día de trabajo termina en la madrugada, no a medianoche", () => {
  mock.timers.enable({ apis: ["Date"], now: new Date("2026-12-26T01:00:00-05:00") });
  assert.equal(store.getBusinessDate(), "2026-12-25");
  mock.timers.setTime(new Date("2026-12-26T12:00:00-05:00").getTime());
  assert.equal(store.getBusinessDate(), "2026-12-26");
});

test("un domicilio entregado entra a la caja una sola vez", () => {
  const delivery = newDelivery("efectivo");
  assert.equal(store.getOccupiedTablesCount(), 0);
  store.updateDeliveryStatus(delivery.id, "en_camino", "Luis");
  assert.equal(store.getDailySummary().totalSales, 0);
  store.updateDeliveryStatus(delivery.id, "entregado");
  store.updateDeliveryStatus(delivery.id, "entregado");
  const s = store.getDailySummary();
  assert.equal(s.totalCash, 66000); // 62000 + 4000 del domicilio
  assert.equal(s.countDomicilios, 1);
  assert.equal(s.countMostrador, 0);
});

test("un domicilio cancelado no suma a las ventas", () => {
  store.updateDeliveryStatus(newDelivery("nequi").id, "cancelado");
  assert.equal(store.getDailySummary().totalSales, 0);
});

test("unir mesas suma las cantidades del mismo producto", () => {
  store.saveOrderToTable(1, "Mesa 1", [burger], "Ana");
  store.saveOrderToTable(2, "Mesa 2", [burger, soda], "Ana");
  assert.equal(store.mergeTableOrders(1, 2), true);
  const tables = store.getActiveTableOrders();
  assert.equal(tables[1], undefined);
  assert.deepEqual(tables[2].items, [{ ...burger, quantity: 4 }, soda]);
});

test("cobrar solo una parte deja el resto en la mesa", () => {
  store.saveOrderToTable(3, "Mesa 3", [burger, soda], "Ana");
  sell("A", 5000, "efectivo", { tableNumber: 3, items: [soda] });
  assert.deepEqual(store.getActiveTableOrders()[3].items, [burger]);
  sell("B", 62000, "efectivo", { tableNumber: 3 });
  assert.equal(store.getOccupiedTablesCount(), 0);
});

test("cada venta recibe un identificador único", () => {
  sell("MISMO", 1000, "efectivo");
  sell("MISMO", 1000, "efectivo");
  const [a, b] = store.getTodayOrders();
  assert.match(a.uid!, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.notEqual(a.uid, b.uid);
});
