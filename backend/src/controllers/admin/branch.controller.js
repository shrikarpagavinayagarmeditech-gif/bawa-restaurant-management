
import bcrypt from "bcryptjs";
import { PrismaClient, Prisma } from "@prisma/client";
import { randomUUID } from "crypto";

const prisma = new PrismaClient();

/*
|--------------------------------------------------------------------------
| RESTAURANT TENANT HELPER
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
| CREATE BRANCH
|--------------------------------------------------------------------------
*/

export const createBranch = async (req, res) => {
  try {
    const restaurantId = getRestaurantId(req, res);
    if (!restaurantId) return;

    const {
      name,
      address,
      logo,
      phone,
      gstNumber,
      username,
      password,
    } = req.body;

    const branchName = String(name ?? "").trim();
    const branchAddress = String(address ?? "").trim();
    const branchPhone = String(phone ?? "").trim();
    const branchUsername = String(username ?? "").trim();

    if (
      !branchName ||
      !branchAddress ||
      !branchPhone ||
      !branchUsername ||
      typeof password !== "string" ||
      !password
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Branch name, address, phone, username and password are required",
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: "Password must contain at least 6 characters",
      });
    }

    // Confirm the restaurant exists and is active.
    const restaurant = await prisma.restaurant.findFirst({
      where: {
        id: restaurantId,
        active: true,
      },
      select: {
        id: true,
      },
    });

    if (!restaurant) {
      return res.status(403).json({
        success: false,
        message: "Restaurant is not active or does not exist",
      });
    }

    // Usernames are globally unique in the existing database.
    const existingUser = await prisma.user.findUnique({
      where: {
        username: branchUsername,
      },
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "Username already exists",
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const result = await prisma.$transaction(async (tx) => {
      const branch = await tx.branch.create({
        data: {
          id: randomUUID(),
          restaurantId,
          name: branchName,
          address: branchAddress,
          phone: branchPhone,
          logo: logo || null,
          gstNumber: gstNumber || null,
          active: true,
        },
      });

      const branchUser = await tx.user.create({
        data: {
          username: branchUsername,
          passwordHash,
          role: "BRANCH",
          restaurantId,
          branchId: branch.id,
          active: true,
        },
      });

      return {
        branch,
        branchUser,
      };
    });

    return res.status(201).json({
      success: true,
      message: "Branch created successfully",
      data: {
        branch: result.branch,
        user: {
          id: result.branchUser.id,
          username: result.branchUser.username,
          role: result.branchUser.role,
        },
      },
    });
  } catch (error) {
    console.error("Create Branch Error:", error);

    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return res.status(409).json({
        success: false,
        message: "Username already exists or duplicate branch data",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Failed to create branch",
    });
  }
};

/*
|--------------------------------------------------------------------------
| GET ALL BRANCHES
|--------------------------------------------------------------------------
*/

