import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { db, runInTransaction } from './db.js';
import { seedDatabase } from './seed.js';
import { collegeData } from './collegeData.js';
import {
  checkLoginRateLimit,
  clearLoginAttempts,
  clearSessionCookie,
  createAuthSession,
  ensureDefaultAdmin,
  getSessionUser,
  getTokenFromRequest,
  hashPassword,
  validatePassword,
  logAudit,
  recordFailedLogin,
  requireAuth,
  revokeAuthSession,
  setSessionCookie,
  verifyPassword
} from './auth.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Ensure schema, default faculty account, and 79 real register numbers exist
ensureDefaultAdmin();
seedDatabase({ force: false });

const app = express();

// Security headers for every response
app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  if (req.path.startsWith('/api/') && !req.path.endsWith('/photo')) {
    res.setHeader('Cache-Control', 'no-store');
  }
  next();
});

app.use(
  cors({
    origin: true,
    credentials: true
  })
);
app.use(express.json({ limit: '10mb' }));

const PORT = Number(process.env.PORT || 4000);
const VALID_STATUSES = new Set(['P', 'A', 'L', 'E']);
const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const MAX_PHOTO_BYTES = 2.5 * 1024 * 1024; // 2.5 MB per image

function validatePhotoDataUrl(dataUrl) {
  if (typeof dataUrl !== 'string') {
    return { ok: false, error: 'Photo must be a valid base64 data URL.' };
  }
  const match = dataUrl.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    return { ok: false, error: 'Only JPEG, PNG, or WEBP images are allowed.' };
  }
  const rawMime = match[1] === 'image/jpg' ? 'image/jpeg' : match[1];
  if (!ALLOWED_IMAGE_MIMES.has(rawMime)) {
    return { ok: false, error: 'Unsupported image format.' };
  }
  const base64 = match[2];
  const approxBytes = Math.floor((base64.length * 3) / 4);
  if (approxBytes === 0 || approxBytes > MAX_PHOTO_BYTES) {
    return { ok: false, error: 'Image size must be under 2.5 MB.' };
  }
  // Verify magic bytes so non-image payloads cannot spoof extension
  const header = Buffer.from(base64.slice(0, 24), 'base64');
  const isJpeg = header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff;
  const isPng = header[0] === 0x89 && header[1] === 0x50 && header[2] === 0x4e && header[3] === 0x47;
  const isWebp =
    header.subarray(0, 4).toString('ascii') === 'RIFF' &&
    header.subarray(8, 12).toString('ascii') === 'WEBP';
  if (!isJpeg && !isPng && !isWebp) {
    return { ok: false, error: 'File content does not match a valid image header.' };
  }
  return {
    ok: true,
    mime: isPng ? 'image/png' : isWebp ? 'image/webp' : 'image/jpeg',
    base64
  };
}

function computeStats({ P = 0, A = 0, L = 0, E = 0 }) {
  const attended = P + L;
  const effectiveTotal = P + A + L; // Excused / OD excluded from denominator
  const totalSessions = P + A + L + E;
  const percentage = effectiveTotal > 0 ? Number(((attended / effectiveTotal) * 100).toFixed(1)) : null;

  let classesNeededFor75 = 0;
  let safeToMiss = 0;
  if (effectiveTotal > 0) {
    if (attended / effectiveTotal < 0.75) {
      classesNeededFor75 = Math.max(0, Math.ceil(3 * effectiveTotal - 4 * attended));
    } else {
      safeToMiss = Math.max(0, Math.floor((4 * attended - 3 * effectiveTotal) / 3));
    }
  }

  const standing =
    percentage === null
      ? 'no-data'
      : percentage >= 85
      ? 'safe'
      : percentage >= 75
      ? 'eligible'
      : 'shortage';

  return {
    P,
    A,
    L,
    E,
    attended,
    effectiveTotal,
    totalSessions,
    percentage,
    classesNeededFor75,
    safeToMiss,
    standing
  };
}

function csvCell(value) {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replaceAll('"', '""')}"`;
  }
  return str;
}

function studentPhotoUrl(student) {
  if (!student.has_photo) return null;
  const v = student.photo_updated_at ? encodeURIComponent(student.photo_updated_at) : '1';
  return `/api/students/${student.id}/photo?v=${v}`;
}

function formatStudentPublic(row) {
  return {
    id: row.id,
    batch_id: row.batch_id,
    reg_no: row.reg_no,
    section: row.section,
    has_photo: Boolean(row.has_photo),
    photo_url: studentPhotoUrl(row),
    photo_updated_at: row.photo_updated_at || null
  };
}

