import MealPlan from "../models/mealPlanModel.js";
import Food from "../models/foodModel.js";
import User from "../models/userModel.js";
import AvoidFood from "../models/avoidFoodModel.js";

// Helper function to calculate daily nutritional requirements using Mifflin-St Jeor BMR & TDEE
export const calculateDailyRequirements = (user, planType) => {
  const weight = Number(user?.weight) || 70;
  const height = Number(user?.height) || 170;
  const age = Number(user?.age) || 28;
  const gender = user?.gender || "male";

  let bmr = 10 * weight + 6.25 * height - 5 * age;
  if (gender === "male") bmr += 5;
  else if (gender === "female") bmr -= 161;
  else bmr -= 78;

  const activityMultipliers = {
    sedentary: 1.2,
    light: 1.375,
    moderate: 1.55,
    active: 1.725,
    very_active: 1.9,
  };
  const multiplier = activityMultipliers[user?.activityLevel] || 1.55;
  const tdee = bmr * multiplier;

  let targetCalories = tdee;
  let proteinPerKg = 1.4;
  let carbRatio = 0.5;
  let fatRatio = 0.275;

  if (planType === "weight-loss") {
    targetCalories = Math.max(1200, tdee - 450);
    proteinPerKg = 1.9;
    carbRatio = 0.425;
    fatRatio = 0.225;
  } else if (planType === "weight-gain") {
    targetCalories = tdee + 400;
    proteinPerKg = 2.1;
    carbRatio = 0.55;
    fatRatio = 0.25;
  }

  if (user?.dietaryStyle === "keto") {
    carbRatio = 0.1;
    fatRatio = 0.65;
  } else if (user?.dietaryStyle === "high-protein") {
    proteinPerKg = Math.max(proteinPerKg, 2.2);
  }

  const targetProtein = Math.round(proteinPerKg * weight);
  const targetCarbs = Math.round((targetCalories * carbRatio) / 4);
  const targetFats = Math.round((targetCalories * fatRatio) / 9);

  return {
    bmr: Math.round(bmr),
    tdee: Math.round(tdee),
    calories: Math.round(targetCalories),
    protein: targetProtein,
    carbs: targetCarbs,
    fats: targetFats,
  };
};

// Helper function to populate meals with food details
const populateMeals = async (meals) => {
  const daysOfWeek = [
    "monday",
    "tuesday",
    "wednesday",
    "thursday",
    "friday",
    "saturday",
    "sunday",
  ];

  const populatedMeals = {};

  for (const day of daysOfWeek) {
    if (!meals[day]) continue;

    const dayMeals = { ...meals[day] };
    const mealTypes = ["breakfast", "lunch", "snack", "dinner"];

    for (const mealType of mealTypes) {
      if (dayMeals[mealType] && Array.isArray(dayMeals[mealType])) {
        dayMeals[mealType] = await Promise.all(
          dayMeals[mealType].map(async (item) => {
            if (item.foodId) {
              const food = await Food.findById(item.foodId).populate(
                "diseases",
                "name"
              );
              return {
                ...item,
                foodId: food,
              };
            }
            return item;
          })
        );
      }
    }

    populatedMeals[day] = dayMeals;
  }

  return populatedMeals;
};

// Helper function to filter foods strictly based on user constraints
const filterFoodsForUser = async (foods, user, avoidFoodIds, diseaseIds) => {
  const userAllergies = (user?.allergies || []).map((a) => a.toLowerCase());

  const filtered = foods.filter((food) => {
    // Strict food type preference
    if (user?.foodType === "veg" && food.type !== "veg") {
      return false;
    }
    if (user?.foodType === "eggetarian" && food.type === "non-veg") {
      return false;
    }

    // Strict avoid list
    if (avoidFoodIds.includes(food._id.toString())) {
      return false;
    }

    // Strict avoid-for-disease check
    const avoidDiseaseIds = (food.avoidForDiseases || []).map((d) =>
      d._id ? d._id.toString() : d.toString()
    );
    if (diseaseIds.some((id) => avoidDiseaseIds.includes(id.toString()))) {
      return false;
    }

    // Strict allergen check
    if (userAllergies.length > 0 && Array.isArray(food.allergens)) {
      const foodAllergens = food.allergens.map((a) => a.toLowerCase());
      if (userAllergies.some((a) => foodAllergens.includes(a))) {
        return false;
      }
    }

    return true;
  });

  // Prioritize foods recommended for user's diseases
  if (diseaseIds.length > 0) {
    filtered.sort((a, b) => {
      const aRec = (a.recommendedForDiseases || []).some((d) =>
        diseaseIds.includes(d._id ? d._id.toString() : d.toString())
      );
      const bRec = (b.recommendedForDiseases || []).some((d) =>
        diseaseIds.includes(d._id ? d._id.toString() : d.toString())
      );
      return (bRec ? 1 : 0) - (aRec ? 1 : 0);
    });
  }

  return filtered;
};

