
const UserModel = require("../../models/users");

// ========================================
// Get Logged-in User Profile
// ========================================
exports.getProfile = async (req, res , next ) => {
    try {
       
        const userId = req.user?._id;

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "من فضلك سجل الدخول أولاً"
            });
        }

        const user = await UserModel.findById(userId)
            .select("-password -refreshToken.token -passwordResetCode");

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "هذا المستخدم غير موجود"
            });
        }

        return res.status(200).json({
            success: true,
            message: "تم جلب بيانات المستخدم بنجاح",
          user
        });

    } catch (error) {
        console.error("Get Profile Error:", error);
      next(error)
    }
};


// ========================================
// Update Logged-in User Profile
// ========================================
exports.updateProfile = async (req, res ,  next ) => {
    try {
        const userId = req.user?._id;

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "من فضلك سجل الدخول أولاً"
            });
        }

        const { username, email, phone, notes } = req.body;

        const updateData = {};

        // Username
        if (username !== undefined) {
            if (typeof username !== "string" || !username.trim()) {
                return res.status(400).json({
                    success: false,
                    message: "اسم المستخدم غير صحيح"
                });
            }

            updateData.username = username.trim().toLowerCase();
        }

        // Email
        if (email !== undefined) {
            if (typeof email !== "string" || !email.trim()) {
                return res.status(400).json({
                    success: false,
                    message: "البريد الإلكتروني غير صحيح"
                });
            }

            updateData.email = email.trim().toLowerCase();
        }

        // Phone: Schema expects an array of strings
        if (phone !== undefined) {
            if (!Array.isArray(phone)) {
                return res.status(400).json({
                    success: false,
                    message: "أرقام الهاتف يجب أن تكون في صورة Array"
                });
            }

            updateData.phone = phone
                .filter(item => typeof item === "string")
                .map(item => item.trim())
                .filter(Boolean);
        }

        // Notes
        if (notes !== undefined) {
            if (typeof notes !== "string") {
                return res.status(400).json({
                    success: false,
                    message: "الملاحظات يجب أن تكون نصاً"
                });
            }

            updateData.notes = notes.trim();
        }

        if (Object.keys(updateData).length === 0) {
            return res.status(400).json({
                success: false,
                message: "لم يتم إرسال أي بيانات للتعديل"
            });
        }

        const user = await UserModel.findByIdAndUpdate(
            userId,
            { $set: updateData },
            {
                new: true,
                runValidators: true,
                context: "query"
            }
        ).select("-password -refreshToken.token -passwordResetCode");

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "هذا المستخدم غير موجود"
            });
        }

        return res.status(200).json({
            success: true,
            message: "تم تحديث بيانات المستخدم بنجاح",
            user
        });

    } catch (error) {
        console.error("Update Profile Error:", error);



        next(error)
            }
};
