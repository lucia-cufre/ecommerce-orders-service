import type { Prisma, Product } from "../generated/prisma/client";

export type CustomerWithCoupons = Prisma.CustomerGetPayload<{
  include: { coupons: true };
}>;

export type OrderItemInput = {
  productId: string;
  quantity: number; 
};

export type PricingProduct = Pick<
  Product,
  "id" | "category" | "priceGbpMinor" | "priceEurMinor"
>;

export type PricedLine = {
  productId: string;
  quantity: number;
  unitPriceMinor: number;
  lineTotalMinor: number; // unitPriceMinor × quantity
};

export type PricingResult = {
  lines: PricedLine[];
  subtotalMinor: number;
  discountMinor: number;
  vatRate: number; // 20 or 23
  vatMinor: number;
  totalMinor: number;
};

export class PricingError extends Error {}

const VAT_RATES: Record<CustomerWithCoupons["deliveryCountry"], number> = {
  GB: 20,
  IE: 23,
};

export function calculatePricing(
  customer: CustomerWithCoupons,
  items: OrderItemInput[],
  products: PricingProduct[],
  couponCode?: string,
): PricingResult {
  const vatRate = VAT_RATES[customer.deliveryCountry];

  const lines: PricedLine[] = items.map((item) => {
    const product = products.find((p) => p.id === item.productId);
    if (!product) {
      throw new PricingError(`Product not found: ${item.productId}`);
    }

    const unitPriceMinor =
      customer.orderCurrency === "GBP"
        ? product.priceGbpMinor
        : product.priceEurMinor;

    if (unitPriceMinor === null) {
      throw new PricingError(
        `Product ${product.id} is not available in ${customer.orderCurrency}`,
      );
    }

    return {
      productId: product.id,
      quantity: item.quantity,
      unitPriceMinor,
      lineTotalMinor: unitPriceMinor * item.quantity,
    };
  });

  const subtotalMinor = lines.reduce((acc, line) => acc + line.lineTotalMinor, 0);

  // Discount (0 when there is no coupon)
  let discountMinor = 0;

  if (couponCode) {
    const coupon = customer.coupons.find((c) => c.code === couponCode);
    if (!coupon) {
      throw new PricingError(`Coupon ${couponCode} not found for this customer`);
    }
    if (coupon.expired) {
      throw new PricingError(`Coupon ${couponCode} is expired`);
    }

    const eligibleAmount =
      coupon.category === null
        ? subtotalMinor
        : lines
            .filter((line) => {
              const product = products.find((p) => p.id === line.productId);
              return product?.category === coupon.category;
            })
            .reduce((acc, line) => acc + line.lineTotalMinor, 0);

    if (eligibleAmount === 0) {
      throw new PricingError(
        `Coupon ${coupon.code} only applies to ${coupon.category} products, and this order has none`,
      );
    }

    discountMinor = Math.round((eligibleAmount * coupon.discountPercentage) / 100);
  }

  // VAT on the discounted amount
  const vatMinor = Math.round(((subtotalMinor - discountMinor) * vatRate) / 100);

  const totalMinor = subtotalMinor - discountMinor + vatMinor;

  return {
    lines,
    subtotalMinor,
    discountMinor,
    vatRate,
    vatMinor,
    totalMinor,
  };
}