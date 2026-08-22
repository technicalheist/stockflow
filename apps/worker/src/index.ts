import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import nodemailer from "nodemailer";
import pino from "pino";

const prisma = new PrismaClient();
const logger = pino({ level: process.env.LOG_LEVEL ?? "info" });

const STOCK_ALERT_INTERVAL_MS = 10 * 60 * 1000; // every 10 minutes

/**
 * Background worker: generates low-stock / out-of-stock notifications.
 * In production this runs as its own container. For MVP it polls directly
 * against the database; Redis-backed queues are the documented upgrade path.
 */
async function generateStockAlerts() {
  const balances = await prisma.inventoryBalance.findMany({
    include: { product: true, location: true },
    take: 1000
  });

  let created = 0;
  const emailItems: Array<{ businessId: string; feature: string; title: string; message?: string | null }> = [];
  for (const balance of balances) {
    if (!balance.product.active) continue;
    const min = balance.product.minimumStock;
    const isOut = balance.quantity <= 0;
    const isLow = !isOut && min > 0 && balance.quantity <= min;
    if (!isOut && !isLow) continue;

    const existing = await prisma.notification.findFirst({
      where: {
        businessId: balance.product.businessId,
        type: isOut ? "out_of_stock" : "low_stock",
        entityId: balance.productId,
        createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) }
      }
    });
    if (existing) continue;

    const title = isOut ? "Out of stock" : "Low stock";
    const message = `${balance.product.name} at ${balance.location.name}: ${
      isOut ? "out of stock" : `only ${balance.quantity / 10000} left (min ${min / 10000})`
    }`;
    await prisma.notification.create({
      data: {
        businessId: balance.product.businessId,
        type: isOut ? "out_of_stock" : "low_stock",
        level: isOut ? "critical" : "warning",
        title,
        message,
        entityType: "product",
        entityId: balance.productId
      }
    });
    created++;
    emailItems.push({
      businessId: balance.product.businessId,
      feature: isOut ? "out_of_stock" : "low_stock",
      title,
      message
    });
  }
  logger.info({ created }, "Stock alerts generated");
  if (emailItems.length > 0) await sendAlertEmails(emailItems);
}

async function generateDueAlerts() {
  const OVERDUE_AFTER_DAYS = 30;

  // Customers with a receivable balance
  const customers = await prisma.customer.findMany({
    where: { active: true },
    include: { ledger: { orderBy: { createdAt: "desc" }, take: 1 } },
    take: 500
  });
  let created = 0;
  for (const c of customers) {
    const balance = c.ledger[0]?.balanceAfter ?? c.openingBalance;
    if (balance <= 0) continue;
    const isOverdue = await prisma.sale.findFirst({
      where: { customerId: c.id, status: "completed", amountDuePaise: { gt: 0 }, completedAt: { lt: new Date(Date.now() - OVERDUE_AFTER_DAYS * 86400000) } }
    });
    const type = isOverdue ? "overdue_payment" : "customer_due";
    const existing = await prisma.notification.findFirst({
      where: { businessId: c.businessId, type, entityId: c.id, createdAt: { gte: new Date(Date.now() - 86400000) } }
    });
    if (existing) continue;
    await prisma.notification.create({
      data: {
        businessId: c.businessId,
        type,
        level: isOverdue ? "critical" : "warning",
        title: isOverdue ? "Overdue payment" : "Customer payment due",
        message: `${c.name} owes ₹${(balance / 100).toFixed(2)}`,
        entityType: "customer",
        entityId: c.id
      }
    });
    created++;
  }

  // Suppliers we owe
  const suppliers = await prisma.supplier.findMany({
    where: { active: true },
    include: { ledger: { orderBy: { createdAt: "desc" }, take: 1 } },
    take: 500
  });
  for (const su of suppliers) {
    const balance = su.ledger[0]?.balanceAfter ?? su.openingBalance;
    if (balance <= 0) continue;
    const isOverdue = await prisma.purchase.findFirst({
      where: { supplierId: su.id, status: "completed", amountDuePaise: { gt: 0 }, completedAt: { lt: new Date(Date.now() - OVERDUE_AFTER_DAYS * 86400000) } }
    });
    const type = isOverdue ? "overdue_payment" : "supplier_due";
    const existing = await prisma.notification.findFirst({
      where: { businessId: su.businessId, type, entityId: su.id, createdAt: { gte: new Date(Date.now() - 86400000) } }
    });
    if (existing) continue;
    await prisma.notification.create({
      data: {
        businessId: su.businessId,
        type,
        level: isOverdue ? "critical" : "warning",
        title: isOverdue ? "Overdue payable" : "Supplier payment due",
        message: `We owe ${su.name} ₹${(balance / 100).toFixed(2)}`,
        entityType: "supplier",
        entityId: su.id
      }
    });
    created++;
  }
  logger.info({ created }, "Due alerts generated");
}

async function sendAlertEmails(items: Array<{ businessId: string; feature: string; title: string; message?: string | null }>) {
  const smtpHost = process.env.SMTP_HOST;
  if (!smtpHost) {
    logger.info({ count: items.length }, "Alert emails skipped: SMTP not configured");
    return;
  }
  const transporter = nodemailer.createTransport({
    host: smtpHost,
    port: Number(process.env.SMTP_PORT ?? 587),
    secure: process.env.SMTP_SECURE === "true",
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER!, pass: process.env.SMTP_PASS ?? "" } : undefined
  });
  const from = process.env.SMTP_FROM ?? process.env.SMTP_USER ?? "stockflow@localhost";

  for (const item of items) {
    try {
      const setting = await prisma.emailNotificationSetting.findUnique({
        where: { businessId_feature: { businessId: item.businessId, feature: item.feature } }
      });
      if (!setting?.enabled) continue;
      const business = await prisma.business.findUnique({ where: { id: item.businessId } });
      const to = setting.email ?? business?.email ?? "";
      if (!to) continue;
      await transporter.sendMail({
        from,
        to,
        subject: item.title,
        text: item.message ?? item.title
      });
      logger.info({ to, feature: item.feature }, "Alert email sent");
    } catch (err) {
      logger.error({ err, feature: item.feature }, "Alert email failed");
    }
  }
}

async function run() {
  logger.info("StockFlow worker started");
  await Promise.allSettled([generateStockAlerts(), generateDueAlerts()]);
  setInterval(generateStockAlerts, STOCK_ALERT_INTERVAL_MS);
  setInterval(generateDueAlerts, STOCK_ALERT_INTERVAL_MS);
}

run().catch((err) => {
  logger.error({ err }, "Worker failed");
  process.exit(1);
});