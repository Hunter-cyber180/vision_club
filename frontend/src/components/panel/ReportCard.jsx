import { useState } from "react";
import { createPortal } from "react-dom";
import Icon from "../Icon";
import FeedbackSection from "./FeedbackSection";
import DailyReportEditModal from "./DailyReportEditModal";
import ConfirmDeleteModal from "./ConfirmDeleteModal";
import { useToast } from "../../context/ToastContext";
import { deleteDailyReport } from "../../api/panel";
import { ACTIVITY_BADGE, activityLabel } from "../../constants/reportEnums";
import { toFa } from "../../utils/toFa";

// r: رکورد واقعی DailyReport از بکند (به همراه include لیست lessons)
// canFeedback: فقط مشاور/ادمین (توی صفحه‌ی جزئیات دانش‌آموز) — دانش‌آموز بازخوردها رو فقط می‌بینه
// editable: دکمه‌های ویرایش/حذف (فقط پنل خودِ دانش‌آموز) — با onChanged(updated) و onDeleted(id)
export default function ReportCard({ r, canFeedback = false, editable = false, onChanged, onDeleted }) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [fbCount, setFbCount] = useState((r.feedbacks || []).length);
  const lessons = r.lessons || [];
  const totalMin = lessons.reduce((s, l) => s + (l.study_minutes || 0), 0);
  const totalTest = lessons.reduce((s, l) => s + (l.test_count || 0), 0);
  const totalEssay = lessons.reduce((s, l) => s + (l.essay_count || 0), 0);
  const subjNames = lessons.map((l) => l.subject).join("، ");
  const dateStr = new Date(r.report_date).toLocaleDateString("fa-IR");

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await deleteDailyReport(r.id);
      toast("گزارش حذف شد");
      setDeleteOpen(false);
      onDeleted?.(r.id);
    } catch (err) {
      toast(err?.response?.data?.message || "حذف گزارش با خطا مواجه شد", "error");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className={`glass rep-card fade-in ${open ? "open" : ""}`}>
      <div className="rep-card-head" onClick={() => setOpen((v) => !v)}>
        <div className="rht">
          <div className="rep-date"><Icon name="calendar" /> {dateStr}</div>
          <h3 style={{ marginBottom: 0 }}>گزارش کار روزانه</h3>
          <div className="rep-summary">{subjNames || "—"}</div>
          {fbCount > 0 && <span className="badge badge-teal" style={{ marginTop: 6 }}><Icon name="chat" /> بازخورد دارد</span>}
        </div>
        <span className="chev-ico"><Icon name="chev" /></span>
      </div>
      <div className="rep-details"><div className="rep-details-inner">
        <div className="rep-lessons">
          {lessons.map((l) => (
            <div className="rep-lesson-row" key={l.id}>
              <span className="l-name">{l.subject}</span>
              <span className="tag">{toFa(l.test_count)} تست</span>
              <span className="tag">{toFa(l.essay_count)} تشریحی</span>
              <span className="tag">{toFa(l.study_minutes)} دقیقه</span>
              <span className={`badge ${ACTIVITY_BADGE[l.activity_type] || "badge-gray"}`}>{activityLabel(l.activity_type)}</span>
              {l.topic && <div className="rep-topic"><b>سرفصل:</b> {l.topic}</div>}
            </div>
          ))}
        </div>
        <div className="card-meta">
          <span className="pill">مجموع مطالعه: {toFa(totalMin)} دقیقه</span>
          <span className="pill">مجموع تست: {toFa(totalTest)}</span>
          <span className="pill">مجموع تشریحی: {toFa(totalEssay)}</span>
        </div>
        <div className="rep-meta-row">
          {r.sleep_time && <span className="tag"><Icon name="clock2" /> خواب: {r.sleep_time}</span>}
          {r.wake_time && <span className="tag"><Icon name="clock2" /> بیداری: {r.wake_time}</span>}
          {r.screen_time && <span className="tag"><Icon name="device" /> موبایل: {r.screen_time}</span>}
        </div>
        <div className="rep-note"><b>نقاط ضعف:</b> {r.weak_points || "—"}</div>
        {r.need_help && <div className="rep-note"><b>نیاز به کمک مشاور:</b> {r.need_help}</div>}
        <FeedbackSection targetType="daily_report" targetId={r.id} initial={r.feedbacks || []} canWrite={canFeedback} onCountChange={setFbCount} />
        {editable && (
          <div className="rep-actions">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditOpen(true)}><Icon name="edit" /> ویرایش</button>
            <button type="button" className="btn btn-danger btn-sm" onClick={() => setDeleteOpen(true)}><Icon name="trashBin" /> حذف</button>
          </div>
        )}
      </div></div>
      {editable && createPortal(
        <>
          <DailyReportEditModal open={editOpen} report={r} onClose={() => setEditOpen(false)} onSaved={(updated) => { setEditOpen(false); onChanged?.(updated); }} />
          <ConfirmDeleteModal open={deleteOpen} busy={deleting} title="حذف گزارش کار" text={<>آیا از حذف گزارش <b>{dateStr}</b> مطمئنی؟</>} onClose={() => setDeleteOpen(false)} onConfirm={confirmDelete} />
        </>,
        document.body // مودال‌ها بیرون از کارت رندر می‌شن تا انیمیشن/blur کارت، position:fixed اونا رو خراب نکنه
      )}
    </div>
  );
}
