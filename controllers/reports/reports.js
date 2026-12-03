
const mongoose = require("mongoose");

const Customer = require("../../models/Customer");
const Loan = require("../../models/loan");
const LoanPayment = require("../../models/Payment");
const Service = require("../../models/service");
const Treasury = require("../../models/treasury");
const TreasuryTransaction = require("../../models/TreasuryTransaction");
const User = require("../../models/users");

// =====================================================
// Helpers
// =====================================================

const sendError = (res, err) => {
    console.error("Reports Error:", err);

    return res.status(err.status || 500).json({
        success: false,
        message: err.status ? err.message : "حدث خطأ أثناء استخراج التقرير",
        error: process.env.NODE_ENV === "development" ? err.message : undefined
    });
};

const getPagination = (query) => {
    const page = Math.max(1, parseInt(query.page) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(query.limit) || 20));

    return {
        page,
        limit,
        skip: (page - 1) * limit
    };
};

const getDateRange = (query, field = "createdAt") => {
    const filter = {};

    if (query.startDate || query.endDate) {
        const range = {};

        if (query.startDate) {
            const start = new Date(query.startDate);

            if (isNaN(start.getTime())) {
                throw { status: 400, message: "تاريخ البداية غير صحيح" };
            }

            start.setHours(0, 0, 0, 0);
            range.$gte = start;
        }

        if (query.endDate) {
            const end = new Date(query.endDate);

            if (isNaN(end.getTime())) {
                throw { status: 400, message: "تاريخ النهاية غير صحيح" };
            }

            end.setHours(23, 59, 59, 999);
            range.$lte = end;
        }

        if (
            range.$gte &&
            range.$lte &&
            range.$gte > range.$lte
        ) {
            throw {
                status: 400,
                message: "تاريخ البداية يجب أن يكون قبل تاريخ النهاية"
            };
        }

        filter[field] = range;
    }

    return filter;
};

const validateObjectId = (id, fieldName) => {
    if (id && !mongoose.Types.ObjectId.isValid(id)) {
        throw {
            status: 400,
            message: `${fieldName} غير صحيح`
        };
    }
};

const getPaginationMeta = (total, page, limit) => ({
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
    hasNextPage: page < Math.ceil(total / limit),
    hasPrevPage: page > 1
});

// =====================================================
// 1. Dashboard Report
// =====================================================

