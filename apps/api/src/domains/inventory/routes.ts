import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../lib/prisma.js";
import { requireAuth, requireFeature, requirePermission , requireBusinessId } from "../../middleware/auth.js";
import { stockStatus } from "./service.js";
import { adjustStock, cancelTransfer, dispatchTransfer, receiveTransfer, recordOpeningStock } from "./service.js";

export const inventoryRouter: Router = Router();
inventoryRouter.use(requireAuth);
inventoryRouter.use(requireFeature("inventory"));

const idParam = z.object({ id: z.string().min(1) });

// ---------------------------------------------------------------------------
// Stock overview (balances with product info)
// ---------------------------------------------------------------------------

const stockQuery = z.object({
  locationId: z.string().optional(),
  status: z.enum(["healthy", "low", "out_of_stock", "all"]).default("all"),
  search: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20)
});

inventoryRouter.get("/stock", requirePermission("inventory:view"), async (req, res, next) => {
  try {
    const q = stockQuery.parse(req.query);
    const businessId = requireBusinessId(req.auth)!;

    const products = await prisma.product.findMany({
      where: {
        businessId,
        ...(q.search
          ? {
              OR: [
                { name: { contains: q.search, mode: "insensitive" } },
                { sku: { contains: q.search, mode: "insensitive" } }
              ]
            }
          : {})
      },
      select: {
        id: true,
        name: true,
        sku: true,
        minimumStock: true,
        sellingPrice: true,
        purchasePrice: true,
        active: true,
        unit: { select: { name: true } },
        balances: {
          where: q.locationId ? { locationId: q.locationId } : undefined,
          include: { location: true }
        }
      },
      orderBy: { name: "asc" }
    });

    const rows = products.map((p) => {
      const quantity = p.balances.reduce((s, b) => s + b.quantity, 0);
      return {
        productId: p.id,
        name: p.name,
        sku: p.sku,
        unit: p.unit?.name ?? "",
        quantity,
        minimumStock: p.minimumStock,
        sellingPrice: p.sellingPrice,
        purchasePrice: p.purchasePrice,
        stockValue: Math.round((quantity * p.purchasePrice) / 10000),
        status: stockStatus(quantity, p.minimumStock),
        active: p.active,
        locations: p.balances.map((b) => ({ locationId: b.locationId, name: b.location.name, quantity: b.quantity }))
      };
    });

    const filtered =
      q.status === "all" ? rows : rows.filter((r) => r.status === q.status);
    const total = filtered.length;
    const pageItems = filtered.slice((q.page - 1) * q.pageSize, q.page * q.pageSize);

    res.json({
      data: pageItems,
      pagination: { page: q.page, pageSize: q.pageSize, total, pages: Math.ceil(total / q.pageSize) },
      summary: {
        totalProducts: rows.length,
        lowStock: rows.filter((r) => r.status === "low").length,
        outOfStock: rows.filter((r) => r.status === "out_of_stock").length,
        totalValue: rows.reduce((s, r) => s + r.stockValue, 0)
      }
    });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// Stock movements ledger
// ---------------------------------------------------------------------------

const movementQuery = z.object({
  productId: z.string().optional(),
  locationId: z.string().optional(),
  type: z.string().optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(50)
});

inventoryRouter.get("/movements", requirePermission("inventory:movements:view"), async (req, res, next) => {
  try {
    const q = movementQuery.parse(req.query);
    const where: Record<string, unknown> = {};
    if (q.productId) where.productId = q.productId;
    if (q.locationId) where.locationId = q.locationId;
    if (q.type) where.type = q.type;
    if (q.from || q.to) {
      where.createdAt = {};
      if (q.from) (where.createdAt as Record<string, Date>).gte = q.from;
      if (q.to) (where.createdAt as Record<string, Date>).lte = q.to;
    }

    const [total, items] = await Promise.all([
      prisma.inventoryMovement.count({ where }),
      prisma.inventoryMovement.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
        include: { product: { select: { name: true, sku: true } }, location: { select: { name: true } } }
      })
    ]);

    res.json({
      data: items,
      pagination: { page: q.page, pageSize: q.pageSize, total, pages: Math.ceil(total / q.pageSize) }
    });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// Stock operations
// ---------------------------------------------------------------------------

inventoryRouter.post("/adjustments", requirePermission("inventory:adjust"), async (req, res, next) => {
  try {
    const input = z
      .object({
        productId: z.string().min(1),
        locationId: z.string().min(1),
        type: z.enum(["adjustment", "damage", "expiry"]).default("adjustment"),
        direction: z.enum(["in", "out"]),
        quantity: z.coerce.number().min(1),
        reason: z.string().trim().min(1).max(500)
      })
      .parse(req.body);
    const result = await adjustStock({
      businessId: requireBusinessId(req.auth)!,
      productId: input.productId,
      locationId: input.locationId,
      type: input.type,
      direction: input.direction,
      quantity: Math.round(input.quantity * 10000),
      reason: input.reason,
      userId: req.auth!.userId
    });
    res.status(201).json({ data: result });
  } catch (err) {
    next(err);
  }
});

inventoryRouter.post("/opening-stock", requirePermission("inventory:receive"), async (req, res, next) => {
  try {
    const input = z
      .object({
        productId: z.string().min(1),
        locationId: z.string().min(1),
        quantity: z.coerce.number().min(1),
        unitCost: z.coerce.number().int().min(0).optional(),
        reason: z.string().trim().max(500).optional()
      })
      .parse(req.body);
    const result = await recordOpeningStock({
      businessId: requireBusinessId(req.auth)!,
      productId: input.productId,
      locationId: input.locationId,
      quantity: Math.round(input.quantity * 10000),
      unitCost: input.unitCost,
      reason: input.reason,
      userId: req.auth!.userId
    });
    res.status(201).json({ data: result });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// Stock transfers
// ---------------------------------------------------------------------------

inventoryRouter.post("/transfers", requirePermission("inventory:transfer"), async (req, res, next) => {
  try {
    const input = z
      .object({
        fromLocationId: z.string().min(1),
        toLocationId: z.string().min(1),
        lines: z
          .array(z.object({ productId: z.string().min(1), quantity: z.coerce.number().min(1) }))
          .min(1),
        note: z.string().trim().max(500).optional().or(z.literal(""))
      })
      .parse(req.body);
    const result = await dispatchTransfer({
      businessId: requireBusinessId(req.auth)!,
      fromLocationId: input.fromLocationId,
      toLocationId: input.toLocationId,
      lines: input.lines.map((l) => ({ productId: l.productId, quantity: Math.round(l.quantity * 10000) })),
      note: input.note,
      userId: req.auth!.userId
    });
    res.status(201).json({ data: result });
  } catch (err) {
    next(err);
  }
});

inventoryRouter.get("/transfers", requirePermission("inventory:view"), async (req, res, next) => {
  try {
    const items = await prisma.stockTransfer.findMany({
      where: { businessId: requireBusinessId(req.auth) },
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        fromLocation: { select: { name: true } },
        toLocation: { select: { name: true } },
        lines: { include: { product: { select: { name: true, sku: true } } } }
      }
    });
    res.json({ data: items });
  } catch (err) {
    next(err);
  }
});

inventoryRouter.post("/transfers/:id/receive", requirePermission("inventory:transfer"), async (req, res, next) => {
  try {
    const { id } = idParam.parse(req.params);
    const result = await receiveTransfer(id, requireBusinessId(req.auth)!, req.auth!.userId);
    res.json({ data: result });
  } catch (err) {
    next(err);
  }
});

inventoryRouter.post("/transfers/:id/cancel", requirePermission("inventory:transfer"), async (req, res, next) => {
  try {
    const { id } = idParam.parse(req.params);
    const input = z.object({ reason: z.string().trim().min(1).max(500) }).parse(req.body);
    const result = await cancelTransfer(id, requireBusinessId(req.auth)!, input.reason, req.auth!.userId);
    res.json({ data: result });
  } catch (err) {
    next(err);
  }
});