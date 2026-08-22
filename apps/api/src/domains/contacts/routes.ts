import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../lib/prisma.js";
import { requireAuth, requireFeature, requirePermission , requireBusinessId } from "../../middleware/auth.js";
import { writeAudit } from "../../lib/audit.js";
import { appendCustomerLedger, appendSupplierLedger } from "../../lib/ledger.js";
import { NotFoundError } from "../../lib/errors.js";

export const contactsRouter: Router = Router();
contactsRouter.use(requireAuth);
contactsRouter.use("/customers", requireFeature("customers"));
contactsRouter.use("/suppliers", requireFeature("suppliers"));

const idParam = z.object({ id: z.string().min(1) });

const customerSchema = z.object({
  name: z.string().trim().min(1).max(200),
  mobile: z.string().trim().max(20).optional().or(z.literal("")),
  email: z.string().trim().email().optional().or(z.literal("")),
  address: z.string().trim().max(500).optional().or(z.literal("")),
  gstin: z.string().trim().max(20).optional().or(z.literal("")),
  type: z.enum(["retail", "wholesale", "distributor", "walk_in"]).default("retail"),
  creditLimit: z.coerce.number().int().min(0).default(0),
  openingBalance: z.coerce.number().int().default(0),
  active: z.boolean().default(true)
});

const supplierSchema = z.object({
  name: z.string().trim().min(1).max(200),
  contactPerson: z.string().trim().max(200).optional().or(z.literal("")),
  mobile: z.string().trim().max(20).optional().or(z.literal("")),
  email: z.string().trim().email().optional().or(z.literal("")),
  address: z.string().trim().max(500).optional().or(z.literal("")),
  gstin: z.string().trim().max(20).optional().or(z.literal("")),
  openingBalance: z.coerce.number().int().default(0),
  active: z.boolean().default(true)
});

const contactQuery = z.object({
  search: z.string().optional(),
  status: z.enum(["active", "inactive", "all"]).default("all"),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20)
});

function buildSearchWhere(search: string | undefined, fields: string[]) {
  if (!search) return {};
  return {
    OR: fields.map((f) => ({ [f]: { contains: search, mode: "insensitive" as const } }))
  };
}

// ---------------------------------------------------------------------------
// Customers
// ---------------------------------------------------------------------------

contactsRouter.get("/customers", requirePermission("customers:view"), async (req, res, next) => {
  try {
    const q = contactQuery.parse(req.query);
    const where: Record<string, unknown> = {
      businessId: requireBusinessId(req.auth),
      ...buildSearchWhere(q.search, ["name", "mobile", "email"])
    };
    if (q.status !== "all") where.active = q.status === "active";

    const [total, items] = await Promise.all([
      prisma.customer.count({ where }),
      prisma.customer.findMany({
        where,
        orderBy: { name: "asc" },
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
        include: {
          ledger: { orderBy: { createdAt: "desc" }, take: 1, select: { balanceAfter: true } }
        }
      })
    ]);

    res.json({
      data: items.map((c) => ({ ...c, balance: c.ledger[0]?.balanceAfter ?? 0 })),
      pagination: { page: q.page, pageSize: q.pageSize, total, pages: Math.ceil(total / q.pageSize) }
    });
  } catch (err) {
    next(err);
  }
});

contactsRouter.post("/customers", requirePermission("customers:create"), async (req, res, next) => {
  try {
    const input = customerSchema.parse(req.body);
    const businessId = requireBusinessId(req.auth)!;
    const customer = await prisma.$transaction(async (tx) => {
      const created = await tx.customer.create({
        data: {
          businessId,
          name: input.name,
          mobile: input.mobile || null,
          email: input.email || null,
          address: input.address || null,
          gstin: input.gstin || null,
          type: input.type,
          creditLimit: input.creditLimit,
          openingBalance: input.openingBalance,
          active: input.active
        }
      });
      if (input.openingBalance !== 0) {
        await appendCustomerLedger(tx, created.id, {
          type: "opening_balance",
          amountPaise: input.openingBalance,
          note: "Opening balance"
        });
      }
      return created;
    });
    await writeAudit({
      businessId,
      userId: req.auth!.userId,
      action: "create",
      entityType: "customer",
      entityId: customer.id,
      entityLabel: customer.name,
      after: { openingBalance: customer.openingBalance }
    });
    res.status(201).json({ data: customer });
  } catch (err) {
    next(err);
  }
});

