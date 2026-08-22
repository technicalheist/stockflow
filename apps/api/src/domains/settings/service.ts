import { prisma } from "../../lib/prisma.js";

export interface BusinessSettings {
  invoicePrefix: string;
  invoiceFooter: string | null;
  invoiceTerms: string | null;
  defaultMinimumStock: number;
  allowNegativeStock: boolean;
  taxInclusivePricing: boolean;
  defaultPaymentMethods: string[];
}

const DEFAULTS: BusinessSettings = {
  invoicePrefix: "INV",
  invoiceFooter: null,
  invoiceTerms: null,
  defaultMinimumStock: 0,
  allowNegativeStock: false,
  taxInclusivePricing: true,
  defaultPaymentMethods: ["cash", "card", "upi"]
};

export async function settingsForBusiness(businessId: string): Promise<BusinessSettings> {
  const row = await prisma.businessSettings.findUnique({ where: { businessId } });
  if (!row) return DEFAULTS;
  let methods = DEFAULTS.defaultPaymentMethods;
  try {
    methods = JSON.parse(row.defaultPaymentMethods) as string[];
  } catch {
    methods = DEFAULTS.defaultPaymentMethods;
  }
  return {
    invoicePrefix: row.invoicePrefix,
    invoiceFooter: row.invoiceFooter,
    invoiceTerms: row.invoiceTerms,
    defaultMinimumStock: row.defaultMinimumStock,
    allowNegativeStock: row.allowNegativeStock,
    taxInclusivePricing: row.taxInclusivePricing,
    defaultPaymentMethods: methods
  };
}

export async function updateBusinessSettings(
  businessId: string,
  input: Partial<BusinessSettings>
): Promise<BusinessSettings> {
  const existing = await settingsForBusiness(businessId);
  const merged = { ...existing, ...input };
  await prisma.businessSettings.upsert({
    where: { businessId },
    create: {
      businessId,
      invoicePrefix: merged.invoicePrefix,
      invoiceFooter: merged.invoiceFooter ?? null,
      invoiceTerms: merged.invoiceTerms ?? null,
      defaultMinimumStock: merged.defaultMinimumStock,
      allowNegativeStock: merged.allowNegativeStock,
      taxInclusivePricing: merged.taxInclusivePricing,
      defaultPaymentMethods: JSON.stringify(merged.defaultPaymentMethods)
    },
    update: {
      invoicePrefix: merged.invoicePrefix,
      invoiceFooter: merged.invoiceFooter ?? null,
      invoiceTerms: merged.invoiceTerms ?? null,
      defaultMinimumStock: merged.defaultMinimumStock,
      allowNegativeStock: merged.allowNegativeStock,
      taxInclusivePricing: merged.taxInclusivePricing,
      defaultPaymentMethods: JSON.stringify(merged.defaultPaymentMethods)
    }
  });
  return merged;
}