export const getBranches = async (req, res) => {
  try {
    const restaurantId = getRestaurantId(req, res);
    if (!restaurantId) return;

    // Only branches belonging to this restaurant.
    const branches = await prisma.branch.findMany({
      where: {
        restaurantId,
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    const branchIds = branches.map((branch) => branch.id);

    // Fetch only users belonging to this restaurant and its branches.
    const users = branchIds.length
      ? await prisma.user.findMany({
        where: {
          restaurantId,
          branchId: {
            in: branchIds,
          },
          role: "BRANCH",
        },
        select: {
          id: true,
          username: true,
          role: true,
          active: true,
          createdAt: true,
          branchId: true,
        },
      })
      : [];

    const userMap = new Map();

    users.forEach((user) => {
      if (!userMap.has(user.branchId)) {
        userMap.set(user.branchId, []);
      }

      userMap.get(user.branchId).push(user);
    });

    const result = branches.map((branch) => ({
      ...branch,
      users: userMap.get(branch.id) || [],
      user: userMap.get(branch.id)?.[0] || null,
    }));

    return res.status(200).json({
      success: true,
      message: "Branches fetched successfully",
      data: result,
    });
  } catch (error) {
    console.error("Get Branches Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch branches",
    });
  }
};

/*
|--------------------------------------------------------------------------
| GET BRANCH BY ID
|--------------------------------------------------------------------------
*/

export const getBranchById = async (req, res) => {
  try {
    const restaurantId = getRestaurantId(req, res);
    if (!restaurantId) return;

    const { id } = req.params;

    const branch = await prisma.branch.findFirst({
      where: {
        id,
        restaurantId,
      },
    });

    if (!branch) {
      return res.status(404).json({
        success: false,
        message: "Branch not found",
      });
    }

    const users = await prisma.user.findMany({
      where: {
        branchId: id,
        restaurantId,
        role: "BRANCH",
      },
      select: {
        id: true,
        username: true,
        role: true,
        active: true,
        createdAt: true,
      },
    });

    return res.status(200).json({
      success: true,
      message: "Branch fetched successfully",
      data: {
        ...branch,
        users,
      },
    });
  } catch (error) {
    console.error("Get Branch Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch branch",
    });
  }
};

/*
|--------------------------------------------------------------------------
| UPDATE BRANCH
|--------------------------------------------------------------------------
*/

export const updateBranch = async (req, res) => {
  try {
    const restaurantId = getRestaurantId(req, res);
    if (!restaurantId) return;

    const { id } = req.params;

    const {
      name,
      address,
      logo,
      phone,
      gstNumber,
    } = req.body;

    const existingBranch = await prisma.branch.findFirst({
      where: {
        id,
        restaurantId,
      },
    });

    if (!existingBranch) {
      return res.status(404).json({
        success: false,
        message: "Branch not found",
      });
    }

    const updateData = {};

    if (name !== undefined) {
      const value = String(name).trim();

      if (!value) {
        return res.status(400).json({
          success: false,
          message: "Branch name cannot be empty",
        });
      }

      updateData.name = value;
    }

    if (address !== undefined) {
      const value = String(address).trim();

      if (!value) {
        return res.status(400).json({
          success: false,
          message: "Branch address cannot be empty",
        });
      }

      updateData.address = value;
    }

    if (phone !== undefined) {
      updateData.phone = String(phone).trim();
    }

    if (logo !== undefined) {
      updateData.logo = logo || null;
    }

    if (gstNumber !== undefined) {
      updateData.gstNumber = gstNumber || null;
    }

    await prisma.branch.updateMany({
      where: {
        id,
        restaurantId,
      },
      data: updateData,
    });

    const branch = await prisma.branch.findFirst({
      where: {
        id,
        restaurantId,
      },
    });

    return res.status(200).json({
      success: true,
      message: "Branch updated successfully",
      data: branch,
    });
  } catch (error) {
    console.error("Update Branch Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update branch",
    });
  }
};

/*
|--------------------------------------------------------------------------
| DEACTIVATE BRANCH
|--------------------------------------------------------------------------
*/

export const deleteBranch = async (req, res) => {
  try {
    const restaurantId = getRestaurantId(req, res);
    if (!restaurantId) return;

    const { id } = req.params;

    const existingBranch = await prisma.branch.findFirst({
      where: {
        id,
        restaurantId,
      },
    });

    if (!existingBranch) {
      return res.status(404).json({
        success: false,
        message: "Branch not found",
      });
    }

    const branch = await prisma.$transaction(async (tx) => {
      await tx.branch.updateMany({
        where: {
          id,
          restaurantId,
        },
        data: {
          active: false,
        },
      });

      // Disable only this restaurant's branch login users.
      await tx.user.updateMany({
        where: {
          branchId: id,
          restaurantId,
          role: "BRANCH",
        },
        data: {
          active: false,
        },
      });

      return tx.branch.findFirst({
        where: {
          id,
          restaurantId,
        },
      });
    });

    return res.status(200).json({
      success: true,
      message: "Branch deactivated successfully",
      data: branch,
    });
  } catch (error) {
    console.error("Deactivate Branch Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to deactivate branch",
    });
  }
};
