import type { AttendanceStatus, Standing } from './types';

export const TIME_SLOTS = [
  '09:00 - 10:00',
  '10:00 - 11:00',
  '11:15 - 12:15',
  '12:15 - 13:15',
  '14:15 - 15:15',
  '15:15 - 16:15'
];

export const SUBJECT_COLORS = [
  '#6D28D9',
  '#BE185D',
  '#EA580C',
  '#0284C7',
  '#059669',
  '#7C3AED',
  '#D97706',
  '#4F46E5'
];

export function formatPct(val: number | null | undefined): string {
  if (val === null || val === undefined || Number.isNaN(val)) return '—';
  return `${val.toFixed(1)}%`;
}

export function standingColors(standing: Standing) {
  switch (standing) {
    case 'safe':
      return {
        label: 'Safe (≥85%)',
        shortLabel: 'Safe',
        text: 'text-emerald-700 dark:text-emerald-300',
        bg: 'bg-emerald-500/12',
        border: 'border-emerald-500/25',
        stroke: '#10B981',
        dot: 'bg-emerald-500'
      };
    case 'eligible':
      return {
        label: 'Eligible (75–84%)',
        shortLabel: 'Eligible',
        text: 'text-amber-700 dark:text-amber-300',
        bg: 'bg-amber-500/12',
        border: 'border-amber-500/25',
        stroke: '#F59E0B',
        dot: 'bg-amber-500'
      };
    case 'shortage':
      return {
        label: 'Shortage (<75%)',
        shortLabel: 'Shortage',
        text: 'text-rose-700 dark:text-rose-300',
        bg: 'bg-rose-500/12',
        border: 'border-rose-500/25',
        stroke: '#F43F5E',
        dot: 'bg-rose-500'
      };
    default:
      return {
        label: 'No Sessions',
        shortLabel: 'Pending',
        text: 'text-slate-500 dark:text-slate-400',
        bg: 'bg-slate-500/10',
        border: 'border-slate-500/20',
        stroke: '#94A3B8',
        dot: 'bg-slate-400'
      };
  }
}

export function statusMeta(status: AttendanceStatus) {
  switch (status) {
    case 'P':
      return {
        code: 'P' as const,
        label: 'Present',
        pillActive: 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/30 border-emerald-600',
        pillIdle: 'text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/12 border-emerald-500/20',
        badge: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
        dot: 'bg-emerald-500'
      };
    case 'A':
      return {
        code: 'A' as const,
        label: 'Absent',
        pillActive: 'bg-rose-600 text-white shadow-sm shadow-rose-600/30 border-rose-600',
        pillIdle: 'text-rose-700 dark:text-rose-300 hover:bg-rose-500/12 border-rose-500/20',
        badge: 'bg-rose-500/15 text-rose-700 dark:text-rose-300',
        dot: 'bg-rose-500'
      };
    case 'L':
      return {
        code: 'L' as const,
        label: 'Late',
        pillActive: 'bg-amber-500 text-white shadow-sm shadow-amber-500/30 border-amber-500',
        pillIdle: 'text-amber-700 dark:text-amber-300 hover:bg-amber-500/12 border-amber-500/20',
        badge: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
        dot: 'bg-amber-500'
      };
    case 'E':
      return {
        code: 'E' as const,
        label: 'Excused',
        pillActive: 'bg-sky-600 text-white shadow-sm shadow-sky-600/30 border-sky-600',
        pillIdle: 'text-sky-700 dark:text-sky-300 hover:bg-sky-500/12 border-sky-500/20',
        badge: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
        dot: 'bg-sky-500'
      };
  }
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function formatDateNice(iso: string): string {
  if (!iso) return '—';
  const d = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function todayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function avatarTone(regNo: string): string {
  const palettes = [
    'from-violet-600 to-indigo-700',
    'from-fuchsia-600 to-pink-700',
    'from-orange-500 to-rose-600',
    'from-sky-600 to-indigo-600',
    'from-emerald-600 to-teal-700',
    'from-purple-700 to-rose-600'
  ];
  let sum = 0;
  for (let i = 0; i < regNo.length; i++) sum += regNo.charCodeAt(i);
  return palettes[sum % palettes.length];
}
