import { Router } from "express";
import {
  createOrder,
  getCustomerOrder,
  getCustomerOrders,
} from "../service/orders/customer";
import {
  createOrderSchema,
  customerEmailSchema,
  customerOrdersDataSchema,
  orderIdSchema,
  validationErrorDetails,
} from "../service/orders/utils/schemas";
import { NotFoundError } from "../lib/errors";
import { payOrder } from "../service/orders/payment";
import { paymentBodySchema } from "../service/orders/utils/schemas";
import { requestRefund } from "../service/orders/refund";

const ordersRoute = Router();

ordersRoute.post("/", async (req, res) => {
  const result = createOrderSchema.safeParse(req.body);
  if (!result.success) {
    res
      .status(400)
      .json({ error: "Invalid request", details: validationErrorDetails(result.error) });
    return;
  }

  const order = await createOrder(
    result.data.email,
    result.data.items,
    result.data.couponCode,
  );

  res.status(201).json(order);
});

ordersRoute.post("/:id/payments", async (req, res) => {
  const query = customerEmailSchema.safeParse(req.query);
  if (!query.success) {
    res
      .status(400)
      .json({ error: "Email is required", details: validationErrorDetails(query.error) });
    return;
  }

  const id = orderIdSchema.safeParse(req.params.id);
  if (!id.success) {
    throw new NotFoundError(`Order not found: ${req.params.id}`);
  }

  const body = paymentBodySchema.safeParse(req.body);
  if (!body.success) {
    res
      .status(400)
      .json({ error: "Invalid request", details: validationErrorDetails(body.error) });
    return;
  }

  const result = await payOrder(id.data, query.data.email, body.data.success);
  const order = await getCustomerOrder(id.data, query.data.email);

  // 402 Payment Required for a failed attempt; the order is still payable
  res.status(result === "success" ? 200 : 402).json({ result, order });
});

ordersRoute.post("/:id/refund", async (req, res) => {
  const query = customerEmailSchema.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: "Email is required", details: validationErrorDetails(query.error) });
    return;
  }

  const id = orderIdSchema.safeParse(req.params.id);
  if (!id.success) {
    throw new NotFoundError(`Order not found: ${req.params.id}`);
  }

  await requestRefund(id.data, query.data.email);
  const order = await getCustomerOrder(id.data, query.data.email);
  
  res.status(200).json(order);
});

ordersRoute.get("/", async (req, res) => {
  const query = customerOrdersDataSchema.safeParse(req.query);
  if (!query.success) {
    res
      .status(400)
      .json({ error: "Invalid query", details: validationErrorDetails(query.error) });
    return;
  }

  const orders = await getCustomerOrders(query.data.email, query.data);

  res.status(200).json(orders);
});

ordersRoute.get("/:id", async (req, res) => {
  const query = customerEmailSchema.safeParse(req.query);
  if (!query.success) {
    res
      .status(400)
      .json({ error: "Email is required", details: validationErrorDetails(query.error) });
    return;
  }

  const id = orderIdSchema.safeParse(req.params.id);
  if (!id.success) {
    throw new NotFoundError(`Order not found: ${req.params.id}`);
  }

  const order = await getCustomerOrder(id.data, query.data.email);

  res.status(200).json(order);
});

export default ordersRoute;