// Helper function to select foods for a meal based on nutritional goals & budget
const selectFoodsForMeal = (
  availableFoods,
  mealType,
  remainingCalories,
  remainingProtein,
  remainingCarbs,
  remainingFats,
  planType,
  mealBudget = null
) => {
  const selectedFoods = [];
  let currentCalories = 0;
  let currentProtein = 0;
  let currentCost = 0;

  // Filter foods by best_time
  const mealTimeMap = {
    breakfast: ["breakfast", "morning"],
    lunch: ["lunch", "afternoon"],
    snack: ["snack", "evening"],
    dinner: ["dinner", "night"],
  };

  const timeKeywords = mealTimeMap[mealType] || [];
  let mealFoods = availableFoods.filter((food) => {
    if (!food.best_time || food.best_time.length === 0) return true;
    return food.best_time.some((time) =>
      timeKeywords.some((keyword) =>
        time.toLowerCase().includes(keyword.toLowerCase())
      )
    );
  });

  // If no foods match the time, use all available foods
  if (mealFoods.length === 0) {
    mealFoods = availableFoods;
  }

  // Shuffle for variety
  mealFoods = mealFoods.sort(() => Math.random() - 0.5);

  // Calculate target for this meal (distribute daily requirements across 4 meals)
  let mealCalorieTarget, mealProteinTarget, mealCarbTarget, mealFatTarget;

  // Adjust for meal type
  if (mealType === "breakfast") {
    // Breakfast: higher carbs, moderate protein
    mealCalorieTarget = remainingCalories * 0.25;
    mealProteinTarget = remainingProtein * 0.2;
    mealCarbTarget = remainingCarbs * 0.3;
    mealFatTarget = remainingFats * 0.2;
  } else if (mealType === "lunch") {
    // Lunch: balanced
    mealCalorieTarget = remainingCalories * 0.35;
    mealProteinTarget = remainingProtein * 0.35;
    mealCarbTarget = remainingCarbs * 0.35;
    mealFatTarget = remainingFats * 0.35;
  } else if (mealType === "snack") {
    // Snack: lighter
    mealCalorieTarget = remainingCalories * 0.15;
    mealProteinTarget = remainingProtein * 0.15;
    mealCarbTarget = remainingCarbs * 0.15;
    mealFatTarget = remainingFats * 0.15;
  } else if (mealType === "dinner") {
    // Dinner: higher protein, lower carbs
    mealCalorieTarget = remainingCalories * 0.25;
    mealProteinTarget = remainingProtein * 0.3;
    mealCarbTarget = remainingCarbs * 0.2;
    mealFatTarget = remainingFats * 0.3;
  } else {
    // Default: equal distribution
    mealCalorieTarget = remainingCalories * 0.25;
    mealProteinTarget = remainingProtein * 0.25;
    mealCarbTarget = remainingCarbs * 0.25;
    mealFatTarget = remainingFats * 0.25;
  }

  // Select foods
  for (const food of mealFoods) {
    if (selectedFoods.length >= 3) break; // Max 3 foods per meal

    const foodCalories = food.nutrients?.calories || 0;
    const foodProtein = food.nutrients?.protein || 0;
    const foodPrice = Number(food.price) || 0;

    const withinBudget =
      !mealBudget || currentCost + foodPrice <= mealBudget * 1.15;

    // Check if adding this food would exceed targets or budget
    if (
      withinBudget &&
      currentCalories + foodCalories <= mealCalorieTarget * 1.2 &&
      currentProtein + foodProtein <= mealProteinTarget * 1.3
    ) {
      selectedFoods.push({
        foodId: food._id,
        quantity: 1,
      });
      currentCalories += foodCalories;
      currentProtein += foodProtein;
      currentCost += foodPrice;
    }
  }

  // If no foods selected, add the most affordable matching food so meal is not empty
  if (selectedFoods.length === 0 && mealFoods.length > 0) {
    const fallbackSorted = mealBudget
      ? [...mealFoods].sort((a, b) => (a.price || 0) - (b.price || 0))
      : mealFoods;
    selectedFoods.push({
      foodId: fallbackSorted[0]._id,
      quantity: 1,
    });
  }

  return selectedFoods;
};

