"""AMPRIORA Bridge — built-in 1-on-1 WebRTC video call, host-admit waiting room & live chat signaling."""

from __future__ import annotations

import time
from collections import defaultdict
from typing import Any, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, WebSocket, WebSocketDisconnect, status
from pydantic import BaseModel, Field

from config import settings
from database import fetch_one
from security import get_current_user, resolve_user_from_token

router = APIRouter(prefix="/api/live", tags=["live-bridge"])

# Per-session room state (in-memory for real-time WebSocket + REST polling fallback)
_ROOM_WS_PEERS: dict[str, dict[str, dict[str, Any]]] = defaultdict(dict)
_ROOM_HTTP_PEERS: dict[str, dict[str, dict[str, Any]]] = defaultdict(dict)
_ROOM_EVENTS: dict[str, list[dict[str, Any]]] = defaultdict(list)
_ROOM_SEQ: dict[str, int] = defaultdict(int)
_ROOM_HOSTS: dict[str, dict[str, Any]] = {}
_ROOM_ADMITTED: dict[str, set[str]] = defaultdict(set)
_ROOM_DENIED: dict[str, set[str]] = defaultdict(set)
_ROOM_WAITING: dict[str, dict[str, dict[str, Any]]] = defaultdict(dict)


class BridgeSignalInput(BaseModel):
    client_id: str = Field(..., min_length=2, max_length=80)
    signal_type: str = Field(..., min_length=2, max_length=40)
    target_client_id: str = Field(default="", max_length=80)
    display_name: str = Field(default="", max_length=80)
    payload: dict[str, Any] = Field(default_factory=dict)


class BridgeKnockInput(BaseModel):
    client_id: str = Field(..., min_length=2, max_length=80)
    display_name: str = Field(default="", max_length=80)


class BridgeAdmitInput(BaseModel):
    client_id: str = Field(..., min_length=2, max_length=80)
    target_client_id: str = Field(..., min_length=2, max_length=80)
    decision: str = Field(default="admit", pattern="^(admit|deny)$")


def _prune_room_state(session_id: str) -> None:
    now = time.time()
    http_peers = _ROOM_HTTP_PEERS.get(session_id)
    if http_peers:
        stale = [cid for cid, meta in http_peers.items() if now - meta.get("last_seen", 0) > 25]
        for cid in stale:
            http_peers.pop(cid, None)
    waiting = _ROOM_WAITING.get(session_id)
    if waiting:
        stale_w = [cid for cid, meta in waiting.items() if now - meta.get("ts", 0) > 120]
        for cid in stale_w:
            waiting.pop(cid, None)
    events = _ROOM_EVENTS.get(session_id)
    if events:
        cutoff = now - 180
        _ROOM_EVENTS[session_id] = [ev for ev in events if ev.get("ts", 0) >= cutoff][-160:]


def _active_peers_snapshot(session_id: str) -> list[dict[str, Any]]:
    _prune_room_state(session_id)
    admitted = _ROOM_ADMITTED.get(session_id, set())
    host_cid = (_ROOM_HOSTS.get(session_id) or {}).get("client_id", "")
    combined: dict[str, dict[str, Any]] = {}
    for cid, info in _ROOM_HTTP_PEERS.get(session_id, {}).items():
        if cid in admitted or cid == host_cid:
            combined[cid] = {
                "client_id": cid,
                "user_id": info["user_id"],
                "name": info["name"],
                "role": info["role"],
            }
    for cid, info in _ROOM_WS_PEERS.get(session_id, {}).items():
        if cid in admitted or cid == host_cid:
            combined[cid] = {
                "client_id": cid,
                "user_id": info["user_id"],
                "name": info["name"],
                "role": info["role"],
            }
    return list(combined.values())


def _append_room_event(
    session_id: str,
    sender_client_id: str,
    user: dict,
    signal_type: str,
    payload: dict[str, Any],
    target_client_id: str = "",
    display_name: str = "",
) -> dict[str, Any]:
    _ROOM_SEQ[session_id] += 1
    shown_name = (display_name or (payload or {}).get("display_name") or user["name"]).strip()[:80]
    ev = {
        "seq": _ROOM_SEQ[session_id],
        "ts": time.time(),
        "sender_client_id": sender_client_id,
        "sender_user_id": int(user["id"]),
        "sender_name": shown_name,
        "sender_role": user["role"],
        "target_client_id": target_client_id,
        "signal_type": signal_type,
        "payload": payload or {},
    }
    _ROOM_EVENTS[session_id].append(ev)
    _prune_room_state(session_id)
    return ev


