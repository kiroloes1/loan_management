
const express = require("express");
const router = express.Router();

const {
    createExpense,
    updateExpense,
    deleteExpense,
    getAllExpenses,
    getExpenseById,

} = require("../../controllers/expense/expense");

const {
    checkPermission
} = require("../../middlewares/authorization");

const { protected: auth } = require("../../middlewares/authMiddleware");



// create expense
router.post(
    "/expenses",
    auth,
    checkPermission("expense:create"),
    createExpense
);

// get all expenses
router.get(
    "/expenses",
    auth,
    checkPermission("expense:read"),
    getAllExpenses
);

// get  expense by id  
router.get(
    "/expenses/:id",
    auth,
    checkPermission("expense:read"),
    getExpenseById
);


// update expense
router.patch(
    "/expenses/:id",
    auth,
    checkPermission("expense:update"),
    updateExpense
);

// delete expense
router.delete(
    "/expenses/:id",
    auth,
    checkPermission("expense:update"),
    deleteExpense
);



module.exports = router;
