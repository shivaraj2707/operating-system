import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const DATA_DIR = path.join(__dirname, 'data');
export const DB_PATH = path.join(DATA_DIR, 'attendance.db');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

export const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

export function initSchema({ resetStudentsSchema = false } = {}) {
  // Detect legacy schema containing PII columns (name/email/phone) and migrate cleanly
  const studentCols = db.prepare(`PRAGMA table_info(students)`).all().map((c) => c.name);
  const hasLegacyPii = studentCols.length > 0 && (studentCols.includes('name') || studentCols.includes('email') || studentCols.includes('phone'));

  if (hasLegacyPii || resetStudentsSchema) {
    db.exec('PRAGMA foreign_keys = OFF;');
    db.exec(`
      DROP TABLE IF EXISTS attendance_records;
      DROP TABLE IF EXISTS attendance_sessions;
      DROP TABLE IF EXISTS students;
      DROP TABLE IF EXISTS subjects;
      DROP TABLE IF EXISTS semesters;
      DROP TABLE IF EXISTS batches;
    `);
    db.exec('PRAGMA foreign_keys = ON;');
  }

  const attendanceSessionSchema = db.prepare(
    `SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'attendance_sessions'`
  ).get()?.sql || '';
  if (attendanceSessionSchema && !attendanceSessionSchema.includes("'ALL'")) {
    db.exec('PRAGMA foreign_keys = OFF;');
    db.exec(`
      CREATE TABLE attendance_sessions_all_migration AS
        SELECT * FROM attendance_sessions;
      CREATE TABLE attendance_records_all_migration AS
        SELECT * FROM attendance_records;
      DROP TABLE attendance_records;
      DROP TABLE attendance_sessions;
      CREATE TABLE attendance_sessions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        batch_id INTEGER NOT NULL REFERENCES batches(id) ON DELETE CASCADE,
        semester_id INTEGER NOT NULL REFERENCES semesters(id) ON DELETE CASCADE,
        subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
        section TEXT NOT NULL CHECK(section IN ('A', 'B', 'ALL')),
        session_date TEXT NOT NULL,
        slot TEXT NOT NULL,
        topic TEXT DEFAULT '',
        notes TEXT DEFAULT '',
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now')),
        UNIQUE(subject_id, section, session_date, slot)
      );
      INSERT INTO attendance_sessions
        (id, batch_id, semester_id, subject_id, section, session_date, slot, topic, notes, created_at, updated_at)
        SELECT id, batch_id, semester_id, subject_id, section, session_date, slot, topic, notes, created_at, updated_at
        FROM attendance_sessions_all_migration;
      CREATE TABLE attendance_records (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        session_id INTEGER NOT NULL REFERENCES attendance_sessions(id) ON DELETE CASCADE,
        student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
        status TEXT NOT NULL CHECK(status IN ('P', 'A', 'L', 'E')),
        remark TEXT DEFAULT '',
        UNIQUE(session_id, student_id)
      );
      INSERT INTO attendance_records (id, session_id, student_id, status, remark)
        SELECT id, session_id, student_id, status, remark
        FROM attendance_records_all_migration;
      DROP TABLE attendance_sessions_all_migration;
      DROP TABLE attendance_records_all_migration;
      PRAGMA foreign_keys = ON;
    `);
  }

  const userCols = db.prepare(`PRAGMA table_info(users)`).all().map((c) => c.name);
  if (userCols.length > 0) {
    if (!userCols.includes('subject_id')) db.exec('ALTER TABLE users ADD COLUMN subject_id INTEGER DEFAULT NULL');
    if (!userCols.includes('approved')) db.exec('ALTER TABLE users ADD COLUMN approved INTEGER NOT NULL DEFAULT 1');
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'faculty',
      display_name TEXT NOT NULL DEFAULT 'Faculty Admin',
      subject_id INTEGER DEFAULT NULL REFERENCES subjects(id) ON DELETE SET NULL,
      approved INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS auth_sessions (
      token_hash TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      username TEXT NOT NULL,
      action TEXT NOT NULL,
      target TEXT NOT NULL DEFAULT '',
      detail TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS batches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      short_name TEXT NOT NULL,
      year_label TEXT NOT NULL,
      program TEXT NOT NULL,
      admission_year INTEGER NOT NULL,
      current_semester INTEGER NOT NULL DEFAULT 1,
      is_default INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS semesters (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      batch_id INTEGER NOT NULL REFERENCES batches(id) ON DELETE CASCADE,
      sem_number INTEGER NOT NULL CHECK(sem_number BETWEEN 1 AND 4),
      title TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'upcoming' CHECK(status IN ('active', 'completed', 'upcoming')),
      term_label TEXT NOT NULL,
      UNIQUE(batch_id, sem_number)
    );

    CREATE TABLE IF NOT EXISTS subjects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      semester_id INTEGER NOT NULL REFERENCES semesters(id) ON DELETE CASCADE,
      code TEXT NOT NULL,
      name TEXT NOT NULL,
      short_name TEXT NOT NULL,
      faculty TEXT NOT NULL DEFAULT 'Faculty TBA',
      credits INTEGER NOT NULL DEFAULT 4,
      accent_color TEXT NOT NULL DEFAULT '#6D28D9',
      target_classes INTEGER NOT NULL DEFAULT 45,
      UNIQUE(semester_id, code)
    );

    -- Privacy-first students table: ONLY register number, section, and optional protected photo
    CREATE TABLE IF NOT EXISTS students (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      batch_id INTEGER NOT NULL REFERENCES batches(id) ON DELETE CASCADE,
      reg_no TEXT UNIQUE NOT NULL,
      section TEXT NOT NULL CHECK(section IN ('A', 'B')),
      has_photo INTEGER NOT NULL DEFAULT 0,
      photo_mime TEXT DEFAULT NULL,
      photo_data TEXT DEFAULT NULL,
      photo_updated_at TEXT DEFAULT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS attendance_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      batch_id INTEGER NOT NULL REFERENCES batches(id) ON DELETE CASCADE,
      semester_id INTEGER NOT NULL REFERENCES semesters(id) ON DELETE CASCADE,
      subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
      section TEXT NOT NULL CHECK(section IN ('A', 'B', 'ALL')),
      session_date TEXT NOT NULL,
      slot TEXT NOT NULL,
      topic TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(subject_id, section, session_date, slot)
    );

    CREATE TABLE IF NOT EXISTS attendance_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id INTEGER NOT NULL REFERENCES attendance_sessions(id) ON DELETE CASCADE,
      student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      status TEXT NOT NULL CHECK(status IN ('P', 'A', 'L', 'E')),
      remark TEXT DEFAULT '',
      UNIQUE(session_id, student_id)
    );

    CREATE INDEX IF NOT EXISTS idx_students_batch_section ON students(batch_id, section);
    CREATE INDEX IF NOT EXISTS idx_sessions_lookup ON attendance_sessions(semester_id, subject_id, section, session_date);
    CREATE INDEX IF NOT EXISTS idx_records_session ON attendance_records(session_id);
    CREATE INDEX IF NOT EXISTS idx_records_student ON attendance_records(student_id);
    CREATE INDEX IF NOT EXISTS idx_auth_sessions_exp ON auth_sessions(expires_at);
  `);
}

export function runInTransaction(fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

initSchema();
