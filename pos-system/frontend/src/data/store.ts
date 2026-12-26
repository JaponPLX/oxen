// src/data/store.ts
// Gestión integral de órdenes, mesas, devoluciones, roles y movimiento de caja estilo VectorPOS
import { queueSale } from "./salesSync.ts";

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
  email: string;
  name: string;
  role: UserRole;
  title: string;
  canDeleteOrders: boolean;
  canRefund: boolean;
  canAccessCuadre: boolean;
  canCloseShift: boolean;
}

export const USERS_CATALOG: (UserProfile & { password: string })[] = [
  {
    id: "u1",
    username: "oxenadmin",
    email: "admin@oxenburguer.com",
    password: "oxenadmin2026",
    name: "Administrador General",
    role: "admin",
    title: "Administrador General",
    canDeleteOrders: true,
    canRefund: true,
    canAccessCuadre: true,
    canCloseShift: true,
  },
  {
    id: "u2",
    username: "mesero1",
    email: "mesero1@oxenburguer.com",
    password: "mesero123",
    name: "Mesero Salón 1",
    role: "mesero",
    title: "Mesero de Salón",
    canDeleteOrders: false,
    canRefund: false,
    canAccessCuadre: false,
    canCloseShift: false,
  },
  {
    id: "u3",
    username: "mesero2",
    email: "mesero2@oxenburguer.com",
    password: "mesero123",
    name: "Mesero Salón 2",
    role: "mesero",
    title: "Mesero de Salón",
    canDeleteOrders: false,
    canRefund: false,
    canAccessCuadre: false,
    canCloseShift: false,
  },
];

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
}

export interface OrderItem {
  productId: number;
  name: string;
  price: number;
  quantity: number;
}

export interface CustomerDianData {
  docType: "CC" | "NIT" | "CE" | "PP" | "CF";
  docNumber: string;
  name: string;
  email: string;
  phone?: string;
  address?: string;
  city?: string;
}

export interface DianInvoiceData {
  isElectronic: boolean;
  dianInvoiceNumber: string;
  cufe: string;
  qrCodeUrl: string;
  validatedAt: string;
  dianStatus: "VALIDADA" | "PENDIENTE" | "RECHAZADA";
  customer: CustomerDianData;
  trackId?: string;
}

export interface Order {
  id: string;
  /** Identificador único en la base de datos. `id` es el número corto del recibo y puede repetirse otro día. */
  uid?: string;
  items: OrderItem[];
  total: number;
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
  dian?: DianInvoiceData;
}

export interface TableInfo {
  id: number;
  name: string;
  zone: string;
  capacity: number;
}

export interface TableOrder {
  tableId: number;
  tableName: string;
  items: OrderItem[];
  openedAt: string;
  openedBy?: string;
  notes?: string;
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
  notes?: string;
}

export const RESTAURANT_TABLES: TableInfo[] = [
  { id: 1, name: "Mesa 1", zone: "Salón Principal", capacity: 4 },
  { id: 2, name: "Mesa 2", zone: "Salón Principal", capacity: 4 },
  { id: 3, name: "Mesa 3", zone: "Salón Principal", capacity: 6 },
  { id: 4, name: "Mesa 4", zone: "Salón Principal", capacity: 2 },
  { id: 5, name: "Mesa 5", zone: "Salón Principal", capacity: 4 },
  { id: 6, name: "Mesa 6", zone: "Salón Principal", capacity: 6 },
  { id: 7, name: "Mesa 7", zone: "Salón Principal", capacity: 4 },
  { id: 8, name: "Mesa 8", zone: "Salón Principal", capacity: 8 },
];

const TABLES_STORAGE_KEY = "oxen-active-tables";
const CURRENT_USER_KEY = "oxen-current-user";
const CLOSINGS_STORAGE_KEY = "oxen-cash-closings";
const INITIAL_CASH_KEY = "oxen-initial-cash";
const EXPENSES_STORAGE_KEY = "oxen-expenses";

/** Hora en que empieza un nuevo día de trabajo: una venta a la 1 a. m. pertenece a la noche anterior. */
const DAY_STARTS_AT_HOUR = 4;

