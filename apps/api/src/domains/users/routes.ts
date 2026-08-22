import { Router } from "express";
import { z } from "zod";
import { ALL_PERMISSIONS, ROLES, ROLE_PERMISSIONS } from "@stockflow/shared";
import { prisma } from "../../lib/prisma.js";
import { requireAuth, requireFeature, requirePermission , requireBusinessId } from "../../middleware/auth.js";
import { hashPassword } from "../../lib/auth.js";
import { writeAudit } from "../../lib/audit.js";
import { ConflictError, NotFoundError, ValidationError } from "../../lib/errors.js";

export const usersRouter: Router = Router();
usersRouter.use(requireAuth);
usersRouter.use(requireFeature("users"));
usersRouter.use("/roles", requireFeature("roles"));

// ---------------------------------------------------------------------------
// Roles
// ---------------------------------------------------------------------------

usersRouter.get("/roles", requirePermission("roles:view"), async (req, res, next) => {
  try {
    const roles = await prisma.role.findMany({
      include: { permissions: true, _count: { select: { users: true } } },
      orderBy: { name: "asc" }
    });
    res.json({ data: roles });
  } catch (err) {
    next(err);
  }
});

usersRouter.post("/roles", requirePermission("roles:manage"), async (req, res, next) => {
  try {
    const input = z
      .object({
        name: z.string().trim().min(1).max(100),
        description: z.string().trim().max(500).optional(),
        permissions: z.array(z.string()).min(1)
      })
      .parse(req.body);
    for (const p of input.permissions) {
      if (!ALL_PERMISSIONS.includes(p as never)) {
        throw new ValidationError(`Unknown permission: ${p}`);
      }
    }
    const existing = await prisma.role.findFirst({
      where: { name: { equals: input.name, mode: "insensitive" } }
    });
    if (existing) throw new ConflictError("Role with this name already exists");

    const role = await prisma.role.create({
      data: {
        name: input.name,
        description: input.description ?? null,
        permissions: { create: input.permissions.map((p) => ({ permission: p })) }
      },
      include: { permissions: true }
    });
    await writeAudit({
      businessId: requireBusinessId(req.auth),
      userId: req.auth!.userId,
      action: "create",
      entityType: "role",
      entityId: role.id,
      entityLabel: role.name,
      after: { permissions: input.permissions }
    });
    res.status(201).json({ data: role });
  } catch (err) {
    next(err);
  }
});

usersRouter.patch("/roles/:id", requirePermission("roles:manage"), async (req, res, next) => {
  try {
    const { id } = z.object({ id: z.string().min(1) }).parse(req.params);
    const input = z
      .object({
        name: z.string().trim().min(1).max(100).optional(),
        description: z.string().trim().max(500).optional(),
        permissions: z.array(z.string()).optional()
      })
      .parse(req.body);
    const role = await prisma.role.findUnique({ where: { id } });
    if (!role) throw new NotFoundError("Role not found");
    if (role.isSystem) throw new ValidationError("System roles cannot be modified");

    const updated = await prisma.$transaction(async (tx) => {
      await tx.rolePermission.deleteMany({ where: { roleId: id } });
      return tx.role.update({
        where: { id },
        data: {
          name: input.name ?? role.name,
          description: input.description ?? role.description,
          permissions: input.permissions
            ? { create: input.permissions.map((p) => ({ permission: p })) }
            : undefined
        },
        include: { permissions: true }
      });
    });
    await writeAudit({
      businessId: requireBusinessId(req.auth),
      userId: req.auth!.userId,
      action: "update",
      entityType: "role",
      entityId: id,
      entityLabel: role.name,
      after: { permissions: updated.permissions.map((p) => p.permission) }
    });
    res.json({ data: updated });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// Users
// ---------------------------------------------------------------------------

usersRouter.get("/", requirePermission("users:view"), async (req, res, next) => {
  try {
    const users = await prisma.user.findMany({
      where: { businessId: requireBusinessId(req.auth) },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        email: true,
        active: true,
        roleId: true,
        lastLoginAt: true,
        createdAt: true,
        role: { select: { id: true, name: true } }
      }
    });
    res.json({ data: users });
  } catch (err) {
    next(err);
  }
});

usersRouter.post("/", requirePermission("users:manage"), async (req, res, next) => {
  try {
    const input = z
      .object({
        name: z.string().trim().min(1).max(200),
        email: z.string().trim().email(),
        password: z.string().min(8),
        roleId: z.string().min(1)
      })
      .parse(req.body);
    const existing = await prisma.user.findUnique({ where: { email: input.email } });
    if (existing) throw new ConflictError("Email already in use");
    const role = await prisma.role.findUnique({ where: { id: input.roleId } });
    if (!role) throw new NotFoundError("Role not found");

    const user = await prisma.user.create({
      data: {
        businessId: requireBusinessId(req.auth),
        name: input.name,
        email: input.email,
        passwordHash: await hashPassword(input.password),
        roleId: input.roleId
      }
    });
    await writeAudit({
      businessId: requireBusinessId(req.auth),
      userId: req.auth!.userId,
      action: "create",
      entityType: "user",
      entityId: user.id,
      entityLabel: user.email,
      after: { role: role.name }
    });
    res.status(201).json({ data: { id: user.id, name: user.name, email: user.email } });
  } catch (err) {
    next(err);
  }
});

usersRouter.patch("/:id", requirePermission("users:manage"), async (req, res, next) => {
  try {
    const { id } = z.object({ id: z.string().min(1) }).parse(req.params);
    const input = z
      .object({
        name: z.string().trim().min(1).max(200).optional(),
        roleId: z.string().min(1).optional(),
        active: z.boolean().optional()
      })
      .parse(req.body);
    const user = await prisma.user.findFirst({
      where: { id, businessId: requireBusinessId(req.auth) }
    });
    if (!user) throw new NotFoundError("User not found");
    if (input.active === false && user.id === req.auth!.userId) {
      throw new ValidationError("You cannot deactivate your own account");
    }
    const updated = await prisma.user.update({
      where: { id },
      data: {
        name: input.name ?? user.name,
        roleId: input.roleId ?? user.roleId,
        active: input.active ?? user.active
      }
    });
    await writeAudit({
      businessId: requireBusinessId(req.auth),
      userId: req.auth!.userId,
      action: "update",
      entityType: "user",
      entityId: id,
      entityLabel: user.email,
      before: { active: user.active, roleId: user.roleId },
      after: { active: updated.active, roleId: updated.roleId }
    });
    res.json({ data: { id: updated.id, name: updated.name, email: updated.email, active: updated.active } });
  } catch (err) {
    next(err);
  }
});

// Built-in roles reference endpoint
usersRouter.get("/builtin-roles", requirePermission("roles:view"), (_req, res) => {
  res.json({ data: ROLE_PERMISSIONS });
});