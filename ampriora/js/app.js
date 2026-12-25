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
  let audioPanelLoc = null; // 'bottom' | 'topbar' | null
  let dashTab = 'gaps'; // 'gaps' | 'courses' | 'streak'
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
  const siteAssistantTurns = [];
  let loginRole = (() => {
    try {
      const r = new URLSearchParams(window.location.search).get('role');
      return r === 'mentor' ? 'mentor' : 'student';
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
      highlights: ['Resume AI extraction', 'LinkedIn-style student showcase', 'Live skill & project editing']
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
    otpToken: '',
    otpVerifiedEmail: '',
    otpRequired: false
  };

  let _otpCountdownTimers = {};

  function renderEmailOtpBlock(prefix, verifiedEmail = '', currentEmail = '', isVerified = false) {
    const cleanCur = String(currentEmail || '').trim().toLowerCase();
    const verifiedNow = Boolean(isVerified && cleanCur && cleanCur === String(verifiedEmail || '').trim().toLowerCase());
    return `
      <div id="${prefix}-otp-wrap" style="padding:10px 12px; border-radius:12px; border:1px solid rgba(94,234,212,0.22); background:rgba(15,23,42,0.45); display:flex; flex-direction:column; gap:8px;">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
          <span id="${prefix}-otp-hint" style="font-size:0.75rem; color:rgba(226,232,240,0.78);">
            ${verifiedNow ? '✓ Email verified via OTP' : 'Verify email with a 6-digit OTP'}
          </span>
          <button type="button" id="${prefix}-send-otp-btn" class="btn btn-outline btn-sm" style="padding:5px 11px; font-size:0.76rem; border-color:rgba(94,234,212,0.4); color:${verifiedNow ? '#6ee7b7' : '#5eead4'};" ${verifiedNow ? 'disabled' : ''}>
            ${verifiedNow ? '✓ Verified' : 'Send OTP'}
          </button>
        </div>
        <div id="${prefix}-otp-row" style="display:none; gap:8px; align-items:center;">
          <input class="input" id="${prefix}-otp-input" type="text" inputmode="numeric" maxlength="6" placeholder="Enter 6-digit OTP" autocomplete="one-time-code" style="flex:1; letter-spacing:3px; font-family:var(--font-mono, monospace); text-align:center;" />
          <button type="button" id="${prefix}-verify-otp-btn" class="btn btn-primary btn-sm" style="white-space:nowrap;">Verify OTP</button>
        </div>
        <div id="${prefix}-otp-status" style="display:none; font-size:0.76rem; line-height:1.4;"></div>
      </div>
    `;
  }

  function wireEmailOtpBlock({ prefix, emailInputId, nameInputId, roleValue, purpose, onVerified, onReset }) {
    const emailEl = document.getElementById(emailInputId);
    const sendBtn = document.getElementById(`${prefix}-send-otp-btn`);
    const verifyRow = document.getElementById(`${prefix}-otp-row`);
    const otpInput = document.getElementById(`${prefix}-otp-input`);
    const verifyBtn = document.getElementById(`${prefix}-verify-otp-btn`);
    const statusEl = document.getElementById(`${prefix}-otp-status`);
    const hintEl = document.getElementById(`${prefix}-otp-hint`);
    if (!emailEl || !sendBtn) return;

    const clearTimer = () => {
      if (_otpCountdownTimers[prefix]) {
        clearInterval(_otpCountdownTimers[prefix]);
        delete _otpCountdownTimers[prefix];
      }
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
      sendBtn.disabled = false;
      sendBtn.textContent = 'Send OTP';
      sendBtn.style.color = '#5eead4';
      if (hintEl) hintEl.textContent = 'Verify email with a 6-digit OTP';
      if (verifyRow) verifyRow.style.display = 'none';
      if (otpInput) otpInput.value = '';
      setStatus('');
    });

    sendBtn.onclick = async () => {
      const email = (emailEl.value || '').trim();
      const name = nameInputId ? (document.getElementById(nameInputId)?.value || '').trim() : '';
      if (!email || !email.includes('@')) {
        setStatus('Enter a valid email address above first.', 'error');
        emailEl.focus();
        return;
      }
      if (onReset) onReset();
      sendBtn.disabled = true;
      sendBtn.textContent = 'Sending…';
      setStatus('');
      const res = await S.sendEmailOtp({
        email,
        purpose,
        role: typeof roleValue === 'function' ? roleValue() : roleValue,
        name
      });
      if (res && res.ok) {
        if (verifyRow) verifyRow.style.display = 'flex';
        setStatus(res.message || `6-digit OTP sent to ${email}.`, 'info');
        startCooldown(res.cooldown_seconds || 45);
        if (otpInput) otpInput.focus();
      } else {
        sendBtn.disabled = false;
        sendBtn.textContent = 'Send OTP';
        setStatus(res?.detail || 'Could not send OTP right now.', 'error');
      }
    };

    const runVerify = async () => {
      const email = (emailEl.value || '').trim();
      const otp = (otpInput?.value || '').trim();
      if (!verifyBtn) return;
      verifyBtn.disabled = true;
      verifyBtn.textContent = 'Checking…';
      const res = await S.verifyEmailOtp({ email, otp, purpose });
      verifyBtn.disabled = false;
      verifyBtn.textContent = 'Verify OTP';
      if (res && res.ok && res.otp_token) {
        clearTimer();
        if (verifyRow) verifyRow.style.display = 'none';
        sendBtn.disabled = true;
        sendBtn.textContent = '✓ Verified';
        sendBtn.style.color = '#6ee7b7';
        if (hintEl) hintEl.textContent = '✓ Email verified via OTP';
        setStatus('Email verified! You can continue now.', 'success');
        if (onVerified) onVerified(res.otp_token, res.email || email.toLowerCase());
      } else {
        setStatus(res?.detail || 'Invalid or expired OTP code.', 'error');
      }
    };

    if (verifyBtn) verifyBtn.onclick = runVerify;
    if (otpInput) {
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
        { id: 'profile', label: 'My Profile', icon: 'user' }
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
        { id: 'community', label: 'Community & Chat', icon: 'chat', badgeKey: 'chats' }
      ]
    }
  ];

  const MENTOR_NAV_SECTIONS = [
    {
      label: 'Mentor Workspace',
      items: [
        { id: 'mentor-dashboard', label: 'Mentor Home', icon: 'home' },
        { id: 'mentor-mentees', label: 'My Students', icon: 'users', badgeKey: 'mentees' },
        { id: 'mentor-reviews', label: 'Submissions to Review', icon: 'clipboard', badgeKey: 'pendingReviews' },
        { id: 'mentor-sessions', label: '1-on-1 Sessions', icon: 'calendar' }
      ]
    },
    {
      label: 'Collaborate',
      items: [
        { id: 'opportunities', label: 'Live Opportunities', icon: 'briefcase', badgeKey: 'opps' },
        { id: 'community', label: 'Student Messages', icon: 'chat', badgeKey: 'chats' }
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
        { id: 'admin-announcements', label: 'Announcements', icon: 'bell' }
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

  function getAudioLabel(aud) {
    if (aud.pausedByGuard && aud.enabled) return 'Focus Muted';
    if (aud.playing) return 'Sound On';
    if (aud.enabled && aud.waitingGesture) return 'Tap Anywhere ♫';
    return 'Sound Off';
  }

  function renderAudioControl(loc = 'topbar', compact = false) {
    const aud = window.AMPRIORA_AUDIO?.getState() || {
      enabled: false,
      playing: false,
      waitingGesture: false,
      pausedByGuard: false,
      volume: 0.35,
      sourceMode: 'synth',
      trackName: 'Built-in Studio Pad',
      hasCustomTrack: false
    };
    const volPct = Math.round((aud.volume || 0) * 100);
    const isOpen = audioPanelLoc === loc;

    return `
      <div class="amp-audio-wrap" data-audio-loc="${loc}">
        <button type="button" class="btn btn-outline btn-sm amp-audio-btn ${aud.playing ? 'pill-accent' : ''}"
          onclick="AMPRIORA_UI.toggleAudio()" title="Toggle ambient studio audio">
          <span class="amp-eq ${aud.playing ? 'is-playing' : ''}" aria-hidden="true">
            <span></span><span></span><span></span>
          </span>
          <span class="amp-audio-label">${compact ? (aud.playing ? '♫ On' : '♫') : getAudioLabel(aud)}</span>
        </button>
        ${
          compact
            ? ''
            : `<button type="button" class="btn btn-outline btn-sm" style="padding:7px 9px;"
                onclick="AMPRIORA_UI.toggleAudioPanel('${loc}', event)" title="Audio settings &amp; MP3 upload">▾</button>`
        }
        ${
          isOpen
            ? `
          <div class="amp-audio-popover ${loc === 'bottom' ? 'up' : ''}" onclick="event.stopPropagation()">
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <strong style="font-size:0.86rem;">Studio Audio</strong>
              <span class="pill ${aud.playing ? 'pill-emerald' : ''}" style="font-size:0.68rem;">
                ${aud.pausedByGuard ? 'Focus Guard' : aud.playing ? 'Playing' : 'Paused'}
              </span>
            </div>

            <div style="font-size:0.78rem; color:var(--ink-muted); padding:8px 10px; border-radius:10px; background:var(--bg-subtle); border:1px solid var(--border); display:flex; justify-content:space-between; align-items:center; gap:8px;">
              <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">♫ ${esc(aud.trackName)}</span>
              <span class="mono" style="font-size:0.7rem; opacity:0.75;">${aud.sourceMode === 'custom' ? 'MP3' : 'SYNTH'}</span>
            </div>

            <div>
              <div style="display:flex; justify-content:space-between; font-size:0.75rem; color:var(--ink-muted); margin-bottom:4px;">
                <span>Volume</span>
                <span class="mono amp-vol-pct">${volPct}%</span>
              </div>
              <input class="amp-audio-slider" type="range" min="0" max="100" value="${volPct}"
                oninput="AMPRIORA_UI.setAudioVolume(this.value)" />
            </div>

            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              <label class="btn btn-outline btn-sm" style="flex:1; cursor:pointer; margin:0; font-size:0.76rem;">
                Load .MP3
                <input type="file" accept="audio/*" style="display:none;" onchange="AMPRIORA_UI.uploadAudioTrack(this.files[0])" />
              </label>
              ${
                aud.sourceMode === 'custom'
                  ? `<button type="button" class="btn btn-ghost btn-sm" style="font-size:0.75rem;" onclick="AMPRIORA_UI.useBuiltInAudio()">Use Pad</button>`
                  : ''
              }
            </div>

            ${
              aud.pausedByGuard
                ? `<div style="font-size:0.73rem; color:var(--amber);">Auto-paused during Skill Tests &amp; Speaking Practice.</div>`
                : ''
            }
          </div>
        `
            : ''
        }
      </div>
    `;
  }

  function syncAudioUI(aud) {
    document.querySelectorAll('.amp-eq').forEach((el) => {
      el.classList.toggle('is-playing', Boolean(aud.playing));
    });
    document.querySelectorAll('.amp-audio-wrap').forEach((wrap) => {
      const btn = wrap.querySelector('.amp-audio-btn');
      const lbl = wrap.querySelector('.amp-audio-label');
      const isCompact = wrap.dataset.audioLoc === 'nav' || wrap.dataset.audioLoc === 'auth';
      if (btn) btn.classList.toggle('pill-accent', Boolean(aud.playing));
      if (lbl) lbl.textContent = isCompact ? (aud.playing ? '♫ On' : '♫') : getAudioLabel(aud);
      const volEl = wrap.querySelector('.amp-vol-pct');
      if (volEl) volEl.textContent = Math.round((aud.volume || 0) * 100) + '%';
    });
    const promptEl = document.getElementById('amp-audio-prompt');
    if (promptEl) {
      const showPrompt = Boolean(aud.enabled && aud.waitingGesture && !aud.playing && !aud.pausedByGuard);
      promptEl.classList.toggle('hidden', !showPrompt);
    }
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
          ${renderAudioControl('bottom')}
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
            <a href="policies.html">Policies</a>
            <a href="#" onclick="AMPRIORA_STATE.setPublicPage('login'); return false;">Log In</a>
            <a href="#" onclick="AMPRIORA_UI.goSignup(); return false;">Create Account</a>
          </nav>
          <div style="display:flex; gap:10px; align-items:center;">
            ${renderAudioControl('nav', true)}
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
            <span class="muted">DPDP Act 2023 aligned · Consumer Protection (E-Commerce) Amendment Rules 2026 · Roadmap Accountability &amp; No MNC Job Guarantee · Grievance Officer: <a href="mailto:grievance@ampriora.io" style="color:var(--primary); text-decoration:none; font-weight:600;">grievance@ampriora.io</a></span>
          </div>
          <nav style="display:flex; flex-wrap:wrap; gap:14px; align-items:center;" aria-label="AMPRIORA policies">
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
          ${renderAudioControl('auth', true)}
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

  function renderLoginPage() {
    const safeRole = loginRole === 'mentor' ? 'mentor' : 'student';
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

              <div class="tab-strip" style="width:100%; display:grid; grid-template-columns:repeat(2,1fr); margin-bottom:16px;">
                ${['student', 'mentor']
                  .map(
                    (r) => `
                  <button type="button" class="tab-btn ${safeRole === r ? 'active' : ''}"
                    onclick="AMPRIORA_UI.setLoginRole('${r}')">
                    ${r === 'student' ? 'Student' : 'Mentor'}
                  </button>
                `
                  )
                  .join('')}
              </div>

              <form id="page-login-form" style="display:flex; flex-direction:column; gap:14px;" autocomplete="off" novalidate>
                <div>
                  <label class="field-label">${roleMeta.emailLabel}</label>
                  <input class="input" id="login-email" name="ampriora_login_email" type="email" value="${esc(loginEmailDraft)}" placeholder="${roleMeta.emailPlaceholder}" autocomplete="off" required />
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
              </div>

              <div style="margin-top:18px; padding-top:14px; border-top:1px solid rgba(148,163,184,0.2); text-align:center; font-size:0.84rem; color:rgba(226,232,240,0.75);">
                New ${roleMeta.label.toLowerCase()} here?
                <button type="button" class="btn btn-ghost btn-sm" style="color:#5eead4; font-weight:700;" onclick="AMPRIORA_UI.goSignup('${safeRole}')">Create a new ${roleMeta.label.toLowerCase()} account →</button>
              </div>
            </div>

            <div id="aurora-welcome-reveal" class="aurora-welcome-reveal">
              <span class="aurora-role-pill" id="aurora-welcome-badge">Aurora Verified Session</span>
              <h2 id="aurora-welcome-title">Welcome to AMPRIORA</h2>
              <p id="aurora-welcome-sub">Synchronizing your ${roleMeta.label} Dashboard, skill graph, and proof credentials…</p>
              <button type="button" class="btn btn-primary btn-sm" onclick="AMPRIORA_UI.enterPendingAuth()">Enter Dashboard Now →</button>
            </div>
          </div>
        </main>

        ${renderAuroraFooter()}
      </div>
    `;
  }

  function renderSignupPage() {
    const safeSignupRole = signupDraft.role === 'mentor' ? 'mentor' : 'student';
    const tracks = S.getAllTracks();
    const companiesOpts = tracks.length
      ? tracks
          .map((c) => `<option value="${c.id}" ${signupDraft.targetCompanyId === c.id ? 'selected' : ''}>${esc(c.company)} — ${esc(c.role)}</option>`)
          .join('')
      : `<option value="">Open Target (Set Personal Goal or Wait for Live Openings)</option>`;

    const pwLen = signupDraft.password.length;
    const pwStrength = pwLen === 0 ? '' : pwLen < 6 ? 'Weak' : pwLen < 10 ? 'Good' : 'Strong';

    const roleSwitcher = `
      <div class="tab-strip" style="width:100%; display:grid; grid-template-columns:repeat(2,1fr); margin-bottom:16px;">
        ${['student', 'mentor']
          .map(
            (r) => `
          <button type="button" class="tab-btn ${safeSignupRole === r ? 'active' : ''}"
            onclick="AMPRIORA_UI.setSignupRole('${r}')">
            ${r === 'student' ? 'Student Account' : 'Mentor Account'}
          </button>
        `
          )
          .join('')}
      </div>
    `;

    let stepBody = '';
    if (safeSignupRole === 'mentor') {
      stepBody = `
        <span class="pill pill-lime" style="margin-bottom:10px;">Mentor Registration</span>
        <h1 style="font-size:1.68rem; margin-bottom:6px;">Create your Mentor account</h1>
        <p style="color:rgba(226,232,240,0.75); font-size:0.88rem; margin-bottom:16px;">Review 48h mini projects, publish live jobs/internships, and host 1-on-1 coaching sessions.</p>

        <form id="mentor-signup-form" style="display:flex; flex-direction:column; gap:13px;" autocomplete="off">
          <div class="grid-2" style="gap:12px;">
            <div>
              <label class="field-label">Full Name</label>
              <input class="input" id="msu-name" value="${esc(signupDraft.name)}" placeholder="e.g. Dr. Kavya Iyer" required />
            </div>
            <div>
              <label class="field-label">Primary Domain</label>
              <select class="select" id="msu-domain">
                ${['Tech', 'Banking', 'Sports', 'Dance & Arts', 'Multi-Domain']
                  .map((d) => `<option value="${d}" ${signupDraft.mentorDomain === d ? 'selected' : ''}>${d}</option>`)
                  .join('')}
              </select>
            </div>
          </div>
          <div>
            <label class="field-label">Current Role &amp; Organization</label>
            <input class="input" id="msu-title" value="${esc(signupDraft.headline)}" placeholder="e.g. Senior Systems Architect · Ex-Google" required />
          </div>
          <div>
            <label class="field-label">Mentor Email</label>
            <input class="input" id="msu-email" type="email" value="${esc(signupDraft.email)}" placeholder="mentor@organization.com" autocomplete="off" required />
          </div>
          ${renderEmailOtpBlock('msu', signupDraft.otpVerifiedEmail, signupDraft.email, Boolean(signupDraft.otpToken))}
          <div>
            <label class="field-label">Mentoring Expertise (comma-separated)</label>
            <input class="input" id="msu-skills" value="${esc(signupDraft.skillsCsv)}" placeholder="e.g. System Design, Credit Risk, Stage Choreography" required />
          </div>
          <div>
            <label class="field-label">Short Bio / Mentoring Focus (Optional)</label>
            <input class="input" id="msu-bio" value="${esc(signupDraft.mentorBio)}" placeholder="e.g. Guiding candidates across interviews and 48h sprints" />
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
            <input class="input" id="msu-pass" type="password" value="${esc(signupDraft.password)}" placeholder="Minimum 6 characters" minlength="6" autocomplete="new-password" required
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

        <form id="signup-step1-form" style="display:flex; flex-direction:column; gap:14px;">
          <div class="grid-2" style="gap:14px;">
            <div>
              <label class="field-label">Full Name</label>
              <input class="input" id="su-name" value="${esc(signupDraft.name)}" placeholder="e.g. Ananya Verma" required />
            </div>
            <div>
              <label class="field-label">College · Grad Year</label>
              <input class="input" id="su-uni" value="${esc(signupDraft.university)}" placeholder="e.g. Delhi University · Class of 2027" autocomplete="off" required />
            </div>
          </div>
          <div>
            <label class="field-label">Student Email</label>
            <input class="input" id="su-email" type="email" value="${esc(signupDraft.email)}" placeholder="ananya@iitb.ac.in" required />
          </div>
          ${renderEmailOtpBlock('su', signupDraft.otpVerifiedEmail, signupDraft.email, Boolean(signupDraft.otpToken))}
          <div>
            <div style="display:flex; justify-content:space-between;">
              <label class="field-label">Password</label>
              <span class="mono" style="font-size:0.72rem; color:#6ee7b7;">${pwStrength}</span>
            </div>
            <input class="input" id="su-pass" type="password" value="${esc(signupDraft.password)}" placeholder="Minimum 6 characters" minlength="6" required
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
                <div class="step-pill ${safeSignupRole === 'mentor' || signupDraft.step === 2 ? 'active' : ''}"></div>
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

            <div id="aurora-welcome-reveal" class="aurora-welcome-reveal">
              <span class="aurora-role-pill">Profile &amp; Skill Graph Ready</span>
              <h2 id="aurora-welcome-title">Welcome to AMPRIORA, ${esc((signupDraft.name || 'Builder').split(' ')[0])}</h2>
              <p id="aurora-welcome-sub">Generating your personalized Career Goal &amp; Roadmap…</p>
              <button type="button" class="btn btn-primary btn-sm" onclick="AMPRIORA_UI.enterPendingAuth()">Enter Dashboard Now →</button>
            </div>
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
        question: 'Which Python data structure gives O(1) average lookup by key?',
        options: ['List', 'Dictionary (dict)', 'Tuple', 'Linked List'],
        correctIdx: 1
      },
      {
        match: /sql|database|mysql|analytics/,
        skill: 'SQL & Data Analytics',
        question: 'Which SQL clause filters grouped aggregate rows (like COUNT > 5)?',
        options: ['WHERE', 'ORDER BY', 'HAVING', 'DISTINCT'],
        correctIdx: 2
      },
      {
        match: /react|javascript|typescript|node|web|html/,
        skill: 'JavaScript & React',
        question: 'In React, which hook runs side effects like fetching API data after render?',
        options: ['useState', 'useEffect', 'useRef', 'useId'],
        correctIdx: 1
      },
      {
        match: /java|c\+\+|dsa|algorithm|data structure/,
        skill: 'Data Structures & Algorithms',
        question: 'Which traversal of a Binary Search Tree visits nodes in sorted ascending order?',
        options: ['Pre-order', 'In-order', 'Post-order', 'Level-order'],
        correctIdx: 1
      },
      {
        match: /bank|kyc|finance|credit|audit|excel/,
        skill: 'Banking & Financial Literacy',
        question: 'In banking KYC onboarding, what is the main purpose of Customer Due Diligence (CDD)?',
        options: ['Increasing branch footfall', 'Verifying identity & preventing financial fraud/AML', 'Setting ATM limits', 'Marketing credit cards'],
        correctIdx: 1
      },
      {
        match: /sport|coach|athletic|fitness/,
        skill: 'Sports Coaching & Tactics',
        question: 'Why do athletes track workload spikes (Acute:Chronic Workload Ratio)?',
        options: ['To shorten warmups', 'To reduce overtraining injury risk while improving fitness', 'To avoid team selection', 'To replace nutrition plans'],
        correctIdx: 1
      },
      {
        match: /dance|choreo|stage|kathak|arts/,
        skill: 'Choreography & Stage Direction',
        question: 'What makes a 60-second performance audition reel strongest for selectors?',
        options: ['Long slow intro credits', 'Clean framing, musicality variety, and strong opening 10 seconds', 'Heavy screen filters', 'Only wide group shots'],
        correctIdx: 1
      }
    ];

    const matchedChecks = checkBank.filter((q) => q.match.test(blob)).slice(0, 2);
    const fallbackChecks = [
      {
        skill: skills[0]?.name || 'Problem Solving',
        question: 'In a project interview, what explains your engineering or work impact best?',
        options: ['Listing library names only', 'Problem -> Your action -> Measurable result', 'Reading code line-by-line', 'Skipping trade-offs'],
        correctIdx: 1
      },
      {
        skill: 'Communication & STAR',
        question: 'What does the "R" stand for in the STAR behavioral interview framework?',
        options: ['Routine', 'Result (quantified outcome)', 'Requirement', 'Review'],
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

  function renderCalibrationPage() {
    const st = S.get();
    if (!st.isAuthenticated) {
      return `
        <div class="aurora-auth-page">
          <canvas id="auth-aurora-canvas" class="aurora-bg-canvas"></canvas>
          ${renderAuroraTopbar('Career Calibration · Login Required')}
          <main class="aurora-stage">
            <div class="aurora-card-wrap">
              <div class="aurora-card" style="text-align:center;">
                <h1 style="font-size:1.5rem; margin-bottom:8px;">Sign in to continue calibration</h1>
                <p style="color:rgba(226,232,240,0.78); font-size:0.88rem; margin-bottom:18px;">Please log in to your Student account to answer the resume calibration questions.</p>
                <a href="login.html" class="btn btn-primary" style="width:100%;">Go to Log In →</a>
              </div>
            </div>
          </main>
          ${renderAuroraFooter()}
        </div>
      `;
    }

    if (st.authRole !== 'student') {
      const target = st.authRole === 'mentor' ? 'mentor-dashboard' : 'admin-dashboard';
      return `
        <div class="aurora-auth-page">
          <canvas id="auth-aurora-canvas" class="aurora-bg-canvas"></canvas>
          ${renderAuroraTopbar('Account Ready')}
          <main class="aurora-stage">
            <div class="aurora-card-wrap">
              <div class="aurora-card" style="text-align:center;">
                <h1 style="font-size:1.5rem; margin-bottom:8px;">Calibration is for Student accounts</h1>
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
    const hasResumeData = (p.skills?.length || 0) > 0 || (p.projects?.length || 0) > 0 || (p.experience?.length || 0) > 0;
    const prevCal = p.calibration || {};
    const activeTrack = S.getDreamCompany();
    const defaultRole = prevCal.target_role || (!activeTrack.isPlaceholder ? activeTrack.role : p.headline) || '';
    const defaultCompany = prevCal.target_company || (!activeTrack.isPlaceholder ? activeTrack.company : 'Personal Target Goal') || 'Personal Target Goal';
    const defaultDomain = prevCal.target_domain || calMeta.defaultDomain || 'Tech';
    const showUploadCard = !hasResumeData || calUploadVisible;

    return `
      <div class="aurora-auth-page">
        <canvas id="auth-aurora-canvas" class="aurora-bg-canvas"></canvas>
        ${renderAuroraTopbar('Step Final · Resume + Career Calibration Questions')}

        <main class="aurora-stage">
          <div class="aurora-hero-caption">
            <h2>Fine-tune your <span class="gradient-text">Career Roadmap.</span></h2>
            <p>Combining your resume with 5 quick answers lets AMPRIORA pinpoint exact skill gaps, study hours, and weekly milestones before entering your Student Dashboard.</p>
          </div>

          <div class="aurora-card-wrap" style="width:min(580px, 100%);">
            <div id="aurora-auth-card" class="aurora-card ${animateAuthRise ? 'is-rising' : ''}">
              <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; flex-wrap:wrap; margin-bottom:12px;">
                <div>
                  <span class="pill pill-lime">Resume &amp; Q&amp;A Calibration</span>
                  <h1 style="font-size:1.52rem; margin-top:6px;">Quick 5-Question Check</h1>
                </div>
                <div style="display:flex; gap:8px; align-items:center;">
                  <button type="button" class="aurora-hint-btn" onclick="AMPRIORA_UI.toggleCalUpload()">
                    ${showUploadCard && hasResumeData ? 'Hide Resume Upload' : hasResumeData ? 'Update Resume' : 'Upload Resume'}
                  </button>
                  <button type="button" class="aurora-hint-btn" onclick="AMPRIORA_STATE.signOut(); if(/^https?:/i.test(location.protocol)) location.href='login.html';">Sign Out</button>
                </div>
              </div>

              ${
                hasResumeData
                  ? `<div style="padding:10px 12px; border-radius:12px; border:1px solid rgba(110,231,183,0.35); background:rgba(16,185,129,0.12); color:#a7f3d0; font-size:0.8rem; margin-bottom:14px;">
                      ✓ <strong>Resume data loaded:</strong> ${p.skills?.length || 0} skill(s), ${p.projects?.length || 0} project(s), ${p.experience?.length || 0} experience.
                    </div>`
                  : `<div style="padding:10px 12px; border-radius:12px; border:1px dashed rgba(94,234,212,0.4); background:rgba(15,23,42,0.45); color:rgba(226,232,240,0.86); font-size:0.8rem; margin-bottom:14px;">
                      No resume uploaded yet — upload a <strong>.pdf / .docx / .txt</strong> below for deeper analysis, or answer the questions directly!
                    </div>`
              }

              ${
                showUploadCard
                  ? `<div style="padding:12px; border-radius:12px; border:1px solid rgba(148,163,184,0.28); background:rgba(15,23,42,0.52); margin-bottom:16px; display:flex; flex-direction:column; gap:8px;">
                      <label class="field-label" style="margin-bottom:0;">Upload or Paste Resume (.pdf / .docx / .txt)</label>
                      <input class="input" type="file" id="cal-resume-file" accept=".txt,.md,.pdf,.docx" />
                      <textarea class="textarea" rows="3" id="cal-resume-text" placeholder="Or paste resume text here to refresh detected skills & questions..."></textarea>
                      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                        <span id="cal-resume-status" style="font-size:0.76rem; color:#93c5fd;"></span>
                        <button type="button" id="cal-resume-apply-btn" class="btn btn-outline btn-sm">Extract &amp; Refresh Questions</button>
                      </div>
                    </div>`
                  : ''
              }

              <form id="calibration-form" style="display:flex; flex-direction:column; gap:15px;">
                <div style="padding:12px; border-radius:12px; background:rgba(15,23,42,0.42); border:1px solid rgba(148,163,184,0.2); display:flex; flex-direction:column; gap:10px;">
                  <div style="font-size:0.82rem; font-weight:700; color:#5eead4;">1. Target Goal &amp; Role</div>
                  <div class="grid-2" style="gap:10px;">
                    <div>
                      <label class="field-label">Goal Type</label>
                      <select class="select" id="cal-goal-type">
                        <option value="placement" ${prevCal.goal_type === 'placement' ? 'selected' : ''}>Full-Time Placement / Job</option>
                        <option value="internship" ${prevCal.goal_type === 'internship' ? 'selected' : ''}>Internship</option>
                        <option value="switch" ${prevCal.goal_type === 'switch' ? 'selected' : ''}>Domain / Career Switch</option>
                        <option value="skill_growth" ${prevCal.goal_type === 'skill_growth' ? 'selected' : ''}>Skill Mastery &amp; Portfolio</option>
                      </select>
                    </div>
                    <div>
                      <label class="field-label">Target Field</label>
                      <select class="select" id="cal-domain">
                        ${['Tech', 'Banking', 'Sports', 'Dance & Arts']
                          .map((d) => `<option value="${d}" ${defaultDomain === d ? 'selected' : ''}>${d}</option>`)
                          .join('')}
                      </select>
                    </div>
                  </div>
                  <div class="grid-2" style="gap:10px;">
                    <div>
                      <label class="field-label">Target Role</label>
                      <input class="input" id="cal-role" value="${esc(defaultRole)}" placeholder="e.g. Backend Engineer / Financial Analyst" required />
                    </div>
                    <div>
                      <label class="field-label">Target Company / Goal</label>
                      <input class="input" id="cal-company" value="${esc(defaultCompany)}" placeholder="e.g. Google, HDFC, or Open Target" required />
                    </div>
                  </div>
                </div>

                ${
                  calMeta.topSkills.length
                    ? `<div style="padding:12px; border-radius:12px; background:rgba(15,23,42,0.42); border:1px solid rgba(148,163,184,0.2); display:flex; flex-direction:column; gap:9px;">
                        <div style="font-size:0.82rem; font-weight:700; color:#5eead4;">2. Honest Depth Check on Your Resume Skills</div>
                        <p style="font-size:0.75rem; color:rgba(226,232,240,0.72); margin:0;">Resumes often list tools at varying depths — rate your real hands-on confidence today:</p>
                        ${calMeta.topSkills
                          .map(
                            (sk, i) => `
                          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
                            <span style="font-size:0.82rem; font-weight:600;">${esc(sk.name)}</span>
                            <select class="select cal-skill-rating" data-skill="${esc(sk.name)}" style="width:auto; min-width:165px; padding:6px 10px; font-size:0.78rem;">
                              <option value="beginner">Just learning / Coursework</option>
                              <option value="intermediate" ${sk.level >= 65 ? 'selected' : ''}>Built projects with it</option>
                              <option value="interview_ready" ${sk.level >= 82 ? 'selected' : ''}>Interview-ready</option>
                            </select>
                          </div>
                        `
                          )
                          .join('')}
                      </div>`
                    : ''
                }

                <div style="padding:12px; border-radius:12px; background:rgba(15,23,42,0.42); border:1px solid rgba(148,163,184,0.2); display:flex; flex-direction:column; gap:10px;">
                  <div style="font-size:0.82rem; font-weight:700; color:#5eead4;">${calMeta.topSkills.length ? '3' : '2'}. Timeline &amp; Weekly Study Hours</div>
                  <div class="grid-2" style="gap:10px;">
                    <div>
                      <label class="field-label">Target Readiness Timeline</label>
                      <select class="select" id="cal-timeline">
                        <option value="under_1m" ${prevCal.timeline === 'under_1m' ? 'selected' : ''}>Urgent (&lt; 30 days)</option>
                        <option value="1_to_3m" ${!prevCal.timeline || prevCal.timeline === '1_to_3m' ? 'selected' : ''}>1–3 Months</option>
                        <option value="3_to_6m" ${prevCal.timeline === '3_to_6m' ? 'selected' : ''}>3–6+ Months</option>
                      </select>
                    </div>
                    <div>
                      <label class="field-label">Hours / Week Available</label>
                      <select class="select" id="cal-hours">
                        <option value="5" ${Number(p.weeklyStudyHours) === 5 ? 'selected' : ''}>5 hours / week</option>
                        <option value="10" ${!p.weeklyStudyHours || Number(p.weeklyStudyHours) === 10 ? 'selected' : ''}>10 hours / week</option>
                        <option value="15" ${Number(p.weeklyStudyHours) === 15 ? 'selected' : ''}>15 hours / week</option>
                        <option value="20" ${Number(p.weeklyStudyHours) >= 20 ? 'selected' : ''}>20+ hours / week</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div style="padding:12px; border-radius:12px; background:rgba(15,23,42,0.42); border:1px solid rgba(148,163,184,0.2); display:flex; flex-direction:column; gap:8px;">
                  <div style="font-size:0.82rem; font-weight:700; color:#5eead4;">${calMeta.topSkills.length ? '4' : '3'}. What is your biggest hurdle right now?</div>
                  <select class="select" id="cal-blocker">
                    <option value="projects_proof" ${prevCal.primary_blocker === 'projects_proof' ? 'selected' : ''}>Lack of real portfolio projects / proof of work</option>
                    <option value="theory_dsa" ${prevCal.primary_blocker === 'theory_dsa' ? 'selected' : ''}>Core concepts, problem-solving &amp; technical tests</option>
                    <option value="resume_ats" ${prevCal.primary_blocker === 'resume_ats' ? 'selected' : ''}>Resume formatting &amp; getting shortlisted</option>
                    <option value="spoken_hr" ${prevCal.primary_blocker === 'spoken_hr' ? 'selected' : ''}>Spoken English &amp; HR interview confidence</option>
                  </select>
                </div>

                <div style="padding:12px; border-radius:12px; background:rgba(15,23,42,0.42); border:1px solid rgba(148,163,184,0.2); display:flex; flex-direction:column; gap:10px;">
                  <div style="font-size:0.82rem; font-weight:700; color:#5eead4;">${calMeta.topSkills.length ? '5' : '4'}. Quick 2-Question Readiness Check</div>
                  ${calMeta.miniChecks
                    .map(
                      (q, qIdx) => `
                    <div style="display:flex; flex-direction:column; gap:5px;">
                      <label class="field-label" style="margin-bottom:0; color:#e2e8f0; text-transform:none; letter-spacing:0;">${qIdx + 1}. ${esc(q.question)}</label>
                      <select class="select cal-mini-check" data-idx="${qIdx}" data-skill="${esc(q.skill)}" data-correct="${q.correctIdx}" required>
                        <option value="">Choose best answer…</option>
                        ${q.options.map((opt, oIdx) => `<option value="${oIdx}">${esc(opt)}</option>`).join('')}
                      </select>
                    </div>
                  `
                    )
                    .join('')}
                </div>

                <div id="cal-error" class="aurora-error-banner hidden" role="alert">
                  <span id="cal-error-text">Please complete the calibration questions.</span>
                </div>

                <button type="submit" id="cal-submit-btn" class="btn btn-primary" style="width:100%;">
                  Analyze Resume &amp; Enter Student Dashboard →
                </button>
              </form>
            </div>

            <div id="aurora-welcome-reveal" class="aurora-welcome-reveal">
              <span class="aurora-role-pill">Roadmap Calibrated</span>
              <h2 id="aurora-welcome-title">Welcome to AMPRIORA</h2>
              <p id="aurora-welcome-sub">Generating your personalized multi-week roadmap &amp; opening Student Dashboard…</p>
              <button type="button" class="btn btn-primary btn-sm" onclick="AMPRIORA_UI.enterPendingAuth()">Open Student Dashboard →</button>
            </div>
          </div>
        </main>

        ${renderAuroraFooter()}
      </div>
    `;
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
        calUploadVisible = false;
        toast('Resume analyzed — skill questions updated!');
        render();
      };
    }

    const calForm = document.getElementById('calibration-form');
    if (calForm) {
      calForm.onsubmit = async (e) => {
        e.preventDefault();
        const errBox = document.getElementById('cal-error');
        const errText = document.getElementById('cal-error-text');
        const btn = document.getElementById('cal-submit-btn');
        if (errBox) errBox.classList.add('hidden');

        const skillRatings = {};
        document.querySelectorAll('.cal-skill-rating').forEach((sel) => {
          const sk = sel.getAttribute('data-skill');
          if (sk) skillRatings[sk] = sel.value;
        });

        const miniChecks = [];
        let missingCheck = false;
        document.querySelectorAll('.cal-mini-check').forEach((sel) => {
          if (sel.value === '') missingCheck = true;
          miniChecks.push({
            skill: sel.getAttribute('data-skill') || '',
            chosen: sel.value,
            is_correct: String(sel.value) === String(sel.getAttribute('data-correct'))
          });
        });

        if (missingCheck) {
          if (errText) errText.textContent = 'Please answer both quick readiness check questions before continuing.';
          if (errBox) errBox.classList.remove('hidden');
          return;
        }

        const answers = {
          goal_type: document.getElementById('cal-goal-type')?.value || 'placement',
          target_domain: document.getElementById('cal-domain')?.value || 'Auto',
          target_role: document.getElementById('cal-role')?.value.trim() || 'Career Readiness Candidate',
          target_company: document.getElementById('cal-company')?.value.trim() || 'Personal Target Goal',
          timeline: document.getElementById('cal-timeline')?.value || '1_to_3m',
          weekly_hours: Number(document.getElementById('cal-hours')?.value || 10),
          primary_blocker: document.getElementById('cal-blocker')?.value || 'projects_proof',
          skill_ratings: skillRatings,
          mini_checks: miniChecks
        };

        if (btn) {
          btn.disabled = true;
          btn.textContent = 'Analyzing Resume & Answers…';
        }
        try {
          await S.submitCalibrationRoadmap(answers);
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
            220
          );
        } catch (_) {
          if (btn) {
            btn.disabled = false;
            btn.textContent = 'Analyze Resume & Enter Student Dashboard →';
          }
          if (errText) errText.textContent = 'Could not save calibration right now. Please try again.';
          if (errBox) errBox.classList.remove('hidden');
        }
      };
    }
  }

  function triggerAuroraSuccess(firstName, subtitle, onComplete, delayMs = 450) {
    const card = document.getElementById('aurora-auth-card');
    const welcome = document.getElementById('aurora-welcome-reveal');
    const titleEl = document.getElementById('aurora-welcome-title');
    const subEl = document.getElementById('aurora-welcome-sub');

    if (titleEl) titleEl.textContent = `Welcome to AMPRIORA, ${firstName || 'Builder'}`;
    if (subEl && subtitle) subEl.textContent = subtitle;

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

      const completeLogin = (emailVal, passVal, safeRole, resolvedName = '', skipSync = false) => {
        loginEmailDraft = '';
        const label = safeRole === 'mentor' ? 'Mentor' : 'Student';
        const rawLocal = emailVal.split('@')[0].split(/[._-]/)[0] || label;
        const firstName =
          (resolvedName && resolvedName.trim().split(/\s+/)[0]) ||
          rawLocal.charAt(0).toUpperCase() + rawLocal.slice(1);
        const isLiveHttp =
          typeof window !== 'undefined' &&
          window.location &&
          /^https?:/i.test(window.location.protocol);
        const deferUntilHydrated = Boolean(skipSync && isLiveHttp && safeRole === 'student');
        triggerAuroraSuccess(
          firstName,
          `Entering AMPRIORA ${label} Dashboard…`,
          async () => {
            const hydrateProm = S.signInWithEmail(emailVal, safeRole, passVal, skipSync, resolvedName, deferUntilHydrated);
            if (deferUntilHydrated && hydrateProm && typeof hydrateProm.then === 'function') {
              await Promise.race([hydrateProm, new Promise((r) => setTimeout(r, 2600))]);
              if (!S.get().profile?.calibrationCompleted) {
                window.location.href = 'calibration.html';
                return;
              }
              S.notify();
            }
            toast(`Welcome to AMPRIORA ${label} Dashboard!`);
          },
          deferUntilHydrated ? 220 : 450
        );
      };

      loginForm.onsubmit = (e) => {
        e.preventDefault();
        const emailVal = (emailEl?.value || '').trim();
        const safeRole = loginRole === 'mentor' ? 'mentor' : 'student';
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
          S.authenticateWithBackend(emailVal, passVal, safeRole).then((res) => {
            if (res && res.ok === true) {
              const confirmedRole = res.user?.role || safeRole;
              completeLogin(emailVal, passVal, confirmedRole, res.user?.name || '', true);
              return;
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
      const safeLoginRole = loginRole === 'mentor' ? 'mentor' : 'student';
      const handleGoogleToken = async (credential) => {
        clearErr();
        if (!credential || typeof S.authenticateWithGoogle !== 'function') {
          showLoginError('Google sign-in is unavailable right now.');
          return;
        }
        const res = await S.authenticateWithGoogle(credential, safeLoginRole);
        if (res && res.ok === true && res.user) {
          const confirmedRole = res.user.role || safeLoginRole;
          completeLogin(res.user.email || '', '', confirmedRole, res.user.name || '', true);
          return;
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
            otp_token: formPayload.otpToken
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

  /* ---------------- MODULE 2: UNCLUTTERED DASHBOARD ---------------- */
  function renderDashboard() {
    const st = S.get();
    const company = S.getDreamCompany();
    const readiness = S.computeReadiness(company);
    const verifiedCount = st.profile.skills.filter((s) => s.verified).length;
    const topOpps = (st.postedOpportunities || [])
      .map((o) => ({ ...o, match: S.computeOpportunityMatch(o) }))
      .sort((a, b) => b.match - a.match)
      .slice(0, 2);

    const circumference = 2 * Math.PI * 44;
    const offset = circumference - (readiness.overallPct / 100) * circumference;

    const reqSkillNames = new Set((company.requiredSkills || []).map((s) => s.name.toLowerCase()));
    const sec = company.sector || 'Tech';
    const tailoredCourses = [
      ...D.recommendedCourses.filter((c) => (c.sector || 'Tech') === sec || reqSkillNames.has((c.matchesSkill || '').toLowerCase())),
      ...D.recommendedCourses.filter((c) => (c.sector || 'Tech') !== sec && !reqSkillNames.has((c.matchesSkill || '').toLowerCase()))
    ].slice(0, 4);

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
      <div class="view-header">
        <div>
          <span class="pill pill-lime">${ico('compass', 13)} ${readiness.hasTarget ? `${esc(sec)} Field` : 'Student Overview'}</span>
          <h1 style="margin-top:8px;">Welcome back, ${esc(st.profile.name.split(' ')[0])}</h1>
          <p>${
            readiness.hasTarget
              ? `Target: <strong>${esc(company.company)}</strong> · ${esc(company.role)}`
              : 'Follow the 4 quick steps below to set your goal, verify your skills, and share your QR portfolio.'
          }</p>
        </div>
        <div style="display:flex; gap:10px; flex-wrap:wrap;">
          <button class="btn btn-outline btn-sm" onclick="AMPRIORA_STATE.setView('dream-track')">${ico('target', 15)} ${readiness.hasTarget ? 'Change Goal' : 'Set Career Goal'}</button>
          <button class="btn btn-primary btn-sm" onclick="AMPRIORA_STATE.setView('assessments')">${ico('award', 15)} Take Skill Test</button>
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

      <div class="grid-3" style="margin-bottom:24px;">
        <div class="card">
          <div style="display:flex; align-items:center; gap:6px; font-size:0.76rem; color:var(--ink-muted); font-weight:700;">${ico('target', 14)} ROLE READINESS</div>
          <div class="stat-value gradient-text" style="margin:8px 0 4px;">${readiness.hasTarget ? `${readiness.overallPct}%` : '—'}</div>
          <div style="font-size:0.84rem; color:var(--ink-muted);">${readiness.hasTarget ? `${esc(company.company)} match score` : 'Set a Career Goal to unlock'}</div>
        </div>
        <div class="card">
          <div style="display:flex; align-items:center; gap:6px; font-size:0.76rem; color:var(--ink-muted); font-weight:700;">${ico('award', 14)} VERIFIED BADGES</div>
          <div class="stat-value" style="margin:8px 0 4px;">${verifiedCount} <span style="font-size:1.05rem; font-weight:500; color:var(--ink-muted);">/ ${st.profile.skills.length}</span></div>
          <div style="font-size:0.84rem; color:var(--emerald);">Skill tests passed</div>
        </div>
        <div class="card">
          <div style="display:flex; align-items:center; gap:6px; font-size:0.76rem; color:var(--ink-muted); font-weight:700;">${ico('check', 14)} GOAL CHECKLIST</div>
          <div class="stat-value" style="margin:8px 0 4px;">${readiness.doneCount} <span style="font-size:1.05rem; font-weight:500; color:var(--ink-muted);">/ ${readiness.totalCount}</span></div>
          <div style="font-size:0.84rem; color:var(--ink-muted);">${readiness.hasTarget ? `${st.profile.streakDays}-day streak · ${st.profile.xp} XP` : 'Pick a goal to unlock tasks'}</div>
        </div>
      </div>

      ${
        st.profile.calibration && st.profile.calibration.diagnosis_summary
          ? `<div class="card" style="margin-bottom:24px; border-left:4px solid var(--accent);">
              <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:12px; flex-wrap:wrap;">
                <div style="max-width:720px;">
                  <span class="pill pill-accent">${ico('sparkles', 12)} Resume + Setup Summary · ${Number(st.profile.calibration.weekly_hours || st.profile.weeklyStudyHours || 10)}h/week</span>
                  <p style="margin:8px 0 8px; font-size:0.9rem; line-height:1.55;">${esc(st.profile.calibration.diagnosis_summary)}</p>
                  <div style="display:flex; gap:8px; flex-wrap:wrap; font-size:0.78rem;">
                    ${(st.profile.calibration.strengths || []).slice(0, 2).map((s) => `<span class="pill pill-lime">Strong: ${esc(s)}</span>`).join('')}
                    ${(st.profile.calibration.priority_gaps || []).slice(0, 2).map((g) => `<span class="pill" style="background:rgba(244,63,94,0.12); color:var(--coral);">Focus: ${esc(g)}</span>`).join('')}
                  </div>
                </div>
                <button class="btn btn-outline btn-sm" onclick="AMPRIORA_UI.goCalibration()">Update Answers</button>
              </div>
            </div>`
          : !st.profile.calibrationCompleted
          ? `<div class="card" style="margin-bottom:24px; border:1px dashed var(--accent); display:flex; justify-content:space-between; align-items:center; gap:14px; flex-wrap:wrap;">
              <div>
                <span class="pill pill-lime">${ico('compass', 12)} Quick Setup Recommended</span>
                <p style="margin:6px 0 0; font-size:0.88rem;">Answer 5 quick questions so AMPRIORA can personalize your roadmap.</p>
              </div>
              <button class="btn btn-primary btn-sm" onclick="AMPRIORA_UI.goCalibration()">Answer Setup Questions →</button>
            </div>`
          : ''
      }

      <div class="bento-asymmetric" style="margin-bottom:26px;">
        <div class="card" style="display:flex; flex-direction:column; gap:18px;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:16px; flex-wrap:wrap;">
            <div>
              <span class="pill pill-accent">3D Skill Chart &amp; Progress</span>
              <h2 style="font-size:1.35rem; margin-top:8px;">${
                readiness.hasTarget
                  ? `${esc(company.company)} Readiness (${readiness.overallPct}%)`
                  : 'Career Goal Readiness (No Goal Selected)'
              }</h2>
            </div>
            <div class="tab-strip" style="margin-bottom:0;">
              <button class="tab-btn ${dashTab === 'gaps' ? 'active' : ''}" onclick="AMPRIORA_UI.setDashTab('gaps')">Skill Gaps</button>
              <button class="tab-btn ${dashTab === 'courses' ? 'active' : ''}" onclick="AMPRIORA_UI.setDashTab('courses')">Courses</button>
              <button class="tab-btn ${dashTab === 'streak' ? 'active' : ''}" onclick="AMPRIORA_UI.setDashTab('streak')">7-Day Streak</button>
            </div>
          </div>

          ${
            dashTab === 'gaps'
              ? `
            <div class="grid-2" style="gap:18px; align-items:center;">
              <div class="orbit-3d-wrap" style="height:215px; margin-bottom:0;">
                <canvas id="dash-3d-canvas"></canvas>
                <span class="orbit-3d-hint">3D Skill Chart</span>
              </div>
              <div style="display:flex; flex-direction:column; gap:13px;">
                ${
                  readiness.hasTarget
                    ? readiness.gaps
                        .slice(0, 3)
                        .map(
                          (g) => `
                  <div>
                    <div style="display:flex; justify-content:space-between; font-size:0.86rem; margin-bottom:5px;">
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
                        <strong style="font-size:0.92rem;">No Dream Company Selected Yet</strong>
                        <p style="font-size:0.82rem; color:var(--ink-muted); margin:6px 0 12px;">You have ${st.profile.skills.length} skill(s) in your profile. Pick a live job posting or set a Personal Career Goal to see your role-fit percentage.</p>
                        <button class="btn btn-primary btn-sm" onclick="AMPRIORA_STATE.setView('dream-track')">Set Career Goal →</button>
                      </div>`
                }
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

          <div style="display:flex; justify-content:space-between; align-items:center; padding-top:12px; border-top:1px solid var(--border);">
            <span style="font-size:0.86rem; color:var(--ink-muted);">Next focus: <strong>${esc(readiness.gaps[0]?.name || 'System Design')}</strong></span>
            <button class="btn btn-primary btn-sm" onclick="AMPRIORA_STATE.setView('dream-track')">View Roadmap →</button>
          </div>
        </div>

        <div class="card" style="display:flex; flex-direction:column; gap:16px;">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <h3 style="font-size:1.15rem;">Company-Posted Opportunities</h3>
            <button class="btn btn-ghost btn-sm" onclick="AMPRIORA_STATE.setView('opportunities')">Portal →</button>
          </div>
          ${
            topOpps.length === 0
              ? `<div style="padding:18px; border-radius:14px; background:var(--bg-subtle); border:1px dashed var(--border-strong); text-align:center;">
                  <div style="font-weight:700; margin-bottom:4px;">No company openings posted yet</div>
                  <div style="font-size:0.84rem; color:var(--ink-muted); margin-bottom:12px;">Verified company &amp; mentor openings will appear here once published.</div>
                  <div style="display:flex; gap:8px; justify-content:center; flex-wrap:wrap;">
                    <button class="btn btn-outline btn-sm" onclick="AMPRIORA_CAREER.setOppTab('teams'); AMPRIORA_STATE.setView('opportunities')">Find Teammates →</button>
                    <button class="btn btn-outline btn-sm" onclick="AMPRIORA_STATE.setView('dream-track')">Explore Career Goal →</button>
                  </div>
                </div>`
              : `<div style="display:flex; flex-direction:column; gap:12px;">
                  ${topOpps
                    .map(
                      (o) => `
                    <div style="padding:14px 16px; border-radius:14px; background:var(--bg-subtle); border:1px solid var(--border);">
                      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
                        <span class="pill pill-emerald">${o.match}% Match</span>
                        <span class="mono" style="font-size:0.75rem; color:var(--ink-faint);">${esc(o.deadline)}</span>
                      </div>
                      <div style="font-weight:700; font-size:0.95rem;">${esc(o.title)}</div>
                      <div style="font-size:0.82rem; color:var(--ink-muted); margin-top:2px;">${esc(o.org)} · ${esc(o.stipend)}</div>
                    </div>
                  `
                    )
                    .join('')}
                </div>`
          }
          <div style="margin-top:auto; padding-top:10px; border-top:1px solid var(--border); display:flex; justify-content:space-between; align-items:center;">
            <span style="font-size:0.84rem; color:var(--ink-muted);">Latest: ${esc(st.activityLog[0]?.text || 'Active today')}</span>
            <button class="btn btn-lime btn-sm" onclick="AMPRIORA_STATE.setView('portfolio')">Digital Portfolio</button>
          </div>
        </div>
      </div>

      ${(() => {
        const assignedTasks = st.mentorData?.assignments || [];
        const mySessions = st.studentSessions || [];
        const mentorsDir = st.mentorsDirectory || [];
        if (!assignedTasks.length && !mySessions.length && !mentorsDir.length) return '';
        if (!assignedTasks.length && !mySessions.length && mentorsDir.length) {
          return `
            <div class="card" style="padding:16px 20px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
              <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
                <span class="pill pill-lime">${ico('calendar', 13)} 1-on-1 Coaching</span>
                <span style="font-size:0.88rem; color:var(--ink-muted);">${mentorsDir.length} verified mentor(s) available (${esc(mentorsDir[0].name)} · ${esc(mentorsDir[0].availability_slots)})</span>
              </div>
              <button type="button" class="btn btn-primary btn-sm" onclick="AMPRIORA_UI.openBookMentorSessionModal()">+ Book 1-on-1 Session</button>
            </div>
          `;
        }
        return `
          <div class="grid-2" style="gap:20px; margin-bottom:10px;">
            ${
              assignedTasks.length
                ? `<div class="card" style="display:flex; flex-direction:column; gap:12px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                      <div>
                        <span class="pill pill-accent">${ico('clipboard', 12)} From Your Mentor</span>
                        <h3 style="font-size:1.15rem; margin-top:6px;">Mentor Tasks (${assignedTasks.length})</h3>
                      </div>
                      <button class="btn btn-ghost btn-sm" onclick="AMPRIORA_STATE.setView('proof-sprints')">Mini Projects →</button>
                    </div>
                    ${assignedTasks.slice(0, 4).map((a) => `
                      <div style="padding:12px 14px; border-radius:12px; background:var(--bg-subtle); border:1px solid var(--border); display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
                        <div>
                          <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
                            <span class="pill ${a.status === 'Completed' ? 'pill-emerald' : 'pill-amber'}" style="font-size:0.68rem;">${esc(a.status)}</span>
                            <span class="pill" style="font-size:0.68rem;">${esc(a.sector)}</span>
                            <strong style="font-size:0.9rem;">${esc(a.title)}</strong>
                          </div>
                          <div style="font-size:0.78rem; color:var(--ink-muted); margin-top:3px;">Due: ${esc(a.dueDate)}${a.notes ? ` · ${esc(a.notes)}` : ''}</div>
                        </div>
                        <button type="button" class="btn btn-outline btn-sm" onclick="AMPRIORA_STATE.toggleMentorAssignment('${esc(a.id)}'); AMPRIORA_UI.toast('Task status updated!');">
                          ${a.status === 'Completed' ? 'Reopen' : 'Mark Done ✓'}
                        </button>
                      </div>
                    `).join('')}
                  </div>`
                : ''
            }

            ${
              mySessions.length || mentorsDir.length
                ? `<div class="card" style="display:flex; flex-direction:column; gap:12px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                      <div>
                        <span class="pill pill-lime">${ico('calendar', 12)} 1-on-1 Coaching</span>
                        <h3 style="font-size:1.15rem; margin-top:6px;">Mentor Sessions</h3>
                      </div>
                      ${
                        mentorsDir.length
                          ? `<button type="button" class="btn btn-primary btn-sm" onclick="AMPRIORA_UI.openBookMentorSessionModal()">+ Book 1-on-1</button>`
                          : ''
                      }
                    </div>
                    ${
                      mySessions.length
                        ? mySessions.slice(0, 3).map((ms) => `
                          <div style="padding:12px 14px; border-radius:12px; background:var(--bg-subtle); border:1px solid var(--border);">
                            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                              <span class="pill ${ms.status === 'Completed' ? 'pill-emerald' : ms.status === 'Confirmed' ? 'pill-accent' : 'pill-amber'}" style="font-size:0.68rem;">${esc(ms.status)}</span>
                              <span class="mono" style="font-size:0.74rem; color:var(--ink-faint);">${esc(ms.time)}</span>
                            </div>
                            <div style="font-weight:700; font-size:0.88rem; margin-top:4px;">${esc(ms.topic)}</div>
                            <div style="font-size:0.78rem; color:var(--ink-muted);">Mentor: ${esc(ms.mentorName)} · ${esc(ms.mode || 'Video')}</div>
                            ${ms.notes ? `<div style="font-size:0.78rem; color:var(--emerald); margin-top:4px;"><strong>Mentor Note:</strong> ${esc(ms.notes)}</div>` : ''}
                          </div>
                        `).join('')
                        : `<div style="padding:14px; border-radius:12px; background:var(--bg-subtle); border:1px dashed var(--border-strong); font-size:0.84rem; color:var(--ink-muted);">
                            ${mentorsDir.length} mentor(s) available — book a 1-on-1 mock interview or roadmap check.
                          </div>`
                    }
                  </div>`
                : ''
            }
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
  function _buildOfflineAICoachReply(mode, prompt, st, company, readiness) {
    const isFileProto = typeof window !== 'undefined' && window.location && window.location.protocol === 'file:';
    const setupBanner = isFileProto
      ? '⚠ Note: You opened AMPRIORA directly via file://. To use Live Google Gemini / Groq AI, start `python run_server.py` and open http://127.0.0.1:8000/.\n'
      : '⚠ Note: Backend http://127.0.0.1:8000/api/ai/coach is currently unreachable. Start `python run_server.py` for Live Google Gemini / Groq AI.\n';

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

  function openAICoachModal(defaultMode = 'career_coach', prefillPrompt = '', extraContext = '') {
    const st = S.get();
    const role = st.authRole || 'student';
    const company = S.getDreamCompany();
    const readiness = S.computeReadiness(company);
    const isFileProto = typeof window !== 'undefined' && window.location && window.location.protocol === 'file:';
    const cal = st.profile?.calibration || null;
    const defaultPrompt =
      prefillPrompt ||
      (role === 'mentor'
        ? 'Give me a crisp rubric checklist to review student 48h Proof Sprints constructively.'
        : readiness.hasTarget
        ? `Analyze my gaps for ${company.company} (${company.role}, ${readiness.overallPct}% fit) and give me a focused 7-day plan.`
        : 'Review my current skills and recommend the highest-impact next project or skill test.');

    let autoContext = extraContext;
    if (!autoContext) {
      if (role === 'mentor') {
        autoContext = `Role: mentor | Candidate: ${st.mentorProfile?.name || 'Mentor'} | Domain: ${st.mentorProfile?.domain || 'Multi-Domain'} | Skills: ${(st.mentorProfile?.expertise || []).join(', ') || 'Mentoring'}`;
      } else {
        const verifiedNames = (st.profile.skills || []).filter((s) => s.verified).map((s) => s.name).join(', ') || 'None yet';
        const projNames = (st.profile.projects || []).slice(0, 3).map((p) => p.title).join(', ') || 'None yet';
        const expNames = (st.profile.experience || []).slice(0, 2).map((e) => `${e.role} @ ${e.org}`).join(', ') || 'None yet';
        const calText = cal
          ? `${cal.timeline || '1_to_3m'}, ${cal.weekly_hours || st.profile.weeklyStudyHours || 10}h/week, blocker: ${cal.primary_blocker || 'projects_proof'}`
          : 'not calibrated yet';
        autoContext =
          `Role: student | Candidate: ${st.profile.name} | Skills: ${(st.profile.skills || []).map((s) => `${s.name} (${s.level}%)`).join(', ') || 'None yet'} | ` +
          `Verified Badges: ${verifiedNames} | Projects: ${projNames} | Experience: ${expNames} | ` +
          `Target: ${readiness.hasTarget ? `${company.company} - ${company.role} (${readiness.overallPct}% fit, sector: ${company.sector || 'Tech'})` : 'Not selected yet'} | Calibration: ${calText}`;
      }
    }

    const coachTurns = [];
    const quickChips =
      role === 'mentor'
        ? [
            'How should I structure 1-on-1 feedback for a student weak in system design?',
            'Write a crisp review checklist for 48h Proof Sprints.'
          ]
        : [
            'Give me a 7-day study plan based on my profile & gaps',
            'Help me prepare a 60s Tell Me About Yourself pitch',
            'What top 2 interview questions should I expect for my target role?'
          ];

    openModal(`
      <div class="modal-card ai-coach-modal">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:10px;">
          <div>
            <span class="pill pill-lime">Grounded AI Career Coach · Context-Aware</span>
            <h2 style="font-size:1.3rem; margin-top:6px;">AMPRIORA AI Career &amp; Interview Coach</h2>
          </div>
          <div style="display:flex; gap:8px; align-items:center;">
            <button type="button" id="ai-coach-clear-btn" class="btn btn-outline btn-sm" style="display:none;">New Chat</button>
            <button type="button" class="btn btn-ghost btn-sm" onclick="AMPRIORA_UI.closeModal()">✕</button>
          </div>
        </div>

        <div id="ai-coach-thread" class="ai-coach-thread hidden"></div>

        <div id="ai-coach-starters" style="display:flex; gap:6px; flex-wrap:wrap;">
          ${quickChips
            .map(
              (q) =>
                `<button type="button" class="btn btn-outline btn-sm ai-coach-chip" data-q="${esc(q)}" style="font-size:0.74rem; padding:4px 9px;">${esc(q)}</button>`
            )
            .join('')}
        </div>

        <form id="ai-coach-form" style="display:flex; flex-direction:column; gap:10px;">
          <div>
            <label class="field-label">Ask Anything or Paste a Draft Answer / Follow-Up</label>
            <textarea class="textarea" id="ai-coach-prompt" rows="3" required>${esc(defaultPrompt)}</textarea>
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
            <button type="submit" id="ai-coach-submit" class="btn btn-primary btn-sm">Ask AI Coach →</button>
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
    `);

    if (!isFileProto && typeof S.getAIStatus === 'function') {
      S.getAIStatus().then((stInfo) => {
        const badge = document.getElementById('ai-coach-provider-badge');
        if (!badge || !stInfo) return;
        const gemOn = Boolean(stInfo.gemini?.configured);
        const grokOn = Boolean(stInfo.grok_or_groq?.configured);
        if (gemOn || grokOn) {
          badge.style.color = 'var(--emerald)';
          badge.textContent = '● AMPRIORA AI Online · Personalized to your profile';
        } else {
          badge.style.color = 'var(--amber)';
          badge.textContent = '● Smart Local Coach active · Personalized to your profile';
        }
      });
    }

    const threadEl = document.getElementById('ai-coach-thread');
    const startersEl = document.getElementById('ai-coach-starters');
    const clearBtn = document.getElementById('ai-coach-clear-btn');
    const fbBar = document.getElementById('ai-coach-feedback-bar');
    const pillEl = document.getElementById('ai-coach-model-pill');
    const promptEl = document.getElementById('ai-coach-prompt');
    const rateUpBtn = document.getElementById('ai-rate-up');
    const rateDownBtn = document.getElementById('ai-rate-down');
    let lastExchange = null;

    const renderThread = () => {
      if (!threadEl) return;
      if (!coachTurns.length) {
        threadEl.classList.add('hidden');
        threadEl.innerHTML = '';
        if (startersEl) startersEl.style.display = 'flex';
        if (clearBtn) clearBtn.style.display = 'none';
        if (fbBar) fbBar.classList.add('hidden');
        if (promptEl) promptEl.rows = 3;
        return;
      }
      threadEl.classList.remove('hidden');
      if (startersEl) startersEl.style.display = 'none';
      if (clearBtn) clearBtn.style.display = 'inline-flex';
      if (promptEl) promptEl.rows = 2;
      threadEl.innerHTML = coachTurns
        .map((t, idx) => {
          const isUser = t.role === 'user';
          const bodyHtml = isUser
            ? `<div class="ai-coach-user-text">${esc(t.content)}</div>`
            : formatAICoachMarkdown(t.content);
          const copyBtn = isUser
            ? ''
            : `<button type="button" class="ai-coach-copy-btn" data-copy-turn="${idx}">Copy</button>`;
          return `<div class="ai-coach-bubble ${isUser ? 'user' : 'assistant'}"><div class="ai-coach-bubble-head"><span class="ai-coach-bubble-role">${isUser ? 'You' : 'AMPRIORA AI Coach'}</span>${copyBtn}</div>${bodyHtml}</div>`;
        })
        .join('');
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

    document.querySelectorAll('.ai-coach-chip').forEach((chip) => {
      chip.onclick = () => {
        const q = chip.getAttribute('data-q') || '';
        if (promptEl && q) {
          promptEl.value = q;
          promptEl.focus();
        }
      };
    });

    if (clearBtn) {
      clearBtn.onclick = () => {
        coachTurns.length = 0;
        lastExchange = null;
        renderThread();
        if (promptEl) {
          promptEl.value = defaultPrompt;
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
        if (!prompt) return;

        const historySnapshot = coachTurns.slice(-6).map((t) => ({ role: t.role, content: t.content }));
        coachTurns.push({ role: 'user', content: prompt });
        renderThread();
        if (promptEl) promptEl.value = '';

        if (btn) {
          btn.disabled = true;
          btn.textContent = 'Thinking…';
        }
        const res = await S.askAI(mode, prompt, context, provider, historySnapshot);
        if (btn) {
          btn.disabled = false;
          btn.textContent = 'Ask AI Coach →';
        }

        const replyText =
          res && res.reply ? res.reply : _buildOfflineAICoachReply(mode, prompt, st, company, readiness);
        const usedProvider = res?.provider_used || (isFileProto ? 'offline-file' : 'offline-fallback');
        const usedModel = res?.model_used || 'smart-local-coach-v2';

        coachTurns.push({ role: 'assistant', content: replyText });
        renderThread();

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
        if (promptEl) promptEl.placeholder = 'Ask a follow-up question…';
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
    'forgot-password': { label: 'Reset Password', special: 'forgot-password', icon: 'shield' },
    'ai-coach': { label: 'Open Career AI Coach', special: 'ai-coach', icon: 'sparkles' }
  };

  const SITE_NAV_KEYWORDS = [
    { re: /\b(sign\s*up|register|create\s+account|new\s+account|otp)\b/i, target: 'signup' },
    { re: /\b(forgot\s+password|reset\s+password)\b/i, target: 'forgot-password' },
    { re: /\b(log\s*in|sign\s*in|google\s+login)\b/i, target: 'login' },
    { re: /\b(upload\s+resume|re-?analyze|my\s+profile|verified\s+skills)\b/i, target: 'profile' },
    { re: /\b(resume\s+builder|ats\s+resume|cover\s+note|pdf\s+resume)\b/i, target: 'resume' },
    { re: /\b(roadmap|career\s+goal|dream\s+track|company\s+target)\b/i, target: 'dream-track' },
    { re: /\b(qr\s*code|qr\s+portfolio|public\s+link|share\s+portfolio)\b/i, target: 'portfolio' },
    { re: /\b(skill\s+test|certificate|badge|assessment|quiz)\b/i, target: 'assessments' },
    { re: /\b(mini\s+project|48\s*h|proof\s+sprint)\b/i, target: 'proof-sprints' },
    { re: /\b(aptitude|quant|logical)\b/i, target: 'interview-aptitude' },
    { re: /\b(group\s+discussion|\bgd\b)\b/i, target: 'interview-gd' },
    { re: /\b(30\s*s|pitch|speaking\s+practice|voice)\b/i, target: 'personality' },
    { re: /\b(hr\s+practice|hr\s+interview|tell\s+me\s+about)\b/i, target: 'interview-hr' },
    { re: /\b(technical\s+q&a|viva|technical\s+interview|interview)\b/i, target: 'interview' },
    { re: /\b(mentor|1-on-1|session|community|message)\b/i, target: 'community' },
    { re: /\b(opportunit|job|internship|hackathon)\b/i, target: 'opportunities' }
  ];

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

    if (!actions.length) {
      const fallbackTargets = !st.isAuthenticated
        ? ['signup', 'login']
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
    if (!st.isAuthenticated) {
      return `Role: guest | Current Page: ${st.publicPage || 'landing'} | Has Account Options: Student (with Email OTP + Resume + Quick Setup) or Mentor`;
    }
    if (st.authRole === 'mentor') {
      return `Role: mentor | Current View: ${st.currentView || 'mentor-dashboard'} | Name: ${st.mentorProfile?.name || 'Mentor'} | Domain: ${st.mentorProfile?.domain || 'Multi-Domain'}`;
    }
    const company = S.getDreamCompany();
    const readiness = S.computeReadiness(company);
    return `Role: student | Current View: ${st.currentView || 'dashboard'} | Name: ${st.profile?.name || 'Student'} | Skills: ${(st.profile?.skills || []).length} | Target: ${readiness.hasTarget ? `${company.company} (${readiness.overallPct}% fit)` : 'Not selected yet'}`;
  }

  function _buildOfflineSiteGuideReply(prompt, st) {
    const low = (prompt || '').toLowerCase();
    if (!st.isAuthenticated) {
      if (/(create|sign\s*up|register|otp|start)/.test(low)) {
        return `### Create Your Account in 3 Easy Steps\n1. Click **Create Account** below and pick **Student** or **Mentor**.\n2. Enter your email and verify with the **6-digit OTP** sent to your inbox.\n3. Upload your resume (or answer 3 short questions) to enter your dashboard.\n[[NAV:signup|Create Account]] [[NAV:login|Log In]]`;
      }
      if (/(google|log\s*in|sign\s*in|password|forgot)/.test(low)) {
        return `### Easy Ways to Log In\n1. Open **Log In** and select **Student** or **Mentor**.\n2. Sign in with **Email + Password** or **Continue with Google**.\n3. Use **Reset Password** anytime if you forget your password.\n[[NAV:login|Open Log In]] [[NAV:forgot-password|Reset Password]]`;
      }
      if (/(mentor|student|difference|which)/.test(low)) {
        return `### Student vs Mentor — Which Should You Pick?\n• **Student:** Build your verified skills profile, AI career roadmap, skill tests, interview practice, and QR portfolio.\n• **Mentor:** Review student 48h Mini Projects, post opportunities, and host 1-on-1 coaching sessions.\n[[NAV:signup|Create Account]] [[NAV:login|Log In]]`;
      }
      return `### Welcome to AMPRIORA — How It Works\n1. **Sign Up** and upload your resume or finish **Quick Setup**.\n2. Pick a **Career Roadmap** to see exact skills you need.\n3. Pass **Skill Tests**, practice **Interviews**, and share your **QR Portfolio**.\n[[NAV:signup|Get Started Free]] [[NAV:login|Log In]]`;
    }

    if (st.authRole === 'mentor') {
      return `### Mentor Quick Guide\n1. Open **Review Queue** to score and verify student 48h Mini Projects.\n2. Open **1-on-1 Sessions** to manage upcoming coaching slots.\n3. Open **Student Directory** to inspect student readiness and verified portfolios.\n[[NAV:mentor-reviews|Review Queue]] [[NAV:mentor-sessions|1-on-1 Sessions]] [[NAV:mentor-mentees|Student Directory]]`;
    }

    if (/(resume|cv|upload)/.test(low)) {
      return `### Manage or Build Your Resume\n1. Open **My Profile** to upload/re-scan your PDF/DOCX resume and update verified skills.\n2. Open **Resume Builder** to export a tailored ATS resume.\n[[NAV:profile|Open My Profile]] [[NAV:resume|Open Resume Builder]]`;
    }
    if (/(qr|portfolio|share|link)/.test(low)) {
      return `### Share Your Verified QR Portfolio\n1. Open **QR Portfolio** in the sidebar under *Connect & Share*.\n2. Your scannable QR card and public URL sync automatically with your latest verified skills.\n[[NAV:portfolio|Open QR Portfolio]] [[NAV:profile|Update Profile]]`;
    }
    if (/(interview|hr|gd|aptitude|pitch|speaking|viva|technical)/.test(low)) {
      return `### Practice Interviews & 30s Pitch\n1. Open **Interview & Speaking** in the sidebar.\n2. Switch across the top tabs: **Aptitude Test**, **Group Discussion**, **HR Practice**, **Technical Q&A**, and **Speaking & 30s Pitch**.\n[[NAV:interview|Open Interview Hub]] [[NAV:interview-hr|HR Practice]] [[NAV:personality|30s Pitch]]`;
    }
    if (/(test|skill|badge|certificate)/.test(low)) {
      return `### Earn Verified Skill Badges\n1. Open **Skill Tests** under *Build & Prove*.\n2. Score **75%+** on any skill test to verify that skill on your Profile and QR Portfolio.\n[[NAV:assessments|Open Skill Tests]] [[NAV:dream-track|Check Target Skills]]`;
    }
    if (/(mentor|session|community|help|doubt)/.test(low)) {
      return `### Ask a Mentor or Book a 1-on-1\n1. Open **Mentors & Community** in the sidebar.\n2. Browse mentors by domain, send a message, or request a 1-on-1 session.\n[[NAV:community|Open Mentors & Community]]`;
    }
    return `### Recommended Order to Use AMPRIORA\n1. **My Profile** — upload your resume & check grouped skills.\n2. **Career Roadmap** — pick your target role.\n3. **Skill Tests & Mini Projects** — prove your skills.\n4. **QR Portfolio** — share your verified card with recruiters.\n[[NAV:dashboard|Open Home Guide]] [[NAV:profile|My Profile]] [[NAV:portfolio|QR Portfolio]]`;
  }

  function syncSiteAssistantWidget() {
    if (typeof document === 'undefined' || !document.body) return;
    const st = S.get();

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
              <div style="font-weight:700; font-size:0.92rem; color:var(--ink); line-height:1.2;">AMPRIORA AI Guide</div>
              <div id="site-ai-subtitle" style="font-size:0.73rem; color:var(--ink-muted); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">Ask anything or jump to any page</div>
            </div>
          </div>
          <div style="display:flex; align-items:center; gap:6px;">
            <button type="button" id="site-ai-clear" class="btn btn-outline btn-sm" style="padding:4px 9px; font-size:0.72rem; display:none;">Clear</button>
            <button type="button" id="site-ai-close" class="btn btn-ghost btn-sm" aria-label="Close AI Guide" style="padding:4px 8px;">✕</button>
          </div>
        </div>
        <div id="site-ai-body" class="site-ai-body"></div>
        <form id="site-ai-form" class="site-ai-form">
          <input id="site-ai-input" class="site-ai-input" type="text" placeholder="Ask how to find or do anything..." autocomplete="off" />
          <button type="submit" id="site-ai-send" class="btn btn-primary btn-sm" style="padding:8px 12px; display:inline-flex; align-items:center; gap:5px;">
            ${ico('sparkles', 14)}<span>Ask</span>
          </button>
        </form>
      `;
      document.body.appendChild(panel);

      panel.querySelector('#site-ai-close').onclick = () => {
        siteAssistantOpen = false;
        syncSiteAssistantWidget();
      };
      panel.querySelector('#site-ai-clear').onclick = () => {
        siteAssistantTurns.length = 0;
        syncSiteAssistantWidget();
      };
      panel.querySelector('#site-ai-form').onsubmit = (e) => {
        e.preventDefault();
        const inputEl = document.getElementById('site-ai-input');
        const q = (inputEl?.value || '').trim();
        if (!q || siteAssistantBusy) return;
        inputEl.value = '';
        askSiteAssistant(q);
      };
    }

    fab.classList.toggle('is-open', siteAssistantOpen);
    fab.innerHTML = siteAssistantOpen
      ? `${ico('compass', 16)}<span>Close Guide</span>`
      : `${ico('sparkles', 16)}<span>AI Guide</span>`;
    panel.classList.toggle('hidden', !siteAssistantOpen);

    const subEl = document.getElementById('site-ai-subtitle');
    if (subEl) {
      if (!st.isAuthenticated) {
        subEl.textContent = 'Visitor Helper · Setup & Navigation';
      } else if (st.authRole === 'mentor') {
        subEl.textContent = 'Mentor Helper · Reviews & Sessions';
      } else {
        const curLabel = SITE_NAV_ACTIONS[st.currentView || 'dashboard']?.label || 'Dashboard';
        subEl.textContent = `Student Helper · On ${curLabel}`;
      }
    }

    if (!siteAssistantOpen) return;

    const clearBtn = document.getElementById('site-ai-clear');
    if (clearBtn) clearBtn.style.display = siteAssistantTurns.length ? 'inline-flex' : 'none';

    const bodyEl = document.getElementById('site-ai-body');
    if (!bodyEl) return;

    const starterChips = !st.isAuthenticated
      ? [
          'How do I create an account & verify OTP?',
          'Student vs Mentor — which should I choose?',
          'How do Resume Upload & AI Roadmap work?',
          'Where do I log in with Google?'
        ]
      : st.authRole === 'mentor'
      ? [
          'How do I review student 48h Mini Projects?',
          'Where do I manage 1-on-1 Mentor sessions?'
        ]
      : [
          'Where should I start next?',
          'How do I upload or update my resume?',
          'How do I verify skills & share my QR code?',
          'Where do I practice interviews & 30s pitch?',
          'How do I connect with a Mentor?'
        ];

    const welcomeHtml = `
      <div class="site-ai-welcome">
        <strong>Hi${st.isAuthenticated && st.profile?.name ? `, ${esc(st.profile.name.split(' ')[0])}` : ''}!</strong> Ask me where anything is or what to do next — I’ll explain simply and give you one-click buttons to jump right there.
      </div>
      <div class="site-ai-chips">
        ${starterChips.map((q) => `<button type="button" class="site-ai-chip" data-site-q="${esc(q)}">${esc(q)}</button>`).join('')}
      </div>
    `;

    const turnsHtml = siteAssistantTurns.map((t) => {
      if (t.role === 'user') {
        return `<div class="ai-coach-bubble user"><div class="ai-coach-user-text">${esc(t.content)}</div></div>`;
      }
      const btns = (t.actions || [])
        .map((a) => `<button type="button" class="site-ai-nav-btn" data-nav-target="${esc(a.target)}">${ico(SITE_NAV_ACTIONS[a.target]?.icon || 'compass', 13)}<span>${esc(a.label)} →</span></button>`)
        .join('');
      return `
        <div class="ai-coach-bubble assistant">
          <div class="ai-coach-bubble-head"><span class="ai-coach-bubble-role">AMPRIORA AI Guide</span></div>
          ${formatAICoachMarkdown(t.content)}
          ${btns ? `<div class="site-ai-actions">${btns}</div>` : ''}
        </div>
      `;
    }).join('');

    const busyHtml = siteAssistantBusy
      ? `<div class="ai-coach-bubble assistant"><div class="ai-md-p" style="color:var(--ink-muted);">Finding the easiest path for you…</div></div>`
      : '';

    bodyEl.innerHTML = (siteAssistantTurns.length ? '' : welcomeHtml) + turnsHtml + busyHtml;

    bodyEl.querySelectorAll('[data-site-q]').forEach((btn) => {
      btn.onclick = () => askSiteAssistant(btn.getAttribute('data-site-q') || '');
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
    const historySnapshot = siteAssistantTurns.slice(-6).map((t) => ({ role: t.role, content: t.content }));
    siteAssistantTurns.push({ role: 'user', content: prompt });
    siteAssistantBusy = true;
    syncSiteAssistantWidget();

    let rawReply = '';
    const isFileProto = typeof window !== 'undefined' && window.location && window.location.protocol === 'file:';
    if (!isFileProto && typeof S.askAI === 'function') {
      const res = await S.askAI('site_guide', prompt, _buildSiteAssistantContext(st), 'auto', historySnapshot);
      if (res && res.reply) rawReply = res.reply;
    }
    if (!rawReply) {
      rawReply = _buildOfflineSiteGuideReply(prompt, st);
    }

    const parsed = _extractAssistantActions(rawReply, prompt, st);
    siteAssistantTurns.push({
      role: 'assistant',
      content: parsed.text,
      actions: parsed.actions
    });
    siteAssistantBusy = false;
    syncSiteAssistantWidget();
  }

  function openForgotPasswordModal() {
    const preRole = loginRole === 'mentor' ? 'mentor' : 'student';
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
    const role = st.authRole === 'mentor' ? 'mentor' : 'student';
    const email = role === 'mentor' ? st.mentorProfile?.email : st.profile?.email;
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
        { label: 'Opportunities & Hackathon Team Finder', run: () => S.setView('opportunities') },
        { label: '48-Hour Mini Projects', run: () => S.setView('proof-sprints') },
        { label: 'AI Resume Builder', run: () => S.setView('resume') },
        { label: 'Skill Tests & Certificates', run: () => S.setView('assessments') },
        { label: 'Digital Portfolio & QR Code', run: () => S.setView('portfolio') },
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
    const pendingApps = (st.adminData?.mentorApplications || []).filter((a) => a.status === 'Pending').length;

    const badgeValues = {
      readiness: readiness.hasTarget ? readiness.overallPct + '%' : 'Set Goal',
      opps: (st.postedOpportunities || []).length,
      badges: verifiedCount,
      chats: unreadChats || '',
      mentees: (st.mentorData?.mentees || []).length,
      pendingReviews: pendingReviews || '',
      usersCount: (st.adminData?.users || []).length
    };

    const viewMap = {
      dashboard: renderDashboard,
      profile: window.AMPRIORA_CAREER.renderProfile,
      'dream-track': window.AMPRIORA_CAREER.renderDreamTrack,
      opportunities: window.AMPRIORA_CAREER.renderOpportunities,
      'proof-sprints': window.AMPRIORA_CAREER.renderProofSprints,
      resume: window.AMPRIORA_CAREER.renderResumeBuilder,
      assessments: window.AMPRIORA_GROWTH.renderAssessments,
      portfolio: window.AMPRIORA_GROWTH.renderSmartPortfolio,
      community: window.AMPRIORA_GROWTH.renderCommunity,
      personality: window.AMPRIORA_GROWTH.renderPersonality,
      interview: window.AMPRIORA_INTERVIEW.renderHub,
      'interview-hr': window.AMPRIORA_INTERVIEW.renderHRRound,
      'interview-gd': window.AMPRIORA_INTERVIEW.renderGDRound,
      'interview-tech': window.AMPRIORA_INTERVIEW.renderTechVivaRound,
      'interview-aptitude': window.AMPRIORA_INTERVIEW.renderAptitudeRound,
      'mentor-dashboard': window.AMPRIORA_ROLES.renderMentorDashboard,
      'mentor-mentees': window.AMPRIORA_ROLES.renderMentorMentees,
      'mentor-reviews': window.AMPRIORA_ROLES.renderMentorReviews,
      'mentor-sessions': window.AMPRIORA_ROLES.renderMentorSessions,
      'admin-dashboard': window.AMPRIORA_ROLES.renderAdminDashboard,
      'admin-users': window.AMPRIORA_ROLES.renderAdminUsers,
      'admin-content': window.AMPRIORA_ROLES.renderAdminContent,
      'admin-announcements': window.AMPRIORA_ROLES.renderAdminAnnouncements
    };

    const defaultView = role === 'mentor' ? 'mentor-dashboard' : role === 'admin' ? 'admin-dashboard' : 'dashboard';
    const mentorAllowed = new Set(['mentor-dashboard', 'mentor-mentees', 'mentor-reviews', 'mentor-sessions', 'opportunities', 'community']);
    const adminAllowed = new Set(['admin-dashboard', 'admin-users', 'admin-content', 'admin-announcements', 'opportunities']);
    let resolvedView = st.currentView;
    if (role === 'mentor' && !mentorAllowed.has(resolvedView)) resolvedView = 'mentor-dashboard';
    else if (role === 'admin' && !adminAllowed.has(resolvedView)) resolvedView = 'admin-dashboard';
    else if (role === 'student' && (resolvedView.startsWith('mentor-') || resolvedView.startsWith('admin-'))) resolvedView = 'dashboard';
    const viewFn = viewMap[resolvedView] || viewMap[defaultView] || renderDashboard;

    const navSections =
      role === 'mentor' ? MENTOR_NAV_SECTIONS : role === 'admin' ? ADMIN_NAV_SECTIONS : NAV_SECTIONS;

    const activeUser =
      role === 'mentor'
        ? st.mentorProfile || D.mentorProfile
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
        : role === 'admin'
          ? `
          <div class="rail-readiness-box">
            <div style="display:flex; justify-content:space-between; font-size:0.72rem; color:var(--ink-muted); margin-bottom:4px; font-weight:600;">
              <span>ADMIN CONTROL</span>
              <span class="mono" style="color:var(--coral); font-weight:700;">LIVE</span>
            </div>
            <div style="font-weight:700; font-size:0.92rem;">${(st.adminData?.users || []).length} Active Accounts</div>
            <div style="font-size:0.76rem; color:var(--ink-muted); margin-top:4px;">${pendingApps} mentor approval${pendingApps === 1 ? '' : 's'}</div>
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
                  <span>${role === 'mentor' ? 'Search students, submissions, sessions…' : role === 'admin' ? 'Search users, moderation, notices…' : 'Search Career Goal, Skill Tests, Resume, Interviews…'}</span>
                </span>
                <kbd>Ctrl K</kbd>
              </button>
            </div>
            <div class="topbar-right">
              ${topbarChips}
              ${renderAudioControl('topbar')}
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
        el.style.setProperty('--amp-delay', `${Math.min(aboveIdx, 10) * 85}ms`);
        el.classList.add('amp-stagger');
        aboveIdx += 1;
      } else {
        el.style.setProperty('--amp-delay', '40ms');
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

    const routeKey = st.publicPage === 'calibration'
      ? 'pub:calibration'
      : st.isAuthenticated
      ? `auth:${st.authRole || 'student'}:${st.currentView || 'dashboard'}`
      : `pub:${st.publicPage || 'landing'}`;
    const isRouteChange = routeKey !== lastAnimatedRouteKey;
    lastAnimatedRouteKey = routeKey;

    const isFocusGuardView = st.isAuthenticated && (st.currentView === 'assessments' || st.currentView === 'personality');
    window.AMPRIORA_AUDIO?.setContextGuard(isFocusGuardView);
    if (!isFocusGuardView) {
      window.AMPRIORA_AUDIO?.ensurePlaying();
    }

    if (st.publicPage === 'calibration') {
      if (lastPublicRendered !== 'calibration') animateAuthRise = true;
      lastPublicRendered = 'calibration';
      app.innerHTML = renderCalibrationPage();
      wireCalibrationListeners();
      window.AMPRIORA_3D?.initAuroraAuth('auth-aurora-canvas', { role: 'student', mode: 'signup' });
    } else if (st.isAuthenticated) {
      lastPublicRendered = '';
      app.innerHTML = renderShell();
      if (st.currentView === 'portfolio') {
        window.AMPRIORA_GROWTH.hydrateQR();
      } else if (st.currentView === 'dashboard' && dashTab === 'gaps') {
        window.AMPRIORA_3D?.initSkillPolyhedron('dash-3d-canvas', st.profile.skills);
      }
    } else if (st.publicPage === 'login') {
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

    let promptEl = document.getElementById('amp-audio-prompt');
    if (!promptEl) {
      promptEl = document.createElement('button');
      promptEl.id = 'amp-audio-prompt';
      promptEl.type = 'button';
      promptEl.className = 'amp-audio-prompt hidden';
      promptEl.innerHTML = '<span class="pulse-dot"></span><span>Click anywhere to start AMPRIORA music ♫</span>';
      promptEl.onclick = () => window.AMPRIORA_AUDIO?.ensurePlaying();
      document.body.appendChild(promptEl);
    }
    if (window.AMPRIORA_AUDIO) {
      syncAudioUI(window.AMPRIORA_AUDIO.getState());
    }
    syncSiteAssistantWidget();
  }

  function goSignup(role = 'student') {
    signupDraft.role = role === 'mentor' ? 'mentor' : 'student';
    signupDraft.step = 1;
    signupDraft.mode = 'choose';
    animateAuthRise = true;
    S.setPublicPage('signup');
  }

  function navigate(viewId) {
    mobileNavOpen = false;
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
    window.AMPRIORA_AUDIO?.ensurePlaying();
    const root = document.documentElement;
    if (!root.classList.contains('amp-handoff-active')) return;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        root.classList.add('amp-handoff-reveal');
        _applyPageAnimations(true, true);
        setTimeout(() => {
          root.classList.remove('amp-handoff-active', 'amp-handoff-reveal');
          document.getElementById('amp-handoff-veil')?.remove();
          window.AMPRIORA_AUDIO?.ensurePlaying();
        }, 560);
      });
    });
  }

  window.addEventListener('ampriora:hydrated', () => {
    _applyPageAnimations(true, true);
  });

  document.addEventListener('click', (e) => {
    if (audioPanelLoc && !e.target.closest?.('.amp-audio-wrap')) {
      audioPanelLoc = null;
      render();
    }
  });

  window.AMPRIORA_AUDIO?.subscribe(syncAudioUI);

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
    initials,
    toast,
    openModal,
    closeModal,
    goSignup,
    toggleCalUpload: () => {
      calUploadVisible = !calUploadVisible;
      render();
    },
    goCalibration: () => {
      if (typeof window !== 'undefined' && window.location && /^https?:/i.test(window.location.protocol)) {
        window.location.href = 'calibration.html';
      } else {
        S.openCalibrationView();
      }
    },
    setLoginRole: (role) => {
      loginEmailDraft = document.getElementById('login-email')?.value || '';
      loginRole = role === 'mentor' ? 'mentor' : 'student';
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
      signupDraft.role = role === 'mentor' ? 'mentor' : 'student';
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
    toggleAudio: () => {
      const on = window.AMPRIORA_AUDIO?.toggle();
      const aud = window.AMPRIORA_AUDIO?.getState();
      if (on && aud?.pausedByGuard) {
        toast('Audio enabled — auto-paused during Skill Tests & Speaking Practice.');
      } else {
        toast(on ? 'Studio ambient audio enabled' : 'Studio audio muted');
      }
      if (audioPanelLoc) render();
    },
    toggleAudioPanel: (loc, e) => {
      if (e) e.stopPropagation();
      audioPanelLoc = audioPanelLoc === loc ? null : loc;
      render();
    },
    setAudioVolume: (val) => {
      window.AMPRIORA_AUDIO?.setVolume(Number(val) / 100);
    },
    uploadAudioTrack: (file) => {
      if (!file) return;
      window.AMPRIORA_AUDIO?.uploadTrack(file);
      toast(`Playing track: ${file.name}`);
      render();
    },
    useBuiltInAudio: () => {
      window.AMPRIORA_AUDIO?.useBuiltInSynth();
      toast('Switched to Built-in Studio Ambient Pad');
      render();
    },
    openBookMentorSessionModal: () => {
      const mentors = S.get().mentorsDirectory || [];
      if (!mentors.length) {
        toast('No verified mentors have published office hours yet.');
        return;
      }
      openModal(`
        <div class="modal-card" style="max-width:500px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
            <h2 style="font-size:1.3rem;">Book a 1-on-1 Mentor Session</h2>
            <button type="button" class="btn btn-ghost btn-sm" onclick="AMPRIORA_UI.closeModal()">✕</button>
          </div>
          <form id="book-mentor-session-form" style="display:flex; flex-direction:column; gap:12px;">
            <div>
              <label class="field-label">Select Verified Mentor</label>
              <select class="select" id="bms-mentor">
                ${mentors.map((m) => `<option value="${m.id}" data-name="${esc(m.name)}" data-domain="${esc(m.domain || 'Tech')}" data-slots="${esc(m.availability_slots || '')}">${esc(m.name)} — ${esc(m.domain)} (${esc(m.availability_slots)})</option>`).join('')}
              </select>
            </div>
            <div>
              <label class="field-label">What would you like help with?</label>
              <input class="input" id="bms-topic" placeholder="e.g. Resume review / Mock interview / Career roadmap" required />
            </div>
            <div class="grid-2" style="gap:10px;">
              <div>
                <label class="field-label">Preferred Day &amp; Time</label>
                <input class="input" id="bms-slot" value="${esc(mentors[0]?.availability_slots || 'Tomorrow · 18:00 IST')}" required />
              </div>
              <div>
                <label class="field-label">Format</label>
                <select class="select" id="bms-mode">
                  <option>Video + Whiteboard</option>
                  <option>Resume &amp; Portfolio Review</option>
                  <option>Mock Interview</option>
                </select>
              </div>
            </div>
            <button type="submit" class="btn btn-primary" style="width:100%;">Request 1-on-1 Session →</button>
          </form>
        </div>
      `);
      const sel = document.getElementById('bms-mentor');
      const slotEl = document.getElementById('bms-slot');
      if (sel && slotEl) {
        sel.onchange = () => {
          const opt = sel.options[sel.selectedIndex];
          if (opt && opt.dataset.slots) slotEl.value = opt.dataset.slots;
        };
      }
      const form = document.getElementById('book-mentor-session-form');
      if (form) {
        form.onsubmit = async (e) => {
          e.preventDefault();
          const opt = sel.options[sel.selectedIndex];
          await S.bookStudentSession({
            mentorUserId: Number(sel.value),
            mentorName: opt?.dataset?.name || 'Mentor',
            topic: document.getElementById('bms-topic').value.trim(),
            scheduledSlot: slotEl.value.trim(),
            sector: opt?.dataset?.domain || 'Tech',
            mode: document.getElementById('bms-mode').value
          });
          closeModal();
          toast('1-on-1 session request sent to Mentor!');
        };
      }
    },
    setDashTab: (tab) => { dashTab = tab; render(); },
    openDeleteAccountModal,
    render
  };
})();
