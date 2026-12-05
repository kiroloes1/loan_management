
const mongoose = require("mongoose");

const Loan = require("../../models/loan");
const LoanPayment = require("../../models/Payment");
const serviceModel = require("../../models/service");
const {
    roundMoney,
    generateInstallments,
    allocatePayment,
} = require("../../utils/loanPayment");

// Create loan payment
exports.createPayment = async (req, res) => {
    const session = await mongoose.startSession();

    try {
        const { id } = req.params;
        const {
            amount,
            paymentDate,
            paymentMethod,
            note,
        } = req.body;

        const paymentAmount = roundMoney(amount);

        if (!Number.isFinite(paymentAmount) || paymentAmount <= 0) {
            return res.status(400).json({
                success: false,
                message: "مبلغ السداد يجب أن يكون أكبر من صفر",
            });
        }

        session.startTransaction();

        const loan = await Loan.findById(id).session(session);

        if (!loan) {
            await session.abortTransaction();

            return res.status(404).json({
                success: false,
                message: "القرض غير موجود",
            });
        }


                // Get loan service
        const service = await serviceModel
            .findById(loan.service)
            .session(session);

        if (!service) {
            await session.abortTransaction();

            return res.status(404).json({
                success: false,
                message: "الخدمة المرتبطة بالقرض غير موجودة",
            });
        }

        if (loan.status === "cancelled") {
            await session.abortTransaction();

            return res.status(400).json({
                success: false,
                message: "لا يمكن السداد على قرض ملغي",
            });
        }

        const currentRemaining = roundMoney(
            loan.remainingAmount ?? loan.totalAmount
        );

        if (currentRemaining <= 0) {
            await session.abortTransaction();

            return res.status(400).json({
                success: false,
                message: "تم سداد القرض بالكامل",
            });
        }

        if (paymentAmount > currentRemaining) {
            await session.abortTransaction();

            return res.status(400).json({
                success: false,
                message: `المبلغ أكبر من المبلغ المتبقي (${currentRemaining})`,
            });
        }

        // Get previous payments
        const previousPayments = await LoanPayment.find({
            loan: loan._id,
        }).session(session);

        // Generate installments dynamically
        const installments = generateInstallments(loan);

        // Allocate payment from oldest installment
        const allocations = allocatePayment(
            installments,
            previousPayments,
            paymentAmount
        );

        if (!allocations.length) {
            await session.abortTransaction();

            return res.status(400).json({
                success: false,
                message: "تعذر توزيع مبلغ السداد على الأقساط",
            });
        }

        // Create payment record
        const [payment] = await LoanPayment.create(
            [
                {
                    loan: loan._id,
                    amount: paymentAmount,
                    paymentDate: paymentDate || new Date(),
                    paymentMethod: paymentMethod || "cash",
                    note: note || "",
                    allocations,
                    receivedBy: req.user._id,
                },
            ],
            { session }
        );

        // ========================================
// Update Service Balance & Record Transaction
// ========================================

// Increase service balance
service.currentBalance = roundMoney(
    Number(service.currentBalance || 0) + paymentAmount
);

// Record where the money came from
service.extraMoney.push({
    type: "deposit",
    balance: paymentAmount,
    source: "loan_payment",

    loan: loan._id,
    payment: payment._id,
    customer: loan.customer,

    loanNumber: String(loan.loanNumber || ""),

    note: `تحصيل سداد من القرض رقم ${loan.loanNumber || loan._id}`,

    date: payment.paymentDate,
});

await service.save({ session });

        // Update loan financial status
        loan.paidAmount = roundMoney(
            Number(loan.paidAmount || 0) + paymentAmount
        );

        loan.remainingAmount = roundMoney(
            Number(loan.totalAmount) - loan.paidAmount
        );

        if (loan.remainingAmount <= 0) {
            loan.remainingAmount = 0;
            loan.status = "completed";
        } else {
            loan.status = "active";
        }

        await loan.save({ session });

        await session.commitTransaction();

        return res.status(201).json({
            success: true,
            message: "تم تسجيل عملية السداد بنجاح",
            data: {
                payment,
                loan: {
                    loanNumber: loan.loanNumber,
                    totalAmount: loan.totalAmount,
                    paidAmount: loan.paidAmount,
                    remainingAmount: loan.remainingAmount,
                    status: loan.status,
                },
                allocations,
            },
        });

    } catch (error) {
        await session.abortTransaction();

        console.error("Create Loan Payment Error:", error);

        return res.status(500).json({
            success: false,
            message: "حدث خطأ أثناء تسجيل عملية السداد",
            error: error.message,
        });
    } finally {
        session.endSession();
    }
};





