
const roundMoney = (value) =>
    Math.round((Number(value) + Number.EPSILON) * 100) / 100;

// إضافة شهر مع مراعاة نهاية الشهر
const addMonths = (date, months) => {
    const result = new Date(date);
    const day = result.getDate();

    result.setDate(1);
    result.setMonth(result.getMonth() + months);

    const lastDay = new Date(
        result.getFullYear(),
        result.getMonth() + 1,
        0
    ).getDate();

    result.setDate(Math.min(day, lastDay));

    return result;
};

// توليد جدول الأقساط
const generateInstallments = (loan) => {
    const duration = Number(loan.duration);
    const totalAmount = roundMoney(loan.totalAmount);
    const monthlyInstallment = roundMoney(loan.monthlyInstallment);

    const installments = [];
    let allocatedTotal = 0;

    for (let i = 1; i <= duration; i++) {
        const amount =
            i === duration
                ? roundMoney(totalAmount - allocatedTotal)
                : monthlyInstallment;

        allocatedTotal = roundMoney(allocatedTotal + amount);

        installments.push({
            installmentNumber: i,
            dueDate: addMonths(loan.startDate, i),
            amount,
        });
    }

    return installments;
};

// توزيع مبلغ السداد على الأقساط من الأقدم للأحدث
const allocatePayment = (installments, previousPayments, paymentAmount) => {
    const paidPerInstallment = {};

    // حساب ما تم دفعه لكل قسط من العمليات السابقة
    previousPayments.forEach((payment) => {
        payment.allocations.forEach((allocation) => {
            const number = allocation.installmentNumber;

            paidPerInstallment[number] = roundMoney(
                (paidPerInstallment[number] || 0) +
                Number(allocation.allocatedAmount)
            );
        });
    });

    let remainingPayment = roundMoney(paymentAmount);
    const allocations = [];

    for (const installment of installments) {
        if (remainingPayment <= 0) break;

        const alreadyPaid =
            paidPerInstallment[installment.installmentNumber] || 0;

        const installmentRemaining = roundMoney(
            installment.amount - alreadyPaid
        );

        if (installmentRemaining <= 0) continue;

        const allocatedAmount = roundMoney(
            Math.min(remainingPayment, installmentRemaining)
        );

        allocations.push({
            installmentNumber: installment.installmentNumber,
            dueDate: installment.dueDate,
            allocatedAmount,
        });

        remainingPayment = roundMoney(
            remainingPayment - allocatedAmount
        );
    }

    return allocations;
};

module.exports = {
    roundMoney,
    generateInstallments,
    allocatePayment,
};
