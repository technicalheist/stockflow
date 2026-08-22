import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../lib/prisma.js";
import { requireAuth, requireFeature, requirePermission , requireBusinessId } from "../../middleware/auth.js";
import { addPaymentToSale, cancelSale, completeSale, createDraftSale } from "./service.js";

export const salesRouter: Router = Router();
salesRouter.use(requireAuth);
salesRouter.use(requireFeature("sales"));

const idParam = z.object({ id: z.string().min(1) });

const saleInputSchema = z.object({
  customerId: z.string().min(1).nullable().optional(),
  locationId: z.string().min(1),
  lines: z
    .array(
      z.object({
        productId: z.string().min(1),
        quantity: z.coerce.number().min(1),
        sellingPrice: z.coerce.number().int().min(0).optional(),
        discountPaise: z.coerce.number().int().min(0).optional()
      })
    )
    .min(1),
  discountPaise: z.coerce.number().int().min(0).optional().default(0),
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

// Complete a sale in one atomic operation
salesRouter.post("/", requirePermission("sales:create"), async (req, res, next) => {
  try {
    const input = saleInputSchema.parse(req.body);
    const sale = await completeSale({
      businessId: requireBusinessId(req.auth)!,
      locationId: input.locationId,
      customerId: input.customerId ?? null,
      lines: input.lines.map((l) => ({
        productId: l.productId,
        quantity: Math.round(l.quantity * 10000),
        sellingPrice: l.sellingPrice,
        discountPaise: l.discountPaise ?? 0
      })),
      discountPaise: input.discountPaise,
      notes: input.notes,
      payments: input.payments?.filter((p) => p.amountPaise > 0),
      idempotencyKey: input.idempotencyKey,
      userId: req.auth!.userId
    });
    res.status(201).json({ data: sale });
  } catch (err) {
    next(err);
  }
});

salesRouter.post("/drafts", requirePermission("sales:create"), async (req, res, next) => {
  try {
    const input = saleInputSchema.parse(req.body);
    const draft = await createDraftSale({
      businessId: requireBusinessId(req.auth)!,
      locationId: input.locationId,
      customerId: input.customerId ?? null,
      lines: [],
      userId: req.auth!.userId
    });
    res.status(201).json({ data: draft });
  } catch (err) {
    next(err);
  }
});

const saleQuery = z.object({
  search: z.string().optional(),
  status: z.string().optional(),
  customerId: z.string().optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20)
});

salesRouter.get("/", requirePermission("sales:view"), async (req, res, next) => {
  try {
    const q = saleQuery.parse(req.query);
    const where: Record<string, unknown> = { businessId: requireBusinessId(req.auth) };
    if (q.status) where.status = q.status;
    if (q.customerId) where.customerId = q.customerId;
    if (q.from || q.to) {
      where.createdAt = {};
      if (q.from) (where.createdAt as Record<string, Date>).gte = q.from;
      if (q.to) (where.createdAt as Record<string, Date>).lte = q.to;
    }
    if (q.search) {
      where.OR = [
        { invoice: { number: { contains: q.search, mode: "insensitive" } } },
        { customer: { name: { contains: q.search, mode: "insensitive" } } }
      ];
    }

    const [total, items] = await Promise.all([
      prisma.sale.count({ where }),
      prisma.sale.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
        include: { invoice: true, customer: true, location: { select: { name: true } } }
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

salesRouter.get("/:id", requirePermission("sales:view"), async (req, res, next) => {
  try {
    const { id } = idParam.parse(req.params);
    const sale = await prisma.sale.findFirst({
      where: { id, businessId: requireBusinessId(req.auth) },
      include: {
        invoice: true,
        customer: true,
        location: true,
        lines: { include: { product: { include: { taxRate: true, unit: true } } } },
        payments: true,
        returns: { include: { lines: true } }
      }
    });
    if (!sale) {
      res.status(404).json({ error: { code: "NOT_FOUND", message: "Sale not found" } });
      return;
    }
    res.json({ data: sale });
  } catch (err) {
    next(err);
  }
});

salesRouter.post("/:id/cancel", requirePermission("sales:cancel"), async (req, res, next) => {
  try {
    const { id } = idParam.parse(req.params);
    const input = z.object({ reason: z.string().trim().min(1).max(500) }).parse(req.body);
    const result = await cancelSale(id, requireBusinessId(req.auth)!, input.reason, req.auth!.userId);
    res.json({ data: result });
  } catch (err) {
    next(err);
  }
});

salesRouter.post("/:id/payments", requirePermission("payments:create"), async (req, res, next) => {
  try {
    const { id } = idParam.parse(req.params);
    const input = z
      .object({
        method: z.enum(["cash", "card", "upi", "credit", "bank_transfer"]),
        amountPaise: z.coerce.number().int().min(1),
        reference: z.string().trim().max(100).optional().or(z.literal(""))
      })
      .parse(req.body);
    const sale = await addPaymentToSale(id, requireBusinessId(req.auth)!, input, req.auth!.userId);
    res.status(201).json({ data: sale });
  } catch (err) {
    next(err);
  }
});