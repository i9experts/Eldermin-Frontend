// ============================================================
// BEHAVIOUR — COUNSELLING + INTERVENTIONS + REPORTS + MODALS + INDEX
// Eldermin ERP | React + TypeScript + Tailwind
// ============================================================

import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts';
import {
  MessageSquare, Shield, BarChart2, Plus, Calendar,
  CheckCircle, Clock, AlertTriangle, User, Users,
  Flag, ChevronRight, BookOpen, BookMarked, Star, Heart, Award,
  Zap, X, Save, Send, Trash2, Check, Activity, Settings,
} from 'lucide-react';
import toast from 'react-hot-toast';
import * as behaviourApi from '../../services/behaviour.api';
import { getCurrentAcademicYear } from '../../lib/academicYear';
import {
  CounsellingSession, Intervention, TarbiyahAssessment, BehaviourRecord,
  GRADES, TARBIYAH_TRAITS, TYPE_CONFIG,
  SEVERITY_CONFIG, CATEGORY_LABELS, BEHAVIOUR_CATEGORIES,
  INTERVENTION_TIERS, TARBIYAH_RATING_CONFIG, ROOT_CAUSE_TAGS,
} from './types';
import { ModuleHeader } from '../../components/layout/ModuleHeader';
import { TabBar } from '../../components/layout/TabBar';
import ModuleTourButton from '../../components/tour/ModuleTourButton';
import { buildModuleTourSteps } from '../../components/tour/moduleTourSteps';
import { Button } from '../../components/ui/button';
import { StaffSelect } from '../../components/ui/StaffSelect';
import { StudentSelect } from '../../components/ui/StudentSelect';
import { useStaffList } from '../../hooks/useStaffList';
import { useStudents } from '../../hooks/useStudents';
import { TypeBadge, SeverityBadge, PointsBadge, BehaviourDashboard, BehaviourRecordsTab } from './DashboardRecordsTabs';
import { TarbiyahTab } from './TarbiyahTab';
import { QaidaTab } from './QaidaTab';
import { NazraTab } from './NazraTab';
import {
  useCounselling, useInterventions, useBehaviourReport,
  useCreateRecord, useUpdateRecord, useCreateTarbiyah, useUpdateTarbiyah, useCreateSession, useCreateIntervention,
  useRecords, useTarbiyah, useUpdateIntervention,
  useResolveRecord, useCompleteSession, useAddProgress,
} from '../../hooks/useBehaviour';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { EmptyState, ErrorState } from '../../components/ui/EmptyState';
import { useAuth } from '../../contexts/AuthContext';
import { initialTab } from "../../lib/initialTab";

// ── Shared ────────────────────────────────────────────────────
const ModalWrapper: React.FC<{ title: string; subtitle?: string; onClose: () => void; size?: 'md'|'lg'|'xl'; footer?: React.ReactNode; children: React.ReactNode }> =
  ({ title, subtitle, onClose, size = 'lg', footer, children }) => {
    const w = { md: 'max-w-xl', lg: 'max-w-2xl', xl: 'max-w-4xl' }[size];
    return (
      <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={onClose}>
        <div className={`bg-white rounded-2xl shadow-2xl w-full ${w} max-h-[90vh] flex flex-col`} onClick={e => e.stopPropagation()}>
          <div className="flex items-start justify-between p-6 border-b border-gray-100">
            <div>
              <h2 className="text-base font-bold text-gray-800">{title}</h2>
              {subtitle && <p className="text-xs text-gray-400 mt-0.5">{subtitle}</p>}
            </div>
            <button onClick={onClose} title="Close" className="p-1.5 hover:bg-gray-100 rounded-lg text-gray-400"><X size={18} /></button>
          </div>
          <div className="flex-1 overflow-y-auto p-6">{children}</div>
          {footer && <div className="border-t border-gray-100 p-4 flex justify-end gap-3">{footer}</div>}
        </div>
      </div>
    );
  };

const Field: React.FC<{ label: string; required?: boolean; span?: boolean; children: React.ReactNode }> = ({ label, required, span, children }) => (
  <div className={span ? 'col-span-2' : ''}>
    <label className="block text-[11px] font-semibold text-gray-500 uppercase tracking-wide mb-1">
      {label}{required && <span className="text-red-500 ml-0.5">*</span>}
    </label>
    {children}
  </div>
);

const Input: React.FC<React.InputHTMLAttributes<HTMLInputElement>> = (p) => (
  <input {...p} className="w-full border border-gray-200 rounded-lg px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#1e3a5f]/20 text-gray-700 placeholder-gray-400" />
);

const Sel: React.FC<React.SelectHTMLAttributes<HTMLSelectElement>> = ({ children, ...p }) => (
  <select {...p} className="w-full border border-gray-200 rounded-lg px-3 py-2 text-xs focus:outline-none text-gray-600">{children}</select>
);

const Textarea: React.FC<React.TextareaHTMLAttributes<HTMLTextAreaElement>> = (p) => (
  <textarea {...p} className="w-full border border-gray-200 rounded-lg px-3 py-2 text-xs focus:outline-none text-gray-700 placeholder-gray-400 resize-none" />
);

const BtnPrimary: React.FC<{ onClick?: () => void; icon?: React.ReactNode; children: React.ReactNode; color?: string }> =
  ({ onClick, icon, children, color = 'bg-[#1e3a5f] hover:bg-[#16304f]' }) => (
    <button onClick={onClick} className={`flex items-center gap-1.5 ${color} text-white text-xs px-5 py-2.5 rounded-lg font-medium transition-colors`}>
      {icon}{children}
    </button>
  );

const BtnSecondary: React.FC<{ onClick?: () => void; children: React.ReactNode }> = ({ onClick, children }) => (
  <button onClick={onClick} className="text-xs border border-gray-200 px-5 py-2.5 rounded-lg text-gray-600 hover:bg-gray-50 font-medium">{children}</button>
);

const SectionHeader: React.FC<{ title: string }> = ({ title }) => (
  <div className="flex items-center gap-2 mt-3 mb-2">
    <p className="text-[10px] font-bold text-[#1e3a5f] uppercase tracking-wider">{title}</p>
    <div className="flex-1 h-px bg-gray-100" />
  </div>
);

