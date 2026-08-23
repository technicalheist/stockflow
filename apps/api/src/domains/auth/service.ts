import type { Response } from "express";
import { EMAIL_FEATURE_KEYS, FEATURE_KEYS, ROLE_PERMISSIONS, SYSTEM_SETTING_KEYS } from "@stockflow/shared";
import { randomUUID } from "node:crypto";
import { env } from "../../config/env.js";
import {
  ACCESS_COOKIE,
  REFRESH_COOKIE,
  accessCookieOptions,
  hashPassword,
  refreshCookieOptions,
  signAccessToken,
  signRefreshToken,
  verifyPassword,
  verifyRefreshToken
} from "../../lib/auth.js";
import { writeAudit } from "../../lib/audit.js";
import { ConflictError, ForbiddenError, NotFoundError, UnauthorizedError } from "../../lib/errors.js";
import { prisma } from "../../lib/prisma.js";

export async function login(email: string, password: string, ip?: string) {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !user.active) throw new UnauthorizedError("Invalid email or password");

  const ok = await verifyPassword(user.passwordHash, password);
  if (!ok) throw new UnauthorizedError("Invalid email or password");

  const permissions = await loadPermissions(user.roleId);
  const refreshSecret = randomUUID();
  const session = await prisma.session.create({
    data: {
      userId: user.id,
      refreshToken: refreshSecret,
      expiresAt: new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000),
      ip
    }
  });

  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });

  const accessToken = await signAccessToken({
    sub: user.id,
    userId: user.id,
    businessId: user.businessId,
    roleId: user.roleId,
    permissions
  });
  const refreshToken = await signRefreshToken({ sub: user.id, sessionId: session.id, jti: refreshSecret });

  await writeAudit({
    businessId: user.businessId,
    userId: user.id,
    action: "login",
    entityType: "user",
    entityId: user.id,
    entityLabel: user.email,
    ip
  });

  return { accessToken, refreshToken, sessionId: session.id };
}

export async function refresh(sessionId: string, ip?: string) {
  const session = await prisma.session.findUnique({ where: { id: sessionId } });
  if (!session || session.revokedAt || session.expiresAt < new Date()) {
    throw new UnauthorizedError("Session expired");
  }
  const user = await prisma.user.findUnique({ where: { id: session.userId } });
  if (!user || !user.active) throw new UnauthorizedError("User account is inactive");

  const permissions = await loadPermissions(user.roleId);
  const accessToken = await signAccessToken({
    sub: user.id,
    userId: user.id,
    businessId: user.businessId,
    roleId: user.roleId,
    permissions
  });

  // Rotate the refresh token (new server secret -> new token value; the
  // previous token is rejected on replay via the jti check).
  const newRefresh = randomUUID();
  await prisma.session.update({
    where: { id: sessionId },
    data: {
      refreshToken: newRefresh,
      expiresAt: new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000),
      ip
    }
  });
  const refreshToken = await signRefreshToken({ sub: user.id, sessionId, jti: newRefresh });

  return { accessToken, refreshToken, sessionId, user: { id: user.id, name: user.name, email: user.email } };
}

export async function logout(sessionId: string, userId: string): Promise<void> {
  await prisma.session.updateMany({
    where: { id: sessionId, userId },
    data: { revokedAt: new Date() }
  });
  await writeAudit({ businessId: null, userId, action: "logout", entityType: "session", entityId: sessionId });
}

export async function me(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { role: { include: { permissions: true } }, business: true }
  });
  if (!user) throw new NotFoundError("User not found");
  return user;
}

