import { motion } from 'framer-motion';
import {
  ArrowRight,
  BookOpen,
  Building2,
  ClipboardCheck,
  Compass,
  Copy,
  Eye,
  Factory,
  GraduationCap,
  Leaf,
  Mail,
  MapPin,
  Phone,
  Plane,
  Target,
  TrainFront,
  Users
} from 'lucide-react';
import type { Batch, CollegeData, DashboardSummary, PageKey, Semester } from '../types';
import { LogoStorySection } from '../components/LogoStorySection';

interface DashboardPageProps {
  college: CollegeData;
  batch: Batch;
  semester: Semester;
  summary: DashboardSummary | null;
  onNavigate: (page: PageKey) => void;
  onQuickTakeAttendance: (subjectId: number, section: 'A' | 'B') => void;
  onCopy: (text: string, label: string) => void;
}

const HIGHLIGHT_ICONS = [Factory, Leaf, TrainFront];

export function DashboardPage({
  college,
  batch,
  semester,
  summary,
  onNavigate,
  onQuickTakeAttendance,
  onCopy
}: DashboardPageProps) {
  const campusMetrics = [
    {
      label: 'Technology Campus',
      value: college.campus.techCampusArea,
      sub: 'Dedicated Ramaiah Tech Zone',
      icon: Compass,
      tone: 'from-violet-600 to-purple-800'
    },
    {
      label: 'Peenya Campus Hub',
      value: college.campus.peenyaHubArea,
      sub: 'Sprawling Eco-Friendly Grounds',
      icon: Leaf,
      tone: 'from-emerald-600 to-teal-700'
    },
    {
      label: 'Nearby Industries',
      value: college.campus.industriesCount,
      sub: 'SE Asia’s Major Industrial Hub',
      icon: Factory,
      tone: 'from-[#A3195B] to-[#D9381E]'
    },
    {
      label: 'Airport Distance',
      value: '25 km',
      sub: 'Bengaluru International Airport',
      icon: Plane,
      tone: 'from-sky-600 to-indigo-700'
    },
    {
      label: 'Ramaiah Faculties',
      value: '3 Faculties',
      sub: 'Hosted at Technology Campus',
      icon: Building2,
      tone: 'from-amber-500 to-orange-600'
    },
    {
      label: 'MCA 1st Year · Sem 1',
      value: `${batch.studentCounts.total} Students`,
      sub: `Sec A: ${batch.studentCounts.A} · Sec B: ${batch.studentCounts.B}`,
      icon: Users,
      tone: 'from-plum-800 to-ruas-crimson'
    }
  ];

  return (
    <div className="space-y-8 pb-12">
      {/* 1. Cinematic College Hero */}
      <motion.section
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="relative rounded-[2rem] overflow-hidden ruas-plum-gradient text-white shadow-2xl shadow-plum-950/25 border border-white/10"
      >
        <div className="absolute inset-0">
          <img
            src={college.assets.peenyaCampus}
            alt="Ramaiah University of Applied Sciences Peenya Campus"
            className="w-full h-full object-cover object-center opacity-35 mix-blend-luminosity lg:opacity-45"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#180933] via-[#240F4B]/92 to-[#2E1358]/52" />
          <div className="absolute inset-0 bg-dot-grid opacity-20" />
        </div>

        <div className="relative z-10 p-6 sm:p-9 lg:p-11 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/15 backdrop-blur-md">
              <img src={college.assets.logo} alt="RUAS Crest" className="w-5 h-5 object-contain" />
              <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-orange-200">
                {college.campusName}
              </span>
            </div>

            <div>
              <h2 className="font-display font-bold text-3xl sm:text-4xl lg:text-[2.85rem] leading-[1.08] tracking-tight">
                {college.universityName}
              </h2>
              <p className="mt-3 text-base sm:text-lg text-purple-100/95 font-medium flex flex-wrap items-center gap-2">
                <span className="ruas-gradient px-3 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider text-white">
                  PG Program
                </span>
                <span>{college.program.name}</span>
              </p>
              <p className="mt-2.5 text-sm sm:text-[15px] text-purple-200/85 max-w-2xl leading-relaxed">
                {college.tagline}. Official campus profile and digital attendance portal for{' '}
                <strong className="text-white">MCA 1st Year · Semester 1 ({batch.short_name})</strong> —{' '}
                {batch.studentCounts.total} students across Section A ({batch.studentCounts.A}) and Section B ({batch.studentCounts.B}).
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => onNavigate('attendance')}
                className="ruas-gradient inline-flex items-center gap-2 px-5 py-3 rounded-2xl text-sm font-bold text-white shadow-xl shadow-orange-700/35 hover:scale-[1.02] active:scale-[0.98] transition-all cursor-pointer animate-pulse-ring"
              >
                <ClipboardCheck className="w-4 h-4" />
                Open Attendance Studio
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('analytics')}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl text-sm font-semibold text-white bg-white/12 hover:bg-white/18 border border-white/15 backdrop-blur-md transition-all cursor-pointer"
              >
                View % Analytics
              </button>
            </div>
          </div>

          {/* Crisp Framed Campus Photo */}
          <div className="lg:col-span-5">
            <div className="rounded-3xl overflow-hidden border border-white/20 shadow-2xl bg-white/10 backdrop-blur-md p-2.5">
              <div className="relative rounded-2xl overflow-hidden aspect-[16/10]">
                <img
                  src={college.assets.peenyaCampus}
                  alt="RUAS Technology Campus Peenya Building"
                  className="w-full h-full object-cover"
                />
                <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#180933]/82 backdrop-blur-md border border-white/15">
                  <div className="flex items-center gap-1.5 text-xs font-semibold truncate">
                    <MapPin className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                    <span className="truncate">Peenya Campus · Bengaluru</span>
                  </div>
                  <span className="text-[10px] font-mono-num font-bold text-emerald-300 shrink-0">
                    {college.campus.techCampusArea}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </motion.section>

      {/* 2. Campus Facts At-a-Glance */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {campusMetrics.map((m, i) => {
          const Icon = m.icon;
          return (
            <motion.div
              key={m.label}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.04 }}
              className="glass-card rounded-3xl p-5 flex items-center gap-4"
            >
              <div
                className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${m.tone} text-white flex items-center justify-center shrink-0 shadow-lg`}
              >
                <Icon className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  {m.label}
                </p>
                <p className="font-display font-bold text-xl text-[var(--text-primary)] tracking-tight">
                  {m.value}
                </p>
                <p className="text-xs text-[var(--text-muted)] truncate">{m.sub}</p>
              </div>
            </motion.div>
          );
        })}
      </section>

      {/* 3. About Technology Campus & Peenya Campus */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-ruas-crimson">
              About Our Campus
            </span>
            <h3 className="font-display font-bold text-2xl sm:text-3xl tracking-tight text-plum-900 dark:text-white mt-0.5">
              Technology Campus — Peenya
            </h3>
          </div>
          <div className="w-24 h-1 rounded-full ruas-gradient" />
        </div>

        {/* Technology Campus Lab + Specs */}
        <div className="glass-card rounded-3xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-5 space-y-5">
            <p className="text-lg sm:text-xl font-medium leading-relaxed text-[var(--text-secondary)] border-l-4 border-ruas-vermilion pl-4">
              {college.campus.intro}
            </p>
            <div className="space-y-3 pt-1">
              {[
                { icon: MapPin, label: 'Location', value: college.campus.location },
                {
                  icon: Compass,
                  label: 'Area',
                  value: `${college.campus.techCampusArea} Technology Campus · ${college.campus.peenyaHubArea} Peenya Campus`
                },
                {
                  icon: Plane,
                  label: 'Distance from Bengaluru International Airport',
                  value: '25 km'
                },
                {
                  icon: Factory,
                  label: 'Industrial Hub',
                  value: `${college.campus.industriesCount} industries across electronics, renewable energy, machinery & alloys`
                }
              ].map((spec) => {
                const Icon = spec.icon;
                return (
                  <div key={spec.label} className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-xl bg-plum-100 dark:bg-plum-800/60 text-plum-800 dark:text-orange-300 flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                        {spec.label}
                      </p>
                      <p className="text-sm font-semibold text-[var(--text-primary)]">{spec.value}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="relative rounded-3xl overflow-hidden shadow-2xl border border-[var(--border-subtle)] aspect-[16/9] group">
              <img
                src={college.assets.techCampusLab}
                alt="Students conducting applied research inside RUAS Technology Campus laboratory"
                className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-700"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/72 via-transparent to-transparent" />
              <div className="absolute bottom-4 left-4 right-4 text-white">
                <span className="text-[10px] font-bold uppercase tracking-widest text-orange-300">
                  Applied Research &amp; Laboratories
                </span>
                <p className="font-display font-bold text-base sm:text-lg">
                  Hands-on Technical Education · {college.campus.facultiesCount} of the Ramaiah Group
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Aerial Peenya Campus Photo + Full Description */}
        <div className="glass-card rounded-3xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6 order-2 lg:order-1">
            <div className="rounded-3xl overflow-hidden shadow-2xl border border-[var(--border-subtle)] group">
              <img
                src={college.assets.peenyaCampus}
                alt="Aerial view of Ramaiah University Peenya Campus"
                className="w-full h-full object-cover aspect-[16/10] group-hover:scale-[1.03] transition-transform duration-700"
              />
            </div>
          </div>

          <div className="lg:col-span-6 order-1 lg:order-2 space-y-4">
            <h4 className="font-display font-bold text-xl text-plum-900 dark:text-white">
              In the Heart of Industry &amp; Innovation
            </h4>
            {college.campus.aboutParagraphs.map((para, idx) => (
              <p key={idx} className="text-sm leading-relaxed text-[var(--text-secondary)]">
                {para}
              </p>
            ))}

            <div className="grid grid-cols-1 gap-2.5 pt-2">
              {college.campus.highlights.map((hl, i) => {
                const Icon = HIGHLIGHT_ICONS[i % HIGHLIGHT_ICONS.length];
                return (
                  <div
                    key={hl}
                    className="flex items-center gap-3 px-3.5 py-2.5 rounded-2xl bg-[var(--surface-subtle)]/75 border border-[var(--border-subtle)]"
                  >
                    <div className="w-7 h-7 rounded-lg ruas-gradient text-white flex items-center justify-center shrink-0">
                      <Icon className="w-3.5 h-3.5" />
                    </div>
                    <span className="text-sm font-semibold text-[var(--text-primary)]">{hl}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 4. Our Vision & Our Mission */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="glass-card rounded-3xl p-6 sm:p-8 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-plum-900 to-plum-600" />
          <div className="w-12 h-12 rounded-2xl bg-plum-100 dark:bg-plum-800/60 text-plum-900 dark:text-purple-200 flex items-center justify-center mb-4">
            <Eye className="w-6 h-6" />
          </div>
          <h3 className="font-display font-bold text-2xl text-plum-900 dark:text-white">Our Vision</h3>
          <p className="mt-3 text-sm sm:text-[15px] leading-relaxed text-[var(--text-secondary)]">
            {college.vision}
          </p>
        </div>

        <div className="glass-card rounded-3xl p-6 sm:p-8 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1.5 ruas-gradient" />
          <div className="w-12 h-12 rounded-2xl bg-orange-500/12 text-ruas-vermilion flex items-center justify-center mb-4">
            <Target className="w-6 h-6" />
          </div>
          <h3 className="font-display font-bold text-2xl text-plum-900 dark:text-white">Our Mission</h3>
          <div className="mt-3 space-y-3">
            {college.mission.map((m, idx) => (
              <p key={idx} className="text-sm sm:text-[15px] leading-relaxed text-[var(--text-secondary)]">
                {m}
              </p>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Program Objectives */}
      <section className="space-y-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-ruas-vermilion">
            Master of Computer Applications (PG)
          </span>
          <h3 className="font-display font-bold text-2xl sm:text-3xl tracking-tight text-plum-900 dark:text-white mt-0.5">
            Objectives
          </h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {college.objectives.map((obj, idx) => (
            <motion.div
              key={obj.title}
              whileHover={{ y: -3 }}
              className="glass-card rounded-3xl p-6 flex items-start gap-4"
            >
              <div className="w-10 h-10 rounded-2xl ruas-gradient text-white font-display font-bold text-sm flex items-center justify-center shrink-0 shadow-md">
                0{idx + 1}
              </div>
              <div>
                <h4 className="font-display font-bold text-base text-[var(--text-primary)]">{obj.title}</h4>
                <p className="text-sm text-[var(--text-secondary)] mt-1.5 leading-relaxed">
                  {obj.description}
                </p>
              </div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* 6. Interactive Logo Story */}
      <LogoStorySection logoStory={college.logoStory} logoSrc={college.assets.logo} />

      {/* 7. MCA 1st Year · Semester 1 Program & Subjects Overview */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-ruas-vermilion">
              <GraduationCap className="w-3.5 h-3.5" />
              Postgraduate Program · {semester.term_label}
            </span>
            <h3 className="font-display font-bold text-2xl sm:text-3xl tracking-tight text-plum-900 dark:text-white mt-0.5">
              MCA 1st Year · Semester 1 Subjects
            </h3>
            <p className="text-sm text-[var(--text-muted)] mt-1">
              {batch.studentCounts.total} Students — Section A ({batch.studentCounts.A}) &amp; Section B ({batch.studentCounts.B}) · Click any subject to take roll call
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('attendance')}
            className="text-xs font-bold text-plum-700 dark:text-orange-300 hover:underline inline-flex items-center gap-1 cursor-pointer"
          >
            Go to Attendance Studio <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {(summary?.subjects || []).map((sub) => (
            <div
              key={sub.id}
              className="glass-card rounded-3xl p-5 flex flex-col justify-between gap-4 relative overflow-hidden group hover:-translate-y-0.5 transition-transform"
            >
              <div
                className="absolute top-0 left-0 right-0 h-1.5"
                style={{ backgroundColor: sub.accent_color }}
              />
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="px-2.5 py-0.5 rounded-md font-mono-num text-[10px] font-bold text-white"
                    style={{ backgroundColor: sub.accent_color }}
                  >
                    {sub.code}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--text-muted)]">
                    <BookOpen className="w-3 h-3" /> {sub.credits} Credits
                  </span>
                </div>
                <h4 className="font-display font-bold text-base mt-2.5 leading-snug">{sub.name}</h4>
                <p className="text-xs text-[var(--text-muted)] mt-1">{sub.faculty}</p>
              </div>
              <div className="flex items-center gap-2 pt-3 border-t border-[var(--border-subtle)]">
                <button
                  type="button"
                  onClick={() => onQuickTakeAttendance(sub.id, 'A')}
                  className="flex-1 py-2 px-3 rounded-xl text-xs font-bold bg-[var(--surface-subtle)] hover:bg-[#26104D] hover:text-white transition-colors cursor-pointer"
                >
                  Sec A ({batch.studentCounts.A})
                </button>
                <button
                  type="button"
                  onClick={() => onQuickTakeAttendance(sub.id, 'B')}
                  className="flex-1 py-2 px-3 rounded-xl text-xs font-bold bg-[var(--surface-subtle)] hover:bg-[#D9381E] hover:text-white transition-colors cursor-pointer"
                >
                  Sec B ({batch.studentCounts.B})
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 8. Key Contacts */}
      <section className="space-y-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-ruas-crimson">
            University Directory
          </span>
          <h3 className="font-display font-bold text-2xl sm:text-3xl tracking-tight text-plum-900 dark:text-white mt-0.5">
            Key Contacts
          </h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {college.contacts.map((contact) => (
            <div key={contact.role} className="glass-card rounded-3xl p-5 flex flex-col justify-between gap-4">
              <div>
                <h4 className="font-display font-bold text-lg text-plum-900 dark:text-white">
                  {contact.role}
                </h4>
                <p className="text-xs text-[var(--text-muted)] mt-1">{contact.subtitle}</p>
              </div>
              <div className="space-y-2 pt-3 border-t border-[var(--border-subtle)] text-xs">
                <button
                  type="button"
                  onClick={() => onCopy(contact.phone, `${contact.role} phone`)}
                  className="w-full flex items-center justify-between gap-2 text-left text-[var(--text-secondary)] hover:text-plum-700 dark:hover:text-orange-300 transition-colors cursor-pointer group"
                >
                  <span className="inline-flex items-center gap-1.5 font-mono-num">
                    <Phone className="w-3.5 h-3.5 text-ruas-vermilion shrink-0" />
                    {contact.phone}
                  </span>
                  <Copy className="w-3 h-3 opacity-0 group-hover:opacity-100 shrink-0" />
                </button>
                <button
                  type="button"
                  onClick={() => onCopy(contact.email, `${contact.role} email`)}
                  className="w-full flex items-center justify-between gap-2 text-left text-[var(--text-secondary)] hover:text-plum-700 dark:hover:text-orange-300 transition-colors cursor-pointer group"
                >
                  <span className="inline-flex items-center gap-1.5 truncate">
                    <Mail className="w-3.5 h-3.5 text-plum-600 shrink-0" />
                    <span className="truncate">{contact.email}</span>
                  </span>
                  <Copy className="w-3 h-3 opacity-0 group-hover:opacity-100 shrink-0" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
