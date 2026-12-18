
const mongoose = require("mongoose");

const Loan = require("../../models/loan");
const Customer = require("../../models/Customer");
const Service = require("../../models/service");
const Treasury = require("../../models/treasury");
const TreasuryTransaction = require("../../models/TreasuryTransaction");
const LoanPayment=require("../../models/Payment");
// ================= CREATE LOAN =================

// create new loan
exports.createLoan = async (req, res , next ) => {
    const session = await mongoose.startSession();

    try {
        const {
            customer,
            guarantor,
            service,
            amount,
            duration,
            interestType,
            interestValue,
            administrativeExpenses,
            startDate,
            notes,
        } = req.body;

        // ================= BASIC VALIDATION =================

        if (!customer || !guarantor || !service) {
            return res.status(400).json({
                success: false,
                message: "العميل والضامن والخدمة مطلوبين",
            });
        }

        // Validate Customer ID
        if (!mongoose.Types.ObjectId.isValid(customer)) {
            return res.status(400).json({
                success: false,
                message: "معرف العميل غير صحيح",
            });
        }

        // Validate Service ID
        if (!mongoose.Types.ObjectId.isValid(service)) {
            return res.status(400).json({
                success: false,
                message: "معرف الخدمة غير صحيح",
            });
        }

        // Validate Loan Amount
        if (
            !Number.isFinite(Number(amount)) ||
            Number(amount) <= 0
        ) {
            return res.status(400).json({
                success: false,
                message: "مبلغ القرض غير صحيح",
            });
        }

        // Validate Duration
        if (
            !Number.isInteger(Number(duration)) ||
            Number(duration) < 1
        ) {
            return res.status(400).json({
                success: false,
                message: "مدة القرض يجب أن تكون شهرًا واحدًا على الأقل",
            });
        }

        // Validate Administrative Expenses
        if (
            administrativeExpenses !== undefined &&
            (
                !Number.isFinite(Number(administrativeExpenses)) ||
                Number(administrativeExpenses) < 0
            )
        ) {
            return res.status(400).json({
                success: false,
                message: "المصروفات الإدارية غير صحيحة",
            });
        }

        const loanAmount = Number(amount);
        const adminExpenses = Number(administrativeExpenses || 0);

        if (adminExpenses > loanAmount) {
            return res.status(400).json({
                success: false,
                message: "المصروفات الإدارية لا يمكن أن تتجاوز مبلغ القرض",
            });
        }

        // ================= INTEREST VALIDATION =================

        if (
            interestType &&
            !["percentage", "fixed"].includes(interestType)
        ) {
            return res.status(400).json({
                success: false,
                message: "نوع الفائدة غير صحيح",
            });
        }

        if (interestType && interestValue == null) {
            return res.status(400).json({
                success: false,
                message: "قيمة الفائدة مطلوبة",
            });
        }

        if (
            interestValue != null &&
            (
                !Number.isFinite(Number(interestValue)) ||
                Number(interestValue) < 0
            )
        ) {
            return res.status(400).json({
                success: false,
                message: "قيمة الفائدة غير صحيحة",
            });
        }

        if (
            interestType === "percentage" &&
            Number(interestValue) > 100
        ) {
            return res.status(400).json({
                success: false,
                message: "نسبة الفائدة غير صحيحة",
            });
        }

        // ================= START TRANSACTION =================

        await session.startTransaction();


        // ================= CHECK MAIN TREASURY =================

        const treasuryExists = await Treasury.findOne({
            isActive: true,
        }).session(session);

        if (!treasuryExists) {
            await session.abortTransaction();

            return res.status(404).json({
                success: false,
                message: "الخزنة الرئيسية غير موجودة أو غير نشطة",
            });
        }


        // ================= CHECK CUSTOMER =================

        const customerExists = await Customer.findOne({
            _id: customer,
            isActive: true,
        }).session(session);

        if (!customerExists) {
            await session.abortTransaction();

            return res.status(404).json({
                success: false,
                message: "العميل غير موجود أو غير نشط",
            });
        }

        // ================= CHECK CUSTOMER EXISTING LOAN =================

        const existingLoan = await Loan.findOne({
            customer: customerExists._id,
            status: {
                $in: ["pending", "active", "overdue"],
            },
        }).session(session);

        if (existingLoan) {
            await session.abortTransaction();

            return res.status(409).json({
                success: false,
                message: "لا يمكن إنشاء قرض جديد، يوجد قرض سابق لم يتم تسديده بالكامل",
                
                data: {
                    _id: existingLoan._id,
                    loanNumber: existingLoan.loanNumber,
                    status: existingLoan.status,
                    totalAmount: existingLoan.totalAmount,
                },
            });
        }

        // ================= RESOLVE GUARANTOR =================

        let guarantorExists = null;

        // CASE 1: Existing Guarantor ID
        if (typeof guarantor === "string") {
            if (!mongoose.Types.ObjectId.isValid(guarantor)) {
                await session.abortTransaction();

                return res.status(400).json({
                    success: false,
                    message: "معرف الضامن غير صحيح",
                });
            }

            guarantorExists = await Customer.findOne({
                _id: guarantor,
                isActive: true,
            }).session(session);

            if (!guarantorExists) {
                await session.abortTransaction();

                return res.status(404).json({
                    success: false,
                    message: "الضامن غير موجود أو غير نشط",
                });
            }
        }

        // CASE 2: New Guarantor Data
        else if (
            typeof guarantor === "object" &&
            guarantor !== null &&
            !Array.isArray(guarantor)
        ) {
            const {
                Name,
                NationalID,
                Phone,
                Country,
                Activity,
            } = guarantor;

            // Validate Guarantor Data
            if (!Name || !NationalID || !Phone) {
                await session.abortTransaction();

                return res.status(400).json({
                    success: false,
                    message: "اسم الضامن والرقم القومي ورقم الهاتف مطلوبين",
                });
            }

            // Validate National ID
            if (!/^\d{14}$/.test(String(NationalID))) {
                await session.abortTransaction();

                return res.status(400).json({
                    success: false,
                    message: "الرقم القومي للضامن يجب أن يتكون من 14 رقمًا",
                });
            }

            // Search for Existing Guarantor
            guarantorExists = await Customer.findOne({
                NationalID: String(NationalID),
            }).session(session);

            // Existing Guarantor
            if (guarantorExists) {
                if (!guarantorExists.isActive) {
                    await session.abortTransaction();

                    return res.status(400).json({
                        success: false,
                        message: "هذا الشخص موجود بالفعل ولكنه غير نشط",
                    });
                }

                // Reuse Existing Customer
            }

            // Create New Guarantor
            else {
                const newGuarantor = new Customer({
                    Name: Name.trim(),
                    NationalID: String(NationalID),
                    Phone: String(Phone).trim(),
                    Country: Country || "",
                    Activity: Activity || "",
                    type: "Guarantor",
                    isActive: true,
                });

                await newGuarantor.save({ session });

                guarantorExists = newGuarantor;
            }
        }

        // Invalid Guarantor Format
        else {
            await session.abortTransaction();

            return res.status(400).json({
                success: false,
                message: "بيانات الضامن غير صحيحة",
            });
        }

        // ================= CHECK CUSTOMER & GUARANTOR =================

        if (customerExists._id.equals(guarantorExists._id)) {
            await session.abortTransaction();

            return res.status(400).json({
                success: false,
                message: "لا يمكن أن يكون العميل هو الضامن لنفسه",
            });
        }

        // ================= CHECK SERVICE =================

        const serviceExists = await Service.findOne({
            _id: service,
            isActive: true,
        }).session(session);

        if (!serviceExists) {
            await session.abortTransaction();

            return res.status(404).json({
                success: false,
                message: "الخدمة غير موجودة أو غير نشطة",
            });
        }

        // ================= CALCULATE NET AMOUNT =================

        // Net Amount = Loan Amount - Administrative Expenses

        // this amount te custoemr recieve it 
        const netAmount = loanAmount - adminExpenses;

        // Full amount deducted from service
        const serviceDeduction = loanAmount;

        // Administrative expenses transferred to treasury
        const treasuryIncome = adminExpenses;

        // ================= CHECK SERVICE BALANCE =================

        const currentBalance = Number(serviceExists.currentBalance);

        if (currentBalance < serviceDeduction) {
            await session.abortTransaction();

            return res.status(400).json({
                success: false,
                message: "رصيد الخدمة غير كافٍ لصرف القرض",
                data: {
                    currentBalance,
                    requiredAmount: serviceDeduction ,
                    shortage: serviceDeduction  - currentBalance,
                },
            });
        }

        // ================= CALCULATE INTEREST =================

        let interestAmount = 0;

        // Percentage Interest
        if (
            interestType === "percentage" &&
            interestValue != null
        ) {
            interestAmount =
                loanAmount * (Number(interestValue) / 100);
        }

        // Fixed Interest
        else if (
            interestType === "fixed" &&
            interestValue != null
        ) {
            interestAmount = Number(interestValue);
        }

        // Round Interest to 2 Decimal Places
        interestAmount = Number(interestAmount.toFixed(2));

        // Total Repayment
        const totalRepayment = loanAmount + interestAmount;

        // ================= CALCULATE START & END DATE =================

        const loanStartDate = startDate
            ? new Date(startDate)
            : new Date();

        if (Number.isNaN(loanStartDate.getTime())) {
            await session.abortTransaction();

            return res.status(400).json({
                success: false,
                message: "تاريخ بداية القرض غير صحيح",
            });
        }

        const endDate = new Date(loanStartDate);

        endDate.setMonth(
            endDate.getMonth() + Number(duration)
        );

        // ================= DEDUCT SERVICE BALANCE =================



        const updatedService = await Service.findOneAndUpdate(
            {
                _id: service,
                isActive: true,
                currentBalance: { $gte: serviceDeduction },
            },
            {
                $inc: {
                    currentBalance: -serviceDeduction,
                },
            },
            {
                new: true,
                session,
            }
        );

        // Check Balance Again During Deduction
        if (!updatedService) {
            await session.abortTransaction();

            return res.status(409).json({
                success: false,
                message: "رصيد الخدمة تغير أو لم يعد كافيًا لإتمام القرض",
            });
        }

        // ================= CREATE LOAN =================

        // ================= GENERATE LOAN NUMBER =================

        const lastLoan = await Loan.findOne()
            .sort({ loanNumber: -1 })
            .select("loanNumber")
            .session(session);

        const loanNumber = lastLoan
            ? lastLoan.loanNumber + 1
            : 1;


            // ================= CALCULATE MONTHLY INSTALLMENT =================

        const monthlyInstallment = Number(
            (totalRepayment / Number(duration)).toFixed(2)
        );
        const newLoan = new Loan({
            customer: customerExists._id,
            guarantor: guarantorExists._id,
            loanNumber,
            service,
            monthlyInstallment,
            amount: loanAmount,
            totalAmount: totalRepayment,
            remainingAmount :totalRepayment,
            paidAmount : 0 ,

            duration: Number(duration),

            interestType: interestType || null,
            interestValue: interestValue ?? null,

            administrativeExpenses: adminExpenses,
            netAmount,

            startDate: loanStartDate,
            endDate,

            notes: notes || "",

            status: "active",

            createdBy: req.user?._id,
        });

        await newLoan.save({ session });

        // ================= ADD LOAN DISBURSEMENT TO SERVICE EXTRA MONEY =================

serviceExists.extraMoney.push({
    type: "withdraw",
    balance: serviceDeduction,
    source: "manual",
    loan: newLoan._id,
    loanNumber: String(newLoan.loanNumber),
    customer: customerExists._id,
    note: `صرف قرض للعميل ${customerExists.Name} - القرض رقم ${newLoan.loanNumber}`,
    date: loanStartDate,
});

await serviceExists.save({ session });

        // ================= ADD ADMINISTRATIVE EXPENSES TO TREASURY =================

let updatedTreasury = treasuryExists;
let treasuryTransaction = null;

if (treasuryIncome > 0) {
    // Treasury Balance Before Transaction
    const treasuryBalanceBefore = Number(
        treasuryExists.balance?.toString() || 0
    );

    // Add Administrative Expenses to Treasury
    updatedTreasury = await Treasury.findOneAndUpdate(
        {
            _id: treasuryExists._id,
            isActive: true,
        },
        {
            $inc: {
                balance: treasuryIncome,
            },
        },
        {
            new: true,
            session,
        }
    );

    if (!updatedTreasury) {
        throw new Error("فشل تحديث رصيد الخزنة الرئيسية");
    }

    const treasuryBalanceAfter = Number(
        updatedTreasury.balance.toString()
    );

    // Create Treasury Transaction Record
    treasuryTransaction = new TreasuryTransaction({
        type: "administrative_expense",

        amount: treasuryIncome,
        treasury:updatedTreasury._id,

        balanceBefore: treasuryBalanceBefore,
        balanceAfter: treasuryBalanceAfter,

        description: ` المصروفات الإدارية للقرض رقم  ${newLoan.loanNumber}`,

        relatedLoan: newLoan._id,

        createdBy: req.user?._id,
    });

    await treasuryTransaction.save({ session });
}

        // ================= COMMIT TRANSACTION =================

        await session.commitTransaction();

        // ================= RESPONSE =================

        return res.status(201).json({
            success: true,
            message: "تم إنشاء القرض بنجاح",

            data: {
                loan: newLoan,

                guarantor: {
                    _id: guarantorExists._id,
                    Name: guarantorExists.Name,
                    NationalID: guarantorExists.NationalID,
                    Phone: guarantorExists.Phone,
                    type: guarantorExists.type,
                },

                service: updatedService,

            financialSummary: {
                loanAmount,

                administrativeExpenses: adminExpenses,

                customerPayout: netAmount,

                serviceDeduction,

                treasuryIncome,

                interestAmount,
                totalRepayment,

                serviceBalanceBefore: currentBalance,
                serviceBalanceAfter: Number(
                    updatedService.currentBalance
                ),

                treasuryBalanceBefore: Number(
                    treasuryExists.balance?.toString() || 0
                ),

                treasuryBalanceAfter: Number(
                    updatedTreasury.balance?.toString() || 0
                ),
            },
            },
        });

    } catch (error) {
            next(error)

    } finally {
        await session.endSession();
    }
};


