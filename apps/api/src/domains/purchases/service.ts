import type { Prisma } from "@prisma/client";
import { TaxService } from "../../lib/tax.js";
import { applyMovement } from "../../lib/inventory.js";
import { appendSupplierLedger } from "../../lib/ledger.js";
import { writeAudit } from "../../lib/audit.js";
import { prisma } from "../../lib/prisma.js";
import { ConflictError, NotFoundError, ValidationError } from "../../lib/errors.js";
import { settingsForBusiness } from "../settings/service.js";
import { queueFeatureEmail } from "../../lib/email.js";

export interface PurchaseCreateInput {
  businessId: string;
  locationId: string;
  supplierId: string;
  lines: Array<{
    productId: string;
    quantity: number;
    purchasePrice?: number;
    discountPaise?: number;
  }>;
  discountPaise?: number;
  additionalChargesPaise?: number;
  notes?: string;
  payments?: Array<{ method: string; amountPaise: number; reference?: string }>;
  idempotencyKey?: string;
  userId?: string | null;
}

/**
 * Complete a purchase atomically: purchase + lines, supplier ledger,
 * payments, inbound inventory movements, audit — one transaction.
 */
export async function completePurchase(input: PurchaseCreateInput) {
  if (input.idempotencyKey) {
    const existing = await prisma.purchase.findUnique({
      where: { idempotencyKey: input.idempotencyKey },
      include: { lines: { include: { product: true } }, payments: true, supplier: true }
    });
    if (existing) return existing;
  }

  const location = await prisma.location.findFirst({
    where: { id: input.locationId, businessId: input.businessId, active: true }
  });
  if (!location) throw new NotFoundError("Location not found");

  const supplier = await prisma.supplier.findFirst({
    where: { id: input.supplierId, businessId: input.businessId, active: true }
  });
  if (!supplier) throw new NotFoundError("Supplier not found");

  const productIds = input.lines.map((l) => l.productId);
  const products = await prisma.product.findMany({
    where: { id: { in: productIds }, businessId: input.businessId },
    include: { taxRate: true }
  });
  const productMap = new Map(products.map((p) => [p.id, p]));
  for (const id of productIds) {
    if (!productMap.has(id)) throw new NotFoundError(`Product ${id} not found`);
  }

  const settings = await settingsForBusiness(input.businessId);
  const taxService = new TaxService(settings.taxInclusivePricing ? "inclusive" : "exclusive");

  const lines: Array<{ line: Prisma.PurchaseLineUncheckedCreateWithoutPurchaseInput; delta: number; productId: string; taxPaise: number; lineTotalPaise: number }> =
    [];
  for (const item of input.lines) {
    const product = productMap.get(item.productId)!;
    const unitPrice =
      item.purchasePrice !== undefined ? item.purchasePrice : product.purchasePrice;
    const taxResult = taxService.calculateLine({
      quantity: item.quantity,
      unitPricePaise: unitPrice,
      discountPaise: item.discountPaise ?? 0,
      taxRatePercent: product.taxRate?.rate ?? 0
    });
    lines.push({
      line: {
        productId: product.id,
        quantity: item.quantity,
        unitPricePaise: unitPrice,
        discountPaise: item.discountPaise ?? 0,
        taxRatePercent: product.taxRate?.rate ?? 0,
        taxPaise: taxResult.taxPaise,
        lineTotalPaise: taxResult.lineTotalPaise
      },
      taxPaise: taxResult.taxPaise,
      lineTotalPaise: taxResult.lineTotalPaise,
      delta: item.quantity,
      productId: product.id
    });
  }

  const summary = taxService.summarize(
    lines.map((l) => ({ taxablePaise: l.lineTotalPaise - l.taxPaise, taxPaise: l.taxPaise, lineTotalPaise: l.lineTotalPaise })),
    input.discountPaise ?? 0,
    input.additionalChargesPaise ?? 0
  );

  const paymentAmount = (input.payments ?? []).reduce((s, p) => s + p.amountPaise, 0);
  if (paymentAmount > summary.totalPaise) {
    throw new ValidationError("Payment amount exceeds purchase total");
  }
  const due = summary.totalPaise - paymentAmount;

  const purchase = await prisma.$transaction(
    async (tx) => {
      const created = await tx.purchase.create({
        data: {
          businessId: input.businessId,
          locationId: input.locationId,
          supplierId: supplier.id,
          status: "completed",
          subtotalPaise: summary.subtotalPaise,
          discountPaise: input.discountPaise ?? 0,
          additionalChargesPaise: input.additionalChargesPaise ?? 0,
          taxPaise: summary.taxPaise,
          totalPaise: summary.totalPaise,
          amountPaidPaise: paymentAmount,
          amountDuePaise: due,
          notes: input.notes ?? null,
          idempotencyKey: input.idempotencyKey ?? null,
          completedAt: new Date(),
          createdById: input.userId ?? null,
          lines: { create: lines.map((l) => l.line) }
        },
        include: { lines: true }
      });

      // Supplier ledger: purchase increases payable (positive = we owe)
      await appendSupplierLedger(tx, supplier.id, {
        type: "purchase",
        amountPaise: summary.totalPaise,
        referenceType: "purchase",
        referenceId: created.id,
        note: `Purchase ${created.id}`
      });
      if (paymentAmount > 0) {
        await appendSupplierLedger(tx, supplier.id, {
          type: "payment_out",
          amountPaise: -paymentAmount,
          referenceType: "purchase",
          referenceId: created.id,
          note: "Payment made"
        });
      }

      if (paymentAmount > 0) {
        await tx.purchasePayment.createMany({
          data: (input.payments ?? []).map((p) => ({
            businessId: input.businessId,
            purchaseId: created.id,
            supplierId: supplier.id,
            method: p.method,
            amountPaise: p.amountPaise,
            reference: p.reference ?? null,
            userId: input.userId ?? null
          }))
        });
      }

      for (const l of lines) {
        await applyMovement(tx, input.businessId, {
          productId: l.productId,
          locationId: input.locationId,
          type: "purchase",
          quantityDelta: l.delta,
          unitCostPaise: l.line.unitPricePaise,
          referenceType: "purchase",
          referenceId: created.id,
          userId: input.userId ?? null
        });
      }

      await writeAudit({
        businessId: input.businessId,
        userId: input.userId,
        action: "complete",
        entityType: "purchase",
        entityId: created.id,
        entityLabel: created.id,
        after: { totalPaise: summary.totalPaise, taxPaise: summary.taxPaise, lineCount: lines.length }
      });

      await tx.notification.createMany({
        data: [
          {
            businessId: input.businessId,
            userId: input.userId ?? undefined,
            type: "purchase_received",
            level: "info",
            title: "Purchase received",
            message: `Purchase of ₹${(summary.totalPaise / 100).toFixed(2)} from ${supplier.name}`,
            entityType: "purchase",
            entityId: created.id
          }
        ]
      });

      return created;
    },
    { isolationLevel: "Serializable", maxWait: 5000, timeout: 20000 }
  );

  queueFeatureEmail(
    input.businessId,
    "purchase_received",
    "Purchase received",
    `Purchase from ${supplier.name} for ₹${(summary.totalPaise / 100).toFixed(2)} was received.`
  );

  return prisma.purchase.findUnique({
    where: { id: purchase.id },
    include: { lines: { include: { product: true } }, payments: true, supplier: true }
  });
}

