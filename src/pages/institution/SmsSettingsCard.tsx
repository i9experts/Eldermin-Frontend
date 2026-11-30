import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { MessageSquare, CheckCircle2, AlertCircle, Send } from "lucide-react";
import { Card, Btn } from "./shared";
import smsService, { type SmsSettings } from "../../services/sms.service";

const CONTEXT_LABELS: Record<string, string> = { test: "Test", fee_reminder: "Fee reminder" };
const contextLabel = (c?: string) => {
  if (!c) return "—";
  if (CONTEXT_LABELS[c]) return CONTEXT_LABELS[c];
  if (c.startsWith("absent:")) return "Absence alert";
  if (c.startsWith("late:")) return "Late alert";
  return c;
};

function Toggle({ checked, onChange, disabled, label, hint }: { checked: boolean; onChange: (v: boolean) => void; disabled?: boolean; label: string; hint: string }) {
  return (
    <label className={`flex items-start justify-between gap-4 py-3 ${disabled ? "opacity-50" : "cursor-pointer"}`}>
      <span>
        <span className="block text-sm font-medium text-slate-700">{label}</span>
        <span className="block text-xs text-slate-500">{hint}</span>
      </span>
      <input type="checkbox" className="sr-only peer" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span className="relative shrink-0 w-10 h-6 rounded-full bg-slate-200 peer-checked:bg-[#0C447C] transition-colors after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:w-5 after:h-5 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:after:translate-x-4" />
    </label>
  );
}

/**
 * School-admin SMS panel: connection status, test message, automatic
 * attendance alerts, and the delivery log. Hidden for roles that can't
 * manage it (the API answers 403).
 */
export default function SmsSettingsCard() {
  const qc = useQueryClient();
  const [testTo, setTestTo] = useState("");

  const status = useQuery({ queryKey: ["sms", "status"], queryFn: smsService.getStatus, retry: false });
  const settings = useQuery({ queryKey: ["sms", "settings"], queryFn: smsService.getSettings, retry: false, enabled: status.isSuccess });
  const logs = useQuery({ queryKey: ["sms", "logs"], queryFn: () => smsService.getLogs(20), retry: false, enabled: status.isSuccess });

  const save = useMutation({
    mutationFn: (patch: Partial<SmsSettings>) => smsService.updateSettings(patch),
    onSuccess: (data) => { qc.setQueryData(["sms", "settings"], data); toast.success("SMS alerts updated"); },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Could not save SMS settings"),
  });

  const test = useMutation({
    mutationFn: () => smsService.sendTest(testTo.trim()),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ["sms", "logs"] });
      if (r.sent) toast.success("Test SMS sent — check the phone");
      else toast.error(r.reason || "Test SMS was not sent", { duration: 8000 });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Could not send the test SMS"),
  });

  if ((status.error as any)?.response?.status === 403) return null;
  if (status.isLoading) return <Card className="p-6"><p className="text-sm text-slate-400">Loading SMS settings…</p></Card>;

  const s = status.data;
  const cfg = settings.data;

  return (
    <Card className="p-6">
      <div className="flex items-start justify-between gap-4 mb-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-800 flex items-center gap-2"><MessageSquare size={16} /> SMS</h3>
          <p className="text-xs text-slate-500 mt-1">Text messages to parents: fee reminders and automatic attendance alerts.</p>
        </div>
        {s?.configured ? (
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-2.5 py-1 shrink-0">
            <CheckCircle2 size={13} /> Connected{s.provider ? ` · ${s.provider === "twilio" ? "Twilio" : "SMS gateway"}` : ""}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-full px-2.5 py-1 shrink-0">
            <AlertCircle size={13} /> Not connected
          </span>
        )}
      </div>

      {!s?.configured && (
        <p className="text-xs text-amber-800 bg-amber-50 border border-amber-100 rounded-lg p-3 mb-4">
          No SMS will be sent until an SMS provider is set up on the server. {s?.reason} Ask your Eldermin administrator to add the provider details.
        </p>
      )}
      {s?.configured && s.sender && <p className="text-xs text-slate-500 mb-4">Messages are sent as <span className="font-medium text-slate-700">{s.sender}</span>.</p>}

      <div className="border-t border-slate-100 pt-4">
        <p className="text-xs font-semibold text-slate-600 uppercase tracking-wide mb-2">Send a test message</p>
        <div className="flex gap-2">
          <input
            value={testTo}
            onChange={(e) => setTestTo(e.target.value)}
            placeholder="e.g. 0300 1234567"
            inputMode="tel"
            className="flex-1 border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0C447C]/30"
          />
          <Btn onClick={() => test.mutate()} disabled={!testTo.trim() || test.isPending}>
            <span className="inline-flex items-center gap-1.5"><Send size={14} /> {test.isPending ? "Sending…" : "Send test"}</span>
          </Btn>
        </div>
      </div>

      <div className="border-t border-slate-100 mt-4 pt-2 divide-y divide-slate-50">
        <Toggle
          label="Absence alerts"
          hint="Text the guardian when their child is marked absent (at most once per day)."
          checked={!!cfg?.absenceAlerts}
          disabled={!cfg || save.isPending}
          onChange={(v) => save.mutate({ absenceAlerts: v })}
        />
        <Toggle
          label="Late alerts"
          hint="Text the guardian when their child is marked late."
          checked={!!cfg?.lateAlerts}
          disabled={!cfg || save.isPending}
          onChange={(v) => save.mutate({ lateAlerts: v })}
        />
        {!s?.configured && (cfg?.absenceAlerts || cfg?.lateAlerts) && (
          <p className="text-xs text-slate-500 py-2">These alerts will start once SMS is connected.</p>
        )}
      </div>

      <div className="border-t border-slate-100 mt-2 pt-4">
        <p className="text-xs font-semibold text-slate-600 uppercase tracking-wide mb-2">Recent messages</p>
        {!logs.data?.length ? (
          <p className="text-xs text-slate-400 py-3">No SMS sent yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-slate-400 text-left">
                  <th className="py-1.5 pr-3 font-medium">When</th>
                  <th className="py-1.5 pr-3 font-medium">To</th>
                  <th className="py-1.5 pr-3 font-medium">Type</th>
                  <th className="py-1.5 pr-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {logs.data.map((l) => (
                  <tr key={l._id} className="border-t border-slate-50 align-top">
                    <td className="py-2 pr-3 text-slate-500 whitespace-nowrap">{new Date(l.createdAt).toLocaleString()}</td>
                    <td className="py-2 pr-3 text-slate-700 whitespace-nowrap">{l.to}</td>
                    <td className="py-2 pr-3 text-slate-600 whitespace-nowrap" title={l.message}>{contextLabel(l.context)}</td>
                    <td className="py-2 pr-3">
                      {l.status === "sent"
                        ? <span className="text-emerald-700 font-medium">Sent</span>
                        : <span className="text-red-600 font-medium" title={l.error}>Failed{l.error ? `: ${l.error.slice(0, 80)}` : ""}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Card>
  );
}
