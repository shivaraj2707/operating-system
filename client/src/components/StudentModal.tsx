import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Mail, Phone, ShieldCheck, Sparkles, TrendingUp } from 'lucide-react';
import { api } from '../api';
import type { StudentReport } from '../types';
import { Modal } from './Modal';
import { ProgressRing } from './ProgressRing';
import { avatarTone, formatDateNice, formatPct, getInitials, standingColors, statusMeta } from '../utils';

interface StudentModalProps {
  studentId: number | null;
  semesterId: number | null;
  onClose: () => void;
}

export function StudentModal({ studentId, semesterId, onClose }: StudentModalProps) {
  const [report, setReport] = useState<StudentReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!studentId) return;
    let active = true;
    setLoading(true);
    setError(null);
    api
      .getStudentReport(studentId, semesterId ?? undefined)
      .then((data) => {
        if (active) setReport(data);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [studentId, semesterId]);

  const standing = report ? standingColors(report.overall.standing) : null;

  return (
    <Modal
      open={Boolean(studentId)}
      onClose={onClose}
      title="Student Attendance Dossier"
      subtitle="Subject-wise breakdown, 75% eligibility forecast, and recent session timeline"
      maxWidthClass="max-w-3xl"
    >
      {loading && (
        <div className="py-16 flex flex-col items-center gap-3 text-[var(--text-muted)]">
          <div className="w-8 h-8 rounded-full border-2 border-plum-600/30 border-t-plum-600 animate-spin" />
          <p className="text-sm">Loading attendance dossier…</p>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-600 text-sm">
          {error}
        </div>
      )}

      {!loading && !error && report && standing && (
        <div className="space-y-6">
          {/* Student Hero Header */}
          <div className="ruas-plum-gradient rounded-3xl p-5 sm:p-6 text-white relative overflow-hidden">
            <div className="absolute inset-0 bg-dot-grid opacity-30 pointer-events-none" />
            <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-5">
              <div className="flex items-center gap-4 min-w-0">
                <div
                  className={`w-16 h-16 rounded-2xl bg-gradient-to-br ${avatarTone(report.student.reg_no)} flex items-center justify-center text-white font-display font-bold text-xl shadow-xl shrink-0 border border-white/20`}
                >
                  {getInitials(report.student.name)}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center flex-wrap gap-2">
                    <span className="font-mono-num text-xs font-bold px-2 py-0.5 rounded-md bg-white/15">
                      {report.student.reg_no}
                    </span>
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-orange-500/25 text-orange-200">
                      Section {report.student.section}
                    </span>
                  </div>
                  <h3 className="font-display font-bold text-xl sm:text-2xl mt-1 truncate">
                    {report.student.name}
                  </h3>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-purple-200/80 mt-1.5">
                    <span className="inline-flex items-center gap-1">
                      <Mail className="w-3.5 h-3.5" />
                      {report.student.email || '—'}
                    </span>
                    {report.student.phone && (
                      <span className="inline-flex items-center gap-1">
                        <Phone className="w-3.5 h-3.5" />
                        {report.student.phone}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-4 sm:shrink-0">
                <ProgressRing
                  value={report.overall.percentage}
                  size={84}
                  strokeWidth={8}
                  trackColor="rgba(255,255,255,0.16)"
                  labelClassName="text-base font-bold text-white"
                />
                <div className="text-xs space-y-1">
                  <p className="text-purple-200/75 uppercase tracking-wider text-[10px] font-semibold">
                    Overall Standing
                  </p>
                  <p className="font-display font-bold text-sm">{standing.label}</p>
                  <p className="font-mono-num text-purple-100/85">
                    {report.overall.attended} / {report.overall.effectiveTotal} classes
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Quick Counters + 75% Forecast Banner */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'Present', value: report.overall.P, cls: 'text-emerald-600 dark:text-emerald-400' },
              { label: 'Late', value: report.overall.L, cls: 'text-amber-600 dark:text-amber-400' },
              { label: 'Absent', value: report.overall.A, cls: 'text-rose-600 dark:text-rose-400' },
              { label: 'Excused / OD', value: report.overall.E, cls: 'text-sky-600 dark:text-sky-400' }
            ].map((item) => (
              <div key={item.label} className="glass-card rounded-2xl p-3.5 text-center">
                <p className={`font-mono-num font-bold text-2xl ${item.cls}`}>{item.value}</p>
                <p className="text-[11px] font-medium text-[var(--text-muted)] mt-0.5">{item.label}</p>
              </div>
            ))}
          </div>

          {report.overall.effectiveTotal > 0 && (
            <div
              className={`rounded-2xl p-4 border flex items-start gap-3 ${
                report.overall.standing === 'shortage'
                  ? 'bg-rose-500/10 border-rose-500/25 text-rose-800 dark:text-rose-200'
                  : 'bg-emerald-500/10 border-emerald-500/25 text-emerald-800 dark:text-emerald-200'
              }`}
            >
              {report.overall.standing === 'shortage' ? (
                <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-rose-600" />
              ) : (
                <ShieldCheck className="w-5 h-5 shrink-0 mt-0.5 text-emerald-600" />
              )}
              <div className="text-sm">
                <p className="font-semibold">
                  {report.overall.standing === 'shortage'
                    ? `Shortage Recovery Plan: Attend next ${report.overall.classesNeededFor75} consecutive class${report.overall.classesNeededFor75 === 1 ? '' : 'es'}`
                    : `Eligible Standing: Safely able to miss up to ${report.overall.safeToMiss} class${report.overall.safeToMiss === 1 ? '' : 'es'} and remain ≥75%`}
                </p>
                <p className="text-xs opacity-80 mt-0.5">
                  Calculated using formula: ((Present + Late) / (Total − Excused)) × 100.
                </p>
              </div>
            </div>
          )}

          {/* Subject-wise Breakdown */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h4 className="font-display font-bold text-base flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-ruas-vermilion" />
                Subject-wise Breakdown
              </h4>
              <span className="text-xs text-[var(--text-muted)] font-mono-num">
                {report.subjects.length} subjects
              </span>
            </div>
            <div className="space-y-2.5">
              {report.subjects.map((sub) => {
                const st = standingColors(sub.stats.standing);
                const pct = sub.stats.percentage ?? 0;
                return (
                  <div key={sub.id} className="glass-card rounded-2xl p-3.5">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: sub.accent_color }}
                          />
                          <span className="font-mono-num text-[11px] font-bold text-[var(--text-muted)]">
                            {sub.code}
                          </span>
                          <p className="text-sm font-semibold truncate">{sub.name}</p>
                        </div>
                        <p className="text-[11px] text-[var(--text-muted)] mt-0.5 pl-4.5">
                          {sub.faculty} · {sub.stats.attended}/{sub.stats.effectiveTotal} attended
                          {sub.stats.E > 0 ? ` · ${sub.stats.E} OD` : ''}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <span className={`font-mono-num font-bold text-sm ${st.text}`}>
                          {formatPct(sub.stats.percentage)}
                        </span>
                        {sub.stats.standing === 'shortage' && (
                          <p className="text-[10px] text-rose-500 font-semibold">
                            +{sub.stats.classesNeededFor75} needed
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="mt-2.5 h-2 rounded-full bg-[var(--surface-subtle)] overflow-hidden relative">
                      <div className="absolute top-0 bottom-0 left-[75%] w-px bg-rose-500/50 z-10" title="75% threshold" />
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${sub.stats.percentage === null ? 0 : Math.min(100, pct)}%`,
                          backgroundColor: st.stroke
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Attendance Policy & Calculation Summary */}
          <div className="rounded-2xl p-4 border border-[var(--border-subtle)] bg-[var(--surface-subtle)]/60">
            <h4 className="font-display font-bold text-sm mb-2 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-plum-600" />
              MCA 1st Year · Semester 1 Eligibility Rules
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              <div className="rounded-xl p-2.5 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-semibold">
                Safe Standing: ≥ 85%
              </div>
              <div className="rounded-xl p-2.5 bg-amber-500/10 text-amber-700 dark:text-amber-300 font-semibold">
                Eligible Band: 75% – 84.9%
              </div>
              <div className="rounded-xl p-2.5 bg-rose-500/10 text-rose-700 dark:text-rose-300 font-semibold">
                Shortage Alert: &lt; 75%
              </div>
            </div>
          </div>

          {/* Recent Chronological Dots */}
          <div>
            <h4 className="font-display font-bold text-sm mb-2.5 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
              Recent Attendance Activity
            </h4>
            {report.recentHistory.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] italic">No sessions recorded in this semester yet.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {report.recentHistory.map((item) => {
                  const meta = statusMeta(item.status);
                  return (
                    <div
                      key={item.session_id}
                      title={`${formatDateNice(item.session_date)} · ${item.subject_short_name} (${item.slot}) · ${meta.label}${item.topic ? ` — ${item.topic}` : ''}`}
                      className={`px-2.5 py-1.5 rounded-xl text-[11px] font-mono-num font-semibold flex items-center gap-1.5 ${meta.badge}`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
                      <span>{item.subject_short_name}</span>
                      <span className="opacity-70">{item.session_date.slice(5)}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
