const express = require('express');
require('dotenv').config()
const app = express();


const path = require("path");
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

app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));



app.use('/v1/users',userRoute);
app.use("/v1/settings",settings)

app.use("/v1/", backupRoutes);








const PORT=process.env.PORT || 5000;
app.listen(PORT,()=>{
    console.log(`Server is running on port ${PORT}`);
})
