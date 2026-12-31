// src/data/store.ts
// Reglas de mesas, domicilios, ventas, devoluciones y caja. Los datos se guardan y se comparten con sync.ts.
import { addSale, flushAll, newUid, openSales, putDoc, readDocs, storeSale, syncNow } from "./sync.ts";
import { api, getBranch, getProfile } from "./session.ts";
import { byPlace, zonesOf } from "./plano.ts";

export type UserRole = "admin" | "mesero";

export type PaymentMethod =
  | "efectivo"
  | "tarjeta"
  | "datafono"
  | "bancolombia"
  | "nequi"
  | "daviplata"
  | "transferencia";

export interface UserProfile {
  id: string;
  username: string;
  name: string;
  /** El dueño y el administrador ven lo mismo en la caja; `isOwner` abre además las sucursales y el negocio. */
  role: UserRole;
  isOwner: boolean;
  title: string;
}

export function getCurrentUser(): UserProfile {
  const u = getProfile()?.user;
  return {
    id: u?.id ?? "",
    username: u?.username ?? "",
    name: u?.name ?? "Sin sesión",
    role: u && u.role !== "waiter" ? "admin" : "mesero",
    isOwner: u?.role === "owner",
    title: u?.role === "owner" ? "Dueño" : u?.role === "admin" ? "Administrador" : "Mesero",
  };
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  address: string;
  neighborhood: string;
  notes?: string;
  ordersCount: number;
  totalOrders?: number;
  lastOrderDate: string;
}

export interface DeliveryOrder {
  id: string;
  orderNumber: string; // e.g. "DOM-101"
  deliveryNumber?: string;
  customer: Customer;
  customerName?: string;
  customerPhone?: string;
  customerAddress?: string;
  neighborhood?: string;
  deliveryNotes?: string;
  items: OrderItem[];
  subtotal: number;
  deliveryFee: number;
  tip?: number;
  discount?: number;
  total: number;
  paymentMethod: PaymentMethod | "pendiente";
  status: "preparacion" | "en_camino" | "entregado" | "cancelado";
  createdAt: string;
  dispatchedAt?: string;
  deliveredAt?: string;
  assignedDeliveryPerson?: string;
  notes?: string;
  soldBy?: string;
  takenBy?: string;
  orderRefId?: string;
  /** Identificador de la venta que se registra al entregarlo: evita cobrarlo dos veces desde dos equipos. */
  saleUid: string;
}

export interface OrderItem {
  productId: number;
  name: string;
  price: number;
  quantity: number;
}

export interface Order {
  id: string;
  /** Identificador único en la base de datos. `id` es el número corto del recibo y puede repetirse otro día. */
  uid?: string;
  items: OrderItem[];
  /** Total cobrado: productos - descuento + propina + domicilio. */
  total: number;
  discount?: number;
  tip?: number;
  deliveryFee?: number;
  paymentMethod: PaymentMethod;
  amountPaid: number;
  change: number;
  timestamp: string;
  tableNumber?: number;
  tableName?: string;
  status: "completed" | "refunded";
  soldBy: string;
  refundedAt?: string;
  refundReason?: string;
  refundedBy?: string;
}

export interface TableInfo {
  id: number;
  name: string;
  zone?: string;
  col?: number;
  row?: number;
}

export interface TableOrder {
  tableId: number;
  tableName: string;
  items: OrderItem[];
  openedAt: string;
  openedBy?: string;
  notes?: string;
  /** Identificador que tendrá la venta al cobrar la mesa completa: dos equipos no pueden cobrarla dos veces. */
  saleUid: string;
}

export interface Expense {
  id: string;
  description: string;
  amount: number;
  paymentMethod: "efectivo" | "otros";
  timestamp: string;
  createdBy: string;
}

export interface CashClosing {
  id: string;
  closedAt: string;
  closedBy: string;
  initialCash: number;
  totalSales: number;
  totalCash: number;
  totalCard: number;
  totalBancolombia: number;
  totalNequi: number;
  totalDaviplata: number;
  totalTransfer: number;
  totalRefunded: number;
  ordersCount: number;
  refundsCount: number;
  actualCashCounted: number;
  cashDifference: number;
  expensesCash: number;
  notes?: string;
}

/** Nombre de la zona donde salen las mesas quitadas que aún tienen una cuenta por cobrar. */
export const OUTSIDE = "Fuera del plano";

