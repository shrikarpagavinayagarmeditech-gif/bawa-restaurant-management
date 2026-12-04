
import express from "express";

import {
    getRestaurantModuleAccess,
    saveRestaurantModuleOverride,
    removeRestaurantModuleOverride,
} from "../../controllers/superadmin/restaurantModuleAccess.controller.js";

import {
    authMiddleware,
    superAdminOnly,
} from "../../middleware/auth.middleware.js";

const router = express.Router();

router.use(authMiddleware);
router.use(superAdminOnly);

router.get(
    "/restaurants/:id/module-access",
    getRestaurantModuleAccess
);

router.put(
    "/restaurants/:id/module-access/:moduleId",
    saveRestaurantModuleOverride
);

router.delete(
    "/restaurants/:id/module-access/:moduleId",
    removeRestaurantModuleOverride
);

export default router;
