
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


router.get(
    "/:loanId/payments",
    auth,
    checkPermission("loan:read"),
    loanPayment.getLoanPayments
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


router.put(
    "/payments/:paymentId",
    auth,
    checkPermission("loan:update"),
    loanPayment.updatePayment
);

router.delete(
    "/payments/:paymentId",
    auth,
    checkPermission("loan:update"),
    loanPayment.deletePayment
);





module.exports = router;
