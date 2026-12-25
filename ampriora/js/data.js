/**
 * AMPRIORA — Core Domain Seed Data & Crisp SVG Icon Library
 * Interconnected career profiles, dream company tracks, opportunities, teams,
 * assessments, community feed, messenger threads, and personality coaching.
 */
window.AMPRIORA_ICONS = (function () {
  const PATHS = {
    home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20h14V9.5"/><path d="M9.5 20v-6h5v6"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 20c1.8-3.8 4.8-5.5 8-5.5s6.2 1.7 8 5.5"/>',
    briefcase: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M3 12h18"/>',
    zap: '<polygon points="13 2 4 14 11 14 10 22 20 10 13 10 13 2"/>',
    file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/>',
    award: '<circle cx="12" cy="9" r="6"/><path d="M8.5 14.2 7 22l5-2.8L17 22l-1.5-7.8"/>',
    mic: '<rect x="9" y="2" width="6" height="11" rx="3"/><path d="M5 10a7 7 0 0 0 14 0"/><line x1="12" y1="17" x2="12" y2="22"/><line x1="8" y1="22" x2="16" y2="22"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    code: '<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>',
    calculator: '<rect x="4" y="2" width="16" height="20" rx="2"/><line x1="8" y1="6" x2="16" y2="6"/><line x1="8" y1="11" x2="8.01" y2="11"/><line x1="12" y1="11" x2="12.01" y2="11"/><line x1="16" y1="11" x2="16.01" y2="11"/><line x1="8" y1="15" x2="8.01" y2="15"/><line x1="12" y1="15" x2="12.01" y2="15"/><line x1="16" y1="15" x2="16.01" y2="15"/>',
    qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3z"/><path d="M18 18h3v3h-3z"/><path d="M14 20h2"/><path d="M20 14v2"/>',
    chat: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    sparkles: '<path d="m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/><path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15z"/>',
    moon: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
    refresh: '<polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
    check: '<polyline points="20 6 9 17 4 12"/>',
    clipboard: '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M9 14l2 2 4-4"/>',
    calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
    bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>',
    compass: '<circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>',
    search: '<circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
    flame: '<path d="M12 2c1.5 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-4.8 3-6.5.2 1.8 1.2 2.8 2 2.8 0-2.2 0-4.3 0-6.3z"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.79 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>'
  };

  function svg(name, size = 16, cls = '') {
    const body = PATHS[name] || PATHS.compass;
    return `<span class="amp-icon ${cls}" aria-hidden="true"><svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg></span>`;
  }

  return { svg };
})();

