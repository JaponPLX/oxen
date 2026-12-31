export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export const fail = (message: string, status = 400): never => {
  throw new HttpError(status, message);
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_INTEGER = 2_147_483_647; // límite de integer en PostgreSQL
export const PAYMENT_METHODS = ['efectivo', 'tarjeta', 'datafono', 'bancolombia', 'nequi', 'daviplata', 'transferencia'];

export function object(v: unknown, what = 'La solicitud'): Record<string, any> {
  if (!v || typeof v !== 'object' || Array.isArray(v)) fail(`${what} no es válida`);
  return v as Record<string, any>;
}
export function uuid(v: unknown, what: string): string {
  if (typeof v !== 'string' || !UUID.test(v)) fail(`${what} no es válido`);
  return (v as string).toLowerCase();
}
export function text(v: unknown, what: string, max = 200): string {
  if (typeof v !== 'string' || !v.trim() || v.length > max || /[\u0000]|\p{Surrogate}/u.test(v)) fail(`${what} no es válido`);
  return (v as string).trim();
}
export function optionalText(v: unknown, what: string, max = 200): string {
  return v === undefined || v === null || v === '' ? '' : text(v, what, max);
}
export function integer(v: unknown, what: string, min = 0, max = MAX_INTEGER): number {
  if (!Number.isInteger(v) || (v as number) < min || (v as number) > max) fail(`${what} no es válido`);
  return v as number;
}
export function date(v: unknown, what: string): Date {
  const d = new Date(text(v, what));
  if (Number.isNaN(d.getTime())) fail(`${what} no es una fecha válida`);
  return d;
}
export function list(v: unknown, what: string, max: number): unknown[] {
  if (!Array.isArray(v) || v.length > max) fail(`${what} no es válido`);
  return v as unknown[];
}
export function oneOf<T extends string>(v: unknown, options: readonly T[], what: string): T {
  if (!options.includes(v as T)) fail(`${what} no es válido`);
  return v as T;
}
export function username(v: unknown): string {
  const u = text(v, 'El usuario', 60).toLowerCase();
  if (!/^[a-z0-9._@+-]{3,60}$/.test(u)) fail('El usuario debe tener 3 o más letras, números, puntos o guiones, sin espacios');
  return u;
}
export function password(v: unknown): string {
  if (typeof v !== 'string' || v.length < 10 || v.length > 200) fail('La contraseña debe tener al menos 10 caracteres');
  return v as string;
}
/** Solo imágenes por HTTPS: evita direcciones javascript: o data:. */
export function imageUrl(v: unknown): string {
  const s = optionalText(v, 'La imagen', 500);
  if (s && !/^https:\/\/[^\s"'<>]+$/.test(s)) fail('La imagen debe ser una dirección https://');
  return s;
}

// El plano de cada zona es una cuadrícula. La pantalla usa las mismas medidas (data/plano.ts).
const PLAN_COLS = 6, PLAN_ROWS = 20, MAX_TABLES = 100;
const MAX_TABLE_ID = 9999;
export interface Table { id: number; name: string; zone: string; col: number; row: number }

export function tables(v: unknown): Table[] {
  const out = list(v, 'La lista de mesas', MAX_TABLES).map((x) => {
    const t = object(x, 'La mesa');
    return {
      id: integer(t.id, 'La mesa', 1, MAX_TABLE_ID),
      name: text(t.name, 'El nombre de la mesa', 20),
      zone: text(t.zone, 'El nombre de la zona', 24),
      col: integer(t.col, 'El lugar de la mesa', 0, PLAN_COLS - 1),
      row: integer(t.row, 'El lugar de la mesa', 0, PLAN_ROWS - 1),
    };
  });
  if (!out.length) fail('Debe quedar al menos una mesa');
  const repeated = (key: (t: Table) => string | number) => {
    const seen = new Set<string | number>();
    return out.find((t) => seen.size === seen.add(key(t)).size);
  };
  const name = repeated((t) => t.name.toLowerCase());
  if (name) fail(`Hay dos mesas llamadas "${name.name}"`);
  if (repeated((t) => t.id) || repeated((t) => `${t.zone}/${t.col}/${t.row}`)) fail('Hay dos mesas en el mismo lugar');
  return out;
}
export function defaultTables(count: number): Table[] {
  const cols = count > 16 ? PLAN_COLS : 4;
  return Array.from({ length: count }, (_, i) => ({ id: i + 1, name: `Mesa ${i + 1}`, zone: 'Salón', col: i % cols, row: Math.floor(i / cols) }));
}

export interface Item { productId: number; name: string; price: number; quantity: number }

export function items(v: unknown): Item[] {
  const out = list(v, 'La lista de productos', 200).map((x) => {
    const i = object(x, 'El producto');
    return {
      productId: integer(i.productId, 'El producto', 1),
      name: text(i.name, 'El nombre del producto'),
      price: integer(i.price, 'El precio'),
      quantity: integer(i.quantity, 'La cantidad', 1, 9999),
    };
  });
  if (!out.length) fail('No hay productos');
  return out;
}

export interface SaleInput {
  uid: string; receiptNumber: string; items: Item[]; total: number; discount: number; tip: number; deliveryFee: number;
  paymentMethod: string; amountPaid: number; change: number; tableNumber: number | null; tableName: string | null;
  soldBy: string; soldAt: Date;
}

/** Revisa lo que envía la caja, comprueba que las cuentas cuadren y devuelve solo los campos conocidos. */
export function sale(value: unknown): SaleInput {
  const s = object(value, 'La venta');
  const out: SaleInput = {
    uid: uuid(s.uid, 'El identificador de la venta'),
    receiptNumber: text(s.id, 'El número de recibo', 40),
    items: items(s.items),
    total: integer(s.total, 'El total'),
    discount: integer(s.discount ?? 0, 'El descuento'),
    tip: integer(s.tip ?? 0, 'La propina'),
    deliveryFee: integer(s.deliveryFee ?? 0, 'El domicilio'),
    paymentMethod: oneOf(s.paymentMethod, PAYMENT_METHODS, 'El medio de pago'),
    amountPaid: integer(s.amountPaid, 'El valor recibido'),
    change: integer(s.change, 'El cambio'),
    tableNumber: s.tableNumber == null ? null : integer(s.tableNumber, 'La mesa', 1, MAX_TABLE_ID),
    tableName: optionalText(s.tableName, 'La mesa') || null,
    soldBy: text(s.soldBy, 'El vendedor'),
    soldAt: date(s.timestamp, 'La fecha de venta'),
  };
  if (out.soldAt.getTime() > Date.now() + 10 * 60_000) fail('La fecha de la venta está en el futuro: revisa la hora del equipo');
  const subtotal = out.items.reduce((n, i) => n + i.price * i.quantity, 0);
  if (out.discount > subtotal) fail('El descuento es mayor que la cuenta');
  if (subtotal - out.discount + out.tip + out.deliveryFee !== out.total) fail('El total no coincide con los productos');
  if (out.amountPaid - out.change !== out.total) fail('El pago no coincide con el total');
  return out;
}

export type DocKind = 'table' | 'delivery' | 'customer' | 'expense';

/** Deja pasar solo los campos conocidos de cada documento. */
export function doc(kind: DocKind, value: unknown): Record<string, any> {
  const d = object(value, 'El dato');
  const opt = (k: string, max = 300) => {
    const v = optionalText(d[k], k, max);
    return v ? { [k]: v } : {};
  };
  if (kind === 'table') {
    return {
      tableId: integer(d.tableId, 'La mesa', 1, MAX_TABLE_ID),
      tableName: text(d.tableName, 'La mesa'),
      items: items(d.items),
      openedAt: date(d.openedAt, 'La hora de apertura').toISOString(),
      openedBy: text(d.openedBy, 'Quien abrió la mesa'),
      saleUid: uuid(d.saleUid, 'El identificador de la cuenta'),
      ...opt('notes', 1000),
    };
  }
  if (kind === 'customer') {
    return {
      id: text(d.id, 'El cliente'),
      name: text(d.name, 'El nombre'),
      phone: optionalText(d.phone, 'El teléfono', 40),
      address: optionalText(d.address, 'La dirección', 300),
      neighborhood: optionalText(d.neighborhood, 'El barrio'),
      ordersCount: integer(d.ordersCount ?? 0, 'Los pedidos'),
      lastOrderDate: date(d.lastOrderDate, 'La fecha').toISOString(),
      ...opt('notes', 500),
    };
  }
  if (kind === 'expense') {
    return {
      id: text(d.id, 'El gasto'),
      description: text(d.description, 'La descripción', 300),
      amount: integer(d.amount, 'El valor', 1),
      paymentMethod: oneOf(d.paymentMethod, ['efectivo', 'otros'], 'El medio'),
      timestamp: date(d.timestamp, 'La fecha').toISOString(),
      createdBy: text(d.createdBy, 'Quien registró'),
    };
  }
  const lines = items(d.items);
  const subtotal = lines.reduce((n, i) => n + i.price * i.quantity, 0);
  const deliveryFee = integer(d.deliveryFee, 'El domicilio');
  if (d.subtotal !== subtotal || d.total !== subtotal + deliveryFee) fail('El total del domicilio no coincide');
  return {
    id: text(d.id, 'El domicilio'),
    orderNumber: text(d.orderNumber, 'El número', 40),
    deliveryNumber: text(d.orderNumber, 'El número', 40),
    customer: doc('customer', d.customer),
    customerName: text(d.customerName, 'El cliente'),
    customerPhone: optionalText(d.customerPhone, 'El teléfono', 40),
    customerAddress: optionalText(d.customerAddress, 'La dirección', 300),
    neighborhood: optionalText(d.neighborhood, 'El barrio'),
    items: lines,
    subtotal,
    deliveryFee,
    total: subtotal + deliveryFee,
    paymentMethod: oneOf(d.paymentMethod, [...PAYMENT_METHODS, 'pendiente'], 'El medio de pago'),
    status: oneOf(d.status, ['preparacion', 'en_camino', 'entregado', 'cancelado'], 'El estado'),
    createdAt: date(d.createdAt, 'La fecha').toISOString(),
    saleUid: uuid(d.saleUid, 'El identificador de la cuenta'),
    ...opt('dispatchedAt'), ...opt('deliveredAt'), ...opt('assignedDeliveryPerson'),
    ...opt('deliveryNotes', 500), ...opt('notes', 500), ...opt('soldBy'), ...opt('takenBy'), ...opt('orderRefId'),
  };
}
