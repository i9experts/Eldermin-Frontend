import { useState, useEffect } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  PieChart, Pie, Cell, ResponsiveContainer,
} from "recharts";
import type { LucideIcon } from "lucide-react";
import {
  LayoutDashboard, FileText, CheckSquare, ShoppingCart, Package, Truck,
  Archive, Cpu, BarChart2, Plus, Download, Eye, Edit2, Trash2,
  CheckCircle, XCircle, RotateCcw, AlertTriangle, DollarSign, RefreshCw,
  Settings as SettingsIcon, Send,
} from "lucide-react";
import MasterSettingsTab from "./MasterSettingsTab";
import type { ProcTab, Requisition, PurchaseOrder, GRN, Vendor, InventoryItem, Asset, Approval } from "./types";
import { MONTHLY_DATA, CATEGORY_SPEND, PR_CATEGORIES } from "./types";
import { useRealCampuses } from "../teaching/tabs/shared";
import { getCurrentAcademicYear } from "../../lib/academicYear";
import organizationService from "../../services/organization.service";
import type { ToastItem } from "./modals";
import {
  Badge, statusBV, Btn, Card, CardHeader, KPI, SearchBar, THead, Pagination, IconBtn,
  Toast, ConfirmDialog, RequisitionModal, ApprovalModal, POModal, GRNModal,
  VendorModal, InventoryModal, StockAdjustModal, AssetModal, ReportFilterModal,
  ScheduleReportModal,
} from "./modals";
import type { ReportFormat, ReportGenerateFilters } from "./modals";
import {
  useProcurementDashboard,
  useVendors, useCreateVendor, useUpdateVendor,
  usePRs, useCreatePR, useUpdatePR, useSubmitPR, useApprovePR, useRejectPR,
  usePOs, useCreatePO, useUpdatePO, useApprovePO, useCancelPO,
  useGRNs, useCreateGRN, useVerifyGRN, useUpdateGRN,
  useInventory, useCreateInventoryItem, useUpdateInventoryItem, useDeleteInventoryItem, useAdjustStock,
  useInventorySummary,
  useAssets, useCreateAsset, useUpdateAsset, useDeleteAsset,
  useDownloadReportExport, useCreateScheduledReport,
  useVendorCategories, useSeedProcurementSettingsDefaults,
} from "../../hooks/useProcurement";
import * as procApi from "../../services/procurement.api";
import { ModuleHeader } from "../../components/layout/ModuleHeader";
import { TabBar } from "../../components/layout/TabBar";
import ModuleTourButton from "../../components/tour/ModuleTourButton";
import { buildModuleTourSteps } from "../../components/tour/moduleTourSteps";
import { initialTab } from "../../lib/initialTab";

const PIE_COLORS = ["#0C447C","#059669","#d97706","#7c3aed","#dc2626"];

const TABS: { id: ProcTab; label: string; icon: LucideIcon }[] = [
  { id:"dashboard",       label:"Dashboard",       icon:LayoutDashboard },
  { id:"requisitions",    label:"Requisitions",    icon:FileText },
  { id:"approvals",       label:"Approvals",       icon:CheckSquare },
  { id:"purchase-orders", label:"Purchase Orders", icon:ShoppingCart },
  { id:"grn",             label:"GRN",             icon:Package },
  { id:"vendors",         label:"Vendors",         icon:Truck },
  { id:"inventory",       label:"Inventory",       icon:Archive },
  { id:"assets",          label:"Assets",          icon:Cpu },
  { id:"reports",         label:"Reports",         icon:BarChart2 },
  { id:"settings",        label:"Master Settings", icon:SettingsIcon },
];

function useToast() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toast = (msg: string, type: ToastItem["type"] = "success") => {
    const id = Date.now();
    setToasts(p => [...p, { id, msg, type }]);
    setTimeout(() => setToasts(p => p.filter(t => t.id !== id)), 3000);
  };
  return { toasts, toast };
}

function Spinner() {
  return (
    <div className="flex items-center justify-center py-12">
      <div className="w-6 h-6 border-2 border-[#0C447C] border-t-transparent rounded-full animate-spin" />
    </div>
  );
}

function EmptyState({ message = "No records found" }: { message?: string }) {
  return (
    <tr>
      <td colSpan={12} className="px-4 py-12 text-center text-sm text-slate-400">{message}</td>
    </tr>
  );
}

// ─── DASHBOARD TAB ────────────────────────────────────────────────────────────
function DashboardTab({ onNav }: { onNav: (t: ProcTab) => void }) {
  const { data, isLoading } = useProcurementDashboard();
  const stats = (data as any)?.stats ?? {};

  if (isLoading) return <Spinner />;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <KPI label="Total Vendors"    value={String(stats.totalVendors    ?? 0)} sub="Registered"   trend={0} icon={Truck}         />
        <KPI label="Active Vendors"   value={String(stats.activeVendors   ?? 0)} sub="Approved"     trend={0} icon={Truck}         color="#059669" />
        <KPI label="Open POs"         value={String(stats.activePOs       ?? 0)} sub="In progress"  trend={0} icon={ShoppingCart}  />
        <KPI label="Total Spend"      value={`PKR ${((stats.totalSpend ?? 0) / 1000).toFixed(0)}K`} sub="All time" trend={0} icon={DollarSign} />
        <KPI label="Low Stock Items"  value={String((stats.lowStockItems ?? 0) + (stats.outOfStockItems ?? 0))} sub="Need reorder" trend={0} icon={AlertTriangle} color="#dc2626" />
      </div>
      <div className="grid grid-cols-3 gap-4">
        <Card className="col-span-2">
          <CardHeader title="Monthly Procurement Spend" />
          <div className="p-4">
            <ResponsiveContainer width="100%" height={200}>
              <AreaChart data={MONTHLY_DATA}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Area type="monotone" dataKey="spend" stroke="#0C447C" fill="#0C447C22" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card>
          <CardHeader title="Category Spend" />
          <div className="p-4">
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie data={CATEGORY_SPEND} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={70} label>
                  {CATEGORY_SPEND.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>
      <Card>
        <CardHeader title="Quick Actions" />
        <div className="p-4 grid grid-cols-4 gap-3">
          {([
            { label:"New Requisition",    tab:"requisitions"    as ProcTab, icon:FileText,    color:"#0C447C" },
            { label:"New Purchase Order", tab:"purchase-orders" as ProcTab, icon:ShoppingCart, color:"#059669" },
            { label:"Record GRN",         tab:"grn"             as ProcTab, icon:Package,     color:"#d97706" },
            { label:"Add Vendor",         tab:"vendors"         as ProcTab, icon:Truck,       color:"#7c3aed" },
          ] as { label:string; tab:ProcTab; icon:LucideIcon; color:string }[]).map(a => (
            <button key={a.label} onClick={() => onNav(a.tab)}
              className="flex flex-col items-center gap-2 p-4 rounded-xl border border-slate-100 hover:border-slate-200 hover:shadow-sm transition-all">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: a.color + "18" }}>
                <a.icon size={20} style={{ color: a.color }} />
              </div>
              <span className="text-xs font-medium text-slate-600">{a.label}</span>
            </button>
          ))}
        </div>
      </Card>
    </div>
  );
}

