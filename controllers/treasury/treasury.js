
const mongoose = require("mongoose");

const Treasury = require("../../models/treasury");
const TreasuryTransaction = require("../../models/TreasuryTransaction");

// =====================================================
// Helpers
// =====================================================

const MANUAL_TYPES = ["deposit", "exports"];

const getUserId = (req) => req.user?._id || req.user?.id || null;

const getSignedAmount = (type, amount) => {
    return type === "deposit" ? amount : -amount;
};

const validateAmount = (amount) => {
    const value = Number(amount);
    return Number.isFinite(value) && value > 0;
};

const getActiveTreasury = async (session) => {
    const treasury = await Treasury.findOne({ isActive: true }).session(session);

    if (!treasury) {
        throw new Error("الخزنة الرئيسية غير موجودة");
    }

    return treasury;
};

// تحديد الحركات التي جاءت بعد حركة معينة
const getFollowingTransactionsQuery = (transaction) => ({
    $or: [
        { createdAt: { $gt: transaction.createdAt } },
        {
            createdAt: transaction.createdAt,
            _id: { $gt: transaction._id },
        },
    ],
});

// =====================================================
// 1. Get Treasury Details
// =====================================================

exports.getTreasury = async (req, res, next) => {
    try {
        const treasury = await Treasury.findOne({ isActive: true }).lean();

        if (!treasury) {
            return res.status(404).json({
                success: false,
                message: "الخزنة الرئيسية غير موجودة",
            });
        }


const summary = await TreasuryTransaction.aggregate([
    {
        $group: {
            _id: null,

            // Incoming details
            totalDeposits: {
                $sum: {
                    $cond: [
                        { $eq: ["$type", "deposit"] },
                        "$amount",
                        0,
                    ],
                },
            },

            totalAdministrativeExpenses: {
                $sum: {
                    $cond: [
                        { $eq: ["$type", "administrative_expense"] },
                        "$amount",
                        0,
                    ],
                },
            },

            // Outgoing details
            totalExports: {
                $sum: {
                    $cond: [
                        { $eq: ["$type", "exports"] },
                        "$amount",
                        0,
                    ],
                },
            },

            totalWithdraws: {
                $sum: {
                    $cond: [
                        { $eq: ["$type", "withdraw"] },
                        "$amount",
                        0,
                    ],
                },
            },

            totalExpenses: {
                $sum: {
                    $cond: [
                        { $eq: ["$type", "expense"] },
                        "$amount",
                        0,
                    ],
                },
            },

            totalLoanDisbursements: {
                $sum: {
                    $cond: [
                        { $eq: ["$type", "loan_disbursement"] },
                        "$amount",
                        0,
                    ],
                },
            },

            // Main totals
            totalIncoming: {
                $sum: {
                    $cond: [
                        {
                            $in: [
                                "$type",
                                ["deposit", "administrative_expense"],
                            ],
                        },
                        "$amount",
                        0,
                    ],
                },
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
                                    "exports",
                                ],
                            ],
                        },
                        "$amount",
                        0,
                    ],
                },
            },

            transactionsCount: { $sum: 1 },
        },
    },
]);


        return res.status(200).json({
            success: true,
            data: {
                treasury,
                summary: summary[0] || {
                    totalDeposits: 0,
                    totalExports: 0,
                    totalIncoming: 0,
                    totalOutgoing: 0,
                    transactionsCount: 0,
                },
            },
        });
    } catch (error) {
        next(error);
    }
};

// =====================================================
// 2. Get All Treasury Transactions
// =====================================================

