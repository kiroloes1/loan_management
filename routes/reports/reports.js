
const express = require("express");
const router = express.Router();

const reportsController = require("../../controllers/reports/reports");

// Auth middleware
const auth = require("../../middlewares/authMiddleware").protected;
const checkPermission = require("../../middlewares/authorization").checkPermission;
const { getDashboardStats } = require("../../controllers/dashboard/dash");



router.get("/dashboard-stats", auth, getDashboardStats);
// Dashboard
router.get(
    "/dashboard",
    auth,
    checkPermission("report:read"),
    reportsController.getDashboardReport
);

// Customers
router.get(
    "/customers",
    auth,
    checkPermission("report:read"),
    reportsController.getCustomersReport
);

// Loans
router.get(
    "/loans",
    auth,
    checkPermission("report:read"),
    reportsController.getLoansReport
);

// Repayments
router.get(
    "/repayments",
    auth,
    checkPermission("report:read"),
    reportsController.getRepaymentsReport
);

// Treasury
router.get(
    "/treasury",
    auth,
    checkPermission("report:read"),
    reportsController.getTreasuryReport
);

// Services
router.get(
    "/services",
    auth,
    checkPermission("report:read"),
    reportsController.getServicesReport
);

// Employees
router.get(
    "/employees",
    auth,
    checkPermission("report:read"),
    reportsController.getEmployeesReport
);

module.exports = router;
