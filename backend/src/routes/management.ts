import { Router } from "express";
import { NotFoundError } from "../lib/errors";
import {
  listOrdersDataSchema,
  orderIdSchema,
  validationErrorDetails,
} from "../service/orders/utils/schemas";
import {
  getAllOrdersForManagement,
  getOrderForManagement,
} from "../service/orders/management";
import {
  approveRefund,
  rejectRefund,
  retryRefund,
} from "../service/orders/refund";

// No authentication in this assessment.
// In production, these routes would require admin authentication.
const managementRoute = Router();

// All orders, with optional filters (email, paymentStatus, page, pageSize)
managementRoute.get("/orders", async (req, res) => {
  const query = listOrdersDataSchema.safeParse(req.query);
  if (!query.success) {
    res
      .status(400)
      .json({
        error: "Invalid query",
        details: validationErrorDetails(query.error),
      });
    return;
  }

  const orders = await getAllOrdersForManagement(query.data);

  res.status(200).json(orders);
});

// Any order, with internal details (customer, payment attempts, confirmation email)
managementRoute.get("/orders/:id", async (req, res) => {
  const id = orderIdSchema.safeParse(req.params.id);
  if (!id.success) {
    throw new NotFoundError(`Order not found: ${req.params.id}`);
  }
  const orderById = await getOrderForManagement(id.data);

  res.status(200).json(orderById);
});

// Approve a requested refund
managementRoute.post("/orders/:id/refund/approve", async (req, res) => {
  const id = orderIdSchema.safeParse(req.params.id);
  if (!id.success) {
    throw new NotFoundError(`Order not found: ${req.params.id}`);
  }

  const approvedOrder = await approveRefund(id.data);
  res.status(200).json(approvedOrder);
});

// Reject a requested refund
managementRoute.post("/orders/:id/refund/reject", async (req, res) => {
  const id = orderIdSchema.safeParse(req.params.id);
  if (!id.success) {
    throw new NotFoundError(`Order not found: ${req.params.id}`);
  }

  const rejectedOrder = await rejectRefund(id.data);
  res.status(200).json(rejectedOrder);
});

managementRoute.post("/orders/:id/refund/retry", async (req, res) => {
  const id = orderIdSchema.safeParse(req.params.id);
  if (!id.success) {
    throw new NotFoundError(`Order not found: ${req.params.id}`);
  }

  const retryOrderRefund = await retryRefund(id.data);
  res.status(200).json(retryOrderRefund);
});

export default managementRoute;