exports.getAllTransactions = async (req, res, next) => {
    try {
        let {
            page = 1,
            limit = 10,
            type,
            search,
            startDate,
            endDate,
        } = req.query;

        page = Math.max(1, Number(page) || 1);
        limit = Math.min(100, Math.max(1, Number(limit) || 10));

        const filter = {};

        if (type && type !== "all") {
            const allowedTypes = [
                "deposit",
                "withdraw",
                "administrative_expense",
                "loan_disbursement",
                "expense",
                "exports",
            ];

            if (!allowedTypes.includes(type)) {
                return res.status(400).json({
                    success: false,
                    message: "نوع الحركة غير صحيح",
                });
            }

            filter.type = type;
        }

        if (search) {
            filter.description = {
                $regex: search.trim(),
                $options: "i",
            };
        }

        if (startDate || endDate) {
            filter.createdAt = {};

            if (startDate) {
                const start = new Date(startDate);

                if (Number.isNaN(start.getTime())) {
                    return res.status(400).json({
                        success: false,
                        message: "تاريخ البداية غير صحيح",
                    });
                }

                filter.createdAt.$gte = start;
            }

            if (endDate) {
                const end = new Date(endDate);

                if (Number.isNaN(end.getTime())) {
                    return res.status(400).json({
                        success: false,
                        message: "تاريخ النهاية غير صحيح",
                    });
                }

                end.setHours(23, 59, 59, 999);
                filter.createdAt.$lte = end;
            }
        }

        const skip = (page - 1) * limit;

        const [transactions, total] = await Promise.all([
            TreasuryTransaction.find(filter)
                .populate("createdBy", "username name")
                .populate("relatedLoan", "loanNumber amount")
                .sort({ createdAt: -1, _id: -1 })
                .skip(skip)
                .limit(limit)
                .lean(),

            TreasuryTransaction.countDocuments(filter),
        ]);

        const treasuryBalance=await  Treasury.findOne({isActive:true})


        return res.status(200).json({
            success: true,
            data: transactions,
            balance:treasuryBalance?.balance || 0 ,
            pagination: {
                total,
                page,
                limit,
                totalPages: Math.ceil(total / limit),
                hasNextPage: page * limit < total,
                hasPrevPage: page > 1,
            },
        });
    } catch (error) {
        next(error);
    }
};

// =====================================================
// 3. Get Transaction By ID
// =====================================================

exports.getTransactionById = async (req, res, next) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "رقم الحركة غير صحيح",
            });
        }

        const transaction = await TreasuryTransaction.findById(id)
            .populate("createdBy", "username name")
            .populate("relatedLoan", "loanNumber amount")
            .lean();

        if (!transaction) {
            return res.status(404).json({
                success: false,
                message: "الحركة غير موجودة",
            });
        }

        return res.status(200).json({
            success: true,
            data: transaction,
        });
    } catch (error) {
        next(error);
    }
};

// =====================================================
// 4. Deposit Money
// =====================================================

exports.createDeposit = async (req, res, next) => {
    const session = await mongoose.startSession();

    try {
        const { amount, description } = req.body;

        if (!validateAmount(amount)) {
            return res.status(400).json({
                success: false,
                message: "يجب إدخال مبلغ صحيح أكبر من صفر",
            });
        }

        let transaction;

        await session.withTransaction(async () => {
            const treasury = await getActiveTreasury(session);

            const value = Number(amount);
            const balanceBefore = treasury.balance;
            const balanceAfter = balanceBefore + value;

            treasury.balance = balanceAfter;
            await treasury.save({ session });

            const created = await TreasuryTransaction.create(
                [
                    {
                        type: "deposit",
                        amount: value,
                        balanceBefore,
                        balanceAfter,
                        description: description?.trim() || "إيداع أموال بالخزنة",
                        createdBy: getUserId(req),
                    },
                ],
                { session }
            );

            transaction = created[0];
        });

        return res.status(201).json({
            success: true,
            message: "تم إيداع الأموال في الخزنة بنجاح",
            data: transaction,
        });
    } catch (error) {
        next(error);
    } finally {
        await session.endSession();
    }
};

// =====================================================
// 5. Export Money To Diocese
// =====================================================

exports.createWithdraw = async (req, res, next) => {
    const session = await mongoose.startSession();

    try {
        const { amount, description ,type } = req.body;

        if (!validateAmount(amount)) {
            return res.status(400).json({
                success: false,
                message: "يجب إدخال مبلغ صحيح أكبر من صفر",
            });
        }

        let transaction;

        await session.withTransaction(async () => {
            const treasury = await getActiveTreasury(session);

            const value = Number(amount);

            if (treasury.balance < value) {
                throw Object.assign(
                    new Error("رصيد الخزنة غير كافٍ لإتمام عملية التصدير"),
                    { statusCode: 400 }
                );
            }

            const balanceBefore = treasury.balance;
            const balanceAfter = balanceBefore - value;

            treasury.balance = balanceAfter;
            await treasury.save({ session });

            const created = await TreasuryTransaction.create(
                [
                    {
                        type: type || "exports",
                        amount: value,
                        balanceBefore,
                        balanceAfter,
                        description:
                            description?.trim() || type=="exports"? "تصدير أموال للمطرانية" :"سحب امول من الخزنة الرئيسيه ",
                        createdBy: getUserId(req),
                    },
                ],
                { session }
            );

            transaction = created[0];
        });

        return res.status(201).json({
            success: true,
            message: "تم تصدير الأموال بنجاح",
            data: transaction,
        });
    } catch (error) {
        next(error);
    } finally {
        await session.endSession();
    }
};

