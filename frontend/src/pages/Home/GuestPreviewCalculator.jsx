import React, { useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import { Calculator, Loader2, Sparkles } from "lucide-react";

const GuestPreviewCalculator = () => {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    age: "",
    gender: "",
    weight: "",
    height: "",
    activityLevel: "",
    goal: "",
    foodType: "",
  });
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleGenerate = async (e) => {
    e.preventDefault();
    try {
      setLoading(true);
      const res = await axios.post(
        `${import.meta.env.VITE_BASE_URL}/api/meal-plans/guest-preview`,
        form
      );
      if (res.data.success) {
        setPreview(res.data.data);
      }
    } catch (err) {
      console.error("Error generating guest preview:", err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="w-full max-w-6xl mx-auto px-4 py-12">
      <div className="bg-gradient-to-br from-[#FBEBEB] to-[#F5D0D0] rounded-2xl p-6 md:p-10 shadow-lg border border-red-100">
        <div className="text-center mb-8">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white text-[#CB3432] text-xs font-bold shadow-sm mb-3">
            <Sparkles className="w-3.5 h-3.5" />
            INSTANT DIET PREVIEW
          </span>
          <h2 className="text-3xl font-bold text-gray-900">
            Calculate Your Daily Calories & Sample Menu
          </h2>
          <p className="text-gray-600 mt-1">
            Try our personalized BMR/TDEE planner instantly — no signup required
          </p>
        </div>

        <form onSubmit={handleGenerate} className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">Age</label>
            <input
              type="number"
              min="1"
              required
              placeholder="Enter age"
              value={form.age}
              onChange={(e) => setForm({ ...form, age: e.target.value })}
              className="w-full px-3 py-2 bg-white rounded-lg border border-gray-200 focus:border-[#CB3432] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">Gender</label>
            <select
              required
              value={form.gender}
              onChange={(e) => setForm({ ...form, gender: e.target.value })}
              className="w-full px-3 py-2 bg-white rounded-lg border border-gray-200"
            >
              <option value="">Select gender</option>
              <option value="male">Male</option>
              <option value="female">Female</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">Weight (kg)</label>
            <input
              type="number"
              min="1"
              required
              placeholder="Enter weight"
              value={form.weight}
              onChange={(e) => setForm({ ...form, weight: e.target.value })}
              className="w-full px-3 py-2 bg-white rounded-lg border border-gray-200 focus:border-[#CB3432] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">Height (cm)</label>
            <input
              type="number"
              min="1"
              required
              placeholder="Enter height"
              value={form.height}
              onChange={(e) => setForm({ ...form, height: e.target.value })}
              className="w-full px-3 py-2 bg-white rounded-lg border border-gray-200 focus:border-[#CB3432] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">Activity</label>
            <select
              required
              value={form.activityLevel}
              onChange={(e) => setForm({ ...form, activityLevel: e.target.value })}
              className="w-full px-3 py-2 bg-white rounded-lg border border-gray-200"
            >
              <option value="">Select activity</option>
              <option value="sedentary">Sedentary</option>
              <option value="light">Light</option>
              <option value="moderate">Moderate</option>
              <option value="active">Active</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">Goal</label>
            <select
              required
              value={form.goal}
              onChange={(e) => setForm({ ...form, goal: e.target.value })}
              className="w-full px-3 py-2 bg-white rounded-lg border border-gray-200"
            >
              <option value="">Select goal</option>
              <option value="weight-loss">Weight Loss</option>
              <option value="normal-diet">Maintain Weight</option>
              <option value="weight-gain">Weight Gain</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">Preference</label>
            <select
              required
              value={form.foodType}
              onChange={(e) => setForm({ ...form, foodType: e.target.value })}
              className="w-full px-3 py-2 bg-white rounded-lg border border-gray-200"
            >
              <option value="">Select preference</option>
              <option value="veg">Veg</option>
              <option value="eggetarian">Eggetarian</option>
              <option value="non-veg">Non-Veg</option>
            </select>
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2 px-4 bg-gradient-to-r from-[#CB3432] to-[#E74C3C] text-white font-semibold rounded-lg shadow hover:shadow-md flex items-center justify-center gap-2"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Calculator className="w-4 h-4" />}
              Preview Plan
            </button>
          </div>
        </form>

        {preview && (
          <div className="bg-white rounded-xl p-6 shadow-md">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6 text-center">
              <div className="p-3 bg-[#FBEBEB] rounded-lg">
                <p className="text-xs text-gray-600">Target Calories</p>
                <p className="text-xl font-bold text-[#CB3432]">{preview.dailyRequirements.calories} kcal</p>
              </div>
              <div className="p-3 bg-blue-50 rounded-lg">
                <p className="text-xs text-gray-600">Protein</p>
                <p className="text-xl font-bold text-blue-600">{preview.dailyRequirements.protein}g</p>
              </div>
              <div className="p-3 bg-green-50 rounded-lg">
                <p className="text-xs text-gray-600">Carbs</p>
                <p className="text-xl font-bold text-green-600">{preview.dailyRequirements.carbs}g</p>
              </div>
              <div className="p-3 bg-yellow-50 rounded-lg">
                <p className="text-xs text-gray-600">Fats</p>
                <p className="text-xl font-bold text-yellow-600">{preview.dailyRequirements.fats}g</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
              {["breakfast", "lunch", "snack", "dinner"].map((mt) => (
                <div key={mt} className="p-3 border border-gray-200 rounded-lg">
                  <p className="font-bold capitalize text-sm text-[#CB3432] mb-2">{mt}</p>
                  <ul className="space-y-1 text-xs text-gray-700">
                    {(preview.sampleDay[mt] || []).map((item, i) => (
                      <li key={i}>• {item.foodId?.name || "Sample Dish"}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            <div className="text-center">
              <button
                onClick={() => navigate("/signup")}
                className="px-6 py-2.5 bg-[#CB3432] text-white font-semibold rounded-lg hover:bg-[#b02b29] transition-colors"
              >
                Create Free Account to Save 7-Day Plan
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};

export default GuestPreviewCalculator;