// ============================================================
// COUNSELLING TAB
// ============================================================
const CounsellingCard: React.FC<{ session: CounsellingSession; onView: (s: CounsellingSession) => void }> = ({ session: s, onView }) => {
  const statusCfg: Record<string, string> = {
    scheduled: 'bg-blue-100 text-blue-700',
    completed: 'bg-emerald-100 text-emerald-700',
    cancelled: 'bg-gray-100 text-gray-600',
    no_show: 'bg-red-100 text-red-700',
  };
  const typeCfg: Record<string, string> = {
    behavioural: 'bg-red-50 text-red-600',
    academic: 'bg-blue-50 text-blue-600',
    emotional: 'bg-purple-50 text-purple-600',
    social: 'bg-teal-50 text-teal-600',
    tarbiyah: 'bg-emerald-50 text-emerald-600',
    family: 'bg-amber-50 text-amber-600',
    general: 'bg-gray-50 text-gray-600',
  };

  return (
    <div className="bg-white rounded-xl border border-gray-100 p-4 shadow-sm hover:shadow-md transition-all cursor-pointer" onClick={() => onView(s)}>
      <div className="flex items-start justify-between mb-3">
        <div>
          <p className="text-sm font-semibold text-gray-800">{s.studentName}</p>
          <p className="text-[10px] text-gray-400">{s.grade} · Referred by {s.referredBy}</p>
        </div>
        <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${statusCfg[s.status]}`}>
          {s.status.replace('_', ' ')}
        </span>
      </div>

      <div className="flex items-center gap-2 mb-3">
        <span className={`text-[10px] px-2 py-0.5 rounded font-medium capitalize ${typeCfg[s.type] || 'bg-gray-50 text-gray-600'}`}>
          {s.type} counselling
        </span>
        <span className="text-[10px] text-gray-400 capitalize">{s.format} session</span>
      </div>

      <div className="grid grid-cols-2 gap-2 mb-3">
        <div className="bg-gray-50 rounded-lg p-2">
          <p className="text-[9px] text-gray-400">Date & Time</p>
          <p className="text-[11px] font-medium text-gray-700 mt-0.5">{s.sessionDate}</p>
          {s.sessionTime && <p className="text-[10px] text-gray-500">{s.sessionTime}</p>}
        </div>
        <div className="bg-gray-50 rounded-lg p-2">
          <p className="text-[9px] text-gray-400">Counsellor</p>
          <p className="text-[11px] font-medium text-gray-700 mt-0.5">{s.counsellor}</p>
          {s.duration && <p className="text-[10px] text-gray-500">{s.duration} min</p>}
        </div>
      </div>

      {s.status === 'completed' && s.actionPlan && (
        <div className="bg-emerald-50 rounded-lg px-3 py-2 text-[10px] text-emerald-700 mb-2">
          <span className="font-semibold">Action Plan:</span> {s.actionPlan}
        </div>
      )}

      <div className="flex items-center justify-between text-[10px]">
        <div className="flex items-center gap-2">
          {s.parentInformed && <span className="text-emerald-600">✓ Parent informed</span>}
          {s.confidential && <span className="text-gray-400">🔒 Confidential</span>}
          {s.followUpRequired && <span className="text-amber-600">⏰ Follow-up needed</span>}
        </div>
        <button className="text-[#1e3a5f] font-medium hover:underline">View →</button>
      </div>
    </div>
  );
};

export const CounsellingTab: React.FC<{ onOpenModal: (m: string, d?: any) => void }> = ({ onOpenModal }) => {
  const { data: counsellingData, isLoading, isError, refetch } = useCounselling();
  const sessions: CounsellingSession[] = counsellingData?.data ?? [];
  const [filter, setFilter] = useState('all');
  const stats = {
    scheduled: sessions.filter((s: CounsellingSession) => s.status === 'scheduled').length,
    completed: sessions.filter((s: CounsellingSession) => s.status === 'completed').length,
    followUp: sessions.filter((s: CounsellingSession) => s.followUpRequired).length,
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold text-gray-800">Counselling Sessions</h2>
          <p className="text-xs text-gray-400">Student support and guidance records</p>
        </div>
        <button onClick={() => onOpenModal('scheduleSession')}
          className="flex items-center gap-1.5 bg-[#1e3a5f] text-white text-xs px-4 py-2 rounded-lg hover:bg-[#16304f] font-medium">
          <Plus size={14} /> Schedule Session
        </button>
      </div>

      {isLoading && <LoadingSkeleton variant="cards" rows={4} />}
      {isError && <ErrorState message="Could not load counselling sessions" onRetry={refetch} />}

      {!isLoading && !isError && sessions.length === 0 && (
        <EmptyState
          icon={<MessageSquare size={32} />}
          title="No counselling sessions yet"
          description="Schedule sessions to provide targeted support for students."
          actionLabel="+ Schedule Session"
          onAction={() => onOpenModal('scheduleSession')}
        />
      )}

      {!isLoading && !isError && sessions.length > 0 && (
        <>
          <div className="grid grid-cols-4 gap-3">
            {[
              { label: 'Total Sessions', value: sessions.length, icon: <MessageSquare size={15} className="text-blue-500" />, bg: 'bg-blue-50' },
              { label: 'Scheduled', value: stats.scheduled, icon: <Clock size={15} className="text-amber-500" />, bg: 'bg-amber-50' },
              { label: 'Completed', value: stats.completed, icon: <CheckCircle size={15} className="text-emerald-500" />, bg: 'bg-emerald-50' },
              { label: 'Need Follow-up', value: stats.followUp, icon: <AlertTriangle size={15} className="text-red-500" />, bg: 'bg-red-50' },
            ].map(s => (
              <div key={s.label} className="bg-white rounded-xl border border-gray-100 p-4 flex items-center gap-3 shadow-sm">
                <div className={`${s.bg} rounded-xl p-2.5`}>{s.icon}</div>
                <div><p className="text-xs text-gray-400">{s.label}</p><p className="text-xl font-bold text-gray-800">{s.value}</p></div>
              </div>
            ))}
          </div>

          <div className="flex gap-2">
            {['all', 'scheduled', 'completed', 'no_show'].map(f => (
              <button key={f} onClick={() => setFilter(f)}
                className={`text-xs px-3 py-1.5 rounded-lg border font-medium transition-all capitalize
                  ${filter === f ? 'bg-[#1e3a5f] text-white border-[#1e3a5f]' : 'bg-white text-gray-600 border-gray-200 hover:border-gray-300'}`}>
                {f === 'all' ? 'All' : f.replace('_', ' ')}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {sessions.filter((s: CounsellingSession) => filter === 'all' || s.status === filter).map((s: CounsellingSession) => (
              <CounsellingCard key={s._id} session={s} onView={s => onOpenModal('viewSession', s)} />
            ))}
          </div>
        </>
      )}
    </div>
  );
};

// ============================================================
// INTERVENTIONS TAB
// ============================================================
export const InterventionsTab: React.FC<{ onOpenModal: (m: string, d?: any) => void }> = ({ onOpenModal }) => {
  const { data: interventionsData, isLoading, isError, refetch } = useInterventions();
  const interventionsList: Intervention[] = interventionsData?.data ?? [];
  const [filter, setFilter] = useState('all');
  const updateIntervention = useUpdateIntervention();

  const escalate = (int: Intervention) => {
    updateIntervention.mutate({
      id: int._id,
      data: { escalated: true, escalatedDate: new Date().toISOString(), escalatedTo: 'Campus Head' },
    }, {
      onSuccess: () => toast.success('Escalated to Campus Head'),
      onError: (err: any) => toast.error(err?.response?.data?.message || 'Failed to escalate'),
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold text-gray-800">Intervention Plans</h2>
          <p className="text-xs text-gray-400">PBIS-aligned behaviour support plans (Tier 1, 2, 3)</p>
        </div>
        <button onClick={() => onOpenModal('createIntervention')}
          className="flex items-center gap-1.5 bg-[#1e3a5f] text-white text-xs px-4 py-2 rounded-lg hover:bg-[#16304f] font-medium">
          <Plus size={14} /> New Plan
        </button>
      </div>

      {isLoading && <LoadingSkeleton variant="cards" rows={3} />}
      {isError && <ErrorState message="Could not load intervention plans" onRetry={refetch} />}

      {!isLoading && !isError && interventionsList.length === 0 && (
        <EmptyState
          icon={<Shield size={32} />}
          title="No intervention plans yet"
          description="Create PBIS-aligned support plans for students who need targeted help."
          actionLabel="+ New Plan"
          onAction={() => onOpenModal('createIntervention')}
        />
      )}

      {!isLoading && !isError && interventionsList.length > 0 && (
        <>
          {/* Tier Legend */}
          <div className="grid grid-cols-3 gap-3">
            {INTERVENTION_TIERS.map(t => (
              <div key={t.value} className={`rounded-xl border p-3 ${t.color.replace('text-', 'border-').replace('700', '200').replace('600', '200')} bg-white shadow-sm`}>
                <p className={`text-xs font-bold ${t.color}`}>{t.label}</p>
                <p className="text-[10px] text-gray-500 mt-0.5">{t.desc}</p>
                <p className="text-lg font-bold text-gray-800 mt-1">
                  {interventionsList.filter((i: Intervention) => i.tier === t.value).length}
                </p>
              </div>
            ))}
          </div>

          <div className="flex gap-2">
            {['all', 'active', 'under_review', 'completed'].map(f => (
              <button key={f} onClick={() => setFilter(f)}
                className={`text-xs px-3 py-1.5 rounded-lg border font-medium capitalize transition-all
                  ${filter === f ? 'bg-[#1e3a5f] text-white border-[#1e3a5f]' : 'bg-white text-gray-600 border-gray-200 hover:border-gray-300'}`}>
                {f === 'all' ? 'All' : f.replace('_', ' ')}
              </button>
            ))}
          </div>

          <div className="space-y-4">
            {interventionsList.filter((i: Intervention) => filter === 'all' || i.status === filter).map((int: Intervention) => {
          const tierCfg = INTERVENTION_TIERS.find(t => t.value === int.tier);
          const doneActions = int.actions.filter(a => a.status === 'completed').length;
          const progressPct = int.actions.length > 0 ? (doneActions / int.actions.length) * 100 : 0;
          const isOverdue = int.status === 'active' && !!int.reviewDate && new Date(int.reviewDate) < new Date();

          return (
            <div key={int._id} className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm hover:shadow-md transition-all">
              <div className="flex items-start justify-between mb-3">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${tierCfg?.color}`}>{tierCfg?.label}</span>
                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium capitalize
                      ${int.status === 'active' ? 'bg-blue-100 text-blue-700' :
                        int.status === 'completed' ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-600'}`}>
                      {int.status.replace('_', ' ')}
                    </span>
                    {int.escalated && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full font-medium bg-red-100 text-red-700">
                        Escalated → {int.escalatedTo || 'Campus Head'}
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-semibold text-gray-800">{int.title}</p>
                  <p className="text-[10px] text-gray-400 mt-0.5">{int.studentName} · {int.grade} · Started {int.startDate}</p>
                </div>
                <div className="text-right">
                  {int.reviewDate && (
                    <p className={`text-[10px] font-medium ${isOverdue ? 'text-red-600' : 'text-amber-600'}`}>
                      {isOverdue ? 'Review overdue: ' : 'Review: '}{int.reviewDate}
                    </p>
                  )}
                  {isOverdue && !int.escalated && (
                    <button onClick={() => escalate(int)}
                      className="mt-1 text-[10px] text-red-600 font-medium hover:underline">
                      Escalate to Campus Head
                    </button>
                  )}
                </div>
              </div>

              <p className="text-xs text-gray-600 mb-2 line-clamp-2">{int.concern}</p>

              {!!int.rootCauseTags?.length && (
                <div className="flex flex-wrap gap-1 mb-3">
                  {int.rootCauseTags.map(tag => {
                    const cfg = ROOT_CAUSE_TAGS.find(rc => rc.value === tag);
                    return (
                      <span key={tag} className="text-[9px] px-1.5 py-0.5 rounded-full bg-indigo-50 text-indigo-600 font-medium">
                        {cfg?.label || tag}
                      </span>
                    );
                  })}
                </div>
              )}

              {/* Action Progress */}
              <div className="mb-3">
                <div className="flex items-center justify-between mb-1">
                  <p className="text-[10px] font-medium text-gray-600">Action Plan Progress</p>
                  <p className="text-[10px] text-gray-500">{doneActions}/{int.actions.length} actions</p>
                </div>
                <div className="w-full bg-gray-100 rounded-full h-2">
                  <div className={`h-2 rounded-full transition-all ${progressPct === 100 ? 'bg-emerald-500' : 'bg-blue-500'}`}
                    style={{ width: `${progressPct}%` }} />
                </div>
              </div>

              {/* Actions */}
              <div className="space-y-1.5 mb-3">
                {int.actions.map(a => (
                  <div key={a._id} className="flex items-center gap-2 text-[10px]">
                    {a.status === 'completed'
                      ? <CheckCircle size={12} className="text-emerald-500 flex-shrink-0" />
                      : a.status === 'in_progress'
                      ? <Clock size={12} className="text-amber-500 flex-shrink-0" />
                      : <div className="w-3 h-3 rounded-full border-2 border-gray-300 flex-shrink-0" />}
                    <span className={a.status === 'completed' ? 'line-through text-gray-400' : 'text-gray-600'}>{a.action}</span>
                    <span className="text-gray-400 ml-auto">{a.responsible}</span>
                  </div>
                ))}
              </div>

              {/* Team & Progress Notes */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1 text-[10px] text-gray-400">
                  <Users size={10} />
                  <span>{int.team.slice(0, 2).join(', ')}{int.team.length > 2 ? ` +${int.team.length - 2}` : ''}</span>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => onOpenModal('addProgress', int)}
                    className="text-[10px] border border-gray-200 px-2.5 py-1 rounded text-gray-600 hover:bg-gray-50">
                    + Progress Note
                  </button>
                  <button onClick={() => onOpenModal('viewIntervention', int)}
                    className="text-[10px] text-[#1e3a5f] font-medium hover:underline">Full Plan →</button>
                </div>
              </div>
            </div>
            );
          })}
          </div>
        </>
      )}
    </div>
  );
};