contactsRouter.get("/customers/:id", requirePermission("customers:view"), async (req, res, next) => {
  try {
    const { id } = idParam.parse(req.params);
    const customer = await prisma.customer.findFirst({
      where: { id, businessId: requireBusinessId(req.auth) }
    });
    if (!customer) throw new NotFoundError("Customer not found");

    const [ledger, sales, returns, payments, salesAgg] = await Promise.all([
      prisma.customerLedgerEntry.findMany({
        where: { customerId: id },
        orderBy: { createdAt: "desc" },
        take: 100
      }),
      prisma.sale.findMany({
        where: { customerId: id, status: { in: ["completed", "partially_returned", "returned"] } },
        orderBy: { createdAt: "desc" },
        take: 50,
        include: { invoice: true }
      }),
      prisma.salesReturn.findMany({ where: { customerId: id }, orderBy: { createdAt: "desc" }, take: 50 }),
      prisma.payment.findMany({ where: { customerId: id }, orderBy: { receivedAt: "desc" }, take: 50 }),
      prisma.sale.aggregate({
        where: { customerId: id, status: { in: ["completed", "partially_returned", "returned"] } },
        _sum: { totalPaise: true },
        _count: true
      })
    ]);

    const paidAgg = await prisma.payment.aggregate({
      where: { customerId: id },
      _sum: { amountPaise: true }
    });

    res.json({
      data: {
        ...customer,
        balance: ledger[0]?.balanceAfter ?? customer.openingBalance,
        totalPurchases: salesAgg._sum.totalPaise ?? 0,
        totalInvoices: salesAgg._count,
        amountPaid: paidAgg._sum.amountPaise ?? 0,
        amountDue: (salesAgg._sum.totalPaise ?? 0) - (paidAgg._sum.amountPaise ?? 0),
        ledger,
        sales,
        returns,
        payments
      }
    });
  } catch (err) {
    next(err);
  }
});

