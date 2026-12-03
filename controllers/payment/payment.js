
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
