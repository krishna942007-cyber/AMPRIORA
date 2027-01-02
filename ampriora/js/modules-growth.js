/**
 * AMPRIORA — Spacious Growth & Presence Modules
 * 7: Proctored Skill Assessments, 8: Smart Portfolio + QR,
 * 9: Community & Messenger, 10: Speaking & Personality Coach
 */
window.AMPRIORA_GROWTH = (function () {
  const S = window.AMPRIORA_STATE;
  const D = window.AMPRIORA_DATA;

  let activePersonalityId = 'pitch';
  let assessDomainFilter = 'All';
  let assessLevelFilter = 'All';
  let assessPositionFilter = 'All';
  let assessStatusFilter = 'All';
  let assessSearchQuery = '';
  let communityTagFilter = 'All';
  let communitySearchQuery = '';
  let portfolioSiteGenKey = 1;
  let portfolioStep = 3;
  let portfolioVisibility = 'public';
  let portfolioScanning = false;
  let portfolioViewWasOpen = false;
  let portfolioScanTimer = null;
  let portfolioPageMode = 'scroll';
  let activePortfolioPage = 1;
  let speechTranscript = '';
  let lastSpeechAnalysis = null;
  let timerInterval = null;
  let proctorTimer = null;
  let isRecording = false;
  let recognition = null;
  let speechProctor = null;
  let speechViolations = 0;
  let speechLockedReason = '';

  function _cleanupSpeechProctor() {
    if (speechProctor) {
      speechProctor.cleanup();
      speechProctor = null;
    }
  }

  function _startSpeechProctor(onStarted) {
    const lockRem = S.getProctorCooldownRemaining('interview_personality');
    if (lockRem > 0) {
      window.AMPRIORA_UI.toast(`Proctor cooldown active. Wait ${lockRem}s before resuming Speaking Practice.`);
      return;
    }
    _cleanupSpeechProctor();
    speechViolations = 0;
    speechLockedReason = '';
    S.launchProctoredGate({
      examKey: 'interview_personality',
      examTitle: 'Speaking Practice & 30s Pitch',
      allowSpeaking: true,
      onReady: (mediaStream) => {
        speechProctor = S.createProctorSession({
          examKey: 'interview_personality',
          examTitle: 'Speaking Practice & 30s Pitch',
          mediaStream,
          monitorSpeech: false,
          faceMaxWarnings: 3,
          maxWarnings: 5,
          requireFullscreen: true,
          onViolation: (count) => {
            speechViolations = count;
            const el = document.getElementById('speech-proctor-warn');
            if (el) el.textContent = `Shield: ${count}/5`;
          },
          onAutoLock: (reason, count) => {
            speechViolations = count;
            speechLockedReason = reason;
            _cleanupSpeechProctor();
            S.setProctorCooldown('interview_personality', 30);
            window.AMPRIORA_UI.toast(`Speaking Proctor Terminated: ${reason}`);
            window.AMPRIORA_UI.render();
          }
        });
        window.AMPRIORA_UI.render();
        if (typeof onStarted === 'function') onStarted();
      }
    });
  }

  function _startPortfolioScan(durationMs = 1850) {
    if (portfolioScanTimer) clearTimeout(portfolioScanTimer);
    portfolioScanning = true;
    activePortfolioPage = 1;
    portfolioScanTimer = setTimeout(() => {
      portfolioScanTimer = null;
      portfolioScanning = false;
      portfolioSiteGenKey += 1;
      window.AMPRIORA_UI?.render?.();
    }, durationMs);
  }

  if (typeof S.subscribe === 'function') {
    S.subscribe((st) => {
      if (speechProctor && (!st.isAuthenticated || st.currentView !== 'personality')) {
        _cleanupSpeechProctor();
      }
      if (st.isAuthenticated && st.currentView === 'portfolio') {
        if (!portfolioViewWasOpen) {
          portfolioViewWasOpen = true;
          _startPortfolioScan(1850);
        }
      } else {
        portfolioViewWasOpen = false;
        if (portfolioScanTimer) {
          clearTimeout(portfolioScanTimer);
          portfolioScanTimer = null;
        }
        portfolioScanning = false;
      }
    });
  }

  function esc(str) {
    return window.AMPRIORA_UI.esc(str);
  }
  const ico = (name, size = 15) => (window.AMPRIORA_ICONS ? window.AMPRIORA_ICONS.svg(name, size) : '');

  /* ---------------- MODULE 7: PROCTORED SKILL ASSESSMENTS ---------------- */
  const ASSESS_LEVELS = ['Basic', 'Medium', 'Intermediate', 'Hard', 'Advanced'];

  function _normalizeAssessDomain(domain) {
    const raw = String(domain || 'Tech').trim();
    return raw.toLowerCase() === 'technical' ? 'Tech' : raw;
  }

  function _getAssessLevel(assess) {
    const lvl = String(assess?.level || '').trim();
    if (ASSESS_LEVELS.includes(lvl)) return lvl;
    const diff = String(assess?.difficulty || '').toLowerCase();
    if (diff.includes('basic') || diff.includes('beginner')) return 'Basic';
    if (diff.includes('medium')) return 'Medium';
    if (diff.includes('hard')) return 'Hard';
    if (diff.includes('adv') || diff.includes('arch')) return 'Advanced';
    return 'Intermediate';
  }

  function _getAssessStatusLabel(res) {
    if (res?.passed) return 'Earned';
    if (res) return 'Needs Retry';
    return 'Not Attempted';
  }

  function _getQuestionType(q) {
    if (q?.type === 'tf' || q?.type === 'short' || q?.type === 'mcq') return q.type;
    if (Array.isArray(q?.opts) && q.opts.length === 2 && q.opts[0] === 'True' && q.opts[1] === 'False') return 'tf';
    return 'mcq';
  }

  function _isQuestionAnswered(q, val) {
    const t = _getQuestionType(q);
    if (t === 'short') return typeof val === 'string' && val.trim().length > 0;
    return val !== null && val !== undefined;
  }

  function _evaluateQuestionCorrect(q, val) {
    const t = _getQuestionType(q);
    if (t === 'short') {
      const raw = String(val || '').trim().toLowerCase();
      const kws = Array.isArray(q?.expectedKeywords) ? q.expectedKeywords : [];
      const matched = kws.filter((kw) => raw.includes(String(kw).toLowerCase()));
      const needed = Math.max(1, Number(q?.minHits || (kws.length <= 2 ? 1 : 2)));
      const ok = raw.length >= 6 && (kws.length ? matched.length >= needed : raw.length >= 12);
      return {
        isCorrect: ok,
        matchedKeywords: matched,
        missingKeywords: kws.filter((kw) => !matched.includes(kw))
      };
    }
    return {
      isCorrect: val === q?.ans,
      matchedKeywords: [],
      missingKeywords: []
    };
  }

  function _countQuestionMix(questions) {
    let mcq = 0;
    let tf = 0;
    let shortQ = 0;
    (questions || []).forEach((q) => {
      const t = _getQuestionType(q);
      if (t === 'tf') tf += 1;
      else if (t === 'short') shortQ += 1;
      else mcq += 1;
    });
    return { mcq, tf, shortQ };
  }

  function viewAssessmentCertificate(assessmentId) {
    const st = S.get();
    const assess = D.assessments.find((a) => a.id === assessmentId);
    const res = st.assessmentResults?.[assessmentId];
    if (!assess || !res?.passed) return;
    const certCode = `AMP-${assess.id.toUpperCase()}-${String(res.date || '2026').replace(/-/g, '')}`;
    window.AMPRIORA_UI.openModal(`
      <div class="modal-card" style="border:2px solid var(--emerald); background:linear-gradient(145deg, color-mix(in srgb, var(--emerald-soft) 45%, var(--bg-card)), var(--bg-card));">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
          <span class="pill pill-emerald">✓ Verified AMPRIORA Credential</span>
          <button class="btn btn-ghost btn-sm" onclick="AMPRIORA_UI.closeModal()">✕</button>
        </div>
        <div style="text-align:center; padding:18px 14px; border:1px dashed var(--border-strong); border-radius:14px; background:var(--bg-subtle); margin-bottom:16px;">
          <div style="font-size:0.75rem; font-weight:700; letter-spacing:0.1em; color:var(--accent-2); margin-bottom:6px;">PROCTORED SKILL CERTIFICATE</div>
          <h2 style="font-size:1.65rem; margin-bottom:4px;">${esc(assess.badgeTitle)}</h2>
          <p style="font-size:0.88rem; color:var(--ink-muted); margin-bottom:12px;">Awarded to <strong>${esc(st.profile.name)}</strong> (${esc(st.profile.university)})</p>
          <div style="display:flex; justify-content:center; gap:8px; flex-wrap:wrap; margin-bottom:10px;">
            <span class="pill pill-lime">${esc(_normalizeAssessDomain(assess.domain))}</span>
            <span class="pill pill-accent">${esc(_getAssessLevel(assess))}</span>
            ${assess.position ? `<span class="pill">${esc(assess.position)}</span>` : ''}
            <span class="mono pill pill-emerald">Score: ${res.score}%</span>
            <span class="mono pill">Proctor Warnings: ${res.violations || 0}/2</span>
          </div>
          <div class="mono" style="font-size:0.74rem; color:var(--ink-faint);">ID: ${esc(certCode)} · Issued: ${esc(res.date || '2026')}</div>
        </div>
        <div style="display:flex; gap:10px; justify-content:flex-end; flex-wrap:wrap;">
          <button type="button" class="btn btn-outline btn-sm" onclick="window.print?.()">Print / Save PDF</button>
          <button type="button" class="btn btn-primary btn-sm" onclick="AMPRIORA_UI.closeModal()">Done</button>
        </div>
      </div>
    `);
  }

  function renderAssessments() {
    const st = S.get();
    const company = S.getDreamCompany();
    const earnedCount = Object.values(st.assessmentResults).filter((r) => r.passed).length;
    const activeDom = _normalizeAssessDomain(assessDomainFilter);
    const q = assessSearchQuery.trim().toLowerCase();

    const domainPool = D.assessments.filter((a) => activeDom === 'All' || _normalizeAssessDomain(a.domain) === activeDom);
    const positionPool = domainPool.filter((a) => assessLevelFilter === 'All' || _getAssessLevel(a) === assessLevelFilter);
    const domainTabs = ['All', 'Tech', 'Banking', 'Dance & Arts', 'Sports'];
    const visibleSections = (activeDom === 'All' ? domainTabs.slice(1) : [activeDom])
      .map((dom) => {
        const seenPos = new Set();
        const entries = [];
        positionPool
          .filter((a) => _normalizeAssessDomain(a.domain) === dom)
          .forEach((a) => {
            if (a.position && !seenPos.has(a.position)) {
              seenPos.add(a.position);
              entries.push({ position: a.position, level: _getAssessLevel(a) });
            }
          });
        return { domain: dom, entries };
      })
      .filter((sec) => sec.entries.length > 0);
    const totalPositionsCount = visibleSections.reduce((sum, sec) => sum + sec.entries.length, 0);

    const filteredAssessments = D.assessments.filter((a) => {
      const dom = _normalizeAssessDomain(a.domain);
      const lvl = _getAssessLevel(a);
      const domOk = activeDom === 'All' || dom === activeDom;
      const lvlOk = assessLevelFilter === 'All' || lvl === assessLevelFilter;
      const posOk = assessPositionFilter === 'All' || a.position === assessPositionFilter;
      const statOk = assessStatusFilter === 'All' || _getAssessStatusLabel(st.assessmentResults[a.id]) === assessStatusFilter;
      const qOk =
        !q ||
        a.name.toLowerCase().includes(q) ||
        (a.position || '').toLowerCase().includes(q) ||
        lvl.toLowerCase().includes(q) ||
        a.description.toLowerCase().includes(q) ||
        a.badgeTitle.toLowerCase().includes(q) ||
        dom.toLowerCase().includes(q);
      return domOk && lvlOk && posOk && statOk && qOk;
    });

    return `
      <div class="view-header" style="margin-bottom:16px;">
        <div>
          <span class="pill pill-lime">Verified Skill Certificates</span>
          <h1 style="margin-top:8px;">Skill Tests &amp; Certificates</h1>
          <p>Filter by domain, position &amp; level (Basic → Advanced). Each test mixes MCQ, True/False, and written prompts.</p>
        </div>
        <div style="display:flex; gap:10px; align-items:center; flex-wrap:wrap;">
          ${
            !company.isPlaceholder
              ? `<button type="button" class="btn btn-outline btn-sm" id="assess-dream-match-btn" onclick="AMPRIORA_GROWTH.matchAssessToDreamTrack()">Target: ${esc(company.sector || 'Tech')} · ${esc(company.role.split('(')[0].trim())}</button>`
              : ''
          }
          <span class="pill pill-emerald">● Tab-Switch &amp; Copy Protection On</span>
          <span class="telemetry-chip">◆ ${earnedCount} / ${D.assessments.length} Earned</span>
        </div>
      </div>

      <div class="card" style="padding:14px 16px; margin-bottom:14px; display:flex; flex-direction:column; gap:12px;">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
          <div class="tab-strip" style="margin-bottom:0;">
            ${domainTabs
              .map((dom) => {
                const cnt = dom === 'All'
                  ? D.assessments.length
                  : D.assessments.filter((a) => _normalizeAssessDomain(a.domain) === dom).length;
                return `
              <button class="tab-btn ${activeDom === dom ? 'active' : ''}"
                onclick="AMPRIORA_GROWTH.setAssessDomainFilter('${esc(dom)}')">${esc(dom)} (${cnt})</button>
            `;
              })
              .join('')}
          </div>
          <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
            <input class="input" id="assess-search-input" style="width:190px; padding:7px 11px;"
              placeholder="Search role or skill…"
              value="${esc(assessSearchQuery)}"
              oninput="AMPRIORA_GROWTH.setAssessSearch(this.value, this.selectionStart)" />
            <select class="select" id="assess-position-select" style="width:auto; max-width:230px; padding:7px 11px;" aria-label="Filter Assessment Position"
              onchange="AMPRIORA_GROWTH.setAssessPositionFilter(this.value)">
              <option value="All" ${assessPositionFilter === 'All' ? 'selected' : ''}>Positions: All (${totalPositionsCount})</option>
              ${visibleSections
                .map(
                  (sec) => `<optgroup label="${esc(sec.domain)} (${sec.entries.length} ${sec.entries.length === 1 ? 'position' : 'positions'})">
                    ${sec.entries
                      .map((e) => `<option value="${esc(e.position)}" ${assessPositionFilter === e.position ? 'selected' : ''}>${esc(e.position)} · ${esc(e.level)}</option>`)
                      .join('')}
                  </optgroup>`
                )
                .join('')}
            </select>
            <select class="select" style="width:auto; padding:7px 11px;" aria-label="Filter Assessment Status"
              onchange="AMPRIORA_GROWTH.setAssessStatusFilter(this.value)">
              ${['All', 'Not Attempted', 'Needs Retry', 'Earned']
                .map((s) => `<option value="${s}" ${assessStatusFilter === s ? 'selected' : ''}>Status: ${s}</option>`)
                .join('')}
            </select>
          </div>
        </div>

        <div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:10px; padding-top:10px; border-top:1px solid var(--border);">
          <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
            <span class="mono" style="font-size:0.72rem; color:var(--ink-faint); font-weight:700; margin-right:2px;">LEVEL</span>
            ${['All', ...ASSESS_LEVELS]
              .map((lvl) => {
                const cnt = lvl === 'All'
                  ? domainPool.length
                  : domainPool.filter((a) => _getAssessLevel(a) === lvl).length;
                return `<button type="button" class="btn btn-sm ${assessLevelFilter === lvl ? 'btn-primary' : 'btn-ghost'}" style="padding:4px 10px; font-size:0.75rem;" onclick="AMPRIORA_GROWTH.setAssessLevelFilter('${lvl}')">${lvl === 'All' ? 'All Levels' : lvl} (${cnt})</button>`;
              })
              .join('')}
          </div>
          <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
            <span class="mono" style="font-size:0.74rem; color:var(--ink-muted);">Showing <strong>${filteredAssessments.length}</strong> of ${D.assessments.length}</span>
            ${
              activeDom !== 'All' || assessLevelFilter !== 'All' || assessPositionFilter !== 'All' || assessStatusFilter !== 'All' || q
                ? `<button type="button" class="btn btn-outline btn-sm" style="padding:4px 10px; font-size:0.74rem;" onclick="AMPRIORA_GROWTH.resetAssessFilters()">Reset Filters ✕</button>`
                : ''
            }
          </div>
        </div>

        ${
          activeDom !== 'All' || assessLevelFilter !== 'All' || assessPositionFilter !== 'All' || assessStatusFilter !== 'All' || q
            ? `<div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap; padding-top:8px; border-top:1px dashed var(--border);">
                <span class="mono" style="font-size:0.71rem; color:var(--ink-faint); font-weight:700;">ACTIVE:</span>
                ${activeDom !== 'All' ? `<button type="button" class="pill pill-accent" style="cursor:pointer; border:none;" onclick="AMPRIORA_GROWTH.setAssessDomainFilter('All')">Domain: ${esc(activeDom)} ✕</button>` : ''}
                ${assessLevelFilter !== 'All' ? `<button type="button" class="pill pill-accent" style="cursor:pointer; border:none;" onclick="AMPRIORA_GROWTH.setAssessLevelFilter('All')">Level: ${esc(assessLevelFilter)} ✕</button>` : ''}
                ${assessPositionFilter !== 'All' ? `<button type="button" class="pill pill-accent" style="cursor:pointer; border:none;" onclick="AMPRIORA_GROWTH.setAssessPositionFilter('All')">Role: ${esc(assessPositionFilter)} ✕</button>` : ''}
                ${assessStatusFilter !== 'All' ? `<button type="button" class="pill pill-accent" style="cursor:pointer; border:none;" onclick="AMPRIORA_GROWTH.setAssessStatusFilter('All')">Status: ${esc(assessStatusFilter)} ✕</button>` : ''}
                ${q ? `<button type="button" class="pill pill-accent" style="cursor:pointer; border:none;" onclick="AMPRIORA_GROWTH.setAssessSearch('', 0)">Search: "${esc(assessSearchQuery.trim())}" ✕</button>` : ''}
              </div>`
            : ''
        }
      </div>

      ${
        filteredAssessments.length === 0
          ? `<div class="card" style="text-align:center; padding:42px 24px;">
              <h3 style="margin-bottom:8px;">No assessments match your filter</h3>
              <p style="font-size:0.86rem; color:var(--ink-muted); margin-bottom:14px;">Clear search, position, level, or status filters to see all ${D.assessments.length} tests.</p>
              <button class="btn btn-outline btn-sm" onclick="AMPRIORA_GROWTH.resetAssessFilters()">Reset Filters</button>
            </div>`
          : `<div class="${filteredAssessments.length === 1 ? '' : 'grid-2'}" style="${filteredAssessments.length === 1 ? 'display:grid; grid-template-columns:minmax(0, 640px); gap:16px;' : 'gap:16px;'}">
        ${filteredAssessments
          .map((a) => {
            const res = st.assessmentResults[a.id];
            const dom = _normalizeAssessDomain(a.domain);
            const lvl = _getAssessLevel(a);
            const mix = _countQuestionMix(a.questions);
            return `
            <div class="card card-interactive" style="display:flex; flex-direction:column; gap:10px; padding:18px 20px;">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
                <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
                  <span class="pill pill-lime" style="font-size:0.72rem;">${esc(dom)} · ${esc(lvl)}</span>
                  ${a.position ? `<span style="font-size:0.76rem; color:var(--ink-muted); font-weight:600;">${esc(a.position)}</span>` : ''}
                </div>
                ${
                  res?.passed
                    ? `<span class="pill pill-emerald" style="font-size:0.72rem;">✓ Earned (${res.score}%)</span>`
                    : res
                    ? `<span class="pill pill-amber" style="font-size:0.72rem;">Last: ${res.score}%</span>`
                    : ''
                }
              </div>
              <div>
                <h3 style="font-size:1.15rem; margin-bottom:4px;">${esc(a.name)}</h3>
                <p style="font-size:0.85rem; color:var(--ink-muted); line-height:1.45;">${esc(a.description)}</p>
              </div>
              <div class="mono" style="font-size:0.74rem; color:var(--ink-faint);">
                ${a.questions.length} Qs (${mix.mcq} MCQ · ${mix.tf} T/F · ${mix.shortQ} Short) · ${Math.round(a.durationSec / 60)} min · ${a.passingPct}% pass
              </div>
              <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; margin-top:auto; padding-top:10px; border-top:1px solid var(--border);">
                <span style="font-size:0.79rem; color:var(--ink-muted);">Badge: <strong>${esc(a.badgeTitle)}</strong></span>
                <div style="display:flex; gap:6px; flex-wrap:wrap;">
                  ${res?.passed ? `<button class="btn btn-outline btn-sm" onclick="AMPRIORA_GROWTH.viewAssessmentCertificate('${esc(a.id)}')">Certificate ↗</button>` : ''}
                  <button class="btn btn-primary btn-sm" onclick="AMPRIORA_GROWTH.startAssessment('${esc(a.id)}')">
                    ${res?.passed ? 'Retake' : 'Start Test →'}
                  </button>
                </div>
              </div>
            </div>
          `;
          })
          .join('')}
      </div>`
      }
    `;
  }

  function startAssessment(assessmentId) {
    const assess = D.assessments.find((a) => a.id === assessmentId);
    if (!assess) return;

    const lockRem = S.getProctorCooldownRemaining(`assess_${assessmentId}`);
    if (lockRem > 0) {
      window.AMPRIORA_UI.toast(`Proctor cooldown active. Wait ${lockRem}s before retaking ${assess.name}.`);
      return;
    }

    S.launchProctoredGate({
      examKey: `assess_${assess.id}`,
      examTitle: assess.name,
      allowSpeaking: false,
      onReady: (mediaStream) => _beginAssessmentRun(assess, mediaStream),
    });
  }

  function _beginAssessmentRun(assess, mediaStream) {
    // Shuffle both question order and MCQ option order (A/B/C/D) on every attempt
    const activeQuestions = S.shuffleExamQuestions(assess.questions);

    let qIndex = 0;
    const answers = new Array(activeQuestions.length).fill(null);
    const flagged = new Array(activeQuestions.length).fill(false);
    let timeLeft = assess.durationSec;
    let violations = 0;
    let submitted = false;
    let autoLockedReason = '';
    let isFullscreen = false;

    const proctorSession = S.createProctorSession({
      examKey: `assess_${assess.id}`,
      examTitle: assess.name,
      mediaStream,
      monitorSpeech: true,
      faceMaxWarnings: 3,
      maxWarnings: 5,
      requireFullscreen: true,
      allowTypingInSelector: '#short-ans-input',
      onViolation: (count) => {
        violations = count;
        const warnEl = document.getElementById('proctor-warn');
        if (warnEl) warnEl.textContent = `⚠ Shield: ${violations}/5`;
        const barEl = document.querySelector('#modal-root .proctor-bar');
        if (barEl) barEl.classList.add('is-danger');
      },
      onFullscreenChange: (fs) => {
        isFullscreen = fs;
        if (!submitted) renderQuizModal();
      },
      onAutoLock: (reason, count) => {
        violations = count;
        autoLockedReason = reason;
        S.setProctorCooldown(`assess_${assess.id}`, 30);
        finalizeSubmission();
      }
    });
    isFullscreen = proctorSession.isFullscreen();

    function cleanup() {
      clearInterval(proctorTimer);
      proctorSession.cleanup();
    }

    function finalizeSubmission() {
      if (submitted) return;
      submitted = true;
      cleanup();
      let correct = 0;
      activeQuestions.forEach((item, idx) => {
        if (_evaluateQuestionCorrect(item, answers[idx]).isCorrect) correct += 1;
      });
      const rawPct = Math.round((correct / activeQuestions.length) * 100);
      const disqualified = violations >= 5 || Boolean(autoLockedReason);
      const pct = disqualified ? 0 : rawPct;
      const passed = !disqualified && pct >= assess.passingPct && violations <= 4;
      S.recordAssessmentResult(assess.id, pct, passed, violations);
      renderQuizModal();
      if (disqualified) {
        window.AMPRIORA_UI.toast(`Assessment auto-locked (${violations}/5 warnings): Score voided & badge denied.`);
      } else if (passed) {
        window.AMPRIORA_UI.celebrate?.(`Badge Unlocked: ${assess.badgeTitle}!`);
      }
    }

    function renderQuizModal() {
      if (submitted) {
        let correct = 0;
        const fmtStats = { mcq: { ok: 0, tot: 0 }, tf: { ok: 0, tot: 0 }, short: { ok: 0, tot: 0 } };
        const missedTopics = [];
        const evaluated = activeQuestions.map((q, idx) => {
          const ev = _evaluateQuestionCorrect(q, answers[idx]);
          const qType = _getQuestionType(q);
          fmtStats[qType].tot += 1;
          if (ev.isCorrect) {
            correct += 1;
            fmtStats[qType].ok += 1;
          } else {
            missedTopics.push(q.q.slice(0, 85));
          }
          return { q, ev, qType };
        });
        const rawPct = Math.round((correct / activeQuestions.length) * 100);
        const disqualified = violations >= 5 || Boolean(autoLockedReason);
        const pct = disqualified ? 0 : rawPct;
        const passed = !disqualified && pct >= assess.passingPct && violations <= 4;
        const coachPrompt = `Help me understand these missed concepts from the ${assess.name} (${_getAssessLevel(assess)}) test: ${missedTopics.slice(0, 3).join(' | ')}`;

        window.AMPRIORA_UI.openModal(`
          <div class="modal-card">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
              <span class="pill ${disqualified ? 'pill-coral' : passed ? 'pill-emerald' : 'pill-coral'}">${disqualified ? '✕ PROCTOR LOCKED' : passed ? '✓ BADGE UNLOCKED' : 'NEEDS RETRY'}</span>
              <button class="btn btn-ghost btn-sm" id="close-quiz-btn">✕</button>
            </div>
            <h2 style="font-size:1.7rem;">${esc(assess.name)} — ${pct}%</h2>
            <p style="color:var(--ink-muted); margin:8px 0 12px;">
              ${disqualified ? 'Attempt voided' : `${correct}/${activeQuestions.length} correct`} · Level: <strong>${esc(_getAssessLevel(assess))}</strong> · Security warnings: ${violations}/5.
              ${autoLockedReason ? `<strong style="color:var(--coral);">${esc(autoLockedReason)}</strong> ` : ''}
              ${passed ? `<strong>${esc(assess.badgeTitle)}</strong> added to your Profile &amp; QR Portfolio.` : `Score ${assess.passingPct}%+ (with ≤ 4 warnings) to earn the badge. Answer keys stay hidden for exam integrity.`}
            </p>
            <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:14px;">
              <span class="mono pill" style="font-size:0.74rem;">MCQ: ${disqualified ? 0 : fmtStats.mcq.ok}/${fmtStats.mcq.tot}</span>
              <span class="mono pill" style="font-size:0.74rem;">True/False: ${disqualified ? 0 : fmtStats.tf.ok}/${fmtStats.tf.tot}</span>
              <span class="mono pill" style="font-size:0.74rem;">Short Answer: ${disqualified ? 0 : fmtStats.short.ok}/${fmtStats.short.tot}</span>
            </div>
            <div style="display:flex; flex-direction:column; gap:10px; margin-bottom:20px; max-height:300px; overflow-y:auto;">
              ${evaluated
                .map(({ q, ev, qType }, idx) => {
                  const typeLbl = qType === 'tf' ? 'True/False' : qType === 'short' ? 'Answer the Following' : 'MCQ';
                  const shownOk = !disqualified && ev.isCorrect;
                  return `
                  <div style="padding:12px 14px; border-radius:12px; border:1px solid var(--border); background:var(--bg-subtle);">
                    <div style="display:flex; justify-content:space-between; gap:8px; flex-wrap:wrap; margin-bottom:4px;">
                      <span style="font-weight:700; font-size:0.86rem; color:${shownOk ? 'var(--emerald)' : 'var(--coral)'};">
                        Q${idx + 1}. ${shownOk ? 'Correct ✓' : 'Incorrect ✕'} — ${esc(q.q)}
                      </span>
                      <span class="mono pill" style="font-size:0.68rem;">${esc(q.level || _getAssessLevel(assess))} · ${typeLbl}</span>
                    </div>
                    ${
                      qType === 'short'
                        ? `<div style="font-size:0.78rem; color:var(--ink-muted); margin-bottom:3px;">Your answer: <em>${esc(answers[idx] || '(blank)')}</em></div>`
                        : ''
                    }
                    <div style="font-size:0.78rem; color:var(--ink-faint); margin-top:2px;">Answer key protected (questions &amp; options shuffle on every attempt).</div>
                  </div>
                `;
                })
                .join('')}
            </div>
            <div style="display:flex; gap:10px; flex-wrap:wrap;">
              ${missedTopics.length ? `<button class="btn btn-outline" id="coach-weak-quiz-btn" style="flex:1;">Ask AI Coach on Missed Concepts</button>` : ''}
              ${passed ? `<button class="btn btn-lime" id="view-cert-quiz-btn" style="flex:1;">View Verified Certificate ↗</button>` : ''}
              <button class="btn btn-primary" id="done-quiz-btn" style="flex:1;">Done</button>
            </div>
          </div>
        `);
        document.getElementById('close-quiz-btn').onclick = () => { cleanup(); window.AMPRIORA_UI.closeModal(); };
        document.getElementById('done-quiz-btn').onclick = () => { cleanup(); window.AMPRIORA_UI.closeModal(); };
        const coachBtn = document.getElementById('coach-weak-quiz-btn');
        if (coachBtn) {
          coachBtn.onclick = () => {
            cleanup();
            window.AMPRIORA_UI.openAICoachModal('career_coach', coachPrompt);
          };
        }
        const certBtn = document.getElementById('view-cert-quiz-btn');
        if (certBtn) {
          certBtn.onclick = () => { cleanup(); viewAssessmentCertificate(assess.id); };
        }
        return;
      }

      const q = activeQuestions[qIndex];
      const qType = _getQuestionType(q);
      const qLevel = q.level || _getAssessLevel(assess);
      const qTypeLabel = qType === 'tf' ? 'True / False' : qType === 'short' ? 'Answer the Following' : 'Multiple Choice (MCQ)';
      const answeredCount = activeQuestions.filter((item, idx) => _isQuestionAnswered(item, answers[idx])).length;
      const mins = String(Math.floor(timeLeft / 60)).padStart(2, '0');
      const secs = String(timeLeft % 60).padStart(2, '0');

      let inputBlock = '';
      if (qType === 'short') {
        const curVal = typeof answers[qIndex] === 'string' ? answers[qIndex] : '';
        inputBlock = `
          <div style="margin-bottom:20px;">
            <label class="field-label" style="font-size:0.78rem;">Write your explanation clearly (graded on core technical concepts):</label>
            <textarea class="textarea" id="short-ans-input" rows="4" placeholder="Type your concise answer covering the key mechanism, formula, or safeguard...">${esc(curVal)}</textarea>
            <div style="font-size:0.75rem; color:var(--ink-faint); margin-top:6px;">
              Format: <strong>Answer the Following</strong> · Target key ideas (${(q.expectedKeywords || []).length} graded terms).
            </div>
          </div>
        `;
      } else {
        const optsList = qType === 'tf' ? (q.opts || ['True', 'False']) : (q.opts || []);
        inputBlock = `
          <div style="display:flex; flex-direction:column; gap:10px; margin-bottom:22px;">
            ${optsList
              .map(
                (opt, i) => `
              <button class="quiz-opt ${answers[qIndex] === i ? 'selected' : ''}" data-opt="${i}">
                <span class="mono" style="margin-right:8px; opacity:0.6;">${qType === 'tf' ? (i === 0 ? 'T.' : 'F.') : `${String.fromCharCode(65 + i)}.`}</span> ${esc(opt)}
              </button>
            `
              )
              .join('')}
          </div>
        `;
      }

      window.AMPRIORA_UI.openModal(`
        <div class="modal-card amp-exam-surface">
          <div class="proctor-bar ${violations > 0 ? 'is-danger' : ''}">
            <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
              <span class="rec-dot"></span>
              <span>AI Proctor · Cam + Mic + Gaze Guard (3 Warns) · Anti-Capture Shield</span>
            </div>
            <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
              ${
                !isFullscreen
                  ? `<button type="button" class="btn btn-outline btn-sm" id="assess-enter-fs-btn" style="padding:3px 9px; font-size:0.72rem;">Enter Fullscreen</button>`
                  : `<span class="pill pill-emerald" style="font-size:0.7rem;">Fullscreen Active</span>`
              }
              <span id="proctor-warn">Focus Warnings: ${violations}/5</span>
              <span class="mono" id="proctor-clock" style="color:var(--lime); font-weight:700;">${mins}:${secs}</span>
            </div>
          </div>

          <div style="display:flex; gap:6px; flex-wrap:wrap; margin-bottom:14px; padding:8px; border-radius:10px; background:var(--bg-subtle); border:1px solid var(--border);">
            ${activeQuestions
              .map((item, i) => {
                const isCur = i === qIndex;
                const isAns = _isQuestionAnswered(item, answers[i]);
                const isFlag = flagged[i];
                const bg = isCur
                  ? 'var(--accent)'
                  : isFlag
                  ? 'var(--amber)'
                  : isAns
                  ? 'var(--emerald)'
                  : 'var(--bg-card)';
                const fg = isCur || isFlag || isAns ? '#fff' : 'var(--ink-muted)';
                return `<button type="button" class="q-nav-btn mono" data-q="${i}" style="min-width:30px; height:28px; border-radius:8px; border:1px solid var(--border); font-size:0.74rem; font-weight:700; cursor:pointer; background:${bg}; color:${fg};">${i + 1}${isFlag ? '⚑' : ''}</button>`;
              })
              .join('')}
          </div>

          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px; gap:8px; flex-wrap:wrap;">
            <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
              <span class="mono" id="quiz-progress-label" style="font-size:0.78rem; color:var(--ink-muted);">QUESTION ${qIndex + 1} / ${activeQuestions.length} · ${answeredCount}/${activeQuestions.length} ANSWERED</span>
              <span class="pill pill-accent" style="font-size:0.7rem;">${esc(qLevel)}</span>
              <span class="pill pill-lime" style="font-size:0.7rem;">${esc(qTypeLabel)}</span>
            </div>
            <div style="display:flex; gap:6px;">
              <button type="button" class="btn btn-sm ${flagged[qIndex] ? 'btn-lime' : 'btn-outline'}" id="flag-q-btn">
                ${flagged[qIndex] ? '⚑ Flagged' : '⚑ Flag'}
              </button>
              <button class="btn btn-ghost btn-sm" id="abort-quiz-btn">Exit</button>
            </div>
          </div>
          <h3 style="font-size:1.18rem; margin-bottom:18px;">${esc(q.q)}</h3>

          ${inputBlock}

          <div style="display:flex; justify-content:space-between; gap:10px;">
            <button class="btn btn-outline btn-sm" id="prev-q-btn" ${qIndex === 0 ? 'disabled' : ''}>← Previous</button>
            <div style="display:flex; gap:8px;">
              ${qIndex < activeQuestions.length - 1 ? `<button class="btn btn-primary btn-sm" id="next-q-btn">Next →</button>` : ''}
              <button class="btn btn-lime btn-sm" id="submit-quiz-btn">Submit Assessment ✓</button>
            </div>
          </div>
        </div>
      `);

      const fsBtn = document.getElementById('assess-enter-fs-btn');
      if (fsBtn) fsBtn.onclick = () => proctorSession.enterFullscreen();
      const shortBox = document.getElementById('short-ans-input');
      if (shortBox) {
        shortBox.oninput = () => {
          answers[qIndex] = shortBox.value;
          const cnt = activeQuestions.filter((item, idx) => _isQuestionAnswered(item, answers[idx])).length;
          const prog = document.getElementById('quiz-progress-label');
          if (prog) prog.textContent = `QUESTION ${qIndex + 1} / ${activeQuestions.length} · ${cnt}/${activeQuestions.length} ANSWERED`;
        };
      }

      document.querySelectorAll('.quiz-opt').forEach((btn) => {
        btn.onclick = () => {
          answers[qIndex] = Number(btn.getAttribute('data-opt'));
          renderQuizModal();
        };
      });
      document.querySelectorAll('.q-nav-btn').forEach((btn) => {
        btn.onclick = () => {
          qIndex = Number(btn.getAttribute('data-q'));
          renderQuizModal();
        };
      });
      const flagBtn = document.getElementById('flag-q-btn');
      if (flagBtn) flagBtn.onclick = () => { flagged[qIndex] = !flagged[qIndex]; renderQuizModal(); };
      document.getElementById('abort-quiz-btn').onclick = () => { cleanup(); window.AMPRIORA_UI.closeModal(); };
      const prevBtn = document.getElementById('prev-q-btn');
      if (prevBtn) prevBtn.onclick = () => { if (qIndex > 0) { qIndex--; renderQuizModal(); } };
      const nextBtn = document.getElementById('next-q-btn');
      if (nextBtn) nextBtn.onclick = () => { qIndex++; renderQuizModal(); };
      const subBtn = document.getElementById('submit-quiz-btn');
      if (subBtn) {
        subBtn.onclick = finalizeSubmission;
      }
    }

    clearInterval(proctorTimer);
    proctorTimer = setInterval(() => {
      timeLeft--;
      const clock = document.getElementById('proctor-clock');
      if (clock) {
        clock.textContent = `${String(Math.floor(Math.max(0, timeLeft) / 60)).padStart(2, '0')}:${String(Math.max(0, timeLeft) % 60).padStart(2, '0')}`;
      }
      if (timeLeft <= 0) {
        autoLockedReason = 'Time expired — auto-submitted.';
        finalizeSubmission();
      }
    }, 1000);

    renderQuizModal();
  }

  /* ---------------- MODULE 8: 30s VOICE + QR PROOF PASSPORT ---------------- */
  function getPublicPortfolioUrl(profile) {
    const rawHandle =
      String(profile?.handle || 'student')
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '')
        .replace(/^-|-$/g, '') || 'student';
    const uid = Number(profile?.userId);
    const slug = uid && !rawHandle.endsWith(`-${uid}`) ? `${rawHandle}-${uid}` : rawHandle;
    const origin =
      typeof window !== 'undefined' && window.location && /^https?:/i.test(window.location.protocol)
        ? window.location.origin
        : 'https://ampriora.onrender.com';
    return `${origin}/u/${slug}`;
  }

  function previewRecruiterScan() {
    const st = S.get();
    const p = st.profile;
    const company = S.getDreamCompany();
    const readiness = S.computeReadiness(company);
    const verifiedSkills = p.skills.filter((s) => s.verified);
    const mentorReviewed = (st.mentorData?.reviewQueue || []).filter((r) => r.status === 'Reviewed');
    const latestPitch = st.speechScores?.[0];
    const verifiedSprints = Object.entries(st.sprintSubmissions || {}).filter(([, sub]) => sub.status === 'Verified');
    const links = [p.github, p.linkedin, p.portfolioUrl].filter(Boolean);

    window.AMPRIORA_UI.openModal(`
      <div class="modal-card" style="border:2px solid var(--emerald);">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
          <span class="pill pill-emerald">✓ AMPRIORA QR Public Scan Preview</span>
          <button class="btn btn-ghost btn-sm" onclick="AMPRIORA_UI.closeModal()">✕</button>
        </div>
        <div style="padding:14px; border-radius:14px; background:var(--bg-subtle); border:1px solid var(--border); margin-bottom:14px;">
          <div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:10px; margin-bottom:8px;">
            <div>
              <h2 style="font-size:1.45rem; margin:0;">${esc(p.name)}</h2>
              <div style="font-size:0.86rem; color:var(--ink-muted);">${esc(p.headline)}</div>
            </div>
            <span class="mono pill pill-lime">${readiness.hasTarget ? `${readiness.overallPct}% ${esc(company.company)} Fit` : 'Target Not Set'}</span>
          </div>
          <div style="font-size:0.8rem; color:var(--ink-faint); margin-bottom:8px;">
            ${esc([p.university, p.availability, ...links].filter(Boolean).join(' · '))}
          </div>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <span class="pill pill-emerald">${verifiedSkills.length} Proctored Badges</span>
            <span class="pill pill-accent">${verifiedSprints.length} Verified 48h Sprints</span>
            <span class="pill">${mentorReviewed.length} Mentor Endorsements</span>
            ${latestPitch ? `<span class="pill">Voice Pitch: ${latestPitch.score}/100 (${latestPitch.wpm} WPM)</span>` : ''}
          </div>
        </div>
        <div style="margin-bottom:14px;">
          <strong style="font-size:0.86rem;">Verified Proof Projects (${(p.projects || []).length})</strong>
          <div style="display:flex; flex-direction:column; gap:6px; margin-top:6px;">
            ${(p.projects || []).slice(0, 3).map((pr) => `<div style="font-size:0.82rem; padding:8px 10px; border-radius:8px; background:var(--bg-subtle);"><strong>${esc(pr.title)}</strong> — ${esc(pr.impact)}</div>`).join('') || '<div style="font-size:0.82rem; color:var(--ink-muted);">No projects listed yet.</div>'}
          </div>
        </div>
        <div style="display:flex; justify-content:flex-end; gap:8px;">
          <button class="btn btn-outline btn-sm" onclick="window.print?.()">Print Proof Pass PDF</button>
          <button class="btn btn-primary btn-sm" onclick="AMPRIORA_UI.closeModal()">Close</button>
        </div>
      </div>
    `);
  }

  function _hasMeaningfulText(txt) {
    return /[a-z0-9]{2,}/i.test(String(txt || '').replace(/[^a-z0-9\s]/gi, ' ').trim()) && String(txt || '').trim().length >= 8;
  }

  function _resolveVoicePitchText(st) {
    const p = st?.profile || {};
    const recorded = st?.speechScores?.[0]?.transcript;
    if (_hasMeaningfulText(recorded)) return String(recorded).trim();
    if (_hasMeaningfulText(p.bio)) return String(p.bio).trim();
    const firstName = String(p.name || 'Candidate').trim();
    const roleLine = _hasMeaningfulText(p.headline) ? p.headline.trim() : 'student builder';
    const topSkills = (p.skills || []).slice(0, 3).map((s) => s.name).filter(Boolean).join(', ');
    const topProj = p.projects?.[0]?.title ? ` Most recently, I worked on ${p.projects[0].title}.` : '';
    return `Hi, I am ${firstName}, a ${roleLine}${topSkills ? ` skilled in ${topSkills}` : ''}.${topProj}`;
  }

  const KRIZO_LOOKS = [
    { id: 'ghost-protocol', label: 'Ghost Protocol', layout: 'split', swatch: '#8fd8ff' },
    { id: 'analyst-signal', label: 'Analyst Signal', layout: 'split', swatch: '#03e3c3' },
    { id: 'dev-launchpad', label: 'Developer Launchpad', layout: 'split', swatch: '#7c8cff' },
    { id: 'designer-muse', label: 'Designer Muse', layout: 'centre', swatch: '#f472b6' },
    { id: 'career-classic', label: 'Career Classic', layout: 'split', swatch: '#2457c5' },
    { id: 'founder-studio', label: 'Founder Studio', layout: 'centre', swatch: '#fcd34d' },
    { id: 'motion-canvas', label: 'Motion Canvas', layout: 'centre', swatch: '#a78bfa' },
    { id: 'ux-studio', label: 'UX Studio', layout: 'centre', swatch: '#0187fa' },
    { id: 'ai-creator', label: 'AI Creator OS', layout: 'split', swatch: '#4cc3ff' }
  ];

  function _resolvePortfolioSiteTheme(rawTheme) {
    const t = String(rawTheme || 'analyst-signal').toLowerCase();
    const alias = {
      aurora: 'ai-creator',
      midnight: 'ghost-protocol',
      studio: 'ux-studio',
      editorial: 'ux-studio',
      light: 'career-classic',
      bento: 'motion-canvas',
      vibrant: 'designer-muse'
    };
    const resolved = alias[t] || t;
    return KRIZO_LOOKS.some((lk) => lk.id === resolved) ? resolved : 'analyst-signal';
  }

  function _normalizeSiteHref(raw) {
    const val = String(raw || '').trim();
    if (!val) return '';
    if (/^https?:\/\//i.test(val)) return val;
    return `https://${val.replace(/^\/+/, '')}`;
  }

  function _renderWebsiteAvatar(p) {
    if (p.avatarUrl) {
      return `<img src="${esc(p.avatarUrl)}" alt="${esc(p.name)}" style="width:64px; height:64px; border-radius:16px; object-fit:cover; border:2px solid var(--site-accent); flex-shrink:0;" />`;
    }
    const init = String(p.name || 'A')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join('');
    return `<div style="width:64px; height:64px; border-radius:16px; background:var(--site-grad); color:#ffffff; font-family:var(--font-display); font-weight:800; font-size:1.35rem; display:inline-flex; align-items:center; justify-content:center; flex-shrink:0;">${esc(init)}</div>`;
  }

  function openExplainSkillModal(skillName) {
    const st = S.get();
    const projects = st.profile?.projects || [];
    window.AMPRIORA_UI.openModal(`
      <div class="modal-card" style="max-width:560px;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
          <span class="pill pill-lime">✦ Explain-to-Verify · Proof of Skill</span>
          <button type="button" class="btn btn-ghost btn-sm" onclick="AMPRIORA_UI.closeModal()">✕</button>
        </div>
        <h2 style="font-size:1.35rem; margin:0 0 6px;">Verify "${esc(skillName)}" by Explaining Your Work</h2>
        <p style="font-size:0.84rem; color:var(--ink-muted); margin-bottom:14px;">
          Describe how you applied <strong>${esc(skillName)}</strong> in a real build, what technical tradeoff or bug you solved, and your measurable outcome to promote it to <strong>Verified ✓</strong> (+120 XP).
        </p>
        <form id="explain-verify-form" style="display:flex; flex-direction:column; gap:12px;">
          ${projects.length ? `
            <div>
              <label class="field-label">Reference Project (optional)</label>
              <select class="select" id="explain-proj-ref">
                <option value="">Independent build / coursework</option>
                ${projects.map((pr) => `<option value="${esc(pr.title)}">${esc(pr.title)}</option>`).join('')}
              </select>
            </div>
          ` : ''}
          <div>
            <label class="field-label">Your Technical Explanation (8+ words)</label>
            <textarea class="textarea" id="explain-text-box" rows="4" placeholder="e.g. Built a responsive REST API integration with debounced search and error retries, reducing UI load failures by 40%..."></textarea>
          </div>
          <div id="explain-err" class="hidden" style="padding:8px 10px; border-radius:8px; background:var(--coral-soft); color:var(--coral); font-size:0.8rem; font-weight:600;"></div>
          <div style="display:flex; justify-content:flex-end; gap:8px;">
            <button type="button" class="btn btn-outline btn-sm" onclick="AMPRIORA_CAREER.verifyProfileSkill('${esc(skillName)}')">Take MCQ Test Instead</button>
            <button type="submit" class="btn btn-primary btn-sm">Submit Proof &amp; Verify ✓</button>
          </div>
        </form>
      </div>
    `);
    const form = document.getElementById('explain-verify-form');
    if (form) {
      form.onsubmit = (e) => {
        e.preventDefault();
        const txt = document.getElementById('explain-text-box')?.value || '';
        const ref = document.getElementById('explain-proj-ref')?.value || '';
        const res = S.submitSkillExplanationCheck(skillName, txt, ref);
        if (!res.ok) {
          const errEl = document.getElementById('explain-err');
          if (errEl) {
            errEl.textContent = res.error;
            errEl.classList.remove('hidden');
          }
          return;
        }
        window.AMPRIORA_UI.closeModal();
        window.AMPRIORA_UI.celebrate?.(`${skillName} promoted to Verified ✓! Proof Score: ${res.score.total}/400 (${res.score.tier})`);
      };
    }
  }

  function openAddProofNoteModal() {
    const st = S.get();
    const skills = st.profile?.skills || [];
    const projects = st.profile?.projects || [];
    window.AMPRIORA_UI.openModal(`
      <div class="modal-card" style="max-width:560px;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
          <span class="pill pill-accent">✦ Build Log &amp; Technical Write-up</span>
          <button type="button" class="btn btn-ghost btn-sm" onclick="AMPRIORA_UI.closeModal()">✕</button>
        </div>
        <h2 style="font-size:1.35rem; margin:0 0 6px;">Publish a Proof Note to Your Portfolio Website</h2>
        <p style="font-size:0.84rem; color:var(--ink-muted); margin-bottom:14px;">
          Short architecture notes and lessons learned elevate skills to <strong>Applied</strong> proof and boost your 0–400 Proof Score (+65 XP).
        </p>
        <form id="proof-note-form" style="display:flex; flex-direction:column; gap:12px;">
          <div>
            <label class="field-label">Write-up Title</label>
            <input class="input" id="pn-title" placeholder="e.g. How I cut React re-renders by 60% in my hackathon app" required />
          </div>
          <div class="grid-2" style="gap:10px;">
            <div>
              <label class="field-label">Primary Skill Applied</label>
              <input class="input" id="pn-skill" list="pn-skills-list" placeholder="e.g. JavaScript & React" />
              <datalist id="pn-skills-list">
                ${skills.map((s) => `<option value="${esc(s.name)}"></option>`).join('')}
              </datalist>
            </div>
            <div>
              <label class="field-label">Related Project</label>
              <select class="select" id="pn-proj">
                <option value="">General Build Log</option>
                ${projects.map((pr) => `<option value="${esc(pr.title)}">${esc(pr.title)}</option>`).join('')}
              </select>
            </div>
          </div>
          <div>
            <label class="field-label">Architecture, Decisions &amp; Outcome</label>
            <textarea class="textarea" id="pn-summary" rows="4" placeholder="Explain the problem, design decision, and concrete result..." required></textarea>
          </div>
          <div id="pn-err" class="hidden" style="padding:8px 10px; border-radius:8px; background:var(--coral-soft); color:var(--coral); font-size:0.8rem; font-weight:600;"></div>
          <div style="display:flex; justify-content:flex-end; gap:8px;">
            <button type="button" class="btn btn-outline btn-sm" onclick="AMPRIORA_UI.closeModal()">Cancel</button>
            <button type="submit" class="btn btn-primary btn-sm">Publish Build Log →</button>
          </div>
        </form>
      </div>
    `);
    const form = document.getElementById('proof-note-form');
    if (form) {
      form.onsubmit = (e) => {
        e.preventDefault();
        const res = S.addProofNote({
          title: document.getElementById('pn-title')?.value || '',
          skillName: document.getElementById('pn-skill')?.value || '',
          projectTitle: document.getElementById('pn-proj')?.value || '',
          summary: document.getElementById('pn-summary')?.value || ''
        });
        if (!res.ok) {
          const errEl = document.getElementById('pn-err');
          if (errEl) {
            errEl.textContent = res.error;
            errEl.classList.remove('hidden');
          }
          return;
        }
        window.AMPRIORA_UI.closeModal();
        window.AMPRIORA_UI.celebrate?.(`Published to Portfolio Website! Proof Score: ${res.score.total}/400`);
      };
    }
  }

  function _renderPortfolioPageTopbar(pageNum, pageLabel, p, initialsStr, lookMeta) {
    const pages = [
      { n: 1, label: '01 Home' },
      { n: 2, label: '02 Education' },
      { n: 3, label: '03 Projects' },
      { n: 4, label: '04 Achievements' }
    ];
    return `
      <header class="amp-pg-topbar">
        <div class="amp-pg-brand">
          <span class="amp-pg-mono-badge">${esc(initialsStr)}</span>
          <span>${esc(p.name)}</span>
          <span class="pill" style="font-size:0.65rem; padding:2px 8px; border-color:var(--pg-ac); color:var(--pg-ac);">${esc(pageLabel)}</span>
        </div>
        <nav class="amp-pg-nav" aria-label="Portfolio Page ${pageNum} Navigation">
          ${pages.map((pg) => `
            <button type="button" class="amp-pg-nav-btn ${pg.n === pageNum ? 'is-current' : ''}" onclick="AMPRIORA_GROWTH.goToPortfolioPage(${pg.n})">
              ${pg.label}
            </button>
          `).join('')}
        </nav>
        <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
          ${pageNum > 1 ? `<button type="button" class="btn btn-ghost btn-sm" style="padding:4px 9px; font-size:0.74rem; color:var(--pg-muted);" onclick="AMPRIORA_GROWTH.goToPortfolioPage(${pageNum - 1})">← Prev</button>` : ''}
          ${pageNum < 4 ? `<button type="button" class="btn btn-primary btn-sm" style="padding:4px 10px; font-size:0.74rem;" onclick="AMPRIORA_GROWTH.goToPortfolioPage(${pageNum + 1})">Next →</button>` : `<button type="button" class="btn btn-outline btn-sm" style="padding:4px 10px; font-size:0.74rem; border-color:var(--pg-border); color:var(--pg-ink);" onclick="AMPRIORA_GROWTH.goToPortfolioPage(1)">Top ↑</button>`}
          <button type="button" class="btn btn-outline btn-sm" style="padding:4px 10px; font-size:0.74rem; border-color:var(--pg-border); color:var(--pg-ac);" onclick="AMPRIORA_GROWTH.playVoicePitch()">▶ 30s Pitch</button>
        </div>
      </header>
    `;
  }

  function renderSmartPortfolio() {
    const st = S.get();
    if (!portfolioViewWasOpen && st.currentView === 'portfolio') {
      portfolioViewWasOpen = true;
      _startPortfolioScan(1850);
    }

    const p = st.profile;
    const company = S.getDreamCompany();
    const readiness = S.computeReadiness(company);
    const shareUrl = getPublicPortfolioUrl(p);
    const lookId = _resolvePortfolioSiteTheme(st.portfolioTheme);
    const lookMeta = KRIZO_LOOKS.find((l) => l.id === lookId) || KRIZO_LOOKS[1];
    const livePreviewUrl = `${shareUrl}?style=${encodeURIComponent(lookId)}`;
    const verifiedSkills = (p.skills || []).filter((s) => s.verified);
    const mentorReviewed = (st.mentorData?.reviewQueue || []).filter((r) => r.status === 'Reviewed');
    const verifiedSprints = Object.entries(st.sprintSubmissions || {})
      .filter(([, sub]) => sub.status === 'Verified')
      .map(([id, sub]) => ({ ...(D.proofSprints || []).find((s) => s.id === id), ...sub }));
    const proofScore = typeof S.computeProofScore === 'function'
      ? S.computeProofScore()
      : { total: 140, max: 400, pct: 35, tier: 'Readiness', verifiedCount: verifiedSkills.length, appliedCount: 0, claimedCount: 0, pillars: { skills: { pts: 40, max: 120 }, projects: { pts: 40, max: 110 }, voiceNotes: { pts: 30, max: 90 }, consistency: { pts: 30, max: 80 } } };
    const proofNotes = p.proofNotes || [];
    const firstName = String(p.name || 'Builder').trim().split(/\s+/)[0] || 'Builder';
    const roleSubtitle = p.headline || (readiness.hasTarget ? `${company.role} · ${company.company} Track` : 'Verified AMPRIORA Candidate');
    const initialsStr = String(p.name || 'A').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
    const externalLinks = [
      p.github ? { label: 'GitHub', href: _normalizeSiteHref(p.github) } : null,
      p.linkedin ? { label: 'LinkedIn', href: _normalizeSiteHref(p.linkedin) } : null,
      p.portfolioUrl ? { label: 'Website', href: _normalizeSiteHref(p.portfolioUrl) } : null
    ].filter(Boolean);

    if (portfolioScanning) {
      return `
        <div class="view-header">
          <div>
            <span class="pill pill-accent">${ico('sparkles', 13)} AMPRIORA Portfolio Generator</span>
            <h1 style="margin-top:8px;">Digital Portfolio &amp; QR Code</h1>
            <p>Scanning your verified identity, education, projects, and achievements to design your multi-page website.</p>
          </div>
          <button type="button" class="btn btn-outline btn-sm" onclick="AMPRIORA_GROWTH.finishPortfolioScan()">Skip Scan →</button>
        </div>

        <div id="amp-port-scanner" class="amp-scan-screen">
          <div class="amp-scan-card">
            <div class="amp-scan-beam" aria-hidden="true"></div>
            <div style="display:flex; align-items:center; gap:12px; text-align:left; margin-bottom:14px;">
              <div class="amp-pg-mono-badge" style="width:44px; height:44px; font-size:1rem;">${esc(initialsStr)}</div>
              <div>
                <div class="mono" style="font-size:0.7rem; color:#03e3c3; font-weight:700;">LIVE PROFILE SCANNER</div>
                <strong style="font-size:1.15rem; color:#ffffff;">${esc(p.name)}</strong>
              </div>
            </div>
            <div class="kz-phase-list" style="width:100%;">
              <div class="kz-phase-item"><span style="color:#03e3c3;">✓</span> Scanning Identity &amp; Bold Design System (${esc(lookMeta.label)})</div>
              <div class="kz-phase-item"><span style="color:#03e3c3;">✓</span> Scanning Education (${(p.education || []).length || 1} record) &amp; Verified Skills (${proofScore.verifiedCount})</div>
              <div class="kz-phase-item"><span style="color:#4cc3ff;">✦</span> Scanning Shipped Projects (${(p.projects || []).length}) &amp; Devlogs (${proofNotes.length})</div>
              <div class="kz-phase-item"><span style="color:#4cc3ff;">✦</span> Scanning Achievements (${(p.achievements || []).length}) &amp; Live QR Pass</div>
            </div>
          </div>
          <div class="amp-scan-progress-track">
            <div class="amp-scan-progress-fill"></div>
          </div>
          <div style="font-size:0.86rem; color:rgba(255,255,255,0.72);">Generating 4-Page Portfolio Website with top navigation bars…</div>
        </div>
      `;
    }

    const educationList = (p.education || []).length
      ? p.education
      : [{ school: p.university || 'University / Institution', degree: roleSubtitle, period: 'Current Track', detail: `${proofScore.verifiedCount} Verified Skills · ${proofScore.total}/400 Proof Score` }];

    const page1Html = `
      <section id="port-page-1" class="amp-port-page is-in-view">
        ${_renderPortfolioPageTopbar(1, 'PAGE 01 · INTRO', p, initialsStr, lookMeta)}
        <div class="amp-pg-body">
          <div class="amp-pg-watermark" aria-hidden="true">${esc(initialsStr)}</div>
          <div style="display:flex; justify-content:space-between; align-items:center; gap:26px; flex-wrap:wrap; margin:auto 0;">
            <div style="flex:1; min-width:270px;">
              <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:10px;">
                <span class="pill pill-emerald" style="font-size:0.72rem;">● ${esc(lookMeta.label)} Design</span>
                <span class="pill pill-lime" style="font-size:0.72rem;">${proofScore.total}/400 · ${esc(proofScore.tier)} Tier</span>
                ${readiness.hasTarget ? `<span class="pill pill-accent" style="font-size:0.72rem;">${esc(company.company)} · ${readiness.overallPct}% Fit</span>` : ''}
              </div>
              <h2 class="amp-pg-bold-name">${esc(p.name)}</h2>
              <div class="amp-pg-accent-bar"></div>
              <div style="font-size:1.15rem; font-weight:700; color:var(--pg-ink); margin-bottom:10px;">${esc(roleSubtitle)}</div>
              <p style="font-size:0.95rem; line-height:1.62; color:var(--pg-muted); max-width:60ch; margin:0 0 18px;">
                ${esc(_hasMeaningfulText(p.bio) ? p.bio : `Designed personal portfolio generated directly from ${proofScore.verifiedCount} proctored skills, ${(p.projects || []).length} projects, and verified achievements.`)}
              </p>
              <div class="pf-skills" id="port-sec-skills" style="margin-bottom:16px;">
                ${(p.skills || []).slice(0, 10).map((sk) => {
                  const stInfo = typeof S.getSkillProofStage === 'function' ? S.getSkillProofStage(sk.name) : { stage: sk.verified ? 'Verified' : 'Claimed' };
                  const sym = stInfo.stage === 'Verified' ? '✓ ' : stInfo.stage === 'Applied' ? '⚡ ' : '';
                  return `<span class="pf-skill-pill" style="border-color:var(--pg-ac); color:var(--pg-ac); cursor:pointer;" onclick="${!sk.verified ? `AMPRIORA_GROWTH.openExplainSkillModal('${esc(sk.name)}')` : `AMPRIORA_CAREER.verifyProfileSkill('${esc(sk.name)}')`}">${sym}${esc(sk.name)} · ${sk.level}%</span>`;
                }).join('')}
              </div>
              <div style="display:flex; gap:10px; flex-wrap:wrap; align-items:center;">
                <button type="button" class="btn btn-primary btn-sm" onclick="AMPRIORA_GROWTH.goToPortfolioPage(2)">Next Page: Education →</button>
                ${externalLinks.map((l) => `<a href="${esc(l.href)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm" style="border-color:var(--pg-border); color:var(--pg-ink);">${esc(l.label)} ↗</a>`).join('')}
              </div>
            </div>

            <div class="amp-pg-card" style="width:min(280px, 100%); text-align:center; display:flex; flex-direction:column; align-items:center; gap:12px;">
              <div class="pf-avatar" style="width:88px; height:88px; font-size:1.8rem; border-color:var(--pg-ac);">
                ${p.avatarUrl ? `<img src="${esc(p.avatarUrl)}" alt="${esc(p.name)}" />` : esc(initialsStr)}
              </div>
              <div>
                <strong style="display:block; font-size:1rem;">${esc(p.name)}</strong>
                <span style="font-size:0.78rem; color:var(--pg-muted);">${esc(p.university || 'AMPRIORA Builder')}</span>
              </div>
              <div style="display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:6px; width:100%;">
                <div style="padding:8px 4px; border-radius:10px; border:1px solid var(--pg-border);">
                  <strong class="mono" style="font-size:1rem; color:var(--pg-ac);">${educationList.length}</strong>
                  <div style="font-size:0.65rem; color:var(--pg-muted);">Education</div>
                </div>
                <div style="padding:8px 4px; border-radius:10px; border:1px solid var(--pg-border);">
                  <strong class="mono" style="font-size:1rem; color:var(--pg-ac);">${(p.projects || []).length}</strong>
                  <div style="font-size:0.65rem; color:var(--pg-muted);">Projects</div>
                </div>
                <div style="padding:8px 4px; border-radius:10px; border:1px solid var(--pg-border);">
                  <strong class="mono" style="font-size:1rem; color:var(--pg-ac);">${(p.achievements || []).length}</strong>
                  <div style="font-size:0.65rem; color:var(--pg-muted);">Awards</div>
                </div>
              </div>
            </div>
          </div>
          <div class="amp-pg-foot">
            <span style="font-size:0.78rem; color:var(--pg-muted);">Page 1 of 4 · Scroll down or click Next to view Education</span>
            <button type="button" class="btn btn-ghost btn-sm" style="color:var(--pg-ac);" onclick="AMPRIORA_GROWTH.goToPortfolioPage(2)">Continue to Education ↓</button>
          </div>
        </div>
      </section>
    `;

    const page2Html = `
      <section id="port-page-2" class="amp-port-page">
        ${_renderPortfolioPageTopbar(2, 'PAGE 02 · EDUCATION', p, initialsStr, lookMeta)}
        <div class="amp-pg-body">
          <div>
            <span class="pill pill-accent" style="font-size:0.72rem;">Page 02 · Academic Background</span>
            <h2 style="font-size:clamp(1.7rem, 3vw, 2.3rem); font-weight:800; margin:8px 0 6px;">Education &amp; Credentials</h2>
            <p style="font-size:0.88rem; color:var(--pg-muted); margin:0 0 18px;">Degrees, verified coursework, and proctored skill certifications earned by ${esc(firstName)}.</p>
            <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(280px, 1fr)); gap:14px; margin-bottom:20px;">
              ${educationList.map((ed, idx) => `
                <div class="amp-pg-card" style="border-left:4px solid var(--pg-ac);">
                  <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:6px;">
                    <span class="mono" style="font-size:0.72rem; color:var(--pg-ac); font-weight:700;">EDU 0${idx + 1}</span>
                    ${ed.period || ed.year ? `<span class="pill" style="font-size:0.7rem;">${esc(ed.period || ed.year)}</span>` : ''}
                  </div>
                  <strong style="font-size:1.05rem; display:block;">${esc(ed.degree || ed.program || 'Degree / Program')}</strong>
                  <div style="font-size:0.86rem; color:var(--pg-muted); margin-top:3px;">${esc(ed.school || ed.institution || p.university || 'Institution')}</div>
                  ${ed.detail ? `<div style="font-size:0.8rem; color:var(--pg-ink); opacity:0.86; margin-top:8px;">${esc(ed.detail)}</div>` : ''}
                </div>
              `).join('')}
            </div>

            ${(p.certifications || []).length ? `
              <div>
                <strong style="font-size:0.9rem; color:var(--pg-ac); display:block; margin-bottom:10px;">Proctored Skill Certifications (${p.certifications.length})</strong>
                <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(230px, 1fr)); gap:10px;">
                  ${p.certifications.slice(0, 6).map((c) => `
                    <div class="amp-pg-card" style="padding:12px 14px; display:flex; justify-content:space-between; align-items:center; gap:8px;">
                      <div>
                        <strong style="font-size:0.86rem;">✓ ${esc(c.title)}</strong>
                        <div style="font-size:0.74rem; color:var(--pg-muted);">${esc(c.issuer || 'AMPRIORA Proctored')}</div>
                      </div>
                      <span class="mono pill" style="font-size:0.68rem;">${esc(c.year || '2026')}</span>
                    </div>
                  `).join('')}
                </div>
              </div>
            ` : ''}
          </div>
          <div class="amp-pg-foot">
            <button type="button" class="btn btn-outline btn-sm" style="border-color:var(--pg-border); color:var(--pg-ink);" onclick="AMPRIORA_GROWTH.goToPortfolioPage(1)">← Page 1: Intro</button>
            <button type="button" class="btn btn-primary btn-sm" onclick="AMPRIORA_GROWTH.goToPortfolioPage(3)">Next Page: Projects →</button>
          </div>
        </div>
      </section>
    `;

    const page3Html = `
      <section id="port-page-3" class="amp-port-page">
        ${_renderPortfolioPageTopbar(3, 'PAGE 03 · PROJECTS', p, initialsStr, lookMeta)}
        <div class="amp-pg-body" id="port-sec-projects">
          <div>
            <div style="display:flex; justify-content:space-between; align-items:flex-end; gap:12px; flex-wrap:wrap; margin-bottom:16px;">
              <div>
                <span class="pill pill-lime" style="font-size:0.72rem;">Page 03 · Applied Work</span>
                <h2 style="font-size:clamp(1.7rem, 3vw, 2.3rem); font-weight:800; margin:8px 0 4px;">Projects &amp; Case Studies (${(p.projects || []).length})</h2>
              </div>
              <div style="display:flex; gap:8px; flex-wrap:wrap;">
                <button type="button" class="btn btn-outline btn-sm" style="border-color:var(--pg-border); color:var(--pg-ink);" onclick="AMPRIORA_GROWTH.openAddProofNoteModal()">+ Add Build Log</button>
                <button type="button" class="btn btn-outline btn-sm" style="border-color:var(--pg-border); color:var(--pg-ac);" onclick="AMPRIORA_STATE.setView('profile')">+ Manage Projects</button>
              </div>
            </div>

            <div class="pf-grid">
              ${(p.projects || []).map((pr, idx) => `
                <div class="amp-pg-card" style="display:flex; flex-direction:column; gap:10px;">
                  <div class="pf-img" style="background:linear-gradient(135deg, color-mix(in srgb, var(--pg-ac) 42%, transparent), color-mix(in srgb, var(--pg-ac2) 14%, transparent));">
                    <span class="mono" style="font-size:0.7rem; font-weight:800; color:var(--pg-ink);">PROJECT 0${idx + 1}</span>
                  </div>
                  <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
                    <strong style="font-size:1.05rem;">${esc(pr.title)}</strong>
                    <span class="pill pill-emerald" style="font-size:0.65rem;">Applied Proof</span>
                  </div>
                  <div style="display:flex; gap:6px; flex-wrap:wrap;">
                    ${(pr.stack || []).map((t) => `<span class="pill" style="font-size:0.68rem;">${esc(t)}</span>`).join('')}
                  </div>
                  <p style="font-size:0.86rem; color:var(--pg-muted); line-height:1.5; margin:0; flex:1;">${esc(pr.impact || 'Built and verified on AMPRIORA.')}</p>
                  <details style="font-size:0.76rem; color:var(--pg-muted);">
                    <summary style="cursor:pointer; color:var(--pg-ac); font-weight:700;">View architecture &amp; build details</summary>
                    <div style="margin-top:6px;">${esc(pr.architecture || `Implemented using ${(pr.stack || []).join(', ')} with measurable output: ${pr.impact || 'verified deployment'}.`)}</div>
                  </details>
                  ${pr.link ? `<a href="${esc(_normalizeSiteHref(pr.link))}" target="_blank" rel="noopener noreferrer" style="font-size:0.78rem; font-weight:700; color:var(--pg-ac); text-decoration:none;">Open Repository / Live Demo ↗</a>` : ''}
                </div>
              `).join('') || `
                <div class="amp-pg-card" style="grid-column:1/-1; text-align:center; padding:32px;">
                  <strong>No projects listed yet</strong>
                  <p style="font-size:0.84rem; color:var(--pg-muted); margin:6px 0 12px;">Add a project in My Profile to display designed project cards on Page 3.</p>
                  <button type="button" class="btn btn-primary btn-sm" onclick="AMPRIORA_STATE.setView('profile')">Add First Project →</button>
                </div>
              `}
            </div>

            ${proofNotes.length ? `
              <div id="port-sec-notes" style="margin-top:18px;">
                <strong style="font-size:0.88rem; color:var(--pg-ac); display:block; margin-bottom:8px;">Engineering Build Logs (${proofNotes.length})</strong>
                <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(240px, 1fr)); gap:10px;">
                  ${proofNotes.map((pn) => `
                    <div class="amp-pg-card" style="padding:12px 14px;">
                      <div style="display:flex; justify-content:space-between; gap:8px; font-size:0.72rem; color:var(--pg-ac); margin-bottom:4px;">
                        <span>${esc(pn.skillName || 'Build Log')}</span>
                        <span class="mono">${esc(pn.date || '')}</span>
                      </div>
                      <strong style="font-size:0.88rem; display:block;">${esc(pn.title)}</strong>
                      <div style="font-size:0.78rem; color:var(--pg-muted); margin-top:4px;">${esc(pn.summary)}</div>
                    </div>
                  `).join('')}
                </div>
              </div>
            ` : ''}
          </div>
          <div class="amp-pg-foot">
            <button type="button" class="btn btn-outline btn-sm" style="border-color:var(--pg-border); color:var(--pg-ink);" onclick="AMPRIORA_GROWTH.goToPortfolioPage(2)">← Page 2: Education</button>
            <button type="button" class="btn btn-primary btn-sm" onclick="AMPRIORA_GROWTH.goToPortfolioPage(4)">Next Page: Achievements →</button>
          </div>
        </div>
      </section>
    `;

    const page4Html = `
      <section id="port-page-4" class="amp-port-page">
        ${_renderPortfolioPageTopbar(4, 'PAGE 04 · ACHIEVEMENTS & QR', p, initialsStr, lookMeta)}
        <div class="amp-pg-body">
          <div style="display:grid; grid-template-columns:minmax(0, 1.35fr) minmax(240px, 0.75fr); gap:20px; align-items:start;">
            <div>
              <span class="pill pill-emerald" style="font-size:0.72rem;">Page 04 · Recognition &amp; Proof</span>
              <h2 style="font-size:clamp(1.7rem, 3vw, 2.3rem); font-weight:800; margin:8px 0 14px;">Achievements &amp; Verified Proof</h2>
              <div style="display:flex; flex-direction:column; gap:10px;">
                ${(p.achievements || []).map((a, idx) => `
                  <div class="amp-pg-card" style="padding:13px 16px; display:flex; align-items:center; gap:12px;">
                    <span class="amp-pg-mono-badge" style="flex-shrink:0;">0${idx + 1}</span>
                    <span style="font-size:0.9rem; font-weight:600;">${esc(a)}</span>
                  </div>
                `).join('') || `<div class="amp-pg-card"><span style="font-size:0.86rem; color:var(--pg-muted);">Add achievements or complete 48h sprints to showcase awards here.</span></div>`}

                ${mentorReviewed.slice(0, 2).map((mr) => `
                  <div class="amp-pg-card" style="padding:13px 16px; border-left:4px solid var(--pg-ac);">
                    <strong style="font-size:0.84rem; color:var(--pg-ac);">✓ Mentor Endorsed (${mr.score}/100) · ${esc(mr.type)}</strong>
                    <div style="font-size:0.84rem; color:var(--pg-muted); margin-top:4px;">“${esc(mr.feedback)}”</div>
                  </div>
                `).join('')}

                ${verifiedSprints.map((vs) => `
                  <div class="amp-pg-card" style="padding:12px 16px;">
                    <strong style="font-size:0.86rem;">✓ Verified 48h Proof Sprint: ${esc(vs.title || 'Project Sprint')}</strong>
                  </div>
                `).join('')}
              </div>
            </div>

            <div class="amp-pg-card" style="text-align:center; display:flex; flex-direction:column; align-items:center; gap:12px;">
              <span class="pill pill-lime" style="font-size:0.7rem;">Proof Score: ${proofScore.total}/400 (${esc(proofScore.tier)})</span>
              <div style="padding:12px; border-radius:14px; background:#ffffff; color:#0f172a;">
                <div id="qr-container"></div>
                <div class="mono" style="font-size:0.66rem; font-weight:800; margin-top:4px;">SCAN LIVE PORTFOLIO</div>
              </div>
              <div style="font-size:0.75rem; color:var(--pg-muted); word-break:break-all;">${esc(shareUrl)}</div>
              <div style="display:flex; gap:8px; flex-wrap:wrap; justify-content:center; width:100%;">
                <button type="button" class="btn btn-outline btn-sm" style="border-color:var(--pg-border); color:var(--pg-ink);" onclick="AMPRIORA_GROWTH.copyPortfolioUrl('${esc(shareUrl)}')">Copy Link</button>
                <button type="button" class="btn btn-primary btn-sm" onclick="AMPRIORA_GROWTH.downloadQR('${esc(p.handle)}')">Download QR</button>
              </div>
            </div>
          </div>

          <div class="amp-pg-foot">
            <button type="button" class="btn btn-outline btn-sm" style="border-color:var(--pg-border); color:var(--pg-ink);" onclick="AMPRIORA_GROWTH.goToPortfolioPage(3)">← Page 3: Projects</button>
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              <button type="button" class="btn btn-outline btn-sm" style="border-color:var(--pg-border); color:var(--pg-ink);" onclick="window.print?.()">Print / Save PDF</button>
              <button type="button" class="btn btn-primary btn-sm" onclick="AMPRIORA_GROWTH.goToPortfolioPage(1)">Back to Page 1 ↑</button>
            </div>
          </div>
        </div>
      </section>
    `;

    const renderedPagesHtml = portfolioPageMode === 'paged'
      ? (activePortfolioPage === 1 ? page1Html : activePortfolioPage === 2 ? page2Html : activePortfolioPage === 3 ? page3Html : page4Html)
      : `${page1Html}${page2Html}${page3Html}${page4Html}`;

    return `
      <div class="view-header">
        <div>
          <span class="pill pill-accent">${ico('sparkles', 13)} Auto-Scanned Multi-Page Website · 9 Templates</span>
          <h1 style="margin-top:8px;">Digital Portfolio &amp; QR Code</h1>
          <p>Generated automatically after scanning your profile — bold intro page, Education, Projects &amp; Achievements with top navigation bars on every page.</p>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
          <button type="button" class="btn btn-lime btn-sm" onclick="AMPRIORA_GROWTH.rescanPortfolio()">✦ Rescan &amp; Regenerate</button>
          <a class="btn btn-outline btn-sm" href="${esc(livePreviewUrl)}" target="_blank" rel="noopener noreferrer">${ico('compass', 14)} Open Live Page ↗</a>
          <button type="button" class="btn btn-outline btn-sm" onclick="AMPRIORA_GROWTH.previewRecruiterScan()">${ico('user', 14)} Preview Scan</button>
          <button type="button" class="btn btn-primary btn-sm" onclick="AMPRIORA_GROWTH.downloadQR('${esc(p.handle)}')">${ico('qr', 14)} Download QR</button>
        </div>
      </div>

      <div style="display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap; margin-bottom:16px; padding:12px 16px; border-radius:16px; background:var(--bg-card); border:1px solid var(--border);">
        <div class="kz-look-strip" style="margin-bottom:0;">
          ${KRIZO_LOOKS.map((lk) => `
            <button type="button" class="kz-look-pill ${lk.id === lookId ? 'is-active' : ''}" style="color:var(--ink); background:var(--bg-subtle); border-color:${lk.id === lookId ? lk.swatch : 'var(--border)'};" onclick="AMPRIORA_GROWTH.setPortfolioStyle('${lk.id}')">
              <span class="kz-look-swatch" style="background:${lk.swatch};"></span>
              <span>${esc(lk.label)}</span>
            </button>
          `).join('')}
        </div>
        <div class="tab-strip" style="margin-bottom:0;">
          <button type="button" class="tab-btn ${portfolioPageMode === 'scroll' ? 'active' : ''}" onclick="AMPRIORA_GROWTH.setPortfolioPageMode('scroll')">Scroll All 4 Pages</button>
          <button type="button" class="tab-btn ${portfolioPageMode === 'paged' ? 'active' : ''}" onclick="AMPRIORA_GROWTH.setPortfolioPageMode('paged')">Page-by-Page</button>
        </div>
      </div>

      <div class="amp-port-pages-wrap" data-look="${esc(lookId)}" data-gen-key="${portfolioSiteGenKey}">
        ${renderedPagesHtml}
      </div>
    `;
  }

  let _portObserver = null;
  function hydratePortfolioAnimations() {
    if (typeof document === 'undefined') return;
    if (_portObserver) {
      try { _portObserver.disconnect(); } catch (_) {}
      _portObserver = null;
    }
    const pages = Array.from(document.querySelectorAll('.amp-port-page'));
    if (!pages.length) return;
    if (pages[0]?.classList) pages[0].classList.add('is-in-view');
    if (portfolioPageMode === 'paged') {
      pages.forEach((pg) => pg.classList?.add('is-in-view'));
      return;
    }
    const checkVisible = () => {
      const vh = typeof window !== 'undefined' ? (window.innerHeight || 800) : 800;
      pages.forEach((pg) => {
        if (typeof pg.getBoundingClientRect !== 'function') return;
        const rect = pg.getBoundingClientRect();
        if (rect.top < vh * 0.86 && rect.bottom > 40) {
          pg.classList?.add('is-in-view');
        }
      });
    };
    if (typeof IntersectionObserver !== 'undefined') {
      _portObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting && entry.target?.classList) {
              entry.target.classList.add('is-in-view');
            }
          });
        },
        { threshold: 0.14, rootMargin: '0px 0px -40px 0px' }
      );
      pages.forEach((pg) => _portObserver.observe(pg));
    }
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('scroll', checkVisible, { passive: true });
    }
    checkVisible();
  }

  function hydrateQR() {
    const container = document.getElementById('qr-container');
    if (!container || !window.AmprioraQR) return;
    const url = getPublicPortfolioUrl(S.get().profile);
    container.innerHTML = window.AmprioraQR.toSVG(url, { size: 168, fg: '#0f172a', bg: '#ffffff' });
  }

  /* ---------------- MODULE 9: COMMUNITY & MESSENGER ---------------- */
  function openStartChatModal() {
    const st = S.get();
    const isMentor = st.authRole === 'mentor';
    const myEmail = String(isMentor ? st.mentorProfile?.email : st.profile?.email || '').trim().toLowerCase();
    const myName = String(isMentor ? st.mentorProfile?.name : st.profile?.name || '').trim().toLowerCase();
    const seen = new Set();
    const contacts = [];
    const addContact = (name, subtitle, color, userId = null) => {
      const clean = String(name || '').trim();
      const key = clean.toLowerCase();
      if (!clean || key === myName || seen.has(key)) return;
      seen.add(key);
      contacts.push({ name: clean, subtitle, color, userId });
    };

    (st.mentorsDirectory || []).forEach((m) => {
      if (String(m.email || '').toLowerCase() === myEmail) return;
      addContact(m.name, `Verified Mentor · ${m.domain || 'AMPRIORA'}`, '#059669', m.id || null);
    });
    (st.registeredStudents || []).forEach((s) => {
      if (String(s.email || '').toLowerCase() === myEmail) return;
      addContact(s.name, s.university ? `Student · ${s.university}` : 'Student · AMPRIORA', '#4F46E5', s.id || null);
    });
    if (isMentor) {
      (st.mentorData?.mentees || []).forEach((m) => {
        addContact(m.name, m.targetCompany ? `Student · ${m.targetCompany}` : 'Student · AMPRIORA', '#4F46E5', null);
      });
    }

    window.AMPRIORA_UI.openModal(`
      <div class="modal-card">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
          <h2>Start Direct Chat</h2>
          <button class="btn btn-ghost btn-sm" onclick="AMPRIORA_UI.closeModal()">✕</button>
        </div>
        <p style="font-size:0.84rem; color:var(--ink-muted); margin-bottom:12px;">
          ${isMentor ? 'Select a registered student below or type a name to start messaging.' : 'Select a registered Mentor or student below to start messaging.'}
        </p>
        <div style="display:flex; flex-direction:column; gap:8px; max-height:240px; overflow-y:auto; margin-bottom:14px;">
          ${
            contacts.length
              ? contacts
                  .map(
                    (c, idx) => `
                  <button type="button" class="card card-interactive dm-pick-btn" data-idx="${idx}" style="padding:10px 12px; display:flex; justify-content:space-between; align-items:center; text-align:left; cursor:pointer;">
                    <span><strong>${esc(c.name)}</strong><br/><span style="font-size:0.76rem; color:var(--ink-muted);">${esc(c.subtitle)}</span></span>
                    <span class="pill pill-accent">Message →</span>
                  </button>
                `
                  )
                  .join('')
              : `<div style="padding:14px; border-radius:12px; border:1px dashed var(--border-strong); font-size:0.84rem; color:var(--ink-muted); text-align:center;">No other accounts loaded yet — enter a recipient name below to start chatting.</div>`
          }
        </div>
        <form id="custom-dm-form" style="display:flex; gap:8px; padding-top:10px; border-top:1px solid var(--border);">
          <input class="input" id="custom-dm-name" placeholder="Or enter Mentor / Student name..." required />
          <button type="submit" class="btn btn-primary btn-sm">Open Chat</button>
        </form>
      </div>
    `);

    document.querySelectorAll('.dm-pick-btn').forEach((btn) => {
      btn.onclick = () => {
        const c = contacts[Number(btn.getAttribute('data-idx'))];
        if (!c) return;
        S.startDirectChat(c.name, c.subtitle, c.color, c.userId);
        window.AMPRIORA_UI.closeModal();
        window.AMPRIORA_UI.toast(`Opened chat with ${c.name}!`);
      };
    });
    const customForm = document.getElementById('custom-dm-form');
    if (customForm) {
      customForm.onsubmit = (e) => {
        e.preventDefault();
        const name = (document.getElementById('custom-dm-name')?.value || '').trim();
        if (!name) return;
        S.startDirectChat(name, isMentor ? 'Student · AMPRIORA' : 'Mentor · AMPRIORA', '#4F46E5', null);
        window.AMPRIORA_UI.closeModal();
        window.AMPRIORA_UI.toast(`Opened chat with ${name}!`);
      };
    }
  }

  function renderCommunity() {
    const st = S.get();
    const chats = Array.isArray(st.chats) ? st.chats : [];
    const activeChat = chats.find((c) => c.id === st.activeChatId) || chats[0] || null;
    const q = communitySearchQuery.trim().toLowerCase();
    const visiblePosts = st.posts.filter((post) => {
      const tagOk = communityTagFilter === 'All' || post.tag === communityTagFilter;
      const qOk =
        !q ||
        post.author.toLowerCase().includes(q) ||
        post.content.toLowerCase().includes(q) ||
        post.tag.toLowerCase().includes(q);
      return tagOk && qOk;
    });

    return `
      <div class="view-header">
        <div>
          <span class="pill pill-accent">${ico('chat', 13)} Peer &amp; Mentor Network</span>
          <h1 style="margin-top:8px;">Community &amp; Messenger</h1>
          <p>Share updates with students and mentors, and exchange direct messages in real time.</p>
        </div>
      </div>

      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:18px;">
        <div class="tab-strip" style="margin-bottom:0;">
          ${['All', 'Project Launch', 'Dream Track Milestone', 'Skill Badge Win', 'Non-Tech Win']
            .map((tg) => {
              const cnt = tg === 'All' ? st.posts.length : st.posts.filter((p) => p.tag === tg).length;
              return `<button class="tab-btn ${communityTagFilter === tg ? 'active' : ''}" onclick="AMPRIORA_GROWTH.setCommunityTagFilter('${esc(tg)}')">${esc(tg)} (${cnt})</button>`;
            })
            .join('')}
        </div>
        <input class="input" id="comm-search-input" style="max-width:230px; padding:7px 11px;"
          placeholder="Search posts or authors…"
          value="${esc(communitySearchQuery)}"
          oninput="AMPRIORA_GROWTH.setCommunitySearch(this.value, this.selectionStart)" />
      </div>

      <div class="community-layout">
        <div style="display:flex; flex-direction:column; gap:18px;">
          <div class="card" style="padding:22px;">
            <form id="new-post-form" style="display:flex; flex-direction:column; gap:12px;">
              <div style="display:flex; justify-content:space-between; align-items:center;">
                <strong style="font-size:0.95rem;">Share an update</strong>
                <select class="select" id="post-tag" style="width:auto; padding:6px 12px; font-size:0.82rem;">
                  <option>Project Launch</option>
                  <option>Dream Track Milestone</option>
                  <option>Skill Badge Win</option>
                  <option>Non-Tech Win</option>
                </select>
              </div>
              <textarea class="textarea" rows="2" id="post-content" placeholder="Share a project, sprint score, milestone, or question with students and mentors..."></textarea>
              <div style="display:flex; justify-content:flex-end;">
                <button type="submit" class="btn btn-primary btn-sm">Post</button>
              </div>
            </form>
          </div>

          ${
            visiblePosts.length === 0
              ? `<div class="card" style="text-align:center; padding:34px 20px;">
                  <p style="color:var(--ink-muted); margin-bottom:${st.posts.length ? '10px' : '0'};">
                    ${st.posts.length ? 'No community posts match your filter yet.' : 'No community posts yet — share the first update above!'}
                  </p>
                  ${st.posts.length ? `<button class="btn btn-outline btn-sm" onclick="AMPRIORA_GROWTH.setCommunityTagFilter('All'); AMPRIORA_GROWTH.setCommunitySearch('');">Show All Posts</button>` : ''}
                </div>`
              : visiblePosts
                  .map(
                    (post) => `
            <div class="card" style="padding:24px;">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; margin-bottom:12px;">
                <div style="display:flex; gap:12px; align-items:center;">
                  <div class="avatar" style="background:${post.avatarColor || '#4F46E5'}; width:40px; height:40px; border-radius:12px; font-size:0.85rem;">
                    ${window.AMPRIORA_UI.initials(post.author)}
                  </div>
                  <div>
                    <div style="font-weight:700; font-size:0.96rem;">${esc(post.author)}</div>
                    <div style="font-size:0.78rem; color:var(--ink-muted);">${esc(post.role)} · ${esc(post.time)}</div>
                  </div>
                </div>
                <span class="pill pill-accent">${esc(post.tag)}</span>
              </div>
              <p style="font-size:0.92rem; margin-bottom:14px;">${esc(post.content)}</p>
              <div style="display:flex; gap:12px; align-items:center; padding-top:12px; border-top:1px solid var(--border);">
                <button class="btn btn-sm ${post.liked ? 'btn-lime' : 'btn-outline'}"
                  onclick="AMPRIORA_STATE.toggleLikePost('${post.id}')">
                  ▲ ${post.likes}
                </button>
                <input class="input" style="padding:7px 12px; font-size:0.84rem;" id="cmt-${post.id}" placeholder="Add a comment..." />
                <button class="btn btn-outline btn-sm" onclick="AMPRIORA_GROWTH.submitComment('${post.id}')">Reply</button>
              </div>
              ${
                post.comments.length
                  ? `<div style="margin-top:10px; display:flex; flex-direction:column; gap:6px;">
                      ${post.comments.map((c) => `<div style="font-size:0.83rem; color:var(--ink-muted);"><strong>${esc(c.author || c.by || 'Member')}:</strong> ${esc(c.text)}</div>`).join('')}
                     </div>`
                  : ''
              }
            </div>
          `
                  )
                  .join('')
          }
        </div>

        <div class="card chat-box">
          <div style="padding:12px 16px; border-bottom:1px solid var(--border); display:flex; gap:8px; overflow-x:auto; align-items:center; justify-content:space-between;">
            <div style="display:flex; gap:8px; overflow-x:auto; align-items:center;">
              ${
                chats.length
                  ? chats
                      .map(
                        (c) => `
                    <button class="btn btn-sm ${activeChat && c.id === activeChat.id ? 'btn-primary' : 'btn-outline'}"
                      onclick="AMPRIORA_GROWTH.selectChat('${c.id}')">
                      ${esc(c.name.split(' ')[0])} ${c.unread ? `(${c.unread})` : ''}
                    </button>
                  `
                      )
                      .join('')
                  : `<span style="font-size:0.82rem; font-weight:600; color:var(--ink-muted);">Direct Messages</span>`
              }
            </div>
            <button type="button" class="btn btn-lime btn-sm" onclick="AMPRIORA_GROWTH.openStartChatModal()" style="flex-shrink:0;">+ New DM</button>
          </div>

          ${
            activeChat
              ? `
                <div style="padding:12px 16px; border-bottom:1px solid var(--border); display:flex; align-items:center; gap:10px;">
                  <div class="avatar" style="width:36px; height:36px; border-radius:10px; background:${activeChat.avatarColor || '#4F46E5'}; font-size:0.8rem;">
                    ${window.AMPRIORA_UI.initials(activeChat.name)}
                  </div>
                  <div>
                    <div style="font-weight:700; font-size:0.94rem;">${esc(activeChat.name)}</div>
                    <div style="font-size:0.78rem; color:var(--ink-muted);">${esc(activeChat.subtitle)}</div>
                  </div>
                </div>

                <div class="chat-messages" id="chat-scroll-box">
                  ${
                    activeChat.messages.length
                      ? activeChat.messages
                          .map(
                            (m) => {
                              const rawTxt = String(m.text || '');
                              const bridgeMatch = rawTxt.match(/https?:\/\/[^\s"'<>]+\?bridge=([A-Za-z0-9_.-]+)/i);
                              const roomId = bridgeMatch ? bridgeMatch[1] : '';
                              return `
                          <div class="bubble ${m.from === 'me' ? 'bubble-me' : 'bubble-them'}">
                            <div>${esc(rawTxt)}</div>
                            ${roomId ? `<div style="margin-top:8px;"><button type="button" class="btn btn-primary btn-sm" onclick="AMPRIORA_BRIDGE.openBridgeLobbyWithRoom('${esc(roomId)}')">🎥 Join AMPRIORA Bridge →</button></div>` : ''}
                            <div class="mono" style="font-size:0.65rem; opacity:0.7; margin-top:3px; text-align:right;">${esc(m.time)}</div>
                          </div>
                        `;
                            }
                          )
                          .join('')
                      : `<div style="margin:auto; text-align:center; padding:24px 12px; color:var(--ink-muted); font-size:0.84rem;">No messages with ${esc(activeChat.name)} yet. Send your first message below!</div>`
                  }
                </div>

                <form id="chat-send-form" style="padding:14px; border-top:1px solid var(--border); display:flex; gap:8px;">
                  <input class="input" id="chat-msg-input" placeholder="Message ${esc(activeChat.name.split(' ')[0])}..." autocomplete="off" />
                  <button type="submit" class="btn btn-primary btn-sm">Send</button>
                </form>
              `
              : `
                <div class="chat-messages" id="chat-scroll-box" style="justify-content:center; align-items:center; text-align:center; padding:28px 18px;">
                  <div style="color:var(--ink-muted); font-size:0.86rem; max-width:260px;">
                    No messages yet. Only real messages shared between students and mentors appear here.
                  </div>
                  <button type="button" class="btn btn-primary btn-sm" style="margin-top:12px;" onclick="AMPRIORA_GROWTH.openStartChatModal()">
                    ${ico('chat', 14)} Start New Chat →
                  </button>
                </div>
              `
          }
        </div>
      </div>
    `;
  }

  /* ---------------- MODULE 10: PERSONALITY & SPEAKING COACH ---------------- */
  function renderPersonality() {
    const st = S.get();
    const mod = D.personalityModules.find((m) => m.id === activePersonalityId) || D.personalityModules[0];
    const latest = st.speechScores[0];

    return `
      <div class="view-header">
        <div>
          <span class="pill pill-lime">${ico('mic', 13)} Communication &amp; Confidence</span>
          <h1 style="margin-top:8px;">Speaking Practice &amp; 30s Pitch</h1>
          <p>Practice spoken English, STAR interviews, and your 30-second pitch synced to your Portfolio QR.</p>
        </div>
        ${latest ? `<span class="telemetry-chip">${ico('mic', 14)} Confidence: ${latest.score}/100</span>` : ''}
      </div>

      ${window.AMPRIORA_INTERVIEW?.renderSubNav ? window.AMPRIORA_INTERVIEW.renderSubNav('personality') : ''}

      <div class="proctor-bar ${speechViolations > 0 || speechLockedReason ? 'is-danger' : ''}" style="margin-bottom:16px;">
        <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
          <span class="rec-dot" style="${speechProctor ? '' : 'opacity:0.4;'}"></span>
          <span>${speechProctor ? 'Live Speaking Proctor Active · Cam + Mic + Gaze Guard (3 Warns)' : 'Camera &amp; Mic Proctoring Required for Speaking &amp; 30s Pitch'}</span>
        </div>
        <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
          ${speechLockedReason ? `<span class="pill pill-coral" style="font-size:0.72rem;">Locked: ${esc(speechLockedReason)}</span>` : ''}
          <span id="speech-proctor-warn" style="font-weight:700;">Shield: ${speechViolations}/5</span>
          ${
            speechProctor
              ? `<button type="button" class="btn btn-outline btn-sm" style="padding:3px 9px; font-size:0.72rem;" onclick="AMPRIORA_GROWTH.stopSpeechProctor()">End Proctor Session</button>`
              : `<button type="button" class="btn btn-primary btn-sm" style="padding:4px 11px; font-size:0.74rem;" onclick="AMPRIORA_GROWTH.startSpeechProctor()">Enable Cam &amp; Mic →</button>`
          }
        </div>
      </div>

      <div class="tab-strip">
        ${D.personalityModules
          .map(
            (m) => `
          <button class="tab-btn ${m.id === mod.id ? 'active' : ''}" onclick="AMPRIORA_GROWTH.selectPersonality('${m.id}')">
            ${esc(m.category)}
          </button>
        `
          )
          .join('')}
      </div>

      <div class="bento-asymmetric">
        <div class="card" style="display:flex; flex-direction:column; gap:16px;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
            <h2 style="font-size:1.35rem;">${esc(mod.title)}</h2>
            <div style="display:flex; align-items:center; gap:8px;">
              ${
                isRecording
                  ? `<span class="studio-wave" aria-label="Recording voice"><span class="studio-wave-bar"></span><span class="studio-wave-bar"></span><span class="studio-wave-bar"></span><span class="studio-wave-bar"></span><span class="studio-wave-bar"></span></span>`
                  : ''
              }
              <span class="mono pill" id="speech-timer">00:00</span>
            </div>
          </div>

          <div style="padding:16px; border-radius:14px; background:var(--bg-subtle); border:1px solid var(--border);">
            <p style="font-size:0.95rem;">${esc(mod.prompt)}</p>
          </div>

          <div style="display:flex; gap:10px; flex-wrap:wrap;">
            <button class="btn btn-sm ${isRecording ? 'btn-lime' : 'btn-outline'}" onclick="AMPRIORA_GROWTH.toggleVoiceCapture()">
              ${isRecording ? '■ Stop Mic' : '● Speak (Mic)'}
            </button>
            <button class="btn btn-outline btn-sm" onclick="AMPRIORA_GROWTH.loadSampleSpeech('${mod.id}')">
              Load Sample Answer
            </button>
          </div>

          <textarea class="textarea" rows="5" id="speech-input" placeholder="Speak or type your response here..."
            oninput="AMPRIORA_GROWTH.setSpeechText(this.value)">${esc(speechTranscript)}</textarea>

          <button class="btn btn-primary" onclick="AMPRIORA_GROWTH.analyzeSpeech()">
            Analyze Delivery &amp; Get AI Feedback →
          </button>
        </div>

        <div class="card" style="display:flex; flex-direction:column; gap:18px;">
          <div>
            <h3 style="font-size:1.12rem; margin-bottom:10px;">Coach Rubric</h3>
            <ul style="margin:0; padding-left:18px; font-size:0.88rem; color:var(--ink-muted); display:flex; flex-direction:column; gap:7px;">
              ${mod.tips.map((t) => `<li>${esc(t)}</li>`).join('')}
            </ul>
          </div>

          <div style="padding-top:16px; border-top:1px solid var(--border);">
            <h3 style="font-size:1.12rem; margin-bottom:12px;">Speaking Clarity &amp; Delivery Feedback</h3>
            ${
              lastSpeechAnalysis
                ? `
              <div class="grid-3" style="gap:10px; margin-bottom:14px;">
                <div style="padding:12px; border-radius:12px; background:var(--bg-subtle); text-align:center;">
                  <div class="mono gradient-text" style="font-size:1.45rem; font-weight:800;">${lastSpeechAnalysis.score}</div>
                  <div style="font-size:0.75rem; color:var(--ink-muted);">Score</div>
                </div>
                <div style="padding:12px; border-radius:12px; background:var(--bg-subtle); text-align:center;">
                  <div class="mono" style="font-size:1.45rem; font-weight:800;">${lastSpeechAnalysis.wpm}</div>
                  <div style="font-size:0.75rem; color:var(--ink-muted);">${esc(lastSpeechAnalysis.paceZone || 'WPM')}</div>
                </div>
                <div style="padding:12px; border-radius:12px; background:var(--bg-subtle); text-align:center;">
                  <div class="mono" style="font-size:1.45rem; font-weight:800; color:${lastSpeechAnalysis.fillers > 2 ? 'var(--coral)' : 'var(--emerald)'};">${lastSpeechAnalysis.fillers}</div>
                  <div style="font-size:0.75rem; color:var(--ink-muted);">Fillers</div>
                </div>
              </div>
              <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:10px;">
                <span class="pill ${lastSpeechAnalysis.fillers === 0 ? 'pill-emerald' : 'pill-amber'}">
                  ${lastSpeechAnalysis.foundFillers?.length ? `Fillers: ${esc(lastSpeechAnalysis.foundFillers.join(', '))}` : 'Zero Hesitation Fillers ✓'}
                </span>
                <span class="pill ${lastSpeechAnalysis.hasMetrics ? 'pill-emerald' : 'pill-accent'}">
                  ${lastSpeechAnalysis.hasMetrics ? 'STAR Impact Metric ✓' : 'Tip: Add 1 Metric'}
                </span>
              </div>
              <p style="font-size:0.88rem; color:var(--ink-muted); margin-bottom:10px;">${esc(lastSpeechAnalysis.feedback)}</p>
              ${(() => {
                const wpmVal = Math.max(75, Math.min(205, Number(lastSpeechAnalysis.wpm) || 135));
                const pinPct = Math.round(((wpmVal - 75) / (205 - 75)) * 100);
                return `
                  <div style="margin-bottom:12px;">
                    <div style="display:flex; justify-content:space-between; font-size:0.72rem; color:var(--ink-faint); font-weight:600;">
                      <span>Slow (&lt;115)</span>
                      <span style="color:var(--emerald);">Ideal Pace (125–155 WPM)</span>
                      <span>Fast (&gt;165)</span>
                    </div>
                    <div class="wpm-gauge-track"><span class="wpm-gauge-pin" style="left:${pinPct}%;"></span></div>
                  </div>
                `;
              })()}
              <span class="pill pill-emerald">+4% Communication &amp; Synced to Digital Portfolio &amp; QR</span>
            `
                : `<p style="font-size:0.88rem; color:var(--ink-muted);">Complete a voice or text response to check speaking speed, filler words, and STAR structure—and sync to your Digital Portfolio &amp; QR.</p>`
            }
          </div>

          ${
            (st.speechScores || []).length
              ? `<div style="padding-top:14px; border-top:1px solid var(--border);">
                  <div style="font-size:0.78rem; font-weight:700; color:var(--ink-muted); margin-bottom:8px;">RECENT DRILLS &amp; PROGRESS (${st.speechScores.length})</div>
                  <div style="display:flex; flex-direction:column; gap:6px;">
                    ${st.speechScores
                      .slice(0, 4)
                      .map(
                        (sc) => `
                      <div style="display:flex; justify-content:space-between; align-items:center; padding:8px 10px; border-radius:10px; background:var(--bg-subtle); font-size:0.8rem;">
                        <span><strong>${esc(sc.module)}</strong> · <span class="mono">${sc.wpm} WPM · ${sc.fillers} fillers</span></span>
                        <span class="mono pill pill-emerald">${sc.score}/100</span>
                      </div>
                    `
                      )
                      .join('')}
                  </div>
                </div>`
              : ''
          }
        </div>
      </div>
    `;
  }

  function loadSampleSpeech(modId) {
    const p = S.get().profile;
    const comp = S.getDreamCompany();
    const firstName = (p.name || 'Student').split(' ')[0];
    const topProj = p.projects?.[0]?.title || 'my recent capstone project';
    const topExp = p.experience?.[0]?.org || 'team sprints';
    const samples = {
      pitch: `Hi, I am ${firstName}, focused on ${comp.role.split('(')[0].trim()} readiness. Recently I worked on ${topProj} and delivered measurable impact during ${topExp}, cutting turnaround latency by 34%.`,
      star: `During a sprint for ${topProj}, a teammate wanted to skip edge-case checks to save time. I spent 15 minutes adding automated validation that caught 3 live issues and helped our squad finish early.`,
      spoken: 'Think of load balancing like a smart restaurant host. Instead of sending every guest to one waiter, the host routes groups evenly across tables so nobody waits.',
      etiquette: `Thank you for sharing how your team works at ${comp.company}. I recently completed ${topProj} — here is my Digital Portfolio QR code if you would like to connect.`,
      'banking-pitch': 'I completely understand your urgency around getting the loan cleared quickly. Standard KYC verification takes just 10 minutes today and protects your business account against unauthorized risk while letting us finalize credit approval faster.',
      'leadership-briefing': 'Team, we have 45 minutes until the final whistle and months of training behind us. Stick to our structured rhythm, communicate clearly on transitions, and execute with composure.'
    };
    speechTranscript = samples[modId] || samples.pitch;
    window.AMPRIORA_UI.render();
  }

  function analyzeSpeech() {
    if (typeof navigator !== 'undefined' && navigator.mediaDevices && !speechProctor) {
      _startSpeechProctor(() => analyzeSpeech());
      return;
    }
    const text = (document.getElementById('speech-input')?.value || speechTranscript || '').trim();
    if (text.length < 15) {
      window.AMPRIORA_UI.toast('Speak or enter at least one sentence first!');
      return;
    }
    speechTranscript = text;
    const words = text.split(/\s+/).filter(Boolean);
    const fillerList = ['um', 'uh', 'like', 'basically', 'actually', 'literally', 'you know'];
    const lower = text.toLowerCase();
    let fillers = 0;
    const foundFillers = [];
    fillerList.forEach((f) => {
      const m = lower.match(new RegExp(`\\b${f}\\b`, 'g'));
      if (m) {
        fillers += m.length;
        foundFillers.push(`${f} (${m.length})`);
      }
    });
    const hasMetrics = /\d+/.test(text);
    const wpm = Math.min(175, Math.max(105, Math.round(words.length * 2.2)));
    const paceZone = wpm < 120 ? 'Slow Pace' : wpm > 158 ? 'Fast Pace' : 'Optimal WPM';
    const score = Math.min(98, Math.max(58, 72 + (words.length >= 25 ? 12 : 4) + (hasMetrics ? 10 : 0) - fillers * 4));

    const feedback =
      `Clear delivery across ${words.length} words (${paceZone}). ` +
      (fillers > 0 ? `Detected ${fillers} filler word(s) — pause silently instead. ` : 'Zero filler words detected! ') +
      (hasMetrics ? 'Strong use of concrete metrics.' : 'Add one measurable number to strengthen impact.');

    lastSpeechAnalysis = { score, wpm, paceZone, fillers, foundFillers, hasMetrics, feedback };
    S.addSpeechScore({
      module: activePersonalityId,
      score,
      wpm,
      fillers,
      transcript: text,
      date: new Date().toISOString().slice(0, 10)
    });
    window.AMPRIORA_UI.toast(`Confidence Score: ${score}/100 (+60 XP)`);
  }

  function toggleVoiceCapture() {
    if (!isRecording && typeof navigator !== 'undefined' && navigator.mediaDevices && !speechProctor) {
      _startSpeechProctor(() => toggleVoiceCapture());
      return;
    }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      window.AMPRIORA_UI.toast('Browser mic unavailable here — type or load sample answer!');
      return;
    }
    if (isRecording && recognition) {
      recognition.stop();
      isRecording = false;
      clearInterval(timerInterval);
      window.AMPRIORA_UI.render();
      return;
    }
    recognition = new SR();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-US';
    isRecording = true;
    let sec = 0;
    clearInterval(timerInterval);
    timerInterval = setInterval(() => {
      sec++;
      const el = document.getElementById('speech-timer');
      if (el) el.textContent = `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
    }, 1000);
    recognition.onresult = (event) => {
      let txt = '';
      for (let i = 0; i < event.results.length; i++) txt += event.results[i][0].transcript + ' ';
      speechTranscript = txt.trim();
      const box = document.getElementById('speech-input');
      if (box) box.value = speechTranscript;
    };
    recognition.onerror = () => {
      isRecording = false;
      clearInterval(timerInterval);
    };
    recognition.start();
    window.AMPRIORA_UI.render();
  }

  document.addEventListener('submit', (e) => {
    if (e.target && e.target.id === 'new-post-form') {
      e.preventDefault();
      const content = document.getElementById('post-content').value;
      const tag = document.getElementById('post-tag').value;
      if (!content.trim()) return;
      S.addPost(content, tag);
      window.AMPRIORA_UI.toast('Published (+35 XP)!');
    }
    if (e.target && e.target.id === 'chat-send-form') {
      e.preventDefault();
      const inp = document.getElementById('chat-msg-input');
      const txt = inp.value;
      if (!txt.trim()) return;
      inp.value = '';
      S.sendChatMessage(S.get().activeChatId, txt);
      setTimeout(() => {
        const box = document.getElementById('chat-scroll-box');
        if (box) box.scrollTop = box.scrollHeight;
      }, 40);
    }
  });

  function openAssessmentById(assessmentId, targetSkillName = '') {
    if (typeof S.setPendingVerifySkill === 'function') {
      S.setPendingVerifySkill(targetSkillName || '');
    }
    S.setView('assessments');
    setTimeout(() => {
      startAssessment(assessmentId);
    }, 60);
  }

  return {
    renderAssessments,
    renderSmartPortfolio,
    renderCommunity,
    renderPersonality,
    startAssessment,
    openAssessmentById,
    viewAssessmentCertificate,
    setAssessDomainFilter: (dom) => { assessDomainFilter = _normalizeAssessDomain(dom); assessPositionFilter = 'All'; window.AMPRIORA_UI.render(); },
    setAssessLevelFilter: (lvl) => { assessLevelFilter = lvl || 'All'; assessPositionFilter = 'All'; window.AMPRIORA_UI.render(); },
    setAssessPositionFilter: (pos) => { assessPositionFilter = pos || 'All'; window.AMPRIORA_UI.render(); },
    setAssessStatusFilter: (val) => { assessStatusFilter = val; window.AMPRIORA_UI.render(); },
    resetAssessFilters: () => {
      assessDomainFilter = 'All';
      assessLevelFilter = 'All';
      assessPositionFilter = 'All';
      assessStatusFilter = 'All';
      assessSearchQuery = '';
      window.AMPRIORA_UI.render();
    },
    matchAssessToDreamTrack: () => {
      const comp = S.getDreamCompany();
      if (!comp || comp.isPlaceholder) return;
      assessDomainFilter = _normalizeAssessDomain(comp.sector || 'Tech');
      assessLevelFilter = 'All';
      assessPositionFilter = 'All';
      const roleToken = String(comp.role || '').split('(')[0].trim().split(/\s+/)[0] || '';
      assessSearchQuery = roleToken.length >= 4 ? roleToken : '';
      window.AMPRIORA_UI.render();
    },
    evaluateQuestionCorrect: _evaluateQuestionCorrect,
    setAssessSearch: (val, caret) => {
      assessSearchQuery = val;
      window.AMPRIORA_UI.render();
      requestAnimationFrame(() => {
        const el = document.getElementById('assess-search-input');
        if (el) {
          el.focus();
          const pos = typeof caret === 'number' ? caret : el.value.length;
          el.setSelectionRange(pos, pos);
        }
      });
    },
    playVoicePitch: () => {
      const pitch = _resolveVoicePitchText(S.get());
      if (window.speechSynthesis && typeof window.SpeechSynthesisUtterance !== 'undefined') {
        const wasSpeaking = window.speechSynthesis.speaking;
        if (wasSpeaking) window.speechSynthesis.cancel();
        const startSpeak = () => {
          const utt = new window.SpeechSynthesisUtterance(pitch);
          utt.lang = 'en-US';
          utt.rate = 1.0;
          try { window.speechSynthesis.resume(); } catch (_) {}
          window.speechSynthesis.speak(utt);
        };
        if (wasSpeaking) setTimeout(startSpeak, 60);
        else startSpeak();
        window.AMPRIORA_UI.toast('Playing 30-second Voice Pitch Preview…');
      } else {
        window.AMPRIORA_UI.toast('Browser voice synthesis unavailable here — record your pitch in Speaking & Pitch.');
      }
    },
    hydrateQR,
    hydratePortfolioAnimations,
    previewRecruiterScan,
    openExplainSkillModal,
    openAddProofNoteModal,
    openStartChatModal,
    setCommunityTagFilter: (tg) => { communityTagFilter = tg; window.AMPRIORA_UI.render(); },
    setCommunitySearch: (val, caret) => {
      communitySearchQuery = val;
      window.AMPRIORA_UI.render();
      requestAnimationFrame(() => {
        const el = document.getElementById('comm-search-input');
        if (el) {
          el.focus();
          const pos = typeof caret === 'number' ? caret : el.value.length;
          el.setSelectionRange(pos, pos);
        }
      });
    },
    rescanPortfolio: () => {
      _startPortfolioScan(1850);
      window.AMPRIORA_UI.render();
    },
    finishPortfolioScan: () => {
      if (portfolioScanTimer) {
        clearTimeout(portfolioScanTimer);
        portfolioScanTimer = null;
      }
      portfolioScanning = false;
      portfolioSiteGenKey += 1;
      window.AMPRIORA_UI.render();
    },
    setPortfolioPageMode: (mode) => {
      portfolioPageMode = mode === 'paged' ? 'paged' : 'scroll';
      window.AMPRIORA_UI.render();
    },
    goToPortfolioPage: (pageNum) => {
      const targetPage = Math.max(1, Math.min(4, Number(pageNum) || 1));
      activePortfolioPage = targetPage;
      if (portfolioPageMode === 'paged') {
        window.AMPRIORA_UI.render();
      } else {
        const el = document.getElementById(`port-page-${targetPage}`);
        if (el) {
          el.classList?.add('is-in-view');
          if (typeof el.scrollIntoView === 'function') {
            el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        }
      }
    },
    setPortfolioStyle: (styleName) => {
      S.get().portfolioTheme = _resolvePortfolioSiteTheme(styleName);
      portfolioScanning = false;
      portfolioSiteGenKey += 1;
      S.notify();
    },
    regeneratePortfolioSite: () => {
      _startPortfolioScan(1850);
      window.AMPRIORA_UI.render();
    },
    scrollToPortfolioSection: (secId) => {
      const el = document.getElementById(`port-sec-${secId}`);
      if (el && typeof el.scrollIntoView === 'function') {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    },
    togglePortfolioTheme: () => {
      const cur = _resolvePortfolioSiteTheme(S.get().portfolioTheme);
      S.get().portfolioTheme = cur === 'studio' ? 'aurora' : cur === 'aurora' ? 'bento' : 'studio';
      portfolioSiteGenKey += 1;
      S.notify();
    },
    copyPortfolioUrl: (url) => {
      navigator.clipboard?.writeText(url).catch(() => {});
      window.AMPRIORA_UI.toast(`Copied: ${url}`);
    },
    downloadQR: (handle) => {
      const shareUrl = getPublicPortfolioUrl(S.get().profile);
      const svg = window.AmprioraQR.toSVG(shareUrl, { size: 320 });
      const blob = new Blob([svg], { type: 'image/svg+xml' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `${handle || 'student'}-ampriora-qr.svg`;
      a.click();
      window.AMPRIORA_UI.toast('Downloaded scannable QR SVG!');
    },
    selectChat: (id) => {
      S.get().activeChatId = id;
      const th = S.get().chats.find((c) => c.id === id);
      if (th) th.unread = 0;
      S.notify();
    },
    submitComment: (postId) => {
      const el = document.getElementById('cmt-' + postId);
      if (el && el.value.trim()) S.addComment(postId, el.value);
    },
    selectPersonality: (id) => { activePersonalityId = id; lastSpeechAnalysis = null; window.AMPRIORA_UI.render(); },
    setSpeechText: (val) => { speechTranscript = val; },
    startSpeechProctor: () => _startSpeechProctor(),
    stopSpeechProctor: () => { _cleanupSpeechProctor(); window.AMPRIORA_UI.toast('Speaking proctor session ended.'); window.AMPRIORA_UI.render(); },
    loadSampleSpeech,
    analyzeSpeech,
    toggleVoiceCapture
  };
})();
