import { applyMovement, getBalance } from "../../lib/inventory.js";
import { writeAudit } from "../../lib/audit.js";
import { prisma } from "../../lib/prisma.js";
import { ConflictError, NotFoundError, ValidationError } from "../../lib/errors.js";
import { settingsForBusiness } from "../settings/service.js";
import { generateStockAlerts } from "../notifications/service.js";
import { queueFeatureEmail } from "../../lib/email.js";

export interface StockAdjustmentInput {
  businessId: string;
  productId: string;
  locationId: string;
  type: "adjustment" | "damage" | "expiry";
  direction: "in" | "out";
  quantity: number;
  reason: string;
  userId?: string | null;
}

/** Record opening stock for a product at a location. */
export async function recordOpeningStock(input: {
  businessId: string;
  productId: string;
  locationId: string;
  quantity: number;
  unitCost?: number;
  reason?: string;
  userId?: string | null;
}) {
  const location = await prisma.location.findFirst({
    where: { id: input.locationId, businessId: input.businessId, active: true }
  });
  if (!location) throw new NotFoundError("Location not found");
  const product = await prisma.product.findFirst({
    where: { id: input.productId, businessId: input.businessId }
  });
  if (!product) throw new NotFoundError("Product not found");

  const balance = await getBalance(prisma, input.productId, input.locationId);
  if (balance > 0) throw new ConflictError("Product already has stock at this location; use an adjustment instead");

  return prisma.$transaction(async (tx) => {
    await applyMovement(tx, input.businessId, {
      productId: input.productId,
      locationId: input.locationId,
      type: "opening_stock",
      quantityDelta: input.quantity,
      unitCostPaise: input.unitCost ?? product.purchasePrice,
      reason: input.reason ?? "Opening stock",
      userId: input.userId ?? null
    });
    await writeAudit({
      businessId: input.businessId,
      userId: input.userId,
      action: "adjust",
      entityType: "inventory",
      entityId: input.productId,
      entityLabel: product.name,
      after: { type: "opening_stock", quantity: input.quantity }
    });
    return { ok: true };
  });
}

/** Manual stock adjustment, damage, or expiry — each with reason and audit. */
export async function adjustStock(input: StockAdjustmentInput) {
  const location = await prisma.location.findFirst({
    where: { id: input.locationId, businessId: input.businessId, active: true }
  });
  if (!location) throw new NotFoundError("Location not found");
  const product = await prisma.product.findFirst({
    where: { id: input.productId, businessId: input.businessId }
  });
  if (!product) throw new NotFoundError("Product not found");

  const settings = await settingsForBusiness(input.businessId);
  const delta = input.direction === "in" ? input.quantity : -input.quantity;

  return prisma.$transaction(async (tx) => {
    await applyMovement(
      tx,
      input.businessId,
      {
        productId: input.productId,
        locationId: input.locationId,
        type: input.type,
        quantityDelta: delta,
        referenceType: "stock_adjustment",
        reason: input.reason,
        userId: input.userId ?? null
      },
      { allowNegativeStock: settings.allowNegativeStock }
    );

    await tx.stockAdjustment.create({
      data: {
        businessId: input.businessId,
        productId: input.productId,
        locationId: input.locationId,
        type: input.type,
        direction: input.direction,
        quantity: input.quantity,
        reason: input.reason,
        userId: input.userId ?? null
      }
    });

    await writeAudit({
      businessId: input.businessId,
      userId: input.userId,
      action: "adjust",
      entityType: "inventory",
      entityId: input.productId,
      entityLabel: product.name,
      after: { type: input.type, direction: input.direction, quantity: input.quantity, reason: input.reason }
    });

    await tx.notification.createMany({
      data: [
        {
          businessId: input.businessId,
          userId: input.userId ?? undefined,
          type: "stock_adjustment",
          level: input.direction === "out" ? "warning" : "info",
          title: `Stock ${input.type}`,
          message: `${product.name}: ${input.direction === "in" ? "+" : "-"}${input.quantity} (${input.reason})`,
          entityType: "product",
          entityId: input.productId
        }
      ]
    });

    queueFeatureEmail(
      input.businessId,
      "stock_adjustment",
      `Stock ${input.type}`,
      `${product.name}: ${input.direction === "in" ? "+" : "-"}${input.quantity} (${input.reason})`
    );

    return { ok: true };
  });
}

/**
 * Dispatch a stock transfer: reduce from-location stock immediately.
 * Receiving is handled separately and increases the to-location stock.
 */
