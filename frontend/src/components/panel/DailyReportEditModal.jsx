import { useEffect, useState } from "react";
import Icon from "../Icon";
import Modal from "../Modal";
import LessonRow from "./LessonRow";
import { useToast } from "../../context/ToastContext";
import { updateDailyReport } from "../../api/panel";
import { toNum } from "../../utils/numeric";
import { toFa } from "../../utils/toFa";

const emptyLesson = () => ({ subject: "", topic: "", test_count: "", essay_count: "", study_minutes: "", activity_type: "not_done" });
const str = (v) => (v == null ? "" : String(v));

// فرم ویرایش یک گزارش کار روزانه (همه‌ی فیلدها توی یک مودال)
export default function DailyReportEditModal({ open, report, onClose, onSaved }) {
  const toast = useToast();
  const [reportDate, setReportDate] = useState("");
  const [lessons, setLessons] = useState([emptyLesson()]);
  const [sleepTime, setSleepTime] = useState("");
  const [wakeTime, setWakeTime] = useState("");
  const [screenTime, setScreenTime] = useState("");
  const [weakPoints, setWeakPoints] = useState("");
  const [needHelp, setNeedHelp] = useState("");
  const [saving, setSaving] = useState(false);

  // هر بار که مودال باز می‌شه، فرم با اطلاعات فعلی گزارش پر می‌شه
  useEffect(() => {
    if (!open || !report) return;
    setReportDate(str(report.report_date).slice(0, 10));
    setSleepTime(str(report.sleep_time).slice(0, 5));
    setWakeTime(str(report.wake_time).slice(0, 5));
    setScreenTime(str(report.screen_time));
    setWeakPoints(str(report.weak_points));
    setNeedHelp(str(report.need_help));
    const ls = (report.lessons || []).map((l) => ({
      subject: l.subject,
      topic: str(l.topic),
      test_count: str(l.test_count),
      essay_count: str(l.essay_count),
      study_minutes: str(l.study_minutes),
      activity_type: l.activity_type || "not_done",
    }));
    setLessons(ls.length ? ls : [emptyLesson()]);
  }, [open, report]);

  const totals = lessons.reduce((acc, l) => ({
    min: acc.min + (Number(l.study_minutes) || 0),
    test: acc.test + (Number(l.test_count) || 0),
    essay: acc.essay + (Number(l.essay_count) || 0),
  }), { min: 0, test: 0, essay: 0 });

  const updateLesson = (i, next) => setLessons((ls) => ls.map((l, idx) => (idx === i ? next : l)));
  const removeLesson = (i) => setLessons((ls) => ls.filter((_, idx) => idx !== i));
  const addLesson = () => setLessons((ls) => [...ls, emptyLesson()]);

  const submit = async () => {
    if (!reportDate) return toast("تاریخ گزارش رو وارد کن", "error");
    if (!lessons.some((l) => l.subject !== "")) return toast("حداقل یک درس انتخاب کن", "error");
    if (!sleepTime || !wakeTime) return toast("تایم خواب و بیداری رو وارد کن", "error");
    if (!weakPoints.trim()) return toast("نقاط ضعف رو وارد کن", "error");

    setSaving(true);
    try {
      const updated = await updateDailyReport(report.id, {
        report_date: reportDate,
        sleep_time: sleepTime,
        wake_time: wakeTime,
        screen_time: screenTime,
        weak_points: weakPoints,
        need_help: needHelp,
        lessons: lessons
          .filter((l) => l.subject !== "")
          .map((l) => ({ ...l, topic: l.topic.trim(), test_count: toNum(l.test_count), essay_count: toNum(l.essay_count), study_minutes: toNum(l.study_minutes) })),
      });
      toast("گزارش با موفقیت ویرایش شد");
      onSaved(updated);
    } catch (err) {
      toast(err?.response?.data?.message || "ویرایش گزارش با خطا مواجه شد", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={saving ? undefined : onClose}
      title="ویرایش گزارش کار"
      footer={
        <>
          <button className="btn btn-ghost" disabled={saving} onClick={onClose}>انصراف</button>
          <button className="btn btn-gold" disabled={saving} onClick={submit}><Icon name="check" /> {saving ? "در حال ذخیره..." : "ذخیره تغییرات"}</button>
        </>
      }
    >
      <div className="field"><label>تاریخ</label><input type="date" className="input" value={reportDate} onChange={(e) => setReportDate(e.target.value)} /></div>
      <div className="lessons-head"><h3><Icon name="book" /> دروس</h3></div>
      {lessons.map((l, i) => (
        <LessonRow key={i} index={i} row={l} onChange={(next) => updateLesson(i, next)} onRemove={() => removeLesson(i)} canRemove={lessons.length > 1} />
      ))}
      <div className="add-lesson-btn" onClick={addLesson}><Icon name="plus" /> افزودن درس</div>
      <div className="totals">
        <div className="t"><div className="num">{toFa(totals.min)}</div><div className="lbl">مجموع مطالعه</div></div>
        <div className="t"><div className="num">{toFa(totals.test)}</div><div className="lbl">مجموع تست</div></div>
        <div className="t"><div className="num">{toFa(totals.essay)}</div><div className="lbl">مجموع تشریحی</div></div>
      </div>
      <div style={{ height: 14 }} />
      <div className="field-row">
        <div className="field"><label>تایم خواب</label><input type="time" className="input" value={sleepTime} onChange={(e) => setSleepTime(e.target.value)} /></div>
        <div className="field"><label>تایم بیداری</label><input type="time" className="input" value={wakeTime} onChange={(e) => setWakeTime(e.target.value)} /></div>
      </div>
      <div className="field"><label>میزان استفاده از موبایل</label><input type="text" className="input" placeholder="مثلاً ۲ ساعت" value={screenTime} onChange={(e) => setScreenTime(e.target.value)} /></div>
      <div className="field"><label>مشکلات و نقاط ضعف</label><textarea className="input" value={weakPoints} onChange={(e) => setWeakPoints(e.target.value)} /></div>
      <div className="field"><label>مواردی که نیاز به کمک مشاور دارم</label><textarea className="input" value={needHelp} onChange={(e) => setNeedHelp(e.target.value)} /></div>
    </Modal>
  );
}