exports.getDashboardReport = async (req, res) => {
    try {
        const loanDateFilter = getDateRange(req.query, "createdAt");
        const paymentDateFilter = getDateRange(req.query, "paymentDate");
        const transactionDateFilter = getDateRange(req.query, "createdAt");

        const [
            totalCustomers,
            activeCustomers,
            totalGuarantors,
            totalLoans,
            loanStats,
            paymentStats,
            treasury,
            treasuryStats,
            serviceStats
        ] = await Promise.all([

            Customer.countDocuments({ type: "Customer" }),

            Customer.countDocuments({
                type: "Customer",
                isActive: true
            }),

            Customer.countDocuments({ type: "Guarantor" }),

            Loan.countDocuments(loanDateFilter),

            Loan.aggregate([
                {
                    $match: {
                        ...loanDateFilter,
                        status: { $ne: "cancelled" }
                    }
                },
                {
                    $group: {
                        _id: null,

                        count: { $sum: 1 },

                        totalAmount: { $sum: "$amount" },

                        totalNetAmount: { $sum: "$netAmount" },

                        totalContracted: { $sum: "$totalAmount" },

                        totalPaid: { $sum: "$paidAmount" },

                        totalRemaining: { $sum: "$remainingAmount" },

                        activeLoans: {
                            $sum: {
                                $cond: [{ $eq: ["$status", "active"] }, 1, 0]
                            }
                        },

                        overdueLoans: {
                            $sum: {
                                $cond: [{ $eq: ["$status", "overdue"] }, 1, 0]
                            }
                        },

                        completedLoans: {
                            $sum: {
                                $cond: [{ $eq: ["$status", "completed"] }, 1, 0]
                            }
                        },

                        pendingLoans: {
                            $sum: {
                                $cond: [{ $eq: ["$status", "pending"] }, 1, 0]
                            }
                        },

                        cancelledLoans: {
                            $sum: {
                                $cond: [{ $eq: ["$status", "cancelled"] }, 1, 0]
                            }
                        }
                    }
                }
            ]),

            LoanPayment.aggregate([
                {
                    $match: paymentDateFilter
                },
                {
                    $group: {
                        _id: null,
                        totalPayments: { $sum: 1 },
                        totalCollected: { $sum: "$amount" }
                    }
                }
            ]),

            Treasury.findOne({ isActive: true }).lean(),

            TreasuryTransaction.aggregate([
                {
                    $match: transactionDateFilter
                },
                {
                    $group: {
                        _id: null,

                        totalTransactions: { $sum: 1 },

                        totalIncoming: {
                            $sum: {
                                $cond: [
                                    {
                                        $in: [
                                            "$type",
                                            ["deposit", "administrative_expense"]
                                        ]
                                    },
                                    "$amount",
                                    0
                                ]
                            }
                        },

                        totalOutgoing: {
                            $sum: {
                                $cond: [
                                    {
                                        $in: [
                                            "$type",
                                            [
                                                "withdraw",
                                                "loan_disbursement",
                                                "expense",
                                                "exports"
                                            ]
                                        ]
                                    },
                                    "$amount",
                                    0
                                ]
                            }
                        },

                        totalAdministrativeExpenses: {
                            $sum: {
                                $cond: [
                                    { $eq: ["$type", "administrative_expense"] },
                                    "$amount",
                                    0
                                ]
                            }
                        }
                    }
                }
            ]),

            Service.aggregate([
                {
                    $group: {
                        _id: null,
                        totalServices: { $sum: 1 },
                        activeServices: {
                            $sum: {
                                $cond: [{ $eq: ["$isActive", true] }, 1, 0]
                            }
                        },
                        totalOpeningBalance: { $sum: "$openingBalance" },
                        totalCurrentBalance: { $sum: "$currentBalance" }
                    }
                }
            ])
        ]);

        return res.status(200).json({
            success: true,

            data: {
                customers: {
                    total: totalCustomers,
                    active: activeCustomers,
                    inactive: totalCustomers - activeCustomers,
                    guarantors: totalGuarantors
                },

                loans: loanStats[0] || {
                    count: 0,
                    totalAmount: 0,
                    totalNetAmount: 0,
                    totalContracted: 0,
                    totalPaid: 0,
                    totalRemaining: 0,
                    activeLoans: 0,
                    overdueLoans: 0,
                    completedLoans: 0,
                    pendingLoans: 0,
                    cancelledLoans: 0
                },

                payments: paymentStats[0] || {
                    totalPayments: 0,
                    totalCollected: 0
                },

                treasury: {
                    currentBalance: treasury?.balance || 0,
                    transactions: treasuryStats[0] || {
                        totalTransactions: 0,
                        totalIncoming: 0,
                        totalOutgoing: 0,
                        totalAdministrativeExpenses: 0
                    }
                },

                services: serviceStats[0] || {
                    totalServices: 0,
                    activeServices: 0,
                    totalOpeningBalance: 0,
                    totalCurrentBalance: 0
                }
            }
        });

    } catch (err) {
        return sendError(res, err);
    }
};

// =====================================================
// 2. Customers Report
// =====================================================

exports.getCustomersReport = async (req, res) => {
    try {
        const { page, limit, skip } = getPagination(req.query);

        const filter = {
            ...getDateRange(req.query)
        };

        if (req.query.type) {
            if (!["Customer", "Guarantor"].includes(req.query.type)) {
                return res.status(400).json({
                    success: false,
                    message: "نوع العميل غير صحيح"
                });
            }

            filter.type = req.query.type;
        }

        if (req.query.isActive !== undefined) {
            filter.isActive = req.query.isActive === "true";
        }

        if (req.query.search) {
            const search = req.query.search.trim();

            filter.$or = [
                { Name: { $regex: search, $options: "i" } },
                { NationalID: { $regex: search, $options: "i" } },
                { Phone: { $regex: search, $options: "i" } },
                { ID: { $regex: search, $options: "i" } }
            ];
        }

        const loanLookupMatch = {
            status: { $ne: "cancelled" }
        };

        if (req.query.loanStartDate || req.query.loanEndDate) {
            Object.assign(
                loanLookupMatch,
                getDateRange(req.query, "createdAt")
            );
        }

        const [result] = await Customer.aggregate([
            { $match: filter },

            {
                $lookup: {
                    from: "loans",
                    let: { customerId: "$_id" },
                    pipeline: [
                        {
                            $match: {
                                ...loanLookupMatch,
                                $expr: {
                                    $eq: ["$customer", "$$customerId"]
                                }
                            }
                        },
                        {
                            $group: {
                                _id: null,
                                loansCount: { $sum: 1 },
                                totalLoanAmount: { $sum: "$amount" },
                                totalContracted: { $sum: "$totalAmount" },
                                totalPaid: { $sum: "$paidAmount" },
                                totalRemaining: { $sum: "$remainingAmount" }
                            }
                        }
                    ],
                    as: "loanStats"
                }
            },

            {
                $addFields: {
                    loanStats: {
                        $ifNull: [
                            { $arrayElemAt: ["$loanStats", 0] },
                            {
                                loansCount: 0,
                                totalLoanAmount: 0,
                                totalContracted: 0,
                                totalPaid: 0,
                                totalRemaining: 0
                            }
                        ]
                    }
                }
            },

            { $sort: { createdAt: -1 } },

            {
                $facet: {
                    data: [
                        { $skip: skip },
                        { $limit: limit }
                    ],
                    total: [
                        { $count: "count" }
                    ]
                }
            }
        ]);

        const customers = result?.data || [];
        const total = result?.total[0]?.count || 0;

        return res.status(200).json({
            success: true,
            data: customers,
            pagination: getPaginationMeta(total, page, limit)
        });

    } catch (err) {
        return sendError(res, err);
    }
};

