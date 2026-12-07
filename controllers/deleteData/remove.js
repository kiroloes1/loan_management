import Customer from "../../models/Customer.js";
import Loan from "../../models/loan.js";
import Payment from "../../models/Payment.js";
import Service from "../../models/service.js";
import Treasury from "../../models/treasury.js";
import TreasuryTransaction from "../../models/TreasuryTransaction.js";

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



export const resetSystemData = async (req, res , next) => {
  try {
    const results = {};

    // Delete all selected collections
    const models = {
      Customer,
      Loan,
      Payment,
      Service,
      Treasury,
      TreasuryTransaction,
    };

    for (const [name, Model] of Object.entries(models)) {
      const result = await Model.deleteMany({});
      results[name] = result.deletedCount;
    }


    
 initializeTreasury()

    return res.status(200).json({
      success: true,
      message: "تم مسح جميع البيانات",
      deleted: results,
    });

  } catch (error) {
     next(error)
  }
};