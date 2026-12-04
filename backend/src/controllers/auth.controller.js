
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import prisma from "../models/prisma.js";

const getJwtSecret = () => {
  const secret = process.env.JWT_SECRET;

  if (!secret) {
    throw new Error("JWT_SECRET is not configured");
  }

  return secret;
};

export const login = async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({
        success: false,
        message: "Username and password are required",
      });
    }

    // Find user and tenant details
    const user = await prisma.user.findUnique({
      where: { username },
      include: {
        branch: true,
        restaurant: true,
      },
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid username or password",
      });
    }

    if (!user.active) {
      return res.status(403).json({
        success: false,
        message: "User account is inactive",
      });
    }

    const passwordMatch = await bcrypt.compare(
      password,
      user.passwordHash
    );

    if (!passwordMatch) {
      return res.status(401).json({
        success: false,
        message: "Invalid username or password",
      });
    }

    // SUPER ADMIN
    if (user.role === "SUPER_ADMIN") {
      // Platform-level user does not require restaurant assignment.
    }

    // RESTAURANT ADMIN
    else if (user.role === "ADMIN") {
      if (!user.restaurantId || !user.restaurant) {
        return res.status(403).json({
          success: false,
          message: "Restaurant is not assigned to this admin",
        });
      }

      if (!user.restaurant.active) {
        return res.status(403).json({
          success: false,
          message: "Restaurant account is inactive",
        });
      }
    }

    // BRANCH USER
    else if (user.role === "BRANCH") {
      if (!user.restaurantId || !user.branchId || !user.branch) {
        return res.status(403).json({
          success: false,
          message: "Restaurant or branch is not assigned",
        });
      }

      if (user.branch.restaurantId !== user.restaurantId) {
        return res.status(403).json({
          success: false,
          message: "Branch does not belong to this restaurant",
        });
      }

      if (!user.branch.active) {
        return res.status(403).json({
          success: false,
          message: "Branch is inactive",
        });
      }

      if (!user.restaurant || !user.restaurant.active) {
        return res.status(403).json({
          success: false,
          message: "Restaurant account is inactive",
        });
      }
    }

    else {
      return res.status(403).json({
        success: false,
        message: "Invalid user role",
      });
    }

    // JWT payload
    const tokenPayload = {
      id: user.id,
      username: user.username,
      role: user.role,
      restaurantId: user.restaurantId,
      branchId: user.branchId,
    };

    const token = jwt.sign(
      tokenPayload,
      getJwtSecret(),
      {
        expiresIn: "12h",
      }
    );

    return res.status(200).json({
      success: true,
      message: "Login successful",
      data: {
        token,
        user: {
          id: user.id,
          username: user.username,
          role: user.role,
          restaurantId: user.restaurantId,
          branchId: user.branchId,

          restaurant: user.restaurant
            ? {
              id: user.restaurant.id,
              name: user.restaurant.name,
              code: user.restaurant.code,
              logo: user.restaurant.logo,
            }
            : null,

          branch: user.branch,
        },
      },
    });

  } catch (error) {
    console.error("Login Error:", error);

    return res.status(500).json({
      success: false,
      message: "Login failed",
    });
  }
};