// =====================================================
// 3. Loans Report
// =====================================================

exports.getLoansReport = async (req, res) => {
    try {
        const { page, limit, skip } = getPagination(req.query);

        const filter = {
            ...getDateRange(req.query, "createdAt")
        };

        if (req.query.status) {
            const allowedStatuses = [
                "pending",
                "active",
                "completed",
                "overdue",
                "cancelled"
            ];

            if (!allowedStatuses.includes(req.query.status)) {
                return res.status(400).json({
                    success: false,
                    message: "حالة القرض غير صحيحة"
                });
            }

            filter.status = req.query.status;
        }

        validateObjectId(req.query.customerId, "العميل");
        validateObjectId(req.query.serviceId, "الخدمة");
        validateObjectId(req.query.createdBy, "المستخدم");

        if (req.query.customerId) {
            filter.customer = req.query.customerId;
        }

        if (req.query.serviceId) {
            filter.service = req.query.serviceId;
        }

        if (req.query.createdBy) {
            filter.createdBy = req.query.createdBy;
        }

        const [loans, total, stats] = await Promise.all([

            Loan.find(filter)
                .populate("customer", "Name NationalID Phone")
                .populate("guarantor", "Name NationalID Phone")
                .populate("service", "name")
                .populate("createdBy", "username email")
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .lean(),

            Loan.countDocuments(filter),

            Loan.aggregate([
                { $match: filter },
                {
                    $group: {
                        _id: null,
                        count: { $sum: 1 },
                        totalAmount: { $sum: "$amount" },
                        totalNetAmount: { $sum: "$netAmount" },
                        totalContracted: { $sum: "$totalAmount" },
                        totalAdministrativeExpenses: {
                            $sum: "$administrativeExpenses"
                        },
                        totalPaid: { $sum: "$paidAmount" },
                        totalRemaining: { $sum: "$remainingAmount" }
                    }
                }
            ])
        ]);

        return res.status(200).json({
            success: true,
            summary: stats[0] || {
                count: 0,
                totalAmount: 0,
                totalNetAmount: 0,
                totalContracted: 0,
                totalAdministrativeExpenses: 0,
                totalPaid: 0,
                totalRemaining: 0
            },
            data: loans,
            pagination: getPaginationMeta(total, page, limit)
        });

    } catch (err) {
        return sendError(res, err);
    }
};

// =====================================================
// 4. Repayments Report
// =====================================================

exports.getRepaymentsReport = async (req, res) => {
    try {
        const { page, limit, skip } = getPagination(req.query);

        const filter = {
            ...getDateRange(req.query, "paymentDate")
        };

        validateObjectId(req.query.loanId, "القرض");
        validateObjectId(req.query.receivedBy, "المستخدم");

        if (req.query.loanId) {
            filter.loan = req.query.loanId;
        }

        if (req.query.receivedBy) {
            filter.receivedBy = req.query.receivedBy;
        }

        if (req.query.paymentMethod) {
            if (!["cash", "bank_transfer", "other"].includes(req.query.paymentMethod)) {
                return res.status(400).json({
                    success: false,
                    message: "وسيلة الدفع غير صحيحة"
                });
            }

            filter.paymentMethod = req.query.paymentMethod;
        }

        const [payments, total, stats, methods] = await Promise.all([

            LoanPayment.find(filter)
                .populate({
                    path: "loan",
                    select: "loanNumber amount totalAmount customer service",
                    populate: [
                        { path: "customer", select: "Name NationalID Phone" },
                        { path: "service", select: "name" }
                    ]
                })
                .populate("receivedBy", "username email")
                .sort({ paymentDate: -1 })
                .skip(skip)
                .limit(limit)
                .lean(),

            LoanPayment.countDocuments(filter),

            LoanPayment.aggregate([
                { $match: filter },
                {
                    $group: {
                        _id: null,
                        count: { $sum: 1 },
                        totalCollected: { $sum: "$amount" },
                        averagePayment: { $avg: "$amount" },
                        highestPayment: { $max: "$amount" },
                        lowestPayment: { $min: "$amount" }
                    }
                }
            ]),

            LoanPayment.aggregate([
                { $match: filter },
                {
                    $group: {
                        _id: "$paymentMethod",
                        count: { $sum: 1 },
                        totalAmount: { $sum: "$amount" }
                    }
                }
            ])
        ]);

        return res.status(200).json({
            success: true,

            summary: stats[0] || {
                count: 0,
                totalCollected: 0,
                averagePayment: 0,
                highestPayment: 0,
                lowestPayment: 0
            },

            paymentMethods: methods,

            data: payments,

            pagination: getPaginationMeta(total, page, limit)
        });

    } catch (err) {
        return sendError(res, err);
    }
};

