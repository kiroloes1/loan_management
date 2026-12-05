const mongoose = require("mongoose");
const Loan = require("../../models/loan");

// Get Customers Report
exports.getCustomersReport = async (req, res) => {
    try {
        const {
            serviceId,
            customerId,
            search,
            from,
            to,
            page = 1,
            limit = 20,
        } = req.query;

        // ================= VALIDATION =================

        const currentPage = Math.max(1, Number(page) || 1);
        const perPage = Math.min(100, Math.max(1, Number(limit) || 20));

        if (
            serviceId &&
            !mongoose.Types.ObjectId.isValid(serviceId)
        ) {
            return res.status(400).json({
                success: false,
                message: "معرف الخدمة غير صحيح",
            });
        }

        if (
            customerId &&
            !mongoose.Types.ObjectId.isValid(customerId)
        ) {
            return res.status(400).json({
                success: false,
                message: "معرف العميل غير صحيح",
            });
        }

        if (from && isNaN(new Date(from).getTime())) {
            return res.status(400).json({
                success: false,
                message: "تاريخ البداية غير صحيح",
            });
        }

        if (to && isNaN(new Date(to).getTime())) {
            return res.status(400).json({
                success: false,
                message: "تاريخ النهاية غير صحيح",
            });
        }

        // ================= FILTER =================

        const filter = {
            status: {
                $in: ["active", "completed", "overdue"],
            },
           
        };

        // Service filter is optional
        if (serviceId) {
            filter.service = serviceId;
        }

        if (customerId) {
            filter.customer = customerId;
        }

        if (from || to) {
            filter.startDate = {};

            if (from) {
                filter.startDate.$gte = new Date(from);
            }

            if (to) {
                const endDate = new Date(to);
                endDate.setHours(23, 59, 59, 999);

                filter.startDate.$lte = endDate;
            }
        }

        // ================= FETCH DATA =================

        let loans = await Loan.find(filter)
            .populate({
                path: "customer",
                select: "Name Phone ID",
            })
            .populate({
                path: "service",
                select: "name code",
            })
            .sort({ startDate: -1 })
            .lean();

        // ================= SEARCH =================

        if (search && search.trim()) {
            const searchValue = search.trim().toLowerCase();

            loans = loans.filter((loan) => {
                const customerName =
                    loan.customer?.Name?.toLowerCase() || "";

                const customerPhone =
                    String(loan.customer?.Phone || "");

                const customerCode =
                    String(loan.customer?.ID || "").toLowerCase();

                return (
                    customerName.includes(searchValue) ||
                    customerPhone.includes(searchValue) ||
                    customerCode.includes(searchValue)
                );
            });
        }

        // ================= SUMMARY =================

        const totalRecords = loans.length;

        const totalDisbursedAmount = loans.reduce(
            (sum, loan) => sum + (Number(loan.netAmount) || 0),
            0
        );

        // ================= PAGINATION =================

        const totalPages = Math.ceil(totalRecords / perPage);

        const startIndex = (currentPage - 1) * perPage;

        const paginatedLoans = loans.slice(
            startIndex,
            startIndex + perPage
        );

        // ================= RESPONSE DATA =================

        const data = paginatedLoans.map((loan) => ({
            loanId: loan._id,
            customerId: loan.customer?._id || null,
            customerName: loan.customer?.Name || "",
            customerPhone: loan.customer?.Phone || "",
            customerCode: loan.customer?.ID || "",
            serviceName: loan.service?.name || "",
            disbursedAmount: Number(loan.netAmount) || 0,
            duration: loan.duration || 0,
            disbursementDate: loan.startDate,
        }));

        return res.status(200).json({
            success: true,
            data,
            summary: {
                totalRecords,
                totalDisbursedAmount,
            },
            pagination: {
                currentPage,
                totalPages,
                totalRecords,
                limit: perPage,
            },
        });
    } catch (error) {
        console.error("Get Customers Report Error:", error);

        return res.status(500).json({
            success: false,
            message: "حدث خطأ أثناء تحميل تقرير العملاء",
            error: error.message,
        });
    }
};