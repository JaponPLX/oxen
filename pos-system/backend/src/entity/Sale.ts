import { Column, CreateDateColumn, Entity, Index, PrimaryColumn } from 'typeorm';

export type SaleStatus = 'completed' | 'refunded';

export interface SaleItem {
  productId: number;
  name: string;
  price: number;
  quantity: number;
}

@Entity('sale')
export class Sale {
  /** Lo genera la caja, para poder reintentar un envío sin duplicar la venta. */
  @PrimaryColumn('uuid')
  uid!: string;

  /** Número corto que aparece en el recibo. */
  @Column('text', { name: 'receipt_number' })
  receiptNumber!: string;

  @Column('jsonb')
  items!: SaleItem[];

  /** Pesos colombianos, sin decimales. Incluye descuento, propina y domicilio. */
  @Column('integer')
  total!: number;

  @Column('text', { name: 'payment_method' })
  paymentMethod!: string;

  @Column('integer', { name: 'amount_paid' })
  amountPaid!: number;

  @Column('integer')
  change!: number;

  @Column('text', { name: 'table_name', nullable: true })
  tableName!: string | null;

  @Column('text', { name: 'sold_by' })
  soldBy!: string;

  @Index('idx_sale_sold_at')
  @Column('timestamptz', { name: 'sold_at' })
  soldAt!: Date;

  @Column('text')
  status!: SaleStatus;

  @Column('timestamptz', { name: 'refunded_at', nullable: true })
  refundedAt!: Date | null;

  @Column('text', { name: 'refund_reason', nullable: true })
  refundReason!: string | null;

  @Column('text', { name: 'refunded_by', nullable: true })
  refundedBy!: string | null;

  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
  createdAt!: Date;
}
