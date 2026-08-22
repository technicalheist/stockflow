import { applyMovement } from "../../lib/inventory.js";
import { appendCustomerLedger, appendSupplierLedger } from "../../lib/ledger.js";
import { writeAudit } from "../../lib/audit.js";
import { prisma } from "../../lib/prisma.js";
import { NotFoundError, ValidationError } from "../../lib/errors.js";

/**
 * Sales return tied to an invoice. Enforces that the returned quantity never
 * exceeds the net quantity still eligible (quantity - already returned).
 * Increases inventory and updates the customer balance.
 */
export async function createSalesReturn(input: {
  businessId: string;
  invoiceId: string;
  lines: Array<{ saleLineId: string; quantity: number }>;
  refundMethod?: string;
  reason?: string;
  userId?: string | null;
}) {
  return prisma.$transaction(
    async (tx) => {
      const invoice = await tx.invoice.findUnique({
        where: { id: input.invoiceId },
        include: { sale: { include: { lines: true, customer: true } } }
      });
      const sale = invoice?.sale ?? null;
      if (!sale || sale.businessId !== input.businessId) throw new NotFoundError("Invoice not found");
      if (!invoice) throw new NotFoundError("Invoice not found");
      if (sale.status !== "completed") {
        throw new ValidationError("Only completed sales can be returned");
      }

      const lineMap = new Map(sale.lines.map((l) => [l.id, l]));
      let refundPaise = 0;
      const returnLines = [];
      for (const item of input.lines) {
        const line = lineMap.get(item.saleLineId);
        if (!line) throw new ValidationError(`Sale line ${item.saleLineId} not found`);
        const eligible = line.quantity - line.returnedQuantity;
        if (item.quantity <= 0) throw new ValidationError("Return quantity must be positive");
        if (item.quantity > eligible) {
          throw new ValidationError(
            `Cannot return ${item.quantity} of line; only ${eligible} eligible`
          );
        }
        const unitRefund = Math.round((line.lineTotalPaise * item.quantity) / line.quantity);
        refundPaise += unitRefund;
        returnLines.push({
          saleLineId: line.id,
          productId: line.productId,
          quantity: item.quantity,
          refundPaise: unitRefund
        });
      }

      if (input.refundMethod === "cash" && !sale.customerId) {
        throw new ValidationError("Walk-in sales cannot be refunded in cash; use store credit");
      }

      const salesReturn = await tx.salesReturn.create({
        data: {
          businessId: input.businessId,
          saleId: sale.id,
          invoiceId: invoice.id,
          customerId: sale.customerId,
          reason: input.reason ?? null,
          refundMethod: input.refundMethod ?? "credit",
          refundAmountPaise: refundPaise,
          userId: input.userId ?? null,
          lines: { create: returnLines }
        },
        include: { lines: true }
      });

      // Update line returned quantities and sale status
      for (const line of returnLines) {
        await tx.saleLine.update({
          where: { id: line.saleLineId },
          data: { returnedQuantity: { increment: line.quantity } }
        });
      }
      const totalQty = sale.lines.reduce((s, l) => s + l.quantity, 0);
      const totalReturned =
        sale.lines.reduce((s, l) => s + l.returnedQuantity, 0) +
        returnLines.reduce((s, l) => s + l.quantity, 0);
      const newStatus = totalReturned >= totalQty ? "returned" : "partially_returned";
      await tx.sale.update({ where: { id: sale.id }, data: { status: newStatus } });

      // Inventory back in
      for (const line of returnLines) {
        await applyMovement(tx, input.businessId, {
          productId: line.productId,
          locationId: sale.locationId,
          type: "sales_return",
          quantityDelta: line.quantity,
          referenceType: "sales_return",
          referenceId: salesReturn.id,
          referenceNumber: invoice.number,
          reason: input.reason ?? "Sales return",
          userId: input.userId ?? null
        });
      }

      // Customer balance: refund reduces receivable (or creates credit)
      if (sale.customer) {
        await appendCustomerLedger(tx, sale.customer.id, {
          type: "credit_note",
          amountPaise: -refundPaise,
          referenceType: "sales_return",
          referenceId: salesReturn.id,
          referenceNumber: invoice.number,
          note: `Sales return: ${input.reason ?? ""}`
        });
      }

      await writeAudit({
        businessId: input.businessId,
        userId: input.userId,
        action: "return",
        entityType: "sales_return",
        entityId: salesReturn.id,
        entityLabel: invoice.number,
        after: { refundPaise, lines: returnLines.length }
      });

      return salesReturn;
    },
    { isolationLevel: "Serializable", maxWait: 5000, timeout: 20000 }
  );
}

