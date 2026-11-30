const { attachFeedbacks } = require("../../utils/feedbacks");
const { AnalysisExam, AnalysisExamLesson, MissedAnalysisExam, ExamSchedule, ReportFeedback, User, Op } = require("../../models");
const { sequelize } = require("../../db");

// دانش‌آموز فقط به تحلیل‌های خودش دسترسی داره؛ مشاور/ادمین مثل قبل
const isForeignStudent = (request, exam) =>
    request.role === "user" && Number(exam.user_id) !== Number(request.user.id);

const buildLessonRows = (analysisId, lessons) =>
    (Array.isArray(lessons) ? lessons : [])
        .filter((l) => l && l.subject)
        .map((l) => ({
            analysis_id: analysisId,
            subject: l.subject,
            test_count: Number(l.test_count) || 0,
            correct_count: Number(l.correct_count) || 0,
            wrong_minutes: Number(l.wrong_minutes) || 0,
        }));

exports.create = async (request, response) => {
    try {
        const user = request.user; // authenticateAccessToken("user")
        const {
            name,
            organizer,
            test_date,
            rank,
            standard_score,
            weak_points,
            notes,
            exam_schedule_id,
            lessons
        } = request.body;

        if (!name || !organizer || !test_date)
            return response.status(400).json({
                success: false,
                message: "نام آزمون، برگزارکننده و تاریخ آزمون الزامی است"
            });

        const analysisExam = await AnalysisExam.create({
            user_id: user.id,
            consultant_id: user.consultant_id || null,
            exam_schedule_id: exam_schedule_id || null,
            name,
            organizer,
            test_date,
            rank,
            standard_score,
            weak_points,
            notes,
        });

        if (Array.isArray(lessons) && lessons.length > 0) {
            await AnalysisExamLesson.bulkCreate(
                lessons.map((l) => ({
                    analysis_id: analysisExam.id,
                    subject: l.subject,
                    test_count: l.test_count || 0,
                    correct_count: l.correct_count || 0,
                    wrong_minutes: l.wrong_minutes || 0,
                }))
            );
        }

        if (exam_schedule_id) {
            await MissedAnalysisExam.update(
                { is_resolved: true, resolved_at: new Date() },
                { where: { user_id: user.id, exam_schedule_id, is_resolved: false } }
            );
        }

        const fullRecord = await AnalysisExam.findByPk(analysisExam.id, {
            include: [{ model: AnalysisExamLesson, as: "lessons" }]
        });

        return response.status(201).json({
            success: true,
            message: "فرم تحلیل آزمون با موفقیت ثبت شد.",
            data: fullRecord
        });
    } catch (error) {
        return response.status(500).json({
            success: false,
            message: "خطا در ثبت فرم تحلیل آزمون",
            error: error.message
        });
    }
};

exports.getMine = async (request, response) => {
    try {
        const user = request.user;
        const analysisExams = await AnalysisExam.findAll({
            where: { user_id: user.id },
            include: [{ model: AnalysisExamLesson, as: "lessons" }],
            order: [["test_date", "DESC"]]
        });

        return response.status(200).json({ success: true, data: await attachFeedbacks(analysisExams, "analysis_exam") });
    } catch (error) {
        return response.status(500).json({
            success: false,
            message: "خطا در دریافت فرم‌های تحلیل آزمون",
            error: error.message
        });
    }
};

exports.getOne = async (request, response) => {
    try {
        const { id } = request.params;
        const analysisExam = await AnalysisExam.findByPk(id, {
            include: [
                { model: AnalysisExamLesson, as: "lessons" },
                { model: User, as: "user", attributes: ["id", "name", "lastname", "student_number"] }
            ]
        });

        if (!analysisExam)
            return response.status(404).json({ success: false, message: "فرم تحلیل آزمون یافت نشد!" });

        return response.status(200).json({ success: true, data: analysisExam });
    } catch (error) {
        return response.status(500).json({
            success: false,
            message: "خطا در دریافت فرم تحلیل آزمون",
            error: error.message
        });
    }
};

exports.update = async (request, response) => {
    try {
        const { id } = request.params;
        const {
            name,
            organizer,
            test_date,
            rank,
            standard_score,
            weak_points,
            notes,
            lessons // اگه ارسال بشه، کل دروس تحلیل با همین لیست جایگزین می‌شن
        } = request.body;

        const analysisExam = await AnalysisExam.findByPk(id);
        if (!analysisExam)
            return response.status(404).json({ success: false, message: "فرم تحلیل آزمون یافت نشد!" });

        if (isForeignStudent(request, analysisExam))
            return response.status(403).json({ success: false, message: "شما به این تحلیل دسترسی ندارید" });

        await sequelize.transaction(async (transaction) => {
            await analysisExam.update({
                name: name ?? analysisExam.name,
                organizer: organizer ?? analysisExam.organizer,
                test_date: test_date ?? analysisExam.test_date,
                rank: rank === undefined ? analysisExam.rank : rank,
                standard_score: standard_score === undefined ? analysisExam.standard_score : standard_score,
                weak_points: weak_points === undefined ? analysisExam.weak_points : weak_points,
                notes: notes === undefined ? analysisExam.notes : notes,
            }, { transaction });

            if (Array.isArray(lessons)) {
                await AnalysisExamLesson.destroy({ where: { analysis_id: analysisExam.id }, transaction });
                const rows = buildLessonRows(analysisExam.id, lessons);
                if (rows.length > 0) await AnalysisExamLesson.bulkCreate(rows, { transaction });
            }
        });

        const fullRecord = await AnalysisExam.findByPk(id, {
            include: [{ model: AnalysisExamLesson, as: "lessons" }]
        });

        return response.status(200).json({
            success: true,
            message: "فرم تحلیل آزمون با موفقیت ویرایش شد.",
            data: fullRecord
        });
    } catch (error) {
        return response.status(500).json({
            success: false,
            message: "خطا در ویرایش فرم تحلیل آزمون",
            error: error.message
        });
    }
};

exports.delete = async (request, response) => {
    try {
        const { id } = request.params;
        const analysisExam = await AnalysisExam.findByPk(id);
        if (!analysisExam)
            return response.status(404).json({ success: false, message: "فرم تحلیل آزمون یافت نشد!" });

        if (isForeignStudent(request, analysisExam))
            return response.status(403).json({ success: false, message: "شما به این تحلیل دسترسی ندارید" });

        await sequelize.transaction(async (transaction) => {
            await ReportFeedback.destroy({ where: { target_type: "analysis_exam", target_id: analysisExam.id }, transaction });
            await AnalysisExamLesson.destroy({ where: { analysis_id: analysisExam.id }, transaction });
            await analysisExam.destroy({ transaction });
        });

        return response.status(200).json({
            success: true,
            message: "فرم تحلیل آزمون حذف شد."
        });
    } catch (error) {
        return response.status(500).json({
            success: false,
            message: "خطا در حذف فرم تحلیل آزمون",
            error: error.message
        });
    }
};
