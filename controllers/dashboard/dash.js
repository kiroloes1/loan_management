
const Customer = require("../../models/Customer");
const Loan = require("../../models/loan");
const Service = require("../../models/service");
const Treasury = require("../../models/treasury");
// =====================================================
// Get Dashboard Statistics
// =====================================================

exports.getDashboardStats = async (req, res , next) => {
    try {
        const [
            customersCount,
            gurantorCount,

            activeLoansCount,
            servicesCount,
            servicesBalance,
            treasuryBalance,
        ] = await Promise.all([

            // Total Customers (Exclude Guarantors)
            Customer.countDocuments({
                type: "Customer",
            }),

              Customer.countDocuments({
                type: "Guarantor",
            }),

            // Active Loans
            Loan.countDocuments({
                status: "active",
            }),

            // Total Services
            Service.countDocuments(),

            // Sum of All Services Current Balances
            Service.aggregate([
                {
                    $group: {
                        _id: null,
                        totalBalance: {
                            $sum: {
                                $toDouble: {
                                    $ifNull: ["$currentBalance", 0],
                                },
                            },
                        },
                    },
                },
            ]),

            Treasury.findOne({
                name: "الخزنة الرئيسية",
            }).select("balance"),

        ]);

        const totalServicesBalance =
            servicesBalance[0]?.totalBalance || 0;

        return res.status(200).json({
            success: true,
            message: "Dashboard statistics retrieved successfully",

data: {
    customers: {
        total: customersCount,
        guarantors: gurantorCount,
    },

    loans: {
        activeLoans: activeLoansCount,
    },

    services: {
        total: servicesCount,
        totalCurrentBalance: totalServicesBalance,
    },
    treasury: {
        balance: treasuryBalance?.balance || 0,
    },
},

        });

    } catch (error) {
         next(error);
    }
};


