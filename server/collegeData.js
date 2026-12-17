export const collegeData = {
  universityName: 'M.S. Ramaiah University of Applied Sciences',
  shortName: 'RUAS',
  facultyName: 'Faculty of Engineering and Technology',
  campusName: 'Technology Campus, Peenya',
  address: 'Peenya Campus, #470-P, Peenya Industrial Area, Peenya 4th Phase, Bengaluru - 560058',
  tagline: 'Student-Centric Professional Education & Applied Research',
  program: {
    level: 'Postgraduate (PG) Program',
    name: '172 MCA — Master of Computer Applications',
    duration: 'MCA 1st Year · Semester 1 (2026–2028)',
    sectionsNote: 'Section A (40 Students) & Section B (39 Students) · 79 Total',
    activeBatch: '172 MCA (2026–2028) · 1st Year, 1st Semester'
  },
  privacyNote:
    'Privacy-by-Design: Attendance records store only Register Number and Profile Photo — zero student names, phone numbers, emails, or personal categories are stored.',
  vision:
    'RUAS aspires to be the premier university of choice in Asia for student-centric professional education that lays emphasis on applied research while maintaining the highest academic and ethical standards.',
  mission: [
    'Our purpose is the creation and dissemination of knowledge. We are committed to creativity, innovation, and excellence in our teaching and research. We inspire critical thinking, personal development and a passion for lifelong learning.',
    'We value integrity, quality, and teamwork in all our endeavours. And we serve the technical, scientific, and economic needs of our society.'
  ],
  objectives: [
    {
      title: 'Academic Excellence & Outcome-Based Learning',
      description:
        'Deliver rigorous PG instruction across core computer application domains including Data Structures, Operating Systems, Software Engineering, Computer Networks, Research Methodology, and Mathematical Foundations.'
    },
    {
      title: 'Applied Research & Industry Synergy',
      description:
        'Leverage Peenya’s ecosystem of over 2,000 industries for live workshops, seminars, industrial visits, capstone projects, and real-world applied research.'
    },
    {
      title: 'Privacy-First Secured Attendance Governance',
      description:
        'Track subject-wise and section-wise attendance strictly via Register Number and Profile Photo inside an authenticated faculty vault with automated 75% shortage analytics.'
    },
    {
      title: 'Ethical, Holistic & Career-Ready Graduates',
      description:
        'Nurture critical thinking, teamwork, integrity, and lifelong learning so MCA scholars excel in software engineering, research, and technology leadership.'
    }
  ],
  campus: {
    intro:
      'Located in the bustling area of Peenya, the Technology Campus is home to 3 of the faculties of the Ramaiah Group.',
    location: 'Peenya Industrial Area, 4th Phase, Bengaluru - 560058',
    techCampusArea: '8.86 Acres',
    peenyaHubArea: '30 Acres',
    airportDistance: '25 km from Bengaluru International Airport',
    industriesCount: '2,000+',
    facultiesCount: '6 Faculties',
    aboutParagraphs: [
      'Peenya is believed to be one of the oldest and largest industrial areas in south-east Asia. The locality is home to over 2,000 industries from across different fields—right from electricals and electronics to renewable energy, from machinery and machine tools to steels and alloys.',
      'It is in the heart of this bustling hub of industry and innovation that our Peenya Campus is located. Built over a sprawling 30 acres (with the Technology Campus spanning 8.86 acres), the campus is a short distance away from industries big and small.',
      'The proximity to international and local corporations is capitalised through workshops, visits, seminars, and research opportunities. Students are given the rare chance to observe, up close, the functioning of various industries, giving them a distinctive edge over their peers. In addition to eco-friendly measures that reduce its carbon footprint, the campus has a range of well-planned facilities that are designed to ensure the safety and comfort of students.'
    ],
    highlights: [
      'Close proximity to industries and corporations',
      'Spacious eco-friendly campus',
      'Well-connected to the city with the metro'
    ]
  },
  logoStory: {
    title: 'Our Logo',
    summary: 'The Ramaiah crest unites three timeless symbols representing our heritage, purpose, and vision.',
    elements: [
      {
        key: 'swan',
        title: 'Swan',
        meaning: 'Depicting Knowledge',
        description:
          'Gracefully woven into the shield contours, the swan embodies discerning wisdom, academic depth, and the pursuit of truth.'
      },
      {
        key: 'shield',
        title: 'Shield',
        meaning: 'Depicting Legacy',
        description:
          'The protective shield honors the enduring heritage and institutional integrity of the Ramaiah Group in higher education.'
      },
      {
        key: 'asterisk',
        title: 'Asterisk (Sun)',
        meaning: 'A Symbol of Enlightenment',
        description:
          'Radiating at the crest corner, the stylized sun lights the path toward innovation, critical thinking, and societal impact.'
      }
    ]
  },
  contacts: [
    {
      role: 'Director-Admissions',
      subtitle: 'Office of Admissions',
      phone: '080 453 6616 / 80 1000 4444',
      email: 'admissions@msruas.ac.in'
    },
    {
      role: 'Placement & Training',
      subtitle: 'Director — Directorate of Training & Placement',
      phone: '080 4536 6666',
      email: 'director.tp@msruas.ac.in'
    },
    {
      role: 'Student Affairs',
      subtitle: 'Assistant Director — Student Affairs',
      phone: '080 4536 6666',
      email: 'ad.sa@msruas.ac.in'
    },
    {
      role: 'General Queries',
      subtitle: 'Director — Admissions',
      phone: '080 4536 6616',
      email: 'director.admissions@msruas.ac.in'
    }
  ],
  attendancePolicy: {
    distinctionThreshold: 85,
    minimumEligibility: 75,
    formulaLabel: '((Present + Late) / (Total Sessions − Excused)) × 100',
    statuses: [
      { code: 'P', label: 'Present', countsAsAttended: true, countsInTotal: true },
      { code: 'A', label: 'Absent', countsAsAttended: false, countsInTotal: true },
      { code: 'L', label: 'Late', countsAsAttended: true, countsInTotal: true },
      { code: 'E', label: 'Excused / OD', countsAsAttended: false, countsInTotal: false }
    ]
  },
  assets: {
    peenyaCampus: '/assets/peenya-campus.png',
    techCampusLab: '/assets/tech-campus-lab.png',
    logo: '/assets/ruas-logo.png'
  }
};