// ==============================================
// Helper: Recalculate all loan payments
// ==============================================

const recalculateLoanPayments = async (loan, session) => {
    const payments = await LoanPayment.find({
        loan: loan._id,
    })
        .sort({ paymentDate: 1, createdAt: 1, _id: 1 })
        .session(session);

    const installments = generateInstallments(loan);

    let processedPayments = [];
    let totalPaid = 0;

    for (const payment of payments) {
        const amount = roundMoney(Number(payment.amount));

        totalPaid = roundMoney(totalPaid + amount);

        const allocations = allocatePayment(
            installments,
            processedPayments,
            amount
        );

        if (!allocations || !allocations.length) {
            throw new Error(
                `تعذر إعادة توزيع عملية السداد ${payment._id}`
            );
        }

        payment.allocations = allocations;

        await payment.save({ session });

        processedPayments.push({
            ...payment.toObject(),
            allocations,
        });
    }

    loan.paidAmount = totalPaid;

    loan.remainingAmount = roundMoney(
        Number(loan.totalAmount) - totalPaid
    );

    if (loan.remainingAmount < 0) {
        throw new Error("إجمالي السداد أكبر من إجمالي القرض");
    }

    if (loan.remainingAmount === 0) {
        loan.status = "completed";
    } else {
        loan.status = "active";
    }

    await loan.save({ session });

    return {
        totalPaid,
        remainingAmount: loan.remainingAmount,
        status: loan.status,
        paymentsCount: payments.length,
    };
};


// ==============================================
// Helper: Validate payment amount
// ==============================================

const validatePaymentAmount = (amount) => {
    const value = roundMoney(amount);

    if (!Number.isFinite(value) || value <= 0) {
        throw new Error("مبلغ السداد يجب أن يكون أكبر من صفر");
    }

    return value;
};


// ==============================================
// UPDATE LOAN PAYMENT
// ==============================================