// =====================================================
// 5. Treasury Report
// =====================================================

exports.getTreasuryReport = async (req, res) => {
    try {
        const { page, limit, skip } = getPagination(req.query);

        const filter = {
            ...getDateRange(req.query, "createdAt")
        };

        const allowedTypes = [
            "deposit",
            "withdraw",
            "administrative_expense",
            "loan_disbursement",
            "expense",
            "exports"
        ];

        if (req.query.type) {
            if (!allowedTypes.includes(req.query.type)) {
                return res.status(400).json({
                    success: false,
                    message: "نوع حركة الخزينة غير صحيح"
                });
            }

            filter.type = req.query.type;
        }

        validateObjectId(req.query.createdBy, "المستخدم");
        validateObjectId(req.query.relatedLoan, "القرض");

        if (req.query.createdBy) {
            filter.createdBy = req.query.createdBy;
        }

        if (req.query.relatedLoan) {
            filter.relatedLoan = req.query.relatedLoan;
        }

        const [transactions, total, stats, treasury] = await Promise.all([

            TreasuryTransaction.find(filter)
                .populate("createdBy", "username email")
                .populate("relatedLoan", "loanNumber amount")
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .lean(),

            TreasuryTransaction.countDocuments(filter),

            TreasuryTransaction.aggregate([
                { $match: filter },
                {
                    $group: {
                        _id: null,

                        count: { $sum: 1 },

                        // حسب اتجاه الحركات المعتمد في النظام
                        totalIncoming: {
                            $sum: {
                                $cond: [
                                    {
                                        $in: [
                                            "$type",
                                            ["deposit", "administrative_expense"]
                                        ]
                                    },
                                    "$amount",
                                    0
                                ]
                            }
                        },

                        totalOutgoing: {
                            $sum: {
                                $cond: [
                                    {
                                        $in: [
                                            "$type",
                                            [
                                                "withdraw",
                                                "loan_disbursement",
                                                "expense",
                                                "exports"
                                            ]
                                        ]
                                    },
                                    "$amount",
                                    0
                                ]
                            }
                        },

                        totalDeposits: {
                            $sum: {
                                $cond: [
                                    { $eq: ["$type", "deposit"] },
                                    "$amount",
                                    0
                                ]
                            }
                        },

                        totalWithdrawals: {
                            $sum: {
                                $cond: [
                                    { $eq: ["$type", "withdraw"] },
                                    "$amount",
                                    0
                                ]
                            }
                        },

                        totalLoanDisbursements: {
                            $sum: {
                                $cond: [
                                    { $eq: ["$type", "loan_disbursement"] },
                                    "$amount",
                                    0
                                ]
                            }
                        },

                        totalAdministrativeExpenses: {
                            $sum: {
                                $cond: [
                                    { $eq: ["$type", "administrative_expense"] },
                                    "$amount",
                                    0
                                ]
                            }
                        },

                        totalExpenses: {
                            $sum: {
                                $cond: [
                                    { $eq: ["$type", "expense"] },
                                    "$amount",
                                    0
                                ]
                            }
                        }
                    }
                }
            ]),

            Treasury.findOne({ isActive: true }).lean()
        ]);

        return res.status(200).json({
            success: true,

            currentBalance: treasury?.balance || 0,

            summary: stats[0] || {
                count: 0,
                totalIncoming: 0,
                totalOutgoing: 0,
                totalDeposits: 0,
                totalWithdrawals: 0,
                totalLoanDisbursements: 0,
                totalAdministrativeExpenses: 0,
                totalExpenses: 0
            },

            data: transactions,

            pagination: getPaginationMeta(total, page, limit)
        });

    } catch (err) {
        return sendError(res, err);
    }
};

