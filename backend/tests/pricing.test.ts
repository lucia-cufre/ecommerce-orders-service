import { describe, expect, it } from "vitest";
import {
  calculatePricing,
  PricingError,
} from "../src/orders/service/pricing";
import type { CustomerWithCoupons, PricingProduct } from "../src/orders/service/types";

// ---------- Helpers ----------

type Coupon = CustomerWithCoupons["coupons"][number];

function makeCustomer(overrides: Partial<CustomerWithCoupons> = {}): CustomerWithCoupons {
  return {
    id: "cus_test",
    name: "Test Customer",
    email: "test@example.com",
    deliveryCountry: "GB",
    orderCurrency: "GBP",
    completedOrdersCount: 0,
    abandonedOrdersCount: 0,
    coupons: [],
    ...overrides,
  };
}

function makeCoupon(overrides: Partial<Coupon> = {}): Coupon {
  return {
    id: "cpn_test",
    customerId: "cus_test",
    code: "WELCOME10",
    expired: false,
    discountPercentage: 10,
    category: null,
    ...overrides,
  };
}

const chair: PricingProduct = {
  id: "chair",
  category: "furniture",
  priceGbpMinor: 5000,
  priceEurMinor: 6000,
};

const lamp: PricingProduct = {
  id: "lamp",
  category: null,
  priceGbpMinor: 3000,
  priceEurMinor: 3500,
};

const headphones: PricingProduct = {
  id: "headphones",
  category: "electronics",
  priceGbpMinor: 9999,
  priceEurMinor: 11499,
};

const ukAdapter: PricingProduct = {
  id: "uk-adapter",
  category: "electronics",
  priceGbpMinor: 799,
  priceEurMinor: null,
};

const allProducts = [chair, lamp, headphones, ukAdapter];

const ieCustomer = { deliveryCountry: "IE", orderCurrency: "EUR" } as const;

// ---------- Tests ----------

describe("calculatePricing", () => {
  describe("VAT and currency", () => {
    it("charges 20% VAT in GBP for GB customers", () => {
      const result = calculatePricing(
        makeCustomer(),
        [{ productId: "chair", quantity: 2 }],
        allProducts,
      );

      expect(result.lines).toEqual([
        { productId: "chair", quantity: 2, unitPriceMinor: 5000, lineTotalMinor: 10000 },
      ]);
      expect(result.subtotalMinor).toBe(10000);
      expect(result.discountMinor).toBe(0);
      expect(result.vatRate).toBe(20);
      expect(result.vatMinor).toBe(2000);
      expect(result.totalMinor).toBe(12000);
    });

    it("charges 23% VAT in EUR for IE customers", () => {
      const result = calculatePricing(
        makeCustomer(ieCustomer),
        [{ productId: "chair", quantity: 2 }],
        allProducts,
      );

      expect(result.lines[0]?.unitPriceMinor).toBe(6000);
      expect(result.subtotalMinor).toBe(12000);
      expect(result.vatRate).toBe(23);
      expect(result.vatMinor).toBe(2760);
      expect(result.totalMinor).toBe(14760);
    });

    it("uses the GBP price for a product that has no EUR price", () => {
      const result = calculatePricing(
        makeCustomer(),
        [{ productId: "uk-adapter", quantity: 1 }],
        allProducts,
      );

      expect(result.subtotalMinor).toBe(799);
    });

    it("rejects a product without a price in the customer's currency", () => {
      expect(() =>
        calculatePricing(
          makeCustomer(ieCustomer),
          [{ productId: "uk-adapter", quantity: 1 }],
          allProducts,
        ),
      ).toThrow(PricingError);
    });
  });

  describe("coupons", () => {
    it("applies a general coupon to every line, before VAT", () => {
      const customer = makeCustomer({ coupons: [makeCoupon()] });

      const result = calculatePricing(
        customer,
        [
          { productId: "chair", quantity: 2 },
          { productId: "lamp", quantity: 1 },
        ],
        allProducts,
        "WELCOME10",
      );

      expect(result.subtotalMinor).toBe(13000);
      expect(result.discountMinor).toBe(1300);
      expect(result.vatMinor).toBe(2340); // 20% of 11700
      expect(result.totalMinor).toBe(14040);
    });

    it("applies a category coupon only to lines of that category", () => {
      const customer = makeCustomer({
        coupons: [makeCoupon({ code: "FURNI20", discountPercentage: 20, category: "furniture" })],
      });

      const result = calculatePricing(
        customer,
        [
          { productId: "chair", quantity: 2 },
          { productId: "lamp", quantity: 1 },
        ],
        allProducts,
        "FURNI20",
      );

      expect(result.subtotalMinor).toBe(13000);
      expect(result.discountMinor).toBe(2000); // 20% of the 10000 of chairs only
      expect(result.vatMinor).toBe(2200); // 20% of 11000
      expect(result.totalMinor).toBe(13200);
    });

    it("rejects a category coupon when the order has no products of that category", () => {
      const customer = makeCustomer({
        coupons: [makeCoupon({ code: "TECH15", discountPercentage: 15, category: "electronics" })],
      });

      expect(() =>
        calculatePricing(customer, [{ productId: "chair", quantity: 1 }], allProducts, "TECH15"),
      ).toThrow(/only applies to electronics/);
    });

    it("rejects an expired coupon", () => {
      const customer = makeCustomer({
        coupons: [makeCoupon({ code: "OLD15", expired: true })],
      });

      expect(() =>
        calculatePricing(customer, [{ productId: "chair", quantity: 1 }], allProducts, "OLD15"),
      ).toThrow(/expired/);
    });

    it("rejects a coupon that doesn't belong to the customer", () => {
      const customer = makeCustomer({ coupons: [makeCoupon({ code: "WELCOME10" })] });

      expect(() =>
        calculatePricing(customer, [{ productId: "chair", quantity: 1 }], allProducts, "SOMEONE_ELSES"),
      ).toThrow(/not found/);
    });
  });

  describe("errors", () => {
    it("rejects an item whose product doesn't exist", () => {
      expect(() =>
        calculatePricing(makeCustomer(), [{ productId: "ghost", quantity: 1 }], allProducts),
      ).toThrow(PricingError);
    });
  });

  describe("rounding", () => {
    it("rounds discount and VAT to the nearest minor unit", () => {
      const customer = makeCustomer({
        coupons: [makeCoupon({ code: "SAVE15", discountPercentage: 15 })],
      });

      const result = calculatePricing(
        customer,
        [{ productId: "headphones", quantity: 1 }],
        allProducts,
        "SAVE15",
      );

      expect(result.discountMinor).toBe(1500); // 15% of 9999 = 1499.85
      expect(result.vatMinor).toBe(1700); // 20% of 8499 = 1699.8
      expect(result.totalMinor).toBe(10199);
    });
  });
});