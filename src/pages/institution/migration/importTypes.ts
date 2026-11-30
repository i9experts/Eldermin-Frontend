import * as XLSX from "xlsx";
import type { ImportType } from "../../../services/migration.service";

export interface FieldDef {
  key: string;
  label: string;
  required?: boolean;
  hint?: string;
  /** Header spellings (lower-case, punctuation-insensitive) that auto-map to this field. */
  synonyms: string[];
}

export interface ImportTypeDef {
  id: ImportType;
  title: string;
  blurb: string;
  /** What happens to the books / other modules - shown before import. */
  note: string;
  fields: FieldDef[];
  example: Record<string, string>;
}

const STUDENT_FIELDS: FieldDef[] = [
  { key: "student", label: "GR / Admission No.", required: true, hint: "GR No., admission number, or Eldermin student ID", synonyms: ["gr", "grno", "grnumber", "admissionno", "admissionnumber", "admno", "regno", "registrationno", "studentid", "enrollmentno", "grnumber"] },
  { key: "studentName", label: "Student Name", hint: "Optional - used to double-check the match", synonyms: ["name", "studentname", "student", "fullname", "nameofstudent"] },
];

export const IMPORT_TYPES: ImportTypeDef[] = [
  {
    id: "opening_dues",
    title: "Opening fee dues",
    blurb: "What each student still owed in your old system on your switch-over date.",
    note: "Each balance becomes a \"brought forward\" entry and appears as arrears on the student's next challan. The total is posted to Accounts Receivable against Owner's Equity, so don't also enter it as an account opening balance.",
    fields: [
      ...STUDENT_FIELDS,
      { key: "amount", label: "Amount Due", required: true, synonyms: ["amount", "balance", "due", "dues", "amountdue", "outstanding", "arrears", "balancedue", "pending", "totaldue"] },
      { key: "description", label: "Description", synonyms: ["description", "remarks", "note", "notes", "details"] },
    ],
    example: { "GR No": "GR-0012", "Student Name": "Ayesha Khan", "Balance": "12,500", "Remarks": "Oct + Nov tuition" },
  },
  {
    id: "fee_history",
    title: "Past fee collections",
    blurb: "Month-by-month fee history: what was billed and what was paid.",
    note: "Creates a past challan per row, with a receipt when money was paid. Unpaid balances carry onto the next challan as arrears. History is kept as records only: it is not posted to the ledger. Months that already have a challan are skipped.",
    fields: [
      ...STUDENT_FIELDS,
      { key: "month", label: "Fee Month", required: true, hint: "e.g. 2026-03, 03/2026, Mar 2026", synonyms: ["month", "feemonth", "billingmonth", "period", "monthyear", "formonth"] },
      { key: "billed", label: "Amount Billed", hint: "Blank = same as paid", synonyms: ["billed", "amount", "fee", "totalfee", "feeamount", "amountbilled", "payable", "total", "challanamount"] },
      { key: "paid", label: "Amount Paid", synonyms: ["paid", "amountpaid", "received", "collected", "paidamount", "amountreceived", "payment"] },
      { key: "paymentDate", label: "Payment Date", synonyms: ["paymentdate", "paidon", "datepaid", "receiptdate", "date", "collectiondate", "depositdate"] },
      { key: "method", label: "Payment Method", hint: "Cash, bank, cheque, JazzCash…", synonyms: ["method", "paymentmethod", "mode", "paymentmode", "paidby", "via"] },
      { key: "receiptNo", label: "Old Receipt No.", synonyms: ["receipt", "receiptno", "receiptnumber", "voucherno", "challanno", "invoiceno", "reference", "refno"] },
      { key: "description", label: "Description", synonyms: ["description", "feehead", "particulars", "remarks", "details"] },
    ],
    example: { "GR No": "GR-0012", "Month": "Aug 2026", "Fee": "5,000", "Paid": "5,000", "Paid On": "08/08/2026", "Mode": "JazzCash", "Receipt No": "R-1043" },
  },
  {
    id: "staff",
    title: "Staff",
    blurb: "Teachers and staff records for HR.",
    note: "Creates staff in HR. No logins are created. Use HR → Create Logins when you're ready. Anyone whose email or employee ID already exists is skipped.",
    fields: [
      { key: "fullName", label: "Full Name", hint: "Or map First and Last Name below", synonyms: ["name", "fullname", "staffname", "employeename", "teachername"] },
      { key: "firstName", label: "First Name", synonyms: ["firstname", "first", "givenname"] },
      { key: "lastName", label: "Last Name", synonyms: ["lastname", "last", "surname", "familyname"] },
      { key: "employeeId", label: "Employee ID", hint: "Blank = next EMP-### number", synonyms: ["employeeid", "empid", "empno", "employeeno", "staffid", "staffno", "code", "employeecode"] },
      { key: "email", label: "Email", synonyms: ["email", "emailaddress", "mail"] },
      { key: "phone", label: "Phone", synonyms: ["phone", "mobile", "cell", "contact", "contactno", "phoneno", "mobileno", "whatsapp"] },
      { key: "gender", label: "Gender", synonyms: ["gender", "sex"] },
      { key: "designation", label: "Designation", synonyms: ["designation", "title", "jobtitle", "position", "post"] },
      { key: "department", label: "Department", synonyms: ["department", "dept", "section", "subject"] },
      { key: "campus", label: "Campus", synonyms: ["campus", "branch", "school", "location"] },
      { key: "dateOfJoining", label: "Joining Date", synonyms: ["dateofjoining", "joiningdate", "joined", "doj", "startdate", "appointmentdate"] },
      { key: "dateOfBirth", label: "Date of Birth", synonyms: ["dateofbirth", "dob", "birthdate", "birthday"] },
      { key: "employmentType", label: "Employment Type", synonyms: ["employmenttype", "type", "jobtype", "status", "contracttype"] },
      { key: "salary", label: "Monthly Salary", synonyms: ["salary", "basicsalary", "grosssalary", "pay", "monthlysalary", "basic"] },
      { key: "cnic", label: "CNIC", synonyms: ["cnic", "nic", "nationalid", "idcard", "cnicno"] },
      { key: "fatherName", label: "Father's Name", synonyms: ["fathername", "fathersname", "father", "husbandname", "fatherhusbandname"] },
    ],
    example: { "Name": "Muhammad Ali Raza", "Email": "ali.raza@school.pk", "Mobile": "0300 1234567", "Designation": "Teacher", "Department": "Science", "Campus": "Main Campus", "Joining Date": "01/08/2020", "Salary": "45,000" },
  },
  {
    id: "guardians",
    title: "Guardians",
    blurb: "Fathers, mothers and other guardians for students already in Eldermin.",
    note: "Adds guardians to existing students. A guardian already on a student (same phone, or same name and relation) is skipped. Parents sign in to the parent app with the phone number given here.",
    fields: [
      ...STUDENT_FIELDS,
      { key: "guardianName", label: "Guardian Name", required: true, synonyms: ["guardianname", "parentname", "fathername", "mothername", "guardian", "parent"] },
      { key: "relation", label: "Relation", hint: "Father, Mother, Guardian", synonyms: ["relation", "relationship", "relationtostudent", "type"] },
      { key: "phone", label: "Phone", synonyms: ["phone", "mobile", "cell", "contact", "contactno", "guardianphone", "parentphone", "fatherphone", "mobileno", "whatsapp"] },
      { key: "email", label: "Email", synonyms: ["email", "guardianemail", "parentemail"] },
      { key: "cnic", label: "CNIC", synonyms: ["cnic", "nic", "guardiancnic", "fathercnic"] },
      { key: "occupation", label: "Occupation", synonyms: ["occupation", "profession", "job", "work"] },
      { key: "isPrimary", label: "Primary Contact?", hint: "Yes / No", synonyms: ["primary", "isprimary", "primarycontact", "main"] },
    ],
    example: { "GR No": "GR-0012", "Father Name": "Imran Khan", "Relation": "Father", "Mobile": "0300 7654321", "CNIC": "42101-1234567-1" },
  },
  {
    id: "marks",
    title: "Exam marks",
    blurb: "Marks for an exam already set up in Assessments, one row per student.",
    note: "Write \"A\" or \"Abs\" for absent and \"Ex\" for exempt. Marks already entered are never overwritten. If report cards were generated for this exam, regenerate them afterwards.",
    fields: [...STUDENT_FIELDS],
    example: { "GR No": "GR-0012", "Name": "Ayesha Khan", "English": "45", "Maths": "88", "Urdu": "Abs" },
  },
];

