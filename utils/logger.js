const winston = require("winston");
const path = require("path");


const { createLogger, format, transports } = winston;
// environment configuration

const environment=process.env.NODE_ENV || "development"

const logLevel=process.env.LOG_LEVEL ||
    (environment === "production" ? "info" : "debug");


// log format 
const logFormat =format.combine(
    format.timestamp({
          format: "YYYY-MM-DD HH:mm:ss"
    }),
    format.splat(),
    format.json()
)

// logger instance
const logger = createLogger({
     level: logLevel,
     defaultMeta: {
        service: "loan_management",
        environment
    },
    format: logFormat,

    transports:[

        // All application logs
        new transports.File({
            filename: path.join("logs", "combined.log"),
            level: "info",
            maxsize: 5 * 1024 * 1024,
            maxFiles: 5
        }),
        // Error logs only
        new transports.File({
            filename: path.join("logs", "error.log"),
            level: "error",
            maxsize: 5 * 1024 * 1024,
            maxFiles: 5
        })
    ]

})



// Exception Handling
// logger.exceptions.handle(
//     new transports.File({
//         filename: path.join("logs", "exceptions.log")
//     })
// );


module.exports = logger;