// ─── REQUISITIONS TAB ─────────────────────────────────────────────────────────
function RequisitionsTab({ toast }: { toast: (msg: string, type?: ToastItem["type"]) => void }) {
  const qc = useQueryClient();
  const [modal, setModal] = useState<{ type:"create"|"edit"|"view"; data?: Requisition & { _apiId?: string } } | null>(null);
  const [poModal, setPoModal] = useState<(Requisition & { _apiId: string }) | null>(null);
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);

  const { data: apiData, isLoading } = usePRs({ page, limit, search: q || undefined });
  const createPR = useCreatePR();
  const updatePR = useUpdatePR();
  const submitPR = useSubmitPR();
  const { data: vendorData } = useVendors({ limit: 200 });
  const vendors: { _id: string; name: string }[] = ((vendorData as any)?.data ?? []);
  const createPO = useCreatePO();
  const { data: campuses = [] } = useRealCampuses();
  const { data: departments = [] } = useQuery({ queryKey: ["departments-for-dropdown"], queryFn: () => organizationService.getDepartments() });
  const campusName = (id: string) => (campuses as any[]).find(c => c._id === id)?.name ?? id;
  const deptName = (id: string) => (departments as any[]).find((d: any) => d._id === id)?.name ?? id;
  const categoryLabel = (v: string) => PR_CATEGORIES.find(c => c.value === v)?.label ?? v;

  const rows: (Requisition & { _apiId: string })[] = ((apiData as any)?.data ?? []).map((pr: any) => ({
    id:            pr.prNumber ?? "",
    campus:        pr.campusId ? campusName(pr.campusId) : "—",
    campusId:      pr.campusId ?? "",
    dept:          pr.departmentId ? deptName(pr.departmentId) : "—",
    departmentId:  pr.departmentId ?? "",
    category:      pr.category ?? "",
    by:            pr.requestedBy ?? "—",
    items:         (pr.items ?? []).length,
    amount:        pr.estimatedTotal ?? 0,
    priority:      pr.priority ? (pr.priority.charAt(0).toUpperCase() + pr.priority.slice(1)) : "Medium",
    status:        (() => {
      const s = pr.status as string;
      const m: Record<string, string> = { draft:"Draft", submitted:"Submitted", under_review:"Pending", approved:"Approved", rejected:"Rejected", po_raised:"Ordered", completed:"Received", cancelled:"Cancelled" };
      return m[s] ?? s;
    })(),
    date:          pr.createdAt ? new Date(pr.createdAt).toISOString().slice(0,10) : "—",
    justification: pr.description ?? pr.title ?? "",
    lineItems:     (pr.items ?? []).map((i: any) => ({ name: i.itemName ?? i.description ?? "", qty: i.quantity ?? 0, unit: i.unit ?? "Piece", unitCost: i.estimatedUnitPrice ?? 0 })),
    _apiId:        pr._id,
  }));

  const list = rows;
  const meta = (apiData as any)?.meta ?? {};
  const total = meta.total ?? rows.length;
  const pages = meta.pages ?? Math.max(1, Math.ceil(total / limit));
  // Cosmetic preview only — the real prNumber is assigned sequentially by the
  // backend (see PurchaseRequestSchema's pre('validate') hook) once created.
  const next = `PR-${new Date().getFullYear()}-${String(1000 + total).padStart(4,"0")}`;

  const save = (r: Requisition) => {
    if (modal?.type === "create") {
      const title = r.justification?.trim()
        || `${categoryLabel(r.category || "other")} requisition${r.dept ? ` — ${r.dept}` : ""}`;
      createPR.mutate({
        title,
        description:   r.justification,
        category:      r.category || "other",
        campusId:      r.campusId || undefined,
        departmentId:  r.departmentId || undefined,
        priority:      r.priority?.toLowerCase() || "medium",
        requestedBy:   r.by,
        items:         (r.lineItems ?? []).map(l => ({
          itemName:            l.name,
          quantity:            l.qty,
          unit:                l.unit,
          estimatedUnitPrice:  l.unitCost,
          estimatedTotal:      l.qty * l.unitCost,
        })),
        academicYear: getCurrentAcademicYear(),
      }, {
        onSuccess: () => { toast("Requisition created"); setModal(null); },
        onError: () => { toast("Failed to create requisition", "error"); setModal(null); },
      });
    } else if (modal?.type === "edit" && modal.data?._apiId) {
      updatePR.mutate({
        id: modal.data._apiId,
        data: {
          title: r.justification?.trim()
            || `${categoryLabel(r.category || "other")} requisition${r.dept ? ` — ${r.dept}` : ""}`,
          description:  r.justification,
          category:     r.category || "other",
          campusId:     r.campusId || undefined,
          departmentId: r.departmentId || undefined,
          priority:     r.priority?.toLowerCase() || "medium",
          items:        (r.lineItems ?? []).map(l => ({
            itemName:            l.name,
            quantity:            l.qty,
            unit:                l.unit,
            estimatedUnitPrice:  l.unitCost,
            estimatedTotal:      l.qty * l.unitCost,
          })),
        },
      }, {
        onSuccess: () => { toast("Requisition updated"); setModal(null); },
        onError:   () => { toast("Failed to update requisition — it may already be submitted", "error"); setModal(null); },
      });
    } else {
      setModal(null);
    }
  };

  const submit = (r: Requisition) => {
    submitPR.mutate((r as any)._apiId, {
      onSuccess: () => toast(`${r.id} submitted for approval`),
      onError:   () => toast(`Failed to submit ${r.id}`, "error"),
    });
  };

  const saveNewPO = (p: PurchaseOrder) => {
    createPO.mutate({
      vendorName:        p.vendor,
      vendorId:          p.vendorId || undefined,
      title:             `PO for ${p.vendor}`,
      campusId:          p.campusId || undefined,
      purchaseRequestId: p.purchaseRequestId,
      items: (p.lineItems ?? []).map(l => ({
        itemName:  l.name,
        quantity:  l.qty,
        unit:      l.unit,
        unitPrice: l.unitCost,
        discount:  0,
        taxRate:   0,
      })),
      academicYear: getCurrentAcademicYear(),
    }, {
      onSuccess: () => {
        toast("Purchase order created");
        // The backend flips the linked PR to po_raised on this same call —
        // refetch Requisitions too, not just Purchase Orders, so this row
        // picks up its new status.
        qc.invalidateQueries({ queryKey: ["procurement", "requests"] });
        setPoModal(null);
      },
      onError: () => { toast("Failed to create PO", "error"); setPoModal(null); },
    });
  };

  return (
    <Card>
      <CardHeader title="Purchase Requisitions" sub={`${total} total`} actions={
        <><SearchBar value={q} onChange={v => { setQ(v); setPage(1); }}/><Btn variant="secondary" onClick={() => toast("Exporting…","info")}><Download size={13}/>Export</Btn><Btn variant="primary" onClick={() => setModal({ type:"create" })}><Plus size={13}/>New Requisition</Btn></>
      }/>
      {isLoading ? <Spinner /> : (
        <div className="overflow-x-auto"><table className="w-full">
          <THead cols={["PR #","Dept/Category","Requested By","Items","Amount","Priority","Status","Date","Actions"]}/>
          <tbody>
            {list.length === 0 ? <EmptyState message="No requisitions yet" /> : list.map(r => (
              <tr key={r.id} className="border-t border-slate-50 hover:bg-slate-50">
                <td className="px-4 py-3 text-xs font-mono font-semibold text-[#0C447C]">{r.id}</td>
                <td className="px-4 py-3 text-xs text-slate-600">{r.dept}{r.category ? ` · ${categoryLabel(r.category)}` : ""}</td>
                <td className="px-4 py-3 text-xs text-slate-600">{r.by}</td>
                <td className="px-4 py-3 text-xs text-slate-600">{r.items}</td>
                <td className="px-4 py-3 text-xs font-semibold">PKR {r.amount.toLocaleString()}</td>
                <td className="px-4 py-3"><Badge v={statusBV(r.priority)}>{r.priority}</Badge></td>
                <td className="px-4 py-3"><Badge v={statusBV(r.status)}>{r.status}</Badge></td>
                <td className="px-4 py-3 text-xs text-slate-500">{r.date}</td>
                <td className="px-4 py-3"><div className="flex gap-1">
                  <IconBtn icon={Eye}   title="View" color="hover:text-[#0C447C] hover:bg-blue-50"  onClick={() => setModal({ type:"view", data:r })}/>
                  {r.status === "Draft" && (
                    <>
                      <IconBtn icon={Edit2} title="Edit" color="hover:text-amber-600 hover:bg-amber-50" onClick={() => setModal({ type:"edit", data:r })}/>
                      <IconBtn icon={Send}  title="Submit for Approval" color="hover:text-[#0C447C] hover:bg-blue-50" onClick={() => submit(r)}/>
                    </>
                  )}
                  {r.status === "Approved" && (
                    <IconBtn icon={ShoppingCart} title="Create PO" color="hover:text-emerald-600 hover:bg-emerald-50" onClick={() => setPoModal(r)}/>
                  )}
                </div></td>
              </tr>
            ))}
          </tbody>
        </table></div>
      )}
      <Pagination total={total} showing={list.length} page={page} pages={pages} limit={limit} onPageChange={setPage} onLimitChange={l => { setLimit(l); setPage(1); }}/>
      {modal && <RequisitionModal mode={modal.type} data={modal.data} nextId={next} onSave={save} onClose={() => setModal(null)}/>}
      {poModal && (
        <POModal
          mode="create"
          nextId={`PO-${new Date().getFullYear()}-${String(1000).padStart(4,"0")}`}
          vendors={vendors}
          sourceRequisition={{ _apiId: poModal._apiId, id: poModal.id, campusId: poModal.campusId, lineItems: poModal.lineItems }}
          onSave={saveNewPO}
          onClose={() => setPoModal(null)}
        />
      )}
    </Card>
  );
}

