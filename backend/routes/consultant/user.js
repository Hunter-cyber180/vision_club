const express = require("express");
const controller = require("../../controllers/consultant/user");
const tuitionController = require("../../controllers/consultant/tuitionPayment");
const weeklyScheduleController = require("../../controllers/consultant/weeklySchedule");
const { authenticateAccessToken } = require("../../middlewares/auth");

const router = express.Router();

router.use(authenticateAccessToken("consultant", "admin"));

router.get("/candidates", controller.searchCandidateUsers);

router.get("/students", controller.getUsers);
router.post("/students/:userId", controller.addToUsers);
router.delete("/students/:userId", controller.deleteFromUsers);

router.patch("/students/:userId/tuition-amount", controller.setTuitionAmount);

router.get("/students/:userId", controller.getUserInformations);
router.get("/students/:userId/daily-reports", controller.getUserDailyReports);
router.get("/students/:userId/analysis-exams", controller.getUserAnalysisExams);
router.get("/students/:userId/tuition-payments", controller.getUserTuitionPayments);
router.get("/students/:userId/weekly-schedules", controller.getUserWeeklySchedules);
router.get("/students/:userId/weekly-stats", controller.getUserWeeklyStats);
router.get("/students/:userId/history-stats", controller.getUserHistoryStats);

router.post("/students/:userId/chat", controller.startChatWithUser);

router.post("/students/:userId/weekly-schedule", weeklyScheduleController.sendweeklySchedule);

router.get("/tuition-payments/unpaid", tuitionController.getUnpaidTuitionPayments);
router.get("/tuition-payments/paid", tuitionController.getPaidTuitionPayments);
router.patch("/tuition-payments/item/:id", tuitionController.updateTuitionPaymentRecord); // ویرایش وضعیت/مبلغ یک ماه مشخص
router.patch("/tuition-payments/:userId", tuitionController.changeTuitionPaymentStatus);

module.exports = router;
