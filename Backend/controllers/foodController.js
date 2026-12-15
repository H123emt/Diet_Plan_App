import Food from "../models/foodModel.js";
import Disease from "../models/diseaseModel.js";
import AvoidFood from "../models/avoidFoodModel.js";

// ➤ CREATE FOOD


export const createFood = async (req, res) => {
  try {
    // Extract raw values from form-data body
    const {
      name,
      type,
      category,
      price,
      description,
      nutrients: rawNutrients,
      vitamins: rawVitamins,
      minerals: rawMinerals,
      best_time: rawBestTime,
      allergens: rawAllergens,
      servingSize,
      prepTimeMinutes,
      recipeSteps: rawRecipeSteps,
      location,
    } = req.body;

    // file (image) if uploaded via multer
    const image = req.file ? req.file.path : null;

    // --- PARSE nutrients (we appended JSON.stringify(nutrients) in frontend)
    let nutrients = {};
    if (rawNutrients) {
      try {
        nutrients = typeof rawNutrients === "string" ? JSON.parse(rawNutrients) : rawNutrients;
      } catch (err) {
        return res.status(400).json({ success: false, msg: "Invalid nutrients format" });
      }
    }

    // --- PARSE vitamins/minerals (we expect JSON string -> array of objects)
    let vitamins = [];
    let minerals = [];
    if (rawVitamins) {
      try {
        vitamins = typeof rawVitamins === "string" ? JSON.parse(rawVitamins) : rawVitamins;
      } catch (err) {
        return res.status(400).json({ success: false, msg: "Invalid vitamins format" });
      }
    }

    if (rawMinerals) {
      try {
        minerals = typeof rawMinerals === "string" ? JSON.parse(rawMinerals) : rawMinerals;
      } catch (err) {
        return res.status(400).json({ success: false, msg: "Invalid minerals format" });
      }
    }

    // --- PARSE best_time (frontend sends JSON.stringify(array) already)
    let best_time = [];
    if (rawBestTime) {
      try {
        best_time = typeof rawBestTime === "string" ? JSON.parse(rawBestTime) : rawBestTime;
      } catch (err) {
        return res.status(400).json({ success: false, msg: "Invalid best_time format" });
      }
    }

    // --- PARSE diseases
    // If frontend appended selectedDiseases.forEach(id => fd.append("diseases[]", id))
    // express/multer often makes req.body.diseases an array OR sometimes req.body['diseases[]'].
    let diseases = [];
    if (req.body.diseases) {
      diseases = Array.isArray(req.body.diseases) ? req.body.diseases : [req.body.diseases];
    } else if (req.body["diseases[]"]) {
      diseases = Array.isArray(req.body["diseases[]"]) ? req.body["diseases[]"] : [req.body["diseases[]"]];
    }

    const parseArrayField = (val) => {
      if (!val) return [];
      if (Array.isArray(val)) return val;
      try { return JSON.parse(val); } catch { return [val]; }
    };

    const avoidForDiseases = parseArrayField(req.body.avoidForDiseases || req.body["avoidForDiseases[]"]);
    const recommendedForDiseases = parseArrayField(req.body.recommendedForDiseases || req.body["recommendedForDiseases[]"]);
    const allergens = parseArrayField(rawAllergens);
    const recipeSteps = parseArrayField(rawRecipeSteps);

    // --- Create the food document
    const newFood = await Food.create({
      name,
      type,
      category,
      price,
      description,
      nutrients,
      vitamins,
      minerals,
      best_time,
      diseases,
      avoidForDiseases,
      recommendedForDiseases,
      allergens,
      servingSize: servingSize || "1 serving",
      prepTimeMinutes: prepTimeMinutes ? Number(prepTimeMinutes) : 15,
      recipeSteps,
      location,
      image,
    });

    return res.status(201).json({ success: true, data: newFood });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ success: false, msg: error.message });
  }
};



