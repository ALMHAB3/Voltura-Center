import { Router, type IRouter } from "express";
import healthRouter from "./health";
import productsRouter from "./products";
import taxonomyRouter from "./taxonomy";
import ordersRouter from "./orders";
import adminRouter from "./admin";
import seoRouter from "./seo";
import storageRouter from "./storage";
import adminAccessRouter from "./admin-access";
import announcementsRouter from "./announcements";
import heroRouter from "./hero";

const router: IRouter = Router();

router.use(healthRouter);
router.use(productsRouter);
router.use(taxonomyRouter);
router.use(ordersRouter);
router.use(adminRouter);
router.use(seoRouter);
router.use(storageRouter);
router.use(adminAccessRouter);
router.use(announcementsRouter);
router.use(heroRouter);

export default router;
