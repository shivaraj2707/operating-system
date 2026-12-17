import { useEffect, useState } from 'react';
import { Calendar, Clock, Edit3, Trash2 } from 'lucide-react';
import { api } from '../api';
import type { AttendanceSession, Batch, Semester, Subject } from '../types';
import { formatDateNice, formatPct, standingColors } from '../utils';

interface HistoryPageProps {
  batch: Batch;
  semester: Semester;
  onEditSession: (session: AttendanceSession) => void;
  onDataChanged: () => void;
  notify: (type: 'success' | 'error' | 'info', title: string, message?: string) => void;
}

export function HistoryPage({
  batch,
  semester,
  onEditSession,
  onDataChanged,
  notify
}: HistoryPageProps) {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [sessions, setSessions] = useState<AttendanceSession[]>([]);
  const [subjectFilter, setSubjectFilter] = useState<string>('ALL');
  const [sectionFilter, setSectionFilter] = useState<'ALL' | 'A' | 'B'>('ALL');
  const [dateFilter, setDateFilter] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.getSubjects(semester.id).then((res) => setSubjects(res.subjects)).catch(() => {});
  }, [semester.id]);

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.getSessions({
        batchId: batch.id,
        semesterId: semester.id,
        subjectId: subjectFilter !== 'ALL' ? Number(subjectFilter) : undefined,
        section: sectionFilter,
        date: dateFilter || undefined
      });
      setSessions(res.sessions);
    } catch (err: any) {
      notify('error', 'Failed to load session history', err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [batch.id, semester.id, subjectFilter, sectionFilter, dateFilter]);

  const handleDelete = async (sess: AttendanceSession) => {
    if (
      !window.confirm(
        `Delete session for ${sess.subject_name} (Sec ${sess.section}) on ${sess.session_date} (${sess.slot})?`
      )
    ) {
      return;
    }
    try {
      await api.deleteSession(sess.id);
      notify('success', 'Session Deleted', `${sess.subject_short_name} · ${sess.session_date}`);
      onDataChanged();
      load();
    } catch (err: any) {
      notify('error', 'Delete failed', err.message);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Filters */}
      <div className="glass-card rounded-3xl p-4 flex flex-wrap items-center gap-3">
        <select
          value={subjectFilter}
          onChange={(e) => setSubjectFilter(e.target.value)}
          className="px-3.5 py-2 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] text-xs font-semibold focus:outline-none"
        >
          <option value="ALL">All Subjects</option>
          {subjects.map((sub) => (
            <option key={sub.id} value={sub.id}>
              {sub.code} — {sub.name}
            </option>
          ))}
        </select>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--surface-subtle)]">
          {(['ALL', 'A', 'B'] as const).map((sec) => (
            <button
              key={sec}
              type="button"
              onClick={() => setSectionFilter(sec)}
              className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                sectionFilter === sec ? 'ruas-gradient text-white shadow-sm' : 'text-[var(--text-secondary)]'
              }`}
            >
              {sec === 'ALL' ? 'All Secs' : `Sec ${sec}`}
            </button>
          ))}
        </div>

        <input
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className="px-3.5 py-2 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] text-xs font-mono-num focus:outline-none"
        />

        {dateFilter && (
          <button
            type="button"
            onClick={() => setDateFilter('')}
            className="text-xs font-semibold text-ruas-vermilion hover:underline cursor-pointer"
          >
            Clear date
          </button>
        )}

        <span className="ml-auto text-xs font-mono-num text-[var(--text-muted)] font-semibold">
          {sessions.length} session{sessions.length === 1 ? '' : 's'}
        </span>
      </div>

      {/* Sessions List */}
      {loading ? (
        <div className="py-16 text-center text-[var(--text-muted)]">Loading session logs…</div>
      ) : sessions.length === 0 ? (
        <div className="glass-card rounded-3xl p-12 text-center text-[var(--text-muted)] text-sm">
          No attendance sessions found matching these filters.
        </div>
      ) : (
        <div className="space-y-3">
          {sessions.map((sess) => {
            const st = standingColors(sess.stats.standing);
            const total = Math.max(1, sess.stats.totalSessions);
            return (
              <div
                key={sess.id}
                className="glass-card rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:border-plum-600/30 transition-colors"
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <span
                    className="w-2 self-stretch rounded-full shrink-0 min-h-[44px]"
                    style={{ backgroundColor: sess.accent_color || '#6D28D9' }}
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="px-2 py-0.5 rounded-md font-mono-num text-[10px] font-bold text-white"
                        style={{ backgroundColor: sess.accent_color || '#6D28D9' }}
                      >
                        {sess.subject_code}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-[var(--surface-subtle)] font-mono-num text-[10px] font-bold">
                        Section {sess.section}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-mono-num text-[var(--text-muted)]">
                        <Calendar className="w-3 h-3" /> {formatDateNice(sess.session_date)}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-mono-num text-[var(--text-muted)]">
                        <Clock className="w-3 h-3" /> {sess.slot}
                      </span>
                    </div>
                    <h4 className="font-display font-bold text-base mt-1">{sess.subject_name}</h4>
                    <p className="text-xs text-[var(--text-muted)] mt-0.5">
                      {sess.topic || 'General lecture session'}
                      {sess.notes ? ` · ${sess.notes}` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-4 lg:shrink-0">
                  {/* Stacked Mini Distribution Bar */}
                  <div className="w-40 space-y-1">
                    <div className="flex h-2 rounded-full overflow-hidden bg-[var(--surface-subtle)]">
                      <div style={{ width: `${(sess.stats.P / total) * 100}%` }} className="bg-emerald-500" />
                      <div style={{ width: `${(sess.stats.L / total) * 100}%` }} className="bg-amber-500" />
                      <div style={{ width: `${(sess.stats.E / total) * 100}%` }} className="bg-sky-500" />
                      <div style={{ width: `${(sess.stats.A / total) * 100}%` }} className="bg-rose-500" />
                    </div>
                    <div className="flex justify-between font-mono-num text-[10px] font-semibold">
                      <span className="text-emerald-600 dark:text-emerald-400">{sess.stats.P}P</span>
                      <span className="text-amber-600 dark:text-amber-400">{sess.stats.L}L</span>
                      <span className="text-sky-600 dark:text-sky-400">{sess.stats.E}E</span>
                      <span className="text-rose-600 dark:text-rose-400">{sess.stats.A}A</span>
                    </div>
                  </div>

                  <div className="text-right min-w-[64px]">
                    <span className={`font-mono-num font-bold text-lg ${st.text}`}>
                      {formatPct(sess.stats.percentage)}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onEditSession(sess)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--surface-subtle)] hover:bg-plum-900 hover:text-white text-xs font-bold transition-colors cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(sess)}
                      className="p-2 rounded-xl hover:bg-rose-500/12 text-[var(--text-muted)] hover:text-rose-600 cursor-pointer"
                      title="Delete session"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
