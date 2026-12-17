import {
  BarChart3,
  BookOpen,
  ClipboardCheck,
  GraduationCap,
  History,
  LayoutDashboard,
  RotateCcw,
  Users,
  X
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import type { Batch, PageKey, Semester } from '../types';

interface SidebarProps {
  activePage: PageKey;
  onNavigate: (page: PageKey) => void;
  activeBatch: Batch | null;
  activeSemester: Semester | null;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onResetDemo: () => void;
}

const NAV_ITEMS: Array<{ key: PageKey; label: string; subtitle: string; icon: typeof LayoutDashboard }> = [
  { key: 'dashboard', label: 'Campus Dashboard', subtitle: 'RUAS & MCA overview', icon: LayoutDashboard },
  { key: 'attendance', label: 'Take Attendance', subtitle: 'Roll-call studio', icon: ClipboardCheck },
  { key: 'analytics', label: 'Overall & % Reports', subtitle: 'Subject & total stats', icon: BarChart3 },
  { key: 'students', label: 'Students Roster', subtitle: 'Sections A & B', icon: Users },
  { key: 'subjects', label: 'Sem 1 Subjects', subtitle: '6 core MCA subjects', icon: BookOpen },
  { key: 'history', label: 'Session History', subtitle: 'Audit & edit logs', icon: History }
];

function SidebarContent({
  activePage,
  onNavigate,
  activeBatch,
  activeSemester,
  onCloseMobile,
  onResetDemo
}: Omit<SidebarProps, 'mobileOpen'>) {
  return (
    <div className="flex flex-col h-full bg-[#1C0B3A] text-white relative overflow-hidden">
      {/* Subtle decorative glow */}
      <div className="absolute -top-24 -left-24 w-60 h-60 rounded-full bg-[#A3195B]/25 blur-3xl pointer-events-none" />
      <div className="absolute bottom-10 -right-24 w-56 h-56 rounded-full bg-[#F26419]/15 blur-3xl pointer-events-none" />

      {/* Brand Header */}
      <div className="relative px-5 pt-6 pb-5 border-b border-white/10">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-white p-1.5 shadow-lg shadow-black/25 flex items-center justify-center shrink-0">
              <img src="/assets/ruas-logo.png" alt="RUAS Crest" className="w-full h-full object-contain" />
            </div>
            <div className="leading-tight">
              <div className="font-display font-bold text-base tracking-tight flex items-center gap-1.5">
                RUAS <span className="ruas-gradient text-[10px] font-bold px-1.5 py-0.5 rounded-md uppercase tracking-wider">MCA</span>
              </div>
              <p className="text-[11px] text-purple-200/75 mt-0.5">Attendance System</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 rounded-lg hover:bg-white/10 text-purple-200 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Active Batch Badge */}
      {activeBatch && activeSemester && (
        <div className="relative mx-4 mt-4 p-3.5 rounded-2xl bg-white/[0.06] border border-white/10">
          <div className="flex items-center gap-2 text-[11px] uppercase tracking-wider text-orange-300 font-semibold">
            <GraduationCap className="w-3.5 h-3.5" />
            {activeBatch.year_label}
          </div>
          <p className="font-display font-semibold text-sm mt-1 text-white">
            {activeBatch.short_name} · {activeSemester.title}
          </p>
          <div className="flex items-center gap-2 mt-2 text-[11px] text-purple-200/80 font-mono-num">
            <span className="px-2 py-0.5 rounded-full bg-white/10">Sec A: {activeBatch.studentCounts.A}</span>
            <span className="px-2 py-0.5 rounded-full bg-white/10">Sec B: {activeBatch.studentCounts.B}</span>
          </div>
        </div>
      )}

      {/* Navigation */}
      <nav className="relative flex-1 px-3 py-5 space-y-1.5 overflow-y-auto">
        <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-purple-300/60">
          Navigation
        </p>
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activePage === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                onNavigate(item.key);
                onCloseMobile();
              }}
              className={`w-full group flex items-center gap-3 px-3 py-2.5 rounded-2xl text-left transition-all relative cursor-pointer ${
                active
                  ? 'text-white bg-white/12 shadow-lg shadow-black/20'
                  : 'text-purple-200/75 hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="sidebar-active-pill"
                  className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full ruas-gradient"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                />
              )}
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-all ${
                  active
                    ? 'ruas-gradient text-white shadow-md shadow-orange-600/30'
                    : 'bg-white/[0.06] text-purple-200 group-hover:bg-white/12'
                }`}
              >
                <Icon className="w-[18px] h-[18px]" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold leading-tight truncate">{item.label}</p>
                <p className="text-[11px] text-purple-200/55 truncate mt-0.5">{item.subtitle}</p>
              </div>
            </button>
          );
        })}
      </nav>

      {/* Footer Info & Reset */}
      <div className="relative p-4 border-t border-white/10 space-y-3">
        <div className="text-[11px] text-purple-200/65 leading-relaxed">
          <p className="font-semibold text-purple-100/90">Technology Campus, Peenya</p>
          <p>SQLite Persistent Backend · PG MCA</p>
        </div>
        <button
          type="button"
          onClick={onResetDemo}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-white/[0.06] hover:bg-white/12 border border-white/10 text-[11px] font-medium text-purple-200 hover:text-white transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset Sample Data
        </button>
      </div>
    </div>
  );
}

export function Sidebar(props: SidebarProps) {
  return (
    <>
      {/* Desktop Rail */}
      <aside className="hidden lg:flex lg:w-[268px] lg:shrink-0 lg:flex-col lg:sticky lg:top-0 lg:h-screen z-30">
        <SidebarContent {...props} />
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {props.mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={props.onCloseMobile}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: 'spring', stiffness: 360, damping: 32 }}
              className="relative w-[276px] max-w-[85vw] h-full z-10 shadow-2xl"
            >
              <SidebarContent {...props} />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
