import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../lib/prisma.js";
import { requireAuth, requireFeature, requirePermission , requireBusinessId } from "../../middleware/auth.js";
import { writeAudit } from "../../lib/audit.js";
import { ConflictError, NotFoundError, ValidationError } from "../../lib/errors.js";
import { stockStatus } from "../inventory/service.js";
import { generateStockAlerts } from "../notifications/service.js";
import { getBalance } from "../../lib/inventory.js";

export const catalogRouter: Router = Router();
catalogRouter.use(requireAuth);
catalogRouter.use("/categories", requireFeature("master_data"));
catalogRouter.use("/brands", requireFeature("master_data"));
catalogRouter.use("/units", requireFeature("master_data"));
catalogRouter.use("/tax-rates", requireFeature("master_data"));
catalogRouter.use("/products", requireFeature("products"));

const idParam = z.object({ id: z.string().min(1) });

// ---------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------

catalogRouter.get(
  "/categories",
  requirePermission("products:view"),
  async (req, res, next) => {
    try {
      const items = await prisma.category.findMany({
        where: { businessId: requireBusinessId(req.auth) },
        orderBy: { name: "asc" },
        include: { _count: { select: { products: true } } }
      });
      res.json({ data: items });
    } catch (err) {
      next(err);
    }
  }
);

catalogRouter.post(
  "/categories",
  requirePermission("products:create"),
  async (req, res, next) => {
    try {
      const input = z
        .object({ name: z.string().trim().min(1).max(200), parentId: z.string().nullable().optional() })
        .parse(req.body);
      const existing = await prisma.category.findFirst({
        where: { businessId: requireBusinessId(req.auth), name: input.name }
      });
      if (existing) throw new ConflictError("Category name already exists");
      const item = await prisma.category.create({
        data: { businessId: requireBusinessId(req.auth)!, name: input.name, parentId: input.parentId ?? null }
      });
      await writeAudit({
        businessId: requireBusinessId(req.auth),
        userId: req.auth!.userId,
        action: "create",
        entityType: "category",
        entityId: item.id,
        entityLabel: item.name
      });
      res.status(201).json({ data: item });
    } catch (err) {
      next(err);
    }
  }
);

catalogRouter.patch(
  "/categories/:id",
  requirePermission("products:update"),
  async (req, res, next) => {
    try {
      const { id } = idParam.parse(req.params);
      const input = z.object({ name: z.string().trim().min(1).max(200).optional() }).parse(req.body);
      const item = await prisma.category.findFirst({ where: { id, businessId: requireBusinessId(req.auth) } });
      if (!item) throw new NotFoundError("Category not found");
      const updated = await prisma.category.update({
        where: { id },
        data: { name: input.name ?? item.name }
      });
      await writeAudit({
        businessId: requireBusinessId(req.auth),
        userId: req.auth!.userId,
        action: "update",
        entityType: "category",
        entityId: id,
        entityLabel: item.name,
        before: { name: item.name },
        after: { name: updated.name }
      });
      res.json({ data: updated });
    } catch (err) {
      next(err);
    }
  }
);

catalogRouter.delete(
  "/categories/:id",
  requirePermission("products:delete"),
  async (req, res, next) => {
    try {
      const { id } = idParam.parse(req.params);
      const item = await prisma.category.findFirst({ where: { id, businessId: requireBusinessId(req.auth) } });
      if (!item) throw new NotFoundError("Category not found");
      const inUse = await prisma.product.count({ where: { categoryId: id } });
      if (inUse > 0) throw new ConflictError(`Cannot delete: ${inUse} product(s) are in this category`);
      await prisma.category.delete({ where: { id } });
      await writeAudit({
        businessId: requireBusinessId(req.auth),
        userId: req.auth!.userId,
        action: "delete",
        entityType: "category",
        entityId: id,
        entityLabel: item.name
      });
      res.json({ data: { deleted: true } });
    } catch (err) {
      next(err);
    }
  }
);

// ---------------------------------------------------------------------------
// Brands
// ---------------------------------------------------------------------------

catalogRouter.get("/brands", requirePermission("products:view"), async (req, res, next) => {
  try {
    const items = await prisma.brand.findMany({
      where: { businessId: requireBusinessId(req.auth) },
      orderBy: { name: "asc" },
      include: { _count: { select: { products: true } } }
    });
    res.json({ data: items });
  } catch (err) {
    next(err);
  }
});