function buildAnalytics(batchId, semesterId, sectionFilter = 'ALL') {
  const sec = sectionFilter === 'A' || sectionFilter === 'B' ? sectionFilter : 'ALL';

  const subjects = db
    .prepare(
      `SELECT id, semester_id, code, name, short_name, faculty, credits, accent_color, target_classes
       FROM subjects
       WHERE semester_id = ?
       ORDER BY code ASC`
    )
    .all(semesterId);

  const studentSql =
    sec === 'ALL'
      ? `SELECT id, batch_id, reg_no, section, has_photo, photo_updated_at FROM students WHERE batch_id = ? ORDER BY section ASC, reg_no ASC`
      : `SELECT id, batch_id, reg_no, section, has_photo, photo_updated_at FROM students WHERE batch_id = ? AND section = ? ORDER BY reg_no ASC`;

  const students = (sec === 'ALL'
    ? db.prepare(studentSql).all(batchId)
    : db.prepare(studentSql).all(batchId, sec)
  ).map(formatStudentPublic);

  const rawCounts = db
    .prepare(
      `SELECT
         r.student_id,
         s.subject_id,
         SUM(CASE WHEN r.status = 'P' THEN 1 ELSE 0 END) AS P,
         SUM(CASE WHEN r.status = 'A' THEN 1 ELSE 0 END) AS A,
         SUM(CASE WHEN r.status = 'L' THEN 1 ELSE 0 END) AS L,
         SUM(CASE WHEN r.status = 'E' THEN 1 ELSE 0 END) AS E
       FROM attendance_records r
       INNER JOIN attendance_sessions s ON s.id = r.session_id
       WHERE s.batch_id = ? AND s.semester_id = ?
       GROUP BY r.student_id, s.subject_id`
    )
    .all(batchId, semesterId);

  const cellMap = new Map();
  for (const row of rawCounts) {
    cellMap.set(`${row.student_id}:${row.subject_id}`, {
      P: Number(row.P || 0),
      A: Number(row.A || 0),
      L: Number(row.L || 0),
      E: Number(row.E || 0)
    });
  }

  const sessionCountRows = db
    .prepare(
      `SELECT subject_id, section, COUNT(*) AS sessions
       FROM attendance_sessions
       WHERE batch_id = ? AND semester_id = ?
       GROUP BY subject_id, section`
    )
    .all(batchId, semesterId);

  const sessionsBySubSec = new Map();
  for (const row of sessionCountRows) {
    sessionsBySubSec.set(`${row.subject_id}:${row.section}`, Number(row.sessions || 0));
  }

  const allStudentsForCompare = db
    .prepare(`SELECT id, section FROM students WHERE batch_id = ?`)
    .all(batchId);

  const subjectSummaries = subjects.map((sub) => {
    const totals = { A: { P: 0, A: 0, L: 0, E: 0 }, B: { P: 0, A: 0, L: 0, E: 0 } };
    for (const st of allStudentsForCompare) {
      const c = cellMap.get(`${st.id}:${sub.id}`);
      if (c) {
        totals[st.section].P += c.P;
        totals[st.section].A += c.A;
        totals[st.section].L += c.L;
        totals[st.section].E += c.E;
      }
    }
    const combinedCounts =
      sec === 'A'
        ? totals.A
        : sec === 'B'
        ? totals.B
        : {
            P: totals.A.P + totals.B.P,
            A: totals.A.A + totals.B.A,
            L: totals.A.L + totals.B.L,
            E: totals.A.E + totals.B.E
          };

    const sessionsA = sessionsBySubSec.get(`${sub.id}:A`) || 0;
    const sessionsB = sessionsBySubSec.get(`${sub.id}:B`) || 0;

    return {
      ...sub,
      sessionsA,
      sessionsB,
      sessionsTotal: sec === 'A' ? sessionsA : sec === 'B' ? sessionsB : sessionsA + sessionsB,
      sectionA: computeStats(totals.A),
      sectionB: computeStats(totals.B),
      overall: computeStats(combinedCounts)
    };
  });

  const distribution = { safe: 0, eligible: 0, shortage: 0, noData: 0 };
  const overallTotals = { P: 0, A: 0, L: 0, E: 0 };
  const sectionTotals = {
    A: { P: 0, A: 0, L: 0, E: 0, studentCount: 0, shortageCount: 0 },
    B: { P: 0, A: 0, L: 0, E: 0, studentCount: 0, shortageCount: 0 }
  };

  for (const st of allStudentsForCompare) {
    sectionTotals[st.section].studentCount += 1;
    let stP = 0, stA = 0, stL = 0, stE = 0;
    for (const sub of subjects) {
      const c = cellMap.get(`${st.id}:${sub.id}`);
      if (c) {
        stP += c.P;
        stA += c.A;
        stL += c.L;
        stE += c.E;
      }
    }
    sectionTotals[st.section].P += stP;
    sectionTotals[st.section].A += stA;
    sectionTotals[st.section].L += stL;
    sectionTotals[st.section].E += stE;
    if (computeStats({ P: stP, A: stA, L: stL, E: stE }).standing === 'shortage') {
      sectionTotals[st.section].shortageCount += 1;
    }
  }

  const studentRows = students.map((student) => {
    let totalP = 0, totalA = 0, totalL = 0, totalE = 0;
    const perSubject = {};

    for (const sub of subjects) {
      const c = cellMap.get(`${student.id}:${sub.id}`) || { P: 0, A: 0, L: 0, E: 0 };
      totalP += c.P;
      totalA += c.A;
      totalL += c.L;
      totalE += c.E;
      perSubject[sub.id] = computeStats(c);
    }

    overallTotals.P += totalP;
    overallTotals.A += totalA;
    overallTotals.L += totalL;
    overallTotals.E += totalE;

    const overall = computeStats({ P: totalP, A: totalA, L: totalL, E: totalE });
    if (overall.standing === 'safe') distribution.safe += 1;
    else if (overall.standing === 'eligible') distribution.eligible += 1;
    else if (overall.standing === 'shortage') distribution.shortage += 1;
    else distribution.noData += 1;

    return { ...student, perSubject, overall };
  });

  const trendParams = sec === 'ALL' ? [batchId, semesterId] : [batchId, semesterId, sec];
  const trendSql = `
    SELECT
      s.session_date AS date,
      COUNT(DISTINCT s.id) AS sessions,
      SUM(CASE WHEN r.status = 'P' THEN 1 ELSE 0 END) AS P,
      SUM(CASE WHEN r.status = 'A' THEN 1 ELSE 0 END) AS A,
      SUM(CASE WHEN r.status = 'L' THEN 1 ELSE 0 END) AS L,
      SUM(CASE WHEN r.status = 'E' THEN 1 ELSE 0 END) AS E
    FROM attendance_sessions s
    LEFT JOIN attendance_records r ON r.session_id = s.id
    WHERE s.batch_id = ? AND s.semester_id = ? ${sec === 'ALL' ? '' : 'AND s.section = ?'}
    GROUP BY s.session_date
    ORDER BY s.session_date ASC
  `;

  const trend = db
    .prepare(trendSql)
    .all(...trendParams)
    .map((row) => ({
      date: row.date,
      sessions: Number(row.sessions || 0),
      ...computeStats({
        P: Number(row.P || 0),
        A: Number(row.A || 0),
        L: Number(row.L || 0),
        E: Number(row.E || 0)
      })
    }));

  const totalSessionsConducted = subjectSummaries.reduce((acc, sub) => acc + sub.sessionsTotal, 0);

  return {
    batchId,
    semesterId,
    section: sec,
    subjects: subjectSummaries,
    students: studentRows,
    distribution,
    overall: computeStats(overallTotals),
    totalSessionsConducted,
    sectionComparison: {
      A: {
        ...computeStats(sectionTotals.A),
        studentCount: sectionTotals.A.studentCount,
        shortageCount: sectionTotals.A.shortageCount
      },
      B: {
        ...computeStats(sectionTotals.B),
        studentCount: sectionTotals.B.studentCount,
        shortageCount: sectionTotals.B.shortageCount
      }
    },
    trend
  };
}

