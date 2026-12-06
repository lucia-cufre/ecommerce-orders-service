import { Router } from "express";
import ordersRoute from "./orders";

const router = Router();
router.use("/orders", ordersRoute);

export default router;