window.AMPRIORA_DATA = {
  companies: [],

  nonTechSkillPresets: [
    { name: 'Banking & Financial Literacy', category: 'Banking', level: 70 },
    { name: 'Financial Risk & Accounting', category: 'Banking', level: 65 },
    { name: 'KYC & Compliance Operations', category: 'Banking', level: 68 },
    { name: 'Quantitative Aptitude & Excel', category: 'Banking', level: 72 },
    { name: 'Team Sports & Athletics', category: 'Sports', level: 74 },
    { name: 'Sports Conditioning & Nutrition', category: 'Sports', level: 68 },
    { name: 'Tournament Operations', category: 'Sports', level: 66 },
    { name: 'Dance & Stage Choreography', category: 'Dance & Arts', level: 72 },
    { name: 'Rhythm & Musical Phrasing', category: 'Dance & Arts', level: 70 },
    { name: 'Stage Blocking & Production', category: 'Dance & Arts', level: 64 },
    { name: 'SQL & Data Analytics', category: 'Technical', level: 72 },
    { name: 'Linux & CI/CD Automation', category: 'Technical', level: 68 },
    { name: 'Network Security & IAM', category: 'Technical', level: 66 },
    { name: 'Product Sense & Metrics', category: 'Technical', level: 70 },
    { name: 'Public Speaking & Debate', category: 'Soft Skills', level: 75 }
  ],

  defaultProfile: {
    name: 'Aarav Sharma',
    handle: 'aarav-sharma',
    headline: 'B.Tech CSE Junior · Full-Stack & Distributed Systems Builder',
    university: 'IIIT Hyderabad · Class of 2027',
    location: 'Hyderabad, India',
    gpa: '8.9 / 10.0',
    email: 'aarav.sharma@ampriora.edu',
    github: 'github.com/aarav-builds',
    linkedin: 'linkedin.com/in/aaravsharma',
    portfolioUrl: 'aaravbuilds.dev',
    avatarUrl: '',
    availability: 'Open to Internships & L3 Roles · 2027 Batch',
    bio: 'CS undergraduate passionate about resilient backend architectures, developer tooling, and bridging AI workflows into practical student products. Actively preparing for L3 Software Engineering roles.',
    targetCompanyId: '',
    streakDays: 14,
    xp: 2480,
    skills: [
      { name: 'Python', level: 74, verified: false, category: 'Language' },
      { name: 'Java', level: 68, verified: false, category: 'Language' },
      { name: 'C++', level: 62, verified: false, category: 'Language' },
      { name: 'JavaScript & React', level: 82, verified: true, category: 'Frontend' },
      { name: 'Data Structures & Algorithms', level: 71, verified: false, category: 'CS Core' },
      { name: 'System Design', level: 54, verified: false, category: 'Architecture' },
      { name: 'Cloud & Distributed Systems', level: 48, verified: false, category: 'Cloud' },
      { name: 'Communication & STAR', level: 66, verified: false, category: 'Soft Skills' },
      { name: 'Banking & Financial Literacy', level: 64, verified: false, category: 'Banking' },
      { name: 'Team Sports & Athletics', level: 72, verified: false, category: 'Sports' },
      { name: 'Dance & Stage Choreography', level: 60, verified: false, category: 'Dance & Arts' }
    ],
    education: [
      {
        school: 'International Institute of Information Technology (IIIT-H)',
        degree: 'B.Tech in Computer Science & Engineering',
        period: '2023 – 2027',
        detail: 'Coursework: Data Structures, Operating Systems, Computer Networks, Distributed Systems, DBMS'
      }
    ],
    experience: [
      {
        role: 'Software Engineering Intern',
        org: 'FinPulse Labs',
        period: 'May 2026 – Jul 2026',
        bullets: [
          'Reduced API P95 latency by 34% by introducing Redis read-through caching across 6 microservices.',
          'Built automated webhook retry queues processing 120k daily events with zero duplicate settlements.'
        ]
      }
    ],
    projects: [
      {
        id: 'proj-1',
        title: 'PulseMesh — Distributed Cron & Telemetry Engine',
        stack: ['Java', 'Redis', 'Docker', 'WebSockets'],
        impact: 'Handles 5,000 concurrent job heartbeats with sub-120ms failover detection.',
        link: 'github.com/aarav-builds/pulsemesh'
      },
      {
        id: 'proj-2',
        title: 'StudySync AI — Collaborative Lecture Graph',
        stack: ['React', 'Python', 'FastAPI', 'PostgreSQL'],
        impact: 'Used by 420+ campus students to turn lecture transcripts into spaced-repetition flashcards.',
        link: 'github.com/aarav-builds/studysync'
      },
      {
        id: 'proj-3',
        title: 'EdgeCacheKV — Lock-Free In-Memory Store',
        stack: ['C++', 'TCP Sockets', 'CMake'],
        impact: 'Achieves 92k ops/sec benchmark throughput with LRU eviction and snapshot persistence.',
        link: 'github.com/aarav-builds/edgecache'
      }
    ],
    certifications: [
      { title: 'AWS Certified Cloud Practitioner', issuer: 'Amazon Web Services', year: '2026' },
      { title: 'AMPRIORA JavaScript & React Verified', issuer: 'AMPRIORA Proctored', year: '2026' }
    ],
    achievements: [
      'Winner — Smart India Campus Hackathon 2026 (FinTech Track, 180 teams)',
      'Top 4% Global Rank — CodeForces Div 2 Round #964',
      'Dean’s Merit List for Academic Excellence (4 consecutive semesters)'
    ]
  },

  // Companies post jobs directly on the portal — starts empty by default
  opportunities: [],

  teammates: [
    {
      id: 'tm-1',
      name: 'Meera Nair',
      college: 'NIT Trichy · CSE \'27',
      avatarColor: '#E11D48',
      hasSkills: ['JavaScript & React', 'Figma UI/UX', 'Tailwind'],
      lookingFor: 'Backend Developer (Java / Python / APIs)',
      hackathon: 'Agentic AI & Cloud Builders Hackathon',
      bio: 'Built 4 hackathon-winning frontends with micro-animations & accessible design systems. Need a rock-solid backend & deployment partner!',
      badges: ['React Verified', 'Design Lead'],
      status: 'Available this weekend'
    },
    {
      id: 'tm-2',
      name: 'Rohan Kulkarni',
      college: 'BITS Pilani · AI & DS \'26',
      avatarColor: '#4F46E5',
      hasSkills: ['Python', 'PyTorch', 'FastAPI', 'Vector DBs'],
      lookingFor: 'Frontend Engineer & Product Pitch Lead',
      hackathon: 'Agentic AI & Cloud Builders Hackathon',
      bio: 'Working on a multi-agent code review pipeline. Need a React/UI builder + strong presenter for finals.',
      badges: ['Python Verified', '2× Hack Winner'],
      status: '2 slots open'
    },
    {
      id: 'tm-3',
      name: 'Zoya Khan',
      college: 'DTU Delhi · Software Eng \'27',
      avatarColor: '#059669',
      hasSkills: ['C++', 'Data Structures & Algorithms', 'Kubernetes'],
      lookingFor: 'Frontend / Full-Stack + Cloud Architect',
      hackathon: 'ICPC / FinTech Buildathon',
      bio: 'Competitive programmer (Expert on CF) transitioning into distributed cloud tooling. Looking for product-minded teammates.',
      badges: ['C++ Verified', 'DSA Top 5%'],
      status: 'Ready to team up'
    },
    {
      id: 'tm-4',
      name: 'Devansh Patel',
      college: 'VIT Vellore · CSE \'27',
      avatarColor: '#D97706',
      hasSkills: ['Java', 'Spring Boot', 'PostgreSQL', 'Docker'],
      lookingFor: 'ML Engineer or UI/UX Designer',
      hackathon: 'Smart Campus Innovation Sprint',
      bio: 'Experienced in payment gateways, auth systems, and clean REST contracts. Happy to own backend + DevOps.',
      badges: ['Java Verified'],
      status: 'Open for invites'
    },
    {
      id: 'tm-5',
      name: 'Ananya Verma',
      college: 'SRCC Delhi · Finance & FinTech \'27',
      avatarColor: '#0F766E',
      hasSkills: ['Banking & Financial Literacy', 'Financial Risk & Accounting', 'Excel Modeling', 'Communication & STAR'],
      lookingFor: 'Backend Developer & Data Visualizer for FinTech Case',
      hackathon: 'National FinTech & Banking Compliance Challenge',
      bio: 'Led campus finance cell audits and KYC automation case studies. Looking for tech builders to pair product + finance.',
      badges: ['Banking Verified', 'Case Finalist'],
      status: 'Available now'
    },
    {
      id: 'tm-6',
      name: 'Kabir Malhotra',
      college: 'Symbiosis Pune · Sports & Cultural Lead',
      avatarColor: '#EA580C',
      hasSkills: ['Team Sports & Athletics', 'Tournament Operations', 'Dance & Stage Choreography', 'Stage Blocking & Production'],
      lookingFor: 'Full-Stack App Builder for College Fest & Sports Tracker',
      hackathon: 'Inter-University Sports & Cultural Tech Sprint',
      bio: 'Varsity athletics captain & stage choreographer organizing 1,200+ participant fests. Need a developer for live scoring & scheduling.',
      badges: ['Sports Verified', 'Cultural Head'],
      status: 'Ready this week'
    }
  ],

  assessments: [
    {
      id: 'python',
      name: 'Python Engineering',
      domain: 'Tech',
      position: 'Backend / Python Engineer',
      level: 'Basic',
      badgeTitle: 'AMPRIORA Python Verified',
      durationSec: 360,
      passingPct: 75,
      difficulty: 'Basic · Backend / Python',
      proctored: true,
      description: 'Covers Python internals, generators, async I/O, data structures, and mixed MCQ / True-False / Short-Answer checks.',
      questions: [
        {
          type: 'mcq',
          level: 'Basic',
          q: 'What is the time complexity of checking membership `x in s` for a Python `set` on average vs worst case?',
          opts: ['O(1) average, O(n) worst case', 'O(log n) average, O(n) worst case', 'O(1) both average and worst case', 'O(n) average, O(n log n) worst case'],
          ans: 0,
          explain: 'Python sets are hash tables: average lookup is O(1), while pathological hash collisions degrade to O(n).'
        },
        {
          type: 'mcq',
          level: 'Basic',
          q: 'Why does using a mutable object like `[]` as a default function argument cause unexpected behavior?',
          opts: ['Lists are copied by reference on every call', 'Default argument expressions are evaluated once at function definition time', 'Python allocates default arguments on the stack', 'The GIL locks mutable defaults across threads'],
          ans: 1,
          explain: 'Default values are bound once when `def` executes, so the same list instance is shared across calls.'
        },
        {
          type: 'mcq',
          level: 'Medium',
          q: 'Which statement about Python generators (`yield`) is true?',
          opts: ['They materialize all items in memory before iteration begins', 'They compute values lazily on demand and maintain local execution state', 'They cannot be used inside `for` loops', 'They bypass `StopIteration` when exhausted'],
          ans: 1,
          explain: 'Generators suspend frame state between `yield` points and yield items lazily with O(1) memory overhead.'
        },
        {
          type: 'mcq',
          level: 'Intermediate',
          q: 'In `asyncio`, what happens if you call a blocking `time.sleep(5)` inside a coroutine instead of `await asyncio.sleep(5)`?',
          opts: ['It runs in a background thread automatically', 'It blocks the entire event loop, stalling all other concurrent tasks', 'Python raises a RuntimeWarning and skips the sleep', 'It only pauses the current coroutine'],
          ans: 1,
          explain: '`time.sleep` blocks the OS thread running the event loop; `asyncio.sleep` yields control back to the loop.'
        },
        {
          type: 'mcq',
          level: 'Intermediate',
          q: 'What is the Global Interpreter Lock (GIL) in CPython primarily restricting?',
          opts: ['Multiple processes from running on multiple CPU cores', 'Multiple native threads from executing Python bytecode simultaneously in one process', 'Network sockets from opening in async mode', 'Garbage collection of cyclic objects'],
          ans: 1,
          explain: 'The CPython GIL ensures only one thread executes Python bytecode at a time per process; `multiprocessing` bypasses it.'
        },
        {
          type: 'mcq',
          level: 'Basic',
          q: 'What is the difference between `is` and `==` in Python?',
          opts: ['`is` compares object identity (memory reference), while `==` compares value equality', '`==` compares memory addresses only', 'They are identical for lists and dicts', '`is` invokes `__eq__()` while `==` checks `id()`'],
          ans: 0,
          explain: '`is` tests `id(a) == id(b)` (same object instance), whereas `==` invokes `__eq__()` to compare values.'
        },
        {
          type: 'tf',
          level: 'Basic',
          q: 'True or False: Using `with open("data.txt") as f:` guarantees `__exit__` runs to close the file even if an exception is raised inside the block.',
          opts: ['True', 'False'],
          ans: 0,
          explain: 'True — context managers automatically invoke `__exit__` on normal exit or exception, preventing leaked file handles.'
        },
        {
          type: 'short',
          level: 'Medium',
          q: 'Answer the following: Explain the difference between `copy.copy(x)` and `copy.deepcopy(x)` on a nested list like `[[1, 2], [3, 4]]`.',
          expectedKeywords: ['shallow', 'reference', 'nested', 'recursive', 'independent', 'deep'],
          minHits: 2,
          sampleAnswer: 'Shallow copy creates a new outer list but keeps shared references to nested inner lists, whereas deepcopy recursively clones all nested objects independently.',
          explain: 'Shallow copy shares references to nested inner objects; `deepcopy` recursively duplicates nested structures independently.'
        },
        {
          type: 'tf',
          level: 'Hard',
          q: 'True or False: A Python `list` can safely be used directly as a dictionary key because Python hashes lists dynamically at lookup time.',
          opts: ['True', 'False'],
          ans: 1,
          explain: 'False — Python `list` is unhashable (`TypeError`) because mutable keys could change their hash slot after insertion.'
        },
        {
          type: 'short',
          level: 'Advanced',
          q: 'Answer the following: Which decorator in Python’s `functools` standard library memoizes return values in O(1) lookup time, and why is it safe only for pure hashable inputs?',
          expectedKeywords: ['lru_cache', 'cache', 'memoize', 'hashable', 'pure', 'functools'],
          minHits: 2,
          sampleAnswer: '@functools.lru_cache (or @functools.cache) stores results keyed by hashable arguments in a dictionary cache for pure deterministic functions.',
          explain: '`@functools.lru_cache` / `@cache` memoizes return values keyed by hashable arguments, requiring deterministic pure behavior.'
        }
      ]
    },
    {
      id: 'java',
      name: 'Java & JVM Craftsmanship',
      domain: 'Tech',
      position: 'Java Enterprise Developer',
      level: 'Intermediate',
      badgeTitle: 'AMPRIORA Java Verified',
      durationSec: 360,
      passingPct: 75,
      difficulty: 'Intermediate · Java / JVM',
      proctored: true,
      description: 'Evaluates JVM concurrency, collections, immutability, streams, and mixed-format OOP design reasoning.',
      questions: [
        {
          type: 'mcq',
          level: 'Basic',
          q: 'If two Java objects are equal according to `equals()`, what MUST be true about their `hashCode()`?',
          opts: ['They must return distinct integers', 'They must return the exact same integer', 'hashCode() is ignored by HashMap', 'They must implement Comparable'],
          ans: 1,
          explain: 'The `equals`/`hashCode` contract requires equal objects to produce identical hash codes so hash-based collections locate keys properly.'
        },
        {
          type: 'mcq',
          level: 'Intermediate',
          q: 'Which Java structure provides thread-safe, lock-striped or CAS-based high-concurrency map reads without locking the entire map?',
          opts: ['Collections.synchronizedMap', 'Hashtable', 'ConcurrentHashMap', 'TreeMap'],
          ans: 2,
          explain: 'ConcurrentHashMap uses fine-grained bucket locking and CAS operations instead of coarse global synchronization.'
        },
        {
          type: 'mcq',
          level: 'Hard',
          q: 'What does declaring a field `volatile` in Java guarantee?',
          opts: ['Atomic increment operations like count++', 'Visibility of writes across threads and prevention of instruction reordering around it', 'Exclusive mutual exclusion like synchronized', 'Deep immutability of referenced objects'],
          ans: 1,
          explain: '`volatile` establishes happens-before visibility across threads, though compound operations like `count++` remain non-atomic.'
        },
        {
          type: 'mcq',
          level: 'Medium',
          q: 'In Java Streams, which operation is terminal (triggers pipeline execution)?',
          opts: ['filter()', 'map()', 'flatMap()', 'collect()'],
          ans: 3,
          explain: '`filter`, `map`, and `flatMap` are lazy intermediate operations; `collect()` triggers evaluation.'
        },
        {
          type: 'mcq',
          level: 'Intermediate',
          q: 'Why is `String` immutable in Java?',
          opts: ['So strings can use primitive stack memory only', 'For thread safety, String Pool caching, security (URLs/credentials), and safe HashMap key hashing', 'To prevent concatenation with `+`', 'Because JVM lacks heap resizing'],
          ans: 1,
          explain: 'Immutability lets Java cache hashcodes, share String Pool literals safely across threads, and prevent tampering.'
        },
        {
          type: 'mcq',
          level: 'Basic',
          q: 'When should `StringBuilder` be preferred over `String` concatenation (`+`) inside a loop?',
          opts: ['Never, `+` is always O(1)', 'In loops, because immutable `String` creates O(n^2) temporary objects whereas `StringBuilder` mutates an expandable buffer in O(n)', 'Only in multi-threaded servlets (`StringBuilder` is synchronized)', 'Only for numbers'],
          ans: 1,
          explain: 'Appending in a loop with `StringBuilder` avoids allocating and copying full strings on every iteration.'
        },
        {
          type: 'tf',
          level: 'Basic',
          q: 'True or False: `ArrayList.get(i)` runs in O(1) constant time with better CPU cache locality than `LinkedList.get(i)`.',
          opts: ['True', 'False'],
          ans: 0,
          explain: 'True — `ArrayList` backs elements with a contiguous array allowing instant O(1) offset indexing.'
        },
        {
          type: 'short',
          level: 'Medium',
          q: 'Answer the following: What problem does Java’s `try-with-resources` block solve, and which interface must resources implement?',
          expectedKeywords: ['autocloseable', 'close', 'leak', 'exception', 'resource', 'automatically'],
          minHits: 2,
          sampleAnswer: 'try-with-resources guarantees .close() runs automatically at scope exit even during exceptions, for objects implementing AutoCloseable.',
          explain: '`try-with-resources` deterministically calls `.close()` on `AutoCloseable` instances to prevent connection/stream leaks.'
        },
        {
          type: 'tf',
          level: 'Intermediate',
          q: 'True or False: A Java `record` automatically generates a constructor, accessor methods, `equals()`, `hashCode()`, and `toString()` for shallowly immutable data.',
          opts: ['True', 'False'],
          ans: 0,
          explain: 'True — `record` models compact immutable data carriers with synthesized boilerplate.'
        },
        {
          type: 'short',
          level: 'Advanced',
          q: 'Answer the following: Why do JVM Garbage Collectors allocate new objects into Young Generation (Eden) first rather than scanning the entire Old Generation on every GC?',
          expectedKeywords: ['generational', 'young', 'short', 'eden', 'fast', 'pause'],
          minHits: 2,
          sampleAnswer: 'Under the weak generational hypothesis most objects die young, so collecting Eden alone reclaims garbage quickly with low pause overhead.',
          explain: 'Most temporary allocations become unreachable rapidly; generational minor GC reclaims Eden cheaply without full-heap scans.'
        }
      ]
    },
    {
      id: 'cpp',
      name: 'C++ Systems & Memory',
      domain: 'Tech',
      position: 'Systems / C++ Developer',
      level: 'Hard',
      badgeTitle: 'AMPRIORA C++ Verified',
      durationSec: 360,
      passingPct: 75,
      difficulty: 'Hard · Systems C++',
      proctored: true,
      description: 'Tests RAII, move semantics, smart pointers, STL complexity, and undefined behavior avoidance across mixed formats.',
      questions: [
        {
          type: 'mcq',
          level: 'Basic',
          q: 'Which smart pointer enforces exclusive ownership and has zero reference-counting overhead?',
          opts: ['std::shared_ptr', 'std::unique_ptr', 'std::weak_ptr', 'std::auto_ptr'],
          ans: 1,
          explain: '`std::unique_ptr` models sole ownership with zero runtime overhead over a raw pointer in standard usage.'
        },
        {
          type: 'mcq',
          level: 'Medium',
          q: 'What is the primary purpose of `std::move(x)` in C++?',
          opts: ['It immediately relocates memory bytes on the heap', 'It casts `x` to an rvalue reference so move constructors/assignment can steal resources', 'It frees `x` after the current line', 'It deep-copies vectors faster'],
          ans: 1,
          explain: '`std::move` is an unconditional cast to an rvalue reference (`T&&`), enabling move semantics.'
        },
        {
          type: 'mcq',
          level: 'Intermediate',
          q: 'Why should base classes with virtual functions declare a `virtual` destructor?',
          opts: ['To allow multiple inheritance', 'To ensure deleting a derived object through a base pointer invokes the derived destructor', 'To prevent copy construction', 'To enable template specialization'],
          ans: 1,
          explain: 'Without a virtual destructor, `delete basePtr` triggers undefined behavior and leaks derived resources.'
        },
        {
          type: 'mcq',
          level: 'Medium',
          q: 'What happens to existing iterators of `std::vector` when `push_back` causes a capacity reallocation?',
          opts: ['Only the last iterator is invalidated', 'All iterators, pointers, and references to elements are invalidated', 'Iterators remain valid automatically', 'Only reverse iterators break'],
          ans: 1,
          explain: 'Reallocation moves elements to a new contiguous buffer, invalidating all prior iterators and references.'
        },
        {
          type: 'mcq',
          level: 'Intermediate',
          q: 'What does RAII (Resource Acquisition Is Initialization) achieve in C++?',
          opts: ['Manual `malloc`/`free` inside destructors only', 'Binding resource lifetime (locks, files, heap memory) to stack object scope so destructors release them safely on any exit path', 'Allocating all globals lazily at main()', 'Disabling stack unwinding on throw'],
          ans: 1,
          explain: 'RAII guarantees cleanup when stack objects go out of scope, even during exceptions.'
        },
        {
          type: 'mcq',
          level: 'Hard',
          q: 'What is the worst-case lookup complexity of `std::map` vs `std::unordered_map`?',
          opts: ['Both O(1)', '`std::map` is O(log n) (Red-Black Tree); `std::unordered_map` is O(1) average / O(n) worst-case hash collision', '`std::map` is O(n); `std::unordered_map` is O(log n)', 'Both O(n log n)'],
          ans: 1,
          explain: '`std::map` maintains sorted order via balanced BST (O(log n)); `unordered_map` is hash-indexed.'
        },
        {
          type: 'tf',
          level: 'Hard',
          q: 'True or False: `std::weak_ptr` increments the strong reference count of a `std::shared_ptr`, preventing deletion until all weak pointers expire.',
          opts: ['True', 'False'],
          ans: 1,
          explain: 'False — `std::weak_ptr` observes an object without owning it or incrementing the strong reference count, breaking reference cycles.'
        },
        {
          type: 'short',
          level: 'Hard',
          q: 'Answer the following: Why is `vec.emplace_back(args...)` often more efficient than `vec.push_back(Obj(args...))`?',
          expectedKeywords: ['in-place', 'construct', 'temporary', 'move', 'copy', 'buffer'],
          minHits: 2,
          sampleAnswer: 'emplace_back forwards arguments to construct the element directly in-place inside vector memory, avoiding a temporary object and move/copy.',
          explain: 'Perfect-forwarding constructs the object directly inside allocated storage without creating and moving a temporary.'
        },
        {
          type: 'tf',
          level: 'Advanced',
          q: 'True or False: Returning a `std::string_view` pointing to a local `std::string` destroyed at function return causes dangling memory / undefined behavior.',
          opts: ['True', 'False'],
          ans: 0,
          explain: 'True — `std::string_view` is non-owning; the underlying character buffer must outlive the view.'
        },
        {
          type: 'short',
          level: 'Advanced',
          q: 'Answer the following: How does `std::lock_guard<std::mutex>` prevent deadlocks compared to manual `.lock()` and `.unlock()` calls?',
          expectedKeywords: ['raii', 'scope', 'destructor', 'unlock', 'exception', 'exit'],
          minHits: 2,
          sampleAnswer: 'std::lock_guard uses RAII so its destructor automatically unlocks the mutex upon any scope exit or thrown exception.',
          explain: '`std::lock_guard` binds mutex ownership to stack scope so exceptions or early returns cannot skip `.unlock()`.'
        }
      ]
    },
    {
      id: 'dsa',
      name: 'Algorithms & System Problem Solving',
      domain: 'Tech',
      position: 'Software Engineer (SDE)',
      level: 'Hard',
      badgeTitle: 'AMPRIORA DSA Verified',
      durationSec: 360,
      passingPct: 75,
      difficulty: 'Hard · SDE Interview',
      proctored: true,
      description: 'Validates graph traversal, dynamic programming, sliding window, and data structure complexity across mixed formats.',
      questions: [
        {
          type: 'mcq',
          level: 'Basic',
          q: 'Which algorithm finds the shortest path in an unweighted graph in O(V + E) time?',
          opts: ['Dijkstra with Fibonacci Heap', 'Breadth-First Search (BFS)', 'Bellman-Ford', 'Floyd-Warshall'],
          ans: 1,
          explain: 'BFS explores layers in non-decreasing edge distance, guaranteeing shortest paths in unweighted graphs in O(V + E).'
        },
        {
          type: 'mcq',
          level: 'Intermediate',
          q: 'For an LRU Cache supporting O(1) `get` and `put`, which combination of data structures is optimal?',
          opts: ['Min-Heap + Array', 'Hash Map + Doubly Linked List', 'Balanced BST + Stack', 'Trie + Queue'],
          ans: 1,
          explain: 'A Hash Map gives O(1) key lookup while a Doubly Linked List allows O(1) node promotion and tail eviction.'
        },
        {
          type: 'mcq',
          level: 'Intermediate',
          q: 'When detecting a cycle in a directed graph via DFS, what indicates a cycle?',
          opts: ['Visiting any already-visited node', 'Encountering a node currently in the active recursion stack (grey node)', 'Having more edges than vertices', 'Finding two nodes with equal in-degree'],
          ans: 1,
          explain: 'In directed graphs, a back-edge to a node currently on the active recursion stack proves a cycle.'
        },
        {
          type: 'mcq',
          level: 'Hard',
          q: 'What is the amortized time complexity of Union-Find with path compression and union by rank per operation?',
          opts: ['O(log n)', 'O(α(n)) — inverse Ackermann, practically constant', 'O(√n)', 'O(1) strictly without compression'],
          ans: 1,
          explain: 'Combining union by rank/size with path compression achieves O(α(n)) amortized time per operation.'
        },
        {
          type: 'mcq',
          level: 'Medium',
          q: 'Which structure solves "Next Greater Element" or "Largest Rectangle in Histogram" in O(n) linear time?',
          opts: ['Balanced Binary Search Tree', 'Monotonic Stack', 'Floyd-Warshall Matrix', 'Disjoint Set Union'],
          ans: 1,
          explain: 'Each element is pushed and popped at most once on a monotonic stack, yielding O(n) total work.'
        },
        {
          type: 'mcq',
          level: 'Intermediate',
          q: 'To find the K-th largest element in a stream of N numbers cleanly without full sorting, which structure is ideal?',
          opts: ['Min-Heap of fixed size K — O(N log K)', 'Linked List of size N — O(N^2)', 'Stack — O(N)', 'Trie — O(K^2)'],
          ans: 0,
          explain: 'Maintaining a min-heap of size K keeps the K-th largest element always at the heap root in O(1) read / O(log K) update.'
        },
        {
          type: 'tf',
          level: 'Hard',
          q: 'True or False: Standard greedy Dijkstra’s algorithm still guarantees correct shortest paths when graphs contain negative edge weights.',
          opts: ['True', 'False'],
          ans: 1,
          explain: 'False — Dijkstra assumes path weights only increase; a later negative edge can create a shorter path to a previously settled node (use Bellman-Ford instead).'
        },
        {
          type: 'short',
          level: 'Medium',
          q: 'Answer the following: Explain what Kahn’s algorithm computes on a DAG using in-degree zero queues, and how it also detects cycles.',
          expectedKeywords: ['topological', 'in-degree', 'queue', 'cycle', 'visited', 'dag'],
          minHits: 2,
          sampleAnswer: 'Kahn’s algorithm outputs a topological ordering by repeatedly dequeuing in-degree-0 nodes; if processed count < V, a cycle exists.',
          explain: 'Repeatedly dequeuing zero in-degree vertices yields a topological order in O(V+E); remaining unprocessed nodes prove a cycle.'
        },
        {
          type: 'tf',
          level: 'Advanced',
          q: 'True or False: In 1D 0/1 Knapsack Dynamic Programming, iterating capacity `w` forwards (`0 -> W`) ensures each item is used at most once.',
          opts: ['True', 'False'],
          ans: 1,
          explain: 'False — forward iteration allows the same item to be reused multiple times (Unbounded Knapsack); 0/1 Knapsack iterates `w` backwards (`W` down to `wt[i]`).'
        },
        {
          type: 'short',
          level: 'Intermediate',
          q: 'Answer the following: Name the tree data structure that supports O(L) autocomplete prefix lookups where L is query word length, and briefly explain why.',
          expectedKeywords: ['trie', 'prefix', 'character', 'shared', 'edge', 'tree'],
          minHits: 2,
          sampleAnswer: 'A Trie (Prefix Tree) shares common string prefixes along character edges so lookup traverses only L characters.',
          explain: 'A Trie stores shared character prefixes along tree edges, enabling O(L) prefix search independent of dictionary size.'
        }
      ]
    },
    {
      id: 'sysdesign',
      name: 'System Design & Distributed Databases',
      domain: 'Tech',
      position: 'Distributed Systems Architect',
      level: 'Advanced',
      badgeTitle: 'AMPRIORA System Design Verified',
      durationSec: 360,
      passingPct: 75,
      difficulty: 'Advanced · Architecture',
      proctored: true,
      description: 'Covers caching strategies, consistent hashing, idempotency, sharding, and resilience patterns.',
      questions: [
        {
          type: 'mcq',
          level: 'Intermediate',
          q: 'Why does consistent hashing outperform simple `hash(key) % N` when scaling cache nodes?',
          opts: ['It eliminates network latency completely', 'Only ~1/N keys need remapping when a node is added or removed', 'It compresses keys automatically', 'It guarantees strong ACID consistency'],
          ans: 1,
          explain: 'Consistent hashing maps nodes and keys onto a ring so adding or removing a node only moves adjacent keys.'
        },
        {
          type: 'mcq',
          level: 'Medium',
          q: 'How do payment APIs prevent charging a user twice on client network retries?',
          opts: ['Using GET instead of POST', 'Enforcing an Idempotency-Key stored atomically with the transaction', 'Increasing the HTTP timeout to 5 minutes', 'Disabling TLS keep-alive'],
          ans: 1,
          explain: 'An Idempotency-Key lets the server recognize retried requests and return the original outcome safely.'
        },
        {
          type: 'mcq',
          level: 'Intermediate',
          q: 'In the CAP theorem, when a network partition (P) occurs, a distributed datastore must choose between:',
          opts: ['CPU and Memory', 'Consistency (C) and Availability (A)', 'Latency and Bandwidth', 'Replication and Caching'],
          ans: 1,
          explain: 'During a partition, nodes cannot both serve every request and guarantee linearizable consistency simultaneously.'
        },
        {
          type: 'mcq',
          level: 'Basic',
          q: 'Which caching pattern reads from the cache first and loads from the database into cache on a miss?',
          opts: ['Write-behind', 'Cache-aside (Lazy Loading)', 'Two-phase commit', 'Bloom-only routing'],
          ans: 1,
          explain: 'Cache-aside checks cache first, queries the DB on a miss, and populates the cache before returning.'
        },
        {
          type: 'mcq',
          level: 'Hard',
          q: 'In database scaling, what is the main difference between Read Replicas and Sharding?',
          opts: ['Read Replicas scale read throughput via full copies; Sharding partitions data subsets horizontally across nodes to scale writes and storage', 'They are identical terms', 'Sharding only works in Redis', 'Read Replicas scale write throughput exponentially'],
          ans: 0,
          explain: 'All writes still hit the primary with Read Replicas, whereas Sharding splits rows/keys across independent shards.'
        },
        {
          type: 'mcq',
          level: 'Advanced',
          q: 'What does a Circuit Breaker pattern do when a downstream microservice keeps timing out?',
          opts: ['Spawns infinite retries per request', 'Trips "Open" to fail fast (and return fallback), protecting caller threads and letting the downstream recover', 'Restarts the database server', 'Switches from TCP to UDP'],
          ans: 1,
          explain: 'Failing fast stops cascading thread exhaustion across dependent services.'
        },
        {
          type: 'tf',
          level: 'Hard',
          q: 'True or False: A Bloom Filter placed in front of SSTables can produce false negatives (falsely saying a stored key is absent).',
          opts: ['True', 'False'],
          ans: 1,
          explain: 'False — Bloom filters guarantee zero false negatives (possible false positives only), safely avoiding unnecessary disk reads.'
        },
        {
          type: 'short',
          level: 'Advanced',
          q: 'Answer the following: Explain what a "cache stampede" (thundering herd) is and two concrete ways to prevent it.',
          expectedKeywords: ['expire', 'hot', 'coalesc', 'singleflight', 'jitter', 'ttl', 'lock'],
          minHits: 2,
          sampleAnswer: 'When an expired hot key causes concurrent requests to overwhelm the DB, mitigate via singleflight request coalescing, mutex locking, or randomized TTL jitter.',
          explain: 'Request coalescing (`singleflight`) plus jittered TTLs prevent simultaneous DB slams when a hot key expires.'
        },
        {
          type: 'tf',
          level: 'Intermediate',
          q: 'True or False: Partitioned append-only logs in Kafka preserve message ordering globally across ALL partitions simultaneously.',
          opts: ['True', 'False'],
          ans: 1,
          explain: 'False — Kafka guarantees strict ordering within each individual partition, not globally across multiple partitions.'
        },
        {
          type: 'short',
          level: 'Hard',
          q: 'Answer the following: Why is a Token Bucket or Sliding Window Counter preferred over a Fixed Window Counter for API rate limiting?',
          expectedKeywords: ['burst', 'boundary', 'spike', 'smooth', 'double', '2x'],
          minHits: 2,
          sampleAnswer: 'Fixed window counters allow up to 2x burst spikes right across window boundaries; sliding window or token bucket smooths traffic cleanly.',
          explain: 'Fixed windows allow double-quota boundary bursts around minute rollovers; token bucket / sliding window smooths bursts.'
        }
      ]
    },
    {
      id: 'banking',
      name: 'Banking, Finance & KYC Essentials',
      domain: 'Banking',
      position: 'Retail & Operations Banker',
      level: 'Basic',
      badgeTitle: 'AMPRIORA Banking Verified',
      durationSec: 360,
      passingPct: 75,
      difficulty: 'Basic · Banking',
      proctored: true,
      description: 'Evaluates retail & corporate banking fundamentals, KYC compliance, monetary policy (Repo Rate), NPAs, and liquidity ratios.',
      questions: [
        {
          type: 'mcq',
          level: 'Basic',
          q: 'What does KYC stand for in banking and financial compliance?',
          opts: ['Keep Your Capital', 'Know Your Customer', 'Key Yield Calculation', 'Know Your Credit'],
          ans: 1,
          explain: 'KYC (Know Your Customer) is the mandatory identity and risk verification process banks perform to prevent fraud and money laundering.'
        },
        {
          type: 'mcq',
          level: 'Basic',
          q: 'When a central bank (such as the RBI) increases the Repo Rate, what is the typical impact on commercial bank loan interest rates?',
          opts: ['Loan interest rates usually decrease', 'Loan interest rates usually increase to curb inflation', 'Savings accounts are automatically frozen', 'Foreign exchange reserves double immediately'],
          ans: 1,
          explain: 'A higher Repo Rate makes borrowing from the central bank costlier for commercial banks, which generally raises lending rates to cool inflation.'
        },
        {
          type: 'mcq',
          level: 'Medium',
          q: 'In banking terminology, a loan whose principal or interest remains overdue for more than 90 days is commonly classified as a:',
          opts: ['Fixed Deposit (FD)', 'Non-Performing Asset (NPA)', 'Current Account', 'Letter of Credit'],
          ans: 1,
          explain: 'Under standard banking norms, a credit facility overdue beyond 90 days ceases to generate income and is classified as a Non-Performing Asset (NPA).'
        },
        {
          type: 'mcq',
          level: 'Medium',
          q: 'Which financial ratio measures an organization’s ability to cover short-term obligations using its current assets?',
          opts: ['Current Ratio (Current Assets / Current Liabilities)', 'Debt-to-Equity Ratio', 'Price-to-Earnings (P/E) Ratio', 'Gross Profit Margin'],
          ans: 0,
          explain: 'Current Ratio divides Current Assets by Current Liabilities to evaluate short-term liquidity.'
        },
        {
          type: 'mcq',
          level: 'Basic',
          q: 'What does AML stand for in banking risk and regulatory compliance?',
          opts: ['Asset Margin Lending', 'Anti-Money Laundering', 'Automated Micro-Ledger', 'Annual Mortgage Liability'],
          ans: 1,
          explain: 'AML (Anti-Money Laundering) encompasses transaction monitoring, suspicious activity reporting, and KYC controls.'
        },
        {
          type: 'mcq',
          level: 'Intermediate',
          q: 'If a corporate borrower has EBIT of ₹24 Cr and annual interest expense of ₹6 Cr, what is its Interest Coverage Ratio?',
          opts: ['0.25x', '4.0x', '6.0x', '18.0x'],
          ans: 1,
          explain: 'Interest Coverage Ratio = EBIT / Interest Expense = 24 / 6 = 4.0x, showing comfortable debt-servicing headroom.'
        },
        {
          type: 'tf',
          level: 'Basic',
          q: 'True or False: A higher CASA Ratio (Current & Savings Account share) lowers a bank’s average cost of funds and improves Net Interest Margin (NIM).',
          opts: ['True', 'False'],
          ans: 0,
          explain: 'True — current and savings deposits carry zero or low interest compared to term deposits, boosting NIM.'
        },
        {
          type: 'short',
          level: 'Medium',
          q: 'Answer the following: Explain what Cash Reserve Ratio (CRR) is and what happens to bank lending liquidity if the central bank raises CRR.',
          expectedKeywords: ['deposit', 'reserve', 'central bank', 'rbi', 'liquidity', 'lending'],
          minHits: 2,
          sampleAnswer: 'CRR is the minimum deposit share banks must hold with the central bank; raising CRR locks more cash and tightens lending liquidity.',
          explain: 'Higher CRR requires commercial banks to park more reserves with the central bank, reducing lendable funds.'
        },
        {
          type: 'tf',
          level: 'Medium',
          q: 'True or False: A higher Debt-to-Equity (D/E) ratio always lowers financial risk because interest expenses are tax-deductible.',
          opts: ['True', 'False'],
          ans: 1,
          explain: 'False — higher leverage increases fixed interest commitments and solvency risk during earnings downturns.'
        },
        {
          type: 'short',
          level: 'Intermediate',
          q: 'Answer the following: Distinguish SMA-0, SMA-1, and SMA-2 loan classifications by days past due (DPD) before an account turns NPA.',
          expectedKeywords: ['30', '60', '90', 'overdue', 'dpd', 'special mention'],
          minHits: 2,
          sampleAnswer: 'Special Mention Accounts flag early stress at 1-30 DPD (SMA-0), 31-60 DPD (SMA-1), and 61-90 DPD (SMA-2) prior to >90 DPD NPA.',
          explain: 'SMA-0 (1–30 DPD), SMA-1 (31–60 DPD), and SMA-2 (61–90 DPD) serve as early-warning triggers prior to 90-day NPA status.'
        }
      ]
    },
    {
      id: 'sports',
      name: 'Sports Management & Athletics',
      domain: 'Sports',
      position: 'Sports Coordinator & Coach',
      level: 'Basic',
      badgeTitle: 'AMPRIORA Sports Verified',
      durationSec: 360,
      passingPct: 75,
      difficulty: 'Basic · Sports Management',
      proctored: true,
      description: 'Covers tournament scheduling, athletic energy systems, sports injury first-aid (R.I.C.E.), and team coaching fundamentals.',
      questions: [
        {
          type: 'mcq',
          level: 'Basic',
          q: 'In a single-elimination (knockout) tournament with 16 teams, how many total matches are played to decide the champion?',
          opts: ['14', '15', '16', '32'],
          ans: 1,
          explain: 'Each match eliminates 1 team, and 15 teams must be eliminated to leave 1 champion (N − 1 = 15 matches).'
        },
        {
          type: 'mcq',
          level: 'Medium',
          q: 'Which energy system primarily fuels an explosive 100-meter sprint lasting ~10 seconds?',
          opts: ['Aerobic oxidative system', 'Anaerobic ATP-PC (alactic) system', 'Slow-twitch fat oxidation', 'Resting basal metabolism'],
          ans: 1,
          explain: 'Short, maximal-intensity bursts up to ~10 seconds rely predominantly on stored ATP and phosphocreatine (the anaerobic ATP-PC system).'
        },
        {
          type: 'mcq',
          level: 'Basic',
          q: 'For immediate first-aid care of a minor acute ankle sprain on the field, what does R.I.C.E. stand for?',
          opts: ['Run, Inhale, Cool, Exercise', 'Rest, Ice, Compression, Elevation', 'Recovery, Intensity, Cardio, Endurance', 'Rotate, Immobilize, Check, Evaluate'],
          ans: 1,
          explain: 'R.I.C.E. stands for Rest, Ice, Compression, and Elevation to control swelling and protect injured tissue.'
        },
        {
          type: 'mcq',
          level: 'Basic',
          q: 'In a single round-robin league where 6 teams play every other team once, how many total matches are scheduled?',
          opts: ['12', '15', '18', '30'],
          ans: 1,
          explain: 'Total matches = n(n − 1) / 2 = (6 × 5) / 2 = 15 matches.'
        },
        {
          type: 'mcq',
          level: 'Medium',
          q: 'In sports conditioning, what does VO2 max measure?',
          opts: ['Maximum vertical jump height', 'Maximum rate of oxygen consumption during intense exercise', 'Total sprint reaction time', 'Resting blood glucose level'],
          ans: 1,
          explain: 'VO2 max quantifies cardiorespiratory aerobic capacity — the highest volume of oxygen an athlete can utilize per minute per kg.'
        },
        {
          type: 'mcq',
          level: 'Intermediate',
          q: 'In a knockout bracket with 11 participating teams, how many first-round "byes" are awarded to reach a power-of-2 round of 8?',
          opts: ['3 byes', '5 byes', '6 byes', '2 byes'],
          ans: 1,
          explain: 'Next power of 2 is 16; number of byes = 16 − 11 = 5 byes (leaving 6 teams to play 3 preliminary matches, producing 8 quarterfinalists).'
        },
        {
          type: 'tf',
          level: 'Basic',
          q: 'True or False: Top-ranked teams are seeded into opposite bracket halves specifically so they do not eliminate each other in Round 1.',
          opts: ['True', 'False'],
          ans: 0,
          explain: 'True — balanced seeding protects competitive fairness so top seeds meet in semifinals/finals.'
        },
        {
          type: 'short',
          level: 'Medium',
          q: 'Answer the following: Explain what "periodization" means in athletic coaching and why cycles (macro/meso/micro) matter.',
          expectedKeywords: ['cycle', 'volume', 'intensity', 'peak', 'recovery', 'overtraining'],
          minHits: 2,
          sampleAnswer: 'Periodization divides training into structured macro/meso/micro cycles balancing volume, intensity, and recovery so athletes peak safely for competition.',
          explain: 'Planned workload and recovery cycles help athletes peak at competition time while preventing overtraining.'
        },
        {
          type: 'tf',
          level: 'Intermediate',
          q: 'True or False: After a demanding 90-minute match, athletes should consume pure fat and skip carbohydrates for 24 hours.',
          opts: ['True', 'False'],
          ans: 1,
          explain: 'False — carbohydrates paired with lean protein replenish depleted muscle glycogen and accelerate tissue repair.'
        },
        {
          type: 'short',
          level: 'Hard',
          q: 'Answer the following: What does the Acute:Chronic Workload Ratio (ACWR) monitor, and what numeric range keeps soft-tissue injury risk low?',
          expectedKeywords: ['workload', 'spike', 'baseline', '0.8', '1.3', 'injury'],
          minHits: 2,
          sampleAnswer: 'ACWR compares recent 1-week acute workload to 4-week chronic baseline; staying inside 0.8 to 1.3 prevents sudden overload injury spikes.',
          explain: 'ACWR tracks weekly load spikes against a 4-week rolling average, targeting the 0.8–1.3 sweet spot.'
        }
      ]
    },
    {
      id: 'dance',
      name: 'Dance, Rhythm & Choreography',
      domain: 'Dance & Arts',
      position: 'Choreographer & Ensemble Lead',
      level: 'Basic',
      badgeTitle: 'AMPRIORA Dance & Arts Verified',
      durationSec: 360,
      passingPct: 75,
      difficulty: 'Basic · Choreography',
      proctored: true,
      description: 'Tests choreography blocking, musical phrasing counts, stage orientation, and safe dancer conditioning practices.',
      questions: [
        {
          type: 'mcq',
          level: 'Basic',
          q: 'In choreography and stage direction, what does "blocking" refer to?',
          opts: ['Preventing dancers from improvising', 'Planning performers’ spatial positions, formations, and movement paths on stage', 'Stopping the music mid-track', 'Stretching calves before rehearsal'],
          ans: 1,
          explain: 'Blocking maps out where performers stand, transition, and form patterns across the stage during a routine.'
        },
        {
          type: 'mcq',
          level: 'Basic',
          q: 'Most contemporary, hip-hop, and commercial stage routines are structured in repeating musical phrases of:',
          opts: ['5 counts', '8 counts', '11 counts', '13 counts'],
          ans: 1,
          explain: 'Standard 4/4 choreography music groups two 4-beat measures into an 8-count phrasing cycle.'
        },
        {
          type: 'mcq',
          level: 'Basic',
          q: 'Why is a dynamic warm-up (joint mobility and light cardio) recommended before deep stretching prior to performance?',
          opts: ['It cools muscles down rapidly', 'It raises muscle temperature and blood flow, reducing strain injury risk', 'It eliminates the need for hydration', 'It lowers heart rate below resting'],
          ans: 1,
          explain: 'Increasing core and muscle temperature improves tissue elasticity and neuromuscular readiness before high-range movement.'
        },
        {
          type: 'mcq',
          level: 'Basic',
          q: 'In standard stage directions, moving a solo performer "downstage center" places them:',
          opts: ['At the back corner farthest from the audience', 'At the front-center closest to the audience', 'Offstage in the side wings', 'Behind the backdrop'],
          ans: 1,
          explain: 'Historically sloped stages angled down toward the audience, so "downstage center" is the front-center focal spot.'
        },
        {
          type: 'mcq',
          level: 'Medium',
          q: 'What does "syncopation" mean in rhythm and musicality?',
          opts: ['Dancing with zero music', 'Accentuating unexpected or off-beat subdivisions between main beats', 'Freezing in place for 8 counts', 'Repeating only step-touches'],
          ans: 1,
          explain: 'Syncopation emphasizes weak or off-beats ("&" counts), creating dynamic rhythmic texture in movement.'
        },
        {
          type: 'mcq',
          level: 'Medium',
          q: 'In group choreography, what creates a "canon" (rippling cascade) visual effect?',
          opts: ['Every dancer wears identical shoes', 'Performers execute the exact same movement phrase staggered sequentially one count or beat apart', 'The stage curtain drops mid-song', 'Tempo slows to half speed'],
          ans: 1,
          explain: 'A choreographic canon creates an eye-catching wave across formations using identical phrases offset in time.'
        },
        {
          type: 'tf',
          level: 'Basic',
          q: 'True or False: Using staggered "window" formations ensures performers in back rows remain visible between front-row gaps.',
          opts: ['True', 'False'],
          ans: 0,
          explain: 'True — window spacing preserves clean audience sightlines across multi-row ensembles.'
        },
        {
          type: 'short',
          level: 'Medium',
          q: 'Answer the following: What is "spotting" during pirouettes or chakkars, and why is it essential for dancers?',
          expectedKeywords: ['focus', 'gaze', 'point', 'dizziness', 'balance', 'rotation', 'head'],
          minHits: 2,
          sampleAnswer: 'Spotting means fixing your gaze on one focal point and whipping the head around per rotation to prevent dizziness and maintain axis alignment.',
          explain: 'Fixing eye gaze on one reference point per turn stabilizes balance and eliminates vertigo across rapid spins.'
        },
        {
          type: 'tf',
          level: 'Intermediate',
          q: 'True or False: A production "cue sheet" is strictly used to calculate costume tailoring budgets.',
          opts: ['True', 'False'],
          ans: 1,
          explain: 'False — a cue sheet synchronizes exact audio timestamps with lighting transitions, wing entrances, and blocking cues.'
        },
        {
          type: 'short',
          level: 'Intermediate',
          q: 'Answer the following: In Indian classical dance (e.g., Kathak/Bharatanatyam), what does `Tala` govern and what is `Sam`?',
          expectedKeywords: ['cycle', 'beat', 'rhythm', 'first', 'resolve', 'tihai'],
          minHits: 2,
          sampleAnswer: 'Tala is the repeating cyclic beat structure governing footwork and abhinaya, and Sam is Beat 1 where rhythmic phrases resolve.',
          explain: '`Tala` organizes cyclic rhythmic time intervals so compositions (`tihais`/`korvais`) land cleanly back on Beat 1 (`Sam`).'
        }
      ]
    },
    {
      id: 'banking-risk',
      name: 'Credit Risk, NPAs & Corporate Finance',
      domain: 'Banking',
      position: 'Credit Risk Analyst',
      level: 'Advanced',
      badgeTitle: 'AMPRIORA Credit & Risk Verified',
      durationSec: 360,
      passingPct: 75,
      difficulty: 'Advanced · Credit Risk',
      proctored: true,
      description: 'Assesses corporate underwriting, DSCR, working capital cycles, Basel capital adequacy, and NPA recovery rules.',
      questions: [
        {
          type: 'mcq',
          level: 'Intermediate',
          q: 'What does a Debt Service Coverage Ratio (DSCR) of 0.85x tell a credit underwriter?',
          opts: ['Operating cash flows exceed debt payments comfortably', 'Cash operating income covers only 85% of annual principal + interest obligations (repayment shortfall risk)', 'The firm has zero debt', 'EBITDA grew 85% YoY'],
          ans: 1,
          explain: 'DSCR < 1.0x indicates insufficient operating cash flow to meet scheduled debt obligations without external cash or restructuring.'
        },
        {
          type: 'mcq',
          level: 'Hard',
          q: 'What does Basel III CET1 (Common Equity Tier 1) ratio protect a commercial bank against?',
          opts: ['Marketing budget overruns', 'Unexpected credit and trading losses using core loss-absorbing shareholder equity divided by Risk-Weighted Assets', 'Retail ATM paper jams', 'Foreign currency holiday delays'],
          ans: 1,
          explain: 'CET1 measures a bank’s highest-quality capital buffer against risk-weighted exposures.'
        },
        {
          type: 'mcq',
          level: 'Medium',
          q: 'In working capital finance, what increases a borrower’s Cash Conversion Cycle (CCC)?',
          opts: ['Faster customer collections and quicker inventory turnover', 'Slower receivables collection (high DSO) and slow-moving inventory tying up cash', 'Zero supplier credit limits only', 'Higher cash sales percentage'],
          ans: 1,
          explain: 'Longer inventory holding days and receivable days stretch cash lock-up, raising working capital strain.'
        },
        {
          type: 'mcq',
          level: 'Intermediate',
          q: 'What distinguishes a Term Loan from a Cash Credit (CC) / Overdraft working capital facility?',
          opts: ['Both have fixed monthly EMIs for 15 years', 'A Term Loan funds fixed capex over a scheduled tenure; CC/Overdraft acts as a revolving limit for daily inventory/receivables', 'CC never charges interest', 'Term Loans have no maturity date'],
          ans: 1,
          explain: 'Working capital facilities revolve with Drawing Power against stock & debtors, while Term Loans amortize capex.'
        },
        {
          type: 'mcq',
          level: 'Hard',
          q: 'How is Net Interest Margin (NIM) calculated in bank profitability analysis?',
          opts: ['(Interest Earned − Interest Expended) / Average Earning Assets', 'Total Deposits / Branch Count', 'Fee Income / Operating Cost', 'Net NPA / Gross Advances'],
          ans: 0,
          explain: 'NIM measures core lending spread profitability relative to interest-earning assets.'
        },
        {
          type: 'mcq',
          level: 'Advanced',
          q: 'In Asset-Liability Management (ALM), what creates Liquidity Mismatch (structural gap) risk for a bank?',
          opts: ['Matching 1-year deposits with 1-year loans', 'Funding long-term 10–15 year loans predominantly with volatile short-term/overnight deposits', 'Holding excess Treasury bills', 'Zero exposure to interbank borrowing'],
          ans: 1,
          explain: 'Borrowing short and lending long exposes the bank to rollover and interest-rate shocks if depositors withdraw early.'
        },
        {
          type: 'tf',
          level: 'Intermediate',
          q: 'True or False: Net NPA equals Gross NPA minus total provisions already set aside by the bank against defaulted loans.',
          opts: ['True', 'False'],
          ans: 0,
          explain: 'True — Net NPA isolates the unprovided bad-loan exposure still weighing on the bank’s balance sheet.'
        },
        {
          type: 'short',
          level: 'Hard',
          q: 'Answer the following: Why do MSME underwriters cross-verify GSTR-2B/3B filings against bank statement credits?',
          expectedKeywords: ['circular', 'inflated', 'sales', 'turnover', 'fake', 'reconcile', 'revenue'],
          minHits: 2,
          sampleAnswer: 'Comparing bank credits with verified GST filings detects circular or inflated paper revenue and validates genuine sales turnover.',
          explain: 'GST-to-bank reconciliation stops circular paper billing and verifies real cash-generating sales.'
        },
        {
          type: 'tf',
          level: 'Hard',
          q: 'True or False: In Cash Credit limits, "Drawing Power" depends solely on the founder’s personal credit score rather than paid inventory and receivables.',
          opts: ['True', 'False'],
          ans: 1,
          explain: 'False — Drawing Power is computed monthly from eligible paid stock plus receivables minus stipulated margin.'
        },
        {
          type: 'short',
          level: 'Advanced',
          q: 'Answer the following: What guarantee does a Confirmed Letter of Credit (LC) provide to an international exporter?',
          expectedKeywords: ['bank', 'payment', 'compliant', 'document', 'undertaking', 'credit risk'],
          minHits: 2,
          sampleAnswer: 'A Confirmed LC substitutes buyer credit risk with an irrevocable bank payment undertaking once compliant shipping documents are presented.',
          explain: 'An LC assures bank payment to the exporter upon timely presentation of compliant shipping documents.'
        }
      ]
    },
    {
      id: 'sports-analytics',
      name: 'Match Analytics, Nutrition & Recovery',
      domain: 'Sports',
      position: 'Sports Performance Analyst',
      level: 'Intermediate',
      badgeTitle: 'AMPRIORA Sports Analytics Verified',
      durationSec: 360,
      passingPct: 75,
      difficulty: 'Intermediate · Sports Analytics',
      proctored: true,
      description: 'Covers tactical KPI analysis, lactate threshold, hydration recovery, biomechanics, and tournament integrity.',
      questions: [
        {
          type: 'mcq',
          level: 'Intermediate',
          q: 'Why do sports analysts prefer Expected Goals (xG) or Win Probability Added over raw final score alone?',
          opts: ['It ignores shooting accuracy', 'It quantifies shot/chance quality independently of short-term finishing variance', 'It counts stadium attendance', 'It removes goalkeeper saves'],
          ans: 1,
          explain: 'Expected value metrics separate repeatable tactical chance creation from lucky or unlucky finishing streaks.'
        },
        {
          type: 'mcq',
          level: 'Medium',
          q: 'What does an athlete’s "Lactate Threshold" indicate in endurance coaching?',
          opts: ['Point where resting heart rate stops', 'Highest sustained pace before blood lactate accumulates faster than the body can clear it', 'Maximum weight bench-pressed once', 'Minimum sleep needed'],
          ans: 1,
          explain: 'Raising lactate threshold allows athletes to sustain faster speeds longer before metabolic fatigue sets in.'
        },
        {
          type: 'mcq',
          level: 'Basic',
          q: 'During hot-weather tournaments, what fluid loss threshold (% of body weight) already impairs aerobic speed & decision focus?',
          opts: ['~2% body-mass dehydration', '25% body-mass loss only', '0.01%', 'Dehydration never affects reaction time'],
          ans: 0,
          explain: 'As little as 2% fluid deficit measurably degrades thermoregulation, sprint repeatability, and tactical cognition.'
        },
        {
          type: 'mcq',
          level: 'Intermediate',
          q: 'In matchday team scheduling, what does a "tapering" phase in the final 7–10 days before finals achieve?',
          opts: ['Triples training volume overnight', 'Reduces training volume while keeping sharpness/intensity so fatigue clears and peak performance emerges', 'Skips all warmups', 'Eliminates protein intake'],
          ans: 1,
          explain: 'Tapering dissipates accumulated neuromuscular fatigue while retaining cardiovascular and technical sharpness.'
        },
        {
          type: 'mcq',
          level: 'Medium',
          q: 'What does GPS Wearable "High-Speed Running (HSR) Distance" help coaching staffs optimize?',
          opts: ['Referee hand signals', 'Match-equivalent hamstring conditioning and substitution timing before soft-tissue strain', 'Media broadcast angles', 'Locker room paint color'],
          ans: 1,
          explain: 'Exposing players gradually to match-speed sprint volumes builds hamstring resilience without sudden overload.'
        },
        {
          type: 'mcq',
          level: 'Hard',
          q: 'Why do cricket and football tactical analysts study "Phase Splits" (e.g., Powerplay vs Death Overs or Final 15 Minutes)?',
          opts: ['Broadcast commercial lengths', 'Game dynamics, risk appetite, and fatigue shift sharply across match phases, demanding specialized lineups', 'Total grass height changes', 'Rulebooks reset at halftime'],
          ans: 1,
          explain: 'Phase-segmented analytics optimize bowling/substitution matchups when fatigue and tactical stakes peak.'
        },
        {
          type: 'tf',
          level: 'Medium',
          q: 'True or False: Prolonged 60-second static stretching immediately before a 100m sprint boosts maximal explosive force output.',
          opts: ['True', 'False'],
          ans: 1,
          explain: 'False — long pre-match static holds temporarily blunt maximal explosive force; dynamic mobility primes neuromuscular firing.'
        },
        {
          type: 'short',
          level: 'Intermediate',
          q: 'Answer the following: Under WADA anti-doping rules, what does the "Strict Liability" principle require of every athlete?',
          expectedKeywords: ['responsible', 'personally', 'intent', 'supplement', 'prohibited', 'sample'],
          minHits: 2,
          sampleAnswer: 'Strict Liability holds athletes personally responsible for any prohibited substance detected in their sample regardless of intent or supplement labels.',
          explain: 'Athletes remain personally liable even for accidental contamination, making supplement verification critical.'
        },
        {
          type: 'tf',
          level: 'Basic',
          q: 'True or False: In round-robin group ties, objective tie-breakers such as head-to-head record and Net Run Rate / Goal Difference come before a random draw of lots.',
          opts: ['True', 'False'],
          ans: 0,
          explain: 'True — athletic performance metrics resolve group standings before any random tie-break.'
        },
        {
          type: 'short',
          level: 'Hard',
          q: 'Answer the following: Which three recovery pillars deliver the highest physiological return during a multi-day championship?',
          expectedKeywords: ['sleep', 'glycogen', 'carbohydrate', 'protein', 'hydration', 'electrolyte'],
          minHits: 2,
          sampleAnswer: 'Quality sleep (8-9 hours), carbohydrate/protein nutrition replenishment, and targeted fluid-electrolyte hydration anchor tournament recovery.',
          explain: 'Sleep quality, glycogen/protein replenishment, and hydration outperform passive gimmicks.'
        }
      ]
    },
    {
      id: 'dance-production',
      name: 'Stage Production, Cueing & Classical Rhythm',
      domain: 'Dance & Arts',
      position: 'Stage Manager & Show Caller',
      level: 'Intermediate',
      badgeTitle: 'AMPRIORA Stage Production Verified',
      durationSec: 360,
      passingPct: 75,
      difficulty: 'Intermediate · Stage Production',
      proctored: true,
      description: 'Tests live concert show-calling, wing crossovers, lighting/audio cues, spatial symmetry, and rhythmic phrasing.',
      questions: [
        {
          type: 'mcq',
          level: 'Basic',
          q: 'What is the role of the Stage Manager ("Show Caller") during a live multi-act dance production?',
          opts: ['Only designing costumes', 'Calling precise lighting, sound, curtain, and performer entrance cues in real time from the prompt desk', 'Selling tickets at the gate', 'Choreographing solos on stage'],
          ans: 1,
          explain: 'The Stage Manager runs the technical cue sheet live so audio, lighting, and wing entrances align seamlessly.'
        },
        {
          type: 'mcq',
          level: 'Basic',
          q: 'On a proscenium stage, what does "Stage Left" mean?',
          opts: ['Left side as viewed by the audience sitting in the hall', 'Left side from the performer’s perspective facing the audience', 'Behind the backstage exit door', 'Only the balcony seats'],
          ans: 1,
          explain: 'Stage Left and Stage Right are always defined from an actor/dancer standing on stage looking toward the audience.'
        },
        {
          type: 'mcq',
          level: 'Medium',
          q: 'What does a "marley" dance floor surface provide compared to bare concrete or slippery polished tile?',
          opts: ['Mirrored reflection under lights', 'Controlled slip resistance and slight sprung shock absorption to protect ankles, knees, and shins', 'Loud tapping amplification', 'Zero maintenance cleaning'],
          ans: 1,
          explain: 'Sprung subfloors with vinyl marley topcoats reduce impact forces while preventing dangerous slips or floor-burns.'
        },
        {
          type: 'mcq',
          level: 'Medium',
          q: 'In sound engineering for dance showcases, why is a 2-second "pre-roll" or clean 4-beat count-in often edited into stage tracks?',
          opts: ['To extend song copyright', 'To let performers hit starting poses or darkness cues cleanly before Beat 1 hits', 'To lower bass frequencies', 'To test microphone batteries'],
          ans: 1,
          explain: 'Clean count-ins or blackout pre-rolls synchronize dancer readiness with the house sound technician.'
        },
        {
          type: 'mcq',
          level: 'Intermediate',
          q: 'In Indian classical choreography, what does `Laya` govern?',
          opts: ['Stage curtain color', 'The steady tempo/speed framework (Vilambit slow, Madhya medium, Drut fast) of movement and music', 'Number of spotlight gels', 'Audience seating order'],
          ans: 1,
          explain: '`Laya` defines tempo consistency across `Vilambit`, `Madhya`, and `Drut` speeds within a composition.'
        },
        {
          type: 'mcq',
          level: 'Hard',
          q: 'In lighting design for solo vs ensemble dance, why are "side lights" (booms) prized by choreographers?',
          opts: ['They blind the front row only', 'They sculpt three-dimensional body contours, muscle lines, and leaps sharply off the stage backdrop', 'They eliminate need for stage rehearsals', 'They cool down the theater'],
          ans: 1,
          explain: 'Cross/side boom lighting highlights dimensional movement silhouette without washing performers flat against backdrops.'
        },
        {
          type: 'tf',
          level: 'Basic',
          q: 'True or False: Backstage crossover passages behind the cyclorama must remain dark and silent during live acts so audience members do not see silhouettes or hear footsteps.',
          opts: ['True', 'False'],
          ans: 0,
          explain: 'True — dark silent crossovers protect stage illusion and prevent light leaks.'
        },
        {
          type: 'short',
          level: 'Intermediate',
          q: 'Answer the following: What happens during a "spacing rehearsal" before technical lights/sound run, and why is glow spike tape used?',
          expectedKeywords: ['dimension', 'mark', 'spike', 'stage', 'diagonal', 'formation', 'depth'],
          minHits: 2,
          sampleAnswer: 'Spacing rehearsal maps studio formations onto real stage depth/width using glow spike-tape marks so transitions and props stay safe.',
          explain: 'Spacing adjusts choreographer formations to real stage dimensions with spike-tape floor markers.'
        },
        {
          type: 'tf',
          level: 'Medium',
          q: 'True or False: Keeping dancers strictly upright at identical eye-level on every phrase creates stronger visual sculpture than varying high, medium, and floor levels.',
          opts: ['True', 'False'],
          ans: 1,
          explain: 'False — varying vertical planes (floorwork, plies, upright, leaps) creates three-dimensional sculptural contrast.'
        },
        {
          type: 'short',
          level: 'Hard',
          q: 'Answer the following: What is the safest live contingency protocol if the primary laptop/audio playback fails mid-show?',
          expectedKeywords: ['backup', 'channel b', 'groove', 'freeze', 'percussion', 'cue'],
          minHits: 2,
          sampleAnswer: 'Performers hold composure or rhythmic groove/percussion while the sound tech immediately triggers the hot-standby Channel B backup track.',
          explain: 'Live poise combined with an instant synced Channel B audio backup prevents show collapse.'
        }
      ]
    },
    {
      id: 'data-analyst',
      name: 'SQL Analytics, Cohort Metrics & Experimentation',
      domain: 'Tech',
      position: 'Data Analyst',
      level: 'Medium',
      badgeTitle: 'AMPRIORA Data Analyst Verified',
      durationSec: 360,
      passingPct: 75,
      difficulty: 'Medium · Data Analyst',
      proctored: true,
      description: 'Tests SQL window functions, funnel segmentation, A/B experimentation guardrails, and KPI integrity.',
      questions: [
        { type: 'mcq', level: 'Basic', q: 'Which SQL clause filters grouped aggregate rows (such as `COUNT(*) > 5`) after `GROUP BY` executes?', opts: ['WHERE', 'HAVING', 'ORDER BY', 'DISTINCT'], ans: 1, explain: '`WHERE` filters individual rows before grouping; `HAVING` filters groups after aggregation.' },
        { type: 'mcq', level: 'Medium', q: 'Which SQL window function assigns consecutive ranks without gaps when ties occur (`1, 1, 2`)?', opts: ['ROW_NUMBER()', 'RANK()', 'DENSE_RANK()', 'NTILE()'], ans: 2, explain: '`DENSE_RANK()` preserves contiguous integers across tied values without skipping numbers.' },
        { type: 'mcq', level: 'Medium', q: 'When joining `orders` to `users`, why can an unfiltered `LEFT JOIN` still drop unmatched left rows if you add `WHERE users.country = "IN"`?', opts: ['SQL runs INNER JOIN always', 'Filtering NULL right-table columns inside `WHERE` converts the outer join effectively into an inner join', 'LEFT JOIN ignores WHERE', 'NULL equals every string'], ans: 1, explain: 'Move right-table predicates into the `ON` clause when preserving unmatched left rows.' },
        { type: 'mcq', level: 'Intermediate', q: 'What is Sample Ratio Mismatch (SRM) in an A/B experiment?', opts: ['High user satisfaction', 'Observed split (e.g., 54%/46%) deviates statistically from the intended 50%/50% assignment, indicating randomization bias', 'Too much statistical power', 'Missing dashboard title'], ans: 1, explain: 'SRM signals broken traffic allocation or telemetry bugs that invalidate A/B conclusions.' },
        { type: 'mcq', level: 'Hard', q: 'Why do analysts compare cohorts (e.g., Week-0 signup groups) rather than overall blended retention?', opts: ['Cohorts hide churn', 'Blended averages mix new signup spikes with mature users, masking true retention decay', 'Cohorts eliminate SQL joins', 'Only cohorts work in Excel'], ans: 1, explain: 'Cohort curves isolate behavioral retention changes over user age cleanly.' },
        { type: 'mcq', level: 'Intermediate', q: 'When reporting skewed SaaS order revenue with extreme enterprise outliers, which summary statistic best reflects the typical customer?', opts: ['Mean alone', 'Median (50th percentile) alongside p90/IQR', 'Standard error only', 'Sum divided by zero'], ans: 1, explain: 'The median resists extreme right-tail skewness far better than the arithmetic mean.' },
        { type: 'tf', level: 'Basic', q: 'True or False: Correlation between two KPIs proves one metric directly caused the change in the other.', opts: ['True', 'False'], ans: 1, explain: 'False — confounding variables, seasonality, or reverse causality frequently create spurious correlation.' },
        { type: 'short', level: 'Medium', q: 'Answer the following: Daily checkout conversion drops 18% overnight while traffic is flat. Name two SQL/segment checks you run first to isolate the root cause.', expectedKeywords: ['device', 'payment', 'funnel', 'null', 'version', 'cohort', 'etl'], minHits: 2, sampleAnswer: 'Slice the step funnel by device/OS, app version, and payment gateway, and verify ETL tables for missing/null events.', explain: 'Step-level funnel slicing plus pipeline null/schema checks rapidly pinpoint localized bugs vs telemetry outages.' },
        { type: 'tf', level: 'Hard', q: 'True or False: Peeking at A/B test p-values daily and stopping early the moment `p < 0.05` inflates false-positive error rates.', opts: ['True', 'False'], ans: 0, explain: 'True — optional stopping without sequential testing adjustments dramatically raises Type I false positives.' },
        { type: 'short', level: 'Advanced', q: 'Answer the following: Why must an A/B experiment pair a primary metric (like CTR) with guardrail metrics (like bounce rate or retention)?', expectedKeywords: ['clickbait', 'retention', 'quality', 'harm', 'trade-off', 'guardrail', 'churn'], minHits: 2, sampleAnswer: 'Guardrail metrics ensure optimizing clicks does not silently harm retention, trust, or long-term conversion quality.', explain: 'Guardrails detect local optimization traps where short-term clicks rise while long-term user value drops.' }
      ]
    },
    {
      id: 'frontend-react',
      name: 'React Architecture, DOM & Web Vitals',
      domain: 'Tech',
      position: 'Frontend Engineer',
      level: 'Intermediate',
      badgeTitle: 'AMPRIORA Frontend Verified',
      durationSec: 360,
      passingPct: 75,
      difficulty: 'Intermediate · Frontend',
      proctored: true,
      description: 'Covers React state reconciliation, list virtualization, Core Web Vitals, accessibility, and XSS/CSP defense.',
      questions: [
        { type: 'mcq', level: 'Basic', q: 'Why does React require a stable, unique `key` prop when rendering dynamic lists?', opts: ['To style CSS borders', 'To match elements cleanly across renders during reconciliation without remounting state or mixing DOM nodes', 'To encrypt state in localStorage', 'To disable event bubbling'], ans: 1, explain: 'Stable keys let React track item identity across insertions, removals, and reorders.' },
        { type: 'mcq', level: 'Medium', q: 'What problem does list virtualization (windowing) solve for a 10,000-row table?', opts: ['Encrypts JSON payloads', 'Renders only the visible viewport rows (~20–40 DOM nodes), keeping scrolling at 60fps', 'Removes browser CSS rules', 'Stores rows inside cookies'], ans: 1, explain: 'Rendering thousands of offscreen DOM nodes overwhelms layout/paint; windowing keeps DOM size constant.' },
        { type: 'mcq', level: 'Intermediate', q: 'Which Core Web Vital measures unexpected visual element shifting during page load?', opts: ['LCP (Largest Contentful Paint)', 'CLS (Cumulative Layout Shift)', 'TTFB (Time to First Byte)', 'FID'], ans: 1, explain: 'CLS quantifies layout instability caused by unsized images, ads, or dynamically injected banners.' },
        { type: 'mcq', level: 'Medium', q: 'How do you prevent excessive API calls when a user types rapidly into a live search box?', opts: ['Infinite setInterval polling', 'Debouncing the input handler (e.g., 250–300ms) and aborting stale fetches with `AbortController`', 'Using `document.write()`', 'Disabling keyboard events'], ans: 1, explain: 'Debouncing + `AbortController` prevents wasted requests and out-of-order stale response races.' },
        { type: 'mcq', level: 'Hard', q: 'Which security risk arises when inserting untrusted user strings via `innerHTML` or `dangerouslySetInnerHTML`?', opts: ['CORS preflight caching', 'Cross-Site Scripting (XSS) allowing attacker script execution', 'Memory leak in CSS grid', 'SQL injection inside CSS'], ans: 1, explain: 'Unescaped HTML injection allows malicious `<script>` or event-handler execution in the victim session.' },
        { type: 'mcq', level: 'Basic', q: 'Why do interactive controls prefer native `<button>` elements over clickable `<div>` tags?', opts: ['Divs cannot hold text', 'Native `<button>` provides built-in keyboard focus, Enter/Space activation, and screen-reader semantics automatically', 'Buttons run faster JavaScript loops', 'Divs block HTTPS'], ans: 1, explain: 'Semantic HTML elements deliver built-in WCAG accessibility and keyboard operability.' },
        { type: 'tf', level: 'Basic', q: 'True or False: Putting array index `i` as a React `key` is safe even when users reorder, filter, or delete rows with form inputs inside them.', opts: ['True', 'False'], ans: 1, explain: 'False — index keys shift when rows reorder/delete, causing mismatched component state across wrong items.' },
        { type: 'short', level: 'Intermediate', q: 'Answer the following: Give two concrete optimizations to improve Largest Contentful Paint (LCP) on a sluggish web page.', expectedKeywords: ['preload', 'image', 'compress', 'split', 'defer', 'cdn', 'cache'], minHits: 2, sampleAnswer: 'Preload the hero image/font, serve WebP/AVIF responsive sizes via CDN, and code-split render-blocking JS bundles.', explain: 'Prioritizing hero media loading and shrinking render-blocking JavaScript directly cuts LCP.' },
        { type: 'tf', level: 'Hard', q: 'True or False: In `useEffect`, omitting cleanup for subscriptions or timers on component unmount causes memory leaks and stale state updates.', opts: ['True', 'False'], ans: 0, explain: 'True — returning a cleanup function cancels timers, listeners, and in-flight requests cleanly on unmount.' },
        { type: 'short', level: 'Advanced', q: 'Answer the following: How does a Content Security Policy (CSP) header mitigate damage even if an XSS injection bug slips into frontend code?', expectedKeywords: ['script', 'origin', 'inline', 'block', 'restrict', 'policy'], minHits: 2, sampleAnswer: 'CSP whitelists trusted script origins and blocks unauthorized inline scripts or eval execution at the browser level.', explain: 'Strict CSP directives prevent browsers from executing injected inline scripts or loading external attacker payloads.' }
      ]
    },
    {
      id: 'cloud-devops',
      name: 'Cloud, Containers & Zero-Downtime CI/CD',
      domain: 'Tech',
      position: 'Cloud & DevOps Engineer',
      level: 'Hard',
      badgeTitle: 'AMPRIORA Cloud & DevOps Verified',
      durationSec: 360,
      passingPct: 75,
      difficulty: 'Hard · Cloud & DevOps',
      proctored: true,
      description: 'Validates Docker multi-stage builds, Kubernetes probes, blue-green/canary rollouts, IAM least privilege, and observability.',
      questions: [
        { type: 'mcq', level: 'Basic', q: 'Why do production Dockerfiles use multi-stage builds?', opts: ['To run 5 containers per Dockerfile', 'To compile inside a builder image and copy only minimal runtime artifacts into a small, hardened final image', 'To disable container networking', 'To store database passwords inside ENV'], ans: 1, explain: 'Multi-stage builds eliminate compilers/dev tools from production images, reducing size and CVE attack surface.' },
        { type: 'mcq', level: 'Medium', q: 'In Kubernetes, what is the difference between a `livenessProbe` and a `readinessProbe`?', opts: ['They are identical', '`readinessProbe` controls whether a Pod receives Service traffic; `livenessProbe` triggers Pod restart when deadlocked', 'Liveness scales CPU cores', 'Readiness deletes PersistentVolumes'], ans: 1, explain: 'Failing readiness cleanly removes a warming/busy pod from load balancers without killing it.' },
        { type: 'mcq', level: 'Intermediate', q: 'What does Infrastructure as Code (IaC — e.g., Terraform) prevent compared to manual cloud console clicks?', opts: ['All runtime application bugs', 'Configuration drift, undocumented manual edits, and non-reproducible environments', 'TLS certificate expiration', 'Python syntax errors'], ans: 1, explain: 'Declarative IaC versions infrastructure state so staging and production stay consistent and auditable.' },
        { type: 'mcq', level: 'Hard', q: 'How do you apply a breaking database column rename with zero downtime while old and new app pods run concurrently?', opts: ['Rename column immediately in one SQL script', 'Expand-and-contract: add new column, dual-write/backfill, switch reads, then drop old column in a later release', 'Turn off production traffic for 2 hours', 'Delete the table'], ans: 1, explain: 'Backward-compatible expand-contract migrations guarantee old pods do not crash during rolling deployments.' },
        { type: 'mcq', level: 'Intermediate', q: 'Which IAM principle limits blast radius if one microservice credential is compromised?', opts: ['Shared root API key across all services', 'Principle of Least Privilege (per-service scoped permissions + short-lived tokens)', 'Hardcoding `.env` secrets in public Git repos', 'Wildcard `*:*` policies'], ans: 1, explain: 'Scoped least-privilege IAM roles restrict lateral movement across unrelated cloud resources.' },
        { type: 'mcq', level: 'Hard', q: 'In Canary deployments, what guides automated progression from 5% traffic to 100%?', opts: ['Developer intuition alone', 'SLO metrics such as p95/p99 latency, 5xx error rates, and saturation thresholds', 'Random clock intervals only', 'Total lines of CSS'], ans: 1, explain: 'Automated canary gates promote or roll back based on live error/latency SLIs.' },
        { type: 'tf', level: 'Basic', q: 'True or False: Committing `.env` files containing production database passwords to Git is safe as long as you delete them in a later commit.', opts: ['True', 'False'], ans: 1, explain: 'False — secrets remain in Git commit history and must be revoked/rotated immediately and kept out of VCS.' },
        { type: 'short', level: 'Hard', q: 'Answer the following: Explain the difference between Metrics, Logs, and Distributed Traces (the three pillars of observability).', expectedKeywords: ['metric', 'log', 'trace', 'latency', 'event', 'request', 'service'], minHits: 3, sampleAnswer: 'Metrics track numeric time-series health (CPU/error rate), logs record discrete events, and traces follow a single request across microservices.', explain: 'Combining numeric metrics, structured logs, and distributed request traces pinpoints both *that* and *where* latency occurred.' },
        { type: 'tf', level: 'Medium', q: 'True or False: Blue-Green deployment keeps two identical environments so traffic can switch back instantly if errors spike.', opts: ['True', 'False'], ans: 0, explain: 'True — keeping the previous "Blue" environment warm allows near-instant rollback via load balancer switching.' },
        { type: 'short', level: 'Advanced', q: 'Answer the following: Why must containerized apps log to `stdout`/`stderr` and treat container filesystems as ephemeral?', expectedKeywords: ['ephemeral', 'restart', 'collector', 'stdout', 'lost', 'stateless'], minHits: 2, sampleAnswer: 'Containers can reschedule or restart anytime wiping local disk; stdout streams let cluster agents ship logs reliably.', explain: 'Stateless containers lose local disk on restarts; shipping stdout logs externally preserves auditability.' }
      ]
    },
    {
      id: 'financial-modeling',
      name: 'DCF Valuation & 3-Statement Modeling',
      domain: 'Banking',
      position: 'Financial / Investment Analyst',
      level: 'Medium',
      badgeTitle: 'AMPRIORA Financial Modeling Verified',
      durationSec: 360,
      passingPct: 75,
      difficulty: 'Medium · Financial Analyst',
      proctored: true,
      description: 'Assesses 3-statement linkages, Free Cash Flow (FCFF), WACC, DCF sensitivity, and valuation multiples.',
      questions: [
        { type: 'mcq', level: 'Basic', q: 'If Depreciation increases by ₹10 Cr (tax rate 25%), what happens to Net Income and Operating Cash Flow?', opts: ['Net Income drops ₹7.5 Cr; Cash Flow rises ₹2.5 Cr (tax shield)', 'Both rise ₹10 Cr', 'Cash Flow drops ₹10 Cr', 'Neither changes'], ans: 0, explain: 'Depreciation reduces EBIT by ₹10 Cr (saving ₹2.5 Cr tax), and adding back non-cash ₹10 Cr leaves +₹2.5 Cr net cash.' },
        { type: 'mcq', level: 'Medium', q: 'Which formula computes Unlevered Free Cash Flow (FCFF) cleanly?', opts: ['EBIT(1 − T) + D&A − CapEx − ΔNet Working Capital', 'Net Income + Dividends', 'Revenue − COGS', 'Total Assets / Debt'], ans: 0, explain: 'FCFF measures cash available to all debt and equity capital providers before financing flows.' },
        { type: 'mcq', level: 'Intermediate', q: 'In DCF valuation, what does WACC represent?', opts: ['Company profit margin', 'Blended after-tax cost of equity and debt weighted by target capital structure, used to discount FCFF', 'Annual inventory turnover', 'Maximum bank overdraft'], ans: 1, explain: 'Discounting FCFF at WACC matches enterprise-wide cash flows with enterprise-wide cost of capital.' },
        { type: 'mcq', level: 'Medium', q: 'Why does EV/EBITDA often outperform P/E when comparing capital-intensive peers with different debt loads?', opts: ['EBITDA is always cash', 'EV/EBITDA is capital-structure neutral and ignores varying leverage and tax distortions', 'P/E includes Enterprise Value', 'EBITDA excludes revenue'], ans: 1, explain: 'Enterprise Value accounts for debt and cash, making EV/EBITDA cleaner across differing capital structures.' },
        { type: 'mcq', level: 'Intermediate', q: 'Why can a fast-growing company show rising Net Income while burning Operating Cash Flow?', opts: ['Zero inventory', 'Surging Accounts Receivable and Inventory (working capital cash drain) faster than cash collections', 'Paid off zero bills', 'High bank balance'], ans: 1, explain: 'Booking credit sales raises accrual profit immediately while tying cash up in receivables.' },
        { type: 'mcq', level: 'Basic', q: 'On a balanced Balance Sheet, Total Assets always equal:', opts: ['Revenue + Expenses', 'Liabilities + Shareholders’ Equity', 'Operating Cash Flow only', 'EBITDA × 2'], ans: 1, explain: 'The fundamental accounting identity enforces Assets = Liabilities + Equity across every linked period.' },
        { type: 'tf', level: 'Medium', q: 'True or False: Increasing the perpetual terminal growth rate `g` above long-run nominal GDP growth produces credible DCF valuations.', opts: ['True', 'False'], ans: 1, explain: 'False — a perpetual growth rate exceeding GDP implies a single firm eventually outweighs the entire economy.' },
        { type: 'short', level: 'Hard', q: 'Answer the following: Once you compute Enterprise Value (EV) from a DCF, how do you bridge from EV to Equity Value?', expectedKeywords: ['debt', 'cash', 'subtract', 'add', 'minority', 'preferred'], minHits: 2, sampleAnswer: 'Equity Value = Enterprise Value − Total Debt − Preferred Stock − Minority Interest + Cash & marketable securities.', explain: 'Subtracting non-equity claims (debt, minority interest) and adding cash yields Equity Value.' },
        { type: 'tf', level: 'Basic', q: 'True or False: Buying ₹50 Cr of new machinery (CapEx) immediately reduces Net Income by ₹50 Cr on the Income Statement in Year 1.', opts: ['True', 'False'], ans: 1, explain: 'False — CapEx is capitalized on the Balance Sheet (cash outflow in Investing Cash Flow) and expensed gradually via Depreciation.' },
        { type: 'short', level: 'Advanced', q: 'Answer the following: If Terminal Value represents 82% of your DCF Enterprise Value, what two checks validate your model?', expectedKeywords: ['sensitivity', 'wacc', 'multiple', 'exit', 'forecast', 'horizon', 'growth'], minHits: 2, sampleAnswer: 'Build a 2D WACC vs terminal-growth sensitivity table, cross-check implied EV/EBITDA exit multiple, and extend explicit forecast years.', explain: 'Sensitivity tables plus peer exit-multiple checks catch aggressive terminal-value assumptions.' }
      ]
    },
    {
      id: 'banking-kyc-ops',
      name: 'KYC, AML Compliance & Treasury Ops',
      domain: 'Banking',
      position: 'KYC / AML Compliance Analyst',
      level: 'Intermediate',
      badgeTitle: 'AMPRIORA KYC & AML Verified',
      durationSec: 360,
      passingPct: 75,
      difficulty: 'Intermediate · Compliance',
      proctored: true,
      description: 'Covers Customer Due Diligence (CDD/EDD), beneficial ownership (UBO), PEP screening, STR triggers, and structuring detection.',
      questions: [
        { type: 'mcq', level: 'Basic', q: 'When does Enhanced Due Diligence (EDD) become mandatory over standard Customer Due Diligence (CDD)?', opts: ['Low-risk student accounts', 'High-risk profiles such as Politically Exposed Persons (PEPs), opaque shell structures, or high-risk jurisdictions', 'Small ATM withdrawals', 'Zero-balance salary credits'], ans: 1, explain: 'Risk-based AML frameworks mandate EDD and senior sign-off for PEPs and high-risk entities.' },
        { type: 'mcq', level: 'Medium', q: 'What does "smurfing / structuring" refer to in AML transaction monitoring?', opts: ['Automating branch queues', 'Splitting a large illicit cash sum into multiple small deposits just below reporting thresholds to evade detection', 'Encrypting SWIFT messages', 'Opening fixed deposits online'], ans: 1, explain: 'Structuring fragments cash transactions to skirt CTR/reporting triggers and is a classic STR indicator.' },
        { type: 'mcq', level: 'Intermediate', q: 'Why must corporate onboarding identify the Ultimate Beneficial Owner (UBO)?', opts: ['To print marketing flyers', 'To uncover the real natural persons controlling or owning significant equity behind layered corporate shells', 'To waive PAN verification', 'To set savings interest rates'], ans: 1, explain: 'Shell companies can mask sanctioned or illicit individuals unless natural-person UBOs are verified.' },
        { type: 'mcq', level: 'Medium', q: 'In AML surveillance, what distinguishes a "Layering" stage from "Placement"?', opts: ['Placement deposits physical illicit cash into the system; Layering moves funds rapidly across wires/accounts to disguise origin', 'Layering occurs only in vaults', 'Placement happens after integration', 'They are identical'], ans: 0, explain: 'Money laundering progresses through Placement -> Layering -> Integration.' },
        { type: 'mcq', level: 'Intermediate', q: 'If a client flags a suspected money-laundering pattern triggering a Suspicious Transaction Report (STR), what is strictly prohibited?', opts: ['Documenting facts internally', 'Tipping off the customer that an STR or compliance investigation is underway', 'Reviewing historical wires', 'Escalating to the Principal Officer'], ans: 1, explain: 'Tipping off violates statutory AML secrecy rules and compromises law-enforcement investigations.' },
        { type: 'mcq', level: 'Hard', q: 'Why do sanctions/OFAC screening systems use fuzzy string matching alongside exact checks?', opts: ['To make UI slower', 'To catch spelling transliterations, aliases, and minor character swaps in watchlist names', 'To waive document checks', 'To delete customer KYC photos'], ans: 1, explain: 'Fuzzy matching catches phonetic/transliteration variants while analysts adjudicate true vs false positives.' },
        { type: 'tf', level: 'Basic', q: 'True or False: A high-value corporate client with long bank history can verbally bypass mandatory KYC updates without document verification.', opts: ['True', 'False'], ans: 1, explain: 'False — statutory KYC/AML obligations apply strictly regardless of client size or relationship pressure.' },
        { type: 'short', level: 'Intermediate', q: 'Answer the following: Name two transaction red flags in a dormant MSME account that warrant an AML escalation review.', expectedKeywords: ['sudden', 'volume', 'round', 'wire', 'mismatch', 'foreign', 'turnover', 'dormant'], minHits: 2, sampleAnswer: 'Sudden high-volume round-amount wires inconsistent with declared turnover or rapid pass-through transfers across unrelated jurisdictions.', explain: 'Pass-through transfers inconsistent with known business turnover signal potential mule or laundering activity.' },
        { type: 'tf', level: 'Hard', q: 'True or False: Re-KYC periodic refresh cycles depend on customer risk rating (e.g., High-risk refreshed more frequently than Low-risk).', opts: ['True', 'False'], ans: 0, explain: 'True — regulatory guidelines mandate risk-based periodic KYC updation (commonly 2/8/10 years).' },
        { type: 'short', level: 'Advanced', q: 'Answer the following: How do compliance teams reduce alert fatigue from 90%+ false-positive sanctions hits without raising miss risk?', expectedKeywords: ['tuning', 'threshold', 'whitelist', 'secondary', 'dob', 'identifier', 'segment'], minHits: 2, sampleAnswer: 'Calibrate fuzzy-match thresholds by entity segment and apply secondary identifiers (DOB, passport/tax ID) with periodic backtesting.', explain: 'Risk-calibrated matching plus secondary-identifier disambiguation reduces noise while preserving recall.' }
      ]
    },
    {
      id: 'ca-audit',
      name: 'GST Reconciliation, Ind AS & Statutory Audit',
      domain: 'Banking',
      position: 'CA / Audit & Compliance',
      level: 'Hard',
      badgeTitle: 'AMPRIORA CA & Audit Verified',
      durationSec: 360,
      passingPct: 75,
      difficulty: 'Hard · CA & Statutory Audit',
      proctored: true,
      description: 'Covers GSTR-2B vs 3B ITC matching, Ind AS 115 revenue timing, audit sampling, internal controls, and cut-off testing.',
      questions: [
        { type: 'mcq', level: 'Intermediate', q: 'A client claims INR 42L Input Tax Credit in GSTR-3B while auto-drafted GSTR-2B shows only INR 31L. What is the compliance risk?', opts: ['Bonus refund from GSTN', 'Ineligible excess ITC claim subject to disallowance, reversal, and interest/penalty unless vendor files GSTR-1 cleanly', 'Automatic zero-rated export status', 'No audit note needed'], ans: 1, explain: 'GSTR-2B matching governs eligible ITC; excess unmatched claims face disallowance and interest exposure.' },
        { type: 'mcq', level: 'Hard', q: 'Under Ind AS 115 (IFRS 15), when can revenue from a 3-year software support contract paid upfront be recognized?', opts: ['100% on Day 1 invoice date', 'Over time as performance obligations are satisfied across the 3-year period (balance in Deferred Revenue)', 'Only after tax audit finishes', 'Recorded as Equity'], ans: 1, explain: 'Upfront cash for future service periods creates a Contract Liability / Deferred Revenue recognized ratably.' },
        { type: 'mcq', level: 'Medium', q: 'Which substantive audit procedure checks for fictitious year-end sales ("channel stuffing")?', opts: ['Checking office coffee bills', 'Reviewing post-year-end credit notes, sales returns, and shipping dispatch cut-off dates', 'Counting employee chairs', 'Checking logo fonts'], ans: 1, explain: 'Large January/April reversals right after year-end cut-off often expose premature revenue booking.' },
        { type: 'mcq', level: 'Intermediate', q: 'In statutory auditing, what does "Materiality" determine?', opts: ['Auditor office rent', 'Misstatement magnitude threshold reasonably capable of influencing economic decisions of financial statement users', 'Number of pages in annual report', 'Exact rupee rounding only'], ans: 1, explain: 'Materiality guides audit sample sizing, risk scoping, and misstatement evaluation.' },
        { type: 'mcq', level: 'Hard', q: 'What distinguishes a "Qualified Opinion" from an "Adverse Opinion" in an audit report?', opts: ['They mean clean statements', 'Qualified = material but NOT pervasive misstatement/limitation; Adverse = misstatements are BOTH material AND pervasive across financials', 'Adverse = highest praise', 'Qualified = unverified signatures only'], ans: 1, explain: 'Pervasiveness across the financial statements separates Qualified ("except for") from Adverse.' },
        { type: 'mcq', level: 'Intermediate', q: 'What is the purpose of Segregation of Duties (SoD) in internal financial controls?', opts: ['To double salaries', 'To prevent a single employee from both initiating, approving, and reconciling transactions (reducing fraud/error risk)', 'To merge audit and sales teams', 'To bypass vendor approvals'], ans: 1, explain: 'Separating authorization, custody, and recording blocks unilateral fraud and catches mistakes early.' },
        { type: 'tf', level: 'Medium', q: 'True or False: Under TDS (Tax Deducted at Source) rules, failing to deduct/deposit TDS on eligible vendor expenses can trigger expense disallowance in tax computation.', opts: ['True', 'False'], ans: 0, explain: 'True — statutory TDS non-compliance triggers partial/full expense disallowances plus penal interest.' },
        { type: 'short', level: 'Hard', q: 'Answer the following: Give two red flags an auditor checks when verifying high Accounts Receivable balances.', expectedKeywords: ['aging', 'dso', 'confirmation', 'overdue', 'provision', 'bad debt', 'related'], minHits: 2, sampleAnswer: 'Check spiking DSO / overdue >180-day aging buckets, related-party balances, and direct third-party debtor confirmations.', explain: 'Aging anomalies, concentration in related parties, and unconfirmed balances signal collectability or cutoff issues.' },
        { type: 'tf', level: 'Basic', q: 'True or False: Contingent Liabilities with only a possible (not probable) outflow are accrued directly as expenses on the Income Statement rather than disclosed in Notes.', opts: ['True', 'False'], ans: 1, explain: 'False — probable obligations create provisions; merely possible obligations are disclosed in Notes to Accounts.' },
        { type: 'short', level: 'Advanced', q: 'Answer the following: Explain what a "Going Concern" assessment evaluates during an audit.', expectedKeywords: ['12', 'liquid', 'continue', 'operation', 'default', 'cash', 'uncertainty'], minHits: 2, sampleAnswer: 'It evaluates whether the entity can continue normal operations for at least the next 12 months without forced liquidation or material insolvency uncertainty.', explain: 'Auditors test cash runways, debt covenants, and losses to confirm 12-month operating viability.' }
      ]
    },
    {
      id: 'sports-nutrition',
      name: 'Sports Nutrition, Hydration & Macro Fueling',
      domain: 'Sports',
      position: 'Sports Nutritionist',
      level: 'Medium',
      badgeTitle: 'AMPRIORA Sports Nutrition Verified',
      durationSec: 360,
      passingPct: 75,
      difficulty: 'Medium · Sports Nutrition',
      proctored: true,
      description: 'Assesses sweat-rate hydration plans, glycogen loading, protein synthesis timing, and supplement safety.',
      questions: [
        { type: 'mcq', level: 'Basic', q: 'Which nutrient serves as the primary fast-mobilized fuel during high-intensity intermittent team sports (football/hockey)?', opts: ['Muscle glycogen (carbohydrates)', 'Pure dietary fiber', 'Vitamin D alone', 'Sodium bicarbonate'], ans: 0, explain: 'High-intensity sprints rely heavily on muscle glycogen oxidation.' },
        { type: 'mcq', level: 'Medium', q: 'How do sports nutritionists measure an athlete’s individual fluid sweat rate during practice?', opts: ['Guessing from shirt color', 'Weighing athlete pre- and post-session adjusted for fluid intake and urine loss', 'Measuring vertical jump', 'Counting water bottles in locker room'], ans: 1, explain: 'Body-mass change plus intake volume gives accurate hourly sweat loss in L/hr.' },
        { type: 'mcq', level: 'Intermediate', q: 'What post-workout leucine-rich protein dose generally optimizes muscle protein synthesis (MPS) for a 70kg athlete?', opts: ['2g protein once daily', '20–30g high-quality protein spaced every 3–4 hours', '150g protein in one sitting only', 'Zero protein after evening matches'], ans: 1, explain: 'Post-training ~0.3–0.4 g/kg bolus feedings maximize anabolic signaling cleanly.' },
        { type: 'mcq', level: 'Medium', q: 'Why do endurance athletes practice race-day fueling ("gut training") weeks ahead of competition?', opts: ['To shrink stomach size', 'To upregulate intestinal SGLT1/GLUT5 glucose-fructose transporters and avoid GI distress', 'To burn fat faster without water', 'To eliminate electrolyte needs'], ans: 1, explain: 'Training carbohydrate absorption boosts tolerance at 60–90g/hr race intake.' },
        { type: 'mcq', level: 'Intermediate', q: 'Which certification marks help competitive athletes verify supplements against WADA banned-substance contamination?', opts: ['Homemade sticker', 'Third-party batch testing seals like Informed-Sport / NSF Certified for Sport', 'Sugar-free label only', 'High-caffeine seal'], ans: 1, explain: 'Batch-tested sports seals minimize accidental contamination risks.' },
        { type: 'mcq', level: 'Basic', q: 'Why must pre-event meals (~3 hours prior) keep fat and heavy insoluble fiber modest?', opts: ['Fat delays gastric emptying, risking heaviness or GI cramping at kick-off', 'Fiber stops glycogen absorption forever', 'Fat freezes electrolytes', 'Carbs require zero digestion'], ans: 0, explain: 'Low-fat, moderate-protein, carb-focused pre-match meals clear the stomach comfortably.' },
        { type: 'tf', level: 'Basic', q: 'True or False: Losing even ~2% of body weight through unreplaced sweat impairs reaction speed and repeated sprint endurance.', opts: ['True', 'False'], ans: 0, explain: 'True — mild dehydration degrades plasma volume, thermoregulation, and cognitive alertness.' },
        { type: 'short', level: 'Medium', q: 'Answer the following: Why do multi-hour hot-weather events require electrolytes (especially sodium) alongside plain water?', expectedKeywords: ['sodium', 'hyponatremia', 'absorption', 'cramp', 'fluid', 'sweat', 'retention'], minHits: 2, sampleAnswer: 'Replacing sweat sodium maintains fluid retention, aids water absorption, and prevents dangerous hyponatremia from over-drinking plain water.', explain: 'Sodium preserves plasma osmolality and stops dilutional hyponatremia.' },
        { type: 'tf', level: 'Hard', q: 'True or False: Carbohydrate mouth rinsing during intense ~45–60 min bouts fails to trigger any central nervous system ergogenic effect.', opts: ['True', 'False'], ans: 1, explain: 'False — oral carbohydrate receptors activate brain motor/reward centers reducing perceived exertion cleanly.' },
        { type: 'short', level: 'Intermediate', q: 'Answer the following: Explain Relative Energy Deficiency in Sport (RED-S) and two warning signs coaches should monitor.', expectedKeywords: ['fatigue', 'injury', 'stress fracture', 'hormone', 'performance', 'calorie', 'intake'], minHits: 2, sampleAnswer: 'RED-S occurs when energy intake fails to match training expenditure, flagging via recurrent stress fractures, hormonal disruption, and chronic fatigue.', explain: 'Insufficient energy availability impairs bone health, immunity, hormonal balance, and performance.' }
      ]
    },
    {
      id: 'sports-rehab',
      name: 'Strength Periodization & Return-to-Play Rehab',
      domain: 'Sports',
      position: 'Strength & Rehab Specialist',
      level: 'Hard',
      badgeTitle: 'AMPRIORA Strength & Rehab Verified',
      durationSec: 360,
      passingPct: 75,
      difficulty: 'Hard · Strength & Rehab',
      proctored: true,
      description: 'Validates progressive overload, eccentric hamstring prep, return-to-play testing, and overtraining prevention.',
      questions: [
        { type: 'mcq', level: 'Medium', q: 'Which exercise specifically builds eccentric hamstring strength to protect sprinters against biceps femoris strains?', opts: ['Nordic hamstring lowers', 'Bicep curls', 'Seated wrist flexion', 'Static toe touches'], ans: 0, explain: 'Eccentric Nordic curls lengthen fascicles and cut high-speed hamstring tear rates.' },
        { type: 'mcq', level: 'Hard', q: 'What is the Rate of Force Development (RFD) and why does it matter more than slow 1RM alone in court sports?', opts: ['Body fat ratio', 'How rapidly an athlete generates force within 100–250ms ground-contact windows during cuts and jumps', 'Heart rate recovery only', 'Total protein consumed'], ans: 1, explain: 'Sprinting and cutting happen in <200ms, making explosive RFD critical.' },
        { type: 'mcq', level: 'Intermediate', q: 'Before clearing an ACL-rehab athlete to full team contact, what limb-symmetry threshold (LSI) on hop/strength tests is commonly targeted?', opts: ['50%', '>= 90% Limb Symmetry Index alongside clean movement mechanics', '25%', 'No testing needed after week 4'], ans: 1, explain: '>= 90% strength and hop symmetry reduces contralateral and graft re-injury risk.' },
        { type: 'mcq', level: 'Medium', q: 'What characterizes Delayed Onset Muscle Soreness (DOMS) compared to an acute muscle tear?', opts: ['DOMS peaks 24–72h post-unfamiliar eccentric load and eases with light warm-up; acute tears cause sharp localized onset immediately', 'Both require surgery', 'DOMS causes instant popping sensation', 'Acute tears improve during max sprints'], ans: 0, explain: 'Distinguishing benign DOMS from focal structural tears prevents severe aggravation.' },
        { type: 'mcq', level: 'Hard', q: 'During an in-season competitive week with matches every 4 days, how should strength volume change vs off-season?', opts: ['Maximize hypertrophy volume to failure daily', 'Shift to lower-volume, high-intent maintenance micro-dosing (~2–3 sets) early in the week to protect match freshness', 'Drop all strength training for 6 months', 'Run marathons on matchday-1'], ans: 1, explain: 'Low-volume, high-velocity maintenance preserves neuromuscular strength without lingering soreness.' },
        { type: 'mcq', level: 'Intermediate', q: 'Which breathing cue stabilizes spinal intra-abdominal pressure during heavy squats or deadlifts?', opts: ['Holding breath weakly in upper chest', '360-degree diaphragmatic brace (Valsalva) prior to descent', 'Exhaling forcefully at bottom hole', 'Tilting chin straight down'], ans: 1, explain: 'Circumferential core bracing protects lumbar shear stability.' },
        { type: 'tf', level: 'Medium', q: 'True or False: Performing plyometric depth jumps when an athlete shows severe knee valgus collapse on landing improves joint safety.', opts: ['True', 'False'], ans: 1, explain: 'False — master single-leg deceleration alignment and basic landing mechanics before intense depth jumps.' },
        { type: 'short', level: 'Hard', q: 'Answer the following: Outline a phased Return-to-Play (RTP) progression after an ankle sprain from acute care to match clearance.', expectedKeywords: ['range of motion', 'pain', 'strength', 'proprioception', 'agility', 'contact', 'clearance'], minHits: 2, sampleAnswer: 'Restore pain-free ROM and swelling control first, progress strength + single-leg proprioception balance, add linear jogging -> sharp agility -> full contact clearance.', explain: 'Criteria-based RTP gates tissue readiness at every mechanical intensity jump.' },
        { type: 'tf', level: 'Hard', q: 'True or False: Progressive tendon loading for Achilles/patellar tendinopathy often begins with controlled isometric holds before isotonic and energy-storage plyometrics.', opts: ['True', 'False'], ans: 0, explain: 'True — heavy/moderate isometric holds reduce tendon pain cleanly before progressing slow heavy strength and plyometrics.' },
        { type: 'short', level: 'Advanced', q: 'Answer the following: Explain "unilateral vs bilateral deficit" training and why single-leg work matters for field/court athletes.', expectedKeywords: ['single-leg', 'asymmetry', 'stability', 'change of direction', 'hip', 'balance'], minHits: 2, sampleAnswer: 'Sprinting, jumping, and cutting occur off one leg; single-leg work corrects side-to-side asymmetries and strengthens frontal-plane hip/knee stability.', explain: 'Unilateral training builds rotational/frontal stability directly transferable to sport.' }
      ]
    },
    {
      id: 'sports-biomechanics',
      name: 'Biomechanics, Telemetry & High-Performance Ops',
      domain: 'Sports',
      position: 'Biomechanics & High-Performance Lead',
      level: 'Advanced',
      badgeTitle: 'AMPRIORA Biomechanics Verified',
      durationSec: 360,
      passingPct: 75,
      difficulty: 'Advanced · Biomechanics',
      proctored: true,
      description: 'Covers force-plate asymmetries, impulse-momentum mechanics, kinetic-chain power, and telemetry decision frameworks.',
      questions: [
        { type: 'mcq', level: 'Intermediate', q: 'Using Newton’s impulse-momentum theorem (`F · Δt = m · Δv`), how does Countermovement Jump (CMJ) jump height increase?', opts: ['Shrinking propulsive impulse', 'Generating greater net vertical propulsive impulse relative to body mass prior to take-off', 'Landing stiff-legged only', 'Looking upward during flight'], ans: 1, explain: 'Net vertical impulse divided by mass dictates take-off velocity and jump height.' },
        { type: 'mcq', level: 'Hard', q: 'In throwing/striking biomechanics (cricket fast bowling, javelin, tennis serve), what is the "kinetic chain" summation principle?', opts: ['Using wrist muscles only', 'Sequential energy transfer from ground reaction -> hips -> trunk rotation -> shoulder -> distal hand/implement', 'Freezing hip rotation', 'Skipping core bracing'], ans: 1, explain: 'Proximal-to-distal momentum sequencing spares distal elbow/shoulder structures from overload.' },
        { type: 'mcq', level: 'Hard', q: 'What does a dual force-plate Countermovement Jump asymmetry > 15% typically prompt a high-performance team to check?', opts: ['Shoe color mismatch', 'Residual neuromuscular deficit, limb pain avoidance, or compensatory loading needing targeted unilateral re-testing', 'Ticket price inflation', 'Camera shutter angle'], ans: 1, explain: 'Persistent kinetic asymmetries signal unresolved rehab deficits or compensation patterns.' },
        { type: 'mcq', level: 'Advanced', q: 'In sprinting mechanics, why do elite sprinters produce higher vertical ground reaction force in shorter ground contact time (<90ms)?', opts: ['Over-striding far ahead of center of mass', 'High leg stiffness and aggressive downward strike directly beneath center of mass', 'Bending waist backwards', 'Slow heel-striking cadence'], ans: 1, explain: 'High vertical stiffness minimizes braking phase impulse and maximizes flight projection.' },
        { type: 'mcq', level: 'Hard', q: 'Why does high-speed 2D video kinematics require perpendicular camera alignment and high frame rate (120–240 fps)?', opts: ['To add dramatic blur', 'To eliminate parallax distortion and capture crisp foot-strike/release frames without motion smear', 'To lower file compression quality', 'To hide joint angles'], ans: 1, explain: 'High shutter/fps plus orthogonal setup preserves accurate joint-angle measurements.' },
        { type: 'mcq', level: 'Intermediate', q: 'When interpreting athlete GPS data, why should coaches combine external load (distance/sprints) with internal load (heart rate / session-RPE)?', opts: ['Internal load is always identical per km', 'Two athletes covering identical 8km may experience vastly different physiological stress based on heat, fitness, or fatigue', 'HR monitors replace GPS completely', 'RPE skips athlete sleep tracking'], ans: 1, explain: 'Matching internal stress to external output exposes hidden fatigue or illness early.' },
        { type: 'tf', level: 'Hard', q: 'True or False: Over-striding with foot contact far ahead of the center of mass generates horizontal braking impulse that slows sprinting velocity.', opts: ['True', 'False'], ans: 0, explain: 'True — striking too far ahead increases braking ground reaction forces and hamstring stretch strain.' },
        { type: 'short', level: 'Advanced', q: 'Answer the following: Explain the Reactive Strength Index (RSI = jump height / contact time) and what a falling RSI signals before competition.', expectedKeywords: ['fatigue', 'neuromuscular', 'contact', 'stiffness', 'stretch-shortening', 'readiness'], minHits: 2, sampleAnswer: 'RSI tracks stretch-shortening plyometric efficiency; dropping RSI with longer contact times signals neuromuscular fatigue requiring workload tapering.', explain: 'Drop-jump RSI offers a non-invasive marker of elastic neuromuscular readiness.' },
        { type: 'tf', level: 'Medium', q: 'True or False: Wearable wellness questionnaires should completely override objective strength and performance telemetry even when athletes hide soreness to play finals.', opts: ['True', 'False'], ans: 1, explain: 'False — athletes frequently under-report pain before finals, making objective force/HR/GPS markers essential.' },
        { type: 'short', level: 'Advanced', q: 'Answer the following: How do you convert noisy multi-metric telemetry (GPS + Force Plate + RPE) into a 1-minute actionable morning report for head coaches?', expectedKeywords: ['baseline', 'z-score', 'flag', 'threshold', 'traffic', 'actionable', 'outlier'], minHits: 2, sampleAnswer: 'Benchmark each metric against individual rolling baselines (z-score / red-amber-green flags) and surface only outlier athletes with concrete load adjustments.', explain: 'Individualized baseline flags cut dashboard noise and drive clear daily decisions.' }
      ]
    },
    {
      id: 'dance-sound-light',
      name: 'Live Stage Lighting, Acoustics & Cue Mixing',
      domain: 'Dance & Arts',
      position: 'Lighting & Sound Designer',
      level: 'Medium',
      badgeTitle: 'AMPRIORA Stage Tech Verified',
      durationSec: 360,
      passingPct: 75,
      difficulty: 'Medium · Lighting & Sound',
      proctored: true,
      description: 'Covers DMX lighting plots, side-boom sculpting, mic feedback control, gain staging, and live sound mixing.',
      questions: [
        { type: 'mcq', level: 'Basic', q: 'What protocol universally connects theatrical lighting consoles to stage dimmers, LED washes, and moving heads?', opts: ['HTML5', 'DMX512', 'Bluetooth Audio', 'SMTP'], ans: 1, explain: 'DMX512 controls up to 512 address channels per universe cleanly across fixtures.' },
        { type: 'mcq', level: 'Medium', q: 'Why does high-angle warm front wash paired with cool/amber side booms work better than harsh flat front spotlights alone?', opts: ['Front spots flatten faces and shadows; combining sculpted side booms preserves facial Abhinaya clarity plus 3D depth', 'Side booms turn off backdrop safety', 'It consumes 10x sound power', 'It hides dancer costumes'], ans: 0, explain: 'Controlled front fill + high side sculpting reveals facial expression without flattening body shape.' },
        { type: 'mcq', level: 'Intermediate', q: 'During live classical accompaniment, a floor condenser mic picks up monitor speaker audio causing howling feedback. Which fix works fastest?', opts: ['Max out all master faders', 'Angle directional mics so monitor wedges sit in their cardioid null zone and cut the ringing EQ frequency', 'Unplug vocalists completely', 'Remove soundcheck'], ans: 1, explain: 'Polar-pattern null positioning + surgical notch EQ eliminates acoustic feedback loops cleanly.' },
        { type: 'mcq', level: 'Medium', q: 'What is "Gain Staging" at the start of a theater soundcheck?', opts: ['Setting speaker paint color', 'Adjusting input preamp trims cleanly so signals stay strong above noise floor without clipping meters', 'Turning audience house lights green', 'Speeding up tracks 2x'], ans: 1, explain: 'Proper preamp gain staging gives crisp headroom across wireless mics and playback channels.' },
        { type: 'mcq', level: 'Basic', q: 'What does a "Blackout" cue vs a "Fade Out (4s)" lighting cue convey emotionally at a number’s finale?', opts: ['Both look identical', 'Instant blackout delivers sharp dramatic punch (e.g., final `Sam` strike); a timed fade supports gentle lyrical resolution', 'Blackouts unplug power cords', 'Fades mute microphones'], ans: 1, explain: 'Cue timing shapes dramatic punctuation right at the choreographic button.' },
        { type: 'mcq', level: 'Intermediate', q: 'Why must glow spike tape marks and wing cue lights use low-glare blue/amber rather than bright white floods?', opts: ['White fades floor paint', 'Blue/amber wing worklights keep stagehands safe without spilling distracting brightness onto the performance stage', 'Blue tape plays music', 'White tape breaks DMX cables'], ans: 1, explain: 'Blue running lights preserve backstage visibility while staying nearly invisible past the proscenium.' },
        { type: 'tf', level: 'Basic', q: 'True or False: Exporting rehearsal tracks as normalized uncompressed WAV/AIFF files avoids unexpected volume drops or codec glitches common with low-bitrate MP3s in large halls.', opts: ['True', 'False'], ans: 0, explain: 'True — lossless WAV playback preserves dynamic transient punch cleanly on big theater PAs.' },
        { type: 'short', level: 'Medium', q: 'Answer the following: Explain what a "Gobo" or "Haze" adds to stage lighting during a concert dance piece.', expectedKeywords: ['beam', 'texture', 'pattern', 'air', 'depth', 'atmosphere', 'shape'], minHits: 2, sampleAnswer: 'A gobo projects textured patterns/windows onto the floor/cyc, while light atmospheric haze makes volumetric light beams visible in mid-air.', explain: 'Gobos and subtle haze reveal three-dimensional light geometry around dancers.' },
        { type: 'tf', level: 'Intermediate', q: 'True or False: Performing soundcheck only with an empty hall guarantees acoustics will stay unchanged once 1,000 audience members arrive.', opts: ['True', 'False'], ans: 1, explain: 'False — audience bodies absorb mid/high-frequency reflections, shifting RT60 reverb decay and monitor balance.' },
        { type: 'short', level: 'Hard', q: 'Answer the following: When balancing recorded backing tracks with live tabla/ghungroo mics on stage, how do you prevent low-end muddiness?', expectedKeywords: ['high-pass', 'eq', 'carve', 'frequency', 'clash', 'balance', 'sub'], minHits: 2, sampleAnswer: 'Apply high-pass filters on non-bass mics and carve overlapping mid/low frequencies via EQ so live percussion and backing track sit cleanly.', explain: 'Surgical EQ separation keeps live acoustic footwork and tabla crisp over backing tracks.' }
      ]
    },
    {
      id: 'dance-pedagogy',
      name: 'Dance Pedagogy, Safe Alignment & Curriculum',
      domain: 'Dance & Arts',
      position: 'Dance Educator & Curriculum Lead',
      level: 'Hard',
      badgeTitle: 'AMPRIORA Dance Educator Verified',
      durationSec: 360,
      passingPct: 75,
      difficulty: 'Hard · Dance Pedagogy',
      proctored: true,
      description: 'Assesses anatomical joint alignment, age-appropriate curriculum progression, burnout prevention, and feedback craft.',
      questions: [
        { type: 'mcq', level: 'Medium', q: 'In turnout (`demi-plié` or `Aramandi`) training, why must knees track strictly over the second/third toes rather than rolling inward?', opts: ['To shorten leaps', 'Forcing turnout from ankles/knees causes medial knee torque and ankle pronation ("rolling in") injuries instead of safe hip external rotation', 'To hide footwork', 'To speed up beats'], ans: 1, explain: 'Healthy turnout originates at the hip joint; forcing feet past hip range torques knees.' },
        { type: 'mcq', level: 'Intermediate', q: 'When teaching a complex 7-beat `Rupak Tala` sequence to intermediate learners, which breakdown speeds mastery?', opts: ['Full performance speed repeatedly without pauses', 'Slowing tempo to ~65–70% with vocalized count/bols, layering arms after footwork stabilizes', 'Turning off music permanently', 'Skipping warm-up'], ans: 1, explain: 'Chunked tempo progression locks rhythmic accuracy before full-speed neuromuscular demand.' },
        { type: 'mcq', level: 'Hard', q: 'What is "sickling" of the ankle/foot during jumps or extended balances, and why do educators correct it early?', opts: ['Proper arch lift', 'Lateral ankle inversion weakening alignment and predisposing lateral sprains on landing', 'Pointing all 5 toes cleanly', 'Rotating hip outward'], ans: 1, explain: 'Maintaining neutral ankle tracking over toes prevents inversion sprains during landings.' },
        { type: 'mcq', level: 'Medium', q: 'Why do modern dance syllabi rotate mirror-facing runs with mirror-off facing runs before stage showcase?', opts: ['Mirrors break lights', 'Over-relying on mirrors weakens proprioceptive spacing awareness and musical eye-focus once performers hit real stages', 'To skip counting', 'Mirrors distort tempo'], ans: 1, explain: 'Mirror-off runs build internal spatial awareness and ensemble peripheral timing.' },
        { type: 'mcq', level: 'Intermediate', q: 'In coaching youth or beginner cohorts, what feedback style fosters fastest skill retention?', opts: ['Vague criticism only', 'Specific external-focus imagery + one actionable technical cue per attempt', 'Listing 12 errors simultaneously', 'Zero feedback'], ans: 1, explain: 'Focused single cues + external imagery prevent cognitive overload.' },
        { type: 'mcq', level: 'Basic', q: 'Which warm-up sequence prepares a dancer safely for deep backbends or leaps?', opts: ['Cold static splits first', '5–8 min systemic pulse-raiser -> joint mobilization -> progressive dynamic range drills', 'Heavy meal right before', 'Cold ice bath pre-class'], ans: 1, explain: 'Systemic heat + dynamic joint prep protects ligaments and hamstrings.' },
        { type: 'tf', level: 'Basic', q: 'True or False: Landing from leaps with "soft knees" absorbing through toe-ball-heel sequence reduces patellar and tibial impact stress.', opts: ['True', 'False'], ans: 0, explain: 'True — articulated toe-ball-heel absorption + knee flexion dissipates landing shock safely.' },
        { type: 'short', level: 'Hard', q: 'Answer the following: Outline how you structure an 8-week beginner movement curriculum from Week 1 foundations to Week 8 showcase.', expectedKeywords: ['alignment', 'rhythm', 'foundation', 'phrase', 'spacing', 'rehearsal', 'progression'], minHits: 2, sampleAnswer: 'Weeks 1-2 build alignment/rhythm foundations, Weeks 3-5 layer core vocabulary and phrasing, Weeks 6-8 refine blocking, mirror-off stamina, and showcase polish.', explain: 'Scaffolded progression moves safely from posture/rhythm basics to performance stamina.' },
        { type: 'tf', level: 'Intermediate', q: 'True or False: Performing barefoot leaps for 90 minutes on un-sprung concrete marble floors builds stronger shin bones safely.', opts: ['True', 'False'], ans: 1, explain: 'False — repetitive jumping on un-sprung hard surfaces causes shin splints and stress fractures.' },
        { type: 'short', level: 'Advanced', q: 'Answer the following: Two weeks before competition, your ensemble looks physically drained and timing is slipping. Name two pedagogical adjustments to restore sharpness.', expectedKeywords: ['mark', 'mental', 'workload', 'tempo', 'recovery', 'sleep', 'rest'], minHits: 2, sampleAnswer: 'Introduce full-out vs 50% "marking" runs for mental blocking clarity, drill problem counts cleanly at slow tempo, and add recovery sleep windows.', explain: 'Tactical marking + slow precision drills restore timing sharpness without worsening physical fatigue.' }
      ]
    },
    {
      id: 'dance-classical',
      name: 'Classical Tala, Layakari & Abhinaya Craft',
      domain: 'Dance & Arts',
      position: 'Classical Soloist & Tala Architect',
      level: 'Advanced',
      badgeTitle: 'AMPRIORA Classical Mastery Verified',
      durationSec: 360,
      passingPct: 75,
      difficulty: 'Advanced · Classical Arts',
      proctored: true,
      description: 'Tests cyclic Tala architecture, Layakari polyrhythms, Tihai/Korvai resolution on Sam, and Natya Abhinaya theory.',
      questions: [
        { type: 'mcq', level: 'Intermediate', q: 'In Hindustani `Teentaal` (16 matras), where does the `Khali` (silent wave/empty division) fall?', opts: ['Matra 1 (`Sam`)', 'Matra 9 (beginning of 3rd Vibhag)', 'Matra 5', 'Matra 16'], ans: 1, explain: 'Teentaal splits into 4+4+4+4 vibhags (`X 2 0 3`), with `Khali` at Beat 9.' },
        { type: 'mcq', level: 'Hard', q: 'What defines a `Tihai` across Indian classical rhythmic compositions?', opts: ['Single random clap', 'A rhythmic phrase repeated identically three times so its final syllable lands sharply on `Sam` (Beat 1)', 'Playing only in silence', 'Slowing speed 4x'], ans: 1, explain: 'A tri-part `Tihai` builds rhythmic tension and resolves mathematically onto `Sam`.' },
        { type: 'mcq', level: 'Advanced', q: 'In `Layakari` rhythmic variations, what ratio does `Aad` (Kuad / 3/2) represent against steady pulse?', opts: ['2 syllables per beat', '3 beats/syllables evenly distributed across 2 pulse matras (1.5x polyrhythmic cross-feel)', '4 beats per matra', 'Half tempo (`Thah`)'], ans: 1, explain: '`Aad` (`Tisra` on `Chatusra`) creates dynamic 3-against-2 cross-rhythm tension.' },
        { type: 'mcq', level: 'Medium', q: 'In classical `Abhinaya` theory (Natya Shastra / Abhinaya Darpana), what are the four pillars of expression?', opts: ['Stage, Lighting, Ticket, Curtain', '`Angika` (body), `Vachika` (speech/song), `Aharya` (costume/decor), and `Sattvika` (inner emotional truth)', 'Tempo, Shoes, Props, Poster', 'Warm-up, Water, Sleep, Stretch'], ans: 1, explain: 'Classical storytelling integrates bodily gesture, musical text, visual design, and genuine inner feeling.' },
        { type: 'mcq', level: 'Intermediate', q: 'What distinguishes `Nritta` from `Nritya` in Indian classical performance?', opts: ['`Nritta` is pure non-narrative rhythm and geometric line; `Nritya` blends rhythmic movement with expressive `Abhinaya` storytelling', 'Both mean silent pause', '`Nritta` uses props only', 'They differ only by costume'], ans: 0, explain: 'Classical recitals weave abstract rhythmic brilliance (`Nritta`) with emotive narrative (`Nritya`).' },
        { type: 'mcq', level: 'Hard', q: 'In Carnatic/Bharatanatyam rhythm (`Adi Tala` 8-beat cycle), what role does a `Korvai` play inside a `Varnam`?', opts: ['Costume repair', 'An intricate multi-part rhythmic cadence bridging `jatis` and resolving onto the `eduppu` / `samam` cleanly', 'Interval curtain drop', 'Warm-up stretch'], ans: 1, explain: 'The `Korvai` culminates pure `Nritta` passages in dramatic mathematical sync with vocal/mridangam cues.' },
        { type: 'tf', level: 'Hard', q: 'True or False: A `Chakradar` is an extended Kathak composition in which an entire `Tukda`/`Paran` containing a mini-`Tihai` is performed three times in full to land on `Sam`.', opts: ['True', 'False'], ans: 0, explain: 'True — a `Chakradar` wraps a complete `Tihai`-ending phrase thrice (`3 × 3 = 9` resolutions) onto `Sam`.' },
        { type: 'short', level: 'Advanced', q: 'Answer the following: Why must a classical soloist deliver `Padhant` (vocalized rhythmic recitation) clearly with `Tali/Khali` hand claps before dancing a piece?', expectedKeywords: ['accompanist', 'tabla', 'tempo', 'sam', 'cycle', 'communicate', 'clarity'], minHits: 2, sampleAnswer: 'Padhant communicates exact phrasing, Laya tempo, and Sam landing to live tabla/mridangam accompanists and deepens audience musical understanding.', explain: 'Clear recitation aligns live musicians on exact phrase length and tempo.' },
        { type: 'tf', level: 'Medium', q: 'True or False: In `Sattvika Abhinaya`, exaggerated mechanical facial grimaces create deeper `Rasa` than subtle internalized eye focus (`Drishti`) and breath.', opts: ['True', 'False'], ans: 1, explain: 'False — authentic `Sattvika` arises from internal stillness, nuanced `Drishti`, and emotional honesty.' },
        { type: 'short', level: 'Advanced', q: 'Answer the following: Explain what `Jugalbandi` means in a classical duet/ensemble recital and one skill required to sustain it live.', expectedKeywords: ['duet', 'dialogue', 'listen', 'improvise', 'tala', 'sam', 'call-and-response'], minHits: 2, sampleAnswer: 'Jugalbandi is a competitive yet collaborative rhythmic/melodic dialogue (e.g., dancer and tabla/musician) demanding active listening, improvisation, and shared Sam accuracy.', explain: 'Live `Jugalbandi` hinges on attentive spontaneous call-and-response locked to the underlying `Tala`.' }
      ]
    }
  ],

  proofSprints: [
    {
      id: 'sprint-tech',
      sector: 'Tech',
      difficulty: 'Intermediate',
      title: 'Fix & Benchmark a Redis Rate Limiter',
      duration: '48 Hours',
      rewardXp: 75,
      badgeTitle: '48h Sprint · Distributed Backend',
      skillBoost: 'System Design',
      brief: 'Implement a sliding-window token bucket limiter handling 10k req/min with graceful fallback when Redis times out.',
      deliverable: 'GitHub commit / gist summary + P95 latency benchmark note',
      rubric: [
        { label: 'Sliding-Window Accuracy & Fail-Open Logic', weight: 40 },
        { label: 'P95 Latency Benchmark Proof (<15ms)', weight: 35 },
        { label: 'Clean Architecture & README Note', weight: 25 }
      ],
      steps: [
        'Write sliding-window token bucket logic with atomic expiry',
        'Add graceful local fallback when Redis socket times out',
        'Benchmark 10k req/min burst load and attach latency numbers'
      ]
    },
    {
      id: 'sprint-tech-2',
      sector: 'Tech',
      difficulty: 'Beginner',
      title: 'Build a JWT Role-Auth API & SQL Audit Log',
      duration: '48 Hours',
      rewardXp: 70,
      badgeTitle: '48h Sprint · API Security & SQL',
      skillBoost: 'SQL & Data Analytics',
      brief: 'Design a Student/Mentor/Admin role guard middleware with salted password hashing and a clean SQL login audit table.',
      deliverable: 'API route handler + SQL schema snippet + curl/test transcript',
      rubric: [
        { label: 'Role Guard & Password Hashing Hygiene', weight: 40 },
        { label: 'Normalized SQL Audit Table Design', weight: 35 },
        { label: 'Passing Smoke Test Evidence', weight: 25 }
      ],
      steps: [
        'Create role middleware blocking unauthorized endpoints (403)',
        'Log login timestamps and role attempts into audit SQL table',
        'Verify Student vs Mentor token separation with 3 test requests'
      ]
    },
    {
      id: 'sprint-bank',
      sector: 'Banking',
      difficulty: 'Intermediate',
      title: 'Audit a Retail Loan & KYC Compliance Case',
      duration: '48 Hours',
      rewardXp: 75,
      badgeTitle: '48h Sprint · Banking Risk & KYC',
      skillBoost: 'Banking & Financial Literacy',
      brief: 'Review a mock SME loan application, flag missing KYC documents, compute the Current Ratio, and write a 4-line credit memo.',
      deliverable: 'Risk summary + approval/hold recommendation',
      rubric: [
        { label: 'KYC Gap Identification Accuracy', weight: 35 },
        { label: 'Current Ratio & DSCR Financial Math', weight: 40 },
        { label: 'Clear Underwriter Approval/Hold Memo', weight: 25 }
      ],
      steps: [
        'Cross-check PAN, GSTIN, and beneficial owner KYC proofs',
        'Compute Current Ratio & Debt Service Coverage Ratio (DSCR)',
        'Draft a 4-line sanction or hold memo citing exact risk triggers'
      ]
    },
    {
      id: 'sprint-bank-2',
      sector: 'Banking',
      difficulty: 'Advanced',
      title: 'Build an NPA Early-Warning Risk Scorecard',
      duration: '48 Hours',
      rewardXp: 90,
      badgeTitle: '48h Sprint · Credit Risk & NPA Modeling',
      skillBoost: 'Financial Risk & Accounting',
      brief: 'Classify 12 corporate borrower rows into Standard, SMA-1, SMA-2, or NPA buckets and propose collection escalation actions.',
      deliverable: 'Bucket table summary + Top 3 portfolio mitigation rules',
      rubric: [
        { label: 'RBI DPD Bucket Classification (30/60/90d)', weight: 40 },
        { label: 'Provisioning & Exposure Impact Estimate', weight: 35 },
        { label: 'Actionable Recovery Priority Plan', weight: 25 }
      ],
      steps: [
        'Map Days Past Due (DPD) into SMA-0/1/2 and 90+ day NPA',
        'Calculate collateral coverage shortfall for high-risk accounts',
        'Write collection & restructuring playbook for top 3 accounts'
      ]
    },
    {
      id: 'sprint-sport',
      sector: 'Sports',
      difficulty: 'Beginner',
      title: 'Design a 16-Team Tournament & Conditioning Plan',
      duration: '48 Hours',
      rewardXp: 75,
      badgeTitle: '48h Sprint · Sports Operations',
      skillBoost: 'Team Sports & Athletics',
      brief: 'Draft a 2-day knockout + round-robin schedule for 16 college squads, including warm-up protocol and R.I.C.E. safety checklist.',
      deliverable: 'Fixture plan + conditioning & medical readiness summary',
      rubric: [
        { label: 'Conflict-Free Fixture & Rest Buffer Design', weight: 40 },
        { label: 'Dynamic Warm-up & Hydration Protocol', weight: 30 },
        { label: 'R.I.C.E. First-Aid & Matchday Escalation', weight: 30 }
      ],
      steps: [
        'Schedule 4 groups of 4 + knockout bracket across 2 days',
        'Insert minimum 90-minute athlete recovery windows & hydration breaks',
        'Attach R.I.C.E. sprain response & ambulance readiness checklist'
      ]
    },
    {
      id: 'sprint-sport-2',
      sector: 'Sports',
      difficulty: 'Intermediate',
      title: 'Compile a Match Video & Load-Management Brief',
      duration: '48 Hours',
      rewardXp: 85,
      badgeTitle: '48h Sprint · Match Strategy & Analytics',
      skillBoost: 'Sports Conditioning & Nutrition',
      brief: 'Analyze 5 match KPIs (sprint distance, fatigue drop-off, transition errors) and design a 7-day taper + recovery microcycle.',
      deliverable: 'Tactical KPI breakdown + 7-day training load chart',
      rubric: [
        { label: 'Actionable KPI & Fatigue Diagnosis', weight: 40 },
        { label: 'Periodized 7-Day Load & Sleep/Nutrition Plan', weight: 35 },
        { label: 'Coach & Captain Presentation Clarity', weight: 25 }
      ],
      steps: [
        'Identify second-half stamina drop-off and set-piece error triggers',
        'Balance high-intensity drills vs low-impact mobility days',
        'Summarize 3 matchday substitution rules backed by workload metrics'
      ]
    },
    {
      id: 'sprint-dance',
      sector: 'Dance & Arts',
      difficulty: 'Intermediate',
      title: 'Choreograph & Block a 60s Stage Transition',
      duration: '48 Hours',
      rewardXp: 75,
      badgeTitle: '48h Sprint · Stage Choreography',
      skillBoost: 'Dance & Stage Choreography',
      brief: 'Map out four 8-count ensemble formations for 8 dancers transitioning from wing entry to downstage center climax.',
      deliverable: 'Blocking diagram notes + music cue link or summary',
      rubric: [
        { label: 'Spatial Sightlines & Clean 8-Count Flows', weight: 40 },
        { label: 'Musicality & Dynamic Tempo Contrast', weight: 35 },
        { label: 'Rehearsal Notation & Lighting Cue Clarity', weight: 25 }
      ],
      steps: [
        'Plot 4 formation grids (V-line, diagonal, split cannon, center lock)',
        'Sync movement accents to exact 8-count musical phrase timestamps',
        'Document wing entry cues and spotlight transition notes'
      ]
    },
    {
      id: 'sprint-dance-2',
      sector: 'Dance & Arts',
      difficulty: 'Beginner',
      title: 'Direct a Stage Show Cue Sheet & Sound Run-Order',
      duration: '48 Hours',
      rewardXp: 70,
      badgeTitle: '48h Sprint · Stage Production Lead',
      skillBoost: 'Stage Blocking & Production',
      brief: 'Coordinate a 12-minute multi-act festival showcase with sound check timings, mic handoffs, prop resets, and lighting presets.',
      deliverable: 'Production cue sheet + contingency backup steps',
      rubric: [
        { label: 'Zero Dead-Air Act Transition Timing', weight: 40 },
        { label: 'Sound/Lighting Synchronization Notes', weight: 35 },
        { label: 'Backstage Safety & Backup Audio Plan', weight: 25 }
      ],
      steps: [
        'Sequence 4 acts with prop-changeover buffers (<30s)',
        'Assign stage wing leads for mic/track check and fade-in cues',
        'Write backup plan if track playback stalls live on stage'
      ]
    }
  ],

  communityPosts: [
    {
      id: 'post-1',
      author: 'Meera Nair',
      role: 'NIT Trichy · Frontend & Design Systems',
      avatarColor: '#E11D48',
      time: '2h ago',
      tag: 'Project Launch',
      content: 'Just shipped an open-source accessible Command Palette (`Ctrl+K`) component in pure vanilla JS with zero dependencies! Also earned my AMPRIORA React Verified badge today. Looking for a strong backend teammate for the NVIDIA × GitHub Agentic AI Hackathon — DM if you build Python/Java APIs!',
      likes: 42,
      liked: false,
      comments: [
        { author: 'Rohan Kulkarni', text: 'Clean work Meera! Sent you a collab ping for the AI pipeline.' }
      ]
    },
    {
      id: 'post-2',
      author: 'Rohan Kulkarni',
      role: 'BITS Pilani · AI Systems',
      avatarColor: '#4F46E5',
      time: '5h ago',
      tag: 'Dream Track Milestone',
      content: 'Checked off Phase 2 of my NVIDIA Deep Learning Systems roadmap on AMPRIORA — quantized a ViT model with ONNX Runtime and cut inference latency from 48ms down to 14ms on edge GPUs. Happy to share my benchmarking script with anyone prepping for ML infra roles.',
      likes: 67,
      liked: true,
      comments: [
        { author: 'Aarav Sharma', text: '14ms is super impressive! Would love to see how you profiled the data loader.' }
      ]
    },
    {
      id: 'post-3',
      author: 'Zoya Khan',
      role: 'DTU Delhi · Competitive Programmer',
      avatarColor: '#059669',
      time: '1d ago',
      tag: 'Interview Reflection',
      content: 'Biggest takeaway from my Stripe mock interview drill: explaining *why* you chose an idempotency key schema out loud matters just as much as writing clean code. The Personality & STAR simulator here caught 9 filler words in my 60-second intro — down to 1 today!',
      likes: 89,
      liked: false,
      comments: []
    }
  ],

  chatThreads: [
    {
      id: 'chat-meera',
      name: 'Meera Nair',
      subtitle: 'Frontend Lead · NIT Trichy',
      avatarColor: '#E11D48',
      unread: 1,
      messages: [
        { from: 'them', text: 'Hey Aarav! Saw PulseMesh on your Smart Portfolio — super clean architecture.', time: '16:40' },
        { from: 'them', text: 'Are you looking for a team for the Agentic AI & Cloud Hackathon? We need a backend engineer who knows Redis + APIs.', time: '16:42' }
      ]
    },
    {
      id: 'chat-rohan',
      name: 'Rohan Kulkarni',
      subtitle: 'AI & FastAPI · BITS Pilani',
      avatarColor: '#4F46E5',
      unread: 0,
      messages: [
        { from: 'me', text: 'Congrats on the ONNX quantization benchmark!', time: '14:10' },
        { from: 'them', text: 'Thanks man! Let me know if you want to pair up on a distributed inference side project next month.', time: '14:15' }
      ]
    },
    {
      id: 'chat-mentor',
      name: 'AMPRIORA Career Coach AI',
      subtitle: 'Always-on Trajectory Copilot',
      avatarColor: '#121316',
      unread: 0,
      messages: [
        { from: 'them', text: 'Welcome back, Aarav! Your Google SWE L3 Readiness is currently climbing. Taking the Python Verified Assessment or completing your Distributed Rate Limiter milestone will unlock +12% readiness.', time: '09:00' }
      ]
    }
  ],

  personalityModules: [
    {
      id: 'pitch',
      title: '60-Second Elevator Pitch & Tech Intro',
      category: 'Interview Confidence',
      prompt: 'Introduce yourself to a Google Engineering Manager in 45–60 seconds: highlight your strongest systems project, measurable impact, and why you’re excited about scalable infrastructure.',
      tips: ['Lead with your strongest builder identity, not just your degree.', 'Include at least one concrete metric (latency, users, scale).', 'End with forward-looking intent for the target team.']
    },
    {
      id: 'star',
      title: 'STAR Behavioral Conflict Resolution',
      category: 'Teamwork & Leadership',
      prompt: 'Tell me about a time you disagreed with a teammate on a technical architecture or deadline decision. How did you resolve it without stalling delivery?',
      tips: ['Situation & Task in 15 seconds max.', 'Focus 60% of the answer on YOUR calm data-driven Action.', 'Quantify the outcome and what you learned about collaboration.']
    },
    {
      id: 'spoken',
      title: 'Spoken English & Executive Clarity Drill',
      category: 'Spoken English & Pacing',
      prompt: 'Explain how a Load Balancer or Cache works to a non-technical stakeholder using a real-world analogy, avoiding filler words like "basically", "like", or "um".',
      tips: ['Speak at ~130–150 words per minute.', 'Pause cleanly between ideas instead of saying "um" or "actually".', 'Use concrete analogies (e.g., restaurant host or library desk).']
    },
    {
      id: 'etiquette',
      title: 'Professional Etiquette & Hackathon Networking',
      category: 'Professional Etiquette',
      prompt: 'You are at a tech seminar booth with a Senior Staff Engineer. Practice your 30-second smart-portfolio handoff and a thoughtful follow-up question.',
      tips: ['Reference something specific from their talk or team.', 'Offer your Smart Portfolio QR cleanly without hard-selling.', 'Follow up within 24 hours with a concise recap.']
    },
    {
      id: 'teamwork',
      title: 'Group Discussion & Technical Consensus',
      category: 'Teamwork & Public Speaking',
      prompt: 'Present a 45-second case for choosing PostgreSQL over NoSQL for a campus hackathon FinTech app while inviting quieter teammates to weigh in.',
      tips: ['State your recommendation clearly upfront.', 'Acknowledge one tradeoff honestly before defending your pick.', 'End with an open question that brings another teammate into the discussion.']
    },
    {
      id: 'banking-pitch',
      title: 'Banking Client Empathy & KYC Objection Drill',
      category: 'Banking & Advisory',
      prompt: 'A small-business owner is frustrated about submitting extra KYC verification documents for a loan. Calmly explain why it protects their account in 45 seconds.',
      tips: ['Acknowledge their urgency first with empathy.', 'Explain security & regulatory protection without jargon.', 'Give a clear next step and timeline.']
    },
    {
      id: 'leadership-briefing',
      title: 'Sports Captain & Stage Director Team Briefing',
      category: 'Sports & Performing Arts',
      prompt: 'Deliver a crisp 45-second pre-event briefing to rally your athletics squad or dance ensemble right before finals.',
      tips: ['Open with a clear, high-energy objective.', 'Assign roles concisely without rushing above 155 WPM.', 'End with a unifying call to action.']
    }
  ],

  faqs: [
    {
      q: 'How is AMPRIORA different from regular job portals like Naukri or LinkedIn?',
      a: 'Job portals show listings to students who may not yet qualify. AMPRIORA closes the gap first: it compares your current skills with target job requirements, builds an adaptive roadmap, verifies skills with proctored assessments, and matches you to company-posted roles and hackathon teams.'
    },
    {
      q: 'Do companies post their own openings on AMPRIORA?',
      a: 'Yes. AMPRIORA does not invent or pre-post fake company jobs — recruiters and partner organizations post internships, full-time roles, hackathons, and competitions directly through the Company Portal.'
    },
    {
      q: 'How do proctored skill assessments and AMPRIORA badges work?',
      a: 'Each assessment runs in a timed, focus-monitored window that detects tab switches. Scoring 75%+ awards a verified badge across your Profile, AI Resume, and scannable QR Smart Portfolio.'
    },
    {
      q: 'Can students without a resume still create a profile?',
      a: 'Yes. During signup, students can upload an existing resume for instant extraction or complete our 60-second guided form to initialize their personalized dashboard.'
    }
  ],

  recommendedCourses: [
    { title: 'Designing Data-Intensive Systems (Student Lab)', provider: 'AMPRIORA Studio', duration: '6h 30m', matchesSkill: 'System Design', sector: 'Tech', level: 'Intermediate' },
    { title: 'Kubernetes & Cloud-Native Microservices', provider: 'CNCF / Coursera', duration: '8h 15m', matchesSkill: 'Cloud & Distributed Systems', sector: 'Tech', level: 'Intermediate' },
    { title: 'Competitive Graphs & Dynamic Programming Sprint', provider: 'AMPRIORA Algo Lab', duration: '5h 00m', matchesSkill: 'Data Structures & Algorithms', sector: 'Tech', level: 'Core' },
    { title: 'SQL Funnel Analytics & Product Metrics Lab', provider: 'AMPRIORA Data Studio', duration: '4h 45m', matchesSkill: 'SQL & Data Analytics', sector: 'Tech', level: 'Core' },
    { title: 'OWASP Top 10 & AppSec Threat Modeling', provider: 'AMPRIORA Cyber Lab', duration: '5h 20m', matchesSkill: 'Network Security & IAM', sector: 'Tech', level: 'Intermediate' },
    { title: 'KYC/AML Compliance, Credit Ratios & Retail Banking', provider: 'AMPRIORA FinOps Academy', duration: '4h 30m', matchesSkill: 'Banking & Financial Literacy', sector: 'Banking', level: 'Core' },
    { title: 'Financial Risk Modeling & Balance Sheet Valuation', provider: 'NISM / AMPRIORA Finance', duration: '6h 00m', matchesSkill: 'Financial Risk & Accounting', sector: 'Banking', level: 'Intermediate' },
    { title: 'Athletic Conditioning, Sports Nutrition & RICE First-Aid', provider: 'AMPRIORA Sports Lab', duration: '4h 15m', matchesSkill: 'Sports Conditioning & Nutrition', sector: 'Sports', level: 'Core' },
    { title: 'League Fixtures, Officiating & Match Telemetry Ops', provider: 'SAI / Khelo Track', duration: '5h 00m', matchesSkill: 'Tournament Operations', sector: 'Sports', level: 'Intermediate' },
    { title: '8-Count Musical Phrasing & Ensemble Formation Blocking', provider: 'AMPRIORA Stage Craft', duration: '4h 30m', matchesSkill: 'Rhythm & Musical Phrasing', sector: 'Dance & Arts', level: 'Core' },
    { title: 'Live Tour Cue Sheets & Stage Production Direction', provider: 'Performing Arts Conservatory', duration: '5h 40m', matchesSkill: 'Stage Blocking & Production', sector: 'Dance & Arts', level: 'Intermediate' }
  ],

  interviewSuite: {
    hrQuestions: [
      {
        id: 'hr-1',
        sector: 'Tech',
        q: 'Tell me about yourself and why you are targeting this role.',
        focus: 'Present → Past → Future (60 seconds)',
        tips: ['Start with your builder identity & strongest project.', 'Mention one quantifiable internship or hackathon result.', 'Connect your skills directly to the company’s problems.'],
        sample: 'I am a CS undergraduate specializing in distributed backend systems. Recently I built PulseMesh, handling 5,000 concurrent heartbeats, and cut API P95 latency by 34% during my internship. I am excited to bring this reliability mindset to your core engineering team.'
      },
      {
        id: 'hr-2',
        sector: 'Tech',
        q: 'What is a real technical mistake you made, and what did you change afterward?',
        focus: 'Ownership + Process Improvement',
        tips: ['Own the mistake without blaming teammates.', 'Explain the root cause concisely.', 'Highlight the safeguard (tests, monitoring, code review) you added permanently.'],
        sample: 'Early in a hackathon, I deployed an endpoint without idempotency checks, causing duplicate records during retries. I immediately added atomic key validation and integration tests, which prevented regressions during live judging.'
      },
      {
        id: 'hr-3',
        sector: 'General',
        q: 'Why should we hire you over other strong candidates from campus?',
        focus: 'Proof of Execution + Cultural Fit',
        tips: ['Point to shipped projects or verified sprint proof rather than adjectives.', 'Show adaptability and collaborative teamwork.'],
        sample: 'Beyond core fundamentals, I prove skills through measurable execution—verified sprints, audit memos, and latency benchmarks—and actively support peers in team sprints so the whole squad delivers faster.'
      },
      {
        id: 'hr-4',
        sector: 'General',
        q: 'Where do you see your career growing in the next 3 years?',
        focus: 'Ambition + Realism',
        tips: ['Show eagerness to master deep craft first.', 'Mention owning deliverables and mentoring juniors.'],
        sample: 'Over the next three years, I want to master deep domain execution, own critical deliverables end-to-end, and grow into a dependable teammate peers trust during high-stakes reviews.'
      },
      {
        id: 'hr-5',
        sector: 'General',
        q: 'What are your greatest strengths, and how have they helped you in a project or internship?',
        focus: 'Self-Awareness + Concrete Proof',
        tips: ['Pick 1–2 job-relevant strengths (e.g., structured analysis, debugging, ownership).', 'Back each strength with a real example and measurable outcome.'],
        sample: 'My biggest strength is systematic diagnosis under pressure. During my internship, instead of guessing at bottlenecks, I profiled queries and cache hits, cutting P95 latency by 34% in one sprint.'
      },
      {
        id: 'hr-6',
        sector: 'General',
        q: 'What is your biggest weakness, and what steps are you taking to improve it?',
        focus: 'Honesty + Active Growth Plan',
        tips: ['Choose a genuine skill or habit gap, not a disguised strength like "perfectionism".', 'Spend 70% of your answer on the concrete system you use to improve.'],
        sample: 'Early on, I spent too much time polishing edge cases before validating core design with teammates. Now I set a 2-hour checkpoint and share brief notes early for feedback, keeping teams on schedule.'
      },
      {
        id: 'hr-7',
        sector: 'General',
        q: 'What do you know about our company, and why do you want to work here?',
        focus: 'Company Research + Role Alignment',
        tips: ['Mention specific products, operations, or recent milestones.', 'Connect what excites you about their work to your own verified skills.'],
        sample: 'I admire how your organization scales high-trust products while keeping execution crisp. Having built verified sprint work matching your core stack, I want to contribute directly to your delivery goals.'
      },
      {
        id: 'hr-8',
        sector: 'General',
        q: 'Tell me about a time you faced a conflict or disagreement in a team. How did you resolve it?',
        focus: 'STAR Empathy + Data-Driven Consensus',
        tips: ['Stay neutral and respectful—never badmouth a teammate.', 'Focus on listening and aligning around shared metrics.'],
        sample: 'In a team project, we disagreed on database design. I wrote a 10-minute pros-and-cons matrix tied to our query patterns, and we aligned calmly on PostgreSQL and delivered two days early.'
      },
      {
        id: 'hr-9',
        sector: 'General',
        q: 'How do you handle tight deadlines, pressure, or sudden changes in requirements?',
        focus: 'Prioritization + Calm Execution',
        tips: ['Describe a real crunch moment.', 'Show how you triaged tasks and protected quality.'],
        sample: 'When demo scope shifted 24 hours before submission, I separated must-have core flows from polish items, communicated the plan transparently, and delivered a stable release with all tests passing.'
      },
      {
        id: 'hr-10',
        sector: 'General',
        q: 'What motivates you to do your best work, and what kind of team culture do you thrive in?',
        focus: 'Intrinsic Motivation + Culture Add',
        tips: ['Tie motivation to learning, user impact, and solving tough problems.', 'Highlight candid feedback and high ownership.'],
        sample: 'I am motivated when people rely directly on my work—like when 420+ students used our project during finals. I thrive in candid, high-ownership teams that value measurable outcomes.'
      },
      {
        id: 'hr-11',
        sector: 'General',
        q: 'Are you comfortable relocating, adapting to new tools, or working in hybrid schedules?',
        focus: 'Flexibility + Professionalism',
        tips: ['Be clear about readiness and give an example of ramping up quickly on an unfamiliar tool.'],
        sample: 'Yes, I am ready to relocate and work in person or hybrid. I picked up new domain tools from scratch within two weeks during my recent 48-Hour Proof Sprint, so ramping up comes naturally.'
      },
      {
        id: 'hr-12',
        sector: 'General',
        q: 'Do you have any questions for us before we wrap up the HR round?',
        focus: 'Curiosity + Thoughtful Engagement',
        tips: ['Always prepare 2–3 thoughtful questions about onboarding, mentorship, or 90-day success metrics.'],
        sample: 'Yes—what distinguishes top performers in their first 90 days here, and how are mentorship feedback loops structured?'
      },
      {
        id: 'hr-bank-1',
        sector: 'Banking',
        q: 'A high-value corporate client pressures you to fast-track a loan missing valid KYC documents. How do you respond?',
        focus: 'Compliance Ethics + Stakeholder Communication',
        tips: ['Hold firm on RBI/AML KYC regulations without sounding rude.', 'Offer a constructive timeline and checklist to help the client complete KYC fast.'],
        sample: 'I would politely explain that regulatory KYC compliance protects both the bank and the client from audit penalties, then share a 15-minute document checklist and expedite verification the moment valid PAN/GSTIN proofs arrive.'
      },
      {
        id: 'hr-sport-1',
        sector: 'Sports',
        q: 'Your star player is slightly injured right before a knockout semifinal and insists on playing. What do you decide?',
        focus: 'Athlete Safety + Long-Term Leadership',
        tips: ['Prioritize medical clearance and R.I.C.E./physio evaluation over short-term ego.', 'Show calm captaincy and trust in squad depth.'],
        sample: 'Athlete health always comes first. I would consult the team physio using objective load tests, protect the player from worsening an acute strain, and brief the backup squad early on a clear tactical role.'
      },
      {
        id: 'hr-dance-1',
        sector: 'Dance & Arts',
        q: 'Five minutes before your live ensemble goes on stage, the audio track glitches or a dancer twists an ankle. How do you lead?',
        focus: 'Stage Composure + Rapid Re-Blocking',
        tips: ['Keep performers calm backstage.', 'Explain how backup audio channels or clean formation spacing save the showcase smoothly.'],
        sample: 'I keep the troupe calm, confirm our Channel B backup track with the sound booth, and quickly adjust our 8-count window spacing so remaining dancers cover the stage cleanly without breaking rhythm.'
      }
    ],
    gdTopics: [
      {
        id: 'gd-1',
        sector: 'Tech',
        title: 'AI Coding Copilots: Empowering Freshers or Weakening Fundamentals?',
        category: 'Tech & Careers',
        duration: '12 min simulation',
        brief: 'Evaluate whether widespread AI coding tools raise engineering productivity or erode core debugging and algorithmic thinking among students.',
        peers: [
          { name: 'Rohan (BITS)', stance: 'For AI Tools', point: 'Copilots remove boilerplate so students spend more time on system architecture and testing.' },
          { name: 'Zoya (DTU)', stance: 'Cautious', point: 'Relying on generated code too early hides memory bugs and weakens interview problem-solving.' }
        ]
      },
      {
        id: 'gd-2',
        sector: 'Tech',
        title: 'Remote vs Hybrid Work for Early-Career Engineers',
        category: 'Workplace Culture',
        duration: '10 min simulation',
        brief: 'Debate mentorship velocity, deep focus time, and team bonding for new graduates entering their first team.',
        peers: [
          { name: 'Meera (NIT)', stance: 'Hybrid', point: '2–3 in-office days accelerate whiteboard design reviews while remote days preserve deep focus.' },
          { name: 'Devansh (VIT)', stance: 'Remote-First', point: 'Remote opens global opportunities regardless of city and forces crisp written documentation.' }
        ]
      },
      {
        id: 'gd-3',
        sector: 'Tech',
        title: 'Should Campus Hiring Prioritize Verified Projects Over CGPA?',
        category: 'Education & Hiring',
        duration: '12 min simulation',
        brief: 'Discuss fair, scalable signals for screening thousands of student applicants across colleges.',
        peers: [
          { name: 'Ananya (IITB)', stance: 'Balanced', point: 'Projects show real execution, while CGPA and verified skill tests provide standardized baseline rigor.' }
        ]
      },
      {
        id: 'gd-4',
        sector: 'Banking',
        title: 'Instant Fintech Loans vs Traditional Credit Underwriting Rigor',
        category: 'Banking & FinTech',
        duration: '12 min simulation',
        brief: 'Debate how banks can offer 10-minute digital credit without triggering rising NPAs and KYC compliance risks.',
        peers: [
          { name: 'Kabir (NMIMS)', stance: 'Digital Risk Scoring', point: 'Automated GST + bank statement APIs assess MSME cash flow faster than manual folders.' },
          { name: 'Neha (SRCC)', stance: 'Prudent Safeguards', point: 'Speed must still obey e-KYC verification, DSCR checks, and SMA early-warning triggers.' }
        ]
      },
      {
        id: 'gd-5',
        sector: 'Sports',
        title: 'Wearable Data Analytics vs Coaching Instinct in Team Selection',
        category: 'Sports Strategy',
        duration: '10 min simulation',
        brief: 'Examine whether workload metrics (ACWR, xG) should override a coach’s matchday gut instinct.',
        peers: [
          { name: 'Aarav (NIS)', stance: 'Blended Model', point: 'Data flags hidden hamstring overload, while coaches read body language and pressure composure.' }
        ]
      },
      {
        id: 'gd-6',
        sector: 'Dance & Arts',
        title: '30-Second Viral Reels vs Long-Form Stage Choreography Craft',
        category: 'Dance & Culture',
        duration: '10 min simulation',
        brief: 'Discuss how young choreographers balance short social-media hooks with deep theatrical storytelling and classical rhythm discipline.',
        peers: [
          { name: 'Tara (Kalakshetra)', stance: 'Craft + Reach', point: 'Short reels amplify discovery, while sustained `Tala`, blocking, and stage endurance build lasting careers.' }
        ]
      }
    ],
    techQuestions: [
      {
        id: 'tv-tech-1',
        sector: 'Tech',
        position: 'Software / Backend Engineer',
        topic: 'System Design & Rate Limiting',
        q: 'Design an API rate limiter supporting 10,000 requests/minute per user. How do you prevent burst spikes across multiple API servers?',
        focus: 'Redis Atomic Ops · Sliding Window / Token Bucket',
        keywords: ['redis', 'token', 'sliding', 'atomic', 'lua', 'ttl'],
        tips: ['Explain why Fixed Window allows 2x boundary bursts.', 'Mention centralized Redis + Lua script for atomic check-and-increment.', 'Mention fail-open fallback if Redis times out.']
      },
      {
        id: 'tv-tech-2',
        sector: 'Tech',
        position: 'Software / Backend Engineer',
        topic: 'Databases & Query Optimization',
        q: 'An SQL orders table with 20M rows suddenly slows down on `WHERE user_id = ? AND created_at > ?`. How do you diagnose and fix it?',
        focus: 'EXPLAIN ANALYZE · Composite B-Tree Index',
        keywords: ['explain', 'index', 'composite', 'scan', 'cardinality', 'partition'],
        tips: ['Start with EXPLAIN ANALYZE to check full table scans.', 'Propose a composite index `(user_id, created_at)` ordering equality columns before range columns.', 'Consider archival/partitioning for historical rows.']
      },
      {
        id: 'tv-da-1',
        sector: 'Tech',
        position: 'Data Analyst',
        topic: 'SQL Window Functions & Funnel Drop-off',
        q: 'Daily checkout conversion drops by 18% overnight, though site traffic is flat. How do you isolate the root cause using SQL and cohort segmentation?',
        focus: 'Window Functions · Device/Channel Segmentation · Null Checks',
        keywords: ['cohort', 'funnel', 'segment', 'window', 'partition', 'latency'],
        tips: ['Break down step-by-step funnel (`cart -> payment -> confirm`) using SQL `LAG()` / `COUNT()` over segments.', 'Slice by device/OS/payment gateway/app version to rule out broken releases or ETL null bugs.']
      },
      {
        id: 'tv-da-2',
        sector: 'Tech',
        position: 'Data Analyst',
        topic: 'Experimentation & A/B Testing',
        q: 'Your A/B test shows a 4% lift in click-through rate (p = 0.03), but average session time falls. Should you ship the change?',
        focus: 'Primary vs Guardrail Metrics · Novelty Effect · Statistical Power',
        keywords: ['guardrail', 'significance', 'sample', 'novelty', 'retention', 'segment'],
        tips: ['Never evaluate CTR in isolation from guardrail metrics (conversion, bounce, retention).', 'Check Sample Ratio Mismatch (SRM), novelty bias, and run-time power before shipping.']
      },
      {
        id: 'tv-fe-1',
        sector: 'Tech',
        position: 'Frontend Engineer',
        topic: 'React Rendering & List Performance',
        q: 'A dashboard table rendering 8,000 live rows freezes on filter typing. How do you diagnose and restore 60fps responsiveness?',
        focus: 'Debounce · Virtualization · Memoization & Profiling',
        keywords: ['virtualization', 'debounce', 'memo', 'profiler', 'dom', 'render'],
        tips: ['Profile flamegraph to separate slow JS state recomputation vs massive DOM paint.', 'Use list virtualization (windowing), input debouncing, and stable `key` props cleanly.']
      },
      {
        id: 'tv-fe-2',
        sector: 'Tech',
        position: 'Frontend Engineer',
        topic: 'Core Web Vitals & Security',
        q: 'Your landing page has poor LCP (4.2s) and high CLS layout shift, plus XSS risk in user-submitted HTML. How do you fix both?',
        focus: 'Preload/Lazy Assets · Reserved Aspect Ratio · Sanitization',
        keywords: ['lcp', 'cls', 'preload', 'lazy', 'sanitize', 'csp'],
        tips: ['Preload hero image/fonts, reserve explicit `width/height` aspect boxes for CLS, and code-split JS bundles.', 'Escape/sanitize untrusted strings and enforce Content Security Policy (CSP).']
      },
      {
        id: 'tv-cloud-1',
        sector: 'Tech',
        position: 'Cloud & DevOps',
        topic: 'CI/CD Rollouts & Reliability',
        q: 'How do you roll out a breaking database + microservice release across Kubernetes with zero downtime and instant rollback?',
        focus: 'Expand-Contract Schema · Readiness Probes · Canary/Blue-Green',
        keywords: ['canary', 'rollback', 'readiness', 'backward', 'schema', 'probe'],
        tips: ['Use backward-compatible expand-contract migrations so old/new pods run side-by-side.', 'Gate traffic shift on readiness probes and p95 error rate SLIs.']
      },
      {
        id: 'tv-ml-1',
        sector: 'Tech',
        position: 'AI / ML Engineer',
        topic: 'Evaluation Metrics & Data Leakage',
        q: 'You built a fraud classifier with 99.1% accuracy on 0.5% fraud data, yet it fails badly in production. Why did accuracy mislead you?',
        focus: 'Class Imbalance · Precision-Recall AUC · Temporal Leakage',
        keywords: ['imbalance', 'precision', 'recall', 'leakage', 'f1', 'split'],
        tips: ['Explain why predicting all non-fraud yields 99.5% accuracy trivially; optimize PR-AUC/F1/cost matrix.', 'Check target/future leakage and use time-based train/validation splits.']
      },
      {
        id: 'tv-bank-1',
        sector: 'Banking',
        position: 'Credit Risk Analyst',
        topic: 'Credit Underwriting & Financial Ratios',
        q: 'An MSME applicant shows strong revenue growth, yet its Current Ratio is 0.85 and DSCR is 0.92. Would you sanction the working capital loan?',
        focus: 'Liquidity Risk · DSCR & GST Verification',
        keywords: ['dscr', 'current', 'liquidity', 'collateral', 'gst', 'hold'],
        tips: ['State clearly why Current Ratio < 1.0 and DSCR < 1.0 signal cashflow stress.', 'Mention checking receivables aging, GSTR-2B/3B reconciliation, and collateral margin before deciding.']
      },
      {
        id: 'tv-bank-2',
        sector: 'Banking',
        position: 'Credit Risk Analyst',
        topic: 'KYC, AML & Asset Quality',
        q: 'How do Special Mention Accounts (SMA-0/1/2) prevent loans from slipping silently into Non-Performing Assets (NPA)?',
        focus: 'DPD Buckets · Early Warning Action',
        keywords: ['sma', 'npa', '90', 'dpd', 'overdue', 'restructure'],
        tips: ['Define 1–30, 31–60, and 61–90 DPD SMA buckets before 90+ day NPA classification.', 'Mention proactive borrower outreach and cashflow monitoring.']
      },
      {
        id: 'tv-ca-1',
        sector: 'Banking',
        position: 'CA / Audit & Compliance',
        topic: 'GST Reconciliation & Statutory Audit',
        q: 'During a statutory audit, a client claimed INR 42L Input Tax Credit in GSTR-3B, while GSTR-2B reflects only INR 31L. What audit steps do you take?',
        focus: 'Rule 36(4) ITC Cap · Vendor Compliance · Working Papers',
        keywords: ['gstr', 'itc', 'reconcile', 'vendor', 'reversal', 'interest'],
        tips: ['Highlight excess ITC restriction under GSTR-2B matching norms and risk of reversal + interest/penalty.', 'Check vendor filing status, invoice cutoff dates, and issue management letter adjustments.']
      },
      {
        id: 'tv-ca-2',
        sector: 'Banking',
        position: 'CA / Audit & Compliance',
        topic: 'Ind AS / Revenue & Audit Sampling',
        q: 'A SaaS client books 100% of a 3-year upfront enterprise license as Year-1 revenue to beat EBITDA targets. How do you audit and restate this?',
        focus: 'Ind AS 115 / IFRS 15 · Performance Obligations · Deferred Revenue',
        keywords: ['ind as', 'deferred', 'obligation', 'over time', 'cut-off', 'sampling'],
        tips: ['Cite Ind AS 115 / IFRS 15 revenue recognition over performance obligation periods.', 'Reclassify unearned portion to Deferred Revenue / Contract Liability and test contract cut-off samples.']
      },
      {
        id: 'tv-fin-1',
        sector: 'Banking',
        position: 'Financial / Investment Analyst',
        topic: '3-Statement Modeling & Cash Flow Quality',
        q: 'A listed company reports Net Income up 35% YoY, while Operating Cash Flow drops sharply. Walk through three places you inspect first.',
        focus: 'Working Capital · Receivables / Inventory Bloat · Revenue Quality',
        keywords: ['working capital', 'receivables', 'inventory', 'cash flow', 'dso', 'capex'],
        tips: ['Check Days Sales Outstanding (DSO) spikes, inventory buildup, and non-cash gains.', 'Explain how working capital cash drain lowers Free Cash Flow even when accounting profit rises.']
      },
      {
        id: 'tv-fin-2',
        sector: 'Banking',
        position: 'Financial / Investment Analyst',
        topic: 'Valuation & DCF Sensitivity',
        q: 'In your DCF valuation, Terminal Value makes up 82% of Enterprise Value. How do you stress-test whether your valuation is credible?',
        focus: 'WACC vs Terminal Growth · Exit Multiple Cross-Check',
        keywords: ['wacc', 'terminal', 'sensitivity', 'multiple', 'perpetuity', 'fcff'],
        tips: ['Run a 2D sensitivity table across WACC and perpetual growth (`g` < GDP/inflation cap).', 'Cross-check against EV/EBITDA exit multiples and extend explicit forecast horizon if cash flows are back-ended.']
      },
      {
        id: 'tv-sport-1',
        sector: 'Sports',
        position: 'Sports Conditioning & Rehab',
        topic: 'Tournament Operations & Athlete Safety',
        q: 'How do you schedule a 2-day 16-team knockout + group tournament while minimizing soft-tissue injury spikes?',
        focus: 'Fixture Rest Windows · ACWR & R.I.C.E.',
        keywords: ['rest', 'warmup', 'rice', 'hydration', 'knockout', 'recovery'],
        tips: ['Compute match count (`N-1` = 15 for knockout) and ensure 90+ min recovery gaps.', 'Include dynamic warm-ups, hydration stations, and R.I.C.E. medical coverage.']
      },
      {
        id: 'tv-sport-2',
        sector: 'Sports',
        position: 'Sports Conditioning & Rehab',
        topic: 'Performance & Conditioning Science',
        q: 'Why does long-duration static stretching right before a 100m sprint hurt peak power, and what should replace it?',
        focus: 'ATP-PC Power · Dynamic Mobility',
        keywords: ['dynamic', 'static', 'atp', 'power', 'mobility', 'sprint'],
        tips: ['Explain transient force reduction from long static holds pre-sprint.', 'Recommend dynamic mobility + progressive sprint drills fueling the ATP-PC system.']
      },
      {
        id: 'tv-sport-3',
        sector: 'Sports',
        position: 'Sports Analytics & Ops',
        topic: 'Workload Monitoring & Injury Forecasting',
        q: 'A midfielder’s Acute:Chronic Workload Ratio (ACWR) jumps from 1.05 to 1.62 three days before a league final. What action do you recommend to the coach?',
        focus: 'ACWR Sweet Spot (0.8–1.3) · Taper & RPE Monitoring',
        keywords: ['acwr', 'acute', 'chronic', 'taper', 'rpe', 'load'],
        tips: ['Explain why ACWR > 1.5 spikes non-contact soft-tissue injury risk.', 'Propose high-speed sprint volume tapering, wellness RPE check, and physio screening.']
      },
      {
        id: 'tv-sport-4',
        sector: 'Sports',
        position: 'Sports Analytics & Ops',
        topic: 'Tactical Video & GPS Telemetry',
        q: 'Opposition scouting shows a rival concedes 60% of goals during high-press transitions. How do you structure a 10-minute match-prep brief for players?',
        focus: 'Expected Threat (xT) · Actionable Clips · Role Cues',
        keywords: ['transition', 'press', 'clips', 'channels', 'trigger', 'metrics'],
        tips: ['Limit to 4–5 tight video clips tied to clear pressing triggers and half-space passes.', 'Avoid data overload; convert telemetry into concrete positioning cues.']
      },
      {
        id: 'tv-dance-1',
        sector: 'Dance & Arts',
        position: 'Choreography & Stage Direction',
        topic: 'Stage Blocking & Sightlines',
        q: 'You are choreographing 12 dancers on a compact proscenium stage. How do you ensure back-row performers remain clearly visible and transitions look seamless?',
        focus: 'Window Formations · 8-Count Transitions · Cueing',
        keywords: ['window', 'downstage', 'count', 'sightline', 'levels', 'transition'],
        tips: ['Mention staggered window spacing and vertical levels (floor/mid/high).', 'Tie transitions to exact 8-count musical phrasing and downstage/upstage directions.']
      },
      {
        id: 'tv-dance-2',
        sector: 'Dance & Arts',
        position: 'Stage Production & Music',
        topic: 'Classical Rhythm & Show Production',
        q: 'How do you prepare a technical cue sheet for a live showcase combining Indian classical (`Tala`/`Laya`) and contemporary music?',
        focus: 'Cue Sheet Sync · Crossover Discipline · Audio Backup',
        keywords: ['cue', 'tala', 'laya', 'lighting', 'crossover', 'backup'],
        tips: ['Cover exact timestamps for lighting booms/blackouts, `Sam` accents, dark wing crossovers, and Channel B audio backup.']
      },
      {
        id: 'tv-dance-3',
        sector: 'Dance & Arts',
        position: 'Choreography & Stage Direction',
        topic: 'Ensemble Pedagogy & Rehearsal Pacing',
        q: 'Two weeks before a juried festival premiere, half your ensemble struggles with a fast 7-beat (`Rupak Tala`) polyrhythmic section. How do you clean it without burnout?',
        focus: 'Tempo Layering · Vocalizing Bols · Mirror-Off Runs',
        keywords: ['tempo', 'count', 'tala', 'spacing', 'rehearsal', 'clarity'],
        tips: ['Slow tempo to 70% with spoken count/bols to lock muscle memory before building back to performance speed.', 'Schedule mirror-off facing runs and split micro-sections to prevent fatigue injuries.']
      },
      {
        id: 'tv-dance-4',
        sector: 'Dance & Arts',
        position: 'Stage Production & Music',
        topic: 'Live Sound & Stage Lighting Craft',
        q: 'During tech rehearsal, tabla floor mics feed back whenever vocalists step downstage, and side lighting washes out facial Abhinaya. How do you resolve both?',
        focus: 'Mic Gain/Monitor Angles · Front Wash vs Side Booms',
        keywords: ['feedback', 'monitor', 'mic', 'lighting', 'wash', 'soundcheck'],
        tips: ['Adjust monitor wedge placement/cardioid null angles and EQ notch resonant frequencies.', 'Balance low-intensity warm front face wash with sculpted side booms so expressions stay clear.']
      }
    ],
    aptitudeSections: [
      {
        id: 'quant',
        title: 'Quantitative Aptitude',
        icon: '∑',
        accent: '#059669',
        description: 'Core arithmetic, speed & distance, percentages, time & work, and probability.',
        topics: [
          {
            id: 'trains-speed',
            title: 'Problems on Trains & Speed',
            formulas: [
              '1 km/h = 5/18 m/s  |  1 m/s = 18/5 km/h',
              'Opposite directions: Relative speed = (u + v); Same direction: |u − v|',
              'Time to cross a bridge/platform of length P = (Train Length + P) / Speed'
            ],
            questions: [
              {
                id: 'qt-1',
                q: 'Two trains of lengths 140 m and 160 m run in opposite directions at 54 km/h and 36 km/h. How many seconds do they take to cross each other?',
                opts: ['10 s', '12 s', '15 s', '18 s'],
                ans: 1,
                formula: 'Time = (L1 + L2) / (u + v)',
                explain: 'Relative speed = (54 + 36) × 5/18 = 90 × 5/18 = 25 m/s. Total distance = 140 + 160 = 300 m. Time = 300 / 25 = 12 s.'
              },
              {
                id: 'qt-2',
                q: 'A train 150 m long passes a pole in 15 seconds and passes another train of the same length travelling in the opposite direction in 12 seconds. What is the speed of the second train?',
                opts: ['45 km/h', '50 km/h', '54 km/h', '60 km/h'],
                ans: 2,
                formula: 'v2 = ((L1 + L2) / t_cross) − (L1 / t_pole)',
                explain: 'Speed of train 1 = 150 / 15 = 10 m/s. Total distance = 150 + 150 = 300 m. Relative speed = 300 / 12 = 25 m/s. Speed of train 2 = 25 − 10 = 15 m/s = 15 × 18/5 = 54 km/h.'
              },
              {
                id: 'qt-3',
                q: 'A train running at 72 km/h crosses a 260 m long platform in 23 seconds. What is the length of the train?',
                opts: ['180 m', '200 m', '220 m', '240 m'],
                ans: 1,
                formula: 'Train Length = (Speed × Time) − Platform Length',
                explain: 'Speed = 72 × 5/18 = 20 m/s. Total distance covered in 23 s = 20 × 23 = 460 m. Train length = 460 − 260 = 200 m.'
              },
              {
                id: 'qt-4',
                q: 'Walking at 3/4 of his usual speed, a commuter is 15 minutes late to office. What is his usual time to cover the distance?',
                opts: ['30 min', '40 min', '45 min', '60 min'],
                ans: 2,
                formula: 'If speed becomes a/b of usual, time becomes b/a of usual',
                explain: 'New time = 4/3 of usual time T. Extra time = (4/3 − 1)T = T/3 = 15 min ⇒ T = 45 minutes.'
              }
            ]
          },
          {
            id: 'percent-profit',
            title: 'Percentages, Profit & Loss',
            formulas: [
              'SP = CP × (100 + Profit%) / 100',
              'Successive % change of x% and y% = (x + y + xy/100)%',
              'Percentage increase = ((New − Old) / Old) × 100'
            ],
            questions: [
              {
                id: 'qp-1',
                q: 'A microservice handles 240 requests/sec. After an optimization, throughput increases by 25%. How many requests does it process in 2 minutes?',
                opts: ['30,000', '36,000', '28,800', '32,400'],
                ans: 1,
                formula: 'Total = Base Rate × (1 + Increase%) × Seconds',
                explain: 'New throughput = 240 × 1.25 = 300 req/sec. In 2 minutes (120 seconds): 300 × 120 = 36,000 requests.'
              },
              {
                id: 'qp-2',
                q: 'A shopkeeper sells an article at ₹1,380 and earns a 15% profit. What was the cost price of the article?',
                opts: ['₹1,150', '₹1,200', '₹1,225', '₹1,250'],
                ans: 1,
                formula: 'CP = (SP × 100) / (100 + Profit%)',
                explain: 'CP = 1380 × 100 / 115 = ₹1,200. Check: 1200 + 15% of 1200 (180) = ₹1,380.'
              },
              {
                id: 'qp-3',
                q: 'If the price of a laptop is first increased by 20% and then decreased by 20%, what is the net percentage change?',
                opts: ['No change', '2% decrease', '4% decrease', '4% increase'],
                ans: 2,
                formula: 'Net % = x + y + (xy / 100)',
                explain: 'Net change = +20 − 20 + (20 × −20)/100 = −4%, meaning a 4% net decrease.'
              },
              {
                id: 'qp-4',
                q: 'In an exam, a student needs 40% to pass. He scores 175 marks and fails by 25 marks. What are the maximum marks?',
                opts: ['400', '450', '500', '600'],
                ans: 2,
                formula: 'Passing Marks = Score + Shortfall = Pass% × Max',
                explain: 'Passing marks = 175 + 25 = 200. Since 40% of Maximum Marks = 200, Maximum Marks = 200 / 0.40 = 500.'
              }
            ]
          },
          {
            id: 'time-work',
            title: 'Time, Work & Pipes',
            formulas: [
              'If A finishes work in x days and B in y days, together = (xy) / (x + y) days',
              'Chain rule: M1 × D1 × H1 = M2 × D2 × H2 (for equal work)',
              'Outlet pipe rate is subtracted from inlet pipe rate'
            ],
            questions: [
              {
                id: 'qw-1',
                q: 'A can complete a task in 12 days and B can complete the same task in 18 days. Working together, in how many days will they finish it?',
                opts: ['6.5 days', '7.2 days', '8.0 days', '9.0 days'],
                ans: 1,
                formula: 'Combined Time = (A × B) / (A + B)',
                explain: 'Combined 1-day work = 1/12 + 1/18 = (3 + 2)/36 = 5/36. Total time = 36/5 = 7.2 days.'
              },
              {
                id: 'qw-2',
                q: 'Pipe A can fill a tank in 10 hours, while Pipe B can empty the full tank in 15 hours. If both pipes are opened together, how long will it take to fill the tank?',
                opts: ['20 hours', '25 hours', '30 hours', '35 hours'],
                ans: 2,
                formula: 'Net 1-hour fill = 1/Inlet − 1/Outlet',
                explain: 'Net part filled in 1 hour = 1/10 − 1/15 = (3 − 2)/30 = 1/30. Hence, the tank fills in 30 hours.'
              },
              {
                id: 'qw-3',
                q: '12 engineers can build a module in 10 days working 6 hours a day. How many days will 15 engineers take working 8 hours a day?',
                opts: ['5 days', '6 days', '7 days', '8 days'],
                ans: 1,
                formula: 'M1 × D1 × H1 = M2 × D2 × H2',
                explain: '12 × 10 × 6 = 15 × D2 × 8 ⇒ 720 = 120 × D2 ⇒ D2 = 6 days.'
              },
              {
                id: 'qw-4',
                q: 'A and B together complete a sprint job in 6 days. A alone takes 10 days. In how many days can B alone finish the job?',
                opts: ['12 days', '14 days', '15 days', '16 days'],
                ans: 2,
                formula: '1/B = 1/(A+B) − 1/A',
                explain: 'B’s 1-day work = 1/6 − 1/10 = (5 − 3)/30 = 2/30 = 1/15. So B alone finishes in 15 days.'
              }
            ]
          },
          {
            id: 'perm-prob',
            title: 'Permutation, Combination & Probability',
            formulas: [
              'Arrangements of n items with r identical items = n! / r!',
              'nCr = n! / (r! × (n − r)!)',
              'Probability P(E) = Favorable Outcomes / Total Outcomes'
            ],
            questions: [
              {
                id: 'qc-1',
                q: 'In how many different ways can the letters of the word "LEADER" be arranged?',
                opts: ['120', '360', '720', '180'],
                ans: 1,
                formula: 'Permutations = n! / (repeated letter factorials)',
                explain: '"LEADER" has 6 letters in total with E appearing twice. Arrangements = 6! / 2! = 720 / 2 = 360.'
              },
              {
                id: 'qc-2',
                q: 'From a group of 5 boys and 4 girls, a 3-member committee is to be formed with at least 1 girl. In how many ways can this be done?',
                opts: ['64', '74', '80', '84'],
                ans: 1,
                formula: 'At least 1 girl = Total ways − All-boys ways',
                explain: 'Total committees = 9C3 = 84. All-boys committees = 5C3 = 10. Ways with at least 1 girl = 84 − 10 = 74.'
              },
              {
                id: 'qc-3',
                q: 'Two fair dice are thrown simultaneously. What is the probability of getting a sum of 9?',
                opts: ['1/6', '1/9', '1/12', '5/36'],
                ans: 1,
                formula: 'P(Sum = 9) = Favorable Pairs / 36',
                explain: 'Total outcomes = 6 × 6 = 36. Favorable pairs summing to 9: (3,6), (4,5), (5,4), (6,3) → 4 pairs. Probability = 4/36 = 1/9.'
              },
              {
                id: 'qc-4',
                q: 'A bag contains 4 red, 5 blue, and 3 green balls. Two balls are drawn at random. What is the probability that both are blue?',
                opts: ['5/33', '1/6', '5/36', '10/33'],
                ans: 0,
                formula: 'P(2 Blue) = 5C2 / 12C2',
                explain: 'Total balls = 12. 5C2 = 10 and 12C2 = (12 × 11)/2 = 66. Probability = 10/66 = 5/33.'
              }
            ]
          },
          {
            id: 'averages-ratios',
            title: 'Averages, Ages & Ratios',
            formulas: [
              'Average = Sum of observations / Count',
              'For consecutive odd/even numbers of odd count, the average equals the middle term',
              'Age difference between two people always remains constant across years'
            ],
            questions: [
              {
                id: 'qa-1',
                q: 'The average of five consecutive odd numbers is 27. What is the largest of these numbers?',
                opts: ['29', '31', '33', '35'],
                ans: 1,
                formula: 'Middle term of 5 consecutive odd numbers = Average',
                explain: 'The middle (3rd) odd number is 27, so the numbers are 23, 25, 27, 29, 31. The largest is 31.'
              },
              {
                id: 'qa-2',
                q: 'Present ages of Sameer and Anand are in the ratio 5 : 4. Three years hence, the ratio of their ages will become 11 : 9. What is Anand’s present age?',
                opts: ['20 years', '24 years', '27 years', '30 years'],
                ans: 1,
                formula: '(5x + 3) / (4x + 3) = 11 / 9',
                explain: '9(5x + 3) = 11(4x + 3) ⇒ 45x + 27 = 44x + 33 ⇒ x = 6. Anand’s present age = 4x = 24 years.'
              },
              {
                id: 'qa-3',
                q: 'The average weight of 8 persons increases by 2.5 kg when a new person replaces one weighing 65 kg. What is the weight of the new person?',
                opts: ['75 kg', '80 kg', '85 kg', '90 kg'],
                ans: 2,
                formula: 'New Weight = Replaced Weight + (Count × Average Increase)',
                explain: 'Total weight increased by 8 × 2.5 = 20 kg. Therefore, weight of the new person = 65 + 20 = 85 kg.'
              },
              {
                id: 'qa-4',
                q: 'Two numbers are in the ratio 3 : 5. If 9 is subtracted from each, the new numbers are in the ratio 12 : 23. What is the smaller number?',
                opts: ['27', '33', '44', '55'],
                ans: 1,
                formula: '(3x − 9) / (5x − 9) = 12 / 23',
                explain: '23(3x − 9) = 12(5x − 9) ⇒ 69x − 207 = 60x − 108 ⇒ 9x = 99 ⇒ x = 11. Smaller number = 3 × 11 = 33.'
              }
            ]
          }
        ]
      },
      {
        id: 'logical',
        title: 'Logical Reasoning',
        icon: '◈',
        accent: '#1d4ed8',
        description: 'Number series, rankings, blood relations, direction sense, coding & syllogisms.',
        topics: [
          {
            id: 'series',
            title: 'Number & Letter Series',
            formulas: [
              'Check first and second-order differences before testing products/powers',
              'For alphanumeric series, solve the letter pattern and number pattern independently'
            ],
            questions: [
              {
                id: 'ls-1',
                q: 'Find the next term in the sequence: 3, 8, 18, 38, 78, ?',
                opts: ['148', '158', '162', '138'],
                ans: 1,
                formula: 'Next term = (Previous × 2) + 2',
                explain: 'Pattern is ×2 + 2: (3×2+2=8), (8×2+2=18), (18×2+2=38), (38×2+2=78), (78×2+2=158).'
              },
              {
                id: 'ls-2',
                q: 'Find the missing number in the series: 2, 6, 12, 20, 30, ?, 56.',
                opts: ['40', '42', '44', '46'],
                ans: 1,
                formula: 'nth term = n(n + 1), or differences +4, +6, +8, +10, +12, +14',
                explain: 'Consecutive differences grow by +2: 4, 6, 8, 10, 12, 14. Missing term = 30 + 12 = 42 (and 42 + 14 = 56).'
              },
              {
                id: 'ls-3',
                q: 'Look at this series: F2, __, D8, C16, B32. What should fill the blank?',
                opts: ['E4', 'G4', 'E6', 'D4'],
                ans: 0,
                formula: 'Letters step −1; numbers double ×2',
                explain: 'Letters step backward (F, E, D, C, B) while numbers double (2, 4, 8, 16, 32). The missing term is E4.'
              },
              {
                id: 'ls-4',
                q: 'Find the wrong number in the series: 7, 14, 28, 55, 112, 224.',
                opts: ['14', '28', '55', '112'],
                ans: 2,
                formula: 'Each term = Previous × 2',
                explain: 'Every term doubles the previous one: 7, 14, 28, 56, 112, 224. Hence 55 is wrong (it should be 56).'
              }
            ]
          },
          {
            id: 'relations-rank',
            title: 'Ranking, Blood Relations & Direction',
            formulas: [
              'Total people in a row = Left Rank + Right Rank − 1',
              'Trace direction turns on a 2D (x, y) grid: North (+y), East (+x)'
            ],
            questions: [
              {
                id: 'lr-1',
                q: 'In a team of 5 engineers (P, Q, R, S, T), P is faster than Q but slower than R. T is faster than R, and S is slower than Q. Who is the 3rd fastest?',
                opts: ['R', 'P', 'Q', 'T'],
                ans: 1,
                formula: 'Build strict inequality chain from clues',
                explain: 'Ordering from fastest to slowest: T > R > P > Q > S. Therefore, the 3rd fastest engineer is P.'
              },
              {
                id: 'lr-2',
                q: 'Pointing to a man in a photograph, Anita said, "His mother is the only daughter of my mother." How is Anita related to that man?',
                opts: ['Sister', 'Aunt', 'Mother', 'Cousin'],
                ans: 2,
                formula: 'Break possessive clauses from inside out',
                explain: '"The only daughter of my mother" refers to Anita herself. Thus Anita is the man’s Mother.'
              },
              {
                id: 'lr-3',
                q: 'A person walks 5 km towards East, turns right and walks 4 km, then turns right again and walks 5 km. Where is he relative to his starting point?',
                opts: ['4 km North', '4 km South', '5 km East', '9 km South'],
                ans: 1,
                formula: 'East (+5, 0) → Right/South (0, −4) → Right/West (−5, 0)',
                explain: 'Net East-West displacement = 5 − 5 = 0 km. Net North-South displacement = 4 km South. He is 4 km South of the start.'
              },
              {
                id: 'lr-4',
                q: 'In a row of 40 students, Arjun is 13th from the left end. What is his rank from the right end?',
                opts: ['27th', '28th', '29th', '30th'],
                ans: 1,
                formula: 'Right Rank = Total − Left Rank + 1',
                explain: 'Rank from right = 40 − 13 + 1 = 28th.'
              }
            ]
          },
          {
            id: 'coding-syllogism',
            title: 'Coding-Decoding & Syllogisms',
            formulas: [
              'Reverse alphabet position = 27 − Forward position (A=1..Z=26)',
              'In syllogisms, use Venn diagrams to test whether a conclusion holds in ALL valid cases'
            ],
            questions: [
              {
                id: 'lc-1',
                q: 'In a certain code, CLOUD is written as DMPVE. How is STACK written in that code?',
                opts: ['TUBDL', 'TUBCL', 'SUBDL', 'TVBDM'],
                ans: 0,
                formula: 'Each letter shifts +1 forward in the alphabet',
                explain: 'C→D, L→M, O→P, U→V, D→E (+1 shift). Applying +1 to STACK gives S→T, T→U, A→B, C→D, K→L = TUBDL.'
              },
              {
                id: 'lc-2',
                q: 'Statements: All APIs are endpoints. Some endpoints are cached. Conclusions: (I) Some APIs are cached. (II) All cached items are endpoints.',
                opts: ['Only I follows', 'Only II follows', 'Both I and II follow', 'Neither I nor II follows'],
                ans: 3,
                formula: 'Test if overlap between APIs and Cached is forced',
                explain: 'APIs sit inside Endpoints, and Cached overlaps Endpoints—but Cached need not touch APIs or stay inside Endpoints. Neither follows.'
              },
              {
                id: 'lc-3',
                q: 'If WORK is coded as 4-12-9-16, how is DONE coded in the same system?',
                opts: ['23-12-13-22', '22-12-13-23', '4-15-14-5', '23-13-12-22'],
                ans: 0,
                formula: 'Code = 27 − Alphabet Position (A=1..Z=26)',
                explain: 'W(23)→4, O(15)→12, R(18)→9, K(11)→16. For DONE: D(4)→23, O(15)→12, N(14)→13, E(5)→22 ⇒ 23-12-13-22.'
              },
              {
                id: 'lc-4',
                q: 'Statements: All servers are machines. No machine is offline. Conclusions: (I) No server is offline. (II) Some machines are servers.',
                opts: ['Only I follows', 'Only II follows', 'Both I and II follow', 'Neither follows'],
                ans: 2,
                formula: 'Universal containment + Universal negative',
                explain: 'Since all servers are inside machines and machines have zero overlap with offline, no server is offline (I). Also all A are B implies some B are A (II). Both follow.'
              }
            ]
          }
        ]
      },
      {
        id: 'verbal',
        title: 'Verbal Ability',
        icon: 'Aa',
        accent: '#7c3aed',
        description: 'Sentence correction, subject-verb agreement, vocabulary, idioms & one-word substitutions.',
        topics: [
          {
            id: 'grammar',
            title: 'Sentence Correction & Spotting Errors',
            formulas: [
              'With "Neither A nor B", the verb agrees with the closer subject B',
              'Indefinite pronouns like "Each", "Everyone", "Either" take singular verbs'
            ],
            questions: [
              {
                id: 'vg-1',
                q: 'Choose the most concise, professional replacement: "Due to the fact that the server crashed, we postponed the release."',
                opts: [
                  'Because the server crashed, we postponed the release.',
                  'Owing to the fact the server crashed, we postponed.',
                  'On account of the fact of crashing, we postponed.',
                  'The server crashed, therefore postponing was done.'
                ],
                ans: 0,
                formula: 'Prefer direct single-word conjunctions over wordy phrases',
                explain: '"Because" replaces the wordy phrase "Due to the fact that" clearly and directly.'
              },
              {
                id: 'vg-2',
                q: 'Identify the grammatically correct sentence:',
                opts: [
                  'Neither the manager nor the developers was informed.',
                  'Neither the manager nor the developers were informed.',
                  'Neither the manager or the developers were informed.',
                  'Neither the manager nor the developers is informed.'
                ],
                ans: 1,
                formula: 'Neither ... nor pairs with the verb matching the nearer noun',
                explain: '"Neither" pairs with "nor", and the verb agrees with the nearer plural subject "developers" → "were informed".'
              },
              {
                id: 'vg-3',
                q: 'Fill in the blank with the right preposition: "The new caching layer is fully compatible ____ our legacy database."',
                opts: ['to', 'with', 'for', 'against'],
                ans: 1,
                formula: 'Standard collocation: compatible with',
                explain: 'The correct idiomatic preposition following "compatible" is "with".'
              },
              {
                id: 'vg-4',
                q: 'Spot the part with a grammatical error: "(A) Each of the interns / (B) have submitted / (C) the final project report / (D) before Friday."',
                opts: ['Part A', 'Part B', 'Part C', 'No error'],
                ans: 1,
                formula: 'Each + of + plural noun → singular verb',
                explain: 'The subject is singular ("Each"), so Part B should use "has submitted" instead of "have submitted".'
              }
            ]
          },
          {
            id: 'vocab-idioms',
            title: 'Synonyms, Antonyms & Idioms',
            formulas: [
              'Watch prefixes/roots: "miti-" (soften), "syn-" (together), "aggrav-" (worsen)'
            ],
            questions: [
              {
                id: 'vv-1',
                q: 'Choose the synonym closest in meaning to RESILIENT:',
                opts: ['Fragile', 'Adaptable & Tough', 'Hesitant', 'Redundant'],
                ans: 1,
                formula: 'Resilient = able to recover quickly from difficulties',
                explain: '"Resilient" describes someone or a system that bounces back and adapts under stress.'
              },
              {
                id: 'vv-2',
                q: 'Choose the antonym (opposite) of MITIGATE:',
                opts: ['Alleviate', 'Aggravate', 'Measure', 'Validate'],
                ans: 1,
                formula: 'Mitigate = make less severe; Opposite = make worse',
                explain: 'To mitigate is to lessen severity; its direct opposite is "aggravate" (to make worse).'
              },
              {
                id: 'vv-3',
                q: 'What does the idiom "Hit the ground running" mean in a workplace context?',
                opts: [
                  'To fail immediately after starting',
                  'To start a new role or project energetically and effectively',
                  'To leave a meeting abruptly',
                  'To delay a product launch'
                ],
                ans: 1,
                formula: 'Workplace idiom for fast, productive onboarding',
                explain: '"Hit the ground running" means beginning a new task or job with immediate energy and competence.'
              },
              {
                id: 'vv-4',
                q: 'Choose the correct one-word substitution for: "A brief, clear summary of key points"',
                opts: ['Digression', 'Synopsis', 'Ambiguity', 'Hyperbole'],
                ans: 1,
                formula: 'syn- (together) + opsis (view) = brief overview',
                explain: 'A "synopsis" is a concise summary or general overview of an outline, report, or work.'
              }
            ]
          }
        ]
      },
      {
        id: 'di',
        title: 'Data Interpretation',
        icon: '▤',
        accent: '#d97706',
        description: 'Table charts, year-over-year percentage growth, ratios & averages.',
        topics: [
          {
            id: 'table-charts',
            title: 'Table Chart Analysis',
            formulas: [
              '% Growth = ((Current − Previous) / Previous) × 100',
              'Average = Sum of observations / Number of observations'
            ],
            table: {
              caption: 'Campus Engineering Placement Offers by Branch (2024–2026)',
              headers: ['Branch', '2024 Offers', '2025 Offers', '2026 Offers'],
              rows: [
                ['CSE', '120', '150', '180'],
                ['ECE', '80', '100', '110'],
                ['ME', '60', '50', '65'],
                ['Civil', '40', '45', '45']
              ]
            },
            questions: [
              {
                id: 'di-1',
                q: 'Based on the placement table above, what is the percentage increase in CSE offers from 2024 to 2026?',
                opts: ['40%', '45%', '50%', '60%'],
                ans: 2,
                formula: '% Increase = ((2026 − 2024) / 2024) × 100',
                explain: 'CSE offers rose from 120 to 180. Increase = 60. Percentage increase = (60 / 120) × 100 = 50%.'
              },
              {
                id: 'di-2',
                q: 'What is the ratio of total offers across all branches in 2024 to total offers in 2026?',
                opts: ['2 : 3', '3 : 4', '4 : 5', '5 : 6'],
                ans: 1,
                formula: 'Sum column totals first, then simplify ratio',
                explain: '2024 total = 120 + 80 + 60 + 40 = 300. 2026 total = 180 + 110 + 65 + 45 = 400. Ratio = 300 : 400 = 3 : 4.'
              },
              {
                id: 'di-3',
                q: 'Which branch recorded the highest percentage growth in offers from 2025 to 2026?',
                opts: ['CSE', 'ECE', 'ME', 'Civil'],
                ans: 2,
                formula: 'Compare (2026 − 2025) / 2025 across all 4 branches',
                explain: 'CSE = 30/150 (20%), ECE = 10/100 (10%), ME = 15/50 (30%), Civil = 0%. ME achieved the highest growth at 30%.'
              },
              {
                id: 'di-4',
                q: 'What is the average number of offers in ECE across the three years (2024–2026)?',
                opts: ['92.50', '95.00', '96.67', '98.33'],
                ans: 2,
                formula: 'Average = (2024 + 2025 + 2026) / 3',
                explain: 'Sum for ECE = 80 + 100 + 110 = 290. Average = 290 / 3 = 96.67.'
              }
            ]
          }
        ]
      },
      {
        id: 'tech',
        title: 'Technical & CS Aptitude',
        icon: '</>',
        accent: '#0d9488',
        description: 'Data structures, Big-O complexity, SQL queries, OS scheduling & HTTP.',
        topics: [
          {
            id: 'dsa-complexity',
            title: 'Data Structures & Complexity',
            formulas: [
              'Balanced BST height = O(log n)',
              'Any tree with n vertices always has exactly n − 1 edges'
            ],
            questions: [
              {
                id: 'td-1',
                q: 'What is the worst-case time complexity of searching for an element in a balanced Binary Search Tree (such as an AVL tree) with n nodes?',
                opts: ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'],
                ans: 1,
                formula: 'Search time = O(tree height)',
                explain: 'An AVL tree guarantees height h = O(log n), so lookup compares at most O(log n) nodes in the worst case.'
              },
              {
                id: 'td-2',
                q: 'Which data structure is primarily used by Breadth-First Search (BFS) on a graph?',
                opts: ['Stack', 'Queue', 'Priority Queue only', 'Disjoint Set'],
                ans: 1,
                formula: 'BFS explores level-by-level (FIFO order)',
                explain: 'BFS processes vertices in First-In, First-Out order using a Queue so closer layers are visited before deeper ones.'
              },
              {
                id: 'td-3',
                q: 'How many edges does a tree with n vertices always have?',
                opts: ['n', 'n − 1', 'n + 1', '2n − 1'],
                ans: 1,
                formula: 'Connected acyclic graph property: |E| = |V| − 1',
                explain: 'A tree is a minimally connected acyclic graph; with n vertices, it always contains exactly n − 1 edges.'
              },
              {
                id: 'td-4',
                q: 'Which sorting algorithm guarantees O(n log n) worst-case time complexity and is stable?',
                opts: ['Quick Sort', 'Heap Sort', 'Merge Sort', 'Selection Sort'],
                ans: 2,
                formula: 'Quick Sort worst-case is O(n²); Heap Sort is unstable',
                explain: 'Merge Sort always runs in O(n log n) worst-case time and preserves the relative order of equal keys (stable).'
              }
            ]
          },
          {
            id: 'sql-cs',
            title: 'SQL & Core CS Fundamentals',
            formulas: [
              'SQL execution order: FROM → WHERE → GROUP BY → HAVING → SELECT → ORDER BY',
              'ACID = Atomicity, Consistency, Isolation, Durability'
            ],
            questions: [
              {
                id: 'ts-1',
                q: 'Which SQL clause is used to filter aggregated groups created by GROUP BY?',
                opts: ['WHERE', 'HAVING', 'ORDER BY', 'DISTINCT'],
                ans: 1,
                formula: 'WHERE filters rows; HAVING filters groups',
                explain: 'WHERE runs before grouping, whereas HAVING filters groups after aggregate functions like COUNT() or SUM() are computed.'
              },
              {
                id: 'ts-2',
                q: 'Which HTTP status code indicates that a request succeeded and a new resource was created?',
                opts: ['200 OK', '201 Created', '204 No Content', '301 Moved Permanently'],
                ans: 1,
                formula: '201 = resource created (typically after POST)',
                explain: 'HTTP 201 Created confirms the request succeeded and led to the creation of one or more new resources.'
              },
              {
                id: 'ts-3',
                q: 'In Operating Systems, which scheduling algorithm can cause starvation of long processes?',
                opts: ['Round Robin', 'First Come First Serve (FCFS)', 'Shortest Job First (SJF)', 'FIFO'],
                ans: 2,
                formula: 'Continuous arrival of short jobs blocks long jobs',
                explain: 'In SJF (especially preemptive SRTF), a steady stream of shorter jobs can indefinitely delay a long process (starvation).'
              },
              {
                id: 'ts-4',
                q: 'What does ACID stand for in relational database transactions?',
                opts: [
                  'Atomicity, Consistency, Isolation, Durability',
                  'Availability, Consistency, Integrity, Durability',
                  'Atomicity, Concurrency, Isolation, Distribution',
                  'Accuracy, Consistency, Isolation, Durability'
                ],
                ans: 0,
                formula: 'Standard relational transaction guarantees',
                explain: 'ACID stands for Atomicity, Consistency, Isolation, and Durability—the four guarantees of reliable database transactions.'
              }
            ]
          }
        ]
      },
      {
        id: 'puzzles',
        title: 'Puzzles & Brainteasers',
        icon: '❖',
        accent: '#e11d48',
        description: 'Classic interview puzzles, balance-scale logic, clocks, calendars & number tricks.',
        topics: [
          {
            id: 'classic-puzzles',
            title: 'Classic Interview Puzzles',
            formulas: [
              'Balance scale divides candidates into 3 outcomes per weighing (left, right, balanced) ⇒ max 3^k items in k weighings',
              'Handshakes among n people = n(n − 1) / 2'
            ],
            questions: [
              {
                id: 'pz-1',
                q: 'You have 8 identical-looking balls, and 1 is slightly heavier. Using a two-pan balance scale, what is the minimum number of weighings required to guarantee finding the heavier ball?',
                opts: ['1', '2', '3', '4'],
                ans: 1,
                formula: '3^k ≥ N ⇒ 3^2 = 9 ≥ 8',
                explain: 'Weigh 3 vs 3 first. If balanced, weigh the remaining 2 (1 vs 1). If unbalanced, take the heavier 3 and weigh 1 vs 1. Minimum = 2 weighings.'
              },
              {
                id: 'pz-2',
                q: 'Two runners start toward each other from points 60 km apart at 15 km/h each. A fly flies back and forth between them at 25 km/h until they meet. What total distance does the fly cover?',
                opts: ['40 km', '45 km', '50 km', '60 km'],
                ans: 2,
                formula: 'Fly Distance = Fly Speed × Time Until Runners Meet',
                explain: 'Runners close at 15 + 15 = 30 km/h, so they meet in 60 / 30 = 2 hours. In 2 hours at 25 km/h, the fly covers 25 × 2 = 50 km.'
              },
              {
                id: 'pz-3',
                q: 'At a tech meetup, 10 people shake hands with every other person exactly once. How many total handshakes occur?',
                opts: ['40', '45', '50', '90'],
                ans: 1,
                formula: 'Total handshakes = nC2 = n(n − 1) / 2',
                explain: '10 × 9 / 2 = 45 unique handshakes.'
              },
              {
                id: 'pz-4',
                q: 'A clock shows 3:15. What is the acute angle between the hour hand and the minute hand?',
                opts: ['0°', '5°', '7.5°', '15°'],
                ans: 2,
                formula: 'Angle = |30H − 5.5M|',
                explain: 'At 3:15, minute hand is at 90°, and hour hand moves 0.5°/min past 3 (90° + 15 × 0.5° = 97.5°). Difference = 7.5°.'
              }
            ]
          },
          {
            id: 'clock-calendar',
            title: 'Clocks, Calendars & Number Tricks',
            formulas: [
              'Non-leap year = 1 odd day; Leap year = 2 odd days',
              'For unit digits of powers, find the cyclic period (at most 4)'
            ],
            questions: [
              {
                id: 'pc-1',
                q: 'If January 1, 2026 is a Thursday, what day of the week is January 1, 2027?',
                opts: ['Thursday', 'Friday', 'Saturday', 'Sunday'],
                ans: 1,
                formula: 'Ordinary year advances the calendar by +1 day',
                explain: '2026 is a non-leap year (365 days = 52 weeks + 1 odd day). Thursday + 1 day = Friday.'
              },
              {
                id: 'pc-2',
                q: 'How many times in a 12-hour period are the hour and minute hands of a clock at right angles (90°) to each other?',
                opts: ['11', '12', '22', '24'],
                ans: 2,
                formula: '2 right angles per hour except around 3 and 9 o’clock',
                explain: 'The hands form a 90° angle 22 times in 12 hours (and 44 times in a full 24-hour day).'
              },
              {
                id: 'pc-3',
                q: 'What is the unit digit of 7^25?',
                opts: ['1', '3', '7', '9'],
                ans: 2,
                formula: 'Unit digits of 7^n cycle every 4: 7, 9, 3, 1',
                explain: '25 mod 4 = 1, so the unit digit matches 7^1, which is 7.'
              },
              {
                id: 'pc-4',
                q: 'If 3 cats catch 3 mice in 3 minutes, how many minutes does it take 100 cats to catch 100 mice working simultaneously?',
                opts: ['1 minute', '3 minutes', '33 minutes', '100 minutes'],
                ans: 1,
                formula: 'Each cat catches 1 mouse in 3 minutes independently',
                explain: 'Since 3 cats take 3 minutes for 3 mice, 1 cat takes 3 minutes per mouse. Working in parallel, 100 cats catch 100 mice in 3 minutes.'
              }
            ]
          }
        ]
      }
    ],
    aptitudeQuestions: [
      {
        cat: 'Quantitative · Percentages',
        q: 'A microservice handles 240 requests/sec. After an optimization, throughput increases by 25%. How many requests does it process in 2 minutes?',
        opts: ['30,000', '36,000', '28,800', '32,400'],
        ans: 1,
        explain: '240 × 1.25 = 300 req/sec. In 2 minutes (120 seconds): 300 × 120 = 36,000 requests.'
      },
      {
        cat: 'Quantitative · Trains',
        q: 'Two trains of lengths 140m and 160m run in opposite directions at 54 km/h and 36 km/h. How many seconds do they take to cross each other?',
        opts: ['10 s', '12 s', '15 s', '18 s'],
        ans: 1,
        explain: 'Relative speed = (54 + 36) × 5/18 = 25 m/s. Total distance = 140 + 160 = 300 m. Time = 300 / 25 = 12 s.'
      },
      {
        cat: 'Quantitative · Time & Work',
        q: 'A can complete a task in 12 days and B in 18 days. Working together, in how many days will they finish it?',
        opts: ['6.5 days', '7.2 days', '8.0 days', '9.0 days'],
        ans: 1,
        explain: '1/12 + 1/18 = 5/36 work per day ⇒ 36/5 = 7.2 days.'
      },
      {
        cat: 'Quantitative · Probability',
        q: 'Two fair dice are thrown simultaneously. What is the probability of getting a sum of 9?',
        opts: ['1/6', '1/9', '1/12', '5/36'],
        ans: 1,
        explain: 'Favorable pairs: (3,6), (4,5), (5,4), (6,3) = 4 out of 36 outcomes ⇒ 4/36 = 1/9.'
      },
      {
        cat: 'Logical · Series',
        q: 'Find the next term in the sequence: 3, 8, 18, 38, 78, ?',
        opts: ['148', '158', '162', '138'],
        ans: 1,
        explain: 'Pattern is ×2 + 2: (3×2+2=8), (8×2+2=18), (18×2+2=38), (38×2+2=78), (78×2+2=158).'
      },
      {
        cat: 'Logical · Ranking',
        q: 'In a team of 5 engineers (P, Q, R, S, T), P is faster than Q but slower than R. T is faster than R, and S is slower than Q. Who is the 3rd fastest?',
        opts: ['R', 'P', 'Q', 'T'],
        ans: 1,
        explain: 'Order from fastest to slowest: T > R > P > Q > S. Therefore, the 3rd fastest engineer is P.'
      },
      {
        cat: 'Verbal · Grammar',
        q: 'Choose the most concise, professional replacement: "Due to the fact that the server crashed, we postponed the release."',
        opts: ['Because the server crashed, we postponed the release.', 'Owing to the fact the server crashed, we postponed.', 'On account of the fact of crashing, we postponed.', 'The server crashed, therefore postponing was done.'],
        ans: 0,
        explain: '"Because" replaces the wordy phrase "Due to the fact that" clearly and directly.'
      },
      {
        cat: 'Verbal · Vocabulary',
        q: 'Choose the antonym (opposite) of MITIGATE:',
        opts: ['Alleviate', 'Aggravate', 'Measure', 'Validate'],
        ans: 1,
        explain: 'Mitigate means to lessen severity; its opposite is aggravate (make worse).'
      },
      {
        cat: 'Tech · DSA',
        q: 'What is the worst-case time complexity of searching for an element in a balanced Binary Search Tree (such as an AVL tree) with n nodes?',
        opts: ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'],
        ans: 1,
        explain: 'Balanced BST height is O(log n), bounding worst-case search time to O(log n).'
      },
      {
        cat: 'Tech · SQL',
        q: 'Which SQL clause is used to filter aggregated groups created by GROUP BY?',
        opts: ['WHERE', 'HAVING', 'ORDER BY', 'DISTINCT'],
        ans: 1,
        explain: 'WHERE filters individual rows before grouping, whereas HAVING filters grouped results.'
      }
    ]
  },

  mentorProfile: {
    name: 'Verified Mentor',
    title: 'Industry & Domain Mentor',
    org: 'AMPRIORA Mentor Network',
    domain: 'Multi-Domain',
    bio: 'Guiding students across skill gaps, 48-hour Mini Projects, and placement interviews.',
    expertise: ['System Design', 'Credit Risk', 'Interview Prep'],
    availabilitySlots: 'Mon & Wed · 18:00–20:00 IST',
    meetingUrl: 'https://meet.ampriora.io/mentor-room',
    email: 'kavya.mentor@ampriora.edu',
    rating: 'Active Mentor',
    sessionsCompleted: 0
  },

  mentorSuite: {
    mentees: [],
    sessions: [],
    reviewQueue: [],
    assignments: []
  },

  adminProfile: {
    name: 'Siddharth Rao',
    title: 'Platform & Placement Administrator',
    org: 'AMPRIORA Operations HQ',
    email: 'admin@ampriora.edu'
  },

  adminSuite: {
    users: [
      { id: 'u-1', name: 'Aarav Sharma', role: 'Student', org: 'IIIT Hyderabad', email: 'aarav.sharma@ampriora.edu', metric: '72% Readiness · 2,480 XP', status: 'Active' },
      { id: 'u-2', name: 'Meera Nair', role: 'Student', org: 'NIT Trichy', email: 'meera.nair@ampriora.edu', metric: '84% Readiness · 3,120 XP', status: 'Active' },
      { id: 'u-3', name: 'Rohan Kulkarni', role: 'Student', org: 'BITS Pilani', email: 'rohan.k@ampriora.edu', metric: '79% Readiness · 2,890 XP', status: 'Active' },
      { id: 'u-4', name: 'Dr. Kavya Iyer', role: 'Mentor', org: 'Ex-Google · Systems', email: 'kavya.mentor@ampriora.edu', metric: '142 Sessions · 4.9★', status: 'Verified' },
      { id: 'u-5', name: 'Arjun Deshmukh', role: 'Mentor', org: 'Stripe · Staff Eng', email: 'arjun.m@ampriora.edu', metric: '68 Sessions · 4.8★', status: 'Verified' },
      { id: 'u-6', name: 'FinPulse Recruiting', role: 'Recruiter', org: 'FinPulse Labs', email: 'talent@finpulse.io', metric: 'Partner Organization', status: 'Active' }
    ],
    mentorApplications: [
      {
        id: 'ma-1',
        name: 'Vikramaditya Sen',
        company: 'NVIDIA · Senior CUDA Architect',
        experience: '8 yrs',
        specialty: 'C++, GPU Inference, System Design',
        status: 'Pending'
      },
      {
        id: 'ma-2',
        name: 'Neha Chawla',
        company: 'Microsoft · Principal PM',
        experience: '7 yrs',
        specialty: 'Product Engineering, HR & GD Panels',
        status: 'Pending'
      }
    ],
    announcements: [
      {
        id: 'ann-1',
        title: 'Winter Placement Drive: 60-Question IndiaBIX Aptitude Arena Live',
        audience: 'All Users',
        date: '2026-12-06',
        body: 'All 6 aptitude sections (Quantitative, Logical, Verbal, Data Interpretation, Tech CS, and Puzzles) are now open for practice and mock scoring.'
      },
      {
        id: 'ann-2',
        title: 'Mentor Office Hours Extended for December Mock Rounds',
        audience: 'Students & Mentors',
        date: '2026-12-04',
        body: 'Mentors can now mark 1-on-1 mock sessions complete and publish direct rubric feedback from the Mentor Hub.'
      }
    ]
  }
};
