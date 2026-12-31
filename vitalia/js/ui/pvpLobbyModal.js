/**
 * pvpLobbyModal.js
 * 同じWi-Fiで対戦（LANルームマッチ）ロビー画面
 * - 部屋をつくる（4桁ルームコード発行＆待機）
 * - 部屋に入る（Wi-Fi内の待機中ルーム一覧からワンタップ参加 ／ 4桁コード入力）
 */
import { ELEMENTS, getCardById, validateDeckCards } from '../data/cards.js?v=78';
import {
  checkLanPvpServer,
  createLanRoom,
  extractDeckFlairs,
  joinLanRoom,
  listLanRooms
} from '../network/lanPvpClient.js?v=78';
import { saveGameState } from '../storage/gameStorage.js?v=78';
import { SFX } from './sound.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function openLanPvpLobbyModal({
  gameState,
  playerDeck,
  onMatchReady,
  onToast
}) {
  document.querySelector('.pvp-lobby-modal')?.remove();

  const deckCheck = validateDeckCards(playerDeck?.cards || []);
  const leader = getCardById(playerDeck?.leaderId);
  const elMeta = ELEMENTS[leader?.element];

  let activeTab = 'host'; // 'host' | 'join'
  let serverInfo = null; // null(checking) | { available, lanUrl, ... }
  let waitingRooms = [];
  let hostingSession = null;
  let busy = false;
  let closed = false;
  let roomPollTimer = null;
  let codeInputVal = '';
  let errorMsg = '';

  const modal = document.createElement('div');
  modal.className = 'detail-modal pvp-lobby-modal';
  document.body.appendChild(modal);

  const stopPolling = () => {
    if (roomPollTimer) {
      clearInterval(roomPollTimer);
      roomPollTimer = null;
    }
  };

  const cleanupAndClose = async (keepSession = false) => {
    if (closed) return;
    closed = true;
    stopPolling();
    if (!keepSession && hostingSession) {
      const s = hostingSession;
      hostingSession = null;
      await s.leave('cancelled');
    }
    modal.remove();
  };

  const buildMyProfile = () => {
    const cleanName = (gameState.playerName || '').trim() || 'チャレンジャー';
    return {
      name: cleanName,
      leaderId: playerDeck.leaderId,
      deck: [...playerDeck.cards],
      flairs: extractDeckFlairs(gameState, playerDeck)
    };
  };

  const refreshServerAndRooms = async (silent = false) => {
    const info = await checkLanPvpServer();
    if (closed) return;
    serverInfo = info;
    if (info.available) {
      const list = await listLanRooms();
      if (!closed && list.ok) {
        waitingRooms = list.rooms;
      }
    } else {
      waitingRooms = [];
    }
    if (!silent) render();
    else renderJoinRoomsOnly();
  };

  const renderJoinRoomsOnly = () => {
    const listBox = modal.querySelector('#pvpWaitingRoomsList');
    if (!listBox) return;
    listBox.innerHTML = buildWaitingRoomsHtml();
    bindRoomJoinButtons(listBox);
  };

  const buildWaitingRoomsHtml = () => {
    if (!serverInfo?.available) return '';
    if (waitingRooms.length === 0) {
      return `<div class="pvp-empty-rooms">現在、同じWi-Fi内で待機中のルームはありません。<br>相手が「部屋をつくる」を押すとここに表示されます！</div>`;
    }
    return waitingRooms.map((r) => {
      const ld = getCardById(r.hostLeaderId);
      const ldEl = ELEMENTS[ld?.element];
      return `
        <div class="pvp-room-row">
          <div class="pvp-room-meta">
            <div class="pvp-room-code-tag">#${escapeHtml(r.code)}</div>
            <div class="pvp-room-host-info">
              <strong>${escapeHtml(r.hostName)}</strong>
              <small>${ldEl?.icon || '👑'} ${escapeHtml(ld?.name || 'リーダー')}</small>
            </div>
          </div>
          <button type="button" class="btn-gold-sm" data-quick-join="${escapeHtml(r.code)}" ${busy || !deckCheck.ok ? 'disabled' : ''}>
            ⚔️ 参加
          </button>
        </div>
      `;
    }).join('');
  };

  const doJoinRoom = async (code) => {
    const clean = String(code || '').trim();
    if (!clean) {
      errorMsg = '4桁のルーム番号を入力してください';
      render();
      return;
    }
    if (!deckCheck.ok) {
      errorMsg = `デッキエラー：${deckCheck.reason}`;
      render();
      return;
    }
    busy = true;
    errorMsg = '';
    render();

    const res = await joinLanRoom(clean, buildMyProfile());
    if (closed) {
      if (res.ok) res.session.leave('cancelled');
      return;
    }
    busy = false;
    if (!res.ok) {
      errorMsg = res.error || 'ルームに参加できませんでした';
      render();
      return;
    }
    SFX.rareReveal(4);
    await cleanupAndClose(true);
    onMatchReady?.(res.session);
  };

  const doCreateRoom = async () => {
    if (!deckCheck.ok) {
      errorMsg = `デッキエラー：${deckCheck.reason}`;
      render();
      return;
    }
    busy = true;
    errorMsg = '';
    render();

    const res = await createLanRoom(buildMyProfile());
    if (closed) {
      if (res.ok) res.session.leave('cancelled');
      return;
    }
    busy = false;
    if (!res.ok) {
      errorMsg = res.error || 'ルーム作成に失敗しました';
      render();
      return;
    }

    hostingSession = res.session;
    SFX.energy();
    hostingSession.onPeerJoined(async () => {
      if (closed) return;
      const matched = hostingSession;
      hostingSession = null;
      SFX.rareReveal(5);
      await cleanupAndClose(true);
      onMatchReady?.(matched);
    });
    render();
  };

  const bindRoomJoinButtons = (container) => {
    container.querySelectorAll('[data-quick-join]').forEach((btn) => {
      btn.addEventListener('click', () => {
        SFX.tap();
        doJoinRoom(btn.dataset.quickJoin);
      });
    });
  };

  const render = () => {
    if (closed) return;
    const isChecking = serverInfo === null;
    const isAvailable = Boolean(serverInfo?.available);
    const lanUrl = serverInfo?.lanUrl || window.location.origin;

    modal.innerHTML = `
      <div class="detail-dialog pvp-lobby-dialog">
        <button class="detail-close" id="pvpLobbyCloseX" aria-label="閉じる">✕</button>
        <div class="pvp-lobby-head">
          <span class="pvp-wifi-badge">📡 同じWi-Fi対戦</span>
          <h2 class="section-title" style="margin:6px 0 2px;">LAN ルームマッチ</h2>
          <div class="section-sub">同じWi-Fiのスマホ同士・PCとスマホでリアルタイムPvP！</div>
        </div>

        <div class="pvp-server-banner ${isChecking ? 'is-checking' : isAvailable ? 'is-ok' : 'is-offline'}">
          ${isChecking
            ? `<div>⏳ Wi-Fi対戦サーバーを確認中…</div>`
            : isAvailable
              ? `
                <div class="pvp-sv-top">
                  <strong>🟢 Wi-Fi対戦サーバー接続OK</strong>
                  <button type="button" class="btn-ghost-sm" id="pvpCopyUrlBtn">📋 URLコピー</button>
                </div>
                <div class="pvp-sv-url">相手の端末で開くURL：<code>${escapeHtml(lanUrl)}</code></div>
              `
              : `
                <div><strong>⚪ Wi-Fi対戦サーバー未接続</strong></div>
                <div class="pvp-sv-help">PCで <code>python start_local.py</code> を起動し、同じWi-Fiのスマホから表示URL（<code>http://192.168.x.x:8085</code>）を開くと対戦できます！</div>
              `}
        </div>

        <div class="pvp-self-card">
          <label class="pvp-name-row">
            <span>対戦ネーム</span>
            <input
              type="text"
              class="text-input pvp-name-input"
              id="pvpPlayerNameInput"
              value="${escapeHtml(gameState.playerName || 'チャレンジャー')}"
              maxlength="14"
              ${hostingSession ? 'disabled' : ''}
            >
          </label>
          <div class="pvp-deck-summary">
            <span>${elMeta?.icon || '👑'} <strong>${escapeHtml(playerDeck?.name || 'デッキ')}</strong>（${escapeHtml(leader?.name || '')}）</span>
            <span class="pvp-deck-status ${deckCheck.ok ? 'is-ok' : 'is-ng'}">
              ${deckCheck.ok ? '20枚 OK' : `⚠ ${escapeHtml(deckCheck.reason)}`}
            </span>
          </div>
        </div>

        ${errorMsg ? `<div class="pvp-error-box">⚠ ${escapeHtml(errorMsg)}</div>` : ''}

        ${hostingSession ? `
          <div class="pvp-waiting-box">
            <div class="pvp-wait-label">相手の参加を待っています…</div>
            <div class="pvp-room-code-big">${escapeHtml(hostingSession.code)}</div>
            <div class="pvp-wait-guide">
              相手端末で <strong>「部屋に入る」</strong> を開き、<br>
              ルーム番号 <strong>${escapeHtml(hostingSession.code)}</strong> を選ぶだけで即バトル開始！
            </div>
            <div class="pvp-wait-pulse"><span class="pvp-dot"></span> Wi-Fi待機中（このままお待ちください）</div>
            <button type="button" class="btn-secondary" id="pvpCancelRoomBtn">部屋を閉じて戻る</button>
          </div>
        ` : `
          <div class="pvp-mode-tabs">
            <button type="button" class="pvp-mode-tab ${activeTab === 'host' ? 'is-active' : ''}" data-pvp-tab="host">
              🏠 部屋をつくる
            </button>
            <button type="button" class="pvp-mode-tab ${activeTab === 'join' ? 'is-active' : ''}" data-pvp-tab="join">
              🚪 部屋に入る ${waitingRooms.length > 0 ? `<span class="pvp-tab-count">${waitingRooms.length}</span>` : ''}
            </button>
          </div>

          ${activeTab === 'host' ? `
            <div class="pvp-tab-panel">
              <div class="pvp-panel-desc">
                4桁のルーム番号を発行して相手を待ちます。<br>
                同じPCの別ブラウザタブ同士でもすぐ試せます！
              </div>
              <button
                type="button"
                class="btn-gold"
                id="pvpCreateRoomBtn"
                ${!isAvailable || !deckCheck.ok || busy ? 'disabled' : ''}
              >
                ${busy ? '⏳ ルーム作成中…' : '🏠 ルームを作成して待機する'}
              </button>
            </div>
          ` : `
            <div class="pvp-tab-panel">
              <div class="pvp-rooms-head">
                <span>📡 同じWi-Fiの待機中ルーム</span>
                <button type="button" class="btn-ghost-sm" id="pvpRefreshRoomsBtn" ${!isAvailable ? 'disabled' : ''}>🔄 更新</button>
              </div>
              <div class="pvp-waiting-rooms-list" id="pvpWaitingRoomsList">
                ${buildWaitingRoomsHtml()}
              </div>
              <div class="pvp-code-join-box">
                <div class="pvp-code-label">または4桁のルーム番号を入力して参加</div>
                <div class="pvp-code-row">
                  <input
                    type="text"
                    inputmode="numeric"
                    autocomplete="off"
                    class="text-input pvp-code-input"
                    id="pvpCodeInput"
                    placeholder="例: 4829"
                    maxlength="5"
                    value="${escapeHtml(codeInputVal)}"
                    ${!isAvailable || busy ? 'disabled' : ''}
                  >
                  <button
                    type="button"
                    class="btn-primary pvp-join-submit-btn"
                    id="pvpJoinByCodeBtn"
                    ${!isAvailable || !deckCheck.ok || busy ? 'disabled' : ''}
                  >
                    ${busy ? '接続中…' : '参加'}
                  </button>
                </div>
              </div>
            </div>
          `}
        `}
      </div>
    `;

    modal.querySelector('#pvpLobbyCloseX')?.addEventListener('click', () => {
      SFX.tap();
      cleanupAndClose(false);
    });

    modal.querySelector('#pvpCopyUrlBtn')?.addEventListener('click', async () => {
      SFX.tap();
      try {
        await navigator.clipboard?.writeText(lanUrl);
        onToast?.(`📋 接続URLをコピーしました：${lanUrl}`);
      } catch {
        onToast?.(`相手の端末で ${lanUrl} を開いてください`);
      }
    });

    modal.querySelector('#pvpPlayerNameInput')?.addEventListener('change', (e) => {
      gameState.playerName = e.target.value.trim() || 'チャレンジャー';
      saveGameState(gameState);
    });

    modal.querySelectorAll('[data-pvp-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = btn.dataset.pvpTab;
        if (next === activeTab) return;
        SFX.tap();
        activeTab = next;
        errorMsg = '';
        render();
        if (activeTab === 'join') refreshServerAndRooms(true);
      });
    });

    modal.querySelector('#pvpCreateRoomBtn')?.addEventListener('click', () => {
      SFX.tap();
      doCreateRoom();
    });

    modal.querySelector('#pvpCancelRoomBtn')?.addEventListener('click', async () => {
      SFX.tap();
      if (hostingSession) {
        const s = hostingSession;
        hostingSession = null;
        await s.leave('cancelled');
      }
      render();
    });

    modal.querySelector('#pvpRefreshRoomsBtn')?.addEventListener('click', () => {
      SFX.tap();
      refreshServerAndRooms(false);
    });

    const listEl = modal.querySelector('#pvpWaitingRoomsList');
    if (listEl) bindRoomJoinButtons(listEl);

    const codeEl = modal.querySelector('#pvpCodeInput');
    codeEl?.addEventListener('input', (e) => {
      codeInputVal = e.target.value.replace(/[^0-9]/g, '').slice(0, 5);
      e.target.value = codeInputVal;
    });
    codeEl?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        doJoinRoom(codeInputVal);
      }
    });

    modal.querySelector('#pvpJoinByCodeBtn')?.addEventListener('click', () => {
      SFX.tap();
      doJoinRoom(codeInputVal);
    });
  };

  modal.addEventListener('click', (e) => {
    if (e.target === modal && !hostingSession) {
      SFX.tap();
      cleanupAndClose(false);
    }
  });

  render();
  refreshServerAndRooms(false);
  roomPollTimer = setInterval(() => {
    if (!closed && !hostingSession && activeTab === 'join') {
      refreshServerAndRooms(true);
    }
  }, 2500);
}
