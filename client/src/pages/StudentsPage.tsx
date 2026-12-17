import { useEffect, useState } from 'react';
import * as XLSX from 'xlsx';
import { Edit3, FileSpreadsheet, Plus, Search, Trash2, Upload, UserPlus } from 'lucide-react';
import { api } from '../api';
import type { Batch, Semester, Student } from '../types';
import { Modal } from '../components/Modal';
import { avatarTone, formatPct, getInitials, standingColors } from '../utils';

interface StudentsPageProps {
  batch: Batch;
  semester: Semester;
  onDataChanged: () => void;
  onOpenStudent: (studentId: number) => void;
  notify: (type: 'success' | 'error' | 'info', title: string, message?: string) => void;
}

export function StudentsPage({ batch, semester, onDataChanged, onOpenStudent, notify }: StudentsPageProps) {
  const [students, setStudents] = useState<Student[]>([]);
  const [section, setSection] = useState<'ALL' | 'A' | 'B'>('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Student | null>(null);
  const [regNo, setRegNo] = useState('');
  const [name, setName] = useState('');
  const [formSection, setFormSection] = useState<'A' | 'B'>('A');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');

  const [importOpen, setImportOpen] = useState(false);
  const [csvText, setCsvText] = useState('');
  const [replaceAll, setReplaceAll] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.getStudents({
        batchId: batch.id,
        semesterId: semester.id,
        section,
        search
      });
      setStudents(res.students);
    } catch (err: any) {
      notify('error', 'Failed to load students', err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [batch.id, semester.id, section, search]);

  const openAdd = () => {
    setEditing(null);
    setRegNo('');
    setName('');
    setFormSection(section === 'B' ? 'B' : 'A');
    setEmail('');
    setPhone('');
    setFormOpen(true);
  };

  const openEdit = (st: Student) => {
    setEditing(st);
    setRegNo(st.reg_no);
    setName(st.name || st.reg_no);
    setFormSection(st.section);
    setEmail(st.email || '');
    setPhone(st.phone || '');
    setFormOpen(true);
  };

  const submitStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editing) {
        await api.updateStudent(editing.id, { regNo, name, section: formSection, email, phone });
        notify('success', 'Student Updated', `${regNo.toUpperCase()} — ${name}`);
      } else {
        await api.createStudent({ batchId: batch.id, regNo, name, section: formSection, email, phone });
        notify('success', 'Student Added', `${regNo.toUpperCase()} — ${name} (Section ${formSection})`);
      }
      setFormOpen(false);
      onDataChanged();
      load();
    } catch (err: any) {
      notify('error', 'Could not save student', err.message);
    }
  };

  const handleDelete = async (st: Student) => {
    if (!window.confirm(`Remove ${st.name || st.reg_no} (${st.reg_no}) and their attendance records?`)) return;
    try {
      await api.deleteStudent(st.id);
      notify('success', 'Student Removed', st.reg_no);
      onDataChanged();
      load();
    } catch (err: any) {
      notify('error', 'Delete failed', err.message);
    }
  };

  const handleBulkImport = async () => {
    const lines = csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const parsed = lines
      .filter((line, idx) => !(idx === 0 && line.toLowerCase().includes('reg')))
      .map((line) => {
        const parts = line.split(',').map((p) => p.trim().replace(/^"|"$/g, ''));
        return {
          regNo: parts[0] || '',
          name: parts[1] || '',
          section: (parts[2] || 'A').toUpperCase(),
          email: parts[3] || '',
          phone: parts[4] || ''
        };
      })
      .filter((r) => r.regNo);

    if (parsed.length === 0) {
      notify('error', 'No valid rows found', 'Expected CSV format: reg_no, name, section, email, phone');
      return;
    }

    try {
      const res = await api.bulkImportStudents({
        batchId: batch.id,
        students: parsed,
        replaceExisting: replaceAll
      });
      notify(
        'success',
        'Roster Import Complete',
        `Added ${res.added}, updated ${res.updated}${res.errors.length ? ` (${res.errors.length} skipped)` : ''}`
      );
      setImportOpen(false);
      setCsvText('');
      setReplaceAll(false);
      onDataChanged();
      load();
    } catch (err: any) {
      notify('error', 'Import failed', err.message);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1 p-1 rounded-2xl glass-card">
            {([
              { key: 'ALL', label: `All (${batch.studentCounts.total})` },
              { key: 'A', label: `Sec A (${batch.studentCounts.A})` },
              { key: 'B', label: `Sec B (${batch.studentCounts.B})` }
            ] as const).map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setSection(t.key)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold font-display transition-all cursor-pointer ${
                  section === t.key ? 'ruas-gradient text-white shadow-md' : 'text-[var(--text-secondary)]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search register no. or name…"
              className="pl-9 pr-3 py-2 rounded-xl glass-card text-sm focus:outline-none focus:ring-2 focus:ring-plum-600/35 w-56 sm:w-64"
            />
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl glass-card text-xs font-bold hover:bg-[var(--surface-subtle)] cursor-pointer"
          >
            <Upload className="w-4 h-4" /> Import Roster
          </button>
          <button
            type="button"
            onClick={openAdd}
            className="ruas-gradient inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white shadow-lg shadow-orange-600/25 hover:scale-[1.02] transition-transform cursor-pointer"
          >
            <UserPlus className="w-4 h-4" /> Add Student
          </button>
        </div>
      </div>

      {/* Info Banner */}
      <div className="px-4 py-3 rounded-2xl glass-card text-xs text-[var(--text-secondary)] flex flex-wrap items-center justify-between gap-2">
        <span>
          Showing <strong>{students.length}</strong> students in <strong>{batch.name}</strong>. Privacy-first roster: register number and optional photo only.
        </span>
      </div>

      {/* Roster Table */}
      <div className="glass-card rounded-3xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-[var(--surface-subtle)]/75 border-b border-[var(--border-subtle)] text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                <th className="py-3.5 px-5 text-left">Student</th>
                <th className="py-3.5 px-4 text-left">Register No.</th>
                <th className="py-3.5 px-4 text-center">Section</th>
                <th className="py-3.5 px-4 text-left hidden md:table-cell">Contact</th>
                <th className="py-3.5 px-4 text-right">Sem {semester.sem_number} %</th>
                <th className="py-3.5 px-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-14 text-center text-[var(--text-muted)]">
                    Loading roster…
                  </td>
                </tr>
              ) : (
                students.map((st) => {
                  const standing = standingColors(st.overall?.standing || 'no-data');
                  return (
                    <tr
                      key={st.id}
                      className="border-b border-[var(--border-subtle)] last:border-b-0 hover:bg-[var(--surface-subtle)]/40 transition-colors"
                    >
                      <td className="py-3 px-5">
                        <button
                          type="button"
                          onClick={() => onOpenStudent(st.id)}
                          className="flex items-center gap-3 text-left group cursor-pointer"
                        >
                          <div
                            className={`w-9 h-9 rounded-xl bg-gradient-to-br ${avatarTone(st.reg_no)} text-white font-display font-bold text-xs flex items-center justify-center shrink-0`}
                          >
                            {getInitials(st.name || st.reg_no)}
                          </div>
                          <span className="font-semibold group-hover:text-ruas-vermilion transition-colors">
                            {st.name || st.reg_no}
                          </span>
                        </button>
                      </td>
                      <td className="py-3 px-4 font-mono-num text-xs font-bold text-[var(--text-secondary)]">
                        {st.reg_no}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                            st.section === 'A'
                              ? 'bg-plum-100 text-plum-900 dark:bg-plum-800/60 dark:text-purple-100'
                              : 'bg-orange-500/15 text-orange-700 dark:text-orange-300'
                          }`}
                        >
                          Section {st.section}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-xs text-[var(--text-muted)] hidden md:table-cell">
                        <p>{st.email || 'No contact stored'}</p>
                        {st.phone && <p className="font-mono-num">{st.phone}</p>}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num">
                        <span className={`font-bold text-sm ${standing.text}`}>
                          {formatPct(st.overall?.percentage)}
                        </span>
                      </td>
                      <td className="py-3 px-5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(st)}
                            className="p-2 rounded-lg hover:bg-[var(--surface-subtle)] text-[var(--text-muted)] hover:text-plum-700 dark:hover:text-white cursor-pointer"
                            title="Edit student"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(st)}
                            className="p-2 rounded-lg hover:bg-rose-500/12 text-[var(--text-muted)] hover:text-rose-600 cursor-pointer"
                            title="Delete student"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add/Edit Student Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit Student Details' : 'Add New Student'}
        subtitle={`${batch.name}`}
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={submitStudent} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-bold text-[var(--text-secondary)]">Register Number *</label>
              <input
                required
                value={regNo}
                onChange={(e) => setRegNo(e.target.value)}
                placeholder="e.g., 26MCA084"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] text-sm font-mono-num uppercase focus:outline-none focus:ring-2 focus:ring-ruas-vermilion/40"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-[var(--text-secondary)]">Section *</label>
              <select
                value={formSection}
                onChange={(e) => setFormSection(e.target.value as 'A' | 'B')}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] text-sm font-semibold focus:outline-none"
              >
                <option value="A">Section A</option>
                <option value="B">Section B</option>
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-[var(--text-secondary)]">Full Name *</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Shivaraj Kulkarni"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] text-sm focus:outline-none focus:ring-2 focus:ring-ruas-vermilion/40"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-bold text-[var(--text-secondary)]">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="auto-generated if blank"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] text-sm focus:outline-none"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-[var(--text-secondary)]">Phone</label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98xxxxxxxx"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] text-sm font-mono-num focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-4 py-2 rounded-xl text-xs font-bold text-[var(--text-muted)] hover:bg-[var(--surface-subtle)] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="ruas-gradient inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-bold text-white shadow-lg cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {editing ? 'Save Changes' : 'Add Student'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Bulk CSV Import Modal */}
      <Modal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Bulk Import Students"
        subtitle="Import register numbers from CSV, .xls, or .xlsx files. Names and photos are intentionally not stored."
        maxWidthClass="max-w-xl"
      >
        <div className="space-y-4">
          <div className="p-3.5 rounded-2xl bg-[var(--surface-subtle)] flex items-start gap-3 text-xs text-[var(--text-secondary)]">
            <FileSpreadsheet className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-[var(--text-primary)]">Example CSV format:</p>
              <pre className="font-mono-num mt-1 text-[11px] opacity-85">
{`26MCA001, Aarav Rao, A, aarav@msruas.ac.in, +91 9845000001
26MCA041, Priya Shetty, B, priya@msruas.ac.in, +91 9845000041`}
              </pre>
            </div>
          </div>

          <input
            type="file"
            accept=".csv,.txt,.xls,.xlsx"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              try {
                if (/\.csv$/i.test(file.name)) {
                  setCsvText(await file.text());
                  return;
                }
                const sectionHint = /(?:-|\b)B(?:\s|\.|$)/i.test(file.name) ? 'B' : 'A';
                const workbook = XLSX.read(await file.arrayBuffer(), { type: 'array' });
                const rows: string[] = [];
                for (const sheetName of workbook.SheetNames) {
                  const matrix = XLSX.utils.sheet_to_json<(string | number)[]>(workbook.Sheets[sheetName], {
                    header: 1,
                    defval: ''
                  });
                  const sheetSection = /\bB\b/i.test(sheetName) ? 'B' : /\bA\b/i.test(sheetName) ? 'A' : sectionHint;
                  for (const row of matrix) {
                    for (const value of row) {
                      const candidate = String(value ?? '').trim().toUpperCase();
                      if (/^[A-Z0-9_-]{4,24}$/.test(candidate) && /\d/.test(candidate)) {
                        rows.push(`${candidate},,${sheetSection}`);
                        break;
                      }
                    }
                  }
                }
                setCsvText(rows.join('\n'));
                notify('success', 'Workbook Loaded', `${rows.length} register numbers parsed from ${file.name}`);
              } catch (err: any) {
                notify('error', 'Workbook could not be read', err.message);
              }
            }}
            className="block w-full text-xs text-[var(--text-muted)] file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-plum-100 file:text-plum-900 hover:file:bg-plum-200 cursor-pointer"
          />

          <textarea
            rows={7}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            placeholder="Paste CSV rows here…"
            className="w-full p-3.5 rounded-2xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] text-xs font-mono-num focus:outline-none focus:ring-2 focus:ring-ruas-vermilion/40"
          />

          <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
            <input
              type="checkbox"
              checked={replaceAll}
              onChange={(e) => setReplaceAll(e.target.checked)}
              className="rounded accent-rose-600"
            />
            Replace all existing students in <strong>{batch.short_name}</strong> (clears their previous attendance records)
          </label>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={() => setImportOpen(false)}
              className="px-4 py-2 rounded-xl text-xs font-bold text-[var(--text-muted)] hover:bg-[var(--surface-subtle)] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleBulkImport}
              className="ruas-gradient px-5 py-2.5 rounded-xl text-xs font-bold text-white shadow-lg cursor-pointer"
            >
              Import Students
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
