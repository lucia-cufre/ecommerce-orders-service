// Management endpoints (no authentication in this assessment)

import { request } from "./client";
import type { OrderDetails, OrderList } from "./types";

export type ManagementFilters = {
  paymentStatus?: string; // e.g. "refund_pending" for refunds waiting for approval
  email?: string;
  page?: number;
};

// Every order, with optional filters. Empty filters are left out of the URL.
export const getAllOrders = ({
  paymentStatus,
  email,
  page = 1,
}: ManagementFilters = {}) => {
  const params = new URLSearchParams({ page: String(page) });
  if (paymentStatus) params.set("paymentStatus", paymentStatus);
  if (email) params.set("email", email);
  return request<OrderList>(`/management/orders?${params}`);
};

export const getOrderForManagement = (id: string) =>
  request<OrderDetails>(`/management/orders/${id}`);

export const refundAction = (
  id: string,
  action: "approve" | "reject" | "retry",
) =>
  request<OrderDetails>(`/management/orders/${id}/refund/${action}`, {
    method: "POST",
  });
