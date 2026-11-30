import { useEffect, useState } from "react";
import Icon from "../Icon";
import Modal from "../Modal";
import ExamSubjectRow from "./ExamSubjectRow";
import { useToast } from "../../context/ToastContext";
import { updateAnalysisExam } from "../../api copy/panel";
import { toNum } from "../../utils/numeric";

const emptySubject = () => ({ subject: "", test_count: "", correct_count: "", wrong_minutes: "" });
const str = (v) => (v == null ? "" : String(v));

// فرم ویرایش یک تحلیل آزمون (همه‌ی فیلدها توی یک مودال)
export default function ExamAnalysisEditModal({ open, analysis, onClose, onSaved }) {
  const toast = useToast();
  const [name, setName] = useState("");
  const [organizer, setOrganizer] = useState("");
  const [testDate, setTestDate] = useState("");
  const [rank, setRank] = useState("");
  const [standardScore, setStandardScore] = useState("");
  const [subjects, setSubjects] = useState([emptySubject()]);
  const [weakPoints, setWeakPoints] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || !analysis) return;
    setName(str(analysis.name));
    setOrganizer(str(analysis.organizer));
    setTestDate(str(analysis.test_date).slice(0, 10));
    setRank(str(analysis.rank));
    setStandardScore(str(analysis.standard_score));
    setWeakPoints(str(analysis.weak_points));
    setNotes(str(analysis.notes));
    const ss = (analysis.lessons || []).map((l) => ({
      subject: l.subject,
      test_count: str(l.test_count),
      correct_count: str(l.correct_count),
      wrong_minutes: str(l.wrong_minutes),
    }));
    setSubjects(ss.length ? ss : [emptySubject()]);
  }, [open, analysis]);

  const updateSubject = (i, next) => setSubjects((ss) => ss.map((s, idx) => (idx === i ? next : s)));
  const removeSubject = (i) => setSubjects((ss) => ss.filter((_, idx) => idx !== i));
  const addSubject = () => setSubjects((ss) => [...ss, emptySubject()]);

  const submit = async () => {
    if (!(name.trim() && organizer.trim() && testDate)) return toast("نام، برگزارکننده و تاریخ آزمون الزامیه", "error");
    if (!subjects.some((s) => s.subject !== "")) return toast("حداقل یک درس انتخاب کن", "error");
    if (!weakPoints.trim()) return toast("مهم‌ترین ضعف رو وارد کن", "error");

    setSaving(true);
    try {
      const updated = await updateAnalysisExam(analysis.id, {
        name: name.trim(),
        organizer: organizer.trim(),
        test_date: testDate,
        rank: rank ? Number(rank) : null,
        standard_score: standardScore ? Number(standardScore) : null,
        weak_points: weakPoints.trim(),
        notes: notes.trim() || null,
        lessons: subjects
          .filter((s) => s.subject !== "")
          .map((s) => ({ ...s, test_count: toNum(s.test_count), correct_count: toNum(s.correct_count), wrong_minutes: toNum(s.wrong_minutes) })),
      });
      toast("تحلیل آزمون با موفقیت ویرایش شد");
      onSaved(updated);
    } catch (err) {
      toast(err?.response?.data?.message || "ویرایش تحلیل آزمون با خطا مواجه شد", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={saving ? undefined : onClose}
      title="ویرایش تحلیل آزمون"
      footer={
        <>
          <button className="btn btn-ghost" disabled={saving} onClick={onClose}>انصراف</button>
          <button className="btn btn-gold" disabled={saving} onClick={submit}><Icon name="check" /> {saving ? "در حال ذخیره..." : "ذخیره تغییرات"}</button>
        </>
      }
    >
      <div className="field"><label>نام آزمون</label><input type="text" className="input" value={name} onChange={(e) => setName(e.target.value)} /></div>
      <div className="field-row">
        <div className="field"><label>برگزار کننده</label><input type="text" className="input" value={organizer} onChange={(e) => setOrganizer(e.target.value)} /></div>
        <div className="field"><label>تاریخ آزمون</label><input type="date" className="input" value={testDate} onChange={(e) => setTestDate(e.target.value)} /></div>
      </div>
      <div className="field-row">
        <div className="field"><label>رتبه در آزمون</label><input type="number" min="0" className="input" value={rank} onChange={(e) => setRank(e.target.value)} /></div>
        <div className="field"><label>تراز کل آزمون</label><input type="number" min="0" className="input" value={standardScore} onChange={(e) => setStandardScore(e.target.value)} /></div>
      </div>
      <div className="lessons-head"><h3><Icon name="book" /> دروس این آزمون</h3></div>
      {subjects.map((s, i) => (
        <ExamSubjectRow key={i} index={i} row={s} onChange={(next) => updateSubject(i, next)} onRemove={() => removeSubject(i)} canRemove={subjects.length > 1} />
      ))}
      <div className="add-lesson-btn" onClick={addSubject}><Icon name="plus" /> افزودن درس</div>
      <div style={{ height: 14 }} />
      <div className="field"><label>مهم‌ترین ضعف در آزمون</label><textarea className="input" value={weakPoints} onChange={(e) => setWeakPoints(e.target.value)} /></div>
      <div className="field"><label>پیامی برای مشاور</label><textarea className="input" value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
    </Modal>
  );
}
