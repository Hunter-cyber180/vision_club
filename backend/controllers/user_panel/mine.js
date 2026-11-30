const moment = require("moment-jalaali");
const { visibleForUser } = require("../../utils/tuitionPeriod");
const { TuitionPayment, Charge, WeeklySchedule, User } = require("../../models");

exports.getMyTuitionPayments = async (request, response) => {
    try {
        const user = request.user;
        const tuitionPayments = await TuitionPayment.findAll({
            where: { user_id: user.id },
            order: [["jalali_year", "DESC"], ["jalali_month", "DESC"]],
        });

        return response.status(200).json({ success: true, data: visibleForUser(tuitionPayments, user) });
    } catch (error) {
        return response.status(500).json({
            success: false,
            message: "خطا در دریافت تاریخچه‌ی شهریه",
            error: error.message,
        });
    }
};

exports.getMyCharges = async (request, response) => {
    try {
        const user = request.user;
        const charges = await Charge.findAll({
            where: { user_id: user.id },
            order: [["created_at", "DESC"]],
        });

        return response.status(200).json({
            success: true,
            data: {
                balance: user.charge_amount,
                charges,
            },
        });
    } catch (error) {
        return response.status(500).json({
            success: false,
            message: "خطا در دریافت تاریخچه‌ی کیف پول",
            error: error.message,
        });
    }
};

exports.payTuitionFromWallet = async (request, response) => {
    try {
        const authUser = request.user;

        const user = await User.findByPk(authUser.id);
        if (!user)
            return response.status(404).json({ success: false, message: "کاربر یافت نشد!" });

        if (!user.consultant_id)
            return response.status(400).json({
                success: false,
                message: "شما هنوز به هیچ مشاوری متصل نیستید.",
            });

        const now = moment();
        const jalaliYear = now.jYear();
        const jalaliMonth = now.jMonth() + 1;

        const [tuitionPayment] = await TuitionPayment.findOrCreate({
            where: { user_id: user.id, jalali_year: jalaliYear, jalali_month: jalaliMonth },
            defaults: {
                user_id: user.id,
                consultant_id: user.consultant_id,
                jalali_year: jalaliYear,
                jalali_month: jalaliMonth,
                status: "unpaid",
            },
        });

        if (tuitionPayment.status === "paid")
            return response.status(400).json({
                success: false,
                message: "شهریه‌ی این ماه قبلاً پرداخت شده است.",
            });

        // اگه مشاور/ادمین مبلغ همین ماه رو دستی ویرایش کرده باشه، همون ملاک پرداخته؛ وگرنه مبلغ ماهانه‌ی دانش‌آموز
        const amount = tuitionPayment.amount ?? user.tuition_amount;
        if (amount === null || amount === undefined)
            return response.status(400).json({
                success: false,
                message: "مبلغ شهریه‌ی شما هنوز توسط مشاور مشخص نشده است.",
            });

        if (user.charge_amount < amount)
            return response.status(400).json({
                success: false,
                message: "موجودی کیف پول کافی نیست. لطفاً ابتدا کیف پولت رو شارژ کن.",
            });

        await user.update({ charge_amount: user.charge_amount - amount });

        await tuitionPayment.update({
            status: "paid",
            amount,
            paid_at: new Date(),
            source: "wallet",
        });

        return response.status(200).json({
            success: true,
            message: "شهریه با موفقیت از کیف پول پرداخت شد.",
            data: {
                tuitionPayment,
                balance: user.charge_amount,
            },
        });
    } catch (error) {
        return response.status(500).json({
            success: false,
            message: "خطا در پرداخت شهریه از کیف پول",
            error: error.message,
        });
    }
};

exports.getMyHistoryStats = async (request, response) => {
    try {
        const { computeHistoryStats } = require("../../utils/weeklyStats");
        const stats = await computeHistoryStats(request.user);
        return response.status(200).json({ success: true, data: stats });
    } catch (error) {
        return response.status(500).json({
            success: false,
            message: "خطا در دریافت آمار کل بازه",
            error: error.message,
        });
    }
};

exports.getMyWeeklyStats = async (request, response) => {
    try {
        const { computeWeeklyStats } = require("../../utils/weeklyStats");
        const stats = await computeWeeklyStats(request.user.id);
        return response.status(200).json({ success: true, data: stats });
    } catch (error) {
        return response.status(500).json({
            success: false,
            message: "خطا در دریافت آمار هفتگی",
            error: error.message,
        });
    }
};

exports.getMyWeeklySchedules = async (request, response) => {
    try {
        const user = request.user;
        const weeklySchedules = await WeeklySchedule.findAll({
            where: { user_id: user.id },
            order: [["date", "DESC"]],
        });

        return response.status(200).json({ success: true, data: weeklySchedules });
    } catch (error) {
        return response.status(500).json({
            success: false,
            message: "خطا در دریافت برنامه‌های هفتگی",
            error: error.message,
        });
    }
};