// ================= PUBLIC ROUTES =================

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, privacyMode: 'reg_no_and_photo_only', timestamp: new Date().toISOString() });
});

app.get('/api/college', (_req, res) => {
  // Public campus brochure details (no student PII)
  const subjects = db
    .prepare('SELECT id, code, name, short_name, faculty, credits, accent_color FROM subjects ORDER BY code ASC')
    .all();
  const counts = db
    .prepare('SELECT section, COUNT(*) AS count FROM students GROUP BY section')
    .all();
  const secA = counts.find((c) => c.section === 'A')?.count || 0;
  const secB = counts.find((c) => c.section === 'B')?.count || 0;
  res.json({
    ...collegeData,
    publicStats: {
      secA,
      secB,
      total: secA + secB,
      subjectsCount: subjects.length
    },
    publicSubjects: subjects
  });
});

app.get('/api/auth/me', (req, res) => {
  const user = getSessionUser(req);
  res.json({ authenticated: Boolean(user), user });
});

app.post('/api/auth/login', (req, res) => {
  const ip = req.ip || req.socket.remoteAddress || 'local';
  const rate = checkLoginRateLimit(ip);
  if (!rate.allowed) {
    return res.status(429).json({
      error: `Too many failed login attempts. Please retry in ${rate.retryAfterSec}s.`
    });
  }

  const { username, password } = req.body || {};
  const cleanUser = String(username || '').trim().toLowerCase();
  if (!cleanUser || !password) {
    return res.status(400).json({ error: 'Username and password are required.' });
  }

  const user = db.prepare('SELECT * FROM users WHERE LOWER(username) = ?').get(cleanUser);
  if (!user || !verifyPassword(password, user.password_hash)) {
    recordFailedLogin(ip);
    logAudit(null, cleanUser, 'LOGIN_FAILED', ip, 'Invalid credentials');
    return res.status(401).json({ error: 'Invalid faculty username or password.' });
  }

  clearLoginAttempts(ip);
  const session = createAuthSession(user.id);
  setSessionCookie(res, session.token);
  const safeUser = {
    id: user.id,
    username: user.username,
    role: user.role,
    displayName: user.display_name,
    subjectId: user.subject_id ? Number(user.subject_id) : null
  };
  logAudit(safeUser, 'LOGIN_SUCCESS', 'Faculty Vault', 'Authenticated session started');
  res.json({ authenticated: true, user: safeUser });
});

app.get('/api/auth/register-info', (_req, res) => {
  const userCount = db.prepare('SELECT COUNT(*) AS count FROM users').get().count;
  const subjects = db
    .prepare('SELECT id, code, name, short_name FROM subjects ORDER BY code ASC')
    .all();
  res.json({ needsAdminSetup: userCount === 0, subjects });
});

app.post('/api/auth/register', (req, res) => {
  const { displayName, username, password, role = 'faculty', subjectId } = req.body || {};
  const cleanName = String(displayName || '').trim();
  const cleanUser = String(username || '').trim().toLowerCase();
  if (!cleanName || !cleanUser) {
    return res.status(400).json({ error: 'Name and username are required.' });
  }
  if (!/^[A-Za-z0-9_.-]{3,32}$/.test(cleanUser)) {
    return res.status(400).json({ error: 'Username must be 3–32 characters using letters, numbers, dots, hyphen or underscore.' });
  }
  const passwordError = validatePassword(password);
  if (passwordError) return res.status(400).json({ error: passwordError });

  const userCount = db.prepare('SELECT COUNT(*) AS count FROM users').get().count;
  const requestedRole = userCount === 0 ? 'admin' : 'faculty';
  if (role === 'admin' && userCount !== 0) {
    return res.status(403).json({ error: 'A new admin account must be created by an existing admin.' });
  }

  let assignedSubject = null;
  if (requestedRole === 'faculty') {
    assignedSubject = subjectId ? db.prepare('SELECT id FROM subjects WHERE id = ?').get(Number(subjectId)) : null;
    if (!assignedSubject) return res.status(400).json({ error: 'Select a subject for this faculty account.' });
  }
  if (db.prepare('SELECT id FROM users WHERE LOWER(username) = ?').get(cleanUser)) {
    return res.status(409).json({ error: 'That username is already registered.' });
  }

  const info = db.prepare(`
    INSERT INTO users (username, password_hash, role, display_name, subject_id, approved)
    VALUES (?, ?, ?, ?, ?, 1)
  `).run(cleanUser, hashPassword(password), requestedRole, cleanName, assignedSubject?.id ?? null);
  const user = db.prepare('SELECT id, username, role, display_name, subject_id FROM users WHERE id = ?').get(Number(info.lastInsertRowid));
  const session = createAuthSession(user.id);
  setSessionCookie(res, session.token);
  const safeUser = { id: user.id, username: user.username, role: user.role, displayName: user.display_name, subjectId: user.subject_id };
  logAudit(safeUser, 'ACCOUNT_REGISTERED', cleanUser, `${requestedRole} account created`);
  res.status(201).json({ authenticated: true, user: safeUser });
});

