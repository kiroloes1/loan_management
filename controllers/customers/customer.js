const customerModel = require(`${__dirname}/../../models/Customer`);
const mongoose = require("mongoose");




const Loan = require("../../models/loan");
const LoanPayment = require("../../models/Payment");
const logger = require("../../utils/logger");

// ----------------------------------------------------
// operations: create, update, delete, get all, get by id, search
// ----------------------------------------------------


// ----------------------------------------------------
// create, update, delete
// ----------------------------------------------------

// create a new customer
// Create a new customer
exports.createCustomer = async (req, res , next ) => {
    try {
        const customer = req.body;

        // 1. Check customer data
        if (!customer || Object.keys(customer).length === 0) {
            return res.status(400).json({
                success: false,
                message: "بيانات العميل مطلوبة"
            });
        }

        // 2. Check NationalID
        if (!customer.NationalID) {
            return res.status(400).json({
                success: false,
                message: "الرقم القومي مطلوب"
            });
        }

        // 3. Check if NationalID or ID already exists
        const existingCustomer = await customerModel.findOne({
            $or: [
                { NationalID: customer.NationalID },
                ...(customer.ID ? [{ ID: customer.ID }] : [])
            ]
        });

        if (existingCustomer) {

            // NationalID already exists
            if (existingCustomer.NationalID === customer.NationalID) {
                return res.status(409).json({
                    success: false,
                    message: "الرقم القومي مسجل بالفعل"
                });
            }

            // ID already exists
            if (
                customer.ID &&
                existingCustomer.ID === customer.ID
            ) {
                return res.status(409).json({
                    success: false,
                    message: "الرقم التعريفي مسجل بالفعل"
                });
            }
        }

        // 4. Create customer
        const newCustomer = await customerModel.create(customer);

        logger.info("Customer created successfully", {
    action: "CREATE_CUSTOMER",
    customerId: newCustomer._id.toString(),
    customerName: newCustomer.Name,
    performedBy: req.user?.username || "Unknown",
    performedBy: req.user.username,
    requestId: req.requestId || null,
});
        
        // 5. Success response
        return res.status(201).json({
            success: true,
            message: "تم إضافة العميل بنجاح",
            data: newCustomer,
            
        });

    } catch (err) {

next(err)
    }
};


// update customer by id

exports.updateCustomer = async (req, res , next ) => {
    try {
        const { id } = req.params;
        const updates = { ...req.body };

        // 1. Check empty body
        if (Object.keys(updates).length === 0) {
            return res.status(400).json({
                success: false,
                message: "يجب إدخال بيانات للتعديل"
            });
        }

        // 2. Prevent modifying MongoDB ID
        delete updates._id;
        delete updates.__v;

        // 3. Check NationalID duplication
        if (updates.NationalID) {
            const existingCustomer = await customerModel.findOne({
                NationalID: updates.NationalID,
                _id: { $ne: id }
            });

            if (existingCustomer) {
                return res.status(409).json({
                    success: false,
                    message: "الرقم القومي مسجل بالفعل"
                });
            }
        }

        // 4. Check ID duplication
        if (updates.ID) {
            const existingCustomer = await customerModel.findOne({
                ID: updates.ID,
                _id: { $ne: id }
            });

            if (existingCustomer) {
                return res.status(409).json({
                    success: false,
                    message: "الرقم التعريفي مسجل بالفعل"
                });
            }
        }

        // 5. Update customer
        const updatedCustomer = await customerModel.findByIdAndUpdate(
            id,
            { $set: updates },
            {
                new: true,
                runValidators: true
            }
        );

        // 6. Check if customer exists
        if (!updatedCustomer) {
            return res.status(404).json({
                success: false,
                message: "العميل غير موجود"
            });
        }

        logger.info("Customer updated successfully", {
    action: "UPDATE_CUSTOMER",
    customerId: updatedCustomer._id.toString(),
    customerName: updatedCustomer.Name,
    performedBy: req.user?.username || "Unknown",
    performedBy: req.user.username,
    requestId: req.requestId || null,
    updatedFields: Object.keys(updates),
});
        // 7. Success response
        return res.status(200).json({
            success: true,
            message: "تم تعديل بيانات العميل بنجاح",
            data: updatedCustomer
        });

    } catch (err) {

        next(err)
    }
};


// delete customer by id (soft delete) by isActive field
exports.deleteCustomer = async (req, res , next ) => {
    try {
        const { id } = req.params;

        // 1. Find customer
        const customer = await customerModel.findById(id);

        if (!customer) {
            return res.status(404).json({
                success: false,
                message: "العميل غير موجود"
            });
        }

        // 2. Check if already inactive
        if (!customer.isActive) {
            return res.status(400).json({
                success: false,
                message: "العميل غير نشط بالفعل"
            });
        }

        // 3. Soft delete
        customer.isActive = false;
        await customer.save();

        logger.info("Customer deactivated successfully", {
    action: "DEACTIVATE_CUSTOMER",
    customerId: customer._id.toString(),
    customerName: customer.Name,
    performedBy: req.user?.username || "Unknown",
    performedBy: req.user.username,
    requestId: req.requestId || null,
});
        return res.status(200).json({
            success: true,
            message: "تم إيقاف العميل بنجاح",
            data: customer
        });

    } catch (err) {

        next(err)
    }
};


