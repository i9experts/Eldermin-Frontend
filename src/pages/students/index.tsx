import { useState, useEffect, useCallback, useMemo, useRef, Fragment } from 'react'
import { useNavigate, Link, useSearchParams } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import {
  LayoutDashboard, Users, UserCheck, CalendarCheck2,
  Plus, Download, Search, X, ChevronLeft, ChevronRight,
  TrendingUp, TrendingDown, GraduationCap, UserMinus,
  UserPlus, Activity, ExternalLink, Check, ChevronDown, ChevronUp,
  AlertTriangle, Edit2, Trash2, Settings, ArrowUp, ArrowDown,
  Upload, FileSpreadsheet, AlertCircle, CheckCircle2, Loader2, Printer, Building2, Home,
  Sparkles, Copy, IdCard, Shirt, ShieldOff, CalendarOff,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import IdCardModal from '../id-cards/IdCardModal'
import studentsService from '../../services/students.service'
import pdfApi from '../../services/pdf.api'
import organizationService from '../../services/organization.service'
import { CampusDropdown, GradeLevelDropdown, SectionDropdown } from '../teaching/tabs/shared'
import familiesService from '../../services/families.service'
import { StudentSelect } from '../../components/ui/StudentSelect'
import { useStudentDashboard, useStudents, useAttendanceReportSummary } from '../../hooks/useStudents'
import * as studentsApi from '../../services/students.api'
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts'
import { CanDo } from '../../components/auth/CanDo'
import { useAuth } from '../../contexts/AuthContext'
import { ModuleHeader } from '../../components/layout/ModuleHeader'
import { TabBar } from '../../components/layout/TabBar'
import ModuleTourButton from '../../components/tour/ModuleTourButton'
import { buildModuleTourSteps } from '../../components/tour/moduleTourSteps'
import ParentEngagementTab from './ParentEngagementTab'
import HygieneTab from './HygieneTab'
import RestrictedParentsTab from './RestrictedParentsTab'
import LeaveRequestsTab from './LeaveRequestsTab'
import { vh } from '@/lib/viewport';

// ─── TYPES ────────────────────────────────────────────────────────────────────
type TabId = 'dashboard' | 'students' | 'guardians' | 'families' | 'attendance' | 'engagement' | 'hygiene' | 'leaveRequests' | 'parentAccess'

interface AllergyItem    { type: string; name: string; severity: string; treatment: string }
interface ConditionItem  { name: string; severity: string; emergencyProtocol: string }
interface MedicationItem { name: string; dosage: string; frequency: string; keptAt: string }
interface EnrollmentFieldItem {
  _id: string; label: string; fieldKey: string; fieldType: string
  options: string[]; isRequired: boolean; section: string; sortOrder: number
  placeholder?: string; helpText?: string; isSystemField: boolean
}
interface GData {
  title: string; firstName: string; lastName: string; relationship: string
  phone: string; altPhone: string; whatsApp: string
  email: string; occupation: string; employer: string
  nationalId: string; annualIncome: string
  isPrimary: boolean; isFinancial: boolean; isEmergency: boolean; canPickup: boolean
  street: string; city: string; country: string
}
interface WizardData {
  // Step 1 – Identity
  firstName: string; middleName: string; lastName: string
  arabicName: string; preferredName: string
  dateOfBirth: string; dateOfBirthInWords: string; placeOfBirth: string; gender: string
  nationality: string; secondNationality: string; religion: string
  bloodGroup: string; motherTongue: string
  passportNo: string; nationalId: string; birthCertNo: string
  grNo: string
  // Step 2 – Contact
  studentPhone: string; studentEmail: string
  sameAddress: boolean
  curStreet: string; curTown: string; curCity: string; curState: string; curCountry: string; curPostal: string
  perStreet: string; perTown: string; perCity: string; perState: string; perCountry: string; perPostal: string
  // Step 3 – Admission
  admissionDate: string; admissionType: string; reAdmissionDate: string
  gradeLevelName: string; sectionName: string; campusName: string; campusId: string; academicYearName: string; status: string
  currentRollNumber: string
  prevSchoolName: string; prevSchoolCity: string; prevGrade: string; transferCertNo: string; tcDate: string
  // Steps 4 & 5 – Guardians
  g1: GData
  hasSecondGuardian: boolean
  g2: GData
  // Step 6 – Health
  allergies: AllergyItem[]; conditions: ConditionItem[]; medications: MedicationItem[]
  isSEN: boolean; senDetails: string; hasPERestrictions: boolean; peRestrictions: string
  dietaryRestrictions: string; emergencyAction: string
  doctorName: string; doctorPhone: string; doctorClinic: string
  // Emergency Contact - a real person to call, distinct from emergencyAction (medical procedure instructions)
  emergencyContactName: string; emergencyContactRelation: string; emergencyContactPhone: string
  // Tutor Information
  tutorName: string; tutorPhone: string
  // Step 7 – Services
  hasTransport: boolean; transportRoute: string; transportStop: string
  transportMorning: boolean; transportEvening: boolean
  hasHostel: boolean; hostelRoom: string
  hasCafeteria: boolean
  hasSibling: boolean; siblingName: string; siblingAdmissionNo: string; siblingGrade: string
  customFields: Record<string, any>
  // Step 8
  confirmed: boolean
}

const EMPTY_G: GData = {
  title:'', firstName:'', lastName:'', relationship:'',
  phone:'', altPhone:'', whatsApp:'', email:'', occupation:'', employer:'',
  nationalId:'', annualIncome:'',
  isPrimary:false, isFinancial:false, isEmergency:true, canPickup:true,
  street:'', city:'', country:'',
}
const EMPTY: WizardData = {
  firstName:'', middleName:'', lastName:'', arabicName:'', preferredName:'',
  dateOfBirth:'', dateOfBirthInWords:'', placeOfBirth:'', gender:'', nationality:'', secondNationality:'',
  religion:'', bloodGroup:'', motherTongue:'', passportNo:'', nationalId:'', birthCertNo:'', grNo:'',
  studentPhone:'', studentEmail:'',
  sameAddress:true,
  curStreet:'', curTown:'', curCity:'', curState:'', curCountry:'', curPostal:'',
  perStreet:'', perTown:'', perCity:'', perState:'', perCountry:'', perPostal:'',
  admissionDate:'', admissionType:'new', reAdmissionDate:'', gradeLevelName:'', sectionName:'', campusName:'', campusId:'', academicYearName:'',
  status:'enrolled', currentRollNumber:'', prevSchoolName:'', prevSchoolCity:'', prevGrade:'', transferCertNo:'', tcDate:'',
  g1:{ ...EMPTY_G, title:'Mr', relationship:'Father', isPrimary:true, isFinancial:true, isEmergency:true, canPickup:true },
  hasSecondGuardian:false,
  g2:{ ...EMPTY_G, title:'Mrs', relationship:'Mother', isPrimary:false, isFinancial:false, isEmergency:true, canPickup:true },
  allergies:[], conditions:[], medications:[],
  isSEN:false, senDetails:'', hasPERestrictions:false, peRestrictions:'',
  dietaryRestrictions:'', emergencyAction:'',
  doctorName:'', doctorPhone:'', doctorClinic:'',
  emergencyContactName:'', emergencyContactRelation:'', emergencyContactPhone:'',
  tutorName:'', tutorPhone:'',
  hasTransport:false, transportRoute:'', transportStop:'', transportMorning:true, transportEvening:true,
  hasHostel:false, hostelRoom:'', hasCafeteria:false,
  hasSibling:false, siblingName:'', siblingAdmissionNo:'', siblingGrade:'',
  customFields:{}, confirmed:false,
}

const STEP_LABELS = ['Identity','Contact','Admission','Guardian 1','Guardian 2','Health','Services','Review']

// ─── SHARED UI PRIMITIVES ─────────────────────────────────────────────────────
function Card({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`bg-white rounded-xl border border-slate-100 shadow-sm ${className}`}>{children}</div>
}
const AVATAR_COLORS = ['#0C447C', '#8b5cf6', '#10b981', '#f59e0b', '#ef4444', '#06b6d4'];
function studentAvatarColor(id: string) {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = id.charCodeAt(i) + ((hash << 5) - hash);
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}
function StudentAvatar({ student }: { student: any }) {
  const initials = `${student.firstName?.[0] || ''}${student.lastName?.[0] || ''}`.toUpperCase() || '?';
  if (student.photo) {
    return <img src={student.photo} alt="" className="w-9 h-9 rounded-full object-cover shrink-0" />;
  }
  return (
    <div className="w-9 h-9 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0"
      style={{ background: studentAvatarColor(student._id) }}>
      {initials}
    </div>
  );
}

function CardHeader({ title, sub, actions }: { title: string; sub?: string; actions?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
      <div>
        <p className="font-semibold text-slate-800 text-sm">{title}</p>
        {sub && <p className="text-xs text-slate-400 mt-0.5">{sub}</p>}
      </div>
      {actions && <div className="flex items-center gap-2 flex-wrap justify-end">{actions}</div>}
    </div>
  )
}
function Btn({ children, variant = 'secondary', onClick, type = 'button', disabled }: {
  children: React.ReactNode; variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  onClick?: () => void; type?: 'button' | 'submit'; disabled?: boolean;
}) {
  const cls = {
    primary:   'bg-[#0C447C] text-white hover:bg-[#0b3d6e] border-[#0C447C]',
    secondary: 'bg-white text-slate-700 hover:bg-slate-50 border-slate-200',
    danger:    'bg-red-600 text-white hover:bg-red-700 border-red-600',
    ghost:     'bg-transparent text-slate-500 hover:text-slate-700 hover:bg-slate-100 border-transparent',
  }[variant]
  return (
    <button type={type} onClick={onClick} disabled={disabled}
      className={`${cls} px-3 py-1.5 text-xs border rounded-lg font-medium transition-colors flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed`}>
      {children}
    </button>
  )
}
type BV = 'green' | 'amber' | 'red' | 'blue' | 'purple' | 'gray' | 'navy'
const BADGE_CLS: Record<BV, string> = {
  green:'bg-emerald-50 text-emerald-700 border-emerald-200', amber:'bg-amber-50 text-amber-700 border-amber-200',
  red:'bg-red-50 text-red-700 border-red-200', blue:'bg-blue-50 text-blue-700 border-blue-200',
  purple:'bg-purple-50 text-purple-700 border-purple-200', gray:'bg-slate-100 text-slate-600 border-slate-200',
  navy:'bg-[#0C447C] text-white border-[#0C447C]',
}
function Badge({ v, children }: { v: BV; children: React.ReactNode }) {
  return <span className={`inline-flex items-center px-2 py-0.5 rounded-full border text-xs font-medium ${BADGE_CLS[v]}`}>{children}</span>
}
function statusBV(s: string): BV {
  const m: Record<string, BV> = {
    enrolled:'green', admitted:'blue', prospect:'gray', applied:'amber',
    alumni:'purple', withdrawn:'red', expelled:'red', transferred:'amber', academic_gap:'purple',
    present:'green', absent:'red', late:'amber', on_leave:'blue',
    half_day_am:'amber', half_day_pm:'amber', medical:'blue', holiday:'gray',
  }
  return m[s] ?? 'gray'
}
function THead({ cols }: { cols: string[] }) {
  return (
    <thead>
      <tr className="bg-slate-50 border-b border-slate-100">
        {cols.map(c => <th key={c} className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide whitespace-nowrap">{c}</th>)}
      </tr>
    </thead>
  )
}
function Pagination({ total, showing, page = 1, pages = 1, limit = 20, onPageChange, onLimitChange }: {
  total: number; showing: number; page?: number; pages?: number; limit?: number;
  onPageChange?: (p: number) => void; onLimitChange?: (l: number) => void;
}) {
  const from = total === 0 ? 0 : (page - 1) * limit + 1
  const to = Math.min(page * limit, total)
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
          <ChevronLeft size={14} />
        </button>
        <span className="text-xs text-slate-500 px-2">Page {page} of {Math.max(pages, 1)}</span>
        <button onClick={() => onPageChange?.(Math.min(pages, page + 1))} disabled={!onPageChange || page >= pages}
          className="p-1.5 rounded hover:bg-slate-100 disabled:opacity-30 disabled:cursor-not-allowed">
          <ChevronRight size={14} />
        </button>
      </div>
    </div>
  )
}
function Spinner() {
  return (
    <div className="flex items-center justify-center py-12">
      <div className="w-6 h-6 border-2 border-[#0C447C] border-t-transparent rounded-full animate-spin" />
    </div>
  )
}
function KPI({ label, value, sub, color = '#0C447C', icon: Icon }: { label: string; value: string | number; sub?: string; color?: string; icon: LucideIcon }) {
  return (
    <div className="bg-white rounded-xl border border-slate-100 shadow-sm p-4 hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between mb-3">
        <div className="w-9 h-9 rounded-lg flex items-center justify-center" style={{ background: color + '18' }}>
          <Icon size={18} style={{ color }} />
        </div>
      </div>
      <div className="text-2xl font-bold text-slate-800">{value}</div>
      <div className="text-xs text-slate-500 mt-0.5">{label}</div>
      {sub && <div className="text-xs text-slate-400 mt-1">{sub}</div>}
    </div>
  )
}

// ─── DASHBOARD TAB ────────────────────────────────────────────────────────────
function DashboardTab() {
  const { data: stats } = useStudentDashboard()
  const s   = (stats as any)?.students        ?? {}
  const att = (stats as any)?.todayAttendance ?? {}
  const total = s.total ?? 1
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <KPI label="Total Students"  value={s.total        ?? 0} sub="All records"        color="#0C447C" icon={Users}         />
        <KPI label="Active"          value={s.active       ?? 0} sub="Currently enrolled"  color="#059669" icon={GraduationCap} />
        <KPI label="Today Present"   value={att.present    ?? 0} sub="Attendance today"    color="#2563eb" icon={UserCheck}     />
        <KPI label="Today Absent"    value={att.absent     ?? 0} sub="Attendance today"    color="#dc2626" icon={UserMinus}     />
        <KPI label="Scholarship"     value={s.scholarship  ?? 0} sub="On scholarship"      color="#7c3aed" icon={Activity}      />
      </div>
      <div className="grid grid-cols-3 gap-4">
        <Card className="col-span-2">
          <CardHeader title="Grade Distribution" sub="Active students by grade" />
          <div className="p-5 space-y-3">
            {((stats as any)?.gradeDistribution ?? []).slice(0, 6).map((row: any) => (
              <div key={row._id}>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-600 font-medium">{row._id || 'Unassigned'}</span>
                  <span className="font-semibold text-slate-800">{row.count}</span>
                </div>
                <div className="h-2 bg-slate-100 rounded-full">
                  <div className="h-full rounded-full transition-all bg-[#0C447C]"
                    style={{ width: `${Math.min(100, (row.count / total) * 100)}%` }} />
                </div>
              </div>
            ))}
            {((stats as any)?.gradeDistribution ?? []).length === 0 && (
              <p className="text-xs text-slate-400 text-center py-4">No students enrolled yet</p>
            )}
          </div>
        </Card>
        <Card>
          <CardHeader title="Quick Stats" />
          <div className="p-4 space-y-3">
            {[
              { label: 'Total Students',  value: s.total        ?? 0, icon: Users,       color: '#0C447C' },
              { label: 'Active',          value: s.active       ?? 0, icon: TrendingUp,  color: '#059669' },
              { label: 'New This Month',  value: s.newThisMonth ?? 0, icon: UserPlus,    color: '#2563eb' },
            ].map(st => (
              <div key={st.label} className="flex items-center gap-3 py-2 border-b border-slate-50 last:border-0">
                <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0" style={{ background: st.color + '18' }}>
                  <st.icon size={15} style={{ color: st.color }} />
                </div>
                <div className="flex-1">
                  <p className="text-xs text-slate-500">{st.label}</p>
                  <p className="text-sm font-bold text-slate-800">{st.value}</p>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <Card>
          <CardHeader title="Grade + Section Distribution" sub="Active students by grade and section" />
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400">
                  <th className="text-left px-4 py-2 font-semibold">Grade</th>
                  <th className="text-left px-4 py-2 font-semibold">Section</th>
                  <th className="text-right px-4 py-2 font-semibold">Students</th>
                </tr>
              </thead>
              <tbody>
                {((stats as any)?.gradeSectionDistribution ?? []).map((row: any, i: number) => (
                  <tr key={i} className="border-b border-slate-50">
                    <td className="px-4 py-2 text-slate-700">{row.grade || 'Unassigned'}</td>
                    <td className="px-4 py-2 text-slate-600">{row.section || '—'}</td>
                    <td className="px-4 py-2 text-right font-semibold text-slate-800">{row.count}</td>
                  </tr>
                ))}
                {((stats as any)?.gradeSectionDistribution ?? []).length === 0 && (
                  <tr><td colSpan={3} className="text-center text-slate-400 py-4">No students enrolled yet</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>

        <Card>
          <CardHeader title="Age Range by Section" sub="Min / Max / Average age, calculated from date of birth" />
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400">
                  <th className="text-left px-4 py-2 font-semibold">Grade</th>
                  <th className="text-left px-4 py-2 font-semibold">Section</th>
                  <th className="text-right px-4 py-2 font-semibold">Min</th>
                  <th className="text-right px-4 py-2 font-semibold">Max</th>
                  <th className="text-right px-4 py-2 font-semibold">Avg</th>
                </tr>
              </thead>
              <tbody>
                {((stats as any)?.sectionAgeStats ?? []).map((row: any, i: number) => (
                  <tr key={i} className="border-b border-slate-50">
                    <td className="px-4 py-2 text-slate-700">{row.grade || 'Unassigned'}</td>
                    <td className="px-4 py-2 text-slate-600">{row.section || '—'}</td>
                    <td className="px-4 py-2 text-right text-slate-600">{row.minAge}y</td>
                    <td className="px-4 py-2 text-right text-slate-600">{row.maxAge}y</td>
                    <td className="px-4 py-2 text-right font-semibold text-slate-800">{row.avgAge}y</td>
                  </tr>
                ))}
                {((stats as any)?.sectionAgeStats ?? []).length === 0 && (
                  <tr><td colSpan={5} className="text-center text-slate-400 py-4">No date-of-birth data available yet</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <Card>
          <CardHeader title="Town-wise Distribution" sub="Active students by city" />
          <div className="p-5 space-y-3">
            {((stats as any)?.townDistribution ?? []).slice(0, 8).map((row: any) => (
              <div key={row.town}>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-600 font-medium">{row.town || 'Unspecified'}</span>
                  <span className="font-semibold text-slate-800">{row.count}</span>
                </div>
                <div className="h-2 bg-slate-100 rounded-full">
                  <div className="h-full rounded-full transition-all bg-[#EF9F27]"
                    style={{ width: `${Math.min(100, (row.count / total) * 100)}%` }} />
                </div>
              </div>
            ))}
            {((stats as any)?.townDistribution ?? []).length === 0 && (
              <p className="text-xs text-slate-400 text-center py-4">No city data available yet</p>
            )}
          </div>
        </Card>

        <Card>
          <CardHeader title="Family Distribution" sub="Active students grouped by family (linked via guardian phone/CNIC)" />
          <div className="p-5">
            {(() => {
              const fd = (stats as any)?.familyDistribution
              const buckets = fd?.byChildrenCount ?? {}
              const order = ['1', '2', '3+']
              const hasAny = fd?.totalFamilies > 0
              return hasAny ? (
                <>
                  <div className="space-y-3 mb-4">
                    {order.filter(k => buckets[k]).map(k => (
                      <div key={k}>
                        <div className="flex justify-between text-xs mb-1">
                          <span className="text-slate-600 font-medium">{k === '1' ? '1 child' : k === '2' ? '2 children' : '3+ children'}</span>
                          <span className="font-semibold text-slate-800">{buckets[k]} famil{buckets[k] === 1 ? 'y' : 'ies'}</span>
                        </div>
                        <div className="h-2 bg-slate-100 rounded-full">
                          <div className="h-full rounded-full transition-all bg-emerald-500"
                            style={{ width: `${Math.min(100, (buckets[k] / fd.totalFamilies) * 100)}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="flex justify-between text-xs text-slate-500 pt-3 border-t border-slate-100">
                    <span>{fd.totalFamilies} total families</span>
                    <span>{fd.studentsNotYetLinked} students not yet linked</span>
                  </div>
                </>
              ) : (
                <div className="text-center py-4">
                  <p className="text-xs text-slate-400 mb-2">No families linked yet.</p>
                  <p className="text-[11px] text-slate-400">Families are grouped when guardians share a phone number or CNIC across students — link guardians from a student's profile, or run family detection from the Families module.</p>
                </div>
              )
            })()}
          </div>
        </Card>
      </div>

      <SchoolAgeCard />
    </div>
  )
}

const TENURE_BUCKET_COLOR: Record<string, string> = {
  'Less than 1 year': '#2563eb', '1-2 years': '#059669', '3-5 years': '#EF9F27',
  '6+ years': '#7c3aed', 'Unknown (no admission date on file)': '#94a3b8',
}

// "School Age" here means years ENROLLED (computed from admissionDate),
// not physical age from date of birth - see the "Age Range by Section"
// card above for that separate metric. Its own card (not folded into
// the KPI row above) since it needs a Download PDF action, which none
// of the other dashboard widgets have.
function SchoolAgeCard() {
  const { data, isLoading } = useQuery({ queryKey: ['student-tenure-report'], queryFn: () => studentsService.getStudentTenureReport() })
  const buckets = (data as any)?.buckets ?? {}
  const rows = (data as any)?.rows ?? []
  const total = (data as any)?.total ?? 0

  const downloadPdf = async () => {
    try {
      const columns = ['Admission #', 'Name', 'Grade', 'Section', 'Campus', 'Admission Date', 'Years Enrolled']
      const pdfRows = rows.map((r: any) => [
        r.admissionNumber, r.name, r.grade || '—', r.section, r.campus,
        r.admissionDate ? new Date(r.admissionDate).toLocaleDateString('en-GB') : '—', r.tenureLabel,
      ])
      const blob = await pdfApi.generateTabularReportPdf({
        title: 'Student School Age Report', subtitle: 'Years enrolled, calculated from each student’s admission date',
        filterSummary: `${total} active students`, columns, rows: pdfRows,
      })
      pdfApi.downloadBlob(blob, `student-school-age-${new Date().toISOString().slice(0, 10)}.pdf`)
    } catch (e: any) {
      toast.error(e?.response?.data?.message || 'Failed to generate PDF')
    }
  }

  return (
    <Card>
      <CardHeader
        title="Student School Age"
        sub="How long each student has been enrolled — calculated from their admission date, not date of birth"
        actions={
          <button onClick={downloadPdf} disabled={isLoading || total === 0}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#0C447C] text-white rounded-lg hover:bg-[#0b3d6e] disabled:opacity-50">
            <Download size={13} /> Download PDF
          </button>
        }
      />
      <div className="p-5">
        {isLoading ? (
          <p className="text-xs text-slate-400 text-center py-4">Loading…</p>
        ) : total === 0 ? (
          <p className="text-xs text-slate-400 text-center py-4">No active students yet.</p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {Object.entries(buckets).filter(([, count]) => (count as number) > 0).map(([bucket, count]) => (
              <div key={bucket} className="text-center">
                <div className="text-2xl font-bold text-slate-800">{count as number}</div>
                <div className="text-[11px] text-slate-500 mt-1">{bucket}</div>
                <div className="h-1.5 bg-slate-100 rounded-full mt-2">
                  <div className="h-full rounded-full" style={{ width: `${Math.min(100, ((count as number) / total) * 100)}%`, background: TENURE_BUCKET_COLOR[bucket] || '#0C447C' }} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Card>
  )
}

// ─── WIZARD HELPERS ───────────────────────────────────────────────────────────
// Suggested only — the input still accepts free text for any town/area not listed.
const COMMON_TOWNS = [
  'North Nazimabad', 'North Karachi', 'Buffer Zone', 'F.B. Area', 'Gulberg',
  'Liaquatabad', 'Gulshan-e-Iqbal', 'Nazimabad', 'Federal B. Area',
  'Malir', 'Korangi', 'Landhi', 'Orangi Town', 'Baldia Town', 'SITE Town',
  'Clifton', 'Defence (DHA)', 'PECHS', 'Gulistan-e-Johar', 'Shah Faisal Colony',
]

const IC  = 'w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0C447C]'
const EC  = 'w-full px-3 py-2 text-sm border border-red-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-400 bg-red-50'

function F({ label, required, children, span2, err }: { label: string; required?: boolean; children: React.ReactNode; span2?: boolean; err?: string }) {
  return (
    <div className={span2 ? 'col-span-2' : ''}>
      <label className="block text-xs font-semibold text-slate-600 mb-1">
        {label}{required && <span className="text-red-500 ml-0.5">*</span>}
      </label>
      {children}
      {err && <p className="text-xs text-red-500 mt-0.5">{err}</p>}
    </div>
  )
}
function SH({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 mb-4 pb-2 border-b border-slate-100 mt-5 first:mt-0">
      <div className="w-1 h-5 rounded-full bg-[#EF9F27] shrink-0" />
      <h3 className="font-bold text-sm text-slate-800">{children}</h3>
    </div>
  )
}
function Toggle({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" onClick={() => onChange(!value)}
      className={`w-11 h-6 rounded-full transition-colors shrink-0 relative ${value ? 'bg-[#0C447C]' : 'bg-slate-200'}`}>
      <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${value ? 'left-5' : 'left-0.5'}`} />
    </button>
  )
}

// ─── STEP INDICATOR ───────────────────────────────────────────────────────────
function StepIndicator({ step }: { step: number }) {
  return (
    <div className="flex items-start justify-between px-2">
      {STEP_LABELS.map((label, i) => {
        const n = i + 1
        const done   = n < step
        const active = n === step
        return (
          <Fragment key={n}>
            {i > 0 && (
              <div className={`flex-1 h-0.5 mt-4 mx-1 ${n <= step ? 'bg-white/60' : 'bg-white/20'}`} />
            )}
            <div className="flex flex-col items-center gap-1 shrink-0">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all border-2 ${
                done   ? 'bg-emerald-400 border-emerald-300 text-white' :
                active ? 'bg-white border-white text-[#0C447C]' :
                         'bg-transparent border-white/30 text-white/50'
              }`}>
                {done ? <Check size={14} /> : n}
              </div>
              <span className={`text-[10px] font-medium whitespace-nowrap ${active ? 'text-white' : 'text-white/50'}`}>{label}</span>
            </div>
          </Fragment>
        )
      })}
    </div>
  )
}

// ─── STEP 1: IDENTITY ─────────────────────────────────────────────────────────
function Step1Identity({ data, setData, errors }: { data: WizardData; setData: React.Dispatch<React.SetStateAction<WizardData>>; errors: Record<string, string> }) {
  const set = (k: keyof WizardData, v: string) => setData(d => ({ ...d, [k]: v }))
  return (
    <div>
      <SH>Name</SH>
      <div className="grid grid-cols-3 gap-3">
        <F label="First Name" required err={errors.firstName}>
          <input value={data.firstName} onChange={e=>set('firstName',e.target.value)} className={errors.firstName ? EC : IC} placeholder="First name" />
        </F>
        <F label="Middle Name">
          <input value={data.middleName} onChange={e=>set('middleName',e.target.value)} className={IC} placeholder="Middle name" />
        </F>
        <F label="Last Name" required err={errors.lastName}>
          <input value={data.lastName} onChange={e=>set('lastName',e.target.value)} className={errors.lastName ? EC : IC} placeholder="Last name" />
        </F>
        <F label="Arabic Name">
          <input value={data.arabicName} onChange={e=>set('arabicName',e.target.value)} className={IC} placeholder="الاسم بالعربي" dir="rtl" />
        </F>
        <F label="Preferred Name (used in class)">
          <input value={data.preferredName} onChange={e=>set('preferredName',e.target.value)} className={IC} placeholder="Nickname or preferred name" />
        </F>
        <F label="GR No" required err={errors.grNo}>
          <input value={data.grNo} onChange={e=>set('grNo',e.target.value)} className={errors.grNo ? EC : IC} placeholder="General Register No." />
        </F>
      </div>
      <SH>Personal Details</SH>
      <div className="grid grid-cols-3 gap-3">
        <F label="Date of Birth" required err={errors.dateOfBirth}>
          <input type="date" value={data.dateOfBirth} onChange={e=>set('dateOfBirth',e.target.value)} className={errors.dateOfBirth ? EC : IC} />
        </F>
        <F label="Date of Birth (in words)">
          <input value={data.dateOfBirthInWords} onChange={e=>set('dateOfBirthInWords',e.target.value)} className={IC} placeholder="e.g. Fifteenth of March, Two Thousand and Ten" />
        </F>
        <F label="Place of Birth">
          <input value={data.placeOfBirth} onChange={e=>set('placeOfBirth',e.target.value)} className={IC} placeholder="City, Country" />
        </F>
        <F label="Gender" required err={errors.gender}>
          <select value={data.gender} onChange={e=>set('gender',e.target.value)} className={errors.gender ? EC : IC}>
            <option value="">Select gender</option>
            <option value="male">Male</option>
            <option value="female">Female</option>
          </select>
        </F>
        <F label="Nationality" required err={errors.nationality}>
          <input value={data.nationality} onChange={e=>set('nationality',e.target.value)} className={errors.nationality ? EC : IC} placeholder="e.g. British" />
        </F>
        <F label="Second Nationality">
          <input value={data.secondNationality} onChange={e=>set('secondNationality',e.target.value)} className={IC} placeholder="Optional" />
        </F>
        <F label="Religion">
          <select value={data.religion} onChange={e=>set('religion',e.target.value)} className={IC}>
            <option value="">Select</option>
            {['Islam','Christianity','Hinduism','Judaism','Buddhism','Other'].map(r=><option key={r}>{r}</option>)}
          </select>
        </F>
        <F label="Blood Group">
          <select value={data.bloodGroup} onChange={e=>set('bloodGroup',e.target.value)} className={IC}>
            <option value="">Unknown</option>
            {['A+','A-','B+','B-','O+','O-','AB+','AB-'].map(g=><option key={g}>{g}</option>)}
          </select>
        </F>
        <F label="Mother Tongue">
          <input value={data.motherTongue} onChange={e=>set('motherTongue',e.target.value)} className={IC} placeholder="e.g. Arabic" />
        </F>
      </div>
      <SH>Identity Documents</SH>
      <div className="grid grid-cols-3 gap-3">
        <F label="Passport Number">
          <input value={data.passportNo} onChange={e=>set('passportNo',e.target.value)} className={IC} placeholder="Passport no." />
        </F>
        <F label="National ID">
          <input value={data.nationalId} onChange={e=>set('nationalId',e.target.value)} className={IC} placeholder="National ID no." />
        </F>
        <F label="Birth Certificate No">
          <input value={data.birthCertNo} onChange={e=>set('birthCertNo',e.target.value)} className={IC} placeholder="Certificate no." />
        </F>
      </div>
    </div>
  )
}

// ─── STEP 2: CONTACT & ADDRESS ────────────────────────────────────────────────
function Step2Contact({ data, setData }: { data: WizardData; setData: React.Dispatch<React.SetStateAction<WizardData>>; errors: Record<string, string> }) {
  const set = (k: keyof WizardData, v: string | boolean) => setData(d => ({ ...d, [k]: v }))
  const AddrFields = (prefix: 'cur' | 'per') => (
    <div className="grid grid-cols-3 gap-3">
      <F label="Street Address" span2>
        <input value={data[`${prefix}Street`]} onChange={e=>set(`${prefix}Street` as keyof WizardData,e.target.value)} className={IC} placeholder="Street address" />
      </F>
      <F label="Town / Area">
        <input value={data[`${prefix}Town`]} onChange={e=>set(`${prefix}Town` as keyof WizardData,e.target.value)} className={IC}
          placeholder="e.g. North Nazimabad" list={`${prefix}-town-suggestions`} />
        <datalist id={`${prefix}-town-suggestions`}>
          {COMMON_TOWNS.map(t => <option key={t} value={t} />)}
        </datalist>
      </F>
      <F label="City">
        <input value={data[`${prefix}City`]} onChange={e=>set(`${prefix}City` as keyof WizardData,e.target.value)} className={IC} placeholder="City" />
      </F>
      <F label="State / Province">
        <input value={data[`${prefix}State`]} onChange={e=>set(`${prefix}State` as keyof WizardData,e.target.value)} className={IC} placeholder="State" />
      </F>
      <F label="Country">
        <input value={data[`${prefix}Country`]} onChange={e=>set(`${prefix}Country` as keyof WizardData,e.target.value)} className={IC} placeholder="Country" />
      </F>
      <F label="Postal Code">
        <input value={data[`${prefix}Postal`]} onChange={e=>set(`${prefix}Postal` as keyof WizardData,e.target.value)} className={IC} placeholder="Postal code" />
      </F>
    </div>
  )
  return (
    <div>
      <SH>Student Contact</SH>
      <div className="grid grid-cols-2 gap-3">
        <F label="Student Phone"><input value={data.studentPhone} onChange={e=>set('studentPhone',e.target.value)} className={IC} placeholder="+1 000 000 0000" /></F>
        <F label="Student Email"><input type="email" value={data.studentEmail} onChange={e=>set('studentEmail',e.target.value)} className={IC} placeholder="student@school.com" /></F>
      </div>
      <SH>Current Address</SH>
      {AddrFields('cur')}
      <div className="flex items-center gap-2 my-4">
        <input type="checkbox" id="sameAddr" checked={data.sameAddress} onChange={e=>set('sameAddress',e.target.checked)} className="w-4 h-4 accent-[#0C447C]" />
        <label htmlFor="sameAddr" className="text-sm font-medium text-slate-700">Permanent address same as current</label>
      </div>
      {!data.sameAddress && (
        <>
          <SH>Permanent Address</SH>
          {AddrFields('per')}
        </>
      )}
    </div>
  )
}

// ─── STEP 3: ADMISSION DETAILS ────────────────────────────────────────────────
function Step3Admission({ data, setData, errors }: { data: WizardData; setData: React.Dispatch<React.SetStateAction<WizardData>>; errors: Record<string, string> }) {
  const set = (k: keyof WizardData, v: string) => setData(d => ({ ...d, [k]: v }))
  const showPrev = data.admissionType === 'transfer' || data.admissionType === 'readmission'
  const { data: realCampuses = [] } = useQuery({ queryKey: ['campuses'], queryFn: organizationService.getCampuses })

  // "Last roll number used in this class" hint, same as Student 360's
  // roll-number edit - lets the admin pick a free number up front instead
  // of only finding out about a duplicate after a rejected save.
  const { data: rollHint } = useQuery({
    queryKey: ['last-roll-number', data.gradeLevelName, data.sectionName, data.academicYearName],
    queryFn: () => studentsService.getLastRollNumber(data.gradeLevelName, data.sectionName, data.academicYearName),
    enabled: !!data.gradeLevelName,
  })
  return (
    <div>
      <SH>Admission Information</SH>
      <div className="grid grid-cols-2 gap-3">
        <F label="Admission Date" required err={errors.admissionDate}>
          <input type="date" value={data.admissionDate} onChange={e=>set('admissionDate',e.target.value)} className={errors.admissionDate ? EC : IC} />
        </F>
        <F label="Admission No">
          <input value="Auto-generated upon enrollment" disabled className={`${IC} bg-slate-50 text-slate-400`} />
        </F>
        <F label="Admission Type" required err={errors.admissionType}>
          <select value={data.admissionType} onChange={e=>set('admissionType',e.target.value)} className={errors.admissionType ? EC : IC}>
            <option value="">Select type</option>
            {[['new','New Enrollment'],['transfer','Transfer'],['readmission','Re-Admission'],['lateral','Lateral Entry']].map(([v,l])=><option key={v} value={v}>{l}</option>)}
          </select>
        </F>
        {data.admissionType === 'readmission' && (
          <F label="Re-Admission Date">
            <input type="date" value={data.reAdmissionDate} onChange={e=>set('reAdmissionDate',e.target.value)} className={IC} />
          </F>
        )}
        <F label="Campus">
          <select
            value={data.campusId}
            onChange={e => {
              const c = (realCampuses as any[]).find(x => x._id === e.target.value)
              setData(d => ({ ...d, campusId: e.target.value, campusName: c?.name || '', gradeLevelName: '', sectionName: '' }))
            }}
            className={IC}
          >
            <option value="">Select campus</option>
            {(realCampuses as any[]).map((c: any) => <option key={c._id} value={c._id}>{c.name}</option>)}
          </select>
        </F>
        <F label="Applying for Grade" required err={errors.gradeLevelName}>
          <GradeLevelDropdown label="" campusId={data.campusId} value={data.gradeLevelName}
            onChange={v => setData(d => ({ ...d, gradeLevelName: v, sectionName: '' }))} />
        </F>
        <F label="Section">
          <SectionDropdown label="" campusId={data.campusId} gradeLevel={data.gradeLevelName} value={data.sectionName}
            onChange={v => set('sectionName', v)} />
        </F>
        <F label="Class Roll No" required err={errors.currentRollNumber}>
          <input value={data.currentRollNumber} onChange={e=>set('currentRollNumber',e.target.value)} className={errors.currentRollNumber ? EC : IC} placeholder="Roll number for this class" />
          {rollHint && rollHint.lastRollNumber !== null && (
            <p className="text-[10px] text-slate-400 mt-1">Last roll number used in this class: {rollHint.lastRollNumber} - next free is likely {rollHint.nextSuggested}.</p>
          )}
        </F>
        <F label="Academic Year">
          <input value={data.academicYearName} onChange={e=>set('academicYearName',e.target.value)} className={IC} placeholder="e.g. 2024-25" />
        </F>
        <F label="Enrollment Status" required err={errors.status}>
          <select value={data.status} onChange={e=>set('status',e.target.value)} className={errors.status ? EC : IC}>
            {['prospect','applied','admitted','enrolled'].map(s=><option key={s}>{s}</option>)}
          </select>
        </F>
      </div>
      {showPrev && (
        <>
          <SH>Previous School</SH>
          <div className="grid grid-cols-2 gap-3">
            <F label="Previous School Name">
              <input value={data.prevSchoolName} onChange={e=>set('prevSchoolName',e.target.value)} className={IC} placeholder="School name" />
            </F>
            <F label="School City">
              <input value={data.prevSchoolCity} onChange={e=>set('prevSchoolCity',e.target.value)} className={IC} placeholder="City, Country" />
            </F>
            <F label="Previous Grade">
              <input value={data.prevGrade} onChange={e=>set('prevGrade',e.target.value)} className={IC} placeholder="e.g. Grade 4" />
            </F>
            <F label="Transfer Certificate No">
              <input value={data.transferCertNo} onChange={e=>set('transferCertNo',e.target.value)} className={IC} placeholder="TC no." />
            </F>
            <F label="TC Issue Date">
              <input type="date" value={data.tcDate} onChange={e=>set('tcDate',e.target.value)} className={IC} />
            </F>
          </div>
        </>
      )}
    </div>
  )
}

// ─── GUARDIAN FORM SECTION (reusable for steps 4 & 5) ────────────────────────
function GuardianFormSection({ g, onG, errors, prefix }: { g: GData; onG: (u: Partial<GData>) => void; errors: Record<string, string>; prefix: string }) {
  const s  = (k: keyof GData, v: string | boolean) => onG({ [k]: v })
  const e  = (k: string) => errors[`${prefix}_${k}`]
  const C  = (k: keyof GData): string => e(k) ? EC : IC
  return (
    <div>
      <SH>Personal Details</SH>
      <div className="grid grid-cols-3 gap-3">
        <F label="Title">
          <select value={g.title} onChange={ev=>s('title',ev.target.value)} className={IC}>
            {['Mr','Mrs','Ms','Dr','Sheikh','Prof'].map(t=><option key={t}>{t}</option>)}
          </select>
        </F>
        <F label="First Name" required err={e('firstName')}>
          <input value={g.firstName} onChange={ev=>s('firstName',ev.target.value)} className={C('firstName')} placeholder="First name" />
        </F>
        <F label="Last Name" required err={e('lastName')}>
          <input value={g.lastName}  onChange={ev=>s('lastName', ev.target.value)} className={C('lastName')}  placeholder="Last name"  />
        </F>
        <F label="Relationship" required err={e('relationship')}>
          <select value={g.relationship} onChange={ev=>s('relationship',ev.target.value)} className={C('relationship')}>
            <option value="">Select</option>
            {['Father','Mother','Grandfather','Grandmother','Uncle','Aunt','Legal Guardian','Sibling','Other'].map(r=><option key={r}>{r}</option>)}
          </select>
        </F>
        <F label="National ID">
          <input value={g.nationalId} onChange={ev=>s('nationalId',ev.target.value)} className={IC} placeholder="ID no." />
        </F>
        <F label="Annual Income (optional)">
          <input value={g.annualIncome} onChange={ev=>s('annualIncome',ev.target.value)} className={IC} placeholder="For scholarship eligibility" />
        </F>
      </div>
      <SH>Contact</SH>
      <div className="grid grid-cols-3 gap-3">
        <F label="Phone" required err={e('phone')}>
          <input value={g.phone}    onChange={ev=>s('phone',   ev.target.value)} className={C('phone')}   placeholder="+1 000 000 0000" />
        </F>
        <F label="Alternate Phone">
          <input value={g.altPhone} onChange={ev=>s('altPhone',ev.target.value)} className={IC}            placeholder="+1 000 000 0000" />
        </F>
        <F label="WhatsApp">
          <input value={g.whatsApp} onChange={ev=>s('whatsApp',ev.target.value)} className={IC}            placeholder="+1 000 000 0000" />
        </F>
        <F label="Email">
          <input type="email" value={g.email} onChange={ev=>s('email',ev.target.value)} className={IC}     placeholder="guardian@email.com" />
        </F>
        <F label="Occupation">
          <input value={g.occupation} onChange={ev=>s('occupation',ev.target.value)} className={IC}         placeholder="e.g. Engineer" />
        </F>
        <F label="Employer">
          <input value={g.employer} onChange={ev=>s('employer',ev.target.value)} className={IC}             placeholder="Company name" />
        </F>
      </div>
      <SH>Permissions</SH>
      <div className="grid grid-cols-2 gap-3">
        {([['isPrimary','Primary Contact'],['isFinancial','Financial Contact'],['isEmergency','Emergency Contact'],['canPickup','Can Pickup Student']] as [keyof GData,string][]).map(([k,label])=>(
          <label key={k} className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={g[k] as boolean} onChange={ev=>s(k,ev.target.checked)} className="w-4 h-4 accent-[#0C447C]" />
            <span className="text-sm text-slate-700">{label}</span>
          </label>
        ))}
      </div>
      <SH>Address</SH>
      <div className="grid grid-cols-3 gap-3">
        <F label="Street" span2>
          <input value={g.street} onChange={ev=>s('street',ev.target.value)} className={IC} placeholder="Street address" />
        </F>
        <F label="City">
          <input value={g.city} onChange={ev=>s('city',ev.target.value)} className={IC} placeholder="City" />
        </F>
        <F label="Country">
          <input value={g.country} onChange={ev=>s('country',ev.target.value)} className={IC} placeholder="Country" />
        </F>
      </div>
    </div>
  )
}

// ─── STEP 4: PRIMARY GUARDIAN ─────────────────────────────────────────────────
function Step4Guardian({ data, setData, errors }: { data: WizardData; setData: React.Dispatch<React.SetStateAction<WizardData>>; errors: Record<string, string> }) {
  return (
    <GuardianFormSection
      g={data.g1}
      onG={u => setData(d => ({ ...d, g1: { ...d.g1, ...u } }))}
      errors={errors}
      prefix="g1"
    />
  )
}

// ─── STEP 5: SECONDARY GUARDIAN ───────────────────────────────────────────────
function Step5Secondary({ data, setData, errors }: { data: WizardData; setData: React.Dispatch<React.SetStateAction<WizardData>>; errors: Record<string, string> }) {
  return (
    <div>
      <div className="flex items-center justify-between mb-5 p-4 bg-slate-50 rounded-xl border border-slate-200">
        <div>
          <p className="font-semibold text-slate-800 text-sm">Add Secondary Guardian</p>
          <p className="text-xs text-slate-400 mt-0.5">Optional — click the toggle to add a second guardian</p>
        </div>
        <Toggle value={data.hasSecondGuardian} onChange={v => setData(d => ({ ...d, hasSecondGuardian: v }))} />
      </div>
      {data.hasSecondGuardian && (
        <GuardianFormSection
          g={data.g2}
          onG={u => setData(d => ({ ...d, g2: { ...d.g2, ...u } }))}
          errors={errors}
          prefix="g2"
        />
      )}
    </div>
  )
}

// ─── STEP 6: HEALTH & MEDICAL ─────────────────────────────────────────────────
function Step6Health({ data, setData }: { data: WizardData; setData: React.Dispatch<React.SetStateAction<WizardData>>; errors: Record<string, string> }) {
  const set = (k: keyof WizardData, v: string | boolean) => setData(d => ({ ...d, [k]: v }))

  const addAllergy    = () => setData(d => ({ ...d, allergies:   [...d.allergies,   { type:'food', name:'', severity:'mild', treatment:'' }] }))
  const addCondition  = () => setData(d => ({ ...d, conditions:  [...d.conditions,  { name:'', severity:'moderate', emergencyProtocol:'' }] }))
  const addMedication = () => setData(d => ({ ...d, medications: [...d.medications, { name:'', dosage:'', frequency:'', keptAt:'home' }] }))

  const updateAllergy    = (i: number, k: keyof AllergyItem,    v: string) => setData(d => ({ ...d, allergies:   d.allergies.map((a,j)   => j===i ? {...a,[k]:v} : a) }))
  const updateCondition  = (i: number, k: keyof ConditionItem,  v: string) => setData(d => ({ ...d, conditions:  d.conditions.map((c,j)  => j===i ? {...c,[k]:v} : c) }))
  const updateMedication = (i: number, k: keyof MedicationItem, v: string) => setData(d => ({ ...d, medications: d.medications.map((m,j) => j===i ? {...m,[k]:v} : m) }))

  const removeAllergy    = (i: number) => setData(d => ({ ...d, allergies:   d.allergies.filter((_,j)   => j!==i) }))
  const removeCondition  = (i: number) => setData(d => ({ ...d, conditions:  d.conditions.filter((_,j)  => j!==i) }))
  const removeMedication = (i: number) => setData(d => ({ ...d, medications: d.medications.filter((_,j) => j!==i) }))

  return (
    <div>
      <SH>Allergies</SH>
      {data.allergies.map((a,i) => (
        <div key={i} className="grid grid-cols-4 gap-2 mb-2 p-3 bg-slate-50 rounded-lg border border-slate-200">
          <F label="Type">
            <select value={a.type} onChange={e=>updateAllergy(i,'type',e.target.value)} className={IC}>
              {['food','medication','environmental','latex','other'].map(t=><option key={t}>{t}</option>)}
            </select>
          </F>
          <F label="Allergen Name">
            <input value={a.name} onChange={e=>updateAllergy(i,'name',e.target.value)} className={IC} placeholder="e.g. Peanuts" />
          </F>
          <F label="Severity">
            <select value={a.severity} onChange={e=>updateAllergy(i,'severity',e.target.value)} className={IC}>
              {['mild','moderate','severe','anaphylactic'].map(s=><option key={s}>{s}</option>)}
            </select>
          </F>
          <F label="Treatment / Action">
            <div className="flex gap-1">
              <input value={a.treatment} onChange={e=>updateAllergy(i,'treatment',e.target.value)} className={IC} placeholder="e.g. EpiPen" />
              <button onClick={()=>removeAllergy(i)} className="p-2 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg shrink-0"><X size={14}/></button>
            </div>
          </F>
        </div>
      ))}
      <button onClick={addAllergy} className="flex items-center gap-1.5 text-xs text-[#0C447C] hover:underline font-medium mb-4"><Plus size={13}/>Add Allergy</button>

      <SH>Medical Conditions</SH>
      {data.conditions.map((c,i) => (
        <div key={i} className="grid grid-cols-3 gap-2 mb-2 p-3 bg-slate-50 rounded-lg border border-slate-200">
          <F label="Condition Name">
            <input value={c.name} onChange={e=>updateCondition(i,'name',e.target.value)} className={IC} placeholder="e.g. Asthma" />
          </F>
          <F label="Severity">
            <select value={c.severity} onChange={e=>updateCondition(i,'severity',e.target.value)} className={IC}>
              {['mild','moderate','severe','critical'].map(s=><option key={s}>{s}</option>)}
            </select>
          </F>
          <F label="Emergency Protocol">
            <div className="flex gap-1">
              <input value={c.emergencyProtocol} onChange={e=>updateCondition(i,'emergencyProtocol',e.target.value)} className={IC} placeholder="e.g. Use inhaler" />
              <button onClick={()=>removeCondition(i)} className="p-2 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg shrink-0"><X size={14}/></button>
            </div>
          </F>
        </div>
      ))}
      <button onClick={addCondition} className="flex items-center gap-1.5 text-xs text-[#0C447C] hover:underline font-medium mb-4"><Plus size={13}/>Add Condition</button>

      <SH>Current Medications</SH>
      {data.medications.map((m,i) => (
        <div key={i} className="grid grid-cols-4 gap-2 mb-2 p-3 bg-slate-50 rounded-lg border border-slate-200">
          <F label="Medication Name">
            <input value={m.name} onChange={e=>updateMedication(i,'name',e.target.value)} className={IC} placeholder="e.g. Ventolin" />
          </F>
          <F label="Dosage">
            <input value={m.dosage} onChange={e=>updateMedication(i,'dosage',e.target.value)} className={IC} placeholder="100mcg" />
          </F>
          <F label="Frequency">
            <input value={m.frequency} onChange={e=>updateMedication(i,'frequency',e.target.value)} className={IC} placeholder="Twice daily" />
          </F>
          <F label="Kept At">
            <div className="flex gap-1">
              <select value={m.keptAt} onChange={e=>updateMedication(i,'keptAt',e.target.value)} className={IC}>
                {['home','school','student bag','office'].map(k=><option key={k}>{k}</option>)}
              </select>
              <button onClick={()=>removeMedication(i)} className="p-2 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg shrink-0"><X size={14}/></button>
            </div>
          </F>
        </div>
      ))}
      <button onClick={addMedication} className="flex items-center gap-1.5 text-xs text-[#0C447C] hover:underline font-medium mb-4"><Plus size={13}/>Add Medication</button>

      <SH>Special Needs</SH>
      <div className="space-y-3">
        <label className="flex items-center gap-2 cursor-pointer">
          <input type="checkbox" checked={data.isSEN} onChange={e=>set('isSEN',e.target.checked)} className="w-4 h-4 accent-[#0C447C]" />
          <span className="text-sm font-medium text-slate-700">Has Special Educational Needs (SEN)</span>
        </label>
        {data.isSEN && <textarea rows={2} value={data.senDetails} onChange={e=>set('senDetails',e.target.value)} className={`${IC} resize-none`} placeholder="Describe SEN requirements and accommodations…" />}
        <label className="flex items-center gap-2 cursor-pointer">
          <input type="checkbox" checked={data.hasPERestrictions} onChange={e=>set('hasPERestrictions',e.target.checked)} className="w-4 h-4 accent-[#0C447C]" />
          <span className="text-sm font-medium text-slate-700">PE / Physical Activity Restrictions</span>
        </label>
        {data.hasPERestrictions && <textarea rows={2} value={data.peRestrictions} onChange={e=>set('peRestrictions',e.target.value)} className={`${IC} resize-none`} placeholder="Describe physical activity restrictions…" />}
      </div>

      <SH>Dietary & Emergency</SH>
      <div className="grid grid-cols-2 gap-3">
        <F label="Dietary Restrictions">
          <input value={data.dietaryRestrictions} onChange={e=>set('dietaryRestrictions',e.target.value)} className={IC} placeholder="e.g. Halal, vegetarian, nut-free" />
        </F>
        <F label="Family Doctor Name">
          <input value={data.doctorName} onChange={e=>set('doctorName',e.target.value)} className={IC} placeholder="Dr. Name" />
        </F>
        <F label="Doctor Phone">
          <input value={data.doctorPhone} onChange={e=>set('doctorPhone',e.target.value)} className={IC} placeholder="+1 000 000 0000" />
        </F>
        <F label="Clinic / Hospital">
          <input value={data.doctorClinic} onChange={e=>set('doctorClinic',e.target.value)} className={IC} placeholder="Clinic name" />
        </F>
      </div>
      <div className="mt-3">
        <label className="block text-xs font-bold text-red-600 mb-1 flex items-center gap-1.5">
          <AlertTriangle size={12}/> CRITICAL — Emergency Medical Action
        </label>
        <textarea rows={3} value={data.emergencyAction} onChange={e=>set('emergencyAction',e.target.value)}
          className="w-full px-3 py-2 text-sm border-2 border-red-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-400 resize-none bg-red-50 placeholder-red-300"
          placeholder="Describe exactly what to do in a medical emergency…" />
      </div>

      <SH>Emergency Contact</SH>
      <p className="text-xs text-slate-400 -mt-1 mb-2">A real person to actually call — separate from the medical action instructions above.</p>
      <div className="grid grid-cols-3 gap-3">
        <F label="Contact Name">
          <input value={data.emergencyContactName} onChange={e=>set('emergencyContactName',e.target.value)} className={IC} placeholder="Full name" />
        </F>
        <F label="Relation">
          <input value={data.emergencyContactRelation} onChange={e=>set('emergencyContactRelation',e.target.value)} className={IC} placeholder="e.g. Uncle, Family friend" />
        </F>
        <F label="Phone">
          <input value={data.emergencyContactPhone} onChange={e=>set('emergencyContactPhone',e.target.value)} className={IC} placeholder="+1 000 000 0000" />
        </F>
      </div>
    </div>
  )
}

// ─── STEP 7: SERVICES & CUSTOM FIELDS ─────────────────────────────────────────
function Step7Services({ data, setData, enrollmentFields }: { data: WizardData; setData: React.Dispatch<React.SetStateAction<WizardData>>; errors: Record<string, string>; enrollmentFields: EnrollmentFieldItem[] }) {
  const set  = (k: keyof WizardData, v: string | boolean) => setData(d => ({ ...d, [k]: v }))
  const setC = (k: string, v: any) => setData(d => ({ ...d, customFields: { ...d.customFields, [k]: v } }))

  const fieldsBySection = enrollmentFields.reduce((acc, f) => {
    const sec = f.section ?? 'other'
    if (!acc[sec]) acc[sec] = []
    acc[sec].push(f)
    return acc
  }, {} as Record<string, EnrollmentFieldItem[]>)

  const renderField = (f: EnrollmentFieldItem) => {
    const val = data.customFields[f.fieldKey] ?? ''
    const cls = f.isRequired && !val ? EC : IC
    switch (f.fieldType) {
      case 'textarea':
        return <textarea rows={2} value={val as string} onChange={e=>setC(f.fieldKey,e.target.value)} className={`${cls} resize-none`} placeholder={f.placeholder ?? ''} />
      case 'select':
        return (
          <select value={val as string} onChange={e=>setC(f.fieldKey,e.target.value)} className={cls}>
            <option value="">Select…</option>
            {f.options.map(o=><option key={o}>{o}</option>)}
          </select>
        )
      case 'multiselect':
        return (
          <div className="flex flex-wrap gap-2">
            {f.options.map(o => (
              <label key={o} className="flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={(val as string[]).includes(o)}
                  onChange={e => {
                    const arr = (val as string[] | undefined) ?? []
                    setC(f.fieldKey, e.target.checked ? [...arr, o] : arr.filter((x: string)=>x!==o))
                  }}
                  className="w-3.5 h-3.5 accent-[#0C447C]" />
                <span className="text-xs text-slate-700">{o}</span>
              </label>
            ))}
          </div>
        )
      case 'checkbox':
        return (
          <label className="flex items-center gap-2 cursor-pointer mt-1">
            <input type="checkbox" checked={!!val} onChange={e=>setC(f.fieldKey,e.target.checked)} className="w-4 h-4 accent-[#0C447C]" />
            <span className="text-sm text-slate-700">{f.helpText || f.label}</span>
          </label>
        )
      case 'date':
        return <input type="date" value={val as string} onChange={e=>setC(f.fieldKey,e.target.value)} className={cls} />
      case 'number':
        return <input type="number" value={val as string} onChange={e=>setC(f.fieldKey,e.target.value)} className={cls} placeholder={f.placeholder ?? ''} />
      default:
        return <input type={f.fieldType === 'email' ? 'email' : f.fieldType === 'phone' ? 'tel' : 'text'} value={val as string} onChange={e=>setC(f.fieldKey,e.target.value)} className={cls} placeholder={f.placeholder ?? ''} />
    }
  }

  return (
    <div>
      <SH>Services Required</SH>
      <div className="space-y-4">
        {/* Transport */}
        <div className="p-4 border border-slate-200 rounded-xl">
          <div className="flex items-center justify-between mb-3">
            <div>
              <p className="font-semibold text-sm text-slate-800">Transport Service</p>
              <p className="text-xs text-slate-400">School bus or van service</p>
            </div>
            <Toggle value={data.hasTransport} onChange={v=>set('hasTransport',v)} />
          </div>
          {data.hasTransport && (
            <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-100">
              <F label="Route"><input value={data.transportRoute} onChange={e=>set('transportRoute',e.target.value)} className={IC} placeholder="Route name" /></F>
              <F label="Stop"><input value={data.transportStop} onChange={e=>set('transportStop',e.target.value)} className={IC} placeholder="Stop name" /></F>
              <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={data.transportMorning} onChange={e=>set('transportMorning',e.target.checked)} className="w-4 h-4 accent-[#0C447C]" /><span className="text-sm text-slate-700">Morning Pickup</span></label>
              <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={data.transportEvening} onChange={e=>set('transportEvening',e.target.checked)} className="w-4 h-4 accent-[#0C447C]" /><span className="text-sm text-slate-700">Evening Dropoff</span></label>
            </div>
          )}
        </div>
        {/* Hostel */}
        <div className="p-4 border border-slate-200 rounded-xl">
          <div className="flex items-center justify-between mb-3">
            <div><p className="font-semibold text-sm text-slate-800">Hostel Service</p><p className="text-xs text-slate-400">Boarding accommodation</p></div>
            <Toggle value={data.hasHostel} onChange={v=>set('hasHostel',v)} />
          </div>
          {data.hasHostel && <div className="pt-3 border-t border-slate-100"><F label="Room Preference"><input value={data.hostelRoom} onChange={e=>set('hostelRoom',e.target.value)} className={IC} placeholder="e.g. Single, Ground Floor" /></F></div>}
        </div>
        {/* Cafeteria */}
        <div className="p-4 border border-slate-200 rounded-xl flex items-center justify-between">
          <div><p className="font-semibold text-sm text-slate-800">Cafeteria Service</p><p className="text-xs text-slate-400">School meal plan</p></div>
          <Toggle value={data.hasCafeteria} onChange={v=>set('hasCafeteria',v)} />
        </div>
        {/* Sibling */}
        <div className="p-4 border border-slate-200 rounded-xl">
          <div className="flex items-center justify-between mb-3">
            <div><p className="font-semibold text-sm text-slate-800">Sibling at School</p><p className="text-xs text-slate-400">Another child enrolled here</p></div>
            <Toggle value={data.hasSibling} onChange={v=>set('hasSibling',v)} />
          </div>
          {data.hasSibling && (
            <div className="grid grid-cols-3 gap-3 pt-3 border-t border-slate-100">
              <F label="Sibling Name"><input value={data.siblingName} onChange={e=>set('siblingName',e.target.value)} className={IC} placeholder="Full name" /></F>
              <F label="Admission No"><input value={data.siblingAdmissionNo} onChange={e=>set('siblingAdmissionNo',e.target.value)} className={IC} placeholder="e.g. STU-2024-0001" /></F>
              <F label="Grade"><input value={data.siblingGrade} onChange={e=>set('siblingGrade',e.target.value)} className={IC} placeholder="e.g. Grade 3" /></F>
            </div>
          )}
        </div>
        {/* Tutor Information */}
        <div className="p-4 border border-slate-200 rounded-xl">
          <div className="mb-3">
            <p className="font-semibold text-sm text-slate-800">Tutor Information</p>
            <p className="text-xs text-slate-400">Optional — if the student has an external tutor</p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <F label="Tutor Name"><input value={data.tutorName} onChange={e=>set('tutorName',e.target.value)} className={IC} placeholder="Full name" /></F>
            <F label="Tutor Phone"><input value={data.tutorPhone} onChange={e=>set('tutorPhone',e.target.value)} className={IC} placeholder="+1 000 000 0000" /></F>
          </div>
        </div>
      </div>

      {/* Custom Fields by section */}
      {Object.entries(fieldsBySection).map(([section, fields]) => (
        <div key={section}>
          <SH>{section.charAt(0).toUpperCase() + section.slice(1)} — Additional Fields</SH>
          <div className="grid grid-cols-2 gap-3">
            {fields.map(f => (
              <F key={f.fieldKey} label={f.label} required={f.isRequired}
                span2={f.fieldType === 'textarea' || f.fieldType === 'multiselect'}>
                {renderField(f)}
                {f.helpText && <p className="text-xs text-slate-400 mt-0.5">{f.helpText}</p>}
              </F>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

// ─── STEP 8: REVIEW & SUBMIT ──────────────────────────────────────────────────
function ReviewSection({ title, rows }: { title: string; rows: Array<[string, string | undefined]> }) {
  const [open, setOpen] = useState(true)
  const visible = rows.filter(([, v]) => v)
  if (visible.length === 0) return null
  return (
    <div className="mb-3 border border-slate-200 rounded-xl overflow-hidden">
      <button onClick={()=>setOpen(o=>!o)} className="w-full flex items-center justify-between px-4 py-3 bg-slate-50 hover:bg-slate-100 transition-colors">
        <span className="font-semibold text-sm text-slate-800">{title}</span>
        {open ? <ChevronUp size={15} className="text-slate-400"/> : <ChevronDown size={15} className="text-slate-400"/>}
      </button>
      {open && (
        <div className="px-4 py-3 grid grid-cols-2 gap-x-6 gap-y-2">
          {visible.map(([label, value]) => (
            <div key={label}>
              <p className="text-xs text-slate-400">{label}</p>
              <p className="text-sm font-medium text-slate-700 break-words">{value}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function Step8Review({ data, setData, errors }: { data: WizardData; setData: React.Dispatch<React.SetStateAction<WizardData>>; errors: Record<string, string> }) {
  return (
    <div>
      <div className="flex items-start gap-3 mb-5 p-4 bg-amber-50 border border-amber-200 rounded-xl">
        <AlertTriangle size={18} className="text-amber-500 mt-0.5 shrink-0" />
        <p className="text-sm text-amber-700 font-medium">Please review all information carefully before submitting. Changes may require admin approval after enrollment.</p>
      </div>

      <ReviewSection title="Student Identity" rows={[
        ['Full Name', [data.firstName, data.middleName, data.lastName].filter(Boolean).join(' ')],
        ['Arabic Name', data.arabicName], ['Preferred Name', data.preferredName],
        ['Date of Birth', data.dateOfBirth], ['Place of Birth', data.placeOfBirth],
        ['Gender', data.gender], ['Nationality', data.nationality],
        ['Second Nationality', data.secondNationality], ['Religion', data.religion],
        ['Blood Group', data.bloodGroup], ['Mother Tongue', data.motherTongue],
        ['Passport No', data.passportNo], ['National ID', data.nationalId],
      ]} />

      <ReviewSection title="Contact & Address" rows={[
        ['Phone', data.studentPhone], ['Email', data.studentEmail],
        ['Current Address', [data.curStreet, data.curCity, data.curCountry].filter(Boolean).join(', ')],
      ]} />

      <ReviewSection title="Admission" rows={[
        ['Admission Date', data.admissionDate], ['Admission Type', data.admissionType],
        ['Grade', data.gradeLevelName], ['Campus', data.campusName],
        ['Academic Year', data.academicYearName], ['Status', data.status],
        ['Previous School', data.prevSchoolName], ['Transfer Certificate', data.transferCertNo],
      ]} />

      <ReviewSection title="Primary Guardian" rows={[
        ['Name', [data.g1.title, data.g1.firstName, data.g1.lastName].filter(Boolean).join(' ')],
        ['Relationship', data.g1.relationship], ['Phone', data.g1.phone],
        ['Email', data.g1.email], ['Occupation', data.g1.occupation],
      ]} />

      {data.hasSecondGuardian && data.g2.firstName && (
        <ReviewSection title="Secondary Guardian" rows={[
          ['Name', [data.g2.title, data.g2.firstName, data.g2.lastName].filter(Boolean).join(' ')],
          ['Relationship', data.g2.relationship], ['Phone', data.g2.phone],
          ['Email', data.g2.email],
        ]} />
      )}

      <ReviewSection title="Health" rows={[
        ['Blood Group', data.bloodGroup],
        ['Allergies', data.allergies.length > 0 ? data.allergies.map(a=>a.name).join(', ') : undefined],
        ['Conditions', data.conditions.length > 0 ? data.conditions.map(c=>c.name).join(', ') : undefined],
        ['SEN', data.isSEN ? 'Yes' : undefined],
        ['Dietary Restrictions', data.dietaryRestrictions],
        ['Emergency Action', data.emergencyAction ? 'Recorded ✓' : undefined],
      ]} />

      <ReviewSection title="Services" rows={[
        ['Transport', data.hasTransport ? `Yes — Route: ${data.transportRoute || 'TBD'}` : undefined],
        ['Hostel', data.hasHostel ? 'Yes' : undefined],
        ['Cafeteria', data.hasCafeteria ? 'Yes' : undefined],
        ['Sibling', data.hasSibling ? data.siblingName : undefined],
      ]} />

      <div className="mt-5 p-4 border-2 border-[#0C447C] rounded-xl bg-[#0C447C]/5">
        <label className="flex items-start gap-3 cursor-pointer">
          <input type="checkbox" checked={data.confirmed} onChange={e=>setData(d=>({...d,confirmed:e.target.checked}))} className="w-4 h-4 mt-0.5 accent-[#0C447C]" />
          <span className="text-sm font-semibold text-[#0C447C]">I confirm that all the information provided is accurate and complete. I understand this creates an official enrollment record.</span>
        </label>
        {errors.confirmed && <p className="text-xs text-red-500 mt-2">{errors.confirmed}</p>}
      </div>
    </div>
  )
}

// ─── WIZARD VALIDATION ────────────────────────────────────────────────────────
function getStepErrors(step: number, data: WizardData): Record<string, string> {
  const e: Record<string, string> = {}
  if (step === 1) {
    if (!data.firstName.trim())  e.firstName  = 'First name is required'
    if (!data.lastName.trim())   e.lastName   = 'Last name is required'
    if (!data.dateOfBirth)       e.dateOfBirth = 'Date of birth is required'
    if (!data.gender)            e.gender     = 'Gender is required'
    if (!data.nationality.trim()) e.nationality = 'Nationality is required'
    if (!data.grNo.trim())       e.grNo       = 'GR No is required'
  }
  if (step === 3) {
    if (!data.admissionDate)  e.admissionDate  = 'Admission date is required'
    if (!data.admissionType)  e.admissionType  = 'Admission type is required'
    if (!data.status)         e.status         = 'Status is required'
    if (!data.gradeLevelName.trim()) e.gradeLevelName = 'Grade is required'
    if (!data.currentRollNumber.trim()) e.currentRollNumber = 'Class Roll No is required'
  }
  if (step === 4) {
    if (!data.g1.firstName.trim())  e.g1_firstName  = 'Required'
    if (!data.g1.lastName.trim())   e.g1_lastName   = 'Required'
    if (!data.g1.relationship)      e.g1_relationship = 'Required'
    if (!data.g1.phone.trim())      e.g1_phone      = 'Required'
  }
  if (step === 5 && data.hasSecondGuardian) {
    if (!data.g2.firstName.trim())  e.g2_firstName  = 'Required'
    if (!data.g2.lastName.trim())   e.g2_lastName   = 'Required'
    if (!data.g2.relationship)      e.g2_relationship = 'Required'
    if (!data.g2.phone.trim())      e.g2_phone      = 'Required'
  }
  if (step === 8) {
    if (!data.confirmed) e.confirmed = 'Please confirm before submitting'
  }
  return e
}

// ─── BUILD PAYLOAD ────────────────────────────────────────────────────────────
function toRealGuardian(g: GData, isPrimary: boolean) {
  if (!g.firstName && !g.lastName) return null
  const rel = (g.relationship || '').toLowerCase()
  const relation = rel.includes('father') ? 'father' : rel.includes('mother') ? 'mother' : 'guardian'
  return {
    name: `${g.firstName} ${g.lastName}`.trim(),
    relation,
    cnic: g.nationalId || undefined,
    phone: g.phone || undefined,
    email: g.email || undefined,
    occupation: g.occupation || undefined,
    employer: g.employer || undefined,
    // GuardianDto only stores monthlyIncome, but this form collects annual
    // income (see the "For scholarship eligibility" field) - divide rather
    // than silently drop it, since annual/12 is an unambiguous conversion.
    monthlyIncome: g.annualIncome ? Number(g.annualIncome) / 12 : undefined,
    isPrimary,
    isEmergencyContact: g.isEmergency,
  }
}

function buildPayload(d: WizardData) {
  // IMPORTANT: the real backend schema/DTO is entirely FLAT (firstName,
  // dateOfBirth, gender, currentGrade, personalPhone, etc. all sit at the
  // top level) — there is no personal/contact/admission/currentPlacement/
  // flags nesting anywhere on it. An earlier version of this function sent
  // that nested shape, which the backend's whitelist validation silently
  // stripped entirely before it ever reached the database — since
  // firstName/dateOfBirth/gender/currentGrade are all required, every
  // single "Enroll Student" submission was failing outright.
  const guardians = [toRealGuardian(d.g1, true), d.hasSecondGuardian ? toRealGuardian(d.g2, false) : null]
    .filter((g): g is NonNullable<typeof g> => g !== null)

  return {
    firstName: d.firstName, lastName: d.lastName,
    middleName: d.middleName || undefined,
    preferredName: d.preferredName || undefined,
    arabicName: d.arabicName || undefined,
    dateOfBirth: d.dateOfBirth || undefined,
    dateOfBirthInWords: d.dateOfBirthInWords || undefined,
    placeOfBirth: d.placeOfBirth || undefined,
    gender: d.gender || undefined, // already lowercase from the fixed dropdown
    nationality: d.nationality || undefined,
    secondNationality: d.secondNationality || undefined,
    religion: d.religion || undefined,
    motherTongue: d.motherTongue || undefined,
    passportNumber: d.passportNo || undefined,
    nationalId: d.nationalId || undefined,
    bForm: d.birthCertNo || undefined,
    grNo: d.grNo,
    personalEmail: d.studentEmail || undefined,
    personalPhone: d.studentPhone || undefined,
    address: d.curStreet || undefined,
    town: d.curTown || undefined,
    city: d.curCity || undefined,
    province: d.curState || undefined,
    country: d.curCountry || undefined,
    postalCode: d.curPostal || undefined,
    permanentAddress: d.sameAddress ? (d.curStreet || undefined) : (d.perStreet || undefined),
    permanentCity: d.sameAddress ? (d.curCity || undefined) : (d.perCity || undefined),
    permanentProvince: d.sameAddress ? (d.curState || undefined) : (d.perState || undefined),
    permanentCountry: d.sameAddress ? (d.curCountry || undefined) : (d.perCountry || undefined),
    permanentPostalCode: d.sameAddress ? (d.curPostal || undefined) : (d.perPostal || undefined),
    emergencyContactName: d.emergencyContactName || undefined,
    emergencyContactRelation: d.emergencyContactRelation || undefined,
    emergencyContactPhone: d.emergencyContactPhone || undefined,
    tutorName: d.tutorName || undefined,
    tutorPhone: d.tutorPhone || undefined,
    guardians: guardians.length > 0 ? guardians : undefined,
    // MedicalDto now accepts the real structured shape (allergyItems/
    // conditionItems/medicationItems) - sending it directly instead of
    // flattening into strings; the backend mirrors this into the same
    // MedicalRecord the Health tab reads/writes.
    medical: {
      bloodGroup: d.bloodGroup || undefined,
      allergyItems: d.allergies?.length ? d.allergies : undefined,
      conditionItems: d.conditions?.length ? d.conditions : undefined,
      medicationItems: d.medications?.length ? d.medications : undefined,
      doctorName: d.doctorName || undefined,
      doctorPhone: d.doctorPhone || undefined,
      doctorClinic: d.doctorClinic || undefined,
      emergencyAction: d.emergencyAction || undefined,
      peRestrictions: d.hasPERestrictions ? (d.peRestrictions || undefined) : undefined,
      dietaryRestrictions: d.dietaryRestrictions || undefined,
      specialNeedsDetail: d.isSEN ? (d.senDetails || undefined) : undefined,
    },
    previousSchoolCity: d.prevSchoolCity || undefined,
    previousGrade: d.prevGrade || undefined,
    transferCertNo: d.transferCertNo || undefined,
    tcDate: d.tcDate || undefined,
    siblingName: d.hasSibling ? (d.siblingName || undefined) : undefined,
    siblingAdmissionNo: d.hasSibling ? (d.siblingAdmissionNo || undefined) : undefined,
    siblingGrade: d.hasSibling ? (d.siblingGrade || undefined) : undefined,
    customFields: Object.keys(d.customFields || {}).length ? d.customFields : undefined,
    currentGrade: d.gradeLevelName,
    currentSection: d.sectionName || undefined,
    currentRollNumber: d.currentRollNumber,
    currentAcademicYear: d.academicYearName || undefined,
    admissionDate: d.admissionDate || undefined,
    reAdmissionDate: d.admissionType === 'readmission' ? (d.reAdmissionDate || undefined) : undefined,
    previousSchool: d.prevSchoolName || undefined,
    campusId: d.campusId || undefined,
    status: d.status,
    specialNeeds: d.isSEN,
    siblingInSchool: d.hasSibling,
    transportRequired: d.hasTransport,
    transportRoute: d.hasTransport ? (d.transportRoute || undefined) : undefined,
    transportStop: d.hasTransport ? (d.transportStop || undefined) : undefined,
    hostelResident: d.hasHostel,
    hostelRoom: d.hasHostel ? (d.hostelRoom || undefined) : undefined,
    cafeteriaSubscribed: d.hasCafeteria,
  }
}

// ─── ENROLLMENT WIZARD ────────────────────────────────────────────────────────
const DRAFT_KEY = 'eldermin_enroll_draft'

function EnrollmentWizard({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient()
  const [step, setStep] = useState(1)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [data, setData] = useState<WizardData>(() => {
    try {
      const s = localStorage.getItem(DRAFT_KEY)
      if (s) return JSON.parse(s) as WizardData
    } catch { /* ignore */ }
    return EMPTY
  })

  const { data: enrollmentFields = [] } = useQuery({
    queryKey: ['enrollment-fields'],
    queryFn: studentsService.getEnrollmentFields,
  })

  const submitMutation = useMutation({
    mutationFn: async (d: WizardData) => {
      // Guardians are embedded directly in the create payload now (see
      // buildPayload/toRealGuardian) - previously this made a second,
      // separate createGuardian() call per guardian after the student was
      // already created, which would now double-create every guardian if
      // left in place alongside the embedded array.
      const student = await studentsService.createStudent(buildPayload(d))
      return student
    },
    onSuccess: (student: any) => {
      queryClient.invalidateQueries({ queryKey: ['students'] })
      queryClient.invalidateQueries({ queryKey: ['students-dashboard'] })
      localStorage.removeItem(DRAFT_KEY)
      toast.success(`Enrolled! Admission No: ${student.admissionNo}`)
      onClose()
    },
    onError: (err: any) => toast.error(err.response?.data?.message || 'Enrollment failed'),
  })

  const next = () => {
    const errs = getStepErrors(step, data)
    if (Object.keys(errs).length > 0) { setErrors(errs); return }
    setErrors({})
    setStep(s => Math.min(s + 1, 8))
  }
  const back = () => { setErrors({}); setStep(s => Math.max(s - 1, 1)) }
  const submit = () => {
    const errs = getStepErrors(8, data)
    if (Object.keys(errs).length > 0) { setErrors(errs); return }
    submitMutation.mutate(data)
  }
  const saveDraft = () => { localStorage.setItem(DRAFT_KEY, JSON.stringify(data)); toast.success('Draft saved') }

  const stepProps = { data, setData, errors }

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden" style={{ width:'90vw', height:vh(90), maxWidth:'1200px' }}>
        {/* Header */}
        <div className="bg-[#0C447C] px-6 py-4 shrink-0">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-white font-bold text-base">Student Enrollment Wizard</h2>
              <p className="text-blue-200 text-xs mt-0.5">Step {step} of 8 — {STEP_LABELS[step-1]}</p>
            </div>
            <div className="flex items-center gap-2">
              <button onClick={saveDraft}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs border border-white/30 text-white rounded-lg hover:bg-white/10 font-medium transition-colors">
                Save Draft
              </button>
              <button onClick={onClose} className="p-1.5 text-white/70 hover:text-white hover:bg-white/10 rounded-lg transition-colors">
                <X size={18} />
              </button>
            </div>
          </div>
          <StepIndicator step={step} />
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 bg-white">
          {step === 1 && <Step1Identity    {...stepProps} />}
          {step === 2 && <Step2Contact     {...stepProps} />}
          {step === 3 && <Step3Admission   {...stepProps} />}
          {step === 4 && <Step4Guardian    {...stepProps} />}
          {step === 5 && <Step5Secondary   {...stepProps} />}
          {step === 6 && <Step6Health      {...stepProps} />}
          {step === 7 && <Step7Services    data={data} setData={setData} errors={errors} enrollmentFields={enrollmentFields as EnrollmentFieldItem[]} />}
          {step === 8 && <Step8Review      {...stepProps} />}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-100 flex items-center justify-between shrink-0 bg-slate-50">
          <p className="text-xs text-slate-400">
            {step < 8 ? 'Complete required fields (*) to proceed to next step' : 'Review all information, then confirm and submit'}
          </p>
          <div className="flex gap-3">
            {step > 1 && (
              <button onClick={back} className="flex items-center gap-1.5 px-4 py-2 text-sm border border-slate-200 rounded-lg hover:bg-slate-100 text-slate-600 font-medium">
                <ChevronLeft size={15} />Back
              </button>
            )}
            {step < 8 ? (
              <button onClick={next} className="flex items-center gap-1.5 px-5 py-2 text-sm bg-[#0C447C] text-white rounded-lg hover:bg-[#0b3d6e] font-medium">
                Next<ChevronRight size={15} />
              </button>
            ) : (
              <button onClick={submit} disabled={!data.confirmed || submitMutation.isPending}
                className="flex items-center gap-1.5 px-5 py-2 text-sm bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 font-medium disabled:opacity-50 disabled:cursor-not-allowed">
                <Check size={15} />{submitMutation.isPending ? 'Enrolling…' : 'Submit Enrollment'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

// ─── MANAGE CUSTOM FIELDS MODAL ───────────────────────────────────────────────
const FIELD_TYPES = ['text','number','date','select','multiselect','checkbox','textarea','phone','email']
const SECTIONS    = ['personal','admission','health','services','other']

function ManageCustomFieldsModal({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient()
  const { data: fields = [], isLoading } = useQuery({
    queryKey: ['enrollment-fields'],
    queryFn: studentsService.getEnrollmentFields,
  })
  const [editId, setEditId]   = useState<string | null>(null)
  const [editLabel, setEditLabel] = useState('')
  const [showAdd, setShowAdd] = useState(false)
  const [newF, setNewF] = useState({ label:'', fieldKey:'', fieldType:'text', section:'personal', isRequired:false, options:'' })

  const createMutation = useMutation({
    mutationFn: (payload: any) => studentsService.createEnrollmentField(payload),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['enrollment-fields'] }); toast.success('Field added'); setShowAdd(false); setNewF({ label:'', fieldKey:'', fieldType:'text', section:'personal', isRequired:false, options:'' }) },
    onError: (err: any) => toast.error(err.response?.data?.message || 'Failed'),
  })
  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: any }) => studentsService.updateEnrollmentField(id, payload),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['enrollment-fields'] }); setEditId(null); toast.success('Field updated') },
    onError: (err: any) => toast.error(err.response?.data?.message || 'Cannot update system fields'),
  })
  const deleteMutation = useMutation({
    mutationFn: (id: string) => studentsService.deleteEnrollmentField(id),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['enrollment-fields'] }); toast.success('Field deleted') },
    onError: (err: any) => toast.error(err.response?.data?.message || 'Cannot delete system fields'),
  })

  const allFields = fields as EnrollmentFieldItem[]
  const bySection = allFields.reduce((acc, f) => {
    const s = f.section ?? 'other'
    if (!acc[s]) acc[s] = []
    acc[s].push(f)
    return acc
  }, {} as Record<string, EnrollmentFieldItem[]>)

  const handleKeyGen = (label: string) =>
    label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')

  const addField = () => {
    if (!newF.label.trim()) { toast.error('Label is required'); return }
    const opts = newF.options.split(',').map(o=>o.trim()).filter(Boolean)
    createMutation.mutate({
      label: newF.label, fieldKey: newF.fieldKey || handleKeyGen(newF.label),
      fieldType: newF.fieldType, section: newF.section,
      isRequired: newF.isRequired, options: opts,
    })
  }

  const reorder = (f: EnrollmentFieldItem, dir: -1 | 1) => {
    updateMutation.mutate({ id: f._id, payload: { sortOrder: f.sortOrder + dir } })
  }

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl flex flex-col" style={{ maxHeight:vh(85) }}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 bg-[#0C447C] rounded-t-2xl shrink-0">
          <div>
            <h2 className="font-bold text-white text-sm">Manage Enrollment Fields</h2>
            <p className="text-blue-200 text-xs mt-0.5">{allFields.length} fields · {allFields.filter(f=>!f.isSystemField).length} custom</p>
          </div>
          <div className="flex gap-2">
            <button onClick={() => setShowAdd(s=>!s)} className="flex items-center gap-1.5 px-3 py-1.5 text-xs bg-[#EF9F27] text-white rounded-lg hover:bg-[#d98e22] font-medium">
              <Plus size={13}/>Add Field
            </button>
            <button onClick={onClose} title="Close" className="p-1.5 text-white/70 hover:text-white hover:bg-white/10 rounded-lg"><X size={18}/></button>
          </div>
        </div>

        {/* Add form */}
        {showAdd && (
          <div className="px-5 py-4 border-b border-slate-100 bg-slate-50 shrink-0">
            <p className="font-semibold text-sm text-slate-800 mb-3">New Custom Field</p>
            <div className="grid grid-cols-3 gap-3">
              <F label="Label" required>
                <input value={newF.label} onChange={e=>{ const l=e.target.value; setNewF(p=>({...p, label:l, fieldKey:handleKeyGen(l)})) }} className={IC} placeholder="Field label" />
              </F>
              <F label="Field Key">
                <input value={newF.fieldKey} onChange={e=>setNewF(p=>({...p,fieldKey:e.target.value}))} className={IC} placeholder="auto_generated" />
              </F>
              <F label="Field Type">
                <select value={newF.fieldType} onChange={e=>setNewF(p=>({...p,fieldType:e.target.value}))} className={IC}>
                  {FIELD_TYPES.map(t=><option key={t}>{t}</option>)}
                </select>
              </F>
              <F label="Section">
                <select value={newF.section} onChange={e=>setNewF(p=>({...p,section:e.target.value}))} className={IC}>
                  {SECTIONS.map(s=><option key={s}>{s}</option>)}
                </select>
              </F>
              <F label="Options (comma-separated)" span2={newF.fieldType==='select'||newF.fieldType==='multiselect'}>
                {(newF.fieldType==='select'||newF.fieldType==='multiselect')
                  ? <input value={newF.options} onChange={e=>setNewF(p=>({...p,options:e.target.value}))} className={IC} placeholder="Option 1, Option 2, Option 3" />
                  : <span className="text-xs text-slate-400 py-2 block">N/A for this field type</span>}
              </F>
              <div className="flex items-end">
                <label className="flex items-center gap-2 cursor-pointer mb-1">
                  <input type="checkbox" checked={newF.isRequired} onChange={e=>setNewF(p=>({...p,isRequired:e.target.checked}))} className="w-4 h-4 accent-[#0C447C]" />
                  <span className="text-sm text-slate-700 font-medium">Required</span>
                </label>
              </div>
            </div>
            <div className="flex gap-2 mt-3">
              <button onClick={()=>setShowAdd(false)} className="px-4 py-2 text-sm border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-600 font-medium">Cancel</button>
              <button onClick={addField} disabled={createMutation.isPending} className="px-4 py-2 text-sm bg-[#0C447C] text-white rounded-lg hover:bg-[#0b3d6e] font-medium disabled:opacity-50">
                {createMutation.isPending ? 'Adding…' : 'Add Field'}
              </button>
            </div>
          </div>
        )}

        {/* Fields list */}
        <div className="flex-1 overflow-y-auto">
          {isLoading ? <Spinner /> : Object.entries(bySection).map(([section, sFields]) => (
            <div key={section}>
              <div className="px-5 py-2 bg-slate-50 border-b border-slate-100">
                <p className="text-xs font-bold text-slate-500 uppercase tracking-wide">{section}</p>
              </div>
              {sFields.map(f => (
                <div key={f._id} className="flex items-center gap-3 px-5 py-3 border-b border-slate-50 hover:bg-slate-50">
                  <div className="flex flex-col gap-0.5 shrink-0">
                    <button onClick={()=>reorder(f,-1)} disabled={f.isSystemField} className="p-0.5 text-slate-300 hover:text-slate-500 disabled:cursor-not-allowed"><ArrowUp size={12}/></button>
                    <button onClick={()=>reorder(f,1)}  disabled={f.isSystemField} className="p-0.5 text-slate-300 hover:text-slate-500 disabled:cursor-not-allowed"><ArrowDown size={12}/></button>
                  </div>
                  <div className="flex-1 min-w-0">
                    {editId === f._id ? (
                      <div className="flex gap-2 items-center">
                        <input value={editLabel} onChange={e=>setEditLabel(e.target.value)}
                          className="flex-1 px-2 py-1 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0C447C]" />
                        <button onClick={()=>updateMutation.mutate({ id:f._id, payload:{ label:editLabel } })} className="px-2 py-1 text-xs bg-[#0C447C] text-white rounded-lg">Save</button>
                        <button onClick={()=>setEditId(null)} className="px-2 py-1 text-xs border border-slate-200 rounded-lg">Cancel</button>
                      </div>
                    ) : (
                      <div>
                        <span className="text-sm font-medium text-slate-800">{f.label}</span>
                        <span className="text-xs text-slate-400 ml-2 font-mono">{f.fieldKey}</span>
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge v="gray">{f.fieldType}</Badge>
                    {f.isRequired && <Badge v="amber">Required</Badge>}
                    {f.isSystemField ? <Badge v="navy">System</Badge> : <Badge v="blue">Custom</Badge>}
                  </div>
                  {!f.isSystemField && editId !== f._id && (
                    <div className="flex gap-1 shrink-0">
                      <button onClick={()=>{ setEditId(f._id); setEditLabel(f.label) }} className="p-1.5 text-slate-400 hover:text-amber-600 hover:bg-amber-50 rounded-lg"><Edit2 size={13}/></button>
                      <button onClick={()=>deleteMutation.mutate(f._id)} className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg"><Trash2 size={13}/></button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}


// ─── BULK IMPORT MODAL ─────────────────────────────────────────────────────────
type ImportStep = 'upload' | 'preview' | 'result'

function AssignCampusModal({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient()
  const [campusId, setCampusId] = useState('')
  const [result, setResult] = useState<any>(null)
  const { data: campuses = [] } = useQuery({ queryKey: ['campuses'], queryFn: organizationService.getCampuses })

  const mutation = useMutation({
    mutationFn: () => studentsService.bulkAssignCampus(campusId),
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ['students'] })
      setResult(data)
      toast.success(`Assigned campus to ${data.updated} student${data.updated !== 1 ? 's' : ''}`)
    },
    onError: (err: any) => toast.error(err.response?.data?.message || 'Failed to assign campus'),
  })

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 bg-[#0C447C] rounded-t-2xl">
          <h2 className="font-bold text-white text-sm">Assign Campus to Students</h2>
          <button onClick={onClose} className="p-1.5 text-white/70 hover:text-white hover:bg-white/10 rounded-lg">
            <X size={18} />
          </button>
        </div>
        <div className="p-5 space-y-4">
          <p className="text-sm text-slate-500">
            Backfills a campus only for students that don't already have one assigned —
            this is a one-time fix for students imported before Campuses existed as a
            feature. Existing assignments are never overwritten.
          </p>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Campus</label>
            <select
              value={campusId}
              onChange={e => setCampusId(e.target.value)}
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0C447C]"
            >
              <option value="">Select campus…</option>
              {(campuses as any[]).map((c: any) => <option key={c._id} value={c._id}>{c.name}</option>)}
            </select>
          </div>
          {result && (
            <div className="text-xs bg-slate-50 border border-slate-100 rounded-lg p-3">
              {result.matched} student{result.matched !== 1 ? 's' : ''} had no campus assigned — {result.updated} updated.
            </div>
          )}
        </div>
        <div className="flex justify-end gap-2 px-5 py-4 border-t border-slate-100">
          <button onClick={onClose} className="px-4 py-2 text-sm border border-slate-200 rounded-lg hover:bg-slate-50">Close</button>
          <button
            onClick={() => { if (!campusId) { toast.error('Select a campus first'); return; } mutation.mutate() }}
            disabled={mutation.isPending}
            className="px-4 py-2 text-sm bg-[#0C447C] text-white rounded-lg hover:bg-[#0b3d6e] font-medium disabled:opacity-50"
          >
            {mutation.isPending ? 'Assigning…' : 'Assign Campus'}
          </button>
        </div>
      </div>
    </div>
  )
}

function BulkImportModal({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient()
  const [step, setStep] = useState<ImportStep>('upload')
  const [file, setFile] = useState<File | null>(null)
  const [previewData, setPreviewData] = useState<any>(null)
  const [duplicateAction, setDuplicateAction] = useState<'skip' | 'update' | 'createAnyway'>('skip')
  const [result, setResult] = useState<any>(null)

  const previewMutation = useMutation({
    mutationFn: (f: File) => studentsService.previewBulkImport(f),
    onSuccess: (data: any) => { setPreviewData(data); setStep('preview') },
    onError: (err: any) => toast.error(err.response?.data?.message || 'Failed to parse CSV'),
  })

  const commitMutation = useMutation({
    mutationFn: () => {
      const validRows = (previewData?.preview ?? []).filter((r: any) => r.errors.length === 0)
      return studentsService.commitBulkImport({ rows: validRows, duplicateAction })
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ['students'] })
      queryClient.invalidateQueries({ queryKey: ['students-dashboard'] })
      setResult(data)
      setStep('result')
    },
    onError: (err: any) => toast.error(err.response?.data?.message || 'Import failed'),
  })

  const downloadTemplate = async () => {
    try {
      const blob = await studentsService.getBulkImportTemplate()
      const url = window.URL.createObjectURL(new Blob([blob]))
      const a = document.createElement('a')
      a.href = url
      a.download = 'student-import-template.csv'
      document.body.appendChild(a)
      a.click()
      a.remove()
      window.URL.revokeObjectURL(url)
    } catch {
      toast.error('Failed to download template')
    }
  }

  const handleFileSelect = (f: File | null) => {
    if (!f) return
    if (!f.name.toLowerCase().endsWith('.csv')) { toast.error('Please select a CSV file'); return }
    setFile(f)
  }

  const handlePreview = () => {
    if (!file) { toast.error('Please select a file first'); return }
    previewMutation.mutate(file)
  }

  const reset = () => { setStep('upload'); setFile(null); setPreviewData(null); setResult(null) }

  const validRows = previewData?.preview?.filter((r: any) => r.errors.length === 0) ?? []
  const invalidRows = previewData?.preview?.filter((r: any) => r.errors.length > 0) ?? []
  const duplicateCount = previewData?.duplicates?.length ?? 0

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl flex flex-col" style={{ maxHeight: vh(90) }}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 bg-[#0C447C] rounded-t-2xl shrink-0">
          <div>
            <h2 className="font-bold text-white text-sm">Bulk Import Students</h2>
            <p className="text-blue-200 text-xs mt-0.5">
              {step === 'upload' && 'Step 1 of 3 — Upload CSV'}
              {step === 'preview' && 'Step 2 of 3 — Review & Confirm'}
              {step === 'result' && 'Step 3 of 3 — Import Complete'}
            </p>
          </div>
          <button onClick={onClose} className="p-1.5 text-white/70 hover:text-white hover:bg-white/10 rounded-lg">
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {step === 'upload' && (
            <div className="space-y-4">
              <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-3">
                <AlertCircle size={16} className="text-amber-500 mt-0.5 shrink-0" />
                <div className="text-xs text-amber-700 space-y-1">
                  <p>Download the template first — it includes a guidance row explaining each column, and the importer automatically skips that row and the sample row for you.</p>
                  <ul className="list-disc list-inside space-y-0.5 pl-1">
                    <li>Required: firstName, lastName (leave blank if one name only), dateOfBirth, gender, currentGrade</li>
                    <li>dateOfBirth: DD/MM/YYYY or YYYY-MM-DD</li>
                    <li>gender: male or female</li>
                    <li>If any field (like address) contains a comma, wrap the whole field in quotes — e.g. "House 12, Block A"</li>
                  </ul>
                </div>
              </div>
              <button onClick={downloadTemplate}
                className="flex items-center gap-2 px-4 py-2.5 text-sm border border-[#0C447C] text-[#0C447C] rounded-lg hover:bg-[#0C447C]/5 font-medium w-full justify-center">
                <FileSpreadsheet size={15} />Download CSV Template
              </button>
              <label className="block border-2 border-dashed border-slate-200 rounded-xl p-8 text-center cursor-pointer hover:border-[#0C447C] hover:bg-slate-50 transition-colors">
                <input type="file" accept=".csv" className="hidden"
                  onChange={e => handleFileSelect(e.target.files?.[0] ?? null)} />
                <Upload size={28} className="mx-auto text-slate-300 mb-2" />
                {file ? (
                  <p className="text-sm font-medium text-slate-700">{file.name}</p>
                ) : (
                  <>
                    <p className="text-sm font-medium text-slate-600">Click to select a CSV file</p>
                    <p className="text-xs text-slate-400 mt-1">or drag and drop</p>
                  </>
                )}
              </label>
            </div>
          )}

          {step === 'preview' && previewData && (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-center">
                  <p className="text-2xl font-bold text-emerald-600">{previewData.validRows}</p>
                  <p className="text-xs text-emerald-700 font-medium">Valid Rows</p>
                </div>
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-center">
                  <p className="text-2xl font-bold text-red-500">{previewData.invalidRows}</p>
                  <p className="text-xs text-red-600 font-medium">Invalid Rows</p>
                </div>
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-center">
                  <p className="text-2xl font-bold text-amber-500">{duplicateCount}</p>
                  <p className="text-xs text-amber-700 font-medium">Duplicates Found</p>
                </div>
              </div>

              {duplicateCount > 0 && (
                <div className="p-3 border border-slate-200 rounded-xl">
                  <p className="text-xs font-semibold text-slate-700 mb-2">How should duplicates be handled?</p>
                  <div className="flex gap-3">
                    {(['skip', 'update', 'createAnyway'] as const).map(opt => (
                      <label key={opt} className="flex items-center gap-1.5 cursor-pointer">
                        <input type="radio" name="dupAction" checked={duplicateAction === opt}
                          onChange={() => setDuplicateAction(opt)} className="w-3.5 h-3.5 accent-[#0C447C]" />
                        <span className="text-xs text-slate-600 capitalize">
                          {opt === 'createAnyway' ? 'Create anyway' : opt}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="overflow-y-auto" style={{ maxHeight: '280px' }}>
                  <table className="w-full text-xs">
                    <thead className="bg-slate-50 sticky top-0">
                      <tr>
                        <th className="px-3 py-2 text-left font-semibold text-slate-500">Row</th>
                        <th className="px-3 py-2 text-left font-semibold text-slate-500">Name</th>
                        <th className="px-3 py-2 text-left font-semibold text-slate-500">Grade</th>
                        <th className="px-3 py-2 text-left font-semibold text-slate-500">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(previewData.preview ?? []).map((r: any) => (
                        <tr key={r.row} className={`border-t border-slate-50 ${r.errors.length > 0 ? 'bg-red-50' : ''}`}>
                          <td className="px-3 py-2 text-slate-500">{r.row}</td>
                          <td className="px-3 py-2 text-slate-700">{[r.data.firstName, r.data.lastName].filter(Boolean).join(' ') || '—'}</td>
                          <td className="px-3 py-2 text-slate-500">{r.data.currentGrade || '—'}</td>
                          <td className="px-3 py-2">
                            {r.errors.length > 0 ? (
                              <span className="text-red-600">{r.errors.join('; ')}</span>
                            ) : r.isDuplicate ? (
                              <span className="text-amber-600">Duplicate</span>
                            ) : (
                              <span className="text-emerald-600">Ready</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              {invalidRows.length > 0 && (
                <p className="text-xs text-slate-400">
                  {invalidRows.length} row(s) have errors and will be skipped. Only valid rows will be imported.
                </p>
              )}
            </div>
          )}

          {step === 'result' && result && (
            <div className="text-center py-6 space-y-4">
              <CheckCircle2 size={40} className="mx-auto text-emerald-500" />
              <p className="font-semibold text-slate-800">Import Complete</p>
              <div className="grid grid-cols-3 gap-3 max-w-md mx-auto">
                <div>
                  <p className="text-xl font-bold text-emerald-600">{result.created}</p>
                  <p className="text-xs text-slate-400">Created</p>
                </div>
                <div>
                  <p className="text-xl font-bold text-blue-600">{result.updated}</p>
                  <p className="text-xs text-slate-400">Updated</p>
                </div>
                <div>
                  <p className="text-xl font-bold text-slate-400">{result.skipped}</p>
                  <p className="text-xs text-slate-400">Skipped</p>
                </div>
              </div>
              {result.failed?.length > 0 && (
                <div className="text-left p-3 bg-red-50 border border-red-200 rounded-xl max-w-md mx-auto">
                  <p className="text-xs font-semibold text-red-600 mb-1">{result.failed.length} row(s) failed:</p>
                  {result.failed.map((f: any, i: number) => (
                    <p key={i} className="text-xs text-red-500">Row {f.row}: {f.error}</p>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="px-5 py-4 border-t border-slate-100 flex justify-end gap-2 shrink-0 bg-slate-50">
          {step === 'upload' && (
            <>
              <button onClick={onClose} className="px-4 py-2 text-sm border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-600 font-medium">Cancel</button>
              <button onClick={handlePreview} disabled={!file || previewMutation.isPending}
                className="flex items-center gap-1.5 px-4 py-2 text-sm bg-[#0C447C] text-white rounded-lg hover:bg-[#0b3d6e] font-medium disabled:opacity-50">
                {previewMutation.isPending ? <><Loader2 size={14} className="animate-spin" />Parsing…</> : 'Preview'}
              </button>
            </>
          )}
          {step === 'preview' && (
            <>
              <button onClick={reset} className="px-4 py-2 text-sm border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-600 font-medium">Back</button>
              <button onClick={() => commitMutation.mutate()} disabled={validRows.length === 0 || commitMutation.isPending}
                className="flex items-center gap-1.5 px-4 py-2 text-sm bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 font-medium disabled:opacity-50">
                {commitMutation.isPending ? <><Loader2 size={14} className="animate-spin" />Importing…</> : `Import ${validRows.length} Student(s)`}
              </button>
            </>
          )}
          {step === 'result' && (
            <button onClick={onClose} className="px-4 py-2 text-sm bg-[#0C447C] text-white rounded-lg hover:bg-[#0b3d6e] font-medium">Done</button>
          )}
        </div>
      </div>
    </div>
  )
}

// ─── STUDENTS TAB ─────────────────────────────────────────────────────────────
function MultiSelectFilter({ label, options, selected, onChange }: { label: string; options: string[]; selected: string[]; onChange: (vals: string[]) => void }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('mousedown', onClickOutside)
    return () => document.removeEventListener('mousedown', onClickOutside)
  }, [])
  const toggle = (opt: string) => onChange(selected.includes(opt) ? selected.filter(o => o !== opt) : [...selected, opt])
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen(o => !o)}
        className={`flex items-center gap-1.5 px-3 py-1.5 text-xs border rounded-lg font-medium transition-colors whitespace-nowrap ${selected.length > 0 ? 'border-[#0C447C] bg-blue-50 text-[#0C447C]' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'}`}>
        {label}{selected.length > 0 ? ` (${selected.length})` : ''}<ChevronDown size={12}/>
      </button>
      {open && (
        <div className="absolute z-20 mt-1 w-48 bg-white border border-slate-200 rounded-lg shadow-lg max-h-64 overflow-y-auto">
          {options.length === 0 ? (
            <p className="px-3 py-2 text-xs text-slate-400">No options available</p>
          ) : (
            <>
              {selected.length > 0 && (
                <button onClick={() => onChange([])} className="w-full text-left px-3 py-1.5 text-xs text-red-500 hover:bg-slate-50 border-b border-slate-100">Clear all</button>
              )}
              {options.map(opt => (
                <label key={opt} className="flex items-center gap-2 px-3 py-1.5 text-xs hover:bg-slate-50 cursor-pointer">
                  <input type="checkbox" checked={selected.includes(opt)} onChange={()=>toggle(opt)}/>
                  {opt}
                </label>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  )
}

// A reusable dropdown for grouping several related, less-frequently-used
// actions behind one button - built specifically to fix a real toolbar
// overflow problem: too many equal-weight buttons crammed into one row
// with no way to wrap gracefully, causing visible bleeding/overflow on
// narrower screens. Matches the same click-outside pattern already used
// in MultiSelectFilter.
function ActionsMenu({ label, icon: Icon, items }: { label: string; icon?: LucideIcon; items: { label: string; icon: LucideIcon; onClick: () => void; disabled?: boolean }[] }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('mousedown', onClickOutside)
    return () => document.removeEventListener('mousedown', onClickOutside)
  }, [])
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen(o => !o)}
        className="flex items-center gap-1.5 px-3 py-1.5 text-xs border border-slate-200 bg-white text-slate-600 rounded-lg hover:bg-slate-50 font-medium transition-colors whitespace-nowrap">
        {Icon && <Icon size={13}/>}{label}<ChevronDown size={12}/>
      </button>
      {open && (
        <div className="absolute right-0 z-20 mt-1 w-48 bg-white border border-slate-200 rounded-lg shadow-lg py-1">
          {items.map((item, i) => (
            <button key={i} onClick={() => { item.onClick(); setOpen(false) }} disabled={item.disabled}
              className="w-full flex items-center gap-2 px-3 py-2 text-xs text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed text-left">
              <item.icon size={13}/>{item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function BulkStatusModal({ studentIds, onClose, onDone }: { studentIds: string[]; onClose: () => void; onDone: () => void }) {
  const queryClient = useQueryClient()
  const [status, setStatus] = useState('')
  const [leftDate, setLeftDate] = useState('')
  const [leftReason, setLeftReason] = useState('')
  const needsLeftDetails = ['inactive', 'transferred', 'expelled', 'on_leave', 'academic_gap'].includes(status)

  const mutation = useMutation({
    mutationFn: () => studentsService.bulkUpdateStatus({ studentIds, status, leftDate: leftDate || undefined, leftReason: leftReason || undefined }),
    onSuccess: (res: any) => {
      queryClient.invalidateQueries({ queryKey: ['students'] })
      toast.success(`${res.updated} student${res.updated === 1 ? '' : 's'} updated`)
      onDone()
    },
    onError: (err: any) => toast.error(err.response?.data?.message || 'Failed to update status'),
  })

  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-start justify-center overflow-y-auto py-16 px-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-md relative">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 sticky top-0 bg-white rounded-t-xl">
          <h2 className="font-semibold text-slate-800 text-sm">Change Status — {studentIds.length} student{studentIds.length === 1 ? '' : 's'}</h2>
          <button onClick={onClose} title="Close" className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"><X size={18}/></button>
        </div>
        <div className="p-5">
          <div className="mb-4 text-xs bg-blue-50 text-blue-700 rounded-lg px-3 py-2">
            This changes enrollment status only — nothing is deleted, all history (attendance, fees, results) stays intact and this can always be reversed.
          </div>
          <F label="New Status" required>
            <select value={status} onChange={e=>setStatus(e.target.value)} className={IC}>
              <option value="">— select —</option>
              <option value="active">Active</option>
              <option value="on_leave">On Leave (suspended)</option>
              <option value="academic_gap">Academic Year Gap (e.g. Hifz)</option>
              <option value="inactive">Left / Withdrawn</option>
              <option value="transferred">Transferred</option>
              <option value="graduated">Graduated</option>
              <option value="expelled">Expelled</option>
            </select>
          </F>
          {needsLeftDetails && (
            <div className="grid grid-cols-2 gap-3 mt-3">
              <F label={status === 'academic_gap' ? 'Gap Start Date' : 'Date'}>
                <input type="date" value={leftDate} onChange={e=>setLeftDate(e.target.value)} className={IC}/>
              </F>
              <F label="Reason">
                <input value={leftReason} onChange={e=>setLeftReason(e.target.value)} className={IC}
                  placeholder={status === 'academic_gap' ? 'e.g. Hifz Program' : 'Optional'}/>
              </F>
            </div>
          )}
          <div className="flex gap-2 mt-5">
            <button onClick={onClose} className="flex-1 py-2 text-sm border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-600 font-medium">Cancel</button>
            <button onClick={()=>mutation.mutate()} disabled={!status || mutation.isPending} className="flex-1 py-2 text-sm bg-[#0C447C] text-white rounded-lg hover:bg-[#0b3d6e] font-medium disabled:opacity-50">
              {mutation.isPending ? 'Updating…' : 'Apply'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

function BulkClassSectionModal({ studentIds, onClose, onDone }: { studentIds: string[]; onClose: () => void; onDone: () => void }) {
  const queryClient = useQueryClient()
  const [grade, setGrade] = useState('')
  const [section, setSection] = useState('')

  const mutation = useMutation({
    mutationFn: () => studentsService.bulkAssignClassSection({ studentIds, grade, section: section || undefined }),
    onSuccess: (res: any) => {
      queryClient.invalidateQueries({ queryKey: ['students'] })
      queryClient.invalidateQueries({ queryKey: ['students-grades-sections'] })
      toast.success(`${res.updated} student${res.updated === 1 ? '' : 's'} assigned to ${res.grade}${res.section ? ` - ${res.section}` : ''}`)
      onDone()
    },
    onError: (err: any) => toast.error(err.response?.data?.message || 'Failed to assign class/section'),
  })

  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-start justify-center overflow-y-auto py-16 px-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-md relative">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 sticky top-0 bg-white rounded-t-xl">
          <h2 className="font-semibold text-slate-800 text-sm">Assign Class & Section — {studentIds.length} student{studentIds.length === 1 ? '' : 's'}</h2>
          <button onClick={onClose} title="Close" className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"><X size={18}/></button>
        </div>
        <div className="p-5">
          <div className="mb-4 text-xs bg-blue-50 text-blue-700 rounded-lg px-3 py-2">
            Moves every selected student to the class/section you pick below — pulled straight from Institution Setup → Classes & Sections, so it always matches a real class.
          </div>
          <div className="space-y-3">
            <GradeLevelDropdown value={grade} onChange={(v) => { setGrade(v); setSection('') }} />
            <SectionDropdown value={section} onChange={setSection} gradeLevel={grade} />
          </div>
          <div className="flex gap-2 mt-5">
            <button onClick={onClose} className="flex-1 py-2 text-sm border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-600 font-medium">Cancel</button>
            <button onClick={()=>mutation.mutate()} disabled={!grade || mutation.isPending} className="flex-1 py-2 text-sm bg-[#0C447C] text-white rounded-lg hover:bg-[#0b3d6e] font-medium disabled:opacity-50">
              {mutation.isPending ? 'Assigning…' : 'Apply'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

function BulkProgramSwitchModal({ studentIds, onClose, onDone }: { studentIds: string[]; onClose: () => void; onDone: () => void }) {
  const queryClient = useQueryClient()
  const [grade, setGrade] = useState('')
  const [section, setSection] = useState('')
  const [assignClass, setAssignClass] = useState(true)

  const mutation = useMutation({
    mutationFn: () => studentsService.bulkSwitchProgram({
      studentIds, programType: 'k12',
      grade: assignClass && grade ? grade : undefined,
      section: assignClass && grade && section ? section : undefined,
    }),
    onSuccess: (res: any) => {
      queryClient.invalidateQueries({ queryKey: ['students'] })
      queryClient.invalidateQueries({ queryKey: ['students-grades-sections'] })
      toast.success(`${res.updated} student${res.updated === 1 ? '' : 's'} switched to K-12${res.grade ? ` and assigned to ${res.grade}${res.section ? ` - ${res.section}` : ''}` : ''}`)
      onDone()
    },
    onError: (err: any) => toast.error(err.response?.data?.message || 'Failed to switch program'),
  })

  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-start justify-center overflow-y-auto py-16 px-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-md relative">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 sticky top-0 bg-white rounded-t-xl">
          <h2 className="font-semibold text-slate-800 text-sm">Switch to K-12 — {studentIds.length} student{studentIds.length === 1 ? '' : 's'}</h2>
          <button onClick={onClose} title="Close" className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"><X size={18}/></button>
        </div>
        <div className="p-5">
          <div className="mb-4 text-xs bg-blue-50 text-blue-700 rounded-lg px-3 py-2">
            Moves every selected student from the Early Years program into K-12 — e.g. a PreK/KG cohort graduating into Grade 1 for a new academic year.
          </div>
          <div className="mb-4 text-xs bg-amber-50 text-amber-700 rounded-lg px-3 py-2">
            Early Years care records, observations and portfolio entries stay on each student's record and remain fully accessible — they just stop appearing on ECE module rosters/dashboards once a student is marked K-12.
          </div>
          <label className="flex items-center gap-2 text-xs font-medium text-slate-600 mb-3">
            <input type="checkbox" checked={assignClass} onChange={e => setAssignClass(e.target.checked)} />
            Also assign their new class/section now
          </label>
          {assignClass && (
            <div className="space-y-3">
              <GradeLevelDropdown value={grade} onChange={(v) => { setGrade(v); setSection('') }} />
              <SectionDropdown value={section} onChange={setSection} gradeLevel={grade} />
            </div>
          )}
          <div className="flex gap-2 mt-5">
            <button onClick={onClose} className="flex-1 py-2 text-sm border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-600 font-medium">Cancel</button>
            <button onClick={()=>mutation.mutate()} disabled={(assignClass && !grade) || mutation.isPending} className="flex-1 py-2 text-sm bg-[#0C447C] text-white rounded-lg hover:bg-[#0b3d6e] font-medium disabled:opacity-50">
              {mutation.isPending ? 'Switching…' : 'Switch to K-12'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

const NAME_CASE_OPTIONS: { value: string; label: string }[] = [
  { value: '', label: "Don't change" },
  { value: 'upper', label: 'CAPITAL LETTERS' },
  { value: 'title', label: 'Title Case' },
]

function BulkNameCaseModal({ studentIds, onClose, onDone }: { studentIds: string[]; onClose: () => void; onDone: () => void }) {
  const queryClient = useQueryClient()
  const [firstNameCase, setFirstNameCase] = useState('')
  const [lastNameCase, setLastNameCase] = useState('')

  const mutation = useMutation({
    mutationFn: () => studentsService.bulkFixNameCase({
      studentIds,
      firstNameCase: firstNameCase || undefined,
      lastNameCase: lastNameCase || undefined,
    }),
    onSuccess: (res: any) => {
      queryClient.invalidateQueries({ queryKey: ['students'] })
      toast.success(`${res.updated} student${res.updated === 1 ? '' : 's'} updated${res.matched > res.updated ? ` (${res.matched - res.updated} already matched)` : ''}`)
      onDone()
    },
    onError: (err: any) => toast.error(err.response?.data?.message || 'Failed to change name case'),
  })

  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-start justify-center overflow-y-auto py-16 px-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-md relative">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 sticky top-0 bg-white rounded-t-xl">
          <h2 className="font-semibold text-slate-800 text-sm">Fix Name Case — {studentIds.length} student{studentIds.length === 1 ? '' : 's'}</h2>
          <button onClick={onClose} title="Close" className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"><X size={18}/></button>
        </div>
        <div className="p-5">
          <div className="mb-4 text-xs bg-blue-50 text-blue-700 rounded-lg px-3 py-2">
            Fixes inconsistent casing (e.g. ALL CAPS from a CSV import) for every selected student. Pick a style for First Name, Last Name, or both — leave either on "Don't change" to skip it.
          </div>
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">First Name</label>
              <select value={firstNameCase} onChange={e => setFirstNameCase(e.target.value)}
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0C447C]">
                {NAME_CASE_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Last Name</label>
              <select value={lastNameCase} onChange={e => setLastNameCase(e.target.value)}
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0C447C]">
                {NAME_CASE_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>
          </div>
          <div className="flex gap-2 mt-5">
            <button onClick={onClose} className="flex-1 py-2 text-sm border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-600 font-medium">Cancel</button>
            <button onClick={()=>mutation.mutate()} disabled={(!firstNameCase && !lastNameCase) || mutation.isPending} className="flex-1 py-2 text-sm bg-[#0C447C] text-white rounded-lg hover:bg-[#0b3d6e] font-medium disabled:opacity-50">
              {mutation.isPending ? 'Updating…' : 'Apply'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

function StudentsTab() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  // Class/section filters, search and page used to be plain useState -
  // which reset to defaults every time this page remounted, including
  // the very common "open a student's profile, then click Back" round
  // trip. Teachers reported having to reselect the class and section
  // every single time they edited a student. Lifted into the URL's own
  // search params instead: they survive a remount because they live in
  // the URL itself, and the Back button in StudentProfile now does a
  // real history back (navigate(-1)) that lands on this exact URL,
  // filters and all, instead of a hardcoded '/students'.
  const [searchParams, setSearchParams] = useSearchParams()
  const updateParams = useCallback((updates: Record<string, string[] | string | number | undefined>) => {
    setSearchParams(prev => {
      const next = new URLSearchParams(prev)
      for (const [key, value] of Object.entries(updates)) {
        next.delete(key)
        if (value === undefined || value === '') continue
        if (Array.isArray(value)) value.forEach(v => next.append(key, v))
        else next.set(key, String(value))
      }
      return next
    }, { replace: true })
  }, [setSearchParams])

  const urlSearch = searchParams.get('q') || ''
  // Typing stays purely local (no URL write per keystroke); only the
  // settled, debounced value is pushed into the URL, same timing as the
  // original debounce - just with the end result persisted somewhere
  // that survives a remount instead of a useState that didn't.
  const [search, setSearch] = useState(urlSearch)
  const [debouncedSearch, setDebounced] = useState(urlSearch)
  const [showWizard, setShowWizard]   = useState(false)
  const [showManage, setShowManage]   = useState(false)
  const [showBulkImport, setShowBulkImport] = useState(false)
  const [showAssignCampus, setShowAssignCampus] = useState(false)
  const [showPrintReport, setShowPrintReport] = useState(false)
  const [showGrRegister, setShowGrRegister] = useState(false)
  const [showIdCards, setShowIdCards] = useState(false)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [showStatusModal, setShowStatusModal] = useState(false)
  const [showClassSectionModal, setShowClassSectionModal] = useState(false)
  const [showProgramSwitchModal, setShowProgramSwitchModal] = useState(false)
  const [showNameCaseModal, setShowNameCaseModal] = useState(false)
  const gradeFilter = useMemo(() => searchParams.getAll('grade'), [searchParams])
  const sectionFilter = useMemo(() => searchParams.getAll('section'), [searchParams])
  const setGradeFilter = (v: string[]) => updateParams({ grade: v })
  const setSectionFilter = (v: string[]) => updateParams({ section: v })
  const page = Number(searchParams.get('page')) || 1
  const setPage = (p: number) => updateParams({ page: p > 1 ? p : undefined })
  const limit = Number(searchParams.get('limit')) || 20
  const setLimit = (l: number) => updateParams({ limit: l !== 20 ? l : undefined })

  useEffect(() => {
    const t = setTimeout(() => { setDebounced(search); updateParams({ q: search }) }, 400)
    return () => clearTimeout(t)
  }, [search]) // eslint-disable-line react-hooks/exhaustive-deps

  // Only reset to page 1 when search/filters actually change the result
  // set - not on first mount, where `page` may already be >1 from the URL
  // (e.g. navigating back after having paged forward), and not on every
  // searchParams change in general: gradeFilter/sectionFilter are new
  // array instances every render (useMemo keyed on the searchParams
  // object, which react-router hands back as a new instance on every
  // navigation - including just paging), so depending on the arrays
  // themselves would re-fire this on every page change and immediately
  // stomp it back to page 1. Depend on their actual content instead.
  const gradeKey = gradeFilter.join('|')
  const sectionKey = sectionFilter.join('|')
  const firstRun = useRef(true)
  useEffect(() => {
    if (firstRun.current) { firstRun.current = false; return }
    setPage(1)
  }, [debouncedSearch, gradeKey, sectionKey]) // eslint-disable-line react-hooks/exhaustive-deps

  const { data: studentsData, isLoading } = useStudents({
    search: debouncedSearch || undefined, page, limit,
    grade: gradeFilter.length ? gradeFilter : undefined,
    section: sectionFilter.length ? sectionFilter : undefined,
  })
  const { data: filterOptions } = useQuery({ queryKey: ['students-grades-sections'], queryFn: studentsService.getDistinctGradesSections })

  const rows = ((studentsData as any)?.data ?? []) as any[]
  const meta = (studentsData as any)?.meta ?? { total: rows.length, pages: 1 }
  const fullName = useCallback((s: any) =>
    [s?.firstName, s?.lastName].filter(Boolean).join(' ') || '—', [])

  const deleteMutation = useMutation({
    mutationFn: (id: string) => studentsService.deleteStudent(id),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['students'] }); toast.success('Student record deleted') },
    onError: (err: any) => toast.error(err.response?.data?.message || 'Could not delete'),
  })
  const toggleSelect = (id: string) => setSelectedIds(prev => { const next = new Set(prev); next.has(id) ? next.delete(id) : next.add(id); return next })
  const toggleSelectAll = () => setSelectedIds(prev => prev.size === rows.length ? new Set() : new Set(rows.map((r: any) => r._id)))

  return (
    <Card>
      <CardHeader title="Student Directory" sub={`${rows.length} students`} actions={
        <>
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search by name, GR #, admission #, phone…"
              title="Searches name, GR #, admission #, guardian phone and email. If more than one student shares the same GR # or admission #, all of them will show up here."
              className="pl-9 pr-4 py-1.5 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#0C447C] w-64" />
          </div>
          <MultiSelectFilter label="Class" options={(filterOptions as any)?.grades || []} selected={gradeFilter} onChange={setGradeFilter}/>
          <MultiSelectFilter label="Section" options={(filterOptions as any)?.sections || []} selected={sectionFilter} onChange={setSectionFilter}/>
          <Btn variant="secondary"><Download size={13}/>Export</Btn>
          <button onClick={() => setShowClassSectionModal(true)} disabled={selectedIds.size === 0}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs border border-slate-200 bg-white text-slate-600 rounded-lg hover:bg-slate-50 font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap">
            <GraduationCap size={13}/>Assign Class{selectedIds.size > 0 ? ` (${selectedIds.size})` : ''}
          </button>
          <button onClick={() => setShowStatusModal(true)} disabled={selectedIds.size === 0}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs border border-slate-200 bg-white text-slate-600 rounded-lg hover:bg-slate-50 font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap">
            <UserMinus size={13}/>Change Status{selectedIds.size > 0 ? ` (${selectedIds.size})` : ''}
          </button>
          <button onClick={() => setShowProgramSwitchModal(true)} disabled={selectedIds.size === 0}
            title="Move selected students from Early Years into K-12"
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs border border-slate-200 bg-white text-slate-600 rounded-lg hover:bg-slate-50 font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap">
            <TrendingUp size={13}/>Switch to K-12{selectedIds.size > 0 ? ` (${selectedIds.size})` : ''}
          </button>
          <ActionsMenu label="Reports" icon={Printer} items={[
            { label: 'Print Report', icon: Printer, onClick: () => setShowPrintReport(true) },
            { label: 'GR Register', icon: Printer, onClick: () => setShowGrRegister(true) },
            { label: 'ID Cards', icon: IdCard, onClick: () => setShowIdCards(true) },
          ]}/>
          <ActionsMenu label="More" items={[
            { label: 'Bulk Import', icon: Upload, onClick: () => setShowBulkImport(true) },
            { label: 'Assign Campus', icon: Building2, onClick: () => setShowAssignCampus(true) },
            {
              label: `Fix Name Case${selectedIds.size > 0 ? ` (${selectedIds.size})` : ''}`, icon: Edit2,
              onClick: () => { if (selectedIds.size === 0) { toast.error('Select students first'); return; } setShowNameCaseModal(true) },
            },
            { label: 'Custom Fields', icon: Settings, onClick: () => setShowManage(true) },
          ]}/>
          <button onClick={() => setShowWizard(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs bg-[#0C447C] text-white rounded-lg hover:bg-[#0b3d6e] font-medium transition-colors whitespace-nowrap">
            <Plus size={13}/>Enroll Student
          </button>
        </>
      }/>
      {isLoading ? <Spinner /> : (
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-100">
                <th className="px-4 py-3 w-8"><input type="checkbox" checked={rows.length > 0 && selectedIds.size === rows.length} onChange={toggleSelectAll}/></th>
                {['Student','Guardian','Class & Section','Monthly Tuition Fee','Status','Actions'].map(c => (
                  <th key={c} className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr><td colSpan={7} className="px-4 py-10 text-center text-sm text-slate-400">No students found. Click "Enroll Student" to get started.</td></tr>
              ) : rows.map((s: any) => {
                const idLine = [
                  s.grNo ? `GR ${s.grNo}` : null,
                  s.currentRollNumber ? `Roll ${s.currentRollNumber}` : null,
                  s.familyCode ? `Fam ${s.familyCode}` : null,
                  s.rfid ? `RFID ${s.rfid}` : null,
                  s.admissionDate ? new Date(s.admissionDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : null,
                ].filter(Boolean).join(' · ');
                return (
                <tr key={s._id} className="border-t border-slate-50 hover:bg-slate-50">
                  <td className="px-4 py-3"><input type="checkbox" checked={selectedIds.has(s._id)} onChange={()=>toggleSelect(s._id)}/></td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <StudentAvatar student={s} />
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-800 truncate">{fullName(s)}</div>
                        <div className="text-[11px] text-slate-400 truncate">{idLine || '—'}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {(s.guardians || []).length === 0 ? <span className="text-xs text-slate-400">—</span> : (
                      <div className="space-y-1">
                        {s.guardians.slice(0, 2).map((g: any, i: number) => (
                          <div key={i}>
                            <div className="text-xs font-medium text-slate-700">{g.name}{g.relation ? ` (${g.relation})` : ''}</div>
                            <div className="text-[11px] text-slate-400">{g.phone || '—'}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {s.currentGrade || '—'}{s.currentSection ? ` - ${s.currentSection}` : ''}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {s.monthlyTuitionFee != null ? `PKR ${Number(s.monthlyTuitionFee).toLocaleString()}` : '—'}
                  </td>
                  <td className="px-4 py-3"><Badge v={statusBV(s.status)}>{s.status?.replace(/_/g, ' ')}</Badge></td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <button onClick={() => navigate(`/students/${s._id}`)}
                        className="flex items-center gap-1.5 px-3 py-1.5 text-xs border border-[#0C447C] text-[#0C447C] rounded-lg hover:bg-[#0C447C] hover:text-white font-medium transition-colors whitespace-nowrap">
                        <ExternalLink size={11}/>View Profile
                      </button>
                      <button onClick={() => { setSelectedIds(new Set([s._id])); setShowClassSectionModal(true) }}
                        className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg" title="Assign class & section">
                        <GraduationCap size={13}/>
                      </button>
                      <button onClick={() => { setSelectedIds(new Set([s._id])); setShowStatusModal(true) }}
                        className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg" title="Change status">
                        <UserMinus size={13}/>
                      </button>
                      <button onClick={() => { if (confirm(`Delete ${fullName(s)}'s record? This can't be undone. Only works if they have no real recorded activity.`)) deleteMutation.mutate(s._id) }}
                        className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg" title="Delete (only if no real activity)">
                        <Trash2 size={13}/>
                      </button>
                    </div>
                  </td>
                </tr>
              )})}
            </tbody>
          </table>
        </div>
      )}
      <Pagination total={meta.total ?? rows.length} showing={rows.length}
        page={page} pages={meta.pages ?? 1} limit={limit}
        onPageChange={setPage} onLimitChange={(l) => updateParams({ limit: l !== 20 ? l : undefined, page: undefined })} />
      {showWizard && <EnrollmentWizard onClose={() => setShowWizard(false)} />}
      {showStatusModal && (
        <BulkStatusModal
          studentIds={Array.from(selectedIds)}
          onClose={() => setShowStatusModal(false)}
          onDone={() => { setSelectedIds(new Set()); setShowStatusModal(false) }}
        />
      )}
      {showClassSectionModal && (
        <BulkClassSectionModal
          studentIds={Array.from(selectedIds)}
          onClose={() => setShowClassSectionModal(false)}
          onDone={() => { setSelectedIds(new Set()); setShowClassSectionModal(false) }}
        />
      )}
      {showProgramSwitchModal && (
        <BulkProgramSwitchModal
          studentIds={Array.from(selectedIds)}
          onClose={() => setShowProgramSwitchModal(false)}
          onDone={() => { setSelectedIds(new Set()); setShowProgramSwitchModal(false) }}
        />
      )}
      {showNameCaseModal && (
        <BulkNameCaseModal
          studentIds={Array.from(selectedIds)}
          onClose={() => setShowNameCaseModal(false)}
          onDone={() => { setSelectedIds(new Set()); setShowNameCaseModal(false) }}
        />
      )}
      {showManage && <ManageCustomFieldsModal onClose={() => setShowManage(false)} />}
      {showBulkImport && <BulkImportModal onClose={() => setShowBulkImport(false)} />}
      {showAssignCampus && <AssignCampusModal onClose={() => setShowAssignCampus(false)} />}
      {showPrintReport && <PrintReportModal onClose={() => setShowPrintReport(false)} />}
      {showGrRegister && <GrRegisterModal onClose={() => setShowGrRegister(false)} />}
      {showIdCards && <IdCardModal entityType="student" preselectedIds={Array.from(selectedIds)} onClose={() => setShowIdCards(false)} />}
    </Card>
  )
}

// ─── PRINT STUDENT LIST REPORT MODAL ──────────────────────────────────────────
const STATUS_OPTIONS = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive / Left' },
  { value: 'on_leave', label: 'On Leave' },
  { value: 'academic_gap', label: 'Academic Year Gap' },
  { value: 'transferred', label: 'Transferred' },
  { value: 'graduated', label: 'Graduated' },
  { value: 'expelled', label: 'Expelled' },
]

function PrintReportModal({ onClose }: { onClose: () => void }) {
  const { data: filterOptions } = useQuery({
    queryKey: ['students', 'filter-options'],
    queryFn: () => studentsService.getDistinctGradesSections(),
  })
  const grades: string[] = (filterOptions as any)?.grades || []
  const sections: string[] = (filterOptions as any)?.sections || []
  const [selectedGrades, setSelectedGrades] = useState<Set<string>>(new Set())
  const [selectedSections, setSelectedSections] = useState<Set<string>>(new Set())
  const [selectedStatuses, setSelectedStatuses] = useState<Set<string>>(new Set(['active']))
  const [generating, setGenerating] = useState(false)

  const toggle = (set: Set<string>, setter: (s: Set<string>) => void, value: string) => {
    const next = new Set(set)
    next.has(value) ? next.delete(value) : next.add(value)
    setter(next)
  }

  const handleGenerate = async () => {
    setGenerating(true)
    try {
      await studentsService.generateStudentListPdf({
        grades: selectedGrades.size > 0 ? Array.from(selectedGrades) : undefined,
        sections: selectedSections.size > 0 ? Array.from(selectedSections) : undefined,
        statuses: selectedStatuses.size > 0 ? Array.from(selectedStatuses) : undefined,
      })
      toast.success('Report generated')
      onClose()
    } catch {
      toast.error('Failed to generate report — please try again')
    } finally {
      setGenerating(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg flex flex-col" style={{ maxHeight: vh(85) }}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 bg-[#0C447C] rounded-t-2xl shrink-0">
          <div>
            <h2 className="font-bold text-white text-sm">Print Student List Report</h2>
            <p className="text-blue-200 text-xs mt-0.5">Admission No, guardians with CNIC, age, B-Form, address</p>
          </div>
          <button onClick={onClose} title="Close" className="p-1.5 text-white/70 hover:text-white hover:bg-white/10 rounded-lg"><X size={18} /></button>
        </div>
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          <div>
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-bold text-slate-700 uppercase tracking-wide">Class / Grade</p>
              <span className="text-[10px] text-slate-400">{selectedGrades.size === 0 ? 'All grades' : `${selectedGrades.size} selected`}</span>
            </div>
            <div className="grid grid-cols-3 gap-1.5 max-h-32 overflow-y-auto p-2 border border-slate-200 rounded-lg">
              {grades.length === 0 && <p className="text-xs text-slate-400 italic col-span-3">No grade data found on existing students yet.</p>}
              {grades.map(g => (
                <label key={g} className="flex items-center gap-1.5 text-xs cursor-pointer">
                  <input type="checkbox" checked={selectedGrades.has(g)}
                    onChange={() => toggle(selectedGrades, setSelectedGrades, g)}
                    className="w-3.5 h-3.5 accent-[#0C447C]" />
                  {g}
                </label>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-bold text-slate-700 uppercase tracking-wide">Section</p>
              <span className="text-[10px] text-slate-400">{selectedSections.size === 0 ? 'All sections' : `${selectedSections.size} selected`}</span>
            </div>
            {sections.length === 0 ? (
              <p className="text-xs text-slate-400 italic">No section data found on existing students yet.</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {sections.map(s => (
                  <label key={s} className="flex items-center gap-1.5 text-xs cursor-pointer border border-slate-200 rounded-lg px-2 py-1">
                    <input type="checkbox" checked={selectedSections.has(s)}
                      onChange={() => toggle(selectedSections, setSelectedSections, s)}
                      className="w-3.5 h-3.5 accent-[#0C447C]" />
                    {s}
                  </label>
                ))}
              </div>
            )}
          </div>

          <div>
            <p className="text-xs font-bold text-slate-700 uppercase tracking-wide mb-2">Status</p>
            <div className="grid grid-cols-2 gap-1.5">
              {STATUS_OPTIONS.map(opt => (
                <label key={opt.value} className="flex items-center gap-1.5 text-xs cursor-pointer">
                  <input type="checkbox" checked={selectedStatuses.has(opt.value)}
                    onChange={() => toggle(selectedStatuses, setSelectedStatuses, opt.value)}
                    className="w-3.5 h-3.5 accent-[#0C447C]" />
                  {opt.label}
                </label>
              ))}
            </div>
            <p className="text-[10px] text-slate-400 mt-2">
              Note: the system doesn't currently track a separate "Suspended" status — closest matches are Inactive/Left or On Leave.
            </p>
          </div>
        </div>
        <div className="px-5 py-4 border-t border-slate-100 flex justify-end gap-2 shrink-0 bg-slate-50 rounded-b-2xl">
          <Btn onClick={onClose}>Cancel</Btn>
          <button onClick={handleGenerate} disabled={generating}
            className="flex items-center gap-1.5 px-4 py-1.5 text-xs bg-[#0C447C] text-white rounded-lg hover:bg-[#0b3d6e] font-medium disabled:opacity-50">
            {generating ? 'Generating…' : <><Printer size={13} /> Generate PDF</>}
          </button>
        </div>
      </div>
    </div>
  )
}

// ─── GR REGISTER MODAL ────────────────────────────────────────────────────────
// Separate from PrintReportModal - a genuinely different report with a
// different purpose, column set, and filter set (campus/institution
// matter here specifically because this report is grouped by class and
// commonly generated per-campus, unlike the general student list report).
function GrRegisterModal({ onClose }: { onClose: () => void }) {
  const { data: filterOptions } = useQuery({
    queryKey: ['students', 'filter-options'],
    queryFn: () => studentsService.getDistinctGradesSections(),
  })
  const grades: string[] = (filterOptions as any)?.grades || []
  const sections: string[] = (filterOptions as any)?.sections || []
  const [selectedGrades, setSelectedGrades] = useState<Set<string>>(new Set())
  const [selectedSections, setSelectedSections] = useState<Set<string>>(new Set())
  const [campusId, setCampusId] = useState('')
  const [institutionId, setInstitutionId] = useState('')
  const [generating, setGenerating] = useState(false)
  const { data: institutions = [] } = useQuery({ queryKey: ['institutions-for-gr-register'], queryFn: organizationService.getInstitutions })

  const toggle = (set: Set<string>, setter: (s: Set<string>) => void, value: string) => {
    const next = new Set(set)
    next.has(value) ? next.delete(value) : next.add(value)
    setter(next)
  }

  const handleGenerate = async () => {
    setGenerating(true)
    try {
      await studentsService.generateGrRegisterPdf({
        grades: selectedGrades.size > 0 ? Array.from(selectedGrades) : undefined,
        sections: selectedSections.size > 0 ? Array.from(selectedSections) : undefined,
        campusId: campusId || undefined,
        institutionId: institutionId || undefined,
      })
      toast.success('GR Register generated')
      onClose()
    } catch {
      toast.error('Failed to generate GR Register — please try again')
    } finally {
      setGenerating(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg flex flex-col" style={{ maxHeight: vh(85) }}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 bg-[#0C447C] rounded-t-2xl shrink-0">
          <div>
            <h2 className="font-bold text-white text-sm">GR Register</h2>
            <p className="text-blue-200 text-xs mt-0.5">Grouped by class · GR No, Admission #, Family Code, guardian contact, per-class and grand totals</p>
          </div>
          <button onClick={onClose} title="Close" className="p-1.5 text-white/70 hover:text-white hover:bg-white/10 rounded-lg"><X size={18} /></button>
        </div>
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          <div>
            <label className="text-xs font-bold text-slate-700 uppercase tracking-wide block mb-2">Campus</label>
            <CampusDropdown value={campusId} onChange={v => { setCampusId(v); setInstitutionId('') }} label="" />
            <p className="text-[10px] text-slate-400 mt-1">Leave blank to include all campuses. Also determines the logo used, unless you pick an Institution below.</p>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700 uppercase tracking-wide block mb-2">Institution / Logo Override</label>
            <select value={institutionId} onChange={e => setInstitutionId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0C447C]">
              <option value="">Auto-detect from campus (if selected)</option>
              {(institutions as any[]).map((inst: any) => <option key={inst._id} value={inst._id}>{inst.name}</option>)}
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-bold text-slate-700 uppercase tracking-wide">Class / Grade</p>
              <span className="text-[10px] text-slate-400">{selectedGrades.size === 0 ? 'All grades' : `${selectedGrades.size} selected`}</span>
            </div>
            <div className="grid grid-cols-3 gap-1.5 max-h-32 overflow-y-auto p-2 border border-slate-200 rounded-lg">
              {grades.length === 0 && <p className="text-xs text-slate-400 italic col-span-3">No grade data found on existing students yet.</p>}
              {grades.map(g => (
                <label key={g} className="flex items-center gap-1.5 text-xs cursor-pointer">
                  <input type="checkbox" checked={selectedGrades.has(g)}
                    onChange={() => toggle(selectedGrades, setSelectedGrades, g)}
                    className="w-3.5 h-3.5 accent-[#0C447C]" />
                  {g}
                </label>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-bold text-slate-700 uppercase tracking-wide">Section</p>
              <span className="text-[10px] text-slate-400">{selectedSections.size === 0 ? 'All sections' : `${selectedSections.size} selected`}</span>
            </div>
            {sections.length === 0 ? (
              <p className="text-xs text-slate-400 italic">No section data found on existing students yet.</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {sections.map(s => (
                  <label key={s} className="flex items-center gap-1.5 text-xs cursor-pointer border border-slate-200 rounded-lg px-2 py-1">
                    <input type="checkbox" checked={selectedSections.has(s)}
                      onChange={() => toggle(selectedSections, setSelectedSections, s)}
                      className="w-3.5 h-3.5 accent-[#0C447C]" />
                    {s}
                  </label>
                ))}
              </div>
            )}
          </div>
        </div>
        <div className="flex items-center justify-end gap-2 px-5 py-4 border-t border-slate-100 shrink-0">
          <button onClick={onClose} className="px-4 py-2 text-xs border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-600 font-medium">Cancel</button>
          <button onClick={handleGenerate} disabled={generating}
            className="px-4 py-2 text-xs bg-[#0C447C] text-white rounded-lg hover:bg-[#0b3d6e] font-medium disabled:opacity-50">
            {generating ? 'Generating…' : 'Generate GR Register'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ─── ADD GUARDIAN MODAL ───────────────────────────────────────────────────────
function AddGuardianModal({ onClose, onSave, isPending, prefill }: {
  onClose: () => void; onSave: (data: any) => void; isPending: boolean
  prefill?: { name: string; relation: string; phone: string; email?: string; occupation?: string; employer?: string; excludeIds?: string[] } | null
}) {
  const [studentId, setStudentId] = useState('')
  const isLinking = !!prefill
  const [nameParts] = useState(() => {
    if (!prefill) return { firstName: '', lastName: '' }
    const parts = prefill.name.trim().split(' ')
    return { firstName: parts[0] || '', lastName: parts.slice(1).join(' ') || '' }
  })
  const [f, setF] = useState({
    firstName: nameParts.firstName, lastName: nameParts.lastName,
    relation: prefill?.relation || 'guardian',
    phone: prefill?.phone || '', email: prefill?.email || '',
    occupation: prefill?.occupation || '', employer: prefill?.employer || '',
  })
  const set = (k: keyof typeof f, v: string) => setF(p => ({ ...p, [k]: v }))
  const submit = () => {
    if (!studentId) { toast.error('Select the student this guardian belongs to'); return }
    if (!f.firstName || !f.lastName || !f.phone) { toast.error('Name and phone required'); return }
    onSave({ studentId, firstName:f.firstName, lastName:f.lastName, relation:f.relation, phone:f.phone, email:f.email||undefined, occupation:f.occupation||undefined, employer:f.employer||undefined })
  }
  // Once a person is already a real guardian, their identity/contact details
  // should only ever be edited in one place (their existing record) - letting
  // them be retyped here risks a typo creating a second, slightly different
  // "same" person across two children, which is the exact problem this
  // linking flow exists to prevent.
  const lockedField = "w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-slate-50 text-slate-500"
  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-start justify-center overflow-y-auto py-16 px-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-md relative">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 sticky top-0 bg-white rounded-t-xl">
          <h2 className="font-semibold text-slate-800 text-sm">{isLinking ? `Link ${prefill!.name} to Another Child` : 'Add Guardian'}</h2>
          <button onClick={onClose} title="Close" className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"><X size={18}/></button>
        </div>
        <div className="p-5">
          {isLinking && (
            <div className="mb-4 text-xs bg-blue-50 text-blue-700 rounded-lg px-3 py-2">
              Linking the same real guardian to another student - their name and contact details are locked here to prevent creating a duplicate, slightly different record.
            </div>
          )}
          <div className="mb-4">
            <F label={isLinking ? "Link to which other child?" : "Student"} required>
              <StudentSelect value={studentId} onChange={(id) => setStudentId(id)} excludeIds={prefill?.excludeIds} />
            </F>
          </div>
          <div className="grid grid-cols-2 gap-3 mb-4">
            <F label="First Name" required>
              {isLinking ? <div className={lockedField}>{f.firstName}</div> : <input value={f.firstName} onChange={e=>set('firstName',e.target.value)} className={IC} placeholder="First name"/>}
            </F>
            <F label="Last Name" required>
              {isLinking ? <div className={lockedField}>{f.lastName}</div> : <input value={f.lastName} onChange={e=>set('lastName', e.target.value)} className={IC} placeholder="Last name" />}
            </F>
            <F label="Relationship" required>
              <select value={f.relation} onChange={e=>set('relation',e.target.value)} className={IC}>
                <option value="father">Father</option><option value="mother">Mother</option><option value="guardian">Guardian</option>
              </select>
            </F>
            <F label="Phone" required>
              {isLinking ? <div className={lockedField}>{f.phone}</div> : <input value={f.phone} onChange={e=>set('phone',e.target.value)} className={IC} placeholder="+1 000 000 0000"/>}
            </F>
            <F label="Email">
              {isLinking ? <div className={lockedField}>{f.email || '—'}</div> : <input type="email" value={f.email} onChange={e=>set('email',e.target.value)} className={IC} placeholder="guardian@email.com"/>}
            </F>
            <F label="Occupation">
              {isLinking ? <div className={lockedField}>{f.occupation || '—'}</div> : <input value={f.occupation} onChange={e=>set('occupation',e.target.value)} className={IC} placeholder="e.g. Engineer"/>}
            </F>
            <F label="Employer">
              {isLinking ? <div className={lockedField}>{f.employer || '—'}</div> : <input value={f.employer} onChange={e=>set('employer',e.target.value)} className={IC} placeholder="Company name"/>}
            </F>
          </div>
          <div className="flex gap-2">
            <button onClick={onClose} className="flex-1 py-2 text-sm border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-600 font-medium">Cancel</button>
            <button onClick={submit} disabled={isPending} className="flex-1 py-2 text-sm bg-[#0C447C] text-white rounded-lg hover:bg-[#0b3d6e] font-medium disabled:opacity-50">
              {isPending ? 'Saving…' : isLinking ? 'Link to This Child' : 'Add Guardian'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

// ─── GUARDIANS TAB ────────────────────────────────────────────────────────────
// Same identity rule the backend uses (see guardian-dedupe.util.ts on the
// API): same phone linked to the same student is the same guardian record,
// falling back to name when no phone is on file. Only collapses duplicates
// *within* one student - a guardian legitimately linked to two different
// children keeps a row per child, which is correct, not a duplicate.
function guardianRowKey(g: any): string {
  const identity = (g.phone || '').trim() || `name:${(g.name || '').trim().toLowerCase()}`
  return `${g.studentId}::${identity}`
}

// Defensive client-side safety net: the backend's aggregation is already
// duplicate-free once the write paths and the cleanup pass are correct, but
// this guarantees an admin never sees visibly duplicated rows again even if
// a future data-hygiene slip reintroduces them server-side.
function dedupeGuardianRows(rows: any[]): any[] {
  const seen = new Set<string>()
  const out: any[] = []
  for (const g of rows) {
    const key = guardianRowKey(g)
    if (seen.has(key)) continue
    seen.add(key)
    out.push(g)
  }
  return out
}

function GuardiansTab() {
  const queryClient = useQueryClient()
  const [showModal, setShowModal] = useState(false)
  const [linkingGuardian, setLinkingGuardian] = useState<any | null>(null)
  const [q, setQ] = useState('')

  const { data: guardiansRaw = [], isLoading } = useQuery({ queryKey:['guardians'], queryFn:()=>studentsService.getGuardians() })
  const guardians = dedupeGuardianRows(guardiansRaw as any[])
  const createMutation = useMutation({
    mutationFn: studentsService.createGuardian,
    onSuccess: () => { queryClient.invalidateQueries({ queryKey:['guardians'] }); toast.success(linkingGuardian ? 'Linked to child' : 'Guardian added'); setShowModal(false); setLinkingGuardian(null) },
    onError: (err: any) => toast.error(err.response?.data?.message || 'Failed'),
  })

  // Backend cleanup for duplicates already persisted in guardians[] arrays
  // (e.g. from before the write-path fix) - collapses them server-side,
  // keeping the most complete record, rather than just hiding them here.
  const dedupeMutation = useMutation({
    mutationFn: studentsService.deduplicateGuardians,
    onSuccess: (result: any) => {
      queryClient.invalidateQueries({ queryKey:['guardians'] })
      const removed = result?.duplicatesRemoved ?? 0
      const fixed = result?.studentsFixed ?? 0
      toast.success(removed > 0
        ? `Removed ${removed} duplicate entr${removed === 1 ? 'y' : 'ies'} across ${fixed} student${fixed === 1 ? '' : 's'}`
        : 'No duplicate guardian entries found')
    },
    onError: (err: any) => toast.error(err.response?.data?.message || 'Cleanup failed'),
  })

  const handleCleanup = () => {
    if (window.confirm('Clean up duplicate guardian entries?\n\nRemoves duplicate guardian entries for the same student, keeping the most complete record. This cannot be undone.')) {
      dedupeMutation.mutate()
    }
  }

  const rows = guardians.filter(g => `${g.name} ${g.phone} ${g.studentName}`.toLowerCase().includes(q.toLowerCase()))

  return (
    <Card>
      <CardHeader title="Guardian Directory" sub={`${guardians.length} guardian record${guardians.length === 1 ? '' : 's'} (one row per student they're linked to)`} actions={
        <>
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/>
            <input value={q} onChange={e=>setQ(e.target.value)} placeholder="Search guardians…"
              className="pl-9 pr-4 py-1.5 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#0C447C] w-48"/>
          </div>
          <Btn variant="secondary"><Download size={13}/>Export</Btn>
          {/* Same permission the Roles & Permissions nav item itself is
              gated behind (institution:manage) - i.e. SuperAdmin/Admin/
              institution owner, not every students:manage role like
              Principal or Admissions. A repeatable, destructive-ish
              admin-only cleanup, not a routine directory action. */}
          <CanDo permission="institution:manage">
            <Btn variant="secondary" onClick={handleCleanup} disabled={dedupeMutation.isPending}>
              <Sparkles size={13}/>{dedupeMutation.isPending ? 'Cleaning…' : 'Clean Up Duplicate Guardians'}
            </Btn>
          </CanDo>
          <Btn variant="primary" onClick={()=>setShowModal(true)}><Plus size={13}/>Add Guardian</Btn>
        </>
      }/>
      {isLoading ? <Spinner /> : (
        <div className="overflow-x-auto">
          <table className="w-full">
            <THead cols={['Name','Relation','Student','Phone','Email','Occupation','Actions']}/>
            <tbody>
              {rows.length === 0
                ? <tr><td colSpan={7} className="px-4 py-10 text-center text-sm text-slate-400">No guardians found.</td></tr>
                : rows.map((g:any) => (
                  <tr key={`${g._id}-${g.studentId}`} className="border-t border-slate-50 hover:bg-slate-50">
                    <td className="px-4 py-3 text-sm font-semibold text-slate-800">{g.name}{g.isPrimary && <span className="ml-1.5 text-[10px] font-normal text-blue-600">(Primary)</span>}</td>
                    <td className="px-4 py-3 text-xs text-slate-500 capitalize">{g.relation || '—'}</td>
                    <td className="px-4 py-3 text-xs">
                      {/* Click through to the authoritative single-student view
                          (Guardians tab there reads directly off that one
                          student's guardians[], no aggregation) - lets an admin
                          confused by a Directory row confirm it's real. */}
                      <Link to={`/students/${g.studentId}?tab=guardians`} className="text-[#0C447C] font-medium hover:underline">
                        {g.studentName}
                      </Link>
                      {/* Debugging aid: exposes the underlying Student _id
                          this row's guardian entry actually came from, so an
                          admin looking at unexpected duplicate rows can tell
                          us whether it's the same student document 5x (a
                          rendering bug) or 5 different student documents (a
                          duplicate-data bug) - not guessable from the UI
                          otherwise. Read-only, no permission gate needed. */}
                      {g.studentId && (
                        <div className="mt-0.5 flex items-center gap-1 font-mono text-[10px] text-slate-400">
                          <span>ID: {g.studentId}</span>
                          <button
                            type="button"
                            onClick={() => { navigator.clipboard.writeText(g.studentId); toast.success('Copied') }}
                            className="text-slate-300 hover:text-slate-500"
                            title="Copy student ID"
                          >
                            <Copy size={10} />
                          </button>
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">{g.phone || '—'}</td>
                    <td className="px-4 py-3 text-xs text-slate-500">{g.email || '—'}</td>
                    <td className="px-4 py-3 text-xs text-slate-500">{g.occupation || '—'}</td>
                    <td className="px-4 py-3">
                      <button onClick={() => setLinkingGuardian(g)} className="text-xs text-[#0C447C] font-medium hover:underline whitespace-nowrap">
                        + Link to Another Child
                      </button>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination total={guardians.length} showing={rows.length}/>
      {showModal && <AddGuardianModal onClose={()=>setShowModal(false)} onSave={d=>createMutation.mutate(d)} isPending={createMutation.isPending}/>}
      {linkingGuardian && (
        <AddGuardianModal
          onClose={() => setLinkingGuardian(null)}
          onSave={d => createMutation.mutate(d)}
          isPending={createMutation.isPending}
          prefill={{
            name: linkingGuardian.name, relation: linkingGuardian.relation,
            phone: linkingGuardian.phone, email: linkingGuardian.email,
            occupation: linkingGuardian.occupation, employer: linkingGuardian.employer,
            excludeIds: guardians.filter(g => g.phone && g.phone === linkingGuardian.phone).map(g => g.studentId),
          }}
        />
      )}
    </Card>
  )
}

// ─── ATTENDANCE TAB ───────────────────────────────────────────────────────────
// Daily marking lives in Teaching Management → Attendance (class teachers
// mark their own class there). This tab used to duplicate that exact
// marking grid, which was confusing - it's now the comprehensive
// REPORTING view for student attendance: per-student rate/breakdown, a
// daily trend, and an at-risk list, with CSV/PDF export. Admins keep a
// small, separate single-record correction action for the rare "a
// teacher forgot" case - not a second full marking grid.
const ATTENDANCE_STATUSES = ['present','absent','late','half_day_am','half_day_pm','on_leave','medical'] as const
type AttendanceStatus = typeof ATTENDANCE_STATUSES[number]

function downloadCsv(filename: string, rows: (string | number)[][]) {
  const csv = rows.map(r => r.map(c => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n')
  const blob = new Blob([csv], { type: 'text/csv' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url; a.download = filename; a.click()
  URL.revokeObjectURL(url)
}

async function downloadAttendancePdf(opts: { title: string; subtitle?: string; filterSummary?: string; columns: string[]; rows: (string | number)[][] }) {
  try {
    const blob = await pdfApi.generateTabularReportPdf(opts)
    pdfApi.downloadBlob(blob, `${opts.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.pdf`)
  } catch (e: any) {
    toast.error(e?.response?.data?.message || 'Failed to generate PDF')
  }
}

function AttRateBadge({ value }: { value: number | null }) {
  if (value === null) return <span className="text-xs text-slate-400">—</span>
  const cls = value >= 90 ? 'bg-emerald-50 text-emerald-700' : value >= 75 ? 'bg-amber-50 text-amber-700' : 'bg-red-50 text-red-700'
  return <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${cls}`}>{value}%</span>
}

/** Admin-only, single-record override - a small targeted fix, not a
 * second daily-marking grid. Gated by the caller to students:manage. */
function CorrectAttendanceModal({ row, onClose, onSuccess }: { row: any; onClose: () => void; onSuccess: () => void }) {
  const today = new Date().toISOString().split('T')[0]
  const [date, setDate] = useState(today)
  const [status, setStatus] = useState<AttendanceStatus>('present')
  const [remarks, setRemarks] = useState('')

  const mut = useMutation({
    mutationFn: () => studentsApi.markAttendance({
      studentId: row.studentId, studentName: row.studentName, grade: row.grade,
      section: row.section !== '—' ? row.section : undefined,
      date, status, remarks: remarks || undefined,
    }),
    onSuccess: () => { toast.success('Attendance record corrected'); onSuccess(); onClose() },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Failed to correct this record'),
  })

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <div>
            <div className="font-bold text-slate-900">Correct Attendance Record</div>
            <div className="text-xs text-slate-500">{row.studentName} · {row.grade}{row.section !== '—' ? ` - ${row.section}` : ''}</div>
          </div>
          <button onClick={onClose} title="Close"><X className="w-5 h-5 text-slate-400 hover:text-slate-600" /></button>
        </div>
        <div className="p-6 space-y-4">
          <p className="text-xs text-amber-700 bg-amber-50 border border-amber-100 rounded-lg px-3 py-2">
            Use this only to fix a specific day's record (e.g. the class teacher forgot to mark it). For normal day-to-day marking, use Teaching Management → Attendance.
          </p>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">Date</label>
            <input type="date" value={date} onChange={e => setDate(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0C447C]" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">Status</label>
            <select value={status} onChange={e => setStatus(e.target.value as AttendanceStatus)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0C447C] capitalize">
              {ATTENDANCE_STATUSES.map(st => <option key={st} value={st}>{st.replace(/_/g, ' ')}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">Reason for correction (optional)</label>
            <textarea value={remarks} onChange={e => setRemarks(e.target.value)} rows={2}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0C447C]" />
          </div>
        </div>
        <div className="flex justify-end gap-2 px-6 py-4 border-t border-slate-100">
          <Btn onClick={onClose}>Cancel</Btn>
          <Btn variant="primary" onClick={() => mut.mutate()} disabled={mut.isPending}>{mut.isPending ? 'Saving…' : 'Save Correction'}</Btn>
        </div>
      </div>
    </div>
  )
}

function AttendanceTab() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { canAccess } = useAuth()
  const canCorrect = canAccess('students:manage')
  const today = new Date()
  const [from, setFrom] = useState(new Date(today.getFullYear(), today.getMonth(), 1).toISOString().slice(0, 10))
  const [to, setTo] = useState(today.toISOString().slice(0, 10))
  const [campusId, setCampusId] = useState('')
  const [grade, setGrade] = useState('')
  const [section, setSection] = useState('')
  const [correctRow, setCorrectRow] = useState<any>(null)

  const filters = { from, to, campusId: campusId || undefined, grade: grade || undefined, section: section || undefined }
  const { data, isFetching, refetch } = useAttendanceReportSummary(filters)
  const report = (data as any) || {}
  const rows: any[] = report.rows || []
  const trend: any[] = report.trend || []
  const atRisk: any[] = report.atRisk || []
  const overallRate: number | null = report.overallRate ?? null

  const columns = ['Student', 'Grade', 'Section', 'Marked Days', 'Present', 'Late', 'Absent', 'Half Day', 'On Leave', 'Attendance %']
  const csvRows = rows.map(r => [r.studentName, r.grade, r.section, r.markedDays, r.presentCount, r.lateCount, r.absentCount, r.halfDayCount, r.onLeaveCount, `${r.attendanceRate ?? '—'}%`])

  const reload = () => { refetch(); queryClient.invalidateQueries({ queryKey: ['students', 'attendance', 'report-summary'] }) }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader title="Attendance Report" sub="Comprehensive attendance reporting · daily marking happens in Teaching Management → Attendance" actions={
          <Btn variant="primary" onClick={() => navigate('/teaching?tab=attendance')}>
            <CalendarCheck2 className="w-3.5 h-3.5" /> Go Mark Attendance
          </Btn>
        } />
        <div className="px-5 pb-5 grid grid-cols-6 gap-3 items-end">
          <div><CampusDropdown value={campusId} onChange={(v) => { setCampusId(v); setGrade(''); setSection('') }} /></div>
          <div><GradeLevelDropdown value={grade} onChange={(v) => { setGrade(v); setSection('') }} campusId={campusId} /></div>
          <div><SectionDropdown value={section} onChange={setSection} campusId={campusId} gradeLevel={grade} /></div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">From</label>
            <input type="date" value={from} onChange={e => setFrom(e.target.value)}
              className="w-full px-3 py-1.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0C447C]" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">To</label>
            <input type="date" value={to} onChange={e => setTo(e.target.value)}
              className="w-full px-3 py-1.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0C447C]" />
          </div>
          <Btn variant="primary" onClick={() => refetch()}>{isFetching ? 'Loading…' : 'Apply Filters'}</Btn>
        </div>
      </Card>

      <div className="grid grid-cols-4 gap-3">
        <div className="bg-white border border-slate-100 rounded-xl p-3.5 flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-blue-50 flex items-center justify-center shrink-0"><Users className="w-4.5 h-4.5 text-[#0C447C]" /></div>
          <div><div className="text-lg font-bold text-slate-800">{rows.length}</div><div className="text-[10px] text-slate-500 uppercase tracking-wide">Students</div></div>
        </div>
        <div className="bg-white border border-slate-100 rounded-xl p-3.5 flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-emerald-50 flex items-center justify-center shrink-0"><TrendingUp className="w-4.5 h-4.5 text-emerald-600" /></div>
          <div><div className="text-lg font-bold text-slate-800">{overallRate !== null ? `${overallRate}%` : '—'}</div><div className="text-[10px] text-slate-500 uppercase tracking-wide">Overall Attendance Rate</div></div>
        </div>
        <div className="bg-white border border-slate-100 rounded-xl p-3.5 flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-red-50 flex items-center justify-center shrink-0"><AlertTriangle className="w-4.5 h-4.5 text-red-600" /></div>
          <div><div className="text-lg font-bold text-slate-800">{atRisk.length}</div><div className="text-[10px] text-slate-500 uppercase tracking-wide">At Risk (below threshold or pattern)</div></div>
        </div>
        <div className="bg-white border border-slate-100 rounded-xl p-3.5 flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-indigo-50 flex items-center justify-center shrink-0"><CalendarCheck2 className="w-4.5 h-4.5 text-indigo-600" /></div>
          <div><div className="text-lg font-bold text-slate-800">{report.threshold ?? 90}%</div><div className="text-[10px] text-slate-500 uppercase tracking-wide">Minimum Threshold</div></div>
        </div>
      </div>

      {trend.length > 0 && (
        <Card>
          <CardHeader title="Daily Attendance Trend" sub={`${from} to ${to}`} actions={null} />
          <div className="px-5 pb-5">
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={trend}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 10 }} tickFormatter={v => `${v}%`} />
                <Tooltip formatter={(v: any) => [`${v}%`, 'Attendance Rate']} />
                <Line type="monotone" dataKey="attendanceRate" stroke="#0C447C" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}

      {atRisk.length > 0 && (
        <Card>
          <CardHeader title="Needs Attention" sub="Below the minimum attendance threshold, or showing a concerning absence pattern" actions={null} />
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="bg-red-50/50 border-b border-slate-100">
                {['Student', 'Grade', 'Attendance %', 'Reason'].map(h => (
                  <th key={h} className="text-left px-4 py-2.5 text-xs font-semibold text-slate-500 uppercase tracking-wide">{h}</th>
                ))}
              </tr></thead>
              <tbody className="divide-y divide-slate-50">
                {atRisk.map(r => (
                  <tr key={r.studentId}>
                    <td className="px-4 py-2.5 font-medium text-slate-800">{r.studentName}</td>
                    <td className="px-4 py-2.5 text-slate-600">{r.grade}{r.section !== '—' ? ` - ${r.section}` : ''}</td>
                    <td className="px-4 py-2.5"><AttRateBadge value={r.attendanceRate} /></td>
                    <td className="px-4 py-2.5 text-slate-600">
                      {r.belowThreshold && <span className="text-red-600">Below {report.threshold ?? 90}% threshold</span>}
                      {r.belowThreshold && r.patternFlag && ' · '}
                      {r.patternFlag && <span className="text-amber-600">{r.patternFlag}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Card>
        <CardHeader title="Per-Student Attendance" sub={`${rows.length} student${rows.length === 1 ? '' : 's'} · ${from} to ${to}`} actions={
          <>
            <button onClick={() => downloadCsv(`student-attendance-${from}-to-${to}.csv`, [columns, ...csvRows])}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg hover:bg-slate-50 font-medium">
              <Download size={13} /> CSV
            </button>
            <Btn variant="primary" onClick={() => downloadAttendancePdf({
              title: 'Student Attendance Report', subtitle: `${from} to ${to}${grade ? ` · ${grade}${section ? ' - ' + section : ''}` : ''}`,
              filterSummary: `Overall attendance: ${overallRate !== null ? overallRate + '%' : '—'} · At risk: ${atRisk.length}`,
              columns, rows: csvRows,
            })}>
              <Download size={13} /> PDF
            </Btn>
          </>
        } />
        {isFetching ? <Spinner /> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="bg-slate-50 border-b border-slate-100">
                {['Student', 'Grade', 'Section', 'Present', 'Late', 'Absent', 'Half Day', 'On Leave', 'Attendance %', canCorrect ? '' : null].filter(Boolean).map((h, i) => (
                  <th key={i} className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide whitespace-nowrap">{h}</th>
                ))}
              </tr></thead>
              <tbody className="divide-y divide-slate-50">
                {rows.length === 0
                  ? <tr><td colSpan={10} className="px-4 py-10 text-center text-sm text-slate-400">
                      No attendance records in this range. Select a class and date range above, or{' '}
                      <button onClick={() => navigate('/teaching?tab=attendance')} className="text-[#0C447C] font-medium hover:underline">go mark today's attendance in Teaching Management</button>.
                    </td></tr>
                  : rows.map((r: any) => (
                    <tr key={r.studentId} className="hover:bg-slate-50/60">
                      <td className="px-4 py-3 font-medium text-slate-800">{r.studentName}</td>
                      <td className="px-4 py-3 text-slate-600">{r.grade}</td>
                      <td className="px-4 py-3 text-slate-600">{r.section}</td>
                      <td className="px-4 py-3 text-center text-emerald-600 font-medium">{r.presentCount}</td>
                      <td className="px-4 py-3 text-center text-amber-600 font-medium">{r.lateCount}</td>
                      <td className="px-4 py-3 text-center text-red-600 font-medium">{r.absentCount}</td>
                      <td className="px-4 py-3 text-center text-slate-500">{r.halfDayCount}</td>
                      <td className="px-4 py-3 text-center text-slate-500">{r.onLeaveCount}</td>
                      <td className="px-4 py-3 text-center"><AttRateBadge value={r.attendanceRate} /></td>
                      {canCorrect && (
                        <td className="px-4 py-3">
                          <button onClick={() => setCorrectRow(r)} title="Correct a specific day's record (admin only)" className="text-slate-400 hover:text-[#0C447C]">
                            <Edit2 className="w-4 h-4" />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {correctRow && (
        <CorrectAttendanceModal row={correctRow} onClose={() => setCorrectRow(null)} onSuccess={reload} />
      )}
    </div>
  )
}

// ─── FAMILIES TAB ────────────────────────────────────────────────────────────
function FamiliesTab() {
  const queryClient = useQueryClient()
  const [q, setQ] = useState('')
  const [verifiedFilter, setVerifiedFilter] = useState<'all' | 'verified' | 'unverified'>('all')
  const [showRetrofit, setShowRetrofit] = useState(false)
  const [showCreate, setShowCreate] = useState(false)

  const verifiedOnly = verifiedFilter === 'all' ? undefined : verifiedFilter === 'verified'
  const { data: families = [], isLoading } = useQuery({
    queryKey: ['families', q, verifiedFilter],
    queryFn: () => familiesService.getFamilies(q || undefined, verifiedOnly),
  })

  const verifyMutation = useMutation({
    mutationFn: (id: string) => familiesService.verifyFamily(id),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['families'] }); toast.success('Family verified') },
    onError: (err: any) => toast.error(err.response?.data?.message || 'Failed'),
  })
  const deleteMutation = useMutation({
    mutationFn: (id: string) => familiesService.deleteFamily(id),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['families'] }); toast.success('Family deleted') },
    onError: (err: any) => toast.error(err.response?.data?.message || 'Failed'),
  })

  return (
    <Card>
      <CardHeader title="Families" sub={`${(families as any[]).length} famil${(families as any[]).length === 1 ? 'y' : 'ies'} — groups siblings so their guardian sees all their children in the Parent App, and lets you assign fees/discounts family-wide`} actions={
        <>
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/>
            <input value={q} onChange={e=>setQ(e.target.value)} placeholder="Search families…"
              className="pl-9 pr-4 py-1.5 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#0C447C] w-48"/>
          </div>
          <select value={verifiedFilter} onChange={e=>setVerifiedFilter(e.target.value as any)} className="px-2 py-1.5 text-xs border border-slate-200 rounded-lg bg-white">
            <option value="all">All</option>
            <option value="verified">Verified</option>
            <option value="unverified">Unverified</option>
          </select>
          <Btn variant="secondary" onClick={()=>setShowRetrofit(true)}><Search size={13}/>Auto-Detect Families</Btn>
          <Btn variant="primary" onClick={()=>setShowCreate(true)}><Plus size={13}/>New Family</Btn>
        </>
      }/>
      {isLoading ? <Spinner /> : (
        <div className="overflow-x-auto">
          <table className="w-full">
            <THead cols={['Family Code','Primary Guardian','Phone','Students','Status','Actions']}/>
            <tbody>
              {(families as any[]).length === 0
                ? <tr><td colSpan={6} className="px-4 py-10 text-center text-sm text-slate-400">No families found. Try "Auto-Detect Families" to find likely siblings across your existing students.</td></tr>
                : (families as any[]).map((f: any) => (
                  <tr key={f._id} className="border-t border-slate-50 hover:bg-slate-50 align-top">
                    <td className="px-4 py-3 text-sm font-semibold text-slate-800">{f.familyCode}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{f.primaryGuardianName || '—'}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{f.phone || '—'}</td>
                    <td className="px-4 py-3 text-xs text-slate-500">{(f.studentIds || []).length} student{(f.studentIds || []).length === 1 ? '' : 's'}</td>
                    <td className="px-4 py-3">
                      {f.verified
                        ? <Badge v="green">Verified</Badge>
                        : <Badge v="amber">Unverified{f.source !== 'manual' ? ` · ${f.source === 'retrofit-lastname' ? 'last name match' : 'phone/CNIC match'}` : ''}</Badge>}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        {!f.verified && (
                          <button onClick={()=>verifyMutation.mutate(f._id)} className="text-xs text-emerald-600 font-medium hover:underline whitespace-nowrap">Verify</button>
                        )}
                        <button onClick={()=>{ if (confirm(`Delete family ${f.familyCode}? Students will be unlinked, not deleted.`)) deleteMutation.mutate(f._id) }} className="text-xs text-red-500 font-medium hover:underline whitespace-nowrap">Delete</button>
                      </div>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}
      {showRetrofit && <RetrofitPreviewModal onClose={()=>setShowRetrofit(false)} />}
      {showCreate && <CreateFamilyModal onClose={()=>setShowCreate(false)} />}
    </Card>
  )
}

function RetrofitPreviewModal({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient()
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [committed, setCommitted] = useState<{ groupsCreated: number; studentsLinked: number; failures?: { guardianName?: string; phone?: string; reason: string }[] } | null>(null)

  const { data, isLoading } = useQuery({ queryKey: ['families-retrofit-preview'], queryFn: familiesService.previewRetrofit })
  const groups: any[] = (data as any)?.groups || []

  const commitMutation = useMutation({
    mutationFn: (approvedGroups: any[]) => familiesService.commitRetrofit(approvedGroups),
    onSuccess: (result: any) => {
      queryClient.invalidateQueries({ queryKey: ['families'] })
      setCommitted(result)
      if (result.failures?.length) {
        toast.error(`${result.failures.length} group${result.failures.length === 1 ? '' : 's'} could not be created — see details below`)
      }
    },
    onError: (err: any) => toast.error(err.response?.data?.message || 'Failed to create families — please try again'),
  })

  const toggle = (i: number) => setSelected(prev => { const next = new Set(prev); next.has(i) ? next.delete(i) : next.add(i); return next })
  const approve = () => {
    const approvedGroups = groups.filter((_, i) => selected.has(i)).map(g => ({
      studentIds: g.students.map((s: any) => s.studentId), guardianName: g.guardianName, phone: g.phone, email: g.email, source: g.source,
    }))
    if (approvedGroups.length === 0) { toast.error('Select at least one group to approve'); return }
    commitMutation.mutate(approvedGroups)
  }

  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-start justify-center overflow-y-auto py-16 px-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl relative">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 sticky top-0 bg-white rounded-t-xl">
          <h2 className="font-semibold text-slate-800 text-sm">Auto-Detect Families</h2>
          <button onClick={onClose} title="Close" className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"><X size={18}/></button>
        </div>
        <div className="p-5">
          {committed ? (
            <div className="py-6">
              <div className="text-center mb-2">
                {committed.groupsCreated > 0
                  ? <CheckCircle2 size={32} className="mx-auto text-emerald-500 mb-3"/>
                  : <AlertTriangle size={32} className="mx-auto text-amber-500 mb-3"/>}
                <p className="text-sm font-semibold text-slate-800">{committed.groupsCreated} famil{committed.groupsCreated === 1 ? 'y' : 'ies'} created</p>
                <p className="text-xs text-slate-500 mt-1">{committed.studentsLinked} students linked. Each new family is still unverified — confirm each one from the main list once you've double-checked it's a real family.</p>
              </div>
              {committed.failures && committed.failures.length > 0 && (
                <div className="mt-4 space-y-2">
                  <p className="text-xs font-semibold text-slate-600">{committed.failures.length} group{committed.failures.length === 1 ? '' : 's'} could not be created:</p>
                  {committed.failures.map((f, i) => (
                    <div key={i} className="text-xs bg-amber-50 text-amber-700 rounded-lg px-3 py-2">
                      <span className="font-medium">{f.guardianName || f.phone || 'Group'}</span> — {f.reason}
                    </div>
                  ))}
                  <p className="text-xs text-slate-400">Close this, re-run Auto-Detect Families, and try again for the groups above.</p>
                </div>
              )}
              <div className="text-center">
                <button onClick={onClose} className="mt-5 px-4 py-2 text-sm bg-[#0C447C] text-white rounded-lg hover:bg-[#0b3d6e] font-medium">Done</button>
              </div>
            </div>
          ) : isLoading ? <Spinner /> : groups.length === 0 ? (
            <p className="text-sm text-slate-400 text-center py-8">No likely family groupings found among students not already linked to a family.</p>
          ) : (
            <>
              <p className="text-xs text-slate-500 mb-3">
                Found {groups.length} proposed grouping{groups.length === 1 ? '' : 's'} — nothing is created until you select and approve them below. Review each carefully; a shared last name alone doesn't always mean the same family.
              </p>
              <div className="space-y-2 mb-4 max-h-96 overflow-y-auto">
                {groups.map((g, i) => (
                  <label key={i} className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer ${selected.has(i) ? 'border-[#0C447C] bg-blue-50' : 'border-slate-200 hover:bg-slate-50'}`}>
                    <input type="checkbox" checked={selected.has(i)} onChange={()=>toggle(i)} className="mt-0.5"/>
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-xs font-semibold text-slate-800">{g.matchedOn}</span>
                        {g.source === 'retrofit-lastname' && <Badge v="amber">Last name only — verify carefully</Badge>}
                      </div>
                      {g.guardianName && <p className="text-xs text-slate-500 mb-1">Guardian: {g.guardianName}{g.phone ? ` · ${g.phone}` : ''}</p>}
                      <p className="text-xs text-slate-600">{g.students.map((s: any) => `${s.name}${s.grade ? ` (${s.grade})` : ''}`).join(', ')}</p>
                    </div>
                  </label>
                ))}
              </div>
              <div className="flex gap-2">
                <button onClick={onClose} className="flex-1 py-2 text-sm border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-600 font-medium">Cancel</button>
                <button onClick={approve} disabled={commitMutation.isPending} className="flex-1 py-2 text-sm bg-[#0C447C] text-white rounded-lg hover:bg-[#0b3d6e] font-medium disabled:opacity-50">
                  {commitMutation.isPending ? 'Creating…' : `Approve Selected (${selected.size})`}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

function CreateFamilyModal({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient()
  const [query, setQuery] = useState('')
  const [searched, setSearched] = useState(false)
  const [results, setResults] = useState<any[]>([])
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [searching, setSearching] = useState(false)

  const runSearch = async () => {
    if (query.trim().length < 3) { toast.error('Enter at least 3 characters of a phone number or CNIC'); return }
    setSearching(true)
    try {
      const data = await familiesService.searchByGuardian(query.trim())
      setResults(data || [])
      setSearched(true)
      setSelectedIds(new Set())
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Search failed')
    } finally {
      setSearching(false)
    }
  }

  const toggle = (id: string) => setSelectedIds(prev => { const next = new Set(prev); next.has(id) ? next.delete(id) : next.add(id); return next })

  // If any matched student already belongs to a family, we link the newly
  // selected ones into that same real family rather than creating a
  // duplicate — matching how this already works inside a Student's own
  // profile page, just surfaced here as a dedicated tool instead.
  const existingFamily = results.find(r => r.familyId)
  const assignMutation = useMutation({
    mutationFn: async () => {
      const ids = Array.from(selectedIds)
      if (existingFamily) {
        for (const id of ids) if (id !== existingFamily.studentId) await familiesService.linkStudent(existingFamily.familyId, id)
        return { linkedToExisting: true }
      }
      const first = results.find(r => selectedIds.has(r.studentId))
      const family = await familiesService.createFamily({
        primaryGuardianName: first?.guardianName || '', phone: query.trim(), source: 'manual', verified: true,
      })
      for (const id of ids) await familiesService.linkStudent(family._id, id)
      return { linkedToExisting: false }
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['families'] }); toast.success('Family code assigned'); onClose() },
    onError: (err: any) => toast.error(err.response?.data?.message || 'Failed'),
  })

  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-start justify-center overflow-y-auto py-16 px-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg relative">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 sticky top-0 bg-white rounded-t-xl">
          <h2 className="font-semibold text-slate-800 text-sm">New Family</h2>
          <button onClick={onClose} title="Close" className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"><X size={18}/></button>
        </div>
        <div className="p-5">
          <F label="Search by guardian phone number or CNIC">
            <div className="flex gap-2">
              <input value={query} onChange={e=>setQuery(e.target.value)} onKeyDown={e=>e.key==='Enter' && runSearch()} className={IC} placeholder="e.g. +923001234567 or 35202-..."/>
              <button onClick={runSearch} disabled={searching} className="px-4 py-2 text-sm bg-[#0C447C] text-white rounded-lg hover:bg-[#0b3d6e] font-medium whitespace-nowrap disabled:opacity-50">
                {searching ? 'Searching…' : 'Search'}
              </button>
            </div>
          </F>
          {searched && (
            results.length === 0 ? (
              <p className="text-sm text-slate-400 text-center py-6">No students found with a guardian matching that phone number or CNIC.</p>
            ) : (
              <div className="mt-4">
                {existingFamily && (
                  <div className="mb-3 text-xs bg-blue-50 text-blue-700 rounded-lg px-3 py-2">
                    {existingFamily.studentName} is already in family <strong>{existingFamily.familyCode}</strong> — selected students below will be linked into that same family.
                  </div>
                )}
                <p className="text-xs text-slate-500 mb-2">Select which of these children belong together:</p>
                <div className="space-y-1.5 max-h-64 overflow-y-auto mb-4">
                  {results.map((r: any) => (
                    <label key={r.studentId} className="flex items-center gap-3 p-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer">
                      <input type="checkbox" checked={selectedIds.has(r.studentId)} onChange={()=>toggle(r.studentId)}/>
                      <div className="flex-1 text-sm">
                        <span className="font-medium text-slate-800">{r.studentName}</span>
                        <span className="text-xs text-slate-400 ml-2">{r.grade}{r.section ? ` - ${r.section}` : ''}</span>
                        {r.familyCode && <Badge v="blue">{r.familyCode}</Badge>}
                      </div>
                      <span className="text-xs text-slate-400">{r.guardianName} ({r.guardianRelation})</span>
                    </label>
                  ))}
                </div>
                <div className="flex gap-2">
                  <button onClick={onClose} className="flex-1 py-2 text-sm border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-600 font-medium">Cancel</button>
                  <button onClick={()=>assignMutation.mutate()} disabled={selectedIds.size < 2 || assignMutation.isPending} className="flex-1 py-2 text-sm bg-[#0C447C] text-white rounded-lg hover:bg-[#0b3d6e] font-medium disabled:opacity-50">
                    {assignMutation.isPending ? 'Assigning…' : 'Assign Family Code'}
                  </button>
                </div>
                {selectedIds.size === 1 && !existingFamily && <p className="text-xs text-amber-600 mt-2">Select at least 2 students to form a family — a single student can't be grouped with themselves.</p>}
              </div>
            )
          )}
        </div>
      </div>
    </div>
  )
}

// ─── MAIN PAGE ────────────────────────────────────────────────────────────────
const TABS: { id: TabId; label: string; icon: LucideIcon }[] = [
  { id:'dashboard',  label:'Dashboard',  icon:LayoutDashboard },
  { id:'students',   label:'Students',   icon:Users           },
  { id:'guardians',  label:'Guardians',  icon:UserCheck       },
  { id:'families',   label:'Families',   icon:Home            },
  { id:'attendance', label:'Attendance', icon:CalendarCheck2  },
  { id:'engagement', label:'Parent Engagement', icon:Activity },
  { id:'hygiene',    label:'Hygiene',    icon:Shirt            },
  { id:'leaveRequests', label:'Leave Requests', icon:CalendarOff },
  { id:'parentAccess', label:'Parent App Access', icon:ShieldOff },
]

export default function StudentsPage() {
  // Lives in the URL (?view=) rather than useState so that StudentProfile's
  // real history-back (navigate(-1)) lands on the exact sub-tab an admin
  // was on - e.g. the Students directory with its class/section filters -
  // instead of always remounting back onto Dashboard regardless of where
  // they actually came from.
  const { canAccess } = useAuth()
  // Parent App Access decides which premium features a guardian's app
  // account can use - same sensitivity level as linking/unlinking a
  // guardian, so it's hidden from anyone without students:manage (a
  // teacher, for instance) rather than just relying on the API's 403.
  // Leave Requests is approve/reject authority over a parent's request,
  // same sensitivity bar, same gate. Every other tab goes through the
  // same sub-module-aware check every other module page uses, so a
  // custom role scoped to only a few Student 360 sub-tabs never sees one
  // it would immediately 403 on.
  const visibleTabs = useMemo(
    () => TABS.filter(t => canAccess('students:view', t.id) && ((t.id !== 'parentAccess' && t.id !== 'leaveRequests') || canAccess('students:manage'))),
    [canAccess],
  )
  const [searchParams, setSearchParams] = useSearchParams()
  const rawTab = searchParams.get('view')
  const tab: TabId = visibleTabs.some(t => t.id === rawTab) ? (rawTab as TabId) : 'dashboard'
  const setTab = (id: TabId) => {
    setSearchParams(prev => {
      const next = new URLSearchParams(prev)
      if (id === 'dashboard') next.delete('view')
      else next.set('view', id)
      return next
    }, { replace: true })
  }
  return (
    <div className="flex flex-col h-full bg-gray-50">
      <div className="bg-white border-b border-gray-100">
        <ModuleHeader
          icon={GraduationCap}
          title="Student Management"
          subtitle="Manage student records, guardians and daily attendance"
          actions={<ModuleTourButton moduleKey="students" steps={buildModuleTourSteps(visibleTabs, {
            dashboard: 'An overview of enrollment, attendance, and student stats.',
            students: 'The full student directory and individual profiles.',
            guardians: 'Guardian/parent records and their linked students.',
            families: 'Family groupings - useful for sibling discounts and shared communication.',
            attendance: 'Daily student attendance records.',
            engagement: 'How engaged each family is with the school.',
            hygiene: 'Health and hygiene checks.',
            leaveRequests: 'Review and decide student absence requests submitted by parents.',
            parentAccess: 'Which premium features a guardian\'s parent-app account can use.',
          })} />}
        />
        <div className="px-6">
          <TabBar tabs={visibleTabs} activeId={tab} onChange={(id) => setTab(id as TabId)} />
        </div>
      </div>
      <div className="flex-1 overflow-y-auto p-6 space-y-4">
        {tab==='dashboard'  && <DashboardTab />}
        {tab==='students'   && <StudentsTab />}
        {tab==='guardians'  && <GuardiansTab />}
        {tab==='families'   && <FamiliesTab />}
        {tab==='attendance' && <AttendanceTab />}
        {tab==='engagement' && <ParentEngagementTab />}
        {tab==='hygiene'    && <HygieneTab />}
        {tab==='leaveRequests' && <LeaveRequestsTab />}
        {tab==='parentAccess' && <RestrictedParentsTab />}
      </div>
    </div>
  )
}
