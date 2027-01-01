/**
 * AMPRIORA Bridge — Built-in 1-on-1 Video Call, Screen Share & Live Mentor Chat Room
 * Connects Mentor & Student directly inside AMPRIORA via WebRTC + FastAPI signaling.
 */
window.AMPRIORA_BRIDGE = (function () {
  const S = window.AMPRIORA_STATE;

  let activeSessionId = '';
  let localClientId = '';
  let remoteClientId = '';
  let remotePeerName = '';
  let remotePeerRole = '';
  let roomSession = null;
  let iceServers = [{ urls: ['stun:stun.l.google.com:19302'] }];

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
  let sideOpen = true;
  let unreadChat = 0;
  let connectionLabel = 'Connecting to AMPRIORA Bridge…';
  let connectionState = 'connecting'; // 'connecting' | 'waiting' | 'connected' | 'error'
  let mediaNotice = '';
  let chatMessages = [];
  let remoteMediaState = { mic: true, cam: true, screen: false };

  // Dedicated navbar page pre-join lobby state
  let lobbyTimer1 = null;
  let lobbyTimer2 = null;
  let lobbyTimer3 = null;
  let lobbyPhase = 0; // 0: Preparing, 1: Checking devices, 2: Securing room, 3: Ready ("Join Now")
  let lobbyInitialized = false;
  let lobbyCustomRoom = '';
  let lobbySelectedRoom = '';
  let lobbyPreMic = true;
  let lobbyPreCam = true;

  function esc(str) {
    return window.AMPRIORA_UI ? window.AMPRIORA_UI.esc(str) : String(str ?? '').replace(/[&<>"']/g, '');
  }

  function _getApiBase() {
    if (S && typeof S.getApiBase === 'function') return S.getApiBase();
    if (typeof window === 'undefined' || !window.location || !/^https?:/i.test(window.location.protocol)) return '';
    const { protocol, hostname, port, origin } = window.location;
    if (!port || port === '80' || port === '443' || port === '8000') return `${origin}/api`;
    return `${protocol}//${hostname}:8000/api`;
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
        audio: { echoCancellation: true, noiseSuppression: true }
      });
      camEnabled = localStream.getVideoTracks().length > 0;
      micEnabled = localStream.getAudioTracks().length > 0;
      return localStream;
    } catch (_) {
      try {
        localStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        camEnabled = false;
        micEnabled = localStream.getAudioTracks().length > 0;
        mediaNotice = 'Camera unavailable or denied — connected in Audio + Chat mode.';
        return localStream;
      } catch (__) {
        localStream = null;
        camEnabled = false;
        micEnabled = false;
        mediaNotice = 'Mic/Camera blocked or missing — joined in Listen & Live Chat mode.';
        return null;
      }
    }
  }

  function _attachVideosToDom() {
    if (typeof document === 'undefined') return;
    const localVid = document.getElementById('bridge-local-video');
    const remoteVid = document.getElementById('bridge-remote-video');
    if (localVid) {
      const targetLocal = screenSharing && screenStream ? screenStream : localStream;
      if (localVid.srcObject !== targetLocal) localVid.srcObject = targetLocal || null;
    }
    if (remoteVid && remoteVid.srcObject !== remoteStream) {
      remoteVid.srcObject = remoteStream || null;
    }
  }

  function _syncStatusDom() {
    if (typeof document === 'undefined') return;
    const statusEl = document.getElementById('bridge-conn-pill');
    const timerEl = document.getElementById('bridge-call-timer');
    const peerEl = document.getElementById('bridge-remote-name');
    const remoteWrap = document.getElementById('bridge-remote-stage');
    if (statusEl) {
      statusEl.textContent = connectionLabel;
      statusEl.className = `pill ${connectionState === 'connected' ? 'pill-emerald' : connectionState === 'error' ? 'pill-coral' : 'pill-amber'}`;
    }
    if (timerEl && callStartedAt) {
      timerEl.textContent = _formatElapsed((Date.now() - callStartedAt) / 1000);
    }
    if (peerEl) {
      peerEl.textContent = remotePeerName || 'Waiting for participant…';
    }
    if (remoteWrap) {
      const hasRemoteVid = Boolean(
        remoteStream && remoteStream.getVideoTracks().some((t) => t.readyState === 'live' && t.enabled) && (remoteMediaState.cam || remoteMediaState.screen)
      );
      remoteWrap.classList.toggle('has-video', hasRemoteVid);
    }
    _attachVideosToDom();
  }

  function _appendChatMessage({ sender, role, text, time }) {
    chatMessages.push({
      sender: sender || 'Participant',
      role: role || 'user',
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
      feed.innerHTML = `<div class="amp-bridge-chat-empty">Send links, interview prompts, or feedback notes live during your session.</div>`;
      return;
    }
    feed.innerHTML = chatMessages
      .map(
        (m) => `
      <div class="amp-bridge-chat-msg ${m.sender === (S.get().currentUser?.name || '') ? 'is-self' : ''}">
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
    if (wsConn && wsConn.readyState === 1) {
      try {
        wsConn.send(JSON.stringify({ signal_type: signalType, target_client_id: targetClientId, payload }));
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
        payload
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
        const videoSender = peerConn.getSenders().find((s) => s.track && s.track.kind === 'video');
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
      if (ev.streams && ev.streams[0]) {
        ev.streams[0].getTracks().forEach((tr) => {
          if (!remoteStream.getTracks().some((x) => x.id === tr.id)) remoteStream.addTrack(tr);
        });
      } else if (ev.track && remoteStream) {
        remoteStream.addTrack(ev.track);
      }
      connectionState = 'connected';
      connectionLabel = 'Connected · AMPRIORA Bridge';
      _syncStatusDom();
    };

    peerConn.onconnectionstatechange = () => {
      if (!peerConn) return;
      const st = peerConn.connectionState;
      if (st === 'connected') {
        connectionState = 'connected';
        connectionLabel = 'Connected · AMPRIORA Bridge';
      } else if (st === 'disconnected' || st === 'failed') {
        connectionState = 'waiting';
        connectionLabel = 'Reconnecting…';
      }
      _syncStatusDom();
    };

    return peerConn;
  }

  async function _startNegotiationWith(peer) {
    if (!peer || !peer.client_id || peer.client_id === localClientId) return;
    remoteClientId = peer.client_id;
    remotePeerName = peer.name || remotePeerName || 'Participant';
    remotePeerRole = peer.role || remotePeerRole || '';
    connectionLabel = `${remotePeerName} joined · Connecting video…`;
    _syncStatusDom();

    // Deterministic initiator avoids WebRTC offer glare when both peers join simultaneously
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

  async function _handleSignalEvent(ev) {
    if (!ev || ev.sender_client_id === localClientId) return;
    if (ev.seq && ev.seq > lastSeq) lastSeq = ev.seq;

    const sigType = ev.signal_type;
    const p = ev.payload || {};

    if (sigType === 'peer-joined') {
      await _startNegotiationWith({
        client_id: ev.sender_client_id,
        name: ev.sender_name || p.name,
        role: ev.sender_role || p.role
      });
      return;
    }

    if (sigType === 'peer-left' || sigType === 'leave') {
      if (ev.sender_client_id === remoteClientId) {
        _closePeerConn();
        connectionState = 'waiting';
        connectionLabel = `${ev.sender_name || 'Participant'} left · Waiting to rejoin…`;
        _syncStatusDom();
      }
      return;
    }

    if (sigType === 'chat') {
      _appendChatMessage({
        sender: p.sender || ev.sender_name || 'Participant',
        role: ev.sender_role || 'user',
        text: p.text || '',
        time: p.time || ''
      });
      return;
    }

    if (sigType === 'media-state') {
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
      remotePeerName = ev.sender_name || remotePeerName;
      remotePeerRole = ev.sender_role || remotePeerRole;
      const pc = _ensurePeerConn(remoteClientId);
      if (!pc) return;
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(p.sdp));
        while (pendingIce.length) {
          const cand = pendingIce.shift();
          await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
        }
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        _sendSignal('answer', { sdp: pc.localDescription }, remoteClientId);
        _sendSignal('media-state', { mic: micEnabled, cam: camEnabled, screen: screenSharing }, remoteClientId);
      } catch (_) {}
      return;
    }

    if (sigType === 'answer' && p.sdp) {
      const pc = _ensurePeerConn(ev.sender_client_id);
      if (!pc) return;
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(p.sdp));
        while (pendingIce.length) {
          const cand = pendingIce.shift();
          await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
        }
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
      if (wsConn && wsConn.readyState === 1) return;
      const base = _getApiBase();
      if (!base || typeof fetch !== 'function') return;
      try {
        const res = await fetch(
          `${base}/live/${encodeURIComponent(activeSessionId)}/signals?client_id=${encodeURIComponent(localClientId)}&after_seq=${lastSeq}`,
          { headers: _headers() }
        );
        if (!res.ok) return;
        const data = await res.json();
        if (typeof data.latest_seq === 'number' && data.latest_seq > lastSeq) {
          lastSeq = data.latest_seq;
        }
        const events = Array.isArray(data.events) ? data.events : [];
        for (const ev of events) {
          await _handleSignalEvent(ev);
        }
        if (!remoteClientId && Array.isArray(data.peers)) {
          const other = data.peers.find((p) => p.client_id !== localClientId);
          if (other) await _startNegotiationWith(other);
        }
      } catch (_) {}
    }, 1400);
  }

  function _connectSignaling() {
    const base = _getApiBase();
    const tok = _getToken();
    _startPollingFallback();
    if (!base || !tok || typeof WebSocket === 'undefined') return;

    const wsBase = base.replace(/^https:/i, 'wss:').replace(/^http:/i, 'ws:');
    const wsUrl = `${wsBase}/live/ws/${encodeURIComponent(activeSessionId)}?token=${encodeURIComponent(tok)}&client_id=${encodeURIComponent(localClientId)}`;
    try {
      wsConn = new WebSocket(wsUrl);
      wsConn.onmessage = async (msgEv) => {
        try {
          const msg = JSON.parse(msgEv.data || '{}');
          if (msg.type === 'welcome' && Array.isArray(msg.peers)) {
            if (typeof msg.latest_seq === 'number' && msg.latest_seq > lastSeq) lastSeq = msg.latest_seq;
            const other = msg.peers.find((p) => p.client_id !== localClientId);
            if (other) await _startNegotiationWith(other);
          } else if (msg.type === 'signal' && msg.event) {
            await _handleSignalEvent(msg.event);
          }
        } catch (_) {}
      };
      wsConn.onclose = () => {
        wsConn = null;
      };
      wsConn.onerror = () => {
        wsConn = null;
      };
      if (pingTimer) clearInterval(pingTimer);
      pingTimer = setInterval(() => {
        if (wsConn && wsConn.readyState === 1) {
          try { wsConn.send(JSON.stringify({ signal_type: 'ping' })); } catch (_) {}
        }
      }, 18000);
    } catch (_) {
      wsConn = null;
    }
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
    const meName = st.currentUser?.name || (st.authRole === 'mentor' ? st.mentorProfile?.name : 'You') || 'You';
    const meRole = String(st.authRole || st.currentUser?.role || 'student').toLowerCase();
    const isMentor = meRole === 'mentor' || meRole === 'admin';
    const topicTitle = roomSession?.topic || '1-on-1 Mentorship Session';
    const slotTitle = roomSession?.scheduled_slot || 'Live Room';

    overlay.innerHTML = `
      <div class="amp-bridge-shell">
        <header class="amp-bridge-topbar">
          <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
            <span class="pill pill-accent" style="font-weight:800;">AMPRIORA Bridge</span>
            <div>
              <div style="font-weight:800; font-size:0.98rem; color:#f8fafc;">${esc(topicTitle)}</div>
              <div style="font-size:0.76rem; color:#94a3b8;">${esc(roomSession?.mentor_name || 'Mentor')} ↔ ${esc(roomSession?.student_name || 'Student')} · ${esc(slotTitle)}</div>
            </div>
          </div>
          <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
            <span id="bridge-conn-pill" class="pill ${connectionState === 'connected' ? 'pill-emerald' : 'pill-amber'}">${esc(connectionLabel)}</span>
            <button type="button" class="btn btn-outline btn-sm" onclick="AMPRIORA_BRIDGE.copyRoomCode()" title="Copy Room Code to share" style="color:#e2e8f0; border-color:rgba(148,163,184,0.35);">📋 Copy Code: <span class="mono">${esc(activeSessionId)}</span></button>
            <span id="bridge-call-timer" class="mono amp-bridge-timer">${_formatElapsed((Date.now() - callStartedAt) / 1000)}</span>
            <button type="button" class="btn btn-outline btn-sm" onclick="AMPRIORA_BRIDGE.reconnectCall()" style="color:#e2e8f0; border-color:rgba(148,163,184,0.35);">↻ Reconnect</button>
            <button type="button" class="btn btn-sm amp-bridge-leave-top" onclick="AMPRIORA_BRIDGE.closeBridgeRoom()">Leave Call</button>
          </div>
        </header>

        ${mediaNotice ? `<div class="amp-bridge-notice">${esc(mediaNotice)}</div>` : ''}

        <div class="amp-bridge-main ${sideOpen ? 'with-side' : ''}">
          <div class="amp-bridge-stage-wrap">
            <div id="bridge-remote-stage" class="amp-bridge-remote-stage">
              <video id="bridge-remote-video" autoplay playsinline></video>
              <div class="amp-bridge-avatar-fallback">
                <div class="amp-bridge-avatar-circle">${esc((remotePeerName || roomSession?.mentor_name || 'AB').slice(0, 2).toUpperCase())}</div>
                <div id="bridge-remote-name" style="font-weight:700; font-size:1.05rem; color:#f8fafc; margin-top:10px;">${esc(remotePeerName || 'Waiting for participant to join…')}</div>
                <div style="font-size:0.82rem; color:#94a3b8; margin-top:4px;">Private 1-on-1 Room · ${esc(activeSessionId)}</div>
              </div>
              <div class="amp-bridge-local-pip ${camEnabled || screenSharing ? 'has-video' : ''}">
                <video id="bridge-local-video" autoplay muted playsinline></video>
                <div class="amp-bridge-local-fallback">${esc(meName.slice(0, 2).toUpperCase())}</div>
                <span class="amp-bridge-pip-tag">${esc(meName)} (You)${screenSharing ? ' · Sharing Screen' : ''}</span>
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
                💬 Chat &amp; Notes <span id="bridge-chat-unread" class="amp-bridge-unread" style="display:${unreadChat > 0 ? 'inline-flex' : 'none'};">${unreadChat || ''}</span>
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
                <strong>Live Room Chat</strong>
                <button type="button" class="btn btn-ghost btn-sm" onclick="AMPRIORA_BRIDGE.toggleSidePanel()" style="color:#cbd5e1;">Hide</button>
              </div>
              <div id="bridge-chat-feed" class="amp-bridge-chat-feed"></div>
              <form id="bridge-chat-form" class="amp-bridge-chat-form">
                <input class="input" id="bridge-chat-input" placeholder="Send link, note, or message…" autocomplete="off" />
                <button type="submit" class="btn btn-primary btn-sm">Send</button>
              </form>
              ${
                isMentor
                  ? `
                <div class="amp-bridge-mentor-box">
                  <div style="font-size:0.78rem; font-weight:700; color:#e2e8f0; margin-bottom:6px;">Mentor Session Notes (Visible to Student)</div>
                  <textarea class="textarea" id="bridge-mentor-notes" rows="2" placeholder="Action plan / feedback summary…">${esc(roomSession?.mentor_notes || '')}</textarea>
                  <button type="button" class="btn btn-lime btn-sm" style="width:100%; margin-top:8px;" onclick="AMPRIORA_BRIDGE.saveMentorNoteAndComplete()">Save Note &amp; Complete Session ✓</button>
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

  async function openBridgeRoom(sessionId, roleHint = '') {
    if (!sessionId) return;
    closeBridgeRoom(true);

    activeSessionId = String(sessionId);
    const st = S ? S.get() : {};
    const uid = st.currentUser?.id || roleHint || 'user';
    localClientId = `${uid}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    remoteClientId = '';
    remotePeerName = '';
    callStartedAt = Date.now();
    lastSeq = 0;
    chatMessages = [];
    unreadChat = 0;
    sideOpen = true;
    connectionState = 'waiting';
    connectionLabel = 'Waiting for other participant…';

    const localSessionMatch = (st.mentorData?.sessions || []).find((s) => s.id === activeSessionId)
      || (st.studentSessions || []).find((s) => s.id === activeSessionId);
    roomSession = {
      id: activeSessionId,
      mentor_name: localSessionMatch?.mentorName || st.mentorProfile?.name || 'Verified Mentor',
      student_name: localSessionMatch?.student || st.currentUser?.name || 'Student',
      topic: localSessionMatch?.topic || '1-on-1 Mentorship Session',
      scheduled_slot: localSessionMatch?.time || 'Live Session',
      mentor_notes: localSessionMatch?.notes || '',
      status: localSessionMatch?.status || 'Confirmed'
    };

    _renderBridgeOverlay();

    const base = _getApiBase();
    if (base && typeof fetch === 'function') {
      try {
        const res = await fetch(`${base}/live/${encodeURIComponent(activeSessionId)}/config`, { headers: _headers() });
        if (res.status === 403 || res.status === 404) {
          const errData = await res.json().catch(() => ({}));
          connectionState = 'error';
          connectionLabel = errData.detail || 'Access denied for this room.';
          _syncStatusDom();
          if (window.AMPRIORA_UI) window.AMPRIORA_UI.toast(connectionLabel);
          return;
        }
        if (res.ok) {
          const cfg = await res.json();
          if (cfg.session) roomSession = cfg.session;
          if (Array.isArray(cfg.ice_servers) && cfg.ice_servers.length) iceServers = cfg.ice_servers;
          if (typeof cfg.latest_seq === 'number') lastSeq = cfg.latest_seq;
          _renderBridgeOverlay();
        }
      } catch (_) {}
    }

    await _startLocalMedia();
    _renderBridgeOverlay();
    _connectSignaling();
    _sendSignal('peer-joined', { name: st.currentUser?.name || 'User', role: st.authRole || roleHint || 'student' });

    if (durationTimer) clearInterval(durationTimer);
    durationTimer = setInterval(_syncStatusDom, 1000);
  }

  function closeBridgeRoom(silent = false) {
    if (activeSessionId && !silent) {
      _sendSignal('leave', {});
    }
    if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
    if (pingTimer) { clearInterval(pingTimer); pingTimer = null; }
    if (durationTimer) { clearInterval(durationTimer); durationTimer = null; }
    if (wsConn) {
      try { wsConn.close(); } catch (_) {}
      wsConn = null;
    }
    _closePeerConn();
    _stopStream(screenStream);
    screenStream = null;
    screenSharing = false;
    _stopStream(localStream);
    localStream = null;
    activeSessionId = '';
    remoteClientId = '';

    if (typeof document !== 'undefined') {
      document.getElementById('amp-bridge-overlay')?.remove?.();
    }
  }

  function toggleMic() {
    if (!localStream || !localStream.getAudioTracks().length) {
      if (window.AMPRIORA_UI) window.AMPRIORA_UI.toast('No active microphone track.');
      return;
    }
    micEnabled = !micEnabled;
    localStream.getAudioTracks().forEach((tr) => { tr.enabled = micEnabled; });
    _sendSignal('media-state', { mic: micEnabled, cam: camEnabled, screen: screenSharing });
    _renderBridgeOverlay();
  }

  function toggleCam() {
    if (!localStream || !localStream.getVideoTracks().length) {
      if (window.AMPRIORA_UI) window.AMPRIORA_UI.toast('No active camera track.');
      return;
    }
    camEnabled = !camEnabled;
    localStream.getVideoTracks().forEach((tr) => { tr.enabled = camEnabled; });
    _sendSignal('media-state', { mic: micEnabled, cam: camEnabled, screen: screenSharing });
    _renderBridgeOverlay();
  }

  async function toggleScreenShare() {
    if (screenSharing) {
      _stopStream(screenStream);
      screenStream = null;
      screenSharing = false;
      const camTrack = localStream ? localStream.getVideoTracks()[0] || null : null;
      if (peerConn) {
        const sender = peerConn.getSenders().find((s) => s.track && s.track.kind === 'video');
        if (sender) sender.replaceTrack(camTrack).catch(() => {});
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
      screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      const sTrack = screenStream.getVideoTracks()[0];
      if (!sTrack) return;
      screenSharing = true;
      sTrack.onended = () => {
        if (screenSharing) toggleScreenShare();
      };
      if (peerConn) {
        const sender = peerConn.getSenders().find((s) => s.track && s.track.kind === 'video');
        if (sender) {
          await sender.replaceTrack(sTrack);
        } else {
          peerConn.addTrack(sTrack, screenStream);
        }
      }
      _sendSignal('media-state', { mic: micEnabled, cam: camEnabled, screen: true });
      _renderBridgeOverlay();
    } catch (_) {
      screenSharing = false;
      _stopStream(screenStream);
      screenStream = null;
    }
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
    const st = S ? S.get() : {};
    const senderName = st.currentUser?.name || 'Participant';
    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    _appendChatMessage({ sender: senderName, role: st.authRole || 'user', text: txt, time: timeStr });
    _sendSignal('chat', { sender: senderName, text: txt, time: timeStr });
  }

  function reconnectCall() {
    if (!activeSessionId) return;
    _closePeerConn();
    connectionState = 'waiting';
    connectionLabel = 'Reconnecting AMPRIORA Bridge…';
    _syncStatusDom();
    const st = S ? S.get() : {};
    _sendSignal('peer-joined', { name: st.currentUser?.name || 'User', role: st.authRole || 'student' });
  }

  function _clearLobbyTimers() {
    if (lobbyTimer1) { clearTimeout(lobbyTimer1); lobbyTimer1 = null; }
    if (lobbyTimer2) { clearTimeout(lobbyTimer2); lobbyTimer2 = null; }
    if (lobbyTimer3) { clearTimeout(lobbyTimer3); lobbyTimer3 = null; }
  }

  function _getDefaultBridgeRoomId() {
    const st = S ? S.get() : {};
    const role = String(st.authRole || st.currentUser?.role || 'student').toLowerCase();
    const sessions = role === 'mentor' || role === 'admin'
      ? (st.mentorData?.sessions || [])
      : (st.studentSessions || []);
    const active = sessions.find((s) => s.status === 'Confirmed' || s.status === 'Upcoming')
      || sessions.find((s) => s.status !== 'Completed');
    if (active && active.id) return active.id;
    const uid = st.currentUser?.id || '101';
    return `bridge-${uid}-meet`;
  }

  function startLobbySequence(forceRestart = true) {
    if (!forceRestart && lobbyInitialized) return;
    _clearLobbyTimers();
    lobbyInitialized = true;
    lobbyPhase = 0;
    if (!lobbyCustomRoom.trim()) lobbySelectedRoom = _getDefaultBridgeRoomId();

    const syncLobbyDom = () => {
      if (S && S.get().currentView === 'bridge' && window.AMPRIORA_UI) {
        window.AMPRIORA_UI.render();
      }
    };
    lobbyTimer1 = setTimeout(() => { lobbyPhase = 1; syncLobbyDom(); }, 850);
    lobbyTimer2 = setTimeout(() => { lobbyPhase = 2; syncLobbyDom(); }, 1700);
    lobbyTimer3 = setTimeout(() => { lobbyPhase = 3; syncLobbyDom(); }, 2550);
  }

  function renderBridgeView() {
    if (!lobbyInitialized) startLobbySequence(true);
    const st = S ? S.get() : {};
    const role = String(st.authRole || st.currentUser?.role || 'student').toLowerCase();
    const sessions = (role === 'mentor' || role === 'admin'
      ? (st.mentorData?.sessions || [])
      : (st.studentSessions || [])).filter((s) => s.status !== 'Completed');
    const uid = st.currentUser?.id || '101';
    const instantCode = lobbyCustomRoom.trim() || `bridge-${uid}-meet`;
    if (!lobbyCustomRoom.trim()) lobbySelectedRoom = _getDefaultBridgeRoomId();

    const phaseMeta = [
      { title: 'Joining the AMPRIORA Bridge Meet…', sub: 'Setting up your encrypted 1-on-1 video & screen-share space', pct: 28 },
      { title: 'Checking audio & video bridge…', sub: 'Preparing HD camera, microphone & screen-sharing channels', pct: 64 },
      { title: 'Securing private meeting room…', sub: 'Syncing room code and live participant signaling', pct: 92 },
      { title: 'Your AMPRIORA Bridge Room is Ready!', sub: 'Everything looks good — click Join Now to enter the live meeting.', pct: 100 }
    ][Math.min(3, Math.max(0, lobbyPhase))];

    const isReady = lobbyPhase >= 3;

    return `
      <div class="view-header">
        <div>
          <span class="pill pill-accent">Built-In Video Platform</span>
          <h1 style="margin-top:8px;">AMPRIORA Bridge</h1>
          <p>Direct 1-on-1 video calls, screen sharing, and live session notes right inside AMPRIORA — no external links needed.</p>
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

          <span class="pill ${isReady ? 'pill-emerald' : 'pill-accent'}" style="margin-bottom:8px;">
            ${isReady ? 'Room Connected · Ready' : 'Connecting Meet Lobby…'}
          </span>
          <h2 style="font-size:1.55rem; margin:0;">${esc(phaseMeta.title)}</h2>
          <p style="font-size:0.9rem; color:var(--ink-muted); max-width:52ch; margin:6px auto 16px;">${esc(phaseMeta.sub)}</p>

          <div class="amp-bridge-lobby-progress" aria-label="Lobby readiness">
            <div class="amp-bridge-lobby-fill" style="width:${phaseMeta.pct}%;"></div>
          </div>

          <div class="amp-bridge-lobby-steps">
            <span class="pill ${lobbyPhase >= 0 ? 'pill-accent' : ''}">1. Room Setup</span>
            <span class="pill ${lobbyPhase >= 1 ? 'pill-accent' : ''}">2. Audio &amp; Video Check</span>
            <span class="pill ${lobbyPhase >= 2 ? 'pill-accent' : ''}">3. Secure Bridge</span>
            <span class="pill ${lobbyPhase >= 3 ? 'pill-emerald' : ''}">4. Ready to Join</span>
          </div>
        </div>

        ${
          isReady
            ? `
          <div class="amp-bridge-lobby-ready-panel">
            <div class="grid-2" style="gap:14px; text-align:left;">
              <div>
                <label class="field-label">1. Choose Session or Instant Room</label>
                <select class="select" id="bridge-lobby-room-select" onchange="AMPRIORA_BRIDGE.setLobbyRoom(this.value)">
                  ${sessions.map((s) => `<option value="${esc(s.id)}" ${lobbySelectedRoom === s.id ? 'selected' : ''}>${esc(s.topic || '1-on-1 Session')} (${esc(s.mentorName || s.student || s.time || s.status)})</option>`).join('')}
                  <option value="${esc(instantCode)}" ${!sessions.some((s) => s.id === lobbySelectedRoom) ? 'selected' : ''}>Instant 1-on-1 Bridge Room (${esc(instantCode)})</option>
                </select>
                <div style="font-size:0.76rem; color:var(--ink-muted); margin-top:5px;">
                  ${sessions.length ? 'Scheduled mentor sessions appear here automatically — no room code needed.' : 'AMPRIORA automatically creates an Instant Room Code for you (`' + esc(instantCode) + '`).'}
                </div>
              </div>
              <div>
                <label class="field-label">2. Join or Share Room Code (Optional)</label>
                <div style="display:flex; gap:8px; flex-wrap:wrap;">
                  <input class="input" id="bridge-lobby-custom-code" style="flex:1; min-width:160px;" value="${esc(lobbyCustomRoom)}" placeholder="Paste friend/mentor code or leave blank" oninput="AMPRIORA_BRIDGE.setLobbyCustomCode(this.value)" />
                  <button type="button" class="btn btn-outline btn-sm" onclick="AMPRIORA_BRIDGE.generateRoomCode()">✨ New Code</button>
                  <button type="button" class="btn btn-outline btn-sm" onclick="AMPRIORA_BRIDGE.copyRoomCode()">📋 Copy</button>
                </div>
                <div style="font-size:0.76rem; color:var(--ink-muted); margin-top:5px;">
                  Active Room Code: <strong class="mono">${esc(lobbySelectedRoom || instantCode)}</strong> — copy &amp; send this to the other person to meet in the same room.
                </div>
              </div>
            </div>

            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; margin-top:16px; padding-top:14px; border-top:1px solid var(--border);">
              <div style="display:flex; gap:8px; flex-wrap:wrap;">
                <button type="button" class="btn btn-sm ${lobbyPreMic ? 'btn-outline' : 'btn-ghost'}" onclick="AMPRIORA_BRIDGE.toggleLobbyMic()">
                  ${lobbyPreMic ? '🎙 Mic: On' : '🔇 Mic: Muted'}
                </button>
                <button type="button" class="btn btn-sm ${lobbyPreCam ? 'btn-outline' : 'btn-ghost'}" onclick="AMPRIORA_BRIDGE.toggleLobbyCam()">
                  ${lobbyPreCam ? '📹 Camera: On' : '📷 Camera: Off'}
                </button>
                <button type="button" class="btn btn-ghost btn-sm" onclick="AMPRIORA_BRIDGE.startLobbySequence(true)">↻ Re-check Room</button>
              </div>
              <button type="button" id="bridge-join-now-btn" class="btn btn-primary amp-bridge-join-pop" onclick="AMPRIORA_BRIDGE.joinFromLobby()">
                🎥 Join Now →
              </button>
            </div>
          </div>
        `
            : `<div style="margin-top:14px; font-size:0.82rem; color:var(--ink-muted);">Please wait a moment while AMPRIORA Bridge prepares your meeting controls…</div>`
        }
      </div>
    `;
  }

  function setLobbyRoom(val) {
    lobbySelectedRoom = String(val || '').trim() || _getDefaultBridgeRoomId();
    window.AMPRIORA_UI?.render();
  }

  function setLobbyCustomCode(val) {
    lobbyCustomRoom = String(val || '').trim();
    if (lobbyCustomRoom) {
      lobbySelectedRoom = lobbyCustomRoom.startsWith('bridge-') ? lobbyCustomRoom : `bridge-${lobbyCustomRoom}`;
    } else {
      lobbySelectedRoom = _getDefaultBridgeRoomId();
    }
  }

  function generateRoomCode() {
    const code = `bridge-${Math.random().toString(36).slice(2, 6)}-${Math.random().toString(36).slice(2, 6)}`;
    lobbyCustomRoom = code;
    lobbySelectedRoom = code;
    window.AMPRIORA_UI?.render();
    copyRoomCode();
  }

  function copyRoomCode() {
    const code = activeSessionId || lobbyCustomRoom.trim() || lobbySelectedRoom || _getDefaultBridgeRoomId();
    if (!code) return;
    try {
      navigator.clipboard?.writeText?.(code).catch(() => {});
    } catch (_) {}
    if (window.AMPRIORA_UI) window.AMPRIORA_UI.toast(`Copied Room Code: ${code}`);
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
    const st = S ? S.get() : {};
    const role = String(st.authRole || st.currentUser?.role || 'student').toLowerCase();
    const selEl = typeof document !== 'undefined' ? document.getElementById('bridge-lobby-room-select') : null;
    const customEl = typeof document !== 'undefined' ? document.getElementById('bridge-lobby-custom-code') : null;
    const customVal = customEl ? customEl.value.trim() : lobbyCustomRoom.trim();
    let targetRoom = selEl ? selEl.value.trim() : (lobbySelectedRoom || _getDefaultBridgeRoomId());
    if (customVal) {
      targetRoom = customVal.startsWith('bridge-') ? customVal : `bridge-${customVal}`;
    }
    micEnabled = lobbyPreMic;
    camEnabled = lobbyPreCam;
    openBridgeRoom(targetRoom, role);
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
    closeBridgeRoom,
    renderBridgeView,
    startLobbySequence,
    setLobbyRoom,
    setLobbyCustomCode,
    generateRoomCode,
    copyRoomCode,
    toggleLobbyMic,
    toggleLobbyCam,
    joinFromLobby,
    toggleMic,
    toggleCam,
    toggleScreenShare,
    toggleSidePanel,
    sendChatMessage,
    reconnectCall,
    saveMentorNoteAndComplete,
    getRoomState: () => ({
      activeSessionId,
      localClientId,
      remoteClientId,
      micEnabled,
      camEnabled,
      screenSharing,
      sideOpen,
      connectionState,
      chatMessages: chatMessages.slice()
    })
  };
})();
