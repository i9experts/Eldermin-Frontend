import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { ArrowRight, ChevronDown, ChevronRight, GraduationCap, AlertTriangle, CheckCircle2, Undo2, RotateCcw, Info } from "lucide-react";
import { Card, Btn } from "./shared";
import organizationService from "../../services/organization.service";
import promotionService, { type PlanClass, type PlanStudent, type PromotionAction, type PromotionBatch, type PromotionPlan } from "../../services/promotion.service";

type Choice = PromotionAction | "none";
interface ClassSetting { include: boolean; toGrade: string; toSection: string }

const ACTION_LABEL: Record<Choice, string> = { promote: "Promote", retain: "Keep back", graduate: "Graduate", none: "Don't move" };
const errText = (e: any, fallback: string) => {
  if (e?.response?.status === 403) return "Only school admins can run year-end promotion.";
  const m = e?.response?.data?.message;
  return Array.isArray(m) ? m.join(", ") : m || fallback;
};

/** What happens to a student unless the admin changes it. */
function defaultChoice(cls: PlanClass, setting: ClassSetting, s: PlanStudent): Choice {
  if (s.result?.result === "fail") return "retain";
  if (setting.toGrade) return "promote";
  return cls.isTopClass ? "graduate" : "promote";
}

export default function PromotionTab() {
  const qc = useQueryClient();
  const years = useQuery({ queryKey: ["academic-years"], queryFn: organizationService.getAcademicYears });
  const yearList: any[] = useMemo(() => (Array.isArray(years.data) ? [...years.data] : [])
    .sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime()), [years.data]);
  const [fromYear, setFromYear] = useState("");
  const [toYear, setToYear] = useState("");
  const [plan, setPlan] = useState<PromotionPlan | null>(null);
  const [settings, setSettings] = useState<Record<string, ClassSetting>>({});
  const [choices, setChoices] = useState<Record<string, Choice>>({});
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [rollNumbers, setRollNumbers] = useState<"alphabetical" | "keep" | "clear">("alphabetical");
  const [makeCurrent, setMakeCurrent] = useState(true);
  const [busy, setBusy] = useState<{ done: number; total: number } | null>(null);
  const [result, setResult] = useState<{ promoted: number; retained: number; graduated: number; errors: { name: string; message: string }[]; notes: string[]; madeCurrent: boolean } | null>(null);

  const batches = useQuery({ queryKey: ["promotion", "batches"], queryFn: promotionService.batches, retry: false });

  // Default: promote from the current year into the one after it.
  useEffect(() => {
    if (fromYear || !yearList.length) return;
    const cur = yearList.findIndex((y) => y.isCurrent);
    const i = cur >= 0 ? cur : yearList.length - 2;
    if (yearList[i]) setFromYear(yearList[i].name);
    if (yearList[i + 1]) setToYear(yearList[i + 1].name);
  }, [yearList, fromYear]);

  const laterYears = yearList.filter((y) => {
    const f = yearList.find((x) => x.name === fromYear);
    return !f || new Date(y.startDate) > new Date(f.startDate);
  });

  const load = useMutation({
    mutationFn: () => promotionService.plan(fromYear, toYear),
    onSuccess: (p) => {
      setPlan(p); setChoices({}); setOpen({}); setResult(null);
      setSettings(Object.fromEntries(p.classes.map((c) => [c.key, { include: true, toGrade: c.toGrade || "", toSection: c.toSection || "" }])));
    },
    onError: (e) => toast.error(errText(e, "Could not load the classes"), { duration: 8000 }),
  });

  const undo = useMutation({
    mutationFn: (id: string) => promotionService.undo(id),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ["promotion", "batches"] });
      toast.success(`Promotion undone for ${r.restored} student${r.restored === 1 ? "" : "s"}`);
      r.notes.forEach((n) => toast(n, { duration: 10000 }));
      setPlan(null); setResult(null);
    },
    onError: (e) => toast.error(errText(e, "Could not undo"), { duration: 8000 }),
  });

  const choiceOf = (c: PlanClass, s: PlanStudent): Choice => choices[s.id] ?? defaultChoice(c, settings[c.key], s);
  const gradeOptions = (c: PlanClass) => (plan?.grades ?? []).filter((g) => !g.campusId || !c.campusId || g.campusId === c.campusId);
  const sectionsOf = (grade: string) => plan?.grades.find((g) => g.name === grade)?.sections ?? [];

  const classProblem = (c: PlanClass): string | null => {
    const st = settings[c.key];
    if (!st?.include) return null;
    const promoting = c.students.some((s) => choiceOf(c, s) === "promote");
    if (promoting && !st.toGrade) return "Choose the class to promote into";
    if (promoting && sectionsOf(st.toGrade).length && !st.toSection) return `Choose a section of ${st.toGrade}`;
    const keeping = c.students.some((s) => choiceOf(c, s) === "retain");
    if (keeping && c.unknownGrade) return `"${c.grade}" isn't in Classes & Sections, so students can't be kept back in it`;
    return null;
  };

  const totals = { promote: 0, retain: 0, graduate: 0, none: 0 };
  for (const c of plan?.classes ?? []) for (const s of c.students) totals[settings[c.key]?.include ? choiceOf(c, s) : "none"]++;
  const problems = (plan?.classes ?? []).map((c) => [c, classProblem(c)] as const).filter(([, p]) => p);

  const run = async () => {
    if (!plan) return;
    if (!window.confirm(`Move ${totals.promote + totals.retain + totals.graduate} students into ${plan.toYear}? You can undo this afterwards.`)) return;
    const work = plan.classes.filter((c) => settings[c.key]?.include).map((c) => {
      const st = settings[c.key];
      return c.students.map((s) => ({ s, choice: choiceOf(c, s) })).filter((x) => x.choice !== "none").map(({ s, choice }) => (
        choice === "promote" ? { studentId: s.id, action: "promote" as const, toGrade: st.toGrade, toSection: st.toSection }
          : choice === "retain" ? { studentId: s.id, action: "retain" as const, toGrade: c.grade, toSection: c.section }
            : { studentId: s.id, action: "graduate" as const }));
    }).filter((d) => d.length);
    let batchId = plan.inProgressBatchId || undefined;
    const sum = { promoted: 0, retained: 0, graduated: 0, errors: [] as { name: string; message: string }[], notes: [] as string[], madeCurrent: false };
    try {
      for (let i = 0; i < work.length; i++) {
        setBusy({ done: i, total: work.length });
        for (let k = 0; k < work[i].length; k += 400) {
          const r = await promotionService.commit(plan.fromYear, plan.toYear, work[i].slice(k, k + 400), batchId);
          batchId = r.batchId;
          sum.promoted += r.promoted; sum.retained += r.retained; sum.graduated += r.graduated; sum.errors.push(...r.errors);
        }
      }
      if (batchId) {
        setBusy({ done: work.length, total: work.length });
        const f = await promotionService.finish(batchId, rollNumbers, makeCurrent);
        sum.notes = f.notes;
        if (makeCurrent) {
          sum.madeCurrent = true;
          localStorage.setItem("academicYear", plan.toYear);
          qc.invalidateQueries({ queryKey: ["academic-years"] });
        }
      }
      setResult(sum); setPlan(null);
    } catch (e) {
      toast.error(`${errText(e, "Promotion stopped")}${batchId ? ". Students already moved are kept. Load the classes again to continue, or undo it below." : ""}`, { duration: 12000 });
    } finally {
      setBusy(null);
      qc.invalidateQueries({ queryKey: ["promotion", "batches"] });
    }
  };

  const finishOpen = useMutation({
    mutationFn: (id: string) => promotionService.finish(id, rollNumbers, makeCurrent),
    onSuccess: (f) => {
      if (makeCurrent && plan) { localStorage.setItem("academicYear", plan.toYear); qc.invalidateQueries({ queryKey: ["academic-years"] }); }
      setResult({ promoted: f.promoted, retained: f.retained, graduated: f.graduated, errors: [], notes: f.notes, madeCurrent: makeCurrent });
      setPlan(null);
      qc.invalidateQueries({ queryKey: ["promotion", "batches"] });
    },
    onError: (e) => toast.error(errText(e, "Could not finish")),
  });

  if ((batches.error as any)?.response?.status === 403) {
    return <Card className="p-8 text-center text-sm text-slate-500">Only school admins can run year-end promotion.</Card>;
  }

  return (
    <div className="max-w-5xl space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-slate-800">Year-End Promotion</h2>
        <p className="text-sm text-slate-500">Move every class into the next academic year in one go: promote, keep back or graduate each student. Each student's result for the year is saved to their history, and you can undo the whole promotion.</p>
      </div>

      <Card className="p-5">
        <div className="flex flex-wrap items-end gap-3">
          <label className="block">
            <span className="text-xs font-semibold text-slate-600">Promote from</span>
            <select aria-label="Promote from" value={fromYear} onChange={(e) => { setFromYear(e.target.value); setPlan(null); }} className="mt-1 block border border-slate-200 rounded-lg px-3 py-2 text-sm min-w-[9rem]">
              {yearList.map((y) => <option key={y._id} value={y.name}>{y.name}{y.isCurrent ? " (current)" : ""}</option>)}
            </select>
          </label>
          <ArrowRight size={16} className="text-slate-400 mb-3" />
          <label className="block">
            <span className="text-xs font-semibold text-slate-600">Into</span>
            <select aria-label="Promote into" value={toYear} onChange={(e) => { setToYear(e.target.value); setPlan(null); }} className="mt-1 block border border-slate-200 rounded-lg px-3 py-2 text-sm min-w-[9rem]">
              <option value="">Choose a year</option>
              {laterYears.map((y) => <option key={y._id} value={y.name}>{y.name}</option>)}
            </select>
          </label>
          <Btn onClick={() => load.mutate()} disabled={!fromYear || !toYear || load.isPending || !!busy}>{load.isPending ? "Loading…" : plan ? "Reload classes" : "Load classes"}</Btn>
        </div>
        {!years.isLoading && laterYears.length === 0 && (
          <p className="text-xs text-amber-700 bg-amber-50 rounded-lg px-3 py-2 mt-3">There's no academic year after {fromYear || "this one"} yet. Create it in <b>Academic Years</b> first.</p>
        )}
      </Card>

      {result && (
        <Card className="p-6 text-center">
          <CheckCircle2 size={36} className="mx-auto text-emerald-500 mb-2" />
          <p className="text-lg font-semibold text-slate-800">Promotion complete</p>
          <p className="text-sm text-slate-600">{result.promoted} promoted · {result.retained} kept back · {result.graduated} graduated</p>
          {result.notes.map((n) => <p key={n} className="text-xs text-slate-500 mt-1">{n}</p>)}
          {result.errors.length > 0 && (
            <div className="text-left max-w-xl mx-auto mt-4 bg-red-50 border border-red-100 rounded-lg p-3">
              <p className="text-xs font-semibold text-red-700 mb-1">{result.errors.length} student(s) weren't moved</p>
              <ul className="text-xs text-red-700 space-y-0.5 max-h-40 overflow-y-auto">{result.errors.map((e, i) => <li key={i}>{e.name}: {e.message}</li>)}</ul>
            </div>
          )}
          {result.madeCurrent && <div className="mt-4 flex justify-center"><Btn onClick={() => window.location.reload()}>Reload to switch the app to the new year</Btn></div>}
        </Card>
      )}

      {plan && (
        <>
          {plan.inProgressBatchId && (
            <div className="flex flex-wrap items-center gap-3 text-sm bg-amber-50 border border-amber-200 text-amber-800 rounded-lg px-4 py-3">
              <AlertTriangle size={16} />
              <span className="flex-1">A promotion into {plan.toYear} was started but not finished. The classes below are the students it hasn't moved yet. Promoting them adds to it.</span>
              <Btn variant="secondary" onClick={() => finishOpen.mutate(plan.inProgressBatchId!)} disabled={finishOpen.isPending}>Finish without them</Btn>
            </div>
          )}

          {plan.classes.length === 0 ? (
            <Card className="p-8 text-center text-sm text-slate-500">Every active student is already in {plan.toYear}.</Card>
          ) : (
            <Card className="divide-y divide-slate-100">
              <div className="px-5 py-3 flex items-center justify-between">
                <p className="text-sm font-semibold text-slate-800">{plan.totals.classes} classes · {plan.totals.students} students</p>
                <p className="text-xs text-slate-500">Students who failed their last report card are set to <b>Keep back</b>. Change anyone as needed.</p>
              </div>
              {plan.classes.map((c) => {
                const st = settings[c.key];
                const problem = classProblem(c);
                const counts = c.students.reduce((a, s) => { a[st.include ? choiceOf(c, s) : "none"]++; return a; }, { promote: 0, retain: 0, graduate: 0, none: 0 } as Record<Choice, number>);
                return (
                  <div key={c.key} className={st.include ? "" : "bg-slate-50/60"}>
                    <div className="px-5 py-3 flex flex-wrap items-center gap-3">
                      <input type="checkbox" checked={st.include} aria-label={`Include ${c.grade} ${c.section}`}
                        onChange={(e) => setSettings((p) => ({ ...p, [c.key]: { ...st, include: e.target.checked } }))} />
                      <button onClick={() => setOpen((o) => ({ ...o, [c.key]: !o[c.key] }))} className="flex items-center gap-1 text-left min-w-[11rem]">
                        {open[c.key] ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                        <span className="font-medium text-sm text-slate-800">{c.grade}{c.section ? ` · ${c.section}` : ""}</span>
                        <span className="text-xs text-slate-400 ml-1">{c.students.length}{c.campusName ? ` · ${c.campusName}` : ""}</span>
                      </button>
                      <ArrowRight size={14} className="text-slate-400" />
                      <select aria-label={`Promote ${c.grade} ${c.section} into class`} disabled={!st.include} value={st.toGrade}
                        onChange={(e) => { const g = e.target.value; const secs = sectionsOf(g); setSettings((p) => ({ ...p, [c.key]: { ...st, toGrade: g, toSection: secs.find((x) => x.toLowerCase() === c.section.toLowerCase()) ?? (secs.length === 1 ? secs[0] : "") } })); }}
                        className={`border rounded-lg px-2 py-1.5 text-sm ${problem && !st.toGrade ? "border-red-300" : "border-slate-200"}`}>
                        <option value="">{c.isTopClass ? "Graduate (top class)" : "Choose class"}</option>
                        {gradeOptions(c).map((g) => <option key={g.name} value={g.name}>{g.name}</option>)}
                      </select>
                      {st.toGrade && sectionsOf(st.toGrade).length > 0 && (
                        <select aria-label={`Section for ${c.grade} ${c.section}`} disabled={!st.include} value={st.toSection}
                          onChange={(e) => setSettings((p) => ({ ...p, [c.key]: { ...st, toSection: e.target.value } }))}
                          className={`border rounded-lg px-2 py-1.5 text-sm ${problem && !st.toSection ? "border-red-300" : "border-slate-200"}`}>
                          <option value="">Section</option>
                          {sectionsOf(st.toGrade).map((x) => <option key={x} value={x}>{x}</option>)}
                        </select>
                      )}
                      <div className="ml-auto flex flex-wrap gap-1.5 text-[11px]">
                        {counts.promote > 0 && <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">{counts.promote} promote</span>}
                        {counts.retain > 0 && <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700">{counts.retain} keep back</span>}
                        {counts.graduate > 0 && <span className="px-2 py-0.5 rounded-full bg-violet-50 text-violet-700">{counts.graduate} graduate</span>}
                        {counts.none > 0 && <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-500">{counts.none} not moving</span>}
                      </div>
                    </div>
                    {problem && <p className="px-5 -mt-1 pb-2 text-xs text-red-600">{problem}</p>}
                    {open[c.key] && (
                      <div className="px-5 pb-4">
                        <table className="w-full text-xs">
                          <thead><tr className="text-left text-slate-400"><th className="py-1 font-medium">Student</th><th className="py-1 font-medium">GR No.</th><th className="py-1 font-medium">Result</th><th className="py-1 font-medium w-40">Action</th></tr></thead>
                          <tbody>
                            {c.students.map((s) => {
                              const ch = st.include ? choiceOf(c, s) : "none";
                              return (
                                <tr key={s.id} className="border-t border-slate-50">
                                  <td className="py-1.5 text-slate-800">{s.name}{s.yearNote && <span className="ml-2 text-[10px] text-amber-700 bg-amber-50 rounded px-1">{s.yearNote}</span>}</td>
                                  <td className="py-1.5 text-slate-500">{s.grNo || "—"}</td>
                                  <td className="py-1.5">{s.result
                                    ? <span className={s.result.result === "fail" ? "text-red-600 font-medium" : "text-slate-600"} title={s.result.source}>
                                      {s.result.result === "fail" ? "Fail" : s.result.result === "pass" ? "Pass" : "—"}{s.result.percentage != null ? ` · ${s.result.percentage}%` : ""}{s.result.position ? ` · #${s.result.position}` : ""}
                                    </span>
                                    : <span className="text-slate-400">No result</span>}</td>
                                  <td className="py-1.5">
                                    <select aria-label={`Action for ${s.name}`} disabled={!st.include} value={ch} onChange={(e) => setChoices((p) => ({ ...p, [s.id]: e.target.value as Choice }))}
                                      className="border border-slate-200 rounded px-1.5 py-1 text-xs w-full">
                                      {(["promote", "retain", "graduate", "none"] as Choice[]).map((a) => <option key={a} value={a}>{ACTION_LABEL[a]}</option>)}
                                    </select>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                );
              })}
            </Card>
          )}

          {plan.classes.length > 0 && (
            <Card className="p-5 space-y-4">
              <div>
                <p className="text-xs font-semibold text-slate-600 mb-2">Roll numbers in the new classes</p>
                <div className="flex flex-wrap gap-4 text-sm text-slate-700">
                  {([["alphabetical", "Renumber alphabetically (recommended)"], ["keep", "Keep current roll numbers"], ["clear", "Clear them (assign later)"]] as const).map(([v, l]) => (
                    <label key={v} className="inline-flex items-center gap-1.5"><input type="radio" name="rolls" checked={rollNumbers === v} onChange={() => setRollNumbers(v)} />{l}</label>
                  ))}
                </div>
              </div>
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input type="checkbox" checked={makeCurrent} onChange={(e) => setMakeCurrent(e.target.checked)} />
                Make {plan.toYear} the current academic year when done
              </label>
              <div className="flex gap-2 text-xs text-slate-600 bg-blue-50/60 border border-blue-100 rounded-lg p-3">
                <Info size={14} className="text-[#0C447C] shrink-0 mt-0.5" />
                <span>Next month's fee challans use each student's new class fee structure automatically. Explicit per-student fee assignments are per year, so re-assign any that should carry over.</span>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <p className="text-sm text-slate-700"><b>{totals.promote}</b> promote · <b>{totals.retain}</b> keep back · <b>{totals.graduate}</b> graduate{totals.none ? ` · ${totals.none} not moving` : ""}</p>
                <div className="ml-auto flex items-center gap-3">
                  {problems.length > 0 && <span className="text-xs text-red-600">{problems.length} class{problems.length === 1 ? "" : "es"} need attention</span>}
                  <Btn onClick={run} disabled={!!busy || problems.length > 0 || totals.promote + totals.retain + totals.graduate === 0}>
                    <span className="inline-flex items-center gap-1.5"><GraduationCap size={15} />{busy ? `Moving class ${Math.min(busy.done + 1, busy.total)} of ${busy.total}…` : "Promote students"}</span>
                  </Btn>
                </div>
              </div>
              {busy && <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden"><div className="h-full bg-[#0C447C] transition-all" style={{ width: `${Math.round((busy.done / Math.max(1, busy.total)) * 100)}%` }} /></div>}
            </Card>
          )}
        </>
      )}

      <History batches={batches.data ?? []} loading={batches.isLoading} undoing={undo.isPending ? undo.variables : undefined}
        onUndo={(b) => { if (window.confirm(`Undo the ${b.fromYear} → ${b.toYear} promotion? Students go back to their ${b.fromYear} classes and roll numbers.`)) undo.mutate(b._id); }} />
    </div>
  );
}

function History({ batches, loading, onUndo, undoing }: { batches: PromotionBatch[]; loading: boolean; onUndo: (b: PromotionBatch) => void; undoing?: string }) {
  return (
    <Card className="p-5">
      <p className="font-semibold text-sm text-slate-800 mb-3 flex items-center gap-1.5"><RotateCcw size={14} />Promotion History</p>
      {loading ? <p className="text-xs text-slate-400">Loading…</p> : batches.length === 0 ? <p className="text-xs text-slate-400">No promotions yet.</p> : (
        <table className="w-full text-xs">
          <thead><tr className="text-left text-slate-400"><th className="py-1.5 pr-3 font-medium">When</th><th className="py-1.5 pr-3 font-medium">Years</th><th className="py-1.5 pr-3 font-medium">Result</th><th className="py-1.5 pr-3 font-medium">By</th><th /></tr></thead>
          <tbody>
            {batches.map((b) => (
              <tr key={b._id} className="border-t border-slate-50 align-top">
                <td className="py-2 pr-3 text-slate-500 whitespace-nowrap">{new Date(b.createdAt).toLocaleString()}</td>
                <td className="py-2 pr-3 text-slate-700 whitespace-nowrap">{b.fromYear} → {b.toYear}</td>
                <td className="py-2 pr-3 text-slate-700">
                  {b.promoted} promoted · {b.retained} kept back · {b.graduated} graduated{b.status === "in_progress" ? " · not finished" : ""}
                  {b.notes?.map((n) => <p key={n} className="text-[11px] text-slate-500">{n}</p>)}
                </td>
                <td className="py-2 pr-3 text-slate-500">{b.createdBy || "—"}</td>
                <td className="py-2 text-right whitespace-nowrap">
                  {b.status === "undone" ? <span className="text-slate-400">Undone</span>
                    : <button onClick={() => onUndo(b)} disabled={undoing === b._id} className="inline-flex items-center gap-1 text-red-600 hover:underline disabled:opacity-50"><Undo2 size={12} />{undoing === b._id ? "Undoing…" : "Undo"}</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Card>
  );
}