// delete loan
exports.deleteLoan = async (req, res, next) =>    {
    const session = await mongoose.startSession();

    try {
        session.startTransaction();

        // 1. Find the loan
        const loan = await Loan.findById(req.params.id).session(session);

        if (!loan) {
            await session.abortTransaction();
            return res.status(404).json({
                success: false,
                message: "القرض غير موجود",
            });
        }

        // 2. Prevent deletion if any amount was paid
        if (Number(loan.paidAmount) > 0) {
            await session.abortTransaction();
            return res.status(400).json({
                success: false,
                message: "لا يمكن حذف قرض تم سداد جزء منه",
            });
        }

        // 3. Restore service balance
        const service = await Service.findById(loan.service).session(session);

        if (!service) {
            await session.abortTransaction();
            return res.status(404).json({
                success: false,
                message: "الخدمة المرتبطة بالقرض غير موجودة",
            });
        }


        service.currentBalance += loan.amount;

        
        // Remove loan transaction from service extraMoney
        service.extraMoney = service.extraMoney.filter(
            (item) => !item.loan?.equals(loan._id)
        );
        
        await service.save({ session });


        const adminTransaction = await TreasuryTransaction.findOne({
                relatedLoan: loan._id,
                type: "administrative_expense",
            }).session(session);

            if (adminTransaction) {
                await Treasury.findByIdAndUpdate(
                    adminTransaction.treasury,
                    {
                        $inc: {
                            balance: -Number(adminTransaction.amount),
                        },
                    },
                    { session }
                );

            await TreasuryTransaction.findByIdAndDelete(
                adminTransaction._id,
                { session }
            );
        }

        // 4. Delete loan from database
        await Loan.findByIdAndDelete(loan._id, { session });

        // 5. Commit
        await session.commitTransaction();

        return res.status(200).json({
            success: true,
            message: "تم حذف القرض وإرجاع المبلغ لرصيد الخدمة بنجاح",
        });

    } catch (error) {
        await session.abortTransaction();
        next(error);
    } finally {
        await session.endSession();
    }
};

