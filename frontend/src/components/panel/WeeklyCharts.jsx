import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Modal from "../Modal";
import { toFa, jalaliMonthName } from "../../utils/toFa";

/* =====================================================================
 *  نمودار خطی عمومی (SVG)
 *  points: [{ label, values: { [seriesKey]: number|null } }]
 *  series: [{ key, color, name }]
 *  interactive=true => با کلیک/لمس/هاور نزدیک‌ترین نقطه انتخاب می‌شه (برای نمودار بزرگ)
 * ===================================================================== */
function LineChart({ points, series, big = false, zeroBased = true, active = null, onActive, maxXLabels = 6 }) {
  const svgRef = useRef(null);
  const W = big ? 480 : 320;
  const H = big ? 260 : 140;
  const padL = big ? 44 : 8;
  const padR = 12;
  const padT = 12;
  const padB = big ? 28 : 22;
  const font = big ? 11 : 8;
  const usableW = W - padL - padR;
  const usableH = H - padT - padB;
  const count = points.length;

  const all = points.flatMap((p) => series.map((s) => p.values[s.key])).filter((v) => v != null);
  let max = Math.max(...all, 1);
  let min = zeroBased ? 0 : Math.min(...all);
  if (!zeroBased) {
    const span = max - min;
    const pad = span > 0 ? span * 0.15 : Math.max(Math.abs(max) * 0.05, 1);
    min -= pad;
    max += pad;
  }
  const range = Math.max(max - min, 1);

  const xAt = (i) => (count <= 1 ? padL + usableW / 2 : padL + (usableW * i) / (count - 1));
  const yAt = (v) => padT + usableH - ((v - min) / range) * usableH;

  // مسیر هر سری؛ جاهایی که مقدار null هست خط قطع می‌شه
  const pathFor = (key) => {
    let d = "";
    let pen = false;
    points.forEach((p, i) => {
      const v = p.values[key];
      if (v == null) { pen = false; return; }
      d += `${pen ? "L" : "M"}${xAt(i)},${yAt(v)} `;
      pen = true;
    });
    return d.trim();
  };

  const step = Math.max(1, Math.ceil(count / maxXLabels));
  const showDots = count <= 40;
  const yTicks = big ? [0, 1, 2, 3, 4].map((t) => min + (range * t) / 4) : [];

  const pickIndex = (clientX) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect || !rect.width) return null;
    const xView = ((clientX - rect.left) / rect.width) * W;
    const ratio = (xView - padL) / usableW;
    return Math.min(count - 1, Math.max(0, Math.round(ratio * (count - 1))));
  };

  const interactive = big && !!onActive;

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${W} ${H}`}
      width="100%"
      style={{ height: "auto", touchAction: interactive ? "pan-y" : undefined, cursor: interactive ? "crosshair" : undefined }}
      onClick={interactive ? (e) => onActive(pickIndex(e.clientX)) : undefined}
      onMouseMove={interactive ? (e) => onActive(pickIndex(e.clientX)) : undefined}
    >
      {big && yTicks.map((t, i) => (
        <g key={i}>
          <line x1={padL} y1={yAt(t)} x2={W - padR} y2={yAt(t)} stroke="var(--surface-b)" strokeWidth="1" strokeDasharray="3 3" />
          <text x={padL - 6} y={yAt(t) + 3} textAnchor="end" fontSize={font} fill="var(--ink-faint)">{toFa(Math.round(t))}</text>
        </g>
      ))}
      <line x1={padL} y1={H - padB} x2={W - padR} y2={H - padB} stroke="var(--surface-b)" strokeWidth="1" />

      {points.map((p, i) => (i % step === 0 ? (
        <text key={`x${i}`} x={xAt(i)} y={H - (big ? 8 : 6)} textAnchor="middle" fontSize={font} fill="var(--ink-faint)">{p.label}</text>
      ) : null))}

      {active != null && points[active] && (
        <line x1={xAt(active)} y1={padT} x2={xAt(active)} y2={H - padB} stroke="var(--ink-faint)" strokeWidth="1" strokeDasharray="3 3" />
      )}

      {series.map((s) => (
        <g key={s.key}>
          <path d={pathFor(s.key)} fill="none" stroke={s.color} strokeWidth={big ? 2.2 : 2} strokeLinecap="round" strokeLinejoin="round" />
          {points.map((p, i) => {
            const v = p.values[s.key];
            if (v == null) return null;
            const isActive = active === i;
            if (!showDots && !isActive) return null;
            return (
              <circle key={i} cx={xAt(i)} cy={yAt(v)} r={isActive ? 5 : big ? 3.5 : 3.5} fill={s.color} stroke="var(--bg2)" strokeWidth="1.5">
                {!big && <title>{p.tip}</title>}
              </circle>
            );
          })}
        </g>
      ))}
    </svg>
  );
}

/* ---------------- ساخت نقطه‌ها برای نمای «۷ روز اخیر» ---------------- */
const dayLabel = (d) => d.weekday.slice(0, 2);

const SERIES_EXAM = [{ key: "score", color: "var(--gold-bright)", name: "تراز" }];
const SERIES_VOLUME = [
  { key: "test", color: "var(--teal)", name: "تست" },
  { key: "essay", color: "var(--violet)", name: "تشریحی" },
];
const SERIES_STUDY = [{ key: "min", color: "var(--blue)", name: "مطالعه (دقیقه)" }];

function examPointsWeekly(examTrend) {
  return (examTrend || [])
    .filter((e) => e.standard_score != null)
    .map((e) => ({ label: e.jalali.slice(5), values: { score: e.standard_score }, tip: `${e.name} — ${e.jalali}: تراز ${toFa(e.standard_score)}` }));
}
const volumePointsWeekly = (days) => days.map((d) => ({
  label: dayLabel(d), values: { test: d.test_count, essay: d.essay_count },
  tip: `${d.weekday} (${d.jalali}): ${toFa(d.test_count)} تست، ${toFa(d.essay_count)} تشریحی`,
}));
const studyPointsWeekly = (days) => days.map((d) => ({
  label: dayLabel(d), values: { min: d.study_minutes },
  tip: `${d.weekday} (${d.jalali}): ${toFa(d.study_minutes)} دقیقه مطالعه`,
}));

/* ---------------- ساخت نقطه‌ها برای نمای «کل بازه» ---------------- */
const GRAN_TITLE = { day: "روزانه", week: "هفتگی (شنبه تا جمعه)", month: "ماهانه" };

function bucketLabel(p, granularity, spanDays) {
  // اگه بازه از یک سال بیشتر شد، سال هم (دو رقم) توی برچسب میاد تا روزها قاطی نشن
  if (granularity === "day" && spanDays > 330) return toFa(p.jalali_from.slice(2));
  if (granularity === "month") return `${jalaliMonthName(p.jalali_month)} ${toFa(String(p.jalali_year).slice(2))}`;
  return toFa(p.jalali_from.slice(5));
}
function bucketTitle(p, granularity) {
  if (granularity === "day") return `${p.weekday} ${toFa(p.jalali_from)}`;
  if (granularity === "week") return `هفته‌ی ${toFa(p.jalali_from)} تا ${toFa(p.jalali_to)}`;
  return `${jalaliMonthName(p.jalali_month)} ${toFa(p.jalali_year)}`;
}
const sumWord = (g) => (g === "day" ? "" : "مجموع ");

function historyPoints(kind, history) {
  const g = history.granularity;
  if (kind === "exam") {
    return history.examTrend.map((e) => ({
      label: toFa(e.jalali.slice(2, 10)),
      values: { score: e.standard_score },
      title: e.name,
      detail: `${toFa(e.jalali)} — تراز ${toFa(e.standard_score)}${e.rank ? ` · رتبه ${toFa(e.rank)}` : ""}`,
    }));
  }
  return history.points.map((p) => {
    const base = { label: bucketLabel(p, g, history.span_days), title: bucketTitle(p, g) };
    if (kind === "volume")
      return { ...base, values: { test: p.test_count, essay: p.essay_count }, detail: `${sumWord(g)}${toFa(p.test_count)} تست، ${toFa(p.essay_count)} تشریحی` };
    const hours = (p.study_minutes / 60).toFixed(1).replace(/\.0$/, "");
    return { ...base, values: { min: p.study_minutes }, detail: `${sumWord(g)}${toFa(p.study_minutes)} دقیقه مطالعه (حدود ${toFa(hours)} ساعت)` };
  });
}

const KINDS = {
  exam: { title: "روند تراز آزمون‌ها", series: SERIES_EXAM, zeroBased: false },
  volume: { title: "حجم تست و تشریحی", series: SERIES_VOLUME, zeroBased: true },
  study: { title: "حجم مطالعه (دقیقه)", series: SERIES_STUDY, zeroBased: true },
};

function Legend({ series }) {
  if (series.length < 2) return null;
  return (
    <div className="wk-legend">
      {series.map((s) => <span key={s.key}><i style={{ background: s.color }} /> {s.name}</span>)}
    </div>
  );
}

/* ---------------- مودال نمودار کل بازه ---------------- */
function HistoryModal({ kind, history, loading, error, onClose }) {
  const [active, setActive] = useState(null);
  const open = !!kind;
  useEffect(() => { setActive(null); }, [kind]);
  const cfg = KINDS[kind] || KINDS.exam;
  const points = history && kind ? historyPoints(kind, history) : [];
  const sel = active != null ? points[active] : null;

  let summary = null;
  if (history && kind) {
    if (kind === "exam") {
      const scores = history.examTrend.map((e) => e.standard_score);
      summary = scores.length ? [`تعداد آزمون: ${toFa(scores.length)}`, `بالاترین تراز: ${toFa(Math.max(...scores))}`, `آخرین تراز: ${toFa(scores[scores.length - 1])}`] : null;
    } else if (kind === "volume") {
      const t = history.points.reduce((s, p) => s + p.test_count, 0);
      const e = history.points.reduce((s, p) => s + p.essay_count, 0);
      summary = [`مجموع تست: ${toFa(t)}`, `مجموع تشریحی: ${toFa(e)}`];
    } else {
      const m = history.points.reduce((s, p) => s + p.study_minutes, 0);
      summary = [`مجموع مطالعه: ${toFa((m / 60).toFixed(1).replace(/\.0$/, ""))} ساعت`];
    }
  }

  return createPortal(
    <Modal open={open} onClose={onClose} title={`${cfg.title} — کل بازه`} className="modal-wide">
      {loading ? (
        <div className="empty-state" style={{ padding: 24 }}>در حال بارگذاری...</div>
      ) : error ? (
        <div className="empty-state" style={{ padding: 24 }}>{error}</div>
      ) : history && kind ? (
        <div className="wk-chart">
          <div className="wk-chart-detail" style={{ textAlign: "start" }}>
            از <b>{toFa(history.jalali_start)}</b> تا امروز ({toFa(history.span_days)} روز)
            {kind !== "exam" && <> · نمایش {GRAN_TITLE[history.granularity]}</>}
          </div>
          {points.length === 0 ? (
            <div className="empty-state" style={{ padding: 20 }}>
              {kind === "exam" ? "هنوز آزمونی با تراز ثبت‌شده برای این دانش‌آموز نیست." : "داده‌ای برای نمایش وجود نداره."}
            </div>
          ) : (
            <>
              <Legend series={cfg.series} />
              <LineChart points={points} series={cfg.series} big zeroBased={cfg.zeroBased} active={active} onActive={setActive} maxXLabels={7} />
              <div className="wk-chart-detail">
                {sel ? (
                  <span><b>{sel.title}</b> — {sel.detail}</span>
                ) : (
                  <span className="hint">روی نمودار بزن (یا موس رو حرکت بده) برای دیدن جزئیات</span>
                )}
              </div>
              {summary && <div className="card-meta" style={{ justifyContent: "center" }}>{summary.map((t) => <span className="pill" key={t}>{t}</span>)}</div>}
            </>
          )}
        </div>
      ) : null}
    </Modal>,
    document.body
  );
}

/* ---------------- کارت قابل‌کلیک هر نمودار ---------------- */
function ChartCard({ title, hint, onOpen, children }) {
  const clickable = !!onOpen;
  return (
    <div
      className={`gcard ${clickable ? "wk-clickable" : ""}`}
      onClick={onOpen}
      role={clickable ? "button" : undefined}
      tabIndex={clickable ? 0 : undefined}
      onKeyDown={clickable ? (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onOpen(); } } : undefined}
    >
      <div className="gcard-head"><h3>{title}</h3><span className="hint">{hint}</span></div>
      {children}
      {clickable && <div className="wk-open-hint">برای دیدن نمودار کل بازه کلیک کن</div>}
    </div>
  );
}

/* هر سه نمودار (خطی)، آماده برای جای‌گذاری در تب نمای‌کلی یا داشبورد.
   fetchHistory (اختیاری): تابعی که آمار کل بازه رو برمی‌گردونه؛ با کلیک روی نمودار صدا زده می‌شه. */
export default function WeeklyCharts({ stats, loading, fetchHistory }) {
  const [openKind, setOpenKind] = useState(null);
  const [history, setHistory] = useState(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState(null);

  if (loading) return <div className="empty-state">در حال بارگذاری نمودارها...</div>;
  if (!stats) return null;

  const open = (kind) => {
    setOpenKind(kind);
    if (history || historyLoading || !fetchHistory) return;
    setHistoryLoading(true);
    setHistoryError(null);
    fetchHistory()
      .then(setHistory)
      .catch((err) => setHistoryError(err?.response?.data?.message || "دریافت نمودار کل بازه با خطا مواجه شد."))
      .finally(() => setHistoryLoading(false));
  };
  const opener = (kind) => (fetchHistory ? () => open(kind) : undefined);

  const examPts = examPointsWeekly(stats.examTrend);

  return (
    <>
      <div className="wk-charts-grid">
        <ChartCard title="روند تراز آزمون‌ها" hint="۷ روز اخیر" onOpen={opener("exam")}>
          {examPts.length === 0 ? (
            <div className="empty-state" style={{ padding: 20 }}>این هفته آزمونی برای تحلیل ثبت نشده.</div>
          ) : (
            <div className="wk-chart"><LineChart points={examPts} series={SERIES_EXAM} zeroBased={false} /></div>
          )}
        </ChartCard>
        <ChartCard title="حجم تست و تشریحی" hint="۷ روز اخیر" onOpen={opener("volume")}>
          <div className="wk-chart">
            <Legend series={SERIES_VOLUME} />
            <LineChart points={volumePointsWeekly(stats.days)} series={SERIES_VOLUME} />
          </div>
        </ChartCard>
        <ChartCard title="حجم مطالعه (دقیقه)" hint="۷ روز اخیر" onOpen={opener("study")}>
          <div className="wk-chart"><LineChart points={studyPointsWeekly(stats.days)} series={SERIES_STUDY} /></div>
        </ChartCard>
      </div>
      {fetchHistory && (
        <HistoryModal
          kind={openKind}
          history={history}
          loading={historyLoading}
          error={historyError}
          onClose={() => setOpenKind(null)}
        />
      )}
    </>
  );
}
