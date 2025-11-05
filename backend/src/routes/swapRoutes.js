import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import { getSwappableSlots, createSwapRequest, respondToSwap, listRequests } from "../controllers/swapController.js";

const router = express.Router();

router.get("/swappable-slots", authMiddleware, getSwappableSlots);
router.post("/swap-request", authMiddleware, createSwapRequest);
router.post("/swap-response/:requestId", authMiddleware, respondToSwap);
router.get("/swap-requests", authMiddleware, listRequests);

export default router;
