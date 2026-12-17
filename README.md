# RUAS Pulse — MCA 1st Year (Sem 1) Student Attendance System

A full-stack **Student Attendance System** built for **Ramaiah University of Applied Sciences (RUAS) — Technology Campus, Peenya** exclusively for **PG Program: Master of Computer Applications (MCA) — 1st Year, Semester 1 (2026 Batch)**.

## Key Features

- **College Showcase Dashboard**
  - Authentic **Peenya Campus** aerial photo, **Technology Campus Lab** photo, and transparent **Ramaiah Crest** logo.
  - Full campus profile: **Campus Facts At-a-Glance** (8.86 Acres Tech Campus, 30 Acres Peenya Hub, 2,000+ industries, 25 km from Bengaluru International Airport, 3 faculties), **About Technology Campus — Peenya**, **Our Vision**, **Our Mission**, **Objectives**, **Interactive "Our Logo" Deconstructor** (Swan + Shield + Asterisk/Sun), **MCA 1st Year · Sem 1 Curriculum Overview**, and **Key Contacts** with click-to-copy phone & email.
- **Focused Cohort: MCA 1st Year · Semester 1 (2026 Batch)**
  - **83 students** across two sections:
    - **Section A**: `40` students (`26MCA001`–`26MCA040`)
    - **Section B**: `43` students (`26MCA041`–`26MCA083`)
  - **6 Core Semester 1 Subjects**:
    1. `MCA101` — Data Structure (`DSA`)
    2. `MCA102` — Operating System (`OS`)
    3. `MCA103` — Software Engineering (`SE`)
    4. `MCA104` — Computer Network (`CN`)
    5. `MCA105` — Research Methodology (`RM`)
    6. `MCA106` — Mathematical Foundation for Computer Applications (`MFCA`)
- **Creative Roll-Call Studio (`Take Attendance`)**
  - **Card Grid Mode** (tactile one-tap `P` / `A` / `L` / `E` pills) and **Rapid Keyboard List Mode** (`↑`/`↓` + `P`/`A`/`L`/`E` hotkeys).
  - Bulk tools: **All Present**, **All Absent**, **Invert**, **Copy Last** session.
  - Smart duplicate detection for editing existing saved sessions.
- **Subject-wise & Overall % Analytics**
  - Formula: `((Present + Late) / (Total Sessions − Excused/OD)) × 100`
  - Recharts visualizations (Section A vs B bar chart, Eligibility donut, Daily trend area chart with 75% line).
  - Student × Subject & Overall % Matrix table with **Print Report** and **Export CSV**.
  - **Student Attendance Dossier Modal** with radial %, subject breakdown, and **Classes Needed to Reach 75% / Safe to Miss** calculator.
- **Roster, Subjects & History CRUD**
  - Add/edit/delete students, **Bulk CSV Import** (to replace demo names with your real class list), manage Sem 1 subjects, and edit/delete logged sessions.
- **Persistent SQLite Backend**
  - Express 5 + Node 24 built-in **`node:sqlite`** (`server/data/attendance.db`). Zero external DB setup required.

## Running the Project

```bash
npm run build        # Type-check & build frontend bundle
npm start            # Serve API + built UI on http://localhost:4000
node server/seed.js --force  # Re-seed MCA 1st Year · Sem 1 sample data
```
