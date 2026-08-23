import { randomBytes, scrypt as _scrypt } from "node:crypto";
import { promisify } from "node:util";
import { PrismaClient } from "../generated/client/index.js";

const { EMAIL_FEATURE_KEYS, FEATURE_KEYS, SYSTEM_SETTING_KEYS } = require("../vendor/shared/index.js") as {
  EMAIL_FEATURE_KEYS: string[];
  FEATURE_KEYS: string[];
  SYSTEM_SETTING_KEYS: Record<string, string>;
};

const scrypt = promisify(_scrypt);

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = (await scrypt(password, salt, 64)) as Buffer;
  return `scrypt:${salt.toString("hex")}:${hash.toString("hex")}`;
}

/**
 * Seeds a demo business + admin user with a few products, customers, suppliers,
 * and completed sales/purchases — mirrors apps/api/prisma/seed.ts.
 * Runs only when the database has no users yet.
 */
export async function seedDemoData(dbPath: string): Promise<void> {
  process.env.DATABASE_URL = `file:${dbPath}`;
  const prisma = new PrismaClient();
  try {
    const userCount = await prisma.user.count();
    if (userCount > 0) return;

    const email = process.env.SEED_ADMIN_EMAIL ?? "admin@stockflow.local";
    const password = process.env.SEED_ADMIN_PASSWORD ?? "admin12345";
    const adminRole = await prisma.role.findFirst({ where: { name: "Administrator", isSystem: true } });

    const business = await prisma.business.create({
      data: {
        name: process.env.SEED_BUSINESS_NAME ?? "Demo Traders",
        address: "12 MG Road, Bengaluru, Karnataka 560001",
        phone: "+91 98765 43210",
        gstin: "29ABCDE1234F1Z5"
      }
    });

    const user = await prisma.user.create({
      data: {
        businessId: business.id,
        name: "Demo Administrator",
        email,
        passwordHash: await hashPassword(password),
        roleId: adminRole?.id ?? null
      }
    });

    const location = await prisma.location.create({
      data: { businessId: business.id, name: "Main Store", type: "store", isDefault: true }
    });

    await prisma.businessSettings.create({
      data: { businessId: business.id, invoicePrefix: "INV" }
    });
    await prisma.invoiceSeries.create({
      data: { businessId: business.id, name: "default", prefix: "INV", nextNumber: 1, padding: 5 }
    });

    await prisma.systemSetting.upsert({
      where: { key: SYSTEM_SETTING_KEYS.PUBLIC_REGISTRATION },
      create: { key: SYSTEM_SETTING_KEYS.PUBLIC_REGISTRATION, value: "true" },
      update: {}
    });
    await prisma.featureFlag.createMany({
      data: FEATURE_KEYS.map((key) => ({ businessId: business.id, key, enabled: true }))
    });
    await prisma.emailNotificationSetting.createMany({
      data: EMAIL_FEATURE_KEYS.map((feature) => ({ businessId: business.id, feature, enabled: false }))
    });

    await prisma.unit.createMany({
      data: ["piece", "kg", "gram", "litre", "ml", "box", "pack", "dozen", "meter", "set", "bottle"].map(
        (u) => ({ businessId: business.id, name: u, shortName: u.slice(0, 3) })
      )
    });

    const taxRates = [];
    for (const rate of [0, 5, 12, 18, 28]) {
      taxRates.push(
        await prisma.taxRate.create({
          data: {
            businessId: business.id,
            name: rate === 0 ? "Exempt" : `GST ${rate}%`,
            rate,
            type: rate === 0 ? "none" : "cgst_sgst",
            isDefault: rate === 18
          }
        })
      );
    }
    const tax18 = taxRates.find((t) => t.rate === 18)!;
    const tax5 = taxRates.find((t) => t.rate === 5)!;

    const category = await prisma.category.create({
      data: { businessId: business.id, name: "Electronics" }
    });
    const brand = await prisma.brand.create({
      data: { businessId: business.id, name: "DemoBrand" }
    });
    const unitPiece = await prisma.unit.findFirst({
      where: { businessId: business.id, name: "piece" }
    });

    const products = [
      { name: "Bluetooth Speaker", sku: "SPK-001", barcode: "8901234000011", sellingPrice: 199900, purchasePrice: 150000, mrp: 249900, taxRateId: tax18.id },
      { name: "USB-C Cable 1m", sku: "CBL-001", barcode: "8901234000028", sellingPrice: 29900, purchasePrice: 12000, mrp: 39900, taxRateId: tax18.id },
      { name: "Wireless Mouse", sku: "MSE-001", barcode: "8901234000035", sellingPrice: 54900, purchasePrice: 35000, mrp: 69900, taxRateId: tax18.id },
      { name: "Steel Water Bottle 1L", sku: "BTL-001", barcode: "8901234000042", sellingPrice: 44900, purchasePrice: 28000, mrp: 54900, taxRateId: tax5.id },
      { name: "Notebook A5 192 Pages", sku: "NBK-001", barcode: "8901234000059", sellingPrice: 19900, purchasePrice: 9500, mrp: 24900, taxRateId: tax5.id },
      { name: "Desk Lamp LED", sku: "LMP-001", barcode: "8901234000066", sellingPrice: 89900, purchasePrice: 60000, mrp: 109900, taxRateId: tax18.id }
    ];

    for (const [i, p] of products.entries()) {
      const product = await prisma.product.create({
        data: {
          businessId: business.id,
          name: p.name,
          sku: p.sku,
          barcode: p.barcode,
          categoryId: category.id,
          brandId: brand.id,
          unitId: unitPiece?.id ?? null,
          sellingPrice: p.sellingPrice,
          purchasePrice: p.purchasePrice,
          mrp: p.mrp,
          taxRateId: p.taxRateId,
          hsnCode: i % 2 === 0 ? "8518" : "4820",
          minimumStock: 10 * 10000
        }
      });
      const qty = (i % 3 === 0 ? 50 : i % 3 === 1 ? 5 : 0) * 10000;
      if (qty > 0) {
        await prisma.inventoryBalance.create({
          data: { productId: product.id, locationId: location.id, quantity: qty }
        });
        await prisma.inventoryMovement.create({
          data: {
            productId: product.id,
            locationId: location.id,
            type: "opening_stock",
            quantityDelta: qty,
            balanceBefore: 0,
            balanceAfter: qty,
            unitCostPaise: p.purchasePrice,
            userId: user.id,
            reason: "Seed opening stock"
          }
        });
      }
    }

    const customer = await prisma.customer.create({
      data: {
        businessId: business.id,
        name: "Walk-in Customer",
        mobile: "9000000001",
        type: "walk_in"
      }
    });
    await prisma.customer.create({
      data: {
        businessId: business.id,
        name: "Krishna Stores",
        mobile: "9000000002",
        email: "krishna@example.com",
        type: "wholesale",
        creditLimit: 1000000
      }
    });
    await prisma.supplier.create({
      data: {
        businessId: business.id,
        name: "Acme Electronics Wholesale",
        contactPerson: "Ramesh",
        mobile: "9000000011",
        gstin: "29ZZZAA1234B1Z2"
      }
    });
    await prisma.supplier.create({
      data: {
        businessId: business.id,
        name: "Paper & Stationery Co",
        mobile: "9000000012"
      }
    });

    // A couple of completed sales + purchases for demo dashboard numbers
    const demoProducts = await prisma.product.findMany({
      where: { businessId: business.id },
      include: { taxRate: true }
    });
    const supplier = await prisma.supplier.findFirst({ where: { businessId: business.id } });
    const series = await prisma.invoiceSeries.findFirst({ where: { businessId: business.id } });

    // Purchase 1
    const p1 = demoProducts[0]!;
    const p2 = demoProducts[3]!;
    const purchase = await prisma.purchase.create({
      data: {
        businessId: business.id,
        locationId: location.id,
        supplierId: supplier?.id ?? "",
        status: "completed",
        subtotalPaise: p1.purchasePrice * 100 + p2.purchasePrice * 50,
        taxPaise: Math.round(p1.purchasePrice * 100 * 0.18),
        totalPaise: p1.purchasePrice * 100 + p2.purchasePrice * 50 + Math.round(p1.purchasePrice * 100 * 0.18),
        amountPaidPaise: 0,
        amountDuePaise: 0,
        completedAt: new Date(Date.now() - 86400000 * 2),
        lines: {
          create: [
            {
              productId: p1.id,
              quantity: 100 * 10000,
              unitPricePaise: p1.purchasePrice,
              taxRatePercent: 18,
              taxPaise: Math.round(p1.purchasePrice * 100 * 0.18),
              lineTotalPaise: p1.purchasePrice * 100
            },
            {
              productId: p2.id,
              quantity: 50 * 10000,
              unitPricePaise: p2.purchasePrice,
              taxRatePercent: 5,
              taxPaise: Math.round(p2.purchasePrice * 50 * 0.05),
              lineTotalPaise: p2.purchasePrice * 50
            }
          ]
        }
      }
    });
    for (const line of await prisma.purchaseLine.findMany({ where: { purchaseId: purchase.id } })) {
      const before =
        (
          await prisma.inventoryBalance.findUnique({
            where: { productId_locationId: { productId: line.productId, locationId: location.id } }
          })
        )?.quantity ?? 0;
      const after = before + line.quantity;
      await prisma.inventoryBalance.upsert({
        where: { productId_locationId: { productId: line.productId, locationId: location.id } },
        create: { productId: line.productId, locationId: location.id, quantity: line.quantity },
        update: { quantity: after }
      });
      await prisma.inventoryMovement.create({
        data: {
          productId: line.productId,
          locationId: location.id,
          type: "purchase",
          quantityDelta: line.quantity,
          balanceBefore: before,
          balanceAfter: after,
          unitCostPaise: line.unitPricePaise,
          referenceType: "purchase",
          referenceId: purchase.id,
          userId: user.id
        }
      });
    }

    // Sales with invoices
    let invNum = 1;
    for (let day = 1; day <= 3; day++) {
      const soldProduct = demoProducts[day % demoProducts.length]!;
      const qty = 2 * 10000;
      const unitPrice = soldProduct.sellingPrice;
      const lineQtyDecimal = 2;
      const tax = Math.round((unitPrice * lineQtyDecimal * soldProduct.taxRate!.rate) / (100 + soldProduct.taxRate!.rate));
      const total = unitPrice * lineQtyDecimal;
      const sale = await prisma.sale.create({
        data: {
          businessId: business.id,
          locationId: location.id,
          customerId: customer.id,
          status: "completed",
          subtotalPaise: total,
          taxPaise: tax,
          totalPaise: total,
          amountPaidPaise: total,
          amountDuePaise: 0,
          completedAt: new Date(Date.now() - 86400000 * day),
          createdAt: new Date(Date.now() - 86400000 * day),
          createdById: user.id,
          lines: {
            create: [
              {
                productId: soldProduct.id,
                quantity: qty,
                unitPricePaise: unitPrice,
                taxRatePercent: soldProduct.taxRate!.rate,
                taxPaise: tax,
                lineTotalPaise: total
              }
            ]
          }
        }
      });
      const invoice = await prisma.invoice.create({
        data: {
          businessId: business.id,
          saleId: sale.id,
          number: `INV-${String(invNum++).padStart(5, "0")}`,
          seriesId: series?.id ?? null,
          issuedAt: new Date(Date.now() - 86400000 * day)
        }
      });
      await prisma.payment.create({
        data: {
          businessId: business.id,
          saleId: sale.id,
          customerId: customer.id,
          method: "cash",
          amountPaise: total,
          receivedAt: new Date(Date.now() - 86400000 * day),
          userId: user.id
        }
      });
      const before =
        (
          await prisma.inventoryBalance.findUnique({
            where: { productId_locationId: { productId: soldProduct.id, locationId: location.id } }
          })
        )?.quantity ?? 0;
      await prisma.inventoryBalance.upsert({
        where: { productId_locationId: { productId: soldProduct.id, locationId: location.id } },
        create: { productId: soldProduct.id, locationId: location.id, quantity: Math.max(0, before - qty) },
        update: { quantity: Math.max(0, before - qty) }
      });
      await prisma.inventoryMovement.create({
        data: {
          productId: soldProduct.id,
          locationId: location.id,
          type: "sale",
          quantityDelta: -qty,
          balanceBefore: before,
          balanceAfter: before - qty,
          referenceType: "sale",
          referenceId: sale.id,
          referenceNumber: invoice.number,
          userId: user.id
        }
      });
      await prisma.invoiceSeries.update({
        where: { id: series!.id },
        data: { nextNumber: invNum }
      });
      await prisma.customerLedgerEntry.create({
        data: {
          customerId: customer.id,
          type: "sale",
          amountPaise: total,
          balanceAfter: total * day,
          referenceType: "sale",
          referenceId: sale.id,
          referenceNumber: invoice.number
        }
      });
    }

    console.log(`demo: seeded business "${business.name}" with admin ${email} / ${password}`);
  } finally {
    await prisma.$disconnect();
  }
}