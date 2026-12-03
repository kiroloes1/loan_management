
const mongoose = require("mongoose");

const loanPaymentSchema = new mongoose.Schema(
    {
        // Loan being paid
        loan: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Loan",
            required: true,
            index: true,
        },

        // Total amount received in this transaction
        amount: {
            type: Number,
            required: true,
            validate: {
                validator: (value) => Number(value.toString()) > 0,
                message: "مبلغ السداد يجب أن يكون أكبر من صفر",
            },
        },

        // Actual payment date
        paymentDate: {
            type: Date,
            required: true,
            default: Date.now,
        },

        // How the payment was distributed across installments
        allocations: [
            {
                installmentNumber: {
                    type: Number,
                    required: true,
                },

                dueDate: {
                    type: Date,
                    required: true,
                },

                allocatedAmount: {
                    type: Number,
                    required: true,
                },
            },
        ],

        // Optional note
        note: {
            type: String,
            trim: true,
            maxlength: [500, "الملاحظة طويلة جدًا"],
            default: "",
        },

        // Who received the payment
        receivedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },

        // Payment method
        paymentMethod: {
            type: String,
            enum: ["cash", "bank_transfer", "other"],
            default: "cash",
        },
    },
    {
        timestamps: true,
    }
);

loanPaymentSchema.index({ loan: 1, paymentDate: -1 });

const LoanPayment = mongoose.model("LoanPayment", loanPaymentSchema);

module.exports = LoanPayment;