// Generate meal plan for selected duration (weekly, monthly, quarterly, annually)
export const generateMealPlan = async (req, res) => {
  try {
    const userId = req.user.id;
    const {
      planType,
      weekStartDate,
      onlySpecificFoods,
      specificFoodIds,
      duration = "weekly",
    } = req.body;

    const durationWeeksMap = {
      weekly: 1,
      monthly: 4,
      quarterly: 12,
      annually: 52,
    };
    const safeDuration = durationWeeksMap[duration] ? duration : "weekly";
    const weeksCount = durationWeeksMap[safeDuration];

    // Validate plan type
    if (
      !["weight-loss", "weight-gain", "normal-diet"].includes(planType)
    ) {
      return res
        .status(400)
        .json({ success: false, msg: "Invalid plan type" });
    }

    // Get user with populated data
    const user = await User.findById(userId)
      .populate("avoidFood", "_id")
      .populate("disease", "_id");

    if (!user) {
      return res.status(404).json({ success: false, msg: "User not found" });
    }

    // Get user's avoid foods
    const avoidFoodDoc = await AvoidFood.findOne({ userId }).populate(
      "foods",
      "_id"
    );
    const avoidFoodIds =
      avoidFoodDoc?.foods?.map((f) => f._id.toString()) ||
      user.avoidFood?.map((f) => f._id.toString()) ||
      [];
    const diseaseIds = user.disease?.map((d) => d._id.toString()) || [];

    // Calculate daily nutritional requirements
    const dailyRequirements = calculateDailyRequirements(user, planType);

    // Get all foods
    const totalFoodsCount = await Food.countDocuments();
    let allFoods = await Food.find().populate("diseases", "_id name");

    console.log(`Total foods in database: ${totalFoodsCount}`);
    console.log(`User foodType: ${user.foodType || "not set"}`);
    console.log(`Avoid foods count: ${avoidFoodIds.length}`);
    console.log(`Diseases count: ${diseaseIds.length}`);

    // Filter foods based on user constraints
    allFoods = await filterFoodsForUser(
      allFoods,
      user,
      avoidFoodIds,
      diseaseIds
    );

    console.log(`Foods after initial filtering: ${allFoods.length}`);

    // If user wants only specific foods, filter to those
    if (onlySpecificFoods && specificFoodIds && specificFoodIds.length > 0) {
      allFoods = allFoods.filter((food) =>
        specificFoodIds.includes(food._id.toString())
      );
      console.log(`Foods after specific foods filter: ${allFoods.length}`);
    }

    // If no foods match strict user constraints, return a clear error (never silently drop veg/allergy/disease rules)
    if (allFoods.length === 0) {
      return res.status(400).json({
        success: false,
        msg: "No foods match your dietary preference, allergies, disease restrictions, and avoid list.",
        details: {
          totalFoods: totalFoodsCount,
          avoidFoodCount: avoidFoodIds.length,
          diseaseCount: diseaseIds.length,
          foodType: user.foodType || "not set",
          suggestion:
            "Try adjusting your avoid foods list or ask an admin to add more matching foods.",
        },
      });
    }

    // Calculate week start date
    const startDate = weekStartDate
      ? new Date(weekStartDate)
      : new Date();
    startDate.setHours(0, 0, 0, 0);

    const endDate = new Date(startDate);
    endDate.setDate(endDate.getDate() + weeksCount * 7 - 1);
    const planGroupId = `${userId}_${planType}_${Date.now()}`;
    const dailyBudget = user.dailyBudget ? Number(user.dailyBudget) : null;

    const daysOfWeek = [
      "monday",
      "tuesday",
      "wednesday",
      "thursday",
      "friday",
      "saturday",
      "sunday",
    ];

    const buildWeekMeals = () => {
      const weekMeals = {};
      for (let i = 0; i < 7; i++) {
        const dayName = daysOfWeek[i];
        const shuffledFoods = [...allFoods].sort(() => Math.random() - 0.5);
        weekMeals[dayName] = {
          breakfast: selectFoodsForMeal(
            shuffledFoods,
            "breakfast",
            dailyRequirements.calories,
            dailyRequirements.protein,
            dailyRequirements.carbs,
            dailyRequirements.fats,
            planType,
            dailyBudget ? dailyBudget * 0.25 : null
          ),
          lunch: selectFoodsForMeal(
            shuffledFoods,
            "lunch",
            dailyRequirements.calories,
            dailyRequirements.protein,
            dailyRequirements.carbs,
            dailyRequirements.fats,
            planType,
            dailyBudget ? dailyBudget * 0.35 : null
          ),
          snack: selectFoodsForMeal(
            shuffledFoods,
            "snack",
            dailyRequirements.calories,
            dailyRequirements.protein,
            dailyRequirements.carbs,
            dailyRequirements.fats,
            planType,
            dailyBudget ? dailyBudget * 0.15 : null
          ),
          dinner: selectFoodsForMeal(
            shuffledFoods,
            "dinner",
            dailyRequirements.calories,
            dailyRequirements.protein,
            dailyRequirements.carbs,
            dailyRequirements.fats,
            planType,
            dailyBudget ? dailyBudget * 0.25 : null
          ),
        };
      }
      return weekMeals;
    };

    const bulkOps = [];
    for (let w = 0; w < weeksCount; w++) {
      const currentWeekStart = new Date(startDate);
      currentWeekStart.setDate(currentWeekStart.getDate() + w * 7);
      const weekMeals = buildWeekMeals();

      bulkOps.push({
        updateOne: {
          filter: { userId, planType, weekStartDate: currentWeekStart },
          update: {
            $set: {
              meals: weekMeals,
              duration: safeDuration,
              weeksCount,
              endDate,
              planGroupId,
              onlySpecificFoods: onlySpecificFoods || false,
              specificFoodIds: specificFoodIds || [],
            },
          },
          upsert: true,
        },
      });
    }

    await MealPlan.bulkWrite(bulkOps);

    const mealPlan = await MealPlan.findOne({
      userId,
      planType,
      weekStartDate: startDate,
    });

    // Populate food details manually
    const populatedMeals = await populateMeals(mealPlan.meals);
    mealPlan.meals = populatedMeals;

    // Populate specificFoodIds if they exist
    if (mealPlan.specificFoodIds && mealPlan.specificFoodIds.length > 0) {
      mealPlan.specificFoodIds = await Food.find({
        _id: { $in: mealPlan.specificFoodIds },
      }).select("name image nutrients");
    }

    res.status(200).json({
      success: true,
      data: mealPlan,
      duration: safeDuration,
      weeksCount,
      endDate,
      dailyRequirements,
    });
  } catch (error) {
    console.error("Error generating meal plan:", error);
    res.status(500).json({ success: false, msg: error.message });
  }
};