// ============================================================
// REPORTS TAB
// ============================================================
export const BehaviourReportsTab: React.FC = () => {
  const { data: reportData, isLoading, isError, refetch } = useBehaviourReport(getCurrentAcademicYear());
  const { data: characterSettings } = useQuery({ queryKey: ['character-settings'], queryFn: behaviourApi.getCharacterSettings });
  const traitList = characterSettings?.characteristics?.length ? characterSettings.characteristics : TARBIYAH_TRAITS;
  const reportRecords:  any[] = (reportData as any)?.records  ?? [];
  const reportSessions: any[] = (reportData as any)?.sessions ?? [];
  const reportPlans:    any[] = (reportData as any)?.plans    ?? [];
  const reportTarbiyah: any[] = (reportData as any)?.tarbiyah ?? [];
  // Was a hardcoded array of fake category counts ('Late Coming: 18',
  // 'Uniform Violation: 14', etc.) that never reflected real data at all —
  // computed from the actual fetched records instead, same source as every
  // other stat on this page.
  const categoryData = Object.values(
    reportRecords.reduce((acc: Record<string, { name: string; count: number; type: string }>, r: any) => {
      if (!acc[r.category]) acc[r.category] = { name: CATEGORY_LABELS[r.category] || r.category, count: 0, type: r.type };
      acc[r.category].count++;
      return acc;
    }, {})
  ).sort((a: any, b: any) => b.count - a.count).slice(0, 8);

  const tarbiyahChartData = traitList.map((t: any) => ({
    name: t.nameEn.split('(')[0].trim().split(' ')[0],
    score: reportTarbiyah.length > 0
      ? parseFloat((reportTarbiyah.reduce((sum: number, a: any) => {
          const ts = a.traits?.find((tr: any) => tr.traitKey === t.key);
          return sum + (ts?.score || 0);
        }, 0) / reportTarbiyah.length).toFixed(2))
      : 0,
  })).slice(0, 8);

  if (isLoading) return <LoadingSkeleton variant="stats" />;
  if (isError) return <ErrorState message="Could not load behaviour reports" onRetry={refetch} />;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-base font-semibold text-gray-800">Behaviour & Tarbiyah Reports</h2>
        <p className="text-xs text-gray-400">Academic Year 2025–26 · Comprehensive analysis</p>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-5 gap-3">
        {[
          { label: 'Positivity Rate', value: `${reportRecords.length ? ((reportRecords.filter((r: any) => r.type === 'positive').length / reportRecords.length) * 100).toFixed(1) : '0.0'}%`, color: 'text-emerald-600', bg: 'bg-emerald-50' },
          { label: 'Resolved Rate', value: `${reportRecords.length ? ((reportRecords.filter((r: any) => r.resolved).length / reportRecords.length) * 100).toFixed(0) : 0}%`, color: 'text-blue-600', bg: 'bg-blue-50' },
          { label: 'Interventions', value: reportPlans.length, color: 'text-purple-600', bg: 'bg-purple-50' },
          { label: 'Sessions Done', value: reportSessions.filter((s: any) => s.status === 'completed').length, color: 'text-teal-600', bg: 'bg-teal-50' },
          { label: 'Avg Tarbiyah', value: `${reportTarbiyah.length ? (reportTarbiyah.reduce((a: number, t: any) => a + t.overallScore, 0) / reportTarbiyah.length).toFixed(1) : '0.0'}/5`, color: 'text-amber-600', bg: 'bg-amber-50' },
        ].map(s => (
          <div key={s.label} className={`${s.bg} rounded-xl p-4 text-center border border-gray-100`}>
            <p className={`text-xl font-bold ${s.color}`}>{s.value}</p>
            <p className="text-[10px] text-gray-500 mt-0.5">{s.label}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-4">
        {/* Category Chart */}
        <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-gray-700 mb-4">Top Behaviour Categories</h3>
          {categoryData.length === 0 ? (
            <p className="text-xs text-gray-400 text-center py-16">No behaviour records yet this academic year</p>
          ) : (
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={categoryData} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis type="number" tick={{ fontSize: 10 }} />
              <YAxis dataKey="name" type="category" tick={{ fontSize: 9 }} width={100} />
              <Tooltip />
              <Bar dataKey="count" radius={[0, 4, 4, 0]}
                fill="#6366f1"
                label={{ position: 'right', fontSize: 10, fill: '#6b7280' }} />
            </BarChart>
          </ResponsiveContainer>
          )}
        </div>

        {/* Tarbiyah Scores */}
        <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-gray-700 mb-4">Average Tarbiyah Scores by Trait</h3>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={tarbiyahChartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="name" tick={{ fontSize: 9 }} />
              <YAxis domain={[0, 5]} tick={{ fontSize: 10 }} />
              <Tooltip />
              <Bar dataKey="score" fill="#10b981" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Top Positive Students */}
        <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
            <Award size={14} className="text-amber-500" /> Merit Honours
          </h3>
          <div className="space-y-2">
            {reportRecords.filter((r: any) => r.type === 'positive')
              .reduce((acc: any[], r: any) => {
                const e = acc.find(a => a.name === r.studentName);
                if (e) { e.count++; e.points += r.points; }
                else acc.push({ name: r.studentName, grade: r.grade, count: 1, points: r.points });
                return acc;
              }, [])
              .sort((a: any, b: any) => b.points - a.points)
              .slice(0, 5)
              .map((s: any, i: number) => (
                <div key={s.name} className="flex items-center gap-3 bg-amber-50 rounded-lg px-3 py-2">
                  <span className="w-5 h-5 rounded-full bg-amber-200 flex items-center justify-center text-[9px] font-bold text-amber-700">{i + 1}</span>
                  <div className="flex-1">
                    <p className="text-xs font-medium text-gray-700">{s.name}</p>
                    <p className="text-[10px] text-gray-400">{s.grade}</p>
                  </div>
                  <span className="text-xs font-bold text-emerald-600">+{s.points} pts</span>
                </div>
              ))}
          </div>
        </div>

        {/* Concern Students */}
        <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
            <AlertTriangle size={14} className="text-red-500" /> Students of Concern
          </h3>
          <div className="space-y-2">
            {reportRecords.filter((r: any) => r.type === 'negative')
              .reduce((acc: any[], r: any) => {
                const e = acc.find(a => a.name === r.studentName);
                if (e) { e.count++; e.points += r.points; }
                else acc.push({ name: r.studentName, grade: r.grade, count: 1, points: r.points });
                return acc;
              }, [])
              .sort((a: any, b: any) => a.points - b.points)
              .slice(0, 5)
              .map((s: any, i: number) => (
                <div key={s.name} className="flex items-center gap-3 bg-red-50 rounded-lg px-3 py-2">
                  <AlertTriangle size={12} className="text-red-500 flex-shrink-0" />
                  <div className="flex-1">
                    <p className="text-xs font-medium text-gray-700">{s.name}</p>
                    <p className="text-[10px] text-gray-400">{s.grade} · {s.count} incidents</p>
                  </div>
                  <span className="text-xs font-bold text-red-600">{s.points} pts</span>
                </div>
              ))}
          </div>
        </div>
      </div>
    </div>
  );
};
// ============================================================
// KEY MODALS
// ============================================================
export const AddRecordModal: React.FC<{ onClose: () => void; data?: BehaviourRecord & { _id: string } }> = ({ onClose, data }) => {
  const isEditing = !!data;
  const [type, setType] = useState<'positive' | 'negative' | 'neutral'>(data?.type || 'negative');
  const cats = BEHAVIOUR_CATEGORIES[type as keyof typeof BEHAVIOUR_CATEGORIES] || [];
  const createRecord = useCreateRecord();
  const updateRecord = useUpdateRecord();

  const [studentId, setStudentId] = useState(data?.studentId || '');
  const [selectedStudent, setSelectedStudent] = useState<any>(null);
  const [category, setCategory] = useState(data?.category || '');
  const [date, setDate] = useState(data?.date ? data.date.slice(0, 10) : new Date().toISOString().split('T')[0]);
  const [severity, setSeverity] = useState<string>(data?.severity || 'medium');
  const [title, setTitle] = useState(data?.title || '');
  const [points, setPoints] = useState(data ? data.points : (type === 'positive' ? 5 : -5));
  const [consequence, setConsequence] = useState(data?.consequence || 'no_action');
  const [description, setDescription] = useState(data?.description || '');
  const [location, setLocation] = useState((data as any)?.location || '');
  const [reportedBy, setReportedBy] = useState(data?.reportedBy || '');
  const [parentNotified, setParentNotified] = useState(data?.parentNotified || false);
  const [followUpRequired, setFollowUpRequired] = useState(data?.followUpRequired || false);

  const submit = () => {
    if (!category) { toast.error('Select a category'); return; }
    if (!title.trim()) { toast.error('Enter a title'); return; }
    if (!description.trim()) { toast.error('Enter a description'); return; }
    if (isEditing) {
      updateRecord.mutate({
        id: data!._id,
        data: {
          date, type, category, title, description, severity, points,
          consequence: consequence || undefined,
          location: location || undefined,
          reportedBy: reportedBy || undefined,
          parentNotified, followUpRequired,
        },
      }, {
        onSuccess: () => { toast.success('Behaviour record updated'); onClose(); },
        onError: (err: any) => toast.error(err?.response?.data?.message || 'Failed to update record'),
      });
      return;
    }
    const student = selectedStudent;
    if (!student) { toast.error('Select a student'); return; }
    createRecord.mutate({
      studentId,
      studentName: `${student.firstName || ''} ${student.lastName || ''}`.trim(),
      grade: student.currentGrade,
      section: student.currentSection,
      rollNumber: student.currentRollNumber,
      date, type, category, title, description, severity, points,
      consequence: consequence || undefined,
      location: location || undefined,
      reportedBy: reportedBy || undefined,
      parentNotified, followUpRequired,
    }, {
      onSuccess: () => { toast.success('Behaviour record saved'); onClose(); },
      onError: (err: any) => toast.error(err?.response?.data?.message || 'Failed to save record'),
    });
  };

  return (
    <ModalWrapper title={isEditing ? `Edit ${data!.studentName}'s Record` : 'Record Behaviour Incident'} onClose={onClose} size="lg"
      footer={<><BtnSecondary onClick={onClose}>Cancel</BtnSecondary><BtnPrimary onClick={submit} icon={<Save size={12} />}>{(createRecord.isPending || updateRecord.isPending) ? 'Saving…' : isEditing ? 'Save Changes' : 'Save Record'}</BtnPrimary></>}>
      <div className="space-y-3">
        {/* Type selector */}
        <div>
          <p className="text-[11px] font-semibold text-gray-500 uppercase mb-2">Behaviour Type *</p>
          <div className="flex gap-2">
            {(['positive', 'negative', 'neutral'] as const).map(t => (
              <button key={t} onClick={() => { setType(t); setCategory(''); setPoints(t === 'positive' ? 5 : t === 'negative' ? -5 : 0); }}
                className={`flex-1 py-2 rounded-lg border text-xs font-medium transition-all capitalize
                  ${type === t ? `${TYPE_CONFIG[t].bg} ${TYPE_CONFIG[t].color} ${TYPE_CONFIG[t].border} border` :
                  'bg-white text-gray-500 border-gray-200 hover:bg-gray-50'}`}>
                {TYPE_CONFIG[t].label}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {isEditing
            ? <Field label="Student" span><Input value={data!.studentName} disabled /></Field>
            : <Field label="Student" required span><StudentSelect value={studentId} onChange={(id, student) => { setStudentId(id); setSelectedStudent(student); }} /></Field>}
          <Field label="Category" required>
            <Sel value={category} onChange={e => setCategory(e.target.value)}><option value="">Select</option>
              {cats.map(c => <option key={c} value={c}>{CATEGORY_LABELS[c] || c}</option>)}
            </Sel>
          </Field>
          <Field label="Date & Time" required><Input type="date" value={date} onChange={e => setDate(e.target.value)} /></Field>
          <Field label="Severity">
            <Sel value={severity} onChange={e => setSeverity(e.target.value)}>
              {Object.entries(SEVERITY_CONFIG).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </Sel>
          </Field>
          <Field label="Title" required span><Input value={title} onChange={e => setTitle(e.target.value)} placeholder="Brief title of the incident" /></Field>
          <Field label="Points" required><Input type="number" value={points} onChange={e => setPoints(Number(e.target.value))} /></Field>
          <Field label="Consequence">
            <Sel value={consequence} onChange={e => setConsequence(e.target.value)}>
              <option value="no_action">No Action</option><option value="verbal_warning">Verbal Warning</option>
              <option value="written_warning">Written Warning</option><option value="parent_notification">Parent Notification</option>
              <option value="counselling">Counselling</option><option value="detention">Detention</option>
              <option value="suspension">Suspension</option><option value="commendation">Commendation</option>
            </Sel>
          </Field>
        </div>
        <Field label="Description" required>
          <Textarea rows={3} value={description} onChange={e => setDescription(e.target.value)} placeholder="Detailed description of the incident or observation..." />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Location"><Input value={location} onChange={e => setLocation(e.target.value)} placeholder="e.g. Classroom, Playground, Corridor" /></Field>
          <Field label="Reported By"><StaffSelect onChange={e => setReportedBy(e.target.options[e.target.selectedIndex]?.text ?? '')} /></Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label className="flex items-center gap-2 text-xs text-gray-600 cursor-pointer">
            <input type="checkbox" checked={parentNotified} onChange={e => setParentNotified(e.target.checked)} className="rounded" /> Parent Notification Required
          </label>
          <label className="flex items-center gap-2 text-xs text-gray-600 cursor-pointer">
            <input type="checkbox" checked={followUpRequired} onChange={e => setFollowUpRequired(e.target.checked)} className="rounded" /> Follow-up Required
          </label>
        </div>
      </div>
    </ModalWrapper>
  );
};

export const AddTarbiyahModal: React.FC<{ onClose: () => void; data?: TarbiyahAssessment & { _id: string } }> = ({ onClose, data }) => {
  const isEditing = !!data;
  const { data: characterSettings } = useQuery({ queryKey: ['character-settings'], queryFn: behaviourApi.getCharacterSettings });
  const traitList = characterSettings?.characteristics?.length ? characterSettings.characteristics : TARBIYAH_TRAITS;
  const scale = characterSettings?.ratingScale || { min: 1, max: 5 };
  const starValues = Array.from({ length: scale.max - scale.min + 1 }, (_, i) => scale.min + i);

  const [scores, setScores] = useState<Record<string, number>>({});
  useEffect(() => {
    if (data) {
      setScores(Object.fromEntries(data.traits.map((t: any) => [t.traitKey, t.score])));
    } else {
      setScores(Object.fromEntries(traitList.map((t: any) => [t.key, Math.ceil((scale.min + scale.max) / 2)])));
    }
  }, [characterSettings]); // eslint-disable-line react-hooks/exhaustive-deps
  const [notes, setNotes] = useState<Record<string, string>>(() =>
    data ? Object.fromEntries(data.traits.map((t: any) => [t.traitKey, t.observation || ''])) : {});
  const createTarbiyah = useCreateTarbiyah();
  const updateTarbiyah = useUpdateTarbiyah();

  // Period is deliberately free text (schools name their terms differently,
  // see TarbiyahTab's own periodOptions comment) - but that meant every
  // teacher re-typed it from scratch each time, and the slightest variation
  // ("TERM 1" vs "Term 1 2026-27" vs "Term-1") silently split one class's
  // assessments across several different "periods" in every period filter.
  // Suggesting the period strings already on file (most-used first) costs
  // nothing for a school naming a genuinely new period, but makes reusing
  // the existing one the path of least resistance instead of typing it
  // fresh and getting it slightly wrong.
  // Needs every period string ever used school-wide to suggest from, not
  // just the 20 most recently dated assessments (useTarbiyah()'s default) -
  // an older/less-recent period variant would otherwise never get
  // suggested, undermining the whole point of this autocomplete.
  const { data: existingTarbiyah } = useTarbiyah({ limit: 500 });
  const periodSuggestions = (() => {
    const counts = new Map<string, number>();
    for (const a of (existingTarbiyah as any)?.data || []) {
      if (a.period) counts.set(a.period, (counts.get(a.period) || 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([p]) => p);
  })();

  const [studentId, setStudentId] = useState(data?.studentId || '');
  const [selectedStudent, setSelectedStudent] = useState<any>(null);
  const [period, setPeriod] = useState(data?.period || '');
  const [periodType, setPeriodType] = useState(data?.periodType || 'termly');
  const [assessmentDate, setAssessmentDate] = useState(data?.assessmentDate ? data.assessmentDate.slice(0, 10) : new Date().toISOString().split('T')[0]);
  const [teacherObservations, setTeacherObservations] = useState(data?.teacherObservations || '');

  const submit = () => {
    const traits = traitList.map((t: any) => ({ traitKey: t.key, score: scores[t.key], observation: notes[t.key] || undefined }));
    const overallScore = traits.reduce((a: number, t: any) => a + t.score, 0) / traits.length;
    if (isEditing) {
      updateTarbiyah.mutate({
        id: data!._id,
        data: { period, periodType, assessmentDate, traits, teacherObservations: teacherObservations || undefined },
      }, {
        onSuccess: () => { toast.success(`${characterSettings?.moduleDisplayName || 'Tarbiyah'} assessment updated`); onClose(); },
        onError: (err: any) => toast.error(err?.response?.data?.message || 'Failed to update assessment'),
      });
      return;
    }
    const student = selectedStudent;
    if (!student) { toast.error('Select a student'); return; }
    if (!period.trim()) { toast.error(`Enter the assessment period, e.g. Term 1 ${getCurrentAcademicYear()}`); return; }
    createTarbiyah.mutate({
      studentId,
      studentName: `${student.firstName || ''} ${student.lastName || ''}`.trim(),
      grade: student.currentGrade,
      section: student.currentSection,
      period, periodType, assessmentDate, traits,
      overallScore: Math.round(overallScore * 10) / 10,
      teacherObservations: teacherObservations || undefined,
    }, {
      onSuccess: () => { toast.success(`${characterSettings?.moduleDisplayName || 'Tarbiyah'} assessment saved`); onClose(); },
      onError: (err: any) => toast.error(err?.response?.data?.message || 'Failed to save assessment'),
    });
  };

  return (
    <ModalWrapper title={isEditing ? `Edit ${data!.studentName}'s Assessment` : `${characterSettings?.moduleDisplayName || 'Tarbiyah'} Assessment`} subtitle="Character Development Evaluation" onClose={onClose} size="xl"
      footer={<><BtnSecondary onClick={onClose}>Cancel</BtnSecondary><BtnPrimary onClick={submit} icon={<Save size={12} />}>{(createTarbiyah.isPending || updateTarbiyah.isPending) ? 'Saving…' : isEditing ? 'Save Changes' : 'Save Assessment'}</BtnPrimary></>}>
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-3">
          {isEditing
            ? <Field label="Student" span><Input value={data!.studentName} disabled /></Field>
            : <Field label="Student" required span><StudentSelect value={studentId} onChange={(id, student) => { setStudentId(id); setSelectedStudent(student); }} /></Field>}
          <Field label="Period" required>
            <Input value={period} onChange={e => setPeriod(e.target.value)} placeholder={`e.g. Term 1 ${getCurrentAcademicYear()}`} list="tarbiyah-period-suggestions" />
            <datalist id="tarbiyah-period-suggestions">
              {periodSuggestions.map(p => <option key={p} value={p} />)}
            </datalist>
          </Field>
          <Field label="Assessment Date" required><Input type="date" value={assessmentDate} onChange={e => setAssessmentDate(e.target.value)} /></Field>
          <Field label="Period Type">
            <Sel value={periodType} onChange={e => setPeriodType(e.target.value)}>
              <option value="termly">Termly</option><option value="monthly">Monthly</option><option value="annual">Annual</option>
            </Sel>
          </Field>
        </div>

        <SectionHeader title={`Trait Scores (${scale.min} = Critical · ${scale.max} = Excellent)`} />
        <div className="grid grid-cols-2 gap-3">
          {traitList.map((t: any) => (
            <div key={t.key} className="bg-gray-50 rounded-xl p-3">
              <div className="flex items-center justify-between mb-2">
                <div>
                  <p className="text-xs font-semibold text-gray-700">{t.nameEn}</p>
                  {t.nameAr && <p className="text-[10px] text-gray-400" dir="rtl">{t.nameAr}</p>}
                  {t.nameLocal && <p className="text-[10px] text-gray-400" dir="rtl">{t.nameLocal}</p>}
                </div>
                <div className="flex gap-1">
                  {starValues.map(s => (
                    <button key={s} onClick={() => setScores(prev => ({ ...prev, [t.key]: s }))}
                      className={`w-6 h-6 rounded-full text-[10px] font-bold transition-all
                        ${scores[t.key] >= s ? 'bg-amber-400 text-white' : 'bg-gray-200 text-gray-500 hover:bg-amber-100'}`}>
                      {s}
                    </button>
                  ))}
                </div>
              </div>
              <Input placeholder="Observation note..." value={notes[t.key] || ''} onChange={e => setNotes(prev => ({ ...prev, [t.key]: e.target.value }))} className="text-[10px]" />
            </div>
          ))}
        </div>

        <Field label="Teacher Observations">
          <Textarea rows={2} value={teacherObservations} onChange={e => setTeacherObservations(e.target.value)} placeholder="Overall character observations and recommendations..." />
        </Field>
      </div>
    </ModalWrapper>
  );
};

export const ScheduleSessionModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const createSession = useCreateSession();

  const [studentId, setStudentId] = useState('');
  const [selectedStudent, setSelectedStudent] = useState<any>(null);
  const [type, setType] = useState('behavioural');
  const [format, setFormat] = useState('individual');
  const [sessionDate, setSessionDate] = useState('');
  const [sessionTime, setSessionTime] = useState('');
  const [duration, setDuration] = useState(45);
  const [counsellor, setCounsellor] = useState('');
  const [referredBy, setReferredBy] = useState('');
  const [referralReason, setReferralReason] = useState('');
  const [parentInformed, setParentInformed] = useState(false);
  const [confidential, setConfidential] = useState(false);

  const submit = () => {
    const student = selectedStudent;
    if (!student) { toast.error('Select a student'); return; }
    if (!sessionDate) { toast.error('Select a session date'); return; }
    if (!counsellor) { toast.error('Select a counsellor'); return; }
    if (!referredBy) { toast.error('Select who referred this student'); return; }
    createSession.mutate({
      studentId,
      studentName: `${student.firstName || ''} ${student.lastName || ''}`.trim(),
      grade: student.currentGrade,
      section: student.currentSection,
      sessionDate, sessionTime: sessionTime || undefined, duration,
      type, format, counsellor, referredBy,
      referralReason: referralReason || undefined,
      parentInformed, confidential,
    }, {
      onSuccess: () => { toast.success('Counselling session scheduled'); onClose(); },
      onError: (err: any) => toast.error(err?.response?.data?.message || 'Failed to schedule session'),
    });
  };

  return (
    <ModalWrapper title="Schedule Counselling Session" onClose={onClose} size="md"
      footer={<><BtnSecondary onClick={onClose}>Cancel</BtnSecondary><BtnPrimary onClick={submit} icon={<Calendar size={12} />}>{createSession.isPending ? 'Scheduling…' : 'Schedule'}</BtnPrimary></>}>
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Student" required span><StudentSelect value={studentId} onChange={(id, student) => { setStudentId(id); setSelectedStudent(student); }} /></Field>
          <Field label="Counselling Type" required>
            <Sel value={type} onChange={e => setType(e.target.value)}>
              <option value="behavioural">Behavioural</option><option value="academic">Academic</option>
              <option value="emotional">Emotional</option><option value="social">Social</option>
              <option value="tarbiyah">Tarbiyah</option><option value="family">Family</option>
            </Sel>
          </Field>
          <Field label="Format">
            <Sel value={format} onChange={e => setFormat(e.target.value)}>
              <option value="individual">Individual</option><option value="group">Group</option>
              <option value="parent">With Parent</option><option value="family">Family</option>
            </Sel>
          </Field>
          <Field label="Session Date" required><Input type="date" value={sessionDate} onChange={e => setSessionDate(e.target.value)} /></Field>
          <Field label="Session Time"><Input type="time" value={sessionTime} onChange={e => setSessionTime(e.target.value)} /></Field>
          <Field label="Duration (mins)"><Input type="number" value={duration} onChange={e => setDuration(Number(e.target.value))} /></Field>
          <Field label="Counsellor" required><StaffSelect placeholder="Select Counsellor" onChange={e => setCounsellor(e.target.options[e.target.selectedIndex]?.text ?? '')} /></Field>
          <Field label="Referred By" required><StaffSelect onChange={e => setReferredBy(e.target.options[e.target.selectedIndex]?.text ?? '')} /></Field>
        </div>
        <Field label="Referral Reason">
          <Textarea rows={2} value={referralReason} onChange={e => setReferralReason(e.target.value)} placeholder="Why is this student being referred for counselling?" />
        </Field>
        <div className="flex gap-4">
          <label className="flex items-center gap-2 text-xs text-gray-600 cursor-pointer">
            <input type="checkbox" checked={parentInformed} onChange={e => setParentInformed(e.target.checked)} className="rounded" /> Inform Parent
          </label>
          <label className="flex items-center gap-2 text-xs text-gray-600 cursor-pointer">
            <input type="checkbox" checked={confidential} onChange={e => setConfidential(e.target.checked)} className="rounded" /> Confidential Session
          </label>
        </div>
      </div>
    </ModalWrapper>
  );
};

export const CreateInterventionModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [actions, setActions] = useState([{ action: '', responsible: '', dueDate: '' }]);
  const { data: staffData } = useStaffList();
  const createIntervention = useCreateIntervention();

  const [studentId, setStudentId] = useState('');
  const [selectedStudent, setSelectedStudent] = useState<any>(null);
  const [type, setType] = useState('behavioural');
  const [tier, setTier] = useState(INTERVENTION_TIERS[0]?.value ?? 'tier2_targeted');
  const [startDate, setStartDate] = useState('');
  const [reviewDate, setReviewDate] = useState('');
  const [title, setTitle] = useState('');
  const [concern, setConcern] = useState('');
  const [rootCauseTags, setRootCauseTags] = useState<string[]>([]);
  const [interviewSummary, setInterviewSummary] = useState('');
  const [parentConsented, setParentConsented] = useState(false);
  const [team, setTeam] = useState<string[]>([]);

  const toggleTeamMember = (name: string) =>
    setTeam(prev => prev.includes(name) ? prev.filter(n => n !== name) : [...prev, name]);

  const toggleRootCause = (value: string) =>
    setRootCauseTags(prev => prev.includes(value) ? prev.filter(v => v !== value) : [...prev, value]);

  const submit = () => {
    const student = selectedStudent;
    if (!student) { toast.error('Select a student'); return; }
    if (!title.trim()) { toast.error('Enter a title'); return; }
    if (!concern.trim()) { toast.error('Describe the concern'); return; }
    if (!startDate) { toast.error('Select a start date'); return; }
    createIntervention.mutate({
      studentId,
      studentName: `${student.firstName || ''} ${student.lastName || ''}`.trim(),
      grade: student.currentGrade,
      section: student.currentSection,
      type, tier, title, concern, startDate,
      reviewDate: reviewDate || undefined,
      rootCauseTags,
      interviewSummary: interviewSummary.trim() || undefined,
      parentConsented,
      parentConsentDate: parentConsented ? new Date().toISOString() : undefined,
      actions: actions.filter(a => a.action.trim()),
      team,
    }, {
      onSuccess: () => { toast.success('Intervention plan created'); onClose(); },
      onError: (err: any) => toast.error(err?.response?.data?.message || 'Failed to create plan'),
    });
  };

  return (
    <ModalWrapper title="Create Intervention Plan" subtitle="PBIS-aligned behaviour support" onClose={onClose} size="xl"
      footer={<><BtnSecondary onClick={onClose}>Cancel</BtnSecondary><BtnPrimary onClick={submit} icon={<Save size={12} />}>{createIntervention.isPending ? 'Creating…' : 'Create Plan'}</BtnPrimary></>}>
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Student" required span><StudentSelect value={studentId} onChange={(id, student) => { setStudentId(id); setSelectedStudent(student); }} /></Field>
          <Field label="Type" required>
            <Sel value={type} onChange={e => setType(e.target.value)}>
              <option value="behavioural">Behavioural</option><option value="academic">Academic</option>
              <option value="emotional">Emotional</option><option value="tarbiyah">Tarbiyah</option>
              <option value="attendance">Attendance</option>
            </Sel>
          </Field>
          <Field label="Tier" required>
            <Sel value={tier} onChange={e => setTier(e.target.value)}>
              {INTERVENTION_TIERS.map(t => <option key={t.value} value={t.value}>{t.label} — {t.desc}</option>)}
            </Sel>
          </Field>
          <Field label="Start Date" required><Input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} /></Field>
          <Field label="Review Date"><Input type="date" value={reviewDate} onChange={e => setReviewDate(e.target.value)} /></Field>
        </div>
        <Field label="Title" required><Input value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. Behaviour Improvement Plan — Student Name" /></Field>
        <Field label="Concern" required>
          <Textarea rows={2} value={concern} onChange={e => setConcern(e.target.value)} placeholder="What specific behaviour concern is this plan addressing?" />
        </Field>
        <SectionHeader title="Office Interview — Root Cause" />
        <Field label="Root Cause(s) Identified" span>
          <div className="grid grid-cols-2 gap-2">
            {ROOT_CAUSE_TAGS.map(rc => (
              <label key={rc.value} className="flex items-center gap-2 text-xs text-gray-600 cursor-pointer bg-gray-50 rounded-lg px-3 py-2">
                <input type="checkbox" checked={rootCauseTags.includes(rc.value)} onChange={() => toggleRootCause(rc.value)} className="rounded" />{rc.label}
              </label>
            ))}
          </div>
        </Field>
        <Field label="Interview Summary" span>
          <Textarea rows={3} value={interviewSummary} onChange={e => setInterviewSummary(e.target.value)}
            placeholder="Key points / responses from the office interview with the student (what they said, who they named, how they responded)" />
        </Field>
        <label className="flex items-center gap-2 text-xs text-gray-600 cursor-pointer">
          <input type="checkbox" checked={parentConsented} onChange={e => setParentConsented(e.target.checked)} className="rounded" /> Parent informed / consented to this plan
        </label>
        <SectionHeader title="Action Steps" />
        {actions.map((a, i) => (
          <div key={i} className="grid grid-cols-5 gap-2 items-end">
            <div className="col-span-2">
              {i === 0 && <p className="text-[10px] text-gray-400 mb-1">Action</p>}
              <Input placeholder="Specific action step" value={a.action} onChange={e => setActions(prev => prev.map((x, j) => j === i ? { ...x, action: e.target.value } : x))} />
            </div>
            <div>
              {i === 0 && <p className="text-[10px] text-gray-400 mb-1">Responsible</p>}
              <StaffSelect placeholder="Staff" onChange={e => {
                const name = e.target.options[e.target.selectedIndex]?.text ?? '';
                setActions(prev => prev.map((x, j) => j === i ? { ...x, responsible: name } : x));
              }} />
            </div>
            <div>
              {i === 0 && <p className="text-[10px] text-gray-400 mb-1">Due Date</p>}
              <Input type="date" value={a.dueDate} onChange={e => setActions(prev => prev.map((x, j) => j === i ? { ...x, dueDate: e.target.value } : x))} />
            </div>
            <button onClick={() => setActions(prev => prev.filter((_, j) => j !== i))}
              className="p-2 text-red-400 hover:bg-red-50 rounded-lg"><Trash2 size={13} /></button>
          </div>
        ))}
        <button onClick={() => setActions(prev => [...prev, { action: '', responsible: '', dueDate: '' }])}
          className="flex items-center gap-1.5 text-xs text-[#1e3a5f] font-medium hover:underline">
          <Plus size={12} /> Add Action
        </button>
        <SectionHeader title="Support Team" />
        <div className="grid grid-cols-3 gap-2">
          {(staffData || []).slice(0, 6).map((s: any) => {
            const name = `${s.firstName} ${s.lastName}`
            return (
              <label key={s._id} className="flex items-center gap-2 text-xs text-gray-600 cursor-pointer bg-gray-50 rounded-lg px-3 py-2">
                <input type="checkbox" checked={team.includes(name)} onChange={() => toggleTeamMember(name)} className="rounded" />{name}
              </label>
            )
          })}
        </div>
      </div>
    </ModalWrapper>
  );
};

// ── Character Programme Settings Modal ─────────────────────────
export const CharacterSettingsModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const queryClient = useQueryClient();
  const { data: settings } = useQuery({ queryKey: ['character-settings'], queryFn: behaviourApi.getCharacterSettings });

  const [displayName, setDisplayName] = useState('');
  const [traits, setTraits] = useState<any[]>([]);
  const [scaleMin, setScaleMin] = useState(1);
  const [scaleMax, setScaleMax] = useState(5);

  useEffect(() => {
    if (settings) {
      setDisplayName(settings.moduleDisplayName || 'Tarbiyah');
      setTraits(settings.characteristics || []);
      setScaleMin(settings.ratingScale?.min ?? 1);
      setScaleMax(settings.ratingScale?.max ?? 5);
    }
  }, [settings]);

  const save = useMutation({
    mutationFn: () => behaviourApi.updateCharacterSettings({
      moduleDisplayName: displayName,
      characteristics: traits,
      ratingScale: { min: scaleMin, max: scaleMax, labels: [] },
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['character-settings'] });
      toast.success('Settings saved');
      onClose();
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Failed to save'),
  });

  function updateTrait(i: number, field: string, value: string) {
    setTraits(prev => prev.map((t, idx) => idx === i ? { ...t, [field]: value } : t));
  }
  function addTrait() {
    setTraits(prev => [...prev, { key: `custom_${Date.now()}`, nameEn: '', nameLocal: '', category: 'character' }]);
  }
  function removeTrait(i: number) {
    setTraits(prev => prev.filter((_, idx) => idx !== i));
  }

  return (
    <ModalWrapper title="Character Programme Settings" subtitle="Make this programme genuinely yours — not a re-skin of the defaults" onClose={onClose} size="xl"
      footer={<><BtnSecondary onClick={onClose}>Cancel</BtnSecondary><BtnPrimary onClick={() => save.mutate()} icon={<Save size={12} />}>{save.isPending ? 'Saving…' : 'Save Settings'}</BtnPrimary></>}>
      <div className="space-y-4">
        <Field label="Programme Name" required>
          <Input value={displayName} onChange={e => setDisplayName(e.target.value)} placeholder="e.g. Tarbiyah, Character Development, Akhlaq" />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Rating Scale — Minimum">
            <Input type="number" min={1} value={scaleMin} onChange={e => setScaleMin(Number(e.target.value) || 1)} />
          </Field>
          <Field label="Rating Scale — Maximum">
            <Input type="number" min={scaleMin + 1} value={scaleMax} onChange={e => setScaleMax(Number(e.target.value) || 5)} />
          </Field>
        </div>

        <SectionHeader title="Characteristics" />
        <div className="space-y-2">
          {traits.map((t, i) => (
            <div key={t.key} className="grid grid-cols-[2fr_1.5fr_1fr_24px] gap-2 items-center bg-gray-50 rounded-lg p-2">
              <Input placeholder="Name (e.g. Truthfulness)" value={t.nameEn} onChange={e => updateTrait(i, 'nameEn', e.target.value)} className="text-xs" />
              <Input placeholder="Local/native name (optional)" value={t.nameLocal || t.nameAr || ''} onChange={e => updateTrait(i, 'nameLocal', e.target.value)} className="text-xs" />
              <Sel value={t.category || 'character'} onChange={e => updateTrait(i, 'category', e.target.value)} className="text-xs">
                <option value="character">Character</option>
                <option value="social">Social</option>
                <option value="academic">Academic</option>
                <option value="spiritual">Spiritual</option>
              </Sel>
              <button onClick={() => removeTrait(i)} className="text-gray-300 hover:text-red-500 text-sm">✕</button>
            </div>
          ))}
        </div>
        <button onClick={addTrait} className="text-xs text-[#1e3a5f] font-medium hover:underline">+ Add Characteristic</button>
      </div>
    </ModalWrapper>
  );
};

// ── View / Resolve a Behaviour Record ───────────────────────────
// The Records tab's "View" and "Resolve" buttons called onOpenModal with
// these keys but nothing ever rendered for them - clicking did nothing.
export const ViewRecordModal: React.FC<{ onClose: () => void; data: BehaviourRecord & { _id: string }; onResolve?: () => void }> =
  ({ onClose, data: r, onResolve }) => (
    <ModalWrapper title={r.title} subtitle={`${r.studentName} · ${r.grade}${r.section ? ' · ' + r.section : ''}`} onClose={onClose} size="md"
      footer={<>
        <BtnSecondary onClick={onClose}>Close</BtnSecondary>
        {!r.resolved && r.type === 'negative' && onResolve && <BtnPrimary onClick={onResolve} icon={<Check size={12} />}>Resolve</BtnPrimary>}
      </>}>
      <div className="space-y-3">
        <div className="flex items-center gap-2 flex-wrap">
          <TypeBadge type={r.type} />
          <SeverityBadge severity={r.severity} />
          <PointsBadge points={r.points} />
          {r.resolved
            ? <span className="text-[10px] text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full font-medium">Resolved</span>
            : <span className="text-[10px] text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full font-medium">Open</span>}
        </div>
        <div className="grid grid-cols-2 gap-3 text-xs">
          <div><p className="text-[10px] text-gray-400">Category</p><p className="font-medium text-gray-700">{CATEGORY_LABELS[r.category] || r.category}</p></div>
          <div><p className="text-[10px] text-gray-400">Date</p><p className="font-medium text-gray-700">{r.date?.slice(0, 10)}</p></div>
          <div><p className="text-[10px] text-gray-400">Reported By</p><p className="font-medium text-gray-700">{r.reportedBy || '—'}</p></div>
          {(r as any).location && <div><p className="text-[10px] text-gray-400">Location</p><p className="font-medium text-gray-700">{(r as any).location}</p></div>}
        </div>
        <div>
          <p className="text-[10px] text-gray-400 mb-1">Description</p>
          <p className="text-xs text-gray-600 bg-gray-50 rounded-lg p-3 whitespace-pre-wrap">{r.description}</p>
        </div>
        {r.consequence && r.consequence !== 'no_action' && (
          <div><p className="text-[10px] text-gray-400">Consequence</p><p className="text-xs font-medium text-gray-700 capitalize">{r.consequence.replace(/_/g, ' ')}</p></div>
        )}
        <div className="flex gap-4 text-[10px]">
          {r.parentNotified && <span className="text-emerald-600">✓ Parent notified</span>}
          {r.followUpRequired && <span className="text-amber-600">⏰ Follow-up required{r.followUpDate ? ` (${r.followUpDate.slice(0, 10)})` : ''}</span>}
        </div>
      </div>
    </ModalWrapper>
  );

export const ResolveRecordModal: React.FC<{ onClose: () => void; data: BehaviourRecord & { _id: string } }> = ({ onClose, data: r }) => {
  const [note, setNote] = useState('');
  const resolveRecord = useResolveRecord();

  const submit = () => {
    resolveRecord.mutate({ id: r._id, note }, {
      onSuccess: () => { toast.success('Record marked resolved'); onClose(); },
      onError: (err: any) => toast.error(err?.response?.data?.message || 'Failed to resolve record'),
    });
  };

  return (
    <ModalWrapper title={`Resolve: ${r.title}`} subtitle={`${r.studentName} · ${r.grade}`} onClose={onClose} size="md"
      footer={<><BtnSecondary onClick={onClose}>Cancel</BtnSecondary><BtnPrimary onClick={submit} icon={<Check size={12} />}>{resolveRecord.isPending ? 'Resolving…' : 'Mark Resolved'}</BtnPrimary></>}>
      <div className="space-y-3">
        <div className="bg-gray-50 rounded-lg p-3 text-xs text-gray-600">{r.description}</div>
        <Field label="Resolution Note">
          <Textarea rows={3} value={note} onChange={e => setNote(e.target.value)} placeholder="How was this resolved? (e.g. parent met, verbal warning given, follow-up complete...)" />
        </Field>
      </div>
    </ModalWrapper>
  );
};

// ── View a Counselling Session ───────────────────────────────────
// Clicking a counselling card (or its "View →" link) called
// onOpenModal('viewSession', s), but no modal ever rendered for it, and
// useCompleteSession existed with nothing in the UI that called it -
// once scheduled, a session could never actually be recorded as done.
export const ViewSessionModal: React.FC<{ onClose: () => void; data: CounsellingSession & { _id: string } }> = ({ onClose, data: s }) => {
  const completeSession = useCompleteSession();
  const isScheduled = s.status === 'scheduled';
  const [sessionNotes, setSessionNotes] = useState(s.sessionNotes || '');
  const [studentResponse, setStudentResponse] = useState(s.studentResponse || '');
  const [actionPlan, setActionPlan] = useState(s.actionPlan || '');
  const [outcomeStatus, setOutcomeStatus] = useState<'completed' | 'no_show' | 'cancelled'>('completed');
  const [followUpRequired, setFollowUpRequired] = useState(s.followUpRequired || false);
  const [nextSessionDate, setNextSessionDate] = useState(s.nextSessionDate?.slice(0, 10) || '');

  const submit = () => {
    completeSession.mutate({
      id: s._id,
      data: {
        status: outcomeStatus,
        sessionNotes: sessionNotes || undefined,
        studentResponse: studentResponse || undefined,
        actionPlan: actionPlan || undefined,
        followUpRequired,
        nextSessionDate: followUpRequired ? (nextSessionDate || undefined) : undefined,
      },
    }, {
      onSuccess: () => { toast.success('Session updated'); onClose(); },
      onError: (err: any) => toast.error(err?.response?.data?.message || 'Failed to update session'),
    });
  };

  return (
    <ModalWrapper title={`${s.studentName}'s Counselling Session`} subtitle={`${s.grade} · Referred by ${s.referredBy}`} onClose={onClose} size="lg"
      footer={isScheduled
        ? <><BtnSecondary onClick={onClose}>Cancel</BtnSecondary><BtnPrimary onClick={submit} icon={<Save size={12} />}>{completeSession.isPending ? 'Saving…' : 'Save Outcome'}</BtnPrimary></>
        : <BtnSecondary onClick={onClose}>Close</BtnSecondary>}>
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3 text-xs">
          <div><p className="text-[10px] text-gray-400">Type</p><p className="font-medium text-gray-700 capitalize">{s.type} counselling · {s.format}</p></div>
          <div><p className="text-[10px] text-gray-400">Status</p><p className="font-medium text-gray-700 capitalize">{s.status.replace('_', ' ')}</p></div>
          <div><p className="text-[10px] text-gray-400">Date & Time</p><p className="font-medium text-gray-700">{s.sessionDate}{s.sessionTime ? ` · ${s.sessionTime}` : ''}</p></div>
          <div><p className="text-[10px] text-gray-400">Counsellor</p><p className="font-medium text-gray-700">{s.counsellor}{s.duration ? ` · ${s.duration} min` : ''}</p></div>
        </div>
        {s.referralReason && (
          <div><p className="text-[10px] text-gray-400 mb-1">Referral Reason</p><p className="text-xs text-gray-600 bg-gray-50 rounded-lg p-3">{s.referralReason}</p></div>
        )}
        <div className="flex gap-4 text-[10px]">
          {s.parentInformed && <span className="text-emerald-600">✓ Parent informed</span>}
          {s.confidential && <span className="text-gray-400">🔒 Confidential</span>}
        </div>

        {isScheduled ? (
          <>
            <SectionHeader title="Record Outcome" />
            <Field label="Outcome">
              <Sel value={outcomeStatus} onChange={e => setOutcomeStatus(e.target.value as any)}>
                <option value="completed">Completed</option>
                <option value="no_show">No Show</option>
                <option value="cancelled">Cancelled</option>
              </Sel>
            </Field>
            {outcomeStatus === 'completed' && (
              <>
                <Field label="Session Notes"><Textarea rows={3} value={sessionNotes} onChange={e => setSessionNotes(e.target.value)} placeholder="What was discussed in this session?" /></Field>
                <Field label="Student Response"><Textarea rows={2} value={studentResponse} onChange={e => setStudentResponse(e.target.value)} placeholder="How did the student respond?" /></Field>
                <Field label="Action Plan"><Textarea rows={2} value={actionPlan} onChange={e => setActionPlan(e.target.value)} placeholder="Agreed next steps..." /></Field>
                <div className="flex items-center gap-3">
                  <label className="flex items-center gap-2 text-xs text-gray-600 cursor-pointer">
                    <input type="checkbox" checked={followUpRequired} onChange={e => setFollowUpRequired(e.target.checked)} className="rounded" /> Follow-up Required
                  </label>
                  {followUpRequired && <Input type="date" value={nextSessionDate} onChange={e => setNextSessionDate(e.target.value)} />}
                </div>
              </>
            )}
          </>
        ) : (
          <>
            {s.sessionNotes && <div><p className="text-[10px] text-gray-400 mb-1">Session Notes</p><p className="text-xs text-gray-600 bg-gray-50 rounded-lg p-3 whitespace-pre-wrap">{s.sessionNotes}</p></div>}
            {s.studentResponse && <div><p className="text-[10px] text-gray-400 mb-1">Student Response</p><p className="text-xs text-gray-600 bg-gray-50 rounded-lg p-3 whitespace-pre-wrap">{s.studentResponse}</p></div>}
            {s.actionPlan && <div><p className="text-[10px] text-gray-400 mb-1">Action Plan</p><p className="text-xs text-gray-600 bg-emerald-50 rounded-lg p-3 whitespace-pre-wrap">{s.actionPlan}</p></div>}
          </>
        )}
      </div>
    </ModalWrapper>
  );
};

// ── View an Intervention Plan / Add Progress Note ────────────────
// Same dead-button pattern as Records/Counselling: "Full Plan →" and
// "+ Progress Note" both called onOpenModal with no matching render.
export const ViewInterventionModal: React.FC<{ onClose: () => void; data: Intervention & { _id: string } }> = ({ onClose, data: int }) => {
  const tierCfg = INTERVENTION_TIERS.find(t => t.value === int.tier);
  return (
    <ModalWrapper title={int.title} subtitle={`${int.studentName} · ${int.grade}`} onClose={onClose} size="xl"
      footer={<BtnSecondary onClick={onClose}>Close</BtnSecondary>}>
      <div className="space-y-4">
        <div className="flex items-center gap-2 flex-wrap">
          <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${tierCfg?.color}`}>{tierCfg?.label}</span>
          <span className="text-[10px] px-2 py-0.5 rounded-full font-medium capitalize bg-blue-100 text-blue-700">{int.status.replace('_', ' ')}</span>
          {int.escalated && <span className="text-[10px] px-2 py-0.5 rounded-full font-medium bg-red-100 text-red-700">Escalated → {int.escalatedTo || 'Campus Head'}</span>}
        </div>
        <div className="grid grid-cols-2 gap-3 text-xs">
          <div><p className="text-[10px] text-gray-400">Start Date</p><p className="font-medium text-gray-700">{int.startDate}</p></div>
          <div><p className="text-[10px] text-gray-400">Review Date</p><p className="font-medium text-gray-700">{int.reviewDate || '—'}</p></div>
        </div>
        <div><p className="text-[10px] text-gray-400 mb-1">Concern</p><p className="text-xs text-gray-600 bg-gray-50 rounded-lg p-3">{int.concern}</p></div>
        {!!int.rootCauseTags?.length && (
          <div className="flex flex-wrap gap-1">
            {int.rootCauseTags.map(tag => {
              const cfg = ROOT_CAUSE_TAGS.find(rc => rc.value === tag);
              return <span key={tag} className="text-[9px] px-1.5 py-0.5 rounded-full bg-indigo-50 text-indigo-600 font-medium">{cfg?.label || tag}</span>;
            })}
          </div>
        )}
        {int.interviewSummary && (
          <div><p className="text-[10px] text-gray-400 mb-1">Interview Summary</p><p className="text-xs text-gray-600 bg-gray-50 rounded-lg p-3 whitespace-pre-wrap">{int.interviewSummary}</p></div>
        )}
        <SectionHeader title="Action Steps" />
        <div className="space-y-1.5">
          {int.actions.map(a => (
            <div key={a._id} className="flex items-center gap-2 text-xs bg-gray-50 rounded-lg px-3 py-2">
              {a.status === 'completed'
                ? <CheckCircle size={13} className="text-emerald-500 flex-shrink-0" />
                : a.status === 'in_progress'
                ? <Clock size={13} className="text-amber-500 flex-shrink-0" />
                : <div className="w-3 h-3 rounded-full border-2 border-gray-300 flex-shrink-0" />}
              <span className={a.status === 'completed' ? 'line-through text-gray-400' : 'text-gray-700'}>{a.action}</span>
              <span className="text-gray-400 ml-auto">{a.responsible}{a.dueDate ? ` · ${a.dueDate}` : ''}</span>
            </div>
          ))}
        </div>
        <SectionHeader title="Support Team" />
        <p className="text-xs text-gray-600">{int.team.join(', ') || '—'}</p>
        <SectionHeader title="Progress Notes" />
        {int.progressNotes?.length
          ? <div className="space-y-2">{int.progressNotes.slice().reverse().map((p, i) => (
              <div key={i} className="bg-gray-50 rounded-lg p-2.5 text-xs">
                <p className="text-gray-600">{p.note}</p>
                <p className="text-[10px] text-gray-400 mt-1">{p.addedBy} · {p.date?.slice(0, 10)}</p>
              </div>
            ))}</div>
          : <p className="text-xs text-gray-400">No progress notes yet.</p>}
      </div>
    </ModalWrapper>
  );
};

export const AddProgressModal: React.FC<{ onClose: () => void; data: Intervention & { _id: string } }> = ({ onClose, data: int }) => {
  const [note, setNote] = useState('');
  const addProgress = useAddProgress();

  const submit = () => {
    if (!note.trim()) { toast.error('Enter a progress note'); return; }
    addProgress.mutate({ id: int._id, note }, {
      onSuccess: () => { toast.success('Progress note added'); onClose(); },
      onError: (err: any) => toast.error(err?.response?.data?.message || 'Failed to add progress note'),
    });
  };

  return (
    <ModalWrapper title={`Progress Note — ${int.title}`} subtitle={int.studentName} onClose={onClose} size="md"
      footer={<><BtnSecondary onClick={onClose}>Cancel</BtnSecondary><BtnPrimary onClick={submit} icon={<Send size={12} />}>{addProgress.isPending ? 'Adding…' : 'Add Note'}</BtnPrimary></>}>
      <div className="space-y-3">
        {!!int.progressNotes?.length && (
          <div className="space-y-2 max-h-40 overflow-y-auto">
            {int.progressNotes.slice().reverse().map((p, i) => (
              <div key={i} className="bg-gray-50 rounded-lg p-2.5 text-xs">
                <p className="text-gray-600">{p.note}</p>
                <p className="text-[10px] text-gray-400 mt-1">{p.addedBy} · {p.date?.slice(0, 10)}</p>
              </div>
            ))}
          </div>
        )}
        <Field label="New Progress Note" required>
          <Textarea rows={3} value={note} onChange={e => setNote(e.target.value)} placeholder="What progress has been made on this plan?" />
        </Field>
      </div>
    </ModalWrapper>
  );
};

// ============================================================
// MAIN INDEX
// ============================================================
const TABS = [
  { key: 'dashboard', label: 'Dashboard', icon: BarChart2 },
  { key: 'records', label: 'Records', icon: Flag },
  { key: 'tarbiyah', label: 'Tarbiyah', icon: Heart },
  { key: 'qaida', label: 'Qaida & Tajweed', icon: BookOpen },
  { key: 'nazra', label: 'Nazra Quran', icon: BookMarked },
  { key: 'counselling', label: 'Counselling', icon: MessageSquare },
  { key: 'interventions', label: 'Interventions', icon: Shield },
  { key: 'reports', label: 'Reports', icon: Activity },
] as const;

type TabKey = typeof TABS[number]['key'];
const DEFAULT_MODALS = {
  addRecord: false, editRecord: false, viewRecord: false, resolveRecord: false,
  addTarbiyah: false, editTarbiyah: false, viewTarbiyah: false,
  scheduleSession: false, viewSession: false,
  createIntervention: false, viewIntervention: false, addProgress: false,
  characterSettings: false,
};

const BehaviourModule: React.FC = () => {
  const { canAccess } = useAuth();
  const visibleTabs = TABS.filter(tab => canAccess("behaviour:view", tab.key));
  const [activeTab, setActiveTab] = useState<TabKey>(() => initialTab(visibleTabs.map(t => t.key), visibleTabs[0]?.key ?? 'dashboard'));
  const [modals, setModals] = useState(DEFAULT_MODALS);
  const [selectedData, setSelectedData] = useState<any>(null);

  const { data: characterSettings } = useQuery({ queryKey: ['character-settings'], queryFn: behaviourApi.getCharacterSettings });
  const moduleDisplayName = characterSettings?.moduleDisplayName || 'Tarbiyah';

  // Tab badges used to be hardcoded strings ('5', '2', '1', '1') baked into
  // the TABS array — permanently showing the same fake counts no matter how
  // many real records/sessions/interventions actually existed. Computing
  // them for real here instead.
  const { data: recordsForBadge } = useRecords();
  // Same fetch-all fix as TarbiyahTab.tsx - without a limit this badge
  // count was silently computed over only the 20 most-recently-dated
  // assessments school-wide, undercounting for any school with more on file.
  const { data: tarbiyahForBadge } = useTarbiyah({ limit: 500 });
  const { data: counsellingForBadge } = useCounselling();
  const { data: interventionsForBadge } = useInterventions();
  const badgeCounts: Record<string, number> = {
    records: (recordsForBadge?.data ?? []).filter((r: any) => !r.resolved).length,
    // Percentage-based rather than a raw "< 3" threshold, which silently
    // assumed a fixed 1-5 scale - now correct for any configured scale.
    tarbiyah: (tarbiyahForBadge?.data ?? []).filter((t: any) => (t.overallPercentage ?? 0) < 50).length,
    counselling: (counsellingForBadge?.data ?? []).filter((s: any) => s.status === 'scheduled').length,
    interventions: (interventionsForBadge?.data ?? []).filter((i: any) => i.status === 'active').length,
  };

  const openModal = (modal: string, data?: any) => {
    setSelectedData(data);
    setModals({ ...DEFAULT_MODALS, [modal]: true });
  };
  const closeModals = () => { setModals(DEFAULT_MODALS); setSelectedData(null); };

  const renderTab = () => {
    if (!canAccess("behaviour:view", activeTab)) {
      return (
        <div className="text-center py-16 text-slate-400">
          <p className="text-sm font-medium">You don't have access to this section.</p>
          <p className="text-xs mt-1">Ask an administrator to grant it under Roles &amp; Permissions.</p>
        </div>
      );
    }
    switch (activeTab) {
      case 'dashboard': return <BehaviourDashboard onViewRecords={() => setActiveTab('records')} />;
      case 'records': return <BehaviourRecordsTab onOpenModal={openModal} />;
      case 'tarbiyah': return <TarbiyahTab onOpenModal={openModal} />;
      case 'qaida': return <QaidaTab />;
      case 'nazra': return <NazraTab />;
      case 'counselling': return <CounsellingTab onOpenModal={openModal} />;
      case 'interventions': return <InterventionsTab onOpenModal={openModal} />;
      case 'reports': return <BehaviourReportsTab />;
    }
  };

  return (
    <div className="flex flex-col h-full bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-100">
        <ModuleHeader
          icon={Heart}
          title={`Behaviour & ${moduleDisplayName}`}
          subtitle="Character Development & Conduct Management · 2025–26"
          actions={
            <>
              <Button variant="navy" size="sm" className="text-xs" onClick={() => openModal('addRecord')}>
                <Plus size={13} className="mr-1.5" /> Record Incident
              </Button>
              <Button variant="emerald" size="sm" className="text-xs" onClick={() => openModal('addTarbiyah')}>
                <Heart size={13} className="mr-1.5" /> {moduleDisplayName} Assessment
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="text-xs px-3"
                onClick={() => openModal('characterSettings')}
                title={`Customize ${moduleDisplayName} name, characteristics, and rating scale`}
              >
                <Settings size={13} />
              </Button>
              <ModuleTourButton moduleKey="behaviour" steps={buildModuleTourSteps(
                visibleTabs.map(t => ({ id: t.key, label: t.key === 'tarbiyah' ? moduleDisplayName : t.label })),
                {
                  dashboard: 'An overview of incidents, assessments, and interventions.',
                  records: 'Log and resolve behaviour incidents.',
                  tarbiyah: `${moduleDisplayName} character-development assessments.`,
                  qaida: 'Qaida and Tajweed progress tracking.',
                  nazra: 'Nazra Quran recitation progress tracking.',
                  counselling: 'Schedule and record counselling sessions.',
                  interventions: 'Active behaviour interventions and their progress.',
                  reports: 'Behaviour and character-development reports.',
                },
              )} />
            </>
          }
        />
        <div className="px-6">
          <TabBar
            tabs={visibleTabs.map(tab => ({
              id: tab.key,
              label: tab.key === 'tarbiyah' ? moduleDisplayName : tab.label,
              icon: tab.icon,
              count: badgeCounts[tab.key] > 0 ? badgeCounts[tab.key] : undefined,
            }))}
            activeId={activeTab}
            onChange={(id) => setActiveTab(id as TabKey)}
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-6">{renderTab()}</div>

      {/* Modals */}
      {(modals.addRecord || modals.editRecord) && <AddRecordModal data={modals.editRecord ? selectedData : undefined} onClose={closeModals} />}
      {(modals.addTarbiyah || modals.editTarbiyah) && <AddTarbiyahModal data={modals.editTarbiyah ? selectedData : undefined} onClose={closeModals} />}
      {modals.scheduleSession && <ScheduleSessionModal onClose={closeModals} />}
      {modals.createIntervention && <CreateInterventionModal onClose={closeModals} />}
      {modals.characterSettings && <CharacterSettingsModal onClose={closeModals} />}
      {modals.viewRecord && <ViewRecordModal data={selectedData} onClose={closeModals} onResolve={() => setModals({ ...DEFAULT_MODALS, resolveRecord: true })} />}
      {modals.resolveRecord && <ResolveRecordModal data={selectedData} onClose={closeModals} />}
      {modals.viewSession && <ViewSessionModal data={selectedData} onClose={closeModals} />}
      {modals.viewIntervention && <ViewInterventionModal data={selectedData} onClose={closeModals} />}
      {modals.addProgress && <AddProgressModal data={selectedData} onClose={closeModals} />}
    </div>
  );
};

export default BehaviourModule;
