import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../lib/prisma.js";
import { requireAuth, requireFeature, requirePermission , requireBusinessId } from "../../middleware/auth.js";

export const auditRouter: Router = Router();
auditRouter.use(requireAuth, requireFeature("audit"), requirePermission("audit:view"));

const query = z.object({
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  userId: z.string().optional(),
  entityType: z.string().optional(),
  action: z.string().optional(),
  search: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20)
});

auditRouter.get("/", async (req, res, next) => {
  try {
    const q = query.parse(req.query);
    const where: Record<string, unknown> = { businessId: requireBusinessId(req.auth) };
    if (q.userId) where.userId = q.userId;
    if (q.entityType) where.entityType = q.entityType;
    if (q.action) where.action = q.action;
    if (q.from || q.to) {
      where.createdAt = {};
      if (q.from) (where.createdAt as Record<string, Date>).gte = q.from;
      if (q.to) (where.createdAt as Record<string, Date>).lte = q.to;
    }
    if (q.search) {
      where.OR = [
        { entityLabel: { contains: q.search, mode: "insensitive" } },
        { entityType: { contains: q.search, mode: "insensitive" } }
      ];
    }

    const [total, items] = await Promise.all([
      prisma.auditEvent.count({ where }),
      prisma.auditEvent.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
        include: { user: { select: { name: true, email: true } } }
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