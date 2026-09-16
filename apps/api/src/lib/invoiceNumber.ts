import type { Prisma } from "@prisma/client";

export interface InvoiceNumberResult {
  number: string;
  seriesId: string;
}

function formatNumber(prefix: string, n: number, padding: number): string {
  return `${prefix}-${String(n).padStart(padding, "0")}`;
}

/**
 * Atomic invoice number generation inside a transaction.
 * Uses a single UPDATE ... RETURNING so concurrent billing operations
 * can never observe or produce the same number.
 */
export async function nextInvoiceNumber(
  tx: Prisma.TransactionClient,
  businessId: string,
  prefix: string,
  locationId?: string | null
): Promise<InvoiceNumberResult> {
  const basePrefix = (prefix || "INV").toUpperCase();

  const existing = await tx.invoiceSeries.findFirst({
    where: {
      businessId,
      active: true,
      OR: [{ locationId: locationId ?? null }, { locationId: null }]
    },
    orderBy: { locationId: { sort: "desc", nulls: "last" } }
  });
  const padding = existing?.padding ?? 5;

  if (existing) {
    const rows = await tx.$queryRaw<Array<{ nextNumber: number }>>`
      UPDATE "sf_invoice_series"
      SET "nextNumber" = "nextNumber" + 1
      WHERE id = ${existing.id}
      RETURNING "nextNumber"
    `;
    const nextNumber = rows[0]!.nextNumber;
    return { number: formatNumber(basePrefix, nextNumber - 1, padding), seriesId: existing.id };
  }

  // No configured series: upsert a per-business counter atomically.
  const counter = await tx.invoiceSeries.upsert({
    where: {
      businessId_name: { businessId, name: `default_${locationId ?? "main"}` }
    },
    create: {
      businessId,
      locationId: locationId ?? null,
      name: `default_${locationId ?? "main"}`,
      prefix: basePrefix,
      nextNumber: 1,
      padding
    },
    update: {}
  });

  const rows = await tx.$queryRaw<Array<{ nextNumber: number }>>`
    UPDATE "sf_invoice_series"
    SET "nextNumber" = "nextNumber" + 1
    WHERE id = ${counter.id}
    RETURNING "nextNumber"
  `;
  const nextNumber = rows[0]!.nextNumber;
  return { number: formatNumber(basePrefix, nextNumber - 1, padding), seriesId: counter.id };
}