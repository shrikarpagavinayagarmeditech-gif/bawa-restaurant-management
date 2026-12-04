
import { PrismaClient } from "@prisma/client";
import { randomUUID } from "crypto";

const prisma = new PrismaClient();

/*
|--------------------------------------------------------------------------
| Get authenticated restaurant ID
|--------------------------------------------------------------------------
*/
const getRestaurantId = (req) => {
  return req.user?.restaurantId || null;
};

/*
|--------------------------------------------------------------------------
| CREATE SHIFT
|--------------------------------------------------------------------------
*/
export const createShift = async (req, res) => {
  try {
    const restaurantId = getRestaurantId(req);

    if (!restaurantId) {
      return res.status(403).json({
        success: false,
        message: "Restaurant access not assigned",
      });
    }

    const { name, startTime, endTime, isActive } = req.body;

    if (
      !name ||
      typeof name !== "string" ||
      !name.trim() ||
      !startTime ||
      !endTime
    ) {
      return res.status(400).json({
        success: false,
        message: "Name, start time and end time are required",
      });
    }

    const shiftName = name.trim();

    // Duplicate check within this restaurant only
    const existingShift = await prisma.shift.findFirst({
      where: {
        restaurantId,
        name: {
          equals: shiftName,
        },
      },
    });

    if (existingShift) {
      return res.status(409).json({
        success: false,
        message: "Shift already exists",
      });
    }

    const shift = await prisma.shift.create({
      data: {
        id: randomUUID(),
        restaurantId,
        name: shiftName,
        startTime,
        endTime,
        active: isActive !== undefined ? Boolean(isActive) : true,
      },
    });

    return res.status(201).json({
      success: true,
      message: "Shift created successfully",
      data: shift,
    });
  } catch (error) {
    console.error("Create shift error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to create shift",
    });
  }
};

/*
|--------------------------------------------------------------------------
| GET ALL SHIFTS
|--------------------------------------------------------------------------
*/
export const getShifts = async (req, res) => {
  try {
    const restaurantId = getRestaurantId(req);

    if (!restaurantId) {
      return res.status(403).json({
        success: false,
        message: "Restaurant access not assigned",
      });
    }

    const shifts = await prisma.shift.findMany({
      where: {
        restaurantId,
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return res.status(200).json({
      success: true,
      data: shifts,
    });
  } catch (error) {
    console.error("Get shifts error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch shifts",
    });
  }
};

/*
|--------------------------------------------------------------------------
| GET SHIFT BY ID
|--------------------------------------------------------------------------
*/
export const getShiftById = async (req, res) => {
  try {
    const restaurantId = getRestaurantId(req);
    const { id } = req.params;

    if (!restaurantId) {
      return res.status(403).json({
        success: false,
        message: "Restaurant access not assigned",
      });
    }

    const shift = await prisma.shift.findFirst({
      where: {
        id,
        restaurantId,
      },
      include: {
        orders: {
          orderBy: {
            createdAt: "desc",
          },
          take: 20,
        },
      },
    });

    if (!shift) {
      return res.status(404).json({
        success: false,
        message: "Shift not found",
      });
    }

    return res.status(200).json({
      success: true,
      data: shift,
    });
  } catch (error) {
    console.error("Get shift error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch shift",
    });
  }
};

/*
|--------------------------------------------------------------------------
| UPDATE SHIFT
|--------------------------------------------------------------------------
*/
export const updateShift = async (req, res) => {
  try {
    const restaurantId = getRestaurantId(req);
    const { id } = req.params;

    const {
      name,
      startTime,
      endTime,
      isActive,
    } = req.body;

    if (!restaurantId) {
      return res.status(403).json({
        success: false,
        message: "Restaurant access not assigned",
      });
    }

    // Verify ownership before updating
    const existingShift = await prisma.shift.findFirst({
      where: {
        id,
        restaurantId,
      },
    });

    if (!existingShift) {
      return res.status(404).json({
        success: false,
        message: "Shift not found",
      });
    }

    // Duplicate name check within the same restaurant
    if (name !== undefined) {
      if (typeof name !== "string" || !name.trim()) {
        return res.status(400).json({
          success: false,
          message: "Shift name cannot be empty",
        });
      }

      const duplicateShift = await prisma.shift.findFirst({
        where: {
          restaurantId,
          name: {
            equals: name.trim(),
          },
          NOT: {
            id,
          },
        },
      });

      if (duplicateShift) {
        return res.status(409).json({
          success: false,
          message: "Another shift with this name already exists",
        });
      }
    }

    const updateData = {};

    if (name !== undefined) {
      updateData.name = name.trim();
    }

    if (startTime !== undefined) {
      updateData.startTime = startTime;
    }

    if (endTime !== undefined) {
      updateData.endTime = endTime;
    }

    // Frontend sends isActive; Prisma field is active
    if (isActive !== undefined) {
      updateData.active = Boolean(isActive);
    }

    const result = await prisma.shift.updateMany({
      where: {
        id,
        restaurantId,
      },
      data: updateData,
    });

    if (result.count === 0) {
      return res.status(404).json({
        success: false,
        message: "Shift not found",
      });
    }

    const shift = await prisma.shift.findFirst({
      where: {
        id,
        restaurantId,
      },
    });

    return res.status(200).json({
      success: true,
      message: "Shift updated successfully",
      data: shift,
    });
  } catch (error) {
    console.error("Update shift error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update shift",
    });
  }
};

/*
|--------------------------------------------------------------------------
| DELETE / DEACTIVATE SHIFT
|--------------------------------------------------------------------------
*/
export const deleteShift = async (req, res) => {
  try {
    const restaurantId = getRestaurantId(req);
    const { id } = req.params;

    if (!restaurantId) {
      return res.status(403).json({
        success: false,
        message: "Restaurant access not assigned",
      });
    }

    const existingShift = await prisma.shift.findFirst({
      where: {
        id,
        restaurantId,
      },
    });

    if (!existingShift) {
      return res.status(404).json({
        success: false,
        message: "Shift not found",
      });
    }

    // Preserve historical orders; deactivate instead of deleting
    const result = await prisma.shift.updateMany({
      where: {
        id,
        restaurantId,
      },
      data: {
        active: false,
      },
    });

    if (result.count === 0) {
      return res.status(404).json({
        success: false,
        message: "Shift not found",
      });
    }

    const shift = await prisma.shift.findFirst({
      where: {
        id,
        restaurantId,
      },
    });

    return res.status(200).json({
      success: true,
      message: "Shift deactivated successfully",
      data: shift,
    });
  } catch (error) {
    console.error("Delete shift error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to deactivate shift",
    });
  }
};