catalogRouter.post("/brands", requirePermission("products:create"), async (req, res, next) => {
  try {
    const input = z.object({ name: z.string().trim().min(1).max(200) }).parse(req.body);
    const existing = await prisma.brand.findFirst({
      where: { businessId: requireBusinessId(req.auth), name: input.name }
    });
    if (existing) throw new ConflictError("Brand already exists");
    const item = await prisma.brand.create({ data: { businessId: requireBusinessId(req.auth)!, name: input.name } });
    res.status(201).json({ data: item });
  } catch (err) {
    next(err);
  }
});

catalogRouter.patch("/brands/:id", requirePermission("products:update"), async (req, res, next) => {
  try {
    const { id } = idParam.parse(req.params);
    const input = z.object({ name: z.string().trim().min(1).max(200) }).parse(req.body);
    const item = await prisma.brand.findFirst({ where: { id, businessId: requireBusinessId(req.auth) } });
    if (!item) throw new NotFoundError("Brand not found");
    const updated = await prisma.brand.update({ where: { id }, data: { name: input.name } });
    res.json({ data: updated });
  } catch (err) {
    next(err);
  }
});

catalogRouter.delete("/brands/:id", requirePermission("products:delete"), async (req, res, next) => {
  try {
    const { id } = idParam.parse(req.params);
    const item = await prisma.brand.findFirst({ where: { id, businessId: requireBusinessId(req.auth) } });
    if (!item) throw new NotFoundError("Brand not found");
    const inUse = await prisma.product.count({ where: { brandId: id } });
    if (inUse > 0) throw new ConflictError(`Cannot delete: ${inUse} product(s) reference this brand`);
    await prisma.brand.delete({ where: { id } });
    res.json({ data: { deleted: true } });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// Units
// ---------------------------------------------------------------------------

catalogRouter.get("/units", requirePermission("products:view"), async (req, res, next) => {
  try {
    const items = await prisma.unit.findMany({
      where: { businessId: requireBusinessId(req.auth) },
      orderBy: { name: "asc" }
    });
    res.json({ data: items });
  } catch (err) {
    next(err);
  }
});

catalogRouter.post("/units", requirePermission("products:create"), async (req, res, next) => {
  try {
    const input = z
      .object({ name: z.string().trim().min(1).max(50), shortName: z.string().trim().min(1).max(10) })
      .parse(req.body);
    const item = await prisma.unit.create({
      data: { businessId: requireBusinessId(req.auth)!, name: input.name, shortName: input.shortName }
    });
    res.status(201).json({ data: item });
  } catch (err) {
    next(err);
  }
});

catalogRouter.patch("/units/:id", requirePermission("products:update"), async (req, res, next) => {
  try {
    const { id } = idParam.parse(req.params);
    const input = z
      .object({
        name: z.string().trim().min(1).max(50).optional(),
        shortName: z.string().trim().min(1).max(10).optional()
      })
      .parse(req.body);
    const item = await prisma.unit.findFirst({ where: { id, businessId: requireBusinessId(req.auth) } });
    if (!item) throw new NotFoundError("Unit not found");
    const updated = await prisma.unit.update({
      where: { id },
      data: { name: input.name ?? item.name, shortName: input.shortName ?? item.shortName }
    });
    res.json({ data: updated });
  } catch (err) {
    next(err);
  }
});

catalogRouter.delete("/units/:id", requirePermission("products:delete"), async (req, res, next) => {
  try {
    const { id } = idParam.parse(req.params);
    const item = await prisma.unit.findFirst({ where: { id, businessId: requireBusinessId(req.auth) } });
    if (!item) throw new NotFoundError("Unit not found");
    const inUse = await prisma.product.count({ where: { unitId: id } });
    if (inUse > 0) throw new ConflictError(`Cannot delete: ${inUse} product(s) use this unit`);
    await prisma.unit.delete({ where: { id } });
    res.json({ data: { deleted: true } });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// Tax rates
// ---------------------------------------------------------------------------

catalogRouter.get("/tax-rates", requirePermission("products:view"), async (req, res, next) => {
  try {
    const items = await prisma.taxRate.findMany({
      where: { businessId: requireBusinessId(req.auth) },
      orderBy: { rate: "asc" }
    });
    res.json({ data: items });
  } catch (err) {
    next(err);
  }
});

catalogRouter.post("/tax-rates", requirePermission("tax:manage"), async (req, res, next) => {
  try {
    const input = z
      .object({
        name: z.string().trim().min(1).max(100),
        rate: z.coerce.number().min(0).max(100),
        type: z.enum(["cgst_sgst", "igst", "none"]).default("cgst_sgst"),
        isDefault: z.boolean().default(false)
      })
      .parse(req.body);
    if (input.isDefault) {
      await prisma.taxRate.updateMany({
        where: { businessId: requireBusinessId(req.auth) },
        data: { isDefault: false }
      });
    }
    const item = await prisma.taxRate.create({
      data: {
        businessId: requireBusinessId(req.auth)!,
        name: input.name,
        rate: input.rate,
        type: input.type,
        isDefault: input.isDefault
      }
    });
    res.status(201).json({ data: item });
  } catch (err) {
    next(err);
  }
});

catalogRouter.patch("/tax-rates/:id", requirePermission("tax:manage"), async (req, res, next) => {
  try {
    const { id } = idParam.parse(req.params);
    const input = z
      .object({
        name: z.string().trim().min(1).max(100).optional(),
        rate: z.coerce.number().min(0).max(100).optional(),
        type: z.enum(["cgst_sgst", "igst", "none"]).optional(),
        isDefault: z.boolean().optional(),
        active: z.boolean().optional()
      })
      .parse(req.body);
    const businessId = requireBusinessId(req.auth);
    const item = await prisma.taxRate.findFirst({ where: { id, businessId } });
    if (!item) throw new NotFoundError("Tax rate not found");
    if (input.isDefault === true) {
      await prisma.taxRate.updateMany({ where: { businessId }, data: { isDefault: false } });
    }
    const updated = await prisma.taxRate.update({
      where: { id },
      data: {
        name: input.name ?? item.name,
        rate: input.rate ?? item.rate,
        type: input.type ?? item.type,
        isDefault: input.isDefault ?? item.isDefault,
        active: input.active ?? item.active
      }
    });
    res.json({ data: updated });
  } catch (err) {
    next(err);
  }
});

catalogRouter.delete("/tax-rates/:id", requirePermission("tax:manage"), async (req, res, next) => {
  try {
    const { id } = idParam.parse(req.params);
    const businessId = requireBusinessId(req.auth);
    const item = await prisma.taxRate.findFirst({ where: { id, businessId } });
    if (!item) throw new NotFoundError("Tax rate not found");
    const inUse = await prisma.product.count({ where: { taxRateId: id } });
    if (inUse > 0) throw new ConflictError(`Cannot delete: ${inUse} product(s) use this tax rate`);
    await prisma.taxRate.delete({ where: { id } });
    if (item.isDefault) {
      const fallback = await prisma.taxRate.findFirst({ where: { businessId } });
      if (fallback) {
        await prisma.taxRate.update({ where: { id: fallback.id }, data: { isDefault: true } });
      }
    }
    res.json({ data: { deleted: true } });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// Products
// ---------------------------------------------------------------------------

const productQuerySchema = z.object({
  search: z.string().optional(),
  categoryId: z.string().optional(),
  brandId: z.string().optional(),
  status: z.enum(["active", "inactive", "all"]).default("all"),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  sortBy: z.string().default("name"),
  sortOrder: z.enum(["asc", "desc"]).default("asc")
});

catalogRouter.get("/products", requirePermission("products:view"), async (req, res, next) => {
  try {
    const q = productQuerySchema.parse(req.query);
    const where: Record<string, unknown> = { businessId: requireBusinessId(req.auth) };
    if (q.search) {
      where.OR = [
        { name: { contains: q.search, mode: "insensitive" } },
        { sku: { contains: q.search, mode: "insensitive" } },
        { barcode: { contains: q.search, mode: "insensitive" } },
        { productCode: { contains: q.search, mode: "insensitive" } }
      ];
    }
    if (q.categoryId) where.categoryId = q.categoryId;
    if (q.brandId) where.brandId = q.brandId;
    if (q.status !== "all") where.active = q.status === "active";

    const orderBy: Record<string, string> = { [q.sortBy]: q.sortOrder };

    const [total, items] = await Promise.all([
      prisma.product.count({ where }),
      prisma.product.findMany({
        where,
        orderBy,
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
        include: { category: true, brand: true, unit: true, taxRate: true, balances: true }
      })
    ]);

    res.json({
      data: items.map((p) => ({
        ...p,
        currentStock: p.balances.reduce((s, b) => s + b.quantity, 0),
        stockStatus: stockStatus(p.balances.reduce((s, b) => s + b.quantity, 0), p.minimumStock)
      })),
      pagination: { page: q.page, pageSize: q.pageSize, total, pages: Math.ceil(total / q.pageSize) }
    });
  } catch (err) {
    next(err);
  }
});

const productCreateSchema = z.object({
  name: z.string().trim().min(1).max(300),
  sku: z.string().trim().min(1).max(100),
  productCode: z.string().trim().max(100).optional().or(z.literal("")),
  barcode: z.string().trim().max(100).optional().or(z.literal("")),
  categoryId: z.string().nullable().optional(),
  brandId: z.string().nullable().optional(),
  unitId: z.string().min(1),
  purchasePrice: z.coerce.number().int().min(0).default(0),
  sellingPrice: z.coerce.number().int().min(0).default(0),
  mrp: z.coerce.number().int().min(0).default(0),
  taxRateId: z.string().nullable().optional(),
  hsnCode: z.string().trim().max(20).optional().or(z.literal("")),
  minimumStock: z.coerce.number().min(0).default(0),
  openingStock: z.coerce.number().min(0).default(0),
  description: z.string().trim().max(2000).optional().or(z.literal("")),
  active: z.boolean().default(true)
});

catalogRouter.post("/products", requirePermission("products:create"), async (req, res, next) => {
  try {
    const input = productCreateSchema.parse(req.body);
    const businessId = requireBusinessId(req.auth)!;
    const existing = await prisma.product.findFirst({
      where: { businessId, OR: [{ sku: input.sku }, ...(input.barcode ? [{ barcode: input.barcode }] : [])] }
    });
    if (existing) throw new ConflictError("Product with this SKU or barcode already exists");

    const defaultLocation = await prisma.location.findFirst({ where: { businessId, isDefault: true } });
    if (!defaultLocation) throw new NotFoundError("No default location configured");

    const product = await prisma.$transaction(async (tx) => {
      const created = await tx.product.create({
        data: {
          businessId,
          name: input.name,
          sku: input.sku,
          productCode: input.productCode || null,
          barcode: input.barcode || null,
          categoryId: input.categoryId ?? null,
          brandId: input.brandId ?? null,
          unitId: input.unitId,
          purchasePrice: input.purchasePrice,
          sellingPrice: input.sellingPrice,
          mrp: input.mrp,
          taxRateId: input.taxRateId ?? null,
          hsnCode: input.hsnCode || null,
          minimumStock: Math.round(input.minimumStock * 10000),
          description: input.description || null,
          active: input.active
        }
      });
      if (input.openingStock > 0) {
        const { applyMovement } = await import("../../lib/inventory.js");
        await applyMovement(tx, businessId, {
          productId: created.id,
          locationId: defaultLocation.id,
          type: "opening_stock",
          quantityDelta: Math.round(input.openingStock * 10000),
          unitCostPaise: input.purchasePrice,
          reason: "Opening stock on product creation",
          userId: req.auth!.userId
        });
      }
      return created;
    });

    await writeAudit({
      businessId,
      userId: req.auth!.userId,
      action: "create",
      entityType: "product",
      entityId: product.id,
      entityLabel: `${product.name} (${product.sku})`,
      after: { sellingPrice: product.sellingPrice, purchasePrice: product.purchasePrice }
    });
    res.status(201).json({ data: product });
  } catch (err) {
    next(err);
  }
});

catalogRouter.get("/products/:id", requirePermission("products:view"), async (req, res, next) => {
  try {
    const { id } = idParam.parse(req.params);
    const product = await prisma.product.findFirst({
      where: { id, businessId: requireBusinessId(req.auth) },
      include: { category: true, brand: true, unit: true, taxRate: true, balances: { include: { location: true } } }
    });
    if (!product) throw new NotFoundError("Product not found");
    res.json({ data: product });
  } catch (err) {
    next(err);
  }
});

catalogRouter.patch("/products/:id", requirePermission("products:update"), async (req, res, next) => {
  try {
    const { id } = idParam.parse(req.params);
    const input = productCreateSchema.partial().parse(req.body);
    const product = await prisma.product.findFirst({
      where: { id, businessId: requireBusinessId(req.auth) }
    });
    if (!product) throw new NotFoundError("Product not found");

    const priceChanged =
      (input.sellingPrice !== undefined && input.sellingPrice !== product.sellingPrice) ||
      (input.purchasePrice !== undefined && input.purchasePrice !== product.purchasePrice) ||
      (input.mrp !== undefined && input.mrp !== product.mrp);
    if (priceChanged && !req.auth!.permissions.includes("products:price")) {
      throw new ValidationError("You do not have permission to modify prices");
    }

    const updated = await prisma.product.update({
      where: { id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.sku !== undefined ? { sku: input.sku } : {}),
        ...(input.productCode !== undefined ? { productCode: input.productCode || null } : {}),
        ...(input.barcode !== undefined ? { barcode: input.barcode || null } : {}),
        ...(input.categoryId !== undefined ? { categoryId: input.categoryId } : {}),
        ...(input.brandId !== undefined ? { brandId: input.brandId } : {}),
        ...(input.unitId !== undefined ? { unitId: input.unitId } : {}),
        ...(input.purchasePrice !== undefined ? { purchasePrice: input.purchasePrice } : {}),
        ...(input.sellingPrice !== undefined ? { sellingPrice: input.sellingPrice } : {}),
        ...(input.mrp !== undefined ? { mrp: input.mrp } : {}),
        ...(input.taxRateId !== undefined ? { taxRateId: input.taxRateId } : {}),
        ...(input.hsnCode !== undefined ? { hsnCode: input.hsnCode || null } : {}),
        ...(input.minimumStock !== undefined ? { minimumStock: Math.round(input.minimumStock * 10000) } : {}),
        ...(input.description !== undefined ? { description: input.description || null } : {}),
        ...(input.active !== undefined ? { active: input.active } : {})
      }
    });

    await writeAudit({
      businessId: requireBusinessId(req.auth),
      userId: req.auth!.userId,
      action: "update",
      entityType: "product",
      entityId: id,
      entityLabel: `${product.name} (${product.sku})`,
      before: {
        sellingPrice: product.sellingPrice,
        purchasePrice: product.purchasePrice,
        active: product.active
      },
      after: {
        sellingPrice: updated.sellingPrice,
        purchasePrice: updated.purchasePrice,
        active: updated.active
      }
    });
    res.json({ data: updated });
  } catch (err) {
    next(err);
  }
});

catalogRouter.post(
  "/products/:id/deactivate",
  requirePermission("products:update"),
  async (req, res, next) => {
    try {
      const { id } = idParam.parse(req.params);
      const product = await prisma.product.findFirst({
        where: { id, businessId: requireBusinessId(req.auth) }
      });
      if (!product) throw new NotFoundError("Product not found");
      const updated = await prisma.product.update({ where: { id }, data: { active: false } });
      await writeAudit({
        businessId: requireBusinessId(req.auth),
        userId: req.auth!.userId,
        action: "deactivate",
        entityType: "product",
        entityId: id,
        entityLabel: product.name
      });
      res.json({ data: updated });
    } catch (err) {
      next(err);
    }
  }
);

catalogRouter.post("/products/:id/activate", requirePermission("products:update"), async (req, res, next) => {
  try {
    const { id } = idParam.parse(req.params);
    const product = await prisma.product.findFirst({
      where: { id, businessId: requireBusinessId(req.auth) }
    });
    if (!product) throw new NotFoundError("Product not found");
    const updated = await prisma.product.update({ where: { id }, data: { active: true } });
    await writeAudit({
      businessId: requireBusinessId(req.auth),
      userId: req.auth!.userId,
      action: "activate",
      entityType: "product",
      entityId: id,
      entityLabel: product.name
    });
    res.json({ data: updated });
  } catch (err) {
    next(err);
  }
});

// Bulk price update
catalogRouter.post("/products/bulk-price", requirePermission("products:price"), async (req, res, next) => {
  try {
    const input = z
      .object({
        productIds: z.array(z.string().min(1)).min(1),
        sellingPrice: z.coerce.number().int().min(0).optional(),
        purchasePrice: z.coerce.number().int().min(0).optional(),
        mrp: z.coerce.number().int().min(0).optional()
      })
      .parse(req.body);
    const data: Record<string, number> = {};
    if (input.sellingPrice !== undefined) data.sellingPrice = input.sellingPrice;
    if (input.purchasePrice !== undefined) data.purchasePrice = input.purchasePrice;
    if (input.mrp !== undefined) data.mrp = input.mrp;
    if (Object.keys(data).length === 0) throw new ValidationError("No price fields provided");

    const result = await prisma.product.updateMany({
      where: { id: { in: input.productIds }, businessId: requireBusinessId(req.auth) },
      data
    });
    await writeAudit({
      businessId: requireBusinessId(req.auth),
      userId: req.auth!.userId,
      action: "update",
      entityType: "product",
      entityId: input.productIds.join(","),
      entityLabel: `Bulk price update (${result.count} products)`,
      after: data
    });
    res.json({ data: { updated: result.count } });
  } catch (err) {
    next(err);
  }
});

// CSV export
catalogRouter.get("/products/export/csv", requirePermission("products:export"), async (req, res, next) => {
  try {
    const products = await prisma.product.findMany({
      where: { businessId: requireBusinessId(req.auth) },
      include: { category: true, brand: true, unit: true, taxRate: true, balances: true }
    });
    const rows = products.map((p) => ({
      name: p.name,
      sku: p.sku,
      barcode: p.barcode ?? "",
      category: p.category?.name ?? "",
      brand: p.brand?.name ?? "",
      unit: p.unit?.name ?? "",
      sellingPrice: p.sellingPrice,
      purchasePrice: p.purchasePrice,
      mrp: p.mrp,
      gstRate: p.taxRate?.rate ?? 0,
      hsn: p.hsnCode ?? "",
      currentStock: p.balances.reduce((s, b) => s + b.quantity, 0) / 10000,
      minimumStock: p.minimumStock / 10000,
      status: p.active ? "active" : "inactive"
    }));
    const csv = toCsv(rows);
    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", 'attachment; filename="products.csv"');
    res.send(csv);
  } catch (err) {
    next(err);
  }
});

// CSV import
catalogRouter.post("/products/import/csv", requirePermission("products:import"), async (req, res, next) => {
  try {
    const input = z.object({ rows: z.array(z.record(z.string(), z.unknown())).min(1) }).parse(req.body);
    const businessId = requireBusinessId(req.auth)!;
    const defaultLocation = await prisma.location.findFirst({ where: { businessId, isDefault: true } });
    if (!defaultLocation) throw new NotFoundError("No default location configured");

    const units = await prisma.unit.findMany({ where: { businessId } });
    const unitMap = new Map(units.map((u) => [u.name.toLowerCase(), u.id]));

    let created = 0;
    let skipped = 0;
    for (const row of input.rows) {
      const name = String(row.name ?? "").trim();
      const sku = String(row.sku ?? "").trim();
      if (!name || !sku) {
        skipped++;
        continue;
      }
      const exists = await prisma.product.findFirst({ where: { businessId, sku } });
      if (exists) {
        skipped++;
        continue;
      }
      const unitId = unitMap.get(String(row.unit ?? "").toLowerCase()) ?? units[0]?.id;
      if (!unitId) continue;
      await prisma.product.create({
        data: {
          businessId,
          name,
          sku,
          barcode: String(row.barcode ?? "").trim() || null,
          sellingPrice: Math.round(Number(row.sellingPrice ?? 0) * 100),
          purchasePrice: Math.round(Number(row.purchasePrice ?? 0) * 100),
          mrp: Math.round(Number(row.mrp ?? 0) * 100),
          unitId,
          minimumStock: Math.round(Number(row.minimumStock ?? 0) * 10000),
          hsnCode: String(row.hsn ?? "").trim() || null
        }
      });
      created++;
    }
    await writeAudit({
      businessId,
      userId: req.auth!.userId,
      action: "import",
      entityType: "product",
      entityLabel: `Imported ${created} products, skipped ${skipped}`,
      after: { created, skipped }
    });
    await generateStockAlerts(businessId);
    res.status(201).json({ data: { created, skipped } });
  } catch (err) {
    next(err);
  }
});

// Barcode lookup for billing
catalogRouter.get("/products/barcode/:barcode", requirePermission("products:view"), async (req, res, next) => {
  try {
    const { barcode } = req.params;
    const product = await prisma.product.findFirst({
      where: { barcode, businessId: requireBusinessId(req.auth), active: true },
      include: { taxRate: true, unit: true }
    });
    if (!product) throw new NotFoundError("Product not found by barcode");
    const balance = await getBalance(prisma, product.id, req.query.locationId as string ?? "");
    res.json({ data: { ...product, currentStock: balance } });
  } catch (err) {
    next(err);
  }
});

function toCsv(rows: Array<Record<string, string | number>>): string {
  if (rows.length === 0) return "";
  const headers = Object.keys(rows[0]!);
  const escape = (v: string | number) => {
    const s = String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [headers.join(","), ...rows.map((r) => headers.map((h) => escape(r[h]!)).join(","))].join("\n");
}