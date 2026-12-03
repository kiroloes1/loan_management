const User = require("../../models/users");
const {
    Role,
    PERMISSIONS
} = require("../../models/Role");

const bcrypt = require("bcryptjs");



// -------------------------------------------------------------

// ========================================
// 1. Create Role
// ========================================
exports.createRole = async (req, res , next ) => {
    try {
        const { Name, Description, Permissions } = req.body;

        // 1. Validate required fields
        if (!Name) {
            return res.status(400).json({
                message: "اسم الدور مطلوب"
            });
        }

        // 2. Check if role already exists
        const existingRole = await Role.findOne({
            Name: Name.trim().toLowerCase()
        });

        if (existingRole) {
            return res.status(409).json({
                message: "هذا الدور موجود بالفعل"
            });
        }

        // 3. Validate permissions
        const rolePermissions = Permissions || [];

        if (!Array.isArray(rolePermissions)) {
            return res.status(400).json({
                message: "يجب إرسال الصلاحيات في صورة Array"
            });
        }

        const invalidPermissions = rolePermissions.filter(
            permission => !PERMISSIONS.includes(permission)
        );

        if (invalidPermissions.length > 0) {
            return res.status(400).json({
                message: "توجد صلاحيات غير صحيحة",
                invalidPermissions
            });
        }

        // 4. Create Role
        const role = await Role.create({
            Name: Name.trim().toLowerCase(),
            Description,
            Permissions: [...new Set(rolePermissions)]
        });

        // 5. Response
        return res.status(201).json({
            message: "تم إنشاء الدور بنجاح",
            role: {
                id: role._id,
                Name: role.Name,
                Description: role.Description,
                Permissions: role.Permissions
            }
        });

    } catch (error) {

        next(error)
    }
};



// ========================================
// 2. Get All Roles
// ========================================
exports.getAllRoles = async (req, res , next ) => {
    try {
        const roles = await Role.find()
            .select("-__v")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            message: "تم جلب الأدوار بنجاح",
            count: roles.length,
            roles
        });

    } catch (error) {
next(error)
    }
};

// ========================================
// 3. Get Role By ID
// ========================================
exports.getRoleById = async (req, res , next ) => {
    try {
        const { roleId } = req.params;

        const role = await Role.findById(roleId)
            .select("-__v");

        if (!role) {
            return res.status(404).json({
                message: "الدور غير موجود"
            });
        }

        return res.status(200).json({
            message: "تم جلب بيانات الدور بنجاح",
            role
        });

    } catch (error) {
   next(error)
    }
};


// ========================================
// 4. Update Role
// ========================================
exports.updateRole = async (req, res , next ) => {
    try {
        const { roleId } = req.params;
        const { Name, Description, Permissions } = req.body;

        const role = await Role.findById(roleId);

        if (!role) {
            return res.status(404).json({
                message: "الدور غير موجود"
            });
        }

        // 1. Update Name
        if (Name !== undefined) {

            const normalizedName = Name.trim().toLowerCase();

            const existingRole = await Role.findOne({
                Name: normalizedName,
                _id: { $ne: roleId }
            });

            if (existingRole) {
                return res.status(409).json({
                    message: "اسم الدور مستخدم بالفعل"
                });
            }

            role.Name = normalizedName;
        }

        // 2. Update Description
        if (Description !== undefined) {
            role.Description = Description;
        }

        // 3. Update Permissions
        if (Permissions !== undefined) {

            if (!Array.isArray(Permissions)) {
                return res.status(400).json({
                    message: "يجب إرسال الصلاحيات في صورة Array"
                });
            }

            const invalidPermissions = Permissions.filter(
                permission => !PERMISSIONS.includes(permission)
            );

            if (invalidPermissions.length > 0) {
                return res.status(400).json({
                    message: "توجد صلاحيات غير صحيحة",
                    invalidPermissions
                });
            }

            role.Permissions = [...new Set(Permissions)];
        }

        await role.save();

        return res.status(200).json({
            message: "تم تعديل الدور بنجاح",
            role: {
                id: role._id,
                Name: role.Name,
                Description: role.Description,
                Permissions: role.Permissions
            }
        });

    } catch (error) {

next(error)
    }
};

// ========================================
// 5. Delete Role
// ========================================
exports.deleteRole = async (req, res , next ) => {
    try {
        const { roleId } = req.params;

        // 1. Find Role
        const role = await Role.findById(roleId);

        if (!role) {
            return res.status(404).json({
                message: "الدور غير موجود"
            });
        }

        // 2. Prevent deleting superadmin
        if (role.Name === "superadmin") {
            return res.status(403).json({
                message: "لا يمكن حذف دور المدير الرئيسي"
            });
        }

        // 3. Check if role assigned to users
        const assignedUsers = await User.exists({
            RoleID: roleId
        });

        if (assignedUsers) {
            return res.status(400).json({
                message: "لا يمكن حذف هذا الدور لأنه مرتبط بمستخدمين"
            });
        }

        // 4. Delete Role
        await Role.findByIdAndDelete(roleId);

        return res.status(200).json({
            message: "تم حذف الدور بنجاح"
        });

    } catch (error) {
next(error)
    }
};




// -------------------------------------------------------------

