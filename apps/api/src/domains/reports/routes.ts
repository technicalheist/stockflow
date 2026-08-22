import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../lib/prisma.js";
import { requireAuth, requireFeature, requirePermission , requireBusinessId } from "../../middleware/auth.js";
import { stockStatus } from "../inventory/service.js";

export const reportsRouter: Router = Router();
reportsRouter.use(requireAuth, requireFeature("reports"), requirePermission("reports:view"));

const rangeQuery = z.object({
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  productId: z.string().optional(),
  categoryId: z.string().optional(),
  customerId: z.string().optional(),
  supplierId: z.string().optional(),
  locationId: z.string().optional()
});

function dateFilter(from?: Date, to?: Date): Record<string, unknown> {
  const f: Record<string, Date> = {};
  if (from) f.gte = from;
  if (to) f.lte = to;
  return f;
}

const COMPLETED = { in: ["completed", "partially_returned", "returned"] };

// ---------------------------------------------------------------------------
// Sales reports
// ---------------------------------------------------------------------------

reportsRouter.get("/sales/summary", async (req, res, next) => {
  try {
    const q = rangeQuery.parse(req.query);
    const where: Record<string, unknown> = {
      businessId: requireBusinessId(req.auth),
      status: COMPLETED
    };
    if (q.from || q.to) where.createdAt = dateFilter(q.from, q.to);
    if (q.customerId) where.customerId = q.customerId;
    if (q.locationId) where.locationId = q.locationId;

    const agg = await prisma.sale.aggregate({
      where,
      _sum: { totalPaise: true, taxPaise: true, amountPaidPaise: true, amountDuePaise: true },
      _count: true
    });
    const byMethod = await prisma.payment.groupBy({
      by: ["method"],
      where: { ...(q.from || q.to ? { receivedAt: dateFilter(q.from, q.to) } : {}), ...(q.customerId ? { customerId: q.customerId } : {}) },
      _sum: { amountPaise: true }
    });

    res.json({
      data: {
        totalSales: agg._sum.totalPaise ?? 0,
        taxCollected: agg._sum.taxPaise ?? 0,
        amountPaid: agg._sum.amountPaidPaise ?? 0,
        amountDue: agg._sum.amountDuePaise ?? 0,
        invoiceCount: agg._count,
        byPaymentMethod: byMethod
      }
    });
  } catch (err) {
    next(err);
  }
});

reportsRouter.get("/sales/daily", async (req, res, next) => {
  try {
    const q = rangeQuery.parse(req.query);
    const where: Record<string, unknown> = { businessId: requireBusinessId(req.auth), status: COMPLETED };
    if (q.from || q.to) where.createdAt = dateFilter(q.from, q.to);
    if (q.locationId) where.locationId = q.locationId;

    const sales = await prisma.sale.findMany({
      where,
      select: { createdAt: true, totalPaise: true }
    });
    const byDay = new Map<string, { totalPaise: number; count: number }>();
    for (const s of sales) {
      const key = s.createdAt.toISOString().slice(0, 10);
      const cur = byDay.get(key) ?? { totalPaise: 0, count: 0 };
      cur.totalPaise += s.totalPaise;
      cur.count += 1;
      byDay.set(key, cur);
    }
    res.json({
      data: [...byDay.entries()]
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([date, v]) => ({ date, totalPaise: v.totalPaise, count: v.count }))
    });
  } catch (err) {
    next(err);
  }
});

reportsRouter.get("/sales/monthly", async (req, res, next) => {
  try {
    const q = rangeQuery.parse(req.query);
    const where: Record<string, unknown> = { businessId: requireBusinessId(req.auth), status: COMPLETED };
    if (q.from || q.to) where.createdAt = dateFilter(q.from, q.to);

    const sales = await prisma.sale.findMany({
      where,
      select: { createdAt: true, totalPaise: true }
    });
    const byMonth = new Map<string, { totalPaise: number; count: number }>();
    for (const s of sales) {
      const key = s.createdAt.toISOString().slice(0, 7);
      const cur = byMonth.get(key) ?? { totalPaise: 0, count: 0 };
      cur.totalPaise += s.totalPaise;
      cur.count += 1;
      byMonth.set(key, cur);
    }
    res.json({
      data: [...byMonth.entries()]
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([month, v]) => ({ month, totalPaise: v.totalPaise, count: v.count }))
    });
  } catch (err) {
    next(err);
  }
});

