import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { LayoutGrid, Wand2, Bookmark, Trash2, Users, CalendarClock, FolderOpen } from "lucide-react";
import reportsService, { type SavedReport } from "../../services/reports.service";
import ReportCenter from "./ReportCenter";
import ReportBuilder, { type BuilderSeed } from "./ReportBuilder";
import { initialTab } from "../../lib/initialTab";

type Tab = "center" | "builder" | "saved";
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function ReportsPage() {
  const qc = useQueryClient();
  const catalogue = useQuery({ queryKey: ["reports", "catalogue"], queryFn: reportsService.catalogue, retry: false, staleTime: 10 * 60 * 1000 });
  const canBuild = (catalogue.data?.length ?? 0) > 0;
  const [tab, setTab] = useState<Tab>(() => initialTab<Tab>(["center", "builder", "saved"], "center"));
  const [seed, setSeed] = useState<BuilderSeed>();
  const saved = useQuery({ queryKey: ["reports", "saved"], queryFn: reportsService.saved, enabled: canBuild });
  const remove = useMutation({
    mutationFn: (id: string) => reportsService.remove(id),
    onSuccess: () => { toast.success("Report deleted"); qc.invalidateQueries({ queryKey: ["reports", "saved"] }); },
    onError: () => toast.error("Couldn't delete the report"),
  });

  const tabs: { id: Tab; label: string; icon: any }[] = [
    { id: "center", label: "Report Center", icon: LayoutGrid },
    ...(canBuild ? [{ id: "builder" as Tab, label: "Report Builder", icon: Wand2 }, { id: "saved" as Tab, label: `My Reports${saved.data?.length ? ` (${saved.data.length})` : ""}`, icon: Bookmark }] : []),
  ];
  const open = (r?: SavedReport) => { setSeed({ saved: r, nonce: Date.now() }); setTab("builder"); };

  return (
    <div className="flex flex-col h-full">
      <div className="px-6 pt-6 pb-0 bg-white border-b border-slate-100">
        <h1 className="text-xl font-semibold text-slate-800">Reports</h1>
        <p className="text-sm text-slate-500 mb-3">Every report in Eldermin in one place, and a builder for the ones that don't exist yet.</p>
        <div className="flex gap-1">
          {tabs.map((t) => (
            <button key={t.id} onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-sm border-b-2 -mb-px ${tab === t.id ? "border-[#0C447C] text-[#0C447C] font-medium" : "border-transparent text-slate-500 hover:text-slate-700"}`}>
              <t.icon size={15} />{t.label}
            </button>
          ))}
        </div>
      </div>
      <div className="flex-1 overflow-y-auto p-6 bg-slate-50">
        <div className="max-w-6xl">
          {tab === "center" && <ReportCenter canBuild={canBuild} onBuild={() => open()} />}
          {tab === "builder" && canBuild && <ReportBuilder catalogue={catalogue.data!} seed={seed} onSaved={() => undefined} />}
          {tab === "saved" && canBuild && (
            saved.isLoading ? <p className="text-sm text-slate-400">Loading…</p> : !saved.data?.length ? (
              <div className="text-center py-14">
                <Bookmark size={28} className="mx-auto text-slate-300 mb-2" />
                <p className="text-sm text-slate-500">No saved reports yet. Build one and press Save.</p>
                <button onClick={() => open()} className="mt-3 text-sm text-[#0C447C] hover:underline">Open the Report Builder</button>
              </div>
            ) : (
              <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
                {saved.data.map((r) => {
                  const ds = catalogue.data?.find((d) => d.key === r.dataset);
                  const s = r.schedule;
                  return (
                    <div key={r._id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                      <div className="flex-1 min-w-[14rem]">
                        <p className="font-medium text-sm text-slate-800">{r.name}</p>
                        <p className="text-xs text-slate-500">{ds?.label ?? r.dataset}{r.description ? ` · ${r.description}` : ""}{!r.canEdit && r.ownerName ? ` · by ${r.ownerName}` : ""}</p>
                        <div className="flex flex-wrap gap-1.5 mt-1 text-[11px]">
                          {r.shared && <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 text-slate-600"><Users size={11} />Shared</span>}
                          {s?.enabled && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-blue-50 text-[#0C447C]" title={s.lastStatus ? `Last run: ${s.lastStatus}` : undefined}>
                              <CalendarClock size={11} />
                              {s.frequency === "daily" ? "Daily" : s.frequency === "weekly" ? `Weekly, ${DAYS[s.dayOfWeek ?? 1]}` : `Monthly, day ${s.dayOfMonth}`} at {String(s.hour ?? 7).padStart(2, "0")}:00 → {s.recipients?.length} recipient{s.recipients?.length === 1 ? "" : "s"}
                            </span>
                          )}
                          {s?.lastStatus && <span className={`px-1.5 py-0.5 rounded ${/^Sent/.test(s.lastStatus) ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>{s.lastStatus}</span>}
                        </div>
                      </div>
                      <button onClick={() => open(r)} className="inline-flex items-center gap-1.5 text-xs font-medium text-white bg-[#0C447C] hover:bg-[#0b3d6e] rounded-lg px-3 py-1.5"><FolderOpen size={13} />Open</button>
                      {r.canEdit && (
                        <button title="Delete" onClick={() => { if (window.confirm(`Delete "${r.name}"?${s?.enabled ? " Its scheduled emails stop too." : ""}`)) remove.mutate(r._id); }}
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50"><Trash2 size={15} /></button>
                      )}
                    </div>
                  );
                })}
              </div>
            )
          )}
        </div>
      </div>
    </div>
  );
}
