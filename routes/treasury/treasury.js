
const express = require("express");
const router = express.Router();

const {
    getTreasury,
    getAllTransactions,
    getTransactionById,
    createDeposit,
    createWithdraw,
    updateTransaction,
    deleteTransaction,
} = require("../../controllers/treasury/treasury");

const {
    checkPermission,
} = require("../../middlewares/authorization");

const {
    protected: auth,
} = require("../../middlewares/authMiddleware");

// ========================================
// Treasury Details
// ========================================

router.get(
    "/",
    auth,
    checkPermission("treasury:read"),
    getTreasury
);

// ========================================
// Treasury Transactions
// ========================================

// Get all transactions
router.get(
    "/transactions",
    auth,
    checkPermission("treasury:read"),
    getAllTransactions
);

// Get transaction by ID
router.get(
    "/transactions/:id",
    auth,
    checkPermission("treasury:read"),
    getTransactionById
);

// ========================================
// Deposit
// ========================================

router.post(
    "/deposit",
    auth,
    checkPermission("treasury:manage"),
    createDeposit
);

// ========================================
// Export to Diocese
// ========================================

router.post(
    "/exports",
    auth,
    checkPermission("treasury:manage"),
    createWithdraw
);

// ========================================
// Update Transaction
// ========================================

router.patch(
    "/transactions/:id",
    auth,
    checkPermission("treasury:manage"),
    updateTransaction
);

// ========================================
// Delete Transaction
// ========================================

router.delete(
    "/transactions/:id",
    auth,
    checkPermission("treasury:manage"),
    deleteTransaction
);

module.exports = router;
