// Customer order endpoints. The customer is identified by their email.

import { request, withEmail } from "./client";
import type { CartItem, OrderDetails, OrderList } from "./types";

export const createOrder = (
  email: string,
  items: CartItem[],
  couponCode?: string,
) =>
  request<{ id: string }>("/orders", {
    method: "POST",
    body: JSON.stringify({ email, items, couponCode: couponCode || undefined }),
  });

export const getMyOrders = (email: string, page = 1) =>
  request<OrderList>(`/orders?${withEmail(email)}&page=${page}`);

export const getMyOrder = (id: string, email: string) =>
  request<OrderDetails>(`/orders/${id}?${withEmail(email)}`);

// 402 is a failed (simulated) payment, not an error: the order is still payable
export const payOrder = (id: string, email: string, success: boolean) =>
  request<{ result: "success" | "failed"; order: OrderDetails }>(
    `/orders/${id}/payments?${withEmail(email)}`,
    { method: "POST", body: JSON.stringify({ success }) },
    [200, 402],
  );

export const requestRefund = (id: string, email: string) =>
  request<OrderDetails>(`/orders/${id}/refund?${withEmail(email)}`, {
    method: "POST",
  });
