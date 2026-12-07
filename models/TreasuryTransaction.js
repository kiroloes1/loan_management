const mongoose = require("mongoose");

const treasuryTransactionSchema = new mongoose.Schema(
    {
        type: {
            type: String,
            enum: [
                "deposit",
                "withdraw",
                "administrative_expense",
                "loan_disbursement",
                "expense",
                "exports"
            ],
            required: true,
        },

        amount: {
            type: Number,
            required: true,
        },

        balanceBefore: {
            type: Number,
            required: true,
        },

        balanceAfter: {
            type: Number,
            required: true,
        },

        description: {
            type: String,
            default: "",
        },

        relatedLoan: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Loan",
        },
             treasury:{
           type: mongoose.Schema.Types.ObjectId,
            ref: "Treasury", 
        },

        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
        },
    },
    { timestamps: true }
);

module.exports = mongoose.model(
    "TreasuryTransaction",
    treasuryTransactionSchema
);
