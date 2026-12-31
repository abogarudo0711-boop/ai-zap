/**
 * app.js
 * VITALIA — Vital Card Arena メインコントローラー
 */
import { CARDS, ELEMENTS, PACKS, PACK_RATES, RARITIES, getCardById, validateDeckCards } from '../data/cards.js?v=78';
import { DUNGEON_BUFFS, MAOU_DECKS, SOLO_STAGES, getDungeonEncounter, resolveMaouStage } from '../data/stages.js?v=78';
import {
  createDefaultState,
  ensureDeckSlots,
  exportSaveJson,
  getActiveDeck,
  importSaveJson,
  loadGameState,
  saveGameState,
  setActiveDeckId
} from '../storage/gameStorage.js?v=78';
import {
  AIZAP_SYNC_ENABLED,
  MAX_FREE_PACKS,
  PACK_COST_VP,
  formatRemainingTime,
  refreshFreePacks,
  syncAiZapRewards
} from '../storage/vitalBridge.js?v=78';
import { launchBattleModal } from './battleView.js?v=78';
import { openCardDetailModal, renderCollectionTab, renderDeckTab } from './collectionView.js?v=78';
import { startPackOpeningOverlay } from './packOpening.js?v=78';
import { openLanPvpLobbyModal } from './pvpLobbyModal.js?v=78';
import { SFX, setSoundEnabled } from './sound.js';
import { buildTypeMiniStripHtml, openTypeChartModal } from './typeChartModal.js?v=78';

let state = loadGameState();
let currentTab = 'pack';
let selectedPackId = PACKS[0].id;
let selectedMaouMode = 'random'; // 'random' | 'pump' | 'nutri' | 'recovery' | 'metabo' | 'cheat'
let collectionFilter = { element: 'all', onlyOwned: false };
let deckFilter = { kind: 'all', element: 'all', onlyInDeck: false };
let lastAiZapResult = { connected: false, earnedVp: 0 };

const appMain = document.getElementById('appMain');
const headerVp = document.getElementById('headerVp');
const packNavBadge = document.getElementById('packNavBadge');

function showToast(message) {
  document.querySelector('.toast-global')?.remove();
  const el = document.createElement('div');
  el.className = 'toast-global';
  el.textContent = message;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2600);
}

function updateHeader() {
  refreshFreePacks(state);
  headerVp.textContent = state.vitalPoints;
  const hasFreeOrClaimable =
    state.packTimer.freePacks > 0 ||
    (state.dailyMissions?.items || []).some((m) => m.progress >= m.target && !m.claimed);
  packNavBadge.hidden = !hasFreeOrClaimable;
}

function inspectCard(card) {
  openCardDetailModal(card, state, () => {
    updateHeader();
    renderCurrentTab();
  });
}

