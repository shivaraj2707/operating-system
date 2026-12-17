import { useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import {
  AlertTriangle,
  ArrowUpDown,
  Download,
  Printer,
  Search,
  TrendingUp
} from 'lucide-react';
import { api } from '../api';
import type { AnalyticsData, Batch, Semester } from '../types';
import { formatPct, standingColors } from '../utils';
import { ProgressRing } from '../components/ProgressRing';

interface AnalyticsPageProps {
  batch: Batch;
  semester: Semester;
  onOpenStudent: (studentId: number) => void;
  notify: (type: 'success' | 'error' | 'info', title: string, message?: string) => void;
}

export function AnalyticsPage({ batch, semester, onOpenStudent, notify }: AnalyticsPageProps) {
  const [section, setSection] = useState<'ALL' | 'A' | 'B'>('ALL');
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [standingFilter, setStandingFilter] = useState<'ALL' | 'safe' | 'eligible' | 'shortage'>('ALL');
  const [sortBy, setSortBy] = useState<'reg_no' | 'overall_asc' | 'overall_desc' | 'name'>('reg_no');

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getAnalytics(batch.id, semester.id, section)
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => notify('error', 'Failed to load analytics', err.message))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [batch.id, semester.id, section, notify]);

  const subjectChartData = useMemo(() => {
    if (!data) return [];
    return data.subjects.map((sub) => ({
      name: sub.short_name,
      fullName: sub.name,
      'Section A': sub.sectionA?.percentage ?? 0,
      'Section B': sub.sectionB?.percentage ?? 0,
      Overall: sub.overall?.percentage ?? 0
    }));
  }, [data]);

  const pieData = useMemo(() => {
    if (!data) return [];
    return [
      { name: 'Safe (≥85%)', value: data.distribution.safe, color: '#10B981' },
      { name: 'Eligible (75–84%)', value: data.distribution.eligible, color: '#F59E0B' },
      { name: 'Shortage (<75%)', value: data.distribution.shortage, color: '#F43F5E' }
    ].filter((d) => d.value > 0);
  }, [data]);

  const trendChartData = useMemo(() => {
    if (!data) return [];
    return data.trend.map((pt) => ({
      date: pt.date.slice(5),
      fullDate: pt.date,
      pct: pt.percentage ?? 0,
      sessions: pt.sessions
    }));
  }, [data]);

  const filteredStudents = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    const list = data.students.filter((st) => {
      if (standingFilter !== 'ALL' && st.overall?.standing !== standingFilter) return false;
      if (!q) return true;
      return st.reg_no.toLowerCase().includes(q) || st.name.toLowerCase().includes(q);
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'overall_asc') return (a.overall?.percentage ?? -1) - (b.overall?.percentage ?? -1);
      if (sortBy === 'overall_desc') return (b.overall?.percentage ?? -1) - (a.overall?.percentage ?? -1);
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      return a.reg_no.localeCompare(b.reg_no);
    });
  }, [data, search, standingFilter, sortBy]);

  if (loading && !data) {
    return (
      <div className="py-24 flex flex-col items-center gap-3 text-[var(--text-muted)]">
        <div className="w-8 h-8 rounded-full border-2 border-plum-600/30 border-t-plum-600 animate-spin" />
        <p className="text-sm">Calculating subject &amp; overall attendance percentages…</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-12">
      {/* Header Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 p-1 rounded-2xl glass-card">
          {([
            { key: 'ALL', label: `All (${batch.studentCounts.total})` },
            { key: 'A', label: `Section A (${batch.studentCounts.A})` },
            { key: 'B', label: `Section B (${batch.studentCounts.B})` }
          ] as const).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setSection(tab.key)}
              className={`px-4 py-2 rounded-xl text-xs font-bold font-display transition-all cursor-pointer ${
                section === tab.key
                  ? 'ruas-gradient text-white shadow-md'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl glass-card text-xs font-bold hover:bg-[var(--surface-subtle)] cursor-pointer"
          >
            <Printer className="w-4 h-4" /> Print Report
          </button>
          <a
            href={api.getExportUrl(batch.id, semester.id, section)}
            className="ruas-gradient inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white shadow-lg shadow-orange-600/25 hover:scale-[1.02] transition-transform"
          >
            <Download className="w-4 h-4" /> Export CSV
          </a>
        </div>
      </div>

      {/* Summary KPI Strip */}
      {data && (
        <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="glass-card rounded-3xl p-5 flex items-center gap-4">
            <ProgressRing value={data.overall.percentage} size={64} strokeWidth={6} labelClassName="text-xs font-bold" />
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Overall Percentage
              </p>
              <p className="font-display font-bold font-mono-num text-2xl">{formatPct(data.overall.percentage)}</p>
              <p className="text-xs text-[var(--text-muted)]">
                {data.totalSessionsConducted} sessions · {data.subjects.length} subjects
              </p>
            </div>
          </div>

          <div className="glass-card rounded-3xl p-5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              Safe Standing (≥85%)
            </p>
            <p className="font-display font-bold font-mono-num text-3xl mt-1">{data.distribution.safe}</p>
            <p className="text-xs text-[var(--text-muted)]">
              {data.students.length > 0
                ? `${Math.round((data.distribution.safe / data.students.length) * 100)}% of selected roster`
                : '—'}
            </p>
          </div>

          <div className="glass-card rounded-3xl p-5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
              Eligible Band (75–84%)
            </p>
            <p className="font-display font-bold font-mono-num text-3xl mt-1">{data.distribution.eligible}</p>
            <p className="text-xs text-[var(--text-muted)]">Above minimum exam requirement</p>
          </div>

          <div className="glass-card rounded-3xl p-5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400 flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5" /> Shortage (&lt;75%)
            </p>
            <p className="font-display font-bold font-mono-num text-3xl mt-1 text-rose-600 dark:text-rose-400">
              {data.distribution.shortage}
            </p>
            <p className="text-xs text-[var(--text-muted)]">
              Sec A: {data.sectionComparison.A.shortageCount} · Sec B: {data.sectionComparison.B.shortageCount}
            </p>
          </div>
        </section>
      )}

      {/* Charts Row */}
      {data && data.totalSessionsConducted > 0 ? (
        <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Subject Comparison Bar Chart */}
          <div className="xl:col-span-7 glass-card rounded-3xl p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-display font-bold text-lg">Subject-wise Attendance %</h3>
                <p className="text-xs text-[var(--text-muted)]">Section A vs Section B across {data.subjects.length} subjects</p>
              </div>
              <span className="text-[11px] font-mono-num px-2.5 py-1 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-300 font-bold">
                75% Min Line
              </span>
            </div>
            <div className="h-[290px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={subjectChartData} barGap={6}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(124,113,148,0.16)" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} unit="%" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--surface-solid)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: '14px',
                      fontSize: '12px'
                    }}
                    formatter={(value: number) => [`${value.toFixed(1)}%`, '']}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <ReferenceLine y={75} stroke="#F43F5E" strokeDasharray="4 4" />
                  <Bar dataKey="Section A" fill="#4C258F" radius={[8, 8, 0, 0]} maxBarSize={32} />
                  <Bar dataKey="Section B" fill="#E8431B" radius={[8, 8, 0, 0]} maxBarSize={32} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Eligibility Donut */}
          <div className="xl:col-span-5 glass-card rounded-3xl p-6 flex flex-col">
            <h3 className="font-display font-bold text-lg">Eligibility Distribution</h3>
            <p className="text-xs text-[var(--text-muted)] mb-2">Student standing breakdown</p>
            <div className="h-[250px] flex-1">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={62}
                    outerRadius={94}
                    paddingAngle={4}
                    strokeWidth={0}
                  >
                    {pieData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--surface-solid)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: '12px',
                      fontSize: '12px'
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-4 pt-2 text-xs">
              {pieData.map((entry) => (
                <div key={entry.name} className="flex items-center gap-1.5 font-semibold">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: entry.color }} />
                  <span className="text-[var(--text-secondary)]">{entry.name}:</span>
                  <span className="font-mono-num">{entry.value}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Daily Trend Area Chart */}
          {trendChartData.length > 1 && (
            <div className="xl:col-span-12 glass-card rounded-3xl p-6">
              <div className="flex items-center gap-2 mb-4">
                <TrendingUp className="w-4 h-4 text-ruas-vermilion" />
                <div>
                  <h3 className="font-display font-bold text-lg">Daily Attendance Trend</h3>
                  <p className="text-xs text-[var(--text-muted)]">Session-day average attendance percentage</p>
                </div>
              </div>
              <div className="h-[220px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trendChartData}>
                    <defs>
                      <linearGradient id="ruasAreaGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#A3195B" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#F26419" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(124,113,148,0.14)" vertical={false} />
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                    <YAxis domain={[40, 100]} tick={{ fontSize: 11, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} unit="%" />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'var(--surface-solid)',
                        border: '1px solid var(--border-subtle)',
                        borderRadius: '12px',
                        fontSize: '12px'
                      }}
                      formatter={(value: number) => [`${value.toFixed(1)}%`, 'Attendance']}
                    />
                    <ReferenceLine y={75} stroke="#F43F5E" strokeDasharray="4 4" />
                    <Area
                      type="monotone"
                      dataKey="pct"
                      stroke="#D9381E"
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill="url(#ruasAreaGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </section>
      ) : (
        <div className="glass-card rounded-3xl p-10 text-center text-[var(--text-muted)]">
          No attendance sessions recorded yet for <strong>{batch.short_name} · {semester.title}</strong>. Take attendance to populate live charts and percentage matrices!
        </div>
      )}

      {/* Full Subject-wise & Overall % Matrix Table */}
      {data && (
        <section className="glass-card rounded-3xl overflow-hidden">
          <div className="p-5 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display font-bold text-lg">Student Subject &amp; Overall Percentage Matrix</h3>
              <p className="text-xs text-[var(--text-muted)]">
                Click any student row to inspect their detailed Attendance Dossier &amp; 75% forecast
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 no-print">
              <div className="relative">
                <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search student…"
                  className="pl-9 pr-3 py-1.5 rounded-xl bg-[var(--surface-subtle)] text-xs focus:outline-none focus:ring-2 focus:ring-plum-600/35 w-44"
                />
              </div>
              <select
                value={standingFilter}
                onChange={(e) => setStandingFilter(e.target.value as any)}
                className="px-3 py-1.5 rounded-xl bg-[var(--surface-subtle)] text-xs font-semibold focus:outline-none"
              >
                <option value="ALL">All Standings</option>
                <option value="safe">Safe (≥85%)</option>
                <option value="eligible">Eligible (75–84%)</option>
                <option value="shortage">Shortage (&lt;75%)</option>
              </select>
              <button
                type="button"
                onClick={() =>
                  setSortBy((prev) =>
                    prev === 'reg_no'
                      ? 'overall_asc'
                      : prev === 'overall_asc'
                      ? 'overall_desc'
                      : prev === 'overall_desc'
                      ? 'name'
                      : 'reg_no'
                  )
                }
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[var(--surface-subtle)] text-xs font-semibold cursor-pointer"
              >
                <ArrowUpDown className="w-3.5 h-3.5" />
                Sort:{' '}
                {sortBy === 'reg_no'
                  ? 'Reg No'
                  : sortBy === 'overall_asc'
                  ? 'Lowest %'
                  : sortBy === 'overall_desc'
                  ? 'Highest %'
                  : 'Name'}
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-[var(--surface-subtle)]/80 border-b border-[var(--border-subtle)] text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                  <th className="py-3 px-4 text-left sticky left-0 bg-[var(--surface-solid)] z-10 min-w-[200px]">
                    Student
                  </th>
                  <th className="py-3 px-2 text-center">Sec</th>
                  {data.subjects.map((sub) => (
                    <th key={sub.id} className="py-3 px-3 text-center whitespace-nowrap" title={sub.name}>
                      <span
                        className="inline-block w-2 h-2 rounded-full mr-1"
                        style={{ backgroundColor: sub.accent_color }}
                      />
                      {sub.short_name}
                    </th>
                  ))}
                  <th className="py-3 px-4 text-center whitespace-nowrap">Overall %</th>
                  <th className="py-3 px-4 text-center">Status</th>
                </tr>
              </thead>
              <tbody>
                {filteredStudents.map((st) => {
                  const ov = st.overall;
                  const ovStyle = standingColors(ov?.standing || 'no-data');
                  return (
                    <tr
                      key={st.id}
                      onClick={() => onOpenStudent(st.id)}
                      className="border-b border-[var(--border-subtle)] last:border-b-0 hover:bg-plum-100/40 dark:hover:bg-plum-800/25 cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-4 sticky left-0 bg-[var(--surface-solid)] z-10">
                        <p className="font-mono-num text-[11px] font-bold text-[var(--text-muted)]">{st.reg_no}</p>
                        <p className="font-semibold text-[13px] text-[var(--text-primary)]">{st.name}</p>
                      </td>
                      <td className="py-3 px-2 text-center">
                        <span className="px-2 py-0.5 rounded-md bg-[var(--surface-subtle)] font-mono-num font-bold">
                          {st.section}
                        </span>
                      </td>
                      {data.subjects.map((sub) => {
                        const cell = st.perSubject?.[sub.id];
                        const cs = standingColors(cell?.standing || 'no-data');
                        return (
                          <td key={sub.id} className="py-3 px-3 text-center font-mono-num">
                            <span className={`font-bold ${cs.text}`}>{formatPct(cell?.percentage)}</span>
                            <p className="text-[10px] text-[var(--text-muted)]">
                              {cell ? `${cell.attended}/${cell.effectiveTotal}` : '0/0'}
                            </p>
                          </td>
                        );
                      })}
                      <td className="py-3 px-4 text-center font-mono-num">
                        <span className={`text-sm font-bold ${ovStyle.text}`}>{formatPct(ov?.percentage)}</span>
                        <p className="text-[10px] text-[var(--text-muted)]">
                          {ov ? `${ov.attended}/${ov.effectiveTotal}` : '0/0'}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className={`inline-flex px-2.5 py-1 rounded-full font-bold text-[10px] uppercase ${ovStyle.bg} ${ovStyle.text}`}>
                          {ovStyle.shortLabel}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {filteredStudents.length === 0 && (
            <div className="p-8 text-center text-sm text-[var(--text-muted)]">
              No students match your current filter.
            </div>
          )}
        </section>
      )}
    </div>
  );
}
