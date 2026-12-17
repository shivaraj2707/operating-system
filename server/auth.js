import crypto from 'node:crypto';
import { db } from './db.js';

export const SESSION_COOKIE_NAME = 'ruas_att_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

// Password hashing via scrypt with random 16-byte salt
export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  const derived = crypto.scryptSync(String(password), salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

export function hashToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

export function createAuthSession(userId) {
  // Prune expired sessions opportunistically
  db.prepare('DELETE FROM auth_sessions WHERE expires_at < ?').run(Date.now());
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(rawToken);
  const expiresAt = Date.now() + SESSION_TTL_MS;
  db.prepare('INSERT INTO auth_sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)').run(
    tokenHash,
    userId,
    expiresAt
  );
  return { token: rawToken, expiresAt };
}

export function revokeAuthSession(rawToken) {
  if (!rawToken) return;
  db.prepare('DELETE FROM auth_sessions WHERE token_hash = ?').run(hashToken(rawToken));
}

export function parseCookies(header = '') {
  const result = {};
  for (const part of String(header).split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    result[key] = val;
  }
  return result;
}

export function getTokenFromRequest(req) {
  const cookies = parseCookies(req.headers.cookie);
  if (cookies[SESSION_COOKIE_NAME]) return cookies[SESSION_COOKIE_NAME];
  const auth = req.headers.authorization || '';
  if (auth.startsWith('Bearer ')) return auth.slice(7).trim();
  return null;
}

export function getSessionUser(req) {
  const rawToken = getTokenFromRequest(req);
  if (!rawToken) return null;
  const row = db
    .prepare(
      `SELECT u.id, u.username, u.role, u.display_name, u.subject_id, s.expires_at
       FROM auth_sessions s
       INNER JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?`
    )
    .get(hashToken(rawToken));
  if (!row || row.expires_at < Date.now()) {
    if (row) revokeAuthSession(rawToken);
    return null;
  }
  return {
    id: row.id,
    username: row.username,
    role: row.role,
    displayName: row.display_name,
    subjectId: row.subject_id ? Number(row.subject_id) : null
  };
}

export function requireAuth(req, res, next) {
  const user = getSessionUser(req);
  if (!user) {
    return res.status(401).json({ error: 'Authentication required. Please sign in to access attendance records.' });
  }
  req.user = user;
  next();
}

export function logAudit(user, action, target = '', detail = '') {
  try {
    db.prepare(
      `INSERT INTO audit_logs (user_id, username, action, target, detail) VALUES (?, ?, ?, ?, ?)`
    ).run(user?.id ?? null, user?.username || 'system', action, target, detail);
  } catch {
    // non-fatal audit logging failure
  }
}

export function setSessionCookie(res, token) {
  const maxAge = Math.floor(SESSION_TTL_MS / 1000);
  const secureFlag = process.env.NODE_ENV === 'production' && process.env.COOKIE_SECURE === 'true' ? '; Secure' : '';
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAge}${secureFlag}`
  );
}

export function clearSessionCookie(res) {
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0`
  );
}

// Simple in-memory login rate limiter (brute-force protection)
const loginAttempts = new Map();
const MAX_ATTEMPTS = 8;
const WINDOW_MS = 1000 * 60 * 5;

export function checkLoginRateLimit(ip) {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    return { allowed: true, remaining: MAX_ATTEMPTS };
  }
  if (entry.count >= MAX_ATTEMPTS) {
    const retryAfterSec = Math.ceil((entry.resetAt - now) / 1000);
    return { allowed: false, retryAfterSec };
  }
  return { allowed: true, remaining: MAX_ATTEMPTS - entry.count };
}

export function recordFailedLogin(ip) {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    loginAttempts.set(ip, { count: 1, resetAt: now + WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

export function clearLoginAttempts(ip) {
  loginAttempts.delete(ip);
}

export function validatePassword(password) {
  const value = String(password || '');
  if (value.length < 8) return 'Password must be at least 8 characters.';
  if (!/[A-Z]/.test(value)) return 'Password must contain a capital letter.';
  if (!/[0-9]/.test(value)) return 'Password must contain a number.';
  if (!/[!@#$%^&*(),.?\":{}|<>_+\-=\[\]\\/]/.test(value)) return 'Password must contain a special symbol.';
  return null;
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'You do not have permission to perform this action.' });
    }
    next();
  };
}

export function ensureDefaultAdmin() {
  const count = db.prepare('SELECT COUNT(*) AS c FROM users').get().c;
  db.prepare(`UPDATE users SET role = 'admin' WHERE username = 'faculty' AND role = 'faculty'`).run();
  if (count === 0) {
    const defaultPassword = process.env.ADMIN_PASSWORD || 'RUAS@2026';
    db.prepare(
      `INSERT INTO users (username, password_hash, role, display_name, approved) VALUES (?, ?, ?, ?, 1)`
    ).run('faculty', hashPassword(defaultPassword), 'admin', 'MCA Administrator');
  }
}
