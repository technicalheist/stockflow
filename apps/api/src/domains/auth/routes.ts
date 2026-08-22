import { Router } from "express";
import { loginSchema, refreshSchema, registerBusinessSchema, changePasswordSchema } from "./validation.js";
import { prisma } from "../../lib/prisma.js";
import { requireAuth } from "../../middleware/auth.js";
import { hashPassword, verifyPassword } from "../../lib/auth.js";
import { writeAudit } from "../../lib/audit.js";
import { UnauthorizedError } from "../../lib/errors.js";
import {
  clearAuthCookies,
  login,
  logout,
  me,
  refresh,
  registerBusiness,
  setAuthCookies,
  validateRefreshCookie
} from "./service.js";

export const authRouter: Router = Router();

authRouter.post("/register", async (req, res, next) => {
  try {
    const input = registerBusinessSchema.parse(req.body);
    const result = await registerBusiness(input);
    res.status(201).json({ data: result });
  } catch (err) {
    next(err);
  }
});

authRouter.post("/login", async (req, res, next) => {
  try {
    const input = loginSchema.parse(req.body);
    const { accessToken, refreshToken } = await login(input.email, input.password, req.ip);
    setAuthCookies(res, accessToken, refreshToken);
    res.json({ data: { ok: true } });
  } catch (err) {
    next(err);
  }
});

authRouter.post("/refresh", async (req, res, next) => {
  try {
    refreshSchema.parse(req.body);
    const { sessionId, userId } = await validateRefreshCookie(req.cookies?.sf_refresh);
    const tokens = await refresh(sessionId, req.ip);
    setAuthCookies(res, tokens.accessToken, tokens.refreshToken);
    res.json({ data: { userId, sessionId } });
  } catch (err) {
    next(err);
  }
});

authRouter.post("/logout", requireAuth, async (req, res, next) => {
  try {
    const { sessionId, userId } = await validateRefreshCookie(req.cookies?.sf_refresh);
    await logout(sessionId, userId);
    clearAuthCookies(res);
    res.json({ data: { ok: true } });
  } catch (err) {
    next(err);
  }
});

authRouter.get("/me", requireAuth, async (req, res, next) => {
  try {
    const user = await me(req.auth!.userId);
    res.json({ data: user });
  } catch (err) {
    next(err);
  }
});

authRouter.post("/change-password", requireAuth, async (req, res, next) => {
  try {
    const input = changePasswordSchema.parse(req.body);
    const user = await prisma.user.findUnique({ where: { id: req.auth!.userId } });
    if (!user) throw new UnauthorizedError("User not found");
    const ok = await verifyPassword(user.passwordHash, input.currentPassword);
    if (!ok) throw new UnauthorizedError("Current password is incorrect");
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: await hashPassword(input.newPassword) }
    });
    await writeAudit({
      businessId: user.businessId,
      userId: user.id,
      action: "update",
      entityType: "user",
      entityId: user.id,
      entityLabel: "password changed"
    });
    res.json({ data: { ok: true } });
  } catch (err) {
    next(err);
  }
});