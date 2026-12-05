
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const User = require("./models/users");
const {
    Role,
    PERMISSIONS
} = require("./models/Role");

require("dotenv").config();

const createSuperAdmin = async () => {
    try {
        await mongoose.connect(process.env.DATABASE);

        // 1. Create or update Super Admin Role
        const superAdminRole = await Role.findOneAndUpdate(
            { Name: "superadmin" },
            {
                $set: {
                    Permissions: PERMISSIONS,
                    Description: "Full system access"
                }
            },
            {
                new: true,
                upsert: true,
                runValidators: true,
                setDefaultsOnInsert: true
            }
        );




        // 3. Hash password
        const hashedPassword = await bcrypt.hash(
            "12345678",
            12
        );

        // 4. Create Super Admin User
        await User.create({
            username: "ادمن النظام",
            email: "kiroloesreda@gmail.com",
            password: hashedPassword,
            RoleID: superAdminRole._id,
            isVerified: true,
            isActive: true
        });

        console.log("Super Admin created successfully!");

    } catch (error) {
        console.error("Seed Error:", error);
    } finally {
        await mongoose.disconnect();
    }
};



require("dotenv").config();

const Customer = require("./models/Customer");

const createTestCustomers = async () => {
    try {
        await mongoose.connect(process.env.DATABASE);

        const firstNames = [
            "أحمد", "محمد", "محمود", "مصطفى", "إبراهيم",
            "عمر", "يوسف", "علي", "حسن", "حسين",
            "خالد", "طارق", "عمرو", "كريم", "ياسر",
            "إسلام", "أشرف", "سعيد", "وليد", "رامي"
        ];

        const lastNames = [
            "محمد", "أحمد", "محمود", "حسن", "علي",
            "إبراهيم", "عبدالله", "مصطفى", "سعيد", "خالد",
            "عبدالرحمن", "حسين", "سمير", "فؤاد", "عادل",
            "فارس", "منصور", "جمال", "عمر", "رجب"
        ];

        const customers = [];

        // Create 20 Customers
        for (let i = 1; i <= 20; i++) {
            customers.push({
                Name: `${firstNames[i - 1]} ${lastNames[i - 1]}`,
                ID: `CUS-${String(i).padStart(4, "0")}`,
                type: "Customer",
                NationalID: String(29001010000000 + i),
                Phone: `01000000${String(i).padStart(3, "0")}`,
                Country: "مصر",
                Activity: "نشاط تجريبي",
                isActive: true
            });
        }

        // Create 20 Guarantors
        for (let i = 1; i <= 20; i++) {
            customers.push({
                Name: `${firstNames[(i + 5) % 20]} ${lastNames[(i + 8) % 20]}`,
                ID: `GUA-${String(i).padStart(4, "0")}`,
                type: "Guarantor",
                NationalID: String(29002010000000 + i),
                Phone: `01100000${String(i).padStart(3, "0")}`,
                Country: "مصر",
                Activity: "نشاط تجريبي",
                isActive: true
            });
        }

        // Insert or update without creating duplicates on repeated runs
        for (const customer of customers) {
            await Customer.findOneAndUpdate(
                { NationalID: customer.NationalID },
                { $set: customer },
                {
                    upsert: true,
                    new: true,
                    runValidators: true,
                    setDefaultsOnInsert: true
                }
            );
        }

        console.log("================================");
        console.log("Test data created successfully!");
        console.log("Customers: 20");
        console.log("Guarantors: 20");
        console.log("Total: 40");
        console.log("================================");

    } catch (error) {
        console.error("Seed Error:", error);
    } finally {
        await mongoose.disconnect();
    }
};



require("dotenv").config();

const Service = require("./models/service");