// get all loans for admins
exports.getAllLoans = async (req, res, next) => {
    try {
        const page = Math.max(Number(req.query.page) || 1, 1);
        const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 100);
        const skip = (page - 1) * limit;

        const { status } = req.query;

        const filter = {};

        if (status) {
            filter.status = status;
        }

        const [loans, total] = await Promise.all([
            Loan.find(filter)
                .populate("customer", "Name Phone NationalID")
                .populate("guarantor", "Name Phone")
                .populate("service" , "name description")
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .lean(),

            Loan.countDocuments(filter),
        ]);

        return res.status(200).json({
            success: true,
            pagination: {
                total,
                page,
                limit,
                totalPages: Math.ceil(total / limit),
            },
            data: loans,
        });

    } catch (error) {
        next(error);
    }
};


// get  loan by id  for admins
exports.getLoanById = async (req, res, next) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "ID القرض غير صالح",
            });
        }

        const loan = await Loan.findById(id)
            .populate("customer")
            .populate("guarantor")
            .populate("service")
            .populate("createdBy", "username")
            .lean();

        if (!loan) {
            return res.status(404).json({
                success: false,
                message: "القرض غير موجود",
            });
        }

        const payments = await LoanPayment.find({ loan: loan._id })
            .populate("receivedBy", "username")
            .sort({ paymentDate: -1 })
            .lean();

        // Map payment allocations to each installment
        const installmentPayments = {};

        payments.forEach((payment) => {
            payment.allocations?.forEach((allocation) => {
                const installmentNumber = allocation.installmentNumber;

                if (!installmentPayments[installmentNumber]) {
                    installmentPayments[installmentNumber] = 0;
                }

                installmentPayments[installmentNumber] +=
                    Number(allocation.allocatedAmount);
            });
        });

        // Generate installments dynamically
        const installments = [];

        const startDate = new Date(loan.startDate);

        for (let i = 1; i <= loan.duration; i++) {
            const dueDate = new Date(startDate);
            dueDate.setMonth(dueDate.getMonth() + i);

            // Adjust the final installment to eliminate rounding differences
            const installmentAmount =
                i === loan.duration
                    ? Number(
                        (
                            loan.totalAmount -
                            loan.monthlyInstallment * (loan.duration - 1)
                        ).toFixed(2)
                    )
                    : loan.monthlyInstallment;

            const paidForInstallment = Number(
                (installmentPayments[i] || 0).toFixed(2)
            );

            const remainingForInstallment = Number(
                Math.max(installmentAmount - paidForInstallment, 0).toFixed(2)
            );

            let installmentStatus = "unpaid";

            if (remainingForInstallment === 0) {
                installmentStatus = "paid";
            } else if (paidForInstallment > 0) {
                installmentStatus = "partial";
            } else if (dueDate < new Date()) {
                installmentStatus = "overdue";
            }

            installments.push({
                installmentNumber: i,
                dueDate,
                amount: installmentAmount,
                paidAmount: paidForInstallment,
                remainingAmount: remainingForInstallment,
                status: installmentStatus,
            });
        }

        return res.status(200).json({
            success: true,
            data: {
                loan,
                payments,
                installments,
                financialSummary: {
                    amount: loan.amount,
                    duration: loan.duration,
                    interestType: loan.interestType,
                    interestValue: loan.interestValue,
                    amount:loan.amount,
                    administrativeExpenses: loan.administrativeExpenses,
                    netAmount: loan.netAmount,
                    totalAmount: loan.totalAmount,
                    paidAmount: loan.paidAmount,
                    remainingAmount: loan.remainingAmount,
                    monthlyInstallment: loan.monthlyInstallment,
                },
            },
        });

    } catch (error) {
        next(error);
    }
};


