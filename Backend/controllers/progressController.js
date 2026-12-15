import ProgressLog from "../models/progressModel.js";
import User from "../models/userModel.js";

// Log or update daily weight & water intake
export const logProgress = async (req, res) => {
  try {
    const userId = req.user.id;
    const { date, weight, waterGlasses, notes } = req.body;

    const logDate = date ? new Date(date) : new Date();
    logDate.setHours(0, 0, 0, 0);

    const updateFields = {};
    if (weight !== undefined && weight !== "") updateFields.weight = Number(weight);
    if (waterGlasses !== undefined) updateFields.waterGlasses = Number(waterGlasses);
    if (notes !== undefined) updateFields.notes = notes;

    const log = await ProgressLog.findOneAndUpdate(
      { userId, date: logDate },
      { $set: updateFields },
      { new: true, upsert: true }
    );

    // Sync latest weight to user profile if provided
    if (updateFields.weight) {
      await User.findByIdAndUpdate(userId, { weight: updateFields.weight });
    }

    res.status(200).json({ success: true, data: log });
  } catch (error) {
    console.error("Error logging progress:", error);
    res.status(500).json({ success: false, msg: error.message });
  }
};

// Get progress history (last 30 days by default)
export const getProgressHistory = async (req, res) => {
  try {
    const userId = req.user.id;
    const days = Number(req.query.days) || 30;
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);
    startDate.setHours(0, 0, 0, 0);

    const logs = await ProgressLog.find({
      userId,
      date: { $gte: startDate },
    }).sort({ date: 1 });

    res.status(200).json({ success: true, data: logs });
  } catch (error) {
    console.error("Error fetching progress history:", error);
    res.status(500).json({ success: false, msg: error.message });
  }
};