const servicesData = [
    {
        name: "خدمة القروض الشخصية",
        description: "خدمة تمويل القروض الشخصية",
        openingBalance: 500000,
    },
    {
        name: "خدمة تمويل المشروعات",
        description: "تمويل المشروعات الصغيرة والمتوسطة",
        openingBalance: 750000,
    },
    {
        name: "خدمة التمويل التجاري",
        description: "تمويل الأنشطة التجارية",
        openingBalance: 350000,
    },
    {
        name: "خدمة التمويل العقاري",
        description: "تمويل شراء الوحدات العقارية",
        openingBalance: 1000000,
    },
    {
        name: "خدمة التمويل الزراعي",
        description: "تمويل الأنشطة والمشروعات الزراعية",
        openingBalance: 250000,
    },
    {
        name: "خدمة تمويل السيارات",
        description: "تمويل شراء السيارات",
        openingBalance: 600000,
    },
    {
        name: "خدمة التمويل الطبي",
        description: "تمويل الخدمات والمستلزمات الطبية",
        openingBalance: 150000,
    },
    {
        name: "خدمة تمويل التعليم",
        description: "تمويل المصروفات والخدمات التعليمية",
        openingBalance: 200000,
    },
    {
        name: "خدمة التمويل السريع",
        description: "خدمة القروض قصيرة الأجل",
        openingBalance: 100000,
    },
    {
        name: "خدمة التمويل العائلي",
        description: "خدمة التمويل للأفراد والعائلات",
        openingBalance: 300000,
    },
];

const seedServices = async () => {
    try {
        await mongoose.connect(process.env.DATABASE);

        for (const service of servicesData) {
            await Service.findOneAndUpdate(
                { name: service.name },
                {
                    $set: {
                        ...service,
                        currentBalance: service.openingBalance,
                        isActive: true,
                    },
                },
                {
                    upsert: true,
                    new: true,
                    runValidators: true,
                    setDefaultsOnInsert: true,
                }
            );
        }

        console.log("================================");
        console.log("Services created successfully!");
        console.log(`Total Services: ${servicesData.length}`);
        console.log("================================");

    } catch (error) {
        console.error("Seed Error:", error);
    } finally {
        await mongoose.disconnect();
    }
};



require("dotenv").config();

const Treasury = require("./models/treasury");
const TreasuryTransaction = require("./models/TreasuryTransaction");

const DEPOSIT_AMOUNT = 200000;

const expenses = [
    { description: "إيجار المقر", amount: 10000 },
    { description: "مصروفات الكهرباء", amount: 3000 },
    { description: "مصروفات المياه", amount: 1000 },
    { description: "إنترنت واتصالات", amount: 2000 },
    { description: "مرتبات", amount: 20000 },
    { description: "صيانة أجهزة", amount: 4000 },
    { description: "أدوات مكتبية", amount: 2000 },
    { description: "انتقالات", amount: 5000 },
    { description: "ضيافة", amount: 1500 },
    { description: "نظافة", amount: 1500 },
    { description: "تسويق وإعلانات", amount: 8000 },
    { description: "صيانة المقر", amount: 5000 },
    { description: "مصاريف بنكية", amount: 1000 },
    { description: "مستلزمات تشغيل", amount: 6000 },
    { description: "وقود", amount: 4000 },
    { description: "استضافة وبرمجيات", amount: 3000 },
    { description: "مصاريف إدارية", amount: 5000 },
    { description: "مشتريات", amount: 7000 },
    { description: "شحن ونقل", amount: 4000 },
    { description: "مصروفات متنوعة", amount: 7000 },
];

