const logger = require("../utils/logger");
const errorHandler = (err, req, res, next) => {
    const statusCode = err.statusCode || 500;
    logger.error("Request failed", {
        requestId: req.requestId,
        method: req.method,
        url: req.originalUrl,
        statusCode,
        error: err.message,
        stack: err.stack
    });
    if (res.headersSent) {
        return next(err);
    }
    return res.status(statusCode).json({
        success: false,
        message: statusCode >= 500
            ? "Internal server error"
            : err.message,
        requestId: req.requestId
    });
};
module.exports = errorHandler