app.post('/api/auth/logout', (req, res) => {
  const user = getSessionUser(req);
  const token = getTokenFromRequest(req);
  if (token) revokeAuthSession(token);
  clearSessionCookie(res);
  if (user) logAudit(user, 'LOGOUT', 'Faculty Vault', 'Session revoked');
  res.json({ ok: true });
});

// ================= PROTECTED ROUTES (REQUIRE FACULTY AUTH) =================

app.post('/api/auth/change-password', requireAuth, (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (!currentPassword || !newPassword) {
    return res.status(400).json({ error: 'Current and new passwords are required.' });
  }
  const passwordError = validatePassword(newPassword);
  if (passwordError) return res.status(400).json({ error: passwordError });
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (!user || !verifyPassword(currentPassword, user.password_hash)) {
    return res.status(401).json({ error: 'Current password is incorrect.' });
  }
  db.prepare(`UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?`).run(
    hashPassword(newPassword),
    user.id
  );
  // Revoke other active sessions for safety
  db.prepare('DELETE FROM auth_sessions WHERE user_id = ?').run(user.id);
  const fresh = createAuthSession(user.id);
  setSessionCookie(res, fresh.token);
  logAudit(req.user, 'PASSWORD_CHANGED', req.user.username, 'Faculty password rotated');
  res.json({ ok: true });
});

app.get('/api/audit-logs', requireAuth, (_req, res) => {
  const logs = db
    .prepare('SELECT id, username, action, target, detail, created_at FROM audit_logs ORDER BY id DESC LIMIT 40')
    .all();
  res.json({ logs });
});

app.get('/api/meta', requireAuth, (_req, res) => {
  const batches = db.prepare(`SELECT * FROM batches ORDER BY admission_year DESC, id ASC`).all();
  const semesters = db
    .prepare(
      `SELECT
         sem.*,
         (SELECT COUNT(*) FROM subjects sub WHERE sub.semester_id = sem.id) AS subject_count,
         (SELECT COUNT(*) FROM attendance_sessions sess WHERE sess.semester_id = sem.id) AS session_count
       FROM semesters sem
       ORDER BY sem.batch_id ASC, sem.sem_number ASC`
    )
    .all();

  const studentCounts = db
    .prepare(
      `SELECT batch_id, section, COUNT(*) AS count, SUM(has_photo) AS photo_count
       FROM students
       GROUP BY batch_id, section`
    )
    .all();

  const enrichedBatches = batches.map((b) => {
    const aRow = studentCounts.find((c) => c.batch_id === b.id && c.section === 'A');
    const bRow = studentCounts.find((c) => c.batch_id === b.id && c.section === 'B');
    const secA = Number(aRow?.count || 0);
    const secB = Number(bRow?.count || 0);
    const photos = Number(aRow?.photo_count || 0) + Number(bRow?.photo_count || 0);
    return {
      ...b,
      is_default: Boolean(b.is_default),
      studentCounts: { A: secA, B: secB, total: secA + secB, photosUploaded: photos },
      semesters: semesters.filter((s) => s.batch_id === b.id)
    };
  });

  res.json({ batches: enrichedBatches });
});

app.get('/api/dashboard/summary', requireAuth, (req, res) => {
  const batchId = Number(req.query.batchId);
  const semesterId = Number(req.query.semesterId);
  if (!batchId || !semesterId) {
    return res.status(400).json({ error: 'batchId and semesterId are required' });
  }
  const analytics = buildAnalytics(batchId, semesterId, 'ALL');
  res.json({
    overall: analytics.overall,
    distribution: analytics.distribution,
    totalStudents: analytics.students.length,
    totalSessionsConducted: analytics.totalSessionsConducted,
    sectionComparison: analytics.sectionComparison,
    subjects: analytics.subjects
  });
});

// Subjects CRUD
app.get('/api/subjects', requireAuth, (req, res) => {
  const semesterId = Number(req.query.semesterId);
  if (!semesterId) return res.status(400).json({ error: 'semesterId is required' });
  const sem = db.prepare('SELECT batch_id FROM semesters WHERE id = ?').get(semesterId);
  if (!sem) return res.status(404).json({ error: 'Semester not found' });
  const analytics = buildAnalytics(sem.batch_id, semesterId, 'ALL');
  const subjects = req.user.role === 'faculty' && req.user.subjectId
    ? analytics.subjects.filter((subject) => subject.id === req.user.subjectId)
    : analytics.subjects;
  res.json({ subjects });
});

