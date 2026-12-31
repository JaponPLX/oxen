import { NextFunction, Request, Response, Router } from 'express';
import type { DataSource, EntityManager } from 'typeorm';
import { Me, requireRole, wrap } from './auth';
import { audit, one, q } from './db';
import { doc, DocKind, fail, HttpError, integer, Item, list, object, oneOf, optionalText, sale as parseSale, SaleInput, text, uuid } from './validate';

const KINDS = ['customer', 'delivery', 'expense', 'table'] as const;
const FINISHED = ['entregado', 'cancelado'];

const saleRow = (s: any) => ({
  uid: s.uid, id: s.receipt_number, number: s.number, items: s.items, total: s.total, discount: s.discount, tip: s.tip,
  deliveryFee: s.delivery_fee, paymentMethod: s.payment_method, amountPaid: s.amount_paid, change: s.change,
  tableNumber: s.table_number ?? undefined, tableName: s.table_name ?? undefined, soldBy: s.sold_by,
  timestamp: s.sold_at.toISOString(), status: s.status, refundedAt: s.refunded_at?.toISOString(),
  refundReason: s.refund_reason ?? undefined, refundedBy: s.refunded_by ?? undefined, closed: s.closing_id !== null,
});

const quantities = (items: Pick<Item, 'productId' | 'quantity'>[] = []) => {
  const m = new Map<number, number>();
  for (const i of items) m.set(i.productId, (m.get(i.productId) ?? 0) + i.quantity);
  return m;
};
/** Lo que había en `before` y ya no está en `after`. */
const removed = (before: Item[] = [], after: Item[] = []) => {
  const left = quantities(after);
  return [...quantities(before)].map(([id, n]) => [id, n - (left.get(id) ?? 0)] as const).filter(([, n]) => n > 0);
};
const covers = (items: Item[], needed: (readonly [number, number])[]) => {
  const have = quantities(items);
  return needed.every(([id, n]) => (have.get(id) ?? 0) >= n);
};
const sameItems = (a: Item[], b: Item[]) =>
  removed(a, b).length === 0 && removed(b, a).length === 0;

/** Los cambios de una sucursal se hacen de uno en uno: dos equipos no pueden pisarse. */
const lock = (tx: EntityManager, branchId: string) => q(tx, 'SELECT id FROM branch WHERE id = $1 FOR UPDATE', [branchId]);

async function saveSale(tx: EntityManager, me: Me, branchId: string, s: SaleInput): Promise<void> {
  const old = await one(tx, 'SELECT * FROM sale WHERE uid = $1', [s.uid]);
  if (old) {
    if (old.branch_id !== branchId) fail('La venta es de otra sucursal', 409);
    if (old.total !== s.total || !sameItems(old.items, s.items)) fail('Esta cuenta ya se había cobrado desde otro equipo, con otro valor. Revísala con el administrador', 409);
    return; // un reintento de la misma venta
  }
  const [{ n }] = await q(tx, 'UPDATE branch SET sale_counter = sale_counter + 1 WHERE id = $1 RETURNING sale_counter AS n', [branchId]);
  await q(tx,
    `INSERT INTO sale (uid, branch_id, number, receipt_number, items, total, discount, tip, delivery_fee, payment_method, amount_paid,
       change, table_number, table_name, sold_by, sold_at, status, recorded_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, 'completed', $17)`,
    [s.uid, branchId, n, s.receiptNumber, JSON.stringify(s.items), s.total, s.discount, s.tip, s.deliveryFee, s.paymentMethod,
      s.amountPaid, s.change, s.tableNumber, s.tableName, s.soldBy, s.soldAt, me.userId]);

  if (s.discount) await audit(tx, me, 'venta.descuento', { recibo: s.receiptNumber, descuento: s.discount, total: s.total }, branchId);
  // Un precio distinto al del menú no bloquea la venta (pudo cambiar mientras no había internet), pero queda anotado.
  const prices = await q(tx, 'SELECT id, price FROM product WHERE business_id = $1 AND id = ANY($2::int[])', [me.businessId, s.items.map((i) => i.productId)]);
  const odd = s.items.filter((i) => prices.find((p) => p.id === i.productId)?.price !== i.price);
  if (odd.length) await audit(tx, me, 'venta.precio_distinto', { recibo: s.receiptNumber, productos: odd }, branchId);
}

interface Op { id: string; kind: DocKind; key: string; version: number; data: Record<string, any> | null; reason: string; ref: string }