const seedTreasury = async () => {
   

    try {
        await mongoose.connect(process.env.DATABASE);
 const session = await mongoose.startSession();
        const totalExpenses = expenses.reduce(
            (total, expense) => total + expense.amount,
            0
        );

        if (expenses.length !== 20 || totalExpenses !== 100000) {
            throw new Error("بيانات المصروفات غير صحيحة");
        }

        await session.withTransaction(async () => {
            // Get or create main treasury
            let treasury = await Treasury.findOne({
                isActive: true,
            }).session(session);

            if (!treasury) {
                [treasury] = await Treasury.create(
                    [{
                        name: "الخزنة الرئيسية",
                        balance: 0,
                        isActive: true,
                    }],
                    { session }
                );
            }

            let currentBalance = treasury.balance;

            // 1. Deposit 200,000 EGP
            const balanceBeforeDeposit = currentBalance;
            currentBalance += DEPOSIT_AMOUNT;

            await TreasuryTransaction.create(
                [{
                    type: "deposit",
                    amount: DEPOSIT_AMOUNT,
                    balanceBefore: balanceBeforeDeposit,
                    balanceAfter: currentBalance,
                    description: "إيداع تجريبي في الخزنة",
                }],
                { session }
            );

            // 2. Deduct 20 expenses
            const expenseTransactions = [];

            for (const expense of expenses) {
                const balanceBefore = currentBalance;
                currentBalance -= expense.amount;

                expenseTransactions.push({
                    type: "expense",
                    amount: expense.amount,
                    balanceBefore,
                    balanceAfter: currentBalance,
                    description: expense.description,
                });
            }

            await TreasuryTransaction.insertMany(
                expenseTransactions,
                { session }
            );

            // 3. Update treasury balance
            treasury.balance = currentBalance;
            await treasury.save({ session });

            console.log("================================");
            console.log("Treasury Seed Completed!");
            console.log("Deposit: 200,000 EGP");
            console.log("Expenses Count: 20");
            console.log("Expenses Total: 100,000 EGP");
            console.log("Final Balance:", currentBalance);
            console.log("================================");
        });

    } catch (error) {
        console.error("Treasury Seed Error:", error);
    } finally {
        await session.endSession();
        await mongoose.disconnect();
    }
};




require("dotenv").config();


// ================= ROLE DEFINITIONS =================