export const typeDef = (id: ImportType) => IMPORT_TYPES.find((t) => t.id === id)!;

export const normHeader = (h: string) => h.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Picks a column for each field from header synonyms; each column is used at most once. */
export function autoMap(headers: string[], fields: FieldDef[]): Record<string, string> {
  const map: Record<string, string> = {};
  const used = new Set<string>();
  const normed = headers.map((h) => ({ h, n: normHeader(h) }));
  // Exact synonym matches first, in field order, so "Father Name" goes to
  // guardianName before a looser field can claim it.
  for (const pass of ["exact", "contains"] as const) {
    for (const f of fields) {
      if (map[f.key]) continue;
      // Rank candidates by how early their synonym appears in the list
      // (the list is ordered most-specific first), not by column order.
      const rank = (n: string): number => {
        if (pass === "exact") {
          if (n === normHeader(f.label)) return -1;
          const i = f.synonyms.indexOf(n);
          return i < 0 ? Infinity : i;
        }
        const i = f.synonyms.findIndex((syn) => syn.length > 3 && n.includes(syn));
        return i < 0 ? Infinity : i;
      };
      const hit = normed
        .filter(({ h, n }) => !used.has(h) && n && rank(n) !== Infinity)
        .sort((a, b) => rank(a.n) - rank(b.n))[0];
      if (hit) { map[f.key] = hit.h; used.add(hit.h); }
    }
  }
  return map;
}