contactsRouter.patch("/customers/:id", requirePermission("customers:update"), async (req, res, next) => {
  try {
    const { id } = idParam.parse(req.params);
    const input = customerSchema.partial().parse(req.body);
    const customer = await prisma.customer.findFirst({
      where: { id, businessId: requireBusinessId(req.auth) }
    });
    if (!customer) throw new NotFoundError("Customer not found");
    const updated = await prisma.customer.update({
      where: { id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.mobile !== undefined ? { mobile: input.mobile || null } : {}),
        ...(input.email !== undefined ? { email: input.email || null } : {}),
        ...(input.address !== undefined ? { address: input.address || null } : {}),
        ...(input.gstin !== undefined ? { gstin: input.gstin || null } : {}),
        ...(input.type !== undefined ? { type: input.type } : {}),
        ...(input.creditLimit !== undefined ? { creditLimit: input.creditLimit } : {}),
        ...(input.active !== undefined ? { active: input.active } : {})
      }
    });
    await writeAudit({
      businessId: requireBusinessId(req.auth),
      userId: req.auth!.userId,
      action: "update",
      entityType: "customer",
      entityId: id,
      entityLabel: customer.name,
      before: { active: customer.active },
      after: { active: updated.active }
    });
    res.json({ data: updated });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// Suppliers
// ---------------------------------------------------------------------------

contactsRouter.get("/suppliers", requirePermission("suppliers:view"), async (req, res, next) => {
  try {
    const q = contactQuery.parse(req.query);
    const where: Record<string, unknown> = {
      businessId: requireBusinessId(req.auth),
      ...buildSearchWhere(q.search, ["name", "mobile", "email", "contactPerson"])
    };
    if (q.status !== "all") where.active = q.status === "active";

    const [total, items] = await Promise.all([
      prisma.supplier.count({ where }),
      prisma.supplier.findMany({
        where,
        orderBy: { name: "asc" },
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
        include: {
          ledger: { orderBy: { createdAt: "desc" }, take: 1, select: { balanceAfter: true } }
        }
      })
    ]);

    res.json({
      data: items.map((s) => ({ ...s, balance: s.ledger[0]?.balanceAfter ?? 0 })),
      pagination: { page: q.page, pageSize: q.pageSize, total, pages: Math.ceil(total / q.pageSize) }
    });
  } catch (err) {
    next(err);
  }
});

contactsRouter.post("/suppliers", requirePermission("suppliers:create"), async (req, res, next) => {
  try {
    const input = supplierSchema.parse(req.body);
    const businessId = requireBusinessId(req.auth)!;
    const supplier = await prisma.$transaction(async (tx) => {
      const created = await tx.supplier.create({
        data: {
          businessId,
          name: input.name,
          contactPerson: input.contactPerson || null,
          mobile: input.mobile || null,
          email: input.email || null,
          address: input.address || null,
          gstin: input.gstin || null,
          openingBalance: input.openingBalance,
          active: input.active
        }
      });
      if (input.openingBalance !== 0) {
        await appendSupplierLedger(tx, created.id, {
          type: "opening_balance",
          amountPaise: input.openingBalance,
          note: "Opening balance"
        });
      }
      return created;
    });
    await writeAudit({
      businessId,
      userId: req.auth!.userId,
      action: "create",
      entityType: "supplier",
      entityId: supplier.id,
      entityLabel: supplier.name
    });
    res.status(201).json({ data: supplier });
  } catch (err) {
    next(err);
  }
});

contactsRouter.get("/suppliers/:id", requirePermission("suppliers:view"), async (req, res, next) => {
  try {
    const { id } = idParam.parse(req.params);
    const supplier = await prisma.supplier.findFirst({
      where: { id, businessId: requireBusinessId(req.auth) }
    });
    if (!supplier) throw new NotFoundError("Supplier not found");

    const [ledger, purchases, returns, payments, agg] = await Promise.all([
      prisma.supplierLedgerEntry.findMany({
        where: { supplierId: id },
        orderBy: { createdAt: "desc" },
        take: 100
      }),
      prisma.purchase.findMany({
        where: { supplierId: id, status: { in: ["completed", "partially_returned", "returned"] } },
        orderBy: { createdAt: "desc" },
        take: 50
      }),
      prisma.purchaseReturn.findMany({ where: { supplierId: id }, orderBy: { createdAt: "desc" }, take: 50 }),
      prisma.purchasePayment.findMany({ where: { supplierId: id }, orderBy: { paidAt: "desc" }, take: 50 }),
      prisma.purchase.aggregate({
        where: { supplierId: id, status: { in: ["completed", "partially_returned", "returned"] } },
        _sum: { totalPaise: true },
        _count: true
      })
    ]);
    const paidAgg = await prisma.purchasePayment.aggregate({
      where: { supplierId: id },
      _sum: { amountPaise: true }
    });

    res.json({
      data: {
        ...supplier,
        balance: ledger[0]?.balanceAfter ?? supplier.openingBalance,
        totalPurchases: agg._sum.totalPaise ?? 0,
        purchaseInvoices: agg._count,
        amountPaid: paidAgg._sum.amountPaise ?? 0,
        amountPayable: (agg._sum.totalPaise ?? 0) - (paidAgg._sum.amountPaise ?? 0),
        ledger,
        purchases,
        returns,
        payments
      }
    });
  } catch (err) {
    next(err);
  }
});

contactsRouter.patch("/suppliers/:id", requirePermission("suppliers:update"), async (req, res, next) => {
  try {
    const { id } = idParam.parse(req.params);
    const input = supplierSchema.partial().parse(req.body);
    const supplier = await prisma.supplier.findFirst({
      where: { id, businessId: requireBusinessId(req.auth) }
    });
    if (!supplier) throw new NotFoundError("Supplier not found");
    const updated = await prisma.supplier.update({
      where: { id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.contactPerson !== undefined ? { contactPerson: input.contactPerson || null } : {}),
        ...(input.mobile !== undefined ? { mobile: input.mobile || null } : {}),
        ...(input.email !== undefined ? { email: input.email || null } : {}),
        ...(input.address !== undefined ? { address: input.address || null } : {}),
        ...(input.gstin !== undefined ? { gstin: input.gstin || null } : {}),
        ...(input.active !== undefined ? { active: input.active } : {})
      }
    });
    await writeAudit({
      businessId: requireBusinessId(req.auth),
      userId: req.auth!.userId,
      action: "update",
      entityType: "supplier",
      entityId: id,
      entityLabel: supplier.name
    });
    res.json({ data: updated });
  } catch (err) {
    next(err);
  }
});