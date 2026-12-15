import User from "../models/userModel.js";
import Food from "../models/foodModel.js";
import Disease from "../models/diseaseModel.js";
import MealPlan from "../models/mealPlanModel.js";
import bcrypt from "bcryptjs";
import generateToken from "../utils/generateToken.js";

export const adminLogin = async (req, res) => {
  try {
    const { email, password } = req.body;

    //  Check user exists
    const user = await User.findOne({ email });

    if (!user) {
      return res.status(404).json({ success: false, msg: "Admin not found" });
    }

    //  Check if role is admin
    if (user.role !== "admin") {
      return res.status(403).json({ success: false, msg: "Not authorized as admin" });
    }

    //  Check password
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ success: false, msg: "Invalid credentials" });
    }

    //  SUCCESS
    res.json({
      success: true,
      msg: "Admin Logged In Successfully",
      token: generateToken(user),
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      }
    });

  } catch (error) {
    res.status(500).json({ success: false, msg: error.message });
  }
};

export const getAdminAnalytics = async (req, res) => {
  try {
    const [totalUsers, totalFoods, totalDiseases, totalMealPlans, planBreakdown] =
      await Promise.all([
        User.countDocuments({ role: "user" }),
        Food.countDocuments(),
        Disease.countDocuments(),
        MealPlan.countDocuments(),
        MealPlan.aggregate([
          { $group: { _id: "$planType", count: { $sum: 1 } } },
        ]),
      ]);

    res.status(200).json({
      success: true,
      data: {
        totalUsers,
        totalFoods,
        totalDiseases,
        totalMealPlans,
        planBreakdown,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, msg: error.message });
  }
};

export const bulkImportFoods = async (req, res) => {
  try {
    const { foods } = req.body;
    if (!Array.isArray(foods) || foods.length === 0) {
      return res.status(400).json({ success: false, msg: "Provide a non-empty foods array" });
    }
    const created = await Food.insertMany(foods, { ordered: false });
    res.status(201).json({
      success: true,
      count: created.length,
      msg: `Imported ${created.length} foods successfully`,
    });
  } catch (error) {
    res.status(500).json({ success: false, msg: error.message });
  }
};
