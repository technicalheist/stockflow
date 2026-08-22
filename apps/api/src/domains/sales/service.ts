import type { Prisma } from "@prisma/client";
import { TaxService } from "../../lib/tax.js";
import { applyMovement } from "../../lib/inventory.js";
import { appendCustomerLedger } from "../../lib/ledger.js";
import { nextInvoiceNumber } from "../../lib/invoiceNumber.js";
import { writeAudit } from "../../lib/audit.js";
import { prisma } from "../../lib/prisma.js";
import {
  ConflictError,
  InsufficientStockError,
  NotFoundError,
  ValidationError
} from "../../lib/errors.js";
import { notify } from "../notifications/service.js";
import { settingsForBusiness } from "../settings/service.js";
import { queueFeatureEmail } from "../../lib/email.js";

export interface SaleCreateInput {
  businessId: string;
  locationId: string;
  customerId?: string | null;
  lines: Array<{
    productId: string;
    quantity: number;
    sellingPrice?: number;
    discountPaise?: number;
  }>;
  discountPaise?: number;
  notes?: string;
  payments?: Array<{
    method: string;
    amountPaise: number;
    reference?: string;
  }>;
  idempotencyKey?: string;
  userId?: string | null;
}

/**
 * Complete a sale atomically: creates sale + lines, invoice, payments,
 * customer ledger entries, outbound inventory movements, audit event and
 * notifications — all in one serializable transaction.
 */
