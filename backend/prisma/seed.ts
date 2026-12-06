import { prisma } from "../src/lib/prisma";

const customers = [
  {
    id: "cus_alice",
    name: "Alice Smith",
    email: "alice@example.com",
    deliveryCountry: "GB",
    orderCurrency: "GBP",
    completedOrdersCount: 3,
    abandonedOrdersCount: 1,
    discountCoupons: [
      { code: "WELCOME10", expired: false, discountPercentage: 10, category: null },
      { code: "FURNI20", expired: false, discountPercentage: 20, category: "furniture" },
      { code: "OLD15", expired: true, discountPercentage: 15, category: null },
    ],
  },
  {
    id: "cus_sean",
    name: "Seán Murphy",
    email: "sean@example.com",
    deliveryCountry: "IE",
    orderCurrency: "EUR",
    completedOrdersCount: 0,
    abandonedOrdersCount: 0,
    discountCoupons: [
      { code: "TECH15", expired: false, discountPercentage: 15, category: "electronics" },
    ],
  },
  {
    id: "cus_emma",
    name: "Emma Jones",
    email: "emma@example.com",
    deliveryCountry: "GB",
    orderCurrency: "GBP",
    completedOrdersCount: 0,
    abandonedOrdersCount: 2,
    discountCoupons: [],
  },
] as const;

const products = [
  {
    id: "prd_oak_desk",
    name: "Oak Desk",
    shortDescription: "Solid oak desk, 140 x 70 cm",
    inStock: 5,
    allowSellingWhenOutOfStock: false,
    category: "furniture",
    priceGbpMinor: 24999,
    priceEurMinor: 28999,
  },
  {
    id: "prd_office_chair",
    name: "Office Chair",
    shortDescription: "Ergonomic office chair",
    inStock: 0,
    allowSellingWhenOutOfStock: true, // backorder allowed
    category: "furniture",
    priceGbpMinor: 12999,
    priceEurMinor: 14999,
  },
  {
    id: "prd_monitor_27",
    name: "27\" Monitor",
    shortDescription: "27-inch 4K monitor",
    inStock: 2, // low stock
    allowSellingWhenOutOfStock: false,
    category: "electronics",
    priceGbpMinor: 31999,
    priceEurMinor: 36999,
  },
  {
    id: "prd_headphones",
    name: "Wireless Headphones",
    shortDescription: "Noise-cancelling headphones",
    inStock: 0, // sold out, no backorder
    allowSellingWhenOutOfStock: false,
    category: "electronics",
    priceGbpMinor: 9999,
    priceEurMinor: 11499,
  },
  {
    id: "prd_desk_lamp",
    name: "Desk Lamp",
    shortDescription: "LED desk lamp",
    inStock: 20,
    allowSellingWhenOutOfStock: false,
    category: null, // no category: only general coupons apply
    priceGbpMinor: 2999,
    priceEurMinor: 3499,
  },
  {
    id: "prd_uk_plug_adapter",
    name: "UK Plug Adapter",
    shortDescription: "Travel adapter, UK only",
    inStock: 50,
    allowSellingWhenOutOfStock: false,
    category: "electronics",
    priceGbpMinor: 799,
    priceEurMinor: null, // no EUR price: can't be sold in EUR
  },
] as const;

async function main() {
  for (const { discountCoupons, ...customer } of customers) {
    await prisma.customer.upsert({
      where: { id: customer.id },
      update: customer,
      create: customer,
    });

    for (const coupon of discountCoupons) {
      await prisma.discountCoupon.upsert({
        where: { customerId_code: { customerId: customer.id, code: coupon.code } },
        update: coupon,
        create: { ...coupon, customerId: customer.id },
      });
    }
  }

  for (const product of products) {
    await prisma.product.upsert({
      where: { id: product.id },
      update: product,
      create: product,
    });
  }

  console.log(`Seeded ${customers.length} customers and ${products.length} products`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());