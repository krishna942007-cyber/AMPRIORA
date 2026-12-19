/**
 * AMPRIORA — Multi-Scene 3D Interactive Engine (Light & Dark Executive Edition)
 * 1. 3D Orbital Career Constellation (Landing & Auth)
 * 2. 3D Skill Polyhedron Visualizer (Dashboard & Dream Track)
 * 3. Tactile 3D Perspective Tilt & Card Flip Support
 */
window.AMPRIORA_3D = (function () {
  const activeRAFs = new Map();

  function stopCanvas(canvasId) {
    if (activeRAFs.has(canvasId)) {
      cancelAnimationFrame(activeRAFs.get(canvasId));
      activeRAFs.delete(canvasId);
    }
  }

  function initConstellation(canvasId, opts = {}) {
    const canvas = document.getElementById(canvasId);
    if (!canvas || !canvas.getContext) return;
    stopCanvas(canvasId);

    const ctx = canvas.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    function resize() {
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(300, Math.floor(rect.width * dpr));
      canvas.height = Math.max(200, Math.floor(rect.height * dpr));
    }
    resize();

    const isLight = (document.documentElement.getAttribute('data-theme') || 'light') === 'light';
    const palette = isLight ? ['#1d4ed8', '#0d9488', '#334155'] : ['#60a5fa', '#2dd4bf', '#a78bfa'];
    const labels = opts.labels || ['Profile', 'DSA', 'Python', 'System Design', 'Dream Role', 'QR Pass', 'Badges', 'Teams'];
    const nodeCount = opts.nodeCount || 38;
    const nodes = [];

    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < nodeCount; i++) {
      const y = 1 - (i / (nodeCount - 1)) * 2;
      const radius = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = goldenAngle * i;
      const r = opts.radius || 125;
      nodes.push({
        x: Math.cos(theta) * radius * r,
        y: y * r,
        z: Math.sin(theta) * radius * r,
        label: i < labels.length ? labels[i] : null,
        accent: palette[i % 3],
        size: i < labels.length ? 4.5 : 2.3
      });
    }

    // Add outer orbital ring points for richer 3D depth
    const ringCount = 16;
    const ringR = (opts.radius || 125) * 1.24;
    const ringNodes = [];
    for (let i = 0; i < ringCount; i++) {
      const a = (i / ringCount) * Math.PI * 2;
      ringNodes.push({
        x: Math.cos(a) * ringR,
        y: Math.sin(a) * ringR * 0.28,
        z: Math.sin(a) * ringR
      });
    }

    const edges = [];
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const dx = nodes[i].x - nodes[j].x;
        const dy = nodes[i].y - nodes[j].y;
        const dz = nodes[i].z - nodes[j].z;
        if (Math.sqrt(dx * dx + dy * dy + dz * dz) < (opts.edgeThreshold || 98)) {
          edges.push([i, j]);
        }
      }
    }

    let rotY = 0.4;
    let rotX = 0.22;
    let targetVelY = 0.0042;
    let targetVelX = 0.001;

    canvas.addEventListener('mousemove', (e) => {
      const rect = canvas.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
      const ny = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;
      targetVelY = 0.003 + nx * 0.015;
      targetVelX = 0.001 + ny * 0.01;
    });

    function projectPt(pt, cosY, sinY, cosX, sinX, fov, cx, cy) {
      const x1 = pt.x * cosY - pt.z * sinY;
      const z1 = pt.z * cosY + pt.x * sinY;
      const y2 = pt.y * cosX - z1 * sinX;
      const z2 = z1 * cosX + pt.y * sinX;
      const scale = fov / Math.max(120, fov + z2 * dpr);
      return { sx: cx + x1 * dpr * scale, sy: cy + y2 * dpr * scale, z: z2, scale };
    }

    function frame() {
      if (!document.getElementById(canvasId)) {
        stopCanvas(canvasId);
        return;
      }
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      rotY += targetVelY;
      rotX += targetVelX;

      const cosY = Math.cos(rotY);
      const sinY = Math.sin(rotY);
      const cosX = Math.cos(rotX);
      const sinX = Math.sin(rotX);
      const fov = 420 * dpr;
      const cx = w / 2;
      const cy = h / 2;

      // Draw outer 3D orbital ellipse ring
      ctx.beginPath();
      ringNodes.forEach((rn, idx) => {
        const p = projectPt(rn, cosY * 0.85, Math.sin(rotY * 0.85), cosX, sinX, fov, cx, cy);
        if (idx === 0) ctx.moveTo(p.sx, p.sy);
        else ctx.lineTo(p.sx, p.sy);
      });
      ctx.closePath();
      ctx.strokeStyle = isLight ? 'rgba(13, 148, 136, 0.22)' : 'rgba(45, 212, 191, 0.25)';
      ctx.lineWidth = 1.2 * dpr;
      ctx.stroke();

      const projected = nodes.map((n) => ({
        ...projectPt(n, cosY, sinY, cosX, sinX, fov, cx, cy),
        node: n
      }));

      for (const [i, j] of edges) {
        const a = projected[i];
        const b = projected[j];
        const depthAlpha = Math.max(0.08, Math.min(0.3, (a.scale + b.scale) * 0.18 - 0.06));
        ctx.beginPath();
        ctx.moveTo(a.sx, a.sy);
        ctx.lineTo(b.sx, b.sy);
        ctx.strokeStyle = isLight
          ? `rgba(29, 78, 216, ${depthAlpha.toFixed(2)})`
          : `rgba(96, 165, 250, ${depthAlpha.toFixed(2)})`;
        ctx.lineWidth = 1.05 * dpr;
        ctx.stroke();
      }

      const sorted = [...projected].sort((a, b) => b.z - a.z);
      for (const p of sorted) {
        const alpha = Math.max(0.32, Math.min(1, p.scale * 0.95));
        const r = p.node.size * dpr * p.scale;

        ctx.beginPath();
        ctx.arc(p.sx, p.sy, r * 2.2, 0, Math.PI * 2);
        ctx.fillStyle = p.node.accent + '22';
        ctx.fill();

        ctx.beginPath();
        ctx.arc(p.sx, p.sy, r, 0, Math.PI * 2);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.node.accent;
        ctx.fill();

        if (p.node.label && p.z < 60) {
          ctx.font = `600 ${Math.round(10.5 * dpr * Math.min(1.14, p.scale))}px "Plus Jakarta Sans", sans-serif`;
          ctx.fillStyle = opts.labelColor || (isLight ? '#0f172a' : '#f1f5f9');
          ctx.fillText(p.node.label, p.sx + r + 5 * dpr, p.sy + 3 * dpr);
        }
        ctx.globalAlpha = 1;
      }

      activeRAFs.set(canvasId, requestAnimationFrame(frame));
    }

    activeRAFs.set(canvasId, requestAnimationFrame(frame));
  }

  /**
   * 3D Skill Polyhedron Visualizer for Dashboard & Dream Track
   * Plots student's skills as a rotating 3D geometric radar crystal.
   */
  function initSkillPolyhedron(canvasId, skills = []) {
    const canvas = document.getElementById(canvasId);
    if (!canvas || !canvas.getContext) return;
    stopCanvas(canvasId);

    const ctx = canvas.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    function resize() {
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(260, Math.floor(rect.width * dpr));
      canvas.height = Math.max(200, Math.floor(rect.height * dpr));
    }
    resize();

    const isLight = (document.documentElement.getAttribute('data-theme') || 'light') === 'light';
    const items = (skills.length ? skills : [
      { name: 'Python', level: 74 },
      { name: 'Java', level: 68 },
      { name: 'DSA', level: 71 },
      { name: 'System Design', level: 54 },
      { name: 'React', level: 82 },
      { name: 'Cloud', level: 48 }
    ]).slice(0, 6);

    const R = 95;
    const vertices = items.map((sk, idx) => {
      const angle = (idx / items.length) * Math.PI * 2;
      const ratio = Math.max(0.35, (sk.level || 60) / 100);
      return {
        x: Math.cos(angle) * R * ratio,
        y: (idx % 2 === 0 ? -1 : 1) * 32 * ratio,
        z: Math.sin(angle) * R * ratio,
        name: sk.name.split(' ')[0],
        level: sk.level
      };
    });
    const topPole = { x: 0, y: -88, z: 0 };
    const botPole = { x: 0, y: 88, z: 0 };

    let rotY = 0;
    let rotX = 0.25;
    let velY = 0.007;

    canvas.addEventListener('mousemove', (e) => {
      const rect = canvas.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
      velY = 0.005 + nx * 0.02;
    });

    function proj(pt, cosY, sinY, cosX, sinX, fov, cx, cy) {
      const x1 = pt.x * cosY - pt.z * sinY;
      const z1 = pt.z * cosY + pt.x * sinY;
      const y2 = pt.y * cosX - z1 * sinX;
      const z2 = z1 * cosX + pt.y * sinX;
      const s = fov / Math.max(100, fov + z2 * dpr);
      return { sx: cx + x1 * dpr * s, sy: cy + y2 * dpr * s, z: z2, s };
    }

    function frame() {
      if (!document.getElementById(canvasId)) {
        stopCanvas(canvasId);
        return;
      }
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      rotY += velY;
      const cosY = Math.cos(rotY);
      const sinY = Math.sin(rotY);
      const cosX = Math.cos(rotX);
      const sinX = Math.sin(rotX);
      const fov = 380 * dpr;
      const cx = w / 2;
      const cy = h / 2;

      const pTop = proj(topPole, cosY, sinY, cosX, sinX, fov, cx, cy);
      const pBot = proj(botPole, cosY, sinY, cosX, sinX, fov, cx, cy);
      const pVerts = vertices.map((v) => ({ ...proj(v, cosY, sinY, cosX, sinX, fov, cx, cy), v }));

      // Draw translucent 3D crystal faces
      for (let i = 0; i < pVerts.length; i++) {
        const a = pVerts[i];
        const b = pVerts[(i + 1) % pVerts.length];

        ctx.beginPath();
        ctx.moveTo(pTop.sx, pTop.sy);
        ctx.lineTo(a.sx, a.sy);
        ctx.lineTo(b.sx, b.sy);
        ctx.closePath();
        ctx.fillStyle = isLight ? 'rgba(29, 78, 216, 0.07)' : 'rgba(59, 130, 246, 0.12)';
        ctx.fill();
        ctx.strokeStyle = isLight ? 'rgba(29, 78, 216, 0.28)' : 'rgba(96, 165, 250, 0.35)';
        ctx.lineWidth = 1.1 * dpr;
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(pBot.sx, pBot.sy);
        ctx.lineTo(a.sx, a.sy);
        ctx.lineTo(b.sx, b.sy);
        ctx.closePath();
        ctx.fillStyle = isLight ? 'rgba(13, 148, 136, 0.06)' : 'rgba(20, 184, 166, 0.1)';
        ctx.fill();
        ctx.strokeStyle = isLight ? 'rgba(13, 148, 136, 0.26)' : 'rgba(45, 212, 191, 0.3)';
        ctx.stroke();
      }

      // Draw vertex nodes + labels
      pVerts.forEach((p) => {
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, 4.2 * dpr * p.s, 0, Math.PI * 2);
        ctx.fillStyle = isLight ? '#1d4ed8' : '#60a5fa';
        ctx.fill();

        ctx.font = `700 ${Math.round(10 * dpr)}px "Plus Jakarta Sans", sans-serif`;
        ctx.fillStyle = isLight ? '#0f172a' : '#f1f5f9';
        ctx.fillText(`${p.v.name} ${p.v.level}%`, p.sx + 7 * dpr, p.sy + 3 * dpr);
      });

      activeRAFs.set(canvasId, requestAnimationFrame(frame));
    }

    activeRAFs.set(canvasId, requestAnimationFrame(frame));
  }

  function attachTiltCards() {
    const cards = document.querySelectorAll('.tilt-3d');
    cards.forEach((card) => {
      if (card.dataset.tiltBound) return;
      card.dataset.tiltBound = '1';

      card.addEventListener('mousemove', (e) => {
        const rect = card.getBoundingClientRect();
        const x = (e.clientX - rect.left) / Math.max(1, rect.width);
        const y = (e.clientY - rect.top) / Math.max(1, rect.height);
        const rotateY = (x - 0.5) * 9;
        const rotateX = (0.5 - y) * 9;
        card.style.transform = `perspective(1100px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) translateZ(6px)`;
        card.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`);
        card.style.setProperty('--my', `${(y * 100).toFixed(1)}%`);
      });

      card.addEventListener('mouseleave', () => {
        card.style.transform = 'perspective(1100px) rotateX(0deg) rotateY(0deg) translateZ(0px)';
      });
    });
  }

  let heroVideoPaused = false;
  let customVideoUrl = null;

  /**
   * Vivid Responsive Hero Background Motion & Custom Video Support
   * Renders directly onto a responsive 16:9 <canvas> (100% browser-safe offline/file://)
   * AND allows seamless custom .mp4 / .webm playback inside <video>.
   */
  function initHeroBgVideo(canvasId, videoId) {
    const canvas = document.getElementById(canvasId);
    const video = document.getElementById(videoId);
    if (!canvas) return;
    stopCanvas(canvasId);

    if (video && customVideoUrl) {
      video.src = customVideoUrl;
      video.muted = true;
      video.defaultMuted = true;
      video.loop = true;
      video.playsInline = true;
      video.style.display = 'block';
      video.play?.().catch(() => {});
      return;
    } else if (video) {
      video.style.display = 'none';
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    function resize() {
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(640, Math.floor((rect.width || 1280) * dpr));
      canvas.height = Math.max(360, Math.floor((rect.height || 720) * dpr));
    }
    resize();

    const particles = Array.from({ length: 28 }, (_, i) => ({
      x: (i * 0.137) % 1,
      y: (i * 0.271) % 1,
      r: 3 + (i % 4) * 2.2,
      speed: 0.00055 + (i % 5) * 0.00025,
      teal: i % 2 === 0
    }));

    let t = 0;

    function drawBgFrame() {
      const w = canvas.width;
      const h = canvas.height;
      const isLight = (document.documentElement.getAttribute('data-theme') || 'light') === 'light';

      // Rich pearlescent sky gradient (or deep slate in dark mode)
      const bgGrad = ctx.createLinearGradient(0, 0, w, h);
      if (isLight) {
        bgGrad.addColorStop(0, '#eef4ff');
        bgGrad.addColorStop(0.55, '#dbeafe');
        bgGrad.addColorStop(1, '#d1fae5');
      } else {
        bgGrad.addColorStop(0, '#090f1e');
        bgGrad.addColorStop(0.55, '#0f172a');
        bgGrad.addColorStop(1, '#0b222c');
      }
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      // Moving 3D perspective architectural floor grid
      const horizonY = h * 0.48;
      ctx.save();
      ctx.strokeStyle = isLight ? 'rgba(29, 78, 216, 0.14)' : 'rgba(96, 165, 250, 0.16)';
      ctx.lineWidth = 1.1 * dpr;

      const cols = 14;
      for (let i = -cols; i <= cols; i++) {
        ctx.beginPath();
        ctx.moveTo(w * 0.5 + i * (w * 0.035), horizonY);
        ctx.lineTo(w * 0.5 + i * (w * 0.18), h);
        ctx.stroke();
      }

      const scroll = (t * 0.35) % 1;
      for (let row = 0; row < 10; row++) {
        const p = (row + scroll) / 10;
        const y = horizonY + Math.pow(p, 1.85) * (h - horizonY);
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      ctx.restore();

      // 4 Vivid Flowing 3D Silk Wave Ribbons
      const waves = [
        { amp: 46, freq: 0.0038, speed: 1.0, yOff: 0.42, fill: isLight ? 'rgba(37, 99, 235, 0.13)' : 'rgba(59, 130, 246, 0.18)', stroke: isLight ? 'rgba(29, 78, 216, 0.46)' : 'rgba(96, 165, 250, 0.55)' },
        { amp: 38, freq: 0.0048, speed: 1.35, yOff: 0.54, fill: isLight ? 'rgba(13, 148, 136, 0.12)' : 'rgba(20, 184, 166, 0.16)', stroke: isLight ? 'rgba(13, 148, 136, 0.45)' : 'rgba(45, 212, 191, 0.52)' },
        { amp: 30, freq: 0.006, speed: 0.78, yOff: 0.66, fill: isLight ? 'rgba(37, 99, 235, 0.09)' : 'rgba(99, 102, 241, 0.14)', stroke: isLight ? 'rgba(37, 99, 235, 0.36)' : 'rgba(129, 140, 248, 0.45)' }
      ];

      waves.forEach((wv, idx) => {
        ctx.beginPath();
        const baseY = h * wv.yOff;
        for (let x = 0; x <= w; x += 18 * dpr) {
          const y =
            baseY +
            Math.sin(x * (wv.freq / dpr) + t * wv.speed + idx) * wv.amp * dpr +
            Math.cos(x * 0.002 - t * 0.7) * 18 * dpr;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = wv.stroke;
        ctx.lineWidth = 2.4 * dpr;
        ctx.stroke();

        ctx.lineTo(w, h);
        ctx.lineTo(0, h);
        ctx.closePath();
        ctx.fillStyle = wv.fill;
        ctx.fill();
      });

      // Rising trajectory nodes & subtle connecting beams
      const pts = particles.map((pt) => {
        if (!heroVideoPaused) {
          pt.x += pt.speed * 0.65;
          pt.y -= pt.speed;
          if (pt.y < -0.05) { pt.y = 1.05; pt.x = (pt.x + 0.3) % 1; }
          if (pt.x > 1.05) pt.x = -0.05;
        }
        return { sx: pt.x * w, sy: pt.y * h, r: pt.r * dpr, teal: pt.teal };
      });

      for (let i = 0; i < pts.length; i++) {
        for (let j = i + 1; j < pts.length; j++) {
          const dx = pts[i].sx - pts[j].sx;
          const dy = pts[i].sy - pts[j].sy;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < 170 * dpr) {
            ctx.beginPath();
            ctx.moveTo(pts[i].sx, pts[i].sy);
            ctx.lineTo(pts[j].sx, pts[j].sy);
            ctx.strokeStyle = isLight ? 'rgba(29, 78, 216, 0.18)' : 'rgba(96, 165, 250, 0.22)';
            ctx.lineWidth = 1.1 * dpr;
            ctx.stroke();
          }
        }
      }

      pts.forEach((p) => {
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, p.r * 2.4, 0, Math.PI * 2);
        ctx.fillStyle = p.teal ? 'rgba(13, 148, 136, 0.16)' : 'rgba(29, 78, 216, 0.16)';
        ctx.fill();

        ctx.beginPath();
        ctx.arc(p.sx, p.sy, p.r, 0, Math.PI * 2);
        ctx.fillStyle = p.teal ? '#0d9488' : '#1d4ed8';
        ctx.fill();
      });

      if (!heroVideoPaused) t += 0.022;
    }

    drawBgFrame();

    function loop() {
      if (!document.getElementById(canvasId)) {
        stopCanvas(canvasId);
        return;
      }
      drawBgFrame();
      activeRAFs.set(canvasId, requestAnimationFrame(loop));
    }
    activeRAFs.set(canvasId, requestAnimationFrame(loop));
  }

  function setCustomHeroVideo(file) {
    if (!file) return;
    if (customVideoUrl) URL.revokeObjectURL(customVideoUrl);
    customVideoUrl = URL.createObjectURL(file);
    heroVideoPaused = false;
    initHeroBgVideo('hero-bg-canvas', 'hero-bg-video');
  }

  function toggleHeroBgVideo(videoId = 'hero-bg-video') {
    heroVideoPaused = !heroVideoPaused;
    const video = document.getElementById(videoId);
    if (video && customVideoUrl) {
      if (heroVideoPaused) video.pause?.();
      else video.play?.().catch(() => {});
    }
    return heroVideoPaused;
  }

  /**
   * 3D Animated AMPRIORA Preloader Scene (before Index Landing Page)
   * Renders a 3D perspective starfield tunnel + 3 tilted gyroscope orbital rings,
   * mouse-reactive 3D stage parallax, and smooth progress-driven reveal.
   */
  function initPreloader3D() {
    const loader = document.getElementById('amp-preloader');
    const canvas = document.getElementById('amp-loader-canvas');
    if (!loader || !canvas || loader.dataset.initialized) return;
    loader.dataset.initialized = '1';
    document.body.classList.add('amp-loading');

    const stage = document.getElementById('amp-loader-stage');
    const pctEl = document.getElementById('amp-loader-pct');
    const barEl = document.getElementById('amp-loader-bar');
    const statusEl = document.getElementById('amp-loader-status');
    const skipBtn = document.getElementById('amp-loader-skip');

    const ctx = canvas.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let closed = false;

    function resize() {
      canvas.width = Math.max(640, Math.floor(window.innerWidth * dpr));
      canvas.height = Math.max(480, Math.floor(window.innerHeight * dpr));
    }
    resize();

    // 3D Warp Starfield Nodes
    const stars = Array.from({ length: 140 }, (_, i) => ({
      x: (((i * 73) % 200) - 100) * 14,
      y: (((i * 137) % 200) - 100) * 10,
      z: 100 + ((i * 29) % 1400),
      color: i % 3 === 0 ? '#38bdf8' : i % 3 === 1 ? '#2dd4bf' : '#818cf8',
      size: 1.4 + (i % 4) * 0.65
    }));

    // 3 Tilted 3D Gyroscope Orbital Rings
    const rings = [
      { r: 260, tiltX: 1.15, tiltZ: 0.35, speed: 0.012, color: 'rgba(56, 189, 248, 0.36)', nodeColor: '#38bdf8' },
      { r: 320, tiltX: -0.95, tiltZ: -0.55, speed: -0.009, color: 'rgba(45, 212, 191, 0.32)', nodeColor: '#2dd4bf' },
      { r: 380, tiltX: 0.55, tiltZ: 1.1, speed: 0.007, color: 'rgba(129, 140, 248, 0.28)', nodeColor: '#818cf8' }
    ];

    let camTiltX = 0;
    let camTiltY = 0;
    let targetTiltX = 0;
    let targetTiltY = 0;

    function onPointerMove(e) {
      const nx = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      const ny = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
      targetTiltY = nx * 10;
      targetTiltX = -ny * 8;
    }

    window.addEventListener('resize', resize);
    loader.addEventListener('mousemove', onPointerMove);

    const statusSteps = [
      [0, 'Initializing 3D Career Graph…'],
      [25, 'Mapping Dream Company Tracks…'],
      [55, 'Calibrating Skill & Interview Engines…'],
      [85, 'Launching AMPRIORA Studio ✓']
    ];

    const startTime = performance.now();
    const durationMs = 3600;
    let angle = 0;

    function dismiss() {
      if (closed) return;
      closed = true;
      window.removeEventListener('resize', resize);
      loader.removeEventListener('mousemove', onPointerMove);
      if (pctEl) pctEl.textContent = '100%';
      if (barEl) barEl.style.width = '100%';
      if (statusEl) statusEl.textContent = 'Launching AMPRIORA Studio ✓';

      const redirectTarget = loader.dataset.redirect;
      if (redirectTarget) {
        loader.classList.add('amp-loader--handoff');
        setTimeout(() => {
          stopCanvas('amp-loader-canvas');
          window.location.replace(redirectTarget);
        }, 300);
      } else {
        loader.classList.add('amp-loader--exit');
        document.body.classList.remove('amp-loading');
        setTimeout(() => {
          stopCanvas('amp-loader-canvas');
          loader.remove();
        }, 720);
      }
    }

    if (skipBtn) {
      skipBtn.addEventListener('click', (e) => {
        e.preventDefault();
        dismiss();
      });
    }

    function drawFrame(now) {
      if (closed || !document.getElementById('amp-loader-canvas')) {
        stopCanvas('amp-loader-canvas');
        return;
      }

      const elapsed = now - startTime;
      const rawProgress = Math.min(1, elapsed / durationMs);
      // Ease-out progression with subtle natural pacing
      const eased = 1 - Math.pow(1 - rawProgress, 2.1);
      const pct = Math.min(100, Math.round(eased * 100));

      if (pctEl) pctEl.textContent = String(pct).padStart(2, '0') + '%';
      if (barEl) barEl.style.width = pct + '%';
      if (statusEl) {
        let msg = statusSteps[0][1];
        for (const [threshold, label] of statusSteps) {
          if (pct >= threshold) msg = label;
        }
        statusEl.textContent = msg;
      }

      camTiltX += (targetTiltX - camTiltX) * 0.08;
      camTiltY += (targetTiltY - camTiltY) * 0.08;
      if (stage) {
        stage.style.transform = `rotateX(${camTiltX.toFixed(2)}deg) rotateY(${camTiltY.toFixed(2)}deg)`;
      }

      if (ctx) {
        const w = canvas.width;
        const h = canvas.height;
        const cx = w / 2;
        const cy = h / 2;
        const fov = 540 * dpr;

        ctx.clearRect(0, 0, w, h);

        // 1. 3D Warp Starfield Particles
        const warpSpeed = 12 + rawProgress * 22;
        for (let i = 0; i < stars.length; i++) {
          const s = stars[i];
          const prevZ = s.z;
          s.z -= warpSpeed;
          if (s.z < 40) {
            s.z = 1500;
            continue;
          }
          const scale = fov / s.z;
          const prevScale = fov / prevZ;
          const sx = cx + (s.x + camTiltY * 14) * scale;
          const sy = cy + (s.y - camTiltX * 14) * scale;
          const px = cx + (s.x + camTiltY * 14) * prevScale;
          const py = cy + (s.y - camTiltX * 14) * prevScale;

          if (sx < -40 || sx > w + 40 || sy < -40 || sy > h + 40) continue;

          const alpha = Math.min(0.95, (1 - s.z / 1500) * 1.15);
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(sx, sy);
          ctx.strokeStyle = s.color;
          ctx.globalAlpha = alpha * 0.65;
          ctx.lineWidth = Math.max(1, s.size * scale * 0.9);
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(sx, sy, Math.max(1.1, s.size * scale * 0.85), 0, Math.PI * 2);
          ctx.fillStyle = s.color;
          ctx.globalAlpha = alpha;
          ctx.fill();
        }
        ctx.globalAlpha = 1;

        // 2. 3D Gyroscope Orbital Rings around AMPRIORA
        angle += 1;
        const ringScale = Math.min(1.15, Math.max(0.55, Math.min(w, h) / (920 * dpr)));
        rings.forEach((ring, rIdx) => {
          const segs = 64;
          const spin = angle * ring.speed;
          const scaledR = ring.r * ringScale;
          const cosTX = Math.cos(ring.tiltX + camTiltX * 0.02);
          const sinTX = Math.sin(ring.tiltX + camTiltX * 0.02);
          const cosTZ = Math.cos(ring.tiltZ + camTiltY * 0.02);
          const sinTZ = Math.sin(ring.tiltZ + camTiltY * 0.02);

          ctx.beginPath();
          let nodePt = null;
          const nodeStep = (Math.floor(angle * 0.4 + rIdx * 21) % segs + segs) % segs;

          for (let i = 0; i <= segs; i++) {
            const a = (i / segs) * Math.PI * 2 + spin;
            const lx = Math.cos(a) * scaledR;
            const ly = Math.sin(a) * scaledR;
            const lz = 0;

            // Rotate X then Z
            const y1 = ly * cosTX - lz * sinTX;
            const z1 = lz * cosTX + ly * sinTX;
            const x2 = lx * cosTZ - y1 * sinTZ;
            const y2 = y1 * cosTZ + lx * sinTZ;

            const pScale = fov / Math.max(160, fov + z1 * dpr);
            const sx = cx + x2 * dpr * pScale;
            const sy = cy + y2 * dpr * pScale;

            if (i === 0) ctx.moveTo(sx, sy);
            else ctx.lineTo(sx, sy);
            if (i === nodeStep) nodePt = { sx, sy, pScale };
          }
          ctx.strokeStyle = ring.color;
          ctx.lineWidth = 1.5 * dpr;
          ctx.stroke();

          if (nodePt) {
            ctx.beginPath();
            ctx.arc(nodePt.sx, nodePt.sy, 8 * dpr * nodePt.pScale, 0, Math.PI * 2);
            ctx.fillStyle = ring.color;
            ctx.fill();

            ctx.beginPath();
            ctx.arc(nodePt.sx, nodePt.sy, 3.6 * dpr * nodePt.pScale, 0, Math.PI * 2);
            ctx.fillStyle = ring.nodeColor;
            ctx.fill();
          }
        });
      }

      if (rawProgress >= 1) {
        dismiss();
        return;
      }

      activeRAFs.set('amp-loader-canvas', requestAnimationFrame(drawFrame));
    }

    activeRAFs.set('amp-loader-canvas', requestAnimationFrame(drawFrame));
  }

  /* ==========================================================================
     4. AURORA BOREALIS LOGIN & AUTH 3D SCENE (Curtains, Icebergs, Lake & Particles)
     ========================================================================== */
  const auroraInstances = new Map();

  function triggerAuroraState(mode, anchorEl) {
    auroraInstances.forEach((inst) => {
      inst.setMode(mode, anchorEl);
    });
  }

  function initAuroraAuth(canvasId, opts = {}) {
    const canvas = document.getElementById(canvasId);
    if (!canvas || !canvas.getContext) return;
    stopCanvas(canvasId);

    const ctx = canvas.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    let w = 1280;
    let h = 720;
    function resize() {
      const rect = canvas.getBoundingClientRect();
      w = Math.max(320, Math.floor((rect.width || window.innerWidth) * dpr));
      h = Math.max(320, Math.floor((rect.height || window.innerHeight) * dpr));
      canvas.width = w;
      canvas.height = h;
    }
    resize();

    const rolePalettes = {
      student: [
        [16, 185, 129],  // emerald
        [6, 182, 212],   // cyan
        [59, 130, 246],  // sapphire
        [139, 92, 246]   // violet
      ],
      mentor: [
        [139, 92, 246],  // violet
        [34, 211, 238],  // cyan
        [99, 102, 241],  // indigo
        [45, 212, 191]   // teal
      ],
      admin: [
        [20, 184, 166],  // teal
        [59, 130, 246],  // cobalt
        [245, 158, 11],  // gold
        [99, 102, 241]   // indigo
      ],
      error: [
        [244, 63, 94],   // crimson rose
        [239, 68, 68],   // red
        [249, 115, 22],  // coral amber
        [251, 113, 133]  // pink coral
      ],
      success: [
        [52, 211, 153],  // luminous emerald
        [34, 211, 238],  // bright cyan
        [167, 139, 250], // aurora violet
        [250, 204, 21]   // golden shimmer
      ]
    };

    let activeRole = opts.role || 'student';
    let visualMode = 'idle'; // 'idle' | 'rise' | 'error' | 'success'
    let modeTimer = 0;
    let auroraIntensity = 1;
    let targetIntensity = 1;

    // Smooth interpolated palette (4 stops of [r, g, b])
    const basePal = rolePalettes[activeRole] || rolePalettes.student;
    const currentColors = basePal.map((c) => [...c]);

    // Stars in sky
    const stars = Array.from({ length: 135 }, () => ({
      nx: Math.random(),
      ny: Math.random() * 0.52,
      r: (0.7 + Math.random() * 1.5) * dpr,
      twinkleSpeed: 0.8 + Math.random() * 2.2,
      phase: Math.random() * Math.PI * 2
    }));

    // Aurora curtains (vertical shimmering ribbons)
    const curtains = Array.from({ length: 44 }, (_, i) => ({
      xFrac: (i + 0.5) / 44,
      widthFrac: 0.032 + Math.random() * 0.045,
      heightFrac: 0.28 + Math.random() * 0.24,
      speed: 0.45 + Math.random() * 0.7,
      phase: Math.random() * Math.PI * 2,
      colorIdx: i % 4
    }));

    // Mountain / iceberg ridges (3 depth layers for 3D parallax)
    const ridges = [
      {
        depth: 0.35,
        fillDark: 'rgba(9, 18, 36, 0.72)',
        edgeLight: 'rgba(125, 211, 252, 0.14)',
        pts: [
          [0, 0.02], [0.08, -0.06], [0.16, -0.01], [0.24, -0.11], [0.33, -0.03],
          [0.43, -0.09], [0.54, -0.02], [0.64, -0.12], [0.74, -0.04], [0.85, -0.10],
          [0.94, -0.03], [1, 0.01]
        ]
      },
      {
        depth: 0.65,
        fillDark: 'rgba(6, 13, 28, 0.88)',
        edgeLight: 'rgba(94, 234, 212, 0.18)',
        pts: [
          [0, 0.03], [0.06, -0.02], [0.14, -0.095], [0.22, -0.015], [0.31, -0.065],
          [0.39, 0.01], [0.5, -0.055], [0.6, 0.005], [0.7, -0.085], [0.81, -0.02],
          [0.9, -0.075], [1, 0.02]
        ]
      },
      {
        depth: 1.0,
        fillDark: 'rgba(4, 9, 20, 0.96)',
        edgeLight: 'rgba(165, 243, 252, 0.22)',
        pts: [
          [0, 0.04], [0.05, 0.005], [0.11, -0.05], [0.18, 0.018], [0.27, -0.038],
          [0.35, 0.02], [0.65, 0.022], [0.74, -0.042], [0.83, 0.014], [0.92, -0.058],
          [1, 0.03]
        ]
      }
    ];

    // Sparkling particles (for card rise, error embers, and success dissolve burst)
    const particles = [];

    function spawnBurst(kind, anchorEl) {
      let cx = w * 0.5;
      let cy = h * 0.58;
      let spreadW = Math.min(w * 0.42, 460 * dpr);
      let topY = cy - 120 * dpr;
      let bottomY = cy + 120 * dpr;

      if (anchorEl && anchorEl.getBoundingClientRect) {
        const rect = anchorEl.getBoundingClientRect();
        const cRect = canvas.getBoundingClientRect();
        if (rect.width > 0) {
          cx = (rect.left - cRect.left + rect.width * 0.5) * dpr;
          cy = (rect.top - cRect.top + rect.height * 0.5) * dpr;
          spreadW = rect.width * dpr;
          topY = (rect.top - cRect.top) * dpr;
          bottomY = (rect.bottom - cRect.top) * dpr;
        }
      }

      const count = kind === 'success' ? 140 : kind === 'rise' ? 88 : 56;
      const pal =
        kind === 'error'
          ? rolePalettes.error
          : kind === 'success'
          ? rolePalettes.success
          : rolePalettes[activeRole] || rolePalettes.student;

      for (let i = 0; i < count; i++) {
        const rgb = pal[i % pal.length];
        if (kind === 'rise') {
          particles.push({
            x: cx + (Math.random() - 0.5) * spreadW * 1.05,
            y: bottomY - Math.random() * 28 * dpr,
            vx: (Math.random() - 0.5) * 1.4 * dpr,
            vy: -(1.2 + Math.random() * 3.1) * dpr,
            size: (1.4 + Math.random() * 2.8) * dpr,
            life: 1,
            decay: 0.012 + Math.random() * 0.014,
            rgb
          });
        } else if (kind === 'error') {
          const edge = Math.random() < 0.5 ? -1 : 1;
          particles.push({
            x: cx + edge * (spreadW * 0.48) + (Math.random() - 0.5) * 24 * dpr,
            y: topY + Math.random() * (bottomY - topY),
            vx: edge * (1.2 + Math.random() * 2.4) * dpr,
            vy: (Math.random() - 0.5) * 1.8 * dpr,
            size: (1.5 + Math.random() * 2.4) * dpr,
            life: 1,
            decay: 0.018 + Math.random() * 0.015,
            rgb
          });
        } else {
          // success dissolve explosion upward into the aurora sky
          const px = cx + (Math.random() - 0.5) * spreadW * 0.92;
          const py = topY + Math.random() * (bottomY - topY);
          particles.push({
            x: px,
            y: py,
            vx: ((px - cx) / Math.max(1, spreadW * 0.5)) * 1.8 * dpr + (Math.random() - 0.5) * 1.4 * dpr,
            vy: -(1.8 + Math.random() * 4.8) * dpr,
            size: (1.8 + Math.random() * 3.6) * dpr,
            life: 1,
            decay: 0.008 + Math.random() * 0.01,
            rgb
          });
        }
      }
    }

    function setMode(mode, anchorEl) {
      if (mode === 'role-student' || mode === 'role-mentor' || mode === 'role-admin') {
        activeRole = mode.replace('role-', '');
        visualMode = 'idle';
        targetIntensity = 1.15;
        spawnBurst('rise', anchorEl);
        return;
      }
      visualMode = mode || 'idle';
      modeTimer = mode === 'error' ? 110 : mode === 'success' ? 220 : 75;
      targetIntensity = mode === 'success' ? 1.85 : mode === 'error' ? 1.55 : 1.15;
      if (mode === 'rise' || mode === 'error' || mode === 'success') {
        spawnBurst(mode, anchorEl);
      }
    }

    auroraInstances.set(canvasId, { setMode });

    // Initial emergence burst
    spawnBurst('rise', document.querySelector('.aurora-card'));

    let mouseX = 0;
    let mouseY = 0;
    const onMove = (e) => {
      mouseX = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      mouseY = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
    };
    window.addEventListener('mousemove', onMove, { passive: true });
    window.addEventListener('resize', resize, { passive: true });

    let t = 0;
    function draw() {
      if (!document.getElementById(canvasId)) {
        auroraInstances.delete(canvasId);
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('resize', resize);
        stopCanvas(canvasId);
        return;
      }

      t += 0.016;
      if (modeTimer > 0) {
        modeTimer -= 1;
        if (modeTimer === 0 && visualMode === 'error') {
          visualMode = 'idle';
          targetIntensity = 1;
        }
      }

      auroraIntensity += (targetIntensity - auroraIntensity) * 0.05;
      const targetPal =
        visualMode === 'error'
          ? rolePalettes.error
          : visualMode === 'success'
          ? rolePalettes.success
          : rolePalettes[activeRole] || rolePalettes.student;

      for (let i = 0; i < 4; i++) {
        for (let ch = 0; ch < 3; ch++) {
          currentColors[i][ch] += (targetPal[i][ch] - currentColors[i][ch]) * 0.06;
        }
      }

      const isLight = (document.documentElement.getAttribute('data-theme') || 'light') === 'light';
      const horizonY = h * 0.57;

      // 1. Deep Sky Backdrop
      const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
      if (isLight) {
        skyGrad.addColorStop(0, '#071329');
        skyGrad.addColorStop(0.55, '#0d2142');
        skyGrad.addColorStop(1, '#143359');
      } else {
        skyGrad.addColorStop(0, '#020611');
        skyGrad.addColorStop(0.55, '#061123');
        skyGrad.addColorStop(1, '#0b1e36');
      }
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, w, horizonY + 2);

      // 2. Twinkling Starfield
      stars.forEach((st) => {
        const sx = st.nx * w + mouseX * 10 * dpr;
        const sy = st.ny * h + mouseY * 6 * dpr;
        const alpha = 0.25 + 0.65 * (0.5 + 0.5 * Math.sin(t * st.twinkleSpeed + st.phase));
        ctx.fillStyle = `rgba(226, 240, 255, ${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, st.r, 0, Math.PI * 2);
        ctx.fill();
      });

      // 3. Flowing Aurora Borealis Curtains (Upper Sky)
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, w, horizonY + 4);
      ctx.clip();
      ctx.globalCompositeOperation = 'screen';

      curtains.forEach((c, idx) => {
        const waveShift = Math.sin(t * c.speed + c.phase) * w * 0.045 + mouseX * 18 * dpr;
        const cx = c.xFrac * w + waveShift;
        const cw = c.widthFrac * w * (0.9 + 0.25 * Math.sin(t * 0.8 + idx));
        const ch = c.heightFrac * h * auroraIntensity * (0.88 + 0.18 * Math.cos(t * c.speed + c.phase));
        const topY = Math.max(h * 0.03, horizonY - ch);

        const [r, g, b] = currentColors[c.colorIdx].map((v) => Math.round(v));
        const shimmer = (0.13 + 0.09 * Math.sin(t * 1.4 + c.phase)) * Math.min(1.5, auroraIntensity);

        const gRibbon = ctx.createLinearGradient(cx, horizonY, cx + Math.sin(t + idx) * 28 * dpr, topY);
        gRibbon.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${(shimmer * 1.35).toFixed(3)})`);
        gRibbon.addColorStop(0.45, `rgba(${r}, ${g}, ${b}, ${(shimmer * 0.85).toFixed(3)})`);
        gRibbon.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);

        ctx.fillStyle = gRibbon;
        ctx.beginPath();
        ctx.ellipse(
          cx,
          horizonY - ch * 0.42,
          cw * 0.72,
          ch * 0.62,
          Math.sin(t * 0.35 + c.phase) * 0.14,
          0,
          Math.PI * 2
        );
        ctx.fill();
      });

      // Horizon Atmospheric Glow
      const [hr, hg, hb] = currentColors[0].map((v) => Math.round(v));
      const horizonGlow = ctx.createLinearGradient(0, horizonY - h * 0.12, 0, horizonY + 8);
      horizonGlow.addColorStop(0, `rgba(${hr}, ${hg}, ${hb}, 0)`);
      horizonGlow.addColorStop(1, `rgba(${hr}, ${hg}, ${hb}, ${(0.28 * Math.min(1.5, auroraIntensity)).toFixed(3)})`);
      ctx.fillStyle = horizonGlow;
      ctx.fillRect(0, horizonY - h * 0.12, w, h * 0.12 + 8);
      ctx.restore();

      // 4. Reflective Glacial Lake (Lower Half Mirror of Aurora)
      const lakeGrad = ctx.createLinearGradient(0, horizonY, 0, h);
      lakeGrad.addColorStop(0, '#071426');
      lakeGrad.addColorStop(0.5, '#040c18');
      lakeGrad.addColorStop(1, '#02060f');
      ctx.fillStyle = lakeGrad;
      ctx.fillRect(0, horizonY, w, h - horizonY);

      ctx.save();
      ctx.beginPath();
      ctx.rect(0, horizonY, w, h - horizonY);
      ctx.clip();
      ctx.globalCompositeOperation = 'screen';

      curtains.forEach((c, idx) => {
        if (idx % 2 !== 0) return;
        const waveShift = Math.sin(t * c.speed + c.phase) * w * 0.045 + mouseX * 18 * dpr;
        const cx = c.xFrac * w + waveShift;
        const cw = c.widthFrac * w * 0.82;
        const refH = c.heightFrac * h * 0.68 * auroraIntensity;
        const [r, g, b] = currentColors[c.colorIdx].map((v) => Math.round(v));
        const alpha = 0.11 * Math.min(1.4, auroraIntensity);

        const refGrad = ctx.createLinearGradient(cx, horizonY, cx, horizonY + refH);
        refGrad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`);
        refGrad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);

        ctx.fillStyle = refGrad;
        ctx.beginPath();
        ctx.ellipse(
          cx + Math.sin(t * 2.1 + idx) * 6 * dpr,
          horizonY + refH * 0.42,
          cw * 0.65,
          refH * 0.55,
          0,
          0,
          Math.PI * 2
        );
        ctx.fill();
      });

      // Subtle animated water shimmer lines
      for (let ry = horizonY + 8 * dpr; ry < h; ry += 14 * dpr) {
        const prog = (ry - horizonY) / Math.max(1, h - horizonY);
        const rippleW = w * (0.28 + 0.4 * Math.sin(t * 1.2 + ry * 0.02));
        const rx = w * 0.5 - rippleW * 0.5 + Math.sin(t * 1.8 + ry * 0.04) * 35 * dpr;
        ctx.fillStyle = `rgba(186, 230, 253, ${(0.045 * (1 - prog * 0.7)).toFixed(3)})`;
        ctx.fillRect(rx, ry, rippleW, 1.2 * dpr);
      }
      ctx.restore();

      // 5. Jagged Crystalline Iceberg / Mountain Ridges + Lake Silhouette Reflections
      ridges.forEach((ridge) => {
        const pxShift = mouseX * 16 * ridge.depth * dpr;
        // Upper Mountain Silhouette
        ctx.beginPath();
        ridge.pts.forEach(([xf, yf], i) => {
          const x = xf * w + pxShift;
          const y = horizonY + yf * h;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.lineTo(w + 60 * dpr, horizonY + 6 * dpr);
        ctx.lineTo(-60 * dpr, horizonY + 6 * dpr);
        ctx.closePath();
        ctx.fillStyle = ridge.fillDark;
        ctx.fill();
        ctx.strokeStyle = ridge.edgeLight;
        ctx.lineWidth = 1.2 * dpr;
        ctx.stroke();

        // Inverted Mountain Reflection into Lake
        ctx.beginPath();
        ridge.pts.forEach(([xf, yf], i) => {
          const x = xf * w + pxShift + Math.sin(t * 2 + i) * 3 * dpr;
          const y = horizonY - yf * h * 0.65 + 4 * dpr;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.lineTo(w + 60 * dpr, horizonY);
        ctx.lineTo(-60 * dpr, horizonY);
        ctx.closePath();
        ctx.fillStyle = 'rgba(3, 8, 18, 0.56)';
        ctx.fill();
      });

      // 6. Floating Aurora Embers / Dissolve Burst Particles
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy *= 0.992;
        p.life -= p.decay;
        if (p.life <= 0) {
          particles.splice(i, 1);
          continue;
        }
        const [r, g, b] = p.rgb;
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${Math.min(1, p.life * 0.95).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (0.4 + p.life * 0.6), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      activeRAFs.set(canvasId, requestAnimationFrame(draw));
    }

    activeRAFs.set(canvasId, requestAnimationFrame(draw));
  }

  window.addEventListener('DOMContentLoaded', initPreloader3D);

  return {
    initConstellation,
    initSkillPolyhedron,
    attachTiltCards,
    initHeroBgVideo,
    setCustomHeroVideo,
    toggleHeroBgVideo,
    initPreloader3D,
    initAuroraAuth,
    triggerAuroraState
  };
})();
