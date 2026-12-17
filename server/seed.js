import { db, initSchema, runInTransaction } from './db.js';
import { ensureDefaultAdmin } from './auth.js';
import { pathToFileURL } from 'node:url';

function createRng(seed = 20261217) {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0xffffffff;
  };
}

// EXACT Register Numbers provided for 172 MCA (2026-2028) - Semester 1
// Privacy-by-Design: NO personal names, emails, phones, gender, or categories stored!
const SEC_A_REG_NOS = Array.from({ length: 40 }, (_, i) => `26ETCA172${String(i + 1).padStart(3, '0')}`); // 26ETCA172001..26ETCA172040
const SEC_B_REG_NOS = Array.from({ length: 39 }, (_, i) => `26ETCA172${String(i + 41).padStart(3, '0')}`); // 26ETCA172041..26ETCA172079

// 6 Core Semester 1 Subjects
const SEM1_SUBJECTS = [
  {
    code: 'MCA101',
    name: 'Data Structure',
    short_name: 'DSA',
    faculty: 'Dr. Raghavendra Rao',
    credits: 4,
    accent_color: '#6D28D9',
    topics: [
      'Asymptotic Complexity & Recurrences',
      'Singly & Doubly Linked Lists',
      'Stacks, Expression Evaluation & Queues',
      'Binary Trees & BST Operations',
      'AVL Self-Balancing Trees',
      'Heaps & Priority Queues',
      'Graph Representations & BFS/DFS',
      'Shortest Path: Dijkstra Algorithm',
      'Minimum Spanning Trees (Prim & Kruskal)'
    ]
  },
  {
    code: 'MCA102',
    name: 'Operating System',
    short_name: 'OS',
    faculty: 'Prof. Meenakshi Sundaram',
    credits: 4,
    accent_color: '#BE185D',
    topics: [
      'OS Architecture & System Calls',
      'Process States & PCB Management',
      'CPU Scheduling: FCFS, SJF, RR',
      'Multithreading & Concurrency Models',
      'Critical Section & Peterson Solution',
      'Semaphores & Classic Sync Problems',
      'Deadlocks & Banker’s Algorithm',
      'Paging & Virtual Memory Demand',
      'Page Replacement: LRU & Optimal'
    ]
  },
  {
    code: 'MCA103',
    name: 'Software Engineering',
    short_name: 'SE',
    faculty: 'Dr. Savitha Kulkarni',
    credits: 4,
    accent_color: '#EA580C',
    topics: [
      'SDLC Models & Agile Manifesto',
      'Requirements Elicitation & SRS',
      'Use Case & Activity Diagrams (UML)',
      'Software Architecture Patterns',
      'Cohesion, Coupling & Modular Design',
      'Estimation: COCOMO & Function Points',
      'Unit, Integration & System Testing',
      'CI/CD Pipelines & DevOps Basics',
      'Software Quality Assurance & Metrics'
    ]
  },
  {
    code: 'MCA104',
    name: 'Computer Network',
    short_name: 'CN',
    faculty: 'Prof. Prakash Hegde',
    credits: 4,
    accent_color: '#0284C7',
    topics: [
      'OSI & TCP/IP Protocol Stacks',
      'Transmission Media & Multiplexing',
      'Framing, Error Detection & CRC',
      'Sliding Window & ARQ Protocols',
      'IPv4 Addressing & CIDR Subnetting',
      'Routing: Distance Vector & Link State',
      'TCP Three-Way Handshake & Flow Control',
      'Congestion Control & UDP',
      'DNS, HTTP/3 & Network Security Basics'
    ]
  },
  {
    code: 'MCA105',
    name: 'Research Methodology',
    short_name: 'RM',
    faculty: 'Dr. Anitha Narayan',
    credits: 3,
    accent_color: '#059669',
    topics: [
      'Foundations of Applied Research',
      'Problem Formulation & Gap Analysis',
      'Systematic Literature Review Methods',
      'Research Design & Hypothesis Framing',
      'Sampling Techniques & Data Collection',
      'Statistical Analysis & Significance Tests',
      'Academic Writing & Citation Standards',
      'Research Ethics & Plagiarism Policy'
    ]
  },
  {
    code: 'MCA106',
    name: 'Mathematical Foundation for Computer Applications',
    short_name: 'MFCA',
    faculty: 'Dr. Vishwanath Bhat',
    credits: 4,
    accent_color: '#7C3AED',
    topics: [
      'Propositional Logic & Truth Tables',
      'Predicate Logic & Inference Rules',
      'Set Theory, Relations & Equivalence',
      'Functions, Bijections & Pigeonhole',
      'Partial Orders & Hasse Diagrams',
      'Combinatorics & Generating Functions',
      'Matrix Algebra & Eigenvalues',
      'Graph Theory & Planar Graphs'
    ]
  }
];

