import { Router } from "express";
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
// Data export (permission: data:export; sections filtered by the caller's
// view permissions so lower roles cannot export admin-level data)
// ---------------------------------------------------------------------------

businessRouter.get("/export", requirePermission("data:export"), async (req, res, next) => {
  try {
    const scope = typeof req.query.scope === "string" && req.query.scope.length > 0 ? req.query.scope : "all";
    const businessId = requireBusinessId(req.auth);
    const perms = req.auth!.permissions;
    const bundle: Record<string, unknown> = {
      exportedAt: new Date().toISOString(),
      businessId,
      scope
    };

    const want = (key: string) => scope === "all" || scope === key;

    if (want("catalog") && perms.includes("products:view")) {
      const [products, categories, brands, units, taxRates] = await Promise.all([
        prisma.product.findMany({ where: { businessId }, include: { balances: true } }),
        prisma.category.findMany({ where: { businessId } }),
        prisma.brand.findMany({ where: { businessId } }),
        prisma.unit.findMany({ where: { businessId } }),
        prisma.taxRate.findMany({ where: { businessId } })
      ]);
      bundle.catalog = { products, categories, brands, units, taxRates };
    }

    if (want("contacts")) {
      if (perms.includes("customers:view")) {
        const customers = await prisma.customer.findMany({
          where: { businessId },
          include: { ledger: { orderBy: { createdAt: "desc" }, take: 1000 } }
        });
        bundle.customers = customers;
      }
      if (perms.includes("suppliers:view")) {
        const suppliers = await prisma.supplier.findMany({
          where: { businessId },
          include: { ledger: { orderBy: { createdAt: "desc" }, take: 1000 } }
        });
        bundle.suppliers = suppliers;
      }
    }

    if (want("sales") && perms.includes("sales:view")) {
      const sales = await prisma.sale.findMany({
        where: { businessId },
        include: { invoice: true, payments: true, lines: true }
      });
      bundle.sales = sales;
    }

    if (want("purchases") && perms.includes("purchases:view")) {
      const purchases = await prisma.purchase.findMany({
        where: { businessId },
        include: { payments: true, lines: true }
      });
      bundle.purchases = purchases;
    }

    if (want("inventory") && perms.includes("inventory:view")) {
      const [balances, movements] = await Promise.all([
        prisma.inventoryBalance.findMany({
          where: { product: { businessId } }
        }),
        prisma.inventoryMovement.findMany({
          where: { product: { businessId } },
          orderBy: { createdAt: "asc" }
        })
      ]);
      bundle.inventory = { balances, movements };
    }

    res.setHeader("Content-Type", "application/json");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="stockflow-export-${new Date().toISOString().slice(0, 10)}.json"`
    );
    res.json({ data: bundle });
  } catch (err) {
    next(err);
  }
});
