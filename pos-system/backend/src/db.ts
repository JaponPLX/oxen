import type { DataSource, EntityManager } from 'typeorm';

export type Db = DataSource | EntityManager;

/** Consulta con parámetros. TypeORM devuelve [filas, cantidad] en UPDATE y DELETE; aquí siempre son filas. */
export async function q<T = any>(db: Db, sql: string, params: unknown[] = []): Promise<T[]> {
  const out = await db.query(sql, params as any[]);
  return /^\s*(UPDATE|DELETE)/i.test(sql) ? out[0] : out;
}

export const one = async <T = any>(db: Db, sql: string, params: unknown[] = []): Promise<T | undefined> =>
  (await q<T>(db, sql, params))[0];

export async function audit(
  db: Db, who: { businessId: string; userId?: string }, action: string, detail: object = {}, branchId?: string
): Promise<void> {
  await q(db, 'INSERT INTO audit_log (business_id, branch_id, user_id, action, detail) VALUES ($1, $2, $3, $4, $5)', [
    who.businessId, branchId ?? null, who.userId ?? null, action, JSON.stringify(detail),
  ]);
}

/** Avisa a los equipos conectados que cambió el menú o la configuración. */
export const touchBusiness = (db: Db, businessId: string) =>
  q(db, 'UPDATE business SET version = version + 1 WHERE id = $1', [businessId]);
