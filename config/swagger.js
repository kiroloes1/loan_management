
const swaggerJsdoc = require("swagger-jsdoc");
const path = require("path");

const options = {
    definition: {
        openapi: "3.0.0",

        info: {
            title: "Loan Management System API",
            version: "1.0.0",
            description: "API Documentation for Loan Management System",
        },

        servers: [
            {
                url: "http://localhost:5000/v1",
                description: "Development Server",
            },
        ],

    },

    apis: [
        path.join(__dirname, "../routes/**/*.js"),
    ],
};

const swaggerSpec = swaggerJsdoc(options);

module.exports = swaggerSpec;
