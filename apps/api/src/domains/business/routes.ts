import { Router } from "express";
import type { NextFunction, Request, Response } from "express";
import ExcelJS from "exceljs";
import { z } from "zod";
import { prisma } from "../../lib/prisma.js";
import { requireAuth, requirePermission , requireBusinessId } from "../../middleware/auth.js";
import { writeAudit } from "../../lib/audit.js";
import { NotFoundError, ValidationError } from "../../lib/errors.js";
import { SYSTEM_SETTING_KEYS } from "@stockflow/shared";
import { settingsForBusiness, updateBusinessSettings } from "../settings/service.js";

export const businessRouter: Router = Router();
businessRouter.use(requireAuth);

// ---------------------------------------------------------------------------
// Business profile
// ---------------------------------------------------------------------------

businessRouter.get("/", requirePermission("business:settings"), async (req, res, next) => {
  try {
    if (!requireBusinessId(req.auth)) {
      res.status(404).json({ error: { code: "NOT_FOUND", message: "No business associated" } });
      return;
    }
    const business = await prisma.business.findUnique({
      where: { id: requireBusinessId(req.auth) },
      include: {
        settings: true,
        locations: { where: { active: true } },
        users: { select: { id: true, name: true, email: true, role: { select: { name: true } } } }
      }
    });
    if (!business) throw new NotFoundError("Business not found");
    res.json({ data: business });
  } catch (err) {
    next(err);
  }
});

