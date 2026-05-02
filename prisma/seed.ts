import { prisma } from "../lib/db";
import {
  initialCustomers,
  initialMasterProducts,
  initialSuppliers,
} from "../lib/master-data";

async function main() {
  // Products
  for (const p of initialMasterProducts) {
    await prisma.product.upsert({
      where: { sku: p.sku },
      update: {
        imageUrl: p.imageUrl,
        name: p.name,
        baseUnit: p.baseUnit,
        hasConversionUnit: p.hasConversionUnit,
        convertedUnitName: p.convertedUnitName,
        conversionRatio: p.conversionRatio,
        stock: p.stock,
        mac: p.mac,
        priceStore: p.prices.store,
        priceShopee: p.prices.shopee,
        priceTiktok: p.prices.tiktok,
        priceFacebook: p.prices.facebook,
        status: p.status === "active" ? "ACTIVE" : "INACTIVE",
      },
      create: {
        sku: p.sku,
        imageUrl: p.imageUrl,
        name: p.name,
        baseUnit: p.baseUnit,
        hasConversionUnit: p.hasConversionUnit,
        convertedUnitName: p.convertedUnitName,
        conversionRatio: p.conversionRatio,
        stock: p.stock,
        mac: p.mac,
        priceStore: p.prices.store,
        priceShopee: p.prices.shopee,
        priceTiktok: p.prices.tiktok,
        priceFacebook: p.prices.facebook,
        status: p.status === "active" ? "ACTIVE" : "INACTIVE",
      },
    });
  }

  // Partners
  for (const c of initialCustomers) {
    await prisma.partner.upsert({
      where: { id: c.id },
      update: {
        type: "CUSTOMER",
        name: c.name,
        phone: c.phone,
        address: c.address,
        ordersCount: c.orders,
        totalAmount: c.amount,
      },
      create: {
        id: c.id,
        type: "CUSTOMER",
        name: c.name,
        phone: c.phone,
        address: c.address,
        ordersCount: c.orders,
        totalAmount: c.amount,
      },
    });
  }

  for (const s of initialSuppliers) {
    await prisma.partner.upsert({
      where: { id: s.id },
      update: {
        type: "SUPPLIER",
        name: s.name,
        phone: s.phone,
        address: s.address,
        ordersCount: s.orders,
        totalAmount: s.amount,
      },
      create: {
        id: s.id,
        type: "SUPPLIER",
        name: s.name,
        phone: s.phone,
        address: s.address,
        ordersCount: s.orders,
        totalAmount: s.amount,
      },
    });
  }
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });

