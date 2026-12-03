
const express = require("express");
const router = express.Router();

const {
    createUser,
    updateUser,
    deactivateUser,
    activateUser,
    deleteUser,
    updateRolePermissions,
    getAllUsers,
} = require("../../controllers/user/user");

const usersController2 = require("../../controllers/authontication/user");

const { checkPermission } = require("../../middlewares/authorization");

const {
    protected
} = require("../../middlewares/authMiddleware");

// ========================================
// Profile Management
// ========================================

router.get(
    "/profile",
    protected,
    usersController2.getProfile
);

router.put(
    "/updateProfile",
    protected,
    usersController2.updateProfile
);

// ========================================
// User Management
// ========================================

router.post(
    "/",
    protected,
    checkPermission("user:create"),
    createUser
);

router.get(
    "/",
    protected,
    checkPermission("user:read"),
    getAllUsers
);

router.put(
    "/:userId",
    protected,
    checkPermission("user:update"),
    updateUser
);

router.patch(
    "/:userId/deactivate",
    protected,
    checkPermission("user:deactivate"),
    deactivateUser
);

router.patch(
    "/:userId/activate",
    protected,
    checkPermission("user:activate"),
    activateUser
);

router.delete(
    "/:userId",
    protected,
    checkPermission("user:delete"),
    deleteUser
);

// ========================================
// Role Permissions
// ========================================

router.patch(
    "/roles/:roleId/permissions",
    protected,
    checkPermission("role:update"),
    updateRolePermissions
);

module.exports = router;
