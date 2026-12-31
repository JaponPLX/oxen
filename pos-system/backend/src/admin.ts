import { Request, Router } from 'express';
import type { DataSource } from 'typeorm';
import { Me, profile, requireRole, wrap } from './auth';
import { audit, Db, one, q, touchBusiness } from './db';
import { hashPassword, temporaryPassword } from './security';
import { defaultTables, fail, imageUrl, integer, list, object, oneOf, optionalText, PAYMENT_METHODS, tables, text, username, uuid } from './validate';

const productRow = (p: any) => ({
  id: p.id, name: p.name, price: p.price, category: p.category, description: p.description, image: p.image, available: p.available,
});
const branchRow = (b: any) => ({ id: b.id, name: b.name, address: b.address, phone: b.phone, tables: b.tables, active: b.active });

function parseProduct(body: unknown) {
  const p = object(body, 'El producto');
  return {
    name: text(p.name, 'El nombre', 80),
    price: integer(p.price, 'El precio', 0, 100_000_000),
    category: text(p.category, 'La categoría', 40),
    description: optionalText(p.description, 'La descripción', 300),
    image: imageUrl(p.image),
    available: p.available !== false,
  };
}
const duplicate = (message: string) => (e: any): never => (e?.code === '23505' || e?.driverError?.code === '23505' ? fail(message, 409) : (() => { throw e; })());

/** Un administrador solo maneja meseros de sus propias sucursales. El dueño maneja a todos. */
async function manageable(db: Db, me: Me, id: string) {
  const u = await one(db,
    `SELECT u.*, ARRAY(SELECT branch_id::text FROM user_branch WHERE user_id = u.id) AS branches
     FROM app_user u WHERE u.id = $1 AND u.business_id = $2`, [uuid(id, 'El usuario'), me.businessId]);
  if (!u) fail('El usuario no existe', 404);
  if (me.role !== 'owner' && (u.role !== 'waiter' || !u.branches.every((b: string) => me.branchIds.includes(b)))) {
    fail('Tu usuario no tiene permiso para esto', 403);
  }
  return u;
}

async function parseAssignment(db: Db, me: Me, body: Record<string, any>) {
  const role = oneOf(body.role, me.role === 'owner' ? ['owner', 'admin', 'waiter'] as const : ['waiter'] as const, 'El rol');
  const branchIds = role === 'owner' ? [] : [...new Set(list(body.branchIds, 'Las sucursales', 200).map((b) => uuid(b, 'La sucursal')))];
  if (role !== 'owner') {
    if (!branchIds.length) fail('Elige al menos una sucursal');
    const own = await q(db, 'SELECT id::text FROM branch WHERE business_id = $1 AND id = ANY($2::uuid[])', [me.businessId, branchIds]);
    if (own.length !== branchIds.length || (me.role !== 'owner' && !branchIds.every((b) => me.branchIds.includes(b)))) {
      fail('Una de las sucursales no es tuya', 403);
    }
  }
  return { role, branchIds };
}
const setBranches = async (tx: Db, userId: string, ids: string[]) => {
  await q(tx, 'DELETE FROM user_branch WHERE user_id = $1', [userId]);
  await q(tx, 'INSERT INTO user_branch (user_id, branch_id) SELECT $1, unnest($2::uuid[])', [userId, ids]);
};