app.post('/api/subjects', requireAuth, (req, res) => {
  const { semesterId, code, name, shortName, faculty, credits, accentColor, targetClasses } = req.body || {};
  if (!semesterId || !code?.trim() || !name?.trim()) {
    return res.status(400).json({ error: 'semesterId, code, and name are required' });
  }
  const cleanCode = code.trim().toUpperCase();
  const cleanShort = (shortName?.trim() || cleanCode).toUpperCase();
  try {
    const info = db
      .prepare(
        `INSERT INTO subjects (semester_id, code, name, short_name, faculty, credits, accent_color, target_classes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        Number(semesterId),
        cleanCode,
        name.trim(),
        cleanShort,
        faculty?.trim() || 'Faculty TBA',
        Number(credits || 4),
        accentColor || '#6D28D9',
        Number(targetClasses || 45)
      );
    const subject = db.prepare('SELECT * FROM subjects WHERE id = ?').get(Number(info.lastInsertRowid));
    logAudit(req.user, 'SUBJECT_CREATED', cleanCode, name.trim());
    res.status(201).json({ subject });
  } catch (err) {
    if (String(err.message).includes('UNIQUE')) {
      return res.status(409).json({ error: `Subject code ${cleanCode} already exists.` });
    }
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/subjects/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const { code, name, shortName, faculty, credits, accentColor, targetClasses } = req.body || {};
  const existing = db.prepare('SELECT * FROM subjects WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Subject not found' });
  try {
    db.prepare(
      `UPDATE subjects
       SET code = ?, name = ?, short_name = ?, faculty = ?, credits = ?, accent_color = ?, target_classes = ?
       WHERE id = ?`
    ).run(
      (code?.trim() || existing.code).toUpperCase(),
      name?.trim() || existing.name,
      (shortName?.trim() || existing.short_name).toUpperCase(),
      faculty?.trim() || existing.faculty,
      credits !== undefined ? Number(credits) : existing.credits,
      accentColor || existing.accent_color,
      targetClasses !== undefined ? Number(targetClasses) : existing.target_classes,
      id
    );
    const subject = db.prepare('SELECT * FROM subjects WHERE id = ?').get(id);
    logAudit(req.user, 'SUBJECT_UPDATED', subject.code, subject.name);
    res.json({ subject });
  } catch (err) {
    if (String(err.message).includes('UNIQUE')) {
      return res.status(409).json({ error: 'Subject code already exists.' });
    }
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/subjects/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT code, name FROM subjects WHERE id = ?').get(id);
  const info = db.prepare('DELETE FROM subjects WHERE id = ?').run(id);
  if (!info.changes) return res.status(404).json({ error: 'Subject not found' });
  logAudit(req.user, 'SUBJECT_DELETED', existing?.code || String(id), existing?.name || '');
  res.json({ deleted: true });
});

// Privacy-First Students (ONLY Register Number + Section + Protected Photo)
app.get('/api/students', requireAuth, (req, res) => {
  const batchId = Number(req.query.batchId);
  const semesterId = req.query.semesterId ? Number(req.query.semesterId) : null;
  const section = req.query.section === 'A' || req.query.section === 'B' ? req.query.section : 'ALL';
  const search = String(req.query.search || '').trim().toLowerCase();

  if (!batchId) return res.status(400).json({ error: 'batchId is required' });

  let list;
  if (semesterId) {
    const analytics = buildAnalytics(batchId, semesterId, section);
    list = analytics.students;
  } else {
    const sql =
      section === 'ALL'
        ? `SELECT id, batch_id, reg_no, section, has_photo, photo_updated_at FROM students WHERE batch_id = ? ORDER BY section ASC, reg_no ASC`
        : `SELECT id, batch_id, reg_no, section, has_photo, photo_updated_at FROM students WHERE batch_id = ? AND section = ? ORDER BY reg_no ASC`;
    list = (section === 'ALL' ? db.prepare(sql).all(batchId) : db.prepare(sql).all(batchId, section)).map(
      formatStudentPublic
    );
  }

  if (search) {
    list = list.filter((s) => s.reg_no.toLowerCase().includes(search));
  }

  res.json({ students: list });
});

// Protected Student Photo Serving
app.get('/api/students/:id/photo', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const row = db
    .prepare('SELECT photo_mime, photo_data FROM students WHERE id = ? AND has_photo = 1')
    .get(id);
  if (!row || !row.photo_data || !row.photo_mime) {
    return res.status(404).end();
  }
  const buffer = Buffer.from(row.photo_data, 'base64');
  res.setHeader('Content-Type', row.photo_mime);
  res.setHeader('Cache-Control', 'private, max-age=3600');
  res.send(buffer);
});

app.put('/api/students/:id/photo', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const student = db.prepare('SELECT id, reg_no FROM students WHERE id = ?').get(id);
  if (!student) return res.status(404).json({ error: 'Student not found.' });

  const validation = validatePhotoDataUrl(req.body?.dataUrl);
  if (!validation.ok) {
    return res.status(400).json({ error: validation.error });
  }

  const now = new Date().toISOString();
  db.prepare(
    `UPDATE students SET has_photo = 1, photo_mime = ?, photo_data = ?, photo_updated_at = ? WHERE id = ?`
  ).run(validation.mime, validation.base64, now, id);

  logAudit(req.user, 'PHOTO_UPLOADED', student.reg_no, validation.mime);
  const updated = db
    .prepare('SELECT id, batch_id, reg_no, section, has_photo, photo_updated_at FROM students WHERE id = ?')
    .get(id);
  res.json({ student: formatStudentPublic(updated) });
});

app.delete('/api/students/:id/photo', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const student = db.prepare('SELECT id, reg_no FROM students WHERE id = ?').get(id);
  if (!student) return res.status(404).json({ error: 'Student not found.' });
  db.prepare(
    `UPDATE students SET has_photo = 0, photo_mime = NULL, photo_data = NULL, photo_updated_at = NULL WHERE id = ?`
  ).run(id);
  logAudit(req.user, 'PHOTO_REMOVED', student.reg_no, '');
  res.json({ ok: true });
});

// Bulk Photo Upload matched by filename == register number (e.g., 26ETCA172001.jpg)
app.post('/api/students/photos/bulk', requireAuth, (req, res) => {
  const items = req.body?.photos;
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'No photos provided.' });
  }

  let matched = 0;
  const unmatched = [];
  const invalid = [];

  runInTransaction(() => {
    const find = db.prepare('SELECT id, reg_no FROM students WHERE UPPER(reg_no) = ?');
    const update = db.prepare(
      'UPDATE students SET has_photo = 1, photo_mime = ?, photo_data = ?, photo_updated_at = ? WHERE id = ?'
    );
    const now = new Date().toISOString();

    for (const item of items) {
      const rawName = String(item.fileName || item.regNo || '').trim();
      const regCandidate = rawName.replace(/\.[^/.]+$/, '').trim().toUpperCase();
      const student = find.get(regCandidate);
      if (!student) {
        unmatched.push(rawName || '(unknown)');
        continue;
      }
      const validation = validatePhotoDataUrl(item.dataUrl);
      if (!validation.ok) {
        invalid.push(`${rawName}: ${validation.error}`);
        continue;
      }
      update.run(validation.mime, validation.base64, now, student.id);
      matched += 1;
    }
  });

  logAudit(req.user, 'BULK_PHOTOS_UPLOADED', `${matched} matched`, `${unmatched.length} unmatched`);
  res.json({ matched, unmatched, invalid });
});

app.post('/api/students', requireAuth, (req, res) => {
  const { batchId, regNo, section, photoDataUrl } = req.body || {};
  if (!batchId || !regNo?.trim() || !['A', 'B'].includes(section)) {
    return res.status(400).json({ error: 'batchId, regNo, and valid section (A or B) are required.' });
  }
  const cleanReg = regNo.trim().toUpperCase();
  if (!/^[A-Z0-9_-]{4,24}$/.test(cleanReg)) {
    return res.status(400).json({ error: 'Register number must be 4–24 alphanumeric characters.' });
  }

  let photoMime = null;
  let photoBase64 = null;
  let hasPhoto = 0;
  let photoUpdatedAt = null;
  if (photoDataUrl) {
    const validation = validatePhotoDataUrl(photoDataUrl);
    if (!validation.ok) return res.status(400).json({ error: validation.error });
    hasPhoto = 1;
    photoMime = validation.mime;
    photoBase64 = validation.base64;
    photoUpdatedAt = new Date().toISOString();
  }

  try {
    const info = db
      .prepare(
        `INSERT INTO students (batch_id, reg_no, section, has_photo, photo_mime, photo_data, photo_updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(Number(batchId), cleanReg, section, hasPhoto, photoMime, photoBase64, photoUpdatedAt);
    const created = db
      .prepare('SELECT id, batch_id, reg_no, section, has_photo, photo_updated_at FROM students WHERE id = ?')
      .get(Number(info.lastInsertRowid));
    logAudit(req.user, 'STUDENT_ADDED', cleanReg, `Section ${section}`);
    res.status(201).json({ student: formatStudentPublic(created) });
  } catch (err) {
    if (String(err.message).includes('UNIQUE')) {
      return res.status(409).json({ error: `Register number ${cleanReg} already exists.` });
    }
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/students/bulk', requireAuth, (req, res) => {
  const { batchId, students, replaceExisting = false } = req.body || {};
  if (!batchId || !Array.isArray(students) || students.length === 0) {
    return res.status(400).json({ error: 'batchId and non-empty students array are required.' });
  }

  let added = 0;
  let updated = 0;
  const errors = [];

  runInTransaction(() => {
    if (replaceExisting) {
      db.prepare('DELETE FROM students WHERE batch_id = ?').run(Number(batchId));
    }
    const upsert = db.prepare(`
      INSERT INTO students (batch_id, reg_no, section)
      VALUES (?, ?, ?)
      ON CONFLICT(reg_no) DO UPDATE SET section = excluded.section
      WHERE students.batch_id = excluded.batch_id
    `);
    const findExisting = db.prepare('SELECT id, batch_id FROM students WHERE reg_no = ?');

    for (const row of students) {
      const regNo = String(row.reg_no || row.regNo || '').trim().toUpperCase();
      const section = String(row.section || 'A').trim().toUpperCase();
      if (!regNo || !/^[A-Z0-9_-]{4,24}$/.test(regNo) || !['A', 'B'].includes(section)) {
        errors.push(`Skipped invalid row: ${regNo || '(no reg)'}`);
        continue;
      }
      const existing = findExisting.get(regNo);
      if (existing && existing.batch_id !== Number(batchId)) {
        errors.push(`Register number ${regNo} belongs to another batch.`);
        continue;
      }
      upsert.run(Number(batchId), regNo, section);
      if (existing) updated += 1;
      else added += 1;
    }
  });

  logAudit(req.user, 'STUDENTS_BULK_IMPORT', `${added} added`, `${updated} updated`);
  res.json({ added, updated, errors });
});

app.put('/api/students/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const { regNo, section } = req.body || {};
  const existing = db.prepare('SELECT * FROM students WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Student not found' });
  const nextReg = (regNo?.trim() || existing.reg_no).toUpperCase();
  const nextSection = section && ['A', 'B'].includes(section) ? section : existing.section;
  try {
    db.prepare(`UPDATE students SET reg_no = ?, section = ? WHERE id = ?`).run(nextReg, nextSection, id);
    const updated = db
      .prepare('SELECT id, batch_id, reg_no, section, has_photo, photo_updated_at FROM students WHERE id = ?')
      .get(id);
    logAudit(req.user, 'STUDENT_UPDATED', nextReg, `Section ${nextSection}`);
    res.json({ student: formatStudentPublic(updated) });
  } catch (err) {
    if (String(err.message).includes('UNIQUE')) {
      return res.status(409).json({ error: 'Register number already exists.' });
    }
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/students/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT reg_no FROM students WHERE id = ?').get(id);
  const info = db.prepare('DELETE FROM students WHERE id = ?').run(id);
  if (!info.changes) return res.status(404).json({ error: 'Student not found' });
  logAudit(req.user, 'STUDENT_DELETED', existing?.reg_no || String(id), '');
  res.json({ deleted: true });
});

app.get('/api/students/:id/report', requireAuth, (req, res) => {
  const studentId = Number(req.params.id);
  const studentRow = db
    .prepare(
      `SELECT st.id, st.batch_id, st.reg_no, st.section, st.has_photo, st.photo_updated_at,
              b.name AS batch_name, b.year_label, b.current_semester
       FROM students st
       INNER JOIN batches b ON b.id = st.batch_id
       WHERE st.id = ?`
    )
    .get(studentId);
  if (!studentRow) return res.status(404).json({ error: 'Student not found' });

  let semesterId = req.query.semesterId ? Number(req.query.semesterId) : null;
  if (!semesterId) {
    const semRow = db
      .prepare('SELECT id FROM semesters WHERE batch_id = ? AND sem_number = ?')
      .get(studentRow.batch_id, studentRow.current_semester);
    semesterId = semRow?.id;
  }

  const subjects = db
    .prepare('SELECT * FROM subjects WHERE semester_id = ? ORDER BY code ASC')
    .all(semesterId);

  const subCounts = db
    .prepare(
      `SELECT
         s.subject_id,
         SUM(CASE WHEN r.status = 'P' THEN 1 ELSE 0 END) AS P,
         SUM(CASE WHEN r.status = 'A' THEN 1 ELSE 0 END) AS A,
         SUM(CASE WHEN r.status = 'L' THEN 1 ELSE 0 END) AS L,
         SUM(CASE WHEN r.status = 'E' THEN 1 ELSE 0 END) AS E
       FROM attendance_records r
       INNER JOIN attendance_sessions s ON s.id = r.session_id
       WHERE r.student_id = ? AND s.semester_id = ?
       GROUP BY s.subject_id`
    )
    .all(studentId, semesterId);

  const map = new Map(subCounts.map((row) => [row.subject_id, row]));
  let totalP = 0, totalA = 0, totalL = 0, totalE = 0;

  const subjectBreakdown = subjects.map((sub) => {
    const row = map.get(sub.id) || { P: 0, A: 0, L: 0, E: 0 };
    const counts = { P: Number(row.P || 0), A: Number(row.A || 0), L: Number(row.L || 0), E: Number(row.E || 0) };
    totalP += counts.P;
    totalA += counts.A;
    totalL += counts.L;
    totalE += counts.E;
    return { ...sub, stats: computeStats(counts) };
  });

  const recentHistory = db
    .prepare(
      `SELECT
         s.id AS session_id, s.session_date, s.slot, s.topic,
         sub.code AS subject_code, sub.short_name AS subject_short_name, sub.name AS subject_name, sub.accent_color,
         r.status, r.remark
       FROM attendance_records r
       INNER JOIN attendance_sessions s ON s.id = r.session_id
       INNER JOIN subjects sub ON sub.id = s.subject_id
       WHERE r.student_id = ? AND s.semester_id = ?
       ORDER BY s.session_date DESC, s.id DESC
       LIMIT 36`
    )
    .all(studentId, semesterId);

  res.json({
    student: {
      ...formatStudentPublic(studentRow),
      batch_name: studentRow.batch_name,
      year_label: studentRow.year_label
    },
    semesterId,
    overall: computeStats({ P: totalP, A: totalA, L: totalL, E: totalE }),
    subjects: subjectBreakdown,
    recentHistory
  });
});

// Attendance Sessions
app.get('/api/sessions', requireAuth, (req, res) => {
  const batchId = Number(req.query.batchId);
  const semesterId = Number(req.query.semesterId);
  const subjectId = req.query.subjectId ? Number(req.query.subjectId) : null;
  const section = req.query.section === 'A' || req.query.section === 'B' ? req.query.section : null;
  const date = req.query.date ? String(req.query.date).trim() : null;

  if (!batchId || !semesterId) {
    return res.status(400).json({ error: 'batchId and semesterId are required' });
  }

  const conditions = ['s.batch_id = ?', 's.semester_id = ?'];
  const params = [batchId, semesterId];
  if (subjectId) {
    conditions.push('s.subject_id = ?');
    params.push(subjectId);
  }
  if (section) {
    conditions.push('s.section = ?');
    params.push(section);
  }
  if (date) {
    conditions.push('s.session_date = ?');
    params.push(date);
  }

  const sessions = db
    .prepare(
      `SELECT
         s.*,
         sub.code AS subject_code, sub.name AS subject_name, sub.short_name AS subject_short_name,
         sub.faculty AS subject_faculty, sub.accent_color,
         SUM(CASE WHEN r.status = 'P' THEN 1 ELSE 0 END) AS P,
         SUM(CASE WHEN r.status = 'A' THEN 1 ELSE 0 END) AS A,
         SUM(CASE WHEN r.status = 'L' THEN 1 ELSE 0 END) AS L,
         SUM(CASE WHEN r.status = 'E' THEN 1 ELSE 0 END) AS E
       FROM attendance_sessions s
       INNER JOIN subjects sub ON sub.id = s.subject_id
       LEFT JOIN attendance_records r ON r.session_id = s.id
       WHERE ${conditions.join(' AND ')}
       GROUP BY s.id
       ORDER BY s.session_date DESC, s.slot DESC, s.id DESC`
    )
    .all(...params)
    .map((row) => ({
      ...row,
      stats: computeStats({
        P: Number(row.P || 0),
        A: Number(row.A || 0),
        L: Number(row.L || 0),
        E: Number(row.E || 0)
      })
    }));

  res.json({ sessions });
});

app.get('/api/sessions/lookup', requireAuth, (req, res) => {
  const subjectId = Number(req.query.subjectId);
  const section = String(req.query.section || '');
  const date = String(req.query.date || '');
  const slot = String(req.query.slot || '');

  if (!subjectId || !['A', 'B', 'ALL'].includes(section) || !date || !slot) {
    return res.status(400).json({ error: 'subjectId, section, date, and slot are required' });
  }

  const session = db
    .prepare(
      `SELECT * FROM attendance_sessions
       WHERE subject_id = ? AND section = ? AND session_date = ? AND slot = ?`
    )
    .get(subjectId, section, date, slot);

  if (!session) return res.json({ session: null, records: [] });

  const records = db
    .prepare(`SELECT student_id, status, remark FROM attendance_records WHERE session_id = ?`)
    .all(session.id);

  res.json({ session, records });
});

app.get('/api/sessions/previous', requireAuth, (req, res) => {
  const subjectId = Number(req.query.subjectId);
  const section = String(req.query.section || '');
  const beforeDate = req.query.beforeDate ? String(req.query.beforeDate) : null;

  if (!subjectId || !['A', 'B', 'ALL'].includes(section)) {
    return res.status(400).json({ error: 'subjectId and section are required' });
  }

  const session = beforeDate
    ? db
        .prepare(
          `SELECT * FROM attendance_sessions
           WHERE subject_id = ? AND section = ? AND session_date <= ?
           ORDER BY session_date DESC, id DESC LIMIT 1`
        )
        .get(subjectId, section, beforeDate)
    : db
        .prepare(
          `SELECT * FROM attendance_sessions
           WHERE subject_id = ? AND section = ?
           ORDER BY session_date DESC, id DESC LIMIT 1`
        )
        .get(subjectId, section);

  if (!session) return res.json({ session: null, records: [] });

  const records = db
    .prepare(`SELECT student_id, status, remark FROM attendance_records WHERE session_id = ?`)
    .all(session.id);

  res.json({ session, records });
});

app.post('/api/sessions', requireAuth, (req, res) => {
  const { batchId, semesterId, subjectId, section, date, slot, topic = '', notes = '', records } = req.body || {};
  if (req.user.role === 'faculty' && req.user.subjectId && Number(subjectId) !== req.user.subjectId) {
    return res.status(403).json({ error: 'You can only take attendance for your assigned subject.' });
  }

  if (!batchId || !semesterId || !subjectId || !['A', 'B', 'ALL'].includes(section) || !date || !slot || !Array.isArray(records)) {
    return res.status(400).json({ error: 'Missing required session fields or records array.' });
  }

  let sessionId;
  let mode = 'created';

  runInTransaction(() => {
    const existing = db
      .prepare(
        `SELECT id FROM attendance_sessions
         WHERE subject_id = ? AND section = ? AND session_date = ? AND slot = ?`
      )
      .get(Number(subjectId), section, date, slot);

    if (existing) {
      sessionId = existing.id;
      mode = 'updated';
      db.prepare(
        `UPDATE attendance_sessions SET topic = ?, notes = ?, updated_at = datetime('now') WHERE id = ?`
      ).run(topic.trim(), notes.trim(), sessionId);
    } else {
      const info = db
        .prepare(
          `INSERT INTO attendance_sessions (batch_id, semester_id, subject_id, section, session_date, slot, topic, notes)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          Number(batchId),
          Number(semesterId),
          Number(subjectId),
          section,
          date,
          slot,
          topic.trim(),
          notes.trim()
        );
      sessionId = Number(info.lastInsertRowid);
    }

    const upsertRecord = db.prepare(`
      INSERT INTO attendance_records (session_id, student_id, status, remark)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(session_id, student_id) DO UPDATE SET
        status = excluded.status,
        remark = excluded.remark
    `);

    for (const rec of records) {
      const status = VALID_STATUSES.has(rec.status) ? rec.status : 'P';
      upsertRecord.run(sessionId, Number(rec.studentId ?? rec.student_id), status, String(rec.remark || '').trim());
    }
  });

  const sub = db.prepare('SELECT short_name FROM subjects WHERE id = ?').get(Number(subjectId));
  logAudit(
    req.user,
    mode === 'updated' ? 'ATTENDANCE_UPDATED' : 'ATTENDANCE_SAVED',
    `${sub?.short_name || subjectId} · Sec ${section}`,
    `${date} (${slot}) · ${records.length} students`
  );

  const savedSession = db.prepare('SELECT * FROM attendance_sessions WHERE id = ?').get(sessionId);
  res.status(mode === 'created' ? 201 : 200).json({ mode, session: savedSession });
});

app.delete('/api/sessions/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const info = db.prepare('DELETE FROM attendance_sessions WHERE id = ?').run(id);
  if (!info.changes) return res.status(404).json({ error: 'Session not found' });
  logAudit(req.user, 'ATTENDANCE_DELETED', `Session #${id}`, '');
  res.json({ deleted: true });
});

// Analytics & Privacy-Safe CSV Export (NO personal PII!)
app.get('/api/analytics', requireAuth, (req, res) => {
  const batchId = Number(req.query.batchId);
  const semesterId = Number(req.query.semesterId);
  const section = String(req.query.section || 'ALL');
  if (!batchId || !semesterId) {
    return res.status(400).json({ error: 'batchId and semesterId are required' });
  }
  res.json(buildAnalytics(batchId, semesterId, section));
});

app.get('/api/analytics/export', requireAuth, (req, res) => {
  const batchId = Number(req.query.batchId);
  const semesterId = Number(req.query.semesterId);
  const section = String(req.query.section || 'ALL');
  if (!batchId || !semesterId) {
    return res.status(400).json({ error: 'batchId and semesterId are required' });
  }

  const data = buildAnalytics(batchId, semesterId, section);
  const header = [
    'Register Number',
    'Section',
    ...data.subjects.map((sub) => `${sub.short_name} (${sub.code}) %`),
    'Total Attended',
    'Effective Sessions',
    'Excused / OD',
    'Overall %',
    'Standing'
  ];

  const lines = [header.map(csvCell).join(',')];
  for (const st of data.students) {
    const row = [
      st.reg_no,
      st.section,
      ...data.subjects.map((sub) => {
        const s = st.perSubject[sub.id];
        return s.percentage === null ? 'N/A' : `${s.percentage}% (${s.attended}/${s.effectiveTotal})`;
      }),
      st.overall.attended,
      st.overall.effectiveTotal,
      st.overall.E,
      st.overall.percentage === null ? 'N/A' : `${st.overall.percentage}%`,
      st.overall.standing.toUpperCase()
    ];
    lines.push(row.map(csvCell).join(','));
  }

  logAudit(req.user, 'CSV_EXPORTED', `Sec ${section}`, `${data.students.length} register numbers`);
  const filename = `RUAS_172MCA_Sem1_Sec_${section}_Attendance.csv`;
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(lines.join('\r\n'));
});

app.post('/api/reset-demo', requireAuth, (req, res) => {
  const result = seedDatabase({ force: true, keepPhotos: true });
  logAudit(req.user, 'DEMO_RESET', '172 MCA Sem 1', 'Preserved uploaded photos');
  res.json(result);
});

// Serve built frontend in production
const clientDist = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('/{*splat}', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

app.use((err, _req, res, _next) => {
  console.error('Server error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`RUAS Secured MCA Attendance API listening on http://localhost:${PORT}`);
});
