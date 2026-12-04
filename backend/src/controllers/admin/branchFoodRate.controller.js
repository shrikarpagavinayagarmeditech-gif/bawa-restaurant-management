
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

/*
|--------------------------------------------------------------------------
| TENANT HELPER
|--------------------------------------------------------------------------
*/

const getRestaurantId = (req, res) => {
  const restaurantId = req.user?.restaurantId;

  if (!restaurantId) {
    res.status(403).json({
      success: false,
      message: "Restaurant access is not assigned to this account",
    });

    return null;
  }

  return restaurantId;
};

/*
|--------------------------------------------------------------------------
| SET BRANCH FOOD RATE
|--------------------------------------------------------------------------
*/

export const setBranchFoodRate = async (req, res) => {
  try {
    const restaurantId = getRestaurantId(req, res);
    if (!restaurantId) return;

    const { branchId, foodItemId, rate } = req.body;

    if (!branchId || !foodItemId || rate === undefined) {
      return res.status(400).json({
        success: false,
        message: "Branch, food item and rate are required",
      });
    }

    const numericRate = Number(rate);

    if (!Number.isFinite(numericRate) || numericRate < 0) {
      return res.status(400).json({
        success: false,
        message: "Rate must be a valid positive number",
      });
    }

    // Branch must belong to the logged-in restaurant.
    const branch = await prisma.branch.findFirst({
      where: {
        id: branchId,
        restaurantId,
      },
    });

    if (!branch) {
      return res.status(404).json({
        success: false,
        message: "Branch not found",
      });
    }

    // Food item must belong to the same restaurant.
    const foodItem = await prisma.foodItem.findFirst({
      where: {
        id: foodItemId,
        restaurantId,
      },
    });

    if (!foodItem) {
      return res.status(404).json({
        success: false,
        message: "Food item not found",
      });
    }

    const branchRate = await prisma.branchFoodRate.upsert({
      where: {
        branchId_foodItemId: {
          branchId,
          foodItemId,
        },
      },
      update: {
        rate: numericRate,
      },
      create: {
        branchId,
        foodItemId,
        rate: numericRate,
      },
      include: {
        branch: true,
        fooditem: {
          include: {
            category: true,
          },
        },
      },
    });

    return res.status(200).json({
      success: true,
      message: "Branch food rate saved successfully",
      data: branchRate,
    });
  } catch (error) {
    console.error("Set branch food rate error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to save branch food rate",
    });
  }
};

/*
|--------------------------------------------------------------------------
| GET BRANCH FOOD RATES
|--------------------------------------------------------------------------
*/

export const getBranchFoodRates = async (req, res) => {
  try {
    const restaurantId = getRestaurantId(req, res);
    if (!restaurantId) return;

    const { branchId } = req.params;

    // Verify branch ownership before fetching its rates.
    const branch = await prisma.branch.findFirst({
      where: {
        id: branchId,
        restaurantId,
      },
    });

    if (!branch) {
      return res.status(404).json({
        success: false,
        message: "Branch not found",
      });
    }

    const foodItems = await prisma.foodItem.findMany({
      where: {
        restaurantId,
        active: true,
        category: {
          restaurantId,
          active: true,
        },
      },
      include: {
        category: true,
        branchFoodRates: {
          where: {
            branchId,
            branch: {
              restaurantId,
            },
          },
        },
      },
      orderBy: {
        name: "asc",
      },
    });

    const data = foodItems.map((foodItem) => {
      const branchRate = foodItem.branchFoodRates[0];

      return {
        foodItemId: foodItem.id,
        foodName: foodItem.name,
        categoryId: foodItem.categoryId,
        categoryName: foodItem.category.name,

        defaultRate: Number(foodItem.rate),

        branchRate: branchRate
          ? Number(branchRate.rate)
          : null,

        effectiveRate: branchRate
          ? Number(branchRate.rate)
          : Number(foodItem.rate),

        hasOverride: Boolean(branchRate),
      };
    });

    return res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    console.error("Get branch food rates error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch branch food rates",
    });
  }
};

/*
|--------------------------------------------------------------------------
| DELETE BRANCH FOOD RATE OVERRIDE
|--------------------------------------------------------------------------
*/

export const deleteBranchFoodRate = async (req, res) => {
  try {
    const restaurantId = getRestaurantId(req, res);
    if (!restaurantId) return;

    const { branchId, foodItemId } = req.params;

    // Verify both records belong to this restaurant.
    const existingRate = await prisma.branchFoodRate.findFirst({
      where: {
        branchId,
        foodItemId,
        branch: {
          restaurantId,
        },
        fooditem: {
          restaurantId,
        },
      },
    });

    if (!existingRate) {
      return res.status(404).json({
        success: false,
        message: "Branch rate override not found",
      });
    }

    await prisma.branchFoodRate.deleteMany({
      where: {
        branchId,
        foodItemId,
        branch: {
          restaurantId,
        },
        fooditem: {
          restaurantId,
        },
      },
    });

    return res.status(200).json({
      success: true,
      message: "Branch rate override removed. Default rate will be used.",
    });
  } catch (error) {
    console.error("Delete branch food rate error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to remove branch food rate",
    });
  }
};
