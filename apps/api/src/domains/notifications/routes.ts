import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../lib/prisma.js";
import { requireAuth, requireFeature, requirePermission , requireBusinessId } from "../../middleware/auth.js";
import { visibleTo } from "./service.js";

export const notificationsRouter: Router = Router();
notificationsRouter.use(requireAuth, requireFeature("notifications"), requirePermission("notifications:view"));

notificationsRouter.get("/", async (req, res, next) => {
  try {
    const q = z
      .object({
        unreadOnly: z.enum(["true", "false"]).default("false"),
        page: z.coerce.number().int().min(1).default(1),
        pageSize: z.coerce.number().int().min(1).max(100).default(20)
      })
      .parse(req.query);
    const where: Record<string, unknown> = {
      ...visibleTo(req.auth!.userId, requireBusinessId(req.auth))
    };
    if (q.unreadOnly === "true") where.readAt = null;

    const [total, items] = await Promise.all([
      prisma.notification.count({ where }),
      prisma.notification.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize
      })
    ]);
    const unread = await prisma.notification.count({
      where: { ...where, readAt: null }
    });
    res.json({
      data: items,
      unread,
      pagination: { page: q.page, pageSize: q.pageSize, total, pages: Math.ceil(total / q.pageSize) }
    });
  } catch (err) {
    next(err);
  }
});

notificationsRouter.post("/:id/read", async (req, res, next) => {
  try {
    const { id } = z.object({ id: z.string().min(1) }).parse(req.params);
    await prisma.notification.updateMany({
      where: { id, ...visibleTo(req.auth!.userId, requireBusinessId(req.auth)) },
      data: { readAt: new Date() }
    });
    res.json({ data: { ok: true } });
  } catch (err) {
    next(err);
  }
});

notificationsRouter.post("/read-all", async (req, res, next) => {
  try {
    await prisma.notification.updateMany({
      where: { ...visibleTo(req.auth!.userId, requireBusinessId(req.auth)), readAt: null },
      data: { readAt: new Date() }
    });
    res.json({ data: { ok: true } });
  } catch (err) {
    next(err);
  }
});