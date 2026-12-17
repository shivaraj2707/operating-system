import type {
  AnalyticsData,
  AttendanceSession,
  AttendanceStatus,
  Batch,
  CollegeData,
  DashboardSummary,
  SessionRecordItem,
  Student,
  StudentReport,
  Subject
} from './types';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options?.headers || {}) },
    ...options
  });
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (body?.error) message = body.error;
    } catch {
      // ignore non-json error bodies
    }
    throw new Error(message);
  }
  return res.json();
}

export const api = {
  getAuthStatus: () => request<{ authenticated: boolean; user: { id: number; username: string; role: string; displayName: string; subjectId: number | null } | null }>('/api/auth/me'),
  getRegisterInfo: () => request<{ needsAdminSetup: boolean; subjects: Array<{ id: number; code: string; name: string; short_name: string }> }>('/api/auth/register-info'),
  register: (payload: { displayName: string; username: string; password: string; role: 'admin' | 'faculty'; subjectId?: number }) =>
    request<{ authenticated: boolean; user: { id: number; username: string; role: string; displayName: string; subjectId: number | null } }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  login: (username: string, password: string) =>
    request<{ authenticated: boolean; user: { id: number; username: string; role: string; displayName: string; subjectId: number | null } }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password })
    }),
  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),
  getCollege: () => request<CollegeData>('/api/college'),
  getMeta: () => request<{ batches: Batch[] }>('/api/meta'),
  getDashboardSummary: (batchId: number, semesterId: number) =>
    request<DashboardSummary>(`/api/dashboard/summary?batchId=${batchId}&semesterId=${semesterId}`),

  getSubjects: (semesterId: number) =>
    request<{ subjects: Subject[] }>(`/api/subjects?semesterId=${semesterId}`),
  createSubject: (payload: {
    semesterId: number;
    code: string;
    name: string;
    shortName: string;
    faculty: string;
    credits: number;
    accentColor: string;
    targetClasses: number;
  }) => request<{ subject: Subject }>('/api/subjects', { method: 'POST', body: JSON.stringify(payload) }),
  updateSubject: (id: number, payload: Partial<{
    code: string;
    name: string;
    shortName: string;
    faculty: string;
    credits: number;
    accentColor: string;
    targetClasses: number;
  }>) => request<{ subject: Subject }>(`/api/subjects/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteSubject: (id: number) => request<{ deleted: boolean }>(`/api/subjects/${id}`, { method: 'DELETE' }),

  getStudents: (params: { batchId: number; semesterId?: number; section?: 'ALL' | 'A' | 'B'; search?: string }) => {
    const q = new URLSearchParams({ batchId: String(params.batchId) });
    if (params.semesterId) q.set('semesterId', String(params.semesterId));
    if (params.section) q.set('section', params.section);
    if (params.search) q.set('search', params.search);
    return request<{ students: Student[] }>(`/api/students?${q.toString()}`);
  },
  createStudent: (payload: { batchId: number; regNo: string; name: string; section: 'A' | 'B'; email?: string; phone?: string }) =>
    request<{ student: Student }>('/api/students', { method: 'POST', body: JSON.stringify(payload) }),
  updateStudent: (id: number, payload: { regNo?: string; name?: string; section?: 'A' | 'B'; email?: string; phone?: string }) =>
    request<{ student: Student }>(`/api/students/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteStudent: (id: number) => request<{ deleted: boolean }>(`/api/students/${id}`, { method: 'DELETE' }),
  bulkImportStudents: (payload: {
    batchId: number;
    students: Array<{ regNo: string; name: string; section: string; email?: string; phone?: string }>;
    replaceExisting?: boolean;
  }) =>
    request<{ added: number; updated: number; errors: string[] }>('/api/students/bulk', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  getStudentReport: (studentId: number, semesterId?: number) =>
    request<StudentReport>(`/api/students/${studentId}/report${semesterId ? `?semesterId=${semesterId}` : ''}`),

  getSessions: (params: {
    batchId: number;
    semesterId: number;
    subjectId?: number;
    section?: 'ALL' | 'A' | 'B';
    date?: string;
  }) => {
    const q = new URLSearchParams({
      batchId: String(params.batchId),
      semesterId: String(params.semesterId)
    });
    if (params.subjectId) q.set('subjectId', String(params.subjectId));
    if (params.section && params.section !== 'ALL') q.set('section', params.section);
    if (params.date) q.set('date', params.date);
    return request<{ sessions: AttendanceSession[] }>(`/api/sessions?${q.toString()}`);
  },
  lookupSession: (params: { subjectId: number; section: 'A' | 'B' | 'ALL'; date: string; slot: string }) => {
    const q = new URLSearchParams({
      subjectId: String(params.subjectId),
      section: params.section,
      date: params.date,
      slot: params.slot
    });
    return request<{ session: AttendanceSession | null; records: SessionRecordItem[] }>(`/api/sessions/lookup?${q.toString()}`);
  },
  getPreviousSession: (params: { subjectId: number; section: 'A' | 'B' | 'ALL'; beforeDate?: string }) => {
    const q = new URLSearchParams({
      subjectId: String(params.subjectId),
      section: params.section
    });
    if (params.beforeDate) q.set('beforeDate', params.beforeDate);
    return request<{ session: AttendanceSession | null; records: SessionRecordItem[] }>(`/api/sessions/previous?${q.toString()}`);
  },
  saveSession: (payload: {
    batchId: number;
    semesterId: number;
    subjectId: number;
    section: 'A' | 'B' | 'ALL';
    date: string;
    slot: string;
    topic: string;
    notes?: string;
    records: Array<{ studentId: number; status: AttendanceStatus; remark?: string }>;
  }) => request<{ mode: 'created' | 'updated'; session: AttendanceSession }>('/api/sessions', {
    method: 'POST',
    body: JSON.stringify(payload)
  }),
  deleteSession: (id: number) => request<{ deleted: boolean }>(`/api/sessions/${id}`, { method: 'DELETE' }),

  getAnalytics: (batchId: number, semesterId: number, section: 'ALL' | 'A' | 'B') =>
    request<AnalyticsData>(`/api/analytics?batchId=${batchId}&semesterId=${semesterId}&section=${section}`),

  getExportUrl: (batchId: number, semesterId: number, section: 'ALL' | 'A' | 'B') =>
    `/api/analytics/export?batchId=${batchId}&semesterId=${semesterId}&section=${section}`,

  resetDemo: () => request<{ seeded: boolean }>('/api/reset-demo', { method: 'POST' })
};
