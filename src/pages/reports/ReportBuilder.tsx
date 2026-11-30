import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { ArrowDown, ArrowUp, X, Plus, Play, FileSpreadsheet, Printer, Save, ChevronLeft, Layers, Filter as FilterIcon, Columns3, CalendarClock } from "lucide-react";
import reportsService, { type CatalogueDataset, type CatalogueField, type ReportConfig, type ReportFilter, type ReportResult, type SavedReport, type Schedule } from "../../services/reports.service";
import { formatCell, isNumeric, printReport, downloadBlob } from "./format";

// Mirrors the server's operator rules (report-query.ts) so the UI only offers what will run.
const OPS: Record<string, string[]> = {
  string: ["contains", "eq", "ne", "startsWith", "in", "notIn", "empty", "notEmpty"],
  enum: ["in", "notIn", "empty", "notEmpty"],
  number: ["eq", "ne", "gt", "gte", "lt", "lte", "between", "empty", "notEmpty"],
  money: ["eq", "ne", "gt", "gte", "lt", "lte", "between", "empty", "notEmpty"],
  date: ["between", "on", "before", "after", "today", "lastNDays", "thisMonth", "lastMonth", "thisYear", "empty", "notEmpty"],
  boolean: ["isTrue", "isFalse"],
};
const OP_LABEL: Record<string, string> = {
  contains: "contains", eq: "is", ne: "is not", startsWith: "starts with", in: "is any of", notIn: "is none of",
  empty: "is blank", notEmpty: "is not blank", gt: "more than", gte: "at least", lt: "less than", lte: "at most",
  between: "between", on: "on", before: "before", after: "after", today: "is today", lastNDays: "in the last … days",
  thisMonth: "this month", lastMonth: "last month", thisYear: "this year", isTrue: "is Yes", isFalse: "is No",
};
const NO_VALUE = new Set(["empty", "notEmpty", "today", "thisMonth", "lastMonth", "thisYear", "isTrue", "isFalse"]);
const AGG_LABEL = { sum: "Total", avg: "Average", min: "Lowest", max: "Highest" } as const;
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const opsFor = (f: CatalogueField) => f.textOnly ? ["contains", "empty", "notEmpty"] : f.lookup ? ["in", "notIn", "empty", "notEmpty"] : OPS[f.type];
const sel = "border border-slate-200 rounded-lg px-2 py-1.5 text-sm bg-white";
const errText = (e: any, fallback: string) => { const m = e?.response?.data?.message; return Array.isArray(m) ? m.join(", ") : m || fallback; };

export interface BuilderSeed { saved?: SavedReport; config?: ReportConfig; nonce: number }

