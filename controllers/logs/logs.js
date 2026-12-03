const fs = require("fs");
const readline = require("readline");
const path = require("path");

const logFileInfo = path.join(__dirname, "../../logs/combined.log");
const logFileError = path.join(__dirname, "../../logs/error.log");

// ========================================
// Helper: Read Logs With Pagination
// ========================================
const readLogs = async (filePath, page, limit) => {
    const logs = [];
    let totalLogs = 0;

    const stream = fs.createReadStream(filePath, {
        encoding: "utf-8"
    });

    const reader = readline.createInterface({
        input: stream,
        crlfDelay: Infinity
    });

    const start = (page - 1) * limit;
    const end = start + limit;

    for await (const line of reader) {
        totalLogs++;

        // Keep only the requested page
        if (totalLogs > start && totalLogs <= end) {
            logs.push(line);
        }
    }

    return {
        logs: logs.reverse(),
        totalLogs
    };
};

// ========================================
// 1. Get Info Logs
// ========================================
exports.getInfoLogs = async (req, res, next) => {
    try {
        const page = Math.max(1, Number(req.query.page) || 1);
        const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));

        const { logs, totalLogs } = await readLogs(
            logFileInfo,
            page,
            limit
        );

        res.status(200).json({
            success: true,
            data: logs,
            pagination: {
                totalLogs,
                currentPage: page,
                limit,
                totalPages: Math.ceil(totalLogs / limit),
                hasNextPage: page * limit < totalLogs,
                hasPrevPage: page > 1
            }
        });

    } catch (error) {
        next(error);
    }
};

// ========================================
// 2. Get Error Logs
// ========================================
exports.getErrorLogs = async (req, res, next) => {
    try {
        const page = Math.max(1, Number(req.query.page) || 1);
        const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));

        const { logs, totalLogs } = await readLogs(
            logFileError,
            page,
            limit
        );

        res.status(200).json({
            success: true,
            data: logs,
            pagination: {
                totalLogs,
                currentPage: page,
                limit,
                totalPages: Math.ceil(totalLogs / limit),
                hasNextPage: page * limit < totalLogs,
                hasPrevPage: page > 1
            }
        });

    } catch (error) {
        next(error);
    }
};