/** Cancel a completed purchase: reverse stock and supplier balance. */
export async function cancelPurchase(
  purchaseId: string,
  businessId: string,
  reason: string,
  userId: string
) {
  return prisma.$transaction(
    async (tx) => {
      const purchase = await tx.purchase.findFirst({
        where: { id: purchaseId, businessId },
        include: { lines: true, payments: true, supplier: true }
      });
      if (!purchase) throw new NotFoundError("Purchase not found");
      if (purchase.status === "cancelled") throw new ConflictError("Purchase already cancelled");
      if (purchase.status !== "completed") {
        throw new ConflictError("Only completed purchases can be cancelled");
      }

      await tx.purchase.update({
        where: { id: purchase.id },
        data: { status: "cancelled", cancelledReason: reason, cancelledAt: new Date() }
      });

      for (const line of purchase.lines) {
        const qtyEligible = line.quantity - line.returnedQuantity;
        if (qtyEligible > 0) {
          await applyMovement(tx, businessId, {
            productId: line.productId,
            locationId: purchase.locationId,
            type: "purchase_cancellation",
            quantityDelta: -qtyEligible,
            referenceType: "purchase",
            referenceId: purchase.id,
            reason: `Cancellation: ${reason}`,
            userId
          });
        }
      }

      const paymentsTotal = purchase.payments.reduce((s, p) => s + p.amountPaise, 0);
      await appendSupplierLedger(tx, purchase.supplierId, {
        type: "debit_note",
        amountPaise: -purchase.totalPaise,
        referenceType: "purchase",
        referenceId: purchase.id,
        note: `Cancellation: ${reason}`
      });
      if (paymentsTotal > 0) {
        await appendSupplierLedger(tx, purchase.supplierId, {
          type: "payment_in",
          amountPaise: paymentsTotal,
          referenceType: "purchase",
          referenceId: purchase.id,
          note: "Refund on cancellation"
        });
      }

      await writeAudit({
        businessId,
        userId,
        action: "cancel",
        entityType: "purchase",
        entityId: purchase.id,
        before: { status: purchase.status, totalPaise: purchase.totalPaise },
        after: { status: "cancelled", reason }
      });

      await tx.notification.createMany({
        data: [
          {
            businessId,
            type: "invoice_cancellation",
            level: "warning",
            title: "Purchase cancelled",
            message: `Purchase ${purchase.id} cancelled: ${reason}`,
            entityType: "purchase",
            entityId: purchase.id
          }
        ]
      });

      return { cancelled: true, purchaseId: purchase.id };
    },
    { isolationLevel: "Serializable", maxWait: 5000, timeout: 20000 }
  );
}

