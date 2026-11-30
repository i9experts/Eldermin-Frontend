import { useState } from "react";
import { Plus, Edit2, Users, Trash2, MapPin, BedDouble, Receipt } from "lucide-react";
import { Badge, Btn, Card, CardHeader, THead, IconBtn, Modal, FL, IC, RC, SC } from "./modals";
import type { ToastItem } from "./modals";
import { StudentSelect } from "../../components/ui/StudentSelect";
import { getCurrentAcademicYear } from "../../lib/academicYear";
import {
  useRoutes, useCreateRoute, useUpdateRoute, useRouteStudents, useAllocateTransport, useRemoveTransport,
  useVehicles, useCreateHostelBlock, useHostelRooms, useCreateHostelRoom,
} from "../../hooks/useCampus";

type ToastFn = (msg: string, type?: ToastItem["type"]) => void;

export const pkr = (n?: number) => (n ? `PKR ${Number(n).toLocaleString()}` : "—");
const errMsg = (e: any, fallback: string) => {
  const m = e?.response?.data?.message;
  return Array.isArray(m) ? m.join(", ") : (m || fallback);
};

/** Shown on both tabs so admins know where these fees end up. */
export function BillingNote({ what }: { what: string }) {
  return (
    <div className="flex items-start gap-2 text-xs text-slate-600 bg-blue-50/60 border border-blue-100 rounded-lg px-3 py-2">
      <Receipt size={14} className="text-[#0C447C] mt-0.5 shrink-0" />
      <span>Each student's monthly {what} fee is added to their fee challan when you run <b>Finance → Generate Invoices</b>. Changed a fee after generating? Run Generate again: unpaid challans are updated.</span>
    </div>
  );
}

// ─── TRANSPORT: ROUTES ────────────────────────────────────────────────────────
interface Stop { name: string; pickupTime?: string; dropTime?: string }

export function RoutesCard({ campusId, toast }: { campusId: string; toast: ToastFn }) {
  const { data, isLoading } = useRoutes({ campusId: campusId || undefined, limit: 100 });
  const [modal, setModal] = useState<{ mode: "create" | "edit"; data?: any } | null>(null);
  const [studentsOf, setStudentsOf] = useState<any | null>(null);
  const routes: any[] = (data as any)?.data ?? [];

  return (
    <Card>
      <CardHeader title="Routes" sub="Bus routes, stops, and the students on each" actions={
        <Btn variant="primary" onClick={() => setModal({ mode: "create" })}><Plus size={12} />Add Route</Btn>
      } />
      {isLoading ? <p className="px-5 py-8 text-center text-sm text-slate-400">Loading routes…</p> : routes.length === 0 ? (
        <div className="px-5 py-10 text-center">
          <MapPin className="mx-auto text-slate-300 mb-2" size={28} />
          <p className="text-sm text-slate-500">No routes yet. Add a route, then add the students who use it.</p>
        </div>
      ) : (
        <div className="overflow-x-auto"><table className="w-full">
          <THead cols={["Route", "Stops", "Vehicle / Driver", "Timing", "Monthly Fee", "Students", "Status", "Actions"]} />
          <tbody>
            {routes.map((r) => (
              <tr key={r._id} className="border-t border-slate-50 hover:bg-slate-50">
                <td className="px-4 py-3 text-xs"><p className="font-semibold text-slate-800">{r.name}</p><p className="text-slate-400 font-mono">{r.code}</p></td>
                <td className="px-4 py-3 text-xs text-slate-600">{r.stops?.length ? r.stops.map((s: Stop) => s.name).join(" → ") : "—"}</td>
                <td className="px-4 py-3 text-xs text-slate-600">{r.vehicleName || "—"}<br /><span className="text-slate-400">{r.driverName || ""}{r.driverPhone ? ` · ${r.driverPhone}` : ""}</span></td>
                <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">{[r.morningPickupTime, r.afternoonDropTime].filter(Boolean).join(" / ") || "—"}</td>
                <td className="px-4 py-3 text-xs font-semibold text-slate-700 whitespace-nowrap">{pkr(r.monthlyFee)}</td>
                <td className="px-4 py-3 text-xs text-center text-slate-700">{r.totalStudents ?? 0}</td>
                <td className="px-4 py-3"><Badge v={r.status === "active" ? "green" : "gray"}>{r.status === "active" ? "Active" : r.status}</Badge></td>
                <td className="px-4 py-3"><div className="flex gap-1">
                  <IconBtn icon={Users} title="Students" color="hover:text-[#0C447C] hover:bg-blue-50" onClick={() => setStudentsOf(r)} />
                  <IconBtn icon={Edit2} title="Edit" color="hover:text-amber-600 hover:bg-amber-50" onClick={() => setModal({ mode: "edit", data: r })} />
                </div></td>
              </tr>
            ))}
          </tbody>
        </table></div>
      )}
      {modal && <RouteModal mode={modal.mode} data={modal.data} campusId={campusId} toast={toast} onClose={() => setModal(null)} />}
      {studentsOf && <RouteStudentsModal route={studentsOf} toast={toast} onClose={() => setStudentsOf(null)} />}
    </Card>
  );
}

