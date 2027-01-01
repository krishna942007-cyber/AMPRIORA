/**
 * AMPRIORA Bridge — Built-in 1-on-1 Video Call, Screen Share & Live Chat Platform
 * Works identically for every user (Student, Mentor, Recruiter, Admin):
 * - System generates a shareable AMPRIORA Bridge meeting link (?bridge=<room_id>)
 * - Pre-join prompts user to enter their Display Name (only that name is shown in the call)
 * - Smooth animated "Joining Meeting..." transition when clicking Join Now
 */
window.AMPRIORA_BRIDGE = (function () {
  const S = window.AMPRIORA_STATE;
  const PENDING_BRIDGE_KEY = 'ampriora_pending_bridge';

  let activeSessionId = '';
  let localClientId = '';
  let remoteClientId = '';
  let localDisplayName = '';
  let remoteDisplayName = '';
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

  // Pre-join lobby state (unified for all roles)
  let lobbyTimer1 = null;
  let lobbyTimer2 = null;
  let lobbyTimer3 = null;
  let joinAnimTimer = null;
  let lobbyPhase = 0; // 0 -> 1 -> 2 -> 3 (Ready)
  let lobbyInitialized = false;
  let lobbyCustomRoom = '';
  let lobbySelectedRoom = '';
  let lobbyDisplayName = '';
  let lobbyShowCustomInput = false;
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

  function _parseRoomFromInput(raw) {
    const clean = String(raw || '').trim();
    if (!clean) return '';
    try {
      if (/^https?:\/\//i.test(clean) || clean.includes('?bridge=')) {
        const u = new URL(clean.startsWith('http') ? clean : `https://ampriora.local/${clean.replace(/^\/+/, '')}`);
        const param = u.searchParams.get('bridge');
        if (param) return param.trim();
      }
    } catch (_) {}
    if (clean.startsWith('ms-') || clean.startsWith('bridge-')) return clean;
    return `bridge-${clean}`;
  }

  function buildMeetingLink(roomId) {
    const cleanId = String(roomId || '').trim() || _getDefaultBridgeRoomId();
    const baseOrigin =
      typeof window !== 'undefined' && window.location && /^https?:/i.test(window.location.protocol)
        ? window.location.origin
        : 'https://ampriora.onrender.com';
    return `${baseOrigin}/index.html?bridge=${encodeURIComponent(cleanId)}`;
  }

  function copyMeetingLink(roomId = '') {
    const targetId = String(roomId || activeSessionId || lobbySelectedRoom || _getDefaultBridgeRoomId()).trim();
    const link = buildMeetingLink(targetId);
    try {
      navigator.clipboard?.writeText?.(link).catch(() => {});
    } catch (_) {}
    if (window.AMPRIORA_UI) window.AMPRIORA_UI.toast('AMPRIORA Bridge meeting link copied!');
    return link;
  }

  function sendMeetingLinkToStudent(sessionId, studentName, topic = '') {
    const link = buildMeetingLink(sessionId);
    const cleanStudent = String(studentName || '').trim() || 'Student';
    const msg = `Here is your AMPRIORA Bridge link for "${topic || '1-on-1 Session'}": ${link}`;
    if (S && typeof S.startDirectChat === 'function' && typeof S.sendChatMessage === 'function') {
      const thread = S.startDirectChat(cleanStudent, 'AMPRIORA Participant', '#2563EB');
      if (thread && thread.id) {
        S.sendChatMessage(thread.id, msg);
      }
    }
    try {
      navigator.clipboard?.writeText?.(link).catch(() => {});
    } catch (_) {}
    if (window.AMPRIORA_UI) {
      window.AMPRIORA_UI.toast(`Meeting link sent to ${cleanStudent} in Messages & copied to clipboard!`);
    }
  }

  function _consumePendingLinkRoom() {
    try {
      const fromUrl = typeof window !== 'undefined' && window.location && window.location.search
        ? new URLSearchParams(window.location.search).get('bridge')
        : '';
      if (fromUrl && fromUrl.trim()) {
        sessionStorage.removeItem(PENDING_BRIDGE_KEY);
        return fromUrl.trim();
      }
      const pending = sessionStorage.getItem(PENDING_BRIDGE_KEY);
      if (pending && pending.trim()) {
        sessionStorage.removeItem(PENDING_BRIDGE_KEY);
        return pending.trim();
      }
    } catch (_) {}
    return '';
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
      localStream.getVideoTracks().forEach((tr) => { tr.enabled = camEnabled; });
      localStream.getAudioTracks().forEach((tr) => { tr.enabled = micEnabled; });
      if (!localStream.getVideoTracks().length) camEnabled = false;
      if (!localStream.getAudioTracks().length) micEnabled = false;
      return localStream;
    } catch (_) {
      try {
        localStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        camEnabled = false;
        localStream.getAudioTracks().forEach((tr) => { tr.enabled = micEnabled; });
        if (!localStream.getAudioTracks().length) micEnabled = false;
        mediaNotice = 'Camera unavailable or blocked — joined in Audio + Chat mode.';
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
        : `${localDisplayName}  ·  Waiting in Private Room`;
    }
    if (remoteWrap) {
      const hasRemoteVid = Boolean(
        remoteStream && remoteStream.getVideoTracks().some((t) => t.readyState === 'live' && t.enabled) && (remoteMediaState.cam || remoteMediaState.screen)
      );
      remoteWrap.classList.toggle('has-video', hasRemoteVid);
    }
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

  async function _startNegotiationWith(peer) {
    if (!peer || !peer.client_id || peer.client_id === localClientId) return;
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

  async function _handleSignalEvent(ev) {
    if (!ev || ev.sender_client_id === localClientId) return;
    if (ev.seq && ev.seq > lastSeq) lastSeq = ev.seq;

    const sigType = ev.signal_type;
    const p = ev.payload || {};
    const senderShownName = String(p.display_name || ev.sender_name || p.sender || 'Participant').trim();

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
      _appendChatMessage({
        sender: senderShownName,
        text: p.text || '',
        time: p.time || ''
      });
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
      if (wsConn && wsConn.readyState === 1) return;
      const base = _getApiBase();
      if (!base || typeof fetch !== 'function') return;
      try {
        const res = await fetch(
          `${base}/live/${encodeURIComponent(activeSessionId)}/signals?client_id=${encodeURIComponent(localClientId)}&after_seq=${lastSeq}&display_name=${encodeURIComponent(localDisplayName)}`,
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
    const wsUrl = `${wsBase}/live/ws/${encodeURIComponent(activeSessionId)}?token=${encodeURIComponent(tok)}&client_id=${encodeURIComponent(localClientId)}&display_name=${encodeURIComponent(localDisplayName)}`;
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
      wsConn.onclose = () => { wsConn = null; };
      wsConn.onerror = () => { wsConn = null; };
      if (pingTimer) clearInterval(pingTimer);
      pingTimer = setInterval(() => {
        if (wsConn && wsConn.readyState === 1) {
          try { wsConn.send(JSON.stringify({ signal_type: 'ping', display_name: localDisplayName })); } catch (_) {}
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
    const meRole = String(st.authRole || st.currentUser?.role || 'student').toLowerCase();
    const isMentor = meRole === 'mentor' || meRole === 'admin';
    const topicTitle = roomSession?.topic || 'AMPRIORA Bridge 1-on-1 Live Meet';
    const shownMe = localDisplayName || 'Guest';

    overlay.innerHTML = `
      <div class="amp-bridge-shell">
        <header class="amp-bridge-topbar">
          <div style="display:flex; align-items:center; gap:12px; flex-wrap:wrap;">
            <span class="pill pill-accent" style="font-weight:800; font-size:0.8rem;">AMPRIORA Bridge</span>
            <div>
              <div style="font-weight:800; font-size:1.05rem; color:#ffffff;">${esc(topicTitle)}</div>
              <div id="bridge-pair-names" style="font-size:0.84rem; color:#cbd5e1; font-weight:600;">${esc(shownMe)} · Waiting in Private Room</div>
            </div>
          </div>
          <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
            <span id="bridge-conn-pill" class="pill ${connectionState === 'connected' ? 'pill-emerald' : 'pill-amber'}">${esc(connectionLabel)}</span>
            <button type="button" class="btn btn-outline btn-sm" onclick="AMPRIORA_BRIDGE.copyMeetingLink()" style="color:#f8fafc; border-color:rgba(255,255,255,0.35); background:rgba(255,255,255,0.08);">📋 Copy Link</button>
            <span id="bridge-call-timer" class="mono amp-bridge-timer">${_formatElapsed((Date.now() - callStartedAt) / 1000)}</span>
            <button type="button" class="btn btn-outline btn-sm" onclick="AMPRIORA_BRIDGE.reconnectCall()" style="color:#f8fafc; border-color:rgba(255,255,255,0.35); background:rgba(255,255,255,0.08);">↻ Reconnect</button>
            <button type="button" class="btn btn-sm amp-bridge-leave-top" onclick="AMPRIORA_BRIDGE.closeBridgeRoom()">Leave Call</button>
          </div>
        </header>

        ${mediaNotice ? `<div class="amp-bridge-notice">${esc(mediaNotice)}</div>` : ''}

        <div class="amp-bridge-main ${sideOpen ? 'with-side' : ''}">
          <div class="amp-bridge-stage-wrap">
            <div id="bridge-remote-stage" class="amp-bridge-remote-stage">
              <video id="bridge-remote-video" autoplay playsinline></video>
              <div class="amp-bridge-avatar-fallback">
                <div id="bridge-remote-avatar" class="amp-bridge-avatar-circle">${esc((remoteDisplayName || 'AB').slice(0, 2).toUpperCase())}</div>
                <div id="bridge-remote-name" style="font-weight:800; font-size:1.25rem; color:#ffffff; margin-top:12px;">${esc(remoteDisplayName || 'Waiting for participant to join…')}</div>
                <div style="font-size:0.88rem; color:#cbd5e1; margin-top:6px;">Share your AMPRIORA Bridge link so they can join you here.</div>
              </div>
              <div class="amp-bridge-local-pip ${camEnabled || screenSharing ? 'has-video' : ''}">
                <video id="bridge-local-video" autoplay muted playsinline></video>
                <div class="amp-bridge-local-fallback">${esc(shownMe.slice(0, 2).toUpperCase())}</div>
                <span class="amp-bridge-pip-tag">${esc(shownMe)} (You)${screenSharing ? ' · Screen' : ''}</span>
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
                isMentor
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
    connectionState = 'waiting';
    connectionLabel = 'Waiting for participant…';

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
    _sendSignal('peer-joined', { name: localDisplayName, display_name: localDisplayName });

    if (durationTimer) clearInterval(durationTimer);
    durationTimer = setInterval(_syncStatusDom, 1000);
  }

  function closeBridgeRoom(silent = false) {
    if (activeSessionId && !silent) {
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
    _stopStream(localStream);
    localStream = null;
    activeSessionId = '';
    remoteClientId = '';

    if (typeof document !== 'undefined') {
      document.getElementById('amp-bridge-joining-veil')?.remove?.();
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

  function _getDefaultBridgeRoomId() {
    const linkRoom = _consumePendingLinkRoom();
    if (linkRoom) return linkRoom;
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

  function startLobbySequence(forceRestart = true, explicitRoomId = '') {
    if (!forceRestart && lobbyInitialized) return;
    _clearLobbyTimers();
    lobbyInitialized = true;
    lobbyPhase = 0;
    if (explicitRoomId) {
      lobbySelectedRoom = String(explicitRoomId).trim();
      lobbyCustomRoom = '';
    } else if (!lobbyCustomRoom.trim()) {
      lobbySelectedRoom = _getDefaultBridgeRoomId();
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

  function renderBridgeView() {
    if (!lobbyInitialized) startLobbySequence(true);
    const pendingFromUrl = _consumePendingLinkRoom();
    if (pendingFromUrl) {
      lobbySelectedRoom = pendingFromUrl;
      lobbyCustomRoom = '';
    }

    const st = S ? S.get() : {};
    const role = String(st.authRole || st.currentUser?.role || 'student').toLowerCase();
    const sessions = (role === 'mentor' || role === 'admin'
      ? (st.mentorData?.sessions || [])
      : (st.studentSessions || [])).filter((s) => s.status !== 'Completed');
    const uid = st.currentUser?.id || '101';
    const personalInstantId = `bridge-${uid}-meet`;
    if (!lobbySelectedRoom) lobbySelectedRoom = _getDefaultBridgeRoomId();
    const currentRoomId = lobbyCustomRoom.trim() ? _parseRoomFromInput(lobbyCustomRoom) : lobbySelectedRoom;
    const shareableLink = buildMeetingLink(currentRoomId);
    const defaultInputName = lobbyDisplayName || st.currentUser?.name || st.profile?.name || st.mentorProfile?.name || st.recruiterProfile?.name || st.adminProfile?.name || '';

    const phaseMeta = [
      { title: 'Opening AMPRIORA Bridge…', sub: 'Setting up your private 1-on-1 meeting room', pct: 32 },
      { title: 'Checking Audio & Video…', sub: 'Getting camera, microphone & screen share ready', pct: 68 },
      { title: 'Securing Bridge Link…', sub: 'Almost ready to enter the call', pct: 94 },
      { title: 'Ready to Join AMPRIORA Bridge', sub: 'Enter your name below and click Join Now to enter.', pct: 100 }
    ][Math.min(3, Math.max(0, lobbyPhase))];

    const isReady = lobbyPhase >= 3;

    return `
      <div class="view-header">
        <div>
          <span class="pill pill-accent">1-on-1 Video Platform</span>
          <h1 style="margin-top:8px;">AMPRIORA Bridge</h1>
          <p style="color:var(--ink); opacity:0.86;">Simple, private video calls &amp; screen sharing for everyone — enter your name and join in one click.</p>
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
            ${isReady ? 'Ready to Join' : 'Connecting…'}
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
            <div class="amp-bridge-lobby-grid">
              <div class="amp-bridge-lobby-step-box">
                <label class="field-label" for="bridge-join-name" style="font-size:0.86rem; font-weight:800; color:var(--ink);">
                  Step 1 · Enter Your Name (Shown in Meeting)
                </label>
                <input class="input amp-bridge-name-input" id="bridge-join-name"
                  value="${esc(defaultInputName)}"
                  placeholder="Enter your name (e.g. Krishna Agrawal)"
                  oninput="AMPRIORA_BRIDGE.setLobbyDisplayName(this.value)"
                  required />
                <div style="font-size:0.8rem; color:var(--ink-muted); margin-top:6px;">
                  Only this name will appear to everyone inside the meeting.
                </div>
              </div>

              <div class="amp-bridge-lobby-step-box">
                <label class="field-label" style="font-size:0.86rem; font-weight:800; color:var(--ink);">
                  Step 2 · Meeting Link
                </label>
                ${
                  sessions.length
                    ? `<select class="select" id="bridge-lobby-room-select" style="margin-bottom:8px;" onchange="AMPRIORA_BRIDGE.setLobbyRoom(this.value)">
                        ${sessions.map((s) => `<option value="${esc(s.id)}" ${currentRoomId === s.id ? 'selected' : ''}>Fixed Session: ${esc(s.topic || '1-on-1 Session')} (${esc(s.mentorName || s.student || s.time || '')})</option>`).join('')}
                        <option value="${esc(personalInstantId)}" ${currentRoomId === personalInstantId ? 'selected' : ''}>Personal Bridge Meeting Link</option>
                      </select>`
                    : ''
                }
                <div class="amp-bridge-link-row">
                  <input class="input mono" style="font-size:0.78rem; flex:1;" value="${esc(shareableLink)}" readonly />
                  <button type="button" class="btn btn-outline btn-sm" onclick="AMPRIORA_BRIDGE.copyMeetingLink('${esc(currentRoomId)}')">📋 Copy Link</button>
                  <button type="button" class="btn btn-outline btn-sm" onclick="AMPRIORA_BRIDGE.generateRoomLink()">✨ New Link</button>
                </div>
                <div style="margin-top:8px;">
                  <button type="button" class="btn btn-ghost btn-sm" style="padding:2px 6px; font-size:0.78rem;" onclick="AMPRIORA_BRIDGE.toggleCustomLinkBox()">
                    ${lobbyShowCustomInput ? 'Hide custom link box' : 'Have another meeting link? Paste it here →'}
                  </button>
                  ${
                    lobbyShowCustomInput
                      ? `<input class="input" id="bridge-lobby-custom-code" style="margin-top:6px;" value="${esc(lobbyCustomRoom)}" placeholder="Paste meeting link or room ID here" oninput="AMPRIORA_BRIDGE.setLobbyCustomCode(this.value)" />`
                      : ''
                  }
                </div>
              </div>
            </div>

            <div class="amp-bridge-lobby-footer">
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
            : `<div style="margin-top:12px; font-size:0.86rem; color:var(--ink-muted);">Please wait a second while AMPRIORA Bridge gets ready…</div>`
        }
      </div>
    `;
  }

  function setLobbyDisplayName(val) {
    lobbyDisplayName = String(val || '');
  }

  function setLobbyRoom(val) {
    lobbyCustomRoom = '';
    lobbySelectedRoom = String(val || '').trim() || _getDefaultBridgeRoomId();
    window.AMPRIORA_UI?.render();
  }

  function toggleCustomLinkBox() {
    lobbyShowCustomInput = !lobbyShowCustomInput;
    window.AMPRIORA_UI?.render();
  }

  function setLobbyCustomCode(val) {
    lobbyCustomRoom = String(val || '');
    const parsed = _parseRoomFromInput(lobbyCustomRoom);
    if (parsed) lobbySelectedRoom = parsed;
    else lobbySelectedRoom = _getDefaultBridgeRoomId();
  }

  function generateRoomLink() {
    const code = `bridge-${Math.random().toString(36).slice(2, 6)}-${Math.random().toString(36).slice(2, 6)}`;
    lobbyCustomRoom = '';
    lobbySelectedRoom = code;
    window.AMPRIORA_UI?.render();
    copyMeetingLink(code);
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
    const typedName = nameEl ? nameEl.value.trim() : lobbyDisplayName.trim();
    const fallbackName = typedName || st.currentUser?.name || st.profile?.name || '';
    if (!fallbackName) {
      if (window.AMPRIORA_UI) window.AMPRIORA_UI.toast('Please enter your name before joining the meeting.');
      nameEl?.focus?.();
      return;
    }
    lobbyDisplayName = fallbackName;

    const selEl = typeof document !== 'undefined' ? document.getElementById('bridge-lobby-room-select') : null;
    const customEl = typeof document !== 'undefined' ? document.getElementById('bridge-lobby-custom-code') : null;
    const customVal = customEl ? customEl.value.trim() : lobbyCustomRoom.trim();
    let targetRoom = selEl ? selEl.value.trim() : (lobbySelectedRoom || _getDefaultBridgeRoomId());
    if (customVal) {
      targetRoom = _parseRoomFromInput(customVal);
    }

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
    buildMeetingLink,
    copyMeetingLink,
    copyRoomCode: copyMeetingLink,
    sendMeetingLinkToStudent,
    setLobbyDisplayName,
    setLobbyRoom,
    setLobbyCustomCode,
    toggleCustomLinkBox,
    generateRoomLink,
    generateRoomCode: generateRoomLink,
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
      localDisplayName,
      remoteDisplayName,
      micEnabled,
      camEnabled,
      screenSharing,
      sideOpen,
      connectionState,
      chatMessages: chatMessages.slice()
    })
  };
})();
