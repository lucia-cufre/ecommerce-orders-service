import { Router } from "express";
import { createOrder, getCustomerOrder, getCustomerOrders } from "../service/orders/customer";
import {
  createOrderSchema,
  customerEmailSchema,
  customerOrdersDataSchema,
  orderIdSchema,
} from "../service/orders/utils/schemas";
import { NotFoundError } from "../lib/errors";

const ordersRoute = Router();

ordersRoute.post("/", async (req, res) => {
  const result = createOrderSchema.safeParse(req.body);
  if (!result.success) {
    res
      .status(400)
      .json({ error: "Invalid request", details: result.error.flatten() });
    return;
  }

  const order = await createOrder(
    result.data.email,
    result.data.items,
    result.data.couponCode,
  );

  res.status(201).json(order);
});

ordersRoute.get("/", async (req, res) => {
  const query = customerOrdersDataSchema.safeParse(req.query);
  if (!query.success) {
    res
      .status(400)
      .json({ error: "Invalid query", details: query.error.flatten() });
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
      .json({ error: "Email is required", details: query.error.flatten() });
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
