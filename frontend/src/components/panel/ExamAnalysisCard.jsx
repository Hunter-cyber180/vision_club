import { useState } from "react";
import { createPortal } from "react-dom";
import Icon from "../Icon";
import FeedbackSection from "./FeedbackSection";
import ExamAnalysisEditModal from "./ExamAnalysisEditModal";
import ConfirmDeleteModal from "./ConfirmDeleteModal";
import { useToast } from "../../context/ToastContext";
import { deleteAnalysisExam } from "../../api copy/panel";
import { toFa } from "../../utils/toFa";

// a: رکورد واقعی AnalysisExam از بکند (به همراه include لیست lessons)
// canFeedback: فقط مشاور/ادمین (توی صفحه‌ی جزئیات دانش‌آموز) — دانش‌آموز بازخوردها رو فقط می‌بینه
// editable: دکمه‌های ویرایش/حذف (فقط پنل خودِ دانش‌آموز) — با onChanged(updated) و onDeleted(id)
export default function ExamAnalysisCard({ a, canFeedback = false, editable = false, onChanged, onDeleted }) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [fbCount, setFbCount] = useState((a.feedbacks || []).length);
  const subjects = a.lessons || [];
  const totalQ = subjects.reduce((s, x) => s + (x.test_count || 0), 0);
  const totalC = subjects.reduce((s, x) => s + (x.correct_count || 0), 0);
  const totalW = subjects.reduce((s, x) => s + (x.wrong_minutes || 0), 0);
  const subjNames = subjects.map((s) => s.subject).join("، ");
  const dateStr = new Date(a.test_date).toLocaleDateString("fa-IR");

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await deleteAnalysisExam(a.id);
      toast("تحلیل آزمون حذف شد");
      setDeleteOpen(false);
      onDeleted?.(a.id);
    } catch (err) {
      toast(err?.response?.data?.message || "حذف تحلیل آزمون با خطا مواجه شد", "error");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className={`glass rep-card fade-in ${open ? "open" : ""}`}>
      <div className="rep-card-head" onClick={() => setOpen((v) => !v)}>
        <div className="rht">
          <div className="rep-date"><Icon name="calendar" /> {dateStr} · {a.organizer}</div>
          <h3 style={{ marginBottom: 0 }}>{a.name}</h3>
          <div className="rep-summary">{subjNames || "—"}</div>
          {fbCount > 0 && <span className="badge badge-teal" style={{ marginTop: 6 }}><Icon name="chat" /> بازخورد دارد</span>}
        </div>
        <span className="chev-ico"><Icon name="chev" /></span>
      </div>
      <div className="rep-details"><div className="rep-details-inner">
        <div className="rep-lessons">
          {subjects.map((s) => {
            const percent = s.test_count > 0 ? Math.round((s.correct_count / s.test_count) * 100) : 0;
            const tint = percent >= 70 ? "badge-teal" : percent >= 50 ? "badge-gold" : "badge-coral";
            return (
              <div className="rep-lesson-row" key={s.id}>
                <span className="l-name">{s.subject}</span>
                <span className="tag">{toFa(s.test_count)} سوال</span>
                <span className="tag">{toFa(s.correct_count)} صحیح</span>
                <span className="tag">{toFa(s.wrong_minutes)} غلط</span>
                <span className={`badge ${tint}`}>{toFa(percent)}٪</span>
              </div>
            );
          })}
        </div>
        <div className="card-meta">
          {a.rank != null && <span className="pill">رتبه: {toFa(a.rank)}</span>}
          {a.standard_score != null && <span className="pill">تراز کل: {toFa(a.standard_score)}</span>}
          <span className="pill">مجموع سوال: {toFa(totalQ)}</span>
          <span className="pill">صحیح: {toFa(totalC)}</span>
          <span className="pill">غلط: {toFa(totalW)}</span>
        </div>
        <div className="rep-note"><b>مهم‌ترین ضعف:</b> {a.weak_points || "—"}</div>
        {a.notes && <div className="rep-note"><b>پیام برای مشاور:</b> {a.notes}</div>}
        <FeedbackSection targetType="analysis_exam" targetId={a.id} initial={a.feedbacks || []} canWrite={canFeedback} onCountChange={setFbCount} />
        {editable && (
          <div className="rep-actions">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditOpen(true)}><Icon name="edit" /> ویرایش</button>
            <button type="button" className="btn btn-danger btn-sm" onClick={() => setDeleteOpen(true)}><Icon name="trashBin" /> حذف</button>
          </div>
        )}
      </div></div>
      {editable && createPortal(
        <>
          <ExamAnalysisEditModal open={editOpen} analysis={a} onClose={() => setEditOpen(false)} onSaved={(updated) => { setEditOpen(false); onChanged?.(updated); }} />
          <ConfirmDeleteModal open={deleteOpen} busy={deleting} title="حذف تحلیل آزمون" text={<>آیا از حذف تحلیل <b>{a.name}</b> مطمئنی؟</>} onClose={() => setDeleteOpen(false)} onConfirm={confirmDelete} />
        </>,
        document.body // مودال‌ها بیرون از کارت رندر می‌شن تا انیمیشن/blur کارت، position:fixed اونا رو خراب نکنه
      )}
    </div>
  );
}
