
const express = require("express");
const router = express.Router();

const reportsController = require("../../controllers/reports/reports");

// Auth middleware
const auth = require("../../middlewares/authMiddleware").protected;
const checkPermission = require("../../middlewares/authorization").checkPermission;
const { getDashboardStats } = require("../../controllers/dashboard/dash");


const {getServiceTransactions} = require("../../controllers/reports/serviceTransactions");

const { getUnpaidInstallments } = require("../../controllers/reports/unpaidInstallments");
const {getAdministrativeExpenses}=require("../../controllers/reports/administrativeExpenses")
const {
    getPaidInstallments,
} = require("../../controllers/reports/paidInstallments");
const {
    getCompletedLoans,
} = require("../../controllers/reports/disbursedLoans");

const {getCustomersReport} = require("../../controllers/reports/customersReport");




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

// استبدل auth و checkPermission بأسماء Middleware الموجودة عندك
router.get(
    "/paid-installments",
    auth,
    checkPermission("report:read"),
    getPaidInstallments
);

router.get(
    "/unpaid-installments",
    auth,
    checkPermission("report:read"),
    getUnpaidInstallments
);



router.get(
    "/administrative-expenses",
    auth,
    checkPermission("report:read"),
    getAdministrativeExpenses
);


router.get(
    "/disbursed-loans",
    auth,
    checkPermission("report:read"),
    getCompletedLoans
);

router.get(
    "/loans-completed",
    auth,
    checkPermission("report:read"),
    getCompletedLoans
);


router.get(
    "/service-transactions",
    auth,
 getServiceTransactions
);


router.get(
    "/customers",
    auth,
    getCustomersReport
);

module.exports = router;
