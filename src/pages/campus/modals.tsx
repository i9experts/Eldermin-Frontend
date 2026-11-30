import { useState } from "react";
import { X, Search, ChevronLeft, ChevronRight, TrendingUp, TrendingDown } from "lucide-react";
import { CampusDropdown } from "../teaching/tabs/shared";
import { StudentSelect } from "../../components/ui/StudentSelect";
import type { LucideIcon } from "lucide-react";
import type { Building, Room, Ticket, Vehicle, Visitor, UtilityReading } from "./types";
import {
  BUILDING_TYPES, ROOM_TYPES, VEHICLE_TYPES, UTILITY_TYPES,
  FIRE_STATUSES, PRIORITIES, DEPTS,
} from "./types";

// ─── SHARED PRIMITIVES ────────────────────────────────────────────────────────
export type BV = "green"|"amber"|"red"|"blue"|"purple"|"gray"|"navy";
const BADGE_CLS: Record<BV, string> = {
  green:  "bg-emerald-50 text-emerald-700 border-emerald-200",
  amber:  "bg-amber-50 text-amber-700 border-amber-200",
  red:    "bg-red-50 text-red-700 border-red-200",
  blue:   "bg-blue-50 text-blue-700 border-blue-200",
  purple: "bg-purple-50 text-purple-700 border-purple-200",
  gray:   "bg-slate-100 text-slate-600 border-slate-200",
  navy:   "bg-[#0C447C] text-white border-[#0C447C]",
};
export function Badge({ v, children }: { v: BV; children: React.ReactNode }) {
  return <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-xs font-medium ${BADGE_CLS[v]}`}>{children}</span>;
}
export function statusBV(s: string): BV {
  const m: Record<string,BV> = {
    Active:"green", Available:"green", Compliant:"green", Normal:"green", Resolved:"green",
    "Checked Out":"gray", "At School":"blue", "En Route":"blue", "In Progress":"blue",
    "Partial Use":"amber", Pending:"amber", Scheduled:"amber", Renovation:"amber", Parked:"gray",
    Overdue:"red", "High Usage":"red", New:"blue", Occupied:"purple", Inside:"purple",
    Urgent:"red", High:"red", Medium:"amber", Low:"gray",
  };
  return m[s] ?? "gray";
}
export function Btn({ children, variant = "secondary", onClick, type = "button" }: {
  children: React.ReactNode; variant?: "primary"|"secondary"|"danger"|"success";
  onClick?: () => void; type?: "button"|"submit";
}) {
  const cls = {
    primary:   "bg-[#0C447C] text-white hover:bg-[#0b3d6e] border-[#0C447C]",
    secondary: "bg-white text-slate-700 hover:bg-slate-50 border-slate-200",
    danger:    "bg-red-600 text-white hover:bg-red-700 border-red-600",
    success:   "bg-emerald-600 text-white hover:bg-emerald-700 border-emerald-600",
  }[variant];
  return <button type={type} onClick={onClick} className={`${cls} px-3 py-1.5 text-xs border rounded-lg font-medium transition-colors flex items-center gap-1.5 whitespace-nowrap`}>{children}</button>;
}
export function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`bg-white rounded-xl border border-slate-100 shadow-sm ${className}`}>{children}</div>;
}
export function CardHeader({ title, sub, actions }: { title: string; sub?: string; actions?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
      <div><p className="font-semibold text-slate-800 text-sm">{title}</p>{sub && <p className="text-xs text-slate-400 mt-0.5">{sub}</p>}</div>
      {actions && <div className="flex items-center gap-2 flex-wrap justify-end">{actions}</div>}
    </div>
  );
}
export function KPI({ label, value, sub, trend, color = "#0C447C", icon: Icon }: {
  label: string; value: string; sub?: string; trend?: number; color?: string; icon: LucideIcon;
}) {
  return (
    <div className="bg-white rounded-xl border border-slate-100 shadow-sm p-4 hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between mb-3">
        <div className="w-9 h-9 rounded-lg flex items-center justify-center" style={{ background: color + "18" }}>
          <Icon size={18} style={{ color }} />
        </div>
        {trend !== undefined && (
          <div className={`flex items-center gap-1 text-xs font-semibold ${trend >= 0 ? "text-emerald-600" : "text-red-500"}`}>
            {trend >= 0 ? <TrendingUp size={11}/> : <TrendingDown size={11}/>}{Math.abs(trend)}%
          </div>
        )}
      </div>
      <div className="text-xl font-bold text-slate-800">{value}</div>
      <div className="text-xs text-slate-500 mt-0.5">{label}</div>
      {sub && <div className="text-xs text-slate-400 mt-1">{sub}</div>}
    </div>
  );
}
export function SearchBar({ placeholder = "Search…", value, onChange }: { placeholder?: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="relative">
      <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/>
      <input value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}
        className="pl-9 pr-4 py-1.5 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#0C447C] w-52"/>
    </div>
  );
}
export function THead({ cols }: { cols: string[] }) {
  return (
    <thead><tr className="bg-slate-50 border-b border-slate-100">
      {cols.map(c => <th key={c} className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide whitespace-nowrap">{c}</th>)}
    </tr></thead>
  );
}
export function Pagination({ total, showing, page = 1, pages = 1, limit = 20, onPageChange, onLimitChange }: {
  total: number; showing: number; page?: number; pages?: number; limit?: number;
  onPageChange?: (p: number) => void; onLimitChange?: (l: number) => void;
}) {
  const from = total === 0 ? 0 : (page - 1) * limit + 1;
  const to = Math.min(page * limit, total);
  return (
    <div className="px-4 py-3 border-t border-slate-50 flex items-center justify-between flex-wrap gap-3">
      <div className="flex items-center gap-3">
        <span className="text-xs text-slate-400">Showing {from}–{to} of {total}</span>
        {onLimitChange && (
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-slate-400">per page</span>
            <select value={limit} onChange={e => onLimitChange(Number(e.target.value))}
              className="text-xs border border-slate-200 rounded-md px-2 py-1 bg-white focus:outline-none focus:ring-2 focus:ring-[#0C447C]">
              {[10, 20, 50, 100].map(n => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
        )}
      </div>
      <div className="flex items-center gap-1">
        <button onClick={() => onPageChange?.(Math.max(1, page - 1))} disabled={!onPageChange || page <= 1}
          className="p-1.5 rounded hover:bg-slate-100 disabled:opacity-30 disabled:cursor-not-allowed">
          <ChevronLeft size={14}/>
        </button>
        <span className="text-xs text-slate-500 px-2">Page {page} of {Math.max(pages, 1)}</span>
        <button onClick={() => onPageChange?.(Math.min(pages, page + 1))} disabled={!onPageChange || page >= pages}
          className="p-1.5 rounded hover:bg-slate-100 disabled:opacity-30 disabled:cursor-not-allowed">
          <ChevronRight size={14}/>
        </button>
      </div>
    </div>
  );
}
export function IconBtn({ icon: Icon, title, color, onClick }: { icon: LucideIcon; title: string; color: string; onClick: () => void }) {
  return <button title={title} onClick={onClick} className={`p-1.5 rounded-lg transition-colors text-slate-400 ${color}`}><Icon size={14}/></button>;
}
export function ProgBar({ pct, color = "#0C447C" }: { pct: number; color?: string }) {
  return (
    <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
      <div className="h-full rounded-full" style={{ width:`${Math.min(pct,100)}%`, background:color }}/>
    </div>
  );
}

// ─── TOAST ────────────────────────────────────────────────────────────────────
export interface ToastItem { id: number; msg: string; type: "success"|"error"|"info" }
export function Toast({ toasts }: { toasts: ToastItem[] }) {
  const col = { success:"bg-emerald-600", error:"bg-red-600", info:"bg-[#0C447C]" };
  return (
    <div className="fixed bottom-6 right-6 z-[100] flex flex-col gap-2 pointer-events-none">
      {toasts.map(t => <div key={t.id} className={`${col[t.type]} text-white px-4 py-2.5 rounded-lg shadow-lg text-sm font-medium`}>{t.msg}</div>)}
    </div>
  );
}

// ─── CONFIRM ──────────────────────────────────────────────────────────────────
export function ConfirmDialog({ title, message, confirmLabel = "Confirm", variant = "danger", onConfirm, onClose }: {
  title: string; message: string; confirmLabel?: string;
  variant?: "danger"|"primary"; onConfirm: () => void; onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-sm p-6">
        <h3 className="font-semibold text-slate-800 mb-2">{title}</h3>
        <p className="text-sm text-slate-500 mb-5">{message}</p>
        <div className="flex gap-2 justify-end">
          <button onClick={onClose} className="px-4 py-2 text-sm border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-600 font-medium">Cancel</button>
          <button onClick={() => { onConfirm(); onClose(); }}
            className={`px-4 py-2 text-sm rounded-lg font-medium text-white ${variant==="danger"?"bg-red-600 hover:bg-red-700":"bg-[#0C447C] hover:bg-[#0b3d6e]"}`}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── MODAL WRAPPER ────────────────────────────────────────────────────────────
export function Modal({ title, children, onClose, wide = false }: {
  title: string; children: React.ReactNode; onClose: () => void; wide?: boolean;
}) {
  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-start justify-center overflow-y-auto py-16 px-4">
      <div className={`bg-white rounded-xl shadow-2xl w-full ${wide?"max-w-3xl":"max-w-lg"} relative`}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 sticky top-0 bg-white rounded-t-xl">
          <h2 className="font-semibold text-slate-800 text-sm">{title}</h2>
          <button onClick={onClose} title="Close" className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"><X size={18}/></button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

// ─── FORM HELPERS ─────────────────────────────────────────────────────────────
export function FL({ label, required, children, span }: { label: string; required?: boolean; children: React.ReactNode; span?: boolean }) {
  return (
    <div className={span ? "col-span-2" : ""}>
      <label className="block text-xs font-semibold text-slate-600 mb-1">{label}{required && <span className="text-red-500 ml-0.5">*</span>}</label>
      {children}
    </div>
  );
}
export const IC = "w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0C447C]";
export const RC = "w-full px-3 py-2 text-sm border border-slate-100 rounded-lg bg-slate-50 text-slate-500";
export function SC({ onSave, onClose, saveLabel }: { onSave: () => void; onClose: () => void; saveLabel: string }) {
  return (
    <div className="flex gap-2 mt-4">
      <button onClick={onClose} className="flex-1 py-2 text-sm border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-600 font-medium">Cancel</button>
      <button onClick={onSave} className="flex-1 py-2 text-sm bg-[#0C447C] text-white rounded-lg hover:bg-[#0b3d6e] font-medium">{saveLabel}</button>
    </div>
  );
}

// ─── BUILDING MODAL ───────────────────────────────────────────────────────────
export function BuildingModal({ mode, data, onSave, onClose }: {
  mode: "create"|"edit"|"view"; data?: any;
  onSave: (b: any) => void; onClose: () => void;
}) {
  const ro = mode === "view";
  const [f, setF] = useState({
    code:data?.code??"", name:data?.name??"", type:data?.type??"Academic",
    floors:data?.floors??1, capacity:data?.capacity??0, campusId:data?.campusId??"",
    managerName:data?.managerName??"", fireSafety:data?.fireSafety??"Compliant", status:data?.status??"Active",
  });
  const set = (k: string, v: string|number) => setF(p => ({ ...p, [k]:v }));
  return (
    <Modal title={mode==="create"?"Add Building":mode==="edit"?`Edit ${f.code}`:f.name} onClose={onClose} wide>
      <div className="grid grid-cols-2 gap-3 mb-4">
        <FL label="Building Code *" required>
          <input value={f.code} readOnly={mode!=="create"} onChange={e=>set("code",e.target.value)} className={mode!=="create"?RC:IC} placeholder="e.g. MAB-01"/>
        </FL>
        <FL label="Campus">
          {ro ? <input value={f.campusId} readOnly className={RC}/> : <CampusDropdown label="" value={f.campusId} onChange={v=>set("campusId",v)} />}
        </FL>
        <FL label="Status">
          {ro?<input value={f.status} readOnly className={RC}/>:
          <select value={f.status} onChange={e=>set("status",e.target.value)} className={IC}>{["Active","Partial Use","Renovation","Closed"].map(s=><option key={s}>{s}</option>)}</select>}
        </FL>
        <FL label="Building Name *" required span><input value={f.name} readOnly={ro} onChange={e=>set("name",e.target.value)} className={ro?RC:IC} placeholder="Full building name"/></FL>
        <FL label="Type *" required>
          {ro?<input value={f.type} readOnly className={RC}/>:
          <select value={f.type} onChange={e=>set("type",e.target.value)} className={IC}>{BUILDING_TYPES.map(t=><option key={t}>{t}</option>)}</select>}
        </FL>
        <FL label="Floors" required><input type="number" value={f.floors} readOnly={ro} onChange={e=>set("floors",+e.target.value)} className={ro?RC:IC}/></FL>
        <FL label="Capacity"><input type="number" value={f.capacity} readOnly={ro} onChange={e=>set("capacity",+e.target.value)} className={ro?RC:IC}/></FL>
        <FL label="Manager"><input value={f.managerName} readOnly={ro} onChange={e=>set("managerName",e.target.value)} className={ro?RC:IC} placeholder="Responsible manager"/></FL>
        <FL label="Fire Safety">
          {ro?<input value={f.fireSafety} readOnly className={RC}/>:
          <select value={f.fireSafety} onChange={e=>set("fireSafety",e.target.value)} className={IC}>{FIRE_STATUSES.map(s=><option key={s}>{s}</option>)}</select>}
        </FL>
      </div>
      {!ro && <SC saveLabel={mode==="create"?"Add Building":"Save Changes"} onSave={()=>onSave(f)} onClose={onClose}/>}
    </Modal>
  );
}

// ─── ROOM MODAL ───────────────────────────────────────────────────────────────
export function RoomModal({ mode, data, buildings, onSave, onClose }: {
  mode: "create"|"edit"; data?: any; buildings: any[];
  onSave: (r: any) => void; onClose: () => void;
}) {
  const [f, setF] = useState({
    roomNumber:data?.roomNumber??"", buildingId:data?.buildingId??"", floor:data?.floor??"G",
    type:data?.type??"Classroom", capacity:data?.capacity??0, department:data?.department??"",
    isSmart:data?.isSmart??false, availability:data?.availability??"Available", status:data?.status??"Active",
  });
  const set = (k: string, v: string|number|boolean) => setF(p => ({ ...p, [k]:v }));
  return (
    <Modal title={mode==="create"?"Add Room":`Edit Room ${f.roomNumber}`} onClose={onClose} wide>
      <div className="grid grid-cols-2 gap-3 mb-4">
        <FL label="Room Number *" required><input value={f.roomNumber} onChange={e=>set("roomNumber",e.target.value)} className={IC} placeholder="e.g. 201"/></FL>
        <FL label="Building *" required>
          <select value={f.buildingId} onChange={e=>set("buildingId",e.target.value)} className={IC}>
            <option value="">Select building</option>
            {buildings.map((b:any)=><option key={b._id} value={b._id}>{b.name} ({b.code})</option>)}
          </select>
        </FL>
        <FL label="Floor"><input value={f.floor} onChange={e=>set("floor",e.target.value)} className={IC} placeholder="G, 1, 2…"/></FL>
        <FL label="Room Type *" required>
          <select value={f.type} onChange={e=>set("type",e.target.value)} className={IC}>{ROOM_TYPES.map(t=><option key={t}>{t}</option>)}</select>
        </FL>
        <FL label="Capacity"><input type="number" value={f.capacity} onChange={e=>set("capacity",+e.target.value)} className={IC}/></FL>
        <FL label="Department">
          <select value={f.department} onChange={e=>set("department",e.target.value)} className={IC}><option value="">Select</option>{DEPTS.map(d=><option key={d}>{d}</option>)}</select>
        </FL>
        <FL label="Availability">
          <select value={f.availability} onChange={e=>set("availability",e.target.value)} className={IC}>{["Available","Occupied","Under Maintenance","Reserved"].map(a=><option key={a}>{a}</option>)}</select>
        </FL>
        <FL label="Smart Equipment">
          <select value={f.isSmart?"Yes":"No"} onChange={e=>set("isSmart",e.target.value==="Yes")} className={IC}><option>No</option><option>Yes</option></select>
        </FL>
      </div>
      <SC saveLabel={mode==="create"?"Add Room":"Save Changes"} onSave={()=>onSave(f)} onClose={onClose}/>
    </Modal>
  );
}

// ─── TICKET MODAL ─────────────────────────────────────────────────────────────
export function TicketModal({ mode, data, nextId, buildings, onSave, onClose }: {
  mode: "create"|"edit"|"view"; data?: Ticket; nextId: string;
  buildings?: { name: string; code: string }[];
  onSave: (t: Ticket) => void; onClose: () => void;
}) {
  const ro = mode === "view";
  const [f, setF] = useState<Ticket>({
    id:data?.id??nextId, title:data?.title??"", building:data?.building??"",
    priority:data?.priority??"Medium", assigned:data?.assigned??"Unassigned",
    reported:data?.reported??new Date().toLocaleDateString("en-GB",{day:"numeric",month:"short"}),
    status:data?.status??"New",
  });
  const set = (k: keyof Ticket, v: string) => setF(p => ({ ...p, [k]:v }));
  return (
    <Modal title={mode==="create"?"New Maintenance Ticket":mode==="edit"?`Edit ${f.id}`:f.id} onClose={onClose} wide>
      <div className="grid grid-cols-2 gap-3 mb-4">
        <FL label="Ticket ID"><input value={f.id} readOnly className={RC}/></FL>
        <FL label="Status">
          {ro?<input value={f.status} readOnly className={RC}/>:
          <select value={f.status} onChange={e=>set("status",e.target.value)} className={IC}>{["New","Pending","In Progress","On Hold","Resolved"].map(s=><option key={s}>{s}</option>)}</select>}
        </FL>
        <FL label="Title *" required span><input value={f.title} readOnly={ro} onChange={e=>set("title",e.target.value)} className={ro?RC:IC} placeholder="Describe the issue"/></FL>
        <FL label="Building / Location *" required>
          {ro?<input value={f.building} readOnly className={RC}/>:
          (buildings && buildings.length > 0
            ? <select value={f.building} onChange={e=>set("building",e.target.value)} className={IC}><option value="">Select</option>{buildings.map(b=><option key={b.code} value={b.name}>{b.name} ({b.code})</option>)}</select>
            : <input value={f.building} onChange={e=>set("building",e.target.value)} className={IC} placeholder="e.g. Room 12, Block A, Library"/>)}
        </FL>
        <FL label="Priority">
          {ro?<input value={f.priority} readOnly className={RC}/>:
          <select value={f.priority} onChange={e=>set("priority",e.target.value)} className={IC}>{PRIORITIES.map(p=><option key={p}>{p}</option>)}</select>}
        </FL>
        <FL label="Assigned To"><input value={f.assigned} readOnly={ro} onChange={e=>set("assigned",e.target.value)} className={ro?RC:IC} placeholder="Technician name"/></FL>
      </div>
      {!ro && <SC saveLabel={mode==="create"?"Create Ticket":"Save Changes"} onSave={()=>onSave(f)} onClose={onClose}/>}
    </Modal>
  );
}

// ─── VEHICLE MODAL ────────────────────────────────────────────────────────────
export function VehicleModal({ mode, data, nextId, onSave, onClose }: {
  mode: "create"|"edit"; data?: Vehicle; nextId: string;
  onSave: (v: Vehicle) => void; onClose: () => void;
}) {
  const [f, setF] = useState<Vehicle>({
    id:data?.id??nextId, type:data?.type??"School Bus", model:data?.model??"",
    capacity:data?.capacity??0, driver:data?.driver??"", route:data?.route??"",
    fuel:data?.fuel??100, status:data?.status??"Available",
  });
  const set = (k: keyof Vehicle, v: string|number) => setF(p => ({ ...p, [k]:v }));
  return (
    <Modal title={mode==="create"?"Add Vehicle":`Edit ${f.id}`} onClose={onClose} wide>
      <div className="grid grid-cols-2 gap-3 mb-4">
        <FL label="Vehicle ID"><input value={f.id} readOnly className={RC}/></FL>
        <FL label="Status">
          <select value={f.status} onChange={e=>set("status",e.target.value)} className={IC}>{["Available","En Route","At School","Parked","Maintenance"].map(s=><option key={s}>{s}</option>)}</select>
        </FL>
        <FL label="Vehicle Type *" required>
          <select value={f.type} onChange={e=>set("type",e.target.value)} className={IC}>{VEHICLE_TYPES.map(t=><option key={t}>{t}</option>)}</select>
        </FL>
        <FL label="Model *" required><input value={f.model} onChange={e=>set("model",e.target.value)} className={IC} placeholder="e.g. Hino FC9"/></FL>
        <FL label="Capacity"><input type="number" value={f.capacity} onChange={e=>set("capacity",+e.target.value)} className={IC}/></FL>
        <FL label="Driver"><input value={f.driver} onChange={e=>set("driver",e.target.value)} className={IC} placeholder="Driver name"/></FL>
        <FL label="Route / Use" span><input value={f.route} onChange={e=>set("route",e.target.value)} className={IC} placeholder="Route name or usage"/></FL>
        <FL label="Fuel Level (%)"><input type="number" min="0" max="100" value={f.fuel} onChange={e=>set("fuel",+e.target.value)} className={IC}/></FL>
      </div>
      <SC saveLabel={mode==="create"?"Add Vehicle":"Save Changes"} onSave={()=>onSave(f)} onClose={onClose}/>
    </Modal>
  );
}

// ─── HOSTEL ALLOCATION MODAL ──────────────────────────────────────────────────
// Create and edit are deliberately different shapes: creating a real
// allocation needs a real student + a real block + a real room (the old
// version collected a free-text name and a block/room picked from a
// hardcoded fake list, so roomId/blockId/studentId - all required by the
// backend schema - were never sent and every "Allocate Bed" submission
// failed outright with a 404). Editing an existing allocation only
// changes its own fields (status/bed/notes) - moving a student to a
// different room is a transfer, not a plain edit, and isn't supported
// here.
export interface HostelAllocationEditData {
  _apiId: string; roll: string; name: string; block: string; room: string;
  bed: string; checkIn: string; warden: string; status: string; notes?: string; monthlyFee?: number;
}
export function HostelModal({ mode, data, blocks, rooms, selectedBlockId, onSelectBlock, onSave, onClose, saving }: {
  mode: "create" | "edit";
  data?: HostelAllocationEditData;
  blocks: { _id: string; name: string }[];
  rooms: { _id: string; roomNumber: string; capacity: number; occupancy: number; monthlyFee?: number }[];
  selectedBlockId: string;
  onSelectBlock: (blockId: string) => void;
  onSave: (payload: any) => void;
  onClose: () => void;
  saving?: boolean;
}) {
  const [studentId, setStudentId] = useState("");
  const [studentLabel, setStudentLabel] = useState("");
  const [grade, setGrade] = useState("");
  const [roomId, setRoomId] = useState("");
  const [bedNumber, setBedNumber] = useState(data?.bed ?? "");
  const [status, setStatus] = useState(data?.status ?? "Active");
  const [notes, setNotes] = useState(data?.notes ?? "");
  const [monthlyFee, setMonthlyFee] = useState(data?.monthlyFee != null ? String(data.monthlyFee) : "");
  const feeValue = monthlyFee === "" ? undefined : Math.max(0, Number(monthlyFee) || 0);

  const availableRooms = rooms.filter(r => r.occupancy < r.capacity);

  if (mode === "edit" && data) {
    return (
      <Modal title={`Edit Allocation — ${data.name}`} onClose={onClose}>
        <div className="grid grid-cols-2 gap-3 mb-4">
          <FL label="Student"><input value={data.name} readOnly className={RC}/></FL>
          <FL label="Block / Room"><input value={`${data.block} / ${data.room}`} readOnly className={RC}/></FL>
          <FL label="Status">
            <select value={status} onChange={e=>setStatus(e.target.value)} className={IC}>{["Active","Checked Out","On Leave","Suspended"].map(s=><option key={s}>{s}</option>)}</select>
          </FL>
          <FL label="Bed Number"><input value={bedNumber} onChange={e=>setBedNumber(e.target.value)} className={IC} placeholder="e.g. Bed 1"/></FL>
          <FL label="Monthly Fee (PKR)"><input type="number" min="0" value={monthlyFee} onChange={e=>setMonthlyFee(e.target.value)} className={IC}/></FL>
          <FL label="Notes" span><input value={notes} onChange={e=>setNotes(e.target.value)} className={IC} placeholder="Optional"/></FL>
        </div>
        <p className="text-[11px] text-slate-400 mb-3">To move this student to a different room, vacate this allocation and allocate a new bed.</p>
        <SC saveLabel={saving ? "Saving…" : "Save Changes"} onSave={()=>onSave({ status, bedNumber, notes, monthlyFee: feeValue })} onClose={onClose}/>
      </Modal>
    );
  }

  return (
    <Modal title="Allocate Bed" onClose={onClose}>
      <div className="grid grid-cols-2 gap-3 mb-4">
        <FL label="Student *" required span>
          <StudentSelect value={studentId} onChange={(id, student) => {
            setStudentId(id);
            setStudentLabel(student ? `${student.firstName || ""} ${student.lastName || ""}`.trim() : id);
            setGrade(student?.currentGrade ?? student?.grade ?? "");
          }}/>
        </FL>
        <FL label="Block *" required>
          <select value={selectedBlockId} onChange={e=>{ onSelectBlock(e.target.value); setRoomId(""); }} className={IC}>
            <option value="">Select a block</option>
            {blocks.map(b=><option key={b._id} value={b._id}>{b.name}</option>)}
          </select>
        </FL>
        <FL label="Room *" required>
          {!selectedBlockId ? (
            <input value="Select a block first" readOnly className={RC}/>
          ) : availableRooms.length === 0 ? (
            <input value="No available rooms in this block" readOnly className={RC}/>
          ) : (
            <select value={roomId} onChange={e=>{ setRoomId(e.target.value); const r = rooms.find(x=>x._id===e.target.value); setMonthlyFee(r?.monthlyFee != null ? String(r.monthlyFee) : ""); }} className={IC}>
              <option value="">Select a room</option>
              {availableRooms.map(r=><option key={r._id} value={r._id}>{r.roomNumber} ({r.occupancy}/{r.capacity} occupied){r.monthlyFee ? ` · PKR ${r.monthlyFee.toLocaleString()}` : ""}</option>)}
            </select>
          )}
        </FL>
        <FL label="Bed Number"><input value={bedNumber} onChange={e=>setBedNumber(e.target.value)} className={IC} placeholder="e.g. Bed 1"/></FL>
        <FL label="Monthly Fee (PKR)"><input type="number" min="0" value={monthlyFee} onChange={e=>setMonthlyFee(e.target.value)} className={IC} placeholder={roomId ? "" : "Select a room"}/></FL>
      </div>
      <p className="text-[11px] text-slate-400 mb-1">The room's fee is filled in for you. Change it for a discount, or set 0 to waive it.</p>
      <SC saveLabel={saving ? "Allocating…" : "Allocate Bed"} onSave={()=>onSave({
        studentId, studentName: studentLabel, grade, blockId: selectedBlockId, roomId, bedNumber, monthlyFee: feeValue,
      })} onClose={onClose}/>
    </Modal>
  );
}

// ─── VISITOR CHECK-IN MODAL ───────────────────────────────────────────────────
export function VisitorModal({ onSave, onClose }: {
  onSave: (v: any) => void; onClose: () => void;
}) {
  const [name, setName] = useState("");
  const [purpose, setPurpose] = useState("");
  const [phone, setPhone] = useState("");
  const [cnic, setCnic] = useState("");
  const [host, setHost] = useState("");
  return (
    <Modal title="Check In Visitor" onClose={onClose}>
      <div className="grid grid-cols-2 gap-3 mb-4">
        <FL label="Badge #"><input value="Assigned automatically on check-in" disabled className={`${RC} text-slate-400`}/></FL>
        <FL label="Phone"><input value={phone} onChange={e=>setPhone(e.target.value)} className={IC} placeholder="+92 300 0000000"/></FL>
        <FL label="Visitor Name *" required span><input value={name} onChange={e=>setName(e.target.value)} className={IC} placeholder="Full name"/></FL>
        <FL label="CNIC"><input value={cnic} onChange={e=>setCnic(e.target.value)} className={IC} placeholder="00000-0000000-0"/></FL>
        <FL label="Purpose *" required><input value={purpose} onChange={e=>setPurpose(e.target.value)} className={IC} placeholder="Reason for visit"/></FL>
        <FL label="Host / Department" span><input value={host} onChange={e=>setHost(e.target.value)} className={IC} placeholder="Who is this visitor meeting?"/></FL>
      </div>
      <SC saveLabel="Check In" onSave={()=>onSave({ name, purpose, phone: phone || undefined, cnic: cnic || undefined, host: host || undefined })} onClose={onClose}/>
    </Modal>
  );
}

// ─── UTILITY READING MODAL ────────────────────────────────────────────────────
export function UtilityModal({ buildings, onSave, onClose }: {
  buildings: any[]; onSave: (u: any) => void; onClose: () => void;
}) {
  const [type,         setType]         = useState("Electricity");
  const [buildingId,   setBuildingId]   = useState("");
  const [previousReading, setPrevious]  = useState(0);
  const [currentReading,  setCurrent]   = useState(0);
  const [readingDate,  setReadingDate]  = useState(new Date().toISOString().slice(0,10));
  const [cost,          setCost]        = useState(0);
  const unitMap: Record<string,string> = { Electricity:"kWh", Water:"L", Generator:"L", Solar:"kWh", Gas:"m³" };
  const consumption = currentReading - previousReading;
  const unit = unitMap[type] ?? "Unit";
  return (
    <Modal title="Add Utility Reading" onClose={onClose}>
      <div className="grid grid-cols-2 gap-3 mb-4">
        <FL label="Utility Type *" required>
          <select value={type} onChange={e=>setType(e.target.value)} className={IC}>{UTILITY_TYPES.map(t=><option key={t}>{t}</option>)}</select>
        </FL>
        <FL label="Building">
          <select value={buildingId} onChange={e=>setBuildingId(e.target.value)} className={IC}>
            <option value="">Campus-wide (no specific building)</option>
            {buildings.map((b:any)=><option key={b._id} value={b._id}>{b.name} ({b.code})</option>)}
          </select>
        </FL>
        <FL label="Unit"><input value={unit} readOnly className={RC}/></FL>
        <FL label="Reading Date"><input type="date" value={readingDate} onChange={e=>setReadingDate(e.target.value)} className={IC}/></FL>
        <FL label="Previous Reading"><input type="number" value={previousReading} onChange={e=>setPrevious(+e.target.value)} className={IC}/></FL>
        <FL label="Current Reading"><input type="number" value={currentReading} onChange={e=>setCurrent(+e.target.value)} className={IC}/></FL>
        <FL label="Consumed (auto)"><input value={consumption} readOnly className={RC}/></FL>
        <FL label="Cost (PKR)"><input type="number" value={cost} onChange={e=>setCost(+e.target.value)} className={IC}/></FL>
      </div>
      <SC saveLabel="Save Reading" onSave={() => onSave({
        type, buildingId: buildingId || undefined, previousReading, currentReading, unit, cost, readingDate,
        status: consumption > (previousReading * 0.25) ? "High Usage" : "Normal",
      })} onClose={onClose}/>
    </Modal>
  );
}