function openPackRatesModal() {
  const modal = document.createElement('div');
  modal.className = 'detail-modal';
  modal.innerHTML = `
    <div class="detail-dialog">
      <button class="detail-close" id="closeRatesBtn">✕</button>
      <h2 class="section-title" style="margin-bottom:2px;">📊 第1弾パック 提供割合（排出率）</h2>
      <div class="section-sub" style="text-align:center;">1パック5枚入り（5枚目はレア以上確定！）</div>
      <div class="rates-table-wrap">
        ${PACK_RATES.map((slot) => `
          <div class="rate-slot-card">
            <div class="rate-slot-title">${slot.slot}</div>
            <div class="rate-rows">
              ${slot.rates.map((r) => {
                const info = RARITIES[r.rarity];
                return `
                  <div class="rate-row">
                    <span style="color:${info.color};font-weight:900;">${info.symbol} ${info.label}</span>
                    <strong>${r.pct}%</strong>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        `).join('')}
        <div class="rate-summary-note">
          <strong>1パック（5枚）あたりの目安：</strong><br>
          ・R以上：<strong>100%確定</strong><br>
          ・★APEX以上：<strong>約48.4%</strong>（約2パックに1枚）<br>
          ・★★SP以上：<strong>約19.4%</strong>（約5パックに1枚）<br>
          ・🏆LR（レジェンド）：<strong>4.0%</strong>（約25パックに1枚）
        </div>
      </div>
      <button class="btn-secondary" id="closeRatesBottomBtn">閉じる</button>
    </div>
  `;
  document.body.appendChild(modal);
  const close = () => modal.remove();
  modal.querySelector('#closeRatesBtn').addEventListener('click', close);
  modal.querySelector('#closeRatesBottomBtn').addEventListener('click', close);
  modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
}

function renderPackTab() {
  refreshFreePacks(state);
  const pack = PACKS[0];
  selectedPackId = pack.id;
  const freeCount = state.packTimer.freePacks;
  const remainMs = state.packTimer.nextRefillAt ? state.packTimer.nextRefillAt - Date.now() : 0;

  appMain.innerHTML = `
    <div class="free-pack-banner">
      <div>
        <div class="fp-count">🎁 無料パック在庫：${freeCount} 本</div>
        <div class="fp-timer" id="freePackTimerText">
          ${freeCount >= MAX_FREE_PACKS ? '無料ストック満タン！いつでも開封できます' : `次の無料パックまで：${formatRemainingTime(remainMs)}`}
        </div>
      </div>
      <div class="dust-pill">✨ 交換pt: ${state.packDust}</div>
    </div>

    <div class="panel pack-hero-panel">
      <div class="pack-vol-header">
        <div>
          <span class="pack-vol-pill">✦ ${pack.editionLabel}・${pack.vol} ✦</span>
          <h2 class="section-title" style="margin-top:6px;">${pack.name}</h2>
          <div class="section-sub">${pack.subtitle}</div>
        </div>
        <button class="btn-ghost-sm" id="openRatesBtn">📊 排出率</button>
      </div>

      <div class="pack-hero-showcase" style="background:${pack.gradient}">
        <div class="pack-hero-ribbon">${pack.vol} 第1弾</div>
        <div class="pack-hero-art">
          <img src="${pack.coverImage}" alt="${pack.name}">
        </div>
        <div class="pack-hero-meta">
          <div class="pack-hero-title">${pack.name}</div>
          <div class="pack-hero-specs">5枚入り ｜ 全${CARDS.length}種収録 ｜ 5枚目R以上確定</div>
        </div>
      </div>

      <div class="pack-cta-box" style="margin-top:12px;">
        ${freeCount > 0
          ? `<button class="btn-gold" id="openFreePackBtn">🎁 第1弾パックを無料開封する（残り ${freeCount}）</button>`
          : ''}
        <div class="pack-vp-btns-row">
          <button class="btn-primary" id="openVpPackBtn" ${state.vitalPoints < PACK_COST_VP ? 'disabled' : ''}>
            ⚡ ${PACK_COST_VP} VPで1パック開封
          </button>
          <button class="btn-multi10" id="open10PackBtn" ${state.vitalPoints < PACK_COST_VP * 10 ? 'disabled' : ''}>
            🔥 ${PACK_COST_VP * 10} VPで10連開封（50枚！）
          </button>
        </div>
      </div>
    </div>

    <div class="panel">
      <h2 class="section-title">🎯 デイリーミッション</h2>
      <div class="mission-list" id="missionList">
        ${(state.dailyMissions?.items || []).map((m) => {
          const done = m.progress >= m.target;
          return `
            <div class="mission-row">
              <div>
                <div class="mission-title">${m.title}</div>
                <div class="mission-prog">進捗：${m.progress} / ${m.target}（報酬 ⚡+${m.rewardVp} VP）</div>
              </div>
              ${m.claimed
                ? `<span class="btn-ghost-sm">受取済</span>`
                : done
                  ? `<button class="btn-gold-sm" data-claim="${m.id}">受け取る</button>`
                  : `<span class="btn-ghost-sm">進行中</span>`}
            </div>
          `;
        }).join('')}
      </div>
    </div>

    <div class="aizap-bridge-card">
      <div class="aizap-bridge-head">
        <strong>🔗 AIザップ連携ブリッジ</strong>
        <span class="bridge-status-pill ${AIZAP_SYNC_ENABLED && lastAiZapResult.connected ? 'is-live' : ''}">
          ${!AIZAP_SYNC_ENABLED ? '連携準備中' : lastAiZapResult.connected ? '自動同期ON' : '単体稼働中'}
        </span>
      </div>
      <div>
        ${!AIZAP_SYNC_ENABLED
          ? '現在は単独プレイモードで稼働中です。AIザップの筋トレ・食事記録とのポイント連携は今後のアップデートで開放予定です！'
          : lastAiZapResult.connected
            ? `AIザップと接続中！筋トレ完了(+100VP)・食事記録(+40VP)が自動で届きます（累計 +${state.aiZapSync.totalEarnedFromAiZap || 0} VP）。`
            : '現在はカードゲーム単体で遊べます。将来AIザップと同じURLへ配置するだけで、筋トレ・食事記録から自動でVPが加算される設計です。'}
      </div>
    </div>
  `;

  appMain.querySelector('#openRatesBtn')?.addEventListener('click', () => {
    SFX.tap();
    openPackRatesModal();
  });

  appMain.querySelector('#openFreePackBtn')?.addEventListener('click', () => {
    startPackOpeningOverlay({
      state,
      packId: pack.id,
      useFree: true,
      onComplete: () => {
        updateHeader();
        renderCurrentTab();
      },
      onInspectCard: inspectCard
    });
  });

  appMain.querySelector('#openVpPackBtn')?.addEventListener('click', () => {
    startPackOpeningOverlay({
      state,
      packId: pack.id,
      useFree: false,
      packCount: 1,
      onComplete: () => {
        updateHeader();
        renderCurrentTab();
      },
      onInspectCard: inspectCard
    });
  });

  appMain.querySelector('#open10PackBtn')?.addEventListener('click', () => {
    startPackOpeningOverlay({
      state,
      packId: pack.id,
      useFree: false,
      packCount: 10,
      onComplete: () => {
        updateHeader();
        renderCurrentTab();
      },
      onInspectCard: inspectCard
    });
  });

  appMain.querySelectorAll('[data-claim]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const m = state.dailyMissions.items.find((x) => x.id === btn.dataset.claim);
      if (!m || m.claimed || m.progress < m.target) return;
      m.claimed = true;
      state.vitalPoints += m.rewardVp;
      saveGameState(state);
      SFX.rareReveal(4);
      showToast(`🎉 ミッション達成！ +${m.rewardVp} VP 獲得！`);
      updateHeader();
      renderPackTab();
    });
  });
}

function renderBattleTab() {
  ensureDeckSlots(state);
  const deck = getActiveDeck(state);
  const leader = getCardById(deck.leaderId);
  const deckValidation = validateDeckCards(deck.cards);
  const deckReady = deckValidation.ok;
  const floor = state.dungeon.active ? state.dungeon.currentStreak + 1 : 1;
  const clearedMainCount = SOLO_STAGES.filter((st) => state.clearedStages.includes(st.id)).length;
  const maouClearedCount = MAOU_DECKS.filter((d) => state.clearedStages.includes(d.clearId)).length;
  const selectedMaouDeck = selectedMaouMode === 'random'
    ? null
    : (MAOU_DECKS.find((d) => d.element === selectedMaouMode) || null);

  appMain.innerHTML = `
    ${buildTypeMiniStripHtml('battleTabTypeStrip')}
    <div class="active-deck-card">
      <div class="active-deck-banner">
        <div>
          <div class="section-sub">出撃デッキ（保存スロット切替OK）</div>
          <div style="font-weight:900;font-size:14px;">${ELEMENTS[leader?.element]?.icon || '⚡'} ${deck.name}（${deck.cards.length}/20枚）</div>
          <div class="section-sub">リーダー：${leader?.name || '未設定'}</div>
        </div>
        <button class="btn-ghost-sm" id="goDeckEditBtn">${deckReady ? '編集' : `⚠ ${deckValidation.reason}`}</button>
      </div>
      <div class="battle-deck-switcher" id="battleDeckSwitcher">
        ${state.decks.map((d, idx) => {
          const ld = getCardById(d.leaderId);
          const v = validateDeckCards(d.cards);
          const isCur = d.id === deck.id;
          return `
            <button class="bds-chip ${isCur ? 'is-active' : ''} ${v.ok ? 'is-ready' : 'is-incomplete'}" data-switch-deck="${d.id}">
              <span>D${idx + 1} ${ELEMENTS[ld?.element]?.icon || '👑'} ${d.name}</span>
              <small>${v.ok ? '✓' : `${d.cards.length}/20`}</small>
            </button>
          `;
        }).join('')}
      </div>
    </div>

    <div class="lan-pvp-card">
      <div class="section-header-card">
        <div>
          <h2 class="section-title">📡 同じWi-Fiで対戦（LAN PvP）</h2>
          <div class="section-sub">同じWi-Fiのスマホ同士・PCとスマホでリアルタイム対人戦！</div>
        </div>
        <span class="lan-live-pill">LIVE</span>
      </div>
      <button class="btn-primary lan-pvp-open-btn" id="openLanPvpBtn" ${!deckReady ? 'disabled' : ''}>
        📡 部屋をつくる ／ 部屋に入る
      </button>
    </div>

    <div class="dungeon-card">
      <div class="section-header-card">
        <div>
          <h2 class="section-title">🗼 バイタル・ダンジョン（連勝モード）</h2>
          <div class="section-sub">勝つたびに強化バフを選んで連勝を伸ばそう！</div>
        </div>
        <span class="dust-pill">最高 ${state.dungeon.bestStreak} 連勝</span>
      </div>
      ${state.dungeon.active && state.dungeon.activeBuffs.length > 0 ? `
        <div class="dungeon-buff-tags">
          ${state.dungeon.activeBuffs.map((bid) => {
            const b = DUNGEON_BUFFS.find((x) => x.id === bid);
            return b ? `<span class="buff-chip">${b.icon} ${b.name}</span>` : '';
          }).join('')}
        </div>
      ` : ''}
      <button class="btn-gold" id="startDungeonBtn" ${!deckReady ? 'disabled' : ''}>
        ${state.dungeon.active ? `⚔️ ${floor}F へ挑む（現在 ${state.dungeon.currentStreak} 連勝中）` : '⚔️ ダンジョン 1F から挑戦！'}
      </button>
    </div>

    <div class="section-header-card">
      <div>
        <h2 class="section-title">⚔️ ソロステージ（CPU対戦）</h2>
        <div class="section-sub">クリア進捗：${clearedMainCount} / ${SOLO_STAGES.length}</div>
      </div>
    </div>

    <div class="stage-list" id="soloStageList">
      ${SOLO_STAGES.map((st) => {
        const cleared = state.clearedStages.includes(st.id);
        if (st.isMaouSelector) {
          const selEl = selectedMaouDeck ? ELEMENTS[selectedMaouDeck.element] : null;
          const selLeader = selectedMaouDeck ? getCardById(selectedMaouDeck.leaderId) : null;
          const maouTitle = selectedMaouDeck
            ? `魔王級：${selEl?.icon || ''} ${selectedMaouDeck.title}`
            : '魔王級：全5属性 最強デッキ（🎲 ランダム）';
          const maouSub = selectedMaouDeck
            ? selectedMaouDeck.subtitle
            : '5属性すべての最強ガチデッキ（🏆LR仕様）から毎回ランダムで出現！好きな属性の指定もOK！';
          const fightLabel = selectedMaouDeck ? `${selEl?.icon || '⚔️'} 対戦` : '🎲 ランダム対戦';
          return `
            <div class="stage-card is-maou ${cleared ? 'is-cleared' : ''}">
              <div class="maou-card-top">
                <div>
                  <div class="stage-diff">
                    ${st.difficultyLabel}
                    <span class="maou-mastery-pill ${maouClearedCount === MAOU_DECKS.length ? 'is-complete' : ''}">
                      ${maouClearedCount === MAOU_DECKS.length ? '👑 全5属性制覇！' : `🏆 制覇 ${maouClearedCount}/${MAOU_DECKS.length}`}
                    </span>
                  </div>
                  <div class="stage-name">${maouTitle}</div>
                  <div class="stage-sub">${maouSub}</div>
                  ${selLeader ? `<div class="maou-leader-line">👑 対戦リーダー：${selLeader.name}（HP ${selLeader.leaderHp}）</div>` : ''}
                  <div class="stage-rewards">勝利 +${st.rewardVp} VP ${!cleared ? `/ 初回 +${st.firstClearBonusVp} VP` : ''}</div>
                </div>
                <button class="btn-fight is-maou-btn" data-stage="${st.id}" ${!deckReady ? 'disabled' : ''}>${fightLabel}</button>
              </div>
              <div class="maou-picker-section">
                <div class="maou-picker-label">対戦する魔王級デッキを選択（ランダム／任意属性）</div>
                <div class="maou-picker-row" id="maouPickerRow">
                  <button type="button" class="maou-mode-chip ${selectedMaouMode === 'random' ? 'is-active' : ''}" data-maou-mode="random">
                    🎲 ランダム
                  </button>
                  ${MAOU_DECKS.map((md) => {
                    const el = ELEMENTS[md.element];
                    const done = state.clearedStages.includes(md.clearId);
                    const active = selectedMaouMode === md.element;
                    return `
                      <button
                        type="button"
                        class="maou-mode-chip ${active ? 'is-active' : ''} ${done ? 'is-done' : ''}"
                        data-maou-mode="${md.element}"
                        style="--maou-el:${el?.color || '#A855F7'}"
                      >
                        <span>${el?.icon || ''} ${el?.name || md.element}</span>
                        ${done ? '<small class="maou-done-mark">✓</small>' : ''}
                      </button>
                    `;
                  }).join('')}
                </div>
              </div>
            </div>
          `;
        }
        return `
          <div class="stage-card ${cleared ? 'is-cleared' : ''}">
            <div>
              <div class="stage-diff">${st.difficultyLabel} ${cleared ? '✅ クリア済' : ''}</div>
              <div class="stage-name">${st.name}</div>
              <div class="stage-sub">${st.subtitle}</div>
              <div class="stage-rewards">勝利 +${st.rewardVp} VP ${!cleared ? `/ 初回 +${st.firstClearBonusVp} VP` : ''}</div>
            </div>
            <button class="btn-fight" data-stage="${st.id}" ${!deckReady ? 'disabled' : ''}>対戦</button>
          </div>
        `;
      }).join('')}
    </div>

    <div class="pvp-roadmap-card">
      <div>
        <div style="font-weight:900;font-size:13.5px;">🌐 インターネット遠隔PvP（ランク戦／全国マッチ）</div>
        <div class="section-sub">同じWi-Fi対戦が稼働中！今後のクラウド連携で遠隔対戦へ拡張予定</div>
      </div>
      <span class="soon-pill">Phase 2</span>
    </div>
  `;

  appMain.querySelector('#battleTabTypeStrip')?.addEventListener('click', () => {
    SFX.tap();
    openTypeChartModal();
  });

  appMain.querySelector('#goDeckEditBtn').addEventListener('click', () => {
    SFX.tap();
    switchTab('deck');
  });

  appMain.querySelectorAll('#battleDeckSwitcher [data-switch-deck]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetId = btn.dataset.switchDeck;
      if (!targetId || targetId === deck.id) return;
      SFX.tap();
      setActiveDeckId(state, targetId);
      const next = getActiveDeck(state);
      showToast(`⚔️ 出撃デッキを《${next.name}》に変更しました`);
      renderBattleTab();
    });
  });

  appMain.querySelectorAll('#maouPickerRow [data-maou-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.maouMode;
      if (!mode || mode === selectedMaouMode) return;
      SFX.tap();
      selectedMaouMode = mode;
      renderBattleTab();
    });
  });

  const launchSoloStage = (stageId) => {
    const baseStage = SOLO_STAGES.find((s) => s.id === stageId);
    if (!baseStage) return;
    const stage = baseStage.isMaouSelector
      ? resolveMaouStage(selectedMaouMode)
      : baseStage;
    if (baseStage.isMaouSelector && selectedMaouMode === 'random') {
      const el = ELEMENTS[stage.maouElement];
      showToast(`🎲 魔王級ランダム選出：${el?.icon || ''} ${stage.maouTitle}！`);
    }
    launchBattleModal({
      gameState: state,
      playerDeck: getActiveDeck(state),
      stage,
      isDungeon: false,
      onFinish: (res) => {
        updateHeader();
        if (res?.rematch) {
          launchSoloStage(stageId);
          return;
        }
        renderBattleTab();
      },
      onInspectCard: inspectCard
    });
  };

  appMain.querySelectorAll('[data-stage]').forEach((btn) => {
    btn.addEventListener('click', () => {
      SFX.tap();
      launchSoloStage(btn.dataset.stage);
    });
  });

  const runDungeonFloor = () => {
    if (!state.dungeon.active) {
      state.dungeon.active = true;
      state.dungeon.currentStreak = 0;
      state.dungeon.activeBuffs = [];
      saveGameState(state);
    }
    const curFloor = state.dungeon.currentStreak + 1;
    const encounter = getDungeonEncounter(curFloor);
    launchBattleModal({
      gameState: state,
      playerDeck: deck,
      stage: encounter,
      isDungeon: true,
      dungeonFloor: curFloor,
      dungeonBuffs: state.dungeon.activeBuffs,
      onFinish: (res) => {
        if (res.won) {
          state.dungeon.currentStreak += 1;
          if (state.dungeon.currentStreak > state.dungeon.bestStreak) {
            state.dungeon.bestStreak = state.dungeon.currentStreak;
          }
          if (res.pickedBuffId) state.dungeon.activeBuffs.push(res.pickedBuffId);
          saveGameState(state);
          updateHeader();
          runDungeonFloor();
        } else {
          state.dungeon.active = false;
          state.dungeon.currentStreak = 0;
          state.dungeon.activeBuffs = [];
          saveGameState(state);
          updateHeader();
          renderBattleTab();
        }
      },
      onInspectCard: inspectCard
    });
  };

  appMain.querySelector('#openLanPvpBtn')?.addEventListener('click', () => {
    SFX.tap();
    openLanPvpLobbyModal({
      gameState: state,
      playerDeck: getActiveDeck(state),
      onToast: showToast,
      onMatchReady: (session) => {
        const peerName = session.peerProfile?.name || '対戦相手';
        showToast(`⚔️ ${peerName}とマッチング成立！バトル開始！`);
        launchBattleModal({
          gameState: state,
          playerDeck: getActiveDeck(state),
          stage: null,
          isDungeon: false,
          pvp: { session },
          onFinish: () => {
            updateHeader();
            renderBattleTab();
          }
        });
      }
    });
  });

  appMain.querySelector('#startDungeonBtn').addEventListener('click', () => {
    SFX.tap();
    runDungeonFloor();
  });
}

const DEV_MENU_PASSKEY = '0082007';

function openSettingsModal() {
  const modal = document.createElement('div');
  modal.className = 'detail-modal';
  modal.innerHTML = `
    <div class="detail-dialog settings-dialog">
      <button class="detail-close" id="closeSettingsBtn">✕</button>
      <h2 class="section-title" style="margin-bottom:4px;">⚙ 設定・データ管理</h2>
      <div class="settings-form">
        <div class="settings-group-label">一般設定</div>
        <label class="field-row">
          <span>プレイヤー名</span>
          <input class="text-input" id="setNameInput" value="${state.playerName || ''}" maxlength="14">
        </label>
        <label class="field-row">
          <span>効果音（Web Audio）</span>
          <input type="checkbox" id="setSoundChk" ${state.settings.soundEnabled ? 'checked' : ''}>
        </label>
        <label class="field-row">
          <span>3Dカード傾きホログラム</span>
          <input type="checkbox" id="setTiltChk" ${state.settings.tiltEnabled ? 'checked' : ''}>
        </label>
        <label class="field-row">
          <span>⏩ バトル高速スキップ（演出短縮）</span>
          <input type="checkbox" id="setSkipFxChk" ${state.settings.skipEffects ? 'checked' : ''}>
        </label>

        <div class="settings-group-label" style="margin-top:6px;">データ管理</div>
        <button class="btn-secondary" id="exportJsonBtn">💾 セーブデータをJSON書き出し</button>
        <label class="btn-secondary" style="text-align:center;display:block;cursor:pointer;">
          📂 JSONからセーブデータ復元
          <input type="file" id="importJsonInput" accept="application/json" hidden>
        </label>
        <button class="btn-ghost-sm" id="resetSaveBtn" style="color:#FCA5A5;">データを初期化</button>

        <div class="dev-settings-box" id="devSettingsBox">
          <button type="button" class="dev-lock-toggle" id="devToggleBtn">
            <span>🔒 開発者項目</span>
            <small id="devLockStateLabel">パスキーで表示 ▸</small>
          </button>

          <div class="dev-passkey-panel" id="devPasskeyPanel" hidden>
            <div class="dev-passkey-row">
              <input
                type="password"
                inputmode="numeric"
                autocomplete="off"
                class="text-input dev-passkey-input"
                id="devPasskeyInput"
                placeholder="パスキーを入力"
                maxlength="16"
              >
              <button type="button" class="btn-primary dev-unlock-btn" id="devUnlockBtn">解除</button>
            </div>
            <div class="dev-passkey-error" id="devPasskeyError" hidden>パスキーが正しくありません</div>
          </div>

          <div class="dev-tools-panel" id="devToolsPanel" hidden>
            <div class="dev-tools-head">
              <span>🛠 開発者メニュー（認証済み）</span>
              <button type="button" class="btn-ghost-sm" id="devLockBtn">🔒 隠す</button>
            </div>
            <button class="btn-gold" id="simWorkoutBtn">🏋️ AIザップ連動テスト（筋トレ完了 +100 VP）</button>
            <button class="btn-primary" id="setTestVp10000Btn">💎 テスト用：VPを 10,000 にセット</button>
            <button class="btn-secondary" id="syncAiZapBtn">🔗 AIザップの記録を手動同期</button>
          </div>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(modal);

  const close = () => modal.remove();
  modal.querySelector('#closeSettingsBtn').addEventListener('click', close);
  modal.addEventListener('click', (e) => { if (e.target === modal) close(); });

  modal.querySelector('#setNameInput').addEventListener('change', (e) => {
    state.playerName = e.target.value.trim() || 'チャレンジャー';
    saveGameState(state);
  });

  modal.querySelector('#setSoundChk').addEventListener('change', (e) => {
    state.settings.soundEnabled = e.target.checked;
    setSoundEnabled(state.settings.soundEnabled);
    saveGameState(state);
  });

  modal.querySelector('#setTiltChk').addEventListener('change', (e) => {
    state.settings.tiltEnabled = e.target.checked;
    saveGameState(state);
  });

  modal.querySelector('#setSkipFxChk').addEventListener('change', (e) => {
    state.settings.skipEffects = e.target.checked;
    saveGameState(state);
  });

  // 開発者項目パスキー制御（モーダルを閉じると自動で再ロック）
  const devToggleBtn = modal.querySelector('#devToggleBtn');
  const devLockStateLabel = modal.querySelector('#devLockStateLabel');
  const devPasskeyPanel = modal.querySelector('#devPasskeyPanel');
  const devPasskeyInput = modal.querySelector('#devPasskeyInput');
  const devPasskeyError = modal.querySelector('#devPasskeyError');
  const devToolsPanel = modal.querySelector('#devToolsPanel');
  let devUnlocked = false;

  const tryUnlockDev = () => {
    const val = (devPasskeyInput.value || '').trim();
    if (val === DEV_MENU_PASSKEY) {
      devUnlocked = true;
      devPasskeyError.hidden = true;
      devPasskeyPanel.hidden = true;
      devPasskeyInput.value = '';
      devToolsPanel.hidden = false;
      devLockStateLabel.textContent = '解除中 ▾';
      SFX.rareReveal(4);
      showToast('🛠 開発者項目を表示しました');
    } else {
      devPasskeyError.hidden = false;
      devPasskeyInput.value = '';
      devPasskeyInput.focus();
      SFX.tap();
    }
  };

  devToggleBtn.addEventListener('click', () => {
    SFX.tap();
    if (devUnlocked) {
      devToolsPanel.hidden = !devToolsPanel.hidden;
      devLockStateLabel.textContent = devToolsPanel.hidden ? '解除中 ▸' : '解除中 ▾';
      return;
    }
    const willOpen = devPasskeyPanel.hidden;
    devPasskeyPanel.hidden = !willOpen;
    devPasskeyError.hidden = true;
    devLockStateLabel.textContent = willOpen ? '入力中 ▾' : 'パスキーで表示 ▸';
    if (willOpen) {
      setTimeout(() => devPasskeyInput.focus(), 30);
    }
  });

  modal.querySelector('#devUnlockBtn').addEventListener('click', tryUnlockDev);
  devPasskeyInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      tryUnlockDev();
    }
  });

  modal.querySelector('#devLockBtn').addEventListener('click', () => {
    SFX.tap();
    devUnlocked = false;
    devToolsPanel.hidden = true;
    devPasskeyPanel.hidden = true;
    devPasskeyError.hidden = true;
    devLockStateLabel.textContent = 'パスキーで表示 ▸';
  });

  modal.querySelector('#simWorkoutBtn').addEventListener('click', () => {
    if (!devUnlocked) return;
    state.vitalPoints += 100;
    saveGameState(state);
    SFX.rareReveal(4);
    updateHeader();
    renderCurrentTab();
    showToast('🏋️ 筋トレ完了ボーナス体験：+100 VP（1パック分）獲得！');
  });

  modal.querySelector('#setTestVp10000Btn').addEventListener('click', () => {
    if (!devUnlocked) return;
    state.vitalPoints = 10000;
    state.testBonus10000Applied = true;
    saveGameState(state);
    SFX.rareReveal(5);
    updateHeader();
    renderCurrentTab();
    showToast('💎 テスト用VPを 10,000 VP にセットしました！');
  });

  modal.querySelector('#syncAiZapBtn').addEventListener('click', () => {
    if (!devUnlocked) return;
    if (!AIZAP_SYNC_ENABLED) {
      showToast('現在は単独プレイモードです（AIザップとのデータ連携は今後開放予定）');
      return;
    }
    lastAiZapResult = syncAiZapRewards(state);
    saveGameState(state);
    updateHeader();
    renderCurrentTab();
    if (lastAiZapResult.connected) {
      showToast(lastAiZapResult.earnedVp > 0
        ? `🔗 AIザップ同期完了！ +${lastAiZapResult.earnedVp} VP獲得！`
        : '🔗 AIザップと同期済みです（新規ログなし）');
    } else {
      showToast('同一ブラウザ上にAIザップのデータはまだ見つかりませんでした');
    }
  });

  modal.querySelector('#exportJsonBtn').addEventListener('click', () => {
    const blob = new Blob([exportSaveJson(state)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `vitalia_save_${Date.now()}.json`;
    a.click();
    showToast('セーブデータを書き出しました');
  });

  modal.querySelector('#importJsonInput').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const txt = await file.text();
      state = importSaveJson(txt);
      updateHeader();
      renderCurrentTab();
      close();
      showToast('セーブデータを復元しました！');
    } catch (err) {
      showToast(`復元に失敗しました: ${err.message}`);
    }
  });

  modal.querySelector('#resetSaveBtn').addEventListener('click', () => {
    if (!confirm('所持カード・デッキ・進行データをすべて初期化しますか？')) return;
    state = createDefaultState();
    saveGameState(state);
    updateHeader();
    renderCurrentTab();
    close();
    showToast('データを初期化しました');
  });
}

