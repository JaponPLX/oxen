import { MigrationInterface, QueryRunner } from 'typeorm';

/** Cambia "cuántas mesas hay" por la lista de mesas de cada sucursal: nombre, zona y lugar. */
export class FloorPlan1767300000000 implements MigrationInterface {
  async up(db: QueryRunner): Promise<void> {
    await db.query(`ALTER TABLE branch ADD COLUMN tables jsonb NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(tables) = 'array')`);
    for (const b of await db.query('SELECT id, table_count FROM branch')) {
      const cols = b.table_count > 16 ? 6 : 4;
      const tables = Array.from({ length: b.table_count }, (_, i) => ({ id: i + 1, name: `Mesa ${i + 1}`, zone: 'Salón', col: i % cols, row: Math.floor(i / cols) }));
      await db.query('UPDATE branch SET tables = $2 WHERE id = $1', [b.id, JSON.stringify(tables)]);
    }
    await db.query('ALTER TABLE branch DROP COLUMN table_count');
  }

  async down(): Promise<void> {
    throw new Error('Esta migración no se deshace: restaura la copia de seguridad.');
  }
}
