// Management endpoints (no authentication in this assessment)

import { request } from "./client";
import type { OrderDetails, OrderList } from "./types";

export const getAllOrders = () => request<OrderList>("/management/orders");

export const getOrderForManagement = (id: string) =>
  request<OrderDetails>(`/management/orders/${id}`);

export const refundAction = (id: string, action: "approve" | "reject" | "retry") =>
  request<OrderDetails>(`/management/orders/${id}/refund/${action}`, { method: "POST" });