function renderCurrentTab() {
  if (currentTab === 'pack') renderPackTab();
  else if (currentTab === 'battle') renderBattleTab();
  else if (currentTab === 'collection') {
    renderCollectionTab(appMain, state, collectionFilter, () => {
      updateHeader();
      renderCurrentTab();
    });
  } else if (currentTab === 'deck') {
    renderDeckTab(appMain, state, deckFilter, () => {
      updateHeader();
      renderCurrentTab();
    });
  }
}

function switchTab(tab) {
  currentTab = tab;
  document.querySelectorAll('.bottom-nav .nav-item').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === tab);
  });
  window.scrollTo({ top: 0, behavior: 'instant' });
  renderCurrentTab();
}

// 初期化
function boot() {
  const isEmbeddedInAiZap =
    new URLSearchParams(window.location.search).get('embed') === 'aizap' ||
    (window.parent && window.parent !== window);

  if (isEmbeddedInAiZap) {
    document.body.classList.add('is-embed-aizap');
    const backBtn = document.getElementById('backToAiZapBtn');
    if (backBtn) {
      backBtn.hidden = false;
      backBtn.addEventListener('click', () => {
        SFX.tap();
        try {
          window.parent.postMessage({ type: 'VITALIA_CLOSE' }, window.location.origin);
        } catch {
          window.parent.postMessage({ type: 'VITALIA_CLOSE' }, '*');
        }
      });
    }
  }

  setSoundEnabled(state.settings.soundEnabled);
  lastAiZapResult = syncAiZapRewards(state);
  refreshFreePacks(state);
  saveGameState(state);

  document.querySelectorAll('.bottom-nav .nav-item').forEach((btn) => {
    btn.addEventListener('click', () => {
      SFX.tap();
      switchTab(btn.dataset.tab);
    });
  });

  document.getElementById('openTypeChartBtn')?.addEventListener('click', () => {
    SFX.tap();
    openTypeChartModal();
  });

  document.getElementById('openSettingsBtn').addEventListener('click', () => {
    SFX.tap();
    openSettingsModal();
  });

  updateHeader();
  renderCurrentTab();

  if (AIZAP_SYNC_ENABLED && lastAiZapResult.earnedVp > 0) {
    showToast(`🔗 AIザップの運動・食事記録から +${lastAiZapResult.earnedVp} VP を獲得！`);
  }

  // 無料パックタイマー更新（1秒ごと）
  setInterval(() => {
    const changed = refreshFreePacks(state);
    if (changed) {
      saveGameState(state);
      updateHeader();
      if (currentTab === 'pack') renderPackTab();
    } else if (currentTab === 'pack' && state.packTimer.nextRefillAt) {
      const timerEl = document.getElementById('freePackTimerText');
      if (timerEl) {
        timerEl.textContent = `次の無料パックまで：${formatRemainingTime(state.packTimer.nextRefillAt - Date.now())}`;
      }
    }
  }, 1000);

  // PWA Service Worker 登録（AIザップ内埋め込み時は親SWに任せて競合を防止）
  if (!isEmbeddedInAiZap && 'serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

boot();
