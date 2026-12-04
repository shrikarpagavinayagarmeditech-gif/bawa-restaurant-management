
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
| CREATE CATEGORY
|--------------------------------------------------------------------------
*/

export const createCategory = async (req, res) => {
  try {
    const restaurantId = getRestaurantId(req, res);
    if (!restaurantId) return;

    const name = String(req.body.name ?? "").trim();

    if (!name) {
      return res.status(400).json({
        success: false,
        message: "Category name is required",
      });
    }

    const existingCategory = await prisma.category.findFirst({
      where: {
        restaurantId,
        name,
      },
    });

    if (existingCategory) {
      return res.status(409).json({
        success: false,
        message: "Category already exists",
      });
    }

    const category = await prisma.category.create({
      data: {
        id: randomUUID(),
        restaurantId,
        name,
      },
    });

    return res.status(201).json({
      success: true,
      message: "Category created successfully",
      data: category,
    });
  } catch (error) {
    console.error("Create Category Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to create category",
    });
  }
};

/*
|--------------------------------------------------------------------------
| GET ALL CATEGORIES
|--------------------------------------------------------------------------
*/

export const getCategories = async (req, res) => {
  try {
    const restaurantId = getRestaurantId(req, res);
    if (!restaurantId) return;

    const categories = await prisma.category.findMany({
      where: {
        restaurantId,
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return res.status(200).json({
      success: true,
      message: "Categories fetched successfully",
      data: categories,
    });
  } catch (error) {
    console.error("Get Categories Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch categories",
    });
  }
};

/*
|--------------------------------------------------------------------------
| GET CATEGORY BY ID
|--------------------------------------------------------------------------
*/

export const getCategoryById = async (req, res) => {
  try {
    const restaurantId = getRestaurantId(req, res);
    if (!restaurantId) return;

    const { id } = req.params;

    const category = await prisma.category.findFirst({
      where: {
        id,
        restaurantId,
      },
      include: {
        foodItems: true,
      },
    });

    if (!category) {
      return res.status(404).json({
        success: false,
        message: "Category not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Category fetched successfully",
      data: category,
    });
  } catch (error) {
    console.error("Get Category Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch category",
    });
  }
};

/*
|--------------------------------------------------------------------------
| UPDATE CATEGORY
|--------------------------------------------------------------------------
*/

export const updateCategory = async (req, res) => {
  try {
    const restaurantId = getRestaurantId(req, res);
    if (!restaurantId) return;

    const { id } = req.params;
    const { name, active } = req.body;

    const existingCategory = await prisma.category.findFirst({
      where: {
        id,
        restaurantId,
      },
    });

    if (!existingCategory) {
      return res.status(404).json({
        success: false,
        message: "Category not found",
      });
    }

    let trimmedName;

    if (name !== undefined) {
      trimmedName = String(name).trim();

      if (!trimmedName) {
        return res.status(400).json({
          success: false,
          message: "Category name cannot be empty",
        });
      }
    }

    if (
      trimmedName !== undefined &&
      trimmedName !== existingCategory.name
    ) {
      const duplicate = await prisma.category.findFirst({
        where: {
          restaurantId,
          name: trimmedName,
          NOT: {
            id,
          },
        },
      });

      if (duplicate) {
        return res.status(409).json({
          success: false,
          message: "Category name already exists",
        });
      }
    }

    const updateData = {};

    if (trimmedName !== undefined) {
      updateData.name = trimmedName;
    }

    if (active !== undefined) {
      updateData.active =
        active === true || active === "true" || active === 1 || active === "1";
    }

    await prisma.category.updateMany({
      where: {
        id,
        restaurantId,
      },
      data: updateData,
    });

    const category = await prisma.category.findFirst({
      where: {
        id,
        restaurantId,
      },
    });

    return res.status(200).json({
      success: true,
      message: "Category updated successfully",
      data: category,
    });
  } catch (error) {
    console.error("Update Category Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update category",
    });
  }
};

/*
|--------------------------------------------------------------------------
| DELETE / DEACTIVATE CATEGORY
|--------------------------------------------------------------------------
*/

export const deleteCategory = async (req, res) => {
  try {
    const restaurantId = getRestaurantId(req, res);
    if (!restaurantId) return;

    const { id } = req.params;

    const existingCategory = await prisma.category.findFirst({
      where: {
        id,
        restaurantId,
      },
    });

    if (!existingCategory) {
      return res.status(404).json({
        success: false,
        message: "Category not found",
      });
    }

    await prisma.category.updateMany({
      where: {
        id,
        restaurantId,
      },
      data: {
        active: false,
      },
    });

    const category = await prisma.category.findFirst({
      where: {
        id,
        restaurantId,
      },
    });

    return res.status(200).json({
      success: true,
      message: "Category deactivated successfully",
      data: category,
    });
  } catch (error) {
    console.error("Delete Category Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to deactivate category",
    });
  }
};
