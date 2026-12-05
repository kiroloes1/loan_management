
const mongoose = require("mongoose");
const Loan = require("../../models/loan");
const LoanPayment = require("../../models/Payment");

// ================= DATE HELPERS =================

// Parse date using Egypt local boundaries (UTC+02:00)
const parseDate = (value, isEndDate = false) => {
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return new Date(
            `${value}T${isEndDate ? "23:59:59.999" : "00:00:00.000"}+02:00`
        );
    }

    return new Date(value);
};

// Add months while preserving the original day when possible.
// Example: Jan 31 + 1 month = Feb 28 (or Feb 29 in leap years).
const addMonths = (date, months) => {
    const result = new Date(date);
    const originalDay = result.getDate();

    result.setDate(1);
    result.setMonth(result.getMonth() + months);

    const lastDay = new Date(
        result.getFullYear(),
        result.getMonth() + 1,
        0
    ).getDate();

    result.setDate(Math.min(originalDay, lastDay));

    return result;
};

const roundMoney = (value) => Math.round((value + Number.EPSILON) * 100) / 100;

// ================= GET UNPAID INSTALLMENTS REPORT =================

exports.getUnpaidInstallments = async (req, res) => {
    try {
        const {
            serviceId,
            from,
            to,
            page = 1,
            limit = 20,
        } = req.query;

        // ================= VALIDATION =================

        const currentPage = Math.max(1, Number(page) || 1);
        const pageLimit = Math.min(100, Math.max(1, Number(limit) || 20));

        if (serviceId && !mongoose.Types.ObjectId.isValid(serviceId)) {
            return res.status(400).json({
                success: false,
                message: "معرف الخدمة غير صحيح",
            });
        }

        const dateFilter = {};

        if (from) {
            const startDate = parseDate(from);

            if (isNaN(startDate.getTime())) {
                return res.status(400).json({
                    success: false,
                    message: "تاريخ البداية غير صحيح",
                });
            }

            dateFilter.$gte = startDate;
        }

        if (to) {
            const endDate = parseDate(to, true);

            if (isNaN(endDate.getTime())) {
                return res.status(400).json({
                    success: false,
                    message: "تاريخ النهاية غير صحيح",
                });
            }

            dateFilter.$lte = endDate;
        }

        if (
            dateFilter.$gte &&
            dateFilter.$lte &&
            dateFilter.$gte > dateFilter.$lte
        ) {
            return res.status(400).json({
                success: false,
                message: "تاريخ البداية يجب أن يكون قبل تاريخ النهاية",
            });
        }

        // ================= GET ACTIVE LOANS =================

        const loanFilter = {
            status: { $in: ["active", "overdue"] },
        };

        if (serviceId) {
            loanFilter.service = new mongoose.Types.ObjectId(serviceId);
        }

        const loans = await Loan.find(loanFilter)
            .populate("customer", "Name Phone ID")
            .populate("service", "name")
            .select(
                "loanNumber customer service startDate duration monthlyInstallment totalAmount"
            )
            .lean();

        if (!loans.length) {
            return res.status(200).json({
                success: true,
                message: "لا توجد أقساط غير مسددة",
                data: [],
                summary: {
                    totalUnpaidAmount: 0,
                    totalUnpaidInstallments: 0,
                    totalLoans: 0,
                },
                pagination: {
                    currentPage,
                    limit: pageLimit,
                    totalRecords: 0,
                    totalPages: 0,
                },
            });
        }

        // ================= GET LOAN PAYMENTS =================

        const loanIds = loans.map((loan) => loan._id);

        const payments = await LoanPayment.find({
            loan: { $in: loanIds },
        })
            .select("loan allocations paymentDate")
            .lean();

        // Map allocated amounts and last payment date by loan + installment
        const paymentMap = new Map();

        for (const payment of payments) {
            for (const allocation of payment.allocations || []) {
                const key = `${payment.loan}_${allocation.installmentNumber}`;

                if (!paymentMap.has(key)) {
                    paymentMap.set(key, {
                        paidAmount: 0,
                        lastPaymentDate: null,
                    });
                }

                const installmentPayment = paymentMap.get(key);

                installmentPayment.paidAmount += Number(
                    allocation.allocatedAmount || 0
                );

                if (
                    !installmentPayment.lastPaymentDate ||
                    new Date(payment.paymentDate) >
                        installmentPayment.lastPaymentDate
                ) {
                    installmentPayment.lastPaymentDate = new Date(
                        payment.paymentDate
                    );
                }
            }
        }

        // ================= CALCULATE UNPAID INSTALLMENTS =================

        const today = new Date();
        today.setHours(23, 59, 59, 999);

        const reportData = [];

        for (const loan of loans) {
            if (
                !loan.customer ||
                !loan.startDate ||
                !loan.duration ||
                !loan.monthlyInstallment
            ) {
                continue;
            }

            const startDate = new Date(loan.startDate);

            const monthlyInstallment = Number(
                loan.monthlyInstallment
            );

            const totalAmount = Number(loan.totalAmount || 0);

            const loanTotalAmount =
                totalAmount > 0
                    ? totalAmount
                    : monthlyInstallment * Number(loan.duration);

            let loanUnpaidCount = 0;

            const loanInstallments = [];

            for (
                let installmentNumber = 1;
                installmentNumber <= Number(loan.duration);
                installmentNumber++
            ) {
                // First installment is due one month after loan start
                const dueDate = addMonths(
                    startDate,
                    installmentNumber
                );

                // Exclude future installments
                if (dueDate > today) {
                    continue;
                }

                // Filter by installment due date
                if (
                    dateFilter.$gte &&
                    dueDate < dateFilter.$gte
                ) {
                    continue;
                }

                if (
                    dateFilter.$lte &&
                    dueDate > dateFilter.$lte
                ) {
                    continue;
                }

                // Calculate installment amount
                const previousInstallmentsAmount =
                    monthlyInstallment * (installmentNumber - 1);

                const installmentAmount = roundMoney(
                    Math.min(
                        monthlyInstallment,
                        Math.max(
                            0,
                            loanTotalAmount - previousInstallmentsAmount
                        )
                    )
                );

                const key = `${loan._id}_${installmentNumber}`;

                const paymentInfo = paymentMap.get(key) || {
                    paidAmount: 0,
                    lastPaymentDate: null,
                };

                const paidAmount = roundMoney(
                    paymentInfo.paidAmount
                );

                const remainingAmount = roundMoney(
                    Math.max(0, installmentAmount - paidAmount)
                );

                // Ignore fully paid installments
                if (remainingAmount <= 0) {
                    continue;
                }

                loanUnpaidCount++;

                loanInstallments.push({
                    loanId: loan._id,
                    loanNumber: loan.loanNumber,

                    customerName: loan.customer.Name,
                    customerPhone: loan.customer.Phone,
                    customerCode: loan.customer.ID,

                    serviceName: loan.service?.name || "",

                    installmentNumber,

                    monthlyInstallment,
                    installmentAmount,
                    paidAmount,
                    remainingAmount,

                    dueDate,
                    lastPaymentDate: paymentInfo.lastPaymentDate,
                });
            }

            // Add number of unpaid installments for this loan
            for (const installment of loanInstallments) {
                installment.unpaidInstallmentsCount = loanUnpaidCount;
                reportData.push(installment);
            }
        }

        // ================= SORT =================

        reportData.sort((a, b) => {
            // Oldest due date first
            const dateDifference =
                new Date(a.dueDate) - new Date(b.dueDate);

            if (dateDifference !== 0) {
                return dateDifference;
            }

            // Then installment number ascending
            if (a.installmentNumber !== b.installmentNumber) {
                return a.installmentNumber - b.installmentNumber;
            }

            // Stable ordering by loan number
            return Number(a.loanNumber || 0) - Number(b.loanNumber || 0);
        });

        // ================= SUMMARY =================

        const totalRecords = reportData.length;

        const totalUnpaidAmount = roundMoney(
            reportData.reduce(
                (sum, item) => sum + item.remainingAmount,
                0
            )
        );

        const totalUnpaidInstallments = totalRecords;

        const totalLoans = new Set(
            reportData.map((item) => String(item.loanId))
        ).size;

        // ================= PAGINATION =================

        const startIndex = (currentPage - 1) * pageLimit;

        const paginatedData = reportData.slice(
            startIndex,
            startIndex + pageLimit
        );

        return res.status(200).json({
            success: true,
            message: "تم جلب تقرير الأقساط غير المسددة بنجاح",

            data: paginatedData,

            summary: {
                totalUnpaidAmount,
                totalUnpaidInstallments,
                totalLoans,
            },

            pagination: {
                currentPage,
                limit: pageLimit,
                totalRecords,
                totalPages: Math.ceil(totalRecords / pageLimit),
            },
        });

    } catch (error) {
        console.error("Get Unpaid Installments Report Error:", error);

        return res.status(500).json({
            success: false,
            message: "حدث خطأ أثناء جلب تقرير الأقساط غير المسددة",
            error: error.message,
        });
    }
};
