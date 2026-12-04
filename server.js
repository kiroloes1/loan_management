const express = require('express');
require('dotenv').config()
const app = express();



const cookieParser = require('cookie-parser');
app.use(cookieParser());
app.set('trust proxy', true);
const cors =require('cors')
const bodyParser = require('body-parser');
app.use(cors({
  origin: true,
  credentials: true
}));

const mongoose = require("mongoose");
const config=require(`${__dirname}/config/configDB`);



config.connectDB(process.env.DATABASE);

const userRoute=require(`${__dirname}/routes/users/Auth`);
const settings=require(`${__dirname}/routes/settings/information`);
const backupRoutes=require(`${__dirname}//backups/backup`)
const roleRoutes=require(`${__dirname}/routes/users/role`)
const userRoutes=require(`${__dirname}/routes/users/user`)
const customerRoutes=require(`${__dirname}/routes/customer/customer`)
const serviceRoutes=require(`${__dirname}/routes/service/service`)
const httploger=require(`${__dirname}/middlewares/requestLogger`)
const errorHandler=require(`${__dirname}/middlewares/error`)
const loanRoutes=require(`./routes/loan/loan`)
const logRoutes=require(`./routes/audit/audit`)
const swaggerUi = require("swagger-ui-express");
const swaggerSpec = require("./config/swagger");
const treasuryExpenseRoutes=require(`./routes/treasury/expense`)
const treasuryRoutes=require(`./routes/treasury/treasury`)
const reportsRoutes=require(`./routes/reports/reports`)
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));


// app.use(httploger)
app.use(
    "/api-docs",
    swaggerUi.serve,
    swaggerUi.setup(swaggerSpec)
);


app.use('/v1/auth2',userRoute);
app.use("/v1/settings",settings)
app.use("/v1/roles",roleRoutes);
app.use("/v1/users", userRoutes);
app.use("/v1/customer", customerRoutes);
app.use("/v1/service", serviceRoutes);
app.use("/v1/loan", loanRoutes);
app.use("/v1/logs", logRoutes);
app.use("/v1/treasury", treasuryExpenseRoutes);
app.use("/v1/mainTreasury", treasuryRoutes);
app.use("/v1/reports", reportsRoutes);

app.use("/v1", backupRoutes);




app.use(errorHandler);




const Treasury = require("./models/treasury");

const initializeTreasury = async () => {
    try {
        // Check if Main Treasury already exists
        const existingTreasury = await Treasury.findOne({
            name: "الخزنة الرئيسية",
        });

        if (existingTreasury) {
            console.log("Main Treasury already exists");
            return existingTreasury;
        }

        // Create Main Treasury if it does not exist
        const treasury = await Treasury.create({
            name: "الخزنة الرئيسية",
            balance: 0,
            isActive: true,
        });

        console.log("Main Treasury created successfully");

        return treasury;

    } catch (error) {
        // Handle duplicate creation in case of concurrent startup
        if (error.code === 11000) {
            console.log("Main Treasury already exists");
            return Treasury.findOne({
                name: "الخزنة الرئيسية",
            });
        }

        console.error("Failed to initialize Main Treasury:", error);
        throw error;
    }
};


 initializeTreasury()






const PORT=process.env.PORT || 5000;
app.listen(PORT,()=>{
    console.log(`Server is running on port ${PORT}`);
})