// =====================================================
// 6. Update Manual Transaction
// =====================================================

exports.updateTransaction = async (req, res, next) => {
    const session = await mongoose.startSession();

    try {
        const { id } = req.params;
        const { amount, type, description } = req.body;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "رقم الحركة غير صحيح",
            });
        }

        if (amount !== undefined && !validateAmount(amount)) {
            return res.status(400).json({
                success: false,
                message: "المبلغ يجب أن يكون أكبر من صفر",
            });
        }

        if (type !== undefined && !MANUAL_TYPES.includes(type)) {
            return res.status(400).json({
                success: false,
                message: "يمكن تعديل حركات الإيداع والتصدير فقط",
            });
        }

        let updatedTransaction;

        await session.withTransaction(async () => {
            const transaction = await TreasuryTransaction.findOne({
                _id: id,
                type: { $in: MANUAL_TYPES },
            }).session(session);

            if (!transaction) {
                throw Object.assign(
                    new Error("الحركة غير موجودة أو لا يمكن تعديلها"),
                    { statusCode: 404 }
                );
            }

            const treasury = await getActiveTreasury(session);

            const oldSignedAmount = getSignedAmount(
                transaction.type,
                transaction.amount
            );

            const newType = type || transaction.type;
            const newAmount =
                amount !== undefined ? Number(amount) : transaction.amount;

            const newSignedAmount = getSignedAmount(newType, newAmount);

            // مقدار التغيير في الرصيد
            const delta = newSignedAmount - oldSignedAmount;

            if (treasury.balance + delta < 0) {
                throw Object.assign(
                    new Error("رصيد الخزنة غير كافٍ لإتمام التعديل"),
                    { statusCode: 400 }
                );
            }

            // تحديث الحركة نفسها
            transaction.type = newType;
            transaction.amount = newAmount;

            if (description !== undefined) {
                transaction.description = description.trim();
            }

            transaction.balanceAfter =
                transaction.balanceBefore + newSignedAmount;

            await transaction.save({ session });

            // تحديث الحركات التي حدثت بعدها
            await TreasuryTransaction.updateMany(
                getFollowingTransactionsQuery(transaction),
                {
                    $inc: {
                        balanceBefore: delta,
                        balanceAfter: delta,
                    },
                },
                { session }
            );

            // تحديث رصيد الخزنة
            treasury.balance += delta;
            await treasury.save({ session });

            updatedTransaction = transaction;
        });

        return res.status(200).json({
            success: true,
            message: "تم تعديل الحركة بنجاح",
            data: updatedTransaction,
        });
    } catch (error) {
        next(error);
    } finally {
        await session.endSession();
    }
};

// =====================================================
// 7. Delete Manual Transaction
// DELETE /v1/treasury/transactions/:id
// =====================================================

exports.deleteTransaction = async (req, res, next) => {
    const session = await mongoose.startSession();

    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "رقم الحركة غير صحيح",
            });
        }

        await session.withTransaction(async () => {
            const transaction = await TreasuryTransaction.findOne({
                _id: id,
                type: { $in: MANUAL_TYPES },
            }).session(session);

            if (!transaction) {
                throw Object.assign(
                    new Error("الحركة غير موجودة أو لا يمكن حذفها"),
                    { statusCode: 404 }
                );
            }

            const treasury = await getActiveTreasury(session);

            // عكس تأثير الحركة على الرصيد
            const delta = -getSignedAmount(
                transaction.type,
                transaction.amount
            );

            if (treasury.balance + delta < 0) {
                throw Object.assign(
                    new Error("لا يمكن حذف الحركة لأن ذلك سيؤدي إلى رصيد سالب"),
                    { statusCode: 400 }
                );
            }

            // إعادة ضبط أرصدة الحركات التي جاءت بعدها
            await TreasuryTransaction.updateMany(
                getFollowingTransactionsQuery(transaction),
                {
                    $inc: {
                        balanceBefore: delta,
                        balanceAfter: delta,
                    },
                },
                { session }
            );

            treasury.balance += delta;
            await treasury.save({ session });

            await transaction.deleteOne({ session });
        });

        return res.status(200).json({
            success: true,
            message: "تم حذف الحركة وتحديث رصيد الخزنة بنجاح",
        });
    } catch (error) {
        next(error);
    } finally {
        await session.endSession();
    }
};
