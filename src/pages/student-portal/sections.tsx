import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { FileDown, CheckCircle2, Clock, Lock, ExternalLink, ChevronDown, ChevronRight, X, Circle } from "lucide-react";
import studentPortal, { isSuspended, type Homework, type QuizItem, type ReportCard, type TermReportCard, type QuizQuestion, type QuizAttempt, type Timetable, type TimetablePeriod, type SyllabusCoverage } from "../../services/studentPortal.service";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const fmtDate = (d?: string | null) => { if (!d) return ""; const x = new Date(d); return isNaN(x.getTime()) ? "" : `${x.getDate()} ${MONTHS[x.getMonth()]} ${x.getFullYear()}`; };
export const Empty = ({ text }: { text: string }) => <p className="text-sm text-slate-500 py-4 text-center">{text}</p>;
const Loading = () => <p className="text-sm text-slate-400 py-6 text-center">Loading…</p>;
const Failed = () => <p className="text-sm text-red-600 py-6 text-center">Couldn't load this. Check your connection and try again.</p>;
const SuspendedNote = () => <p className="text-sm text-amber-800 bg-amber-50 rounded-lg p-3">This isn't available right now. Please contact the school.</p>;
const errText = (e: any, fallback: string) => { const m = e?.response?.data?.message; return Array.isArray(m) ? m.join(", ") : m || fallback; };
const Panel = ({ children }: { children: React.ReactNode }) => <div className="bg-white rounded-xl border border-slate-200">{children}</div>;

export function todayPeriods(tt: Timetable | null): TimetablePeriod[] {
  if (!tt) return [];
  const d = new Date().getDay();
  return tt.periods.filter((p) => p.day === d).sort((a, b) => a.periodNo - b.periodNo);
}

