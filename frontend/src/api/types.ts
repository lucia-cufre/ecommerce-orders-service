// Types of the API responses (they match the backend)

export type Currency = "GBP" | "EUR";

export type Product = {
  id: string;
  name: string;
  shortDescription: string | null;
  category: string | null;
  priceGbpMinor: number | null;
  priceEurMinor: number | null;
  available: boolean;
};

export type OrderSummary = {
  id: string;
  customerEmail?: string; // management only
  productsCount: number;
  totalMinor: number;
  currency: Currency;
  orderStatus: string;
  paymentStatus: string;
  createdAt: string;
};

export type OrderList = {
  data: OrderSummary[];
  pagination: { page: number; pageSize: number; total: number };
};

export type OrderDetails = {
  id: string;
  deliveryCountry: string;
  orderStatus: string;
  paymentStatus: string;
  items: {
    productId: string;
    name: string;
    quantity: number;
    unitPriceMinor: number;
    lineTotalMinor: number;
  }[];
  pricing: {
    currency: Currency;
    couponCode: string | null;
    subtotalMinor: number;
    discountMinor: number;
    vatRate: number;
    vatMinor: number;
    totalMinor: number;
  };
  refund: { status: string; amountMinor: number; requestedAt: string } | null;
  dates: {
    createdAt: string;
    expiresAt: string;
    paidAt: string | null;
    refundedAt: string | null;
  };
  availableActions: string[];
  // management only
  customer?: { id: string; name: string; email: string };
  paymentAttempts?: { status: string; createdAt: string }[];
  confirmationEmail?: {
    status: string;
    attempts: number;
    lastError: string | null;
  } | null;
};

export type CartItem = { productId: string; quantity: number };
