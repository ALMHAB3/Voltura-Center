import { Router, type IRouter } from "express";
import healthRouter from "./health";
import productsRouter from "./products";
import taxonomyRouter from "./taxonomy";
import ordersRouter from "./orders";
import adminRouter from "./admin";
import seoRouter from "./seo";
import accountRouter from "./account";
import storageRouter from "./storage";
import deliveryRouter from "./delivery";
import adminAccessRouter from "./admin-access";

const router: IRouter = Router();

router.use(healthRouter);
router.use(productsRouter);
router.use(taxonomyRouter);
router.use(ordersRouter);
router.use(adminRouter);
router.use(seoRouter);
router.use(accountRouter);
router.use(storageRouter);
router.use(deliveryRouter);
router.use(adminAccessRouter);

export default router;