// ─── APPROVALS TAB ────────────────────────────────────────────────────────────
function ApprovalsTab({ toast }: { toast: (msg: string, type?: ToastItem["type"]) => void }) {
  const [modal, setModal] = useState<{ action:"approve"|"reject"|"revise"; approval:Approval } | null>(null);
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);

  const { data: apiData, isLoading } = usePRs({ status: "submitted", page, limit, search: q || undefined });
  const approvePR = useApprovePR();
  const rejectPR  = useRejectPR();

  const rows: (Approval & { _apiId: string })[] = ((apiData as any)?.data ?? []).map((pr: any) => ({
    _apiId:    pr._id,
    id:        pr.prNumber ?? "",
    by:        pr.requestedBy ?? "—",
    campus:    pr.schoolSlug ?? "—",
    amount:    pr.estimatedTotal ?? 0,
    priority:  pr.priority ? (pr.priority.charAt(0).toUpperCase() + pr.priority.slice(1)) : "Medium",
    reason:    pr.description ?? pr.title ?? "",
    stage:     "Pending Review",
    level:     1,
    submitted: pr.createdAt ? new Date(pr.createdAt).toISOString().slice(0,10) : "—",
    status:    "Pending",
  }));

  const list = rows;
  const meta = (apiData as any)?.meta ?? {};
  const total = meta.total ?? rows.length;
  const pages = meta.pages ?? Math.max(1, Math.ceil(total / limit));

  const confirm = (notes: string) => {
    if (!modal) return;
    const { action, approval } = modal;
    const apiId = (approval as any)._apiId;
    if (action === "approve") {
      approvePR.mutate({ id: apiId, data: { notes } }, {
        onSuccess: () => { toast(`${approval.id} approved`); setModal(null); },
        onError: () => { toast("Failed to approve", "error"); setModal(null); },
      });
    } else if (action === "reject") {
      rejectPR.mutate({ id: apiId, data: { reason: notes } }, {
        onSuccess: () => { toast(`${approval.id} rejected`, "error"); setModal(null); },
        onError: () => { toast("Failed to reject", "error"); setModal(null); },
      });
    } else {
      toast(`${approval.id} sent for revision`); setModal(null);
    }
  };

  return (
    <Card>
      <CardHeader title="Pending Approvals" sub={`${total} pending`} actions={
        <><SearchBar value={q} onChange={v => { setQ(v); setPage(1); }}/><Btn variant="secondary" onClick={() => toast("Exporting…","info")}><Download size={13}/>Export</Btn></>
      }/>
      {isLoading ? <Spinner /> : (
        <div className="overflow-x-auto"><table className="w-full">
          <THead cols={["ID","Requested By","Amount","Priority","Stage","Submitted","Status","Actions"]}/>
          <tbody>
            {list.length === 0 ? <EmptyState message="No pending approvals" /> : list.map(r => (
              <tr key={r.id} className="border-t border-slate-50 hover:bg-slate-50">
                <td className="px-4 py-3 text-xs font-mono font-semibold text-[#0C447C]">{r.id}</td>
                <td className="px-4 py-3 text-xs text-slate-600">{r.by}</td>
                <td className="px-4 py-3 text-xs font-semibold">PKR {r.amount.toLocaleString()}</td>
                <td className="px-4 py-3"><Badge v={statusBV(r.priority)}>{r.priority}</Badge></td>
                <td className="px-4 py-3 text-xs text-slate-600">{r.stage}</td>
                <td className="px-4 py-3 text-xs text-slate-500">{r.submitted}</td>
                <td className="px-4 py-3"><Badge v={statusBV(r.status)}>{r.status}</Badge></td>
                <td className="px-4 py-3"><div className="flex gap-1">
                  <IconBtn icon={CheckCircle} title="Approve" color="hover:text-emerald-600 hover:bg-emerald-50" onClick={() => setModal({ action:"approve", approval:r })}/>
                  <IconBtn icon={XCircle}     title="Reject"  color="hover:text-red-500 hover:bg-red-50"         onClick={() => setModal({ action:"reject",  approval:r })}/>
                  <IconBtn icon={RotateCcw}   title="Revise"  color="hover:text-amber-600 hover:bg-amber-50"     onClick={() => setModal({ action:"revise",  approval:r })}/>
                </div></td>
              </tr>
            ))}
          </tbody>
        </table></div>
      )}
      <Pagination total={total} showing={list.length} page={page} pages={pages} limit={limit} onPageChange={setPage} onLimitChange={l => { setLimit(l); setPage(1); }}/>
      {modal && <ApprovalModal action={modal.action} approval={modal.approval} onConfirm={confirm} onClose={() => setModal(null)}/>}
    </Card>
  );
}

