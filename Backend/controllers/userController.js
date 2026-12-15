import User from "../models/userModel.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import mongoose from "mongoose";
import nodemailer from "nodemailer";
import generateToken from "../utils/generateToken.js";

// Signup
export const registerUser = async (req, res) => {
  const { name, email, password } = req.body;

  try {
    const userExists = await User.findOne({ email });
    if (userExists)
      return res.status(400).json({ message: "User already exists" });

    const hashedPassword = await bcrypt.hash(password, 10);

    // Set default profile image - use a placeholder or default path
    const defaultProfileImage = "https://via.placeholder.com/150/cccccc/ffffff?text=User";

    const user = await User.create({
      name,
      email,
      password: hashedPassword,
      profileImage: defaultProfileImage,
      profileSetupComplete: false,
    });

    res.status(201).json({
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      token: generateToken(user),
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Login
export const loginUser = async (req, res) => {
  const { email, password } = req.body;

  try {
    const user = await User.findOne({ email });
    if (!user) return res.status(400).json({ message: "Invalid credentials" });

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch)
      return res.status(400).json({ message: "Invalid credentials" });

    res.json({
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      token: generateToken(user),
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// --- Forgot Password ---
export const forgotPassword = async (req, res) => {
  const { email } = req.body;
  try {
    const user = await User.findOne({ email });
    if (!user)
      return res
        .status(404)
        .json({ message: "No account found with this email" });

    // Generate token and save
    const token = crypto.randomBytes(32).toString("hex");

    user.resetToken = token;
    user.resetTokenExpire = Date.now() + 15 * 60 * 1000; // 15 minutes
    await user.save();

    const resetLink = `${process.env.FRONTEND_URL}/reset-password/${token}`;

    // Create transporter
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST, // e.g. smtp.gmail.com
      port: process.env.SMTP_PORT, // e.g. 587
      secure: process.env.SMTP_SECURE === "true", // true for 465, false for other ports
      auth: {
        user: process.env.SMTP_USER, // your SMTP username
        pass: process.env.SMTP_PASS, // your SMTP password or app password
      },
    });

    // Send email
    await transporter.sendMail({
      from: `"FitDish Team" <${process.env.SMTP_USER}>`,
      to: email,
      subject: "Password Reset Request - FitDish",
      html: `
        <h2>Hi ${user.name || "User"},</h2>
        <p>You requested to reset your password.</p>
        <p>Click the link below to reset it:</p>
        <a href="${resetLink}" style="color:#4f46e5; font-weight:bold;">Reset Password</a>
        <p>This link will expire in 15 minutes.</p>
        <br/>
        <p>– The FitDish Team</p>
      `,
    });

    res.json({ message: "Password reset link sent to your email" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error sending email" });
  }
};

// --- Reset Password ---
export const resetPassword = async (req, res) => {
  const { token } = req.params;
  const { password } = req.body;

  try {
    const user = await User.findOne({
      resetToken: token,
      resetTokenExpire: { $gt: Date.now() },
    });

    if (!user)
      return res.status(400).json({ message: "Invalid or expired token" });

    const hashed = await bcrypt.hash(password, 10);
    user.password = hashed;
    user.resetToken = undefined;
    user.resetTokenExpire = undefined;
    await user.save();

    res.json({ message: "Password reset successful" });
  } catch (error) {
    res.status(500).json({ message: "Error resetting password" });
  }
};

export const getProfile = async (req, res) => {
  try {
    const userId = req.user.id; // assumes auth middleware sets req.user
    const user = await User.findById(userId)
      .select("-password -resetToken -resetTokenExpire")
      .populate("avoidFood", "name")
      .populate("disease", "name");
    if (!user) return res.status(404).json({ message: "User not found" });
    res.json(user);
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
};

export const getAllUsers = async (req, res) => {
  try {
    const users = await User.find()
      .select("-password") // Exclude password field
      .populate("disease", "name") // Populate disease details
      .populate("avoidFood", "name")
      // Populate avoidFood details
      .sort({ createdAt: -1 }); // Sort by newest first

    res.status(200).json({
      success: true,
      count: users.length,
      data: users,
    });
  } catch (error) {
    console.error("Error fetching users:", error);
    res.status(500).json({
      success: false,
      message: "Server error while fetching users",
      error: error.message,
    });
  }
};

export const updateProfile = async (req, res) => {
  console.log("req.body:", req.body);
  console.log("req.file:", req.file);

  try {
    const userId = req.user.id;
    const {
      name,
      gender,
      age,
      weight,
      height,
      foodType,
      avoidFood,
      disease,
      dailyBudget,
      activityLevel,
      targetWeight,
      allergies,
      dietaryStyle,
      reminders,
      profileSetupComplete,
    } = req.body;

    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ message: "User not found" });

    if (name !== undefined) user.name = name;
    if (gender !== undefined) user.gender = gender;
    if (age !== undefined) user.age = Number(age);
    if (weight !== undefined) user.weight = Number(weight);
    if (height !== undefined) user.height = Number(height);
    if (foodType !== undefined) user.foodType = foodType;
    if (dailyBudget !== undefined) user.dailyBudget = Number(dailyBudget);
    if (activityLevel !== undefined) user.activityLevel = activityLevel;
    if (targetWeight !== undefined && targetWeight !== "") user.targetWeight = Number(targetWeight);
    if (dietaryStyle !== undefined) user.dietaryStyle = dietaryStyle;
    if (allergies !== undefined) {
      user.allergies = typeof allergies === "string" ? JSON.parse(allergies) : allergies;
    }
    if (reminders !== undefined) {
      user.reminders = typeof reminders === "string" ? JSON.parse(reminders) : reminders;
    }
    if (profileSetupComplete !== undefined) {
      user.profileSetupComplete = profileSetupComplete === "true" || profileSetupComplete === true;
    }

    // Parse arrays if they come as strings
    if (avoidFood) {
      const avoidFoodArray =
        typeof avoidFood === "string" ? JSON.parse(avoidFood) : avoidFood;
      const validIds = avoidFoodArray.filter((id) =>
        mongoose.Types.ObjectId.isValid(id)
      );
      user.avoidFood = validIds;
    }

    if (disease) {
      const diseaseArray =
        typeof disease === "string" ? JSON.parse(disease) : disease;
      const validIds = diseaseArray.filter((id) =>
        mongoose.Types.ObjectId.isValid(id)
      );
      user.disease = validIds;
    }

    if (req.file && req.file.path) {
      user.profileImage = req.file.path;
      console.log("Cloudinary URL:", user.profileImage);
    }

    await user.save();

    const populated = await User.findById(user._id)
      .select("-password -resetToken -resetTokenExpire")
      .populate("avoidFood", "name")
      .populate("disease", "name");

    res.json({ message: "Profile updated", user: populated });
  } catch (err) {
    console.error("Error in updateProfile:", err);
    res.status(500).json({ message: "Server error", error: err.message });
  }
};

export const deleteUser = async (req, res) => {
  try {
    const userId = req.params.id;

    const user = await User.findByIdAndDelete(userId);

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    res.json({ message: "User deleted successfully" });
  } catch (error) {
    res.status(500).json({ message: "Server error", error });
  }
};
