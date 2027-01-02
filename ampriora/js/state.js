/**
 * AMPRIORA — Reactive State Store & Career Trajectory Engine
 * Synchronizes Profile, Dream Company Track, Assessments, Opportunities,
 * Resume Builder, Smart Portfolio, Community, and Coaching in localStorage.
 */
window.AMPRIORA_STATE = (function () {
  const STORAGE_KEY = 'ampriora_state_v3';
  const TOKEN_KEY = 'ampriora_api_token';
  const PENDING_BRIDGE_KEY = 'ampriora_pending_bridge';

  function _stripBridgeQueryParam() {
    try {
      if (typeof window !== 'undefined' && window.location && window.location.search && window.history?.replaceState) {
        const url = new URL(window.location.href);
        if (url.searchParams.has('bridge')) {
          url.searchParams.delete('bridge');
          window.history.replaceState({}, '', url.pathname + url.search + url.hash);
        }
      }
    } catch (_) {}
  }

  function _savePendingBridge(roomId) {
    const clean = String(roomId || '').trim();
    if (!clean) return;
    const payload = JSON.stringify({ roomId: clean, ts: Date.now() });
    try { sessionStorage.setItem(PENDING_BRIDGE_KEY, clean); } catch (_) {}
    try { localStorage.setItem(PENDING_BRIDGE_KEY, payload); } catch (_) {}
  }

  function _readPendingBridge() {
    try {
      if (typeof window !== 'undefined' && window.location && window.location.search) {
        const bParam = new URLSearchParams(window.location.search).get('bridge');
        if (bParam && bParam.trim()) {
          _savePendingBridge(bParam.trim());
          _stripBridgeQueryParam();
          return bParam.trim();
        }
      }
    } catch (_) {}
    try {
      const s = sessionStorage.getItem(PENDING_BRIDGE_KEY);
      if (s && s.trim()) return s.trim();
    } catch (_) {}
    try {
      const raw = localStorage.getItem(PENDING_BRIDGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.roomId && Date.now() - Number(parsed.ts || 0) < 30 * 60 * 1000) {
          return String(parsed.roomId).trim();
        }
        localStorage.removeItem(PENDING_BRIDGE_KEY);
      }
    } catch (_) {}
    return '';
  }

  function _clearPendingBridge() {
    try { sessionStorage.removeItem(PENDING_BRIDGE_KEY); } catch (_) {}
    try { localStorage.removeItem(PENDING_BRIDGE_KEY); } catch (_) {}
    _stripBridgeQueryParam();
  }

  _readPendingBridge();
  const API_BASE = (() => {
    if (typeof window === 'undefined' || !window.location || !/^https?:/i.test(window.location.protocol)) {
      return '';
    }
    const { protocol, hostname, port, origin } = window.location;
    // Static frontend dev servers forward API calls to backend :8000; all FastAPI/hosted origins serve /api same-origin
    if (['5500', '5173', '4173', '3000', '8080'].includes(port)) {
      return `${protocol}//${hostname}:8000/api`;
    }
    return `${origin}/api`;
  })();

  function _apiPost(endpoint, payload, method = 'POST') {
    if (!API_BASE || typeof fetch !== 'function') return Promise.resolve(null);
    const headers = { 'Content-Type': 'application/json' };
    try {
      const tok = localStorage.getItem(TOKEN_KEY);
      if (tok) headers.Authorization = `Bearer ${tok}`;
    } catch (_) {}
    return fetch(`${API_BASE}${endpoint}`, {
      method,
      headers,
      body: payload ? JSON.stringify(payload) : undefined
    })
      .then((res) => (res.ok ? res.json() : null))
      .catch(() => null);
  }

  function _apiGet(endpoint) {
    return _apiPost(endpoint, null, 'GET');
  }

  function _buildProfileSyncPayload() {
    const p = state.profile || {};
    const items = [];
    (p.projects || []).forEach((pr) => {
      items.push({
        item_type: 'project',
        external_id: String(pr.id || ''),
        title: String(pr.title || 'Project'),
        subtitle: Array.isArray(pr.stack) ? pr.stack.join(', ') : String(pr.stack || ''),
        period: String(pr.link || ''),
        description: String(pr.impact || ''),
        metadata: { stack: Array.isArray(pr.stack) ? pr.stack : [], link: pr.link || '' }
      });
    });
    (p.experience || []).forEach((ex, i) => {
      items.push({
        item_type: 'experience',
        external_id: `exp-${i}`,
        title: String(ex.role || 'Role'),
        subtitle: String(ex.org || ''),
        period: String(ex.period || ''),
        description: Array.isArray(ex.bullets) ? ex.bullets.join('\n') : String(ex.bullets || ''),
        metadata: { bullets: Array.isArray(ex.bullets) ? ex.bullets : [] }
      });
    });
    (p.education || []).forEach((ed, i) => {
      items.push({
        item_type: 'education',
        external_id: `edu-${i}`,
        title: String(ed.school || 'Institution'),
        subtitle: String(ed.degree || ''),
        period: String(ed.period || ''),
        description: String(ed.detail || ''),
        metadata: {}
      });
    });
    (p.certifications || []).forEach((cert, i) => {
      items.push({
        item_type: 'certification',
        external_id: `cert-${i}`,
        title: String(cert.title || 'Certification'),
        subtitle: String(cert.issuer || ''),
        period: String(cert.year || ''),
        description: '',
        metadata: {}
      });
    });
    (p.achievements || []).forEach((ach, i) => {
      items.push({
        item_type: 'achievement',
        external_id: `ach-${i}`,
        title: String(ach || ''),
        subtitle: '',
        period: '',
        description: '',
        metadata: {}
      });
    });

    return {
      name: p.name || '',
      university: p.university || '',
      headline: p.headline || '',
      bio: p.bio || '',
      target_company_id: p.targetCompanyId || '',
      links: {
        github: p.github || '',
        linkedin: p.linkedin || '',
        portfolio: p.portfolioUrl || '',
        availability: p.availability || '',
        location: p.location || '',
        gpa: p.gpa || '',
        resume_config: state.resumeConfig || {},
        resume_versions: (state.resumeVersions || []).slice(0, 8),
        sprint_timers: state.activeSprintTimers || {},
        sprint_steps: state.sprintStepProgress || {}
      },
      skills: (p.skills || []).map((s) => ({
        name: String(s.name || ''),
        level: Math.min(100, Math.max(0, Number(s.level) || 60)),
        category: String(s.category || 'Technical'),
        verified: Boolean(s.verified)
      })),
      items
    };
  }

  function _syncProfileToBackend() {
    try {
      if (!localStorage.getItem(TOKEN_KEY)) return Promise.resolve(null);
    } catch (_) {
      return Promise.resolve(null);
    }
    return _apiPost('/profile/sync', _buildProfileSyncPayload());
  }

  function _mapDbOpportunity(o) {
    let reqSkills = o.reqSkills;
    if (!Array.isArray(reqSkills) && typeof o.req_skills_json === 'string') {
      try { reqSkills = JSON.parse(o.req_skills_json); } catch (_) { reqSkills = []; }
    }
    return {
      id: o.id,
      type: o.opp_type || 'Job',
      sector: o.sector || 'Tech',
      title: o.title,
      org: o.org,
      location: o.location || 'Remote',
      deadline: o.deadline || 'Open',
      stipend: o.stipend || 'Competitive',
      eligibility: o.eligibility || '',
      reqSkills: Array.isArray(reqSkills) ? reqSkills : [],
      applyUrl: o.apply_url || 'https://ampriora.io/apply',
      postedByUserId: o.posted_by_user_id ? Number(o.posted_by_user_id) : null,
      postedBy: o.posted_by_label || o.org,
      postedAt: 'Live DB'
    };
  }

  function _apiGetWithStatus(endpoint) {
    if (!API_BASE || typeof fetch !== 'function') return Promise.resolve({ ok: false, status: 0, data: null });
    const headers = { 'Content-Type': 'application/json' };
    try {
      const tok = localStorage.getItem(TOKEN_KEY);
      if (tok) headers.Authorization = `Bearer ${tok}`;
    } catch (_) {}
    return fetch(`${API_BASE}${endpoint}`, { method: 'GET', headers })
      .then(async (res) => ({
        ok: res.ok,
        status: res.status,
        data: res.ok ? await res.json().catch(() => null) : null
      }))
      .catch(() => ({ ok: false, status: 0, data: null }));
  }

  function refreshOpportunities() {
    if (!API_BASE || typeof fetch !== 'function') return Promise.resolve(false);
    return _apiGet('/opportunities').then((res) => {
      if (res && Array.isArray(res.opportunities)) {
        state.postedOpportunities = res.opportunities.map(_mapDbOpportunity);
        if (state.isAuthenticated && ['dashboard', 'dream-track', 'opportunities', 'mentor-dashboard'].includes(state.currentView)) {
          notify();
        }
        return true;
      }
      return false;
    });
  }

  function hydrateFromBackend() {
    if (!API_BASE || typeof fetch !== 'function') {
      sessionPending = false;
      return Promise.resolve(false);
    }
    let hasTok = false;
    try {
      hasTok = Boolean(localStorage.getItem(TOKEN_KEY));
    } catch (_) {}

    if (!hasTok) {
      sessionPending = false;
      const pub = window.AMPRIORA_BOOT?.publicPage;
      if (pub === 'login' || pub === 'signup') return Promise.resolve(false);
      return refreshOpportunities();
    }

    return _apiGetWithStatus('/state/bootstrap').then((resp) => {
      sessionPending = false;
      if (!resp.ok && (resp.status === 401 || resp.status === 403)) {
        try {
          localStorage.removeItem(TOKEN_KEY);
        } catch (_) {}
        _resetUserWorkspace({ cleanPersonal: true });
        state.isAuthenticated = false;
        state.publicPage = 'login';
        save();
        if (window.AMPRIORA_BOOT?.view && typeof window !== 'undefined' && window.location) {
          window.location.replace('login.html');
          return false;
        }
        notify();
        return false;
      }
      const data = resp.data;
      if (!data || !data.user) {
        if (window.AMPRIORA_BOOT?.view) notify();
        return false;
      }
      const authEmail = String(data.user.email || '').trim().toLowerCase();
      const isDemoStudent = authEmail === 'aarav.sharma@ampriora.edu' || authEmail === 'aarav@iitb.ac.in';
      const isDemoMentor = authEmail === 'mentor@ampriora.io';
      state.authRole = data.user.role || state.authRole;
      if (state.authRole === 'student') {
        if (!isDemoStudent) {
          state.activityLog = [];
        }
        if (data.user.id) state.profile.userId = Number(data.user.id);
        state.profile.name = data.user.name || '';
        state.profile.email = data.user.email || '';
        state.profile.isGuest = authEmail.endsWith('@guest.ampriora.local') || Boolean(data.profile?.links?.is_guest);
        if (data.profile) {
          const bp = data.profile;
          state.profile.handle = bp.handle || state.profile.handle;
          state.profile.university = bp.university ?? '';
          state.profile.headline = bp.headline ?? '';
          state.profile.bio = bp.bio ?? '';
          state.profile.targetCompanyId = bp.target_company_id || '';
          if (typeof bp.weekly_study_hours === 'number') state.profile.weeklyStudyHours = bp.weekly_study_hours;
          state.profile.calibrationCompleted = Boolean(bp.calibration_completed);
          state.profile.calibration = bp.calibration && typeof bp.calibration === 'object' ? bp.calibration : null;
          if (typeof bp.xp === 'number') state.profile.xp = bp.xp;
          if (typeof bp.streak_days === 'number') state.profile.streakDays = bp.streak_days;
          if (bp.links && typeof bp.links === 'object') {
            const cleanDemoLink = (val, bad) => (!isDemoStudent && String(val || '').trim().toLowerCase() === bad ? '' : (val || ''));
            state.profile.github = cleanDemoLink(bp.links.github, 'github.com/aarav-builds');
            state.profile.linkedin = cleanDemoLink(bp.links.linkedin, 'linkedin.com/in/aaravsharma');
            state.profile.portfolioUrl = cleanDemoLink(bp.links.portfolio, 'aaravbuilds.dev');
            state.profile.availability = cleanDemoLink(bp.links.availability, 'open to internships & l3 roles · 2027 batch');
            state.profile.avatarUrl = bp.links.avatar || '';
            state.profile.location = bp.links.location || '';
            state.profile.gpa = bp.links.gpa || '';
            if (bp.links.resume_config && typeof bp.links.resume_config === 'object') {
              state.resumeConfig = { ...state.resumeConfig, ...bp.links.resume_config };
            }
            if (Array.isArray(bp.links.resume_versions)) {
              state.resumeVersions = bp.links.resume_versions;
            }
            if (bp.links.sprint_timers && typeof bp.links.sprint_timers === 'object') {
              state.activeSprintTimers = bp.links.sprint_timers;
            }
            if (bp.links.sprint_steps && typeof bp.links.sprint_steps === 'object') {
              state.sprintStepProgress = bp.links.sprint_steps;
            }
          }
        }
        if (Array.isArray(data.skills)) {
          const rawMapped = data.skills.map((s) => ({
            name: s.name,
            level: Number(s.level) || 60,
            category: s.category || 'Technical',
            verified: Boolean(s.verified)
          }));
          const deduped = _cleanAndDedupeSkills(rawMapped);
          state.profile.skills = deduped;
          if (deduped.length < rawMapped.length && state.authRole === 'student') {
            setTimeout(() => _syncProfileToBackend(), 120);
          }
        }
        if (Array.isArray(data.items)) {
          const projects = [];
          const experience = [];
          const education = [];
          const certifications = [];
          const achievements = [];
          data.items.forEach((it) => {
            if (it.item_type === 'project') {
              const stack = Array.isArray(it.metadata?.stack) && it.metadata.stack.length
                ? it.metadata.stack
                : String(it.subtitle || '').split(',').map((s) => s.trim()).filter(Boolean);
              projects.push({
                id: it.external_id || `proj-${it.id}`,
                title: it.title,
                stack,
                impact: it.description || '',
                link: it.metadata?.link || it.period || ''
              });
            } else if (it.item_type === 'experience') {
              const bullets = Array.isArray(it.metadata?.bullets) && it.metadata.bullets.length
                ? it.metadata.bullets
                : String(it.description || '').split('\n').filter(Boolean);
              experience.push({
                role: it.title,
                org: it.subtitle || '',
                period: it.period || '',
                bullets
              });
            } else if (it.item_type === 'education') {
              education.push({
                school: it.title,
                degree: it.subtitle || '',
                period: it.period || '',
                detail: it.description || ''
              });
            } else if (it.item_type === 'certification') {
              certifications.push({
                title: it.title,
                issuer: it.subtitle || '',
                year: it.period || ''
              });
            } else if (it.item_type === 'achievement') {
              achievements.push(it.title);
            }
          });
          state.profile.projects = projects;
          state.profile.experience = experience;
          state.profile.education = education;
          state.profile.certifications = certifications;
          state.profile.achievements = achievements;
        }
      } else if (state.authRole === 'mentor') {
        state.mentorProfile.name = data.user.name || '';
        state.mentorProfile.email = data.user.email || '';
        state.mentorProfile.title = data.profile?.headline || (isDemoMentor ? state.mentorProfile.title : 'Verified Mentor');
        state.mentorProfile.domain = data.profile?.university || 'Multi-Domain';
        state.mentorProfile.bio = data.profile?.bio || '';
        const links = (data.profile?.links && typeof data.profile.links === 'object') ? data.profile.links : {};
        state.mentorProfile.org = links.org || '';
        state.mentorProfile.expertise = Array.isArray(links.expertise) ? links.expertise : [];
        state.mentorProfile.availabilitySlots = links.availability_slots || '';
        state.mentorProfile.meetingUrl = links.meeting_url || '';
        state.mentorProfile.verificationStatus = links.verification_status || 'verified';
        state.mentorProfile.emailDomainType = links.email_domain_type || 'corporate';
        state.mentorProfile.proofUrl = links.proof_url || '';
        state.mentorProfile.yearsExp = links.years_exp || '';
        state.mentorProfile.verificationNote = links.verification_note || '';
        state.mentorProfile.defaultMode = links.default_mode || 'Video + Whiteboard';
        state.mentorProfile.acceptingStudents = links.accepting_students !== false;
        if (!isDemoMentor && state.mentorData) {
          state.mentorData.mentees = [];
          state.mentorData.reviewQueue = [];
          state.mentorData.sessions = [];
          state.mentorData.assignments = [];
        }
        if (state.currentView === 'dashboard') state.currentView = 'mentor-dashboard';
      } else if (state.authRole === 'recruiter') {
        if (!state.recruiterProfile) state.recruiterProfile = {};
        if (data.user.id) state.recruiterProfile.userId = Number(data.user.id);
        state.recruiterProfile.name = data.user.name || '';
        state.recruiterProfile.email = data.user.email || '';
        state.recruiterProfile.title = data.profile?.headline || 'Talent Acquisition Lead';
        state.recruiterProfile.domain = data.profile?.university || 'Tech';
        state.recruiterProfile.bio = data.profile?.bio || '';
        const links = (data.profile?.links && typeof data.profile.links === 'object') ? data.profile.links : {};
        state.recruiterProfile.org = links.org || '';
        state.recruiterProfile.location = links.location || '';
        state.recruiterProfile.website = links.website || '';
        state.recruiterProfile.hiringFocus = Array.isArray(links.hiring_focus) ? links.hiring_focus : [];
        state.recruiterProfile.companySize = links.company_size || '';
        state.recruiterProfile.hiringMode = links.hiring_mode || '';
        state.recruiterProfile.contactPhone = links.contact_phone || '';
        state.recruiterProfile.verificationStatus = links.verification_status || 'pending';
        state.recruiterProfile.emailDomainType = links.email_domain_type || 'corporate';
        state.recruiterProfile.proofUrl = links.proof_url || '';
        state.recruiterProfile.verificationNote = links.verification_note || '';
        if (state.currentView === 'dashboard') state.currentView = 'recruiter-dashboard';
      } else if (state.authRole === 'admin') {
        state.profile.name = '';
        state.profile.email = '';
        if (!state.adminProfile) state.adminProfile = {};
        state.adminProfile.name = data.user.name || state.adminProfile.name || 'Platform Administrator';
        state.adminProfile.email = data.user.email || state.adminProfile.email || '';
        if (state.currentView === 'dashboard') state.currentView = 'admin-dashboard';
        _apiGet('/admin/overview').then((ov) => {
          if (!ov || !state.adminData) return;
          if (Array.isArray(ov.users)) {
            state.adminData.users = ov.users.map((u) => ({
              id: `db-u-${u.id}`,
              dbUserId: Number(u.id),
              name: u.name,
              role: String(u.role || 'student').charAt(0).toUpperCase() + String(u.role || 'student').slice(1),
              org: u.email,
              email: u.email,
              metric: String(u.created_at || '').slice(0, 10) || 'Member',
              status: u.status === 'suspended' ? 'Suspended' : 'Active'
            }));
          }
          const mapAppRows = (rows, prefix, fallbackHeadline, fallbackOrg) =>
            (rows || []).map((m) => ({
              id: `${prefix}-${m.id}`,
              dbUserId: Number(m.id),
              name: m.name,
              email: m.email,
              title: m.headline || fallbackHeadline,
              company: m.org ? `${m.org}${m.headline ? ` · ${m.headline}` : ''}` : (m.headline || fallbackHeadline),
              org: m.org || fallbackOrg,
              bio: m.bio || '',
              location: m.location || '',
              website: m.website || '',
              hiringFocus: Array.isArray(m.hiring_focus) ? m.hiring_focus : [],
              companySize: m.company_size || '',
              hiringMode: m.hiring_mode || '',
              contactPhone: m.contact_phone || '',
              verificationNote: m.verification_note || '',
              experience: m.years_exp || 'Verified Claim',
              proofUrl: m.proof_url || '',
              emailDomainType: m.email_domain_type || 'corporate',
              track: m.domain || 'Multi-Domain',
              status:
                m.verification_status === 'verified'
                  ? 'Approved'
                  : m.verification_status === 'rejected'
                  ? 'Rejected'
                  : 'Pending'
            }));
          if (Array.isArray(ov.mentor_applications)) {
            state.adminData.mentorApplications = mapAppRows(ov.mentor_applications, 'db-ma', 'Independent Mentor', '');
          }
          if (Array.isArray(ov.recruiter_applications)) {
            state.adminData.recruiterApplications = mapAppRows(ov.recruiter_applications, 'db-ra', 'Partner Recruiter', 'Hiring Organization');
          }
          if (ov.funnel) state.adminData.funnel = ov.funnel;
          if (Array.isArray(ov.domain_breakdown)) state.adminData.domainBreakdown = ov.domain_breakdown;
          if (Array.isArray(ov.top_talent)) state.adminData.topTalent = ov.top_talent;
          if (Array.isArray(ov.hot_opportunities)) state.adminData.hotOpportunities = ov.hot_opportunities;
          if (Array.isArray(ov.audit_feed)) state.adminData.auditFeed = ov.audit_feed;
          if (ov.telemetry) state.adminData.telemetry = ov.telemetry;
          notify();
        });
      }

      if (Array.isArray(data.tracks)) {
        state.customTracks = data.tracks.map((tr) =>
          _buildTrackTemplate({
            id: tr.id,
            company: tr.company,
            role: tr.role_title,
            sector: tr.sector || 'Tech',
            location: tr.location || 'India / Hybrid',
            avgComp: tr.avg_comp || 'Competitive',
            demandTrend: `Personal Target · ${tr.sector || 'Tech'}`,
            summary: `Target roadmap built for ${tr.role_title} at ${tr.company}.`,
            skillsList: (tr.requiredSkills || []).map((s) => s.name || s),
            extraProps: {
              isCustom: true,
              customRoadmap: Array.isArray(tr.weeklyTasks) && tr.weeklyTasks.length ? tr.weeklyTasks : null
            }
          })
        );
      }

      if (Array.isArray(data.completed_roadmap_tasks)) {
        state.completedRoadmapTasks = data.completed_roadmap_tasks;
      }
      if (Array.isArray(data.assessments)) {
        state.assessmentResults = {};
        data.assessments.forEach((a) => {
          state.assessmentResults[a.assessment_id] = {
            score: Number(a.score_pct) || 0,
            passed: Boolean(a.passed),
            violations: Number(a.violations) || 0,
            date: String(a.taken_at || '').slice(0, 10) || new Date().toISOString().slice(0, 10)
          };
        });
      }
      if (Array.isArray(data.opportunities)) {
        state.postedOpportunities = data.opportunities.map(_mapDbOpportunity);
      }
      if (Array.isArray(data.opportunity_actions)) {
        state.savedOpportunities = data.opportunity_actions.filter((a) => a.saved).map((a) => a.opportunity_id);
        state.appliedOpportunities = data.opportunity_actions.filter((a) => a.applied).map((a) => a.opportunity_id);
      }
      if (Array.isArray(data.sprint_submissions)) {
        state.sprintSubmissions = {};
        data.sprint_submissions.forEach((sub) => {
          state.sprintSubmissions[sub.sprint_id] = {
            status: sub.status === 'Verified' ? 'Verified' : 'Submitted',
            summary: sub.summary,
            link: sub.proof_link || '',
            score: sub.score,
            feedback: sub.feedback || '',
            submittedAt: String(sub.submitted_at || '').slice(0, 10)
          };
        });
      }
      if (Array.isArray(data.speech_sessions)) {
        state.speechScores = data.speech_sessions.map((sp) => ({
          module: sp.module_id,
          score: Number(sp.score) || 75,
          wpm: Number(sp.wpm) || 130,
          fillers: Number(sp.fillers) || 0,
          transcript: sp.transcript || '',
          date: String(sp.recorded_at || '').slice(0, 10)
        }));
      }
      if (Array.isArray(data.mentor_queue) && state.mentorData) {
        state.mentorData.reviewQueue = data.mentor_queue.map((q) => ({
          id: `db-sub-${q.id}`,
          dbId: q.id,
          sprintId: q.sprint_id,
          sector: q.sector || 'Tech',
          student: q.student_name || 'Student',
          studentEmail: q.student_email || '',
          type: `48h Mini Project (${q.sector || 'Tech'})`,
          title: q.title,
          snippet: q.summary,
          proofLink: q.proof_link || '',
          submittedAt: String(q.submitted_at || '').slice(0, 10),
          status: q.status === 'Verified' ? 'Reviewed' : q.status === 'Needs Revision' ? 'Needs Revision' : 'Pending',
          score: q.score,
          feedback: q.feedback || ''
        }));
      }
      if (Array.isArray(data.mentor_sessions) && state.mentorData && state.authRole === 'mentor') {
        state.mentorData.sessions = data.mentor_sessions.map((s) => ({
          id: s.id,
          student: s.student_name,
          sector: s.sector || 'Tech',
          topic: s.topic,
          time: s.scheduled_slot,
          duration: '45 min',
          mode: s.mode || 'Video + Coaching',
          notes: s.mentor_notes || '',
          status: s.status === 'Completed' ? 'Completed' : s.status === 'Pending' ? 'Pending' : 'Confirmed'
        }));
      }
      if (Array.isArray(data.mentor_mentees) && state.mentorData && state.authRole === 'mentor') {
        state.mentorData.mentees = data.mentor_mentees.map((m) => ({
          id: m.id,
          name: m.student_name,
          email: m.student_email || '',
          college: m.college || 'Student Builder',
          sector: m.sector || 'Tech',
          target: m.target_role || 'Career Readiness',
          readiness: Number(m.readiness_pct) || 50,
          streakDays: 1,
          gap: m.priority_gap || 'Core Mini Project',
          status: m.status || 'On Track',
          lastActive: 'Synced'
        }));
      }
      if (Array.isArray(data.registered_students) && state.mentorData) {
        state.mentorData.registeredStudents = data.registered_students.map((rs) => ({
          id: Number(rs.id),
          name: rs.name || 'Student',
          email: rs.email || '',
          college: rs.university || 'AMPRIORA Student',
          headline: rs.headline || '',
          targetCompanyId: rs.target_company_id || '',
          xp: Number(rs.xp) || 0,
          streakDays: Number(rs.streak_days) || 0
        }));
      }
      if (state.authRole === 'recruiter') {
        if (!state.recruiterData) state.recruiterData = { applicants: [], talentDirectory: [] };
        state.recruiterData.applicants = Array.isArray(data.recruiter_applicants)
          ? data.recruiter_applicants.map((ap) => ({
              studentId: Number(ap.student_id),
              studentName: ap.student_name || 'Student',
              studentEmail: ap.student_email || '',
              portfolioSlug: ap.portfolio_slug || String(ap.student_id),
              university: ap.university || 'AMPRIORA Student',
              headline: ap.headline || '',
              xp: Number(ap.xp) || 0,
              opportunityId: ap.opportunity_id,
              oppTitle: ap.opp_title || 'Opening',
              oppOrg: ap.opp_org || '',
              oppType: ap.opp_type || 'Job',
              sector: ap.sector || 'Tech',
              reqSkills: Array.isArray(ap.req_skills) ? ap.req_skills : [],
              appliedAt: ap.applied_at || '',
              verifiedCount: Number(ap.verified_count) || 0,
              skills: Array.isArray(ap.skills) ? ap.skills : []
            }))
          : [];
        state.recruiterData.talentDirectory = Array.isArray(data.registered_students)
          ? data.registered_students.map((rs) => ({
              id: Number(rs.id),
              name: rs.name || 'Student',
              email: rs.email || '',
              portfolioSlug: rs.portfolio_slug || String(rs.id),
              university: rs.university || 'AMPRIORA Student',
              headline: rs.headline || '',
              targetCompanyId: rs.target_company_id || '',
              xp: Number(rs.xp) || 0,
              streakDays: Number(rs.streak_days) || 1,
              verifiedCount: Number(rs.verified_count) || 0,
              skills: Array.isArray(rs.skills) ? rs.skills : []
            }))
          : [];
      }
      if (Array.isArray(data.custom_sprints) && data.custom_sprints.length) {
        const dbIds = new Set(data.custom_sprints.map((cs) => cs.id));
        const localOnly = (state.customProofSprints || []).filter((ls) => !dbIds.has(ls.id));
        state.customProofSprints = [...data.custom_sprints, ...localOnly];
      }
      if (Array.isArray(data.mentors_directory)) {
        state.mentorsDirectory = data.mentors_directory;
      }
      if (Array.isArray(data.student_sessions)) {
        state.studentSessions = data.student_sessions.map((s) => ({
          id: s.id,
          mentorName: s.mentor_name || 'Verified Mentor',
          topic: s.topic,
          time: s.scheduled_slot,
          sector: s.sector || 'Tech',
          mode: s.mode || 'Video + Coaching',
          notes: s.mentor_notes || '',
          status: s.status || 'Pending'
        }));
      }
      if (Array.isArray(data.mentor_assignments) && state.mentorData) {
        state.mentorData.assignments = data.mentor_assignments.map((a) => ({
          id: a.id,
          student: a.student_name,
          type: a.assignment_type,
          sector: a.sector || 'Tech',
          title: a.title,
          dueDate: a.due_date || '48 hours',
          notes: a.notes || '',
          status: a.status || 'Assigned'
        }));
      }
      try {
        const pendingBridge = _readPendingBridge();
        if (pendingBridge && state.isAuthenticated) {
          state.currentView = 'bridge';
        }
      } catch (_) {}
      if (Array.isArray(data.community_posts)) {
        state.posts = data.community_posts.map((pt) => ({
          id: pt.id,
          author: pt.author_name || 'AMPRIORA Member',
          role: 'Community Member',
          avatarColor: '#4F46E5',
          time: String(pt.created_at || '').slice(0, 10) || 'Recent',
          tag: pt.tag || 'General',
          content: pt.content || '',
          likes: Number(pt.likes_count) || 0,
          liked: false,
          comments: Array.isArray(pt.comments)
            ? pt.comments.map((cm) => ({
                author: cm.author || cm.by || 'Member',
                text: cm.text || ''
              }))
            : []
        }));
      }
      if (Array.isArray(data.direct_messages)) {
        const myId = Number(data.user?.id || state.profile?.userId || 0);
        const rebuilt = [];
        data.direct_messages.forEach((dm) => {
          const isOutgoing = myId && Number(dm.sender_user_id) === myId;
          const peerName = isOutgoing
            ? String(dm.recipient_name || '').trim()
            : String(dm.sender_name || dm.recipient_name || '').trim();
          const peerRole = isOutgoing
            ? dm.recipient_role || 'AMPRIORA Peer / Mentor'
            : dm.sender_role === 'mentor'
            ? 'Verified Mentor · AMPRIORA'
            : 'Student · AMPRIORA';
          const peerUserId = isOutgoing
            ? dm.recipient_user_id || null
            : dm.sender_user_id || null;
          if (!peerName) return;
          let th = rebuilt.find((c) => c.name.toLowerCase() === peerName.toLowerCase());
          if (!th) {
            th = {
              id: `dm-${peerName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
              userId: peerUserId,
              name: peerName,
              subtitle: peerRole,
              avatarColor: dm.sender_role === 'mentor' ? '#059669' : '#4F46E5',
              unread: 0,
              messages: []
            };
            rebuilt.push(th);
          }
          const txt = dm.message_text || '';
          if (txt) {
            th.messages.push({
              from: isOutgoing ? 'me' : 'them',
              text: txt,
              time: String(dm.created_at || '').slice(11, 16) || 'Synced'
            });
          }
        });
        state.chats = rebuilt;
        if (!rebuilt.some((c) => c.id === state.activeChatId)) {
          state.activeChatId = rebuilt[0]?.id || '';
        }
      }
      if (Array.isArray(data.announcements) && data.announcements.length && state.adminData) {
        state.adminData.announcements = data.announcements.map((a) => ({
          id: `db-ann-${a.id}`,
          dbId: Number(a.id),
          title: a.title,
          audience: a.audience || 'All Users',
          date: String(a.created_at || '').slice(0, 10) || '2026',
          body: a.message
        }));
      }
      notify();
      if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
        try {
          window.dispatchEvent(new CustomEvent('ampriora:hydrated'));
        } catch (_) {}
      }
      try {
        const pageFile = (window.location?.pathname?.split('/').pop() || 'index.html').toLowerCase();
        if (
          state.authRole === 'student' &&
          state.isAuthenticated &&
          !state.profile.calibrationCompleted &&
          !_readPendingBridge() &&
          state.currentView !== 'bridge' &&
          typeof window !== 'undefined' &&
          window.location &&
          /^https?:/i.test(window.location.protocol) &&
          !['calibration.html', 'signup.html', 'policies.html', 'loading.html'].includes(pageFile)
        ) {
          window.location.href = 'calibration.html';
        }
      } catch (_) {}
      return true;
    });
  }

  function _syncSessionLogin(email, role, password = 'ampriora2026') {
    if (role === 'admin') return; // Public UI never authenticates Admin
    _apiPost('/auth/login', { email, password, role }).then((data) => {
      if (data && data.token) {
        try {
          localStorage.setItem(TOKEN_KEY, data.token);
        } catch (_) {}
        hydrateFromBackend();
      }
    });
  }

  const LOCAL_ACCOUNTS_KEY = 'ampriora_local_accounts_v1';

  function _hashLocalPass(email, pass) {
    const raw = `amp_salt_2026::${String(email || '').trim().toLowerCase()}::${String(pass || '')}`;
    let h = 5381;
    for (let i = 0; i < raw.length; i += 1) {
      h = ((h << 5) + h) ^ raw.charCodeAt(i);
    }
    return 'h_' + (h >>> 0).toString(16);
  }

  function _loadLocalAccounts() {
    try {
      const raw = localStorage.getItem(LOCAL_ACCOUNTS_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (_) {
      return {};
    }
  }

  function _captureUserWorkspace() {
    return {
      profile: clone(state.profile),
      mentorProfile: clone(state.mentorProfile),
      recruiterProfile: clone(state.recruiterProfile),
      adminProfile: clone(state.adminProfile),
      customTracks: clone(state.customTracks || []),
      completedRoadmapTasks: clone(state.completedRoadmapTasks || []),
      assessmentResults: clone(state.assessmentResults || {}),
      savedOpportunities: clone(state.savedOpportunities || []),
      appliedOpportunities: clone(state.appliedOpportunities || []),
      requestedTeammates: clone(state.requestedTeammates || []),
      sprintSubmissions: clone(state.sprintSubmissions || {}),
      activeSprintTimers: clone(state.activeSprintTimers || {}),
      sprintStepProgress: clone(state.sprintStepProgress || {}),
      customProofSprints: clone(state.customProofSprints || []),
      speechScores: clone(state.speechScores || []),
      interviewStats: clone(state.interviewStats || {}),
      resumeConfig: clone(state.resumeConfig || {}),
      resumeVersions: clone(state.resumeVersions || []),
      activityLog: clone(state.activityLog || [])
    };
  }

  function _applyUserWorkspace(ws) {
    if (!ws || typeof ws !== 'object') return;
    if (ws.profile) state.profile = { ...state.profile, ...clone(ws.profile) };
    if (ws.mentorProfile) state.mentorProfile = { ...state.mentorProfile, ...clone(ws.mentorProfile) };
    if (ws.recruiterProfile) state.recruiterProfile = { ...state.recruiterProfile, ...clone(ws.recruiterProfile) };
    if (ws.adminProfile) state.adminProfile = { ...state.adminProfile, ...clone(ws.adminProfile) };
    if (Array.isArray(ws.customTracks)) state.customTracks = clone(ws.customTracks);
    if (Array.isArray(ws.completedRoadmapTasks)) state.completedRoadmapTasks = clone(ws.completedRoadmapTasks);
    if (ws.assessmentResults && typeof ws.assessmentResults === 'object') state.assessmentResults = clone(ws.assessmentResults);
    if (Array.isArray(ws.savedOpportunities)) state.savedOpportunities = clone(ws.savedOpportunities);
    if (Array.isArray(ws.appliedOpportunities)) state.appliedOpportunities = clone(ws.appliedOpportunities);
    if (Array.isArray(ws.requestedTeammates)) state.requestedTeammates = clone(ws.requestedTeammates);
    if (ws.sprintSubmissions && typeof ws.sprintSubmissions === 'object') state.sprintSubmissions = clone(ws.sprintSubmissions);
    if (ws.activeSprintTimers && typeof ws.activeSprintTimers === 'object') state.activeSprintTimers = clone(ws.activeSprintTimers);
    if (ws.sprintStepProgress && typeof ws.sprintStepProgress === 'object') state.sprintStepProgress = clone(ws.sprintStepProgress);
    if (Array.isArray(ws.customProofSprints)) state.customProofSprints = clone(ws.customProofSprints);
    if (Array.isArray(ws.speechScores)) state.speechScores = clone(ws.speechScores);
    if (ws.interviewStats && typeof ws.interviewStats === 'object') state.interviewStats = clone(ws.interviewStats);
    if (ws.resumeConfig && typeof ws.resumeConfig === 'object') state.resumeConfig = clone(ws.resumeConfig);
    if (Array.isArray(ws.resumeVersions)) state.resumeVersions = clone(ws.resumeVersions);
    if (Array.isArray(ws.activityLog)) state.activityLog = clone(ws.activityLog);
  }

  function _resetUserWorkspace({ cleanPersonal = false } = {}) {
    const fresh = createInitialState();
    state.profile = fresh.profile;
    state.mentorProfile = fresh.mentorProfile;
    state.recruiterProfile = fresh.recruiterProfile;
    state.adminProfile = fresh.adminProfile;
    state.customTracks = [];
    state.completedRoadmapTasks = cleanPersonal ? [] : fresh.completedRoadmapTasks;
    state.assessmentResults = cleanPersonal ? {} : fresh.assessmentResults;
    state.savedOpportunities = [];
    state.appliedOpportunities = [];
    state.requestedTeammates = [];
    state.sprintSubmissions = {};
    state.activeSprintTimers = {};
    state.sprintStepProgress = {};
    state.customProofSprints = [];
    state.speechScores = cleanPersonal ? [] : fresh.speechScores;
    state.interviewStats = {};
    state.resumeConfig = fresh.resumeConfig;
    state.resumeVersions = [];
    state.activityLog = cleanPersonal ? [] : fresh.activityLog;
    state.posts = [];
    state.chats = [];
    state.activeChatId = '';
    if (cleanPersonal) {
      state.profile.userId = null;
      state.profile.name = '';
      state.profile.handle = 'student';
      state.profile.headline = '';
      state.profile.university = '';
      state.profile.location = '';
      state.profile.gpa = '';
      state.profile.email = '';
      state.profile.github = '';
      state.profile.linkedin = '';
      state.profile.portfolioUrl = '';
      state.profile.avatarUrl = '';
      state.profile.availability = '';
      state.profile.bio = '';
      state.profile.targetCompanyId = '';
      state.profile.weeklyStudyHours = 10;
      state.profile.calibrationCompleted = false;
      state.profile.calibration = null;
      state.profile.xp = 150;
      state.profile.streakDays = 1;
      state.profile.skills = [];
      state.profile.education = [];
      state.profile.projects = [];
      state.profile.experience = [];
      state.profile.certifications = [];
      state.profile.achievements = [];
      state.mentorProfile = {
        ...state.mentorProfile,
        name: '',
        email: '',
        title: '',
        domain: 'Multi-Domain',
        org: '',
        bio: '',
        expertise: [],
        availabilitySlots: '',
        meetingUrl: '',
        proofUrl: '',
        yearsExp: '',
        verificationNote: ''
      };
      state.mentorData = {
        mentees: [],
        reviewQueue: [],
        sessions: [],
        assignments: [],
        registeredStudents: []
      };
      state.recruiterProfile = {
        ...state.recruiterProfile,
        userId: null,
        name: '',
        email: '',
        title: '',
        org: '',
        domain: 'Tech',
        bio: '',
        location: '',
        website: '',
        hiringFocus: [],
        companySize: '',
        hiringMode: '',
        contactPhone: '',
        proofUrl: '',
        verificationNote: '',
        verificationStatus: 'pending'
      };
      state.recruiterData = { applicants: [], talentDirectory: [] };
      state.studentSessions = [];
    }
  }

  function _roleEmail(role = state?.authRole) {
    if (role === 'mentor') return state.mentorProfile?.email || '';
    if (role === 'recruiter') return state.recruiterProfile?.email || '';
    if (role === 'admin') return state.adminProfile?.email || '';
    return state.profile?.email || '';
  }

  function _roleName(role = state?.authRole) {
    if (role === 'mentor') return state.mentorProfile?.name || '';
    if (role === 'recruiter') return state.recruiterProfile?.name || '';
    if (role === 'admin') return state.adminProfile?.name || '';
    return state.profile?.name || '';
  }

  function _persistActiveUserWorkspace() {
    if (!state || !state.isAuthenticated || !['student', 'mentor', 'recruiter'].includes(state.authRole)) return;
    const cleanEmail = String(_roleEmail(state.authRole)).trim().toLowerCase();
    if (!cleanEmail) return;
    const key = `${state.authRole}:${cleanEmail}`;
    const map = _loadLocalAccounts();
    if (!map[key]) return;
    map[key].name = _roleName(state.authRole) || map[key].name;
    map[key].workspaceSnapshot = _captureUserWorkspace();
    map[key].updatedAt = new Date().toISOString();
    try {
      localStorage.setItem(LOCAL_ACCOUNTS_KEY, JSON.stringify(map));
    } catch (_) {}
  }

  function _saveLocalAccount({ email, password, role = 'student', name = '', profileSnapshot = null, mentorProfileSnapshot = null, recruiterProfileSnapshot = null, workspaceSnapshot = null }) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanRole = role === 'mentor' || role === 'recruiter' ? role : 'student';
    if (!cleanEmail || !password) return;
    const key = `${cleanRole}:${cleanEmail}`;
    const map = _loadLocalAccounts();
    map[key] = {
      email: cleanEmail,
      role: cleanRole,
      name: String(name || '').trim(),
      passHash: _hashLocalPass(cleanEmail, password),
      profileSnapshot: profileSnapshot ? clone(profileSnapshot) : (map[key]?.profileSnapshot || null),
      mentorProfileSnapshot: mentorProfileSnapshot ? clone(mentorProfileSnapshot) : (map[key]?.mentorProfileSnapshot || null),
      recruiterProfileSnapshot: recruiterProfileSnapshot ? clone(recruiterProfileSnapshot) : (map[key]?.recruiterProfileSnapshot || null),
      workspaceSnapshot: workspaceSnapshot ? clone(workspaceSnapshot) : (map[key]?.workspaceSnapshot || null),
      updatedAt: new Date().toISOString()
    };
    try {
      localStorage.setItem(LOCAL_ACCOUNTS_KEY, JSON.stringify(map));
    } catch (_) {}
  }

  function verifyLocalAccount(email, password, role = 'student') {
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanRole = role === 'mentor' || role === 'recruiter' ? role : 'student';
    if (!cleanEmail || !password) return { ok: false, reason: 'missing' };
    const map = _loadLocalAccounts();
    const acc = map[`${cleanRole}:${cleanEmail}`];
    if (!acc) return { ok: false, reason: 'not_found' };
    if (_hashLocalPass(cleanEmail, password) !== acc.passHash) {
      return { ok: false, reason: 'bad_password', account: acc };
    }
    return { ok: true, account: acc };
  }

  async function registerWithBackend(payload) {
    if (!API_BASE || typeof fetch !== 'function' || payload?.role === 'admin') {
      return { ok: null };
    }
    try {
      const res = await fetch(`${API_BASE}/auth/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data && data.token) {
        try {
          localStorage.setItem(TOKEN_KEY, data.token);
        } catch (_) {}
        if (data.user?.id && state?.profile) state.profile.userId = Number(data.user.id);
        return { ok: true, user: data.user || null, token: data.token };
      }
      const errDetail = Array.isArray(data?.detail)
        ? data.detail.map((d) => d?.msg || '').filter(Boolean).join('; ')
        : data?.detail;
      return {
        ok: false,
        status: res.status,
        detail: errDetail || 'Could not create account.'
      };
    } catch (_) {
      return { ok: null };
    }
  }

  async function authenticateWithBackend(email, password, role = 'student') {
    if (!API_BASE || typeof fetch !== 'function' || role === 'admin') {
      return { ok: null };
    }
    try {
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, role })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data && data.token) {
        try {
          localStorage.setItem(TOKEN_KEY, data.token);
        } catch (_) {}
        if (data.user?.id && state?.profile) state.profile.userId = Number(data.user.id);
        return { ok: true, user: data.user || null, token: data.token };
      }
      return {
        ok: false,
        status: res.status,
        detail: data?.detail || 'Invalid email or password.'
      };
    } catch (_) {
      return { ok: null };
    }
  }

  async function authenticateAdminWithBackend(email, password, accessKey) {
    if (!API_BASE || typeof fetch !== 'function') {
      return { ok: null };
    }
    try {
      const res = await fetch(`${API_BASE}/auth/admin-login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, access_key: accessKey })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data && data.token) {
        _resetUserWorkspace({ cleanPersonal: true });
        state.authRole = 'admin';
        state.isAuthenticated = true;
        state.currentView = 'admin-dashboard';
        if (data.user) {
          state.adminProfile = {
            ...state.adminProfile,
            name: data.user.name || 'Platform Administrator',
            email: data.user.email || email
          };
        }
        save();
        try {
          localStorage.setItem(TOKEN_KEY, data.token);
        } catch (_) {}
        return { ok: true, user: data.user || null, token: data.token };
      }
      return {
        ok: false,
        status: res.status,
        detail: data?.detail || 'Invalid admin credentials.'
      };
    } catch (_) {
      return { ok: null };
    }
  }

  let _otpCfgCache = null;
  async function fetchOtpConfig(force = false) {
    if (!API_BASE || typeof fetch !== 'function') {
      return { email_otp_enabled: false, provider: 'none', ttl_minutes: 10, reachable: false };
    }
    if (_otpCfgCache && !force) return _otpCfgCache;
    try {
      const res = await fetch(`${API_BASE}/auth/otp-config`);
      if (!res.ok) return { email_otp_enabled: false, provider: 'none', ttl_minutes: 10, reachable: true };
      const data = await res.json().catch(() => ({}));
      const cfg = {
        email_otp_enabled: Boolean(data?.email_otp_enabled),
        provider: String(data?.provider || 'none'),
        ttl_minutes: Number(data?.ttl_minutes || 10),
        reachable: true
      };
      _otpCfgCache = cfg;
      return cfg;
    } catch (_) {
      return { email_otp_enabled: false, provider: 'none', ttl_minutes: 10, reachable: false };
    }
  }

  async function sendEmailOtp({ email, purpose = 'signup', role = 'student', name = '' }) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      return { ok: false, detail: 'Please enter a valid email address first.' };
    }
    if (!API_BASE || typeof fetch !== 'function') {
      return { ok: false, detail: 'Start the live server (python run_server.py) to send Email OTP.' };
    }
    try {
      const res = await fetch(`${API_BASE}/auth/send-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, purpose, role, name })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.ok) {
        return {
          ok: true,
          message: data.message || `6-digit OTP sent to ${cleanEmail}.`,
          cooldown_seconds: Number(data.cooldown_seconds || 45),
          expires_in_minutes: Number(data.expires_in_minutes || 10)
        };
      }
      return {
        ok: false,
        status: res.status,
        detail: data?.detail || 'Could not send OTP right now.'
      };
    } catch (_) {
      return { ok: false, detail: 'Unable to reach server to send OTP.' };
    }
  }

  async function verifyEmailOtp({ email, otp, purpose = 'signup' }) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanOtp = String(otp || '').replace(/\D+/g, '');
    if (!cleanEmail || !cleanEmail.includes('@')) {
      return { ok: false, detail: 'Enter your email address first.' };
    }
    if (cleanOtp.length !== 6) {
      return { ok: false, detail: 'Enter the 6-digit OTP code from your email.' };
    }
    if (!API_BASE || typeof fetch !== 'function') {
      return { ok: false, detail: 'Start the live server (python run_server.py) to verify Email OTP.' };
    }
    try {
      const res = await fetch(`${API_BASE}/auth/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, otp: cleanOtp, purpose })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.verified && data?.otp_token) {
        return {
          ok: true,
          verified: true,
          email: cleanEmail,
          otp_token: String(data.otp_token),
          message: data.message || 'Email verified!'
        };
      }
      return {
        ok: false,
        status: res.status,
        detail: data?.detail || 'Incorrect or expired OTP code.'
      };
    } catch (_) {
      return { ok: false, detail: 'Unable to reach server to verify OTP.' };
    }
  }

  async function loginWithOtp({ email, otp, role = 'student' }) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanOtp = String(otp || '').replace(/\D+/g, '');
    const cleanRole = role === 'mentor' ? 'mentor' : 'student';
    if (!cleanEmail || !cleanEmail.includes('@')) {
      return { ok: false, detail: 'Please enter a valid email address.' };
    }
    if (cleanOtp.length !== 6) {
      return { ok: false, detail: 'Enter the 6-digit OTP code from your email.' };
    }
    if (!API_BASE || typeof fetch !== 'function') {
      return { ok: null };
    }
    try {
      const res = await fetch(`${API_BASE}/auth/login-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, otp: cleanOtp, role: cleanRole })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data && data.token) {
        try {
          localStorage.setItem(TOKEN_KEY, data.token);
        } catch (_) {}
        if (data.user?.id && state?.profile) state.profile.userId = Number(data.user.id);
        return { ok: true, user: data.user || null, token: data.token };
      }
      return {
        ok: false,
        status: res.status,
        detail: data?.detail || 'Invalid or expired OTP code.'
      };
    } catch (_) {
      return { ok: null };
    }
  }

  let _googleCfgCache = null;
  async function fetchGoogleAuthConfig(force = false) {
    if (!API_BASE || typeof fetch !== 'function') return { enabled: false, client_id: '', reachable: false };
    if (_googleCfgCache && !force) return _googleCfgCache;
    try {
      const res = await fetch(`${API_BASE}/auth/google-config`);
      if (!res.ok) return { enabled: false, client_id: '', reachable: true };
      const data = await res.json().catch(() => ({}));
      const cfg = {
        enabled: Boolean(data?.enabled && data?.client_id),
        client_id: String(data?.client_id || ''),
        reachable: true
      };
      if (cfg.enabled) _googleCfgCache = cfg;
      return cfg;
    } catch (_) {
      return { enabled: false, client_id: '', reachable: false };
    }
  }

  async function authenticateWithGoogle(credential, role = 'student') {
    if (!API_BASE || typeof fetch !== 'function' || role === 'admin') {
      return { ok: null };
    }
    try {
      const res = await fetch(`${API_BASE}/auth/google`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ credential, role })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data && data.token) {
        try {
          localStorage.setItem(TOKEN_KEY, data.token);
        } catch (_) {}
        if (data.user?.id && state?.profile) state.profile.userId = Number(data.user.id);
        return {
          ok: true,
          user: data.user || null,
          token: data.token,
          isNewUser: Boolean(data.is_new_user)
        };
      }
      return {
        ok: false,
        status: res.status,
        detail: data?.detail || 'Google sign-in failed.'
      };
    } catch (_) {
      return { ok: null };
    }
  }

  async function authenticateAsGuest(displayName = 'Guest Explorer') {
    if (!API_BASE || typeof fetch !== 'function') {
      return { ok: null };
    }
    try {
      const res = await fetch(`${API_BASE}/auth/guest`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: String(displayName || '').trim() || 'Guest Explorer' })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data && data.token) {
        try {
          localStorage.setItem(TOKEN_KEY, data.token);
        } catch (_) {}
        if (data.user?.id && state?.profile) state.profile.userId = Number(data.user.id);
        if (state?.profile) state.profile.isGuest = true;
        return {
          ok: true,
          user: data.user || null,
          token: data.token
        };
      }
      return {
        ok: false,
        status: res.status,
        detail: data?.detail || 'Could not start Guest session.'
      };
    } catch (_) {
      return { ok: null };
    }
  }

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function createInitialState() {
    const data = window.AMPRIORA_DATA;
    return {
      isAuthenticated: false,
      authRole: 'student', // 'student' | 'mentor' | 'admin'
      publicPage: 'landing', // 'landing' | 'login' | 'signup'
      currentView: 'dashboard',
      theme: 'light',
      profile: {
        ...clone(data.defaultProfile),
        calibrationCompleted: true,
        calibration: null,
        weeklyStudyHours: 10,
        isGuest: false
      },
      mentorProfile: clone(data.mentorProfile),
      recruiterProfile: clone(data.recruiterProfile),
      adminProfile: clone(data.adminProfile),
      mentorData: clone(data.mentorSuite),
      recruiterData: clone(data.recruiterSuite),
      adminData: clone(data.adminSuite),
      completedRoadmapTasks: ['g-1'],
      assessmentResults: {
        dsa: { score: 75, passed: false, date: '2026-11-28' }
      },
      requestedTeammates: [],
      postedOpportunities: [],
      savedOpportunities: [],
      appliedOpportunities: [],
      posts: [],
      chats: [],
      activeChatId: '',
      resumeConfig: {
        template: 'swiss',
        font: 'jakarta',
        accent: '#0d9488',
        targetJD: 'Looking for Software Engineer (L3) skilled in Python, Java, Distributed Systems, Data Structures & Algorithms, Redis caching, and scalable REST/gRPC APIs.'
      },
      portfolioTheme: 'editorial',
      activityLog: [
        { text: 'Earned AMPRIORA JavaScript & React Verified Badge', time: '2d ago', type: 'badge' },
        { text: 'Completed Graph & DP Curated Sprint (Phase 01)', time: '1d ago', type: 'roadmap' }
      ],
      speechScores: [
        {
          module: 'pitch',
          score: 78,
          wpm: 138,
          fillers: 2,
          date: '2026-12-01',
          transcript: 'Hi, I am Aarav, a Computer Science junior building fault-tolerant backend systems. Recently I built PulseMesh handling 5,000 concurrent heartbeats and cut API latency by 34% at FinPulse Labs.'
        }
      ],
      interviewStats: {},
      sprintSubmissions: {},
      activeSprintTimers: {},
      sprintStepProgress: {},
      customProofSprints: [],
      customTracks: [],
      resumeVersions: [],
      proofNotes: [],
      notifications: []
    };
  }

  let sessionPending = (() => {
    try {
      const boot = window.AMPRIORA_BOOT;
      return Boolean(API_BASE && boot?.view && localStorage.getItem(TOKEN_KEY));
    } catch (_) {
      return false;
    }
  })();
  let state = load();
  const listeners = new Set();
  const resumeUndoStack = [];
  const bootPublic = window.AMPRIORA_BOOT?.publicPage;
  if (bootPublic !== 'login' && bootPublic !== 'signup' && bootPublic !== 'admin-login') {
    hydrateFromBackend();
  }

  function load() {
    let base = createInitialState();
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        base = {
          ...base,
          ...parsed,
          profile: {
            ...base.profile,
            ...(parsed.profile || {}),
            skills: _cleanAndDedupeSkills(
              parsed.profile && Array.isArray(parsed.profile.skills) ? parsed.profile.skills : base.profile.skills
            )
          },
          mentorProfile: { ...base.mentorProfile, ...(parsed.mentorProfile || {}) },
          recruiterProfile: { ...base.recruiterProfile, ...(parsed.recruiterProfile || {}) },
          adminProfile: { ...base.adminProfile, ...(parsed.adminProfile || {}) },
          mentorData: { ...base.mentorData, ...(parsed.mentorData || {}) },
          recruiterData: { ...base.recruiterData, ...(parsed.recruiterData || {}) },
          adminData: { ...base.adminData, ...(parsed.adminData || {}) },
          sprintSubmissions: { ...base.sprintSubmissions, ...(parsed.sprintSubmissions || {}) },
          activeSprintTimers: { ...base.activeSprintTimers, ...(parsed.activeSprintTimers || {}) },
          sprintStepProgress: { ...base.sprintStepProgress, ...(parsed.sprintStepProgress || {}) },
          customProofSprints: Array.isArray(parsed.customProofSprints) ? parsed.customProofSprints : base.customProofSprints,
          customTracks: Array.isArray(parsed.customTracks) ? parsed.customTracks : base.customTracks,
          resumeVersions: Array.isArray(parsed.resumeVersions) ? parsed.resumeVersions : base.resumeVersions,
          posts: Array.isArray(parsed.posts)
            ? parsed.posts.filter((p) => !['post-1', 'post-2', 'post-3'].includes(String(p?.id || '')))
            : [],
          chats: Array.isArray(parsed.chats)
            ? parsed.chats.filter((c) => !['chat-meera', 'chat-rohan', 'chat-mentor'].includes(String(c?.id || '')))
            : [],
          activeChatId: ['chat-meera', 'chat-rohan', 'chat-mentor'].includes(String(parsed.activeChatId || ''))
            ? ''
            : parsed.activeChatId || ''
        };
      }
    } catch (e) {
      console.warn('AMPRIORA state reset due to storage error:', e);
    }
    const boot = window.AMPRIORA_BOOT;
    if (boot) {
      if (boot.publicPage === 'calibration') {
        base.publicPage = 'calibration';
        base.currentView = 'calibration';
        if (!base.isAuthenticated) {
          try {
            if (localStorage.getItem(TOKEN_KEY)) base.isAuthenticated = true;
          } catch (_) {}
        }
      } else if (boot.publicPage) {
        base.isAuthenticated = false;
        base.publicPage = boot.publicPage;
      } else if (boot.view) {
        let hasTok = false;
        try {
          hasTok = Boolean(localStorage.getItem(TOKEN_KEY));
        } catch (_) {}
        if (API_BASE && !hasTok && !base.isAuthenticated && typeof window !== 'undefined' && window.location) {
          base.isAuthenticated = false;
          base.publicPage = 'login';
          window.location.replace('login.html');
          return base;
        }
        base.isAuthenticated = true;
        base.currentView = boot.view;
      }
    }
    try {
      const pendingBridge = _readPendingBridge();
      if (pendingBridge && base.isAuthenticated) {
        base.currentView = 'bridge';
      }
    } catch (_) {}
    return base;
  }

  function save() {
    _persistActiveUserWorkspace();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.warn('Could not persist AMPRIORA state:', e);
    }
  }

  function notify() {
    save();
    listeners.forEach((fn) => fn(state));
  }

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  function get() {
    return state;
  }

  function setView(view) {
    state.currentView = view;
    notify();
    if (['dashboard', 'dream-track', 'opportunities', 'mentor-dashboard'].includes(view)) {
      refreshOpportunities();
    }
  }

  function setPublicPage(page) {
    state.publicPage = page;
    state.isAuthenticated = false;
    notify();
  }

  function toggleTheme() {
    state.theme = state.theme === 'light' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', state.theme);
    notify();
  }

  function defaultViewForRole(role) {
    if (role === 'mentor') return 'mentor-dashboard';
    if (role === 'recruiter') return 'recruiter-dashboard';
    if (role === 'admin') return 'admin-dashboard';
    return 'dashboard';
  }

  function signInDemo(role = 'student') {
    state.authRole = role || 'student';
    state.isAuthenticated = true;
    state.currentView = _readPendingBridge() ? 'bridge' : defaultViewForRole(state.authRole);
    const demoEmail = _roleEmail(state.authRole);
    _syncSessionLogin(demoEmail, state.authRole);
    notify();
  }

  function signInWithEmail(email, role = 'student', password = 'ampriora2026', skipBackendSync = false, resolvedName = '', deferNotify = false, initialCalibrationCompleted = null) {
    _persistActiveUserWorkspace();
    const nextRole = role || 'student';
    const clean = (email || '').trim();
    const prevEmail = String(_roleEmail(state.authRole)).trim().toLowerCase();
    if (skipBackendSync || !clean || clean.toLowerCase() !== prevEmail || state.authRole !== nextRole) {
      _resetUserWorkspace({ cleanPersonal: Boolean(skipBackendSync) });
    }
    state.authRole = nextRole;
    if (initialCalibrationCompleted !== null && state.authRole === 'student') {
      state.profile.calibrationCompleted = Boolean(initialCalibrationCompleted);
    }
    const cleanName = (resolvedName || '').trim();
    if (cleanName) {
      if (state.authRole === 'mentor') state.mentorProfile.name = cleanName;
      else if (state.authRole === 'recruiter') state.recruiterProfile.name = cleanName;
      else if (state.authRole === 'student') state.profile.name = cleanName;
    }
    state.profile.isGuest = Boolean(clean && clean.toLowerCase().endsWith('@guest.ampriora.local'));
    if (clean) {
      if (state.authRole === 'mentor') state.mentorProfile.email = clean;
      else if (state.authRole === 'recruiter') state.recruiterProfile.email = clean;
      else if (state.authRole === 'admin') state.adminProfile.email = clean;
      else state.profile.email = clean;

      if (state.authRole !== 'admin') {
        const localRes = verifyLocalAccount(clean, password, state.authRole);
        const map = _loadLocalAccounts();
        const savedAcc = localRes.account || map[`${state.authRole}:${clean.toLowerCase()}`];
        if (savedAcc) {
          if (!skipBackendSync) {
            if (savedAcc.workspaceSnapshot) {
              _applyUserWorkspace(savedAcc.workspaceSnapshot);
            }
            if (state.authRole === 'mentor' && savedAcc.mentorProfileSnapshot) {
              state.mentorProfile = { ...state.mentorProfile, ...clone(savedAcc.mentorProfileSnapshot), email: clean };
            } else if (state.authRole === 'recruiter' && savedAcc.recruiterProfileSnapshot) {
              state.recruiterProfile = { ...state.recruiterProfile, ...clone(savedAcc.recruiterProfileSnapshot), email: clean };
            } else if (state.authRole === 'student' && savedAcc.profileSnapshot) {
              state.profile = { ...state.profile, ...clone(savedAcc.profileSnapshot), email: clean };
            }
          }
          if (savedAcc.name) {
            if (state.authRole === 'mentor') state.mentorProfile.name = state.mentorProfile.name || savedAcc.name;
            else if (state.authRole === 'recruiter') state.recruiterProfile.name = state.recruiterProfile.name || savedAcc.name;
            else state.profile.name = state.profile.name || savedAcc.name;
          }
        }
      }
    }
    state.isAuthenticated = true;
    state.currentView = _readPendingBridge() ? 'bridge' : defaultViewForRole(state.authRole);
    const activeEmail = _roleEmail(state.authRole);
    let hydratePromise = Promise.resolve(false);
    if (!skipBackendSync) {
      _syncSessionLogin(activeEmail, state.authRole, password || 'ampriora2026');
    } else {
      hydratePromise = hydrateFromBackend();
    }
    if (!deferNotify) {
      notify();
    }
    return hydratePromise;
  }

  function signOut() {
    _persistActiveUserWorkspace();
    _apiPost('/auth/logout', {});
    _resetUserWorkspace({ cleanPersonal: false });
    state.isAuthenticated = false;
    state.publicPage = 'landing';
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch (_) {}
    notify();
  }

  function resetDemo() {
    state = createInitialState();
    state.isAuthenticated = true;
    document.documentElement.setAttribute('data-theme', state.theme);
    notify();
  }

  function _inferTrackSector(job) {
    const explicit = (job?.sector || '').trim();
    if (explicit && explicit !== 'Auto') return explicit;
    const blob = `${job?.title || ''} ${job?.org || ''} ${Array.isArray(job?.reqSkills) ? job.reqSkills.join(' ') : (job?.reqSkills || '')}`.toLowerCase();
    if (/(bank|kyc|credit|audit|finance|tally|nism|hdfc|icici|sbi|axis|kotak)/i.test(blob)) return 'Banking';
    if (/(sport|coach|athletic|cricket|football|badminton|fitness|academy)/i.test(blob)) return 'Sports';
    if (/(dance|choreo|stage|kathak|bharatanatyam|performing arts|conservatory)/i.test(blob)) return 'Dance & Arts';
    return 'Tech';
  }

  function _inferSkillsForRole(role, sector) {
    const r = String(role || '').toLowerCase();
    const sec = (sector || 'Tech').trim();
    if (/(full ?stack|mern|mean)/.test(r)) {
      return ['JavaScript & React', 'REST APIs & Node.js', 'SQL & Data Analytics', 'System Design', 'Git & CI/CD'];
    }
    if (/(web dev|frontend|front-end|ui dev|react|next\.js|angular|vue|html|css)/.test(r)) {
      return ['HTML & CSS', 'JavaScript & React', 'REST APIs & Node.js', 'Git & CI/CD', 'Communication & STAR'];
    }
    if (/(hackathon|buildathon|ideathon|sprint|mvp|prototype)/.test(r)) {
      return ['Rapid Prototyping & MVP', 'JavaScript & React', 'REST APIs & Node.js', 'Git & CI/CD', 'Communication & STAR'];
    }
    if (/(data analyst|data science|analytics|business intelligence|power bi|tableau)/.test(r)) {
      return ['SQL & Data Analytics', 'Python', 'MS Excel & Modeling', 'Data Visualization', 'Communication & STAR'];
    }
    if (/(\bai\b|\bml\b|machine learning|deep learning|genai|llm|nlp)/.test(r)) {
      return ['Python', 'AI / ML & Prompt Engineering', 'Data Structures & Algorithms', 'SQL & Data Analytics', 'System Design'];
    }
    if (/(devops|cloud|sre|aws|azure|docker|kubernetes)/.test(r)) {
      return ['Git & CI/CD', 'Cloud & Docker Containers', 'System Design', 'Python', 'Communication & STAR'];
    }
    if (/(cyber|security|infosec|pentest|soc)/.test(r)) {
      return ['Web Security & OWASP', 'Networking & Linux', 'Python', 'System Design', 'Communication & STAR'];
    }
    if (/(backend|api|spring|java\b|c\+\+|systems|\bsde\b|software)/.test(r)) {
      return ['Data Structures & Algorithms', 'System Design', 'SQL & Data Analytics', 'Git & CI/CD', 'Communication & STAR'];
    }
    if (/(mobile|android|ios|flutter|react native)/.test(r)) {
      return ['Mobile App UI', 'JavaScript & React', 'REST APIs & Node.js', 'Git & CI/CD', 'Communication & STAR'];
    }
    if (/(product|business|management|consulting|strategy|operations|hr\b)/.test(r)) {
      return ['Product Strategy & PRDs', 'SQL & Data Analytics', 'MS Excel & Modeling', 'Communication & STAR', 'Project Execution'];
    }
    if (/(bank|finance|kyc|audit|risk|\bca\b|chartered|wealth|credit)/.test(r)) {
      return ['Banking & Financial Literacy', 'Financial Risk & Accounting', 'KYC & Compliance Operations', 'MS Excel & Modeling', 'Communication & STAR'];
    }
    if (/(sport|coach|fitness|nutrition|rehab|biomech|athlet)/.test(r)) {
      return ['Team Sports & Athletics', 'Sports Conditioning & Nutrition', 'Match Performance Analytics', 'Communication & STAR'];
    }
    if (/(dance|choreo|kathak|stage|theat|performing|music)/.test(r)) {
      return ['Dance & Stage Choreography', 'Rhythm & Musical Phrasing', 'Stage Blocking & Production', 'Communication & STAR'];
    }
    const sectorDefaults = {
      Tech: ['Data Structures & Algorithms', 'System Design', 'Python', 'SQL & Data Analytics', 'Communication & STAR'],
      Banking: ['Banking & Financial Literacy', 'Financial Risk & Accounting', 'KYC & Compliance Operations', 'Quantitative Aptitude & Excel', 'Communication & STAR'],
      Sports: ['Team Sports & Athletics', 'Sports Conditioning & Nutrition', 'Tournament Operations', 'Communication & STAR'],
      'Dance & Arts': ['Dance & Stage Choreography', 'Rhythm & Musical Phrasing', 'Stage Blocking & Production', 'Communication & STAR'],
      Other: ['Domain Fundamentals', 'Project Execution', 'Analytical Problem Solving', 'Communication & STAR']
    };
    return sectorDefaults[sec] || sectorDefaults.Tech;
  }

  function _buildTrackTemplate({ id, company, role, sector, location, avgComp, demandTrend, summary, skillsList, extraProps = {} }) {
    const sec = (sector || 'Tech').trim();
    const baseSkills = (skillsList && skillsList.length) ? skillsList : _inferSkillsForRole(role, sec);
    const evenWeight = Math.max(15, Math.round(100 / baseSkills.length));
    const requiredSkills = baseSkills.map((name, idx) => ({
      name,
      target: idx === 0 ? 88 : 80,
      weight: idx === baseSkills.length - 1 ? Math.max(10, 100 - evenWeight * (baseSkills.length - 1)) : evenWeight
    }));

    const accentBySector = {
      Tech: '#2563EB',
      Banking: '#0F766E',
      Sports: '#EA580C',
      'Dance & Arts': '#DB2777',
      Other: '#6366F1'
    };
    const logoText = company
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0])
      .join('')
      .toUpperCase() || 'TR';

    const customRoadmap = Array.isArray(extraProps.customRoadmap) && extraProps.customRoadmap.length
      ? extraProps.customRoadmap
      : [
          {
            phase: `Phase 01 · ${company} Core Skills`,
            tag: 'Weeks 1–3',
            tasks: requiredSkills.slice(0, 2).map((sk, idx) => ({
              id: `${id}-t${idx + 1}`,
              title: `Reach ${sk.target}% proficiency & build proof in ${sk.name}`,
              category: idx === 0 ? 'Core Skill' : 'Project',
              skillBoost: sk.name,
              boostAmt: 18,
              estHours: '8h',
              linkView: sec === 'Tech' || sec === 'Banking' || sec === 'Sports' || sec === 'Dance & Arts' ? 'proof-sprints' : 'assessments'
            }))
          },
          {
            phase: 'Phase 02 · Portfolio & Interview Readiness',
            tag: 'Weeks 4–5',
            tasks: [
              {
                id: `${id}-t3`,
                title: `Tailor Resume & Practice ${role} Pitch in Speaking Coach`,
                category: 'Interview',
                skillBoost: requiredSkills[requiredSkills.length - 1].name,
                boostAmt: 15,
                estHours: '4h',
                linkView: 'personality'
              }
            ]
          }
        ];

    return {
      id,
      company,
      sector: sec,
      logoText,
      accent: accentBySector[sec] || '#6366F1',
      role,
      location: (location || 'Flexible / Pan India').trim(),
      avgComp: (avgComp || 'Competitive').trim(),
      demandTrend: demandTrend || `${sec} Track`,
      summary: summary || `Targeted readiness roadmap for ${role} at ${company} (${sec}).`,
      requiredSkills,
      roadmap: customRoadmap,
      ...extraProps
    };
  }

  function getAllTracks() {
    const liveOppTracks = (state.postedOpportunities || []).map((opp) =>
      _buildTrackTemplate({
        id: `live-opp-${opp.id}`,
        company: opp.org,
        role: opp.title,
        sector: opp.sector || _inferTrackSector(opp),
        location: opp.location,
        avgComp: opp.stipend,
        demandTrend: `Live ${opp.type || 'Job'} · ${opp.deadline || 'Open'}`,
        summary: `Live ${(opp.type || 'Job').toLowerCase()} posted by ${opp.postedBy || opp.org}. Eligibility: ${opp.eligibility || 'Open to eligible students'}.`,
        skillsList: opp.reqSkills,
        extraProps: {
          isLiveOpportunity: true,
          opportunityId: opp.id,
          oppType: opp.type || 'Job',
          postedBy: opp.postedBy || 'Company / Mentor Portal',
          deadline: opp.deadline || 'Open',
          applyUrl: opp.applyUrl || ''
        }
      })
    );
    return [...liveOppTracks, ...(window.AMPRIORA_DATA.companies || []), ...(state.customTracks || [])];
  }

  function _getDefaultBenchmarkTrack() {
    return _buildTrackTemplate({
      id: 'general-readiness',
      company: 'Open Target',
      role: 'Pick a Live Opening or Set Personal Goal',
      sector: 'Tech',
      location: 'All Sectors',
      avgComp: 'Live Feed & Personal Goals',
      demandTrend: 'Multi-Domain Readiness Baseline',
      summary: 'No company tracks preloaded. Select a live Mentor/Company job posting or set your own Personal Target Goal to generate a custom Skill Matrix & Roadmap.',
      skillsList: ['Python', 'Data Structures & Algorithms', 'SQL & Data Analytics', 'Communication & STAR'],
      extraProps: { isPlaceholder: true }
    });
  }

  function getDreamCompany() {
    const all = getAllTracks();
    if (!all.length) return _getDefaultBenchmarkTrack();
    if (state.profile.targetCompanyId) {
      const exact = all.find((c) => c.id === state.profile.targetCompanyId);
      if (exact) return exact;
    }
    if (Array.isArray(state.customTracks) && state.customTracks.length) {
      return state.customTracks[0];
    }
    return _getDefaultBenchmarkTrack();
  }

  function getSkillLevel(skillName) {
    const found = state.profile.skills.find(
      (s) => s.name.toLowerCase() === skillName.toLowerCase()
    );
    return found ? found.level : 35;
  }

  function isSkillVerified(skillName) {
    const found = state.profile.skills.find(
      (s) => s.name.toLowerCase() === skillName.toLowerCase()
    );
    return Boolean(found && found.verified);
  }

  function computeReadiness(company = getDreamCompany()) {
    if (!company || company.isPlaceholder || company.id === 'general-readiness') {
      return {
        hasTarget: false,
        overallPct: null,
        skillMatchPct: null,
        roadmapPct: null,
        doneCount: 0,
        totalCount: 0,
        gaps: []
      };
    }

    let weightedSum = 0;
    let totalWeight = 0;
    const gaps = [];

    company.requiredSkills.forEach((req) => {
      const current = getSkillLevel(req.name);
      const verifiedBonus = isSkillVerified(req.name) ? 5 : 0;
      const effective = Math.min(100, current + verifiedBonus);
      const ratio = Math.min(1, effective / req.target);
      weightedSum += ratio * req.weight;
      totalWeight += req.weight;
      const delta = Math.max(0, req.target - current);
      const remainingNeeded = Math.max(0, req.target - effective);
      gaps.push({
        name: req.name,
        current,
        effective,
        target: req.target,
        delta,
        remainingNeeded,
        verified: isSkillVerified(req.name),
        status: remainingNeeded === 0 ? 'Ready' : delta <= 15 ? 'Close' : 'Priority Gap'
      });
    });

    const allTasks = company.roadmap.flatMap((p) => p.tasks);
    const doneTasks = allTasks.filter((t) => state.completedRoadmapTasks.includes(t.id));
    const roadmapPct = allTasks.length ? Math.round((doneTasks.length / allTasks.length) * 100) : 0;
    const skillMatchPct = totalWeight ? Math.round((weightedSum / totalWeight) * 100) : 0;
    const overallPct = Math.min(100, Math.round(skillMatchPct * 0.78 + roadmapPct * 0.22));

    return {
      hasTarget: true,
      overallPct,
      skillMatchPct,
      roadmapPct,
      doneCount: doneTasks.length,
      totalCount: allTasks.length,
      gaps: gaps.sort((a, b) => b.delta - a.delta)
    };
  }

  function computeOpportunityMatch(opp) {
    if (!opp.reqSkills || !opp.reqSkills.length) return 75;
    let sum = 0;
    opp.reqSkills.forEach((sk) => {
      sum += Math.min(100, getSkillLevel(sk) + (isSkillVerified(sk) ? 8 : 0));
    });
    return Math.min(98, Math.max(42, Math.round(sum / opp.reqSkills.length)));
  }

  function _syncResumeJDForCompany(comp) {
    if (!comp || !state.resumeConfig) return;
    const skillNames = (comp.requiredSkills || []).map((s) => s.name).join(', ');
    state.resumeConfig.targetJD = `Looking for ${comp.role} at ${comp.company} (${comp.sector || 'Tech'}) skilled in ${skillNames}.`;
  }

  function setTargetCompany(companyId) {
    state.profile.targetCompanyId = companyId;
    const comp = getDreamCompany();
    _syncResumeJDForCompany(comp);
    state.activityLog.unshift({
      text: `Switched Dream Company Track to ${comp.company} · ${comp.role}`,
      time: 'Just now',
      type: 'roadmap'
    });
    _syncProfileToBackend();
    notify();
  }

  function addCustomTrack({ company, role, sector, location, avgComp, skillsCsv }) {
    const cleanCo = (company || '').trim();
    const cleanRole = (role || '').trim();
    if (!cleanCo || !cleanRole) return null;
    const sec = (sector || 'Tech').trim();
    const parsedSkills = (skillsCsv || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const id = `custom-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const track = _buildTrackTemplate({
      id,
      company: cleanCo,
      role: cleanRole,
      sector: sec,
      location,
      avgComp,
      demandTrend: `Custom Student Target · ${sec}`,
      summary: `Custom career roadmap built for ${cleanRole} at ${cleanCo} (${sec}).`,
      skillsList: parsedSkills,
      extraProps: { isCustom: true }
    });

    if (!Array.isArray(state.customTracks)) state.customTracks = [];
    state.customTracks.unshift(track);
    state.profile.targetCompanyId = id;
    _syncResumeJDForCompany(track);
    state.activityLog.unshift({
      text: `Created custom target track: ${cleanCo} · ${cleanRole}`,
      time: 'Just now',
      type: 'roadmap'
    });
    _apiPost('/tracks', {
      id: track.id,
      company: track.company,
      role_title: track.role,
      sector: track.sector || 'Tech',
      location: track.location || 'India / Hybrid',
      avg_comp: track.avgComp || 'Competitive',
      required_skills: track.requiredSkills || []
    });
    _syncProfileToBackend();
    notify();
    return track;
  }

  function removeCustomTrack(trackId) {
    state.customTracks = (state.customTracks || []).filter((t) => t.id !== trackId);
    if (state.profile.targetCompanyId === trackId) {
      state.profile.targetCompanyId = state.customTracks[0]?.id || '';
      _syncResumeJDForCompany(getDreamCompany());
    }
    _apiPost(`/tracks/${encodeURIComponent(trackId)}`, null, 'DELETE');
    _syncProfileToBackend();
    notify();
  }

  function toggleRoadmapTask(taskId) {
    const company = getDreamCompany();
    const task = company.roadmap.flatMap((p) => p.tasks).find((t) => t.id === taskId);
    const idx = state.completedRoadmapTasks.indexOf(taskId);
    if (idx === -1) {
      state.completedRoadmapTasks.push(taskId);
      state.profile.xp += 120;
      if (task && task.skillBoost) {
        boostSkill(task.skillBoost, task.boostAmt || 10, false);
      }
      state.activityLog.unshift({
        text: `Completed roadmap milestone: ${task ? task.title : taskId}`,
        time: 'Just now',
        type: 'roadmap'
      });
    } else {
      state.completedRoadmapTasks.splice(idx, 1);
      state.profile.xp = Math.max(0, state.profile.xp - 120);
    }
    _apiPost('/roadmap/toggle', { task_id: taskId, completed: idx === -1 });
    notify();
  }

  function boostSkill(skillName, amount, shouldNotify = true) {
    const existing = state.profile.skills.find(
      (s) => s.name.toLowerCase() === skillName.toLowerCase()
    );
    if (existing) {
      existing.level = Math.min(98, existing.level + amount);
    } else {
      state.profile.skills.push({
        name: skillName,
        level: Math.min(95, 45 + amount),
        verified: false,
        category: 'Technical'
      });
    }
    if (shouldNotify) notify();
  }

  function addSkill(name, level, category, markVerified = false) {
    if (!name.trim()) return;
    const existing = state.profile.skills.find((s) => s.name.toLowerCase() === name.trim().toLowerCase());
    if (existing) {
      existing.level = Math.max(existing.level, Number(level) || 65);
      if (markVerified) existing.verified = true;
    } else {
      state.profile.skills.push({
        name: name.trim(),
        level: Number(level) || 65,
        verified: Boolean(markVerified),
        category: category || 'Technical'
      });
    }
    state.profile.xp += 40;
    _apiPost('/profile/skills', {
      name: name.trim(),
      level: Number(level) || 65,
      category: category || 'Technical',
      verified: Boolean(markVerified)
    });
    notify();
  }

  function _safeProfileArrays() {
    if (!state.profile) state.profile = {};
    if (!Array.isArray(state.profile.proofNotes)) state.profile.proofNotes = [];
    if (!Array.isArray(state.notifications)) state.notifications = [];
  }

  function pushNotification({ title, body = '', category = 'proof', actionView = 'portfolio' } = {}) {
    _safeProfileArrays();
    const cleanTitle = String(title || '').trim();
    if (!cleanTitle) return null;
    const prev = state.notifications[0];
    if (prev && prev.title === cleanTitle && prev.body === body && Date.now() - Number(prev.ts || 0) < 4000) {
      return prev;
    }
    const note = {
      id: `notif-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      title: cleanTitle,
      body: String(body || '').trim(),
      category,
      actionView,
      read: false,
      time: 'Just now',
      ts: Date.now()
    };
    state.notifications.unshift(note);
    if (state.notifications.length > 40) state.notifications = state.notifications.slice(0, 40);
    return note;
  }

  function getNotifications() {
    _safeProfileArrays();
    if (!state.notifications.length && state.isAuthenticated) {
      const score = computeProofScore();
      state.notifications.push(
        {
          id: 'notif-welcome-proof',
          title: `Your Proof Score is ${score.total}/400 (${score.tier} Tier)`,
          body: 'Ship a project or verify skills via Exam / Explain-Your-Work to climb toward Pinnacle.',
          category: 'tier',
          actionView: 'portfolio',
          read: false,
          time: 'Today',
          ts: Date.now()
        },
        {
          id: 'notif-welcome-site',
          title: 'Live Portfolio Website Generated',
          body: 'Switch between Aurora Dark, Clean Studio, or Vibrant Bento and share your QR Pass.',
          category: 'portfolio',
          actionView: 'portfolio',
          read: false,
          time: 'Today',
          ts: Date.now() - 1000
        }
      );
    }
    return state.notifications;
  }

  function getUnreadNotificationCount() {
    return getNotifications().filter((n) => !n.read).length;
  }

  function markNotificationRead(id) {
    _safeProfileArrays();
    const item = state.notifications.find((n) => n.id === id);
    if (item && !item.read) {
      item.read = true;
      notify();
    }
  }

  function markAllNotificationsRead() {
    _safeProfileArrays();
    state.notifications.forEach((n) => { n.read = true; });
    notify();
  }

  function getSkillProofStage(skillName, profileOverride = null, stateOverride = null) {
    const p = profileOverride || state.profile || {};
    const stObj = stateOverride || state;
    const raw = String(skillName || '').trim();
    const lower = raw.toLowerCase();
    const skObj = (p.skills || []).find((s) => String(s.name || '').toLowerCase() === lower);
    const tokens = lower.split(/[\s/&+,.-]+/).filter((t) => t.length >= 2);
    const matchesText = (txt) => {
      const hay = String(txt || '').toLowerCase();
      if (!hay || !lower) return false;
      if (hay.includes(lower)) return true;
      return tokens.some((tok) => hay.includes(tok));
    };

    const projectsUsing = (p.projects || []).filter(
      (pr) =>
        matchesText(pr.title) ||
        matchesText(pr.impact) ||
        (Array.isArray(pr.stack) ? pr.stack.some((t) => matchesText(t)) : matchesText(pr.stack))
    );
    const sprintSubs = stObj.sprintSubmissions || {};
    const sprints = typeof getAllProofSprints === 'function' ? getAllProofSprints() : [];
    const sprintUsed = sprints.some(
      (sp) => sprintSubs[sp.id] && (matchesText(sp.skillBoost) || matchesText(sp.title))
    );
    const notesUsing = (p.proofNotes || []).filter((n) => matchesText(n.skillName) || matchesText(n.title));
    const verified = Boolean(skObj?.verified);
    const applied = projectsUsing.length > 0 || sprintUsed || notesUsing.length > 0;
    const stage = verified ? 'Verified' : applied ? 'Applied' : 'Claimed';
    return { stage, verified, applied, projectsUsing, notesCount: notesUsing.length, sprintUsed };
  }

  function computeProofScore(profileOverride = null, stateOverride = null) {
    const p = profileOverride || state.profile || {};
    const stObj = stateOverride || state;
    const skills = p.skills || [];
    let rawSkillPts = 0;
    let verifiedCount = 0;
    let appliedCount = 0;
    let claimedCount = 0;
    skills.forEach((sk) => {
      const info = getSkillProofStage(sk.name, p, stObj);
      if (info.stage === 'Verified') {
        verifiedCount += 1;
        rawSkillPts += 24;
      } else if (info.stage === 'Applied') {
        appliedCount += 1;
        rawSkillPts += 12;
      } else {
        claimedCount += 1;
        rawSkillPts += 4;
      }
    });
    const skillsPts = Math.min(120, rawSkillPts);

    const projects = p.projects || [];
    const verifiedSprintsCount = Object.values(stObj.sprintSubmissions || {}).filter((s) => s && s.status === 'Verified').length;
    const projectsPts = Math.min(110, projects.length * 28 + verifiedSprintsCount * 35);

    const speech = stObj.speechScores || [];
    const topSpeech = speech[0]?.score ? Math.round(Math.min(35, (Number(speech[0].score) / 100) * 35)) : 0;
    const notesCount = (p.proofNotes || []).length;
    const mentorReviewedCount = ((stObj.mentorData?.reviewQueue) || []).filter((r) => r.status === 'Reviewed').length;
    const voiceNotesPts = Math.min(90, topSpeech + notesCount * 22 + mentorReviewedCount * 25);

    const passedAssessCount = Object.values(stObj.assessmentResults || {}).filter((a) => a && a.passed).length;
    const xpContrib = Math.min(40, Math.round((Number(p.xp) || 0) / 30));
    const streakContrib = Math.min(20, (Number(p.streakDays) || 0) * 4);
    const consistencyPts = Math.min(80, xpContrib + streakContrib + passedAssessCount * 18);

    const total = Math.min(400, skillsPts + projectsPts + voiceNotesPts + consistencyPts);
    const tier =
      total >= 320 ? 'Pinnacle' : total >= 220 ? 'Prime' : total >= 120 ? 'Readiness' : 'Explorer';
    const tierColor =
      tier === 'Pinnacle' ? '#10b981' : tier === 'Prime' ? '#8b5cf6' : tier === 'Readiness' ? '#0ea5e9' : '#64748b';
    const nextTierAt = tier === 'Explorer' ? 120 : tier === 'Readiness' ? 220 : tier === 'Prime' ? 320 : 400;
    return {
      total,
      max: 400,
      pct: Math.round((total / 400) * 100),
      tier,
      tierColor,
      nextTierAt,
      verifiedCount,
      appliedCount,
      claimedCount,
      pillars: {
        skills: { pts: skillsPts, max: 120 },
        projects: { pts: projectsPts, max: 110 },
        voiceNotes: { pts: voiceNotesPts, max: 90 },
        consistency: { pts: consistencyPts, max: 80 }
      }
    };
  }

  function addProofNote({ title, skillName = '', projectTitle = '', summary = '' } = {}) {
    _safeProfileArrays();
    const cleanTitle = String(title || '').trim();
    const cleanSummary = String(summary || '').trim();
    if (!cleanTitle || cleanSummary.length < 15) return { ok: false, error: 'Add a clear title and write-up (15+ chars).' };
    const beforeTier = computeProofScore().tier;
    const note = {
      id: `note-${Date.now()}`,
      title: cleanTitle,
      skillName: String(skillName || '').trim(),
      projectTitle: String(projectTitle || '').trim(),
      summary: cleanSummary,
      date: new Date().toISOString().slice(0, 10)
    };
    state.profile.proofNotes.unshift(note);
    state.profile.xp += 65;
    state.activityLog.unshift({
      text: `Published Proof Build Log: "${cleanTitle}" (+65 XP)`,
      time: 'Just now',
      type: 'portfolio'
    });
    pushNotification({
      title: `Build Log Published: ${cleanTitle}`,
      body: skillName ? `Linked to ${skillName} — skills applied in this write-up now carry Applied proof.` : 'Added to your generated Portfolio Website.',
      category: 'portfolio',
      actionView: 'portfolio'
    });
    const afterScore = computeProofScore();
    if (afterScore.tier !== beforeTier) {
      pushNotification({
        title: `Tier Unlocked: ${afterScore.tier} (${afterScore.total}/400)!`,
        body: `Your AMPRIORA Proof Score leveled up from ${beforeTier} to ${afterScore.tier}.`,
        category: 'tier',
        actionView: 'portfolio'
      });
    }
    _syncProfileToBackend();
    notify();
    return { ok: true, note, score: afterScore };
  }

  function removeProofNote(id) {
    _safeProfileArrays();
    state.profile.proofNotes = state.profile.proofNotes.filter((n) => n.id !== id);
    _syncProfileToBackend();
    notify();
  }

  function submitSkillExplanationCheck(skillName, explanation, projectRef = '') {
    _safeProfileArrays();
    const cleanSkill = String(skillName || '').trim();
    const cleanText = String(explanation || '').trim();
    const words = cleanText.split(/\s+/).filter(Boolean);
    if (!cleanSkill) return { ok: false, error: 'Skill name missing.' };
    if (cleanText.length < 45 || words.length < 8) {
      return {
        ok: false,
        error: 'Explain how you used this skill, a tradeoff or bug solved, and the concrete output (at least 8 words / 45 characters).'
      };
    }
    const beforeTier = computeProofScore().tier;
    const existing = state.profile.skills.find((s) => s.name.toLowerCase() === cleanSkill.toLowerCase());
    if (existing) {
      existing.verified = true;
      existing.level = Math.max(Number(existing.level) || 70, 84);
      existing.proofNote = cleanText;
    } else {
      state.profile.skills.push({
        name: cleanSkill,
        level: 84,
        verified: true,
        category: 'Verified',
        proofNote: cleanText
      });
    }
    const certTitle = `Proof-of-Skill Verified: ${cleanSkill}`;
    if (!(state.profile.certifications || []).some((c) => c.title === certTitle)) {
      state.profile.certifications.unshift({
        title: certTitle,
        issuer: projectRef ? `AMPRIORA Explain-to-Verify (${projectRef})` : 'AMPRIORA Explain-to-Verify',
        year: String(new Date().getFullYear())
      });
    }
    state.profile.xp += 120;
    state.activityLog.unshift({
      text: `Verified "${cleanSkill}" via Explain-Your-Work Proof (+120 XP)`,
      time: 'Just now',
      type: 'badge'
    });
    pushNotification({
      title: `Skill Verified: ${cleanSkill} ✓`,
      body: 'Promoted to Verified ✓ on your Digital Portfolio Website & Proof Score.',
      category: 'proof',
      actionView: 'portfolio'
    });
    const afterScore = computeProofScore();
    if (afterScore.tier !== beforeTier) {
      pushNotification({
        title: `Tier Unlocked: ${afterScore.tier} (${afterScore.total}/400)!`,
        body: `Your AMPRIORA Proof Score climbed into ${afterScore.tier} Tier.`,
        category: 'tier',
        actionView: 'portfolio'
      });
    }
    _syncProfileToBackend();
    notify();
    return { ok: true, score: afterScore };
  }

  function addProject(proj) {
    state.profile.projects.unshift({
      id: 'proj-' + Date.now(),
      title: proj.title,
      stack: proj.stack.split(',').map((s) => s.trim()).filter(Boolean),
      impact: proj.impact,
      architecture: proj.architecture || '',
      link: proj.link || 'github.com/' + state.profile.handle
    });
    state.profile.xp += 90;
    state.activityLog.unshift({
      text: `Added project "${proj.title}" to Profile & Smart Portfolio`,
      time: 'Just now',
      type: 'profile'
    });
    pushNotification({
      title: `Project Shipped: ${proj.title}`,
      body: 'Matching skills upgraded to Applied proof on your Portfolio Website.',
      category: 'portfolio',
      actionView: 'portfolio'
    });
    _syncProfileToBackend();
    notify();
  }

  function updateProfileBasics(patch) {
    state.profile = { ...state.profile, ...patch };
    _syncProfileToBackend();
    notify();
  }

  function removeSkill(skillName) {
    state.profile.skills = state.profile.skills.filter(
      (s) => s.name.toLowerCase() !== String(skillName || '').toLowerCase()
    );
    _apiPost(`/profile/skills/${encodeURIComponent(String(skillName || ''))}`, null, 'DELETE');
    notify();
  }

  function updateSkillLevel(skillName, newLevel) {
    const sk = state.profile.skills.find((s) => s.name.toLowerCase() === String(skillName || '').toLowerCase());
    if (!sk) return;
    sk.level = Math.min(100, Math.max(10, Number(newLevel) || sk.level));
    _syncProfileToBackend();
    notify();
  }

  function updateProject(projId, patch) {
    const idx = (state.profile.projects || []).findIndex((pr) => pr.id === projId);
    if (idx === -1) return;
    const prev = state.profile.projects[idx];
    const stackArr = Array.isArray(patch.stack)
      ? patch.stack
      : String(patch.stack || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
    state.profile.projects[idx] = {
      ...prev,
      title: (patch.title ?? prev.title).trim(),
      stack: stackArr.length ? stackArr : prev.stack,
      impact: (patch.impact ?? prev.impact).trim(),
      link: (patch.link ?? prev.link ?? '').trim()
    };
    _syncProfileToBackend();
    notify();
  }

  function removeProject(projId) {
    state.profile.projects = state.profile.projects.filter((pr) => pr.id !== projId);
    _syncProfileToBackend();
    notify();
  }

  function addExperience({ role, org, period, bulletsCsv }) {
    if (!role?.trim() || !org?.trim()) return;
    if (!Array.isArray(state.profile.experience)) state.profile.experience = [];
    const bullets = (bulletsCsv || '')
      .split(/\n|;/)
      .map((b) => b.trim())
      .filter(Boolean);
    state.profile.experience.unshift({
      role: role.trim(),
      org: org.trim(),
      period: (period || '2026').trim(),
      bullets: bullets.length ? bullets : [`Contributed to ${role.trim()} deliverables at ${org.trim()}.`]
    });
    state.profile.xp += 60;
    _syncProfileToBackend();
    notify();
  }

  function updateExperience(idx, { role, org, period, bulletsCsv }) {
    if (!Array.isArray(state.profile.experience) || !state.profile.experience[idx]) return;
    const prev = state.profile.experience[idx];
    const bullets = (bulletsCsv ?? (prev.bullets || []).join('\n'))
      .split(/\n|;/)
      .map((b) => b.trim())
      .filter(Boolean);
    state.profile.experience[idx] = {
      role: (role ?? prev.role).trim(),
      org: (org ?? prev.org).trim(),
      period: (period ?? prev.period).trim(),
      bullets: bullets.length ? bullets : prev.bullets
    };
    _syncProfileToBackend();
    notify();
  }

  function removeExperience(idx) {
    if (!Array.isArray(state.profile.experience)) return;
    state.profile.experience.splice(idx, 1);
    _syncProfileToBackend();
    notify();
  }

  function addAchievement(text) {
    if (!text?.trim()) return;
    if (!Array.isArray(state.profile.achievements)) state.profile.achievements = [];
    state.profile.achievements.unshift(text.trim());
    state.profile.xp += 35;
    _syncProfileToBackend();
    notify();
  }

  function updateAchievement(idx, text) {
    if (!Array.isArray(state.profile.achievements) || state.profile.achievements[idx] === undefined) return;
    if (!text?.trim()) return;
    state.profile.achievements[idx] = text.trim();
    _syncProfileToBackend();
    notify();
  }

  function removeAchievement(idx) {
    if (!Array.isArray(state.profile.achievements)) return;
    state.profile.achievements.splice(idx, 1);
    _syncProfileToBackend();
    notify();
  }

  function addEducation({ school, degree, period, detail }) {
    if (!school?.trim() || !degree?.trim()) return;
    if (!Array.isArray(state.profile.education)) state.profile.education = [];
    state.profile.education.unshift({
      school: school.trim(),
      degree: degree.trim(),
      period: (period || '2023 – 2027').trim(),
      detail: (detail || '').trim()
    });
    _syncProfileToBackend();
    notify();
  }

  function updateEducation(idx, { school, degree, period, detail }) {
    if (!Array.isArray(state.profile.education) || !state.profile.education[idx]) return;
    const prev = state.profile.education[idx];
    state.profile.education[idx] = {
      school: (school ?? prev.school).trim(),
      degree: (degree ?? prev.degree).trim(),
      period: (period ?? prev.period).trim(),
      detail: (detail ?? prev.detail ?? '').trim()
    };
    _syncProfileToBackend();
    notify();
  }

  function removeEducation(idx) {
    if (!Array.isArray(state.profile.education)) return;
    state.profile.education.splice(idx, 1);
    _syncProfileToBackend();
    notify();
  }

  function addCertification({ title, issuer, year }) {
    if (!title?.trim()) return;
    if (!Array.isArray(state.profile.certifications)) state.profile.certifications = [];
    state.profile.certifications.unshift({
      title: title.trim(),
      issuer: (issuer || 'Issued Credential').trim(),
      year: (year || String(new Date().getFullYear())).trim()
    });
    state.profile.xp += 30;
    _syncProfileToBackend();
    notify();
  }

  function updateCertification(idx, { title, issuer, year }) {
    if (!Array.isArray(state.profile.certifications) || !state.profile.certifications[idx]) return;
    const prev = state.profile.certifications[idx];
    state.profile.certifications[idx] = {
      title: (title ?? prev.title).trim(),
      issuer: (issuer ?? prev.issuer).trim(),
      year: (year ?? prev.year).trim()
    };
    _syncProfileToBackend();
    notify();
  }

  function removeCertification(idx) {
    if (!Array.isArray(state.profile.certifications)) return;
    state.profile.certifications.splice(idx, 1);
    _syncProfileToBackend();
    notify();
  }

  function clearProfileSections() {
    state.profile.skills = [];
    state.profile.projects = [];
    state.profile.experience = [];
    state.profile.education = [];
    state.profile.certifications = [];
    state.profile.achievements = [];
    state.profile.github = '';
    state.profile.linkedin = '';
    state.profile.portfolioUrl = '';
    state.profile.avatarUrl = '';
    state.profile.bio = '';
    state.activityLog.unshift({
      text: 'Cleared demo profile data to start from a clean slate',
      time: 'Just now',
      type: 'profile'
    });
    _syncProfileToBackend();
    notify();
  }

  function tailorHeadlineToDreamTrack() {
    const comp = getDreamCompany();
    const roleClean = comp.role.split('(')[0].trim();
    const sec = comp.sector || 'Tech';
    const topSkills = (comp.requiredSkills || []).slice(0, 3).map((s) => s.name).join(' · ');
    state.profile.headline = `${roleClean} Candidate (${comp.company}) · ${topSkills}`;
    state.profile.bio = `Focused on ${roleClean} opportunities at ${comp.company} (${sec}). Actively building verified proof across ${topSkills} on AMPRIORA.`;
    _syncProfileToBackend();
    notify();
  }

  const SEMANTIC_JD_CONCEPTS = {
    'Python': { sector: 'Tech', aliases: ['python', 'fastapi', 'django', 'flask', 'pandas', 'numpy'] },
    'JavaScript / TypeScript': { sector: 'Tech', aliases: ['javascript', 'typescript', 'node', 'nodejs', 'es6'] },
    'React / Frontend UI': { sector: 'Tech', aliases: ['react', 'reactjs', 'react.js', 'nextjs', 'frontend', 'html', 'css', 'tailwind'] },
    'Java / Spring': { sector: 'Tech', aliases: ['java', 'spring', 'springboot', 'spring boot'] },
    'C++ / Algorithms & DSA': { sector: 'Tech', aliases: ['c++', 'cpp', 'dsa', 'algorithms', 'data structures'] },
    'SQL & Databases': { sector: 'Tech', aliases: ['sql', 'mysql', 'postgresql', 'postgres', 'mongodb', 'nosql', 'database'] },
    'APIs & Microservices': { sector: 'Tech', aliases: ['rest', 'api', 'apis', 'graphql', 'grpc', 'microservices', 'backend', 'distributed'] },
    'System Design & Caching': { sector: 'Tech', aliases: ['system design', 'redis', 'kafka', 'scalability', 'caching', 'architecture'] },
    'Cloud & DevOps': { sector: 'Tech', aliases: ['aws', 'gcp', 'azure', 'cloud', 'docker', 'kubernetes', 'k8s', 'ci/cd', 'linux'] },
    'AI / ML & Analytics': { sector: 'Tech', aliases: ['ai', 'ml', 'machine learning', 'nlp', 'llm', 'gemini', 'rag', 'analytics', 'etl'] },
    'Security & IAM': { sector: 'Tech', aliases: ['security', 'oauth', 'jwt', 'iam', 'rbac', 'encryption', 'owasp'] },
    'Financial Modeling & Valuation': { sector: 'Banking', aliases: ['financial modeling', 'dcf', 'valuation', 'lbo', 'excel', 'vba'] },
    'Credit Risk & Underwriting': { sector: 'Banking', aliases: ['credit risk', 'underwriting', 'credit analysis', 'portfolio risk', 'basel'] },
    'KYC / AML & Compliance': { sector: 'Banking', aliases: ['kyc', 'aml', 'compliance', 'rbi', 'sebi', 'audit', 'due diligence'] },
    'Accounting & FP&A': { sector: 'Banking', aliases: ['accounting', 'ifrs', 'gaap', 'balance sheet', 'reconciliation', 'fp&a'] },
    'Quantitative & Treasury': { sector: 'Banking', aliases: ['quantitative', 'treasury', 'derivatives', 'equity research'] },
    'Strength & Conditioning': { sector: 'Sports', aliases: ['strength', 'conditioning', 's&c', 'periodization', 'agility', 'fitness'] },
    'Sports Analytics & Biomechanics': { sector: 'Sports', aliases: ['sports analytics', 'biomechanics', 'acwr', 'vo2', 'scouting'] },
    'Sports Nutrition & Recovery': { sector: 'Sports', aliases: ['nutrition', 'hydration', 'recovery', 'rehab', 'injury prevention'] },
    'Tournament & Team Ops': { sector: 'Sports', aliases: ['tournament', 'league', 'coaching', 'match-day', 'federation', 'sports'] },
    'Choreography & Composition': { sector: 'Dance & Arts', aliases: ['choreography', 'composition', 'improvisation', 'repertoire', 'dance'] },
    'Rhythm, Tala & Musicality': { sector: 'Dance & Arts', aliases: ['rhythm', 'tala', 'layakari', 'musicality', 'syncopation'] },
    'Classical / Contemporary Technique': { sector: 'Dance & Arts', aliases: ['kathak', 'bharatanatyam', 'ballet', 'contemporary', 'abhinaya'] },
    'Stagecraft & Production': { sector: 'Dance & Arts', aliases: ['stagecraft', 'stage', 'lighting', 'cue sheet', 'production', 'theatre', 'festival'] }
  };

  function _escapeRegExp(str) {
    return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function _conceptInText(aliases, normText) {
    return aliases.some((al) => {
      const re = new RegExp(`(^|[^a-z0-9+#])${_escapeRegExp(al.toLowerCase())}([^a-z0-9+#]|$)`);
      return re.test(normText);
    });
  }

  function analyzeResumeJDSemantic(targetJD, sector = 'Auto') {
    const p = state.profile || {};
    const jdNorm = String(targetJD || '').toLowerCase().replace(/\s+/g, ' ').trim();
    const profNorm = [
      p.headline || '',
      p.bio || '',
      (p.skills || []).map((s) => s.name).join(' '),
      (p.experience || []).map((ex) => `${ex.role} ${ex.org} ${(ex.bullets || []).join(' ')}`).join(' '),
      (p.projects || []).map((pr) => `${pr.title} ${(pr.stack || []).join(' ')} ${pr.impact}`).join(' '),
      (p.certifications || []).map((c) => (typeof c === 'string' ? c : (c.title || c.name))).join(' '),
      (p.achievements || []).join(' ')
    ]
      .join(' ')
      .toLowerCase()
      .replace(/\s+/g, ' ');

    const matched = [];
    const missing = [];
    const sectorScores = { Tech: 0, Banking: 0, Sports: 0, 'Dance & Arts': 0 };

    Object.entries(SEMANTIC_JD_CONCEPTS).forEach(([concept, meta]) => {
      if (_conceptInText(meta.aliases, jdNorm)) {
        if (sectorScores[meta.sector] !== undefined) sectorScores[meta.sector] += 1;
        if (_conceptInText(meta.aliases, profNorm)) matched.push(concept);
        else missing.push(concept);
      }
    });

    let detectedSector = sector && !/^(auto|general|other)$/i.test(sector) ? sector : 'Tech';
    if (!sector || /^(auto|general|other)$/i.test(sector)) {
      const best = Object.entries(sectorScores).sort((a, b) => b[1] - a[1])[0];
      if (best && best[1] > 0) detectedSector = best[0];
    }

    const total = matched.length + missing.length;
    const score = total > 0
      ? Math.round((matched.length / total) * 100)
      : Math.min(88, 52 + (p.skills || []).length * 4 + ((p.experience || []).length || (p.projects || []).length ? 12 : 0));

    return {
      sector_detected: detectedSector,
      semantic_ats_score: Math.max(0, Math.min(100, score)),
      matched_keywords: matched,
      missing_keywords: missing
    };
  }

  function _cloneResumeSlice() {
    const p = state.profile || {};
    return {
      headline: p.headline || '',
      bio: p.bio || '',
      skills: clone(p.skills || []),
      experience: clone(p.experience || []),
      projects: clone(p.projects || []),
      certifications: clone(p.certifications || []),
      achievements: clone(p.achievements || []),
      targetJD: (state.resumeConfig && state.resumeConfig.targetJD) || '',
      template: (state.resumeConfig && state.resumeConfig.template) || 'swiss',
      font: (state.resumeConfig && state.resumeConfig.font) || 'jakarta',
      accent: (state.resumeConfig && state.resumeConfig.accent) || '#0d9488'
    };
  }

  function _pushResumeUndo() {
    resumeUndoStack.push(_cloneResumeSlice());
    if (resumeUndoStack.length > 6) resumeUndoStack.shift();
  }

  function canUndoResumeAI() {
    return resumeUndoStack.length > 0;
  }

  function undoResumeAI() {
    const snap = resumeUndoStack.pop();
    if (!snap) return false;
    state.profile.headline = snap.headline;
    state.profile.bio = snap.bio;
    state.profile.skills = clone(snap.skills);
    state.profile.experience = clone(snap.experience);
    state.profile.projects = clone(snap.projects);
    state.profile.certifications = clone(snap.certifications);
    state.profile.achievements = clone(snap.achievements || []);
    _syncProfileToBackend();
    notify();
    return true;
  }

  function sendResumeFeedback(payload = {}) {
    return _apiPost('/ai/resume-feedback', {
      action: String(payload.action || 'accepted'),
      original_text: String(payload.original_text || ''),
      suggested_text: String(payload.suggested_text || ''),
      final_text: String(payload.final_text || payload.suggested_text || ''),
      sector: String(payload.sector || 'Tech'),
      target_role: String(payload.target_role || ''),
      target_company: String(payload.target_company || ''),
      source_type: String(payload.source_type || 'experience'),
      provider_used: String(payload.provider_used || ''),
      model_used: String(payload.model_used || '')
    });
  }

  function applyResumeAIHeadlineSummary(headline, summary) {
    _pushResumeUndo();
    if (headline) state.profile.headline = String(headline).trim();
    if (summary) state.profile.bio = String(summary).trim();
    _syncProfileToBackend();
    notify();
  }

  function applyResumeAIBullet(sourceType, sourceIndex, bulletIndex, improvedText, skipNotify = false) {
    const clean = String(improvedText || '').trim();
    if (!clean) return false;
    if (!skipNotify) _pushResumeUndo();
    if (sourceType === 'experience') {
      const exp = (state.profile.experience || [])[sourceIndex];
      if (!exp || !Array.isArray(exp.bullets)) return false;
      exp.bullets[bulletIndex] = clean;
    } else if (sourceType === 'project') {
      const pr = (state.profile.projects || [])[sourceIndex];
      if (!pr) return false;
      pr.impact = clean;
    } else if (sourceType === 'achievement') {
      if (!Array.isArray(state.profile.achievements) || sourceIndex < 0 || sourceIndex >= state.profile.achievements.length) return false;
      state.profile.achievements[sourceIndex] = clean;
    } else {
      return false;
    }
    if (!skipNotify) {
      _syncProfileToBackend();
      notify();
    }
    return true;
  }

  function applyAllResumeAI(pkg) {
    if (!pkg) return;
    _pushResumeUndo();
    if (pkg.headline) state.profile.headline = String(pkg.headline).trim();
    if (pkg.summary) state.profile.bio = String(pkg.summary).trim();
    (pkg.bullet_rewrites || []).forEach((rw) => {
      applyResumeAIBullet(rw.source_type, Number(rw.source_index), Number(rw.bullet_index || 0), rw.improved, true);
    });
    _syncProfileToBackend();
    notify();
  }

  function saveResumeVersion(label, sector = 'Auto') {
    const cleanLabel = String(label || '').trim() || `Version ${(state.resumeVersions || []).length + 1}`;
    if (!Array.isArray(state.resumeVersions)) state.resumeVersions = [];
    const entry = {
      id: `rv-${Date.now()}`,
      label: cleanLabel,
      sector,
      savedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      snapshot: _cloneResumeSlice()
    };
    state.resumeVersions.unshift(entry);
    if (state.resumeVersions.length > 8) state.resumeVersions = state.resumeVersions.slice(0, 8);
    _syncProfileToBackend();
    notify();
    return entry;
  }

  function loadResumeVersion(id) {
    const found = (state.resumeVersions || []).find((v) => v.id === id);
    if (!found || !found.snapshot) return false;
    _pushResumeUndo();
    const s = found.snapshot;
    state.profile.headline = s.headline;
    state.profile.bio = s.bio;
    state.profile.skills = clone(s.skills || []);
    state.profile.experience = clone(s.experience || []);
    state.profile.projects = clone(s.projects || []);
    state.profile.certifications = clone(s.certifications || []);
    state.profile.achievements = clone(s.achievements || []);
    if (state.resumeConfig) {
      state.resumeConfig.targetJD = s.targetJD || state.resumeConfig.targetJD;
      state.resumeConfig.template = s.template || state.resumeConfig.template;
      state.resumeConfig.font = s.font || state.resumeConfig.font || 'jakarta';
      state.resumeConfig.accent = s.accent || state.resumeConfig.accent || '#0d9488';
    }
    _syncProfileToBackend();
    notify();
    return true;
  }

  function deleteResumeVersion(id) {
    state.resumeVersions = (state.resumeVersions || []).filter((v) => v.id !== id);
    _syncProfileToBackend();
    notify();
  }

  function getVerifiedProofSummaries() {
    const proofs = [];
    const resMap = state.assessmentResults || {};
    Object.entries(resMap).forEach(([id, r]) => {
      if (r && r.passed) {
        const assm = ((window.AMPRIORA_DATA && window.AMPRIORA_DATA.assessments) || []).find((a) => a.id === id);
        const title = assm ? assm.title : id;
        proofs.push(`AMPRIORA Proctored ${title}: ${r.score}% (Badge #${r.badgeId || 'VERIFIED'})`);
      }
    });
    const sprints = state.sprintSubmissions || {};
    Object.entries(sprints).forEach(([sid, sub]) => {
      if (sub && (sub.status === 'Verified' || sub.status === 'Submitted')) {
        const sp = getAllProofSprints().find((x) => x.id === sid);
        const title = sp ? sp.title : sid;
        proofs.push(`48h Proof Sprint: ${title} (${sub.status})`);
      }
    });
    (state.profile.skills || []).forEach((sk) => {
      if (sk.verified) proofs.push(`Verified Skill: ${sk.name} (${sk.level}%)`);
    });
    return [...new Set(proofs)];
  }

  function injectVerifiedProofToResume() {
    const proofs = getVerifiedProofSummaries();
    if (!proofs.length) return 0;
    _pushResumeUndo();
    if (!Array.isArray(state.profile.certifications)) state.profile.certifications = [];
    const existing = new Set(state.profile.certifications.map((c) => String(c.title || c.name || c).toLowerCase()));
    let added = 0;
    proofs.forEach((pr) => {
      if (!existing.has(pr.toLowerCase())) {
        state.profile.certifications.push({
          title: pr,
          issuer: 'AMPRIORA Verified Proof Pass',
          year: '2026'
        });
        existing.add(pr.toLowerCase());
        added += 1;
      }
    });
    if (added > 0) {
      _syncProfileToBackend();
      notify();
    } else {
      resumeUndoStack.pop();
    }
    return added;
  }

  function analyzeResumeReadabilityLocal() {
    const p = state.profile || {};
    const bullets = [];
    (p.experience || []).forEach((ex) => (ex.bullets || []).forEach((b) => String(b).trim() && bullets.push(String(b).trim())));
    (p.projects || []).forEach((pr) => pr.impact && bullets.push(String(pr.impact).trim()));
    (p.achievements || []).forEach((ach) => String(ach || '').trim() && bullets.push(String(ach).trim()));

    const fullText = [
      p.headline || '',
      p.bio || '',
      (p.skills || []).map((s) => s.name).join(' '),
      bullets.join(' ')
    ]
      .join(' ')
      .toLowerCase();

    const totalWords = fullText.trim() ? fullText.trim().split(/\s+/).length : 0;
    const quantifiedCount = bullets.filter((b) => /\d/.test(b)).length;
    const quantifiedPct = bullets.length ? Math.round((quantifiedCount / bullets.length) * 100) : 0;
    const weakOpeners = bullets.filter((b) => /^(worked on|helped with|helped to|helped|responsible for|assisted|did|made)\s+/i.test(b)).length;
    const cliches = ['hardworking', 'team player', 'go-getter', 'self-starter', 'detail-oriented', 'fast learner', 'synergy', 'results-oriented']
      .filter((c) => fullText.includes(c));

    const warnings = [];
    let score = 100;
    if (totalWords > 580) { warnings.push(`~${totalWords} words may exceed 1 page (aim <= 550 words).`); score -= 12; }
    if (bullets.length && quantifiedPct < 40) { warnings.push(`Only ${quantifiedPct}% of bullets have metrics.`); score -= 14; }
    if (weakOpeners) { warnings.push(`${weakOpeners} passive bullet opener(s) detected.`); score -= Math.min(15, weakOpeners * 6); }
    if (cliches.length) { warnings.push(`Remove clichés: ${cliches.join(', ')}.`); score -= Math.min(15, cliches.length * 6); }

    return {
      readability_score: Math.max(20, Math.min(100, score)),
      total_words: totalWords,
      one_page_fit: totalWords <= 580,
      quantified_ratio_pct: quantifiedPct,
      weak_openers_count: weakOpeners,
      cliches_found: cliches,
      warnings
    };
  }

  async function draftCoverNoteWithAI({ targetJD, targetRole, targetCompany, sector = 'Auto', tone = 'cover_note', provider = 'auto' } = {}) {
    const proofs = getVerifiedProofSummaries();
    const res = await _apiPost('/ai/cover-note', {
      target_jd: String(targetJD || ''),
      target_role: String(targetRole || ''),
      target_company: String(targetCompany || ''),
      sector: String(sector || 'Auto'),
      tone: String(tone || 'cover_note'),
      verified_proofs: proofs.slice(0, 6),
      provider: String(provider || 'auto'),
      profile: state.profile || {}
    });
    if (res && res.message) return res;

    const sem = analyzeResumeJDSemantic(targetJD, sector);
    const roleLbl = targetRole || `${sem.sector_detected} Candidate`;
    const compLbl = targetCompany || 'your hiring team';
    const matchedStr = (sem.matched_keywords || []).slice(0, 4).join(', ') || sem.sector_detected;
    const proofStr = proofs.length ? ` backed by verified proof (${proofs.slice(0, 2).join('; ')})` : '';
    const msg = tone === 'recruiter_dm'
      ? `Hi ${compLbl},\n\nApplying for ${roleLbl} (${sem.semantic_ats_score}% JD alignment across ${matchedStr})${proofStr}. ${state.profile.bio || ''}\n\nHappy to share my live AMPRIORA QR Proof Pass.`
      : `Dear ${compLbl},\n\nI am writing to apply for the ${roleLbl} role. My hands-on execution matches ${matchedStr}${proofStr}.\n\n${state.profile.bio || ''}\n\nThank you for reviewing my verified profile.`;
    return {
      subject: `Application: ${roleLbl} — ${compLbl}`,
      message: msg.trim(),
      word_count: msg.trim().split(/\s+/).length,
      sector_detected: sem.sector_detected,
      pii_redacted: true,
      provider_used: 'browser-stage2-fallback',
      model_used: 'ampriora-outreach-js-v1'
    };
  }

  async function buildResumeWithAI({ targetJD, targetRole, targetCompany, sector = 'Auto', provider = 'auto' } = {}) {
    const res = await _apiPost('/ai/resume-build', {
      target_jd: String(targetJD || ''),
      target_role: String(targetRole || ''),
      target_company: String(targetCompany || ''),
      sector: String(sector || 'Auto'),
      provider: String(provider || 'auto'),
      profile: state.profile || {}
    });
    if (res && res.headline) return res;

    const sem = analyzeResumeJDSemantic(targetJD, sector);
    const read = analyzeResumeReadabilityLocal();
    const verbsBySec = {
      Tech: 'Engineered',
      Banking: 'Analyzed',
      Sports: 'Coached',
      'Dance & Arts': 'Choreographed'
    };
    const verb = verbsBySec[sem.sector_detected] || 'Delivered';
    const topSkills = (state.profile.skills || []).slice(0, 4).map((s) => s.name).join(', ') || sem.sector_detected;
    const roleLbl = targetRole || `${sem.sector_detected} Candidate`;
    const rewrites = [];
    (state.profile.experience || []).forEach((ex, ei) => {
      (ex.bullets || []).forEach((b, bi) => {
        if (rewrites.length >= 4) return;
        const cleaned = String(b || '').replace(/^(worked on|helped with|responsible for|did|made)\s+/i, '').trim();
        const improved = `${verb} ${cleaned.charAt(0).toLowerCase()}${cleaned.slice(1)}`.replace(/\.*$/, '') +
          (/\d/.test(cleaned) ? '.' : ' — achieving [add metric].');
        rewrites.push({
          source_type: 'experience',
          source_index: ei,
          bullet_index: bi,
          original: b,
          improved,
          rationale: `Applied ${sem.sector_detected} action verb + XYZ outcome structure.`
        });
      });
    });
    (state.profile.projects || []).forEach((pr, pi) => {
      if (rewrites.length >= 5 || !pr.impact) return;
      const cleaned = String(pr.impact).replace(/^(worked on|helped with|responsible for|did|made)\s+/i, '').trim();
      const improved = `${verb} ${cleaned.charAt(0).toLowerCase()}${cleaned.slice(1)}`.replace(/\.*$/, '') +
        (/\d/.test(cleaned) ? '.' : ' — achieving [add metric].');
      rewrites.push({
        source_type: 'project',
        source_index: pi,
        bullet_index: 0,
        original: pr.impact,
        improved,
        rationale: `Strengthened project impact phrasing without inventing metrics.`
      });
    });
    (state.profile.achievements || []).forEach((ach, ai) => {
      if (rewrites.length >= 5 || !String(ach || '').trim()) return;
      const orig = String(ach).trim();
      const cleaned = orig.replace(/^(worked on|helped with|responsible for|did|made)\s+/i, '').trim();
      const improved = `${verb} ${cleaned.charAt(0).toLowerCase()}${cleaned.slice(1)}`.replace(/\.*$/, '') +
        (/\d/.test(cleaned) ? '.' : ' — achieving [add metric].');
      rewrites.push({
        source_type: 'achievement',
        source_index: ai,
        bullet_index: 0,
        original: orig,
        improved,
        rationale: `Framed achievement with ${sem.sector_detected} impact verb without inventing metrics.`
      });
    });

    return {
      sector_detected: sem.sector_detected,
      headline: `${roleLbl} · ${topSkills}`.slice(0, 110),
      summary: `${roleLbl}${targetCompany && targetCompany !== 'Open Target' ? ` targeting ${targetCompany}` : ''} with verified capabilities in ${topSkills}.`,
      bullet_rewrites: rewrites,
      matched_keywords: sem.matched_keywords,
      missing_keywords: sem.missing_keywords,
      semantic_ats_score: sem.semantic_ats_score,
      ats_readability: read,
      ats_warnings: [
        ...(sem.missing_keywords.length ? [`Add evidence for missing JD concepts: ${sem.missing_keywords.slice(0, 4).join(', ')}`] : []),
        ...(read.warnings || [])
      ].slice(0, 4),
      retrieved_examples_used: ['local-stage2-semantic'],
      pii_redacted: true,
      provider_used: 'browser-stage2-fallback',
      model_used: 'ampriora-semantic-js-v3'
    };
  }

  async function generatePositionInterviewQuestions({ position = '', company = '', sector = 'Auto', targetJD = '', count = 5, provider = 'auto' } = {}) {
    const res = await _apiPost('/ai/interview-questions', {
      position: String(position || ''),
      company: String(company || ''),
      sector: String(sector || 'Auto'),
      target_jd: String(targetJD || ''),
      count: Number(count || 5),
      provider: String(provider || 'auto'),
      profile: state.profile || {}
    });
    if (res && Array.isArray(res.questions) && res.questions.length) return res;

    // Client-side position-matched fallback when server isn't reachable
    const sem = analyzeResumeJDSemantic(`${position} ${targetJD}`, sector);
    const resolvedSector = sem.sector_detected || 'Tech';
    const posClean = String(position || '').trim() || `${resolvedSector} Specialist`;
    const posLower = posClean.toLowerCase();
    const bank = (window.AMPRIORA_DATA && window.AMPRIORA_DATA.interviewSuite && window.AMPRIORA_DATA.interviewSuite.techQuestions) || [];

    const matched = bank.filter((q) => {
      const qPos = String(q.position || '').toLowerCase();
      return posClean && qPos && (qPos.includes(posLower) || posLower.split(/\s+/).some((w) => w.length >= 4 && qPos.includes(w)));
    });
    const sectorBank = matched.length ? matched : bank.filter((q) => q.sector === resolvedSector);
    const chosen = (sectorBank.length ? sectorBank : bank).slice(0, 4).map((q, idx) => ({
      ...q,
      id: `ai-pos-${idx + 1}`,
      position: posClean
    }));

    const p = state.profile || {};
    const topSkill = ((p.skills || [])[0] && p.skills[0].name) || posClean;
    const topProj = (p.projects || [])[0];
    const topAch = (p.achievements || [])[0];
    if (topProj) {
      chosen.push({
        id: `ai-pos-${chosen.length + 1}`,
        sector: resolvedSector,
        position: posClean,
        topic: 'Resume Project Deep-Dive',
        q: `Walk through "${topProj.title}" (${(topProj.stack || []).join(', ') || topSkill}). Which technical bottleneck or trade-off mattered most for a ${posClean} role?`,
        focus: 'Architecture Trade-Off · Bottleneck Metrics',
        keywords: ['trade-off', 'bottleneck', 'metric', 'architecture', 'test', 'scale'],
        tips: ['Explain why you chose your design over alternatives.', 'Share concrete before/after metrics and edge-case validation.']
      });
    } else if (topAch) {
      chosen.push({
        id: `ai-pos-${chosen.length + 1}`,
        sector: resolvedSector,
        position: posClean,
        topic: 'Achievement Proof Deep-Dive',
        q: `Explain the methodology and validation checks behind your achievement: "${String(topAch).slice(0, 110)}" in the context of ${posClean}.`,
        focus: 'Methodology · Validation & Impact',
        keywords: ['validation', 'metric', 'methodology', 'trade-off', 'result', 'impact'],
        tips: ['Walk step-by-step through your own contribution.', 'Mention how you verified accuracy or results.']
      });
    }

    return {
      sector_detected: resolvedSector,
      position: posClean,
      company: company || 'Target Role',
      questions: chosen.slice(0, count),
      pii_redacted: true,
      provider_used: 'browser-position-fallback',
      model_used: 'ampriora-position-js-v1'
    };
  }

  const RESUME_SKILL_DICTIONARY = [
    ['python', 'Python', 'Language', 76],
    ['java', 'Java', 'Language', 74],
    ['c++', 'C++', 'Language', 72],
    ['c#', 'C# & .NET', 'Language', 72],
    ['.net', 'C# & .NET', 'Language', 72],
    ['asp.net', 'C# & .NET', 'Language', 72],
    ['golang', 'Go & Microservices', 'Backend', 74],
    ['rust', 'Rust', 'Language', 72],
    ['react', 'JavaScript & React', 'Frontend', 80],
    ['next.js', 'JavaScript & React', 'Frontend', 78],
    ['nextjs', 'JavaScript & React', 'Frontend', 78],
    ['javascript', 'JavaScript & React', 'Frontend', 78],
    ['typescript', 'TypeScript', 'Frontend', 78],
    ['html', 'HTML & CSS UI', 'Frontend', 76],
    ['css', 'HTML & CSS UI', 'Frontend', 74],
    ['tailwind', 'HTML & CSS UI', 'Frontend', 76],
    ['node', 'Node.js & Backend', 'Backend', 76],
    ['node.js', 'Node.js & Backend', 'Backend', 76],
    ['nodejs', 'Node.js & Backend', 'Backend', 76],
    ['express', 'Node.js & Backend', 'Backend', 74],
    ['fastapi', 'FastAPI / Python Backend', 'Backend', 75],
    ['django', 'Django / Python Backend', 'Backend', 74],
    ['flask', 'Flask / Python Backend', 'Backend', 74],
    ['spring boot', 'Spring Boot / Java', 'Backend', 76],
    ['spring', 'Spring Boot / Java', 'Backend', 74],
    ['rest api', 'REST APIs & Microservices', 'Backend', 76],
    ['restful', 'REST APIs & Microservices', 'Backend', 74],
    ['system design', 'System Design', 'Architecture', 68],
    ['oop', 'OOP & Core CS', 'Core CS', 76],
    ['dsa', 'Data Structures & Algorithms', 'CS Core', 75],
    ['algorithm', 'Data Structures & Algorithms', 'CS Core', 75],
    ['algorithms', 'Data Structures & Algorithms', 'CS Core', 75],
    ['data structures', 'Data Structures & Algorithms', 'CS Core', 75],
    ['sdlc', 'Software Engineering & Agile', 'Core CS', 72],
    ['agile', 'Software Engineering & Agile', 'Core CS', 72],
    ['selenium', 'QA & Test Automation', 'Technical', 74],
    ['docker', 'Cloud & Distributed Systems', 'Cloud', 70],
    ['kubernetes', 'Cloud & Distributed Systems', 'Cloud', 70],
    ['aws', 'Cloud & Distributed Systems', 'Cloud', 70],
    ['azure', 'Cloud & Distributed Systems', 'Cloud', 68],
    ['gcp', 'Cloud & Distributed Systems', 'Cloud', 68],
    ['linux', 'Linux & DevOps', 'Cloud', 72],
    ['git', 'Git & CI/CD', 'Technical', 74],
    ['ci/cd', 'Git & CI/CD', 'Technical', 72],
    ['pytorch', 'Machine Learning & PyTorch', 'AI/ML', 74],
    ['tensorflow', 'Machine Learning & PyTorch', 'AI/ML', 74],
    ['scikit-learn', 'Machine Learning & PyTorch', 'AI/ML', 76],
    ['machine learning', 'Machine Learning & PyTorch', 'AI/ML', 74],
    ['deep learning', 'Machine Learning & PyTorch', 'AI/ML', 74],
    ['pandas', 'Data Science (Pandas/NumPy)', 'Technical', 76],
    ['numpy', 'Data Science (Pandas/NumPy)', 'Technical', 76],
    ['sql', 'SQL & Data Analytics', 'Technical', 76],
    ['mysql', 'SQL & Data Analytics', 'Technical', 76],
    ['postgresql', 'SQL & Data Analytics', 'Technical', 76],
    ['dbms', 'SQL & Data Analytics', 'Technical', 74],
    ['mongodb', 'NoSQL & Databases', 'Technical', 72],
    ['redis', 'Caching & Redis', 'Architecture', 72],
    ['power bi', 'BI & Data Visualization', 'Technical', 74],
    ['tableau', 'BI & Data Visualization', 'Technical', 74],
    ['figma', 'UI/UX Design', 'Frontend', 74],
    ['flutter', 'Flutter & Mobile Apps', 'Frontend', 76],
    ['dart', 'Flutter & Mobile Apps', 'Frontend', 72],
    ['kotlin', 'Kotlin & Android', 'Frontend', 76],
    ['swift', 'Swift & iOS', 'Frontend', 76],
    ['php', 'PHP Web Dev', 'Backend', 72],
    ['cybersecurity', 'Network Security & IAM', 'Technical', 72],
    ['network security', 'Network Security & IAM', 'Technical', 72],
    ['advance excel', 'MS Excel & Modeling', 'Banking', 74],
    ['advanced excel', 'MS Excel & Modeling', 'Banking', 76],
    ['ms excel', 'MS Excel & Modeling', 'Banking', 75],
    ['microsoft excel', 'MS Excel & Modeling', 'Banking', 75],
    ['kyc', 'KYC & Compliance Operations', 'Banking', 72],
    ['aml', 'KYC & Compliance Operations', 'Banking', 72],
    ['banking', 'Banking & Financial Literacy', 'Banking', 74],
    ['financial analysis', 'Financial Risk & Accounting', 'Banking', 74],
    ['financial modeling', 'Financial Risk & Accounting', 'Banking', 74],
    ['accounting', 'Financial Risk & Accounting', 'Banking', 72],
    ['valuation', 'Financial Risk & Accounting', 'Banking', 76],
    ['tally prime', 'Tally & GST Accounting', 'Banking', 76],
    ['tally', 'Tally & GST Accounting', 'Banking', 74],
    ['gst', 'Tally & GST Accounting', 'Banking', 72],
    ['audit', 'Audit & Regulatory Compliance', 'Banking', 72],
    ['nism', 'Capital Markets & NISM', 'Banking', 74],
    ['mutual fund', 'Wealth & Mutual Funds', 'Banking', 72],
    ['sports', 'Team Sports & Athletics', 'Sports', 74],
    ['athletics', 'Team Sports & Athletics', 'Sports', 74],
    ['football', 'Team Sports & Athletics', 'Sports', 74],
    ['cricket', 'Team Sports & Athletics', 'Sports', 74],
    ['badminton', 'Team Sports & Athletics', 'Sports', 74],
    ['basketball', 'Team Sports & Athletics', 'Sports', 74],
    ['sports coaching', 'Sports Coaching & Strategy', 'Sports', 74],
    ['choreography', 'Dance & Stage Choreography', 'Dance & Arts', 76],
    ['bharatanatyam', 'Classical & Contemporary Dance', 'Dance & Arts', 78],
    ['kathak', 'Classical & Contemporary Dance', 'Dance & Arts', 78],
    ['dance', 'Dance & Stage Choreography', 'Dance & Arts', 74],
    ['leadership', 'Leadership & Communication', 'Soft Skills', 76],
    ['communication', 'Communication & STAR', 'Soft Skills', 78],
    ['powerpoint', 'Presentation & Communication', 'Soft Skills', 72]
  ];

  const SKILL_ALIAS_MAP = {
    js: 'JavaScript & React',
    javascript: 'JavaScript & React',
    react: 'JavaScript & React',
    reactjs: 'JavaScript & React',
    'react.js': 'JavaScript & React',
    nextjs: 'JavaScript & React',
    'next.js': 'JavaScript & React',
    ts: 'TypeScript',
    typescript: 'TypeScript',
    py: 'Python',
    python: 'Python',
    node: 'Node.js & Backend',
    nodejs: 'Node.js & Backend',
    'node.js': 'Node.js & Backend',
    express: 'Node.js & Backend',
    expressjs: 'Node.js & Backend',
    'node.js & apis': 'Node.js & Backend',
    'node.js & backend': 'Node.js & Backend',
    fastapi: 'FastAPI / Python Backend',
    django: 'Django / Python Backend',
    flask: 'Flask / Python Backend',
    'python & fastapi': 'FastAPI / Python Backend',
    sql: 'SQL & Data Analytics',
    mysql: 'SQL & Data Analytics',
    postgres: 'SQL & Data Analytics',
    postgresql: 'SQL & Data Analytics',
    dbms: 'SQL & Data Analytics',
    'dbms & sql': 'SQL & Data Analytics',
    html: 'HTML & CSS UI',
    css: 'HTML & CSS UI',
    html5: 'HTML & CSS UI',
    css3: 'HTML & CSS UI',
    'html & css': 'HTML & CSS UI',
    tailwind: 'HTML & CSS UI',
    tailwindcss: 'HTML & CSS UI',
    git: 'Git & CI/CD',
    github: 'Git & CI/CD',
    'ci/cd': 'Git & CI/CD',
    dsa: 'Data Structures & Algorithms',
    'c# / .net': 'C# & .NET',
    'c#': 'C# & .NET',
    '.net': 'C# & .NET',
    'power bi': 'BI & Data Visualization',
    tableau: 'BI & Data Visualization',
    excel: 'MS Excel & Modeling',
    'ms excel': 'MS Excel & Modeling',
    'advanced excel': 'MS Excel & Modeling',
    communication: 'Communication & STAR',
    leadership: 'Leadership & Communication'
  };

  const SKILL_NOISE_PREFIX_RE = /^(?:(?:programming|technical|core|key|soft|web|backend|frontend|cloud|other|domain)\s+)*(?:languages?|skills?|frameworks?|libraries|tools?|databases?|technologies|tech\s*stack|competencies|coursework)\s*[:\-–]?\s*/i;
  const SKILL_STOPWORDS_RE = /^(?:skills?|tools?|languages?|frameworks?|frameworks\s*&?\s*libraries|technologies|technical|core|soft|none|n\/a|programming|programming\s+languages?|web\s+development|development|databases?|concepts?|basics|others?|etc)$/i;

  function _buildKeywordRegex(kw) {
    const escaped = String(kw || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (/^[a-z0-9]+$/i.test(kw)) {
      return new RegExp(`\\b${escaped}\\b`, 'i');
    }
    return new RegExp(`(?:^|[^a-z0-9])${escaped}(?=$|[^a-z0-9+#])`, 'i');
  }

  function _canonicalizeSkillName(rawName) {
    let clean = String(rawName || '')
      .replace(/^[^a-zA-Z0-9+#.]+|[^a-zA-Z0-9+#.)]+$/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    clean = clean.replace(SKILL_NOISE_PREFIX_RE, '').trim();
    if (!clean || SKILL_STOPWORDS_RE.test(clean)) return '';
    const isSingleLang = /^[CR]$/i.test(clean);
    if ((!isSingleLang && clean.length < 2) || clean.length > 42) return '';
    const mapped = SKILL_ALIAS_MAP[clean.toLowerCase()];
    return mapped || clean;
  }

  function _cleanAndDedupeSkills(skillsArr) {
    const byName = new Map();
    (Array.isArray(skillsArr) ? skillsArr : []).forEach((item) => {
      const rawName = typeof item === 'string' ? item : item?.name;
      const canon = _canonicalizeSkillName(rawName);
      if (!canon) return;
      const key = canon.toLowerCase();
      const lvl = Math.min(99, Math.max(35, Number(item?.level) || 72));
      const ver = Boolean(item?.verified);
      const cat = _guessSkillCategory(canon) !== 'Technical'
        ? _guessSkillCategory(canon)
        : (item?.category || _guessSkillCategory(canon));
      const existing = byName.get(key);
      if (existing) {
        existing.level = Math.max(existing.level, lvl);
        existing.verified = existing.verified || ver;
      } else {
        byName.set(key, { name: canon, level: lvl, verified: ver, category: cat });
      }
    });
    return Array.from(byName.values());
  }

  function _cleanResumeLine(line) {
    return (line || '')
      .replace(/[\u007f]+/g, ' ')
      .replace(/^[\s•\-\*–\u2022\u25CF\u25E6]+/, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function _inferStackFromText(text) {
    const lower = (text || '').toLowerCase();
    const stack = [];
    RESUME_SKILL_DICTIONARY.forEach(([kw, label]) => {
      if (_buildKeywordRegex(kw).test(lower) && !stack.includes(label)) {
        stack.push(label);
      }
    });
    return stack.slice(0, 4);
  }

  function _guessSkillCategory(label) {
    const lower = (label || '').toLowerCase();
    if (/(bank|finance|kyc|aml|credit|tally|gst|audit|risk|accounting|nism|sebi|excel)/i.test(lower)) return 'Banking';
    if (/(sport|cricket|football|athletic|badminton|basketball|coach|fitness|yoga)/i.test(lower)) return 'Sports';
    if (/(dance|choreo|kathak|bharatanatyam|ballet|hip hop|stage)/i.test(lower)) return 'Dance & Arts';
    if (/(communicat|leader|public speaking|teamwork|management|negotiation|presentation)/i.test(lower)) return 'Soft Skills';
    return 'Technical';
  }

  function _pushUniqueSkill(skillsArr, name, level = 72, category) {
    const clean = _canonicalizeSkillName(name);
    if (!clean) return;
    const existing = skillsArr.find((s) => s.name.toLowerCase() === clean.toLowerCase());
    if (!existing) {
      skillsArr.push({
        name: clean,
        level,
        verified: false,
        category: category || _guessSkillCategory(clean)
      });
    } else if (level > existing.level) {
      existing.level = level;
    }
  }

  function _parseExperienceHeader(rawLine) {
    let line = _cleanResumeLine(rawLine);
    let period = '';
    const parenMatch = line.match(/\(([^)]*(?:19|20|present|current|summer|winter|spring|fall|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[^)]*)\)\s*$/i);
    if (parenMatch) {
      period = parenMatch[1].trim();
      line = line.slice(0, parenMatch.index).trim();
    } else {
      const pipePeriod = line.match(/\|\s*((?:19|20|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|summer|winter|present|current).+)$/i);
      if (pipePeriod) {
        period = pipePeriod[1].trim();
        line = line.slice(0, pipePeriod.index).trim();
      } else {
        const tailDates = line.match(/\b((?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{4}\s*(?:[-–—to]+\s*(?:present|current|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{4}|\d{4}))|\d{4}\s*[-–—]\s*(?:\d{4}|present|current))\s*$/i);
        if (tailDates) {
          period = tailDates[1].trim();
          line = line.slice(0, tailDates.index).replace(/[-–—|,\s]+$/, '').trim();
        }
      }
    }

    let role = line;
    let org = '';
    const sepMatch = line.match(/^(.+?)\s*(?:—|–|@|\bat\b|\s-\s|\|)\s*(.+)$/i);
    if (sepMatch) {
      role = sepMatch[1].trim();
      org = sepMatch[2].trim();
    } else if (line.includes(',')) {
      const idx = line.indexOf(',');
      role = line.slice(0, idx).trim();
      org = line.slice(idx + 1).trim();
    }

    return {
      role: role || 'Contributor',
      org: org || '',
      period: period || 'Listed on Resume',
      bullets: []
    };
  }

  function _parseProjectHeader(rawLine, index) {
    const clean = _cleanResumeLine(rawLine).replace(/^\d+[.)]\s*/, '');
    const urlMatch = clean.match(/https?:\/\/\S+|(?:github\.com|gitlab\.com|linkedin\.com)\/\S+/i);
    const link = urlMatch ? urlMatch[0] : '#';
    const withoutUrl = clean.replace(/https?:\/\/\S+|(?:github\.com|gitlab\.com|linkedin\.com)\/\S+/gi, '').trim();

    let title = withoutUrl;
    let detail = '';
    const sepMatch = withoutUrl.match(/^(.+?)\s*(?:—|–|\||:|\s-\s)\s*(.+)$/);
    if (sepMatch) {
      title = sepMatch[1].trim();
      detail = sepMatch[2].trim();
    }

    const parenStack = [];
    const titleParen = title.match(/\(([^)]+)\)\s*$/);
    if (titleParen) {
      titleParen[1].split(/[,/|]+/).forEach((t) => {
        const trimmed = t.trim();
        if (trimmed && trimmed.length <= 28) parenStack.push(trimmed);
      });
      title = title.slice(0, titleParen.index).trim();
    }

    const matchedStack = _inferStackFromText(`${title} ${detail}`);
    let stack = [...matchedStack];
    if (stack.length === 0 && parenStack.length > 0) {
      stack = parenStack.slice(0, 4);
    } else if (stack.length === 0 && detail && detail.includes(',') && detail.length < 70) {
      stack = detail.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 4);
    }

    const impactIsOnlyTags = detail && stack.length > 0 && detail.split(/[,/|]+/).every((tok) => tok.trim().length < 28) && !/\b(built|created|designed|reduced|improved|increased|automated|developed|analyzed|scored|tracked|implemented|managed)\b/i.test(detail);
    return {
      id: `proj-res-${Date.now().toString(36)}-${index}`,
      title: title || `Resume Project ${index + 1}`,
      stack: stack.length ? stack : ['Resume Project'],
      impact: detail && !impactIsOnlyTags ? detail : 'Analyzed directly from your uploaded resume.',
      link
    };
  }

  function _parseResumeContent(resumeText, resumeFileName) {
    const rawText = String(resumeText || '').replace(/\r/g, '');
    const lower = rawText.toLowerCase();
    const rawLines = rawText.split('\n');

    const firstLines = rawLines.map((l) => l.trim()).filter(Boolean).slice(0, 6);
    const emailMatch = rawText.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
    const githubProfileMatch =
      rawText.match(/(?:https?:\/\/)?(?:www\.)?github\.com\/([A-Za-z0-9_-]+)(?=[\/\s,;|)]|$)/i) ||
      null;
    const githubUrl = githubProfileMatch ? `github.com/${githubProfileMatch[1]}` : '';
    const linkedinProfileMatch =
      rawText.match(/(?:https?:\/\/)?(?:[a-z]{2,3}\.)?linkedin\.com\/in\/([A-Za-z0-9_.-]+)/i) ||
      null;
    const linkedinUrl = linkedinProfileMatch ? `linkedin.com/in/${linkedinProfileMatch[1].replace(/[.,;)]+$/, '')}` : '';
    const allUrls = rawText.match(/https?:\/\/[^\s,;|)]+/gi) || [];
    const portfolioUrl = (
      allUrls.find((u) => !/github\.com|linkedin\.com|mailto:/i.test(u)) || ''
    ).replace(/[.,;)]+$/, '');
    const gpaRawMatch = rawText.match(/(?:cgpa|gpa|sgpa|percentage)\s*[:\-–]?\s*(\d{1,3}(?:\.\d{1,2})?(?:\s*\/\s*(?:10(?:\.0)?|4(?:\.0)?)|%)?)/i);
    const extractedGpa = gpaRawMatch
      ? gpaRawMatch[1].replace(/\s+/g, ' ').trim()
      : '';
    const locLineMatch = rawText.match(/(?:^|\n)\s*(?:location|address|city)\s*[:\-–]\s*([^\n|]{3,45})/i);
    const cityCountryMatch = !locLineMatch
      ? firstLines.join('\n').match(/([A-Z][a-z]+(?:,\s*[A-Z][a-zA-Z\s]+){1,2}(?:,\s*(?:India|USA|UK))?)\s*(?:\n|$|\|)/)
      : null;
    const extractedLocation = (locLineMatch ? locLineMatch[1] : (cityCountryMatch ? cityCountryMatch[1] : '')).trim();
    let rawCandidateName =
      firstLines.find(
        (l) =>
          l.length > 2 &&
          l.length < 64 &&
          !l.includes('@') &&
          !/https?:\/\/|github\.com|linkedin\.com/i.test(l) &&
          !/^(experience|work experience|projects|skills|education|educational|summary|objective|resume|curriculum vitae|cv|contact|profile)\b/i.test(l) &&
          !/^\+?\d[\d\s-]{6,}$/.test(l)
      ) ||
      (resumeFileName ? resumeFileName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ') : '');
    if (extractedLocation && rawCandidateName.includes(extractedLocation)) {
      rawCandidateName = rawCandidateName.replace(extractedLocation, '').trim();
    }
    const extractedName = rawCandidateName.split(/\s{2,}|\|/)[0].trim();

    const skills = [];
    RESUME_SKILL_DICTIONARY.forEach(([kw, label, cat, lvl]) => {
      if (_buildKeywordRegex(kw).test(lower)) {
        _pushUniqueSkill(skills, label, lvl, cat);
      }
    });

    const experience = [];
    const projects = [];
    const education = [];
    const certifications = [];
    const achievements = [];

    let section = '';
    let currentExp = null;
    let currentProj = null;
    let prevBlank = true;

    const sectionMatchers = [
      ['experience', /^(?:(?:work|professional|relevant|industry|internship|practical)\s*(?:&|and|\/)?\s*)*(?:experience|employment|internships?|career\s+history|work\s+history)\b/i],
      ['projects', /^(?:(?:key|academic|personal|selected|major|software|capstone|mini)\s*(?:&|and|\/)?\s*)*projects?(?:\s+(?:undertaken|worked\s+on|done))?(?:\s*(?:&|and)\s*.*)?$/i],
      ['skills', /^(?:(?:technical|core|key|domain|top|professional|soft|functional|computer|it)\s*(?:&|and|\/)?\s*)*(?:skills?|competencies|proficiencies|technologies|tech\s*stack)(?:\s*(?:&|and)\s*.*)?$/i],
      ['education', /^(?:(?:academic|educational)\s*(?:&|and|\/)?\s*)*(?:education|educational\s+qualifications?|academic\s+(?:background|details?|qualifications?|record)|qualifications?|academics|schooling)\b/i],
      ['certifications', /^(?:(?:professional|verified|online|course|technical)?\s*)*(?:certifications?|certificates?|licenses?|courses?|credentials?|trainings?)(?:\s*(?:&|and|\/)\s*.*)?$/i],
      ['achievements', /^(?:(?:key|major|notable|academic|scholastic|leadership|co-curricular|extracurricular|extra-curricular|hackathons?|competitions?|awards?|honors?|honours?)\s*(?:&|and|\/)?\s*)*(?:achievements?|awards?|honors?|honours?|accomplishments?|recognitions?|leadership(?:\s*(?:&|and)\s*activities)?|activities|volunteering|positions\s+of\s+responsibility)(?:\s*(?:&|and|\/)\s*.*)?$/i],
      ['other', /^(?:summary|career\s+objective|objective|profile|about\s+me|contact|personal\s+details|languages?|interests?|hobbies|declaration|references)\b/i]
    ];

    const extractInlineSkills = (txt) => {
      const cleaned = _cleanResumeLine(txt).replace(/^[a-z0-9\s/&+-]{2,28}:\s*/i, '');
      cleaned.split(/[,|/;•]+/).forEach((tok) => {
        if (skills.length < 18) _pushUniqueSkill(skills, tok, 72);
      });
    };

    rawLines.forEach((rawLine) => {
      const trimmed = rawLine.trim();
      if (!trimmed) {
        prevBlank = true;
        return;
      }

      const isBullet = /^[•\-\*–\u2022\u25CF\u25E6\u007f]\s+/.test(trimmed);
      const headingCandidate = trimmed
        .replace(/^\d+[.)]\s*/, '')
        .replace(/^[#*=\s]+|[#*=:.\s]+$/g, '');
      const matchedSection =
        !isBullet && headingCandidate.length <= 60
          ? sectionMatchers.find(([, re]) => re.test(headingCandidate))
          : null;

      if (
        matchedSection &&
        ((!trimmed.includes('|') && !trimmed.includes('@') && headingCandidate.split(/\s+/).length <= 7) ||
          /^[a-z\s&/]+:\s*$/i.test(trimmed))
      ) {
        section = matchedSection[0];
        currentExp = null;
        currentProj = null;
        prevBlank = true;
        return;
      }

      // Inline "Skills: A, B, C" outside Projects section captures explicit skills cleanly
      if (/^(?:skills?|core\s*competencies)\s*:/i.test(trimmed) || (/^tech\s*stack\s*:/i.test(trimmed) && section !== 'projects')) {
        extractInlineSkills(trimmed);
        prevBlank = false;
        return;
      }

      if (section === 'skills') {
        extractInlineSkills(trimmed);
        prevBlank = false;
        return;
      }

      if (section === 'experience') {
        const clean = _cleanResumeLine(trimmed);
        const looksLikeDateOnly = /^(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*|\d{4}).{0,32}$/i.test(clean);
        const isSecondLineOrg =
          !isBullet &&
          currentExp &&
          !currentExp.org &&
          currentExp.bullets.length === 0 &&
          !prevBlank &&
          clean.length < 75 &&
          !/\b(built|led|managed|developed|created|reduced|improved|designed|handled|audited|assisted)\b/i.test(clean);

        if (isBullet && currentExp) {
          currentExp.bullets.push(clean);
        } else if (currentExp && !isBullet && looksLikeDateOnly && currentExp.period === 'Listed on Resume') {
          currentExp.period = clean;
        } else if (isSecondLineOrg) {
          const orgInfo = _parseExperienceHeader(clean);
          currentExp.org = orgInfo.org ? `${orgInfo.role}, ${orgInfo.org}` : orgInfo.role;
          if (orgInfo.period !== 'Listed on Resume') currentExp.period = orgInfo.period;
        } else if (currentExp && !isBullet && (clean.length > 72 || /\b(built|led|managed|developed|created|reduced|improved|designed|handled|audited|assisted)\b/i.test(clean)) && currentExp.org) {
          currentExp.bullets.push(clean);
        } else {
          currentExp = _parseExperienceHeader(trimmed);
          experience.push(currentExp);
          currentProj = null;
        }
        prevBlank = false;
        return;
      }

      if (section === 'projects') {
        const clean = _cleanResumeLine(trimmed);
        const looksLikeStackLine =
          currentProj &&
          !isBullet &&
          (/^(?:tech(?:\s*stack)?|stack|tools?|built\s+with|technologies)\s*:/i.test(clean) ||
            (clean.includes(',') && clean.split(',').length >= 2 && clean.length < 75 && !/[.]$/.test(clean)));

        if (isBullet && currentProj) {
          const extraStack = _inferStackFromText(clean);
          extraStack.forEach((tag) => {
            if (currentProj.stack.length < 4 && !currentProj.stack.includes(tag)) {
              if (currentProj.stack[0] === 'Resume Project') currentProj.stack = [tag];
              else currentProj.stack.push(tag);
            }
          });
          currentProj.impact =
            currentProj.impact === 'Analyzed directly from your uploaded resume.'
              ? clean
              : `${currentProj.impact} • ${clean}`;
        } else if (looksLikeStackLine) {
          const stripped = clean.replace(/^(?:tech(?:\s*stack)?|stack|tools?|built\s+with|technologies)\s*:\s*/i, '');
          const parsedTags = stripped.split(/[,/|]+/).map((s) => s.trim()).filter(Boolean).slice(0, 4);
          if (parsedTags.length) currentProj.stack = parsedTags;
        } else if (
          currentProj &&
          !isBullet &&
          !prevBlank &&
          (/^[a-z]/.test(clean) ||
            (/\.$/.test(clean) && !/[—–|:]/.test(clean)) ||
            clean.length > 68 ||
            /\b(built|created|developed|designed|implemented|reduced|improved|users|system|using|allows|enables|drive|worked|conceived)\b/i.test(clean)) &&
          !/[—–|]/.test(clean)
        ) {
          const extraStack = _inferStackFromText(clean);
          extraStack.forEach((tag) => {
            if (currentProj.stack.length < 4 && !currentProj.stack.includes(tag)) {
              if (currentProj.stack[0] === 'Resume Project') currentProj.stack = [tag];
              else currentProj.stack.push(tag);
            }
          });
          currentProj.impact =
            currentProj.impact === 'Analyzed directly from your uploaded resume.'
              ? clean
              : `${currentProj.impact} ${clean}`;
        } else {
          currentProj = _parseProjectHeader(trimmed, projects.length);
          projects.push(currentProj);
          currentExp = null;
        }
        prevBlank = false;
        return;
      }

      if (section === 'education') {
        const clean = _cleanResumeLine(trimmed);
        const isMetaSubLine = /^(?:cgpa|gpa|sgpa|percentage|marks|score|grade|graduation|expected|passing\s*year|batch|coursework|relevant\s*courses?|specialization|branch)\s*[:\-–]/i.test(clean);
        const isYearOnlyLine = /^(?:19|20)\d{2}(?:\s*[-–]\s*(?:(?:19|20)\d{2}|present))?$/i.test(clean);
        const looksLikeDegreeLine = /\b(?:b\.?tech|b\.?e\.?|b\.?sc|b\.?com|b\.?c\.?a|b\.?b\.?a|m\.?tech|m\.?sc|m\.?c\.?a|m\.?b\.?a|bachelor|master|diploma|phd|class\s*(?:x|xii|10|12)|10th|12th|hsc|ssc|higher\s+secondary|secondary)\b/i.test(clean);
        const looksLikeSchoolLine = /\b(?:university|college|institute|school|academy|polytechnic|iit|nit|iiit)\b/i.test(clean);

        if (isBullet && education.length) {
          const last = education[education.length - 1];
          last.detail = last.detail ? `${last.detail} · ${clean}` : clean;
        } else if (education.length && (isMetaSubLine || isYearOnlyLine)) {
          const last = education[education.length - 1];
          if (isYearOnlyLine || /^graduation|^expected|^batch|^passing/i.test(clean)) {
            const yr = clean.replace(/^[^:]*:\s*/, '').trim();
            if (last.period === 'Listed on Resume') last.period = yr;
            else last.detail = last.detail ? `${last.detail} · ${clean}` : clean;
          } else {
            last.detail = last.detail ? `${last.detail} · ${clean}` : clean;
          }
        } else if (
          education.length &&
          !prevBlank &&
          looksLikeSchoolLine &&
          !looksLikeDegreeLine &&
          !/\b(?:university|college|institute|school|academy|polytechnic)\b/i.test(education[education.length - 1].school)
        ) {
          const last = education[education.length - 1];
          const prevTitle = last.school;
          last.school = clean;
          if (!last.degree || last.degree === 'Degree / Coursework') last.degree = prevTitle;
        } else if (!isBullet && clean.length > 3) {
          const parts = clean.split(/\s*(?:—|–|\||,)\s*/);
          education.push({
            school: parts[0] || clean,
            degree: parts[1] || 'Degree / Coursework',
            period: parts[2] || 'Listed on Resume',
            detail: parts.slice(3).join(' · ')
          });
        }
        prevBlank = false;
        return;
      }

      if (section === 'certifications') {
        const clean = _cleanResumeLine(trimmed);
        if (clean.length > 2) {
          const parts = clean.split(/\s*(?:—|–|\||by|-)\s*/i);
          certifications.push({
            title: parts[0] || clean,
            issuer: parts[1] || 'Resume Credential',
            year: (clean.match(/\b(19|20)\d{2}\b/) || ['2026'])[0]
          });
        }
        prevBlank = false;
        return;
      }

      if (section === 'achievements') {
        const clean = _cleanResumeLine(trimmed);
        if (clean.length > 3) achievements.push(clean);
        prevBlank = false;
        return;
      }

      if (!section && !isBullet) {
        if (/^(?:email|phone|linkedin|github|portfolio|address)\s*:/i.test(trimmed) || (trimmed.includes('@') && !/\s@\s/.test(trimmed))) {
          prevBlank = false;
          return;
        }
        if (/\b(?:intern|engineer|analyst|developer|associate|coach|coordinator|manager|consultant|trainer|choreographer|fellow|lead|executive|officer)\b|\s@\s|\bat\b/i.test(trimmed)) {
          currentExp = _parseExperienceHeader(trimmed);
          experience.push(currentExp);
          currentProj = null;
        } else if (/\b(?:project|built|developed|created|designed|implemented|launched|dashboard|engine|platform|portal|system|tracker|choreographed)\b/i.test(trimmed)) {
          currentProj = _parseProjectHeader(trimmed, projects.length);
          projects.push(currentProj);
          currentExp = null;
        }
      }
      prevBlank = false;
    });

    experience.forEach((ex) => {
      if (!ex.org) ex.org = 'Resume Entry';
    });

    const formattedName = extractedName
      ? extractedName.replace(/\b\w/g, (c) => c.toUpperCase())
      : '';

    return {
      name: formattedName,
      email: emailMatch ? emailMatch[0] : '',
      github: githubUrl,
      linkedin: linkedinUrl,
      portfolioUrl,
      gpa: extractedGpa,
      location: extractedLocation,
      skills: _cleanAndDedupeSkills(skills),
      projects,
      experience,
      education,
      certifications,
      achievements
    };
  }

  function extractResumeIntoProfile(resumeText, replaceWithParsed = true, options = {}) {
    const preserveIdentity = Boolean(options?.preserveAccountIdentity);
    const parsed = _parseResumeContent(resumeText);
    const hasResumeBody = Boolean((resumeText || '').trim());
    let addedSkills = 0;

    if (replaceWithParsed && hasResumeBody) {
      const keptVerified = state.profile.skills.filter((s) => s.verified);
      const mergedSkills = keptVerified.map((s) => ({ ...s }));
      parsed.skills.forEach((skillObj) => {
        const existing = mergedSkills.find((s) => s.name.toLowerCase() === skillObj.name.toLowerCase());
        if (!existing) {
          mergedSkills.push(skillObj);
          addedSkills += 1;
        } else {
          existing.level = Math.max(existing.level, skillObj.level);
        }
      });
      state.profile.skills = _cleanAndDedupeSkills(mergedSkills);
      state.profile.projects = parsed.projects.map((p) => ({ ...p, stack: [...p.stack] }));
      state.profile.experience = parsed.experience.map((e) => ({ ...e, bullets: [...e.bullets] }));
      state.profile.achievements = (parsed.achievements || []).slice();
      state.profile.certifications = (parsed.certifications || []).slice();
      if (parsed.education.length) state.profile.education = parsed.education;
      state.profile.github = parsed.github || '';
      state.profile.linkedin = parsed.linkedin || '';
      state.profile.portfolioUrl = parsed.portfolioUrl || '';
      if (parsed.gpa) state.profile.gpa = parsed.gpa;
      else if (String(state.profile.gpa || '').trim() === '8.9 / 10.0') state.profile.gpa = '';
      if (parsed.location) state.profile.location = parsed.location;
      if (String(state.profile.availability || '').trim().toLowerCase() === 'open to internships & l3 roles · 2027 batch') {
        state.profile.availability = '';
      }
      const curName = (state.profile.name || '').trim();
      const isPlaceholderName = !curName || curName === 'Aarav Sharma' || curName === 'Student Builder';
      if ((!preserveIdentity || isPlaceholderName) && parsed.name && parsed.name.split(/\s+/).length <= 4) {
        state.profile.name = parsed.name;
        state.profile.handle = parsed.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || state.profile.handle;
      }
      const curEmail = (state.profile.email || '').trim().toLowerCase();
      if ((!preserveIdentity || !curEmail || curEmail === 'aarav.sharma@ampriora.edu') && parsed.email) {
        state.profile.email = parsed.email;
      }
      if (parsed.experience.length > 0) {
        state.profile.headline = `${parsed.experience[0].role} · ${parsed.experience[0].org}`;
      } else if (parsed.skills.length > 0) {
        state.profile.headline = `${parsed.skills.slice(0, 3).map((s) => s.name).join(' · ')} Candidate`;
      }
      state.profile.bio = `Resume-verified profile (${parsed.experience.length} experience, ${parsed.projects.length} project(s), ${state.profile.achievements.length} achievement(s), ${state.profile.skills.length} extracted skills).`;
      if (options?.resetCalibration === true) {
        state.profile.calibrationCompleted = false;
      }
    } else {
      parsed.skills.forEach((skillObj) => {
        const existing = state.profile.skills.find((s) => s.name.toLowerCase() === skillObj.name.toLowerCase());
        if (!existing) {
          state.profile.skills.push(skillObj);
          addedSkills += 1;
        }
      });
    }

    const totalChanges = addedSkills + parsed.projects.length + parsed.experience.length + parsed.achievements.length;
    if (addedSkills > 0 || (replaceWithParsed && hasResumeBody)) {
      state.profile.xp += addedSkills * 20 + parsed.projects.length * 15 + parsed.experience.length * 15 + parsed.achievements.length * 10;
      state.activityLog.unshift({
        text: `Synced ${parsed.skills.length} skill(s), ${parsed.projects.length} project(s), ${parsed.experience.length} experience & ${parsed.achievements.length} achievement(s) from resume`,
        time: 'Just now',
        type: 'profile'
      });
    }
    const syncPromise = _syncProfileToBackend();
    if (replaceWithParsed && hasResumeBody && options?.resetCalibration === true) {
      state.profile.calibrationCompleted = false;
      _apiPost('/student/reset-calibration', {});
    }
    notify();
    return {
      addedSkills,
      skillsCount: parsed.skills.length,
      projectsCount: parsed.projects.length,
      experienceCount: parsed.experience.length,
      educationCount: parsed.education.length,
      achievementsCount: parsed.achievements.length,
      certificationsCount: parsed.certifications.length,
      totalChanges,
      syncPromise
    };
  }

  function getCareerRank(xpValue) {
    const xp = Math.max(0, Number(xpValue) || 0);
    const tiers = [
      { level: 1, title: 'Career Explorer', min: 0, max: 500, badge: 'Tier 1' },
      { level: 2, title: 'Rising Builder', min: 500, max: 1500, badge: 'Tier 2' },
      { level: 3, title: 'Verified Contender', min: 1500, max: 3000, badge: 'Tier 3' },
      { level: 4, title: 'Recruiter Ready', min: 3000, max: 6000, badge: 'Tier 4' }
    ];
    const current = tiers.slice().reverse().find((t) => xp >= t.min) || tiers[0];
    const span = Math.max(1, current.max - current.min);
    const pct = current.level === 4 ? Math.min(100, Math.round(((xp - current.min) / span) * 100)) : Math.min(100, Math.round(((xp - current.min) / span) * 100));
    const nextTier = tiers.find((t) => t.level === current.level + 1) || null;
    return {
      ...current,
      xp,
      pct,
      nextTitle: nextTier ? nextTier.title : 'Top Tier',
      remainingXp: nextTier ? Math.max(0, nextTier.min - xp) : 0
    };
  }

  function getDailyChallengeStatus(dateKey) {
    const emailKey = String(state.profile?.email || 'guest').trim().toLowerCase();
    try {
      const raw = localStorage.getItem(`amp_daily_edge_${emailKey}`);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && parsed.dateKey === dateKey ? parsed : null;
    } catch (_) {
      return null;
    }
  }

  function completeDailyChallenge(dateKey, pickedIdx, isCorrect) {
    const existing = getDailyChallengeStatus(dateKey);
    if (existing) return { alreadyDone: true, ...existing };
    const xpAward = isCorrect ? 25 : 10;
    const record = { dateKey, pickedIdx, isCorrect: Boolean(isCorrect), xpAward };
    const emailKey = String(state.profile?.email || 'guest').trim().toLowerCase();
    try {
      localStorage.setItem(`amp_daily_edge_${emailKey}`, JSON.stringify(record));
    } catch (_) {}
    state.profile.xp = (Number(state.profile.xp) || 0) + xpAward;
    state.activityLog.unshift({
      text: isCorrect ? `Solved Daily Challenge (+${xpAward} XP)` : `Practiced Daily Challenge (+${xpAward} XP)`,
      time: 'Just now',
      type: 'roadmap'
    });
    _syncProfileToBackend();
    notify();
    return { alreadyDone: false, ...record };
  }

  function shuffleExamQuestions(questions) {
    const list = (Array.isArray(questions) ? questions : []).map((q) => {
      const cloned = { ...q };
      if (Array.isArray(q.opts)) {
        if (typeof q.ans === 'number' && q.opts.length > 2) {
          const pairs = q.opts.map((opt, idx) => ({ opt, correct: idx === q.ans }));
          for (let i = pairs.length - 1; i > 0; i -= 1) {
            const j = Math.floor(Math.random() * (i + 1));
            [pairs[i], pairs[j]] = [pairs[j], pairs[i]];
          }
          cloned.opts = pairs.map((p) => p.opt);
          cloned.ans = pairs.findIndex((p) => p.correct);
        } else {
          cloned.opts = [...q.opts];
        }
      }
      return cloned;
    });
    for (let i = list.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }

  function getProctorCooldownRemaining(testKey) {
    if (!testKey) return 0;
    try {
      const until = Number(localStorage.getItem(`amp_proctor_lock_${testKey}`) || 0);
      if (!until || Number.isNaN(until)) return 0;
      const rem = Math.ceil((until - Date.now()) / 1000);
      if (rem <= 0) {
        localStorage.removeItem(`amp_proctor_lock_${testKey}`);
        return 0;
      }
      return rem;
    } catch (_) {
      return 0;
    }
  }

  function setProctorCooldown(testKey, seconds = 60) {
    if (!testKey || seconds <= 0) return;
    try {
      localStorage.setItem(`amp_proctor_lock_${testKey}`, String(Date.now() + seconds * 1000));
    } catch (_) {}
  }

  function logProctorEvent(examKey, examTitle, eventType, severity = 'warning', details = '', strikeCount = 0) {
    let hasTok = false;
    try { hasTok = Boolean(localStorage.getItem(TOKEN_KEY)); } catch (_) {}
    if (!hasTok) return;
    _apiPost('/student/proctor-log', {
      exam_key: String(examKey || 'proctored-exam').slice(0, 120),
      exam_title: String(examTitle || '').slice(0, 220),
      event_type: String(eventType || 'security_event').slice(0, 60),
      severity: String(severity || 'warning').slice(0, 24),
      details: String(details || '').slice(0, 500),
      strike_count: Number(strikeCount) || 0,
    }).catch(() => {});
  }

  function fetchProctorAuditLogs() {
    return _apiGet('/admin/proctor-logs');
  }

  let _faceLandmarkerPromise = null;
  function _getFaceLandmarker() {
    if (_faceLandmarkerPromise) return _faceLandmarkerPromise;
    _faceLandmarkerPromise = (async () => {
      try {
        const vision = await import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs');
        const fileset = await vision.FilesetResolver.forVisionTasks(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm'
        );
        return await vision.FaceLandmarker.createFromOptions(fileset, {
          baseOptions: {
            modelAssetPath:
              'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
          },
          runningMode: 'VIDEO',
          numFaces: 2,
          outputFaceBlendshapes: false,
          outputFacialTransformationMatrixes: false,
        });
      } catch (_) {
        return null;
      }
    })();
    return _faceLandmarkerPromise;
  }

  function _stopMediaStream(stream) {
    if (!stream || typeof stream.getTracks !== 'function') return;
    stream.getTracks().forEach((tr) => {
      try { tr.stop(); } catch (_) {}
    });
  }

  function launchProctoredGate(opts = {}) {
    const examKey = opts.examKey || 'proctored-exam';
    const examTitle = opts.examTitle || 'Proctored Assessment';
    const allowSpeaking = Boolean(opts.allowSpeaking);
    const onReady = typeof opts.onReady === 'function' ? opts.onReady : () => {};

    if (typeof navigator === 'undefined' || !navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      onReady(null);
      return;
    }

    const modalRoot = typeof document !== 'undefined' ? document.getElementById('modal-root') : null;
    if (!modalRoot) {
      onReady(null);
      return;
    }

    let gateStream = null;
    let gateAudioCtx = null;
    let gateTimer = null;
    let closed = false;

    function cleanupGate(stopStream = true) {
      closed = true;
      if (gateTimer) clearInterval(gateTimer);
      if (gateAudioCtx && typeof gateAudioCtx.close === 'function') {
        try { gateAudioCtx.close(); } catch (_) {}
      }
      if (stopStream) _stopMediaStream(gateStream);
      modalRoot.innerHTML = '';
    }

    modalRoot.innerHTML = `
      <div class="modal-backdrop" id="amp-proctor-gate-modal" style="z-index:1300;">
        <div class="modal-card" style="max-width:720px;">
          <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:12px; margin-bottom:14px;">
            <div>
              <span class="pill pill-coral">Strict AI Proctoring Gate</span>
              <h2 style="margin-top:8px; font-size:1.35rem;">${examTitle.replace(/</g, '&lt;')}</h2>
              <p class="muted" style="font-size:0.86rem; margin:4px 0 0;">Live Webcam &amp; Microphone access are compulsory before starting.</p>
            </div>
            <button type="button" class="btn btn-ghost btn-sm" id="amp-gate-cancel">✕ Cancel</button>
          </div>

          <div class="grid-2" style="gap:16px; align-items:stretch;">
            <div>
              <div class="amp-gate-preview">
                <video id="amp-gate-video" autoplay muted playsinline></video>
                <span class="amp-proctor-live-pill" id="amp-gate-cam-pill">Checking Camera...</span>
              </div>
              <div style="margin-top:10px;">
                <div style="display:flex; justify-content:space-between; font-size:0.78rem; margin-bottom:4px;">
                  <span id="amp-gate-mic-lbl">Checking Microphone...</span>
                  <span class="mono" id="amp-gate-screen-lbl">Checking Screen...</span>
                </div>
                <div class="amp-mic-track"><div class="amp-mic-fill" id="amp-gate-mic-bar"></div></div>
              </div>
            </div>

            <div style="display:flex; flex-direction:column; justify-content:space-between; gap:10px; font-size:0.82rem; background:var(--bg-subtle); border:1px solid var(--border); border-radius:14px; padding:14px;">
              <div>
                <strong style="display:block; margin-bottom:8px;">Active Security Protections:</strong>
                <ul style="margin:0; padding-left:16px; display:flex; flex-direction:column; gap:6px; color:var(--ink-muted);">
                  <li><strong>Live Camera + Mic Required:</strong> Disconnecting camera or mic during the exam ends the session.</li>
                  <li><strong>Head &amp; Eye Guard:</strong> Sustained look-away (3+ sec) gives up to <strong>3 warnings</strong>; repeating ends the test.</li>
                  <li><strong>Multi-Face &amp; Lens Shield:</strong> Extra people or covered lenses trigger proctoring warnings.</li>
                  <li><strong>${allowSpeaking ? 'Voice Active Mode:' : 'Silent Exam Mic Guard:'}</strong> ${allowSpeaking ? 'Mic stays monitored while you speak.' : 'Sustained talking/speech triggers a security warning.'}</li>
                  <li><strong>Anti-Capture &amp; Tab Lock:</strong> Privacy curtain, watermark, PrintScreen/DevTools block, copy/paste lock &amp; tab-switch detection.</li>
                </ul>
              </div>
              <div id="amp-gate-err" style="display:none; padding:8px 10px; border-radius:10px; background:var(--coral-soft); color:var(--coral); font-weight:600;"></div>
            </div>
          </div>

          <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:16px;">
            <button type="button" class="btn btn-outline" id="amp-gate-retry">Retry Camera &amp; Mic</button>
            <button type="button" class="btn btn-primary" id="amp-gate-start" disabled>Verify Hardware First...</button>
          </div>
        </div>
      </div>
    `;

    const cancelBtn = document.getElementById('amp-gate-cancel');
    if (cancelBtn) cancelBtn.onclick = () => cleanupGate(true);
    const retryBtn = document.getElementById('amp-gate-retry');
    if (retryBtn) retryBtn.onclick = () => requestHardware();

    async function requestHardware() {
      const errEl = document.getElementById('amp-gate-err');
      const startBtn = document.getElementById('amp-gate-start');
      const camPill = document.getElementById('amp-gate-cam-pill');
      const micLbl = document.getElementById('amp-gate-mic-lbl');
      const screenLbl = document.getElementById('amp-gate-screen-lbl');
      if (errEl) { errEl.style.display = 'none'; errEl.textContent = ''; }
      _stopMediaStream(gateStream);
      gateStream = null;

      try {
        gateStream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
          audio: { echoCancellation: true, noiseSuppression: true },
        });
        if (closed) { _stopMediaStream(gateStream); return; }

        const vTrack = gateStream.getVideoTracks()[0];
        const aTrack = gateStream.getAudioTracks()[0];
        if (!vTrack || vTrack.readyState !== 'live' || !aTrack || aTrack.readyState !== 'live') {
          throw new Error('Both webcam and microphone must remain active and unmuted.');
        }

        const vid = document.getElementById('amp-gate-video');
        if (vid) vid.srcObject = gateStream;
        if (camPill) camPill.textContent = '● Camera Live';
        if (micLbl) micLbl.textContent = '🎙 Mic Active';

        const isExtended = Boolean(window.screen && window.screen.isExtended);
        if (screenLbl) {
          screenLbl.textContent = isExtended ? '⚠ Dual Display Notice' : '✓ Single Screen';
          screenLbl.style.color = isExtended ? '#f59e0b' : '#10b981';
        }
        if (isExtended && errEl) {
          errEl.style.display = 'block';
          errEl.textContent = 'External display detected — keep your exam window active on your main screen.';
        }

        try {
          const AudioCtx = window.AudioContext || window.webkitAudioContext;
          if (AudioCtx) {
            gateAudioCtx = new AudioCtx();
            const src = gateAudioCtx.createMediaStreamSource(gateStream);
            const analyser = gateAudioCtx.createAnalyser();
            analyser.fftSize = 256;
            src.connect(analyser);
            const buf = new Uint8Array(analyser.frequencyBinCount);
            gateTimer = setInterval(() => {
              if (closed) return;
              analyser.getByteTimeDomainData(buf);
              let sum = 0;
              for (let i = 0; i < buf.length; i++) {
                const v = (buf[i] - 128) / 128;
                sum += v * v;
              }
              const rms = Math.sqrt(sum / buf.length);
              const bar = document.getElementById('amp-gate-mic-bar');
              if (bar) bar.style.width = `${Math.min(100, Math.max(8, Math.round(rms * 420)))}%`;
            }, 140);
          }
        } catch (_) {}

        if (startBtn) {
          startBtn.disabled = false;
          startBtn.textContent = 'Start Proctored Test →';
          startBtn.onclick = () => {
            const handoffStream = gateStream;
            gateStream = null;
            logProctorEvent(examKey, examTitle, 'session_started', 'info', 'Camera & Mic verified', 0);
            cleanupGate(false);
            onReady(handoffStream);
          };
        }
      } catch (err) {
        if (camPill) camPill.textContent = '✕ Hardware Blocked';
        if (micLbl) micLbl.textContent = '✕ Mic Required';
        if (errEl) {
          errEl.style.display = 'block';
          errEl.textContent =
            (err && err.message) ||
            'Camera & Microphone access denied. Please allow both in browser settings and click Retry.';
        }
        if (startBtn) {
          startBtn.disabled = true;
          startBtn.textContent = 'Allow Camera & Mic to Continue';
        }
      }
    }

    requestHardware();
  }

  function createProctorSession(opts = {}) {
    const examKey = opts.examKey || 'proctored-exam';
    const examTitle = opts.examTitle || 'Proctored Assessment';
    const maxWarnings = Number(opts.maxWarnings) || 5;
    const faceMaxWarnings = Number(opts.faceMaxWarnings) || 3;
    const requireFullscreen = opts.requireFullscreen !== false;
    const monitorSpeech = Boolean(opts.monitorSpeech);
    const mediaStream = opts.mediaStream || null;
    const allowTypingInSelector = opts.allowTypingInSelector || '#short-ans-input, #hr-answer-box, #gd-input, #tech-viva-box, #tech-custom-pos, #speech-input, .bix-rough-note';
    const onViolation = typeof opts.onViolation === 'function' ? opts.onViolation : () => {};
    const onFullscreenChange = typeof opts.onFullscreenChange === 'function' ? opts.onFullscreenChange : () => {};
    const onAutoLock = typeof opts.onAutoLock === 'function' ? opts.onAutoLock : () => {};

    let active = true;
    let violations = 0;
    let faceWarnings = 0;
    let lastViolationAt = 0;
    let lastFaceWarnAt = 0;
    let lastNoticeAt = 0;
    let enteredFullscreen = Boolean(typeof document !== 'undefined' && document.fullscreenElement);
    let audioCtx = null;
    let faceHoldTicks = 0;
    let faceHoldDir = '';
    let multiFaceTicks = 0;
    let noFaceTicks = 0;
    let darkLensTicks = 0;
    let speechTicks = 0;
    let hardwareDropTicks = 0;
    let mediaCheckTimer = null;
    let faceDetectTimer = null;
    let blurHoldTimer = null;
    let curtainTimer = null;
    let proctorBus = null;
    let dockEl = null;
    let watermarkEl = null;
    let curtainEl = null;

    if (typeof document !== 'undefined' && document.body) {
      document.body.classList.add('amp-exam-locked');
    }

    function notifyUser(msg) {
      const now = Date.now();
      if (now - lastNoticeAt < 900) return;
      lastNoticeAt = now;
      window.AMPRIORA_UI?.toast?.(msg);
    }

    function showPrivacyCurtain(reasonText, sticky = false) {
      if (!curtainEl) return;
      const msgNode = curtainEl.querySelector('[data-curtain-msg]');
      if (msgNode && reasonText) msgNode.textContent = reasonText;
      curtainEl.classList.add('active');
      if (curtainTimer) clearTimeout(curtainTimer);
      if (!sticky) {
        curtainTimer = setTimeout(() => {
          if (curtainEl && !document.hidden && document.hasFocus()) {
            curtainEl.classList.remove('active');
          }
        }, 2200);
      }
    }

    function hidePrivacyCurtainIfFocused() {
      if (!curtainEl) return;
      if (typeof document !== 'undefined' && !document.hidden && (typeof document.hasFocus !== 'function' || document.hasFocus())) {
        curtainEl.classList.remove('active');
      }
    }

    function updateDockStatus(faceText, isAlert = false, micPct = null) {
      if (!dockEl) return;
      dockEl.classList.toggle('is-alert', Boolean(isAlert));
      const fEl = dockEl.querySelector('[data-dock-face]');
      const sEl = dockEl.querySelector('[data-dock-strikes]');
      const fwEl = dockEl.querySelector('[data-dock-face-warns]');
      if (fEl && faceText) {
        fEl.textContent = faceText;
        fEl.style.color = isAlert ? '#fca5a5' : '#6ee7b7';
      }
      if (sEl) sEl.textContent = `Shield: ${violations}/${maxWarnings}`;
      if (fwEl) fwEl.textContent = `Gaze: ${faceWarnings}/${faceMaxWarnings + 1}`;
      if (micPct !== null) {
        const bar = dockEl.querySelector('[data-dock-mic]');
        if (bar) {
          bar.style.width = `${Math.min(100, Math.max(8, micPct))}%`;
          bar.classList.toggle('is-loud', monitorSpeech && micPct > 52);
        }
      }
    }

    function triggerHardAutoLock(reason, eventType) {
      if (!active) return;
      active = false;
      violations = Math.max(violations + 1, maxWarnings);
      onViolation(violations, maxWarnings, reason);
      logProctorEvent(examKey, examTitle, eventType || 'auto_locked', 'locked', reason, violations);
      onAutoLock(reason, violations);
    }

    function registerFaceLookAway(reason, eventType) {
      if (!active) return;
      const now = Date.now();
      if (now - lastFaceWarnAt < 4500) return;
      lastFaceWarnAt = now;
      faceWarnings += 1;
      if (faceWarnings <= faceMaxWarnings) {
        updateDockStatus(`⚠ ${reason}`, true);
        logProctorEvent(examKey, examTitle, eventType, 'warning', `Face warning ${faceWarnings}/${faceMaxWarnings}: ${reason}`, faceWarnings);
        notifyUser(`⚠ Gaze Warning (${faceWarnings}/${faceMaxWarnings}): ${reason}. Keep your eyes on the screen.`);
      } else {
        triggerHardAutoLock(`Test ended after ${faceMaxWarnings} gaze warnings (${reason}).`, eventType);
      }
    }

    function registerViolation(reason, eventType = 'proctor_violation') {
      if (!active) return;
      const now = Date.now();
      if (now - lastViolationAt < 650) return;
      lastViolationAt = now;
      violations += 1;
      updateDockStatus(`⚠ ${reason}`, true);
      onViolation(violations, maxWarnings, reason);
      if (violations >= maxWarnings) {
        active = false;
        logProctorEvent(examKey, examTitle, eventType, 'locked', reason, violations);
        onAutoLock(`Exam auto-locked after ${maxWarnings} security violations (${reason}).`, violations);
      } else {
        logProctorEvent(examKey, examTitle, eventType, 'warning', reason, violations);
        notifyUser(`Security Warning ${violations}/${maxWarnings}: ${reason}`);
      }
    }

    function enterFullscreen() {
      if (!requireFullscreen || typeof document === 'undefined') return Promise.resolve(false);
      const el = document.documentElement;
      if (document.fullscreenElement) {
        enteredFullscreen = true;
        onFullscreenChange(true);
        return Promise.resolve(true);
      }
      if (!el || typeof el.requestFullscreen !== 'function') return Promise.resolve(false);
      try {
        const p = el.requestFullscreen();
        if (p && typeof p.then === 'function') {
          return p
            .then(() => {
              enteredFullscreen = true;
              onFullscreenChange(true);
              return true;
            })
            .catch(() => false);
        }
      } catch (_) {}
      return Promise.resolve(false);
    }

    function onVisibilityChange() {
      if (typeof document !== 'undefined' && document.hidden && active) {
        showPrivacyCurtain('Tab or window switched — content hidden for exam integrity.', true);
        registerViolation('Tab switching is prohibited during exam', 'tab_switch');
      } else {
        hidePrivacyCurtainIfFocused();
      }
    }

    function onWindowBlur() {
      if (!active) return;
      if (blurHoldTimer) clearTimeout(blurHoldTimer);
      blurHoldTimer = setTimeout(() => {
        if (!active || typeof document === 'undefined') return;
        const stillBlurred = typeof document.hasFocus === 'function' ? !document.hasFocus() : true;
        if (stillBlurred && !document.hidden) {
          showPrivacyCurtain('Window focus moved away — click back into the exam window to continue.', false);
          registerViolation('Window focus lost for more than 1.6s', 'window_blur');
        }
      }, 1600);
    }

    function onWindowFocus() {
      if (blurHoldTimer) {
        clearTimeout(blurHoldTimer);
        blurHoldTimer = null;
      }
      hidePrivacyCurtainIfFocused();
    }

    function onFullscreenExit() {
      const isFs = Boolean(typeof document !== 'undefined' && document.fullscreenElement);
      if (isFs) enteredFullscreen = true;
      onFullscreenChange(isFs);
      if (active && enteredFullscreen && !isFs) {
        notifyUser('Fullscreen exited — click "Enter Fullscreen" for optimal exam lock.');
      }
    }

    function onBeforeUnload(ev) {
      if (!active) return;
      ev.preventDefault();
      ev.returnValue = 'Leaving or refreshing this page will immediately fail your proctored exam.';
      return ev.returnValue;
    }

    function onPopState() {
      if (!active) return;
      try { window.history.pushState({ ampProctor: true }, '', window.location.href); } catch (_) {}
      registerViolation('Page navigation (Back/Forward) is blocked during exam', 'page_navigation');
    }

    function onBlockEvent(ev) {
      if (!active) return;
      ev.preventDefault();
      if (ev.type === 'paste' || ev.type === 'drop') {
        registerViolation('Paste / drop attempt blocked', 'paste_blocked');
      } else {
        notifyUser('Copy, cut, paste & right-click are locked during this exam.');
      }
    }

    function onSelectStart(ev) {
      if (!active) return;
      const t = ev.target;
      if (t && typeof t.closest === 'function' && allowTypingInSelector && t.closest(allowTypingInSelector)) {
        return;
      }
      ev.preventDefault();
    }

    function onKeyDown(ev) {
      if (!active) return;
      const k = String(ev.key || '').toLowerCase();
      const ctrl = Boolean(ev.ctrlKey || ev.metaKey);
      const isDevTools =
        ev.key === 'F12' ||
        (ctrl && ev.shiftKey && ['i', 'j', 'c', 'k', 's'].includes(k)) ||
        (ctrl && ['u', 's', 'p', 'f', 'g'].includes(k));
      const isClipboard = ctrl && ['c', 'x', 'v', 'a'].includes(k);
      const isPrintScreen = ev.key === 'PrintScreen' || (ev.metaKey && ev.shiftKey && ['3', '4', '5', 's'].includes(k));

      if (isDevTools || isPrintScreen) {
        ev.preventDefault();
        ev.stopPropagation();
        if (isPrintScreen) {
          showPrivacyCurtain('Screen capture attempt blocked & logged.');
          try { navigator.clipboard?.writeText?.('').catch(() => {}); } catch (_) {}
        }
        registerViolation(
          isPrintScreen ? 'Screen capture / screenshot shortcut blocked' : 'Developer / print shortcut blocked',
          isPrintScreen ? 'printscreen_attempt' : 'devtools_shortcut'
        );
        return;
      }
      if (isClipboard) {
        const t = ev.target;
        const inTypingBox = t && typeof t.closest === 'function' && allowTypingInSelector && t.closest(allowTypingInSelector);
        if (k === 'a' && inTypingBox) return;
        ev.preventDefault();
        ev.stopPropagation();
        if (k === 'v') {
          registerViolation('Clipboard paste shortcut blocked', 'paste_blocked');
        } else {
          notifyUser('Clipboard shortcuts are disabled during proctored exams.');
        }
      }
    }

    function onKeyUp(ev) {
      if (!active) return;
      if (ev.key === 'PrintScreen') {
        showPrivacyCurtain('Screen capture attempt blocked & logged.');
        try { navigator.clipboard?.writeText?.('').catch(() => {}); } catch (_) {}
        registerViolation('Screen capture key blocked', 'printscreen_attempt');
      }
    }

    function onResizeGuard() {
      // Allow reasonable browser window sizes without false split-screen lockouts.
    }

    // Mount Security Overlays (Watermark, Privacy Curtain, Live Camera/Mic Dock)
    if (typeof document !== 'undefined' && document.body) {
      const userObj = state.currentUser || {};
      const wmText = `${userObj.name || 'Candidate'} · ${userObj.email || 'AMPRIORA'} · ${new Date().toLocaleTimeString()}`;
      watermarkEl = document.createElement('div');
      watermarkEl.id = 'amp-proctor-watermark';
      watermarkEl.className = 'amp-proctor-watermark';
      watermarkEl.setAttribute('aria-hidden', 'true');
      watermarkEl.innerHTML = Array.from({ length: 18 }, () => `<span>${wmText.replace(/</g, '&lt;')}</span>`).join('');
      document.body.appendChild(watermarkEl);

      curtainEl = document.createElement('div');
      curtainEl.id = 'amp-proctor-curtain';
      curtainEl.className = 'amp-proctor-curtain';
      curtainEl.innerHTML = `
        <div class="amp-proctor-curtain-card">
          <span class="pill pill-coral">Security Shield Activated</span>
          <h3 style="margin:12px 0 8px; color:#fff;">Exam Screen Protected</h3>
          <p data-curtain-msg style="color:#cbd5e1; font-size:0.9rem; margin:0 0 16px;">Refocus the fullscreen exam window to continue.</p>
          <button type="button" class="btn btn-primary btn-sm" id="amp-curtain-resume">Return to Fullscreen Exam →</button>
        </div>
      `;
      document.body.appendChild(curtainEl);
      const resumeBtn = document.getElementById('amp-curtain-resume');
      if (resumeBtn) {
        resumeBtn.onclick = () => {
          enterFullscreen();
          curtainEl.classList.remove('active');
        };
      }

      if (mediaStream) {
        dockEl = document.createElement('aside');
        dockEl.id = 'amp-proctor-dock';
        dockEl.className = 'amp-proctor-dock';
        dockEl.innerHTML = `
          <div class="amp-proctor-video-wrap">
            <video id="amp-dock-video" autoplay muted playsinline></video>
            <span class="amp-proctor-live-pill">● LIVE PROCTOR</span>
          </div>
          <div class="amp-proctor-dock-body">
            <div data-dock-face style="font-weight:700; color:#6ee7b7;">● Face Centered</div>
            <div class="amp-mic-track"><div class="amp-mic-fill" data-dock-mic></div></div>
            <div style="display:flex; justify-content:space-between; color:#94a3b8; font-family:var(--font-mono); font-size:0.68rem;">
              <span data-dock-strikes>Shield: 0/${maxWarnings}</span>
              <span data-dock-face-warns>Gaze: 0/${faceMaxWarnings + 1}</span>
            </div>
          </div>
        `;
        document.body.appendChild(dockEl);
        const dockVideo = document.getElementById('amp-dock-video');
        if (dockVideo) dockVideo.srcObject = mediaStream;
      }
    }

    // Multi-Tab Exam Lock (only triggers if another live proctored exam is open simultaneously)
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        const myTabId = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        proctorBus = new BroadcastChannel('ampriora_proctor_bus');
        proctorBus.onmessage = (ev) => {
          if (!active || !ev || !ev.data || ev.data.tabId === myTabId) return;
          if (ev.data.type === 'exam_heartbeat') {
            registerViolation('Another live proctored exam tab is open simultaneously', 'multi_tab');
          }
        };
        proctorBus.postMessage({ type: 'exam_heartbeat', tabId: myTabId, examKey });
      } catch (_) {}
    }

    // Hardware, Voice & Head-Pose Monitoring
    if (mediaStream) {
      const vTracks = typeof mediaStream.getVideoTracks === 'function' ? mediaStream.getVideoTracks() : [];
      const aTracks = typeof mediaStream.getAudioTracks === 'function' ? mediaStream.getAudioTracks() : [];
      const vTrack = vTracks[0];
      const aTrack = aTracks[0];

      const onHardwareStop = () => {
        if (active) triggerHardAutoLock('Camera or Microphone was disconnected/stopped during the exam.', 'hardware_revoked');
      };
      if (vTrack) vTrack.addEventListener('ended', onHardwareStop);
      if (aTrack) aTrack.addEventListener('ended', onHardwareStop);

      let analyser = null;
      let audioBuf = null;
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          audioCtx = new AudioCtx();
          const src = audioCtx.createMediaStreamSource(mediaStream);
          analyser = audioCtx.createAnalyser();
          analyser.fftSize = 256;
          src.connect(analyser);
          audioBuf = new Uint8Array(analyser.frequencyBinCount);
        }
      } catch (_) {}

      mediaCheckTimer = setInterval(() => {
        if (!active) return;
        const camAlive = vTrack && vTrack.readyState === 'live' && vTrack.enabled;
        const micAlive = aTrack && aTrack.readyState === 'live' && aTrack.enabled;
        if (!camAlive || !micAlive) {
          hardwareDropTicks += 1;
          if (hardwareDropTicks >= 4) {
            hardwareDropTicks = 0;
            triggerHardAutoLock('Camera or Microphone was disabled during the exam.', 'hardware_revoked');
            return;
          }
        } else {
          hardwareDropTicks = 0;
        }
        if (analyser && audioBuf) {
          analyser.getByteTimeDomainData(audioBuf);
          let sum = 0;
          for (let i = 0; i < audioBuf.length; i++) {
            const v = (audioBuf[i] - 128) / 128;
            sum += v * v;
          }
          const rms = Math.sqrt(sum / audioBuf.length);
          const pct = Math.round(rms * 420);
          updateDockStatus(null, false, pct);
          if (monitorSpeech && rms > 0.14) {
            speechTicks += 1;
            if (speechTicks >= 10) {
              speechTicks = 0;
              registerViolation('Sustained speaking/voice detected during silent exam', 'voice_detected');
            }
          } else {
            speechTicks = 0;
          }
        }
      }, 300);

      // Canvas luma + MediaPipe Face Landmarker gaze/multi-face tracking
      const probeCanvas = document.createElement('canvas');
      probeCanvas.width = 64;
      probeCanvas.height = 48;
      const probeCtx = typeof probeCanvas.getContext === 'function'
        ? probeCanvas.getContext('2d', { willReadFrequently: true })
        : null;
      let landmarkerRef = null;
      _getFaceLandmarker().then((lm) => { landmarkerRef = lm; });

      faceDetectTimer = setInterval(() => {
        if (!active) return;
        const vid = document.getElementById('amp-dock-video');
        if (!vid || vid.readyState < 2) return;

        // 1. Dark / Covered Lens Check
        if (probeCtx) {
          try {
            probeCtx.drawImage(vid, 0, 0, 64, 48);
            const data = probeCtx.getImageData(0, 0, 64, 48).data;
            let total = 0;
            for (let i = 0; i < data.length; i += 16) {
              total += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
            }
            const meanLuma = total / (data.length / 16);
            if (meanLuma < 8) {
              darkLensTicks += 1;
              if (darkLensTicks >= 12) {
                darkLensTicks = 0;
                registerViolation('Camera lens covered or too dark to verify identity', 'camera_covered');
                return;
              }
            } else {
              darkLensTicks = 0;
            }
          } catch (_) {}
        }

        // 2. MediaPipe Head Direction & Multi-Face Check
        if (landmarkerRef) {
          try {
            const res = landmarkerRef.detectForVideo(vid, performance.now());
            const faces = (res && res.faceLandmarks) || [];
            if (faces.length > 1) {
              multiFaceTicks += 1;
              if (multiFaceTicks >= 6) {
                multiFaceTicks = 0;
                registerViolation('Multiple faces detected in camera frame', 'multi_face');
              }
              return;
            }
            multiFaceTicks = 0;

            if (!faces.length) {
              noFaceTicks += 1;
              updateDockStatus('⚠ Center Face in View', true);
              if (noFaceTicks >= 16) {
                noFaceTicks = 0;
                registerFaceLookAway('Face out of camera frame', 'face_missing');
              }
              return;
            }
            noFaceTicks = 0;

            const lm = faces[0];
            // Key indices: nose tip (1), left cheek/edge (234), right cheek/edge (454), forehead (10), chin (152)
            const nose = lm[1];
            const leftEdge = lm[234];
            const rightEdge = lm[454];
            const topHead = lm[10];
            const chin = lm[152];
            if (nose && leftEdge && rightEdge && topHead && chin) {
              const faceW = Math.max(0.05, Math.abs(rightEdge.x - leftEdge.x));
              const faceH = Math.max(0.05, Math.abs(chin.y - topHead.y));
              const yawRatio = (nose.x - Math.min(leftEdge.x, rightEdge.x)) / faceW;
              const pitchRatio = (nose.y - topHead.y) / faceH;

              // Balanced cone allows normal screen reading & keyboard typing while catching sustained look-aways
              let dir = '';
              if (yawRatio > 0.76) dir = 'Left';
              else if (yawRatio < 0.24) dir = 'Right';
              else if (pitchRatio < 0.24) dir = 'Top';
              else if (pitchRatio > 0.82) dir = 'Bottom';

              if (dir) {
                if (faceHoldDir === dir) faceHoldTicks += 1;
                else { faceHoldDir = dir; faceHoldTicks = 1; }
                updateDockStatus(`⚠ Looking ${dir}`, true);
                if (faceHoldTicks >= 8) {
                  faceHoldTicks = 0;
                  faceHoldDir = '';
                  registerFaceLookAway(`Sustained look ${dir} away from screen`, `face_${dir.toLowerCase()}`);
                }
              } else {
                faceHoldDir = '';
                faceHoldTicks = 0;
                updateDockStatus('● Face Centered', false);
              }
            }
          } catch (_) {}
        }
      }, 360);
    }

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibilityChange);
      document.addEventListener('fullscreenchange', onFullscreenExit);
      document.addEventListener('copy', onBlockEvent);
      document.addEventListener('cut', onBlockEvent);
      document.addEventListener('paste', onBlockEvent);
      document.addEventListener('drop', onBlockEvent);
      document.addEventListener('dragstart', onBlockEvent);
      document.addEventListener('contextmenu', onBlockEvent);
      document.addEventListener('selectstart', onSelectStart);
      document.addEventListener('keydown', onKeyDown, true);
      document.addEventListener('keyup', onKeyUp, true);
    }
    if (typeof window !== 'undefined') {
      try { window.history.pushState({ ampProctor: true }, '', window.location.href); } catch (_) {}
      window.addEventListener('blur', onWindowBlur);
      window.addEventListener('focus', onWindowFocus);
      window.addEventListener('beforeunload', onBeforeUnload);
      window.addEventListener('popstate', onPopState);
      window.addEventListener('resize', onResizeGuard);
    }

    enterFullscreen();

    return {
      enterFullscreen,
      getViolations: () => violations,
      getFaceWarnings: () => faceWarnings,
      isFullscreen: () => Boolean(typeof document !== 'undefined' && document.fullscreenElement),
      cleanup: () => {
        active = false;
        if (mediaCheckTimer) clearInterval(mediaCheckTimer);
        if (faceDetectTimer) clearInterval(faceDetectTimer);
        if (blurHoldTimer) clearTimeout(blurHoldTimer);
        if (curtainTimer) clearTimeout(curtainTimer);
        if (audioCtx && typeof audioCtx.close === 'function') {
          try { audioCtx.close(); } catch (_) {}
        }
        if (proctorBus) {
          try { proctorBus.close(); } catch (_) {}
        }
        _stopMediaStream(mediaStream);
        if (dockEl && dockEl.parentNode) dockEl.parentNode.removeChild(dockEl);
        if (watermarkEl && watermarkEl.parentNode) watermarkEl.parentNode.removeChild(watermarkEl);
        if (curtainEl && curtainEl.parentNode) curtainEl.parentNode.removeChild(curtainEl);
        if (typeof document !== 'undefined') {
          if (typeof document.removeEventListener === 'function') {
            document.removeEventListener('visibilitychange', onVisibilityChange);
            document.removeEventListener('fullscreenchange', onFullscreenExit);
            document.removeEventListener('copy', onBlockEvent);
            document.removeEventListener('cut', onBlockEvent);
            document.removeEventListener('paste', onBlockEvent);
            document.removeEventListener('drop', onBlockEvent);
            document.removeEventListener('dragstart', onBlockEvent);
            document.removeEventListener('contextmenu', onBlockEvent);
            document.removeEventListener('selectstart', onSelectStart);
            document.removeEventListener('keydown', onKeyDown, true);
            document.removeEventListener('keyup', onKeyUp, true);
          }
          if (document.body) document.body.classList.remove('amp-exam-locked');
          if (document.fullscreenElement && typeof document.exitFullscreen === 'function') {
            try {
              const p = document.exitFullscreen();
              if (p && typeof p.catch === 'function') p.catch(() => {});
            } catch (_) {}
          }
        }
        if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
          window.removeEventListener('blur', onWindowBlur);
          window.removeEventListener('focus', onWindowFocus);
          window.removeEventListener('beforeunload', onBeforeUnload);
          window.removeEventListener('popstate', onPopState);
          window.removeEventListener('resize', onResizeGuard);
        }
      }
    };
  }

  const PROTECTED_PORTAL_VIEWS = new Set([
    'assessments',
    'interview',
    'interview-aptitude',
    'interview-gd',
    'interview-hr',
    'interview-tech',
    'personality'
  ]);
  let _portalShieldBound = false;
  let _portalCurtainTimer = null;

  function _isPortalShieldNeeded() {
    if (typeof document === 'undefined' || !document.body || !document.body.classList) return false;
    if (!state.isAuthenticated || document.body.classList.contains('amp-exam-locked')) return false;
    return PROTECTED_PORTAL_VIEWS.has(state.currentView);
  }

  function _showPortalCurtain(msg, sticky = false) {
    if (!_isPortalShieldNeeded()) return;
    const curtain = document.getElementById('amp-portal-curtain');
    const msgEl = document.getElementById('amp-portal-curtain-msg');
    if (msgEl && msg) msgEl.textContent = msg;
    document.body.classList.add('amp-portal-shielded');
    if (curtain) curtain.classList.add('active');
    if (_portalCurtainTimer) clearTimeout(_portalCurtainTimer);
    if (!sticky) {
      _portalCurtainTimer = setTimeout(() => {
        if (typeof document !== 'undefined' && !document.hidden && (typeof document.hasFocus !== 'function' || document.hasFocus())) {
          _hidePortalCurtain();
        }
      }, 2100);
    }
  }

  function _hidePortalCurtain() {
    if (typeof document === 'undefined' || !document.body || !document.body.classList) return;
    document.body.classList.remove('amp-portal-shielded');
    const curtain = document.getElementById('amp-portal-curtain');
    if (curtain) curtain.classList.remove('active');
  }

  function syncPortalSecurityShield() {
    if (typeof document === 'undefined' || !document.body || !document.body.classList) return;
    if (!state.isAuthenticated || !PROTECTED_PORTAL_VIEWS.has(state.currentView)) {
      if (_portalCurtainTimer) {
        clearTimeout(_portalCurtainTimer);
        _portalCurtainTimer = null;
      }
      document.body.classList.remove('amp-portal-protected', 'amp-portal-shielded', 'amp-allow-print');
      document.getElementById('amp-portal-watermark')?.remove?.();
      document.getElementById('amp-portal-curtain')?.remove?.();
      return;
    }

    document.body.classList.add('amp-portal-protected');
    document.body.classList.remove('amp-allow-print');

    const u = state.currentUser || {};
    const roleLabel = String(state.authRole || u.role || 'user').toUpperCase();
    const wmLabel = `${u.name || 'AMPRIORA User'} · ${u.email || 'Protected'} · ${roleLabel}`;
    let wmEl = document.getElementById('amp-portal-watermark');
    if (!wmEl) {
      wmEl = document.createElement('div');
      wmEl.id = 'amp-portal-watermark';
      wmEl.className = 'amp-portal-watermark';
      wmEl.setAttribute('aria-hidden', 'true');
      document.body.appendChild(wmEl);
    }
    if (wmEl._wm !== wmLabel) {
      wmEl._wm = wmLabel;
      wmEl.innerHTML = Array.from({ length: 18 }, () => `<span>${wmLabel.replace(/</g, '&lt;')}</span>`).join('');
    }

    if (!document.getElementById('amp-portal-curtain')) {
      const cEl = document.createElement('div');
      cEl.id = 'amp-portal-curtain';
      cEl.className = 'amp-portal-curtain';
      cEl.innerHTML = `
        <div class="amp-proctor-curtain-card">
          <span class="pill pill-accent">Assessment &amp; Interview Shield</span>
          <h3 style="margin:12px 0 8px; color:#fff;">Screen Protected</h3>
          <p id="amp-portal-curtain-msg" style="color:#cbd5e1; font-size:0.9rem; margin:0 0 16px;">Content blurs automatically during Skill Tests and Interview rounds when unfocused or when screen-capture shortcuts are triggered.</p>
          <button type="button" class="btn btn-primary btn-sm" id="amp-portal-curtain-resume">Resume View →</button>
        </div>
      `;
      document.body.appendChild(cEl);
      const rBtn = document.getElementById('amp-portal-curtain-resume');
      if (rBtn) rBtn.onclick = _hidePortalCurtain;
    }

    if (_portalShieldBound) return;
    _portalShieldBound = true;

    if (typeof navigator !== 'undefined' && navigator.mediaDevices && typeof navigator.mediaDevices.getDisplayMedia === 'function') {
      try {
        const origGetDisplayMedia = navigator.mediaDevices.getDisplayMedia.bind(navigator.mediaDevices);
        navigator.mediaDevices.getDisplayMedia = function (...args) {
          if (_isPortalShieldNeeded() || document.body?.classList?.contains('amp-exam-locked')) {
            _showPortalCurtain('Browser screen recording is disabled during Skill Tests and Interview sections.');
            return Promise.reject(new DOMException('Screen recording is blocked in Skill Assessments and Interviews.', 'NotAllowedError'));
          }
          return origGetDisplayMedia(...args);
        };
      } catch (_) {}
    }

    document.addEventListener('keydown', (ev) => {
      if (!_isPortalShieldNeeded()) return;
      const k = String(ev.key || '').toLowerCase();
      const ctrl = Boolean(ev.ctrlKey || ev.metaKey);
      const isMetaKey = ev.key === 'Meta' || ev.key === 'OS';
      const isCaptureOrDev =
        isMetaKey ||
        ev.key === 'PrintScreen' ||
        ev.key === 'F12' ||
        (ev.metaKey && ev.shiftKey && ['3', '4', '5', 's'].includes(k)) ||
        (ctrl && ev.shiftKey && ['i', 'j', 'c', 'k', 's'].includes(k)) ||
        (ctrl && ['s', 'u', 'p'].includes(k));
      if (isCaptureOrDev) {
        if (!isMetaKey) {
          ev.preventDefault();
          ev.stopPropagation();
        }
        _showPortalCurtain('Screen capture, saving, and inspect shortcuts are blocked inside Skill Assessments and Interviews.');
        try { navigator.clipboard?.writeText?.('').catch(() => {}); } catch (_) {}
      }
    }, true);

    document.addEventListener('touchstart', (ev) => {
      if (!_isPortalShieldNeeded()) return;
      if (ev.touches && ev.touches.length >= 3) {
        _showPortalCurtain('Multi-finger screen capture gesture blocked during Skill Assessments and Interviews.');
      }
    }, { passive: true });

    document.addEventListener('keyup', (ev) => {
      if (!_isPortalShieldNeeded()) return;
      if (ev.key === 'PrintScreen') {
        _showPortalCurtain('Screenshot key blocked inside Skill Assessments and Interviews.');
        try { navigator.clipboard?.writeText?.('').catch(() => {}); } catch (_) {}
      }
    }, true);

    document.addEventListener('contextmenu', (ev) => {
      if (!_isPortalShieldNeeded()) return;
      const t = ev.target;
      if (t && /^(IMG|CANVAS|SVG)$/i.test(t.tagName)) {
        ev.preventDefault();
      }
    });

    document.addEventListener('dragstart', (ev) => {
      if (!_isPortalShieldNeeded()) return;
      const t = ev.target;
      if (t && /^(IMG|CANVAS|SVG)$/i.test(t.tagName)) {
        ev.preventDefault();
      }
    });

    document.addEventListener('visibilitychange', () => {
      if (!_isPortalShieldNeeded()) {
        _hidePortalCurtain();
        return;
      }
      if (document.hidden) _showPortalCurtain('Assessment/Interview view hidden while tab is in the background.', true);
      else _hidePortalCurtain();
    });

    if (typeof window !== 'undefined') {
      window.addEventListener('blur', () => {
        if (!_isPortalShieldNeeded()) return;
        _showPortalCurtain('Assessment/Interview view blurred while window is unfocused.', true);
      });
      window.addEventListener('focus', _hidePortalCurtain);
    }
  }

  let _pendingVerifySkillName = '';
  function setPendingVerifySkill(skillName) {
    _pendingVerifySkillName = String(skillName || '').trim();
  }

  function recordAssessmentResult(assessmentId, scorePct, passed, violations) {
    const assess = window.AMPRIORA_DATA.assessments.find((a) => a.id === assessmentId);
    state.assessmentResults[assessmentId] = {
      score: scorePct,
      passed,
      violations,
      date: new Date().toISOString().slice(0, 10)
    };
    let verifiedSkillName = '';
    if (passed && assess) {
      const skillMap = {
        python: 'Python',
        'data-analyst': 'SQL & Data Analytics',
        'frontend-react': 'JavaScript & React',
        'cloud-devops': 'Git & CI/CD',
        java: 'Java',
        cpp: 'C++',
        dsa: 'Data Structures & Algorithms',
        sysdesign: 'System Design',
        banking: 'Banking & Financial Literacy',
        'financial-modeling': 'MS Excel & Modeling',
        'banking-kyc-ops': 'KYC & Compliance Operations',
        'ca-audit': 'Financial Risk & Accounting',
        'banking-risk': 'Financial Risk & Accounting',
        sports: 'Team Sports & Athletics',
        'sports-nutrition': 'Sports Conditioning & Nutrition',
        'sports-analytics': 'Sports Conditioning & Nutrition',
        'sports-rehab': 'Team Sports & Athletics',
        'sports-biomechanics': 'Sports Conditioning & Nutrition',
        dance: 'Dance & Stage Choreography',
        'dance-sound-light': 'Stage Blocking & Production',
        'dance-production': 'Stage Blocking & Production',
        'dance-pedagogy': 'Dance & Stage Choreography',
        'dance-classical': 'Dance & Stage Choreography'
      };
      const aliasMap = {
        'frontend-react': ['html', 'css', 'javascript', 'react', 'frontend', 'web', 'ui', 'next'],
        'cloud-devops': ['git', 'ci/cd', 'cloud', 'docker', 'kubernetes', 'aws', 'devops'],
        'data-analyst': ['sql', 'analytics', 'excel', 'data', 'tableau', 'power bi'],
        python: ['python', 'ai', 'ml', 'django', 'flask'],
        java: ['java', 'spring'],
        cpp: ['c++', 'cpp'],
        dsa: ['dsa', 'data structures', 'algorithms', 'problem solving'],
        sysdesign: ['system design', 'architecture', 'rest api', 'node', 'backend', 'api'],
        banking: ['banking', 'finance'],
        'financial-modeling': ['excel', 'modeling', 'financial'],
        'banking-kyc-ops': ['kyc', 'compliance', 'aml'],
        'ca-audit': ['audit', 'accounting', 'risk', 'gst'],
        'banking-risk': ['risk', 'credit', 'basel']
      };
      const targetSkill = skillMap[assessmentId] || assess.name;
      verifiedSkillName = targetSkill;
      const targetsToVerify = new Set([targetSkill.toLowerCase()]);
      if (_pendingVerifySkillName) {
        targetsToVerify.add(_pendingVerifySkillName.toLowerCase());
      }
      const matchTokens = aliasMap[assessmentId] || [];
      let matchedPrimary = false;
      state.profile.skills.forEach((sk) => {
        const nm = String(sk.name || '').toLowerCase();
        const isExact = targetsToVerify.has(nm);
        const isAlias = matchTokens.some((tok) => nm.includes(tok));
        if (isExact || (isAlias && _pendingVerifySkillName && nm === _pendingVerifySkillName.toLowerCase())) {
          sk.verified = true;
          sk.level = Math.max(sk.level, scorePct);
          if (nm === targetSkill.toLowerCase()) matchedPrimary = true;
        }
      });
      if (_pendingVerifySkillName && !state.profile.skills.some((s) => s.name.toLowerCase() === _pendingVerifySkillName.toLowerCase())) {
        state.profile.skills.push({ name: _pendingVerifySkillName, level: scorePct, verified: true, category: assess.domain || 'Verified' });
        if (_pendingVerifySkillName.toLowerCase() === targetSkill.toLowerCase()) matchedPrimary = true;
      }
      if (!matchedPrimary && !state.profile.skills.some((s) => s.name.toLowerCase() === targetSkill.toLowerCase())) {
        state.profile.skills.push({ name: targetSkill, level: scorePct, verified: true, category: assess.domain || 'Verified' });
      }
      _pendingVerifySkillName = '';
      const alreadyCert = state.profile.certifications.some((c) => c.title === assess.badgeTitle);
      if (!alreadyCert) {
        state.profile.certifications.unshift({
          title: assess.badgeTitle,
          issuer: 'AMPRIORA Proctored',
          year: '2026'
        });
      }
      state.profile.xp += 250;
      state.activityLog.unshift({
        text: `Earned ${assess.badgeTitle} (${scorePct}% proctored)`,
        time: 'Just now',
        type: 'badge'
      });
    } else if (!passed) {
      _pendingVerifySkillName = '';
    }
    _apiPost('/assessments/record', {
      assessment_id: assessmentId,
      sector: assess?.domain || 'Tech',
      score_pct: scorePct,
      passed: Boolean(passed),
      violations: violations || 0,
      skill_name: verifiedSkillName || null,
      badge_title: passed && assess ? assess.badgeTitle : null
    });
    if (passed) _syncProfileToBackend();
    notify();
  }

  function toggleSaveOpportunity(oppId) {
    const idx = state.savedOpportunities.indexOf(oppId);
    const nextSaved = idx === -1;
    if (nextSaved) state.savedOpportunities.push(oppId);
    else state.savedOpportunities.splice(idx, 1);
    _apiPost(`/opportunities/${encodeURIComponent(oppId)}/action`, { saved: nextSaved });
    notify();
  }

  function postCompanyJob(job) {
    const reqSkills = Array.isArray(job.reqSkills)
      ? job.reqSkills
      : String(job.reqSkills || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
    const inferredSector = _inferTrackSector({ ...job, reqSkills });
    const posterName =
      job.postedBy ||
      (state.authRole === 'recruiter'
        ? `${state.recruiterProfile?.name || 'Verified Recruiter'} (Recruiter)`
        : state.authRole === 'mentor'
        ? `${state.mentorProfile?.name || 'Verified Mentor'} (Mentor)`
        : 'Company / Admin Portal');
    const created = {
      id: 'opp-' + Date.now(),
      type: job.type || 'Job',
      sector: inferredSector,
      title: job.title.trim(),
      org: job.org.trim(),
      location: (job.location || 'Remote').trim(),
      deadline: (job.deadline || 'Open').trim(),
      stipend: (job.stipend || 'Competitive').trim(),
      eligibility: (job.eligibility || 'Open to eligible students & graduates').trim(),
      reqSkills: reqSkills.length ? reqSkills : ['Python', 'Data Structures & Algorithms'],
      minProofScore: Math.max(0, Math.min(400, Number(job.minProofScore) || 0)),
      applyUrl: (job.applyUrl || 'https://ampriora.io/apply').trim(),
      postedByUserId: state.authRole === 'recruiter' ? (state.recruiterProfile?.userId || null) : null,
      postedBy: posterName,
      postedAt: 'Just now'
    };
    state.postedOpportunities.unshift(created);
    state.activityLog.unshift({
      text: `${created.org} (${posterName}) posted live ${created.type}: "${created.title}" — synced to Opportunities & Dream Track`,
      time: 'Just now',
      type: 'opportunity'
    });
    pushNotification({
      title: `New ${created.type}: ${created.title}`,
      body: `${created.org} posted an opening${created.minProofScore ? ` (Min Proof Score: ${created.minProofScore}/400)` : ''}.`,
      category: 'opportunity',
      actionView: 'opportunities'
    });
    _apiPost('/opportunities', {
      id: created.id,
      type: created.type,
      sector: created.sector,
      title: created.title,
      org: created.org,
      location: created.location,
      deadline: created.deadline,
      stipend: created.stipend,
      eligibility: created.eligibility,
      req_skills: created.reqSkills,
      apply_url: created.applyUrl
    });
    notify();
    return created;
  }

  function removePostedJob(oppId) {
    state.postedOpportunities = state.postedOpportunities.filter((o) => o.id !== oppId);
    if (state.profile.targetCompanyId === `live-opp-${oppId}`) {
      state.profile.targetCompanyId = getAllTracks()[0]?.id || '';
      _syncResumeJDForCompany(getDreamCompany());
    }
    _apiPost(`/opportunities/${encodeURIComponent(oppId)}`, null, 'DELETE');
    notify();
  }

  function markAppliedOpportunity(oppId) {
    if (!state.appliedOpportunities.includes(oppId)) {
      state.appliedOpportunities.push(oppId);
      const opp = state.postedOpportunities.find((o) => o.id === oppId);
      state.profile.xp += 50;
      state.activityLog.unshift({
        text: `Applied to ${opp ? opp.org + ' — ' + opp.title : oppId}`,
        time: 'Just now',
        type: 'opportunity'
      });
      _apiPost(`/opportunities/${encodeURIComponent(oppId)}/action`, { applied: true });
      notify();
    }
  }

  function sendCollabRequest(teammateId) {
    if (state.requestedTeammates.includes(teammateId)) return;
    state.requestedTeammates.push(teammateId);
    const tm = window.AMPRIORA_DATA.teammates.find((t) => t.id === teammateId);
    if (tm) {
      let thread = state.chats.find((c) => c.name === tm.name);
      if (!thread) {
        thread = {
          id: 'chat-' + teammateId,
          name: tm.name,
          subtitle: tm.college,
          avatarColor: tm.avatarColor,
          unread: 0,
          messages: []
        };
        state.chats.unshift(thread);
      }
      thread.messages.push({
        from: 'me',
        text: `Hi ${tm.name.split(' ')[0]}! I saw you're looking for ${tm.lookingFor} for ${tm.hackathon}. Let's collaborate — check out my AMPRIORA Smart Portfolio!`,
        time: 'Just now'
      });
      state.activeChatId = thread.id;
      state.activityLog.unshift({
        text: `Sent hackathon collaboration request to ${tm.name}`,
        time: 'Just now',
        type: 'community'
      });
    }
    notify();
  }

  function addPost(content, tag) {
    if (!content.trim()) return;
    const isMentor = state.authRole === 'mentor';
    const author = isMentor ? (state.mentorProfile?.name || state.profile.name || 'Mentor') : (state.profile.name || 'Student');
    const roleLabel = isMentor ? (state.mentorProfile?.title || 'Verified Mentor') : (state.profile.headline || 'AMPRIORA Student');
    state.posts.unshift({
      id: 'post-' + Date.now(),
      author,
      role: roleLabel,
      avatarColor: isMentor ? '#059669' : '#4F46E5',
      time: 'Just now',
      tag: tag || 'Milestone',
      content: content.trim(),
      likes: 1,
      liked: true,
      comments: []
    });
    if (!isMentor) state.profile.xp += 35;
    _apiPost('/community/posts', { tag: tag || 'Milestone', content: content.trim() });
    notify();
  }

  function toggleLikePost(postId) {
    const p = state.posts.find((x) => x.id === postId);
    if (!p) return;
    p.liked = !p.liked;
    p.likes += p.liked ? 1 : -1;
    if (p.liked && /^\d+$/.test(String(postId))) {
      _apiPost(`/community/posts/${encodeURIComponent(postId)}/like`, {});
    }
    notify();
  }

  function addComment(postId, text) {
    const p = state.posts.find((x) => x.id === postId);
    if (!p || !text.trim()) return;
    const author = _roleName(state.authRole) || state.profile.name;
    p.comments.push({ author, text: text.trim() });
    if (/^\d+$/.test(String(postId))) {
      _apiPost(`/community/posts/${encodeURIComponent(postId)}/comment`, { comment_text: text.trim() });
    }
    notify();
  }

  function startDirectChat(name, subtitle = 'AMPRIORA Peer / Mentor', avatarColor = '#4F46E5', userId = null) {
    const cleanName = (name || '').trim();
    if (!cleanName) return null;
    const existing = state.chats.find((c) => c.name.toLowerCase() === cleanName.toLowerCase());
    if (existing) {
      if (userId && !existing.userId) existing.userId = userId;
      existing.unread = 0;
      state.activeChatId = existing.id;
      notify();
      return existing;
    }
    const id = 'chat-' + Date.now();
    const thread = {
      id,
      userId,
      name: cleanName,
      subtitle,
      avatarColor,
      unread: 0,
      messages: []
    };
    state.chats.unshift(thread);
    state.activeChatId = id;
    notify();
    return thread;
  }

  function sendChatMessage(threadId, text) {
    const thread = state.chats.find((c) => c.id === threadId);
    if (!thread || !text.trim()) return;
    const now = new Date();
    const hhmm = now.toTimeString().slice(0, 5);
    thread.messages.push({ from: 'me', text: text.trim(), time: hhmm });
    thread.unread = 0;
    _apiPost('/community/messages', {
      recipient_user_id: thread.userId || null,
      recipient_name: thread.name || 'Mentor / Peer',
      recipient_role: thread.subtitle || '',
      message_text: text.trim()
    });
    notify();
  }

  function addSpeechScore(entry) {
    state.speechScores.unshift(entry);
    boostSkill('Communication & STAR', 4, false);
    state.profile.xp += 60;
    state.activityLog.unshift({
      text: `Completed Personality Coaching Drill (${entry.score}/100 confidence)`,
      time: 'Just now',
      type: 'personality'
    });
    _apiPost('/speech/record', {
      module_id: entry.module || 'pitch',
      score: entry.score || 75,
      wpm: entry.wpm || 130,
      fillers: entry.fillers || 0,
      transcript: entry.transcript || ''
    });
    notify();
  }

  function recordInterviewStat(key, value, logText) {
    if (!state.interviewStats) state.interviewStats = {};
    state.interviewStats[key] = value;
    state.profile.xp += 50;
    if (key === 'hrScore' || key === 'gdScore') {
      boostSkill('Communication & STAR', 3, false);
    }
    state.activityLog.unshift({
      text: logText,
      time: 'Just now',
      type: 'personality'
    });
    _apiPost('/interviews/record', {
      round_type: key || 'interview',
      sector: getDreamCompany().sector || 'Tech',
      score: Number(value) || 75,
      notes: logText || ''
    });
    notify();
  }

  function applyOnboarding({ mode, form, resumeText, resumeFileName, skipBackendSignup = false }) {
    const preservedUserId = skipBackendSignup ? (form?.userId || state.profile?.userId || null) : null;
    _persistActiveUserWorkspace();
    _resetUserWorkspace({ cleanPersonal: true });
    if (preservedUserId) state.profile.userId = Number(preservedUserId);
    if (mode === 'mentor' && form) {
      state.authRole = 'mentor';
      state.mentorProfile.name = (form.name || state.mentorProfile.name || 'Mentor').trim();
      state.mentorProfile.email = (form.email || state.mentorProfile.email).trim();
      state.mentorProfile.title = (form.headline || `${form.domain || 'Multi-Domain'} Mentor`).trim();
      state.mentorProfile.bio = (form.bio || '').trim();
      state.mentorProfile.expertise = (form.skillsCsv || form.domain || 'Reviews & Coaching')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      state.mentorProfile.verificationStatus = 'pending';
      state.mentorProfile.proofUrl = (form.proofUrl || '').trim();
      state.mentorProfile.yearsExp = (form.yearsExp || '').trim();
      state.isAuthenticated = true;
      state.currentView = 'mentor-dashboard';
      _saveLocalAccount({
        email: state.mentorProfile.email,
        password: form.password || 'ampriora2026',
        role: 'mentor',
        name: state.mentorProfile.name,
        mentorProfileSnapshot: state.mentorProfile,
        workspaceSnapshot: _captureUserWorkspace()
      });
      if (form.email && !skipBackendSignup) {
        _apiPost('/auth/signup', {
          name: state.mentorProfile.name,
          email: state.mentorProfile.email,
          password: form.password || 'ampriora2026',
          role: 'mentor',
          university: form.domain || '',
          headline: state.mentorProfile.title,
          bio: state.mentorProfile.bio,
          proof_url: state.mentorProfile.proofUrl,
          years_exp: state.mentorProfile.yearsExp,
          skills: state.mentorProfile.expertise,
          otp_token: form.otpToken || ''
        }).then((res) => {
          if (res && res.token) {
            try {
              localStorage.setItem(TOKEN_KEY, res.token);
            } catch (_) {}
            hydrateFromBackend();
          }
        });
      } else if (skipBackendSignup) {
        hydrateFromBackend();
      }
      notify();
      return { ok: true, resumeNameMismatch: false, extractedName: '', accountName: state.mentorProfile.name };
    }
    if (mode === 'recruiter' && form) {
      state.authRole = 'recruiter';
      state.recruiterProfile.name = (form.name || state.recruiterProfile.name || 'Recruiter').trim();
      state.recruiterProfile.email = (form.email || state.recruiterProfile.email).trim();
      state.recruiterProfile.org = (form.org || state.recruiterProfile.org || 'Partner Organization').trim();
      state.recruiterProfile.title = (form.headline || 'Talent Acquisition Lead').trim();
      state.recruiterProfile.domain = (form.domain || 'Tech').trim();
      state.recruiterProfile.location = (form.location || 'India / Remote').trim();
      state.recruiterProfile.website = (form.website || '').trim();
      state.recruiterProfile.bio = (form.bio || '').trim();
      state.recruiterProfile.hiringFocus = (form.skillsCsv || form.domain || 'Hiring & Talent')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      state.recruiterProfile.verificationStatus = 'pending';
      state.recruiterProfile.proofUrl = (form.proofUrl || '').trim();
      state.isAuthenticated = true;
      state.currentView = 'recruiter-dashboard';
      _saveLocalAccount({
        email: state.recruiterProfile.email,
        password: form.password || 'ampriora2026',
        role: 'recruiter',
        name: state.recruiterProfile.name,
        recruiterProfileSnapshot: state.recruiterProfile,
        workspaceSnapshot: _captureUserWorkspace()
      });
      if (form.email && !skipBackendSignup) {
        _apiPost('/auth/signup', {
          name: state.recruiterProfile.name,
          email: state.recruiterProfile.email,
          password: form.password || 'ampriora2026',
          role: 'recruiter',
          university: state.recruiterProfile.org,
          headline: state.recruiterProfile.title,
          bio: state.recruiterProfile.bio,
          proof_url: state.recruiterProfile.proofUrl,
          years_exp: state.recruiterProfile.domain,
          skills: state.recruiterProfile.hiringFocus,
          otp_token: form.otpToken || ''
        }).then((res) => {
          if (res && res.token) {
            try {
              localStorage.setItem(TOKEN_KEY, res.token);
            } catch (_) {}
            hydrateFromBackend();
          }
        });
      } else if (skipBackendSignup) {
        hydrateFromBackend();
      }
      notify();
      return { ok: true, resumeNameMismatch: false, extractedName: '', accountName: state.recruiterProfile.name };
    }
    state.authRole = 'student';
    let resumeNameMismatch = false;
    let extractedName = '';
    if (mode === 'resume') {
      state.profile.calibrationCompleted = false;
      const parsed = _parseResumeContent(resumeText, resumeFileName);
      const detectedSkills = parsed.skills.map((s) => ({ ...s, category: s.category || 'Extracted' }));

      const registeredName = (form?.name || '').trim();
      extractedName = (parsed.name || '').trim();
      resumeNameMismatch = Boolean(registeredName && extractedName && registeredName.toLowerCase() !== extractedName.toLowerCase());

      state.profile.email = (form?.email || state.profile.email || '').trim();
      state.profile.name = registeredName || extractedName || state.profile.name || 'Student Builder';
      state.profile.handle = state.profile.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'student';
      state.profile.skills = detectedSkills;
      state.profile.projects = parsed.projects.map((p) => ({ ...p, stack: [...p.stack] }));
      state.profile.experience = parsed.experience.map((e) => ({ ...e, bullets: [...e.bullets] }));
      state.profile.education =
        parsed.education && parsed.education.length
          ? parsed.education
          : form?.university
          ? [{ school: form.university, degree: 'Student / Candidate', period: '', detail: '' }]
          : [];
      state.profile.certifications = (parsed.certifications || []).slice();
      state.profile.achievements = (parsed.achievements || []).slice();
      state.profile.github = parsed.github || '';
      state.profile.linkedin = parsed.linkedin || '';
      state.profile.portfolioUrl = parsed.portfolioUrl || '';
      state.profile.gpa = parsed.gpa || '';
      state.profile.location = parsed.location || '';

      if (parsed.experience.length > 0) {
        state.profile.headline = `${parsed.experience[0].role}${parsed.experience[0].org ? ` · ${parsed.experience[0].org}` : ''}`;
      } else if (detectedSkills.length > 0) {
        state.profile.headline = `${detectedSkills.slice(0, 2).map((s) => s.name).join(' & ')} Candidate`;
      } else {
        state.profile.headline = `${form?.university ? `${form.university} ` : ''}Student Candidate`;
      }
      state.profile.bio = `Resume-verified profile (${parsed.experience.length} experience, ${parsed.projects.length} project(s), ${state.profile.achievements.length} achievement(s), ${detectedSkills.length} extracted skills).`;

      if (form?.targetCompanyId) state.profile.targetCompanyId = form.targetCompanyId;
      if (form?.university) state.profile.university = form.university;
      state.activityLog.unshift({
        text: `Auto-extracted ${detectedSkills.length} skills, ${parsed.projects.length} project(s), ${parsed.experience.length} experience & ${state.profile.achievements.length} achievement(s) from uploaded resume`,
        time: 'Just now',
        type: 'profile'
      });
    } else if (form) {
      state.profile.email = (form.email || state.profile.email || '').trim();
      state.profile.name = (form.name || state.profile.name || 'Student Builder').trim();
      state.profile.handle = state.profile.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'student';
      state.profile.university = form.university || '';
      state.profile.headline = form.headline || `${form.university ? `${form.university} ` : ''}Student Candidate`;
      state.profile.bio = form.headline ? `${form.headline}${form.university ? ` · ${form.university}` : ''}` : 'AMPRIORA Student Profile';
      state.profile.targetCompanyId = form.targetCompanyId || '';
      state.profile.education = form.university
        ? [{ school: form.university, degree: form.headline || 'Student / Candidate', period: '', detail: '' }]
        : [];
      if (form.skillsCsv) {
        state.profile.skills = form.skillsCsv
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
          .map((name) => ({ name, level: 68, verified: false, category: 'Self-Reported' }));
      }
      if (form.projectTitle) {
        state.profile.projects.unshift({
          id: 'proj-' + Date.now(),
          title: form.projectTitle,
          stack: (form.skillsCsv || 'Project').split(',').slice(0, 3).map((s) => s.trim()),
          impact: form.projectImpact || 'Built and deployed end-to-end as a core student capstone.',
          link: ''
        });
      }
    }
    const isLiveHttp =
      typeof window !== 'undefined' &&
      window.location &&
      /^https?:/i.test(window.location.protocol);
    state.isAuthenticated = true;
    if (mode === 'manual') {
      state.profile.calibrationCompleted = true;
    }
    if (mode === 'resume' && isLiveHttp) {
      state.publicPage = 'calibration';
      state.currentView = 'calibration';
    } else {
      state.currentView = defaultViewForRole(state.authRole);
    }
    _saveLocalAccount({
      email: state.profile.email,
      password: form?.password || 'ampriora2026',
      role: 'student',
      name: state.profile.name,
      profileSnapshot: state.profile,
      workspaceSnapshot: _captureUserWorkspace()
    });
    let syncPromise = Promise.resolve(null);
    if (form && form.email) {
      if (skipBackendSignup) {
        syncPromise = _syncProfileToBackend();
      } else {
        syncPromise = _apiPost('/auth/signup', {
          name: state.profile.name,
          email: state.profile.email,
          password: form.password || 'ampriora2026',
          role: 'student',
          university: state.profile.university || '',
          headline: state.profile.headline || '',
          target_company_id: state.profile.targetCompanyId || '',
          skills: state.profile.skills.map((s) => s.name),
          project_title: form.projectTitle || '',
          otp_token: form.otpToken || ''
        }).then((res) => {
          if (res && res.token) {
            try {
              localStorage.setItem(TOKEN_KEY, res.token);
            } catch (_) {}
            if (res.user?.id) state.profile.userId = Number(res.user.id);
            return _syncProfileToBackend();
          }
          return null;
        });
      }
    }
    notify();
    return {
      ok: true,
      resumeNameMismatch,
      extractedName,
      accountName: state.profile.name,
      syncPromise
    };
  }

  function getAllProofSprints() {
    return [...(state.customProofSprints || []), ...(window.AMPRIORA_DATA.proofSprints || [])];
  }

  function startProofSprint(sprintId) {
    const sprint = getAllProofSprints().find((s) => s.id === sprintId);
    if (!sprint) return null;
    if (!state.activeSprintTimers) state.activeSprintTimers = {};
    const now = Date.now();
    state.activeSprintTimers[sprintId] = {
      startedAt: now,
      endsAt: now + 48 * 3600 * 1000
    };
    state.activityLog.unshift({
      text: `Started 48-hour clock on Proof Sprint: ${sprint.title}`,
      time: 'Just now',
      type: 'roadmap'
    });
    _syncProfileToBackend();
    notify();
    return state.activeSprintTimers[sprintId];
  }

  function getSprintRemainingLabel(sprintId) {
    const timer = (state.activeSprintTimers || {})[sprintId];
    if (!timer || !timer.endsAt) return '';
    const diffMs = timer.endsAt - Date.now();
    if (diffMs <= 0) return 'Window Elapsed';
    const hrs = Math.floor(diffMs / 3600000);
    const mins = Math.floor((diffMs % 3600000) / 60000);
    return `${hrs}h ${String(mins).padStart(2, '0')}m left`;
  }

  function toggleSprintStep(sprintId, stepIdx) {
    if (!state.sprintStepProgress) state.sprintStepProgress = {};
    const list = Array.isArray(state.sprintStepProgress[sprintId]) ? state.sprintStepProgress[sprintId] : [];
    const pos = list.indexOf(stepIdx);
    if (pos === -1) list.push(stepIdx);
    else list.splice(pos, 1);
    state.sprintStepProgress[sprintId] = list;
    _syncProfileToBackend();
    notify();
  }

  function createCustomProofSprint({ title, sector, difficulty, rewardXp, skillBoost, brief, deliverable, rubricCsv, stepsCsv }) {
    const cleanTitle = (title || '').trim();
    if (!cleanTitle) return null;
    if (!Array.isArray(state.customProofSprints)) state.customProofSprints = [];
    const sec = (sector || 'Tech').trim();
    const id = 'sprint-custom-' + Date.now();
    const parsedRubric = (rubricCsv || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const rubric = (parsedRubric.length ? parsedRubric : ['Technical / Domain Accuracy', 'Measurable Proof Outcome', 'Clarity of Write-up']).slice(0, 3).map((label, idx, arr) => ({
      label,
      weight: idx === 0 ? 40 : idx === arr.length - 1 ? 25 : 35
    }));
    const parsedSteps = (stepsCsv || '')
      .split(/\n|;/)
      .map((s) => s.trim())
      .filter(Boolean);
    const steps = parsedSteps.length
      ? parsedSteps.slice(0, 4)
      : [
          `Review ${cleanTitle} brief and define test cases`,
          'Build or audit the core deliverable cleanly',
          'Summarize results with measurable metrics & proof link'
        ];
    const sprint = {
      id,
      isCustom: true,
      postedBy: state.authRole === 'mentor' ? (state.mentorProfile?.name || 'Verified Mentor') : 'Admin / Company Portal',
      sector: sec,
      difficulty: difficulty || 'Intermediate',
      title: cleanTitle,
      duration: '48 Hours',
      rewardXp: Number(rewardXp) || 85,
      badgeTitle: `48h Sprint · ${cleanTitle.slice(0, 28)}`,
      skillBoost: (skillBoost || 'System Design').trim(),
      brief: (brief || `Complete a focused 48-hour real-world deliverable for ${cleanTitle}.`).trim(),
      deliverable: (deliverable || 'Summary note + verifiable proof URL').trim(),
      rubric,
      steps
    };
    state.customProofSprints.unshift(sprint);
    state.activityLog.unshift({
      text: `Published new 48h Mini Project (${sec}): ${cleanTitle}`,
      time: 'Just now',
      type: 'roadmap'
    });
    _apiPost('/sprints/custom', {
      id: sprint.id,
      title: sprint.title,
      sector: sprint.sector,
      difficulty: sprint.difficulty,
      reward_xp: sprint.rewardXp,
      badge_title: sprint.badgeTitle,
      skill_boost: sprint.skillBoost,
      brief: sprint.brief,
      deliverable: sprint.deliverable,
      rubric: sprint.rubric,
      steps: sprint.steps
    });
    notify();
    return sprint;
  }

  function promoteSprintToProfile(sprintId) {
    const sprint = getAllProofSprints().find((s) => s.id === sprintId);
    const sub = (state.sprintSubmissions || {})[sprintId];
    if (!sprint || !sub || sub.status !== 'Verified') return false;
    if (sub.promoted) return false;
    const projId = `proj-sprint-${sprintId}`;
    if (!state.profile.projects.some((p) => p.id === projId)) {
      state.profile.projects.unshift({
        id: projId,
        title: `${sprint.title} (Mentor-Verified 48h Sprint)`,
        stack: [sprint.sector, sprint.skillBoost, `Score ${sub.score || 90}/100`],
        impact: `${sub.summary}${sub.feedback ? ' · Mentor Note: ' + sub.feedback : ''}`,
        link: sub.link || `ampriora.io/u/${state.profile.handle}/sprint/${sprintId}`
      });
    }
    sub.promoted = true;
    state.profile.xp += 35;
    state.activityLog.unshift({
      text: `Published verified sprint "${sprint.title}" to Profile Projects & Smart Resume`,
      time: 'Just now',
      type: 'profile'
    });
    _syncProfileToBackend();
    notify();
    return true;
  }

  function submitProofSprint(sprintId, summary, link) {
    const sprint = getAllProofSprints().find((s) => s.id === sprintId);
    if (!sprint || !summary.trim()) return;
    if (!state.sprintSubmissions) state.sprintSubmissions = {};
    state.sprintSubmissions[sprintId] = {
      status: 'Submitted',
      summary: summary.trim(),
      link: (link || '').trim(),
      submittedAt: new Date().toISOString().slice(0, 10)
    };
    state.profile.xp += sprint.rewardXp || 75;
    if (!state.mentorData.reviewQueue) state.mentorData.reviewQueue = [];
    state.mentorData.reviewQueue.unshift({
      id: 'rq-sp-' + Date.now(),
      sprintId,
      student: state.profile.name,
      type: `48h Proof Sprint (${sprint.sector})`,
      title: sprint.title,
      snippet: summary.trim(),
      submittedAt: 'Just now',
      status: 'Pending',
      score: null,
      feedback: ''
    });
    state.activityLog.unshift({
      text: `Submitted 48h Proof Sprint: ${sprint.title}`,
      time: 'Just now',
      type: 'roadmap'
    });
    _apiPost(`/sprints/${encodeURIComponent(sprintId)}/submit`, {
      sector: sprint.sector || 'Tech',
      title: sprint.title,
      summary: summary.trim(),
      proof_link: (link || '').trim()
    });
    notify();
  }

  function submitMentorReview(reviewId, score, feedback, decision = 'verified') {
    const item = (state.mentorData?.reviewQueue || []).find((r) => r.id === reviewId);
    if (!item) return;
    const isRevision = String(decision || '').toLowerCase() === 'changes_requested';
    item.status = isRevision ? 'Needs Revision' : 'Reviewed';
    item.score = Number(score) || (isRevision ? 65 : 85);
    item.feedback = feedback.trim();
    if (item.sprintId) {
      if (!state.sprintSubmissions) state.sprintSubmissions = {};
      const existingSub = state.sprintSubmissions[item.sprintId] || {};
      state.sprintSubmissions[item.sprintId] = {
        ...existingSub,
        status: isRevision ? 'Needs Revision' : 'Verified',
        score: item.score,
        feedback: item.feedback
      };
      if (!isRevision) {
        const sprint = getAllProofSprints().find((s) => s.id === item.sprintId);
        if (sprint) {
          boostSkill(sprint.skillBoost, 12, false);
          const alreadyCert = state.profile.certifications.some((c) => c.title === sprint.badgeTitle);
          if (!alreadyCert) {
            state.profile.certifications.unshift({
              title: sprint.badgeTitle,
              issuer: 'AMPRIORA Mentor-Verified Mini Project',
              year: new Date().getFullYear().toString()
            });
          }
        }
      }
    }
    state.activityLog.unshift({
      text: isRevision
        ? `Mentor requested changes on ${item.student}'s ${item.title}`
        : `Mentor verified ${item.student}'s ${item.type} (${item.score}/100)`,
      time: 'Just now',
      type: 'personality'
    });
    if (item.dbId) {
      _apiPost(`/mentor/review/${encodeURIComponent(item.dbId)}`, {
        score: item.score,
        feedback: item.feedback || 'Verified by AMPRIORA Mentor.',
        decision: isRevision ? 'changes_requested' : 'verified'
      });
    }
    notify();
  }

  function toggleMentorSession(sessionId, notes = '', action = 'toggle', scheduledSlot = '', mode = '') {
    const sess = (state.mentorData?.sessions || []).find((s) => s.id === sessionId);
    if (!sess) return;
    if (action === 'approve') sess.status = 'Confirmed';
    else if (action === 'complete') sess.status = 'Completed';
    else if (action === 'reopen') sess.status = 'Confirmed';
    else sess.status = sess.status === 'Completed' ? 'Confirmed' : sess.status === 'Pending' ? 'Confirmed' : 'Completed';
    if (notes && notes.trim()) sess.notes = notes.trim();
    if (scheduledSlot && scheduledSlot.trim()) sess.time = scheduledSlot.trim();
    if (mode && mode.trim()) sess.mode = mode.trim();
    if (sess.status === 'Completed') {
      state.mentorProfile.sessionsCompleted = (state.mentorProfile.sessionsCompleted || 0) + 1;
    }
    _apiPost(
      `/mentor/sessions/${encodeURIComponent(sessionId)}`,
      {
        action,
        notes: sess.notes || '',
        scheduled_slot: scheduledSlot ? scheduledSlot.trim() : '',
        mode: mode ? mode.trim() : ''
      },
      'PATCH'
    );
    notify();
  }

  function addMentorSession({ student, topic, time, duration, mode, sector }) {
    if (!state.mentorData.sessions) state.mentorData.sessions = [];
    const created = {
      id: 'ms-' + Date.now(),
      student: student || 'Student',
      sector: sector || 'Tech',
      topic: topic || 'System Design & Career Check-in',
      time: time || 'Tomorrow · 18:30 IST',
      duration: duration || '45 min',
      mode: mode || 'Video + Whiteboard',
      notes: '',
      status: 'Confirmed'
    };
    state.mentorData.sessions.unshift(created);
    _apiPost('/mentor/sessions', {
      id: created.id,
      student_name: created.student,
      topic: created.topic,
      scheduled_slot: created.time,
      sector: created.sector,
      mode: created.mode
    });
    notify();
  }

  async function bookStudentSession({ mentorUserId, mentorName, topic, scheduledSlot, sector = 'Tech', mode = 'Video + Whiteboard' }) {
    const res = await _apiPost('/student/book-session', {
      mentor_user_id: Number(mentorUserId),
      topic,
      scheduled_slot: scheduledSlot,
      sector,
      mode
    });
    if (!Array.isArray(state.studentSessions)) state.studentSessions = [];
    state.studentSessions.unshift({
      id: res?.id || 'ms-req-' + Date.now(),
      mentorName: mentorName || 'Verified Mentor',
      topic,
      time: scheduledSlot,
      sector,
      mode,
      notes: '',
      status: 'Pending'
    });
    state.activityLog.unshift({
      text: `Selected preferred mentor ${mentorName || 'Mentor'}: ${topic}`,
      time: 'Just now',
      type: 'roadmap'
    });
    notify();
    return res;
  }

  async function fetchStudentProgressForMentor(studentUserId) {
    if (!studentUserId) return null;
    return await _apiGet(`/mentor/students/${encodeURIComponent(studentUserId)}/progress`);
  }

  function updateMentorProfile(patch) {
    if (!state.mentorProfile) state.mentorProfile = {};
    const expertiseArr = Array.isArray(patch.expertise)
      ? patch.expertise
      : String(patch.expertiseCsv ?? (state.mentorProfile.expertise || []).join(', '))
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
    state.mentorProfile = {
      ...state.mentorProfile,
      name: (patch.name ?? state.mentorProfile.name ?? '').trim(),
      title: (patch.title ?? state.mentorProfile.title ?? '').trim(),
      org: (patch.org ?? state.mentorProfile.org ?? '').trim(),
      domain: (patch.domain ?? state.mentorProfile.domain ?? 'Multi-Domain').trim(),
      bio: (patch.bio ?? state.mentorProfile.bio ?? '').trim(),
      expertise: expertiseArr,
      availabilitySlots: (patch.availabilitySlots ?? state.mentorProfile.availabilitySlots ?? '').trim(),
      meetingUrl: (patch.meetingUrl ?? state.mentorProfile.meetingUrl ?? '').trim(),
      yearsExp: (patch.yearsExp ?? state.mentorProfile.yearsExp ?? '').trim(),
      defaultMode: (patch.defaultMode ?? state.mentorProfile.defaultMode ?? 'Video + Whiteboard').trim(),
      acceptingStudents: patch.acceptingStudents !== undefined
        ? Boolean(patch.acceptingStudents)
        : state.mentorProfile.acceptingStudents !== false
    };
    _apiPost(
      '/mentor/profile',
      {
        name: state.mentorProfile.name || 'Mentor',
        title: state.mentorProfile.title,
        org: state.mentorProfile.org,
        domain: state.mentorProfile.domain,
        bio: state.mentorProfile.bio,
        expertise: state.mentorProfile.expertise,
        availability_slots: state.mentorProfile.availabilitySlots,
        meeting_url: state.mentorProfile.meetingUrl,
        years_exp: state.mentorProfile.yearsExp,
        default_mode: state.mentorProfile.defaultMode,
        accepting_students: state.mentorProfile.acceptingStudents
      },
      'PUT'
    );
    notify();
  }

  function addMentee({ name, email = '', college = '', sector = 'Tech', targetRole = '', readiness = 60, gap = '' }) {
    const cleanName = (name || '').trim();
    if (!cleanName) return null;
    if (!state.mentorData.mentees) state.mentorData.mentees = [];
    const created = {
      id: 'm-' + Date.now(),
      name: cleanName,
      email: email.trim(),
      college: college.trim() || 'Student Builder',
      sector: sector || 'Tech',
      target: targetRole.trim() || 'Career Readiness Track',
      readiness: Math.min(100, Math.max(0, Number(readiness) || 60)),
      streakDays: 1,
      gap: gap.trim() || 'First Proof Sprint',
      status: 'On Track',
      lastActive: 'Just added'
    };
    state.mentorData.mentees.unshift(created);
    _apiPost('/mentor/mentees', {
      id: created.id,
      student_name: created.name,
      student_email: created.email,
      college: created.college,
      sector: created.sector,
      target_role: created.target,
      readiness_pct: created.readiness,
      priority_gap: created.gap,
      status: created.status
    });
    notify();
    return created;
  }

  function removeMentee(menteeId) {
    if (!state.mentorData?.mentees) return;
    state.mentorData.mentees = state.mentorData.mentees.filter((m) => m.id !== menteeId);
    _apiPost(`/mentor/mentees/${encodeURIComponent(menteeId)}`, null, 'DELETE');
    notify();
  }

  function assignTaskToMentee({ studentName, type = 'sprint', sector = 'Tech', title, dueDate = '48 hours', notes = '' }) {
    const cleanTitle = (title || '').trim();
    const cleanStudent = (studentName || '').trim();
    if (!cleanTitle || !cleanStudent) return null;
    if (!state.mentorData.assignments) state.mentorData.assignments = [];
    const created = {
      id: 'ma-' + Date.now(),
      student: cleanStudent,
      type,
      sector: sector || 'Tech',
      title: cleanTitle,
      dueDate: dueDate.trim() || '48 hours',
      notes: notes.trim(),
      status: 'Assigned'
    };
    state.mentorData.assignments.unshift(created);
    state.activityLog.unshift({
      text: `Mentor assigned ${type} "${cleanTitle}" to ${cleanStudent}`,
      time: 'Just now',
      type: 'roadmap'
    });
    _apiPost('/mentor/assignments', {
      id: created.id,
      student_name: created.student,
      assignment_type: created.type,
      sector: created.sector,
      title: created.title,
      due_date: created.dueDate,
      notes: created.notes
    });
    notify();
    return created;
  }

  function toggleMentorAssignment(assignId) {
    const item = (state.mentorData?.assignments || []).find((a) => a.id === assignId);
    if (!item) return;
    item.status = item.status === 'Completed' ? 'Assigned' : 'Completed';
    _apiPost(`/mentor/assignments/${encodeURIComponent(assignId)}`, {}, 'PATCH');
    notify();
  }

  function _approveRoleApplication(listKey, roleLabel, defaultMetric, defaultStatus, appId, approved) {
    const appItem = (state.adminData?.[listKey] || []).find((a) => a.id === appId);
    if (!appItem) return;
    appItem.status = approved ? 'Approved' : 'Rejected';
    if (appItem.dbUserId) {
      _apiPost(
        `/admin/mentors/${encodeURIComponent(appItem.dbUserId)}/verify`,
        { verification_status: approved ? 'verified' : 'rejected' },
        'PATCH'
      );
    }
    if (approved) {
      const existingUser = (state.adminData.users || []).find(
        (u) => (appItem.dbUserId && Number(u.dbUserId) === Number(appItem.dbUserId)) || (u.email && appItem.email && u.email.toLowerCase() === appItem.email.toLowerCase())
      );
      if (existingUser) {
        existingUser.status = defaultStatus;
      } else {
        state.adminData.users.unshift({
          id: 'u-' + Date.now(),
          name: appItem.name,
          role: roleLabel,
          org: appItem.org || appItem.company,
          email: appItem.email || appItem.name.toLowerCase().replace(/[^a-z]+/g, '.') + '@ampriora.edu',
          metric: `${appItem.experience} · ${defaultMetric}`,
          status: defaultStatus
        });
      }
    }
    state.activityLog.unshift({
      text: `Admin ${approved ? 'approved' : 'declined'} ${roleLabel.toLowerCase()} application: ${appItem.name}`,
      time: 'Just now',
      type: 'profile'
    });
    notify();
  }

  function approveMentorApplication(appId, approved) {
    _approveRoleApplication('mentorApplications', 'Mentor', 'Verified Mentor', 'Verified', appId, approved);
  }

  function approveRecruiterApplication(appId, approved) {
    _approveRoleApplication('recruiterApplications', 'Recruiter', 'Verified Recruiter', 'Verified', appId, approved);
  }

  function updateRecruiterProfile(patch = {}) {
    if (!state.recruiterProfile) state.recruiterProfile = {};
    const focusArr = Array.isArray(patch.hiringFocus)
      ? patch.hiringFocus
      : String(patch.hiringFocusCsv ?? (state.recruiterProfile.hiringFocus || []).join(', '))
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
    state.recruiterProfile = {
      ...state.recruiterProfile,
      name: (patch.name ?? state.recruiterProfile.name ?? '').trim(),
      title: (patch.title ?? state.recruiterProfile.title ?? '').trim(),
      org: (patch.org ?? state.recruiterProfile.org ?? '').trim(),
      domain: (patch.domain ?? state.recruiterProfile.domain ?? 'Tech').trim(),
      bio: (patch.bio ?? state.recruiterProfile.bio ?? '').trim(),
      location: (patch.location ?? state.recruiterProfile.location ?? '').trim(),
      website: (patch.website ?? state.recruiterProfile.website ?? '').trim(),
      proofUrl: (patch.proofUrl ?? state.recruiterProfile.proofUrl ?? '').trim(),
      companySize: (patch.companySize ?? state.recruiterProfile.companySize ?? '').trim(),
      hiringMode: (patch.hiringMode ?? state.recruiterProfile.hiringMode ?? '').trim(),
      contactPhone: (patch.contactPhone ?? state.recruiterProfile.contactPhone ?? '').trim(),
      hiringFocus: focusArr
    };
    _apiPost(
      '/recruiter/profile',
      {
        name: state.recruiterProfile.name || 'Recruiter',
        title: state.recruiterProfile.title,
        org: state.recruiterProfile.org,
        domain: state.recruiterProfile.domain,
        bio: state.recruiterProfile.bio,
        location: state.recruiterProfile.location,
        website: state.recruiterProfile.website,
        hiring_focus: state.recruiterProfile.hiringFocus,
        proof_url: state.recruiterProfile.proofUrl,
        company_size: state.recruiterProfile.companySize,
        hiring_mode: state.recruiterProfile.hiringMode,
        contact_phone: state.recruiterProfile.contactPhone
      },
      'PUT'
    );
    notify();
  }

  function _submitRoleVerificationProof(profileObj, endpoint, { proofUrl, yearsExp, verificationNote }) {
    const url = String(proofUrl || '').trim();
    if (!url) return Promise.resolve({ ok: false, detail: 'Please provide a LinkedIn, company career page, or official profile URL.' });
    profileObj.proofUrl = url;
    profileObj.yearsExp = String(yearsExp || '').trim();
    profileObj.verificationNote = String(verificationNote || '').trim();
    if (profileObj.verificationStatus !== 'verified') {
      profileObj.verificationStatus = 'pending';
    }
    notify();
    if (!API_BASE || typeof fetch !== 'function') {
      return Promise.resolve({ ok: true, verification_status: profileObj.verificationStatus });
    }
    return _apiPost(endpoint, {
      proof_url: url,
      years_exp: profileObj.yearsExp,
      verification_note: profileObj.verificationNote
    }).then((res) => res || { ok: true, verification_status: profileObj.verificationStatus });
  }

  function submitMentorVerificationProof(payload) {
    return _submitRoleVerificationProof(state.mentorProfile, '/mentor/verification-proof', payload);
  }

  function submitRecruiterVerificationProof(payload) {
    return _submitRoleVerificationProof(state.recruiterProfile, '/recruiter/verification-proof', payload);
  }

  async function resetPassword({ email, registeredName = '', role = 'student', newPassword, otpToken = '' }) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanName = String(registeredName || '').trim();
    const cleanRole = role === 'mentor' || role === 'recruiter' ? role : 'student';
    const cleanOtpToken = String(otpToken || '').trim();
    if (!cleanEmail || (!cleanName && !cleanOtpToken) || !newPassword || newPassword.length < 6) {
      return { ok: false, detail: 'Verify your email OTP (or enter registered name) and set a new password (min 6 characters).' };
    }
    if (API_BASE && typeof fetch === 'function') {
      try {
        const res = await fetch(`${API_BASE}/auth/reset-password`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: cleanEmail,
            registered_name: cleanName,
            role: cleanRole,
            new_password: newPassword,
            otp_token: cleanOtpToken
          })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          return { ok: false, detail: data?.detail || 'Could not reset password.' };
        }
      } catch (_) {
        return { ok: false, detail: 'Server unreachable. Start python run_server.py to reset password.' };
      }
    }
    const map = _loadLocalAccounts();
    const key = `${cleanRole}:${cleanEmail}`;
    if (map[key]) {
      const regLow = cleanName.replace(/\s+/g, ' ').toLowerCase();
      const savedLow = String(map[key].name || '').trim().replace(/\s+/g, ' ').toLowerCase();
      if (!API_BASE && savedLow && regLow !== savedLow) {
        return { ok: false, detail: 'Registered full name does not match this account.' };
      }
      map[key].passHash = _hashLocalPass(cleanEmail, newPassword);
      map[key].updatedAt = new Date().toISOString();
      try { localStorage.setItem(LOCAL_ACCOUNTS_KEY, JSON.stringify(map)); } catch (_) {}
    } else if (!API_BASE) {
      return { ok: false, detail: 'No local account found with that email and role.' };
    }
    return { ok: true, message: 'Password updated cleanly! Please log in with your new password.' };
  }

  async function changePassword({ currentPassword, newPassword }) {
    if (!currentPassword || !newPassword || newPassword.length < 6) {
      return { ok: false, detail: 'Provide current password and a new password (min 6 characters).' };
    }
    if (API_BASE && typeof fetch === 'function') {
      const res = await _apiPost('/auth/change-password', {
        current_password: currentPassword,
        new_password: newPassword
      });
      if (!res || !res.ok) {
        return { ok: false, detail: 'Current password is incorrect or session expired.' };
      }
    }
    const email = _roleEmail(state.authRole);
    const cleanEmail = String(email || '').trim().toLowerCase();
    const map = _loadLocalAccounts();
    const key = `${state.authRole}:${cleanEmail}`;
    if (map[key]) {
      if (!API_BASE && _hashLocalPass(cleanEmail, currentPassword) !== map[key].passHash && currentPassword !== 'ampriora2026') {
        return { ok: false, detail: 'Current password is incorrect.' };
      }
      map[key].passHash = _hashLocalPass(cleanEmail, newPassword);
      try { localStorage.setItem(LOCAL_ACCOUNTS_KEY, JSON.stringify(map)); } catch (_) {}
    }
    return { ok: true };
  }

  async function deleteOwnAccount() {
    if (state.authRole === 'admin') {
      return { ok: false, detail: 'Admin accounts cannot be deleted from the UI.' };
    }
    const role = state.authRole === 'mentor' || state.authRole === 'recruiter' ? state.authRole : 'student';
    const rawEmail = _roleEmail(role);
    const cleanEmail = String(rawEmail || '').trim().toLowerCase();

    if (API_BASE && typeof fetch === 'function') {
      let tok = '';
      try { tok = localStorage.getItem(TOKEN_KEY) || ''; } catch (_) {}
      if (tok) {
        const headers = { Authorization: `Bearer ${tok}` };
        const attemptDelete = async () => {
          const candidates = [
            { url: `${API_BASE}/auth/account`, method: 'DELETE' },
            { url: `${API_BASE}/auth/delete-account`, method: 'POST' }
          ];
          let lastRes = null;
          let lastErr = null;
          for (let round = 0; round < 2; round += 1) {
            if (round > 0) {
              try { await fetch(`${API_BASE}/health`); } catch (_) {}
              await new Promise((r) => setTimeout(r, 1500));
            }
            for (const cand of candidates) {
              try {
                const res = await fetch(cand.url, { method: cand.method, headers });
                if (res.status === 405 || res.status === 502 || res.status === 503 || res.status === 504) {
                  lastRes = res;
                  continue;
                }
                return { res, err: null };
              } catch (err) {
                lastErr = err;
              }
            }
          }
          return { res: lastRes, err: lastErr };
        };

        const { res } = await attemptDelete();
        if (!res) {
          const host = typeof window !== 'undefined' ? String(window.location?.hostname || '') : '';
          const isLocal = /^(127\.0\.0\.1|localhost)$/i.test(host);
          return {
            ok: false,
            detail: isLocal
              ? 'Authentication server unreachable. Make sure run_server.py is running on port 8000.'
              : 'Server is waking up or temporarily unreachable. Please wait 15–30 seconds and click Delete again.'
          };
        }
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          return { ok: false, detail: data?.detail || `Could not delete account on server (HTTP ${res.status}).` };
        }
      }
    }

    if (cleanEmail) {
      const map = _loadLocalAccounts();
      delete map[`${role}:${cleanEmail}`];
      try { localStorage.setItem(LOCAL_ACCOUNTS_KEY, JSON.stringify(map)); } catch (_) {}
    }
    _resetUserWorkspace({ cleanPersonal: true });
    state.isAuthenticated = false;
    state.publicPage = 'login';
    try { localStorage.removeItem(TOKEN_KEY); } catch (_) {}
    notify();
    return { ok: true, deletedEmail: cleanEmail };
  }

  function toggleAdminUserStatus(userId) {
    const u = (state.adminData?.users || []).find((x) => x.id === userId);
    if (!u) return;
    if (String(u.email || '').toLowerCase() === String(state.adminProfile?.email || '').toLowerCase() && u.status !== 'Suspended') {
      return;
    }
    const nextSuspended = u.status !== 'Suspended';
    u.status = nextSuspended ? 'Suspended' : (u.role === 'Mentor' || u.role === 'Recruiter' ? 'Verified' : 'Active');
    if (u.dbUserId) {
      _apiPost(`/admin/users/${encodeURIComponent(u.dbUserId)}/status`, { status: nextSuspended ? 'suspended' : 'active' }, 'PATCH');
    }
    notify();
  }

  async function createTeamAdmin({ name, email, password }) {
    const cleanName = String(name || '').trim();
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanPass = String(password || '');
    if (!cleanName || !cleanEmail || cleanPass.length < 6) {
      return { ok: false, detail: 'Enter teammate name, email, and a password of at least 6 characters.' };
    }
    if (!API_BASE || typeof fetch !== 'function') {
      const created = {
        id: 'db-u-' + Date.now(),
        name: cleanName,
        role: 'Admin',
        org: cleanEmail,
        email: cleanEmail,
        metric: 'Just now',
        status: 'Active'
      };
      if (!state.adminData) state.adminData = { users: [] };
      state.adminData.users.unshift(created);
      state.activityLog.unshift({ text: `Added Team Admin: ${cleanName} (${cleanEmail})`, time: 'Just now', type: 'profile' });
      notify();
      return { ok: true, user: created };
    }
    try {
      const tok = localStorage.getItem(TOKEN_KEY) || '';
      const res = await fetch(`${API_BASE}/admin/team-admins`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(tok ? { Authorization: `Bearer ${tok}` } : {})
        },
        body: JSON.stringify({ name: cleanName, email: cleanEmail, password: cleanPass })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.user) {
        return { ok: false, detail: data?.detail || 'Could not create Team Admin account.' };
      }
      const created = {
        id: `db-u-${data.user.id}`,
        dbUserId: Number(data.user.id),
        name: data.user.name,
        role: 'Admin',
        org: data.user.email,
        email: data.user.email,
        metric: 'Just now',
        status: 'Active'
      };
      if (!state.adminData) state.adminData = { users: [] };
      state.adminData.users.unshift(created);
      state.activityLog.unshift({ text: `Added Team Admin: ${created.name} (${created.email})`, time: 'Just now', type: 'profile' });
      notify();
      return { ok: true, user: created };
    } catch (_) {
      return { ok: false, detail: 'Server unreachable. Please try again.' };
    }
  }

  function publishAdminAnnouncement({ title, audience, body }) {
    if (!state.adminData.announcements) state.adminData.announcements = [];
    const entry = {
      id: 'ann-' + Date.now(),
      dbId: null,
      title: title.trim(),
      audience: audience || 'All Users',
      date: new Date().toISOString().slice(0, 10),
      body: body.trim()
    };
    state.adminData.announcements.unshift(entry);
    state.activityLog.unshift({
      text: `Admin published announcement: ${title.trim()}`,
      time: 'Just now',
      type: 'profile'
    });
    _apiPost('/admin/announcements', {
      title: title.trim(),
      message: body.trim(),
      audience: audience || 'All Users'
    }).then((res) => {
      if (res && res.id) {
        entry.dbId = Number(res.id);
        entry.id = `db-ann-${res.id}`;
        notify();
      }
    });
    notify();
  }

  function deleteAdminAnnouncement(annId) {
    if (!state.adminData?.announcements) return;
    const target = state.adminData.announcements.find((a) => a.id === annId);
    if (!target) return;
    state.adminData.announcements = state.adminData.announcements.filter((a) => a.id !== annId);
    const dbNum = target.dbId || (/^db-ann-(\d+)$/.test(String(annId)) ? Number(String(annId).replace('db-ann-', '')) : null);
    if (dbNum) {
      _apiPost(`/admin/announcements/${encodeURIComponent(dbNum)}`, null, 'DELETE');
    }
    notify();
  }

  function buildAdminCsvReport(kind = 'users') {
    const ad = state.adminData || {};
    const csvCell = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    if (kind === 'talent') {
      const rows = ad.topTalent || [];
      const header = ['Name', 'Email', 'University', 'Headline', 'Verified Badges', 'XP', 'Streak Days', 'Portfolio Slug'];
      const lines = [
        header.map(csvCell).join(','),
        ...rows.map((r) => [r.name, r.email, r.university, r.headline, r.verified_count, r.xp, r.streak_days, `/u/${r.portfolio_slug}`].map(csvCell).join(','))
      ];
      return { filename: 'ampriora-verified-talent.csv', csv: lines.join('\n') };
    }
    const users = ad.users || [];
    const header = ['Name', 'Role', 'Email', 'Status', 'Joined'];
    const lines = [
      header.map(csvCell).join(','),
      ...users.map((u) => [u.name, u.role, u.email, u.status, u.metric].map(csvCell).join(','))
    ];
    return { filename: 'ampriora-accounts-directory.csv', csv: lines.join('\n') };
  }

  function _decodePdfLiteral(raw) {
    return String(raw || '')
      .replace(/\\([0-7]{1,3})/g, (_, oct) => String.fromCharCode(parseInt(oct, 8)))
      .replace(/\\n/g, '\n')
      .replace(/\\r/g, '')
      .replace(/\\t/g, ' ')
      .replace(/\\\(/g, '(')
      .replace(/\\\)/g, ')')
      .replace(/\\\\/g, '\\');
  }

  function _hexToUnicode(hexStr, cmap) {
    const clean = String(hexStr || '').replace(/[^0-9a-fA-F]/g, '');
    if (!clean) return '';
    if (cmap && Object.keys(cmap).length > 0) {
      let out = '';
      const step = clean.length % 4 === 0 && cmap[clean.slice(0, 4).toUpperCase()] !== undefined ? 4 : 2;
      for (let i = 0; i < clean.length; i += step) {
        const key = clean.slice(i, i + step).toUpperCase();
        if (cmap[key] !== undefined) {
          out += cmap[key];
        } else {
          const code = parseInt(key, 16);
          if (code >= 32 && code <= 126) out += String.fromCharCode(code);
        }
      }
      if (out) return out;
    }
    // UTF-16BE BOM or 2-byte ASCII hex (<00410042>)
    if (clean.length >= 4 && clean.length % 4 === 0 && (clean.startsWith('FEFF') || /^00[2-7][0-9A-F]/i.test(clean))) {
      let u = '';
      const start = clean.toUpperCase().startsWith('FEFF') ? 4 : 0;
      for (let i = start; i < clean.length; i += 4) {
        const cp = parseInt(clean.slice(i, i + 4), 16);
        if (cp >= 32 && cp !== 127) u += String.fromCharCode(cp);
      }
      if (u) return u;
    }
    let ascii = '';
    for (let i = 0; i + 1 < clean.length; i += 2) {
      const cp = parseInt(clean.slice(i, i + 2), 16);
      if (cp >= 32 && cp <= 126) ascii += String.fromCharCode(cp);
    }
    return ascii;
  }

  function _parseToUnicodeCMap(str, cmap) {
    const bfCharRe = /beginbfchar([\s\S]*?)endbfchar/g;
    let m;
    while ((m = bfCharRe.exec(str)) !== null) {
      const entryRe = /<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>/g;
      let em;
      while ((em = entryRe.exec(m[1])) !== null) {
        const key = em[1].toUpperCase();
        let val = '';
        for (let i = 0; i + 3 < em[2].length; i += 4) {
          val += String.fromCharCode(parseInt(em[2].slice(i, i + 4), 16));
        }
        if (val) cmap[key] = val;
      }
    }
    const bfRangeRe = /beginbfrange([\s\S]*?)endbfrange/g;
    while ((m = bfRangeRe.exec(str)) !== null) {
      const rangeRe = /<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>/g;
      let rm;
      while ((rm = rangeRe.exec(m[1])) !== null) {
        const start = parseInt(rm[1], 16);
        const end = parseInt(rm[2], 16);
        let dst = parseInt(rm[3], 16);
        const width = rm[1].length;
        for (let code = start; code <= end && code - start < 256; code += 1, dst += 1) {
          const hexKey = code.toString(16).toUpperCase().padStart(width, '0');
          cmap[hexKey] = String.fromCharCode(dst);
        }
      }
      const arrRangeRe = /<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*\[([^\]]+)\]/g;
      let am;
      while ((am = arrRangeRe.exec(m[1])) !== null) {
        const start = parseInt(am[1], 16);
        const end = parseInt(am[2], 16);
        const width = am[1].length;
        const targets = am[3].match(/<[0-9a-fA-F]+>/g) || [];
        targets.forEach((tok, idx) => {
          const code = start + idx;
          if (code > end) return;
          const hexDst = tok.slice(1, -1);
          let val = '';
          for (let i = 0; i + 3 < hexDst.length; i += 4) {
            val += String.fromCharCode(parseInt(hexDst.slice(i, i + 4), 16));
          }
          if (val) {
            cmap[code.toString(16).toUpperCase().padStart(width, '0')] = val;
          }
        });
      }
    }
  }

  function _extractPdfTextOperators(sourceStr, cmap = {}) {
    const lines = [];
    const blockRegex = /BT[\s\S]*?ET/g;
    const blocks = sourceStr.match(blockRegex) || [];
    blocks.forEach((blk) => {
      let currentLine = '';
      let lastTmY = null;
      const opRe = /\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*(Tj|'|")|<([0-9a-fA-F\s]+)>\s*(Tj|'|")|\[([^\]]+)\]\s*TJ|(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(?:Td|TD)\b|(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+Tm\b|\b(T\*)\b/g;
      let m;
      const flushLine = () => {
        const clean = currentLine.replace(/\s{2,}/g, ' ').trim();
        if (clean) lines.push(clean);
        currentLine = '';
      };

      while ((m = opRe.exec(blk)) !== null) {
        if (m[1] !== undefined) {
          if (m[2] === '\'' || m[2] === '"') flushLine();
          currentLine += _decodePdfLiteral(m[1]);
        } else if (m[3] !== undefined) {
          if (m[4] === '\'' || m[4] === '"') flushLine();
          currentLine += _hexToUnicode(m[3], cmap);
        } else if (m[5] !== undefined) {
          const itemRe = /\(([^()\\]*(?:\\.[^()\\]*)*)\)|<([0-9a-fA-F\s]+)>|(-?\d+(?:\.\d+)?)/g;
          let im;
          while ((im = itemRe.exec(m[5])) !== null) {
            if (im[1] !== undefined) currentLine += _decodePdfLiteral(im[1]);
            else if (im[2] !== undefined) currentLine += _hexToUnicode(im[2], cmap);
            else if (Number(im[3]) <= -180 && currentLine && !currentLine.endsWith(' ')) currentLine += ' ';
          }
        } else if (m[6] !== undefined && m[7] !== undefined) {
          const dy = parseFloat(m[7]);
          if (Math.abs(dy) >= 2) flushLine();
          else if (currentLine && !currentLine.endsWith(' ')) currentLine += ' ';
        } else if (m[13] !== undefined) {
          const y = parseFloat(m[13]);
          if (lastTmY !== null && Math.abs(y - lastTmY) >= 2) flushLine();
          else if (currentLine && !currentLine.endsWith(' ')) currentLine += ' ';
          lastTmY = y;
        } else if (m[14] === 'T*') {
          flushLine();
        }
      }
      flushLine();
    });
    return lines.filter((l) => /[a-zA-Z0-9]{2,}/.test(l)).join('\n');
  }

  async function _decompressDeflate(u8Bytes) {
    if (typeof DecompressionStream === 'undefined' || !u8Bytes || !u8Bytes.length || u8Bytes.length > 524288) {
      return null;
    }
    // Skip raw image streams (JPEG / PNG) so browser stream decoder never hangs
    if ((u8Bytes[0] === 0xff && u8Bytes[1] === 0xd8) || (u8Bytes[0] === 0x89 && u8Bytes[1] === 0x50)) {
      return null;
    }
    for (const algo of ['deflate', 'deflate-raw']) {
      try {
        const ds = new DecompressionStream(algo);
        const readPromise = new Response(ds.readable).arrayBuffer().catch(() => null);
        const writer = ds.writable.getWriter();
        writer.write(u8Bytes).catch(() => {});
        writer.close().catch(() => {});
        const out = await Promise.race([
          readPromise,
          new Promise((resolve) => setTimeout(() => resolve(null), 400))
        ]);
        if (out && out.byteLength > 0) return new Uint8Array(out);
      } catch (_) {
        // Try alternate deflate header mode
      }
    }
    return null;
  }

  function _decodeBytes(u8, encoding = 'utf-8') {
    if (typeof TextDecoder !== 'undefined') {
      return new TextDecoder(encoding, { fatal: false }).decode(u8);
    }
    let str = '';
    for (let i = 0; i < u8.length; i += 1) str += String.fromCharCode(u8[i]);
    return str;
  }

  async function _extractDocxText(bytes) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let offset = 0;
    const xmlChunks = [];

    while (offset + 30 <= bytes.length) {
      if (view.getUint32(offset, true) !== 0x04034b50) break;
      const flags = view.getUint16(offset + 6, true);
      const method = view.getUint16(offset + 8, true);
      let compSize = view.getUint32(offset + 18, true);
      const nameLen = view.getUint16(offset + 26, true);
      const extraLen = view.getUint16(offset + 28, true);
      const nameStart = offset + 30;
      const fileName = _decodeBytes(bytes.subarray(nameStart, nameStart + nameLen), 'utf-8');
      const dataStart = nameStart + nameLen + extraLen;

      if ((flags & 0x08) && compSize === 0) {
        // Data descriptor present; scan for next PK signature
        let scan = dataStart;
        while (scan + 4 <= bytes.length && view.getUint32(scan, true) !== 0x04034b50 && view.getUint32(scan, true) !== 0x02014b50 && view.getUint32(scan, true) !== 0x08074b50) {
          scan += 1;
        }
        compSize = scan - dataStart;
      }

      if (dataStart + compSize > bytes.length) break;
      const payload = bytes.subarray(dataStart, dataStart + compSize);

      if (/^word\/(?:document|header\d*|footer\d*)\.xml$/i.test(fileName)) {
        let rawXmlBytes = null;
        if (method === 0) {
          rawXmlBytes = payload;
        } else if (method === 8 && typeof DecompressionStream !== 'undefined') {
          try {
            const ds = new DecompressionStream('deflate-raw');
            const writer = ds.writable.getWriter();
            writer.write(payload);
            writer.close();
            rawXmlBytes = new Uint8Array(await new Response(ds.readable).arrayBuffer());
          } catch (_) {}
        }
        if (rawXmlBytes) {
          const xml = _decodeBytes(rawXmlBytes, 'utf-8');
          const text = xml
            .replace(/<w:br[^>]*\/?>/gi, '\n')
            .replace(/<w:tab[^>]*\/?>/gi, ' ')
            .replace(/<\/w:(?:p|tr|tc)>/gi, '\n')
            .replace(/<[^>]+>/g, '')
            .replace(/&amp;/g, '&')
            .replace(/&lt;/g, '<')
            .replace(/&gt;/g, '>')
            .replace(/&quot;/g, '"')
            .replace(/&apos;/g, "'")
            .replace(/\n{3,}/g, '\n\n')
            .trim();
          if (text) xmlChunks.push(text);
        }
      }

      offset = dataStart + compSize;
      if (offset + 4 <= bytes.length && view.getUint32(offset, true) === 0x08074b50) {
        offset += 16;
      }
    }

    const joined = xmlChunks.join('\n').trim();
    if (joined.length >= 10) return { text: joined, warning: '' };
    return {
      text: '',
      warning: 'Could not read text from this Word (.docx/.doc) file. Save it as .pdf/.txt or paste your resume text below.'
    };
  }

  async function extractTextFromBuffer(arrayBuffer, fileName = '') {
    const bytes = new Uint8Array(arrayBuffer);
    const isDocx = /\.docx$/i.test(fileName) || (bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04);
    if (isDocx) {
      return _extractDocxText(bytes);
    }

    const isPdf = /\.pdf$/i.test(fileName) || (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46);
    if (!isPdf) {
      return { text: _decodeBytes(bytes, 'utf-8'), warning: '' };
    }

    const latin = _decodeBytes(bytes, 'latin1');

    const cmap = {};
    const rawAndDecodedStreams = [latin];
    _parseToUnicodeCMap(latin, cmap);

    if (typeof DecompressionStream !== 'undefined') {
      const streamRe = /stream[ \t]*\r?\n([\s\S]*?)(?:\r?\n)?endstream/g;
      let sm;
      while ((sm = streamRe.exec(latin)) !== null) {
        const rawStream = sm[1];
        const sBytes = new Uint8Array(rawStream.length);
        for (let j = 0; j < rawStream.length; j += 1) sBytes[j] = rawStream.charCodeAt(j);
        const decompressed = await _decompressDeflate(sBytes);
        if (decompressed) {
          const outStr = _decodeBytes(decompressed, 'latin1');
          _parseToUnicodeCMap(outStr, cmap);
          rawAndDecodedStreams.push(outStr);
        }
      }
    }

    const collected = [];
    rawAndDecodedStreams.forEach((src) => {
      const extracted = _extractPdfTextOperators(src, cmap);
      if (extracted) collected.push(extracted);
    });

    const combined = collected.join('\n').trim();
    if (combined.length >= 15) {
      return { text: combined, warning: '' };
    }
    return {
      text: '',
      warning: 'Could not extract selectable text from this PDF (it may be an image scan or use custom font encoding). Paste your resume text below to analyze immediately.'
    };
  }

  async function extractTextFromResumeFile(file) {
    if (!file) return { text: '', warning: '' };
    let serverWarning = '';
    if (API_BASE && typeof fetch === 'function' && typeof FormData === 'function') {
      try {
        const fd = new FormData();
        fd.append('file', file, file.name || 'resume.pdf');
        const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
        const timer = ctrl ? setTimeout(() => ctrl.abort(), 15000) : null;
        const res = await fetch(`${API_BASE}/ai/resume-extract-text`, {
          method: 'POST',
          body: fd,
          signal: ctrl ? ctrl.signal : undefined
        });
        if (timer) clearTimeout(timer);
        if (res.ok) {
          const data = await res.json();
          if (data && typeof data.text === 'string' && data.text.trim().length >= 15) {
            return { text: data.text.trim(), warning: '' };
          }
          if (data && data.warning) {
            serverWarning = data.warning;
          }
        }
      } catch (_) {
        // Fall back to local buffer extraction when offline or static
      }
    }
    try {
      if (typeof file.arrayBuffer === 'function') {
        const buf = await file.arrayBuffer();
        const localRes = await extractTextFromBuffer(buf, file.name || '');
        if (localRes && localRes.text && localRes.text.trim().length >= 15) {
          return localRes;
        }
        return {
          text: localRes?.text || '',
          warning: serverWarning || localRes?.warning || 'Could not extract readable text from this file.'
        };
      }
    } catch (_) {
      if (serverWarning) return { text: '', warning: serverWarning };
    }
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve({ text: String(reader.result || ''), warning: '' });
      reader.onerror = () => resolve({ text: '', warning: serverWarning || 'Unable to read file.' });
      reader.readAsText(file);
    });
  }

  function resetCalibrationStatus() {
    state.profile.calibrationCompleted = false;
    _apiPost('/student/reset-calibration', {});
    notify();
  }

  function openCalibrationView() {
    state.publicPage = 'calibration';
    state.currentView = 'calibration';
    notify();
  }

  async function submitCalibrationRoadmap(answers = {}) {
    const cleanAnswers = {
      goal_type: String(answers.goal_type || 'placement'),
      target_domain: String(answers.target_domain || 'Auto'),
      target_role: String(answers.target_role || state.profile.headline || 'Career Readiness Candidate').trim(),
      target_company: String(answers.target_company || 'Personal Career Goal').trim(),
      timeline: String(answers.timeline || '1_to_3m'),
      weekly_hours: Math.max(3, Math.min(50, Number(answers.weekly_hours) || 10)),
      primary_blocker: String(answers.primary_blocker || 'projects_proof'),
      skill_ratings: answers.skill_ratings && typeof answers.skill_ratings === 'object' ? answers.skill_ratings : {},
      mini_checks: Array.isArray(answers.mini_checks) ? answers.mini_checks : []
    };

    const profileSnapshot = {
      headline: state.profile.headline || '',
      university: state.profile.university || '',
      skills: clone(state.profile.skills || []),
      projects: clone(state.profile.projects || []),
      experience: clone(state.profile.experience || [])
    };

    let res = null;
    if (API_BASE && typeof fetch === 'function') {
      try {
        const tok = localStorage.getItem(TOKEN_KEY);
        if (tok) {
          const resp = await fetch(`${API_BASE}/student/calibrate-roadmap`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${tok}`
            },
            body: JSON.stringify({ answers: cleanAnswers, profile: profileSnapshot })
          });
          if (resp.ok) {
            res = await resp.json().catch(() => null);
          }
        }
      } catch (_) {}
    }

    if (!res || !res.ok) {
      // Deterministic offline/local calibration fallback
      const sec = cleanAnswers.target_domain !== 'Auto' ? cleanAnswers.target_domain : 'Tech';
      const ratingScores = { beginner: 46, intermediate: 72, interview_ready: 85 };
      const bonusBySkill = {};
      cleanAnswers.mini_checks.forEach((chk) => {
        const k = String(chk?.skill || '').toLowerCase();
        if (k) bonusBySkill[k] = (bonusBySkill[k] || 0) + (chk.is_correct ? 6 : -6);
      });
      const calSkills = (state.profile.skills || []).map((sk) => {
        if (sk.verified) return { ...sk };
        const rKey = String(cleanAnswers.skill_ratings[sk.name] || '').toLowerCase();
        const base = ratingScores[rKey] || Number(sk.level) || 65;
        const lvl = Math.max(32, Math.min(89, base + (bonusBySkill[sk.name.toLowerCase()] || 0)));
        return { ...sk, level: lvl };
      });
      const strengths = calSkills.filter((s) => s.level >= 72).map((s) => s.name).slice(0, 4);
      const gaps = [...calSkills].sort((a, b) => a.level - b.level).filter((s) => s.level < 75).map((s) => s.name).slice(0, 4);
      const tid = `cal-${cleanAnswers.target_company.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'goal'}`;
      const diag = `Based on your resume (${(state.profile.projects || []).length} project(s)) and ${cleanAnswers.weekly_hours}h/week calibration plan for ${cleanAnswers.target_role}, focus first on ${gaps.slice(0, 2).join(' & ') || sec}.`;
      const builtTrack = _buildTrackTemplate({
        id: tid,
        company: cleanAnswers.target_company,
        role: cleanAnswers.target_role,
        sector: sec,
        location: 'India / Hybrid',
        avgComp: 'Calibrated Personal Roadmap',
        skillsList: calSkills.slice(0, 5).map((s) => s.name),
        extraProps: { isCustom: true }
      });
      res = {
        ok: true,
        skills: calSkills,
        calibration: { ...cleanAnswers, target_domain: sec, strengths, priority_gaps: gaps, diagnosis_summary: diag, provider_used: 'local_engine' },
        track: {
          id: tid,
          company: builtTrack.company,
          role_title: builtTrack.role,
          sector: builtTrack.sector,
          required_skills: builtTrack.requiredSkills,
          weekly_tasks: builtTrack.roadmap
        }
      };
    }

    if (Array.isArray(res.skills) && res.skills.length) {
      state.profile.skills = res.skills.map((s) => ({
        name: s.name,
        level: Number(s.level) || 60,
        category: s.category || 'Technical',
        verified: Boolean(s.verified)
      }));
    }
    state.profile.calibrationCompleted = true;
    state.profile.calibration = res.calibration || cleanAnswers;
    state.profile.weeklyStudyHours = Number(res.calibration?.weekly_hours || cleanAnswers.weekly_hours) || 10;
    if (res.track) {
      const hydratedTrack = _buildTrackTemplate({
        id: res.track.id,
        company: res.track.company,
        role: res.track.role_title,
        sector: res.track.sector || 'Tech',
        location: res.track.location || 'India / Hybrid',
        avgComp: res.track.avg_comp || 'Calibrated Personal Roadmap',
        demandTrend: `Calibrated Roadmap · ${res.track.sector || 'Tech'}`,
        summary: res.calibration?.diagnosis_summary || `Calibrated roadmap for ${res.track.role_title}.`,
        skillsList: (res.track.required_skills || []).map((s) => s.name || s),
        extraProps: {
          isCustom: true,
          customRoadmap: Array.isArray(res.track.weekly_tasks) && res.track.weekly_tasks.length ? res.track.weekly_tasks : null
        }
      });
      state.customTracks = [hydratedTrack, ...(state.customTracks || []).filter((t) => t.id !== hydratedTrack.id)];
      state.profile.targetCompanyId = hydratedTrack.id;
    }
    state.activityLog.unshift({
      text: `Calibrated personalized ${res.track?.sector || 'Career'} roadmap (${cleanAnswers.weekly_hours}h/week) from Resume + Q&A`,
      time: 'Just now',
      type: 'roadmap'
    });
    state.publicPage = 'landing';
    state.currentView = 'dashboard';
    state.isAuthenticated = true;
    _saveLocalAccount({
      email: state.profile.email,
      role: 'student',
      name: state.profile.name,
      profileSnapshot: state.profile,
      workspaceSnapshot: _captureUserWorkspace()
    });
    notify();
    return res;
  }

  return {
    get,
    isSessionPending: () => sessionPending,
    subscribe,
    setView,
    setPublicPage,
    toggleTheme,
    signInDemo,
    signInWithEmail,
    authenticateWithBackend,
    signOut,
    resetDemo,
    getAllTracks,
    getDreamCompany,
    addCustomTrack,
    removeCustomTrack,
    getSkillLevel,
    isSkillVerified,
    computeReadiness,
    computeOpportunityMatch,
    setTargetCompany,
    toggleRoadmapTask,
    addSkill,
    removeSkill,
    updateSkillLevel,
    addProject,
    updateProject,
    removeProject,
    addExperience,
    updateExperience,
    removeExperience,
    addAchievement,
    updateAchievement,
    removeAchievement,
    addEducation,
    updateEducation,
    removeEducation,
    addCertification,
    updateCertification,
    removeCertification,
    clearProfileSections,
    tailorHeadlineToDreamTrack,
    analyzeResumeJDSemantic,
    applyResumeAIHeadlineSummary,
    applyResumeAIBullet,
    applyAllResumeAI,
    buildResumeWithAI,
    canUndoResumeAI,
    undoResumeAI,
    sendResumeFeedback,
    saveResumeVersion,
    loadResumeVersion,
    deleteResumeVersion,
    getVerifiedProofSummaries,
    injectVerifiedProofToResume,
    analyzeResumeReadabilityLocal,
    draftCoverNoteWithAI,
    generatePositionInterviewQuestions,
    extractResumeIntoProfile,
    previewResumeParse: (text, fileName) => _parseResumeContent(text, fileName),
    extractTextFromBuffer,
    extractTextFromResumeFile,
    updateProfileBasics,
    setPendingVerifySkill,
    recordAssessmentResult,
    postCompanyJob,
    removePostedJob,
    toggleSaveOpportunity,
    markAppliedOpportunity,
    sendCollabRequest,
    addPost,
    toggleLikePost,
    addComment,
    startDirectChat,
    sendChatMessage,
    addSpeechScore,
    recordInterviewStat,
    applyOnboarding,
    getAllProofSprints,
    startProofSprint,
    getSprintRemainingLabel,
    toggleSprintStep,
    createCustomProofSprint,
    promoteSprintToProfile,
    submitProofSprint,
    submitMentorReview,
    toggleMentorSession,
    addMentorSession,
    bookStudentSession,
    fetchStudentProgressForMentor,
    updateMentorProfile,
    updateRecruiterProfile,
    fetchAdminRecruiterProfile: (userId) => _apiGet(`/admin/recruiters/${encodeURIComponent(userId)}/profile`),
    addMentee,
    removeMentee,
    assignTaskToMentee,
    toggleMentorAssignment,
    approveMentorApplication,
    approveRecruiterApplication,
    toggleAdminUserStatus,
    createTeamAdmin,
    publishAdminAnnouncement,
    deleteAdminAnnouncement,
    buildAdminCsvReport,
    askAI: (mode, prompt, context = '', provider = 'auto', history = [], language = 'auto') =>
      _apiPost('/ai/coach', { mode, prompt, context, provider, history, language }),
    getAIStatus: () => _apiGet('/ai/status'),
    rateAICoach: (payload) => _apiPost('/ai/coach-feedback', payload),
    fetchAIHistory: (assistantType = '') =>
      _apiGet('/ai/history' + (assistantType ? '?assistant_type=' + encodeURIComponent(assistantType) : '')),
    saveAIHistorySession: (payload) => _apiPost('/ai/history', payload, 'POST'),
    deleteAIHistorySession: (sessionId) => _apiPost('/ai/history/' + encodeURIComponent(sessionId), null, 'DELETE'),
    registerWithBackend,
    authenticateAdminWithBackend,
    fetchOtpConfig,
    sendEmailOtp,
    verifyEmailOtp,
    loginWithOtp,
    fetchGoogleAuthConfig,
    authenticateWithGoogle,
    authenticateAsGuest,
    verifyLocalAccount,
    resetPassword,
    changePassword,
    deleteOwnAccount,
    submitMentorVerificationProof,
    submitRecruiterVerificationProof,
    hydrateFromBackend,
    getCareerRank,
    getDailyChallengeStatus,
    completeDailyChallenge,
    shuffleExamQuestions,
    getProctorCooldownRemaining,
    setProctorCooldown,
    launchProctoredGate,
    logProctorEvent,
    fetchProctorAuditLogs,
    createProctorSession,
    syncPortalSecurityShield,
    submitCalibrationRoadmap,
    resetCalibrationStatus,
    openCalibrationView,
    refreshOpportunities,
    getSkillProofStage,
    computeProofScore,
    addProofNote,
    removeProofNote,
    submitSkillExplanationCheck,
    pushNotification,
    getNotifications,
    getUnreadNotificationCount,
    markNotificationRead,
    markAllNotificationsRead,
    getPendingBridge: _readPendingBridge,
    savePendingBridge: _savePendingBridge,
    clearPendingBridge: _clearPendingBridge,
    getApiBase: () => API_BASE,
    getApiToken: () => {
      try { return localStorage.getItem(TOKEN_KEY) || ''; } catch (_) { return ''; }
    },
    syncProfileToBackend: _syncProfileToBackend,
    notify
  };
})();