// ─── PURCHASE ORDERS TAB ──────────────────────────────────────────────────────
function POsTab({ toast }: { toast: (msg: string, type?: ToastItem["type"]) => void }) {
  const [modal, setModal] = useState<{ type:"create"|"edit"|"view"; data?: PurchaseOrder } | null>(null);
  const [conf, setConf] = useState<{ _apiId: string; id: string } | null>(null);
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);

  const { data: apiData, isLoading } = usePOs({ page, limit, search: q || undefined });
  const { data: vendorData } = useVendors({ limit: 200 });
  const { data: campuses = [] } = useRealCampuses();
  const createPO = useCreatePO();
  const updatePO = useUpdatePO();
  const approvePO = useApprovePO();
  const cancelPO = useCancelPO();

  const campusName = (id?: string) => (campuses as any[]).find(c => c._id === id)?.name ?? "—";

  const rows: (PurchaseOrder & { _apiId: string; rawStatus: string })[] = ((apiData as any)?.data ?? []).map((p: any) => ({
    _apiId:    p._id,
    id:        p.poNumber ?? "",
    vendor:    p.vendorName ?? "—",
    vendorId:  p.vendorId ?? "",
    campus:    p.campusId ? campusName(p.campusId) : "—",
    campusId:  p.campusId ?? "",
    amount:    p.totalAmount ?? 0,
    orderDate: p.orderDate ? new Date(p.orderDate).toISOString().slice(0,10) : "—",
    delivery:  p.expectedDeliveryDate ? new Date(p.expectedDeliveryDate).toISOString().slice(0,10) : "—",
    status:    (() => {
      const s = p.status as string;
      const m: Record<string,string> = { draft:"Draft", approved:"Approved", sent:"Active", acknowledged:"Active", partially_received:"Partially Received", fully_received:"Delivered", invoiced:"Active", paid:"Delivered", cancelled:"Cancelled" };
      return m[s] ?? s;
    })(),
    rawStatus: p.status as string,
    purchaseRequestId: p.purchaseRequestId ?? undefined,
    prNumber:  p.prNumber ?? undefined,
    lineItems: (p.items ?? []).map((i: any) => ({ name: i.itemName ?? "", qty: i.quantity ?? 0, unit: i.unit ?? "Piece", unitCost: i.unitPrice ?? 0 })),
  }));

  const vendors: { _id: string; name: string }[] = ((vendorData as any)?.data ?? []);
  const list = rows;
  const meta = (apiData as any)?.meta ?? {};
  const total = meta.total ?? rows.length;
  const pages = meta.pages ?? Math.max(1, Math.ceil(total / limit));
  const next = `PO-${new Date().getFullYear()}-${String(1000 + total).padStart(4,"0")}`;

  const save = (r: PurchaseOrder) => {
    if (modal?.type === "create") {
      // The routine/stock-reorder path — no originating requisition. This is
      // the same createPO call the "Create PO" row action on an approved
      // Requisition uses (see RequisitionsTab.saveNewPO), just without a
      // purchaseRequestId, and now sending real items/campus/vendor instead
      // of the old hardcoded empty array / dropdown.
      createPO.mutate({
        vendorName:   r.vendor,
        vendorId:     r.vendorId || undefined,
        title:        `PO for ${r.vendor}`,
        campusId:     r.campusId || undefined,
        items: (r.lineItems ?? []).map(l => ({
          itemName:  l.name,
          quantity:  l.qty,
          unit:      l.unit,
          unitPrice: l.unitCost,
          discount:  0,
          taxRate:   0,
        })),
        academicYear: getCurrentAcademicYear(),
      }, {
        onSuccess: () => { toast("Purchase order created"); setModal(null); },
        onError: () => { toast("Failed to create PO", "error"); setModal(null); },
      });
    } else if (modal?.type === "edit" && (modal.data as any)?._apiId) {
      updatePO.mutate({
        id: (modal.data as any)._apiId,
        data: {
          vendorName: r.vendor,
          vendorId:   r.vendorId || undefined,
          campusId:   r.campusId || undefined,
          items: (r.lineItems ?? []).map(l => ({
            itemName:  l.name,
            quantity:  l.qty,
            unit:      l.unit,
            unitPrice: l.unitCost,
            discount:  0,
            taxRate:   0,
          })),
        },
      }, {
        onSuccess: () => { toast("Purchase order updated"); setModal(null); },
        onError:   (e: any) => { toast(e?.response?.data?.message || "Failed to update PO", "error"); setModal(null); },
      });
    } else {
      setModal(null);
    }
  };

  const approve = (r: PurchaseOrder & { _apiId: string }) => {
    approvePO.mutate({ id: r._apiId }, {
      onSuccess: () => toast(`${r.id} approved`),
      onError:   (e: any) => toast(e?.response?.data?.message || "Failed to approve PO", "error"),
    });
  };

  const reverse = () => {
    if (!conf) return;
    const reason = window.prompt("Reason for reversing this purchase order (optional):") ?? undefined;
    cancelPO.mutate({ id: conf._apiId, data: { reason } }, {
      onSuccess: () => toast(`${conf.id} reversed`, "error"),
      onError:   (e: any) => toast(e?.response?.data?.message || "Failed to reverse PO", "error"),
    });
    setConf(null);
  };
  const canReverse = (s: string) => ["draft", "approved", "sent", "acknowledged"].includes(s);

  return (
    <Card>
      <CardHeader title="Purchase Orders" sub={`${total} total`} actions={
        <><SearchBar value={q} onChange={v => { setQ(v); setPage(1); }}/><Btn variant="secondary" onClick={() => toast("Exporting…","info")}><Download size={13}/>Export</Btn><Btn variant="primary" onClick={() => setModal({ type:"create" })}><Plus size={13}/>New PO</Btn></>
      }/>
      {isLoading ? <Spinner /> : (
        <div className="overflow-x-auto"><table className="w-full">
          <THead cols={["PO #","Vendor","Amount","Order Date","Expected Delivery","Status","Actions"]}/>
          <tbody>
            {list.length === 0 ? <EmptyState message="No purchase orders yet" /> : list.map(r => (
              <tr key={r.id} className="border-t border-slate-50 hover:bg-slate-50">
                <td className="px-4 py-3 text-xs font-mono font-semibold text-[#0C447C]">{r.id}</td>
                <td className="px-4 py-3 text-xs text-slate-600">{r.vendor}</td>
                <td className="px-4 py-3 text-xs font-semibold">PKR {r.amount.toLocaleString()}</td>
                <td className="px-4 py-3 text-xs text-slate-500">{r.orderDate}</td>
                <td className="px-4 py-3 text-xs text-slate-500">{r.delivery}</td>
                <td className="px-4 py-3"><Badge v={statusBV(r.status)}>{r.status}</Badge></td>
                <td className="px-4 py-3"><div className="flex gap-1">
                  <IconBtn icon={Eye}   title="View" color="hover:text-[#0C447C] hover:bg-blue-50"  onClick={() => setModal({ type:"view", data:r })}/>
                  <IconBtn icon={Edit2} title="Edit" color="hover:text-amber-600 hover:bg-amber-50" onClick={() => setModal({ type:"edit", data:r })}/>
                  {r.rawStatus === "draft" && (
                    <IconBtn icon={CheckCircle} title="Approve" color="hover:text-emerald-600 hover:bg-emerald-50" onClick={() => approve(r)}/>
                  )}
                  {canReverse(r.rawStatus) && (
                    <IconBtn icon={XCircle} title="Reverse PO" color="hover:text-red-500 hover:bg-red-50" onClick={() => setConf({ _apiId: r._apiId, id: r.id })}/>
                  )}
                </div></td>
              </tr>
            ))}
          </tbody>
        </table></div>
      )}
      <Pagination total={total} showing={list.length} page={page} pages={pages} limit={limit} onPageChange={setPage} onLimitChange={l => { setLimit(l); setPage(1); }}/>
      {modal && <POModal mode={modal.type} data={modal.data} nextId={next} vendors={vendors} onSave={save} onClose={() => setModal(null)}/>}
      {conf && <ConfirmDialog title="Reverse Purchase Order" message={`Reverse ${conf.id}? This cancels the order and rolls back any vendor totals. Only possible before goods are received or paid.`}
        confirmLabel="Reverse" onConfirm={reverse} onClose={() => setConf(null)}/>}
    </Card>
  );
}

