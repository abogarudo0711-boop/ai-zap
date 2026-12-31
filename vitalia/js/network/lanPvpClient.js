/**
 * lanPvpClient.js
 * 同一Wi-Fi（start_local.py）リアルタイムPvP通信クライアント（SSE + POST）
 * 将来 Cloudflare / Firebase / Supabase へ移行する際も、この層を差し替えるだけでバトル画面はそのまま動作する設計。
 */
import { getFlairTier } from '../storage/gameStorage.js?v=78';

/** デッキ＆リーダーに含まれるカードの加工ランク（0〜2）を相手表示用に抽出 */
export function extractDeckFlairs(gameState, deck) {
  const flairs = {};
  if (!gameState || !deck) return flairs;
  const ids = [deck.leaderId, ...(deck.cards || [])].filter(Boolean);
  for (const cid of ids) {
    const tier = getFlairTier(gameState, cid);
    if (tier > 0) flairs[cid] = tier;
  }
  return flairs;
}

/** 同一Wi-Fi対戦サーバー（start_local.py）が稼働しているか確認 */
export async function checkLanPvpServer() {
  try {
    const res = await fetch('/api/pvp/info', { cache: 'no-store' });
    if (!res.ok) return { available: false };
    const data = await res.json();
    if (!data?.ok) return { available: false };
    return {
      available: true,
      mode: data.mode || 'lan',
      lanIp: data.lanIp || '',
      lanUrl: data.lanUrl || window.location.origin,
      port: data.port || '',
      waitingCount: data.waitingCount || 0
    };
  } catch {
    return { available: false };
  }
}

/** 同じWi-Fi内で対戦相手を待っているルーム一覧を取得 */
export async function listLanRooms() {
  try {
    const res = await fetch('/api/pvp/rooms', { cache: 'no-store' });
    if (!res.ok) return { ok: false, rooms: [] };
    const data = await res.json();
    return { ok: Boolean(data?.ok), rooms: Array.isArray(data?.rooms) ? data.rooms : [] };
  } catch {
    return { ok: false, rooms: [] };
  }
}

export class LanPvpSession {
  constructor({ code, token, role, selfProfile, peerProfile = null }) {
    this.code = code;
    this.token = token;
    this.role = role; // 'host' | 'guest'
    this.selfProfile = selfProfile;
    this.peerProfile = peerProfile;
    this.lastSeq = 0;
    this.closed = false;
    this.es = null;
    this.reconnectTimer = null;
    this.connectionState = 'connecting'; // 'connecting' | 'open' | 'reconnecting' | 'closed'

    this._msgHandlers = new Set();
    this._joinHandlers = new Set();
    this._leftHandlers = new Set();
    this._statusHandlers = new Set();
    this._pendingMessages = [];
    this._pendingPeerJoined = null;
    this._pendingPeerLeft = null;

    this._handlePageHide = () => {
      if (this.closed) return;
      try {
        const blob = new Blob(
          [JSON.stringify({ code: this.code, token: this.token, reason: 'disconnect' })],
          { type: 'application/json' }
        );
        navigator.sendBeacon?.('/api/pvp/leave', blob);
      } catch {
        // ignore
      }
    };
    window.addEventListener('pagehide', this._handlePageHide);
  }

  _setStatus(next) {
    if (this.connectionState === next) return;
    this.connectionState = next;
    this._statusHandlers.forEach((fn) => {
      try { fn(next); } catch (err) { console.error(err); }
    });
  }

  onMessage(fn) {
    this._msgHandlers.add(fn);
    // リスナー登録前に届いたメッセージがあれば即座に流し込む（取りこぼし防止）
    if (this._pendingMessages.length > 0) {
      const queued = this._pendingMessages.splice(0, this._pendingMessages.length);
      for (const msg of queued) {
        try { fn(msg); } catch (err) { console.error(err); }
      }
    }
    return () => this._msgHandlers.delete(fn);
  }

  onPeerJoined(fn) {
    this._joinHandlers.add(fn);
    if (this._pendingPeerJoined) {
      const prof = this._pendingPeerJoined;
      this._pendingPeerJoined = null;
      try { fn(prof); } catch (err) { console.error(err); }
    }
    return () => this._joinHandlers.delete(fn);
  }

  onPeerLeft(fn) {
    this._leftHandlers.add(fn);
    if (this._pendingPeerLeft) {
      const info = this._pendingPeerLeft;
      this._pendingPeerLeft = null;
      try { fn(info); } catch (err) { console.error(err); }
    }
    return () => this._leftHandlers.delete(fn);
  }