exports.updatePayment = async (req, res) => {
    const session = await mongoose.startSession();

    try {
        const { paymentId } = req.params;

        const {
            amount,
            paymentDate,
            paymentMethod,
            note,
        } = req.body;

        session.startTransaction();

        // 1. Find payment
        const payment = await LoanPayment.findById(paymentId)
            .session(session);

        if (!payment) {
            await session.abortTransaction();

            return res.status(404).json({
                success: false,
                message: "عملية السداد غير موجودة",
            });
        }

        // 2. Find loan
        const loan = await Loan.findById(payment.loan)
            .session(session);

        if (!loan) {
            await session.abortTransaction();

            return res.status(404).json({
                success: false,
                message: "القرض المرتبط بعملية السداد غير موجود",
            });
        }

        if (loan.status === "cancelled") {
            await session.abortTransaction();

            return res.status(400).json({
                success: false,
                message: "لا يمكن تعديل سداد قرض ملغي",
            });
        }

        // 3. Find service
        const service = await serviceModel.findById(loan.service)
            .session(session);

        if (!service) {
            await session.abortTransaction();

            return res.status(404).json({
                success: false,
                message: "الخدمة المرتبطة بالقرض غير موجودة",
            });
        }

        // 4. Calculate new payment amount
        const oldAmount = roundMoney(Number(payment.amount));

        const newAmount = amount !== undefined
            ? validatePaymentAmount(amount)
            : oldAmount;

        // Check total payments after modification
        const allPayments = await LoanPayment.find({
            loan: loan._id,
        }).session(session);

        let totalAfterUpdate = 0;

        for (const item of allPayments) {
            totalAfterUpdate = roundMoney(
                totalAfterUpdate +
                (
                    item._id.equals(payment._id)
                        ? newAmount
                        : Number(item.amount)
                )
            );
        }

        if (totalAfterUpdate > Number(loan.totalAmount)) {
            await session.abortTransaction();

            return res.status(400).json({
                success: false,
                message: "إجمالي السداد بعد التعديل أكبر من قيمة القرض",
                data: {
                    totalAmount: loan.totalAmount,
                    totalPaid: totalAfterUpdate,
                    difference: roundMoney(
                        totalAfterUpdate - loan.totalAmount
                    ),
                },
            });
        }

        // 5. Validate payment date
        let newPaymentDate = payment.paymentDate;

        if (paymentDate !== undefined) {
            newPaymentDate = new Date(paymentDate);

            if (Number.isNaN(newPaymentDate.getTime())) {
                await session.abortTransaction();

                return res.status(400).json({
                    success: false,
                    message: "تاريخ السداد غير صحيح",
                });
            }
        }

        // 6. Validate payment method
        const allowedMethods = [
            "cash",
            "bank_transfer",
            "other",
        ];

        const newPaymentMethod =
            paymentMethod !== undefined
                ? paymentMethod
                : payment.paymentMethod;

        if (!allowedMethods.includes(newPaymentMethod)) {
            await session.abortTransaction();

            return res.status(400).json({
                success: false,
                message: "طريقة السداد غير صحيحة",
            });
        }

        // 7. Find related service transaction
        const serviceTransaction = service.extraMoney.find(
            (item) =>
                item.payment &&
                item.payment.toString() === payment._id.toString()
        );

        if (!serviceTransaction) {
            await session.abortTransaction();

            return res.status(409).json({
                success: false,
                message: "لم يتم العثور على حركة السداد المرتبطة برصيد الخدمة",
            });
        }

        // 8. Update service balance with difference only
        const difference = roundMoney(newAmount - oldAmount);

        service.currentBalance = roundMoney(
            Number(service.currentBalance || 0) + difference
        );

        serviceTransaction.balance = newAmount;
        serviceTransaction.date = newPaymentDate;

        serviceTransaction.note =
            `تحصيل سداد من القرض رقم ${loan.loanNumber || loan._id}`;

        await service.save({ session });

        // 9. Update payment record
        payment.amount = newAmount;
        payment.paymentDate = newPaymentDate;
        payment.paymentMethod = newPaymentMethod;

        if (note !== undefined) {
            payment.note = note;
        }

        await payment.save({ session });

        // 10. Recalculate loan and all allocations
        const recalculation = await recalculateLoanPayments(
            loan,
            session
        );

        await session.commitTransaction();

        return res.status(200).json({
            success: true,
            message: "تم تعديل عملية السداد بنجاح",
            data: {
                payment,
                loan: {
                    loanNumber: loan.loanNumber,
                    totalAmount: loan.totalAmount,
                    paidAmount: loan.paidAmount,
                    remainingAmount: loan.remainingAmount,
                    status: loan.status,
                },
                service: {
                    name: service.name,
                    currentBalance: service.currentBalance,
                },
                recalculation,
            },
        });

    } catch (error) {
        if (session.inTransaction()) {
            await session.abortTransaction();
        }

        console.error("Update Loan Payment Error:", error);

        return res.status(500).json({
            success: false,
            message: "حدث خطأ أثناء تعديل عملية السداد",
            error: error.message,
        });

    } finally {
        await session.endSession();
    }
};


// ==============================================
// DELETE LOAN PAYMENT
// ==============================================