// activate customer by isActive field
exports.activateCustomer = async (req, res , next ) => {
    try {
        const { id } = req.params;

        // 1. Find customer
        const customer = await customerModel.findById(id);

        if (!customer) {
            return res.status(404).json({
                success: false,
                message: "العميل غير موجود"
            });
        }

        // 2. Check if already active
        if (customer.isActive) {
            return res.status(400).json({
                success: false,
                message: "العميل نشط بالفعل"
            });
        }
        
        customer.isActive = true;
        await customer.save();

        logger.info("Customer activated successfully", {
    action: "ACTIVATE_CUSTOMER",
    customerId: customer._id.toString(),
    customerName: customer.Name,
    performedBy: req.user?.username || "Unknown",
    performedBy: req.user.username,
    requestId: req.requestId || null,
});

        return res.status(200).json({
            success: true,
            message: "تم تفعيل العميل بنجاح",
            data: customer
        });

    } catch (err) {
            next(err)
    }
};


// ----------------------------------------------------
// retrive customers with pagination and search
// ----------------------------------------------------

// get all customers with pagination and search

exports.getAllCustomers = async (req, res , next ) => {
    try {
        const {
            search = "",
            page = 1,
            limit = 10,
            type="Customer"
        } = req.query;

        // 1. Validate type
        if (type && !["Customer", "Guarantor"].includes(type)) {
            return res.status(400).json({
                success: false,
                message: "نوع المستخدم غير صحيح"
            });
        }

        // 2. Pagination validation
        const currentPage = Math.max(1, parseInt(page) || 1);

        const pageLimit = Math.min(
            Math.max(parseInt(limit) || 10, 1),
            10
        );

        const skip = (currentPage - 1) * pageLimit;

        // 3. Search filter
        const filter = {};

        // Filter by type if provided
        if (type) {
            filter.type = type;
        }

        if (search.trim()) {
            filter.$or = [
                { Name: { $regex: search.trim(), $options: "i" } },
                { NationalID: { $regex: search.trim(), $options: "i" } },
                { Phone: { $regex: search.trim(), $options: "i" } }
            ];
        }

        // 4. Get data and count
        const [customers, totalCustomers] = await Promise.all([
            customerModel.find(filter)
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(pageLimit)
                .lean(),

            customerModel.countDocuments(filter)
        ]);

        // 5. Response
        return res.status(200).json({
            success: true,
            message: "تم جلب البيانات بنجاح",
            data: customers,
            pagination: {
                totalCustomers,
                currentPage,
                totalPages: Math.ceil(totalCustomers / pageLimit),
                pageLimit
            }
        });

    } catch (err) {
        next(err)
    }
};



// get custoemr by id
exports.getCustomerById = async (req, res , next ) => {
    try {
        const { id } = req.params;

        // 1. Validate MongoDB ID
        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "معرف العميل غير صحيح"
            });
        }

        // 2. Find customer
        const customer = await customerModel.findOne({
            _id: id,
        }).lean();

        // 3. Check existence
        if (!customer) {
            return res.status(404).json({
                success: false,
                message: "العميل غير موجود"
            });
        }

        return res.status(200).json({
            success: true,
            message: "تم جلب بيانات العميل بنجاح",
            data: customer
        });

    } catch (err) {
            next(err)
    }
};



// search customers by name, national id or phone number

exports.searchCustomers = async (req, res , next ) => {
    try {
        const { search, type="Customer" } = req.query;

        // 1. Validate search
        if (!search || !search.trim()) {
            return res.status(400).json({
                success: false,
                message: "من فضلك أدخل بيانات البحث"
            });
        }

        // 2. Validate type
        if (type && !["Customer", "Guarantor"].includes(type)) {
            return res.status(400).json({
                success: false,
                message: "نوع المستخدم غير صحيح"
            });
        }

        const searchValue = search.trim();

        // 3. Build search filter
        const filter = {
            isActive: true,
            $or: [
                {
                    Name: {
                        $regex: searchValue,
                        $options: "i"
                    }
                },
                {
                    NationalID: searchValue
                },
                {
                    Phone: searchValue
                }
            ]
        };

        // Filter by type if provided
        if (type) {
            filter.type = type;
        }

        // 4. Search database
        const customers = await customerModel.find(filter)
            .limit(5)
            .lean();

        // 5. Check results
        if (customers.length === 0) {
            return res.status(404).json({
                success: false,
                message: "لم يتم العثور على أي نتائج"
            });
        }

        // 6. Success response
        return res.status(200).json({
            success: true,
            message: "تم العثور على النتائج بنجاح",
            results: customers.length,
            data: customers
        });

    } catch (err) {
        next(err)
    }
};





// Get all loans for a specific customer


