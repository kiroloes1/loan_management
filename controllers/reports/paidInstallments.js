
const mongoose = require("mongoose");
const LoanPayment = require("../../models/Payment");

// Get Paid Installments Report
exports.getPaidInstallments = async (req, res) => {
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

        const matchPayment = {};

        if (Object.keys(dateFilter).length > 0) {
            matchPayment.paymentDate = dateFilter;
        }

        const pipeline = [
            // Filter by payment date
            {
                $match: matchPayment,
            },

            // Get loan information
            {
                $lookup: {
                    from: "loans",
                    localField: "loan",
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
            // Each allocation becomes an independent row
            {
                $unwind: "$allocations",
            },

            // Ignore invalid or zero allocations
            {
                $match: {
                    "allocations.allocatedAmount": { $gt: 0 },
                },
            },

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

            // Sort latest payments first
            {
                $sort: {
                    paymentDate: -1,
                    "allocations.installmentNumber": -1,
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

                                paymentId: "$_id",

                                customerName: "$customerData.Name",
                                customerPhone: "$customerData.Phone",
                                customerCode: "$customerData.ID",

                                loanNumber: "$loanData.loanNumber",

                                serviceName: "$serviceData.name",

                                installmentNumber:
                                    "$allocations.installmentNumber",

                                paidAmount:
                                    "$allocations.allocatedAmount",
                                        // قيمة القسط الشهري المحددة في القرض
    monthlyInstallment: "$loanData.monthlyInstallment",

                                paymentDate: 1,

                                paymentMethod: 1,
                                note: 1,
                            },
                        },
                    ],

                    summary: [
                        {
                            $group: {
                                _id: null,
                                totalAmount: {
                                    $sum: "$allocations.allocatedAmount",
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

        const result = await LoanPayment.aggregate(pipeline);

        const reportData = result[0]?.data || [];
        const summary = result[0]?.summary[0] || {
            totalAmount: 0,
            totalRecords: 0,
        };

        return res.status(200).json({
            success: true,
            message: "تم جلب تقرير الأقساط المسددة بنجاح",

            data: reportData,

            summary: {
                totalPaidAmount: summary.totalAmount,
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
        console.error("Get Paid Installments Report Error:", error);

        return res.status(500).json({
            success: false,
            message: "حدث خطأ أثناء جلب تقرير الأقساط المسددة",
            error: error.message,
        });
    }
};