function parseOp(value: unknown): Op {
  const o = object(value, 'El cambio');
  const kind = oneOf(o.kind, KINDS, 'El tipo');
  const key = text(o.key, 'La clave', 80);
  const data = o.data === null ? null : doc(kind, o.data);
  if (data && kind === 'table' && String(data.tableId) !== key) fail('La mesa no coincide');
  if (data && kind !== 'table' && data.id !== key) fail('El identificador no coincide');
  return { id: uuid(o.id, 'El cambio'), kind, key, version: integer(o.version, 'La versión'), data, reason: optionalText(o.reason, 'El motivo', 20), ref: optionalText(o.ref, 'La referencia', 120) };
}

/** Reglas de quién puede cambiar qué. Se revisan en el servidor: la pantalla no es una barrera. */
async function checkRules(tx: EntityManager, me: Me, branchId: string, op: Op, before: Record<string, any> | null): Promise<void> {
  const manager = me.role !== 'waiter';
  if (op.kind === 'expense') {
    if (!manager) fail('Solo un administrador registra gastos', 403);
    if (before || !op.data) fail('Un gasto registrado no se cambia', 409);
    await audit(tx, me, 'caja.gasto', { descripcion: op.data!.description, valor: op.data!.amount }, branchId);
  }
  if (op.kind === 'customer' && !op.data) {
    if (!manager) fail('Solo un administrador borra clientes', 403);
    await audit(tx, me, 'cliente.eliminado', {}, branchId);
  }
  if (op.kind === 'delivery') {
    if (!op.data) fail('Un domicilio se cancela, no se borra', 409);
    if (before && FINISHED.includes(before.status)) fail('Ese domicilio ya terminó', 409);
    if (before && !sameItems(before.items, op.data!.items)) fail('Los productos de un domicilio no se cambian', 409);
    if (op.data!.status === 'entregado') {
      const paid = await one(tx, 'SELECT items FROM sale WHERE uid = $1 AND branch_id = $2', [op.data!.saleUid, branchId]);
      if (!paid || !sameItems(paid.items, op.data!.items)) fail('Falta la venta de ese domicilio', 409);
    }
    if (op.data!.status === 'cancelado') await audit(tx, me, 'domicilio.cancelado', { numero: op.data!.orderNumber, total: op.data!.total }, branchId);
  }
  if (op.kind === 'table') {
    const gone = removed(before?.items, op.data?.items);
    if (!gone.length) return;
    if (op.reason === 'paid') {
      // Cada producto cobrado sirve para sacar ese producto de una mesa una sola vez.
      const paid = await one(tx, 'SELECT items, settled FROM sale WHERE uid = $1 AND branch_id = $2', [uuid(op.ref, 'La venta'), branchId]);
      const used = gone.map(([productId, quantity]) => ({ productId, quantity }));
      if (paid && covers(paid.items, [...quantities([...paid.settled, ...used])])) {
        await q(tx, 'UPDATE sale SET settled = $2 WHERE uid = $1', [op.ref, JSON.stringify([...paid.settled, ...used])]);
        return;
      }
    }
    if (op.reason === 'moved') {
      const [kind, ...rest] = op.ref.split('/');
      const target = await one(tx, 'SELECT data FROM branch_doc WHERE branch_id = $1 AND kind = $2 AND key = $3', [branchId, kind, rest.join('/')]);
      if (target?.data && covers(target.data.items ?? [], gone)) {
        await audit(tx, me, 'mesa.trasladada', { mesa: before!.tableName, a: target.data.tableName ?? target.data.orderNumber }, branchId);
        return;
      }
    }
    if (!manager) fail('Solo un administrador puede quitar productos de una mesa', 403);
    await audit(tx, me, 'mesa.anulada', { mesa: before!.tableName, productos: before!.items, quitados: gone }, branchId);
  }
}

async function applyOp(tx: EntityManager, me: Me, branchId: string, op: Op) {
  const done = await one(tx, 'SELECT version FROM applied_op WHERE branch_id = $1 AND op_id = $2', [branchId, op.id]);
  if (done) return { id: op.id, status: 'ok', version: done.version };
  const current = await one(tx, 'SELECT version, data FROM branch_doc WHERE branch_id = $1 AND kind = $2 AND key = $3', [branchId, op.kind, op.key]);
  if ((current?.version ?? 0) !== op.version) return { id: op.id, status: 'conflict' };
  await checkRules(tx, me, branchId, op, current?.data ?? null);
  const version = op.version + 1;
  await q(tx,
    `INSERT INTO branch_doc (branch_id, kind, key, version, data, seq, updated_by) VALUES ($1, $2, $3, $4, $5, nextval('change_seq'), $6)
     ON CONFLICT (branch_id, kind, key) DO UPDATE SET version = $4, data = $5, seq = excluded.seq, updated_by = $6, updated_at = now()`,
    [branchId, op.kind, op.key, version, op.data && JSON.stringify(op.data), me.userId]);
  await q(tx, 'INSERT INTO applied_op (branch_id, op_id, version) VALUES ($1, $2, $3)', [branchId, op.id, version]);
  return { id: op.id, status: 'ok', version };
}

