import { DataSource } from 'typeorm';
import { Sale } from './entity/Sale';
import type { SaleInput } from './parse-sale';

/**
 * Guarda una venta. Se puede llamar varias veces con la misma:
 * - la primera vez la crea;
 * - después, lo único que puede cambiar es pasar de vendida a devuelta.
 * Así un reintento atrasado no duplica la venta ni deshace una devolución.
 */
export function saveSale(db: DataSource, sale: SaleInput): Promise<Sale> {
  return db.transaction(async (tx) => {
    await tx.createQueryBuilder().insert().into(Sale).values(sale).orIgnore().updateEntity(false).execute();

    if (sale.status === 'refunded') {
      await tx.update(
        Sale,
        { uid: sale.uid, status: 'completed' },
        {
          status: 'refunded',
          refundedAt: sale.refundedAt,
          refundReason: sale.refundReason,
          refundedBy: sale.refundedBy,
        }
      );
    }
    return tx.findOneByOrFail(Sale, { uid: sale.uid });
  });
}

export function listSales(db: DataSource): Promise<Sale[]> {
  return db.getRepository(Sale).find({ order: { soldAt: 'DESC' }, take: 200 });
}
