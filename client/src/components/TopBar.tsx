import { ClipboardCheck, GraduationCap, LogOut, Menu, Moon, Sparkles, Sun } from 'lucide-react';
import type { Batch, PageKey, Semester } from '../types';

interface TopBarProps {
  activeBatch: Batch | null;
  activeSemester: Semester | null;
  onOpenMobileMenu: () => void;
  onQuickAttendance: () => void;
  dark: boolean;
  onToggleTheme: () => void;
  activePage: PageKey;
  onLogout: () => void;
}

const PAGE_TITLES: Record<PageKey, string> = {
  dashboard: 'College Dashboard',
  attendance: 'Take Attendance',
  analytics: 'Subject & Overall % Analytics',
  students: 'Students Roster',
  subjects: 'Sem 1 Subjects',
  history: 'Session History Log'
};

export function TopBar({
  activeBatch,
  activeSemester,
  onOpenMobileMenu,
  onQuickAttendance,
  dark,
  onToggleTheme,
  activePage,
  onLogout
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-20 px-4 sm:px-6 lg:px-8 py-3.5 bg-[var(--surface-canvas)]/82 backdrop-blur-xl border-b border-[var(--border-subtle)]">
      <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            className="lg:hidden p-2 rounded-xl glass-card text-[var(--text-primary)] cursor-pointer"
            aria-label="Open navigation menu"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="font-display font-bold text-lg sm:text-xl tracking-tight truncate">
                {PAGE_TITLES[activePage]}
              </h1>
              <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-plum-100 text-plum-800 dark:bg-plum-800/60 dark:text-purple-100">
                <Sparkles className="w-3 h-3 text-ruas-vermilion" />
                Peenya Campus
              </span>
            </div>
            <p className="text-xs text-[var(--text-muted)] truncate">
              Ramaiah University of Applied Sciences · Master of Computer Applications (PG)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 ml-auto">
          {/* Active Cohort Badge (MCA 1st Year · Semester 1) */}
          {activeBatch && activeSemester && (
            <div className="hidden md:flex items-center gap-2.5 px-3.5 py-2 rounded-2xl bg-[#241047] dark:bg-white/10 text-white shadow-lg shadow-plum-900/15 border border-white/10">
              <div className="w-7 h-7 rounded-xl ruas-gradient flex items-center justify-center shrink-0">
                <GraduationCap className="w-4 h-4 text-white" />
              </div>
              <div className="leading-tight">
                <p className="text-[10px] uppercase tracking-wider text-orange-300 font-semibold">
                  {activeBatch.short_name} · {activeSemester.term_label}
                </p>
                <p className="text-xs font-display font-bold whitespace-nowrap">
                  MCA 1st Year · Sem 1{' '}
                  <span className="font-mono-num text-purple-200/90 font-normal">
                    ({activeBatch.studentCounts.total} · A:{activeBatch.studentCounts.A} B:{activeBatch.studentCounts.B})
                  </span>
                </p>
              </div>
            </div>
          )}

          {activePage !== 'attendance' && (
            <button
              type="button"
              onClick={onQuickAttendance}
              className="ruas-gradient inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2.5 rounded-2xl text-xs font-bold text-white shadow-lg shadow-orange-600/25 hover:scale-[1.02] active:scale-[0.98] transition-all cursor-pointer"
            >
              <ClipboardCheck className="w-4 h-4" />
              <span className="hidden sm:inline">Take Attendance</span>
            </button>
          )}

          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-2xl border border-rose-500/20 bg-rose-500/10 text-rose-700 dark:text-rose-300 hover:bg-rose-500/15 transition-all cursor-pointer text-xs font-bold"
            title="Logout"
          >
            <LogOut className="w-4 h-4" />
            <span className="hidden sm:inline">Logout</span>
          </button>

          {/* Dark/Light Mode Switch */}
          <button
            type="button"
            onClick={onToggleTheme}
            className="p-2.5 rounded-2xl glass-card hover:scale-[1.03] active:scale-95 transition-all text-[var(--text-primary)] cursor-pointer"
            aria-label="Toggle dark mode"
            title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {dark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-plum-800" />}
          </button>
        </div>
      </div>
    </header>
  );
}
