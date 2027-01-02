/**
 * AMPRIORA — Public Scannable Digital Portfolio & QR Proof Viewer (/u/{slug})
 */
(function () {
  const root = document.getElementById('pub-root');
  const themeBtn = document.getElementById('pub-theme-btn');
  const copyBtn = document.getElementById('pub-copy-btn');

  function ico(name, size = 15) {
    return window.AMPRIORA_ICONS ? window.AMPRIORA_ICONS.svg(name, size) : '';
  }

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function toast(msg) {
    const stack = document.getElementById('toast-stack');
    if (!stack) return;
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    stack.appendChild(el);
    setTimeout(() => el.remove(), 3000);
  }

  function normalizeHref(raw) {
    const val = String(raw || '').trim();
    if (!val) return '';
    if (/^https?:\/\//i.test(val)) return val;
    return `https://${val.replace(/^\/+/, '')}`;
  }

  function initials(name) {
    return String(name || 'A')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join('');
  }

  // Theme support (supports all 9 Krizo looks + ?style= from Showcase)
  const KRIZO_PUBLIC_LOOKS = {
    'ghost-protocol': 'dark',
    'analyst-signal': 'dark',
    'dev-launchpad': 'dark',
    'designer-muse': 'dark',
    'career-classic': 'light',
    'founder-studio': 'dark',
    'motion-canvas': 'dark',
    'ux-studio': 'light',
    'ai-creator': 'dark',
    aurora: 'dark',
    bento: 'dark',
    studio: 'light'
  };
  let activePublicLook = 'analyst-signal';
  try {
    const qStyle = (new URLSearchParams(window.location.search).get('style') || '').toLowerCase();
    const alias = { aurora: 'ai-creator', bento: 'motion-canvas', studio: 'ux-studio', editorial: 'ux-studio', midnight: 'ghost-protocol' };
    if (qStyle && KRIZO_PUBLIC_LOOKS[qStyle]) {
      activePublicLook = alias[qStyle] || qStyle;
    }
    const mappedTheme = KRIZO_PUBLIC_LOOKS[qStyle] || '';
    const savedTheme = mappedTheme || localStorage.getItem('ampriora_public_theme') || 'dark';
    document.documentElement.setAttribute('data-theme', savedTheme);
  } catch (_) {}

  if (themeBtn) {
    themeBtn.onclick = () => {
      const cur = document.documentElement.getAttribute('data-theme') || 'light';
      const next = cur === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      try {
        localStorage.setItem('ampriora_public_theme', next);
      } catch (_) {}
    };
  }

  if (copyBtn) {
    copyBtn.onclick = async () => {
      try {
        await navigator.clipboard.writeText(window.location.href);
        toast('Copied portfolio link!');
      } catch (_) {
        toast('Copy the URL from your browser address bar.');
      }
    };
  }

  function resolveSlug() {
    const qs = new URLSearchParams(window.location.search);
    const qSlug = (qs.get('u') || '').trim();
    if (qSlug) return qSlug;
    const parts = window.location.pathname.split('/').filter(Boolean);
    if (parts[0] === 'u' && parts[1]) return decodeURIComponent(parts[1]);
    return '';
  }

  function resolveApiBase() {
    if (window.location && /^https?:/i.test(window.location.protocol)) {
      return `${window.location.origin}/api`;
    }
    return 'http://127.0.0.1:8000/api';
  }

  function resolveTargetLabel(data) {
    if (data.target_track) {
      return `${data.target_track.company} — ${data.target_track.role_title}`;
    }
    const tid = String(data.target_company_id || '').trim();
    if (!tid || !window.AMPRIORA_DATA?.companies) return '';
    const comp = window.AMPRIORA_DATA.companies.find((c) => c.id === tid);
    return comp ? `${comp.company} — ${comp.role}` : '';
  }

  function resolveAssessmentTitle(assessmentId) {
    const a = (window.AMPRIORA_DATA?.assessments || []).find((x) => x.id === assessmentId);
    return a ? a.badgeTitle || a.name : assessmentId;
  }

  function renderNotFound(msg) {
    if (!root) return;
    root.innerHTML = `
      <div class="card" style="text-align:center; padding:48px 24px;">
        <span class="pill pill-amber" style="margin-bottom:10px;">Portfolio Unavailable</span>
        <h1 style="font-size:1.7rem; margin-bottom:8px;">Digital Portfolio Not Found</h1>
        <p style="color:var(--ink-muted); max-width:48ch; margin:0 auto 18px;">${esc(msg || 'This AMPRIORA QR link may have changed or the profile is not active yet.')}</p>
        <a href="/index.html" class="btn btn-primary btn-sm">Go to AMPRIORA Home →</a>
      </div>
    `;
  }

  function renderPortfolio(data) {
    if (!root) return;
    document.title = `${data.name} — AMPRIORA Verified Portfolio`;

    const links = data.links || {};
    const targetLabel = resolveTargetLabel(data);
    const verifiedSkills = (data.skills || []).filter((s) => s.verified);
    const passedAssessments = data.passed_assessments || [];
    const verifiedSprints = data.verified_sprints || [];
    const latestSpeech = data.latest_speech;
    const projects = data.projects || [];
    const experience = data.experience || [];
    const education = data.education || [];
    const certifications = data.certifications || [];
    const achievements = data.achievements || [];

    const externalLinks = [
      links.github ? { label: 'GitHub', href: normalizeHref(links.github) } : null,
      links.linkedin ? { label: 'LinkedIn', href: normalizeHref(links.linkedin) } : null,
      links.portfolio ? { label: 'Website', href: normalizeHref(links.portfolio) } : null
    ].filter(Boolean);

    root.innerHTML = `
      <div class="pf-frame" style="margin-bottom:20px;">
        <div class="pf-bar">
          <span>${esc(window.location.host + window.location.pathname)}</span>
          <span class="mono" style="padding:2px 8px; border-radius:999px; background:rgba(3,227,195,0.16); color:#03e3c3;">Verified Public Portfolio</span>
        </div>
        <section class="pf-site" data-look="${esc(activePublicLook)}" data-layout="${['designer-muse', 'founder-studio', 'motion-canvas', 'ux-studio'].includes(activePublicLook) ? 'centre' : 'split'}">
        <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:20px; flex-wrap:wrap;">
          <div style="display:flex; gap:16px; align-items:flex-start; flex:1; min-width:260px;">
            ${
              data.avatar_url
                ? `<img src="${esc(data.avatar_url)}" alt="${esc(data.name)}" style="width:72px; height:72px; border-radius:18px; object-fit:cover; border:2px solid var(--border); flex-shrink:0;" />`
                : `<div class="avatar avatar-lg" style="background:var(--grad-primary);">${esc(initials(data.name))}</div>`
            }
            <div>
              <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:8px;">
                <span class="pill pill-emerald">${ico('check', 13)} Verified AMPRIORA Member</span>
                ${targetLabel ? `<span class="pill pill-accent">${ico('target', 13)} Target: ${esc(targetLabel)}</span>` : ''}
                ${links.availability ? `<span class="pill">${ico('calendar', 13)} ${esc(links.availability)}</span>` : ''}
              </div>
              <h1 style="font-size:clamp(1.65rem, 3.2vw, 2.2rem); margin:0 0 4px;">${esc(data.name)}</h1>
              ${data.headline ? `<div style="font-size:1rem; font-weight:600; color:var(--ink-muted); margin-bottom:4px;">${esc(data.headline)}</div>` : ''}
              <div style="font-size:0.86rem; color:var(--ink-faint);">
                ${esc([data.university, links.location, links.gpa ? `GPA: ${links.gpa}` : ''].filter(Boolean).join(' · '))}
              </div>
            </div>
          </div>

          ${
            externalLinks.length
              ? `<div style="display:flex; gap:8px; flex-wrap:wrap;" class="pub-no-print">
                  ${externalLinks
                    .map(
                      (l) =>
                        `<a href="${esc(l.href)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">${esc(l.label)} ↗</a>`
                    )
                    .join('')}
                </div>`
              : ''
          }
        </div>

        ${data.bio ? `<p style="margin-top:14px; font-size:0.95rem; max-width:72ch; color:var(--ink);">${esc(data.bio)}</p>` : ''}

        <div class="pub-stats">
          <div class="pub-stat-box">
            <strong>${verifiedSkills.length + passedAssessments.length}</strong>
            <span>Verified Skills &amp; Tests</span>
          </div>
          <div class="pub-stat-box">
            <strong>${verifiedSprints.length}</strong>
            <span>Mentor-Verified 48h Sprints</span>
          </div>
          <div class="pub-stat-box">
            <strong>${projects.length}</strong>
            <span>Portfolio Projects</span>
          </div>
          <div class="pub-stat-box">
            <strong>${latestSpeech ? `${latestSpeech.score}/100` : `${data.xp} XP`}</strong>
            <span>${latestSpeech ? `Speaking (${latestSpeech.wpm} WPM)` : `${data.streak_days}d Streak`}</span>
          </div>
        </div>

        ${
          latestSpeech && latestSpeech.transcript
            ? `<div class="card" style="padding:14px 16px; display:flex; justify-content:space-between; align-items:center; gap:14px; flex-wrap:wrap;">
                <div style="flex:1; min-width:220px;">
                  <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap; margin-bottom:4px;">
                    <strong style="font-size:0.9rem;">🎙 30-Second Voice Pitch</strong>
                    <span class="pill pill-emerald">${latestSpeech.score}/100 · ${latestSpeech.wpm} WPM</span>
                  </div>
                  <div style="font-size:0.84rem; color:var(--ink-muted);">“${esc(latestSpeech.transcript)}”</div>
                </div>
                <button type="button" id="pub-play-pitch-btn" class="btn btn-primary btn-sm pub-no-print">▶ Listen</button>
              </div>`
            : ''
        }
        </section>
      </div>

      ${
        (data.skills || []).length
          ? `<section class="card" style="margin-bottom:18px;">
              <h2 style="font-size:1.18rem; margin-bottom:12px;">Skills &amp; Verified Credentials</h2>
              <div style="display:flex; gap:8px; flex-wrap:wrap;">
                ${data.skills
                  .map(
                    (s) => `
                  <span class="pill ${s.verified ? 'pill-emerald' : ''}">
                    ${s.verified ? '✓ ' : ''}${esc(s.name)} · <span class="mono">${s.level}%</span>
                  </span>`
                  )
                  .join('')}
              </div>
              ${
                passedAssessments.length
                  ? `<div style="margin-top:14px; padding-top:12px; border-top:1px solid var(--border); display:flex; gap:8px; flex-wrap:wrap;">
                      ${passedAssessments
                        .map(
                          (pa) =>
                            `<span class="pill pill-lime">✓ ${esc(resolveAssessmentTitle(pa.assessment_id))} (${pa.score_pct}%)</span>`
                        )
                        .join('')}
                    </div>`
                  : ''
              }
            </section>`
          : ''
      }

      ${
        projects.length
          ? `<section class="card" style="margin-bottom:18px;">
              <h2 style="font-size:1.18rem; margin-bottom:12px;">Featured Projects</h2>
              <div class="grid-2" style="gap:14px;">
                ${projects
                  .map(
                    (pr) => `
                  <div style="padding:16px; border-radius:14px; background:var(--bg-subtle); border:1px solid var(--border);">
                    <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px; margin-bottom:8px;">
                      <strong style="font-size:1rem;">${esc(pr.title)}</strong>
                      ${
                        pr.link && /^https?:\/\//i.test(normalizeHref(pr.link)) && pr.link.includes('.')
                          ? `<a href="${esc(normalizeHref(pr.link))}" target="_blank" rel="noopener noreferrer" class="mono" style="font-size:0.74rem; color:var(--accent);">Link ↗</a>`
                          : ''
                      }
                    </div>
                    ${
                      (pr.stack || []).length
                        ? `<div style="display:flex; gap:6px; flex-wrap:wrap; margin-bottom:8px;">
                            ${pr.stack.map((t) => `<span class="pill">${esc(t)}</span>`).join('')}
                          </div>`
                        : ''
                    }
                    ${pr.impact ? `<p style="font-size:0.86rem; color:var(--ink-muted);">${esc(pr.impact)}</p>` : ''}
                  </div>`
                  )
                  .join('')}
              </div>
            </section>`
          : ''
      }

      ${
        verifiedSprints.length
          ? `<section class="card" style="margin-bottom:18px;">
              <h2 style="font-size:1.18rem; margin-bottom:12px;">Mentor-Verified 48h Proof Sprints</h2>
              <div style="display:flex; flex-direction:column; gap:10px;">
                ${verifiedSprints
                  .map(
                    (vs) => `
                  <div style="padding:14px 16px; border-radius:14px; background:var(--emerald-soft); border:1px solid rgba(5,150,105,0.22);">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:4px;">
                      <strong>${esc(vs.title)}</strong>
                      <span class="pill pill-emerald">${esc(vs.sector)} · Score ${vs.score ?? 'Verified'}/100</span>
                    </div>
                    <p style="font-size:0.86rem; color:var(--ink); margin-bottom:4px;">${esc(vs.summary)}</p>
                    ${vs.feedback ? `<div style="font-size:0.8rem; color:var(--emerald);"><strong>Mentor Endorsement:</strong> “${esc(vs.feedback)}”</div>` : ''}
                  </div>`
                  )
                  .join('')}
              </div>
            </section>`
          : ''
      }

      ${
        experience.length || education.length || certifications.length || achievements.length
          ? `<div class="grid-2" style="gap:18px;">
              ${
                experience.length || education.length
                  ? `<section class="card">
                      ${
                        experience.length
                          ? `<h2 style="font-size:1.14rem; margin-bottom:10px;">Experience</h2>
                             <div style="display:flex; flex-direction:column; gap:10px; margin-bottom:${education.length ? '18px' : '0'};">
                               ${experience
                                 .map(
                                   (ex) => `
                                 <div style="padding:12px; border-radius:12px; background:var(--bg-subtle); border:1px solid var(--border);">
                                   <div style="display:flex; justify-content:space-between; gap:8px; flex-wrap:wrap;">
                                     <strong>${esc(ex.role)}</strong>
                                     <span class="mono" style="font-size:0.74rem; color:var(--ink-faint);">${esc(ex.period)}</span>
                                   </div>
                                   <div style="font-size:0.82rem; color:var(--ink-muted); margin-bottom:4px;">${esc(ex.org)}</div>
                                   ${
                                     (ex.bullets || []).length
                                       ? `<ul style="margin:0; padding-left:18px; font-size:0.83rem;">${ex.bullets.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>`
                                       : ''
                                   }
                                 </div>`
                                 )
                                 .join('')}
                             </div>`
                          : ''
                      }
                      ${
                        education.length
                          ? `<h2 style="font-size:1.14rem; margin-bottom:10px;">Education</h2>
                             <div style="display:flex; flex-direction:column; gap:8px;">
                               ${education
                                 .map(
                                   (ed) => `
                                 <div style="padding:10px 12px; border-radius:12px; background:var(--bg-subtle); border:1px solid var(--border);">
                                   <div style="display:flex; justify-content:space-between; gap:8px; flex-wrap:wrap;">
                                     <strong>${esc(ed.school)}</strong>
                                     <span class="mono" style="font-size:0.74rem; color:var(--ink-faint);">${esc(ed.period)}</span>
                                   </div>
                                   <div style="font-size:0.82rem; color:var(--ink-muted);">${esc(ed.degree)}${ed.detail ? ` · ${esc(ed.detail)}` : ''}</div>
                                 </div>`
                                 )
                                 .join('')}
                             </div>`
                          : ''
                      }
                    </section>`
                  : ''
              }
              ${
                certifications.length || achievements.length
                  ? `<section class="card">
                      ${
                        certifications.length
                          ? `<h2 style="font-size:1.14rem; margin-bottom:10px;">Certifications</h2>
                             <div style="display:flex; flex-direction:column; gap:8px; margin-bottom:${achievements.length ? '18px' : '0'};">
                               ${certifications
                                 .map(
                                   (c) => `
                                 <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding:10px 12px; border-radius:10px; background:var(--bg-subtle); border:1px solid var(--border);">
                                   <span><strong>${esc(c.title)}</strong>${c.issuer ? `<br/><span style="font-size:0.78rem; color:var(--ink-muted);">${esc(c.issuer)}</span>` : ''}</span>
                                   ${c.year ? `<span class="mono pill">${esc(c.year)}</span>` : ''}
                                 </div>`
                                 )
                                 .join('')}
                             </div>`
                          : ''
                      }
                      ${
                        achievements.length
                          ? `<h2 style="font-size:1.14rem; margin-bottom:10px;">Achievements</h2>
                             <ul style="margin:0; padding-left:18px; font-size:0.86rem;">
                               ${achievements.map((a) => `<li style="margin-bottom:6px;">${esc(a)}</li>`).join('')}
                             </ul>`
                          : ''
                      }
                    </section>`
                  : ''
              }
            </div>`
          : ''
      }
    `;

    const pitchBtn = document.getElementById('pub-play-pitch-btn');
    if (pitchBtn && latestSpeech?.transcript) {
      pitchBtn.onclick = () => {
        if (window.speechSynthesis && typeof window.SpeechSynthesisUtterance !== 'undefined') {
          window.speechSynthesis.cancel();
          const utt = new window.SpeechSynthesisUtterance(latestSpeech.transcript);
          utt.rate = 1.02;
          window.speechSynthesis.speak(utt);
          toast('Playing 30-second voice pitch…');
        }
      };
    }

    root.classList.add('amp-animate-bars');
    root.querySelectorAll('.portfolio-showcase, .pub-stat-box, .card').forEach((el, idx) => {
      el.style.setProperty('--amp-delay', `${Math.min(idx, 12) * 85}ms`);
      el.classList.add('amp-stagger');
    });
  }

  async function init() {
    const slug = resolveSlug();
    if (!slug) {
      renderNotFound('No portfolio handle was provided in this URL.');
      return;
    }
    try {
      const res = await fetch(`${resolveApiBase()}/public/portfolio/${encodeURIComponent(slug)}`);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        renderNotFound(err?.detail || 'We could not find a public AMPRIORA portfolio for this link.');
        return;
      }
      const data = await res.json();
      renderPortfolio(data);
    } catch (_) {
      renderNotFound('Unable to reach AMPRIORA right now. Please try again in a moment.');
    }
  }

  init();
})();
