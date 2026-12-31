import { randomBytes } from 'crypto';
import { NextFunction, Request, Response, Router } from 'express';
import type { DataSource } from 'typeorm';
import { audit, Db, one, q } from './db';
import { attemptLimiter, checkPassword, DUMMY_HASH, hashPassword, hashToken, newToken, sameText } from './security';
import { defaultTables, fail, HttpError, object, oneOf, password, text, username } from './validate';

export type Role = 'owner' | 'admin' | 'waiter';
export interface Me {
  userId: string; username: string; name: string; role: Role; mustChangePassword: boolean;
  businessId: string; branchIds: string[]; tokenHash: string;
}
declare global {
  namespace Express { interface Request { me?: Me } }
}

const COOKIE = 'mesavia_session';
const SESSION_HOURS = 16; // cubre un turno largo; después hay que volver a entrar
const MAX_FAILED = 8;

export const wrap = (h: (req: Request, res: Response) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) => { h(req, res).catch(next); };

const COUNTRIES = {
  CO: { currency: 'COP', decimals: 0, timezone: 'America/Bogota', tax: 'INC', methods: ['efectivo', 'tarjeta', 'bancolombia', 'nequi', 'daviplata', 'transferencia'], fees: [4000, 5000, 6000, 0] },
  GB: { currency: 'GBP', decimals: 2, timezone: 'Europe/London', tax: 'VAT', methods: ['efectivo', 'tarjeta', 'transferencia'], fees: [250, 350, 0] },
  IE: { currency: 'EUR', decimals: 2, timezone: 'Europe/Dublin', tax: 'VAT', methods: ['efectivo', 'tarjeta', 'transferencia'], fees: [300, 400, 0] },
  NL: { currency: 'EUR', decimals: 2, timezone: 'Europe/Amsterdam', tax: 'BTW', methods: ['efectivo', 'tarjeta', 'transferencia'], fees: [300, 400, 0] },
} as const;

export interface NewBusiness { businessName: string; branchName: string; country: keyof typeof COUNTRIES; name: string; username: string; password: string; temporary?: boolean }

export function parseNewBusiness(body: unknown): NewBusiness {
  const b = object(body);
  return {
    businessName: text(b.businessName, 'El nombre del negocio', 80),
    branchName: text(b.branchName, 'El nombre de la sucursal', 60),
    country: oneOf(b.country, Object.keys(COUNTRIES) as (keyof typeof COUNTRIES)[], 'El país'),
    name: text(b.name, 'Tu nombre', 80),
    username: username(b.username),
    password: password(b.password),
  };
}

