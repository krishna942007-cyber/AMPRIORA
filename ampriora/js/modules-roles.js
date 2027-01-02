/**
 * AMPRIORA — Dedicated Mentor & Admin Dashboards
 * Separate role-scoped workspaces accessible via unified role-based login.
 */
window.AMPRIORA_ROLES = (function () {
  const S = window.AMPRIORA_STATE;
  const D = window.AMPRIORA_DATA;

  let menteeFilter = '';
  let mentorSectorFilter = 'All';
  let adminUserRoleFilter = 'All';
  let adminUserQuery = '';
  let adminVerifyPendingOnly = false;
  let proctorAuditCache = { loaded: false, loading: false, logs: [], summary: { total_events: 0, auto_locks: 0, camera_flags: 0 } };

  function ensureProctorAuditLoaded(force = false) {
    if ((proctorAuditCache.loaded && !force) || proctorAuditCache.loading) return;
    if (typeof S.fetchProctorAuditLogs !== 'function') return;
    proctorAuditCache.loading = true;
    S.fetchProctorAuditLogs()
      .then((res) => {
        proctorAuditCache.logs = Array.isArray(res && res.logs) ? res.logs : [];
        proctorAuditCache.summary = (res && res.summary) || { total_events: 0, auto_locks: 0, camera_flags: 0 };
        proctorAuditCache.loaded = true;
        proctorAuditCache.loading = false;
        window.AMPRIORA_UI?.render?.();
      })
      .catch(() => {
        proctorAuditCache.loaded = true;
        proctorAuditCache.loading = false;
      });
  }
  let recruiterOppFilter = 'All';
  let recruiterTalentQuery = '';
  let recruiterVerifiedOnly = false;
  let recruiterMinProofScore = 0;

  function _estimateCandidateProofScore(candidate = {}) {
    const vCnt = Number(candidate.verifiedCount || (candidate.skills || []).filter((s) => s.verified).length || 0);
    const totalSk = (candidate.skills || []).length;
    const xp = Number(candidate.xp || 0);
    const streak = Number(candidate.streakDays || 0);
    const raw = Math.min(120, vCnt * 26 + Math.max(0, totalSk - vCnt) * 8)
      + Math.min(110, (Number(candidate.projectsCount || 0) || (vCnt > 0 ? 1 : 0)) * 35)
      + Math.min(90, Math.round(xp / 25) + vCnt * 12)
      + Math.min(80, streak * 5 + Math.round(xp / 35));
    const total = Math.min(400, Math.max(20, raw));
    const tier = total >= 320 ? 'Pinnacle' : total >= 220 ? 'Prime' : total >= 120 ? 'Readiness' : 'Explorer';
    return { total, tier };
  }

  const MENTOR_SECTORS = ['All', 'Tech', 'Banking', 'Sports', 'Dance & Arts'];
  const MENTOR_SPECIALTY_PRESETS = [
    'Mock Interviews',
    'Resume Audit',
    'System Design',
    'Career Roadmap',
    'Portfolio Review',
    'DSA Coaching',
    'Banking & KYC',
    'Stage & Arts Coaching'
  ];
  const REVIEW_PRESET_CHIPS = [
    { label: '✓ Clean Docs & Structure', text: 'Well-structured deliverable with clear documentation and reproducible proof.' },
    { label: '✓ Strong Problem Solving', text: 'Solid technical approach and clear reasoning from problem to working solution.' },
    { label: '⚑ Add Live Demo URL', text: 'Good foundation — please add a working live link or short screen recording before re-submitting.' },
    { label: '⚑ Cover Edge Cases', text: 'Core flow works, though input validation and edge-case handling need tightening.' }
  ];

  function _inferSector(textOrObj) {
    if (textOrObj && typeof textOrObj === 'object' && textOrObj.sector) return textOrObj.sector;
    const blob = String(typeof textOrObj === 'object' ? JSON.stringify(textOrObj) : textOrObj || '').toLowerCase();
    if (/(bank|kyc|credit|audit|finance|tally|nism|hdfc|icici|sbi|axis|kotak)/i.test(blob)) return 'Banking';
    if (/(sport|coach|athlet|cricket|football|badminton|fitness)/i.test(blob)) return 'Sports';
    if (/(dance|choreo|stage|kathak|bharatanatyam|performing arts)/i.test(blob)) return 'Dance & Arts';
    return 'Tech';
  }

  function _renderSectorTabs(items = []) {
    return `
      <div class="tab-strip" style="margin-bottom:16px;">
        ${MENTOR_SECTORS.map((sec) => {
          const cnt =
            sec === 'All'
              ? items.length
              : items.filter((item) => _inferSector(item) === sec).length;
          return `
            <button type="button" class="tab-btn ${mentorSectorFilter === sec ? 'active' : ''}"
              onclick="AMPRIORA_ROLES.setMentorSector('${sec}')">
              ${esc(sec)}${items.length ? ` (${cnt})` : ''}
            </button>
          `;
        }).join('')}
      </div>
    `;
  }

  function esc(str) {
    return window.AMPRIORA_UI.esc(str);
  }

  /* ==========================================================================
     MENTOR WORKSPACE (Assigned Mentees, Review Queue, 1-on-1 Sessions)
     ========================================================================== */
  function renderMentorDashboard() {
    const st = S.get();
    const mp = st.mentorProfile || D.mentorProfile;
    const md = st.mentorData || D.mentorSuite;
    const allMentees = md.mentees || [];
    const allSessions = md.sessions || [];
    const allQueue = md.reviewQueue || [];
    const allAssignments = md.assignments || [];
    const allOpps = st.postedOpportunities || [];

    const bySector = (arr) =>
      mentorSectorFilter === 'All' ? arr : arr.filter((x) => _inferSector(x) === mentorSectorFilter);

    const mentees = bySector(allMentees);
    const sessions = bySector(allSessions);
    const pendingReviews = bySector(allQueue).filter((r) => r.status === 'Pending');
    const assignments = bySector(allAssignments);
    const postedOpps = bySector(allOpps);

    const avgReadiness = mentees.length
      ? Math.round(mentees.reduce((acc, m) => acc + (Number(m.readiness) || 0), 0) / mentees.length)
      : null;
    const expertiseList = Array.isArray(mp.expertise) ? mp.expertise : [];
    const verStatus = (mp.verificationStatus || 'verified').toLowerCase();
    const isVerifiedMentor = verStatus === 'verified';
    const acceptingStudents = mp.acceptingStudents !== false;
    const pendingSessions = sessions.filter((s) => s.status === 'Pending');
    const reviewedCount = allQueue.filter((r) => r.status === 'Reviewed').length;
    const totalReviews = allQueue.length;
    const reviewCompletionPct = totalReviews ? Math.round((reviewedCount / totalReviews) * 100) : 100;
    const circumference = 2 * Math.PI * 38;
    const ringOffset = circumference - (reviewCompletionPct / 100) * circumference;

    const cohortReady = mentees.filter((m) => (Number(m.readiness) || 0) >= 80).length;
    const cohortGrowing = mentees.filter((m) => {
      const r = Number(m.readiness) || 0;
      return r >= 50 && r < 80;
    }).length;
    const cohortNeedsHelp = mentees.filter((m) => (Number(m.readiness) || 0) < 50).length;
    const prioritySteps = [
      {
        num: '1',
        title: 'Submissions to Review',
        sub: pendingReviews.length ? `${pendingReviews.length} waiting` : 'All caught up',
        done: pendingReviews.length === 0 && totalReviews > 0,
        view: 'mentor-reviews',
        cta: pendingReviews.length ? `Review (${pendingReviews.length})` : 'Open Queue'
      },
      {
        num: '2',
        title: '1-on-1 Sessions',
        sub: pendingSessions.length ? `${pendingSessions.length} new request(s)` : `${sessions.length} scheduled`,
        done: pendingSessions.length === 0 && sessions.length > 0,
        view: 'mentor-sessions',
        cta: pendingSessions.length ? 'Approve Requests' : 'Manage Calendar'
      },
      {
        num: '3',
        title: 'My Students',
        sub: `${mentees.length} in cohort`,
        done: mentees.length >= 1,
        view: 'mentor-mentees',
        cta: 'Open Roster'
      },
      {
        num: '4',
        title: 'Mentor Profile & Slots',
        sub: mp.availabilitySlots ? 'Slots published' : 'Add availability',
        done: Boolean(mp.availabilitySlots && mp.bio && expertiseList.length),
        view: 'mentor-profile',
        cta: 'Open Mentor Profile'
      }
    ];
    const nextPriority = prioritySteps.find((s) => !s.done) || prioritySteps[0];
    const sectorAttr = ['Tech', 'Banking', 'Sports', 'Dance & Arts'].includes(mp.domain) ? mp.domain : 'Tech';
    const mentorInitials = window.AMPRIORA_UI?.initials ? window.AMPRIORA_UI.initials(mp.name || 'Mentor') : 'MN';

    return `
      <div class="dash-hero-cockpit" data-sector="${esc(sectorAttr)}">
        <div class="dash-cockpit-grid">
          <div>
            <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap; margin-bottom:8px;">
              <span class="pill pill-lime">Mentor Workspace · ${esc(mp.domain || 'Multi-Domain')}</span>
              <span class="pill ${isVerifiedMentor ? 'pill-emerald' : verStatus === 'rejected' ? 'pill-coral' : 'pill-amber'}">
                ${isVerifiedMentor ? '✓ Admin Verified Mentor' : verStatus === 'rejected' ? '⚠ Verification Declined' : '⏳ Pending Admin Review'}
              </span>
              <button type="button" class="pill ${acceptingStudents ? 'pill-emerald' : 'pill-amber'}" style="cursor:pointer; border:none;" onclick="AMPRIORA_ROLES.toggleMentorAccepting()">
                ${acceptingStudents ? '● Accepting Students' : '⏸ Bookings Paused'}
              </button>
            </div>
            <h1 style="font-size:clamp(1.45rem, 2.4vw, 2rem); margin:0 0 6px;">${window.AMPRIORA_UI?.getTimeGreeting ? window.AMPRIORA_UI.getTimeGreeting() : 'Welcome'}, ${esc(mp.name)}</h1>
            <p style="font-size:0.9rem; color:var(--ink-muted); margin-bottom:12px;">
              ${esc(mp.title || 'Career Mentor')}${mp.org ? ` · <strong style="color:var(--ink);">${esc(mp.org)}</strong>` : ''}
            </p>
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              <button class="btn btn-primary btn-sm" onclick="AMPRIORA_STATE.setView('mentor-profile')">Mentor Profile &amp; Slots →</button>
              <button class="btn btn-outline btn-sm" onclick="AMPRIORA_ROLES.openAddMenteeModal()">+ Add Student</button>
              <button class="btn btn-outline btn-sm" onclick="AMPRIORA_CAREER.openCreateSprintModal()">+ 48h Mini Project</button>
              <button class="btn btn-outline btn-sm" onclick="${isVerifiedMentor ? 'AMPRIORA_CAREER.openPostJobModal()' : 'AMPRIORA_ROLES.openMentorVerificationModal()'}">${isVerifiedMentor ? '+ Post Job / Referral' : '🔒 Verify to Post Jobs'}</button>
            </div>
          </div>

          <div class="cockpit-ring-box">
            <div class="cockpit-ring-wrap">
              <svg viewBox="0 0 94 94" style="width:94px; height:94px; transform:rotate(-90deg);">
                <defs>
                  <linearGradient id="mentorRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stop-color="#0d9488"/>
                    <stop offset="100%" stop-color="#1d4ed8"/>
                  </linearGradient>
                </defs>
                <circle cx="47" cy="47" r="38" fill="none" stroke="var(--border-strong)" stroke-width="8" stroke-opacity="0.45"/>
                <circle cx="47" cy="47" r="38" fill="none" stroke="url(#mentorRingGrad)" stroke-width="8" stroke-linecap="round"
                  stroke-dasharray="${circumference.toFixed(1)}" stroke-dashoffset="${ringOffset.toFixed(1)}" />
              </svg>
              <div class="cockpit-ring-center">
                <span class="mono gradient-text" style="font-size:1.3rem; font-weight:800; line-height:1;">${reviewCompletionPct}%</span>
                <span style="font-size:0.6rem; color:var(--ink-muted); font-weight:700; text-transform:uppercase; margin-top:2px;">Reviews Done</span>
              </div>
            </div>
            <div style="display:flex; flex-direction:column; gap:5px;">
              <div style="font-size:0.78rem; font-weight:700; color:var(--ink);">Students: <span style="color:var(--accent);">${mentees.length}</span> · Avg Fit: <span style="color:var(--emerald);">${avgReadiness !== null ? `${avgReadiness}%` : '—'}</span></div>
              <div style="font-size:0.78rem; color:var(--ink-muted);">Pending Queue: <strong>${pendingReviews.length}</strong> · Hosted: <strong>${mp.sessionsCompleted || 0}</strong></div>
              <div style="display:flex; gap:6px; margin-top:4px; flex-wrap:wrap;">
                <button class="btn btn-lime btn-sm" style="padding:5px 10px; font-size:0.74rem;" onclick="AMPRIORA_ROLES.openAssignTaskModal()">📋 Assign Task</button>
                <button class="btn btn-outline btn-sm" style="padding:5px 10px; font-size:0.74rem;" onclick="AMPRIORA_ROLES.openNewSessionModal()">+ 1-on-1</button>
              </div>
            </div>
          </div>

          <div class="amp-mini-qr-pass">
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <span class="mono" style="font-size:0.67rem; color:#5eead4; font-weight:700; letter-spacing:0.06em;">MENTOR CARD PREVIEW</span>
              <span class="pill" style="background:rgba(16,185,129,0.18); color:#6ee7b7; border-color:rgba(16,185,129,0.3); font-size:0.66rem; padding:2px 8px;">${esc(mentorInitials)}</span>
            </div>
            <div style="font-weight:700; font-size:0.96rem;">${esc(mp.availabilitySlots || 'Set Weekly Office Hours')}</div>
            <div class="mono" style="font-size:0.7rem; color:rgba(203,213,225,0.78); overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${expertiseList.slice(0, 3).map((x) => esc(x)).join(' · ') || 'Add coaching specialties'}</div>
            <button type="button" class="btn btn-lime btn-sm" style="width:100%; padding:6px 10px; font-size:0.75rem; margin-top:2px;" onclick="AMPRIORA_STATE.setView('mentor-profile')">
              Open Mentor Profile →
            </button>
          </div>
        </div>
      </div>

      ${
        (st.adminData?.announcements || []).length > 0
          ? `<div class="card" style="margin-bottom:16px; padding:12px 16px; border-left:4px solid var(--accent-2); background:var(--bg-subtle); display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
              <div>
                <span class="pill pill-accent" style="font-size:0.68rem;">Platform Notice · ${esc(st.adminData.announcements[0].date || 'Latest')}</span>
                <strong style="font-size:0.9rem; margin-left:6px;">${esc(st.adminData.announcements[0].title)}</strong>
                <span style="font-size:0.84rem; color:var(--ink-muted); margin-left:6px;">${esc(st.adminData.announcements[0].body)}</span>
              </div>
            </div>`
          : ''
      }

      ${
        !isVerifiedMentor
          ? `<div id="mentor-verification-banner" class="card" style="margin-bottom:18px; border:1px solid rgba(245,158,11,0.45); background:linear-gradient(135deg, rgba(245,158,11,0.12), var(--bg-card)); display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
              <div>
                <strong style="font-size:0.95rem;">${verStatus === 'rejected' ? 'Mentor Verification Declined — Update Proof' : 'Mentor Verification Pending Admin Review'}</strong>
                <div style="font-size:0.83rem; color:var(--ink-muted); margin-top:4px;">
                  Publishing public jobs/internships stays locked until an Admin verifies your proof URL &amp; credentials.
                  ${mp.proofUrl ? ` Submitted proof: <span class="mono">${esc(mp.proofUrl)}</span>` : ''}
                </div>
              </div>
              <button type="button" class="btn btn-primary btn-sm" onclick="AMPRIORA_ROLES.openMentorVerificationModal()">${mp.proofUrl ? 'Update Verification Proof' : 'Submit Verification Proof →'}</button>
            </div>`
          : ''
      }

      <div class="card dash-journey-card">
        <div class="dash-journey-head">
          <div>
            <span class="pill pill-accent" style="margin-bottom:4px;">Priority Coaching Queue</span>
            <h3 style="font-size:1.05rem; margin:2px 0 0;">Recommended Next Focus: ${esc(nextPriority.title)}</h3>
          </div>
          <button type="button" class="btn btn-primary btn-sm" onclick="AMPRIORA_STATE.setView('${nextPriority.view}')">
            ${esc(nextPriority.cta)} →
          </button>
        </div>
        <div class="dash-journey-steps">
          ${prioritySteps
            .map((step) => {
              const isCur = !step.done && step === nextPriority;
              return `
              <button type="button" class="dash-journey-step ${step.done ? 'is-done' : isCur ? 'is-current' : ''}" onclick="AMPRIORA_STATE.setView('${step.view}')">
                <span class="dash-journey-badge">${step.done ? '✓' : step.num}</span>
                <span style="min-width:0;">
                  <span style="display:block; font-weight:700; font-size:0.84rem; color:var(--ink);">${esc(step.title)}</span>
                  <span style="display:block; font-size:0.74rem; color:var(--ink-muted); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${esc(step.sub)}</span>
                </span>
              </button>
            `;
            })
            .join('')}
        </div>
      </div>

      ${_renderSectorTabs([...allMentees, ...allQueue, ...allOpps])}

      <div class="bento-asymmetric" style="margin-bottom:22px;">
        <div class="card" style="display:flex; flex-direction:column; gap:14px;">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
            <h2 style="font-size:1.25rem;">Cohort Readiness Overview</h2>
            <div style="display:flex; gap:8px;">
              <button class="btn btn-outline btn-sm" onclick="AMPRIORA_ROLES.openAddMenteeModal()">+ Add Student</button>
              <button class="btn btn-ghost btn-sm" onclick="AMPRIORA_STATE.setView('mentor-mentees')">View All →</button>
            </div>
          </div>
          ${
            mentees.length > 0
              ? `<div class="grid-3" style="gap:10px;">
                  <div style="padding:10px 12px; border-radius:12px; background:var(--emerald-soft); border:1px solid rgba(5,150,105,0.22);">
                    <div class="mono" style="font-size:1.2rem; font-weight:800; color:var(--emerald);">${cohortReady}</div>
                    <div style="font-size:0.75rem; color:var(--ink-muted); font-weight:600;">Interview Ready (80%+)</div>
                  </div>
                  <div style="padding:10px 12px; border-radius:12px; background:var(--accent-soft); border:1px solid rgba(29,78,216,0.2);">
                    <div class="mono" style="font-size:1.2rem; font-weight:800; color:var(--accent);">${cohortGrowing}</div>
                    <div style="font-size:0.75rem; color:var(--ink-muted); font-weight:600;">On Track (50–79%)</div>
                  </div>
                  <div style="padding:10px 12px; border-radius:12px; background:var(--coral-soft); border:1px solid rgba(220,38,38,0.22);">
                    <div class="mono" style="font-size:1.2rem; font-weight:800; color:var(--coral);">${cohortNeedsHelp}</div>
                    <div style="font-size:0.75rem; color:var(--ink-muted); font-weight:600;">Needs Attention (&lt;50%)</div>
                  </div>
                </div>`
              : ''
          }
          <div style="display:flex; flex-direction:column; gap:12px;">
            ${
              mentees.length === 0
                ? `<div style="padding:18px; border-radius:14px; background:var(--bg-subtle); border:1px dashed var(--border-strong); font-size:0.86rem; color:var(--ink-muted);">
                    No students in this view yet. Click <strong>+ Add Student</strong> to add a student and start assigning Mini Projects or 1-on-1 sessions.
                  </div>`
                : mentees
                    .slice(0, 5)
                    .map(
                      (m) => `
              <div style="padding:14px 16px; border-radius:14px; background:var(--bg-subtle); border:1px solid var(--border); display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap;">
                <div style="min-width:190px;">
                  <div style="display:flex; gap:6px; align-items:center;">
                    <span style="font-weight:700; font-size:0.95rem;">${esc(m.name)}</span>
                    <span class="pill" style="font-size:0.68rem;">${esc(_inferSector(m))}</span>
                  </div>
                  <div style="font-size:0.8rem; color:var(--ink-muted);">${esc(m.target)} · Gap: <strong>${esc(m.gap)}</strong></div>
                </div>
                <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                  <span class="mono" style="font-weight:700; color:${m.readiness >= 80 ? 'var(--emerald)' : m.readiness >= 70 ? 'var(--accent)' : 'var(--amber)'};">${m.readiness}%</span>
                  <button class="btn btn-outline btn-sm" onclick="AMPRIORA_ROLES.openAssignTaskModal('${esc(m.name)}', '${esc(_inferSector(m))}')">Assign</button>
                </div>
              </div>
            `
                    )
                    .join('')
            }
          </div>
        </div>

        <div class="card" style="display:flex; flex-direction:column; gap:14px;">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <h2 style="font-size:1.25rem;">Upcoming 1-on-1 Sessions</h2>
            <button class="btn btn-ghost btn-sm" onclick="AMPRIORA_STATE.setView('mentor-sessions')">Manage →</button>
          </div>
          <div style="display:flex; flex-direction:column; gap:12px;">
            ${
              sessions.length === 0
                ? `<div style="padding:18px; border-radius:14px; background:var(--bg-subtle); border:1px dashed var(--border-strong); font-size:0.86rem; color:var(--ink-muted);">
                    No 1-on-1 sessions scheduled yet. Click <strong>+ Schedule 1-on-1</strong> to book a slot.
                  </div>`
                : sessions
                    .slice(0, 4)
                    .map((s) => {
                      const safeMeet = /^https?:\/\//i.test(mp.meetingUrl || '') ? mp.meetingUrl : '';
                      return `
              <div style="padding:14px; border-radius:14px; background:var(--bg-subtle); border:1px solid var(--border);">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
                  <span class="pill ${s.status === 'Completed' ? 'pill-emerald' : s.status === 'Confirmed' ? 'pill-accent' : 'pill-amber'}">${esc(s.status)}</span>
                  <span class="mono" style="font-size:0.75rem; color:var(--ink-faint);">${esc(s.time)}</span>
                </div>
                <div style="font-weight:700; font-size:0.92rem;">${esc(s.student)} — ${esc(s.topic)}</div>
                ${s.notes ? `<div style="font-size:0.78rem; color:var(--emerald); margin-top:4px;"><strong>Summary:</strong> ${esc(s.notes)}</div>` : ''}
                <div style="display:flex; justify-content:space-between; align-items:center; margin-top:10px; gap:8px; flex-wrap:wrap;">
                  <span style="font-size:0.78rem; color:var(--ink-muted);">${esc(s.duration || '45 min')} · ${esc(s.mode || 'Video')}</span>
                  <div style="display:flex; gap:6px; flex-wrap:wrap;">
                    ${safeMeet && s.status !== 'Completed' ? `<a class="btn btn-outline btn-sm" href="${esc(safeMeet)}" target="_blank" rel="noopener">Join Meeting ↗</a>` : ''}
                    ${
                      s.status === 'Completed'
                        ? `<button class="btn btn-outline btn-sm" onclick="AMPRIORA_ROLES.toggleSession('${esc(s.id)}', 'reopen')">Reopen</button>`
                        : s.status === 'Pending'
                          ? `<button class="btn btn-primary btn-sm" onclick="AMPRIORA_ROLES.toggleSession('${esc(s.id)}', 'approve')">Approve ✓</button>`
                          : `<button class="btn btn-outline btn-sm" onclick="AMPRIORA_ROLES.openCompleteSessionModal('${esc(s.id)}')">Mark Done ✓</button>`
                    }
                  </div>
                </div>
              </div>
            `;
                    })
                    .join('')
            }
          </div>
        </div>
      </div>

      <div class="grid-2" style="gap:20px;">
        <div class="card" style="display:flex; flex-direction:column; gap:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
            <div>
              <span class="pill pill-emerald">Synced to Student Career Goal</span>
              <h2 style="font-size:1.2rem; margin-top:6px;">Live Opportunities Posted (${postedOpps.length})</h2>
            </div>
            <button class="btn btn-primary btn-sm" onclick="AMPRIORA_CAREER.openPostJobModal()">+ Post New Opening</button>
          </div>
          ${
            postedOpps.length === 0
              ? `<div style="padding:16px; border-radius:12px; background:var(--bg-subtle); border:1px dashed var(--border-strong); font-size:0.85rem; color:var(--ink-muted);">
                  No live jobs or internships posted yet. Anything you post here syncs straight into Students' Opportunities and Career Goal.
                </div>`
              : postedOpps
                  .map(
                    (o) => `
              <div style="padding:12px 14px; border-radius:12px; background:var(--bg-subtle); border:1px solid var(--border); display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
                <div>
                  <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
                    <span class="pill pill-accent" style="font-size:0.68rem;">${esc(o.type || 'Job')}</span>
                    <span class="pill" style="font-size:0.68rem;">${esc(o.sector || _inferSector(o))}</span>
                    <strong style="font-size:0.92rem;">${esc(o.title)}</strong>
                  </div>
                  <div style="font-size:0.78rem; color:var(--ink-muted); margin-top:3px;">${esc(o.org)} · ${esc(o.location)} · ${esc(o.stipend)}</div>
                </div>
                <button class="btn btn-outline btn-sm" style="color:var(--coral);" onclick="AMPRIORA_ROLES.deleteOpportunity('${esc(o.id)}')">Remove</button>
              </div>
            `
                  )
                  .join('')
          }
        </div>

        <div class="card" style="display:flex; flex-direction:column; gap:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
            <div>
              <span class="pill pill-accent">Direct Student Goals</span>
              <h2 style="font-size:1.2rem; margin-top:6px;">Assigned Mini Projects &amp; Tasks (${assignments.length})</h2>
            </div>
            <button class="btn btn-outline btn-sm" onclick="AMPRIORA_ROLES.openAssignTaskModal()">+ Assign Task</button>
          </div>
          ${
            assignments.length === 0
              ? `<div style="padding:16px; border-radius:12px; background:var(--bg-subtle); border:1px dashed var(--border-strong); font-size:0.85rem; color:var(--ink-muted);">
                  No assigned tasks yet. Assign a 48h Mini Project, Skill Test, or custom milestone to guide a student.
                </div>`
              : assignments
                  .map(
                    (a) => `
              <div style="padding:12px 14px; border-radius:12px; background:var(--bg-subtle); border:1px solid var(--border); display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
                <div>
                  <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
                    <span class="pill ${a.status === 'Completed' ? 'pill-emerald' : 'pill-amber'}" style="font-size:0.68rem;">${esc(a.status)}</span>
                    <span class="pill" style="font-size:0.68rem;">${esc(a.type)} · ${esc(a.sector)}</span>
                    <strong style="font-size:0.9rem;">${esc(a.title)}</strong>
                  </div>
                  <div style="font-size:0.78rem; color:var(--ink-muted); margin-top:3px;">For <strong>${esc(a.student)}</strong> · Due ${esc(a.dueDate)}</div>
                </div>
                <button class="btn btn-outline btn-sm" onclick="AMPRIORA_ROLES.toggleAssignment('${esc(a.id)}')">
                  ${a.status === 'Completed' ? 'Reopen' : 'Mark Done ✓'}
                </button>
              </div>
            `
                  )
                  .join('')
          }
        </div>
      </div>
    `;
  }

  function renderMentorProfile() {
    const st = S.get();
    const mp = st.mentorProfile || D.mentorProfile;
    const md = st.mentorData || D.mentorSuite;
    const expertiseList = Array.isArray(mp.expertise) ? mp.expertise : [];
    const verStatus = (mp.verificationStatus || 'verified').toLowerCase();
    const isVerified = verStatus === 'verified';
    const accepting = mp.acceptingStudents !== false;
    const sectorAttr = ['Tech', 'Banking', 'Sports', 'Dance & Arts'].includes(mp.domain) ? mp.domain : 'Tech';
    const initials = window.AMPRIORA_UI?.initials ? window.AMPRIORA_UI.initials(mp.name || 'Mentor') : 'MN';
    const reviewedCount = (md.reviewQueue || []).filter((r) => r.status === 'Reviewed').length;
    const liveOppsCount = (st.postedOpportunities || []).length;

    return `
      <div class="dash-hero-cockpit" data-sector="${esc(sectorAttr)}">
        <div class="dash-cockpit-grid">
          <div style="display:flex; align-items:center; gap:16px; flex-wrap:wrap;">
            <div style="width:68px; height:68px; border-radius:20px; background:var(--grad-primary); color:#ffffff; display:grid; place-items:center; font-family:var(--font-display); font-size:1.5rem; font-weight:800; flex-shrink:0;">
              ${esc(initials)}
            </div>
            <div>
              <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap; margin-bottom:6px;">
                <span class="pill pill-lime">Mentor Coaching Studio</span>
                <span class="pill ${isVerified ? 'pill-emerald' : verStatus === 'rejected' ? 'pill-coral' : 'pill-amber'}">
                  ${isVerified ? '✓ Verified Mentor' : verStatus === 'rejected' ? '⚠ Verification Declined' : '⏳ Pending Admin Verification'}
                </span>
              </div>
              <h1 style="margin:0 0 4px; font-size:clamp(1.45rem, 2.3vw, 1.9rem);">${esc(mp.name || 'Mentor')}</h1>
              <p style="margin:0; font-size:0.9rem; color:var(--ink-muted);">
                ${esc(mp.title || 'Industry Mentor')}${mp.org ? ` · <strong style="color:var(--ink);">${esc(mp.org)}</strong>` : ''}${mp.yearsExp ? ` · ${esc(mp.yearsExp)}` : ''}
              </p>
            </div>
          </div>

          <div style="display:flex; flex-direction:column; gap:8px;">
            <button type="button" class="btn btn-sm ${accepting ? 'btn-lime' : 'btn-outline'}" onclick="AMPRIORA_ROLES.toggleMentorAccepting()">
              ${accepting ? '● Accepting 1-on-1 Bookings' : '⏸ Bookings Paused (Click to Open)'}
            </button>
            <button type="button" class="btn btn-outline btn-sm" onclick="AMPRIORA_ROLES.openMentorVerificationModal()">
              ${mp.proofUrl ? 'Update Verification Proof' : 'Submit Verification Proof →'}
            </button>
          </div>

          <div class="amp-mini-qr-pass">
            <span class="mono" style="font-size:0.67rem; color:#5eead4; font-weight:700; letter-spacing:0.06em;">MENTORING IMPACT</span>
            <div style="font-size:0.86rem; color:#f8fafc;"><strong>${(md.mentees || []).length}</strong> Students · <strong>${reviewedCount}</strong> Reviews Graded</div>
            <div style="font-size:0.82rem; color:rgba(203,213,225,0.86);"><strong>${mp.sessionsCompleted || 0}</strong> Sessions Hosted · <strong>${liveOppsCount}</strong> Live Roles</div>
          </div>
        </div>
      </div>

      <div class="bento-asymmetric">
        <form id="mentor-studio-profile-form" class="card" style="display:flex; flex-direction:column; gap:14px;" onsubmit="AMPRIORA_ROLES.saveMentorStudioProfile(event)">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
            <div>
              <h2 style="font-size:1.25rem; margin:0;">Coaching Identity &amp; Office Hours</h2>
              <p style="font-size:0.82rem; color:var(--ink-muted); margin:3px 0 0;">Tailored for Mentors — controls what students see when booking 1-on-1 guidance.</p>
            </div>
            <button type="submit" class="btn btn-primary btn-sm">Save Mentor Profile</button>
          </div>

          <div class="grid-2" style="gap:12px;">
            <div>
              <label class="field-label">Full Name</label>
              <input class="input" id="msp-name" value="${esc(mp.name || '')}" required />
            </div>
            <div>
              <label class="field-label">Role / Designation</label>
              <input class="input" id="msp-title" value="${esc(mp.title || '')}" placeholder="e.g. Staff Backend Engineer / VP Credit" />
            </div>
          </div>

          <div class="grid-3" style="gap:12px;">
            <div>
              <label class="field-label">Organization / Company</label>
              <input class="input" id="msp-org" value="${esc(mp.org || '')}" placeholder="e.g. Google / HDFC / Academy" />
            </div>
            <div>
              <label class="field-label">Primary Field</label>
              <select class="select" id="msp-domain">
                ${['Multi-Domain', 'Tech', 'Banking', 'Sports', 'Dance & Arts']
                  .map((d) => `<option value="${esc(d)}" ${mp.domain === d ? 'selected' : ''}>${esc(d)}</option>`)
                  .join('')}
              </select>
            </div>
            <div>
              <label class="field-label">Experience</label>
              <input class="input" id="msp-years" value="${esc(mp.yearsExp || '')}" placeholder="e.g. 6+ years" />
            </div>
          </div>

          <div>
            <label class="field-label">Mentoring Specialties (comma-separated, or tap presets below)</label>
            <input class="input" id="msp-expertise" value="${esc(expertiseList.join(', '))}" placeholder="e.g. Mock Interviews, Resume Audit, System Design" />
            <div class="sim-toggle-row">
              ${MENTOR_SPECIALTY_PRESETS.map((tag) => {
                const active = expertiseList.some((x) => x.toLowerCase() === tag.toLowerCase());
                return `<button type="button" class="sim-toggle-pill ${active ? 'is-active' : ''}" onclick="AMPRIORA_ROLES.toggleMentorSpecialty('${esc(tag)}')">${active ? '✓ ' : '+ '}${esc(tag)}</button>`;
              }).join('')}
            </div>
          </div>

          <div class="grid-2" style="gap:12px;">
            <div>
              <label class="field-label">Weekly Office Hours</label>
              <input class="input" id="msp-slots" value="${esc(mp.availabilitySlots || '')}" placeholder="e.g. Tue & Thu · 19:00–21:00 IST" />
            </div>
            <div>
              <label class="field-label">Default Session Format</label>
              <select class="select" id="msp-mode">
                ${['Video + Whiteboard', 'Resume & Portfolio Review', 'Mock Interview', 'Career Roadmap Check']
                  .map((m) => `<option value="${esc(m)}" ${(mp.defaultMode || 'Video + Whiteboard') === m ? 'selected' : ''}>${esc(m)}</option>`)
                  .join('')}
              </select>
            </div>
          </div>

          <div>
            <label class="field-label">Meeting Room URL (Google Meet / Zoom)</label>
            <input class="input" id="msp-meet" value="${esc(mp.meetingUrl || '')}" placeholder="https://meet.google.com/..." />
          </div>

          <div>
            <label class="field-label">Mentoring Bio &amp; Coaching Focus</label>
            <textarea class="textarea" id="msp-bio" rows="3" placeholder="Tell students how you help them become interview-ready…">${esc(mp.bio || '')}</textarea>
          </div>

          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; padding-top:10px; border-top:1px solid var(--border);">
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              <button type="button" class="btn btn-outline btn-sm" onclick="AMPRIORA_UI.openChangePasswordModal()">Change Password</button>
              <button type="button" class="btn btn-outline btn-sm" style="color:var(--coral); border-color:var(--coral);" onclick="AMPRIORA_UI.openDeleteAccountModal()">Delete Account</button>
            </div>
            <button type="submit" class="btn btn-primary">Save Mentor Profile ✓</button>
          </div>
        </form>

        <div style="display:flex; flex-direction:column; gap:16px;">
          <div class="card" style="display:flex; flex-direction:column; gap:12px;">
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <span class="pill pill-accent">Student Directory Preview</span>
              <span class="pill ${accepting ? 'pill-emerald' : 'pill-amber'}" style="font-size:0.7rem;">${accepting ? 'Bookable Live' : 'Paused'}</span>
            </div>
            <p style="font-size:0.8rem; color:var(--ink-muted); margin:0;">How students see your Mentor Card before requesting a 1-on-1 or DM:</p>
            <div style="padding:16px; border-radius:14px; background:var(--bg-subtle); border:1px solid var(--border); display:flex; flex-direction:column; gap:8px;">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                <strong style="font-size:1.02rem;">${esc(mp.name || 'Mentor')}</strong>
                <span class="pill ${isVerified ? 'pill-emerald' : 'pill-amber'}" style="font-size:0.68rem;">${isVerified ? '✓ Verified' : 'Pending'}</span>
              </div>
              <div style="font-size:0.82rem; color:var(--ink-muted);">${esc(mp.title || 'Career Mentor')}${mp.org ? ` · ${esc(mp.org)}` : ''}</div>
              <div style="display:flex; gap:6px; flex-wrap:wrap;">
                <span class="pill pill-lime" style="font-size:0.7rem;">${esc(mp.domain || 'Multi-Domain')}</span>
                ${expertiseList.slice(0, 4).map((t) => `<span class="pill" style="font-size:0.7rem;">${esc(t)}</span>`).join('')}
              </div>
              <div style="font-size:0.8rem; color:var(--ink); line-height:1.45;">${esc(mp.bio || 'Add your bio on the left to help students know what you coach best.')}</div>
              <div class="mono" style="font-size:0.74rem; color:var(--accent);">Slots: ${esc(mp.availabilitySlots || 'Not set yet')} · ${esc(mp.defaultMode || 'Video + Whiteboard')}</div>
            </div>
          </div>

          <div class="card" style="display:flex; flex-direction:column; gap:10px;">
            <h3 style="font-size:1.06rem; margin:0;">Verification &amp; Credentials</h3>
            <div style="font-size:0.82rem; color:var(--ink-muted);">
              <strong>Email:</strong> ${esc(mp.email || '—')}<br/>
              <strong>Proof URL:</strong> ${mp.proofUrl ? `<span class="mono">${esc(mp.proofUrl)}</span>` : 'Not submitted yet'}
            </div>
            <button type="button" class="btn btn-outline btn-sm" onclick="AMPRIORA_ROLES.openMentorVerificationModal()">
              ${mp.proofUrl ? 'Update Verification Proof' : 'Submit Verification Proof →'}
            </button>
          </div>
        </div>
      </div>
    `;
  }

  function renderMentorMentees() {
    const md = S.get().mentorData || D.mentorSuite;
    const allMentees = md.mentees || [];
    const q = menteeFilter.trim().toLowerCase();
    const list = allMentees.filter((m) => {
      const secOk = mentorSectorFilter === 'All' || _inferSector(m) === mentorSectorFilter;
      const qOk = !q || m.name.toLowerCase().includes(q) || m.target.toLowerCase().includes(q) || m.gap.toLowerCase().includes(q);
      return secOk && qOk;
    });

    return `
      <div class="view-header">
        <div>
          <span class="pill pill-accent">Student Roster</span>
          <h1 style="margin-top:8px;">My Students</h1>
          <p>Monitor student readiness scores, assign 48h mini projects or skill tests, and message directly.</p>
        </div>
        <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
          <input class="input" id="mentor-mentee-search" value="${esc(menteeFilter)}"
            placeholder="Search student, company, or gap..." style="max-width:260px;"
            oninput="AMPRIORA_ROLES.setMenteeFilter(this.value, this.selectionStart)" />
          <button class="btn btn-primary btn-sm" onclick="AMPRIORA_ROLES.openAddMenteeModal()">+ Add Student</button>
        </div>
      </div>

      ${_renderSectorTabs(allMentees)}

      ${
        list.length === 0
          ? `<div class="card" style="padding:28px; border:2px dashed var(--border-strong); background:var(--bg-subtle);">
              <h2 style="font-size:1.25rem; margin-bottom:6px;">No Students Added Yet</h2>
              <p style="font-size:0.88rem; color:var(--ink-muted); margin-bottom:14px;">Add your students (or pick from registered accounts) to track their readiness across Tech, Banking, Sports, and Dance &amp; Arts.</p>
              <button class="btn btn-primary btn-sm" onclick="AMPRIORA_ROLES.openAddMenteeModal()">+ Add Your First Student →</button>
            </div>`
          : `<div class="grid-2">
        ${list
          .map(
            (m) => `
          <div class="card card-interactive" style="display:flex; flex-direction:column; gap:12px;">
            <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px;">
              <div>
                <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
                  <h2 style="font-size:1.2rem; margin:0;">${esc(m.name)}</h2>
                  <span class="pill" style="font-size:0.7rem;">${esc(_inferSector(m))}</span>
                </div>
                <div style="font-size:0.83rem; color:var(--ink-muted); margin-top:4px;">${esc(m.college)} · Active ${esc(m.lastActive)}</div>
              </div>
              <div style="display:flex; gap:6px; align-items:center;">
                <span class="pill ${m.status === 'On Track' ? 'pill-emerald' : m.status === 'Needs Attention' ? 'pill-coral' : 'pill-amber'}">${esc(m.status)}</span>
                <button class="btn btn-ghost btn-sm" style="padding:2px 6px; color:var(--coral);" onclick="AMPRIORA_ROLES.deleteMentee('${esc(m.id)}')" title="Remove mentee">✕</button>
              </div>
            </div>

            <div style="padding:12px 14px; border-radius:12px; background:var(--bg-subtle); border:1px solid var(--border);">
              <div style="display:flex; justify-content:space-between; font-size:0.84rem; margin-bottom:6px;">
                <span>Target: <strong>${esc(m.target)}</strong></span>
                <span class="mono" style="font-weight:700;">${m.readiness}%</span>
              </div>
              <div class="progress-track"><div class="progress-fill" style="width:${m.readiness}%;"></div></div>
            </div>

            <div style="display:flex; justify-content:space-between; align-items:center; font-size:0.82rem; color:var(--ink-muted);">
              <span>Priority Gap: <strong>${esc(m.gap)}</strong></span>
              <span>🔥 ${m.streakDays || 1}d streak</span>
            </div>

            <div style="display:flex; gap:8px; margin-top:auto; padding-top:10px; border-top:1px solid var(--border); flex-wrap:wrap;">
              <button class="btn btn-outline btn-sm" onclick="AMPRIORA_ROLES.openStudentProgressModal('${esc(m.email || '')}', '${esc(m.name)}')">Progress</button>
              <button class="btn btn-lime btn-sm" style="flex:1;" onclick="AMPRIORA_ROLES.openAssignTaskModal('${esc(m.name)}', '${esc(_inferSector(m))}')">Assign Task</button>
              <button class="btn btn-outline btn-sm" onclick="AMPRIORA_ROLES.openNewSessionModal('${esc(m.name)}')">1-on-1</button>
              <button class="btn btn-primary btn-sm" onclick="AMPRIORA_ROLES.messageMentee('${esc(m.name)}', '${esc(m.target)}')">Message</button>
            </div>
          </div>
        `
          )
          .join('')}
      </div>`
      }
    `;
  }

  function renderMentorReviews() {
    const md = S.get().mentorData || D.mentorSuite;
    const allQueue = md.reviewQueue || [];
    const queue = mentorSectorFilter === 'All' ? allQueue : allQueue.filter((r) => _inferSector(r) === mentorSectorFilter);

    return `
      <div class="view-header">
        <div>
          <span class="pill pill-lime">Rubric &amp; AI-Assisted Feedback</span>
          <h1 style="margin-top:8px;">Submissions to Review</h1>
          <p>Review 48-Hour Mini Projects, resumes, and interview drafts with AMPRIORA AI assistance.</p>
        </div>
      </div>

      ${_renderSectorTabs(allQueue)}

      ${
        queue.length === 0
          ? `<div class="card" style="padding:28px; border:2px dashed var(--border-strong); background:var(--bg-subtle);">
              <h2 style="font-size:1.25rem; margin-bottom:6px;">No Submissions to Review Yet</h2>
              <p style="font-size:0.88rem; color:var(--ink-muted);">When students submit a 48-Hour Mini Project, it appears here automatically for your score, verification badge, and feedback.</p>
            </div>`
          : `<div style="display:flex; flex-direction:column; gap:18px;">
        ${queue
          .map((r) => {
            const safeProof = /^https?:\/\//i.test(r.proofLink || '') ? r.proofLink : '';
            const statusPill = r.status === 'Reviewed' ? 'pill-emerald' : r.status === 'Needs Revision' ? 'pill-coral' : 'pill-amber';
            const statusText = r.status === 'Reviewed' ? `Verified · ${r.score}/100` : r.status === 'Needs Revision' ? `Changes Requested (${r.score || '—'}/100)` : 'Pending Review';
            return `
          <div class="card" style="display:flex; flex-direction:column; gap:14px;">
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
              <div>
                <span class="pill pill-accent">${esc(r.type)}</span>
                <span class="pill" style="font-size:0.7rem; margin-left:4px;">${esc(_inferSector(r))}</span>
                <span class="mono" style="font-size:0.78rem; color:var(--ink-faint); margin-left:8px;">${esc(r.student)} · ${esc(r.submittedAt)}</span>
                <h2 style="font-size:1.2rem; margin-top:8px;">${esc(r.title)}</h2>
              </div>
              <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
                ${safeProof ? `<a class="btn btn-outline btn-sm" href="${esc(safeProof)}" target="_blank" rel="noopener">Open Proof Link ↗</a>` : ''}
                <span class="pill ${statusPill}">${statusText}</span>
              </div>
            </div>

            <div style="padding:14px; border-radius:12px; background:var(--bg-subtle); border:1px solid var(--border); font-size:0.89rem; color:var(--ink-muted);">
              “${esc(r.snippet)}”
            </div>

            ${
              r.status === 'Reviewed'
                ? `<div style="padding:12px 14px; border-radius:12px; background:var(--emerald-soft); border:1px solid rgba(5,150,105,0.22); font-size:0.88rem;">
                    <strong style="color:var(--emerald);">Your Feedback (${r.score}/100):</strong> ${esc(r.feedback)}
                  </div>`
                : `${r.status === 'Needs Revision' && r.feedback ? `<div style="padding:10px 14px; border-radius:10px; background:rgba(244,63,94,0.08); font-size:0.84rem; color:var(--coral);"><strong>Previous Revision Note:</strong> ${esc(r.feedback)}</div>` : ''}
                   <div style="display:flex; flex-direction:column; gap:10px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                      <label class="field-label" style="margin-bottom:0;">Mentor Feedback</label>
                      <button type="button" class="btn btn-outline btn-sm" id="ai-draft-btn-${esc(r.id)}" onclick="AMPRIORA_ROLES.aiDraftReview('${esc(r.id)}')">
                        ✨ Draft AI Feedback
                      </button>
                    </div>
                    <div style="display:flex; gap:6px; flex-wrap:wrap;">
                      ${REVIEW_PRESET_CHIPS.map(
                        (chip, ci) => `<button type="button" class="sim-toggle-pill" onclick="AMPRIORA_ROLES.applyReviewChip('${esc(r.id)}', ${ci})">${esc(chip.label)}</button>`
                      ).join('')}
                    </div>
                    <div class="grid-2" style="gap:12px; align-items:end;">
                      <div>
                        <input class="input" id="rev-note-${esc(r.id)}" placeholder="Write specific praise &amp; one concrete improvement..." />
                      </div>
                      <div style="display:flex; gap:8px; align-items:end; flex-wrap:wrap;">
                        <div style="width:96px;">
                          <label class="field-label">Score / 100</label>
                          <input class="input" id="rev-score-${esc(r.id)}" type="number" min="40" max="100" value="88" />
                        </div>
                        <button type="button" class="btn btn-outline btn-sm" style="color:var(--coral); border-color:var(--coral);" onclick="AMPRIORA_ROLES.submitReview('${esc(r.id)}', 'changes_requested')">Request Changes</button>
                        <button type="button" class="btn btn-primary btn-sm" style="flex:1;" onclick="AMPRIORA_ROLES.submitReview('${esc(r.id)}', 'verified')">Approve &amp; Verify ✓</button>
                      </div>
                    </div>
                  </div>`
            }
          </div>
        `;
          })
          .join('')}
      </div>`
      }
    `;
  }

  function renderMentorSessions() {
    const md = S.get().mentorData || D.mentorSuite;
    const allSessions = md.sessions || [];
    const sessions = mentorSectorFilter === 'All' ? allSessions : allSessions.filter((s) => _inferSector(s) === mentorSectorFilter);

    return `
      <div class="view-header">
        <div>
          <span class="pill pill-accent">1-on-1 Calendar</span>
          <h1 style="margin-top:8px;">Mentorship Sessions</h1>
          <p>Confirm student bookings, run live mock interviews, and track your weekly availability slots.</p>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <button class="btn btn-outline btn-sm" onclick="AMPRIORA_ROLES.openEditMentorProfileModal()">✎ Edit Office Hours</button>
          <button class="btn btn-primary btn-sm" onclick="AMPRIORA_ROLES.openNewSessionModal()">+ Schedule New Session</button>
        </div>
      </div>

      ${_renderSectorTabs(allSessions)}

      ${
        sessions.length === 0
          ? `<div class="card" style="padding:28px; border:2px dashed var(--border-strong); background:var(--bg-subtle);">
              <h2 style="font-size:1.25rem; margin-bottom:6px;">No Sessions Scheduled Yet</h2>
              <p style="font-size:0.88rem; color:var(--ink-muted); margin-bottom:14px;">Schedule a 1-on-1 mock interview, architecture review, or portfolio check with a student.</p>
              <button class="btn btn-primary btn-sm" onclick="AMPRIORA_ROLES.openNewSessionModal()">+ Schedule 1-on-1 Session →</button>
            </div>`
          : `<div style="display:flex; flex-direction:column; gap:14px;">
        ${sessions
          .map((s) => {
            const mp = S.get().mentorProfile || {};
            const safeMeet = /^https?:\/\//i.test(mp.meetingUrl || '') ? mp.meetingUrl : '';
            return `
          <div class="card" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:14px;">
            <div>
              <div style="display:flex; align-items:center; gap:8px; margin-bottom:6px;">
                <span class="pill ${s.status === 'Completed' ? 'pill-emerald' : s.status === 'Confirmed' ? 'pill-accent' : 'pill-amber'}">${esc(s.status)}</span>
                <span class="pill" style="font-size:0.68rem;">${esc(_inferSector(s))}</span>
                <span class="mono" style="font-size:0.8rem; color:var(--ink-muted);">${esc(s.time)} · ${esc(s.duration || '45 min')}</span>
              </div>
              <h3 style="font-size:1.12rem;">${esc(s.student)} — ${esc(s.topic)}</h3>
              <div style="font-size:0.84rem; color:var(--ink-muted); margin-top:2px;">Format: ${esc(s.mode || 'Video + Coaching')}</div>
              ${s.notes ? `<div style="font-size:0.82rem; color:var(--emerald); margin-top:4px;"><strong>Session Summary:</strong> ${esc(s.notes)}</div>` : ''}
              ${
                s.status !== 'Completed'
                  ? `<div style="margin-top:8px; padding:7px 10px; border-radius:10px; background:var(--bg-subtle); border:1px solid var(--border); font-size:0.76rem; display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                      <strong style="color:var(--accent-2);">Bridge Link:</strong>
                      <span class="mono" style="color:var(--ink-muted); word-break:break-all;">${esc(window.AMPRIORA_BRIDGE ? window.AMPRIORA_BRIDGE.buildMeetingLink(s.id) : `?bridge=${s.id}`)}</span>
                    </div>`
                  : ''
              }
            </div>
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              ${s.status !== 'Completed' ? `<button type="button" class="btn btn-primary btn-sm" onclick="AMPRIORA_BRIDGE.openBridgeLobbyWithRoom('${esc(s.id)}')">🎥 Join AMPRIORA Bridge</button>` : ''}
              ${s.status !== 'Completed' ? `<button type="button" class="btn btn-outline btn-sm" onclick="AMPRIORA_BRIDGE.copyMeetingLink('${esc(s.id)}')">📋 Copy Link</button>` : ''}
              ${s.status !== 'Completed' ? `<button type="button" class="btn btn-outline btn-sm" onclick="AMPRIORA_BRIDGE.sendMeetingLinkToStudent('${esc(s.id)}', '${esc(s.student)}', '${esc(s.topic)}')">💬 Send to Student</button>` : ''}
              ${safeMeet && s.status !== 'Completed' ? `<a class="btn btn-outline btn-sm" href="${esc(safeMeet)}" target="_blank" rel="noopener">External Link ↗</a>` : ''}
              ${
                s.status === 'Completed'
                  ? `<button class="btn btn-outline btn-sm" onclick="AMPRIORA_ROLES.toggleSession('${esc(s.id)}', 'reopen')">Reopen Session</button>`
                  : s.status === 'Pending'
                    ? `<button class="btn btn-outline btn-sm" onclick="AMPRIORA_ROLES.openArrangeSessionModal('${esc(s.id)}')">Arrange &amp; Confirm Slot ✓</button>`
                    : `<button class="btn btn-lime btn-sm" onclick="AMPRIORA_ROLES.openCompleteSessionModal('${esc(s.id)}')">Mark Completed ✓</button>`
              }
            </div>
          </div>
        `;
          })
          .join('')}
      </div>`
      }
    `;
  }

  function openNewSessionModal(defaultStudent = '') {
    const mentees = (S.get().mentorData?.mentees || []).map((m) => m.name);
    window.AMPRIORA_UI.openModal(`
      <div class="modal-card">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:16px;">
          <h2 style="font-size:1.35rem;">Schedule 1-on-1 Session</h2>
          <button class="btn btn-ghost btn-sm" onclick="AMPRIORA_UI.closeModal()">✕</button>
        </div>
        <form id="mentor-new-session-form" style="display:flex; flex-direction:column; gap:14px;">
          <div>
            <label class="field-label">Student / Mentee Name</label>
            ${
              mentees.length
                ? `<input class="input" id="ms-student" list="ms-student-list" value="${esc(defaultStudent || mentees[0])}" placeholder="Select or type student name" required />
                   <datalist id="ms-student-list">${mentees.map((n) => `<option value="${esc(n)}"></option>`).join('')}</datalist>`
                : `<input class="input" id="ms-student" value="${esc(defaultStudent)}" placeholder="e.g. Aarav Mehta" required />`
            }
          </div>
          <div class="grid-2" style="gap:12px;">
            <div>
              <label class="field-label">Session Topic</label>
              <input class="input" id="ms-topic" placeholder="e.g. Banking KYC Mock / System Design" required />
            </div>
            <div>
              <label class="field-label">Sector / Domain</label>
              <select class="select" id="ms-sector">
                <option>Tech</option>
                <option>Banking</option>
                <option>Sports</option>
                <option>Dance &amp; Arts</option>
              </select>
            </div>
          </div>
          <div class="grid-2" style="gap:12px;">
            <div>
              <label class="field-label">Date &amp; Time</label>
              <input class="input" id="ms-time" placeholder="e.g. Tomorrow · 19:00 IST" required />
            </div>
            <div>
              <label class="field-label">Format</label>
              <select class="select" id="ms-mode">
                <option>AMPRIORA Bridge Video Call</option>
                <option>Video + Whiteboard</option>
                <option>Live Coding</option>
                <option>HR &amp; Resume Audit</option>
                <option>Technical &amp; Role Q&amp;A &amp; Portfolio Review</option>
              </select>
            </div>
          </div>
          <button type="submit" class="btn btn-primary">Confirm Session Slot →</button>
        </form>
      </div>
    `);

    const form = document.getElementById('mentor-new-session-form');
    if (form) {
      form.onsubmit = (e) => {
        e.preventDefault();
        S.addMentorSession({
          student: document.getElementById('ms-student').value.trim(),
          topic: document.getElementById('ms-topic').value.trim(),
          sector: document.getElementById('ms-sector').value,
          time: document.getElementById('ms-time').value.trim(),
          duration: '45 min',
          mode: document.getElementById('ms-mode').value
        });
        window.AMPRIORA_UI.closeModal();
        window.AMPRIORA_UI.toast('1-on-1 mentorship session scheduled!');
      };
    }
  }

  function openEditMentorProfileModal() {
    const mp = S.get().mentorProfile || D.mentorProfile;
    window.AMPRIORA_UI.openModal(`
      <div class="modal-card" style="max-width:600px;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
          <h2 style="font-size:1.35rem;">Edit Mentor Profile &amp; Account</h2>
          <button class="btn btn-ghost btn-sm" onclick="AMPRIORA_UI.closeModal()">✕</button>
        </div>
        <form id="edit-mentor-profile-form" style="display:flex; flex-direction:column; gap:12px;">
          <div class="grid-2" style="gap:10px;">
            <div>
              <label class="field-label">Full Name</label>
              <input class="input" id="emp-name" value="${esc(mp.name || '')}" required />
            </div>
            <div>
              <label class="field-label">Primary Domain</label>
              <select class="select" id="emp-domain">
                ${['Tech', 'Banking', 'Sports', 'Dance & Arts', 'Multi-Domain']
                  .map((d) => `<option value="${d}" ${(mp.domain || 'Multi-Domain') === d ? 'selected' : ''}>${d}</option>`)
                  .join('')}
              </select>
            </div>
          </div>
          <div class="grid-2" style="gap:10px;">
            <div>
              <label class="field-label">Title / Role</label>
              <input class="input" id="emp-title" value="${esc(mp.title || '')}" required />
            </div>
            <div>
              <label class="field-label">Organization</label>
              <input class="input" id="emp-org" value="${esc(mp.org || '')}" />
            </div>
          </div>
          <div>
            <label class="field-label">Expertise Tags (comma-separated)</label>
            <input class="input" id="emp-expertise" value="${esc(Array.isArray(mp.expertise) ? mp.expertise.join(', ') : '')}" placeholder="e.g. System Design, Credit Risk, Stage Choreography" />
          </div>
          <div class="grid-2" style="gap:10px;">
            <div>
              <label class="field-label">Weekly Office Hours</label>
              <input class="input" id="emp-slots" value="${esc(mp.availabilitySlots || '')}" placeholder="e.g. Tue & Thu · 18:00–20:00 IST" />
            </div>
            <div>
              <label class="field-label">Meeting Room Link</label>
              <input class="input" id="emp-meet" value="${esc(mp.meetingUrl || '')}" placeholder="https://meet.google.com/..." />
            </div>
          </div>
          <div>
            <label class="field-label">Mentoring Bio</label>
            <textarea class="textarea" rows="3" id="emp-bio">${esc(mp.bio || '')}</textarea>
          </div>
          <button type="submit" class="btn btn-primary">Save Mentor Profile →</button>
        </form>
        <div style="margin-top:16px; padding-top:12px; border-top:1px solid var(--border); display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
          <span style="font-size:0.78rem; color:var(--ink-muted);">Account &amp; Security</span>
          <div style="display:flex; gap:8px;">
            <button type="button" class="btn btn-outline btn-sm" onclick="AMPRIORA_UI.closeModal(); AMPRIORA_UI.openChangePasswordModal()">🔒 Change Password</button>
            <button type="button" class="btn btn-ghost btn-sm" style="color:var(--coral);" onclick="AMPRIORA_UI.closeModal(); AMPRIORA_UI.openDeleteAccountModal()">🗑 Delete Account</button>
          </div>
        </div>
      </div>
    `);
    const form = document.getElementById('edit-mentor-profile-form');
    if (form) {
      form.onsubmit = (e) => {
        e.preventDefault();
        S.updateMentorProfile({
          name: document.getElementById('emp-name').value,
          domain: document.getElementById('emp-domain').value,
          title: document.getElementById('emp-title').value,
          org: document.getElementById('emp-org').value,
          expertiseCsv: document.getElementById('emp-expertise').value,
          availabilitySlots: document.getElementById('emp-slots').value,
          meetingUrl: document.getElementById('emp-meet').value,
          bio: document.getElementById('emp-bio').value
        });
        window.AMPRIORA_UI.closeModal();
        window.AMPRIORA_UI.toast('Mentor profile & availability saved!');
      };
    }
  }

  function openAddMenteeModal() {
    const regStudents = S.get().mentorData?.registeredStudents || [];
    window.AMPRIORA_UI.openModal(`
      <div class="modal-card">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
          <h2 style="font-size:1.35rem;">Add Student to Roster</h2>
          <button class="btn btn-ghost btn-sm" onclick="AMPRIORA_UI.closeModal()">✕</button>
        </div>
        <form id="add-mentee-form" style="display:flex; flex-direction:column; gap:12px;">
          ${
            regStudents.length
              ? `<div style="padding:10px 12px; border-radius:12px; background:var(--bg-subtle); border:1px solid var(--border);">
                  <label class="field-label" style="margin-bottom:6px;">Pick a Registered Student (Auto-Fills Below)</label>
                  <select class="select" id="am-dir-select" onchange="AMPRIORA_ROLES.prefillMenteeFromDirectory(this.value)">
                    <option value="">— Select registered student or type manually below —</option>
                    ${regStudents.map((rs, idx) => `<option value="${idx}">${esc(rs.name)} (${esc(rs.email)}) · ${rs.xp} XP</option>`).join('')}
                  </select>
                </div>`
              : ''
          }
          <div class="grid-2" style="gap:10px;">
            <div>
              <label class="field-label">Student Name</label>
              <input class="input" id="am-name" placeholder="e.g. Riya Nair" required />
            </div>
            <div>
              <label class="field-label">Student Email</label>
              <input class="input" id="am-email" type="email" placeholder="riya@college.edu" />
            </div>
          </div>
          <div class="grid-2" style="gap:10px;">
            <div>
              <label class="field-label">College / Org</label>
              <input class="input" id="am-college" placeholder="e.g. Narsee Monjee '27" />
            </div>
            <div>
              <label class="field-label">Sector / Domain</label>
              <select class="select" id="am-sector">
                <option>Tech</option>
                <option>Banking</option>
                <option>Sports</option>
                <option>Dance &amp; Arts</option>
              </select>
            </div>
          </div>
          <div class="grid-2" style="gap:10px;">
            <div>
              <label class="field-label">Target Role</label>
              <input class="input" id="am-target" placeholder="e.g. HDFC Bank Credit Risk Analyst" required />
            </div>
            <div>
              <label class="field-label">Baseline Readiness %</label>
              <input class="input" id="am-ready" type="number" min="0" max="100" value="65" />
            </div>
          </div>
          <div>
            <label class="field-label">Priority Gap to Focus</label>
            <input class="input" id="am-gap" placeholder="e.g. KYC Compliance &amp; Credit Modeling" />
          </div>
          <button type="submit" class="btn btn-primary">Add Student to Roster →</button>
        </form>
      </div>
    `);
    const form = document.getElementById('add-mentee-form');
    if (form) {
      form.onsubmit = (e) => {
        e.preventDefault();
        S.addMentee({
          name: document.getElementById('am-name').value,
          email: document.getElementById('am-email').value,
          college: document.getElementById('am-college').value,
          sector: document.getElementById('am-sector').value,
          targetRole: document.getElementById('am-target').value,
          readiness: document.getElementById('am-ready').value,
          gap: document.getElementById('am-gap').value
        });
        window.AMPRIORA_UI.closeModal();
        window.AMPRIORA_UI.toast('Student added to your roster!');
      };
    }
  }

  function openAssignTaskModal(defaultStudent = '', defaultSector = 'Tech') {
    const mentees = (S.get().mentorData?.mentees || []).map((m) => m.name);
    const sprints = (S.getAllProofSprints ? S.getAllProofSprints() : D.proofSprints || []).slice(0, 10);
    window.AMPRIORA_UI.openModal(`
      <div class="modal-card" style="max-width:580px;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
          <h2 style="font-size:1.35rem;">Assign Sprint, Assessment, or Milestone</h2>
          <button class="btn btn-ghost btn-sm" onclick="AMPRIORA_UI.closeModal()">✕</button>
        </div>
        <form id="assign-task-form" style="display:flex; flex-direction:column; gap:12px;">
          <div class="grid-2" style="gap:10px;">
            <div>
              <label class="field-label">Student Name</label>
              ${
                mentees.length
                  ? `<input class="input" id="at-student" list="at-student-list" value="${esc(defaultStudent || mentees[0])}" placeholder="Student name" required />
                     <datalist id="at-student-list">${mentees.map((n) => `<option value="${esc(n)}"></option>`).join('')}</datalist>`
                  : `<input class="input" id="at-student" value="${esc(defaultStudent)}" placeholder="e.g. Aarav Mehta" required />`
              }
            </div>
            <div>
              <label class="field-label">Task Type</label>
              <select class="select" id="at-type">
                <option value="sprint">48h Mini Project</option>
                <option value="assessment">Verified Skill Test</option>
                <option value="milestone">Custom Roadmap Milestone</option>
              </select>
            </div>
          </div>
          <div class="grid-2" style="gap:10px;">
            <div>
              <label class="field-label">Sector</label>
              <select class="select" id="at-sector">
                ${['Tech', 'Banking', 'Sports', 'Dance & Arts']
                  .map((s) => `<option value="${s}" ${defaultSector === s ? 'selected' : ''}>${s}</option>`)
                  .join('')}
              </select>
            </div>
            <div>
              <label class="field-label">Target Due</label>
              <input class="input" id="at-due" value="48 hours" required />
            </div>
          </div>
          <div>
            <label class="field-label">Task / Sprint Title</label>
            <input class="input" id="at-title" list="at-sprint-list" placeholder="Pick a sprint or write custom task..." required />
            <datalist id="at-sprint-list">${sprints.map((sp) => `<option value="${esc(sp.title)}"></option>`).join('')}</datalist>
          </div>
          <div>
            <label class="field-label">Mentor Instructions / Rubric Note</label>
            <textarea class="textarea" rows="2" id="at-notes" placeholder="e.g. Focus on clean error handling and measurable latency benchmark."></textarea>
          </div>
          <button type="submit" class="btn btn-primary">Assign to Student →</button>
        </form>
      </div>
    `);
    const form = document.getElementById('assign-task-form');
    if (form) {
      form.onsubmit = (e) => {
        e.preventDefault();
        S.assignTaskToMentee({
          studentName: document.getElementById('at-student').value,
          type: document.getElementById('at-type').value,
          sector: document.getElementById('at-sector').value,
          title: document.getElementById('at-title').value,
          dueDate: document.getElementById('at-due').value,
          notes: document.getElementById('at-notes').value
        });
        window.AMPRIORA_UI.closeModal();
        window.AMPRIORA_UI.toast('Task assigned and synced to MySQL!');
      };
    }
  }

  /* ==========================================================================
     RECRUITER WORKSPACE (Job Postings, Applicant Pipeline, Talent Discovery)
     ========================================================================== */
  function _isMyRecruiterJob(opp, rp) {
    if (!opp || !rp) return false;
    const uid = Number(rp.userId || 0);
    if (uid && Number(opp.postedByUserId) === uid) return true;
    const myName = String(rp.name || '').trim().toLowerCase();
    const myOrg = String(rp.org || '').trim().toLowerCase();
    return Boolean(
      (myName && String(opp.postedBy || '').toLowerCase().includes(myName)) ||
      (myOrg && String(opp.org || '').toLowerCase() === myOrg)
    );
  }

  function _portfolioHref(slug) {
    const clean = encodeURIComponent(String(slug || '').trim());
    return clean ? `/u/${clean}` : '#';
  }

  function renderRecruiterDashboard() {
    const st = S.get();
    const rp = st.recruiterProfile || D.recruiterProfile;
    const rd = st.recruiterData || { applicants: [], talentDirectory: [] };
    const allOpps = st.postedOpportunities || [];
    const myOpps = allOpps.filter((o) => _isMyRecruiterJob(o, rp));
    const applicants = rd.applicants || [];
    const talent = rd.talentDirectory || [];
    const verStatus = String(rp.verificationStatus || 'pending').toLowerCase();
    const isVerified = verStatus === 'verified';
    const verifiedTalentCount = talent.filter((t) => Number(t.verifiedCount || 0) > 0).length;
    const greeting = window.AMPRIORA_UI?.getTimeGreeting ? window.AMPRIORA_UI.getTimeGreeting() : 'Welcome back';

    return `
      <div class="view-header">
        <div>
          <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
            <span class="pill pill-accent">Recruiter Hiring Hub · ${esc(rp.org || 'Partner Organization')}</span>
            <span class="pill ${isVerified ? 'pill-emerald' : verStatus === 'rejected' ? 'pill-coral' : 'pill-amber'}">
              ${isVerified ? '✓ Verified Hiring Partner' : verStatus === 'rejected' ? '✕ Verification Declined' : '⏳ Pending Admin Approval'}
            </span>
          </div>
          <h1 style="margin-top:8px;">${esc(greeting)}, ${esc((rp.name || 'Recruiter').split(' ')[0])}!</h1>
          <p>${esc(rp.title || 'Talent Acquisition Lead')} · ${esc(rp.domain || 'Tech')} · ${esc(rp.location || 'India / Remote')}</p>
        </div>
        <div style="display:flex; gap:10px; flex-wrap:wrap;">
          <button class="btn btn-outline btn-sm" onclick="AMPRIORA_STATE.setView('recruiter-profile')">Company Profile</button>
          <button class="btn btn-outline btn-sm" onclick="AMPRIORA_STATE.setView('recruiter-talent')">Scout Talent (${talent.length})</button>
          <button class="btn btn-primary btn-sm" onclick="${isVerified ? 'AMPRIORA_CAREER.openPostJobModal()' : 'AMPRIORA_ROLES.openRecruiterVerificationModal()'}">
            ${isVerified ? '+ Post Job / Internship' : '🔒 Verify to Post Jobs'}
          </button>
        </div>
      </div>

      ${
        !isVerified
          ? `<div class="card" style="margin-bottom:20px; border-color:${verStatus === 'rejected' ? 'var(--coral)' : 'var(--amber)'}; background:var(--bg-subtle); display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
              <div>
                <strong style="color:${verStatus === 'rejected' ? 'var(--coral)' : 'var(--amber)'};">
                  ${verStatus === 'rejected' ? 'Company Verification Declined' : 'Recruiter Verification Pending Admin Approval'}
                </strong>
                <div style="font-size:0.84rem; color:var(--ink-muted); margin-top:4px;">
                  Once an Admin approves your company profile, every job you publish goes live across Student Opportunities as <strong>Posted by ${esc(rp.name || 'Recruiter')} (Recruiter)</strong>.
                </div>
              </div>
              <button class="btn btn-primary btn-sm" onclick="AMPRIORA_ROLES.openRecruiterVerificationModal()">
                ${rp.proofUrl ? 'Update Verification Proof' : 'Submit Company Proof →'}
              </button>
            </div>`
          : ''
      }

      <div class="grid-4" style="margin-bottom:22px;">
        <div class="card card-interactive" style="cursor:pointer;" onclick="AMPRIORA_STATE.setView('recruiter-postings')">
          <div style="font-size:0.74rem; color:var(--ink-muted); font-weight:700;">MY LIVE POSTINGS</div>
          <div class="stat-value gradient-text" style="margin:8px 0 4px;">${myOpps.length}</div>
          <div style="font-size:0.8rem; color:var(--ink-muted);">${allOpps.length} total jobs on portal</div>
        </div>
        <div class="card card-interactive" style="cursor:pointer;" onclick="AMPRIORA_STATE.setView('recruiter-applicants')">
          <div style="font-size:0.74rem; color:var(--ink-muted); font-weight:700;">APPLICANT PIPELINE</div>
          <div class="stat-value" style="margin:8px 0 4px; color:var(--emerald);">${applicants.length}</div>
          <div style="font-size:0.8rem; color:var(--ink-muted);">Candidates applied</div>
        </div>
        <div class="card card-interactive" style="cursor:pointer;" onclick="AMPRIORA_STATE.setView('recruiter-talent')">
          <div style="font-size:0.74rem; color:var(--ink-muted); font-weight:700;">TALENT POOL</div>
          <div class="stat-value" style="margin:8px 0 4px; color:var(--accent);">${talent.length}</div>
          <div style="font-size:0.8rem; color:var(--ink-muted);">${verifiedTalentCount} with verified badges</div>
        </div>
        <div class="card">
          <div style="font-size:0.74rem; color:var(--ink-muted); font-weight:700;">HIRING LABEL</div>
          <div style="font-weight:800; font-size:1.05rem; margin:10px 0 4px;">${esc(rp.name || 'Recruiter')} (Recruiter)</div>
          <div style="font-size:0.8rem; color:var(--ink-muted);">Shown on all your postings</div>
        </div>
      </div>

      <div class="bento-asymmetric">
        <div class="card" style="display:flex; flex-direction:column; gap:14px;">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <h2 style="font-size:1.25rem;">Recent Applicants (${applicants.length})</h2>
            <button class="btn btn-ghost btn-sm" onclick="AMPRIORA_STATE.setView('recruiter-applicants')">Open Pipeline →</button>
          </div>
          ${
            applicants.length === 0
              ? `<div style="padding:20px; border-radius:12px; background:var(--bg-subtle); border:1px dashed var(--border-strong); font-size:0.86rem; color:var(--ink-muted);">
                  No applicants yet. Publish a job or internship and students who mark Applied appear here with their verified skill badges &amp; QR portfolio.
                </div>`
              : applicants.slice(0, 4).map((ap) => `
                <div style="padding:13px 15px; border-radius:12px; background:var(--bg-subtle); border:1px solid var(--border); display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
                  <div>
                    <strong>${esc(ap.studentName)}</strong> · <span class="pill pill-accent" style="font-size:0.7rem;">${esc(ap.oppTitle)}</span>
                    <div style="font-size:0.8rem; color:var(--ink-muted); margin-top:4px;">${esc(ap.university)} · ${ap.verifiedCount} verified skills · ${ap.xp} XP</div>
                  </div>
                  <div style="display:flex; gap:6px; flex-wrap:wrap;">
                    <a class="btn btn-outline btn-sm" href="${_portfolioHref(ap.portfolioSlug)}" target="_blank" rel="noopener">Portfolio ↗</a>
                    <button class="btn btn-primary btn-sm" onclick="AMPRIORA_ROLES.messageCandidate('${esc(ap.studentName)}', ${ap.studentId}, '${esc(ap.oppTitle)}')">Message</button>
                  </div>
                </div>
              `).join('')
          }
        </div>

        <div class="card" style="display:flex; flex-direction:column; gap:14px;">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <h2 style="font-size:1.25rem;">My Active Postings (${myOpps.length})</h2>
            <button class="btn btn-ghost btn-sm" onclick="AMPRIORA_STATE.setView('recruiter-postings')">Manage All →</button>
          </div>
          ${
            myOpps.length === 0
              ? `<div style="padding:20px; border-radius:12px; background:var(--bg-subtle); border:1px dashed var(--border-strong); font-size:0.86rem; color:var(--ink-muted);">
                  You haven't published an opening yet. Click <strong>+ Post Job / Internship</strong> above to launch your first listing.
                </div>`
              : myOpps.slice(0, 4).map((job) => `
                <div style="padding:13px 15px; border-radius:12px; background:var(--bg-subtle); border:1px solid var(--border); display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
                  <div>
                    <strong>${esc(job.title)}</strong>
                    <div style="font-size:0.8rem; color:var(--ink-muted);">${esc(job.org)} · ${esc(job.type)} (${esc(job.sector || 'Tech')}) · ${esc(job.stipend)}</div>
                    <div style="font-size:0.74rem; color:var(--emerald);">Posted by ${esc(job.postedBy || `${rp.name} (Recruiter)`)}</div>
                  </div>
                  <span class="pill pill-emerald">${applicants.filter((a) => a.opportunityId === job.id).length} applied</span>
                </div>
              `).join('')
          }
        </div>
      </div>
    `;
  }

  function renderRecruiterPostings() {
    const st = S.get();
    const rp = st.recruiterProfile || D.recruiterProfile;
    const isVerified = String(rp.verificationStatus || 'pending').toLowerCase() === 'verified';
    const allOpps = st.postedOpportunities || [];
    const myOpps = allOpps.filter((o) => _isMyRecruiterJob(o, rp));
    const applicants = st.recruiterData?.applicants || [];

    return `
      <div class="view-header">
        <div>
          <span class="pill pill-accent">Recruiter Job Manager</span>
          <h1 style="margin-top:8px;">My Job Postings (${myOpps.length})</h1>
          <p>Every opening you publish goes live across Students’ Opportunities &amp; Career Goal labeled <strong>Posted by ${esc(rp.name || 'Recruiter')} (Recruiter)</strong>.</p>
        </div>
        <div style="display:flex; gap:10px; flex-wrap:wrap;">
          <button class="btn btn-outline btn-sm" onclick="AMPRIORA_STATE.setView('recruiter-applicants')">Applicant Pipeline (${applicants.length})</button>
          <button class="btn btn-primary btn-sm" onclick="${isVerified ? 'AMPRIORA_CAREER.openPostJobModal()' : 'AMPRIORA_ROLES.openRecruiterVerificationModal()'}">
            ${isVerified ? '+ Post New Job / Internship' : '🔒 Verify to Post Jobs'}
          </button>
        </div>
      </div>

      ${
        myOpps.length === 0
          ? `<div class="card" style="text-align:center; padding:44px 24px;">
              <h2 style="font-size:1.4rem; margin-bottom:8px;">No job postings from your account yet</h2>
              <p style="color:var(--ink-muted); max-width:50ch; margin:0 auto 20px;">Publish a full-time role, internship, or hiring competition to start receiving applications from skill-verified students.</p>
              <button class="btn btn-primary" onclick="${isVerified ? 'AMPRIORA_CAREER.openPostJobModal()' : 'AMPRIORA_ROLES.openRecruiterVerificationModal()'}">
                ${isVerified ? '+ Post Your First Job →' : 'Submit Verification Proof →'}
              </button>
            </div>`
          : `<div class="grid-2">
              ${myOpps.map((o) => {
                const count = applicants.filter((a) => a.opportunityId === o.id).length;
                return `
                  <div class="card card-interactive" style="display:flex; flex-direction:column; gap:12px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                      <div style="display:flex; gap:6px; flex-wrap:wrap;">
                        <span class="pill pill-lime">${esc(o.sector || 'Tech')}</span>
                        <span class="pill pill-accent">${esc(o.type)}</span>
                      </div>
                      <span class="mono" style="font-size:0.78rem; color:var(--ink-faint);">${esc(o.deadline)}</span>
                    </div>
                    <div>
                      <h3 style="font-size:1.15rem;">${esc(o.title)}</h3>
                      <div style="font-size:0.86rem; color:var(--ink-muted); margin-top:4px;"><strong>${esc(o.org)}</strong> · ${esc(o.location)} · <span class="mono">${esc(o.stipend)}</span></div>
                      <div style="font-size:0.76rem; color:var(--emerald); margin-top:3px;">Posted by ${esc(o.postedBy || `${rp.name} (Recruiter)`)}</div>
                    </div>
                    <div style="font-size:0.82rem; color:var(--ink-muted);">${esc(o.eligibility)}</div>
                    <div style="display:flex; gap:6px; flex-wrap:wrap;">${(o.reqSkills || []).map((sk) => `<span class="pill">${esc(sk)}</span>`).join('')}</div>
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-top:auto; padding-top:10px; border-top:1px solid var(--border);">
                      <button class="btn btn-outline btn-sm" onclick="AMPRIORA_ROLES.viewJobApplicants('${esc(o.id)}')">Applicants (${count}) →</button>
                      <button class="btn btn-outline btn-sm" style="color:var(--coral); border-color:var(--coral);" onclick="AMPRIORA_STATE.removePostedJob('${esc(o.id)}'); AMPRIORA_UI.toast('Job posting removed.');">Remove</button>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>`
      }
    `;
  }

  function renderRecruiterApplicants() {
    const st = S.get();
    const rp = st.recruiterProfile || D.recruiterProfile;
    const allOpps = (st.postedOpportunities || []).filter((o) => _isMyRecruiterJob(o, rp));
    const applicants = st.recruiterData?.applicants || [];
    const filtered = recruiterOppFilter === 'All' ? applicants : applicants.filter((a) => a.opportunityId === recruiterOppFilter);

    return `
      <div class="view-header">
        <div>
          <span class="pill pill-emerald">Applicant Pipeline</span>
          <h1 style="margin-top:8px;">Candidate Applications (${filtered.length})</h1>
          <p>Review applicants with their verified AMPRIORA skill badges, XP, and live Digital QR Portfolios.</p>
        </div>
        <select class="select" style="max-width:280px;" onchange="AMPRIORA_ROLES.setRecruiterOppFilter(this.value)">
          <option value="All" ${recruiterOppFilter === 'All' ? 'selected' : ''}>All My Postings (${applicants.length})</option>
          ${allOpps.map((o) => `<option value="${esc(o.id)}" ${recruiterOppFilter === o.id ? 'selected' : ''}>${esc(o.title)} (${applicants.filter((a) => a.opportunityId === o.id).length})</option>`).join('')}
        </select>
      </div>

      ${
        filtered.length === 0
          ? `<div class="card" style="padding:36px; text-align:center;">
              <h2 style="font-size:1.3rem; margin-bottom:6px;">No applicants in this filter yet</h2>
              <p style="font-size:0.88rem; color:var(--ink-muted); max-width:50ch; margin:0 auto 16px;">Students who mark Applied on your job listings appear here automatically. You can also proactively invite candidates from Talent Discovery.</p>
              <button class="btn btn-primary btn-sm" onclick="AMPRIORA_STATE.setView('recruiter-talent')">Browse Talent Discovery →</button>
            </div>`
          : `<div class="grid-2">
              ${filtered.map((ap) => `
                <div class="card card-interactive" style="display:flex; flex-direction:column; gap:12px;">
                  <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
                    <div>
                      <h2 style="font-size:1.15rem; margin:0;">${esc(ap.studentName)}</h2>
                      <div style="font-size:0.82rem; color:var(--ink-muted); margin-top:3px;">${esc(ap.university)} · ${esc(ap.headline || 'AMPRIORA Candidate')}</div>
                    </div>
                    <span class="pill pill-emerald">${ap.verifiedCount} Verified</span>
                  </div>
                  <div style="padding:10px 12px; border-radius:10px; background:var(--bg-subtle); border:1px solid var(--border); font-size:0.82rem;">
                    Applied for: <strong>${esc(ap.oppTitle)}</strong> <span class="mono" style="color:var(--ink-faint);">· ${esc(ap.appliedAt || 'Recent')}</span>
                  </div>
                  <div style="display:flex; gap:6px; flex-wrap:wrap;">
                    ${(ap.skills || []).slice(0, 6).map((sk) => `<span class="pill ${sk.verified ? 'pill-emerald' : ''}" style="font-size:0.72rem;">${esc(sk.name)} (${sk.level}%${sk.verified ? ' ✓' : ''})</span>`).join('')}
                  </div>
                  <div style="display:flex; gap:8px; margin-top:auto; padding-top:10px; border-top:1px solid var(--border); flex-wrap:wrap;">
                    <a class="btn btn-outline btn-sm" href="${_portfolioHref(ap.portfolioSlug)}" target="_blank" rel="noopener">Open QR Portfolio ↗</a>
                    <button class="btn btn-primary btn-sm" style="flex:1;" onclick="AMPRIORA_ROLES.messageCandidate('${esc(ap.studentName)}', ${ap.studentId}, '${esc(ap.oppTitle)}')">Invite / Message →</button>
                  </div>
                </div>
              `).join('')}
            </div>`
      }
    `;
  }

  function renderRecruiterTalent() {
    const st = S.get();
    const talent = (st.recruiterData?.talentDirectory || []).map((t) => ({
      ...t,
      proofMeta: _estimateCandidateProofScore(t)
    }));
    const q = recruiterTalentQuery.trim().toLowerCase();
    const filtered = talent.filter((t) => {
      if (recruiterVerifiedOnly && Number(t.verifiedCount || 0) === 0) return false;
      if (recruiterMinProofScore > 0 && (t.proofMeta?.total || 0) < recruiterMinProofScore) return false;
      if (!q) return true;
      const skillBlob = (t.skills || []).map((s) => s.name).join(' ').toLowerCase();
      return (
        String(t.name || '').toLowerCase().includes(q) ||
        String(t.university || '').toLowerCase().includes(q) ||
        String(t.headline || '').toLowerCase().includes(q) ||
        skillBlob.includes(q)
      );
    }).sort((a, b) => (b.proofMeta?.total || 0) - (a.proofMeta?.total || 0));

    return `
      <div class="view-header">
        <div>
          <span class="pill pill-lime">Verified Talent Scouting · 0–400 Proof Filter</span>
          <h1 style="margin-top:8px;">Talent Discovery (${filtered.length})</h1>
          <p>Filter candidates across AMPRIORA by Proof Score Tier, Verified Skills, or college and open their live Portfolio Websites.</p>
        </div>
        <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
          <input class="input" id="recruiter-talent-search" value="${esc(recruiterTalentQuery)}"
            placeholder="Search Python, React, Banking, IIT..." style="max-width:230px;"
            oninput="AMPRIORA_ROLES.setRecruiterTalentQuery(this.value, this.selectionStart)" />
          <select class="select" id="recruiter-score-filter" style="width:auto;" onchange="AMPRIORA_ROLES.setRecruiterMinProofScore(this.value)">
            <option value="0" ${recruiterMinProofScore === 0 ? 'selected' : ''}>All Proof Tiers (0+)</option>
            <option value="120" ${recruiterMinProofScore === 120 ? 'selected' : ''}>Readiness Tier (120+)</option>
            <option value="220" ${recruiterMinProofScore === 220 ? 'selected' : ''}>Prime Tier (220+)</option>
            <option value="320" ${recruiterMinProofScore === 320 ? 'selected' : ''}>Pinnacle Tier (320+)</option>
          </select>
          <button type="button" class="btn btn-sm ${recruiterVerifiedOnly ? 'btn-primary' : 'btn-outline'}" onclick="AMPRIORA_ROLES.toggleRecruiterVerifiedOnly()">
            ${recruiterVerifiedOnly ? '✓ Verified Only' : 'Verified Badges Only'}
          </button>
        </div>
      </div>

      ${
        filtered.length === 0
          ? `<div class="card" style="padding:36px; text-align:center;">
              <h2 style="font-size:1.25rem; margin-bottom:6px;">No matching students found</h2>
              <p style="font-size:0.86rem; color:var(--ink-muted);">Try lowering your Proof Score filter or clearing search terms.</p>
            </div>`
          : `<div class="grid-3">
              ${filtered.map((t) => `
                <div class="card card-interactive" style="display:flex; flex-direction:column; gap:10px;">
                  <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
                    <div>
                      <h3 style="font-size:1.08rem; margin:0;">${esc(t.name)}</h3>
                      <div style="font-size:0.78rem; color:var(--ink-muted); margin-top:2px;">${esc(t.university)}</div>
                    </div>
                    <div style="text-align:right; flex-shrink:0;">
                      <span class="mono pill pill-lime" style="font-size:0.7rem;">${t.proofMeta.total}/400 · ${esc(t.proofMeta.tier)}</span>
                    </div>
                  </div>
                  <div style="font-size:0.82rem; color:var(--ink-muted);">${esc(t.headline || 'Career Readiness Candidate')}</div>
                  <div style="display:flex; gap:5px; flex-wrap:wrap;">
                    ${(t.skills || []).slice(0, 5).map((sk) => `<span class="pill ${sk.verified ? 'pill-emerald' : ''}" style="font-size:0.7rem;">${esc(sk.name)}${sk.verified ? ' ✓' : ''}</span>`).join('')}
                  </div>
                  <div style="display:flex; justify-content:space-between; font-size:0.76rem; color:var(--ink-faint); margin-top:auto;">
                    <span class="mono">${t.verifiedCount} Verified · ${t.xp} XP</span>
                    <span>🔥 ${t.streakDays}d streak</span>
                  </div>
                  <div style="display:flex; gap:8px; padding-top:8px; border-top:1px solid var(--border);">
                    <a class="btn btn-outline btn-sm" href="${_portfolioHref(t.portfolioSlug)}" target="_blank" rel="noopener">Portfolio Site ↗</a>
                    <button class="btn btn-primary btn-sm" style="flex:1;" onclick="AMPRIORA_ROLES.messageCandidate('${esc(t.name)}', ${t.id}, 'Opportunity Invite')">Message</button>
                  </div>
                </div>
              `).join('')}
            </div>`
      }
    `;
  }

  function _renderRecruiterCompleteProfileBody(profileData, postings = [], stats = {}) {
    const verStatus = String(profileData.verificationStatus || profileData.verification_status || 'pending').toLowerCase();
    const isVerified = verStatus === 'verified';
    const domainType = profileData.emailDomainType || profileData.email_domain_type || 'corporate';
    const focusList = Array.isArray(profileData.hiringFocus)
      ? profileData.hiringFocus
      : Array.isArray(profileData.hiring_focus)
      ? profileData.hiring_focus
      : [];
    const safeWebsite = /^https?:\/\//i.test(profileData.website || '') ? profileData.website : '';
    const safeProof = /^https?:\/\//i.test(profileData.proofUrl || profileData.proof_url || '')
      ? (profileData.proofUrl || profileData.proof_url)
      : '';
    const companySize = profileData.companySize || profileData.company_size || 'Not specified';
    const hiringMode = profileData.hiringMode || profileData.hiring_mode || 'Hybrid & Remote';
    const contactPhone = profileData.contactPhone || profileData.contact_phone || 'Not provided';
    const location = profileData.location || 'India / Remote';
    const org = profileData.org || 'Partner Hiring Organization';
    const title = profileData.title || profileData.headline || 'Talent Acquisition Lead';
    const domain = profileData.domain || profileData.track || 'Tech';
    const bio = profileData.bio || 'No company hiring summary added yet.';
    const verificationNote = profileData.verificationNote || profileData.verification_note || '';
    const totalPostings = Number(stats.total_postings ?? postings.length ?? 0);
    const totalApplicants = Number(stats.total_applicants ?? postings.reduce((s, p) => s + Number(p.applicant_count || p.applicantCount || 0), 0));

    return `
      <div style="display:flex; flex-direction:column; gap:14px;">
        <div style="padding:16px; border-radius:16px; background:var(--bg-subtle); border:1px solid var(--border); display:flex; flex-direction:column; gap:12px;">
          <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; flex-wrap:wrap;">
            <div>
              <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap; margin-bottom:6px;">
                <span class="pill ${isVerified ? 'pill-emerald' : verStatus === 'rejected' ? 'pill-coral' : 'pill-amber'}" style="font-size:0.72rem;">
                  ${isVerified ? '✓ Verified Hiring Partner' : verStatus === 'rejected' ? '✕ Verification Declined' : '⏳ Pending Admin Approval'}
                </span>
                <span class="pill pill-accent" style="font-size:0.72rem;">${esc(domain)}</span>
                <span class="pill" style="font-size:0.7rem;">${esc(domainType)} email</span>
              </div>
              <strong style="font-size:1.12rem; display:block;">${esc(profileData.name || 'Recruiter')}</strong>
              <div style="font-size:0.86rem; color:var(--ink-muted); margin-top:2px;">
                ${esc(title)} · <strong style="color:var(--ink);">${esc(org)}</strong>
              </div>
            </div>
            <div style="text-align:right; font-size:0.78rem; color:var(--ink-muted);">
              <div><strong>${totalPostings}</strong> Active Roles</div>
              <div><strong>${totalApplicants}</strong> Total Applicants</div>
            </div>
          </div>

          <div class="grid-2" style="gap:10px; font-size:0.82rem; padding:12px; border-radius:12px; background:var(--surface); border:1px solid var(--border);">
            <div><span style="color:var(--ink-muted);">Official Email:</span><br /><strong class="mono">${esc(profileData.email || 'Not set')}</strong></div>
            <div><span style="color:var(--ink-muted);">HQ / Hiring Location:</span><br /><strong>${esc(location)}</strong></div>
            <div><span style="color:var(--ink-muted);">Company Size:</span><br /><strong>${esc(companySize)}</strong></div>
            <div><span style="color:var(--ink-muted);">Hiring Mode:</span><br /><strong>${esc(hiringMode)}</strong></div>
            <div><span style="color:var(--ink-muted);">Direct Desk / Phone:</span><br /><strong>${esc(contactPhone)}</strong></div>
            <div>
              <span style="color:var(--ink-muted);">Careers / Website:</span><br />
              ${
                safeWebsite
                  ? `<a href="${esc(safeWebsite)}" target="_blank" rel="noopener" style="color:var(--accent); font-weight:600; word-break:break-all;">${esc(safeWebsite)} ↗</a>`
                  : `<span>${esc(profileData.website || 'Not added')}</span>`
              }
            </div>
          </div>

          <div style="font-size:0.82rem;">
            <strong style="display:block; margin-bottom:6px;">Target Skills &amp; Roles Hiring For</strong>
            <div style="display:flex; gap:6px; flex-wrap:wrap;">
              ${
                focusList.length
                  ? focusList.map((t) => `<span class="pill" style="font-size:0.72rem;">${esc(t)}</span>`).join('')
                  : `<span style="color:var(--ink-muted);">No hiring focus tags listed yet.</span>`
              }
            </div>
          </div>

          <div style="font-size:0.83rem; line-height:1.55;">
            <strong style="display:block; margin-bottom:4px;">About Company &amp; Hiring Bar</strong>
            <p style="margin:0; color:var(--ink-muted);">${esc(bio)}</p>
          </div>

          <div style="font-size:0.8rem; padding:10px 12px; border-radius:10px; background:var(--surface); border:1px dashed var(--border-strong); display:flex; flex-direction:column; gap:4px;">
            <div>
              <strong>Verification Proof URL:</strong>
              ${
                safeProof
                  ? `<a href="${esc(safeProof)}" target="_blank" rel="noopener" class="mono" style="color:var(--accent); margin-left:6px; word-break:break-all;">${esc(safeProof)} ↗</a>`
                  : `<span class="mono" style="margin-left:6px; color:var(--ink-muted);">${esc(profileData.proofUrl || profileData.proof_url || 'Not submitted yet')}</span>`
              }
            </div>
            ${verificationNote ? `<div style="color:var(--ink-muted);"><strong>Admin Note:</strong> ${esc(verificationNote)}</div>` : ''}
          </div>
        </div>

        <div style="padding:14px 16px; border-radius:14px; background:var(--bg-subtle); border:1px solid var(--border);">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
            <strong style="font-size:0.9rem;">Published Opportunities (${postings.length})</strong>
            <span class="pill pill-accent" style="font-size:0.68rem;">Posted by ${esc(profileData.name || 'Recruiter')} (Recruiter)</span>
          </div>
          ${
            postings.length === 0
              ? `<div style="font-size:0.8rem; color:var(--ink-muted);">No opportunities published by this recruiter yet.</div>`
              : `<div style="display:flex; flex-direction:column; gap:8px;">
                  ${postings.slice(0, 6).map((p) => `
                    <div style="padding:9px 12px; border-radius:10px; background:var(--surface); border:1px solid var(--border); display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
                      <div>
                        <strong style="font-size:0.84rem;">${esc(p.title)}</strong>
                        <div style="font-size:0.76rem; color:var(--ink-muted);">${esc(p.opp_type || p.type || 'Role')} · ${esc(p.sector || domain)} · ${esc(p.location || location)}</div>
                      </div>
                      <span class="pill pill-lime" style="font-size:0.7rem;">${Number(p.applicant_count ?? p.applicantCount ?? 0)} Applicants</span>
                    </div>
                  `).join('')}
                </div>`
          }
        </div>
      </div>
    `;
  }

  function renderRecruiterProfile() {
    const st = S.get();
    const rp = st.recruiterProfile || D.recruiterProfile;
    const rd = st.recruiterData || { applicants: [], talentDirectory: [] };
    const focusCsv = Array.isArray(rp.hiringFocus) ? rp.hiringFocus.join(', ') : '';
    const verStatus = String(rp.verificationStatus || 'pending').toLowerCase();
    const isVerified = verStatus === 'verified';
    const sectorAttr = ['Tech', 'Banking', 'Sports', 'Dance & Arts'].includes(rp.domain) ? rp.domain : 'Tech';
    const initials = window.AMPRIORA_UI?.initials ? window.AMPRIORA_UI.initials(rp.name || 'Recruiter') : 'RC';
    const myOpps = (st.postedOpportunities || []).filter((o) => _isMyRecruiterJob(o, rp));
    const appCountsByOpp = {};
    (rd.applicants || []).forEach((a) => {
      appCountsByOpp[a.opportunityId] = (appCountsByOpp[a.opportunityId] || 0) + 1;
    });
    const postingsForPreview = myOpps.map((o) => ({
      id: o.id,
      title: o.title,
      org: o.org,
      opp_type: o.type,
      sector: o.sector,
      location: o.location,
      applicant_count: appCountsByOpp[o.id] || 0
    }));

    return `
      <div class="dash-hero-cockpit" data-sector="${esc(sectorAttr)}">
        <div class="dash-cockpit-grid">
          <div style="display:flex; align-items:center; gap:16px; flex-wrap:wrap;">
            <div style="width:68px; height:68px; border-radius:20px; background:var(--grad-primary); color:#ffffff; display:grid; place-items:center; font-family:var(--font-display); font-size:1.5rem; font-weight:800; flex-shrink:0;">
              ${esc(initials)}
            </div>
            <div>
              <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap; margin-bottom:6px;">
                <span class="pill pill-accent">Recruiter Studio &amp; Verification</span>
                <span class="pill ${isVerified ? 'pill-emerald' : verStatus === 'rejected' ? 'pill-coral' : 'pill-amber'}">
                  ${isVerified ? '✓ Verified Hiring Partner' : verStatus === 'rejected' ? '✕ Verification Declined' : '⏳ Pending Admin Approval'}
                </span>
              </div>
              <h1 style="margin:0 0 4px; font-size:clamp(1.45rem, 2.3vw, 1.9rem);">Company &amp; Hiring Profile</h1>
              <p style="margin:0; font-size:0.9rem; color:var(--ink-muted);">
                ${esc(rp.name || 'Recruiter')} · ${esc(rp.title || 'Talent Acquisition Lead')} · <strong style="color:var(--ink);">${esc(rp.org || 'Partner Organization')}</strong> · ${esc(rp.location || 'India / Remote')}
              </p>
            </div>
          </div>

          <div style="display:flex; flex-direction:column; gap:8px;">
            <button type="button" class="btn btn-primary btn-sm" onclick="AMPRIORA_ROLES.openRecruiterFullProfileModal('${esc(rp.userId || 0)}', true)">
              👁 Preview Complete Profile
            </button>
            <button type="button" class="btn btn-outline btn-sm" onclick="AMPRIORA_ROLES.openRecruiterVerificationModal()">
              ${isVerified ? '✓ Update Verification Proof' : 'Submit Verification Proof →'}
            </button>
          </div>

          <div class="amp-mini-qr-pass">
            <span class="mono" style="font-size:0.67rem; color:#5eead4; font-weight:700; letter-spacing:0.06em;">HIRING IMPACT</span>
            <div style="font-size:0.86rem; color:#f8fafc;"><strong>${myOpps.length}</strong> Live Roles · <strong>${(rd.applicants || []).length}</strong> Applicants</div>
            <div style="font-size:0.82rem; color:rgba(203,213,225,0.86);"><strong>${(rd.talentDirectory || []).length}</strong> Talent Profiles · ${esc(rp.emailDomainType || 'corporate')} email</div>
          </div>
        </div>
      </div>

      <div class="bento-asymmetric">
        <div class="card">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:14px;">
            <div>
              <h2 style="font-size:1.25rem; margin:0;">Complete Organization &amp; Recruiter Details</h2>
              <p style="font-size:0.82rem; color:var(--ink-muted); margin:4px 0 0;">Both you and AMPRIORA Admins view these details on your complete recruiter profile card.</p>
            </div>
          </div>
          <form id="recruiter-profile-form" style="display:flex; flex-direction:column; gap:12px;" onsubmit="AMPRIORA_ROLES.saveRecruiterStudioProfile(event)">
            <div class="grid-2" style="gap:10px;">
              <div>
                <label class="field-label">Recruiter Full Name</label>
                <input class="input" id="rsp-name" value="${esc(rp.name || '')}" required />
              </div>
              <div>
                <label class="field-label">Company / Organization</label>
                <input class="input" id="rsp-org" value="${esc(rp.org || '')}" required />
              </div>
            </div>
            <div class="grid-2" style="gap:10px;">
              <div>
                <label class="field-label">Designation / Title</label>
                <input class="input" id="rsp-title" value="${esc(rp.title || '')}" placeholder="e.g. Technical Recruiter" required />
              </div>
              <div>
                <label class="field-label">Primary Hiring Sector</label>
                <select class="select" id="rsp-domain">
                  ${['Tech', 'Banking', 'Sports', 'Dance & Arts', 'Multi-Domain']
                    .map((d) => `<option value="${d}" ${rp.domain === d ? 'selected' : ''}>${d}</option>`)
                    .join('')}
                </select>
              </div>
            </div>
            <div class="grid-2" style="gap:10px;">
              <div>
                <label class="field-label">HQ / Hiring Location</label>
                <input class="input" id="rsp-location" value="${esc(rp.location || '')}" placeholder="Bengaluru / Remote" />
              </div>
              <div>
                <label class="field-label">Company Size</label>
                <select class="select" id="rsp-size">
                  ${['', '1-10 Startup', '11-50 Early Stage', '50-200 Growth', '200-1000 Scaleup', '1000+ Enterprise']
                    .map((sz) => `<option value="${sz}" ${(rp.companySize || '') === sz ? 'selected' : ''}>${sz || 'Select company size…'}</option>`)
                    .join('')}
                </select>
              </div>
            </div>
            <div class="grid-2" style="gap:10px;">
              <div>
                <label class="field-label">Work / Hiring Mode</label>
                <select class="select" id="rsp-mode">
                  ${['Hybrid & Remote', 'Remote First', 'Hybrid', 'On-Site / Campus']
                    .map((m) => `<option value="${m}" ${(rp.hiringMode || 'Hybrid & Remote') === m ? 'selected' : ''}>${m}</option>`)
                    .join('')}
                </select>
              </div>
              <div>
                <label class="field-label">Recruiter Contact Phone / Desk</label>
                <input class="input" id="rsp-phone" value="${esc(rp.contactPhone || '')}" placeholder="+91 98XXXXXXXX (optional)" />
              </div>
            </div>
            <div class="grid-2" style="gap:10px;">
              <div>
                <label class="field-label">Company Careers / Website URL</label>
                <input class="input" id="rsp-website" value="${esc(rp.website || '')}" placeholder="https://company.com/careers" />
              </div>
              <div>
                <label class="field-label">LinkedIn / Official Verification URL</label>
                <input class="input" id="rsp-proof" value="${esc(rp.proofUrl || '')}" placeholder="https://linkedin.com/company/..." />
              </div>
            </div>
            <div>
              <label class="field-label">Roles &amp; Skills Hiring For (comma-separated)</label>
              <input class="input" id="rsp-focus" value="${esc(focusCsv)}" placeholder="Python, React, Data Analytics" />
            </div>
            <div>
              <label class="field-label">About Company &amp; Hiring Bar</label>
              <textarea class="textarea" rows="3" id="rsp-bio" placeholder="Describe your team, roles, and what stands out in candidates...">${esc(rp.bio || '')}</textarea>
            </div>
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; padding-top:10px; border-top:1px solid var(--border);">
              <div style="display:flex; gap:8px; flex-wrap:wrap;">
                <button type="button" class="btn btn-outline btn-sm" onclick="AMPRIORA_UI.openChangePasswordModal()">Change Password</button>
                <button type="button" class="btn btn-outline btn-sm" style="color:var(--coral); border-color:var(--coral);" onclick="AMPRIORA_UI.openDeleteAccountModal()">Delete Account</button>
              </div>
              <button type="submit" class="btn btn-primary">Save Complete Profile ✓</button>
            </div>
          </form>
        </div>

        <div style="display:flex; flex-direction:column; gap:16px;">
          <div class="card" style="display:flex; flex-direction:column; gap:12px;">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
              <h2 style="font-size:1.18rem; margin:0;">Complete Recruiter Profile Card</h2>
              <span class="pill pill-accent" style="font-size:0.7rem;">Visible to You &amp; Admin</span>
            </div>
            ${_renderRecruiterCompleteProfileBody(rp, postingsForPreview, { total_postings: postingsForPreview.length, total_applicants: (rd.applicants || []).length })}
          </div>
        </div>
      </div>
    `;
  }

  /* ==========================================================================
     ADMIN WORKSPACE (Platform KPIs, User/Mentor Governance, Content & Notices)
     ========================================================================== */
  function _renderVerificationQueueCard(title, apps, handlerName, emptyText) {
    const visibleApps = adminVerifyPendingOnly ? apps.filter((a) => a.status === 'Pending') : apps;
    const isRecruiterQueue = handlerName === 'handleRecruiterApp';
    return `
      <div class="card" style="display:flex; flex-direction:column; gap:14px;">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
          <h2 style="font-size:1.2rem; margin:0;">${title}</h2>
          <span class="pill">${visibleApps.length}${adminVerifyPendingOnly ? ' Pending' : ' Total'}</span>
        </div>
        <div style="display:flex; flex-direction:column; gap:12px;">
          ${
            visibleApps.length === 0
              ? `<div style="padding:18px; border-radius:12px; background:var(--bg-subtle); border:1px dashed var(--border-strong); font-size:0.85rem; color:var(--ink-muted);">${emptyText}</div>`
              : visibleApps
                  .map(
                    (a) => {
                      const safeProof = /^https?:\/\//i.test(a.proofUrl || '') ? a.proofUrl : '';
                      return `
                <div style="padding:14px 16px; border-radius:14px; background:var(--bg-subtle); border:1px solid var(--border);">
                  <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:6px; flex-wrap:wrap;">
                    <strong>${esc(a.name)}</strong>
                    <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
                      ${isRecruiterQueue ? `<button type="button" class="btn btn-outline btn-sm" style="padding:2px 10px; font-size:0.74rem;" onclick="AMPRIORA_ROLES.openRecruiterFullProfileModal('${esc(a.dbUserId || a.id)}', false, '${esc(a.id)}')">View Profile</button>` : ''}
                      ${safeProof ? `<a class="btn btn-ghost btn-sm" style="padding:2px 8px; font-size:0.74rem;" href="${esc(safeProof)}" target="_blank" rel="noopener">Open Proof ↗</a>` : ''}
                      <span class="pill ${a.status === 'Approved' ? 'pill-emerald' : a.status === 'Rejected' ? 'pill-coral' : 'pill-amber'}">${esc(a.status)}</span>
                    </div>
                  </div>
                  <div style="font-size:0.84rem; color:var(--ink-muted); margin-bottom:10px;">
                    ${esc(a.company)} · ${esc(a.experience)} · ${esc(a.track || a.specialty || 'Multi-Domain')}
                    ${a.emailDomainType ? ` · <span class="mono">${esc(a.emailDomainType)} email</span>` : ''}
                    ${!safeProof && a.proofUrl ? ` · Proof: <span class="mono">${esc(a.proofUrl)}</span>` : ''}
                  </div>
                  ${
                    a.status === 'Pending'
                      ? `<div style="display:flex; gap:8px;">
                          <button class="btn btn-lime btn-sm" onclick="AMPRIORA_ROLES.${handlerName}('${a.id}', true)">Approve &amp; Verify ✓</button>
                          <button class="btn btn-outline btn-sm" onclick="AMPRIORA_ROLES.${handlerName}('${a.id}', false)">Decline</button>
                        </div>`
                      : ''
                  }
                </div>
              `;
                    }
                  )
                  .join('')
          }
        </div>
      </div>
    `;
  }

  function _renderAdminFunnelSvg(funnel) {
    const base = Math.max(1, Number(funnel.registered_students) || 0);
    const stages = [
      { label: 'Registered Students', count: Number(funnel.registered_students) || 0, color: '#3B82F6' },
      { label: 'Setup / Resume Done', count: Number(funnel.setup_completed) || 0, color: '#0D9488' },
      { label: 'Earned Verified Badge', count: Number(funnel.verified_badge_students) || 0, color: '#10B981' },
      { label: 'Applied to Live Jobs', count: Number(funnel.applied_students) || 0, color: '#8B5CF6' }
    ];
    return `
      <div style="display:flex; flex-direction:column; gap:12px;">
        ${stages
          .map((st, idx) => {
            const pct = Number(funnel.registered_students) ? Math.min(100, Math.round((st.count / base) * 100)) : 0;
            const barW = Math.max(st.count > 0 ? 10 : 0, pct);
            return `
              <div>
                <div style="display:flex; justify-content:space-between; font-size:0.82rem; margin-bottom:5px;">
                  <span><strong class="mono" style="color:${st.color};">0${idx + 1}</strong> · ${esc(st.label)}</span>
                  <span class="mono" style="font-weight:700;">${st.count} <span style="color:var(--ink-faint); font-weight:500;">(${pct}%)</span></span>
                </div>
                <div style="height:10px; border-radius:999px; background:var(--bg-subtle); border:1px solid var(--border); overflow:hidden;">
                  <div style="height:100%; width:${barW}%; border-radius:999px; background:${st.color}; transition:width 0.5s ease;"></div>
                </div>
              </div>
            `;
          })
          .join('')}
      </div>
    `;
  }

  function _renderAdminDomainDonutSvg(breakdown) {
    const palette = {
      Tech: '#3B82F6',
      Banking: '#0D9488',
      Sports: '#F59E0B',
      'Dance & Arts': '#EC4899'
    };
    const rows = (Array.isArray(breakdown) && breakdown.length
      ? breakdown
      : [
          { sector: 'Tech', count: 0 },
          { sector: 'Banking', count: 0 },
          { sector: 'Sports', count: 0 },
          { sector: 'Dance & Arts', count: 0 }
        ]
    ).map((r) => ({ ...r, color: palette[r.sector] || '#6366F1' }));
    const total = rows.reduce((s, r) => s + (Number(r.count) || 0), 0);
    const radius = 44;
    const circ = 2 * Math.PI * radius;
    let offset = 0;
    const segs = total
      ? rows
          .filter((r) => r.count > 0)
          .map((r) => {
            const len = (r.count / total) * circ;
            const seg = `<circle cx="60" cy="60" r="${radius}" fill="none" stroke="${r.color}" stroke-width="14" stroke-dasharray="${len.toFixed(2)} ${circ.toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}" transform="rotate(-90 60 60)" />`;
            offset += len;
            return seg;
          })
          .join('')
      : '';

    return `
      <div style="display:flex; align-items:center; gap:20px; flex-wrap:wrap;">
        <svg width="120" height="120" viewBox="0 0 120 120" aria-label="4-Domain Activity Breakdown">
          <circle cx="60" cy="60" r="${radius}" fill="none" stroke="var(--bg-subtle)" stroke-width="14" />
          ${segs}
          <text x="60" y="57" text-anchor="middle" font-size="18" font-weight="800" fill="currentColor">${total}</text>
          <text x="60" y="73" text-anchor="middle" font-size="9" font-weight="700" fill="var(--ink-muted)">SIGNALS</text>
        </svg>
        <div style="flex:1; min-width:170px; display:flex; flex-direction:column; gap:8px;">
          ${rows
            .map((r) => {
              const pct = total ? Math.round((r.count / total) * 100) : 0;
              return `
                <div style="display:flex; justify-content:space-between; align-items:center; font-size:0.82rem;">
                  <span style="display:flex; align-items:center; gap:8px;">
                    <span style="width:10px; height:10px; border-radius:999px; background:${r.color}; display:inline-block;"></span>
                    <span>${esc(r.sector)}</span>
                  </span>
                  <span class="mono" style="font-weight:700;">${r.count} <span style="color:var(--ink-faint); font-weight:500;">(${pct}%)</span></span>
                </div>
              `;
            })
            .join('')}
        </div>
      </div>
    `;
  }

  function renderAdminDashboard() {
    const st = S.get();
    const ap = st.adminProfile || D.adminProfile;
    const ad = st.adminData || D.adminSuite;
    const users = ad.users || [];
    const apps = ad.mentorApplications || [];
    const recApps = ad.recruiterApplications || [];
    const pendingApps = apps.filter((a) => a.status === 'Pending');
    const pendingRecs = recApps.filter((a) => a.status === 'Pending');
    const totalPending = pendingApps.length + pendingRecs.length;
    const postedJobs = st.postedOpportunities || [];
    const funnel = ad.funnel || { registered_students: 0, setup_completed: 0, verified_badge_students: 0, applied_students: 0 };
    const topTalent = ad.topTalent || [];
    const hotOpps = ad.hotOpportunities || [];
    const auditItems = (ad.auditFeed && ad.auditFeed.length ? ad.auditFeed : st.activityLog) || [];
    const tel = ad.telemetry || null;
    const greeting = window.AMPRIORA_UI?.getTimeGreeting ? window.AMPRIORA_UI.getTimeGreeting() : 'Welcome back';
    const adminFirst = String(ap.name || 'Admin').trim().split(/\s+/)[0] || 'Admin';

    const aiStatusLabel = tel
      ? tel.gemini_configured && tel.grok_configured
        ? 'Gemini + Groq Active'
        : tel.gemini_configured
        ? 'Gemini Active'
        : tel.grok_configured
        ? `${String(tel.grok_flavor || 'Groq').toUpperCase()} Active`
        : 'Offline Fallback'
      : 'Syncing Telemetry…';

    return `
      <div class="view-header">
        <div>
          <span class="pill pill-coral">Admin Control Center</span>
          <h1 style="margin-top:8px;">${esc(greeting)}, ${esc(adminFirst)}!</h1>
          <p>Executive Overview · ${esc(ap.name)} · ${esc(ap.title)}</p>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <button class="btn btn-outline btn-sm" onclick="AMPRIORA_ROLES.exportCsv('talent')">↓ Export Talent CSV</button>
          <button class="btn btn-outline btn-sm" onclick="AMPRIORA_ROLES.openAddTeamAdminModal()">+ Add Team Admin</button>
          <button class="btn btn-outline btn-sm" onclick="AMPRIORA_STATE.setView('admin-users')">Manage Users (${users.length})</button>
          <button class="btn btn-primary btn-sm" onclick="AMPRIORA_STATE.setView('admin-announcements')">+ Broadcast Notice</button>
        </div>
      </div>

      ${
        tel
          ? `<div style="display:flex; gap:10px; flex-wrap:wrap; margin-bottom:20px;">
              <span class="pill pill-emerald">● TiDB / MySQL Connected</span>
              <span class="pill ${tel.gemini_configured || tel.grok_configured ? 'pill-accent' : 'pill-amber'}">✨ AI Coach: ${esc(aiStatusLabel)} · ${tel.ai_requests_total} reqs</span>
              <span class="pill ${tel.email_otp_enabled ? 'pill-emerald' : 'pill-amber'}">✉ Email OTP: ${tel.email_otp_enabled ? esc(String(tel.email_provider).toUpperCase()) : 'Disabled'}</span>
              <span class="pill ${tel.proctor_violations > 0 ? 'pill-amber' : 'pill-emerald'}">🛡 Exams: ${tel.assessment_pass_rate}% pass (${tel.assessments_taken} runs · ${tel.proctor_violations} proctor flags)</span>
            </div>`
          : ''
      }

      <div class="grid-4" style="margin-bottom:22px;">
        <div class="card card-interactive" style="cursor:pointer;" onclick="AMPRIORA_STATE.setView('admin-users')">
          <div style="font-size:0.74rem; color:var(--ink-muted); font-weight:700;">REGISTERED ACCOUNTS</div>
          <div class="stat-value gradient-text" style="margin:8px 0 4px;">${users.length}</div>
          <div style="font-size:0.82rem; color:var(--ink-muted);">${users.filter((u) => u.role === 'Mentor').length} mentors · ${users.filter((u) => u.role === 'Recruiter').length} recruiters</div>
        </div>
        <div class="card">
          <div style="font-size:0.74rem; color:var(--ink-muted); font-weight:700;">PENDING APPROVALS</div>
          <div class="stat-value" style="margin:8px 0 4px; color:${totalPending ? 'var(--amber)' : 'var(--emerald)'};">${totalPending}</div>
          <div style="font-size:0.82rem; color:var(--ink-muted);">${pendingApps.length} mentor · ${pendingRecs.length} recruiter</div>
        </div>
        <div class="card card-interactive" style="cursor:pointer;" onclick="AMPRIORA_STATE.setView('admin-content')">
          <div style="font-size:0.74rem; color:var(--ink-muted); font-weight:700;">COMPANY POSTINGS</div>
          <div class="stat-value" style="margin:8px 0 4px;">${postedJobs.length}</div>
          <div style="font-size:0.82rem; color:var(--ink-muted);">Live portal opportunities</div>
        </div>
        <div class="card">
          <div style="font-size:0.74rem; color:var(--ink-muted); font-weight:700;">VERIFIED STUDENTS</div>
          <div class="stat-value" style="margin:8px 0 4px; color:var(--emerald);">${funnel.verified_badge_students || 0}</div>
          <div style="font-size:0.82rem; color:var(--ink-muted);">${funnel.applied_students || 0} applied to openings</div>
        </div>
      </div>

      <div class="grid-2" style="margin-bottom:22px;">
        <div class="card" style="display:flex; flex-direction:column; gap:14px;">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <h2 style="font-size:1.2rem; margin:0;">Student Career Funnel</h2>
            <span class="pill pill-accent">Live DB</span>
          </div>
          ${_renderAdminFunnelSvg(funnel)}
        </div>

        <div class="card" style="display:flex; flex-direction:column; gap:14px;">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <h2 style="font-size:1.2rem; margin:0;">4-Domain Activity Pulse</h2>
            <span class="pill pill-lime">All Sectors</span>
          </div>
          ${_renderAdminDomainDonutSvg(ad.domainBreakdown)}
        </div>
      </div>

      <div class="grid-2" style="margin-bottom:22px;">
        <div class="card" style="display:flex; flex-direction:column; gap:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
            <h2 style="font-size:1.2rem; margin:0;">Top Verified Talent</h2>
            <button class="btn btn-outline btn-sm" onclick="AMPRIORA_ROLES.exportCsv('talent')">↓ CSV</button>
          </div>
          ${
            topTalent.length === 0
              ? `<div style="padding:18px; border-radius:12px; background:var(--bg-subtle); border:1px dashed var(--border-strong); font-size:0.85rem; color:var(--ink-muted);">Student leaderboard populates as students join and verify skills.</div>`
              : topTalent.slice(0, 5).map((t, i) => `
                <div style="padding:11px 13px; border-radius:12px; background:var(--bg-subtle); border:1px solid var(--border); display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
                  <div>
                    <strong>#${i + 1} ${esc(t.name)}</strong>
                    <div style="font-size:0.78rem; color:var(--ink-muted);">${esc(t.university)} · ${t.verified_count} verified · <span class="mono">${t.xp} XP</span></div>
                  </div>
                  <a class="btn btn-outline btn-sm" href="${_portfolioHref(t.portfolio_slug)}" target="_blank" rel="noopener">QR Portfolio ↗</a>
                </div>
              `).join('')
          }
        </div>

        <div class="card" style="display:flex; flex-direction:column; gap:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <h2 style="font-size:1.2rem; margin:0;">Hiring Demand Pulse</h2>
            <button class="btn btn-ghost btn-sm" onclick="AMPRIORA_STATE.setView('admin-content')">Moderate Jobs →</button>
          </div>
          ${
            hotOpps.length === 0
              ? `<div style="padding:18px; border-radius:12px; background:var(--bg-subtle); border:1px dashed var(--border-strong); font-size:0.85rem; color:var(--ink-muted);">Company postings &amp; application demand will appear here once jobs are published.</div>`
              : hotOpps.slice(0, 5).map((h) => `
                <div style="padding:11px 13px; border-radius:12px; background:var(--bg-subtle); border:1px solid var(--border); display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
                  <div>
                    <strong>${esc(h.title)}</strong>
                    <div style="font-size:0.78rem; color:var(--ink-muted);">${esc(h.org)} · ${esc(h.sector)} · ${esc(h.posted_by)}</div>
                  </div>
                  <span class="pill ${h.applicant_count > 0 ? 'pill-emerald' : ''}">${h.applicant_count} applied · ${h.saved_count} saved</span>
                </div>
              `).join('')
          }
        </div>
      </div>

      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px; flex-wrap:wrap; gap:8px;">
        <h2 style="font-size:1.15rem; margin:0;">Verification Queues</h2>
        <button type="button" class="btn btn-sm ${adminVerifyPendingOnly ? 'btn-primary' : 'btn-outline'}" onclick="AMPRIORA_ROLES.toggleAdminVerifyPendingOnly()">
          ${adminVerifyPendingOnly ? '✓ Showing Pending Only' : 'Filter: Pending Only'}
        </button>
      </div>

      <div class="grid-2" style="margin-bottom:22px;">
        ${_renderVerificationQueueCard('Mentor Verification Requests', apps, 'handleMentorApp', 'No mentor applications in this filter.')}
        ${_renderVerificationQueueCard('Recruiter Verification Requests', recApps, 'handleRecruiterApp', 'No recruiter applications in this filter.')}
      </div>

      <div class="card" style="display:flex; flex-direction:column; gap:12px;">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <h2 style="font-size:1.2rem; margin:0;">Live Cross-Platform Audit Feed</h2>
          <button class="btn btn-ghost btn-sm" onclick="AMPRIORA_STATE.setView('admin-content')">Moderate Content →</button>
        </div>
        <div style="display:flex; flex-direction:column; gap:9px;">
          ${
            auditItems.length === 0
              ? `<div style="padding:16px; border-radius:12px; background:var(--bg-subtle); font-size:0.85rem; color:var(--ink-muted);">Recent platform events will appear here automatically.</div>`
              : auditItems.slice(0, 8).map((log) => {
                  const badgeTone = log.type === 'Job' ? 'pill-lime' : log.type === 'Sprint' ? 'pill-emerald' : log.type === 'Notice' ? 'pill-coral' : 'pill-accent';
                  return `
                    <div style="padding:10px 14px; border-radius:12px; background:var(--bg-subtle); border:1px solid var(--border); display:flex; justify-content:space-between; align-items:center; gap:10px; font-size:0.84rem; flex-wrap:wrap;">
                      <span style="display:flex; align-items:center; gap:8px;">
                        ${log.type ? `<span class="pill ${badgeTone}" style="font-size:0.68rem;">${esc(log.type)}</span>` : ''}
                        <span>${esc(log.text)}</span>
                      </span>
                      <span class="mono" style="font-size:0.74rem; color:var(--ink-faint); white-space:nowrap;">${esc(log.time)}</span>
                    </div>
                  `;
                }).join('')
          }
        </div>
      </div>

      ${(() => {
        const cohortStudents = (S.get().recruiterData?.talentDirectory || []).length
          ? S.get().recruiterData.talentDirectory
          : (ad.users || []).filter((u) => u.role === 'Student');
        const cohortScores = cohortStudents.map((u) => _estimateCandidateProofScore(u));
        const avgCohortScore = cohortScores.length
          ? Math.round(cohortScores.reduce((acc, x) => acc + x.total, 0) / cohortScores.length)
          : 0;
        const readyCohortCount = cohortScores.filter((x) => x.total >= 120).length;
        const readyCohortPct = cohortScores.length ? Math.round((readyCohortCount / cohortScores.length) * 100) : 0;
        const tierCounts = cohortScores.reduce((acc, x) => {
          acc[x.tier] = (acc[x.tier] || 0) + 1;
          return acc;
        }, {});
        return `
          <div class="card" style="margin-top:22px; display:flex; flex-direction:column; gap:14px;">
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
              <div>
                <span class="pill pill-lime">University &amp; Cohort Readiness Index</span>
                <h2 style="font-size:1.2rem; margin:6px 0 0;">Campus Placement Readiness Snapshot</h2>
              </div>
              <span class="mono pill pill-emerald">${readyCohortPct}% Shortlist-Ready (120+ Proof Score)</span>
            </div>
            <div class="grid-4" style="gap:12px;">
              <div style="padding:12px 14px; border-radius:12px; background:var(--bg-subtle); border:1px solid var(--border);">
                <div style="font-size:0.74rem; color:var(--ink-muted);">Tracked Students</div>
                <strong class="mono" style="font-size:1.35rem;">${cohortStudents.length}</strong>
              </div>
              <div style="padding:12px 14px; border-radius:12px; background:var(--bg-subtle); border:1px solid var(--border);">
                <div style="font-size:0.74rem; color:var(--ink-muted);">Avg Proof Score</div>
                <strong class="mono" style="font-size:1.35rem; color:var(--accent);">${avgCohortScore} / 400</strong>
              </div>
              <div style="padding:12px 14px; border-radius:12px; background:var(--bg-subtle); border:1px solid var(--border);">
                <div style="font-size:0.74rem; color:var(--ink-muted);">Prime &amp; Pinnacle</div>
                <strong class="mono" style="font-size:1.35rem; color:var(--emerald);">${(tierCounts.Prime || 0) + (tierCounts.Pinnacle || 0)}</strong>
              </div>
              <div style="padding:12px 14px; border-radius:12px; background:var(--bg-subtle); border:1px solid var(--border);">
                <div style="font-size:0.74rem; color:var(--ink-muted);">Readiness &amp; Explorer</div>
                <strong class="mono" style="font-size:1.35rem;">${(tierCounts.Readiness || 0) + (tierCounts.Explorer || 0)}</strong>
              </div>
            </div>
          </div>
        `;
      })()}

      ${(() => {
        ensureProctorAuditLoaded(false);
        const pSum = proctorAuditCache.summary || {};
        const pLogs = proctorAuditCache.logs || [];
        return `
          <div class="card" style="margin-top:22px; display:flex; flex-direction:column; gap:12px;">
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
              <div>
                <h2 style="font-size:1.2rem; margin:0;">Exam &amp; Interview Proctoring Integrity Logs</h2>
                <div style="font-size:0.8rem; color:var(--ink-muted); margin-top:2px;">Live TiDB audit trail of webcam gaze, multi-face, voice, tab-switch &amp; screen-capture events.</div>
              </div>
              <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
                <span class="pill pill-accent">${pSum.total_events || 0} Events</span>
                <span class="pill pill-amber">${pSum.camera_flags || 0} Camera/Gaze</span>
                <span class="pill pill-coral">${pSum.auto_locks || 0} Auto-Locks</span>
                <button type="button" class="btn btn-outline btn-sm" onclick="AMPRIORA_ROLES.refreshProctorAudit()">↻ Refresh</button>
              </div>
            </div>
            <div style="display:flex; flex-direction:column; gap:8px;">
              ${
                pLogs.length === 0
                  ? `<div style="padding:16px; border-radius:12px; background:var(--bg-subtle); font-size:0.85rem; color:var(--ink-muted);">No proctoring flags recorded yet — violations during Skill Tests &amp; Interviews appear here in real time.</div>`
                  : pLogs.slice(0, 12).map((l) => `
                    <div style="padding:10px 14px; border-radius:12px; background:var(--bg-subtle); border:1px solid var(--border); display:flex; justify-content:space-between; align-items:center; gap:10px; font-size:0.83rem; flex-wrap:wrap;">
                      <span style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                        <span class="pill ${l.severity === 'locked' ? 'pill-coral' : l.severity === 'warning' ? 'pill-amber' : 'pill-emerald'}" style="font-size:0.68rem;">${esc(l.event_type)}</span>
                        <strong>${esc(l.student_name)}</strong>
                        <span style="color:var(--ink-muted);">(${esc(l.exam_title || l.exam_key)}): ${esc(l.details)}</span>
                      </span>
                      <span class="mono" style="font-size:0.72rem; color:var(--ink-faint); white-space:nowrap;">Strike ${l.strike_count || 0} · ${esc(String(l.created_at || '').slice(0, 19))}</span>
                    </div>
                  `).join('')
              }
            </div>
          </div>
        `;
      })()}
    `;
  }

  function renderAdminUsers() {
    const ad = S.get().adminData || D.adminSuite;
    const q = adminUserQuery.trim().toLowerCase();
    const list = (ad.users || []).filter((u) => {
      const roleOk = adminUserRoleFilter === 'All' || u.role === adminUserRoleFilter;
      const qOk = !q || u.name.toLowerCase().includes(q) || u.org.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
      return roleOk && qOk;
    });

    return `
      <div class="view-header">
        <div>
          <span class="pill pill-accent">Directory &amp; Access</span>
          <h1 style="margin-top:8px;">Users, Mentors &amp; Team Admins</h1>
          <p>Filter student, mentor, recruiter, and admin accounts, or invite a teammate as Admin.</p>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
          <input class="input" id="admin-user-search" value="${esc(adminUserQuery)}"
            placeholder="Search name, college, or email..." style="max-width:240px;"
            oninput="AMPRIORA_ROLES.setAdminUserQuery(this.value, this.selectionStart)" />
          <button class="btn btn-outline btn-sm" onclick="AMPRIORA_ROLES.exportCsv('users')">↓ Export CSV</button>
          <button class="btn btn-primary btn-sm" onclick="AMPRIORA_ROLES.openAddTeamAdminModal()">+ Add Team Admin</button>
        </div>
      </div>

      <div class="tab-strip">
        ${['All', 'Student', 'Mentor', 'Recruiter', 'Admin']
          .map(
            (r) => `
          <button class="tab-btn ${adminUserRoleFilter === r ? 'active' : ''}"
            onclick="AMPRIORA_ROLES.setAdminRoleFilter('${r}')">${r}</button>
        `
          )
          .join('')}
      </div>

      <div style="display:flex; flex-direction:column; gap:12px;">
        ${list
          .map(
            (u) => {
              const myEmail = String(S.get().adminProfile?.email || '').toLowerCase();
              const isSelfOrRoot = String(u.email || '').toLowerCase() === 'admin@ampriora.io' || (myEmail && String(u.email || '').toLowerCase() === myEmail);
              return `
          <div class="card" style="padding:18px 22px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:14px;">
            <div>
              <div style="display:flex; align-items:center; gap:8px; margin-bottom:4px;">
                <strong style="font-size:1.02rem;">${esc(u.name)}</strong>
                <span class="pill pill-accent">${esc(u.role)}</span>
                <span class="pill ${u.status === 'Suspended' ? 'pill-coral' : 'pill-emerald'}">${esc(u.status)}</span>
              </div>
              <div style="font-size:0.84rem; color:var(--ink-muted);">${esc(u.org)} · ${esc(u.email)} · ${esc(u.metric)}</div>
            </div>
            <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
              ${
                u.role === 'Recruiter'
                  ? `<button class="btn btn-outline btn-sm"
                      onclick="AMPRIORA_ROLES.openRecruiterFullProfileModal('${esc(u.dbUserId || u.id)}', false)">
                      View Profile
                    </button>`
                  : ''
              }
              ${
                isSelfOrRoot
                  ? `<span class="pill">Protected Admin</span>`
                  : `<button class="btn ${u.status === 'Suspended' ? 'btn-lime' : 'btn-outline'} btn-sm"
                      onclick="AMPRIORA_ROLES.toggleUserStatus('${u.id}')">
                      ${u.status === 'Suspended' ? 'Restore Access' : 'Suspend Account'}
                    </button>`
              }
            </div>
          </div>
        `;
            }
          )
          .join('')}
      </div>
    `;
  }

  function renderAdminContent() {
    const st = S.get();
    const postedJobs = st.postedOpportunities || [];
    const aptSections = D.interviewSuite?.aptitudeSections || [];

    return `
      <div class="view-header">
        <div>
          <span class="pill pill-lime">Moderation &amp; Curriculum</span>
          <h1 style="margin-top:8px;">Jobs &amp; Assessment Content</h1>
          <p>Moderate company-posted opportunities and monitor live interview &amp; skill banks.</p>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <button class="btn btn-outline btn-sm" onclick="AMPRIORA_CAREER.openCreateSprintModal()">+ Create 48h Sprint</button>
          <button class="btn btn-primary btn-sm" onclick="AMPRIORA_CAREER.openPostJobModal()">+ Post Official Opportunity</button>
        </div>
      </div>

      <div class="bento-asymmetric">
        <div class="card" style="display:flex; flex-direction:column; gap:14px;">
          <h2 style="font-size:1.25rem;">Company-Posted Jobs (${postedJobs.length})</h2>
          ${
            postedJobs.length === 0
              ? `<div style="padding:20px; border-radius:12px; background:var(--bg-subtle); border:1px dashed var(--border-strong); text-align:center; font-size:0.88rem; color:var(--ink-muted);">
                  No active company postings in the queue right now.
                </div>`
              : postedJobs
                  .map(
                    (job) => `
                <div style="padding:14px; border-radius:12px; background:var(--bg-subtle); border:1px solid var(--border); display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap;">
                  <div>
                    <strong>${esc(job.title)}</strong>
                    <div style="font-size:0.82rem; color:var(--ink-muted);">${esc(job.org)} · ${esc(job.type)} (${esc(job.sector || 'Tech')}) · ${esc(job.stipend)}</div>
                    <div style="font-size:0.74rem; color:var(--emerald);">● Visible in Student Dashboard, Opportunities &amp; Career Goal · By ${esc(job.postedBy || 'Portal')}</div>
                  </div>
                  <button class="btn btn-outline btn-sm" style="color:var(--coral); border-color:var(--coral);"
                    onclick="AMPRIORA_STATE.removePostedJob('${job.id}'); AMPRIORA_UI.toast('Posting removed by Admin');">
                    Remove
                  </button>
                </div>
              `
                  )
                  .join('')
          }
        </div>

        <div class="card" style="display:flex; flex-direction:column; gap:14px;">
          <h2 style="font-size:1.25rem;">Live Assessment &amp; Aptitude Modules</h2>
          <div style="display:flex; flex-direction:column; gap:10px;">
            ${aptSections
              .map(
                (sec) => `
              <div style="padding:12px 14px; border-radius:12px; background:var(--bg-subtle); border:1px solid var(--border); display:flex; justify-content:space-between; align-items:center;">
                <span><strong>${esc(sec.icon)} ${esc(sec.title)}</strong></span>
                <span class="pill pill-emerald">${sec.topics.length} Topics · ${sec.topics.reduce((a, t) => a + t.questions.length, 0)} Qs</span>
              </div>
            `
              )
              .join('')}
            <div style="padding:12px 14px; border-radius:12px; background:var(--bg-subtle); border:1px solid var(--border); display:flex; justify-content:space-between; align-items:center;">
              <span><strong>HR Behavioral Prompts</strong></span>
              <span class="pill pill-accent">${(D.interviewSuite?.hrQuestions || []).length} Questions</span>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderAdminAnnouncements() {
    const ad = S.get().adminData || D.adminSuite;
    const list = ad.announcements || [];

    return `
      <div class="view-header">
        <div>
          <span class="pill pill-accent">Campus Broadcasts</span>
          <h1 style="margin-top:8px;">Platform Announcements</h1>
          <p>Publish system-wide notices for students and mentors.</p>
        </div>
      </div>

      <div class="bento-asymmetric">
        <div class="card">
          <h2 style="font-size:1.25rem; margin-bottom:14px;">Publish New Notice</h2>
          <form id="admin-ann-form" style="display:flex; flex-direction:column; gap:14px;" onsubmit="AMPRIORA_ROLES.submitAnnouncement(event)">
            <div>
              <label class="field-label">Announcement Title</label>
              <input class="input" id="ann-title" placeholder="e.g. Mock Interview Week Starts Monday" required />
            </div>
            <div>
              <label class="field-label">Target Audience</label>
              <select class="select" id="ann-audience">
                <option>All Users</option>
                <option>Students Only</option>
                <option>Mentors Only</option>
                <option>Recruiters Only</option>
              </select>
            </div>
            <div>
              <label class="field-label">Message</label>
              <textarea class="textarea" rows="4" id="ann-body" placeholder="Write the announcement details..." required></textarea>
            </div>
            <button type="submit" class="btn btn-primary">Publish Announcement →</button>
          </form>
        </div>

        <div class="card" style="display:flex; flex-direction:column; gap:12px;">
          <h2 style="font-size:1.25rem;">Published Notices (${list.length})</h2>
          ${
            list.length === 0
              ? `<div style="padding:18px; border-radius:12px; background:var(--bg-subtle); border:1px dashed var(--border-strong); font-size:0.85rem; color:var(--ink-muted);">No notices published yet.</div>`
              : list
                  .map(
                    (a) => `
                  <div style="padding:14px; border-radius:12px; background:var(--bg-subtle); border:1px solid var(--border);">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:6px;">
                      <span class="pill pill-accent">${esc(a.audience)}</span>
                      <div style="display:flex; gap:8px; align-items:center;">
                        <span class="mono" style="font-size:0.75rem; color:var(--ink-faint);">${esc(a.date)}</span>
                        <button type="button" class="btn btn-ghost btn-sm" style="padding:2px 8px; color:var(--coral);" onclick="AMPRIORA_ROLES.deleteAnnouncement('${esc(a.id)}')">Delete</button>
                      </div>
                    </div>
                    <div style="font-weight:700; margin-bottom:4px;">${esc(a.title)}</div>
                    <div style="font-size:0.85rem; color:var(--ink-muted);">${esc(a.body)}</div>
                  </div>
                `
                  )
                  .join('')
          }
        </div>
      </div>
    `;
  }

  return {
    renderMentorDashboard,
    renderMentorProfile,
    renderMentorMentees,
    renderMentorReviews,
    renderMentorSessions,
    openNewSessionModal,
    openEditMentorProfileModal,
    openAddMenteeModal,
    openAssignTaskModal,
    prefillMenteeFromDirectory: (idxStr) => {
      const regStudents = S.get().mentorData?.registeredStudents || [];
      const rs = regStudents[Number(idxStr)];
      if (!rs) return;
      const setVal = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.value = val || '';
      };
      setVal('am-name', rs.name);
      setVal('am-email', rs.email);
      setVal('am-college', rs.college);
      setVal('am-target', rs.headline || 'Career Readiness Track');
      const gapEl = document.getElementById('am-gap');
      if (gapEl && !gapEl.value) gapEl.value = 'Skill Verification & Mini Project';
    },
    openArrangeSessionModal: (sessionId) => {
      const sess = (S.get().mentorData?.sessions || []).find((s) => s.id === sessionId);
      if (!sess) return;
      const mp = S.get().mentorProfile || {};
      const defaultSlot = sess.time && sess.time !== 'To be arranged by Mentor'
        ? sess.time
        : (mp.availabilitySlots || 'Tomorrow · 18:00 IST');
      window.AMPRIORA_UI.openModal(`
        <div class="modal-card" style="max-width:480px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
            <h2 style="font-size:1.25rem;">Arrange 1-on-1 Session Slot</h2>
            <button type="button" class="btn btn-ghost btn-sm" onclick="AMPRIORA_UI.closeModal()">✕</button>
          </div>
          <p style="font-size:0.86rem; color:var(--ink-muted); margin-bottom:12px;">Student <strong>${esc(sess.student)}</strong> selected you for: <strong>${esc(sess.topic)}</strong></p>
          <form id="arrange-session-form" style="display:flex; flex-direction:column; gap:12px;">
            <div>
              <label class="field-label">Date &amp; Time (Arranged by Mentor)</label>
              <input class="input" id="as-slot" value="${esc(defaultSlot)}" placeholder="e.g. Tomorrow · 18:00 IST" required />
            </div>
            <div>
              <label class="field-label">Session Format</label>
              <select class="select" id="as-mode">
                ${['AMPRIORA Bridge Video Call', 'Video + Whiteboard', 'Live Coding', 'HR & Resume Audit', 'Portfolio Review']
                  .map((m) => `<option value="${m}" ${(sess.mode || mp.defaultMode) === m ? 'selected' : ''}>${m}</option>`)
                  .join('')}
              </select>
            </div>
            <div>
              <label class="field-label">Note / Instructions for Student (Optional)</label>
              <textarea class="textarea" rows="2" id="as-notes" placeholder="e.g. Keep your updated resume ready before we join.">${esc(sess.notes || '')}</textarea>
            </div>
            <button type="submit" class="btn btn-primary" style="width:100%;">Confirm Session Time →</button>
          </form>
        </div>
      `);
      const form = document.getElementById('arrange-session-form');
      if (form) {
        form.onsubmit = (e) => {
          e.preventDefault();
          const slot = document.getElementById('as-slot')?.value.trim() || defaultSlot;
          const mode = document.getElementById('as-mode')?.value || 'Video + Whiteboard';
          const notes = document.getElementById('as-notes')?.value || '';
          S.toggleMentorSession(sessionId, notes, 'approve', slot, mode);
          window.AMPRIORA_UI.closeModal();
          window.AMPRIORA_UI.toast(`Session arranged for ${slot}!`);
        };
      }
    },
    openCompleteSessionModal: (sessionId) => {
      const sess = (S.get().mentorData?.sessions || []).find((s) => s.id === sessionId);
      if (!sess) return;
      window.AMPRIORA_UI.openModal(`
        <div class="modal-card" style="max-width:480px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
            <h2 style="font-size:1.25rem;">Complete 1-on-1 Session</h2>
            <button type="button" class="btn btn-ghost btn-sm" onclick="AMPRIORA_UI.closeModal()">✕</button>
          </div>
          <p style="font-size:0.86rem; color:var(--ink-muted); margin-bottom:12px;"><strong>${esc(sess.student)}</strong> — ${esc(sess.topic)}</p>
          <form id="complete-session-form" style="display:flex; flex-direction:column; gap:12px;">
            <div>
              <label class="field-label">Session Action Summary / Feedback (Visible to Student)</label>
              <textarea class="textarea" rows="3" id="cs-session-notes" placeholder="e.g. Practiced 2 system design problems; next step: finish SQL indexing mini project.">${esc(sess.notes || '')}</textarea>
            </div>
            <button type="submit" class="btn btn-primary" style="width:100%;">Mark Session Completed ✓</button>
          </form>
        </div>
      `);
      const form = document.getElementById('complete-session-form');
      if (form) {
        form.onsubmit = (e) => {
          e.preventDefault();
          const notes = document.getElementById('cs-session-notes')?.value || '';
          S.toggleMentorSession(sessionId, notes, 'complete');
          window.AMPRIORA_UI.closeModal();
          window.AMPRIORA_UI.toast('1-on-1 session marked completed!');
        };
      }
    },
    openStudentProgressModal: async (email, name) => {
      const regStudents = S.get().mentorData?.registeredStudents || [];
      const match = regStudents.find(
        (rs) => (email && rs.email.toLowerCase() === email.toLowerCase()) || rs.name.toLowerCase() === String(name || '').toLowerCase()
      );
      if (!match) {
        window.AMPRIORA_UI.toast(`${name} is tracked manually (not yet linked to a registered account).`);
        return;
      }
      window.AMPRIORA_UI.openModal(`
        <div class="modal-card" style="max-width:560px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
            <h2 style="font-size:1.25rem;">${esc(match.name)} — Progress Snapshot</h2>
            <button type="button" class="btn btn-ghost btn-sm" onclick="AMPRIORA_UI.closeModal()">✕</button>
          </div>
          <div id="student-progress-body" style="font-size:0.88rem; color:var(--ink-muted);">Loading live progress from database…</div>
        </div>
      `);
      const data = await S.fetchStudentProgressForMentor(match.id);
      const bodyEl = document.getElementById('student-progress-body');
      if (!bodyEl) return;
      if (!data) {
        bodyEl.textContent = 'Could not load live student progress right now.';
        return;
      }
      const skills = data.skills || [];
      const subs = data.submissions || [];
      const prof = data.profile || {};
      bodyEl.innerHTML = `
        <div style="padding:12px; border-radius:12px; background:var(--bg-subtle); border:1px solid var(--border); margin-bottom:14px;">
          <div><strong>${esc(prof.headline || 'AMPRIORA Student')}</strong></div>
          <div style="font-size:0.8rem; margin-top:4px;">${esc(prof.university || 'College not set')} · <strong>${prof.xp || 0} XP</strong> · 🔥 ${prof.streak_days || 0}d streak</div>
        </div>
        <div style="margin-bottom:14px;">
          <strong style="font-size:0.84rem; display:block; margin-bottom:6px;">Skills (${skills.length})</strong>
          ${
            skills.length
              ? `<div style="display:flex; gap:6px; flex-wrap:wrap;">
                  ${skills.map((sk) => `<span class="pill ${sk.verified ? 'pill-emerald' : ''}" style="font-size:0.74rem;">${esc(sk.name)} (${sk.level}%${sk.verified ? ' ✓' : ''})</span>`).join('')}
                 </div>`
              : '<span style="font-size:0.8rem;">No skills recorded yet.</span>'
          }
        </div>
        <div>
          <strong style="font-size:0.84rem; display:block; margin-bottom:6px;">Recent Mini Project Submissions (${subs.length})</strong>
          ${
            subs.length
              ? subs.map((sb) => `<div style="padding:8px 10px; border-radius:10px; background:var(--bg-subtle); border:1px solid var(--border); margin-bottom:6px; font-size:0.8rem;"><strong>${esc(sb.title)}</strong> · <span class="mono">${esc(sb.status)}${sb.score != null ? ` (${sb.score}/100)` : ''}</span></div>`).join('')
              : '<span style="font-size:0.8rem;">No mini project submissions yet.</span>'
          }
        </div>
      `;
    },
    setMentorSector: (sec) => {
      mentorSectorFilter = sec || 'All';
      window.AMPRIORA_UI.render();
    },
    deleteMentee: (id) => {
      S.removeMentee(id);
      window.AMPRIORA_UI.toast('Mentee removed from cohort.');
    },
    deleteOpportunity: (id) => {
      S.removePostedJob(id);
      window.AMPRIORA_UI.toast('Live opportunity removed.');
    },
    toggleAssignment: (id) => {
      S.toggleMentorAssignment(id);
      window.AMPRIORA_UI.toast('Assignment status updated.');
    },
    messageMentee: (name, subtitle = 'Mentee') => {
      S.startDirectChat(name, subtitle);
      S.setView('community');
    },
    aiDraftReview: async (id) => {
      const item = (S.get().mentorData?.reviewQueue || []).find((r) => r.id === id);
      if (!item) return;
      const btn = document.getElementById(`ai-draft-btn-${id}`);
      const noteEl = document.getElementById(`rev-note-${id}`);
      if (btn) {
        btn.disabled = true;
        btn.textContent = 'Drafting with AI…';
      }
      const res = await S.askAI(
        'sprint_review',
        `Draft concise 2-sentence constructive mentor rubric feedback for ${item.student}'s submission titled "${item.title}": "${item.snippet}". Mention 1 strength and 1 concrete improvement.`,
        `Type: ${item.type} | Sector: ${_inferSector(item)}`,
        'auto'
      );
      if (btn) {
        btn.disabled = false;
        btn.textContent = '✨ Draft AI Feedback';
      }
      if (noteEl && res && res.reply) {
        noteEl.value = res.reply.replace(/\s+/g, ' ').trim();
        window.AMPRIORA_UI.toast('AI feedback drafted!');
      } else if (noteEl) {
        noteEl.value = `Strong foundational effort on ${item.title}. Quantify your key metrics and verify edge cases before finalizing.`;
        window.AMPRIORA_UI.toast('Inserted rubric template draft.');
      }
    },
    setMenteeFilter: (val, caret) => {
      menteeFilter = val;
      window.AMPRIORA_UI.render();
      requestAnimationFrame(() => {
        const el = document.getElementById('mentor-mentee-search');
        if (el) {
          el.focus();
          const p = typeof caret === 'number' ? caret : el.value.length;
          el.setSelectionRange(p, p);
        }
      });
    },
    submitReview: (id, decision = 'verified') => {
      const note = document.getElementById(`rev-note-${id}`)?.value?.trim() || '';
      const score = document.getElementById(`rev-score-${id}`)?.value || (decision === 'changes_requested' ? 65 : 88);
      if (note.length < 8) {
        window.AMPRIORA_UI.toast('Please write at least a brief feedback note.');
        return;
      }
      S.submitMentorReview(id, score, note, decision);
      window.AMPRIORA_UI.toast(decision === 'changes_requested' ? 'Revision request sent to student!' : 'Submission verified & scored!');
    },
    applyReviewChip: (id, chipIdx) => {
      const chip = REVIEW_PRESET_CHIPS[Number(chipIdx)];
      const noteEl = document.getElementById(`rev-note-${id}`);
      if (!chip || !noteEl) return;
      noteEl.value = noteEl.value.trim() ? `${noteEl.value.trim()} ${chip.text}` : chip.text;
      noteEl.focus();
    },
    toggleMentorAccepting: () => {
      const mp = S.get().mentorProfile || {};
      const next = mp.acceptingStudents === false;
      S.updateMentorProfile({ acceptingStudents: next });
      window.AMPRIORA_UI.toast(next ? 'You are now accepting 1-on-1 student bookings!' : '1-on-1 bookings paused.');
    },
    toggleMentorSpecialty: (tag) => {
      const inp = document.getElementById('msp-expertise');
      const curList = inp
        ? inp.value.split(',').map((s) => s.trim()).filter(Boolean)
        : [...(S.get().mentorProfile?.expertise || [])];
      const existsIdx = curList.findIndex((x) => x.toLowerCase() === tag.toLowerCase());
      if (existsIdx >= 0) curList.splice(existsIdx, 1);
      else curList.push(tag);
      S.updateMentorProfile({ expertise: curList });
    },
    saveMentorStudioProfile: (e) => {
      e.preventDefault();
      S.updateMentorProfile({
        name: document.getElementById('msp-name')?.value || '',
        title: document.getElementById('msp-title')?.value || '',
        org: document.getElementById('msp-org')?.value || '',
        domain: document.getElementById('msp-domain')?.value || 'Multi-Domain',
        yearsExp: document.getElementById('msp-years')?.value || '',
        expertiseCsv: document.getElementById('msp-expertise')?.value || '',
        availabilitySlots: document.getElementById('msp-slots')?.value || '',
        defaultMode: document.getElementById('msp-mode')?.value || 'Video + Whiteboard',
        meetingUrl: document.getElementById('msp-meet')?.value || '',
        bio: document.getElementById('msp-bio')?.value || ''
      });
      window.AMPRIORA_UI.toast('Mentor profile & office hours saved!');
    },
    toggleSession: (id, action = 'toggle', notes = '') => {
      S.toggleMentorSession(id, notes, action);
      window.AMPRIORA_UI.toast('Session status updated.');
    },
    renderAdminDashboard,
    renderAdminUsers,
    renderAdminContent,
    renderAdminAnnouncements,
    renderRecruiterDashboard,
    renderRecruiterPostings,
    renderRecruiterApplicants,
    renderRecruiterTalent,
    renderRecruiterProfile,
    setRecruiterOppFilter: (oppId) => {
      recruiterOppFilter = oppId || 'All';
      window.AMPRIORA_UI.render();
    },
    viewJobApplicants: (oppId) => {
      recruiterOppFilter = oppId || 'All';
      S.setView('recruiter-applicants');
    },
    setRecruiterTalentQuery: (val, caret) => {
      recruiterTalentQuery = val;
      window.AMPRIORA_UI.render();
      requestAnimationFrame(() => {
        const el = document.getElementById('recruiter-talent-search');
        if (el) {
          el.focus();
          const p = typeof caret === 'number' ? caret : el.value.length;
          el.setSelectionRange(p, p);
        }
      });
    },
    toggleRecruiterVerifiedOnly: () => {
      recruiterVerifiedOnly = !recruiterVerifiedOnly;
      window.AMPRIORA_UI.render();
    },
    setRecruiterMinProofScore: (val) => {
      recruiterMinProofScore = Math.max(0, Number(val) || 0);
      window.AMPRIORA_UI.render();
    },
    messageCandidate: (name, userId = null, roleContext = 'Opportunity') => {
      S.startDirectChat(name, `Candidate · ${roleContext}`, '#4F46E5', userId || null);
      S.setView('community');
    },
    saveRecruiterStudioProfile: (e) => {
      e.preventDefault();
      S.updateRecruiterProfile({
        name: document.getElementById('rsp-name')?.value || '',
        org: document.getElementById('rsp-org')?.value || '',
        title: document.getElementById('rsp-title')?.value || '',
        domain: document.getElementById('rsp-domain')?.value || 'Tech',
        location: document.getElementById('rsp-location')?.value || '',
        companySize: document.getElementById('rsp-size')?.value || '',
        hiringMode: document.getElementById('rsp-mode')?.value || 'Hybrid & Remote',
        contactPhone: document.getElementById('rsp-phone')?.value || '',
        website: document.getElementById('rsp-website')?.value || '',
        proofUrl: document.getElementById('rsp-proof')?.value || '',
        hiringFocusCsv: document.getElementById('rsp-focus')?.value || '',
        bio: document.getElementById('rsp-bio')?.value || ''
      });
      window.AMPRIORA_UI.toast('Complete recruiter profile saved!');
    },
    openRecruiterFullProfileModal: (recruiterId = 0, isSelfPreview = false, appIdOverride = '') => {
      const st = S.get();
      const rd = st.recruiterData || { applicants: [] };
      const numId = Number(String(recruiterId || '').replace(/^db-(?:u|ra)-/, '')) || 0;
      const apps = st.adminData?.recruiterApplications || [];
      const matchedApp = apps.find(
        (a) =>
          (appIdOverride && a.id === appIdOverride) ||
          (numId && Number(a.dbUserId) === numId) ||
          a.id === recruiterId
      );
      const matchedUser = (st.adminData?.users || []).find(
        (u) => (numId && Number(u.dbUserId) === numId) || u.id === recruiterId
      );

      let profileData;
      let initialPostings = [];
      let initialStats = {};
      if (isSelfPreview) {
        profileData = st.recruiterProfile || D.recruiterProfile;
        const appCountsByOpp = {};
        (rd.applicants || []).forEach((a) => {
          appCountsByOpp[a.opportunityId] = (appCountsByOpp[a.opportunityId] || 0) + 1;
        });
        initialPostings = (st.postedOpportunities || [])
          .filter((o) => _isMyRecruiterJob(o, profileData))
          .map((o) => ({
            id: o.id,
            title: o.title,
            org: o.org,
            opp_type: o.type,
            sector: o.sector,
            location: o.location,
            applicant_count: appCountsByOpp[o.id] || 0
          }));
        initialStats = { total_postings: initialPostings.length, total_applicants: (rd.applicants || []).length };
      } else {
        profileData = {
          name: matchedApp?.name || matchedUser?.name || 'Recruiter',
          email: matchedApp?.email || matchedUser?.email || '',
          title: matchedApp?.title || 'Talent Acquisition Lead',
          org: matchedApp?.org || 'Hiring Organization',
          domain: matchedApp?.track || 'Tech',
          bio: matchedApp?.bio || '',
          location: matchedApp?.location || '',
          website: matchedApp?.website || '',
          hiringFocus: matchedApp?.hiringFocus || [],
          companySize: matchedApp?.companySize || '',
          hiringMode: matchedApp?.hiringMode || '',
          contactPhone: matchedApp?.contactPhone || '',
          proofUrl: matchedApp?.proofUrl || '',
          verificationNote: matchedApp?.verificationNote || '',
          emailDomainType: matchedApp?.emailDomainType || 'corporate',
          verificationStatus:
            matchedApp?.status === 'Approved'
              ? 'verified'
              : matchedApp?.status === 'Rejected'
              ? 'rejected'
              : matchedApp
              ? 'pending'
              : 'verified'
        };
        initialPostings = (st.postedOpportunities || [])
          .filter((o) => _isMyRecruiterJob(o, { userId: numId, name: profileData.name, org: profileData.org }))
          .map((o) => ({
            id: o.id,
            title: o.title,
            org: o.org,
            opp_type: o.type,
            sector: o.sector,
            location: o.location,
            applicant_count: 0
          }));
        initialStats = { total_postings: initialPostings.length, total_applicants: 0 };
      }

      const canAdminModerate = !isSelfPreview && st.authRole === 'admin';
      const appIdForBtn = matchedApp?.id || (numId ? `db-ra-${numId}` : '');
      const adminActionsHtml =
        canAdminModerate && appIdForBtn
          ? `<div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:14px; padding-top:12px; border-top:1px solid var(--border);">
               <button type="button" class="btn btn-lime btn-sm" onclick="AMPRIORA_ROLES.handleRecruiterApp('${esc(appIdForBtn)}', true); AMPRIORA_UI.closeModal();">Approve &amp; Verify ✓</button>
               <button type="button" class="btn btn-outline btn-sm" onclick="AMPRIORA_ROLES.handleRecruiterApp('${esc(appIdForBtn)}', false); AMPRIORA_UI.closeModal();">Decline</button>
               ${matchedUser ? `<button type="button" class="btn btn-outline btn-sm" onclick="AMPRIORA_ROLES.toggleUserStatus('${esc(matchedUser.id)}'); AMPRIORA_UI.closeModal();">${matchedUser.status === 'Suspended' ? 'Restore Access' : 'Suspend Account'}</button>` : ''}
             </div>`
          : '';

      window.AMPRIORA_UI.openModal(`
        <div class="modal-card" style="max-width:740px;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; margin-bottom:14px;">
            <div>
              <span class="pill pill-accent">${isSelfPreview ? 'Recruiter Self-Preview' : 'Admin Complete Recruiter Profile'}</span>
              <h2 style="font-size:1.3rem; margin:6px 0 0;">Complete Recruiter Profile</h2>
            </div>
            <button type="button" class="btn btn-ghost btn-sm" onclick="AMPRIORA_UI.closeModal()">✕</button>
          </div>
          <div id="rec-full-profile-body">
            ${_renderRecruiterCompleteProfileBody(profileData, initialPostings, initialStats)}
          </div>
          ${adminActionsHtml}
        </div>
      `);

      if (!isSelfPreview && numId > 0 && typeof S.fetchAdminRecruiterProfile === 'function') {
        S.fetchAdminRecruiterProfile(numId).then((res) => {
          const box = document.getElementById('rec-full-profile-body');
          if (!box || !res || !res.id) return;
          box.innerHTML = _renderRecruiterCompleteProfileBody(res, res.postings || [], res.stats || {});
        }).catch(() => {});
      }
    },
    setAdminRoleFilter: (role) => {
      adminUserRoleFilter = role;
      window.AMPRIORA_UI.render();
    },
    setAdminUserQuery: (val, caret) => {
      adminUserQuery = val;
      window.AMPRIORA_UI.render();
      requestAnimationFrame(() => {
        const el = document.getElementById('admin-user-search');
        if (el) {
          el.focus();
          const p = typeof caret === 'number' ? caret : el.value.length;
          el.setSelectionRange(p, p);
        }
      });
    },
    handleMentorApp: (id, approved) => {
      S.approveMentorApplication(id, approved);
      window.AMPRIORA_UI.toast(approved ? 'Mentor approved & verified!' : 'Mentor application declined.');
    },
    handleRecruiterApp: (id, approved) => {
      S.approveRecruiterApplication(id, approved);
      window.AMPRIORA_UI.toast(approved ? 'Recruiter approved & verified!' : 'Recruiter application declined.');
    },
    toggleUserStatus: (id) => {
      S.toggleAdminUserStatus(id);
      window.AMPRIORA_UI.toast('User account status updated.');
    },
    toggleAdminVerifyPendingOnly: () => {
      adminVerifyPendingOnly = !adminVerifyPendingOnly;
      window.AMPRIORA_UI.render();
    },
    deleteAnnouncement: (id) => {
      S.deleteAdminAnnouncement(id);
      window.AMPRIORA_UI.toast('Announcement removed.');
    },
    exportCsv: (kind = 'users') => {
      if (typeof S.buildAdminCsvReport !== 'function') return;
      const { filename, csv } = S.buildAdminCsvReport(kind);
      if (typeof Blob !== 'undefined' && typeof URL !== 'undefined' && typeof document !== 'undefined') {
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
      window.AMPRIORA_UI.toast(`Downloaded ${filename}`);
    },
    openAddTeamAdminModal: () => {
      window.AMPRIORA_UI.openModal(`
        <div class="modal-card" style="max-width:500px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
            <div>
              <span class="pill pill-coral">Team Admin Access</span>
              <h2 style="font-size:1.3rem; margin-top:6px;">Add Teammate as Admin</h2>
            </div>
            <button type="button" class="btn btn-ghost btn-sm" onclick="AMPRIORA_UI.closeModal()">✕</button>
          </div>
          <p style="font-size:0.84rem; color:var(--ink-muted); margin-bottom:14px; line-height:1.5;">
            Create a personal Admin login for a teammate. They will sign in at <strong>/admin-login.html</strong> using their email, this password, and your Render <strong>ADMIN_ACCESS_KEY</strong>.
          </p>
          <form id="add-team-admin-form" style="display:flex; flex-direction:column; gap:12px;">
            <div>
              <label class="field-label">Teammate Full Name</label>
              <input class="input" id="ta-name" placeholder="e.g. Riya Sonune" required />
            </div>
            <div>
              <label class="field-label">Teammate Admin Email</label>
              <input class="input" id="ta-email" type="email" placeholder="e.g. riya.admin@ampriora.io" required />
            </div>
            <div>
              <label class="field-label">Temporary Password (min 6 chars)</label>
              <input class="input" id="ta-pass" type="text" minlength="6" placeholder="e.g. AmprioraTeam#2026" required />
            </div>
            <div id="ta-error" style="display:none; font-size:0.82rem; color:var(--coral); font-weight:600;"></div>
            <div id="ta-success" style="display:none; padding:12px; border-radius:10px; background:var(--emerald-soft); border:1px solid rgba(5,150,105,0.28); font-size:0.82rem; line-height:1.55;"></div>
            <button type="submit" id="ta-submit" class="btn btn-primary" style="width:100%;">Create Team Admin Account →</button>
          </form>
        </div>
      `);
      const form = document.getElementById('add-team-admin-form');
      if (form) {
        form.onsubmit = async (e) => {
          e.preventDefault();
          const name = document.getElementById('ta-name').value.trim();
          const email = document.getElementById('ta-email').value.trim();
          const password = document.getElementById('ta-pass').value;
          const errEl = document.getElementById('ta-error');
          const okEl = document.getElementById('ta-success');
          const btn = document.getElementById('ta-submit');
          if (errEl) errEl.style.display = 'none';
          if (btn) { btn.disabled = true; btn.textContent = 'Creating Admin Account…'; }
          const res = await S.createTeamAdmin({ name, email, password });
          if (btn) { btn.disabled = false; btn.textContent = 'Create Team Admin Account →'; }
          if (!res || !res.ok) {
            if (errEl) {
              errEl.textContent = res?.detail || 'Could not create Team Admin.';
              errEl.style.display = 'block';
            }
            return;
          }
          if (okEl) {
            const loginUrl = (typeof window !== 'undefined' && window.location?.origin && /^https?:/i.test(window.location.origin))
              ? `${window.location.origin}/admin-login.html`
              : 'https://ampriora.onrender.com/admin-login.html';
            okEl.innerHTML = `
              <strong>✓ Team Admin Created for ${esc(name)}</strong><br />
              Share these privately with your teammate:<br />
              • <strong>Login URL:</strong> <span class="mono">${esc(loginUrl)}</span><br />
              • <strong>Email:</strong> <span class="mono">${esc(email.toLowerCase())}</span><br />
              • <strong>Password:</strong> <span class="mono">${esc(password)}</span><br />
              • <strong>Access Key:</strong> your <span class="mono">ADMIN_ACCESS_KEY</span> from Render
            `;
            okEl.style.display = 'block';
          }
          window.AMPRIORA_UI.toast(`Team Admin added: ${name}`);
        };
      }
    },
    openMentorVerificationModal: () => {
      const mp = S.get().mentorProfile || {};
      window.AMPRIORA_UI.openModal(`
        <div class="modal-card" style="max-width:500px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
            <h2>Submit Mentor Verification Proof</h2>
            <button type="button" class="btn btn-ghost btn-sm" onclick="AMPRIORA_UI.closeModal()">✕</button>
          </div>
          <form id="mentor-proof-form" style="display:flex; flex-direction:column; gap:12px;">
            <div>
              <label class="field-label">LinkedIn / GitHub / Official Profile URL</label>
              <input class="input" id="mv-proof-url" value="${esc(mp.proofUrl || '')}" placeholder="https://linkedin.com/in/your-profile" required />
            </div>
            <div>
              <label class="field-label">Years of Industry / Domain Experience</label>
              <input class="input" id="mv-years" value="${esc(mp.yearsExp || '')}" placeholder="e.g. 6 years in FinTech / Backend" required />
            </div>
            <div>
              <label class="field-label">Verification Note (Company / Alumni / Certification ID)</label>
              <textarea class="textarea" id="mv-note" rows="3" placeholder="Mention current/former team, GitHub portfolio, or certification details…">${esc(mp.verificationNote || '')}</textarea>
            </div>
            <button type="submit" class="btn btn-primary" style="width:100%;">Submit for Admin Review →</button>
          </form>
        </div>
      `);
      const form = document.getElementById('mentor-proof-form');
      if (form) {
        form.onsubmit = async (e) => {
          e.preventDefault();
          const proofUrl = document.getElementById('mv-proof-url').value.trim();
          const yearsExp = document.getElementById('mv-years').value.trim();
          const verificationNote = document.getElementById('mv-note').value.trim();
          await S.submitMentorVerificationProof({ proofUrl, yearsExp, verificationNote });
          window.AMPRIORA_UI.closeModal();
          window.AMPRIORA_UI.toast('Verification proof submitted! An Admin will review it shortly.');
        };
      }
    },
    openRecruiterVerificationModal: () => {
      const rp = S.get().recruiterProfile || {};
      window.AMPRIORA_UI.openModal(`
        <div class="modal-card" style="max-width:500px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
            <h2>Submit Recruiter Verification Proof</h2>
            <button type="button" class="btn btn-ghost btn-sm" onclick="AMPRIORA_UI.closeModal()">✕</button>
          </div>
          <form id="recruiter-proof-form" style="display:flex; flex-direction:column; gap:12px;">
            <div>
              <label class="field-label">Company LinkedIn / Careers Page / Official URL</label>
              <input class="input" id="rv-proof-url" value="${esc(rp.proofUrl || '')}" placeholder="https://linkedin.com/company/your-company" required />
            </div>
            <div>
              <label class="field-label">Hiring Domain &amp; Team</label>
              <input class="input" id="rv-years" value="${esc(rp.domain || 'Tech')}" placeholder="e.g. Tech / Campus Hiring Team" required />
            </div>
            <div>
              <label class="field-label">Company / Role Note for Admin</label>
              <textarea class="textarea" id="rv-note" rows="3" placeholder="Mention your company website, roles hiring for, or official contact details…">${esc(rp.verificationNote || '')}</textarea>
            </div>
            <button type="submit" class="btn btn-primary" style="width:100%;">Submit for Admin Review →</button>
          </form>
        </div>
      `);
      const form = document.getElementById('recruiter-proof-form');
      if (form) {
        form.onsubmit = async (e) => {
          e.preventDefault();
          const proofUrl = document.getElementById('rv-proof-url').value.trim();
          const yearsExp = document.getElementById('rv-years').value.trim();
          const verificationNote = document.getElementById('rv-note').value.trim();
          await S.submitRecruiterVerificationProof({ proofUrl, yearsExp, verificationNote });
          window.AMPRIORA_UI.closeModal();
          window.AMPRIORA_UI.toast('Recruiter proof submitted! An Admin will review it shortly.');
        };
      }
    },
    submitAnnouncement: (e) => {
      e.preventDefault();
      const title = document.getElementById('ann-title')?.value || '';
      const audience = document.getElementById('ann-audience')?.value || 'All Users';
      const body = document.getElementById('ann-body')?.value || '';
      if (!title.trim() || !body.trim()) return;
      S.publishAdminAnnouncement({ title, audience, body });
      window.AMPRIORA_UI.toast('Announcement published across AMPRIORA!');
    },
    refreshProctorAudit: () => {
      ensureProctorAuditLoaded(true);
    }
  };
})();
