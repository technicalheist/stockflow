import type { Prisma } from "@prisma/client";

export interface LedgerEntryInput {
  type: string;
  amountPaise: number; // signed
  referenceType?: string | null;
  referenceId?: string | null;
  referenceNumber?: string | null;
  note?: string | null;
}

/**
 * Append an immutable ledger entry and return the running balance.
 * The balance is computed from the previous entry inside the transaction.
 */
export async function appendCustomerLedger(
  tx: Prisma.TransactionClient,
  customerId: string,
  input: LedgerEntryInput
): Promise<number> {
  const last = await tx.customerLedgerEntry.findFirst({
    where: { customerId },
    orderBy: { createdAt: "desc" },
    select: { balanceAfter: true }
  });
  const balanceAfter = (last?.balanceAfter ?? 0) + input.amountPaise;

  await tx.customerLedgerEntry.create({
    data: {
      customerId,
      type: input.type,
      amountPaise: input.amountPaise,
      balanceAfter,
      referenceType: input.referenceType ?? null,
      referenceId: input.referenceId ?? null,
      referenceNumber: input.referenceNumber ?? null,
      note: input.note ?? null
    }
  });
  return balanceAfter;
}

export async function appendSupplierLedger(
  tx: Prisma.TransactionClient,
  supplierId: string,
  input: LedgerEntryInput
): Promise<number> {
  const last = await tx.supplierLedgerEntry.findFirst({
    where: { supplierId },
    orderBy: { createdAt: "desc" },
    select: { balanceAfter: true }
  });
  const balanceAfter = (last?.balanceAfter ?? 0) + input.amountPaise;

  await tx.supplierLedgerEntry.create({
    data: {
      supplierId,
      type: input.type,
      amountPaise: input.amountPaise,
      balanceAfter,
      referenceType: input.referenceType ?? null,
      referenceId: input.referenceId ?? null,
      referenceNumber: input.referenceNumber ?? null,
      note: input.note ?? null
    }
  });
  return balanceAfter;
}

/**
 * Load latest balance for a customer/supplier.
 * Negative balance on customer means they owe us (receivable).
 */
export async function getCustomerBalance(
  db: Pick<Prisma.TransactionClient, "customerLedgerEntry">,
  customerId: string
): Promise<number> {
  const last = await db.customerLedgerEntry.findFirst({
    where: { customerId },
    orderBy: { createdAt: "desc" },
    select: { balanceAfter: true }
  });
  return last?.balanceAfter ?? 0;
}

export async function getSupplierBalance(
  db: Pick<Prisma.TransactionClient, "supplierLedgerEntry">,
  supplierId: string
): Promise<number> {
  const last = await db.supplierLedgerEntry.findFirst({
    where: { supplierId },
    orderBy: { createdAt: "desc" },
    select: { balanceAfter: true }
  });
  return last?.balanceAfter ?? 0;
}