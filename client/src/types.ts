export type AttendanceStatus = 'P' | 'A' | 'L' | 'E';

export type Standing = 'safe' | 'eligible' | 'shortage' | 'no-data';

export type SectionCode = 'A' | 'B';

export type PageKey =
  | 'dashboard'
  | 'attendance'
  | 'analytics'
  | 'students'
  | 'subjects'
  | 'history';

export interface AttendanceStats {
  P: number;
  A: number;
  L: number;
  E: number;
  attended: number;
  effectiveTotal: number;
  totalSessions: number;
  percentage: number | null;
  classesNeededFor75: number;
  safeToMiss: number;
  standing: Standing;
}

export interface Semester {
  id: number;
  batch_id: number;
  sem_number: number;
  title: string;
  status: 'active' | 'completed' | 'upcoming';
  term_label: string;
  subject_count: number;
  session_count: number;
}

export interface Batch {
  id: number;
  code: string;
  name: string;
  short_name: string;
  year_label: string;
  program: string;
  admission_year: number;
  current_semester: number;
  is_default: boolean;
  studentCounts: {
    A: number;
    B: number;
    total: number;
  };
  semesters: Semester[];
}

export interface Subject {
  id: number;
  semester_id: number;
  code: string;
  name: string;
  short_name: string;
  faculty: string;
  credits: number;
  accent_color: string;
  target_classes: number;
  sessionsA?: number;
  sessionsB?: number;
  sessionsTotal?: number;
  sectionA?: AttendanceStats;
  sectionB?: AttendanceStats;
  overall?: AttendanceStats;
}

export interface Student {
  id: number;
  batch_id: number;
  reg_no: string;
  name: string;
  section: SectionCode;
  email: string;
  phone: string;
  overall?: AttendanceStats;
  perSubject?: Record<number, AttendanceStats>;
}

export interface SessionRecordItem {
  student_id: number;
  status: AttendanceStatus;
  remark: string;
  reg_no?: string;
  name?: string;
  section?: SectionCode;
}

export interface AttendanceSession {
  id: number;
  batch_id: number;
  semester_id: number;
  subject_id: number;
  section: SectionCode;
  session_date: string;
  slot: string;
  topic: string;
  notes: string;
  subject_code?: string;
  subject_name?: string;
  subject_short_name?: string;
  subject_faculty?: string;
  accent_color?: string;
  stats: AttendanceStats;
}

export interface TrendPoint extends AttendanceStats {
  date: string;
  sessions: number;
}

export interface SectionComparison {
  A: AttendanceStats & { studentCount: number; shortageCount: number };
  B: AttendanceStats & { studentCount: number; shortageCount: number };
}

export interface AnalyticsData {
  batchId: number;
  semesterId: number;
  section: 'ALL' | 'A' | 'B';
  subjects: Subject[];
  students: Student[];
  distribution: { safe: number; eligible: number; shortage: number; noData: number };
  overall: AttendanceStats;
  totalSessionsConducted: number;
  sectionComparison: SectionComparison;
  trend: TrendPoint[];
}

export interface DashboardSummary {
  overall: AttendanceStats;
  distribution: { safe: number; eligible: number; shortage: number; noData: number };
  totalStudents: number;
  totalSessionsConducted: number;
  sectionComparison: SectionComparison;
  subjects: Subject[];
  trend: TrendPoint[];
  recentSessions: AttendanceSession[];
  atRiskStudents: Student[];
}

export interface StudentReport {
  student: Student & { batch_name: string; year_label: string; current_semester: number };
  semesterId: number;
  overall: AttendanceStats;
  subjects: Array<Subject & { stats: AttendanceStats }>;
  recentHistory: Array<{
    session_id: number;
    session_date: string;
    slot: string;
    topic: string;
    subject_code: string;
    subject_short_name: string;
    subject_name: string;
    accent_color: string;
    status: AttendanceStatus;
    remark: string;
  }>;
  semesterOverview: Array<{
    id: number;
    sem_number: number;
    title: string;
    status: string;
    stats: AttendanceStats;
  }>;
}

export interface CollegeData {
  universityName: string;
  shortName: string;
  campusName: string;
  tagline: string;
  program: {
    level: string;
    name: string;
    duration: string;
    sectionsNote: string;
    activeBatch: string;
  };
  vision: string;
  mission: string[];
  objectives: Array<{ title: string; description: string }>;
  campus: {
    intro: string;
    location: string;
    techCampusArea: string;
    peenyaHubArea: string;
    airportDistance: string;
    industriesCount: string;
    facultiesCount: string;
    aboutParagraphs: string[];
    highlights: string[];
  };
  logoStory: {
    title: string;
    summary: string;
    elements: Array<{ key: string; title: string; meaning: string; description: string }>;
  };
  contacts: Array<{ role: string; subtitle: string; phone: string; email: string }>;
  attendancePolicy: {
    distinctionThreshold: number;
    minimumEligibility: number;
    formulaLabel: string;
    statuses: Array<{ code: AttendanceStatus; label: string; countsAsAttended: boolean; countsInTotal: boolean }>;
  };
  assets: {
    peenyaCampus: string;
    techCampusLab: string;
    logo: string;
  };
}
