
import prisma from "../../models/prisma.js";

/*
|--------------------------------------------------------------------------
| GET AUTHENTICATED RESTAURANT ID
|--------------------------------------------------------------------------
*/
const getRestaurantId = (req) => {
  return req.user?.restaurantId || null;
};

/*
|--------------------------------------------------------------------------
| GET ALL ORDERS - ADMIN
|--------------------------------------------------------------------------
*/
export const getOrders = async (req, res) => {
  try {
    const restaurantId = getRestaurantId(req);

    if (!restaurantId) {
      return res.status(403).json({
        success: false,
        message: "Restaurant access not assigned",
      });
    }

    const {
      branchId,
      status,
      from,
      to,
      invoiceNumber,
      holdNumber,
    } = req.query;

    // Always restrict orders to the authenticated restaurant
    const where = {
      branch: {
        is: {
          restaurantId,
        },
      },
    };

    if (branchId) {
      where.branchId = branchId;
    }

    if (status) {
      where.status = status;
    }

    if (invoiceNumber) {
      where.invoiceNumber = {
        contains: invoiceNumber,
      };
    }

    if (holdNumber) {
      where.holdNumber = {
        contains: holdNumber,
      };
    }

    if (from || to) {
      where.createdAt = {};

      if (from) {
        const startDate = new Date(`${from}T00:00:00`);

        if (Number.isNaN(startDate.getTime())) {
          return res.status(400).json({
            success: false,
            message: "Invalid start date",
          });
        }

        where.createdAt.gte = startDate;
      }

      if (to) {
        const endDate = new Date(`${to}T00:00:00`);

        if (Number.isNaN(endDate.getTime())) {
          return res.status(400).json({
            success: false,
            message: "Invalid end date",
          });
        }

        endDate.setDate(endDate.getDate() + 1);
        where.createdAt.lt = endDate;
      }
    }

    const orders = await prisma.order.findMany({
      where,
      include: {
        branch: true,
        shift: true,
        orderitem: {
          include: {
            fooditem: {
              include: {
                category: true,
              },
            },
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    const totalAmount = orders.reduce(
      (sum, order) => sum + Number(order.totalAmount),
      0
    );

    return res.status(200).json({
      success: true,
      count: orders.length,
      totalAmount,
      data: orders,
    });
  } catch (error) {
    console.error("ADMIN GET ORDERS ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch orders",
    });
  }
};

/*
|--------------------------------------------------------------------------
| GET ORDER DETAILS - ADMIN
|--------------------------------------------------------------------------
*/
export const getOrderById = async (req, res) => {
  try {
    const restaurantId = getRestaurantId(req);
    const { id } = req.params;

    if (!restaurantId) {
      return res.status(403).json({
        success: false,
        message: "Restaurant access not assigned",
      });
    }

    // Find order only if its branch belongs to this restaurant
    const order = await prisma.order.findFirst({
      where: {
        id,
        branch: {
          is: {
            restaurantId,
          },
        },
      },
      include: {
        branch: true,
        shift: true,
        orderitem: {
          include: {
            fooditem: {
              include: {
                category: true,
              },
            },
          },
        },
      },
    });

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    return res.status(200).json({
      success: true,
      data: order,
    });
  } catch (error) {
    console.error("ADMIN GET ORDER ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch order details",
    });
  }
};