/**
 * Purchase return tied to a purchase document. Reduces inventory and
 * credits the supplier balance.
 */
export async function createPurchaseReturn(input: {
  businessId: string;
  purchaseId: string;
  lines: Array<{ purchaseLineId: string; quantity: number }>;
  creditMethod?: string;
  reason?: string;
  userId?: string | null;
}) {
  return prisma.$transaction(
    async (tx) => {
      const purchase = await tx.purchase.findFirst({
        where: { id: input.purchaseId, businessId: input.businessId },
        include: { lines: true, supplier: true }
      });
      if (!purchase) throw new NotFoundError("Purchase not found");
      if (purchase.status !== "completed") {
        throw new ValidationError("Only completed purchases can be returned");
      }

      const lineMap = new Map(purchase.lines.map((l) => [l.id, l]));
      let creditPaise = 0;
      const returnLines = [];
      for (const item of input.lines) {
        const line = lineMap.get(item.purchaseLineId);
        if (!line) throw new ValidationError(`Purchase line ${item.purchaseLineId} not found`);
        const eligible = line.quantity - line.returnedQuantity;
        if (item.quantity <= 0) throw new ValidationError("Return quantity must be positive");
        if (item.quantity > eligible) {
          throw new ValidationError(
            `Cannot return ${item.quantity} of line; only ${eligible} eligible`
          );
        }
        const unitCredit = Math.round((line.lineTotalPaise * item.quantity) / line.quantity);
        creditPaise += unitCredit;
        returnLines.push({
          purchaseLineId: line.id,
          productId: line.productId,
          quantity: item.quantity,
          creditPaise: unitCredit
        });
      }

      const purchaseReturn = await tx.purchaseReturn.create({
        data: {
          businessId: input.businessId,
          purchaseId: purchase.id,
          supplierId: purchase.supplierId,
          reason: input.reason ?? null,
          creditMethod: input.creditMethod ?? "credit",
          creditAmountPaise: creditPaise,
          userId: input.userId ?? null,
          lines: { create: returnLines }
        },
        include: { lines: true }
      });

      for (const line of returnLines) {
        await tx.purchaseLine.update({
          where: { id: line.purchaseLineId },
          data: { returnedQuantity: { increment: line.quantity } }
        });
      }
      const totalReturned =
        purchase.lines.reduce((s, l) => s + l.returnedQuantity, 0) +
        returnLines.reduce((s, l) => s + l.quantity, 0);
      const totalQty = purchase.lines.reduce((s, l) => s + l.quantity, 0);
      const newStatus = totalReturned >= totalQty ? "returned" : "partially_returned";
      await tx.purchase.update({ where: { id: purchase.id }, data: { status: newStatus } });

      // Inventory out
      for (const line of returnLines) {
        await applyMovement(tx, input.businessId, {
          productId: line.productId,
          locationId: purchase.locationId,
          type: "purchase_return",
          quantityDelta: -line.quantity,
          referenceType: "purchase_return",
          referenceId: purchaseReturn.id,
          reason: input.reason ?? "Purchase return",
          userId: input.userId ?? null
        });
      }

      // Supplier balance: credit reduces payable
      await appendSupplierLedger(tx, purchase.supplierId, {
        type: "debit_note",
        amountPaise: -creditPaise,
        referenceType: "purchase_return",
        referenceId: purchaseReturn.id,
        note: `Purchase return: ${input.reason ?? ""}`
      });

      await writeAudit({
        businessId: input.businessId,
        userId: input.userId,
        action: "return",
        entityType: "purchase_return",
        entityId: purchaseReturn.id,
        after: { creditPaise, lines: returnLines.length }
      });

      return purchaseReturn;
    },
    { isolationLevel: "Serializable", maxWait: 5000, timeout: 20000 }
  );
}