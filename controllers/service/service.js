
const mongoose = require("mongoose");
const Service = require("../../models/service");

// ========================================
// Create Service
// ========================================

exports.createService = async (req, res , next ) => {
    try {
        const {
            name,
            description,
            openingBalance = 0,
        } = req.body;

        // 1. Validate required fields
        if (!name ) {
            return res.status(400).json({
                success: false,
                message: "  كود الخدمة مطلوبان",
            });
        }

        // 2. Validate opening balance
        let balance;

        try {
            balance = 
                String(openingBalance)
           
        } catch {
            return res.status(400).json({
                success: false,
                message: "الرصيد الافتتاحي غير صحيح",
            });
        }

        if (Number(balance.toString()) < 0) {
            return res.status(400).json({
                success: false,
                message: "الرصيد الافتتاحي لا يمكن أن يكون سالبًا",
            });
        }

        // 3. Normalize data
        const normalizedName = name.trim();





        // 5. Check duplicate name
        const existingName = await Service.findOne({
            name: normalizedName,
        });

        if (existingName) {
            return res.status(409).json({
                success: false,
                message: "اسم الخدمة موجود بالفعل",
            });
        }

        // 6. Create service
        const service = await Service.create({
            name: normalizedName,
            description,
            openingBalance: balance,
            currentBalance: balance,
        });

        return res.status(201).json({
            success: true,
            message: "تم إنشاء الخدمة بنجاح",
            data: service,
        });

    } catch (error) {
        next(error)
    }
};


// Add money to service balance
exports.addMoneyToServiceBalance = async (req, res , next ) => {
    try {
        const { id } = req.params;
        const { amount, note , date } = req.body;

        // Validate amount
        if (
            amount === undefined ||
            amount === null ||
            amount === "" ||
            !Number.isFinite(Number(amount)) ||
            Number(amount) <= 0
        ) {
            return res.status(400).json({
                success: false,
                message: "المبلغ غير صحيح"
            });
        }

        const amountValue = Number(amount);

        // Validate ObjectId
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "معرف الخدمة غير صحيح"
            });
        }

        // Find service
        const service = await Service.findById(id);

        if (!service) {
            return res.status(404).json({
                success: false,
                message: "الخدمة غير موجودة"
            });
        }

        // Calculate new balance
        const currentBalance = Number(service.currentBalance.toString());
        const newBalance = currentBalance + amountValue;

        // Update current balance
        service.currentBalance =
            newBalance.toFixed(2)
        

        // Add extra money entry
        const extraMoneyEntry = {
                type: "deposit",
                balance: amountValue.toFixed(2),
                note: note?.trim() || "",
                date: date ? new Date(date) : new Date()
        }

        service.extraMoney.push(
             extraMoneyEntry
        )
        // Save
        await service.save();

        return res.status(200).json({
            success: true,
            message: "تم إضافة المبلغ بنجاح",
            data: service
        });

    } catch (error) {
        next(error)
    }
};

// Withdraw money from service balance
exports.withdrawMoneyFromServiceBalance = async (req, res, next) => {
    try {
        const { id } = req.params;
        const { amount, note, date } = req.body;

        // Validate amount
        if (
            amount === undefined ||
            amount === null ||
            amount === "" ||
            !Number.isFinite(Number(amount)) ||
            Number(amount) <= 0
        ) {
            return res.status(400).json({
                success: false,
                message: "المبلغ غير صحيح"
            });
        }

        const amountValue = Number(amount);

        // Validate ObjectId
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "معرف الخدمة غير صحيح"
            });
        }

        // Find service
        const service = await Service.findById(id);

        if (!service) {
            return res.status(404).json({
                success: false,
                message: "الخدمة غير موجودة"
            });
        }

        // Check current balance
        const currentBalance = Number(service.currentBalance);

        if (amountValue > currentBalance) {
            return res.status(400).json({
                success: false,
                message: "الرصيد الحالي لا يكفي لإتمام عملية السحب",
                data: {
                    currentBalance,
                    requestedAmount: amountValue
                }
            });
        }

        // Calculate new balance
        const newBalance = currentBalance - amountValue;

        // Update current balance
        service.currentBalance = newBalance.toFixed(2);

        // Add withdrawal entry
        const withdrawEntry = {
            type: "withdraw",
            balance: amountValue.toFixed(2),
            note: note?.trim() || "",
            date: date ? new Date(date) : new Date()
        };

        service.extraMoney.push(withdrawEntry);

        // Save
        await service.save();

        return res.status(200).json({
            success: true,
            message: "تم سحب المبلغ بنجاح",
            data: service
        });

    } catch (error) {
        next(error);
    }
};

// ========================================
// Update Service
// ========================================

