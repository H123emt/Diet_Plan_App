import express from "express";
import {
  generateMealPlan,
  getMealPlan,
  getDayMealPlan,
  deleteMealPlan,
  deleteAllMealPlans,
  getAllMealPlans,
  saveCustomMealPlan,
  getSwapOptions,
  swapMealFood,
  getGroceryList,
  getGuestPreviewPlan,
} from "../controllers/mealPlanController.js";
import { protect } from "../middlewares/authMiddleware.js";

const router = express.Router();

// Public guest preview
router.post("/guest-preview", getGuestPreviewPlan);

// Generate meal plan
router.post("/generate", protect, generateMealPlan);

// Save custom meal plan
router.post("/custom", protect, saveCustomMealPlan);

// Swap food in meal plan
router.get("/swap-options", protect, getSwapOptions);
router.patch("/swap", protect, swapMealFood);

// Grocery list for a meal plan
router.get("/grocery-list", protect, getGroceryList);

// Get all meal plans for user
router.get("/all", protect, getAllMealPlans);

// Get meal plan for a week
router.get("/", protect, getMealPlan);

// Get meal plan for a specific day
router.get("/day", protect, getDayMealPlan);

// Delete all meal plans for user
router.delete("/all", protect, deleteAllMealPlans);

// Delete meal plan
router.delete("/", protect, deleteMealPlan);

export default router;

