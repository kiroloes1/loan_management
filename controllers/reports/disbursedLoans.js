
const mongoose = require("mongoose");
const Loan = require("../../models/loan");

// Get Completed Loans Report
exports.getCompletedLoans = async (req, res) => {
    try {
        const {
            serviceId,
            from,
            to,
            page = 1,
            limit = 20,
            status,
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

        // ================= DATE FILTER =================
        // تاريخ الإغلاق يعتمد على updatedAt

        const dateFilter = {};

        if (from || to) {
            dateFilter.updatedAt = {};

            if (from) {
                const fromDate = new Date(`${from}T00:00:00.000`);

                if (isNaN(fromDate.getTime())) {
                    return res.status(400).json({
                        success: false,
                        message: "تاريخ البداية غير صحيح",
                    });
                }

                dateFilter.updatedAt.$gte = fromDate;
            }

            if (to) {
                const toDate = new Date(`${to}T23:59:59.999`);

                if (isNaN(toDate.getTime())) {
                    return res.status(400).json({
                        success: false,
                        message: "تاريخ النهاية غير صحيح",
                    });
                }

                dateFilter.updatedAt.$lte = toDate;
            }

            if (
                dateFilter.updatedAt.$gte &&
                dateFilter.updatedAt.$lte &&
                dateFilter.updatedAt.$gte > dateFilter.updatedAt.$lte
            ) {
                return res.status(400).json({
                    success: false,
                    message: "تاريخ البداية يجب أن يكون قبل تاريخ النهاية",
                });
            }
        }

        // ================= FILTER =================

        const filter = {
            ...dateFilter,
           
        };

        if (status) {
            filter.status = status;
        }
        if (serviceId) {
            filter.service = new mongoose.Types.ObjectId(serviceId);
        }

        // ================= FETCH DATA =================

        const [loans, totalRecords, summaryResult] = await Promise.all([
            Loan.find(filter)
                .populate({
                    path: "customer",
                    select: "Name Phone",
                }).populate("service" , "name")
                .sort({ updatedAt: -1, createdAt: -1 })
                .skip((currentPage - 1) * pageLimit)
                .limit(pageLimit)
                .lean(),

            Loan.countDocuments(filter),

            Loan.aggregate([
                {
                    $match: filter,
                },
                {
                    $group: {
                        _id: null,
                        totalCompletedAmount: {
                            $sum: {
                                $ifNull: ["$totalAmount", 0],
                            },
                        },
                    },
                },
            ]),
        ]);

        // ================= FORMAT DATA =================

        const data = loans.map((loan) => ({
            loanId: loan._id,

            customerName: loan.customer?.Name || "غير محدد",
            customerPhone: loan.customer?.Phone || "",

            amount: Number(loan.totalAmount) || 0,

            duration: Number(loan.duration) || 0,
            service: (loan.service?.name)  ||(loan.service) ,


            closingDate: loan.updatedAt,
            status: loan.status == "completed" ? "مكتمل" : "جاري",
        }));

        // ================= SUMMARY =================

        const totalCompletedAmount =
            summaryResult[0]?.totalCompletedAmount || 0;

        // ================= PAGINATION =================

        const totalPages = Math.ceil(totalRecords / pageLimit);

        // ================= RESPONSE =================

        return res.status(200).json({
            success: true,

            data,

            summary: {
                totalRecords,
                totalCompletedAmount,
            },

            pagination: {
                currentPage,
                limit: pageLimit,
                totalRecords,
                totalPages,
            },
        });
    } catch (error) {
        console.error("Get Completed Loans Report Error:", error);

        return res.status(500).json({
            success: false,
            message: "حدث خطأ أثناء تحميل تقرير القروض المنتهية",
            error: error.message,
        });
    }
};
