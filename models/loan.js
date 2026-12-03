
const mongoose = require("mongoose");

const loanSchema = new mongoose.Schema(
    {
        loanNumber: {
            type: Number,
            unique: true,
            
        },

        customer: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Customer",
            required: [true, "العميل مطلوب"],
        },

        guarantor: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Customer",
            required: [true, "الضامن مطلوب"],
        },
        service: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Service",
            required: [true, "الخدمة المرتبطة بالقرض مطلوبة"],
        },

        // Original loan amount before administrative expenses
        amount: {
            type: Number,
            required: [true, "مبلغ القرض مطلوب"],
            min: 0.01,
        },

        totalAmount: {
            type: Number,
            default: 0,
            min: 0,
        },

        // Loan duration in months
        duration: {
            type: Number,
            required: [true, "مدة القرض مطلوبة"],
            min: 1,
        },

        // Interest configuration (optional)
        interestType: {
            type: String,
            enum: ["percentage", "fixed"],
            default: null,
        },

        interestValue: {
            type: Number,
            default: null,
            min: 0,
        },

        // Administrative expenses deducted before disbursement
        administrativeExpenses: {
            type: Number,
            default: 0,
            min: 0,
        },

        // Actual amount delivered to the customer
        netAmount: {
            type: Number,
            default: 0,
            min: 0,
        },

        startDate: {
            type: Date,
            required: [true, "تاريخ بداية القرض مطلوب"],
            default: Date.now,
        },

        endDate: {
            type: Date,
        },

        notes: {
            type: String,
            trim: true,
            maxlength: 1000,
            default: "",
        },

        status: {
            type: String,
            enum: [
                "pending",
                "active",
                "completed",
                "overdue",
                "cancelled",
            ],
            default: "pending",
        },

        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
        },


     // Monthly installment amount
        monthlyInstallment: {
            type: Number,
            required: true,
            min: 0,
        },


        paidAmount: {
            type: Number,
           
        },

        remainingAmount: {
            type: Number,
        },

    },
    {
        timestamps: true,
        versionKey: false,
    }
);

module.exports = mongoose.model("Loan", loanSchema);
