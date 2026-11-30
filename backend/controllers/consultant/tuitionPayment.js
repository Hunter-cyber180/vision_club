const moment = require("moment-jalaali");
const { TuitionPayment: TuitionPaymentModel, User: UserModel } = require("../../models");
const { isBeforeJoin } = require("../../utils/tuitionPeriod");

// رکورد پرداخت‌نشده‌ی قبل از ماه عضویت دانش‌آموز نمایش داده نمی‌شه
const notBeforeJoin = (row) => row.status === "paid" || !row.user || !isBeforeJoin(row, row.user);

function currentJalaliMonthYear() {
    const m = moment();
    return { jalali_year: m.jYear(), jalali_month: m.jMonth() + 1 };
}

exports.getUnpaidTuitionPayments = async (request, response) => {
    try {
        const consultant = request.user;
        const unpaidTuitionPayments = await TuitionPaymentModel.findAll({
            where: {
                consultant_id: consultant.id,
                status: "unpaid"
            },
            include: [{
                model: UserModel,
                as: "user"
            }],
            order: [["jalali_year", "DESC"], ["jalali_month", "DESC"]]
        });

        return response.status(200).json({
            success: true,
            data: unpaidTuitionPayments.filter(notBeforeJoin)
        });
    } catch (error) {
        return response.status(500).json({
            success: false,
            message: "Error get unpaid tuition payments",
            error: error.message
        });
    }
};

exports.getPaidTuitionPayments = async (request, response) => {
    try {
        const consultant = request.user;
        const paidTuitionPayments = await TuitionPaymentModel.findAll({
            where: {
                consultant_id: consultant.id,
                status: "paid"
            },
            include: [{
                model: UserModel,
                as: "user"
            }],
            order: [["jalali_year", "DESC"], ["jalali_month", "DESC"]]
        });

        return response.status(200).json({
            success: true,
            data: paidTuitionPayments
        });
    } catch (error) {
        return response.status(500).json({
            success: false,
            message: "Error get paid tuition payments",
            error: error.message
        });
    };
};

exports.changeTuitionPaymentStatus = async (request, response) => {
    try {
        const consultant = request.user;
        const { userId } = request.params;
        const { status, amount, jalali_year, jalali_month } = request.body;

        if (!["paid", "unpaid"].includes(status))
            return response.status(400).json({
                success: false,
                message: "وضعیت نامعتبر است (باید paid یا unpaid باشد)"
            });

        const period = (jalali_year && jalali_month)
            ? { jalali_year, jalali_month }
            : currentJalaliMonthYear();

        const student = await UserModel.findByPk(userId);
        if (!student)
            return response.status(404).json({ success: false, message: "دانش‌آموز یافت نشد!" });
        if (isBeforeJoin(period, student))
            return response.status(400).json({
                success: false,
                message: "این ماه قبل از عضویت دانش‌آموز در سایته و شهریه‌ای براش ثبت نمی‌شه."
            });

        const [tuitionPayment] = await TuitionPaymentModel.findOrCreate({
            where: {
                consultant_id: consultant.id,
                user_id: userId,
                jalali_year: period.jalali_year,
                jalali_month: period.jalali_month,
            },
            defaults: { status: "unpaid" }
        });

        await tuitionPayment.update({
            status,
            amount: status === "paid" ? (amount ?? tuitionPayment.amount) : tuitionPayment.amount,
            paid_at: status === "paid" ? new Date() : null,
            source: status === "paid" ? "admin_manual" : null,
        });

        await tuitionPayment.reload({
            include: [{
                model: UserModel,
                as: "user"
            }]
        });

        return response.status(200).json({
            success: true,
            message: "وضعیت شهریه به‌روزرسانی شد.",
            data: tuitionPayment
        });
    } catch (error) {
        return response.status(500).json({
            success: false,
            message: "خطا در به‌روزرسانی وضعیت شهریه!",
            error: error.message
        });
    };
};

// PATCH /consultant/tuition-payments/item/:id
// ویرایش یک ماه مشخص از تاریخچه‌ی شهریه: تغییر وضعیت (paid/unpaid) و/یا مبلغ
exports.updateTuitionPaymentRecord = async (request, response) => {
    try {
        const { id } = request.params;
        const { status, amount } = request.body;

        if (status === undefined && amount === undefined)
            return response.status(400).json({
                success: false,
                message: "وضعیت یا مبلغ باید ارسال بشه."
            });

        if (status !== undefined && !["paid", "unpaid"].includes(status))
            return response.status(400).json({
                success: false,
                message: "وضعیت نامعتبر است (باید paid یا unpaid باشد)"
            });

        let newAmount;
        if (amount !== undefined) {
            if (amount === null || amount === "" || isNaN(amount) || Number(amount) < 0)
                return response.status(400).json({ success: false, message: "مبلغ نامعتبر است" });
            newAmount = Math.round(Number(amount));
        }

        const record = await TuitionPaymentModel.findByPk(id, {
            include: [{ model: UserModel, as: "user" }]
        });
        if (!record)
            return response.status(404).json({ success: false, message: "رکورد شهریه یافت نشد!" });

        // مشاور فقط به شهریه‌ی دانش‌آموزهای خودش دسترسی داره؛ ادمین به همه
        if (request.role === "consultant") {
            const consultantId = request.user.id;
            const ownsRecord = Number(record.consultant_id) === Number(consultantId)
                || Number(record.user?.consultant_id) === Number(consultantId);
            if (!ownsRecord)
                return response.status(403).json({
                    success: false,
                    message: "این دانش‌آموز متعلق به شما نیست."
                });
        }

        const updates = {};
        if (newAmount !== undefined) updates.amount = newAmount;

        if (status === "paid") {
            updates.status = "paid";
            if (record.status !== "paid") {
                updates.paid_at = new Date();
                updates.source = "admin_manual";
                if (request.role === "admin") updates.set_by_admin_id = request.user.id;
            }
            // اگه مبلغی برای این ماه ثبت نشده، مبلغ فعلی شهریه‌ی دانش‌آموز رو بذار
            if (updates.amount === undefined && (record.amount === null || record.amount === undefined) && record.user?.tuition_amount != null)
                updates.amount = record.user.tuition_amount;
        } else if (status === "unpaid") {
            updates.status = "unpaid";
            updates.paid_at = null;
            updates.source = null;
            updates.set_by_admin_id = null;
        }

        await record.update(updates);
        await record.reload({ include: [{ model: UserModel, as: "user" }] });

        return response.status(200).json({
            success: true,
            message: "شهریه این ماه به‌روزرسانی شد.",
            data: record
        });
    } catch (error) {
        return response.status(500).json({
            success: false,
            message: "خطا در ویرایش شهریه!",
            error: error.message
        });
    }
};