// search to loan
exports.searchLoans = async (req, res, next) =>    {
    try {
        const search = req.query.search?.trim();
        const page = Math.max(Number(req.query.page) || 1, 1);
        const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 100);
        const skip = (page - 1) * limit;

        const { status } = req.query;

        if (!search) {
            return res.status(400).json({
                success: false,
                message: "اكتب قيمة البحث",
            });
        }

        const filter = {
            // remainingAmount: { $gt: 0 }, // Only include loans with remaining amount greater than 0
        };

        if (status) {
            filter.status = status;
        }

        // Search customers
        const customers = await Customer.find({
            $or: [
                { Name: { $regex: search, $options: "i" } },
                { NationalID: { $regex: search, $options: "i" } },
                { Phone: { $regex: search, $options: "i" } },
            ],
        }).select("_id");

        const customerIds = customers.map((customer) => customer._id);

        // Search by loan number or customer
        const searchConditions = [
            { customer: { $in: customerIds } },
        ];

        if (/^\d+$/.test(search)) {
            searchConditions.push({
                loanNumber: Number(search),
            });
        }

        filter.$or = searchConditions;

        const [loans, total] = await Promise.all([
            Loan.find(filter)
                .populate("customer", "Name Phone NationalID")
                .populate("guarantor", "Name Phone")
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .lean(),

            Loan.countDocuments(filter),
        ]);

        return res.status(200).json({
            success: true,
            search,
            pagination: {
                total,
                page,
                limit,
                totalPages: Math.ceil(total / limit),
            },
            data: loans,
        });

    } catch (error) {
        next(error);
    }
};

