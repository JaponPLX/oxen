import type { SaleItem, SaleStatus } from './entity/Sale';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const PAYMENT_METHODS = ['efectivo', 'tarjeta', 'datafono', 'bancolombia', 'nequi', 'daviplata', 'transferencia'];
const MAX_INTEGER = 2_147_483_647; // límite de integer en PostgreSQL

export class InvalidSaleError extends Error {}

export interface SaleInput {
  uid: string;
  receiptNumber: string;
  items: SaleItem[];
  total: number;
  paymentMethod: string;
  amountPaid: number;
  change: number;
  tableName: string | null;
  soldBy: string;
  soldAt: Date;
  status: SaleStatus;
  refundedAt: Date | null;
  refundReason: string | null;
  refundedBy: string | null;
}

function fail(message: string): never {
  throw new InvalidSaleError(message);
}

function text(value: unknown, field: string): string {
  if (typeof value !== 'string' || !value.trim() || value.length > 500) fail(`${field} no es válido`);
  return value as string;
}

function optionalText(value: unknown, field: string): string | null {
  return value === undefined || value === null || value === '' ? null : text(value, field);
}

function pesos(value: unknown, field: string): number {
  if (!Number.isInteger(value) || (value as number) < 0 || (value as number) > MAX_INTEGER) {
    fail(`${field} debe ser un número entero de pesos`);
  }
  return value as number;
}

function date(value: unknown, field: string): Date {
  const parsed = new Date(text(value, field));
  if (Number.isNaN(parsed.getTime())) fail(`${field} no es una fecha válida`);
  return parsed;
}

function item(value: any): SaleItem {
  if (!value || !Number.isInteger(value.productId)) fail('Hay un producto sin identificador');
  if (!Number.isInteger(value.quantity) || value.quantity < 1) fail('La cantidad debe ser 1 o más');
  return {
    productId: value.productId,
    name: text(value.name, 'El nombre del producto'),
    price: pesos(value.price, 'El precio'),
    quantity: value.quantity,
  };
}

/** Revisa lo que envía la caja y devuelve solo los campos conocidos. */
export function parseSale(uid: string, body: any): SaleInput {
  if (!UUID.test(uid)) fail('uid no es válido');
  if (!body || typeof body !== 'object') fail('Falta la venta');
  if (!Array.isArray(body.items) || body.items.length === 0) fail('La venta no tiene productos');
  if (!PAYMENT_METHODS.includes(body.paymentMethod)) fail('El medio de pago no es válido');
  if (body.status !== 'completed' && body.status !== 'refunded') fail('El estado no es válido');
  const refunded = body.status === 'refunded';

  return {
    uid: uid.toLowerCase(),
    receiptNumber: text(body.id, 'El número de recibo'),
    items: body.items.map(item),
    total: pesos(body.total, 'El total'),
    paymentMethod: body.paymentMethod,
    amountPaid: pesos(body.amountPaid, 'El valor pagado'),
    change: pesos(body.change, 'El cambio'),
    tableName: optionalText(body.tableName, 'La mesa'),
    soldBy: text(body.soldBy, 'El vendedor'),
    soldAt: date(body.timestamp, 'La fecha de venta'),
    status: body.status,
    refundedAt: refunded ? date(body.refundedAt, 'La fecha de devolución') : null,
    refundReason: refunded ? text(body.refundReason, 'El motivo de la devolución') : null,
    refundedBy: refunded ? text(body.refundedBy, 'Quién hizo la devolución') : null,
  };
}
