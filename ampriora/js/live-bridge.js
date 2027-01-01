/**
 * AMPRIORA Bridge — Built-in 1-on-1 Video Call, Host Admit Room, Screen Share & Live Chat
 * Works identically for every user (Student, Mentor, Recruiter, Admin):
 * - Every new meeting automatically generates a brand-new unique AMPRIORA Bridge URL
 * - Host admits or denies guests via a Google Meet-style Waiting Room before entry
 * - Screen sharing hides self-capture loop, re-negotiates when cam is off, and scales cleanly
 */
window.AMPRIORA_BRIDGE = (function () {
  const S = window.AMPRIORA_STATE;
  const PENDING_BRIDGE_KEY = 'ampriora_pending_bridge';
  const HOST_ROOMS_KEY = 'ampriora_host_rooms_v1';
  const createdHostRooms = new Set();
  const invitedGuestRooms = new Set();
  let dashboardCopiedHostRoom = '';
  let lastClosedRoom = '';

  let activeSessionId = '';
  let localClientId = '';
  let remoteClientId = '';
  let localDisplayName = '';
  let remoteDisplayName = '';
  let roomSession = null;
  let iceServers = [{ urls: ['stun:stun.l.google.com:19302'] }];

  let isHost = false;
  let accessStatus = 'admitted'; // 'admitted' | 'waiting' | 'denied'
  let waitingPeers = [];
  let knockSent = false;

  let localStream = null;
  let screenStream = null;
  let remoteStream = null;
  let peerConn = null;
  let pendingIce = [];

  let wsConn = null;
  let pollTimer = null;
  let pingTimer = null;
  let durationTimer = null;
  let callStartedAt = 0;
  let lastSeq = 0;

  let micEnabled = true;
  let camEnabled = true;
  let screenSharing = false;
  let screenShareSurface = '';
  let hideMirrorStage = false;
  let sideOpen = true;
  let unreadChat = 0;
  let connectionLabel = 'Connecting to AMPRIORA Bridge…';
  let connectionState = 'connecting';
  let mediaNotice = '';
  let chatMessages = [];
  let remoteMediaState = { mic: true, cam: true, screen: false };

  // Simplified pre-join lobby state
  let lobbyTimer1 = null;
  let lobbyTimer2 = null;
  let lobbyTimer3 = null;
  let joinAnimTimer = null;
  let lobbyPhase = 0;
  let lobbyInitialized = false;
  let lobbySelectedRoom = '';
  let lobbyIsInvitedRoom = false;
  let lobbyDisplayName = '';
  let lobbyPreMic = true;
  let lobbyPreCam = true;
  let isJoiningTransition = false;

  function esc(str) {
    return window.AMPRIORA_UI ? window.AMPRIORA_UI.esc(str) : String(str ?? '').replace(/[&<>"']/g, '');
  }

  function _getApiBase() {
    if (S && typeof S.getApiBase === 'function') return S.getApiBase();
    if (typeof window === 'undefined' || !window.location || !/^https?:/i.test(window.location.protocol)) return '';
    const { protocol, hostname, port, origin } = window.location;
    if (['5500', '5173', '4173', '3000', '8080'].includes(port)) return `${protocol}//${hostname}:8000/api`;
    return `${origin}/api`;
  }

  function _getToken() {
    if (S && typeof S.getApiToken === 'function') return S.getApiToken();
    try {
      return localStorage.getItem('ampriora_api_token') || '';
    } catch (_) {
      return '';
    }
  }

  function _headers() {
    const h = { 'Content-Type': 'application/json' };
    const tok = _getToken();
    if (tok) h.Authorization = `Bearer ${tok}`;
    return h;
  }

  function _getUserOwnerKey() {
    const st = S ? S.get() : {};
    const role = String(st.authRole || st.currentUser?.role || 'guest').toLowerCase();
    const uid = st.currentUser?.id || st.currentUser?.email || st.profile?.email || st.mentorProfile?.email || st.recruiterProfile?.email || st.adminProfile?.email || 'anon';
    return `${role}:${String(uid).trim().toLowerCase()}`;
  }

  function _readPersistedHostRooms() {
    try {
      const raw = localStorage.getItem(HOST_ROOMS_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      const list = parsed && typeof parsed === 'object' ? parsed[_getUserOwnerKey()] : null;
      return Array.isArray(list) ? list : [];
    } catch (_) {
      return [];
    }
  }

  function _markOwnHostRoom(roomId) {
    const clean = String(roomId || '').trim();
    if (!clean) return;
    const key = _getUserOwnerKey();
    createdHostRooms.add(`${key}|${clean}`);
    try {
      const raw = localStorage.getItem(HOST_ROOMS_KEY);
      const parsed = raw && typeof JSON.parse(raw) === 'object' ? JSON.parse(raw) : {};
      const prev = Array.isArray(parsed[key]) ? parsed[key].filter((x) => x !== clean) : [];
      parsed[key] = [clean, ...prev].slice(0, 30);
      localStorage.setItem(HOST_ROOMS_KEY, JSON.stringify(parsed));
    } catch (_) {}
  }

  function _isOwnHostRoom(roomId) {
    const clean = String(roomId || '').trim();
    if (!clean) return false;
    const key = _getUserOwnerKey();
    if (createdHostRooms.has(`${key}|${clean}`)) return true;
    return _readPersistedHostRooms().includes(clean);
  }

  function _generateFreshRoomId() {
    const randA = Math.random().toString(36).slice(2, 6);
    const randB = Math.random().toString(36).slice(2, 6);
    const stamp = Date.now().toString(36).slice(-4);
    const id = `bridge-${randA}-${randB}${stamp}`;
    _markOwnHostRoom(id);
    return id;
  }

  function buildMeetingLink(roomId) {
    const cleanId = String(roomId || '').trim() || lobbySelectedRoom || _generateFreshRoomId();
    const baseOrigin =
      typeof window !== 'undefined' && window.location && /^https?:/i.test(window.location.protocol)
        ? window.location.origin
        : 'https://ampriora.onrender.com';
    return `${baseOrigin}/index.html?bridge=${encodeURIComponent(cleanId)}`;
  }

  function copyMeetingLink(roomId = '') {
    const targetId = String(roomId || activeSessionId || lobbySelectedRoom || _generateFreshRoomId()).trim();
    const link = buildMeetingLink(targetId);
    try {
      navigator.clipboard?.writeText?.(link).catch(() => {});
    } catch (_) {}
    if (window.AMPRIORA_UI) window.AMPRIORA_UI.toast('New AMPRIORA Bridge link copied! Share it to invite participants.');
    return link;
  }

  function sendMeetingLinkToStudent(sessionId, studentName, topic = '') {
    const link = buildMeetingLink(sessionId);
    const cleanStudent = String(studentName || '').trim() || 'Student';
    const msg = `Here is your AMPRIORA Bridge link for "${topic || '1-on-1 Session'}": ${link}`;
    if (S && typeof S.startDirectChat === 'function' && typeof S.sendChatMessage === 'function') {
      const thread = S.startDirectChat(cleanStudent, 'AMPRIORA Participant', '#2563EB');
      if (thread && thread.id) S.sendChatMessage(thread.id, msg);
    }
    try {
      navigator.clipboard?.writeText?.(link).catch(() => {});
    } catch (_) {}
    if (window.AMPRIORA_UI) {
      window.AMPRIORA_UI.toast(`Meeting link sent to ${cleanStudent} in Messages & copied!`);
    }
  }

  function _peekPendingLinkRoom() {
    try {
      if (S && typeof S.getPendingBridge === 'function') {
        const val = S.getPendingBridge();
        if (val) return val;
      }
      const fromUrl = typeof window !== 'undefined' && window.location && window.location.search
        ? new URLSearchParams(window.location.search).get('bridge')
        : '';
      if (fromUrl && fromUrl.trim()) return fromUrl.trim();
      const pending = sessionStorage.getItem(PENDING_BRIDGE_KEY);
      if (pending && pending.trim()) return pending.trim();
    } catch (_) {}
    return '';
  }

  function _clearPendingLinkRoom() {
    if (S && typeof S.clearPendingBridge === 'function') {
      S.clearPendingBridge();
      return;
    }
    try { sessionStorage.removeItem(PENDING_BRIDGE_KEY); } catch (_) {}
  }

  function parseRoomIdFromLink(raw) {
    const clean = String(raw || '').trim();
    if (!clean) return '';
    try {
      if (/^https?:\/\//i.test(clean) || clean.includes('?bridge=')) {
        const u = new URL(clean.startsWith('http') ? clean : `https://ampriora.local/${clean.replace(/^\/+/, '')}`);
        const param = u.searchParams.get('bridge');
        if (param && param.trim()) return param.trim();
      }
    } catch (_) {}
    return clean;
  }

  function _reserveHostOnBackend(roomId) {
    const base = _getApiBase();
    const tok = _getToken();
    if (!base || !tok || typeof fetch !== 'function' || !roomId) return;
    fetch(`${base}/live/${encodeURIComponent(roomId)}/config?client_id=&as_host=1`, {
      headers: _headers()
    }).catch(() => {});
  }

  function joinByPastedLink(inputId = 'bridge-paste-link') {
    const el = typeof document !== 'undefined' ? document.getElementById(inputId) : null;
    const raw = el ? el.value.trim() : '';
    const roomId = parseRoomIdFromLink(raw);
    if (!roomId) {
      if (window.AMPRIORA_UI) window.AMPRIORA_UI.toast('Paste a valid AMPRIORA Bridge link first.');
      el?.focus?.();
      return;
    }
    if (el) el.value = '';
    dashboardCopiedHostRoom = '';
    lastClosedRoom = '';
    if (_isOwnHostRoom(roomId)) {
      invitedGuestRooms.delete(roomId);
    } else {
      invitedGuestRooms.add(roomId);
    }
    if (S && typeof S.savePendingBridge === 'function') S.savePendingBridge(roomId);
    openBridgeLobbyWithRoom(roomId);
  }

  function copyNewDashboardLink() {
    _clearPendingLinkRoom();
    const freshId = _generateFreshRoomId();
    invitedGuestRooms.delete(freshId);
    dashboardCopiedHostRoom = freshId;
    lobbySelectedRoom = freshId;
    lobbyIsInvitedRoom = false;
    _reserveHostOnBackend(freshId);
    const link = copyMeetingLink(freshId);
    if (window.AMPRIORA_UI) {
      window.AMPRIORA_UI.toast('Meeting link copied! Click "Start Meet →" anytime to open that exact room as Host.');
    }
    return link;
  }

  function startOrJoinFromDashboard() {
    const dashPaste = typeof document !== 'undefined' ? document.getElementById('dash-bridge-paste') : null;
    if (dashPaste && dashPaste.value && dashPaste.value.trim()) {
      joinByPastedLink('dash-bridge-paste');
      return;
    }
    if (window.AMPRIORA_UI) window.AMPRIORA_UI.navigate('bridge');
  }

  function renderDashboardBridgeBar() {
    return `
      <div class="card amp-bridge-dash-bar">
        <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
          <span class="pill pill-accent">🎥 AMPRIORA Bridge</span>
          <strong style="font-size:0.92rem;">Quick 1-on-1 Meet</strong>
          <button type="button" class="btn btn-outline btn-sm" onclick="AMPRIORA_BRIDGE.copyNewDashboardLink()">📋 Copy New Meeting Link</button>
          <button type="button" class="btn btn-ghost btn-sm" onclick="AMPRIORA_BRIDGE.startOrJoinFromDashboard()">Start Meet →</button>
        </div>
        <form onsubmit="event.preventDefault(); AMPRIORA_BRIDGE.joinByPastedLink('dash-bridge-paste');" style="display:flex; gap:8px; align-items:center; flex:1; min-width:240px; max-width:440px;">
          <input class="input" id="dash-bridge-paste" style="padding:7px 12px; font-size:0.84rem;" placeholder="Paste meeting link to join as Guest…" autocomplete="off" />
          <button type="submit" class="btn btn-primary btn-sm">Join Link →</button>
        </form>
      </div>
    `;
  }

  function _formatElapsed(sec) {
    const s = Math.max(0, Math.floor(sec));
    const hrs = Math.floor(s / 3600);
    const mins = Math.floor((s % 3600) / 60);
    const rem = s % 60;
    const pad = (n) => String(n).padStart(2, '0');
    return hrs > 0 ? `${pad(hrs)}:${pad(mins)}:${pad(rem)}` : `${pad(mins)}:${pad(rem)}`;
  }

  function _stopStream(stream) {
    if (!stream || typeof stream.getTracks !== 'function') return;
    stream.getTracks().forEach((tr) => {
      try { tr.stop(); } catch (_) {}
    });
  }

  const AUDIO_CONSTRAINTS = {
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl: true,
    channelCount: 1
  };

  async function _startLocalMedia() {
    mediaNotice = '';
    if (typeof navigator === 'undefined' || !navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      mediaNotice = 'Camera/Mic unavailable in this browser — joined in Live Chat mode.';
      camEnabled = false;
      micEnabled = false;
      return null;
    }
    try {
      localStream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: AUDIO_CONSTRAINTS
      });
      localStream.getVideoTracks().forEach((tr) => { tr.enabled = camEnabled; });
      localStream.getAudioTracks().forEach((tr) => { tr.enabled = micEnabled; });
      if (!localStream.getVideoTracks().length) camEnabled = false;
      if (!localStream.getAudioTracks().length) micEnabled = false;
      return localStream;
    } catch (_) {
      try {
        localStream = await navigator.mediaDevices.getUserMedia({ audio: AUDIO_CONSTRAINTS, video: false });
        camEnabled = false;
        localStream.getAudioTracks().forEach((tr) => { tr.enabled = micEnabled; });
        if (!localStream.getAudioTracks().length) micEnabled = false;
        mediaNotice = 'Camera unavailable or blocked — joined in Audio + Chat mode.';
        return localStream;
      } catch (__) {
        localStream = null;
        camEnabled = false;
        micEnabled = false;
        mediaNotice = 'Mic/Camera blocked or missing — click Mic On to allow microphone access, or use Live Chat.';
        return null;
      }
    }
  }

  function _attachVideosToDom() {
    if (typeof document === 'undefined') return;
    const localVid = document.getElementById('bridge-local-video');
    const remoteVid = document.getElementById('bridge-remote-video');
    const remoteAudio = document.getElementById('bridge-remote-audio');
    if (localVid) {
      // Never render screenStream back into the same tab (prevents infinity-mirror multiple screens)
      const targetLocal = screenSharing ? null : localStream;
      if (localVid.srcObject !== targetLocal) localVid.srcObject = targetLocal || null;
      if (targetLocal && typeof localVid.play === 'function') {
        localVid.muted = true;
        localVid.play().catch(() => {});
      }
    }
    if (remoteVid) {
      const targetRemoteVid = hideMirrorStage ? null : (remoteStream || null);
      if (remoteVid.srcObject !== targetRemoteVid) remoteVid.srcObject = targetRemoteVid;
      remoteVid.muted = true; // Dedicated #bridge-remote-audio plays audio reliably even when camera is off
      if (targetRemoteVid && typeof remoteVid.play === 'function') {
        remoteVid.play().catch(() => {});
      }
    }
    if (remoteAudio) {
      if (remoteAudio.srcObject !== (remoteStream || null)) {
        remoteAudio.srcObject = remoteStream || null;
      }
      remoteAudio.muted = false;
      remoteAudio.volume = 1;
      if (remoteStream && typeof remoteAudio.play === 'function') {
        remoteAudio.play().catch(() => {});
      }
    }
  }

  function _syncAdmitDockDom() {
    if (typeof document === 'undefined') return;
    const dock = document.getElementById('bridge-admit-dock');
    if (!dock) return;
    if (!isHost || !waitingPeers.length) {
      dock.innerHTML = '';
      dock.style.display = 'none';
      return;
    }
    dock.style.display = 'flex';
    dock.innerHTML = waitingPeers
      .map(
        (wp) => `
      <div class="amp-bridge-admit-card">
        <div>
          <span class="pill pill-accent" style="font-size:0.68rem;">Waiting to Join</span>
          <strong style="color:#ffffff; margin-left:8px; font-size:0.94rem;">${esc(wp.name || 'Participant')} wants to join this meeting</strong>
        </div>
        <div style="display:flex; gap:8px;">
          <button type="button" class="btn btn-outline btn-sm" onclick="AMPRIORA_BRIDGE.admitGuest('${esc(wp.client_id)}', 'deny')" style="color:#fecaca; border-color:rgba(239,68,68,0.5);">Deny ✕</button>
          <button type="button" class="btn btn-lime btn-sm" onclick="AMPRIORA_BRIDGE.admitGuest('${esc(wp.client_id)}', 'admit')">Admit ✓</button>
        </div>
      </div>
    `
      )
      .join('');
  }

  function _syncStatusDom() {
    if (typeof document === 'undefined') return;
    const statusEl = document.getElementById('bridge-conn-pill');
    const timerEl = document.getElementById('bridge-call-timer');
    const peerEl = document.getElementById('bridge-remote-name');
    const pairEl = document.getElementById('bridge-pair-names');
    const avatarEl = document.getElementById('bridge-remote-avatar');
    const remoteWrap = document.getElementById('bridge-remote-stage');
    const shownRemote = remoteDisplayName || 'Waiting for participant…';

    if (statusEl) {
      statusEl.textContent = connectionLabel;
      statusEl.className = `pill ${connectionState === 'connected' ? 'pill-emerald' : connectionState === 'error' ? 'pill-coral' : 'pill-amber'}`;
    }
    if (timerEl && callStartedAt) {
      timerEl.textContent = _formatElapsed((Date.now() - callStartedAt) / 1000);
    }
    if (peerEl) peerEl.textContent = shownRemote;
    if (avatarEl) avatarEl.textContent = (remoteDisplayName || 'AB').slice(0, 2).toUpperCase();
    if (pairEl) {
      pairEl.textContent = remoteDisplayName
        ? `${localDisplayName}  ↔  ${remoteDisplayName}`
        : `${localDisplayName}  ·  ${isHost ? 'Host · Waiting in Private Room' : 'In Private Room'}`;
    }
    if (remoteWrap) {
      const hasLiveRemoteTrack = Boolean(
        remoteStream && remoteStream.getVideoTracks().some((t) => t.readyState === 'live' && t.enabled)
      );
      const isPresenting = Boolean(!hideMirrorStage && remoteMediaState.screen && hasLiveRemoteTrack);
      const hasVisibleVideo = Boolean(!hideMirrorStage && hasLiveRemoteTrack && (remoteMediaState.cam || remoteMediaState.screen));
      remoteWrap.classList.toggle('has-video', hasVisibleVideo);
      remoteWrap.classList.toggle('is-screenshare', isPresenting);
    }
    const mirrorBtn = document.getElementById('bridge-mirror-toggle');
    if (mirrorBtn) {
      const showMirrorBtn = Boolean(remoteMediaState.screen || hideMirrorStage);
      mirrorBtn.style.display = showMirrorBtn ? 'inline-flex' : 'none';
      mirrorBtn.textContent = hideMirrorStage ? '👁 Show Shared Screen' : '🙈 Hide Mirror Preview';
    }
    _syncAdmitDockDom();
    _attachVideosToDom();
  }

  function _appendChatMessage({ sender, text, time }) {
    chatMessages.push({
      sender: sender || 'Participant',
      text: String(text || ''),
      time: time || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    });
    if (!sideOpen) unreadChat += 1;
    _renderChatFeedDom();
    const badge = document.getElementById('bridge-chat-unread');
    if (badge) {
      badge.textContent = unreadChat > 0 ? String(unreadChat) : '';
      badge.style.display = unreadChat > 0 ? 'inline-flex' : 'none';
    }
  }

  function _renderChatFeedDom() {
    if (typeof document === 'undefined') return;
    const feed = document.getElementById('bridge-chat-feed');
    if (!feed) return;
    if (!chatMessages.length) {
      feed.innerHTML = `<div class="amp-bridge-chat-empty">Send links, questions, or quick notes during your call.</div>`;
      return;
    }
    feed.innerHTML = chatMessages
      .map(
        (m) => `
      <div class="amp-bridge-chat-msg ${m.sender === localDisplayName ? 'is-self' : ''}">
        <div class="amp-bridge-chat-meta"><strong>${esc(m.sender)}</strong> <span>${esc(m.time)}</span></div>
        <div class="amp-bridge-chat-text">${esc(m.text)}</div>
      </div>
    `
      )
      .join('');
    feed.scrollTop = feed.scrollHeight;
  }

  function _sendSignal(signalType, payload = {}, targetClientId = '') {
    if (!activeSessionId) return;
    const enrichedPayload = { ...(payload || {}), display_name: localDisplayName };
    if (wsConn && wsConn.readyState === 1) {
      try {
        wsConn.send(
          JSON.stringify({
            signal_type: signalType,
            target_client_id: targetClientId,
            display_name: localDisplayName,
            payload: enrichedPayload
          })
        );
        return;
      } catch (_) {}
    }
    const base = _getApiBase();
    if (!base || typeof fetch !== 'function') return;
    fetch(`${base}/live/${encodeURIComponent(activeSessionId)}/signal`, {
      method: 'POST',
      headers: _headers(),
      body: JSON.stringify({
        client_id: localClientId,
        signal_type: signalType,
        target_client_id: targetClientId,
        display_name: localDisplayName,
        payload: enrichedPayload
      })
    }).catch(() => {});
  }

  function _closePeerConn() {
    pendingIce = [];
    if (peerConn) {
      try {
        peerConn.onicecandidate = null;
        peerConn.ontrack = null;
        peerConn.onconnectionstatechange = null;
        peerConn.close();
      } catch (_) {}
      peerConn = null;
    }
    remoteStream = null;
  }

  function _findSenderByKind(kind) {
    if (!peerConn) return null;
    if (typeof peerConn.getTransceivers === 'function') {
      const tr = peerConn.getTransceivers().find((t) => {
        const sKind = t.sender?.track?.kind || '';
        const rKind = t.receiver?.track?.kind || '';
        return sKind === kind || rKind === kind;
      });
      if (tr?.sender) return tr.sender;
    }
    return peerConn.getSenders().find((s) => s.track && s.track.kind === kind) || null;
  }

  function _ensurePeerConn(targetPeerId) {
    if (peerConn) return peerConn;
    if (typeof RTCPeerConnection === 'undefined') return null;

    peerConn = new RTCPeerConnection({ iceServers });
    remoteStream = typeof MediaStream !== 'undefined' ? new MediaStream() : null;

    if (localStream) {
      localStream.getTracks().forEach((tr) => {
        try { peerConn.addTrack(tr, localStream); } catch (_) {}
      });
    }
    if (screenSharing && screenStream) {
      const sTrack = screenStream.getVideoTracks()[0];
      if (sTrack) {
        const videoSender = _findSenderByKind('video');
        if (videoSender) videoSender.replaceTrack(sTrack).catch(() => {});
        else peerConn.addTrack(sTrack, screenStream);
      }
    }

    peerConn.onicecandidate = (ev) => {
      if (ev.candidate) {
        _sendSignal('ice-candidate', { candidate: ev.candidate.toJSON ? ev.candidate.toJSON() : ev.candidate }, targetPeerId || remoteClientId);
      }
    };

    peerConn.ontrack = (ev) => {
      if (!remoteStream && typeof MediaStream !== 'undefined') remoteStream = new MediaStream();
      const bindTrackRefresh = (tr) => {
        if (!tr) return;
        tr.onunmute = () => _syncStatusDom();
        tr.onended = () => _syncStatusDom();
      };
      if (ev.streams && ev.streams[0]) {
        ev.streams[0].getTracks().forEach((tr) => {
          bindTrackRefresh(tr);
          if (!remoteStream.getTracks().some((x) => x.id === tr.id)) remoteStream.addTrack(tr);
        });
      } else if (ev.track && remoteStream) {
        bindTrackRefresh(ev.track);
        remoteStream.addTrack(ev.track);
      }
      connectionState = 'connected';
      connectionLabel = 'Connected Live';
      _syncStatusDom();
    };

    peerConn.onconnectionstatechange = () => {
      if (!peerConn) return;
      const st = peerConn.connectionState;
      if (st === 'connected') {
        connectionState = 'connected';
        connectionLabel = 'Connected Live';
      } else if (st === 'disconnected' || st === 'failed') {
        connectionState = 'waiting';
        connectionLabel = 'Reconnecting…';
      }
      _syncStatusDom();
    };

    return peerConn;
  }

  async function _renegotiateOffer() {
    if (!peerConn || !remoteClientId) return;
    try {
      const offer = await peerConn.createOffer({ offerToReceiveAudio: true, offerToReceiveVideo: true });
      await peerConn.setLocalDescription(offer);
      _sendSignal('offer', { sdp: peerConn.localDescription }, remoteClientId);
    } catch (_) {}
  }

  async function _startNegotiationWith(peer) {
    if (!peer || !peer.client_id || peer.client_id === localClientId) return;
    if (accessStatus !== 'admitted') return;
    remoteClientId = peer.client_id;
    remoteDisplayName = String(peer.display_name || peer.name || remoteDisplayName || 'Participant').trim();
    connectionLabel = `${remoteDisplayName} joined`;
    _syncStatusDom();

    const isInitiator = String(localClientId).localeCompare(String(remoteClientId)) > 0;
    const pc = _ensurePeerConn(remoteClientId);
    if (!pc || !isInitiator) return;

    try {
      const offer = await pc.createOffer({ offerToReceiveAudio: true, offerToReceiveVideo: true });
      await pc.setLocalDescription(offer);
      _sendSignal('offer', { sdp: pc.localDescription }, remoteClientId);
      _sendSignal('media-state', { mic: micEnabled, cam: camEnabled, screen: screenSharing }, remoteClientId);
    } catch (_) {}
  }

  async function _enterAdmittedCall() {
    accessStatus = 'admitted';
    connectionState = 'waiting';
    connectionLabel = 'Waiting for participant…';
    await _startLocalMedia();
    _renderBridgeOverlay();
    _sendSignal('peer-joined', { name: localDisplayName, display_name: localDisplayName });
    if (durationTimer) clearInterval(durationTimer);
    durationTimer = setInterval(_syncStatusDom, 1000);
  }

  async function _handleSignalEvent(ev) {
    if (!ev || ev.sender_client_id === localClientId) return;
    if (ev.seq && ev.seq > lastSeq) lastSeq = ev.seq;

    const sigType = ev.signal_type;
    const p = ev.payload || {};
    const senderShownName = String(p.display_name || ev.sender_name || p.sender || 'Participant').trim();

    if (sigType === 'join-request' && isHost) {
      const reqCid = p.client_id || ev.sender_client_id;
      if (reqCid && !waitingPeers.some((w) => w.client_id === reqCid)) {
        waitingPeers.push({ client_id: reqCid, name: senderShownName });
        _syncAdmitDockDom();
      }
      return;
    }

    if (sigType === 'admit-decision') {
      if (p.decision === 'admit' && accessStatus !== 'admitted') {
        await _enterAdmittedCall();
      } else if (p.decision === 'deny') {
        accessStatus = 'denied';
        _renderBridgeOverlay();
      }
      return;
    }

    if (accessStatus !== 'admitted') return;

    if (sigType === 'peer-joined') {
      await _startNegotiationWith({
        client_id: ev.sender_client_id,
        display_name: senderShownName,
        name: senderShownName
      });
      return;
    }

    if (sigType === 'peer-left' || sigType === 'leave') {
      if (ev.sender_client_id === remoteClientId) {
        _closePeerConn();
        connectionState = 'waiting';
        connectionLabel = `${senderShownName} left the room`;
        _syncStatusDom();
      }
      return;
    }

    if (sigType === 'chat') {
      _appendChatMessage({ sender: senderShownName, text: p.text || '', time: p.time || '' });
      return;
    }

    if (sigType === 'media-state') {
      if (senderShownName) remoteDisplayName = senderShownName;
      remoteMediaState = {
        mic: p.mic !== false,
        cam: Boolean(p.cam),
        screen: Boolean(p.screen)
      };
      _syncStatusDom();
      return;
    }

    if (sigType === 'session-updated') {
      if (roomSession && p.status) roomSession.status = p.status;
      if (roomSession && typeof p.notes === 'string') roomSession.mentor_notes = p.notes;
      if (typeof S.hydrateFromBackend === 'function') S.hydrateFromBackend();
      if (window.AMPRIORA_UI) window.AMPRIORA_UI.toast(`Session updated: ${p.status || 'Completed'}`);
      return;
    }

    if (sigType === 'offer' && p.sdp) {
      remoteClientId = ev.sender_client_id;
      remoteDisplayName = senderShownName || remoteDisplayName;
      const pc = _ensurePeerConn(remoteClientId);
      if (!pc) return;
      try {
        if (pc.signalingState !== 'stable') {
          const isPolite = String(localClientId).localeCompare(String(remoteClientId)) <= 0;
          if (!isPolite) return;
          await pc.setLocalDescription({ type: 'rollback' }).catch(() => {});
        }
        await pc.setRemoteDescription(new RTCSessionDescription(p.sdp));
        while (pendingIce.length) {
          const cand = pendingIce.shift();
          await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
        }
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        _sendSignal('answer', { sdp: pc.localDescription }, remoteClientId);
        _sendSignal('media-state', { mic: micEnabled, cam: camEnabled, screen: screenSharing }, remoteClientId);
        _syncStatusDom();
      } catch (_) {}
      return;
    }

    if (sigType === 'answer' && p.sdp) {
      if (senderShownName) remoteDisplayName = senderShownName;
      const pc = _ensurePeerConn(ev.sender_client_id);
      if (!pc) return;
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(p.sdp));
        while (pendingIce.length) {
          const cand = pendingIce.shift();
          await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
        }
        _syncStatusDom();
      } catch (_) {}
      return;
    }

    if (sigType === 'ice-candidate' && p.candidate) {
      if (peerConn && peerConn.remoteDescription) {
        await peerConn.addIceCandidate(new RTCIceCandidate(p.candidate)).catch(() => {});
      } else {
        pendingIce.push(p.candidate);
      }
    }
  }

  function _startPollingFallback() {
    if (pollTimer) clearInterval(pollTimer);
    pollTimer = setInterval(async () => {
      if (!activeSessionId) return;
      if (wsConn && wsConn.readyState === 1 && accessStatus === 'admitted' && !isHost) return;
      const base = _getApiBase();
      if (!base || typeof fetch !== 'function') return;
      try {
        const res = await fetch(
          `${base}/live/${encodeURIComponent(activeSessionId)}/signals?client_id=${encodeURIComponent(localClientId)}&after_seq=${lastSeq}&display_name=${encodeURIComponent(localDisplayName)}`,
          { headers: _headers() }
        );
        if (!res.ok) return;
        const data = await res.json();
        if (typeof data.latest_seq === 'number' && data.latest_seq > lastSeq) lastSeq = data.latest_seq;
        if (isHost && Array.isArray(data.waiting_peers)) {
          waitingPeers = data.waiting_peers;
          _syncAdmitDockDom();
        }
        if (!isHost && data.access_status === 'admitted' && accessStatus !== 'admitted') {
          await _enterAdmittedCall();
        } else if (!isHost && data.access_status === 'denied' && accessStatus !== 'denied') {
          accessStatus = 'denied';
          _renderBridgeOverlay();
          return;
        }
        const events = Array.isArray(data.events) ? data.events : [];
        for (const ev of events) {
          await _handleSignalEvent(ev);
        }
        if (accessStatus === 'admitted' && !remoteClientId && Array.isArray(data.peers)) {
          const other = data.peers.find((p) => p.client_id !== localClientId);
          if (other) await _startNegotiationWith(other);
        }
      } catch (_) {}
    }, 1300);
  }

  function _connectSignaling(asHostFlag = false) {
    const base = _getApiBase();
    const tok = _getToken();
    _startPollingFallback();
    if (!base || !tok || typeof WebSocket === 'undefined') return;

    const wsBase = base.replace(/^https:/i, 'wss:').replace(/^http:/i, 'ws:');
    const wsUrl = `${wsBase}/live/ws/${encodeURIComponent(activeSessionId)}?token=${encodeURIComponent(tok)}&client_id=${encodeURIComponent(localClientId)}&display_name=${encodeURIComponent(localDisplayName)}&as_host=${asHostFlag ? 1 : 0}`;
    try {
      wsConn = new WebSocket(wsUrl);
      wsConn.onmessage = async (msgEv) => {
        try {
          const msg = JSON.parse(msgEv.data || '{}');
          if (msg.waiting_peers && isHost) {
            waitingPeers = msg.waiting_peers;
            _syncAdmitDockDom();
          }
          if (msg.type === 'welcome') {
            if (typeof msg.latest_seq === 'number' && msg.latest_seq > lastSeq) lastSeq = msg.latest_seq;
            if (msg.access_status === 'admitted' && accessStatus === 'admitted' && Array.isArray(msg.peers)) {
              const other = msg.peers.find((p) => p.client_id !== localClientId);
              if (other) await _startNegotiationWith(other);
            }
          } else if (msg.type === 'signal' && msg.event) {
            await _handleSignalEvent(msg.event);
          }
        } catch (_) {}
      };
      wsConn.onclose = () => { wsConn = null; };
      wsConn.onerror = () => { wsConn = null; };
      if (pingTimer) clearInterval(pingTimer);
      pingTimer = setInterval(() => {
        if (wsConn && wsConn.readyState === 1) {
          try { wsConn.send(JSON.stringify({ signal_type: 'ping', display_name: localDisplayName })); } catch (_) {}
        }
      }, 16000);
    } catch (_) {
      wsConn = null;
    }
  }

  async function admitGuest(targetClientId, decision = 'admit') {
    if (!activeSessionId || !isHost || !targetClientId) return;
    waitingPeers = waitingPeers.filter((w) => w.client_id !== targetClientId);
    _syncAdmitDockDom();
    const base = _getApiBase();
    if (!base || typeof fetch !== 'function') return;
    try {
      const res = await fetch(`${base}/live/${encodeURIComponent(activeSessionId)}/admit`, {
        method: 'POST',
        headers: _headers(),
        body: JSON.stringify({ client_id: localClientId, target_client_id: targetClientId, decision })
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.waiting_peers)) {
          waitingPeers = data.waiting_peers;
          _syncAdmitDockDom();
        }
      }
      if (window.AMPRIORA_UI) {
        window.AMPRIORA_UI.toast(decision === 'admit' ? 'Participant admitted to the meeting!' : 'Join request denied.');
      }
    } catch (_) {}
  }

  function _renderBridgeOverlay() {
    if (typeof document === 'undefined' || !document.body) return;
    let overlay = document.getElementById('amp-bridge-overlay');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'amp-bridge-overlay';
      overlay.className = 'amp-bridge-overlay';
      document.body.appendChild(overlay);
    }

    const st = S ? S.get() : {};
    const meRole = String(st.authRole || st.currentUser?.role || 'student').toLowerCase();
    const isMentor = meRole === 'mentor' || meRole === 'admin';
    const topicTitle = roomSession?.topic || 'AMPRIORA Bridge 1-on-1 Live Meet';
    const shownMe = localDisplayName || 'Guest';

    if (accessStatus === 'waiting' || accessStatus === 'denied') {
      const denied = accessStatus === 'denied';
      overlay.innerHTML = `
        <div class="amp-bridge-waiting-screen">
          <div class="amp-bridge-joining-card">
            <div class="amp-bridge-orbit" aria-hidden="true">
              <span class="amp-bridge-ring r1"></span>
              <span class="amp-bridge-ring r2"></span>
              <div class="amp-bridge-core">${denied ? '✕' : '⏳'}</div>
            </div>
            <span class="pill ${denied ? 'pill-coral' : 'pill-accent'}" style="margin-bottom:10px;">
              ${denied ? 'Entry Declined' : 'Waiting for Host Approval'}
            </span>
            <h2 style="font-size:1.5rem; color:#ffffff; margin:0 0 8px;">
              ${denied ? 'Host Declined Join Request' : 'Asking Host to Let You In…'}
            </h2>
            <p style="font-size:0.94rem; color:#cbd5e1; margin:0 0 18px;">
              ${
                denied
                  ? 'The meeting host did not admit your request to enter this room.'
                  : `You are waiting as <strong>${esc(shownMe)}</strong>. You will enter automatically once the host clicks <strong>Admit</strong>.`
              }
            </p>
            <button type="button" class="btn btn-outline btn-sm" onclick="AMPRIORA_BRIDGE.closeBridgeRoom()" style="color:#f8fafc; border-color:rgba(255,255,255,0.35);">
              ${denied ? '← Back to AMPRIORA' : 'Cancel & Leave'}
            </button>
          </div>
        </div>
      `;
      return;
    }

    overlay.innerHTML = `
      <div class="amp-bridge-shell">
        <header class="amp-bridge-topbar">
          <div style="display:flex; align-items:center; gap:12px; flex-wrap:wrap;">
            <span class="pill pill-accent" style="font-weight:800; font-size:0.8rem;">AMPRIORA Bridge${isHost ? ' · Host' : ''}</span>
            <div>
              <div style="font-weight:800; font-size:1.05rem; color:#ffffff;">${esc(topicTitle)}</div>
              <div id="bridge-pair-names" style="font-size:0.84rem; color:#cbd5e1; font-weight:600;">${esc(shownMe)} · Waiting in Private Room</div>
            </div>
          </div>
          <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
            <span id="bridge-conn-pill" class="pill ${connectionState === 'connected' ? 'pill-emerald' : 'pill-amber'}">${esc(connectionLabel)}</span>
            <button type="button" class="btn btn-outline btn-sm" onclick="AMPRIORA_BRIDGE.copyMeetingLink()" style="color:#f8fafc; border-color:rgba(255,255,255,0.35); background:rgba(255,255,255,0.08);">📋 Copy Meeting Link</button>
            <span id="bridge-call-timer" class="mono amp-bridge-timer">${_formatElapsed((Date.now() - callStartedAt) / 1000)}</span>
            <button type="button" class="btn btn-outline btn-sm" onclick="AMPRIORA_BRIDGE.reconnectCall()" style="color:#f8fafc; border-color:rgba(255,255,255,0.35); background:rgba(255,255,255,0.08);">↻ Reconnect</button>
            <button type="button" class="btn btn-sm amp-bridge-leave-top" onclick="AMPRIORA_BRIDGE.closeBridgeRoom()">Leave Call</button>
          </div>
        </header>

        <div id="bridge-admit-dock" class="amp-bridge-admit-dock" style="display:none;"></div>

        ${
          screenSharing
            ? `<div class="amp-bridge-screen-banner ${screenShareSurface === 'monitor' ? 'is-warn' : ''}">
                <span>${
                  screenShareSurface === 'monitor'
                    ? '⚠ You shared Entire Screen — if the call tab is open on the same monitor, it will mirror infinitely. Switch to a Window or Tab instead.'
                    : '🖥 You are presenting your screen cleanly — remote viewers see your shared window without mirror loops.'
                }</span>
                <div style="display:flex; gap:8px; flex-wrap:wrap;">
                  <button type="button" class="btn btn-outline btn-sm" onclick="AMPRIORA_BRIDGE.switchScreenShareSource()" style="color:#f8fafc; border-color:rgba(255,255,255,0.45); background:rgba(15,23,42,0.5);">🔄 Switch Window / Tab</button>
                  <button type="button" class="btn btn-sm" onclick="AMPRIORA_BRIDGE.toggleScreenShare()" style="background:#dc2626; color:#fff; border:none;">Stop Presenting</button>
                </div>
              </div>`
            : ''
        }

        ${mediaNotice ? `<div class="amp-bridge-notice">${esc(mediaNotice)}</div>` : ''}

        <audio id="bridge-remote-audio" autoplay playsinline style="position:absolute; width:0; height:0; opacity:0; pointer-events:none;"></audio>

        <div class="amp-bridge-main ${sideOpen ? 'with-side' : ''}">
          <div class="amp-bridge-stage-wrap">
            <div id="bridge-remote-stage" class="amp-bridge-remote-stage">
              <video id="bridge-remote-video" autoplay muted playsinline></video>
              <button type="button" id="bridge-mirror-toggle" class="amp-bridge-mirror-btn" onclick="AMPRIORA_BRIDGE.toggleMirrorPreview()" style="display:${remoteMediaState.screen || hideMirrorStage ? 'inline-flex' : 'none'};">
                ${hideMirrorStage ? '👁 Show Shared Screen' : '🙈 Hide Mirror Preview'}
              </button>
              <div class="amp-bridge-avatar-fallback">
                <div id="bridge-remote-avatar" class="amp-bridge-avatar-circle">${esc((remoteDisplayName || 'AB').slice(0, 2).toUpperCase())}</div>
                <div id="bridge-remote-name" style="font-weight:800; font-size:1.25rem; color:#ffffff; margin-top:12px;">${esc(remoteDisplayName || 'Waiting for participant to join…')}</div>
                <div style="font-size:0.88rem; color:#cbd5e1; margin-top:6px;">
                  ${isHost ? 'Share your AMPRIORA Bridge link — guests will appear here for you to Admit.' : 'Waiting for participant video stream…'}
                </div>
              </div>
              <div class="amp-bridge-local-pip ${screenSharing ? 'is-presenting' : camEnabled ? 'has-video' : ''}">
                <video id="bridge-local-video" autoplay muted playsinline></video>
                <div class="amp-bridge-local-fallback">${screenSharing ? '🖥 Presenting' : esc(shownMe.slice(0, 2).toUpperCase())}</div>
                <span class="amp-bridge-pip-tag">${esc(shownMe)} (You)</span>
              </div>
            </div>

            <div class="amp-bridge-controls">
              <button type="button" class="amp-bridge-ctrl ${micEnabled ? '' : 'is-off'}" onclick="AMPRIORA_BRIDGE.toggleMic()">
                ${micEnabled ? '🎙 Mic On' : '🔇 Mic Muted'}
              </button>
              <button type="button" class="amp-bridge-ctrl ${camEnabled ? '' : 'is-off'}" onclick="AMPRIORA_BRIDGE.toggleCam()">
                ${camEnabled ? '📹 Cam On' : '📷 Cam Off'}
              </button>
              <button type="button" class="amp-bridge-ctrl ${screenSharing ? 'is-sharing' : ''}" onclick="AMPRIORA_BRIDGE.toggleScreenShare()">
                ${screenSharing ? '🖥 Stop Share' : '🖥 Share Screen'}
              </button>
              <button type="button" class="amp-bridge-ctrl" onclick="AMPRIORA_BRIDGE.toggleSidePanel()">
                💬 Chat <span id="bridge-chat-unread" class="amp-bridge-unread" style="display:${unreadChat > 0 ? 'inline-flex' : 'none'};">${unreadChat || ''}</span>
              </button>
              <button type="button" class="amp-bridge-ctrl is-danger" onclick="AMPRIORA_BRIDGE.closeBridgeRoom()">
                ✕ End Call
              </button>
            </div>
          </div>

          ${
            sideOpen
              ? `
            <aside class="amp-bridge-side">
              <div class="amp-bridge-side-head">
                <strong style="color:#ffffff;">Live Chat</strong>
                <button type="button" class="btn btn-ghost btn-sm" onclick="AMPRIORA_BRIDGE.toggleSidePanel()" style="color:#e2e8f0;">Hide</button>
              </div>
              <div id="bridge-chat-feed" class="amp-bridge-chat-feed"></div>
              <form id="bridge-chat-form" class="amp-bridge-chat-form">
                <input class="input" id="bridge-chat-input" placeholder="Type a message or link…" autocomplete="off" />
                <button type="submit" class="btn btn-primary btn-sm">Send</button>
              </form>
              ${
                isMentor && activeSessionId && !activeSessionId.startsWith('bridge-')
                  ? `
                <div class="amp-bridge-mentor-box">
                  <div style="font-size:0.8rem; font-weight:700; color:#ffffff; margin-bottom:6px;">Session Feedback (Optional)</div>
                  <textarea class="textarea" id="bridge-mentor-notes" rows="2" placeholder="Feedback summary for student…">${esc(roomSession?.mentor_notes || '')}</textarea>
                  <button type="button" class="btn btn-lime btn-sm" style="width:100%; margin-top:8px;" onclick="AMPRIORA_BRIDGE.saveMentorNoteAndComplete()">Save &amp; Complete ✓</button>
                </div>
              `
                  : ''
              }
            </aside>
          `
              : ''
          }
        </div>
      </div>
    `;

    const chatForm = document.getElementById('bridge-chat-form');
    if (chatForm) {
      chatForm.onsubmit = (e) => {
        e.preventDefault();
        sendChatMessage();
      };
    }
    _renderChatFeedDom();
    _syncStatusDom();
  }

  function _showJoiningVeil(nameLabel) {
    if (typeof document === 'undefined' || !document.body) return;
    document.getElementById('amp-bridge-joining-veil')?.remove?.();
    const veil = document.createElement('div');
    veil.id = 'amp-bridge-joining-veil';
    veil.className = 'amp-bridge-joining-veil';
    veil.innerHTML = `
      <div class="amp-bridge-joining-card">
        <div class="amp-bridge-orbit" aria-hidden="true">
          <span class="amp-bridge-ring r1"></span>
          <span class="amp-bridge-ring r2"></span>
          <span class="amp-bridge-ring r3"></span>
          <div class="amp-bridge-core">🎥</div>
        </div>
        <span class="pill pill-accent" style="margin-bottom:10px;">AMPRIORA Bridge</span>
        <h2 style="font-size:1.55rem; color:#ffffff; margin:0 0 8px;">Joining Meeting as ${esc(nameLabel)}…</h2>
        <p style="font-size:0.94rem; color:#cbd5e1; margin:0 0 18px;">Connecting your audio, video, and live 1-on-1 room…</p>
        <div class="amp-bridge-joining-bar">
          <div class="amp-bridge-joining-sweep"></div>
        </div>
      </div>
    `;
    document.body.appendChild(veil);
  }

  async function openBridgeRoom(sessionId, roleHint = '', displayNameOverride = '') {
    if (!sessionId) return;
    closeBridgeRoom(true);

    activeSessionId = String(sessionId);
    const st = S ? S.get() : {};
    const uid = st.currentUser?.id || roleHint || 'user';
    const fallbackName = lobbyDisplayName || st.currentUser?.name || st.profile?.name || st.mentorProfile?.name || st.recruiterProfile?.name || st.adminProfile?.name || 'Participant';
    localDisplayName = String(displayNameOverride || fallbackName).trim() || 'Participant';
    localClientId = `${uid}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    remoteClientId = '';
    remoteDisplayName = '';
    callStartedAt = Date.now();
    lastSeq = 0;
    chatMessages = [];
    unreadChat = 0;
    sideOpen = true;
    waitingPeers = [];
    knockSent = false;

    const asHostFlag = _isOwnHostRoom(activeSessionId) && !lobbyIsInvitedRoom && !invitedGuestRooms.has(activeSessionId);
    isHost = asHostFlag || !activeSessionId.startsWith('bridge-') && (st.authRole === 'mentor' || st.authRole === 'admin');
    accessStatus = isHost ? 'admitted' : 'waiting';
    connectionState = 'waiting';
    connectionLabel = isHost ? 'Waiting for participant…' : 'Requesting Host Admission…';

    const localSessionMatch = (st.mentorData?.sessions || []).find((s) => s.id === activeSessionId)
      || (st.studentSessions || []).find((s) => s.id === activeSessionId);
    roomSession = {
      id: activeSessionId,
      topic: localSessionMatch?.topic || 'AMPRIORA Bridge 1-on-1 Live Meet',
      mentor_notes: localSessionMatch?.notes || '',
      status: localSessionMatch?.status || 'Confirmed'
    };

    _renderBridgeOverlay();

    const base = _getApiBase();
    if (base && typeof fetch === 'function') {
      try {
        const res = await fetch(
          `${base}/live/${encodeURIComponent(activeSessionId)}/config?client_id=${encodeURIComponent(localClientId)}&as_host=${asHostFlag ? 1 : 0}`,
          { headers: _headers() }
        );
        if (res.status === 403 || res.status === 404) {
          const errData = await res.json().catch(() => ({}));
          accessStatus = 'denied';
          connectionState = 'error';
          connectionLabel = errData.detail || 'Access denied for this room.';
          _renderBridgeOverlay();
          return;
        }
        if (res.ok) {
          const cfg = await res.json();
          if (cfg.session) roomSession = cfg.session;
          if (Array.isArray(cfg.ice_servers) && cfg.ice_servers.length) iceServers = cfg.ice_servers;
          if (typeof cfg.latest_seq === 'number') lastSeq = cfg.latest_seq;
          isHost = Boolean(cfg.is_host);
          accessStatus = cfg.access_status || (isHost ? 'admitted' : 'waiting');
          if (isHost && Array.isArray(cfg.waiting_peers)) waitingPeers = cfg.waiting_peers;
        }
      } catch (_) {}
    }

    _connectSignaling(isHost);

    if (isHost || accessStatus === 'admitted') {
      await _enterAdmittedCall();
    } else {
      _renderBridgeOverlay();
      if (base && typeof fetch === 'function' && !knockSent) {
        knockSent = true;
        try {
          await fetch(`${base}/live/${encodeURIComponent(activeSessionId)}/knock`, {
            method: 'POST',
            headers: _headers(),
            body: JSON.stringify({ client_id: localClientId, display_name: localDisplayName })
          });
        } catch (_) {}
      }
    }
  }

  function closeBridgeRoom(silent = false) {
    const prevRoomId = activeSessionId;
    if (prevRoomId && !silent) {
      _sendSignal('leave', { display_name: localDisplayName });
    }
    if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
    if (pingTimer) { clearInterval(pingTimer); pingTimer = null; }
    if (durationTimer) { clearInterval(durationTimer); durationTimer = null; }
    if (joinAnimTimer) { clearTimeout(joinAnimTimer); joinAnimTimer = null; }
    isJoiningTransition = false;
    if (wsConn) {
      try { wsConn.close(); } catch (_) {}
      wsConn = null;
    }
    _closePeerConn();
    _stopStream(screenStream);
    screenStream = null;
    screenSharing = false;
    screenShareSurface = '';
    hideMirrorStage = false;
    _stopStream(localStream);
    localStream = null;
    activeSessionId = '';
    remoteClientId = '';
    waitingPeers = [];

    if (!silent) {
      dashboardCopiedHostRoom = '';
      if (prevRoomId) {
        // Keep exact same room ready to rejoin on repeated attempts instead of generating a new meeting
        lastClosedRoom = prevRoomId;
        lobbySelectedRoom = prevRoomId;
        lobbyIsInvitedRoom = !_isOwnHostRoom(prevRoomId) || invitedGuestRooms.has(prevRoomId);
        lobbyInitialized = true;
        lobbyPhase = 3;
      } else {
        lobbyInitialized = false;
        lobbySelectedRoom = '';
        lobbyIsInvitedRoom = false;
      }
    }

    if (typeof document !== 'undefined') {
      document.getElementById('amp-bridge-joining-veil')?.remove?.();
      document.getElementById('amp-bridge-overlay')?.remove?.();
    }

    if (!silent && S && S.get().currentView === 'bridge' && window.AMPRIORA_UI) {
      window.AMPRIORA_UI.render();
    }
  }

  function _unlockRemoteAudio() {
    if (typeof document === 'undefined') return;
    const ra = document.getElementById('bridge-remote-audio');
    if (ra && remoteStream && typeof ra.play === 'function') {
      ra.muted = false;
      ra.volume = 1;
      ra.play().catch(() => {});
    }
  }

  async function toggleMic() {
    _unlockRemoteAudio();
    const liveAudioTracks = localStream ? localStream.getAudioTracks().filter((tr) => tr.readyState === 'live') : [];
    if (!liveAudioTracks.length) {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
        if (window.AMPRIORA_UI) window.AMPRIORA_UI.toast('Microphone is unavailable in this browser.');
        return;
      }
      try {
        const audioOnly = await navigator.mediaDevices.getUserMedia({ audio: AUDIO_CONSTRAINTS, video: false });
        const newTrack = audioOnly.getAudioTracks()[0];
        if (!newTrack) {
          if (window.AMPRIORA_UI) window.AMPRIORA_UI.toast('No microphone detected on this device.');
          return;
        }
        if (!localStream && typeof MediaStream !== 'undefined') localStream = new MediaStream();
        if (localStream) localStream.addTrack(newTrack);
        micEnabled = true;
        newTrack.enabled = true;
        mediaNotice = '';
        if (peerConn) {
          const audioSender = _findSenderByKind('audio');
          if (audioSender) {
            await audioSender.replaceTrack(newTrack).catch(() => {});
          } else {
            peerConn.addTrack(newTrack, localStream || audioOnly);
            await _renegotiateOffer();
          }
        }
        _sendSignal('media-state', { mic: micEnabled, cam: camEnabled, screen: screenSharing });
        _renderBridgeOverlay();
        return;
      } catch (_) {
        if (window.AMPRIORA_UI) window.AMPRIORA_UI.toast('Please allow microphone permission in your browser to speak.');
        return;
      }
    }
    micEnabled = !micEnabled;
    liveAudioTracks.forEach((tr) => { tr.enabled = micEnabled; });
    _sendSignal('media-state', { mic: micEnabled, cam: camEnabled, screen: screenSharing });
    _renderBridgeOverlay();
  }

  async function toggleCam() {
    _unlockRemoteAudio();
    const liveVideoTracks = localStream ? localStream.getVideoTracks().filter((tr) => tr.readyState === 'live') : [];
    if (!liveVideoTracks.length) {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
        if (window.AMPRIORA_UI) window.AMPRIORA_UI.toast('Camera is unavailable in this browser.');
        return;
      }
      try {
        const camOnly = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false
        });
        const newCam = camOnly.getVideoTracks()[0];
        if (!newCam) return;
        if (!localStream && typeof MediaStream !== 'undefined') localStream = new MediaStream();
        if (localStream) localStream.addTrack(newCam);
        camEnabled = true;
        newCam.enabled = true;
        if (peerConn && !screenSharing) {
          const videoSender = _findSenderByKind('video');
          if (videoSender) {
            await videoSender.replaceTrack(newCam).catch(() => {});
          } else {
            peerConn.addTrack(newCam, localStream || camOnly);
            await _renegotiateOffer();
          }
        }
        _sendSignal('media-state', { mic: micEnabled, cam: camEnabled, screen: screenSharing });
        _renderBridgeOverlay();
        return;
      } catch (_) {
        if (window.AMPRIORA_UI) window.AMPRIORA_UI.toast('Please allow camera permission in your browser.');
        return;
      }
    }
    camEnabled = !camEnabled;
    liveVideoTracks.forEach((tr) => { tr.enabled = camEnabled; });
    _sendSignal('media-state', { mic: micEnabled, cam: camEnabled, screen: screenSharing });
    _renderBridgeOverlay();
  }

  async function _startScreenCapture() {
    const stream = await navigator.mediaDevices.getDisplayMedia({
      video: { cursor: 'always', displaySurface: 'window' },
      audio: false,
      preferCurrentTab: false,
      selfBrowserSurface: 'exclude',
      surfaceSwitching: 'include',
      monitorTypeSurfaces: 'include'
    });
    const sTrack = stream.getVideoTracks()[0];
    if (!sTrack) {
      _stopStream(stream);
      return null;
    }
    const surface = typeof sTrack.getSettings === 'function' ? (sTrack.getSettings().displaySurface || '') : '';
    return { stream, track: sTrack, surface };
  }

  async function _applyScreenTrack(captured) {
    _stopStream(screenStream);
    screenStream = captured.stream;
    screenSharing = true;
    screenShareSurface = captured.surface || '';
    captured.track.onended = () => {
      if (screenSharing && screenStream === captured.stream) toggleScreenShare();
    };
    if (peerConn) {
      const sender = _findSenderByKind('video');
      if (sender) {
        await sender.replaceTrack(captured.track).catch(() => {});
      } else {
        peerConn.addTrack(captured.track, screenStream);
        await _renegotiateOffer();
      }
    }
    _sendSignal('media-state', { mic: micEnabled, cam: camEnabled, screen: true, screenSurface: screenShareSurface });
    if (screenShareSurface === 'monitor' && window.AMPRIORA_UI) {
      window.AMPRIORA_UI.toast('Tip: Choose a Window or Browser Tab instead of Entire Screen to avoid mirror loops.');
    }
    _renderBridgeOverlay();
  }

  async function switchScreenShareSource() {
    _unlockRemoteAudio();
    if (typeof navigator === 'undefined' || !navigator.mediaDevices || typeof navigator.mediaDevices.getDisplayMedia !== 'function') return;
    try {
      const captured = await _startScreenCapture();
      if (captured) await _applyScreenTrack(captured);
    } catch (_) {}
  }

  async function toggleScreenShare() {
    _unlockRemoteAudio();
    if (screenSharing) {
      _stopStream(screenStream);
      screenStream = null;
      screenSharing = false;
      screenShareSurface = '';
      const camTrack = camEnabled && localStream ? localStream.getVideoTracks().find((t) => t.readyState === 'live') || null : null;
      if (peerConn) {
        const sender = _findSenderByKind('video');
        if (sender) await sender.replaceTrack(camTrack).catch(() => {});
      }
      _sendSignal('media-state', { mic: micEnabled, cam: camEnabled, screen: false });
      _renderBridgeOverlay();
      return;
    }

    if (typeof navigator === 'undefined' || !navigator.mediaDevices || typeof navigator.mediaDevices.getDisplayMedia !== 'function') {
      if (window.AMPRIORA_UI) window.AMPRIORA_UI.toast('Screen sharing is not supported in this browser.');
      return;
    }

    try {
      const captured = await _startScreenCapture();
      if (!captured) return;
      await _applyScreenTrack(captured);
    } catch (_) {
      screenSharing = false;
      screenShareSurface = '';
      _stopStream(screenStream);
      screenStream = null;
    }
  }

  function toggleMirrorPreview() {
    hideMirrorStage = !hideMirrorStage;
    _renderBridgeOverlay();
  }

  function toggleSidePanel() {
    sideOpen = !sideOpen;
    if (sideOpen) unreadChat = 0;
    _renderBridgeOverlay();
  }

  function sendChatMessage() {
    if (typeof document === 'undefined') return;
    const inp = document.getElementById('bridge-chat-input');
    const txt = inp ? inp.value.trim() : '';
    if (!txt) return;
    inp.value = '';
    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const shownSender = localDisplayName || 'Participant';
    _appendChatMessage({ sender: shownSender, text: txt, time: timeStr });
    _sendSignal('chat', { sender: shownSender, display_name: shownSender, text: txt, time: timeStr });
  }

  function reconnectCall() {
    if (!activeSessionId) return;
    _closePeerConn();
    connectionState = 'waiting';
    connectionLabel = 'Reconnecting AMPRIORA Bridge…';
    _syncStatusDom();
    _sendSignal('peer-joined', { name: localDisplayName, display_name: localDisplayName });
  }

  function _clearLobbyTimers() {
    if (lobbyTimer1) { clearTimeout(lobbyTimer1); lobbyTimer1 = null; }
    if (lobbyTimer2) { clearTimeout(lobbyTimer2); lobbyTimer2 = null; }
    if (lobbyTimer3) { clearTimeout(lobbyTimer3); lobbyTimer3 = null; }
  }

  function startLobbySequence(forceRestart = true, explicitRoomId = '') {
    if (!forceRestart && lobbyInitialized) return;
    _clearLobbyTimers();
    lobbyInitialized = true;
    lobbyPhase = 0;

    const cleanExplicit = String(explicitRoomId || '').trim();
    const pendingLink = _peekPendingLinkRoom();
    if (cleanExplicit) {
      lobbySelectedRoom = cleanExplicit;
      lobbyIsInvitedRoom = !_isOwnHostRoom(cleanExplicit) || invitedGuestRooms.has(cleanExplicit);
      dashboardCopiedHostRoom = '';
      lastClosedRoom = '';
    } else if (pendingLink) {
      lobbySelectedRoom = pendingLink;
      lobbyIsInvitedRoom = !_isOwnHostRoom(pendingLink) || invitedGuestRooms.has(pendingLink);
      dashboardCopiedHostRoom = '';
      lastClosedRoom = '';
    } else if (dashboardCopiedHostRoom && _isOwnHostRoom(dashboardCopiedHostRoom)) {
      lobbySelectedRoom = dashboardCopiedHostRoom;
      lobbyIsInvitedRoom = false;
      dashboardCopiedHostRoom = '';
      lastClosedRoom = '';
    } else {
      // Every new meeting click generates a brand-new unique URL & sets user as Host
      lastClosedRoom = '';
      lobbySelectedRoom = _generateFreshRoomId();
      lobbyIsInvitedRoom = false;
    }

    const syncLobbyDom = () => {
      if (S && S.get().currentView === 'bridge' && window.AMPRIORA_UI) {
        window.AMPRIORA_UI.render();
      }
    };
    lobbyTimer1 = setTimeout(() => { lobbyPhase = 1; syncLobbyDom(); }, 650);
    lobbyTimer2 = setTimeout(() => { lobbyPhase = 2; syncLobbyDom(); }, 1350);
    lobbyTimer3 = setTimeout(() => { lobbyPhase = 3; syncLobbyDom(); }, 2050);
  }

  function openBridgeLobbyWithRoom(roomId) {
    startLobbySequence(true, roomId);
    if (S && typeof S.setView === 'function') S.setView('bridge');
  }

  function startFreshMeetingLink() {
    _clearPendingLinkRoom();
    dashboardCopiedHostRoom = '';
    lastClosedRoom = '';
    lobbySelectedRoom = _generateFreshRoomId();
    invitedGuestRooms.delete(lobbySelectedRoom);
    lobbyIsInvitedRoom = false;
    lobbyInitialized = true;
    lobbyPhase = 3;
    _reserveHostOnBackend(lobbySelectedRoom);
    window.AMPRIORA_UI?.render();
    return copyMeetingLink(lobbySelectedRoom);
  }

  function renderBridgeView() {
    if (!lobbyInitialized) startLobbySequence(true);
    const pendingFromUrl = _peekPendingLinkRoom();
    if (pendingFromUrl) {
      lobbySelectedRoom = pendingFromUrl;
      lobbyIsInvitedRoom = !_isOwnHostRoom(pendingFromUrl) || invitedGuestRooms.has(pendingFromUrl);
    }
    if (!lobbySelectedRoom) {
      lobbySelectedRoom = _generateFreshRoomId();
      lobbyIsInvitedRoom = false;
    }

    const st = S ? S.get() : {};
    const defaultInputName = lobbyDisplayName || st.currentUser?.name || st.profile?.name || st.mentorProfile?.name || st.recruiterProfile?.name || st.adminProfile?.name || '';
    const isHostStartingNew = !lobbyIsInvitedRoom && _isOwnHostRoom(lobbySelectedRoom) && !invitedGuestRooms.has(lobbySelectedRoom);
    const isRejoiningSame = Boolean(lastClosedRoom && lobbySelectedRoom === lastClosedRoom);

    const phaseMeta = [
      { title: 'Opening AMPRIORA Bridge…', sub: isHostStartingNew ? 'Creating a fresh private 1-on-1 meeting room' : 'Loading your invited meeting room', pct: 32 },
      { title: 'Checking Audio & Video…', sub: 'Getting camera, microphone & screen share ready', pct: 68 },
      { title: 'Securing Bridge Room…', sub: 'Enabling Host Admit protection', pct: 94 },
      {
        title: isRejoiningSame
          ? (isHostStartingNew ? 'Ready to Rejoin Your Meeting' : 'Ready to Rejoin Invited Meeting')
          : (isHostStartingNew ? 'Your New Meeting Is Ready' : 'Ready to Join Invited Meeting'),
        sub: isHostStartingNew
          ? 'Enter your name, copy your invite link if needed, and click Join Now.'
          : 'Enter your name and click Join Now — the host will admit you.',
        pct: 100
      }
    ][Math.min(3, Math.max(0, lobbyPhase))];

    const isReady = lobbyPhase >= 3;

    return `
      <div class="view-header">
        <div>
          <span class="pill pill-accent">1-on-1 Video Platform</span>
          <h1 style="margin-top:8px;">AMPRIORA Bridge</h1>
          <p style="color:var(--ink); opacity:0.86;">Private video meetings with Host Admit security &amp; crisp screen sharing for everyone.</p>
        </div>
      </div>

      <div class="card amp-bridge-lobby-card">
        <div class="amp-bridge-lobby-hero ${isReady ? 'is-ready' : ''}">
          <div class="amp-bridge-orbit" aria-hidden="true">
            <span class="amp-bridge-ring r1"></span>
            <span class="amp-bridge-ring r2"></span>
            <span class="amp-bridge-ring r3"></span>
            <div class="amp-bridge-core">${isReady ? '✓' : '🎥'}</div>
          </div>

          <span class="pill ${isReady ? 'pill-emerald' : 'pill-accent'}" style="margin-bottom:8px; font-weight:700;">
            ${isReady ? (isHostStartingNew ? 'Host · Ready to Start' : 'Invited Guest · Ready') : 'Preparing Room…'}
          </span>
          <h2 style="font-size:1.55rem; margin:0; color:var(--ink);">${esc(phaseMeta.title)}</h2>
          <p style="font-size:0.94rem; color:var(--ink-muted); max-width:52ch; margin:6px auto 16px;">${esc(phaseMeta.sub)}</p>

          <div class="amp-bridge-lobby-progress" aria-label="Lobby readiness">
            <div class="amp-bridge-lobby-fill" style="width:${phaseMeta.pct}%;"></div>
          </div>
        </div>

        ${
          isReady
            ? `
          <div class="amp-bridge-lobby-ready-panel">
            <div class="amp-bridge-lobby-step-box" style="max-width:560px; margin:0 auto; text-align:left;">
              <label class="field-label" for="bridge-join-name" style="font-size:0.9rem; font-weight:800; color:var(--ink);">
                Enter Your Name (Shown in Meeting)
              </label>
              <input class="input amp-bridge-name-input" id="bridge-join-name"
                value="${esc(defaultInputName)}"
                placeholder="Type your name here…"
                oninput="AMPRIORA_BRIDGE.setLobbyDisplayName(this.value)"
                required />
              <div style="font-size:0.8rem; color:var(--ink-muted); margin-top:6px;">
                Only this name will be visible to the host and other participants.
              </div>

              <div style="margin-top:14px; padding-top:12px; border-top:1px solid var(--border); display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap;">
                <span style="font-size:0.82rem; color:var(--ink-muted);">
                  ${isHostStartingNew ? 'Fresh meeting link ready to share' : 'Invited to an active meeting'}
                </span>
                <div style="display:flex; gap:8px; flex-wrap:wrap;">
                  ${isHostStartingNew ? `<button type="button" class="btn btn-outline btn-sm" onclick="AMPRIORA_BRIDGE.copyMeetingLink('${esc(lobbySelectedRoom)}')">📋 Copy Invite Link</button>` : ''}
                  <button type="button" class="btn btn-ghost btn-sm" onclick="AMPRIORA_BRIDGE.startFreshMeetingLink()">✨ ${isHostStartingNew ? 'New Link' : 'Start My Own Meeting'}</button>
                </div>
              </div>

              <form onsubmit="event.preventDefault(); AMPRIORA_BRIDGE.joinByPastedLink('bridge-paste-link');" style="margin-top:12px; padding-top:12px; border-top:1px solid var(--border); display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
                <input class="input" id="bridge-paste-link" style="flex:1; min-width:180px; padding:8px 12px; font-size:0.84rem;" placeholder="Paste any AMPRIORA Bridge link here…" autocomplete="off" />
                <button type="submit" class="btn btn-outline btn-sm">Join Pasted Link →</button>
              </form>
            </div>

            <div class="amp-bridge-lobby-footer" style="max-width:560px; margin:16px auto 0;">
              <div style="display:flex; gap:8px; flex-wrap:wrap;">
                <button type="button" class="btn btn-sm ${lobbyPreMic ? 'btn-outline' : 'btn-ghost'}" onclick="AMPRIORA_BRIDGE.toggleLobbyMic()">
                  ${lobbyPreMic ? '🎙 Mic: On' : '🔇 Mic: Muted'}
                </button>
                <button type="button" class="btn btn-sm ${lobbyPreCam ? 'btn-outline' : 'btn-ghost'}" onclick="AMPRIORA_BRIDGE.toggleLobbyCam()">
                  ${lobbyPreCam ? '📹 Camera: On' : '📷 Camera: Off'}
                </button>
              </div>
              <button type="button" id="bridge-join-now-btn" class="btn btn-primary amp-bridge-join-pop" onclick="AMPRIORA_BRIDGE.joinFromLobby()">
                🎥 Join Now →
              </button>
            </div>
          </div>
        `
            : `<div style="margin-top:12px; font-size:0.86rem; color:var(--ink-muted);">Please wait a second while AMPRIORA Bridge prepares your meeting room…</div>`
        }
      </div>
    `;
  }

  function setLobbyDisplayName(val) {
    lobbyDisplayName = String(val || '');
  }

  function toggleLobbyMic() {
    lobbyPreMic = !lobbyPreMic;
    window.AMPRIORA_UI?.render();
  }

  function toggleLobbyCam() {
    lobbyPreCam = !lobbyPreCam;
    window.AMPRIORA_UI?.render();
  }

  function joinFromLobby() {
    if (isJoiningTransition) return;
    const st = S ? S.get() : {};
    const role = String(st.authRole || st.currentUser?.role || 'student').toLowerCase();
    const nameEl = typeof document !== 'undefined' ? document.getElementById('bridge-join-name') : null;
    const typedName = (nameEl && nameEl.value ? nameEl.value.trim() : '') || lobbyDisplayName.trim();
    const fallbackName = typedName || st.currentUser?.name || st.profile?.name || '';
    if (!fallbackName) {
      if (window.AMPRIORA_UI) window.AMPRIORA_UI.toast('Please enter your name before joining the meeting.');
      nameEl?.focus?.();
      return;
    }
    lobbyDisplayName = fallbackName;
    const targetRoom = lobbySelectedRoom || _generateFreshRoomId();
    _clearPendingLinkRoom();

    micEnabled = lobbyPreMic;
    camEnabled = lobbyPreCam;
    isJoiningTransition = true;
    _showJoiningVeil(fallbackName);

    joinAnimTimer = setTimeout(() => {
      isJoiningTransition = false;
      if (typeof document !== 'undefined') {
        document.getElementById('amp-bridge-joining-veil')?.remove?.();
      }
      openBridgeRoom(targetRoom, role, fallbackName);
    }, 1350);
  }

  function saveMentorNoteAndComplete() {
    if (!activeSessionId || !S) return;
    const notesEl = typeof document !== 'undefined' ? document.getElementById('bridge-mentor-notes') : null;
    const notes = notesEl ? notesEl.value.trim() : '';
    S.toggleMentorSession(activeSessionId, notes, 'complete');
    if (roomSession) {
      roomSession.mentor_notes = notes;
      roomSession.status = 'Completed';
    }
    _sendSignal('session-updated', { status: 'Completed', notes });
    if (window.AMPRIORA_UI) window.AMPRIORA_UI.toast('Session note saved & marked Completed!');
  }

  return {
    openBridgeRoom,
    openBridgeLobbyWithRoom,
    closeBridgeRoom,
    renderBridgeView,
    startLobbySequence,
    startFreshMeetingLink,
    buildMeetingLink,
    copyMeetingLink,
    copyRoomCode: copyMeetingLink,
    copyNewDashboardLink,
    startOrJoinFromDashboard,
    joinByPastedLink,
    renderDashboardBridgeBar,
    sendMeetingLinkToStudent,
    admitGuest,
    setLobbyDisplayName,
    toggleLobbyMic,
    toggleLobbyCam,
    joinFromLobby,
    toggleMic,
    toggleCam,
    toggleScreenShare,
    switchScreenShareSource,
    toggleMirrorPreview,
    toggleSidePanel,
    sendChatMessage,
    reconnectCall,
    saveMentorNoteAndComplete,
    getRoomState: () => ({
      activeSessionId,
      localClientId,
      remoteClientId,
      localDisplayName,
      remoteDisplayName,
      isHost,
      accessStatus,
      waitingPeers: waitingPeers.slice(),
      micEnabled,
      camEnabled,
      screenSharing,
      sideOpen,
      screenShareSurface,
      hideMirrorStage,
      connectionState,
      chatMessages: chatMessages.slice()
    })
  };
})();
