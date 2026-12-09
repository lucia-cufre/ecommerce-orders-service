// Management endpoints (no authentication in this assessment)

import { request } from "./client";
import type { OrderDetails, OrderList } from "./types";

// Optional filter by payment status, e.g. "refund_pending" for refunds waiting for approval
export const getAllOrders = (paymentStatus?: string) =>
  request<OrderList>(
    `/management/orders${paymentStatus ? `?paymentStatus=${encodeURIComponent(paymentStatus)}` : ""}`,
  );

export const getOrderForManagement = (id: string) =>
  request<OrderDetails>(`/management/orders/${id}`);

export const refundAction = (
  id: string,
  action: "approve" | "reject" | "retry",
) =>
  request<OrderDetails>(`/management/orders/${id}/refund/${action}`, {
    method: "POST",
  });
