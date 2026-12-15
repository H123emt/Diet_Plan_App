import express from "express";
import { adminLogin, getAdminAnalytics, bulkImportFoods } from "../controllers/adminController.js";
import { adminOnly } from "../middlewares/adminMiddleware.js";
import { deleteUser } from "../controllers/userController.js";
import { protect } from "../middlewares/authMiddleware.js";

const router = express.Router();

router.post("/login", adminLogin);
router.get("/analytics", protect, adminOnly, getAdminAnalytics);
router.post("/foods/bulk", protect, adminOnly, bulkImportFoods);
router.delete("/delete/:id",protect, adminOnly, deleteUser);

export default router;
