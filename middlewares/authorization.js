
const {Role} = require(`${__dirname}/../models/Role`)

exports.checkPermission = (requiredPermission) => {
    return async (req, res, next) => {
        try {
            // User must be authenticated first
            const user = req.user;

            if (!user) {
                return res.status(401).json({
                    success: false,
                    message: "يجب تسجيل الدخول أولاً"
                });
            }

            // Get user's role and permissions
            const role = await Role.findById(user.RoleID).lean();

            if (!role) {
                return res.status(403).json({
                    success: false,
                    message: "لا يوجد Role مرتبط بالمستخدم"
                });
            }

            // Check permission
            const hasPermission =
                role.Permissions.includes(requiredPermission);

            if (!hasPermission) {
                return res.status(403).json({
                    success: false,
                    message: "ليس لديك صلاحية لتنفيذ هذه العملية"
                });
            }


            req.role = role.Name; // Attach role to request for further use if needed
            next();

        } catch (error) {
            console.error(error);

            return res.status(500).json({
                success: false,
                message: "حدث خطأ أثناء التحقق من الصلاحيات"
            });
        }
    };
};
