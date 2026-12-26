import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateDishAndSale1766700000000 implements MigrationInterface {
  async up(db: QueryRunner): Promise<void> {
    // IF NOT EXISTS: las bases creadas antes de las migraciones ya tienen la tabla dish.
    await db.query(`
      CREATE TABLE IF NOT EXISTS dish (
        id serial PRIMARY KEY,
        category varchar,
        name varchar NOT NULL UNIQUE,
        description text,
        price double precision NOT NULL,
        available boolean NOT NULL DEFAULT true
      )
    `);
    await db.query(`
      CREATE TABLE sale (
        uid uuid PRIMARY KEY,
        receipt_number text NOT NULL,
        items jsonb NOT NULL,
        total integer NOT NULL CHECK (total >= 0),
        payment_method text NOT NULL,
        amount_paid integer NOT NULL,
        change integer NOT NULL,
        table_name text,
        sold_by text NOT NULL,
        sold_at timestamptz NOT NULL,
        status text NOT NULL CHECK (status IN ('completed', 'refunded')),
        refunded_at timestamptz,
        refund_reason text,
        refunded_by text,
        created_at timestamptz NOT NULL DEFAULT now()
      )
    `);
    await db.query('CREATE INDEX idx_sale_sold_at ON sale (sold_at)');
  }

  async down(db: QueryRunner): Promise<void> {
    // dish se conserva: puede ser anterior a esta migración.
    await db.query('DROP TABLE sale');
  }
}
