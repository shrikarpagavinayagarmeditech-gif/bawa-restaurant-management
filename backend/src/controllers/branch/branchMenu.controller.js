
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

/**
 * Get menu belonging only to the authenticated user's
 * active branch and restaurant.
 */
export const getBranchMenu = async (req, res) => {
  try {
    const branchId = req.user?.branchId;
    const restaurantId = req.user?.restaurantId;

    if (!branchId || !restaurantId) {
      return res.status(403).json({
        success: false,
        message: "Branch or restaurant access not assigned",
      });
    }

    // Validate branch ownership and active status.
    const branch = await prisma.branch.findFirst({
      where: {
        id: branchId,
        restaurantId,
        active: true,
      },
      select: {
        id: true,
        name: true,
      },
    });

    if (!branch) {
      return res.status(403).json({
        success: false,
        message: "Branch access denied or branch is inactive",
      });
    }

    // Fetch only active food items and categories
    // belonging to the authenticated restaurant.
    const foodItems = await prisma.foodItem.findMany({
      where: {
        restaurantId,
        active: true,
        category: {
          is: {
            restaurantId,
            active: true,
          },
        },
      },
      include: {
        category: {
          select: {
            id: true,
            name: true,
          },
        },
        branchFoodRates: {
          where: {
            branchId,
            branch: {
              is: {
                restaurantId,
                active: true,
              },
            },
          },
        },
      },
      orderBy: [
        {
          category: {
            name: "asc",
          },
        },
        {
          sortOrder: "asc",
        },
        {
          name: "asc",
        },
      ],
    });

    const menu = foodItems.map((foodItem) => {
      const branchRate = foodItem.branchFoodRates[0] ?? null;
      const defaultRate = Number(foodItem.rate);

      const effectiveRate = branchRate
        ? Number(branchRate.rate)
        : defaultRate;

      return {
        id: foodItem.id,
        image: foodItem.image,
        name: foodItem.name,

        category: {
          id: foodItem.category.id,
          name: foodItem.category.name,
        },

        description: foodItem.description,
        defaultRate,

        branchRate: branchRate
          ? Number(branchRate.rate)
          : null,

        effectiveRate,
        hasOverride: Boolean(branchRate),
        active: foodItem.active,
      };
    });

    return res.status(200).json({
      success: true,
      message: "Branch menu fetched successfully",
      data: {
        branch: {
          id: branch.id,
          name: branch.name,
        },
        count: menu.length,
        menu,
      },
    });
  } catch (error) {
    console.error("Get branch menu error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch branch menu",
    });
  }
};
