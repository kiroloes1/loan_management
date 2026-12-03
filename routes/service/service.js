
const express = require("express");
const router = express.Router();

const {
    createService,
    updateService,
    deactivateService,
    activateService,
    getAllServices,
    getServiceById,
    searchServices,
    addMoneyToServiceBalance,
    withdrawMoneyFromServiceBalance
} = require("../../controllers/service/service");

const {
    checkPermission
} = require("../../middlewares/authorization");

const { protected: auth } = require("../../middlewares/authMiddleware");

// ========================================
// Service Management
// ========================================

// Search Services
router.get(
    "/search",
    auth,
    checkPermission("service:read"),
    searchServices
);

// Create Service
router.post(
    "/",
    auth,
    checkPermission("service:create"),
    createService
);

router.patch(
    "/:id/addMoney",
    auth,
    checkPermission("service:update"),
    addMoneyToServiceBalance
);

router.patch(
    "/:id/withdrawMoney",
    auth,
    checkPermission("service:update"),
    withdrawMoneyFromServiceBalance
);


// Get All Services
router.get(
    "/",
    auth,
    checkPermission("service:read"),
    getAllServices
);

// Get Service By ID
router.get(
    "/:id",
    auth,
    checkPermission("service:read"),
    getServiceById
);

// Update Service
router.put(
    "/:id",
    auth,
    checkPermission("service:update"),
    updateService
);

// Deactivate Service
router.patch(
    "/:id/deactivate",
    auth,
    checkPermission("service:deactivate"),
    deactivateService
);

// Activate Service
router.patch(
    "/:id/activate",
    auth,
    checkPermission("service:activate"),
    activateService
);

module.exports = router;