  onStatusChange(fn) {
    this._statusHandlers.add(fn);
    return () => this._statusHandlers.delete(fn);
  }

  connect() {
    if (this.closed) return;
    if (this.es) {
      try { this.es.close(); } catch {}
      this.es = null;
    }

    const url = `/api/pvp/stream?code=${encodeURIComponent(this.code)}&token=${encodeURIComponent(this.token)}&sinceSeq=${this.lastSeq}`;
    const es = new EventSource(url);
    this.es = es;

    es.onopen = () => {
      if (this.closed) return;
      this._setStatus('open');
    };

    es.addEventListener('peer_joined', (ev) => {
      if (this.closed) return;
      try {
        const parsed = JSON.parse(ev.data);
        if (parsed.seq <= this.lastSeq) return;
        this.lastSeq = parsed.seq;
        const guest = parsed.data?.guest || null;
        this.peerProfile = guest;
        if (this._joinHandlers.size === 0) {
          this._pendingPeerJoined = guest;
        } else {
          this._joinHandlers.forEach((fn) => fn(guest));
        }
      } catch (err) {
        console.error('peer_joined parse error:', err);
      }
    });

    es.addEventListener('peer_msg', (ev) => {
      if (this.closed) return;
      try {
        const parsed = JSON.parse(ev.data);
        if (parsed.seq <= this.lastSeq) return;
        this.lastSeq = parsed.seq;
        const msg = parsed.data?.msg;
        if (this._msgHandlers.size === 0) {
          this._pendingMessages.push(msg);
        } else {
          this._msgHandlers.forEach((fn) => fn(msg));
        }
      } catch (err) {
        console.error('peer_msg parse error:', err);
      }
    });

    es.addEventListener('peer_left', (ev) => {
      if (this.closed) return;
      let info = { who: 'peer', reason: 'left' };
      try {
        const parsed = JSON.parse(ev.data);
        if (parsed.seq > this.lastSeq) this.lastSeq = parsed.seq;
        info = parsed.data || info;
      } catch {}
      this.closeLocal();
      if (this._leftHandlers.size === 0) {
        this._pendingPeerLeft = info;
      } else {
        this._leftHandlers.forEach((fn) => fn(info));
      }
    });

    es.onerror = () => {
      if (this.closed) return;
      this._setStatus('reconnecting');
      try { es.close(); } catch {}
      if (this.es === es) this.es = null;
      if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
      this.reconnectTimer = setTimeout(() => {
        this.reconnectTimer = null;
        if (!this.closed) this.connect();
      }, 1200);
    };
  }

  async send(msg) {
    if (this.closed) return { ok: false, error: '接続が終了しています' };
    try {
      const res = await fetch('/api/pvp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: this.code,
          token: this.token,
          msg
        })
      });
      const data = await res.json().catch(() => ({ ok: false }));
      return data;
    } catch (err) {
      return { ok: false, error: err?.message || '通信エラー' };
    }
  }

  closeLocal() {
    if (this.closed) return;
    this.closed = true;
    this._setStatus('closed');
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.es) {
      try { this.es.close(); } catch {}
      this.es = null;
    }
    window.removeEventListener('pagehide', this._handlePageHide);
  }

  async leave(reason = 'left') {
    const wasClosed = this.closed;
    this.closeLocal();
    if (wasClosed) return;
    try {
      await fetch('/api/pvp/leave', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: this.code,
          token: this.token,
          reason
        })
      });
    } catch {
      // ignore
    }
  }
}

export async function createLanRoom(profile) {
  const res = await fetch('/api/pvp/rooms', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ profile })
  });
  const data = await res.json().catch(() => ({ ok: false, error: 'サーバー通信に失敗しました' }));
  if (!res.ok || !data.ok) {
    return { ok: false, error: data.error || 'ルーム作成に失敗しました' };
  }
  const session = new LanPvpSession({
    code: data.code,
    token: data.token,
    role: 'host',
    selfProfile: profile
  });
  session.connect();
  return { ok: true, session };
}

export async function joinLanRoom(code, profile) {
  const res = await fetch('/api/pvp/rooms/join', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code: String(code || '').trim(), profile })
  });
  const data = await res.json().catch(() => ({ ok: false, error: 'サーバー通信に失敗しました' }));
  if (!res.ok || !data.ok) {
    return { ok: false, error: data.error || 'ルーム参加に失敗しました' };
  }
  const session = new LanPvpSession({
    code: data.code,
    token: data.token,
    role: 'guest',
    selfProfile: profile,
    peerProfile: data.host || null
  });
  session.connect();
  return { ok: true, session };
}
