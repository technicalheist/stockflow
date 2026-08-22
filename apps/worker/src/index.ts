import "dotenv/config";
import { PrismaClient } from "@prisma/client";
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

    await prisma.notification.create({
      data: {
        businessId: balance.product.businessId,
        type: isOut ? "out_of_stock" : "low_stock",
        level: isOut ? "critical" : "warning",
        title: isOut ? "Out of stock" : "Low stock",
        message: `${balance.product.name} at ${balance.location.name}: ${
          isOut ? "out of stock" : `only ${balance.quantity / 10000} left (min ${min / 10000})`
        }`,
        entityType: "product",
        entityId: balance.productId
      }
    });
    created++;
  }
  logger.info({ created }, "Stock alerts generated");
}

async function run() {
  logger.info("StockFlow worker started");
  await generateStockAlerts();
  setInterval(generateStockAlerts, STOCK_ALERT_INTERVAL_MS);
}

run().catch((err) => {
  logger.error({ err }, "Worker failed");
  process.exit(1);
});