export async function completeSale(input: SaleCreateInput) {
  if (input.idempotencyKey) {
    const existing = await prisma.sale.findUnique({
      where: { idempotencyKey: input.idempotencyKey },
      include: { lines: { include: { product: true } }, invoice: true, payments: true, customer: true }
    });
    if (existing) return existing;
  }

  const location = await prisma.location.findFirst({
    where: { id: input.locationId, businessId: input.businessId, active: true }
  });
  if (!location) throw new NotFoundError("Location not found");

  let customer = null;
  if (input.customerId) {
    customer = await prisma.customer.findFirst({
      where: { id: input.customerId, businessId: input.businessId, active: true }
    });
    if (!customer) throw new NotFoundError("Customer not found");
  }

  const productIds = input.lines.map((l) => l.productId);
  const products = await prisma.product.findMany({
    where: { id: { in: productIds }, businessId: input.businessId, active: true },
    include: { taxRate: true }
  });
  const productMap = new Map(products.map((p) => [p.id, p]));
  for (const id of productIds) {
    if (!productMap.has(id)) throw new NotFoundError(`Product ${id} not found`);
  }

  const settings = await settingsForBusiness(input.businessId);
  const taxService = new TaxService(settings.taxInclusivePricing ? "inclusive" : "exclusive");

  // Server computes all totals; client sends intent only.
  const lines: Array<{ line: Prisma.SaleLineUncheckedCreateWithoutSaleInput; delta: number; productId: string; taxPaise: number; lineTotalPaise: number }> =
    [];
  for (const item of input.lines) {
    const product = productMap.get(item.productId)!;
    const unitPrice =
      item.sellingPrice !== undefined ? item.sellingPrice : product.sellingPrice;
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
      delta: -item.quantity,
      productId: product.id
    });
  }

  const summary = taxService.summarize(
    lines.map((l) => ({
      taxablePaise: l.lineTotalPaise - l.taxPaise,
      taxPaise: l.taxPaise,
      lineTotalPaise: l.lineTotalPaise
    })),
    input.discountPaise ?? 0
  );

  const paymentAmount = (input.payments ?? []).reduce((s, p) => s + p.amountPaise, 0);
  if (paymentAmount > summary.totalPaise) {
    throw new ValidationError("Payment amount exceeds invoice total");
  }
  const due = summary.totalPaise - paymentAmount;

  const sale = await prisma.$transaction(
    async (tx) => {
      // Lock the sale idempotency path
      const created = await tx.sale.create({
        data: {
          businessId: input.businessId,
          locationId: input.locationId,
          customerId: customer?.id ?? null,
          status: "completed",
          subtotalPaise: summary.subtotalPaise,
          discountPaise: input.discountPaise ?? 0,
          taxPaise: summary.taxPaise,
          totalPaise: summary.totalPaise,
          amountPaidPaise: paymentAmount,
          amountDuePaise: due,
          notes: input.notes ?? null,
          idempotencyKey: input.idempotencyKey ?? null,
          completedAt: new Date(),
          createdById: input.userId ?? null,
          lines: {
            create: lines.map((l) => l.line)
          }
        },
        include: { lines: true }
      });

      const { number, seriesId } = await nextInvoiceNumber(tx, input.businessId, settings.invoicePrefix, input.locationId);
      const invoice = await tx.invoice.create({
        data: {
          businessId: input.businessId,
          saleId: created.id,
          number,
          seriesId
        }
      });
      // Payments
      if (paymentAmount > 0) {
        await tx.payment.createMany({
          data: (input.payments ?? []).map((p) => ({
            businessId: input.businessId,
            saleId: created.id,
            customerId: customer?.id ?? null,
            method: p.method,
            amountPaise: p.amountPaise,
            reference: p.reference ?? null,
            userId: input.userId ?? null
          }))
        });
      }

      // Customer ledger: sale increases receivable (positive balance = customer owes)
      if (customer) {
        await appendCustomerLedger(tx, customer.id, {
          type: "sale",
          amountPaise: summary.totalPaise,
          referenceType: "sale",
          referenceId: created.id,
          referenceNumber: number,
          note: "Invoice " + number
        });
        if (paymentAmount > 0) {
          await appendCustomerLedger(tx, customer.id, {
            type: "payment_in",
            amountPaise: -paymentAmount,
            referenceType: "payment",
            referenceId: created.id,
            referenceNumber: number,
            note: "Payment received " + number
          });
        }
      }

      // Inventory: reduce stock, one immutable movement per line
      for (const l of lines) {
        await applyMovement(tx, input.businessId, {
          productId: l.productId,
          locationId: input.locationId,
          type: "sale",
          quantityDelta: l.delta,
          referenceType: "sale",
          referenceId: created.id,
          referenceNumber: number,
          userId: input.userId ?? null
        });
      }

      await writeAudit({
        businessId: input.businessId,
        userId: input.userId,
        action: "complete",
        entityType: "sale",
        entityId: created.id,
        entityLabel: number,
        after: {
          totalPaise: summary.totalPaise,
          taxPaise: summary.taxPaise,
          paymentPaise: paymentAmount,
          lineCount: lines.length
        }
      });

      await tx.notification.createMany({
        data: [
          {
            businessId: input.businessId,
            userId: input.userId ?? undefined,
            type: "sale_completed",
            level: "info",
            title: "Sale completed",
            message: `Invoice ${number} for ₹${(summary.totalPaise / 100).toFixed(2)}`,
            entityType: "sale",
            entityId: created.id
          }
        ]
      });

      return { sale: created, invoiceNumber: number };
    },
    { isolationLevel: "Serializable", maxWait: 5000, timeout: 20000 }
  );

  queueFeatureEmail(
    input.businessId,
    "sale_completed",
    `Sale completed - ${sale.invoiceNumber}`,
    `Invoice ${sale.invoiceNumber} for ₹${(summary.totalPaise / 100).toFixed(2)} was completed.`
  );

  return prisma.sale.findUnique({
    where: { id: sale.sale.id },
    include: {
      lines: { include: { product: true } },
      invoice: true,
      payments: true,
      customer: true
    }
  });
}

/** Create a draft sale without touching stock or payments. */
export async function createDraftSale(input: SaleCreateInput) {
  const location = await prisma.location.findFirst({
    where: { id: input.locationId, businessId: input.businessId, active: true }
  });
  if (!location) throw new NotFoundError("Location not found");

  const sale = await prisma.sale.create({
    data: {
      businessId: input.businessId,
      locationId: input.locationId,
      customerId: input.customerId ?? null,
      status: "draft",
      notes: input.notes ?? null,
      idempotencyKey: input.idempotencyKey ?? null,
      createdById: input.userId ?? null
    }
  });
  return sale;
}

/**
 * Cancel a completed sale: reverses stock movements, records payment
 * reversals and ledger entries, marks invoice cancelled. Never deletes.
 */
