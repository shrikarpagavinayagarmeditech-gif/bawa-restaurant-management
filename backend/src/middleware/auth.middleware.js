
import jwt from "jsonwebtoken";

const getJwtSecret = () => {
  const secret = process.env.JWT_SECRET;

  if (!secret) {
    throw new Error("JWT_SECRET is not configured");
  }

  return secret;
};

export const authMiddleware = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader) {
      return res.status(401).json({
        success: false,
        message: "Authorization token is required",
      });
    }

    const token = authHeader.startsWith("Bearer ")
      ? authHeader.substring(7)
      : authHeader;

    const decoded = jwt.verify(token, getJwtSecret());

    if (
      !decoded.id ||
      !decoded.username ||
      !decoded.role
    ) {
      return res.status(401).json({
        success: false,
        message: "Invalid authentication token",
      });
    }

    // Validate tenant context
    if (
      decoded.role === "ADMIN" &&
      !decoded.restaurantId
    ) {
      return res.status(401).json({
        success: false,
        message: "Restaurant context is missing. Please login again.",
      });
    }

    if (
      decoded.role === "BRANCH" &&
      (!decoded.restaurantId || !decoded.branchId)
    ) {
      return res.status(401).json({
        success: false,
        message: "Branch context is missing. Please login again.",
      });
    }

    if (
      !["SUPER_ADMIN", "ADMIN", "BRANCH"].includes(decoded.role)
    ) {
      return res.status(403).json({
        success: false,
        message: "Invalid user role",
      });
    }

    req.user = {
      id: decoded.id,
      username: decoded.username,
      role: decoded.role,
      restaurantId: decoded.restaurantId || null,
      branchId: decoded.branchId || null,
    };

    next();

  } catch (error) {
    if (error.message === "JWT_SECRET is not configured") {
      console.error(error.message);

      return res.status(500).json({
        success: false,
        message: "Authentication configuration error",
      });
    }

    return res.status(401).json({
      success: false,
      message: "Invalid or expired token",
    });
  }
};

// ADMIN only
export const adminOnly = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: "Unauthorized",
    });
  }

  if (req.user.role !== "ADMIN") {
    return res.status(403).json({
      success: false,
      message: "Admin access required",
    });
  }

  next();
};

// SUPER ADMIN only
export const superAdminOnly = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: "Unauthorized",
    });
  }

  if (req.user.role !== "SUPER_ADMIN") {
    return res.status(403).json({
      success: false,
      message: "Super Admin access required",
    });
  }

  next();
};

// BRANCH only
export const branchOnly = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: "Unauthorized",
    });
  }

  if (req.user.role !== "BRANCH") {
    return res.status(403).json({
      success: false,
      message: "Branch access required",
    });
  }

  if (!req.user.branchId || !req.user.restaurantId) {
    return res.status(403).json({
      success: false,
      message: "Restaurant or branch is not assigned",
    });
  }

  next();
};
