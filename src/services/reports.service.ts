import api from '../lib/api';

export type FieldType = 'string' | 'enum' | 'number' | 'money' | 'date' | 'boolean';
export interface CatalogueField {
  key: string; label: string; type: FieldType; options?: { value: string; label: string }[];
  distinct: boolean; default: boolean; groupable: boolean; textOnly: boolean; lookup: boolean;
}
export interface CatalogueDataset { key: string; label: string; description: string; defaultSort: { field: string; dir: 'asc' | 'desc' }; fields: CatalogueField[] }

export interface ReportFilter { field: string; op: string; value?: any; value2?: any }
export interface ReportConfig {
  dataset: string;
  columns: string[];
  filters: ReportFilter[];
  sort?: { field: string; dir: 'asc' | 'desc' };
  groupBy?: { field: string; dateUnit?: 'day' | 'month' | 'year' }[];
  aggregates?: { fn: 'count' | 'sum' | 'avg' | 'min' | 'max'; field?: string }[];
}
export interface ReportResult {
  dataset: string; columns: { key: string; label: string; type: string }[]; rows: Record<string, any>[];
  total: number; truncated: boolean; totals?: Record<string, number>; grouped: boolean; generatedAt: string;
}
export interface Schedule {
  enabled: boolean; frequency?: 'daily' | 'weekly' | 'monthly'; dayOfWeek?: number; dayOfMonth?: number; hour?: number;
  recipients?: string[]; nextRunAt?: string; lastRunAt?: string; lastStatus?: string;
}
export interface SavedReport {
  _id: string; name: string; description?: string; dataset: string; config: ReportConfig; shared: boolean;
  ownerId: string; ownerName?: string; schedule: Schedule; canEdit: boolean; updatedAt: string;
}

const reportsService = {
  catalogue: () => api.get<CatalogueDataset[]>('/reports/catalogue').then((r) => r.data),
  values: (dataset: string, field: string) => api.get<{ value: string; label: string }[]>(`/reports/values/${dataset}/${field}`).then((r) => r.data),
  run: (config: ReportConfig) => api.post<ReportResult>('/reports/run', { config }, { timeout: 60000 }).then((r) => r.data),
  exportXlsx: async (config: ReportConfig, name: string) => {
    const r = await api.post('/reports/export', { config, name }, { responseType: 'blob', timeout: 180000 });
    return { blob: r.data as Blob, truncated: r.headers['x-report-truncated'] === 'true', rows: Number(r.headers['x-report-rows'] || 0) };
  },
  saved: () => api.get<SavedReport[]>('/reports/saved').then((r) => r.data),
  create: (body: Partial<SavedReport>) => api.post<SavedReport>('/reports/saved', body).then((r) => r.data),
  update: (id: string, body: Partial<SavedReport>) => api.patch<SavedReport>(`/reports/saved/${id}`, body).then((r) => r.data),
  remove: (id: string) => api.delete(`/reports/saved/${id}`).then((r) => r.data),
};

export default reportsService;