// ── Timetable ───────────────────────────────────────────────────────────────
export function TimetableSection() {
  const q = useQuery({ queryKey: ["sp", "timetable"], queryFn: studentPortal.timetable });
  const [day, setDay] = useState(() => new Date().getDay());
  if (q.isLoading) return <Loading />;
  if (q.isError) return <Failed />;
  const tt = q.data;
  if (!tt || !tt.periods.length) return <Panel><Empty text="Your class timetable hasn't been published yet." /></Panel>;
  const days = (tt.workingDays?.length ? tt.workingDays : [1, 2, 3, 4, 5]).slice().sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
  const shown = days.includes(day) ? day : days[0];
  const periods = tt.periods.filter((p) => p.day === shown).sort((a, b) => a.periodNo - b.periodNo);
  return (
    <div className="space-y-3">
      <div className="flex gap-1 overflow-x-auto no-scrollbar">
        {days.map((d) => (
          <button key={d} onClick={() => setDay(d)} className={`shrink-0 px-3 py-1.5 rounded-full text-sm ${shown === d ? "bg-[#0C447C] text-white" : "bg-white border border-slate-200 text-slate-600"}`}>
            {DAY_NAMES[d].slice(0, 3)}{d === new Date().getDay() ? " · today" : ""}
          </button>
        ))}
      </div>
      <Panel>
        {!periods.length ? <Empty text={`No classes on ${DAY_NAMES[shown]}.`} /> : (
          <ul className="divide-y divide-slate-100">
            {periods.map((p) => (
              <li key={`${p.day}-${p.periodNo}`} className={`px-4 py-3 flex items-center gap-4 ${p.type === "break" ? "bg-slate-50" : ""}`}>
                <div className="w-24 text-xs text-slate-500 tabular-nums">{p.startTime ? `${p.startTime}${p.endTime ? `–${p.endTime}` : ""}` : `Period ${p.periodNo}`}</div>
                <div className="flex-1 min-w-0">
                  <p className={`text-sm ${p.type === "break" ? "text-slate-400" : "font-medium text-slate-800"}`}>{p.type === "break" ? "Break" : p.type === "assembly" ? "Assembly" : p.subject || "Free period"}</p>
                  {p.type !== "break" && <p className="text-xs text-slate-500 truncate">{[p.teacherName, p.roomNo && `Room ${p.roomNo}`].filter(Boolean).join(" · ")}</p>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

// ── Homework ────────────────────────────────────────────────────────────────
function hwState(h: Homework) {
  const s = h.mySubmission;
  if (s?.status === "graded") return { label: `Marked: ${s.grade ?? "-"}/${s.maxGrade || h.totalMarks}`, cls: "bg-emerald-50 text-emerald-700" };
  if (s?.status === "submitted" || s?.status === "late") return { label: s.status === "late" ? "Handed in late" : "Handed in", cls: "bg-blue-50 text-[#0C447C]" };
  if (s?.status === "missed") return { label: "Missed", cls: "bg-red-50 text-red-700" };
  if (h.dueDate && new Date(h.dueDate) < new Date(new Date().toDateString())) return { label: "Overdue", cls: "bg-red-50 text-red-700" };
  return { label: "To do", cls: "bg-amber-50 text-amber-700" };
}

export function HomeworkSection() {
  const q = useQuery({ queryKey: ["sp", "homework"], queryFn: studentPortal.homework });
  const [filter, setFilter] = useState<"todo" | "done" | "all">("todo");
  const [open, setOpen] = useState<Homework | null>(null);
  if (q.isLoading) return <Loading />;
  if (q.isError) return <Failed />;
  const list = (q.data ?? []).filter((h) => {
    const done = !!h.mySubmission && h.mySubmission.status !== "pending";
    return filter === "all" || (filter === "done" ? done : !done);
  });
  return (
    <div className="space-y-3">
      <div className="flex gap-1">
        {([["todo", "To do"], ["done", "Handed in"], ["all", "All"]] as const).map(([v, l]) => (
          <button key={v} onClick={() => setFilter(v)} className={`px-3 py-1.5 rounded-full text-sm ${filter === v ? "bg-[#0C447C] text-white" : "bg-white border border-slate-200 text-slate-600"}`}>{l}</button>
        ))}
      </div>
      <Panel>
        {!list.length ? <Empty text={filter === "todo" ? "Nothing to do right now." : "Nothing here yet."} /> : (
          <ul className="divide-y divide-slate-100">
            {list.map((h) => {
              const st = hwState(h);
              return (
                <li key={h._id}>
                  <button onClick={() => setOpen(h)} className="w-full text-left px-4 py-3 flex items-center gap-3 hover:bg-slate-50">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-800 truncate">{h.title}</p>
                      <p className="text-xs text-slate-500">{h.subject}{h.teacherName ? ` · ${h.teacherName}` : ""}{h.dueDate ? ` · due ${fmtDate(h.dueDate)}` : ""}</p>
                    </div>
                    <span className={`text-[11px] font-medium rounded-full px-2 py-0.5 whitespace-nowrap ${st.cls}`}>{st.label}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
      {open && <HomeworkDialog h={open} onClose={() => setOpen(null)} />}
    </div>
  );
}

function HomeworkDialog({ h, onClose }: { h: Homework; onClose: () => void }) {
  const qc = useQueryClient();
  const sub = h.mySubmission;
  const canSubmit = !!sub && sub.status !== "graded" && sub.status !== "missed";
  const [text, setText] = useState(sub?.textResponse || "");
  const submit = useMutation({
    mutationFn: () => studentPortal.submitHomework(h._id, text.trim()),
    onSuccess: (r) => { toast.success(r.status === "late" ? "Handed in (late)" : "Handed in"); qc.invalidateQueries({ queryKey: ["sp", "homework"] }); onClose(); },
    onError: (e) => toast.error(errText(e, "Couldn't hand this in")),
  });
  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-end sm:items-center justify-center sm:p-4">
      <div className="bg-white rounded-t-2xl sm:rounded-xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-5 space-y-3">
        <div className="flex items-start gap-3">
          <div className="flex-1"><p className="font-semibold text-slate-800">{h.title}</p><p className="text-xs text-slate-500">{h.subject}{h.dueDate ? ` · due ${fmtDate(h.dueDate)}` : ""}{h.totalMarks ? ` · ${h.totalMarks} marks` : ""}</p></div>
          <button onClick={onClose} title="Close"><X size={18} className="text-slate-400" /></button>
        </div>
        {h.description && <p className="text-sm text-slate-700 whitespace-pre-wrap">{h.description}</p>}
        {h.instructions && <p className="text-sm text-slate-600 whitespace-pre-wrap bg-slate-50 rounded-lg p-3">{h.instructions}</p>}
        {sub?.status === "graded" && (
          <div className="bg-emerald-50 rounded-lg p-3 text-sm"><p className="font-semibold text-emerald-800">Marks: {sub.grade ?? "-"} / {sub.maxGrade || h.totalMarks}</p>{sub.feedback && <p className="text-emerald-900 mt-1 whitespace-pre-wrap">{sub.feedback}</p>}</div>
        )}
        {canSubmit ? (
          <>
            <label className="block text-xs font-semibold text-slate-600">Your answer</label>
            <textarea aria-label="Your answer" value={text} onChange={(e) => setText(e.target.value)} rows={6} className="w-full border border-slate-200 rounded-lg p-3 text-sm" placeholder="Type your answer here" />
            <button onClick={() => submit.mutate()} disabled={!text.trim() || submit.isPending} className="w-full py-2.5 text-sm font-medium bg-[#0C447C] text-white rounded-lg disabled:opacity-50">
              {submit.isPending ? "Handing in…" : sub?.submittedAt ? "Hand in again" : "Hand in"}
            </button>
          </>
        ) : !sub ? <p className="text-xs text-slate-500">Your teacher hasn't opened online hand-in for this one. Hand it in in class.</p> : null}
      </div>
    </div>
  );
}

// ── Results ─────────────────────────────────────────────────────────────────
export function ResultsSection() {
  const cards = useQuery({ queryKey: ["sp", "results"], queryFn: studentPortal.results });
  const terms = useQuery({ queryKey: ["sp", "terms"], queryFn: studentPortal.termReports });
  const [open, setOpen] = useState<string | null>(null);
  const pdf = useMutation({
    mutationFn: (id: string) => studentPortal.resultPdf(id),
    onSuccess: (blob) => { const url = URL.createObjectURL(blob); window.open(url, "_blank"); setTimeout(() => URL.revokeObjectURL(url), 60000); },
    onError: () => toast.error("Couldn't open the report card"),
  });
  if (cards.isLoading || terms.isLoading) return <Loading />;
  if (cards.isError) return <Failed />;
  if (isSuspended(cards.data)) return <SuspendedNote />;
  const list: ReportCard[] = (cards.data as ReportCard[] | undefined) ?? [];
  const termList: TermReportCard[] = isSuspended(terms.data) ? [] : ((terms.data as TermReportCard[] | undefined) ?? []);
  if (!list.length && !termList.length) return <Panel><Empty text="No results have been published yet." /></Panel>;
  return (
    <div className="space-y-4">
      {termList.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Term reports</h3>
          {termList.map((t) => (
            <Panel key={t._id}>
              <div className="p-4 flex items-center gap-4">
                <div className="flex-1"><p className="font-medium text-slate-800">{t.term}</p><p className="text-xs text-slate-500">{t.academicYear}{t.strongestSubject ? ` · Strongest: ${t.strongestSubject}` : ""}</p></div>
                <div className="text-right">
                  {t.overallPercentage != null && <p className="text-xl font-bold text-[#0C447C]">{t.overallPercentage}%</p>}
                  <p className="text-xs text-slate-500">{[t.overallGrade && `Grade ${t.overallGrade}`, t.classPosition && `Position ${t.classPosition}${t.totalStudents ? `/${t.totalStudents}` : ""}`].filter(Boolean).join(" · ")}</p>
                </div>
              </div>
              {(t.classTeacherRemarks || t.principalRemarks) && <p className="px-4 pb-4 text-xs text-slate-600 italic">"{t.classTeacherRemarks || t.principalRemarks}"</p>}
            </Panel>
          ))}
        </div>
      )}
      {list.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Exams</h3>
          {list.map((c) => (
            <Panel key={c._id}>
              <button onClick={() => setOpen(open === c._id ? null : c._id)} className="w-full text-left p-4 flex items-center gap-3">
                {open === c._id ? <ChevronDown size={16} className="text-slate-400" /> : <ChevronRight size={16} className="text-slate-400" />}
                <div className="flex-1 min-w-0"><p className="font-medium text-slate-800 truncate">{c.assessmentTitle}</p><p className="text-xs text-slate-500">{[c.term, c.academicYear, fmtDate(c.publishedAt)].filter(Boolean).join(" · ")}</p></div>
                <div className="text-right">
                  {c.overallPercentage != null && <p className="text-lg font-bold text-[#0C447C]">{c.overallPercentage}%</p>}
                  {c.overallResult && <p className={`text-xs font-medium ${c.overallResult === "pass" ? "text-emerald-600" : "text-red-600"}`}>{c.overallResult === "pass" ? "Pass" : "Fail"}{c.overallGrade ? ` · ${c.overallGrade}` : ""}</p>}
                </div>
              </button>
              {open === c._id && (
                <div className="px-4 pb-4">
                  {c.subjects?.length ? (
                    <table className="w-full text-sm mb-3">
                      <thead><tr className="text-left text-xs text-slate-500"><th className="py-1 font-medium">Subject</th><th className="py-1 font-medium text-right">Marks</th><th className="py-1 font-medium text-right">Grade</th></tr></thead>
                      <tbody>{c.subjects.map((s, i) => (
                        <tr key={i} className="border-t border-slate-100"><td className="py-1.5">{s.subject}</td><td className="py-1.5 text-right tabular-nums">{s.obtainedMarks ?? "-"}{s.totalMarks ? ` / ${s.totalMarks}` : ""}</td><td className="py-1.5 text-right">{s.grade ?? ""}</td></tr>
                      ))}</tbody>
                    </table>
                  ) : null}
                  {c.classTeacherRemarks && <p className="text-xs text-slate-600 italic mb-3">"{c.classTeacherRemarks}"</p>}
                  <button onClick={() => pdf.mutate(c._id)} disabled={pdf.isPending} className="inline-flex items-center gap-1.5 text-sm text-[#0C447C] font-medium"><FileDown size={15} />{pdf.isPending ? "Opening…" : "Report card (PDF)"}</button>
                </div>
              )}
            </Panel>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Quizzes ─────────────────────────────────────────────────────────────────
export function QuizzesSection() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["sp", "quizzes"], queryFn: studentPortal.quizzes });
  const [running, setRunning] = useState<{ attempt: QuizAttempt; questions: QuizQuestion[] } | null>(null);
  const [done, setDone] = useState<QuizAttempt | null>(null);
  const start = useMutation({
    mutationFn: (x: QuizItem) => studentPortal.startQuiz(x.assessmentId, x.subject),
    onSuccess: (r) => { if (isSuspended(r)) toast.error("Quizzes aren't available right now"); else { setDone(null); setRunning(r); } },
    onError: (e) => toast.error(errText(e, "Couldn't start the quiz")),
  });
  if (running) return <QuizRunner data={running} onExit={() => setRunning(null)} onDone={(a) => { setRunning(null); setDone(a); qc.invalidateQueries({ queryKey: ["sp", "quizzes"] }); }} />;
  if (q.isLoading) return <Loading />;
  if (q.isError) return <Failed />;
  if (isSuspended(q.data)) return <SuspendedNote />;
  const list: QuizItem[] = (q.data as QuizItem[] | undefined) ?? [];
  return (
    <div className="space-y-3">
      {done && (
        <div className="bg-emerald-50 border border-emerald-100 rounded-xl p-4 text-sm">
          <p className="font-semibold text-emerald-800">Submitted: {done.assessmentTitle}</p>
          <p className="text-emerald-900">{done.status === "graded" ? `You scored ${done.obtainedMarks} / ${done.totalMarks}.` : "Your teacher will mark the written answers and your score will show here."}</p>
        </div>
      )}
      <Panel>
        {!list.length ? <Empty text="No quizzes for your class right now." /> : (
          <ul className="divide-y divide-slate-100">
            {list.map((x) => {
              const left = x.attemptsAllowed - x.attemptsUsed;
              const inProgress = x.latestAttempt?.status === "in_progress";
              return (
                <li key={x.assessmentId + x.subject} className="px-4 py-3 flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-800 truncate">{x.assessmentTitle}</p>
                    <p className="text-xs text-slate-500">{x.subject} · {x.totalMarks} marks · {left > 0 ? `${left} attempt${left === 1 ? "" : "s"} left` : "No attempts left"}</p>
                    {x.latestAttempt && x.latestAttempt.status !== "in_progress" && (
                      <p className="text-xs mt-0.5">{x.latestAttempt.status === "graded" ? <span className="text-emerald-700">Last score: {x.latestAttempt.obtainedMarks}/{x.totalMarks}</span> : <span className="text-[#0C447C]">Waiting for your teacher to mark</span>}</p>
                    )}
                  </div>
                  {(inProgress || left > 0) && (
                    <button onClick={() => start.mutate(x)} disabled={start.isPending} className="text-sm font-medium text-white bg-[#0C447C] rounded-lg px-3 py-1.5 disabled:opacity-50">{inProgress ? "Continue" : x.attemptsUsed ? "Try again" : "Start"}</button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
    </div>
  );
}

function QuizRunner({ data, onExit, onDone }: { data: { attempt: QuizAttempt; questions: QuizQuestion[] }; onExit: () => void; onDone: (a: QuizAttempt) => void }) {
  const [answers, setAnswers] = useState<Record<string, { selectedOptionIndex?: number; textAnswer?: string }>>({});
  const answered = data.questions.filter((q) => { const a = answers[q._id]; return a && (a.selectedOptionIndex !== undefined || (a.textAnswer ?? "").trim()); }).length;
  const submit = useMutation({
    mutationFn: () => studentPortal.submitQuiz(data.attempt._id, data.questions.map((q) => ({ questionId: q._id, ...answers[q._id] }))),
    onSuccess: (r) => { if (isSuspended(r)) toast.error("Quizzes aren't available right now"); else onDone(r); },
    onError: (e) => toast.error(errText(e, "Couldn't submit")),
  });
  const set = (id: string, v: { selectedOptionIndex?: number; textAnswer?: string }) => setAnswers((a) => ({ ...a, [id]: v }));
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        <button onClick={onExit} className="text-sm text-slate-500 hover:text-slate-800">← Back</button>
        <p className="font-semibold text-slate-800 flex-1 truncate">{data.attempt.assessmentTitle} · {data.attempt.subject}</p>
        <span className="text-xs text-slate-500">{answered}/{data.questions.length} answered</span>
      </div>
      {data.questions.map((q, i) => (
        <Panel key={q._id}>
          <div className="p-4 space-y-3">
            <p className="text-sm text-slate-800"><span className="font-semibold">Q{i + 1}.</span> {q.questionText}{q.marks ? <span className="text-xs text-slate-400"> ({q.marks} mark{q.marks === 1 ? "" : "s"})</span> : null}</p>
            {q.questionImage && <img src={q.questionImage} alt="" className="max-h-56 rounded-lg border border-slate-100" />}
            {q.type === "mcq" ? (
              <div className="space-y-1.5">{(q.options || []).map((o, oi) => (
                <label key={oi} className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm cursor-pointer ${answers[q._id]?.selectedOptionIndex === oi ? "border-[#0C447C] bg-blue-50" : "border-slate-200"}`}>
                  <input type="radio" name={q._id} checked={answers[q._id]?.selectedOptionIndex === oi} onChange={() => set(q._id, { selectedOptionIndex: oi })} />{o.text}
                </label>
              ))}</div>
            ) : q.type === "true_false" ? (
              <div className="flex gap-2">{["True", "False"].map((v) => (
                <label key={v} className={`flex-1 text-center rounded-lg border px-3 py-2 text-sm cursor-pointer ${answers[q._id]?.textAnswer === v ? "border-[#0C447C] bg-blue-50" : "border-slate-200"}`}>
                  <input type="radio" className="sr-only" name={q._id} checked={answers[q._id]?.textAnswer === v} onChange={() => set(q._id, { textAnswer: v })} />{v}
                </label>
              ))}</div>
            ) : (
              <textarea aria-label={`Answer to question ${i + 1}`} rows={q.type === "long" ? 5 : 2} value={answers[q._id]?.textAnswer || ""} onChange={(e) => set(q._id, { textAnswer: e.target.value })} className="w-full border border-slate-200 rounded-lg p-2.5 text-sm" placeholder="Your answer" />
            )}
          </div>
        </Panel>
      ))}
      <button onClick={() => { if (answered < data.questions.length && !window.confirm(`You've answered ${answered} of ${data.questions.length}. Submit anyway?`)) return; submit.mutate(); }}
        disabled={submit.isPending} className="w-full py-3 text-sm font-semibold bg-[#0C447C] text-white rounded-xl disabled:opacity-50">{submit.isPending ? "Submitting…" : "Submit quiz"}</button>
    </div>
  );
}

// ── Courses ─────────────────────────────────────────────────────────────────
// ── Syllabus (what's been covered in class) ─────────────────────────────────
const TRACK: Record<SyllabusCoverage["trackStatus"], [string, string, string]> = {
  completed: ["Completed", "bg-blue-50 text-blue-700", "bg-blue-500"],
  on_track: ["On track", "bg-emerald-50 text-emerald-700", "bg-emerald-500"],
  behind: ["Behind", "bg-red-50 text-red-700", "bg-red-500"],
  not_started: ["Not started", "bg-slate-100 text-slate-600", "bg-slate-300"],
};
const pages = (t: { pageFrom: number | null; pageTo: number | null }) =>
  t.pageFrom ? (t.pageTo && t.pageTo !== t.pageFrom ? `p. ${t.pageFrom}-${t.pageTo}` : `p. ${t.pageFrom}`) : "";

export function SyllabusSection() {
  const q = useQuery({ queryKey: ["sp", "syllabus"], queryFn: studentPortal.syllabus });
  const [open, setOpen] = useState<string | null>(null);
  if (q.isLoading) return <Loading />;
  if (q.isError) return <Failed />;
  const list = q.data ?? [];
  if (!list.length) return <Panel><Empty text="Your school hasn't published a syllabus for your class yet." /></Panel>;
  return (
    <div className="space-y-3">
      {list.map((s) => {
        const [label, badge, bar] = TRACK[s.trackStatus] ?? TRACK.not_started;
        const isOpen = open === s.syllabusId;
        return (
          <Panel key={s.syllabusId}>
            <button onClick={() => setOpen(isOpen ? null : s.syllabusId)} className="w-full text-left p-4" aria-expanded={isOpen}>
              <div className="flex items-center gap-3">
                {isOpen ? <ChevronDown size={16} className="text-slate-400 shrink-0" /> : <ChevronRight size={16} className="text-slate-400 shrink-0" />}
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-slate-800">{s.subjectName}</p>
                  <p className="text-xs text-slate-500">
                    {[s.teacherName, s.term].filter(Boolean).join(" · ")}{s.teacherName || s.term ? " · " : ""}{s.coveredTopics}/{s.totalTopics} topics covered
                    {s.lastCoveredAt ? ` · last on ${fmtDate(s.lastCoveredAt)}` : ""}
                  </p>
                </div>
                <span className={`text-[11px] font-medium rounded-full px-2 py-0.5 ${badge}`}>{label}</span>
                <span className="text-sm font-semibold text-[#0C447C] w-10 text-right">{s.coveragePct}%</span>
              </div>
              <div className="h-1.5 bg-slate-100 rounded-full mt-2 overflow-hidden"><div className={`h-full ${bar}`} style={{ width: `${s.coveragePct}%` }} /></div>
            </button>
            {isOpen && (
              <div className="px-4 pb-4 space-y-4">
                {s.units.map((u) => (
                  <div key={u.unitNo}>
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-1.5">
                      Unit {u.unitNo}: {u.unitName} <span className="normal-case font-normal text-slate-400">· {u.coveredTopics}/{u.totalTopics}</span>
                    </p>
                    <ul className="space-y-1">
                      {u.topics.map((t) => (
                        <li key={t.topicNo} className="rounded-lg border border-slate-100 px-3 py-2">
                          <div className="flex items-start gap-2 text-sm">
                            {t.isCovered ? <CheckCircle2 size={15} className="text-emerald-600 mt-0.5 shrink-0" /> : <Circle size={15} className="text-slate-300 mt-0.5 shrink-0" />}
                            <span className={`flex-1 min-w-0 ${t.isCovered ? "text-slate-800" : "text-slate-600"}`}>
                              {t.topicName}{pages(t) && <span className="text-xs text-slate-400"> · {pages(t)}</span>}
                            </span>
                            {t.isCovered && t.coveredDate && <span className="text-xs text-slate-400 shrink-0">{fmtDate(t.coveredDate)}</span>}
                          </div>
                          {t.subTopics.length > 0 && (
                            <ul className="mt-1.5 ml-6 space-y-1">
                              {t.subTopics.map((st) => (
                                <li key={st.subTopicNo} className="flex items-center gap-2 text-xs">
                                  {st.isCovered ? <CheckCircle2 size={13} className="text-emerald-600 shrink-0" /> : <Circle size={13} className="text-slate-300 shrink-0" />}
                                  <span className="flex-1 min-w-0 text-slate-600">{st.subTopicName}</span>
                                  {st.isCovered && st.coveredDate && <span className="text-slate-400">{fmtDate(st.coveredDate)}</span>}
                                </li>
                              ))}
                            </ul>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        );
      })}
    </div>
  );
}

export function CoursesSection() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["sp", "courses"], queryFn: studentPortal.courses });
  const [open, setOpen] = useState<string | null>(null);
  const progress = useMutation({
    mutationFn: studentPortal.lessonProgress,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["sp", "courses"] }),
    onError: (e) => toast.error(errText(e, "Couldn't save your progress")),
  });
  if (q.isLoading) return <Loading />;
  if (q.isError) return <Failed />;
  const list = q.data ?? [];
  if (!list.length) return <Panel><Empty text="No online courses for your class yet." /></Panel>;
  return (
    <div className="space-y-3">
      {list.map((c) => (
        <Panel key={c.syllabusId}>
          <button onClick={() => setOpen(open === c.syllabusId ? null : c.syllabusId)} className="w-full text-left p-4">
            <div className="flex items-center gap-3">
              <div className="flex-1 min-w-0"><p className="font-medium text-slate-800">{c.subjectName}</p><p className="text-xs text-slate-500">{[c.teacherName, c.term].filter(Boolean).join(" · ")} · {c.completedLessons}/{c.totalLessons} lessons</p></div>
              <span className="text-sm font-semibold text-[#0C447C]">{c.completionPct}%</span>
            </div>
            <div className="h-1.5 bg-slate-100 rounded-full mt-2 overflow-hidden"><div className="h-full bg-emerald-500" style={{ width: `${c.completionPct}%` }} /></div>
          </button>
          {open === c.syllabusId && (
            <div className="px-4 pb-4 space-y-3">
              {c.units.map((u) => (
                <div key={u.unitNo}>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-1">Unit {u.unitNo}: {u.unitName}</p>
                  {u.topics.map((t) => (
                    <div key={t.topicNo} className="mb-2">
                      <p className="text-sm text-slate-700 mb-1">{t.topicName}</p>
                      <ul className="space-y-1">
                        {t.lessons.map((l) => {
                          const href = l.url || l.fileUrl;
                          const done = l.status === "completed";
                          return (
                            <li key={l.lessonNo} className={`flex items-center gap-2 text-sm rounded-lg border px-3 py-2 ${l.locked ? "border-slate-100 text-slate-400" : "border-slate-200"}`}>
                              {l.locked ? <Lock size={14} /> : done ? <CheckCircle2 size={14} className="text-emerald-600" /> : <Clock size={14} className="text-slate-400" />}
                              <span className="flex-1 min-w-0 truncate" title={l.lockReason}>{l.title}{l.locked && l.lockReason ? <span className="text-xs"> · {l.lockReason}</span> : null}</span>
                              {!l.locked && href && (
                                <a href={href} target="_blank" rel="noopener noreferrer" onClick={() => !done && l.status !== "in_progress" && progress.mutate({ syllabusId: c.syllabusId, unitNo: u.unitNo, topicNo: t.topicNo, lessonNo: l.lessonNo, status: "in_progress" })}
                                  className="inline-flex items-center gap-1 text-xs text-[#0C447C]"><ExternalLink size={12} />Open</a>
                              )}
                              {!l.locked && !done && (
                                <button onClick={() => progress.mutate({ syllabusId: c.syllabusId, unitNo: u.unitNo, topicNo: t.topicNo, lessonNo: l.lessonNo, status: "completed" })} className="text-xs text-emerald-700 font-medium">Mark done</button>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}
        </Panel>
      ))}
    </div>
  );
}

// ── Attendance ──────────────────────────────────────────────────────────────
const ATT_LABEL: Record<string, [string, string]> = {
  present: ["Present", "text-emerald-700"], absent: ["Absent", "text-red-600"], late: ["Late", "text-amber-700"], excused: ["Excused", "text-slate-600"],
  half_day: ["Half day", "text-amber-700"], half_day_am: ["Half day (morning)", "text-amber-700"], half_day_pm: ["Half day (afternoon)", "text-amber-700"],
  on_leave: ["On leave", "text-slate-600"], medical: ["Medical", "text-slate-600"],
};
export function AttendanceSection() {
  const q = useQuery({ queryKey: ["sp", "attendance", "all"], queryFn: () => studentPortal.attendance() });
  const stats = useMemo(() => {
    const r = q.data ?? [];
    const count = (s: string[]) => r.filter((x) => s.includes(x.status)).length;
    const marked = r.filter((x) => x.status !== "on_leave").length;
    const present = count(["present", "late", "half_day", "half_day_am", "half_day_pm"]);
    return { present, absent: count(["absent"]), late: count(["late"]), leave: count(["on_leave", "excused", "medical"]), pct: marked ? Math.round((present / marked) * 100) : null };
  }, [q.data]);
  if (q.isLoading) return <Loading />;
  if (q.isError) return <Failed />;
  const list = q.data ?? [];
  if (!list.length) return <Panel><Empty text="No attendance marked yet." /></Panel>;
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        {[["Attendance", stats.pct === null ? "-" : `${stats.pct}%`], ["Present", stats.present], ["Absent", stats.absent], ["Late", stats.late], ["Leave", stats.leave]].map(([l, v]) => (
          <div key={String(l)} className="bg-white rounded-xl border border-slate-200 p-3"><p className="text-xs text-slate-500">{l}</p><p className="text-xl font-bold text-slate-800">{v}</p></div>
        ))}
      </div>
      <Panel>
        <ul className="divide-y divide-slate-100">
          {list.slice(0, 120).map((a) => {
            const [label, cls] = ATT_LABEL[a.status] ?? [a.status, "text-slate-600"];
            return (
              <li key={a._id} className="px-4 py-2 flex items-center gap-3 text-sm">
                <span className="w-36 text-slate-600">{new Date(a.date).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })}</span>
                <span className={`font-medium ${cls}`}>{label}</span>
                {a.remarks && <span className="text-xs text-slate-500 truncate">{a.remarks}</span>}
              </li>
            );
          })}
        </ul>
      </Panel>
    </div>
  );
}

// ── Notices, calendar and date sheet ───────────────────────────────────────
export function NoticesSection() {
  const qc = useQueryClient();
  const notices = useQuery({ queryKey: ["sp", "circulars"], queryFn: studentPortal.circulars });
  const events = useQuery({ queryKey: ["sp", "events"], queryFn: studentPortal.events });
  const datesheet = useQuery({ queryKey: ["sp", "datesheet"], queryFn: studentPortal.datesheet });
  const ack = useMutation({ mutationFn: studentPortal.acknowledge, onSuccess: () => qc.invalidateQueries({ queryKey: ["sp", "circulars"] }) });
  const startOfToday = new Date(new Date().toDateString());
  const upcoming = (events.data ?? []).filter((e) => new Date(e.endDate || e.startDate) >= startOfToday).slice(0, 15);
  return (
    <div className="space-y-5">
      {(datesheet.data?.length ?? 0) > 0 && (
        <div className="space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Exam date sheet</h3>
          {datesheet.data!.map((d) => (
            <Panel key={d._id}>
              <div className="p-4">
                <p className="font-medium text-slate-800">{d.title}</p>
                <p className="text-xs text-slate-500 mb-2">{fmtDate(d.startDate)}{d.endDate ? ` – ${fmtDate(d.endDate)}` : ""}</p>
                <ul className="text-sm divide-y divide-slate-100">
                  {d.subjects.slice().sort((a, b) => new Date(a.date || d.startDate).getTime() - new Date(b.date || d.startDate).getTime()).map((s) => (
                    <li key={s.subject} className="py-1.5 flex gap-3"><span className="w-32 text-slate-600">{fmtDate(s.date) || "Date to be announced"}</span><span className="flex-1 font-medium text-slate-800">{s.subject}</span><span className="text-xs text-slate-500">{[s.startTime, s.duration && `${s.duration} min`, s.venue].filter(Boolean).join(" · ")}</span></li>
                  ))}
                </ul>
              </div>
            </Panel>
          ))}
        </div>
      )}
      <div className="space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Notices</h3>
        <Panel>
          {notices.isLoading ? <Loading /> : !notices.data?.length ? <Empty text="No notices." /> : (
            <ul className="divide-y divide-slate-100">
              {notices.data.map((n) => (
                <li key={n._id} className="p-4">
                  <div className="flex items-start gap-2"><p className="font-medium text-slate-800 flex-1">{n.title}</p><span className="text-xs text-slate-400 whitespace-nowrap">{fmtDate(n.effectiveDate || n.createdAt)}</span></div>
                  <p className="text-sm text-slate-600 mt-1 whitespace-pre-wrap">{n.body}</p>
                  {n.attachmentUrls?.map((u, i) => <a key={u} href={u} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-[#0C447C] mr-3 mt-2"><ExternalLink size={12} />Attachment {i + 1}</a>)}
                  {n.requiresAcknowledgment && (n.acknowledged
                    ? <p className="text-xs text-emerald-700 mt-2 inline-flex items-center gap-1"><CheckCircle2 size={13} />You've read this</p>
                    : <button onClick={() => ack.mutate(n._id)} className="mt-2 text-xs font-medium text-white bg-[#0C447C] rounded-lg px-3 py-1.5">I've read this</button>)}
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
      <div className="space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Coming up</h3>
        <Panel>
          {events.isLoading ? <Loading /> : !upcoming.length ? <Empty text="Nothing on the calendar." /> : (
            <ul className="divide-y divide-slate-100">
              {upcoming.map((e) => (
                <li key={e._id} className="px-4 py-2.5 flex items-center gap-3 text-sm">
                  <span className="w-28 text-slate-600">{fmtDate(e.startDate)}</span>
                  <span className="flex-1 text-slate-800">{e.title}</span>
                  <span className={`text-[11px] rounded-full px-2 py-0.5 ${e.category === "holiday" ? "bg-emerald-50 text-emerald-700" : e.category === "exam" ? "bg-red-50 text-red-700" : "bg-slate-100 text-slate-600"}`}>{e.category}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
