import { Router } from "express";
import ordersRoute from "./orders";
import managementRoute from "./management";
import productsRoute from "./products";

const router = Router();
router.use("/orders", ordersRoute);
router.use("/management", managementRoute);
router.use("/products", productsRoute);

export default router;