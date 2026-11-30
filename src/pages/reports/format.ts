import type { ReportResult } from "../../services/reports.service";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Display text for one cell. */
export function formatCell(v: any, type: string): string {
  if (v === null || v === undefined || v === "") return "";
  if (type === "date") {
    const d = new Date(v);
    return isNaN(d.getTime()) ? String(v) : `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
  }
  if (type === "money") return Number(v).toLocaleString(undefined, { maximumFractionDigits: 2 });
  if (type === "number") return Number(v).toLocaleString(undefined, { maximumFractionDigits: 2 });
  if (type === "boolean") return v ? "Yes" : "No";
  if (type === "enum") return String(v).replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());
  return String(v);
}

export const isNumeric = (type: string) => type === "money" || type === "number";

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));

/** Opens a clean, printable page of the report (print or "Save as PDF" from the browser dialog). */
export function printReport(title: string, subtitle: string, res: ReportResult) {
  const w = window.open("", "_blank");
  if (!w) return false;
  const head = res.columns.map((c) => `<th class="${isNumeric(c.type) ? "n" : ""}">${esc(c.label)}</th>`).join("");
  const body = res.rows.map((r) => `<tr>${res.columns.map((c) => `<td class="${isNumeric(c.type) ? "n" : ""}">${esc(formatCell(r[c.key], c.type))}</td>`).join("")}</tr>`).join("");
  const totals = res.totals
    ? `<tr class="t">${res.columns.map((c, i) => `<td class="${isNumeric(c.type) ? "n" : ""}">${i === 0 ? "Total" : res.totals![c.key] !== undefined ? esc(formatCell(res.totals![c.key], c.type)) : ""}</td>`).join("")}</tr>`
    : "";
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>
    body{font-family:Arial,Helvetica,sans-serif;color:#0f172a;margin:24px;font-size:11px}
    h1{font-size:16px;margin:0 0 2px} p{margin:0 0 12px;color:#64748b}
    table{border-collapse:collapse;width:100%} th,td{border:1px solid #cbd5e1;padding:4px 6px;text-align:left;vertical-align:top}
    th{background:#f1f5f9} .n{text-align:right} tr.t td{font-weight:bold;background:#f8fafc}
    @page{margin:12mm} @media print{body{margin:0}}
  </style></head><body><h1>${esc(title)}</h1><p>${esc(subtitle)}</p><table><thead><tr>${head}</tr></thead><tbody>${body}${totals}</tbody></table>
  <script>window.onload=function(){window.print()}</script></body></html>`);
  w.document.close();
  return true;
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