// ─── GRN TAB ──────────────────────────────────────────────────────────────────
function GRNTab({ toast }: { toast: (msg: string, type?: ToastItem["type"]) => void }) {
  const [modal, setModal] = useState<{ type:"create"|"edit"; data?: GRN } | null>(null);
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);

  const { data: apiData, isLoading } = useGRNs({ page, limit });
  const { data: poData } = usePOs();
  const createGRN = useCreateGRN();
  const updateGRN = useUpdateGRN();
  const verifyGRN = useVerifyGRN();

  const rows: (GRN & { _apiId: string })[] = ((apiData as any)?.data ?? []).map((g: any) => ({
    _apiId:          g._id,
    id:              g.grnNumber ?? "",
    po:              g.poNumber ?? "—",
    purchaseOrderId: g.purchaseOrderId ?? undefined,
    vendor:          g.vendorName ?? "—",
    receivedBy:      g.receivedBy ?? "—",
    date:            g.receivedDate ? new Date(g.receivedDate).toISOString().slice(0,10) : "—",
    items:           (g.items ?? []).length,
    status:          g.verified ? "Fully Received" : "Pending Verification",
    lineItems:       (g.items ?? []).map((i: any) => ({
      name: i.itemName ?? "", ordered: i.orderedQuantity ?? 0, received: i.receivedQuantity ?? 0,
      condition: i.condition ? i.condition.charAt(0).toUpperCase() + i.condition.slice(1) : "Good",
      inventoryItemId: i.inventoryItemId,
    })),
    _apiVerified:    !!g.verified,
  } as any));

  // Real PO id + poNumber + vendor name, so recording a GRN actually links
  // to a real purchase order (purchaseOrderId) instead of just a display
  // string - without that id, the backend's createGRN/updateGRN can't find
  // the PO to update its receivedQuantity/status, or touch inventory stock.
  // lineItems carries each item's still-outstanding quantity (ordered minus
  // whatever earlier GRNs against this same PO already received), so the
  // GRN modal can auto-fill "Items Received" instead of leaving admins to
  // retype a PO's items by hand - and default "Received" to what's still
  // owed, not the original order quantity, so a second GRN on a
  // partially-received PO doesn't suggest receiving the full amount again.
  const poOptions: { id: string; poNumber: string; vendorName: string; lineItems: { name: string; ordered: number; outstanding: number; unit: string; inventoryItemId?: string }[] }[] =
    ((poData as any)?.data ?? []).map((p: any) => ({
      id: p._id, poNumber: p.poNumber, vendorName: p.vendorName,
      lineItems: (p.items ?? []).map((i: any) => ({
        name: i.itemName ?? "", ordered: i.quantity ?? 0,
        outstanding: Math.max(0, (i.quantity ?? 0) - (i.receivedQuantity ?? 0)),
        unit: i.unit ?? "Piece", inventoryItemId: i.inventoryItemId,
      })),
    }));
  // The backend's GRN list endpoint has no text-search param (only a
  // verified/unverified filter) - this filters only the current page,
  // same pre-existing limitation as before, now at least against a real page.
  const list  = rows.filter(r => `${r.id} ${r.po} ${r.vendor}`.toLowerCase().includes(q.toLowerCase()));
  const meta  = (apiData as any)?.meta ?? {};
  const total = meta.total ?? rows.length;
  const pages = meta.pages ?? Math.max(1, Math.ceil(total / limit));
  const next  = `GRN-${new Date().getFullYear()}-${String(1000 + total).padStart(4,"0")}`;

  const save = (r: GRN) => {
    const items = (r.lineItems ?? []).map(l => ({
      itemName: l.name, orderedQuantity: l.ordered, receivedQuantity: l.received,
      condition: l.condition.toLowerCase(), inventoryItemId: l.inventoryItemId || undefined,
    }));
    if (modal?.type === "create") {
      createGRN.mutate({
        purchaseOrderId: r.purchaseOrderId,
        poNumber:    r.po,
        vendorName:  r.vendor,
        receivedBy:  r.receivedBy,
        receivedDate: r.date,
        items,
        academicYear: getCurrentAcademicYear(),
      }, {
        onSuccess: () => { toast("GRN recorded"); setModal(null); },
        onError: (e: any) => { toast(e?.response?.data?.message || "Failed to record GRN", "error"); setModal(null); },
      });
    } else if (modal?.type === "edit" && (modal.data as any)?._apiId) {
      updateGRN.mutate({
        id: (modal.data as any)._apiId,
        data: {
          purchaseOrderId: r.purchaseOrderId,
          poNumber: r.po,
          vendorName: r.vendor,
          receivedBy: r.receivedBy,
          receivedDate: r.date,
          items,
        },
      }, {
        onSuccess: () => { toast("GRN updated"); setModal(null); },
        onError: (e: any) => { toast(e?.response?.data?.message || "Failed to update GRN — it may already be verified", "error"); setModal(null); },
      });
    } else {
      setModal(null);
    }
  };

  return (
    <Card>
      <CardHeader title="Goods Receipt Notes" sub={`${total} total`} actions={
        <><SearchBar value={q} onChange={setQ}/><Btn variant="secondary" onClick={() => toast("Exporting…","info")}><Download size={13}/>Export</Btn><Btn variant="primary" onClick={() => setModal({ type:"create" })}><Plus size={13}/>Record GRN</Btn></>
      }/>
      {isLoading ? <Spinner /> : (
        <div className="overflow-x-auto"><table className="w-full">
          <THead cols={["GRN #","PO Reference","Vendor","Received By","Date","Items","Status","Actions"]}/>
          <tbody>
            {list.length === 0 ? <EmptyState message="No GRNs recorded yet" /> : list.map(r => (
              <tr key={r.id} className="border-t border-slate-50 hover:bg-slate-50">
                <td className="px-4 py-3 text-xs font-mono font-semibold text-[#0C447C]">{r.id}</td>
                <td className="px-4 py-3 text-xs text-[#0C447C] font-medium">{r.po}</td>
                <td className="px-4 py-3 text-xs text-slate-600">{r.vendor}</td>
                <td className="px-4 py-3 text-xs text-slate-600">{r.receivedBy}</td>
                <td className="px-4 py-3 text-xs text-slate-500">{r.date}</td>
                <td className="px-4 py-3 text-xs text-slate-600">{r.items}</td>
                <td className="px-4 py-3"><Badge v={statusBV(r.status)}>{r.status}</Badge></td>
                <td className="px-4 py-3"><div className="flex gap-1">
                  <IconBtn icon={Edit2} title="Edit" color="hover:text-amber-600 hover:bg-amber-50" onClick={() => setModal({ type:"edit", data:r })}/>
                  {!(r as any)._apiVerified && (
                    <IconBtn icon={CheckCircle} title="Verify" color="hover:text-emerald-600 hover:bg-emerald-50"
                      onClick={() => verifyGRN.mutate((r as any)._apiId, { onSuccess: () => toast("GRN verified") })}/>
                  )}
                </div></td>
              </tr>
            ))}
          </tbody>
        </table></div>
      )}
      <Pagination total={total} showing={list.length} page={page} pages={pages} limit={limit} onPageChange={setPage} onLimitChange={l => { setLimit(l); setPage(1); }}/>
      {modal && <GRNModal mode={modal.type} data={modal.data} nextId={next} poOptions={poOptions} onSave={save} onClose={() => setModal(null)}/>}
    </Card>
  );
}

// ─── VENDORS TAB ──────────────────────────────────────────────────────────────
function VendorsTab({ toast }: { toast: (msg: string, type?: ToastItem["type"]) => void }) {
  const qc = useQueryClient();
  const [modal, setModal] = useState<{ type:"create"|"edit"|"view"; data?: Vendor & { _apiId?: string } } | null>(null);
  const [conf, setConf]   = useState<{ id: string; _apiId: string; action:"delete"|"blacklist" } | null>(null);
  const [q, setQ]         = useState("");
  const [page, setPage]   = useState(1);
  const [limit, setLimit] = useState(20);

  const { data: apiData, isLoading } = useVendors({ page, limit, search: q || undefined });
  const createVendor = useCreateVendor();
  const updateVendor = useUpdateVendor();

  const rows: (Vendor & { _apiId: string; rawStatus: string })[] = ((apiData as any)?.data ?? []).map((v: any) => ({
    _apiId:       v._id,
    rawStatus:    v.status,
    id:           v.code ?? "",
    name:         v.name ?? "",
    category:     v.category ?? "—",
    contact:      v.contactPerson ?? "—",
    phone:        v.phone ?? "",
    email:        v.email ?? "",
    address:      [v.address, v.city].filter(Boolean).join(", "),
    ntn:          v.taxNumber ?? "",
    paymentTerms: v.paymentTerms ?? "Net 30",
    rating:       v.rating ?? 0,
    status:       (() => {
      const s = v.status as string;
      const m: Record<string,string> = { active:"Active", inactive:"Inactive", blacklisted:"Blacklisted", on_hold:"On Hold" };
      return m[s] ?? s;
    })(),
    lastOrder: "—",
  }));

  const list = rows;
  const meta = (apiData as any)?.meta ?? {};
  const total = meta.total ?? rows.length;
  const pages = meta.pages ?? Math.max(1, Math.ceil(total / limit));
  const next = `V-${String(total + 1).padStart(3,"0")}`;

  const save = (r: Vendor) => {
    if (modal?.type === "create") {
      createVendor.mutate({
        name:          r.name,
        phone:         r.phone,
        email:         r.email,
        category:      r.category,
        contactPerson: r.contact,
        address:       r.address,
        paymentTerms:  r.paymentTerms,
      }, {
        onSuccess: () => { toast("Vendor added"); setModal(null); },
        onError: () => { toast("Failed to add vendor", "error"); setModal(null); },
      });
    } else if (modal?.type === "edit" && (modal.data as any)?._apiId) {
      updateVendor.mutate({
        id:   (modal.data as any)._apiId,
        data: { name: r.name, phone: r.phone, email: r.email, category: r.category, contactPerson: r.contact, paymentTerms: r.paymentTerms },
      }, {
        onSuccess: () => { toast("Vendor updated"); setModal(null); },
        onError: () => { toast("Failed to update vendor", "error"); setModal(null); },
      });
    } else {
      setModal(null);
    }
  };

  return (
    <Card>
      <CardHeader title="Vendor Directory" sub={`${total} vendors`} actions={
        <><SearchBar value={q} onChange={v => { setQ(v); setPage(1); }}/><Btn variant="secondary" onClick={() => toast("Exporting…","info")}><Download size={13}/>Export</Btn><Btn variant="primary" onClick={() => setModal({ type:"create" })}><Plus size={13}/>Add Vendor</Btn></>
      }/>
      {isLoading ? <Spinner /> : (
        <div className="overflow-x-auto"><table className="w-full">
          <THead cols={["ID","Name","Category","Contact","Phone","Rating","Terms","Status","Actions"]}/>
          <tbody>
            {list.length === 0 ? <EmptyState message="No vendors registered yet" /> : list.map(r => (
              <tr key={r._apiId} className="border-t border-slate-50 hover:bg-slate-50">
                <td className="px-4 py-3 text-xs font-mono text-slate-500">{r.id}</td>
                <td className="px-4 py-3 text-xs font-semibold text-slate-800">{r.name}</td>
                <td className="px-4 py-3 text-xs text-slate-600">{r.category}</td>
                <td className="px-4 py-3 text-xs text-slate-600">{r.contact}</td>
                <td className="px-4 py-3 text-xs text-slate-500">{r.phone}</td>
                <td className="px-4 py-3 text-xs font-semibold text-amber-600">★ {r.rating}</td>
                <td className="px-4 py-3 text-xs text-slate-500">{r.paymentTerms}</td>
                <td className="px-4 py-3"><Badge v={statusBV(r.status)}>{r.status}</Badge></td>
                <td className="px-4 py-3"><div className="flex gap-1">
                  <IconBtn icon={Eye}           title="View"      color="hover:text-[#0C447C] hover:bg-blue-50"     onClick={() => setModal({ type:"view", data:r })}/>
                  <IconBtn icon={Edit2}         title="Edit"      color="hover:text-amber-600 hover:bg-amber-50"    onClick={() => setModal({ type:"edit", data:r })}/>
                  <IconBtn icon={AlertTriangle} title="Blacklist" color="hover:text-orange-500 hover:bg-orange-50"  onClick={() => setConf({ id:r.id, _apiId:r._apiId, action:"blacklist" })}/>
                  <IconBtn icon={Trash2}        title="Delete"    color="hover:text-red-500 hover:bg-red-50"        onClick={() => setConf({ id:r.id, _apiId:r._apiId, action:"delete" })}/>
                </div></td>
              </tr>
            ))}
          </tbody>
        </table></div>
      )}
      <Pagination total={total} showing={list.length} page={page} pages={pages} limit={limit} onPageChange={setPage} onLimitChange={l => { setLimit(l); setPage(1); }}/>
      {modal && <VendorModal mode={modal.type} data={modal.data} nextCode={next} onSave={save} onClose={() => setModal(null)}/>}
      {conf && <ConfirmDialog
        title={conf.action === "delete" ? "Delete Vendor" : "Blacklist Vendor"}
        message={conf.action === "delete" ? `Permanently delete vendor ${conf.id}?` : `Mark ${conf.id} as blacklisted?`}
        confirmLabel={conf.action === "delete" ? "Delete" : "Blacklist"}
        variant={conf.action === "delete" ? "danger" : "primary"}
        onConfirm={() => {
          procApi.updateVendor(conf._apiId, { status: conf.action === "blacklist" ? "blacklisted" : "inactive" })
            .then(() => { qc.invalidateQueries({ queryKey: ["procurement", "vendors"] }); toast(conf.action === "blacklist" ? "Vendor blacklisted" : "Vendor removed", "error"); })
            .catch(() => toast("Failed", "error"));
          setConf(null);
        }}
        onClose={() => setConf(null)}/>}
    </Card>
  );
}

