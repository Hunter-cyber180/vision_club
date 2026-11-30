const express = require("express");
const controller = require("../../controllers/user_panel/mine");
const { authenticateAccessToken, requireStudentAccountRole } = require("../../middlewares/auth");

const router = express.Router();

router.use(authenticateAccessToken("user"));

router.get("/tuition-payments", controller.getMyTuitionPayments);
router.post("/tuition-payments/pay", requireStudentAccountRole, controller.payTuitionFromWallet);
router.get("/charges", controller.getMyCharges);
router.get("/weekly-schedules", requireStudentAccountRole, controller.getMyWeeklySchedules);
router.get("/weekly-stats", requireStudentAccountRole, controller.getMyWeeklyStats);
router.get("/history-stats", requireStudentAccountRole, controller.getMyHistoryStats);

module.exports = router;
