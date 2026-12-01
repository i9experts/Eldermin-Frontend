import api from '../lib/api';

export interface LoginRow {
  studentId: string; name: string; grNo: string; grade: string; section: string; rollNumber: string;
  login: { loginId: string; active: boolean; lastLoginAt: string | null } | null;
}
/** Printed and handed to the student. The password is only shown once. */
export interface LoginSlip { studentId: string; name: string; grade: string; section: string; rollNumber: string; schoolCode: string; loginId: string; password: string }

const studentLogins = {
  list: (grade: string, section?: string) =>
    api.get<{ schoolCode: string; students: LoginRow[] }>('/student-logins', { params: { grade, section: section || undefined } }).then((r) => r.data),
  create: (studentIds: string[]) =>
    api.post<{ created: number; slips: LoginSlip[]; skipped: { studentId: string; name: string; reason: string }[] }>('/student-logins', { studentIds }, { timeout: 120000 }).then((r) => r.data),
  reset: (studentId: string) => api.post<LoginSlip>(`/student-logins/${studentId}/reset-password`, {}).then((r) => r.data),
  setActive: (studentId: string, active: boolean) => api.post(`/student-logins/${studentId}/active`, { active }).then((r) => r.data),
};

export default studentLogins;
