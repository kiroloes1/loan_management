
  const express = require("express");
  const router = express.Router();
  
  const {
      getInfoLogs,
    getErrorLogs
  } = require("../../controllers/logs/logs");
  
  const {
      
      checkPermission
  } = require("../../middlewares/authorization");
  
  const {protected}=require("../../middlewares/authMiddleware")
  
  
  // ========================================
  // Customer Management
  // ========================================
  /**
 * @openapi
 * /logs/info:
 *   get:
 *     tags:
 *       - Logs
 *     summary: Get information logs
 *     description: Retrieve system information logs with pagination.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *         description: Page number
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *           maximum: 100
 *         description: Number of logs per page
 *     responses:
 *       200:
 *         description: Logs retrieved successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden - Missing audit:read permission
 *       500:
 *         description: Internal server error
 */
  
  // get info log
  router.get(
      "/info",
      protected,
      checkPermission( "audit:read"),
      getInfoLogs 
  );

    // get  error log
  router.get(
      "/error",
      protected,
      checkPermission( "audit:read"),
      getErrorLogs
  );
 
  module.exports = router;
  