import React, { useState, useEffect } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import axios from "axios";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  Sunrise,
  Sun,
  Moon,
  Coffee,
  UtensilsCrossed,
  Loader2,
  X,
  CheckCircle2,
  Circle,
  RefreshCw,
  Clock,
  IndianRupee,
} from "lucide-react";
import { useToast } from "../../components/ToastContext";
import ConfirmModal from "../../components/ConfirmModal";

const DayMealPlan = () => {
  const { planType, day } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [dayMeals, setDayMeals] = useState(null);
  const [loading, setLoading] = useState(true);
  const [consumedMap, setConsumedMap] = useState({});
  const [togglingId, setTogglingId] = useState(null);
  const [swapModal, setSwapModal] = useState({ open: false, mealType: null, oldFood: null });
  const [swapOptions, setSwapOptions] = useState([]);
  const [loadingSwap, setLoadingSwap] = useState(false);

  const API_URL = `${import.meta.env.VITE_BASE_URL}/api/meal-plans`;
  const INTAKE_URL = `${import.meta.env.VITE_BASE_URL}/api/intake`;
  
  // Get token from userInfo (same way as other components)
  const getToken = () => {
    const userInfo = localStorage.getItem("userInfo");
    if (userInfo) {
      try {
        return JSON.parse(userInfo)?.token;
      } catch (e) {
        return null;
      }
    }
    return null;
  };

  const mealTypes = [
    {
      key: "breakfast",
      label: "Breakfast",
      icon: <Sunrise className="w-6 h-6" />,
      color: "from-orange-400 to-amber-500",
      bgColor: "bg-orange-50",
      time: "8:00 AM",
    },
    {
      key: "lunch",
      label: "Lunch",
      icon: <Sun className="w-6 h-6" />,
      color: "from-yellow-400 to-orange-500",
      bgColor: "bg-yellow-50",
      time: "1:00 PM",
    },
    {
      key: "snack",
      label: "Snack",
      icon: <Coffee className="w-6 h-6" />,
      color: "from-amber-400 to-yellow-500",
      bgColor: "bg-amber-50",
      time: "4:00 PM",
    },
    {
      key: "dinner",
      label: "Dinner",
      icon: <Moon className="w-6 h-6" />,
      color: "from-indigo-400 to-purple-500",
      bgColor: "bg-indigo-50",
      time: "7:00 PM",
    },
  ];

  useEffect(() => {
    if (location.state?.mealPlan) {
      // Use meal plan from navigation state
      const mealPlan = location.state.mealPlan;
      const meals = mealPlan.meals[day.toLowerCase()];
      if (meals) {
        setDayMeals(meals);
        setLoading(false);
      } else {
        fetchDayMealPlan();
      }
    } else {
      fetchDayMealPlan();
    }
    fetchTodayIntake();
  }, [day, planType]);

  const fetchTodayIntake = async () => {
    try {
      const token = getToken();
      if (!token) return;
      const res = await axios.get(`${INTAKE_URL}/daily`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.data.success && res.data.data?.meals) {
        const map = {};
        ["breakfast", "lunch", "snack", "dinner"].forEach((mt) => {
          (res.data.data.meals[mt] || []).forEach((item) => {
            const id = item.foodId?._id || item.foodId;
            if (id && item.consumed) {
              map[`${mt}_${id}`] = true;
            }
          });
        });
        setConsumedMap(map);
      }
    } catch (err) {
      console.error("Error fetching daily intake:", err);
    }
  };

  const handleToggleConsumed = async (mealTypeKey, foodId, quantity = 1) => {
    const key = `${mealTypeKey}_${foodId}`;
    const nextConsumed = !consumedMap[key];
    try {
      setTogglingId(key);
      const token = getToken();
      if (!token) return;
      const res = await axios.post(
        `${INTAKE_URL}/record`,
        {
          mealType: mealTypeKey,
          foodId,
          quantity,
          consumed: nextConsumed,
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (res.data.success) {
        setConsumedMap((prev) => ({ ...prev, [key]: nextConsumed }));
        toast.success(nextConsumed ? "Marked as eaten!" : "Removed from eaten");
      }
    } catch (err) {
      console.error("Error recording intake:", err);
      toast.error("Failed to update meal status");
    } finally {
      setTogglingId(null);
    }
  };

  const openSwapModal = async (mealTypeKey, food) => {
    setSwapModal({ open: true, mealType: mealTypeKey, oldFood: food });
    setLoadingSwap(true);
    try {
      const token = getToken();
      const res = await axios.get(`${API_URL}/swap-options`, {
        params: { foodId: food._id, mealType: mealTypeKey },
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.data.success) {
        setSwapOptions(res.data.data || []);
      }
    } catch (err) {
      console.error("Error fetching swap options:", err);
    } finally {
      setLoadingSwap(false);
    }
  };

  const handleSwapFood = async (newFoodId) => {
    try {
      const token = getToken();
      const weekStartDate = location.state?.weekStartDate || new Date().toISOString();
      const res = await axios.patch(
        `${API_URL}/swap`,
        {
          planType,
          weekStartDate,
          day: day.toLowerCase(),
          mealType: swapModal.mealType,
          oldFoodId: swapModal.oldFood._id,
          newFoodId,
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (res.data.success) {
        setDayMeals(res.data.data);
        setSwapModal({ open: false, mealType: null, oldFood: null });
        toast.success("Dish swapped successfully!");
      }
    } catch (err) {
      console.error("Error swapping food:", err);
      toast.error(err.response?.data?.msg || "Failed to swap dish");
    }
  };

  const fetchDayMealPlan = async () => {
    try {
      setLoading(true);
      const token = getToken();
      if (!token) {
        console.error("No token found. Please login again.");
        setLoading(false);
        return;
      }
      
      const weekStartDate = location.state?.weekStartDate || new Date().toISOString();
      const response = await axios.get(`${API_URL}/day`, {
        params: {
          planType,
          day: day.toLowerCase(),
          weekStartDate,
        },
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.data.success) {
        setDayMeals(response.data.data);
      }
    } catch (error) {
      console.error("Error fetching day meal plan:", error);
    } finally {
      setLoading(false);
    }
  };

  const getDayName = () => {
    const dayNames = {
      monday: "Monday",
      tuesday: "Tuesday",
      wednesday: "Wednesday",
      thursday: "Thursday",
      friday: "Friday",
      saturday: "Saturday",
      sunday: "Sunday",
    };
    return dayNames[day.toLowerCase()] || day;
  };

  const getPlanTitle = () => {
    switch (planType) {
      case "weight-loss":
        return "Weight Loss Plan";
      case "weight-gain":
        return "Weight Gain Plan";
      case "normal-diet":
        return "Normal Diet Plan";
      default:
        return "Meal Plan";
    }
  };

  if (loading) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-[#CB3432]" />
      </div>
    );
  }

  if (!dayMeals) {
    return (
      <div className="p-2 md:p-4">
        <div className="max-w-4xl mx-auto">
          <button
            onClick={() => navigate(`/plan/${planType}`)}
            className="mb-4 text-gray-600 hover:text-[#CB3432] transition-colors flex items-center gap-2"
          >
            <ArrowLeft className="w-5 h-5" />
            Back to Calendar
          </button>
          <div className="bg-white rounded-lg p-12 text-center shadow-md">
            <UtensilsCrossed className="w-16 h-16 mx-auto mb-4 text-gray-400" />
            <h3 className="text-xl font-semibold mb-2">No Meals Found</h3>
            <p className="text-gray-600">
              No meal plan found for this day. Please generate a meal plan first.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-2 md:p-4">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <button
            onClick={() => navigate(`/plan/${planType}`)}
            className="mb-4 text-gray-600 hover:text-[#CB3432] transition-colors flex items-center gap-2"
          >
            <ArrowLeft className="w-5 h-5" />
            Back to Calendar
          </button>
          <button
            onClick={() => setShowExitConfirm(true)}
            className="mb-4 ml-4 text-red-600 hover:text-red-700 transition-colors flex items-center gap-2"
          >
            <X className="w-5 h-5" />
            Exit Plan
          </button>
          <h1 className="text-4xl font-bold text-gray-900 mb-2">
            {getDayName()} - {getPlanTitle()}
          </h1>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="text-gray-600">Your complete meal plan for the day — mark meals as eaten to update your dashboard</p>
            <div className="bg-white px-4 py-2 rounded-lg shadow-sm border border-red-100 flex items-center gap-2 text-sm font-semibold text-[#CB3432]">
              <IndianRupee className="w-4 h-4" />
              Est. Day Cost: ₹
              {["breakfast", "lunch", "snack", "dinner"].reduce((acc, mt) => {
                return (
                  acc +
                  (dayMeals[mt] || []).reduce(
                    (s, i) => s + (i.foodId?.price || 0) * (i.quantity || 1),
                    0
                  )
                );
              }, 0)}
            </div>
          </div>
        </div>

        {/* Meals Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {mealTypes.map((mealType, index) => {
            const foods = dayMeals[mealType.key] || [];
            const totalCalories = foods.reduce((sum, item) => {
              return sum + (item.foodId?.nutrients?.calories || 0) * (item.quantity || 1);
            }, 0);
            const totalProtein = foods.reduce((sum, item) => {
              return sum + (item.foodId?.nutrients?.protein || 0) * (item.quantity || 1);
            }, 0);

            return (
              <motion.div
                key={mealType.key}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
                className="bg-white rounded-xl shadow-lg overflow-hidden"
              >
                {/* Meal Header */}
                <div
                  className={`bg-gradient-to-r ${mealType.color} p-6 text-white`}
                >
                  <div className="flex items-center gap-3 mb-2">
                    {mealType.icon}
                    <h2 className="text-2xl font-bold">{mealType.label}</h2>
                  </div>
                  <p className="text-white/90">{mealType.time}</p>
                </div>

                {/* Meal Content */}
                <div className="p-6">
                  {foods.length > 0 ? (
                    <div className="space-y-4">
                      {foods.map((item, idx) => {
                        const food = item.foodId;
                        if (!food) return null;

                        return (
                          <motion.div
                            key={idx}
                            initial={{ opacity: 0, x: -20 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: index * 0.1 + idx * 0.05 }}
                            className="flex items-start gap-4 p-4 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
                          >
                            {/* Food Image */}
                            <div className="flex-shrink-0">
                              {food.image ? (
                                <img
                                  src={food.image}
                                  alt={food.name}
                                  className="w-20 h-20 object-cover rounded-lg"
                                />
                              ) : (
                                <div className="w-20 h-20 bg-gray-200 rounded-lg flex items-center justify-center">
                                  <UtensilsCrossed className="w-8 h-8 text-gray-400" />
                                </div>
                              )}
                            </div>

                            {/* Food Details */}
                            <div className="flex-1">
                              <div className="flex items-start justify-between gap-2">
                                <h3 className="font-semibold text-lg text-gray-900 mb-1">
                                  {food.name}
                                </h3>
                                <div className="flex items-center gap-2">
                                  <button
                                    onClick={() => openSwapModal(mealType.key, food)}
                                    title="Swap Dish"
                                    className="p-1.5 rounded-lg text-gray-500 hover:text-[#CB3432] hover:bg-red-50 transition-colors"
                                  >
                                    <RefreshCw className="w-4 h-4" />
                                  </button>
                                  <button
                                    onClick={() =>
                                      handleToggleConsumed(
                                        mealType.key,
                                        food._id,
                                        item.quantity || 1
                                      )
                                    }
                                    disabled={togglingId === `${mealType.key}_${food._id}`}
                                    className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium transition-colors ${
                                      consumedMap[`${mealType.key}_${food._id}`]
                                        ? "bg-green-600 text-white"
                                        : "bg-white border border-[#CB3432] text-[#CB3432] hover:bg-[#CB3432] hover:text-white"
                                    }`}
                                  >
                                    {consumedMap[`${mealType.key}_${food._id}`] ? (
                                      <>
                                        <CheckCircle2 className="w-3.5 h-3.5" />
                                        Eaten
                                      </>
                                    ) : (
                                      <>
                                        <Circle className="w-3.5 h-3.5" />
                                        Mark Eaten
                                      </>
                                    )}
                                  </button>
                                </div>
                              </div>
                              {food.description && (
                                <p className="text-sm text-gray-600 mb-2 line-clamp-2">
                                  {food.description}
                                </p>
                              )}
                              <div className="flex flex-wrap gap-2 text-xs">
                                {food.nutrients?.calories && (
                                  <span className="bg-orange-100 text-orange-700 px-2 py-1 rounded">
                                    {food.nutrients.calories * (item.quantity || 1)} cal
                                  </span>
                                )}
                                {food.nutrients?.protein && (
                                  <span className="bg-blue-100 text-blue-700 px-2 py-1 rounded">
                                    {food.nutrients.protein * (item.quantity || 1)}g protein
                                  </span>
                                )}
                                {food.nutrients?.carbohydrates && (
                                  <span className="bg-green-100 text-green-700 px-2 py-1 rounded">
                                    {food.nutrients.carbohydrates * (item.quantity || 1)}g carbs
                                  </span>
                                )}
                                {food.servingSize && (
                                  <span className="bg-gray-200 text-gray-700 px-2 py-1 rounded">
                                    {food.servingSize}
                                  </span>
                                )}
                                {food.prepTimeMinutes && (
                                  <span className="bg-purple-100 text-purple-700 px-2 py-1 rounded inline-flex items-center gap-1">
                                    <Clock className="w-3 h-3" />
                                    {food.prepTimeMinutes}m
                                  </span>
                                )}
                                {food.price > 0 && (
                                  <span className="bg-red-100 text-[#CB3432] px-2 py-1 rounded font-medium">
                                    ₹{food.price * (item.quantity || 1)}
                                  </span>
                                )}
                              </div>
                              {item.quantity > 1 && (
                                <p className="text-xs text-gray-500 mt-1">
                                  Quantity: {item.quantity}
                                </p>
                              )}
                            </div>
                          </motion.div>
                        );
                      })}

                      {/* Meal Summary */}
                      <div className="mt-4 pt-4 border-t border-gray-200">
                        <div className="flex justify-between items-center">
                          <span className="text-sm font-semibold text-gray-700">
                            Total Calories:
                          </span>
                          <span className="text-lg font-bold text-[#CB3432]">
                            {Math.round(totalCalories)} cal
                          </span>
                        </div>
                        <div className="flex justify-between items-center mt-2">
                          <span className="text-sm font-semibold text-gray-700">
                            Total Protein:
                          </span>
                          <span className="text-lg font-bold text-blue-600">
                            {Math.round(totalProtein)}g
                          </span>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="text-center py-8 text-gray-500">
                      <UtensilsCrossed className="w-12 h-12 mx-auto mb-2 opacity-50" />
                      <p>No foods assigned for this meal</p>
                    </div>
                  )}
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* Swap Dish Modal */}
      {swapModal.open && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-lg w-full p-6 max-h-[80vh] overflow-y-auto shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-bold text-gray-900">
                Swap "{swapModal.oldFood?.name}"
              </h3>
              <button
                onClick={() => setSwapModal({ open: false, mealType: null, oldFood: null })}
                className="text-gray-500 hover:text-gray-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {loadingSwap ? (
              <div className="py-10 flex justify-center">
                <Loader2 className="w-6 h-6 animate-spin text-[#CB3432]" />
              </div>
            ) : swapOptions.length === 0 ? (
              <p className="text-gray-600 text-center py-6">
                No matching alternative dishes found for your preferences.
              </p>
            ) : (
              <div className="space-y-3">
                {swapOptions.map((alt) => (
                  <div
                    key={alt._id}
                    className="flex items-center justify-between p-3 border border-gray-200 rounded-lg hover:border-[#CB3432] transition-colors"
                  >
                    <div>
                      <p className="font-semibold text-gray-900">{alt.name}</p>
                      <p className="text-xs text-gray-600">
                        {alt.nutrients?.calories || 0} cal • {alt.nutrients?.protein || 0}g protein • ₹{alt.price || 0}
                      </p>
                    </div>
                    <button
                      onClick={() => handleSwapFood(alt._id)}
                      className="px-3 py-1.5 bg-[#CB3432] text-white text-xs font-semibold rounded-lg hover:bg-[#b02b29] transition-colors"
                    >
                      Select
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <ConfirmModal
        open={showExitConfirm}
        title="Exit Meal Plan?"
        message="You'll return to your meal plans list."
        confirmLabel="Exit"
        onConfirm={() => {
          setShowExitConfirm(false);
          navigate("/plans");
        }}
        onCancel={() => setShowExitConfirm(false)}
      />
    </div>
  );
};

export default DayMealPlan;