businessRouter.patch("/", requirePermission("business:settings"), async (req, res, next) => {
  try {
    const input = z
      .object({
        name: z.string().trim().min(1).max(200).optional(),
        address: z.string().trim().max(500).optional(),
        phone: z.string().trim().max(30).optional(),
        email: z.string().trim().email().optional(),
        gstin: z.string().trim().max(20).optional(),
        timezone: z.string().trim().max(50).optional()
      })
      .parse(req.body);
    const business = await prisma.business.findUnique({ where: { id: requireBusinessId(req.auth)! } });
    if (!business) throw new NotFoundError("Business not found");
    const updated = await prisma.business.update({
      where: { id: business.id },
      data: {
        name: input.name ?? business.name,
        address: input.address ?? business.address,
        phone: input.phone ?? business.phone,
        email: input.email ?? business.email,
        gstin: input.gstin ?? business.gstin,
        timezone: input.timezone ?? business.timezone
      }
    });
    await writeAudit({
      businessId: business.id,
      userId: req.auth!.userId,
      action: "update",
      entityType: "business",
      entityId: business.id,
      entityLabel: business.name,
      before: { name: business.name, gstin: business.gstin },
      after: { name: updated.name, gstin: updated.gstin }
    });
    res.json({ data: updated });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------

businessRouter.get("/settings", requirePermission("business:settings"), async (req, res, next) => {
  try {
    const settings = await settingsForBusiness(requireBusinessId(req.auth)!);
    const series = await prisma.invoiceSeries.findMany({
      where: { businessId: requireBusinessId(req.auth) }
    });
    res.json({ data: { ...settings, invoiceSeries: series } });
  } catch (err) {
    next(err);
  }
});

businessRouter.patch("/settings", requirePermission("business:settings"), async (req, res, next) => {
  try {
    const input = z
      .object({
        invoicePrefix: z.string().trim().max(20).optional(),
        invoiceFooter: z.string().trim().max(500).optional(),
        invoiceTerms: z.string().trim().max(1000).optional(),
        defaultMinimumStock: z.coerce.number().min(0).optional(),
        allowNegativeStock: z.boolean().optional(),
        taxInclusivePricing: z.boolean().optional(),
        defaultPaymentMethods: z.array(z.string()).optional()
      })
      .parse(req.body);
    const merged = await updateBusinessSettings(requireBusinessId(req.auth)!, input);
    await writeAudit({
      businessId: requireBusinessId(req.auth),
      userId: req.auth!.userId,
      action: "update",
      entityType: "settings",
      entityId: requireBusinessId(req.auth)!,
      entityLabel: "Business settings",
      after: input
    });
    res.json({ data: merged });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// Locations
// ---------------------------------------------------------------------------

businessRouter.get("/locations", requirePermission("locations:view"), async (req, res, next) => {
  try {
    const locations = await prisma.location.findMany({
      where: { businessId: requireBusinessId(req.auth) },
      orderBy: [{ isDefault: "desc" }, { name: "asc" }],
      include: {
        inventoryBalances: { select: { quantity: true } },
        _count: { select: { sales: true, purchases: true } }
      }
    });
    res.json({
      data: locations.map((l) => ({
        ...l,
        stockValue: l.inventoryBalances.reduce((s, b) => s + b.quantity, 0)
      }))
    });
  } catch (err) {
    next(err);
  }
});

businessRouter.post("/locations", requirePermission("locations:manage"), async (req, res, next) => {
  try {
    const input = z
      .object({
        name: z.string().trim().min(1).max(200),
        type: z.enum(["store", "warehouse"]),
        address: z.string().trim().max(500).optional(),
        isDefault: z.boolean().default(false)
      })
      .parse(req.body);
    const businessId = requireBusinessId(req.auth)!;
    if (input.isDefault) {
      await prisma.location.updateMany({ where: { businessId }, data: { isDefault: false } });
    }
    const location = await prisma.location.create({
      data: {
        businessId,
        name: input.name,
        type: input.type,
        address: input.address ?? null,
        isDefault: input.isDefault
      }
    });
    await writeAudit({
      businessId,
      userId: req.auth!.userId,
      action: "create",
      entityType: "location",
      entityId: location.id,
      entityLabel: location.name
    });
    res.status(201).json({ data: location });
  } catch (err) {
    next(err);
  }
});

businessRouter.patch("/locations/:id", requirePermission("locations:manage"), async (req, res, next) => {
  try {
    const { id } = z.object({ id: z.string().min(1) }).parse(req.params);
    const input = z
      .object({
        name: z.string().trim().min(1).max(200).optional(),
        type: z.enum(["store", "warehouse"]).optional(),
        address: z.string().trim().max(500).optional(),
        isDefault: z.boolean().optional(),
        active: z.boolean().optional()
      })
      .parse(req.body);
    const location = await prisma.location.findFirst({
      where: { id, businessId: requireBusinessId(req.auth) }
    });
    if (!location) throw new NotFoundError("Location not found");
    if (input.isDefault) {
      await prisma.location.updateMany({
        where: { businessId: requireBusinessId(req.auth) },
        data: { isDefault: false }
      });
    }
    const updated = await prisma.location.update({
      where: { id },
      data: {
        name: input.name ?? location.name,
        type: input.type ?? location.type,
        address: input.address !== undefined ? input.address ?? null : location.address,
        isDefault: input.isDefault ?? location.isDefault,
        active: input.active ?? location.active
      }
    });
    await writeAudit({
      businessId: requireBusinessId(req.auth),
      userId: req.auth!.userId,
      action: "update",
      entityType: "location",
      entityId: id,
      entityLabel: location.name,
      before: { active: location.active },
      after: { active: updated.active }
    });
    res.json({ data: updated });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// Invoice series
// ---------------------------------------------------------------------------

businessRouter.post("/invoice-series", requirePermission("business:settings"), async (req, res, next) => {
  try {
    const input = z
      .object({
        name: z.string().trim().min(1).max(100),
        prefix: z.string().trim().min(1).max(20),
        nextNumber: z.coerce.number().int().min(1).default(1),
        padding: z.coerce.number().int().min(1).max(10).default(5),
        locationId: z.string().optional()
      })
      .parse(req.body);
    const series = await prisma.invoiceSeries.create({
      data: {
        businessId: requireBusinessId(req.auth)!,
        name: input.name,
        prefix: input.prefix,
        nextNumber: input.nextNumber,
        padding: input.padding,
        locationId: input.locationId ?? null
      }
    });
    res.status(201).json({ data: series });
  } catch (err) {
    next(err);
  }
});

businessRouter.patch("/invoice-series/:id", requirePermission("business:settings"), async (req, res, next) => {
  try {
    const { id } = z.object({ id: z.string().min(1) }).parse(req.params);
    const input = z
      .object({
        name: z.string().trim().min(1).max(100).optional(),
        prefix: z.string().trim().min(1).max(20).optional(),
        padding: z.coerce.number().int().min(1).max(10).optional(),
        active: z.boolean().optional()
      })
      .parse(req.body);
    const series = await prisma.invoiceSeries.findFirst({
      where: { id, businessId: requireBusinessId(req.auth) }
    });
    if (!series) throw new NotFoundError("Invoice series not found");
    const updated = await prisma.invoiceSeries.update({
      where: { id },
      data: {
        name: input.name ?? series.name,
        prefix: input.prefix ?? series.prefix,
        padding: input.padding ?? series.padding,
        active: input.active ?? series.active
      }
    });
    res.json({ data: updated });
  } catch (err) {
    next(err);
  }
});
// ---------------------------------------------------------------------------
// Feature flags
// ---------------------------------------------------------------------------

const featureParams = z.object({ key: z.string().min(1) });

businessRouter.get("/features", requirePermission("business:settings"), async (req, res, next) => {
  try {
    const businessId = requireBusinessId(req.auth);
    const flags = await prisma.featureFlag.findMany({ where: { businessId } });
    res.json({ data: flags });
  } catch (err) {
    next(err);
  }
});

businessRouter.patch("/features/:key", requirePermission("business:settings"), async (req, res, next) => {
  try {
    const { key } = featureParams.parse(req.params);
    const input = z.object({ enabled: z.boolean() }).parse(req.body);
    const businessId = requireBusinessId(req.auth);
    const flag = await prisma.featureFlag.upsert({
      where: { businessId_key: { businessId, key } },
      create: { businessId, key, enabled: input.enabled },
      update: { enabled: input.enabled }
    });
    await writeAudit({
      businessId,
      userId: req.auth!.userId,
      action: "update",
      entityType: "feature_flag",
      entityId: key,
      entityLabel: `Feature ${key}`,
      after: { enabled: input.enabled }
    });
    res.json({ data: flag });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// System settings (global, e.g. public registration)
// ---------------------------------------------------------------------------

businessRouter.get("/system-settings", requirePermission("business:settings"), async (req, res, next) => {
  try {
    const registration = await prisma.systemSetting.findUnique({
      where: { key: SYSTEM_SETTING_KEYS.PUBLIC_REGISTRATION }
    });
    res.json({
      data: {
        publicRegistration: registration?.value !== "false"
      }
    });
  } catch (err) {
    next(err);
  }
});

businessRouter.patch("/system-settings", requirePermission("business:settings"), async (req, res, next) => {
  try {
    const input = z
      .object({ publicRegistration: z.boolean().optional() })
      .parse(req.body);
    if (input.publicRegistration !== undefined) {
      await prisma.systemSetting.upsert({
        where: { key: SYSTEM_SETTING_KEYS.PUBLIC_REGISTRATION },
        create: { key: SYSTEM_SETTING_KEYS.PUBLIC_REGISTRATION, value: String(input.publicRegistration) },
        update: { value: String(input.publicRegistration) }
      });
      await writeAudit({
        businessId: requireBusinessId(req.auth),
        userId: req.auth!.userId,
        action: "update",
        entityType: "system_setting",
        entityId: SYSTEM_SETTING_KEYS.PUBLIC_REGISTRATION,
        entityLabel: "Public registration",
        after: { publicRegistration: input.publicRegistration }
      });
    }
    res.json({ data: { ok: true } });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// Email notification settings
// ---------------------------------------------------------------------------

const emailFeatureParams = z.object({ feature: z.string().min(1) });

businessRouter.get("/email-notifications", requirePermission("business:settings"), async (req, res, next) => {
  try {
    const settings = await prisma.emailNotificationSetting.findMany({
      where: { businessId: requireBusinessId(req.auth) }
    });
    res.json({ data: settings });
  } catch (err) {
    next(err);
  }
});

businessRouter.patch("/email-notifications/:feature", requirePermission("business:settings"), async (req, res, next) => {
  try {
    const { feature } = emailFeatureParams.parse(req.params);
    const input = z
      .object({
        enabled: z.boolean().optional(),
        email: z.string().trim().email().optional().or(z.literal(""))
      })
      .parse(req.body);
    const businessId = requireBusinessId(req.auth);
    const setting = await prisma.emailNotificationSetting.upsert({
      where: { businessId_feature: { businessId, feature } },
      create: {
        businessId,
        feature,
        enabled: input.enabled ?? false,
        email: input.email || null
      },
      update: {
        enabled: input.enabled ?? undefined,
        email: input.email !== undefined ? input.email || null : undefined
      }
    });
    res.json({ data: setting });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// Data export — streaming. Rows are read and written in chunks so exports of
// millions of rows keep memory flat and never block the API. Permission model:
// the caller must hold data:export and each section is filtered by the
// caller's view permissions.
// ---------------------------------------------------------------------------

const EXPORT_CHUNK = Number(process.env.EXPORT_CHUNK_SIZE ?? 5000);

async function exportPages<T>(
  fetchPage: (skip: number, take: number) => Promise<T[]>,
  onPage: (rows: T[]) => void | Promise<void>
): Promise<void> {
  let skip = 0;
  for (;;) {
    const page = await fetchPage(skip, EXPORT_CHUNK);
    if (page.length === 0) break;
    await onPage(page);
    skip += page.length;
  }
}

async function exportMovementPages(
  businessId: string,
  onPage: (rows: Array<Record<string, unknown>>) => void | Promise<void>
): Promise<void> {
  let cursorCreatedAt: Date | undefined;
  let cursorId: string | undefined;
  for (;;) {
    const page = await prisma.inventoryMovement.findMany({
      where: {
        product: { businessId },
        ...(cursorCreatedAt
          ? {
              OR: [
                { createdAt: { gt: cursorCreatedAt } },
                { createdAt: cursorCreatedAt, id: { gt: cursorId } }
              ]
            }
          : {})
      },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      take: EXPORT_CHUNK,
      include: { product: { select: { name: true, sku: true } } }
    });
    if (page.length === 0) break;
    await onPage(page as Array<Record<string, unknown>>);
    const last = page[page.length - 1]!;
    cursorCreatedAt = last.createdAt;
    cursorId = last.id;
  }
}

/**
 * Drain-aware write: pauses while the socket buffer is full so exports of
 * millions of rows keep memory flat even on slow connections.
 */
function writeChunk(res: Response, chunk: string): Promise<void> {
  return new Promise((resolve) => {
    if (res.write(chunk)) {
      resolve();
    } else {
      res.once("drain", () => resolve());
    }
  });
}

function csvEscape(value: unknown): string {
  const str = String(value ?? "");
  return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
}

function csvLine(rows: Array<Record<string, unknown>>): string {
  if (rows.length === 0) return "";
  const headers = Object.keys(rows[0]!);
  const lines = rows.map((r) => headers.map((h) => csvEscape(r[h])).join(","));
  return lines.join("\n") + "\n";
}

/** Stream a JSON array incrementally (valid JSON framing across chunks). */
async function streamJsonArray(
  res: Response,
  fetchPage: (skip: number, take: number) => Promise<unknown[]>,
  mapRow: (row: unknown) => unknown
): Promise<void> {
  await writeChunk(res, "[");
  let first = true;
  await exportPages(fetchPage, async (page) => {
    for (const row of page) {
      await writeChunk(res, (first ? "" : ",") + JSON.stringify(mapRow(row)));
      first = false;
    }
  });
  await writeChunk(res, "]");
}

// ---------------------------------------------------------------------------
// JSON export
// ---------------------------------------------------------------------------

async function exportJsonHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const scope = typeof req.query.scope === "string" && req.query.scope.length > 0 ? req.query.scope : "all";
    const businessId = requireBusinessId(req.auth);
    const perms = req.auth!.permissions;
    const want = (key: string) => scope === "all" || scope === key;

    res.setHeader("Content-Type", "application/json");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="stockflow-export-${scope}-${new Date().toISOString().slice(0, 10)}.json"`
    );
    res.flushHeaders();
    await writeChunk(res, '{"data":{');
    let needComma = false;
    const key = async (name: string): Promise<void> => {
      await writeChunk(res, (needComma ? "," : "") + JSON.stringify(name) + ":");
      needComma = true;
    };
    const obj = async (value: unknown): Promise<void> => {
      await writeChunk(res, JSON.stringify(value));
    };

    await key("exportedAt");
    await obj(new Date().toISOString());
    await key("businessId");
    await obj(businessId);
    await key("scope");
    await obj(scope);

    if (want("catalog") && perms.includes("products:view")) {
      await key("catalog");
      await writeChunk(res, "{");
      let catalogComma = false;
      const ckey = async (name: string): Promise<void> => {
        await writeChunk(res, (catalogComma ? "," : "") + JSON.stringify(name) + ":");
        catalogComma = true;
      };

      await ckey("products");
      await streamJsonArray(
        res,
        (skip, take) =>
          prisma.product.findMany({
            where: { businessId },
            skip,
            take,
            include: { category: true, brand: true, unit: true, taxRate: true, balances: true }
          }),
        (row) => row
      );

      await ckey("categories");
      await obj(await prisma.category.findMany({ where: { businessId } }));
      await ckey("brands");
      await obj(await prisma.brand.findMany({ where: { businessId } }));
      await ckey("units");
      await obj(await prisma.unit.findMany({ where: { businessId } }));
      await ckey("taxRates");
      await obj(await prisma.taxRate.findMany({ where: { businessId } }));

      await writeChunk(res, "}");
    }

    if (want("contacts")) {
      if (perms.includes("customers:view")) {
        await key("customers");
        await streamJsonArray(
          res,
          (skip, take) =>
            prisma.customer.findMany({
              where: { businessId },
              skip,
              take,
              include: { ledger: { orderBy: { createdAt: "desc" }, take: 1000 } }
            }),
          (row) => row
        );
      }
      if (perms.includes("suppliers:view")) {
        await key("suppliers");
        await streamJsonArray(
          res,
          (skip, take) =>
            prisma.supplier.findMany({
              where: { businessId },
              skip,
              take,
              include: { ledger: { orderBy: { createdAt: "desc" }, take: 1000 } }
            }),
          (row) => row
        );
      }
    }

    if (want("sales") && perms.includes("sales:view")) {
      await key("sales");
      await streamJsonArray(
        res,
        (skip, take) =>
          prisma.sale.findMany({
            where: { businessId },
            skip,
            take,
            include: { invoice: true, payments: true, lines: true }
          }),
        (row) => row
      );
    }

    if (want("purchases") && perms.includes("purchases:view")) {
      await key("purchases");
      await streamJsonArray(
        res,
        (skip, take) =>
          prisma.purchase.findMany({
            where: { businessId },
            skip,
            take,
            include: { payments: true, lines: true }
          }),
        (row) => row
      );
    }

    if (want("inventory") && perms.includes("inventory:view")) {
      await key("inventory");
      await writeChunk(res, "{");
      let invComma = false;
      const ikey = async (name: string): Promise<void> => {
        await writeChunk(res, (invComma ? "," : "") + JSON.stringify(name) + ":");
        invComma = true;
      };
      await ikey("balances");
      await streamJsonArray(
        res,
        (skip, take) =>
          prisma.inventoryBalance.findMany({
            where: { product: { businessId } },
            skip,
            take
          }),
        (row) => row
      );
      await ikey("movements");
      await streamJsonArray(
        res,
        (skip, take) =>
          prisma.inventoryMovement.findMany({
            where: { product: { businessId } },
            skip,
            take,
            orderBy: { createdAt: "asc" }
          }),
        (row) => row
      );
      await writeChunk(res, "}");
    }

    await writeChunk(res, "}}");
    res.end();
  } catch (err) {
    next(err);
  }
}

businessRouter.get("/export", requirePermission("data:export"), exportJsonHandler);
businessRouter.get("/export/json", requirePermission("data:export"), exportJsonHandler);

// ---------------------------------------------------------------------------
// CSV export (streamed)
// ---------------------------------------------------------------------------

businessRouter.get("/export/csv", requirePermission("data:export"), async (req, res, next) => {
  try {
    const scope = typeof req.query.scope === "string" && req.query.scope.length > 0 ? req.query.scope : "all";
    const businessId = requireBusinessId(req.auth);
    const perms = req.auth!.permissions;
    const want = (key: string) => scope === "all" || scope === key;

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="stockflow-export-${scope}-${new Date().toISOString().slice(0, 10)}.csv"`
    );
    res.flushHeaders();

    if (want("catalog") && perms.includes("products:view")) {
      res.write("## Products\n");
      await exportPages(
        (skip, take) =>
          prisma.product.findMany({
            where: { businessId },
            skip,
            take,
            include: { category: true, brand: true, unit: true, taxRate: true, balances: true }
          }),
        (page) => {
          res.write(
            csvLine(
              page.map((p) => ({
                name: p.name,
                sku: p.sku,
                barcode: p.barcode ?? "",
                category: p.category?.name ?? "",
                brand: p.brand?.name ?? "",
                unit: p.unit?.name ?? "",
                selling_price: p.sellingPrice,
                purchase_price: p.purchasePrice,
                mrp: p.mrp,
                gst_rate: p.taxRate?.rate ?? 0,
                hsn: p.hsnCode ?? "",
                stock: p.balances.reduce((sum, b) => sum + b.quantity, 0) / 10000,
                status: p.active ? "active" : "inactive"
              }))
            )
          );
        }
      );
      res.write("\n");
    }

    if (want("contacts")) {
      if (perms.includes("customers:view")) {
        res.write("## Customers\n");
        await exportPages(
          (skip, take) =>
            prisma.customer.findMany({
              where: { businessId },
              skip,
              take,
              include: { ledger: { orderBy: { createdAt: "desc" }, take: 1 } }
            }),
          (page) => {
            res.write(
              csvLine(
                page.map((c) => ({
                  name: c.name,
                  mobile: c.mobile ?? "",
                  email: c.email ?? "",
                  gstin: c.gstin ?? "",
                  type: c.type,
                  balance: (c.ledger[0]?.balanceAfter ?? c.openingBalance) / 100,
                  active: c.active
                }))
              )
            );
          }
        );
        res.write("\n");
      }
      if (perms.includes("suppliers:view")) {
        res.write("## Suppliers\n");
        await exportPages(
          (skip, take) =>
            prisma.supplier.findMany({
              where: { businessId },
              skip,
              take,
              include: { ledger: { orderBy: { createdAt: "desc" }, take: 1 } }
            }),
          (page) => {
            res.write(
              csvLine(
                page.map((su) => ({
                  name: su.name,
                  contact_person: su.contactPerson ?? "",
                  mobile: su.mobile ?? "",
                  email: su.email ?? "",
                  gstin: su.gstin ?? "",
                  balance: (su.ledger[0]?.balanceAfter ?? su.openingBalance) / 100,
                  active: su.active
                }))
              )
            );
          }
        );
        res.write("\n");
      }
    }

    if (want("sales") && perms.includes("sales:view")) {
      res.write("## Sales\n");
      await exportPages(
        (skip, take) =>
          prisma.sale.findMany({
            where: { businessId },
            skip,
            take,
            include: { invoice: true, customer: true }
          }),
        (page) => {
          res.write(
            csvLine(
              page.map((sa) => ({
                invoice: sa.invoice?.number ?? "",
                date: sa.createdAt.toISOString().slice(0, 10),
                customer: sa.customer?.name ?? "Walk-in",
                total: sa.totalPaise / 100,
                paid: sa.amountPaidPaise / 100,
                due: sa.amountDuePaise / 100,
                status: sa.status
              }))
            )
          );
        }
      );
      res.write("\n");
    }

    if (want("purchases") && perms.includes("purchases:view")) {
      res.write("## Purchases\n");
      await exportPages(
        (skip, take) =>
          prisma.purchase.findMany({
            where: { businessId },
            skip,
            take,
            include: { supplier: true }
          }),
        (page) => {
          res.write(
            csvLine(
              page.map((p) => ({
                date: p.createdAt.toISOString().slice(0, 10),
                supplier: p.supplier.name,
                total: p.totalPaise / 100,
                paid: p.amountPaidPaise / 100,
                due: p.amountDuePaise / 100,
                status: p.status
              }))
            )
          );
        }
      );
      res.write("\n");
    }

    if (want("inventory") && perms.includes("inventory:view")) {
      res.write("## Inventory balances\n");
      await exportPages(
        (skip, take) =>
          prisma.inventoryBalance.findMany({
            where: { product: { businessId } },
            skip,
            take,
            include: { product: { select: { name: true, sku: true } }, location: { select: { name: true } } }
          }),
        (page) => {
          res.write(
            csvLine(
              page.map((b) => ({
                product: b.product.name,
                sku: b.product.sku,
                location: b.location.name,
                quantity: b.quantity / 10000
              }))
            )
          );
        }
      );
      res.write("\n");

      res.write("## Stock movements\n");
      await exportMovementPages(businessId, (page) => {
        res.write(
          csvLine(
            page.map((m) => ({
              date: (m.createdAt as Date).toISOString().slice(0, 10),
              product: (m.product as { name: string }).name,
              sku: (m.product as { name: string; sku: string }).sku,
              type: m.type,
              quantity_delta: (m.quantityDelta as number) / 10000,
              balance_before: (m.balanceBefore as number) / 10000,
              balance_after: (m.balanceAfter as number) / 10000,
              reference: (m.referenceNumber as string | null) ?? ""
            }))
          )
        );
      });
      res.write("\n");
    }

    res.end();
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// Excel (.xlsx) export — streamed with the ExcelJS streaming writer
// ---------------------------------------------------------------------------

businessRouter.get("/export/xlsx", requirePermission("data:export"), async (req, res, next) => {
  try {
    const scope = typeof req.query.scope === "string" && req.query.scope.length > 0 ? req.query.scope : "all";
    const businessId = requireBusinessId(req.auth);
    const perms = req.auth!.permissions;
    const want = (key: string) => scope === "all" || scope === key;

    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="stockflow-export-${scope}-${new Date().toISOString().slice(0, 10)}.xlsx"`
    );
    res.flushHeaders();

    const workbook = new ExcelJS.stream.xlsx.WorkbookWriter({ stream: res });
    const styleHeader = (ws: ExcelJS.Worksheet, columns: Array<{ header: string; key: string }>) => {
      ws.columns = columns;
      ws.getRow(1).font = { bold: true };
      ws.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFDBEAFE" } };
    };

    if (want("catalog") && perms.includes("products:view")) {
      const ws = workbook.addWorksheet("Products");
      styleHeader(ws, [
        { header: "Name", key: "name" },
        { header: "SKU", key: "sku" },
        { header: "Barcode", key: "barcode" },
        { header: "Category", key: "category" },
        { header: "Brand", key: "brand" },
        { header: "Unit", key: "unit" },
        { header: "Selling price", key: "selling_price" },
        { header: "Purchase price", key: "purchase_price" },
        { header: "MRP", key: "mrp" },
        { header: "GST %", key: "gst_rate" },
        { header: "HSN", key: "hsn" },
        { header: "Stock", key: "stock" },
        { header: "Status", key: "status" }
      ]);
      await exportPages(
        (skip, take) =>
          prisma.product.findMany({
            where: { businessId },
            skip,
            take,
            include: { category: true, brand: true, unit: true, taxRate: true, balances: true }
          }),
        (page) => {
          page.forEach((p) =>
            ws.addRow({
              name: p.name,
              sku: p.sku,
              barcode: p.barcode ?? "",
              category: p.category?.name ?? "",
              brand: p.brand?.name ?? "",
              unit: p.unit?.name ?? "",
              selling_price: p.sellingPrice / 100,
              purchase_price: p.purchasePrice / 100,
              mrp: p.mrp / 100,
              gst_rate: p.taxRate?.rate ?? 0,
              hsn: p.hsnCode ?? "",
              stock: p.balances.reduce((sum, b) => sum + b.quantity, 0) / 10000,
              status: p.active ? "active" : "inactive"
            })
          );
        }
      );
      await ws.commit();
    }

    if (want("contacts")) {
      if (perms.includes("customers:view")) {
        const ws = workbook.addWorksheet("Customers");
        styleHeader(ws, [
          { header: "Name", key: "name" },
          { header: "Mobile", key: "mobile" },
          { header: "Email", key: "email" },
          { header: "GSTIN", key: "gstin" },
          { header: "Type", key: "type" },
          { header: "Balance", key: "balance" },
          { header: "Active", key: "active" }
        ]);
        await exportPages(
          (skip, take) =>
            prisma.customer.findMany({
              where: { businessId },
              skip,
              take,
              include: { ledger: { orderBy: { createdAt: "desc" }, take: 1 } }
            }),
          (page) => {
            page.forEach((c) =>
              ws.addRow({
                name: c.name,
                mobile: c.mobile ?? "",
                email: c.email ?? "",
                gstin: c.gstin ?? "",
                type: c.type,
                balance: (c.ledger[0]?.balanceAfter ?? c.openingBalance) / 100,
                active: c.active ? "yes" : "no"
              })
            );
          }
        );
        await ws.commit();
      }
      if (perms.includes("suppliers:view")) {
        const ws = workbook.addWorksheet("Suppliers");
        styleHeader(ws, [
          { header: "Name", key: "name" },
          { header: "Contact person", key: "contact" },
          { header: "Mobile", key: "mobile" },
          { header: "Email", key: "email" },
          { header: "GSTIN", key: "gstin" },
          { header: "Balance", key: "balance" },
          { header: "Active", key: "active" }
        ]);
        await exportPages(
          (skip, take) =>
            prisma.supplier.findMany({
              where: { businessId },
              skip,
              take,
              include: { ledger: { orderBy: { createdAt: "desc" }, take: 1 } }
            }),
          (page) => {
            page.forEach((su) =>
              ws.addRow({
                name: su.name,
                contact: su.contactPerson ?? "",
                mobile: su.mobile ?? "",
                email: su.email ?? "",
                gstin: su.gstin ?? "",
                balance: (su.ledger[0]?.balanceAfter ?? su.openingBalance) / 100,
                active: su.active ? "yes" : "no"
              })
            );
          }
        );
        await ws.commit();
      }
    }

    if (want("sales") && perms.includes("sales:view")) {
      const ws = workbook.addWorksheet("Sales");
      styleHeader(ws, [
        { header: "Invoice", key: "invoice" },
        { header: "Date", key: "date" },
        { header: "Customer", key: "customer" },
        { header: "Total", key: "total" },
        { header: "Paid", key: "paid" },
        { header: "Due", key: "due" },
        { header: "Status", key: "status" }
      ]);
      await exportPages(
        (skip, take) =>
          prisma.sale.findMany({
            where: { businessId },
            skip,
            take,
            include: { invoice: true, customer: true }
          }),
        (page) => {
          page.forEach((sa) =>
            ws.addRow({
              invoice: sa.invoice?.number ?? "",
              date: sa.createdAt.toISOString().slice(0, 10),
              customer: sa.customer?.name ?? "Walk-in",
              total: sa.totalPaise / 100,
              paid: sa.amountPaidPaise / 100,
              due: sa.amountDuePaise / 100,
              status: sa.status
            })
          );
        }
      );
      await ws.commit();
    }

    if (want("purchases") && perms.includes("purchases:view")) {
      const ws = workbook.addWorksheet("Purchases");
      styleHeader(ws, [
        { header: "Date", key: "date" },
        { header: "Supplier", key: "supplier" },
        { header: "Total", key: "total" },
        { header: "Paid", key: "paid" },
        { header: "Due", key: "due" },
        { header: "Status", key: "status" }
      ]);
      await exportPages(
        (skip, take) =>
          prisma.purchase.findMany({
            where: { businessId },
            skip,
            take,
            include: { supplier: true }
          }),
        (page) => {
          page.forEach((p) =>
            ws.addRow({
              date: p.createdAt.toISOString().slice(0, 10),
              supplier: p.supplier.name,
              total: p.totalPaise / 100,
              paid: p.amountPaidPaise / 100,
              due: p.amountDuePaise / 100,
              status: p.status
            })
          );
        }
      );
      await ws.commit();
    }

    if (want("inventory") && perms.includes("inventory:view")) {
      const ws = workbook.addWorksheet("Inventory balances");
      styleHeader(ws, [
        { header: "Product", key: "product" },
        { header: "SKU", key: "sku" },
        { header: "Location", key: "location" },
        { header: "Quantity", key: "quantity" }
      ]);
      await exportPages(
        (skip, take) =>
          prisma.inventoryBalance.findMany({
            where: { product: { businessId } },
            skip,
            take,
            include: { product: { select: { name: true, sku: true } }, location: { select: { name: true } } }
          }),
        (page) => {
          page.forEach((b) =>
            ws.addRow({
              product: b.product.name,
              sku: b.product.sku,
              location: b.location.name,
              quantity: b.quantity / 10000
            })
          );
        }
      );
      await ws.commit();

      const ws2 = workbook.addWorksheet("Stock movements");
      styleHeader(ws2, [
        { header: "Date", key: "date" },
        { header: "Product", key: "product" },
        { header: "SKU", key: "sku" },
        { header: "Type", key: "type" },
        { header: "Quantity delta", key: "delta" },
        { header: "Balance before", key: "before" },
        { header: "Balance after", key: "after" },
        { header: "Reference", key: "reference" }
      ]);
      await exportMovementPages(businessId, (page) => {
        page.forEach((m) =>
          ws2.addRow({
            date: (m.createdAt as Date).toISOString().slice(0, 10),
            product: (m.product as { name: string }).name,
            sku: (m.product as { name: string; sku: string }).sku,
            type: m.type,
            delta: (m.quantityDelta as number) / 10000,
            before: (m.balanceBefore as number) / 10000,
            after: (m.balanceAfter as number) / 10000,
            reference: (m.referenceNumber as string | null) ?? ""
          })
        );
      });
      await ws2.commit();
    }

    await workbook.commit();
    res.end();
  } catch (err) {
    next(err);
  }
});
