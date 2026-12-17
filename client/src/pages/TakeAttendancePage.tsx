import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Calendar,
  CheckCheck,
  Clock,
  Copy,
  Edit3,
  Keyboard,
  LayoutGrid,
  List,
  RefreshCw,
  Save,
  Search,
  Sparkles,
  UserCheck,
  UserX,
  XCircle
} from 'lucide-react';
import { api } from '../api';
import type { AttendanceStatus, Batch, Semester, Student, Subject } from '../types';
import {
  TIME_SLOTS,
  avatarTone,
  formatPct,
  getInitials,
  standingColors,
  statusMeta,
  todayIso
} from '../utils';

interface TakeAttendancePageProps {
  batch: Batch;
  semester: Semester;
  initialSubjectId: number | null;
  initialSection: 'A' | 'B';
  initialDate?: string | null;
  initialSlot?: string | null;
  onSaved: () => void;
  onOpenStudent: (studentId: number) => void;
  notify: (type: 'success' | 'error' | 'info', title: string, message?: string) => void;
}

const STATUS_ORDER: AttendanceStatus[] = ['P', 'A', 'L', 'E'];

export function TakeAttendancePage({
  batch,
  semester,
  initialSubjectId,
  initialSection,
  initialDate,
  initialSlot,
  onSaved,
  onOpenStudent,
  notify
}: TakeAttendancePageProps) {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [subjectId, setSubjectId] = useState<number | null>(initialSubjectId);
  const [section, setSection] = useState<'A' | 'B' | 'ALL'>(initialSection);
  const [date, setDate] = useState<string>(initialDate || todayIso());
  const [slot, setSlot] = useState<string>(initialSlot || TIME_SLOTS[0]);
  const [topic, setTopic] = useState<string>('');
  const [notes, setNotes] = useState<string>('');

  const [marks, setMarks] = useState<Record<number, AttendanceStatus>>({});
  const [remarks, setRemarks] = useState<Record<number, string>>({});
  const [existingSessionId, setExistingSessionId] = useState<number | null>(null);

  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | AttendanceStatus>('ALL');
  const [focusedIdx, setFocusedIdx] = useState(0);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const activeSubject = useMemo(
    () => subjects.find((s) => s.id === subjectId) || null,
    [subjects, subjectId]
  );

  // Sync external navigation presets (from dashboard or history edit button)
  useEffect(() => {
    if (initialSubjectId) setSubjectId(initialSubjectId);
    if (initialSection) setSection(initialSection);
    if (initialDate) setDate(initialDate);
    if (initialSlot) setSlot(initialSlot);
  }, [initialSubjectId, initialSection, initialDate, initialSlot]);

  // Load subjects for active semester
  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getSubjects(semester.id)
      .then((res) => {
        if (!active) return;
        setSubjects(res.subjects);
        setSubjectId((prev) =>
          prev && res.subjects.some((s) => s.id === prev) ? prev : res.subjects[0]?.id ?? null
        );
      })
      .catch((err) => notify('error', 'Failed to load subjects', err.message))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [semester.id, notify]);

  // Software Engineering uses the combined roster; all other subjects allow A or B selection.
  useEffect(() => {
    let active = true;
    const combined = activeSubject?.code === 'MCA103' || /software engineering/i.test(activeSubject?.name || '');
    const studentSection = combined ? 'ALL' : (section === 'B' ? 'B' : 'A');
    if (combined && section !== 'ALL') setSection('ALL');
    if (!combined && section === 'ALL') setSection('A');
    api
      .getStudents({ batchId: batch.id, semesterId: semester.id, section: studentSection })
      .then((res) => {
        if (active) setStudents(res.students);
      })
      .catch((err) => notify('error', 'Failed to load students', err.message));
    return () => {
      active = false;
    };
  }, [batch.id, semester.id, section, activeSubject?.id, activeSubject?.code, activeSubject?.name, notify]);

  // Lookup if session already exists for subject + section + date + slot
  useEffect(() => {
    if (!subjectId || students.length === 0) return;
    let active = true;
    api
      .lookupSession({ subjectId, section, date, slot })
      .then((res) => {
        if (!active) return;
        const nextMarks: Record<number, AttendanceStatus> = {};
        const nextRemarks: Record<number, string> = {};
        if (res.session) {
          setExistingSessionId(res.session.id);
          setTopic(res.session.topic || '');
          setNotes(res.session.notes || '');
          const map = new Map(res.records.map((r) => [r.student_id, r]));
          for (const st of students) {
            const rec = map.get(st.id);
            nextMarks[st.id] = rec?.status || 'P';
            if (rec?.remark) nextRemarks[st.id] = rec.remark;
          }
        } else {
          setExistingSessionId(null);
          setTopic('');
          setNotes('');
          for (const st of students) {
            nextMarks[st.id] = 'P';
          }
        }
        setMarks(nextMarks);
        setRemarks(nextRemarks);
      })
      .catch(() => {
        // fallback cleanly
      });
    return () => {
      active = false;
    };
  }, [subjectId, section, date, slot, students]);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((st) => {
      const status = marks[st.id] || 'P';
      if (statusFilter !== 'ALL' && status !== statusFilter) return false;
      if (!q) return true;
      const displayName = st.name || st.reg_no;
      return st.reg_no.toLowerCase().includes(q) || displayName.toLowerCase().includes(q);
    });
  }, [students, search, statusFilter, marks]);

  const setStudentStatus = useCallback((studentId: number, status: AttendanceStatus) => {
    setMarks((prev) => ({ ...prev, [studentId]: status }));
  }, []);

  // Rapid keyboard roll-call support in List Mode
  useEffect(() => {
    if (viewMode !== 'list' || filteredStudents.length === 0) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const key = e.key.toLowerCase();
      const target = filteredStudents[Math.min(focusedIdx, filteredStudents.length - 1)];
      if (!target) return;

      if (key === 'arrowdown' || key === 'j') {
        e.preventDefault();
        setFocusedIdx((i) => Math.min(filteredStudents.length - 1, i + 1));
      } else if (key === 'arrowup' || key === 'k') {
        e.preventDefault();
        setFocusedIdx((i) => Math.max(0, i - 1));
      } else if (key === 'p') {
        setStudentStatus(target.id, 'P');
        setFocusedIdx((i) => Math.min(filteredStudents.length - 1, i + 1));
      } else if (key === 'a') {
        setStudentStatus(target.id, 'A');
        setFocusedIdx((i) => Math.min(filteredStudents.length - 1, i + 1));
      } else if (key === 'l') {
        setStudentStatus(target.id, 'L');
        setFocusedIdx((i) => Math.min(filteredStudents.length - 1, i + 1));
      } else if (key === 'e') {
        setStudentStatus(target.id, 'E');
        setFocusedIdx((i) => Math.min(filteredStudents.length - 1, i + 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [viewMode, filteredStudents, focusedIdx, setStudentStatus]);

  // Live session counters
  const liveCounts = useMemo(() => {
    let P = 0, A = 0, L = 0, E = 0;
    for (const st of students) {
      const s = marks[st.id] || 'P';
      if (s === 'P') P += 1;
      else if (s === 'A') A += 1;
      else if (s === 'L') L += 1;
      else E += 1;
    }
    const eff = P + A + L;
    const pct = eff > 0 ? ((P + L) / eff) * 100 : null;
    return { P, A, L, E, pct };
  }, [students, marks]);

  const markAll = (status: AttendanceStatus) => {
    const next: Record<number, AttendanceStatus> = {};
    for (const st of students) next[st.id] = status;
    setMarks(next);
  };

  const invertMarks = () => {
    const next: Record<number, AttendanceStatus> = {};
    for (const st of students) {
      const cur = marks[st.id] || 'P';
      next[st.id] = cur === 'A' ? 'P' : 'A';
    }
    setMarks(next);
  };

  const copyPreviousSession = async () => {
    if (!subjectId) return;
    try {
      const res = await api.getPreviousSession({ subjectId, section, beforeDate: date });
      if (!res.session) {
        notify('info', 'No previous session found', 'Take this session first to establish history.');
        return;
      }
      const next: Record<number, AttendanceStatus> = { ...marks };
      for (const r of res.records) {
        next[r.student_id] = r.status;
      }
      setMarks(next);
      notify(
        'info',
        'Copied previous session',
        `Loaded marks from ${res.session.session_date} (${res.session.slot})`
      );
    } catch (err: any) {
      notify('error', 'Could not copy previous session', err.message);
    }
  };

  const handleSave = async () => {
    if (!subjectId || students.length === 0) return;
    setSaving(true);
    try {
      const payload = {
        batchId: batch.id,
        semesterId: semester.id,
        subjectId,
        section,
        date,
        slot,
        topic,
        notes,
        records: students.map((st) => ({
          studentId: st.id,
          status: marks[st.id] || 'P',
          remark: remarks[st.id] || ''
        }))
      };
      const res = await api.saveSession(payload);
      setExistingSessionId(res.session.id);
      notify(
        'success',
        res.mode === 'updated' ? 'Attendance Session Updated' : 'Attendance Session Saved',
        `${activeSubject?.short_name} · Sec ${section} · ${date} (${liveCounts.pct?.toFixed(1) ?? 0}%)`
      );
      onSaved();
      // Refresh subject & student cumulative percentages
      const [subRes, stuRes] = await Promise.all([
        api.getSubjects(semester.id),
        api.getStudents({ batchId: batch.id, semesterId: semester.id, section: section === 'ALL' ? 'ALL' : 'A' })
      ]);
      setSubjects(subRes.subjects);
      setStudents(stuRes.students);
    } catch (err: any) {
      notify('error', 'Save failed', err.message);
    } finally {
      setSaving(false);
    }
  };

  const combinedSubject = activeSubject?.code === 'MCA103' || /software engineering/i.test(activeSubject?.name || '');

  if (loading) {
    return (
      <div className="py-24 flex flex-col items-center gap-3 text-[var(--text-muted)]">
        <div className="w-8 h-8 rounded-full border-2 border-plum-600/30 border-t-plum-600 animate-spin" />
        <p className="text-sm">Preparing Roll-Call Studio…</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-28">
      {/* 1. Subject Selector Deck */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-ruas-vermilion">
              Step 1 · Choose Subject
            </p>
            <h2 className="font-display font-bold text-xl">
              {batch.short_name} · {semester.title} Subjects
            </h2>
          </div>
          {existingSessionId && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/25">
              <Edit3 className="w-3.5 h-3.5" />
              Editing Existing Saved Session
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {subjects.map((sub) => {
            const active = sub.id === subjectId;
            const secStats = section === 'A' ? sub.sectionA : sub.sectionB;
            return (
              <button
                key={sub.id}
                type="button"
                onClick={() => setSubjectId(sub.id)}
                className={`relative rounded-2xl p-4 text-left transition-all cursor-pointer border overflow-hidden ${
                  active
                    ? 'glass-elevated border-transparent ring-2 ring-ruas-vermilion shadow-xl'
                    : 'glass-card hover:-translate-y-0.5 hover:border-plum-600/30'
                }`}
              >
                <div
                  className="absolute left-0 top-0 bottom-0 w-1.5"
                  style={{ backgroundColor: sub.accent_color }}
                />
                <div className="pl-2 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="font-mono-num text-[10px] font-bold text-[var(--text-muted)]">
                      {sub.code} · {sub.short_name}{active ? ' · SELECTED' : ''}
                    </span>
                    <p className="font-display font-bold text-sm leading-snug mt-0.5 line-clamp-2">
                      {sub.name}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)] mt-1 truncate">{sub.faculty}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="font-mono-num font-bold text-sm">
                      {formatPct(secStats?.percentage)}
                    </span>
                    <p className="text-[10px] text-[var(--text-muted)]">
                      Sec {section}: {section === 'A' ? sub.sessionsA ?? 0 : sub.sessionsB ?? 0} cls
                    </p>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. Active Session Banner */}
      {activeSubject && (
        <section className="ruas-plum-gradient rounded-3xl p-5 text-white flex flex-wrap items-center justify-between gap-4 shadow-xl">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-white/70">
              Taking attendance for
            </p>
            <h3 className="font-display font-bold text-lg leading-tight mt-1">
              {activeSubject.code} · {activeSubject.name}
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
            <span className="px-3 py-2 rounded-xl bg-white/12 border border-white/15">
              {section === 'ALL' ? 'A + B Combined' : `Section ${section}`}
            </span>
            <span className="px-3 py-2 rounded-xl bg-white/12 border border-white/15 font-mono-num">
              {date}
            </span>
            <span className="px-3 py-2 rounded-xl bg-white/12 border border-white/15 font-mono-num">
              {slot}
            </span>
          </div>
        </section>
      )}

      {/* 3. Session Metadata Bar */}
      <section className="glass-card rounded-3xl p-5 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-4 items-end">
        {/* Section Switch */}
        <div className="xl:col-span-3 space-y-1.5">
          <label className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] block">
            Section
          </label>
          <div className={`grid ${combinedSubject ? 'grid-cols-1' : 'grid-cols-1'} gap-1.5 p-1 rounded-2xl bg-[var(--surface-subtle)]`}>
            {combinedSubject ? (
              <button
                type="button"
                className="py-2 px-3 rounded-xl text-xs font-bold ruas-gradient text-white shadow-md font-display cursor-default"
              >
                Combined A + B ({batch.studentCounts.total})
              </button>
            ) : (['A', 'B'] as const).map((sec) => {
              const count = sec === 'A' ? batch.studentCounts.A : batch.studentCounts.B;
              const selected = section === sec;
              return (
                <button
                  key={sec}
                  type="button"
                  onClick={() => setSection(sec)}
                  className={`py-2 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer font-display ${
                    selected
                      ? 'ruas-gradient text-white shadow-md'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  Sec {sec} ({count})
                </button>
              );
            })}
          </div>
        </div>

        {/* Date */}
        <div className="xl:col-span-2 space-y-1.5">
          <label className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1">
            <Calendar className="w-3.5 h-3.5" /> Date
          </label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full px-3 py-2.5 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] text-sm font-mono-num focus:outline-none focus:ring-2 focus:ring-ruas-vermilion/40"
          />
        </div>

        {/* Slot */}
        <div className="xl:col-span-3 space-y-1.5">
          <label className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" /> Class Slot
          </label>
          <select
            value={slot}
            onChange={(e) => setSlot(e.target.value)}
            className="w-full px-3 py-2.5 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] text-sm font-mono-num focus:outline-none focus:ring-2 focus:ring-ruas-vermilion/40"
          >
            {TIME_SLOTS.map((s) => (
              <option key={s} value={s} className="bg-[var(--surface-solid)] text-[var(--text-primary)]">
                {s}
              </option>
            ))}
          </select>
        </div>

        {/* Topic */}
        <div className="xl:col-span-4 space-y-1.5">
          <label className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5" /> Topic Covered (Optional)
          </label>
          <input
            type="text"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="e.g., Dijkstra Shortest Path Algorithm"
            className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] text-sm focus:outline-none focus:ring-2 focus:ring-ruas-vermilion/40"
          />
        </div>
      </section>

      {/* 4. Toolbar: Search, Bulk Actions, Filter & Mode Switch */}
      <section className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
          <div className="relative flex-1 max-w-xs">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search register no. or name…"
              className="w-full pl-9 pr-3 py-2 rounded-xl glass-card text-sm focus:outline-none focus:ring-2 focus:ring-plum-600/35"
            />
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl glass-card">
            {(['ALL', ...STATUS_ORDER] as const).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setStatusFilter(code)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  statusFilter === code
                    ? 'bg-plum-900 text-white dark:bg-orange-500'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {code === 'ALL' ? 'All' : code}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => markAll('P')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 border border-emerald-500/25 cursor-pointer"
          >
            <CheckCheck className="w-3.5 h-3.5" /> All Present
          </button>
          <button
            type="button"
            onClick={() => markAll('A')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-rose-500/12 text-rose-700 dark:text-rose-300 hover:bg-rose-500/20 border border-rose-500/25 cursor-pointer"
          >
            <XCircle className="w-3.5 h-3.5" /> All Absent
          </button>
          <button
            type="button"
            onClick={invertMarks}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold glass-card hover:bg-[var(--surface-subtle)] cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Invert
          </button>
          <button
            type="button"
            onClick={copyPreviousSession}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold glass-card hover:bg-[var(--surface-subtle)] cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" /> Copy Last
          </button>

          <div className="flex items-center p-1 rounded-xl glass-card">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`p-1.5 rounded-lg cursor-pointer ${
                viewMode === 'grid' ? 'bg-plum-900 text-white dark:bg-orange-500' : 'text-[var(--text-muted)]'
              }`}
              title="Card Grid Mode"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`p-1.5 rounded-lg cursor-pointer ${
                viewMode === 'list' ? 'bg-plum-900 text-white dark:bg-orange-500' : 'text-[var(--text-muted)]'
              }`}
              title="Rapid Keyboard List Mode"
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {viewMode === 'list' && (
        <div className="px-4 py-2.5 rounded-2xl bg-plum-100/80 dark:bg-plum-800/40 border border-plum-600/20 flex flex-wrap items-center gap-3 text-xs text-plum-900 dark:text-purple-100">
          <Keyboard className="w-4 h-4 text-ruas-vermilion shrink-0" />
          <span className="font-semibold">Rapid Roll-Call Mode:</span>
          <span>Use</span>
          <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-black/30 font-mono-num font-bold shadow-xs">↑ ↓</kbd>
          <span>to navigate, and press</span>
          <kbd className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-mono-num font-bold">P</kbd>
          <kbd className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-700 dark:text-rose-300 font-mono-num font-bold">A</kbd>
          <kbd className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-700 dark:text-amber-300 font-mono-num font-bold">L</kbd>
          <kbd className="px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-700 dark:text-sky-300 font-mono-num font-bold">E</kbd>
          <span>to mark &amp; auto-advance!</span>
        </div>
      )}

      {/* 5. Roll-Call Cards OR Rapid List */}
      {viewMode === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
          {filteredStudents.map((st) => {
            const cur = marks[st.id] || 'P';
            const subStats = subjectId ? st.perSubject?.[subjectId] : undefined;
            const standing = standingColors(subStats?.standing || 'no-data');
            const cardTint =
              cur === 'A'
                ? 'border-rose-500/40 bg-rose-500/[0.04]'
                : cur === 'L'
                ? 'border-amber-500/40 bg-amber-500/[0.04]'
                : cur === 'E'
                ? 'border-sky-500/40 bg-sky-500/[0.04]'
                : 'border-emerald-500/25';

            return (
              <motion.div
                layout="position"
                key={st.id}
                className={`glass-card rounded-2xl p-4 flex flex-col gap-3 border transition-all ${cardTint}`}
              >
                <div className="flex items-start justify-between gap-2.5">
                  <button
                    type="button"
                    onClick={() => onOpenStudent(st.id)}
                    className="flex items-center gap-3 min-w-0 text-left group cursor-pointer"
                  >
                    <div
                      className={`w-10 h-10 rounded-xl bg-gradient-to-br ${avatarTone(st.reg_no)} text-white font-display font-bold text-xs flex items-center justify-center shrink-0 shadow-md`}
                    >
                      {getInitials(st.name || st.reg_no)}
                    </div>
                    <div className="min-w-0">
                      <p className="font-mono-num text-[11px] font-bold text-[var(--text-muted)]">
                        {st.reg_no}
                      </p>
                      <p className="text-sm font-bold truncate group-hover:text-ruas-vermilion transition-colors">
                        {st.name || st.reg_no}
                      </p>
                    </div>
                  </button>
                  <span
                    className={`font-mono-num text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${standing.bg} ${standing.text}`}
                    title="Current subject percentage"
                  >
                    {formatPct(subStats?.percentage)}
                  </span>
                </div>

                {/* One-Tap P/A/L/E Pills */}
                <div className="grid grid-cols-4 gap-1.5">
                  {STATUS_ORDER.map((code) => {
                    const meta = statusMeta(code);
                    const active = cur === code;
                    return (
                      <button
                        key={code}
                        type="button"
                        onClick={() => setStudentStatus(st.id, code)}
                        className={`py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer active:scale-95 ${
                          active ? meta.pillActive : `bg-transparent ${meta.pillIdle}`
                        }`}
                        title={meta.label}
                      >
                        {code}
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            );
          })}
        </div>
      ) : (
        <div className="glass-card rounded-3xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--surface-subtle)]/70 text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                  <th className="py-3 px-4 text-left">#</th>
                  <th className="py-3 px-4 text-left">Register No.</th>
                  <th className="py-3 px-4 text-left">Student Name</th>
                  <th className="py-3 px-4 text-right">Subject %</th>
                  <th className="py-3 px-4 text-right">Overall %</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-left">Remark</th>
                </tr>
              </thead>
              <tbody>
                {filteredStudents.map((st, idx) => {
                  const cur = marks[st.id] || 'P';
                  const subStats = subjectId ? st.perSubject?.[subjectId] : undefined;
                  const subStand = standingColors(subStats?.standing || 'no-data');
                  const ovStand = standingColors(st.overall?.standing || 'no-data');
                  const isFocused = idx === focusedIdx;
                  return (
                    <tr
                      key={st.id}
                      onClick={() => setFocusedIdx(idx)}
                      className={`border-b border-[var(--border-subtle)] last:border-b-0 transition-colors cursor-pointer ${
                        isFocused
                          ? 'bg-orange-500/10 ring-1 ring-inset ring-ruas-vermilion/40'
                          : 'hover:bg-[var(--surface-subtle)]/40'
                      }`}
                    >
                      <td className="py-2.5 px-4 font-mono-num text-xs text-[var(--text-muted)]">{idx + 1}</td>
                      <td className="py-2.5 px-4 font-mono-num font-bold text-xs">{st.reg_no}</td>
                      <td className="py-2.5 px-4">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenStudent(st.id);
                          }}
                          className="font-semibold hover:text-ruas-vermilion transition-colors cursor-pointer"
                        >
                          {st.name || st.reg_no}
                        </button>
                      </td>
                      <td className={`py-2.5 px-4 text-right font-mono-num text-xs font-bold ${subStand.text}`}>
                        {formatPct(subStats?.percentage)}
                      </td>
                      <td className={`py-2.5 px-4 text-right font-mono-num text-xs font-bold ${ovStand.text}`}>
                        {formatPct(st.overall?.percentage)}
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="flex items-center justify-center gap-1">
                          {STATUS_ORDER.map((code) => {
                            const meta = statusMeta(code);
                            const active = cur === code;
                            return (
                              <button
                                key={code}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setStudentStatus(st.id, code);
                                  setFocusedIdx(idx);
                                }}
                                className={`w-8 h-8 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                                  active ? meta.pillActive : meta.pillIdle
                                }`}
                              >
                                {code}
                              </button>
                            );
                          })}
                        </div>
                      </td>
                      <td className="py-2.5 px-4">
                        <input
                          type="text"
                          value={remarks[st.id] || ''}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) =>
                            setRemarks((prev) => ({ ...prev, [st.id]: e.target.value }))
                          }
                          placeholder="Optional note…"
                          className="w-full min-w-[140px] px-2.5 py-1 rounded-lg bg-[var(--surface-subtle)] border border-transparent focus:border-plum-600/30 text-xs focus:outline-none"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 5. Sticky Floating Glass Save Dock */}
      <div className="fixed bottom-4 left-4 right-4 lg:left-[292px] z-30 pointer-events-none">
        <div className="max-w-[1200px] mx-auto glass-elevated pointer-events-auto rounded-3xl px-4 sm:px-6 py-3.5 border border-plum-600/25 shadow-2xl flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3 sm:gap-5">
            <div className="flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-emerald-500" />
              <span className="font-mono-num font-bold text-sm text-emerald-600 dark:text-emerald-400">
                {liveCounts.P} P
              </span>
            </div>
            <div className="flex items-center gap-2">
              <UserX className="w-4 h-4 text-rose-500" />
              <span className="font-mono-num font-bold text-sm text-rose-600 dark:text-rose-400">
                {liveCounts.A} A
              </span>
            </div>
            <div className="text-xs font-mono-num font-bold text-amber-600 dark:text-amber-400">
              {liveCounts.L} L
            </div>
            <div className="text-xs font-mono-num font-bold text-sky-600 dark:text-sky-400">
              {liveCounts.E} E
            </div>
            <div className="hidden sm:block h-5 w-px bg-[var(--border-subtle)]" />
            <div className="text-xs font-semibold">
              Live Session:{' '}
              <span className="font-mono-num font-bold text-base text-plum-900 dark:text-orange-300">
                {liveCounts.pct === null ? '—' : `${liveCounts.pct.toFixed(1)}%`}
              </span>
            </div>
          </div>

          <button
            type="button"
            disabled={saving || !subjectId || students.length === 0}
            onClick={handleSave}
            className="ruas-gradient inline-flex items-center gap-2 px-6 py-2.5 rounded-2xl text-sm font-bold text-white shadow-lg shadow-orange-600/30 hover:scale-[1.02] active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed transition-all cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving…' : existingSessionId ? 'Update Session' : 'Save Attendance'}
          </button>
        </div>
      </div>
    </div>
  );
}
