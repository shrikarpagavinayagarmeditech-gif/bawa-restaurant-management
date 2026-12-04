
import { PrismaClient } from "@prisma/client";
import { randomUUID } from "crypto";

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
| CREATE FOOD ITEM
|--------------------------------------------------------------------------
*/

export const createFoodItem = async (req, res) => {
  try {
    const restaurantId = getRestaurantId(req, res);
    if (!restaurantId) return;

    const { categoryId, name, rate, description } = req.body;

    if (!categoryId || !name || rate === undefined) {
      return res.status(400).json({
        success: false,
        message: "Category, food name and rate are required",
      });
    }

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Food image is required",
      });
    }

    // Category must belong to the logged-in restaurant.
    const category = await prisma.category.findFirst({
      where: {
        id: categoryId,
        restaurantId,
      },
    });

    if (!category) {
      return res.status(404).json({
        success: false,
        message: "Category not found",
      });
    }

    if (!category.active) {
      return res.status(400).json({
        success: false,
        message: "Cannot add food to an inactive category",
      });
    }

    const numericRate = Number(rate);

    if (!Number.isFinite(numericRate) || numericRate < 0) {
      return res.status(400).json({
        success: false,
        message: "Rate must be a valid positive number",
      });
    }

    const trimmedName = String(name).trim();

    if (!trimmedName) {
      return res.status(400).json({
        success: false,
        message: "Food name cannot be empty",
      });
    }

    const existingFoodItem = await prisma.foodItem.findFirst({
      where: {
        restaurantId,
        name: { equals: trimmedName },
        categoryId,
      },
    });

    if (existingFoodItem) {
      return res.status(409).json({
        success: false,
        message: "Food item already exists in this category",
      });
    }

    const imagePath = `/uploads/food-items/${req.file.filename}`;

    const lastItem = await prisma.foodItem.aggregate({
      where: {
        restaurantId,
        categoryId,
      },
      _max: {
        sortOrder: true,
      },
    });

    const nextSortOrder = (lastItem._max.sortOrder ?? 0) + 1;

    const foodItem = await prisma.foodItem.create({
      data: {
        id: randomUUID(),
        restaurantId,
        image: imagePath,
        categoryId,
        name: trimmedName,
        rate: numericRate,
        description: description?.trim() || null,
        active: true,
        sortOrder: nextSortOrder,
      },
      include: {
        category: true,
      },
    });

    return res.status(201).json({
      success: true,
      message: "Food item created successfully",
      data: foodItem,
    });
  } catch (error) {
    console.error("Create food item error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to create food item",
    });
  }
};

/*
|--------------------------------------------------------------------------
| GET ALL FOOD ITEMS
|--------------------------------------------------------------------------
*/

export const getFoodItems = async (req, res) => {
  try {
    const restaurantId = getRestaurantId(req, res);
    if (!restaurantId) return;

    const foodItems = await prisma.foodItem.findMany({
      where: {
        restaurantId,
      },
      include: {
        category: true,
        branchFoodRates: {
          include: {
            branch: true,
          },
        },
      },
      orderBy: [
        { category: { name: "asc" } },
        { sortOrder: "asc" },
        { name: "asc" },
      ],
    });

    return res.status(200).json({
      success: true,
      data: foodItems,
    });
  } catch (error) {
    console.error("Get food items error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch food items",
    });
  }
};

/*
|--------------------------------------------------------------------------
| REORDER FOOD ITEMS
|--------------------------------------------------------------------------
*/

export const reorderFoodItems = async (req, res) => {
  try {
    const restaurantId = getRestaurantId(req, res);
    if (!restaurantId) return;

    const { categoryId, itemIds } = req.body;

    if (!categoryId || !Array.isArray(itemIds)) {
      return res.status(400).json({
        success: false,
        message: "Category ID and item IDs are required",
      });
    }

    if (itemIds.some((id) => typeof id !== "string" || !id.trim())) {
      return res.status(400).json({
        success: false,
        message: "Invalid food item ID",
      });
    }

    if (new Set(itemIds).size !== itemIds.length) {
      return res.status(400).json({
        success: false,
        message: "Duplicate food item IDs are not allowed",
      });
    }

    const category = await prisma.category.findFirst({
      where: {
        id: categoryId,
        restaurantId,
      },
    });

    if (!category) {
      return res.status(404).json({
        success: false,
        message: "Category not found",
      });
    }

    const categoryItems = await prisma.foodItem.findMany({
      where: {
        categoryId,
        restaurantId,
      },
      select: {
        id: true,
      },
    });

    const existingIds = new Set(categoryItems.map((item) => item.id));
    const submittedIds = new Set(itemIds);

    const allItemsIncluded =
      categoryItems.length === itemIds.length &&
      categoryItems.every((item) => submittedIds.has(item.id));

    const allItemsBelongToCategory =
      itemIds.every((id) => existingIds.has(id));

    if (!allItemsIncluded || !allItemsBelongToCategory) {
      return res.status(400).json({
        success: false,
        message:
          "The submitted list must contain every food item in this category exactly once",
      });
    }

    if (itemIds.length > 0) {
      await prisma.$transaction(
        itemIds.map((id, index) =>
          prisma.foodItem.updateMany({
            where: {
              id,
              restaurantId,
              categoryId,
            },
            data: {
              sortOrder: index + 1,
            },
          })
        )
      );
    }

    const updatedItems = await prisma.foodItem.findMany({
      where: {
        categoryId,
        restaurantId,
      },
      include: {
        category: true,
        branchFoodRates: {
          include: {
            branch: true,
          },
        },
      },
      orderBy: [
        { sortOrder: "asc" },
        { name: "asc" },
      ],
    });

    return res.status(200).json({
      success: true,
      message: "Food item order saved successfully",
      data: updatedItems,
    });
  } catch (error) {
    console.error("Reorder food items error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to save food item order",
    });
  }
};

