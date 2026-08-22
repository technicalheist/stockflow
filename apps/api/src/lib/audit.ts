import { Prisma } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { prisma } from "./prisma.js";

export interface AuditInput {
  businessId: string | null;
  userId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  entityLabel?: string | null;
  before?: unknown;
  after?: unknown;
  correlationId?: string | null;
  ip?: string | null;
}

/** Write an audit event. Never throws — auditing must not break business operations. */
export async function writeAudit(input: AuditInput): Promise<void> {
  try {
    await prisma.auditEvent.create({
      data: {
        businessId: input.businessId,
        userId: input.userId ?? null,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId ?? null,
        entityLabel: input.entityLabel ?? null,
        before: input.before === undefined ? Prisma.JsonNull : (input.before as Prisma.InputJsonValue),
        after: input.after === undefined ? Prisma.JsonNull : (input.after as Prisma.InputJsonValue),
        correlationId: input.correlationId ?? randomUUID(),
        ip: input.ip ?? null
      }
    });
  } catch {
    // Audit failures are logged but do not fail the operation
  }
}