const TIME_SLOTS = [
  '09:00 - 10:00',
  '10:00 - 11:00',
  '11:15 - 12:15',
  '12:15 - 13:15',
  '14:15 - 15:15',
  '15:15 - 16:15'
];

function getRecentWeekdays(count, endDateStr = '2026-12-17') {
  const dates = [];
  const cursor = new Date(`${endDateStr}T12:00:00Z`);
  while (dates.length < count) {
    const day = cursor.getUTCDay();
    if (day !== 0 && day !== 6) {
      dates.push(cursor.toISOString().slice(0, 10));
    }
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  return dates.reverse();
}

function generateStudentProfile(rng, index) {
  if (index % 11 === 0) return 0.56 + rng() * 0.14;
  if (index % 6 === 0) return 0.72 + rng() * 0.08;
  return 0.82 + rng() * 0.15;
}

export function seedDatabase({ force = false, keepPhotos = false } = {}) {
  initSchema();
  ensureDefaultAdmin();

  const existing = db.prepare('SELECT COUNT(*) as c FROM batches').get().c;
  if (existing > 0 && !force) {
    return { seeded: false, message: 'Database already populated' };
  }

  // Optionally preserve uploaded student photos when resetting attendance sessions
  const savedPhotos = new Map();
  if (keepPhotos) {
    try {
      const rows = db
        .prepare('SELECT reg_no, photo_mime, photo_data, photo_updated_at FROM students WHERE has_photo = 1 AND photo_data IS NOT NULL')
        .all();
      for (const r of rows) savedPhotos.set(r.reg_no, r);
    } catch {
      // ignore if table empty
    }
  }

  const rng = createRng(20261217);

  runInTransaction(() => {
    if (force) {
      db.exec('DELETE FROM attendance_records');
      db.exec('DELETE FROM attendance_sessions');
      db.exec('DELETE FROM students');
      db.exec('DELETE FROM subjects');
      db.exec('DELETE FROM semesters');
      db.exec('DELETE FROM batches');
    }

    const insertBatch = db.prepare(`
      INSERT INTO batches (code, name, short_name, year_label, program, admission_year, current_semester, is_default)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insertSem = db.prepare(`
      INSERT INTO semesters (batch_id, sem_number, title, status, term_label)
      VALUES (?, ?, ?, ?, ?)
    `);

    const insertSubject = db.prepare(`
      INSERT INTO subjects (semester_id, code, name, short_name, faculty, credits, accent_color, target_classes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insertStudent = db.prepare(`
      INSERT INTO students (batch_id, reg_no, section, has_photo, photo_mime, photo_data, photo_updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    const insertSession = db.prepare(`
      INSERT INTO attendance_sessions (batch_id, semester_id, subject_id, section, session_date, slot, topic, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insertRecord = db.prepare(`
      INSERT INTO attendance_records (session_id, student_id, status, remark)
      VALUES (?, ?, ?, ?)
    `);

    const batchId = Number(
      insertBatch.run(
        '172-MCA-2026',
        '172 MCA (2026–2028) — 1st Year',
        '2026–2028',
        '172 MCA · 1st Year',
        'Master of Computer Applications (MCA)',
        2026,
        1,
        1
      ).lastInsertRowid
    );

    const sem1Id = Number(
      insertSem.run(batchId, 1, 'Semester 1', 'active', 'Odd Sem · 2026–27').lastInsertRowid
    );

    const subjects = SEM1_SUBJECTS.map((sub) => {
      const id = Number(
        insertSubject.run(
          sem1Id,
          sub.code,
          sub.name,
          sub.short_name,
          sub.faculty,
          sub.credits,
          sub.accent_color,
          45
        ).lastInsertRowid
      );
      return { ...sub, id };
    });

    // Seed exact 40 Sec A + 39 Sec B = 79 real register numbers (zero personal PII!)
    const secA = SEC_A_REG_NOS.map((regNo, idx) => {
      const ph = savedPhotos.get(regNo);
      const id = Number(
        insertStudent.run(
          batchId,
          regNo,
          'A',
          ph ? 1 : 0,
          ph?.photo_mime ?? null,
          ph?.photo_data ?? null,
          ph?.photo_updated_at ?? null
        ).lastInsertRowid
      );
      return { id, regNo, section: 'A', baseProb: generateStudentProfile(rng, idx) };
    });

    const secB = SEC_B_REG_NOS.map((regNo, idx) => {
      const ph = savedPhotos.get(regNo);
      const id = Number(
        insertStudent.run(
          batchId,
          regNo,
          'B',
          ph ? 1 : 0,
          ph?.photo_mime ?? null,
          ph?.photo_data ?? null,
          ph?.photo_updated_at ?? null
        ).lastInsertRowid
      );
      return { id, regNo, section: 'B', baseProb: generateStudentProfile(rng, idx + 40) };
    });

    // Seed realistic Sem 1 demo sessions
    const dates = getRecentWeekdays(18, '2026-12-17');
    const sessionsPerSubject = [9, 8, 9, 8, 7, 8];

    subjects.forEach((subject, subIdx) => {
      const combined = subject.code === 'MCA103' || /software engineering/i.test(subject.name);
      const sessionSections = combined ? ['ALL'] : ['A'];
      for (const section of sessionSections) {
        const roster = combined ? [...secA, ...secB] : secA;
        const totalSessions = sessionsPerSubject[subIdx] ?? 8;
        for (let s = 0; s < totalSessions; s++) {
          const dateIdx = Math.min(dates.length - 1, Math.floor((s * dates.length) / totalSessions));
          const sessionDate = dates[dateIdx];
          const slot = TIME_SLOTS[(subIdx + (section === 'B' ? 1 : 0)) % TIME_SLOTS.length];
          const topic = subject.topics[s % subject.topics.length];
          const sessionId = Number(
            insertSession.run(
              batchId,
              sem1Id,
              subject.id,
              section,
              sessionDate,
              slot,
              topic,
              combined ? 'LH-301 · Combined Class · Peenya Campus' : 'LH-301 · Peenya Campus'
            ).lastInsertRowid
          );

          const sectionOffset = section === 'A' ? 0.025 : -0.015;
          const subjectOffset = subIdx % 3 === 0 ? 0.03 : subIdx === 5 ? -0.03 : 0;

          for (const student of roster) {
            const prob = Math.max(0.45, Math.min(0.98, student.baseProb + sectionOffset + subjectOffset));
            const roll = rng();
            let status = 'P';
            let remark = '';
            if (roll > prob) {
              if (roll < prob + 0.032) {
                status = 'E';
                remark = 'On-duty / Medical leave';
              } else {
                status = 'A';
              }
            } else if (roll > prob - 0.055) {
              status = 'L';
              remark = 'Late arrival';
            }
            insertRecord.run(sessionId, student.id, status, remark);
          }
        }
      }
    });
  });

  const stats = {
    batches: db.prepare('SELECT COUNT(*) c FROM batches').get().c,
    semesters: db.prepare('SELECT COUNT(*) c FROM semesters').get().c,
    subjects: db.prepare('SELECT COUNT(*) c FROM subjects').get().c,
    students: db.prepare('SELECT COUNT(*) c FROM students').get().c,
    secA: db.prepare("SELECT COUNT(*) c FROM students WHERE section = 'A'").get().c,
    secB: db.prepare("SELECT COUNT(*) c FROM students WHERE section = 'B'").get().c,
    sessions: db.prepare('SELECT COUNT(*) c FROM attendance_sessions').get().c,
    records: db.prepare('SELECT COUNT(*) c FROM attendance_records').get().c
  };

  return { seeded: true, stats };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const force = process.argv.includes('--force');
  const result = seedDatabase({ force, keepPhotos: !process.argv.includes('--drop-photos') });
  console.log('Seed result:', JSON.stringify(result, null, 2));
}