reportsRouter.get("/sales/products", async (req, res, next) => {
  try {
    const q = rangeQuery.parse(req.query);
    const where: Record<string, unknown> = {};
    if (q.from || q.to) where.sale = { createdAt: dateFilter(q.from, q.to) };
    if (q.productId) where.productId = q.productId;

    const lines = await prisma.saleLine.findMany({
      where: {
        ...where,
        sale: {
          businessId: requireBusinessId(req.auth),
          status: COMPLETED,
          ...(q.locationId ? { locationId: q.locationId } : {})
        }
      },
      include: { product: { select: { name: true, sku: true } } }
    });

    const byProduct = new Map<string, { name: string; sku: string; quantity: number; amountPaise: number }>();
    for (const l of lines) {
      const cur = byProduct.get(l.productId) ?? {
        name: l.product.name,
        sku: l.product.sku,
        quantity: 0,
        amountPaise: 0
      };
      cur.quantity += l.quantity;
      cur.amountPaise += l.lineTotalPaise;
      byProduct.set(l.productId, cur);
    }
    res.json({
      data: [...byProduct.values()].sort((a, b) => b.amountPaise - a.amountPaise)
    });
  } catch (err) {
    next(err);
  }
});

reportsRouter.get("/sales/customers", async (req, res, next) => {
  try {
    const q = rangeQuery.parse(req.query);
    const where: Record<string, unknown> = { businessId: requireBusinessId(req.auth), status: COMPLETED };
    if (q.from || q.to) where.createdAt = dateFilter(q.from, q.to);

    const sales = await prisma.sale.findMany({
      where,
      include: { customer: { select: { name: true } } }
    });
    const byCustomer = new Map<string, { name: string; totalPaise: number; count: number }>();
    for (const s of sales) {
      const key = s.customerId ?? "walk_in";
      const cur = byCustomer.get(key) ?? {
        name: s.customer?.name ?? "Walk-in",
        totalPaise: 0,
        count: 0
      };
      cur.totalPaise += s.totalPaise;
      cur.count += 1;
      byCustomer.set(key, cur);
    }
    res.json({ data: [...byCustomer.values()].sort((a, b) => b.totalPaise - a.totalPaise) });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// Purchase reports
// ---------------------------------------------------------------------------

reportsRouter.get("/purchases/summary", async (req, res, next) => {
  try {
    const q = rangeQuery.parse(req.query);
    const where: Record<string, unknown> = { businessId: requireBusinessId(req.auth), status: COMPLETED };
    if (q.from || q.to) where.createdAt = dateFilter(q.from, q.to);
    if (q.supplierId) where.supplierId = q.supplierId;

    const agg = await prisma.purchase.aggregate({
      where,
      _sum: { totalPaise: true, taxPaise: true, amountPaidPaise: true, amountDuePaise: true },
      _count: true
    });
    res.json({
      data: {
        totalPurchases: agg._sum.totalPaise ?? 0,
        taxPaid: agg._sum.taxPaise ?? 0,
        amountPaid: agg._sum.amountPaidPaise ?? 0,
        amountDue: agg._sum.amountDuePaise ?? 0,
        purchaseCount: agg._count
      }
    });
  } catch (err) {
    next(err);
  }
});

reportsRouter.get("/purchases/monthly", async (req, res, next) => {
  try {
    const q = rangeQuery.parse(req.query);
    const where: Record<string, unknown> = { businessId: requireBusinessId(req.auth), status: COMPLETED };
    if (q.from || q.to) where.createdAt = dateFilter(q.from, q.to);

    const purchases = await prisma.purchase.findMany({
      where,
      select: { createdAt: true, totalPaise: true }
    });
    const byMonth = new Map<string, { totalPaise: number; count: number }>();
    for (const s of purchases) {
      const key = s.createdAt.toISOString().slice(0, 7);
      const cur = byMonth.get(key) ?? { totalPaise: 0, count: 0 };
      cur.totalPaise += s.totalPaise;
      cur.count += 1;
      byMonth.set(key, cur);
    }
    res.json({
      data: [...byMonth.entries()]
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([month, v]) => ({ month, totalPaise: v.totalPaise, count: v.count }))
    });
  } catch (err) {
    next(err);
  }
});

reportsRouter.get("/purchases/suppliers", async (req, res, next) => {
  try {
    const q = rangeQuery.parse(req.query);
    const where: Record<string, unknown> = { businessId: requireBusinessId(req.auth), status: COMPLETED };
    if (q.from || q.to) where.createdAt = dateFilter(q.from, q.to);

    const purchases = await prisma.purchase.findMany({
      where,
      include: { supplier: { select: { name: true } } }
    });
    const bySupplier = new Map<string, { name: string; totalPaise: number; count: number }>();
    for (const p of purchases) {
      const cur = bySupplier.get(p.supplierId) ?? { name: p.supplier.name, totalPaise: 0, count: 0 };
      cur.totalPaise += p.totalPaise;
      cur.count += 1;
      bySupplier.set(p.supplierId, cur);
    }
    res.json({ data: [...bySupplier.values()].sort((a, b) => b.totalPaise - a.totalPaise) });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// Inventory reports
// ---------------------------------------------------------------------------

reportsRouter.get("/inventory/stock", async (req, res, next) => {
  try {
    const q = rangeQuery.parse(req.query);
    const where: Record<string, unknown> = {
      businessId: requireBusinessId(req.auth),
      ...(q.categoryId ? { categoryId: q.categoryId } : {}),
      ...(q.productId ? { id: q.productId } : {})
    };

    const products = await prisma.product.findMany({
      where,
      include: {
        category: { select: { name: true } },
        unit: { select: { name: true } },
        balances: q.locationId ? { where: { locationId: q.locationId } } : true
      }
    });

    const rows = products.map((p) => {
      const quantity = p.balances.reduce((s, b) => s + b.quantity, 0);
      return {
        productId: p.id,
        name: p.name,
        sku: p.sku,
        category: p.category?.name ?? "",
        unit: p.unit?.name ?? "",
        quantity,
        minimumStock: p.minimumStock,
        sellingPrice: p.sellingPrice,
        purchasePrice: p.purchasePrice,
        stockValue: Math.round((quantity * p.purchasePrice) / 10000),
        status: stockStatus(quantity, p.minimumStock)
      };
    });

    const fastMoving = rows.filter((r) => r.quantity > 0).sort((a, b) => b.quantity - a.quantity).slice(0, 10);
    const deadStock = rows.filter((r) => r.quantity === 0);

    res.json({
      data: rows,
      summary: {
        totalValue: rows.reduce((s, r) => s + r.stockValue, 0),
        lowStock: rows.filter((r) => r.status === "low").length,
        outOfStock: rows.filter((r) => r.status === "out_of_stock").length,
        deadStockCount: deadStock.length
      },
      fastMoving,
      deadStock: deadStock.slice(0, 10)
    });
  } catch (err) {
    next(err);
  }
});

reportsRouter.get("/inventory/movements", async (req, res, next) => {
  try {
    const q = rangeQuery.parse(req.query);
    const where: Record<string, unknown> = {};
    if (q.from || q.to) where.createdAt = dateFilter(q.from, q.to);
    if (q.productId) where.productId = q.productId;
    if (q.locationId) where.locationId = q.locationId;

    const movements = await prisma.inventoryMovement.findMany({
      where: {
        ...where,
        product: { businessId: requireBusinessId(req.auth) }
      },
      orderBy: { createdAt: "desc" },
      take: 500,
      include: { product: { select: { name: true, sku: true } }, location: { select: { name: true } } }
    });

    const byType = new Map<string, { count: number; netDelta: number }>();
    for (const m of movements) {
      const cur = byType.get(m.type) ?? { count: 0, netDelta: 0 };
      cur.count += 1;
      cur.netDelta += m.quantityDelta;
      byType.set(m.type, cur);
    }

    res.json({ data: movements, summary: [...byType.entries()].map(([type, v]) => ({ type, ...v })) });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// Business reports
// ---------------------------------------------------------------------------

reportsRouter.get("/business/profit", async (req, res, next) => {
  try {
    const q = rangeQuery.parse(req.query);
    const salesWhere: Record<string, unknown> = { businessId: requireBusinessId(req.auth), status: COMPLETED };
    const purchasesWhere: Record<string, unknown> = { businessId: requireBusinessId(req.auth), status: COMPLETED };
    if (q.from || q.to) {
      salesWhere.createdAt = dateFilter(q.from, q.to);
      purchasesWhere.createdAt = dateFilter(q.from, q.to);
    }

    const [salesAgg, purchasesAgg, salesLines] = await Promise.all([
      prisma.sale.aggregate({ where: salesWhere, _sum: { totalPaise: true, taxPaise: true } }),
      prisma.purchase.aggregate({ where: purchasesWhere, _sum: { totalPaise: true, taxPaise: true } }),
      prisma.saleLine.findMany({
        where: { sale: salesWhere },
        include: { product: { select: { purchasePrice: true } } }
      })
    ]);

    const costOfGoods = salesLines.reduce(
      (s, l) => s + Math.round((l.quantity * l.product.purchasePrice) / 10000),
      0
    );
    const revenue = (salesAgg._sum.totalPaise ?? 0) - (salesAgg._sum.taxPaise ?? 0);

    res.json({
      data: {
        revenue,
        costOfGoods,
        grossProfit: revenue - costOfGoods,
        grossMargin: revenue > 0 ? Math.round(((revenue - costOfGoods) / revenue) * 10000) / 100 : 0,
        salesIncludingTax: salesAgg._sum.totalPaise ?? 0,
        purchasesIncludingTax: purchasesAgg._sum.totalPaise ?? 0,
        taxCollected: salesAgg._sum.taxPaise ?? 0,
        taxPaid: purchasesAgg._sum.taxPaise ?? 0
      }
    });
  } catch (err) {
    next(err);
  }
});

reportsRouter.get("/business/tax", async (req, res, next) => {
  try {
    const q = rangeQuery.parse(req.query);
    const where: Record<string, unknown> = { businessId: requireBusinessId(req.auth), status: COMPLETED };
    if (q.from || q.to) where.createdAt = dateFilter(q.from, q.to);

    const [sales, purchases, salesReturns, purchaseReturns] = await Promise.all([
      prisma.sale.findMany({ where, select: { taxPaise: true, totalPaise: true } }),
      prisma.purchase.findMany({ where, select: { taxPaise: true, totalPaise: true } }),
      prisma.salesReturn.findMany({
        where: { ...(q.from || q.to ? { createdAt: dateFilter(q.from, q.to) } : {}) },
        select: { refundAmountPaise: true }
      }),
      prisma.purchaseReturn.findMany({
        where: { ...(q.from || q.to ? { createdAt: dateFilter(q.from, q.to) } : {}) },
        select: { creditAmountPaise: true }
      })
    ]);

    const outTax = sales.reduce((s, x) => s + x.taxPaise, 0);
    const inTax = purchases.reduce((s, x) => s + x.taxPaise, 0);
    const returnRefundTax = salesReturns.reduce((s, x) => s + Math.round(x.refundAmountPaise * 0.18), 0);
    const returnCreditTax = purchaseReturns.reduce((s, x) => s + Math.round(x.creditAmountPaise * 0.18), 0);

    res.json({
      data: {
        outputTaxPaise: outTax,
        inputTaxPaise: inTax,
        netPayablePaise: Math.max(0, outTax - returnRefundTax - inTax + returnCreditTax),
        taxableSalesPaise: sales.reduce((s, x) => s + x.totalPaise, 0),
        taxablePurchasesPaise: purchases.reduce((s, x) => s + x.totalPaise, 0)
      }
    });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// Dues reports
// ---------------------------------------------------------------------------

reportsRouter.get("/dues/customers", async (req, res, next) => {
  try {
    const customers = await prisma.customer.findMany({
      where: { businessId: requireBusinessId(req.auth) },
      include: { ledger: { orderBy: { createdAt: "desc" }, take: 1 } }
    });
    const rows = customers
      .map((c) => ({ id: c.id, name: c.name, mobile: c.mobile, balance: c.ledger[0]?.balanceAfter ?? 0 }))
      .filter((c) => c.balance > 0)
      .sort((a, b) => b.balance - a.balance);
    res.json({ data: rows, totalDue: rows.reduce((s, r) => s + r.balance, 0) });
  } catch (err) {
    next(err);
  }
});

reportsRouter.get("/dues/suppliers", async (req, res, next) => {
  try {
    const suppliers = await prisma.supplier.findMany({
      where: { businessId: requireBusinessId(req.auth) },
      include: { ledger: { orderBy: { createdAt: "desc" }, take: 1 } }
    });
    const rows = suppliers
      .map((s) => ({ id: s.id, name: s.name, mobile: s.mobile, balance: s.ledger[0]?.balanceAfter ?? 0 }))
      .filter((s) => s.balance > 0)
      .sort((a, b) => b.balance - a.balance);
    res.json({ data: rows, totalDue: rows.reduce((s, r) => s + r.balance, 0) });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// Returns reports
// ---------------------------------------------------------------------------

reportsRouter.get("/returns/summary", async (req, res, next) => {
  try {
    const q = rangeQuery.parse(req.query);
    const where: Record<string, unknown> = {};
    if (q.from || q.to) where.createdAt = dateFilter(q.from, q.to);

    const [salesReturns, purchaseReturns] = await Promise.all([
      prisma.salesReturn.findMany({
        where: { ...where, businessId: requireBusinessId(req.auth) },
        select: { refundAmountPaise: true }
      }),
      prisma.purchaseReturn.findMany({
        where: { ...where, businessId: requireBusinessId(req.auth) },
        select: { creditAmountPaise: true }
      })
    ]);
    res.json({
      data: {
        salesReturnValuePaise: salesReturns.reduce((s, r) => s + r.refundAmountPaise, 0),
        salesReturnCount: salesReturns.length,
        purchaseReturnValuePaise: purchaseReturns.reduce((s, r) => s + r.creditAmountPaise, 0),
        purchaseReturnCount: purchaseReturns.length
      }
    });
  } catch (err) {
    next(err);
  }
});

// CSV export for any report endpoint result
reportsRouter.post("/export", requirePermission("reports:export"), async (req, res, next) => {
  try {
    const input = z
      .object({
        report: z.string().min(1),
        filters: z.record(z.string(), z.unknown()).optional().default({})
      })
      .parse(req.body);
    res.setHeader("Content-Type", "application/json");
    res.json({ data: { report: input.report, note: "Export URL: use the specific report endpoint with CSV accept header" } });
  } catch (err) {
    next(err);
  }
});