/**
 * AMPRIORA — IIT Bombay Pitch Edition
 * Airy, stage-ready Landing, Dedicated Auth Pages & Uncluttered Dashboard
 */
window.AMPRIORA_UI = (function () {
  const S = window.AMPRIORA_STATE;
  const D = window.AMPRIORA_DATA;
  const ico = (name, size = 16) => (window.AMPRIORA_ICONS ? window.AMPRIORA_ICONS.svg(name, size) : '');

  let landingSimCompanyId = 'google-swe';
  let landingPillarIdx = 0;
  let openFaqIdx = 0;
  let heroMotionPaused = false;
  let landingIntroDone = false;
  let dashTab = 'gaps'; // 'gaps' | 'courses' | 'streak'
  let dashSimBoosts = { verifyTop: false, miniProject: false, roadmapHalf: false };
  let mobileNavOpen = false;
  let showLoginPassword = false;
  let loginEmailDraft = '';
  let animateAuthRise = true;
  let lastPublicRendered = '';
  let lastAnimatedRouteKey = '';
  let shellAnimated = false;
  let forceNextAnimation = false;
  let revealObserver = null;
  let pendingWelcomeTimer = null;
  let pendingAuthAction = null;
  let siteAssistantOpen = false;
  let siteAssistantBusy = false;
  let siteAssistantHistoryOpen = false;
  let siteAssistantSessionId = '';
  let lastAssistantUserScope = '';
  let activeSpeechRecognition = null;
  const siteAssistantTurns = [];
  const aiRemoteHistoryCache = { coach: null, guide: null };
  let loginRole = (() => {
    try {
      const r = new URLSearchParams(window.location.search).get('role');
      return r === 'mentor' || r === 'recruiter' ? r : 'student';
    } catch (_) {
      return 'student';
    }
  })();

  const PILLARS = [
    {
      num: '01',
      label: 'Profile & Setup',
      title: 'Start with a resume or a 60-second guided form',
      desc: 'AMPRIORA extracts your skills, projects, and education automatically — turning a static CV into a living career graph.',
      highlights: ['Resume AI extraction', 'Professional student profile showcase', 'Live skill & project editing']
    },
    {
      num: '02',
      label: 'Career Goal & Roadmap',
      title: 'Bridge the exact skill gap to your dream company',
      desc: 'Select Google, NVIDIA, Stripe, or Microsoft. See what you already have, what is missing, and follow an adaptive roadmap.',
      highlights: ['Role-specific gap radar', 'Adaptive weekly milestones', 'Live readiness score']
    },
    {
      num: '03',
      label: 'Verified Skill Badges',
      title: 'Prove your coding craft with verified credentials',
      desc: 'Take timed, focus-monitored assessments in Python, Java, C++, and DSA to earn AMPRIORA Verified badges.',
      highlights: ['Tab-focus proctoring shield', '75%+ mastery criteria', 'Instant profile & resume sync']
    },
    {
      num: '04',
      label: 'Opportunities & Teams',
      title: 'Apply smarter and recruit hackathon teammates',
      desc: 'Discover internships, jobs, and hackathons scored by profile match — and message complementary builders in one click.',
      highlights: ['Match % on every role', 'Skill-based teammate finder', 'Direct collaboration messenger']
    },
    {
      num: '05',
      label: 'Digital Portfolio & QR',
      title: 'Stand out on paper, on stage, and in interviews',
      desc: 'Generate a job-ready resume, a scannable Digital Portfolio & QR Code for seminars, and practice spoken English & STAR answers.',
      highlights: ['Live scannable QR pass', 'AI Job Description matcher', 'Speaking pace & clarity coach']
    }
  ];

  const signupDraft = {
    role: 'student',
    step: 1,
    mode: 'choose',
    name: '',
    email: '',
    password: '',
    university: '',
    headline: '',
    skillsCsv: '',
    targetCompanyId: '',
    projectTitle: '',
    resumeText: '',
    resumeFileName: '',
    mentorDomain: 'Tech',
    mentorBio: '',
    org: '',
    location: '',
    website: '',
    otpToken: '',
    otpVerifiedEmail: '',
    otpRequired: false
  };

  let _otpCountdownTimers = {};

  function playOtpVerificationAnimation(email = '') {
    if (typeof document === 'undefined' || !document.body) return;
    document.getElementById('amp-otp-fx-overlay')?.remove();
    const wrap = document.createElement('div');
    wrap.id = 'amp-otp-fx-overlay';
    wrap.className = 'amp-otp-fx-overlay';
    wrap.setAttribute('role', 'status');
    wrap.setAttribute('aria-live', 'polite');

    const sparkColors = ['#34d399', '#5eead4', '#38bdf8', '#a7f3d0', '#60a5fa', '#fbbf24'];
    const sparksHtml = Array.from({ length: 12 }, (_, idx) => {
      const angle = (Math.PI * 2 * idx) / 12;
      const dist = 68 + (idx % 3) * 26;
      const tx = Math.round(Math.cos(angle) * dist);
      const ty = Math.round(Math.sin(angle) * dist) - 10;
      const color = sparkColors[idx % sparkColors.length];
      return `<span class="amp-otp-fx-spark" style="background:${color}; --tx:${tx}px; --ty:${ty}px; --rot:${idx * 35}deg;"></span>`;
    }).join('');

    const cleanTarget = email ? `Confirmed for ${esc(email)}` : '6-digit security code confirmed';
    wrap.innerHTML = `
      <div class="amp-otp-fx-card">
        ${sparksHtml}
        <div class="amp-otp-fx-emblem">
          <div class="amp-otp-fx-pulse"></div>
          <div class="amp-otp-fx-ring"></div>
          <svg class="amp-otp-fx-check" viewBox="0 0 52 52" aria-hidden="true">
            <circle class="amp-otp-fx-circle" cx="26" cy="26" r="24" />
            <path class="amp-otp-fx-tick" d="M15 27l7 7 15-15" />
          </svg>
        </div>
        <div class="amp-otp-fx-title">OTP Verified ✓</div>
        <div class="amp-otp-fx-sub">${cleanTarget}</div>
      </div>
    `;
    document.body.appendChild(wrap);
    setTimeout(() => wrap.classList.add('is-exiting'), 1080);
    setTimeout(() => wrap.remove(), 1460);
  }

  function renderEmailOtpBlock(prefix, verifiedEmail = '', currentEmail = '', isVerified = false) {
    const cleanCur = String(currentEmail || '').trim().toLowerCase();
    const verifiedNow = Boolean(isVerified && cleanCur && cleanCur === String(verifiedEmail || '').trim().toLowerCase());
    return `
      <div id="${prefix}-otp-wrap" class="otp-box-shell ${verifiedNow ? 'is-verified' : ''}">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
          <span id="${prefix}-otp-hint" style="font-size:0.75rem; color:${verifiedNow ? '#6ee7b7' : 'rgba(226,232,240,0.78)'}; font-weight:${verifiedNow ? '600' : '400'};">
            ${verifiedNow ? '✓ Email verified via OTP' : 'Verify email with a 6-digit OTP'}
          </span>
          <button type="button" id="${prefix}-send-otp-btn" class="btn btn-outline btn-sm" style="padding:5px 11px; font-size:0.76rem; border-color:rgba(94,234,212,0.4); color:${verifiedNow ? '#6ee7b7' : '#5eead4'};" ${verifiedNow ? 'disabled' : ''}>
            ${verifiedNow ? '✓ Verified' : 'Send OTP'}
          </button>
        </div>
        <div id="${prefix}-otp-row" style="display:none; flex-direction:column; gap:7px;">
          <div style="display:flex; gap:8px; align-items:center;">
            <input class="input" id="${prefix}-otp-input" type="text" inputmode="numeric" maxlength="6" placeholder="Enter 6-digit OTP" autocomplete="one-time-code" style="flex:1; letter-spacing:3px; font-family:var(--font-mono, monospace); text-align:center;" />
            <button type="button" id="${prefix}-verify-otp-btn" class="btn btn-primary btn-sm" style="white-space:nowrap;">Verify OTP</button>
          </div>
          <div id="${prefix}-otp-dots" class="otp-digit-dots" aria-hidden="true">
            ${[0, 1, 2, 3, 4, 5].map(() => '<span class="otp-digit-dot"></span>').join('')}
          </div>
        </div>
        <div id="${prefix}-otp-stage" class="otp-verify-stage" style="display:none;">
          <span class="otp-radar-spinner" aria-hidden="true"></span>
          <span id="${prefix}-otp-stage-text">Verifying 6-digit security code…</span>
        </div>
        <div id="${prefix}-otp-status" style="display:none; font-size:0.76rem; line-height:1.4;"></div>
      </div>
    `;
  }

  function wireEmailOtpBlock({ prefix, emailInputId, nameInputId, roleValue, purpose, onVerified, onReset }) {
    const emailEl = document.getElementById(emailInputId);
    const wrapEl = document.getElementById(`${prefix}-otp-wrap`);
    const sendBtn = document.getElementById(`${prefix}-send-otp-btn`);
    const verifyRow = document.getElementById(`${prefix}-otp-row`);
    const otpInput = document.getElementById(`${prefix}-otp-input`);
    const otpDots = document.getElementById(`${prefix}-otp-dots`);
    const verifyBtn = document.getElementById(`${prefix}-verify-otp-btn`);
    const stageEl = document.getElementById(`${prefix}-otp-stage`);
    const stageTextEl = document.getElementById(`${prefix}-otp-stage-text`);
    const statusEl = document.getElementById(`${prefix}-otp-status`);
    const hintEl = document.getElementById(`${prefix}-otp-hint`);
    if (!emailEl || !sendBtn) return;

    const clearTimer = () => {
      if (_otpCountdownTimers[prefix]) {
        clearInterval(_otpCountdownTimers[prefix]);
        delete _otpCountdownTimers[prefix];
      }
    };

    const setWrapState = (stateName = '') => {
      if (!wrapEl) return;
      wrapEl.classList.remove('is-sending', 'is-verifying', 'is-verified', 'is-error');
      if (stateName) {
        void wrapEl.offsetWidth;
        wrapEl.classList.add(stateName);
      }
    };

    const syncDots = (val = '') => {
      if (!otpDots) return;
      const len = String(val || '').replace(/\D+/g, '').length;
      otpDots.querySelectorAll('.otp-digit-dot').forEach((dot, idx) => {
        dot.classList.toggle('is-filled', idx < len);
      });
    };

    const setStage = (visible, msg = 'Verifying 6-digit security code…') => {
      if (!stageEl) return;
      stageEl.style.display = visible ? 'flex' : 'none';
      if (stageTextEl && msg) stageTextEl.textContent = msg;
    };

    const setStatus = (msg, tone = 'info') => {
      if (!statusEl) return;
      if (!msg) {
        statusEl.style.display = 'none';
        statusEl.textContent = '';
        return;
      }
      statusEl.style.display = 'block';
      statusEl.style.color = tone === 'error' ? '#fda4af' : tone === 'success' ? '#6ee7b7' : '#93c5fd';
      statusEl.textContent = msg;
    };

    const startCooldown = (sec) => {
      clearTimer();
      let left = Math.max(1, Number(sec) || 45);
      sendBtn.disabled = true;
      sendBtn.textContent = `Resend (${left}s)`;
      _otpCountdownTimers[prefix] = setInterval(() => {
        left -= 1;
        if (left <= 0) {
          clearTimer();
          sendBtn.disabled = false;
          sendBtn.textContent = 'Resend OTP';
          return;
        }
        sendBtn.textContent = `Resend (${left}s)`;
      }, 1000);
    };

    emailEl.addEventListener('input', () => {
      clearTimer();
      if (onReset) onReset();
      setWrapState('');
      setStage(false);
      sendBtn.disabled = false;
      sendBtn.textContent = 'Send OTP';
      sendBtn.style.color = '#5eead4';
      if (hintEl) {
        hintEl.textContent = 'Verify email with a 6-digit OTP';
        hintEl.style.color = 'rgba(226,232,240,0.78)';
      }
      if (verifyRow) {
        verifyRow.style.display = 'none';
        verifyRow.classList.remove('otp-row-reveal');
      }
      if (otpInput) otpInput.value = '';
      syncDots('');
      setStatus('');
    });

    sendBtn.onclick = async () => {
      const email = (emailEl.value || '').trim();
      const name = nameInputId ? (document.getElementById(nameInputId)?.value || '').trim() : '';
      if (!email || !email.includes('@')) {
        setWrapState('is-error');
        setStatus('Enter a valid email address above first.', 'error');
        emailEl.focus();
        return;
      }
      if (onReset) onReset();
      setWrapState('is-sending');
      setStage(true, `Sending 6-digit OTP to ${email}…`);
      sendBtn.disabled = true;
      sendBtn.textContent = 'Sending…';
      setStatus('');
      const res = await S.sendEmailOtp({
        email,
        purpose,
        role: typeof roleValue === 'function' ? roleValue() : roleValue,
        name
      });
      setStage(false);
      if (res && res.ok) {
        setWrapState('');
        if (verifyRow) {
          verifyRow.style.display = 'flex';
          verifyRow.classList.remove('otp-row-reveal');
          void verifyRow.offsetWidth;
          verifyRow.classList.add('otp-row-reveal');
        }
        syncDots(otpInput?.value || '');
        setStatus(res.message || `6-digit OTP sent to ${email}.`, 'info');
        startCooldown(res.cooldown_seconds || 45);
        if (otpInput) otpInput.focus();
      } else {
        setWrapState('is-error');
        sendBtn.disabled = false;
        sendBtn.textContent = 'Send OTP';
        setStatus(res?.detail || 'Could not send OTP right now.', 'error');
      }
    };

    const runVerify = async () => {
      const email = (emailEl.value || '').trim();
      const otp = (otpInput?.value || '').trim();
      if (!verifyBtn) return;
      if (otp.replace(/\D+/g, '').length < 6) {
        setWrapState('is-error');
        setStatus('Please enter all 6 digits of your OTP code.', 'error');
        if (otpInput) otpInput.focus();
        return;
      }
      setWrapState('is-verifying');
      setStage(true, 'Verifying 6-digit security code…');
      setStatus('');
      verifyBtn.disabled = true;
      verifyBtn.textContent = 'Checking…';
      const res = await S.verifyEmailOtp({ email, otp, purpose });
      setStage(false);
      verifyBtn.disabled = false;
      verifyBtn.textContent = 'Verify OTP';
      if (res && res.ok && res.otp_token) {
        clearTimer();
        setWrapState('is-verified');
        if (verifyRow) verifyRow.style.display = 'none';
        sendBtn.disabled = true;
        sendBtn.textContent = '✓ Verified';
        sendBtn.style.color = '#6ee7b7';
        if (hintEl) {
          hintEl.textContent = '✓ Email verified via OTP';
          hintEl.style.color = '#6ee7b7';
        }
        setStatus('Email verified! You can continue now.', 'success');
        playOtpVerificationAnimation(res.email || email);
        if (onVerified) onVerified(res.otp_token, res.email || email.toLowerCase());
      } else {
        setWrapState('is-error');
        setStatus(res?.detail || 'Invalid or expired OTP code.', 'error');
      }
    };

    if (verifyBtn) verifyBtn.onclick = runVerify;
    if (otpInput) {
      otpInput.addEventListener('input', () => {
        const cleanDigits = otpInput.value.replace(/\D+/g, '').slice(0, 6);
        if (otpInput.value !== cleanDigits) otpInput.value = cleanDigits;
        syncDots(cleanDigits);
      });
      otpInput.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter') {
          ev.preventDefault();
          runVerify();
        }
      });
    }
  }

  const NAV_SECTIONS = [
    {
      label: 'Start Here',
      items: [
        { id: 'dashboard', label: 'Dashboard', icon: 'home' },
        { id: 'dream-track', label: 'Career Goal', icon: 'target', badgeKey: 'readiness' },
        { id: 'profile', label: 'My Profile', icon: 'user' },
        { id: 'skills-verification', label: 'Skills & Verification', icon: 'award', badgeKey: 'skillsCount' }
      ]
    },
    {
      label: 'Build & Prove',
      items: [
        { id: 'assessments', label: 'Skill Tests', icon: 'award', badgeKey: 'badges' },
        { id: 'proof-sprints', label: 'Mini Projects', icon: 'zap' },
        {
          id: 'interview',
          label: 'Interview & Speaking',
          icon: 'mic',
          matchViews: ['interview', 'interview-hr', 'interview-gd', 'interview-tech', 'interview-aptitude', 'personality']
        },
        { id: 'resume', label: 'Resume Builder', icon: 'file' }
      ]
    },
    {
      label: 'Connect & Share',
      items: [
        { id: 'opportunities', label: 'Jobs & Teams', icon: 'briefcase', badgeKey: 'opps' },
        { id: 'portfolio', label: 'Portfolio & QR', icon: 'qr' },
        { id: 'bridge', label: 'AMPRIORA Bridge', icon: 'video' },
        { id: 'community', label: 'Community & Chat', icon: 'chat', badgeKey: 'chats' }
      ]
    }
  ];

  const MENTOR_NAV_SECTIONS = [
    {
      label: 'Mentor Workspace',
      items: [
        { id: 'mentor-dashboard', label: 'Mentor Home', icon: 'home' },
        { id: 'mentor-profile', label: 'Mentor Profile', icon: 'user' },
        { id: 'mentor-mentees', label: 'My Students', icon: 'users', badgeKey: 'mentees' },
        { id: 'mentor-reviews', label: 'Submissions to Review', icon: 'clipboard', badgeKey: 'pendingReviews' },
        { id: 'mentor-sessions', label: '1-on-1 Sessions', icon: 'calendar' }
      ]
    },
    {
      label: 'Collaborate',
      items: [
        { id: 'bridge', label: 'AMPRIORA Bridge', icon: 'video' },
        { id: 'opportunities', label: 'Live Opportunities', icon: 'briefcase', badgeKey: 'opps' },
        { id: 'community', label: 'Student Messages', icon: 'chat', badgeKey: 'chats' }
      ]
    }
  ];

  const RECRUITER_NAV_SECTIONS = [
    {
      label: 'Recruiter Workspace',
      items: [
        { id: 'recruiter-dashboard', label: 'Recruiter Home', icon: 'home' },
        { id: 'recruiter-postings', label: 'My Job Postings', icon: 'briefcase', badgeKey: 'recruiterJobs' },
        { id: 'recruiter-applicants', label: 'Applicant Pipeline', icon: 'clipboard', badgeKey: 'applicants' },
        { id: 'recruiter-talent', label: 'Talent Discovery', icon: 'users' },
        { id: 'recruiter-profile', label: 'Company Profile', icon: 'user' }
      ]
    },
    {
      label: 'Connect',
      items: [
        { id: 'bridge', label: 'AMPRIORA Bridge', icon: 'video' },
        { id: 'opportunities', label: 'All Live Jobs', icon: 'target', badgeKey: 'opps' },
        { id: 'community', label: 'Candidate Messages', icon: 'chat', badgeKey: 'chats' }
      ]
    }
  ];

  const ADMIN_NAV_SECTIONS = [
    {
      label: 'Administration',
      items: [
        { id: 'admin-dashboard', label: 'Admin Overview', icon: 'shield' },
        { id: 'admin-users', label: 'Users & Mentors', icon: 'users', badgeKey: 'usersCount' },
        { id: 'admin-content', label: 'Jobs & Content', icon: 'briefcase', badgeKey: 'opps' },
        { id: 'admin-announcements', label: 'Announcements', icon: 'bell' },
        { id: 'bridge', label: 'AMPRIORA Bridge', icon: 'video' }
      ]
    }
  ];

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getTimeGreeting(date = new Date()) {
    const hr = date.getHours();
    if (hr >= 5 && hr < 12) return 'Good morning';
    if (hr >= 12 && hr < 17) return 'Good afternoon';
    return 'Good evening';
  }

  function initials(name) {
    return (name || 'A')
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join('');
  }

  function toast(msg) {
    const stack = document.getElementById('toast-stack');
    if (!stack) return;
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    stack.appendChild(el);
    setTimeout(() => el.remove(), 3200);
  }

  function closeModal() {
    const root = document.getElementById('modal-root');
    if (root) root.innerHTML = '';
  }

  function openModal(html) {
    const root = document.getElementById('modal-root');
    if (!root) return;
    root.innerHTML = `<div class="modal-backdrop" id="modal-backdrop">${html}</div>`;
    const bd = document.getElementById('modal-backdrop');
    bd.addEventListener('click', (e) => {
      if (e.target === bd) closeModal();
    });
  }

  function getLandingPreviewTracks() {
    const live = S.getAllTracks();
    if (live.length) return live;
    return [
      { id: 'sim-tech', company: 'Tech', role: 'Software & AI Roles', requiredSkills: [{ name: 'Python', target: 85, weight: 30 }, { name: 'Data Structures & Algorithms', target: 88, weight: 35 }, { name: 'System Design', target: 80, weight: 20 }, { name: 'Communication & STAR', target: 80, weight: 15 }], roadmap: [] },
      { id: 'sim-bank', company: 'Banking', role: 'Finance, KYC & Risk Roles', requiredSkills: [{ name: 'Banking & Financial Literacy', target: 85, weight: 35 }, { name: 'Financial Risk & Accounting', target: 80, weight: 30 }, { name: 'KYC & Compliance Operations', target: 80, weight: 20 }, { name: 'Communication & STAR', target: 80, weight: 15 }], roadmap: [] },
      { id: 'sim-sport', company: 'Sports', role: 'Coaching & Analytics Roles', requiredSkills: [{ name: 'Team Sports & Athletics', target: 85, weight: 40 }, { name: 'Sports Conditioning & Nutrition', target: 80, weight: 30 }, { name: 'Communication & STAR', target: 80, weight: 30 }], roadmap: [] },
      { id: 'sim-dance', company: 'Dance & Arts', role: 'Choreography & Stage Roles', requiredSkills: [{ name: 'Dance & Stage Choreography', target: 85, weight: 40 }, { name: 'Rhythm & Musical Phrasing', target: 80, weight: 30 }, { name: 'Communication & STAR', target: 80, weight: 30 }], roadmap: [] }
    ];
  }

  /* ---------------- LANDING PAGE (Clean & Stage-Ready) ---------------- */
  function renderLanding() {
    const previewTracks = getLandingPreviewTracks();
    const simCompany = previewTracks.find((c) => c.id === landingSimCompanyId) || previewTracks[0];
    const readiness = S.computeReadiness(simCompany);
    const activePillar = PILLARS[landingPillarIdx] || PILLARS[0];
    const shouldAnimate3D = !landingIntroDone;
    landingIntroDone = true;

    return `
      <div class="landing-wrap ${shouldAnimate3D ? 'landing-3d-enter' : ''}">
        <canvas id="hero-bg-canvas" class="hero-bg-video" aria-hidden="true"></canvas>
        <video id="hero-bg-video" class="hero-bg-video" autoplay muted loop playsinline aria-hidden="true" style="display:none;"></video>
        <div class="hero-bg-scrim"></div>
        <div class="hero-motion-controls">
          <label class="btn btn-outline btn-sm" style="cursor:pointer; margin:0;" title="Upload your own MP4/WebM background video">
            Load .MP4
            <input type="file" accept="video/mp4,video/webm" style="display:none;" onchange="AMPRIORA_UI.uploadHeroVideo(this.files[0])" />
          </label>
          <button class="btn btn-outline btn-sm hero-motion-toggle-btn" onclick="AMPRIORA_UI.toggleHeroMotion()">
            ${heroMotionPaused ? '▶ Play Video' : '⏸ Pause Video'}
          </button>
        </div>

        <header class="landing-nav">
          <a href="#" class="brand-mark" onclick="return false;">
            <span class="brand-cube">A↗</span>
            <span>AMPRIORA</span>
          </a>
          <nav class="landing-links">
            <a href="loading.html">3D Intro</a>
            <a href="#tour">Platform Tour</a>
            <a href="gallery.html">Group Gallery</a>
            <a href="policies.html">Policies</a>
            <a href="#" onclick="AMPRIORA_STATE.setPublicPage('login'); return false;">Log In</a>
            <a href="#" onclick="AMPRIORA_UI.goSignup(); return false;">Create Account</a>
          </nav>
          <div style="display:flex; gap:10px; align-items:center;">
            <button class="btn btn-ghost btn-sm" onclick="AMPRIORA_STATE.toggleTheme()" title="Switch Theme">
              ${S.get().theme === 'dark' ? `${ico('sun', 15)} Light` : `${ico('moon', 15)} Dark`}
            </button>
            <button class="btn btn-outline btn-sm" onclick="AMPRIORA_STATE.setPublicPage('login')">${ico('user', 15)} Log In</button>
            <button class="btn btn-primary btn-sm" onclick="AMPRIORA_UI.goSignup()">${ico('sparkles', 15)} Create Account</button>
          </div>
        </header>

        <div class="hero-stage">
          <section class="hero-section">
          <div>
            <div class="hero-kicker">
              <span class="pulse-dot"></span>
              <span>Student Career Trajectory Platform</span>
            </div>
            <h1 class="hero-title">
              From <span class="gradient-text">where you are</span> to where you belong.
            </h1>
            <p class="hero-sub">
              Don’t just browse job listings. AMPRIORA diagnoses your skill gaps, builds your dream-company roadmap, verifies your skills, and equips you to get hired.
            </p>
            <div class="hero-cta-row">
              <button class="btn btn-primary" onclick="AMPRIORA_UI.goSignup()">
                Create Account →
              </button>
              <button class="btn btn-lime" onclick="AMPRIORA_STATE.setPublicPage('login')">
                Log In to Portal →
              </button>
            </div>
            <div class="hero-metrics">
              <div class="hero-metric">
                <strong>${ico('target', 16)} Career Goal</strong>
                <span>Step-by-step company roadmaps</span>
              </div>
              <div class="hero-metric">
                <strong>${ico('award', 16)} Skill Tests</strong>
                <span>Verified skill badges</span>
              </div>
              <div class="hero-metric">
                <strong>${ico('qr', 16)} Portfolio &amp; QR</strong>
                <span>Instant recruiter scan link</span>
              </div>
            </div>
          </div>

          <div class="trajectory-preview tilt-3d">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
              <span class="mono" style="font-size:0.74rem; color:var(--accent); font-weight:700; letter-spacing:0.08em;">3D CAREER CONSTELLATION</span>
              <span class="pill pill-accent">Interactive 3D</span>
            </div>
            <div class="orbit-3d-wrap">
              <canvas id="hero-3d-canvas"></canvas>
              <span class="orbit-3d-hint">Move cursor to orbit 3D graph</span>
            </div>
            <div class="sim-tabs">
              ${previewTracks
                .slice(0, 6)
                .map(
                  (c) => `
                <button class="sim-tab ${c.id === simCompany.id ? 'active' : ''}"
                  onclick="AMPRIORA_UI.setLandingSim('${c.id}')">${esc(c.company.split('/')[0].trim())}</button>
              `
                )
                .join('')}
            </div>

            <div class="sim-vector-row">
              <div>
                <div style="font-size:0.72rem; color:var(--ink-faint); text-transform:uppercase;">Today</div>
                <div style="font-weight:700; font-size:1rem;">Student Profile</div>
              </div>
              <div style="font-family:var(--font-mono); font-size:1.15rem; color:var(--accent); font-weight:700;">──▶</div>
              <div>
                <div style="font-size:0.72rem; color:var(--ink-faint); text-transform:uppercase;">Target</div>
                <div style="font-weight:700; font-size:0.95rem;">${esc(simCompany.company.split('/')[0].trim())} · ${esc(simCompany.role.split('(')[0].split('&')[0].trim())}</div>
              </div>
            </div>

            <div style="display:flex; justify-content:space-between; align-items:baseline; margin-bottom:6px;">
              <span style="font-size:0.88rem; color:var(--ink-muted);">Role Readiness</span>
              <span class="mono" style="font-size:1.4rem; font-weight:700; color:var(--emerald);">${readiness.overallPct}%</span>
            </div>
            <div class="sim-gap-bar" style="margin-bottom:22px;">
              <div class="sim-gap-fill" style="width:${readiness.overallPct}%"></div>
            </div>

            <div style="display:flex; flex-direction:column; gap:12px;">
              ${readiness.gaps
                .slice(0, 2)
                .map(
                  (g) => `
                <div style="background:var(--bg-subtle); padding:12px 14px; border-radius:12px; border:1px solid var(--border);">
                  <div style="display:flex; justify-content:space-between; font-size:0.84rem;">
                    <span style="font-weight:600;">${esc(g.name)}</span>
                    <span class="mono" style="color:${g.delta > 0 ? 'var(--amber)' : 'var(--emerald)'}; font-weight:600;">${g.current}% / ${g.target}%</span>
                  </div>
                  <div class="sim-gap-bar"><div class="sim-gap-fill" style="width:${Math.min(100, Math.round((g.current / g.target) * 100))}%"></div></div>
                </div>
              `
                )
                .join('')}
            </div>

            <div style="margin-top:20px; display:flex; justify-content:flex-end;">
              <button class="btn btn-lime btn-sm" onclick="AMPRIORA_STATE.setPublicPage('login')">
                Sign In to Explore Roadmap →
              </button>
            </div>
          </div>
        </section>
        </div>

        <section class="landing-section" id="tour">
          <div style="text-align:center; margin-bottom:28px;">
            <span class="pill pill-accent">How AMPRIORA Connects Everything</span>
            <h2 style="font-size:2.1rem; margin-top:12px;">One unified journey, five clear pillars</h2>
          </div>

          <div style="display:flex; justify-content:center;">
            <div class="tab-strip">
              ${PILLARS.map(
                (pl, idx) => `
                <button class="tab-btn ${idx === landingPillarIdx ? 'active' : ''}"
                  onclick="AMPRIORA_UI.setLandingPillar(${idx})">
                  <span class="mono" style="opacity:0.75; margin-right:5px;">${pl.num}</span> ${esc(pl.label)}
                </button>
              `
              ).join('')}
            </div>
          </div>

          <div class="card tilt-3d" style="max-width:920px; margin:0 auto 54px; display:grid; grid-template-columns:1.25fr 0.75fr; gap:32px; align-items:center;">
            <div>
              <span class="mono pill pill-lime" style="margin-bottom:12px;">PILLAR ${activePillar.num}</span>
              <h3 style="font-size:1.55rem; margin-bottom:10px;">${esc(activePillar.title)}</h3>
              <p style="color:var(--ink-muted); font-size:0.98rem;">${esc(activePillar.desc)}</p>
            </div>
            <div style="display:flex; flex-direction:column; gap:10px;">
              ${activePillar.highlights
                .map(
                  (h) => `
                <div style="padding:12px 15px; border-radius:12px; background:var(--bg-subtle); border:1px solid var(--border); font-weight:600; font-size:0.88rem;">
                  <span style="color:var(--emerald); margin-right:8px;">✓</span>${esc(h)}
                </div>
              `
                )
                .join('')}
            </div>
          </div>

          <div style="text-align:center; margin-bottom:24px;">
            <span class="pill pill-lime">Connected Workflow</span>
            <h2 style="font-size:1.85rem; margin-top:10px;">How your career compounds on AMPRIORA</h2>
          </div>

          <div class="flow-grid" style="margin-bottom:58px;">
            ${[
              ['01', 'Initialize Profile', 'Upload an existing resume or answer a 60-second guided setup.'],
              ['02', 'Diagnose Dream Gap', 'Benchmark skills against target engineering roles and unlock an adaptive plan.'],
              ['03', 'Prove With Badges', 'Pass focus-proctored coding & system tests to verify real proficiency.'],
              ['04', 'Apply & Network', 'Match with company-posted roles, form hackathon squads, and share your 3D QR pass.']
            ]
              .map(
                ([num, title, desc]) => `
              <div class="flow-step tilt-3d">
                <div class="mono" style="font-size:0.76rem; color:var(--accent); font-weight:700; margin-bottom:8px;">STEP ${num}</div>
                <h3 style="font-size:1.08rem; margin-bottom:6px;">${title}</h3>
                <p style="font-size:0.86rem; color:var(--ink-muted);">${desc}</p>
              </div>
            `
              )
              .join('')}
          </div>

          <div style="text-align:center; margin-bottom:22px;">
            <span class="pill pill-accent">Frequently Asked</span>
            <h2 style="font-size:1.8rem; margin-top:10px;">Questions &amp; Answers</h2>
          </div>

          <div class="faq-list">
            ${(D.faqs || [])
              .map(
                (f, idx) => `
              <div class="faq-item">
                <button class="faq-btn" onclick="AMPRIORA_UI.toggleFaq(${idx})">
                  <span>${esc(f.q)}</span>
                  <span class="mono" style="color:var(--accent);">${openFaqIdx === idx ? '−' : '+'}</span>
                </button>
                ${openFaqIdx === idx ? `<div class="faq-body">${esc(f.a)}</div>` : ''}
              </div>
            `
              )
              .join('')}
          </div>
        </section>

        <footer class="card" style="margin-top:20px; display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:14px; font-size:0.84rem;">
          <div style="display:flex; flex-direction:column; gap:4px;">
            <strong style="font-size:0.9rem;">AMPRIORA Trust, Safety &amp; Compliance</strong>
            <span class="muted">Digital Personal Data Protection (DPDP Act, 2023) aligned · Transparent &amp; Fair Pricing · Roadmap Accountability &amp; No Job Guarantee · Grievance Officer: <a href="mailto:grievance@ampriora.io" style="color:var(--primary); text-decoration:none; font-weight:600;">grievance@ampriora.io</a></span>
          </div>
          <nav style="display:flex; flex-wrap:wrap; gap:14px; align-items:center;" aria-label="AMPRIORA policies">
            <a href="gallery.html" style="color:var(--primary); text-decoration:none; font-weight:600;">Group Gallery</a>
            <a href="policies.html#privacy" style="color:var(--primary); text-decoration:none; font-weight:600;">Privacy Policy</a>
            <a href="policies.html#terms" style="color:var(--primary); text-decoration:none; font-weight:600;">Terms</a>
            <a href="policies.html#student-conduct" style="color:var(--primary); text-decoration:none; font-weight:600;">Student Policy</a>
            <a href="policies.html#mentor-policy" style="color:var(--primary); text-decoration:none; font-weight:600;">Mentor Policy</a>
            <a href="policies.html#ai-policy" style="color:var(--primary); text-decoration:none; font-weight:600;">AI Policy</a>
            <a href="policies.html#no-guarantee" style="color:var(--primary); text-decoration:none; font-weight:600;">Placement Responsibility</a>
            <a href="policies.html#refunds" style="color:var(--primary); text-decoration:none; font-weight:600;">Refunds</a>
            <a href="policies.html#grievance-security" style="color:var(--primary); text-decoration:none; font-weight:600;">Grievance &amp; Security</a>
          </nav>
        </footer>
      </div>
    `;
  }

  /* ---------------- DEDICATED AURORA AUTH PAGES ---------------- */
  function renderAuroraTopbar(badgeText) {
    return `
      <header class="aurora-topbar">
        <div style="display:flex; align-items:center; gap:12px;">
          <a href="#" class="brand-mark" onclick="AMPRIORA_STATE.setPublicPage('landing'); return false;">
            <span class="brand-cube">A↗</span>
            <span>AMPRIORA</span>
          </a>
          <button type="button" class="aurora-ghost-btn" onclick="AMPRIORA_STATE.setPublicPage('landing')">← Home</button>
          <a href="policies.html?from=login" class="aurora-ghost-btn" style="text-decoration:none;">Policies</a>
        </div>

        <span class="aurora-role-pill">${badgeText}</span>

        <div class="aurora-top-actions">
          <button type="button" class="aurora-ghost-btn" onclick="AMPRIORA_STATE.toggleTheme()">
            ${S.get().theme === 'dark' ? '☀ Light' : '☾ Dark'}
          </button>
        </div>
      </header>
    `;
  }

  function renderAuroraFooter() {
    return `
      <footer class="aurora-footer-strip">
        <span class="aurora-usp-chip">78% → 95% Readiness Trajectory</span>
        <span class="aurora-usp-chip">Tech · Banking · Sports · Dance &amp; Arts</span>
        <span class="aurora-usp-chip">48h Mini Projects</span>
        <span class="aurora-usp-chip">Digital Portfolio &amp; QR Code</span>
        <span class="aurora-usp-chip" style="display:inline-flex; gap:10px; align-items:center;">
          <a href="policies.html#privacy" style="color:#5eead4; text-decoration:none; font-weight:600;">Privacy Policy</a>
          <a href="policies.html#terms" style="color:#5eead4; text-decoration:none; font-weight:600;">Terms</a>
          <a href="policies.html#mentor-policy" style="color:#5eead4; text-decoration:none; font-weight:600;">Mentor Guidelines</a>
          <a href="policies.html#grievance-security" style="color:#5eead4; text-decoration:none; font-weight:600;">Grievance Redressal</a>
        </span>
      </footer>
    `;
  }

  function renderDashboardLoaderMarkup(title = 'Loading your dashboard...', subtitle = 'Syncing your verified skills, career goal, and workspace...') {
    return `
      <div class="amp-dashboard-loader" role="status" aria-live="polite">
        <div class="amp-loader-card">
          <div class="amp-loader-emblem">
            <span class="amp-loader-ring" aria-hidden="true"></span>
            <span class="brand-cube" style="width:44px; height:44px; font-size:0.95rem;">A↗</span>
          </div>
          <h2 class="amp-loader-title">${esc(title)}</h2>
          <p class="amp-loader-sub">${esc(subtitle)}</p>
          <div class="amp-loader-track" aria-hidden="true">
            <div class="amp-loader-fill"></div>
          </div>
        </div>
      </div>
    `;
  }

  function renderAuroraWelcomeReveal(badgeText, defaultTitle, defaultSub, badgeId = '') {
    return `
      <div id="aurora-welcome-reveal" class="aurora-welcome-reveal" role="status" aria-live="polite">
        <div class="amp-loader-emblem" style="margin-bottom:4px;">
          <span class="amp-loader-ring" aria-hidden="true"></span>
          <span class="brand-cube" style="width:44px; height:44px; font-size:0.95rem;">A↗</span>
        </div>
        <span class="aurora-role-pill"${badgeId ? ` id="${esc(badgeId)}"` : ''}>${badgeText}</span>
        <h2 id="aurora-welcome-title">${defaultTitle}</h2>
        <p id="aurora-welcome-sub">${defaultSub}</p>
        <div class="amp-loader-track" aria-hidden="true">
          <div class="amp-loader-fill"></div>
        </div>
      </div>
    `;
  }

  function renderAdminLoginPage() {
    return `
      <div class="aurora-auth-page">
        <canvas id="auth-aurora-canvas" class="aurora-bg-canvas"></canvas>
        ${renderAuroraTopbar('Founder &amp; Admin Portal · Key Protected')}

        <main class="aurora-stage">
          <div class="aurora-hero-caption">
            <h2>AMPRIORA <span class="gradient-text">Founder Admin Control.</span></h2>
            <p>Private console to verify mentor applications, manage accounts, and publish platform notices.</p>
          </div>

          <div class="aurora-card-wrap">
            <div id="aurora-auth-card" class="aurora-card ${animateAuthRise ? 'is-rising' : ''}">
              <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; margin-bottom:14px;">
                <div>
                  <h1 style="font-size:1.6rem; margin-bottom:4px;">Admin Sign In</h1>
                  <p style="color:rgba(226,232,240,0.74); font-size:0.84rem;">Requires your admin account credentials plus the server Admin Access Key.</p>
                </div>
                <span class="pill pill-coral" style="white-space:nowrap;">Private</span>
              </div>

              <form id="page-admin-login-form" style="display:flex; flex-direction:column; gap:14px;" novalidate>
                <div>
                  <label class="field-label">Admin Email</label>
                  <input class="input" id="admin-login-email" type="email" value="admin@ampriora.io" placeholder="admin@ampriora.io" autocomplete="username" required />
                </div>
                <div>
                  <label class="field-label">Admin Password</label>
                  <input class="input" id="admin-login-password" type="password" placeholder="Enter admin password" autocomplete="current-password" required />
                </div>
                <div>
                  <label class="field-label">Founder Admin Access Key</label>
                  <input class="input" id="admin-access-key" type="password" placeholder="ADMIN_ACCESS_KEY from Render" autocomplete="off" required />
                </div>

                <div id="aurora-admin-error" class="aurora-error-banner hidden" role="alert">
                  <span id="aurora-admin-error-text">Invalid admin credentials.</span>
                </div>

                <button type="submit" id="admin-login-submit-btn" class="btn btn-primary" style="width:100%;">Unlock Admin Dashboard →</button>
              </form>
            </div>

            ${renderAuroraWelcomeReveal(
              'Admin Verified',
              'Loading your dashboard...',
              'Opening AMPRIORA Admin Overview, mentor approvals & user controls…',
              'aurora-welcome-badge'
            )}
          </div>
        </main>

        ${renderAuroraFooter()}
      </div>
    `;
  }

  function wireAdminLoginListeners() {
    animateAuthRise = false;
    const form = document.getElementById('page-admin-login-form');
    if (!form) return;
    const errBox = document.getElementById('aurora-admin-error');
    const errText = document.getElementById('aurora-admin-error-text');
    const card = document.getElementById('aurora-auth-card');
    const showErr = (msg) => {
      if (errText) errText.textContent = msg;
      if (errBox) errBox.classList.remove('hidden');
      if (card) {
        card.classList.remove('is-rising', 'is-error');
        void card.offsetWidth;
        card.classList.add('is-error');
      }
      window.AMPRIORA_3D?.triggerAuroraState('error', card);
    };

    form.onsubmit = async (e) => {
      e.preventDefault();
      if (errBox) errBox.classList.add('hidden');
      const email = (document.getElementById('admin-login-email')?.value || '').trim();
      const password = (document.getElementById('admin-login-password')?.value || '').trim();
      const accessKey = (document.getElementById('admin-access-key')?.value || '').trim();
      if (!email || !password || !accessKey) {
        showErr('Please enter your admin email, password, and Founder Admin Access Key.');
        return;
      }
      const btn = document.getElementById('admin-login-submit-btn');
      const prev = btn ? btn.textContent : '';
      if (btn) {
        btn.disabled = true;
        btn.textContent = 'Verifying Admin Access…';
      }
      const res = typeof S.authenticateAdminWithBackend === 'function'
        ? await S.authenticateAdminWithBackend(email, password, accessKey)
        : { ok: null };

      if (res && res.ok === true) {
        triggerAuroraSuccess(
          'Admin',
          'Access verified — opening AMPRIORA Admin Overview…',
          () => {
            if (typeof window !== 'undefined' && window.location && /^https?:/i.test(window.location.protocol)) {
              window.location.href = 'dashboard.html';
            } else {
              S.signInDemo('admin');
            }
          },
          180,
          'Loading your dashboard...'
        );
        return;
      }
      if (btn) {
        btn.disabled = false;
        btn.textContent = prev;
      }
      if (res && res.ok === false) {
        showErr(res.detail || 'Admin verification failed.');
        return;
      }
      showErr('Server unreachable. Start backend server or open https://ampriora.onrender.com/admin-login.html');
    };
  }

  function renderLoginPage() {
    const safeRole = loginRole === 'mentor' || loginRole === 'recruiter' ? loginRole : 'student';
    const roleMeta = {
      student: {
        label: 'Student',
        badge: 'Student Career OS · Tech, Banking, Sports & Dance',
        emailLabel: 'Student Email',
        emailPlaceholder: 'you@university.edu',
        headline: 'Welcome back to your <span class="gradient-text">Career Trajectory.</span>',
        subline: 'Pick up right where you left off — your roadmap, skill badges, and interview prep are synced.'
      },
      mentor: {
        label: 'Mentor',
        badge: 'Mentor Home · Reviews, Mini Projects & 1-on-1 Sessions',
        emailLabel: 'Mentor Email',
        emailPlaceholder: 'mentor@organization.com',
        headline: 'Guide students in your <span class="gradient-text">Mentor Home.</span>',
        subline: 'Review student resumes, verify 48h mini projects, and run 1-on-1 coaching sessions.'
      },
      recruiter: {
        label: 'Recruiter',
        badge: 'Recruiter Hiring Hub · Post Jobs & Discover Verified Talent',
        emailLabel: 'Work / Recruiter Email',
        emailPlaceholder: 'talent@company.com',
        headline: 'Hire verified builders in your <span class="gradient-text">Recruiter Hub.</span>',
        subline: 'Publish jobs & internships, inspect applicants’ verified skill badges, and scout QR portfolios.'
      }
    }[safeRole];

    return `
      <div class="aurora-auth-page">
        <canvas id="auth-aurora-canvas" class="aurora-bg-canvas"></canvas>
        ${renderAuroraTopbar(roleMeta.badge)}

        <main class="aurora-stage">
          <div class="aurora-hero-caption">
            <h2>${roleMeta.headline}</h2>
            <p>${roleMeta.subline}</p>
          </div>

          <div class="aurora-card-wrap">
            <div id="aurora-auth-card" class="aurora-card ${animateAuthRise ? 'is-rising' : ''}">
              <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; margin-bottom:14px;">
                <div>
                  <h1 style="font-size:1.68rem; margin-bottom:4px;">Log in to AMPRIORA</h1>
                  <p style="color:rgba(226,232,240,0.74); font-size:0.86rem;">Select your dashboard role and enter your verified credentials.</p>
                </div>
                <span class="pill pill-emerald" style="white-space:nowrap;">${roleMeta.label}</span>
              </div>

              <div class="tab-strip" style="width:100%; display:grid; grid-template-columns:repeat(3,1fr); margin-bottom:16px;">
                ${['student', 'mentor', 'recruiter']
                  .map(
                    (r) => `
                  <button type="button" class="tab-btn ${safeRole === r ? 'active' : ''}"
                    onclick="AMPRIORA_UI.setLoginRole('${r}')">
                    ${r === 'student' ? 'Student' : r === 'mentor' ? 'Mentor' : 'Recruiter'}
                  </button>
                `
                  )
                  .join('')}
              </div>

              <form id="page-login-form" style="display:flex; flex-direction:column; gap:14px;" autocomplete="off" novalidate>
                <div>
                  <label class="field-label">${roleMeta.emailLabel}</label>
                  <input class="input" id="login-email" name="ampriora_login_email" type="email" value="${esc(loginEmailDraft)}" placeholder="${roleMeta.emailPlaceholder}" autocomplete="off" required
                    oninput="AMPRIORA_UI.setLoginEmailDraft(this.value)" />
                </div>
                <div>
                  <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
                    <label class="field-label" style="margin-bottom:0;">Password</label>
                    <div style="display:flex; gap:6px; align-items:center;">
                      <button type="button" class="aurora-hint-btn" onclick="AMPRIORA_UI.openForgotPasswordModal()">Forgot password?</button>
                      <button type="button" class="aurora-hint-btn" onclick="AMPRIORA_UI.toggleLoginPass()">
                        ${showLoginPassword ? 'Hide' : 'Show'}
                      </button>
                    </div>
                  </div>
                  <input class="input" id="login-password" name="ampriora_login_password" type="${showLoginPassword ? 'text' : 'password'}" value="" placeholder="Enter your password" autocomplete="new-password" required />
                </div>

                <div id="aurora-login-error" class="aurora-error-banner hidden" role="alert">
                  <span id="aurora-login-error-text">Invalid email or password. Please check your credentials and try again.</span>
                </div>

                <button type="submit" id="login-submit-btn" class="btn btn-primary" style="width:100%;">Sign In as ${roleMeta.label} →</button>
              </form>

              <div style="display:flex; align-items:center; gap:10px; margin:14px 0 12px; color:rgba(148,163,184,0.72); font-size:0.74rem;">
                <span style="flex:1; height:1px; background:rgba(148,163,184,0.22);"></span>
                <span class="mono">OR</span>
                <span style="flex:1; height:1px; background:rgba(148,163,184,0.22);"></span>
              </div>

              <div id="aurora-google-wrap" style="display:flex; flex-direction:column; align-items:center; gap:8px;">
                <div id="aurora-google-slot" style="display:none; width:100%; justify-content:center;"></div>
                <button type="button" id="aurora-google-fallback-btn" class="btn btn-outline" style="width:100%; display:flex; align-items:center; justify-content:center; gap:9px; background:rgba(255,255,255,0.06); border-color:rgba(148,163,184,0.32); color:#f8fafc;">
                  <svg width="17" height="17" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.6 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.6-.4-3.9z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.3-2.3 4.2-4.1 5.6l6.2 5.2C41 35.5 44 30.2 44 24c0-1.3-.1-2.6-.4-3.9z"/></svg>
                  <span>Continue with Google as ${roleMeta.label}</span>
                </button>
                <button type="button" id="aurora-guest-login-btn" class="btn btn-outline" style="width:100%; display:flex; align-items:center; justify-content:center; gap:8px; background:rgba(16,185,129,0.12); border-color:rgba(52,211,153,0.42); color:#a7f3d0;">
                  <span>👤 Continue as Guest (Student Preview &amp; Bridge) →</span>
                </button>
                <div style="font-size:0.74rem; color:rgba(203,213,225,0.68); text-align:center;">
                  Instant access without signup — explore Student tools or join AMPRIORA Bridge calls right away.
                </div>
              </div>

              <div style="margin-top:18px; padding-top:14px; border-top:1px solid rgba(148,163,184,0.2); text-align:center; font-size:0.84rem; color:rgba(226,232,240,0.75);">
                New ${roleMeta.label.toLowerCase()} here?
                <button type="button" class="btn btn-ghost btn-sm" style="color:#5eead4; font-weight:700;" onclick="AMPRIORA_UI.goSignup('${safeRole}')">Create a new ${roleMeta.label.toLowerCase()} account →</button>
              </div>
            </div>

            ${renderAuroraWelcomeReveal(
              'Aurora Verified Session',
              'Loading your dashboard...',
              `Syncing your ${roleMeta.label} Dashboard, skill graph, and proof credentials…`,
              'aurora-welcome-badge'
            )}
          </div>
        </main>

        ${renderAuroraFooter()}
      </div>
    `;
  }

  function renderSignupPage() {
    const safeSignupRole = signupDraft.role === 'mentor' || signupDraft.role === 'recruiter' ? signupDraft.role : 'student';
    const tracks = S.getAllTracks();
    const companiesOpts = tracks.length
      ? tracks
          .map((c) => `<option value="${c.id}" ${signupDraft.targetCompanyId === c.id ? 'selected' : ''}>${esc(c.company)} — ${esc(c.role)}</option>`)
          .join('')
      : `<option value="">Open Target (Set Personal Goal or Wait for Live Openings)</option>`;

    const pwLen = signupDraft.password.length;
    const pwStrength = pwLen === 0 ? '' : pwLen < 6 ? 'Weak' : pwLen < 10 ? 'Good' : 'Strong';

    const roleSwitcher = `
      <div class="tab-strip" style="width:100%; display:grid; grid-template-columns:repeat(3,1fr); margin-bottom:16px;">
        ${['student', 'mentor', 'recruiter']
          .map(
            (r) => `
          <button type="button" class="tab-btn ${safeSignupRole === r ? 'active' : ''}"
            onclick="AMPRIORA_UI.setSignupRole('${r}')">
            ${r === 'student' ? 'Student' : r === 'mentor' ? 'Mentor' : 'Recruiter'}
          </button>
        `
          )
          .join('')}
      </div>
    `;

    let stepBody = '';
    if (safeSignupRole === 'recruiter') {
      stepBody = `
        <span class="pill pill-accent" style="margin-bottom:10px;">Recruiter Registration</span>
        <h1 style="font-size:1.68rem; margin-bottom:6px;">Create your Recruiter account</h1>
        <p style="color:rgba(226,232,240,0.75); font-size:0.88rem; margin-bottom:16px;">Publish verified jobs &amp; internships, inspect applicants’ verified badges, and scout AMPRIORA talent.</p>

        <form id="recruiter-signup-form" style="display:flex; flex-direction:column; gap:13px;" autocomplete="off">
          <div class="grid-2" style="gap:12px;">
            <div>
              <label class="field-label">Your Full Name</label>
              <input class="input" id="rsu-name" value="${esc(signupDraft.name)}" placeholder="e.g. Priya Sharma" required
                oninput="AMPRIORA_UI.updateDraftField('name', this.value)" />
            </div>
            <div>
              <label class="field-label">Company / Organization</label>
              <input class="input" id="rsu-org" value="${esc(signupDraft.org)}" placeholder="e.g. FinPulse Labs" required
                oninput="AMPRIORA_UI.updateDraftField('org', this.value)" />
            </div>
          </div>
          <div class="grid-2" style="gap:12px;">
            <div>
              <label class="field-label">Role / Designation</label>
              <input class="input" id="rsu-title" value="${esc(signupDraft.headline)}" placeholder="e.g. Talent Acquisition Lead" required
                oninput="AMPRIORA_UI.updateDraftField('headline', this.value)" />
            </div>
            <div>
              <label class="field-label">Primary Hiring Sector</label>
              <select class="select" id="rsu-domain" onchange="AMPRIORA_UI.updateDraftField('mentorDomain', this.value)">
                ${['Tech', 'Banking', 'Sports', 'Dance & Arts', 'Multi-Domain']
                  .map((d) => `<option value="${d}" ${signupDraft.mentorDomain === d ? 'selected' : ''}>${d}</option>`)
                  .join('')}
              </select>
            </div>
          </div>
          <div>
            <label class="field-label">Official / Work Email</label>
            <input class="input" id="rsu-email" name="amp_rsu_email_new" type="email" value="${esc(signupDraft.email)}" placeholder="talent@company.com" autocomplete="off" readonly onfocus="this.removeAttribute('readonly');" onpointerdown="this.removeAttribute('readonly');" required
              oninput="AMPRIORA_UI.updateDraftField('email', this.value)" />
          </div>
          ${renderEmailOtpBlock('rsu', signupDraft.otpVerifiedEmail, signupDraft.email, Boolean(signupDraft.otpToken))}
          <div>
            <label class="field-label">Roles &amp; Skills Hiring For (comma-separated)</label>
            <input class="input" id="rsu-skills" value="${esc(signupDraft.skillsCsv)}" placeholder="e.g. Python, React, Data Analytics, Product Interns" required
              oninput="AMPRIORA_UI.updateDraftField('skillsCsv', this.value)" />
          </div>
          <div class="grid-2" style="gap:12px;">
            <div>
              <label class="field-label">Company Website / LinkedIn Proof URL</label>
              <input class="input" id="rsu-proof" placeholder="https://linkedin.com/company/your-org" required />
            </div>
            <div>
              <label class="field-label">HQ / Hiring Location</label>
              <input class="input" id="rsu-location" value="${esc(signupDraft.location)}" placeholder="e.g. Bengaluru / Remote"
                oninput="AMPRIORA_UI.updateDraftField('location', this.value)" />
            </div>
          </div>
          <div>
            <div style="display:flex; justify-content:space-between;">
              <label class="field-label">Password</label>
              <span class="mono" style="font-size:0.72rem; color:#6ee7b7;">${pwStrength}</span>
            </div>
            <input class="input" id="rsu-pass" name="amp_rsu_pass_new" type="password" value="${esc(signupDraft.password)}" placeholder="Minimum 6 characters" minlength="6" autocomplete="new-password" readonly onfocus="this.removeAttribute('readonly');" onpointerdown="this.removeAttribute('readonly');" required
              oninput="AMPRIORA_UI.updateDraftField('password', this.value)" />
          </div>
          <label style="display:flex; align-items:flex-start; gap:9px; font-size:0.78rem; line-height:1.45; color:rgba(226,232,240,0.82); cursor:pointer;">
            <input type="checkbox" id="rsu-consent" required style="margin-top:3px; accent-color:#5eead4;" />
            <span>I accept AMPRIORA's <a href="policies.html#terms" target="_blank" rel="noopener" style="color:#5eead4; text-decoration:underline;">Terms</a> &amp; <a href="policies.html#privacy" target="_blank" rel="noopener" style="color:#5eead4; text-decoration:underline;">Privacy Policy</a> and confirm all posted jobs are genuine with zero candidate fees.</span>
          </label>
          <button type="submit" class="btn btn-primary" style="width:100%; margin-top:4px;">Create Recruiter Account &amp; Open Hub →</button>
        </form>
      `;
    } else if (safeSignupRole === 'mentor') {
      stepBody = `
        <span class="pill pill-lime" style="margin-bottom:10px;">Mentor Registration</span>
        <h1 style="font-size:1.68rem; margin-bottom:6px;">Create your Mentor account</h1>
        <p style="color:rgba(226,232,240,0.75); font-size:0.88rem; margin-bottom:16px;">Review 48h mini projects, publish live jobs/internships, and host 1-on-1 coaching sessions.</p>

        <form id="mentor-signup-form" style="display:flex; flex-direction:column; gap:13px;" autocomplete="off">
          <div class="grid-2" style="gap:12px;">
            <div>
              <label class="field-label">Full Name</label>
              <input class="input" id="msu-name" value="${esc(signupDraft.name)}" placeholder="e.g. Dr. Kavya Iyer" required
                oninput="AMPRIORA_UI.updateDraftField('name', this.value)" />
            </div>
            <div>
              <label class="field-label">Primary Domain</label>
              <select class="select" id="msu-domain" onchange="AMPRIORA_UI.updateDraftField('mentorDomain', this.value)">
                ${['Tech', 'Banking', 'Sports', 'Dance & Arts', 'Multi-Domain']
                  .map((d) => `<option value="${d}" ${signupDraft.mentorDomain === d ? 'selected' : ''}>${d}</option>`)
                  .join('')}
              </select>
            </div>
          </div>
          <div>
            <label class="field-label">Current Role &amp; Organization</label>
            <input class="input" id="msu-title" value="${esc(signupDraft.headline)}" placeholder="e.g. Senior Systems Architect · Ex-Google" required
              oninput="AMPRIORA_UI.updateDraftField('headline', this.value)" />
          </div>
          <div>
            <label class="field-label">Mentor Email</label>
            <input class="input" id="msu-email" name="amp_msu_email_new" type="email" value="${esc(signupDraft.email)}" placeholder="mentor@organization.com" autocomplete="off" readonly onfocus="this.removeAttribute('readonly');" onpointerdown="this.removeAttribute('readonly');" required
              oninput="AMPRIORA_UI.updateDraftField('email', this.value)" />
          </div>
          ${renderEmailOtpBlock('msu', signupDraft.otpVerifiedEmail, signupDraft.email, Boolean(signupDraft.otpToken))}
          <div>
            <label class="field-label">Mentoring Expertise (comma-separated)</label>
            <input class="input" id="msu-skills" value="${esc(signupDraft.skillsCsv)}" placeholder="e.g. System Design, Credit Risk, Stage Choreography" required
              oninput="AMPRIORA_UI.updateDraftField('skillsCsv', this.value)" />
          </div>
          <div>
            <label class="field-label">Short Bio / Mentoring Focus (Optional)</label>
            <input class="input" id="msu-bio" value="${esc(signupDraft.mentorBio)}" placeholder="e.g. Guiding candidates across interviews and 48h sprints"
              oninput="AMPRIORA_UI.updateDraftField('mentorBio', this.value)" />
          </div>
          <div class="grid-2" style="gap:12px;">
            <div>
              <label class="field-label">LinkedIn / GitHub / Official URL</label>
              <input class="input" id="msu-proof" placeholder="https://linkedin.com/in/your-profile" />
            </div>
            <div>
              <label class="field-label">Years of Experience</label>
              <input class="input" id="msu-years" placeholder="e.g. 5+ years" />
            </div>
          </div>
          <div>
            <div style="display:flex; justify-content:space-between;">
              <label class="field-label">Password</label>
              <span class="mono" style="font-size:0.72rem; color:#6ee7b7;">${pwStrength}</span>
            </div>
            <input class="input" id="msu-pass" name="amp_msu_pass_new" type="password" value="${esc(signupDraft.password)}" placeholder="Minimum 6 characters" minlength="6" autocomplete="new-password" readonly onfocus="this.removeAttribute('readonly');" onpointerdown="this.removeAttribute('readonly');" required
              oninput="AMPRIORA_UI.updateDraftField('password', this.value)" />
          </div>
          <label style="display:flex; align-items:flex-start; gap:9px; font-size:0.78rem; line-height:1.45; color:rgba(226,232,240,0.82); cursor:pointer;">
            <input type="checkbox" id="msu-consent" required style="margin-top:3px; accent-color:#5eead4;" />
            <span>I accept AMPRIORA's <a href="policies.html#terms" target="_blank" rel="noopener" style="color:#5eead4; text-decoration:underline;">Terms</a>, <a href="policies.html#privacy" target="_blank" rel="noopener" style="color:#5eead4; text-decoration:underline;">Privacy Policy</a> &amp; <a href="policies.html#mentor-policy" target="_blank" rel="noopener" style="color:#5eead4; text-decoration:underline;">Mentor Conduct Rules</a> (no misrepresentation or off-platform fees).</span>
          </label>
          <button type="submit" class="btn btn-primary" style="width:100%; margin-top:4px;">Create Mentor Account &amp; Open Hub →</button>
        </form>
      `;
    } else if (signupDraft.step === 1) {
      stepBody = `
        <span class="pill pill-lime" style="margin-bottom:10px;">Step 1 of 2</span>
        <h1 style="font-size:1.72rem; margin-bottom:6px;">Create your AMPRIORA account</h1>
        <p style="color:rgba(226,232,240,0.75); font-size:0.88rem; margin-bottom:18px;">Build your profile and dream-company roadmap.</p>

        <form id="signup-step1-form" style="display:flex; flex-direction:column; gap:14px;" autocomplete="off">
          <div class="grid-2" style="gap:14px;">
            <div>
              <label class="field-label">Full Name</label>
              <input class="input" id="su-name" name="amp_su_name_new" value="${esc(signupDraft.name)}" placeholder="e.g. Ananya Verma" autocomplete="off" required
                oninput="AMPRIORA_UI.updateDraftField('name', this.value)" />
            </div>
            <div>
              <label class="field-label">College · Grad Year</label>
              <input class="input" id="su-uni" name="amp_su_uni_new" value="${esc(signupDraft.university)}" placeholder="e.g. Delhi University · Class of 2027" autocomplete="off" required
                oninput="AMPRIORA_UI.updateDraftField('university', this.value)" />
            </div>
          </div>
          <div>
            <label class="field-label">Student Email</label>
            <input class="input" id="su-email" name="amp_su_email_new" type="email" value="${esc(signupDraft.email)}" placeholder="ananya@iitb.ac.in" autocomplete="off" readonly onfocus="this.removeAttribute('readonly');" onpointerdown="this.removeAttribute('readonly');" required
              oninput="AMPRIORA_UI.updateDraftField('email', this.value)" />
          </div>
          ${renderEmailOtpBlock('su', signupDraft.otpVerifiedEmail, signupDraft.email, Boolean(signupDraft.otpToken))}
          <div>
            <div style="display:flex; justify-content:space-between;">
              <label class="field-label">Password</label>
              <span class="mono" style="font-size:0.72rem; color:#6ee7b7;">${pwStrength}</span>
            </div>
            <input class="input" id="su-pass" name="amp_su_pass_new" type="password" value="${esc(signupDraft.password)}" placeholder="Minimum 6 characters" minlength="6" autocomplete="new-password" readonly onfocus="this.removeAttribute('readonly');" onpointerdown="this.removeAttribute('readonly');" required
              oninput="AMPRIORA_UI.updateDraftField('password', this.value)" />
          </div>
          <label style="display:flex; align-items:flex-start; gap:9px; font-size:0.78rem; line-height:1.45; color:rgba(226,232,240,0.82); cursor:pointer;">
            <input type="checkbox" id="su-consent" required style="margin-top:3px; accent-color:#5eead4;" />
            <span>I accept AMPRIORA's <a href="policies.html#terms" target="_blank" rel="noopener" style="color:#5eead4; text-decoration:underline;">Terms</a>, <a href="policies.html#privacy" target="_blank" rel="noopener" style="color:#5eead4; text-decoration:underline;">Privacy Policy</a> &amp; <a href="policies.html#student-conduct" target="_blank" rel="noopener" style="color:#5eead4; text-decoration:underline;">Student Code of Conduct</a>.</span>
          </label>
          <button type="submit" class="btn btn-primary" style="width:100%; margin-top:4px;">Continue →</button>
        </form>
      `;
    } else if (signupDraft.mode === 'choose') {
      stepBody = `
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
          <span class="pill pill-accent">Step 2 of 2</span>
          <button type="button" class="aurora-hint-btn" onclick="AMPRIORA_UI.setSignupStep(1)">← Back</button>
        </div>
        <h1 style="font-size:1.65rem; margin-bottom:8px;">Do you already have a resume?</h1>
        <p style="color:rgba(226,232,240,0.75); font-size:0.88rem; margin-bottom:18px;">Choose the fastest way to populate your profile.</p>
        <div class="grid-2" style="gap:14px;">
          <button type="button" class="card card-interactive" onclick="AMPRIORA_UI.setSignupMode('resume')" style="text-align:left; cursor:pointer; padding:18px;">
            <span class="pill pill-lime" style="margin-bottom:10px;">AI Extract</span>
            <h3 style="font-size:1.02rem; margin-bottom:4px;">Yes, upload resume</h3>
            <p style="font-size:0.82rem; color:rgba(226,232,240,0.72);">Auto-fills skills &amp; projects.</p>
          </button>
          <button type="button" class="card card-interactive" onclick="AMPRIORA_UI.setSignupMode('manual')" style="text-align:left; cursor:pointer; padding:18px;">
            <span class="pill pill-accent" style="margin-bottom:10px;">Guided Form</span>
            <h3 style="font-size:1.02rem; margin-bottom:4px;">Fill manually</h3>
            <p style="font-size:0.82rem; color:rgba(226,232,240,0.72);">Takes 60 seconds.</p>
          </button>
        </div>
      `;
    } else if (signupDraft.mode === 'resume') {
      stepBody = `
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
          <button type="button" class="aurora-hint-btn" onclick="AMPRIORA_UI.setSignupMode('choose')">← Back</button>
          <button type="button" class="aurora-hint-btn" id="page-load-sample-resume">Load Sample</button>
        </div>
        <h2 style="font-size:1.5rem; margin-bottom:14px;">Upload or Paste Resume</h2>
        <form id="page-resume-form" style="display:flex; flex-direction:column; gap:14px;">
          <div>
            <label class="field-label">Resume File (.pdf / .docx / .txt / .md)</label>
            <input class="input" type="file" id="page-resume-file" accept=".txt,.md,.pdf,.docx" />
            <div id="page-resume-status" style="display:none; margin-top:6px; font-size:0.8rem;"></div>
          </div>
          <div>
            <label class="field-label">Resume Text</label>
            <textarea class="textarea" rows="4" id="page-resume-text" placeholder="Paste resume text here...">${esc(signupDraft.resumeText)}</textarea>
          </div>
          <div>
            <label class="field-label">Dream Company Target</label>
            <select class="select" id="page-resume-company">${companiesOpts}</select>
          </div>
          <button type="submit" class="btn btn-primary" style="width:100%;">Extract &amp; Launch Dashboard →</button>
        </form>
      `;
    } else {
      stepBody = `
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
          <span class="pill pill-accent">Guided Form</span>
          <button type="button" class="aurora-hint-btn" onclick="AMPRIORA_UI.setSignupMode('choose')">← Back</button>
        </div>
        <h2 style="font-size:1.5rem; margin-bottom:14px;">Your Career Snapshot</h2>
        <form id="page-manual-form" style="display:flex; flex-direction:column; gap:13px;">
          <div>
            <label class="field-label">Headline</label>
            <input class="input" id="pm-headline" value="${esc(signupDraft.headline)}" placeholder="e.g. B.Com Finance & Banking Aspirant" required />
          </div>
          <div>
            <label class="field-label">Skills (comma-separated)</label>
            <input class="input" id="pm-skills" value="${esc(signupDraft.skillsCsv)}" placeholder="e.g. Python, Excel, Communication" required />
          </div>
          <div>
            <label class="field-label">Dream Company</label>
            <select class="select" id="pm-company">${companiesOpts}</select>
          </div>
          <div>
            <label class="field-label">Key Project (Optional)</label>
            <input class="input" id="pm-project" value="${esc(signupDraft.projectTitle)}" placeholder="e.g. CampusRide Tracker" />
          </div>
          <button type="submit" class="btn btn-primary" style="width:100%;">Launch My Dashboard →</button>
        </form>
      `;
    }

    return `
      <div class="aurora-auth-page">
        <canvas id="auth-aurora-canvas" class="aurora-bg-canvas"></canvas>
        ${renderAuroraTopbar('Onboarding · Build Your Verified Career Graph')}

        <main class="aurora-stage">
          <div class="aurora-hero-caption">
            <h2>Build skills that <span class="gradient-text">actually qualify you.</span></h2>
            <p>Start with your resume or guided setup. AMPRIORA maps your exact path to top roles.</p>
          </div>

          <div class="aurora-card-wrap" style="width:min(510px, 100%);">
            <div id="aurora-auth-card" class="aurora-card ${animateAuthRise ? 'is-rising' : ''}">
              <div class="step-indicator">
                <div class="step-pill active"></div>
                <div class="step-pill ${safeSignupRole === 'mentor' || safeSignupRole === 'recruiter' || signupDraft.step === 2 ? 'active' : ''}"></div>
              </div>
              ${roleSwitcher}
              <div id="aurora-signup-error" class="aurora-error-banner hidden" style="margin-bottom:12px;">
                <span>⚠</span>
                <span id="aurora-signup-error-text">Could not create account.</span>
              </div>
              ${stepBody}
              <div style="margin-top:18px; padding-top:14px; border-top:1px solid rgba(148,163,184,0.2); text-align:center; font-size:0.84rem; color:rgba(226,232,240,0.75);">
                Already have an account?
                <button type="button" class="btn btn-ghost btn-sm" style="color:#5eead4; font-weight:700;" onclick="AMPRIORA_STATE.setPublicPage('login')">Log in →</button>
              </div>
            </div>

            ${renderAuroraWelcomeReveal(
              'Profile &amp; Skill Graph Ready',
              'Loading your dashboard...',
              'Generating your personalized Career Goal &amp; Dashboard…'
            )}
          </div>
        </main>

        ${renderAuroraFooter()}
      </div>
    `;
  }

  function getCalibrationQuestionsForProfile(profile) {
    const skills = Array.isArray(profile?.skills) ? profile.skills : [];
    const blob = `${profile?.headline || ''} ${skills.map((s) => s.name).join(' ')}`.toLowerCase();
    let defaultDomain = 'Tech';
    if (/(bank|finance|kyc|credit|audit|tally|excel|commerce)/.test(blob)) defaultDomain = 'Banking';
    else if (/(sport|coach|cricket|football|athletic|fitness)/.test(blob)) defaultDomain = 'Sports';
    else if (/(dance|choreo|kathak|stage|performing|arts)/.test(blob)) defaultDomain = 'Dance & Arts';

    const checkBank = [
      {
        match: /python/,
        skill: 'Python',
        question: 'In Python, which simple command shows text or results on the screen?',
        options: ['show()', 'print()', 'display()', 'echo()'],
        correctIdx: 1
      },
      {
        match: /sql|database|mysql|analytics/,
        skill: 'SQL & Data Analytics',
        question: 'Which SQL word is used to read or view data stored in a table?',
        options: ['DELETE', 'DROP', 'SELECT', 'REMOVE'],
        correctIdx: 2
      },
      {
        match: /react|javascript|typescript|node|web|html|css/,
        skill: 'Web Development',
        question: 'Which language gives a webpage its colors, fonts, and layout style?',
        options: ['SQL', 'CSS', 'Python', 'MySQL'],
        correctIdx: 1
      },
      {
        match: /java|c\+\+|dsa|algorithm|data structure/,
        skill: 'Programming Basics',
        question: 'Why do developers write short comments inside their code?',
        options: ['To delete variables', 'To make code easy for humans to understand', 'To slow down the app', 'To change Wi-Fi speed'],
        correctIdx: 1
      },
      {
        match: /bank|kyc|finance|credit|audit|excel/,
        skill: 'Banking & Finance Basics',
        question: 'Why do banks verify an ID like PAN or Aadhaar when opening a new account?',
        options: ['To check customer identity safely (KYC)', 'To pick passbook colors', 'To close branches early', 'To print logos'],
        correctIdx: 0
      },
      {
        match: /sport|coach|athletic|fitness/,
        skill: 'Sports & Fitness Basics',
        question: 'Why is warming up important before sports practice or a match?',
        options: ['It replaces drinking water', 'It warms up muscles and helps prevent injury', 'It skips team practice', 'It shortens the game'],
        correctIdx: 1
      },
      {
        match: /dance|choreo|stage|kathak|arts/,
        skill: 'Stage & Performance Basics',
        question: 'What helps a dance or stage performance look clean and confident?',
        options: ['Skipping practice', 'Practicing rhythm, posture, and expressions', 'Looking away from the stage', 'Rushing the music'],
        correctIdx: 1
      }
    ];

    const matchedChecks = checkBank.filter((q) => q.match.test(blob)).slice(0, 2);
    const fallbackChecks = [
      {
        skill: skills[0]?.name || 'Clear Communication',
        question: 'When sharing a project you built, what is easiest for a listener to follow?',
        options: ['Reading random file names fast', 'Explaining the problem you solved and the result', 'Using confusing jargon only', 'Skipping what the project does'],
        correctIdx: 1
      },
      {
        skill: 'Confidence & Learning',
        question: 'If you do not know one answer during a friendly interview, what is best to do?',
        options: ['Stay silent and freeze', 'Be honest and share how you would learn or try solving it', 'Guess angrily', 'Close the laptop'],
        correctIdx: 1
      }
    ];
    while (matchedChecks.length < 2) {
      matchedChecks.push(fallbackChecks[matchedChecks.length]);
    }
    return {
      defaultDomain,
      topSkills: skills.slice(0, 4),
      miniChecks: matchedChecks
    };
  }

  let calUploadVisible = false;
  let calStepIdx = 0;
  let calStepDir = 'next';
  let calStepTimer = null;
  let calDraft = null;

  function _initCalDraft(st, calMeta) {
    const p = st.profile || {};
    const prevCal = p.calibration || {};
    const activeTrack = S.getDreamCompany();
    const defaultRole = prevCal.target_role || (!activeTrack.isPlaceholder ? activeTrack.role : p.headline) || '';
    const defaultCompany = prevCal.target_company || (!activeTrack.isPlaceholder ? activeTrack.company : 'Personal Target Goal') || 'Personal Target Goal';
    const defaultDomain = prevCal.target_domain || calMeta.defaultDomain || 'Tech';
    const defaultSkillRatings = {};
    (calMeta.topSkills || []).forEach((sk) => {
      defaultSkillRatings[sk.name] = sk.level >= 82 ? 'interview_ready' : sk.level >= 65 ? 'intermediate' : 'beginner';
    });
    calDraft = {
      goal_type: prevCal.goal_type || 'placement',
      target_domain: defaultDomain,
      target_role: defaultRole,
      target_company: defaultCompany,
      timeline: prevCal.timeline || '1_to_3m',
      weekly_hours: Number(p.weeklyStudyHours || 10),
      primary_blocker: prevCal.primary_blocker || 'projects_proof',
      skill_ratings: { ...defaultSkillRatings, ...(prevCal.skill_ratings || {}) },
      mini_checks: [{ chosen: '' }, { chosen: '' }]
    };
    return calDraft;
  }

  function _getCalSteps(calMeta) {
    const steps = ['goal', 'domain', 'target'];
    if (calMeta.topSkills && calMeta.topSkills.length) steps.push('skills');
    steps.push('pace', 'blocker', 'check-0', 'check-1');
    return steps;
  }

  function _renderCalStepInner() {
    const st = S.get();
    const p = st.profile || {};
    const calMeta = getCalibrationQuestionsForProfile(p);
    if (!calDraft) _initCalDraft(st, calMeta);
    const steps = _getCalSteps(calMeta);
    if (calStepIdx < 0) calStepIdx = 0;
    if (calStepIdx >= steps.length) calStepIdx = steps.length - 1;
    const stepKey = steps[calStepIdx];
    const totalSteps = steps.length;
    const pct = Math.round(((calStepIdx + 1) / totalSteps) * 100);
    const enterCls = calStepDir === 'prev' ? 'is-entering-prev' : 'is-entering-next';

    const roleSuggestions = {
      Tech: ['Software Developer', 'Web Developer', 'Data Analyst', 'Python Programmer'],
      Banking: ['Banking Associate', 'Financial Analyst', 'Credit Analyst', 'Operations Trainee'],
      Sports: ['Athletic Coach', 'Fitness Trainer', 'Sports Analyst', 'Performance Coordinator'],
      'Dance & Arts': ['Choreographer', 'Stage Performer', 'Dance Instructor', 'Creative Director']
    }[calDraft.target_domain] || ['Software Developer', 'Data Analyst', 'Product Trainee', 'Project Builder'];

    let bodyHtml = '';

    if (stepKey === 'goal') {
      const goals = [
        { val: 'placement', icon: '💼', title: 'Full-Time Job', desc: 'Get job-ready and crack campus or off-campus interviews' },
        { val: 'internship', icon: '🎓', title: 'Internship', desc: 'Gain real industry experience while studying' },
        { val: 'switch', icon: '🔄', title: 'Explore / Switch Field', desc: 'Step smoothly into a new career track' },
        { val: 'skill_growth', icon: '🚀', title: 'Build Skills & Portfolio', desc: 'Strengthen fundamentals and show verified work' }
      ];
      bodyHtml = `
        <span class="pill pill-accent" style="margin-bottom:6px;">Question ${calStepIdx + 1} of ${totalSteps}</span>
        <h2 class="amp-cal-q-title">What is your main goal right now?</h2>
        <p class="amp-cal-q-sub">Pick the option that best matches what you want to achieve first.</p>
        <div class="amp-cal-options-grid">
          ${goals
            .map(
              (g, idx) => `
            <button type="button" class="amp-cal-opt-card ${calDraft.goal_type === g.val ? 'is-selected' : ''}" style="--opt-i:${idx};"
              onclick="AMPRIORA_UI.pickCalSingle('goal_type', '${g.val}', this)">
              <span class="amp-cal-opt-icon">${g.icon}</span>
              <div>
                <div style="font-weight:700; font-size:0.96rem; color:#ffffff;">${g.title}</div>
                <div style="font-size:0.78rem; color:rgba(226,232,240,0.72); margin-top:2px;">${g.desc}</div>
              </div>
              <span class="amp-cal-opt-check">✓</span>
            </button>
          `
            )
            .join('')}
        </div>
      `;
    } else if (stepKey === 'domain') {
      const domains = [
        { val: 'Tech', icon: '💻', title: 'Tech & Software', desc: 'Coding, web apps, data analytics & AI' },
        { val: 'Banking', icon: '🏦', title: 'Banking & Finance', desc: 'Finance, KYC, analytics & operations' },
        { val: 'Sports', icon: '🏅', title: 'Sports & Athletics', desc: 'Coaching, fitness & sports science' },
        { val: 'Dance & Arts', icon: '🎭', title: 'Dance & Performing Arts', desc: 'Choreography, stage direction & reels' }
      ];
      bodyHtml = `
        <span class="pill pill-accent" style="margin-bottom:6px;">Question ${calStepIdx + 1} of ${totalSteps}</span>
        <h2 class="amp-cal-q-title">Which career field interests you most?</h2>
        <p class="amp-cal-q-sub">Your roadmap, skill tests, and easy questions will adapt automatically.</p>
        <div class="amp-cal-options-grid">
          ${domains
            .map(
              (d, idx) => `
            <button type="button" class="amp-cal-opt-card ${calDraft.target_domain === d.val ? 'is-selected' : ''}" style="--opt-i:${idx};"
              onclick="AMPRIORA_UI.pickCalSingle('target_domain', '${d.val}', this)">
              <span class="amp-cal-opt-icon">${d.icon}</span>
              <div>
                <div style="font-weight:700; font-size:0.96rem; color:#ffffff;">${d.title}</div>
                <div style="font-size:0.78rem; color:rgba(226,232,240,0.72); margin-top:2px;">${d.desc}</div>
              </div>
              <span class="amp-cal-opt-check">✓</span>
            </button>
          `
            )
            .join('')}
        </div>
      `;
    } else if (stepKey === 'target') {
      bodyHtml = `
        <span class="pill pill-accent" style="margin-bottom:6px;">Question ${calStepIdx + 1} of ${totalSteps}</span>
        <h2 class="amp-cal-q-title">What role or dream target sounds good to you?</h2>
        <p class="amp-cal-q-sub">Tap a quick suggestion below or type your own target role.</p>
        <div class="amp-cal-chip-row">
          ${roleSuggestions
            .map(
              (r) => `
            <button type="button" class="amp-cal-chip ${calDraft.target_role === r ? 'is-selected' : ''}"
              onclick="AMPRIORA_UI.setCalRoleSuggestion('${esc(r)}')">
              ${esc(r)}
            </button>
          `
            )
            .join('')}
        </div>
        <div class="grid-2" style="gap:12px;">
          <div>
            <label class="field-label">Target Role</label>
            <input class="input" id="cal-role" value="${esc(calDraft.target_role)}" placeholder="e.g. Web Developer"
              oninput="AMPRIORA_UI.updateCalField('target_role', this.value)" />
          </div>
          <div>
            <label class="field-label">Target Company or Goal</label>
            <input class="input" id="cal-company" value="${esc(calDraft.target_company)}" placeholder="e.g. Google, HDFC, or Open Target"
              oninput="AMPRIORA_UI.updateCalField('target_company', this.value)" />
          </div>
        </div>
      `;
    } else if (stepKey === 'skills') {
      bodyHtml = `
        <span class="pill pill-accent" style="margin-bottom:6px;">Question ${calStepIdx + 1} of ${totalSteps}</span>
        <h2 class="amp-cal-q-title">How comfortable are you with these skills?</h2>
        <p class="amp-cal-q-sub">No pressure — just pick where you feel you stand today.</p>
        <div class="amp-cal-options-stack">
          ${calMeta.topSkills
            .map((sk) => {
              const cur = calDraft.skill_ratings[sk.name] || 'beginner';
              return `
                <div style="padding:12px 14px; border-radius:14px; background:rgba(15,23,42,0.68); border:1px solid rgba(148,163,184,0.22); display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
                  <strong style="font-size:0.94rem; color:#ffffff;">${esc(sk.name)}</strong>
                  <div style="display:flex; gap:6px; flex-wrap:wrap;">
                    ${[
                      ['beginner', 'Just Learning'],
                      ['intermediate', 'Built Projects'],
                      ['interview_ready', 'Confident']
                    ]
                      .map(
                        ([val, lbl]) => `
                      <button type="button" class="amp-cal-chip ${cur === val ? 'is-selected' : ''}" style="padding:6px 12px; font-size:0.78rem;"
                        onclick="AMPRIORA_UI.setCalSkillLevel('${esc(sk.name)}', '${val}')">${lbl}</button>
                    `
                      )
                      .join('')}
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>
      `;
    } else if (stepKey === 'pace') {
      const hoursOpts = [
        { val: 5, icon: '🌱', title: '5 hrs / week', desc: 'Light & steady pace' },
        { val: 10, icon: '⚡', title: '10 hrs / week', desc: 'Balanced daily practice' },
        { val: 15, icon: '🔥', title: '15 hrs / week', desc: 'Focused growth sprint' },
        { val: 20, icon: '🚀', title: '20+ hrs / week', desc: 'Fast-track preparation' }
      ];
      bodyHtml = `
        <span class="pill pill-accent" style="margin-bottom:6px;">Question ${calStepIdx + 1} of ${totalSteps}</span>
        <h2 class="amp-cal-q-title">How much time can you give each week?</h2>
        <p class="amp-cal-q-sub">Choose a comfortable weekly pace and target timeline.</p>
        <div class="amp-cal-options-grid" style="margin-bottom:14px;">
          ${hoursOpts
            .map(
              (h, idx) => `
            <button type="button" class="amp-cal-opt-card ${Number(calDraft.weekly_hours) === h.val ? 'is-selected' : ''}" style="--opt-i:${idx};"
              onclick="AMPRIORA_UI.setCalPaceHours(${h.val}, this)">
              <span class="amp-cal-opt-icon">${h.icon}</span>
              <div>
                <div style="font-weight:700; font-size:0.95rem; color:#ffffff;">${h.title}</div>
                <div style="font-size:0.78rem; color:rgba(226,232,240,0.72);">${h.desc}</div>
              </div>
              <span class="amp-cal-opt-check">✓</span>
            </button>
          `
            )
            .join('')}
        </div>
        <div style="font-size:0.8rem; color:#94a3b8; margin-bottom:8px; font-weight:600;">Target Timeline:</div>
        <div class="amp-cal-chip-row" style="margin-bottom:0;">
          ${[
            ['under_1m', 'Under 1 Month'],
            ['1_to_3m', '1–3 Months'],
            ['3_to_6m', '3–6+ Months']
          ]
            .map(
              ([val, lbl]) => `
            <button type="button" class="amp-cal-chip ${calDraft.timeline === val ? 'is-selected' : ''}"
              onclick="AMPRIORA_UI.setCalTimeline('${val}')">${lbl}</button>
          `
            )
            .join('')}
        </div>
      `;
    } else if (stepKey === 'blocker') {
      const blockers = [
        { val: 'projects_proof', icon: '🧱', title: 'Building Real Projects', desc: 'I want hands-on projects to show recruiters' },
        { val: 'theory_dsa', icon: '📚', title: 'Core Basics & Practice', desc: 'I want clearer fundamentals and confidence' },
        { val: 'resume_ats', icon: '📄', title: 'Making a Strong Resume', desc: 'I want my resume to look clean and stand out' },
        { val: 'spoken_hr', icon: '🗣️', title: 'Speaking & Interviews', desc: 'I want to feel relaxed and clear while speaking' }
      ];
      bodyHtml = `
        <span class="pill pill-accent" style="margin-bottom:6px;">Question ${calStepIdx + 1} of ${totalSteps}</span>
        <h2 class="amp-cal-q-title">What would you like help with most?</h2>
        <p class="amp-cal-q-sub">Tap one option to personalize your dashboard priority.</p>
        <div class="amp-cal-options-grid">
          ${blockers
            .map(
              (b, idx) => `
            <button type="button" class="amp-cal-opt-card ${calDraft.primary_blocker === b.val ? 'is-selected' : ''}" style="--opt-i:${idx};"
              onclick="AMPRIORA_UI.pickCalSingle('primary_blocker', '${b.val}', this)">
              <span class="amp-cal-opt-icon">${b.icon}</span>
              <div>
                <div style="font-weight:700; font-size:0.95rem; color:#ffffff;">${b.title}</div>
                <div style="font-size:0.78rem; color:rgba(226,232,240,0.72); margin-top:2px;">${b.desc}</div>
              </div>
              <span class="amp-cal-opt-check">✓</span>
            </button>
          `
            )
            .join('')}
        </div>
      `;
    } else if (stepKey === 'check-0' || stepKey === 'check-1') {
      const qIdx = stepKey === 'check-0' ? 0 : 1;
      const q = calMeta.miniChecks[qIdx] || calMeta.miniChecks[0];
      const chosenVal = calDraft.mini_checks[qIdx]?.chosen;
      const letters = ['A', 'B', 'C', 'D'];
      bodyHtml = `
        <span class="pill pill-lime" style="margin-bottom:6px;">Easy Warm-Up · Question ${calStepIdx + 1} of ${totalSteps}</span>
        <h2 class="amp-cal-q-title">${esc(q.question)}</h2>
        <p class="amp-cal-q-sub">${qIdx === 1 ? 'Final question! Tap your answer to unlock your Student Dashboard.' : 'Quick and simple — tap the answer that sounds right to you.'}</p>
        <div class="amp-cal-options-stack">
          ${q.options
            .map(
              (opt, oIdx) => `
            <button type="button" class="amp-cal-opt-card ${String(chosenVal) === String(oIdx) ? 'is-selected' : ''}" style="--opt-i:${oIdx};"
              onclick="AMPRIORA_UI.pickCalMiniCheck(${qIdx}, ${oIdx}, '${esc(q.skill)}', ${q.correctIdx}, this)">
              <span class="amp-cal-opt-icon" style="font-size:0.95rem; font-weight:800;">${letters[oIdx] || oIdx + 1}</span>
              <span style="font-weight:600; font-size:0.94rem; color:#ffffff;">${esc(opt)}</span>
              <span class="amp-cal-opt-check">✓</span>
            </button>
          `
            )
            .join('')}
        </div>
      `;
    }

    const needsContinueBtn = ['target', 'skills', 'pace'].includes(stepKey);
    return `
      <div class="amp-cal-progress-head">
        <div style="font-size:0.8rem; font-weight:700; color:#5eead4;">
          Step ${calStepIdx + 1} of ${totalSteps}
        </div>
        <div style="font-size:0.78rem; font-weight:700; color:#cbd5e1;">${pct}% Complete</div>
      </div>
      <div class="amp-cal-progress-track">
        <div class="amp-cal-progress-fill" style="width:${pct}%;"></div>
      </div>
      <div class="amp-cal-dots" aria-hidden="true">
        ${steps
          .map((_, i) => `<span class="amp-cal-dot ${i < calStepIdx ? 'is-done' : i === calStepIdx ? 'is-active' : ''}"></span>`)
          .join('')}
      </div>

      <div id="cal-step-stage" class="amp-cal-step-stage ${enterCls}">
        ${bodyHtml}
      </div>

      <div id="cal-error" class="aurora-error-banner hidden" role="alert" style="margin-top:14px;">
        <span id="cal-error-text">Please answer this question before continuing.</span>
      </div>

      <div class="amp-cal-nav-row">
        <button type="button" class="btn btn-ghost btn-sm" onclick="AMPRIORA_UI.prevCalStep()" ${calStepIdx === 0 ? 'disabled style="opacity:0.4; pointer-events:none;"' : 'style="color:#e2e8f0;"'}>
          ← Previous Question
        </button>
        ${
          needsContinueBtn
            ? `<button type="button" class="btn btn-primary" onclick="AMPRIORA_UI.nextCalStep()">Continue →</button>`
            : `<span style="font-size:0.78rem; color:rgba(203,213,225,0.72);">Tap any answer card to continue ✨</span>`
        }
      </div>
    `;
  }

  function renderCalibrationPage() {
    const st = S.get();
    if (!st.isAuthenticated) {
      return `
        <div class="aurora-auth-page amp-cal-page">
          <canvas id="auth-aurora-canvas" class="aurora-bg-canvas"></canvas>
          <div class="amp-cal-grid-bg" aria-hidden="true"></div>
          ${renderAuroraTopbar('Career Calibration · Login Required')}
          <main class="aurora-stage">
            <div class="aurora-card-wrap">
              <div class="aurora-card" style="text-align:center;">
                <h1 style="font-size:1.5rem; margin-bottom:8px;">Sign in to continue onboarding</h1>
                <p style="color:rgba(226,232,240,0.78); font-size:0.88rem; margin-bottom:18px;">Please log in to your Student account to answer the quick onboarding questions.</p>
                <a href="login.html" class="btn btn-primary" style="width:100%;">Go to Log In →</a>
              </div>
            </div>
          </main>
          ${renderAuroraFooter()}
        </div>
      `;
    }

    if (st.authRole !== 'student') {
      const target = st.authRole === 'mentor' ? 'mentor-dashboard' : st.authRole === 'recruiter' ? 'recruiter-dashboard' : 'admin-dashboard';
      return `
        <div class="aurora-auth-page amp-cal-page">
          <canvas id="auth-aurora-canvas" class="aurora-bg-canvas"></canvas>
          <div class="amp-cal-grid-bg" aria-hidden="true"></div>
          ${renderAuroraTopbar('Account Ready')}
          <main class="aurora-stage">
            <div class="aurora-card-wrap">
              <div class="aurora-card" style="text-align:center;">
                <h1 style="font-size:1.5rem; margin-bottom:8px;">Onboarding questions are for Student accounts</h1>
                <p style="color:rgba(226,232,240,0.78); font-size:0.88rem; margin-bottom:18px;">Your ${esc(st.authRole)} hub is ready.</p>
                <button type="button" class="btn btn-primary" style="width:100%;" onclick="AMPRIORA_STATE.setView('${target}'); if(/^https?:/i.test(location.protocol)) location.href='dashboard.html';">Open ${esc(st.authRole)} Hub →</button>
              </div>
            </div>
          </main>
          ${renderAuroraFooter()}
        </div>
      `;
    }

    const p = st.profile || {};
    const calMeta = getCalibrationQuestionsForProfile(p);
    if (!calDraft) _initCalDraft(st, calMeta);
    const hasResumeData = (p.skills?.length || 0) > 0 || (p.projects?.length || 0) > 0 || (p.experience?.length || 0) > 0;
    const showUploadCard = calUploadVisible;

    return `
      <div class="aurora-auth-page amp-cal-page">
        <canvas id="auth-aurora-canvas" class="aurora-bg-canvas"></canvas>
        <div class="amp-cal-orbs" aria-hidden="true">
          <span class="amp-cal-orb o1"></span>
          <span class="amp-cal-orb o2"></span>
          <span class="amp-cal-orb o3"></span>
        </div>
        <div class="amp-cal-grid-bg" aria-hidden="true"></div>
        ${renderAuroraTopbar('Welcome to AMPRIORA · Quick Onboarding Questions')}

        <main class="aurora-stage" style="align-items:center;">
          <div class="amp-cal-studio-wrap">
            <div id="aurora-auth-card" class="amp-cal-card ${animateAuthRise ? 'is-rising' : ''}">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; margin-bottom:14px;">
                <div>
                  <span class="pill pill-emerald">✨ Personalize Your Journey</span>
                </div>
                <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
                  <button type="button" class="aurora-hint-btn" onclick="AMPRIORA_UI.toggleCalUpload()">
                    ${showUploadCard ? 'Hide Resume' : hasResumeData ? '📄 Update Resume' : '📄 Upload Resume (Optional)'}
                  </button>
                  <button type="button" class="aurora-hint-btn" onclick="AMPRIORA_STATE.signOut(); if(/^https?:/i.test(location.protocol)) location.href='login.html';">Sign Out</button>
                </div>
              </div>

              ${
                showUploadCard
                  ? `<div style="padding:12px; border-radius:14px; border:1px solid rgba(56,189,248,0.32); background:rgba(15,23,42,0.72); margin-bottom:16px; display:flex; flex-direction:column; gap:8px;">
                      <label class="field-label" style="margin-bottom:0;">Optional: Upload or Paste Resume (.pdf / .docx / .txt)</label>
                      <input class="input" type="file" id="cal-resume-file" accept=".txt,.md,.pdf,.docx" />
                      <textarea class="textarea" rows="3" id="cal-resume-text" placeholder="Or paste resume text here to customize your questions..."></textarea>
                      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                        <span id="cal-resume-status" style="font-size:0.76rem; color:#93c5fd;"></span>
                        <button type="button" id="cal-resume-apply-btn" class="btn btn-outline btn-sm">Analyze Resume</button>
                      </div>
                    </div>`
                  : hasResumeData
                  ? `<div style="padding:8px 12px; border-radius:12px; border:1px solid rgba(110,231,183,0.3); background:rgba(16,185,129,0.12); color:#a7f3d0; font-size:0.78rem; margin-bottom:14px;">
                      ✓ Resume loaded (${p.skills?.length || 0} skill(s)) — questions personalized for you.
                    </div>`
                  : ''
              }

              <div id="cal-wizard-shell">
                ${_renderCalStepInner()}
              </div>
            </div>

            ${renderAuroraWelcomeReveal(
              'Workspace Ready!',
              'Opening your Student Dashboard...',
              'Saving your answers and creating your personalized roadmap…'
            )}
          </div>
        </main>

        ${renderAuroraFooter()}
      </div>
    `;
  }

  function _swapCalStepDom(nextIdx, dir = 'next') {
    if (calStepTimer) {
      clearTimeout(calStepTimer);
      calStepTimer = null;
    }
    calStepDir = dir;
    const stage = typeof document !== 'undefined' ? document.getElementById('cal-step-stage') : null;
    const shell = typeof document !== 'undefined' ? document.getElementById('cal-wizard-shell') : null;
    if (!shell) {
      calStepIdx = nextIdx;
      render();
      return;
    }
    if (stage) {
      stage.classList.remove('is-entering-next', 'is-entering-prev', 'is-leaving-next', 'is-leaving-prev');
      stage.classList.add(dir === 'prev' ? 'is-leaving-prev' : 'is-leaving-next');
    }
    calStepTimer = setTimeout(() => {
      calStepTimer = null;
      calStepIdx = nextIdx;
      shell.innerHTML = _renderCalStepInner();
    }, 210);
  }

  async function _finishCalWizard() {
    const st = S.get();
    const calMeta = getCalibrationQuestionsForProfile(st.profile || {});
    const draft = calDraft || _initCalDraft(st, calMeta);
    const errBox = document.getElementById('cal-error');
    const errText = document.getElementById('cal-error-text');
    if (errBox) errBox.classList.add('hidden');

    const answers = {
      goal_type: draft.goal_type || 'placement',
      target_domain: draft.target_domain || 'Tech',
      target_role: String(draft.target_role || '').trim() || 'Career Readiness Candidate',
      target_company: String(draft.target_company || '').trim() || 'Personal Target Goal',
      timeline: draft.timeline || '1_to_3m',
      weekly_hours: Number(draft.weekly_hours || 10),
      primary_blocker: draft.primary_blocker || 'projects_proof',
      skill_ratings: draft.skill_ratings || {},
      mini_checks: calMeta.miniChecks.map((q, idx) => {
        const picked = draft.mini_checks?.[idx]?.chosen;
        return {
          skill: q.skill || '',
          chosen: picked === '' || picked === undefined ? '0' : String(picked),
          is_correct: String(picked) === String(q.correctIdx)
        };
      })
    };

    try {
      await S.submitCalibrationRoadmap(answers);
      calStepIdx = 0;
      calDraft = null;
      const firstName = (S.get().profile?.name || 'Builder').split(' ')[0];
      triggerAuroraSuccess(
        firstName,
        'Personalized roadmap ready — opening Student Dashboard…',
        () => {
          if (typeof window !== 'undefined' && window.location && /^https?:/i.test(window.location.protocol)) {
            window.location.href = 'dashboard.html';
          } else {
            S.setView('dashboard');
          }
        },
        280
      );
    } catch (_) {
      if (errText) errText.textContent = 'Could not save answers right now. Please try again.';
      if (errBox) errBox.classList.remove('hidden');
    }
  }

  function wireCalibrationListeners() {
    const fileInput = document.getElementById('cal-resume-file');
    const ta = document.getElementById('cal-resume-text');
    const statusEl = document.getElementById('cal-resume-status');
    const applyBtn = document.getElementById('cal-resume-apply-btn');

    if (fileInput) {
      fileInput.onchange = async () => {
        const file = fileInput.files?.[0];
        if (!file) return;
        if (statusEl) statusEl.textContent = `Reading ${file.name}…`;
        try {
          const { text, warning } = await S.extractTextFromResumeFile(file);
          if (text && text.trim()) {
            if (ta) ta.value = text;
            S.extractResumeIntoProfile(text, true, { preserveAccountIdentity: true, resetCalibration: false });
            calDraft = null;
            calStepIdx = 0;
            calUploadVisible = false;
            toast(`Loaded ${file.name} — questions updated for your resume!`);
            render();
          } else if (statusEl) {
            statusEl.style.color = '#fda4af';
            statusEl.textContent = warning || `Could not extract text from ${file.name} — paste text above.`;
          }
        } catch (_) {
          if (statusEl) {
            statusEl.style.color = '#fda4af';
            statusEl.textContent = 'Could not read file — please paste resume text above.';
          }
        }
      };
    }

    if (applyBtn) {
      applyBtn.onclick = () => {
        const raw = (ta?.value || '').trim();
        if (raw.length < 15) {
          if (statusEl) {
            statusEl.style.color = '#fda4af';
            statusEl.textContent = 'Paste at least 15 characters of resume text first.';
          }
          return;
        }
        S.extractResumeIntoProfile(raw, true, { preserveAccountIdentity: true, resetCalibration: false });
        calDraft = null;
        calStepIdx = 0;
        calUploadVisible = false;
        toast('Resume analyzed — questions updated!');
        render();
      };
    }
  }

  function triggerAuroraSuccess(firstName, subtitle, onComplete, delayMs = 450, heading = 'Loading your dashboard...') {
    const card = document.getElementById('aurora-auth-card');
    const welcome = document.getElementById('aurora-welcome-reveal');
    const titleEl = document.getElementById('aurora-welcome-title');
    const subEl = document.getElementById('aurora-welcome-sub');

    if (titleEl) titleEl.textContent = heading || 'Loading your dashboard...';
    if (subEl) {
      subEl.textContent = subtitle || `Welcome, ${firstName || 'Builder'} — preparing your AMPRIORA workspace…`;
    }

    if (pendingWelcomeTimer) clearTimeout(pendingWelcomeTimer);
    pendingAuthAction = onComplete;

    if (card) {
      card.classList.remove('is-rising', 'is-error');
      card.classList.add('is-dissolving');
    }
    if (welcome) welcome.classList.add('is-visible');
    window.AMPRIORA_3D?.triggerAuroraState('success', card);

    pendingWelcomeTimer = setTimeout(() => {
      const fn = pendingAuthAction;
      pendingAuthAction = null;
      pendingWelcomeTimer = null;
      if (fn) fn();
    }, Math.max(80, Number(delayMs) || 450));
  }

  function wireAuthListeners() {
    animateAuthRise = false;
    const loginForm = document.getElementById('page-login-form');
    if (loginForm) {
      const emailEl = document.getElementById('login-email');
      const passEl = document.getElementById('login-password');
      const errBox = document.getElementById('aurora-login-error');
      const errText = document.getElementById('aurora-login-error-text');
      const card = document.getElementById('aurora-auth-card');

      const clearErr = () => {
        if (errBox) errBox.classList.add('hidden');
        if (card) card.classList.remove('is-error');
      };
      if (emailEl) emailEl.addEventListener('input', clearErr);
      if (passEl) passEl.addEventListener('input', clearErr);

      const showLoginError = (msg) => {
        if (errText) errText.textContent = msg;
        if (errBox) errBox.classList.remove('hidden');
        if (card) {
          card.classList.remove('is-rising', 'is-error');
          void card.offsetWidth;
          card.classList.add('is-error');
        }
        window.AMPRIORA_3D?.triggerAuroraState('error', card);
      };

      const completeLogin = (emailVal, passVal, safeRole, resolvedName = '', skipSync = false, initialCalDone = null) => {
        loginEmailDraft = '';
        const label = safeRole === 'mentor' ? 'Mentor' : safeRole === 'recruiter' ? 'Recruiter' : 'Student';
        const rawLocal = emailVal.split('@')[0].split(/[._-]/)[0] || label;
        const firstName =
          (resolvedName && resolvedName.trim().split(/\s+/)[0]) ||
          rawLocal.charAt(0).toUpperCase() + rawLocal.slice(1);
        const isLiveHttp =
          typeof window !== 'undefined' &&
          window.location &&
          /^https?:/i.test(window.location.protocol);
        const deferUntilHydrated = Boolean(skipSync && isLiveHttp);
        triggerAuroraSuccess(
          firstName,
          `Welcome back, ${firstName} — syncing your ${label} Dashboard, skills & roadmap…`,
          async () => {
            const hydrateProm = S.signInWithEmail(emailVal, safeRole, passVal, skipSync, resolvedName, deferUntilHydrated, initialCalDone);
            if (deferUntilHydrated && hydrateProm && typeof hydrateProm.then === 'function') {
              await Promise.race([hydrateProm, new Promise((r) => setTimeout(r, 4000))]);
              if (safeRole === 'student' && S.get().profile?.calibrationCompleted === false && initialCalDone === false) {
                if (S.getPendingBridge?.()) {
                  S.setView('bridge');
                  return;
                }
                window.location.href = 'calibration.html';
                return;
              }
              if (safeRole === 'student' && initialCalDone === null && !S.get().profile?.calibrationCompleted) {
                if (S.getPendingBridge?.()) {
                  S.setView('bridge');
                  return;
                }
                window.location.href = 'calibration.html';
                return;
              }
              S.notify();
            }
            toast(`Welcome to AMPRIORA ${label} Dashboard!`);
          },
          deferUntilHydrated ? 140 : 280,
          'Loading your dashboard...'
        );
      };

      loginForm.onsubmit = (e) => {
        e.preventDefault();
        const emailVal = (emailEl?.value || '').trim();
        const safeRole = loginRole === 'mentor' || loginRole === 'recruiter' ? loginRole : 'student';
        const hasLiveFetch =
          typeof fetch === 'function' &&
          typeof window !== 'undefined' &&
          window.location &&
          /^https?:/i.test(window.location.protocol);

        if (!emailVal || !emailVal.includes('@')) {
          showLoginError('Please enter a valid email address.');
          return;
        }

        const passVal = (passEl?.value || '').trim();
        if (!passVal) {
          showLoginError('Please enter your password.');
          return;
        }

        if (hasLiveFetch && typeof S.authenticateWithBackend === 'function') {
          const submitBtn = document.getElementById('login-submit-btn');
          const prevLabel = submitBtn ? submitBtn.textContent : '';
          if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.textContent = 'Signing in…';
          }
          S.authenticateWithBackend(emailVal, passVal, safeRole).then((res) => {
            if (res && res.ok === true) {
              const confirmedRole = res.user?.role || safeRole;
              const calDone = typeof res.user?.calibration_completed === 'boolean' ? res.user.calibration_completed : null;
              completeLogin(emailVal, passVal, confirmedRole, res.user?.name || '', true, calDone);
              return;
            }
            if (submitBtn) {
              submitBtn.disabled = false;
              submitBtn.textContent = prevLabel;
            }
            if (res && res.ok === false) {
              showLoginError(res.detail || 'Invalid email or password.');
              return;
            }
            showLoginError('Authentication server unreachable. Start run_server.py to verify your credentials.');
          });
          return;
        }

        const localCheck = typeof S.verifyLocalAccount === 'function'
          ? S.verifyLocalAccount(emailVal, passVal, safeRole)
          : { ok: false, reason: 'not_found' };
        if (localCheck.ok) {
          completeLogin(emailVal, passVal, safeRole, localCheck.account?.name || '');
          return;
        }
        if (localCheck.reason === 'bad_password' && passVal !== 'ampriora2026') {
          showLoginError('Incorrect password for this account.');
          return;
        }
        const validLocalPass =
          passVal === 'ampriora2026' ||
          (signupDraft.password && passVal === signupDraft.password);
        if (!validLocalPass) {
          showLoginError('Invalid email or password. Please check your credentials and try again.');
          return;
        }
        completeLogin(emailVal, passVal, safeRole, localCheck.account?.name || '');
      };

      const gSlot = document.getElementById('aurora-google-slot');
      const gFallbackBtn = document.getElementById('aurora-google-fallback-btn');
      const guestBtn = document.getElementById('aurora-guest-login-btn');
      if (guestBtn) {
        guestBtn.onclick = async () => {
          clearErr();
          const prevTxt = guestBtn.innerHTML;
          guestBtn.disabled = true;
          guestBtn.textContent = 'Starting Guest Session…';
          const hasLiveHttp =
            typeof fetch === 'function' &&
            typeof window !== 'undefined' &&
            window.location &&
            /^https?:/i.test(window.location.protocol);
          if (hasLiveHttp && typeof S.authenticateAsGuest === 'function') {
            const gRes = await S.authenticateAsGuest('Guest Explorer');
            if (gRes && gRes.ok === true && gRes.user) {
              completeLogin(gRes.user.email || 'guest@guest.ampriora.local', '', 'student', gRes.user.name || 'Guest Explorer', true, true);
              return;
            }
            if (gRes && gRes.ok === false) {
              guestBtn.disabled = false;
              guestBtn.innerHTML = prevTxt;
              showLoginError(gRes.detail || 'Could not start Guest session.');
              return;
            }
          }
          guestBtn.disabled = false;
          guestBtn.innerHTML = prevTxt;
          triggerAuroraSuccess(
            'Guest',
            'Entering Student Guest Mode — preview all tools or join AMPRIORA Bridge…',
            () => {
              S.signInDemo('student');
              const stNow = S.get();
              stNow.profile.isGuest = true;
              stNow.profile.name = 'Guest Explorer';
              stNow.profile.email = 'guest@guest.ampriora.local';
              S.notify();
              toast('Entered AMPRIORA as Guest Explorer!');
            },
            220,
            'Entering Guest Mode…'
          );
        };
      }
      const safeLoginRole = loginRole === 'mentor' || loginRole === 'recruiter' ? loginRole : 'student';
      const handleGoogleToken = async (credential) => {
        clearErr();
        if (!credential || typeof S.authenticateWithGoogle !== 'function') {
          showLoginError('Google sign-in is unavailable right now.');
          return;
        }
        const prevBtnHtml = gFallbackBtn ? gFallbackBtn.innerHTML : '';
        if (gFallbackBtn) {
          gFallbackBtn.disabled = true;
          gFallbackBtn.textContent = 'Verifying Google account…';
        }
        const res = await S.authenticateWithGoogle(credential, safeLoginRole);
        if (res && res.ok === true && res.user) {
          const confirmedRole = res.user.role || safeLoginRole;
          const calDone = typeof res.user.calibration_completed === 'boolean' ? res.user.calibration_completed : null;
          completeLogin(res.user.email || '', '', confirmedRole, res.user.name || '', true, calDone);
          return;
        }
        if (gFallbackBtn) {
          gFallbackBtn.disabled = false;
          gFallbackBtn.innerHTML = prevBtnHtml;
        }
        if (res && res.ok === false) {
          showLoginError(res.detail || 'Google sign-in failed.');
          return;
        }
        showLoginError('Authentication server unreachable. Start run_server.py to sign in with Google.');
      };

      const ensureGsiScriptLoaded = () => {
        if (window.google?.accounts?.id) return Promise.resolve(true);
        if (typeof document === 'undefined' || typeof document.createElement !== 'function' || !document.head) {
          return Promise.resolve(false);
        }
        return new Promise((resolve) => {
          let existing = document.querySelector('script[src*="accounts.google.com/gsi/client"]');
          if (!existing) {
            existing = document.createElement('script');
            existing.src = 'https://accounts.google.com/gsi/client';
            existing.async = true;
            existing.defer = true;
            document.head.appendChild(existing);
          }
          let done = false;
          const finish = (ok) => {
            if (done) return;
            done = true;
            resolve(ok && Boolean(window.google?.accounts?.id));
          };
          existing.addEventListener('load', () => setTimeout(() => finish(true), 60));
          existing.addEventListener('error', () => finish(false));
          setTimeout(() => finish(Boolean(window.google?.accounts?.id)), 4000);
        });
      };

      const activateGsi = (clientId, autoPrompt = false) => {
        const gsi = window.google?.accounts?.id;
        if (!gsi || !clientId) return false;
        gsi.initialize({
          client_id: clientId,
          callback: (resp) => handleGoogleToken(resp?.credential)
        });
        if (gSlot) {
          gSlot.innerHTML = '';
          gSlot.style.display = 'flex';
          gsi.renderButton(gSlot, {
            theme: 'outline',
            size: 'large',
            text: 'continue_with',
            width: 320,
            shape: 'rectangular'
          });
        }
        if (gFallbackBtn) gFallbackBtn.style.display = 'none';
        if (autoPrompt && typeof gsi.prompt === 'function') {
          gsi.prompt();
        }
        return true;
      };

      if (gFallbackBtn) {
        gFallbackBtn.onclick = async () => {
          clearErr();
          if (typeof S.fetchGoogleAuthConfig !== 'function') {
            showLoginError('Google Sign-In is unavailable in offline mode.');
            return;
          }
          const cfg = await S.fetchGoogleAuthConfig(true);
          if (!cfg?.reachable) {
            showLoginError('Cannot reach backend server (run_server.py). Start the backend and refresh.');
            return;
          }
          if (!cfg?.enabled || !cfg?.client_id) {
            showLoginError('Google Sign-In is not configured yet. Add GOOGLE_CLIENT_ID in backend/.env and restart run_server.py.');
            return;
          }
          await ensureGsiScriptLoaded();
          if (!activateGsi(cfg.client_id, true)) {
            showLoginError('Google sign-in script is blocked or offline. Check internet access and refresh (Ctrl + F5).');
          }
        };
      }

      if (
        typeof S.fetchGoogleAuthConfig === 'function' &&
        typeof window !== 'undefined' &&
        window.location &&
        /^https?:/i.test(window.location.protocol)
      ) {
        S.fetchGoogleAuthConfig().then(async (cfg) => {
          if (!cfg || !cfg.enabled || !cfg.client_id) return;
          await ensureGsiScriptLoaded();
          const tryRenderGsi = (attempt = 0) => {
            if (activateGsi(cfg.client_id, false)) return;
            if (attempt < 16) setTimeout(() => tryRenderGsi(attempt + 1), 250);
          };
          tryRenderGsi(0);
        });
      }
    }

    const signupErrBox = document.getElementById('aurora-signup-error');
    const signupErrText = document.getElementById('aurora-signup-error-text');
    const signupCard = document.getElementById('aurora-auth-card');
    const clearSignupErr = () => {
      if (signupErrBox) signupErrBox.classList.add('hidden');
      if (signupCard) signupCard.classList.remove('is-error');
    };
    const showSignupError = (msg) => {
      if (signupErrText) signupErrText.textContent = msg;
      if (signupErrBox) signupErrBox.classList.remove('hidden');
      if (signupCard) {
        signupCard.classList.remove('is-rising', 'is-error');
        void signupCard.offsetWidth;
        signupCard.classList.add('is-error');
      }
      window.AMPRIORA_3D?.triggerAuroraState('error', signupCard);
    };

    const runSignupWithVerification = (formEl, backendPayload, firstName, welcomeSub, applyFn) => {
      clearSignupErr();
      const hasLiveFetch =
        typeof fetch === 'function' &&
        typeof window !== 'undefined' &&
        window.location &&
        /^https?:/i.test(window.location.protocol);

      if (hasLiveFetch && typeof S.registerWithBackend === 'function') {
        const submitBtn = formEl?.querySelector('button[type="submit"]');
        const prevText = submitBtn ? submitBtn.textContent : '';
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = 'Creating account…';
        }
        S.registerWithBackend(backendPayload).then((res) => {
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = prevText;
          }
          if (res && res.ok === true) {
            triggerAuroraSuccess(firstName, welcomeSub, () => applyFn(true));
            return;
          }
          if (res && res.ok === false) {
            showSignupError(res.detail || 'Could not create account.');
            return;
          }
          showSignupError('Authentication server unreachable. Start python run_server.py before creating an account.');
        });
        return;
      }
      triggerAuroraSuccess(firstName, welcomeSub, () => applyFn(false));
    };

    const recruiterSignupForm = document.getElementById('recruiter-signup-form');
    if (recruiterSignupForm) {
      wireEmailOtpBlock({
        prefix: 'rsu',
        emailInputId: 'rsu-email',
        nameInputId: 'rsu-name',
        roleValue: 'recruiter',
        purpose: 'signup',
        onVerified: (tok, verifiedEmail) => {
          signupDraft.otpToken = tok;
          signupDraft.otpVerifiedEmail = verifiedEmail;
          signupDraft.email = verifiedEmail;
          clearSignupErr();
        },
        onReset: () => {
          signupDraft.otpToken = '';
          signupDraft.otpVerifiedEmail = '';
        }
      });
      if (typeof S.fetchOtpConfig === 'function') {
        S.fetchOtpConfig().then((cfg) => {
          signupDraft.otpRequired = Boolean(cfg?.email_otp_enabled);
          const hintEl = document.getElementById('rsu-otp-hint');
          if (hintEl && !signupDraft.otpToken) {
            hintEl.textContent = signupDraft.otpRequired
              ? 'Required: verify work email with a 6-digit OTP'
              : 'Optional: verify email via OTP (enable BREVO_API_KEY / SMTP on server)';
          }
        });
      }
      recruiterSignupForm.onsubmit = (e) => {
        e.preventDefault();
        const formPayload = {
          role: 'recruiter',
          name: document.getElementById('rsu-name').value.trim(),
          org: document.getElementById('rsu-org').value.trim(),
          headline: document.getElementById('rsu-title').value.trim(),
          domain: document.getElementById('rsu-domain').value,
          email: document.getElementById('rsu-email').value.trim(),
          skillsCsv: document.getElementById('rsu-skills').value.trim(),
          proofUrl: document.getElementById('rsu-proof')?.value.trim() || '',
          location: document.getElementById('rsu-location')?.value.trim() || 'India / Remote',
          password: document.getElementById('rsu-pass').value,
          otpToken: signupDraft.otpToken || ''
        };
        if (!formPayload.name || !formPayload.org || !formPayload.email || !formPayload.password) return;
        if (signupDraft.otpRequired && (!signupDraft.otpToken || signupDraft.otpVerifiedEmail !== formPayload.email.toLowerCase())) {
          showSignupError('Please click Send OTP and verify your email address before creating your account.');
          return;
        }
        const firstName = formPayload.name.split(' ')[0];
        runSignupWithVerification(
          recruiterSignupForm,
          {
            name: formPayload.name,
            email: formPayload.email,
            password: formPayload.password,
            role: 'recruiter',
            university: formPayload.org,
            headline: formPayload.headline || `Recruiter · ${formPayload.org}`,
            bio: `Hiring across ${formPayload.domain || 'Tech'} at ${formPayload.org}.`,
            proof_url: formPayload.proofUrl,
            years_exp: formPayload.domain || 'Tech',
            otp_token: formPayload.otpToken,
            skills: (formPayload.skillsCsv || formPayload.domain || 'Hiring')
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
          },
          firstName,
          'Launching your AMPRIORA Recruiter Hiring Hub…',
          (skipBackendSignup) => {
            S.applyOnboarding({ mode: 'recruiter', form: formPayload, skipBackendSignup });
            toast('Recruiter account created! Submit/confirm proof for Admin approval.');
          }
        );
      };
    }

    const mentorSignupForm = document.getElementById('mentor-signup-form');
    if (mentorSignupForm) {
      wireEmailOtpBlock({
        prefix: 'msu',
        emailInputId: 'msu-email',
        nameInputId: 'msu-name',
        roleValue: 'mentor',
        purpose: 'signup',
        onVerified: (tok, verifiedEmail) => {
          signupDraft.otpToken = tok;
          signupDraft.otpVerifiedEmail = verifiedEmail;
          signupDraft.email = verifiedEmail;
          clearSignupErr();
        },
        onReset: () => {
          signupDraft.otpToken = '';
          signupDraft.otpVerifiedEmail = '';
        }
      });
      if (typeof S.fetchOtpConfig === 'function') {
        S.fetchOtpConfig().then((cfg) => {
          signupDraft.otpRequired = Boolean(cfg?.email_otp_enabled);
          const hintEl = document.getElementById('msu-otp-hint');
          if (hintEl && !signupDraft.otpToken) {
            hintEl.textContent = signupDraft.otpRequired
              ? 'Required: verify email with a 6-digit OTP'
              : 'Optional: verify email via OTP (enable BREVO_API_KEY / SMTP on server)';
          }
        });
      }
      mentorSignupForm.onsubmit = (e) => {
        e.preventDefault();
        const formPayload = {
          role: 'mentor',
          name: document.getElementById('msu-name').value.trim(),
          domain: document.getElementById('msu-domain').value,
          headline: document.getElementById('msu-title').value.trim(),
          email: document.getElementById('msu-email').value.trim(),
          skillsCsv: document.getElementById('msu-skills').value.trim(),
          bio: document.getElementById('msu-bio').value.trim(),
          proofUrl: document.getElementById('msu-proof')?.value.trim() || '',
          yearsExp: document.getElementById('msu-years')?.value.trim() || '',
          password: document.getElementById('msu-pass').value,
          otpToken: signupDraft.otpToken || ''
        };
        if (!formPayload.name || !formPayload.email || !formPayload.password) return;
        if (signupDraft.otpRequired && (!signupDraft.otpToken || signupDraft.otpVerifiedEmail !== formPayload.email.toLowerCase())) {
          showSignupError('Please click Send OTP and verify your email address before creating your account.');
          return;
        }
        const firstName = formPayload.name.split(' ')[0];
        runSignupWithVerification(
          mentorSignupForm,
          {
            name: formPayload.name,
            email: formPayload.email,
            password: formPayload.password,
            role: 'mentor',
            university: formPayload.domain || '',
            headline: formPayload.headline || `${formPayload.domain || 'Multi-Domain'} Mentor`,
            bio: formPayload.bio || '',
            proof_url: formPayload.proofUrl,
            years_exp: formPayload.yearsExp,
            otp_token: formPayload.otpToken,
            skills: (formPayload.skillsCsv || formPayload.domain || 'Reviews & Coaching')
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
          },
          firstName,
          'Launching your AMPRIORA Mentor Hub…',
          (skipBackendSignup) => {
            S.applyOnboarding({ mode: 'mentor', form: formPayload, skipBackendSignup });
            toast('Mentor account created! Welcome to Mentor Hub.');
          }
        );
      };
    }

    const s1Form = document.getElementById('signup-step1-form');
    if (s1Form) {
      wireEmailOtpBlock({
        prefix: 'su',
        emailInputId: 'su-email',
        nameInputId: 'su-name',
        roleValue: 'student',
        purpose: 'signup',
        onVerified: (tok, verifiedEmail) => {
          signupDraft.otpToken = tok;
          signupDraft.otpVerifiedEmail = verifiedEmail;
          signupDraft.email = verifiedEmail;
          clearSignupErr();
        },
        onReset: () => {
          signupDraft.otpToken = '';
          signupDraft.otpVerifiedEmail = '';
        }
      });
      if (typeof S.fetchOtpConfig === 'function') {
        S.fetchOtpConfig().then((cfg) => {
          signupDraft.otpRequired = Boolean(cfg?.email_otp_enabled);
          const hintEl = document.getElementById('su-otp-hint');
          if (hintEl && !signupDraft.otpToken) {
            hintEl.textContent = signupDraft.otpRequired
              ? 'Required: verify email with a 6-digit OTP'
              : 'Optional: verify email via OTP (enable BREVO_API_KEY / SMTP on server)';
          }
        });
      }
      s1Form.onsubmit = (e) => {
        e.preventDefault();
        const emailVal = document.getElementById('su-email').value.trim();
        if (signupDraft.otpRequired && (!signupDraft.otpToken || signupDraft.otpVerifiedEmail !== emailVal.toLowerCase())) {
          showSignupError('Please click Send OTP and verify your email address before continuing.');
          return;
        }
        clearSignupErr();
        signupDraft.name = document.getElementById('su-name').value.trim();
        signupDraft.university = document.getElementById('su-uni').value.trim();
        signupDraft.email = emailVal;
        signupDraft.password = document.getElementById('su-pass').value;
        signupDraft.step = 2;
        signupDraft.mode = 'choose';
        animateAuthRise = true;
        render();
      };
    }

    const sampleBtn = document.getElementById('page-load-sample-resume');
    if (sampleBtn) {
      sampleBtn.onclick = () => {
        signupDraft.resumeText = `${signupDraft.name || 'Ananya Verma'}\n${signupDraft.university}\nSkills: Python, Java, React, Data Structures & Algorithms, Docker, System Design`;
        signupDraft.resumeFileName = 'Student_Resume.txt';
        render();
      };
    }

    const fileInput = document.getElementById('page-resume-file');
    const fileStatus = document.getElementById('page-resume-status');
    if (fileInput) {
      fileInput.onchange = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        signupDraft.resumeFileName = file.name;
        if (fileStatus) {
          fileStatus.style.display = 'block';
          fileStatus.style.color = 'rgba(226,232,240,0.8)';
          fileStatus.textContent = `Reading ${file.name}…`;
        }
        try {
          const { text, warning } = await S.extractTextFromResumeFile(file);
          if (text && text.trim()) {
            signupDraft.resumeText = text;
            const ta = document.getElementById('page-resume-text');
            if (ta) ta.value = text;
            const parsedSummary = typeof S.previewResumeParse === 'function'
              ? S.previewResumeParse(text, file.name)
              : null;
            const breakdown = parsedSummary
              ? ` → ${parsedSummary.skills.length} skills, ${parsedSummary.projects.length} projects, ${parsedSummary.experience.length} exp, ${parsedSummary.education.length} edu`
              : '';
            if (fileStatus) {
              fileStatus.style.color = '#6ee7b7';
              fileStatus.textContent = `✓ Extracted ${text.trim().length} characters from ${file.name}${breakdown}`;
            }
            toast(`Extracted resume from ${file.name}${breakdown}!`);
          } else {
            const msg = warning || `Could not extract text from ${file.name} — please paste resume text below.`;
            if (fileStatus) {
              fileStatus.style.color = '#fda4af';
              fileStatus.textContent = msg;
            }
            toast(msg);
          }
        } catch (err) {
          const msg = `Could not read ${file.name} — please paste resume text below.`;
          if (fileStatus) {
            fileStatus.style.color = '#fda4af';
            fileStatus.textContent = msg;
          }
          toast(msg);
        }
      };
    }

    const resumeForm = document.getElementById('page-resume-form');
    if (resumeForm) {
      resumeForm.onsubmit = (e) => {
        e.preventDefault();
        const rawResumeInput = (document.getElementById('page-resume-text')?.value || '').trim();
        if (rawResumeInput.length < 15) {
          if (fileStatus) {
            fileStatus.style.display = 'block';
            fileStatus.style.color = '#fda4af';
            fileStatus.textContent = 'Please upload a readable PDF/DOCX/TXT resume or paste your resume details above (at least 15 characters).';
          }
          toast('Please upload a readable resume or paste resume text before continuing.');
          return;
        }
        const resumeVal = rawResumeInput;
        const companyVal = document.getElementById('page-resume-company').value;
        const accountName = (signupDraft.name || '').trim() || 'Student Builder';
        const firstName = accountName.split(' ')[0];
        runSignupWithVerification(
          resumeForm,
          {
            name: accountName,
            email: signupDraft.email,
            password: signupDraft.password || 'ampriora2026',
            role: 'student',
            university: signupDraft.university || '',
            headline: 'Resume-Verified Candidate',
            target_company_id: companyVal || '',
            otp_token: signupDraft.otpToken || ''
          },
          firstName,
          'Extracting skills & opening Calibration Questions…',
          (skipBackendSignup) => {
            const resMeta = S.applyOnboarding({
              mode: 'resume',
              resumeText: resumeVal,
              resumeFileName: signupDraft.resumeFileName,
              skipBackendSignup,
              form: {
                name: signupDraft.name,
                email: signupDraft.email,
                password: signupDraft.password,
                university: signupDraft.university,
                targetCompanyId: companyVal,
                otpToken: signupDraft.otpToken || ''
              }
            });
            if (resMeta?.resumeNameMismatch) {
              toast(`Account created as ${resMeta.accountName}! (Resume header read "${resMeta.extractedName}" — kept your registered name.)`);
            } else {
              toast('Account created & resume extracted! Complete 5 quick questions to calibrate your roadmap.');
            }
            if (typeof window !== 'undefined' && window.location && /^https?:/i.test(window.location.protocol)) {
              Promise.race([
                resMeta?.syncPromise || Promise.resolve(null),
                new Promise((r) => setTimeout(r, 1500))
              ]).finally(() => {
                window.location.href = 'calibration.html';
              });
            }
          },
          220
        );
      };
    }

    const manualForm = document.getElementById('page-manual-form');
    if (manualForm) {
      manualForm.onsubmit = (e) => {
        e.preventDefault();
        const formPayload = {
          name: signupDraft.name || 'Student Builder',
          email: signupDraft.email,
          password: signupDraft.password,
          university: signupDraft.university,
          headline: document.getElementById('pm-headline').value.trim(),
          skillsCsv: document.getElementById('pm-skills').value,
          targetCompanyId: document.getElementById('pm-company').value,
          projectTitle: document.getElementById('pm-project').value.trim(),
          otpToken: signupDraft.otpToken || ''
        };
        const firstName = formPayload.name.split(' ')[0];
        runSignupWithVerification(
          manualForm,
          {
            name: formPayload.name,
            email: formPayload.email,
            password: formPayload.password || 'ampriora2026',
            role: 'student',
            university: formPayload.university || '',
            headline: formPayload.headline || '',
            target_company_id: formPayload.targetCompanyId || '',
            skills: (formPayload.skillsCsv || '').split(',').map((s) => s.trim()).filter(Boolean),
            project_title: formPayload.projectTitle || '',
            otp_token: formPayload.otpToken,
            onboarding_mode: 'manual'
          },
          firstName,
          'Preparing your Career Goal &amp; Student Dashboard…',
          (skipBackendSignup) => {
            S.applyOnboarding({ mode: 'manual', form: formPayload, skipBackendSignup });
            toast('Account created! Welcome to AMPRIORA.');
          }
        );
      };
    }
  }

  function celebrate(toastMsg = '') {
    if (toastMsg) toast(toastMsg);
    if (typeof document === 'undefined' || !document.body) return;
    const host = document.createElement('div');
    host.className = 'amp-celebrate-burst';
    const colors = ['#1d4ed8', '#0ea5e9', '#0d9488', '#10b981', '#f59e0b', '#a855f7'];
    for (let i = 0; i < 22; i += 1) {
      const dot = document.createElement('span');
      dot.className = 'amp-confetti-dot';
      const angle = (Math.PI * 2 * i) / 22;
      const dist = 70 + (i % 4) * 38;
      dot.style.setProperty('--tx', `${Math.round(Math.cos(angle) * dist)}px`);
      dot.style.setProperty('--ty', `${Math.round(Math.sin(angle) * dist - 40)}px`);
      dot.style.setProperty('--rot', `${(i * 47) % 360}deg`);
      dot.style.background = colors[i % colors.length];
      dot.style.animationDelay = `${(i % 5) * 35}ms`;
      host.appendChild(dot);
    }
    document.body.appendChild(host);
    setTimeout(() => {
      if (host.parentNode) host.parentNode.removeChild(host);
    }, 1450);
  }

  function _getDailyEdgeQuestion(sector) {
    const bank = {
      Tech: [
        { q: 'Which SQL clause filters groups AFTER a GROUP BY aggregation?', opts: ['WHERE', 'HAVING', 'ORDER BY', 'LIMIT'], ans: 1, explain: 'WHERE filters rows before grouping; HAVING filters aggregated groups.' },
        { q: 'Which cache strategy updates the cache only when a requested item misses?', opts: ['Write-through', 'Cache-aside (Lazy loading)', 'Read-behind lock', 'Round-robin cache'], ans: 1, explain: 'Cache-aside reads cache first, queries DB on a miss, then populates cache.' },
        { q: 'What is the average time complexity of hash-table key lookup in Python dicts?', opts: ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'], ans: 0, explain: 'Python dict hashes keys to slots directly for O(1) average lookup.' }
      ],
      Banking: [
        { q: 'Why is Customer Due Diligence (CDD) performed during bank onboarding?', opts: ['To verify identity & assess AML/fraud risk', 'To increase ATM fee limits', 'To skip RBI audits', 'To convert savings into equity'], ans: 0, explain: 'CDD validates identity, beneficial ownership, and money-laundering risk under KYC/AML rules.' },
        { q: 'If Net Interest Income rises faster than Risk-Weighted Assets, Net Interest Margin (NIM) typically:', opts: ['Decreases', 'Improves', 'Drops to zero', 'Freezes'], ans: 1, explain: 'Higher interest spread earned per unit of earning asset strengthens NIM.' }
      ],
      Sports: [
        { q: 'Which metric best guards against sudden overuse injury when ramping training load?', opts: ['Acute:Chronic Workload Ratio (ACWR)', 'Jersey number average', 'Post-match media clicks', 'Resting shoe weight'], ans: 0, explain: 'Keeping ACWR inside the 0.8–1.3 sweet spot reduces sudden soft-tissue injury risk.' },
        { q: 'During the final 2 minutes of a close match, what should a coach prioritize?', opts: ['Unplanned trick plays', 'Clear set-piece roles & calm execution cues', 'Zero substitutions under fatigue', 'Ignoring opponent matchups'], ans: 1, explain: 'Simple, rehearsed execution cues minimize unforced errors under high fatigue.' }
      ],
      'Dance & Arts': [
        { q: 'On a live concert stage, why combine warm front fill with cool/amber side booms?', opts: ['Front spots alone flatten faces; side booms add 3D depth and preserve expression clarity', 'Side booms turn off stage mics', 'It hides choreography spacing', 'It disables cue lights'], ans: 0, explain: 'Front fill keeps facial Abhinaya readable while side lighting sculpts body geometry.' },
        { q: 'What keeps a 12-dancer ensemble visually unified during tempo changes?', opts: ['Ignoring music downbeats', 'Shared breath cues, peripheral spacing & clear Sam resolution', 'Randomizing arm levels', 'Looking down at shoes'], ans: 1, explain: 'Shared breath/visual anchors and synchronized Sam timing lock ensemble cohesion.' }
      ]
    };
    const pool = bank[sector] || bank.Tech;
    const todayKey = new Date().toISOString().slice(0, 10);
    const seed = todayKey.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    return { dateKey: todayKey, sector: sector || 'Tech', ...pool[seed % pool.length] };
  }

  function _renderSkillRadarSvg(axes) {
    const items = (Array.isArray(axes) && axes.length >= 3)
      ? axes.slice(0, 5)
      : [
          { label: 'Core Tech', current: 55, target: 85 },
          { label: 'Projects', current: 50, target: 80 },
          { label: 'Assessments', current: 45, target: 80 },
          { label: 'Problem Solving', current: 52, target: 85 },
          { label: 'Communication', current: 62, target: 80 }
        ];
    const cx = 130;
    const cy = 112;
    const rMax = 74;
    const count = items.length;
    const pointAt = (idx, pct) => {
      const ang = -Math.PI / 2 + (Math.PI * 2 * idx) / count;
      const r = (Math.max(12, Math.min(100, pct)) / 100) * rMax;
      return [cx + Math.cos(ang) * r, cy + Math.sin(ang) * r];
    };
    const polyStr = (getter) =>
      items.map((it, i) => pointAt(i, getter(it)).map((n) => n.toFixed(1)).join(',')).join(' ');

    const rings = [33, 66, 100].map(
      (pct) => `<polygon points="${polyStr(() => pct)}" fill="none" stroke="var(--border-strong)" stroke-width="1" stroke-opacity="0.55" />`
    ).join('');
    const spokes = items.map((_, i) => {
      const [x, y] = pointAt(i, 100);
      return `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="var(--border-strong)" stroke-width="1" stroke-opacity="0.45" />`;
    }).join('');
    const targetPoly = `<polygon points="${polyStr((it) => it.target)}" fill="rgba(29, 78, 216, 0.08)" stroke="var(--accent)" stroke-width="1.5" stroke-dasharray="4 3" />`;
    const currentPoly = `<polygon points="${polyStr((it) => it.current)}" fill="rgba(13, 148, 136, 0.24)" stroke="#0d9488" stroke-width="2.2" />`;
    const dots = items.map((it, i) => {
      const [x, y] = pointAt(i, it.current);
      return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.6" fill="#0d9488" stroke="#ffffff" stroke-width="1.4" />`;
    }).join('');
    const labels = items.map((it, i) => {
      const [x, y] = pointAt(i, 122);
      const shortLbl = it.label.length > 14 ? `${it.label.slice(0, 12)}…` : it.label;
      const anchor = x < cx - 12 ? 'end' : x > cx + 12 ? 'start' : 'middle';
      return `<text x="${x.toFixed(1)}" y="${(y + 3).toFixed(1)}" text-anchor="${anchor}" fill="var(--ink-muted)" font-size="9.5" font-weight="600">${esc(shortLbl)}</text>`;
    }).join('');

    return `
      <div class="radar-wrap">
        <svg viewBox="0 0 260 224" style="width:100%; max-width:270px; height:auto; display:block;" role="img" aria-label="Skill Readiness Radar">
          ${rings}
          ${spokes}
          ${targetPoly}
          ${currentPoly}
          ${dots}
          ${labels}
        </svg>
        <div style="display:flex; gap:12px; font-size:0.71rem; color:var(--ink-muted); margin-top:2px;">
          <span style="display:inline-flex; align-items:center; gap:5px;"><span style="width:9px; height:9px; border-radius:2px; background:#0d9488;"></span>Your Level</span>
          <span style="display:inline-flex; align-items:center; gap:5px;"><span style="width:9px; height:9px; border-radius:2px; border:1.5px dashed var(--accent);"></span>Target Role</span>
        </div>
      </div>
    `;
  }

  /* ---------------- MODULE 2: UNCLUTTERED DASHBOARD ---------------- */
  function renderDashboard() {
    const st = S.get();
    const company = S.getDreamCompany();
    const readiness = S.computeReadiness(company);
    const verifiedCount = st.profile.skills.filter((s) => s.verified).length;
    const rank = typeof S.getCareerRank === 'function'
      ? S.getCareerRank(st.profile.xp)
      : { level: 1, title: 'Career Explorer', pct: 35, remainingXp: 250, nextTitle: 'Rising Builder', xp: st.profile.xp || 0 };
    const topOpps = (st.postedOpportunities || [])
      .map((o) => ({ ...o, match: S.computeOpportunityMatch(o) }))
      .sort((a, b) => b.match - a.match)
      .slice(0, 2);

    const simDelta =
      (dashSimBoosts.verifyTop ? 9 : 0) +
      (dashSimBoosts.miniProject ? 7 : 0) +
      (dashSimBoosts.roadmapHalf ? 10 : 0);
    const baseScore = readiness.hasTarget ? readiness.overallPct : Math.min(90, 28 + st.profile.skills.length * 4 + verifiedCount * 8);
    const displayedPct = Math.min(100, baseScore + simDelta);
    const circumference = 2 * Math.PI * 38;
    const offset = circumference - (displayedPct / 100) * circumference;

    const reqSkillNames = new Set((company.requiredSkills || []).map((s) => s.name.toLowerCase()));
    const sec = company.sector || (st.profile.skills.some((s) => s.category === 'Banking') ? 'Banking' : 'Tech');
    const tailoredCourses = [
      ...D.recommendedCourses.filter((c) => (c.sector || 'Tech') === sec || reqSkillNames.has((c.matchesSkill || '').toLowerCase())),
      ...D.recommendedCourses.filter((c) => (c.sector || 'Tech') !== sec && !reqSkillNames.has((c.matchesSkill || '').toLowerCase()))
    ].slice(0, 4);

    const dailyQ = _getDailyEdgeQuestion(sec);
    const dailyDone = typeof S.getDailyChallengeStatus === 'function'
      ? S.getDailyChallengeStatus(dailyQ.dateKey)
      : null;

    const radarAxes = readiness.hasTarget && readiness.gaps.length >= 3
      ? readiness.gaps.slice(0, 5).map((g, idx) => ({
          label: g.name,
          current: Math.min(100, g.current + (dashSimBoosts.verifyTop && idx === 0 ? 18 : 0) + (dashSimBoosts.miniProject ? 8 : 0) + (dashSimBoosts.roadmapHalf ? 10 : 0)),
          target: g.target
        }))
      : st.profile.skills.slice(0, 5).map((s, idx) => ({
          label: s.name,
          current: Math.min(100, s.level + (dashSimBoosts.verifyTop && idx === 0 ? 15 : 0) + (dashSimBoosts.miniProject ? 7 : 0)),
          target: 85
        }));

    const hasPitch = (st.speechScores || []).some((s) => s.module === 'pitch');
    const slugHandle = st.profile.handle || String(st.profile.name || 'student').toLowerCase().replace(/[^a-z0-9]+/g, '-');

    const journeySteps = [
      {
        num: '1',
        title: 'Profile & Resume',
        sub: `${st.profile.skills.length} skills added`,
        done: st.profile.skills.length >= 3 && (st.profile.projects || []).length >= 1,
        view: 'profile',
        cta: 'Complete Profile'
      },
      {
        num: '2',
        title: 'Set Career Goal',
        sub: readiness.hasTarget ? company.company : 'Pick a target role',
        done: readiness.hasTarget,
        view: 'dream-track',
        cta: 'Choose Career Goal'
      },
      {
        num: '3',
        title: 'Verify a Skill',
        sub: `${verifiedCount} badge${verifiedCount === 1 ? '' : 's'} earned`,
        done: verifiedCount >= 1,
        view: 'assessments',
        cta: 'Take 1 Skill Test'
      },
      {
        num: '4',
        title: 'Share QR Portfolio',
        sub: 'Recruiter-ready link',
        done: verifiedCount >= 1 && (st.profile.projects || []).length >= 1 && (st.speechScores || []).length >= 1,
        view: 'portfolio',
        cta: 'Open Portfolio & QR'
      }
    ];
    const nextStep = journeySteps.find((s) => !s.done) || journeySteps[3];

    return `
      <div class="dash-hero-cockpit" data-sector="${esc(sec)}">
        <div class="dash-cockpit-grid">
          <div>
            <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:8px;">
              <span class="pill pill-lime">${ico('compass', 13)} ${readiness.hasTarget ? `${esc(sec)} Track` : 'Student Cockpit'}</span>
              <span class="pill pill-accent">${ico('sparkles', 12)} Tier ${rank.level} · ${esc(rank.title)}</span>
            </div>
            <h1 style="font-size:clamp(1.5rem, 2.5vw, 2.05rem); margin:0 0 6px;">${getTimeGreeting()}, ${esc(st.profile.name.split(' ')[0])}</h1>
            <p style="font-size:0.9rem; color:var(--ink-muted); margin-bottom:12px;">${
              readiness.hasTarget
                ? `Target: <strong style="color:var(--ink);">${esc(company.company)}</strong> · ${esc(company.role)}`
                : 'Your personalized readiness cockpit — complete quick steps below to stand out to recruiters.'
            }</p>
            <div style="max-width:420px;">
              <div style="display:flex; justify-content:space-between; font-size:0.74rem; color:var(--ink-muted); font-weight:600;">
                <span>${rank.xp} XP · ${st.profile.streakDays}-Day Streak</span>
                <span>${rank.remainingXp > 0 ? `${rank.remainingXp} XP to ${rank.nextTitle}` : 'Max Rank Reached!'}</span>
              </div>
              <div class="cockpit-rank-bar"><div class="cockpit-rank-fill" style="width:${rank.pct}%;"></div></div>
            </div>
          </div>

          <div class="cockpit-ring-box">
            <div class="cockpit-ring-wrap">
              <svg viewBox="0 0 94 94" style="width:94px; height:94px; transform:rotate(-90deg);">
                <defs>
                  <linearGradient id="cockpitRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stop-color="#1d4ed8"/>
                    <stop offset="100%" stop-color="#0d9488"/>
                  </linearGradient>
                </defs>
                <circle cx="47" cy="47" r="38" fill="none" stroke="var(--border-strong)" stroke-width="8" stroke-opacity="0.45"/>
                <circle cx="47" cy="47" r="38" fill="none" stroke="url(#cockpitRingGrad)" stroke-width="8" stroke-linecap="round"
                  stroke-dasharray="${circumference.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}"
                  style="transition:stroke-dashoffset 0.6s cubic-bezier(0.22,1,0.36,1);"/>
              </svg>
              <div class="cockpit-ring-center">
                <span class="mono gradient-text" style="font-size:1.35rem; font-weight:800; line-height:1;">${displayedPct}%</span>
                <span style="font-size:0.62rem; color:var(--ink-muted); font-weight:700; text-transform:uppercase; margin-top:2px;">${simDelta > 0 ? 'Simulated' : readiness.hasTarget ? 'Readiness' : 'Profile'}</span>
              </div>
            </div>
            <div style="display:flex; flex-direction:column; gap:5px;">
              <div style="font-size:0.78rem; font-weight:700; color:var(--ink);">Verified Badges: <span style="color:var(--emerald);">${verifiedCount} / ${st.profile.skills.length}</span></div>
              <div style="font-size:0.78rem; color:var(--ink-muted);">Roadmap Tasks: <strong>${readiness.doneCount} / ${readiness.totalCount}</strong></div>
              <div style="display:flex; gap:6px; margin-top:4px; flex-wrap:wrap;">
                <button class="btn btn-primary btn-sm" style="padding:5px 10px; font-size:0.74rem;" onclick="AMPRIORA_STATE.setView('assessments')">${ico('award', 13)} Verify Skill</button>
                <button class="btn btn-outline btn-sm" style="padding:5px 10px; font-size:0.74rem;" onclick="AMPRIORA_STATE.setView('dream-track')">${readiness.hasTarget ? 'Goal' : 'Set Goal'}</button>
              </div>
            </div>
          </div>

          <div class="amp-mini-qr-pass">
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <span class="mono" style="font-size:0.67rem; color:#5eead4; font-weight:700; letter-spacing:0.06em;">LIVE QR PROOF PASS</span>
              <span class="pill" style="background:rgba(16,185,129,0.18); color:#6ee7b7; border-color:rgba(16,185,129,0.3); font-size:0.66rem; padding:2px 8px;">${verifiedCount} Verified</span>
            </div>
            <div style="font-weight:700; font-size:0.98rem;">${esc(st.profile.name || 'Student Builder')}</div>
            <div class="mono" style="font-size:0.7rem; color:rgba(203,213,225,0.78); overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">/u/${esc(slugHandle)} · Pitch: ${hasPitch ? 'Recorded ✓' : 'Auto-Preview'}</div>
            <button type="button" class="btn btn-lime btn-sm" style="width:100%; padding:6px 10px; font-size:0.75rem; margin-top:2px;" onclick="AMPRIORA_STATE.setView('portfolio')">
              ${ico('qr', 14)} Open Portfolio &amp; QR →
            </button>
          </div>
        </div>
      </div>

      <div class="card dash-journey-card">
        <div class="dash-journey-head">
          <div>
            <span class="pill pill-accent" style="margin-bottom:4px;">${ico('compass', 12)} Your 4-Step Guide</span>
            <h3 style="font-size:1.06rem; margin:2px 0 0;">${journeySteps.every((s) => s.done) ? 'All core steps complete — explore jobs & mock interviews!' : `Recommended Next Step: ${nextStep.title}`}</h3>
          </div>
          <button type="button" class="btn btn-primary btn-sm" onclick="AMPRIORA_STATE.setView('${nextStep.view}')">
            ${ico('zap', 14)} ${nextStep.cta} →
          </button>
        </div>
        <div class="dash-journey-steps">
          ${journeySteps
            .map((step) => {
              const isCurrent = !step.done && step === nextStep;
              return `
              <button type="button" class="dash-journey-step ${step.done ? 'is-done' : isCurrent ? 'is-current' : ''}" onclick="AMPRIORA_STATE.setView('${step.view}')">
                <span class="dash-journey-badge">${step.done ? ico('check', 14) : step.num}</span>
                <span style="min-width:0;">
                  <span style="display:block; font-weight:700; font-size:0.84rem; color:var(--ink);">${step.title}</span>
                  <span style="display:block; font-size:0.74rem; color:var(--ink-muted); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${esc(step.sub)}</span>
                </span>
              </button>
            `;
            })
            .join('')}
        </div>
      </div>

      ${
        st.profile.calibration && st.profile.calibration.diagnosis_summary
          ? `<div class="card" style="margin-bottom:20px; padding:12px 18px; border-left:4px solid var(--accent); display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap;">
              <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap; flex:1; min-width:220px;">
                <span class="pill pill-accent">${ico('sparkles', 12)} Focus Plan · ${Number(st.profile.calibration.weekly_hours || st.profile.weeklyStudyHours || 10)}h/wk</span>
                ${(st.profile.calibration.strengths || []).slice(0, 2).map((s) => `<span class="pill pill-lime">Strong: ${esc(s)}</span>`).join('')}
                ${(st.profile.calibration.priority_gaps || []).slice(0, 2).map((g) => `<span class="pill" style="background:rgba(244,63,94,0.12); color:var(--coral);">Focus: ${esc(g)}</span>`).join('')}
              </div>
              <button class="btn btn-outline btn-sm" onclick="AMPRIORA_UI.goCalibration()">Update Answers</button>
            </div>`
          : !st.profile.calibrationCompleted
          ? `<div class="card" style="margin-bottom:20px; padding:14px 18px; border:1px dashed var(--accent); display:flex; justify-content:space-between; align-items:center; gap:14px; flex-wrap:wrap;">
              <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
                <span class="pill pill-lime">${ico('compass', 12)} Quick Setup Recommended</span>
                <span style="font-size:0.86rem; color:var(--ink-muted);">Answer 5 quick questions so AMPRIORA personalizes your roadmap.</span>
              </div>
              <button class="btn btn-primary btn-sm" onclick="AMPRIORA_UI.goCalibration()">Answer Setup Questions →</button>
            </div>`
          : ''
      }

      <div class="bento-asymmetric" style="margin-bottom:22px; align-items:stretch;">
        <div class="card" style="display:flex; flex-direction:column; gap:18px;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:16px; flex-wrap:wrap;">
            <div>
              <span class="pill pill-accent">Interactive Skill Radar &amp; Simulator</span>
              <h2 style="font-size:1.35rem; margin-top:8px;">${
                readiness.hasTarget
                  ? `${esc(company.company)} Fit: ${displayedPct}%${simDelta > 0 ? ` (+${simDelta}% Simulated)` : ''}`
                  : `Skill Graph Overview (${st.profile.skills.length} Skills)`
              }</h2>
            </div>
            <div class="tab-strip" style="margin-bottom:0;">
              <button class="tab-btn ${dashTab === 'gaps' ? 'active' : ''}" onclick="AMPRIORA_UI.setDashTab('gaps')">Radar &amp; Gaps</button>
              <button class="tab-btn ${dashTab === 'courses' ? 'active' : ''}" onclick="AMPRIORA_UI.setDashTab('courses')">Courses</button>
              <button class="tab-btn ${dashTab === 'streak' ? 'active' : ''}" onclick="AMPRIORA_UI.setDashTab('streak')">7-Day Streak</button>
            </div>
          </div>

          ${
            dashTab === 'gaps'
              ? `
            <div class="grid-2" style="gap:18px; align-items:center;">
              ${_renderSkillRadarSvg(radarAxes)}
              <div style="display:flex; flex-direction:column; gap:12px;">
                ${
                  readiness.hasTarget
                    ? readiness.gaps
                        .slice(0, 3)
                        .map(
                          (g) => `
                  <div>
                    <div style="display:flex; justify-content:space-between; font-size:0.84rem; margin-bottom:5px;">
                      <strong>${esc(g.name)}</strong>
                      <span class="mono" style="color:${g.delta > 12 ? 'var(--coral)' : 'var(--ink-muted)'};">${g.current}% / ${g.target}%</span>
                    </div>
                    <div class="progress-track">
                      <div class="progress-fill" style="width:${Math.min(100, Math.round((g.current / g.target) * 100))}%"></div>
                    </div>
                  </div>
                `
                        )
                        .join('')
                    : `<div style="padding:14px; border-radius:12px; background:var(--bg-subtle); border:1px dashed var(--border-strong);">
                        <strong style="font-size:0.9rem;">No Career Goal Selected Yet</strong>
                        <p style="font-size:0.8rem; color:var(--ink-muted); margin:6px 0 10px;">Select a target role to benchmark your ${st.profile.skills.length} skills against real job criteria.</p>
                        <button class="btn btn-primary btn-sm" onclick="AMPRIORA_STATE.setView('dream-track')">Set Career Goal →</button>
                      </div>`
                }

                <div style="padding:12px 13px; border-radius:12px; background:var(--bg-subtle); border:1px solid var(--border);">
                  <div style="font-size:0.75rem; font-weight:700; color:var(--accent); text-transform:uppercase; letter-spacing:0.04em;">What-If Readiness Simulator</div>
                  <div class="sim-toggle-row">
                    <button type="button" class="sim-toggle-pill ${dashSimBoosts.verifyTop ? 'is-active' : ''}" onclick="AMPRIORA_UI.toggleDashSim('verifyTop')">
                      ${dashSimBoosts.verifyTop ? '✓ ' : '+ '}Verify Top Skill (+9%)
                    </button>
                    <button type="button" class="sim-toggle-pill ${dashSimBoosts.miniProject ? 'is-active' : ''}" onclick="AMPRIORA_UI.toggleDashSim('miniProject')">
                      ${dashSimBoosts.miniProject ? '✓ ' : '+ '}48h Mini Project (+7%)
                    </button>
                    <button type="button" class="sim-toggle-pill ${dashSimBoosts.roadmapHalf ? 'is-active' : ''}" onclick="AMPRIORA_UI.toggleDashSim('roadmapHalf')">
                      ${dashSimBoosts.roadmapHalf ? '✓ ' : '+ '}Roadmap Sprint (+10%)
                    </button>
                  </div>
                </div>
              </div>
            </div>
          `
              : dashTab === 'courses'
              ? `
            <div style="display:flex; flex-direction:column; gap:10px;">
              ${tailoredCourses
                .map(
                  (c) => `
                <div style="display:flex; justify-content:space-between; align-items:center; gap:12px; padding:12px 14px; border-radius:12px; background:var(--bg-subtle); border:1px solid var(--border);">
                  <div>
                    <div style="font-weight:700; font-size:0.9rem;">${esc(c.title)}</div>
                    <div style="font-size:0.8rem; color:var(--ink-muted);">${esc(c.provider)} · ${esc(c.duration)} · Boosts <strong>${esc(c.matchesSkill)}</strong></div>
                  </div>
                  <button class="btn btn-outline btn-sm" onclick="AMPRIORA_UI.completeCourseBoost('${esc(c.matchesSkill)}', '${esc(c.title)}')">Log +6%</button>
                </div>
              `
                )
                .join('')}
            </div>
          `
              : `
            <div>
              <div class="streak-bar" style="margin-bottom:14px;">
                ${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
                  .map(
                    (day, i) => `
                  <div class="streak-day ${i < 6 ? 'active' : ''}">
                    <div>${day}</div>
                    <div class="mono" style="margin-top:4px;">${i < 6 ? '✓' : 'Today'}</div>
                  </div>
                `
                  )
                  .join('')}
              </div>
              <p style="font-size:0.86rem; color:var(--ink-muted);">Consistent daily progress compounds into interview readiness. Complete a roadmap milestone or speaking drill today to keep your ${st.profile.streakDays}-day streak alive.</p>
            </div>
          `
          }

          <div style="display:flex; justify-content:space-between; align-items:center; padding-top:12px; margin-top:auto; border-top:1px solid var(--border);">
            <span style="font-size:0.86rem; color:var(--ink-muted);">Next focus: <strong>${esc(readiness.gaps[0]?.name || 'System Design')}</strong></span>
            <button class="btn btn-primary btn-sm" onclick="AMPRIORA_STATE.setView('dream-track')">View Career Goal &amp; Tests →</button>
          </div>
        </div>

        <div class="card daily-edge-card" style="display:flex; flex-direction:column; gap:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
            <span class="pill pill-lime">${ico('sparkles', 12)} Question of the Day · ${esc(dailyQ.sector)}</span>
            <span class="mono" style="font-size:0.74rem; color:var(--emerald); font-weight:700;">${dailyDone ? `+${dailyDone.xpAward} XP Earned ✓` : '+25 XP'}</span>
          </div>
          <div style="font-weight:700; font-size:0.94rem; line-height:1.45;">${esc(dailyQ.q)}</div>
          <div style="display:flex; flex-direction:column; gap:7px;">
            ${dailyQ.opts
              .map((opt, idx) => {
                let cls = 'daily-opt-btn';
                if (dailyDone) {
                  if (idx === dailyQ.ans) cls += ' is-correct';
                  else if (idx === dailyDone.pickedIdx) cls += ' is-wrong';
                }
                return `<button type="button" class="${cls}" ${dailyDone ? 'disabled' : ''} onclick="AMPRIORA_UI.answerDailyChallenge('${dailyQ.dateKey}', ${idx}, ${dailyQ.ans})">${String.fromCharCode(65 + idx)}. ${esc(opt)}</button>`;
              })
              .join('')}
          </div>
          ${
            dailyDone
              ? `<div style="padding:10px 12px; border-radius:10px; background:var(--bg-subtle); font-size:0.8rem; color:var(--ink-muted); margin-top:auto;">
                  <strong style="color:${dailyDone.isCorrect ? 'var(--emerald)' : 'var(--amber)'};">${dailyDone.isCorrect ? 'Spot on!' : 'Good try!'}</strong> ${esc(dailyQ.explain)}
                </div>`
              : `<div style="font-size:0.76rem; color:var(--ink-faint); margin-top:auto;">Solve 1 role-specific question daily to sharpen speed &amp; earn XP.</div>`
          }
        </div>
      </div>

      ${(() => {
        const assignedTasks = st.mentorData?.assignments || [];
        const mySessions = st.studentSessions || [];
        const mentorsDir = st.mentorsDirectory || [];
        return `
          <div class="grid-2" style="gap:20px; align-items:stretch;">
            <div class="card" style="display:flex; flex-direction:column; gap:14px;">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                <div>
                  <span class="pill pill-accent">${ico('briefcase', 12)} Jobs, Internships &amp; Hackathons</span>
                  <h3 style="font-size:1.12rem; margin-top:6px;">Top Matched Openings</h3>
                </div>
                <button class="btn btn-ghost btn-sm" onclick="AMPRIORA_STATE.setView('opportunities')">View All →</button>
              </div>
              ${
                topOpps.length === 0
                  ? `<div style="padding:16px; border-radius:14px; background:var(--bg-subtle); border:1px dashed var(--border-strong); text-align:center; margin:auto 0;">
                      <div style="font-weight:700; margin-bottom:4px;">No company openings posted yet</div>
                      <div style="font-size:0.82rem; color:var(--ink-muted); margin-bottom:10px;">Verified company &amp; mentor openings will appear here once published.</div>
                      <div style="display:flex; gap:8px; justify-content:center; flex-wrap:wrap;">
                        <button class="btn btn-outline btn-sm" onclick="AMPRIORA_CAREER.setOppTab('teams'); AMPRIORA_STATE.setView('opportunities')">Find Teammates →</button>
                        <button class="btn btn-outline btn-sm" onclick="AMPRIORA_STATE.setView('dream-track')">Career Goal →</button>
                      </div>
                    </div>`
                  : `<div style="display:flex; flex-direction:column; gap:10px;">
                      ${topOpps
                        .map(
                          (o) => `
                        <div style="padding:12px 14px; border-radius:12px; background:var(--bg-subtle); border:1px solid var(--border); display:flex; justify-content:space-between; align-items:center; gap:12px;">
                          <div style="min-width:0;">
                            <div style="font-weight:700; font-size:0.92rem; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${esc(o.title)}</div>
                            <div style="font-size:0.8rem; color:var(--ink-muted); margin-top:2px;">${esc(o.org)} · ${esc(o.stipend)}</div>
                          </div>
                          <div style="text-align:right; flex-shrink:0;">
                            <span class="pill pill-emerald" style="font-size:0.72rem;">${o.match}% Match</span>
                            <div class="mono" style="font-size:0.7rem; color:var(--ink-faint); margin-top:3px;">${esc(o.deadline)}</div>
                          </div>
                        </div>
                      `
                        )
                        .join('')}
                    </div>`
              }
              <div style="margin-top:auto; padding-top:10px; border-top:1px solid var(--border); display:flex; justify-content:space-between; align-items:center; gap:8px;">
                <span style="font-size:0.8rem; color:var(--ink-muted); overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">Latest: ${esc(st.activityLog[0]?.text || 'Active today')}</span>
                <button class="btn btn-lime btn-sm" style="flex-shrink:0;" onclick="AMPRIORA_STATE.setView('portfolio')">Digital Portfolio</button>
              </div>
            </div>

            <div class="card" style="display:flex; flex-direction:column; gap:12px;">
              <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                <div>
                  <span class="pill pill-lime">${ico('users', 12)} Mentorship &amp; Guidance</span>
                  <h3 style="font-size:1.12rem; margin-top:6px;">Preferred Mentor${assignedTasks.length ? ` · ${assignedTasks.length} Task${assignedTasks.length === 1 ? '' : 's'}` : ''}</h3>
                </div>
                ${
                  mentorsDir.length
                    ? `<button type="button" class="btn btn-primary btn-sm" onclick="AMPRIORA_UI.openBookMentorSessionModal()">${mySessions.length ? 'Change Mentor' : '+ Choose Mentor'}</button>`
                    : `<button type="button" class="btn btn-outline btn-sm" onclick="AMPRIORA_STATE.setView('bridge')">AMPRIORA Bridge →</button>`
                }
              </div>
              ${
                mySessions.length
                  ? mySessions.slice(0, 2).map((ms) => `
                    <div style="padding:12px 14px; border-radius:12px; background:var(--bg-subtle); border:1px solid var(--border);">
                      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                        <span class="pill ${ms.status === 'Completed' ? 'pill-emerald' : ms.status === 'Confirmed' ? 'pill-accent' : 'pill-amber'}" style="font-size:0.68rem;">${esc(ms.status === 'Pending' ? 'Awaiting Mentor Time' : ms.status)}</span>
                        <span class="mono" style="font-size:0.74rem; color:var(--ink-faint);">${esc(ms.time || 'Arranged by Mentor')}</span>
                      </div>
                      <div style="font-weight:700; font-size:0.88rem; margin-top:4px;">${esc(ms.topic)}</div>
                      <div style="font-size:0.78rem; color:var(--ink-muted);">Mentor: ${esc(ms.mentorName)}${ms.mode && ms.status !== 'Pending' ? ` · ${esc(ms.mode)}` : ''}</div>
                      ${
                        ms.status === 'Confirmed' || ms.status === 'Upcoming'
                          ? `<div style="margin-top:8px; display:flex; gap:8px; flex-wrap:wrap;">
                              <button type="button" class="btn btn-primary btn-sm" onclick="AMPRIORA_BRIDGE.openBridgeLobbyWithRoom('${esc(ms.id)}')">🎥 Join AMPRIORA Bridge</button>
                              <button type="button" class="btn btn-outline btn-sm" onclick="AMPRIORA_BRIDGE.copyMeetingLink('${esc(ms.id)}')">📋 Copy Link</button>
                            </div>`
                          : ''
                      }
                    </div>
                  `).join('')
                  : `<div style="padding:14px; border-radius:12px; background:var(--bg-subtle); border:1px dashed var(--border-strong); font-size:0.84rem; color:var(--ink-muted);">
                      ${mentorsDir.length ? `${mentorsDir.length} verified mentor(s) available — choose who you want. Your mentor will arrange session timing and share the call link.` : 'Choose a mentor once verified mentors are listed to receive tailored 1-on-1 feedback.'}
                    </div>`
              }
              ${
                assignedTasks.length
                  ? `<div style="display:flex; flex-direction:column; gap:8px; margin-top:4px;">
                      <div style="font-size:0.76rem; font-weight:700; text-transform:uppercase; letter-spacing:0.04em; color:var(--ink-muted);">Mentor Tasks</div>
                      ${assignedTasks.slice(0, 2).map((a) => `
                        <div style="padding:10px 12px; border-radius:10px; background:var(--bg-subtle); border:1px solid var(--border); display:flex; justify-content:space-between; align-items:center; gap:8px;">
                          <div style="min-width:0;">
                            <strong style="font-size:0.84rem; display:block; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${esc(a.title)}</strong>
                            <span style="font-size:0.74rem; color:var(--ink-muted);">Due: ${esc(a.dueDate)}</span>
                          </div>
                          <button type="button" class="btn btn-outline btn-sm" style="flex-shrink:0;" onclick="AMPRIORA_STATE.toggleMentorAssignment('${esc(a.id)}'); AMPRIORA_UI.toast('Task status updated!');">
                            ${a.status === 'Completed' ? 'Done ✓' : 'Mark Done'}
                          </button>
                        </div>
                      `).join('')}
                    </div>`
                  : ''
              }
              <div style="margin-top:auto; padding-top:10px; border-top:1px solid var(--border); display:flex; justify-content:space-between; align-items:center;">
                <span style="font-size:0.78rem; color:var(--ink-muted);">Video calls live in sidebar → <strong>AMPRIORA Bridge</strong></span>
                <button type="button" class="btn btn-ghost btn-sm" onclick="AMPRIORA_STATE.setView('bridge')">Open Bridge →</button>
              </div>
            </div>
          </div>
        `;
      })()}
    `;
  }

  function completeCourseBoost(skillName, courseTitle) {
    S.addSkill(skillName, Math.min(96, S.getSkillLevel(skillName) + 6), 'Course');
    S.get().activityLog.unshift({ text: `Completed ${courseTitle}`, time: 'Just now', type: 'roadmap' });
    S.notify();
    toast(`+6% boost applied to ${skillName}!`);
  }

  /* ---------------- AI COACH MARKDOWN FORMATTER ---------------- */
  function _formatInlineMarkdown(escapedText) {
    const codeTokens = [];
    let out = String(escapedText || '').replace(/`([^`\n]+)`/g, (_, code) => {
      const idx = codeTokens.length;
      codeTokens.push(`<code class="ai-md-code">${code}</code>`);
      return `\u0000CODE${idx}\u0000`;
    });
    out = out
      .replace(/&lt;br\s*\/?&gt;/gi, '<br>')
      .replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
      .replace(/__([^_\n]+)__/g, '<strong>$1</strong>')
      .replace(/(^|[^\w*])\*([^*\n]+)\*(?!\*)/g, '$1<em>$2</em>');
    return out.replace(/\u0000CODE(\d+)\u0000/g, (_, idx) => codeTokens[Number(idx)] || '');
  }

  function formatAICoachMarkdown(rawText) {
    const normalized = String(rawText ?? '').replace(/\r\n?/g, '\n').trim();
    if (!normalized) return '';

    const codeBlocks = [];
    const withPlaceholders = normalized.replace(/```([a-zA-Z0-9_+-]*)\n?([\s\S]*?)```/g, (_, lang, code) => {
      const idx = codeBlocks.length;
      const cleanLang = esc((lang || 'code').trim());
      const cleanCode = esc(code.replace(/\n$/, ''));
      codeBlocks.push(
        `<div class="ai-md-pre-wrap"><div class="ai-md-pre-bar"><span>${cleanLang}</span><button type="button" class="ai-coach-copy-btn" data-copy-code="1">Copy code</button></div><pre class="ai-md-pre"><code>${cleanCode}</code></pre></div>`
      );
      return `\n\u0000BLOCK${idx}\u0000\n`;
    });

    const lines = withPlaceholders.split('\n');
    const html = [];
    let i = 0;

    const isTableSep = (line) => /^\s*\|?(\s*:?-{2,}:?\s*\|)+\s*:?-{2,}:?\s*\|?\s*$/.test(line);
    const parseCells = (line) => {
      let s = line.trim();
      if (s.startsWith('|')) s = s.slice(1);
      if (s.endsWith('|')) s = s.slice(0, -1);
      return s.split('|').map((c) => c.trim());
    };
    const isUlLine = (line) => /^\s*[-*•]\s+/.test(line);
    const isOlLine = (line) => /^\s*\d+[.)]\s+/.test(line);
    const isHeadingLine = (line) => /^\s*#{1,4}\s+/.test(line);
    const isHrLine = (line) => /^\s*([-*_])\1{2,}\s*$/.test(line);
    const isQuoteLine = (line) => /^\s*>\s?/.test(line);

    while (i < lines.length) {
      const line = lines[i];
      const trimmed = line.trim();

      if (!trimmed) {
        i += 1;
        continue;
      }

      const blockMatch = trimmed.match(/^\u0000BLOCK(\d+)\u0000$/);
      if (blockMatch) {
        html.push(codeBlocks[Number(blockMatch[1])] || '');
        i += 1;
        continue;
      }

      if (isHrLine(trimmed)) {
        html.push('<hr class="ai-md-hr" />');
        i += 1;
        continue;
      }

      if (isHeadingLine(line)) {
        const m = line.match(/^\s*(#{1,4})\s+(.*)$/);
        const level = m ? m[1].length : 3;
        const content = _formatInlineMarkdown(esc(m ? m[2] : trimmed));
        html.push(level <= 3 ? `<h4 class="ai-md-h">${content}</h4>` : `<h5 class="ai-md-h5">${content}</h5>`);
        i += 1;
        continue;
      }

      // Markdown table: header row + separator row + 1+ body rows
      if (line.includes('|') && i + 1 < lines.length && isTableSep(lines[i + 1])) {
        const headers = parseCells(line);
        i += 2;
        const bodyRows = [];
        while (i < lines.length && lines[i].trim() && lines[i].includes('|') && !isTableSep(lines[i])) {
          bodyRows.push(parseCells(lines[i]));
          i += 1;
        }
        const thead = `<thead><tr>${headers.map((h) => `<th>${_formatInlineMarkdown(esc(h))}</th>`).join('')}</tr></thead>`;
        const tbody = bodyRows.length
          ? `<tbody>${bodyRows
              .map(
                (row) =>
                  `<tr>${headers
                    .map((_, colIdx) => `<td>${_formatInlineMarkdown(esc(row[colIdx] || ''))}</td>`)
                    .join('')}</tr>`
              )
              .join('')}</tbody>`
          : '';
        html.push(`<div class="ai-md-table-wrap"><table class="ai-md-table">${thead}${tbody}</table></div>`);
        continue;
      }

      if (isQuoteLine(line)) {
        const qLines = [];
        while (i < lines.length && isQuoteLine(lines[i])) {
          qLines.push(_formatInlineMarkdown(esc(lines[i].replace(/^\s*>\s?/, ''))));
          i += 1;
        }
        html.push(`<blockquote class="ai-md-quote">${qLines.join('<br>')}</blockquote>`);
        continue;
      }

      if (isUlLine(line)) {
        const items = [];
        while (i < lines.length && isUlLine(lines[i])) {
          items.push(`<li>${_formatInlineMarkdown(esc(lines[i].replace(/^\s*[-*•]\s+/, '')))}</li>`);
          i += 1;
        }
        html.push(`<ul class="ai-md-list">${items.join('')}</ul>`);
        continue;
      }

      if (isOlLine(line)) {
        const items = [];
        while (i < lines.length && isOlLine(lines[i])) {
          items.push(`<li>${_formatInlineMarkdown(esc(lines[i].replace(/^\s*\d+[.)]\s+/, '')))}</li>`);
          i += 1;
        }
        html.push(`<ol class="ai-md-list">${items.join('')}</ol>`);
        continue;
      }

      const pLines = [];
      while (
        i < lines.length &&
        lines[i].trim() &&
        !/^\u0000BLOCK\d+\u0000$/.test(lines[i].trim()) &&
        !isHeadingLine(lines[i]) &&
        !isHrLine(lines[i]) &&
        !isQuoteLine(lines[i]) &&
        !isUlLine(lines[i]) &&
        !isOlLine(lines[i]) &&
        !(lines[i].includes('|') && i + 1 < lines.length && isTableSep(lines[i + 1]))
      ) {
        pLines.push(_formatInlineMarkdown(esc(lines[i].trim())));
        i += 1;
      }
      if (pLines.length) {
        html.push(`<p class="ai-md-p">${pLines.join('<br>')}</p>`);
      }
    }

    return `<div class="ai-md-body">${html.join('')}</div>`;
  }

  /* ---------------- COMMAND PALETTE (Ctrl+K) ---------------- */
  function _formatLocalDateTime(date = new Date()) {
    try {
      return date.toLocaleString(undefined, {
        weekday: 'long',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit'
      });
    } catch (_) {
      return date.toString();
    }
  }

  function _isGeneralChatPrompt(prompt) {
    const low = String(prompt || '').trim().toLowerCase();
    const stripped = low.replace(/[!?.,'"`]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (!stripped) return false;
    if (/^(hi+|hello+|hey+|heyy+|hiya|yo|namaste|good morning|good afternoon|good evening|gm|ge|how are you|how r u|whats up|what's up|sup)(\s+(there|ai|coach|guide|ampriora|bro|mate))?$/.test(stripped)) {
      return true;
    }
    if (/^(thanks|thank you|thx|ty|ok|okay|cool|nice|great|bye|goodbye)(\s+.*)?$/.test(stripped) && stripped.split(' ').length <= 4) {
      return true;
    }
    if (/\b(what('?s| is)?\s+(the\s+)?(current\s+)?time|time\s+now|current\s+time|tell\s+me\s+the\s+time|today'?s?\s+date|what\s+(day|date)\s+is\s+(it|today))\b/.test(low)) {
      return true;
    }
    return false;
  }

  function _getAIUserScopeKey(st = S.get()) {
    if (!st?.isAuthenticated) return 'guest:visitor';
    const { role, name } = _getActiveRoleProfile(st);
    const email =
      role === 'admin'
        ? st.adminProfile?.email
        : role === 'recruiter'
        ? st.recruiterProfile?.email
        : role === 'mentor'
        ? st.mentorProfile?.email
        : st.profile?.email;
    const uid =
      role === 'recruiter'
        ? st.recruiterProfile?.userId
        : role === 'student'
        ? st.profile?.userId
        : '';
    const rawId = `${role}:${uid || ''}:${String(email || name || 'user').trim().toLowerCase()}`;
    return rawId.replace(/[^a-z0-9:._@-]+/g, '_');
  }

  const _HINGLISH_WORDS = new Set([
    'kaise', 'kaisa', 'kaisi', 'kya', 'kyu', 'kyon', 'kyunki', 'batao', 'btao', 'bataye',
    'bataiye', 'batana', 'samjhao', 'smjhao', 'samjha', 'mujhe', 'mujhko', 'mera', 'meri',
    'hamara', 'aap', 'aapka', 'aapki', 'aapko', 'tum', 'tumhara', 'bhai', 'yaar',
    'dost', 'madad', 'sahayata', 'chahiye', 'chahta', 'chahti', 'kaunsa', 'kaunsi', 'kahan',
    'kaha', 'kidhar', 'kab', 'kitna', 'kitne', 'kitni', 'kaun', 'kisko', 'kiske', 'namaste',
    'namaskar', 'pranam', 'shukriya', 'dhanyawad', 'theek', 'thik', 'achha', 'accha',
    'bahut', 'bohot', 'zyada', 'jyada', 'nahi', 'nhi', 'haan', 'hanji', 'haanji', 'karo',
    'kro', 'karein', 'karu', 'karna', 'karni', 'karne', 'sikhao', 'sikhna', 'seekhna',
    'seekho', 'padhao', 'padhna', 'bhejo', 'bhejna', 'kholein', 'kholo', 'kholna', 'dekho',
    'dekhna', 'dekhein', 'dikhaye', 'dikhao', 'likho', 'likhna', 'bolo', 'bolna', 'sunao',
    'pucho', 'poocho', 'poochiye', 'mein', 'hai', 'hain', 'hoon', 'hoga', 'hogi', 'honge',
    'wala', 'wali', 'wale', 'abhi', 'aaj', 'pehle', 'jaldi', 'aasaan', 'asaan', 'mushkil',
    'zaroor', 'zaruri', 'bilkul', 'matlab', 'tarika', 'tareeka', 'jankari', 'jaankari',
    'sujhav', 'naukri', 'taiyari', 'taiyaari', 'shuruat', 'hinglish'
  ]);

  function _detectPromptLanguage(prompt = '') {
    const text = String(prompt || '');
    if (/[\u0900-\u097F]/.test(text)) return 'hi';
    const low = text.toLowerCase();
    if (/\b(in\s+hindi|in\s+hinglish|hindi\s+me|hindi\s+mein|hindi\s+language|reply\s+in\s+hindi|hinglish\s+mein|hinglish\s+me)\b/i.test(low)) {
      return 'hi';
    }
    const tokens = low.match(/[a-z]+/g) || [];
    return tokens.some((tok) => _HINGLISH_WORDS.has(tok)) ? 'hi' : 'en';
  }

  function _aiStorageKey(type, st = S.get()) {
    return `ampriora_ai_hist_v1:${_getAIUserScopeKey(st)}:${type === 'guide' ? 'guide' : 'coach'}`;
  }

  function _loadAIHistoryList(type, st = S.get()) {
    const key = _aiStorageKey(type, st);
    let localItems = [];
    try {
      const parsed = JSON.parse(localStorage.getItem(key) || '[]');
      if (Array.isArray(parsed)) localItems = parsed;
    } catch (_) {}
    const remote = aiRemoteHistoryCache[type]?.scope === _getAIUserScopeKey(st)
      ? aiRemoteHistoryCache[type].items || []
      : [];
    if (!remote.length) return localItems;
    const byId = new Map();
    [...localItems, ...remote].forEach((item) => {
      if (!item || !item.session_id) return;
      const prev = byId.get(item.session_id);
      if (!prev || String(item.updated_at || '') >= String(prev.updated_at || '')) {
        byId.set(item.session_id, item);
      }
    });
    return Array.from(byId.values())
      .sort((a, b) => String(b.updated_at || '').localeCompare(String(a.updated_at || '')))
      .slice(0, 30);
  }

  function _writeLocalAIHistory(type, items, st = S.get()) {
    try { localStorage.setItem(_aiStorageKey(type, st), JSON.stringify((items || []).slice(0, 30))); } catch (_) {}
  }

  function _saveAIHistorySession(type, session, st = S.get()) {
    if (!session || !session.session_id || !Array.isArray(session.messages) || !session.messages.length) return;
    const cleanType = type === 'guide' ? 'guide' : 'coach';
    const firstUserMsg = session.messages.find((m) => m.role === 'user')?.content || 'New Chat';
    const cleanSession = {
      session_id: String(session.session_id),
      assistant_type: cleanType,
      title: String(session.title || firstUserMsg).trim().slice(0, 90),
      language: session.language === 'hi' ? 'hi' : 'en',
      messages: session.messages.slice(-40),
      updated_at: new Date().toISOString()
    };
    const existing = _loadAIHistoryList(cleanType, st).filter((s) => s.session_id !== cleanSession.session_id);
    const updated = [cleanSession, ...existing].slice(0, 30);
    _writeLocalAIHistory(cleanType, updated, st);
    if (aiRemoteHistoryCache[cleanType]?.scope === _getAIUserScopeKey(st)) {
      aiRemoteHistoryCache[cleanType].items = updated;
    }
    try {
      const hasToken = typeof localStorage !== 'undefined' && Boolean(localStorage.getItem('ampriora_api_token'));
      if (hasToken && st?.isAuthenticated && typeof S.saveAIHistorySession === 'function') {
        S.saveAIHistorySession(cleanSession);
      }
    } catch (_) {}
  }

  function _deleteAIHistorySession(type, sessionId, st = S.get()) {
    const cleanType = type === 'guide' ? 'guide' : 'coach';
    const remaining = _loadAIHistoryList(cleanType, st).filter((s) => s.session_id !== sessionId);
    _writeLocalAIHistory(cleanType, remaining, st);
    if (aiRemoteHistoryCache[cleanType]?.scope === _getAIUserScopeKey(st)) {
      aiRemoteHistoryCache[cleanType].items = remaining;
    }
    try {
      const hasToken = typeof localStorage !== 'undefined' && Boolean(localStorage.getItem('ampriora_api_token'));
      if (hasToken && st?.isAuthenticated && typeof S.deleteAIHistorySession === 'function') {
        S.deleteAIHistorySession(sessionId);
      }
    } catch (_) {}
  }

  function _hydrateAIHistoryFromServer(type, st = S.get(), onLoaded = null) {
    const cleanType = type === 'guide' ? 'guide' : 'coach';
    const scope = _getAIUserScopeKey(st);
    try {
      const hasToken = typeof localStorage !== 'undefined' && Boolean(localStorage.getItem('ampriora_api_token'));
      if (!hasToken || !st?.isAuthenticated || typeof S.fetchAIHistory !== 'function') return;
      if (aiRemoteHistoryCache[cleanType]?.scope === scope && aiRemoteHistoryCache[cleanType]?.loading) return;
      aiRemoteHistoryCache[cleanType] = {
        scope,
        loading: true,
        items: aiRemoteHistoryCache[cleanType]?.scope === scope ? aiRemoteHistoryCache[cleanType].items || [] : []
      };
      S.fetchAIHistory(cleanType).then((res) => {
        if (scope !== _getAIUserScopeKey(S.get())) return;
        const remoteItems = Array.isArray(res?.items) ? res.items : [];
        aiRemoteHistoryCache[cleanType] = { scope, loading: false, items: remoteItems };
        const merged = _loadAIHistoryList(cleanType, S.get());
        _writeLocalAIHistory(cleanType, merged, S.get());
        if (typeof onLoaded === 'function') onLoaded();
      }).catch(() => {
        if (aiRemoteHistoryCache[cleanType]) aiRemoteHistoryCache[cleanType].loading = false;
      });
    } catch (_) {}
  }

  function _formatHistoryTime(iso) {
    if (!iso) return 'Recent';
    try {
      const d = new Date(iso.replace(' ', 'T'));
      if (Number.isNaN(d.getTime())) return String(iso).slice(0, 16);
      return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    } catch (_) {
      return String(iso).slice(0, 16);
    }
  }

  function _renderHistoryDrawerHtml({ list, activeSessionId, userLabel, listId, newBtnId }) {
    return `
      <div class="ai-history-head">
        <strong style="font-size:0.84rem; color:var(--ink);">Saved Chat History</strong>
        <button type="button" id="${newBtnId}" class="btn btn-primary btn-sm" style="padding:3px 9px; font-size:0.71rem;">+ New</button>
      </div>
      <div class="ai-history-scope-note">
        🔒 Private to <strong>${esc(userLabel)}</strong>
      </div>
      <div id="${listId}" class="ai-history-list">
        ${
          !list.length
            ? `<div style="font-size:0.77rem; color:var(--ink-muted); padding:14px 8px; text-align:center; border:1px dashed var(--border); border-radius:10px;">
                No saved chats yet. Ask anything in English or Hinglish to start your personal history.
              </div>`
            : list
                .map((s) => {
                  const activeCls = s.session_id === activeSessionId ? 'is-active' : '';
                  const msgCount = Array.isArray(s.messages) ? Math.ceil(s.messages.length / 2) : 1;
                  return `
                    <div class="ai-history-item ${activeCls}" data-hist-load="${esc(s.session_id)}">
                      <div style="min-width:0; flex:1;">
                        <div class="ai-history-item-title">${esc(s.title || 'Chat')}</div>
                        <div class="ai-history-item-meta">
                          <span>${esc(_formatHistoryTime(s.updated_at))}</span>
                          <span>· ${msgCount} Q&amp;A</span>
                        </div>
                      </div>
                      <button type="button" class="ai-history-del" data-hist-del="${esc(s.session_id)}" title="Delete">🗑</button>
                    </div>
                  `;
                })
                .join('')
        }
      </div>
    `;
  }

  function _toggleVoiceInput(inputId, btnId, lang = 'en') {
    if (typeof window === 'undefined') return;
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      toast(lang === 'hi' ? 'Is browser mein voice typing supported nahi hai.' : 'Voice input is not supported in this browser.');
      return;
    }
    const btn = document.getElementById(btnId);
    if (activeSpeechRecognition) {
      try { activeSpeechRecognition.stop(); } catch (_) {}
      activeSpeechRecognition = null;
      if (btn) btn.classList.remove('is-listening');
      return;
    }
    const rec = new SR();
    rec.lang = 'en-IN';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    activeSpeechRecognition = rec;
    if (btn) btn.classList.add('is-listening');
    rec.onresult = (ev) => {
      const spoken = ev?.results?.[0]?.[0]?.transcript || '';
      const el = document.getElementById(inputId);
      if (el && spoken) {
        el.value = el.value ? `${el.value.trim()} ${spoken}` : spoken;
        el.focus();
      }
    };
    rec.onerror = () => {
      if (btn) btn.classList.remove('is-listening');
      activeSpeechRecognition = null;
    };
    rec.onend = () => {
      if (btn) btn.classList.remove('is-listening');
      activeSpeechRecognition = null;
    };
    try {
      rec.start();
    } catch (_) {
      activeSpeechRecognition = null;
      if (btn) btn.classList.remove('is-listening');
    }
  }

  function _speakAIText(rawText, lang = 'en') {
    if (typeof window === 'undefined' || !window.speechSynthesis || typeof SpeechSynthesisUtterance === 'undefined') {
      toast(lang === 'hi' ? 'Is browser mein voice playback available nahi hai.' : 'Speech playback is not available in this browser.');
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const clean = String(rawText || '')
        .replace(/\[\[NAV:[^\]]+\]\]/g, '')
        .replace(/```[\s\S]*?```/g, ' code snippet ')
        .replace(/[#*_`>|]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 1200);
      if (!clean) return;
      const utt = new SpeechSynthesisUtterance(clean);
      const hasDevanagari = /[\u0900-\u097F]/.test(clean);
      utt.lang = hasDevanagari ? 'hi-IN' : 'en-IN';
      utt.rate = 0.98;
      window.speechSynthesis.speak(utt);
    } catch (_) {}
  }

  function _buildGeneralAssistantReply(prompt, st, isSiteGuide = false, lang = 'en') {
    const low = String(prompt || '').trim().toLowerCase();
    const stripped = low.replace(/[!?.,'"`।]+/g, ' ').replace(/\s+/g, ' ').trim();
    const { role, name } = _getActiveRoleProfile(st);
    const firstName = st?.isAuthenticated && name ? String(name).trim().split(/\s+/)[0] : '';
    const hiName = firstName ? ` ${firstName}` : '';
    const targetLang = _detectPromptLanguage(prompt, lang);

    const isGreeting =
      /^(hi+|hello+|hey+|heyy+|hiya|yo|namaste|good morning|good afternoon|good evening|gm|ge|how are you|how r u|whats up|what's up|sup)(\s+(there|ai|coach|guide|ampriora|bro|mate))?$/.test(stripped) ||
      /^(नमस्ते|प्रणाम|नमस्कार|कैसे हो|कैसे हैं|आप कैसे हैं|क्या हाल है)/.test(stripped);

    if (isGreeting) {
      if (targetLang === 'hi') {
        return isSiteGuide
          ? `Namaste${hiName}! Main bilkul theek hoon — bataiye AMPRIORA par aapko kya dekhna ya dhoondhna hai? Main turant help karunga.`
          : `Namaste${hiName}! Aaj main aapki kya madad kar sakta hoon? Aap career, coding, resume ya koi bhi topic Hinglish mein pooch sakte hain.`;
      }
      return isSiteGuide
        ? `Hi${hiName}! I'm doing great — ask me anything or tell me what you'd like to do on AMPRIORA.`
        : `Hi${hiName}! How can I help you today? Ask me any general question, platform question, or career/coding topic.`;
    }
    if (
      (/^(thanks|thank you|thx|ty|ok|okay|cool|nice|great|bye|goodbye)(\s+.*)?$/.test(stripped) && stripped.split(' ').length <= 4) ||
      /(धन्यवाद|शुक्रिया|ठीक है|shukriya|dhanyawad|theek hai|thik hai)/.test(stripped)
    ) {
      if (targetLang === 'hi') return `Aapka swagat hai${hiName}! Jab bhi help chahiye ho, bejhijhak poochiye.`;
      return `You're welcome${hiName}! Let me know whenever you need help.`;
    }
    if (
      /\b(what('?s| is)?\s+(the\s+)?(current\s+)?time|time\s+now|current\s+time|tell\s+me\s+the\s+time|today'?s?\s+date|what\s+(day|date)\s+is\s+(it|today))\b/.test(low) ||
      /(समय|टाइम|कितने बजे|तारीख|kitne baje|abhi kya time|aaj ki tareekh)/.test(low)
    ) {
      const nowStr = _formatLocalDateTime(new Date());
      if (targetLang === 'hi') return `Abhi aapka local time hai: **${nowStr}**.`;
      return `Right now it is **${nowStr}** (your local device time).`;
    }
    if (
      /\b(what('?s| is)\s+(happening|going\s+on)|live\s+status|current\s+status|where\s+am\s+i)\b/.test(low) ||
      /(अभी क्या चल रहा|लाइव स्टेटस|मेरा स्टेटस|मैं कहाँ हूँ|abhi kya chal raha|mera status|kahan hoon)/.test(low)
    ) {
      if (!st?.isAuthenticated) {
        return targetLang === 'hi'
          ? `Aap abhi **${st?.publicPage || 'landing'}** page par visitor ke roop mein hain. Aap Student, Mentor ya Recruiter ke roop mein sign up kar sakte hain.`
          : `You are currently on the **${st?.publicPage || 'landing'}** page as a visitor. You can sign up as Student, Mentor, or Recruiter anytime.`;
      }
      if (role === 'admin') {
        const usersCount = (st.adminData?.users || []).length;
        const pendingM = (st.adminData?.mentorApplications || []).filter((a) => a.status === 'Pending').length;
        const pendingR = (st.adminData?.recruiterApplications || []).filter((a) => a.status === 'Pending').length;
        return targetLang === 'hi'
          ? `Aapke **Admin Dashboard** ka live status:\n• Total registered accounts: **${usersCount}**\n• Pending approvals: **${pendingM} Mentor** aur **${pendingR} Recruiter**\n• Live job postings: **${(st.postedOpportunities || []).length}**`
          : `Here is what's happening on your **Admin Dashboard** right now:\n• **${usersCount}** registered accounts\n• **${pendingM} Mentor** & **${pendingR} Recruiter** approvals pending\n• **${(st.postedOpportunities || []).length}** live company postings`;
      }
      if (role === 'recruiter') {
        const appsCount = (st.recruiterData?.applicants || []).length;
        return targetLang === 'hi'
          ? `Aapke **Recruiter Hub** (${st.recruiterProfile?.org || 'Company'}) ka status:\n• **${appsCount}** applicants pipeline mein hain\n• **${(st.postedOpportunities || []).length}** portal par active jobs\n• Verification status: **${st.recruiterProfile?.verificationStatus || 'pending'}**`
          : `Here is what's happening in your **Recruiter Hub** (${st.recruiterProfile?.org || 'Company'}):\n• **${appsCount}** candidate application(s) in pipeline\n• **${(st.postedOpportunities || []).length}** total jobs live on portal\n• Verification status: **${st.recruiterProfile?.verificationStatus || 'pending'}**`;
      }
      if (role === 'mentor') {
        const pendingRev = (st.mentorData?.reviewQueue || []).filter((r) => r.status === 'Pending').length;
        return targetLang === 'hi'
          ? `Aapke **Mentor Home** ka status:\n• **${pendingRev}** 48h Mini Project reviews pending hain\n• **${(st.mentorData?.mentees || []).length}** students aapki roster mein\n• **${(st.mentorData?.sessions || []).length}** 1-on-1 sessions`
          : `Here is what's happening in your **Mentor Home**:\n• **${pendingRev}** 48h Mini Project review(s) pending\n• **${(st.mentorData?.mentees || []).length}** students in your roster\n• **${(st.mentorData?.sessions || []).length}** 1-on-1 session(s)`;
      }
      const company = S.getDreamCompany();
      const readiness = S.computeReadiness(company);
      return targetLang === 'hi'
        ? `Aapke **Student Dashboard** ka status:\n• **${st.profile?.xp || 0} XP** · **${st.profile?.streakDays || 1}d streak**\n• Target: **${readiness.hasTarget ? `${company.company} (${readiness.overallPct}% fit)` : 'Abhi select nahi kiya'}**`
        : `Here is your **Student Dashboard** snapshot:\n• **${st.profile?.xp || 0} XP** · **${st.profile?.streakDays || 1}d streak**\n• Target: **${readiness.hasTarget ? `${company.company} (${readiness.overallPct}% fit)` : 'Not selected yet'}**\n• Active View: **${st.currentView || 'dashboard'}**`;
    }
    return '';
  }

  function _buildOfflineAICoachReply(mode, prompt, st, company, readiness, lang = 'en') {
    const targetLang = _detectPromptLanguage(prompt, lang);
    const generalReply = _buildGeneralAssistantReply(prompt, st, false, targetLang);
    if (generalReply) return generalReply;

    const portalAsk = _isPortalNavigationPrompt(prompt);
    if (targetLang === 'hi') {
      const { role } = _getActiveRoleProfile(st);
      if (portalAsk && (role === 'admin' || role === 'recruiter' || role === 'mentor')) {
        return `### "${prompt}" par Hinglish Guide\n• Aapka **${role.toUpperCase()}** workspace active hai. Bataiye aapko dashboard, approvals, job posting ya reviews mein kis cheez par help chahiye.`;
      }
      if (!portalAsk && !readiness?.hasTarget && (role === 'admin' || role === 'recruiter' || role === 'mentor' || !st.isAuthenticated)) {
        return `### "${prompt}" par Hinglish Help\n\n• Main aapke kisi bhi sawal — jaise coding, technical concepts, interview prep, writing ya career — ka jawab dene ke liye ready hoon.\n• Detailed live AI jawab ke liye backend (\`python run_server.py\`) ko Gemini/Groq key ke saath connect karein.`;
      }
      const gaps = (readiness?.gaps || []).filter((g) => g.remainingNeeded > 0 || !g.verified).slice(0, 3);
      const g1 = gaps[0]?.name || (st.profile?.skills?.[0]?.name || 'Core Skill');
      if (role === 'student' && !/(roadmap|skill|test|resume|interview|career|job|sprint|project|ampriora|dashboard)/i.test(prompt)) {
        return (
          `### "${prompt}" par Hinglish Help\n\n` +
          `• Main aapke kisi bhi sawal (coding, math, concept, writing, career ya AMPRIORA) ka jawab de sakta hoon.\n` +
          `• Full live open-ended answers ke liye backend AI active hona zaroori hai — tab tak aap apna specific follow-up ya career goal (${g1}) pooch sakte hain.`
        );
      }
      return (
        `### "${prompt}" ke liye Hinglish Career Guide\n\n` +
        `• **Main Skill Focus (${g1}):** Sabse pehle basics revise karein aur 2 chhote practice projects banayein.\n` +
        `• **Verified Badge (Skill Test):** *Skill Tests* mein **75%+** score laakar apna badge unlock karein.\n` +
        `• **Proof of Work:** *Mini Projects* aur *Interview & Speaking* mein practice karke profile strong banayein.`
      );
    }

    const { role } = _getActiveRoleProfile(st);
    const isFileProto = typeof window !== 'undefined' && window.location && window.location.protocol === 'file:';
    const setupBanner = isFileProto
      ? '⚠ Note: You opened AMPRIORA directly via file://. To use Live Google Gemini / Groq AI, start `python run_server.py` and open http://127.0.0.1:8000/.\n'
      : '⚠ Note: Backend AI endpoint is currently unreachable right now.\n';

    if (portalAsk && role === 'admin') {
      return `${setupBanner}
I'm ready to help with Admin tasks for **${prompt}**:
• Check **Admin Overview** for Funnel, Domain Pulse, Top Talent, and Mentor/Recruiter approvals.
• Open **Users, Mentors & Team Admins** to add teammates or export CSV reports.`;
    }
    if (portalAsk && role === 'recruiter') {
      return `${setupBanner}
Here is quick Recruiter guidance for **${prompt}**:
• Publish verified listings in **My Job Postings**, inspect applied candidates in **Applicant Pipeline**, or scout students in **Talent Discovery**.`;
    }
    if (portalAsk && role === 'mentor') {
      return `${setupBanner}
Here is quick Mentor guidance for **${prompt}**:
• Review pending deliverables in **Submissions to Review**, manage **1-on-1 Sessions**, or message students directly in **Student Messages**.`;
    }
    if (!portalAsk && role !== 'student') {
      return `${setupBanner}
Here is a quick starting point for **"${prompt}"**:
• Every user (Guest, Student, Mentor, Recruiter, or Admin) can ask any general, coding, technical, writing, or hiring question directly here.
• Connect the backend with a Gemini or Groq API key for full live open-ended responses on this topic.`;
    }

    const targetLabel = readiness?.hasTarget
      ? `${company.company} — ${company.role} (${readiness.overallPct}% fit · Skills ${readiness.skillMatchPct}% · Roadmap ${readiness.roadmapPct}%)`
      : 'General Career Readiness (Set a Goal in Career Goal & Roadmap for company-specific plans)';

    const gaps = (readiness?.gaps || []).filter((g) => g.remainingNeeded > 0 || !g.verified);
    const topGaps = gaps.slice(0, 3);
    const gapLines = topGaps.length
      ? topGaps.map((g, idx) => `${idx + 1}. ${g.name}: ${g.current}% / ${g.target}% (${g.status}${g.verified ? ', Verified' : ', Needs Skill Test Badge'})`).join('\n')
      : '• Core required skills already meet target thresholds — focus on Skill Tests & 48h Mini Projects to reach 100%.';

    const g1 = topGaps[0]?.name || (st.profile?.skills?.[0]?.name || 'Core Domain Skill');
    const g2 = topGaps[1]?.name || 'System & Problem Solving';

    if (mode === 'interview_gd') {
      return `${setupBanner}
📌 Offline Group Discussion & Strategy Plan (${targetLabel})

Your Prompt: "${prompt}"

1. 30-Second Structured Opening Framework (PREP):
   • Point: State a clear stance tied to real industry impact (${company.sector || 'Tech'}).
   • Reason: Back it with 1 measurable trade-off (cost, latency, risk, or user adoption).
   • Example: Cite a concrete project or ${g1} implementation from your profile.
   • Point: Summarize cleanly and invite the next speaker.

2. High-Impact Gap Plan alongside Interview Prep:
${gapLines}`;
    }

    if (mode === 'interview_hr' || mode === 'interview_viva' || mode === 'speech_coach') {
      return `${setupBanner}
🎯 Offline Interview & Confidence Coach (${targetLabel})

1. STAR + Metric Checklist for your answer:
   • Situation / Task (15 sec): Context & constraint.
   • Action (40 sec): What *you* specifically built, analyzed, or decided using ${g1}.
   • Result (20 sec): Quantifiable before/after outcome (latency %, accuracy, time saved, or revenue/compliance impact).

2. Priority Skill Focus Before Next Round:
${gapLines}`;
    }

    if (mode === 'resume_jd') {
      return `${setupBanner}
📄 Offline Resume Optimization Plan (${targetLabel})

1. Priority Keywords & Skills to Emphasize:
${gapLines}

2. Quick Impact Formula:
   "Action Verb + What You Built/Owned (${g1}) + Measurable Outcome + Tool/Method (${g2})"
   • Tip: Open AI Resume Builder → click "+ Add Verified Badges" after passing a matching Skill Test.`;
    }

    return `${setupBanner}
🧭 Smart Offline 7-Day Career Roadmap — ${targetLabel}

📊 Top Priority Gaps Found:
${gapLines}

🗓 Focused 7-Day Action Plan:
• Day 1–2 (Close ${g1}): Review fundamentals, solve 2 applied tasks, and complete your pending Career Goal checklist items (${readiness?.doneCount || 0}/${readiness?.totalCount || 0} done).
• Day 3 (Verified Proof): Open Skill Tests & Certificates → pass the matching test for ${g1} to earn Verified status (+5% to +15% Fit boost).
• Day 4–5 (Build Proof): Complete a 48h Mini Project showcasing ${g1} & ${g2} and add it to My Profile.
• Day 6 (Tailor & Practice): Open AI Resume Builder → Sync to Target → Add Verified Badges, then run 1 HR + 1 Technical Q&A round in Interview Practice.
• Day 7 (Final Polish): Practice a 30s Speaking Practice pitch and re-check Career Goal readiness toward 100%.`;
  }

  function _renderAIWelcomeCard({ iconName = 'sparkles', headline, desc, subHint = '' }) {
    return `
      <div class="ai-welcome-hero">
        <div class="ai-welcome-orb">${ico(iconName, 20)}</div>
        <div class="ai-welcome-copy">
          <div class="ai-welcome-title">${esc(headline)}</div>
          <div class="ai-welcome-desc">${esc(desc)}</div>
          ${subHint ? `<div class="ai-welcome-hint">${esc(subHint)}</div>` : ''}
        </div>
      </div>
    `;
  }

  function _getActiveRoleProfile(st) {
    const role = st?.authRole || 'student';
    if (role === 'admin') return { role: 'admin', name: st.adminProfile?.name || 'Admin' };
    if (role === 'recruiter') return { role: 'recruiter', name: st.recruiterProfile?.name || 'Recruiter' };
    if (role === 'mentor') return { role: 'mentor', name: st.mentorProfile?.name || 'Mentor' };
    return { role: 'student', name: st.profile?.name || '' };
  }

  function openAICoachModal(defaultMode = 'career_coach', prefillPrompt = '', extraContext = '') {
    const st = S.get();
    const { role, name: activeName } = _getActiveRoleProfile(st);
    const company = S.getDreamCompany();
    const readiness = S.computeReadiness(company);
    const isFileProto = typeof window !== 'undefined' && window.location && window.location.protocol === 'file:';
    const cal = st.profile?.calibration || null;
    const defaultPrompt = prefillPrompt || '';
    const firstName = st.isAuthenticated && activeName ? String(activeName).trim().split(/\s+/)[0] : '';
    const userDisplayLabel = activeName || (role ? role.toUpperCase() : 'Guest');

    let historyOpen = false;
    let currentSessionId = `coach-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const coachTurns = [];

    const localTimeStr = _formatLocalDateTime(new Date());
    let autoContext = extraContext;
    if (!autoContext) {
      if (role === 'admin') {
        const usersCount = (st.adminData?.users || []).length;
        const pendingM = (st.adminData?.mentorApplications || []).filter((a) => a.status === 'Pending').length;
        const pendingR = (st.adminData?.recruiterApplications || []).filter((a) => a.status === 'Pending').length;
        autoContext = `Role: admin | Name: ${activeName} | Local Time: ${localTimeStr} | Users: ${usersCount} | Pending Mentors: ${pendingM} | Pending Recruiters: ${pendingR} | Postings: ${(st.postedOpportunities || []).length}`;
      } else if (role === 'recruiter') {
        autoContext = `Role: recruiter | Name: ${activeName} | Local Time: ${localTimeStr} | Organization: ${st.recruiterProfile?.org || 'Partner Org'} | Domain: ${st.recruiterProfile?.domain || 'Tech'} | Applicants: ${(st.recruiterData?.applicants || []).length}`;
      } else if (role === 'mentor') {
        autoContext = `Role: mentor | Candidate: ${activeName} | Local Time: ${localTimeStr} | Domain: ${st.mentorProfile?.domain || 'Multi-Domain'} | Skills: ${(st.mentorProfile?.expertise || []).join(', ') || 'Mentoring'}`;
      } else {
        const verifiedNames = (st.profile.skills || []).filter((s) => s.verified).map((s) => s.name).join(', ') || 'None yet';
        const projNames = (st.profile.projects || []).slice(0, 3).map((p) => p.title).join(', ') || 'None yet';
        const expNames = (st.profile.experience || []).slice(0, 2).map((e) => `${e.role} @ ${e.org}`).join(', ') || 'None yet';
        const calText = cal
          ? `${cal.timeline || '1_to_3m'}, ${cal.weekly_hours || st.profile.weeklyStudyHours || 10}h/week, blocker: ${cal.primary_blocker || 'projects_proof'}`
          : 'not calibrated yet';
        autoContext =
          `Role: student | Candidate: ${activeName || st.profile.name} | Local Time: ${localTimeStr} | Skills: ${(st.profile.skills || []).map((s) => `${s.name} (${s.level}%)`).join(', ') || 'None yet'} | ` +
          `Verified Badges: ${verifiedNames} | Projects: ${projNames} | Experience: ${expNames} | ` +
          `Target: ${readiness.hasTarget ? `${company.company} - ${company.role} (${readiness.overallPct}% fit, sector: ${company.sector || 'Tech'})` : 'Not selected yet'} | Calibration: ${calText}`;
      }
    }

    const welcomeHeadline = firstName ? `Hi ${firstName}! How can I assist you today?` : 'Hi! How can I assist you today?';
    const welcomeDesc =
      role === 'admin'
        ? 'Your AI Admin Operations Coach is ready — ask in English or Hinglish about platform analytics, approvals, moderation, or announcements.'
        : role === 'recruiter'
        ? 'Your AI Hiring & Talent Coach is ready — ask in English or Hinglish about role descriptions, verified skills, or applicants.'
        : role === 'mentor'
        ? 'Your AI Mentor Coach is ready — ask in English or Hinglish for project review rubrics, session feedback, or student guidance.'
        : readiness.hasTarget
        ? `Your AI Career Coach is ready — ask in English or Hinglish about your ${company.company} roadmap, coding concepts, resume bullets, or interview prep.`
        : 'Your AI Career Coach is ready — type in English or Hinglish and I will automatically reply in your language.';
    const welcomeHint = 'Type or use 🎤 Voice below (English & Hinglish supported naturally). Chat history is saved privately to your account.';

    const initialHistList = _loadAIHistoryList('coach', st);

    openModal(`
      <div class="modal-card ai-coach-modal">
        <div class="ai-studio-head">
          <div>
            <span class="pill pill-lime" id="ai-coach-kicker">AMPRIORA AI Studio · Context-Aware</span>
            <h2 id="ai-coach-title" style="font-size:1.25rem; margin-top:5px; margin-bottom:0;">AMPRIORA AI Career &amp; Interview Coach</h2>
          </div>
          <div class="ai-studio-controls">
            <button type="button" id="ai-coach-hist-toggle" class="btn btn-outline btn-sm">
              📜 History (${initialHistList.length})
            </button>
            <button type="button" id="ai-coach-clear-btn" class="btn btn-outline btn-sm" style="display:none;">New Chat</button>
            <button type="button" class="btn btn-ghost btn-sm" onclick="AMPRIORA_UI.closeModal()">✕</button>
          </div>
        </div>

        <div id="ai-coach-shell" class="ai-studio-shell ${historyOpen ? 'with-history' : ''}">
          <aside id="ai-coach-history-drawer" class="ai-history-drawer">
            ${_renderHistoryDrawerHtml({
              list: initialHistList,
              activeSessionId: currentSessionId,
              userLabel: userDisplayLabel,
              listId: 'ai-coach-hist-list',
              newBtnId: 'ai-coach-hist-new'
            })}
          </aside>

          <div class="ai-studio-main">
            <div id="ai-coach-welcome">
              ${_renderAIWelcomeCard({
                iconName: 'sparkles',
                headline: welcomeHeadline,
                desc: welcomeDesc,
                subHint: welcomeHint
              })}
            </div>

            <div id="ai-coach-thread" class="ai-coach-thread hidden"></div>

            <form id="ai-coach-form" style="display:flex; flex-direction:column; gap:8px;">
              <div>
                <label class="field-label" id="ai-coach-prompt-label" style="margin-bottom:4px;">Your Question or Draft Answer (English / Hinglish)</label>
                <textarea class="textarea" id="ai-coach-prompt" rows="3" placeholder="Ask anything in English or Hinglish, or paste an interview answer..." required>${esc(defaultPrompt)}</textarea>
              </div>

              <input type="hidden" id="ai-coach-context" value="${esc(autoContext)}" />

              <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
                <span id="ai-coach-provider-badge" style="font-size:0.78rem; color:${isFileProto ? 'var(--amber)' : 'var(--ink-muted)'};">
                  ${
                    isFileProto
                      ? 'Local preview mode — Personalized Career Coach ready'
                      : 'Connecting to AMPRIORA AI…'
                  }
                </span>
                <div style="display:flex; gap:8px; align-items:center;">
                  <button type="button" id="ai-coach-mic" class="ai-mic-btn" title="Voice Input">🎤 <span id="ai-coach-mic-lbl">Speak</span></button>
                  <button type="submit" id="ai-coach-submit" class="btn btn-primary btn-sm">${ico('sparkles', 14)} <span id="ai-coach-submit-lbl">Ask AI Coach →</span></button>
                </div>
              </div>
            </form>

            <div id="ai-coach-feedback-bar" class="hidden" style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; font-size:0.76rem; color:var(--ink-muted); padding-top:4px; border-top:1px solid var(--border);">
              <span id="ai-coach-model-pill" class="mono pill pill-emerald" style="font-size:0.72rem;"></span>
              <div style="display:flex; gap:6px; align-items:center;">
                <span>Was this helpful?</span>
                <button type="button" id="ai-rate-up" class="btn btn-outline btn-sm" style="padding:3px 9px; font-size:0.74rem;">👍 Helpful</button>
                <button type="button" id="ai-rate-down" class="btn btn-outline btn-sm" style="padding:3px 9px; font-size:0.74rem;">👎 Needs Work</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `);

    const shellEl = document.getElementById('ai-coach-shell');
    const drawerEl = document.getElementById('ai-coach-history-drawer');
    const histToggleBtn = document.getElementById('ai-coach-hist-toggle');
    const threadEl = document.getElementById('ai-coach-thread');
    const welcomeEl = document.getElementById('ai-coach-welcome');
    const clearBtn = document.getElementById('ai-coach-clear-btn');
    const fbBar = document.getElementById('ai-coach-feedback-bar');
    const pillEl = document.getElementById('ai-coach-model-pill');
    const promptEl = document.getElementById('ai-coach-prompt');
    const micBtn = document.getElementById('ai-coach-mic');
    const rateUpBtn = document.getElementById('ai-rate-up');
    const rateDownBtn = document.getElementById('ai-rate-down');
    let lastExchange = null;

    if (!isFileProto && typeof S.getAIStatus === 'function') {
      S.getAIStatus().then((stInfo) => {
        const badge = document.getElementById('ai-coach-provider-badge');
        if (!badge || !stInfo) return;
        const gemOn = Boolean(stInfo.gemini?.configured);
        const grokOn = Boolean(stInfo.grok_or_groq?.configured);
        if (gemOn || grokOn) {
          badge.style.color = 'var(--emerald)';
          badge.textContent = '● AMPRIORA AI Online · English & Hinglish Auto-Match';
        } else {
          badge.style.color = 'var(--amber)';
          badge.textContent = '● Smart Local Coach active · English & Hinglish Auto-Match';
        }
      });
    }

    const renderHistoryDrawer = () => {
      const list = _loadAIHistoryList('coach', S.get());
      if (histToggleBtn) histToggleBtn.textContent = `📜 History (${list.length})`;
      if (shellEl) shellEl.classList.toggle('with-history', historyOpen);
      if (!drawerEl) return;
      drawerEl.innerHTML = _renderHistoryDrawerHtml({
        list,
        activeSessionId: currentSessionId,
        userLabel: userDisplayLabel,
        listId: 'ai-coach-hist-list',
        newBtnId: 'ai-coach-hist-new'
      });
      const newBtn = document.getElementById('ai-coach-hist-new');
      if (newBtn) {
        newBtn.onclick = () => {
          coachTurns.length = 0;
          lastExchange = null;
          currentSessionId = `coach-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
          renderThread();
          renderHistoryDrawer();
          if (promptEl) { promptEl.value = ''; promptEl.focus(); }
        };
      }
      drawerEl.querySelectorAll('[data-hist-load]').forEach((card) => {
        card.onclick = (ev) => {
          if (ev.target?.closest('[data-hist-del]')) return;
          const sid = card.getAttribute('data-hist-load');
          const found = list.find((item) => item.session_id === sid);
          if (!found) return;
          currentSessionId = found.session_id;
          coachTurns.length = 0;
          (found.messages || []).forEach((m) => coachTurns.push({ role: m.role, content: m.content }));
          renderThread();
          renderHistoryDrawer();
        };
      });
      drawerEl.querySelectorAll('[data-hist-del]').forEach((delBtn) => {
        delBtn.onclick = (ev) => {
          ev.stopPropagation();
          const sid = delBtn.getAttribute('data-hist-del');
          _deleteAIHistorySession('coach', sid, S.get());
          if (sid === currentSessionId) {
            coachTurns.length = 0;
            lastExchange = null;
            currentSessionId = `coach-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
            renderThread();
          }
          renderHistoryDrawer();
        };
      });
    };

    const renderThread = () => {
      if (!threadEl) return;
      if (!coachTurns.length) {
        threadEl.classList.add('hidden');
        threadEl.innerHTML = '';
        if (welcomeEl) welcomeEl.classList.remove('hidden');
        if (clearBtn) clearBtn.style.display = 'none';
        if (fbBar) fbBar.classList.add('hidden');
        if (promptEl) promptEl.rows = 3;
        return;
      }
      threadEl.classList.remove('hidden');
      if (welcomeEl) welcomeEl.classList.add('hidden');
      if (clearBtn) clearBtn.style.display = 'inline-flex';
      if (promptEl) promptEl.rows = 2;
      threadEl.innerHTML = coachTurns
        .map((t, idx) => {
          const isUser = t.role === 'user';
          const bodyHtml = isUser
            ? `<div class="ai-coach-user-text">${esc(t.content)}</div>`
            : formatAICoachMarkdown(t.content);
          const actionBtns = isUser
            ? ''
            : `<div style="display:flex; gap:6px; align-items:center;">
                 <button type="button" class="ai-coach-copy-btn" data-speak-turn="${idx}">🔊 Listen</button>
                 <button type="button" class="ai-coach-copy-btn" data-copy-turn="${idx}">Copy</button>
               </div>`;
          const roleLabel = isUser ? 'You' : 'AMPRIORA AI Coach';
          return `<div class="ai-coach-bubble ${isUser ? 'user' : 'assistant'}"><div class="ai-coach-bubble-head"><span class="ai-coach-bubble-role">${roleLabel}</span>${actionBtns}</div>${bodyHtml}</div>`;
        })
        .join('');
      threadEl.querySelectorAll('[data-speak-turn]').forEach((btn) => {
        btn.onclick = () => {
          const turn = coachTurns[Number(btn.getAttribute('data-speak-turn'))];
          if (turn) _speakAIText(turn.content, _detectPromptLanguage(turn.content));
        };
      });
      threadEl.querySelectorAll('[data-copy-turn]').forEach((btn) => {
        btn.onclick = async () => {
          const turn = coachTurns[Number(btn.getAttribute('data-copy-turn'))];
          if (!turn) return;
          try {
            await navigator.clipboard.writeText(turn.content || '');
            btn.textContent = 'Copied!';
            setTimeout(() => { btn.textContent = 'Copy'; }, 1500);
          } catch (_) {
            toast('Copy failed — select text manually.');
          }
        };
      });
      threadEl.querySelectorAll('[data-copy-code]').forEach((btn) => {
        btn.onclick = async () => {
          const codeText = btn.closest('.ai-md-pre-wrap')?.querySelector('code')?.textContent || '';
          try {
            await navigator.clipboard.writeText(codeText);
            btn.textContent = 'Copied!';
            setTimeout(() => { btn.textContent = 'Copy code'; }, 1500);
          } catch (_) {
            toast('Copy failed — select text manually.');
          }
        };
      });
      threadEl.scrollTop = threadEl.scrollHeight;
    };

    if (histToggleBtn) {
      histToggleBtn.onclick = () => {
        historyOpen = !historyOpen;
        renderHistoryDrawer();
      };
    }
    if (micBtn) {
      micBtn.onclick = () => _toggleVoiceInput('ai-coach-prompt', 'ai-coach-mic', 'auto');
    }

    renderHistoryDrawer();
    _hydrateAIHistoryFromServer('coach', st, () => {
      if (document.getElementById('ai-coach-shell')) renderHistoryDrawer();
    });
    if (promptEl) setTimeout(() => promptEl.focus(), 40);

    if (clearBtn) {
      clearBtn.onclick = () => {
        coachTurns.length = 0;
        lastExchange = null;
        currentSessionId = `coach-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        renderThread();
        renderHistoryDrawer();
        if (promptEl) {
          promptEl.value = prefillPrompt || '';
          promptEl.focus();
        }
      };
    }

    const sendFeedback = async (ratingVal) => {
      if (!lastExchange) return;
      if (rateUpBtn) rateUpBtn.disabled = true;
      if (rateDownBtn) rateDownBtn.disabled = true;
      if (typeof S.rateAICoach === 'function') {
        await S.rateAICoach({
          mode: lastExchange.mode,
          prompt: lastExchange.prompt,
          reply: lastExchange.reply,
          rating: ratingVal,
          provider_used: lastExchange.provider_used,
          model_used: lastExchange.model_used
        });
      }
      toast(ratingVal === 'up' ? 'Thanks! Marked helpful for AI training.' : 'Feedback saved — we will keep refining AI Coach.');
    };
    if (rateUpBtn) rateUpBtn.onclick = () => sendFeedback('up');
    if (rateDownBtn) rateDownBtn.onclick = () => sendFeedback('down');

    const form = document.getElementById('ai-coach-form');
    if (form) {
      if (promptEl) {
        promptEl.addEventListener('keydown', (ev) => {
          if (ev.key === 'Enter' && !ev.shiftKey) {
            ev.preventDefault();
            form.requestSubmit ? form.requestSubmit() : form.onsubmit({ preventDefault() {} });
          }
        });
      }
      form.onsubmit = async (e) => {
        e.preventDefault();
        const mode = defaultMode || 'career_coach';
        const provider = 'auto';
        const prompt = (promptEl?.value || '').trim();
        const context = document.getElementById('ai-coach-context')?.value || '';
        const btn = document.getElementById('ai-coach-submit');
        const subLblEl = document.getElementById('ai-coach-submit-lbl');
        if (!prompt) return;

        const detectedLang = _detectPromptLanguage(prompt);
        const historySnapshot = coachTurns.slice(-6).map((t) => ({ role: t.role, content: t.content }));
        coachTurns.push({ role: 'user', content: prompt });
        renderThread();
        if (promptEl) promptEl.value = '';

        if (btn) btn.disabled = true;
        if (subLblEl) subLblEl.textContent = detectedLang === 'hi' ? 'Soch raha hoon…' : 'Thinking…';
        const res = await S.askAI(mode, prompt, context, provider, historySnapshot, detectedLang);
        if (btn) btn.disabled = false;
        if (subLblEl) subLblEl.textContent = 'Ask AI Coach →';

        const replyText =
          res && res.reply ? res.reply : _buildOfflineAICoachReply(mode, prompt, st, company, readiness, detectedLang);
        const usedProvider = res?.provider_used || (isFileProto ? 'offline-file' : 'offline-fallback');
        const usedModel = res?.model_used || 'smart-local-coach-v2';

        coachTurns.push({ role: 'assistant', content: replyText });
        _saveAIHistorySession('coach', {
          session_id: currentSessionId,
          language: detectedLang,
          messages: coachTurns
        }, S.get());
        renderThread();
        renderHistoryDrawer();

        lastExchange = { mode, prompt, reply: replyText, provider_used: usedProvider, model_used: usedModel };
        if (fbBar) fbBar.classList.remove('hidden');
        if (rateUpBtn) rateUpBtn.disabled = false;
        if (rateDownBtn) rateDownBtn.disabled = false;
        if (pillEl) {
          pillEl.textContent =
            usedProvider === 'offline-fallback' || usedProvider === 'offline-file'
              ? 'Smart Local Coach · Personalized'
              : 'AMPRIORA AI · Context Grounded';
        }
        if (promptEl) promptEl.placeholder = 'Ask a follow-up question in English or Hinglish…';
      };
    }
  }

  /* ---------------- FLOATING AMPRIORA AI WEBSITE ASSISTANT ---------------- */
  const SITE_NAV_ACTIONS = {
    landing: { label: 'Home Page', publicPage: 'landing', icon: 'home' },
    login: { label: 'Log In Page', publicPage: 'login', icon: 'user' },
    signup: { label: 'Create Account', publicPage: 'signup', icon: 'sparkles' },
    calibration: { label: 'Quick Setup', publicPage: 'calibration', icon: 'compass' },
    dashboard: { label: 'Student Home', view: 'dashboard', icon: 'home' },
    'dream-track': { label: 'Career Roadmap', view: 'dream-track', icon: 'target' },
    profile: { label: 'My Profile & Resume', view: 'profile', icon: 'user' },
    'skills-verification': { label: 'Skills & Verification', view: 'skills-verification', icon: 'award' },
    opportunities: { label: 'Opportunities', view: 'opportunities', icon: 'briefcase' },
    'proof-sprints': { label: 'Mini Projects', view: 'proof-sprints', icon: 'zap' },
    resume: { label: 'Resume Builder', view: 'resume', icon: 'file' },
    assessments: { label: 'Skill Tests', view: 'assessments', icon: 'award' },
    interview: { label: 'Interview & Speaking', view: 'interview', icon: 'mic' },
    'interview-aptitude': { label: 'Aptitude Test', view: 'interview-aptitude', icon: 'calculator' },
    'interview-gd': { label: 'Group Discussion', view: 'interview-gd', icon: 'users' },
    'interview-hr': { label: 'HR Practice', view: 'interview-hr', icon: 'mic' },
    'interview-tech': { label: 'Technical Q&A', view: 'interview-tech', icon: 'code' },
    personality: { label: '30s Speaking Pitch', view: 'personality', icon: 'mic' },
    portfolio: { label: 'QR Portfolio', view: 'portfolio', icon: 'qr' },
    community: { label: 'Mentors & Community', view: 'community', icon: 'chat' },
    'mentor-dashboard': { label: 'Mentor Home', view: 'mentor-dashboard', mentorOnly: true, icon: 'home' },
    'mentor-mentees': { label: 'Student Directory', view: 'mentor-mentees', mentorOnly: true, icon: 'users' },
    'mentor-reviews': { label: 'Review Queue', view: 'mentor-reviews', mentorOnly: true, icon: 'clipboard' },
    'mentor-sessions': { label: '1-on-1 Sessions', view: 'mentor-sessions', mentorOnly: true, icon: 'calendar' },
    'recruiter-dashboard': { label: 'Recruiter Home', view: 'recruiter-dashboard', recruiterOnly: true, icon: 'home' },
    'recruiter-postings': { label: 'My Job Postings', view: 'recruiter-postings', recruiterOnly: true, icon: 'briefcase' },
    'recruiter-applicants': { label: 'Applicant Pipeline', view: 'recruiter-applicants', recruiterOnly: true, icon: 'clipboard' },
    'recruiter-talent': { label: 'Talent Discovery', view: 'recruiter-talent', recruiterOnly: true, icon: 'users' },
    'recruiter-profile': { label: 'Company Profile', view: 'recruiter-profile', recruiterOnly: true, icon: 'user' },
    'admin-dashboard': { label: 'Admin Overview', view: 'admin-dashboard', adminOnly: true, icon: 'shield' },
    'admin-users': { label: 'Users & Mentors', view: 'admin-users', adminOnly: true, icon: 'users' },
    'admin-content': { label: 'Jobs & Content', view: 'admin-content', adminOnly: true, icon: 'briefcase' },
    'admin-announcements': { label: 'Announcements', view: 'admin-announcements', adminOnly: true, icon: 'bell' },
    'forgot-password': { label: 'Reset Password', special: 'forgot-password', icon: 'shield' },
    'ai-coach': { label: 'Open Career AI Coach', special: 'ai-coach', icon: 'sparkles' }
  };

  const SITE_NAV_KEYWORDS = [
    { re: /\b(calibrat|setup\s+questions|questions\s+page|first\s+time\s+login)\b/i, target: 'calibration' },
    { re: /\b(sign\s*up|register|create\s+account|new\s+account|otp)\b/i, target: 'signup' },
    { re: /\b(forgot\s+password|reset\s+password)\b/i, target: 'forgot-password' },
    { re: /\b(log\s*in|sign\s*in|google\s+login)\b/i, target: 'login' },
    { re: /\b(skills?\s*&?\s*verification|extracted\s+skills?|verified\s+skills?|explain\s+skill|proof\s+stage)\b/i, target: 'skills-verification' },
    { re: /\b(upload\s+resume|re-?analyze|my\s+profile)\b/i, target: 'profile' },
    { re: /\b(resume\s+builder|ats\s+resume|cover\s+note|pdf\s+resume)\b/i, target: 'resume' },
    { re: /\b(roadmap|career\s+goal|dream\s+track|company\s+target)\b/i, target: 'dream-track' },
    { re: /\b(qr\s*code|qr\s+portfolio|portfolio\s*&\s*qr|public\s+link|share\s+portfolio)\b/i, target: 'portfolio' },
    { re: /\b(skill\s+test|certificate|badge|assessment|quiz)\b/i, target: 'assessments' },
    { re: /\b(mini\s+project|48\s*h|proof\s+sprint)\b/i, target: 'proof-sprints' },
    { re: /\b(aptitude|quant|logical)\b/i, target: 'interview-aptitude' },
    { re: /\b(group\s+discussion|\bgd\b)\b/i, target: 'interview-gd' },
    { re: /\b(30\s*s|30\s*second|pitch|speaking\s+practice|voice)\b/i, target: 'personality' },
    { re: /\b(hr\s+practice|hr\s+interview|tell\s+me\s+about)\b/i, target: 'interview-hr' },
    { re: /\b(technical\s+q&a|viva|technical\s+interview|interview)\b/i, target: 'interview' },
    { re: /\b(mentor|1-on-1|session|community|chat|dm|direct\s+message|message|baat)\b/i, target: 'community' },
    { re: /\b(opportunit|job|internship|hackathon|teams)\b/i, target: 'opportunities' }
  ];

  function _isPortalNavigationPrompt(prompt) {
    const low = String(prompt || '').toLowerCase();
    return /\b(ampriora|dashboard|portal|website|site|page|sidebar|menu|nav|navigate|where\s+is|kahan|kholein|kaise\s+use|profile|resume|cv|skill\s+test|badge|certificate|mini\s+project|sprint|portfolio|qr|log\s*in|sign\s*in|sign\s*up|register|otp|password|admin|recruiter|mentor|job\s+posting|applicant|approval|announcement|community|chat|1-on-1|pitch|onboard|calibrat|setup\s+question|opportunit|hackathon|account|how\s+to\s+start|get\s+started|tour|what\s+is\s+this)\b/i.test(low);
  }

  function _executeAssistantNav(target) {
    const cfg = SITE_NAV_ACTIONS[target];
    if (!cfg) return;
    const st = S.get();

    if (cfg.special === 'forgot-password') {
      if (st.isAuthenticated) S.signOut?.();
      S.setPublicPage('login');
      setTimeout(() => openForgotPasswordModal(), 80);
      return;
    }
    if (cfg.special === 'ai-coach') {
      if (!st.isAuthenticated) {
        S.setPublicPage('login');
        toast('Log in to open your personalized AI Career Coach.');
        return;
      }
      openAICoachModal();
      return;
    }
    if (cfg.publicPage) {
      if (cfg.publicPage === 'signup') {
        goSignup('student');
      } else {
        S.setPublicPage(cfg.publicPage);
      }
      if (window.innerWidth <= 640) {
        siteAssistantOpen = false;
        syncSiteAssistantWidget();
      }
      toast(`Opened ${cfg.label}`);
      return;
    }
    if (cfg.view) {
      if (!st.isAuthenticated) {
        S.setPublicPage('login');
        toast(`Please log in first to open ${cfg.label}.`);
        return;
      }
      if (cfg.mentorOnly && st.authRole !== 'mentor') {
        toast('That section is for Mentor accounts.');
        return;
      }
      if (cfg.recruiterOnly && st.authRole !== 'recruiter') {
        toast('That section is for Recruiter accounts.');
        return;
      }
      if (cfg.adminOnly && st.authRole !== 'admin') {
        toast('That section is for Admin accounts.');
        return;
      }
      navigate(cfg.view);
      if (window.innerWidth <= 640) {
        siteAssistantOpen = false;
        syncSiteAssistantWidget();
      }
      toast(`Opened ${cfg.label}`);
    }
  }

  function _extractAssistantActions(rawText, prompt, st) {
    const actions = [];
    const seen = new Set();
    const cleanedText = String(rawText || '').replace(/\[\[NAV:([a-z0-9-]+)\|([^\]]+)\]\]/gi, (_, tgt, lbl) => {
      const key = String(tgt || '').trim().toLowerCase();
      if (SITE_NAV_ACTIONS[key] && !seen.has(key) && actions.length < 3) {
        seen.add(key);
        actions.push({ target: key, label: String(lbl || SITE_NAV_ACTIONS[key].label).trim().slice(0, 34) });
      }
      return '';
    }).trim();

    if (!actions.length) {
      const blob = `${prompt || ''} ${cleanedText}`;
      for (const rule of SITE_NAV_KEYWORDS) {
        if (rule.re.test(blob) && !seen.has(rule.target)) {
          const cfg = SITE_NAV_ACTIONS[rule.target];
          if (!st.isAuthenticated && cfg.view) continue;
          seen.add(rule.target);
          actions.push({ target: rule.target, label: `Open ${cfg.label}` });
          if (actions.length >= 3) break;
        }
      }
    }

    if (!actions.length && !_isGeneralChatPrompt(prompt) && _isPortalNavigationPrompt(prompt)) {
      const fallbackTargets = !st.isAuthenticated
        ? ['signup', 'login']
        : st.authRole === 'admin'
        ? ['admin-dashboard', 'admin-users']
        : st.authRole === 'recruiter'
        ? ['recruiter-postings', 'recruiter-applicants']
        : st.authRole === 'mentor'
        ? ['mentor-reviews', 'mentor-sessions']
        : ['dashboard', 'dream-track'];
      fallbackTargets.forEach((t) => {
        if (SITE_NAV_ACTIONS[t]) actions.push({ target: t, label: `Open ${SITE_NAV_ACTIONS[t].label}` });
      });
    }

    return { text: cleanedText, actions };
  }

  function _buildSiteAssistantContext(st) {
    const localTimeStr = _formatLocalDateTime(new Date());
    if (!st.isAuthenticated) {
      return `Role: guest | Local Time: ${localTimeStr} | Current Page: ${st.publicPage || 'landing'} | Has Account Options: Student (6-digit Email OTP on Signup + Resume + One-Time Quick Setup), Mentor, or Recruiter`;
    }
    const { role, name } = _getActiveRoleProfile(st);
    if (role === 'admin') {
      const pendingM = (st.adminData?.mentorApplications || []).filter((a) => a.status === 'Pending').length;
      const pendingR = (st.adminData?.recruiterApplications || []).filter((a) => a.status === 'Pending').length;
      return `Role: admin | Local Time: ${localTimeStr} | Current View: ${st.currentView || 'admin-dashboard'} | Name: ${name} | Users: ${(st.adminData?.users || []).length} | Pending Mentors: ${pendingM} | Pending Recruiters: ${pendingR}`;
    }
    if (role === 'recruiter') {
      return `Role: recruiter | Local Time: ${localTimeStr} | Current View: ${st.currentView || 'recruiter-dashboard'} | Name: ${name} | Org: ${st.recruiterProfile?.org || 'Company'} | Applicants: ${(st.recruiterData?.applicants || []).length}`;
    }
    if (role === 'mentor') {
      return `Role: mentor | Local Time: ${localTimeStr} | Current View: ${st.currentView || 'mentor-dashboard'} | Name: ${name} | Domain: ${st.mentorProfile?.domain || 'Multi-Domain'}`;
    }
    const company = S.getDreamCompany();
    const readiness = S.computeReadiness(company);
    return `Role: student | Local Time: ${localTimeStr} | Current View: ${st.currentView || 'dashboard'} | Name: ${name || 'Student'} | Skills: ${(st.profile?.skills || []).length} | Calibrated: ${Boolean(st.profile?.calibrationCompleted)} | Target: ${readiness.hasTarget ? `${company.company} (${readiness.overallPct}% fit)` : 'Not selected yet'}`;
  }

  function _buildOfflineSiteGuideReply(prompt, st, lang = 'en') {
    const targetLang = _detectPromptLanguage(prompt, lang);
    const generalHit = _buildGeneralAssistantReply(prompt, st, true, targetLang);
    if (generalHit) return generalHit;
    const low = (prompt || '').toLowerCase();
    const portalAsk = _isPortalNavigationPrompt(prompt);

    if (targetLang === 'hi') {
      if (portalAsk && st.isAuthenticated && st.authRole === 'admin') {
        return `### Admin Quick Guide (Hinglish)\n1. **Admin Overview** mein funnel, 4-domain stats aur pending Mentor/Recruiter approvals dekhein.\n2. **Users, Mentors & Team Admins** mein kisi bhi Recruiter ki complete profile dekhein ya naya Team Admin add karein.\n[[NAV:admin-dashboard|Admin Overview]] [[NAV:admin-users|Users & Admins]]`;
      }
      if (portalAsk && st.isAuthenticated && st.authRole === 'recruiter') {
        return `### Recruiter Quick Guide (Hinglish)\n1. **My Job Postings** mein company ke naye jobs/internships post karein.\n2. **Company Profile** mein apni complete organization profile update karein.\n[[NAV:recruiter-postings|Job Postings]] [[NAV:recruiter-profile|Company Profile]]`;
      }
      if (portalAsk && st.isAuthenticated && st.authRole === 'mentor') {
        return `### Mentor Quick Guide (Hinglish)\n1. **Submissions to Review** mein students ke 48h Mini Projects check karein.\n2. **Student Messages** mein students se direct chat karein.\n[[NAV:mentor-reviews|Review Queue]] [[NAV:community|Student Messages]]`;
      }
      if (!st.isAuthenticated && portalAsk) {
        return `### AMPRIORA par Shuruat Kaise Karein\n1. **Create Account** se Student, Mentor ya Recruiter account banayein.\n2. **Log In** se seedha apne dashboard mein enter karein.\n[[NAV:signup|Account Banayein]] [[NAV:login|Log In]]`;
      }
      if (st.isAuthenticated && st.authRole === 'student') {
        if (/(resume|cv|upload)/.test(low)) {
          return `### Resume aur ATS Resume Builder\n1. **My Profile** mein PDF/DOCX resume upload aur scan karein.\n2. **Resume Builder** se ATS-friendly resume export karein.\n[[NAV:profile|My Profile Kholein]] [[NAV:resume|Resume Builder]]`;
        }
        if (/(test|skill|badge|certificate)/.test(low)) {
          return `### Verified Skill Badges Kaise Paayein\n1. **Skill Tests** mein 75%+ score laakar verified badge earn karein.\n[[NAV:assessments|Skill Tests Kholein]] [[NAV:dream-track|Career Goal]]`;
        }
        if (/(qr|portfolio|share|link)/.test(low)) {
          return `### Portfolio & QR Share Karein\n1. **Portfolio & QR** mein aapka live QR card aur public profile link ready rehta hai.\n[[NAV:portfolio|QR Portfolio Kholein]]`;
        }
        if (/(interview|hr|gd|aptitude|speaking|viva|pitch|30s)/.test(low)) {
          return `### Interview & 30s Voice Pitch\n1. **Interview & Speaking** mein Aptitude, GD, HR, Technical Q&A aur 30s Pitch practice karein.\n[[NAV:interview|Interview & Speaking]] [[NAV:personality|30s Pitch]]`;
        }
        if (/(project|sprint|48h)/.test(low)) {
          return `### 48h Mini Projects\n1. **Mini Projects** mein practical challenge build karke mentor review ke liye submit karein.\n[[NAV:proof-sprints|Mini Projects Kholein]]`;
        }
        if (/(job|internship|opportunit|hackathon|team)/.test(low)) {
          return `### Jobs & Hackathon Teams\n1. **Jobs & Teams** mein matched openings dekhein ya team join karein.\n[[NAV:opportunities|Jobs & Teams Kholein]]`;
        }
        if (/(community|chat|dm|mentor|session|message)/.test(low)) {
          return `### Mentors, Community & Direct Chat\n1. **Community & Chat** mein mentors se real-time chat karein ya **1-on-1 session** book karein.\n[[NAV:community|Community & Chat Kholein]]`;
        }
      }
      if (portalAsk) {
        return `### AMPRIORA Aasaan Guide (Hinglish)\n1. **Dashboard** aur **Career Goal** mein apna target aur skill gaps dekhein.\n2. **Skill Tests**, **Mini Projects** aur **Interview & Speaking** se practice karein.\n3. Apna **Portfolio & QR** share karein aur **Community & Chat** mein mentors se judein.\n[[NAV:dashboard|Dashboard Kholein]] [[NAV:dream-track|Career Goal]] [[NAV:portfolio|QR Portfolio]]`;
      }
      return `### "${prompt}" par Hinglish Help\n• Main har user (Guest, Student, Mentor, Recruiter ya Admin) ke kisi bhi sawal — coding, concepts, interview prep, career ya writing — ka jawab dene ke liye ready hoon.\n• Abhi live AI server offline hai, isliye detailed open-ended jawab ke liye backend (\`python run_server.py\`) ko Gemini/Groq key ke saath connect karein.`;
    }

    if (!portalAsk) {
      return `### "${prompt}"\n• I can help any user (Guest, Student, Mentor, Recruiter, or Admin) with any general, coding, technical, interview, career, or platform question.\n• Live Gemini/Groq AI is currently offline — start \`python run_server.py\` with a valid API key to unlock full open-ended explanations on every topic.`;
    }

    if (st.isAuthenticated && st.authRole === 'admin') {
      return `### Admin Quick Guide\n1. **Admin Overview** tracks Student Conversion Funnel, Domain Pulse, Top Verified Talent, and pending Mentor/Recruiter approvals.\n2. **Users, Mentors & Team Admins** manages account access and lets you add teammates via **+ Add Team Admin**.\n3. **Jobs & Content** and **Announcements** moderate postings and broadcast platform notices.\n[[NAV:admin-dashboard|Admin Overview]] [[NAV:admin-users|Users & Team Admins]] [[NAV:admin-announcements|Announcements]]`;
    }
    if (st.isAuthenticated && st.authRole === 'recruiter') {
      return `### Recruiter Quick Guide\n1. **My Job Postings** publishes new company jobs/internships labeled **Posted by Your Name (Recruiter)**.\n2. **Applicant Pipeline** shows candidates who applied along with their verified badges and QR portfolio.\n3. **Talent Discovery** lets you scout verified students and message them directly.\n[[NAV:recruiter-postings|My Job Postings]] [[NAV:recruiter-applicants|Applicant Pipeline]] [[NAV:recruiter-talent|Talent Discovery]]`;
    }
    if (/(calibrat|setup\s+questions|questions\s+page|first\s+time|returning|again\s+after\s+log)/.test(low)) {
      return `### How One-Time Setup Questions Work\n1. **First-time students** who upload a resume during initial onboarding see **Quick Setup Questions** once so AMPRIORA tailors their Career Goal roadmap.\n2. **Returning students** who sign out and log back in — or already calibrated — skip questions and enter **Dashboard** straight away with saved resume and skills intact.\n3. Re-uploading a resume later inside **My Profile** updates skills in place without sending you back to questions.\n[[NAV:dashboard|Open Dashboard]] [[NAV:profile|My Profile]]`;
    }
    if (/(pitch|30\s*s|30\s*second|voice|music|audio|sound)/.test(low)) {
      return `### 30-Second Voice Pitch & Clean Audio\n1. Open **Interview & Speaking → Speaking & 30s Pitch** to record and save your 30-second intro.\n2. In **Portfolio & QR**, clicking **▶ Play 30s Pitch** plays your recording (or automatically speaks a clean intro preview from your verified skills until you record one), and **Update Pitch** opens the recorder.\n3. Background music has been removed across AMPRIORA for faster loading.\n[[NAV:personality|Record 30s Pitch]] [[NAV:portfolio|Open Portfolio & QR]]`;
    }
    if (!st.isAuthenticated) {
      if (/(create|sign\s*up|register|otp|start)/.test(low)) {
        return `### Create Your Account in 3 Easy Steps\n1. Click **Create Account** and pick **Student** or **Mentor**.\n2. Students verify once with a **6-digit Email OTP** on signup (no OTP needed later on Log In).\n3. Upload your resume and complete the **one-time Quick Setup Questions** — future logins go straight to your Dashboard.\n[[NAV:signup|Create Account]] [[NAV:login|Log In]]`;
      }
      if (/(google|log\s*in|sign\s*in|password|forgot)/.test(low)) {
        return `### Easy Ways to Log In\n1. Open **Log In** and select **Student** or **Mentor**.\n2. Sign in with **Email + Password** or **Continue with Google** — returning users land directly on their own isolated Dashboard.\n3. Use **Reset Password** anytime via Email OTP if needed.\n[[NAV:login|Open Log In]] [[NAV:forgot-password|Reset Password]]`;
      }
      if (/(mentor|student|difference|which)/.test(low)) {
        return `### Student vs Mentor — Which Should You Pick?\n• **Student:** Verified resume skills, AI Career Goal roadmap, Skill Tests, Interview & Speaking, live QR Portfolio & 30s pitch, and 1-on-1 Mentor chat.\n• **Mentor:** Review student 48h Mini Projects, post Jobs & Teams, host 1-on-1 coaching sessions, and reply to Student Messages.\n[[NAV:signup|Create Account]] [[NAV:login|Log In]]`;
      }
      return `### Welcome to AMPRIORA — How It Works\n1. **Sign Up** and verify once, then upload your resume and finish **one-time Quick Setup Questions**.\n2. Set a **Career Goal** to see exact skill gaps on your **Dashboard**.\n3. Pass **Skill Tests**, practice **Interview & Speaking**, and share your live **Portfolio & QR**.\n[[NAV:signup|Get Started Free]] [[NAV:login|Log In]]`;
    }

    if (st.authRole === 'mentor') {
      if (/(chat|dm|message|community|empty|student\s+message)/.test(low)) {
        return `### Student Messages & Clean Community\n1. Open **Student Messages** — sample/demo clutter has been removed, so only real posts and real DMs appear.\n2. Click **+ New DM** or **Message** next to any registered student to exchange live two-way messages.\n[[NAV:community|Open Student Messages]] [[NAV:mentor-mentees|My Students]]`;
      }
      return `### Mentor Quick Guide\n1. **Submissions to Review** scores student 48h Mini Projects.\n2. **1-on-1 Sessions** manages upcoming coaching slots.\n3. **Student Messages** lets you chat directly with registered students using **+ New DM**.\n[[NAV:mentor-reviews|Submissions to Review]] [[NAV:mentor-sessions|1-on-1 Sessions]] [[NAV:community|Student Messages]]`;
    }

    if (/(resume|cv|upload)/.test(low)) {
      return `### Manage or Build Your Resume\n1. Open **My Profile** to upload/re-scan your PDF/DOCX resume and view cleanly grouped verified skills (calibrated accounts stay right in Profile).\n2. Open **Resume Builder** to export a tailored ATS resume across 6 templates.\n[[NAV:profile|Open My Profile]] [[NAV:resume|Open Resume Builder]]`;
    }
    if (/(qr|portfolio|share|link)/.test(low)) {
      return `### Share Your Verified Portfolio & QR\n1. Open **Portfolio & QR** under *Connect & Share*.\n2. Your scannable QR card, public `/u/slug` link, verified skills, and **30s Voice Pitch Proof** update automatically for every user.\n[[NAV:portfolio|Open Portfolio & QR]] [[NAV:profile|Update Profile]]`;
    }
    if (/(interview|hr|gd|aptitude|speaking|viva|technical)/.test(low)) {
      return `### Practice Interviews & 30s Pitch\n1. Open **Interview & Speaking** under *Build & Prove*.\n2. Switch across tabs: **Overview**, **Aptitude Test**, **Group Discussion**, **HR Practice**, **Technical Q&A**, and **Speaking & 30s Pitch**.\n[[NAV:interview|Open Interview & Speaking]] [[NAV:interview-hr|HR Practice]] [[NAV:personality|30s Pitch]]`;
    }
    if (/(test|skill|badge|certificate)/.test(low)) {
      return `### Earn Verified Skill Badges\n1. Open **Skill Tests** under *Build & Prove*.\n2. Score **75%+** on any skill test to verify that skill on **My Profile** and **Portfolio & QR**.\n[[NAV:assessments|Open Skill Tests]] [[NAV:dream-track|Check Career Goal]]`;
    }
    if (/(project|sprint|48h|mini\s+project)/.test(low)) {
      return `### Build 48h Mini Projects\n1. Open **Mini Projects** under *Build & Prove* to complete a 48-hour proof challenge.\n2. Submit your link or repo for mentor review and showcase it on your **Portfolio & QR**.\n[[NAV:proof-sprints|Open Mini Projects]]`;
    }
    if (/(job|internship|opportunit|hackathon|team)/.test(low)) {
      return `### Browse Jobs & Hackathon Teams\n1. Open **Jobs & Teams** under *Connect & Share*.\n2. View matched roles and join or form hackathon teams.\n[[NAV:opportunities|Open Jobs & Teams]]`;
    }
    if (/(community|chat|dm|direct\s+message|empty|mentor|session|help|doubt|message)/.test(low)) {
      return `### Real Mentors, Community & Direct Messaging\n1. Open **Community & Chat** under *Connect & Share* — demo posts were removed so only real student & mentor messages appear.\n2. Click **+ New DM** or **Message** on a mentor/student card for real two-way chat, or book a **1-on-1 session**.\n[[NAV:community|Open Community & Chat]]`;
    }
    return `### Recommended Order on AMPRIORA\n1. **Start Here:** Follow the 4-Step Guide on **Dashboard**, set your **Career Goal**, and keep skills sharp in **My Profile**.\n2. **Build & Prove:** Pass **Skill Tests**, finish **Mini Projects**, practice in **Interview & Speaking**, and craft your **Resume Builder**.\n3. **Connect & Share:** Share your live **Portfolio & QR** (with 30s pitch) and message mentors via **Community & Chat**.\n[[NAV:dashboard|Open Dashboard]] [[NAV:dream-track|Career Goal]] [[NAV:portfolio|Portfolio & QR]]`;
  }

  function syncSiteAssistantWidget() {
    if (typeof document === 'undefined' || !document.body) return;
    const st = S.get();
    const curScope = _getAIUserScopeKey(st);
    if (lastAssistantUserScope && lastAssistantUserScope !== curScope) {
      siteAssistantTurns.length = 0;
      siteAssistantSessionId = '';
    }
    lastAssistantUserScope = curScope;
    if (!siteAssistantSessionId) {
      siteAssistantSessionId = `guide-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    }

    let fab = document.getElementById('amp-site-ai-fab');
    if (!fab) {
      fab = document.createElement('button');
      fab.id = 'amp-site-ai-fab';
      fab.type = 'button';
      fab.className = 'site-ai-fab';
      fab.onclick = () => {
        siteAssistantOpen = !siteAssistantOpen;
        syncSiteAssistantWidget();
        if (siteAssistantOpen) {
          _hydrateAIHistoryFromServer('guide', S.get(), () => syncSiteAssistantWidget());
          setTimeout(() => document.getElementById('site-ai-input')?.focus(), 40);
        }
      };
      document.body.appendChild(fab);
    }

    let panel = document.getElementById('amp-site-ai-panel');
    if (!panel) {
      panel = document.createElement('aside');
      panel.id = 'amp-site-ai-panel';
      panel.className = 'site-ai-panel hidden';
      panel.setAttribute('aria-label', 'AMPRIORA Website Guide Assistant');
      panel.innerHTML = `
        <div class="site-ai-head">
          <div class="site-ai-head-title">
            <div class="site-ai-badge-icon">${ico('compass', 17)}</div>
            <div style="min-width:0;">
              <div id="site-ai-title" style="font-weight:700; font-size:0.95rem; color:var(--ink); line-height:1.2;">AMPRIORA AI Guide</div>
              <div id="site-ai-subtitle" style="font-size:0.74rem; color:var(--ink-muted); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">Ask anything or jump to any page</div>
            </div>
          </div>
          <div class="ai-studio-controls">
            <button type="button" id="site-ai-hist-toggle" class="btn btn-outline btn-sm" style="padding:4px 9px; font-size:0.72rem;">📜 History (0)</button>
            <button type="button" id="site-ai-clear" class="btn btn-outline btn-sm" style="padding:4px 9px; font-size:0.72rem; display:none;">New</button>
            <button type="button" id="site-ai-close" class="btn btn-ghost btn-sm" aria-label="Close AI Guide" style="padding:4px 8px;">✕</button>
          </div>
        </div>
        <div id="site-ai-shell" class="site-ai-shell">
          <aside id="site-ai-history-drawer" class="ai-history-drawer"></aside>
          <div class="site-ai-main">
            <div id="site-ai-body" class="site-ai-body"></div>
            <form id="site-ai-form" class="site-ai-form">
              <input id="site-ai-input" class="site-ai-input" type="text" placeholder="Ask anything in English or Hinglish..." autocomplete="off" />
              <button type="button" id="site-ai-mic" class="ai-mic-btn" title="Voice Input">🎤</button>
              <button type="submit" id="site-ai-send" class="btn btn-primary btn-sm" style="padding:8px 14px; display:inline-flex; align-items:center; gap:5px;">
                ${ico('sparkles', 14)}<span id="site-ai-send-lbl">Ask</span>
              </button>
            </form>
          </div>
        </div>
      `;
      document.body.appendChild(panel);

      const closeBtn = panel.querySelector('#site-ai-close');
      if (closeBtn) closeBtn.onclick = () => { siteAssistantOpen = false; syncSiteAssistantWidget(); };
      const clrBtn = panel.querySelector('#site-ai-clear');
      if (clrBtn) {
        clrBtn.onclick = () => {
          siteAssistantTurns.length = 0;
          siteAssistantSessionId = `guide-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
          syncSiteAssistantWidget();
        };
      }
      const histBtn = panel.querySelector('#site-ai-hist-toggle');
      if (histBtn) {
        histBtn.onclick = () => {
          siteAssistantHistoryOpen = !siteAssistantHistoryOpen;
          syncSiteAssistantWidget();
        };
      }
      const micBtn = panel.querySelector('#site-ai-mic');
      if (micBtn) {
        micBtn.onclick = () => _toggleVoiceInput('site-ai-input', 'site-ai-mic', 'auto');
      }
      const formEl = panel.querySelector('#site-ai-form');
      if (formEl) {
        formEl.onsubmit = (e) => {
          e.preventDefault();
          const inputEl = document.getElementById('site-ai-input');
          const q = (inputEl?.value || '').trim();
          if (!q || siteAssistantBusy) return;
          inputEl.value = '';
          askSiteAssistant(q);
        };
      }
    }

    fab.classList.toggle('is-open', siteAssistantOpen);
    fab.innerHTML = siteAssistantOpen
      ? `${ico('compass', 16)}<span>Close Guide</span>`
      : `${ico('sparkles', 16)}<span>AI Guide</span>`;
    panel.classList.toggle('hidden', !siteAssistantOpen);

    const subEl = document.getElementById('site-ai-subtitle');
    if (subEl) {
      if (!st.isAuthenticated) {
        subEl.textContent = 'Visitor Helper · English & Hinglish';
      } else if (st.authRole === 'admin') {
        subEl.textContent = 'Admin Helper · Approvals & Analytics';
      } else if (st.authRole === 'recruiter') {
        subEl.textContent = 'Recruiter Helper · Jobs & Candidates';
      } else if (st.authRole === 'mentor') {
        subEl.textContent = 'Mentor Helper · Reviews & Sessions';
      } else {
        const curLabel = SITE_NAV_ACTIONS[st.currentView || 'dashboard']?.label || 'Dashboard';
        subEl.textContent = `Student Helper · On ${curLabel}`;
      }
    }

    if (!siteAssistantOpen) return;

    const titleEl = document.getElementById('site-ai-title');
    if (titleEl) titleEl.textContent = 'AMPRIORA AI Guide';
    const sendLblEl = document.getElementById('site-ai-send-lbl');
    if (sendLblEl) sendLblEl.textContent = 'Ask';
    const inputEl = document.getElementById('site-ai-input');
    if (inputEl) inputEl.placeholder = 'Ask anything in English or Hinglish...';

    const guideHistList = _loadAIHistoryList('guide', st);
    const histToggleBtn = document.getElementById('site-ai-hist-toggle');
    if (histToggleBtn) {
      histToggleBtn.textContent = `📜 History (${guideHistList.length})`;
    }
    const guideShell = document.getElementById('site-ai-shell');
    if (guideShell) guideShell.classList.toggle('with-history', siteAssistantHistoryOpen);

    const { role: activeRole, name: activeUserName } = _getActiveRoleProfile(st);
    const guideUserLabel = activeUserName || (st.isAuthenticated ? activeRole.toUpperCase() : 'Guest');
    const histDrawerEl = document.getElementById('site-ai-history-drawer');
    if (histDrawerEl) {
      histDrawerEl.innerHTML = _renderHistoryDrawerHtml({
        list: guideHistList,
        activeSessionId: siteAssistantSessionId,
        userLabel: guideUserLabel,
        listId: 'site-ai-hist-list',
        newBtnId: 'site-ai-hist-new'
      });
      const newGuideBtn = document.getElementById('site-ai-hist-new');
      if (newGuideBtn) {
        newGuideBtn.onclick = () => {
          siteAssistantTurns.length = 0;
          siteAssistantSessionId = `guide-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
          syncSiteAssistantWidget();
        };
      }
      histDrawerEl.querySelectorAll('[data-hist-load]').forEach((card) => {
        card.onclick = (ev) => {
          if (ev.target?.closest('[data-hist-del]')) return;
          const sid = card.getAttribute('data-hist-load');
          const found = guideHistList.find((item) => item.session_id === sid);
          if (!found) return;
          siteAssistantSessionId = found.session_id;
          siteAssistantTurns.length = 0;
          (found.messages || []).forEach((m) =>
            siteAssistantTurns.push({ role: m.role, content: m.content, actions: m.actions || [] })
          );
          syncSiteAssistantWidget();
        };
      });
      histDrawerEl.querySelectorAll('[data-hist-del]').forEach((delBtn) => {
        delBtn.onclick = (ev) => {
          ev.stopPropagation();
          const sid = delBtn.getAttribute('data-hist-del');
          _deleteAIHistorySession('guide', sid, S.get());
          if (sid === siteAssistantSessionId) {
            siteAssistantTurns.length = 0;
            siteAssistantSessionId = `guide-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
          }
          syncSiteAssistantWidget();
        };
      });
    }

    const clearBtn = document.getElementById('site-ai-clear');
    if (clearBtn) {
      clearBtn.style.display = siteAssistantTurns.length ? 'inline-flex' : 'none';
      clearBtn.textContent = 'New';
    }

    const bodyEl = document.getElementById('site-ai-body');
    if (!bodyEl) return;

    const guideFirstName = st.isAuthenticated && activeUserName ? String(activeUserName).trim().split(/\s+/)[0] : '';
    const guideHeadline = guideFirstName ? `Hi ${guideFirstName}! How can I assist you?` : 'Hi! How can I assist you?';
    const guideDesc = !st.isAuthenticated
      ? 'Ask any question in English or Hinglish — general topics, coding, career advice, creating an account, or navigating AMPRIORA.'
      : st.authRole === 'admin'
      ? 'Ask any question in English or Hinglish — general, coding, career, or where to approve mentors/recruiters, view recruiter profiles, add Team Admins, and send announcements.'
      : st.authRole === 'recruiter'
      ? 'Ask any question in English or Hinglish — general, hiring, coding, or where to post jobs, review applicants, scout talent, and update your profile.'
      : st.authRole === 'mentor'
      ? 'Ask any question in English or Hinglish — general, technical, mentoring, or where to review student 48h Mini Projects and manage 1-on-1 sessions.'
      : 'Ask any question in English or Hinglish — coding, interviews, resume, general topics, or jump straight to your Skill Tests, 30s Pitch, and QR Portfolio.';

    const welcomeHtml = _renderAIWelcomeCard({
      iconName: 'compass',
      headline: guideHeadline,
      desc: guideDesc,
      subHint: 'Type in English or Hinglish below (or tap 🎤). History is saved privately per user.'
    });

    const turnsHtml = siteAssistantTurns.map((t, idx) => {
      if (t.role === 'user') {
        return `<div class="ai-coach-bubble user"><div class="ai-coach-bubble-head"><span class="ai-coach-bubble-role">You</span></div><div class="ai-coach-user-text">${esc(t.content)}</div></div>`;
      }
      const btns = (t.actions || [])
        .map((a) => `<button type="button" class="site-ai-nav-btn" data-nav-target="${esc(a.target)}">${ico(SITE_NAV_ACTIONS[a.target]?.icon || 'compass', 13)}<span>${esc(a.label)} →</span></button>`)
        .join('');
      return `
        <div class="ai-coach-bubble assistant">
          <div class="ai-coach-bubble-head">
            <span class="ai-coach-bubble-role">AMPRIORA AI Guide</span>
            <button type="button" class="ai-coach-copy-btn" data-guide-speak="${idx}">🔊 Listen</button>
          </div>
          ${formatAICoachMarkdown(t.content)}
          ${btns ? `<div class="site-ai-actions">${btns}</div>` : ''}
        </div>
      `;
    }).join('');

    const busyHtml = siteAssistantBusy
      ? `<div class="ai-coach-bubble assistant"><div class="ai-md-p" style="color:var(--ink-muted);">Finding the easiest path for you…</div></div>`
      : '';

    bodyEl.innerHTML = (siteAssistantTurns.length ? '' : welcomeHtml) + turnsHtml + busyHtml;

    bodyEl.querySelectorAll('[data-guide-speak]').forEach((btn) => {
      btn.onclick = () => {
        const turn = siteAssistantTurns[Number(btn.getAttribute('data-guide-speak'))];
        if (turn) _speakAIText(turn.content, _detectPromptLanguage(turn.content));
      };
    });
    bodyEl.querySelectorAll('[data-nav-target]').forEach((btn) => {
      btn.onclick = () => _executeAssistantNav(btn.getAttribute('data-nav-target') || '');
    });
    bodyEl.scrollTop = bodyEl.scrollHeight;
  }

  async function askSiteAssistant(promptText) {
    const prompt = String(promptText || '').trim();
    if (!prompt || siteAssistantBusy) return;
    const st = S.get();
    if (!siteAssistantSessionId) {
      siteAssistantSessionId = `guide-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    }
    const detectedLang = _detectPromptLanguage(prompt);
    const historySnapshot = siteAssistantTurns.slice(-6).map((t) => ({ role: t.role, content: t.content }));
    siteAssistantTurns.push({ role: 'user', content: prompt });
    siteAssistantBusy = true;
    syncSiteAssistantWidget();

    let rawReply = '';
    const isFileProto = typeof window !== 'undefined' && window.location && window.location.protocol === 'file:';
    if (!isFileProto && typeof S.askAI === 'function') {
      const res = await S.askAI('site_guide', prompt, _buildSiteAssistantContext(st), 'auto', historySnapshot, detectedLang);
      if (res && res.reply) rawReply = res.reply;
    }
    if (!rawReply) {
      rawReply = _buildOfflineSiteGuideReply(prompt, st, detectedLang);
    }

    const parsed = _extractAssistantActions(rawReply, prompt, st);
    siteAssistantTurns.push({
      role: 'assistant',
      content: parsed.text,
      actions: parsed.actions
    });
    siteAssistantBusy = false;
    _saveAIHistorySession('guide', {
      session_id: siteAssistantSessionId,
      language: detectedLang,
      messages: siteAssistantTurns
    }, S.get());
    syncSiteAssistantWidget();
  }

  function openForgotPasswordModal() {
    const preRole = loginRole === 'mentor' || loginRole === 'recruiter' ? loginRole : 'student';
    openModal(`
      <div class="modal-card" style="max-width:480px;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
          <div>
            <span class="pill pill-accent">Account Recovery</span>
            <h2 style="font-size:1.3rem; margin-top:6px;">Reset Password</h2>
          </div>
          <button type="button" class="btn btn-ghost btn-sm" onclick="AMPRIORA_UI.closeModal()">✕</button>
        </div>
        <p id="fp-subtitle" style="font-size:0.84rem; color:var(--ink-muted); margin-bottom:14px;">Verify your account email with a 6-digit OTP to set a new password.</p>
        <form id="forgot-password-form" style="display:flex; flex-direction:column; gap:12px;">
          <div>
            <label class="field-label">Account Role</label>
            <select class="select" id="fp-role">
              <option value="student" ${preRole === 'student' ? 'selected' : ''}>Student</option>
              <option value="mentor" ${preRole === 'mentor' ? 'selected' : ''}>Mentor</option>
              <option value="recruiter" ${preRole === 'recruiter' ? 'selected' : ''}>Recruiter</option>
            </select>
          </div>
          <div>
            <label class="field-label">Registered Email</label>
            <input class="input" type="email" id="fp-email" placeholder="name@example.com" required />
          </div>
          ${renderEmailOtpBlock('fp', '', '', false)}
          <div id="fp-name-wrap">
            <label class="field-label">Registered Full Name</label>
            <input class="input" id="fp-name" placeholder="Exact full name used at signup" required />
          </div>
          <div>
            <label class="field-label">New Password</label>
            <input class="input" type="password" id="fp-pass" minlength="6" placeholder="Minimum 6 characters" required />
          </div>
          <div id="fp-error" style="display:none; font-size:0.8rem; color:var(--coral); font-weight:600;"></div>
          <button type="submit" id="fp-submit" class="btn btn-primary" style="width:100%;">Update Password →</button>
        </form>
      </div>
    `);
    let fpOtpToken = '';
    let fpOtpEmail = '';
    let fpOtpRequired = false;
    wireEmailOtpBlock({
      prefix: 'fp',
      emailInputId: 'fp-email',
      nameInputId: 'fp-name',
      roleValue: () => document.getElementById('fp-role')?.value || 'student',
      purpose: 'reset',
      onVerified: (tok, verifiedEmail) => {
        fpOtpToken = tok;
        fpOtpEmail = verifiedEmail;
      },
      onReset: () => {
        fpOtpToken = '';
        fpOtpEmail = '';
      }
    });
    if (typeof S.fetchOtpConfig === 'function') {
      S.fetchOtpConfig().then((cfg) => {
        fpOtpRequired = Boolean(cfg?.email_otp_enabled);
        const nameWrap = document.getElementById('fp-name-wrap');
        const nameInput = document.getElementById('fp-name');
        const hintEl = document.getElementById('fp-otp-hint');
        if (fpOtpRequired) {
          if (nameWrap) nameWrap.style.display = 'none';
          if (nameInput) nameInput.required = false;
          if (hintEl) hintEl.textContent = 'Required: verify account ownership via Email OTP';
        } else if (hintEl) {
          hintEl.textContent = 'Optional: Email OTP (or confirm Registered Full Name below)';
        }
      });
    }
    const fpForm = document.getElementById('forgot-password-form');
    if (fpForm) {
      fpForm.onsubmit = async (e) => {
        e.preventDefault();
        const role = document.getElementById('fp-role').value;
        const email = document.getElementById('fp-email').value.trim();
        const registeredName = (document.getElementById('fp-name')?.value || '').trim();
        const newPassword = document.getElementById('fp-pass').value;
        const errEl = document.getElementById('fp-error');
        const btn = document.getElementById('fp-submit');
        if (errEl) errEl.style.display = 'none';
        if (fpOtpRequired && (!fpOtpToken || fpOtpEmail !== email.toLowerCase())) {
          if (errEl) {
            errEl.textContent = 'Please click Send OTP and verify the 6-digit code sent to your email.';
            errEl.style.display = 'block';
          }
          return;
        }
        if (btn) { btn.disabled = true; btn.textContent = 'Updating…'; }
        const res = await S.resetPassword({ email, registeredName, role, newPassword, otpToken: fpOtpToken });
        if (btn) { btn.disabled = false; btn.textContent = 'Update Password →'; }
        if (res && res.ok) {
          closeModal();
          toast(res.message || 'Password reset! Sign in with your new password.');
        } else if (errEl) {
          errEl.textContent = res?.detail || 'Could not reset password.';
          errEl.style.display = 'block';
        }
      };
    }
  }

  function openChangePasswordModal() {
    openModal(`
      <div class="modal-card" style="max-width:440px;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
          <h2>Change Account Password</h2>
          <button type="button" class="btn btn-ghost btn-sm" onclick="AMPRIORA_UI.closeModal()">✕</button>
        </div>
        <form id="change-password-form" style="display:flex; flex-direction:column; gap:12px;">
          <div>
            <label class="field-label">Current Password</label>
            <input class="input" type="password" id="cp-current" required />
          </div>
          <div>
            <label class="field-label">New Password</label>
            <input class="input" type="password" id="cp-new" minlength="6" placeholder="Minimum 6 characters" required />
          </div>
          <div id="cp-error" style="display:none; font-size:0.8rem; color:var(--coral); font-weight:600;"></div>
          <button type="submit" class="btn btn-primary" style="width:100%;">Save New Password</button>
        </form>
      </div>
    `);
    const cpForm = document.getElementById('change-password-form');
    if (cpForm) {
      cpForm.onsubmit = async (e) => {
        e.preventDefault();
        const currentPassword = document.getElementById('cp-current').value;
        const newPassword = document.getElementById('cp-new').value;
        const errEl = document.getElementById('cp-error');
        const res = await S.changePassword({ currentPassword, newPassword });
        if (res && res.ok) {
          closeModal();
          toast('Password updated cleanly!');
        } else if (errEl) {
          errEl.textContent = res?.detail || 'Could not update password.';
          errEl.style.display = 'block';
        }
      };
    }
  }

  function openDeleteAccountModal() {
    const st = S.get();
    const role = st.authRole === 'mentor' || st.authRole === 'recruiter' ? st.authRole : 'student';
    const email =
      role === 'mentor'
        ? st.mentorProfile?.email
        : role === 'recruiter'
        ? st.recruiterProfile?.email
        : st.profile?.email;
    openModal(`
      <div class="modal-card" style="max-width:460px;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
          <h2 style="color:var(--coral);">Delete Account &amp; Free Email</h2>
          <button type="button" class="btn btn-ghost btn-sm" onclick="AMPRIORA_UI.closeModal()">✕</button>
        </div>
        <p style="font-size:0.86rem; color:var(--ink-muted); margin-bottom:14px; line-height:1.5;">
          This permanently removes your <strong>${esc(role.toUpperCase())}</strong> account (<span class="mono">${esc(email || 'current account')}</span>), profile, and test history from AMPRIORA &amp; MySQL. Afterwards, this email is freed up so you can register or sign in via Google under another role.
        </p>
        <form id="delete-account-form" style="display:flex; flex-direction:column; gap:12px;">
          <div>
            <label class="field-label">Type <strong>DELETE</strong> to confirm</label>
            <input class="input" id="da-confirm" placeholder="Type DELETE" autocomplete="off" required />
          </div>
          <div id="da-error" style="display:none; font-size:0.8rem; color:var(--coral); font-weight:600;"></div>
          <div style="display:flex; gap:10px; justify-content:flex-end;">
            <button type="button" class="btn btn-outline btn-sm" onclick="AMPRIORA_UI.closeModal()">Cancel</button>
            <button type="submit" id="da-submit" class="btn btn-coral btn-sm">Delete Account Permanently</button>
          </div>
        </form>
      </div>
    `);
    const daForm = document.getElementById('delete-account-form');
    if (daForm) {
      daForm.onsubmit = async (e) => {
        e.preventDefault();
        const val = (document.getElementById('da-confirm')?.value || '').trim();
        const errEl = document.getElementById('da-error');
        const btn = document.getElementById('da-submit');
        if (val.toUpperCase() !== 'DELETE') {
          if (errEl) {
            errEl.textContent = 'Please type DELETE to confirm permanent account removal.';
            errEl.style.display = 'block';
          }
          return;
        }
        if (errEl) errEl.style.display = 'none';
        if (btn) { btn.disabled = true; btn.textContent = 'Deleting…'; }
        const res = await S.deleteOwnAccount();
        if (btn) { btn.disabled = false; btn.textContent = 'Delete Account Permanently'; }
        if (res && res.ok) {
          closeModal();
          toast(`Account removed (${res.deletedEmail || email}). You can now log in under any role!`);
        } else if (errEl) {
          errEl.textContent = res?.detail || 'Could not delete account.';
          errEl.style.display = 'block';
        }
      };
    }
  }

  function openCommandPalette() {
    const role = S.get().authRole || 'student';
    let actions = [];
    if (role === 'mentor') {
      actions = [
        { label: 'Mentor Home Overview', run: () => S.setView('mentor-dashboard') },
        { label: 'My Students', run: () => S.setView('mentor-mentees') },
        { label: 'Submissions to Review', run: () => S.setView('mentor-reviews') },
        { label: '1-on-1 Sessions', run: () => S.setView('mentor-sessions') },
        { label: 'Student Messages', run: () => S.setView('community') },
        { label: 'Schedule New 1-on-1 Session', run: () => window.AMPRIORA_ROLES?.openNewSessionModal() },
        { label: 'Post Referral / Company Opportunity', run: () => window.AMPRIORA_CAREER?.openPostJobModal() }
      ];
    } else if (role === 'recruiter') {
      actions = [
        { label: 'Recruiter Home Overview', run: () => S.setView('recruiter-dashboard') },
        { label: 'My Job Postings', run: () => S.setView('recruiter-postings') },
        { label: 'Applicant Pipeline', run: () => S.setView('recruiter-applicants') },
        { label: 'Talent Discovery', run: () => S.setView('recruiter-talent') },
        { label: 'Company Profile', run: () => S.setView('recruiter-profile') },
        { label: 'Candidate Messages', run: () => S.setView('community') },
        { label: '+ Post Job / Internship', run: () => window.AMPRIORA_CAREER?.openPostJobModal() }
      ];
    } else if (role === 'admin') {
      actions = [
        { label: 'Admin Overview & Reports', run: () => S.setView('admin-dashboard') },
        { label: 'Users & Mentors Directory', run: () => S.setView('admin-users') },
        { label: 'Jobs & Assessment Content', run: () => S.setView('admin-content') },
        { label: 'Platform Announcements', run: () => S.setView('admin-announcements') },
        { label: 'Post Official Opportunity', run: () => window.AMPRIORA_CAREER?.openPostJobModal() }
      ];
    } else {
      actions = [
        { label: 'Dashboard', run: () => S.setView('dashboard') },
        { label: 'Career Goal & Roadmap', run: () => S.setView('dream-track') },
        { label: 'My Profile', run: () => S.setView('profile') },
        { label: 'Skills & Verification (Extracted & Verified Skills)', run: () => S.setView('skills-verification') },
        { label: 'Opportunities & Hackathon Team Finder', run: () => S.setView('opportunities') },
        { label: '48-Hour Mini Projects', run: () => S.setView('proof-sprints') },
        { label: 'AI Resume Builder', run: () => S.setView('resume') },
        { label: 'Skill Tests & Certificates', run: () => S.setView('assessments') },
        { label: 'Digital Portfolio & QR Code', run: () => S.setView('portfolio') },
        { label: 'AMPRIORA Bridge (1-on-1 Live Video Room)', run: () => navigate('bridge') },
        { label: 'Community & Messenger', run: () => S.setView('community') },
        { label: 'Speaking Practice & Feedback', run: () => S.setView('personality') },
        { label: 'Interview Practice — Home', run: () => S.setView('interview') },
        { label: 'Interview Practice — HR Interview', run: () => S.setView('interview-hr') },
        { label: 'Interview Practice — Group Discussion', run: () => S.setView('interview-gd') },
        { label: 'Interview Practice — Technical & Role Q&A (Round 04)', run: () => S.setView('interview-tech') },
        { label: 'Interview Practice — Aptitude Test', run: () => S.setView('interview-aptitude') },
        ...S.getAllTracks().map((c) => ({
          label: `Career Goal → ${c.company} (${c.role})`,
          run: () => { S.setTargetCompany(c.id); S.setView('dream-track'); toast(`Career Goal set to ${c.company}`); }
        })),
        ...(D.interviewSuite?.aptitudeSections || []).flatMap((sec) =>
          sec.topics.map((t) => ({
            label: `Aptitude · ${sec.title} → ${t.title}`,
            run: () => {
              S.setView('interview-aptitude');
              window.AMPRIORA_INTERVIEW?.openAptTopic(sec.id, t.id);
            }
          }))
        )
      ];
    }

    openModal(`
      <div class="modal-card" style="padding:22px;">
        <input class="input" id="cmd-input" style="font-size:1rem; padding:14px 16px;" placeholder="Search modules, aptitude topics, HR round, or dream companies..." autofocus />
        <div id="cmd-list" style="display:flex; flex-direction:column; gap:6px; margin-top:12px; max-height:340px; overflow-y:auto;"></div>
      </div>
    `);

    const input = document.getElementById('cmd-input');
    const list = document.getElementById('cmd-list');

    function draw(q) {
      const filtered = actions.filter((a) => a.label.toLowerCase().includes(q.toLowerCase()));
      list.innerHTML = filtered
        .map(
          (a, i) => `
        <button class="quiz-opt" data-idx="${i}" style="display:flex; justify-content:space-between; align-items:center;">
          <span>${esc(a.label)}</span>
          <span class="mono" style="font-size:0.72rem; color:var(--ink-faint);">↵</span>
        </button>
      `
        )
        .join('');
      list.querySelectorAll('button').forEach((btn) => {
        btn.onclick = () => {
          const idx = Number(btn.getAttribute('data-idx'));
          closeModal();
          filtered[idx].run();
        };
      });
    }

    draw('');
    input.focus();
    input.oninput = () => draw(input.value);
  }

  /* ---------------- APP SHELL ROUTER ---------------- */
  function renderShell() {
    const st = S.get();
    const role = st.authRole || 'student';
    const company = S.getDreamCompany();
    const readiness = S.computeReadiness(company);
    const verifiedCount = st.profile.skills.filter((s) => s.verified).length;
    const unreadChats = st.chats.reduce((acc, c) => acc + (c.unread || 0), 0);
    const pendingReviews = (st.mentorData?.reviewQueue || []).filter((r) => r.status === 'Pending').length;
    const pendingApps =
      (st.adminData?.mentorApplications || []).filter((a) => a.status === 'Pending').length +
      (st.adminData?.recruiterApplications || []).filter((a) => a.status === 'Pending').length;
    const myRecruiterUid = Number(st.recruiterProfile?.userId || 0);
    const myRecruiterName = String(st.recruiterProfile?.name || '').trim().toLowerCase();
    const myRecruiterOrg = String(st.recruiterProfile?.org || '').trim().toLowerCase();
    const recruiterJobsCount = (st.postedOpportunities || []).filter(
      (o) =>
        (myRecruiterUid && Number(o.postedByUserId) === myRecruiterUid) ||
        (myRecruiterName && String(o.postedBy || '').toLowerCase().includes(myRecruiterName)) ||
        (myRecruiterOrg && String(o.org || '').toLowerCase() === myRecruiterOrg)
    ).length;
    const applicantsCount = (st.recruiterData?.applicants || []).length;

    const badgeValues = {
      readiness: readiness.hasTarget ? readiness.overallPct + '%' : 'Set Goal',
      skillsCount: st.profile.skills.length,
      opps: (st.postedOpportunities || []).length,
      badges: verifiedCount,
      chats: unreadChats || '',
      mentees: (st.mentorData?.mentees || []).length,
      pendingReviews: pendingReviews || '',
      recruiterJobs: recruiterJobsCount,
      applicants: applicantsCount || '',
      usersCount: (st.adminData?.users || []).length
    };

    const viewMap = {
      dashboard: renderDashboard,
      profile: window.AMPRIORA_CAREER.renderProfile,
      'skills-verification': window.AMPRIORA_CAREER.renderSkillsVerification,
      'dream-track': window.AMPRIORA_CAREER.renderDreamTrack,
      opportunities: window.AMPRIORA_CAREER.renderOpportunities,
      'proof-sprints': window.AMPRIORA_CAREER.renderProofSprints,
      resume: window.AMPRIORA_CAREER.renderResumeBuilder,
      assessments: window.AMPRIORA_GROWTH.renderAssessments,
      portfolio: window.AMPRIORA_GROWTH.renderSmartPortfolio,
      bridge: () => (window.AMPRIORA_BRIDGE ? window.AMPRIORA_BRIDGE.renderBridgeView() : '<div class="card">Loading AMPRIORA Bridge…</div>'),
      community: window.AMPRIORA_GROWTH.renderCommunity,
      personality: window.AMPRIORA_GROWTH.renderPersonality,
      interview: window.AMPRIORA_INTERVIEW.renderHub,
      'interview-hr': window.AMPRIORA_INTERVIEW.renderHRRound,
      'interview-gd': window.AMPRIORA_INTERVIEW.renderGDRound,
      'interview-tech': window.AMPRIORA_INTERVIEW.renderTechVivaRound,
      'interview-aptitude': window.AMPRIORA_INTERVIEW.renderAptitudeRound,
      'mentor-dashboard': window.AMPRIORA_ROLES.renderMentorDashboard,
      'mentor-profile': window.AMPRIORA_ROLES.renderMentorProfile,
      'mentor-mentees': window.AMPRIORA_ROLES.renderMentorMentees,
      'mentor-reviews': window.AMPRIORA_ROLES.renderMentorReviews,
      'mentor-sessions': window.AMPRIORA_ROLES.renderMentorSessions,
      'recruiter-dashboard': window.AMPRIORA_ROLES.renderRecruiterDashboard,
      'recruiter-postings': window.AMPRIORA_ROLES.renderRecruiterPostings,
      'recruiter-applicants': window.AMPRIORA_ROLES.renderRecruiterApplicants,
      'recruiter-talent': window.AMPRIORA_ROLES.renderRecruiterTalent,
      'recruiter-profile': window.AMPRIORA_ROLES.renderRecruiterProfile,
      'admin-dashboard': window.AMPRIORA_ROLES.renderAdminDashboard,
      'admin-users': window.AMPRIORA_ROLES.renderAdminUsers,
      'admin-content': window.AMPRIORA_ROLES.renderAdminContent,
      'admin-announcements': window.AMPRIORA_ROLES.renderAdminAnnouncements
    };

    const defaultView =
      role === 'mentor'
        ? 'mentor-dashboard'
        : role === 'recruiter'
        ? 'recruiter-dashboard'
        : role === 'admin'
        ? 'admin-dashboard'
        : 'dashboard';
    const mentorAllowed = new Set(['mentor-dashboard', 'mentor-profile', 'mentor-mentees', 'mentor-reviews', 'mentor-sessions', 'bridge', 'opportunities', 'community']);
    const recruiterAllowed = new Set(['recruiter-dashboard', 'recruiter-postings', 'recruiter-applicants', 'recruiter-talent', 'recruiter-profile', 'bridge', 'opportunities', 'community']);
    const adminAllowed = new Set(['admin-dashboard', 'admin-users', 'admin-content', 'admin-announcements', 'bridge', 'opportunities']);
    let resolvedView = st.currentView;
    if (role === 'mentor' && !mentorAllowed.has(resolvedView)) resolvedView = 'mentor-dashboard';
    else if (role === 'recruiter' && !recruiterAllowed.has(resolvedView)) resolvedView = 'recruiter-dashboard';
    else if (role === 'admin' && !adminAllowed.has(resolvedView)) resolvedView = 'admin-dashboard';
    else if (role === 'student' && (resolvedView.startsWith('mentor-') || resolvedView.startsWith('recruiter-') || resolvedView.startsWith('admin-'))) resolvedView = 'dashboard';
    const viewFn = viewMap[resolvedView] || viewMap[defaultView] || renderDashboard;

    const navSections =
      role === 'mentor'
        ? MENTOR_NAV_SECTIONS
        : role === 'recruiter'
        ? RECRUITER_NAV_SECTIONS
        : role === 'admin'
        ? ADMIN_NAV_SECTIONS
        : NAV_SECTIONS;

    const activeUser =
      role === 'mentor'
        ? st.mentorProfile || D.mentorProfile
        : role === 'recruiter'
        ? st.recruiterProfile || D.recruiterProfile
        : role === 'admin'
          ? st.adminProfile || D.adminProfile
          : st.profile;

    const sidebarSummaryBox =
      role === 'mentor'
        ? `
          <div class="rail-readiness-box">
            <div style="display:flex; justify-content:space-between; font-size:0.72rem; color:var(--ink-muted); margin-bottom:4px; font-weight:600;">
              <span>MENTOR PORTAL</span>
              <span class="mono" style="color:var(--emerald); font-weight:700;">${(st.mentorProfile?.sessionsCompleted || 0)} done</span>
            </div>
            <div style="font-weight:700; font-size:0.92rem;">${(st.mentorData?.mentees || []).length} My Students</div>
            <div style="font-size:0.76rem; color:var(--ink-muted); margin-top:4px;">${pendingReviews} pending review${pendingReviews === 1 ? '' : 's'}</div>
          </div>
        `
        : role === 'recruiter'
        ? `
          <div class="rail-readiness-box">
            <div style="display:flex; justify-content:space-between; font-size:0.72rem; color:var(--ink-muted); margin-bottom:4px; font-weight:600;">
              <span>RECRUITER HUB</span>
              <span class="mono" style="color:${(st.recruiterProfile?.verificationStatus || 'pending') === 'verified' ? 'var(--emerald)' : 'var(--amber)'}; font-weight:700;">${(st.recruiterProfile?.verificationStatus || 'pending') === 'verified' ? 'VERIFIED' : 'PENDING'}</span>
            </div>
            <div style="font-weight:700; font-size:0.92rem;">${esc(st.recruiterProfile?.org || 'Partner Company')}</div>
            <div style="font-size:0.76rem; color:var(--ink-muted); margin-top:4px;">${recruiterJobsCount} posting${recruiterJobsCount === 1 ? '' : 's'} · ${applicantsCount} applicant${applicantsCount === 1 ? '' : 's'}</div>
          </div>
        `
        : role === 'admin'
          ? `
          <div class="rail-readiness-box">
            <div style="display:flex; justify-content:space-between; font-size:0.72rem; color:var(--ink-muted); margin-bottom:4px; font-weight:600;">
              <span>ADMIN CONTROL</span>
              <span class="mono" style="color:var(--coral); font-weight:700;">LIVE</span>
            </div>
            <div style="font-weight:700; font-size:0.92rem;">${(st.adminData?.users || []).length} Active Accounts</div>
            <div style="font-size:0.76rem; color:var(--ink-muted); margin-top:4px;">${pendingApps} approval${pendingApps === 1 ? '' : 's'} pending</div>
          </div>
        `
          : `
          <div class="rail-readiness-box">
            <div style="display:flex; justify-content:space-between; font-size:0.72rem; color:var(--ink-muted); margin-bottom:4px; font-weight:600;">
              <span>DREAM TARGET</span>
              <span class="mono" style="color:var(--accent); font-weight:700;">${readiness.hasTarget ? `${readiness.overallPct}%` : 'Not Set'}</span>
            </div>
            <div style="font-weight:700; font-size:0.92rem; margin-bottom:8px;">${readiness.hasTarget ? esc(company.company) : 'Choose a Target'}</div>
            <div class="progress-track" style="height:6px; background:rgba(29,78,216,0.14);">
              <div class="progress-fill" style="width:${readiness.hasTarget ? readiness.overallPct : 0}%;"></div>
            </div>
          </div>
        `;

    const topbarChips =
      role === 'mentor'
        ? `
          <span class="telemetry-chip">★ ${esc((st.mentorProfile || D.mentorProfile).rating)}</span>
          <span class="telemetry-chip mono">${(st.mentorProfile || D.mentorProfile).sessionsCompleted} Sessions</span>
        `
        : role === 'recruiter'
        ? `
          <span class="telemetry-chip">🏢 ${esc(st.recruiterProfile?.org || 'Recruiter')}</span>
          <span class="telemetry-chip mono">${applicantsCount} Applicants</span>
        `
        : role === 'admin'
          ? `
          <span class="telemetry-chip">🛡 Admin</span>
          <span class="telemetry-chip mono">${(st.adminData?.users || []).length} Users</span>
        `
          : `
          <span class="telemetry-chip">${ico('flame', 14)} ${st.profile.streakDays}d</span>
          <span class="telemetry-chip mono">${st.profile.xp} XP</span>
        `;

    return `
      <div class="app-shell">
        <aside class="rail ${mobileNavOpen ? 'open' : ''}">
          <div class="rail-brand">
            <a href="#" class="brand-mark" onclick="AMPRIORA_STATE.setView('${defaultView}'); return false;">
              <span class="brand-cube">A↗</span>
              <span>AMPRIORA</span>
            </a>
            <button class="btn btn-ghost btn-sm" style="color:#94a3b8;" onclick="AMPRIORA_UI.toggleMobileNav(false)" title="Close menu">✕</button>
          </div>

          ${sidebarSummaryBox}

          <nav class="rail-nav" aria-label="Main Navigation">
            ${navSections.map(
              (sec) => `
              <div class="rail-section-label">${sec.label}</div>
              ${sec.items
                .map((item) => {
                  const b = item.badgeKey ? badgeValues[item.badgeKey] : '';
                  const isActive = st.currentView === item.id || (Array.isArray(item.matchViews) && item.matchViews.includes(st.currentView));
                  return `
                  <button class="nav-item ${isActive ? 'active' : ''}"
                    onclick="AMPRIORA_UI.navigate('${item.id}')">
                    <span class="nav-left">${ico(item.icon, 16)}<span>${item.label}</span></span>
                    ${b !== '' && b !== 0 ? `<span class="nav-badge">${b}</span>` : ''}
                  </button>
                `;
                })
                .join('')}
            `
            ).join('')}
          </nav>

          <div style="border-top:1px solid var(--border); padding-top:12px; display:flex; flex-direction:column; gap:6px;">
            <a class="nav-item" href="gallery.html?from=dashboard" style="text-decoration:none;">
              <span class="nav-left">${ico('users', 15)}<span>Group Gallery</span></span>
            </a>
            <a class="nav-item" href="policies.html?from=dashboard" style="text-decoration:none;">
              <span class="nav-left">${ico('shield', 15)}<span>Trust &amp; Policies</span></span>
            </a>
            <button class="nav-item" onclick="AMPRIORA_STATE.setPublicPage('login')">
              <span class="nav-left">${ico('refresh', 15)}<span>Switch Role</span></span>
            </button>
            <button class="nav-item" onclick="AMPRIORA_STATE.signOut()">
              <span class="nav-left">${ico('logout', 15)}<span>Sign Out</span></span>
            </button>
          </div>
        </aside>

        <div class="main-area">
          <header class="topbar">
            <div class="topbar-left">
              <button class="mobile-menu-btn" onclick="AMPRIORA_UI.toggleMobileNav(true)">☰</button>
              <button class="cmd-trigger" onclick="AMPRIORA_UI.openCommandPalette()" aria-label="Search AMPRIORA">
                <span class="cmd-trigger-left">
                  ${ico('search', 16)}
                  <span>${role === 'mentor' ? 'Search students, submissions, sessions…' : role === 'recruiter' ? 'Search applicants, skills, postings…' : role === 'admin' ? 'Search users, moderation, notices…' : 'Search Career Goal, Skill Tests, Resume, Interviews…'}</span>
                </span>
                <kbd>Ctrl K</kbd>
              </button>
            </div>
            <div class="topbar-right">
              ${topbarChips}
              ${(() => {
                const unreadNotifs = typeof S.getUnreadNotificationCount === 'function' ? S.getUnreadNotificationCount() : 0;
                return `
                  <button type="button" id="topbar-notif-btn" class="btn btn-outline btn-sm amp-notif-btn ${unreadNotifs > 0 ? 'has-unread' : ''}" onclick="AMPRIORA_UI.openNotificationsModal()" title="Notifications & Proof Alerts" aria-label="Notifications">
                    ${ico('bell', 15)}
                    ${unreadNotifs > 0 ? `<span class="amp-notif-dot">${unreadNotifs > 9 ? '9+' : unreadNotifs}</span>` : ''}
                  </button>
                `;
              })()}
              <button class="btn btn-outline btn-sm" onclick="AMPRIORA_UI.openAICoachModal()" title="Ask AMPRIORA AI Coach">
                ${ico('sparkles', 15)} AI Coach
              </button>
              <button class="btn btn-outline btn-sm" onclick="AMPRIORA_STATE.toggleTheme()" title="${st.theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}" aria-label="Toggle Light or Dark mode" style="padding:7px 10px;">
                ${ico(st.theme === 'dark' ? 'sun' : 'moon', 15)}
              </button>
              ${role === 'student' ? `<button class="btn btn-outline btn-sm" onclick="AMPRIORA_STATE.setView('portfolio')" title="Open Digital Portfolio & QR">${ico('qr', 15)} QR</button>` : ''}
              <button class="btn btn-ghost btn-sm" onclick="AMPRIORA_STATE.setView('${role === 'student' ? 'profile' : defaultView}')" style="padding:4px 8px;">
                <span class="avatar" style="width:32px; height:32px; border-radius:9px; background:var(--grad-primary); font-size:0.75rem;">${initials(activeUser.name)}</span>
                <span style="font-weight:600; font-size:0.86rem;">${esc(activeUser.name.split(' ')[0])}</span>
              </button>
            </div>
          </header>

          <main class="content-stage">
            ${
              (() => {
                const pendingBridge = S.getPendingBridge?.() || '';
                const showBridgeHomeBar = ['mentor-dashboard', 'recruiter-dashboard', 'admin-dashboard'].includes(resolvedView);
                const isGuestSession = role === 'student' && (st.profile?.isGuest || String(st.profile?.email || '').toLowerCase().endsWith('@guest.ampriora.local'));
                let headHtml = '';
                if (isGuestSession && resolvedView !== 'bridge') {
                  headHtml += `
                    <div class="card" style="margin-bottom:14px; padding:11px 16px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; border:1px solid rgba(52,211,153,0.42); background:linear-gradient(135deg, color-mix(in srgb, var(--emerald-soft) 55%, var(--bg-card)), var(--bg-card));">
                      <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
                        <span class="pill pill-emerald">👤 Guest Mode</span>
                        <span style="font-size:0.86rem; color:var(--ink);">Temporary session — explore dashboards or join AMPRIORA Bridge calls freely.</span>
                      </div>
                      <button type="button" class="btn btn-primary btn-sm" onclick="AMPRIORA_STATE.signOut(); AMPRIORA_UI.goSignup('student'); if(/^https?:/i.test(location.protocol)) location.href='signup.html';">Create Free Account →</button>
                    </div>
                  `;
                }
                if (pendingBridge && resolvedView !== 'bridge') {
                  headHtml += `
                    <div class="card amp-bridge-invite-banner">
                      <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
                        <span class="pill pill-emerald">🎥 Meeting Invite Ready</span>
                        <strong style="font-size:0.92rem;">You opened an AMPRIORA Bridge invite link</strong>
                      </div>
                      <div style="display:flex; gap:8px; flex-wrap:wrap;">
                        <button type="button" class="btn btn-primary btn-sm" onclick="AMPRIORA_BRIDGE.openBridgeLobbyWithRoom('${esc(pendingBridge)}')">Join Meeting Now →</button>
                        <button type="button" class="btn btn-ghost btn-sm" onclick="AMPRIORA_STATE.clearPendingBridge(); AMPRIORA_UI.render();">Dismiss</button>
                      </div>
                    </div>
                  `;
                }
                if (showBridgeHomeBar && window.AMPRIORA_BRIDGE?.renderDashboardBridgeBar) {
                  headHtml += window.AMPRIORA_BRIDGE.renderDashboardBridgeBar();
                }
                return headHtml;
              })()
            }
            ${viewFn()}
          </main>
        </div>
      </div>
    `;
  }

  function _applyPageAnimations(isRouteChange, restart = false) {
    if ((!isRouteChange && !forceNextAnimation) || typeof document === 'undefined') return;
    forceNextAnimation = false;
    const app = document.getElementById('app');
    if (!app) return;

    const stage = app.querySelector('.content-stage');
    if (restart) {
      if (stage) stage.classList.remove('amp-stage-enter');
      app.classList.remove('amp-animate-bars');
      app.querySelectorAll('.amp-stagger, .amp-scroll-reveal, .is-revealed, .amp-nav-enter').forEach((el) => {
        el.classList.remove('amp-stagger', 'amp-scroll-reveal', 'is-revealed', 'amp-nav-enter');
        el.style.removeProperty('--amp-delay');
      });
      void app.offsetWidth;
    }

    if (stage) {
      stage.classList.add('amp-stage-enter');
    } else {
      app.classList.add('amp-animate-bars');
    }

    if (!shellAnimated && app.querySelector('.rail')) {
      shellAnimated = true;
      app.querySelectorAll('.rail-readiness-box, .rail .nav-item').forEach((el, idx) => {
        el.style.setProperty('--amp-delay', `${Math.min(idx, 14) * 32}ms`);
        el.classList.add('amp-nav-enter');
      });
      app.querySelectorAll('.topbar-right > *').forEach((el, idx) => {
        el.style.setProperty('--amp-delay', `${Math.min(idx, 8) * 55}ms`);
        el.classList.add('amp-stagger');
      });
    }

    if (revealObserver) {
      revealObserver.disconnect();
    }

    const rawTargets = app.querySelectorAll(
      '.tab-strip, .bento-asymmetric > *, .bento-grid > *, .grid-2 > *, .grid-3 > *, .card, .bix-topbar, .bix-section-card, .bix-sidebar, .bix-topic-link, .flow-step, .faq-item, .prof-skill-card, .prof-gap-item, .roadmap-task, .portfolio-showcase, .resume-paper, .chat-box, .quiz-opt, .hero-metric, .landing-section > *, .auth-showcase > *'
    );
    const seen = new Set();
    const targets = [];
    rawTargets.forEach((el) => {
      if (seen.has(el)) return;
      if (el.closest('.trajectory-preview') || el.closest('.auth-card')) return;
      seen.add(el);
      targets.push(el);
    });

    const vh = window.innerHeight || 900;
    const canObserve = typeof window.IntersectionObserver === 'function';
    if (canObserve) {
      document.documentElement.classList.add('amp-io-ready');
      if (!revealObserver) {
        revealObserver = new window.IntersectionObserver(
          (entries) => {
            entries.forEach((entry) => {
              if (entry.isIntersecting) {
                entry.target.classList.add('is-revealed');
                revealObserver.unobserve(entry.target);
              }
            });
          },
          { threshold: 0.04, rootMargin: '0px 0px -16px 0px' }
        );
      }
    }

    let aboveIdx = 0;
    targets.forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.top < vh * 0.98 || !canObserve) {
        el.style.setProperty('--amp-delay', `${Math.min(aboveIdx, 6) * 45}ms`);
        el.classList.add('amp-stagger');
        aboveIdx += 1;
      } else {
        el.style.setProperty('--amp-delay', '30ms');
        el.classList.add('amp-scroll-reveal');
        revealObserver.observe(el);
      }
    });
  }

  function render() {
    const app = document.getElementById('app');
    if (!app) return;
    const st = S.get();
    document.documentElement.setAttribute('data-theme', st.theme);

    if (typeof S.isSessionPending === 'function' && S.isSessionPending()) {
      if (!app.dataset.sessionLoading) {
        app.dataset.sessionLoading = '1';
        app.innerHTML = renderDashboardLoaderMarkup();
      }
      return;
    }
    delete app.dataset.sessionLoading;
    S.syncPortalSecurityShield?.();

    const routeKey = st.publicPage === 'calibration'
      ? 'pub:calibration'
      : st.isAuthenticated
      ? `auth:${st.authRole || 'student'}:${st.currentView || 'dashboard'}`
      : `pub:${st.publicPage || 'landing'}`;
    const isRouteChange = routeKey !== lastAnimatedRouteKey;

    const activeId = document.activeElement?.id || '';
    const isBridgeInput = ['dash-bridge-paste', 'bridge-paste-link', 'bridge-join-name'].includes(activeId);
    if (
      !isRouteChange &&
      (!st.isAuthenticated || isBridgeInput) &&
      document.activeElement &&
      app.contains(document.activeElement) &&
      /^(INPUT|TEXTAREA|SELECT)$/i.test(document.activeElement.tagName)
    ) {
      return;
    }
    const savedDashPaste = typeof document !== 'undefined' ? (document.getElementById('dash-bridge-paste')?.value || '') : '';
    const savedLobbyPaste = typeof document !== 'undefined' ? (document.getElementById('bridge-paste-link')?.value || '') : '';
    lastAnimatedRouteKey = routeKey;

    if (st.publicPage === 'calibration') {
      if (lastPublicRendered !== 'calibration') animateAuthRise = true;
      lastPublicRendered = 'calibration';
      app.innerHTML = renderCalibrationPage();
      wireCalibrationListeners();
      window.AMPRIORA_3D?.initAuroraAuth('auth-aurora-canvas', { role: 'student', mode: 'signup' });
    } else if (st.isAuthenticated) {
      lastPublicRendered = '';
      S.syncPortalSecurityShield?.();
      app.innerHTML = renderShell();
      if (savedDashPaste) {
        const dp = document.getElementById('dash-bridge-paste');
        if (dp && !dp.value) dp.value = savedDashPaste;
      }
      if (savedLobbyPaste) {
        const lp = document.getElementById('bridge-paste-link');
        if (lp && !lp.value) lp.value = savedLobbyPaste;
      }
      if (st.currentView === 'portfolio') {
        window.AMPRIORA_GROWTH.hydrateQR();
        window.AMPRIORA_GROWTH.hydratePortfolioAnimations?.();
      } else if (st.currentView === 'dashboard' && dashTab === 'gaps') {
        window.AMPRIORA_3D?.initSkillPolyhedron('dash-3d-canvas', st.profile.skills);
      }
    } else if (st.publicPage === 'admin-login') {
      if (lastPublicRendered !== 'admin-login') animateAuthRise = true;
      lastPublicRendered = 'admin-login';
      app.innerHTML = renderAdminLoginPage();
      wireAdminLoginListeners();
      window.AMPRIORA_3D?.initAuroraAuth('auth-aurora-canvas', { role: 'mentor', mode: 'login' });
    } else if (st.publicPage === 'login') {
      S.syncPortalSecurityShield?.();
      if (lastPublicRendered !== 'login') animateAuthRise = true;
      lastPublicRendered = 'login';
      app.innerHTML = renderLoginPage();
      wireAuthListeners();
      window.AMPRIORA_3D?.initAuroraAuth('auth-aurora-canvas', { role: loginRole, mode: 'login' });
    } else if (st.publicPage === 'signup') {
      if (lastPublicRendered !== 'signup') animateAuthRise = true;
      lastPublicRendered = 'signup';
      app.innerHTML = renderSignupPage();
      wireAuthListeners();
      window.AMPRIORA_3D?.initAuroraAuth('auth-aurora-canvas', { role: 'student', mode: 'signup' });
    } else {
      lastPublicRendered = 'landing';
      animateAuthRise = true;
      app.innerHTML = renderLanding();
      window.AMPRIORA_3D?.initHeroBgVideo('hero-bg-canvas', 'hero-bg-video');
      const previewTracks = getLandingPreviewTracks();
      const simCompany = previewTracks.find((c) => c.id === landingSimCompanyId) || previewTracks[0];
      window.AMPRIORA_3D?.initConstellation('hero-3d-canvas', {
        radius: 120,
        edgeThreshold: 96,
        labels: ['Profile', simCompany.company, ...simCompany.requiredSkills.slice(0, 4).map((s) => s.name.split(' ')[0]), 'QR Pass']
      });
    }
    _applyPageAnimations(isRouteChange);
    window.AMPRIORA_3D?.attachTiltCards();
    syncSiteAssistantWidget();
  }

  function goSignup(role = 'student') {
    signupDraft.role = role === 'mentor' || role === 'recruiter' ? role : 'student';
    signupDraft.step = 1;
    signupDraft.mode = 'choose';
    signupDraft.name = '';
    signupDraft.university = '';
    signupDraft.email = '';
    signupDraft.password = '';
    signupDraft.otpToken = '';
    signupDraft.otpVerifiedEmail = '';
    animateAuthRise = true;
    S.setPublicPage('signup');
  }

  function navigate(viewId) {
    mobileNavOpen = false;
    if (viewId === 'bridge' && window.AMPRIORA_BRIDGE?.startLobbySequence) {
      const pending = S.getPendingBridge?.() || '';
      window.AMPRIORA_BRIDGE.startLobbySequence(true, pending);
    }
    S.setView(viewId);
  }

  function toggleMobileNav(open) {
    mobileNavOpen = open;
    render();
  }

  function setLandingSim(companyId) {
    landingSimCompanyId = companyId;
    render();
  }

  function setLandingPillar(idx) {
    landingPillarIdx = idx;
    render();
  }

  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (S.get().isAuthenticated) openCommandPalette();
    }
    if (e.key === 'Escape') {
      closeModal();
      if (siteAssistantOpen) {
        siteAssistantOpen = false;
        syncSiteAssistantWidget();
      }
    }
  });

  function releaseHandoffVeil() {
    const root = document.documentElement;
    if (!root.classList.contains('amp-handoff-active')) return;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        root.classList.add('amp-handoff-reveal');
        _applyPageAnimations(true, true);
        setTimeout(() => {
          root.classList.remove('amp-handoff-active', 'amp-handoff-reveal');
          document.getElementById('amp-handoff-veil')?.remove();
        }, 560);
      });
    });
  }

  S.subscribe(render);
  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', () => {
      render();
      releaseHandoffVeil();
    });
  } else {
    render();
    releaseHandoffVeil();
  }

  return {
    esc,
    getTimeGreeting,
    initials,
    toast,
    openModal,
    closeModal,
    goSignup,
    toggleCalUpload: () => {
      calUploadVisible = !calUploadVisible;
      render();
    },
    pickCalSingle: (field, val, btnEl) => {
      if (!calDraft) _initCalDraft(S.get(), getCalibrationQuestionsForProfile(S.get().profile || {}));
      calDraft[field] = val;
      if (btnEl && typeof document !== 'undefined') {
        const siblings = btnEl.parentElement?.querySelectorAll('.amp-cal-opt-card') || [];
        siblings.forEach((b) => b.classList.remove('is-selected', 'is-ans-burst'));
        btnEl.classList.add('is-selected', 'is-ans-burst');
      }
      if (calStepTimer) clearTimeout(calStepTimer);
      calStepTimer = setTimeout(() => {
        calStepTimer = null;
        _swapCalStepDom(calStepIdx + 1, 'next');
      }, 310);
    },
    setCalRoleSuggestion: (roleStr) => {
      if (!calDraft) _initCalDraft(S.get(), getCalibrationQuestionsForProfile(S.get().profile || {}));
      calDraft.target_role = roleStr;
      const shell = typeof document !== 'undefined' ? document.getElementById('cal-wizard-shell') : null;
      if (shell) shell.innerHTML = _renderCalStepInner();
    },
    updateCalField: (field, val) => {
      if (!calDraft) _initCalDraft(S.get(), getCalibrationQuestionsForProfile(S.get().profile || {}));
      calDraft[field] = val;
    },
    setCalSkillLevel: (skillName, val) => {
      if (!calDraft) _initCalDraft(S.get(), getCalibrationQuestionsForProfile(S.get().profile || {}));
      calDraft.skill_ratings = { ...(calDraft.skill_ratings || {}), [skillName]: val };
      const shell = typeof document !== 'undefined' ? document.getElementById('cal-wizard-shell') : null;
      if (shell) shell.innerHTML = _renderCalStepInner();
    },
    setCalPaceHours: (hrs, btnEl) => {
      if (!calDraft) _initCalDraft(S.get(), getCalibrationQuestionsForProfile(S.get().profile || {}));
      calDraft.weekly_hours = Number(hrs || 10);
      if (btnEl && typeof document !== 'undefined') {
        const siblings = btnEl.parentElement?.querySelectorAll('.amp-cal-opt-card') || [];
        siblings.forEach((b) => b.classList.remove('is-selected', 'is-ans-burst'));
        btnEl.classList.add('is-selected', 'is-ans-burst');
      }
    },
    setCalTimeline: (val) => {
      if (!calDraft) _initCalDraft(S.get(), getCalibrationQuestionsForProfile(S.get().profile || {}));
      calDraft.timeline = val;
      const shell = typeof document !== 'undefined' ? document.getElementById('cal-wizard-shell') : null;
      if (shell) shell.innerHTML = _renderCalStepInner();
    },
    pickCalMiniCheck: (qIdx, chosenIdx, _skill, _correctIdx, btnEl) => {
      if (!calDraft) _initCalDraft(S.get(), getCalibrationQuestionsForProfile(S.get().profile || {}));
      calDraft.mini_checks = calDraft.mini_checks || [{ chosen: '' }, { chosen: '' }];
      calDraft.mini_checks[qIdx] = { chosen: String(chosenIdx) };
      if (btnEl && typeof document !== 'undefined') {
        const siblings = btnEl.parentElement?.querySelectorAll('.amp-cal-opt-card') || [];
        siblings.forEach((b) => b.classList.remove('is-selected', 'is-ans-burst'));
        btnEl.classList.add('is-selected', 'is-ans-burst');
      }
      if (calStepTimer) clearTimeout(calStepTimer);
      calStepTimer = setTimeout(() => {
        calStepTimer = null;
        if (qIdx === 0) {
          _swapCalStepDom(calStepIdx + 1, 'next');
        } else {
          _finishCalWizard();
        }
      }, 340);
    },
    nextCalStep: () => {
      const calMeta = getCalibrationQuestionsForProfile(S.get().profile || {});
      if (!calDraft) _initCalDraft(S.get(), calMeta);
      const steps = _getCalSteps(calMeta);
      const curKey = steps[calStepIdx];
      if (curKey === 'target') {
        const rEl = typeof document !== 'undefined' ? document.getElementById('cal-role') : null;
        const cEl = typeof document !== 'undefined' ? document.getElementById('cal-company') : null;
        if (rEl) calDraft.target_role = rEl.value.trim();
        if (cEl) calDraft.target_company = cEl.value.trim();
        if (!calDraft.target_role) calDraft.target_role = 'Career Readiness Candidate';
        if (!calDraft.target_company) calDraft.target_company = 'Personal Target Goal';
      }
      if (calStepIdx < steps.length - 1) {
        _swapCalStepDom(calStepIdx + 1, 'next');
      } else {
        _finishCalWizard();
      }
    },
    prevCalStep: () => {
      if (calStepIdx > 0) {
        _swapCalStepDom(calStepIdx - 1, 'prev');
      }
    },
    goCalibration: () => {
      if (typeof window !== 'undefined' && window.location && /^https?:/i.test(window.location.protocol)) {
        window.location.href = 'calibration.html';
      } else {
        S.openCalibrationView();
      }
    },
    setLoginEmailDraft: (val) => { loginEmailDraft = String(val || ''); },
    setLoginRole: (role) => {
      loginEmailDraft = document.getElementById('login-email')?.value || '';
      loginRole = role === 'mentor' || role === 'recruiter' ? role : 'student';
      animateAuthRise = true;
      render();
      window.AMPRIORA_3D?.triggerAuroraState('role-' + loginRole, document.getElementById('aurora-auth-card'));
    },
    toggleLoginPass: () => {
      const emailEl = document.getElementById('login-email');
      const passEl = document.getElementById('login-password');
      const curEmail = emailEl ? emailEl.value : '';
      const curVal = passEl ? passEl.value : '';
      showLoginPassword = !showLoginPassword;
      render();
      const restoredEmail = document.getElementById('login-email');
      const restoredPass = document.getElementById('login-password');
      if (restoredEmail) restoredEmail.value = curEmail;
      if (restoredPass) restoredPass.value = curVal;
    },
    enterPendingAuth: () => {
      if (pendingWelcomeTimer) {
        clearTimeout(pendingWelcomeTimer);
        pendingWelcomeTimer = null;
      }
      const fn = pendingAuthAction;
      pendingAuthAction = null;
      if (fn) fn();
    },
    setSignupRole: (role) => {
      signupDraft.role = role === 'mentor' || role === 'recruiter' ? role : 'student';
      signupDraft.step = 1;
      signupDraft.mode = 'choose';
      signupDraft.otpToken = '';
      signupDraft.otpVerifiedEmail = '';
      animateAuthRise = true;
      render();
    },
    setSignupStep: (step) => { signupDraft.step = step; animateAuthRise = true; render(); },
    setSignupMode: (mode) => { signupDraft.mode = mode; animateAuthRise = true; render(); },
    updateDraftField: (k, v) => { signupDraft[k] = v; },
    openCommandPalette,
    openAICoachModal,
    toggleSiteAssistant: () => {
      siteAssistantOpen = !siteAssistantOpen;
      syncSiteAssistantWidget();
    },
    openSiteAssistantWith: (promptText) => {
      siteAssistantOpen = true;
      syncSiteAssistantWidget();
      if (promptText) askSiteAssistant(promptText);
    },
    openForgotPasswordModal,
    openChangePasswordModal,
    completeCourseBoost,
    navigate,
    toggleMobileNav,
    setLandingSim,
    setLandingPillar,
    toggleFaq: (idx) => { openFaqIdx = openFaqIdx === idx ? -1 : idx; render(); },
    toggleHeroMotion: () => {
      heroMotionPaused = window.AMPRIORA_3D ? window.AMPRIORA_3D.toggleHeroBgVideo('hero-bg-video') : !heroMotionPaused;
      const btn = document.querySelector('.hero-motion-toggle-btn');
      if (btn) btn.textContent = heroMotionPaused ? '▶ Play Video' : '⏸ Pause Video';
    },
    uploadHeroVideo: (file) => {
      if (!file) return;
      window.AMPRIORA_3D?.setCustomHeroVideo(file);
      toast(`Playing custom background video: ${file.name}`);
    },
    openBookMentorSessionModal: () => {
      const mentors = S.get().mentorsDirectory || [];
      if (!mentors.length) {
        toast('No verified mentors are available yet.');
        return;
      }
      openModal(`
        <div class="modal-card" style="max-width:500px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
            <h2 style="font-size:1.3rem;">Choose Your Mentor</h2>
            <button type="button" class="btn btn-ghost btn-sm" onclick="AMPRIORA_UI.closeModal()">✕</button>
          </div>
          <p style="font-size:0.84rem; color:var(--ink-muted); margin-bottom:14px;">
            Select the verified mentor you want to learn from. Only your mentor arranges and confirms the session date, time, and format from their dashboard.
          </p>
          <form id="book-mentor-session-form" style="display:flex; flex-direction:column; gap:12px;">
            <div>
              <label class="field-label">Select Verified Mentor</label>
              <select class="select" id="bms-mentor">
                ${mentors.map((m) => `<option value="${m.id}" data-name="${esc(m.name)}" data-domain="${esc(m.domain || 'Tech')}" data-slots="${esc(m.availability_slots || '')}">${esc(m.name)} — ${esc(m.domain || 'Multi-Domain')}${m.availability_slots ? ` (${esc(m.availability_slots)})` : ''}</option>`).join('')}
              </select>
            </div>
            <div>
              <label class="field-label">What would you like help with? (Optional)</label>
              <input class="input" id="bms-topic" placeholder="e.g. Resume review / Mock interview / Career roadmap" />
            </div>
            <button type="submit" class="btn btn-primary" style="width:100%;">Confirm Mentor Choice →</button>
          </form>
        </div>
      `);
      const sel = document.getElementById('bms-mentor');
      const form = document.getElementById('book-mentor-session-form');
      if (form) {
        form.onsubmit = async (e) => {
          e.preventDefault();
          const opt = sel.options[sel.selectedIndex];
          const chosenName = opt?.dataset?.name || 'Mentor';
          const rawTopic = document.getElementById('bms-topic').value.trim();
          await S.bookStudentSession({
            mentorUserId: Number(sel.value),
            mentorName: chosenName,
            topic: rawTopic || 'Mentorship & Career Guidance',
            scheduledSlot: 'To be arranged by Mentor',
            sector: opt?.dataset?.domain || 'Tech',
            mode: 'Arranged by Mentor'
          });
          closeModal();
          toast(`Mentor choice sent to ${chosenName}! Your mentor will arrange the session timing.`);
        };
      }
    },
    setDashTab: (tab) => { dashTab = tab; render(); },
    toggleDashSim: (key) => {
      if (key in dashSimBoosts) {
        dashSimBoosts[key] = !dashSimBoosts[key];
        render();
      }
    },
    answerDailyChallenge: (dateKey, pickedIdx, correctIdx) => {
      if (typeof S.completeDailyChallenge !== 'function') return;
      const isCorrect = Number(pickedIdx) === Number(correctIdx);
      const res = S.completeDailyChallenge(dateKey, Number(pickedIdx), isCorrect);
      if (res && !res.alreadyDone) {
        celebrate(isCorrect ? `Correct! +${res.xpAward} XP added!` : `Practiced today's challenge! +${res.xpAward} XP added.`);
      }
    },
    celebrate,
    openNotificationsModal: () => {
      const list = typeof S.getNotifications === 'function' ? S.getNotifications() : [];
      const unread = list.filter((n) => !n.read).length;
      openModal(`
        <div class="modal-card" style="max-width:560px;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; margin-bottom:14px;">
            <div>
              <span class="pill pill-accent">${ico('bell', 12)} Live Activity &amp; Proof Alerts</span>
              <h2 style="font-size:1.3rem; margin-top:6px;">Notifications (${unread} Unread)</h2>
            </div>
            <div style="display:flex; gap:8px; align-items:center;">
              ${unread > 0 ? `<button type="button" class="btn btn-outline btn-sm" onclick="AMPRIORA_STATE.markAllNotificationsRead(); AMPRIORA_UI.openNotificationsModal();">Mark all read ✓</button>` : ''}
              <button type="button" class="btn btn-ghost btn-sm" onclick="AMPRIORA_UI.closeModal()">✕</button>
            </div>
          </div>
          <div style="display:flex; flex-direction:column; gap:10px; max-height:60vh; overflow-y:auto;">
            ${list.length
              ? list.map((n) => `
                <div class="amp-notif-item ${n.read ? '' : 'is-unread'}">
                  <div style="min-width:0; flex:1;">
                    <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap; margin-bottom:3px;">
                      <span class="pill ${n.category === 'proof' || n.category === 'tier' ? 'pill-emerald' : n.category === 'opportunity' ? 'pill-lime' : 'pill-accent'}" style="font-size:0.65rem; text-transform:uppercase;">${esc(n.category || 'alert')}</span>
                      <span style="font-size:0.72rem; color:var(--ink-faint);">${esc(n.time || '')}</span>
                    </div>
                    <strong style="font-size:0.88rem; display:block;">${esc(n.title)}</strong>
                    ${n.body ? `<div style="font-size:0.8rem; color:var(--ink-muted); margin-top:2px;">${esc(n.body)}</div>` : ''}
                  </div>
                  ${n.actionView ? `<button type="button" class="btn btn-primary btn-sm" style="flex-shrink:0;" onclick="AMPRIORA_STATE.markNotificationRead('${esc(n.id)}'); AMPRIORA_UI.closeModal(); AMPRIORA_UI.navigate('${esc(n.actionView)}');">Open →</button>` : ''}
                </div>
              `).join('')
              : `<div style="padding:24px; text-align:center; color:var(--ink-muted); font-size:0.86rem;">No notifications yet — earn badges, ship projects, or check openings to see live updates here.</div>`}
          </div>
        </div>
      `);
    },
    playOtpVerificationAnimation,
    openDeleteAccountModal,
    render
  };
})();
