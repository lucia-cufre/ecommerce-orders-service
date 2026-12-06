import { Router, type Request, type Response } from "express";
import { createOrder } from "../service/orders";
import { createOrderSchema } from "../service/orders/schemas";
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

export default ordersRoute;