export async function dispatchTransfer(
  input: {
    businessId: string;
    fromLocationId: string;
    toLocationId: string;
    lines: Array<{ productId: string; quantity: number }>;
    note?: string;
    userId?: string | null;
  }
) {
  if (input.fromLocationId === input.toLocationId) {
    throw new ValidationError("Source and destination locations must differ");
  }
  const locations = await prisma.location.findMany({
    where: { id: { in: [input.fromLocationId, input.toLocationId] }, businessId: input.businessId, active: true }
  });
  if (locations.length !== 2) throw new NotFoundError("Location not found");

  return prisma.$transaction(
    async (tx) => {
      const transfer = await tx.stockTransfer.create({
        data: {
          businessId: input.businessId,
          fromLocationId: input.fromLocationId,
          toLocationId: input.toLocationId,
          status: "dispatched",
          note: input.note ?? null,
          userId: input.userId ?? null,
          completedAt: null,
          lines: {
            create: input.lines.map((l) => ({ productId: l.productId, quantity: l.quantity }))
          }
        },
        include: { lines: true }
      });

      for (const line of transfer.lines) {
        await applyMovement(tx, input.businessId, {
          productId: line.productId,
          locationId: input.fromLocationId,
          type: "transfer_out",
          quantityDelta: -line.quantity,
          referenceType: "stock_transfer",
          referenceId: transfer.id,
          userId: input.userId ?? null
        });
      }

      await writeAudit({
        businessId: input.businessId,
        userId: input.userId,
        action: "complete",
        entityType: "stock_transfer",
        entityId: transfer.id,
        after: { status: "dispatched", lines: input.lines.length }
      });

      return transfer;
    },
    { isolationLevel: "Serializable", maxWait: 5000, timeout: 20000 }
  );
}

/** Receive a dispatched transfer: increase to-location stock. */
export async function receiveTransfer(transferId: string, businessId: string, userId: string) {
  return prisma.$transaction(
    async (tx) => {
      const transfer = await tx.stockTransfer.findFirst({
        where: { id: transferId, businessId },
        include: { lines: true }
      });
      if (!transfer) throw new NotFoundError("Transfer not found");
      if (transfer.status !== "dispatched") {
        throw new ConflictError("Transfer must be dispatched before receiving");
      }

      for (const line of transfer.lines) {
        const remaining = line.quantity - line.receivedQuantity;
        if (remaining > 0) {
          await applyMovement(tx, businessId, {
            productId: line.productId,
            locationId: transfer.toLocationId,
            type: "transfer_in",
            quantityDelta: remaining,
            referenceType: "stock_transfer",
            referenceId: transfer.id,
            userId
          });
          await tx.stockTransferLine.update({
            where: { id: line.id },
            data: { receivedQuantity: line.quantity }
          });
        }
      }

      await tx.stockTransfer.update({
        where: { id: transfer.id },
        data: { status: "received", completedAt: new Date() }
      });

      await writeAudit({
        businessId,
        userId,
        action: "complete",
        entityType: "stock_transfer",
        entityId: transfer.id,
        after: { status: "received" }
      });

      return transfer;
    },
    { isolationLevel: "Serializable", maxWait: 5000, timeout: 20000 }
  );
}

/** Cancel a draft/dispatched transfer: return stock to the source location. */
export async function cancelTransfer(transferId: string, businessId: string, reason: string, userId: string) {
  return prisma.$transaction(async (tx) => {
    const transfer = await tx.stockTransfer.findFirst({
      where: { id: transferId, businessId },
      include: { lines: true }
    });
    if (!transfer) throw new NotFoundError("Transfer not found");
    if (transfer.status === "received" || transfer.status === "cancelled") {
      throw new ConflictError("Transfer cannot be cancelled in its current state");
    }

    for (const line of transfer.lines) {
      const toRestore = line.quantity - line.receivedQuantity;
      if (toRestore > 0 && transfer.status === "dispatched") {
        await applyMovement(tx, businessId, {
          productId: line.productId,
          locationId: transfer.fromLocationId,
          type: "adjustment",
          quantityDelta: toRestore,
          referenceType: "stock_transfer",
          referenceId: transfer.id,
          reason: `Transfer cancelled: ${reason}`,
          userId
        });
      }
    }

    await tx.stockTransfer.update({
      where: { id: transfer.id },
      data: { status: "cancelled", cancelledAt: new Date(), note: reason }
    });
    await writeAudit({
      businessId,
      userId,
      action: "cancel",
      entityType: "stock_transfer",
      entityId: transfer.id,
      after: { status: "cancelled", reason }
    });
    return transfer;
  });
}

/** Compute stock status for a product balance. */
export function stockStatus(quantity: number, minimumStock: number): "healthy" | "low" | "out_of_stock" {
  if (quantity <= 0) return "out_of_stock";
  if (minimumStock > 0 && quantity <= minimumStock) return "low";
  return "healthy";
}