function RouteModal({ mode, data, campusId, toast, onClose }: { mode: "create" | "edit"; data?: any; campusId: string; toast: ToastFn; onClose: () => void }) {
  const create = useCreateRoute();
  const update = useUpdateRoute();
  const { data: vehiclesData } = useVehicles({ campusId: campusId || undefined, limit: 100 });
  const vehicles: any[] = (vehiclesData as any)?.data ?? [];
  const [f, setF] = useState({
    name: data?.name ?? "", startPoint: data?.startPoint ?? "", endPoint: data?.endPoint ?? "",
    vehicleId: data?.vehicleId ?? "", driverName: data?.driverName ?? "", driverPhone: data?.driverPhone ?? "",
    morningPickupTime: data?.morningPickupTime ?? "", afternoonDropTime: data?.afternoonDropTime ?? "",
    monthlyFee: data?.monthlyFee != null ? String(data.monthlyFee) : "", status: data?.status ?? "active",
  });
  const [stops, setStops] = useState<Stop[]>(data?.stops?.length ? data.stops.map((s: any) => ({ name: s.name, pickupTime: s.pickupTime ?? "", dropTime: s.dropTime ?? "" })) : []);
  const set = (k: keyof typeof f, v: string) => setF((p) => ({ ...p, [k]: v }));
  const setStop = (i: number, k: keyof Stop, v: string) => setStops((p) => p.map((s, j) => (j === i ? { ...s, [k]: v } : s)));

  const pickVehicle = (id: string) => {
    const v = vehicles.find((x) => x._id === id);
    setF((p) => ({ ...p, vehicleId: id, driverName: p.driverName || v?.driverName || "", driverPhone: p.driverPhone || v?.driverPhone || "" }));
  };

  const save = () => {
    if (!f.name.trim()) { toast("Give the route a name", "error"); return; }
    const fee = Number(f.monthlyFee);
    if (f.monthlyFee === "" || isNaN(fee) || fee < 0) { toast("Enter the monthly fee (0 if free)", "error"); return; }
    const v = vehicles.find((x) => x._id === f.vehicleId);
    const payload: any = {
      name: f.name.trim(), startPoint: f.startPoint || undefined, endPoint: f.endPoint || undefined,
      vehicleId: f.vehicleId || undefined, vehicleName: v ? `${v.registrationNumber}${v.make ? ` (${[v.make, v.model].filter(Boolean).join(" ")})` : ""}` : (f.vehicleId ? data?.vehicleName : undefined),
      driverName: f.driverName || undefined, driverPhone: f.driverPhone || undefined,
      morningPickupTime: f.morningPickupTime || undefined, afternoonDropTime: f.afternoonDropTime || undefined,
      monthlyFee: fee,
      stops: stops.filter((s) => s.name.trim()).map((s, i) => ({ name: s.name.trim(), order: i + 1, pickupTime: s.pickupTime || undefined, dropTime: s.dropTime || undefined })),
    };
    if (mode === "create") {
      create.mutate({ ...payload, campusId: campusId || undefined }, {
        onSuccess: () => { toast("Route added"); onClose(); },
        onError: (e) => toast(errMsg(e, "Could not add the route"), "error"),
      });
    } else {
      update.mutate({ id: data._id, data: { ...payload, status: f.status } }, {
        onSuccess: () => { toast("Route updated"); onClose(); },
        onError: (e) => toast(errMsg(e, "Could not update the route"), "error"),
      });
    }
  };
  const saving = create.isPending || update.isPending;

  return (
    <Modal title={mode === "create" ? "Add Route" : `Edit ${data?.name}`} onClose={onClose} wide>
      <div className="grid grid-cols-2 gap-3 mb-4">
        <FL label="Route Name" required span><input value={f.name} onChange={(e) => set("name", e.target.value)} className={IC} placeholder="e.g. Route A - DHA Phase 5" /></FL>
        <FL label="Starts From"><input value={f.startPoint} onChange={(e) => set("startPoint", e.target.value)} className={IC} placeholder="e.g. Khayaban-e-Ittehad" /></FL>
        <FL label="Ends At"><input value={f.endPoint} onChange={(e) => set("endPoint", e.target.value)} className={IC} placeholder="e.g. School main gate" /></FL>
        <FL label="Vehicle">
          <select value={f.vehicleId} onChange={(e) => pickVehicle(e.target.value)} className={IC}>
            <option value="">Not assigned</option>
            {vehicles.map((v) => <option key={v._id} value={v._id}>{v.registrationNumber}{v.capacity ? ` (${v.capacity} seats)` : ""}</option>)}
          </select>
        </FL>
        <FL label="Monthly Fee (PKR)" required><input type="number" min="0" inputMode="numeric" value={f.monthlyFee} onChange={(e) => set("monthlyFee", e.target.value)} className={IC} placeholder="e.g. 3500" /></FL>
        <FL label="Driver Name"><input value={f.driverName} onChange={(e) => set("driverName", e.target.value)} className={IC} /></FL>
        <FL label="Driver Phone"><input value={f.driverPhone} onChange={(e) => set("driverPhone", e.target.value)} className={IC} inputMode="tel" placeholder="03xx xxxxxxx" /></FL>
        <FL label="Morning Pick-up"><input type="time" value={f.morningPickupTime} onChange={(e) => set("morningPickupTime", e.target.value)} className={IC} /></FL>
        <FL label="Afternoon Drop-off"><input type="time" value={f.afternoonDropTime} onChange={(e) => set("afternoonDropTime", e.target.value)} className={IC} /></FL>
        {mode === "edit" && (
          <FL label="Status">
            <select value={f.status} onChange={(e) => set("status", e.target.value)} className={IC}>
              <option value="active">Active</option><option value="inactive">Inactive</option><option value="suspended">Suspended</option>
            </select>
          </FL>
        )}
      </div>

      <div className="border-t border-slate-100 pt-3">
        <div className="flex items-center justify-between mb-2">
          <p className="text-xs font-semibold text-slate-600">Stops <span className="font-normal text-slate-400">(in order)</span></p>
          <Btn onClick={() => setStops((p) => [...p, { name: "", pickupTime: "", dropTime: "" }])}><Plus size={12} />Add Stop</Btn>
        </div>
        {stops.length === 0 ? <p className="text-xs text-slate-400 py-2">No stops yet. Stops let you record where each student is picked up.</p> : (
          <div className="space-y-2">
            {stops.map((s, i) => (
              <div key={i} className="grid grid-cols-[1.5rem_1fr_6.5rem_6.5rem_2rem] gap-2 items-center">
                <span className="text-xs text-slate-400 text-right">{i + 1}.</span>
                <input value={s.name} onChange={(e) => setStop(i, "name", e.target.value)} className={IC} placeholder="Stop name" aria-label={`Stop ${i + 1} name`} />
                <input type="time" value={s.pickupTime} onChange={(e) => setStop(i, "pickupTime", e.target.value)} className={IC} title="Pick-up time" aria-label={`Stop ${i + 1} pick-up time`} />
                <input type="time" value={s.dropTime} onChange={(e) => setStop(i, "dropTime", e.target.value)} className={IC} title="Drop-off time" aria-label={`Stop ${i + 1} drop-off time`} />
                <IconBtn icon={Trash2} title="Remove stop" color="hover:text-red-500 hover:bg-red-50" onClick={() => setStops((p) => p.filter((_, j) => j !== i))} />
              </div>
            ))}
          </div>
        )}
      </div>
      <SC saveLabel={saving ? "Saving…" : mode === "create" ? "Add Route" : "Save Changes"} onSave={saving ? () => {} : save} onClose={onClose} />
    </Modal>
  );
}

