import React, { useState, useEffect, useMemo } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import axios from "axios";
import { motion } from "framer-motion";
import { Calendar, ChevronLeft, ChevronRight, UtensilsCrossed, Loader2, X, Trash2, ShoppingCart, Check } from "lucide-react";
import { useToast } from "../../components/ToastContext";
import ConfirmModal from "../../components/ConfirmModal";

const MealPlanCalendar = () => {
  const { planType } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [mealPlan, setMealPlan] = useState(null);
  const [loading, setLoading] = useState(false);
  const [initialLoaded, setInitialLoaded] = useState(false);
  const [generating, setGenerating] = useState(false);
  
  // Get weekStartDate from navigation state if available
  const initialWeek = location.state?.weekStartDate 
    ? new Date(location.state.weekStartDate)
    : new Date();
  const [currentWeek, setCurrentWeek] = useState(initialWeek);
  const [onlySpecificFoods, setOnlySpecificFoods] = useState(false);
  const [specificFoodIds, setSpecificFoodIds] = useState([]);
  const [duration, setDuration] = useState("weekly");
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [groceryModal, setGroceryModal] = useState(false);
  const [groceryData, setGroceryData] = useState(null);
  const [loadingGrocery, setLoadingGrocery] = useState(false);
  const [checkedGrocery, setCheckedGrocery] = useState({});

  const API_URL = `${import.meta.env.VITE_BASE_URL}/api/meal-plans`;
  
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

  const daysOfWeek = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
  ];

  const daysOfWeekLower = [
    "monday",
    "tuesday",
    "wednesday",
    "thursday",
    "friday",
    "saturday",
    "sunday",
  ];

  // Calculate week start date (Monday)
  const getWeekStart = (date) => {
    const d = new Date(date);
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1); // Adjust when day is Sunday
    return new Date(d.setDate(diff));
  };

  // Memoize weekStart to prevent infinite loops
  const weekStart = useMemo(() => {
    const start = getWeekStart(currentWeek);
    start.setHours(0, 0, 0, 0);
    return start;
  }, [currentWeek]);

  useEffect(() => {
    // Only fetch if we have a valid planType
    if (planType) {
      fetchMealPlan();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [planType, weekStart.toISOString()]);

  // Prevent navigation away from plan until exit is clicked
  useEffect(() => {
    const handleBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, []);

  const fetchMealPlan = async () => {
    try {
      setLoading(true);
      const token = getToken();
      if (!token) {
        console.error("No token found. Please login again.");
        setLoading(false);
        return;
      }
      
      const response = await axios.get(API_URL, {
        params: {
          planType,
          weekStartDate: weekStart.toISOString(),
        },
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.data.success) {
        setMealPlan(response.data.data);
      } else {
        setMealPlan(null);
      }
    } catch (error) {
      console.error("Error fetching meal plan:", error);
      // Don't show error if it's just "not found" (normal case)
      if (error.response?.status !== 404) {
        console.error("Error details:", error.response?.data);
      }
      setMealPlan(null);
    } finally {
      setLoading(false);
      setInitialLoaded(true);
    }
  };

  const deleteMealPlan = async () => {
    try {
      const token = getToken();
      if (!token) {
        toast.error("Please login to delete meal plan.");
        return;
      }

      const response = await axios.delete(`${API_URL}`, {
        data: {
          planType,
          weekStartDate: weekStart.toISOString(),
        },
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.data.success) {
        setMealPlan(null);
        setShowDeleteConfirm(false);
        toast.success("Meal plan deleted successfully");
      }
    } catch (error) {
      console.error("Error deleting meal plan:", error);
      toast.error("Failed to delete meal plan. Please try again.");
    }
  };

  const handleExit = () => {
    setShowExitConfirm(true);
  };

  const generateMealPlan = async () => {
    try {
      setGenerating(true);
      const token = getToken();
      if (!token) {
        toast.error("Please login to generate meal plan.");
        setGenerating(false);
        return;
      }
      
      const response = await axios.post(
        `${API_URL}/generate`,
        {
          planType,
          weekStartDate: weekStart.toISOString(),
          duration,
          onlySpecificFoods,
          specificFoodIds: specificFoodIds.length > 0 ? specificFoodIds : undefined,
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (response.data.success) {
        setMealPlan(response.data.data);
        toast.success(`${duration.charAt(0).toUpperCase() + duration.slice(1)} meal plan generated!`);
      }
    } catch (error) {
      console.error("Error generating meal plan:", error);
      const errorMessage = error.response?.data?.msg || 
                          error.response?.data?.message || 
                          "Failed to generate meal plan. Please try again.";
      
      if (error.response?.status === 401) {
        toast.error("Session expired. Please login again.");
        navigate("/login");
      } else {
        toast.error(errorMessage);
      }
    } finally {
      setGenerating(false);
    }
  };

  const handleDayClick = (day) => {
    navigate(`/plan/${planType}/day/${day.toLowerCase()}`, {
      state: {
        mealPlan,
        weekStartDate: weekStart.toISOString(),
      },
    });
  };

  const goToPreviousWeek = () => {
    const newDate = new Date(currentWeek);
    newDate.setDate(newDate.getDate() - 7);
    setCurrentWeek(newDate);
  };

  const goToNextWeek = () => {
    const newDate = new Date(currentWeek);
    newDate.setDate(newDate.getDate() + 7);
    setCurrentWeek(newDate);
  };

  const goToCurrentWeek = () => {
    setCurrentWeek(new Date());
  };

  const fetchGroceryList = async () => {
    setGroceryModal(true);
    setLoadingGrocery(true);
    try {
      const token = getToken();
      const res = await axios.get(`${API_URL}/grocery-list`, {
        params: { planType, weekStartDate: weekStart.toISOString() },
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.data.success) {
        setGroceryData(res.data.data);
      }
    } catch (err) {
      console.error("Error fetching grocery list:", err);
    } finally {
      setLoadingGrocery(false);
    }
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

  const getPlanColor = () => {
    switch (planType) {
      case "weight-loss":
        return "from-emerald-500 to-teal-600";
      case "weight-gain":
        return "from-amber-500 to-orange-600";
      case "normal-diet":
        return "from-blue-500 to-indigo-600";
      default:
        return "from-gray-500 to-gray-600";
    }
  };

  if (!initialLoaded && loading) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-[#CB3432]" />
      </div>
    );
  }

  return (
    <div className="p-2 md:p-4">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <button
              onClick={handleExit}
              className="text-gray-600 hover:text-[#CB3432] transition-colors flex items-center gap-2"
            >
              <X className="w-5 h-5" />
              Exit Plan
            </button>
            {mealPlan && (
              <div className="flex items-center gap-4">
                <button
                  onClick={fetchGroceryList}
                  className="px-4 py-2 bg-[#CB3432] text-white rounded-lg hover:bg-[#b02b29] transition-colors flex items-center gap-2 text-sm font-semibold shadow-sm"
                >
                  <ShoppingCart className="w-4 h-4" />
                  Grocery List
                </button>
                <button
                  onClick={() => setShowDeleteConfirm(true)}
                  className="text-red-600 hover:text-red-700 transition-colors flex items-center gap-2"
                >
                  <Trash2 className="w-5 h-5" />
                  Delete Plan
                </button>
              </div>
            )}
          </div>
          <h1 className="text-4xl font-bold text-gray-900 mb-2">
            {getPlanTitle()}
          </h1>
          <p className="text-gray-600">
            Week of {weekStart.toLocaleDateString("en-US", {
              month: "long",
              day: "numeric",
              year: "numeric",
            })}
          </p>
          {mealPlan?.duration && (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="px-3 py-1 rounded-full text-xs font-semibold bg-[#CB3432] text-white capitalize">
                {mealPlan.duration} Plan ({mealPlan.weeksCount || 1}{" "}
                {(mealPlan.weeksCount || 1) === 1 ? "week" : "weeks"})
              </span>
              {mealPlan.endDate && (
                <span className="text-xs text-gray-600 bg-white px-3 py-1 rounded-full border border-red-100">
                  Cycle ends:{" "}
                  {new Date(mealPlan.endDate).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                </span>
              )}
            </div>
          )}
          <p className="mt-2 text-xs text-gray-500 bg-white/80 inline-block px-3 py-1 rounded-md border border-red-100">
            Informational only — not a substitute for professional medical or nutritional advice.
          </p>
        </div>

        {/* Grocery List Modal */}
        {groceryModal && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl p-6 max-w-xl w-full max-h-[80vh] overflow-y-auto shadow-xl">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                  <ShoppingCart className="w-5 h-5 text-[#CB3432]" />
                  Weekly Grocery List
                </h3>
                <button
                  onClick={() => setGroceryModal(false)}
                  className="text-gray-500 hover:text-gray-700"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              {loadingGrocery ? (
                <div className="py-10 flex justify-center">
                  <Loader2 className="w-6 h-6 animate-spin text-[#CB3432]" />
                </div>
              ) : !groceryData || groceryData.items.length === 0 ? (
                <p className="text-gray-600 text-center py-6">No items in this meal plan.</p>
              ) : (
                <>
                  <div className="mb-4 p-3 bg-[#FBEBEB] rounded-lg flex justify-between items-center">
                    <span className="text-sm font-medium text-gray-700">
                      Estimated Weekly Total ({groceryData.items.length} unique items)
                    </span>
                    <span className="text-lg font-bold text-[#CB3432]">
                      ₹{groceryData.totalEstimatedCost}
                    </span>
                  </div>
                  <div className="space-y-2">
                    {groceryData.items.map((item) => {
                      const isChecked = !!checkedGrocery[item.foodId];
                      return (
                        <div
                          key={item.foodId}
                          onClick={() =>
                            setCheckedGrocery((prev) => ({
                              ...prev,
                              [item.foodId]: !prev[item.foodId],
                            }))
                          }
                          className={`flex items-center justify-between p-3 rounded-lg border cursor-pointer transition-colors ${
                            isChecked
                              ? "bg-green-50 border-green-200 line-through text-gray-400"
                              : "bg-gray-50 border-gray-200 hover:border-[#CB3432]"
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <div
                              className={`w-5 h-5 rounded flex items-center justify-center border ${
                                isChecked
                                  ? "bg-green-600 border-green-600 text-white"
                                  : "border-gray-400 bg-white"
                              }`}
                            >
                              {isChecked && <Check className="w-3.5 h-3.5" />}
                            </div>
                            <div>
                              <p className="font-medium text-sm">{item.name}</p>
                              <p className="text-xs text-gray-500">
                                {item.category} • {item.servingSize} × {item.quantity}
                              </p>
                            </div>
                          </div>
                          <span className="text-sm font-semibold text-gray-700">
                            ₹{item.estimatedCost}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* Delete Confirmation Modal */}
        {showDeleteConfirm && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg p-6 max-w-md mx-4">
              <h3 className="text-xl font-bold mb-4">Delete Meal Plan?</h3>
              <p className="text-gray-600 mb-6">
                Are you sure you want to delete this meal plan? This action cannot be undone.
              </p>
              <div className="flex gap-4">
                <button
                  onClick={() => setShowDeleteConfirm(false)}
                  className="flex-1 px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={deleteMealPlan}
                  className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Week Navigation */}
        <div className="flex items-center justify-between mb-6 bg-white rounded-lg p-4 shadow-md">
          <button
            onClick={goToPreviousWeek}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
          <div className="flex items-center gap-4">
            <button
              onClick={goToCurrentWeek}
              className="px-4 py-2 bg-[#CB3432] text-white rounded-lg hover:bg-[#E74C3C] transition-colors"
            >
              Today
            </button>
            <span className="font-semibold">
              {weekStart.toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
              })}{" "}
              -{" "}
              {new Date(
                weekStart.getTime() + 6 * 24 * 60 * 60 * 1000
              ).toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
                year: "numeric",
              })}
            </span>
          </div>
          <button
            onClick={goToNextWeek}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <ChevronRight className="w-6 h-6" />
          </button>
        </div>

        {/* Calendar Grid or Unified Empty State (single Generate button) */}
        {loading ? (
          <div className="bg-white rounded-xl p-12 flex items-center justify-center shadow-md">
            <Loader2 className="w-8 h-8 animate-spin text-[#CB3432]" />
          </div>
        ) : mealPlan ? (
          <div className="grid grid-cols-1 md:grid-cols-7 gap-4">
            {daysOfWeekLower.map((day, index) => {
              const dayMeals = mealPlan.meals[day];
              const dayDate = new Date(weekStart);
              dayDate.setDate(dayDate.getDate() + index);
              const isToday =
                dayDate.toDateString() === new Date().toDateString();

              return (
                <motion.div
                  key={day}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.05 }}
                  onClick={() => handleDayClick(day)}
                  className="bg-white rounded-lg shadow-md p-4 cursor-pointer hover:shadow-xl transition-all hover:scale-105 border-2 border-transparent hover:border-[#CB3432]"
                >
                  <div className="text-center mb-4">
                    <div
                      className={`text-sm font-semibold mb-1 ${
                        isToday ? "text-[#CB3432]" : "text-gray-600"
                      }`}
                    >
                      {daysOfWeek[index]}
                    </div>
                    <div
                      className={`text-2xl font-bold ${
                        isToday ? "text-[#CB3432]" : "text-gray-900"
                      }`}
                    >
                      {dayDate.getDate()}
                    </div>
                    {isToday && (
                      <div className="text-xs text-[#CB3432] font-semibold mt-1">
                        Today
                      </div>
                    )}
                  </div>

                  {dayMeals && (
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 text-xs text-gray-600">
                        <UtensilsCrossed className="w-4 h-4" />
                        <span>
                          {dayMeals.breakfast?.length || 0} meals
                        </span>
                      </div>
                      <div className="text-xs text-gray-500">
                        Click to view details
                      </div>
                    </div>
                  )}
                </motion.div>
              );
            })}
          </div>
        ) : (
          <div className="bg-white rounded-xl p-8 shadow-md">
            <div className="text-center mb-6">
              <Calendar className="w-12 h-12 mx-auto mb-3 text-[#CB3432]" />
              <h3 className="text-2xl font-bold text-gray-900 mb-1">No Meal Plan For This Week</h3>
              <p className="text-gray-600 text-sm">
                Select your preferred plan duration and generate your personalized schedule
              </p>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
              {[
                { key: "weekly", label: "Weekly", sub: "1 Week (7 days)" },
                { key: "monthly", label: "Monthly", sub: "4 Weeks (28 days)" },
                { key: "quarterly", label: "Quarterly", sub: "12 Weeks (84 days)" },
                { key: "annually", label: "Annually", sub: "52 Weeks (364 days)" },
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setDuration(opt.key)}
                  className={`p-3 rounded-xl border-2 text-left transition-all ${
                    duration === opt.key
                      ? "border-[#CB3432] bg-[#FBEBEB] text-[#CB3432] shadow-sm"
                      : "border-gray-200 bg-white text-gray-700 hover:border-[#CB3432]/50"
                  }`}
                >
                  <div className="font-bold text-sm">{opt.label}</div>
                  <div className="text-xs opacity-80">{opt.sub}</div>
                </button>
              ))}
            </div>

            <button
              onClick={generateMealPlan}
              disabled={generating}
              className={`w-full py-3 px-6 bg-gradient-to-r ${getPlanColor()} text-white rounded-xl font-semibold hover:shadow-lg transition-all disabled:opacity-50`}
            >
              {generating ? (
                <span className="flex items-center justify-center gap-2">
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Generating {duration} plan...
                </span>
              ) : (
                `Generate ${duration.charAt(0).toUpperCase() + duration.slice(1)} Meal Plan`
              )}
            </button>
          </div>
        )}
      </div>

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

export default MealPlanCalendar;

