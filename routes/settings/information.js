const express=require(`express`);
const router=express.Router();

const setting=require(`${__dirname}/../../controllers/settings/information`)

const authMiddleware = require(`${__dirname}/../../middlewares/authMiddleware`);

const upload = require(`${__dirname}/../../middlewares/multer`);

const {
resetSystemData
} = require("../../controllers/deleteData/remove");

const {
    checkPermission
} = require("../../middlewares/authorization");

const { protected: auth } = require("../../middlewares/authMiddleware");



// get all info
router.get("/",setting.getSystemSettings);
// protected routes
router.use(authMiddleware.protected);



// update System Settings (information)
router.put("/",
 upload.fields([
    { name: "icon", maxCount: 1 },
    { name: "iconInvoices", maxCount: 1 },
  ])   
    ,setting.updateSystemSettings)

// update Financial Pin (to Financial in system )
router.patch("/",setting.updateFinancialPin)



router.delete(
  "/reset-data",
  auth,
  checkPermission("system:reset"),
  resetSystemData
);

module.exports=router