exports.deletePayment = async (req, res) => {
    const session = await mongoose.startSession();

    try {
        const { paymentId } = req.params;

        session.startTransaction();

        // 1. Find payment
        const payment = await LoanPayment.findById(paymentId)
            .session(session);

        if (!payment) {
            await session.abortTransaction();

            return res.status(404).json({
                success: false,
                message: "عملية السداد غير موجودة",
            });
        }

        // 2. Find loan
        const loan = await Loan.findById(payment.loan)
            .session(session);

        if (!loan) {
            await session.abortTransaction();

            return res.status(404).json({
                success: false,
                message: "القرض المرتبط بعملية السداد غير موجود",
            });
        }

        if (loan.status === "cancelled") {
            await session.abortTransaction();

            return res.status(400).json({
                success: false,
                message: "لا يمكن حذف سداد قرض ملغي",
            });
        }

        // 3. Find service
        const service = await serviceModel.findById(loan.service)
            .session(session);

        if (!service) {
            await session.abortTransaction();

            return res.status(404).json({
                success: false,
                message: "الخدمة المرتبطة بالقرض غير موجودة",
            });
        }

        const paymentAmount = roundMoney(Number(payment.amount));

        // 4. Find related service transaction
        const transactionIndex = service.extraMoney.findIndex(
            (item) =>
                item.payment &&
                item.payment.toString() === payment._id.toString()
        );

        if (transactionIndex === -1) {
            await session.abortTransaction();

            return res.status(409).json({
                success: false,
                message: "لم يتم العثور على حركة السداد المرتبطة برصيد الخدمة",
            });
        }

        // 5. Reverse payment effect from service balance
        service.currentBalance = roundMoney(
            Number(service.currentBalance || 0) - paymentAmount
        );

        // 6. Remove related service transaction
        service.extraMoney.splice(transactionIndex, 1);

        await service.save({ session });

        // 7. Delete payment record
        await LoanPayment.deleteOne({
            _id: payment._id,
        }).session(session);

        // 8. Recalculate remaining payments and loan status
        const recalculation = await recalculateLoanPayments(
            loan,
            session
        );

        await session.commitTransaction();

        return res.status(200).json({
            success: true,
            message: "تم حذف عملية السداد بنجاح وإعادة حساب القرض",
            data: {
                deletedPayment: {
                    _id: payment._id,
                    amount: paymentAmount,
                    paymentDate: payment.paymentDate,
                },
                loan: {
                    loanNumber: loan.loanNumber,
                    totalAmount: loan.totalAmount,
                    paidAmount: loan.paidAmount,
                    remainingAmount: loan.remainingAmount,
                    status: loan.status,
                },
                service: {
                    name: service.name,
                    currentBalance: service.currentBalance,
                },
                recalculation,
            },
        });

    } catch (error) {
        if (session.inTransaction()) {
            await session.abortTransaction();
        }

        console.error("Delete Loan Payment Error:", error);

        return res.status(500).json({
            success: false,
            message: "حدث خطأ أثناء حذف عملية السداد",
            error: error.message,
        });

    } finally {
        await session.endSession();
    }
};


// Get All Payments Of A Loan
exports.getLoanPayments = async (req, res) => {
    try {
        const { loanId } = req.params;

        // ================= VALIDATION =================

        if (!mongoose.Types.ObjectId.isValid(loanId)) {
            return res.status(400).json({
                success: false,
                message: "معرف القرض غير صحيح",
            });
        }

        // ================= CHECK LOAN =================

        const loan = await Loan.findById(loanId)
            .select("_id loanNumber customer totalAmount paidAmount remainingAmount status");

        if (!loan) {
            return res.status(404).json({
                success: false,
                message: "القرض غير موجود",
            });
        }

        // ================= GET PAYMENTS =================

        const payments = await LoanPayment.find({
            loan: loanId,
        })
            .populate("receivedBy", "username name")
            .sort({
                paymentDate: -1,
                createdAt: -1,
                _id: -1,
            })
            .lean();

        // ================= SUMMARY =================

        const totalPayments = payments.length;

        const totalPaid = payments.reduce(
            (total, payment) => total + Number(payment.amount || 0),
            0
        );

        // ================= RESPONSE =================

        return res.status(200).json({
            success: true,
            message: "تم جلب دفعات القرض بنجاح",
            data: {
                loan,
                payments,
                summary: {
                    totalPayments,
                    totalPaid,
                    paidAmount: Number(loan.paidAmount || 0),
                    remainingAmount: Number(loan.remainingAmount || 0),
                },
            },
        });

    } catch (error) {
        console.error("Get Loan Payments Error:", error);

        return res.status(500).json({
            success: false,
            message: "حدث خطأ أثناء جلب دفعات القرض",
            error: error.message,
        });
    }
};