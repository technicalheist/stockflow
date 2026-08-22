import type { NextFunction, Request, Response } from "express";
import { ACCESS_COOKIE, verifyAccessToken } from "../lib/auth.js";
import { ForbiddenError, UnauthorizedError } from "../lib/errors.js";
import { prisma } from "../lib/prisma.js";

export interface AuthContext {
  userId: string;
  businessId: string | null;
  roleId: string | null;
  permissions: string[];
}

/** Resolve the business id or reject the request when unbound. */
export function requireBusinessId(auth: AuthContext | undefined): string {
  if (!auth) throw new UnauthorizedError();
  if (!auth.businessId) throw new ForbiddenError("No business associated with this account");
  return auth.businessId;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

/** Require a valid access token. */
export async function requireAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const token = req.cookies?.[ACCESS_COOKIE] ?? extractBearer(req);
    if (!token) throw new UnauthorizedError();

    const payload = await verifyAccessToken(token);
    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
      select: { id: true, active: true, businessId: true, roleId: true }
    });
    if (!user || !user.active) throw new UnauthorizedError("User account is inactive or missing");

    req.auth = {
      userId: user.id,
      businessId: user.businessId,
      roleId: user.roleId,
      permissions: payload.permissions
    };
    next();
  } catch (err) {
    next(err instanceof UnauthorizedError ? err : new UnauthorizedError("Invalid or expired session"));
  }
}

function extractBearer(req: Request): string | undefined {
  const header = req.headers.authorization;
  if (header?.startsWith("Bearer ")) return header.slice(7);
  return undefined;
}

/** Require one of the given permissions. Must run after requireAuth. */
export function requirePermission(...permissions: string[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const auth = req.auth;
    if (!auth) {
      next(new UnauthorizedError());
      return;
    }
    if (!permissions.some((p) => auth.permissions.includes(p))) {
      next(new ForbiddenError());
      return;
    }
    next();
  };
}
/**
 * Feature flag guard: rejects requests when the business has disabled the
 * given feature. Missing flags default to enabled.
 */
export function requireFeature(key: string) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const auth = req.auth;
      if (!auth) {
        next(new UnauthorizedError());
        return;
      }
      const businessId = requireBusinessId(auth);
      const flag = await prisma.featureFlag.findUnique({
        where: { businessId_key: { businessId, key } }
      });
      if (flag && !flag.enabled) {
        next(new ForbiddenError("This feature is disabled for your business"));
        return;
      }
      next();
    } catch (err) {
      next(err);
    }
  };
}
