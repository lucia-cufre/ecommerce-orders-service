import { Router } from "express";
import { listProducts } from "../service/products";

const productsRoute = Router();

productsRoute.get("/", async (_req, res) => {
  const products = await listProducts();

  res.status(200).json(products);
});

export default productsRoute;