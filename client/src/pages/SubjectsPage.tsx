import { useEffect, useState } from 'react';
import { BookOpen, Edit3, Plus, Trash2 } from 'lucide-react';
import { api } from '../api';
import type { Batch, Semester, Subject } from '../types';
import { Modal } from '../components/Modal';
import { ProgressRing } from '../components/ProgressRing';
import { SUBJECT_COLORS, formatPct } from '../utils';

interface SubjectsPageProps {
  batch: Batch;
  semester: Semester;
  onDataChanged: () => void;
  onQuickTakeAttendance: (subjectId: number, section: 'A' | 'B') => void;
  notify: (type: 'success' | 'error' | 'info', title: string, message?: string) => void;
}

export function SubjectsPage({
  batch,
  semester,
  onDataChanged,
  onQuickTakeAttendance,
  notify
}: SubjectsPageProps) {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Subject | null>(null);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [shortName, setShortName] = useState('');
  const [faculty, setFaculty] = useState('');
  const [credits, setCredits] = useState(4);
  const [targetClasses, setTargetClasses] = useState(45);
  const [accentColor, setAccentColor] = useState(SUBJECT_COLORS[0]);

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.getSubjects(semester.id);
      setSubjects(res.subjects);
    } catch (err: any) {
      notify('error', 'Failed to load subjects', err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [semester.id]);

  const openAdd = () => {
    setEditing(null);
    setCode(`MCA${semester.sem_number}0${subjects.length + 1}`);
    setName('');
    setShortName('');
    setFaculty('');
    setCredits(4);
    setTargetClasses(45);
    setAccentColor(SUBJECT_COLORS[subjects.length % SUBJECT_COLORS.length]);
    setFormOpen(true);
  };

  const openEdit = (sub: Subject) => {
    setEditing(sub);
    setCode(sub.code);
    setName(sub.name);
    setShortName(sub.short_name);
    setFaculty(sub.faculty);
    setCredits(sub.credits);
    setTargetClasses(sub.target_classes);
    setAccentColor(sub.accent_color);
    setFormOpen(true);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editing) {
        await api.updateSubject(editing.id, {
          code,
          name,
          shortName,
          faculty,
          credits,
          accentColor,
          targetClasses
        });
        notify('success', 'Subject Updated', `${code} — ${name}`);
      } else {
        await api.createSubject({
          semesterId: semester.id,
          code,
          name,
          shortName,
          faculty,
          credits,
          accentColor,
          targetClasses
        });
        notify('success', 'Subject Added', `${code} — ${name}`);
      }
      setFormOpen(false);
      onDataChanged();
      load();
    } catch (err: any) {
      notify('error', 'Could not save subject', err.message);
    }
  };

  const handleDelete = async (sub: Subject) => {
    if (!window.confirm(`Delete "${sub.name}" (${sub.code}) and all its attendance sessions?`)) return;
    try {
      await api.deleteSubject(sub.id);
      notify('success', 'Subject Deleted', sub.code);
      onDataChanged();
      load();
    } catch (err: any) {
      notify('error', 'Delete failed', err.message);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-ruas-vermilion">
            {batch.name} · {semester.title} ({semester.term_label})
          </p>
          <h2 className="font-display font-bold text-2xl mt-0.5">
            Semester Curriculum ({subjects.length} Subjects)
          </h2>
        </div>

        <button
          type="button"
          onClick={openAdd}
          className="ruas-gradient inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl text-xs font-bold text-white shadow-lg shadow-orange-600/25 hover:scale-[1.02] transition-transform cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Add Subject
        </button>
      </div>

      {/* Subjects Grid */}
      {loading ? (
        <div className="py-16 text-center text-[var(--text-muted)]">Loading subjects…</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {subjects.map((sub) => (
            <div
              key={sub.id}
              className="glass-card rounded-3xl p-5 flex flex-col justify-between gap-4 relative overflow-hidden"
            >
              <div
                className="absolute top-0 left-0 right-0 h-1.5"
                style={{ backgroundColor: sub.accent_color }}
              />
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className="px-2 py-0.5 rounded-md text-[10px] font-mono-num font-bold text-white"
                      style={{ backgroundColor: sub.accent_color }}
                    >
                      {sub.code}
                    </span>
                    <span className="text-xs font-semibold text-[var(--text-muted)]">
                      {sub.short_name} · {sub.credits} Cr
                    </span>
                  </div>
                  <h3 className="font-display font-bold text-base mt-2 leading-snug">{sub.name}</h3>
                  <p className="text-xs text-[var(--text-muted)] mt-1">{sub.faculty}</p>
                </div>
                <ProgressRing
                  value={sub.overall?.percentage ?? null}
                  size={54}
                  strokeWidth={5}
                  color={sub.overall?.percentage === null ? undefined : sub.accent_color}
                  labelClassName="text-[11px] font-bold"
                />
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs font-mono-num">
                <div className="rounded-xl bg-[var(--surface-subtle)]/75 p-2.5">
                  <p className="text-[10px] font-sans uppercase tracking-wider text-[var(--text-muted)]">
                    Section A
                  </p>
                  <p className="font-bold mt-0.5">{formatPct(sub.sectionA?.percentage)}</p>
                  <p className="text-[10px] text-[var(--text-muted)]">{sub.sessionsA ?? 0} / {sub.target_classes} cls</p>
                </div>
                <div className="rounded-xl bg-[var(--surface-subtle)]/75 p-2.5">
                  <p className="text-[10px] font-sans uppercase tracking-wider text-[var(--text-muted)]">
                    Section B
                  </p>
                  <p className="font-bold mt-0.5">{formatPct(sub.sectionB?.percentage)}</p>
                  <p className="text-[10px] text-[var(--text-muted)]">{sub.sessionsB ?? 0} / {sub.target_classes} cls</p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-[var(--border-subtle)]">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onQuickTakeAttendance(sub.id, 'A')}
                    className="px-3 py-1.5 rounded-xl bg-[var(--surface-subtle)] hover:bg-plum-900 hover:text-white text-xs font-bold transition-colors cursor-pointer"
                  >
                    Take A
                  </button>
                  <button
                    type="button"
                    onClick={() => onQuickTakeAttendance(sub.id, 'B')}
                    className="px-3 py-1.5 rounded-xl bg-[var(--surface-subtle)] hover:bg-ruas-vermilion hover:text-white text-xs font-bold transition-colors cursor-pointer"
                  >
                    Take B
                  </button>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEdit(sub)}
                    className="p-2 rounded-xl hover:bg-[var(--surface-subtle)] text-[var(--text-muted)] hover:text-plum-700 cursor-pointer"
                    title="Edit subject"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(sub)}
                    className="p-2 rounded-xl hover:bg-rose-500/12 text-[var(--text-muted)] hover:text-rose-600 cursor-pointer"
                    title="Delete subject"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add/Edit Subject Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit Subject' : 'Add New Subject'}
        subtitle={`${batch.short_name} · ${semester.title}`}
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={submit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-bold">Subject Code *</label>
              <input
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="MCA107"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] text-sm font-mono-num uppercase focus:outline-none"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold">Short Label *</label>
              <input
                required
                value={shortName}
                onChange={(e) => setShortName(e.target.value)}
                placeholder="AI"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] text-sm font-mono-num uppercase focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold">Subject Full Name *</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Artificial Intelligence Lab"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] text-sm focus:outline-none"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold">Faculty Name</label>
            <input
              value={faculty}
              onChange={(e) => setFaculty(e.target.value)}
              placeholder="Dr. / Prof. Name"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] text-sm focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-bold">Credits</label>
              <input
                type="number"
                min={1}
                max={20}
                value={credits}
                onChange={(e) => setCredits(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] text-sm font-mono-num focus:outline-none"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold">Target Classes</label>
              <input
                type="number"
                min={1}
                max={120}
                value={targetClasses}
                onChange={(e) => setTargetClasses(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] text-sm font-mono-num focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold block">Accent Color</label>
            <div className="flex flex-wrap gap-2">
              {SUBJECT_COLORS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setAccentColor(hex)}
                  className={`w-8 h-8 rounded-full transition-transform cursor-pointer ${
                    accentColor === hex ? 'scale-110 ring-2 ring-offset-2 ring-plum-700' : ''
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-4 py-2 rounded-xl text-xs font-bold text-[var(--text-muted)] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="ruas-gradient inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-bold text-white shadow-lg cursor-pointer"
            >
              <BookOpen className="w-4 h-4" />
              {editing ? 'Save Changes' : 'Create Subject'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