// ─── INVENTORY TAB ────────────────────────────────────────────────────────────
function InventoryTab({ toast }: { toast: (msg: string, type?: ToastItem["type"]) => void }) {
  const [modal, setModal] = useState<{ type:"create"|"edit"; data?: InventoryItem & { _apiId?: string } } | null>(null);
  const [stock, setStock] = useState<(InventoryItem & { _apiId: string }) | null>(null);
  const [conf, setConf]   = useState<{ code: string; _apiId: string } | null>(null);
  const [q, setQ]         = useState("");
  const [page, setPage]   = useState(1);
  const [limit, setLimit] = useState(20);

  const { data: apiData, isLoading } = useInventory({ page, limit, search: q || undefined });
  const { data: summaryData } = useInventorySummary();
  const { data: campuses = [] } = useRealCampuses();
  const createItem  = useCreateInventoryItem();
  const updateItem  = useUpdateInventoryItem();
  const deleteItem  = useDeleteInventoryItem();
  const adjustStock = useAdjustStock();

  const campusName = (id?: string) => (campuses as any[]).find(c => c._id === id)?.name ?? "—";

  const rows: (InventoryItem & { _apiId: string })[] = ((apiData as any)?.data ?? []).map((i: any) => ({
    _apiId:   i._id,
    code:     i.code ?? "",
    name:     i.name ?? "",
    category: i.category ?? "",
    unit:     i.unit ?? "Piece",
    stock:    i.currentStock ?? 0,
    minStock: i.minimumStock ?? 0,
    maxStock: i.maximumStock ?? 0,
    unitCost: i.unitCost ?? 0,
    campus:   i.campusId ? campusName(i.campusId) : "—",
    campusId: i.campusId ?? "",
    location: i.storageLocation ?? "—",
    value:    i.totalValue ?? 0,
    barcode:  i.barcode ?? "",
    imageUrl: i.imageUrl ?? "",
    imageKey: i.imageKey ?? "",
    status:   (() => {
      const s = i.status as string;
      const m: Record<string,string> = { in_stock:"In Stock", low_stock:"Low Stock", out_of_stock:"Critical", discontinued:"Inactive" };
      return m[s] ?? s;
    })(),
  }));

  const list = rows;
  const meta = (apiData as any)?.meta ?? {};
  const total = meta.total ?? rows.length;
  const pages = meta.pages ?? Math.max(1, Math.ceil(total / limit));
  const next = `ITM-${String(total + 1).padStart(4,"0")}`;
  const lowStockCount = ((summaryData as any)?.lowStock ?? 0) + ((summaryData as any)?.outOfStock ?? 0);

  const save = (r: InventoryItem) => {
    const payload = {
      name:         r.name,
      category:     r.category,
      unit:         r.unit,
      currentStock: r.stock,
      minimumStock: r.minStock,
      maximumStock: r.maxStock,
      unitCost:     r.unitCost,
      campusId:     r.campusId || undefined,
      storageLocation: r.location,
      barcode:      r.barcode || undefined,
      imageUrl:     r.imageUrl || undefined,
      imageKey:     r.imageKey || undefined,
    };
    if (modal?.type === "create") {
      createItem.mutate(payload, {
        onSuccess: () => { toast("Item added to inventory"); setModal(null); },
        onError: () => { toast("Failed to add item", "error"); setModal(null); },
      });
    } else if (modal?.type === "edit" && modal.data?._apiId) {
      updateItem.mutate({ id: modal.data._apiId, data: payload }, {
        onSuccess: () => { toast("Item updated"); setModal(null); },
        onError: () => { toast("Failed to update item", "error"); setModal(null); },
      });
    } else {
      setModal(null);
    }
  };

  return (
    <Card>
      <CardHeader title="Inventory" sub={`${total} items${lowStockCount > 0 ? ` · ${lowStockCount} low/out of stock` : ""}`} actions={
        <><SearchBar value={q} onChange={v => { setQ(v); setPage(1); }}/><Btn variant="secondary" onClick={() => toast("Exporting…","info")}><Download size={13}/>Export</Btn><Btn variant="primary" onClick={() => setModal({ type:"create" })}><Plus size={13}/>Add Item</Btn></>
      }/>
      {isLoading ? <Spinner /> : (
        <div className="overflow-x-auto"><table className="w-full">
          <THead cols={["","Code","Name","Category","Unit","Stock","Min","Unit Cost","Value","Campus","Status","Actions"]}/>
          <tbody>
            {list.length === 0 ? <EmptyState message="No inventory items yet" /> : list.map(r => (
              <tr key={r._apiId} className="border-t border-slate-50 hover:bg-slate-50">
                <td className="px-2 py-3">
                  {r.imageUrl
                    ? <img src={r.imageUrl} alt={r.name} className="w-8 h-8 rounded object-cover border border-slate-200"/>
                    : <div className="w-8 h-8 rounded bg-slate-50 border border-slate-100 flex items-center justify-center"><Package size={14} className="text-slate-300"/></div>}
                </td>
                <td className="px-4 py-3 text-xs font-mono text-slate-500">{r.code}</td>
                <td className="px-4 py-3 text-xs font-semibold text-slate-800">{r.name}</td>
                <td className="px-4 py-3 text-xs text-slate-500">{r.category}</td>
                <td className="px-4 py-3 text-xs text-slate-500">{r.unit}</td>
                <td className="px-4 py-3 text-xs font-semibold text-slate-800">{r.stock}</td>
                <td className="px-4 py-3 text-xs text-slate-500">{r.minStock}</td>
                <td className="px-4 py-3 text-xs text-slate-500">{r.unitCost.toLocaleString()}</td>
                <td className="px-4 py-3 text-xs font-semibold">PKR {r.value.toLocaleString()}</td>
                <td className="px-4 py-3 text-xs text-slate-500">{r.campus}</td>
                <td className="px-4 py-3"><Badge v={statusBV(r.status)}>{r.status}</Badge></td>
                <td className="px-4 py-3"><div className="flex gap-1">
                  <IconBtn icon={Edit2}     title="Edit"         color="hover:text-amber-600 hover:bg-amber-50" onClick={() => setModal({ type:"edit", data:r })}/>
                  <IconBtn icon={RefreshCw} title="Adjust Stock" color="hover:text-[#0C447C] hover:bg-blue-50"  onClick={() => setStock(r)}/>
                  <IconBtn icon={Trash2}    title="Delete"       color="hover:text-red-500 hover:bg-red-50"     onClick={() => setConf({ code: r.code, _apiId: r._apiId })}/>
                </div></td>
              </tr>
            ))}
          </tbody>
        </table></div>
      )}
      <Pagination total={total} showing={list.length} page={page} pages={pages} limit={limit} onPageChange={setPage} onLimitChange={l => { setLimit(l); setPage(1); }}/>
      {modal && <InventoryModal mode={modal.type} data={modal.data} nextCode={next} onSave={save} onClose={() => setModal(null)}/>}
      {stock && <StockAdjustModal item={stock}
        onSave={(newStock, reason) => {
          const adj = newStock - stock.stock;
          adjustStock.mutate({ id: stock._apiId, data: { adjustment: adj, reason } }, {
            onSuccess: () => { toast(`Stock adjusted: ${reason}`); setStock(null); },
            onError:   () => { toast("Failed to adjust stock", "error"); setStock(null); },
          });
        }}
        onClose={() => setStock(null)}/>}
      {conf && <ConfirmDialog title="Delete Item" message={`Permanently delete inventory item ${conf.code}?`} confirmLabel="Delete"
        onConfirm={() => {
          deleteItem.mutate(conf._apiId, {
            onSuccess: () => toast("Item deleted", "error"),
            onError: () => toast("Failed to delete item", "error"),
          });
          setConf(null);
        }} onClose={() => setConf(null)}/>}
    </Card>
  );
}