export async function registerBusiness(input: {
  name: string;
  email: string;
  password: string;
  businessName: string;
}) {
  const setting = await prisma.systemSetting.findUnique({
    where: { key: SYSTEM_SETTING_KEYS.PUBLIC_REGISTRATION }
  });
  if (setting && setting.value !== "true") {
    throw new ForbiddenError("Public registration is disabled by the administrator");
  }
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) throw new ConflictError("Email already registered");

  const passwordHash = await hashPassword(input.password);
  const administrator = await prisma.role.findFirst({ where: { isSystem: true, name: "Administrator" } });

  return prisma.$transaction(async (tx) => {
    const business = await tx.business.create({
      data: { name: input.businessName, email: input.email }
    });
    const user = await tx.user.create({
      data: {
        businessId: business.id,
        name: input.name,
        email: input.email,
        passwordHash,
        roleId: administrator?.id ?? null
      }
    });
    const location = await tx.location.create({
      data: {
        businessId: business.id,
        name: "Main Store",
        type: "store",
        isDefault: true
      }
    });
    await tx.businessSettings.create({
      data: { businessId: business.id, invoicePrefix: "INV" }
    });
    await tx.invoiceSeries.create({
      data: { businessId: business.id, name: "default", prefix: "INV", nextNumber: 1, padding: 5 }
    });
    await tx.featureFlag.createMany({
      data: FEATURE_KEYS.map((key) => ({ businessId: business.id, key, enabled: true }))
    });
    await tx.emailNotificationSetting.createMany({
      data: EMAIL_FEATURE_KEYS.map((feature) => ({ businessId: business.id, feature, enabled: false }))
    });

    // Seed default catalog master data
    await tx.unit.createMany({
      data: ["piece", "kg", "gram", "litre", "ml", "box", "pack", "dozen", "meter"].map((u) => ({
        businessId: business.id,
        name: u,
        shortName: u.slice(0, 3)
      }))
    });
    await tx.taxRate.createMany({
      data: [0, 5, 12, 18, 28].map((rate, i) => ({
        businessId: business.id,
        name: rate === 0 ? "Exempt" : `GST ${rate}%`,
        rate,
        type: rate === 0 ? "none" : "cgst_sgst",
        isDefault: i === 4
      }))
    });

    return { businessId: business.id, userId: user.id, locationId: location.id };
  });
}

async function loadPermissions(roleId: string | null): Promise<string[]> {
  if (!roleId) return [];
  const role = await prisma.role.findUnique({
    where: { id: roleId },
    include: { permissions: true }
  });
  if (!role) return [];
  if (role.permissions.length > 0) return role.permissions.map((p) => p.permission);
  // Fall back to built-in role definition for system roles
  const name = role.name.toLowerCase().replace(/\s+/g, "_") as keyof typeof ROLE_PERMISSIONS;
  return ROLE_PERMISSIONS[name] ?? [];
}

export function setAuthCookies(res: Response, accessToken: string, refreshToken: string) {
  res.cookie(ACCESS_COOKIE, accessToken, accessCookieOptions());
  res.cookie(REFRESH_COOKIE, refreshToken, refreshCookieOptions());
}

export function clearAuthCookies(res: Response) {
  res.clearCookie(ACCESS_COOKIE);
  res.clearCookie(REFRESH_COOKIE, refreshCookieOptions());
}

export async function validateRefreshToken(token: string | undefined): Promise<{ sessionId: string; userId: string }> {
  if (!token) throw new UnauthorizedError("No session");
  const payload = await verifyRefreshToken(token);
  const session = await prisma.session.findUnique({ where: { id: payload.sessionId } });
  if (!session || session.revokedAt || session.expiresAt < new Date()) {
    throw new UnauthorizedError("Session expired");
  }
  // Rotation check: the token must carry the session's current secret.
  if (session.refreshToken !== payload.jti) {
    throw new UnauthorizedError("Session token was rotated; please sign in again");
  }
  return { sessionId: payload.sessionId, userId: payload.sub };
}

/** Browser alias: the refresh token arrives via the httpOnly cookie. */
export function validateRefreshCookie(token: string | undefined): Promise<{ sessionId: string; userId: string }> {
  return validateRefreshToken(token);
}