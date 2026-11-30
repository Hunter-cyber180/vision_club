const moment = require("moment-jalaali");
const { Op } = require("sequelize");
const {
    DailyReport: DailyReportModel,
    DailyReportLesson,
    AnalysisExam: AnalysisExamModel,
} = require("../models");

const WEEKDAY_LABELS = ["یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه", "شنبه"];

async function computeWeeklyStats(userId) {
    const today = moment().startOf("day");
    const weekStart = moment(today).subtract(6, "days");

    const rangeStart = weekStart.toDate();
    const rangeEnd = moment(today).endOf("day").toDate();

    const [reports, analyses] = await Promise.all([
        DailyReportModel.findAll({
            where: { user_id: userId, report_date: { [Op.between]: [rangeStart, rangeEnd] } },
            include: [{ model: DailyReportLesson, as: "lessons" }],
            order: [["report_date", "ASC"]],
        }),
        AnalysisExamModel.findAll({
            where: { user_id: userId, test_date: { [Op.between]: [rangeStart, rangeEnd] } },
            order: [["test_date", "ASC"]],
        }),
    ]);

    const days = [];
    for (let i = 0; i < 7; i++) {
        const d = moment(weekStart).add(i, "days");
        days.push({
            date: d.format("YYYY-MM-DD"),
            jalali: d.format("jYYYY/jMM/jDD"),
            weekday: WEEKDAY_LABELS[d.day()],
            test_count: 0,
            essay_count: 0,
            study_minutes: 0,
        });
    }
    const byDate = new Map(days.map((d) => [d.date, d]));

    for (const report of reports) {
        const key = moment(report.report_date).format("YYYY-MM-DD");
        const bucket = byDate.get(key);
        if (!bucket) continue;
        for (const lesson of report.lessons || []) {
            if (lesson.activity_type === "not_done") continue;
            bucket.test_count += lesson.test_count || 0;
            bucket.essay_count += lesson.essay_count || 0;
            bucket.study_minutes += lesson.study_minutes || 0;
        }
    }

    const examTrend = analyses.map((a) => ({
        date: moment(a.test_date).format("YYYY-MM-DD"),
        jalali: moment(a.test_date).format("jYYYY/jMM/jDD"),
        name: a.name,
        standard_score: a.standard_score,
        rank: a.rank,
    }));

    return { days, examTrend };
}

const DAILY_MAX_DAYS = 45;
const WEEKLY_MAX_DAYS = 400;

async function computeHistoryStats(user) {
    const userId = user.id;
    const [reports, analyses] = await Promise.all([
        DailyReportModel.findAll({
            where: { user_id: userId },
            include: [{ model: DailyReportLesson, as: "lessons" }],
            order: [["report_date", "ASC"]],
        }),
        AnalysisExamModel.findAll({
            where: { user_id: userId },
            order: [["test_date", "ASC"]],
        }),
    ]);

    const today = moment().startOf("day");
    let start = moment(user.created_at || today).startOf("day");
    if (reports.length) {
        const first = moment(reports[0].report_date).startOf("day");
        if (first.isBefore(start)) start = first;
    }
    if (analyses.length) {
        const first = moment(analyses[0].test_date).startOf("day");
        if (first.isBefore(start)) start = first;
    }
    if (start.isAfter(today)) start = moment(today);

    // جمع روزانه
    const daily = new Map();
    for (const report of reports) {
        const key = moment(report.report_date).format("YYYY-MM-DD");
        const bucket = daily.get(key) || { test_count: 0, essay_count: 0, study_minutes: 0 };
        for (const lesson of report.lessons || []) {
            if (lesson.activity_type === "not_done") continue;
            bucket.test_count += lesson.test_count || 0;
            bucket.essay_count += lesson.essay_count || 0;
            bucket.study_minutes += lesson.study_minutes || 0;
        }
        daily.set(key, bucket);
    }

    const spanDays = today.diff(start, "days") + 1;
    const granularity = spanDays <= DAILY_MAX_DAYS ? "day" : spanDays <= WEEKLY_MAX_DAYS ? "week" : "month";

    const buckets = new Map();
    for (let i = 0; i < spanDays; i++) {
        const d = moment(start).add(i, "days");
        let key, from;
        if (granularity === "day") {
            key = d.format("YYYY-MM-DD");
            from = moment(d);
        } else if (granularity === "week") {
            from = moment(d).subtract((d.day() + 1) % 7, "days");
            key = from.format("YYYY-MM-DD");
        } else {
            key = `${d.jYear()}-${d.jMonth() + 1}`;
            from = moment(d).startOf("jMonth");
        }
        if (!buckets.has(key)) {
            buckets.set(key, {
                date_from: from.format("YYYY-MM-DD"),
                jalali_from: from.format("jYYYY/jMM/jDD"),
                jalali_year: d.jYear(),
                jalali_month: d.jMonth() + 1,
                weekday: WEEKDAY_LABELS[d.day()],
                date_to: d.format("YYYY-MM-DD"),
                jalali_to: d.format("jYYYY/jMM/jDD"),
                days_count: 0,
                test_count: 0,
                essay_count: 0,
                study_minutes: 0,
            });
        }
        const b = buckets.get(key);
        b.date_to = d.format("YYYY-MM-DD");
        b.jalali_to = d.format("jYYYY/jMM/jDD");
        b.days_count += 1;
        const day = daily.get(d.format("YYYY-MM-DD"));
        if (day) {
            b.test_count += day.test_count;
            b.essay_count += day.essay_count;
            b.study_minutes += day.study_minutes;
        }
    }

    const examTrend = analyses
        .filter((a) => a.standard_score !== null && a.standard_score !== undefined)
        .map((a) => ({
            date: moment(a.test_date).format("YYYY-MM-DD"),
            jalali: moment(a.test_date).format("jYYYY/jMM/jDD"),
            name: a.name,
            standard_score: a.standard_score,
            rank: a.rank,
        }));

    return {
        start: start.format("YYYY-MM-DD"),
        jalali_start: start.format("jYYYY/jMM/jDD"),
        span_days: spanDays,
        granularity,
        points: Array.from(buckets.values()),
        examTrend,
    };
}

module.exports = { computeWeeklyStats, computeHistoryStats };
