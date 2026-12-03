
const express = require("express");
const router = express.Router();

const 
loan
 = require("../../controllers/loan/loan");


 const 
loanPayment
 = require("../../controllers/payment/payment");


const {
    checkPermission
} = require("../../middlewares/authorization");

const { protected: auth } = require("../../middlewares/authMiddleware");

// ========================================
// Service Management
// ========================================


// Create loan
router.post(
    "/",
    auth,
    checkPermission("loan:create"),
    loan.createLoan
);

// delete loan
router.delete(
    "/:id",
    auth,
    checkPermission("loan:delete"),
    loan.deleteLoan
);


// get all  loans
router.get(
    "/",
    auth,
    checkPermission("loan:read"),
    loan.getAllLoans 
);

// get loan
router.get(
    "/search",
    auth,
    checkPermission("loan:read"),
    loan.searchLoans 
);

// Create loan
router.get(
    "/:id",
    auth,
    checkPermission("loan:read"),
    loan.getLoanById 
);



router.post(
    "/:id/payments",
    auth,
    checkPermission("loan:update"),
    loanPayment.createPayment
);




module.exports = router;
