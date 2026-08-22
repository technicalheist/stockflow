import { Router } from "express";
import { prisma } from "../../lib/prisma.js";
import { requireAuth, requirePermission } from "../../middleware/auth.js";
import { stockStatus } from "../inventory/service.js";

export const dashboardRouter: Router = Router();
dashboardRouter.use(requireAuth, requirePermission("dashboard:view"));

const COMPLETED = { in: ["completed", "partially_returned", "returned"] };

dashboardRouter.get("/", async (req, res, next) => {
  try {
    const businessId = req.auth!.businessId!;
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const startOfMonth = new Date(startOfDay.getFullYear(), startOfDay.getMonth(), 1);

    const [
      todaySales,
      todayPurchases,
      todayInvoices,
      productCount,
      products,
      customerDue,
      supplierDue,
      customerCount,
      supplierCount,
      recentSales,
      recentInvoices,
      topProducts
    ] = await Promise.all([
      prisma.sale.aggregate({
        where: { businessId, status: COMPLETED, createdAt: { gte: startOfDay } },
        _sum: { totalPaise: true },
        _count: true
      }),
      prisma.purchase.aggregate({
        where: { businessId, status: COMPLETED, createdAt: { gte: startOfDay } },
        _sum: { totalPaise: true },
        _count: true
      }),
      prisma.invoice.count({ where: { businessId, issuedAt: { gte: startOfDay } } }),
      prisma.product.count({ where: { businessId, active: true } }),
      prisma.product.findMany({
        where: { businessId, active: true },
        include: { balances: true, unit: { select: { name: true } } },
        take: 1000
      }),
      prisma.customer.findMany({
        where: { businessId },
        include: { ledger: { orderBy: { createdAt: "desc" }, take: 1 } },
        take: 500
      }),
      prisma.supplier.findMany({
        where: { businessId },
        include: { ledger: { orderBy: { createdAt: "desc" }, take: 1 } },
        take: 500
      }),
      prisma.customer.count({ where: { businessId } }),
      prisma.supplier.count({ where: { businessId } }),
      prisma.sale.findMany({
        where: { businessId, status: COMPLETED },
        orderBy: { createdAt: "desc" },
        take: 8,
        include: { invoice: true, customer: true }
      }),
      prisma.invoice.findMany({
        where: { businessId },
        orderBy: { issuedAt: "desc" },
        take: 8,
        include: { sale: { include: { customer: true } } }
      }),
      prisma.saleLine.groupBy({
        by: ["productId"],
        where: { sale: { businessId, status: COMPLETED } },
        _sum: { quantity: true, lineTotalPaise: true },
        orderBy: { _sum: { quantity: "desc" } },
        take: 5
      })
    ]);

    const withStock = products.map((p) => {
      const quantity = p.balances.reduce((s, b) => s + b.quantity, 0);
      return { ...p, quantity };
    });

    const low = withStock.filter(
      (p) => p.quantity > 0 && p.minimumStock > 0 && p.quantity <= p.minimumStock
    );
    const out = withStock.filter((p) => p.quantity <= 0);

    // Recent sales trend (last 7 days)
    const trendStart = new Date(startOfDay);
    trendStart.setDate(trendStart.getDate() - 6);
    const salesTrend = await prisma.sale.findMany({
      where: { businessId, status: COMPLETED, createdAt: { gte: trendStart } },
      select: { createdAt: true, totalPaise: true }
    });
    const purchaseTrend = await prisma.purchase.findMany({
      where: { businessId, status: COMPLETED, createdAt: { gte: trendStart } },
      select: { createdAt: true, totalPaise: true }
    });

    const trend = [];
    for (let i = 0; i < 7; i++) {
      const day = new Date(trendStart);
      day.setDate(day.getDate() + i);
      const key = day.toISOString().slice(0, 10);
      trend.push({
        date: key,
        salesPaise: salesTrend
          .filter((s) => s.createdAt.toISOString().slice(0, 10) === key)
          .reduce((s, x) => s + x.totalPaise, 0),
        purchasesPaise: purchaseTrend
          .filter((s) => s.createdAt.toISOString().slice(0, 10) === key)
          .reduce((s, x) => s + x.totalPaise, 0)
      });
    }

    // Top products detail
    const topProductIds = topProducts.map((t) => t.productId);
    const topProductInfo = topProductIds.length
      ? await prisma.product.findMany({
          where: { id: { in: topProductIds } },
          select: { id: true, name: true, sku: true }
        })
      : [];
    const topInfoMap = new Map(topProductInfo.map((p) => [p.id, p]));

    const customerBalance = customerDue.reduce((s, c) => s + (c.ledger[0]?.balanceAfter ?? 0), 0);
    const supplierBalance = supplierDue.reduce((s, c) => s + (c.ledger[0]?.balanceAfter ?? 0), 0);

    res.json({
      data: {
        stats: {
          todaySales: todaySales._sum.totalPaise ?? 0,
          todaySalesCount: todaySales._count,
          todayPurchases: todayPurchases._sum.totalPaise ?? 0,
          todayInvoices,
          totalProducts: productCount,
          totalInventoryValue: withStock.reduce(
            (s, p) => s + Math.round((p.quantity * p.purchasePrice) / 10000),
            0
          ),
          lowStockProducts: low.length,
          outOfStockProducts: out.length,
          pendingCustomerPayments: Math.max(0, customerBalance),
          pendingSupplierPayments: Math.max(0, supplierBalance),
          totalCustomers: customerCount,
          totalSuppliers: supplierCount
        },
        trend,
        topProducts: topProducts.map((t) => ({
          productId: t.productId,
          name: topInfoMap.get(t.productId)?.name ?? t.productId,
          sku: topInfoMap.get(t.productId)?.sku ?? "",
          quantity: t._sum.quantity ?? 0,
          amountPaise: t._sum.lineTotalPaise ?? 0
        })),
        lowStock: low.slice(0, 10).map((p) => ({
          id: p.id,
          name: p.name,
          sku: p.sku,
          quantity: p.quantity,
          minimumStock: p.minimumStock,
          unit: p.unit?.name ?? ""
        })),
        stockStatusCounts: {
          healthy: withStock.filter((p) => stockStatus(p.quantity, p.minimumStock) === "healthy").length,
          low: low.length,
          outOfStock: out.length
        },
        recentSales,
        recentInvoices
      }
    });
  } catch (err) {
    next(err);
  }
});