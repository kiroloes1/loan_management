
const mongoose = require("mongoose");

const Treasury = require("../../models/treasury");
const TreasuryTransaction = require("../../models/TreasuryTransaction");

// ======================================================
// Helper: Validate expense amount
// ======================================================

const validateAmount = (amount) => {
    const value = Number(amount);

    if (!Number.isFinite(value) || value <= 0) {
        throw new Error("المبلغ يجب أن يكون رقمًا أكبر من صفر");
    }

    return value;
};

// ======================================================
// CREATE EXPENSE
// ======================================================

exports.createExpense = async (req, res , next) => {
    const session = await mongoose.startSession();

    try {
        const amount = validateAmount(req.body.amount);
        const description = String(req.body.notes || "").trim();

        let createdExpense;

        await session.withTransaction(async () => {
            // Get the main active treasury
            const treasury = await Treasury.findOne({
                isActive: true,
            }).session(session);

            if (!treasury) {
                throw new Error("الخزنة الرئيسية غير متاحة");
            }

            if (treasury.balance < amount) {
                throw new Error("رصيد الخزنة غير كافٍ لإتمام المصروف");
            }

            const balanceBefore = treasury.balance;
            const balanceAfter = balanceBefore - amount;

            // Update treasury balance
            treasury.balance = balanceAfter;
            await treasury.save({ session });

            // Create treasury transaction
            const [expense] = await TreasuryTransaction.create(
                [
                    {
                        type: "expense",
                        amount,
                        balanceBefore,
                        balanceAfter,
                        description,
                        createdBy: req.user?._id || req.user?.id,
                    },
                ],
                { session }
            );

            createdExpense = expense;
        });

        return res.status(201).json({
            success: true,
            message: "تم تسجيل المصروف وخصمه من الخزنة بنجاح",
            data: createdExpense,
        });

    } catch (error) {
        return res.status(400).json({
            success: false,
            message: error.message || "حدث خطأ أثناء تسجيل المصروف",
        });
    } finally {
        await session.endSession();
    }
};

// ======================================================
// UPDATE EXPENSE
// ======================================================

exports.updateExpense = async (req, res ,next) => {
    const session = await mongoose.startSession();

    try {
        const amount = validateAmount(req.body.amount);
        const description = String(req.body.notes || "").trim();

        let updatedExpense;

        await session.withTransaction(async () => {
            const expense = await TreasuryTransaction.findOne({
                _id: req.params.id,
                type: "expense",
            }).session(session);

            if (!expense) {
                throw new Error("المصروف غير موجود");
            }

            const treasury = await Treasury.findOne({
                isActive: true,
            }).session(session);

            if (!treasury) {
                throw new Error("الخزنة الرئيسية غير متاحة");
            }

            // Restore the old expense amount, then deduct the new amount
            const balanceBefore = treasury.balance + expense.amount;
            const balanceAfter = balanceBefore - amount;

            if (balanceAfter < 0) {
                throw new Error("رصيد الخزنة غير كافٍ لتعديل المصروف");
            }

            // Update treasury balance
            treasury.balance = balanceAfter;
            await treasury.save({ session });

            // Update the existing expense transaction
            expense.amount = amount;
            expense.description = description;
            expense.balanceBefore = balanceBefore;
            expense.balanceAfter = balanceAfter;

            updatedExpense = await expense.save({ session });
        });

        return res.status(200).json({
            success: true,
            message: "تم تعديل المصروف وتحديث رصيد الخزنة بنجاح",
            data: updatedExpense,
        });

    } catch (error) {
       next(error);
    } finally {
        await session.endSession();
    }
};

// ======================================================
// DELETE EXPENSE
// ======================================================

exports.deleteExpense = async (req, res , next) => {
    const session = await mongoose.startSession();

    try {
        let deletedExpense;

        await session.withTransaction(async () => {
            const expense = await TreasuryTransaction.findOne({
                _id: req.params.id,
                type: "expense",
            }).session(session);

            if (!expense) {
                throw new Error("المصروف غير موجود");
            }

            const treasury = await Treasury.findOne({
                isActive: true,
            }).session(session);

            if (!treasury) {
                throw new Error("الخزنة الرئيسية غير متاحة");
            }

            const balanceBefore = treasury.balance;
            const balanceAfter = balanceBefore + expense.amount;

            // Return the expense amount to treasury
            treasury.balance = balanceAfter;
            await treasury.save({ session });

            deletedExpense = expense;

            await TreasuryTransaction.deleteOne(
                { _id: expense._id },
                { session }
            );
        });

        return res.status(200).json({
            success: true,
            message: "تم حذف المصروف وإرجاع المبلغ إلى الخزنة بنجاح",
            data: deletedExpense,
        });

    } catch (error) {
        next(error);
      
    } finally {
        await session.endSession();
    }
};

// ======================================================
// GET ALL EXPENSES WITH PAGINATION
// ======================================================


exports.getAllExpenses = async (req, res, next) => {
    try {
        const page = Math.max(1, parseInt(req.query.page, 10) || 1);
        const limit = Math.min(
            100,
            Math.max(1, parseInt(req.query.limit, 10) || 10)
        );

        const skip = (page - 1) * limit;

        const filter = {
            type: "expense",
        };

        const [expenses, total, treasury, expensesSummary] =
            await Promise.all([
                TreasuryTransaction.find(filter)
                    .populate("createdBy", "username name")
                    .sort({ createdAt: -1 })
                    .skip(skip)
                    .limit(limit)
                    .lean(),

                TreasuryTransaction.countDocuments(filter),

                Treasury.findOne({ isActive: true })
                    .select("name balance"),

                TreasuryTransaction.aggregate([
                    { $match: filter },
                    {
                        $group: {
                            _id: null,
                            totalExpenses: { $sum: "$amount" },
                        },
                    },
                ]),
            ]);

        const totalExpenses =
            expensesSummary[0]?.totalExpenses || 0;

        return res.status(200).json({
            success: true,
            data: expenses,
            treasury,
            totalExpenses,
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


// ======================================================
// GET EXPENSE BY ID
// ======================================================

exports.getExpenseById = async (req, res) => {
    try {
        const expense = await TreasuryTransaction.findOne({
            _id: req.params.id,
            type: "expense",
        }).populate("createdBy", "username name");

        if (!expense) {
            return res.status(404).json({
                success: false,
                message: "المصروف غير موجود",
            });
        }

        return res.status(200).json({
            success: true,
            data: expense,
        });

    } catch (error) {
            next(error);
    }
};
