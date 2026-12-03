const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({

    // Personal Information
    username: {
        type: String,
        required: [true, "اسم المستخدم مطلوب"],
        unique: true,
        trim: true,
        lowercase: true
    },

    email: {
        type: String,
        required: [true, "البريد الإلكتروني مطلوب"],
        unique: true,
        trim: true,
        lowercase: true
    },

    password: {
        type: String,
        required: [true, "كلمة المرور مطلوبة"],
        select: false
    },

    phone: [{
        type: String,
        trim: true
    }],

    notes: {
        type: String,
        trim: true
    },

    // Role
    RoleID: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Role",
        required: true
    },

    // Account Status
    isActive: {
        type: Boolean,
        default: true
    },

    isVerified: {
        type: Boolean,
        default: true
    },

    // Authentication Information
    passwordChangedAt: Date,
    lastLogin: Date,

    refreshToken: {
        token: {
            type: String,
            default: "",
            select: false
        },
        isRevoked: {
            type: Boolean,
            default: false
        }
    },

    // Password Reset
    passwordResetCode: {
        type: String,
        select: false
    },

    passwordResetExpires: Date,

    passwordResetAttempts: {
        type: Number,
        default: 0
    },

    pendingUntil: Date

}, {
    timestamps: true
});

const User = mongoose.model("User", userSchema);

module.exports = User;