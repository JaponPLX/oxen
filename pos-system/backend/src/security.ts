import { createHash, randomBytes, scrypt, timingSafeEqual } from 'crypto';

// Parámetros de scrypt recomendados por OWASP (32 MB por cálculo).
const N = 2 ** 15, R = 8, P = 3, KEY = 32;

const derive = (password: string, salt: Buffer, n: number, r: number, p: number, len: number) =>
  new Promise<Buffer>((ok, fail) =>
    scrypt(password.normalize('NFKC'), salt, len, { N: n, r, p, maxmem: 256 * n * r }, (e, k) => (e ? fail(e) : ok(k)))
  );

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await derive(password, salt, N, R, P, KEY);
  return ['scrypt', N, R, P, salt.toString('base64'), key.toString('base64')].join('$');
}

export async function checkPassword(password: string, stored: string): Promise<boolean> {
  const [, n, r, p, salt, key] = stored.split('$');
  const expected = Buffer.from(key, 'base64');
  const actual = await derive(password, Buffer.from(salt, 'base64'), +n, +r, +p, expected.length);
  return timingSafeEqual(actual, expected);
}

/** Con un usuario que no existe se hace el mismo trabajo, para no revelar qué usuarios hay. */
export const DUMMY_HASH = hashPassword(randomBytes(16).toString('hex'));

export const newToken = () => randomBytes(32).toString('base64url');
/** En la base solo queda la huella: quien lea la base no puede usar las sesiones. */
export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

export function sameText(a: string, b: string): boolean {
  return timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest());
}

/** Contraseña temporal fácil de dictar: sin letras ni números que se confundan. */
export function temporaryPassword(): string {
  const letters = 'abcdefghjkmnpqrstuvwxyz23456789';
  let out = '';
  while (out.length < 12) {
    const b = randomBytes(1)[0];
    if (b < 248) out += letters[b % 31];
  }
  return out.replace(/(.{4})(?=.)/g, '$1-');
}

/** Límite de intentos por dirección. Vive en memoria: con varios servidores habría que compartirlo. */
export function attemptLimiter(max: number, windowMs: number) {
  const hits = new Map<string, { n: number; until: number }>();
  return {
    blocked(key: string): boolean {
      const h = hits.get(key);
      return !!h && h.until > Date.now() && h.n >= max;
    },
    fail(key: string): void {
      const now = Date.now();
      if (hits.size > 10_000) for (const [k, h] of hits) if (h.until <= now) hits.delete(k);
      const h = hits.get(key);
      if (h && h.until > now) h.n++;
      else hits.set(key, { n: 1, until: now + windowMs });
    },
  };
}
