import express from "express";
import { logProgress, getProgressHistory } from "../controllers/progressController.js";
import { protect } from "../middlewares/authMiddleware.js";

const router = express.Router();

router.post("/", protect, logProgress);
router.get("/", protect, getProgressHistory);

export default router;
