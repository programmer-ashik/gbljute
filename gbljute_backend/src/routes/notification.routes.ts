import { Router } from "express";
import { unsubscribeFromEmails } from "../controllers/notification.controller.js";

const router = Router();

router.get("/unsubscribe", unsubscribeFromEmails);

export default router;
