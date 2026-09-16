import type { Prisma, PrismaClient } from "@prisma/client";
import { InsufficientStockError } from "./errors.js";

export interface MovementInput {
  productId: string;
  locationId: string;
  type: string;
  quantityDelta: number; // signed micro-units
  unitCostPaise?: number;
  referenceType?: string | null;
  referenceId?: string | null;
  referenceNumber?: string | null;
  reason?: string | null;
  userId?: string | null;
}

/**
 * Apply an inventory movement inside an existing transaction.
 *
 * Invariants:
 *  - Balance row is locked (SELECT ... FOR UPDATE) to prevent concurrent
 *    double-spend; serializable isolation is used at the transaction level.
 *  - Every movement records balanceBefore/balanceAfter (immutable ledger).
 *  - Negative stock is rejected unless the business setting allows it.
 */
export async function applyMovement(
  tx: Prisma.TransactionClient,
  businessId: string,
  input: MovementInput,
  options: { allowNegativeStock?: boolean } = {}
): Promise<void> {
  if (input.quantityDelta === 0) return;

  const balance = await tx.$queryRaw<Array<{ id: string; quantity: number }>>`
    SELECT id, quantity FROM "sf_inventory_balance"
    WHERE "productId" = ${input.productId} AND "locationId" = ${input.locationId}
    FOR UPDATE
  `;

  let balanceId: string;
  let before: number;

  if (balance.length === 0) {
    if (input.quantityDelta < 0) {
      throw new InsufficientStockError("Cannot move stock out: product has no balance at this location");
    }
    const created = await tx.inventoryBalance.create({
      data: { productId: input.productId, locationId: input.locationId, quantity: input.quantityDelta }
    });
    balanceId = created.id;
    before = 0;
  } else {
    const row = balance[0]!;
    balanceId = row.id;
    before = row.quantity;
  }

  const after = before + input.quantityDelta;
  if (after < 0) {
    if (options.allowNegativeStock) {
      // Audited at a higher level; recorded with a note
    } else {
      throw new InsufficientStockError(
        `Insufficient stock: balance would become negative (${before} -> ${after})`
      );
    }
  }

  await tx.inventoryBalance.update({
    where: { id: balanceId },
    data: { quantity: after }
  });

  await tx.inventoryMovement.create({
    data: {
      productId: input.productId,
      locationId: input.locationId,
      type: input.type,
      quantityDelta: input.quantityDelta,
      balanceBefore: before,
      balanceAfter: after,
      unitCostPaise: input.unitCostPaise ?? 0,
      referenceType: input.referenceType ?? null,
      referenceId: input.referenceId ?? null,
      referenceNumber: input.referenceNumber ?? null,
      reason: input.reason ?? null,
      userId: input.userId ?? null
    }
  });
}

/** Read current balance for a product at a location (outside transaction). */
export async function getBalance(
  db: PrismaClient,
  productId: string,
  locationId: string
): Promise<number> {
  const row = await db.inventoryBalance.findUnique({
    where: { productId_locationId: { productId, locationId } }
  });
  return row?.quantity ?? 0;
}