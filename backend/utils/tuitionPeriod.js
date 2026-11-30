const moment = require("moment-jalaali");

function joinPeriod(user) {
    const m = moment(user.created_at || user.createdAt || new Date());
    return { jalali_year: m.jYear(), jalali_month: m.jMonth() + 1 };
}

const periodKey = (year, month) => Number(year) * 100 + Number(month);

function isBeforeJoin(period, user) {
    const join = joinPeriod(user);
    return periodKey(period.jalali_year, period.jalali_month) < periodKey(join.jalali_year, join.jalali_month);
}

function visibleForUser(rows, user) {
    return rows.filter((r) => r.status === "paid" || !isBeforeJoin(r, user));
}

module.exports = { joinPeriod, isBeforeJoin, visibleForUser };
