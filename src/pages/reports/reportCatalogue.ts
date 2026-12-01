// Every ready-made report in the app, for the Report Center. Each entry
// links to the page (and tab) where the report lives; an entry is only
// shown when that page is in the user's own sidebar, so this list never
// offers a report someone can't open. Reports that are still placeholders
// in the app are deliberately left out.

export interface CatalogueEntry {
  module: string;
  name: string;
  description: string;
  /** Path, optionally with ?tab= - the page opens on that tab. */
  href: string;
  /** Where to click once there, when the report sits inside the tab. */
  hint?: string;
  formats?: string;
}

const F = (name: string, description: string, href = '/finance?tab=reports', hint = 'Reports → Available Reports', formats?: string): CatalogueEntry =>
  ({ module: 'Finance', name, description, href, hint, formats });
const HR = (name: string, description: string, tab = 'staffReports', formats = 'Excel / PDF'): CatalogueEntry =>
  ({ module: 'HR & Staff', name, description, href: `/hr?tab=${tab}`, hint: tab === 'staffReports' ? 'Staff & Attendance Reports' : 'HR Reports', formats });

export const REPORT_CATALOGUE: CatalogueEntry[] = [
  F('Fee Collection Report', 'Collections by class, month, fee category, wing, family or slip.', undefined, undefined, 'CSV'),
  F('Outstanding Dues Report', 'Unpaid fees by class, family or wing, including held and deleted challans.', undefined, undefined, 'CSV'),
  F('Fee & Challan Report', 'Challans issued, paid and pending for a period.'),
  F('Fee Revenue Report', 'Month-wise fee revenue, landscape PDF.', undefined, undefined, 'PDF'),
  F('Discount Summary Report', 'Discounts by program, class and student.'),
  F('Income & Expense Statement', 'Income against expenses for a period.', undefined, undefined, 'CSV'),
  F('Balance Sheet', 'Assets, liabilities and equity at a date.'),
  F('Gross Profit Report', 'Fee revenue less salaries.'),
  F('Revenue & Expense Trends', 'Month-by-month revenue and expense chart.'),
  F('Campus-wise Financial Report', 'Revenue and expense split by campus.'),
  F('Tax Details', 'Sales and withholding tax charged.'),
  F('Address & Contacts', 'Family billing contacts.'),
  F('Trial Balance', 'Debit and credit totals per account.', '/finance?tab=ledger', 'Ledger → Trial Balance'),
  F('General Ledger', 'Every posting per account.', '/finance?tab=ledger', 'Ledger → General Ledger'),
  F('Student / Supplier Ledger', 'Running balance for one student, family or vendor.', '/finance?tab=ledger', 'Ledger → Partner Ledger'),
  F('Journal Entries', 'All journal entries with filters.', '/finance?tab=ledger', 'Ledger → Journal Entries'),
  F('Receivables Aging', 'What families owe, by age bucket and by student/family.', '/finance?tab=ledger', 'Ledger → AR Aging'),
  F('Payables Aging', 'What the school owes vendors, by age.', '/finance?tab=ledger', 'Ledger → AP Aging'),
  F('Tax Summary', 'Tax collected and paid by period.', '/finance?tab=ledger', 'Ledger → Tax Summary'),
  F('Fee Defaulters', 'Students with overdue fees, reminders and commitments.', '/finance?tab=defaulters', 'Defaulters'),
  F('Budget vs Actual', 'Budget allocated against spending.', '/finance?tab=budgeting', 'Budgeting'),
  F('Bank Reconciliation', 'Unmatched bank statement and ledger lines.', '/finance?tab=reconciliation', 'Reconciliation'),

  HR('Staff List', 'All staff with designation, department and contact.'),
  HR('Staff List with Salary', 'Staff with salary details.'),
  HR('Staff Allocation', 'Who teaches which class and subject.'),
  HR('New Staff', 'Staff who joined in a period.'),
  HR('Staff Who Left', 'Leavers in a period, with reasons.'),
  HR('Increment List', 'Salary increments.'),
  HR('Deposit List', 'Staff deposits and advances.'),
  HR('Staff Attendance Report', 'Attendance per staff member for a period.'),
  HR('Muster Roll', 'Monthly day-by-day staff attendance register.'),
  HR('Organisation Hierarchy & Reporting Chain', 'Org chart and reporting lines.'),
  HR('Headcount by Department', 'Staff numbers per department.', 'reports', 'CSV'),
  HR('Turnover & Exit Reasons', 'Leavers and why.', 'reports', 'CSV'),
  HR('Leave Utilisation', 'Leave taken against entitlement.', 'reports', 'CSV'),
  HR('Performance Rating Distribution', 'Spread of appraisal ratings.', 'reports', 'CSV'),

  { module: 'Students', name: 'Student List', description: 'Printable class lists with chosen columns.', href: '/students?view=students', hint: 'Reports menu → Print Student List', formats: 'PDF' },
  { module: 'Students', name: 'GR Register', description: 'General Register of admissions.', href: '/students?view=students', hint: 'Reports menu → GR Register', formats: 'PDF' },
  { module: 'Students', name: 'Student Attendance Report', description: 'Attendance rate, trends and at-risk students.', href: '/students?view=attendance', formats: 'CSV / PDF' },
  { module: 'Students', name: 'Parent Engagement', description: 'Family engagement scores.', href: '/students?view=engagement' },
  { module: 'Students', name: 'School Age Report', description: 'Years each student has been enrolled.', href: '/students', hint: 'Dashboard → School Age', formats: 'PDF' },

  { module: 'Assessments', name: 'Report Cards & Results', description: 'Exam and term report cards, print or download all.', href: '/assessments?tab=results', formats: 'PDF' },
  { module: 'Assessments', name: 'Mark Sheet', description: 'Marks per class and subject.', href: '/assessments?tab=marks', formats: 'CSV' },
  { module: 'Assessments', name: 'Performance Analytics', description: 'Class and subject performance trends.', href: '/assessments?tab=analytics', formats: 'CSV' },

  { module: 'Teaching', name: 'Teaching Analytics', description: 'Syllabus coverage, lesson plans, workload, behaviour notes.', href: '/teaching?tab=analytics' },
  { module: 'Teaching', name: 'Class Diary', description: 'Daily class diary.', href: '/teaching?tab=class-diary', formats: 'PDF' },
  { module: 'Timetable', name: 'Timetable Reports', description: 'Teacher schedules, room usage, workload, clashes, substitutes.', href: '/timetable', hint: 'Reports section', formats: 'PDF' },
  { module: 'Library', name: 'Library Registers & Reports', description: 'Accession and issue registers, defaulters, most borrowed, circulation by category.', href: '/library', hint: 'Reports tab', formats: 'Excel / print' },

  { module: 'Admissions', name: 'Admission Analytics', description: 'Pipeline trend, demand by class, lead sources, conversion.', href: '/admissions?tab=reports' },
  { module: 'Behaviour', name: 'Behaviour & Tarbiyah Reports', description: 'Top categories, Tarbiyah scores, merit honours, students of concern.', href: '/behaviour?tab=reports' },
  { module: 'Procurement', name: 'Procurement Reports', description: 'Spend, vendor performance, requisitions, GRN, asset register, inventory valuation.', href: '/procurement?tab=reports', formats: 'PDF / Excel' },
  { module: 'Analytics', name: 'Academic Intelligence', description: 'School-wide academic performance.', href: '/analytics?tab=academic' },
  { module: 'Analytics', name: 'Financial Intelligence', description: 'Fee and finance trends.', href: '/analytics?tab=financial' },
  { module: 'Analytics', name: 'Student Intelligence', description: 'Enrolment and student trends.', href: '/analytics?tab=students' },
  { module: 'Institution', name: 'Parent App Activation', description: 'Which families have activated the parent app.', href: '/institution?tab=dashboard', formats: 'PDF' },
  { module: 'Institution', name: 'Audit Log', description: 'Who changed what across the system.', href: '/institution?tab=audit', formats: 'CSV' },
];