// =====================================================
// 6. Services Report
// =====================================================

exports.getServicesReport = async (req, res) => {
    try {
        const { page, limit, skip } = getPagination(req.query);

        const filter = {};

        if (req.query.search) {
            filter.name = {
                $regex: req.query.search.trim(),
                $options: "i"
            };
        }

        if (req.query.isActive !== undefined) {
            filter.isActive = req.query.isActive === "true";
        }

        const [services, total, loanStats] = await Promise.all([

            Service.find(filter)
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .lean(),

            Service.countDocuments(filter),

            Loan.aggregate([
                {
                    $match: {
                        status: { $ne: "cancelled" }
                    }
                },
                {
                    $group: {
                        _id: "$service",
                        loansCount: { $sum: 1 },
                        totalLoanAmount: { $sum: "$amount" },
                        totalContracted: { $sum: "$totalAmount" },
                        totalPaid: { $sum: "$paidAmount" },
                        totalRemaining: { $sum: "$remainingAmount" }
                    }
                }
            ])
        ]);

        const statsMap = new Map(
            loanStats.map(item => [String(item._id), item])
        );

        const data = services.map(service => {
            const stats = statsMap.get(String(service._id));

            return {
                ...service,

                report: {
                    loansCount: stats?.loansCount || 0,
                    totalLoanAmount: stats?.totalLoanAmount || 0,
                    totalContracted: stats?.totalContracted || 0,
                    totalPaid: stats?.totalPaid || 0,
                    totalRemaining: stats?.totalRemaining || 0
                }
            };
        });

        return res.status(200).json({
            success: true,
            data,
            pagination: getPaginationMeta(total, page, limit)
        });

    } catch (err) {
        return sendError(res, err);
    }
};

// =====================================================
// 7. Employees Performance Report
// =====================================================

exports.getEmployeesReport = async (req, res) => {
    try {
        const { page, limit, skip } = getPagination(req.query);

        const userFilter = {};

        if (req.query.isActive !== undefined) {
            userFilter.isActive = req.query.isActive === "true";
        }

        if (req.query.search) {
            const search = req.query.search.trim();

            userFilter.$or = [
                { username: { $regex: search, $options: "i" } },
                { email: { $regex: search, $options: "i" } }
            ];
        }

        validateObjectId(req.query.userId, "المستخدم");

        if (req.query.userId) {
            userFilter._id = req.query.userId;
        }

        const loanDateFilter = getDateRange(req.query, "createdAt");
        const paymentDateFilter = getDateRange(req.query, "paymentDate");

        const [users, total, loanStats, paymentStats] = await Promise.all([

            User.find(userFilter)
                .select("-password -refreshToken")
                .populate("RoleID", "Name")
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .lean(),

            User.countDocuments(userFilter),

            Loan.aggregate([
                {
                    $match: {
                        ...loanDateFilter,
                        createdBy: { $ne: null }
                    }
                },
                {
                    $group: {
                        _id: "$createdBy",
                        loansCount: { $sum: 1 },
                        totalLoanAmount: { $sum: "$amount" },
                        totalNetAmount: { $sum: "$netAmount" }
                    }
                }
            ]),

            LoanPayment.aggregate([
                {
                    $match: {
                        ...paymentDateFilter,
                        receivedBy: { $ne: null }
                    }
                },
                {
                    $group: {
                        _id: "$receivedBy",
                        paymentsCount: { $sum: 1 },
                        totalCollected: { $sum: "$amount" }
                    }
                }
            ])
        ]);

        const loanMap = new Map(
            loanStats.map(item => [String(item._id), item])
        );

        const paymentMap = new Map(
            paymentStats.map(item => [String(item._id), item])
        );

        const data = users.map(user => {
            const loans = loanMap.get(String(user._id));
            const payments = paymentMap.get(String(user._id));

            return {
                ...user,

                performance: {
                    loansCount: loans?.loansCount || 0,
                    totalLoanAmount: loans?.totalLoanAmount || 0,
                    totalNetAmount: loans?.totalNetAmount || 0,

                    paymentsCount: payments?.paymentsCount || 0,
                    totalCollected: payments?.totalCollected || 0
                }
            };
        });

        return res.status(200).json({
            success: true,
            data,
            pagination: getPaginationMeta(total, page, limit)
        });

    } catch (err) {
        return sendError(res, err);
    }
};
