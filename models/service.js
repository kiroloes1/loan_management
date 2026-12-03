
const mongoose = require("mongoose");

const serviceSchema = new mongoose.Schema(
    {
        // Basic Information
        name: {
            type: String,
            required: [true, "اسم الخدمة مطلوب"],
            trim: true,
            minlength: [2, "اسم الخدمة يجب ألا يقل عن حرفين"],
            maxlength: [100, "اسم الخدمة طويل جدًا"],
        },

        // code: {
        //     type: String,
        //     required: [true, "كود الخدمة مطلوب"],
        //     unique: true,
        //     trim: true,
        //     uppercase: true,
        //     maxlength: [20, "كود الخدمة طويل جدًا"],
        // },

        description: {
            type: String,
            trim: true,
            maxlength: [500, "الوصف طويل جدًا"],
            default: "",
        },

        // Financial Information
        openingBalance: {
            type: Number,
            default: 0,
        },

        currentBalance: {
            type: Number,
            default: 0,
        },

        // Status
        isActive: {
            type: Boolean,
            default: true,
        },
  extraMoney: [
    {
        // نوع الحركة المالية
        type: {
            type: String,
            enum: ["deposit", "withdraw"],
            default: "deposit",
            required: true,
        },

        // المبلغ
        balance: {
            type: Number,
            required: true,
            min: 0,
        },

        // مصدر الحركة
        source: {
            type: String,
            enum: ["manual", "loan_payment"],
            default: "manual",
        },

        // القرض المرتبط بالحركة
        loan: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Loan",
            default: null,
        },

        // عملية السداد المرتبطة بالحركة
        payment: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Payment",
            default: null,
        },

        // العميل صاحب القرض
        customer: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Customer",
            default: null,
        },

        // رقم القرض وقت تسجيل الحركة
        loanNumber: {
            type: String,
            default: "",
        },

        note: {
            type: String,
            trim: true,
            maxlength: [500, "ملاحظة الرصيد الإضافي طويل جدًا"],
            default: "",
        },

        date: {
            type: Date,
            default: Date.now,
        },
    },
],

    },
    {
        timestamps: true,
        versionKey: false,
    }
);

// Search indexes
serviceSchema.index({ name: 1 });
serviceSchema.index({ isActive: 1 });

const Service = mongoose.model("Service", serviceSchema);

module.exports = Service;
