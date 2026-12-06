import { Router } from "express";
import ordersRoute from "./orders";
import managementRoute from "./management";

const router = Router();
router.use("/orders", ordersRoute);
router.use("/management", managementRoute);

export default router;