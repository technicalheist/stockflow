import type { Prisma } from "@prisma/client";
import { prisma } from "../../lib/prisma.js";

/**
 * Notification visibility rule:
 *  - Notifications WITHOUT an actor (userId null) are business-wide alerts
 *    (low stock, dues, overdue, expiry) and visible to every business user.
 *  - Notifications WITH an actor (userId set to the triggering user) are
 *    personal operation events (sale completed, purchase received,
 *    adjustments, cancellations) and visible only to that user.
 */
export function visibleTo(userId: string, businessId: string): { OR: Array<{ businessId: string; userId: null } | { userId: string }> } {
  return {
    OR: [{ businessId, userId: null }, { userId }]
  };
}

export interface NotifyInput {
  businessId: string;
  userId?: string | null;
  type: string;
  level?: string;
  title: string;
  message?: string;
  entityType?: string;
  entityId?: string;
}

export async function notify(input: NotifyInput): Promise<void> {
  try {
    await prisma.notification.create({
      data: {
        businessId: input.businessId,
        userId: input.userId ?? null,
        type: input.type,
        level: input.level ?? "info",
        title: input.title,
        message: input.message ?? null,
        entityType: input.entityType ?? null,
        entityId: input.entityId ?? null
      }
    });
  } catch {
    // Notifications must never break business operations
  }
}

export async function notifyMany(
  db: Prisma.TransactionClient | typeof prisma,
  items: Array<Omit<NotifyInput, "level"> & { level?: string }>
): Promise<void> {
  try {
    await db.notification.createMany({
      data: items.map((i) => ({
        businessId: i.businessId,
        userId: i.userId ?? null,
        type: i.type,
        level: i.level ?? "info",
        title: i.title,
        message: i.message ?? null,
        entityType: i.entityType ?? null,
        entityId: i.entityId ?? null
      }))
    });
  } catch {
    // Notifications must never break business operations
  }
}

/** Generate low-stock and out-of-stock notifications for a business. */
export async function generateStockAlerts(businessId: string, locationId?: string): Promise<void> {
  const balances = await prisma.inventoryBalance.findMany({
    where: locationId ? { locationId } : undefined,
    include: { product: true },
    orderBy: { updatedAt: "desc" },
    take: 200
  });
  const items = [];
  for (const b of balances) {
    if (!b.product.active) continue;
    const min = b.product.minimumStock;
    if (b.quantity <= 0) {
      items.push({
        businessId,
        type: "out_of_stock" as const,
        level: "critical" as const,
        title: "Out of stock",
        message: `${b.product.name} (${b.product.sku}) is out of stock`,
        entityType: "product",
        entityId: b.productId
      });
    } else if (min > 0 && b.quantity <= min) {
      items.push({
        businessId,
        type: "low_stock" as const,
        level: "warning" as const,
        title: "Low stock",
        message: `${b.product.name} (${b.product.sku}) has only ${b.quantity} left`,
        entityType: "product",
        entityId: b.productId
      });
    }
  }
  if (items.length > 0) {
    await notifyMany(prisma, items);
  }
}