/** Mesas de la sucursal activa, por zona y en el orden del plano. Las organiza el dueño. */
export function getTables(): TableInfo[] {
  const tables = getBranch()?.tables ?? [];
  // Un equipo sin internet pudo abrir una mesa que ya se había quitado: se muestra hasta que se cobre.
  const open = Object.values(getActiveTableOrders()).filter((o) => !tables.some((t) => t.id === o.tableId));
  return [
    ...zonesOf(tables).flatMap((z) => tables.filter((t) => t.zone === z).sort(byPlace)),
    ...open.map((o) => ({ id: o.tableId, name: o.tableName, zone: OUTSIDE })),
  ];
}

/** Hora en que empieza un nuevo día de trabajo: una venta a la 1 a. m. pertenece a la noche anterior. */
const DAY_STARTS_AT_HOUR = 4;

/** Día de trabajo en hora local. toISOString() usa UTC, y en Colombia cambia de día a las 7 p. m. */
export function getBusinessDate(now: Date = new Date()): string {
  const d = new Date(now);
  d.setHours(d.getHours() - DAY_STARTS_AT_HOUR);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function generateOrderId(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `M-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}-${Math.floor(100 + Math.random() * 900)}`;
}

// ══════════════ CLIENTES ══════════════
export const getCustomers = (): Customer[] => Object.values(readDocs<Customer>("customer"));

export function saveOrUpdateCustomer(
  custData: Omit<Customer, "id" | "ordersCount" | "lastOrderDate"> & { id?: string }
): Customer {
  const clean = {
    name: custData.name.trim(),
    phone: custData.phone.trim(),
    address: custData.address.trim(),
    neighborhood: custData.neighborhood.trim(),
  };
  const existing = getCustomers().find((c) => (clean.phone ? c.phone === clean.phone : c.name.toLowerCase() === clean.name.toLowerCase()));
  const customer: Customer = {
    ...existing,
    ...clean,
    id: existing?.id ?? newUid(),
    notes: custData.notes?.trim() || existing?.notes,
    ordersCount: (existing?.ordersCount ?? 0) + 1,
    lastOrderDate: new Date().toISOString(),
  };
  putDoc("customer", customer.id, customer);
  return customer;
}

/** Borra a un cliente de todos los equipos, por ejemplo si lo pide. */
export const deleteCustomer = (id: string) => putDoc("customer", id, null);

// ══════════════ GESTIÓN DE DOMICILIOS ══════════════
export const getDeliveryOrders = (): DeliveryOrder[] =>
  Object.values(readDocs<DeliveryOrder>("delivery")).sort((a, b) => b.createdAt.localeCompare(a.createdAt));

export const saveDeliveryOrder = (order: DeliveryOrder) => putDoc("delivery", order.id, order);

export function updateDeliveryStatus(
  orderId: string,
  status: DeliveryOrder["status"],
  assignedDeliveryPerson?: string
): DeliveryOrder | null {
  const order = readDocs<DeliveryOrder>("delivery")[orderId];
  if (!order || order.status === "entregado" || order.status === "cancelado") return null;

  order.status = status;
  if (status === "en_camino") {
    order.dispatchedAt = new Date().toISOString();
    if (assignedDeliveryPerson) order.assignedDeliveryPerson = assignedDeliveryPerson;
  } else if (status === "entregado") {
    order.deliveredAt = new Date().toISOString();
    order.orderRefId = registerDeliverySale(order).id;
  }
  saveDeliveryOrder(order);
  return order;
}

/** Un domicilio entregado es una venta: sin esto su dinero no aparece en el cierre de caja. */
function registerDeliverySale(delivery: DeliveryOrder): Order {
  const sale: Order = {
    id: generateOrderId(),
    uid: delivery.saleUid,
    items: delivery.items,
    deliveryFee: delivery.deliveryFee,
    total: delivery.total,
    // Si no se eligió medio de pago, se cobró en la puerta.
    paymentMethod: delivery.paymentMethod === "pendiente" ? "efectivo" : delivery.paymentMethod,
    amountPaid: delivery.total,
    change: 0,
    timestamp: new Date().toISOString(),
    tableName: `Domicilio ${delivery.orderNumber}`,
    status: "completed",
    soldBy: delivery.soldBy || getCurrentUser().name,
  };
  saveOrder(sale);
  return sale;
}

/** Número corto para dictar. Al azar, porque dos equipos sin internet no pueden llevar una sola cuenta. */
export function generateDeliveryOrderNumber(): string {
  const used = new Set(getDeliveryOrders().map((d) => d.orderNumber));
  let number: string;
  do number = `DOM-${Math.floor(1000 + Math.random() * 9000)}`;
  while (used.has(number));
  return number;
}

// ══════════════ GASTOS DEL TURNO ══════════════
export const getTodayExpenses = (): Expense[] =>
  Object.values(readDocs<Expense>("expense")).sort((a, b) => a.timestamp.localeCompare(b.timestamp));

export function addExpense(description: string, amount: number, paymentMethod: "efectivo" | "otros" = "efectivo"): Expense {
  const expense: Expense = {
    id: newUid(), description, amount, paymentMethod, timestamp: new Date().toISOString(), createdBy: getCurrentUser().name,
  };
  putDoc("expense", expense.id, expense);
  return expense;
}

// ══════════════ MESAS ACTIVAS ══════════════
export function getActiveTableOrders(): Record<number, TableOrder> {
  const orders = readDocs<TableOrder>("table") as Record<number, TableOrder>;
  // Si el dueño le cambia el nombre a una mesa con cuenta abierta, la cuenta muestra el nuevo.
  for (const t of getBranch()?.tables ?? []) if (orders[t.id]) orders[t.id].tableName = t.name;
  return orders;
}

/** Suma dos listas de productos. */
function addItems(a: OrderItem[], b: OrderItem[]): OrderItem[] {
  const map = new Map(a.map((i) => [i.productId, { ...i }]));
  for (const i of b) {
    const cur = map.get(i.productId);
    if (cur) cur.quantity += i.quantity;
    else map.set(i.productId, { ...i });
  }
  return [...map.values()];
}
/** Lo que queda de `a` después de quitar `b`. */
function subtractItems(a: OrderItem[], b: OrderItem[]): OrderItem[] {
  return a
    .map((i) => ({ ...i, quantity: i.quantity - (b.find((x) => x.productId === i.productId)?.quantity ?? 0) }))
    .filter((i) => i.quantity > 0);
}
const units = (items: OrderItem[]) => items.reduce((n, i) => n + i.quantity, 0);

export function saveOrderToTable(
  tableId: number,
  tableName: string,
  newItems: OrderItem[],
  openedBy?: string,
  notes?: string
): void {
  const existing = getActiveTableOrders()[tableId];
  putDoc("table", tableId, existing
    ? { ...existing, items: addItems(existing.items, newItems), notes: notes || existing.notes }
    : {
        tableId, tableName, items: newItems, openedAt: new Date().toISOString(),
        openedBy: openedBy || getCurrentUser().name, notes, saleUid: newUid(),
      });
}

/** Anula la mesa sin cobrarla. El servidor solo lo acepta de un administrador y lo deja registrado. */
export const clearTableOrder = (tableId: number) => putDoc("table", tableId, null, { reason: "cancelled" });

// ══════════════ OPERACIONES DE MESAS (CAMBIAR / UNIR / DOMICILIO) ══════════════
export function moveTableOrder(fromTableId: number, toTableId: number, toTableName: string): boolean {
  const tables = getActiveTableOrders();
  const source = tables[fromTableId];
  if (!source || fromTableId === toTableId) return false;
  const target = tables[toTableId];
  putDoc("table", toTableId, target
    ? { ...target, items: addItems(target.items, source.items), notes: [target.notes, source.notes].filter(Boolean).join(" • ") }
    : { ...source, tableId: toTableId, tableName: toTableName });
  putDoc("table", fromTableId, null, { reason: "moved", ref: `table/${toTableId}` });
  return true;
}

export function mergeTableOrders(sourceTableId: number, targetTableId: number): boolean {
  const target = getActiveTableOrders()[targetTableId];
  return !!target && moveTableOrder(sourceTableId, targetTableId, target.tableName);
}

export function convertTableToDelivery(
  tableId: number,
  deliveryData: {
    customerName: string;
    customerPhone: string;
    customerAddress: string;
    neighborhood?: string;
    deliveryFee: number;
    notes?: string;
    paymentMethod: PaymentMethod;
    takenBy: string;
  }
): DeliveryOrder | null {
  const activeTables = getActiveTableOrders();
  const tableOrder = activeTables[tableId];
  if (!tableOrder) return null;

  const subtotal = tableOrder.items.reduce((s, i) => s + i.price * i.quantity, 0);
  const total = subtotal + (deliveryData.deliveryFee || 0);

  const customer = saveOrUpdateCustomer({
    name: deliveryData.customerName,
    phone: deliveryData.customerPhone,
    address: deliveryData.customerAddress,
    neighborhood: deliveryData.neighborhood || "",
    notes: deliveryData.notes,
  });

  const deliveryNumber = generateDeliveryOrderNumber();
  const deliveryOrder: DeliveryOrder = {
    id: newUid(),
    saleUid: newUid(),
    deliveryNumber,
    orderNumber: deliveryNumber,
    customer,
    customerName: deliveryData.customerName.trim(),
    customerPhone: deliveryData.customerPhone.trim(),
    customerAddress: deliveryData.customerAddress.trim(),
    neighborhood: (deliveryData.neighborhood || "").trim(),
    deliveryNotes: deliveryData.notes?.trim(),
    notes: deliveryData.notes?.trim(),
    items: [...tableOrder.items],
    subtotal,
    deliveryFee: deliveryData.deliveryFee || 0,
    total,
    paymentMethod: deliveryData.paymentMethod,
    status: "preparacion",
    createdAt: new Date().toISOString(),
    takenBy: deliveryData.takenBy,
    soldBy: deliveryData.takenBy,
  };

  saveDeliveryOrder(deliveryOrder);
  putDoc("table", tableId, null, { reason: "moved", ref: `delivery/${deliveryOrder.id}` });
  return deliveryOrder;
}

export function getOccupiedTablesCount(): number {
  const active = getActiveTableOrders();
  return Object.keys(active).length;
}

// ══════════════ VENTAS / COBROS ══════════════
/** Ventas desde el último cierre de caja, hechas en cualquier equipo de la sucursal. */
export const getTodayOrders = (): Order[] => openSales();

/** `settleTable`: la venta cobra lo que ya estaba en la mesa. Si no, son productos nuevos y la mesa queda igual. */
export function saveOrder(newOrder: Order, settleTable = true): void {
  const table = settleTable && newOrder.tableNumber ? getActiveTableOrders()[newOrder.tableNumber] : undefined;
  const left = table ? subtractItems(table.items, newOrder.items) : [];
  const whole = table && !left.length && units(table.items) === units(newOrder.items);
  const order: Order = { ...newOrder, uid: newOrder.uid || (whole ? table.saleUid : newUid()) };
  addSale(order);

  // Solo sale de la mesa lo que se cobró: lo demás sigue pendiente.
  if (table && units(left) < units(table.items)) {
    putDoc("table", table.tableId, left.length ? { ...table, items: left, saleUid: newUid() } : null, { reason: "paid", ref: order.uid });
  }
}

export type ReturnDestination = "mesa" | "mostrador" | "none";

export interface RefundResult {
  success: boolean;
  restoredTo?: string;
  items?: OrderItem[];
  tableInfo?: TableInfo | null;
}

/** Necesita internet: el servidor comprueba el permiso y que la caja de esa venta siga abierta. */
export async function refundOrder(
  orderId: string,
  reason: string,
  refundedBy: string,
  destination: ReturnDestination = "mesa",
  customTableId?: number,
  customTableName?: string
): Promise<RefundResult> {
  const order = getTodayOrders().find((o) => o.id === orderId);
  if (!order) return { success: false };
  await flushAll();
  storeSale(await api<Order>(`/branches/${getBranch()!.id}/sales/${order.uid}/refund`, "POST", { reason }));

  // Restaurar a la mesa o al mostrador según la elección
  if (destination === "mesa") {
    const tableId = customTableId || order.tableNumber || 1;
    const foundTable = getTables().find((t) => t.id === tableId);
    const tableName =
      customTableName ||
      order.tableName ||
      (foundTable ? foundTable.name : `Mesa ${tableId}`);

    saveOrderToTable(
      tableId,
      tableName,
      order.items,
      refundedBy,
      `Comanda devuelta de factura ${order.id}: ${reason}`
    );

    return {
      success: true,
      restoredTo: tableName,
      items: order.items,
      tableInfo:
        foundTable || {
          id: tableId,
          name: tableName,
        },
    };
  }

  if (destination === "mostrador") {
    return {
      success: true,
      restoredTo: "Mostrador",
      items: order.items,
      tableInfo: null,
    };
  }

  return {
    success: true,
    restoredTo: "Ninguno (Solo Anulación)",
    items: order.items,
    tableInfo: null,
  };
}

// Resumen del turno
export function getDailySummary() {
  const today = getBusinessDate();
  const orders = getTodayOrders();
  const expenses = getTodayExpenses();

  const completed = orders.filter((o) => o.status === "completed");
  const refunded = orders.filter((o) => o.status === "refunded");

  const cashOrders = completed.filter((o) => o.paymentMethod === "efectivo");
  const cardOrders = completed.filter(
    (o) => o.paymentMethod === "tarjeta" || o.paymentMethod === "datafono"
  );
  const bancolombiaOrders = completed.filter((o) => o.paymentMethod === "bancolombia");
  const nequiOrders = completed.filter((o) => o.paymentMethod === "nequi");
  const daviplataOrders = completed.filter((o) => o.paymentMethod === "daviplata");
  const otherTransferOrders = completed.filter((o) => o.paymentMethod === "transferencia");

  // Sumatorias
  const totalSales = completed.reduce((sum, o) => sum + o.total, 0);
  const totalCash = cashOrders.reduce((sum, o) => sum + o.total, 0);
  const totalCard = cardOrders.reduce((sum, o) => sum + o.total, 0);
  const totalBancolombia = bancolombiaOrders.reduce((sum, o) => sum + o.total, 0);
  const totalNequi = nequiOrders.reduce((sum, o) => sum + o.total, 0);
  const totalDaviplata = daviplataOrders.reduce((sum, o) => sum + o.total, 0);
  const totalTransfer = otherTransferOrders.reduce((sum, o) => sum + o.total, 0);

  const totalOtherMethods = totalCard + totalBancolombia + totalNequi + totalDaviplata + totalTransfer;

  // Gastos
  const expensesCash = expenses.filter(e => e.paymentMethod === "efectivo").reduce((s, e) => s + e.amount, 0);
  const expensesOther = expenses.filter(e => e.paymentMethod === "otros").reduce((s, e) => s + e.amount, 0);
  const totalExpenses = expensesCash + expensesOther;

  // Efectivo que debe haber en el cajón (ventas en efectivo - gastos en efectivo)
  const currentCashBalance = totalCash - expensesCash;

  // Clasificación de ventas
  const mesasOrders = completed.filter(o => o.tableNumber);
  const domicilioOrders = completed.filter(o => !o.tableNumber && o.tableName?.toLowerCase().includes("domicilio"));
  const mostradorOrders = completed.filter(o => !o.tableNumber && (!o.tableName || !o.tableName.toLowerCase().includes("domicilio")));

  return {
    date: today,
    orders,
    completedOrders: completed,
    refundedOrders: refunded,
    expenses,

    // Totales de venta
    totalSales,
    totalCash,
    totalOtherMethods,

    // Canales individuales
    totalCard,
    countCard: cardOrders.length,
    totalBancolombia,
    countBancolombia: bancolombiaOrders.length,
    totalNequi,
    countNequi: nequiOrders.length,
    totalDaviplata,
    countDaviplata: daviplataOrders.length,
    totalTransfer,
    countTransfer: otherTransferOrders.length,
    countCash: cashOrders.length,

    // Gastos y Saldo
    expensesCash,
    expensesOther,
    totalExpenses,
    currentCashBalance,

    // Reembolsos
    totalRefunded: refunded.reduce((sum, o) => sum + o.total, 0),

    // Clasificación
    salesMesas: mesasOrders.reduce((s, o) => s + o.total, 0),
    countMesas: mesasOrders.length,
    salesDomicilios: domicilioOrders.reduce((s, o) => s + o.total, 0),
    countDomicilios: domicilioOrders.length,
    salesMostrador: mostradorOrders.reduce((s, o) => s + o.total, 0),
    countMostrador: mostradorOrders.length,

    orderCount: completed.length,
    refundCount: refunded.length,
  };
}

// ══════════════ CIERRE DE CAJA / ARQUEO ══════════════
export const getCashClosings = () => api<CashClosing[]>(`/branches/${getBranch()!.id}/closings`);

/** El servidor suma las ventas de todos los equipos y guarda el cierre. Necesita internet. */
export async function closeCashShift(actualCashCounted: number, notes?: string): Promise<CashClosing> {
  await flushAll();
  const closing = await api<CashClosing>(`/branches/${getBranch()!.id}/closings`, "POST", { actualCashCounted, notes });
  await syncNow();
  return closing;
}
