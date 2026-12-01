import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { KeyRound, Printer, UserPlus, Ban, CheckCircle2, X } from "lucide-react";
import { Card, Btn } from "./shared";
import { useRealGrades } from "../teaching/tabs/shared";
import studentLogins, { type LoginSlip } from "../../services/studentLogins.service";

const esc = (s: string) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
const errText = (e: any, fallback: string) => { if (e?.response?.status === 403) return "Only school admins can manage student logins."; const m = e?.response?.data?.message; return Array.isArray(m) ? m.join(", ") : m || fallback; };

/** Opens a page of cut-out login slips, two per row, ready to print. */
function printSlips(slips: LoginSlip[]) {
  const w = window.open("", "_blank");
  if (!w) { toast.error("Allow pop-ups to print the slips"); return; }
  const site = `${window.location.origin}/login`;
  const cards = slips.map((s) => `<div class="slip"><p class="h">Eldermin Student Portal</p><p class="n">${esc(s.name)}</p><p class="c">${esc([s.grade + (s.section ? " " + s.section : ""), s.rollNumber && "Roll " + s.rollNumber].filter(Boolean).join(" · "))}</p>
    <table><tr><td>Website</td><td>${esc(site)}</td></tr><tr><td>Choose</td><td><b>Student</b></td></tr><tr><td>School code</td><td><b>${esc(s.schoolCode)}</b></td></tr>
    <tr><td>Student ID</td><td><b>${esc(s.loginId)}</b></td></tr><tr><td>Password</td><td><b class="pw">${esc(s.password)}</b></td></tr></table>
    <p class="f">Keep this safe. Change your password after you sign in (key icon at the top).</p></div>`).join("");
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Student login slips</title><style>
    body{font-family:Arial,Helvetica,sans-serif;margin:10mm;color:#0f172a} .grid{display:grid;grid-template-columns:1fr 1fr;gap:6mm}
    .slip{border:1px dashed #94a3b8;border-radius:6px;padding:4mm 5mm;break-inside:avoid;font-size:11px}
    .h{margin:0;color:#0C447C;font-weight:bold;font-size:10px;text-transform:uppercase;letter-spacing:.04em} .n{margin:2px 0 0;font-size:14px;font-weight:bold} .c{margin:0 0 4px;color:#475569}
    table{border-collapse:collapse;width:100%} td{padding:2px 0;vertical-align:top} td:first-child{color:#64748b;width:32%} .pw{font-family:'Courier New',monospace;font-size:13px;letter-spacing:.05em}
    .f{margin:4px 0 0;color:#64748b;font-size:9.5px} @page{margin:8mm}
  </style></head><body><div class="grid">${cards}</div><script>window.onload=function(){window.print()}</script></body></html>`);
  w.document.close();
}

export default function StudentLoginsTab() {
  const qc = useQueryClient();
  const { data: grades = [] } = useRealGrades();
  const [grade, setGrade] = useState("");
  const [section, setSection] = useState("");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [slips, setSlips] = useState<LoginSlip[] | null>(null);
  const sections: string[] = useMemo(() => ((grades as any[]).find((g) => g.name === grade)?.sections || []).filter((s: any) => s.isActive !== false).map((s: any) => s.name), [grades, grade]);
  const list = useQuery({ queryKey: ["student-logins", grade, section], queryFn: () => studentLogins.list(grade, section), enabled: !!grade, retry: false });
  const rows = list.data?.students ?? [];
  const without = rows.filter((r) => !r.login);
  const refresh = () => qc.invalidateQueries({ queryKey: ["student-logins"] });

  const create = useMutation({
    mutationFn: (ids: string[]) => studentLogins.create(ids),
    onSuccess: (r) => {
      refresh(); setPicked(new Set());
      if (r.created) { toast.success(`${r.created} login${r.created === 1 ? "" : "s"} created. Print the slips now; passwords aren't shown again.`, { duration: 7000 }); setSlips(r.slips); }
      if (r.skipped.length) toast(`${r.skipped.length} skipped: ${[...new Set(r.skipped.map((s) => s.reason))].join(", ")}`, { duration: 7000 });
    },
    onError: (e) => toast.error(errText(e, "Couldn't create the logins")),
  });
  const reset = useMutation({
    mutationFn: studentLogins.reset,
    onSuccess: (slip) => { toast.success(`New password for ${slip.name}`); setSlips([slip]); },
    onError: (e) => toast.error(errText(e, "Couldn't reset the password")),
  });
  const toggle = useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) => studentLogins.setActive(id, active),
    onSuccess: (_r, v) => { toast.success(v.active ? "Login turned on" : "Login turned off, and the student is signed out"); refresh(); },
    onError: (e) => toast.error(errText(e, "Couldn't change the login")),
  });

  if ((list.error as any)?.response?.status === 403) return <Card className="p-8 text-center text-sm text-slate-500">Only school admins can manage student logins.</Card>;
  const pickable = without.map((r) => r.studentId);
  const allPicked = pickable.length > 0 && pickable.every((id) => picked.has(id));
  const sel = "border border-slate-200 rounded-lg px-3 py-2 text-sm bg-white";

  return (
    <div className="max-w-5xl space-y-5">
      <div>
        <h2 className="text-lg font-semibold text-slate-800">Student Logins</h2>
        <p className="text-sm text-slate-500">Give students their own sign-in to the student portal: timetable, homework, results, quizzes, courses, attendance and notices. Students sign in with the school code and their GR number, so no email is needed.</p>
      </div>
      <Card className="p-5">
        <div className="flex flex-wrap items-end gap-3">
          <label className="block"><span className="text-xs font-semibold text-slate-600">Class</span>
            <select aria-label="Class" value={grade} onChange={(e) => { setGrade(e.target.value); setSection(""); setPicked(new Set()); }} className={`mt-1 block ${sel} min-w-[10rem]`}>
              <option value="">Choose a class</option>
              {(grades as any[]).map((g) => <option key={g._id} value={g.name}>{g.name}</option>)}
            </select>
          </label>
          {sections.length > 0 && (
            <label className="block"><span className="text-xs font-semibold text-slate-600">Section</span>
              <select aria-label="Section" value={section} onChange={(e) => { setSection(e.target.value); setPicked(new Set()); }} className={`mt-1 block ${sel}`}>
                <option value="">All sections</option>
                {sections.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </label>
          )}
          {grade && without.length > 0 && (
            <div className="ml-auto flex flex-wrap gap-2">
              {picked.size > 0 && <Btn variant="secondary" onClick={() => create.mutate([...picked])} disabled={create.isPending}><span className="inline-flex items-center gap-1.5"><UserPlus size={14} />Create for {picked.size} selected</span></Btn>}
              <Btn onClick={() => create.mutate(pickable)} disabled={create.isPending}><span className="inline-flex items-center gap-1.5"><UserPlus size={14} />{create.isPending ? "Creating…" : `Create for all ${without.length} without a login`}</span></Btn>
            </div>
          )}
        </div>
        {list.data && <p className="text-xs text-slate-500 mt-3">School code for students: <b className="text-slate-800">{list.data.schoolCode}</b></p>}
      </Card>

      {grade && (
        <Card className="overflow-hidden">
          {list.isLoading ? <p className="p-6 text-sm text-slate-400">Loading…</p> : !rows.length ? <p className="p-6 text-sm text-slate-500">No active students in this class.</p> : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50"><tr className="text-left text-xs text-slate-500">
                  <th className="px-4 py-2 w-8"><input type="checkbox" aria-label="Select all without a login" checked={allPicked} disabled={!pickable.length} onChange={(e) => setPicked(new Set(e.target.checked ? pickable : []))} /></th>
                  <th className="px-2 py-2 font-medium">Roll</th><th className="px-2 py-2 font-medium">Student</th><th className="px-2 py-2 font-medium">GR No.</th>
                  <th className="px-2 py-2 font-medium">Login</th><th className="px-2 py-2 font-medium">Last sign-in</th><th className="px-4 py-2" />
                </tr></thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.studentId} className="border-t border-slate-100">
                      <td className="px-4 py-2">{!r.login && <input type="checkbox" aria-label={`Select ${r.name}`} checked={picked.has(r.studentId)} onChange={(e) => { const n = new Set(picked); if (e.target.checked) n.add(r.studentId); else n.delete(r.studentId); setPicked(n); }} />}</td>
                      <td className="px-2 py-2 text-slate-500">{r.rollNumber}</td>
                      <td className="px-2 py-2 font-medium text-slate-800">{r.name}<span className="block text-xs font-normal text-slate-500">{r.grade}{r.section ? ` ${r.section}` : ""}</span></td>
                      <td className="px-2 py-2 text-slate-600">{r.grNo || <span className="text-amber-700 text-xs">No GR number</span>}</td>
                      <td className="px-2 py-2">{!r.login ? <span className="text-xs text-slate-400">No login</span>
                        : r.login.active ? <span className="inline-flex items-center gap-1 text-xs text-emerald-700"><CheckCircle2 size={13} />{r.login.loginId}</span>
                          : <span className="inline-flex items-center gap-1 text-xs text-red-600"><Ban size={13} />Turned off</span>}</td>
                      <td className="px-2 py-2 text-xs text-slate-500">{r.login?.lastLoginAt ? new Date(r.login.lastLoginAt).toLocaleDateString() : r.login ? "Never" : ""}</td>
                      <td className="px-4 py-2 text-right whitespace-nowrap">
                        {r.login && (
                          <span className="inline-flex gap-3 text-xs">
                            <button onClick={() => window.confirm(`Give ${r.name} a new password? They'll be signed out.`) && reset.mutate(r.studentId)} className="inline-flex items-center gap-1 text-[#0C447C] hover:underline"><KeyRound size={12} />New password</button>
                            <button onClick={() => toggle.mutate({ id: r.studentId, active: !r.login!.active })} className={`hover:underline ${r.login.active ? "text-red-600" : "text-emerald-700"}`}>{r.login.active ? "Turn off" : "Turn on"}</button>
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {slips && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-start justify-center overflow-y-auto py-12 px-4">
          <div className="bg-white rounded-xl w-full max-w-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <p className="font-semibold text-slate-800">{slips.length === 1 ? "New login details" : `${slips.length} new logins`}</p>
              <button onClick={() => window.confirm("Close? These passwords won't be shown again.") && setSlips(null)} title="Close"><X size={18} className="text-slate-400" /></button>
            </div>
            <p className="text-xs text-amber-800 bg-amber-50 rounded-lg p-2.5">Print these now. For safety the passwords are only shown once; you can always give a student a new one later.</p>
            <div className="max-h-80 overflow-y-auto border border-slate-100 rounded-lg">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 sticky top-0"><tr className="text-left text-xs text-slate-500"><th className="px-3 py-2 font-medium">Student</th><th className="px-3 py-2 font-medium">Student ID</th><th className="px-3 py-2 font-medium">Password</th></tr></thead>
                <tbody>{slips.map((s) => <tr key={s.studentId} className="border-t border-slate-100"><td className="px-3 py-1.5">{s.name}</td><td className="px-3 py-1.5">{s.loginId}</td><td className="px-3 py-1.5 font-mono">{s.password}</td></tr>)}</tbody>
              </table>
            </div>
            <div className="flex justify-end gap-2">
              <Btn variant="secondary" onClick={() => window.confirm("Close? These passwords won't be shown again.") && setSlips(null)}>Close</Btn>
              <Btn onClick={() => printSlips(slips)}><span className="inline-flex items-center gap-1.5"><Printer size={14} />Print login slips</span></Btn>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
