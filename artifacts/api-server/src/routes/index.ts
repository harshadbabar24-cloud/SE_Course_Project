import { Router, type IRouter } from "express";
import healthRouter from "./health";
import productsRouter from "./products";
import salesRouter from "./sales";
import analyticsRouter from "./analytics";
import agentRouter from "./agent";

const router: IRouter = Router();

router.use(healthRouter);
router.use(productsRouter);
router.use(salesRouter);
router.use(analyticsRouter);
router.use(agentRouter);

export default router;