const rolesData = [

    // 1. Super Admin
    {
        Name: "مدير النظام",
        Description: "مدير النظام - يمتلك جميع صلاحيات النظام",
        Permissions: PERMISSIONS,
    },

    // 2. Customer & Loan Officer
    {
          Name: "مسؤول العملاء والقروض",
        Description: "مسؤول تسجيل العملاء وإنشاء القروض",
        Permissions: [
            "customer:create",
            "customer:read",
            "customer:update",

            "loan:create",
            "loan:read",

            "service:read",
        ],
    },

    // 3. Loan Manager
    {
        Name: "مدير القروض",
        Description: "مدير القروض - مراجعة واعتماد وصرف القروض",
        Permissions: [
            "customer:read",

            "loan:create",
            "loan:read",
            "loan:update",
            "loan:approve",
            "loan:disburse",
            "loan:delete",

            "service:read",
        ],
    },

    // 4. Repayment Officer
    {
       Name: "مسؤول التحصيل والسداد",
        Description: "مسؤول تسجيل ومتابعة عمليات السداد والأقساط",
        Permissions: [
            "customer:read",

            "loan:read",

            "repayment:create",
            "repayment:read",
            "repayment:update",

            "service:read",
        ],
    },

    // 5. Accountant
    {
       Name: "المحاسب",
        Description: "محاسب مسؤول عن متابعة العمليات والحسابات المالية",
        Permissions: [
            "customer:read",
            "loan:read",

            "repayment:create",
            "repayment:read",
            "repayment:update",

            "treasury:read",

            "expense:read",

            "remittance:read",

            "report:read",
            "report:export",

            "service:read",
        ],
    },

    // 6. Treasury Manager
    {
       Name: "مدير الخزنة",
        Description: "مسؤول إدارة الخزنة ومتابعة حركاتها",
        Permissions: [
            "treasury:read",
            "treasury:manage",

            "expense:read",

            "report:read",
        ],
    },

    // 7. Expense Manager
    {
        Name: "مسؤول المصروفات",
        Description: "مسؤول تسجيل وإدارة ومراجعة المصروفات",
        Permissions: [
            "expense:create",
            "expense:read",
            "expense:update",
            "expense:delete",

            "treasury:read",

            "report:read",
            "report:export",
        ],
    },

    // 8. Remittance Officer
    {
        Name: "مسؤول الحوالات",
        Description: "مسؤول تسجيل ومتابعة الحوالات المالية",
        Permissions: [
            "remittance:create",
            "remittance:read",

            "customer:read",

            "report:read",
        ],
    },

    // 9. Service Manager
    {
        Name: "مدير الخدمات",
        Description: "مسؤول إدارة الخدمات وتفعيلها وإيقافها",
        Permissions: [
            "service:create",
            "service:read",
            "service:update",
            "service:activate",
            "service:deactivate",

            "report:read",
        ],
    },

    // 10. Report Viewer
    {
          Name: "مشاهد التقارير",
        Description: "مستخدم لديه صلاحية عرض التقارير فقط",
        Permissions: [
            "report:read",
        ],
    },

    // 11. Report Manager
    {
         Name: "مدير التقارير",
        Description: "مسؤول عرض وتصدير التقارير",
        Permissions: [
            "report:read",
            "report:export",
        ],
    },

    // 12. User Manager
    {
         Name: "مدير المستخدمين",
        Description: "مسؤول إدارة حسابات المستخدمين",
        Permissions: [
            "user:create",
            "user:read",
            "user:update",
            "user:deactivate",
            "user:activate",
            "user:delete",
        ],
    },

    // 13. Role Manager
    {
        Name: "مدير الصلاحيات",
        Description: "مسؤول إدارة الأدوار والصلاحيات",
        Permissions: [
            "role:create",
            "role:read",
            "role:update",
            "role:delete",
        ],
    },

    // 14. Auditor
    {
        Name: "مراجع النظام",
        Description: "مراجع النظام - الاطلاع على سجلات التدقيق والتقارير",
        Permissions: [
            "audit:read",
            "report:read",

            "customer:read",
            "loan:read",
            "repayment:read",

            "treasury:read",
            "expense:read",
            "remittance:read",
            "service:read",
        ],
    },

    // 15. Customer Service
    {
        Name: "خدمة العملاء",
        Description: "موظف خدمة العملاء ومتابعة بيانات العملاء والقروض",
        Permissions: [
            "customer:create",
            "customer:read",
            "customer:update",

            "loan:read",

            "repayment:read",

            "service:read",
        ],
    },
];

// ================= VALIDATE PERMISSIONS =================

const validateRoles = () => {
    const availablePermissions = new Set(PERMISSIONS);

    for (const role of rolesData) {
        const invalidPermissions = role.Permissions.filter(
            permission => !availablePermissions.has(permission)
        );

        if (invalidPermissions.length > 0) {
            throw new Error(
                `Invalid permissions in ${role.Name}: ${invalidPermissions.join(", ")}`
            );
        }
    }
};

// ================= SEED ROLES =================

const seedRoles = async () => {
    try {
        await mongoose.connect(process.env.DATABASE);

        validateRoles();

        for (const roleData of rolesData) {
            await Role.findOneAndUpdate(
                { Name: roleData.Name },
                {
                    $set: {
                        Name: roleData.Name,
                        Description: roleData.Description,
                        Permissions: [...new Set(roleData.Permissions)],
                    },
                },
                {
                    upsert: true,
                    new: true,
                    runValidators: true,
                    setDefaultsOnInsert: true,
                }
            );

            console.log(`Role created/updated: ${roleData.Name}`);
        }

        console.log("================================");
        console.log("Roles Seed Completed Successfully!");
        console.log(`Total Roles: ${rolesData.length}`);
        console.log("================================");

    } catch (error) {
        console.error("Roles Seed Error:", error);
        process.exitCode = 1;

    } finally {
        await mongoose.disconnect();
    }
};

seedRoles();
