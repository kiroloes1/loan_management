const { randomUUID } = require("crypto");
const logger = require("../utils/logger");

const requestLogger = (req, res, next) => {
    const startTime = process.hrtime.bigint();
    // Generate a unique ID for this request
    const requestId = randomUUID();
    req.requestId = requestId;
    res.setHeader("X-Request-ID", requestId);
    // Listen for response completion
    res.on("finish", () => {
        const endTime = process.hrtime.bigint();
        const duration =
            Number(endTime - startTime) / 1_000_000;
        logger.error({
            level: res.statusCode >= 500
                ? "error"
                : res.statusCode >= 400
                    ? "warn"
                    : "http",
            message: "HTTP request completed",
            requestId,
            method: req.method,
            url: req.originalUrl,
            statusCode: res.statusCode,
            durationMs: Number(duration.toFixed(2))
        });
    });
    next();
};
module.exports = requestLogger;