export default function ReportBuilder({ catalogue, seed, onSaved }: { catalogue: CatalogueDataset[]; seed?: BuilderSeed; onSaved: () => void }) {
  const qc = useQueryClient();
  const [cfg, setCfg] = useState<ReportConfig | null>(null);
  const [editing, setEditing] = useState<SavedReport | null>(null);
  const [result, setResult] = useState<ReportResult | null>(null);
  const [saveOpen, setSaveOpen] = useState(false);
  const resultRef = useRef<HTMLDivElement>(null);

  // Open a saved report (or a fresh one) when My Reports asks for it.
  useEffect(() => {
    if (!seed) return;
    setEditing(seed.saved ?? null);
    setCfg(seed.saved ? structuredClone(seed.saved.config) : seed.config ?? null);
    setResult(null);
  }, [seed?.nonce]); // eslint-disable-line react-hooks/exhaustive-deps

  const ds = catalogue.find((d) => d.key === cfg?.dataset);
  const fieldOf = (k: string) => ds?.fields.find((f) => f.key === k);
  const grouped = !!cfg?.groupBy?.length;

  const startWith = (d: CatalogueDataset) => {
    setEditing(null); setResult(null);
    setCfg({ dataset: d.key, columns: d.fields.filter((f) => f.default).map((f) => f.key), filters: [], sort: d.defaultSort });
  };
  const patch = (p: Partial<ReportConfig>) => { setCfg((c) => (c ? { ...c, ...p } : c)); setResult(null); };

  const run = useMutation({
    mutationFn: () => reportsService.run(cfg!),
    onSuccess: (r) => { setResult(r); setTimeout(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50); },
    onError: (e) => toast.error(errText(e, "Couldn't run the report"), { duration: 8000 }),
  });
  const exportX = useMutation({
    mutationFn: () => reportsService.exportXlsx(cfg!, editing?.name || ds!.label),
    onSuccess: (r) => {
      downloadBlob(r.blob, `${(editing?.name || ds!.label).replace(/[^\w\- ]+/g, "")}.xlsx`);
      if (r.truncated) toast(`Only the first 20,000 rows were exported. Add filters to narrow it down.`, { duration: 8000 });
    },
    onError: () => toast.error("Couldn't export. Run the report first to check for problems."),
  });

  if (!cfg || !ds) {
    return (
      <div>
        <p className="text-sm text-slate-600 mb-3">What is your report about?</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {catalogue.map((d) => (
            <button key={d.key} onClick={() => startWith(d)} className="text-left bg-white border border-slate-200 rounded-xl p-4 hover:border-[#0C447C] hover:shadow-sm transition">
              <p className="font-semibold text-sm text-slate-800">{d.label}</p>
              <p className="text-xs text-slate-500 mt-1">{d.description}</p>
              <p className="text-[11px] text-slate-400 mt-2">{d.fields.length} fields</p>
            </button>
          ))}
        </div>
        {catalogue.length === 0 && <p className="text-sm text-slate-500">Your role doesn't have access to any report data.</p>}
      </div>
    );
  }

  const remainingCols = ds.fields.filter((f) => !cfg.columns.includes(f.key));
  const numericFields = ds.fields.filter((f) => isNumeric(f.type));
  const sortOptions = grouped
    ? [...(cfg.groupBy || []).map((g) => ({ v: g.field, l: fieldOf(g.field)?.label || g.field })),
       ...(cfg.aggregates || [{ fn: "count" as const }]).map((a) => a.fn === "count" ? { v: "count", l: "Count" } : { v: `${a.fn}_${a.field}`, l: `${AGG_LABEL[a.fn]} ${fieldOf(a.field!)?.label}` })]
    : ds.fields.filter((f) => !(f.textOnly && !f.key.toLowerCase().includes("name"))).map((f) => ({ v: f.key, l: f.label }));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <button onClick={() => { setCfg(null); setEditing(null); setResult(null); }} className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800"><ChevronLeft size={15} />Data</button>
        <h3 className="font-semibold text-slate-800">{editing ? editing.name : `New ${ds.label} report`}</h3>
        <span className="text-xs text-slate-400">{ds.label}</span>
      </div>

      {/* Columns or grouping */}
      <Section icon={grouped ? Layers : Columns3} title={grouped ? "Summarise by" : "Columns"}
        action={<label className="inline-flex items-center gap-1.5 text-xs text-slate-600">
          <input type="checkbox" checked={grouped} onChange={(e) => {
            const g = ds.fields.find((f) => f.groupable && !f.textOnly);
            patch(e.target.checked && g ? { groupBy: [{ field: g.key, ...(g.type === "date" ? { dateUnit: "month" as const } : {}) }], aggregates: [{ fn: "count" }], sort: undefined } : { groupBy: [], aggregates: [], sort: ds.defaultSort });
          }} />Summarise (counts and totals per group)
        </label>}>
        {!grouped ? (
          <div className="flex flex-wrap items-center gap-2">
            {cfg.columns.map((k, i) => (
              <span key={k} className="inline-flex items-center gap-1 text-xs bg-slate-100 text-slate-700 rounded-full pl-2.5 pr-1 py-1">
                {fieldOf(k)?.label ?? k}
                <button title="Move left" disabled={i === 0} onClick={() => { const c = [...cfg.columns]; [c[i - 1], c[i]] = [c[i], c[i - 1]]; patch({ columns: c }); }} className="p-0.5 rounded hover:bg-slate-200 disabled:opacity-30"><ArrowUp size={11} className="-rotate-90" /></button>
                <button title="Move right" disabled={i === cfg.columns.length - 1} onClick={() => { const c = [...cfg.columns]; [c[i + 1], c[i]] = [c[i], c[i + 1]]; patch({ columns: c }); }} className="p-0.5 rounded hover:bg-slate-200 disabled:opacity-30"><ArrowDown size={11} className="-rotate-90" /></button>
                <button title={`Remove ${fieldOf(k)?.label}`} onClick={() => patch({ columns: cfg.columns.filter((x) => x !== k) })} className="p-0.5 rounded hover:bg-red-100 hover:text-red-600"><X size={11} /></button>
              </span>
            ))}
            {remainingCols.length > 0 && (
              <select aria-label="Add column" value="" onChange={(e) => e.target.value && patch({ columns: [...cfg.columns, e.target.value] })} className={`${sel} text-xs`}>
                <option value="">+ Add column</option>
                {remainingCols.map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}
              </select>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            {(cfg.groupBy || []).map((g, i) => {
              const f = fieldOf(g.field);
              return (
                <div key={i} className="flex flex-wrap items-center gap-2">
                  <span className="text-xs text-slate-500 w-10">{i === 0 ? "By" : "then"}</span>
                  <select aria-label={`Group by ${i + 1}`} value={g.field} className={sel} onChange={(e) => {
                    const nf = fieldOf(e.target.value)!;
                    const gb = [...cfg.groupBy!]; gb[i] = { field: nf.key, ...(nf.type === "date" ? { dateUnit: "month" as const } : {}) }; patch({ groupBy: gb, sort: undefined });
                  }}>
                    {ds.fields.filter((x) => x.groupable).map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}
                  </select>
                  {f?.type === "date" && (
                    <select aria-label="Date unit" value={g.dateUnit || "month"} className={sel} onChange={(e) => { const gb = [...cfg.groupBy!]; gb[i] = { ...g, dateUnit: e.target.value as any }; patch({ groupBy: gb }); }}>
                      <option value="day">per day</option><option value="month">per month</option><option value="year">per year</option>
                    </select>
                  )}
                  {cfg.groupBy!.length > 1 && <button title="Remove" onClick={() => patch({ groupBy: cfg.groupBy!.filter((_, j) => j !== i), sort: undefined })} className="p-1 text-slate-400 hover:text-red-600"><X size={14} /></button>}
                </div>
              );
            })}
            {cfg.groupBy!.length < 2 && <button onClick={() => { const g = ds.fields.find((f) => f.groupable && !cfg.groupBy!.some((x) => x.field === f.key)); if (g) patch({ groupBy: [...cfg.groupBy!, { field: g.key, ...(g.type === "date" ? { dateUnit: "month" as const } : {}) }] }); }} className="text-xs text-[#0C447C] hover:underline ml-12">+ and then by…</button>}
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
              <span className="text-xs text-slate-500 w-10">Show</span>
              {(cfg.aggregates || []).map((a, i) => (
                <span key={i} className="inline-flex items-center gap-1 text-xs bg-emerald-50 text-emerald-800 rounded-full pl-2.5 pr-1 py-1">
                  {a.fn === "count" ? "Count" : `${AGG_LABEL[a.fn]} ${fieldOf(a.field!)?.label}`}
                  {a.fn !== "count" && <button title="Remove" onClick={() => patch({ aggregates: cfg.aggregates!.filter((_, j) => j !== i), sort: undefined })} className="p-0.5 rounded hover:bg-emerald-100"><X size={11} /></button>}
                </span>
              ))}
              {numericFields.length > 0 && (
                <select aria-label="Add summary" value="" className={`${sel} text-xs`} onChange={(e) => {
                  const [fn, field] = e.target.value.split(":");
                  if (fn && !cfg.aggregates!.some((a) => a.fn === fn && a.field === field)) patch({ aggregates: [...cfg.aggregates!, { fn: fn as any, field }] });
                }}>
                  <option value="">+ Add total / average</option>
                  {numericFields.flatMap((f) => (["sum", "avg", "min", "max"] as const).map((fn) => <option key={fn + f.key} value={`${fn}:${f.key}`}>{AGG_LABEL[fn]} {f.label}</option>))}
                </select>
              )}
            </div>
          </div>
        )}
      </Section>

      {/* Filters */}
      <Section icon={FilterIcon} title="Filters" action={<button onClick={() => { const f = ds.fields[0]; patch({ filters: [...cfg.filters, { field: f.key, op: opsFor(f)[0] }] }); }} className="text-xs text-[#0C447C] hover:underline inline-flex items-center gap-1"><Plus size={12} />Add filter</button>}>
        {cfg.filters.length === 0 ? <p className="text-xs text-slate-400">No filters: every {ds.label.toLowerCase()} record is included.</p> : (
          <div className="space-y-2">
            {cfg.filters.map((flt, i) => (
              <FilterRow key={i} ds={ds} filter={flt}
                onChange={(nf) => { const fs = [...cfg.filters]; fs[i] = nf; patch({ filters: fs }); }}
                onRemove={() => patch({ filters: cfg.filters.filter((_, j) => j !== i) })} />
            ))}
          </div>
        )}
      </Section>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-slate-500">Sort by</span>
        <select aria-label="Sort by" value={cfg.sort?.field || ""} className={sel} onChange={(e) => patch({ sort: e.target.value ? { field: e.target.value, dir: cfg.sort?.dir || "asc" } : undefined })}>
          {grouped && <option value="">Group order</option>}
          {sortOptions.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}
        </select>
        <select aria-label="Sort direction" value={cfg.sort?.dir || "asc"} className={sel} onChange={(e) => cfg.sort && patch({ sort: { ...cfg.sort, dir: e.target.value as any } })}>
          <option value="asc">A → Z / low → high</option><option value="desc">Z → A / high → low</option>
        </select>
        <div className="ml-auto flex flex-wrap gap-2">
          <button onClick={() => run.mutate()} disabled={run.isPending || (!grouped && !cfg.columns.length)} className="inline-flex items-center gap-1.5 text-sm font-medium text-white bg-[#0C447C] hover:bg-[#0b3d6e] rounded-lg px-4 py-2 disabled:opacity-50">
            <Play size={14} />{run.isPending ? "Running…" : "Run report"}
          </button>
          <button onClick={() => setSaveOpen(true)} className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg px-3 py-2">
            <Save size={14} />{editing?.canEdit ? "Save" : "Save as…"}
          </button>
        </div>
      </div>

      {result && (
        <div ref={resultRef} className="bg-white border border-slate-200 rounded-xl">
          <div className="flex flex-wrap items-center gap-3 px-4 py-3 border-b border-slate-100">
            <p className="text-sm font-semibold text-slate-800">{result.total.toLocaleString()} {result.grouped ? "group" : "record"}{result.total === 1 ? "" : "s"}</p>
            {result.truncated && <span className="text-xs text-amber-700 bg-amber-50 rounded px-2 py-0.5">Showing the first {result.rows.length.toLocaleString()}. Export to get them all.</span>}
            <div className="ml-auto flex gap-2">
              <button onClick={() => exportX.mutate()} disabled={exportX.isPending} className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg px-2.5 py-1.5 hover:bg-slate-50"><FileSpreadsheet size={13} />{exportX.isPending ? "Exporting…" : "Excel"}</button>
              <button onClick={() => { if (!printReport(editing?.name || `${ds.label} report`, `${result.total.toLocaleString()} ${result.grouped ? "groups" : "records"} · ${new Date(result.generatedAt).toLocaleString()}${result.truncated ? " · first rows only" : ""}`, result)) toast.error("Allow pop-ups to print"); }}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg px-2.5 py-1.5 hover:bg-slate-50"><Printer size={13} />Print / PDF</button>
            </div>
          </div>
          <ResultTable result={result} />
        </div>
      )}

      {saveOpen && <SaveDialog cfg={cfg} editing={editing} dsLabel={ds.label} onClose={() => setSaveOpen(false)} onSaved={(r) => {
        setEditing({ ...r, canEdit: true }); setSaveOpen(false); qc.invalidateQueries({ queryKey: ["reports", "saved"] }); onSaved();
      }} />}
    </div>
  );
}

function Section({ icon: Icon, title, action, children }: { icon: any; title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4">
      <div className="flex items-center justify-between mb-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 inline-flex items-center gap-1.5"><Icon size={13} />{title}</p>
        {action}
      </div>
      {children}
    </div>
  );
}

function FilterRow({ ds, filter, onChange, onRemove }: { ds: CatalogueDataset; filter: ReportFilter; onChange: (f: ReportFilter) => void; onRemove: () => void }) {
  const f = ds.fields.find((x) => x.key === filter.field)!;
  const ops = opsFor(f);
  const needsList = filter.op === "in" || filter.op === "notIn";
  const values = useQuery({
    queryKey: ["reports", "values", ds.key, f.key],
    queryFn: () => reportsService.values(ds.key, f.key),
    enabled: needsList && !f.options && f.distinct,
    staleTime: 5 * 60 * 1000,
  });
  const choices = f.options ?? values.data ?? [];
  const input = (key: "value" | "value2", type: string, ph?: string) => (
    <input aria-label={`${f.label} ${key === "value2" ? "to" : "value"}`} type={type} value={filter[key] ?? ""} placeholder={ph}
      onChange={(e) => onChange({ ...filter, [key]: e.target.value })} className={`${sel} ${type === "text" ? "w-48" : "w-36"}`} />
  );
  const kind = f.type === "date" ? "date" : isNumeric(f.type) ? "number" : "text";

  return (
    <div className="flex flex-wrap items-center gap-2">
      <select aria-label="Filter field" value={f.key} className={sel} onChange={(e) => { const nf = ds.fields.find((x) => x.key === e.target.value)!; onChange({ field: nf.key, op: opsFor(nf)[0] }); }}>
        {ds.fields.map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}
      </select>
      <select aria-label="Filter condition" value={filter.op} className={sel} onChange={(e) => onChange({ field: f.key, op: e.target.value })}>
        {ops.map((o) => <option key={o} value={o}>{OP_LABEL[o]}</option>)}
      </select>
      {NO_VALUE.has(filter.op) ? null
        : filter.op === "lastNDays" ? <>{input("value", "number", "e.g. 30")}<span className="text-xs text-slate-500">days</span></>
          : filter.op === "between" ? <>{input("value", kind)}<span className="text-xs text-slate-500">and</span>{input("value2", kind)}</>
            : needsList ? <MultiPick label={f.label} choices={choices} loading={values.isLoading && values.fetchStatus !== "idle"} value={Array.isArray(filter.value) ? filter.value : []} onChange={(v) => onChange({ ...filter, value: v })} />
              : input("value", kind)}
      <button title="Remove filter" onClick={onRemove} className="p-1 text-slate-400 hover:text-red-600"><X size={14} /></button>
    </div>
  );
}

function MultiPick({ label, choices, value, loading, onChange }: { label: string; choices: { value: string; label: string }[]; value: string[]; loading: boolean; onChange: (v: string[]) => void }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const names = value.map((v) => choices.find((c) => c.value === v)?.label ?? v);
  if (!loading && choices.length === 0) {
    // No list of values for this field: type them, comma-separated.
    return <input aria-label={`${label} values`} value={text || value.join(", ")} placeholder="Type values, comma-separated" onChange={(e) => { setText(e.target.value); onChange(e.target.value.split(",").map((x) => x.trim()).filter(Boolean)); }} className={`${sel} w-64`} />;
  }
  return (
    <div className="relative">
      <button type="button" aria-label={`${label} values`} onClick={() => setOpen((o) => !o)} className={`${sel} min-w-[12rem] max-w-xs text-left truncate`}>
        {loading ? "Loading…" : names.length ? names.join(", ") : `Choose ${label.toLowerCase()}…`}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute z-20 mt-1 w-64 max-h-64 overflow-y-auto bg-white border border-slate-200 rounded-lg shadow-lg p-1">
            {choices.map((c) => (
              <label key={c.value} className="flex items-center gap-2 px-2 py-1.5 text-sm rounded hover:bg-slate-50 cursor-pointer">
                <input type="checkbox" checked={value.includes(c.value)} onChange={(e) => onChange(e.target.checked ? [...value, c.value] : value.filter((x) => x !== c.value))} />
                {c.label}
              </label>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function ResultTable({ result }: { result: ReportResult }) {
  if (!result.rows.length) return <p className="text-sm text-slate-500 text-center py-10">Nothing matches these filters.</p>;
  return (
    <div className="overflow-auto max-h-[560px]">
      <table className="w-full text-xs">
        <thead className="bg-slate-50 sticky top-0">
          <tr>{result.columns.map((c) => <th key={c.key} className={`px-3 py-2 font-semibold text-slate-600 whitespace-nowrap ${isNumeric(c.type) ? "text-right" : "text-left"}`}>{c.label}</th>)}</tr>
        </thead>
        <tbody>
          {result.rows.map((r, i) => (
            <tr key={i} className="border-t border-slate-50 hover:bg-slate-50/60">
              {result.columns.map((c) => <td key={c.key} className={`px-3 py-1.5 text-slate-700 ${isNumeric(c.type) ? "text-right tabular-nums" : ""}`}>{formatCell(r[c.key], c.type) || (r[c.key] === null && result.grouped ? <span className="text-slate-400">(blank)</span> : "")}</td>)}
            </tr>
          ))}
          {result.totals && (
            <tr className="border-t-2 border-slate-200 bg-slate-50 font-semibold">
              {result.columns.map((c, i) => <td key={c.key} className={`px-3 py-2 ${isNumeric(c.type) ? "text-right tabular-nums" : ""}`}>{i === 0 ? "Total (all records)" : result.totals![c.key] !== undefined ? formatCell(result.totals![c.key], c.type) : ""}</td>)}
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

function SaveDialog({ cfg, editing, dsLabel, onClose, onSaved }: { cfg: ReportConfig; editing: SavedReport | null; dsLabel: string; onClose: () => void; onSaved: (r: SavedReport) => void }) {
  const overwrite = !!editing?.canEdit;
  const [name, setName] = useState(overwrite ? editing!.name : editing ? `${editing.name} (copy)` : "");
  const [description, setDescription] = useState(editing?.description || "");
  const [shared, setShared] = useState(editing?.shared ?? false);
  const s0: Schedule = (overwrite && editing?.schedule) || { enabled: false };
  const [sched, setSched] = useState<Schedule>({ frequency: "weekly", dayOfWeek: 1, dayOfMonth: 1, hour: 7, ...s0 });
  const [recipients, setRecipients] = useState((s0.recipients || []).join(", "));
  const body = useMemo(() => ({
    name, description, shared, config: cfg,
    schedule: sched.enabled ? { ...sched, recipients: recipients.split(/[,;\s]+/).filter(Boolean) } : { enabled: false },
  }), [name, description, shared, cfg, sched, recipients]);
  const save = useMutation({
    mutationFn: () => (overwrite ? reportsService.update(editing!._id, body as any) : reportsService.create(body as any)),
    onSuccess: (r) => { toast.success(overwrite ? "Report saved" : "Report saved to My Reports"); onSaved(r); },
    onError: (e) => toast.error(errText(e, "Couldn't save the report")),
  });
  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-start justify-center overflow-y-auto py-16 px-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg p-5 space-y-4">
        <div className="flex items-center justify-between"><p className="font-semibold text-slate-800">{overwrite ? "Save report" : "Save as a new report"}</p><button onClick={onClose} title="Close" className="p-1 text-slate-400 hover:text-slate-600"><X size={18} /></button></div>
        <label className="block"><span className="text-xs font-semibold text-slate-600">Name *</span>
          <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder={`e.g. ${dsLabel} by class`} className="mt-1 w-full border border-slate-200 rounded-lg px-3 py-2 text-sm" /></label>
        <label className="block"><span className="text-xs font-semibold text-slate-600">Description</span>
          <input value={description} onChange={(e) => setDescription(e.target.value)} className="mt-1 w-full border border-slate-200 rounded-lg px-3 py-2 text-sm" /></label>
        <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={shared} onChange={(e) => setShared(e.target.checked)} />Share with colleagues who can see {dsLabel.toLowerCase()} data</label>
        <div className="border-t border-slate-100 pt-3">
          <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={!!sched.enabled} onChange={(e) => setSched((s) => ({ ...s, enabled: e.target.checked }))} /><CalendarClock size={15} />Email this report on a schedule</label>
          {sched.enabled && (
            <div className="mt-3 space-y-3 pl-6">
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <select aria-label="How often" value={sched.frequency} onChange={(e) => setSched((s) => ({ ...s, frequency: e.target.value as any }))} className={sel}>
                  <option value="daily">Every day</option><option value="weekly">Every week</option><option value="monthly">Every month</option>
                </select>
                {sched.frequency === "weekly" && <select aria-label="Day of week" value={sched.dayOfWeek} onChange={(e) => setSched((s) => ({ ...s, dayOfWeek: Number(e.target.value) }))} className={sel}>{DAYS.map((d, i) => <option key={d} value={i}>on {d}</option>)}</select>}
                {sched.frequency === "monthly" && <select aria-label="Day of month" value={sched.dayOfMonth} onChange={(e) => setSched((s) => ({ ...s, dayOfMonth: Number(e.target.value) }))} className={sel}>{Array.from({ length: 28 }, (_, i) => <option key={i} value={i + 1}>on day {i + 1}</option>)}</select>}
                <select aria-label="Time" value={sched.hour} onChange={(e) => setSched((s) => ({ ...s, hour: Number(e.target.value) }))} className={sel}>{Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>at {String(h).padStart(2, "0")}:00</option>)}</select>
              </div>
              <label className="block"><span className="text-xs font-semibold text-slate-600">Send to (up to 10 emails)</span>
                <input value={recipients} onChange={(e) => setRecipients(e.target.value)} placeholder="principal@school.pk, accounts@school.pk" className="mt-1 w-full border border-slate-200 rounded-lg px-3 py-2 text-sm" /></label>
              <p className="text-[11px] text-slate-400">Sent as an Excel file, Pakistan time. It shows what you can see now, even if others receive it.</p>
            </div>
          )}
        </div>
        <div className="flex gap-2 pt-1">
          <button onClick={onClose} className="flex-1 py-2 text-sm border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-600">Cancel</button>
          <button onClick={() => save.mutate()} disabled={!name.trim() || save.isPending} className="flex-1 py-2 text-sm bg-[#0C447C] text-white rounded-lg hover:bg-[#0b3d6e] disabled:opacity-50">{save.isPending ? "Saving…" : "Save"}</button>
        </div>
      </div>
    </div>
  );
}
