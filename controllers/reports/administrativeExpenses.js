
const mongoose = require("mongoose");
const TreasuryTransaction = require("../../models/TreasuryTransaction");

// Get Administrative Expenses Report
exports.getAdministrativeExpenses = async (req, res) => {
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

        // Egypt local date boundaries (UTC+02:00)
        const dateFilter = {};

        if (from) {
            const startDate = /^\d{4}-\d{2}-\d{2}$/.test(from)
                ? new Date(`${from}T00:00:00.000+02:00`)
                : new Date(from);

            if (isNaN(startDate.getTime())) {
                return res.status(400).json({
                    success: false,
                    message: "تاريخ البداية غير صحيح",
                });
            }

            dateFilter.$gte = startDate;
        }

        if (to) {
            const endDate = /^\d{4}-\d{2}-\d{2}$/.test(to)
                ? new Date(`${to}T23:59:59.999+02:00`)
                : new Date(to);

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

        // ================= AGGREGATION =================

        const matchTransaction = {
            type: "administrative_expense",
        };

        // Filter by actual treasury deduction date
        if (Object.keys(dateFilter).length > 0) {
            matchTransaction.createdAt = dateFilter;
        }

        const pipeline = [
            // Only administrative expenses deducted from treasury
            {
                $match: matchTransaction,
            },

            // Get related loan
            {
                $lookup: {
                    from: "loans",
                    localField: "relatedLoan",
                    foreignField: "_id",
                    as: "loanData",
                },
            },
            {
                $unwind: "$loanData",
            },
        ];

        // Filter by service if selected
        if (serviceId) {
            pipeline.push({
                $match: {
                    "loanData.service": new mongoose.Types.ObjectId(serviceId),
                },
            });
        }

        pipeline.push(
            // Get customer information
            {
                $lookup: {
                    from: "customers",
                    localField: "loanData.customer",
                    foreignField: "_id",
                    as: "customerData",
                },
            },
            {
                $unwind: "$customerData",
            },

            // Get service information
            {
                $lookup: {
                    from: "services",
                    localField: "loanData.service",
                    foreignField: "_id",
                    as: "serviceData",
                },
            },
            {
                $unwind: {
                    path: "$serviceData",
                    preserveNullAndEmptyArrays: true,
                },
            },

            // Latest deductions first
            {
                $sort: {
                    createdAt: -1,
                    _id: -1,
                },
            },

            // Pagination and summary
            {
                $facet: {
                    data: [
                        {
                            $skip: (currentPage - 1) * pageLimit,
                        },
                        {
                            $limit: pageLimit,
                        },
                        {
                            $project: {
                                _id: 0,

                                transactionId: "$_id",

                                customerName: "$customerData.Name",
                                customerPhone: "$customerData.Phone",
                                customerCode: "$customerData.ID",

                                loanNumber: "$loanData.loanNumber",

                                serviceName: "$serviceData.name",

                                // Administrative expenses stored in Loan
                                administrativeExpenses:
                                    "$loanData.administrativeExpenses",

                                // Actual amount deducted from treasury
                                deductedAmount: "$amount",

                                // Actual treasury deduction date
                                deductionDate: "$createdAt",

                                description: 1,
                            },
                        },
                    ],

                    summary: [
                        {
                            $group: {
                                _id: null,

                                totalExpenses: {
                                    $sum: "$amount",
                                },

                                totalRecords: {
                                    $sum: 1,
                                },
                            },
                        },
                    ],
                },
            }
        );

        const result = await TreasuryTransaction.aggregate(pipeline);

        const reportData = result[0]?.data || [];

        const summary = result[0]?.summary[0] || {
            totalExpenses: 0,
            totalRecords: 0,
        };

        return res.status(200).json({
            success: true,
            message: "تم جلب تقرير المصروفات الإدارية بنجاح",

            data: reportData,

            summary: {
                totalExpenses: summary.totalExpenses,
                totalRecords: summary.totalRecords,
            },

            pagination: {
                currentPage,
                limit: pageLimit,
                totalRecords: summary.totalRecords,
                totalPages: Math.ceil(
                    summary.totalRecords / pageLimit
                ),
            },
        });

    } catch (error) {
        console.error("Get Administrative Expenses Report Error:", error);

        return res.status(500).json({
            success: false,
            message: "حدث خطأ أثناء جلب تقرير المصروفات الإدارية",
            error: error.message,
        });
    }
};