// Get all meal plans for a user
export const getAllMealPlans = async (req, res) => {
  try {
    const userId = req.user.id;

    const rawPlans = await MealPlan.find({ userId })
      .sort({ weekStartDate: 1 })
      .select("planType weekStartDate duration weeksCount endDate planGroupId createdAt");

    // Group multi-week plans by planGroupId so 1 Monthly/Quarterly/Annual plan = 1 card
    const groupedMap = new Map();
    for (const plan of rawPlans) {
      const key = plan.planGroupId || plan._id.toString();
      if (!groupedMap.has(key)) {
        groupedMap.set(key, plan);
      }
    }

    const mealPlans = Array.from(groupedMap.values()).sort(
      (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
    );

    res.status(200).json({
      success: true,
      data: mealPlans,
    });
  } catch (error) {
    console.error("Error getting all meal plans:", error);
    res.status(500).json({ success: false, msg: error.message });
  }
};

// Get meal plan for a user
export const getMealPlan = async (req, res) => {
  try {
    const userId = req.user.id;
    const { planType, weekStartDate } = req.query;

    const startDate = weekStartDate
      ? new Date(weekStartDate)
      : new Date();
    startDate.setHours(0, 0, 0, 0);

    const mealPlan = await MealPlan.findOne({
      userId,
      planType,
      weekStartDate: startDate,
    });

    if (!mealPlan) {
      return res.status(404).json({
        success: false,
        msg: "Meal plan not found. Please generate one first.",
      });
    }

    // Populate food details manually
    const populatedMeals = await populateMeals(mealPlan.meals);
    mealPlan.meals = populatedMeals;

    // Populate specificFoodIds if they exist
    if (mealPlan.specificFoodIds && mealPlan.specificFoodIds.length > 0) {
      mealPlan.specificFoodIds = await Food.find({
        _id: { $in: mealPlan.specificFoodIds },
      }).select("name image nutrients");
    }

    res.status(200).json({ success: true, data: mealPlan });
  } catch (error) {
    console.error("Error getting meal plan:", error);
    res.status(500).json({ success: false, msg: error.message });
  }
};

// Delete meal plan
export const deleteMealPlan = async (req, res) => {
  try {
    const userId = req.user.id;
    const { planType, weekStartDate, planGroupId } = req.body;

    if (planGroupId) {
      const result = await MealPlan.deleteMany({ userId, planGroupId });
      if (result.deletedCount === 0) {
        return res.status(404).json({ success: false, msg: "Meal plan not found" });
      }
      return res.status(200).json({
        success: true,
        msg: "Meal plan cycle deleted successfully",
      });
    }

    const startDate = weekStartDate
      ? new Date(weekStartDate)
      : new Date();
    startDate.setHours(0, 0, 0, 0);

    const mealPlan = await MealPlan.findOneAndDelete({
      userId,
      planType,
      weekStartDate: startDate,
    });

    if (!mealPlan) {
      return res.status(404).json({
        success: false,
        msg: "Meal plan not found",
      });
    }

    res.status(200).json({
      success: true,
      msg: "Meal plan deleted successfully",
    });
  } catch (error) {
    console.error("Error deleting meal plan:", error);
    res.status(500).json({ success: false, msg: error.message });
  }
};

// Delete all meal plans for the authenticated user
export const deleteAllMealPlans = async (req, res) => {
  try {
    const userId = req.user.id;
    const result = await MealPlan.deleteMany({ userId });

    res.status(200).json({
      success: true,
      deletedCount: result.deletedCount,
      msg: "All meal plans deleted successfully",
    });
  } catch (error) {
    console.error("Error deleting all meal plans:", error);
    res.status(500).json({ success: false, msg: error.message });
  }
};

// Get meal plan for a specific day
export const getDayMealPlan = async (req, res) => {
  try {
    const userId = req.user.id;
    const { planType, day, weekStartDate } = req.query;

    const startDate = weekStartDate
      ? new Date(weekStartDate)
      : new Date();
    startDate.setHours(0, 0, 0, 0);

    const mealPlan = await MealPlan.findOne({
      userId,
      planType,
      weekStartDate: startDate,
    });

    if (!mealPlan) {
      return res.status(404).json({
        success: false,
        msg: "Meal plan not found. Please generate one first.",
      });
    }

    const dayMeals = mealPlan.meals[day.toLowerCase()];
    if (!dayMeals) {
      return res.status(404).json({
        success: false,
        msg: "Day not found in meal plan",
      });
    }

    // Populate food details for this day
    const mealTypes = ["breakfast", "lunch", "snack", "dinner"];
    const populatedDayMeals = { ...dayMeals };

    for (const mealType of mealTypes) {
      if (populatedDayMeals[mealType] && Array.isArray(populatedDayMeals[mealType])) {
        populatedDayMeals[mealType] = await Promise.all(
          populatedDayMeals[mealType].map(async (item) => {
            if (item.foodId) {
              const food = await Food.findById(item.foodId).populate(
                "diseases",
                "name"
              );
              return {
                ...item,
                foodId: food,
              };
            }
            return item;
          })
        );
      }
    }

    res.status(200).json({ success: true, data: populatedDayMeals });
  } catch (error) {
    console.error("Error getting day meal plan:", error);
    res.status(500).json({ success: false, msg: error.message });
  }
};

// Save a custom user-built meal plan
export const saveCustomMealPlan = async (req, res) => {
  try {
    const userId = req.user.id;
    const { weekStartDate, meals } = req.body;

    if (!meals) {
      return res.status(400).json({ success: false, msg: "Meals data is required" });
    }

    const startDate = weekStartDate ? new Date(weekStartDate) : new Date();
    startDate.setHours(0, 0, 0, 0);

    let mealPlan = await MealPlan.findOne({
      userId,
      planType: "custom",
      weekStartDate: startDate,
    });

    if (mealPlan) {
      mealPlan.meals = meals;
      await mealPlan.save();
    } else {
      mealPlan = await MealPlan.create({
        userId,
        planType: "custom",
        weekStartDate: startDate,
        meals,
      });
    }

    const populatedMeals = await populateMeals(mealPlan.meals);
    mealPlan.meals = populatedMeals;

    res.status(200).json({ success: true, data: mealPlan });
  } catch (error) {
    console.error("Error saving custom meal plan:", error);
    res.status(500).json({ success: false, msg: error.message });
  }
};

// Get swap options for a specific food in a meal
export const getSwapOptions = async (req, res) => {
  try {
    const userId = req.user.id;
    const { foodId, mealType } = req.query;

    const user = await User.findById(userId).populate("avoidFood", "_id").populate("disease", "_id");
    const avoidFoodDoc = await AvoidFood.findOne({ userId }).populate("foods", "_id");
    const avoidFoodIds =
      avoidFoodDoc?.foods?.map((f) => f._id.toString()) ||
      user?.avoidFood?.map((f) => f._id.toString()) ||
      [];
    const diseaseIds = user?.disease?.map((d) => d._id.toString()) || [];

    const currentFood = foodId ? await Food.findById(foodId) : null;
    const targetCalories = currentFood?.nutrients?.calories || 300;

    let allFoods = await Food.find().populate("diseases", "_id name");
    allFoods = await filterFoodsForUser(allFoods, user, avoidFoodIds, diseaseIds);

    const mealTimeMap = {
      breakfast: ["breakfast", "morning"],
      lunch: ["lunch", "afternoon"],
      snack: ["snack", "evening"],
      dinner: ["dinner", "night"],
    };
    const keywords = mealTimeMap[mealType] || [];

    let candidates = allFoods.filter((f) => f._id.toString() !== foodId);
    const timeMatched = candidates.filter(
      (f) =>
        !f.best_time?.length ||
        f.best_time.some((t) => keywords.some((k) => t.toLowerCase().includes(k)))
    );
    if (timeMatched.length > 0) candidates = timeMatched;

    candidates.sort(
      (a, b) =>
        Math.abs((a.nutrients?.calories || 0) - targetCalories) -
        Math.abs((b.nutrients?.calories || 0) - targetCalories)
    );

    res.status(200).json({ success: true, data: candidates.slice(0, 6) });
  } catch (error) {
    console.error("Error getting swap options:", error);
    res.status(500).json({ success: false, msg: error.message });
  }
};

// Swap a dish in a specific day and mealType
export const swapMealFood = async (req, res) => {
  try {
    const userId = req.user.id;
    const { planType, weekStartDate, day, mealType, oldFoodId, newFoodId } = req.body;

    const startDate = weekStartDate ? new Date(weekStartDate) : new Date();
    startDate.setHours(0, 0, 0, 0);

    const mealPlan = await MealPlan.findOne({
      userId,
      planType,
      weekStartDate: startDate,
    });

    if (!mealPlan) {
      return res.status(404).json({ success: false, msg: "Meal plan not found" });
    }

    const dayKey = day.toLowerCase();
    const list = mealPlan.meals?.[dayKey]?.[mealType];
    if (!Array.isArray(list)) {
      return res.status(400).json({ success: false, msg: "Invalid day or mealType" });
    }

    const idx = list.findIndex((item) => item.foodId.toString() === oldFoodId);
    if (idx === -1) {
      return res.status(404).json({ success: false, msg: "Food item not found in meal" });
    }

    list[idx].foodId = newFoodId;
    mealPlan.markModified("meals");
    await mealPlan.save();

    const populated = await populateMeals(mealPlan.meals);
    res.status(200).json({ success: true, data: populated[dayKey] });
  } catch (error) {
    console.error("Error swapping meal food:", error);
    res.status(500).json({ success: false, msg: error.message });
  }
};

// Generate weekly grocery list from meal plan
export const getGroceryList = async (req, res) => {
  try {
    const userId = req.user.id;
    const { planType, weekStartDate } = req.query;

    const startDate = weekStartDate ? new Date(weekStartDate) : new Date();
    startDate.setHours(0, 0, 0, 0);

    const mealPlan = await MealPlan.findOne({
      userId,
      planType,
      weekStartDate: startDate,
    });

    if (!mealPlan) {
      return res.status(404).json({ success: false, msg: "Meal plan not found" });
    }

    const counts = new Map();
    const days = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
    const mealTypes = ["breakfast", "lunch", "snack", "dinner"];

    for (const day of days) {
      for (const mealType of mealTypes) {
        const items = mealPlan.meals?.[day]?.[mealType] || [];
        for (const item of items) {
          if (!item.foodId) continue;
          const id = item.foodId.toString();
          counts.set(id, (counts.get(id) || 0) + (item.quantity || 1));
        }
      }
    }

    const foods = await Food.find({ _id: { $in: Array.from(counts.keys()) } });
    let totalEstimatedCost = 0;
    const items = foods.map((food) => {
      const qty = counts.get(food._id.toString()) || 1;
      const estimatedCost = (food.price || 0) * qty;
      totalEstimatedCost += estimatedCost;
      return {
        foodId: food._id,
        name: food.name,
        category: food.category || "Other",
        type: food.type,
        servingSize: food.servingSize || "1 serving",
        quantity: qty,
        unitPrice: food.price || 0,
        estimatedCost,
        image: food.image,
      };
    });

    items.sort((a, b) => a.category.localeCompare(b.category));

    res.status(200).json({
      success: true,
      data: {
        items,
        totalEstimatedCost: Math.round(totalEstimatedCost),
      },
    });
  } catch (error) {
    console.error("Error generating grocery list:", error);
    res.status(500).json({ success: false, msg: error.message });
  }
};

// Public guest preview endpoint (no auth required)
export const getGuestPreviewPlan = async (req, res) => {
  try {
    const { age, gender, weight, height, activityLevel, goal, foodType } = req.body;
    const pseudoUser = { age, gender, weight, height, activityLevel, foodType };
    const planType = ["weight-loss", "weight-gain", "normal-diet"].includes(goal)
      ? goal
      : "normal-diet";

    const dailyRequirements = calculateDailyRequirements(pseudoUser, planType);
    let allFoods = await Food.find();
    if (foodType === "veg") {
      allFoods = allFoods.filter((f) => f.type === "veg");
    } else if (foodType === "eggetarian") {
      allFoods = allFoods.filter((f) => f.type !== "non-veg");
    }

    const shuffled = [...allFoods].sort(() => Math.random() - 0.5);
    const sampleDay = {
      breakfast: selectFoodsForMeal(shuffled, "breakfast", dailyRequirements.calories, dailyRequirements.protein, dailyRequirements.carbs, dailyRequirements.fats, planType),
      lunch: selectFoodsForMeal(shuffled, "lunch", dailyRequirements.calories, dailyRequirements.protein, dailyRequirements.carbs, dailyRequirements.fats, planType),
      snack: selectFoodsForMeal(shuffled, "snack", dailyRequirements.calories, dailyRequirements.protein, dailyRequirements.carbs, dailyRequirements.fats, planType),
      dinner: selectFoodsForMeal(shuffled, "dinner", dailyRequirements.calories, dailyRequirements.protein, dailyRequirements.carbs, dailyRequirements.fats, planType),
    };

    const foodMap = new Map(allFoods.map((f) => [f._id.toString(), f]));
    for (const mealType of ["breakfast", "lunch", "snack", "dinner"]) {
      sampleDay[mealType] = sampleDay[mealType].map((item) => ({
        ...item,
        foodId: foodMap.get(item.foodId.toString()) || null,
      }));
    }

    res.status(200).json({
      success: true,
      data: {
        dailyRequirements,
        sampleDay,
      },
    });
  } catch (error) {
    console.error("Error generating guest preview:", error);
    res.status(500).json({ success: false, msg: error.message });
  }
};

