import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../lib/prisma.js";
import { requireAuth, requirePermission , requireBusinessId } from "../../middleware/auth.js";
import { writeAudit } from "../../lib/audit.js";
import { NotFoundError, ValidationError } from "../../lib/errors.js";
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