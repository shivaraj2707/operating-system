import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { api } from './api';
import type { AttendanceSession, Batch, CollegeData, DashboardSummary, PageKey } from './types';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { StudentModal } from './components/StudentModal';
import { ToastStack, type ToastItem } from './components/Toast';
import { DashboardPage } from './pages/DashboardPage';
import { TakeAttendancePage } from './pages/TakeAttendancePage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { StudentsPage } from './pages/StudentsPage';
import { SubjectsPage } from './pages/SubjectsPage';
import { HistoryPage } from './pages/HistoryPage';

export function App() {
  const [dark, setDark] = useState(() => {
    try {
      return localStorage.getItem('ruas-theme') === 'dark';
    } catch {
      return false;
    }
  });
  const [activePage, setActivePage] = useState<PageKey>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [college, setCollege] = useState<CollegeData | null>(null);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [bootError, setBootError] = useState<string | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [authUser, setAuthUser] = useState<{ displayName: string; username: string; role: string; subjectId: number | null } | null>(null);
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginBusy, setLoginBusy] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [registerName, setRegisterName] = useState('');
  const [registerRole, setRegisterRole] = useState<'admin' | 'faculty'>('faculty');
  const [registerSubjectId, setRegisterSubjectId] = useState<number | null>(null);
  const [needsAdminSetup, setNeedsAdminSetup] = useState(false);
  const [registerSubjects, setRegisterSubjects] = useState<Array<{ id: number; code: string; name: string; short_name: string }>>([]);

  // Quick navigation presets into TakeAttendancePage
  const [attPreset, setAttPreset] = useState<{
    subjectId: number | null;
    section: 'A' | 'B';
    date?: string | null;
    slot?: string | null;
  }>({ subjectId: null, section: 'A' });

  // Student dossier modal
  const [dossierStudentId, setDossierStudentId] = useState<number | null>(null);

  // Toasts
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const notify = useCallback((type: 'success' | 'error' | 'info', title: string, message?: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, type, title, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    try {
      localStorage.setItem('ruas-theme', dark ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [dark]);

  const loadMeta = useCallback(async () => {
    const [collegeRes, metaRes] = await Promise.all([api.getCollege(), api.getMeta()]);
    setCollege(collegeRes);
    setBatches(metaRes.batches);
  }, []);

  useEffect(() => {
    api.getRegisterInfo()
      .then((info) => {
        setNeedsAdminSetup(info.needsAdminSetup);
        setRegisterSubjects(info.subjects);
      })
      .catch(() => {});

    api.getAuthStatus()
      .then(async (status) => {
        setAuthenticated(status.authenticated);
        setAuthUser(status.user ? { displayName: status.user.displayName, username: status.user.username, role: status.user.role, subjectId: status.user.subjectId } : null);
        if (status.authenticated) {
          await loadMeta();
        }
      })
      .catch((err) => setBootError(err.message || 'Unable to reach backend API'))
      .finally(() => setAuthChecked(true));
  }, [loadMeta]);

  const handleLogin = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoginBusy(true);
    setLoginError(null);
    try {
      const result = await api.login(loginUsername, loginPassword);
      setAuthenticated(true);
      setAuthUser({ displayName: result.user.displayName, username: result.user.username, role: result.user.role, subjectId: result.user.subjectId });
      await loadMeta();
    } catch (err: any) {
      setLoginError(err.message || 'Login failed');
    } finally {
      setLoginBusy(false);
    }
  };

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch {
      // Clear the local session state even if logout request is unavailable.
    }
    setAuthenticated(false);
    setAuthUser(null);
    setLoginPassword('');
    setLoginUsername('');
    setLoginError(null);
    setActivePage('dashboard');
  };

  const handleRegister = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoginBusy(true);
    setLoginError(null);
    try {
      const result = await api.register({
        displayName: registerName,
        username: loginUsername,
        password: loginPassword,
        role: needsAdminSetup ? 'admin' : registerRole,
        subjectId: registerRole === 'faculty' ? registerSubjectId || undefined : undefined
      });
      setAuthenticated(true);
      setAuthUser({ displayName: result.user.displayName, username: result.user.username, role: result.user.role, subjectId: result.user.subjectId });
      await loadMeta();
    } catch (err: any) {
      setLoginError(err.message || 'Registration failed');
    } finally {
      setLoginBusy(false);
    }
  };

  // Single active cohort: MCA 1st Year · Semester 1 (2026 Batch)
  const activeBatch = useMemo(() => batches[0] || null, [batches]);
  const activeSemester = useMemo(() => activeBatch?.semesters[0] || null, [activeBatch]);

  const refreshSummary = useCallback(async () => {
    if (!activeBatch || !activeSemester) return;
    try {
      const data = await api.getDashboardSummary(activeBatch.id, activeSemester.id);
      setSummary(data);
    } catch (err: any) {
      notify('error', 'Failed to refresh dashboard', err.message);
    }
  }, [activeBatch, activeSemester, notify]);

  useEffect(() => {
    refreshSummary();
  }, [refreshSummary]);

  const handleQuickTakeAttendance = (subjectId: number, section: 'A' | 'B') => {
    setAttPreset({ subjectId, section, date: null, slot: null });
    setActivePage('attendance');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleEditSession = (session: AttendanceSession) => {
    setAttPreset({
      subjectId: session.subject_id,
      section: session.section,
      date: session.session_date,
      slot: session.slot
    });
    setActivePage('attendance');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDataChanged = async () => {
    await loadMeta();
    await refreshSummary();
  };

  const handleCopy = (text: string, label: string) => {
    navigator.clipboard?.writeText(text).then(
      () => notify('success', `Copied ${label}`, text),
      () => notify('info', label, text)
    );
  };

  const handleResetDemo = async () => {
    if (
      !window.confirm(
        'Reset database back to the initial MCA 1st Year · Semester 1 sample dataset (Section A: 40, Section B: 43, Total: 83)?'
      )
    ) {
      return;
    }
    try {
      await api.resetDemo();
      await loadMeta();
      await refreshSummary();
      notify('success', 'Sample Data Restored', 'MCA 1st Year · Semester 1 (83 students, 6 subjects) re-seeded.');
    } catch (err: any) {
      notify('error', 'Reset failed', err.message);
    }
  };

  if (!authChecked) {
    return <div className="min-h-screen flex items-center justify-center text-sm text-[var(--text-muted)]">Loading...</div>;
  }

  if (bootError) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="glass-elevated rounded-3xl p-8 max-w-md text-center space-y-3">
          <img src="/assets/ruas-logo.png" alt="RUAS" className="w-14 h-14 mx-auto object-contain" />
          <h1 className="font-display font-bold text-xl">Backend Server Offline</h1>
          <p className="text-sm text-[var(--text-muted)]">{bootError}</p>
          <p className="text-xs font-mono-num bg-[var(--surface-subtle)] p-3 rounded-xl">
            Run: npm start
          </p>
        </div>
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <form onSubmit={authMode === 'login' ? handleLogin : handleRegister} className="glass-elevated rounded-3xl p-8 w-full max-w-md space-y-5">
          <div className="text-center space-y-2">
            <img src="/assets/ruas-logo.png" alt="RUAS" className="w-14 h-14 mx-auto object-contain" />
            <h1 className="font-display font-bold text-xl">{authMode === 'login' ? 'Faculty Login' : 'Register New Account'}</h1>
            <p className="text-sm text-[var(--text-muted)]">{authMode === 'login' ? 'Enter your username and password to access the application.' : 'Create a faculty account with a secure password.'}</p>
          </div>
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[var(--surface-subtle)]">
            <button type="button" onClick={() => { setAuthMode('login'); setLoginError(null); }} className={`py-2 rounded-lg text-xs font-bold ${authMode === 'login' ? 'ruas-gradient text-white' : 'text-[var(--text-muted)]'}`}>Sign In</button>
            <button type="button" onClick={() => { setAuthMode('register'); setLoginError(null); }} className={`py-2 rounded-lg text-xs font-bold ${authMode === 'register' ? 'ruas-gradient text-white' : 'text-[var(--text-muted)]'}`}>Register</button>
          </div>
          {authMode === 'register' && (
            <label className="block space-y-1 text-sm">
              <span className="font-semibold">Full Name</span>
              <input value={registerName} onChange={(event) => setRegisterName(event.target.value)} className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-solid)] px-3 py-2.5 outline-none focus:ring-2 focus:ring-ruas-crimson/30" autoComplete="name" required />
            </label>
          )}
          <label className="block space-y-1 text-sm">
            <span className="font-semibold">Username</span>
            <input
              value={loginUsername}
              onChange={(event) => setLoginUsername(event.target.value)}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-solid)] px-3 py-2.5 outline-none focus:ring-2 focus:ring-ruas-crimson/30"
              autoComplete="username"
              required
            />
          </label>
          <label className="block space-y-1 text-sm">
            <span className="font-semibold">Password</span>
            <input
              type="password"
              value={loginPassword}
              onChange={(event) => setLoginPassword(event.target.value)}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-solid)] px-3 py-2.5 outline-none focus:ring-2 focus:ring-ruas-crimson/30"
              autoComplete="current-password"
              required
            />
          </label>
          {authMode === 'register' && (
            <label className="block space-y-1 text-sm">
              <span className="font-semibold">Assigned Subject</span>
              <select value={registerSubjectId || ''} onChange={(event) => setRegisterSubjectId(Number(event.target.value) || null)} className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-solid)] px-3 py-2.5" required>
                <option value="">Select subject</option>
                {registerSubjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.code} · {subject.name}</option>)}
              </select>
            </label>
          )}
          {authMode === 'register' && <p className="text-xs text-[var(--text-muted)]">Password: 8+ characters, 1 capital letter, 1 number, 1 special symbol.</p>}
          {loginError && <p className="text-sm text-red-600 text-center">{loginError}</p>}
          <button
            type="submit"
            disabled={loginBusy}
            className="w-full rounded-xl ruas-gradient px-4 py-3 text-sm font-bold text-white disabled:opacity-60"
          >
            {loginBusy ? (authMode === 'login' ? 'Signing in...' : 'Creating account...') : (authMode === 'login' ? 'Sign in' : 'Create Account')}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex">
      <Sidebar
        activePage={activePage}
        onNavigate={(p) => {
          setActivePage(p);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        activeBatch={activeBatch}
        activeSemester={activeSemester}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onResetDemo={handleResetDemo}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          activeBatch={activeBatch}
          activeSemester={activeSemester}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onQuickAttendance={() => {
            setAttPreset({ subjectId: null, section: 'A', date: null, slot: null });
            setActivePage('attendance');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          dark={dark}
          onToggleTheme={() => setDark((d) => !d)}
          activePage={activePage}
          onLogout={handleLogout}
        />

        <main className="flex-1 px-4 sm:px-6 lg:px-8 pt-6 max-w-[1440px] w-full mx-auto">
          {!college || !activeBatch || !activeSemester ? (
            <div className="py-32 flex flex-col items-center gap-4 text-[var(--text-muted)]">
              <img src="/assets/ruas-logo.png" alt="Loading" className="w-14 h-14 object-contain animate-float-slow" />
              <p className="text-sm font-medium">Loading RUAS Attendance System…</p>
            </div>
          ) : (
            <AnimatePresence mode="wait">
              <motion.div
                key={activePage}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              >
                {activePage === 'dashboard' && (
                  <DashboardPage
                    college={college}
                    batch={activeBatch}
                    semester={activeSemester}
                    summary={summary}
                    onNavigate={setActivePage}
                    onQuickTakeAttendance={handleQuickTakeAttendance}
                    onCopy={handleCopy}
                  />
                )}

                {activePage === 'attendance' && (
                  <TakeAttendancePage
                    batch={activeBatch}
                    semester={activeSemester}
                    initialSubjectId={attPreset.subjectId}
                    initialSection={attPreset.section}
                    initialDate={attPreset.date}
                    initialSlot={attPreset.slot}
                    onSaved={handleDataChanged}
                    onOpenStudent={setDossierStudentId}
                    notify={notify}
                  />
                )}

                {activePage === 'analytics' && (
                  <AnalyticsPage
                    batch={activeBatch}
                    semester={activeSemester}
                    onOpenStudent={setDossierStudentId}
                    notify={notify}
                  />
                )}

                {activePage === 'students' && (
                  <StudentsPage
                    batch={activeBatch}
                    semester={activeSemester}
                    onDataChanged={handleDataChanged}
                    onOpenStudent={setDossierStudentId}
                    notify={notify}
                  />
                )}

                {activePage === 'subjects' && (
                  <SubjectsPage
                    batch={activeBatch}
                    semester={activeSemester}
                    onDataChanged={handleDataChanged}
                    onQuickTakeAttendance={handleQuickTakeAttendance}
                    notify={notify}
                  />
                )}

                {activePage === 'history' && (
                  <HistoryPage
                    batch={activeBatch}
                    semester={activeSemester}
                    onEditSession={handleEditSession}
                    onDataChanged={handleDataChanged}
                    notify={notify}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          )}
        </main>
      </div>

      <StudentModal
        studentId={dossierStudentId}
        semesterId={activeSemester?.id ?? null}
        onClose={() => setDossierStudentId(null)}
      />

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

export default App;