// ─── ASSETS TAB ───────────────────────────────────────────────────────────────
function AssetsTab({ toast }: { toast: (msg: string, type?: ToastItem["type"]) => void }) {
  const [modal, setModal] = useState<{ type:"create"|"edit"|"view"; data?: Asset & { _apiId?: string } } | null>(null);
  const [conf, setConf]   = useState<{ tag: string; _apiId: string } | null>(null);
  const [q, setQ]         = useState("");
  const [page, setPage]   = useState(1);
  const [limit, setLimit] = useState(20);

  const { data: apiData, isLoading } = useAssets({ page, limit, search: q || undefined });
  const { data: campuses = [] } = useRealCampuses();
  const { data: vendorsData } = useVendors({ limit: 200 });
  const vendors: { _id: string; name: string }[] = ((vendorsData as any)?.data ?? []);
  const createAsset = useCreateAsset();
  const updateAsset = useUpdateAsset();
  const deleteAsset = useDeleteAsset();

  const campusName = (id?: string) => (campuses as any[]).find(c => c._id === id)?.name ?? "—";
  const vendorName = (id?: string) => vendors.find(v => v._id === id)?.name ?? "—";

  const rows: (Asset & { _apiId: string })[] = ((apiData as any)?.data ?? []).map((a: any) => ({
    _apiId:       a._id,
    tag:          a.tag ?? "",
    name:         a.name ?? "",
    category:     a.category ?? "",
    campus:       a.campusId ? campusName(a.campusId) : "—",
    campusId:     a.campusId ?? "",
    location:     a.location ?? "",
    purchaseDate: a.purchaseDate ? new Date(a.purchaseDate).toISOString().slice(0,10) : "",
    price:        a.price ?? 0,
    vendor:       a.vendorId ? vendorName(a.vendorId) : "—",
    vendorId:     a.vendorId ?? "",
    warranty:     a.warranty ? new Date(a.warranty).toISOString().slice(0,10) : "",
    usefulLife:   a.usefulLife ?? 0,
    depreciation: a.depreciation ?? "",
    condition:    a.condition ?? "Good",
    assignedTo:   a.assignedTo ?? "",
    status:       a.status ?? "Active",
  }));

  const list = rows;
  const meta = (apiData as any)?.meta ?? {};
  const total = meta.total ?? rows.length;
  const pages = meta.pages ?? Math.max(1, Math.ceil(total / limit));
  // Cosmetic preview only — the real tag is assigned sequentially by the
  // backend (see AssetSchema's pre('validate') hook) once created.
  const next = `AST-${new Date().getFullYear()}-${String(total + 1).padStart(4,"0")}`;

  const save = (r: Asset) => {
    const payload = {
      name:         r.name,
      category:     r.category,
      campusId:     r.campusId || undefined,
      location:     r.location,
      purchaseDate: r.purchaseDate || undefined,
      price:        r.price,
      vendorId:     r.vendorId || undefined,
      warranty:     r.warranty || undefined,
      usefulLife:   r.usefulLife,
      depreciation: r.depreciation,
      condition:    r.condition,
      assignedTo:   r.assignedTo,
      status:       r.status,
    };
    if (modal?.type === "create") {
      createAsset.mutate(payload, {
        onSuccess: () => { toast("Asset registered"); setModal(null); },
        onError: () => { toast("Failed to register asset", "error"); setModal(null); },
      });
    } else if (modal?.type === "edit" && modal.data?._apiId) {
      updateAsset.mutate({ id: modal.data._apiId, data: payload }, {
        onSuccess: () => { toast("Asset updated"); setModal(null); },
        onError: () => { toast("Failed to update asset", "error"); setModal(null); },
      });
    } else {
      setModal(null);
    }
  };

  return (
    <Card>
      <CardHeader title="Asset Register" sub={`${total} assets`} actions={
        <><SearchBar value={q} onChange={v => { setQ(v); setPage(1); }}/><Btn variant="secondary" onClick={() => toast("Exporting…","info")}><Download size={13}/>Export</Btn><Btn variant="primary" onClick={() => setModal({ type:"create" })}><Plus size={13}/>Register Asset</Btn></>
      }/>
      {isLoading ? <Spinner /> : (
        <div className="overflow-x-auto"><table className="w-full">
          <THead cols={["Tag","Name","Category","Campus","Location","Purchase Date","Price","Condition","Status","Actions"]}/>
          <tbody>
            {list.length === 0 ? <EmptyState message="No assets registered yet" /> : list.map(r => (
              <tr key={r._apiId} className="border-t border-slate-50 hover:bg-slate-50">
                <td className="px-4 py-3 text-xs font-mono text-slate-500">{r.tag}</td>
                <td className="px-4 py-3 text-xs font-semibold text-slate-800">{r.name}</td>
                <td className="px-4 py-3 text-xs text-slate-500">{r.category}</td>
                <td className="px-4 py-3 text-xs text-slate-500">{r.campus}</td>
                <td className="px-4 py-3 text-xs text-slate-500">{r.location}</td>
                <td className="px-4 py-3 text-xs text-slate-500">{r.purchaseDate}</td>
                <td className="px-4 py-3 text-xs font-semibold">PKR {r.price.toLocaleString()}</td>
                <td className="px-4 py-3"><Badge v={statusBV(r.condition)}>{r.condition}</Badge></td>
                <td className="px-4 py-3"><Badge v={statusBV(r.status)}>{r.status}</Badge></td>
                <td className="px-4 py-3"><div className="flex gap-1">
                  <IconBtn icon={Eye}    title="View"   color="hover:text-[#0C447C] hover:bg-blue-50"  onClick={() => setModal({ type:"view", data:r })}/>
                  <IconBtn icon={Edit2}  title="Edit"   color="hover:text-amber-600 hover:bg-amber-50" onClick={() => setModal({ type:"edit", data:r })}/>
                  <IconBtn icon={Trash2} title="Delete" color="hover:text-red-500 hover:bg-red-50"     onClick={() => setConf({ tag: r.tag, _apiId: r._apiId })}/>
                </div></td>
              </tr>
            ))}
          </tbody>
        </table></div>
      )}
      <Pagination total={total} showing={list.length} page={page} pages={pages} limit={limit} onPageChange={setPage} onLimitChange={l => { setLimit(l); setPage(1); }}/>
      {modal && <AssetModal mode={modal.type} data={modal.data} nextTag={next} onSave={save} onClose={() => setModal(null)}/>}
      {conf  && <ConfirmDialog title="Delete Asset" message={`Permanently delete asset ${conf.tag}?`} confirmLabel="Delete"
        onConfirm={() => {
          deleteAsset.mutate(conf._apiId, {
            onSuccess: () => toast("Asset deleted", "error"),
            onError: () => toast("Failed to delete asset", "error"),
          });
          setConf(null);
        }} onClose={() => setConf(null)}/>}
    </Card>
  );
}