/** Día de trabajo en hora local. toISOString() usa UTC, y en Colombia cambia de día a las 7 p. m. */
export function getBusinessDate(now: Date = new Date()): string {
  const d = new Date(now);
  d.setHours(d.getHours() - DAY_STARTS_AT_HOUR);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** UUID v4. No usa crypto.randomUUID() porque solo existe en HTTPS y en localhost. */
function generateUid(): string {
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const hex = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
}

export function generateOrderId(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `OX-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}-${Math.floor(100 + Math.random() * 900)}`;
}

// Generador de Consecutivo y CUFE para Facturación Electrónica DIAN
export function generateDianInvoiceNumber(): string {
  const counterKey = "oxen-dian-invoice-counter";
  const current = Number(localStorage.getItem(counterKey) || "1024");
  const next = current + 1;
  localStorage.setItem(counterKey, String(next));
  return `SETP-${next}`;
}

export function generateCUFE(
  invoiceNumber: string,
  timestamp: string,
  total: number,
  customerDoc: string
): string {
  const raw = `${invoiceNumber}|${timestamp}|${total}|01|9014587892|${customerDoc}|oxen2026dian`;
  let hash = "";
  for (let i = 0; i < raw.length; i++) {
    const charCode = raw.charCodeAt(i);
    hash += ((charCode * 31 + i * 17) % 256).toString(16).padStart(2, "0");
  }
  while (hash.length < 96) {
    hash += ((hash.length * 37 + 13) % 256).toString(16).padStart(2, "0");
  }
  return hash.slice(0, 96);
}

const AUTH_USER_KEY = "oxen-authenticated-user";
const CUSTOMERS_KEY = "oxen-customers";
const DELIVERIES_KEY = "oxen-deliveries";

// ══════════════ SESIÓN Y AUTENTICACIÓN DE USUARIOS ══════════════
export function loginUser(
  identifier: string,
  pass: string
): { success: boolean; user?: UserProfile; error?: string } {
  const clean = identifier.trim().toLowerCase();
  const found = USERS_CATALOG.find(
    (u) =>
      u.username.toLowerCase() === clean ||
      (u.email && u.email.toLowerCase() === clean)
  );

  if (!found) {
    return { success: false, error: "Usuario o correo no registrado" };
  }

  if (found.password !== pass.trim()) {
    return { success: false, error: "Contraseña incorrecta" };
  }

  const { password, ...safeProfile } = found;
  localStorage.setItem(AUTH_USER_KEY, JSON.stringify(safeProfile));
  localStorage.setItem(CURRENT_USER_KEY, JSON.stringify(safeProfile));
  return { success: true, user: safeProfile };
}

export function logoutUser(): void {
  localStorage.removeItem(AUTH_USER_KEY);
}

export function getAuthSession(): UserProfile | null {
  try {
    const raw = localStorage.getItem(AUTH_USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function getCurrentUser(): UserProfile {
  try {
    const session = getAuthSession();
    if (session) return session;

    const raw = localStorage.getItem(CURRENT_USER_KEY);
    if (raw) return JSON.parse(raw);

    const { password, ...defaultUser } = USERS_CATALOG[0];
    return defaultUser;
  } catch {
    const { password, ...defaultUser } = USERS_CATALOG[0];
    return defaultUser;
  }
}

export function setCurrentUser(user: UserProfile): void {
  localStorage.setItem(CURRENT_USER_KEY, JSON.stringify(user));
  localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
}

// ══════════════ DIRECTORIO DE CLIENTES POPAYÁN ══════════════
const INITIAL_CUSTOMERS: Customer[] = [
  {
    id: "cust-1",
    name: "Juan Camilo Rodríguez",
    phone: "3104567890",
    address: "Cra. 9 # 12-45",
    neighborhood: "El Recuerdo",
    notes: "Casa blanca dos pisos, reja negra",
    ordersCount: 3,
    lastOrderDate: new Date().toISOString(),
  },
  {
    id: "cust-2",
    name: "María Fernanda López",
    phone: "3123456789",
    address: "Cl. 5 # 18-20 Apto 302",
    neighborhood: "Los Sauces",
    notes: "Tocar citófono 302, llevar datáfono",
    ordersCount: 5,
    lastOrderDate: new Date().toISOString(),
  },
  {
    id: "cust-3",
    name: "Alejandro Muñoz",
    phone: "3148901234",
    address: "Cra. 6 # 3-15",
    neighborhood: "Centro Histórico",
    notes: "Oficina segundo piso",
    ordersCount: 2,
    lastOrderDate: new Date().toISOString(),
  },
  {
    id: "cust-4",
    name: "Daniela Benavides",
    phone: "3209876543",
    address: "Cl. 15 # 24-10",
    neighborhood: "Modelo",
    notes: "Dejar en portería si demora",
    ordersCount: 4,
    lastOrderDate: new Date().toISOString(),
  },
];

export function getCustomers(): Customer[] {
  try {
    const raw = localStorage.getItem(CUSTOMERS_KEY);
    if (!raw) {
      localStorage.setItem(CUSTOMERS_KEY, JSON.stringify(INITIAL_CUSTOMERS));
      return INITIAL_CUSTOMERS;
    }
    return JSON.parse(raw);
  } catch {
    return INITIAL_CUSTOMERS;
  }
}

export function saveOrUpdateCustomer(
  custData: Omit<Customer, "id" | "ordersCount" | "lastOrderDate"> & { id?: string }
): Customer {
  const customers = getCustomers();
  const cleanPhone = custData.phone.trim();
  const cleanName = custData.name.trim();

  const existingIdx = customers.findIndex(
    (c) =>
      (cleanPhone && c.phone.trim() === cleanPhone) ||
      (custData.id && c.id === custData.id) ||
      (cleanName && c.name.toLowerCase().trim() === cleanName.toLowerCase())
  );

  if (existingIdx >= 0) {
    const existing = customers[existingIdx];
    existing.name = custData.name.trim();
    existing.phone = custData.phone.trim();
    existing.address = custData.address.trim();
    existing.neighborhood = custData.neighborhood.trim();
    if (custData.notes) existing.notes = custData.notes.trim();
    existing.ordersCount = (existing.ordersCount || 0) + 1;
    existing.lastOrderDate = new Date().toISOString();
    customers[existingIdx] = existing;
    localStorage.setItem(CUSTOMERS_KEY, JSON.stringify(customers));
    return existing;
  } else {
    const newCust: Customer = {
      id: `CUST-${Date.now().toString().slice(-6)}`,
      name: custData.name.trim(),
      phone: custData.phone.trim(),
      address: custData.address.trim(),
      neighborhood: custData.neighborhood.trim() || "Popayán",
      notes: custData.notes ? custData.notes.trim() : undefined,
      ordersCount: 1,
      lastOrderDate: new Date().toISOString(),
    };
    customers.push(newCust);
    localStorage.setItem(CUSTOMERS_KEY, JSON.stringify(customers));
    return newCust;
  }
}

export function searchCustomers(query: string): Customer[] {
  if (!query || query.trim().length < 2) return [];
  const q = query.toLowerCase().trim();
  const customers = getCustomers();
  return customers.filter(
    (c) =>
      c.phone.toLowerCase().includes(q) ||
      c.name.toLowerCase().includes(q) ||
      c.address.toLowerCase().includes(q) ||
      c.neighborhood.toLowerCase().includes(q)
  );
}

// ══════════════ GESTIÓN DE DOMICILIOS ══════════════
export function getDeliveryOrders(): DeliveryOrder[] {
  try {
    const raw = localStorage.getItem(DELIVERIES_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveDeliveryOrder(order: DeliveryOrder): void {
  const orders = getDeliveryOrders();
  const idx = orders.findIndex((o) => o.id === order.id);
  if (idx >= 0) {
    orders[idx] = order;
  } else {
    orders.unshift(order);
  }
  localStorage.setItem(DELIVERIES_KEY, JSON.stringify(orders));
}

export function updateDeliveryStatus(
  orderId: string,
  status: "preparacion" | "en_camino" | "entregado" | "cancelado",
  assignedDeliveryPerson?: string
): DeliveryOrder | null {
  const orders = getDeliveryOrders();
  const order = orders.find((o) => o.id === orderId);
  if (!order) return null;

  order.status = status;
  if (status === "en_camino") {
    order.dispatchedAt = new Date().toISOString();
    if (assignedDeliveryPerson) {
      order.assignedDeliveryPerson = assignedDeliveryPerson;
    }
  } else if (status === "entregado") {
    order.deliveredAt = new Date().toISOString();
    if (!order.orderRefId) {
      order.orderRefId = registerDeliverySale(order).id;
    }
  }
  localStorage.setItem(DELIVERIES_KEY, JSON.stringify(orders));
  return order;
}

/** Un domicilio entregado es una venta: sin esto su dinero no aparece en el cierre de caja. */
function registerDeliverySale(delivery: DeliveryOrder): Order {
  const sale: Order = {
    id: generateOrderId(),
    items: delivery.items,
    total: delivery.total,
    // Si no se eligió medio de pago, se cobró en la puerta.
    paymentMethod: delivery.paymentMethod === "pendiente" ? "efectivo" : delivery.paymentMethod,
    amountPaid: delivery.total,
    change: 0,
    timestamp: new Date().toISOString(),
    tableName: `Domicilio ${delivery.deliveryNumber || delivery.orderNumber}`,
    status: "completed",
    soldBy: delivery.soldBy || getCurrentUser().name,
  };
  saveOrder(sale);
  return sale;
}

export function generateDeliveryOrderNumber(): string {
  const countKey = "oxen-delivery-counter";
  const cur = Number(localStorage.getItem(countKey) || "100");
  const next = cur + 1;
  localStorage.setItem(countKey, String(next));
  return `DOM-${next}`;
}

// ══════════════ SALDO INICIAL Y GASTOS ══════════════
export function getInitialCash(): number {
  try {
    const raw = localStorage.getItem(INITIAL_CASH_KEY);
    return raw !== null ? Number(raw) : 0;
  } catch {
    return 0;
  }
}

export function setInitialCash(val: number): void {
  localStorage.setItem(INITIAL_CASH_KEY, String(val));
}

export function getTodayExpenses(): Expense[] {
  const today = getBusinessDate();
  const key = `${EXPENSES_STORAGE_KEY}-${today}`;
  try {
    return JSON.parse(localStorage.getItem(key) || "[]");
  } catch {
    return [];
  }
}

export function addExpense(description: string, amount: number, paymentMethod: "efectivo" | "otros" = "efectivo"): Expense {
  const today = getBusinessDate();
  const key = `${EXPENSES_STORAGE_KEY}-${today}`;
  const expenses = getTodayExpenses();

  const expense: Expense = {
    id: `G-${Date.now().toString().slice(-5)}`,
    description,
    amount,
    paymentMethod,
    timestamp: new Date().toISOString(),
    createdBy: getCurrentUser().name,
  };

  expenses.push(expense);
  localStorage.setItem(key, JSON.stringify(expenses));
  return expense;
}

// ══════════════ MESAS ACTIVAS ══════════════
export function getActiveTableOrders(): Record<number, TableOrder> {
  try {
    const raw = localStorage.getItem(TABLES_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function saveOrderToTable(
  tableId: number,
  tableName: string,
  newItems: OrderItem[],
  openedBy?: string,
  notes?: string
): void {
  const activeTables = getActiveTableOrders();
  const existing = activeTables[tableId];

  if (existing) {
    const itemMap = new Map<number, OrderItem>();
    existing.items.forEach((item) => itemMap.set(item.productId, { ...item }));

    newItems.forEach((item) => {
      if (itemMap.has(item.productId)) {
        const cur = itemMap.get(item.productId)!;
        cur.quantity += item.quantity;
      } else {
        itemMap.set(item.productId, { ...item });
      }
    });

    activeTables[tableId] = {
      ...existing,
      items: Array.from(itemMap.values()),
      notes: notes || existing.notes,
    };
  } else {
    activeTables[tableId] = {
      tableId,
      tableName,
      items: newItems,
      openedAt: new Date().toISOString(),
      openedBy: openedBy || getCurrentUser().name,
      notes,
    };
  }

  localStorage.setItem(TABLES_STORAGE_KEY, JSON.stringify(activeTables));
}

export function clearTableOrder(tableId: number): void {
  const activeTables = getActiveTableOrders();
  delete activeTables[tableId];
  localStorage.setItem(TABLES_STORAGE_KEY, JSON.stringify(activeTables));
}

// ══════════════ OPERACIONES DE MESAS (CAMBIAR / UNIR / DOMICILIO) ══════════════
export function moveTableOrder(
  fromTableId: number,
  toTableId: number,
  toTableName: string
): boolean {
  const activeTables = getActiveTableOrders();
  const sourceOrder = activeTables[fromTableId];
  if (!sourceOrder) return false;

  const targetOrder = activeTables[toTableId];
  if (targetOrder) {
    // Si la mesa destino ya tiene comanda, combinamos productos
    const itemMap = new Map<number, OrderItem>();
    targetOrder.items.forEach((item) => itemMap.set(item.productId, { ...item }));
    sourceOrder.items.forEach((item) => {
      if (itemMap.has(item.productId)) {
        itemMap.get(item.productId)!.quantity += item.quantity;
      } else {
        itemMap.set(item.productId, { ...item });
      }
    });
    activeTables[toTableId] = {
      ...targetOrder,
      items: Array.from(itemMap.values()),
      notes: [targetOrder.notes, sourceOrder.notes].filter(Boolean).join(" • "),
    };
  } else {
    activeTables[toTableId] = {
      ...sourceOrder,
      tableId: toTableId,
      tableName: toTableName,
    };
  }

  delete activeTables[fromTableId];
  localStorage.setItem(TABLES_STORAGE_KEY, JSON.stringify(activeTables));
  return true;
}

export function mergeTableOrders(
  sourceTableId: number,
  targetTableId: number
): boolean {
  const activeTables = getActiveTableOrders();
  const source = activeTables[sourceTableId];
  const target = activeTables[targetTableId];
  if (!source || !target) return false;

  const itemMap = new Map<number, OrderItem>();
  target.items.forEach((item) => itemMap.set(item.productId, { ...item }));
  source.items.forEach((item) => {
    if (itemMap.has(item.productId)) {
      itemMap.get(item.productId)!.quantity += item.quantity;
    } else {
      itemMap.set(item.productId, { ...item });
    }
  });

  activeTables[targetTableId] = {
    ...target,
    items: Array.from(itemMap.values()),
    notes: [target.notes, source.notes].filter(Boolean).join(" • "),
  };

  delete activeTables[sourceTableId];
  localStorage.setItem(TABLES_STORAGE_KEY, JSON.stringify(activeTables));
  return true;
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
    neighborhood: deliveryData.neighborhood || "Popayán",
    notes: deliveryData.notes,
  });

  const deliveryNumber = generateDeliveryOrderNumber();
  const deliveryOrder: DeliveryOrder = {
    id: `DELIV-${Date.now()}`,
    deliveryNumber,
    orderNumber: deliveryNumber,
    customer,
    customerName: deliveryData.customerName.trim(),
    customerPhone: deliveryData.customerPhone.trim(),
    customerAddress: deliveryData.customerAddress.trim(),
    neighborhood: (deliveryData.neighborhood || "Popayán").trim(),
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
  clearTableOrder(tableId);
  return deliveryOrder;
}

export function getOccupiedTablesCount(): number {
  const active = getActiveTableOrders();
  return Object.keys(active).length;
}

// ══════════════ VENTAS / COBROS ══════════════
export function getTodayOrders(): Order[] {
  const today = getBusinessDate();
  const key = `oxen-orders-${today}`;
  try {
    return JSON.parse(localStorage.getItem(key) || "[]") as Order[];
  } catch {
    return [];
  }
}

export function saveOrder(newOrder: Order): void {
  const order: Order = { ...newOrder, uid: newOrder.uid || generateUid() };
  const today = getBusinessDate();
  const key = `oxen-orders-${today}`;
  const existing = getTodayOrders();
  existing.push(order);
  localStorage.setItem(key, JSON.stringify(existing));

  if (order.tableNumber) {
    clearTableOrder(order.tableNumber);
  }
  queueSale(order);
}

export type ReturnDestination = "mesa" | "mostrador" | "none";

export interface RefundResult {
  success: boolean;
  restoredTo?: string;
  items?: OrderItem[];
  tableInfo?: TableInfo | null;
}

export function refundOrder(
  orderId: string,
  reason: string,
  refundedBy: string,
  destination: ReturnDestination = "mesa",
  customTableId?: number,
  customTableName?: string
): RefundResult {
  const today = getBusinessDate();
  const key = `oxen-orders-${today}`;
  const orders = getTodayOrders();

  const index = orders.findIndex((o) => o.id === orderId);
  if (index === -1) return { success: false };

  const order = orders[index];

  orders[index] = {
    ...order,
    status: "refunded",
    refundedAt: new Date().toISOString(),
    refundReason: reason,
    refundedBy,
  };

  localStorage.setItem(key, JSON.stringify(orders));
  queueSale(orders[index]);

  // Restaurar a la mesa o al mostrador según la elección
  if (destination === "mesa") {
    const tableId = customTableId || order.tableNumber || 1;
    const foundTable = RESTAURANT_TABLES.find((t) => t.id === tableId);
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
          zone: "Salón Principal",
          capacity: 4,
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

// Resumen del turno / Movimiento de Caja estilo VectorPOS
export function getDailySummary() {
  const today = getBusinessDate();
  const orders = getTodayOrders();
  const expenses = getTodayExpenses();
  const initialCash = getInitialCash();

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

  // Saldo actual en efectivo (Saldo Inicial + Ventas Efectivo - Gastos Efectivo)
  const currentCashBalance = initialCash + totalCash - expensesCash;

  // Clasificación de ventas
  const mesasOrders = completed.filter(o => o.tableNumber && o.tableNumber !== 99);
  const domicilioOrders = completed.filter(o => o.tableNumber === 99 || (o.tableName && o.tableName.toLowerCase().includes("domicilio")));
  const mostradorOrders = completed.filter(o => !o.tableNumber && (!o.tableName || !o.tableName.toLowerCase().includes("domicilio")));

  return {
    date: today,
    initialCash,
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
export function getCashClosings(): CashClosing[] {
  try {
    const raw = localStorage.getItem(CLOSINGS_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function closeCashShift(
  closedBy: string,
  initialCash: number,
  actualCashCounted: number,
  notes?: string
): CashClosing {
  const summary = getDailySummary();
  const expectedCash = initialCash + summary.totalCash - summary.expensesCash;
  const cashDifference = actualCashCounted - expectedCash;

  const closing: CashClosing = {
    id: `CIERRE-${Date.now().toString().slice(-6)}`,
    closedAt: new Date().toISOString(),
    closedBy,
    initialCash,
    totalSales: summary.totalSales,
    totalCash: summary.totalCash,
    totalCard: summary.totalCard,
    totalBancolombia: summary.totalBancolombia,
    totalNequi: summary.totalNequi,
    totalDaviplata: summary.totalDaviplata,
    totalTransfer: summary.totalTransfer,
    totalRefunded: summary.totalRefunded,
    ordersCount: summary.orderCount,
    refundsCount: summary.refundCount,
    actualCashCounted,
    cashDifference,
    notes,
  };

  const closings = getCashClosings();
  closings.unshift(closing);
  localStorage.setItem(CLOSINGS_STORAGE_KEY, JSON.stringify(closings));

  // Archivar órdenes del día bajo la clave del cierre y resetear
  const today = getBusinessDate();
  const shiftKey = `oxen-shift-orders-${closing.id}`;
  localStorage.setItem(shiftKey, JSON.stringify(summary.orders));
  localStorage.removeItem(`oxen-orders-${today}`);
  localStorage.removeItem(`${EXPENSES_STORAGE_KEY}-${today}`);

  return closing;
}
