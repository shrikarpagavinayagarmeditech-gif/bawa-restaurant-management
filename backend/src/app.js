import express from "express";
import cors from "cors";

import authRoutes from "./routes/auth.routes.js";

import branchRoutes from "./routes/admin/branch.routes.js";
import categoryRoutes from "./routes/admin/category.routes.js";
import shiftRoutes from "./routes/admin/shift.routes.js";
import foodItemRoutes from "./routes/admin/foodItem.routes.js";
import branchFoodRateRoutes from "./routes/admin/branchFoodRate.routes.js";
import adminOrderRoutes from "./routes/admin/order.routes.js";
import branchMenuRoutes from "./routes/branch/branchMenu.routes.js";
import orderRoutes from "./routes/branch/order.routes.js";
import billingRoutes from "./routes/branch/billing.routes.js";
import adminExpenseRoutes from "./routes/admin/expense.routes.js";
import adminReportRoutes from "./routes/admin/report.routes.js";
import settingsRoutes from "./routes/admin/settings.routes.js";

// superadmin
import superAdminPlanRoutes from "./routes/superadmin/plan.routes.js";
import superAdminModuleRoutes from "./routes/superadmin/module.routes.js";
import superAdminPlanModuleRoutes from "./routes/superadmin/planModule.routes.js";
import superAdminSubscriptionRoutes from "./routes/superadmin/subscription.routes.js";
import superAdminPaymentRoutes from "./routes/superadmin/payment.routes.js";
import superAdminRestaurantRoutes from "./routes/superadmin/restaurant.routes.js";
import superAdminSystemSettingsRoutes from "./routes/superadmin/systemSettings.routes.js";
import superAdminRestaurantModuleAccessRoutes
  from "./routes/superadmin/restaurantModuleAccess.routes.js";

import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

/* =========================
   Static Files
========================= */

app.use(
  "/uploads",
  express.static(
    path.join(__dirname, "../uploads")
  )
);

/* =========================
   CORS
========================= */

// app.use(
//   cors({
//     origin: [
//       "http://localhost:5173",
//       "https://bawa.quiltoaiapps.com"
//     ],
//     credentials: true
//   })
// );

/* =========================
   CORS
========================= */

const allowedOrigins = [
  "http://localhost:5173",
  "https://appbawa.quiltoaiapps.com",
  "https://bawa.quiltoaiapps.com",
];

app.use(
  cors({
    origin: allowedOrigins,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true,
  })
);


/* =========================
   Body Parser
========================= */

app.use(express.json());

/* =========================
   Health Check
========================= */

app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    message: "Bawa Restaurant API is running",
  });
});

/* =========================
   Authentication
========================= */

app.use("/api/auth", authRoutes);

/* =========================
   Admin Routes
========================= */

app.use(
  "/api/admin/branches",
  branchRoutes
);

app.use(
  "/api/admin/categories",
  categoryRoutes
);

app.use(
  "/api/admin/shifts",
  shiftRoutes
);

app.use(
  "/api/admin/food-items",
  foodItemRoutes
);

app.use(
  "/api/admin/branch-food-rates",
  branchFoodRateRoutes
);

app.use(
  "/api/admin/settings",
  settingsRoutes
);

/* =========================
   Branch Routes
========================= */

app.use(
  "/api/branch/menu",
  branchMenuRoutes
);

app.use(
  "/api/branch/orders",
  orderRoutes
);

app.use(
  "/api/branch/billing",
  billingRoutes
);
app.use(
  "/api/admin/expenses",
  adminExpenseRoutes
);

app.use("/api/admin/orders", adminOrderRoutes);


app.use(
  "/api/admin/reports",
  adminReportRoutes
);


// =========================
// SUPER ADMIN ROUTES
// =========================

app.use(
  "/api/superadmin/plans",
  superAdminPlanRoutes
);

app.use(
  "/api/superadmin/modules",
  superAdminModuleRoutes
);

app.use(
  "/api/superadmin/plans",
  superAdminPlanModuleRoutes
);

app.use(
  "/api/superadmin/subscriptions",
  superAdminSubscriptionRoutes
);

app.use(
  "/api/superadmin/payments",
  superAdminPaymentRoutes
);

app.use("/api/superadmin", superAdminRestaurantRoutes);

app.use(
  "/api/superadmin/system-settings",
  superAdminSystemSettingsRoutes
);

app.use(
  "/api/superadmin",
  superAdminRestaurantModuleAccessRoutes
);


/* =========================
   React Production Frontend
========================= */

const frontendPath = path.join(
  __dirname,
  "../public"
);

if (process.env.NODE_ENV === "production") {
  app.use(express.static(frontendPath));

  // React Router fallback (Express 5)
  app.get("/{*path}", (req, res, next) => {
    if (req.path.startsWith("/api/")) {
      return next();
    }

    res.sendFile(
      path.join(frontendPath, "index.html")
    );
  });
}


export default app;