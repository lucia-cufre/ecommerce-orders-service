import { Router, type Request, type Response } from "express";
import { createOrder, getCustomerOrder } from "../service/orders/customer";
import {
  createOrderSchema,
  customerOrdersDataSchema,
  orderIdSchema,
} from "../service/orders/utils/schemas";
import { NotFoundError } from "../lib/errors";
import { getAllOrdersForManagement } from "../service/orders/management";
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

  const ordersByCustomer = await getAllOrdersForManagement(query.data);
  res.status(200).json(ordersByCustomer);
});

ordersRoute.get("/:id", async (req, res) => {
  const query = customerOrdersDataSchema.safeParse(req.query);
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
