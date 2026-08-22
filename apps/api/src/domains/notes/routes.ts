import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../lib/prisma.js";
import { requireAuth } from "../../middleware/auth.js";
import { NotFoundError } from "../../lib/errors.js";
import { writeAudit } from "../../lib/audit.js";

export const notesRouter: Router = Router();
notesRouter.use(requireAuth);

const idParam = z.object({ id: z.string().min(1) });

const noteSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200),
  content: z.string().trim().max(10000).optional().or(z.literal("")),
  pinned: z.boolean().optional()
});

notesRouter.get("/", async (req, res, next) => {
  try {
    const items = await prisma.note.findMany({
      where: { userId: req.auth!.userId },
      orderBy: [{ pinned: "desc" }, { updatedAt: "desc" }]
    });
    res.json({ data: items });
  } catch (err) {
    next(err);
  }
});

notesRouter.post("/", async (req, res, next) => {
  try {
    const input = noteSchema.parse(req.body);
    const note = await prisma.note.create({
      data: {
        userId: req.auth!.userId,
        businessId: req.auth!.businessId,
        title: input.title,
        content: input.content ?? "",
        pinned: input.pinned ?? false
      }
    });
    res.status(201).json({ data: note });
  } catch (err) {
    next(err);
  }
});

notesRouter.patch("/:id", async (req, res, next) => {
  try {
    const { id } = idParam.parse(req.params);
    const input = noteSchema.partial().parse(req.body);
    const note = await prisma.note.findFirst({ where: { id, userId: req.auth!.userId } });
    if (!note) throw new NotFoundError("Note not found");
    const updated = await prisma.note.update({
      where: { id },
      data: {
        title: input.title ?? note.title,
        content: input.content !== undefined ? input.content : note.content,
        pinned: input.pinned ?? note.pinned
      }
    });
    res.json({ data: updated });
  } catch (err) {
    next(err);
  }
});

notesRouter.delete("/:id", async (req, res, next) => {
  try {
    const { id } = idParam.parse(req.params);
    const note = await prisma.note.findFirst({ where: { id, userId: req.auth!.userId } });
    if (!note) throw new NotFoundError("Note not found");
    await prisma.note.delete({ where: { id } });
    await writeAudit({
      businessId: req.auth!.businessId,
      userId: req.auth!.userId,
      action: "delete",
      entityType: "note",
      entityId: id,
      entityLabel: note.title
    });
    res.json({ data: { deleted: true } });
  } catch (err) {
    next(err);
  }
});