const winston = require("winston");
const path = require("path");
const fs = require("fs");

const { createLogger, format, transports } = winston;

const isProduction =
  process.env.NODE_ENV === "production" ||
  process.env.RAILWAY_ENVIRONMENT !== undefined;

const environment = isProduction ? "production" : "development";

const logLevel =
  process.env.LOG_LEVEL || (isProduction ? "info" : "debug");

const logFormat = format.combine(
  format.timestamp({ format: "YYYY-MM-DD HH:mm:ss" }),
  format.errors({ stack: true }),
  format.splat(),
  format.json()
);

const loggerTransports = [];

// Production: send logs to stdout/stderr
if (isProduction) {
  loggerTransports.push(
    new transports.Console({
      level: logLevel,
      stderrLevels: ["error"],
    })
  );
} else {
  // Development: save logs locally
  const logsDirectory = path.join(process.cwd(), "logs");

  if (!fs.existsSync(logsDirectory)) {
    fs.mkdirSync(logsDirectory, { recursive: true });
  }

  loggerTransports.push(
    new transports.File({
      filename: path.join(logsDirectory, "combined.log"),
      level: "info",
      maxsize: 5 * 1024 * 1024,
      maxFiles: 5,
    }),
    new transports.File({
      filename: path.join(logsDirectory, "error.log"),
      level: "error",
      maxsize: 5 * 1024 * 1024,
      maxFiles: 5,
    }),
    new transports.Console({ level: logLevel })
  );
}

const logger = createLogger({
  level: logLevel,
  defaultMeta: {
    service: "loan_management",
    environment,
  },
  format: logFormat,
  transports: loggerTransports,
});

module.exports = logger;