exports.updateService = async (req, res , next ) => {
    try {
        const { id } = req.params;
        const { name, description } = req.body;

        // 1. Validate ID
        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "معرف الخدمة غير صحيح",
            });
        }

        // 2. Check service existence
        const service = await Service.findById(id);

        if (!service) {
            return res.status(404).json({
                success: false,
                message: "الخدمة غير موجودة",
            });
        }

        // 3. Prepare allowed update fields
        const updateData = {};

        if (name !== undefined) {
            if (typeof name !== "string" || name.trim().length < 2) {
                return res.status(400).json({
                    success: false,
                    message: "اسم الخدمة غير صحيح",
                });
            }

            updateData.name = name.trim();
        }


        if (description !== undefined) {
            if (typeof description !== "string") {
                return res.status(400).json({
                    success: false,
                    message: "وصف الخدمة غير صحيح",
                });
            }

            updateData.description = description.trim();
        }

        if (Object.keys(updateData).length === 0) {
            return res.status(400).json({
                success: false,
                message: "لم يتم إرسال بيانات للتعديل",
            });
        }

        // 4. Check duplicate name
        if (updateData.name !== undefined) {
            const existingName = await Service.findOne({
                name: updateData.name,
                _id: { $ne: id },
            });

            if (existingName) {
                return res.status(409).json({
                    success: false,
                    message: "اسم الخدمة مستخدم بالفعل",
                });
            }
        }



        // 6. Update service
        const updatedService = await Service.findByIdAndUpdate(
            id,
            { $set: updateData },
            {
                new: true,
                runValidators: true,
            }
        );

        return res.status(200).json({
            success: true,
            message: "تم تعديل بيانات الخدمة بنجاح",
            data: updatedService,
        });

    } catch (error) {
            next(error)
    }
};


// ========================================
// Deactivate Service
// ========================================

exports.deactivateService = async (req, res , next ) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "معرف الخدمة غير صحيح",
            });
        }

        const service = await Service.findById(id);

        if (!service) {
            return res.status(404).json({
                success: false,
                message: "الخدمة غير موجودة",
            });
        }

        if (!service.isActive) {
            return res.status(400).json({
                success: false,
                message: "الخدمة معطلة بالفعل",
            });
        }

        service.isActive = false;
        await service.save();

        return res.status(200).json({
            success: true,
            message: "تم تعطيل الخدمة بنجاح",
            data: service,
        });

    } catch (error) {
        next(error)
    }
};


// ========================================
// Activate Service
// ========================================

exports.activateService = async (req, res , next ) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "معرف الخدمة غير صحيح",
            });
        }

        const service = await Service.findById(id);

        if (!service) {
            return res.status(404).json({
                success: false,
                message: "الخدمة غير موجودة",
            });
        }

        if (service.isActive) {
            return res.status(400).json({
                success: false,
                message: "الخدمة مفعلة بالفعل",
            });
        }

        service.isActive = true;
        await service.save();

        return res.status(200).json({
            success: true,
            message: "تم تفعيل الخدمة بنجاح",
            data: service,
        });

    } catch (error) {
            next(error)
    }
};


// ========================================
// Get All Services
// ========================================

exports.getAllServices = async (req, res , next ) => {
    try {
        const {
            search = "",
            page = 1,
            limit = 10,
            isActive,
        } = req.query;

        // 1. Pagination validation
        const currentPage = Math.max(parseInt(page, 10) || 1, 1);

        const itemsLimit = Math.min(
            Math.max(parseInt(limit, 10) || 10, 1),
            100
        );

        const skip = (currentPage - 1) * itemsLimit;

        // 2. Build filter
        const filter = {};

        if (search.trim()) {
            const escapedSearch = search.trim().replace(
                /[.*+?^${}()|[\]\\]/g,
                "\\$&"
            );

            filter.$or = [
                { name: { $regex: escapedSearch, $options: "i" } },
            ];
        }

        if (isActive === "true") {
            filter.isActive = true;
        } else if (isActive === "false") {
            filter.isActive = false;
        }

        // 3. Fetch data and count
        const [services, totalServices] = await Promise.all([
            Service.find(filter)
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(itemsLimit)
                .lean(),

            Service.countDocuments(filter),
        ]);

        // 4. Calculate pagination
        const totalPages = Math.ceil(totalServices / itemsLimit);

        return res.status(200).json({
            success: true,
            data: services,
            pagination: {
                totalServices,
                currentPage,
                totalPages,
                limit: itemsLimit,
                hasNextPage: currentPage < totalPages,
                hasPrevPage: currentPage > 1,
            },
        });

    } catch (error) {
        next(error)
    }
};


// ========================================
// Get Service By ID
// ========================================

exports.getServiceById = async (req, res , next ) => {
    try {
        const { id } = req.params;

        // 1. Validate ID
        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "معرف الخدمة غير صحيح",
            });
        }

        // 2. Find service
        const service = await Service.findById(id).lean();

        if (!service) {
            return res.status(404).json({
                success: false,
                message: "الخدمة غير موجودة",
            });
        }

        return res.status(200).json({
            success: true,
            data: service,
        });

    } catch (error) {
        next(error)
    }
};



// ========================================
// Search Services
// ========================================

exports.searchServices = async (req, res , next ) => {
    try {
        const { search  ,gt} = req.query;

        if (!search || !search.trim()) {
            return res.status(400).json({
                success: false,
                message: "من فضلك أدخل اسم الخدمة أو كود الخدمة للبحث",
            });
        }

        const searchValue = search.trim();

        const filter={}

        if(gt){
            filter.currentBalance = {
               $gt: 0,
         }
        }
        const services = await Service.find({
         isActive: true,


          ...filter,

        $or: [
                { name: { $regex: searchValue, $options: "i" } },
            ],
        })
            .sort({ createdAt: -1 })
            .limit(5)
            .lean();

        return res.status(200).json({
            success: true,
            results: services.length,
            data: services,
        });

    } catch (error) {
        next(error)
    }
};