/*
|--------------------------------------------------------------------------
| GET FOOD ITEM BY ID
|--------------------------------------------------------------------------
*/

export const getFoodItemById = async (req, res) => {
  try {
    const restaurantId = getRestaurantId(req, res);
    if (!restaurantId) return;

    const { id } = req.params;

    const foodItem = await prisma.foodItem.findFirst({
      where: {
        id,
        restaurantId,
      },
      include: {
        category: true,
        branchFoodRates: {
          include: {
            branch: true,
          },
        },
      },
    });

    if (!foodItem) {
      return res.status(404).json({
        success: false,
        message: "Food item not found",
      });
    }

    return res.status(200).json({
      success: true,
      data: foodItem,
    });
  } catch (error) {
    console.error("Get food item error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch food item",
    });
  }
};

/*
|--------------------------------------------------------------------------
| UPDATE FOOD ITEM
|--------------------------------------------------------------------------
*/

export const updateFoodItem = async (req, res) => {
  try {
    const restaurantId = getRestaurantId(req, res);
    if (!restaurantId) return;

    const { id } = req.params;

    const {
      categoryId,
      name,
      rate,
      description,
      active,
    } = req.body;

    const existingFoodItem = await prisma.foodItem.findFirst({
      where: {
        id,
        restaurantId,
      },
    });

    if (!existingFoodItem) {
      return res.status(404).json({
        success: false,
        message: "Food item not found",
      });
    }

    const targetCategoryId =
      categoryId !== undefined
        ? categoryId
        : existingFoodItem.categoryId;

    if (categoryId !== undefined) {
      const category = await prisma.category.findFirst({
        where: {
          id: categoryId,
          restaurantId,
        },
      });

      if (!category) {
        return res.status(404).json({
          success: false,
          message: "Category not found",
        });
      }

      if (!category.active) {
        return res.status(400).json({
          success: false,
          message: "Cannot assign an inactive category",
        });
      }
    }

    if (name !== undefined) {
      const trimmedName = String(name).trim();

      if (!trimmedName) {
        return res.status(400).json({
          success: false,
          message: "Food name cannot be empty",
        });
      }

      const duplicateFoodItem = await prisma.foodItem.findFirst({
        where: {
          restaurantId,
          name: { equals: trimmedName },
          categoryId: targetCategoryId,
          NOT: { id },
        },
      });

      if (duplicateFoodItem) {
        return res.status(409).json({
          success: false,
          message: "Another food item with this name already exists",
        });
      }
    }

    const updateData = {};

    // IMAGE
    if (req.file) {
      updateData.image = `/uploads/food-items/${req.file.filename}`;
    }

    // CATEGORY
    if (categoryId !== undefined) {
      updateData.categoryId = categoryId;

      if (categoryId !== existingFoodItem.categoryId) {
        const lastItem = await prisma.foodItem.aggregate({
          where: {
            restaurantId,
            categoryId,
          },
          _max: {
            sortOrder: true,
          },
        });

        updateData.sortOrder = (lastItem._max.sortOrder ?? 0) + 1;
      }
    }

    // NAME
    if (name !== undefined) {
      updateData.name = String(name).trim();
    }

    // RATE
    if (rate !== undefined) {
      const numericRate = Number(rate);

      if (!Number.isFinite(numericRate) || numericRate < 0) {
        return res.status(400).json({
          success: false,
          message: "Rate must be a valid positive number",
        });
      }

      updateData.rate = numericRate;
    }

    // DESCRIPTION
    if (description !== undefined) {
      updateData.description = description?.trim() || null;
    }

    // ACTIVE
    if (active !== undefined) {
      updateData.active =
        active === true || active === "true";
    }

    await prisma.foodItem.updateMany({
      where: {
        id,
        restaurantId,
      },
      data: updateData,
    });

    const foodItem = await prisma.foodItem.findFirst({
      where: {
        id,
        restaurantId,
      },
      include: {
        category: true,
        branchFoodRates: {
          include: {
            branch: true,
          },
        },
      },
    });

    return res.status(200).json({
      success: true,
      message: "Food item updated successfully",
      data: foodItem,
    });
  } catch (error) {
    console.error("Update food item error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update food item",
    });
  }
};

/*
|--------------------------------------------------------------------------
| DELETE / DEACTIVATE FOOD ITEM
|--------------------------------------------------------------------------
*/

export const deleteFoodItem = async (req, res) => {
  try {
    const restaurantId = getRestaurantId(req, res);
    if (!restaurantId) return;

    const { id } = req.params;

    const existingFoodItem = await prisma.foodItem.findFirst({
      where: {
        id,
        restaurantId,
      },
    });

    if (!existingFoodItem) {
      return res.status(404).json({
        success: false,
        message: "Food item not found",
      });
    }

    await prisma.foodItem.updateMany({
      where: {
        id,
        restaurantId,
      },
      data: {
        active: false,
      },
    });

    const foodItem = await prisma.foodItem.findFirst({
      where: {
        id,
        restaurantId,
      },
    });

    return res.status(200).json({
      success: true,
      message: "Food item deactivated successfully",
      data: foodItem,
    });
  } catch (error) {
    console.error("Delete food item error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to deactivate food item",
    });
  }
};
