import nodemailer from "nodemailer";
import type { Transporter } from "nodemailer";
import { env } from "../config/env.js";
import { logger } from "./logger.js";
import { prisma } from "./prisma.js";

let transporter: Transporter | null = null;
if (env.SMTP_HOST) {
  transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE,
    auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined
  });
}

export function isEmailConfigured(): boolean {
  return transporter !== null;
}

/**
 * Send a plain-text email. Best-effort: returns false (and logs) when SMTP
 * is not configured or sending fails. Never throws into business flows.
 */
export async function sendEmail(to: string, subject: string, text: string): Promise<boolean> {
  if (!transporter) {
    logger.info({ to, subject }, "Email skipped: SMTP not configured");
    return false;
  }
  if (!to) {
    logger.info({ subject }, "Email skipped: no recipient");
    return false;
  }
  try {
    await transporter.sendMail({
      from: env.SMTP_FROM ?? env.SMTP_USER ?? "stockflow@localhost",
      to,
      subject,
      text
    });
    logger.info({ to, subject }, "Email sent");
    return true;
  } catch (err) {
    logger.error({ err, to, subject }, "Email send failed");
    return false;
  }
}

/**
 * Send an email for a notification feature when the business has enabled
 * it. Recipient: the per-feature override address or the business email.
 */
export async function maybeSendFeatureEmail(
  businessId: string,
  feature: string,
  subject: string,
  text: string
): Promise<boolean> {
  try {
    const setting = await prisma.emailNotificationSetting.findUnique({
      where: { businessId_feature: { businessId, feature } }
    });
    if (!setting?.enabled) return false;
    const business = await prisma.business.findUnique({ where: { id: businessId } });
    const to = setting.email ?? business?.email ?? "";
    return sendEmail(to, subject, text);
  } catch (err) {
    logger.error({ err, feature }, "Feature email check failed");
    return false;
  }
}

/** Fire-and-forget variant for use after transactions. */
export function queueFeatureEmail(
  businessId: string,
  feature: string,
  subject: string,
  text: string
): void {
  void maybeSendFeatureEmail(businessId, feature, subject, text);
}