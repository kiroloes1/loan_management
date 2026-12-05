
const mongoose = require("mongoose");

const Service = require("../../models/service");

// Get Service Transactions Report
exports.getServiceTransactions = async (req, res) => {
    try {
        const {
            serviceId,
            type,
            from,
            to,
            page = 1,
            limit = 20,
        } = req.query;

        // ================= VALIDATION =================

        const currentPage = Math.max(1, Number(page) || 1);
        const currentLimit = Math.min(100, Math.max(1, Number(limit) || 20));

        if (serviceId && !mongoose.Types.ObjectId.isValid(serviceId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid service ID",
            });
        }

        const allowedTypes = [
            "deposit",
            "withdraw",
            "loan_disbursement",
            "opening_balance",
        ];

        if (type && !allowedTypes.includes(type)) {
            return res.status(400).json({
                success: false,
                message: "Invalid transaction type",
            });
        }

        let startDate = null;
        let endDate = null;

        if (from) {
            startDate = new Date(from);

            if (isNaN(startDate.getTime())) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid from date",
                });
            }

            startDate.setHours(0, 0, 0, 0);
        }

        if (to) {
            endDate = new Date(to);

            if (isNaN(endDate.getTime())) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid to date",
                });
            }

            endDate.setHours(23, 59, 59, 999);
        }

        if (startDate && endDate && startDate > endDate) {
            return res.status(400).json({
                success: false,
                message: "From date cannot be greater than to date",
            });
        }

        const matchesDate = (date) => {
            const transactionDate = new Date(date);

            if (isNaN(transactionDate.getTime())) return false;

            if (startDate && transactionDate < startDate) return false;
            if (endDate && transactionDate > endDate) return false;

            return true;
        };

        // ================= GET SERVICES =================

        const serviceFilter = {};

        if (serviceId) {
            serviceFilter._id = serviceId;
        }

        const services = await Service.find(serviceFilter)
            .select("name code openingBalance extraMoney createdAt")
            .lean();

        let transactions = [];

        let totalDeposits = 0;
        let totalWithdrawals = 0;
        let totalDisbursedLoans = 0;

        for (const service of services) {

            // ================= OPENING BALANCE =================

            const openingBalance = Number(service.openingBalance) || 0;
            const openingDate = service.createdAt;

            if (
                openingBalance !== 0 &&
                (!type || type === "opening_balance") &&
                matchesDate(openingDate)
            ) {
                // Include opening balance in total deposits
                totalDeposits += openingBalance;

                transactions.push({
                    transactionId: `opening_${service._id}`,
                    serviceId: service._id,
                    serviceName: service.name,
                    serviceCode: service.code || "",

                    type: "opening_balance",
                    amount: openingBalance,

                    source: "system",

                    loanNumber: null,
                    loanId: null,
                    paymentId: null,
                    customerId: null,

                    date: openingDate,
                    note: "الرصيد الافتتاحي للخدمة",
                });
            }

            // ================= EXTRA MONEY TRANSACTIONS =================

            const extraMoney = service.extraMoney || [];

            for (const item of extraMoney) {

                if (
                    ![
                        "deposit",
                        "withdraw",
                        "loan_disbursement",
                    ].includes(item.type)
                ) {
                    continue;
                }

                // Filter by transaction type
                if (type && type !== item.type) {
                    continue;
                }

                // Filter by date
                if (!matchesDate(item.date)) {
                    continue;
                }

                // Correct schema field is balance
                const amount = Number(item.balance) || 0;

                // ================= SUMMARY =================

                if (item.type === "deposit") {
                    totalDeposits += amount;
                } else if (item.type === "withdraw") {
                    totalWithdrawals += amount;
                } else if (item.type === "loan_disbursement") {
                    totalDisbursedLoans += amount;
                }

                // ================= TRANSACTION =================

                transactions.push({
                    transactionId: item._id,
                    serviceId: service._id,
                    serviceName: service.name,
                    serviceCode: service.code || "",

                    type: item.type,
                    amount,

                    source: item.source || "manual",

                    loanNumber: item.loanNumber || null,
                    loanId: item.loan || null,

                    paymentId: item.payment || null,
                    customerId: item.customer || null,

                    date: item.date,
                    note: item.note || "",
                });
            }
        }

        // ================= SORT =================

        transactions.sort(
            (a, b) => new Date(b.date) - new Date(a.date)
        );

        // ================= SUMMARY =================

        const totalRecords = transactions.length;

        const summary = {
            totalDeposits,
            totalWithdrawals,
            totalDisbursedLoans,
            totalRecords,
        };

        // ================= PAGINATION =================

        const totalPages = Math.ceil(totalRecords / currentLimit);

        const startIndex = (currentPage - 1) * currentLimit;

        const paginatedTransactions = transactions.slice(
            startIndex,
            startIndex + currentLimit
        );

        // ================= RESPONSE =================

        return res.status(200).json({
            success: true,
            data: paginatedTransactions,
            summary,
            pagination: {
                currentPage,
                totalPages,
                totalRecords,
                limit: currentLimit,
            },
        });

    } catch (error) {
        console.error("Get Service Transactions Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to get service transactions",
            error: error.message,
        });
    }
};
