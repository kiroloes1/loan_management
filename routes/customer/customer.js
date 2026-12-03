
const express = require("express");
const router = express.Router();

const {
    createCustomer,
    updateCustomer,
    deleteCustomer,
    activateCustomer,
    getAllCustomers,
    getCustomerById,
    searchCustomers,
    getCustomerLoans,
    getCustomerGuaranteedLoans
} = require("../../controllers/customers/customer");

const {
    
    checkPermission
} = require("../../middlewares/authorization");

const {protected}=require("../../middlewares/authMiddleware")


// ========================================
// Customer Management
// ========================================


// search  Customers
router.get(
    "/search",
    protected,
    checkPermission("customer:read"),
    searchCustomers
);


// Create Customer
router.post(
    "/",
    protected,
    checkPermission("customer:create"),
    createCustomer
);

// Update Customer Information
router.put(
    "/:id",
    protected,
    checkPermission("customer:update"),
    updateCustomer
);

// Deactivate Customer
router.patch(
    "/:id/deactivate",
    protected,
    checkPermission("customer:deactivate"),
    deleteCustomer
);

// Activate Customer
router.patch(
    "/:id/activate",
    protected,
    checkPermission("customer:activate"),
    activateCustomer
);




// Get All Customers
router.get(
    "/",
    protected,
    checkPermission("customer:read"),
    getAllCustomers
);

// Get customer loans
router.get(
    "/:customerId/loans",
    protected,
    checkPermission("customer:read"),
    getCustomerLoans
);


// Get customer loans
router.get(
    "/:customerId/guaranteed-loans",
    protected,
    checkPermission("customer:read"),
    getCustomerGuaranteedLoans
);



// Get bu id  Customer
router.get(
    "/:id",
    protected,
    checkPermission("customer:read"),
    getCustomerById
);



module.exports = router;
