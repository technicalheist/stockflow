import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../lib/prisma.js";
import { requireAuth, requireFeature, requirePermission , requireBusinessId } from "../../middleware/auth.js";
import { createPurchaseReturn, createSalesReturn } from "./service.js";

export const returnsRouter: Router = Router();
returnsRouter.use(requireAuth);
returnsRouter.use(requireFeature("returns"));

const idParam = z.object({ id: z.string().min(1) });

// ---------------------------------------------------------------------------
// Sales returns
// ---------------------------------------------------------------------------

returnsRouter.get("/sales", requirePermission("sales:view"), async (req, res, next) => {
  try {
    const items = await prisma.salesReturn.findMany({
      where: { businessId: requireBusinessId(req.auth) },
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        sale: { include: { invoice: true } },
        customer: { select: { name: true } },
        lines: { include: { product: { select: { name: true, sku: true } } } }
      }
    });
    res.json({ data: items });
  } catch (err) {
    next(err);
  }
});

returnsRouter.post("/sales", requirePermission("sales:returns"), async (req, res, next) => {
  try {
    const input = z
      .object({
        invoiceId: z.string().min(1),
        lines: z
          .array(z.object({ saleLineId: z.string().min(1), quantity: z.coerce.number().min(1) }))
          .min(1),
        refundMethod: z.enum(["cash", "card", "upi", "credit", "bank_transfer"]).default("credit"),
        reason: z.string().trim().max(500).optional().or(z.literal(""))
      })
      .parse(req.body);
    const result = await createSalesReturn({
      businessId: requireBusinessId(req.auth)!,
      invoiceId: input.invoiceId,
      lines: input.lines.map((l) => ({
        saleLineId: l.saleLineId,
        quantity: Math.round(l.quantity * 10000)
      })),
      refundMethod: input.refundMethod,
      reason: input.reason,
      userId: req.auth!.userId
    });
    res.status(201).json({ data: result });
  } catch (err) {
    next(err);
  }
});

returnsRouter.get("/sales/:id", requirePermission("sales:view"), async (req, res, next) => {
  try {
    const { id } = idParam.parse(req.params);
    const item = await prisma.salesReturn.findFirst({
      where: { id, businessId: requireBusinessId(req.auth) },
      include: { sale: { include: { invoice: true } }, lines: { include: { product: true } } }
    });
    if (!item) {
      res.status(404).json({ error: { code: "NOT_FOUND", message: "Sales return not found" } });
      return;
    }
    res.json({ data: item });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// Purchase returns
// ---------------------------------------------------------------------------

returnsRouter.get("/purchases", requirePermission("purchases:view"), async (req, res, next) => {
  try {
    const items = await prisma.purchaseReturn.findMany({
      where: { businessId: requireBusinessId(req.auth) },
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        purchase: true,
        supplier: { select: { name: true } },
        lines: { include: { product: { select: { name: true, sku: true } } } }
      }
    });
    res.json({ data: items });
  } catch (err) {
    next(err);
  }
});

returnsRouter.post("/purchases", requirePermission("purchases:returns"), async (req, res, next) => {
  try {
    const input = z
      .object({
        purchaseId: z.string().min(1),
        lines: z
          .array(z.object({ purchaseLineId: z.string().min(1), quantity: z.coerce.number().min(1) }))
          .min(1),
        creditMethod: z.enum(["cash", "card", "upi", "credit", "bank_transfer"]).default("credit"),
        reason: z.string().trim().max(500).optional().or(z.literal(""))
      })
      .parse(req.body);
    const result = await createPurchaseReturn({
      businessId: requireBusinessId(req.auth)!,
      purchaseId: input.purchaseId,
      lines: input.lines.map((l) => ({
        purchaseLineId: l.purchaseLineId,
        quantity: Math.round(l.quantity * 10000)
      })),
      creditMethod: input.creditMethod,
      reason: input.reason,
      userId: req.auth!.userId
    });
    res.status(201).json({ data: result });
  } catch (err) {
    next(err);
  }
});