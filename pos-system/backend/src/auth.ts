import bcrypt from 'bcrypt';
import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { DataSource } from 'typeorm';
import { User, UserRole } from './entity/User';

const HASH_ROUNDS = 12;
const TOKEN_LIFE = '12h'; // un turno
const MAX_FAILURES = 5;
const LOCK_MS = 15 * 60 * 1000;

export interface SessionUser {
  id: number;
  username: string;
  name: string;
  role: UserRole;
}

export class InvalidUserError extends Error {}

/** Sin una clave propia cualquiera podría fabricar un token, así que no hay valor por defecto. */
export function jwtSecret(): string {
  const secret = process.env.JWT_SECRET || '';
  if (secret.length < 32) throw new Error('JWT_SECRET debe tener 32 caracteres o más');
  return secret;
}

const cleanUsername = (value: unknown) => (typeof value === 'string' ? value.trim().toLowerCase() : '');

export async function createUser(db: DataSource, body: any): Promise<SessionUser> {
  const username = cleanUsername(body?.username);
  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  const { role, password } = body ?? {};

  if (!/^[a-z0-9._-]{3,40}$/.test(username)) {
    throw new InvalidUserError('El usuario debe tener de 3 a 40 letras, números, puntos o guiones');
  }
  if (!name || name.length > 100) throw new InvalidUserError('El nombre no es válido');
  if (role !== 'admin' && role !== 'mesero') throw new InvalidUserError('El rol debe ser admin o mesero');
  // bcrypt ignora lo que pase de 72 bytes.
  if (typeof password !== 'string' || password.length < 10 || Buffer.byteLength(password) > 72) {
    throw new InvalidUserError('La contraseña debe tener entre 10 y 72 caracteres');
  }

  const repo = db.getRepository(User);
  if (await repo.findOneBy({ username })) throw new InvalidUserError('Ese usuario ya existe');
  const saved = await repo.save(repo.create({ username, name, role, passwordHash: await bcrypt.hash(password, HASH_ROUNDS) }));
  return { id: saved.id, username, name, role };
}

/** Crea el primer administrador con ADMIN_USERNAME y ADMIN_PASSWORD. Si ya hay usuarios, no hace nada. */
export async function ensureAdmin(db: DataSource): Promise<void> {
  if ((await db.getRepository(User).count()) > 0) return;
  const { ADMIN_USERNAME: username, ADMIN_PASSWORD: password } = process.env;
  if (!username || !password) {
    console.warn('⚠️ No hay usuarios. Define ADMIN_USERNAME y ADMIN_PASSWORD para crear el administrador.');
    return;
  }
  await createUser(db, { username, password, name: 'Administrador', role: 'admin' });
  console.log(`👤 Administrador creado: ${username}`);
}

// Intentos fallidos por origen y usuario. En memoria: se borran al reiniciar el servidor.
const failures = new Map<string, { count: number; until: number }>();

function recordFailure(key: string): void {
  const now = Date.now();
  for (const [k, f] of failures) if (f.until <= now) failures.delete(k);
  failures.set(key, { count: (failures.get(key)?.count ?? 0) + 1, until: now + LOCK_MS });
}

// Se compara siempre contra un hash, para que un usuario que no existe tarde lo mismo que uno que sí.
const unknownUserHash = bcrypt.hash('no-existe', HASH_ROUNDS);

export function login(db: DataSource) {
  return async (req: Request, res: Response) => {
    const username = cleanUsername(req.body?.username);
    const password = req.body?.password;
    if (!username || typeof password !== 'string' || !password) {
      return res.status(400).json({ error: 'Falta el usuario o la contraseña' });
    }

    const key = `${req.ip}|${username}`;
    const previous = failures.get(key);
    if (previous && previous.until > Date.now() && previous.count >= MAX_FAILURES) {
      return res.status(429).json({ error: 'Demasiados intentos. Espera 15 minutos.' });
    }

    const user = await db.getRepository(User).findOne({
      where: { username },
      select: { id: true, username: true, name: true, role: true, passwordHash: true },
    });
    const valid = await bcrypt.compare(password, user?.passwordHash ?? (await unknownUserHash));
    if (!user || !valid) {
      recordFailure(key);
      return res.status(401).json({ error: 'Usuario o contraseña incorrectos' });
    }

    failures.delete(key);
    const session: SessionUser = { id: user.id, username: user.username, name: user.name, role: user.role };
    const token = jwt.sign(session, jwtSecret(), { algorithm: 'HS256', expiresIn: TOKEN_LIFE });
    res.json({ token, user: session });
  };
}

export const currentUser = (res: Response): SessionUser => res.locals.user;

export function requireLogin(req: Request, res: Response, next: NextFunction) {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) return res.status(401).json({ error: 'Debes iniciar sesión' });
  const secret = jwtSecret();
  try {
    res.locals.user = jwt.verify(token, secret, { algorithms: ['HS256'] });
  } catch {
    return res.status(401).json({ error: 'La sesión no es válida o venció' });
  }
  next();
}

export function requireAdmin(_req: Request, res: Response, next: NextFunction) {
  if (currentUser(res).role === 'admin') return next();
  res.status(403).json({ error: 'Solo el administrador puede hacer esto' });
}
