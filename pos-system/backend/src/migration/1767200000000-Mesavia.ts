import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Pasa del prototipo de un solo restaurante a varios negocios, cada uno con varias sucursales.
 * Si ya había ventas o platos, quedan en un negocio y una sucursal iniciales: no se pierde nada.
 */
export class Mesavia1767200000000 implements MigrationInterface {
  async up(db: QueryRunner): Promise<void> {
    await db.query(`
      CREATE TABLE business (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        name text NOT NULL,
        country text NOT NULL DEFAULT 'CO',
        currency text NOT NULL DEFAULT 'COP',
        decimals smallint NOT NULL DEFAULT 0 CHECK (decimals BETWEEN 0 AND 2),
        timezone text NOT NULL DEFAULT 'America/Bogota',
        tax_name text NOT NULL DEFAULT '',
        tax_rate numeric(5,2) NOT NULL DEFAULT 0 CHECK (tax_rate BETWEEN 0 AND 100),
        tax_id text NOT NULL DEFAULT '',
        receipt_footer text NOT NULL DEFAULT '',
        payment_methods jsonb NOT NULL,
        delivery_fees jsonb NOT NULL DEFAULT '[]',
        version integer NOT NULL DEFAULT 1,
        created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE TABLE branch (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        business_id uuid NOT NULL REFERENCES business(id),
        name text NOT NULL,
        address text NOT NULL DEFAULT '',
        phone text NOT NULL DEFAULT '',
        table_count integer NOT NULL DEFAULT 8 CHECK (table_count BETWEEN 1 AND 100),
        active boolean NOT NULL DEFAULT true,
        sale_counter integer NOT NULL DEFAULT 0,
        closing_counter integer NOT NULL DEFAULT 0,
        UNIQUE (business_id, name)
      );
      CREATE TABLE app_user (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        business_id uuid NOT NULL REFERENCES business(id),
        username text NOT NULL UNIQUE CHECK (username = lower(username)),
        name text NOT NULL,
        role text NOT NULL CHECK (role IN ('owner', 'admin', 'waiter')),
        password_hash text NOT NULL,
        must_change_password boolean NOT NULL DEFAULT false,
        active boolean NOT NULL DEFAULT true,
        failed_logins integer NOT NULL DEFAULT 0,
        locked_until timestamptz,
        created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE TABLE user_branch (
        user_id uuid NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
        branch_id uuid NOT NULL REFERENCES branch(id) ON DELETE CASCADE,
        PRIMARY KEY (user_id, branch_id)
      );
      CREATE TABLE user_session (
        token_hash text PRIMARY KEY,
        user_id uuid NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
        created_at timestamptz NOT NULL DEFAULT now(),
        expires_at timestamptz NOT NULL
      );
      CREATE INDEX idx_session_user ON user_session (user_id);
      CREATE TABLE product (
        id serial PRIMARY KEY,
        business_id uuid NOT NULL REFERENCES business(id),
        name text NOT NULL,
        price integer NOT NULL CHECK (price >= 0),
        category text NOT NULL,
        description text NOT NULL DEFAULT '',
        image text NOT NULL DEFAULT '',
        available boolean NOT NULL DEFAULT true
      );
      CREATE UNIQUE INDEX idx_product_name ON product (business_id, lower(name));
      CREATE TABLE audit_log (
        id bigserial PRIMARY KEY,
        business_id uuid NOT NULL REFERENCES business(id),
        branch_id uuid REFERENCES branch(id),
        user_id uuid REFERENCES app_user(id),
        action text NOT NULL,
        detail jsonb NOT NULL DEFAULT '{}',
        at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX idx_audit ON audit_log (business_id, id DESC);

      -- Todo cambio de una sucursal recibe un número creciente: cada equipo pide solo lo que le falta.
      CREATE SEQUENCE change_seq;
      CREATE TABLE branch_doc (
        branch_id uuid NOT NULL REFERENCES branch(id),
        kind text NOT NULL CHECK (kind IN ('table', 'delivery', 'customer', 'expense')),
        key text NOT NULL,
        version integer NOT NULL,
        data jsonb,
        seq bigint NOT NULL,
        updated_by uuid REFERENCES app_user(id),
        updated_at timestamptz NOT NULL DEFAULT now(),
        PRIMARY KEY (branch_id, kind, key)
      );
      CREATE INDEX idx_doc_seq ON branch_doc (branch_id, seq);
      CREATE TABLE applied_op (
        branch_id uuid NOT NULL REFERENCES branch(id),
        op_id uuid NOT NULL,
        version integer NOT NULL,
        at timestamptz NOT NULL DEFAULT now(),
        PRIMARY KEY (branch_id, op_id)
      );
      CREATE TABLE cash_closing (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        branch_id uuid NOT NULL REFERENCES branch(id),
        number integer NOT NULL,
        closed_by text NOT NULL,
        closed_by_user uuid REFERENCES app_user(id),
        closed_at timestamptz NOT NULL DEFAULT now(),
        data jsonb NOT NULL,
        UNIQUE (branch_id, number)
      );

      ALTER TABLE sale
        ADD COLUMN branch_id uuid REFERENCES branch(id),
        ADD COLUMN number integer,
        ADD COLUMN discount integer NOT NULL DEFAULT 0 CHECK (discount >= 0),
        ADD COLUMN tip integer NOT NULL DEFAULT 0 CHECK (tip >= 0),
        ADD COLUMN delivery_fee integer NOT NULL DEFAULT 0 CHECK (delivery_fee >= 0),
        ADD COLUMN table_number integer,
        ADD COLUMN settled jsonb NOT NULL DEFAULT '[]',
        ADD COLUMN recorded_by uuid REFERENCES app_user(id),
        ADD COLUMN closing_id uuid REFERENCES cash_closing(id),
        ADD COLUMN seq bigint NOT NULL DEFAULT nextval('change_seq');
    `);

    const [{ old }] = await db.query(
      'SELECT EXISTS (SELECT 1 FROM sale) OR EXISTS (SELECT 1 FROM dish) AS old'
    );
    if (old) {
      const methods = ['efectivo', 'tarjeta', 'bancolombia', 'nequi', 'daviplata', 'transferencia'];
      const [business] = await db.query(
        'INSERT INTO business (name, payment_methods) VALUES ($1, $2) RETURNING id',
        ['Mi restaurante', JSON.stringify(methods)]
      );
      const [branch] = await db.query(
        'INSERT INTO branch (business_id, name) VALUES ($1, $2) RETURNING id',
        [business.id, 'Principal']
      );
      await db.query(
        `UPDATE sale SET branch_id = $1, number = n.number
         FROM (SELECT uid, row_number() OVER (ORDER BY sold_at, uid) AS number FROM sale) n
         WHERE n.uid = sale.uid`,
        [branch.id]
      );
      await db.query('UPDATE branch SET sale_counter = (SELECT count(*) FROM sale) WHERE id = $1', [branch.id]);
      await db.query(
        `INSERT INTO product (business_id, name, price, category, description, available)
         SELECT $1, name, round(price)::integer, coalesce(category, 'General'), coalesce(description, ''), available
         FROM dish ON CONFLICT DO NOTHING`,
        [business.id]
      );
    }
    await db.query(`
      ALTER TABLE sale ALTER COLUMN branch_id SET NOT NULL, ALTER COLUMN number SET NOT NULL;
      CREATE UNIQUE INDEX idx_sale_number ON sale (branch_id, number);
      CREATE INDEX idx_sale_seq ON sale (branch_id, seq);
      CREATE INDEX idx_sale_open ON sale (branch_id) WHERE closing_id IS NULL;
      DROP INDEX idx_sale_sold_at;
      CREATE INDEX idx_sale_date ON sale (branch_id, sold_at);
    `);
  }

  async down(): Promise<void> {
    throw new Error('Esta migración no se deshace: restaura la copia de seguridad.');
  }
}