export async function cancelSale(saleId: string, businessId: string, reason: string, userId: string) {
  return prisma.$transaction(
    async (tx) => {
      const sale = await tx.sale.findFirst({
        where: { id: saleId, businessId },
        include: { lines: true, invoice: true, customer: true, payments: true }
      });
      if (!sale) throw new NotFoundError("Sale not found");
      if (sale.status === "cancelled") throw new ConflictError("Sale already cancelled");
      if (sale.status !== "completed") {
        throw new ConflictError("Only completed sales can be cancelled");
      }

      await tx.sale.update({
        where: { id: sale.id },
        data: { status: "cancelled", cancelledReason: reason, cancelledAt: new Date() }
      });

      if (sale.invoice) {
        await tx.invoice.update({
          where: { id: sale.invoice.id },
          data: { status: "cancelled", cancelledAt: new Date() }
        });
      }

      // Reverse stock (return quantities to inventory)
      for (const line of sale.lines) {
        const qtyEligible = line.quantity - line.returnedQuantity;
        if (qtyEligible > 0) {
          await applyMovement(tx, businessId, {
            productId: line.productId,
            locationId: sale.locationId,
            type: "sale_cancellation",
            quantityDelta: qtyEligible,
            referenceType: "sale",
            referenceId: sale.id,
            referenceNumber: sale.invoice?.number ?? null,
            reason: `Cancellation: ${reason}`,
            userId
          });
        }
      }

      // Reverse payments and customer balance
      const paymentsTotal = sale.payments.reduce((s, p) => s + p.amountPaise, 0);
      if (paymentsTotal > 0) {
        await tx.payment.updateMany({
          where: { saleId: sale.id },
          data: { status: "refunded" }
        });
      }

      if (sale.customer) {
        await appendCustomerLedger(tx, sale.customer.id, {
          type: "credit_note",
          amountPaise: -sale.totalPaise,
          referenceType: "sale",
          referenceId: sale.id,
          referenceNumber: sale.invoice?.number ?? null,
          note: `Cancellation: ${reason}`
        });
        if (paymentsTotal > 0) {
          await appendCustomerLedger(tx, sale.customer.id, {
            type: "payment_out",
            amountPaise: paymentsTotal,
            referenceType: "sale",
            referenceId: sale.id,
            referenceNumber: sale.invoice?.number ?? null,
            note: `Refund on cancellation`
          });
        }
      }

      await writeAudit({
        businessId,
        userId,
        action: "cancel",
        entityType: "sale",
        entityId: sale.id,
        entityLabel: sale.invoice?.number ?? sale.id,
        before: { status: sale.status, totalPaise: sale.totalPaise },
        after: { status: "cancelled", reason }
      });

      await tx.notification.createMany({
        data: [
          {
            businessId,
            type: "invoice_cancellation",
            level: "warning",
            title: "Sale cancelled",
            message: `${sale.invoice?.number ?? sale.id} cancelled: ${reason}`,
            entityType: "sale",
            entityId: sale.id
          }
        ]
      });

      queueFeatureEmail(
        businessId,
        "invoice_cancellation",
        `Sale cancelled - ${sale.invoice?.number ?? sale.id}`,
        `${sale.invoice?.number ?? sale.id} was cancelled. Reason: ${reason}`
      );

      return { cancelled: true, saleId: sale.id };
    },
    { isolationLevel: "Serializable", maxWait: 5000, timeout: 20000 }
  );
}

export async function addPaymentToSale(
  saleId: string,
  businessId: string,
  input: { method: string; amountPaise: number; reference?: string },
  userId: string
) {
  return prisma.$transaction(async (tx) => {
    const sale = await tx.sale.findFirst({
      where: { id: saleId, businessId, status: "completed" },
      include: { invoice: true, customer: true }
    });
    if (!sale) throw new NotFoundError("Sale not found");
    if (input.amountPaise <= 0) throw new ValidationError("Payment amount must be positive");
    if (input.amountPaise > sale.amountDuePaise) {
      throw new ValidationError("Payment exceeds the due amount");
    }

    await tx.payment.create({
      data: {
        businessId,
        saleId: sale.id,
        customerId: sale.customerId ?? null,
        method: input.method,
        amountPaise: input.amountPaise,
        reference: input.reference ?? null,
        userId
      }
    });
    await tx.sale.update({
      where: { id: sale.id },
      data: {
        amountPaidPaise: sale.amountPaidPaise + input.amountPaise,
        amountDuePaise: sale.amountDuePaise - input.amountPaise
      }
    });
    if (sale.customer) {
      await appendCustomerLedger(tx, sale.customer.id, {
        type: "payment_in",
        amountPaise: -input.amountPaise,
        referenceType: "payment",
        referenceId: sale.id,
        referenceNumber: sale.invoice?.number ?? null
      });
    }
    await writeAudit({
      businessId,
      userId,
      action: "payment",
      entityType: "payment",
      entityId: sale.id,
      entityLabel: sale.invoice?.number ?? sale.id,
      after: { method: input.method, amountPaise: input.amountPaise }
    });
    return sale;
  });
}