import api from '../lib/api';

export type PromotionAction = 'promote' | 'retain' | 'graduate';

export interface PlanStudent {
  id: string; name: string; grNo: string; rollNumber: string;
  result: { result?: 'pass' | 'fail'; percentage?: number; grade?: string; position?: number; source: string } | null;
  suggested: PromotionAction;
  yearNote?: string;
}
export interface PlanClass {
  key: string; campusId: string | null; campusName: string | null; grade: string; section: string;
  toGrade: string | null; toSection: string; unknownGrade: boolean; isTopClass: boolean;
  students: PlanStudent[];
}
export interface PromotionPlan {
  fromYear: string; toYear: string; inProgressBatchId: string | null;
  grades: { name: string; campusId: string | null; sections: string[] }[];
  classes: PlanClass[];
  totals: { students: number; classes: number };
}
export interface PromotionBatch {
  _id: string; fromYear: string; toYear: string; status: 'in_progress' | 'completed' | 'undone';
  promoted: number; retained: number; graduated: number; rollNumbers?: string; madeCurrent?: boolean;
  notes: string[]; createdBy?: string; createdAt: string; completedAt?: string; undoneAt?: string;
}
export interface CommitResult { batchId: string; promoted: number; retained: number; graduated: number; errors: { studentId: string; name: string; message: string }[] }

const promotionService = {
  plan: (fromYear: string, toYear: string) =>
    api.get<PromotionPlan>('/promotion/plan', { params: { fromYear, toYear }, timeout: 60000 }).then((r) => r.data),
  commit: (fromYear: string, toYear: string, decisions: { studentId: string; action: PromotionAction; toGrade?: string; toSection?: string }[], batchId?: string) =>
    api.post<CommitResult>('/promotion/commit', { fromYear, toYear, decisions, batchId }, { timeout: 120000 }).then((r) => r.data),
  finish: (batchId: string, rollNumbers: 'alphabetical' | 'keep' | 'clear', makeCurrent: boolean) =>
    api.post<{ notes: string[]; promoted: number; retained: number; graduated: number }>(`/promotion/batches/${batchId}/finish`, { rollNumbers, makeCurrent }, { timeout: 120000 }).then((r) => r.data),
  batches: () => api.get<PromotionBatch[]>('/promotion/batches').then((r) => r.data),
  undo: (batchId: string) =>
    api.post<{ restored: number; kept: number; notes: string[] }>(`/promotion/batches/${batchId}/undo`, {}, { timeout: 120000 }).then((r) => r.data),
};

export default promotionService;