// ➤ UPDATE FOOD
export const updateFood = async (req, res) => {
  try {
    const foodId = req.params.id;

    // Extract fields from request body
    const {
      name,
      type,
      category,
      price,
      description,
      nutrients: rawNutrients,
      vitamins: rawVitamins,
      minerals: rawMinerals,
      best_time: rawBestTime,
      allergens: rawAllergens,
      servingSize,
      prepTimeMinutes,
      recipeSteps: rawRecipeSteps,
      location,
    } = req.body;

    // Parse nutrients
    let nutrients = {};
    if (rawNutrients) {
      try {
        nutrients = typeof rawNutrients === "string" ? JSON.parse(rawNutrients) : rawNutrients;
      } catch (err) {
        return res.status(400).json({ success: false, msg: "Invalid nutrients format" });
      }
    }

    // Parse vitamins
    let vitamins = [];
    if (rawVitamins) {
      try {
        vitamins = typeof rawVitamins === "string" ? JSON.parse(rawVitamins) : rawVitamins;
      } catch (err) {
        return res.status(400).json({ success: false, msg: "Invalid vitamins format" });
      }
    }

    // Parse minerals
    let minerals = [];
    if (rawMinerals) {
      try {
        minerals = typeof rawMinerals === "string" ? JSON.parse(rawMinerals) : rawMinerals;
      } catch (err) {
        return res.status(400).json({ success: false, msg: "Invalid minerals format" });
      }
    }

    // Parse best_time
    let best_time = [];
    if (rawBestTime) {
      try {
        best_time = typeof rawBestTime === "string" ? JSON.parse(rawBestTime) : rawBestTime;
      } catch (err) {
        return res.status(400).json({ success: false, msg: "Invalid best_time format" });
      }
    }

    // Parse diseases (array)
    let diseases = [];
    if (req.body.diseases) {
      diseases = Array.isArray(req.body.diseases) ? req.body.diseases : [req.body.diseases];
    } else if (req.body["diseases[]"]) {
      diseases = Array.isArray(req.body["diseases[]"]) ? req.body["diseases[]"] : [req.body["diseases[]"]];
    }

    const parseOptArray = (val) => {
      if (val === undefined) return undefined;
      if (Array.isArray(val)) return val;
      try { return JSON.parse(val); } catch { return [val]; }
    };
    const avoidForDiseases = parseOptArray(req.body.avoidForDiseases || req.body["avoidForDiseases[]"]);
    const recommendedForDiseases = parseOptArray(req.body.recommendedForDiseases || req.body["recommendedForDiseases[]"]);
    const allergens = parseOptArray(rawAllergens);
    const recipeSteps = parseOptArray(rawRecipeSteps);

    // Image handling: use new uploaded image if present, else keep old
    const image = req.file ? req.file.path : undefined;

    // Prepare update object, only include fields if they are defined to avoid overwriting unintentionally
    const updateData = {
      ...(name !== undefined && { name }),
      ...(type !== undefined && { type }),
      ...(category !== undefined && { category }),
      ...(price !== undefined && { price }),
      ...(description !== undefined && { description }),
      ...(rawNutrients !== undefined && { nutrients }),
      ...(rawVitamins !== undefined && { vitamins }),
      ...(rawMinerals !== undefined && { minerals }),
      ...(rawBestTime !== undefined && { best_time }),
      ...(diseases.length > 0 && { diseases }),
      ...(avoidForDiseases !== undefined && { avoidForDiseases }),
      ...(recommendedForDiseases !== undefined && { recommendedForDiseases }),
      ...(allergens !== undefined && { allergens }),
      ...(servingSize !== undefined && { servingSize }),
      ...(prepTimeMinutes !== undefined && { prepTimeMinutes: Number(prepTimeMinutes) }),
      ...(recipeSteps !== undefined && { recipeSteps }),
      ...(location !== undefined && { location }),
      ...(image !== undefined && { image }),
    };

    // Find and update the food document
    const updatedFood = await Food.findByIdAndUpdate(foodId, updateData, { new: true });

    if (!updatedFood) {
      return res.status(404).json({ success: false, msg: "Food not found" });
    }

    res.status(200).json({ success: true, data: updatedFood });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, msg: error.message });
  }
};


// ➤ GET ALL FOODS (with populated diseases + avoidFood + image access)
export const getFoods = async (req, res) => {
  try {
    const foods = await Food.find()
      .populate("diseases", "name")
      .populate("avoidForDiseases", "name")
      .populate("recommendedForDiseases", "name");

    res.status(200).json({ success: true, data: foods });
  } catch (error) {
    res.status(500).json({ success: false, msg: error.message });
  }
};

// ➤ GET SINGLE FOOD
export const getFoodById = async (req, res) => {
  try {
    const food = await Food.findById(req.params.id)
      .populate("diseases", "name")
      .populate("avoidForDiseases", "name")
      .populate("recommendedForDiseases", "name");

    res.status(200).json({ success: true, data: food });
  } catch (error) {
    res.status(500).json({ success: false, msg: error.message });
  }
};