const message = (e: unknown) => {
  if (e instanceof HttpError) return e.message;
  throw e;
};

export async function sync(db: DataSource, me: Me, branchId: string, value: unknown) {
  const body = object(value);
  const since = integer(body.since, 'La posición', 0, Number.MAX_SAFE_INTEGER);
  const sales = list(body.sales ?? [], 'Las ventas', 100);
  const ops = list(body.ops ?? [], 'Los cambios', 200);

  return db.transaction(async (tx) => {
    await lock(tx, branchId);
    const saleResults: object[] = [];
    const extraSales: string[] = [];
    for (const raw of sales) {
      const uid = String((raw as any)?.uid);
      try {
        await saveSale(tx, me, branchId, parseSale(raw));
        saleResults.push({ uid, status: 'ok' });
      } catch (e) {
        saleResults.push({ uid, status: 'rejected', error: message(e) });
        if (/^[0-9a-f-]{36}$/i.test(uid)) extraSales.push(uid);
      }
    }

    const results: object[] = [];
    const extraDocs: string[] = [];
    const parsed: Op[] = [];
    for (const raw of ops) {
      try { parsed.push(parseOp(raw)); } catch (e) {
        const o = raw as any;
        results.push({ id: o?.id, status: 'rejected', error: message(e) });
        extraDocs.push(`${o?.kind}/${o?.key}`);
      }
    }
    // Primero lo que llega a una mesa y después lo que sale, para poder comprobar los traslados.
    parsed.sort((a, b) => KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind) || Number(!!a.reason) - Number(!!b.reason) || Number(!a.data) - Number(!b.data));
    for (const op of parsed) {
      let result: { id: string; status: string; error?: string };
      try { result = await applyOp(tx, me, branchId, op); } catch (e) {
        result = { id: op.id, status: 'rejected', error: message(e) };
      }
      results.push(result);
      if (result.status !== 'ok') extraDocs.push(`${op.kind}/${op.key}`);
    }

    const docs = await q(tx,
      `SELECT kind, key, version, data FROM branch_doc
       WHERE branch_id = $1 AND ((seq > $2 AND ($2 > 0 OR data IS NOT NULL)) OR kind || '/' || key = ANY($3::text[]))`, [branchId, since, extraDocs]);
    const changed = await q(tx,
      `SELECT * FROM sale WHERE branch_id = $1 AND ((seq > $2 AND ($2 > 0 OR closing_id IS NULL)) OR uid::text = ANY($3::text[])) ORDER BY sold_at`, [branchId, since, extraSales]);
    const [{ seq, version }] = await q(tx,
      `SELECT greatest((SELECT coalesce(max(seq), 0) FROM branch_doc WHERE branch_id = $1), (SELECT coalesce(max(seq), 0) FROM sale WHERE branch_id = $1))::float8 AS seq,
              (SELECT version FROM business WHERE id = $2) AS version`, [branchId, me.businessId]);
    return { seq, businessVersion: version, sales: changed.map(saleRow), docs, saleResults, results };
  });
}

async function refund(db: DataSource, me: Me, branchId: string, uid: string, reason: string) {
  return db.transaction(async (tx) => {
    await lock(tx, branchId);
    const s = await one(tx, 'SELECT * FROM sale WHERE uid = $1 AND branch_id = $2', [uid, branchId]);
    if (!s) fail('La venta no existe', 404);
    if (s.status === 'refunded') fail('Esa venta ya se había devuelto', 409);
    if (s.closing_id) fail('Esa venta es de una caja ya cerrada', 409);
    const [row] = await q(tx,
      `UPDATE sale SET status = 'refunded', refunded_at = now(), refund_reason = $2, refunded_by = $3, seq = nextval('change_seq')
       WHERE uid = $1 RETURNING *`, [uid, reason, me.name]);
    await audit(tx, me, 'venta.devolucion', { recibo: s.receipt_number, total: s.total, motivo: reason }, branchId);
    return saleRow(row);
  });
}