export function adminRoutes(db: DataSource): Router {
  const r = Router();
  const managers = requireRole('owner', 'admin');
  const owner = requireRole('owner');

  // ── Productos ──
  r.get('/products', wrap(async (req, res) => {
    const rows = await q(db, 'SELECT * FROM product WHERE business_id = $1 ORDER BY id', [req.me!.businessId]);
    res.json(rows.map(productRow));
  }));
  const insertProduct = (tx: Db, me: Me, p: ReturnType<typeof parseProduct>) => q(tx,
    `INSERT INTO product (business_id, name, price, category, description, image, available)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
    [me.businessId, p.name, p.price, p.category, p.description, p.image, p.available]
  ).catch(duplicate(`Ya existe un producto llamado "${p.name}"`));

  r.post('/products', managers, wrap(async (req, res) => {
    const me = req.me!;
    const parsed = list(object(req.body).products, 'La lista de productos', 500).map(parseProduct);
    if (!parsed.length) fail('No hay productos');
    const rows = await db.transaction(async (tx) => {
      const out = [];
      for (const p of parsed) out.push((await insertProduct(tx, me, p))[0]);
      await touchBusiness(tx, me.businessId);
      await audit(tx, me, 'producto.creado', { nombres: parsed.map((p) => p.name).slice(0, 50), cantidad: parsed.length });
      return out;
    });
    res.status(201).json(rows.map(productRow));
  }));
  r.put('/products/:id', managers, wrap(async (req, res) => {
    const me = req.me!;
    const id = integer(Number(req.params.id), 'El producto', 1);
    const p = parseProduct(req.body);
    const before = await one(db, 'SELECT * FROM product WHERE id = $1 AND business_id = $2', [id, me.businessId]);
    if (!before) fail('El producto no existe', 404);
    const row = await db.transaction(async (tx) => {
      const [saved] = await q(tx,
        `UPDATE product SET name = $3, price = $4, category = $5, description = $6, image = $7, available = $8
         WHERE id = $1 AND business_id = $2 RETURNING *`,
        [id, me.businessId, p.name, p.price, p.category, p.description, p.image, p.available]).catch(duplicate('Ya existe un producto con ese nombre'));
      await touchBusiness(tx, me.businessId);
      if (before.price !== p.price) await audit(tx, me, 'producto.precio', { nombre: p.name, antes: before.price, ahora: p.price });
      return saved;
    });
    res.json(productRow(row));
  }));
  r.delete('/products/:id', managers, wrap(async (req, res) => {
    const me = req.me!;
    const [gone] = await q(db, 'DELETE FROM product WHERE id = $1 AND business_id = $2 RETURNING name', [integer(Number(req.params.id), 'El producto', 1), me.businessId]);
    if (!gone) fail('El producto no existe', 404);
    await touchBusiness(db, me.businessId);
    await audit(db, me, 'producto.eliminado', { nombre: gone.name });
    res.json({ ok: true });
  }));

  // ── Negocio ──
  r.put('/business', owner, wrap(async (req, res) => {
    const me = req.me!;
    const b = object(req.body);
    const rate = Number(b.taxRate);
    if (!(rate >= 0 && rate <= 100)) fail('El impuesto debe estar entre 0 y 100');
    const methods = [...new Set(list(b.paymentMethods, 'Los medios de pago', 10).map((m) => oneOf(m, PAYMENT_METHODS, 'El medio de pago')))];
    if (!methods.length) fail('Elige al menos un medio de pago');
    const fees = list(b.deliveryFees, 'Los domicilios', 8).map((f) => integer(f, 'El valor del domicilio', 0, 100_000_000));
    await q(db,
      `UPDATE business SET name = $2, tax_name = $3, tax_rate = $4, tax_id = $5, receipt_footer = $6, payment_methods = $7,
         delivery_fees = $8, version = version + 1 WHERE id = $1`,
      [me.businessId, text(b.name, 'El nombre', 80), optionalText(b.taxName, 'El impuesto', 20), rate, optionalText(b.taxId, 'La identificación', 40),
        optionalText(b.receiptFooter, 'El mensaje del recibo', 200), JSON.stringify(methods), JSON.stringify(fees)]);
    await audit(db, me, 'negocio.editado');
    res.json(await profile(db, me));
  }));

  // ── Sucursales ──
  const parseBranch = (body: unknown) => {
    const b = object(body);
    return [text(b.name, 'El nombre', 60), optionalText(b.address, 'La dirección', 200), optionalText(b.phone, 'El teléfono', 40), b.active !== false] as const;
  };
  r.get('/branches', managers, wrap(async (req, res) => {
    const me = req.me!;
    const rows = await q(db, 'SELECT * FROM branch WHERE business_id = $1 ORDER BY name', [me.businessId]);
    res.json(rows.filter((b) => me.role === 'owner' || me.branchIds.includes(b.id)).map(branchRow));
  }));
  r.post('/branches', owner, wrap(async (req, res) => {
    const me = req.me!;
    const [row] = await q(db, 'INSERT INTO branch (business_id, name, address, phone, active, tables) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *',
      [me.businessId, ...parseBranch(req.body), JSON.stringify(defaultTables(integer(req.body.tableCount, 'El número de mesas', 1, 100)))]).catch(duplicate('Ya existe una sucursal con ese nombre'));
    await touchBusiness(db, me.businessId);
    await audit(db, me, 'sucursal.creada', { nombre: row.name }, row.id);
    res.status(201).json(branchRow(row));
  }));
  r.put('/branches/:id', owner, wrap(async (req, res) => {
    const me = req.me!;
    const id = uuid(req.params.id, 'La sucursal');
    const values = parseBranch(req.body);
    if (!values[3]) {
      const open = await one(db,
        `SELECT EXISTS (SELECT 1 FROM sale WHERE branch_id = b.id AND closing_id IS NULL)
             OR EXISTS (SELECT 1 FROM branch_doc WHERE branch_id = b.id AND data IS NOT NULL
                        AND (kind = 'table' OR (kind = 'delivery' AND data->>'status' IN ('preparacion', 'en_camino')))) AS yes
         FROM branch b WHERE id = $1 AND business_id = $2`, [id, me.businessId]);
      if (open?.yes) fail('Primero cobra lo pendiente y cierra la caja de esa sucursal', 409);
      const others = await one(db, 'SELECT 1 FROM branch WHERE business_id = $1 AND active AND id <> $2', [me.businessId, id]);
      if (!others) fail('Debe quedar al menos una sucursal activa', 409);
    }
    const [row] = await q(db, 'UPDATE branch SET name = $3, address = $4, phone = $5, active = $6 WHERE id = $1 AND business_id = $2 RETURNING *',
      [id, me.businessId, ...values]).catch(duplicate('Ya existe una sucursal con ese nombre'));
    if (!row) fail('La sucursal no existe', 404);
    await touchBusiness(db, me.businessId);
    await audit(db, me, 'sucursal.editada', { nombre: row.name, activa: row.active }, id);
    res.json(branchRow(row));
  }));

  /** El plano de mesas es solo del dueño. `base` es el plano que tenía al empezar: si otra persona lo cambió, no se pisa. */
  r.put('/branches/:id/tables', owner, wrap(async (req, res) => {
    const me = req.me!;
    const id = uuid(req.params.id, 'La sucursal');
    const body = object(req.body);
    const next = tables(body.tables);
    const base = tables(body.base);
    await db.transaction(async (tx) => {
      const branch = await one(tx, 'SELECT tables FROM branch WHERE id = $1 AND business_id = $2 FOR UPDATE', [id, me.businessId]);
      if (!branch) fail('La sucursal no existe', 404);
      const before = tables(branch.tables);
      if (JSON.stringify(before) !== JSON.stringify(base)) fail('Otra persona cambió las mesas mientras tanto. Cancela y vuelve a organizarlas', 409);
      const gone = before.filter((t) => !next.some((n) => n.id === t.id));
      const open = await q(tx, `SELECT key FROM branch_doc WHERE branch_id = $1 AND kind = 'table' AND data IS NOT NULL AND key = ANY($2::text[])`, [id, gone.map((t) => String(t.id))]);
      const busy = gone.filter((t) => open.some((o) => o.key === String(t.id))).map((t) => t.name);
      if (busy.length) fail(`Con cuenta abierta: ${busy.join(', ')}. Cobra antes de quitar`, 409);
      await q(tx, 'UPDATE branch SET tables = $2 WHERE id = $1', [id, JSON.stringify(next)]);
      await touchBusiness(tx, me.businessId);
      await audit(tx, me, 'sucursal.mesas', { mesas: next.length, agregadas: next.filter((n) => !before.some((t) => t.id === n.id)).map((t) => t.name), quitadas: gone.map((t) => t.name) }, id);
    });
    res.json(await profile(db, me));
  }));

  // ── Usuarios ──
  r.get('/users', managers, wrap(async (req, res) => {
    const me = req.me!;
    const rows = await q(db,
      `SELECT u.id, u.username, u.name, u.role, u.active, ARRAY(SELECT branch_id::text FROM user_branch WHERE user_id = u.id) AS "branchIds"
       FROM app_user u WHERE u.business_id = $1 ORDER BY u.name`, [me.businessId]);
    res.json(rows.filter((u) => me.role === 'owner' || (u.role === 'waiter' && u.branchIds.every((b: string) => me.branchIds.includes(b)))));
  }));
  r.post('/users', managers, wrap(async (req, res) => {
    const me = req.me!;
    const b = object(req.body);
    const { role, branchIds } = await parseAssignment(db, me, b);
    const name = text(b.name, 'El nombre', 80);
    const user = username(b.username);
    const temp = temporaryPassword();
    const hash = await hashPassword(temp);
    await db.transaction(async (tx) => {
      const [row] = await q(tx,
        `INSERT INTO app_user (business_id, username, name, role, password_hash, must_change_password)
         VALUES ($1, $2, $3, $4, $5, true) RETURNING id`, [me.businessId, user, name, role, hash]).catch(duplicate('Ese usuario ya existe: elige otro'));
      await setBranches(tx, row.id, branchIds);
      await audit(tx, me, 'usuario.creado', { usuario: user, rol: role });
    });
    // Se muestra una sola vez; la persona debe cambiarla al entrar.
    res.status(201).json({ temporaryPassword: temp });
  }));
  r.put('/users/:id', managers, wrap(async (req, res) => {
    const me = req.me!;
    const target = await manageable(db, me, req.params.id);
    const b = object(req.body);
    const { role, branchIds } = await parseAssignment(db, me, b);
    const active = b.active !== false;
    if (target.id === me.userId && (!active || role !== target.role)) fail('No puedes quitarte tu propio acceso', 409);
    await db.transaction(async (tx) => {
      await q(tx, 'UPDATE app_user SET name = $2, role = $3, active = $4 WHERE id = $1', [target.id, text(b.name, 'El nombre', 80), role, active]);
      await setBranches(tx, target.id, branchIds);
      if (!active) await q(tx, 'DELETE FROM user_session WHERE user_id = $1', [target.id]);
      await audit(tx, me, 'usuario.editado', { usuario: target.username, rol: role, activo: active });
    });
    res.json({ ok: true });
  }));
  r.post('/users/:id/reset-password', managers, wrap(async (req, res) => {
    const me = req.me!;
    const target = await manageable(db, me, req.params.id);
    if (target.id === me.userId) fail('Usa "Cambiar mi contraseña"', 409);
    const temp = temporaryPassword();
    await q(db, 'UPDATE app_user SET password_hash = $2, must_change_password = true, failed_logins = 0, locked_until = NULL WHERE id = $1', [target.id, await hashPassword(temp)]);
    await q(db, 'DELETE FROM user_session WHERE user_id = $1', [target.id]);
    await audit(db, me, 'usuario.contrasena_restablecida', { usuario: target.username });
    res.json({ temporaryPassword: temp });
  }));

  // ── Informes ──
  const day = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) ? v : fail('La fecha no es válida'));
  const visible = (req: Request) => req.me!.branchIds;

  r.get('/report', managers, wrap(async (req, res) => {
    const from = day(req.query.from), to = day(req.query.to);
    // El día de trabajo empieza a las 4 a. m.: lo vendido a la 1 a. m. es de la noche anterior.
    const where = `s.branch_id = ANY($1::uuid[]) AND s.status = 'completed'
      AND s.sold_at >= (($2::date + time '04:00') AT TIME ZONE b.timezone)
      AND s.sold_at < (($3::date + 1 + time '04:00') AT TIME ZONE b.timezone)`;
    const join = 'FROM sale s JOIN branch br ON br.id = s.branch_id JOIN business b ON b.id = br.business_id';
    const params = [visible(req), from, to];
    const [branches, days, products] = await Promise.all([
      q(db, `SELECT br.id, br.name, count(*)::int AS sales, sum(s.total)::float8 AS total,
                    coalesce(sum(s.total) FILTER (WHERE s.payment_method = 'efectivo'), 0)::float8 AS cash,
                    sum(s.discount)::float8 AS discount, sum(s.tip)::float8 AS tip
             ${join} WHERE ${where} GROUP BY br.id ORDER BY total DESC`, params),
      q(db, `SELECT to_char((s.sold_at AT TIME ZONE b.timezone) - interval '4 hours', 'YYYY-MM-DD') AS day, sum(s.total)::float8 AS total
             ${join} WHERE ${where} GROUP BY 1 ORDER BY 1`, params),
      q(db, `SELECT i->>'name' AS name, sum((i->>'quantity')::int)::int AS units, sum((i->>'quantity')::int * (i->>'price')::float8)::float8 AS total
             ${join} CROSS JOIN LATERAL jsonb_array_elements(s.items) i WHERE ${where} GROUP BY 1 ORDER BY total DESC LIMIT 10`, params),
    ]);
    res.json({ branches, days, products });
  }));
  r.get('/audit', managers, wrap(async (req, res) => {
    const me = req.me!;
    const rows = await q(db,
      `SELECT a.at, a.action, a.detail, u.name AS "user", br.name AS branch
       FROM audit_log a LEFT JOIN app_user u ON u.id = a.user_id LEFT JOIN branch br ON br.id = a.branch_id
       WHERE a.business_id = $1 AND ($2 OR a.branch_id = ANY($3::uuid[])) ORDER BY a.id DESC LIMIT 200`,
      [me.businessId, me.role === 'owner', me.branchIds]);
    res.json(rows);
  }));
  return r;
}