def _verify_room_access(session_id: str, user: dict) -> dict:
    """Verify the authenticated user is the session's Mentor, Student, Admin, or authenticated Bridge participant."""
    if session_id.startswith("bridge-"):
        return {
            "id": session_id,
            "mentor_user_id": None,
            "mentor_name": "Meeting Host",
            "student_name": user.get("name") or "Participant",
            "sector": "Multi-Domain",
            "topic": "AMPRIORA Bridge 1-on-1 Live Meet",
            "scheduled_slot": "Live Meeting Link",
            "mode": "AMPRIORA Bridge Video Call",
            "mentor_notes": "",
            "status": "Confirmed",
            "_is_instant": True,
        }

    row = fetch_one(
        """
        SELECT ms.id, ms.mentor_user_id, ms.student_name, ms.sector, ms.topic,
               ms.scheduled_slot, ms.mode, ms.mentor_notes, ms.status,
               u.name AS mentor_name
        FROM mentor_sessions ms
        LEFT JOIN users u ON u.id = ms.mentor_user_id
        WHERE ms.id = %s
        """,
        (session_id,),
    )
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Mentorship session room not found.")

    role = str(user.get("role") or "").lower()
    uid = int(user["id"])
    uname = str(user.get("name") or "").strip().lower()
    sname = str(row.get("student_name") or "").strip().lower()
    student_match = bool(sname) and (
        uname == sname
        or (len(sname) >= 3 and uname.startswith(sname + " "))
        or (len(uname) >= 3 and sname.startswith(uname + " "))
    )
    mentor_id = row.get("mentor_user_id")
    mentor_match = (mentor_id is not None and int(mentor_id) == uid) or (mentor_id is None and role == "mentor")
    if role != "admin" and not student_match and not mentor_match:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only participants of this mentorship session can join this AMPRIORA Bridge room.",
        )
    row["_is_instant"] = False
    return row


def _resolve_host_and_status(
    session_id: str,
    row: dict,
    user: dict,
    client_id: str = "",
    as_host: bool = False,
) -> tuple[bool, str]:
    """Resolve whether caller is Host and return (is_host, access_status)."""
    uid = int(user["id"])
    role = str(user.get("role") or "").lower()
    cid = (client_id or "").strip()

    if not row.get("_is_instant"):
        mentor_id = row.get("mentor_user_id")
        is_session_host = (
            role == "admin"
            or (mentor_id is not None and int(mentor_id) == uid)
            or (mentor_id is None and role == "mentor")
        )
        if is_session_host:
            _ROOM_HOSTS[session_id] = {"user_id": uid, "client_id": cid or (_ROOM_HOSTS.get(session_id) or {}).get("client_id", ""), "name": user["name"]}
            if cid:
                _ROOM_ADMITTED[session_id].add(cid)
            return True, "admitted"
    else:
        host_rec = _ROOM_HOSTS.get(session_id)
        if as_host and not host_rec:
            _ROOM_HOSTS[session_id] = {"user_id": uid, "client_id": cid, "name": user["name"]}
            if cid:
                _ROOM_ADMITTED[session_id].add(cid)
            return True, "admitted"
        if host_rec:
            # Host matches exact client_id, OR same creator reserving before joining / rejoining after leaving
            if cid and host_rec.get("client_id") == cid:
                _ROOM_ADMITTED[session_id].add(cid)
                return True, "admitted"
            if int(host_rec.get("user_id", -1)) == uid:
                old_cid = host_rec.get("client_id", "")
                old_active = bool(
                    old_cid
                    and (
                        old_cid in _ROOM_WS_PEERS.get(session_id, {})
                        or old_cid in _ROOM_HTTP_PEERS.get(session_id, {})
                    )
                )
                if as_host or not old_cid or not old_active:
                    if cid:
                        host_rec["client_id"] = cid
                        _ROOM_ADMITTED[session_id].add(cid)
                    return True, "admitted"

    if cid and cid in _ROOM_DENIED.get(session_id, set()):
        return False, "denied"
    if cid and cid in _ROOM_ADMITTED.get(session_id, set()):
        return False, "admitted"
    return False, "waiting"


