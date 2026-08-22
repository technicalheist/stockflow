import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../lib/prisma.js";
import { requireAuth, requireFeature, requirePermission , requireBusinessId } from "../../middleware/auth.js";
import { addPaymentToPurchase, cancelPurchase, completePurchase } from "./service.js";

export const purchasesRouter: Router = Router();
purchasesRouter.use(requireAuth);
purchasesRouter.use(requireFeature("purchases"));

const idParam = z.object({ id: z.string().min(1) });

const purchaseInputSchema = z.object({
  supplierId: z.string().min(1),
  locationId: z.string().min(1),
  lines: z
    .array(
      z.object({
        productId: z.string().min(1),
        quantity: z.coerce.number().min(1),
        purchasePrice: z.coerce.number().int().min(0).optional(),
        discountPaise: z.coerce.number().int().min(0).optional()
      })
    )
    .min(1),
  discountPaise: z.coerce.number().int().min(0).optional().default(0),
  additionalChargesPaise: z.coerce.number().int().min(0).optional().default(0),
  notes: z.string().trim().max(1000).optional().or(z.literal("")),
  payments: z
    .array(
      z.object({
        method: z.enum(["cash", "card", "upi", "credit", "bank_transfer"]),
        amountPaise: z.coerce.number().int().min(0),
        reference: z.string().trim().max(100).optional().or(z.literal(""))
      })
    )
    .optional(),
  idempotencyKey: z.string().trim().min(1).max(100).optional()
});

purchasesRouter.post("/", requirePermission("purchases:create"), async (req, res, next) => {
  try {
    const input = purchaseInputSchema.parse(req.body);
    const purchase = await completePurchase({
      businessId: requireBusinessId(req.auth)!,
      locationId: input.locationId,
      supplierId: input.supplierId,
      lines: input.lines.map((l) => ({
        productId: l.productId,
        quantity: Math.round(l.quantity * 10000),
        purchasePrice: l.purchasePrice,
        discountPaise: l.discountPaise ?? 0
      })),
      discountPaise: input.discountPaise,
      additionalChargesPaise: input.additionalChargesPaise,
      notes: input.notes,
      payments: input.payments?.filter((p) => p.amountPaise > 0),
      idempotencyKey: input.idempotencyKey,
      userId: req.auth!.userId
    });
    res.status(201).json({ data: purchase });
  } catch (err) {
    next(err);
  }
});

const purchaseQuery = z.object({
  search: z.string().optional(),
  status: z.string().optional(),
  supplierId: z.string().optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20)
});

purchasesRouter.get("/", requirePermission("purchases:view"), async (req, res, next) => {
  try {
    const q = purchaseQuery.parse(req.query);
    const where: Record<string, unknown> = { businessId: requireBusinessId(req.auth) };
    if (q.status) where.status = q.status;
    if (q.supplierId) where.supplierId = q.supplierId;
    if (q.from || q.to) {
      where.createdAt = {};
      if (q.from) (where.createdAt as Record<string, Date>).gte = q.from;
      if (q.to) (where.createdAt as Record<string, Date>).lte = q.to;
    }
    if (q.search) {
      where.supplier = { name: { contains: q.search, mode: "insensitive" } };
    }

    const [total, items] = await Promise.all([
      prisma.purchase.count({ where }),
      prisma.purchase.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
        include: { supplier: true, location: { select: { name: true } } }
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

purchasesRouter.get("/:id", requirePermission("purchases:view"), async (req, res, next) => {
  try {
    const { id } = idParam.parse(req.params);
    const purchase = await prisma.purchase.findFirst({
      where: { id, businessId: requireBusinessId(req.auth) },
      include: {
        supplier: true,
        location: true,
        lines: { include: { product: { include: { taxRate: true, unit: true } } } },
        payments: true,
        returns: { include: { lines: true } }
      }
    });
    if (!purchase) {
      res.status(404).json({ error: { code: "NOT_FOUND", message: "Purchase not found" } });
      return;
    }
    res.json({ data: purchase });
  } catch (err) {
    next(err);
  }
});

purchasesRouter.post("/:id/cancel", requirePermission("purchases:cancel"), async (req, res, next) => {
  try {
    const { id } = idParam.parse(req.params);
    const input = z.object({ reason: z.string().trim().min(1).max(500) }).parse(req.body);
    const result = await cancelPurchase(id, requireBusinessId(req.auth)!, input.reason, req.auth!.userId);
    res.json({ data: result });
  } catch (err) {
    next(err);
  }
});

purchasesRouter.post("/:id/payments", requirePermission("payments:create"), async (req, res, next) => {
  try {
    const { id } = idParam.parse(req.params);
    const input = z
      .object({
        method: z.enum(["cash", "card", "upi", "credit", "bank_transfer"]),
        amountPaise: z.coerce.number().int().min(1),
        reference: z.string().trim().max(100).optional().or(z.literal(""))
      })
      .parse(req.body);
    const purchase = await addPaymentToPurchase(id, requireBusinessId(req.auth)!, input, req.auth!.userId);
    res.status(201).json({ data: purchase });
  } catch (err) {
    next(err);
  }
});