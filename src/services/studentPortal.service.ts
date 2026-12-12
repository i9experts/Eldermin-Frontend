import api from '../lib/api';

// Response shapes of /student-portal (the parent-portal logic, fixed to the
// signed-in student). Features a school has suspended for the family come
// back as { suspended: true } with HTTP 200.
export interface Suspended { suspended: true; feature: string; reason: string | null }
export const isSuspended = (x: any): x is Suspended => !!x && x.suspended === true;

export interface Me {
  studentId: string; name: string; firstName: string; grNo: string; grade: string; section: string; rollNumber: string;
  academicYear: string; house: string; photo: string | null; campus: string | null; school: string; schoolCode: string;
}
export interface TimetablePeriod {
  day: number; periodNo: number; startTime?: string; endTime?: string; subject?: string; teacherName?: string; roomNo?: string;
  type: 'regular' | 'lab' | 'pe' | 'break' | 'assembly' | 'free';
}
export interface Timetable { periods: TimetablePeriod[]; workingDays: number[]; periodsPerDay: number; sectionName?: string; gradeLevel?: string }
export interface Submission { _id: string; status: 'pending' | 'submitted' | 'late' | 'graded' | 'missed'; textResponse?: string; submittedAt?: string; grade: number | null; maxGrade: number; feedback?: string }
export interface Homework {
  _id: string; title: string; description?: string; instructions?: string; subject: string; teacherName?: string; type: string;
  assignedDate: string | null; dueDate: string | null; totalMarks: number; mySubmission: Submission | null;
}
export interface AttendanceRecord { _id: string; date: string; status: string; remarks?: string }
export interface ReportCard {
  _id: string; assessmentTitle: string; assessmentType: string; academicYear?: string; term?: string;
  totalMaxMarks?: number; totalObtainedMarks?: number; overallPercentage?: number; overallGrade?: string; overallResult?: 'pass' | 'fail';
  classTeacherRemarks?: string; publishedAt?: string; classPosition?: number; totalStudents?: number;
  subjects?: { subject?: string; totalMarks?: number; obtainedMarks?: number; percentage?: number; grade?: string; result?: string }[];
}
export interface TermReportCard {
  _id: string; academicYear: string; term: string; overallPercentage?: number; overallGrade?: string; overallResult?: 'pass' | 'fail';
  strongestSubject?: string; weakestSubject?: string; classTeacherRemarks?: string; principalRemarks?: string; classPosition?: number; totalStudents?: number;
  subjects?: { subject?: string; obtainedMarks?: number; totalMarks?: number; percentage?: number; grade?: string; isAbsent?: boolean }[];
}
export interface QuizItem {
  assessmentId: string; assessmentTitle: string; type: string; subject: string; totalMarks: number; passingMarks: number;
  attemptsAllowed: number; attemptsUsed: number; latestAttempt: { id: string; status: 'in_progress' | 'submitted' | 'graded'; obtainedMarks: number | null } | null;
}
export interface QuizQuestion { _id: string; questionText: string; questionImage?: string; marks?: number; type: string; options?: { text: string }[] }
export interface QuizAttempt { _id: string; assessmentTitle: string; subject: string; totalMarks: number; passingMarks: number; obtainedMarks: number | null; status: 'in_progress' | 'submitted' | 'graded'; answers: { questionId: string; isCorrect: boolean | null; marksAwarded: number | null }[] }
export interface CourseLesson { lessonNo: number; title: string; description?: string; type: string; url?: string; fileUrl?: string; fileName?: string; status: string; locked: boolean; lockReason?: string }
export interface Course {
  syllabusId: string; subjectName: string; teacherName?: string; term?: string; totalLessons: number; completedLessons: number; completionPct: number;
  units: { unitNo: number; unitName: string; topics: { topicNo: number; topicName: string; lessons: CourseLesson[] }[] }[];
}
/** A published syllabus with what has been covered in class (GET /student-portal/syllabus). */
export interface SyllabusSubTopic { subTopicNo: number; subTopicName: string; isCovered: boolean; coveredDate: string | null }
export interface SyllabusTopic { topicNo: number; topicName: string; pageFrom: number | null; pageTo: number | null; isCovered: boolean; coveredDate: string | null; subTopics: SyllabusSubTopic[] }
export interface SyllabusCoverage {
  syllabusId: string; subjectName: string; teacherName: string | null; term: string | null; academicYearLabel: string | null;
  totalTopics: number; coveredTopics: number; coveragePct: number;
  trackStatus: 'not_started' | 'on_track' | 'behind' | 'completed'; lastCoveredAt: string | null;
  units: { unitNo: number; unitName: string; totalTopics: number; coveredTopics: number; topics: SyllabusTopic[] }[];
}
export interface Circular { _id: string; title: string; body: string; category?: string; priority?: string; attachmentUrls?: string[]; requiresAcknowledgment?: boolean; acknowledged?: boolean; effectiveDate?: string; createdAt: string }
export interface CalendarEvent { _id: string; title: string; description?: string; category: string; startDate: string; endDate?: string }
export interface DatesheetItem { _id: string; title: string; type: string; startDate: string; endDate?: string; subjects: { subject: string; date?: string; startTime?: string; duration?: number; totalMarks: number; venue?: string }[] }

const get = <T,>(path: string, params?: any) => api.get<T>(`/student-portal/${path}`, { params }).then((r) => r.data);

const studentPortal = {
  me: () => get<Me>('me'),
  timetable: () => get<Timetable | ''>('timetable').then((d) => (d || null) as Timetable | null),
  datesheet: () => get<DatesheetItem[]>('datesheet'),
  homework: () => get<Homework[]>('homework'),
  submitHomework: (assignmentId: string, textResponse: string) => api.post<Submission>(`/student-portal/homework/${assignmentId}/submit`, { textResponse }).then((r) => r.data),
  attendance: (from?: string) => get<AttendanceRecord[]>('attendance', from ? { from } : undefined),
  results: () => get<ReportCard[] | Suspended>('results'),
  termReports: () => get<TermReportCard[] | Suspended>('term-report-cards'),
  resultPdf: (id: string) => api.get(`/student-portal/results/${id}/pdf`, { responseType: 'blob', timeout: 60000 }).then((r) => r.data as Blob),
  quizzes: () => get<QuizItem[] | Suspended>('quizzes'),
  startQuiz: (assessmentId: string, subject: string) => api.post<{ attempt: QuizAttempt; questions: QuizQuestion[] } | Suspended>('/student-portal/quizzes/start', { assessmentId, subject }).then((r) => r.data),
  submitQuiz: (attemptId: string, answers: { questionId: string; selectedOptionIndex?: number; textAnswer?: string }[]) =>
    api.post<QuizAttempt | Suspended>(`/student-portal/quizzes/${attemptId}/submit`, { answers }).then((r) => r.data),
  syllabus: () => get<SyllabusCoverage[]>('syllabus'),
  courses: () => get<Course[]>('courses'),
  lessonProgress: (body: { syllabusId: string; unitNo: number; topicNo: number; lessonNo: number; status: string }) =>
    api.post('/student-portal/lessons/progress', body).then((r) => r.data),
  circulars: () => get<Circular[]>('circulars'),
  acknowledge: (id: string) => api.post(`/student-portal/circulars/${id}/acknowledge`, {}).then((r) => r.data),
  events: () => get<CalendarEvent[]>('events'),
  changePassword: (currentPassword: string, newPassword: string) => api.post('/auth/change-password', { currentPassword, newPassword }).then((r) => r.data),
};

export default studentPortal;