async def _notify_ws_peers(session_id: str, ev: dict, target_cid: str = "", host_only: bool = False) -> None:
    peers_snap = _active_peers_snapshot(session_id)
    host_cid = (_ROOM_HOSTS.get(session_id) or {}).get("client_id", "")
    for peer_cid, peer_info in list(_ROOM_WS_PEERS.get(session_id, {}).items()):
        if peer_cid == ev["sender_client_id"]:
            continue
        if target_cid and target_cid != peer_cid:
            continue
        if host_only and host_cid and peer_cid != host_cid:
            continue
        ws_conn: Optional[WebSocket] = peer_info.get("ws")
        if ws_conn is not None:
            try:
                await ws_conn.send_json(
                    {
                        "type": "signal",
                        "event": ev,
                        "peers": peers_snap,
                        "waiting_peers": list(_ROOM_WAITING.get(session_id, {}).values()) if peer_cid == host_cid else [],
                    }
                )
            except Exception:
                pass


def _build_ice_servers() -> list[dict[str, Any]]:
    servers: list[dict[str, Any]] = [
        {"urls": ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"]},
    ]
    if settings.TURN_SERVER_URL:
        turn_entry: dict[str, Any] = {"urls": [settings.TURN_SERVER_URL]}
        if settings.TURN_USERNAME:
            turn_entry["username"] = settings.TURN_USERNAME
        if settings.TURN_CREDENTIAL:
            turn_entry["credential"] = settings.TURN_CREDENTIAL
        servers.append(turn_entry)
    return servers


@router.get("/{session_id}/config")
def get_bridge_room_config(
    session_id: str,
    client_id: str = Query(default="", max_length=80),
    as_host: int = Query(default=0),
    user: dict = Depends(get_current_user),
) -> dict:
    """Return verified session details, host admission status, ICE servers, and peer presence."""
    row = _verify_room_access(session_id, user)
    is_host, access_status = _resolve_host_and_status(session_id, row, user, client_id=client_id, as_host=bool(as_host))
    _prune_room_state(session_id)
    return {
        "ok": True,
        "room_id": row["id"],
        "is_host": is_host,
        "access_status": access_status,
        "session": {
            "id": row["id"],
            "mentor_user_id": row.get("mentor_user_id"),
            "mentor_name": row.get("mentor_name") or "Meeting Host",
            "student_name": row.get("student_name") or "Participant",
            "sector": row.get("sector") or "Tech",
            "topic": row.get("topic") or "1-on-1 Mentorship",
            "scheduled_slot": row.get("scheduled_slot") or "Live Session",
            "mode": row.get("mode") or "AMPRIORA Bridge",
            "mentor_notes": row.get("mentor_notes") or "",
            "status": row.get("status") or "Confirmed",
        },
        "ice_servers": _build_ice_servers(),
        "peers": _active_peers_snapshot(session_id) if access_status == "admitted" else [],
        "waiting_peers": list(_ROOM_WAITING.get(session_id, {}).values()) if is_host else [],
        "latest_seq": _ROOM_SEQ.get(session_id, 0),
    }


@router.post("/{session_id}/knock")
async def knock_bridge_room(
    session_id: str,
    payload: BridgeKnockInput,
    user: dict = Depends(get_current_user),
) -> dict:
    """Request Host admission into an AMPRIORA Bridge waiting room."""
    row = _verify_room_access(session_id, user)
    cid = payload.client_id.strip()
    is_host, access_status = _resolve_host_and_status(session_id, row, user, client_id=cid, as_host=False)
    if is_host or access_status == "admitted":
        return {"ok": True, "access_status": "admitted", "is_host": is_host}
    if access_status == "denied":
        return {"ok": False, "access_status": "denied", "is_host": False}

    shown_name = (payload.display_name or user["name"]).strip()[:80]
    _ROOM_WAITING[session_id][cid] = {
        "client_id": cid,
        "user_id": int(user["id"]),
        "name": shown_name,
        "role": user["role"],
        "ts": time.time(),
    }
    ev = _append_room_event(
        session_id=session_id,
        sender_client_id=cid,
        user=user,
        signal_type="join-request",
        payload={"name": shown_name, "display_name": shown_name, "client_id": cid},
        display_name=shown_name,
    )
    await _notify_ws_peers(session_id, ev, host_only=True)
    return {"ok": True, "access_status": "waiting", "is_host": False}


@router.post("/{session_id}/admit")
async def admit_or_deny_guest(
    session_id: str,
    payload: BridgeAdmitInput,
    user: dict = Depends(get_current_user),
) -> dict:
    """Host approves or denies a guest waiting to enter AMPRIORA Bridge."""
    row = _verify_room_access(session_id, user)
    cid = payload.client_id.strip()
    is_host, _ = _resolve_host_and_status(session_id, row, user, client_id=cid, as_host=False)
    if not is_host:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only the meeting host can admit or deny participants.")

    target_cid = payload.target_client_id.strip()
    _ROOM_WAITING.get(session_id, {}).pop(target_cid, None)
    if payload.decision == "admit":
        _ROOM_DENIED.get(session_id, set()).discard(target_cid)
        _ROOM_ADMITTED[session_id].add(target_cid)
    else:
        _ROOM_ADMITTED.get(session_id, set()).discard(target_cid)
        _ROOM_DENIED[session_id].add(target_cid)

    ev = _append_room_event(
        session_id=session_id,
        sender_client_id=cid,
        user=user,
        signal_type="admit-decision",
        payload={"target_client_id": target_cid, "decision": payload.decision},
        target_client_id=target_cid,
        display_name=user["name"],
    )
    await _notify_ws_peers(session_id, ev, target_cid=target_cid)
    return {
        "ok": True,
        "decision": payload.decision,
        "waiting_peers": list(_ROOM_WAITING.get(session_id, {}).values()),
    }


@router.post("/{session_id}/signal")
async def post_bridge_signal(
    session_id: str,
    payload: BridgeSignalInput,
    user: dict = Depends(get_current_user),
) -> dict:
    """REST signaling + live chat fallback (only admitted peers or Host may signal)."""
    row = _verify_room_access(session_id, user)
    cid = payload.client_id.strip()
    is_host, access_status = _resolve_host_and_status(session_id, row, user, client_id=cid, as_host=False)
    if payload.signal_type not in ("leave", "knock") and not is_host and access_status != "admitted":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Waiting for host admission before signaling.")

    shown_name = (payload.display_name or (payload.payload or {}).get("display_name") or user["name"]).strip()[:80]
    if payload.signal_type == "leave":
        _ROOM_HTTP_PEERS.get(session_id, {}).pop(cid, None)
        _ROOM_WAITING.get(session_id, {}).pop(cid, None)
        host_rec = _ROOM_HOSTS.get(session_id)
        if host_rec and host_rec.get("client_id") == cid:
            host_rec["client_id"] = ""
    else:
        _ROOM_HTTP_PEERS[session_id][cid] = {
            "user_id": int(user["id"]),
            "name": shown_name,
            "role": user["role"],
            "last_seen": time.time(),
        }

    ev = _append_room_event(
        session_id=session_id,
        sender_client_id=cid,
        user=user,
        signal_type=payload.signal_type.strip()[:40],
        payload=payload.payload,
        target_client_id=payload.target_client_id.strip()[:80],
        display_name=shown_name,
    )
    await _notify_ws_peers(session_id, ev, target_cid=ev["target_client_id"])
    return {"ok": True, "seq": ev["seq"], "peers": _active_peers_snapshot(session_id)}


@router.get("/{session_id}/signals")
def poll_bridge_signals(
    session_id: str,
    client_id: str = Query(..., min_length=2, max_length=80),
    after_seq: int = Query(default=0, ge=0),
    display_name: str = Query(default="", max_length=80),
    user: dict = Depends(get_current_user),
) -> dict:
    """Poll missed signals/admission decisions after `after_seq` and return waiting room status."""
    row = _verify_room_access(session_id, user)
    cid = client_id.strip()
    is_host, access_status = _resolve_host_and_status(session_id, row, user, client_id=cid, as_host=False)
    shown_name = (display_name or _ROOM_HTTP_PEERS.get(session_id, {}).get(cid, {}).get("name") or user["name"]).strip()[:80]
    if is_host or access_status == "admitted":
        _ROOM_HTTP_PEERS[session_id][cid] = {
            "user_id": int(user["id"]),
            "name": shown_name,
            "role": user["role"],
            "last_seen": time.time(),
        }
    elif access_status == "waiting" and cid in _ROOM_WAITING.get(session_id, {}):
        _ROOM_WAITING[session_id][cid]["ts"] = time.time()
    _prune_room_state(session_id)

    events = [
        ev
        for ev in _ROOM_EVENTS.get(session_id, [])
        if ev["seq"] > after_seq
        and ev["sender_client_id"] != cid
        and (not ev["target_client_id"] or ev["target_client_id"] == cid)
        and (is_host or access_status == "admitted" or ev["signal_type"] == "admit-decision")
    ]
    return {
        "ok": True,
        "is_host": is_host,
        "access_status": access_status,
        "events": events,
        "latest_seq": _ROOM_SEQ.get(session_id, after_seq),
        "peers": _active_peers_snapshot(session_id) if (is_host or access_status == "admitted") else [],
        "waiting_peers": list(_ROOM_WAITING.get(session_id, {}).values()) if is_host else [],
    }


@router.websocket("/ws/{session_id}")
async def bridge_websocket_endpoint(
    websocket: WebSocket,
    session_id: str,
    token: str = Query(default=""),
    client_id: str = Query(default=""),
    display_name: str = Query(default=""),
    as_host: int = Query(default=0),
) -> None:
    """Real-time WebSocket signaling channel for AMPRIORA Bridge rooms (Host Admit enforced)."""
    user = resolve_user_from_token(token.strip())
    if not user:
        await websocket.close(code=4401)
        return
    try:
        row = _verify_room_access(session_id, user)
    except HTTPException:
        await websocket.close(code=4403)
        return

    cid = (client_id or f"ws-{user['id']}-{int(time.time() * 1000)}").strip()[:80]
    shown_name = (display_name or user["name"]).strip()[:80]
    is_host, access_status = _resolve_host_and_status(session_id, row, user, client_id=cid, as_host=bool(as_host))

    await websocket.accept()
    _ROOM_WS_PEERS[session_id][cid] = {
        "ws": websocket,
        "user_id": int(user["id"]),
        "name": shown_name,
        "role": user["role"],
    }

    if is_host or access_status == "admitted":
        join_ev = _append_room_event(
            session_id,
            cid,
            user,
            "peer-joined",
            {"name": shown_name, "display_name": shown_name, "role": user["role"]},
            display_name=shown_name,
        )
        peers_now = _active_peers_snapshot(session_id)
        await websocket.send_json(
            {
                "type": "welcome",
                "client_id": cid,
                "is_host": is_host,
                "access_status": "admitted",
                "peers": peers_now,
                "waiting_peers": list(_ROOM_WAITING.get(session_id, {}).values()) if is_host else [],
                "latest_seq": join_ev["seq"],
            }
        )
        await _notify_ws_peers(session_id, join_ev)
    else:
        await websocket.send_json(
            {
                "type": "welcome",
                "client_id": cid,
                "is_host": False,
                "access_status": access_status,
                "peers": [],
                "waiting_peers": [],
                "latest_seq": _ROOM_SEQ.get(session_id, 0),
            }
        )

    try:
        while True:
            data = await websocket.receive_json()
            sig_type = str(data.get("signal_type") or "").strip()[:40]
            if not sig_type:
                continue
            target_cid = str(data.get("target_client_id") or "").strip()[:80]
            sig_payload = data.get("payload") if isinstance(data.get("payload"), dict) else {}
            ev_name = str(data.get("display_name") or sig_payload.get("display_name") or shown_name).strip()[:80]
            if ev_name:
                _ROOM_WS_PEERS[session_id][cid]["name"] = ev_name
            if sig_type == "ping":
                _, cur_acc = _resolve_host_and_status(session_id, row, user, client_id=cid, as_host=False)
                await websocket.send_json(
                    {
                        "type": "pong",
                        "access_status": cur_acc,
                        "peers": _active_peers_snapshot(session_id) if (is_host or cur_acc == "admitted") else [],
                        "waiting_peers": list(_ROOM_WAITING.get(session_id, {}).values()) if is_host else [],
                    }
                )
                continue

            _, cur_acc = _resolve_host_and_status(session_id, row, user, client_id=cid, as_host=False)
            if sig_type != "knock" and not is_host and cur_acc != "admitted":
                continue

            ev = _append_room_event(session_id, cid, user, sig_type, sig_payload, target_client_id=target_cid, display_name=ev_name)
            await _notify_ws_peers(session_id, ev, target_cid=target_cid, host_only=(sig_type == "join-request"))
    except WebSocketDisconnect:
        pass
    except Exception:
        pass
    finally:
        _ROOM_WS_PEERS.get(session_id, {}).pop(cid, None)
        _ROOM_HTTP_PEERS.get(session_id, {}).pop(cid, None)
        _ROOM_WAITING.get(session_id, {}).pop(cid, None)
        host_rec = _ROOM_HOSTS.get(session_id)
        if host_rec and host_rec.get("client_id") == cid:
            host_rec["client_id"] = ""
        leave_ev = _append_room_event(session_id, cid, user, "peer-left", {"name": shown_name, "display_name": shown_name, "role": user["role"]}, display_name=shown_name)
        await _notify_ws_peers(session_id, leave_ev)
