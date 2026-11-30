//   node scripts/cleanupPreJoinTuition.js
//   node scripts/cleanupPreJoinTuition.js --apply

const { sequelize } = require("../db");
const { User, TuitionPayment } = require("../models");
const { isBeforeJoin } = require("../utils/tuitionPeriod");

(async () => {
    const apply = process.argv.includes("--apply");
    try {
        await sequelize.authenticate();
        const rows = await TuitionPayment.findAll({
            where: { status: "unpaid" },
            include: [{ model: User, as: "user", attributes: ["id", "name", "lastname", "created_at"], required: true }],
        });
        const stale = rows.filter((r) => isBeforeJoin(r, r.user));
        stale.forEach((r) => console.log(`${apply ? "حذف" : "قابل حذف"}: ${r.user.name} ${r.user.lastname} — ${r.jalali_year}/${r.jalali_month}`));
        if (apply && stale.length) await TuitionPayment.destroy({ where: { id: stale.map((r) => r.id) } });
        console.log(`${stale.length} رکورد ${apply ? "حذف شد" : "پیدا شد (برای حذف با --apply اجرا کن)"}.`);
    } catch (e) {
        console.error(e);
        process.exitCode = 1;
    } finally {
        await sequelize.close();
    }
})();