async function closeShift(db: DataSource, me: Me, branchId: string, body: Record<string, any>) {
  const counted = integer(body.actualCashCounted, 'El efectivo contado');
  const initialCash = integer(body.initialCash ?? 0, 'La base');
  const notes = optionalText(body.notes, 'Las notas', 500);
  return db.transaction(async (tx) => {
    await lock(tx, branchId);
    const pending = await q(tx,
      `SELECT kind FROM branch_doc WHERE branch_id = $1 AND data IS NOT NULL
         AND (kind = 'table' OR (kind = 'delivery' AND data->>'status' NOT IN ('entregado', 'cancelado')))`, [branchId]);
    if (pending.length) fail('Hay mesas o domicilios sin cobrar en esta sucursal', 409);

    // Los totales salen de las ventas guardadas aquí, no de lo que diga la caja.
    const byMethod = await q(tx,
      `SELECT payment_method AS method, count(*)::int AS n, sum(total)::float8 AS total FROM sale
       WHERE branch_id = $1 AND closing_id IS NULL AND status = 'completed' GROUP BY 1`, [branchId]);
    const [back] = await q(tx, `SELECT count(*)::int AS n, coalesce(sum(total), 0)::float8 AS total FROM sale WHERE branch_id = $1 AND closing_id IS NULL AND status = 'refunded'`, [branchId]);
    const expenses = (await q(tx, `SELECT data FROM branch_doc WHERE branch_id = $1 AND kind = 'expense' AND data IS NOT NULL ORDER BY seq`, [branchId])).map((e) => e.data);
    const sum = (...m: string[]) => byMethod.filter((x) => m.includes(x.method)).reduce((t, x) => t + x.total, 0);
    const expensesCash = expenses.filter((e) => e.paymentMethod === 'efectivo').reduce((t, e) => t + e.amount, 0);
    const [{ n: number }] = await q(tx, 'UPDATE branch SET closing_counter = closing_counter + 1 WHERE id = $1 RETURNING closing_counter AS n', [branchId]);
    const data = {
      initialCash, notes: notes || undefined, actualCashCounted: counted,
      totalSales: byMethod.reduce((t, x) => t + x.total, 0), ordersCount: byMethod.reduce((t, x) => t + x.n, 0),
      totalCash: sum('efectivo'), totalCard: sum('tarjeta', 'datafono'), totalBancolombia: sum('bancolombia'),
      totalNequi: sum('nequi'), totalDaviplata: sum('daviplata'), totalTransfer: sum('transferencia'),
      totalRefunded: back.total, refundsCount: back.n, expensesCash, expenses,
      cashDifference: counted - (initialCash + sum('efectivo') - expensesCash),
    };
    const [c] = await q(tx, 'INSERT INTO cash_closing (branch_id, number, closed_by, closed_by_user, data) VALUES ($1, $2, $3, $4, $5) RETURNING *',
      [branchId, number, me.name, me.userId, JSON.stringify(data)]);
    await q(tx, `UPDATE sale SET closing_id = $2, seq = nextval('change_seq') WHERE branch_id = $1 AND closing_id IS NULL`, [branchId, c.id]);
    await q(tx, `UPDATE branch_doc SET data = NULL, version = version + 1, seq = nextval('change_seq') WHERE branch_id = $1 AND kind IN ('expense', 'delivery') AND data IS NOT NULL`, [branchId]);
    await q(tx, `DELETE FROM applied_op WHERE branch_id = $1 AND at < now() - interval '30 days'`, [branchId]);
    await audit(tx, me, 'caja.cierre', { numero: number, ventas: data.totalSales, diferencia: data.cashDifference }, branchId);
    return { id: `CIERRE-${number}`, closedAt: c.closed_at.toISOString(), closedBy: c.closed_by, ...data };
  });
}

export function branchRoutes(db: DataSource): Router {
  const r = Router({ mergeParams: true });
  // Ninguna ruta de sucursal se atiende sin comprobar que la persona trabaja en ella.
  const member = (req: Request<any>, _res: Response, next: NextFunction) =>
    next(req.me!.branchIds.includes(String(req.params.branchId).toLowerCase()) ? undefined : new HttpError(403, 'No tienes acceso a esa sucursal'));
  const branchOf = (req: Request<any>) => String(req.params.branchId).toLowerCase();
  const managers = requireRole('owner', 'admin');

  r.post('/sync', member, wrap(async (req, res) => res.json(await sync(db, req.me!, branchOf(req), req.body))));
  r.post('/sales/:uid/refund', member, managers, wrap(async (req, res) =>
    res.json(await refund(db, req.me!, branchOf(req), uuid(req.params.uid, 'La venta'), text(object(req.body).reason, 'El motivo', 300)))));
  r.post('/closings', member, managers, wrap(async (req, res) => res.status(201).json(await closeShift(db, req.me!, branchOf(req), object(req.body)))));
  r.get('/closings', member, managers, wrap(async (req, res) => {
    const rows = await q(db, 'SELECT * FROM cash_closing WHERE branch_id = $1 ORDER BY number DESC LIMIT 60', [branchOf(req)]);
    res.json(rows.map((c) => ({ id: `CIERRE-${c.number}`, closedAt: c.closed_at.toISOString(), closedBy: c.closed_by, ...c.data })));
  }));
  return r;
}
