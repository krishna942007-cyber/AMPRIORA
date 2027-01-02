/**
 * AMPRIORA — Interview Preparation Suite
 * Dedicated Pages: Interview Hub, HR Round, Group Discussion (GD), & Aptitude Test
 */
window.AMPRIORA_INTERVIEW = (function () {
  const S = window.AMPRIORA_STATE;
  const D = window.AMPRIORA_DATA;

  let activeHrId = 'hr-1';
  let hrSectorFilter = 'All';
  let hrAnswer = '';
  let hrFeedback = null;

  let activeGdId = 'gd-1';
  let gdSectorFilter = 'All';
  let gdStance = 'Balanced Moderator';
  let gdContribution = '';
  let gdFeedback = null;

  let activeTechId = 'tv-tech-1';
  let techSectorFilter = 'All';
  let techPositionFilter = 'All';
  let techCustomPosition = '';
  let techAiQuestions = [];
  let techAiMeta = null;
  let techAiLoading = false;
  let techAnswer = '';
  let techFeedback = null;

  let activeVoiceTarget = '';
  let interviewRecognition = null;

  let aptMode = 'directory'; // 'directory' | 'practice' | 'test'
  let aptSearch = '';
  let activeSectionId = 'quant';
  let activeTopicId = 'trains-speed';
  let showTopicFormulas = true;
  let practicePicks = {};
  let practiceSubmitted = {};
  let practiceTopicCache = {};
  let practiceWorkspace = {};
  let practiceNotes = {};

  let aptTestTitle = 'Mixed Placement Mock Test';
  let aptTestQuestions = D.interviewSuite.aptitudeQuestions;
  let aptTestTable = null;
  let aptIdx = 0;
  let aptAnswers = new Array(D.interviewSuite.aptitudeQuestions.length).fill(null);
  let aptSubmitted = false;
  let aptTimeLeft = 0;
  let aptClockTimer = null;
  let aptProctor = null;
  let aptViolations = 0;
  let aptLockedReason = '';
  let aptIsFullscreen = false;
  let roundProctor = null;
  let roundProctorView = '';
  let roundViolations = 0;
  let roundLockedReason = '';

  function _cleanupAptProctor() {
    _clearAptTimer();
    if (aptProctor) {
      aptProctor.cleanup();
      aptProctor = null;
    }
  }

  function _cleanupRoundProctor() {
    if (roundProctor) {
      roundProctor.cleanup();
      roundProctor = null;
    }
    roundProctorView = '';
  }

  function _startRoundProctor(viewKey, title, onStarted) {
    const lockRem = S.getProctorCooldownRemaining(`interview_${viewKey}`);
    if (lockRem > 0) {
      window.AMPRIORA_UI.toast(`Proctor cooldown active. Wait ${lockRem}s before starting ${title}.`);
      return;
    }
    _cleanupRoundProctor();
    roundViolations = 0;
    roundLockedReason = '';
    S.launchProctoredGate({
      examKey: `interview_${viewKey}`,
      examTitle: title,
      allowSpeaking: true,
      onReady: (mediaStream) => {
        roundProctorView = viewKey;
        roundProctor = S.createProctorSession({
          examKey: `interview_${viewKey}`,
          examTitle: title,
          mediaStream,
          monitorSpeech: false,
          faceMaxWarnings: 3,
          maxWarnings: 5,
          requireFullscreen: true,
          onViolation: (count) => {
            roundViolations = count;
            const el = document.getElementById('round-proctor-warn');
            if (el) el.textContent = `Shield: ${count}/5`;
          },
          onAutoLock: (reason, count) => {
            roundViolations = count;
            roundLockedReason = reason;
            _cleanupRoundProctor();
            S.setProctorCooldown(`interview_${viewKey}`, 30);
            const statKey = viewKey === 'interview-hr' ? 'hrScore' : viewKey === 'interview-gd' ? 'gdScore' : 'techScore';
            S.recordInterviewStat(statKey, 0, `Disqualified in ${title} (${reason})`);
            window.AMPRIORA_UI.toast(`Proctored Interview Terminated: ${reason}`);
            window.AMPRIORA_UI.render();
          }
        });
        window.AMPRIORA_UI.render();
        if (typeof onStarted === 'function') onStarted();
      }
    });
  }

  function _renderRoundProctorBar(viewKey, title) {
    const isActive = Boolean(roundProctor && roundProctorView === viewKey);
    return `
      <div class="proctor-bar ${roundViolations > 0 || roundLockedReason ? 'is-danger' : ''}" style="margin-bottom:16px;">
        <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
          <span class="rec-dot" style="${isActive ? '' : 'opacity:0.4;'}"></span>
          <span>${isActive ? `Live Interview Proctor Active · Cam + Mic + Gaze Guard (3 Warns)` : `Camera &amp; Mic Proctoring Required for ${esc(title)}`}</span>
        </div>
        <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
          ${
            roundLockedReason
              ? `<span class="pill pill-coral" style="font-size:0.72rem;">Locked: ${esc(roundLockedReason)}</span>`
              : ''
          }
          <span id="round-proctor-warn" style="font-weight:700;">Shield: ${roundViolations}/5</span>
          ${
            isActive
              ? `<button type="button" class="btn btn-outline btn-sm" style="padding:3px 9px; font-size:0.72rem;" onclick="AMPRIORA_INTERVIEW.stopRoundProctor()">End Proctor Session</button>`
              : `<button type="button" class="btn btn-primary btn-sm" style="padding:4px 11px; font-size:0.74rem;" onclick="AMPRIORA_INTERVIEW.startRoundProctor('${viewKey}', '${esc(title)}')">Enable Cam &amp; Mic →</button>`
          }
        </div>
      </div>
    `;
  }

  function _getPracticeQuestions(topic) {
    if (!topic) return [];
    if (!practiceTopicCache[topic.id]) {
      practiceTopicCache[topic.id] = S.shuffleExamQuestions(topic.questions || []);
    }
    return practiceTopicCache[topic.id];
  }

  if (typeof S.subscribe === 'function') {
    S.subscribe((st) => {
      if (aptProctor && (!st.isAuthenticated || st.currentView !== 'interview-aptitude')) {
        _cleanupAptProctor();
      }
      if (roundProctor && (!st.isAuthenticated || st.currentView !== roundProctorView)) {
        _cleanupRoundProctor();
      }
    });
  }

  function esc(str) {
    return window.AMPRIORA_UI.esc(str);
  }
  const ico = (name, size = 15) => (window.AMPRIORA_ICONS ? window.AMPRIORA_ICONS.svg(name, size) : '');

  function _formatClock(secs) {
    const s = Math.max(0, Number(secs) || 0);
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }

  function _analyzeStarSignals(text) {
    const t = String(text || '').toLowerCase();
    return {
      s: /\b(during|when|project|internship|college|team|company|role|semester|hackathon|while|in my)\b/.test(t),
      t: /\b(task|goal|needed|responsible|assigned|challenge|problem|issue|objective|required|deadline)\b/.test(t),
      a: /\b(built|created|designed|implemented|developed|led|wrote|refactored|analyzed|optimized|configured|automated|used)\b/.test(t),
      r: /\d+%|\b(reduced|improved|increased|saved|achieved|result|outcome|impact|faster|zero|passed|delivered)\b/.test(t)
    };
  }

  function _syncStarPillsDom(text) {
    const sig = _analyzeStarSignals(text);
    ['s', 't', 'a', 'r'].forEach((k) => {
      const el = document.getElementById(`star-pill-${k}`);
      if (el) el.classList.toggle('is-lit', Boolean(sig[k]));
    });
  }

  function _clearAptTimer() {
    if (aptClockTimer) {
      clearInterval(aptClockTimer);
      aptClockTimer = null;
    }
  }

  function renderSubNav(current) {
    const pages = [
      ['interview', 'Overview', 'compass'],
      ['interview-aptitude', 'Aptitude Test', 'calculator'],
      ['interview-gd', 'Group Discussion', 'users'],
      ['interview-hr', 'HR Practice', 'chat'],
      ['interview-tech', 'Technical Q&A', 'code'],
      ['personality', 'Speaking & Pitch', 'mic']
    ];
    return `
      <div class="tab-strip">
        ${pages
          .map(
            ([viewId, label, iconName]) => `
          <button class="tab-btn ${current === viewId ? 'active' : ''}"
            onclick="AMPRIORA_STATE.setView('${viewId}')">${ico(iconName, 14)} ${label}</button>
        `
          )
          .join('')}
      </div>
    `;
  }

  /* ---------------- INTERVIEW PREP HUB ---------------- */
  function renderHub() {
    const st = S.get();
    const company = S.getDreamCompany();
    const aptDone = st.interviewStats?.aptitudeScore;
    const hrDone = st.interviewStats?.hrScore;
    const gdDone = st.interviewStats?.gdScore;
    const techDone = st.interviewStats?.techScore;

    return `
      <div class="view-header">
        <div>
          <span class="pill pill-accent">Placement &amp; Interview Practice</span>
          <h1 style="margin-top:8px;">Interview Practice</h1>
          <p>Practice every placement stage—Timed Aptitude screening, Group Discussion, HR Interview Practice, and Technical &amp; Role Q&amp;A.</p>
        </div>
      </div>

      ${renderSubNav('interview')}

      <div class="grid-2" style="gap:18px;">
        <div class="card card-interactive tilt-3d" style="display:flex; flex-direction:column; gap:14px;">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <span class="pill pill-accent">Round 01</span>
            ${
              aptDone != null
                ? `<span class="pill pill-emerald">Best: ${aptDone}%</span>`
                : `<span class="pill">${(D.interviewSuite.aptitudeSections || []).length} Sections · ${(D.interviewSuite.aptitudeSections || []).reduce((sum, s) => sum + s.topics.reduce((tSum, t) => tSum + t.questions.length, 0), 0)} Qs</span>`
            }
          </div>
          <div>
            <h2 style="font-size:1.35rem; margin-bottom:6px;">Aptitude Test (Timed)</h2>
            <p style="font-size:0.88rem; color:var(--ink-muted);">Section-wise Quantitative, Logical, Verbal, Data Interpretation &amp; CS practice with countdown mock tests.</p>
          </div>
          <div style="margin-top:auto; padding-top:12px; border-top:1px solid var(--border); display:flex; justify-content:space-between; align-items:center;">
            <a href="interview-aptitude.html" style="font-size:0.8rem; color:var(--ink-faint); text-decoration:none;">interview-aptitude.html ↗</a>
            <button class="btn btn-primary btn-sm" onclick="AMPRIORA_STATE.setView('interview-aptitude')">Start Aptitude →</button>
          </div>
        </div>

        <div class="card card-interactive tilt-3d" style="display:flex; flex-direction:column; gap:14px;">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <span class="pill pill-lime">Round 02</span>
            ${gdDone != null ? `<span class="pill pill-emerald">Score: ${gdDone}/100</span>` : `<span class="pill">${(D.interviewSuite.gdTopics || []).length} Sector Topics</span>`}
          </div>
          <div>
            <h2 style="font-size:1.35rem; margin-bottom:6px;">Group Discussion (Voice &amp; Text)</h2>
            <p style="font-size:0.88rem; color:var(--ink-muted);">Debate Tech, Banking, Sports &amp; Dance topics with simulated peer viewpoints and voice mic practice.</p>
          </div>
          <div style="margin-top:auto; padding-top:12px; border-top:1px solid var(--border); display:flex; justify-content:space-between; align-items:center;">
            <a href="interview-gd.html" style="font-size:0.8rem; color:var(--ink-faint); text-decoration:none;">interview-gd.html ↗</a>
            <button class="btn btn-primary btn-sm" onclick="AMPRIORA_STATE.setView('interview-gd')">Enter GD Room →</button>
          </div>
        </div>

        <div class="card card-interactive tilt-3d" style="display:flex; flex-direction:column; gap:14px;">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <span class="pill pill-accent">Round 03</span>
            ${hrDone != null ? `<span class="pill pill-emerald">Score: ${hrDone}/100</span>` : `<span class="pill">${D.interviewSuite.hrQuestions.length} Multi-Domain Prompts</span>`}
          </div>
          <div>
            <h2 style="font-size:1.35rem; margin-bottom:6px;">HR Interview Round (Voice &amp; STAR)</h2>
            <p style="font-size:0.88rem; color:var(--ink-muted);">Master core behavioral questions plus sector ethics across Tech, Banking, Sports &amp; Arts using mic or text.</p>
          </div>
          <div style="margin-top:auto; padding-top:12px; border-top:1px solid var(--border); display:flex; justify-content:space-between; align-items:center;">
            <a href="interview-hr.html" style="font-size:0.8rem; color:var(--ink-faint); text-decoration:none;">interview-hr.html ↗</a>
            <button class="btn btn-primary btn-sm" onclick="AMPRIORA_STATE.setView('interview-hr')">Practice HR →</button>
          </div>
        </div>

        <div class="card card-interactive tilt-3d" style="display:flex; flex-direction:column; gap:14px;">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <span class="pill pill-lime">Round 04</span>
            ${techDone != null ? `<span class="pill pill-emerald">Score: ${techDone}/100</span>` : `<span class="pill">${(D.interviewSuite.techQuestions || []).length} Role Viva Prompts</span>`}
          </div>
          <div>
            <h2 style="font-size:1.35rem; margin-bottom:6px;">Technical &amp; Role Q&amp;A</h2>
            <p style="font-size:0.88rem; color:var(--ink-muted);">Practice technical deep-dives for ${esc(company.company)} or switch fields (System Design, Credit Ratios, Sports Science, Stage Cueing).</p>
          </div>
          <div style="margin-top:auto; padding-top:12px; border-top:1px solid var(--border); display:flex; justify-content:space-between; align-items:center;">
            <span style="font-size:0.8rem; color:var(--ink-faint);">Keyword + Depth AI Scoring</span>
            <button class="btn btn-primary btn-sm" onclick="AMPRIORA_STATE.setView('interview-tech')">${ico('code', 14)} Start Technical Q&amp;A →</button>
          </div>
        </div>

        <div class="card card-interactive tilt-3d" style="display:flex; flex-direction:column; gap:14px; grid-column: 1 / -1;">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
            <span class="pill pill-accent">Round 05 · Voice &amp; Portfolio</span>
            <span class="pill">${(st.speechScores || []).length ? `Latest Pitch: ${st.speechScores[0].score}/100` : 'Syncs to QR Portfolio'}</span>
          </div>
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
            <div>
              <h2 style="font-size:1.3rem; margin-bottom:4px;">Speaking Practice &amp; 30s Voice Pitch</h2>
              <p style="font-size:0.88rem; color:var(--ink-muted); margin:0;">Record or type your 30-second intro pitch, eliminate filler words, and attach it directly to your live QR Portfolio.</p>
            </div>
            <button class="btn btn-primary btn-sm" onclick="AMPRIORA_STATE.setView('personality')">${ico('mic', 14)} Open Speaking Practice →</button>
          </div>
        </div>
      </div>

      ${(() => {
        const rounds = window.AMPRIORA_CAREER?.getHiringBlueprint?.(company) || [];
        if (!rounds.length) return '';
        const targetTitle = company?.isPlaceholder ? 'General Placement Rounds' : `${company.company} Hiring Rounds`;
        return `
          <div class="card" style="margin-top:20px;">
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:14px;">
              <div>
                <span class="pill pill-accent">3 Simple Steps</span>
                <h2 style="font-size:1.22rem; margin-top:6px;">${esc(targetTitle)} Guide</h2>
                <p style="font-size:0.84rem; color:var(--ink-muted); margin:2px 0 0;">Practice each round in order so you are ready before applying.</p>
              </div>
              <button class="btn btn-outline btn-sm" onclick="AMPRIORA_STATE.setView('community')">Ask Real Mentors →</button>
            </div>
            <div style="display:flex; flex-direction:column; gap:10px;">
              ${rounds
                .map(
                  (rd) => `
                <div style="padding:12px 14px; border-radius:12px; background:var(--bg-subtle); border:1px solid var(--border); display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
                  <div>
                    <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
                      <span class="mono pill" style="font-size:0.68rem;">${esc(rd.step)}</span>
                      <strong style="font-size:0.9rem;">${esc(rd.name)}</strong>
                    </div>
                    <div style="font-size:0.8rem; color:var(--ink-muted); margin-top:3px;">${esc(rd.detail)}</div>
                  </div>
                  <button class="btn btn-primary btn-sm" onclick="AMPRIORA_STATE.setView('${rd.view}')">${esc(rd.cta)}</button>
                </div>
              `
                )
                .join('')}
            </div>
          </div>
        `;
      })()}
    `;
  }

  function _renderHrFeedbackInner() {
    if (!hrFeedback) {
      return `<p style="font-size:0.88rem; color:var(--ink-muted);">Speak or type your answer on the left for instant scoring on relevance, STAR structure, ownership, and measurable impact.</p>`;
    }
    const pillClass = hrFeedback.score === 0 ? 'pill' : hrFeedback.score >= 75 ? 'pill-emerald' : hrFeedback.score >= 45 ? 'pill-amber' : 'pill-coral';
    const badgeTxt = hrFeedback.score === 0
      ? '0% · Cleared'
      : hrFeedback.score >= 45
        ? '+50 XP &amp; +3% Communication'
        : 'Needs more depth &amp; specifics';
    return `
      <div style="display:flex; align-items:baseline; gap:12px; margin-bottom:8px; flex-wrap:wrap;">
        <span class="stat-value gradient-text">${hrFeedback.score}%</span>
        <span class="mono" style="font-size:0.8rem; color:var(--ink-muted);">(${hrFeedback.score}/100)</span>
        <span class="pill ${pillClass}">${badgeTxt}</span>
      </div>
      ${
        hrFeedback.breakdown
          ? `<div class="mono" style="font-size:0.74rem; color:var(--ink-muted); margin-bottom:8px;">Depth: ${hrFeedback.breakdown.depth}/25 · Relevance: ${hrFeedback.breakdown.relevance}/30 · STAR/Ownership: ${hrFeedback.breakdown.structure}/25 · Impact: ${hrFeedback.breakdown.impact}/20</div>`
          : ''
      }
      <p style="font-size:0.88rem; color:var(--ink-muted); margin:0;">${esc(hrFeedback.note)}</p>
    `;
  }

  /* ---------------- PAGE: HR ROUND ---------------- */
  function renderHRRound() {
    const allQs = D.interviewSuite.hrQuestions;
    const questions = allQs.filter((q) => hrSectorFilter === 'All' || q.sector === hrSectorFilter);
    const current = questions.find((q) => q.id === activeHrId) || questions[0] || allQs[0];

    return `
      <div class="view-header">
        <div>
          <span class="pill pill-accent">Behavioral &amp; Cultural Fit</span>
          <h1 style="margin-top:8px;">HR Interview Practice</h1>
          <p>Filter by field, speak out loud with your mic or type concise STAR answers, and get instant feedback.</p>
        </div>
      </div>

      ${renderSubNav('interview-hr')}
      ${_renderRoundProctorBar('interview-hr', 'HR Interview')}

      <div class="tab-strip">
        ${['All', 'General', 'Tech', 'Banking', 'Dance & Arts', 'Sports']
          .map((sec) => {
            const cnt = sec === 'All' ? allQs.length : allQs.filter((q) => q.sector === sec).length;
            return `<button class="tab-btn ${hrSectorFilter === sec ? 'active' : ''}" onclick="AMPRIORA_INTERVIEW.setHrSector('${esc(sec)}')">${esc(sec)} (${cnt})</button>`;
          })
          .join('')}
      </div>

      <div class="bento-asymmetric">
        <div class="card" style="display:flex; flex-direction:column; gap:16px;">
          <div>
            <label class="field-label">Select HR Question (${questions.length} available)</label>
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              ${questions
                .map(
                  (q, idx) => `
                <button class="btn btn-sm ${q.id === current.id ? 'btn-primary' : 'btn-outline'}"
                  title="${esc(q.q)}"
                  onclick="AMPRIORA_INTERVIEW.selectHr('${q.id}')">Q${idx + 1}</button>
              `
                )
                .join('')}
            </div>
          </div>

          <div style="padding:18px; border-radius:14px; background:var(--bg-subtle); border:1px solid var(--border);">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:6px;">
              <span class="mono" style="font-size:0.74rem; color:var(--accent); font-weight:700;">FRAMEWORK: ${esc(current.focus)}</span>
              <span class="pill" style="font-size:0.7rem;">${esc(current.sector || 'General')}</span>
            </div>
            <h2 style="font-size:1.3rem;">${esc(current.q)}</h2>
          </div>

          <div>
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px; gap:8px; flex-wrap:wrap;">
              <label class="field-label" style="margin-bottom:0;">Your Response</label>
              <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
                ${
                  activeVoiceTarget === 'hr'
                    ? `<span class="studio-wave" aria-label="Voice listening"><span class="studio-wave-bar"></span><span class="studio-wave-bar"></span><span class="studio-wave-bar"></span><span class="studio-wave-bar"></span><span class="studio-wave-bar"></span></span>`
                    : ''
                }
                <button type="button" class="btn btn-ghost btn-sm" id="hr-clear-btn" onclick="AMPRIORA_INTERVIEW.clearHrAnswer()">Clear</button>
                <button type="button" class="btn btn-sm ${activeVoiceTarget === 'hr' ? 'btn-coral' : 'btn-outline'}" onclick="AMPRIORA_INTERVIEW.toggleInterviewVoice('hr')">
                  ${activeVoiceTarget === 'hr' ? '⏹ Stop Mic' : '🎙 Speak Answer'}
                </button>
              </div>
            </div>
            ${(() => {
              const star = _analyzeStarSignals(hrAnswer);
              return `
              <div class="star-live-row" id="star-live-row" aria-label="Live STAR structure detector">
                <span class="star-pill ${star.s ? 'is-lit' : ''}" id="star-pill-s">S · Situation</span>
                <span class="star-pill ${star.t ? 'is-lit' : ''}" id="star-pill-t">T · Task</span>
                <span class="star-pill ${star.a ? 'is-lit' : ''}" id="star-pill-a">A · Action</span>
                <span class="star-pill ${star.r ? 'is-lit' : ''}" id="star-pill-r">R · Result / Metric</span>
              </div>`;
            })()}
            <textarea class="textarea" rows="5" id="hr-answer-box" placeholder="Draft or speak your response using Present → Past → Future or STAR..."
              oninput="AMPRIORA_INTERVIEW.setHrAnswer(this.value)">${esc(hrAnswer)}</textarea>
          </div>

          <div style="display:flex; gap:10px; flex-wrap:wrap; justify-content:flex-end;">
            <button class="btn btn-primary" onclick="AMPRIORA_INTERVIEW.evaluateHr()">
              Evaluate HR Response →
            </button>
          </div>
        </div>

        <div class="card" style="display:flex; flex-direction:column; gap:16px;">
          <div>
            <h3 style="font-size:1.12rem; margin-bottom:10px;">Interviewer Checklist</h3>
            <ul style="margin:0; padding-left:18px; font-size:0.88rem; color:var(--ink-muted); display:flex; flex-direction:column; gap:8px;">
              ${current.tips.map((t) => `<li>${esc(t)}</li>`).join('')}
            </ul>
          </div>

          <div style="padding-top:16px; border-top:1px solid var(--border);">
            <h3 style="font-size:1.12rem; margin-bottom:10px;">AI HR Evaluation</h3>
            <div id="hr-feedback-box">${_renderHrFeedbackInner()}</div>
          </div>
        </div>
      </div>
    `;
  }

  /* ---------------- PAGE: GROUP DISCUSSION (GD) ---------------- */
  function renderGDRound() {
    const allTopics = D.interviewSuite.gdTopics;
    const topics = allTopics.filter((t) => gdSectorFilter === 'All' || (t.sector || 'Tech') === gdSectorFilter);
    const topic = topics.find((t) => t.id === activeGdId) || topics[0] || allTopics[0];

    return `
      <div class="view-header">
        <div>
          <span class="pill pill-lime">Peer Discussion &amp; Leadership</span>
          <h1 style="margin-top:8px;">Group Discussion Practice</h1>
          <p>Choose a Tech or Non-Tech discussion topic, read peer viewpoints, and speak or write your response.</p>
        </div>
      </div>

      ${renderSubNav('interview-gd')}
      ${_renderRoundProctorBar('interview-gd', 'Group Discussion (GD)')}

      <div class="tab-strip">
        ${['All', 'Tech', 'Banking', 'Dance & Arts', 'Sports']
          .map((sec) => {
            const cnt = sec === 'All' ? allTopics.length : allTopics.filter((t) => (t.sector || 'Tech') === sec).length;
            return `<button class="tab-btn ${gdSectorFilter === sec ? 'active' : ''}" onclick="AMPRIORA_INTERVIEW.setGdSector('${esc(sec)}')">${esc(sec)} (${cnt})</button>`;
          })
          .join('')}
      </div>

      <div class="grid-3" style="margin-bottom:22px;">
        ${topics
          .map(
            (t) => `
          <button class="card card-interactive" onclick="AMPRIORA_INTERVIEW.selectGd('${t.id}')"
            style="text-align:left; cursor:pointer; padding:20px; border-width:${t.id === topic.id ? '2px' : '1px'}; border-color:${t.id === topic.id ? 'var(--accent)' : 'var(--border)'};">
            <div style="display:flex; gap:6px; flex-wrap:wrap; margin-bottom:8px;">
              <span class="pill pill-lime">${esc(t.sector || 'Tech')}</span>
              <span class="pill pill-accent">${esc(t.category)}</span>
            </div>
            <div style="font-weight:700; font-size:0.96rem;">${esc(t.title)}</div>
          </button>
        `
          )
          .join('')}
      </div>

      <div class="bento-asymmetric">
        <div class="card" style="display:flex; flex-direction:column; gap:16px;">
          <div>
            <span class="mono pill">${esc(topic.duration)}</span>
            <h2 style="font-size:1.35rem; margin-top:8px;">${esc(topic.title)}</h2>
            <p style="font-size:0.9rem; color:var(--ink-muted); margin-top:6px;">${esc(topic.brief)}</p>
          </div>

          <div>
            <label class="field-label">Peer Statements in Room</label>
            <div style="display:flex; flex-direction:column; gap:10px;">
              ${topic.peers
                .map(
                  (pr) => `
                <div style="padding:12px 14px; border-radius:12px; background:var(--bg-subtle); border:1px solid var(--border);">
                  <div style="display:flex; justify-content:space-between; font-size:0.82rem; margin-bottom:4px;">
                    <strong>${esc(pr.name)}</strong>
                    <span class="pill">${esc(pr.stance)}</span>
                  </div>
                  <div style="font-size:0.87rem; color:var(--ink-muted);">“${esc(pr.point)}”</div>
                </div>
              `
                )
                .join('')}
            </div>
          </div>

          <div class="grid-2" style="gap:14px;">
            <div>
              <label class="field-label">Your Role / Stance</label>
              <select class="select" id="gd-stance" onchange="AMPRIORA_INTERVIEW.setGdStance(this.value)">
                ${['For Motion', 'Balanced Moderator', 'Constructive Counter']
                  .map((s) => `<option ${gdStance === s ? 'selected' : ''}>${s}</option>`)
                  .join('')}
              </select>
            </div>
            <div style="display:flex; align-items:flex-end; gap:8px;">
              <button class="btn btn-outline btn-sm" style="flex:1;" onclick="AMPRIORA_INTERVIEW.loadGdSample()">Load Strong GD Entry</button>
            </div>
          </div>

          <div>
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
              <label class="field-label" style="margin-bottom:0;">Your GD Turn (Opening / Rebuttal)</label>
              <button type="button" class="btn btn-sm ${activeVoiceTarget === 'gd' ? 'btn-coral' : 'btn-outline'}" onclick="AMPRIORA_INTERVIEW.toggleInterviewVoice('gd')">
                ${activeVoiceTarget === 'gd' ? '⏹ Stop Mic' : '🎙 Speak GD Turn'}
              </button>
            </div>
            <textarea class="textarea" rows="4" id="gd-input" placeholder="Acknowledge a peer's point by name, present one clear data/logic point, and summarize..."
              oninput="AMPRIORA_INTERVIEW.setGdText(this.value)">${esc(gdContribution)}</textarea>
          </div>

          <button class="btn btn-primary" onclick="AMPRIORA_INTERVIEW.evaluateGd()">
            Submit GD Contribution &amp; Get Panel Score →
          </button>
        </div>

        <div class="card" style="display:flex; flex-direction:column; gap:16px;">
          <h3 style="font-size:1.15rem;">GD Moderator Rubric</h3>
          <div style="display:flex; flex-direction:column; gap:10px; font-size:0.86rem; color:var(--ink-muted);">
            <div style="padding:12px; border-radius:12px; background:var(--bg-subtle);"><strong>1. Active Listening:</strong> Reference a peer’s point politely before adding yours.</div>
            <div style="padding:12px; border-radius:12px; background:var(--bg-subtle);"><strong>2. Structured Logic:</strong> Give 1 clear example or metric instead of vague opinions.</div>
            <div style="padding:12px; border-radius:12px; background:var(--bg-subtle);"><strong>3. Consensus Building:</strong> Keep tone calm and invite quieter voices in.</div>
          </div>

          <div style="padding-top:16px; border-top:1px solid var(--border);">
            <h3 style="font-size:1.12rem; margin-bottom:10px;">Panel Evaluation</h3>
            ${
              gdFeedback
                ? `
              <div style="display:flex; align-items:baseline; gap:12px; margin-bottom:10px;">
                <span class="stat-value gradient-text">${gdFeedback.score}/100</span>
                <span class="pill pill-emerald">+55 XP · GD Verified Practice</span>
              </div>
              <p style="font-size:0.88rem; color:var(--ink-muted);">${esc(gdFeedback.note)}</p>
            `
                : `<p style="font-size:0.88rem; color:var(--ink-muted);">Submit your spoken or written GD turn to receive feedback on structure, diplomacy, and leadership presence.</p>`
            }
          </div>
        </div>
      </div>
    `;
  }

  /* ---------------- PAGE: ROUND 04 DOMAIN & TECHNICAL VIVA ---------------- */
  function _getVisibleTechQuestions() {
    const baseQs = D.interviewSuite.techQuestions || [];
    if (techSectorFilter === 'AI Generated' && techAiQuestions.length) {
      return techAiQuestions;
    }
    const pool = techAiQuestions.length && techPositionFilter === 'AI Custom'
      ? techAiQuestions
      : baseQs;
    const filtered = pool.filter((q) => {
      const secOk = techSectorFilter === 'All' || techSectorFilter === 'AI Generated' || q.sector === techSectorFilter;
      const posOk = techPositionFilter === 'All' || techPositionFilter === 'AI Custom' || q.position === techPositionFilter;
      return secOk && posOk;
    });
    return filtered.length ? filtered : pool;
  }

  function _renderTechFeedbackInner() {
    if (!techFeedback) {
      return `<p style="font-size:0.88rem; color:var(--ink-muted);">Submit your technical explanation to score concept coverage, reasoning depth, and evidence.</p>`;
    }
    const pillClass = techFeedback.score === 0 ? 'pill' : techFeedback.score >= 75 ? 'pill-emerald' : techFeedback.score >= 45 ? 'pill-amber' : 'pill-coral';
    const badgeTxt = techFeedback.score === 0
      ? '0% · Cleared'
      : `${techFeedback.matchedCount}/${techFeedback.totalKw} Key Concepts Hit`;
    return `
      <div style="display:flex; align-items:baseline; gap:12px; margin-bottom:8px; flex-wrap:wrap;">
        <span class="stat-value gradient-text">${techFeedback.score}%</span>
        <span class="mono" style="font-size:0.8rem; color:var(--ink-muted);">(${techFeedback.score}/100)</span>
        <span class="pill ${pillClass}">${badgeTxt}</span>
      </div>
      ${
        techFeedback.breakdown
          ? `<div class="mono" style="font-size:0.74rem; color:var(--ink-muted); margin-bottom:8px;">Concepts: ${techFeedback.breakdown.concepts}/40 · Depth: ${techFeedback.breakdown.depth}/25 · Reasoning: ${techFeedback.breakdown.reasoning}/20 · Evidence: ${techFeedback.breakdown.evidence}/15</div>`
          : ''
      }
      <p style="font-size:0.88rem; color:var(--ink-muted); margin:0;">${esc(techFeedback.note)}</p>
    `;
  }

  function renderTechVivaRound() {
    const baseQs = D.interviewSuite.techQuestions || [];
    const comp = S.getDreamCompany();
    const defaultPos = !comp.isPlaceholder && comp.role ? comp.role.split('(')[0].trim() : '';
    const activePosInput = techCustomPosition || defaultPos;

    const sectorPool = techSectorFilter === 'All' || techSectorFilter === 'AI Generated'
      ? baseQs
      : baseQs.filter((q) => q.sector === techSectorFilter);
    const availablePositions = [...new Set(sectorPool.map((q) => q.position).filter(Boolean))];

    const questions = _getVisibleTechQuestions();
    const current = questions.find((q) => q.id === activeTechId) || questions[0] || baseQs[0];

    const curIdx = Math.max(0, questions.findIndex((q) => q.id === current.id));
    const prevQ = curIdx > 0 ? questions[curIdx - 1] : null;
    const nextQ = curIdx + 1 < questions.length ? questions[curIdx + 1] : null;

    return `
      <div class="view-header" style="margin-bottom:14px;">
        <div>
          <span class="pill pill-lime">Round 04 · Technical &amp; Role Questions</span>
          <h1 style="margin-top:8px;">Technical &amp; Role Q&amp;A</h1>
          <p>Filter by field or job role, practice step-by-step answers by voice or text, or generate custom AI questions.</p>
        </div>
      </div>

      ${renderSubNav('interview-tech')}
      ${_renderRoundProctorBar('interview-tech', 'Technical & Role Q&A')}

      <div class="card" style="margin-bottom:16px; padding:14px 16px; display:flex; flex-direction:column; gap:12px;">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
          <div class="tab-strip" style="margin-bottom:0;">
            ${['All', 'Tech', 'Banking', 'Dance & Arts', 'Sports']
              .map((sec) => {
                const cnt = sec === 'All' ? baseQs.length : baseQs.filter((q) => q.sector === sec).length;
                return `<button class="tab-btn ${techSectorFilter === sec ? 'active' : ''}" onclick="AMPRIORA_INTERVIEW.setTechSector('${esc(sec)}')">${esc(sec)} (${cnt})</button>`;
              })
              .join('')}
            ${
              techAiQuestions.length
                ? `<button class="tab-btn ${techSectorFilter === 'AI Generated' ? 'active' : ''}" onclick="AMPRIORA_INTERVIEW.setTechSector('AI Generated')">✨ AI Position (${techAiQuestions.length})</button>`
                : ''
            }
          </div>
          <select class="select" id="tech-pos-select" aria-label="Filter by Position" style="width:auto; min-width:210px; max-width:260px; padding:7px 11px;" onchange="AMPRIORA_INTERVIEW.setTechPosition(this.value)">
            <option value="All" ${techPositionFilter === 'All' ? 'selected' : ''}>All Positions (${sectorPool.length})</option>
            ${availablePositions
              .map((pos) => `<option value="${esc(pos)}" ${techPositionFilter === pos ? 'selected' : ''}>${esc(pos)}</option>`)
              .join('')}
          </select>
        </div>

        <div style="display:flex; flex-wrap:wrap; gap:8px; align-items:center; padding-top:10px; border-top:1px solid var(--border);">
          <span class="mono" style="font-size:0.72rem; color:var(--ink-faint); font-weight:700;">AI GENERATOR</span>
          <input class="input" id="tech-custom-pos" style="flex:1 1 220px; padding:7px 11px;" value="${esc(activePosInput)}" placeholder="Custom target role (e.g. Data Analyst, CA Audit, Frontend React)…"
            oninput="AMPRIORA_INTERVIEW.setTechCustomPos(this.value)" />
          <button type="button" class="btn btn-lime btn-sm" id="tech-ai-gen-btn" ${techAiLoading ? 'disabled' : ''} onclick="AMPRIORA_INTERVIEW.generateTechAiQuestions()">
            ${techAiLoading ? 'Generating…' : '✨ Generate AI Questions'}
          </button>
          ${
            techAiQuestions.length
              ? `<button type="button" class="btn btn-ghost btn-sm" onclick="AMPRIORA_INTERVIEW.clearTechAiQuestions()">Clear AI</button>`
              : ''
          }
          ${
            techAiMeta
              ? `<span style="font-size:0.75rem; color:var(--ink-muted); margin-left:auto;">
                  <strong>${esc(techAiMeta.position)}</strong> (${esc(techAiMeta.sector_detected)}) · <span class="mono">${esc(techAiMeta.provider_used)}</span>
                </span>`
              : ''
          }
        </div>
      </div>

      <div class="bento-asymmetric">
        <div class="card" style="display:flex; flex-direction:column; gap:14px;">
          <div>
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:8px;">
              <label class="field-label" style="margin-bottom:0;">Scenario ${curIdx + 1} of ${questions.length}</label>
              <div style="display:flex; gap:6px; align-items:center;">
                <button type="button" class="btn btn-ghost btn-sm" style="padding:3px 9px; font-size:0.74rem;" ${prevQ ? '' : 'disabled'} onclick="${prevQ ? `AMPRIORA_INTERVIEW.selectTech('${prevQ.id}')` : ''}">← Prev</button>
                <button type="button" class="btn btn-ghost btn-sm" style="padding:3px 9px; font-size:0.74rem;" ${nextQ ? '' : 'disabled'} onclick="${nextQ ? `AMPRIORA_INTERVIEW.selectTech('${nextQ.id}')` : ''}">Next →</button>
              </div>
            </div>
            <div style="display:flex; gap:6px; flex-wrap:wrap;">
              ${questions
                .map(
                  (q, idx) => `
                <button class="btn btn-sm ${q.id === current.id ? 'btn-primary' : 'btn-outline'}" style="min-width:44px; padding:4px 10px; font-size:0.76rem;"
                  title="${esc(q.position || q.sector)} — ${esc(q.topic)}"
                  onclick="AMPRIORA_INTERVIEW.selectTech('${q.id}')">Q${idx + 1}</button>
              `
                )
                .join('')}
            </div>
          </div>

          <div style="padding:16px 18px; border-radius:14px; background:var(--bg-subtle); border:1px solid var(--border);">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:8px;">
              <span class="mono" style="font-size:0.74rem; color:var(--accent); font-weight:700;">${esc(current.topic)} · ${esc(current.focus)}</span>
              <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
                ${current.position ? `<span style="font-size:0.74rem; color:var(--ink-muted); font-weight:600;">${esc(current.position)}</span>` : ''}
                <span class="pill pill-lime" style="font-size:0.72rem;">${esc(current.sector)}</span>
              </div>
            </div>
            <h2 style="font-size:1.22rem; line-height:1.4;">${esc(current.q)}</h2>
          </div>

          <div>
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px; gap:8px; flex-wrap:wrap;">
              <label class="field-label" style="margin-bottom:0;">Your Technical / Domain Explanation</label>
              <div style="display:flex; gap:6px; align-items:center;">
                <button type="button" class="btn btn-ghost btn-sm" id="tech-clear-btn" onclick="AMPRIORA_INTERVIEW.clearTechAnswer()">Clear</button>
                <button type="button" class="btn btn-sm ${activeVoiceTarget === 'tech' ? 'btn-coral' : 'btn-outline'}" onclick="AMPRIORA_INTERVIEW.toggleInterviewVoice('tech')">
                  ${activeVoiceTarget === 'tech' ? '⏹ Stop Mic' : '🎙 Explain with Mic'}
                </button>
              </div>
            </div>
            <textarea class="textarea" rows="5" id="tech-viva-box" placeholder="Walk the interviewer through architecture, ratios, safety rules, or blocking logic step-by-step..."
              oninput="AMPRIORA_INTERVIEW.setTechAnswer(this.value)">${esc(techAnswer)}</textarea>
          </div>

          <div style="display:flex; gap:10px; flex-wrap:wrap; justify-content:flex-end;">
            <button class="btn btn-primary" onclick="AMPRIORA_INTERVIEW.evaluateTechViva()">
              Check My Answer →
            </button>
          </div>
        </div>

        <div class="card" style="display:flex; flex-direction:column; gap:14px;">
          <div>
            <h3 style="font-size:1.05rem; margin-bottom:8px;">Expected Key Concepts</h3>
            <div style="display:flex; gap:6px; flex-wrap:wrap; margin-bottom:10px;">
              ${(current.keywords || []).map((kw) => `<span class="mono pill" style="font-size:0.72rem;">${esc(kw)}</span>`).join('')}
            </div>
            <ul style="margin:0; padding-left:18px; font-size:0.84rem; color:var(--ink-muted); display:flex; flex-direction:column; gap:6px; line-height:1.45;">
              ${(current.tips || []).map((t) => `<li>${esc(t)}</li>`).join('')}
            </ul>
          </div>

          <div style="padding-top:14px; border-top:1px solid var(--border);">
            <h3 style="font-size:1.05rem; margin-bottom:8px;">Answer Evaluation</h3>
            <div id="tech-feedback-box">${_renderTechFeedbackInner()}</div>
          </div>
        </div>
      </div>
    `;
  }

  /* ---------------- PAGE: APTITUDE TEST (INDIABIX-STYLE) ---------------- */
  function getAptSections() {
    return D.interviewSuite.aptitudeSections || [];
  }

  function getFlatTopics() {
    const out = [];
    getAptSections().forEach((section) => {
      section.topics.forEach((topic) => {
        out.push({ section, topic });
      });
    });
    return out;
  }

  function getCurrentTopicEntry() {
    const flat = getFlatTopics();
    return (
      flat.find((e) => e.section.id === activeSectionId && e.topic.id === activeTopicId) ||
      flat[0]
    );
  }

  function renderAptTable(table) {
    if (!table) return '';
    return `
      <div class="card" style="padding:18px; margin-bottom:16px;">
        <div style="font-size:0.85rem; font-weight:700; margin-bottom:10px;">${esc(table.caption)}</div>
        <div class="bix-table-wrap">
          <table class="bix-table">
            <thead>
              <tr>${table.headers.map((h) => `<th>${esc(h)}</th>`).join('')}</tr>
            </thead>
            <tbody>
              ${table.rows.map((row) => `<tr>${row.map((cell) => `<td>${esc(cell)}</td>`).join('')}</tr>`).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderAptDirectory() {
    const sections = getAptSections();
    const query = aptSearch.trim().toLowerCase();
    const totalTopics = sections.reduce((s, sec) => s + sec.topics.length, 0);
    const totalQuestions = sections.reduce(
      (s, sec) => s + sec.topics.reduce((ts, t) => ts + t.questions.length, 0),
      0
    );

    const filteredSections = sections
      .map((sec) => {
        if (!query) return sec;
        const secMatches = sec.title.toLowerCase().includes(query) || sec.description.toLowerCase().includes(query);
        const matchingTopics = sec.topics.filter((t) => t.title.toLowerCase().includes(query));
        if (secMatches) return sec;
        if (matchingTopics.length) return { ...sec, topics: matchingTopics };
        return null;
      })
      .filter(Boolean);

    return `
      <div class="bix-topbar">
        <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
          <span class="pill pill-emerald">${sections.length} Sections</span>
          <span class="pill pill-accent">${totalTopics} Topics</span>
          <span class="pill">${totalQuestions} Practice Qs</span>
        </div>
        <div style="display:flex; gap:10px; align-items:center; flex-wrap:wrap; flex:1; justify-content:flex-end; min-width:240px;">
          <input class="input" id="bix-topic-search" type="search" value="${esc(aptSearch)}"
            placeholder="Search topics (e.g., Trains, Probability, SQL, Series)..."
            style="max-width:340px; padding:8px 12px;"
            oninput="AMPRIORA_INTERVIEW.setAptSearch(this.value, this.selectionStart)" />
          <button class="btn btn-primary btn-sm" onclick="AMPRIORA_INTERVIEW.startAptTest('mixed')">
            Start Mixed Mock Test (${D.interviewSuite.aptitudeQuestions.length} Qs) →
          </button>
        </div>
      </div>

      ${
        filteredSections.length
          ? `
        <div class="bix-dir-grid">
          ${filteredSections
            .map(
              (sec) => `
            <div class="bix-section-card">
              <div class="bix-section-head">
                <div style="display:flex; align-items:center; gap:12px;">
                  <div class="bix-section-icon" style="background:${esc(sec.accent)};">${esc(sec.icon)}</div>
                  <div>
                    <h2 style="font-size:1.08rem;">${esc(sec.title)}</h2>
                    <div style="font-size:0.78rem; color:var(--ink-muted);">${esc(sec.description)}</div>
                  </div>
                </div>
                <button class="btn btn-outline btn-sm" onclick="AMPRIORA_INTERVIEW.startAptTest('section', '${sec.id}')">
                  Section Test
                </button>
              </div>
              <div class="bix-topic-list">
                ${sec.topics
                  .map((topic) => {
                    const attempted = topic.questions.filter((q) => practicePicks[q.id] !== undefined).length;
                    const correct = topic.questions.filter((q) => practicePicks[q.id] === q.ans).length;
                    return `
                    <button class="bix-topic-link" onclick="AMPRIORA_INTERVIEW.openAptTopic('${sec.id}', '${topic.id}')">
                      <span>▸ ${esc(topic.title)}</span>
                      <span style="display:flex; align-items:center; gap:6px;">
                        ${
                          attempted > 0
                            ? `<span class="pill pill-emerald">${correct}/${topic.questions.length}</span>`
                            : `<span class="pill">${topic.questions.length} Qs</span>`
                        }
                      </span>
                    </button>
                  `;
                  })
                  .join('')}
              </div>
            </div>
          `
            )
            .join('')}
        </div>
      `
          : `
        <div class="card" style="text-align:center; padding:36px;">
          <h3 style="margin-bottom:6px;">No matching aptitude topics found</h3>
          <p style="font-size:0.88rem; color:var(--ink-muted); margin-bottom:14px;">Try searching for "Trains", "Work", "Series", "Grammar", or "SQL".</p>
          <button class="btn btn-outline btn-sm" onclick="AMPRIORA_INTERVIEW.setAptSearch('')">Clear Search</button>
        </div>
      `
      }
    `;
  }

  function renderAptPractice() {
    const sections = getAptSections();
    const flat = getFlatTopics();
    const entry = getCurrentTopicEntry();
    if (!entry) return renderAptDirectory();

    const { section, topic } = entry;
    const topicQuestions = _getPracticeQuestions(topic);
    const flatIndex = flat.findIndex((e) => e.section.id === section.id && e.topic.id === topic.id);
    const prevEntry = flatIndex > 0 ? flat[flatIndex - 1] : null;
    const nextEntry = flatIndex < flat.length - 1 ? flat[flatIndex + 1] : null;

    const isTopicDone = Boolean(practiceSubmitted[topic.id]);
    const answeredInTopic = topicQuestions.filter((q) => practicePicks[q.id] !== undefined).length;
    const correctInTopic = isTopicDone ? topicQuestions.filter((q) => practicePicks[q.id] === q.ans).length : 0;

    return `
      <div class="bix-topbar">
        <div class="bix-breadcrumb">
          <button class="bix-crumb-btn" onclick="AMPRIORA_INTERVIEW.setAptMode('directory')">All Sections</button>
          <span>›</span>
          <span>${esc(section.title)}</span>
          <span>›</span>
          <strong style="color:var(--ink);">${esc(topic.title)}</strong>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <button class="btn btn-outline btn-sm" onclick="AMPRIORA_INTERVIEW.setAptMode('directory')">← Directory</button>
          <button class="btn btn-outline btn-sm" onclick="AMPRIORA_INTERVIEW.resetTopicPractice('${topic.id}')">Reset Shuffled Set</button>
          <button class="btn btn-primary btn-sm" onclick="AMPRIORA_INTERVIEW.startAptTest('topic', '${topic.id}')">Start Proctored Topic Exam →</button>
        </div>
      </div>

      <div class="proctor-shield-banner">
        <span><strong>Integrity Mode Active:</strong> Instant answer reveal is disabled. Options are shuffled per attempt; submit your answers to check your score or launch the Fullscreen Proctored Exam.</span>
        <span class="pill pill-emerald">● Shuffled · Answer Key Hidden</span>
      </div>

      <div class="bix-workspace-grid amp-exam-surface" oncopy="return false;" oncontextmenu="return false;">
        <aside class="bix-sidebar">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px; padding:0 6px;">
            <strong style="font-size:0.86rem;">Sections &amp; Topics</strong>
            <span class="pill">${flat.length}</span>
          </div>
          ${sections
            .map(
              (sec) => `
            <div class="bix-side-group">
              <div class="bix-side-title">${esc(sec.icon)} ${esc(sec.title)}</div>
              ${sec.topics
                .map((t) => {
                  const isActive = t.id === topic.id && sec.id === section.id;
                  return `
                  <button class="bix-side-item ${isActive ? 'active' : ''}"
                    onclick="AMPRIORA_INTERVIEW.openAptTopic('${sec.id}', '${t.id}')">
                    <span>${esc(t.title)}</span>
                    <span class="mono" style="font-size:0.72rem; opacity:0.75;">${t.questions.length}</span>
                  </button>
                `;
                })
                .join('')}
            </div>
          `
            )
            .join('')}
        </aside>

        <div style="display:flex; flex-direction:column; gap:16px;">
          <div class="card" style="padding:20px;">
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
              <div>
                <span class="pill pill-accent">${esc(section.title)}</span>
                <h2 style="font-size:1.38rem; margin-top:6px;">${esc(topic.title)}</h2>
              </div>
              <div style="display:flex; align-items:center; gap:8px;">
                <span class="pill ${isTopicDone ? 'pill-emerald' : answeredInTopic === topicQuestions.length ? 'pill-accent' : ''}">
                  ${isTopicDone ? `Submitted: ${correctInTopic}/${topicQuestions.length} (${Math.round((correctInTopic / topicQuestions.length) * 100)}%)` : `Answered: ${answeredInTopic}/${topicQuestions.length}`}
                </span>
                ${
                  topic.formulas?.length && !isTopicDone
                    ? `<button class="btn btn-outline btn-sm" onclick="AMPRIORA_INTERVIEW.toggleTopicFormulas()">
                        ${showTopicFormulas ? 'Hide Formulas' : 'Important Formulas'}
                      </button>`
                    : ''
                }
              </div>
            </div>

            ${
              showTopicFormulas && topic.formulas?.length && !isTopicDone
                ? `
              <div style="margin-top:14px; padding:12px 14px; border-radius:12px; background:var(--bg-subtle); border:1px solid var(--border); font-size:0.83rem;">
                <strong style="display:block; margin-bottom:6px; color:var(--accent);">Important Formulas &amp; Shortcuts</strong>
                <ul style="margin:0; padding-left:18px; color:var(--ink-muted); display:flex; flex-direction:column; gap:4px;">
                  ${topic.formulas.map((f) => `<li>${esc(f)}</li>`).join('')}
                </ul>
              </div>
            `
                : ''
            }
          </div>

          ${renderAptTable(topic.table)}

          ${topicQuestions
            .map((q, idx) => {
              const picked = practicePicks[q.id];
              const hasPicked = picked !== undefined;
              const showPad = Boolean(practiceWorkspace[q.id]);
              const padVal = practiceNotes[q.id] || '';
              return `
              <div class="bix-q-card">
                <div class="bix-q-stem">
                  <span class="bix-q-num">Q${idx + 1}</span>
                  <div>${esc(q.q)}</div>
                </div>

                <div class="bix-opt-grid">
                  ${q.opts
                    .map((opt, optIdx) => {
                      let cls = 'bix-opt-btn';
                      if (isTopicDone) {
                        if (optIdx === picked) {
                          cls += picked === q.ans ? ' is-correct' : ' is-wrong';
                        }
                      } else if (picked === optIdx) {
                        cls += ' selected';
                      }
                      return `
                      <button class="${cls}" ${isTopicDone ? 'disabled' : ''} onclick="AMPRIORA_INTERVIEW.pickPracticeOpt('${q.id}', ${optIdx}, '${topic.id}')">
                        <span class="mono" style="font-weight:700; opacity:0.7;">${String.fromCharCode(65 + optIdx)}.</span>
                        <span>${esc(opt)}</span>
                      </button>
                    `;
                    })
                    .join('')}
                </div>

                <div class="bix-action-bar">
                  <button class="btn btn-ghost btn-sm" onclick="AMPRIORA_INTERVIEW.togglePracticeWorkspace('${q.id}')">
                    ${showPad ? 'Hide Scratchpad' : 'Scratchpad'}
                  </button>
                  ${
                    isTopicDone && hasPicked
                      ? `<span class="pill ${picked === q.ans ? 'pill-emerald' : 'pill-coral'}" style="margin-left:auto;">
                          ${picked === q.ans ? 'Correct ✓' : 'Incorrect ✕'}
                        </span>`
                      : hasPicked
                      ? `<span class="pill pill-accent" style="margin-left:auto;">Selected: ${String.fromCharCode(65 + picked)}</span>`
                      : ''
                  }
                </div>

                ${
                  showPad
                    ? `
                  <div class="bix-rough-pad">
                    <label class="field-label" style="margin-bottom:4px;">Rough Calculation Scratchpad</label>
                    <textarea class="textarea bix-rough-note" rows="3" placeholder="Jot down rough steps, ratios, or elimination notes..."
                      oninput="AMPRIORA_INTERVIEW.setPracticeNote('${q.id}', this.value)">${esc(padVal)}</textarea>
                  </div>
                `
                    : ''
                }
              </div>
            `;
            })
            .join('')}

          <div class="card" style="padding:18px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
            <div style="display:flex; gap:8px;">
              <button class="btn btn-outline btn-sm" ${!prevEntry ? 'disabled' : ''}
                onclick="${prevEntry ? `AMPRIORA_INTERVIEW.openAptTopic('${prevEntry.section.id}', '${prevEntry.topic.id}')` : ''}">
                ← ${prevEntry ? esc(prevEntry.topic.title) : 'Previous Topic'}
              </button>
            </div>
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              ${
                isTopicDone
                  ? `<button class="btn btn-outline btn-sm" onclick="AMPRIORA_INTERVIEW.resetTopicPractice('${topic.id}')">Retake (Reshuffle Questions)</button>`
                  : `<button class="btn btn-lime btn-sm" onclick="AMPRIORA_INTERVIEW.recordTopicPractice('${topic.id}')">Submit &amp; Score Topic (+50 XP)</button>`
              }
              <button class="btn btn-primary btn-sm" ${!nextEntry ? 'disabled' : ''}
                onclick="${nextEntry ? `AMPRIORA_INTERVIEW.openAptTopic('${nextEntry.section.id}', '${nextEntry.topic.id}')` : ''}">
                ${nextEntry ? `Next: ${esc(nextEntry.topic.title)} →` : 'Last Topic'}
              </button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderAptTestMode() {
    const qs = aptTestQuestions;
    const q = qs[aptIdx] || qs[0];

    let correctCount = 0;
    qs.forEach((item, i) => {
      if (aptAnswers[i] === item.ans) correctCount++;
    });
    const rawPct = Math.round((correctCount / qs.length) * 100);
    const disqualified = aptViolations >= 3 || Boolean(aptLockedReason);
    const scorePct = disqualified ? 0 : rawPct;

    return `
      <div class="bix-topbar">
        <div class="bix-breadcrumb">
          <button class="bix-crumb-btn" onclick="AMPRIORA_INTERVIEW.setAptMode('directory')">All Sections</button>
          <span>›</span>
          <strong style="color:var(--ink);">${esc(aptTestTitle)}</strong>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          ${aptSubmitted ? `<button class="btn btn-outline btn-sm" onclick="AMPRIORA_INTERVIEW.setAptMode('directory')">← Back to Sections</button>` : ''}
          ${aptSubmitted ? `<button class="btn btn-primary btn-sm" onclick="AMPRIORA_INTERVIEW.resetAptitude()">Retake Shuffled Exam</button>` : ''}
        </div>
      </div>

      ${
        aptSubmitted
          ? `
        <div class="card" style="margin-bottom:22px;">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:16px; margin-bottom:18px;">
            <div>
              <span class="pill ${disqualified ? 'pill-coral' : scorePct >= 60 ? 'pill-emerald' : 'pill-amber'}">
                ${disqualified ? '✕ PROCTOR LOCKED · SCORE VOIDED' : `Proctored Result · ${esc(aptTestTitle)}`}
              </span>
              <h2 style="font-size:1.75rem; margin-top:6px;">Score: ${scorePct}% (${disqualified ? 'Disqualified' : `${correctCount}/${qs.length} correct`})</h2>
              <p style="font-size:0.86rem; color:var(--ink-muted); margin-top:4px;">
                Security Warnings: <strong>${aptViolations}/5</strong>
                ${aptLockedReason ? ` · <span style="color:var(--coral); font-weight:600;">${esc(aptLockedReason)}</span>` : ''}
              </p>
            </div>
            <div style="display:flex; gap:8px;">
              <button class="btn btn-outline btn-sm" onclick="AMPRIORA_INTERVIEW.setAptMode('directory')">Browse Sections</button>
              <button class="btn btn-primary btn-sm" onclick="AMPRIORA_INTERVIEW.resetAptitude()">Retake Shuffled Test</button>
            </div>
          </div>
          <div style="display:flex; flex-direction:column; gap:10px;">
            ${qs
              .map((item, idx) => {
                const ok = !disqualified && aptAnswers[idx] === item.ans;
                return `
                <div style="padding:12px 14px; border-radius:12px; background:var(--bg-subtle); border:1px solid var(--border);">
                  <div style="display:flex; justify-content:space-between; margin-bottom:4px; gap:8px; flex-wrap:wrap;">
                    <strong style="color:${ok ? 'var(--emerald)' : 'var(--coral)'};">Q${idx + 1} (${esc(item.cat || aptTestTitle)}) — ${ok ? 'Correct ✓' : 'Incorrect ✕'}</strong>
                    <span class="mono pill" style="font-size:0.72rem;">Answer Key Protected</span>
                  </div>
                  <div style="font-size:0.85rem; color:var(--ink-muted);">${esc(item.q)}</div>
                </div>
              `;
              })
              .join('')}
          </div>
        </div>
      `
          : `
        <div class="proctor-bar ${aptViolations > 0 ? 'is-danger' : ''}" id="apt-proctor-bar">
          <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
            <span class="rec-dot"></span>
            <span>Proctored Aptitude · Live Cam + Mic + Gaze Guard (3 Warns) · Anti-Capture</span>
          </div>
          <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
            ${
              !aptIsFullscreen
                ? `<button type="button" class="btn btn-outline btn-sm" style="padding:4px 10px; font-size:0.74rem;" onclick="AMPRIORA_INTERVIEW.enterAptFullscreen()">Enter Fullscreen</button>`
                : `<span class="pill pill-emerald" style="font-size:0.72rem;">Fullscreen Active</span>`
            }
            <span id="apt-proctor-warn" style="font-weight:700;">Warnings: ${aptViolations}/5</span>
            <span class="mono" id="apt-test-clock" style="color:var(--lime); font-weight:700;">⏱ ${_formatClock(aptTimeLeft)}</span>
          </div>
        </div>
        ${renderAptTable(aptTestTable)}
        <div class="bento-asymmetric amp-exam-surface">
          <div class="card" style="display:flex; flex-direction:column; gap:18px;">
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
              <span class="pill pill-accent">${esc(q.cat || aptTestTitle)}</span>
              <span class="mono" style="font-size:0.82rem; color:var(--ink-muted);">Question ${aptIdx + 1} of ${qs.length}</span>
            </div>

            <h2 style="font-size:1.25rem; line-height:1.4;">${esc(q.q)}</h2>

            <div style="display:flex; flex-direction:column; gap:10px;">
              ${q.opts
                .map(
                  (opt, i) => `
                <button class="quiz-opt ${aptAnswers[aptIdx] === i ? 'selected' : ''}"
                  onclick="AMPRIORA_INTERVIEW.pickAptOpt(${i})">
                  <span class="mono" style="margin-right:8px; opacity:0.65;">${String.fromCharCode(65 + i)}.</span> ${esc(opt)}
                </button>
              `
                )
                .join('')}
            </div>

            <div style="display:flex; justify-content:space-between; padding-top:10px;">
              <button class="btn btn-outline btn-sm" ${aptIdx === 0 ? 'disabled' : ''} onclick="AMPRIORA_INTERVIEW.navApt(-1)">← Previous</button>
              ${
                aptIdx < qs.length - 1
                  ? `<button class="btn btn-primary btn-sm" onclick="AMPRIORA_INTERVIEW.navApt(1)">Next Question →</button>`
                  : `<button class="btn btn-lime btn-sm" onclick="AMPRIORA_INTERVIEW.submitAptitude()">Submit Test ✓</button>`
              }
            </div>
          </div>

          <div class="card" style="display:flex; flex-direction:column; gap:14px;">
            <h3 style="font-size:1.1rem;">Question Navigator</h3>
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              ${qs
                .map(
                  (item, i) => `
                <button class="btn btn-sm ${i === aptIdx ? 'btn-primary' : aptAnswers[i] !== null ? 'btn-lime' : 'btn-outline'}"
                  onclick="AMPRIORA_INTERVIEW.jumpApt(${i})">${i + 1}</button>
              `
                )
                .join('')}
            </div>
            <div style="font-size:0.85rem; color:var(--ink-muted); padding-top:10px; border-top:1px solid var(--border);">
              Answered: <strong>${aptAnswers.filter((a) => a !== null).length}</strong> / ${qs.length}
            </div>
            <button class="btn btn-primary" style="margin-top:auto;" onclick="AMPRIORA_INTERVIEW.submitAptitude()">Finish &amp; Check Score</button>
          </div>
        </div>
      `
      }
    `;
  }

  function renderAptitudeRound() {
    return `
      <div class="view-header">
        <div>
          <span class="pill pill-accent">Quantitative · Logical · Verbal · DI · Tech · Puzzles</span>
          <h1 style="margin-top:8px;">Aptitude Test &amp; Proctored Exam</h1>
          <p>Topic-wise shuffled aptitude sets (no answer peeks) or launch a Fullscreen Proctored Placement Test.</p>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <button class="btn btn-sm ${aptMode === 'directory' ? 'btn-primary' : 'btn-outline'}"
            onclick="AMPRIORA_INTERVIEW.setAptMode('directory')">Sections Directory</button>
          <button class="btn btn-sm ${aptMode === 'practice' ? 'btn-primary' : 'btn-outline'}"
            onclick="AMPRIORA_INTERVIEW.setAptMode('practice')">Topic Practice</button>
          <button class="btn btn-sm ${aptMode === 'test' ? 'btn-primary' : 'btn-outline'}"
            onclick="AMPRIORA_INTERVIEW.startAptTest('mixed')">Proctored Mock Exam</button>
        </div>
      </div>

      ${renderSubNav('interview-aptitude')}

      ${
        aptMode === 'directory'
          ? renderAptDirectory()
          : aptMode === 'practice'
            ? renderAptPractice()
            : renderAptTestMode()
      }
    `;
  }

  function _beginAptProctoredRun(rawQuestions, title, table, mediaStream = null) {
    _cleanupAptProctor();
    aptTestQuestions = S.shuffleExamQuestions(rawQuestions);
    aptTestTitle = title;
    aptTestTable = table;
    aptIdx = 0;
    aptAnswers = new Array(aptTestQuestions.length).fill(null);
    aptSubmitted = false;
    aptViolations = 0;
    aptLockedReason = '';
    aptIsFullscreen = false;
    aptMode = 'test';
    aptTimeLeft = Math.max(60, aptTestQuestions.length * 60);

    aptProctor = S.createProctorSession({
      examKey: 'aptitude',
      examTitle: title,
      mediaStream,
      monitorSpeech: true,
      faceMaxWarnings: 3,
      maxWarnings: 5,
      requireFullscreen: true,
      onViolation: (count) => {
        aptViolations = count;
        const warnEl = document.getElementById('apt-proctor-warn');
        if (warnEl) warnEl.textContent = `Warnings: ${count}/5`;
        const barEl = document.getElementById('apt-proctor-bar');
        if (barEl) barEl.classList.add('is-danger');
      },
      onFullscreenChange: (isFs) => {
        aptIsFullscreen = isFs;
        if (!aptSubmitted && aptMode === 'test') window.AMPRIORA_UI.render();
      },
      onAutoLock: (reason, count) => {
        aptViolations = count;
        _submitAptitudeInternal(false, reason);
      }
    });
    aptIsFullscreen = aptProctor.isFullscreen();

    aptClockTimer = setInterval(() => {
      if (aptSubmitted || aptMode !== 'test') {
        _clearAptTimer();
        return;
      }
      aptTimeLeft -= 1;
      const clockEl = document.getElementById('apt-test-clock');
      if (clockEl) clockEl.textContent = `⏱ ${_formatClock(aptTimeLeft)}`;
      if (aptTimeLeft <= 0) {
        _submitAptitudeInternal(true);
      }
    }, 1000);
    window.AMPRIORA_UI.render();
  }

  function _submitAptitudeInternal(autoExpired = false, lockReason = '') {
    _cleanupAptProctor();
    aptSubmitted = true;
    if (lockReason) {
      aptLockedReason = lockReason;
      S.setProctorCooldown('aptitude', 30);
    }
    const qs = aptTestQuestions;
    let c = 0;
    qs.forEach((item, i) => { if (aptAnswers[i] === item.ans) c++; });
    const rawPct = Math.round((c / qs.length) * 100);
    const disqualified = aptViolations >= 5 || Boolean(aptLockedReason);
    const pct = disqualified ? 0 : rawPct;
    if (!disqualified) {
      S.recordInterviewStat('aptitudeScore', pct, `Completed ${aptTestTitle} (${pct}%)`);
    } else {
      S.recordInterviewStat('aptitudeScore', 0, `Disqualified in ${aptTestTitle} (${aptViolations}/5 proctor warnings)`);
    }
    window.AMPRIORA_UI.toast(
      disqualified
        ? `Exam Locked (${aptViolations}/5 warnings): Score voided. Wait 30s before retaking.`
        : `${autoExpired ? 'Time up! ' : ''}${aptTestTitle} Submitted: ${pct}%!`
    );
    window.AMPRIORA_UI.render();
  }

  return {
    renderSubNav,
    renderHub,
    renderHRRound,
    renderGDRound,
    renderTechVivaRound,
    renderAptitudeRound,
    setHrSector: (sec) => { hrSectorFilter = sec; hrFeedback = null; window.AMPRIORA_UI.render(); },
    selectHr: (id) => { activeHrId = id; hrFeedback = null; window.AMPRIORA_UI.render(); },
    setHrAnswer: (v) => {
      hrAnswer = v;
      _syncStarPillsDom(v);
      if (!String(v || '').trim()) {
        hrFeedback = {
          score: 0,
          breakdown: { depth: 0, relevance: 0, structure: 0, impact: 0 },
          note: 'Answer cleared. Type or speak your response to evaluate again.'
        };
        if (S.get().interviewStats) {
          S.get().interviewStats.hrScore = 0;
          try { localStorage.setItem('ampriora_state_v3', JSON.stringify(S.get())); } catch (_) {}
        }
        const fbEl = document.getElementById('hr-feedback-box');
        if (fbEl) fbEl.innerHTML = _renderHrFeedbackInner();
      }
    },
    clearHrAnswer: () => {
      hrAnswer = '';
      const box = document.getElementById('hr-answer-box');
      if (box) box.value = '';
      hrFeedback = {
        score: 0,
        breakdown: { depth: 0, relevance: 0, structure: 0, impact: 0 },
        note: 'Answer cleared. Type or speak your response to evaluate again.'
      };
      if (S.get().interviewStats) {
        S.get().interviewStats.hrScore = 0;
        try { localStorage.setItem('ampriora_state_v3', JSON.stringify(S.get())); } catch (_) {}
      }
      window.AMPRIORA_UI.render();
    },
    evaluateHr: () => {
      if (typeof navigator !== 'undefined' && navigator.mediaDevices && (!roundProctor || roundProctorView !== 'interview-hr')) {
        _startRoundProctor('interview-hr', 'HR Interview', () => window.AMPRIORA_INTERVIEW.evaluateHr());
        return;
      }
      const text = (document.getElementById('hr-answer-box')?.value || hrAnswer || '').trim();
      hrAnswer = text;
      if (!text) {
        hrFeedback = {
          score: 0,
          breakdown: { depth: 0, relevance: 0, structure: 0, impact: 0 },
          note: 'No answer entered. Type or speak your response to evaluate.'
        };
        if (S.get().interviewStats) {
          S.get().interviewStats.hrScore = 0;
          try { localStorage.setItem('ampriora_state_v3', JSON.stringify(S.get())); } catch (_) {}
        }
        window.AMPRIORA_UI.render();
        window.AMPRIORA_UI.toast('Write or speak your HR answer first!');
        return;
      }

      const allQs = D.interviewSuite.hrQuestions || [];
      const questions = allQs.filter((q) => hrSectorFilter === 'All' || q.sector === hrSectorFilter);
      const current = questions.find((q) => q.id === activeHrId) || questions[0] || allQs[0] || { q: '', focus: '', tips: [], sample: '' };

      const words = text.toLowerCase().replace(/[^a-z0-9%+#\s]/g, ' ').split(/\s+/).filter(Boolean);
      const uniqueWords = new Set(words);
      const uniqueRatio = words.length ? uniqueWords.size / words.length : 0;
      const isRepetitive = words.length >= 6 && uniqueRatio < 0.45;

      // 1. Depth & Completeness (0-25)
      let depth = 0;
      if (isRepetitive) {
        depth = 3;
      } else if (words.length < 6) {
        depth = 3;
      } else if (words.length < 15) {
        depth = 7;
      } else if (words.length < 28) {
        depth = 14;
      } else if (words.length <= 135) {
        depth = 25;
      } else {
        depth = 20;
      }

      // 2. Question & Behavioral Focus Relevance (0-30) — checks question/tips intent + non-trivial vocabulary breadth (fair across all sectors)
      const stopWords = new Set(['about', 'your', 'with', 'that', 'this', 'from', 'have', 'what', 'when', 'where', 'which', 'would', 'could', 'should', 'they', 'them', 'their', 'there', 'into', 'over', 'most', 'more', 'very', 'just', 'like', 'some', 'make', 'made', 'time', 'work', 'team', 'tell', 'yourself', 'company', 'problems']);
      const refText = `${current.q || ''} ${current.focus || ''} ${(current.tips || []).join(' ')}`.toLowerCase();
      const refTerms = [...new Set(refText.replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter((w) => w.length >= 4 && !stopWords.has(w)))];
      const ansWordSet = new Set(words.filter((w) => w.length >= 4));
      const matchedTerms = refTerms.filter((t) => ansWordSet.has(t) || text.toLowerCase().includes(t));
      const behavioralSignals = /\b(role|company|team|project|internship|skill|skills|experience|goal|learn|learned|improve|improved|mistake|conflict|resolve|resolved|deadline|priority|prioritized|compliance|kyc|safety|injury|stage|rehearsal|client|users|system|performance|impact)\b/i.test(text);
      let relevance = 0;
      if (!isRepetitive && words.length >= 6) {
        const hitScore = refTerms.length ? Math.min(14, Math.round((matchedTerms.length / Math.min(4, refTerms.length)) * 14)) : 6;
        const vocabScore = Math.min(12, Math.round((Math.min(16, ansWordSet.size) / 16) * 12));
        const signalScore = behavioralSignals ? 4 : 0;
        relevance = Math.min(30, hitScore + vocabScore + signalScore);
      }

      // 3. Ownership & STAR Structure (0-25)
      const hasOwnership = /\b(i|my|myself)\b/i.test(text) && /\b(built|led|resolved|implemented|analyzed|coordinated|created|improved|audited|coached|choreographed|rehearsed|fixed|managed|prioritized|learned|changed|refused|communicated|designed|tested|owned|handled|solved|helped|delivered|reduced|increased|organized)\b/i.test(text);
      const hasConnectors = /\b(because|when|while|then|so|therefore|after|result|outcome|impact|ensured|instead|safeguard|process|plan|next|example|specifically|by)\b/i.test(text);
      let structure = 0;
      if (!isRepetitive && words.length >= 6) {
        if (hasOwnership) structure += 13;
        else if (/\b(i|my)\b/i.test(text)) structure += 5;
        if (hasConnectors) structure += 12;
      }

      // 4. Quantifiable Metrics / Specific Evidence (0-20)
      const hasMetrics = /\d+|%|\b(ms|seconds|minutes|hours|days|weeks|users|clients|files|requests|teams|lakhs|crores|first|second|third|zero)\b/i.test(text);
      const hasSpecificEvidence = /\b(project|internship|hackathon|sprint|production|database|audit|kyc|tournament|stage|rehearsal|feedback|review|test)\b/i.test(text);
      const impact = isRepetitive || words.length < 6 ? 0 : hasMetrics ? 20 : hasSpecificEvidence ? 10 : 0;

      const score = Math.min(98, Math.max(0, depth + relevance + structure + impact));

      const missingHints = [];
      if (words.length < 25) missingHints.push('expand beyond a one-liner (aim for 35–90 words)');
      if (!hasOwnership || !hasConnectors) missingHints.push('use STAR/ownership phrasing ("I fixed X when Y happened, resulting in Z")');
      if (!hasMetrics) missingHints.push('include at least 1 real number (%, users, timeframe, or volume)');
      if (relevance < 12) missingHints.push(`address the question focus (${current.focus || 'role fit'})`);

      let note = '';
      if (isRepetitive) {
        note = 'Too much repeated text detected — give a genuine STAR example in your own words.';
      } else if (score >= 78) {
        note = 'Strong, role-relevant STAR structure backed by clear ownership and concrete evidence.';
      } else if (score >= 45) {
        note = `Moderate answer (${words.length} words). To raise your score: ${missingHints.slice(0, 2).join('; ')}.`;
      } else {
        note = `Too brief or off-target (${words.length} words). Improve by: ${missingHints.join('; ')}.`;
      }

      hrFeedback = {
        score,
        breakdown: { depth, relevance, structure, impact },
        note
      };
      if (score >= 45) {
        S.recordInterviewStat('hrScore', score, `Completed HR Round Drill (${score}/100)`);
      } else if (S.get().interviewStats) {
        S.get().interviewStats.hrScore = score;
        try { localStorage.setItem('ampriora_state_v3', JSON.stringify(S.get())); } catch (_) {}
      }
      window.AMPRIORA_UI.render();
      window.AMPRIORA_UI.toast(`HR Evaluation: ${score}% (${score}/100)`);
    },
    setGdSector: (sec) => { gdSectorFilter = sec; gdFeedback = null; window.AMPRIORA_UI.render(); },
    selectGd: (id) => { activeGdId = id; gdFeedback = null; window.AMPRIORA_UI.render(); },
    setGdStance: (v) => { gdStance = v; },
    setGdText: (v) => { gdContribution = v; },
    loadGdSample: () => {
      gdContribution = 'Building on my peers’ points, balancing speed and structured verification gives teams sustainable performance. Using clear guardrails and measurable checkpoints ensures reliable delivery.';
      window.AMPRIORA_UI.render();
    },
    evaluateGd: () => {
      if (typeof navigator !== 'undefined' && navigator.mediaDevices && (!roundProctor || roundProctorView !== 'interview-gd')) {
        _startRoundProctor('interview-gd', 'Group Discussion (GD)', () => window.AMPRIORA_INTERVIEW.evaluateGd());
        return;
      }
      const text = (document.getElementById('gd-input')?.value || gdContribution || '').trim();
      if (text.length < 20) {
        window.AMPRIORA_UI.toast('Enter or speak your GD opening or rebuttal first!');
        return;
      }
      gdContribution = text;
      const polite = /agree|building on|respect|both|balance|however|point/i.test(text);
      const score = Math.min(96, Math.max(68, 72 + (text.split(/\s+/).length >= 25 ? 12 : 5) + (polite ? 10 : 0)));
      gdFeedback = {
        score,
        note: polite
          ? `Well-balanced ${gdStance} intervention—you acknowledged peer perspectives and stayed crisp.`
          : 'Clear argument! Try explicitly referencing a teammate’s point before pivoting to raise your leadership score.'
      };
      S.recordInterviewStat('gdScore', score, `Completed GD Simulation (${score}/100)`);
      window.AMPRIORA_UI.toast(`GD Panel Score: ${score}/100 (+55 XP)`);
    },
    setTechSector: (sec) => { techSectorFilter = sec; techPositionFilter = 'All'; techFeedback = null; window.AMPRIORA_UI.render(); },
    setTechPosition: (pos) => {
      techPositionFilter = pos || 'All';
      techFeedback = null;
      const list = _getVisibleTechQuestions();
      if (list.length) activeTechId = list[0].id;
      window.AMPRIORA_UI.render();
    },
    setTechCustomPos: (val) => { techCustomPosition = val; },
    clearTechAiQuestions: () => {
      techAiQuestions = [];
      techAiMeta = null;
      if (techSectorFilter === 'AI Generated') techSectorFilter = 'All';
      techPositionFilter = 'All';
      techFeedback = null;
      window.AMPRIORA_UI.render();
    },
    generateTechAiQuestions: async () => {
      if (techAiLoading) return;
      techAiLoading = true;
      window.AMPRIORA_UI.render();
      try {
        const comp = S.getDreamCompany();
        const cfg = S.get().resumeConfig || {};
        const fallbackPos = !comp.isPlaceholder && comp.role ? comp.role.split('(')[0].trim() : '';
        const chosenPos = (techCustomPosition || (techPositionFilter !== 'All' ? techPositionFilter : '') || fallbackPos).trim();
        const res = await S.generatePositionInterviewQuestions({
          position: chosenPos,
          company: comp.isPlaceholder ? '' : comp.company,
          sector: techSectorFilter === 'All' || techSectorFilter === 'AI Generated' ? 'Auto' : techSectorFilter,
          targetJD: cfg.targetJD || '',
          count: 5
        });
        if (res && Array.isArray(res.questions) && res.questions.length) {
          techAiQuestions = res.questions;
          techAiMeta = {
            position: res.position || chosenPos,
            sector_detected: res.sector_detected || 'Tech',
            provider_used: res.provider_used || 'ai'
          };
          techSectorFilter = 'AI Generated';
          activeTechId = techAiQuestions[0].id;
          techFeedback = null;
          window.AMPRIORA_UI.toast(`Generated ${techAiQuestions.length} technical questions for ${techAiMeta.position}!`);
        }
      } finally {
        techAiLoading = false;
        window.AMPRIORA_UI.render();
      }
    },
    selectTech: (id) => { activeTechId = id; techFeedback = null; window.AMPRIORA_UI.render(); },
    setTechAnswer: (v) => {
      techAnswer = v;
      if (!String(v || '').trim()) {
        techFeedback = {
          score: 0,
          matchedCount: 0,
          totalKw: 0,
          breakdown: { concepts: 0, depth: 0, reasoning: 0, evidence: 0 },
          note: 'Answer cleared. Type or speak your technical explanation to evaluate again.'
        };
        if (S.get().interviewStats) {
          S.get().interviewStats.techScore = 0;
          try { localStorage.setItem('ampriora_state_v3', JSON.stringify(S.get())); } catch (_) {}
        }
        const fbEl = document.getElementById('tech-feedback-box');
        if (fbEl) fbEl.innerHTML = _renderTechFeedbackInner();
      }
    },
    clearTechAnswer: () => {
      techAnswer = '';
      const box = document.getElementById('tech-viva-box');
      if (box) box.value = '';
      techFeedback = {
        score: 0,
        matchedCount: 0,
        totalKw: 0,
        breakdown: { concepts: 0, depth: 0, reasoning: 0, evidence: 0 },
        note: 'Answer cleared. Type or speak your technical explanation to evaluate again.'
      };
      if (S.get().interviewStats) {
        S.get().interviewStats.techScore = 0;
        try { localStorage.setItem('ampriora_state_v3', JSON.stringify(S.get())); } catch (_) {}
      }
      window.AMPRIORA_UI.render();
    },
    evaluateTechViva: () => {
      if (typeof navigator !== 'undefined' && navigator.mediaDevices && (!roundProctor || roundProctorView !== 'interview-tech')) {
        _startRoundProctor('interview-tech', 'Technical & Role Q&A', () => window.AMPRIORA_INTERVIEW.evaluateTechViva());
        return;
      }
      const questions = _getVisibleTechQuestions();
      const baseQs = D.interviewSuite.techQuestions || [];
      const current = questions.find((q) => q.id === activeTechId) || questions[0] || baseQs[0];
      const text = (document.getElementById('tech-viva-box')?.value || techAnswer || '').trim();
      techAnswer = text;
      if (!text) {
        techFeedback = {
          score: 0,
          matchedCount: 0,
          totalKw: (current?.keywords || []).length,
          breakdown: { concepts: 0, depth: 0, reasoning: 0, evidence: 0 },
          note: 'No explanation entered. Type or speak your answer to evaluate.'
        };
        if (S.get().interviewStats) {
          S.get().interviewStats.techScore = 0;
          try { localStorage.setItem('ampriora_state_v3', JSON.stringify(S.get())); } catch (_) {}
        }
        window.AMPRIORA_UI.render();
        window.AMPRIORA_UI.toast('Enter or speak your explanation first!');
        return;
      }

      const lower = text.toLowerCase();
      const words = lower.replace(/[^a-z0-9%+#\s]/g, ' ').split(/\s+/).filter(Boolean);
      const uniqueWords = new Set(words);
      const isRepetitive = words.length >= 6 && (uniqueWords.size / words.length) < 0.45;

      const kws = current?.keywords || [];
      const matched = isRepetitive ? [] : kws.filter((kw) => lower.includes(kw.toLowerCase()));
      const ratio = kws.length ? matched.length / kws.length : 0.5;

      let concepts = 0;
      if (!isRepetitive && words.length >= 5) {
        concepts = Math.min(40, Math.round(ratio * 40));
      }

      let depth = 0;
      if (isRepetitive || words.length < 6) depth = 3;
      else if (words.length < 15) depth = 8;
      else if (words.length < 28) depth = 15;
      else if (words.length <= 140) depth = 25;
      else depth = 20;

      const hasReasoning = /\b(because|instead|trade-off|therefore|first|then|verify|reconcile|monitor|fallback|prevent|reduce|ensure|before|after|risk|avoid|check|using|via)\b/i.test(text);
      const reasoning = isRepetitive || words.length < 6 ? 0 : (hasReasoning ? 20 : words.length >= 18 ? 8 : 0);

      const hasMetrics = /\d+|%|\b(ms|seconds|minutes|hours|days|lakhs|crores|ratio|index|p95|60fps)\b/i.test(text);
      const hasArtifact = /\b(query|table|endpoint|cache|model|gstr|dscr|ledger|acwr|cue|tala|probe)\b/i.test(text);
      const evidence = isRepetitive || words.length < 6 ? 0 : (hasMetrics ? 15 : hasArtifact ? 8 : 0);

      const score = Math.min(98, Math.max(0, concepts + depth + reasoning + evidence));
      const missingKws = kws.filter((k) => !matched.includes(k)).slice(0, 3);
      let note = '';
      if (isRepetitive) {
        note = 'Repetitive wording detected — walk through the actual technical architecture, concepts, and trade-offs.';
      } else if (score >= 75) {
        note = `Strong ${current.position || current.sector} coverage across ${matched.join(', ') || 'key trade-offs'} with crisp reasoning.`;
      } else if (score >= 45) {
        note = `Partial technical answer (${matched.length}/${kws.length} concepts). Include ${missingKws.join(', ') || 'key terms'} and measurable safeguards.`;
      } else {
        note = `Too brief or missing core ${current.position || current.sector} concepts (${missingKws.join(', ') || 'technical mechanism'}). Expand step-by-step.`;
      }

      techFeedback = {
        score,
        matchedCount: matched.length,
        totalKw: kws.length,
        breakdown: { concepts, depth, reasoning, evidence },
        note
      };
      if (score >= 45) {
        S.recordInterviewStat('techScore', score, `Completed ${current.position || current.sector} Viva (${score}/100)`);
      } else if (S.get().interviewStats) {
        S.get().interviewStats.techScore = score;
        try { localStorage.setItem('ampriora_state_v3', JSON.stringify(S.get())); } catch (_) {}
      }
      window.AMPRIORA_UI.render();
      window.AMPRIORA_UI.toast(`Technical & Role Q&A Score: ${score}% (${score}/100)`);
    },
    toggleInterviewVoice: (target) => {
      if (activeVoiceTarget) {
        activeVoiceTarget = '';
        try { interviewRecognition?.stop(); } catch (_) {}
        window.AMPRIORA_UI.render();
        return;
      }
      const viewKey = target === 'hr' ? 'interview-hr' : target === 'gd' ? 'interview-gd' : 'interview-tech';
      const title = target === 'hr' ? 'HR Interview' : target === 'gd' ? 'Group Discussion (GD)' : 'Technical & Role Q&A';
      if (typeof navigator !== 'undefined' && navigator.mediaDevices && (!roundProctor || roundProctorView !== viewKey)) {
        _startRoundProctor(viewKey, title, () => window.AMPRIORA_INTERVIEW.toggleInterviewVoice(target));
        return;
      }
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) {
        window.AMPRIORA_UI.toast('Browser live mic unsupported here — type your answer or use Chrome/Edge.');
        return;
      }
      interviewRecognition = new SR();
      interviewRecognition.continuous = true;
      interviewRecognition.interimResults = true;
      interviewRecognition.lang = 'en-US';
      activeVoiceTarget = target;
      interviewRecognition.onresult = (event) => {
        let spoken = '';
        for (let i = 0; i < event.results.length; i++) spoken += event.results[i][0].transcript + ' ';
        const trimmed = spoken.trim();
        if (target === 'hr') {
          hrAnswer = trimmed;
          const el = document.getElementById('hr-answer-box');
          if (el) el.value = trimmed;
          if (!trimmed) {
            hrFeedback = {
              score: 0,
              breakdown: { depth: 0, relevance: 0, structure: 0, impact: 0 },
              note: 'Answer cleared. Type or speak your response to evaluate again.'
            };
            if (S.get().interviewStats) {
              S.get().interviewStats.hrScore = 0;
              try { localStorage.setItem('ampriora_state_v3', JSON.stringify(S.get())); } catch (_) {}
            }
            const fbEl = document.getElementById('hr-feedback-box');
            if (fbEl) fbEl.innerHTML = _renderHrFeedbackInner();
          }
        } else if (target === 'gd') {
          gdContribution = trimmed;
          const el = document.getElementById('gd-input');
          if (el) el.value = trimmed;
        } else if (target === 'tech') {
          techAnswer = trimmed;
          const el = document.getElementById('tech-viva-box');
          if (el) el.value = trimmed;
          if (!trimmed) {
            techFeedback = {
              score: 0,
              matchedCount: 0,
              totalKw: 0,
              breakdown: { concepts: 0, depth: 0, reasoning: 0, evidence: 0 },
              note: 'Answer cleared. Type or speak your technical explanation to evaluate again.'
            };
            if (S.get().interviewStats) {
              S.get().interviewStats.techScore = 0;
              try { localStorage.setItem('ampriora_state_v3', JSON.stringify(S.get())); } catch (_) {}
            }
            const fbEl = document.getElementById('tech-feedback-box');
            if (fbEl) fbEl.innerHTML = _renderTechFeedbackInner();
          }
        }
      };
      interviewRecognition.onend = () => {
        activeVoiceTarget = '';
        window.AMPRIORA_UI.render();
      };
      interviewRecognition.start();
      window.AMPRIORA_UI.toast('Listening — speak your interview answer clearly...');
      window.AMPRIORA_UI.render();
    },
    setAptMode: (mode) => {
      if (mode !== 'test') _cleanupAptProctor();
      aptMode = mode;
      window.AMPRIORA_UI.render();
    },
    setAptSearch: (val, caretPos) => {
      aptSearch = val;
      window.AMPRIORA_UI.render();
      requestAnimationFrame(() => {
        const el = document.getElementById('bix-topic-search');
        if (el) {
          el.focus();
          const pos = typeof caretPos === 'number' ? caretPos : el.value.length;
          el.setSelectionRange(pos, pos);
        }
      });
    },
    openAptTopic: (sectionId, topicId) => {
      _cleanupAptProctor();
      activeSectionId = sectionId;
      activeTopicId = topicId;
      aptMode = 'practice';
      window.AMPRIORA_UI.render();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    toggleTopicFormulas: () => {
      showTopicFormulas = !showTopicFormulas;
      window.AMPRIORA_UI.render();
    },
    pickPracticeOpt: (qId, optIdx, topicId) => {
      if (topicId && practiceSubmitted[topicId]) return;
      practicePicks[qId] = optIdx;
      window.AMPRIORA_UI.render();
    },
    togglePracticeWorkspace: (qId) => {
      practiceWorkspace[qId] = !practiceWorkspace[qId];
      window.AMPRIORA_UI.render();
    },
    setPracticeNote: (qId, val) => {
      practiceNotes[qId] = val;
    },
    resetTopicPractice: (topicId) => {
      const entry = getFlatTopics().find((e) => e.topic.id === topicId);
      if (entry) {
        entry.topic.questions.forEach((q) => {
          delete practicePicks[q.id];
        });
        delete practiceSubmitted[topicId];
        delete practiceTopicCache[topicId];
      }
      window.AMPRIORA_UI.render();
    },
    recordTopicPractice: (topicId) => {
      if (typeof navigator !== 'undefined' && navigator.mediaDevices && (!roundProctor || roundProctorView !== 'interview-aptitude')) {
        _startRoundProctor('interview-aptitude', 'Aptitude Practice', () => window.AMPRIORA_INTERVIEW.recordTopicPractice(topicId));
        return;
      }
      const entry = getFlatTopics().find((e) => e.topic.id === topicId);
      if (!entry) return;
      const qs = _getPracticeQuestions(entry.topic);
      const answered = qs.filter((q) => practicePicks[q.id] !== undefined).length;
      if (answered === 0) {
        window.AMPRIORA_UI.toast('Attempt at least one question in this topic first!');
        return;
      }
      practiceSubmitted[topicId] = true;
      const correct = qs.filter((q) => practicePicks[q.id] === q.ans).length;
      const pct = Math.round((correct / qs.length) * 100);
      S.recordInterviewStat('aptitudeScore', pct, `Submitted ${entry.topic.title} (${pct}%)`);
      window.AMPRIORA_UI.toast(`${entry.topic.title}: ${correct}/${qs.length} (${pct}%) saved (+50 XP)`);
      window.AMPRIORA_UI.render();
    },
    enterAptFullscreen: () => {
      if (aptProctor) aptProctor.enterFullscreen();
    },
    startAptTest: (scope = 'mixed', id = null) => {
      const lockRem = S.getProctorCooldownRemaining('aptitude');
      if (lockRem > 0) {
        window.AMPRIORA_UI.toast(`Proctor cooldown active. Wait ${lockRem}s before starting a new Aptitude exam.`);
        return;
      }
      const sections = getAptSections();
      let qs = D.interviewSuite.aptitudeQuestions;
      let title = 'Mixed Placement Mock Test';
      let table = null;

      if (scope === 'section' && id) {
        const sec = sections.find((s) => s.id === id);
        if (sec) {
          qs = sec.topics.flatMap((t) =>
            t.questions.map((q) => ({ ...q, cat: `${sec.title} · ${t.title}` }))
          );
          title = `${sec.title} Test`;
          table = sec.topics.find((t) => t.table)?.table || null;
        }
      } else if (scope === 'topic' && id) {
        const entry = getFlatTopics().find((e) => e.topic.id === id);
        if (entry) {
          qs = entry.topic.questions.map((q) => ({
            ...q,
            cat: `${entry.section.title} · ${entry.topic.title}`
          }));
          title = `${entry.topic.title} Test`;
          table = entry.topic.table || null;
        }
      }

      S.launchProctoredGate({
        examKey: 'aptitude',
        examTitle: title,
        allowSpeaking: false,
        onReady: (mediaStream) => _beginAptProctoredRun(qs, title, table, mediaStream),
      });
    },
    startRoundProctor: (viewKey, title) => _startRoundProctor(viewKey, title),
    stopRoundProctor: () => {
      _cleanupRoundProctor();
      window.AMPRIORA_UI.toast('Proctored interview session ended.');
      window.AMPRIORA_UI.render();
    },
    pickAptOpt: (i) => { if (!aptSubmitted) { aptAnswers[aptIdx] = i; window.AMPRIORA_UI.render(); } },
    navApt: (dir) => { aptIdx = Math.max(0, Math.min(aptTestQuestions.length - 1, aptIdx + dir)); window.AMPRIORA_UI.render(); },
    jumpApt: (i) => { aptIdx = i; window.AMPRIORA_UI.render(); },
    submitAptitude: () => _submitAptitudeInternal(false),
    resetAptitude: () => {
      const lockRem = S.getProctorCooldownRemaining('aptitude');
      if (lockRem > 0) {
        window.AMPRIORA_UI.toast(`Proctor cooldown active. Wait ${lockRem}s before retaking.`);
        return;
      }
      S.launchProctoredGate({
        examKey: 'aptitude',
        examTitle: aptTestTitle || 'Aptitude Proctored Exam',
        allowSpeaking: false,
        onReady: (mediaStream) => _beginAptProctoredRun(aptTestQuestions, aptTestTitle, aptTestTable, mediaStream),
      });
    }
  };
})();