// ========================================
// 1. create  User
// ========================================
exports.createUser = async (req, res , next ) => {
    try {

        const {
            username,
            email,
            password,
            phone,
            notes,
            roleName
        } = req.body;

        // 1. Check username and email
        const existingUser = await User.findOne({
            $or: [
                { username: username.toLowerCase() },
                { email: email.toLowerCase() }
            ]
        });

        if (existingUser) {
            return res.status(409).json({
                message: "اسم المستخدم أو البريد الإلكتروني مستخدم بالفعل"
            });
        }

        // 2. Find Role
        const role = await Role.findOne({
            Name: roleName
        });

        if (!role) {
            return res.status(404).json({
                message: "الدور المحدد غير موجود"
            });
        }

        // 3. Hash Password
        const hashedPassword = await bcrypt.hash(password, 12);

        // 4. Create User
        const user = await User.create({
            username,
            email,
            password: hashedPassword,
            phone,
            notes,
            RoleID: role._id
        });

        return res.status(201).json({
            message: "تم إنشاء المستخدم بنجاح",
            user: {
                id: user._id,
                username: user.username,
                email: user.email,
                role: role.Name,
                permissions: role.Permissions
            }
        });

    } catch (error) {

        next(error)
    }
};






// ========================================
// 1. Update Role Permissions
// ========================================
exports.updateRolePermissions = async (req, res , next ) => {
    try {
        const { roleId } = req.params;
        const { permissions } = req.body;

        if (!Array.isArray(permissions)) {
            return res.status(400).json({
                message: "يجب إرسال الصلاحيات في صورة Array"
            });
        }

        // Validate permissions
        const invalidPermissions = permissions.filter(
            permission => !PERMISSIONS.includes(permission)
        );

        if (invalidPermissions.length > 0) {
            return res.status(400).json({
                message: "توجد صلاحيات غير صحيحة",
                invalidPermissions
            });
        }

        const role = await Role.findByIdAndUpdate(
            roleId,
            { $set: { Permissions: [...new Set(permissions)] } },
            { new: true, runValidators: true }
        );

        if (!role) {
            return res.status(404).json({
                message: "الدور غير موجود"
            });
        }

        return res.status(200).json({
            message: "تم تحديث صلاحيات الدور بنجاح",
            role: {
                id: role._id,
                name: role.Name,
                permissions: role.Permissions
            }
        });

    } catch (error) {
        next(error)
    }
};


// ========================================
// 2. Deactivate User
// ========================================
exports.deactivateUser = async (req, res , next ) => {
    try {
        const { userId } = req.params;

        const user = await User.findByIdAndUpdate(
            userId,
            { isActive: false },
            { new: true }
        );

        if (!user) {
            return res.status(404).json({
                message: "المستخدم غير موجود"
            });
        }

        return res.status(200).json({
            message: "تم تعطيل المستخدم بنجاح",
            userId: user._id,
            isActive: user.isActive
        });

    } catch (error) {
        next(error)
    }
};


// ========================================
// 3. Activate User
// ========================================
exports.activateUser = async (req, res , next ) => {
    try {
        const { userId } = req.params;

        const user = await User.findByIdAndUpdate(
            userId,
            { isActive: true },
            { new: true }
        );

        if (!user) {
            return res.status(404).json({
                message: "المستخدم غير موجود"
            });
        }

        return res.status(200).json({
            message: "تم تفعيل المستخدم بنجاح",
            userId: user._id,
            isActive: user.isActive
        });

    } catch (error) {
        next(error)
    }
};


// ========================================
// 4. Update Basic User Information
// ========================================
exports.updateUser = async (req, res , next ) => {
    try {
        const { userId } = req.params;
        const {
            username,
            email,
            phone,
            notes,
            role
            
        } = req.body;

        const user = await User.findById(userId);

        if (!user) {
            return res.status(404).json({
                message: "المستخدم غير موجود"
            });
        }

        // Update basic information
        if (username !== undefined) {
            user.username = username.trim().toLowerCase();
        }

        if (email !== undefined) {
            user.email = email.trim().toLowerCase();
        }

        if (phone !== undefined) {
            user.phone = phone;
        }

        if (notes !== undefined) {
            user.notes = notes;
        }

        if (role !== undefined) {
            const existingRole = await Role.findById(role);

            if (!existingRole) {
                return res.status(404).json({
                    message: "الدور المحدد غير موجود"
                });
            }

            user.RoleID = existingRole._id;
        }



        await user.save();

        return res.status(200).json({
            message: "تم تعديل بيانات المستخدم بنجاح",
            user: {
                id: user._id,
                username: user.username,
                email: user.email,
                phone: user.phone,
                notes: user.notes,
                isActive: user.isActive
            }
        });

    } catch (error) {
        next(error)
    }
};


// ========================================
// 5. Permanently Delete User
// ========================================
exports.deleteUser = async (req, res , next ) => {
    try {
        const { userId } = req.params;

        // Prevent deleting the currently logged-in user
        if (req.user && req.user.id === userId) {
            return res.status(400).json({
                message: "لا يمكنك حذف حسابك الحالي"
            });
        }

        const user = await User.findByIdAndDelete(userId);

        if (!user) {
            return res.status(404).json({
                message: "المستخدم غير موجود"
            });
        }

        return res.status(200).json({
            message: "تم حذف المستخدم نهائياً بنجاح"
        });

    } catch (error) {
        next(error)
    }
};



// Get All Users
exports.getAllUsers = async (req, res , next ) => {
    try {
        const users = await User.find()
            .select("-password -__v")
            .populate("RoleID", "Name Permissions")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            message: "تم جلب المستخدمين بنجاح",
            count: users.length,
            users
        });

    } catch (error) {
            next(error)
    }
};
