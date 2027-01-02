/**
 * AMPRIORA — Uncluttered Career Modules
 * 3: Profile (Tabbed), 4: Dream Company Track, 5: Opportunities & Teams, 6: AI Resume Builder
 */
window.AMPRIORA_CAREER = (function () {
  const S = window.AMPRIORA_STATE;
  const D = window.AMPRIORA_DATA;

  let profileTab = 'skills'; // 'skills' | 'projects' | 'credentials'
  let dreamGoalTab = 'roadmap'; // 'roadmap' | 'preview'
  let skillCatFilter = 'All';
  let skillStageFilter = 'All'; // 'All' | 'Verified' | 'Applied' | 'Claimed'
  let skillSearchQuery = '';
  let verifiedOnlyFilter = false;
  let trackSectorFilter = 'All';
  let trackSearchQuery = '';
  let trackSortMode = 'fit'; // 'fit' | 'az' | 'sector'
  let compareTrackId = '';
  let showComparePanel = false;
  let weeklyStudyHours = 10;
  let simBoosts = []; // For What-If Career GPS
  let oppTab = 'opportunities';
  let oppFilter = 'All';
  let teamFilter = '';
  let squadSmartMatch = true;
  let sprintSectorFilter = 'All';
  let sprintStatusFilter = 'All';
  let sprintDiffFilter = 'All';
  let resumeAISector = 'Auto';
  let resumeAIProvider = 'auto';
  let resumeAILoading = false;
  let resumeAIPackage = null;
  let resumeCoverNote = null;
  let resumeCoverLoading = false;

  function esc(str) {
    return window.AMPRIORA_UI.esc(str);
  }
  const ico = (name, size = 15) => (window.AMPRIORA_ICONS ? window.AMPRIORA_ICONS.svg(name, size) : '');

  /* ---------------- MODULE 3: STUDENT PROFILE (Complete Interactive View) ---------------- */
  function _safeProfileUrl(raw) {
    const clean = String(raw || '').trim();
    if (!clean) return '';
    return /^https?:\/\//i.test(clean) ? clean : `https://${clean}`;
  }

  const SKILL_CAT_GROUPS = ['All', 'Technical', 'Banking', 'Sports', 'Dance & Arts', 'Soft Skills'];

  function _mapSkillGroup(sk) {
    const c = String(sk?.category || '').toLowerCase();
    if (c === 'banking' || /bank|finance|kyc|audit|tally|excel|account|credit/i.test(c)) return 'Banking';
    if (c === 'sports' || /sport|athlet|fitness|coach/i.test(c)) return 'Sports';
    if (c === 'dance & arts' || /dance|choreo|stage|art/i.test(c)) return 'Dance & Arts';
    if (c === 'soft skills' || /soft|communicat|leader|office|present/i.test(c)) return 'Soft Skills';
    return 'Technical';
  }

  function _renderSkillCard(sk) {
    const stInfo = typeof S.getSkillProofStage === 'function'
      ? S.getSkillProofStage(sk.name)
      : { stage: sk.verified ? 'Verified' : 'Claimed', projectsUsing: [] };
    const stageTag = stInfo.stage === 'Verified'
      ? '<span class="pill pill-emerald" style="padding:2px 9px; font-size:0.71rem;">✓ Verified</span>'
      : stInfo.stage === 'Applied'
      ? `<span class="pill pill-accent" style="padding:2px 9px; font-size:0.71rem;">⚡ Applied${stInfo.projectsUsing.length ? ` (${stInfo.projectsUsing.length})` : ''}</span>`
      : '<span class="pill" style="padding:2px 9px; font-size:0.71rem;">Claimed</span>';

    return `
      <div class="prof-skill-card ${sk.verified ? 'is-verified' : ''}">
        <div class="prof-skill-head-row">
          <div class="prof-skill-title-wrap">
            <div class="prof-skill-name">${esc(sk.name)}</div>
            <div class="prof-skill-meta">
              <span class="prof-skill-tag">${esc(sk.category || _mapSkillGroup(sk))}</span>
              ${stageTag}
            </div>
          </div>
          <button type="button" class="prof-skill-remove" onclick="AMPRIORA_STATE.removeSkill('${esc(sk.name)}'); AMPRIORA_UI.toast('Removed ${esc(sk.name)}');" title="Remove skill">✕</button>
        </div>
        <div class="prof-skill-progress-row">
          <div class="progress-track">
            <div class="progress-fill" style="width:${sk.level}%; ${sk.verified ? 'background:var(--grad-lime);' : ''}"></div>
          </div>
          <span class="mono" style="font-size:0.76rem; font-weight:700; min-width:34px; text-align:right; color:${sk.verified ? 'var(--emerald)' : 'var(--ink)'};">${sk.level}%</span>
        </div>
        <div class="prof-skill-foot-row">
          <div class="prof-stepper">
            <button type="button" class="prof-step-btn" onclick="AMPRIORA_STATE.updateSkillLevel('${esc(sk.name)}', ${Math.max(10, sk.level - 5)})" title="Decrease 5%">−</button>
            <span class="prof-skill-pct">${sk.level}%</span>
            <button type="button" class="prof-step-btn" onclick="AMPRIORA_STATE.updateSkillLevel('${esc(sk.name)}', ${Math.min(100, sk.level + 5)})" title="Increase 5%">+</button>
          </div>
          <div class="prof-skill-btns">
            ${
              sk.verified
                ? `<button type="button" class="btn btn-outline btn-sm" style="padding:4px 9px; font-size:0.72rem;" onclick="AMPRIORA_CAREER.verifyProfileSkill('${esc(sk.name)}')">Re-test ↺</button>`
                : `<button type="button" class="btn btn-outline btn-sm" style="padding:4px 9px; font-size:0.72rem;" onclick="AMPRIORA_GROWTH?.openExplainSkillModal?.('${esc(sk.name)}')">Explain ✓</button><button type="button" class="btn btn-primary btn-sm" style="padding:4px 10px; font-size:0.72rem;" onclick="AMPRIORA_CAREER.verifyProfileSkill('${esc(sk.name)}')">Test →</button>`
            }
          </div>
        </div>
      </div>
    `;
  }

  function _renderPriorityGapsCard(company, readiness, p) {
    const missingRoleSkills = readiness.hasTarget
      ? (company.requiredSkills || [])
          .map((req) => ({ ...req, current: S.getSkillLevel(req.name) }))
          .filter((req) => req.current < req.target)
      : [];
    if (!missingRoleSkills.length) return '';
    return `
      <div class="card" style="margin-bottom:18px; padding:18px 20px; border-color:color-mix(in srgb, var(--accent) 28%, var(--border));">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:12px;">
          <div>
            <h4 style="font-size:1rem; margin:0;">Priority Gaps for ${esc(company.company)}</h4>
            <p style="font-size:0.82rem; color:var(--ink-muted); margin:2px 0 0;">Bridge your ${esc(company.role)} targets directly.</p>
          </div>
          <button type="button" class="btn btn-outline btn-sm" onclick="AMPRIORA_STATE.setView('dream-track')">Open Full Matrix →</button>
        </div>
        <div class="prof-gaps-grid">
          ${missingRoleSkills
            .map((req) => {
              const hasSkill = p.skills.some((s) => s.name.toLowerCase() === req.name.toLowerCase());
              const gapPts = req.target - req.current;
              return `
                <div class="prof-gap-item">
                  <div style="min-width:0;">
                    <div style="font-weight:700; font-size:0.84rem; color:var(--ink); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${esc(req.name)}</div>
                    <div class="mono" style="font-size:0.75rem; color:var(--coral);">${req.current}% / ${req.target}%</div>
                  </div>
                  ${
                    hasSkill
                      ? `<button type="button" class="btn btn-outline btn-sm" style="padding:4px 9px; font-size:0.72rem; flex-shrink:0;" onclick="AMPRIORA_CAREER.verifyProfileSkill('${esc(req.name)}')">Verify (+${gapPts}%)</button>`
                      : `<button type="button" class="btn btn-primary btn-sm" style="padding:4px 10px; font-size:0.72rem; flex-shrink:0;" onclick="AMPRIORA_STATE.addSkill('${esc(req.name)}', 60, '${esc(company.sector || 'Technical')}'); AMPRIORA_UI.toast('Added ${esc(req.name)}!');">+ Add</button>`
                  }
                </div>
              `;
            })
            .join('')}
        </div>
      </div>
    `;
  }

  function renderSkillsVerification() {
    const st = S.get();
    const p = st.profile;
    const company = S.getDreamCompany();
    const readiness = S.computeReadiness(company);
    const proofInfo = typeof S.computeProofScore === 'function' ? S.computeProofScore() : { total: 0, tierLabel: 'Starter' };

    const stageOf = (sk) => (typeof S.getSkillProofStage === 'function' ? S.getSkillProofStage(sk.name).stage : sk.verified ? 'Verified' : 'Claimed');
    const verifiedCount = p.skills.filter((sk) => stageOf(sk) === 'Verified').length;
    const appliedCount = p.skills.filter((sk) => stageOf(sk) === 'Applied').length;
    const claimedCount = p.skills.filter((sk) => stageOf(sk) === 'Claimed').length;
    const avgSkillPct = p.skills.length
      ? Math.round(p.skills.reduce((sum, s) => sum + (Number(s.level) || 0), 0) / p.skills.length)
      : 0;

    const sq = skillSearchQuery.trim().toLowerCase();
    const effectiveStage = verifiedOnlyFilter ? 'Verified' : skillStageFilter;

    const countForGroup = (cg) =>
      p.skills.filter((sk) => {
        if (effectiveStage !== 'All' && stageOf(sk) !== effectiveStage) return false;
        return cg === 'All' || _mapSkillGroup(sk) === cg;
      }).length;

    const visibleSkills = p.skills
      .filter((sk) => {
        if (effectiveStage !== 'All' && stageOf(sk) !== effectiveStage) return false;
        if (skillCatFilter !== 'All' && _mapSkillGroup(sk) !== skillCatFilter) return false;
        if (sq && !sk.name.toLowerCase().includes(sq) && !(sk.category || '').toLowerCase().includes(sq)) return false;
        return true;
      })
      .slice()
      .sort((a, b) => Number(Boolean(b.verified)) - Number(Boolean(a.verified)) || (b.level || 0) - (a.level || 0));

    const verifiedList = visibleSkills.filter((s) => stageOf(s) === 'Verified');
    const appliedList = visibleSkills.filter((s) => stageOf(s) === 'Applied');
    const claimedList = visibleSkills.filter((s) => stageOf(s) === 'Claimed');

    const renderGroupBlock = (title, badgeHtml, rows) => {
      if (!rows.length) return '';
      return `
        <div class="prof-skill-group">
          <div class="prof-skill-group-head">
            <span class="prof-skill-group-title">${title} (${rows.length})</span>
            ${badgeHtml}
          </div>
          <div class="sv-skills-grid">${rows.map(_renderSkillCard).join('')}</div>
        </div>
      `;
    };

    const groupedBody = !visibleSkills.length
      ? `<p style="color:var(--ink-muted); font-size:0.9rem; padding:14px 0;">No skills match your active filter. Click <strong>+ Add Skill</strong> or switch stage filter to <strong>All</strong>.</p>`
      : [
          renderGroupBlock('✓ Verified Skills', '<span class="pill pill-emerald" style="font-size:0.72rem;">Recruiter Proven</span>', verifiedList),
          renderGroupBlock('⚡ Applied in Projects', '<span class="pill pill-accent" style="font-size:0.72rem;">Explain or Pass Test to Verify</span>', appliedList),
          renderGroupBlock('○ Claimed & Resume-Extracted Skills', '<span class="pill" style="font-size:0.72rem;">Attach to a Project, Explain, or Test</span>', claimedList)
        ].join('');

    return `
      <div class="view-header">
        <div>
          <span class="pill pill-accent">${ico('award', 13)} Proof Progression: Claimed → Applied → Verified</span>
          <h1 style="margin-top:8px;">Skills &amp; Verification</h1>
          <p style="color:var(--ink-muted); font-size:0.92rem; margin-top:4px;">All resume-extracted and added skills in one spacious workspace — explain depth or take a skill test to earn Verified badges.</p>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <button class="btn btn-outline btn-sm" onclick="AMPRIORA_CAREER.openReextractResumeModal()">${ico('file', 14)} Re-extract Resume</button>
          <button class="btn btn-outline btn-sm" onclick="AMPRIORA_STATE.setView('assessments')">${ico('award', 14)} Proctored Tests →</button>
          <button class="btn btn-primary btn-sm" onclick="AMPRIORA_CAREER.openAddSkillModal()">+ Add Skill</button>
        </div>
      </div>

      <div class="sv-stats-grid">
        <div class="sv-stat-card">
          <span class="sv-stat-lbl">Total Extracted &amp; Added</span>
          <span class="sv-stat-val">${p.skills.length}</span>
          <span style="font-size:0.74rem; color:var(--ink-faint);">Avg Proficiency ${avgSkillPct}%</span>
        </div>
        <div class="sv-stat-card" style="border-color:color-mix(in srgb, var(--emerald) 36%, var(--border));">
          <span class="sv-stat-lbl" style="color:var(--emerald);">✓ Verified Skills</span>
          <span class="sv-stat-val" style="color:var(--emerald);">${verifiedCount}</span>
          <span style="font-size:0.74rem; color:var(--ink-faint);">Backed by test or explanation</span>
        </div>
        <div class="sv-stat-card" style="border-color:color-mix(in srgb, var(--accent) 32%, var(--border));">
          <span class="sv-stat-lbl" style="color:var(--accent-2);">⚡ Applied in Projects</span>
          <span class="sv-stat-val" style="color:var(--accent-2);">${appliedCount}</span>
          <span style="font-size:0.74rem; color:var(--ink-faint);">Linked to shipped builds</span>
        </div>
        <div class="sv-stat-card">
          <span class="sv-stat-lbl">Claimed Only / Proof Score</span>
          <span class="sv-stat-val">${claimedCount} <span class="mono" style="font-size:0.9rem; color:var(--accent-2);">· ${proofInfo.total}/400</span></span>
          <span style="font-size:0.74rem; color:var(--ink-faint);">Tier: ${esc(proofInfo.tierLabel || 'Starter')}</span>
        </div>
      </div>

      ${_renderPriorityGapsCard(company, readiness, p)}

      <div class="card">
        <div class="prof-skills-toolbar" style="margin-bottom:14px;">
          <div class="sv-stage-strip">
            ${[
              { id: 'All', label: `All (${p.skills.length})` },
              { id: 'Verified', label: `✓ Verified (${verifiedCount})` },
              { id: 'Applied', label: `⚡ Applied (${appliedCount})` },
              { id: 'Claimed', label: `○ Claimed (${claimedCount})` }
            ]
              .map(
                (stOpt) => `
              <button type="button" class="tab-btn ${effectiveStage === stOpt.id ? 'active' : ''}"
                onclick="AMPRIORA_CAREER.setSkillStageFilter('${stOpt.id}')">${stOpt.label}</button>
            `
              )
              .join('')}
          </div>
          <input class="input prof-skill-search" id="sv-skill-search" type="search"
            placeholder="Search any extracted skill…" value="${esc(skillSearchQuery)}"
            oninput="AMPRIORA_CAREER.setSkillSearch(this.value, this.selectionStart, 'sv-skill-search')" />
        </div>

        <div class="tab-strip" style="margin-bottom:18px;">
          ${SKILL_CAT_GROUPS.filter((cg) => cg === 'All' || cg === skillCatFilter || countForGroup(cg) > 0)
            .map(
              (cg) => `
            <button type="button" class="tab-btn ${skillCatFilter === cg ? 'active' : ''}"
              onclick="AMPRIORA_CAREER.setSkillCatFilter('${cg}')">${cg} (${countForGroup(cg)})</button>
          `
            )
            .join('')}
        </div>

        ${groupedBody}
      </div>
    `;
  }

  function renderProfile() {
    const st = S.get();
    const p = st.profile;
    const company = S.getDreamCompany();
    const readiness = S.computeReadiness(company);
    const initials = window.AMPRIORA_UI.initials(p.name);
    const verifiedSkillsCount = p.skills.filter((s) => s.verified).length;
    const verifiedSprints = Object.entries(st.sprintSubmissions || {})
      .filter(([, sub]) => sub.status === 'Verified')
      .map(([sid, sub]) => {
        const sp = S.getAllProofSprints().find((x) => x.id === sid);
        return { title: sp ? sp.badgeTitle : sid, issuer: `AMPRIORA 48h Sprint (${sub.score || 90}/100)`, year: '2026' };
      });

    // Profile Completeness % calculation
    const strengthChecks = [
      { ok: p.skills.length >= 5, pts: 20, label: 'Add at least 5 skills', action: "AMPRIORA_STATE.setView('skills-verification')" },
      { ok: verifiedSkillsCount >= 1, pts: 20, label: 'Verify at least 1 skill', action: "AMPRIORA_STATE.setView('skills-verification')" },
      { ok: (p.projects || []).length >= 1, pts: 20, label: 'Add 1 project', action: 'AMPRIORA_CAREER.openAddProjectModal()' },
      { ok: (p.experience || []).length >= 1, pts: 15, label: 'Add 1 experience', action: 'AMPRIORA_CAREER.openAddExperienceModal()' },
      { ok: Boolean(p.github || p.linkedin || p.portfolioUrl), pts: 15, label: 'Add GitHub / LinkedIn / Reel link', action: 'AMPRIORA_CAREER.openEditProfileModal()' },
      { ok: (st.speechScores || []).length >= 1, pts: 10, label: 'Record Voice Pitch', action: "AMPRIORA_STATE.setView('personality')" }
    ];
    const profileStrength = strengthChecks.reduce((sum, c) => sum + (c.ok ? c.pts : 0), 0);
    const nextTip = strengthChecks.find((c) => !c.ok)?.label || 'Profile 100% Recruiter-Ready!';

    let tabContent = '';
    if (profileTab === 'skills') {
      const proofInfo = typeof S.computeProofScore === 'function' ? S.computeProofScore() : { total: 0 };
      const stageOf = (sk) => (typeof S.getSkillProofStage === 'function' ? S.getSkillProofStage(sk.name).stage : sk.verified ? 'Verified' : 'Claimed');
      const appliedCount = p.skills.filter((s) => stageOf(s) === 'Applied').length;
      const claimedCount = Math.max(0, p.skills.length - verifiedSkillsCount - appliedCount);
      const topPreview = p.skills
        .slice()
        .sort((a, b) => Number(Boolean(b.verified)) - Number(Boolean(a.verified)) || (b.level || 0) - (a.level || 0))
        .slice(0, 10);

      tabContent = `
        ${_renderPriorityGapsCard(company, readiness, p)}
        <div class="card">
          <div class="sv-summary-card">
            <div>
              <span class="pill pill-accent" style="margin-bottom:6px;">Moved to Dedicated Workspace</span>
              <h3 style="font-size:1.22rem; margin:4px 0;">Skills &amp; Verification Overview</h3>
              <p style="font-size:0.86rem; color:var(--ink-muted); max-width:58ch; margin:4px 0 0;">
                All extracted and added skills live on the dedicated <strong>Skills &amp; Verification</strong> page so your profile stays clean and every skill card has full room for verification actions.
              </p>
            </div>
            <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
              <button type="button" class="btn btn-outline btn-sm" onclick="AMPRIORA_CAREER.openAddSkillModal()">+ Add Skill</button>
              <button type="button" class="btn btn-primary" onclick="AMPRIORA_STATE.setView('skills-verification')">Open Skills &amp; Verification →</button>
            </div>
          </div>

          <div style="display:flex; flex-wrap:wrap; gap:10px; margin-top:16px; padding-top:14px; border-top:1px solid var(--border);">
            <span class="pill">${p.skills.length} Total Skills</span>
            <span class="pill pill-emerald">✓ ${verifiedSkillsCount} Verified</span>
            <span class="pill pill-accent">⚡ ${appliedCount} Applied</span>
            <span class="pill">○ ${claimedCount} Claimed</span>
            <span class="mono pill">Proof Score: ${proofInfo.total}/400</span>
          </div>

          ${
            topPreview.length
              ? `
            <div class="sv-summary-pills">
              ${topPreview
                .map((sk) => {
                  const stg = stageOf(sk);
                  const cls = stg === 'Verified' ? 'pill-emerald' : stg === 'Applied' ? 'pill-accent' : '';
                  const mark = stg === 'Verified' ? '✓' : stg === 'Applied' ? '⚡' : '○';
                  return `<span class="pill ${cls}" style="font-size:0.78rem;">${mark} ${esc(sk.name)} · ${sk.level}%</span>`;
                })
                .join('')}
              ${p.skills.length > 10 ? `<button type="button" class="pill" style="cursor:pointer;" onclick="AMPRIORA_STATE.setView('skills-verification')">+${p.skills.length - 10} more →</button>` : ''}
            </div>
          `
              : `<p style="color:var(--ink-muted); font-size:0.86rem; margin-top:12px;">No skills extracted yet — upload a resume or add skills from the Skills &amp; Verification page.</p>`
          }
        </div>
      `;
    } else if (profileTab === 'projects') {
      tabContent = `
        <div class="grid-2">
          <div class="card">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:16px;">
              <h3 style="font-size:1.18rem;">Projects (${(p.projects || []).length})</h3>
              <button class="btn btn-outline btn-sm" onclick="AMPRIORA_CAREER.openAddProjectModal()">+ Add Project</button>
            </div>
            <div style="display:flex; flex-direction:column; gap:14px;">
              ${
                (p.projects || []).length
                  ? p.projects
                      .map(
                        (pr) => `
                <div style="padding:16px; border-radius:14px; background:var(--bg-subtle); border:1px solid var(--border);">
                  <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                    <div style="font-weight:700; font-size:0.98rem;">${esc(pr.title)}</div>
                    <div style="display:flex; gap:4px; align-items:center;">
                      <button type="button" class="btn btn-ghost btn-sm" style="padding:2px 7px;" onclick="AMPRIORA_CAREER.openProjectModal('${esc(pr.id)}')" title="Edit project">✎</button>
                      <button type="button" class="btn btn-ghost btn-sm" style="padding:2px 7px; color:var(--coral);" onclick="AMPRIORA_STATE.removeProject('${esc(pr.id)}'); AMPRIORA_UI.toast('Project removed');" title="Remove project">✕</button>
                    </div>
                  </div>
                  <div style="display:flex; gap:6px; flex-wrap:wrap; margin:8px 0;">
                    ${(pr.stack || []).map((t) => `<span class="pill">${esc(t)}</span>`).join('')}
                  </div>
                  <p style="font-size:0.86rem; color:var(--ink-muted);">${esc(pr.impact)}</p>
                  ${
                    pr.link && pr.link !== '#'
                      ? `<div class="mono" style="font-size:0.76rem; margin-top:6px;"><a href="${esc(_safeProfileUrl(pr.link))}" target="_blank" rel="noopener" style="color:var(--accent-2);">${esc(pr.link)} ↗</a></div>`
                      : ''
                  }
                </div>
              `
                      )
                      .join('')
                  : `<p style="color:var(--ink-muted); font-size:0.86rem;">No projects yet — click + Add Project to showcase your work.</p>`
              }
            </div>
          </div>

          <div class="card">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:16px;">
              <h3 style="font-size:1.18rem;">Experience (${(p.experience || []).length})</h3>
              <button class="btn btn-outline btn-sm" onclick="AMPRIORA_CAREER.openAddExperienceModal()">+ Add Experience</button>
            </div>
            <div style="display:flex; flex-direction:column; gap:14px;">
              ${
                (p.experience || []).length
                  ? p.experience
                      .map(
                        (ex, idx) => `
                <div style="padding:16px; border-radius:14px; background:var(--bg-subtle); border:1px solid var(--border);">
                  <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                    <strong>${esc(ex.role)}</strong>
                    <div style="display:flex; align-items:center; gap:6px;">
                      <span class="mono" style="font-size:0.76rem; color:var(--ink-faint);">${esc(ex.period)}</span>
                      <button type="button" class="btn btn-ghost btn-sm" style="padding:2px 7px;" onclick="AMPRIORA_CAREER.openExperienceModal(${idx})" title="Edit experience">✎</button>
                      <button type="button" class="btn btn-ghost btn-sm" style="padding:2px 7px; color:var(--coral);" onclick="AMPRIORA_STATE.removeExperience(${idx}); AMPRIORA_UI.toast('Experience removed');" title="Remove experience">✕</button>
                    </div>
                  </div>
                  <div style="font-size:0.86rem; color:var(--accent-2); font-weight:600; margin:3px 0 8px;">${esc(ex.org)}</div>
                  <ul style="margin:0; padding-left:18px; font-size:0.86rem; color:var(--ink-muted);">
                    ${(ex.bullets || []).map((b) => `<li style="margin-bottom:4px;">${esc(b)}</li>`).join('')}
                  </ul>
                </div>
              `
                      )
                      .join('')
                  : `<p style="color:var(--ink-muted); font-size:0.86rem;">Add internships, bank/club roles, sports leadership, or stage productions.</p>`
              }
            </div>
          </div>
        </div>
      `;
    } else {
      const allBadges = [...(p.certifications || []), ...verifiedSprints];
      tabContent = `
        <div class="grid-2">
          <div class="card">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
              <h3 style="font-size:1.18rem;">Education</h3>
              <button class="btn btn-outline btn-sm" onclick="AMPRIORA_CAREER.openAddEducationModal()">+ Add Education</button>
            </div>
            ${(p.education || [])
              .map(
                (ed, idx) => `
              <div style="padding:16px; border-radius:14px; background:var(--bg-subtle); border:1px solid var(--border); margin-bottom:14px;">
                <div style="display:flex; justify-content:space-between; align-items:center;">
                  <div style="font-weight:700;">${esc(ed.school)}</div>
                  <div style="display:flex; gap:4px; align-items:center;">
                    <button type="button" class="btn btn-ghost btn-sm" style="padding:2px 7px;" onclick="AMPRIORA_CAREER.openEducationModal(${idx})" title="Edit education">✎</button>
                    <button type="button" class="btn btn-ghost btn-sm" style="padding:2px 7px; color:var(--coral);" onclick="AMPRIORA_STATE.removeEducation(${idx}); AMPRIORA_UI.toast('Education removed');" title="Remove">✕</button>
                  </div>
                </div>
                <div style="font-size:0.88rem; color:var(--accent-2); font-weight:600;">${esc(ed.degree)}</div>
                <div class="mono" style="font-size:0.76rem; color:var(--ink-faint); margin:4px 0;">${esc(ed.period)}</div>
                <div style="font-size:0.84rem; color:var(--ink-muted);">${esc(ed.detail)}</div>
              </div>
            `
              )
              .join('')}
            <div style="display:flex; justify-content:space-between; align-items:center; margin:16px 0 10px;">
              <h4 style="font-size:1rem; margin:0;">Achievements (${(p.achievements || []).length})</h4>
              <button class="btn btn-outline btn-sm" onclick="AMPRIORA_CAREER.openAddAchievementModal()">+ Add Achievement</button>
            </div>
            <div style="display:flex; flex-direction:column; gap:8px;">
              ${(p.achievements || []).length
                ? (p.achievements || [])
                    .map(
                      (a, idx) => `
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding:10px 12px; border-radius:10px; background:var(--bg-subtle); border:1px solid var(--border); font-size:0.86rem;">
                  <span>★ ${esc(a)}</span>
                  <div style="display:flex; gap:4px; align-items:center;">
                    <button type="button" class="btn btn-ghost btn-sm" style="padding:2px 7px;" onclick="AMPRIORA_CAREER.openAchievementModal(${idx})" title="Edit achievement">✎</button>
                    <button type="button" class="btn btn-ghost btn-sm" style="padding:2px 7px; color:var(--coral);" onclick="AMPRIORA_STATE.removeAchievement(${idx}); AMPRIORA_UI.toast('Achievement removed');" title="Remove">✕</button>
                  </div>
                </div>
              `
                    )
                    .join('')
                : `<p style="color:var(--ink-muted); font-size:0.85rem; margin:4px 0;">No achievements listed yet — click <strong>+ Add Achievement</strong> or re-upload a resume with an <code>ACHIEVEMENTS</code> / <code>AWARDS</code> section.</p>`}
            </div>
          </div>

          <div class="card">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
              <h3 style="font-size:1.18rem; margin:0;">Certifications &amp; Verified Sprints (${allBadges.length})</h3>
              <button class="btn btn-outline btn-sm" onclick="AMPRIORA_CAREER.openAddCertificationModal()">+ Add Certification</button>
            </div>
            <div style="display:flex; flex-direction:column; gap:10px;">
              ${(p.certifications || [])
                .map(
                  (c, idx) => `
                <div style="display:flex; justify-content:space-between; align-items:center; padding:12px 14px; border-radius:12px; background:var(--bg-subtle); border:1px solid var(--border); gap:8px;">
                  <div>
                    <div style="font-weight:700; font-size:0.9rem;">${esc(c.title)}</div>
                    <div style="font-size:0.8rem; color:var(--ink-muted);">${esc(c.issuer)}</div>
                  </div>
                  <div style="display:flex; align-items:center; gap:6px;">
                    <span class="mono pill">${esc(c.year)}</span>
                    <button type="button" class="btn btn-ghost btn-sm" style="padding:2px 7px;" onclick="AMPRIORA_CAREER.openCertificationModal(${idx})" title="Edit certification">✎</button>
                    <button type="button" class="btn btn-ghost btn-sm" style="padding:2px 7px; color:var(--coral);" onclick="AMPRIORA_STATE.removeCertification(${idx}); AMPRIORA_UI.toast('Certification removed');" title="Remove certification">✕</button>
                  </div>
                </div>
              `
                )
                .join('')}
              ${verifiedSprints
                .map(
                  (c) => `
                <div style="display:flex; justify-content:space-between; align-items:center; padding:12px 14px; border-radius:12px; background:var(--bg-subtle); border:1px solid var(--border); gap:8px;">
                  <div>
                    <div style="font-weight:700; font-size:0.9rem;">${esc(c.title)}</div>
                    <div style="font-size:0.8rem; color:var(--ink-muted);">${esc(c.issuer)}</div>
                  </div>
                  <span class="mono pill pill-emerald">${esc(c.year)}</span>
                </div>
              `
                )
                .join('')}
            </div>
          </div>
        </div>
      `;
    }

    const ghHref = _safeProfileUrl(p.github);
    const liHref = _safeProfileUrl(p.linkedin);
    const portHref = _safeProfileUrl(p.portfolioUrl);

    return `
      <div class="view-header">
        <div>
          <span class="pill pill-accent">${ico('user', 13)} Student Profile</span>
          <h1 style="margin-top:8px;">My Profile</h1>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <button class="btn btn-outline btn-sm" onclick="AMPRIORA_CAREER.openEditProfileModal()">${ico('user', 14)} Edit Profile</button>
          <button class="btn btn-outline btn-sm" onclick="AMPRIORA_CAREER.openReextractResumeModal()">${ico('file', 14)} Upload Resume</button>
          <button class="btn btn-outline btn-sm" onclick="AMPRIORA_CAREER.copyProfileSummary()">${ico('clipboard', 14)} Copy Summary</button>
          <button class="btn btn-ghost btn-sm" style="color:var(--coral);" onclick="AMPRIORA_CAREER.openClearProfileModal()">Clear</button>
          <button class="btn btn-primary btn-sm" onclick="AMPRIORA_STATE.setView('portfolio')">${ico('qr', 14)} Portfolio &amp; QR →</button>
        </div>
      </div>

      <div class="card" style="margin-bottom:26px;">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:20px; flex-wrap:wrap;">
          <div style="display:flex; gap:20px; align-items:center; flex-wrap:wrap;">
            ${
              p.avatarUrl
                ? `<div class="avatar avatar-lg" style="background:var(--grad-primary); overflow:hidden; padding:0;"><img src="${esc(p.avatarUrl)}" alt="${esc(p.name)}" style="width:100%; height:100%; object-fit:cover; display:block;" /></div>`
                : `<div class="avatar avatar-lg" style="background:var(--grad-primary);">${initials}</div>`
            }
            <div>
              <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
                <h2 style="font-size:1.7rem;">${esc(p.name)}</h2>
                ${
                  readiness.hasTarget
                    ? `<span class="pill pill-lime">Target: ${esc(company.company)} (${esc(company.sector || 'Tech')}) · ${readiness.overallPct}% Fit</span>`
                    : `<span class="pill pill-accent">No Dream Target Set</span>`
                }
                ${p.availability ? `<span class="pill pill-emerald">${esc(p.availability)}</span>` : ''}
              </div>
              <div style="font-weight:600; color:var(--ink-muted); margin:4px 0;">${esc(p.headline)}</div>
              <div style="font-size:0.86rem; color:var(--ink-faint); display:flex; gap:10px; align-items:center; flex-wrap:wrap;">
                <span>${[esc(p.university), esc(p.location), p.gpa ? `GPA <span class="mono">${esc(p.gpa)}</span>` : ''].filter(Boolean).join(' · ') || 'Complete your university or resume details'}</span>
                ${ghHref ? `<a class="pill" style="font-size:0.72rem;" href="${esc(ghHref)}" target="_blank" rel="noopener">GitHub ↗</a>` : ''}
                ${liHref ? `<a class="pill" style="font-size:0.72rem;" href="${esc(liHref)}" target="_blank" rel="noopener">LinkedIn ↗</a>` : ''}
                ${portHref ? `<a class="pill" style="font-size:0.72rem;" href="${esc(portHref)}" target="_blank" rel="noopener">Portfolio / Reel ↗</a>` : ''}
              </div>
            </div>
          </div>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            ${
              readiness.hasTarget
                ? `<button class="btn btn-ghost btn-sm" onclick="AMPRIORA_STATE.tailorHeadlineToDreamTrack(); AMPRIORA_UI.toast('Matched headline & bio to ${esc(company.company)}!');">
                    Match Headline to ${esc(company.company)}
                  </button>`
                : `<button class="btn btn-ghost btn-sm" onclick="AMPRIORA_STATE.setView('dream-track')">
                    Set Dream Target →
                  </button>`
            }
            <button class="btn btn-outline btn-sm" onclick="AMPRIORA_STATE.setView('resume')">Generate Resume</button>
            <button class="btn btn-ghost btn-sm" onclick="AMPRIORA_UI.openChangePasswordModal()">🔒 Password</button>
            <button class="btn btn-ghost btn-sm" style="color:var(--coral);" onclick="AMPRIORA_UI.openDeleteAccountModal()">🗑 Delete Account</button>
          </div>
        </div>

        <div id="profile-strength-strip" style="margin-top:16px; padding:12px 14px; border-radius:12px; background:var(--bg-subtle); border:1px solid var(--border);">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:6px;">
            <strong style="font-size:0.84rem;">Profile Completeness &amp; Recruiter Strength</strong>
            <div style="display:flex; gap:8px; align-items:center;">
              <span style="font-size:0.78rem; color:var(--ink-muted);">${esc(nextTip)}</span>
              <span class="mono pill ${profileStrength >= 85 ? 'pill-emerald' : 'pill-accent'}">${profileStrength}%</span>
            </div>
          </div>
          <div class="progress-track">
            <div class="progress-fill" style="width:${profileStrength}%"></div>
          </div>
          <div style="display:flex; flex-wrap:wrap; gap:6px; margin-top:10px;">
            ${strengthChecks
              .map(
                (chk) => `
              <button type="button" class="pill ${chk.ok ? 'pill-emerald' : ''}" style="cursor:pointer; font-size:0.74rem; border:1px solid var(--border);" onclick="${chk.action}">
                ${chk.ok ? '✓' : '+'} ${esc(chk.label)}
              </button>
            `
              )
              .join('')}
          </div>
        </div>

        <p style="margin-top:16px; padding-top:14px; border-top:1px solid var(--border); color:var(--ink-muted); font-size:0.94rem; max-width:78ch;">
          ${esc(p.bio)}
        </p>
      </div>

      <div class="tab-strip">
        <button class="tab-btn ${profileTab === 'skills' ? 'active' : ''}" onclick="AMPRIORA_CAREER.setProfileTab('skills')">${ico('award', 14)} Skills (${p.skills.length})</button>
        <button class="tab-btn ${profileTab === 'projects' ? 'active' : ''}" onclick="AMPRIORA_CAREER.setProfileTab('projects')">${ico('zap', 14)} Projects &amp; Experience</button>
        <button class="tab-btn ${profileTab === 'credentials' ? 'active' : ''}" onclick="AMPRIORA_CAREER.setProfileTab('credentials')">${ico('shield', 14)} Education &amp; Badges</button>
      </div>

      ${tabContent}
    `;
  }

  function openEditProfileModal() {
    const p = S.get().profile;
    let draftAvatarUrl = p.avatarUrl || '';
    const initials = window.AMPRIORA_UI.initials(p.name);
    window.AMPRIORA_UI.openModal(`
      <div class="modal-card">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:18px;">
          <h2>Edit Profile, Photo &amp; Links</h2>
          <button class="btn btn-ghost btn-sm" onclick="AMPRIORA_UI.closeModal()">✕</button>
        </div>
        <form id="edit-profile-form" style="display:flex; flex-direction:column; gap:14px;">
          <div style="display:flex; align-items:center; gap:14px; flex-wrap:wrap; padding:10px 12px; border-radius:12px; background:var(--bg-subtle); border:1px solid var(--border);">
            <div id="ep-avatar-preview" class="avatar" style="width:52px; height:52px; background:var(--grad-primary); overflow:hidden; padding:0;">
              ${draftAvatarUrl ? `<img src="${esc(draftAvatarUrl)}" alt="Preview" style="width:100%; height:100%; object-fit:cover;" />` : initials}
            </div>
            <div style="flex:1; min-width:180px;">
              <label class="field-label" style="margin-bottom:4px;">Profile Photo (Optional)</label>
              <input type="file" class="input" id="ep-avatar-file" accept="image/*" style="padding:6px;" />
            </div>
            <button type="button" class="btn btn-ghost btn-sm" id="ep-avatar-clear">Remove Photo</button>
          </div>
          <div class="grid-2" style="gap:14px;">
            <div><label class="field-label">Full Name</label><input class="input" id="ep-name" value="${esc(p.name)}" required /></div>
            <div><label class="field-label">University</label><input class="input" id="ep-uni" value="${esc(p.university)}" required /></div>
          </div>
          <div><label class="field-label">Headline</label><input class="input" id="ep-head" value="${esc(p.headline)}" required /></div>
          <div class="grid-2" style="gap:14px;">
            <div><label class="field-label">Location</label><input class="input" id="ep-loc" value="${esc(p.location)}" /></div>
            <div><label class="field-label">GPA</label><input class="input" id="ep-gpa" value="${esc(p.gpa)}" /></div>
          </div>
          <div class="grid-2" style="gap:14px;">
            <div><label class="field-label">GitHub URL</label><input class="input" id="ep-gh" value="${esc(p.github || '')}" placeholder="github.com/username" /></div>
            <div><label class="field-label">LinkedIn URL</label><input class="input" id="ep-li" value="${esc(p.linkedin || '')}" placeholder="linkedin.com/in/username" /></div>
          </div>
          <div class="grid-2" style="gap:14px;">
            <div><label class="field-label">Portfolio / Reel / Drive Link</label><input class="input" id="ep-port" value="${esc(p.portfolioUrl || '')}" placeholder="youtube.com/... or portfolio URL" /></div>
            <div><label class="field-label">Availability / Status</label><input class="input" id="ep-avail" value="${esc(p.availability || '')}" placeholder="Open to Internships · 2027 Batch" /></div>
          </div>
          <div><label class="field-label">Bio</label><textarea class="textarea" rows="3" id="ep-bio">${esc(p.bio)}</textarea></div>
          <button type="submit" class="btn btn-primary">Save Changes</button>
        </form>
      </div>
    `);
    const avatarInput = document.getElementById('ep-avatar-file');
    const avatarPreview = document.getElementById('ep-avatar-preview');
    if (avatarInput) {
      avatarInput.onchange = () => {
        const file = avatarInput.files && avatarInput.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          draftAvatarUrl = String(reader.result || '');
          if (avatarPreview && draftAvatarUrl) {
            avatarPreview.innerHTML = `<img src="${esc(draftAvatarUrl)}" alt="Preview" style="width:100%; height:100%; object-fit:cover;" />`;
          }
        };
        reader.readAsDataURL(file);
      };
    }
    const avatarClear = document.getElementById('ep-avatar-clear');
    if (avatarClear) {
      avatarClear.onclick = () => {
        draftAvatarUrl = '';
        if (avatarPreview) avatarPreview.textContent = initials;
      };
    }
    document.getElementById('edit-profile-form').onsubmit = (e) => {
      e.preventDefault();
      S.updateProfileBasics({
        name: document.getElementById('ep-name').value.trim(),
        university: document.getElementById('ep-uni').value.trim(),
        headline: document.getElementById('ep-head').value.trim(),
        location: document.getElementById('ep-loc').value.trim(),
        gpa: document.getElementById('ep-gpa').value.trim(),
        github: document.getElementById('ep-gh').value.trim(),
        linkedin: document.getElementById('ep-li').value.trim(),
        portfolioUrl: document.getElementById('ep-port').value.trim(),
        availability: document.getElementById('ep-avail').value.trim(),
        avatarUrl: draftAvatarUrl,
        bio: document.getElementById('ep-bio').value.trim()
      });
      window.AMPRIORA_UI.closeModal();
      window.AMPRIORA_UI.toast('Profile, photo & links updated!');
    };
  }

  function openExperienceModal(editIdx = null) {
    const existing = typeof editIdx === 'number' ? (S.get().profile.experience || [])[editIdx] : null;
    const isEdit = Boolean(existing);
    window.AMPRIORA_UI.openModal(`
      <div class="modal-card">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:16px;">
          <h2>${isEdit ? 'Edit Experience / Role' : 'Add Experience / Role'}</h2>
          <button class="btn btn-ghost btn-sm" onclick="AMPRIORA_UI.closeModal()">✕</button>
        </div>
        <form id="add-exp-form" style="display:flex; flex-direction:column; gap:14px;">
          <div><label class="field-label">Role / Position</label><input class="input" id="ex-role" value="${esc(existing?.role || '')}" placeholder="e.g. Banking Intern, Athletics Captain, Backend Intern, Stage Lead" required /></div>
          <div class="grid-2" style="gap:12px;">
            <div><label class="field-label">Organization / Team</label><input class="input" id="ex-org" value="${esc(existing?.org || '')}" placeholder="e.g. HDFC FinLab, Campus Club" required /></div>
            <div><label class="field-label">Period</label><input class="input" id="ex-period" value="${esc(existing?.period || '')}" placeholder="e.g. May 2026 – Jul 2026" /></div>
          </div>
          <div><label class="field-label">Key Impact Bullets (separate by new line or semicolon)</label><textarea class="textarea" rows="3" id="ex-bullets" placeholder="Audited 40 MSME KYC files; Cut reporting turnaround by 25%">${esc((existing?.bullets || []).join('\n'))}</textarea></div>
          <button type="submit" class="btn btn-primary">${isEdit ? 'Save Experience Changes' : 'Add Experience (+60 XP)'}</button>
        </form>
      </div>
    `);
    document.getElementById('add-exp-form').onsubmit = (e) => {
      e.preventDefault();
      const payload = {
        role: document.getElementById('ex-role').value,
        org: document.getElementById('ex-org').value,
        period: document.getElementById('ex-period').value,
        bulletsCsv: document.getElementById('ex-bullets').value
      };
      if (isEdit) {
        S.updateExperience(editIdx, payload);
        window.AMPRIORA_UI.closeModal();
        window.AMPRIORA_UI.toast('Experience updated!');
      } else {
        S.addExperience(payload);
        window.AMPRIORA_UI.closeModal();
        window.AMPRIORA_UI.toast('Experience added (+60 XP)!');
      }
    };
  }
  const openAddExperienceModal = () => openExperienceModal(null);

  function openEducationModal(editIdx = null) {
    const existing = typeof editIdx === 'number' ? (S.get().profile.education || [])[editIdx] : null;
    const isEdit = Boolean(existing);
    window.AMPRIORA_UI.openModal(`
      <div class="modal-card">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:16px;">
          <h2>${isEdit ? 'Edit Education' : 'Add Education'}</h2>
          <button class="btn btn-ghost btn-sm" onclick="AMPRIORA_UI.closeModal()">✕</button>
        </div>
        <form id="add-edu-form" style="display:flex; flex-direction:column; gap:14px;">
          <div><label class="field-label">School / University / Academy</label><input class="input" id="edu-school" value="${esc(existing?.school || '')}" placeholder="e.g. IIIT Hyderabad" required /></div>
          <div class="grid-2" style="gap:12px;">
            <div><label class="field-label">Degree / Diploma / Certification</label><input class="input" id="edu-deg" value="${esc(existing?.degree || '')}" placeholder="e.g. B.Tech CSE / B.Com FinOps" required /></div>
            <div><label class="field-label">Period</label><input class="input" id="edu-per" value="${esc(existing?.period || '')}" placeholder="e.g. 2023 – 2027" /></div>
          </div>
          <div><label class="field-label">Highlights / GPA (Optional)</label><input class="input" id="edu-det" value="${esc(existing?.detail || '')}" placeholder="e.g. Dean’s Merit List · 9.1 GPA" /></div>
          <button type="submit" class="btn btn-primary">${isEdit ? 'Save Education Changes' : 'Save Education'}</button>
        </form>
      </div>
    `);
    document.getElementById('add-edu-form').onsubmit = (e) => {
      e.preventDefault();
      const payload = {
        school: document.getElementById('edu-school').value,
        degree: document.getElementById('edu-deg').value,
        period: document.getElementById('edu-per').value,
        detail: document.getElementById('edu-det').value
      };
      if (isEdit) {
        S.updateEducation(editIdx, payload);
        window.AMPRIORA_UI.closeModal();
        window.AMPRIORA_UI.toast('Education updated!');
      } else {
        S.addEducation(payload);
        window.AMPRIORA_UI.closeModal();
        window.AMPRIORA_UI.toast('Education added!');
      }
    };
  }
  const openAddEducationModal = () => openEducationModal(null);

  function openCertificationModal(editIdx = null) {
    const existing = typeof editIdx === 'number' ? (S.get().profile.certifications || [])[editIdx] : null;
    const isEdit = Boolean(existing);
    window.AMPRIORA_UI.openModal(`
      <div class="modal-card">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:16px;">
          <h2>${isEdit ? 'Edit Certification / License' : 'Add Certification / License'}</h2>
          <button class="btn btn-ghost btn-sm" onclick="AMPRIORA_UI.closeModal()">✕</button>
        </div>
        <form id="add-cert-form" style="display:flex; flex-direction:column; gap:14px;">
          <div><label class="field-label">Certification Title</label><input class="input" id="cert-title" value="${esc(existing?.title || '')}" placeholder="e.g. NISM Series V-A Mutual Fund, AWS SAA, NIS Coaching Diploma" required /></div>
          <div class="grid-2" style="gap:12px;">
            <div><label class="field-label">Issuing Body</label><input class="input" id="cert-issuer" value="${esc(existing?.issuer || '')}" placeholder="e.g. NISM / AWS / SAI" required /></div>
            <div><label class="field-label">Year</label><input class="input" id="cert-year" value="${esc(existing?.year || '2026')}" placeholder="2026" /></div>
          </div>
          <button type="submit" class="btn btn-primary">${isEdit ? 'Save Certification Changes' : 'Add Certification (+30 XP)'}</button>
        </form>
      </div>
    `);
    document.getElementById('add-cert-form').onsubmit = (e) => {
      e.preventDefault();
      const payload = {
        title: document.getElementById('cert-title').value,
        issuer: document.getElementById('cert-issuer').value,
        year: document.getElementById('cert-year').value
      };
      if (isEdit) {
        S.updateCertification(editIdx, payload);
        window.AMPRIORA_UI.closeModal();
        window.AMPRIORA_UI.toast('Certification updated!');
      } else {
        S.addCertification(payload);
        window.AMPRIORA_UI.closeModal();
        window.AMPRIORA_UI.toast('Certification added (+30 XP)!');
      }
    };
  }
  const openAddCertificationModal = () => openCertificationModal(null);

  function openAchievementModal(editIdx = null) {
    const existing = typeof editIdx === 'number' ? (S.get().profile.achievements || [])[editIdx] : '';
    const isEdit = typeof editIdx === 'number' && existing !== undefined;
    window.AMPRIORA_UI.openModal(`
      <div class="modal-card">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:16px;">
          <h2>${isEdit ? 'Edit Achievement / Award' : 'Add Achievement / Award'}</h2>
          <button class="btn btn-ghost btn-sm" onclick="AMPRIORA_UI.closeModal()">✕</button>
        </div>
        <form id="add-ach-form" style="display:flex; flex-direction:column; gap:14px;">
          <div><label class="field-label">Achievement Title</label><input class="input" id="ach-text" value="${esc(existing || '')}" placeholder="e.g. Finalist at National FinTech Case Challenge 2026" required /></div>
          <button type="submit" class="btn btn-primary">${isEdit ? 'Save Achievement Changes' : 'Add Achievement (+35 XP)'}</button>
        </form>
      </div>
    `);
    document.getElementById('add-ach-form').onsubmit = (e) => {
      e.preventDefault();
      const val = document.getElementById('ach-text').value;
      if (isEdit) {
        S.updateAchievement(editIdx, val);
        window.AMPRIORA_UI.closeModal();
        window.AMPRIORA_UI.toast('Achievement updated!');
      } else {
        S.addAchievement(val);
        window.AMPRIORA_UI.closeModal();
        window.AMPRIORA_UI.toast('Achievement added (+35 XP)!');
      }
    };
  }
  const openAddAchievementModal = () => openAchievementModal(null);

  function openClearProfileModal() {
    window.AMPRIORA_UI.openModal(`
      <div class="modal-card">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
          <h2>Clear Profile Sections?</h2>
          <button class="btn btn-ghost btn-sm" onclick="AMPRIORA_UI.closeModal()">✕</button>
        </div>
        <p style="font-size:0.88rem; color:var(--ink-muted); margin-bottom:16px;">
          This clears demo Skills, Projects, Experience, Education, Certifications, Achievements, and Links while keeping your account name, email, and Career Goal.
        </p>
        <div style="display:flex; justify-content:flex-end; gap:10px;">
          <button type="button" class="btn btn-ghost btn-sm" onclick="AMPRIORA_UI.closeModal()">Cancel</button>
          <button type="button" class="btn btn-primary btn-sm" style="background:var(--coral);" onclick="AMPRIORA_STATE.clearProfileSections(); AMPRIORA_UI.closeModal(); AMPRIORA_UI.toast('Profile cleared — ready for your resume or manual entries!');">Clear Profile</button>
        </div>
      </div>
    `);
  }

  function copyProfileSummary() {
    const p = S.get().profile;
    const comp = S.getDreamCompany();
    const rd = S.computeReadiness(comp);
    const lines = [
      `${p.name} — ${p.headline}`,
      `${p.university} | ${p.location} | GPA ${p.gpa}`,
      `Target: ${rd.hasTarget ? `${comp.company} (${comp.role}) · ${rd.overallPct}% Fit` : 'Not selected yet'}`,
      p.availability ? `Status: ${p.availability}` : '',
      `Top Skills: ${(p.skills || []).slice(0, 6).map((s) => `${s.name} (${s.level}%)`).join(', ') || 'None yet'}`,
      `Projects (${(p.projects || []).length}): ${(p.projects || []).map((pr) => pr.title).join('; ') || 'None yet'}`,
      `Experience (${(p.experience || []).length}): ${(p.experience || []).map((ex) => `${ex.role} @ ${ex.org}`).join('; ') || 'None yet'}`,
      `Achievements (${(p.achievements || []).length}): ${(p.achievements || []).join('; ') || 'None yet'}`,
      [p.github, p.linkedin, p.portfolioUrl].filter(Boolean).join(' | ')
    ]
      .filter(Boolean)
      .join('\n');
    try {
      navigator.clipboard?.writeText(lines);
    } catch (_) {}
    window.AMPRIORA_UI.toast('Copied recruiter-ready Profile Summary to clipboard!');
    return lines;
  }

  function openReextractResumeModal() {
    window.AMPRIORA_UI.openModal(`
      <div class="modal-card">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
          <h2>Analyze &amp; Sync Resume</h2>
          <button class="btn btn-ghost btn-sm" onclick="AMPRIORA_UI.closeModal()">✕</button>
        </div>
        <p style="font-size:0.85rem; color:var(--ink-muted); margin-bottom:12px;">Upload a <strong>.pdf</strong>, <strong>.docx</strong>, <strong>.txt</strong>, or <strong>.md</strong> resume (or paste resume text below) to analyze Skills, Projects, Experience, Achievements &amp; Education.</p>
        <form id="reextract-form" style="display:flex; flex-direction:column; gap:12px;">
          <div>
            <label class="field-label">Upload Resume File (.pdf / .docx / .txt / .md)</label>
            <input type="file" class="input" id="re-file" accept=".pdf,.docx,.txt,.md" />
          </div>
          <div id="re-status" style="display:none; padding:9px 12px; border-radius:10px; font-size:0.82rem; border:1px solid var(--border); background:var(--bg-subtle);"></div>
          <textarea class="textarea" rows="7" id="re-text" placeholder="Skills: Python, SQL, KYC Compliance&#10;&#10;Experience&#10;Credit Risk Intern — HDFC Bank (2026)&#10;- Audited 120+ MSME loan files&#10;&#10;Projects&#10;MSME Loan Audit Dashboard — SQL, Python&#10;- Built automated credit risk scorer"></textarea>
          <label style="display:flex; align-items:center; gap:8px; font-size:0.82rem; color:var(--ink-muted); cursor:pointer;">
            <input type="checkbox" id="re-replace" checked />
            <span>Replace current Profile sections (Skills, Projects, Experience, Achievements, Education) with this resume</span>
          </label>
          <label style="display:flex; align-items:center; gap:8px; font-size:0.82rem; color:var(--ink-muted); cursor:pointer;">
            <input type="checkbox" id="re-auto" checked />
            <span>Auto-analyze &amp; update Profile immediately after uploading a file</span>
          </label>
          <button type="submit" id="re-submit-btn" class="btn btn-primary">Analyze &amp; Sync Profile →</button>
        </form>
      </div>
    `);
    const fileInput = document.getElementById('re-file');
    const statusBox = document.getElementById('re-status');
    const submitBtn = document.getElementById('re-submit-btn');
    const runSync = async (rawText, fileName = '') => {
      const replaceExisting = document.getElementById('re-replace').checked;
      const shouldRunCalibration = !S.get().profile?.calibrationCompleted;
      const res = S.extractResumeIntoProfile(rawText, replaceExisting, {
        preserveAccountIdentity: true,
        resetCalibration: shouldRunCalibration
      });
      window.AMPRIORA_UI.closeModal();
      const label = fileName ? `${fileName}: ` : '';
      window.AMPRIORA_UI.toast(
        `Analyzed ${label}${res.skillsCount} skill(s), ${res.projectsCount} project(s), ${res.experienceCount} experience & ${res.achievementsCount || 0} achievement(s)!`
      );
      if (
        shouldRunCalibration &&
        S.get().authRole === 'student' &&
        typeof window !== 'undefined' &&
        window.location &&
        /^https?:/i.test(window.location.protocol)
      ) {
        try {
          if (res?.syncPromise) {
            await Promise.race([res.syncPromise, new Promise((r) => setTimeout(r, 2200))]);
          }
        } catch (_) {}
        window.location.href = 'calibration.html';
      }
    };
    if (fileInput) {
      fileInput.onchange = async () => {
        const file = fileInput.files && fileInput.files[0];
        if (!file) return;
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = 'Reading & Analyzing Resume…';
        }
        if (statusBox) {
          statusBox.style.display = 'block';
          statusBox.style.color = 'var(--ink-muted)';
          statusBox.textContent = `Reading ${file.name}…`;
        }
        try {
          const { text, warning } = await S.extractTextFromResumeFile(file);
          if (text && text.trim()) {
            const ta = document.getElementById('re-text');
            if (ta) ta.value = text;
            const parsedSummary = typeof S.previewResumeParse === 'function'
              ? S.previewResumeParse(text, file.name)
              : null;
            const breakdown = parsedSummary
              ? ` → ${parsedSummary.skills.length} skills, ${parsedSummary.projects.length} projects, ${parsedSummary.experience.length} exp, ${parsedSummary.education.length} edu`
              : '';
            if (statusBox) {
              statusBox.style.color = 'var(--emerald)';
              statusBox.textContent = `✓ Extracted ${text.trim().length} characters from ${file.name}${breakdown}.`;
            }
            if (document.getElementById('re-auto')?.checked) {
              runSync(text, file.name);
              return;
            }
            window.AMPRIORA_UI.toast(`Loaded text from ${file.name}${breakdown} — click Analyze & Sync Profile!`);
          } else {
            const msg = warning || `No selectable text found in ${file.name}. Please paste your resume text below.`;
            if (statusBox) {
              statusBox.style.color = 'var(--coral)';
              statusBox.textContent = msg;
            }
            window.AMPRIORA_UI.toast(msg);
          }
        } catch (err) {
          console.error('[AMPRIORA Resume Upload Error]', err);
          const detail = err && err.message ? ` (${err.message})` : '';
          const msg = `Failed to read ${file.name}${detail}. Please paste your resume text below.`;
          if (statusBox) {
            statusBox.style.color = 'var(--coral)';
            statusBox.textContent = msg;
          }
          window.AMPRIORA_UI.toast(msg);
        } finally {
          if (submitBtn && document.getElementById('re-submit-btn')) {
            submitBtn.disabled = false;
            submitBtn.textContent = 'Analyze & Sync Profile →';
          }
        }
      };
    }
    document.getElementById('reextract-form').onsubmit = (e) => {
      e.preventDefault();
      const rawVal = (document.getElementById('re-text')?.value || '').trim();
      if (rawVal.length < 15) {
        if (statusBox) {
          statusBox.style.display = 'block';
          statusBox.style.color = 'var(--coral)';
          statusBox.textContent = 'Please upload a readable .pdf/.docx/.txt file or paste at least 15 characters of resume text above.';
        }
        window.AMPRIORA_UI.toast('Please upload a readable resume or paste your resume text first.');
        return;
      }
      runSync(rawVal, fileInput?.files?.[0]?.name || '');
    };
  }

  function openAddSkillModal() {
    const presets = D.nonTechSkillPresets || [];
    window.AMPRIORA_UI.openModal(`
      <div class="modal-card">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:18px;">
          <h2>Add Tech or Non-Tech Skill</h2>
          <button class="btn btn-ghost btn-sm" onclick="AMPRIORA_UI.closeModal()">✕</button>
        </div>
        <form id="add-skill-form" style="display:flex; flex-direction:column; gap:14px;">
          <div><label class="field-label">Skill Name</label><input class="input" id="as-name" placeholder="e.g. Kubernetes, Banking KYC, Football Coaching, Kathak Dance" required /></div>
          <div class="grid-2" style="gap:14px;">
            <div><label class="field-label">Proficiency (%)</label><input class="input" id="as-lvl" type="number" min="10" max="95" value="72" /></div>
            <div>
              <label class="field-label">Category / Sector</label>
              <select class="select" id="as-cat">
                <option value="Technical">Technical</option>
                <option value="Banking">Banking</option>
                <option value="Sports">Sports</option>
                <option value="Dance & Arts">Dance &amp; Arts</option>
                <option value="Soft Skills">Soft Skills</option>
              </select>
            </div>
          </div>
          <button type="submit" class="btn btn-primary">Add Skill</button>
        </form>
        ${
          presets.length
            ? `
          <div style="margin-top:18px; padding-top:16px; border-top:1px solid var(--border);">
            <div class="field-label" style="margin-bottom:8px;">Quick 1-Click Non-Tech Skill Presets</div>
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              ${presets
                .map(
                  (pr) => `
                <button type="button" class="btn btn-outline btn-sm"
                  onclick="AMPRIORA_STATE.addSkill('${esc(pr.name)}', ${pr.level}, '${esc(pr.category)}'); AMPRIORA_UI.closeModal(); AMPRIORA_UI.toast('Added ${esc(pr.name)} (${esc(pr.category)})!');">
                  + ${esc(pr.name)} <span class="mono" style="opacity:0.65;">(${esc(pr.category)})</span>
                </button>
              `
                )
                .join('')}
            </div>
          </div>
        `
            : ''
        }
      </div>
    `);
    document.getElementById('add-skill-form').onsubmit = (e) => {
      e.preventDefault();
      S.addSkill(
        document.getElementById('as-name').value,
        document.getElementById('as-lvl').value,
        document.getElementById('as-cat').value
      );
      window.AMPRIORA_UI.closeModal();
      window.AMPRIORA_UI.toast('Skill added!');
    };
  }

  function openProjectModal(editId = null) {
    const existing = editId ? (S.get().profile.projects || []).find((pr) => pr.id === editId) : null;
    const isEdit = Boolean(existing);
    window.AMPRIORA_UI.openModal(`
      <div class="modal-card">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:18px;">
          <h2>${isEdit ? 'Edit Project' : 'Add Project'}</h2>
          <button class="btn btn-ghost btn-sm" onclick="AMPRIORA_UI.closeModal()">✕</button>
        </div>
        <form id="add-proj-form" style="display:flex; flex-direction:column; gap:14px;">
          <div><label class="field-label">Project Title</label><input class="input" id="ap-title" value="${esc(existing?.title || '')}" placeholder="e.g. RateGuard — API Rate Limiter" required /></div>
          <div><label class="field-label">Tech / Domain Stack (comma-separated)</label><input class="input" id="ap-stack" value="${esc((existing?.stack || ['Java', 'Redis', 'Docker']).join(', '))}" required /></div>
          <div><label class="field-label">Impact</label><textarea class="textarea" rows="3" id="ap-impact" placeholder="Handled 15k req/sec with token bucket sliding windows..." required>${esc(existing?.impact || '')}</textarea></div>
          <div><label class="field-label">URL</label><input class="input" id="ap-link" value="${esc(existing?.link && existing.link !== '#' ? existing.link : '')}" placeholder="github.com/..." /></div>
          <button type="submit" class="btn btn-primary">${isEdit ? 'Save Project Changes' : 'Publish Project'}</button>
        </form>
      </div>
    `);
    document.getElementById('add-proj-form').onsubmit = (e) => {
      e.preventDefault();
      const payload = {
        title: document.getElementById('ap-title').value.trim(),
        stack: document.getElementById('ap-stack').value,
        impact: document.getElementById('ap-impact').value.trim(),
        link: document.getElementById('ap-link').value.trim()
      };
      if (isEdit) {
        S.updateProject(editId, payload);
        window.AMPRIORA_UI.closeModal();
        window.AMPRIORA_UI.toast('Project updated!');
      } else {
        S.addProject(payload);
        window.AMPRIORA_UI.closeModal();
        window.AMPRIORA_UI.toast('Project published!');
      }
    };
  }
  const openAddProjectModal = () => openProjectModal(null);

  /* ---------------- MODULE 4: DREAM COMPANY TRACK + WHAT-IF CAREER GPS ---------------- */
  function getGpsScenariosForCompany(company) {
    const reqs = company?.requiredSkills || [];
    return reqs.slice(0, 5).map((req, idx) => ({
      id: `gps-${company.id}-${idx}`,
      label: `+ ${req.name} (+${idx === 0 ? 22 : 18}%)`,
      skill: req.name,
      delta: idx === 0 ? 22 : 18,
      weeks: idx < 2 ? 2 : 1
    }));
  }

  function computeSimulatedReadiness(company, activeScenarios = []) {
    let weightedSum = 0;
    let totalWeight = 0;
    company.requiredSkills.forEach((req) => {
      const base = S.getSkillLevel(req.name);
      const verifiedBonus = S.isSkillVerified(req.name) ? 5 : 0;
      const simDelta = activeScenarios
        .filter((sc) => simBoosts.includes(sc.id) && sc.skill.toLowerCase() === req.name.toLowerCase())
        .reduce((a, b) => a + b.delta, 0);
      const effective = Math.min(100, base + verifiedBonus + simDelta);
      weightedSum += Math.min(1, effective / req.target) * req.weight;
      totalWeight += req.weight;
    });
    const allTasks = company.roadmap.flatMap((p) => p.tasks);
    const doneTasks = allTasks.filter((t) => S.get().completedRoadmapTasks.includes(t.id));
    const roadmapPct = allTasks.length ? Math.round((doneTasks.length / allTasks.length) * 100) : 0;
    const skillMatchPct = totalWeight ? Math.round((weightedSum / totalWeight) * 100) : 0;
    return Math.min(100, Math.round(skillMatchPct * 0.78 + roadmapPct * 0.22));
  }

  const SKILL_ASSESSMENT_MAP = {
    python: 'python',
    'sql & data analytics': 'data-analyst',
    'data analytics': 'data-analyst',
    'javascript & react': 'frontend-react',
    'git & ci/cd': 'cloud-devops',
    java: 'java',
    'c++': 'cpp',
    'data structures & algorithms': 'dsa',
    'system design': 'sysdesign',
    'banking & financial literacy': 'banking',
    'financial modeling': 'financial-modeling',
    'kyc & compliance operations': 'banking-kyc-ops',
    'financial risk & accounting': 'banking-risk',
    'statutory audit & gst': 'ca-audit',
    'team sports & athletics': 'sports',
    'sports nutrition': 'sports-nutrition',
    'sports conditioning & nutrition': 'sports-analytics',
    'strength & rehab': 'sports-rehab',
    'biomechanics & telemetry': 'sports-biomechanics',
    'dance & stage choreography': 'dance',
    'stage lighting & sound': 'dance-sound-light',
    'stage blocking & production': 'dance-production',
    'dance pedagogy': 'dance-pedagogy',
    'classical tala & abhinaya': 'dance-classical'
  };

  function resolveAssessmentForSkill(skillName, sectorHint = '') {
    const s = String(skillName || '').trim().toLowerCase();
    const sec = String(sectorHint || '').trim().toLowerCase();
    if (!s) return null;
    if (SKILL_ASSESSMENT_MAP[s]) return SKILL_ASSESSMENT_MAP[s];
    if (/(system design|architecture|rest api|node\.?js|\bnode\b|express|backend|microserv|\bapi\b)/.test(s)) return 'sysdesign';
    if (/(react|next\.?js|angular|vue|frontend|front-end|html|css|tailwind|javascript|typescript|\bdom\b|web dev)/.test(s)) return 'frontend-react';
    if (/(python|django|flask|pandas|numpy|ai\b|ml\b|machine learning|llm|nlp|genai|deep learning|prompt)/.test(s)) return 'python';
    if (/(sql|mysql|postgres|analytics|data visual|tableau|power bi|bi\b|database)/.test(s)) return 'data-analyst';
    if (/(git|ci\/cd|docker|kubernetes|aws|azure|gcp|cloud|devops|linux|deploy)/.test(s)) return 'cloud-devops';
    if (/(java\b|spring)/.test(s)) return 'java';
    if (/(c\+\+|\bcpp\b)/.test(s)) return 'cpp';
    if (/(dsa|data structure|algorithm|competitive|problem solving|leetcode)/.test(s)) return 'dsa';
    if (/(kyc|aml|compliance|sanction|edd|cdd|anti-money)/.test(s)) return 'banking-kyc-ops';
    if (/(audit|accounting|tax|gst|ifrs|chartered|\bca\b|ledger|balance sheet)/.test(s)) return 'ca-audit';
    if (/(risk|credit|basel|underwriting|var\b|npv|fraud)/.test(s)) return 'banking-risk';
    if (/(excel|modeling|valuation|dcf|financial model|forecast)/.test(s)) return 'financial-modeling';
    if (/(bank|finance|fintech|rbi|liquidity|treasury)/.test(s)) return 'banking';
    if (/(nutrition|hydration|macro|diet|conditioning)/.test(s)) return 'sports-nutrition';
    if (/(rehab|injury|recovery|physio|acl|sprain)/.test(s)) return 'sports-rehab';
    if (/(biomech|kinematic|gait|sprint mechanics|telemetry)/.test(s)) return 'sports-biomechanics';
    if (/(sports analytics|xg\b|expected goals|match performance|scouting)/.test(s)) return 'sports-analytics';
    if (/(sport|athlet|cricket|football|tournament|fitness)/.test(s)) return 'sports';
    if (/(classical|kathak|bharatanatyam|abhinaya|tala|laya|mudra)/.test(s)) return 'dance-classical';
    if (/(sound|light|dmx|cue|stagecraft|audio cue)/.test(s)) return 'dance-sound-light';
    if (/(pedagogy|teaching|curriculum|dance class)/.test(s)) return 'dance-pedagogy';
    if (/(production|rehearsal|blocking|backstage)/.test(s)) return 'dance-production';
    if (/(dance|choreo|performing|rhythm|phrasing)/.test(s)) return 'dance';
    if (sec === 'banking' && /communication|domain/.test(s)) return null;
    return null;
  }

  function getRemainingPathTo100(company, readiness) {
    const st = S.get();
    const sprintSubs = st.sprintSubmissions || {};
    const items = [];
    readiness.gaps
      .filter((g) => (g.remainingNeeded ?? g.delta) > 0)
      .forEach((g) => {
        const needed = g.remainingNeeded ?? g.delta;
        const lower = g.name.toLowerCase();
        const assessId = resolveAssessmentForSkill(g.name, company.sector);
        const assess = assessId ? (D.assessments || []).find((a) => a.id === assessId) : null;
        const matchingSprint = S.getAllProofSprints().find(
          (sp) => sp.skillBoost && sp.skillBoost.toLowerCase() === lower && sprintSubs[sp.id]?.status !== 'Verified'
        );

        if (assess && !g.verified) {
          items.push({
            skill: g.name,
            needed,
            target: g.target,
            kind: 'Proctored Assessment',
            title: assess.name,
            detail: `Pass at ${assess.passingPct}%+ for ✓ Verified (+5 bonus) & skill boost toward ${g.target}%`,
            btnLabel: 'Take Assessment →',
            action: `AMPRIORA_GROWTH.openAssessmentById('${assess.id}', '${esc(g.name)}')`
          });
        } else if (matchingSprint) {
          items.push({
            skill: g.name,
            needed,
            target: g.target,
            kind: '48h Mini Project',
            title: matchingSprint.title,
            detail: `Complete mini project (+12% ${g.name}) to close the remaining ${needed}% gap`,
            btnLabel: 'Open Mini Project →',
            action: `AMPRIORA_STATE.setView('proof-sprints')`
          });
        } else if (lower.includes('communication') || lower.includes('star') || lower.includes('speaking')) {
          items.push({
            skill: g.name,
            needed,
            target: g.target,
            kind: 'Speaking & HR Test',
            title: 'Speaking Practice & HR Interview Test',
            detail: `Needs +${needed}% (${g.current}% → ${g.target}%) via Speaking Practice or HR Mock`,
            btnLabel: 'Practice Test →',
            action: `AMPRIORA_STATE.setView('personality')`
          });
        } else if (lower.includes('aptitude') || lower.includes('quantitative') || lower.includes('excel')) {
          items.push({
            skill: g.name,
            needed,
            target: g.target,
            kind: 'Aptitude Test',
            title: 'Quantitative & DI Section Test',
            detail: `Needs +${needed}% (${g.current}% → ${g.target}%) via IndiaBIX-style Aptitude test`,
            btnLabel: 'Open Aptitude →',
            action: `AMPRIORA_STATE.setView('interview-aptitude')`
          });
        } else {
          items.push({
            skill: g.name,
            needed,
            target: g.target,
            kind: 'Domain Mastery Test',
            title: `${g.name} Verification Quiz`,
            detail: `Needs +${needed}% (${g.effective ?? g.current}% → ${g.target}%) to unlock 100% Fit`,
            btnLabel: 'Take Quick Test →',
            action: `AMPRIORA_CAREER.openSkillMasteryQuiz('${esc(g.name)}', ${g.target})`
          });
        }
      });
    return items;
  }

  function getHiringBlueprint(company) {
    const sec = company?.sector || 'Tech';
    const roleLower = (company?.role || '').toLowerCase();
    if (sec === 'Banking') {
      return [
        { step: 'Round 01', name: 'Quantitative Aptitude & DI Screening', detail: 'Timed speed math, ratios, percentages & tabular data interpretation.', view: 'interview-aptitude', cta: 'Practice Aptitude →' },
        { step: 'Round 02', name: 'KYC, Financial Risk & Case Audit', detail: 'Compliance scenarios, balance sheet ratios, credit risk & NPA checks.', view: 'assessments', cta: 'Banking Test →' },
        { step: 'Round 03', name: 'Client Advisory & Banking HR Panel', detail: 'Escalation empathy, STAR behavioral answers & confidence clarity.', view: 'personality', cta: 'Speaking Practice →' }
      ];
    }
    if (sec === 'Sports') {
      return [
        { step: 'Round 01', name: 'Athletic Science & Rules Evaluation', detail: 'Energy systems, periodization, injury first-aid (R.I.C.E.) & scoring.', view: 'assessments', cta: 'Sports Test →' },
        { step: 'Round 02', name: 'League Ops / Match Telemetry Case', detail: 'Tournament bracket scheduling, workload metrics & 48h ops mini project.', view: 'proof-sprints', cta: 'Sports Project →' },
        { step: 'Round 03', name: 'Team Briefing & Leadership Panel', detail: 'Composure under pressure, locker-room briefings & coach STAR drills.', view: 'personality', cta: 'Practice Briefing →' }
      ];
    }
    if (sec === 'Dance & Arts') {
      return [
        { step: 'Round 01', name: 'Technique, Phrasing & Choreography Check', detail: '8-count musicality, stage directions, warmup safety & blocking.', view: 'assessments', cta: 'Dance Test →' },
        { step: 'Round 02', name: 'Cue Sheet & Stage Production Showcase', detail: 'Lighting/audio cue alignment, staggered formations & 48h stage mini project.', view: 'proof-sprints', cta: 'Stage Project →' },
        { step: 'Round 03', name: 'Audition Reel & Director Pitch', detail: 'Digital Portfolio pitch & creative leadership storytelling.', view: 'personality', cta: 'Audition Pitch →' }
      ];
    }
    if (roleLower.includes('product') || roleLower.includes('analyst')) {
      return [
        { step: 'Round 01', name: 'SQL Funnel & Quantitative Screening', detail: 'Cohort queries, A/B testing metrics, probability & DI problems.', view: 'interview-aptitude', cta: 'Aptitude & DI →' },
        { step: 'Round 02', name: 'Product Sense & Root-Cause Case', detail: 'PRD scoping, North-Star metric design & structured tradeoffs.', view: 'interview-gd', cta: 'GD / Case Room →' },
        { step: 'Round 03', name: 'Stakeholder & Executive Pitch', detail: 'STAR ownership examples & crisp 60-second delivery.', view: 'personality', cta: 'Speaking Practice →' }
      ];
    }
    return [
      { step: 'Round 01', name: 'Online Coding & Core CS Assessment', detail: 'Verified DSA, language internals, and edge-case debugging.', view: 'assessments', cta: 'Take Coding Test →' },
      { step: 'Round 02', name: `${company.role.split('(')[0].trim()} Depth Round`, detail: 'Architecture, distributed scaling, security, or 48h mini project proof.', view: 'proof-sprints', cta: 'Open 48h Project →' },
      { step: 'Round 03', name: 'Engineering Culture & HR Interview', detail: 'System explanations, STAR ownership stories & confident speaking.', view: 'interview-hr', cta: 'HR Prep →' }
    ];
  }

  function renderDreamTrack() {
    const st = S.get();
    const allTracks = S.getAllTracks();
    const company = S.getDreamCompany();
    const readiness = S.computeReadiness(company);
    const hasOtherSector = allTracks.some((c) => (c.sector || 'Tech') === 'Other');
    const sectorTabs = hasOtherSector
      ? ['All', 'Tech', 'Banking', 'Sports', 'Dance & Arts', 'Other']
      : ['All', 'Tech', 'Banking', 'Sports', 'Dance & Arts'];

    const q = trackSearchQuery.trim().toLowerCase();
    const visibleTracks = allTracks
      .filter((c) => {
        const sec = c.sector || 'Tech';
        const secOk = trackSectorFilter === 'All' || sec === trackSectorFilter;
        if (!secOk) return false;
        if (!q) return true;
        return (
          c.company.toLowerCase().includes(q) ||
          c.role.toLowerCase().includes(q) ||
          (c.location || '').toLowerCase().includes(q) ||
          sec.toLowerCase().includes(q) ||
          (c.requiredSkills || []).some((sk) => sk.name.toLowerCase().includes(q))
        );
      })
      .map((c) => ({ track: c, fit: S.computeReadiness(c).overallPct }))
      .sort((a, b) => {
        if (trackSortMode === 'az') return a.track.company.localeCompare(b.track.company);
        if (trackSortMode === 'sector') return (a.track.sector || 'Tech').localeCompare(b.track.sector || 'Tech');
        return b.fit - a.fit;
      })
      .map((x) => x.track);

    const compareCompany =
      allTracks.find((c) => c.id === compareTrackId && c.id !== company.id) ||
      allTracks.find((c) => c.id !== company.id) ||
      company;
    const compareReadiness = S.computeReadiness(compareCompany);

    const activeScenarios = readiness.hasTarget ? getGpsScenariosForCompany(company) : [];
    const simPct = readiness.hasTarget ? computeSimulatedReadiness(company, activeScenarios) : 0;
    const simGain = readiness.hasTarget ? Math.max(0, simPct - readiness.overallPct) : 0;
    const simWeeks = activeScenarios.filter((s) => simBoosts.includes(s.id)).reduce((a, b) => a + b.weeks, 0);
    const unlockedRoles = allTracks.filter((c) => computeSimulatedReadiness(c, activeScenarios) >= 75).length;
    const estHoursTo85 = readiness.hasTarget ? Math.max(2, readiness.gaps.filter((g) => g.delta > 0).length * 4) : 0;
    const remainingPath = readiness.hasTarget ? getRemainingPathTo100(company, readiness) : [];

    const totalGapHours = Math.max(
      0,
      readiness.gaps.filter((g) => (g.remainingNeeded ?? g.delta) > 0).length * 5 +
        (readiness.totalCount - readiness.doneCount) * 3
    );
    const weeksTo100 = totalGapHours === 0 ? 0 : Math.max(1, Math.ceil(totalGapHours / Math.max(4, weeklyStudyHours)));
    const targetReadyDate =
      weeksTo100 === 0
        ? 'Ready Today'
        : new Date(Date.now() + weeksTo100 * 7 * 86400000).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric'
          });

    return `
      <div class="view-header">
        <div>
          <span class="pill pill-lime">Career Goal Planner · Tech &amp; Non-Tech</span>
          <h1 style="margin-top:8px;">Career Goal &amp; Roadmap</h1>
          <p>Search, compare roles side-by-side, train directly for live Mentor/Company jobs, or add any custom company to reach 100% Fit.</p>
        </div>
        <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
          <button class="btn btn-primary btn-sm" onclick="AMPRIORA_CAREER.openCustomTrackModal()">+ Set Personal Target Goal</button>
          <button class="btn btn-outline btn-sm" onclick="AMPRIORA_UI.openAICoachModal('dream_track')">✨ AI Strategist</button>
          <button class="btn ${showComparePanel ? 'btn-lime' : 'btn-outline'} btn-sm" onclick="AMPRIORA_CAREER.toggleComparePanel()">
            ${showComparePanel ? '✓ Comparing 2 Roles' : '⚖ Compare 2 Roles'}
          </button>
          <button class="btn btn-outline btn-sm" onclick="AMPRIORA_CAREER.exportDreamRoadmap()">Print / Copy Roadmap</button>
        </div>
      </div>

      ${
        (st.postedOpportunities || []).length > 0
          ? `
        <div id="dream-live-postings" class="card" style="margin-bottom:22px; border:2px solid rgba(5,150,105,0.35); background:linear-gradient(135deg, color-mix(in srgb, var(--emerald-soft) 55%, var(--bg-card)), var(--bg-card));">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:14px;">
            <div>
              <span class="pill pill-emerald">● Live Company &amp; Mentor Openings — Visible to All Students (${st.postedOpportunities.length})</span>
              <h2 style="font-size:1.2rem; margin-top:6px;">Turn a Live Job or Internship into Your Career Goal</h2>
            </div>
            <button class="btn btn-outline btn-sm" onclick="AMPRIORA_STATE.setView('opportunities')">View All in Opportunities →</button>
          </div>
          <div class="grid-2" style="gap:12px;">
            ${st.postedOpportunities
              .slice(0, 4)
              .map((opp) => {
                const liveTrackId = `live-opp-${opp.id}`;
                const isSelected = company.id === liveTrackId;
                const matchPct = S.computeOpportunityMatch(opp);
                const applied = (st.appliedOpportunities || []).includes(opp.id);
                return `
              <div style="padding:14px; border-radius:14px; background:var(--bg-subtle); border:1px solid ${isSelected ? 'var(--accent-2)' : 'var(--border)'}; display:flex; flex-direction:column; gap:8px;">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; flex-wrap:wrap;">
                  <span class="pill pill-emerald" style="font-size:0.68rem;">LIVE ${esc((opp.type || 'Job').toUpperCase())}</span>
                  <span class="mono pill ${matchPct >= 75 ? 'pill-lime' : 'pill-accent'}" style="font-size:0.72rem;">${matchPct}% Match</span>
                </div>
                <div>
                  <strong style="font-size:0.98rem;">${esc(opp.title)}</strong>
                  <div style="font-size:0.82rem; color:var(--accent-2); font-weight:600;">${esc(opp.org)} · ${esc(opp.location)} · ${esc(opp.stipend)}</div>
                  <div style="font-size:0.75rem; color:var(--ink-faint); margin-top:2px;">Posted by ${esc(opp.postedBy || 'Company Portal')} · ${esc(opp.deadline)}</div>
                </div>
                <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:auto;">
                  <button type="button" class="btn btn-sm ${isSelected ? 'btn-lime' : 'btn-primary'}" onclick="AMPRIORA_CAREER.selectTrack('${liveTrackId}')">
                    ${isSelected ? '✓ Active in Matrix Below' : 'Prepare in Career Goal →'}
                  </button>
                  <button type="button" class="btn btn-sm btn-outline" onclick="AMPRIORA_CAREER.openRejectionShieldModal('${opp.id}')">
                    ${applied ? '✓ Applied · Check Fit' : 'Check Eligibility & Apply'}
                  </button>
                </div>
              </div>
            `;
              })
              .join('')}
          </div>
        </div>
      `
          : ''
      }

      <div style="display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap; margin-bottom:18px;">
        <div class="tab-strip" style="margin-bottom:0;">
          ${sectorTabs
            .map((sec) => {
              const cnt = sec === 'All' ? allTracks.length : allTracks.filter((c) => (c.sector || 'Tech') === sec).length;
              return `
            <button class="tab-btn ${trackSectorFilter === sec ? 'active' : ''}"
              onclick="AMPRIORA_CAREER.setTrackSectorFilter('${sec}')">${sec} (${cnt})</button>
          `;
            })
            .join('')}
        </div>

        <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap; flex:1; justify-content:flex-end; min-width:260px;">
          <input class="input" id="dream-track-search" style="max-width:270px; padding:8px 12px;"
            placeholder="Search company, role, skill, city…"
            value="${esc(trackSearchQuery)}"
            oninput="AMPRIORA_CAREER.setTrackSearch(this.value, this.selectionStart)" />
          <select class="select" style="width:auto; padding:8px 12px;" aria-label="Sort Dream Tracks"
            onchange="AMPRIORA_CAREER.setTrackSort(this.value)">
            <option value="fit" ${trackSortMode === 'fit' ? 'selected' : ''}>Sort: Highest Fit %</option>
            <option value="az" ${trackSortMode === 'az' ? 'selected' : ''}>Sort: A–Z</option>
            <option value="sector" ${trackSortMode === 'sector' ? 'selected' : ''}>Sort: Field / Sector</option>
          </select>
        </div>
      </div>

      ${
        showComparePanel
          ? (() => {
              const skillsA = new Set((company.requiredSkills || []).map((s) => s.name));
              const skillsB = new Set((compareCompany.requiredSkills || []).map((s) => s.name));
              const shared = [...skillsA].filter((s) => skillsB.has(s));
              const onlyA = [...skillsA].filter((s) => !skillsB.has(s));
              const onlyB = [...skillsB].filter((s) => !skillsA.has(s));
              const closerName = readiness.overallPct >= compareReadiness.overallPct ? company.company : compareCompany.company;
              return `
          <div id="dream-compare-panel" class="card" style="margin-bottom:24px; border:2px solid var(--accent-2);">
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:16px;">
              <div>
                <span class="pill pill-lime">Side-by-Side Comparison</span>
                <h2 style="font-size:1.25rem; margin-top:6px;">${esc(company.company)} vs. ${esc(compareCompany.company)}</h2>
              </div>
              <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
                ${
                  allTracks.filter((t) => t.id !== company.id).length
                    ? `<label class="field-label" style="margin-bottom:0;">Compare against:</label>
                       <select class="select" style="width:auto;" onchange="AMPRIORA_CAREER.setCompareTrack(this.value)">
                         ${allTracks
                           .filter((t) => t.id !== company.id)
                           .map((t) => `<option value="${t.id}" ${t.id === compareCompany.id ? 'selected' : ''}>${esc(t.company)} — ${esc(t.role.split('(')[0].trim())}</option>`)
                           .join('')}
                       </select>`
                    : `<span style="font-size:0.8rem; color:var(--ink-muted);">Set 2+ Personal Goals or wait for live Mentor/Company jobs to compare</span>`
                }
                <button class="btn btn-ghost btn-sm" onclick="AMPRIORA_CAREER.toggleComparePanel()">✕</button>
              </div>
            </div>

            <div class="grid-2" style="gap:16px; margin-bottom:14px;">
              <div style="padding:14px; border-radius:14px; background:var(--bg-subtle); border:1px solid var(--border);">
                <div style="display:flex; justify-content:space-between; align-items:center;">
                  <strong>${esc(company.company)} (${esc(company.sector || 'Tech')})</strong>
                  <span class="mono pill pill-emerald">${readiness.overallPct}% Fit</span>
                </div>
                <div style="font-size:0.84rem; color:var(--ink-muted); margin:4px 0;">${esc(company.role)} · ${esc(company.avgComp)}</div>
                <div style="font-size:0.78rem; color:var(--ink-faint);">Unique skills: ${onlyA.length ? esc(onlyA.join(', ')) : 'All shared'}</div>
              </div>
              <div style="padding:14px; border-radius:14px; background:var(--bg-subtle); border:1px solid var(--border);">
                <div style="display:flex; justify-content:space-between; align-items:center;">
                  <strong>${esc(compareCompany.company)} (${esc(compareCompany.sector || 'Tech')})</strong>
                  <span class="mono pill pill-accent">${compareReadiness.overallPct}% Fit</span>
                </div>
                <div style="font-size:0.84rem; color:var(--ink-muted); margin:4px 0;">${esc(compareCompany.role)} · ${esc(compareCompany.avgComp)}</div>
                <div style="font-size:0.78rem; color:var(--ink-faint); margin-bottom:8px;">Unique skills: ${onlyB.length ? esc(onlyB.join(', ')) : 'All shared'}</div>
                <button class="btn btn-outline btn-sm" onclick="AMPRIORA_CAREER.selectTrack('${compareCompany.id}')">Switch Active to ${esc(compareCompany.company)} →</button>
              </div>
            </div>

            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; font-size:0.84rem;">
              <span><strong>Shared Skills (${shared.length}):</strong> ${shared.length ? esc(shared.join(', ')) : 'Cross-domain switch — build transferable STAR & core skills'}</span>
              <span class="pill pill-lime">Closest to 100% Fit: ${esc(closerName)}</span>
            </div>
          </div>
        `;
            })()
          : ''
      }

      <div class="grid-3" style="margin-bottom:26px;">
        ${
          visibleTracks.length === 0 && allTracks.length === 0
            ? `<div class="card" style="grid-column:span 2; padding:26px; display:flex; flex-direction:column; justify-content:center; gap:8px; background:var(--bg-subtle);">
                <span class="pill pill-accent" style="align-self:flex-start;">Live Openings &amp; Personal Goals</span>
                <h3 style="font-size:1.15rem; margin:0;">No company or mentor openings posted yet</h3>
                <p style="font-size:0.86rem; color:var(--ink-muted); margin:0;">AMPRIORA only displays real jobs &amp; internships posted by Mentors or Companies — plus any private target goals you create for yourself.</p>
              </div>`
            : visibleTracks
                .map((c) => {
                  const active = c.id === company.id;
                  const r = S.computeReadiness(c);
                  return `
            <div class="card card-interactive tilt-3d" onclick="AMPRIORA_CAREER.selectTrack('${c.id}')"
              role="button" tabindex="0"
              style="text-align:left; cursor:pointer; padding:22px; border-width:${active ? '2px' : '1px'}; border-color:${active ? 'var(--accent-2)' : 'var(--border)'};">
              <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
                <span class="avatar" style="width:38px; height:38px; border-radius:11px; background:${c.accent}; font-size:0.78rem;">${esc(c.logoText)}</span>
                <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
                  ${c.isLiveOpportunity ? `<span class="pill pill-emerald" style="font-size:0.66rem;">LIVE ${esc((c.oppType || 'JOB').toUpperCase())}</span>` : ''}
                  ${c.isCustom ? `<span class="pill pill-accent" style="font-size:0.66rem;">Private Personal Goal</span>` : ''}
                  <span class="pill" style="font-size:0.68rem;">${esc(c.sector || 'Tech')}</span>
                  <span class="mono pill ${active ? 'pill-lime' : ''}">${r.overallPct}%</span>
                  ${c.isCustom ? `<button type="button" class="btn btn-ghost btn-sm" style="padding:2px 6px; color:var(--coral);" onclick="event.stopPropagation(); AMPRIORA_STATE.removeCustomTrack('${c.id}');" title="Remove custom track">✕</button>` : ''}
                </div>
              </div>
              <div style="font-weight:800; font-size:1.06rem;">${esc(c.company)}</div>
              <div style="font-size:0.83rem; font-weight:600; color:var(--accent-2); margin-top:3px;">${esc(c.role.split('(')[0].trim())}</div>
              <div style="font-size:0.74rem; color:var(--ink-faint); margin-top:4px;">${esc(c.location)} · ${esc(c.avgComp)}</div>
            </div>
          `;
                })
                .join('')
        }
        <button class="card card-interactive" onclick="AMPRIORA_CAREER.openCustomTrackModal()"
          style="text-align:left; cursor:pointer; padding:22px; border-style:dashed; border-color:var(--border-strong); display:flex; flex-direction:column; justify-content:center; gap:8px;">
          <span class="pill pill-accent" style="align-self:flex-start;">Private Study Goal</span>
          <div style="font-weight:800; font-size:1.06rem;">+ Set Personal Target Goal</div>
          <div style="font-size:0.82rem; color:var(--ink-muted);">Private to your own Career Goal &amp; Roadmap — build a Skill Matrix &amp; study roadmap for any target company or role (not a job post).</div>
        </button>
      </div>

      ${
        !readiness.hasTarget
          ? `
        <div id="dream-no-target-card" class="card" style="padding:28px; border:2px dashed var(--border-strong); background:var(--bg-subtle); text-align:left;">
          <span class="pill pill-accent" style="margin-bottom:10px;">Readiness % Locked Until Target Is Chosen</span>
          <h2 style="font-size:1.38rem; margin-bottom:8px;">No Dream Company or Target Goal Selected Yet</h2>
          <p style="font-size:0.9rem; color:var(--ink-muted); max-width:68ch; margin-bottom:16px;">
            Your profile currently holds <strong>${(st.profile.skills || []).length} extracted/added skill(s)</strong>, but AMPRIORA does not calculate a Career Goal readiness percentage until you choose a target company, live job opening, or personal target goal.
          </p>
          <div style="display:flex; gap:10px; flex-wrap:wrap;">
            <button type="button" class="btn btn-primary btn-sm" onclick="AMPRIORA_CAREER.openCustomTrackModal()">+ Set Personal Target Goal</button>
            <button type="button" class="btn btn-outline btn-sm" onclick="AMPRIORA_STATE.setView('opportunities')">Browse Live Opportunities →</button>
          </div>
        </div>
      `
          : `
      <div class="tab-strip" style="margin-bottom:18px;">
        <button class="tab-btn ${dreamGoalTab === 'roadmap' ? 'active' : ''}" onclick="AMPRIORA_CAREER.setDreamGoalTab('roadmap')">
          ${ico('compass', 14)} My Roadmap &amp; Gaps
        </button>
        <button class="tab-btn ${dreamGoalTab === 'preview' ? 'active' : ''}" onclick="AMPRIORA_CAREER.setDreamGoalTab('preview')">
          ${ico('sparkles', 14)} Score Preview
        </button>
      </div>

      ${
        dreamGoalTab === 'preview'
          ? `
      <div class="card" style="margin-bottom:24px;">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; margin-bottom:16px;">
          <div>
            <span class="pill pill-accent">Score Preview · ${esc(company.company)}</span>
            <h2 style="font-size:1.3rem; margin-top:6px;">What Happens If I Improve These Skills?</h2>
            <p style="font-size:0.86rem; color:var(--ink-muted);">Tap any skill below to preview how much your <strong>${esc(company.company)}</strong> readiness score grows.</p>
          </div>
          <div style="display:flex; gap:12px; align-items:center; flex-wrap:wrap;">
            <div style="padding:10px 16px; border-radius:12px; background:var(--bg-subtle); border:1px solid var(--border); text-align:center;">
              <div style="font-size:0.72rem; color:var(--ink-muted);">PREVIEW SCORE</div>
              <div class="mono gradient-text" style="font-size:1.35rem; font-weight:800;">${simPct}% ${simGain > 0 ? `<span style="font-size:0.85rem; color:var(--emerald);">(+${simGain}%)</span>` : ''}</div>
            </div>
            <div style="padding:10px 16px; border-radius:12px; background:var(--bg-subtle); border:1px solid var(--border); text-align:center;">
              <div style="font-size:0.72rem; color:var(--ink-muted);">ROLES READY (75%+)</div>
              <div class="mono" style="font-size:1.35rem; font-weight:800;">${unlockedRoles} / ${allTracks.length}</div>
            </div>
            <div style="padding:10px 16px; border-radius:12px; background:var(--bg-subtle); border:1px solid var(--border); text-align:center;">
              <div style="font-size:0.72rem; color:var(--ink-muted);">EST. TIME</div>
              <div class="mono" style="font-size:1.35rem; font-weight:800;">${simWeeks}w</div>
            </div>
          </div>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:16px;">
          ${activeScenarios.map((sc) => {
            const active = simBoosts.includes(sc.id);
            return `
              <button type="button" class="btn btn-sm ${active ? 'btn-lime' : 'btn-outline'}"
                onclick="AMPRIORA_CAREER.toggleGpsSim('${sc.id}')">${esc(sc.label)}</button>
            `;
          }).join('')}
        </div>
        <div style="display:flex; gap:10px; justify-content:space-between; align-items:center; flex-wrap:wrap;">
          <button class="btn btn-ghost btn-sm" onclick="AMPRIORA_CAREER.setDreamGoalTab('roadmap')">← Back to My Roadmap</button>
          <div style="display:flex; gap:10px; flex-wrap:wrap;">
            <button class="btn btn-ghost btn-sm" onclick="AMPRIORA_CAREER.resetGpsSim()">Clear</button>
            <button class="btn btn-primary btn-sm" onclick="AMPRIORA_CAREER.commitGpsPlan()">Add Selected Skills to Profile →</button>
          </div>
        </div>
      </div>
      `
          : `
      <div class="bento-asymmetric" style="margin-bottom:20px;">
        <div class="card">
          <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:14px; margin-bottom:14px;">
            <div>
              <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
                ${company.isLiveOpportunity ? `<span class="pill pill-emerald">● Live ${esc(company.oppType || 'Job')} · ${esc(company.deadline || 'Open')}</span>` : ''}
                <span class="pill pill-lime">${esc(company.sector || 'Tech')} Field</span>
                <span class="pill pill-accent">${esc(company.location)} · ${esc(company.avgComp)}</span>
              </div>
              <h2 style="font-size:1.45rem; margin-top:8px;">${esc(company.company)} — ${esc(company.role.split('(')[0].trim())} Skill Matrix</h2>
              <p style="font-size:0.84rem; color:var(--ink-muted); margin-top:4px;">${esc(company.summary || '')}</p>
              ${
                company.isLiveOpportunity
                  ? `<div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:10px;">
                      <button type="button" class="btn btn-primary btn-sm" onclick="AMPRIORA_CAREER.openRejectionShieldModal('${esc(company.opportunityId)}')">Check Job Eligibility &amp; Apply →</button>
                      <span style="font-size:0.78rem; color:var(--ink-muted); align-self:center;">Posted by ${esc(company.postedBy || 'Company Portal')}</span>
                    </div>`
                  : ''
              }
            </div>
            <div style="text-align:right;">
              <div class="mono gradient-text" style="font-size:2rem; font-weight:800;">${readiness.overallPct}%</div>
              <div style="font-size:0.78rem; color:var(--ink-muted);">Overall Fit</div>
            </div>
          </div>

          <div style="padding:12px 14px; border-radius:12px; background:${readiness.overallPct >= 80 ? 'var(--emerald-soft)' : 'var(--amber-soft)'}; border:1px solid ${readiness.overallPct >= 80 ? 'rgba(5,150,105,0.24)' : 'rgba(217,119,6,0.24)'}; margin-bottom:14px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
            <span style="font-size:0.84rem;">
              <strong>✓ Job Eligibility Check (${esc(company.sector || 'Tech')}):</strong>
              ${readiness.overallPct >= 80
                ? 'Shortlist Ready! Your verified profile clears baseline screening.'
                : `~${estHoursTo85}h of focused gap closure needed to reach 85% shortlist safety.`}
            </span>
            <span class="pill ${readiness.overallPct >= 80 ? 'pill-emerald' : 'pill-amber'}">
              ${readiness.overallPct >= 80 ? 'Shortlist Ready' : 'Close Gaps First'}
            </span>
          </div>

          <div id="study-planner-box" style="padding:12px 14px; border-radius:12px; background:var(--bg-subtle); border:1px solid var(--border); margin-bottom:18px;">
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:6px;">
              <strong style="font-size:0.85rem;">📅 Weekly Study Pace: <span class="mono" style="color:var(--accent-2);">${weeklyStudyHours}h / week</span></strong>
              <span class="mono pill ${weeksTo100 === 0 ? 'pill-emerald' : 'pill-accent'}">
                ${weeksTo100 === 0 ? '100% Fit Ready Today ✓' : `100% Fit ETA: ${weeksTo100}w (${targetReadyDate})`}
              </span>
            </div>
            <input id="study-hours-slider" type="range" min="4" max="30" step="2" value="${weeklyStudyHours}"
              style="width:100%; accent-color:var(--accent-2); cursor:pointer;"
              oninput="AMPRIORA_CAREER.setWeeklyStudyHours(this.value)" />
            <div style="display:flex; justify-content:space-between; font-size:0.74rem; color:var(--ink-faint);">
              <span>4h/wk (Light)</span>
              <span>Estimated workload: ${totalGapHours}h remaining</span>
              <span>30h/wk (Intensive)</span>
            </div>
          </div>

          <div style="display:flex; flex-direction:column; gap:16px;">
            ${readiness.gaps
              .map(
                (g) => `
              <div>
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:7px;">
                  <span style="display:flex; align-items:center; gap:8px;">
                    <strong>${esc(g.name)}</strong>
                    ${g.verified ? '<span class="pill pill-emerald">✓ Verified</span>' : ''}
                  </span>
                  <span class="mono" style="font-size:0.84rem; color:${g.delta > 15 ? 'var(--coral)' : 'var(--ink-muted)'};">${g.current}% / ${g.target}%</span>
                </div>
                <div class="progress-track" style="position:relative;">
                  <div class="progress-fill" style="width:${g.current}%"></div>
                  <div title="Target ${g.target}%" style="position:absolute; left:${g.target}%; top:0; bottom:0; width:2px; background:var(--ink);"></div>
                </div>
              </div>
            `
              )
              .join('')}
          </div>
        </div>

        <div class="card">
          ${(() => {
            const reqGaps = (readiness.gaps || []).map((g) => {
              const verified = S.isSkillVerified(g.name);
              const targetGoal = Math.max(Number(g.target) || 80, 82);
              const deltaNeeded = Math.max(0, targetGoal - (Number(g.current) || 0));
              const fitGain = verified ? 0 : Math.max(4, Math.min(24, Math.round((deltaNeeded * (g.weight || 20)) / 100) + 4));
              const assessId = resolveAssessmentForSkill(g.name, company.sector);
              const assessObj = (D.assessments || []).find((a) => a.id === assessId);
              return { ...g, verified, fitGain, assessId, testLabel: assessObj ? assessObj.name : `${g.name} Verification Test` };
            });
            const pendingTests = reqGaps.filter((r) => !r.verified || r.delta > 0).slice(0, 4);
            return `
              <div style="margin-bottom:20px; padding:16px; border-radius:14px; background:linear-gradient(135deg, color-mix(in srgb, var(--accent-soft) 55%, var(--bg-subtle)), var(--bg-subtle)); border:1px solid color-mix(in srgb, var(--accent) 32%, var(--border));">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:10px;">
                  <div>
                    <span class="pill pill-accent">${ico('award', 12)} Preferred Skill Tests · Boost Fit %</span>
                    <h3 style="font-size:1.06rem; margin-top:6px;">Close Gaps for ${esc(company.role)}</h3>
                  </div>
                  <span class="mono pill pill-emerald">${readiness.overallPct}% → 100%</span>
                </div>
                <p style="font-size:0.8rem; color:var(--ink-muted); margin-bottom:12px;">
                  Pass these ${esc(company.sector || 'Domain')} verification tests with company-grade questions to raise your Overall Fit % and unlock verified recruiter badges.
                </p>
                <div style="display:flex; flex-direction:column; gap:8px;">
                  ${pendingTests.map((t) => `
                    <div style="padding:10px 12px; border-radius:10px; background:var(--bg-card); border:1px solid var(--border); display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
                      <div style="min-width:0; flex:1;">
                        <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                          <strong style="font-size:0.86rem;">${esc(t.name)}</strong>
                          ${t.verified
                            ? `<span class="pill pill-emerald" style="font-size:0.66rem;">✓ Verified</span>`
                            : `<span class="pill pill-lime" style="font-size:0.66rem;">+${t.fitGain}% Fit Boost</span>`}
                        </div>
                        <div style="font-size:0.75rem; color:var(--ink-muted); margin-top:2px;">
                          Test: <strong>${esc(t.testLabel)}</strong> · Current ${t.current}% / Target ${t.target}%
                        </div>
                      </div>
                      <button type="button" class="btn ${t.verified ? 'btn-outline' : 'btn-primary'} btn-sm" style="flex-shrink:0;" onclick="AMPRIORA_CAREER.verifyProfileSkill('${esc(t.name)}', ${t.target}, '${esc(company.sector || '')}')">
                        ${t.verified ? 'Retake / Boost →' : 'Start Test →'}
                      </button>
                    </div>
                  `).join('')}
                </div>
              </div>
            `;
          })()}

          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:18px; padding-top:14px; border-top:1px solid var(--border);">
            <h3 style="font-size:1.2rem;">Adaptive Roadmap</h3>
            <span class="mono pill pill-lime">${readiness.doneCount}/${readiness.totalCount} Done</span>
          </div>

          <div style="display:flex; flex-direction:column; gap:20px;">
            ${company.roadmap
              .map(
                (phase) => `
              <div>
                <div style="display:flex; justify-content:space-between; margin-bottom:10px;">
                  <strong style="font-size:0.9rem;">${esc(phase.phase)}</strong>
                  <span class="mono" style="font-size:0.74rem; color:var(--ink-faint);">${esc(phase.tag)}</span>
                </div>
                <div style="display:flex; flex-direction:column; gap:10px;">
                  ${phase.tasks
                    .map((t) => {
                      const done = st.completedRoadmapTasks.includes(t.id);
                      return `
                      <div class="roadmap-task ${done ? 'done' : ''}">
                        <div style="display:flex; gap:12px; align-items:center;">
                          <button class="task-check" onclick="AMPRIORA_STATE.toggleRoadmapTask('${t.id}')" aria-label="Toggle milestone">${done ? '✓' : ''}</button>
                          <div>
                            <div style="font-weight:600; font-size:0.88rem; ${done ? 'text-decoration:line-through; opacity:0.7;' : ''}">${esc(t.title)}</div>
                            <div style="font-size:0.78rem; color:var(--accent-2); margin-top:2px;">+${t.boostAmt}% ${esc(t.skillBoost)} · ${esc(t.estHours)}</div>
                          </div>
                        </div>
                        ${t.linkView ? `<button class="btn btn-outline btn-sm" onclick="AMPRIORA_STATE.setView('${t.linkView}')">Open</button>` : ''}
                      </div>
                    `;
                    })
                    .join('')}
                </div>
              </div>
            `
              )
              .join('')}
          </div>

          <div id="remaining-100-section" style="margin-top:22px; padding-top:18px; border-top:1px solid var(--border);">
            ${
              readiness.overallPct >= 100
                ? `<div style="padding:14px 16px; border-radius:14px; background:var(--emerald-soft); border:1px solid rgba(5,150,105,0.28); display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap;">
                    <div>
                      <strong style="color:var(--emerald);">🏆 100% Overall Fit Reached!</strong>
                      <div style="font-size:0.82rem; color:var(--ink-muted); margin-top:2px;">All Adaptive Roadmap milestones, proctored tests, and skill targets for ${esc(company.company)} are cleared.</div>
                    </div>
                    <button class="btn btn-primary btn-sm" onclick="AMPRIORA_STATE.setView('portfolio')">Open Digital Portfolio &amp; QR →</button>
                  </div>`
                : `<div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
                    <strong style="font-size:0.92rem;">Remaining Tests &amp; Proof to Reach 100% Fit</strong>
                    <span class="mono pill pill-amber">${100 - readiness.overallPct}% remaining</span>
                  </div>
                  ${
                    readiness.doneCount < readiness.totalCount
                      ? `<div style="font-size:0.8rem; color:var(--ink-muted); margin-bottom:10px;">Check the remaining <strong>${readiness.totalCount - readiness.doneCount} roadmap task(s)</strong> above (+22% weight), plus clear the remaining tests below:</div>`
                      : `<div style="font-size:0.8rem; color:var(--emerald); margin-bottom:10px; font-weight:600;">✓ All Adaptive Roadmap tasks completed! Clear these remaining tests/assessments to push ${readiness.overallPct}% → 100%:</div>`
                  }
                  <div style="display:flex; flex-direction:column; gap:10px;">
                    ${
                      remainingPath.length
                        ? remainingPath
                            .map(
                              (item) => `
                          <div style="padding:11px 13px; border-radius:12px; background:var(--bg-subtle); border:1px solid var(--border); display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
                            <div>
                              <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
                                <span class="pill pill-accent" style="font-size:0.66rem;">${esc(item.kind)}</span>
                                <strong style="font-size:0.86rem;">${esc(item.title)}</strong>
                              </div>
                              <div style="font-size:0.78rem; color:var(--ink-muted); margin-top:3px;">${esc(item.detail)}</div>
                            </div>
                            <button type="button" class="btn btn-primary btn-sm" onclick="${item.action}">${esc(item.btnLabel)}</button>
                          </div>
                        `
                            )
                            .join('')
                        : `<div style="font-size:0.82rem; color:var(--ink-muted);">Finish the remaining roadmap checkboxes above to unlock 100% Overall Fit!</div>`
                    }
                  </div>`
            }
          </div>
        </div>
      </div>

      <div class="card" style="padding:16px 20px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
        <div>
          <strong style="font-size:0.95rem;">Ready to practice ${esc(company.company)} rounds or ask a mentor?</strong>
          <div style="font-size:0.82rem; color:var(--ink-muted);">See your 3-step Interview Rounds Guide in Interview &amp; Speaking, or talk to verified mentors in Community &amp; Chat.</div>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <button class="btn btn-outline btn-sm" onclick="AMPRIORA_CAREER.setDreamGoalTab('preview')">Score Preview →</button>
          <button class="btn btn-outline btn-sm" onclick="AMPRIORA_STATE.setView('interview')">Interview Rounds →</button>
          <button class="btn btn-primary btn-sm" onclick="AMPRIORA_STATE.setView('community')">Mentors &amp; Community →</button>
        </div>
      </div>
      `
      }
      `
      }
    `;
  }

  /* ---------------- MODULE 5: OPPORTUNITIES (COMPANY POSTED) & TEAM FINDER ---------------- */
  function renderOpportunities() {
    const st = S.get();
    const isPublisher = st.authRole === 'mentor' || st.authRole === 'recruiter' || st.authRole === 'admin';
    const allOpps = st.postedOpportunities || [];
    const activeTab = isPublisher ? 'opportunities' : oppTab;
    const filteredOpps = allOpps
      .filter((o) => oppFilter === 'All' || o.type === oppFilter)
      .map((o) => ({ ...o, match: S.computeOpportunityMatch(o) }));

    const filteredTeams = isPublisher
      ? []
      : D.teammates.filter((tm) => {
          if (!teamFilter.trim()) return true;
          const q = teamFilter.toLowerCase();
          return (
            tm.hasSkills.some((s) => s.toLowerCase().includes(q)) ||
            tm.lookingFor.toLowerCase().includes(q) ||
            tm.hackathon.toLowerCase().includes(q)
          );
        });

    const filterOptions = isPublisher
      ? ['All', 'Job', 'Internship', 'Competition']
      : ['All', 'Job', 'Internship', 'Hackathon', 'Competition'];

    const publisherBadge =
      st.authRole === 'recruiter'
        ? 'Recruiter Hiring Publisher'
        : st.authRole === 'admin'
        ? 'Admin Opportunity Publisher'
        : 'Mentor Opportunity Publisher';
    const homeView =
      st.authRole === 'recruiter'
        ? 'recruiter-dashboard'
        : st.authRole === 'admin'
        ? 'admin-dashboard'
        : 'mentor-dashboard';
    const homeLabel =
      st.authRole === 'recruiter'
        ? '← Back to Recruiter Home'
        : st.authRole === 'admin'
        ? '← Back to Admin Overview'
        : '← Back to Mentor Home';

    return `
      <div class="view-header">
        <div>
          <span class="pill pill-accent">${isPublisher ? publisherBadge : 'Verified Job Feed &amp; Squads'}</span>
          <h1 style="margin-top:8px;">${isPublisher ? 'Jobs &amp; Opportunities Publisher' : 'Opportunities &amp; Team Finder'}</h1>
          <p>${
            isPublisher
              ? 'Publish and manage live jobs, internships, and openings — every posting syncs directly to Students’ Opportunities &amp; Career Goal.'
              : 'Apply to live company &amp; mentor-posted jobs matched to your profile, or find hackathon teammates.'
          }</p>
        </div>
        <div style="display:flex; gap:10px; align-items:center; flex-wrap:wrap;">
          ${
            isPublisher
              ? `<button class="btn btn-primary btn-sm" onclick="AMPRIORA_CAREER.openPostJobModal()">+ Post Job / Opportunity</button>`
              : `<div class="tab-strip" style="margin-bottom:0;">
                  <button class="tab-btn ${activeTab === 'opportunities' ? 'active' : ''}"
                    onclick="AMPRIORA_CAREER.setOppTab('opportunities')">Posted Jobs (${allOpps.length})</button>
                  <button class="tab-btn ${activeTab === 'teams' ? 'active' : ''}"
                    onclick="AMPRIORA_CAREER.setOppTab('teams')">Team Finder (${D.teammates.length})</button>
                </div>`
          }
        </div>
      </div>

      ${
        activeTab === 'opportunities'
          ? `
        <div style="display:flex; gap:10px; flex-wrap:wrap; margin-bottom:22px;">
          ${filterOptions
            .map(
              (f) => `
            <button class="btn btn-sm ${oppFilter === f ? 'btn-primary' : 'btn-outline'}"
              onclick="AMPRIORA_CAREER.setOppFilter('${f}')">${f}</button>
          `
            )
            .join('')}
        </div>

        ${
          allOpps.length === 0
            ? `
          <div class="card" style="text-align:center; padding:52px 28px;">
            <span class="pill pill-accent" style="margin-bottom:14px;">Live Company &amp; Mentor Feed</span>
            <h2 style="font-size:1.65rem; margin-bottom:10px;">${isPublisher ? 'No opportunities published yet' : 'No jobs posted yet'}</h2>
            <p style="color:var(--ink-muted); max-width:52ch; margin:0 auto 24px;">
              ${
                isPublisher
                  ? 'Publish live jobs, internships, or domain roles here. Everything you post becomes visible to students immediately across Opportunities and Career Goal.'
                  : 'Verified company &amp; mentor openings will appear here as soon as recruiters publish them. Meanwhile, sharpen your Career Goal fit or form a squad with peers.'
              }
            </p>
            <div style="display:flex; gap:10px; justify-content:center; flex-wrap:wrap;">
              ${
                isPublisher
                  ? `<button class="btn btn-primary" onclick="AMPRIORA_CAREER.openPostJobModal()">+ Publish Your First Job / Internship →</button>
                     <button class="btn btn-outline" onclick="AMPRIORA_STATE.setView('${homeView}')">${homeLabel}</button>`
                  : `<button class="btn btn-primary" onclick="AMPRIORA_CAREER.setOppTab('teams')">Find Hackathon Teammates →</button>
                     <button class="btn btn-outline" onclick="AMPRIORA_STATE.setView('dream-track')">Open Career Goal →</button>`
              }
            </div>
          </div>
        `
            : filteredOpps.length === 0
            ? `
          <div class="card" style="text-align:center; padding:40px 24px;">
            <p style="color:var(--ink-muted);">No <strong>${esc(oppFilter)}</strong> postings yet. Switch filter to All or publish a new opening.</p>
          </div>
        `
            : `
          <div class="grid-2">
            ${filteredOpps
              .map((o) => {
                const saved = st.savedOpportunities.includes(o.id);
                const applied = st.appliedOpportunities.includes(o.id);
                return `
                <div class="card card-interactive" style="display:flex; flex-direction:column; gap:14px;">
                  <div style="display:flex; justify-content:space-between; align-items:center;">
                    <div style="display:flex; gap:8px; flex-wrap:wrap;">
                      ${isPublisher ? `<span class="pill pill-lime">${esc(o.sector || 'Tech')}</span>` : `<span class="pill pill-emerald">${o.match}% Match</span>`}
                      <span class="pill pill-accent">${esc(o.type)}</span>
                    </div>
                    <span class="mono" style="font-size:0.78rem; color:var(--ink-faint);">${esc(o.deadline)}</span>
                  </div>
                  <div>
                    <h3 style="font-size:1.15rem;">${esc(o.title)}</h3>
                    <div style="font-size:0.88rem; color:var(--ink-muted); margin-top:4px;">
                      <strong>${esc(o.org)}</strong> · ${esc(o.location)} · <span class="mono">${esc(o.stipend)}</span>
                    </div>
                    ${o.postedBy ? `<div style="font-size:0.75rem; color:var(--ink-faint); margin-top:3px;">Posted by ${esc(o.postedBy)}</div>` : ''}
                  </div>
                  <div style="font-size:0.84rem; color:var(--ink-muted);">${esc(o.eligibility)}</div>
                  <div style="display:flex; gap:6px; flex-wrap:wrap;">
                    ${o.reqSkills.map((s) => `<span class="pill">${esc(s)}</span>`).join('')}
                  </div>
                  <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; margin-top:auto; padding-top:10px; border-top:1px solid var(--border);">
                    ${
                      isPublisher
                        ? `<span style="font-size:0.78rem; color:var(--emerald); font-weight:600;">✓ Synced to Student Career Goal</span>
                           <button class="btn btn-outline btn-sm" style="color:var(--coral);" onclick="AMPRIORA_STATE.removePostedJob('${o.id}'); AMPRIORA_UI.toast('Opportunity removed.');">Remove Posting</button>`
                        : `<div style="display:flex; gap:6px;">
                            <button class="btn btn-ghost btn-sm" onclick="AMPRIORA_STATE.toggleSaveOpportunity('${o.id}')">
                              ${saved ? '★ Saved' : '☆ Save'}
                            </button>
                          </div>
                          <div style="display:flex; gap:8px; flex-wrap:wrap;">
                            <button class="btn btn-outline btn-sm" onclick="AMPRIORA_CAREER.openRejectionShieldModal('${o.id}')">
                              ✓ Check Job Eligibility &amp; Apply
                            </button>
                            <button class="btn btn-sm ${applied ? 'btn-lime' : 'btn-primary'}"
                              onclick="AMPRIORA_STATE.markAppliedOpportunity('${o.id}'); AMPRIORA_UI.toast('Marked applied (+50 XP)!');">
                              ${applied ? '✓ Applied' : 'Mark Applied'}
                            </button>
                          </div>`
                    }
                  </div>
                </div>
              `;
              })
              .join('')}
          </div>
        `
        }
      `
          : `
        <div class="card" style="padding:18px; margin-bottom:18px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
          <div>
            <span class="pill pill-lime">Cross-Domain Matchmaker</span>
            <div style="font-weight:700; margin-top:4px;">Missing-Skill Squad Finder</div>
            <div style="font-size:0.83rem; color:var(--ink-muted);">Pairs you with Tech, Banking, Sports &amp; Design teammates who cover your missing skills.</div>
          </div>
          <div style="display:flex; gap:10px; align-items:center; flex-wrap:wrap;">
            <input class="input" id="squad-search-box" placeholder="Search skill (e.g. Banking, Sports, React, UI)..."
              value="${esc(teamFilter)}" style="max-width:280px; padding:8px 12px;"
              oninput="AMPRIORA_CAREER.setTeamFilter(this.value, this.selectionStart)" />
            <button class="btn btn-sm ${squadSmartMatch ? 'btn-primary' : 'btn-outline'}"
              onclick="AMPRIORA_CAREER.toggleSquadMatch()">
              ${squadSmartMatch ? '✦ Best Squad Match: ON' : 'Best Squad Match: OFF'}
            </button>
          </div>
        </div>

        <div class="grid-2">
          ${filteredTeams
            .map((tm) => {
              const mySkillMap = new Map(st.profile.skills.map((s) => [s.name.toLowerCase(), s.level]));
              const covers = tm.hasSkills.filter((sk) => (mySkillMap.get(sk.toLowerCase()) || 0) < 70);
              const fitPct = Math.min(98, 66 + covers.length * 10);
              return { tm, covers, fitPct };
            })
            .sort((a, b) => (squadSmartMatch ? b.fitPct - a.fitPct : 0))
            .map(({ tm, covers, fitPct }) => {
              const requested = st.requestedTeammates.includes(tm.id);
              return `
              <div class="card card-interactive" style="display:flex; flex-direction:column; gap:14px;">
                <div style="display:flex; justify-content:space-between; align-items:center;">
                  <div style="display:flex; gap:12px; align-items:center;">
                    <div class="avatar" style="background:${tm.avatarColor};">${window.AMPRIORA_UI.initials(tm.name)}</div>
                    <div>
                      <h3 style="font-size:1.1rem;">${esc(tm.name)}</h3>
                      <div style="font-size:0.82rem; color:var(--ink-muted);">${esc(tm.college)}</div>
                    </div>
                  </div>
                  <div style="display:flex; gap:6px; align-items:center;">
                    <span class="pill pill-accent">${fitPct}% Squad Fit</span>
                    <span class="pill pill-emerald">${esc(tm.status)}</span>
                  </div>
                </div>
                <div style="font-size:0.86rem;">
                  <div style="color:var(--ink-muted);">Hackathon: <strong style="color:var(--ink);">${esc(tm.hackathon)}</strong></div>
                  <div style="color:var(--accent-2); font-weight:700; margin-top:3px;">Needs: ${esc(tm.lookingFor)}</div>
                </div>
                ${
                  covers.length
                    ? `<div style="font-size:0.78rem; padding:8px 10px; border-radius:10px; background:var(--emerald-soft); color:var(--emerald); font-weight:600;">
                        Covers your missing skills: ${covers.slice(0, 2).map((c) => esc(c)).join(' · ')}
                      </div>`
                    : ''
                }
                <div style="display:flex; gap:6px; flex-wrap:wrap;">
                  ${tm.hasSkills.slice(0, 3).map((s) => `<span class="pill">${esc(s)}</span>`).join('')}
                </div>
                <div style="display:flex; justify-content:flex-end; margin-top:auto;">
                  <button class="btn btn-sm ${requested ? 'btn-lime' : 'btn-primary'}"
                    onclick="AMPRIORA_CAREER.requestTeammate('${tm.id}')">
                    ${requested ? '✓ Open Chat' : 'Send Collaboration Request →'}
                  </button>
                </div>
              </div>
            `;
            })
            .join('')}
        </div>
      `
      }
    `;
  }

  /* ---------------- MODULE 6: AI RESUME BUILDER ---------------- */
  const RESUME_TEMPLATES = [
    { id: 'swiss', label: 'Swiss Clean', tag: 'Single Col' },
    { id: 'obsidian', label: 'Indigo Split', tag: '2-Column' },
    { id: 'executive', label: 'Executive Serif', tag: 'Classic' },
    { id: 'harvard', label: 'Harvard ATS', tag: '100% ATS' },
    { id: 'modern', label: 'Emerald Banner', tag: 'Bold Header' },
    { id: 'creative', label: 'Studio Editorial', tag: 'Portfolio' }
  ];

  const RESUME_FONTS = [
    { id: 'jakarta', label: 'Plus Jakarta Sans', stack: "'Plus Jakarta Sans', system-ui, sans-serif", sample: 'Aa' },
    { id: 'inter', label: 'Inter Clean', stack: "'Inter', system-ui, sans-serif", sample: 'Aa' },
    { id: 'source', label: 'Source Sans 3', stack: "'Source Sans 3', system-ui, sans-serif", sample: 'Aa' },
    { id: 'merriweather', label: 'Merriweather Serif', stack: "'Merriweather', Georgia, serif", sample: 'Aa' },
    { id: 'playfair', label: 'Playfair + Sans', stack: "'Playfair Display', Georgia, serif", sample: 'Aa' },
    { id: 'mono', label: 'JetBrains Mono', stack: "'JetBrains Mono', monospace", sample: '01' }
  ];

  const RESUME_ACCENTS = [
    { hex: '#0d9488', label: 'Teal' },
    { hex: '#1d4ed8', label: 'Indigo' },
    { hex: '#0f172a', label: 'Slate' },
    { hex: '#7c3aed', label: 'Violet' },
    { hex: '#b45309', label: 'Gold' }
  ];

  function _getResumeFontObj(fontId) {
    return RESUME_FONTS.find((f) => f.id === fontId) || RESUME_FONTS[0];
  }

  function _renderResumeSheetHtml(p, cfg) {
    const tpl = RESUME_TEMPLATES.some((t) => t.id === cfg?.template) ? cfg.template : 'swiss';
    const fontObj = _getResumeFontObj(cfg?.font || 'jakarta');
    const accentHex = cfg?.accent || '#0d9488';
    const certs = p.certifications || [];
    const achievements = p.achievements || [];

    const summaryHtml = `
      <div class="resume-sec-title">Summary</div>
      <p style="color:#334155; margin:0;">${esc(p.bio)}</p>
    `;
    const skillsHtml = tpl === 'creative' || tpl === 'modern'
      ? `
        <div class="resume-sec-title">Skills &amp; Verified Credentials</div>
        <div>
          ${p.skills.map((s) => `<span class="resume-creative-pill">${esc(s.name)}${s.verified ? ' ✓' : ''}</span>`).join('')}
        </div>
      `
      : `
        <div class="resume-sec-title">Skills &amp; Verified Credentials</div>
        <p style="color:#1e293b; margin:0;">
          ${p.skills.map((s) => `<strong>${esc(s.name)}</strong>${s.verified ? ' (Verified)' : ''}`).join(' · ')}
        </p>
      `;
    const expHtml = `
      <div class="resume-sec-title">Experience</div>
      ${
        (p.experience || []).length
          ? p.experience
              .map(
                (ex) => `
              <div style="margin-bottom:10px;">
                <div style="display:flex; justify-content:space-between; gap:8px; flex-wrap:wrap;">
                  <strong>${esc(ex.role)} — ${esc(ex.org)}</strong>
                  <span style="color:#475569; font-size:0.84rem;">${esc(ex.period)}</span>
                </div>
                <ul style="margin:4px 0 0; padding-left:18px; color:#334155;">
                  ${(ex.bullets || []).map((b) => `<li>${esc(b)}</li>`).join('')}
                </ul>
              </div>
            `
              )
              .join('')
          : `<div style="color:#64748b; font-size:0.84rem;">Add internships, work experience, or 48h Mini Projects from My Profile.</div>`
      }
    `;
    const projHtml = `
      <div class="resume-sec-title">Projects</div>
      ${
        (p.projects || []).length
          ? p.projects
              .map(
                (pr) => `
              <div style="margin-bottom:8px;">
                <div style="display:flex; justify-content:space-between; gap:8px; flex-wrap:wrap;">
                  <strong>${esc(pr.title)}</strong>
                  <span style="font-size:0.78rem; color:#475569;">${esc((pr.stack || []).join(', '))}</span>
                </div>
                <div style="color:#334155;">${esc(pr.impact)}</div>
              </div>
            `
              )
              .join('')
          : `<div style="color:#64748b; font-size:0.84rem;">Add academic, portfolio, or sprint projects from Profile.</div>`
      }
    `;
    const eduHtml = `
      <div class="resume-sec-title">Education</div>
      ${(p.education || [])
        .map(
          (ed) => `
          <div style="display:flex; justify-content:space-between; gap:8px; flex-wrap:wrap; margin-bottom:4px;">
            <span><strong>${esc(ed.school)}</strong> — ${esc(ed.degree)}${p.gpa ? ` (GPA: ${esc(p.gpa)})` : ''}</span>
            <span style="color:#475569; font-size:0.84rem;">${esc(ed.period)}</span>
          </div>
        `
        )
        .join('')}
    `;
    const certHtml = certs.length
      ? `
        <div class="resume-sec-title">Verified Certifications &amp; Proof</div>
        <ul style="margin:4px 0 0; padding-left:18px; color:#334155; font-size:0.86rem;">
          ${certs
            .map(
              (c) => `<li><strong>${esc(typeof c === 'string' ? c : (c.title || c.name || ''))}</strong>${c && c.issuer ? ` — ${esc(c.issuer)}` : ''}</li>`
            )
            .join('')}
        </ul>
      `
      : '';
    const achHtml = achievements.length
      ? `
        <div class="resume-sec-title">Achievements</div>
        <ul style="margin:4px 0 0; padding-left:18px; color:#334155; font-size:0.86rem;">
          ${achievements.map((a) => `<li>${esc(a)}</li>`).join('')}
        </ul>
      `
      : '';

    let innerBody = '';
    if (tpl === 'obsidian') {
      innerBody = `
        <div style="display:flex; justify-content:space-between; align-items:flex-end; border-bottom:2px solid var(--resume-accent); padding-bottom:12px; margin-bottom:18px; flex-wrap:wrap; gap:10px;">
          <div>
            <h2>${esc(p.name)}</h2>
            <div class="resume-headline-text" style="font-weight:600; color:#334155; margin-top:2px;">${esc(p.headline)}</div>
          </div>
          <div style="text-align:right; font-size:0.8rem; color:#475569;">
            <div>${esc(p.email)} · ${esc(p.location)}</div>
            <div>${esc(p.github)}</div>
          </div>
        </div>
        <div class="resume-two-col">
          <div class="resume-side-col">
            <div class="resume-sec-title" style="margin-top:0;">Skills &amp; Proof</div>
            <div style="display:flex; flex-direction:column; gap:4px; font-size:0.82rem; color:#1e293b;">
              ${p.skills.map((s) => `<div>• <strong>${esc(s.name)}</strong>${s.verified ? ' <span style="color:var(--resume-accent);">(✓)</span>' : ''}</div>`).join('')}
            </div>
            ${eduHtml}
            ${certHtml}
          </div>
          <div>
            ${summaryHtml}
            ${expHtml}
            ${projHtml}
            ${achHtml}
          </div>
        </div>
      `;
    } else if (tpl === 'modern') {
      innerBody = `
        <div class="resume-modern-banner">
          <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:10px;">
            <div>
              <h2>${esc(p.name)}</h2>
              <div class="resume-headline-text" style="font-weight:600; opacity:0.92; margin-top:4px;">${esc(p.headline)}</div>
            </div>
            <div style="text-align:right; font-size:0.8rem; opacity:0.9;">
              <div>${esc(p.email)} · ${esc(p.location)}</div>
              <div>${esc(p.github)}</div>
            </div>
          </div>
        </div>
        <div class="resume-modern-body">
          ${summaryHtml}
          ${skillsHtml}
          ${expHtml}
          ${projHtml}
          ${eduHtml}
          ${certHtml}
          ${achHtml}
        </div>
      `;
    } else if (tpl === 'executive' || tpl === 'harvard') {
      innerBody = `
        <div class="resume-header-centered" style="text-align:center; padding-bottom:10px; border-bottom:${tpl === 'harvard' ? '2px solid #0f172a' : '2px double #334155'};">
          <h2>${esc(p.name)}</h2>
          <div class="resume-headline-text" style="font-weight:600; color:#334155; margin-top:3px;">${esc(p.headline)}</div>
          <div style="font-size:0.8rem; color:#475569; margin-top:4px;">${esc(p.email)} | ${esc(p.location)} | ${esc(p.github)}</div>
        </div>
        ${summaryHtml}
        ${expHtml}
        ${projHtml}
        ${skillsHtml}
        ${eduHtml}
        ${certHtml}
        ${achHtml}
      `;
    } else {
      innerBody = `
        <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:10px;">
          <div>
            <h2>${esc(p.name)}</h2>
            <div class="resume-headline-text" style="font-weight:600; color:#334155; margin-top:2px;">${esc(p.headline)}</div>
          </div>
          <div style="text-align:right; font-size:0.82rem; color:#475569;">
            <div>${esc(p.email)} · ${esc(p.location)}</div>
            <div>${esc(p.github)}</div>
          </div>
        </div>
        ${summaryHtml}
        ${skillsHtml}
        ${expHtml}
        ${projHtml}
        ${eduHtml}
        ${certHtml}
        ${achHtml}
      `;
    }

    return `
      <div id="resume-print-sheet" class="resume-paper tpl-${esc(tpl)} font-${esc(fontObj.id)}" style="--resume-accent:${esc(accentHex)}; font-family:${fontObj.stack};">
        ${innerBody}
      </div>
    `;
  }

  function renderResumeBuilder() {
    const st = S.get();
    const p = st.profile;
    const cfg = st.resumeConfig;
    const company = S.getDreamCompany();

    const sem = typeof S.analyzeResumeJDSemantic === 'function'
      ? S.analyzeResumeJDSemantic(cfg.targetJD || '', resumeAISector)
      : { sector_detected: company.sector || 'Tech', semantic_ats_score: 82, matched_keywords: [], missing_keywords: [] };
    const matchedKW = sem.matched_keywords || [];
    const missingKW = sem.missing_keywords || [];
    const jdScore = Number.isFinite(sem.semantic_ats_score) ? sem.semantic_ats_score : 82;

    const read = typeof S.analyzeResumeReadabilityLocal === 'function'
      ? S.analyzeResumeReadabilityLocal()
      : { readability_score: 85, total_words: 240, one_page_fit: true, quantified_ratio_pct: 50, cliches_found: [], warnings: [] };
    const canUndo = typeof S.canUndoResumeAI === 'function' && S.canUndoResumeAI();
    const savedVersions = st.resumeVersions || [];
    const certs = p.certifications || [];

    const aiPkgCard = resumeAIPackage
      ? `
      <div class="card no-print" style="margin-bottom:18px; border-color:rgba(16,185,129,0.35);">
        <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:10px; margin-bottom:14px;">
          <div>
            <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
              <span class="pill pill-emerald">AI Resume Suggestions</span>
              <span class="mono pill pill-accent" style="font-size:0.72rem;">${esc(resumeAIPackage.provider_used || 'ai')} · ${esc(resumeAIPackage.model_used || '')}</span>
              <span class="mono pill" style="font-size:0.72rem;">Sector: ${esc(resumeAIPackage.sector_detected || sem.sector_detected)}</span>
              ${resumeAIPackage.pii_redacted ? `<span class="mono pill pill-lime" style="font-size:0.7rem;">DPDP PII-Redacted</span>` : ''}
            </div>
            <h3 style="margin-top:8px; font-size:1.05rem;">Tailored Resume Optimization &amp; Bullet Rewrites</h3>
            ${
              (resumeAIPackage.retrieved_examples_used || []).length
                ? `<div class="muted" style="font-size:0.76rem; margin-top:2px;">RAG Domain Exemplars: <span class="mono">${resumeAIPackage.retrieved_examples_used.map((id) => esc(id)).join(', ')}</span></div>`
                : ''
            }
          </div>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <button type="button" class="btn btn-lime btn-sm" onclick="AMPRIORA_CAREER.applyResumeAIAll()">Apply All Rewrites →</button>
            <button type="button" class="btn btn-ghost btn-sm" onclick="AMPRIORA_CAREER.dismissResumeAI()">✕</button>
          </div>
        </div>

        <div class="grid-2" style="gap:12px; margin-bottom:14px;">
          <div style="padding:12px; border-radius:12px; background:var(--bg-subtle); border:1px solid var(--border);">
            <div style="font-size:0.74rem; font-weight:700; text-transform:uppercase; color:var(--ink-muted);">Suggested Headline</div>
            <div style="font-size:0.88rem; font-weight:600; margin-top:4px;">${esc(resumeAIPackage.headline || '')}</div>
          </div>
          <div style="padding:12px; border-radius:12px; background:var(--bg-subtle); border:1px solid var(--border);">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
              <span style="font-size:0.74rem; font-weight:700; text-transform:uppercase; color:var(--ink-muted);">Suggested Summary</span>
              <button type="button" class="btn btn-outline btn-sm" style="padding:3px 9px; font-size:0.74rem;" onclick="AMPRIORA_CAREER.applyResumeAIHeadline()">Apply Both</button>
            </div>
            <div style="font-size:0.84rem; color:var(--ink-muted); margin-top:4px; line-height:1.45;">${esc(resumeAIPackage.summary || '')}</div>
          </div>
        </div>

        ${
          (resumeAIPackage.bullet_rewrites || []).length
            ? `
          <div style="display:flex; flex-direction:column; gap:10px; margin-bottom:12px;">
            <div style="font-size:0.76rem; font-weight:700; text-transform:uppercase; color:var(--ink-muted);">XYZ Bullet Upgrades (Zero-Fabrication Guardrail)</div>
            ${(resumeAIPackage.bullet_rewrites || [])
              .map(
                (rw, idx) => `
              <div style="padding:12px; border-radius:12px; background:var(--bg-subtle); border:1px solid var(--border); display:flex; justify-content:space-between; align-items:flex-start; gap:12px; flex-wrap:wrap;">
                <div style="flex:1 1 420px; display:flex; flex-direction:column; gap:4px;">
                  <div style="font-size:0.76rem; color:var(--ink-muted);">Before (${esc(rw.source_type || 'item')}): <span style="text-decoration:line-through;">${esc(rw.original || '')}</span></div>
                  <div style="font-size:0.86rem; font-weight:600; color:var(--emerald);">After: ${esc(rw.improved || '')}</div>
                  ${rw.rationale ? `<div style="font-size:0.75rem; color:var(--ink-muted);">Why: ${esc(rw.rationale)}</div>` : ''}
                </div>
                <button type="button" class="btn btn-outline btn-sm" onclick="AMPRIORA_CAREER.applyResumeAIBulletAt(${idx})">Apply Bullet</button>
              </div>
            `
              )
              .join('')}
          </div>
        `
            : ''
        }

        ${
          (resumeAIPackage.ats_warnings || []).length
            ? `<div style="font-size:0.8rem; color:var(--amber); background:rgba(245,158,11,0.08); padding:10px 12px; border-radius:10px;">
                <strong>ATS Checks:</strong> ${(resumeAIPackage.ats_warnings || []).map((w) => esc(w)).join(' · ')}
              </div>`
            : ''
        }
      </div>
    `
      : '';

    const coverNoteCard = resumeCoverNote
      ? `
      <div class="card no-print" style="margin-bottom:18px; border-color:rgba(99,102,241,0.35);">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
          <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
            <span class="pill pill-accent">Tailored Outreach Draft</span>
            <span class="mono pill" style="font-size:0.72rem;">${esc(resumeCoverNote.provider_used || 'ai')} · ${resumeCoverNote.word_count || 0} words</span>
          </div>
          <div style="display:flex; gap:8px;">
            <button type="button" class="btn btn-outline btn-sm" onclick="AMPRIORA_CAREER.copyCoverNote()">Copy Text</button>
            <button type="button" class="btn btn-ghost btn-sm" onclick="AMPRIORA_CAREER.dismissCoverNote()">✕</button>
          </div>
        </div>
        <div style="font-size:0.82rem; font-weight:700; margin-bottom:6px;">Subject: ${esc(resumeCoverNote.subject || '')}</div>
        <pre id="resume-cover-note-text" style="white-space:pre-wrap; font-family:inherit; font-size:0.85rem; line-height:1.5; background:var(--bg-subtle); padding:12px; border-radius:10px; border:1px solid var(--border); margin:0;">${esc(resumeCoverNote.message || '')}</pre>
      </div>
    `
      : '';

    return `
      <div class="view-header">
        <div>
          <span class="pill pill-lime">${company.isPlaceholder ? 'Resume Builder Studio' : `Tailored for ${esc(company.company)} (${esc(company.sector || 'Tech')})`}</span>
          <h1 style="margin-top:8px;">AI Resume Builder</h1>
          <p>${company.isPlaceholder ? 'Choose a template, paste any job description, get AI suggestions to improve your summary and bullet points, and download as PDF.' : `Choose a template, optimize your resume for <strong>${esc(company.role)}</strong> or any job description, and export clean PDFs.`}</p>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          ${canUndo ? `<button class="btn btn-outline btn-sm" id="resume-undo-btn" onclick="AMPRIORA_CAREER.undoLastResumeApply()">↩ Undo Last Apply</button>` : ''}
          <button class="btn btn-outline btn-sm" id="resume-inject-proof-btn" onclick="AMPRIORA_CAREER.injectVerifiedProof()">+ Add Verified Badges</button>
          <button class="btn btn-outline btn-sm" onclick="AMPRIORA_UI.openAICoachModal('resume_jd', 'Rewrite my top 2 resume bullets with measurable impact for this target job.')">AI Coach Q&amp;A</button>
          <button class="btn btn-lime btn-sm" id="resume-ai-build-btn" ${resumeAILoading ? 'disabled' : ''} onclick="AMPRIORA_CAREER.generateResumeAI()">
            ${resumeAILoading ? 'Optimizing…' : '✨ Optimize Resume for Job'}
          </button>
          <button class="btn btn-primary btn-sm" onclick="window.print()">Print / Export PDF</button>
        </div>
      </div>

      ${aiPkgCard}
      ${coverNoteCard}

      <div class="resume-workspace">
        <div class="card no-print" style="display:flex; flex-direction:column; gap:16px;">
          <div>
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
              <label class="field-label" style="margin-bottom:0;">Resume Template (${RESUME_TEMPLATES.length})</label>
              <span class="mono" style="font-size:0.7rem; color:var(--ink-faint);">Auto-applies live</span>
            </div>
            <div id="resume-template-grid" style="display:grid; grid-template-columns:repeat(2,1fr); gap:7px;">
              ${RESUME_TEMPLATES.map(
                (t) => `
                <button type="button" class="btn btn-sm ${(cfg.template || 'swiss') === t.id ? 'btn-primary' : 'btn-outline'}"
                  style="justify-content:space-between; padding:7px 10px; font-size:0.76rem;"
                  onclick="AMPRIORA_CAREER.setResumeTemplate('${t.id}')">
                  <span>${esc(t.label)}</span>
                  <span style="opacity:0.72; font-size:0.66rem;">${esc(t.tag)}</span>
                </button>
              `
              ).join('')}
            </div>
          </div>

          <div>
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
              <label class="field-label" style="margin-bottom:0;">Typography / Font (${RESUME_FONTS.length})</label>
              <div style="display:flex; gap:5px; align-items:center;">
                ${RESUME_ACCENTS.map(
                  (ac) => `<button type="button" title="${esc(ac.label)} accent" aria-label="${esc(ac.label)} accent"
                    onclick="AMPRIORA_CAREER.setResumeAccent('${ac.hex}')"
                    style="width:16px; height:16px; border-radius:999px; border:2px solid ${(cfg.accent || '#0d9488') === ac.hex ? 'var(--ink)' : 'transparent'}; background:${ac.hex}; cursor:pointer; padding:0;"></button>`
                ).join('')}
              </div>
            </div>
            <div id="resume-font-grid" style="display:grid; grid-template-columns:repeat(2,1fr); gap:7px;">
              ${RESUME_FONTS.map(
                (f) => `
                <button type="button" class="btn btn-sm ${(cfg.font || 'jakarta') === f.id ? 'btn-primary' : 'btn-outline'}"
                  style="justify-content:space-between; padding:6px 10px; font-size:0.75rem; font-family:${f.stack};"
                  onclick="AMPRIORA_CAREER.setResumeFont('${f.id}')">
                  <span>${esc(f.label)}</span>
                  <span style="opacity:0.75; font-size:0.72rem;">${esc(f.sample)}</span>
                </button>
              `
              ).join('')}
            </div>
          </div>

          <div>
            <label class="field-label">Headline</label>
            <input class="input" value="${esc(p.headline)}" oninput="AMPRIORA_CAREER.liveUpdateHeadline(this.value)" />
          </div>

          <div>
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
              <label class="field-label" style="margin-bottom:0;">Job Description (Paste Job Details)</label>
              <button type="button" class="btn btn-ghost btn-sm" style="font-size:0.74rem; padding:2px 8px;" onclick="AMPRIORA_STATE.setTargetCompany('${esc(company.id)}'); AMPRIORA_UI.toast('Synced job details to ${esc(company.company)}!');">
                Sync to ${esc(company.company)}
              </button>
            </div>
            <textarea class="textarea" id="resume-target-jd" rows="4" oninput="AMPRIORA_CAREER.liveUpdateJD(this.value, this.selectionStart)">${esc(cfg.targetJD)}</textarea>
          </div>

          <div style="padding:14px; border-radius:14px; background:var(--bg-subtle); border:1px solid var(--border); display:flex; flex-direction:column; gap:10px;">
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <strong style="font-size:0.88rem;">AI Resume Assistant</strong>
              <span class="mono pill pill-accent" style="font-size:0.7rem;">${esc(sem.sector_detected || 'Tech')}</span>
            </div>
            <div>
              <label class="field-label" style="font-size:0.72rem;">Domain Focus</label>
              <select class="select" style="font-size:0.8rem;" onchange="AMPRIORA_CAREER.setResumeAISector(this.value)">
                ${['Auto', 'Tech', 'Banking', 'Sports', 'Dance & Arts']
                  .map((s) => `<option value="${s}" ${resumeAISector === s ? 'selected' : ''}>${s}</option>`)
                  .join('')}
              </select>
            </div>
            <button type="button" class="btn btn-primary btn-sm" style="width:100%;" ${resumeAILoading ? 'disabled' : ''} onclick="AMPRIORA_CAREER.generateResumeAI()">
              ${resumeAILoading ? 'Creating AI Suggestions…' : '✨ Write Summary &amp; Key Points'}
            </button>
            <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
              <button type="button" class="btn btn-outline btn-sm" ${resumeCoverLoading ? 'disabled' : ''} onclick="AMPRIORA_CAREER.generateCoverNote('cover_note')">
                ${resumeCoverLoading ? 'Drafting…' : '✉ Cover Letter'}
              </button>
              <button type="button" class="btn btn-outline btn-sm" ${resumeCoverLoading ? 'disabled' : ''} onclick="AMPRIORA_CAREER.generateCoverNote('recruiter_dm')">
                ${resumeCoverLoading ? 'Drafting…' : '💬 Message to Recruiter'}
              </button>
            </div>
          </div>

          <div style="padding:14px; border-radius:14px; background:var(--bg-subtle); border:1px solid var(--border);">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
              <strong>Job Description Match (%)</strong>
              <span class="mono pill ${jdScore >= 75 ? 'pill-emerald' : 'pill-amber'}">${jdScore}%</span>
            </div>
            <div class="progress-track" style="margin-bottom:8px;">
              <div class="progress-fill" style="width:${jdScore}%"></div>
            </div>
            ${
              matchedKW.length
                ? `<div style="font-size:0.76rem; color:var(--emerald); margin-bottom:6px;">Matched: ${matchedKW.map((k) => esc(k)).join(', ')}</div>`
                : ''
            }
            ${
              missingKW.length
                ? `<div style="font-size:0.8rem; color:var(--coral); margin-bottom:8px;">Missing: ${missingKW.map((k) => esc(k)).join(', ')}</div>
                   <button class="btn btn-lime btn-sm" style="width:100%;" onclick="AMPRIORA_CAREER.applyAISuggestion('${esc(missingKW[0])}')">
                     + Add "${esc(missingKW[0])}" to Skill Tracker
                   </button>`
                : `<div style="font-size:0.8rem; color:var(--emerald);">Great semantic alignment!</div>`
            }
          </div>

          <div style="padding:14px; border-radius:14px; background:var(--bg-subtle); border:1px solid var(--border); display:flex; flex-direction:column; gap:6px;">
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <strong style="font-size:0.86rem;">Resume Quality Check</strong>
              <span class="mono pill ${read.readability_score >= 80 ? 'pill-emerald' : 'pill-amber'}" style="font-size:0.72rem;">${read.readability_score}/100</span>
            </div>
            <div style="font-size:0.76rem; color:var(--ink-muted);">
              ${read.total_words} words (${read.one_page_fit ? '1-Page Fit ✓' : 'May Spill to Page 2'}) · Quantified Bullets: <strong>${read.quantified_ratio_pct}%</strong>
            </div>
            ${
              (read.warnings || []).length
                ? `<div style="font-size:0.76rem; color:var(--amber);">${read.warnings.map((w) => esc(w)).join(' · ')}</div>`
                : `<div style="font-size:0.76rem; color:var(--emerald);">Clean XYZ phrasing &amp; zero buzzword clichés.</div>`
            }
          </div>

          <div style="padding:14px; border-radius:14px; background:var(--bg-subtle); border:1px solid var(--border); display:flex; flex-direction:column; gap:8px;">
            <strong style="font-size:0.86rem;">Saved Role Versions (${savedVersions.length})</strong>
            <div style="display:flex; gap:6px;">
              <input class="input" id="resume-version-label" placeholder="${esc(company.isPlaceholder ? 'e.g. HDFC Credit Risk' : `${company.company} · ${company.role.split('(')[0].trim()}`)}" style="font-size:0.8rem;" />
              <button type="button" class="btn btn-outline btn-sm" onclick="AMPRIORA_CAREER.saveCurrentResumeVersion()">Save</button>
            </div>
            ${
              savedVersions.length
                ? savedVersions
                    .map(
                      (v) => `
                  <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; font-size:0.76rem; padding:6px 8px; border-radius:8px; background:var(--bg-elevated); border:1px solid var(--border);">
                    <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;"><strong>${esc(v.label)}</strong> · ${esc(v.savedAt)}</span>
                    <span style="display:flex; gap:4px; flex-shrink:0;">
                      <button type="button" class="btn btn-ghost btn-sm" style="padding:2px 6px; font-size:0.72rem;" onclick="AMPRIORA_CAREER.loadSavedResumeVersion('${esc(v.id)}')">Load</button>
                      <button type="button" class="btn btn-ghost btn-sm" style="padding:2px 6px; font-size:0.72rem; color:var(--coral);" onclick="AMPRIORA_CAREER.deleteSavedResumeVersion('${esc(v.id)}')">✕</button>
                    </span>
                  </div>
                `
                    )
                    .join('')
                : `<div class="muted" style="font-size:0.75rem;">Save company-specific snapshots before tailoring for another role.</div>`
            }
          </div>
        </div>

        ${_renderResumeSheetHtml(p, cfg)}
      </div>
    `;
  }

  function openPostJobModal() {
    const st = S.get();
    const role = st.authRole;
    if (role !== 'mentor' && role !== 'recruiter' && role !== 'admin') {
      window.AMPRIORA_UI.toast('Only verified Recruiters, Mentors, and Admins can post company opportunities.');
      return;
    }
    if (role === 'mentor') {
      const verStat = String(st.mentorProfile?.verificationStatus || 'verified').toLowerCase();
      if (verStat === 'pending' || verStat === 'rejected') {
        window.AMPRIORA_UI.toast('Submit verification proof & wait for Admin approval before posting student jobs.');
        window.AMPRIORA_ROLES?.openMentorVerificationModal?.();
        return;
      }
    }
    if (role === 'recruiter') {
      const recStat = String(st.recruiterProfile?.verificationStatus || 'pending').toLowerCase();
      if (recStat === 'pending' || recStat === 'rejected') {
        window.AMPRIORA_UI.toast('Verify your company recruiter account with Admin before posting live jobs.');
        window.AMPRIORA_ROLES?.openRecruiterVerificationModal?.();
        return;
      }
    }
    const defaultOrg = role === 'recruiter' ? (st.recruiterProfile?.org || '') : '';
    const defaultLoc = role === 'recruiter' ? (st.recruiterProfile?.location || '') : '';
    window.AMPRIORA_UI.openModal(`
      <div class="modal-card">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:16px;">
          <div>
            <span class="pill pill-lime" style="margin-bottom:6px;">${role === 'recruiter' ? 'Verified Recruiter Portal' : 'Employer / Recruiter Portal'}</span>
            <h2>Post a Job or Opportunity</h2>
          </div>
          <button class="btn btn-ghost btn-sm" onclick="AMPRIORA_UI.closeModal()">✕</button>
        </div>
        <form id="post-job-form" style="display:flex; flex-direction:column; gap:13px;">
          <div class="grid-3" style="gap:13px;">
            <div>
              <label class="field-label">Company / Organization Name</label>
              <input class="input" id="pj-org" value="${esc(defaultOrg)}" placeholder="e.g. Razorpay, HDFC, SAI" required />
            </div>
            <div>
              <label class="field-label">Opportunity Type</label>
              <select class="select" id="pj-type">
                <option>Job</option>
                <option>Internship</option>
                <option>Hackathon</option>
                <option>Competition</option>
              </select>
            </div>
            <div>
              <label class="field-label">Field / Sector</label>
              <select class="select" id="pj-sector">
                <option value="Auto">Auto-detect</option>
                <option value="Tech">Tech</option>
                <option value="Banking">Banking</option>
                <option value="Sports">Sports</option>
                <option value="Dance &amp; Arts">Dance &amp; Arts</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>
          <div>
            <label class="field-label">Role / Opportunity Title</label>
            <input class="input" id="pj-title" placeholder="e.g. Backend Software Engineer (Early Career)" required />
          </div>
          <div class="grid-3" style="gap:12px;">
            <div><label class="field-label">Location</label><input class="input" id="pj-loc" value="${esc(defaultLoc)}" placeholder="Bengaluru / Remote" required /></div>
            <div><label class="field-label">CTC / Stipend</label><input class="input" id="pj-stipend" placeholder="₹24L CTC or ₹60k/mo" required /></div>
            <div><label class="field-label">Deadline</label><input class="input" id="pj-deadline" placeholder="Closes Dec 25" required /></div>
          </div>
          <div class="grid-2" style="gap:12px;">
            <div>
              <label class="field-label">Required Skills (comma-separated)</label>
              <input class="input" id="pj-skills" placeholder="Python, Java, System Design, Data Structures & Algorithms" required />
            </div>
            <div>
              <label class="field-label">Min AMPRIORA Proof Score (0–400)</label>
              <select class="select" id="pj-min-score">
                <option value="0">Open (All Students · 0+)</option>
                <option value="120">Readiness Tier (120+ / 400)</option>
                <option value="220">Prime Tier (220+ / 400)</option>
                <option value="320">Pinnacle Tier (320+ / 400)</option>
              </select>
            </div>
          </div>
          <div>
            <label class="field-label">Eligibility Criteria</label>
            <input class="input" id="pj-elig" placeholder="e.g. 2026/2027 B.Tech CSE/IT · Min 7.5 CGPA" required />
          </div>
          <div>
            <label class="field-label">Official Application Link</label>
            <input class="input" id="pj-url" type="url" placeholder="https://company.com/careers/role" required />
          </div>
          <button type="submit" class="btn btn-primary" style="margin-top:4px;">Publish to Opportunities, Dashboard &amp; Career Goal →</button>
        </form>
      </div>
    `);

    document.getElementById('post-job-form').onsubmit = (e) => {
      e.preventDefault();
      const created = S.postCompanyJob({
        org: document.getElementById('pj-org').value,
        type: document.getElementById('pj-type').value,
        sector: document.getElementById('pj-sector').value,
        title: document.getElementById('pj-title').value,
        location: document.getElementById('pj-loc').value,
        stipend: document.getElementById('pj-stipend').value,
        deadline: document.getElementById('pj-deadline').value,
        reqSkills: document.getElementById('pj-skills').value,
        minProofScore: Number(document.getElementById('pj-min-score')?.value || 0),
        eligibility: document.getElementById('pj-elig').value,
        applyUrl: document.getElementById('pj-url').value
      });
      oppTab = 'opportunities';
      oppFilter = 'All';
      window.AMPRIORA_UI.closeModal();
      window.AMPRIORA_UI.toast(`${created.org} published "${created.title}" — now live in Opportunities & Career Goal!`);
    };
  }

  /* ---------------- REJECTION SHIELD MODAL & 48-HOUR PROOF SPRINTS ---------------- */
  function openRejectionShieldModal(jobId) {
    const st = S.get();
    const job = (st.postedOpportunities || []).find((o) => o.id === jobId);
    if (!job) return;
    const matchPct = S.computeOpportunityMatch(job);
    const skillStatus = (job.reqSkills || []).map((sk) => {
      const cur = S.getSkillLevel(sk);
      const ver = S.isSkillVerified(sk);
      return { name: sk, cur, ver, gap: Math.max(0, 75 - cur) };
    });
    const blockers = skillStatus.filter((s) => s.gap > 0);
    const seal = matchPct >= 78 ? 'Eligible · High Fit' : matchPct >= 62 ? 'Moderate Fit' : 'Needs More Prep First';
    const sealClass = matchPct >= 78 ? 'pill-emerald' : matchPct >= 62 ? 'pill-amber' : 'pill-coral';
    const safeUrl = /^https?:\/\//i.test(job.applyUrl || '') ? job.applyUrl : '#';

    window.AMPRIORA_UI.openModal(`
      <div class="modal-card">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
          <span class="pill ${sealClass}">✓ Job Eligibility Check · ${seal}</span>
          <button class="btn btn-ghost btn-sm" onclick="AMPRIORA_UI.closeModal()">✕</button>
        </div>
        <h2 style="font-size:1.45rem; margin-bottom:4px;">${esc(job.title)}</h2>
        <div style="font-size:0.86rem; color:var(--ink-muted); margin-bottom:16px;">${esc(job.org)} · Predicted Shortlist Odds: <strong class="mono">${matchPct}%</strong></div>

        <div style="display:flex; flex-direction:column; gap:10px; margin-bottom:18px;">
          ${skillStatus
            .map(
              (s) => `
            <div style="padding:10px 14px; border-radius:12px; background:var(--bg-subtle); border:1px solid var(--border); display:flex; justify-content:space-between; align-items:center; gap:10px;">
              <div>
                <strong>${esc(s.name)}</strong>
                <div style="font-size:0.78rem; color:${s.gap > 0 ? 'var(--coral)' : 'var(--emerald)'};">
                  ${s.gap > 0 ? `Gap: −${s.gap}% below 75% benchmark (~${Math.max(2, Math.ceil(s.gap / 5))}h prep)` : 'Clears screening threshold ✓'}
                </div>
              </div>
              <span class="mono pill ${s.ver ? 'pill-emerald' : ''}">${s.cur}%${s.ver ? ' ✓' : ''}</span>
            </div>
          `
            )
            .join('')}
        </div>

        <div style="display:flex; gap:10px; flex-wrap:wrap; justify-content:space-between; padding-top:12px; border-top:1px solid var(--border);">
          ${
            blockers.length
              ? `<button class="btn btn-outline btn-sm" onclick="AMPRIORA_UI.closeModal(); AMPRIORA_STATE.setView('assessments');">
                  Fix Gaps via Verified Test →
                </button>`
              : `<span class="pill pill-emerald">All requirements cleared!</span>`
          }
          <div style="display:flex; gap:8px;">
            ${safeUrl !== '#' ? `<a class="btn btn-outline btn-sm" href="${esc(safeUrl)}" target="_blank" rel="noopener">Open Apply Link ↗</a>` : ''}
            <button class="btn btn-primary btn-sm" onclick="AMPRIORA_STATE.markAppliedOpportunity('${job.id}'); AMPRIORA_UI.closeModal(); AMPRIORA_UI.toast('Application logged (+50 XP)!');">
              Proceed &amp; Mark Applied
            </button>
          </div>
        </div>
      </div>
    `);
  }

  function renderProofSprints() {
    const st = S.get();
    const allSprints = S.getAllProofSprints();
    const subs = st.sprintSubmissions || {};
    const timers = st.activeSprintTimers || {};
    const stepProg = st.sprintStepProgress || {};
    const verifiedCount = Object.values(subs).filter((x) => x.status === 'Verified').length;

    const getSprintStateLabel = (sp) => {
      const sub = subs[sp.id];
      if (sub?.status === 'Verified') return 'Verified';
      if (sub?.status === 'Submitted') return 'Submitted';
      if (timers[sp.id]) return 'In Progress';
      return 'Open';
    };

    const sprints = allSprints.filter((sp) => {
      const secOk = sprintSectorFilter === 'All' || sp.sector === sprintSectorFilter;
      const diffOk = sprintDiffFilter === 'All' || (sp.difficulty || 'Intermediate') === sprintDiffFilter;
      const stLabel = getSprintStateLabel(sp);
      const statOk = sprintStatusFilter === 'All' || stLabel === sprintStatusFilter;
      return secOk && diffOk && statOk;
    });

    return `
      <div class="view-header">
        <div>
          <span class="pill pill-lime">Hands-On Mini Projects · ${allSprints.length} Challenges</span>
          <h1 style="margin-top:8px;">48-Hour Mini Projects</h1>
          <p>Start the 48-hour clock, follow the Mentor checklist, and add completed projects to My Profile &amp; Resume.</p>
        </div>
        <span class="telemetry-chip">✓ ${verifiedCount} Mentor-Verified</span>
      </div>

      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:18px;">
        <div class="tab-strip" style="margin-bottom:0;">
          ${['All', 'Tech', 'Banking', 'Sports', 'Dance & Arts']
            .map(
              (sec) => `
            <button class="tab-btn ${sprintSectorFilter === sec ? 'active' : ''}"
              onclick="AMPRIORA_CAREER.setSprintSectorFilter('${sec}')">${sec}</button>
          `
            )
            .join('')}
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
          <select class="select" style="width:auto; padding:7px 11px;" aria-label="Filter Sprint Status"
            onchange="AMPRIORA_CAREER.setSprintStatusFilter(this.value)">
            ${['All', 'Open', 'In Progress', 'Submitted', 'Verified']
              .map((s) => `<option value="${s}" ${sprintStatusFilter === s ? 'selected' : ''}>Status: ${s}</option>`)
              .join('')}
          </select>
          <select class="select" style="width:auto; padding:7px 11px;" aria-label="Filter Sprint Difficulty"
            onchange="AMPRIORA_CAREER.setSprintDiffFilter(this.value)">
            ${['All', 'Beginner', 'Intermediate', 'Advanced']
              .map((d) => `<option value="${d}" ${sprintDiffFilter === d ? 'selected' : ''}>Level: ${d}</option>`)
              .join('')}
          </select>
        </div>
      </div>

      ${
        sprints.length === 0
          ? `<div class="card" style="text-align:center; padding:42px 24px;">
              <h3 style="margin-bottom:8px;">No sprints match these filters</h3>
              <p style="font-size:0.86rem; color:var(--ink-muted); margin-bottom:14px;">Reset status or difficulty filters to browse all ${allSprints.length} challenges.</p>
              <button class="btn btn-outline btn-sm" onclick="AMPRIORA_CAREER.resetSprintFilters()">Show All Sprints</button>
            </div>`
          : `<div class="grid-2">
        ${sprints
          .map((sp) => {
            const sub = subs[sp.id];
            const timerLabel = S.getSprintRemainingLabel(sp.id);
            const checkedSteps = Array.isArray(stepProg[sp.id]) ? stepProg[sp.id] : [];
            const steps = Array.isArray(sp.steps) ? sp.steps : [];
            const rubric = Array.isArray(sp.rubric) ? sp.rubric : [];
            return `
            <div class="card card-interactive" style="display:flex; flex-direction:column; gap:13px;">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
                <div style="display:flex; gap:6px; flex-wrap:wrap;">
                  <span class="pill pill-accent">${esc(sp.sector)}</span>
                  <span class="pill">${esc(sp.difficulty || 'Intermediate')}</span>
                  <span class="pill mono">${esc(sp.duration)} · +${sp.rewardXp} XP</span>
                  ${sp.isCustom ? `<span class="pill pill-lime">By ${esc(sp.postedBy || 'Mentor')}</span>` : ''}
                </div>
                ${
                  sub?.status === 'Verified'
                    ? `<span class="pill pill-emerald">✓ Verified (${sub.score}/100)</span>`
                    : sub?.status === 'Submitted'
                    ? `<span class="pill pill-amber">Awaiting Mentor Review</span>`
                    : timerLabel
                    ? `<span class="mono pill pill-lime">⏱ ${esc(timerLabel)}</span>`
                    : `<span class="pill">Open Sprint</span>`
                }
              </div>

              <div>
                <h2 style="font-size:1.2rem; margin-bottom:6px;">${esc(sp.title)}</h2>
                <p style="font-size:0.86rem; color:var(--ink-muted);">${esc(sp.brief)}</p>
              </div>

              ${
                rubric.length
                  ? `<div style="padding:10px 12px; border-radius:10px; background:var(--bg-subtle); border:1px solid var(--border);">
                      <div style="font-size:0.74rem; font-weight:700; color:var(--ink-muted); margin-bottom:6px;">MENTOR GRADING RUBRIC</div>
                      <div style="display:flex; gap:6px; flex-wrap:wrap;">
                        ${rubric.map((rb) => `<span class="pill" style="font-size:0.72rem;">${rb.weight}% · ${esc(rb.label)}</span>`).join('')}
                      </div>
                    </div>`
                  : ''
              }

              ${
                steps.length
                  ? `<div style="padding:10px 12px; border-radius:10px; background:var(--bg-subtle); border:1px solid var(--border);">
                      <div style="display:flex; justify-content:space-between; align-items:center; font-size:0.74rem; font-weight:700; color:var(--ink-muted); margin-bottom:6px;">
                        <span>SPRINT MILESTONES</span>
                        <span class="mono">${checkedSteps.length}/${steps.length} done</span>
                      </div>
                      <div style="display:flex; flex-direction:column; gap:5px;">
                        ${steps
                          .map((stText, idx) => {
                            const done = checkedSteps.includes(idx);
                            return `
                          <label style="display:flex; align-items:flex-start; gap:8px; font-size:0.8rem; cursor:pointer; color:${done ? 'var(--ink-faint)' : 'var(--ink)'}; text-decoration:${done ? 'line-through' : 'none'};">
                            <input type="checkbox" ${done ? 'checked' : ''} onchange="AMPRIORA_STATE.toggleSprintStep('${esc(sp.id)}', ${idx})" style="margin-top:2px; accent-color:var(--accent-2);" />
                            <span>${esc(stText)}</span>
                          </label>
                        `;
                          })
                          .join('')}
                      </div>
                    </div>`
                  : ''
              }

              <div style="padding:9px 12px; border-radius:10px; background:var(--bg-subtle); border:1px solid var(--border); font-size:0.8rem;">
                <strong>Deliverable:</strong> ${esc(sp.deliverable)}
              </div>

              ${
                sub?.feedback
                  ? `<div style="padding:10px 12px; border-radius:10px; background:var(--emerald-soft); font-size:0.82rem; color:var(--emerald);">
                      <strong>Mentor Feedback:</strong> ${esc(sub.feedback)}
                    </div>`
                  : ''
              }

              <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; margin-top:auto; padding-top:10px; border-top:1px solid var(--border);">
                <span style="font-size:0.8rem; color:var(--ink-muted);">Boosts: <strong>${esc(sp.skillBoost)}</strong></span>
                <div style="display:flex; gap:6px; flex-wrap:wrap;">
                  ${
                    sub?.status === 'Verified'
                      ? sub.promoted
                        ? `<span class="pill pill-emerald" style="font-size:0.74rem;">✓ Added to Profile &amp; Resume</span>`
                        : `<button type="button" class="btn btn-lime btn-sm" onclick="AMPRIORA_STATE.promoteSprintToProfile('${esc(sp.id)}'); AMPRIORA_UI.toast('Added Mini Project to My Profile &amp; Resume!');">+ Add Project to Profile</button>`
                      : !timerLabel && !sub
                      ? `<button type="button" class="btn btn-outline btn-sm" onclick="AMPRIORA_STATE.startProofSprint('${esc(sp.id)}'); AMPRIORA_UI.toast('48-Hour Timer Started — Good Luck!');">Start 48h Clock</button>`
                      : ''
                  }
                  <button class="btn btn-primary btn-sm" onclick="AMPRIORA_CAREER.openSprintModal('${esc(sp.id)}')">
                    ${sub ? 'Update Submission' : 'Submit Mini Project →'}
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

  function openSprintModal(sprintId) {
    const sp = S.getAllProofSprints().find((s) => s.id === sprintId);
    if (!sp) return;
    const prev = S.get().sprintSubmissions?.[sprintId];
    const timerLabel = S.getSprintRemainingLabel(sprintId);
    window.AMPRIORA_UI.openModal(`
      <div class="modal-card">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
          <div style="display:flex; gap:8px; align-items:center;">
            <span class="pill pill-accent">${esc(sp.sector)} · ${esc(sp.duration)}</span>
            ${timerLabel ? `<span class="mono pill pill-lime">⏱ ${esc(timerLabel)}</span>` : ''}
          </div>
          <button class="btn btn-ghost btn-sm" onclick="AMPRIORA_UI.closeModal()">✕</button>
        </div>
        <h2 style="font-size:1.38rem; margin-bottom:6px;">${esc(sp.title)}</h2>
        <p style="font-size:0.86rem; color:var(--ink-muted); margin-bottom:16px;">${esc(sp.brief)}</p>
        <form id="sprint-submit-form" style="display:flex; flex-direction:column; gap:14px;">
          <div>
            <label class="field-label">Your Solution Summary &amp; Measurable Outcome</label>
            <textarea class="textarea" rows="4" id="sp-summary" placeholder="Describe what you built, audited, scheduled, or choreographed..." required>${esc(prev?.summary || '')}</textarea>
          </div>
          <div>
            <label class="field-label">Proof Link (GitHub / Drive / Video URL — Optional)</label>
            <input class="input" id="sp-link" value="${esc(prev?.link || '')}" placeholder="https://..." />
          </div>
          <button type="submit" class="btn btn-primary">Send to Mentor Review →</button>
        </form>
      </div>
    `);

    document.getElementById('sprint-submit-form').onsubmit = (e) => {
      e.preventDefault();
      S.submitProofSprint(
        sprintId,
        document.getElementById('sp-summary').value,
        document.getElementById('sp-link').value
      );
      window.AMPRIORA_UI.closeModal();
      window.AMPRIORA_UI.toast(`Mini Project submitted to Mentor Home (+${sp.rewardXp} XP)!`);
    };
  }

  function openCreateSprintModal() {
    const role = S.get().authRole;
    if (role !== 'mentor' && role !== 'admin') {
      window.AMPRIORA_UI.toast('Only Mentors and Admins can publish new 48-Hour Mini Projects.');
      return;
    }
    window.AMPRIORA_UI.openModal(`
      <div class="modal-card">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
          <div>
            <span class="pill pill-lime" style="margin-bottom:6px;">Mentor &amp; Admin Challenge Studio</span>
            <h2>Create 48-Hour Mini Project</h2>
          </div>
          <button class="btn btn-ghost btn-sm" onclick="AMPRIORA_UI.closeModal()">✕</button>
        </div>
        <form id="create-sprint-form" style="display:flex; flex-direction:column; gap:12px;">
          <div>
            <label class="field-label">Sprint Title</label>
            <input class="input" id="cs-title" placeholder="e.g. Build a UPI Fraud Detection Rule Engine" required />
          </div>
          <div class="grid-3" style="gap:10px;">
            <div>
              <label class="field-label">Field / Sector</label>
              <select class="select" id="cs-sector">
                <option value="Tech">Tech</option>
                <option value="Banking">Banking</option>
                <option value="Sports">Sports</option>
                <option value="Dance & Arts">Dance &amp; Arts</option>
              </select>
            </div>
            <div>
              <label class="field-label">Difficulty</label>
              <select class="select" id="cs-diff">
                <option value="Beginner">Beginner</option>
                <option value="Intermediate" selected>Intermediate</option>
                <option value="Advanced">Advanced</option>
              </select>
            </div>
            <div>
              <label class="field-label">XP Reward</label>
              <input class="input" id="cs-xp" type="number" min="50" max="150" value="85" />
            </div>
          </div>
          <div class="grid-2" style="gap:10px;">
            <div>
              <label class="field-label">Target Skill Boost</label>
              <input class="input" id="cs-skill" value="System Design" placeholder="e.g. Banking & Financial Literacy" required />
            </div>
            <div>
              <label class="field-label">Expected Deliverable</label>
              <input class="input" id="cs-deliv" placeholder="e.g. GitHub repo + latency report" required />
            </div>
          </div>
          <div>
            <label class="field-label">Challenge Brief</label>
            <textarea class="textarea" rows="3" id="cs-brief" placeholder="Describe the 48-hour scenario, constraints, and outcome..." required></textarea>
          </div>
          <div>
            <label class="field-label">Grading Rubric Criteria (comma-separated, optional)</label>
            <input class="input" id="cs-rubric" placeholder="Accuracy &amp; Edge Cases, Benchmark Metric, Clarity of Write-up" />
          </div>
          <div>
            <label class="field-label">Checklist Steps (separate by semicolon or newline, optional)</label>
            <textarea class="textarea" rows="2" id="cs-steps" placeholder="Review dataset; Implement core rules; Document test results"></textarea>
          </div>
          <button type="submit" class="btn btn-primary">Publish 48h Mini Project to Students →</button>
        </form>
      </div>
    `);
    document.getElementById('create-sprint-form').onsubmit = (e) => {
      e.preventDefault();
      const created = S.createCustomProofSprint({
        title: document.getElementById('cs-title').value,
        sector: document.getElementById('cs-sector').value,
        difficulty: document.getElementById('cs-diff').value,
        rewardXp: document.getElementById('cs-xp').value,
        skillBoost: document.getElementById('cs-skill').value,
        deliverable: document.getElementById('cs-deliv').value,
        brief: document.getElementById('cs-brief').value,
        rubricCsv: document.getElementById('cs-rubric').value,
        stepsCsv: document.getElementById('cs-steps').value
      });
      window.AMPRIORA_UI.closeModal();
      window.AMPRIORA_UI.toast(`Published "${created.title}" to 48-Hour Mini Projects!`);
    };
  }

  function openCustomTrackModal() {
    window.AMPRIORA_UI.openModal(`
      <div class="modal-card">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:16px;">
          <div>
            <span class="pill pill-accent" style="margin-bottom:6px;">Private Study Goal</span>
            <h2>Set Personal Target Goal (Private Roadmap)</h2>
          </div>
          <button class="btn btn-ghost btn-sm" onclick="AMPRIORA_UI.closeModal()">✕</button>
        </div>
        <form id="custom-track-form" style="display:flex; flex-direction:column; gap:14px;">
          <div class="grid-2" style="gap:12px;">
            <div>
              <label class="field-label">Company / Organization Name</label>
              <input class="input" id="ct-company" placeholder="e.g. Morgan Stanley, TCS, BCCI, Red Chillies" required />
            </div>
            <div>
              <label class="field-label">Field / Sector</label>
              <select class="select" id="ct-sector">
                <option value="Tech">Tech</option>
                <option value="Banking">Banking</option>
                <option value="Sports">Sports</option>
                <option value="Dance & Arts">Dance &amp; Arts</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>
          <div>
            <label class="field-label">Target Position / Role</label>
            <input class="input" id="ct-role" placeholder="e.g. Quant Analyst, Football Scout, Lead Choreographer, Frontend Engineer" required />
          </div>
          <div class="grid-2" style="gap:12px;">
            <div>
              <label class="field-label">Location (Optional)</label>
              <input class="input" id="ct-loc" placeholder="e.g. Mumbai / Remote" />
            </div>
            <div>
              <label class="field-label">Compensation Band (Optional)</label>
              <input class="input" id="ct-comp" placeholder="e.g. ₹14L – ₹22L" />
            </div>
          </div>
          <div>
            <label class="field-label">Key Required Skills (comma-separated — optional)</label>
            <input class="input" id="ct-skills" placeholder="Leave blank to auto-generate field skills, or enter e.g. Python, SQL, Risk Modeling" />
          </div>
          <button type="submit" class="btn btn-primary">Generate Skill Matrix &amp; Roadmap →</button>
        </form>
      </div>
    `);

    document.getElementById('custom-track-form').onsubmit = (e) => {
      e.preventDefault();
      const created = S.addCustomTrack({
        company: document.getElementById('ct-company').value,
        sector: document.getElementById('ct-sector').value,
        role: document.getElementById('ct-role').value,
        location: document.getElementById('ct-loc').value,
        avgComp: document.getElementById('ct-comp').value,
        skillsCsv: document.getElementById('ct-skills').value
      });
      if (created) {
        trackSectorFilter = created.sector;
        simBoosts = [];
        window.AMPRIORA_UI.closeModal();
        window.AMPRIORA_UI.toast(`Created custom track: ${created.company} — ${created.role}!`);
      }
    };
  }

  function getSkillMasteryQuestions(skillName, sector) {
    const k = `${skillName} ${sector || ''}`.toLowerCase();
    if (/(html|css|tailwind|layout|responsive|flexbox|grid layout)/.test(k)) {
      return [
        { q: 'Which CSS property sets vertical spacing or cross-axis alignment inside a horizontal Flex container?', opts: ['justify-content', 'align-items', 'flex-direction', 'z-index'], ans: 1 },
        { q: 'Why prefer semantic `<button type="button">` over clickable `<div onclick>` in production web apps?', opts: ['Buttons skip CSS rules', 'Native keyboard focus, Enter/Space handling, and screen-reader accessibility work out of the box', 'Divs cannot receive events', 'Buttons disable Flexbox'], ans: 1 },
        { q: 'Which CSS setting prevents padding and borders from inflating an element beyond its declared width?', opts: ['position: fixed', 'box-sizing: border-box', 'display: inline', 'overflow: visible'], ans: 1 },
        { q: 'How do you prevent Cumulative Layout Shift (CLS) spikes when loading hero images?', opts: ['Remove all CSS media queries', 'Declare explicit width/height or CSS aspect-ratio attributes so space is reserved before image decode', 'Render images after a 5s timer', 'Inline megabytes of PNG data URLs'], ans: 1 },
        { q: 'Which selector carries the highest CSS specificity among these options?', opts: ['.btn.primary:hover', '#nav-header .btn', 'header > nav > a', 'div ul li a'], ans: 1 }
      ];
    }
    if (/(javascript|\bjs\b|typescript|react|next\.js|angular|vue|frontend|front-end|web dev)/.test(k)) {
      return [
        { q: 'In JavaScript, which callback runs first after the current synchronous call stack finishes?', opts: ['setTimeout(fn, 0)', 'Promise.resolve().then(fn) (microtask queue)', 'requestAnimationFrame', 'setInterval(fn, 0)'], ans: 1 },
        { q: 'Why is using an array index as a React `key` problematic when items can be reordered or deleted?', opts: ['Arrays reject number keys', 'React binds component DOM/state to the positional index rather than item identity, causing stale UI state', 'It breaks CSS Flexbox', 'It forces full page reloads'], ans: 1 },
        { q: 'How do you debounce a live search API input cleanly inside React or vanilla JS?', opts: ['Call fetch on every single keystroke immediately', 'Clear the previous timer inside `setTimeout` (~250–300ms) and cancel pending work on unmount/cleanup', 'Block the UI thread with a while loop', 'Disable keyboard input'], ans: 1 },
        { q: 'What problem does a cleanup return function inside `useEffect(() => { ...; return () => ... })` solve?', opts: ['CSS compilation', 'Clearing subscriptions, event listeners, or timers before re-running or unmounting to prevent memory leaks', 'Adding TypeScript types', 'Encrypting localStorage'], ans: 1 },
        { q: 'What is event delegation in the browser DOM?', opts: ['Sending clicks to another domain', 'Attaching one listener to a common parent container and inspecting `event.target.closest(...)`', 'Blocking clicks globally', 'Cloning every button node'], ans: 1 }
      ];
    }
    if (/(node|express|rest api|backend|graphql|microserv|\bapi\b)/.test(k)) {
      return [
        { q: 'Which HTTP methods should be idempotent when retried due to network timeouts?', opts: ['POST only', 'GET, PUT, and DELETE', 'CONNECT only', 'Every POST endpoint without keys'], ans: 1 },
        { q: 'Which HTTP status code distinguishes "valid login required" from "logged in, but lacks permission"?', opts: ['401 Unauthorized vs 403 Forbidden', '200 OK vs 201 Created', '404 Not Found vs 502 Bad Gateway', '301 vs 302'], ans: 0 },
        { q: 'What is an N+1 database query problem in REST/GraphQL backends, and how is it fixed?', opts: ['Too many CSS files; merge stylesheets', 'Executing 1 parent query + N per-item queries in a loop; fix via JOINs or batched `WHERE id IN (...)` queries', 'Storing JSON in localStorage', 'Disabling TLS certificates'], ans: 1 },
        { q: 'Why does a browser send an HTTP `OPTIONS` preflight request before certain cross-origin `POST` or `PUT` calls?', opts: ['To compress HTML', 'To verify CORS headers (`Access-Control-Allow-Origin`, methods, headers) are permitted by the API server', 'To download favicon.ico', 'To hash passwords'], ans: 1 },
        { q: 'Why should API servers use database connection pools rather than opening a fresh TCP/TLS connection per request?', opts: ['Pools eliminate SQL syntax', 'Reusing warm connections cuts handshake latency and stops DB connection exhaustion under load', 'Pools bypass indexes', 'Pools store UI state'], ans: 1 }
      ];
    }
    if (/(hackathon|buildathon|prototyping|\bmvp\b|ideathon|sprint)/.test(k)) {
      return [
        { q: 'In a 24–48 hour hackathon, what is the smartest engineering scope strategy?', opts: ['Build 12 half-working settings pages', 'Build one end-to-end working user loop solving the core pain point cleanly before adding extras', 'Spend 18 hours configuring custom fonts', 'Skip error handling during live demo'], ans: 1 },
        { q: 'How should your team keep Git merges painless during a fast hackathon build?', opts: ['Everyone pushes directly to main blindly', 'Split cleanly by UI/API modules, pull frequently, and keep `.env` secrets out of commits', 'Share code in chat screenshots', 'Never commit until hour 23'], ans: 1 },
        { q: 'What turns a hackathon pitch from "cool concept" into a winning demo?', opts: ['Reading 25 slides of text', 'Showing the live problem -> working end-to-end product flow -> clear impact & technical differentiator', 'Apologies for broken login', 'Only talking about logo colors'], ans: 1 },
        { q: 'Why keep seeded fallback test data ready for a live hackathon evaluation?', opts: ['To hide source code', 'If venue Wi-Fi or third-party rate limits fail on stage, the live workflow still demonstrates smoothly', 'To inflate database cost', 'To skip backend design'], ans: 1 },
        { q: 'Which tech stack choice maximizes shipping speed without sacrificing credibility?', opts: ['Writing an OS kernel from scratch', 'Managed auth/DB + proven UI & REST API libraries so team effort focuses on core domain logic', 'Untested beta frameworks with no docs', 'Hardcoding static HTML only'], ans: 1 }
      ];
    }
    if (/(python|ai\b|ml\b|machine learning|llm|nlp|genai|deep learning|prompt)/.test(k)) {
      return [
        { q: 'Why is `def append_item(x, items=[]):` considered a classic Python interview bug?', opts: ['Lists cannot hold strings', 'Default mutable arguments are evaluated once at function definition time and shared across calls', 'Python lacks lists', 'Indentation errors occur'], ans: 1 },
        { q: 'When building an AI app over company docs, why choose RAG (Retrieval-Augmented Generation) before fine-tuning?', opts: ['RAG permanently deletes model weights', 'RAG keeps facts fresh, citable from source chunks, and avoids expensive retraining for knowledge updates', 'Fine-tuning makes inference free', 'RAG disables prompts'], ans: 1 },
        { q: 'On an imbalanced fraud dataset (1% fraud), why is raw Accuracy misleading and what should you report instead?', opts: ['A model guessing "not fraud" scores 99% accuracy; report Precision, Recall, F1, and PR-AUC', 'Use lowercase labels', 'Drop all fraud rows', 'Increase learning rate to 100'], ans: 0 },
        { q: 'How do Python generators (`yield`) improve backend/data pipelines over eager list creation?', opts: ['They delete RAM manually', 'They stream one item lazily at a time in O(1) extra memory', 'They compile C++ binaries', 'They disable exceptions'], ans: 1 },
        { q: 'Which technique directly detects overfitting during model training?', opts: ['Testing on the exact training rows only', 'Comparing training loss vs held-out validation loss (plus k-fold cross-validation)', 'Removing all features', 'Using 1 data point'], ans: 1 }
      ];
    }
    if (/(dsa|data structure|algorithm|java\b|c\+\+|\bcpp\b|problem solving)/.test(k)) {
      return [
        { q: 'Which algorithm finds the shortest path in an unweighted graph?', opts: ['Depth-First Search (DFS)', 'Breadth-First Search (BFS)', 'Bubble Sort', 'Binary Tree Postorder'], ans: 1 },
        { q: 'When is the Sliding Window pattern applicable on an array/string interview problem?', opts: ['Only on sorted linked lists', 'Contiguous subarray/substring problems where expanding/shrinking bounds satisfies a monotonic condition in O(n)', 'Random tree traversals', 'Matrix inversion'], ans: 1 },
        { q: 'What is the average vs worst-case lookup complexity of a Hash Map / Dictionary?', opts: ['O(n) average, O(1) worst', 'O(1) average, O(n) worst-case under heavy hash collisions', 'O(log n) average, O(n!) worst', 'O(n^2) always'], ans: 1 },
        { q: 'Which two properties signal a Dynamic Programming (DP) solution applies?', opts: ['Random recursion + global state', 'Optimal substructure + overlapping subproblems (memoization or tabulation)', 'Unsorted heaps only', 'Linear printing'], ans: 1 },
        { q: 'What requirement must hold before applying Binary Search on an answer space `[lo, hi]`?', opts: ['Elements must all be negative', 'A monotonic predicate `check(mid)` switching cleanly from false to true (or true to false)', 'Graph must be cyclic', 'Array length must be prime'], ans: 1 }
      ];
    }
    if (/(system design|architecture|scalab)/.test(k)) {
      return [
        { q: 'How does making API servers stateless unlock horizontal auto-scaling behind a load balancer?', opts: ['Clients only connect to server #1', 'Any replica can serve any request when session/state lives in Redis/DB instead of local process RAM', 'Requests skip authentication', 'Static files vanish'], ans: 1 },
        { q: 'What is the write-path tradeoff of adding several secondary B-Tree indexes on a busy SQL table?', opts: ['Writes become instant', 'SELECT queries speed up, but INSERT/UPDATE/DELETE operations incur extra index-maintenance overhead', 'Disk usage drops to zero', 'Joins stop working'], ans: 1 },
        { q: 'Why decouple email/PDF/video jobs into a message queue (e.g., Kafka/RabbitMQ/SQS) instead of running them inline?', opts: ['To increase API timeouts', 'To keep user-facing p95 latency fast and absorb traffic spikes with retryable background workers', 'To bypass databases', 'To expose secrets'], ans: 1 },
        { q: 'What is a Cache Stampede (thundering herd), and how do you mitigate it?', opts: ['Too many CSS borders', 'Many concurrent misses hitting the DB when a hot cache key expires; use request coalescing / jittered TTLs', 'DNS shutting down HTTPS', 'CPU clock overflow'], ans: 1 },
        { q: 'Why apply Rate Limiting (e.g., Token Bucket / Sliding Window in Redis) at an API Gateway?', opts: ['To slow static HTML caching', 'To protect downstream services from abuse, scraping, and accidental retry floods per user/IP', 'To disable JSON parsing', 'To bypass TLS'], ans: 1 }
      ];
    }
    if (k.includes('cloud') || k.includes('devops') || k.includes('linux') || k.includes('distributed') || k.includes('ci/cd') || k.includes('git')) {
      return [
        { q: 'Why are readiness probes preferred over basic process checks in Kubernetes/container deployments?', opts: ['They delete old logs automatically', 'They verify the service can actually accept live traffic before routing requests', 'They bypass load balancers', 'They disable TLS encryption'], ans: 1 },
        { q: 'Which Git workflow safely integrates a feature branch onto an updated `main` cleanly for code review?', opts: ['Editing files directly on production SSH', 'Syncing `git pull --rebase origin main` locally, running tests, and opening a reviewed Pull Request', 'Force-pushing blindly over teammates’ work', 'Committing build artifacts and `.env` keys'], ans: 1 },
        { q: 'What is the main advantage of containerization (Docker) across dev and production?', opts: ['Higher RAM overhead only', 'Consistent runtime dependencies and reproducible builds across environments', 'Removes all need for networking', 'Automatically writes business logic'], ans: 1 },
        { q: 'Which deployment pattern shifts traffic between two identical environments for near-zero downtime rollback?', opts: ['Manual FTP copy', 'Blue-Green deployment', 'Single-instance reboot', 'Hardcoded IP swap'], ans: 1 },
        { q: 'Why should distributed services implement exponential backoff with jitter on retries?', opts: ['To overload failing servers faster', 'To spread retry storms and let recovering services stabilize', 'To freeze client threads permanently', 'To drop HTTP status codes'], ans: 1 }
      ];
    }
    if (k.includes('excel') || k.includes('modeling') || k.includes('visualization') || k.includes('tableau') || k.includes('power bi')) {
      return [
        { q: 'Why is `XLOOKUP` or `INDEX-MATCH` preferred over `VLOOKUP` in company financial & ops workbooks?', opts: ['VLOOKUP works only on Macs', 'Inserting/reordering columns breaks hardcoded column-index numbers in VLOOKUP and it cannot look left cleanly', 'INDEX-MATCH disables formulas', 'Excel bans VLOOKUP'], ans: 1 },
        { q: 'In a three-statement financial model, how does Net Income flow from the Income Statement?', opts: ['Directly into Inventory cost only', 'Into Retained Earnings on the Balance Sheet and the top of Cash Flow from Operations', 'It disappears each quarter', 'Into Share Price directly'], ans: 1 },
        { q: 'Which chart practice avoids misleading executives during stakeholder reviews?', opts: ['Truncating bar-chart Y-axes to exaggerate 1% differences', 'Starting bar axes at zero, labeling units clearly, and sorting categories purposefully', '3D exploded pie charts with 14 tiny slices', 'Omitting time units'], ans: 1 },
        { q: 'How do PivotTables speed up multi-dimensional revenue or cohort slicing without mutating raw data?', opts: ['They delete duplicate customer rows', 'They aggregate dynamically across rows, columns, and filters while keeping raw tables untouched', 'They convert numbers to images', 'They skip missing values silently'], ans: 1 },
        { q: 'What makes a Data Table / Sensitivity Analysis valuable in a business case?', opts: ['It hides assumptions', 'It shows how Net Margin or NPV shifts across worst/base/best assumptions simultaneously', 'It fixes all prices to zero', 'It removes formulas'], ans: 1 }
      ];
    }
    if (k.includes('sql') || k.includes('analytics') || k.includes('product')) {
      return [
        { q: 'Which SQL clause filters aggregated groups AFTER `GROUP BY` runs?', opts: ['WHERE', 'HAVING', 'ORDER BY', 'LIMIT'], ans: 1 },
        { q: 'What does a `LEFT JOIN` between `users` and `orders` preserve?', opts: ['Only users with zero orders', 'All rows from `users` plus matching `orders` rows (or NULLs)', 'Only intersecting rows', 'Random rows from both tables'], ans: 1 },
        { q: 'In product funnel analytics, what is a "North Star Metric"?', opts: ['A vanity pageview count', 'The single core metric capturing long-term customer value delivered', 'Total developer lines of code', 'Server CPU temperature'], ans: 1 },
        { q: 'Before declaring an A/B test winner, what must you verify?', opts: ['Color of the button only', 'Adequate sample size and statistical significance (low p-value / confidence interval)', 'Stopping after the first 5 clicks', 'Running only on one browser tab'], ans: 1 },
        { q: 'Why is Cohort Retention more reliable than raw total signups?', opts: ['It shows whether users actually keep returning over weeks 1–4+', 'It inflates marketing spend', 'It hides churned accounts', 'It ignores active usage'], ans: 0 }
      ];
    }
    if (k.includes('security') || k.includes('iam') || k.includes('appsec') || k.includes('cyber') || k.includes('owasp')) {
      return [
        { q: 'What is the most reliable defense against SQL Injection (SQLi)?', opts: ['Hiding database table names in CSS', 'Using parameterized / prepared SQL statements cleanly separating code and data', 'Shortening passwords to 4 chars', 'Disabling HTTPS'], ans: 1 },
        { q: 'What does the Principle of Least Privilege in IAM mean?', opts: ['Giving every user full root admin rights', 'Granting identities only the minimum permissions required for their exact role', 'Sharing one password across teams', 'Turning off authentication tokens'], ans: 1 },
        { q: 'Why should JWT access tokens carry short expiration times (`exp`)?', opts: ['To make payloads larger', 'To limit exposure window if a token is leaked or compromised', 'To allow unsigned logins', 'To bypass role verification'], ans: 1 },
        { q: 'Which vulnerability occurs when untrusted user HTML/JS executes inside another user’s browser?', opts: ['Cross-Site Scripting (XSS)', 'DNS caching', 'Load balancing', 'Gzip compression'], ans: 0 },
        { q: 'Why do modern backends hash passwords with salted PBKDF2/bcrypt instead of plain SHA-256?', opts: ['Hashes are shorter', 'Salts and slow work factors block rainbow tables and brute-force attacks', 'Plaintext is faster to read', 'Browsers require plaintext cookies'], ans: 1 }
      ];
    }
    if (k.includes('bank') || k.includes('risk') || k.includes('accounting') || k.includes('kyc') || k.includes('finance') || k.includes('quant') || k.includes('audit')) {
      return [
        { q: 'In financial risk, what does Value at Risk (VaR) estimate?', opts: ['Maximum possible office rent', 'Maximum expected portfolio loss over a given timeframe at a chosen confidence level', 'Guaranteed risk-free return', 'Total number of bank branches'], ans: 1 },
        { q: 'Which document/check verifies customer identity & source of funds under KYC/AML?', opts: ['Restaurant bill', 'Government ID + Address Verification + Sanctions/PEP Screening', 'Social media bio', 'Unverified nickname'], ans: 1 },
        { q: 'If Current Assets = ₹180 Cr and Current Liabilities = ₹120 Cr, what is the Current Ratio?', opts: ['0.67x', '1.50x', '2.50x', '3.00x'], ans: 1 },
        { q: 'What happens to a company’s Net Profit Margin if operating expenses spike while revenue stays flat?', opts: ['Net Profit Margin decreases', 'Net Profit Margin doubles', 'Share count turns negative', 'Debt vanishes'], ans: 0 },
        { q: 'Which metric tracks overdue loans beyond 90 days in banking?', opts: ['Gross NPA (Non-Performing Asset)', 'Dividend Yield', 'Inventory Turnover', 'Book Value'], ans: 0 }
      ];
    }
    if (k.includes('sport') || k.includes('conditioning') || k.includes('nutrition') || k.includes('tournament') || k.includes('athlet') || k.includes('rehab') || k.includes('biomech')) {
      return [
        { q: 'Which recovery ratio best balances workload and rest in weekly athletic conditioning?', opts: ['All-out sprints every hour with zero sleep', 'Progressive overload paired with scheduled rest/deload days and hydration', 'Skipping warmups before max lifts', 'Zero carbohydrates on match days'], ans: 1 },
        { q: 'In an 8-team knockout tournament, how many matches are played in total?', opts: ['6', '7', '8', '14'], ans: 1 },
        { q: 'Which immediate protocol helps limit acute soft-tissue swelling post-injury?', opts: ['R.I.C.E. (Rest, Ice, Compression, Elevation)', 'Immediate heavy squats', 'Skipping medical evaluation', 'Tight tourniquet'], ans: 0 },
        { q: 'Before a 90-minute match, athletes prioritize which fuel source?', opts: ['Complex carbohydrates and electrolytes', 'Pure frying oil', 'No fluids 12 hours prior', 'Refined sugar only'], ans: 0 },
        { q: 'Why track Rate of Perceived Exertion (RPE) alongside heart rate?', opts: ['To measure stadium noise', 'To catch early fatigue and prevent overtraining injuries', 'To replace coaching', 'To calculate ticket tax'], ans: 1 }
      ];
    }
    if (k.includes('dance') || k.includes('rhythm') || k.includes('stage') || k.includes('choreo') || k.includes('classical')) {
      return [
        { q: 'How many beats make up two standard 4/4 bars (one choreography count cycle)?', opts: ['4 counts', '8 counts', '10 counts', '12 counts'], ans: 1 },
        { q: 'What is the purpose of stage "spiking" (marking floor tape) before showtime?', opts: ['To trip performers', 'To lock exact center, wing, and formation coordinates under stage lighting', 'To measure sound decibels', 'To replace music tracks'], ans: 1 },
        { q: 'Why align lighting cues to musical transitions in a cue sheet?', opts: ['To confuse the tech booth', 'To amplify climax, entrances, and spatial shifts seamlessly on beat', 'To shorten rehearsals randomly', 'To mute audio'], ans: 1 },
        { q: 'What is "marking" during full-cast choreography rehearsals?', opts: ['Running formations and timing at ~50% physical energy to lock memory safely', 'Writing scores on costumes', 'Canceling showtime', 'Turning off speakers'], ans: 0 },
        { q: 'How do staggered diagonal lines improve ensemble stage presence?', opts: ['They hide front-row dancers', 'They open clear audience sightlines to every performer simultaneously', 'They eliminate transitions', 'They cut stage width'], ans: 1 }
      ];
    }
    if (k.includes('communication') || k.includes('star') || k.includes('hr') || k.includes('leadership') || k.includes('management')) {
      return [
        { q: 'In the STAR interview framework, which two letters carry the highest hiring signal for companies?', opts: ['Situation & Task definitions alone', 'Your personal Actions (A) and quantified Result metrics (R)', 'Using buzzwords without outcomes', 'Reading the job description aloud'], ans: 1 },
        { q: 'When an interviewer gives an open-ended problem statement, what should you do in the first 60 seconds?', opts: ['Jump straight into solving guesses', 'Ask clarifying questions about constraints, scale, and target users before proposing design tradeoffs', 'Stay silent for 3 minutes', 'Say any approach works equally'], ans: 1 },
        { q: 'How should you answer "Tell me about a project failure or production bug you faced"?', opts: ['Blame teammates or tools', 'Own what went wrong concisely, explain the root-cause fix, and share what guardrail you added afterward', 'Claim you never make mistakes', 'Change the topic'], ans: 1 },
        { q: 'How do strong candidates explain complex work to non-technical stakeholders or HR?', opts: ['Listing every low-level syntax rule', 'Leading with customer impact, latency/cost saved, and clear why-it-mattered context', 'Refusing to simplify', 'Reading raw error logs'], ans: 1 },
        { q: 'Which closing question demonstrates genuine preparation at the end of a company interview?', opts: ['"What does your company do?"', '"What outcomes will define success for this role in the first 90 days?"', '"How much vacation can I take week one?"', 'Asking zero questions'], ans: 1 }
      ];
    }
    return [
      { q: `In a technical or case interview for ${skillName}, what demonstrates real applied mastery?`, opts: ['Reciting textbook definitions only', 'Walking through constraints, tradeoffs, edge cases, and measurable before/after outcomes', 'Skipping validation checks', 'Avoiding concrete numbers'], ans: 1 },
      { q: 'When diagnosing a performance drop or failure bottleneck, what should come first?', opts: ['Guessing randomly without measuring', 'Reproducing the issue reliably and measuring baseline metrics before changing one variable at a time', 'Deleting diagnostic logs', 'Ignoring edge inputs'], ans: 1 },
      { q: `What turns hands-on work in ${skillName} into hireable company proof?`, opts: ['Private unverified claims', 'A documented artifact with clean assumptions, edge-case coverage, and measurable results', 'No peer review', 'Zero documentation'], ans: 1 },
      { q: 'Why verify assumptions with small tests early before scaling a solution?', opts: ['It slows projects forever', 'It catches faulty requirements early when fixes cost 10x less time and effort', 'It hides defects', 'It removes monitoring'], ans: 1 },
      { q: 'Which engineering/execution habit keeps cross-functional teams aligned on deadlines?', opts: ['Late surprises on final hour', 'Clear scope milestones, early blocker escalation, and verified handoffs', 'Zero status updates', 'Duplicate unreviewed work'], ans: 1 }
    ];
  }

  function openSkillMasteryQuiz(skillName, targetLevel) {
    const company = S.getDreamCompany();
    const tgt = Math.max(80, Number(targetLevel) || 85);
    const questions = getSkillMasteryQuestions(skillName, company.sector);

    window.AMPRIORA_UI.openModal(`
      <div class="modal-card" style="max-width:680px;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
          <div>
            <span class="pill pill-lime" style="margin-bottom:6px;">Domain Verification · ${esc(company.company)}</span>
            <h2>${esc(skillName)} Mastery Test (5 Questions + Proof)</h2>
          </div>
          <button class="btn btn-ghost btn-sm" onclick="AMPRIORA_UI.closeModal()">✕</button>
        </div>
        <p style="font-size:0.84rem; color:var(--ink-muted); margin-bottom:14px;">
          Score <strong>4/5 (80%+)</strong> and log your applied proof to verify <strong>${esc(skillName)}</strong> at <strong>${tgt}%</strong> toward <strong>100% Overall Fit</strong>.
        </p>
        <form id="skill-mastery-form" style="display:flex; flex-direction:column; gap:14px; max-height:66vh; overflow-y:auto; padding-right:4px;">
          ${questions
            .map(
              (item, qIdx) => `
            <div style="padding:12px 14px; border-radius:12px; background:var(--bg-subtle); border:1px solid var(--border);">
              <div style="font-weight:700; font-size:0.86rem; margin-bottom:8px;">Q${qIdx + 1}. ${esc(item.q)}</div>
              <div style="display:flex; flex-direction:column; gap:6px;">
                ${item.opts
                  .map(
                    (opt, oIdx) => `
                  <label style="display:flex; align-items:center; gap:8px; font-size:0.82rem; cursor:pointer;">
                    <input type="radio" name="sm-q-${qIdx}" value="${oIdx}" required />
                    <span>${esc(opt)}</span>
                  </label>
                `
                  )
                  .join('')}
              </div>
            </div>
          `
            )
            .join('')}
          <div>
            <label class="field-label">Q6 (Applied Proof). Describe one metric, deliverable, or scenario you completed in ${esc(skillName)}</label>
            <textarea class="textarea" rows="2" id="sm-proof" placeholder="e.g. Built, audited, rehearsed, or tested end-to-end with measurable output..." required></textarea>
          </div>
          <div id="sm-quiz-feedback" class="hidden" style="padding:10px 12px; border-radius:10px; background:var(--coral-soft); color:var(--coral); font-size:0.82rem; font-weight:600;"></div>
          <button type="submit" class="btn btn-primary">Submit 5-Question Test &amp; Verify at ${tgt}% →</button>
        </form>
      </div>
    `);

    const smForm = document.getElementById('skill-mastery-form');
    if (smForm) {
      smForm.onsubmit = (e) => {
      e.preventDefault();
      let correct = 0;
      questions.forEach((item, qIdx) => {
        const picked = document.querySelector(`input[name="sm-q-${qIdx}"]:checked`);
        if (picked && Number(picked.value) === item.ans) correct += 1;
      });
      if (correct < 4) {
        const fb = document.getElementById('sm-quiz-feedback');
        if (fb) {
          fb.classList.remove('hidden');
          fb.textContent = `Scored ${correct}/${questions.length} (${Math.round((correct / questions.length) * 100)}%). Need at least 4/5 (80%) to verify — review your choices and retry!`;
        }
        return;
      }
      S.addSkill(skillName, tgt, company.sector || 'Verified', true);
      window.AMPRIORA_UI.closeModal();
      window.AMPRIORA_UI.toast(`Passed ${correct}/${questions.length}! Verified ${skillName} at ${tgt}% toward 100% Fit!`);
    };
    }
  }

  return {
    renderProfile,
    renderSkillsVerification,
    renderDreamTrack,
    renderOpportunities,
    renderResumeBuilder,
    renderProofSprints,
    openEditProfileModal,
    openAddSkillModal,
    openProjectModal,
    openAddProjectModal,
    openExperienceModal,
    openAddExperienceModal,
    openEducationModal,
    openAddEducationModal,
    openCertificationModal,
    openAddCertificationModal,
    openAchievementModal,
    openAddAchievementModal,
    openClearProfileModal,
    copyProfileSummary,
    openReextractResumeModal,
    openPostJobModal,
    openRejectionShieldModal,
    openSprintModal,
    openCreateSprintModal,
    openCustomTrackModal,
    openSkillMasteryQuiz,
    selectTrack: (trackId) => {
      simBoosts = [];
      S.setTargetCompany(trackId);
      const comp = S.getDreamCompany();
      window.AMPRIORA_UI.toast(`Switched to ${comp.company} (${comp.sector || 'Tech'})!`);
    },
    setProfileTab: (t) => { profileTab = t; window.AMPRIORA_UI.render(); },
    setSkillCatFilter: (c) => { skillCatFilter = c; window.AMPRIORA_UI.render(); },
    setSkillStageFilter: (stFilter) => {
      skillStageFilter = stFilter || 'All';
      verifiedOnlyFilter = skillStageFilter === 'Verified';
      window.AMPRIORA_UI.render();
    },
    setSkillSearch: (val, caret, inputId) => {
      skillSearchQuery = val || '';
      window.AMPRIORA_UI.render();
      requestAnimationFrame(() => {
        const el = document.getElementById(inputId || 'sv-skill-search') || document.getElementById('profile-skill-search');
        if (el) {
          el.focus();
          const pos = typeof caret === 'number' ? caret : el.value.length;
          el.setSelectionRange(pos, pos);
        }
      });
    },
    toggleVerifiedSkillsOnly: () => { verifiedOnlyFilter = !verifiedOnlyFilter; window.AMPRIORA_UI.render(); },
    resolveAssessmentForSkill,
    verifyProfileSkill: (skillName, targetPct = 85, sectorHint = '') => {
      const assessId = resolveAssessmentForSkill(skillName, sectorHint);
      if (assessId && window.AMPRIORA_GROWTH?.openAssessmentById) {
        window.AMPRIORA_GROWTH.openAssessmentById(assessId, skillName);
      } else if (assessId) {
        S.setView('assessments');
      } else {
        openSkillMasteryQuiz(skillName, Number(targetPct) || 85);
      }
    },
    setTrackSectorFilter: (sec) => {
      trackSectorFilter = sec;
      simBoosts = [];
      if (sec !== 'All') {
        const cur = S.getDreamCompany();
        if ((cur.sector || 'Tech') !== sec) {
          const firstInSector = S.getAllTracks().find((c) => (c.sector || 'Tech') === sec);
          if (firstInSector) {
            S.setTargetCompany(firstInSector.id);
            return;
          }
        }
      }
      window.AMPRIORA_UI.render();
    },
    setTrackSearch: (val, caret) => {
      trackSearchQuery = val;
      window.AMPRIORA_UI.render();
      requestAnimationFrame(() => {
        const el = document.getElementById('dream-track-search');
        if (el) {
          el.focus();
          const pos = typeof caret === 'number' ? caret : el.value.length;
          el.setSelectionRange(pos, pos);
        }
      });
    },
    setTrackSort: (mode) => { trackSortMode = mode || 'fit'; window.AMPRIORA_UI.render(); },
    toggleComparePanel: () => { showComparePanel = !showComparePanel; window.AMPRIORA_UI.render(); },
    setCompareTrack: (id) => { compareTrackId = id; window.AMPRIORA_UI.render(); },
    setWeeklyStudyHours: (hrs) => { weeklyStudyHours = Math.min(30, Math.max(4, Number(hrs) || 10)); window.AMPRIORA_UI.render(); },
    exportDreamRoadmap: () => {
      const comp = S.getDreamCompany();
      const rd = S.computeReadiness(comp);
      const summary = [
        `AMPRIORA Career Goal: ${comp.company} — ${comp.role} (${comp.sector || 'Tech'})`,
        `Overall Fit: ${rd.overallPct}% | Roadmap Done: ${rd.doneCount}/${rd.totalCount}`,
        'Skill Gaps: ' + rd.gaps.map((g) => `${g.name} (${g.current}%/${g.target}%)`).join(', ')
      ].join('\n');
      try {
        navigator.clipboard?.writeText(summary);
      } catch (_) {}
      if (typeof window.print === 'function') window.print();
      window.AMPRIORA_UI.toast(`Copied ${comp.company} roadmap & opened Print/PDF!`);
    },
    setSprintSectorFilter: (sec) => { sprintSectorFilter = sec; window.AMPRIORA_UI.render(); },
    setSprintStatusFilter: (val) => { sprintStatusFilter = val; window.AMPRIORA_UI.render(); },
    setSprintDiffFilter: (val) => { sprintDiffFilter = val; window.AMPRIORA_UI.render(); },
    resetSprintFilters: () => { sprintSectorFilter = 'All'; sprintStatusFilter = 'All'; sprintDiffFilter = 'All'; window.AMPRIORA_UI.render(); },
    setDreamGoalTab: (t) => { dreamGoalTab = t; window.AMPRIORA_UI.render(); },
    getHiringBlueprint,
    toggleGpsSim: (id) => {
      const idx = simBoosts.indexOf(id);
      if (idx === -1) simBoosts.push(id);
      else simBoosts.splice(idx, 1);
      window.AMPRIORA_UI.render();
    },
    resetGpsSim: () => { simBoosts = []; window.AMPRIORA_UI.render(); },
    commitGpsPlan: () => {
      const company = S.getDreamCompany();
      const activeScenarios = getGpsScenariosForCompany(company);
      const picked = activeScenarios.filter((sc) => simBoosts.includes(sc.id));
      if (!picked.length) {
        window.AMPRIORA_UI.toast('Select at least one simulated skill first!');
        return;
      }
      picked.forEach((sc) => {
        S.addSkill(sc.skill, Math.min(95, S.getSkillLevel(sc.skill) + 8), company.sector || 'Goal');
      });
      simBoosts = [];
      window.AMPRIORA_UI.toast(`Committed ${company.company} Career Goal targets to My Profile!`);
    },
    setOppTab: (t) => { oppTab = t; window.AMPRIORA_UI.render(); },
    setOppFilter: (f) => { oppFilter = f; window.AMPRIORA_UI.render(); },
    setTeamFilter: (val, caret) => {
      teamFilter = val;
      window.AMPRIORA_UI.render();
      requestAnimationFrame(() => {
        const el = document.getElementById('squad-search-box');
        if (el) {
          el.focus();
          const pos = typeof caret === 'number' ? caret : el.value.length;
          el.setSelectionRange(pos, pos);
        }
      });
    },
    toggleSquadMatch: () => { squadSmartMatch = !squadSmartMatch; window.AMPRIORA_UI.render(); },
    requestTeammate: (id) => {
      if (S.get().requestedTeammates.includes(id)) {
        S.setView('community');
      } else {
        S.sendCollabRequest(id);
        window.AMPRIORA_UI.toast('Collaboration request sent!');
        S.setView('community');
      }
    },
    setResumeTemplate: (tpl) => { S.get().resumeConfig.template = tpl; S.syncProfileToBackend?.(); S.notify(); },
    setResumeFont: (fontId) => { S.get().resumeConfig.font = fontId; S.syncProfileToBackend?.(); S.notify(); },
    setResumeAccent: (hex) => { S.get().resumeConfig.accent = hex; S.syncProfileToBackend?.(); S.notify(); },
    liveUpdateHeadline: (val) => {
      S.get().profile.headline = val;
      const h = document.querySelector('#resume-print-sheet .resume-headline-text');
      if (h) h.textContent = val;
      localStorage.setItem('ampriora_state_v3', JSON.stringify(S.get()));
    },
    liveUpdateJD: (val, caret) => {
      S.get().resumeConfig.targetJD = val;
      S.notify();
      if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(() => {
          const el = document.getElementById('resume-target-jd');
          if (el) {
            el.focus();
            const pos = typeof caret === 'number' ? caret : el.value.length;
            try { el.setSelectionRange(pos, pos); } catch (_) {}
          }
        });
      }
    },
    setResumeAISector: (sec) => { resumeAISector = sec || 'Auto'; window.AMPRIORA_UI.render(); },
    setResumeAIProvider: (prov) => { resumeAIProvider = prov || 'auto'; window.AMPRIORA_UI.render(); },
    dismissResumeAI: () => {
      if (resumeAIPackage && (resumeAIPackage.bullet_rewrites || []).length && typeof S.sendResumeFeedback === 'function') {
        const first = resumeAIPackage.bullet_rewrites[0];
        const comp = S.getDreamCompany();
        S.sendResumeFeedback({
          action: 'dismissed',
          original_text: first.original,
          suggested_text: first.improved,
          final_text: first.original,
          sector: resumeAIPackage.sector_detected || 'Tech',
          target_role: comp.isPlaceholder ? '' : comp.role,
          target_company: comp.isPlaceholder ? '' : comp.company,
          source_type: first.source_type || 'experience',
          provider_used: resumeAIPackage.provider_used,
          model_used: resumeAIPackage.model_used
        });
      }
      resumeAIPackage = null;
      window.AMPRIORA_UI.render();
    },
    generateResumeAI: async () => {
      if (resumeAILoading) return;
      resumeAILoading = true;
      window.AMPRIORA_UI.render();
      try {
        const comp = S.getDreamCompany();
        const cfg = S.get().resumeConfig || {};
        resumeAIPackage = await S.buildResumeWithAI({
          targetJD: cfg.targetJD || '',
          targetRole: comp.isPlaceholder ? '' : comp.role,
          targetCompany: comp.isPlaceholder ? '' : comp.company,
          sector: resumeAISector,
          provider: resumeAIProvider
        });
        window.AMPRIORA_UI.toast(`AI Resume Suggestions ready (${resumeAIPackage.provider_used || 'ai'})!`);
      } finally {
        resumeAILoading = false;
        window.AMPRIORA_UI.render();
      }
    },
    applyResumeAIHeadline: () => {
      if (!resumeAIPackage) return;
      S.applyResumeAIHeadlineSummary(resumeAIPackage.headline, resumeAIPackage.summary);
      if (typeof S.sendResumeFeedback === 'function') {
        const comp = S.getDreamCompany();
        S.sendResumeFeedback({
          action: 'accepted',
          original_text: S.get().profile.headline || '',
          suggested_text: resumeAIPackage.headline || '',
          final_text: resumeAIPackage.headline || '',
          sector: resumeAIPackage.sector_detected || 'Tech',
          target_role: comp.isPlaceholder ? '' : comp.role,
          target_company: comp.isPlaceholder ? '' : comp.company,
          source_type: 'headline',
          provider_used: resumeAIPackage.provider_used,
          model_used: resumeAIPackage.model_used
        });
      }
      window.AMPRIORA_UI.toast('Applied tailored headline & summary (Undo available)!');
    },
    applyResumeAIBulletAt: (idx) => {
      const rw = (resumeAIPackage && resumeAIPackage.bullet_rewrites || [])[idx];
      if (!rw) return;
      const ok = S.applyResumeAIBullet(rw.source_type, Number(rw.source_index), Number(rw.bullet_index || 0), rw.improved);
      if (ok) {
        if (typeof S.sendResumeFeedback === 'function') {
          const comp = S.getDreamCompany();
          S.sendResumeFeedback({
            action: 'accepted',
            original_text: rw.original,
            suggested_text: rw.improved,
            final_text: rw.improved,
            sector: resumeAIPackage.sector_detected || 'Tech',
            target_role: comp.isPlaceholder ? '' : comp.role,
            target_company: comp.isPlaceholder ? '' : comp.company,
            source_type: rw.source_type || 'experience',
            provider_used: resumeAIPackage.provider_used,
            model_used: resumeAIPackage.model_used
          });
        }
        window.AMPRIORA_UI.toast('Updated bullet on your live resume (logged for AI training)!');
      }
    },
    applyResumeAIAll: () => {
      if (!resumeAIPackage) return;
      S.applyAllResumeAI(resumeAIPackage);
      if (typeof S.sendResumeFeedback === 'function') {
        const comp = S.getDreamCompany();
        (resumeAIPackage.bullet_rewrites || []).slice(0, 3).forEach((rw) => {
          S.sendResumeFeedback({
            action: 'applied_all',
            original_text: rw.original,
            suggested_text: rw.improved,
            final_text: rw.improved,
            sector: resumeAIPackage.sector_detected || 'Tech',
            target_role: comp.isPlaceholder ? '' : comp.role,
            target_company: comp.isPlaceholder ? '' : comp.company,
            source_type: rw.source_type || 'experience',
            provider_used: resumeAIPackage.provider_used,
            model_used: resumeAIPackage.model_used
          });
        });
      }
      window.AMPRIORA_UI.toast('Applied all rewrites (Undo available)!');
    },
    undoLastResumeApply: () => {
      if (typeof S.undoResumeAI === 'function' && S.undoResumeAI()) {
        window.AMPRIORA_UI.toast('Reverted last resume change.');
      }
    },
    injectVerifiedProof: () => {
      const added = typeof S.injectVerifiedProofToResume === 'function' ? S.injectVerifiedProofToResume() : 0;
      if (added > 0) {
        window.AMPRIORA_UI.toast(`Added ${added} verified AMPRIORA credential(s) to your resume!`);
      } else {
        window.AMPRIORA_UI.toast('All earned verified skills/assessments/sprints are already listed on your resume.');
      }
    },
    saveCurrentResumeVersion: () => {
      const inp = document.getElementById('resume-version-label');
      const label = inp ? inp.value.trim() : '';
      const entry = S.saveResumeVersion(label || undefined, resumeAISector);
      window.AMPRIORA_UI.toast(`Saved version "${entry.label}".`);
    },
    loadSavedResumeVersion: (id) => {
      if (S.loadResumeVersion(id)) {
        window.AMPRIORA_UI.toast('Loaded saved role version (Undo available).');
      }
    },
    deleteSavedResumeVersion: (id) => {
      S.deleteResumeVersion(id);
      window.AMPRIORA_UI.toast('Removed saved version.');
    },
    generateCoverNote: async (tone = 'cover_note') => {
      if (resumeCoverLoading) return;
      resumeCoverLoading = true;
      window.AMPRIORA_UI.render();
      try {
        const comp = S.getDreamCompany();
        const cfg = S.get().resumeConfig || {};
        resumeCoverNote = await S.draftCoverNoteWithAI({
          targetJD: cfg.targetJD || '',
          targetRole: comp.isPlaceholder ? '' : comp.role,
          targetCompany: comp.isPlaceholder ? '' : comp.company,
          sector: resumeAISector,
          tone,
          provider: resumeAIProvider
        });
        window.AMPRIORA_UI.toast(`Drafted ${tone === 'recruiter_dm' ? 'Recruiter DM' : 'Cover Note'}!`);
      } finally {
        resumeCoverLoading = false;
        window.AMPRIORA_UI.render();
      }
    },
    dismissCoverNote: () => { resumeCoverNote = null; window.AMPRIORA_UI.render(); },
    copyCoverNote: () => {
      if (!resumeCoverNote) return;
      const full = `${resumeCoverNote.subject ? `Subject: ${resumeCoverNote.subject}\n\n` : ''}${resumeCoverNote.message || ''}`;
      if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(full).catch(() => {});
      }
      window.AMPRIORA_UI.toast('Copied outreach draft to clipboard!');
    },
    applyAISuggestion: (kw) => {
      const titleCase = kw.charAt(0).toUpperCase() + kw.slice(1);
      S.addSkill(titleCase, 45, 'JD Target');
      window.AMPRIORA_UI.toast(`Added "${titleCase}" to your Skill Gap tracker!`);
    }
  };
})();
