const mongoose = require("mongoose");

const treasurySchema = new mongoose.Schema(
    {
        name: {
            type: String,
            default: "الخزنة الرئيسية",
        },

        balance: {
            type: Number,
            default: 0,
        },

        isActive: {
            type: Boolean,
            default: true,
        },
   
    },
    { timestamps: true }
);

module.exports = mongoose.model("Treasury", treasurySchema);