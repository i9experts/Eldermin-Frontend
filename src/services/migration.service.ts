import api from '../lib/api';

export type ImportType = 'opening_dues' | 'fee_history' | 'staff' | 'guardians' | 'marks';
export type RowStatus = 'ok' | 'warning' | 'skip' | 'error';

export interface RowResult { index: number; status: RowStatus; messages: string[]; label?: string }
export interface PreviewResponse { rows: RowResult[]; summary: { total: number; ok: number; warning: number; skip: number; error: number } }
export interface CommitResponse { batchId: string; created: number; skipped: number; failed: number; notes: string[]; rows: RowResult[] }
export interface ImportBatch {
  _id: string; type: ImportType; fileName?: string; status: 'committed' | 'undone';
  created: number; skipped: number; failed: number; totalAmount: number; notes: string[];
  createdBy?: string; createdAt: string; undoneAt?: string; undoneBy?: string;
}

/** Rows per request - the server accepts up to 500; smaller chunks keep each request well inside timeouts. */
export const CHUNK_SIZE = 200;

const migrationService = {
  preview: (type: ImportType, rows: any[], options?: any) =>
    api.post<PreviewResponse>(`/migration/${type}/preview`, { rows, options }, { timeout: 60000 }).then((r) => r.data),
  commit: (type: ImportType, rows: any[], options: any, batchId?: string, fileName?: string) =>
    api.post<CommitResponse>(`/migration/${type}/commit`, { rows, options, batchId, fileName }, { timeout: 180000 }).then((r) => r.data),
  batches: () => api.get<ImportBatch[]>('/migration/batches').then((r) => r.data),
  undo: (id: string) => api.post<{ removed: number; notes: string[] }>(`/migration/batches/${id}/undo`, {}, { timeout: 120000 }).then((r) => r.data),
};

export default migrationService;
