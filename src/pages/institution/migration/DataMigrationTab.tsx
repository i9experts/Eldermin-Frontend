import { useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import * as XLSX from "xlsx";
import {
  ArrowLeft, CheckCircle2, AlertTriangle, XCircle, MinusCircle, Upload, FileSpreadsheet, Download, Undo2,
  Wallet, History, Users, UserPlus, ClipboardList, Info,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Card, Btn } from "../shared";
import migrationService, { CHUNK_SIZE, type ImportType, type RowResult, type RowStatus, type ImportBatch } from "../../../services/migration.service";
import { fetchAssessments } from "../../../services/assessment.api";
import { IMPORT_TYPES, typeDef, autoMap, readSpreadsheet, downloadExample, type FieldDef, type ParsedFile } from "./importTypes";

const ICONS: Record<ImportType, LucideIcon> = { opening_dues: Wallet, fee_history: History, staff: Users, guardians: UserPlus, marks: ClipboardList };
const TYPE_TITLE = Object.fromEntries(IMPORT_TYPES.map((t) => [t.id, t.title])) as Record<ImportType, string>;

const STATUS: Record<RowStatus, { label: string; cls: string; icon: LucideIcon }> = {
  ok: { label: "Ready", cls: "text-emerald-700 bg-emerald-50", icon: CheckCircle2 },
  warning: { label: "Check", cls: "text-amber-700 bg-amber-50", icon: AlertTriangle },
  skip: { label: "Skip", cls: "text-slate-600 bg-slate-100", icon: MinusCircle },
  error: { label: "Problem", cls: "text-red-700 bg-red-50", icon: XCircle },
};

const errText = (e: any, fallback: string) => {
  if (e?.response?.status === 403) return "Only school admins can import data.";
  const m = e?.response?.data?.message;
  return Array.isArray(m) ? m.join(", ") : m || (e?.code === "ECONNABORTED" ? "The server took too long to respond. Try again." : fallback);
};
const today = () => new Date().toISOString().slice(0, 10);
const pkr = (n: number) => `PKR ${Math.round(n).toLocaleString()}`;

type Step = "type" | "map" | "preview" | "done";

export default function DataMigrationTab() {
  const qc = useQueryClient();
  const [step, setStep] = useState<Step>("type");
  const [type, setType] = useState<ImportType>("opening_dues");
  const [file, setFile] = useState<{ name: string; parsed: ParsedFile } | null>(null);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [asOfDate, setAsOfDate] = useState(today());
  const [assessmentId, setAssessmentId] = useState("");
  const [results, setResults] = useState<RowResult[] | null>(null);
  const [busy, setBusy] = useState<{ label: string; done: number; total: number } | null>(null);
  const [outcome, setOutcome] = useState<{ created: number; skipped: number; failed: number; notes: string[]; problems: RowResult[] } | null>(null);
  const [filter, setFilter] = useState<RowStatus | "all">("all");
  const fileInput = useRef<HTMLInputElement>(null);

  const batches = useQuery({ queryKey: ["migration", "batches"], queryFn: migrationService.batches, retry: false });
  const exams = useQuery({
    queryKey: ["migration", "exams"],
    queryFn: () => fetchAssessments({ limit: 200 }),
    enabled: type === "marks",
    retry: false,
  });
  const examList: any[] = useMemo(() => {
    const d: any = exams.data;
    const list = Array.isArray(d) ? d : d?.data ?? d?.assessments ?? [];
    return list.filter((a: any) => a.status !== "cancelled");
  }, [exams.data]);
  const exam = examList.find((a) => a._id === assessmentId);

  const def = typeDef(type);
  const fields: FieldDef[] = useMemo(() => type === "marks" && exam
    ? [...def.fields, ...(exam.subjects || []).map((s: any) => ({ key: `subj:${s.subject}`, label: `${s.subject} (out of ${s.totalMarks})`, synonyms: [s.subject.toLowerCase().replace(/[^a-z0-9]/g, "")] }))]
    : def.fields, [type, exam, def.fields]);

  const undo = useMutation({
    mutationFn: (id: string) => migrationService.undo(id),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ["migration", "batches"] });
      toast.success(`Import undone: ${r.removed} record${r.removed === 1 ? "" : "s"} removed`);
      r.notes.forEach((n) => toast(n, { duration: 8000 }));
    },
    onError: (e) => toast.error(errText(e, "Could not undo this import"), { duration: 10000 }),
  });

  if ((batches.error as any)?.response?.status === 403) {
    return <Card className="p-8 text-center text-sm text-slate-500">Only school admins can import data.</Card>;
  }

  const reset = (to: Step = "type") => {
    setStep(to); setFile(null); setMapping({}); setResults(null); setOutcome(null); setFilter("all");
    if (fileInput.current) fileInput.current.value = "";
  };

  const onFile = async (f?: File | null) => {
    if (!f) return;
    if (f.size > 15 * 1024 * 1024) { toast.error("That file is over 15 MB. Split it into smaller files."); return; }
    try {
      const parsed = await readSpreadsheet(f);
      setFile({ name: f.name, parsed });
      setMapping(autoMap(parsed.headers, fields));
      setResults(null);
    } catch (e: any) {
      toast.error(e?.message || "Couldn't read that file. Use .xlsx, .xls or .csv");
    }
  };

  const requiredMissing = fields.filter((f) => f.required && !mapping[f.key]).map((f) => f.label);
  if (type === "staff" && !mapping.fullName && !mapping.firstName) requiredMissing.push("Full Name or First Name");
  if (type === "marks" && exam && !fields.some((f) => f.key.startsWith("subj:") && mapping[f.key])) requiredMissing.push("at least one subject");
  const canPreview = !!file && requiredMissing.length === 0 && (type !== "marks" || !!exam);
  const options = type === "opening_dues" ? { asOfDate } : type === "marks" ? { assessmentId } : {};

  const buildRows = () => file!.parsed.rows.map((r) => {
    const out: any = {};
    const marks: Record<string, string> = {};
    for (const f of fields) {
      const col = mapping[f.key];
      if (!col) continue;
      if (f.key.startsWith("subj:")) marks[f.key.slice(5)] = r[col];
      else out[f.key] = r[col];
    }
    if (type === "marks") out.marks = marks;
    return out;
  });

  const runPreview = async () => {
    const rows = buildRows();
    const all: RowResult[] = [];
    try {
      for (let i = 0; i < rows.length; i += CHUNK_SIZE) {
        setBusy({ label: "Checking rows", done: i, total: rows.length });
        const res = await migrationService.preview(type, rows.slice(i, i + CHUNK_SIZE), options);
        all.push(...res.rows.map((r) => ({ ...r, index: r.index + i })));
      }
      setResults(all); setFilter("all"); setStep("preview");
    } catch (e) {
      toast.error(errText(e, "Could not check the file"), { duration: 8000 });
    } finally { setBusy(null); }
  };

  const importable = (results ?? []).filter((r) => r.status === "ok" || r.status === "warning");

  const runImport = async () => {
    const rows = buildRows();
    const picks = importable.map((r) => r.index);
    let batchId: string | undefined;
    const total = { created: 0, skipped: 0, failed: 0, notes: [] as string[], problems: [] as RowResult[] };
    try {
      for (let i = 0; i < picks.length; i += CHUNK_SIZE) {
        setBusy({ label: "Importing", done: i, total: picks.length });
        const idx = picks.slice(i, i + CHUNK_SIZE);
        const res = await migrationService.commit(type, idx.map((k) => rows[k]), options, batchId, file!.name);
        batchId = res.batchId;
        total.created += res.created; total.skipped += res.skipped; total.failed += res.failed;
        total.notes.push(...res.notes.filter((n) => !total.notes.includes(n)));
        total.problems.push(...res.rows.map((r) => ({ ...r, index: idx[r.index] })));
      }
    } catch (e) {
      toast.error(`${errText(e, "Import stopped")}${total.created ? `. ${total.created} rows were imported before it stopped and are in Import History.` : ""}`, { duration: 12000 });
    } finally {
      setBusy(null);
      qc.invalidateQueries({ queryKey: ["migration", "batches"] });
    }
    if (batchId) { setOutcome(total); setStep("done"); }
  };

  const downloadProblems = (list: RowResult[]) => {
    const src = file!.parsed;
    const data = list.map((r) => ({ Row: r.index + 2, ...src.rows[r.index], Status: STATUS[r.status].label, Problem: r.messages.join("; ") }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data), "To fix");
    XLSX.writeFile(wb, `${file!.name.replace(/\.[^.]+$/, "")}-to-fix.xlsx`);
  };

  // ── Render ───────────────────────────────────────────────────────────────
  return (
    <div className="max-w-5xl space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-slate-800">Data Migration</h2>
        <p className="text-sm text-slate-500">Bring records over from Fedena, another system, or your Excel sheets. Nothing is saved until you review it, and every import can be undone.</p>
      </div>

      {step === "type" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {IMPORT_TYPES.map((t) => {
            const Icon = ICONS[t.id];
            return (
              <button key={t.id} onClick={() => { setType(t.id); reset("map"); }}
                className="text-left bg-white border border-slate-200 rounded-xl p-4 hover:border-[#0C447C] hover:shadow-sm transition">
                <Icon size={20} className="text-[#0C447C] mb-2" />
                <p className="font-semibold text-sm text-slate-800">{t.title}</p>
                <p className="text-xs text-slate-500 mt-1">{t.blurb}</p>
              </button>
            );
          })}
        </div>
      )}

      {step !== "type" && (
        <Card className="p-5">
          <div className="flex items-center gap-3 mb-4">
            <button onClick={() => (step === "preview" ? setStep("map") : reset("type"))} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500" title="Back"><ArrowLeft size={16} /></button>
            <div className="flex-1">
              <p className="font-semibold text-slate-800">{def.title}</p>
              <p className="text-xs text-slate-500">{def.blurb}</p>
            </div>
            <StepDots step={step} />
          </div>
          <div className="flex gap-2 text-xs text-slate-600 bg-blue-50/60 border border-blue-100 rounded-lg p-3 mb-5">
            <Info size={14} className="text-[#0C447C] shrink-0 mt-0.5" /><span>{def.note}</span>
          </div>

          {step === "map" && (
            <div className="space-y-5">
              {type === "opening_dues" && (
                <label className="block max-w-xs">
                  <span className="text-xs font-semibold text-slate-600">Dues as of <span className="text-red-500">*</span></span>
                  <input type="date" value={asOfDate} max={today()} onChange={(e) => setAsOfDate(e.target.value)} className="mt-1 w-full border border-slate-200 rounded-lg px-3 py-2 text-sm" />
                  <span className="text-[11px] text-slate-400">The last day your old system's balances cover, e.g. the day before you start billing in Eldermin.</span>
                </label>
              )}
              {type === "marks" && (
                <label className="block max-w-md">
                  <span className="text-xs font-semibold text-slate-600">Exam <span className="text-red-500">*</span></span>
                  <select value={assessmentId} onChange={(e) => { setAssessmentId(e.target.value); setMapping({}); setFile(null); }} className="mt-1 w-full border border-slate-200 rounded-lg px-3 py-2 text-sm">
                    <option value="">{exams.isLoading ? "Loading exams…" : "Choose an exam"}</option>
                    {examList.map((a) => <option key={a._id} value={a._id}>{a.title} · {a.grade}{a.section ? ` ${a.section}` : ""} · {a.academicYear}</option>)}
                  </select>
                  <span className="text-[11px] text-slate-400">Create the exam and its subjects in Assessments first. One import per exam.</span>
                </label>
              )}

              {(type !== "marks" || exam) && (
                <div className="flex flex-wrap items-center gap-3">
                  <input ref={fileInput} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
                  <Btn onClick={() => fileInput.current?.click()}><span className="inline-flex items-center gap-1.5"><Upload size={14} />{file ? "Choose another file" : "Choose file"}</span></Btn>
                  {file ? (
                    <span className="inline-flex items-center gap-1.5 text-sm text-slate-700"><FileSpreadsheet size={15} className="text-emerald-600" />{file.name} · {file.parsed.rows.length} rows</span>
                  ) : <span className="text-xs text-slate-400">Excel (.xlsx, .xls) or CSV. The first sheet is used.</span>}
                  <button onClick={() => downloadExample(def, (exam?.subjects || []).map((s: any) => s.subject))} className="text-xs text-[#0C447C] hover:underline inline-flex items-center gap-1 ml-auto"><Download size={12} />Example sheet</button>
                </div>
              )}

              {file && (
                <div>
                  <p className="text-xs font-semibold text-slate-600 mb-2">Match your columns <span className="font-normal text-slate-400">(we guessed. Check and fix any that are wrong.)</span></p>
                  <div className="border border-slate-100 rounded-lg divide-y divide-slate-50">
                    {fields.map((f) => {
                      const col = mapping[f.key] || "";
                      const sample = col ? file.parsed.rows.find((r) => r[col])?.[col] : "";
                      return (
                        <div key={f.key} className="grid grid-cols-1 sm:grid-cols-[14rem_1fr_1fr] gap-2 items-center px-3 py-2">
                          <div>
                            <p className="text-sm text-slate-700">{f.label}{f.required && <span className="text-red-500"> *</span>}</p>
                            {f.hint && <p className="text-[11px] text-slate-400">{f.hint}</p>}
                          </div>
                          <select aria-label={`Column for ${f.label}`} value={col} onChange={(e) => setMapping((m) => ({ ...m, [f.key]: e.target.value }))}
                            className={`border rounded-lg px-2 py-1.5 text-sm ${f.required && !col ? "border-red-300 bg-red-50/40" : "border-slate-200"}`}>
                            <option value="">Not in my file</option>
                            {file.parsed.headers.map((h) => <option key={h} value={h}>{h}</option>)}
                          </select>
                          <p className="text-xs text-slate-400 truncate" title={sample}>{sample ? `e.g. ${sample}` : ""}</p>
                        </div>
                      );
                    })}
                  </div>
                  {requiredMissing.length > 0 && <p className="text-xs text-red-600 mt-2">Still needed: {requiredMissing.join(", ")}</p>}
                  <div className="flex justify-end mt-4">
                    <Btn onClick={runPreview} disabled={!canPreview || !!busy}>{busy ? `${busy.label}… ${busy.done}/${busy.total}` : `Check ${file.parsed.rows.length} rows`}</Btn>
                  </div>
                </div>
              )}
            </div>
          )}

          {step === "preview" && results && (
            <PreviewView results={results} filter={filter} setFilter={setFilter} busy={busy}
              importable={importable.length} onImport={runImport} onDownload={() => downloadProblems(results.filter((r) => r.status === "error" || r.status === "warning"))} />
          )}

          {step === "done" && outcome && (
            <div className="text-center py-6">
              <CheckCircle2 size={36} className="mx-auto text-emerald-500 mb-2" />
              <p className="text-lg font-semibold text-slate-800">{outcome.created.toLocaleString()} imported</p>
              <p className="text-sm text-slate-500">{outcome.skipped ? `${outcome.skipped} skipped · ` : ""}{outcome.failed ? `${outcome.failed} not imported · ` : ""}You can undo this from Import History below.</p>
              {outcome.notes.map((n) => <p key={n} className="text-xs text-amber-700 bg-amber-50 rounded-lg px-3 py-2 mt-3 inline-block">{n}</p>)}
              {outcome.problems.length > 0 && (
                <div className="mt-3"><button onClick={() => downloadProblems(outcome.problems)} className="text-xs text-[#0C447C] hover:underline inline-flex items-center gap-1"><Download size={12} />Download the {outcome.problems.length} rows that weren't imported</button></div>
              )}
              <div className="flex justify-center gap-2 mt-5">
                <Btn variant="secondary" onClick={() => reset("map")}>Import another {def.title.toLowerCase()} file</Btn>
                <Btn onClick={() => reset("type")}>Done</Btn>
              </div>
            </div>
          )}
        </Card>
      )}

      <HistoryCard batches={batches.data ?? []} loading={batches.isLoading} onUndo={(b) => {
        if (window.confirm(`Undo "${b.fileName || TYPE_TITLE[b.type]}"? This removes the ${b.created} record(s) it created.`)) undo.mutate(b._id);
      }} undoing={undo.isPending ? undo.variables : undefined} />
    </div>
  );
}

