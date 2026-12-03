
const express = require("express");
const router = express.Router();

const {
    createRole,
    getAllRoles,
    getRoleById,
    updateRole,
    deleteRole
} = require("../../controllers/user/user");

const {
    
    checkPermission
} = require("../../middlewares/authorization");

const {protected}=require("../../middlewares/authMiddleware")

// ========================================
// Role Management Routes
// ========================================

// Create Role
router.post(
    "/",
    protected,
    checkPermission("role:create"),
    createRole
);

// Get All Roles
router.get(
    "/",
    protected,
    checkPermission("role:read"),
    getAllRoles
);

// Get Role By ID
router.get(
    "/:roleId",
    protected,
    checkPermission("role:read"),
    getRoleById
);

// Update Role
router.put(
    "/:roleId",
    protected,
    checkPermission("role:update"),
    updateRole
);

// Delete Role
router.delete(
    "/:roleId",
    protected,
    checkPermission("role:delete"),
    deleteRole
);

module.exports = router;
