
const mongoose = require("mongoose");

// Available roles
const ROLE_TYPES = [
    "superadmin",
    "manager",
    "accountant",
    "customer_service"
];

// Available permissions
const PERMISSIONS = [

    // Customers
    "customer:create",
    "customer:read",
    "customer:update",
    "customer:deactivate",
    "customer:activate",
    "customer:delete",


    // Loans
    "loan:create",
    "loan:read",
    "loan:update",
    "loan:approve",
    "loan:disburse",
    "loan:delete",

    // Repayments
    "repayment:create",
    "repayment:read",
    "repayment:update",

    // Services
    "service:create",
    "service:read",
    "service:update",
    "service:activate",
    "service:deactivate",


    // Treasury
    "treasury:read",
    "treasury:manage",

    // Expenses
    "expense:create",
    "expense:read",
    "expense:update",
    "expense:delete",

    // Remittances
    "remittance:create",
    "remittance:read",

    // Reports
    "report:read",
    "report:export",

    // Users
    "user:create",
    "user:read",
    "user:update",
    "user:deactivate",
    "user:activate",
    "user:delete",

    // Roles
    "role:create",
    "role:read",
    "role:update",
    "role:delete",

    // Audit Logs
    "audit:read",

    "system:update",
    "system:read",
    "system:reset"

    
];

const roleSchema = new mongoose.Schema({

    Name: {
        type: String,
        required: [true, "اسم الدور مطلوب"],
        unique: true,
        trim: true,

    },

    Permissions: [{
        type: String,
        enum: {
            values: PERMISSIONS,
            message: "الصلاحية {VALUE} غير معروفة"
        }
    }],

    Description: {
        type: String,
        trim: true
    },


}, {
    timestamps: true
});

const Role = mongoose.model("Role", roleSchema);

module.exports = {
    Role,
    ROLE_TYPES,
    PERMISSIONS
};
