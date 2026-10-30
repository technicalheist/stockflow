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
 * Uses an atomic counter increment so concurrent billing operations can never
 * observe or produce the same number.
 */
export async function nextInvoiceNumber(
  tx: Prisma.TransactionClient,
  businessId: string,
  prefix: string,
  locationId?: string | null
): Promise<InvoiceNumberResult> {
  const basePrefix = (prefix || "INV").toUpperCase();

  const series = await tx.invoiceSeries.findMany({
    where: {
      businessId,
      active: true,
      OR: [{ locationId: locationId ?? null }, { locationId: null }]
    }
  });
  const existing =
    series.find((s) => s.locationId === (locationId ?? null)) ?? series[0];
  const padding = existing?.padding ?? 5;

  if (existing) {
    const updated = await tx.invoiceSeries.update({
      where: { id: existing.id },
      data: { nextNumber: { increment: 1 } }
    });
    const nextNumber = updated.nextNumber;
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

  const updated = await tx.invoiceSeries.update({
    where: { id: counter.id },
    data: { nextNumber: { increment: 1 } }
  });
  const nextNumber = updated.nextNumber;
  return { number: formatNumber(basePrefix, nextNumber - 1, padding), seriesId: counter.id };
}