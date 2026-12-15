import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { ArrowLeft, Plus, Trash2, Save, Loader2, UtensilsCrossed } from "lucide-react";
import { useToast } from "../../components/ToastContext";

const DAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
const MEAL_TYPES = ["breakfast", "lunch", "snack", "dinner"];

const createEmptyMeals = () => {
  const meals = {};
  DAYS.forEach((d) => {
    meals[d] = { breakfast: [], lunch: [], snack: [], dinner: [] };
  });
  return meals;
};

const CustomPlanBuilder = () => {
  const navigate = useNavigate();
  const toast = useToast();
  const [foods, setFoods] = useState([]);
  const [selectedDay, setSelectedDay] = useState("monday");
  const [meals, setMeals] = useState(createEmptyMeals);
  const [search, setSearch] = useState("");
  const [activeMealType, setActiveMealType] = useState("breakfast");
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  const getToken = () => {
    try {
      return JSON.parse(localStorage.getItem("userInfo"))?.token;
    } catch {
      return null;
    }
  };

  useEffect(() => {
    const fetchFoods = async () => {
      try {
        const res = await axios.get(`${import.meta.env.VITE_BASE_URL}/api/foods`);
        if (res.data.success) setFoods(res.data.data || []);
      } catch (err) {
        console.error("Error fetching foods:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchFoods();
  }, []);

  const addFoodToSlot = (food) => {
    setMeals((prev) => {
      const existing = prev[selectedDay][activeMealType];
      if (existing.some((item) => item.foodId === food._id)) return prev;
      return {
        ...prev,
        [selectedDay]: {
          ...prev[selectedDay],
          [activeMealType]: [...existing, { foodId: food._id, quantity: 1, _food: food }],
        },
      };
    });
  };

  const removeFoodFromSlot = (mealType, foodId) => {
    setMeals((prev) => ({
      ...prev,
      [selectedDay]: {
        ...prev[selectedDay],
        [mealType]: prev[selectedDay][mealType].filter((i) => i.foodId !== foodId),
      },
    }));
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      const token = getToken();
      if (!token) return navigate("/login");

      const sanitizedMeals = {};
      DAYS.forEach((d) => {
        sanitizedMeals[d] = {};
        MEAL_TYPES.forEach((mt) => {
          sanitizedMeals[d][mt] = meals[d][mt].map((item) => ({
            foodId: item.foodId,
            quantity: item.quantity || 1,
          }));
        });
      });

      const weekStart = new Date();
      const day = weekStart.getDay();
      weekStart.setDate(weekStart.getDate() - day + (day === 0 ? -6 : 1));
      weekStart.setHours(0, 0, 0, 0);

      const res = await axios.post(
        `${import.meta.env.VITE_BASE_URL}/api/meal-plans/custom`,
        { weekStartDate: weekStart.toISOString(), meals: sanitizedMeals },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (res.data.success) {
        toast.success("Custom meal plan saved!");
        navigate("/plan/custom", { state: { mealPlan: res.data.data } });
      }
    } catch (err) {
      console.error("Error saving custom plan:", err);
      toast.error(err.response?.data?.msg || "Failed to save custom plan");
    } finally {
      setSaving(false);
    }
  };

  const filteredFoods = foods.filter((f) =>
    f.name.toLowerCase().includes(search.toLowerCase())
  );

  const dayTotals = MEAL_TYPES.reduce(
    (acc, mt) => {
      meals[selectedDay][mt].forEach((item) => {
        const f = item._food;
        if (f) {
          acc.calories += (f.nutrients?.calories || 0) * (item.quantity || 1);
          acc.protein += (f.nutrients?.protein || 0) * (item.quantity || 1);
          acc.cost += (f.price || 0) * (item.quantity || 1);
        }
      });
      return acc;
    },
    { calories: 0, protein: 0, cost: 0 }
  );

  return (
    <div className="p-2 md:p-4">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <button
              onClick={() => navigate("/plans/select")}
              className="mb-2 text-gray-600 hover:text-[#CB3432] flex items-center gap-2"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Plans
            </button>
            <h1 className="text-3xl font-bold text-gray-900">Create Custom Meal Plan</h1>
          </div>
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-6 py-3 bg-gradient-to-r from-[#CB3432] to-[#E74C3C] text-white font-semibold rounded-xl shadow-md hover:shadow-lg flex items-center gap-2 disabled:opacity-60"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Save Custom Plan
          </button>
        </div>

        {/* Day Tabs */}
        <div className="flex flex-wrap gap-2 mb-6">
          {DAYS.map((d) => (
            <button
              key={d}
              onClick={() => setSelectedDay(d)}
              className={`px-4 py-2 rounded-lg text-sm font-semibold capitalize transition-colors ${
                selectedDay === d
                  ? "bg-[#CB3432] text-white shadow"
                  : "bg-white text-gray-700 hover:bg-red-50"
              }`}
            >
              {d}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Day Meal Slots */}
          <div className="lg:col-span-2 space-y-4">
            <div className="bg-white rounded-xl p-4 shadow flex flex-wrap gap-6 text-sm font-semibold">
              <span className="text-gray-700 capitalize">{selectedDay} Totals:</span>
              <span className="text-orange-600">{Math.round(dayTotals.calories)} kcal</span>
              <span className="text-blue-600">{Math.round(dayTotals.protein)}g protein</span>
              <span className="text-[#CB3432]">₹{Math.round(dayTotals.cost)} est. cost</span>
            </div>

            {MEAL_TYPES.map((mt) => (
              <div
                key={mt}
                onClick={() => setActiveMealType(mt)}
                className={`bg-white rounded-xl p-5 shadow border-2 cursor-pointer transition-colors ${
                  activeMealType === mt ? "border-[#CB3432]" : "border-transparent"
                }`}
              >
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-lg font-bold capitalize text-gray-900">{mt}</h3>
                  <span className="text-xs text-[#CB3432] font-medium">
                    {activeMealType === mt ? "Adding to this slot" : "Click to select"}
                  </span>
                </div>
                {meals[selectedDay][mt].length === 0 ? (
                  <p className="text-sm text-gray-400">No foods added yet — pick from the right panel.</p>
                ) : (
                  <div className="space-y-2">
                    {meals[selectedDay][mt].map((item) => (
                      <div
                        key={item.foodId}
                        className="flex items-center justify-between p-2.5 bg-gray-50 rounded-lg"
                      >
                        <div>
                          <p className="font-medium text-gray-900 text-sm">{item._food?.name}</p>
                          <p className="text-xs text-gray-500">
                            {item._food?.nutrients?.calories || 0} kcal • ₹{item._food?.price || 0}
                          </p>
                        </div>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            removeFoodFromSlot(mt, item.foodId);
                          }}
                          className="text-red-500 hover:text-red-700 p-1"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Food Picker */}
          <div className="bg-white rounded-xl p-5 shadow h-fit max-h-[80vh] flex flex-col">
            <h3 className="text-lg font-bold text-gray-900 mb-3">
              Add Food to <span className="text-[#CB3432] capitalize">{activeMealType}</span>
            </h3>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search foods..."
              className="w-full px-3 py-2 border border-gray-300 rounded-lg mb-3 focus:outline-none focus:border-[#CB3432]"
            />
            {loading ? (
              <div className="py-10 flex justify-center">
                <Loader2 className="w-6 h-6 animate-spin text-[#CB3432]" />
              </div>
            ) : (
              <div className="overflow-y-auto space-y-2 pr-1">
                {filteredFoods.slice(0, 40).map((food) => (
                  <div
                    key={food._id}
                    className="flex items-center justify-between p-2.5 border border-gray-200 rounded-lg hover:border-[#CB3432]"
                  >
                    <div className="min-w-0 pr-2">
                      <p className="font-medium text-sm text-gray-900 truncate">{food.name}</p>
                      <p className="text-xs text-gray-500">
                        {food.nutrients?.calories || 0} cal • ₹{food.price || 0}
                      </p>
                    </div>
                    <button
                      onClick={() => addFoodToSlot(food)}
                      className="p-1.5 bg-[#CB3432] text-white rounded-lg hover:bg-[#b02b29] flex-shrink-0"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                ))}
                {filteredFoods.length === 0 && (
                  <div className="text-center py-6 text-gray-400">
                    <UtensilsCrossed className="w-8 h-8 mx-auto mb-2" />
                    <p className="text-sm">No matching foods</p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default CustomPlanBuilder;
