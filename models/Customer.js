
const mongoose = require('mongoose');

const customerSchema = new mongoose.Schema({

    Name: {
        type: String,
        required: [true, "اسم العميل مطلوب"],
        trim: true
    },

    ID: {
        type: String,
        trim: true,
       default: undefined
    },

    type:{
        type: String,
        enum: ["Customer", "Guarantor"],
        default: "Customer"
    },
    NationalID: {
        type: String,
        required: [true, "الرقم القومي مطلوب"],
        trim: true,
        unique: true,
        minlength: [14, "الرقم القومي يجب أن يتكون من 14 رقم"],
        maxlength: [14, "الرقم القومي يجب أن يتكون من 14 رقم"],
        match: [/^\d{14}$/, "الرقم القومي يجب أن يحتوي على أرقام فقط"]
    },

    Country: {
        type: String,
        trim: true
    },

    Activity: {
        type: String,
        trim: true
    },

    isActive: {
        type: Boolean,
        default: true
    },

    Phone: {
        type: String,
        required: [true, "رقم الهاتف مطلوب"],
        trim: true,

    }

}, {
    timestamps: true
});

// Search Indexes
customerSchema.index({ Name: 1 });
customerSchema.index({ NationalID: 1 });
customerSchema.index({ Phone: 1 });

// Model
const customerModel = mongoose.model("Customer", customerSchema);

module.exports = customerModel;