export interface ParsedFile { headers: string[]; rows: Record<string, string>[]; sheetName?: string }

/** Reads the first sheet of an .xlsx/.xls/.csv file into header → text rows (cells as displayed). */
export async function readSpreadsheet(file: File): Promise<ParsedFile> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: "array", cellDates: false });
  const sheetName = wb.SheetNames[0];
  if (!sheetName) throw new Error("The file has no sheets");
  const grid = XLSX.utils.sheet_to_json<string[]>(wb.Sheets[sheetName], { header: 1, raw: false, defval: "", blankrows: false });
  // The header row is the first row with at least two filled cells - old
  // exports often put a school name or report title above it.
  const headerIdx = grid.findIndex((r) => r.filter((c) => String(c).trim()).length >= 2);
  if (headerIdx < 0) throw new Error("Couldn't find a header row in this file");
  const seen = new Map<string, number>();
  const headers = grid[headerIdx].map((h, i) => {
    let name = String(h).trim() || `Column ${i + 1}`;
    const n = seen.get(name) ?? 0;
    seen.set(name, n + 1);
    if (n) name = `${name} (${n + 1})`;
    return name;
  });
  const rows = grid.slice(headerIdx + 1)
    .filter((r) => r.some((c) => String(c).trim()))
    .map((r) => Object.fromEntries(headers.map((h, i) => [h, String(r[i] ?? "").trim()])));
  if (!rows.length) throw new Error("The file has a header row but no data rows");
  return { headers, rows, sheetName };
}

/** Downloads a small example sheet so a school can see the expected shape. */
export function downloadExample(def: ImportTypeDef, subjects: string[] = []) {
  const example = def.id === "marks" && subjects.length
    ? { "GR No": "GR-0012", "Name": "Ayesha Khan", ...Object.fromEntries(subjects.map((s, i) => [s, i === subjects.length - 1 ? "Abs" : String(40 + i * 7)])) }
    : def.example;
  const ws = XLSX.utils.json_to_sheet([example]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Data");
  XLSX.writeFile(wb, `eldermin-${def.id.replace(/_/g, "-")}-example.xlsx`);
}
