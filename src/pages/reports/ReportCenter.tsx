import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Search, ArrowUpRight, Wand2 } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import { getVisibleNavGroups } from "../../components/layout/Sidebar";
import { REPORT_CATALOGUE } from "./reportCatalogue";

/** Every ready-made report the user can open, grouped by module and searchable. */
export default function ReportCenter({ onBuild, canBuild }: { onBuild: () => void; canBuild: boolean }) {
  const { canAccess, hasModule } = useAuth();
  const [q, setQ] = useState("");
  const visiblePaths = useMemo(() => new Set(getVisibleNavGroups(canAccess, hasModule).flatMap((g) => g.items.map((i) => i.href))), [canAccess, hasModule]);
  const entries = REPORT_CATALOGUE.filter((e) => visiblePaths.has(e.href.split("?")[0]));
  const needle = q.trim().toLowerCase();
  const shown = needle ? entries.filter((e) => `${e.module} ${e.name} ${e.description}`.toLowerCase().includes(needle)) : entries;
  const modules = [...new Set(shown.map((e) => e.module))];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[16rem] max-w-md">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search reports, e.g. dues, attendance, salary" aria-label="Search reports"
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0C447C]/30" />
        </div>
        <span className="text-xs text-slate-500">{shown.length} report{shown.length === 1 ? "" : "s"}</span>
        {canBuild && (
          <button onClick={onBuild} className="ml-auto inline-flex items-center gap-1.5 text-sm font-medium text-white bg-[#0C447C] hover:bg-[#0b3d6e] rounded-lg px-3 py-2">
            <Wand2 size={15} />Build your own report
          </button>
        )}
      </div>

      {modules.length === 0 && <p className="text-sm text-slate-500 py-10 text-center">No reports match "{q}".</p>}
      {modules.map((m) => (
        <section key={m}>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">{m}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {shown.filter((e) => e.module === m).map((e) => (
              <Link key={e.module + e.name} to={e.href}
                className="group bg-white border border-slate-200 rounded-xl p-4 hover:border-[#0C447C] hover:shadow-sm transition flex flex-col">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-semibold text-sm text-slate-800">{e.name}</p>
                  <ArrowUpRight size={15} className="text-slate-300 group-hover:text-[#0C447C] shrink-0" />
                </div>
                <p className="text-xs text-slate-500 mt-1 flex-1">{e.description}</p>
                <div className="flex flex-wrap gap-1.5 mt-3 text-[11px]">
                  {e.hint && <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">{e.hint}</span>}
                  {e.formats && <span className="px-1.5 py-0.5 rounded bg-blue-50 text-[#0C447C]">{e.formats}</span>}
                </div>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