// ─── REPORTS TAB ──────────────────────────────────────────────────────────────
// `key` matches ProcurementReportsService's route segments exactly
// (GET /procurement/reports/<key> and .../reports/<key>/export) — see
// eldermin-backend/src/procurement/procurement-reports.controller.ts.
const REPORTS: { key: string; name: string }[] = [
  { key: "procurement-summary", name: "Procurement Summary" },
  { key: "vendor-performance",  name: "Vendor Performance" },
  { key: "requisition-status",  name: "Requisition Status" },
  { key: "spend-analysis",      name: "Spend Analysis" },
  { key: "grn-report",          name: "GRN Report" },
  { key: "asset-register",      name: "Asset Register" },
  { key: "inventory-valuation", name: "Inventory Valuation" },
  { key: "budget-vs-actual",    name: "Budget vs Actual" },
];

function ReportsTab({ toast }: { toast: (msg: string, type?: ToastItem["type"]) => void }) {
  const [gen, setGen] = useState<{ key: string; name: string } | null>(null);
  const [sched, setSched] = useState<{ key: string; name: string } | null>(null);
  const download = useDownloadReportExport();
  const createSchedule = useCreateScheduledReport();

  const handleGenerate = (fmt: ReportFormat, filters: ReportGenerateFilters) => {
    if (!gen) return;
    download.mutate(
      { key: gen.key, format: fmt, filenameBase: gen.name.replace(/\s+/g, "-"), params: filters },
      {
        onSuccess: () => { toast(`${gen.name} downloaded as ${fmt.toUpperCase()}`, "success"); setGen(null); },
        onError: () => toast(`Failed to generate ${gen.name}`, "error"),
      },
    );
  };

  const handleSchedule = (data: { reportType: string; frequency: string; recipients: string[]; format: ReportFormat }) => {
    createSchedule.mutate(data, {
      onSuccess: () => { toast(`${sched?.name} scheduled (${data.frequency})`, "success"); setSched(null); },
      onError: () => toast(`Failed to schedule ${sched?.name}`, "error"),
    });
  };

  return (
    <div>
      <div className="grid grid-cols-4 gap-4">
        {REPORTS.map(r => (
          <Card key={r.key}>
            <div className="p-5">
              <div className="w-10 h-10 bg-[#0C447C]/10 rounded-xl flex items-center justify-center mb-3">
                <BarChart2 size={20} className="text-[#0C447C]" />
              </div>
              <h4 className="font-semibold text-sm text-slate-800 mb-1">{r.name}</h4>
              <p className="text-xs text-slate-400 mb-4">Generate or schedule this report</p>
              <div className="flex gap-2">
                <Btn variant="primary" onClick={() => setGen(r)}><Download size={12}/>Generate</Btn>
                <Btn variant="secondary" onClick={() => setSched(r)}>Schedule</Btn>
              </div>
            </div>
          </Card>
        ))}
      </div>
      {gen && <ReportFilterModal reportName={gen.name}
        generating={download.isPending}
        onGenerate={handleGenerate}
        onClose={() => setGen(null)}/>}
      {sched && <ScheduleReportModal reportKey={sched.key} reportName={sched.name}
        saving={createSchedule.isPending}
        onSave={handleSchedule}
        onClose={() => setSched(null)}/>}
    </div>
  );
}

// ─── MAIN PAGE ────────────────────────────────────────────────────────────────
export default function ProcurementPage() {
  const { canAccess } = useAuth();
  const visibleTabs = TABS.filter(t => canAccess("procurement:view", t.id));
  const [tab, setTab] = useState<ProcTab>(() => initialTab(visibleTabs.map(t => t.id), visibleTabs[0]?.id ?? "dashboard"));
  const { toasts, toast } = useToast();

  const { data: summaryData } = useInventorySummary();
  const lowStockCount = ((summaryData as any)?.lowStock ?? 0) + ((summaryData as any)?.outOfStock ?? 0);

  // Vendor/Item/Asset Categories, UOM, Payment Terms and Depreciation
  // Methods are all seeded together by one idempotent call (see
  // ProcurementSettingsService.seedDefaults) - this used to only fire from
  // inside Master Settings itself (MasterSettingsTab's per-section auto-seed
  // effect), so a school admin who went straight to Assets/Vendors/Inventory
  // without ever opening Master Settings first hit an empty Category
  // dropdown there - which then blocked Register Asset's required Category
  // field entirely. Checking just one list (Vendor Categories) here is
  // enough since all six are seeded in the same call.
  const { data: vendorCatsForSeedCheck, isLoading: vendorCatsLoadingForSeedCheck } = useVendorCategories(true);
  const seedProcurementSettings = useSeedProcurementSettingsDefaults();
  useEffect(() => {
    if (!vendorCatsLoadingForSeedCheck && (vendorCatsForSeedCheck?.length ?? 0) === 0
      && !seedProcurementSettings.isPending && !seedProcurementSettings.isSuccess) {
      seedProcurementSettings.mutate();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vendorCatsLoadingForSeedCheck, vendorCatsForSeedCheck?.length]);

  return (
    <div className="flex flex-col h-full bg-gray-50">
      <div className="bg-white border-b border-gray-100">
        <ModuleHeader
          icon={ShoppingCart}
          title="Procurement & Inventory"
          subtitle="Manage requisitions, vendors, purchase orders, assets and inventory"
          actions={<ModuleTourButton moduleKey="procurement" steps={buildModuleTourSteps(visibleTabs, {
            dashboard: 'An overview of vendors, open purchase orders, spend, and low-stock items.',
            requisitions: 'Raise and track purchase requisitions.',
            approvals: 'Requisitions and orders awaiting your approval.',
            'purchase-orders': 'Create and manage purchase orders sent to vendors.',
            grn: 'Record goods received against a purchase order.',
            vendors: 'Your vendor/supplier directory.',
            inventory: 'Track stock levels and get reorder alerts.',
            assets: 'School assets and their assignment/maintenance.',
            reports: 'Procurement and inventory reports.',
            settings: 'Master settings for procurement (categories, approval rules).',
          })} />}
        />
        <div className="px-6">
          <TabBar
            tabs={visibleTabs.map(t => ({ id: t.id, label: t.label, icon: t.icon, count: t.id === "inventory" && lowStockCount > 0 ? lowStockCount : undefined }))}
            activeId={tab}
            onChange={(id) => setTab(id as ProcTab)}
          />
        </div>
      </div>
      <div className="flex-1 overflow-y-auto p-6 space-y-4">
      {!canAccess("procurement:view", tab) ? (
        <div className="text-center py-16 text-slate-400">
          <p className="text-sm font-medium">You don't have access to this section.</p>
          <p className="text-xs mt-1">Ask an administrator to grant it under Roles &amp; Permissions.</p>
        </div>
      ) : <>
      {tab==="dashboard"       && <DashboardTab onNav={setTab}/>}
      {tab==="requisitions"    && <RequisitionsTab toast={toast}/>}
      {tab==="approvals"       && <ApprovalsTab toast={toast}/>}
      {tab==="purchase-orders" && <POsTab toast={toast}/>}
      {tab==="grn"             && <GRNTab toast={toast}/>}
      {tab==="vendors"         && <VendorsTab toast={toast}/>}
      {tab==="inventory"       && <InventoryTab toast={toast}/>}
      {tab==="assets"          && <AssetsTab toast={toast}/>}
      {tab==="reports"         && <ReportsTab toast={toast}/>}
      {tab==="settings"        && <MasterSettingsTab toast={toast}/>}
      </>}
      <Toast toasts={toasts}/>
      </div>
    </div>
  );
}