/** Crea el negocio con su primera sucursal y su dueño. Adopta los datos del prototipo si todavía no tienen dueño. */
export async function createBusiness(tx: Db, n: NewBusiness): Promise<void> {
  const c = COUNTRIES[n.country];
  const orphan = await one(tx, 'SELECT id FROM business b WHERE NOT EXISTS (SELECT 1 FROM app_user u WHERE u.business_id = b.id) LIMIT 1');
  let businessId: string;
  if (orphan) {
    businessId = orphan.id;
    await q(tx, 'UPDATE business SET name = $2 WHERE id = $1', [businessId, n.businessName]);
    await q(tx, 'UPDATE branch SET name = $2 WHERE business_id = $1', [businessId, n.branchName]);
  } else {
    businessId = (await q(tx,
      `INSERT INTO business (name, country, currency, decimals, timezone, tax_name, payment_methods, delivery_fees)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
      [n.businessName, n.country, c.currency, c.decimals, c.timezone, c.tax, JSON.stringify(c.methods), JSON.stringify(c.fees)]))[0].id;
    await q(tx, 'INSERT INTO branch (business_id, name, tables) VALUES ($1, $2, $3)', [businessId, n.branchName, JSON.stringify(defaultTables(8))]);
  }
  const [user] = await q(tx,
    `INSERT INTO app_user (business_id, username, name, role, password_hash, must_change_password)
     VALUES ($1, $2, $3, 'owner', $4, $5) RETURNING id`,
    [businessId, n.username, n.name, await hashPassword(n.password), !!n.temporary]);
  await audit(tx, { businessId, userId: user.id }, 'negocio.creado', { name: n.businessName });
}

function readCookie(req: Request): string | undefined {
  for (const part of (req.headers.cookie ?? '').split(';')) {
    const [k, v] = part.trim().split('=');
    if (k === COOKIE) return v;
  }
}

async function openSession(db: Db, req: Request, res: Response, userId: string): Promise<void> {
  const token = newToken();
  await q(db, 'DELETE FROM user_session WHERE expires_at < now()');
  await q(db, `INSERT INTO user_session (token_hash, user_id, expires_at) VALUES ($1, $2, now() + interval '${SESSION_HOURS} hours')`, [hashToken(token), userId]);
  // httpOnly: el JavaScript de la página no puede leerla. strict: otros sitios no pueden usarla.
  res.cookie(COOKIE, token, { httpOnly: true, sameSite: 'strict', secure: req.secure, path: '/api', maxAge: SESSION_HOURS * 3600_000 });
}

/** Rechaza todo lo que no tenga una sesión vigente. */
export const requireUser = (db: DataSource) => wrapNext(async (req) => {
  const token = readCookie(req);
  const row = token && await one(db,
    `SELECT u.id, u.username, u.name, u.role, u.must_change_password, u.business_id, s.token_hash,
            ARRAY(SELECT b.id::text FROM branch b WHERE b.business_id = u.business_id AND b.active
                  AND (u.role = 'owner' OR EXISTS (SELECT 1 FROM user_branch ub WHERE ub.user_id = u.id AND ub.branch_id = b.id))) AS branches
     FROM user_session s JOIN app_user u ON u.id = s.user_id
     WHERE s.token_hash = $1 AND s.expires_at > now() AND u.active`, [hashToken(token)]);
  if (!row) throw new HttpError(401, 'Inicia sesión para continuar');
  req.me = {
    userId: row.id, username: row.username, name: row.name, role: row.role, mustChangePassword: row.must_change_password,
    businessId: row.business_id, branchIds: row.branches, tokenHash: row.token_hash,
  };
});

export const requireFreshPassword = (req: Request, _res: Response, next: NextFunction) =>
  next(req.me!.mustChangePassword ? new HttpError(403, 'Primero cambia tu contraseña temporal') : undefined);

export const requireRole = (...roles: Role[]) => (req: Request, _res: Response, next: NextFunction) =>
  next(roles.includes(req.me!.role) ? undefined : new HttpError(403, 'Tu usuario no tiene permiso para esto'));

function wrapNext(h: (req: Request) => Promise<void>) {
  return (req: Request, _res: Response, next: NextFunction) => { h(req).then(() => next(), next); };
}

export async function profile(db: Db, me: Me) {
  const b = await one(db, 'SELECT * FROM business WHERE id = $1', [me.businessId]);
  const branches = await q(db, 'SELECT id, name, address, phone, tables FROM branch WHERE id = ANY($1::uuid[]) ORDER BY name', [me.branchIds]);
  return {
    user: { id: me.userId, username: me.username, name: me.name, role: me.role, mustChangePassword: me.mustChangePassword },
    business: {
      name: b.name, country: b.country, currency: b.currency, decimals: b.decimals, timezone: b.timezone,
      taxName: b.tax_name, taxRate: Number(b.tax_rate), taxId: b.tax_id, receiptFooter: b.receipt_footer,
      paymentMethods: b.payment_methods, deliveryFees: b.delivery_fees, version: b.version,
    },
    branches: branches.map((x) => ({ id: x.id, name: x.name, address: x.address, phone: x.phone, tables: x.tables })),
  };
}

export function authRoutes(db: DataSource): Router {
  const r = Router();
  const perIp = attemptLimiter(30, 15 * 60_000);
  const setupCode = process.env.SETUP_CODE || randomBytes(6).toString('hex');
  const needsSetup = async (x: Db) => !(await one(x, 'SELECT 1 FROM app_user LIMIT 1'));

  // El primer dueño se crea con un código que solo ve quien administra el servidor.
  if (!process.env.SETUP_CODE) {
    needsSetup(db).then((yes) => yes && console.log(`🔑 Código para crear el primer negocio: ${setupCode}`)).catch(() => undefined);
  }
  r.get('/setup', wrap(async (_req, res) => res.json({ needed: await needsSetup(db) })));
  r.post('/setup', wrap(async (req, res) => {
    if (perIp.blocked(req.ip!)) fail('Demasiados intentos. Espera 15 minutos', 429);
    const body = object(req.body);
    if (!sameText(String(body.code ?? ''), setupCode)) {
      perIp.fail(req.ip!);
      fail('El código de instalación no es correcto', 403);
    }
    const data = parseNewBusiness(body);
    await db.transaction(async (tx) => {
      await q(tx, "SELECT pg_advisory_xact_lock(hashtext('setup'))");
      if (!(await needsSetup(tx))) fail('El sistema ya está instalado', 409);
      await createBusiness(tx, data);
    });
    res.status(201).json({ ok: true });
  }));

  r.post('/auth/login', wrap(async (req, res) => {
    if (perIp.blocked(req.ip!)) fail('Demasiados intentos. Espera 15 minutos', 429);
    const { username: name, password: pass } = object(req.body);
    if (typeof name !== 'string' || typeof pass !== 'string' || pass.length > 200) fail('Escribe usuario y contraseña');
    const user = await one(db, 'SELECT *, locked_until > now() AS locked FROM app_user WHERE username = $1 AND active', [name.trim().toLowerCase()]);
    const ok = await checkPassword(pass, user?.password_hash ?? (await DUMMY_HASH));
    if (!user || user.locked || !ok) {
      perIp.fail(req.ip!);
      if (user && !user.locked) {
        const [u] = await q(db,
          `UPDATE app_user SET failed_logins = CASE WHEN failed_logins + 1 >= $2 THEN 0 ELSE failed_logins + 1 END,
             locked_until = CASE WHEN failed_logins + 1 >= $2 THEN now() + interval '15 minutes' END
           WHERE id = $1 RETURNING locked_until`, [user.id, MAX_FAILED]);
        if (u.locked_until) await audit(db, { businessId: user.business_id, userId: user.id }, 'acceso.bloqueado', { ip: req.ip });
      }
      // Mismo mensaje en todos los casos: no revela si el usuario existe o está bloqueado.
      fail('Usuario o contraseña incorrectos. Tras varios intentos la cuenta se bloquea 15 minutos', 401);
    }
    await q(db, 'UPDATE app_user SET failed_logins = 0, locked_until = NULL WHERE id = $1', [user.id]);
    await openSession(db, req, res, user.id);
    await audit(db, { businessId: user.business_id, userId: user.id }, 'acceso.entrada', { ip: req.ip });
    res.json({ ok: true });
  }));

  r.post('/auth/logout', wrap(async (req, res) => {
    const token = readCookie(req);
    if (token) await q(db, 'DELETE FROM user_session WHERE token_hash = $1', [hashToken(token)]);
    res.clearCookie(COOKIE, { path: '/api' });
    res.json({ ok: true });
  }));

  r.get('/auth/me', requireUser(db), wrap(async (req, res) => res.json(await profile(db, req.me!))));

  r.post('/auth/password', requireUser(db), wrap(async (req, res) => {
    const me = req.me!;
    if (perIp.blocked(req.ip!)) fail('Demasiados intentos. Espera 15 minutos', 429);
    const body = object(req.body);
    const user = await one(db, 'SELECT password_hash FROM app_user WHERE id = $1', [me.userId]);
    if (typeof body.current !== 'string' || !(await checkPassword(body.current.slice(0, 200), user.password_hash))) {
      perIp.fail(req.ip!);
      fail('La contraseña actual no es correcta', 403);
    }
    const next = password(body.next);
    if (next === body.current) fail('La contraseña nueva debe ser distinta');
    await q(db, 'UPDATE app_user SET password_hash = $2, must_change_password = false WHERE id = $1', [me.userId, await hashPassword(next)]);
    await q(db, 'DELETE FROM user_session WHERE user_id = $1 AND token_hash <> $2', [me.userId, me.tokenHash]);
    await audit(db, me, 'usuario.cambio_contrasena');
    res.json({ ok: true });
  }));
  return r;
}