/** Record an additional payment against a purchase. */
export async function addPaymentToPurchase(
  purchaseId: string,
  businessId: string,
  input: { method: string; amountPaise: number; reference?: string },
  userId: string
) {
  return prisma.$transaction(async (tx) => {
    const purchase = await tx.purchase.findFirst({
      where: { id: purchaseId, businessId, status: "completed" },
      include: { supplier: true }
    });
    if (!purchase) throw new NotFoundError("Purchase not found");
    if (input.amountPaise <= 0) throw new ValidationError("Payment amount must be positive");
    if (input.amountPaise > purchase.amountDuePaise) {
      throw new ValidationError("Payment exceeds the due amount");
    }

    await tx.purchasePayment.create({
      data: {
        businessId,
        purchaseId: purchase.id,
        supplierId: purchase.supplierId,
        method: input.method,
        amountPaise: input.amountPaise,
        reference: input.reference ?? null,
        userId
      }
    });
    await tx.purchase.update({
      where: { id: purchase.id },
      data: {
        amountPaidPaise: purchase.amountPaidPaise + input.amountPaise,
        amountDuePaise: purchase.amountDuePaise - input.amountPaise
      }
    });
    await appendSupplierLedger(tx, purchase.supplierId, {
      type: "payment_out",
      amountPaise: -input.amountPaise,
      referenceType: "purchase",
      referenceId: purchase.id
    });
    await writeAudit({
      businessId,
      userId,
      action: "payment",
      entityType: "purchase_payment",
      entityId: purchase.id,
      after: { method: input.method, amountPaise: input.amountPaise }
    });
    return purchase;
  });
}