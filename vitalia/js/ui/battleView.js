/**
 * battleView.js
 * VITALIA 全画面バトル盤面UI（V3：初期たね手動選択 ＋ 攻撃/被弾/サポート/チート全エフェクト実装）
 */
import { ELEMENTS, STATUS_INFO, WEAKNESS_BONUS, getCardById, getWeaknessElement, isForbiddenCard, isWeakAgainst } from '../data/cards.js?v=78';
import { DUNGEON_BUFFS } from '../data/stages.js?v=78';
import {
  activateZone,
  attachEnergy,
  canPlayCard,
  canRetreatActive,
  canUseMove,
  canUseZone,
  chooseNewActive,
  createBattle,
  createPerspectiveState,
  endTurn,
  estimateMoveDamage,
  finishSetup,
  forfeitBattle,
  getEffectiveMoveCost,
  getEvolvableTargets,
  getMaxZoneGauge,
  getUnitStatuses,
  hasAlwaysFreeRetreat,
  hasSleepGuard,
  hasStatus,
  isPassiveLeader,
  playHandCard,
  remapEventsForViewer,
  retreatActive,
  setSetupReady,
  setupPlaceBasic,
  setupReturnToHand,
  useMove
} from '../engine/battleEngine.js?v=78';
import { executeNextAiStep } from '../engine/cpuAi.js?v=78';
import { getFlairTier, recordMissionProgress, saveGameState } from '../storage/gameStorage.js?v=78';
import { renderCardElement } from './cardRenderer.js?v=78';
import { SFX } from './sound.js';
import { openTypeChartModal } from './typeChartModal.js?v=78';