exports.getCustomerLoans = async (req, res , next) => {
    try {
        const { customerId } = req.params;

        // // Validate customer ID
        if (!mongoose.Types.ObjectId.isValid(customerId)) {
            return res.status(400).json({
                success: false,
                message: "معرف العميل غير صحيح",
            });
        }

        // Find customer
        const customer = await customerModel.findById(customerId).lean();

        if (!customer) {
            return res.status(404).json({
                success: false,
                message: "العميل غير موجود",
            });
        }

        // Get all customer loans
        const loans = await Loan.find({
            customer: customerId,
        })
            .populate("guarantor", "Name Phone NationalID")
            .populate("service", "name currentBalance")
            .populate("createdBy", "username")
            .sort({ createdAt: -1 })
            .lean();

        // Get payments for all loans
        const loanIds = loans.map((loan) => loan._id);

        const payments = loanIds.length
            ? await LoanPayment.find({
                loan: { $in: loanIds },
            })
                .populate("receivedBy", "username")
                .sort({ paymentDate: -1 })
                .lean()
            : [];

        // Group payments by loan
        const paymentsMap = {};

        payments.forEach((payment) => {
            const loanId = payment.loan.toString();

            if (!paymentsMap[loanId]) {
                paymentsMap[loanId] = [];
            }

            paymentsMap[loanId].push(payment);
        });

        // Attach payments and payment summary to each loan
        const loansWithPayments = loans.map((loan) => {
            const loanPayments = paymentsMap[loan._id.toString()] || [];

            const paidFromPayments = loanPayments.reduce(
                (total, payment) => total + Number(payment.amount || 0),
                0
            );

            return {
                ...loan,
                payments: loanPayments,
                paymentsCount: loanPayments.length,
                paidFromPayments,
            };
        });

        // Financial summary
        const summary = loans.reduce(
            (acc, loan) => {
                acc.totalLoans += 1;
                acc.totalAmount += Number(loan.totalAmount || 0);
                acc.totalPaid += Number(loan.paidAmount || 0);
                acc.totalRemaining += Number(loan.remainingAmount || 0);

                return acc;
            },
            {
                totalLoans: 0,
                totalAmount: 0,
                totalPaid: 0,
                totalRemaining: 0,
            }
        );

        return res.status(200).json({
            success: true,
            message: "تم جلب قروض العميل بنجاح",
            customer,
            summary,
            loans: loansWithPayments,
        });

    } catch (error) {
         next(error);
    }
};




exports.getCustomerGuaranteedLoans = async (req, res) => {
    try {
        const { customerId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(customerId)) {
            return res.status(400).json({
                success: false,
                message: "معرف العميل غير صحيح",
            });
        }

        // Find guarantor
        const guarantor = await customerModel.findById(customerId).lean();

        if (!guarantor) {
            return res.status(404).json({
                success: false,
                message: "العميل غير موجود",
            });
        }

        // Find loans where customer is the guarantor
        const loans = await Loan.find({
            guarantor: customerId,
        })
            .populate("customer", "Name Phone NationalID")
            .populate("service", "name currentBalance")
            .populate("createdBy", "username")
            .sort({ createdAt: -1 })
            .lean();

        // Get payments for these loans
        const loanIds = loans.map((loan) => loan._id);

        const payments = loanIds.length
            ? await LoanPayment.find({
                loan: { $in: loanIds },
            })
                .populate("receivedBy", "username")
                .sort({ paymentDate: -1 })
                .lean()
            : [];

        // Group payments by loan
        const paymentsMap = {};

        payments.forEach((payment) => {
            const loanId = payment.loan.toString();

            if (!paymentsMap[loanId]) {
                paymentsMap[loanId] = [];
            }

            paymentsMap[loanId].push(payment);
        });

        // Attach payments
        const loansWithPayments = loans.map((loan) => {
            const loanPayments =
                paymentsMap[loan._id.toString()] || [];

            return {
                ...loan,
                payments: loanPayments,
                paymentsCount: loanPayments.length,
            };
        });

        // Financial summary
        const summary = loans.reduce(
            (acc, loan) => {
                acc.totalLoans += 1;
                acc.totalAmount += Number(loan.totalAmount || 0);
                acc.totalPaid += Number(loan.paidAmount || 0);
                acc.totalRemaining += Number(loan.remainingAmount || 0);

                if (loan.status === "active") acc.active += 1;
                if (loan.status === "completed") acc.completed += 1;
                if (loan.status === "overdue") acc.overdue += 1;

                return acc;
            },
            {
                totalLoans: 0,
                totalAmount: 0,
                totalPaid: 0,
                totalRemaining: 0,
                active: 0,
                completed: 0,
                overdue: 0,
            }
        );

        return res.status(200).json({
            success: true,
            message: "تم جلب القروض المرتبط بها العميل كضامن بنجاح",
            guarantor,
            summary,
            loans: loansWithPayments,
        });

    } catch (error) {
        console.error("Get Customer Guaranteed Loans Error:", error);

        return res.status(500).json({
            success: false,
            message: "حدث خطأ أثناء جلب القروض المرتبط بها العميل كضامن",
            error: error.message,
        });
    }
};

