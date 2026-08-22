import type { Prisma } from "@prisma/client";

export interface InvoiceNumberResult {
  number: string;
  seriesId: string;
}

/**
 * Atomic invoice number generation inside a transaction.
 * Uses an InvoiceSeries row with an atomic increment so concurrent
 * billing operations never produce duplicate numbers.
 */
export async function nextInvoiceNumber(
  tx: Prisma.TransactionClient,
  businessId: string,
  prefix: string,
  locationId?: string | null
): Promise<InvoiceNumberResult> {
  const series = await tx.invoiceSeries.findFirst({
    where: { businessId, locationId: locationId ?? null, active: true }
  });

  const basePrefix = (prefix || "INV").toUpperCase();
  const padding = series?.padding ?? 5;

  if (series) {
    const updated = await tx.invoiceSeries.update({
      where: { id: series.id },
      data: { nextNumber: { increment: 1 } }
    });
    const n = updated.nextNumber - 1;
    return { number: formatNumber(basePrefix, n, padding), seriesId: series.id };
  }

  // No configured series: use a per-business counter row to stay atomic.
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
    update: { nextNumber: { increment: 1 } }
  });
  return { number: formatNumber(basePrefix, counter.nextNumber - 1, padding), seriesId: counter.id };
}

function formatNumber(prefix: string, n: number, padding: number): string {
  return `${prefix}-${String(n).padStart(padding, "0")}`;
}