const SERVICE_LABEL: Record<string, string> = { both: "Both ways", pickup_only: "Pick-up only", drop_only: "Drop-off only" };

function RouteStudentsModal({ route, toast, onClose }: { route: any; toast: ToastFn; onClose: () => void }) {
  const { data, isLoading } = useRouteStudents(route._id);
  const allocate = useAllocateTransport();
  const remove = useRemoveTransport();
  const students: any[] = Array.isArray(data) ? data : [];
  const stops: Stop[] = route.stops ?? [];

  const [student, setStudent] = useState<{ id: string; obj?: any }>({ id: "" });
  const [stopName, setStopName] = useState("");
  const [serviceType, setServiceType] = useState("both");
  const [fee, setFee] = useState(String(route.monthlyFee ?? 0));
  const [confirmId, setConfirmId] = useState<string | null>(null);

  const add = () => {
    if (!student.id) { toast("Pick a student first", "error"); return; }
    const s = student.obj;
    const stop = stops.find((x) => x.name === stopName);
    allocate.mutate({
      studentId: student.id,
      studentName: s ? `${s.firstName || ""} ${s.lastName || ""}`.trim() : "Student",
      grade: s?.currentGrade || "—",
      section: s?.currentSection || undefined,
      routeId: route._id, routeName: route.name,
      stopName: stopName || undefined, pickupTime: stop?.pickupTime || undefined, dropTime: stop?.dropTime || undefined,
      serviceType,
      monthlyFee: fee === "" ? undefined : Math.max(0, Number(fee) || 0),
      academicYear: getCurrentAcademicYear(),
      campusId: route.campusId || undefined,
    }, {
      onSuccess: () => { toast("Student added to route"); setStudent({ id: "" }); setStopName(""); setServiceType("both"); setFee(String(route.monthlyFee ?? 0)); },
      onError: (e) => toast(errMsg(e, "Could not add the student"), "error"),
    });
  };

  return (
    <Modal title={`${route.name}: Students`} onClose={onClose} wide>
      <div className="bg-slate-50 border border-slate-100 rounded-lg p-3 mb-4">
        <p className="text-xs font-semibold text-slate-600 mb-2">Add a student</p>
        <div className="grid grid-cols-2 gap-3">
          <FL label="Student" required span>
            <StudentSelect value={student.id} excludeIds={students.map((s) => String(s.studentId))} onChange={(id, obj) => setStudent({ id, obj })} />
          </FL>
          <FL label="Stop">
            {stops.length ? (
              <select value={stopName} onChange={(e) => setStopName(e.target.value)} className={IC}>
                <option value="">Not set</option>
                {stops.map((s) => <option key={s.name} value={s.name}>{s.name}{s.pickupTime ? ` (${s.pickupTime})` : ""}</option>)}
              </select>
            ) : <input value="No stops on this route" readOnly className={RC} />}
          </FL>
          <FL label="Service">
            <select value={serviceType} onChange={(e) => setServiceType(e.target.value)} className={IC}>
              {Object.entries(SERVICE_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </FL>
          <FL label="Monthly Fee (PKR)"><input type="number" min="0" value={fee} onChange={(e) => setFee(e.target.value)} className={IC} /></FL>
          <div className="flex items-end">
            <button onClick={allocate.isPending ? undefined : add} className="w-full py-2 text-sm bg-[#0C447C] text-white rounded-lg hover:bg-[#0b3d6e] font-medium">
              {allocate.isPending ? "Adding…" : "Add to Route"}
            </button>
          </div>
        </div>
        <p className="text-[11px] text-slate-400 mt-2">The route's fee is filled in for you. Change it for a sibling discount, or set 0 to waive it. A student already on another route is moved to this one.</p>
      </div>

      {isLoading ? <p className="py-6 text-center text-sm text-slate-400">Loading…</p> : students.length === 0 ? (
        <p className="py-6 text-center text-sm text-slate-400">No students on this route yet.</p>
      ) : (
        <div className="overflow-x-auto"><table className="w-full">
          <THead cols={["Student", "Class", "Stop", "Service", "Monthly Fee", ""]} />
          <tbody>
            {students.map((s) => (
              <tr key={s._id} className="border-t border-slate-50">
                <td className="px-4 py-2.5 text-xs font-semibold text-slate-800">{s.studentName}</td>
                <td className="px-4 py-2.5 text-xs text-slate-600">{s.grade}{s.section ? ` ${s.section}` : ""}</td>
                <td className="px-4 py-2.5 text-xs text-slate-600">{s.stopName || "—"}</td>
                <td className="px-4 py-2.5 text-xs text-slate-600">{SERVICE_LABEL[s.serviceType] ?? s.serviceType}</td>
                <td className="px-4 py-2.5 text-xs text-slate-700 whitespace-nowrap">{s.monthlyFee ? pkr(s.monthlyFee) : <span className="text-slate-400">Waived</span>}</td>
                <td className="px-4 py-2.5 text-right whitespace-nowrap">
                  {confirmId === s._id ? (
                    <span className="inline-flex gap-1">
                      <button className="text-xs px-2 py-1 rounded bg-red-600 text-white" onClick={() => remove.mutate(s._id, {
                        onSuccess: () => { toast("Student removed from route"); setConfirmId(null); },
                        onError: (e) => { toast(errMsg(e, "Could not remove"), "error"); setConfirmId(null); },
                      })}>{remove.isPending ? "Removing…" : "Remove"}</button>
                      <button className="text-xs px-2 py-1 rounded border border-slate-200" onClick={() => setConfirmId(null)}>Keep</button>
                    </span>
                  ) : (
                    <IconBtn icon={Trash2} title="Remove from route" color="hover:text-red-500 hover:bg-red-50" onClick={() => setConfirmId(s._id)} />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table></div>
      )}
    </Modal>
  );
}

// ─── HOSTEL: BLOCKS & ROOMS ───────────────────────────────────────────────────
export function BlockModal({ campusId, toast, onClose }: { campusId: string; toast: ToastFn; onClose: () => void }) {
  const create = useCreateHostelBlock();
  const [f, setF] = useState({ name: "", gender: "boys", wardenName: "", wardenPhone: "", floors: "" });
  const set = (k: keyof typeof f, v: string) => setF((p) => ({ ...p, [k]: v }));
  const save = () => {
    if (!f.name.trim()) { toast("Give the block a name", "error"); return; }
    create.mutate({
      name: f.name.trim(), gender: f.gender, wardenName: f.wardenName || undefined, wardenPhone: f.wardenPhone || undefined,
      floors: f.floors ? Number(f.floors) : undefined, campusId: campusId || undefined,
    }, {
      onSuccess: () => { toast("Block added. Now add its rooms"); onClose(); },
      onError: (e) => toast(errMsg(e, "Could not add the block"), "error"),
    });
  };
  return (
    <Modal title="Add Hostel Block" onClose={onClose}>
      <div className="grid grid-cols-2 gap-3 mb-4">
        <FL label="Block Name" required span><input value={f.name} onChange={(e) => set("name", e.target.value)} className={IC} placeholder="e.g. Boys Block A" /></FL>
        <FL label="For" required>
          <select value={f.gender} onChange={(e) => set("gender", e.target.value)} className={IC}>
            <option value="boys">Boys</option><option value="girls">Girls</option><option value="mixed">Mixed</option><option value="staff">Staff</option>
          </select>
        </FL>
        <FL label="Floors"><input type="number" min="1" value={f.floors} onChange={(e) => set("floors", e.target.value)} className={IC} /></FL>
        <FL label="Warden Name"><input value={f.wardenName} onChange={(e) => set("wardenName", e.target.value)} className={IC} /></FL>
        <FL label="Warden Phone"><input value={f.wardenPhone} onChange={(e) => set("wardenPhone", e.target.value)} className={IC} inputMode="tel" /></FL>
      </div>
      <SC saveLabel={create.isPending ? "Saving…" : "Add Block"} onSave={create.isPending ? () => {} : save} onClose={onClose} />
    </Modal>
  );
}

const ROOM_TYPES: { v: string; l: string; beds: number }[] = [
  { v: "single", l: "Single", beds: 1 }, { v: "double", l: "Double", beds: 2 }, { v: "triple", l: "Triple", beds: 3 },
  { v: "quad", l: "Quad", beds: 4 }, { v: "dormitory", l: "Dormitory", beds: 8 },
];

export function BlockRoomsModal({ block, toast, onClose }: { block: any; toast: ToastFn; onClose: () => void }) {
  const { data, isLoading } = useHostelRooms({ blockId: block._id });
  const create = useCreateHostelRoom();
  const rooms: any[] = Array.isArray(data) ? data : [];
  const [f, setF] = useState({ roomNumber: "", floor: "", type: "double", capacity: "2", monthlyFee: "" });
  const set = (k: keyof typeof f, v: string) => setF((p) => ({ ...p, [k]: v }));
  const pickType = (v: string) => setF((p) => ({ ...p, type: v, capacity: String(ROOM_TYPES.find((t) => t.v === v)?.beds ?? p.capacity) }));

  const add = () => {
    if (!f.roomNumber.trim()) { toast("Enter a room number", "error"); return; }
    if (rooms.some((r) => String(r.roomNumber).toLowerCase() === f.roomNumber.trim().toLowerCase())) { toast(`Room ${f.roomNumber} already exists in this block`, "error"); return; }
    const capacity = Number(f.capacity);
    if (!capacity || capacity < 1) { toast("Beds must be at least 1", "error"); return; }
    const fee = Number(f.monthlyFee);
    if (f.monthlyFee === "" || isNaN(fee) || fee < 0) { toast("Enter the monthly fee (0 if free)", "error"); return; }
    create.mutate({
      roomNumber: f.roomNumber.trim(), blockId: block._id, blockName: block.name,
      floor: f.floor === "" ? undefined : Number(f.floor), type: f.type, capacity, monthlyFee: fee,
      campusId: block.campusId || undefined,
    }, {
      onSuccess: () => { toast(`Room ${f.roomNumber.trim()} added`); setF((p) => ({ ...p, roomNumber: "" })); },
      onError: (e) => toast(errMsg(e, "Could not add the room"), "error"),
    });
  };

  return (
    <Modal title={`${block.name}: Rooms`} onClose={onClose} wide>
      <div className="bg-slate-50 border border-slate-100 rounded-lg p-3 mb-4">
        <p className="text-xs font-semibold text-slate-600 mb-2">Add a room</p>
        <div className="grid grid-cols-3 gap-3">
          <FL label="Room No." required><input value={f.roomNumber} onChange={(e) => set("roomNumber", e.target.value)} className={IC} placeholder="e.g. 101" /></FL>
          <FL label="Type">
            <select value={f.type} onChange={(e) => pickType(e.target.value)} className={IC}>
              {ROOM_TYPES.map((t) => <option key={t.v} value={t.v}>{t.l}</option>)}
            </select>
          </FL>
          <FL label="Beds" required><input type="number" min="1" value={f.capacity} onChange={(e) => set("capacity", e.target.value)} className={IC} /></FL>
          <FL label="Floor"><input type="number" min="0" value={f.floor} onChange={(e) => set("floor", e.target.value)} className={IC} placeholder="0 = ground" /></FL>
          <FL label="Monthly Fee per Bed (PKR)" required><input type="number" min="0" value={f.monthlyFee} onChange={(e) => set("monthlyFee", e.target.value)} className={IC} placeholder="e.g. 8000" /></FL>
          <div className="flex items-end">
            <button onClick={create.isPending ? undefined : add} className="w-full py-2 text-sm bg-[#0C447C] text-white rounded-lg hover:bg-[#0b3d6e] font-medium">
              {create.isPending ? "Adding…" : "Add Room"}
            </button>
          </div>
        </div>
      </div>
      {isLoading ? <p className="py-6 text-center text-sm text-slate-400">Loading…</p> : rooms.length === 0 ? (
        <div className="py-8 text-center"><BedDouble className="mx-auto text-slate-300 mb-2" size={28} /><p className="text-sm text-slate-400">No rooms in this block yet.</p></div>
      ) : (
        <div className="overflow-x-auto"><table className="w-full">
          <THead cols={["Room", "Type", "Floor", "Beds Used", "Fee / Bed", "Status"]} />
          <tbody>
            {rooms.map((r) => (
              <tr key={r._id} className="border-t border-slate-50">
                <td className="px-4 py-2.5 text-xs font-semibold text-slate-800">{r.roomNumber}</td>
                <td className="px-4 py-2.5 text-xs text-slate-600 capitalize">{r.type}</td>
                <td className="px-4 py-2.5 text-xs text-slate-600">{r.floor ?? "—"}</td>
                <td className="px-4 py-2.5 text-xs text-slate-700">{r.occupancy ?? 0} / {r.capacity}</td>
                <td className="px-4 py-2.5 text-xs text-slate-700 whitespace-nowrap">{pkr(r.monthlyFee)}</td>
                <td className="px-4 py-2.5"><Badge v={r.status === "available" ? "green" : r.status === "full" ? "amber" : "gray"}>{r.status === "available" ? "Available" : r.status === "full" ? "Full" : r.status}</Badge></td>
              </tr>
            ))}
          </tbody>
        </table></div>
      )}
    </Modal>
  );
}
