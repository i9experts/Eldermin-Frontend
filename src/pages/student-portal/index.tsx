import { useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { Home, CalendarDays, BookOpenCheck, Award, HelpCircle, GraduationCap, ListChecks, CalendarCheck, Megaphone, LogOut, KeyRound, X } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import studentPortal, { isSuspended, type Me } from "../../services/studentPortal.service";
import { TimetableSection, HomeworkSection, ResultsSection, QuizzesSection, SyllabusSection, CoursesSection, AttendanceSection, NoticesSection, Empty, fmtDate, todayPeriods } from "./sections";

type Tab = "home" | "timetable" | "homework" | "results" | "quizzes" | "syllabus" | "courses" | "attendance" | "notices";
const TABS: { id: Tab; label: string; icon: any }[] = [
  { id: "home", label: "Home", icon: Home },
  { id: "timetable", label: "Timetable", icon: CalendarDays },
  { id: "homework", label: "Homework", icon: BookOpenCheck },
  { id: "results", label: "Results", icon: Award },
  { id: "quizzes", label: "Quizzes", icon: HelpCircle },
  { id: "syllabus", label: "Syllabus", icon: ListChecks },
  { id: "courses", label: "Courses", icon: GraduationCap },
  { id: "attendance", label: "Attendance", icon: CalendarCheck },
  { id: "notices", label: "Notices", icon: Megaphone },
];

/** The student portal: a student's own timetable, homework, results, quizzes, syllabus, courses, attendance and notices. */
export default function StudentPortalPage() {
  const { user, isLoading, logout } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>(() => (TABS.some((t) => t.id === location.hash.slice(1)) ? (location.hash.slice(1) as Tab) : "home"));
  const [pwOpen, setPwOpen] = useState(false);
  const me = useQuery({ queryKey: ["sp", "me"], queryFn: studentPortal.me, enabled: user?.role === "student", retry: false });
  useEffect(() => { history.replaceState(null, "", `#${tab}`); window.scrollTo(0, 0); }, [tab]);

  if (isLoading) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== "student") return <Navigate to="/dashboard" replace />;

  const signOut = () => { logout(); navigate("/login"); };
  const m = me.data;

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-[#0C447C] text-white">
        <div className="max-w-5xl mx-auto px-4 pt-4 pb-3 flex items-center gap-3">
          <div className="w-11 h-11 rounded-full bg-white/15 flex items-center justify-center text-lg font-bold shrink-0 overflow-hidden">
            {m?.photo ? <img src={m.photo} alt="" className="w-full h-full object-cover" /> : (m?.firstName || user.name || "S").charAt(0)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] uppercase tracking-wide text-white/70 truncate">{m?.school || "Student portal"}</p>
            <p className="font-semibold truncate">{m?.name || user.name}</p>
            {m && <p className="text-xs text-white/80 truncate">{[m.grade && `${m.grade}${m.section ? ` ${m.section}` : ""}`, m.rollNumber && `Roll ${m.rollNumber}`, m.grNo && `ID ${m.grNo}`].filter(Boolean).join(" · ")}</p>}
          </div>
          <button onClick={() => setPwOpen(true)} title="Change password" className="p-2 rounded-lg hover:bg-white/10"><KeyRound size={18} /></button>
          <button onClick={signOut} title="Sign out" className="p-2 rounded-lg hover:bg-white/10"><LogOut size={18} /></button>
        </div>
        <nav aria-label="Student portal" className="max-w-5xl mx-auto px-2 flex gap-1 overflow-x-auto no-scrollbar">
          {TABS.map((t) => (
            <button key={t.id} onClick={() => setTab(t.id)}
              className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-2.5 text-sm border-b-2 ${tab === t.id ? "border-amber-400 text-white font-semibold" : "border-transparent text-white/70 hover:text-white"}`}>
              <t.icon size={15} />{t.label}
            </button>
          ))}
        </nav>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-5">
        {me.isError && <p className="text-sm text-red-600 bg-red-50 rounded-lg p-3 mb-4">Couldn't load your details. If this keeps happening, ask your class teacher to check your login.</p>}
        {tab === "home" && <HomeSection me={m} go={setTab} />}
        {tab === "timetable" && <TimetableSection />}
        {tab === "homework" && <HomeworkSection />}
        {tab === "results" && <ResultsSection />}
        {tab === "quizzes" && <QuizzesSection />}
        {tab === "syllabus" && <SyllabusSection />}
        {tab === "courses" && <CoursesSection />}
        {tab === "attendance" && <AttendanceSection />}
        {tab === "notices" && <NoticesSection />}
      </main>
      {pwOpen && <ChangePassword onClose={() => setPwOpen(false)} />}
    </div>
  );
}

function Card({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="bg-white rounded-xl border border-slate-200 p-4">
      <div className="flex items-center justify-between mb-3"><h2 className="font-semibold text-slate-800 text-sm">{title}</h2>{action}</div>
      {children}
    </section>
  );
}
const More = ({ onClick }: { onClick: () => void }) => <button onClick={onClick} className="text-xs text-[#0C447C] font-medium hover:underline">See all</button>;

function HomeSection({ me, go }: { me?: Me; go: (t: Tab) => void }) {
  const tt = useQuery({ queryKey: ["sp", "timetable"], queryFn: studentPortal.timetable });
  const hw = useQuery({ queryKey: ["sp", "homework"], queryFn: studentPortal.homework });
  const since = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
  const att = useQuery({ queryKey: ["sp", "attendance", since], queryFn: () => studentPortal.attendance(since) });
  const notices = useQuery({ queryKey: ["sp", "circulars"], queryFn: studentPortal.circulars });
  const results = useQuery({ queryKey: ["sp", "results"], queryFn: studentPortal.results });

  const today = todayPeriods(tt.data ?? null);
  const startOfToday = new Date(); startOfToday.setHours(0, 0, 0, 0);
  const due = (hw.data ?? []).filter((h) => !h.mySubmission || h.mySubmission.status === "pending")
    .filter((h) => !h.dueDate || new Date(h.dueDate) >= startOfToday)
    .sort((a, b) => new Date(a.dueDate || 8e15).getTime() - new Date(b.dueDate || 8e15).getTime()).slice(0, 4);
  const marked = (att.data ?? []).filter((a) => a.status !== "on_leave");
  const present = marked.filter((a) => ["present", "late", "half_day", "half_day_am", "half_day_pm"].includes(a.status)).length;
  const pct = marked.length ? Math.round((present / marked.length) * 100) : null;
  const latest = Array.isArray(results.data) ? results.data[0] : undefined;

  return (
    <div className="space-y-4">
      <p className="text-lg font-semibold text-slate-800">Assalamu alaikum{me?.firstName ? `, ${me.firstName}` : ""}!</p>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card title="Today's classes" action={<More onClick={() => go("timetable")} />}>
          {tt.isLoading ? <p className="text-xs text-slate-400">Loading…</p> : !today.length ? <Empty text={tt.data ? "No classes today." : "Your timetable hasn't been published yet."} /> : (
            <ul className="divide-y divide-slate-100">
              {today.map((p) => (
                <li key={p.periodNo} className="py-2 flex items-center gap-3 text-sm">
                  <span className="w-20 text-xs text-slate-500 tabular-nums">{p.startTime || `Period ${p.periodNo}`}</span>
                  <span className={`flex-1 ${p.type === "break" ? "text-slate-400" : "text-slate-800 font-medium"}`}>{p.type === "break" ? "Break" : p.subject || "Free"}</span>
                  <span className="text-xs text-slate-500 truncate">{p.teacherName}{p.roomNo ? ` · ${p.roomNo}` : ""}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Homework due" action={<More onClick={() => go("homework")} />}>
          {hw.isLoading ? <p className="text-xs text-slate-400">Loading…</p> : !due.length ? <Empty text="Nothing due. Well done!" /> : (
            <ul className="divide-y divide-slate-100">
              {due.map((h) => (
                <li key={h._id} className="py-2 text-sm flex items-center gap-3">
                  <span className="flex-1 min-w-0"><span className="font-medium text-slate-800">{h.title}</span><span className="block text-xs text-slate-500">{h.subject}</span></span>
                  <span className="text-xs text-amber-700 whitespace-nowrap">{h.dueDate ? `Due ${fmtDate(h.dueDate)}` : "No due date"}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Attendance (last 30 days)" action={<More onClick={() => go("attendance")} />}>
          {att.isLoading ? <p className="text-xs text-slate-400">Loading…</p> : pct === null ? <Empty text="No attendance marked yet." /> : (
            <div className="flex items-end gap-3">
              <p className={`text-3xl font-bold ${pct >= 90 ? "text-emerald-600" : pct >= 75 ? "text-amber-600" : "text-red-600"}`}>{pct}%</p>
              <p className="text-xs text-slate-500 pb-1">present on {present} of {marked.length} school days</p>
            </div>
          )}
        </Card>
        <Card title="Latest result" action={<More onClick={() => go("results")} />}>
          {results.isLoading ? <p className="text-xs text-slate-400">Loading…</p> : isSuspended(results.data) ? <Empty text="Results aren't available right now. Please contact the school." /> : !latest ? <Empty text="No results published yet." /> : (
            <div className="flex items-center gap-4">
              <div><p className="text-sm font-medium text-slate-800">{latest.assessmentTitle}</p><p className="text-xs text-slate-500">{[latest.term, latest.academicYear].filter(Boolean).join(" · ")}</p></div>
              <div className="ml-auto text-right">
                {latest.overallPercentage != null && <p className="text-2xl font-bold text-[#0C447C]">{latest.overallPercentage}%</p>}
                {latest.overallGrade && <p className="text-xs text-slate-500">Grade {latest.overallGrade}</p>}
              </div>
            </div>
          )}
        </Card>
      </div>
      <Card title="Notices" action={<More onClick={() => go("notices")} />}>
        {notices.isLoading ? <p className="text-xs text-slate-400">Loading…</p> : !notices.data?.length ? <Empty text="No notices." /> : (
          <ul className="divide-y divide-slate-100">
            {notices.data.slice(0, 3).map((n) => (
              <li key={n._id} className="py-2 text-sm"><p className="font-medium text-slate-800">{n.title}</p><p className="text-xs text-slate-500 line-clamp-1">{n.body}</p></li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function ChangePassword({ onClose }: { onClose: () => void }) {
  const [cur, setCur] = useState(""), [next, setNext] = useState(""), [again, setAgain] = useState(""), [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (next.length < 6) return toast.error("Your new password needs at least 6 characters");
    if (next !== again) return toast.error("The two new passwords don't match");
    setBusy(true);
    try { await studentPortal.changePassword(cur, next); toast.success("Password changed"); onClose(); }
    catch (err: any) { toast.error(err?.response?.data?.message || "Couldn't change your password"); }
    finally { setBusy(false); }
  };
  const input = "w-full border border-slate-200 rounded-lg px-3 py-2 text-sm";
  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
      <form onSubmit={submit} className="bg-white rounded-xl w-full max-w-sm p-5 space-y-3">
        <div className="flex items-center justify-between"><p className="font-semibold text-slate-800">Change password</p><button type="button" onClick={onClose} title="Close"><X size={18} className="text-slate-400" /></button></div>
        <input type="password" aria-label="Current password" placeholder="Current password" value={cur} onChange={(e) => setCur(e.target.value)} className={input} required />
        <input type="password" aria-label="New password" placeholder="New password (at least 6 characters)" value={next} onChange={(e) => setNext(e.target.value)} className={input} required />
        <input type="password" aria-label="New password again" placeholder="New password again" value={again} onChange={(e) => setAgain(e.target.value)} className={input} required />
        <button disabled={busy} className="w-full py-2 text-sm bg-[#0C447C] text-white rounded-lg disabled:opacity-50">{busy ? "Saving…" : "Change password"}</button>
      </form>
    </div>
  );
}