export function launchBattleModal({
  gameState,
  playerDeck,
  stage,
  isDungeon = false,
  dungeonFloor = 1,
  dungeonBuffs = [],
  pvp = null,
  onFinish
}) {
  const isPvp = Boolean(pvp?.session);
  const pvpSession = pvp?.session || null;
  const pvpRole = pvpSession?.role || null; // 'host' | 'guest'
  const opponentFlairs = isPvp ? (pvpSession?.peerProfile?.flairs || {}) : {};
  const getCardFlairForSide = (cardId, isPlayerSide) => {
    if (!cardId) return 0;
    return isPlayerSide ? getFlairTier(gameState, cardId) : (opponentFlairs[cardId] || 0);
  };

  const combinedBuffs = { bonusDamage: 0, bonusHp: 0, startGauge: 0, bonusOpeningDraw: 0 };
  if (!isPvp) {
    for (const buffId of dungeonBuffs) {
      const b = DUNGEON_BUFFS.find((x) => x.id === buffId);
      if (!b) continue;
      combinedBuffs.bonusDamage += b.effect.bonusDamage || 0;
      combinedBuffs.bonusHp += b.effect.bonusHp || 0;
      combinedBuffs.startGauge += b.effect.startGauge || 0;
      combinedBuffs.bonusOpeningDraw += b.effect.bonusOpeningDraw || 0;
    }
  }

  let hostMasterBattle = null;
  let battle = null;
  let pvpSyncSeq = 0;
  let lastAppliedSyncSeq = 0;
  let pvpActionPending = false;
  let pvpPendingTimer = null;
  let pvpWaitingInitialSync = false;
  let pvpConnectionStatus = isPvp ? (pvpSession.connectionState || 'open') : 'solo';
  let myRematchRequested = false;
  let peerRematchRequested = false;
  let peerDisconnected = false;

  const createPlaceholderGuestBattle = (selfProf, peerProf) => {
    const selfMaxHp = getCardById(selfProf?.leaderId)?.leaderHp ?? 280;
    const peerMaxHp = getCardById(peerProf?.leaderId)?.leaderHp ?? 280;
    return {
      mode: 'pvp',
      turn: 0,
      firstPlayer: 0,
      activePlayer: 0,
      phase: 'setup',
      setupReady: [false, false],
      chooseForPlayer: null,
      pendingAdvanceTurn: null,
      winner: null,
      winReason: '',
      winReasonCode: '',
      players: [
        {
          name: selfProf?.name || gameState.playerName || 'あなた',
          leaderId: selfProf?.leaderId || playerDeck.leaderId,
          leaderHp: selfMaxHp,
          maxLeaderHp: selfMaxHp,
          koCount: 0,
          leaderDamageDealt: 0,
          deck: [],
          hand: [],
          discard: [],
          active: null,
          bench: [],
          vitalGauge: 0,
          zoneUsed: false,
          zoneUsedThisTurn: false,
          zoneUseCount: 0,
          energyAvailable: false,
          supportUsed: false,
          damageBuff: 0,
          nextTurnDamageBuff: 0,
          freeRetreat: false,
          nullifyRecoil: false,
          moveCostDiscount: 0,
          moveCostDiscountTurns: 0,
          buffs: { bonusDamage: 0, bonusHp: 0, startGauge: 0, bonusOpeningDraw: 0 }
        },
        {
          name: peerProf?.name || '対戦相手',
          leaderId: peerProf?.leaderId || playerDeck.leaderId,
          leaderHp: peerMaxHp,
          maxLeaderHp: peerMaxHp,
          koCount: 0,
          leaderDamageDealt: 0,
          deck: [],
          hand: [],
          discard: [],
          active: null,
          bench: [],
          vitalGauge: 0,
          zoneUsed: false,
          zoneUsedThisTurn: false,
          zoneUseCount: 0,
          energyAvailable: false,
          supportUsed: false,
          damageBuff: 0,
          nextTurnDamageBuff: 0,
          freeRetreat: false,
          nullifyRecoil: false,
          moveCostDiscount: 0,
          moveCostDiscountTurns: 0,
          buffs: { bonusDamage: 0, bonusHp: 0, startGauge: 0, bonusOpeningDraw: 0 }
        }
      ],
      log: [{
        id: 1,
        turn: 0,
        actor: 'system',
        kind: 'system',
        text: '📡 ホストから初期手札を受信しています…'
      }],
      lastEvents: []
    };
  };

  if (isPvp) {
    if (pvpRole === 'host') {
      const hostProf = pvpSession.selfProfile;
      const guestProf = pvpSession.peerProfile;
      hostMasterBattle = createBattle(
        {
          name: hostProf?.name || gameState.playerName || 'ホスト',
          leaderId: hostProf?.leaderId || playerDeck.leaderId,
          deck: hostProf?.deck || playerDeck.cards
        },
        {
          name: guestProf?.name || 'ゲスト',
          leaderId: guestProf?.leaderId || playerDeck.leaderId,
          deck: guestProf?.deck || playerDeck.cards
        },
        0,
        { mode: 'pvp' }
      );
      battle = createPerspectiveState(hostMasterBattle, 0);
    } else {
      pvpWaitingInitialSync = true;
      battle = createPlaceholderGuestBattle(pvpSession.selfProfile, pvpSession.peerProfile);
    }
  } else {
    battle = createBattle(
      {
        name: gameState.playerName || 'あなた',
        leaderId: playerDeck.leaderId,
        deck: playerDeck.cards,
        buffs: combinedBuffs
      },
      {
        name: stage.name.split('：')[1] || stage.name,
        leaderId: stage.leaderId,
        deck: stage.deck
      },
      0
    );
  }

  let interactionMode = null; // null | { type: 'energy' } | { type: 'retreat' }
  let cpuTimer = null;
  let autoTimer = null;
  let resultTimer = null;
  let autoMode = false;
  let finishedHandled = false;
  let battleClosed = false;
  let setupTossing = false;
  let fxChain = Promise.resolve();
  let activeStepDismiss = null;

  const isSkipMode = () => Boolean(gameState.settings?.skipEffects);
  const shouldWaitForTap = () => !isSkipMode() && !autoMode;

  const dismissActiveStep = () => {
    const fn = activeStepDismiss;
    activeStepDismiss = null;
    if (fn) fn();
  };

  const waitMs = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  const syncSkipBtnUi = () => {
    const btn = shellMount.querySelector('#battleSkipFxBtn');
    if (!btn) return;
    const skip = isSkipMode();
    btn.classList.toggle('is-active', skip);
    btn.textContent = skip ? '⏩高速' : '🎬通常';
  };

  const setSkipEffectsMode = (nextVal, silent = false) => {
    if (!gameState.settings) gameState.settings = {};
    gameState.settings.skipEffects = Boolean(nextVal);
    saveGameState(gameState);
    syncSkipBtnUi();
    if (!silent) {
      showToast(gameState.settings.skipEffects
        ? '⏩ 高速スキップ ON（演出を短縮します）'
        : '🎬 通常演出モード（ポケポケ風スマート進行）');
    }
    if (gameState.settings.skipEffects) {
      dismissActiveStep();
    }
  };

  const clearAutoTimer = () => {
    if (autoTimer) {
      clearTimeout(autoTimer);
      autoTimer = null;
    }
  };
  const clearAllTimers = () => {
    if (cpuTimer) {
      clearTimeout(cpuTimer);
      cpuTimer = null;
    }
    if (resultTimer) {
      clearTimeout(resultTimer);
      resultTimer = null;
    }
    if (pvpPendingTimer) {
      clearTimeout(pvpPendingTimer);
      pvpPendingTimer = null;
    }
    clearAutoTimer();
    dismissActiveStep();
  };

  let pvpUnsubscribers = [];
  const detachPvpListeners = () => {
    for (const unsub of pvpUnsubscribers) {
      try { unsub?.(); } catch {}
    }
    pvpUnsubscribers = [];
  };

  const setPvpPending = (pending) => {
    pvpActionPending = pending;
    if (pvpPendingTimer) {
      clearTimeout(pvpPendingTimer);
      pvpPendingTimer = null;
    }
    if (pending) {
      pvpPendingTimer = setTimeout(() => {
        pvpPendingTimer = null;
        if (pvpActionPending) {
          pvpActionPending = false;
          render();
        }
      }, 3500);
    }
  };

  const overlay = document.createElement('div');
  overlay.className = 'battle-overlay';
  document.body.appendChild(overlay);

  // エフェクト専用レイヤー（render() で盤面DOMが再描画されても演出が途切れない！）
  const fxLayer = document.createElement('div');
  fxLayer.className = 'battle-fx-layer';
  overlay.appendChild(fxLayer);

  const shellMount = document.createElement('div');
  shellMount.className = 'battle-shell-mount';
  overlay.appendChild(shellMount);

  const showToast = (msg) => {
    fxLayer.querySelector('.battle-toast')?.remove();
    const el = document.createElement('div');
    el.className = 'battle-toast';
    el.textContent = msg;
    fxLayer.appendChild(el);
    setTimeout(() => el.remove(), 2200);
  };

  /** 盤面カード（UID指定）のDOM要素を取得 */
  const findUnitEl = (uid, fallbackSelector = null) => {
    if (uid) {
      const el = shellMount.querySelector(`[data-unit-uid="${uid}"]`);
      if (el) return el;
    }
    return fallbackSelector ? shellMount.querySelector(fallbackSelector) : null;
  };

  /** カード上に飛び出すフローティング数値・ラベルを配置 */
  const spawnUnitFloatText = (targetEl, text, variant = 'dmg') => {
    if (!targetEl) return;
    const rect = targetEl.getBoundingClientRect();
    if (!rect.width) return;
    const el = document.createElement('div');
    el.className = `fx-float-pop is-${variant}`;
    el.textContent = text;
    el.style.left = `${rect.left + rect.width / 2}px`;
    el.style.top = `${rect.top + rect.height * 0.36}px`;
    fxLayer.appendChild(el);
    setTimeout(() => el.remove(), 1150);
  };

  /** 被弾カード上に斬撃／衝撃フラッシュを描画 */
  const spawnHitSlash = (targetEl, isCheat = false) => {
    if (!targetEl) return;
    const rect = targetEl.getBoundingClientRect();
    if (!rect.width) return;
    const slash = document.createElement('div');
    slash.className = `fx-slash-hit ${isCheat ? 'is-cheat' : ''}`;
    slash.style.left = `${rect.left}px`;
    slash.style.top = `${rect.top}px`;
    slash.style.width = `${rect.width}px`;
    slash.style.height = `${rect.height}px`;
    fxLayer.appendChild(slash);
    setTimeout(() => slash.remove(), 550);
  };

  /** 攻撃元から被弾先へ飛ぶエネルギー衝撃波ライン */
  const spawnAttackBeam = (fromEl, toEl, isCheat = false) => {
    if (!fromEl || !toEl) return;
    const r1 = fromEl.getBoundingClientRect();
    const r2 = toEl.getBoundingClientRect();
    if (!r1.width || !r2.width) return;
    const x1 = r1.left + r1.width / 2;
    const y1 = r1.top + r1.height / 2;
    const x2 = r2.left + r2.width / 2;
    const y2 = r2.top + r2.height / 2;
    const dist = Math.hypot(x2 - x1, y2 - y1);
    const angle = Math.atan2(y2 - y1, x2 - x1) * (180 / Math.PI);

    const beam = document.createElement('div');
    beam.className = `fx-attack-beam ${isCheat ? 'is-cheat' : ''}`;
    beam.style.left = `${x1}px`;
    beam.style.top = `${y1}px`;
    beam.style.width = `${dist}px`;
    beam.style.transform = `translateY(-50%) rotate(${angle}deg)`;
    fxLayer.appendChild(beam);
    setTimeout(() => beam.remove(), 480);
  };

  /**
   * ポケポケ風のスマート演出制御：
   * 強制停止せず自然なテンポで自動進行しつつ、タップすれば即送りできる
   */
  const presentStepOverlay = (el, { durationMs = 1050, fastDurationMs = 400, tapToFastForward = true } = {}) => {
    if (battleClosed) return Promise.resolve();
    return new Promise((resolve) => {
      let done = false;
      let autoTimerId = null;
      const shownAt = Date.now();

      const closeStep = () => {
        if (done) return;
        done = true;
        if (autoTimerId) clearTimeout(autoTimerId);
        if (activeStepDismiss === closeStep) activeStepDismiss = null;
        el.classList.add('is-closing');
        setTimeout(() => {
          el.remove();
          resolve();
        }, 150);
      };

      activeStepDismiss = closeStep;
      el.classList.add('is-step-mode');

      if (tapToFastForward) {
        el.addEventListener('click', () => {
          if (done || Date.now() - shownAt < 140) return;
          closeStep();
        });
      }

      fxLayer.appendChild(el);
      const dur = isSkipMode()
        ? fastDurationMs
        : (autoMode ? Math.round(durationMs * 0.8) : durationMs);
      autoTimerId = setTimeout(closeStep, Math.max(160, dur));
    });
  };

  /** ポケポケ風フローティングカード提示（暗転を抑え、カード本体＋コンパクト効果チップをスッと見せる） */
  const showPokeCardShowcase = ({
    card = null,
    actorLabel = '',
    titleText = '',
    resultChips = [],
    variant = 'support',
    durationMs = 1150,
    fastDurationMs = 400,
    isPlayer = false
  }) => {
    const wrap = document.createElement('div');
    wrap.className = `fx-poke-showcase is-${variant}`;
    const chipsHtml = Array.isArray(resultChips) && resultChips.length > 0
      ? `<div class="fx-poke-chips">${resultChips.map((c) => `<span class="fx-poke-chip">${c}</span>`).join('')}</div>`
      : '';
    wrap.innerHTML = `
      <div class="fx-poke-inner">
        ${actorLabel ? `<div class="fx-poke-actor">${actorLabel}</div>` : ''}
        ${card ? '<div class="fx-poke-card-slot"></div>' : ''}
        <div class="fx-poke-caption">
          ${titleText ? `<div class="fx-poke-title">${titleText}</div>` : ''}
          ${chipsHtml}
        </div>
      </div>
    `;
    if (card) {
      const slot = wrap.querySelector('.fx-poke-card-slot');
      slot?.appendChild(renderCardElement(card, {
        size: 'sm',
        tilt: false,
        flairTier: getCardFlairForSide(card.id, isPlayer)
      }));
    }
    return presentStepOverlay(wrap, { durationMs, fastDurationMs });
  };

  /** 盤面を見せたまま中央にスッと表示するスマートアクションピル（攻撃・相手の行動・状態異常ダメ用） */
  const showBoardActionPill = ({
    icon = '💥',
    actor = '',
    text = '',
    chips = [],
    variant = 'attack',
    durationMs = 880,
    fastDurationMs = 340
  }) => {
    const pillWrap = document.createElement('div');
    pillWrap.className = `fx-board-pill-wrap is-${variant}`;
    const chipsHtml = Array.isArray(chips) && chips.length > 0
      ? `<div class="fx-board-pill-chips">${chips.map((c) => `<span>${c}</span>`).join('')}</div>`
      : '';
    pillWrap.innerHTML = `
      <div class="fx-board-pill">
        <div class="fx-board-pill-main">
          <span class="fx-bp-icon">${icon}</span>
          <div class="fx-bp-copy">
            ${actor ? `<span class="fx-bp-actor">${actor}</span>` : ''}
            <strong class="fx-bp-text">${text}</strong>
          </div>
        </div>
        ${chipsHtml}
      </div>
    `;
    return presentStepOverlay(pillWrap, { durationMs, fastDurationMs });
  };

  /**
   * 3Dゴールドコイントス演出オーバーレイ（ポケポケ風スマート自動進行＋タップ即送り可）
   */
  const playCoinTossOverlay = ({
    title = '🪙 コイントス',
    subtitle = '',
    interactive = false,
    isHeads = true,
    headsLabel = '☀️ 表（OMOTE）！',
    tailsLabel = '🌙 裏（URA）！',
    headsSub = '',
    tailsSub = '',
    onComplete = null
  }) => {
    if (battleClosed) {
      onComplete?.(isHeads);
      return Promise.resolve(isHeads);
    }
    return new Promise((resolve) => {
      overlay.querySelector('.coin-toss-overlay')?.remove();
      const fastMode = isSkipMode() && !interactive;
      const spinMs = fastMode ? 380 : 880;

      const coinModal = document.createElement('div');
      coinModal.className = `coin-toss-overlay ${fastMode ? 'is-fast' : ''}`;
      coinModal.innerHTML = `
        <div class="coin-toss-stage">
          <div class="coin-toss-header">
            <div class="coin-toss-title">${title}</div>
            ${subtitle ? `<div class="coin-toss-sub">${subtitle}</div>` : ''}
          </div>
          <div class="coin-arena ${interactive ? 'is-interactive' : ''}" id="coinTapArea">
            <div class="coin-impact-ring" id="coinImpactRing"></div>
            <div class="coin-jumper" id="coinJumper">
              <div class="coin-3d ${interactive ? 'is-idle' : ''}" id="coin3d">
                <div class="coin-face coin-front">
                  <div class="coin-rim">
                    <span class="coin-star-top">✦</span>
                    <span class="coin-emblem">V</span>
                    <span class="coin-face-tag">OMOTE</span>
                  </div>
                </div>
                <div class="coin-face coin-back">
                  <div class="coin-rim">
                    <span class="coin-star-top">✧</span>
                    <span class="coin-emblem">🌙</span>
                    <span class="coin-face-tag">URA</span>
                  </div>
                </div>
              </div>
            </div>
            <div class="coin-shadow" id="coinShadow"></div>
          </div>
          <div class="coin-prompt" id="coinPrompt">
            ${interactive ? '▲ コインを上へスワイプ ／ タップしてトス！' : 'コイントス中…'}
          </div>
          <div class="coin-result-banner" id="coinResultBanner" hidden></div>
        </div>
      `;
      overlay.appendChild(coinModal);

      const tapArea = coinModal.querySelector('#coinTapArea');
      const jumper = coinModal.querySelector('#coinJumper');
      const coin3d = coinModal.querySelector('#coin3d');
      const shadow = coinModal.querySelector('#coinShadow');
      const ring = coinModal.querySelector('#coinImpactRing');
      const promptEl = coinModal.querySelector('#coinPrompt');
      const bannerEl = coinModal.querySelector('#coinResultBanner');

      let tossed = false;
      let landed = false;
      let landedAt = 0;
      let closed = false;
      let closeTimer = null;

      const finishAndClose = () => {
        if (closed) return;
        closed = true;
        if (closeTimer) clearTimeout(closeTimer);
        if (activeStepDismiss === finishAndClose) activeStepDismiss = null;
        coinModal.classList.add('is-closing');
        setTimeout(() => {
          coinModal.remove();
          onComplete?.(isHeads);
          resolve(isHeads);
        }, 180);
      };

      activeStepDismiss = finishAndClose;

      const triggerToss = () => {
        if (tossed || closed) return;
        tossed = true;
        SFX.coinToss();
        promptEl.textContent = '🪙 回転中…！';
        promptEl.classList.add('is-flying');
        tapArea.classList.remove('is-interactive');
        coin3d.classList.remove('is-idle');
        jumper.classList.add('is-tossing');
        shadow.classList.add('is-tossing');
        coin3d.classList.add(isHeads ? 'toss-heads' : 'toss-tails');

        setTimeout(() => {
          if (closed) return;
          landed = true;
          landedAt = Date.now();
          SFX.coinLand(isHeads);
          ring.classList.add(isHeads ? 'is-burst-heads' : 'is-burst-tails');
          promptEl.hidden = true;
          bannerEl.hidden = false;
          bannerEl.className = `coin-result-banner ${isHeads ? 'is-heads' : 'is-tails'}`;
          bannerEl.innerHTML = `
            <div class="coin-res-main">${isHeads ? headsLabel : tailsLabel}</div>
            ${(isHeads ? headsSub : tailsSub) ? `<div class="coin-res-sub">${isHeads ? headsSub : tailsSub}</div>` : ''}
          `;
          const autoMs = isSkipMode()
            ? 380
            : (interactive ? 1100 : (autoMode ? 720 : 950));
          closeTimer = setTimeout(finishAndClose, autoMs);
        }, spinMs);
      };

      if (interactive) {
        let startY = null;
        tapArea.addEventListener('pointerdown', (e) => {
          if (tossed) return;
          startY = e.clientY;
          tapArea.setPointerCapture?.(e.pointerId);
        });
        tapArea.addEventListener('pointermove', (e) => {
          if (startY === null || tossed) return;
          if (startY - e.clientY > 28) {
            startY = null;
            triggerToss();
          }
        });
        tapArea.addEventListener('pointerup', () => {
          if (startY !== null && !tossed) {
            startY = null;
            triggerToss();
          }
        });
        coinModal.addEventListener('click', () => {
          if (!tossed) triggerToss();
          else if (landed && Date.now() - landedAt >= 120) finishAndClose();
        });
      } else {
        setTimeout(triggerToss, fastMode ? 40 : 100);
        coinModal.addEventListener('click', () => {
          if (landed && Date.now() - landedAt >= 120) finishAndClose();
        });
      }
    });
  };

  /** バナー演出（BATTLE START / KO） */
  const showBannerCutIn = ({ tag, title, sub, variant = 'zone', durationMs = 1050, fastDurationMs = 420 }) => {
    const cutin = document.createElement('div');
    cutin.className = `zone-cutin is-${variant}`;
    cutin.innerHTML = `
      <div class="fx-step-shell">
        <div class="zone-cutin-inner">
          <div class="zone-cutin-tag">${tag}</div>
          <div class="zone-cutin-title">${title}</div>
          ${sub ? `<div class="zone-cutin-sub">${sub}</div>` : ''}
        </div>
      </div>
    `;
    return presentStepOverlay(cutin, { durationMs, fastDurationMs });
  };

  const playCoinFlipEvent = (ev) => {
    const purpose = ev.purpose || '';
    return playCoinTossOverlay({
      title: ev.title || '🪙 コイントス',
      subtitle: purpose === 'sleep_check'
        ? '表なら目覚め ／ 裏ならこの番ワザ不可'
        : purpose === 'sleep_guard'
          ? '表なら脱力ガードで被ダメ -30 軽減！'
          : purpose === 'energy_break_coin'
            ? '表なら相手のエネルギーを1個除外！'
            : purpose === 'energy_add_coin'
              ? '表ならバトル場にエネルギー+1！'
              : purpose === 'move_bonus'
                ? '表ならボーナスダメージ追加！'
                : '',
      interactive: false,
      isHeads: !!ev.isHeads,
      headsLabel: purpose === 'sleep_check'
        ? '☀️ 表（OMOTE）！ 目が覚めた！'
        : purpose === 'sleep_guard'
          ? '☀️ 表（OMOTE）！ 脱力ガード -30軽減！'
          : purpose === 'energy_break_coin'
            ? '☀️ 表（OMOTE）！ エネルギー除外成功！'
            : purpose === 'energy_add_coin'
              ? '☀️ 表（OMOTE）！ エネルギー+1成功！'
              : purpose === 'move_bonus'
                ? '☀️ 表（OMOTE）！ 追加ダメージ！'
                : '☀️ 表（OMOTE）！',
      tailsLabel: purpose === 'sleep_check'
        ? '🌙 裏（URA）… 眠気でワザ不可'
        : purpose === 'sleep_guard'
          ? '🌙 裏（URA）… ガード失敗'
          : purpose === 'energy_break_coin'
            ? '🌙 裏（URA）… エネ除外不発'
            : purpose === 'energy_add_coin'
              ? '🌙 裏（URA）… エネ追加不発'
              : purpose === 'move_bonus'
                ? '🌙 裏（URA）… 通常ダメージ'
                : '🌙 裏（URA）！',
      headsSub: ev.subText || '',
      tailsSub: ev.subText || ''
    });
  };

  /** 盤面カード上のビジュアル＆サウンド（軽量エフェクト）を即時再生 */
  const triggerBoardFx = (ev) => {
    if (!ev) return;
    if (ev.type === 'summon') {
      const card = getCardById(ev.cardId);
      const unitEl = findUnitEl(ev.uid);
      if (unitEl) {
        unitEl.classList.add('fx-summon-pop');
        setTimeout(() => unitEl.classList.remove('fx-summon-pop'), 520);
        spawnUnitFloatText(unitEl, ev.isCheat ? '😈 出現!' : '🌱 出撃!', ev.isCheat ? 'cheat' : 'summon');
      }
      if (ev.isCheat && card) SFX.cheat();
    } else if (ev.type === 'energy') {
      SFX.energy();
      const unitEl = findUnitEl(ev.uid);
      if (unitEl) {
        unitEl.classList.add('fx-energy-glow');
        setTimeout(() => unitEl.classList.remove('fx-energy-glow'), 650);
        spawnUnitFloatText(unitEl, `+⚡${ev.amount || 1}`, 'energy');
      }
    } else if (ev.type === 'buff') {
      const unitEl = findUnitEl(ev.uid, ev.player === 0 ? '#playerActiveSlot' : '#enemyActiveSlot');
      if (unitEl) {
        unitEl.classList.add('fx-buff-glow');
        setTimeout(() => unitEl.classList.remove('fx-buff-glow'), 700);
        spawnUnitFloatText(unitEl, `🔥 ATK+${ev.amount}`, 'buff');
      }
    } else if (ev.type === 'cost_discount') {
      SFX.energy();
      const unitEl = findUnitEl(ev.uid, ev.player === 0 ? '#playerActiveSlot' : '#enemyActiveSlot');
      if (unitEl) {
        unitEl.classList.add('fx-energy-glow');
        setTimeout(() => unitEl.classList.remove('fx-energy-glow'), 800);
        const turnTxt = ev.turns > 1 ? `(${ev.turns}T)` : '';
        spawnUnitFloatText(unitEl, `⚡全ワザ必要エネ-${ev.amount}${turnTxt}!`, 'energy');
      }
    } else if (ev.type === 'nullify_recoil') {
      SFX.energy();
      const unitEl = findUnitEl(ev.uid, ev.player === 0 ? '#playerActiveSlot' : '#enemyActiveSlot');
      if (unitEl) {
        unitEl.classList.add('fx-energy-glow');
        setTimeout(() => unitEl.classList.remove('fx-energy-glow'), 700);
        spawnUnitFloatText(unitEl, '🛡 反動ダメージ0!', 'energy');
      }
    } else if (ev.type === 'recoil_blocked') {
      SFX.heal();
      const unitEl = findUnitEl(ev.uid, ev.player === 0 ? '#playerActiveSlot' : '#enemyActiveSlot');
      if (unitEl) {
        unitEl.classList.add('fx-heal-glow');
        setTimeout(() => unitEl.classList.remove('fx-heal-glow'), 650);
        spawnUnitFloatText(unitEl, '🛡 反動無効!', 'heal');
      }
    } else if (ev.type === 'painless_on') {
      SFX.evolve();
      const unitEl = findUnitEl(ev.uid, ev.player === 0 ? '#playerActiveSlot' : '#enemyActiveSlot');
      if (unitEl) {
        unitEl.classList.add('fx-buff-glow');
        setTimeout(() => unitEl.classList.remove('fx-buff-glow'), 700);
        spawnUnitFloatText(unitEl, '✨ 無痛状態!', 'buff');
      }
    } else if (ev.type === 'painless_block') {
      SFX.heal();
      const unitEl = findUnitEl(ev.uid, ev.player === 0 ? '#playerActiveSlot' : '#enemyActiveSlot');
      if (unitEl) {
        unitEl.classList.add('fx-heal-glow');
        setTimeout(() => unitEl.classList.remove('fx-heal-glow'), 650);
        spawnUnitFloatText(unitEl, '✨ 無痛! ダメ0', 'heal');
      }
    } else if (ev.type === 'heal') {
      SFX.heal();
      const unitEl = findUnitEl(ev.uid, ev.player === 0 ? '#playerActiveSlot' : '#enemyActiveSlot');
      if (unitEl) {
        unitEl.classList.add('fx-heal-glow');
        setTimeout(() => unitEl.classList.remove('fx-heal-glow'), 700);
        spawnUnitFloatText(unitEl, `+${ev.amount} HP`, 'heal');
      }
    } else if (ev.type === 'shield') {
      const unitEl = findUnitEl(ev.uid);
      if (unitEl) spawnUnitFloatText(unitEl, `🛡 被ダメ-${ev.amount}`, 'energy');
    } else if (ev.type === 'energy_break') {
      SFX.cheat();
      const unitEl = findUnitEl(ev.uid, ev.player === 0 ? '#playerActiveSlot' : '#enemyActiveSlot');
      if (unitEl) {
        unitEl.classList.add('hit-shake');
        setTimeout(() => unitEl.classList.remove('hit-shake'), 460);
        spawnHitSlash(unitEl, true);
        spawnUnitFloatText(unitEl, `⚡-${ev.amount} エネ除外!`, 'cheat-dmg');
      }
    } else if (ev.type === 'gauge_drain') {
      SFX.cheat();
      const leaderMount = shellMount.querySelector(ev.player === 0 ? '#playerLeaderMount' : '#enemyLeaderMount');
      if (leaderMount) {
        leaderMount.classList.add('hit-shake');
        setTimeout(() => leaderMount.classList.remove('hit-shake'), 460);
        spawnUnitFloatText(leaderMount, `😈 ZONE -${ev.amount}!`, 'cheat-dmg');
      }
    } else if (ev.type === 'force_switch') {
      SFX.evolve();
      const pulledEl = findUnitEl(ev.pulledUid, ev.player === 0 ? '#playerActiveSlot' : '#enemyActiveSlot');
      if (pulledEl) {
        pulledEl.classList.add('fx-summon-pop');
        setTimeout(() => pulledEl.classList.remove('fx-summon-pop'), 550);
        spawnUnitFloatText(pulledEl, '⇄ 強制スイッチ!', 'buff');
      }
    } else if (ev.type === 'retreat') {
      SFX.flip();
      const nextEl = findUnitEl(ev.uid, ev.player === 0 ? '#playerActiveSlot' : '#enemyActiveSlot');
      if (nextEl) {
        nextEl.classList.add('fx-summon-pop');
        setTimeout(() => nextEl.classList.remove('fx-summon-pop'), 520);
        spawnUnitFloatText(nextEl, ev.cost > 0 ? `⇄ 交代 (⚡-${ev.cost})` : '⇄ 無料交代!', 'energy');
      }
    } else if (ev.type === 'inflict_status') {
      SFX.cheat();
      const st = STATUS_INFO[ev.status];
      const unitEl = findUnitEl(ev.uid, ev.player === 0 ? '#playerActiveSlot' : '#enemyActiveSlot');
      if (unitEl && st) {
        unitEl.classList.add('hit-shake');
        setTimeout(() => unitEl.classList.remove('hit-shake'), 420);
        spawnUnitFloatText(unitEl, `${st.icon} ${st.name}!`, 'cheat');
      }
    } else if (ev.type === 'status_tick') {
      SFX.attack();
      const unitEl = findUnitEl(ev.uid, ev.player === 0 ? '#playerActiveSlot' : '#enemyActiveSlot');
      if (unitEl) {
        unitEl.classList.add('hit-shake');
        setTimeout(() => unitEl.classList.remove('hit-shake'), 420);
        spawnUnitFloatText(unitEl, `💢 -${ev.amount}`, 'dmg');
      }
    } else if (ev.type === 'status_wake') {
      SFX.heal();
      const unitEl = findUnitEl(ev.uid, ev.player === 0 ? '#playerActiveSlot' : '#enemyActiveSlot');
      if (unitEl) spawnUnitFloatText(unitEl, '🪙 目覚めた!', 'heal');
    } else if (ev.type === 'status_asleep') {
      const unitEl = findUnitEl(ev.uid, ev.player === 0 ? '#playerActiveSlot' : '#enemyActiveSlot');
      if (unitEl) spawnUnitFloatText(unitEl, '😴 眠気でワザ不可', 'cheat');
    } else if (ev.type === 'status_cure') {
      SFX.heal();
      const unitEl = findUnitEl(ev.uid, ev.player === 0 ? '#playerActiveSlot' : '#enemyActiveSlot');
      if (unitEl) {
        unitEl.classList.add('fx-heal-glow');
        setTimeout(() => unitEl.classList.remove('fx-heal-glow'), 650);
        spawnUnitFloatText(unitEl, '✨ 状態回復!', 'heal');
      }
    } else if (ev.type === 'damage') {
      const unitEl = findUnitEl(ev.uid, ev.player === 0 ? '#playerActiveSlot' : '#enemyActiveSlot');
      if (unitEl) {
        unitEl.classList.add('hit-shake');
        setTimeout(() => unitEl.classList.remove('hit-shake'), 420);
        spawnHitSlash(unitEl, !!ev.isCheat || !!ev.isSelf);
        spawnUnitFloatText(unitEl, ev.isSelf ? `反動 -${ev.amount}` : `-${ev.amount}`, ev.isSelf ? 'cheat-dmg' : 'dmg');
      }
    }
  };

  /** サブ結果イベントをわかりやすい日本語チップ文言へ変換 */
  const formatResultChip = (ev) => {
    const who = ev.player === 0 ? '自分' : '相手';
    if (ev.type === 'draw') return `🃏 ${ev.count}枚ドロー`;
    if (ev.type === 'heal') return `💚 ${who} HP+${ev.amount}回復`;
    if (ev.type === 'energy') {
      return ev.targetName
        ? `⚡ 《${ev.targetName}》エネ+${ev.amount || 1}`
        : `⚡ ${who} エネ+${ev.amount || 1}`;
    }
    if (ev.type === 'buff') return `🔥 ワザダメ +${ev.amount}`;
    if (ev.type === 'cost_discount') return `⚡ 全ワザエネ -${ev.amount}${ev.turns > 1 ? ` (${ev.turns}T)` : ''}`;
    if (ev.type === 'nullify_recoil') return '🛡 反動ダメージ0';
    if (ev.type === 'recoil_blocked') return '🛡 反動ダメージ無効！';
    if (ev.type === 'painless_on') return '✨ 無痛状態ON（状態異常デバフ無効）';
    if (ev.type === 'painless_block') return '✨ 無痛でデバフ無効化！';
    if (ev.type === 'shield') return `🛡 次の被ダメ -${ev.amount}`;
    if (ev.type === 'energy_break') return `⚡ ${who}のエネ -${ev.amount}除外`;
    if (ev.type === 'gauge_drain') return `😈 ${who}ZONE -${ev.amount}`;
    if (ev.type === 'force_switch') return '⇄ 強制ポジション交代！';
    if (ev.type === 'status_cure') return `✨ ${who}の状態異常回復`;
    if (ev.type === 'inflict_status') {
      const st = STATUS_INFO[ev.status];
      return st ? `${st.icon} ${who}が${st.name}${ev.sleepGuardActive ? '(🛡脱力ガード)' : ''}` : null;
    }
    if (ev.type === 'damage') {
      return ev.isSelf ? `💥 反動/自傷 -${ev.amount}` : `💥 ${who}に追加 -${ev.amount}`;
    }
    return null;
  };

  /** イベント配列を人間が理解しやすいステップ単位へグループ化 */
  const buildFxSteps = (events) => {
    const steps = [];
    let currentParent = null;
    const SUB_TYPES = new Set([
      'draw', 'heal', 'energy', 'buff', 'cost_discount', 'nullify_recoil',
      'recoil_blocked', 'painless_on', 'painless_block', 'shield',
      'energy_break', 'gauge_drain', 'force_switch', 'inflict_status',
      'status_cure', 'damage'
    ]);

    for (const ev of events) {
      if (ev.type === 'turn_start' || ev.type === 'status_wake' || ev.type === 'status_asleep') {
        steps.push({ kind: 'fx_only', ev });
        currentParent = null;
      } else if (ev.type === 'coin_flip' || ev.type === 'battle_start' || ev.type === 'ko' || ev.type === 'evolve' || ev.type === 'status_tick') {
        steps.push({ kind: ev.type, ev, subs: [] });
        currentParent = null;
      } else if (ev.type === 'play_spell' || ev.type === 'zone' || ev.type === 'attack') {
        const step = { kind: ev.type, ev, subs: [] };
        steps.push(step);
        currentParent = step;
      } else if (ev.type === 'summon' || ev.type === 'retreat') {
        steps.push({ kind: ev.type, ev, subs: [] });
        currentParent = null;
      } else if (SUB_TYPES.has(ev.type)) {
        if (ev.type === 'draw' && currentParent) {
          const parentActor = currentParent.kind === 'attack' ? currentParent.ev.attacker : currentParent.ev.player;
          if (ev.player !== parentActor) {
            steps.push({ kind: 'fx_only', ev });
            currentParent = null;
            continue;
          }
        }
        if (currentParent) {
          currentParent.subs.push(ev);
        } else {
          steps.push({ kind: 'standalone_sub', ev, subs: [] });
        }
      }
    }
    return steps;
  };

  const findUnitCardByUid = (uid, playerIdx) => {
    const p = battle.players[playerIdx];
    if (!p) return null;
    const unit = [p.active, ...p.bench].find((u) => u && u.uid === uid) || p.active;
    return unit ? getCardById(unit.cardId) : null;
  };

  /**
   * ポケポケ風スマート進行：
   * - 1ステップずつ重ならず順番に再生し、強制停止なしでテンポよく自動進行（タップで即送りも可）
   * - 高速スキップON時はさらに爆速短縮
   */
  const playBattleEffects = (events) => {
    if (!Array.isArray(events) || events.length === 0) return Promise.resolve();
    const steps = buildFxSteps(events);
    if (steps.length === 0) return Promise.resolve();

    const runSteps = async () => {
      for (const step of steps) {
        if (battleClosed) return;
        const ev = step.ev;

        if (step.kind === 'fx_only') {
          triggerBoardFx(ev);
          continue;
        }

        if (step.kind === 'battle_start') {
          SFX.battleStart();
          await showBannerCutIn({
            tag: '⚔️ VITAL CARD ARENA ⚔️',
            title: 'BATTLE START!!',
            sub: ev.firstPlayer === 0
              ? 'あなたの先攻！（1T目は通常エネ・ビルド・攻撃不可）'
              : '相手の先攻！（後攻1Tはエネ付与＆攻撃OK）',
            variant: 'start',
            durationMs: 1050,
            fastDurationMs: 420
          });
          continue;
        }

        if (step.kind === 'coin_flip') {
          await playCoinFlipEvent(ev);
          continue;
        }

        if (step.kind === 'play_spell') {
          const card = getCardById(ev.cardId);
          const isMe = ev.player === 0;
          const oppNameLabel = isPvp ? `👤 ${battle.players[1]?.name || '相手'}` : '🤖 相手';
          const kindLabel = ev.cardType === 'gear' ? '🔧 ギア' : '📣 サポート';
          const actor = isMe ? `あなた：${kindLabel}` : `${oppNameLabel}が${kindLabel}を使用`;
          const variant = ev.isCheat ? 'cheat' : ev.cardType === 'gear' ? 'gear' : 'support';
          if (ev.isCheat) SFX.cheat();
          else SFX.spell();

          const chips = [];
          for (const sub of step.subs) {
            triggerBoardFx(sub);
            const txt = formatResultChip(sub);
            if (txt && !chips.includes(txt)) chips.push(txt);
          }

          await showPokeCardShowcase({
            card,
            actorLabel: actor,
            titleText: card?.name || '',
            resultChips: chips,
            variant,
            durationMs: isMe ? 980 : 1320,
            fastDurationMs: isMe ? 360 : 450,
            isPlayer: isMe
          });
          continue;
        }

        if (step.kind === 'evolve') {
          SFX.evolve();
          const card = getCardById(ev.cardId);
          const isMe = ev.player === 0;
          const oppNameLabel = isPvp ? `👤 ${battle.players[1]?.name || '相手'}` : '🤖 相手';
          const unitEl = findUnitEl(ev.uid);
          if (unitEl) {
            unitEl.classList.add('fx-evolve-burst');
            setTimeout(() => unitEl.classList.remove('fx-evolve-burst'), 700);
            spawnUnitFloatText(unitEl, '⬆ ビルド!', 'buff');
          }
          await showPokeCardShowcase({
            card,
            actorLabel: isMe ? '⬆ ビルドアップ！' : `${oppNameLabel}がビルドアップ！`,
            titleText: `${card?.name || ''}（HP ${card?.hp || ''}）`,
            variant: ev.isCheat ? 'cheat' : 'evolve',
            durationMs: isMe ? 900 : 1180,
            fastDurationMs: 360,
            isPlayer: isMe
          });
          continue;
        }

        if (step.kind === 'zone') {
          const ld = getCardById(ev.leaderId);
          const isMe = ev.player === 0;
          const oppNameLabel = isPvp ? `👤 ${battle.players[1]?.name || '相手'}` : '🤖 相手';
          if (ev.isCheat) SFX.cheat();
          SFX.zone();
          const chips = [];
          for (const sub of step.subs) {
            triggerBoardFx(sub);
            const txt = formatResultChip(sub);
            if (txt && !chips.includes(txt)) chips.push(txt);
          }
          if (ld) {
            await showPokeCardShowcase({
              card: ld,
              actorLabel: isMe ? `🌟 ZONE覚醒（${ev.useCount || 1}回目）` : `${oppNameLabel} ZONE覚醒（${ev.useCount || 1}回目）`,
              titleText: `【${ld.zoneName}】`,
              resultChips: chips,
              variant: ev.isCheat ? 'cheat' : 'zone',
              durationMs: 1350,
              fastDurationMs: 480,
              isPlayer: isMe
            });
          }
          continue;
        }

        if (step.kind === 'attack') {
          if (ev.isCheat) SFX.cheat();
          SFX.attack();

          const attackerEl = findUnitEl(ev.attackerUid, ev.attacker === 0 ? '#playerActiveSlot' : '#enemyActiveSlot');
          const targetEl = findUnitEl(ev.targetUid, ev.attacker === 0 ? '#enemyActiveSlot' : '#playerActiveSlot');

          if (attackerEl) {
            const lungeCls = ev.attacker === 0 ? 'fx-lunge-up' : 'fx-lunge-down';
            attackerEl.classList.add(lungeCls);
            setTimeout(() => attackerEl.classList.remove(lungeCls), 500);
            spawnUnitFloatText(
              attackerEl,
              `${ev.isCheat ? '😈' : '💥'} ${ev.moveName}!`,
              ev.isCheat ? 'cheat' : 'move'
            );
          }
          spawnAttackBeam(attackerEl, targetEl, ev.isCheat);

          if (targetEl) {
            targetEl.classList.add('hit-shake');
            setTimeout(() => targetEl.classList.remove('hit-shake'), 440);
            spawnHitSlash(targetEl, ev.isCheat || ev.isWeakness);
            const dmgLabel = ev.isWeakness ? `🔥弱点 -${ev.damage}` : `-${ev.damage}`;
            const dmgVariant = ev.isWeakness ? 'weak-dmg' : ev.isCheat ? 'cheat-dmg' : 'dmg';
            spawnUnitFloatText(targetEl, dmgLabel, dmgVariant);
          }

          const chips = [];
          if (ev.isWeakness) chips.push('🔥 弱点 +20');
          for (const sub of step.subs) {
            triggerBoardFx(sub);
            const txt = formatResultChip(sub);
            if (txt && !chips.includes(txt)) chips.push(txt);
          }

          // 盤面を見せたままスマートなワザ結果ピルで完結（暗転モーダルなし！）
          await showBoardActionPill({
            icon: ev.isCheat ? '😈' : '💥',
            actor: ev.attacker === 0
              ? `${ev.attackerName} の攻撃`
              : `${isPvp ? `👤 ${battle.players[1]?.name || '相手'}` : '🤖 相手'}：${ev.attackerName}`,
            text: `【${ev.moveName}】 → ${ev.targetName} に ${ev.damage} ダメージ`,
            chips,
            variant: ev.isCheat ? 'cheat' : 'attack',
            durationMs: 920,
            fastDurationMs: 360
          });
          continue;
        }

        if (step.kind === 'ko') {
          SFX.ko();
          const leaderMount = shellMount.querySelector(ev.loser === 0 ? '#playerLeaderMount' : '#enemyLeaderMount');
          if (leaderMount) {
            leaderMount.classList.add('hit-shake');
            setTimeout(() => leaderMount.classList.remove('hit-shake'), 520);
            spawnUnitFloatText(leaderMount, `💥 リーダー -${ev.leaderDamage}!`, 'weak-dmg');
          }
          const isBig = (ev.leaderDamage || 0) >= 120;
          await showBannerCutIn({
            tag: isBig ? '👑 BIG KNOCKOUT!! 👑' : '🏆 KNOCKOUT!!',
            title: `${ev.cardName} 撃破！`,
            sub: `${ev.loser === 0 ? 'あなた' : (isPvp ? (battle.players[1]?.name || '相手') : '相手')}のリーダーへ -${ev.leaderDamage} 直撃！（残HP ${ev.leaderHpAfter}/${ev.leaderMaxHp}）`,
            variant: isBig ? 'ex-ko' : 'ko',
            durationMs: 1120,
            fastDurationMs: 440
          });
          continue;
        }

        if (step.kind === 'status_tick') {
          triggerBoardFx(ev);
          const unitCard = findUnitCardByUid(ev.uid, ev.player);
          await showBoardActionPill({
            icon: '💢',
            actor: '筋肉痛ダメージ',
            text: `${unitCard?.name || 'バイタリア'} に -${ev.amount}`,
            variant: 'subtle',
            durationMs: 660,
            fastDurationMs: 240
          });
          continue;
        }

        if (step.kind === 'summon') {
          if (ev.cardId === '__facedown__') {
            SFX.tap();
            continue;
          }
          triggerBoardFx(ev);
          if (ev.player === 1) {
            const card = getCardById(ev.cardId);
            await showBoardActionPill({
              icon: '🌱',
              actor: isPvp ? `👤 ${battle.players[1]?.name || '相手'}` : '🤖 相手',
              text: `${card?.name || ''} を${ev.zone === 'active' ? 'バトル場' : 'ベンチ'}に出した`,
              variant: 'subtle',
              durationMs: 620,
              fastDurationMs: 220
            });
          }
          continue;
        }

        if (step.kind === 'retreat') {
          triggerBoardFx(ev);
          if (ev.player === 1) {
            const card = findUnitCardByUid(ev.uid, 1);
            await showBoardActionPill({
              icon: '⇄',
              actor: isPvp ? `👤 ${battle.players[1]?.name || '相手'}` : '🤖 相手',
              text: `${card?.name || ''} と交代`,
              variant: 'subtle',
              durationMs: 620,
              fastDurationMs: 220
            });
          }
          continue;
        }

        if (step.kind === 'standalone_sub') {
          triggerBoardFx(ev);
          if (ev.player === 1 && ev.type === 'energy') {
            const card = findUnitCardByUid(ev.uid, 1);
            await showBoardActionPill({
              icon: '⚡',
              actor: isPvp ? `👤 ${battle.players[1]?.name || '相手'}` : '🤖 相手',
              text: `${card?.name || ''} にエネルギー +${ev.amount || 1}`,
              variant: 'subtle',
              durationMs: 580,
              fastDurationMs: 200
            });
          }
        }
      }
    };

    fxChain = fxChain.then(runSteps).catch((err) => {
      console.error('playBattleEffects error:', err);
    });
    return fxChain;
  };

  const renderLeaderHpMeter = (player, isEnemy = false) => {
    const pct = Math.max(0, Math.min(100, Math.round((player.leaderHp / Math.max(1, player.maxLeaderHp)) * 100)));
    const barColor = pct <= 25 ? '#EF4444' : pct <= 55 ? '#F59E0B' : '#10B981';
    return `
      <div class="leader-hp-meter ${isEnemy ? 'is-enemy' : 'is-player'} ${pct <= 25 ? 'is-danger' : ''}">
        <span class="lhm-label">${isEnemy ? '相手👑' : 'あなた👑'}</span>
        <div class="lhm-track"><div class="lhm-fill" style="width:${pct}%;background:${barColor}"></div></div>
        <strong class="lhm-val" style="color:${pct <= 25 ? '#FCA5A5' : '#FEF08A'}">${player.leaderHp}<small>/${player.maxLeaderHp}</small></strong>
      </div>
    `;
  };

  /** 📜 行動記録（自分・相手の全ターン履歴）モーダル */
  const openBattleLogModal = () => {
    overlay.querySelector('.battle-log-modal')?.remove();
    let filterActor = 'all'; // 'all' | '0' | '1'
    let sortOrder = 'newest'; // 'newest' | 'oldest'

    const modal = document.createElement('div');
    modal.className = 'detail-modal battle-log-modal';
    overlay.appendChild(modal);

    const renderLogBody = () => {
      const allLogs = Array.isArray(battle.log) ? battle.log : [];
      const filtered = allLogs.filter((entry) => {
        if (filterActor === 'all') return true;
        if (entry.kind === 'turn' || entry.actor === 'system') return true;
        return String(entry.actor) === filterActor;
      });
      const ordered = sortOrder === 'newest' ? filtered : [...filtered].reverse();

      const meCount = allLogs.filter((e) => e.actor === 0 && e.kind !== 'turn').length;
      const oppCount = allLogs.filter((e) => e.actor === 1 && e.kind !== 'turn').length;

      modal.innerHTML = `
        <div class="detail-dialog battle-log-dialog">
          <button class="detail-close" id="blCloseX">✕</button>
          <h3 class="section-title" style="margin-bottom:2px;">📜 行動記録（バトルログ）</h3>
          <div class="section-sub">相手・自分の全行動をターン順に確認できます（計 ${allLogs.length} 件）</div>
          <div class="bl-toolbar">
            <div class="bl-filters">
              <button type="button" class="bl-chip ${filterActor === 'all' ? 'active' : ''}" data-actor="all">すべて</button>
              <button type="button" class="bl-chip is-me ${filterActor === '0' ? 'active' : ''}" data-actor="0">👤 あなた (${meCount})</button>
              <button type="button" class="bl-chip is-enemy ${filterActor === '1' ? 'active' : ''}" data-actor="1">${isPvp ? `👤 ${battle.players[1]?.name || '相手'}` : '🤖 相手'} (${oppCount})</button>
            </div>
            <button type="button" class="bl-sort-btn" id="blSortBtn">
              ${sortOrder === 'newest' ? '⬇ 新しい順' : '⬆ 古い順'}
            </button>
          </div>
          <div class="bl-list">
            ${ordered.length === 0
              ? '<div class="bl-empty">まだ行動記録がありません</div>'
              : ordered.map((e) => {
                  const actorCls = e.kind === 'turn'
                    ? 'is-turn'
                    : e.kind === 'ko'
                      ? 'is-ko'
                      : e.actor === 0
                        ? 'is-me'
                        : e.actor === 1
                          ? 'is-enemy'
                          : 'is-system';
                  const actorTag = e.kind === 'turn'
                    ? `T${e.turn}`
                    : e.actor === 0
                      ? 'あなた'
                      : e.actor === 1
                        ? '相手'
                        : '進行';
                  return `
                    <div class="bl-item ${actorCls}">
                      <span class="bl-badge">${e.kind === 'turn' ? `TURN ${e.turn}` : `T${e.turn} ${actorTag}`}</span>
                      <span class="bl-text">${e.text}</span>
                    </div>
                  `;
                }).join('')}
          </div>
          <button type="button" class="btn-secondary" id="blCloseBtn">閉じる</button>
        </div>
      `;

      modal.querySelector('#blCloseX').addEventListener('click', () => { SFX.tap(); modal.remove(); });
      modal.querySelector('#blCloseBtn').addEventListener('click', () => { SFX.tap(); modal.remove(); });
      modal.querySelectorAll('[data-actor]').forEach((btn) => {
        btn.addEventListener('click', () => {
          SFX.tap();
          filterActor = btn.dataset.actor;
          renderLogBody();
        });
      });
      modal.querySelector('#blSortBtn').addEventListener('click', () => {
        SFX.tap();
        sortOrder = sortOrder === 'newest' ? 'oldest' : 'newest';
        renderLogBody();
      });
    };

    modal.addEventListener('click', (e) => {
      if (e.target === modal) { SFX.tap(); modal.remove(); }
    });
    renderLogBody();
  };

  const renderGaugePips = (gauge, max = 8) => {
    let html = '';
    for (let i = 0; i < max; i++) {
      html += `<span class="gauge-pip ${i < gauge ? 'filled' : ''}"></span>`;
    }
    return html;
  };

  /** 統一カード拡大＆アクション選択シート */
  const openActionSheet = ({ card, subtitle = '', detailsHtml = '', actions = [], hpOverride = null, maxHpOverride = null, isPlayerSide = true }) => {
    overlay.querySelector('.battle-action-sheet')?.remove();
    const sheet = document.createElement('div');
    sheet.className = 'battle-action-sheet';
    sheet.innerHTML = `
      <div class="action-sheet-dialog">
        <button class="detail-close" id="sheetCloseX">✕</button>
        <div class="action-sheet-card" id="sheetCardStage"></div>
        <div class="action-sheet-body">
          ${subtitle ? `<div class="action-sheet-sub">${subtitle}</div>` : ''}
          ${detailsHtml ? `<div class="action-sheet-details">${detailsHtml}</div>` : ''}
          <div class="action-sheet-btns" id="sheetBtns"></div>
        </div>
      </div>
    `;
    overlay.appendChild(sheet);

    const stageEl = sheet.querySelector('#sheetCardStage');
    stageEl.appendChild(renderCardElement(card, {
      size: 'lg',
      tilt: gameState.settings.tiltEnabled,
      flairTier: getCardFlairForSide(card.id, isPlayerSide),
      hpOverride,
      maxHpOverride
    }));

    const close = () => sheet.remove();
    sheet.querySelector('#sheetCloseX').addEventListener('click', close);
    sheet.addEventListener('click', (e) => { if (e.target === sheet) close(); });

    const btnsBox = sheet.querySelector('#sheetBtns');
    actions.forEach((act) => {
      const btn = document.createElement('button');
      const lockedByAuto = autoMode && !act.allowDuringAuto;
      btn.className = act.className || 'btn-primary';
      btn.disabled = !!act.disabled || lockedByAuto;
      btn.innerHTML = lockedByAuto ? `🤖 オート中（閲覧のみ）：${act.label}` : act.label;
      btn.addEventListener('click', () => {
        if (act.disabled || (autoMode && !act.allowDuringAuto)) return;
        close();
        act.onClick?.();
      });
      btnsBox.appendChild(btn);
    });

    const cancelBtn = document.createElement('button');
    cancelBtn.className = 'btn-secondary';
    cancelBtn.textContent = 'キャンセル / 閉じる';
    cancelBtn.addEventListener('click', () => {
      SFX.tap();
      close();
    });
    btnsBox.appendChild(cancelBtn);
  };

  /** 共通エンジンアクション実行（ソロ・PvPホスト双方で使用） */
  const runEngineAction = (targetState, playerIndex, action) => {
    switch (action.type) {
      case 'setup_place':
        return setupPlaceBasic(targetState, action.handIndex, action.targetZone || 'active', playerIndex);
      case 'setup_return':
        return setupReturnToHand(targetState, action.zone, action.benchIndex || 0, playerIndex);
      case 'setup_ready':
        return setSetupReady(targetState, playerIndex, action.ready !== false);
      case 'play_hand':
        return playHandCard(targetState, playerIndex, action.handIndex, action.targetUid ?? null);
      case 'attach_energy':
        return attachEnergy(targetState, playerIndex, action.targetUid);
      case 'activate_zone':
        return activateZone(targetState, playerIndex);
      case 'retreat':
        return retreatActive(targetState, playerIndex, action.benchIndex);
      case 'use_move':
        return useMove(targetState, playerIndex, action.moveIndex, action.options || {});
      case 'choose_active':
        return chooseNewActive(targetState, playerIndex, action.benchIndex);
      case 'end_turn':
        return endTurn(targetState, playerIndex);
      case 'surrender':
        return forfeitBattle(targetState, playerIndex, 'surrender');
      default:
        return { ok: false, error: '不明なアクションです' };
    }
  };

  const recordOwnZoneMissionIfNeeded = (viewerEvents) => {
    if (!Array.isArray(viewerEvents)) return;
    if (viewerEvents.some((ev) => ev.type === 'zone' && ev.player === 0)) {
      gameState.stats.zoneUsed += 1;
      recordMissionProgress(gameState, 'm_zone', 1);
      saveGameState(gameState);
    }
  };

  const playPvpStartCoinAndReveal = (nextState, nextEvents) => {
    if (battleClosed) return;
    setupTossing = true;
    const isMyFirst = nextState.firstPlayer === 0;
    playCoinTossOverlay({
      title: '🪙 先攻・後攻コイントス',
      subtitle: '表なら【あなたの先攻】／ 裏なら【相手の先攻】',
      interactive: false,
      isHeads: isMyFirst,
      headsLabel: '☀️ 表（OMOTE）！ あなたの先攻！',
      headsSub: '1T目は準備フェーズ（通常エネ・ビルド・攻撃不可・展開/サポートOK）',
      tailsLabel: '🌙 裏（URA）！ 相手の先攻！',
      tailsSub: '後攻1Tはビルド不可だが、すぐエネ付与＆攻撃できる！',
      onComplete: () => {
        if (battleClosed) return;
        setupTossing = false;
        battle = nextState;
        render();
        playBattleEffects(nextEvents).then(() => {
          if (!battleClosed && battle.phase === 'ended' && !finishedHandled) {
            handleBattleEnd();
          }
        });
      }
    });
  };

  const broadcastHostSync = (rawEvents = [], { coinStart = false, isRematch = false } = {}) => {
    if (!isPvp || pvpRole !== 'host' || !hostMasterBattle) return;
    pvpSyncSeq += 1;
    const phase = hostMasterBattle.phase;
    const hostView = createPerspectiveState(hostMasterBattle, 0);
    const guestView = createPerspectiveState(hostMasterBattle, 1);
    const hostEvents = remapEventsForViewer(rawEvents, 0, phase);
    const guestEvents = remapEventsForViewer(rawEvents, 1, phase);

    pvpSession.send({
      type: isRematch ? 'pvp_rematch_start' : 'pvp_sync',
      syncSeq: pvpSyncSeq,
      coinStart,
      state: guestView,
      events: guestEvents
    });

    recordOwnZoneMissionIfNeeded(hostEvents);

    if (coinStart) {
      playPvpStartCoinAndReveal(hostView, hostEvents);
      return;
    }

    battle = hostView;
    render();
    playBattleEffects(hostEvents).then(() => {
      if (!battleClosed && battle.phase === 'ended' && !finishedHandled) {
        handleBattleEnd();
      }
    });
  };

  const applyHostPvpAction = (actorIndex, action) => {
    if (!isPvp || pvpRole !== 'host' || !hostMasterBattle || battleClosed) return;
    const res = runEngineAction(hostMasterBattle, actorIndex, action);
    if (!res?.ok) {
      if (actorIndex === 0) {
        if (res?.error) showToast(res.error);
      } else {
        pvpSession.send({ type: 'pvp_error', error: res?.error || 'その操作は実行できません' });
      }
      return;
    }

    if (action.type === 'setup_ready' && res.bothReady) {
      const firstPlayer = Math.random() < 0.5 ? 0 : 1;
      finishSetup(hostMasterBattle, firstPlayer);
      const rawEvents = [...hostMasterBattle.lastEvents];
      broadcastHostSync(rawEvents, { coinStart: true });
      return;
    }

    const rawEvents = [...hostMasterBattle.lastEvents];
    if (actorIndex === 0 && action.type === 'setup_place') {
      if (action.targetZone === 'active') SFX.evolve();
      else SFX.tap();
    } else if (actorIndex === 0 && action.type === 'play_hand') {
      SFX.tap();
    }
    broadcastHostSync(rawEvents);
  };

  /** プレイヤー自身の全操作を受け付ける統一ディスパッチャ（ソロ戦／PvP両対応） */
  const dispatchPlayerAction = (action) => {
    if (battleClosed || finishedHandled) return;
    if (isPvp) {
      if (pvpWaitingInitialSync || setupTossing) return;
      if (pvpRole === 'host') {
        interactionMode = null;
        applyHostPvpAction(0, action);
      } else {
        if (pvpActionPending) return;
        interactionMode = null;
        setPvpPending(true);
        render();
        pvpSession.send({ type: 'pvp_action', action }).then((res) => {
          if (!res?.ok && !battleClosed) {
            setPvpPending(false);
            showToast(res?.error || '通信に失敗しました');
            render();
          }
        });
      }
      return;
    }

    // --- ソロ戦／ダンジョン戦（既存ローカル実行） ---
    interactionMode = null;
    const res = runEngineAction(battle, 0, action);
    const evs = [...battle.lastEvents];
    if (!res?.ok) {
      if (res?.error) showToast(res.error);
      render();
      return;
    }
    if (action.type === 'setup_place') {
      if (action.targetZone === 'active') SFX.evolve();
      else SFX.tap();
    } else if (action.type === 'play_hand') {
      SFX.tap();
    }
    recordOwnZoneMissionIfNeeded(evs);
    render();
    playBattleEffects(evs).then(() => {
      if (action.type === 'choose_active') {
        scheduleCpuIfNeeded(isSkipMode() ? 220 : 340);
      } else if (action.type === 'play_hand' || action.type === 'use_move' || action.type === 'activate_zone' || action.type === 'end_turn') {
        checkBattleEndAndScheduleCpu();
      }
    });
  };

  /** 手札カードタップ時：セットアップ時・通常ターン時ともに拡大確認→選択実行！ */
  const inspectHandCard = (handIndex) => {
    const me = battle.players[0];
    const card = getCardById(me.hand[handIndex]);
    if (!card) return;

    // --- セットアップフェーズ（最初のベースバイタリア選択！） ---
    if (battle.phase === 'setup') {
      const myReady = Boolean(isPvp && battle.setupReady?.[0]);
      const isBasic = card.type === 'unit' && card.stage === 'basic';
      let subtitle = myReady
        ? '✅ 準備完了済みです（配置を変えるには下のボタンで準備解除してください）'
        : isBasic
          ? (!me.active
            ? '🌱 初期配置：最初のバトル場に出すベースバイタリアを選べます'
            : '🌱 初期配置：追加でベンチに出すか、そのままバトル開始できます')
          : '⚠ 最初に場に出せるのは「🌱 ベースバイタリア」のみです（バトル開始後に使用可能）';
      const detailsHtml = card.type === 'unit'
        ? (card.moves || []).map((m) => `
            <div class="sheet-info-row"><span>${'⚡'.repeat(m.cost)} <strong>${m.name}</strong></span><strong style="color:#FDE047">${m.damage}</strong></div>
            <div class="sheet-info-desc">${m.desc || ''}</div>
          `).join('')
        : `<div class="sheet-effect-box">${card.desc || ''}</div>`;

      const actions = [];
      if (!myReady && isBasic && !me.active) {
        actions.push({
          label: '⚔️ このベースを最初のバトル場に出す！',
          className: 'btn-gold',
          onClick: () => {
            dispatchPlayerAction({ type: 'setup_place', handIndex, targetZone: 'active' });
          }
        });
      } else if (!myReady && isBasic && me.active && me.bench.length < 3) {
        actions.push({
          label: '🌱 このベースを初期ベンチに出す',
          className: 'btn-primary',
          onClick: () => {
            dispatchPlayerAction({ type: 'setup_place', handIndex, targetZone: 'bench' });
          }
        });
      }
      openActionSheet({ card, subtitle, detailsHtml, actions, isPlayerSide: true });
      return;
    }

    // --- メインバトルフェーズ ---
    const isMyTurn = battle.activePlayer === 0 && battle.phase === 'main' && !pvpActionPending;
    const check = canPlayCard(battle, 0, handIndex);
    let subtitle = '';
    let detailsHtml = '';
    const actions = [];

    if (card.type === 'unit' && card.stage === 'basic') {
      subtitle = '🌱 ベースバイタリア（ベンチに出して育成できます）';
      detailsHtml = (card.moves || []).map((m) => `
        <div class="sheet-info-row"><span>${'⚡'.repeat(m.cost)} <strong>${m.name}</strong></span><strong style="color:#FDE047">${m.damage}</strong></div>
        <div class="sheet-info-desc">${m.desc || ''}</div>
      `).join('');

      if (isMyTurn) {
        actions.push({
          label: check.ok ? '🌱 ベンチに出す' : `🌱 ベンチに出せない（${check.reason}）`,
          className: 'btn-primary',
          disabled: !check.ok,
          onClick: () => {
            dispatchPlayerAction({ type: 'play_hand', handIndex });
          }
        });
      }
    } else if (card.type === 'unit' && card.stage === 'stage1') {
      const pre = getCardById(card.evolvesFrom);
      subtitle = card.isEx
        ? `✦ APEXビルドバイタリア（${pre ? pre.name : 'ベース'}に重ねてビルドアップ！）`
        : `⬆ ビルドバイタリア（${pre ? pre.name : 'ベース'}に重ねてビルドアップ！）`;
      detailsHtml = (card.moves || []).map((m) => `
        <div class="sheet-info-row"><span>${'⚡'.repeat(m.cost)} <strong>${m.name}</strong></span><strong style="color:#FDE047">${m.damage}</strong></div>
        <div class="sheet-info-desc">${m.desc || ''}</div>
      `).join('');

      if (isMyTurn) {
        if (check.ok && check.targets?.length) {
          check.targets.forEach((t) => {
            const targetUnit = t.zone === 'active' ? me.active : me.bench[t.index];
            const targetCard = getCardById(targetUnit.cardId);
            const loc = t.zone === 'active' ? 'バトル場' : `ベンチ${t.index + 1}`;
            actions.push({
              label: `⬆ ${loc}の《${targetCard.name}》をビルドアップ！`,
              className: 'btn-gold',
              onClick: () => {
                dispatchPlayerAction({ type: 'play_hand', handIndex, targetUid: t.uid });
              }
            });
          });
        } else {
          actions.push({
            label: `⬆ ビルドできません（${check.reason}）`,
            className: 'btn-secondary',
            disabled: true
          });
        }
      }
    } else if (card.type === 'support') {
      subtitle = isForbiddenCard(card)
        ? '🚫 禁断サポート（デッキ1枚制限／1ターン1枚）'
        : '📣 サポートカード（自分の番に1枚だけ使用可能）';
      detailsHtml = `<div class="sheet-effect-box">${card.desc}</div>`;
      if (isMyTurn) {
        if ((card.effect?.forceSwitchEnemy || card.effect?.forceSwitchEnemyOptional) && check.ok && check.enemyBenchTargets?.length) {
          // 強制スイッチ系：呼び出したい相手ベンチを直接選べる！
          check.enemyBenchTargets.forEach((t) => {
            const targetCard = getCardById(t.cardId);
            const targetUnit = battle.players[1].bench[t.index];
            actions.push({
              label: card.effect?.directEnemyDamage
                ? `🌊 全体${card.effect.directEnemyDamage}ダメ＆相手の《${targetCard?.name || 'ベンチ'}》(HP ${targetUnit?.hp}/${targetUnit?.maxHp}) を引きずり出す！`
                : `⇄ 相手の《${targetCard?.name || 'ベンチ'}》(HP ${targetUnit?.hp}/${targetUnit?.maxHp}) を引きずり出す！`,
              className: 'btn-gold',
              onClick: () => {
                dispatchPlayerAction({ type: 'play_hand', handIndex, targetUid: t.uid });
              }
            });
          });
        } else {
          actions.push({
            label: check.ok
              ? (card.isCheatStyle ? '📣 このサポートを発動する！' : '📣 このサポートを使用する')
              : `📣 使用できません（${check.reason}）`,
            className: card.isCheatStyle ? 'btn-cheat' : 'btn-gold',
            disabled: !check.ok,
            onClick: () => {
              dispatchPlayerAction({ type: 'play_hand', handIndex });
            }
          });
        }
      }
    } else if (card.type === 'gear') {
      subtitle = '🔧 ギア道具カード（自分の番に何度でも使用可能）';
      detailsHtml = `<div class="sheet-effect-box">${card.desc}</div>`;
      if (isMyTurn) {
        actions.push({
          label: check.ok ? '🔧 このギアを使用する' : `🔧 使用できません（${check.reason}）`,
          className: 'btn-primary',
          disabled: !check.ok,
          onClick: () => {
            dispatchPlayerAction({ type: 'play_hand', handIndex });
          }
        });
      }
    }

    openActionSheet({ card, subtitle, detailsHtml, actions, isPlayerSide: true });
  };

  /** ベンチへのエネルギー加速ワザ実行（ベンチ2体以上なら加速先を選択！） */
  const executePlayerMove = (moveIndex, options = {}) => {
    dispatchPlayerAction({ type: 'use_move', moveIndex, options });
  };

  const openBenchEnergyPickerModal = (move, moveIndex) => {
    overlay.querySelector('.bench-energy-picker-modal')?.remove();
    const me = battle.players[0];
    const modal = document.createElement('div');
    modal.className = 'detail-modal bench-energy-picker-modal';
    modal.innerHTML = `
      <div class="detail-dialog">
        <button class="detail-close" id="bepCloseX">✕</button>
        <h3 class="section-title" style="margin-bottom:2px;">⚡ エネ加速先を選択（+${move.addEnergyBench}）</h3>
        <div class="section-sub" style="text-align:center;">ワザ【${move.name}】でエネルギーを +${move.addEnergyBench} するベンチのバイタリアを選んでください</div>
        <div class="bench-energy-picker-list" id="bepList"></div>
        <button type="button" class="btn-secondary" id="bepCancelBtn">キャンセル</button>
      </div>
    `;
    overlay.appendChild(modal);

    const close = () => modal.remove();
    modal.querySelector('#bepCloseX').addEventListener('click', () => { SFX.tap(); close(); });
    modal.querySelector('#bepCancelBtn').addEventListener('click', () => { SFX.tap(); close(); });
    modal.addEventListener('click', (e) => { if (e.target === modal) { SFX.tap(); close(); } });

    const listEl = modal.querySelector('#bepList');
    me.bench.forEach((bUnit) => {
      const bCard = getCardById(bUnit.cardId);
      if (!bCard) return;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'bep-option-btn';
      btn.innerHTML = `
        <div class="bep-thumb"></div>
        <div class="bep-info">
          <div class="bep-name">${bCard.name}</div>
          <div class="bep-meta">HP ${bUnit.hp}/${bUnit.maxHp}</div>
          <div class="bep-energy-preview">⚡${bUnit.energy} → <strong>⚡${bUnit.energy + move.addEnergyBench}</strong>（+${move.addEnergyBench}加速！）</div>
        </div>
      `;
      btn.querySelector('.bep-thumb').appendChild(renderCardElement(bCard, {
        size: 'xs',
        tilt: false,
        flairTier: getFlairTier(gameState, bCard.id),
        hpOverride: bUnit.hp,
        maxHpOverride: bUnit.maxHp
      }));
      btn.addEventListener('click', () => {
        SFX.tap();
        close();
        executePlayerMove(moveIndex, { benchEnergyTargetUid: bUnit.uid });
      });
      listEl.appendChild(btn);
    });
  };

  /** エネルギー未付与のまま「ターン終了」を押したときの付け忘れ防止アラート */
  const openEndTurnEnergyAlert = (onConfirmEndTurn) => {
    overlay.querySelector('.energy-remind-modal')?.remove();
    const me = battle.players[0];
    const onlyActive = Boolean(me.active && me.bench.length === 0);
    const activeCard = me.active ? getCardById(me.active.cardId) : null;
    const modal = document.createElement('div');
    modal.className = 'detail-modal energy-remind-modal';
    modal.innerHTML = `
      <div class="detail-dialog energy-remind-dialog">
        <button class="detail-close" id="erCloseX" aria-label="閉じる">✕</button>
        <div class="er-icon">⚡</div>
        <h3 class="section-title" style="margin-bottom:2px;">エネルギー未付与です！</h3>
        <div class="section-sub" style="text-align:center;">
          このターンのエネルギー（+1）をまだ付けていません。<br>そのままターンを終了しますか？
        </div>
        <div class="er-actions">
          <button type="button" class="btn-gold" id="erAttachBtn">
            ${onlyActive
              ? `⚡ ${activeCard ? `《${activeCard.name}》` : 'バトル場'}へエネ+1して戻る`
              : '⚡ 戻ってエネを付ける'}
          </button>
          <button type="button" class="btn-secondary" id="erConfirmEndBtn">
            このままターン終了する
          </button>
        </div>
      </div>
    `;
    overlay.appendChild(modal);

    const close = () => modal.remove();
    modal.querySelector('#erCloseX').addEventListener('click', () => { SFX.tap(); close(); });
    modal.addEventListener('click', (e) => { if (e.target === modal) { SFX.tap(); close(); } });

    modal.querySelector('#erAttachBtn').addEventListener('click', () => {
      SFX.tap();
      close();
      if (onlyActive && me.active && me.energyAvailable) {
        dispatchPlayerAction({ type: 'attach_energy', targetUid: me.active.uid });
      } else {
        interactionMode = { type: 'energy' };
        render();
      }
    });

    modal.querySelector('#erConfirmEndBtn').addEventListener('click', () => {
      SFX.tap();
      close();
      onConfirmEndTurn?.();
    });
  };

  const triggerPlayerMove = (moveIndex) => {
    const chk = canUseMove(battle, 0, moveIndex);
    if (!chk.ok) {
      showToast(chk.reason);
      return;
    }
    const move = chk.move;
    const me = battle.players[0];
    if (move?.addEnergyBench && me.bench.length >= 2) {
      SFX.tap();
      openBenchEnergyPickerModal(move, moveIndex);
      return;
    }
    executePlayerMove(moveIndex, me.bench[0] ? { benchEnergyTargetUid: me.bench[0].uid } : {});
  };

  /** 盤面バイタリアタップ時：拡大＋状態確認＋操作選択 */
  const inspectFieldUnit = (unit, isPlayer, isActive, benchIndex = 0) => {
    const card = getCardById(unit.cardId);
    if (!card) return;
    const me = battle.players[0];

    // セットアップ中に配置済みたねをタップ → 選び直し可能！
    if (battle.phase === 'setup' && isPlayer) {
      const myReady = Boolean(isPvp && battle.setupReady?.[0]);
      openActionSheet({
        card,
        subtitle: myReady
          ? `✅ 準備完了中（${isActive ? 'バトル場' : `ベンチ${benchIndex + 1}`}・解除すれば選び直し可）`
          : `🌱 初期配置中（${isActive ? 'バトル場' : `ベンチ${benchIndex + 1}`}）`,
        detailsHtml: (card.moves || []).map((m) => `
          <div class="sheet-info-row"><span>${'⚡'.repeat(m.cost)} <strong>${m.name}</strong></span><strong style="color:#FDE047">${m.damage}</strong></div>
          <div class="sheet-info-desc">${m.desc || ''}</div>
        `).join(''),
        actions: myReady ? [] : [
          {
            label: '↩ 手札に戻して選び直す',
            className: 'btn-secondary',
            onClick: () => {
              SFX.tap();
              dispatchPlayerAction({
                type: 'setup_return',
                zone: isActive ? 'active' : 'bench',
                benchIndex
              });
            }
          }
        ],
        isPlayerSide: true
      });
      return;
    }

    const isMyTurn = battle.activePlayer === 0 && battle.phase === 'main' && !pvpActionPending;
    const weakEl = getWeaknessElement(card.element);
    const statuses = getUnitStatuses(unit);
    const statusLabels = statuses.map((sid) => STATUS_INFO[sid]).filter(Boolean);
    const ownerPlayer = isPlayer ? me : battle.players[1];
    const retCost = (ownerPlayer.freeRetreat || hasAlwaysFreeRetreat(ownerPlayer)) ? 0 : (card.retreatCost ?? 1);
    const statusSub = [
      ...statusLabels.map((st) => `${st.icon}${st.name}`),
      ...(unit.painless ? ['✨無痛'] : [])
    ].join(' ');
    const subtitle = `${isPlayer ? '自分' : '相手'}の${isActive ? 'バトル場' : 'ベンチ'} ｜ HP ${unit.hp}/${unit.maxHp} ｜ ⚡${unit.energy} ｜ 交代⚡${retCost}${weakEl ? ` ｜ 弱点:${weakEl.icon}+${WEAKNESS_BONUS}` : ''}${statusSub ? ` ｜ ${statusSub}` : ''}`;
    const detailsHtml = `
      ${statusLabels.map((st) => `<div class="sheet-status-alert">${st.icon} <strong>${st.name}状態：</strong>${st.desc}</div>`).join('')}
      ${unit.painless ? `<div class="sheet-status-alert" style="border-color:rgba(250,204,21,0.45);background:rgba(250,204,21,0.12);color:#FEF08A;">✨ <strong>無痛状態：</strong>自分の状態異常デメリット（💢終了時10ダメ・🍔攻撃-10＆交代不可・😴ワザ不可）をすべて無効化中！</div>` : ''}
      ${hasSleepGuard(unit) ? `<div class="sheet-status-alert" style="border-color:rgba(96,165,250,0.5);background:rgba(59,130,246,0.16);color:#BAE6FD;">🛡 <strong>コーチラグ固有・脱力ガード有効：</strong>😴眠気中のため攻撃を受けるときコイン表でダメージ -30 軽減！（自発・相手付与とも有効）</div>` : ''}
      ${(card.moves || []).map((m) => {
        const est = (isPlayer && isActive)
          ? estimateMoveDamage(battle, 0, m)
          : { total: m.damage || 0, isWeakness: false, enemyStatusBonus: 0, selfStatusBonus: 0, benchBonus: 0, bonusSum: 0, fullPenalty: 0 };
        const effCost = isPlayer ? getEffectiveMoveCost(me, m) : m.cost;
        const discounted = effCost < m.cost;
        const costText = effCost === 0 ? '⚡0' : '⚡'.repeat(effCost);
        const notes = [];
        if (est.isWeakness) notes.push('弱点+20');
        if (est.enemyStatusBonus > 0) notes.push(`異常特効+${est.enemyStatusBonus}`);
        if (est.selfStatusBonus > 0) notes.push(`自異常+${est.selfStatusBonus}`);
        if (est.benchBonus > 0) notes.push(`連携+${est.benchBonus}`);
        if (est.fullPenalty > 0) notes.push(`満腹-${est.fullPenalty}`);
        return `
          <div class="sheet-info-row"><span>${discounted ? `<strong style="color:#5EEAD4">${costText}(割引)</strong>` : costText} <strong>${m.name}</strong></span><strong style="color:${est.bonusSum > 0 ? '#FB7185' : '#FDE047'}">${est.total}${notes.length ? ` (${notes.join('・')})` : ''}</strong></div>
          <div class="sheet-info-desc">${m.desc || ''}</div>
        `;
      }).join('')}
    `;

    const actions = [];

    if (isPlayer && battle.phase === 'choose_active' && battle.chooseForPlayer === 0 && !isActive && !pvpActionPending) {
      actions.push({
        label: '⚔️ このバイタリアをバトル場へ送り出す',
        className: 'btn-gold',
        onClick: () => {
          SFX.tap();
          dispatchPlayerAction({ type: 'choose_active', benchIndex });
        }
      });
    } else if (isPlayer && isMyTurn) {
      if (me.energyAvailable) {
        actions.push({
          label: '⚡ このバイタリアにエネルギーを付与（+1）',
          className: 'btn-primary',
          onClick: () => {
            dispatchPlayerAction({ type: 'attach_energy', targetUid: unit.uid });
          }
        });
      }

      me.hand.forEach((hId, hIdx) => {
        const hCard = getCardById(hId);
        if (hCard?.type === 'unit' && hCard.stage === 'stage1' && hCard.evolvesFrom === unit.baseId) {
          const targets = getEvolvableTargets(battle, 0, hCard);
          if (targets.some((t) => t.uid === unit.uid)) {
            actions.push({
              label: `⬆ 手札の《${hCard.name}》へビルドアップ！`,
              className: 'btn-gold',
              onClick: () => {
                dispatchPlayerAction({ type: 'play_hand', handIndex: hIdx, targetUid: unit.uid });
              }
            });
          }
        }
      });

      if (isActive) {
        (card.moves || []).forEach((m, mIdx) => {
          const chk = canUseMove(battle, 0, mIdx);
          const est = estimateMoveDamage(battle, 0, m);
          actions.push({
            label: chk.ok
              ? `💥 ワザ【${m.name}】で攻撃（${est.total}ダメ）`
              : `💥 【${m.name}】不可（${chk.reason}）`,
            className: card.element === 'cheat' ? 'btn-cheat' : 'btn-gold',
            disabled: !chk.ok,
            onClick: () => {
              triggerPlayerMove(mIdx);
            }
          });
        });

        // バトル場のカード自身からもベンチと交代（にげる）できるように！
        if (me.bench.length > 0) {
          const retChk = canRetreatActive(battle, 0);
          if (retChk.ok) {
            me.bench.forEach((bUnit, bIdx) => {
              const bCard = getCardById(bUnit.cardId);
              actions.push({
                label: `⇄ 《${bCard?.name || 'ベンチ'}》(HP ${bUnit.hp}/${bUnit.maxHp}) と交代（${retChk.cost > 0 ? `⚡${retChk.cost}消費` : '無料'}）`,
                className: 'btn-secondary',
                onClick: () => {
                  dispatchPlayerAction({ type: 'retreat', benchIndex: bIdx });
                }
              });
            });
          } else {
            actions.push({
              label: `⇄ 交代不可（${retChk.reason}）`,
              className: 'btn-secondary',
              disabled: true
            });
          }
        }
      } else {
        const retChk = canRetreatActive(battle, 0);
        actions.push({
          label: retChk.ok
            ? `⇄ バトル場と交代する（交代コスト ${retChk.cost > 0 ? `⚡${retChk.cost}` : '⚡0 無料'}）`
            : `⇄ 交代不可（${retChk.reason}）`,
          className: retChk.ok ? 'btn-primary' : 'btn-secondary',
          disabled: !retChk.ok,
          onClick: () => {
            dispatchPlayerAction({ type: 'retreat', benchIndex });
          }
        });
      }
    }

    openActionSheet({
      card,
      subtitle,
      detailsHtml,
      actions,
      hpOverride: unit.hp,
      maxHpOverride: unit.maxHp,
      isPlayerSide: isPlayer
    });
  };

  /** リーダーカードタップ時：拡大＋ZONE覚醒確認＆発動 */
  const inspectLeaderCard = (playerIndex) => {
    const p = battle.players[playerIndex];
    const leader = getCardById(p.leaderId);
    if (!leader) return;
    const isPlayer = playerIndex === 0;
    const passive = isPassiveLeader(leader.id);
    const maxCost = getMaxZoneGauge(p);
    const ready = isPlayer && !pvpActionPending && canUseZone(battle, 0);
    const subtitle = passive
      ? `👑 ${isPlayer ? 'あなたの' : '相手の'}リーダー ｜ ⚡ 常時発動特性（ZONE溜めなし）`
      : `👑 ${isPlayer ? 'あなたの' : '相手の'}リーダー ｜ ZONE ${p.vitalGauge}/${maxCost}（ゲージ満タンで何度でも発動可・1T1回${p.zoneUseCount > 0 ? ` ／ 発動${p.zoneUseCount}回` : ''}）`;
    const detailsHtml = `
      <div class="sheet-effect-box">
        <strong style="color:${passive ? '#5EEAD4' : '#FDE047'}">${passive ? '⚡ リーダー常時特性' : '🌟 ZONE覚醒'}【${leader.zoneName}】</strong><br>
        ${leader.zoneDesc}
      </div>
    `;
    const actions = [];
    if (isPlayer && battle.phase !== 'setup') {
      if (passive) {
        actions.push({
          label: '⚡ 常時発動中（操作不要・ずっと有効！）',
          className: 'btn-secondary',
          disabled: true
        });
      } else {
        actions.push({
          label: ready
            ? `🌟 ZONE覚醒【${leader.zoneName}】を発動する！`
            : p.zoneUsedThisTurn
              ? '🌟 このターンは発動済み（次の番以降また溜めて発動OK！）'
              : `🌟 ZONE覚醒まであと ${Math.max(0, maxCost - p.vitalGauge)} ゲージ`,
          className: leader.element === 'cheat' ? 'btn-cheat' : 'btn-gold',
          disabled: !ready,
          onClick: () => {
            dispatchPlayerAction({ type: 'activate_zone' });
          }
        });
      }
    }
    openActionSheet({ card: leader, subtitle, detailsHtml, actions, isPlayerSide: isPlayer });
  };

  const renderLeaderFieldSlot = (playerIndex) => {
    const p = battle.players[playerIndex];
    const leader = getCardById(p.leaderId);
    const isPlayer = playerIndex === 0;
    const passive = isPassiveLeader(leader?.id);
    const maxCost = getMaxZoneGauge(p);
    const ready = isPlayer && !pvpActionPending && canUseZone(battle, 0);
    const wrap = document.createElement('div');
    wrap.className = `leader-zone-panel ${isPlayer ? 'is-player' : 'is-enemy'} ${passive ? 'is-passive-leader' : ''} ${ready ? 'is-zone-ready' : ''} ${p.zoneUsedThisTurn ? 'is-zone-used' : ''}`;

    const thumbWrap = document.createElement('div');
    thumbWrap.className = 'lzp-card-thumb';
    const cardEl = renderCardElement(leader, {
      size: 'xs',
      tilt: false,
      flairTier: getCardFlairForSide(leader?.id, isPlayer)
    });
    thumbWrap.appendChild(cardEl);
    wrap.appendChild(thumbWrap);

    const statusBadge = passive
      ? '<span class="lzp-status is-passive">⚡ 常時発動中</span>'
      : p.zoneUsedThisTurn
        ? `<span class="lzp-status is-used">今T発動済 (${p.vitalGauge}/${maxCost})</span>`
        : ready
          ? '<span class="lzp-status is-ready">⚡ タップで覚醒OK!</span>'
          : `<span class="lzp-status">ZONE ${p.vitalGauge}/${maxCost}</span>`;

    const gaugeBlock = passive
      ? `<div class="lzp-passive-bar">⚡ ZONE溜めなし・常時アクティブ</div>`
      : `<div class="lzp-gauge-bar"><div class="gauge-pips-row">${renderGaugePips(p.vitalGauge, maxCost)}</div></div>`;

    const leaderHpPct = Math.max(0, Math.min(100, Math.round((p.leaderHp / Math.max(1, p.maxLeaderHp)) * 100)));
    const info = document.createElement('div');
    info.className = 'lzp-info';
    info.innerHTML = `
      <div class="lzp-head">
        <span class="lzp-role">${isPlayer ? '👑 あなた' : '👑 相手'}：<strong>${leader?.name || ''}</strong></span>
        <span class="lzp-hp-pill ${leaderHpPct <= 25 ? 'is-danger' : ''}">HP ${p.leaderHp}/${p.maxLeaderHp}</span>
        ${statusBadge}
      </div>
      <div class="lzp-skill-line">
        <span class="lzp-skill-name">${passive ? '⚡ 常時：' : '🌟 '}${leader?.zoneName || ''}</span>
        <span class="lzp-skill-desc">${leader?.zoneDesc || ''}</span>
      </div>
      ${gaugeBlock}
    `;
    wrap.appendChild(info);

    wrap.addEventListener('click', () => {
      SFX.tap();
      inspectLeaderCard(playerIndex);
    });
    return wrap;
  };

  const renderUnitSlot = (unit, isPlayer, isActive, slotIndex = 0) => {
    const wrap = document.createElement('div');
    wrap.className = `field-unit-wrap ${isActive ? 'is-active-unit' : 'is-bench-unit'}`;

    // セットアップ中：相手のバトル場・ベンチ配置カードは裏向き伏せカードで待機！
    if (battle.phase === 'setup' && !isPlayer && unit && (isActive || unit.cardId === '__facedown__')) {
      wrap.classList.add('is-facedown');
      wrap.innerHTML = `
        <div class="card-back-facedown">
          <div class="cb-emblem">V</div>
          <div class="cb-label">${isPvp && battle.setupReady?.[1] ? 'READY' : 'SET'}</div>
        </div>
      `;
      return wrap;
    }

    if (!unit) {
      wrap.classList.add('is-empty');
      if (battle.phase === 'setup' && isPlayer && isActive) {
        wrap.classList.add('is-setup-prompt');
        wrap.innerHTML = `<div class="empty-slot-label" style="color:#5EEAD4;text-align:center;">🌱<br>最初のベースを<br>手札から選択</div>`;
      } else {
        wrap.innerHTML = `<div class="empty-slot-label">${isActive ? 'バトル場' : 'ベンチ'}</div>`;
      }
      return wrap;
    }

    wrap.dataset.unitUid = unit.uid;
    const card = getCardById(unit.cardId);
    const hpPct = Math.max(0, Math.min(100, Math.round((unit.hp / unit.maxHp) * 100)));
    const hpColor = hpPct <= 30 ? '#EF4444' : hpPct <= 60 ? '#F59E0B' : '#10B981';

    let selectable = false;
    let badge = '';
    if (isPlayer && !pvpActionPending) {
      if (battle.phase === 'choose_active' && battle.chooseForPlayer === 0 && !isActive) {
        selectable = true;
        badge = 'バトル場へ';
      } else if (interactionMode?.type === 'energy') {
        selectable = true;
        badge = '⚡付与';
      } else if (interactionMode?.type === 'retreat' && !isActive) {
        selectable = true;
        badge = '⇄交代';
      }
    }
    if (selectable) wrap.classList.add('is-targetable');

    const cardEl = renderCardElement(card, {
      size: 'sm',
      tilt: false,
      flairTier: getCardFlairForSide(card?.id, isPlayer),
      hpOverride: unit.hp,
      maxHpOverride: unit.maxHp
    });
    wrap.appendChild(cardEl);

    const statuses = getUnitStatuses(unit).map((sid) => STATUS_INFO[sid]).filter(Boolean);
    const hud = document.createElement('div');
    hud.className = 'unit-live-hud';
    hud.innerHTML = `
      <div class="hp-bar-track"><div class="hp-bar-fill" style="width:${hpPct}%;background:${hpColor}"></div></div>
      <div class="unit-live-meta">
        <span class="energy-pill">⚡${unit.energy}</span>
        ${statuses.map((st) => `<span class="status-pill is-${st.id}">${st.icon}${st.name}</span>`).join('')}
        ${hasSleepGuard(unit) ? `<span class="status-pill is-sleepy">🛡脱力</span>` : ''}
        ${unit.painless ? `<span class="status-pill is-painless">✨無痛</span>` : ''}
        ${unit.shieldNext > 0 ? `<span class="shield-pill">🛡-${unit.shieldNext}</span>` : ''}
        ${badge ? `<span class="target-pill">${badge}</span>` : ''}
      </div>
    `;
    wrap.appendChild(hud);

    wrap.addEventListener('click', () => {
      SFX.tap();
      if (!autoMode && !pvpActionPending && isPlayer && interactionMode?.type === 'energy') {
        dispatchPlayerAction({ type: 'attach_energy', targetUid: unit.uid });
        return;
      }
      if (!autoMode && !pvpActionPending && isPlayer && interactionMode?.type === 'retreat' && !isActive) {
        dispatchPlayerAction({ type: 'retreat', benchIndex: slotIndex });
        return;
      }
      inspectFieldUnit(unit, isPlayer, isActive, slotIndex);
    });

    return wrap;
  };

  const render = () => {
    const me = battle.players[0];
    const opp = battle.players[1];
    const myLeader = getCardById(me.leaderId);
    const myLeaderPassive = isPassiveLeader(me);
    const myLeaderMaxZone = getMaxZoneGauge(me);
    const isSetup = battle.phase === 'setup';
    const mySetupReady = Boolean(isPvp && battle.setupReady?.[0]);
    const oppSetupReady = Boolean(isPvp && battle.setupReady?.[1]);
    const lockedUi = autoMode || pvpActionPending || pvpWaitingInitialSync;
    const isMyTurn = battle.activePlayer === 0 && battle.phase === 'main' && !lockedUi;
    const zoneReady = !lockedUi && canUseZone(battle, 0);
    const activeCard = me.active ? getCardById(me.active.cardId) : null;
    const retCheck = canRetreatActive(battle, 0);
    const activeRetCost = me.active
      ? ((me.freeRetreat || hasAlwaysFreeRetreat(me)) ? 0 : (activeCard?.retreatCost ?? 1))
      : 0;
    const retreatBtnLabel = !me.active || me.bench.length === 0
      ? '⇄ 交代'
      : retCheck.isFullLocked
        ? '🍔 交代不可'
        : `⇄ 交代(⚡${activeRetCost})`;
    const lastLog = battle.log[0]?.text || '';

    let modeBanner = '';
    if (isPvp && pvpWaitingInitialSync) {
      modeBanner = '📡 ホストと同期中… 初期手札を受信しています';
    } else if (isPvp && pvpConnectionStatus === 'reconnecting') {
      modeBanner = '📡 Wi-Fi再接続中… そのまま少しお待ちください';
    } else if (autoMode && battle.phase !== 'ended') {
      modeBanner = '🤖 オート対戦実行中…（右上の「🤖オートON」でいつでも手動に戻せます）';
    } else if (isSetup) {
      if (isPvp) {
        if (mySetupReady) {
          modeBanner = `⏳ 準備完了！${opp.name}の配置完了を待っています…`;
        } else if (!me.active) {
          modeBanner = oppSetupReady
            ? `✅ ${opp.name}は準備完了！手札の「ベース」をバトル場に出してください！`
            : '🌱 バトル準備：手札の「ベースバイタリア」をタップして最初のバトル場に出してください！';
        } else {
          modeBanner = oppSetupReady
            ? `✅ ${opp.name}は準備完了！「⚔️ 準備完了！」を押すとコイントスで開戦します！`
            : '✅ バトル場セット完了！ベンチに置くか「⚔️ 準備完了！」を押してください！';
        }
      } else {
        modeBanner = !me.active
          ? '🌱 バトル準備：手札の「ベースバイタリア」をタップして最初のバトル場に出してください！'
          : '✅ バトル場セット完了！追加でベンチに置くか「⚔️ バトル開始！」を押してください！';
      }
    } else if (battle.phase === 'choose_active') {
      modeBanner = battle.chooseForPlayer === 0
        ? '⚠ バトル場に出すベンチをタップして確認・選出してください！'
        : `⏳ ${opp.name}がバトル場に出すバイタリアを選んでいます…`;
    } else if (interactionMode?.type === 'energy') {
      modeBanner = '⚡ エネルギーを付与する自分のバイタリアをタップ！';
    } else if (interactionMode?.type === 'retreat') {
      modeBanner = '⇄ バトル場と交代するベンチをタップ！';
    } else if (isPvp && battle.phase === 'main' && battle.activePlayer === 1) {
      modeBanner = `⏳ ${opp.name}のターンです…`;
    }

    shellMount.innerHTML = `
      <div class="battle-shell">
        <div class="battle-topbar enemy-bar">
          <div class="player-top-info">
            <div class="player-label" title="${opp.name}">${isPvp ? `📡 ${opp.name}` : opp.name}</div>
            ${renderLeaderHpMeter(opp, true)}
          </div>
          <div class="turn-pill ${isPvp ? 'is-pvp-pill' : ''}">
            ${isPvp ? `<span class="turn-room-tag">#${pvpSession.code}</span>` : ''}
            <span>${isSetup ? 'SETUP' : `TURN ${battle.turn}`}</span>
          </div>
          <div class="topbar-right-btns">
            <button class="btn-ghost-sm btn-log-open" id="battleLogBtn" title="行動記録を確認">📜<span class="btn-txt-sm-hide">記録</span></button>
            <button class="btn-ghost-sm btn-skip-fx ${isSkipMode() ? 'is-active' : ''}" id="battleSkipFxBtn" title="演出速度切替（🎬通常 ／ ⏩高速スキップ）">
              ${isSkipMode() ? '⏩高速' : '🎬通常'}
            </button>
            ${!isPvp ? `
              <button class="btn-ghost-sm btn-auto-toggle ${autoMode ? 'is-active' : ''}" id="battleAutoBtn" title="オート対戦ON/OFF">
                ${autoMode ? '🤖ON' : '🤖<span class="btn-txt-sm-hide">オート</span>'}
              </button>
            ` : ''}
            <button class="btn-ghost-sm btn-type-mini" id="battleTypeChartBtn" title="属性相性一覧">🔥<span class="btn-txt-sm-hide">相性</span></button>
            <button class="btn-ghost-sm" id="battleSurrenderBtn">降参</button>
          </div>
        </div>

        <div class="battle-arena">
          <div class="enemy-field">
            <div class="leader-banner-mount" id="enemyLeaderMount"></div>
            <div class="bench-row" id="enemyBenchRow"></div>
            <div class="active-with-leader enemy-active-row">
              <div class="active-slot" id="enemyActiveSlot"></div>
              <div class="enemy-side-info">
                <div class="mini-stat-box">山札 ${opp.deck.length}</div>
                <div class="mini-stat-box">手札 ${opp.hand.length}</div>
              </div>
            </div>
          </div>

          <div class="battle-ticker ${modeBanner ? 'is-alert' : ''}" id="battleTickerBar" title="タップで全行動記録を開く">
            <span>${modeBanner || lastLog}</span>
            ${interactionMode ? `<button class="btn-cancel-mode" id="cancelModeBtn">戻る</button>` : `<span class="ticker-log-hint">📜 履歴 ▸</span>`}
          </div>

          <div class="player-field">
            <div class="active-with-leader player-active-row">
              <div class="active-slot" id="playerActiveSlot"></div>
              <div class="moves-panel" id="movesPanel"></div>
            </div>
            <div class="bench-row" id="playerBenchRow"></div>
            <div class="leader-banner-mount" id="playerLeaderMount"></div>
          </div>
        </div>

        ${isSetup ? `
          <div class="setup-start-bar">
            <button class="${mySetupReady ? 'btn-secondary' : 'btn-gold'} setup-start-btn" id="btnFinishSetup" ${!me.active || lockedUi ? 'disabled' : ''}>
              ${pvpWaitingInitialSync
                ? '📡 ホストから手札を受信中…'
                : autoMode
                  ? '🤖 オート配置＆開始中…'
                  : isPvp
                    ? (mySetupReady
                      ? '⏳ 相手の準備完了を待っています…（タップで解除）'
                      : me.active
                        ? (oppSetupReady ? '⚔️ 準備完了！いますぐバトル開始！' : '⚔️ 準備完了！（相手を待つ）')
                        : '🌱 先に手札からベースを1体選んでください')
                    : (me.active ? '⚔️ この布陣でバトル開始！' : '🌱 先に手札からベースを1体選んでください')}
            </button>
          </div>
        ` : `
          <div class="battle-controls">
            <button class="ctrl-btn ctrl-energy ${isMyTurn && me.energyAvailable ? 'is-ready' : ''}" id="btnEnergy" ${!isMyTurn || !me.energyAvailable ? 'disabled' : ''}>
              ${isMyTurn && battle.turn === 1 && !me.energyAvailable ? '⚡ 1T不可' : '⚡ エネ+1'}
            </button>
            <button class="ctrl-btn ctrl-zone ${zoneReady ? 'is-ready' : ''} ${myLeaderPassive ? 'is-passive-ctrl' : ''}" id="btnZone" ${!zoneReady ? 'disabled' : ''}>
              ${myLeaderPassive ? '⚡ 常時発動中' : `🌟 ZONE (${me.vitalGauge}/${myLeaderMaxZone})`}
            </button>
            <button class="ctrl-btn ctrl-retreat ${isMyTurn && retCheck.ok ? 'is-ready' : ''} ${retCheck.isFullLocked ? 'is-locked-status' : ''}" id="btnRetreat" ${!isMyTurn || !me.active || me.bench.length === 0 ? 'disabled' : ''}>
              ${retreatBtnLabel}
            </button>
            <button class="ctrl-btn ctrl-end" id="btnEndTurn" ${!isMyTurn ? 'disabled' : ''}>
              ターン終了
            </button>
          </div>
        `}

        <div class="battle-hand-section">
          <div class="hand-meta-row">
            ${renderLeaderHpMeter(me, false)}
            <div class="hand-sub-info">
              ${me.damageBuff + me.buffs.bonusDamage > 0 ? `<span class="buff-badge">🔥ATK+${me.damageBuff + me.buffs.bonusDamage}</span>` : ''}
              ${me.nullifyRecoil ? `<span class="buff-badge is-recoil-zero">🛡反動0</span>` : ''}
              ${me.moveCostDiscount > 0 ? `<span class="buff-badge is-cost-discount">⚡技エネ-${me.moveCostDiscount}${me.moveCostDiscountTurns > 1 ? `(残${me.moveCostDiscountTurns}T)` : ''}</span>` : ''}
              <span>${isSetup ? '🌱 ベースをタップして選択' : 'カードをタップで確認＆使用'}</span>
              <span>山札 ${me.deck.length}</span>
            </div>
          </div>
          <div class="hand-scroll" id="playerHandRow"></div>
        </div>
      </div>
    `;

    shellMount.querySelector('#enemyLeaderMount').appendChild(renderLeaderFieldSlot(1));
    shellMount.querySelector('#playerLeaderMount').appendChild(renderLeaderFieldSlot(0));

    const eBench = shellMount.querySelector('#enemyBenchRow');
    for (let i = 0; i < 3; i++) eBench.appendChild(renderUnitSlot(opp.bench[i] || null, false, false, i));
    shellMount.querySelector('#enemyActiveSlot').appendChild(renderUnitSlot(opp.active, false, true, 0));

    const pBench = shellMount.querySelector('#playerBenchRow');
    for (let i = 0; i < 3; i++) pBench.appendChild(renderUnitSlot(me.bench[i] || null, true, false, i));
    shellMount.querySelector('#playerActiveSlot').appendChild(renderUnitSlot(me.active, true, true, 0));

    const movesPanel = shellMount.querySelector('#movesPanel');
    if (isSetup) {
      movesPanel.innerHTML = `
        <div class="setup-guide-box">
          <strong>${isPvp ? `📡 Wi-Fi対戦セットアップ（#${pvpSession.code}）` : '🌱 初期セットアップ'}</strong>
          <p>${pvpWaitingInitialSync
            ? 'ホストから初期手札を受信しています…'
            : mySetupReady
              ? `あなたの配置は完了！${opp.name}が準備完了すると自動でコイントスが始まります。`
              : !me.active
                ? '手札の光っている「🌱 ベース」をタップして最初のバトル場に出しましょう！'
                : isPvp
                  ? `バトル場セット完了！さらにベンチへ置くか「準備完了！」を押してください。${oppSetupReady ? `（${opp.name}は準備OK！）` : ''}`
                  : 'バトル場セット完了！さらにベンチへベースを置くか「バトル開始！」を押してください（バトル場タップで選び直し可）。'}</p>
        </div>
      `;
    } else if (activeCard && activeCard.type === 'unit') {
      const oppActiveCard = opp.active ? getCardById(opp.active.cardId) : null;
      const isWeakTarget = Boolean(oppActiveCard && isWeakAgainst(oppActiveCard.element, activeCard.element));
      movesPanel.innerHTML = `<div class="moves-panel-head">${isMyTurn ? (isWeakTarget ? '🔥 弱点チャンス (+20)！' : 'ワザで攻撃') : `${isPvp ? `${opp.name}の番…` : '相手の番…'}`}</div>`;
      (activeCard.moves || []).forEach((m, idx) => {
        const chk = canUseMove(battle, 0, idx);
        const est = estimateMoveDamage(battle, 0, m);
        const dispDmg = est.total;
        const hasBoost = est.bonusSum > 0;
        const effCost = getEffectiveMoveCost(me, m);
        const isDiscounted = effCost < m.cost;
        const costHtml = isDiscounted
          ? `<span class="mab-cost is-discounted">${effCost === 0 ? '⚡0' : '⚡'.repeat(effCost)}<small> (-${m.cost - effCost})</small></span>`
          : `<span class="mab-cost">${effCost === 0 ? '⚡0' : '⚡'.repeat(effCost)}</span>`;
        const btn = document.createElement('button');
        btn.className = `move-action-btn ${!lockedUi && chk.ok ? 'is-usable' : ''} ${hasBoost ? 'is-weak-boost' : ''}`;
        btn.disabled = lockedUi || !chk.ok;
        btn.innerHTML = `
          <div class="mab-top">
            <span>${costHtml}${m.gaugeCost ? ` 😈-${m.gaugeCost}` : ''}</span>
            <span class="mab-dmg">${dispDmg}${hasBoost ? ' 🔥' : ''}${est.fullPenalty > 0 ? ' <small style="color:#C084FC;font-size:10px;">(🍔-10)</small>' : ''}</span>
          </div>
          <div class="mab-name">${m.name}</div>
          <div class="mab-desc">${m.desc || ''}</div>
        `;
        btn.addEventListener('click', () => {
          triggerPlayerMove(idx);
        });
        movesPanel.appendChild(btn);
      });
      if (battle.turn === 1 && isMyTurn) {
        const note = document.createElement('div');
        note.className = 'turn1-note';
        note.textContent = '※先攻1Tは通常エネ・ビルド・攻撃不可（サポート等でのエネ追加は可）';
        movesPanel.appendChild(note);
      } else if (battle.turn === 2 && isMyTurn) {
        const note = document.createElement('div');
        note.className = 'turn1-note';
        note.textContent = '※後攻1Tはビルド不可（エネ付与＆攻撃はOK！）';
        movesPanel.appendChild(note);
      }
    }

    const handRow = shellMount.querySelector('#playerHandRow');
    me.hand.forEach((cid, idx) => {
      const card = getCardById(cid);
      if (!card) return;
      const isPlayable = isSetup
        ? (!mySetupReady && card.type === 'unit' && card.stage === 'basic' && (!me.active || me.bench.length < 3))
        : (!lockedUi && canPlayCard(battle, 0, idx).ok);

      const item = document.createElement('div');
      item.className = `hand-card-item ${isPlayable ? 'is-playable' : ''}`;
      const cardEl = renderCardElement(card, {
        size: 'sm',
        tilt: false,
        flairTier: getFlairTier(gameState, card.id)
      });
      item.appendChild(cardEl);

      item.addEventListener('click', () => {
        SFX.tap();
        inspectHandCard(idx);
      });
      handRow.appendChild(item);
    });

    shellMount.querySelector('#btnFinishSetup')?.addEventListener('click', () => {
      if (lockedUi) return;
      if (isPvp) {
        SFX.tap();
        dispatchPlayerAction({ type: 'setup_ready', ready: !mySetupReady });
        return;
      }
      startSetupCoinToss(false);
    });

    shellMount.querySelector('#battleSkipFxBtn')?.addEventListener('click', () => {
      SFX.tap();
      setSkipEffectsMode(!isSkipMode());
    });

    shellMount.querySelector('#battleAutoBtn')?.addEventListener('click', () => {
      if (isPvp) return;
      SFX.tap();
      autoMode = !autoMode;
      interactionMode = null;
      if (autoMode) {
        overlay.querySelector('.battle-action-sheet')?.remove();
        overlay.querySelector('.energy-remind-modal')?.remove();
        dismissActiveStep();
        render();
        showToast('🤖 オート対戦 ON（再タップでいつでも手動に戻せます）');
        scheduleNextActor(280);
      } else {
        clearAutoTimer();
        render();
        showToast('✋ オート対戦 OFF（手動操作に戻りました）');
      }
    });

    shellMount.querySelector('#cancelModeBtn')?.addEventListener('click', () => {
      interactionMode = null;
      render();
    });

    shellMount.querySelector('#btnEnergy')?.addEventListener('click', () => {
      if (lockedUi) return;
      SFX.tap();
      if (me.bench.length === 0 && me.active) {
        dispatchPlayerAction({ type: 'attach_energy', targetUid: me.active.uid });
      } else {
        interactionMode = { type: 'energy' };
        render();
      }
    });

    shellMount.querySelector('#btnZone')?.addEventListener('click', () => {
      if (lockedUi) return;
      SFX.tap();
      inspectLeaderCard(0);
    });

    shellMount.querySelector('#btnRetreat')?.addEventListener('click', () => {
      if (lockedUi) return;
      SFX.tap();
      const chk = canRetreatActive(battle, 0);
      if (!chk.ok) {
        showToast(chk.reason);
        return;
      }
      interactionMode = { type: 'retreat' };
      render();
    });

    shellMount.querySelector('#btnEndTurn')?.addEventListener('click', () => {
      if (lockedUi || finishedHandled) return;
      SFX.tap();
      const performEndTurn = () => {
        dispatchPlayerAction({ type: 'end_turn' });
      };
      const hasFieldUnit = Boolean(me.active || me.bench.length > 0);
      if (battle.phase === 'main' && battle.activePlayer === 0 && me.energyAvailable && hasFieldUnit) {
        openEndTurnEnergyAlert(performEndTurn);
        return;
      }
      performEndTurn();
    });

    shellMount.querySelector('#battleLogBtn')?.addEventListener('click', () => {
      SFX.tap();
      openBattleLogModal();
    });

    shellMount.querySelector('#battleTickerBar')?.addEventListener('click', (e) => {
      if (e.target.closest('#cancelModeBtn')) return;
      SFX.tap();
      openBattleLogModal();
    });

    shellMount.querySelector('#battleTypeChartBtn')?.addEventListener('click', () => {
      SFX.tap();
      openTypeChartModal();
    });

    shellMount.querySelector('#battleSurrenderBtn')?.addEventListener('click', () => {
      if (finishedHandled) return;
      if (isPvp) {
        SFX.tap();
        if (!confirm('このWi-Fi対戦を降参しますか？')) return;
        dispatchPlayerAction({ type: 'surrender' });
        return;
      }
      battleClosed = true;
      autoMode = false;
      clearAllTimers();
      overlay.remove();
      onFinish?.({ won: false, surrendered: true });
    });
  };

  const startSetupCoinToss = (isAuto = false) => {
    if (setupTossing || battle.phase !== 'setup') return;
    if (!battle.players[0].active) {
      if (!isAuto) showToast('最初のバトル場に出す「🌱 ベースバイタリア」を選んでください');
      return;
    }
    setupTossing = true;
    if (!isAuto) SFX.tap();
    const playerFirst = Math.random() < 0.5;
    playCoinTossOverlay({
      title: '🪙 先攻・後攻コイントス',
      subtitle: '表なら【あなたの先攻】／ 裏なら【相手の先攻】',
      interactive: !isAuto,
      isHeads: playerFirst,
      headsLabel: '☀️ 表（OMOTE）！ あなたの先攻！',
      headsSub: '1T目は準備フェーズ（通常エネ・ビルド・攻撃不可・展開/サポートOK）',
      tailsLabel: '🌙 裏（URA）！ 相手の先攻！',
      tailsSub: '後攻1Tはビルド不可だが、すぐエネ付与＆攻撃できる！',
      onComplete: (heads) => {
        if (battleClosed) return;
        setupTossing = false;
        const res = finishSetup(battle, heads ? 0 : 1);
        if (!res.ok) {
          showToast(res.error);
          return;
        }
        const evs = [...battle.lastEvents];
        render();
        playBattleEffects(evs).then(() => {
          if (battleClosed) return;
          scheduleNextActor(isSkipMode() ? 220 : 340);
        });
      }
    });
  };

  const runPlayerAutoStep = () => {
    if (!autoMode || battleClosed || battle.phase === 'ended') return;
    const me = battle.players[0];

    // 1. セットアップ自動配置＆開始
    if (battle.phase === 'setup') {
      if (setupTossing) return;
      if (!me.active) {
        let bestIdx = -1;
        let bestHp = -1;
        me.hand.forEach((cid, idx) => {
          const c = getCardById(cid);
          if (c && c.type === 'unit' && c.stage === 'basic' && (c.hp || 0) > bestHp) {
            bestHp = c.hp || 0;
            bestIdx = idx;
          }
        });
        if (bestIdx >= 0) {
          const res = setupPlaceBasic(battle, bestIdx, 'active');
          const evs = [...battle.lastEvents];
          if (res.ok) SFX.evolve();
          render();
          playBattleEffects(evs).then(() => scheduleNextActor(isSkipMode() ? 240 : 420));
          return;
        }
      }
      if (me.active && me.bench.length < 3) {
        const nextBasicIdx = me.hand.findIndex((cid) => {
          const c = getCardById(cid);
          return c && c.type === 'unit' && c.stage === 'basic';
        });
        if (nextBasicIdx >= 0) {
          const res = setupPlaceBasic(battle, nextBasicIdx, 'bench');
          const evs = [...battle.lastEvents];
          if (res.ok) SFX.tap();
          render();
          playBattleEffects(evs).then(() => scheduleNextActor(isSkipMode() ? 220 : 360));
          return;
        }
      }
      startSetupCoinToss(true);
      return;
    }

    // 2. きぜつ後のベンチ自動選出
    if (battle.phase === 'choose_active' && battle.chooseForPlayer === 0) {
      if (me.bench.length === 0) return;
      let bestIdx = 0;
      let bestScore = -1;
      me.bench.forEach((u, i) => {
        const score = u.hp + u.energy * 35;
        if (score > bestScore) {
          bestScore = score;
          bestIdx = i;
        }
      });
      chooseNewActive(battle, 0, bestIdx);
      const evs = [...battle.lastEvents];
      render();
      playBattleEffects(evs).then(() => scheduleNextActor(isSkipMode() ? 260 : 480));
      return;
    }

    // 3. 自分のメインターン自動操作
    if (battle.phase === 'main' && battle.activePlayer === 0) {
      overlay.querySelector('.battle-action-sheet')?.remove();
      interactionMode = null;
      const step = executeNextAiStep(battle, 0, 'hard');
      if (step.action === 'zone') {
        gameState.stats.zoneUsed += 1;
        recordMissionProgress(gameState, 'm_zone', 1);
        saveGameState(gameState);
      }
      const evs = [...battle.lastEvents];
      render();
      playBattleEffects(evs).then(() => {
        if (battleClosed) return;
        if (battle.phase === 'ended') {
          if (!finishedHandled) handleBattleEnd();
          return;
        }
        scheduleNextActor(isSkipMode() ? 260 : (step.done ? 520 : 420));
      });
    }
  };

  const scheduleNextActor = (delayMs = 420) => {
    if (battleClosed || isPvp) return;
    if (battle.phase === 'ended') {
      if (!finishedHandled) handleBattleEnd();
      return;
    }
    // CPUの番
    if (battle.phase === 'main' && battle.activePlayer === 1) {
      if (cpuTimer) clearTimeout(cpuTimer);
      const wait = isSkipMode() ? Math.min(delayMs, 260) : (autoMode ? Math.min(delayMs, 420) : Math.min(delayMs, 340));
      cpuTimer = setTimeout(() => {
        cpuTimer = null;
        if (battleClosed || battle.phase !== 'main' || battle.activePlayer !== 1) return;
        const step = executeNextAiStep(battle, 1, stage.cpuSkill || 'normal');
        const evs = [...battle.lastEvents];
        render();
        playBattleEffects(evs).then(() => {
          if (battleClosed) return;
          if (battle.phase === 'ended') {
            if (!finishedHandled) handleBattleEnd();
            return;
          }
          if (!step.done && battle.activePlayer === 1 && battle.phase === 'main') {
            scheduleNextActor(isSkipMode() ? 240 : 320);
          } else {
            scheduleNextActor(isSkipMode() ? 260 : 340);
          }
        });
      }, wait);
      return;
    }
    // プレイヤー側オート進行
    if (autoMode) {
      clearAutoTimer();
      autoTimer = setTimeout(() => {
        autoTimer = null;
        runPlayerAutoStep();
      }, isSkipMode() ? Math.min(delayMs, 260) : delayMs);
    }
  };

  const scheduleCpuIfNeeded = (delayMs = 360) => {
    scheduleNextActor(delayMs);
  };

  const checkBattleEndAndScheduleCpu = (delayMs = 360) => {
    if (battleClosed) return;
    if (battle.phase === 'ended') {
      if (!finishedHandled) handleBattleEnd();
      return;
    }
    scheduleNextActor(delayMs);
  };

  const updatePvpRematchBtnUi = () => {
    const btn = overlay.querySelector('#resultRematchBtn');
    if (!btn || !isPvp) return;
    if (peerDisconnected) {
      btn.disabled = true;
      btn.textContent = '相手が退室しました';
      btn.className = 'btn-secondary';
    } else if (myRematchRequested) {
      btn.disabled = true;
      btn.textContent = '⏳ 相手の再戦承諾を待っています…';
      btn.className = 'btn-secondary';
    } else if (peerRematchRequested) {
      btn.disabled = false;
      btn.textContent = '🔥 相手が再戦希望！タップで再戦開始！';
      btn.className = 'btn-gold';
    } else {
      btn.disabled = false;
      btn.textContent = '⚔️ もう一戦（再戦リクエスト）';
      btn.className = 'btn-gold';
    }
  };

  const resetForPvpRematch = (nextPerspectiveState) => {
    overlay.querySelector('.battle-result-modal')?.remove();
    overlay.querySelector('.battle-action-sheet')?.remove();
    overlay.querySelector('.energy-remind-modal')?.remove();
    clearAllTimers();
    finishedHandled = false;
    setupTossing = false;
    interactionMode = null;
    myRematchRequested = false;
    peerRematchRequested = false;
    pvpWaitingInitialSync = false;
    setPvpPending(false);
    battle = nextPerspectiveState;
    render();
    showToast('⚔️ 再戦スタート！最初のベースバイタリアを配置してください！');
  };

  const startPvpRematchOnHost = () => {
    if (!isPvp || pvpRole !== 'host' || peerDisconnected) return;
    const hostProf = pvpSession.selfProfile;
    const guestProf = pvpSession.peerProfile;
    hostMasterBattle = createBattle(
      {
        name: hostProf?.name || gameState.playerName || 'ホスト',
        leaderId: hostProf?.leaderId || playerDeck.leaderId,
        deck: hostProf?.deck || playerDeck.cards
      },
      {
        name: guestProf?.name || 'ゲスト',
        leaderId: guestProf?.leaderId || playerDeck.leaderId,
        deck: guestProf?.deck || playerDeck.cards
      },
      0,
      { mode: 'pvp' }
    );
    pvpSyncSeq += 1;
    const hostView = createPerspectiveState(hostMasterBattle, 0);
    const guestView = createPerspectiveState(hostMasterBattle, 1);
    pvpSession.send({
      type: 'pvp_rematch_start',
      syncSeq: pvpSyncSeq,
      state: guestView,
      events: []
    });
    resetForPvpRematch(hostView);
  };

  const handleBattleEnd = () => {
    finishedHandled = true;
    autoMode = false;
    myRematchRequested = false;
    peerRematchRequested = false;
    clearAllTimers();
    const won = battle.winner === 0;
    gameState.stats.battlesPlayed += 1;
    let earnedVp = 0;
    let firstClearBonus = 0;
    let firstMaouElementClear = false;

    if (won) {
      SFX.victory();
      gameState.stats.battlesWon += 1;
      recordMissionProgress(gameState, 'm_battle', 1);
      earnedVp = isPvp ? 80 : (stage?.rewardVp || 80);
      if (!isPvp && !isDungeon && stage?.id && !gameState.clearedStages.includes(stage.id)) {
        gameState.clearedStages.push(stage.id);
        firstClearBonus = stage.firstClearBonusVp || 0;
      }
      if (!isPvp && !isDungeon && stage?.subClearId && !gameState.clearedStages.includes(stage.subClearId)) {
        gameState.clearedStages.push(stage.subClearId);
        firstMaouElementClear = true;
      }
      gameState.vitalPoints += earnedVp + firstClearBonus;
    } else {
      SFX.defeat();
      earnedVp = isPvp ? 30 : 25;
      gameState.vitalPoints += earnedVp;
    }
    saveGameState(gameState);

    resultTimer = setTimeout(() => {
      resultTimer = null;
      if (battleClosed) return;
      const maouElMeta = !isPvp && stage?.maouElement ? ELEMENTS[stage.maouElement] : null;
      const rematchLabel = isPvp
        ? '⚔️ もう一戦（再戦リクエスト）'
        : (stage?.maouSelection === 'random'
          ? '🎲 次のランダム魔王と対戦'
          : '⚔️ もう一戦（再戦）');
      const modal = document.createElement('div');
      modal.className = 'battle-result-modal';
      modal.innerHTML = `
        <div class="result-card ${won ? 'is-win' : 'is-lose'}">
          ${isPvp ? `<div class="pvp-result-room-tag">📡 Wi-Fi対戦 #${pvpSession.code}</div>` : ''}
          <div class="result-banner">${won ? '🏆 VICTORY!' : '💥 DEFEAT'}</div>
          <div class="result-reason">${battle.winReason}</div>
          <div class="result-hp-summary">
            <span>あなた👑 残HP <strong>${battle.players[0].leaderHp}/${battle.players[0].maxLeaderHp}</strong></span>
            <span>${isPvp ? battle.players[1].name : '相手'}👑 残HP <strong>${battle.players[1].leaderHp}/${battle.players[1].maxLeaderHp}</strong></span>
          </div>
          <div class="result-rewards">
            <div class="reward-chip">⚡ 獲得：+${earnedVp} VP</div>
            ${firstClearBonus > 0 ? `<div class="reward-chip is-gold">🎁 初回クリア：+${firstClearBonus} VP</div>` : ''}
            ${firstMaouElementClear && maouElMeta ? `<div class="reward-chip is-gold">🏆 魔王級（${maouElMeta.icon}${maouElMeta.name}）初制覇！</div>` : ''}
          </div>
          ${!isPvp && isDungeon && won ? `<div class="dungeon-next-box" id="dungeonBuffBox"></div>` : ''}
          <div class="result-actions">
            <button class="btn-secondary" id="resultLogBtn">📜 行動記録を振り返る</button>
            ${!isDungeon ? `<button class="btn-gold" id="resultRematchBtn">${rematchLabel}</button>` : ''}
            <button class="btn-primary" id="resultCloseBtn">${!isPvp && isDungeon && won ? '強化を選んで次の階へ' : 'ホームへ戻る'}</button>
          </div>
        </div>
      `;
      overlay.appendChild(modal);

      if (isPvp) updatePvpRematchBtnUi();

      modal.querySelector('#resultLogBtn')?.addEventListener('click', () => {
        SFX.tap();
        openBattleLogModal();
      });

      modal.querySelector('#resultRematchBtn')?.addEventListener('click', () => {
        SFX.tap();
        if (isPvp) {
          if (peerDisconnected || myRematchRequested) return;
          myRematchRequested = true;
          updatePvpRematchBtnUi();
          pvpSession.send({ type: 'pvp_rematch_request' });
          if (pvpRole === 'host' && peerRematchRequested) {
            startPvpRematchOnHost();
          } else {
            showToast('⚔️ 再戦リクエストを送信しました！相手の承諾を待っています…');
          }
          return;
        }
        battleClosed = true;
        overlay.remove();
        onFinish?.({ won, earnedVp, rematch: true });
      });

      if (!isPvp && isDungeon && won) {
        const buffBox = modal.querySelector('#dungeonBuffBox');
        const closeBtn = modal.querySelector('#resultCloseBtn');
        closeBtn.style.display = 'none';
        const available = DUNGEON_BUFFS.filter((b) => !dungeonBuffs.includes(b.id));
        const choices = available.length > 0 ? available.slice(0, 3) : DUNGEON_BUFFS.slice(0, 2);
        buffBox.innerHTML = `<div class="buff-pick-title">🎁 ${dungeonFloor}F突破！強化を1つ選んで次へ</div>`;
        choices.forEach((b) => {
          const btn = document.createElement('button');
          btn.className = 'buff-pick-btn';
          btn.innerHTML = `<span>${b.icon} <strong>${b.name}</strong></span><small>${b.desc}</small>`;
          btn.addEventListener('click', () => {
            SFX.evolve();
            battleClosed = true;
            overlay.remove();
            onFinish?.({ won: true, pickedBuffId: b.id, earnedVp });
          });
          buffBox.appendChild(btn);
        });
      } else {
        modal.querySelector('#resultCloseBtn').addEventListener('click', () => {
          SFX.tap();
          battleClosed = true;
          clearAllTimers();
          if (isPvp) {
            detachPvpListeners();
            pvpSession.leave('finished');
          }
          overlay.remove();
          onFinish?.({ won, earnedVp });
        });
      }
    }, 240);
  };

  if (isPvp) {
    pvpUnsubscribers.push(
      pvpSession.onStatusChange((st) => {
        pvpConnectionStatus = st;
        if (!battleClosed) render();
      })
    );

    pvpUnsubscribers.push(
      pvpSession.onMessage((msg) => {
        if (battleClosed || !msg || typeof msg !== 'object') return;

        if (pvpRole === 'host') {
          if (msg.type === 'pvp_hello') {
            if (hostMasterBattle) {
              pvpSyncSeq += 1;
              pvpSession.send({
                type: 'pvp_sync',
                syncSeq: pvpSyncSeq,
                state: createPerspectiveState(hostMasterBattle, 1),
                events: []
              });
            }
          } else if (msg.type === 'pvp_action') {
            applyHostPvpAction(1, msg.action || {});
          } else if (msg.type === 'pvp_rematch_request') {
            peerRematchRequested = true;
            updatePvpRematchBtnUi();
            if (myRematchRequested && finishedHandled) {
              startPvpRematchOnHost();
            } else {
              showToast('🔥 相手がもう一戦（再戦）を希望しています！');
            }
          }
        } else {
          // guest
          if (msg.type === 'pvp_sync') {
            if ((msg.syncSeq || 0) <= lastAppliedSyncSeq) return;
            lastAppliedSyncSeq = msg.syncSeq;
            pvpWaitingInitialSync = false;
            setPvpPending(false);
            const evs = Array.isArray(msg.events) ? msg.events : [];
            recordOwnZoneMissionIfNeeded(evs);
            if (msg.coinStart) {
              playPvpStartCoinAndReveal(msg.state, evs);
              return;
            }
            battle = msg.state;
            render();
            playBattleEffects(evs).then(() => {
              if (!battleClosed && battle.phase === 'ended' && !finishedHandled) {
                handleBattleEnd();
              }
            });
          } else if (msg.type === 'pvp_rematch_start') {
            if ((msg.syncSeq || 0) <= lastAppliedSyncSeq) return;
            lastAppliedSyncSeq = msg.syncSeq;
            resetForPvpRematch(msg.state);
          } else if (msg.type === 'pvp_error') {
            setPvpPending(false);
            showToast(msg.error || '操作できませんでした');
            render();
          } else if (msg.type === 'pvp_rematch_request') {
            peerRematchRequested = true;
            updatePvpRematchBtnUi();
            showToast('🔥 相手がもう一戦（再戦）を希望しています！');
          }
        }
      })
    );

    pvpUnsubscribers.push(
      pvpSession.onPeerLeft(() => {
        if (battleClosed) return;
        peerDisconnected = true;
        if (finishedHandled) {
          updatePvpRematchBtnUi();
          showToast('📡 対戦相手がルームから退室しました');
          return;
        }
        if (pvpRole === 'host' && hostMasterBattle) {
          forfeitBattle(hostMasterBattle, 1, 'disconnect');
          battle = createPerspectiveState(hostMasterBattle, 0);
        } else {
          pvpWaitingInitialSync = false;
          setPvpPending(false);
          battle.phase = 'ended';
          battle.winner = 0;
          battle.winReasonCode = 'disconnect';
          battle.winReason = '相手との通信が切れたため勝利！';
        }
        render();
        handleBattleEnd();
      })
    );

    render();
    if (pvpRole === 'host') {
      broadcastHostSync([]);
    } else {
      pvpSession.send({ type: 'pvp_hello' });
    }
  } else {
    render();
  }
}