function StepDots({ step }: { step: Step }) {
  const steps: [Step, string][] = [["map", "Upload"], ["preview", "Review"], ["done", "Import"]];
  const at = steps.findIndex(([s]) => s === step);
  return (
    <div className="hidden sm:flex items-center gap-2 text-[11px]">
      {steps.map(([s, l], i) => (
        <span key={s} className={`px-2 py-0.5 rounded-full ${i <= at ? "bg-[#0C447C] text-white" : "bg-slate-100 text-slate-400"}`}>{i + 1}. {l}</span>
      ))}
    </div>
  );
}

function PreviewView({ results, filter, setFilter, busy, importable, onImport, onDownload }: {
  results: RowResult[]; filter: RowStatus | "all"; setFilter: (f: RowStatus | "all") => void;
  busy: { label: string; done: number; total: number } | null; importable: number; onImport: () => void; onDownload: () => void;
}) {
  const count = (s: RowStatus) => results.filter((r) => r.status === s).length;
  const shown = (filter === "all" ? results : results.filter((r) => r.status === filter));
  const LIMIT = 300;
  return (
    <div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-4">
        {(["ok", "warning", "skip", "error"] as RowStatus[]).map((s) => {
          const S = STATUS[s];
          return (
            <button key={s} onClick={() => setFilter(filter === s ? "all" : s)}
              className={`text-left rounded-lg border px-3 py-2 ${filter === s ? "border-[#0C447C] ring-1 ring-[#0C447C]" : "border-slate-100"}`}>
              <span className={`inline-flex items-center gap-1 text-xs font-medium rounded px-1.5 py-0.5 ${S.cls}`}><S.icon size={12} />{S.label}</span>
              <p className="text-xl font-semibold text-slate-800 mt-1">{count(s)}</p>
            </button>
          );
        })}
      </div>
      <div className="border border-slate-100 rounded-lg overflow-hidden">
        <div className="max-h-[420px] overflow-y-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 sticky top-0"><tr className="text-left text-slate-500">
              <th className="px-3 py-2 w-14">Row</th><th className="px-3 py-2 w-24">Status</th><th className="px-3 py-2">Record</th><th className="px-3 py-2">Notes</th>
            </tr></thead>
            <tbody>
              {shown.slice(0, LIMIT).map((r) => {
                const S = STATUS[r.status];
                return (
                  <tr key={r.index} className="border-t border-slate-50 align-top">
                    <td className="px-3 py-2 text-slate-400">{r.index + 2}</td>
                    <td className="px-3 py-2"><span className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-medium ${S.cls}`}><S.icon size={12} />{S.label}</span></td>
                    <td className="px-3 py-2 text-slate-700">{r.label || "—"}</td>
                    <td className="px-3 py-2 text-slate-600">{r.messages.join(" · ") || ""}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {shown.length > LIMIT && <p className="text-[11px] text-slate-400 px-3 py-2 border-t border-slate-50">Showing the first {LIMIT} of {shown.length}. Download the list to see them all.</p>}
      </div>
      <p className="text-[11px] text-slate-400 mt-2">"Row" is the row number in your spreadsheet.</p>
      <div className="flex flex-wrap items-center gap-3 mt-4">
        {(count("error") > 0 || count("warning") > 0) && <button onClick={onDownload} className="text-xs text-[#0C447C] hover:underline inline-flex items-center gap-1"><Download size={12} />Download rows to fix</button>}
        <div className="ml-auto flex items-center gap-3">
          {count("error") > 0 && <span className="text-xs text-slate-500">Rows with problems will be left out.</span>}
          <Btn onClick={onImport} disabled={!importable || !!busy}>{busy ? `${busy.label}… ${busy.done}/${busy.total}` : `Import ${importable} row${importable === 1 ? "" : "s"}`}</Btn>
        </div>
      </div>
      {busy && <div className="h-1.5 bg-slate-100 rounded-full mt-3 overflow-hidden"><div className="h-full bg-[#0C447C] transition-all" style={{ width: `${Math.round((busy.done / Math.max(1, busy.total)) * 100)}%` }} /></div>}
    </div>
  );
}

function HistoryCard({ batches, loading, onUndo, undoing }: { batches: ImportBatch[]; loading: boolean; onUndo: (b: ImportBatch) => void; undoing?: string }) {
  return (
    <Card className="p-5">
      <p className="font-semibold text-sm text-slate-800 mb-3">Import History</p>
      {loading ? <p className="text-xs text-slate-400">Loading…</p> : batches.length === 0 ? <p className="text-xs text-slate-400">No imports yet.</p> : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead><tr className="text-left text-slate-400"><th className="py-1.5 pr-3 font-medium">When</th><th className="py-1.5 pr-3 font-medium">What</th><th className="py-1.5 pr-3 font-medium">File</th><th className="py-1.5 pr-3 font-medium">Result</th><th className="py-1.5 pr-3 font-medium">By</th><th /></tr></thead>
            <tbody>
              {batches.map((b) => (
                <tr key={b._id} className="border-t border-slate-50 align-top">
                  <td className="py-2 pr-3 text-slate-500 whitespace-nowrap">{new Date(b.createdAt).toLocaleString()}</td>
                  <td className="py-2 pr-3 text-slate-700 whitespace-nowrap">{TYPE_TITLE[b.type] ?? b.type}</td>
                  <td className="py-2 pr-3 text-slate-600 max-w-[12rem] truncate" title={b.fileName}>{b.fileName || "—"}</td>
                  <td className="py-2 pr-3 text-slate-700">
                    {b.created} imported{b.totalAmount ? ` · ${pkr(b.totalAmount)}` : ""}{b.skipped ? ` · ${b.skipped} skipped` : ""}{b.failed ? ` · ${b.failed} not imported` : ""}
                    {b.notes?.map((n) => <p key={n} className="text-[11px] text-amber-700">{n}</p>)}
                  </td>
                  <td className="py-2 pr-3 text-slate-500">{b.createdBy || "—"}</td>
                  <td className="py-2 text-right whitespace-nowrap">
                    {b.status === "undone"
                      ? <span className="text-slate-400">Undone</span>
                      : <button onClick={() => onUndo(b)} disabled={undoing === b._id} className="inline-flex items-center gap-1 text-red-600 hover:underline disabled:opacity-50"><Undo2 size={12} />{undoing === b._id ? "Undoing…" : "Undo"}</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
