
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const User = require("./models/users");
const {
    Role,
    PERMISSIONS
} = require("./models/Role");

require("dotenv").config();

const createSuperAdmin = async () => {
    try {
        await mongoose.connect(process.env.DATABASE);

        // 1. Create or update Super Admin Role
        const superAdminRole = await Role.findOneAndUpdate(
            { Name: "superadmin" },
            {
                $set: {
                    Permissions: PERMISSIONS,
                    Description: "Full system access"
                }
            },
            {
                new: true,
                upsert: true,
                runValidators: true,
                setDefaultsOnInsert: true
            }
        );




        // 3. Hash password
        const hashedPassword = await bcrypt.hash(
            "12345678",
            12
        );

        // 4. Create Super Admin User
        await User.create({
            username: "ادمن النظام",
            email: "kiroloesreda@gmail.com",
            password: hashedPassword,
            RoleID: superAdminRole._id,
            isVerified: true,
            isActive: true
        });

        console.log("Super Admin created successfully!");

    } catch (error) {
        console.error("Seed Error:", error);
    } finally {
        await mongoose.disconnect();
    }
};

createSuperAdmin();
