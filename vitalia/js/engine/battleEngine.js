/**
 * battleEngine.js
 * VITALIA 純粋バトルエンジン（DOM非依存：ソロ戦・ダンジョン・将来オンラインPvP共通基盤）
 *
 * V5 独自ルール仕様：
 * - 👑 リーダーHP制：各リーダーに固有HP（ハナ300 / ゴウ280 / ソラ280 / クロ270 / レン250）。
 *   バイタリアが倒されると、その最大HP分だけリーダーHPが直接削られ（オーバーキル貫通なし）、0以下で敗北！
 * - 📜 構造化行動記録（最大200件）：自分／相手／ターン／種別タグ付きで全履歴をいつでも振り返り可能
 * - 複数状態異常（statuses配列）・コーチラグ固有😴眠気脱力ガード(-30)・✨無痛状態・🛡反動無効・2T技エネ割引
 */
import { STATUS_INFO, WEAKNESS_BONUS, getCardById, isWeakAgainst } from '../data/cards.js?v=77';

let uidSeq = 1;
let logSeq = 1;
function nextUid() {
  return `u_${uidSeq++}`;
}

function shuffle(list) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// ======================== 状態異常ヘルパー（複数同時付与対応） ========================
export function getUnitStatuses(unit) {
  if (!unit) return [];
  if (Array.isArray(unit.statuses)) return unit.statuses;
  return unit.status ? [unit.status] : [];
}

export function hasStatus(unit, statusId) {
  return getUnitStatuses(unit).includes(statusId);
}

export function hasAnyStatus(unit) {
  return getUnitStatuses(unit).length > 0;
}

/** 😴 眠気脱力ガード（ソファの魔物 コーチラグ固有効果：自発・相手付与を問わず眠気中なら発動） */
export function hasSleepGuard(unit) {
  if (!unit || !hasStatus(unit, 'sleepy')) return false;
  const card = getCardById(unit.cardId);
  return Boolean(card && (card.sleepGuard > 0 || card.baseId === 'u_couch_lug'));
}

function syncPrimaryStatus(unit) {
  if (!unit) return;
  if (!Array.isArray(unit.statuses)) {
    unit.statuses = unit.status ? [unit.status] : [];
  }
  unit.status = unit.statuses[0] || null;
}

function addStatus(unit, statusId) {
  if (!unit || !statusId) return false;
  if (!Array.isArray(unit.statuses)) {
    unit.statuses = unit.status ? [unit.status] : [];
  }
  const added = !unit.statuses.includes(statusId);
  if (added) {
    unit.statuses.push(statusId);
  }
  syncPrimaryStatus(unit);
  return added;
}

function removeStatus(unit, statusId) {
  if (!unit || !statusId) return false;
  if (!Array.isArray(unit.statuses)) {
    unit.statuses = unit.status ? [unit.status] : [];
  }
  const before = unit.statuses.length;
  unit.statuses = unit.statuses.filter((s) => s !== statusId);
  syncPrimaryStatus(unit);
  if (statusId === 'sleepy') {
    unit.sleepLocked = false;
    unit.selfSleepGuard = false;
  }
  return unit.statuses.length < before;
}

function clearStatuses(unit) {
  if (!unit) return;
  unit.statuses = [];
  unit.status = null;
  unit.sleepLocked = false;
  unit.selfSleepGuard = false;
  unit.painless = false;
}

function createUnitInstance(cardId, turn, bonusHp = 0) {
  const card = getCardById(cardId);
  const maxHp = (card?.hp || 60) + bonusHp;
  return {
    uid: nextUid(),
    cardId,
    baseId: card?.baseId || cardId,
    hp: maxHp,
    maxHp,
    energy: 0,
    summonedTurn: turn,
    shieldNext: 0,
    status: null,
    statuses: [],
    sleepLocked: false,
    selfSleepGuard: false,
    painless: false
  };
}

function drawCards(player, count) {
  const drawn = [];
  for (let i = 0; i < count; i++) {
    if (player.deck.length === 0) break;
    const c = player.deck.pop();
    player.hand.push(c);
    drawn.push(c);
  }
  return drawn;
}

function dealOpeningHandGuaranteedBasic(deckList, openingSize) {
  const deck = shuffle(deckList);
  const basicIndex = deck.findIndex((id) => {
    const c = getCardById(id);
    return c && c.type === 'unit' && c.stage === 'basic';
  });
  const hand = [];
  if (basicIndex >= 0) {
    hand.push(deck.splice(basicIndex, 1)[0]);
  }
  while (hand.length < openingSize && deck.length > 0) {
    hand.push(deck.pop());
  }
  return { deck, hand };
}

export function getLeaderMaxHp(playerOrLeaderId) {
  const leaderId = typeof playerOrLeaderId === 'string' ? playerOrLeaderId : playerOrLeaderId?.leaderId;
  const leader = getCardById(leaderId);
  if (typeof leader?.leaderHp === 'number') return leader.leaderHp;
  return 280;
}

export function getMaxZoneGauge(playerOrLeaderId) {
  const leaderId = typeof playerOrLeaderId === 'string' ? playerOrLeaderId : playerOrLeaderId?.leaderId;
  const leader = getCardById(leaderId);
  if (typeof leader?.zoneCost === 'number') return leader.zoneCost;
  return 8;
}

export function isPassiveLeader(playerOrLeaderId) {
  const leaderId = typeof playerOrLeaderId === 'string' ? playerOrLeaderId : playerOrLeaderId?.leaderId;
  const leader = getCardById(leaderId);
  return Boolean(leader && (leader.isPassiveLeader || leader.zoneCost === 0));
}

export function hasAlwaysFreeRetreat(playerOrLeaderId) {
  const leaderId = typeof playerOrLeaderId === 'string' ? playerOrLeaderId : playerOrLeaderId?.leaderId;
  const leader = getCardById(leaderId);
  return Boolean(leader?.passiveEffect?.alwaysFreeRetreat);
}

export function getEffectiveMoveCost(player, move) {
  const baseCost = move?.cost ?? 0;
  const discount = player?.moveCostDiscount || 0;
  return Math.max(0, baseCost - discount);
}

/**
 * ワザの予測ダメージ内訳を計算（エンジン実処理・UI予測表示・AI評価で100%共通利用）
 */
export function estimateMoveDamage(state, playerIndex, move) {
  const p = state.players[playerIndex];
  const opp = state.players[1 - playerIndex];
  if (!p?.active || !move) {
    return { total: 0, isWeakness: false, bonusSum: 0, fullPenalty: 0 };
  }
  const card = getCardById(p.active.cardId);
  const targetCard = opp?.active ? getCardById(opp.active.cardId) : null;

  const isWeakness = Boolean(targetCard && isWeakAgainst(targetCard.element, card?.element));
  const weaknessAdd = isWeakness ? WEAKNESS_BONUS : 0;
  // ✨無痛状態中は自分の🍔満腹ペナルティ(-10)も無効化！
  const fullPenalty = (hasStatus(p.active, 'full') && !p.active.painless) ? 10 : 0;

  let enemyStatusBonus = 0;
  if (opp?.active) {
    if (move.bonusIfEnemyStatus && hasStatus(opp.active, move.bonusIfEnemyStatus.status)) {
      enemyStatusBonus += move.bonusIfEnemyStatus.bonus || 0;
    }
    if (move.bonusIfEnemyAnyStatus && hasAnyStatus(opp.active)) {
      enemyStatusBonus += move.bonusIfEnemyAnyStatus;
    }
  }

  const selfStatusesVirtual = [...getUnitStatuses(p.active)];
  if (move.applySelfStatusBeforeDamage && move.selfStatus && !selfStatusesVirtual.includes(move.selfStatus)) {
    selfStatusesVirtual.push(move.selfStatus);
  }
  let selfStatusBonus = 0;
  if (move.bonusIfSelfStatus && selfStatusesVirtual.includes(move.bonusIfSelfStatus.status)) {
    selfStatusBonus += move.bonusIfSelfStatus.bonus || 0;
  }
  if (move.bonusIfSelfAnyStatus && selfStatusesVirtual.length > 0) {
    selfStatusBonus += move.bonusIfSelfAnyStatus;
  }

  const benchBonus = move.bonusPerOwnBench ? (p.bench.length * move.bonusPerOwnBench) : 0;
  const bonusSum = weaknessAdd + enemyStatusBonus + selfStatusBonus + benchBonus;
  const total = Math.max(
    0,
    (move.damage || 0) + (p.damageBuff || 0) + (p.buffs?.bonusDamage || 0) + bonusSum - fullPenalty
  );

  return {
    total,
    isWeakness,
    weaknessAdd,
    enemyStatusBonus,
    selfStatusBonus,
    benchBonus,
    bonusSum,
    fullPenalty
  };
}

function createPlayerState(config, autoPlaceActive = false) {
  const buffs = config.buffs || {};
  const openingSize = 5 + (buffs.bonusOpeningDraw || 0);
  const { deck, hand } = dealOpeningHandGuaranteedBasic(config.deck, openingSize);
  const maxZone = getMaxZoneGauge(config.leaderId);
  const maxLeaderHp = getLeaderMaxHp(config.leaderId);

  const player = {
    name: config.name || 'プレイヤー',
    leaderId: config.leaderId,
    leaderHp: maxLeaderHp,
    maxLeaderHp,
    koCount: 0,
    leaderDamageDealt: 0,
    deck,
    hand,
    discard: [],
    active: null,
    bench: [],
    vitalGauge: Math.min(maxZone, buffs.startGauge || 0),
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
    buffs: {
      bonusDamage: buffs.bonusDamage || 0,
      bonusHp: buffs.bonusHp || 0,
      startGauge: buffs.startGauge || 0,
      bonusOpeningDraw: buffs.bonusOpeningDraw || 0
    }
  };

  if (autoPlaceActive) {
    let bestIdx = -1;
    let bestHp = -1;
    player.hand.forEach((id, idx) => {
      const c = getCardById(id);
      if (c && c.type === 'unit' && c.stage === 'basic' && (c.hp || 0) > bestHp) {
        bestHp = c.hp || 0;
        bestIdx = idx;
      }
    });
    if (bestIdx >= 0) {
      const [cid] = player.hand.splice(bestIdx, 1);
      player.active = createUnitInstance(cid, 0, player.buffs.bonusHp);
    }
  }

  return player;
}

export function createBattle(playerConfig, opponentConfig, firstPlayer = 0, options = {}) {
  const mode = options?.mode === 'pvp' ? 'pvp' : 'solo';
  const state = {
    mode,
    turn: 0,
    firstPlayer,
    activePlayer: firstPlayer,
    phase: 'setup',
    setupReady: [false, mode !== 'pvp'],
    chooseForPlayer: null,
    pendingAdvanceTurn: null, // null | 'full' | 'switch_only'
    winner: null,
    winReason: '',
    winReasonCode: '',
    players: [
      createPlayerState(playerConfig, false),
      createPlayerState(opponentConfig, mode !== 'pvp')
    ],
    log: [{
      id: logSeq++,
      turn: 0,
      actor: 'system',
      kind: 'system',
      text: '🌱 最初のバトル場に出す「ベースバイタリア」を手札から選んでください！'
    }],
    lastEvents: []
  };
  return state;
}

/** セットアップフェーズ：プレイヤーが初期たねをバトル場 or ベンチへ配置 */
export function setupPlaceBasic(state, handIndex, targetZone = 'active', playerIndex = 0) {
  state.lastEvents = [];
  if (state.phase !== 'setup') return { ok: false, error: 'セットアップ中ではありません' };
  if (state.setupReady?.[playerIndex]) return { ok: false, error: '準備完了を解除してから変更してください' };
  const p = state.players[playerIndex];
  if (!p) return { ok: false, error: 'プレイヤーが見つかりません' };
  const cardId = p.hand[handIndex];
  const card = getCardById(cardId);
  if (!card || card.type !== 'unit' || card.stage !== 'basic') {
    return { ok: false, error: '最初に場に出せるのは「🌱 ベースバイタリア」のみです' };
  }

  if (targetZone === 'active') {
    if (p.active) return { ok: false, error: 'すでにバトル場が選ばれています' };
    p.hand.splice(handIndex, 1);
    const unit = createUnitInstance(cardId, 0, p.buffs.bonusHp);
    p.active = unit;
    addLog(state, `${p.name}は最初のバトル場に《${card.name}》を選んだ！`, playerIndex, 'summon');
    pushEvent(state, 'summon', { player: playerIndex, cardId, uid: unit.uid, zone: 'active' });
    return { ok: true, uid: unit.uid };
  }

  if (targetZone === 'bench') {
    if (!p.active) return { ok: false, error: '先にバトル場の1体を選んでください' };
    if (p.bench.length >= 3) return { ok: false, error: 'ベンチは最大3体までです' };
    p.hand.splice(handIndex, 1);
    const unit = createUnitInstance(cardId, 0, p.buffs.bonusHp);
    p.bench.push(unit);
    addLog(state, `${p.name}は初期ベンチに《${card.name}》を配置した！`, playerIndex, 'summon');
    pushEvent(state, 'summon', { player: playerIndex, cardId, uid: unit.uid, zone: 'bench' });
    return { ok: true, uid: unit.uid };
  }

  return { ok: false, error: '不正な配置先です' };
}

/** セットアップ中にバトル場のたねを手札へ戻して選び直す */
export function setupReturnToHand(state, zone, benchIndex = 0, playerIndex = 0) {
  state.lastEvents = [];
  if (state.phase !== 'setup') return { ok: false };
  if (state.setupReady?.[playerIndex]) return { ok: false, error: '準備完了を解除してから選び直してください' };
  const p = state.players[playerIndex];
  if (!p) return { ok: false };
  if (zone === 'active' && p.active) {
    p.hand.push(p.active.cardId);
    p.active = null;
    while (p.bench.length > 0) {
      p.hand.push(p.bench.pop().cardId);
    }
    return { ok: true };
  }
  if (zone === 'bench' && p.bench[benchIndex]) {
    const [removed] = p.bench.splice(benchIndex, 1);
    p.hand.push(removed.cardId);
    return { ok: true };
  }
  return { ok: false };
}

/** PvPセットアップフェーズ：準備完了の切り替え（両者揃うと bothReady: true） */
export function setSetupReady(state, playerIndex = 0, ready = true) {
  state.lastEvents = [];
  if (state.phase !== 'setup') return { ok: false, error: 'セットアップ中ではありません' };
  const p = state.players[playerIndex];
  if (!p) return { ok: false, error: 'プレイヤーが見つかりません' };
  if (ready && !p.active) {
    return { ok: false, error: '最初のバトル場に出す「🌱 ベースバイタリア」を選んでください' };
  }
  if (!Array.isArray(state.setupReady)) state.setupReady = [false, false];
  state.setupReady[playerIndex] = Boolean(ready);
  return {
    ok: true,
    ready: state.setupReady[playerIndex],
    bothReady: Boolean(state.setupReady[0] && state.setupReady[1])
  };
}

/** セットアップ完了 → 先攻・後攻確定（コイントス結果反映）＆ターン1開始！ */
export function finishSetup(state, firstPlayerOverride = null) {
  state.lastEvents = [];
  if (state.phase !== 'setup') return { ok: false, error: 'セットアップ中ではありません' };
  const p0 = state.players[0];
  const p1 = state.players[1];
  if (!p0.active) return { ok: false, error: '最初のバトル場に出す「🌱 ベースバイタリア」を選んでください' };
  if (state.mode === 'pvp' && !p1.active) {
    return { ok: false, error: '相手の初期配置が完了していません' };
  }

  if (firstPlayerOverride === 0 || firstPlayerOverride === 1) {
    state.firstPlayer = firstPlayerOverride;
  } else {
    state.firstPlayer = Math.random() < 0.5 ? 0 : 1;
  }

  state.setupReady = [true, true];
  state.phase = 'main';
  state.turn = 1;
  state.activePlayer = state.firstPlayer;
  startTurnInternal(state, state.firstPlayer, true);
  pushEvent(state, 'battle_start', { firstPlayer: state.firstPlayer });
  return { ok: true, firstPlayer: state.firstPlayer };
}

export function hasRemainingBasicInHand(state, playerIndex = 0) {
  const p = state.players[playerIndex];
  return p.hand.some((id) => {
    const c = getCardById(id);
    return c && c.type === 'unit' && c.stage === 'basic';
  });
}

function pushEvent(state, type, detail = {}) {
  state.lastEvents.push({ type, ...detail });
}

function addLog(state, text, actor = 'system', kind = 'system') {
  state.log.unshift({
    id: logSeq++,
    turn: state.turn,
    actor,
    kind,
    text
  });
  if (state.log.length > 200) state.log.pop();
}

function startTurnInternal(state, playerIndex, isVeryFirstTurn = false) {
  const p = state.players[playerIndex];
  const opp = state.players[1 - playerIndex];

  p.energyAvailable = !isVeryFirstTurn;
  p.supportUsed = false;
  p.zoneUsedThisTurn = false;
  p.damageBuff = p.nextTurnDamageBuff || 0;
  p.nextTurnDamageBuff = 0;
  p.freeRetreat = false;
  p.nullifyRecoil = false;

  if (p.moveCostDiscountTurns > 0) {
    p.moveCostDiscountTurns -= 1;
    if (p.moveCostDiscountTurns <= 0) {
      p.moveCostDiscount = 0;
      p.moveCostDiscountTurns = 0;
    }
  } else {
    p.moveCostDiscount = 0;
  }

  if (p.active) {
    p.active.shieldNext = 0;
    p.active.sleepLocked = false;
  }
  p.bench.forEach((u) => {
    u.shieldNext = 0;
    u.sleepLocked = false;
  });

  const maxZone = getMaxZoneGauge(p);
  if (maxZone > 0 && p.vitalGauge < maxZone) {
    p.vitalGauge = Math.min(maxZone, p.vitalGauge + 1);
  }

  if (!isVeryFirstTurn) {
    const drawn = drawCards(p, 1);
    if (drawn.length > 0) {
      pushEvent(state, 'draw', { player: playerIndex, count: drawn.length });
    }
  }

  addLog(state, `--- ターン${state.turn}：${p.name}の番 ---`, playerIndex, 'turn');
  pushEvent(state, 'turn_start', { player: playerIndex, turn: state.turn });

  if (p.active && hasStatus(p.active, 'sleepy')) {
    const unitName = getCardById(p.active.cardId)?.name || 'バイタリア';
    if (p.active.painless) {
      p.active.sleepLocked = false;
      addLog(state, `✨ 無痛状態！《${unitName}》は😴眠気のデメリットを無視して行動できる！`, playerIndex, 'status');
      pushEvent(state, 'painless_block', { player: playerIndex, uid: p.active.uid });
    } else {
      const isHeads = Math.random() < 0.5;
      pushEvent(state, 'coin_flip', {
        purpose: 'sleep_check',
        player: playerIndex,
        uid: p.active.uid,
        unitName,
        isHeads,
        title: `😴 眠気チェック（${p.name}）`,
        subText: isHeads
          ? `《${unitName}》の眠気が覚めた！通常通り攻撃OK！`
          : `《${unitName}》は眠くてこの番ワザが出せない…`
      });
      if (isHeads) {
        removeStatus(p.active, 'sleepy');
        addLog(state, `🪙 コイン表！《${unitName}》の眠気が覚めた！`, playerIndex, 'status');
        pushEvent(state, 'status_wake', { player: playerIndex, uid: p.active.uid });
      } else {
        p.active.sleepLocked = true;
        addLog(state, `😴 コイン裏…《${unitName}》は眠くてこの番ワザが出せない！`, playerIndex, 'status');
        pushEvent(state, 'status_asleep', { player: playerIndex, uid: p.active.uid });
      }
    }
  }

  if (!p.active) resolveMissingActive(state, playerIndex);
  if (!opp.active && state.phase !== 'ended') resolveMissingActive(state, 1 - playerIndex);
}

export function canPlayCard(state, playerIndex, handIndex) {
  if (state.phase !== 'main' || state.activePlayer !== playerIndex) return { ok: false, reason: '自分のターンではありません' };
  const p = state.players[playerIndex];
  const cardId = p.hand[handIndex];
  const card = getCardById(cardId);
  if (!card) return { ok: false, reason: 'カードがありません' };

  if (card.type === 'unit') {
    if (card.stage === 'basic') {
      if (p.bench.length >= 3 && p.active) return { ok: false, reason: 'ベンチが満員です（最大3体）' };
      return { ok: true, mode: 'bench' };
    }
    if (card.stage === 'stage1') {
      if (state.turn <= 2) {
        return {
          ok: false,
          reason: state.turn === 1
            ? '先攻1ターン目はビルドできません'
            : '後攻1ターン目はビルドできません'
        };
      }
      const targets = getEvolvableTargets(state, playerIndex, card);
      if (targets.length === 0) return { ok: false, reason: 'ビルド元のバイタリアが場にいません（出したターンはビルド不可）' };
      return { ok: true, mode: 'evolve', targets };
    }
  }
  if (card.type === 'support') {
    if (p.supportUsed) return { ok: false, reason: 'サポートは1ターンに1枚までです' };
    const opp = state.players[1 - playerIndex];
    const eff = card.effect || {};
    if (eff.forceSwitchEnemy) {
      if (!opp.active || opp.bench.length === 0) {
        return { ok: false, reason: '相手のベンチに入れ替えるバイタリアがいません' };
      }
      return {
        ok: true,
        mode: 'support',
        enemyBenchTargets: opp.bench.map((u, idx) => ({ index: idx, uid: u.uid, cardId: u.cardId }))
      };
    }
    if (eff.forceSwitchEnemyOptional) {
      return {
        ok: true,
        mode: 'support',
        enemyBenchTargets: (opp.active && opp.bench.length > 0)
          ? opp.bench.map((u, idx) => ({ index: idx, uid: u.uid, cardId: u.cardId }))
          : undefined
      };
    }
    if (eff.removeEnemyEnergy && (!opp.active || opp.active.energy <= 0)) {
      return { ok: false, reason: '相手バトル場に除外できるエネルギーがありません' };
    }
    return { ok: true, mode: 'support' };
  }
  if (card.type === 'gear') {
    return { ok: true, mode: 'gear' };
  }
  return { ok: false, reason: '使用できません' };
}

export function getEvolvableTargets(state, playerIndex, card) {
  if (state.turn <= 2) return [];
  const p = state.players[playerIndex];
  const targets = [];
  if (p.active && p.active.baseId === card.evolvesFrom && p.active.summonedTurn < state.turn) {
    targets.push({ zone: 'active', index: 0, uid: p.active.uid });
  }
  p.bench.forEach((u, idx) => {
    if (u.baseId === card.evolvesFrom && u.summonedTurn < state.turn) {
      targets.push({ zone: 'bench', index: idx, uid: u.uid });
    }
  });
  return targets;
}

export function playHandCard(state, playerIndex, handIndex, targetUid = null) {
  state.lastEvents = [];
  const check = canPlayCard(state, playerIndex, handIndex);
  if (!check.ok) return { ok: false, error: check.reason };

  const p = state.players[playerIndex];
  const [cardId] = p.hand.splice(handIndex, 1);
  const card = getCardById(cardId);

  if (card.type === 'unit' && card.stage === 'basic') {
    const unit = createUnitInstance(cardId, state.turn, p.buffs.bonusHp);
    const zone = !p.active ? 'active' : 'bench';
    if (!p.active) p.active = unit;
    else p.bench.push(unit);
    addLog(state, `🌱 ${p.name}は《${card.name}》を${zone === 'active' ? 'バトル場' : 'ベンチ'}に出した！`, playerIndex, 'summon');
    pushEvent(state, 'summon', {
      player: playerIndex,
      cardId,
      uid: unit.uid,
      zone,
      isCheat: card.element === 'cheat'
    });
    return { ok: true };
  }

  if (card.type === 'unit' && card.stage === 'stage1') {
    const targetInfo = check.targets.find((t) => t.uid === targetUid) || check.targets[0];
    const unit = targetInfo.zone === 'active' ? p.active : p.bench[targetInfo.index];
    const prevMaxHp = unit.maxHp;
    const newMaxHp = card.hp + p.buffs.bonusHp;
    const hpGain = Math.max(0, newMaxHp - prevMaxHp);

    unit.cardId = cardId;
    unit.baseId = card.baseId;
    unit.maxHp = newMaxHp;
    unit.hp = Math.min(newMaxHp, unit.hp + hpGain);
    unit.summonedTurn = state.turn;
    clearStatuses(unit);

    addLog(state, `⬆ ${p.name}のバイタリアが《${card.name}》にビルドアップ！`, playerIndex, 'evolve');
    pushEvent(state, 'evolve', {
      player: playerIndex,
      cardId,
      uid: unit.uid,
      isCheat: card.element === 'cheat'
    });
    return { ok: true };
  }

  if (card.type === 'support' || card.type === 'gear') {
    if (card.type === 'support') p.supportUsed = true;
    p.discard.push(cardId);
    const icon = card.type === 'support' ? '📣' : '🔧';
    addLog(state, `${icon} ${p.name}は《${card.name}》を使用！`, playerIndex, 'spell');
    pushEvent(state, 'play_spell', {
      player: playerIndex,
      cardId,
      cardType: card.type,
      isCheat: card.element === 'cheat' || !!card.isCheatStyle,
      cardName: card.name,
      desc: card.desc
    });
    applyCardEffect(state, playerIndex, card.effect || {}, card.name, targetUid, 'spell');
    checkKnockouts(state);
    return { ok: true };
  }

  return { ok: false, error: '処理できませんでした' };
}

function applyCardEffect(state, playerIndex, eff, sourceName, targetUid = null, logKind = 'spell') {
  const p = state.players[playerIndex];
  const opp = state.players[1 - playerIndex];

  if (eff.draw) {
    const drawn = drawCards(p, eff.draw);
    if (drawn.length > 0) {
      addLog(state, `　→ 山札から${drawn.length}枚ドロー！`, playerIndex, logKind);
      pushEvent(state, 'draw', { player: playerIndex, count: drawn.length });
    }
  }
  if (eff.damageBuff) {
    p.damageBuff += eff.damageBuff;
    addLog(state, `　→ このターンのワザダメージ +${eff.damageBuff}！`, playerIndex, logKind);
    pushEvent(state, 'buff', { player: playerIndex, uid: p.active?.uid || null, amount: eff.damageBuff });
  }
  if (eff.nullifyRecoil) {
    p.nullifyRecoil = true;
    addLog(state, `　→ このターン、自分のバトル場ワザの反動ダメージをすべて0にする！`, playerIndex, logKind);
    pushEvent(state, 'nullify_recoil', { player: playerIndex, uid: p.active?.uid || null });
  }
  if (eff.shieldActiveNext && p.active) {
    p.active.shieldNext = Math.max(p.active.shieldNext || 0, eff.shieldActiveNext);
    addLog(state, `　→ 次の相手の番、バトル場が受けるダメージを -${eff.shieldActiveNext} 軽減！`, playerIndex, logKind);
    pushEvent(state, 'shield', { player: playerIndex, uid: p.active.uid, amount: eff.shieldActiveNext });
  }
  if (eff.shieldAllNext) {
    const allUnits = [p.active, ...p.bench].filter(Boolean);
    for (const u of allUnits) {
      u.shieldNext = Math.max(u.shieldNext || 0, eff.shieldAllNext);
      pushEvent(state, 'shield', { player: playerIndex, uid: u.uid, amount: eff.shieldAllNext });
    }
    addLog(state, `　→ 次の相手の番、自分の全バイタリアが受けるダメージを -${eff.shieldAllNext} 軽減！`, playerIndex, logKind);
  }
  if (eff.elementDamageBuff) {
    const activeCard = p.active ? getCardById(p.active.cardId) : null;
    const isMatch = activeCard && activeCard.element === eff.elementDamageBuff.element;
    const bonus = isMatch ? eff.elementDamageBuff.amount : (eff.elementDamageBuff.fallback || 0);
    if (bonus > 0) {
      p.damageBuff += bonus;
      addLog(state, `　→ ${isMatch ? '属性ボーナス！' : ''}このターンのワザダメージ +${bonus}！`, playerIndex, logKind);
      pushEvent(state, 'buff', { player: playerIndex, uid: p.active?.uid || null, amount: bonus });
    }
  }
  if (eff.mulliganDraw) {
    const prevCount = p.hand.length;
    if (prevCount > 0) {
      p.deck.push(...p.hand);
      p.hand = [];
      p.deck = shuffle(p.deck);
    }
    const drawn = drawCards(p, eff.mulliganDraw);
    addLog(state, `　→ 手札${prevCount}枚を山札に戻してシャッフルし、新しく${drawn.length}枚ドロー！`, playerIndex, logKind);
    if (drawn.length > 0) pushEvent(state, 'draw', { player: playerIndex, count: drawn.length });
  }
  if (eff.searchStage1) {
    const idx = p.deck.findIndex((id) => {
      const c = getCardById(id);
      return c && c.type === 'unit' && c.stage === 'stage1';
    });
    if (idx >= 0) {
      const [foundId] = p.deck.splice(idx, 1);
      p.hand.push(foundId);
      p.deck = shuffle(p.deck);
      addLog(state, `　→ 山札からビルド《${getCardById(foundId).name}》を手札に加えた！`, playerIndex, logKind);
      pushEvent(state, 'draw', { player: playerIndex, count: 1 });
    } else {
      addLog(state, '　→ 山札にビルドバイタリアが残っていなかった…', playerIndex, logKind);
    }
  }
  if (eff.searchSupport) {
    const idx = p.deck.findIndex((id) => getCardById(id)?.type === 'support');
    if (idx >= 0) {
      const [foundId] = p.deck.splice(idx, 1);
      p.hand.push(foundId);
      p.deck = shuffle(p.deck);
      addLog(state, `　→ 山札からサポート《${getCardById(foundId).name}》を手札に加えた！`, playerIndex, logKind);
      pushEvent(state, 'draw', { player: playerIndex, count: 1 });
    } else {
      addLog(state, '　→ 山札にサポートカードが残っていなかった…', playerIndex, logKind);
    }
  }
  if (eff.healBenchOne && p.bench.length > 0) {
    const injured = [...p.bench].sort((a, b) => (b.maxHp - b.hp) - (a.maxHp - a.hp))[0];
    if (injured) {
      const before = injured.hp;
      injured.hp = Math.min(injured.maxHp, injured.hp + eff.healBenchOne);
      const healed = injured.hp - before;
      if (healed > 0) {
        addLog(state, `　→ ベンチの《${getCardById(injured.cardId).name}》のHPを${healed}回復！`, playerIndex, logKind);
        pushEvent(state, 'heal', { player: playerIndex, uid: injured.uid, amount: healed });
      } else {
        addLog(state, '　→ ベンチのHPは満タンだった！', playerIndex, logKind);
      }
    }
  }
  if (eff.healBenchAll && p.bench.length > 0) {
    let anyHealed = false;
    for (const u of p.bench) {
      const before = u.hp;
      u.hp = Math.min(u.maxHp, u.hp + eff.healBenchAll);
      const healed = u.hp - before;
      if (healed > 0) {
        anyHealed = true;
        pushEvent(state, 'heal', { player: playerIndex, uid: u.uid, amount: healed });
      }
    }
    addLog(state, anyHealed ? `　→ ベンチ全員のHPを${eff.healBenchAll}回復！` : '　→ ベンチ全員のHPは満タンだった！', playerIndex, logKind);
  }
  if (eff.cureAllStatus) {
    const allUnits = [p.active, ...p.bench].filter(Boolean);
    let anyCured = false;
    for (const u of allUnits) {
      if (hasAnyStatus(u) || u.sleepLocked || u.painless) {
        clearStatuses(u);
        anyCured = true;
        pushEvent(state, 'status_cure', { player: playerIndex, uid: u.uid });
      }
    }
    if (anyCured) addLog(state, `　→ 味方全員の状態異常をすべて治癒した！`, playerIndex, logKind);
  }
  if (eff.cureStatus && p.active && (hasAnyStatus(p.active) || p.active.sleepLocked || p.active.painless)) {
    clearStatuses(p.active);
    addLog(state, `　→ バトル場の状態異常をすべて回復した！`, playerIndex, logKind);
    pushEvent(state, 'status_cure', { player: playerIndex, uid: p.active.uid });
  }
  if (eff.inflictEnemyStatus && opp.active) {
    addStatus(opp.active, eff.inflictEnemyStatus);
    const st = STATUS_INFO[eff.inflictEnemyStatus];
    addLog(state, `　→ 相手バトル場を ${st?.icon || ''}${st?.name || eff.inflictEnemyStatus} 状態にした！`, playerIndex, logKind);
    pushEvent(state, 'inflict_status', { player: 1 - playerIndex, uid: opp.active.uid, status: eff.inflictEnemyStatus });
  }
  if (Array.isArray(eff.inflictEnemyStatuses) && opp.active) {
    for (const stId of eff.inflictEnemyStatuses) {
      addStatus(opp.active, stId);
      pushEvent(state, 'inflict_status', { player: 1 - playerIndex, uid: opp.active.uid, status: stId });
    }
    const labels = eff.inflictEnemyStatuses.map((s) => `${STATUS_INFO[s]?.icon || ''}${STATUS_INFO[s]?.name || s}`).join('＆');
    addLog(state, `　→ 相手バトル場を ${labels} 状態にした！`, playerIndex, logKind);
  }
  if (eff.grantPainless && p.active) {
    p.active.painless = true;
    p.active.sleepLocked = false;
    const activeName = getCardById(p.active.cardId)?.name || 'バトル場';
    addLog(state, `　→ ✨ 《${activeName}》は無痛状態になった！（全状態異常のデメリット無効！）`, playerIndex, logKind);
    pushEvent(state, 'painless_on', { player: playerIndex, uid: p.active.uid });
  }
  if (eff.selfStatus && p.active) {
    addStatus(p.active, eff.selfStatus);
    if (eff.selfStatus === 'sleepy') {
      if (!p.active.painless) p.active.sleepLocked = true;
    }
    const st = STATUS_INFO[eff.selfStatus];
    const guardNote = hasSleepGuard(p.active) ? '＆🛡脱力ガード有効！' : '';
    addLog(state, `　→ 自分のバトル場が ${st?.icon || ''}${st?.name || eff.selfStatus} 状態になった！${eff.selfStatus === 'sleepy' ? (p.active.painless ? `（✨無痛で行動OK${guardNote}）` : (guardNote ? '（🛡脱力ガード有効！）' : '')) : ''}`, playerIndex, logKind);
    pushEvent(state, 'inflict_status', { player: playerIndex, uid: p.active.uid, status: eff.selfStatus, sleepGuardActive: hasSleepGuard(p.active) });
  }
  if (Array.isArray(eff.selfStatuses) && p.active) {
    for (const stId of eff.selfStatuses) {
      addStatus(p.active, stId);
      if (stId === 'sleepy') {
        if (!p.active.painless) p.active.sleepLocked = true;
      }
      pushEvent(state, 'inflict_status', { player: playerIndex, uid: p.active.uid, status: stId, sleepGuardActive: stId === 'sleepy' && hasSleepGuard(p.active) });
    }
    const labels = eff.selfStatuses.map((s) => `${STATUS_INFO[s]?.icon || ''}${STATUS_INFO[s]?.name || s}`).join('＆');
    addLog(state, `　→ 自分のバトル場も ${labels} 状態になった！`, playerIndex, logKind);
  }
  if (eff.healActive && p.active) {
    const before = p.active.hp;
    p.active.hp = Math.min(p.active.maxHp, p.active.hp + eff.healActive);
    const healed = p.active.hp - before;
    if (healed > 0) {
      addLog(state, `　→ バトル場のHPを${healed}回復！`, playerIndex, logKind);
      pushEvent(state, 'heal', { player: playerIndex, uid: p.active.uid, amount: healed });
    }
  }
  if (eff.healActiveHalf && p.active) {
    const halfAmount = Math.ceil(p.active.maxHp / 2);
    const before = p.active.hp;
    p.active.hp = Math.min(p.active.maxHp, p.active.hp + halfAmount);
    const healed = p.active.hp - before;
    if (healed > 0) {
      addLog(state, `　→ 最大HPの半分（${halfAmount}）回復！（実回復 +${healed}）`, playerIndex, logKind);
      pushEvent(state, 'heal', { player: playerIndex, uid: p.active.uid, amount: healed });
    } else {
      addLog(state, `　→ バトル場のHPはすでに満タンだった！`, playerIndex, logKind);
    }
  }
  if (eff.healAll) {
    const allUnits = [p.active, ...p.bench].filter(Boolean);
    for (const u of allUnits) {
      const before = u.hp;
      u.hp = Math.min(u.maxHp, u.hp + eff.healAll);
      const healed = u.hp - before;
      if (healed > 0) {
        pushEvent(state, 'heal', { player: playerIndex, uid: u.uid, amount: healed });
      }
    }
    addLog(state, `　→ 味方バイタリア全員のHPを${eff.healAll}回復！`, playerIndex, logKind);
  }
  if (eff.energyActive && p.active) {
    p.active.energy += eff.energyActive;
    addLog(state, `　→ バトル場にエネルギー+${eff.energyActive}！`, playerIndex, logKind);
    pushEvent(state, 'energy', { player: playerIndex, uid: p.active.uid, amount: eff.energyActive });
  }
  if (eff.energyActiveCoinFlip && p.active) {
    const unitName = getCardById(p.active.cardId)?.name || 'バイタリア';
    const isHeads = Math.random() < 0.5;
    pushEvent(state, 'coin_flip', {
      purpose: 'energy_add_coin',
      player: playerIndex,
      uid: p.active.uid,
      unitName,
      isHeads,
      title: `🪙 エネ追加判定【${sourceName}】`,
      subText: isHeads
        ? `表！《${unitName}》にエネルギー+${eff.energyActiveCoinFlip}！`
        : `裏…エネルギー追加は不発！`
    });
    if (isHeads) {
      p.active.energy += eff.energyActiveCoinFlip;
      addLog(state, `🪙 コイン表！バトル場にエネルギー+${eff.energyActiveCoinFlip}！`, playerIndex, logKind);
      pushEvent(state, 'energy', { player: playerIndex, uid: p.active.uid, amount: eff.energyActiveCoinFlip });
    } else {
      addLog(state, `🪙 コイン裏…【${sourceName}】のエネルギー追加は不発！`, playerIndex, logKind);
    }
  }
  if (eff.freeRetreat) {
    p.freeRetreat = true;
    addLog(state, `　→ このターン交代コスト0！`, playerIndex, logKind);
  }
  if (eff.moveCostDiscount) {
    const turns = eff.moveCostDiscountTurns || 1;
    p.moveCostDiscount = Math.max(p.moveCostDiscount || 0, eff.moveCostDiscount);
    p.moveCostDiscountTurns = Math.max(p.moveCostDiscountTurns || 0, turns);
    addLog(state, `　→ ${turns > 1 ? `この番と次の自分の番の${turns}ターン間` : 'このターン'}、自分のワザ必要エネルギーがすべて -${eff.moveCostDiscount}！`, playerIndex, logKind);
    pushEvent(state, 'cost_discount', { player: playerIndex, uid: p.active?.uid || null, amount: eff.moveCostDiscount, turns });
  }
  if (eff.searchBasic) {
    const idx = p.deck.findIndex((id) => {
      const c = getCardById(id);
      return c && c.type === 'unit' && c.stage === 'basic';
    });
    if (idx >= 0) {
      const [foundId] = p.deck.splice(idx, 1);
      p.hand.push(foundId);
      p.deck = shuffle(p.deck);
      addLog(state, `　→ 山札から《${getCardById(foundId).name}》を手札に加えた！`, playerIndex, logKind);
      pushEvent(state, 'draw', { player: playerIndex, count: 1 });
    } else {
      addLog(state, '　→ 山札にベースバイタリアが残っていなかった…', playerIndex, logKind);
    }
  }
  if (eff.addGauge) {
    const maxZone = getMaxZoneGauge(p);
    if (maxZone > 0) {
      p.vitalGauge = Math.min(maxZone, p.vitalGauge + eff.addGauge);
      addLog(state, `　→ ZONEゲージ+${eff.addGauge}！`, playerIndex, logKind);
    }
  }
  if (eff.selfDamage && p.active) {
    p.active.hp = Math.max(0, p.active.hp - eff.selfDamage);
    addLog(state, `　→ 背徳の代償！自分に${eff.selfDamage}ダメージ！`, playerIndex, logKind);
    pushEvent(state, 'damage', { player: playerIndex, uid: p.active.uid, amount: eff.selfDamage, isSelf: true });
  }
  if (eff.directEnemyDamage && opp.active) {
    opp.active.hp = Math.max(0, opp.active.hp - eff.directEnemyDamage);
    addLog(state, `　→ ${sourceName}で相手バトル場に${eff.directEnemyDamage}ダメージ！`, playerIndex, logKind);
    pushEvent(state, 'damage', { player: 1 - playerIndex, uid: opp.active.uid, amount: eff.directEnemyDamage, isCheat: true });
  }
  if (eff.benchDamageAll && opp.bench.length > 0) {
    for (const u of opp.bench) {
      u.hp = Math.max(0, u.hp - eff.benchDamageAll);
      pushEvent(state, 'damage', { player: 1 - playerIndex, uid: u.uid, amount: eff.benchDamageAll });
    }
    addLog(state, `　→ ${sourceName}で相手ベンチ全員に${eff.benchDamageAll}ダメージ！`, playerIndex, logKind);
  }
  if (eff.removeEnemyEnergy && opp.active && opp.active.energy > 0) {
    const removed = Math.min(opp.active.energy, eff.removeEnemyEnergy);
    opp.active.energy -= removed;
    addLog(state, `　→ 相手バトル場のエネルギーを ${removed} 個除外した！`, playerIndex, logKind);
    pushEvent(state, 'energy_break', { player: 1 - playerIndex, uid: opp.active.uid, amount: removed });
  }
  if (eff.drainEnemyGauge) {
    const before = opp.vitalGauge;
    opp.vitalGauge = Math.max(0, opp.vitalGauge - eff.drainEnemyGauge);
    const drained = before - opp.vitalGauge;
    if (drained > 0) {
      addLog(state, `　→ 相手リーダーのZONEゲージを -${drained}！`, playerIndex, logKind);
      pushEvent(state, 'gauge_drain', { player: 1 - playerIndex, amount: drained });
    } else {
      addLog(state, `　→ 相手リーダーのZONEゲージはすでに0だった！`, playerIndex, logKind);
    }
  }
  if ((eff.forceSwitchEnemy || eff.forceSwitchEnemyOptional) && opp.active && opp.bench.length > 0) {
    let bIdx = opp.bench.findIndex((u) => u.uid === targetUid && u.hp > 0);
    if (bIdx < 0) bIdx = opp.bench.findIndex((u) => u.hp > 0);
    if (bIdx >= 0 && opp.active.hp > 0) {
      const oldActive = opp.active;
      clearStatuses(oldActive);
      const pulled = opp.bench[bIdx];
      clearStatuses(pulled);
      opp.active = pulled;
      opp.bench[bIdx] = oldActive;
      addLog(state, `　→ 強制スイッチ！相手の《${getCardById(pulled.cardId).name}》をバトル場へ引きずり出した！`, playerIndex, logKind);
      pushEvent(state, 'force_switch', { player: 1 - playerIndex, pulledUid: pulled.uid, pushedUid: oldActive.uid });
    }
  }
}

export function attachEnergy(state, playerIndex, targetUid) {
  state.lastEvents = [];
  if (state.phase !== 'main' || state.activePlayer !== playerIndex) return { ok: false, error: '自分のターンではありません' };
  const p = state.players[playerIndex];
  if (!p.energyAvailable) {
    return {
      ok: false,
      error: state.turn === 1
        ? '先攻1ターン目は通常エネルギーを付与できません（サポート等での追加は可）'
        : 'このターンのエネルギーは付与済みです'
    };
  }

  const unit = [p.active, ...p.bench].find((u) => u && u.uid === targetUid);
  if (!unit) return { ok: false, error: '対象バイタリアがいません' };

  unit.energy += 1;
  p.energyAvailable = false;
  addLog(state, `⚡ ${p.name}は《${getCardById(unit.cardId).name}》にエネルギーを付与！`, playerIndex, 'energy');
  pushEvent(state, 'energy', { player: playerIndex, uid: unit.uid, amount: 1 });
  return { ok: true };
}

export function canUseZone(state, playerIndex) {
  if (state.phase !== 'main' || state.activePlayer !== playerIndex) return false;
  const p = state.players[playerIndex];
  const leader = getCardById(p.leaderId);
  const maxZone = getMaxZoneGauge(p);
  if (!leader || p.zoneUsedThisTurn || maxZone <= 0 || isPassiveLeader(leader.id)) return false;
  return p.vitalGauge >= maxZone;
}

export function activateZone(state, playerIndex) {
  state.lastEvents = [];
  if (!canUseZone(state, playerIndex)) return { ok: false, error: 'ZONE覚醒の条件を満たしていません' };

  const p = state.players[playerIndex];
  const leader = getCardById(p.leaderId);
  p.zoneUsed = true;
  p.zoneUsedThisTurn = true;
  p.zoneUseCount = (p.zoneUseCount || 0) + 1;
  p.vitalGauge = 0;

  addLog(state, `🌟 ${p.name}のリーダー《${leader.name}》がZONE覚醒【${leader.zoneName}】を発動！（${p.zoneUseCount}回目）`, playerIndex, 'zone');
  pushEvent(state, 'zone', {
    player: playerIndex,
    leaderId: leader.id,
    zoneName: leader.zoneName,
    useCount: p.zoneUseCount,
    isCheat: leader.element === 'cheat'
  });
  applyCardEffect(state, playerIndex, leader.zoneEffect || {}, leader.zoneName, null, 'zone');
  checkKnockouts(state);
  return { ok: true, leader };
}

export function canRetreatActive(state, playerIndex) {
  if (state.phase !== 'main' || state.activePlayer !== playerIndex) {
    return { ok: false, cost: 0, reason: '自分のターンではありません' };
  }
  const p = state.players[playerIndex];
  if (!p.active) return { ok: false, cost: 0, reason: 'バトル場にバイタリアがいません' };
  if (p.bench.length === 0) return { ok: false, cost: 0, reason: '交代先のベンチがいません' };

  const activeCard = getCardById(p.active.cardId);
  const cost = (p.freeRetreat || hasAlwaysFreeRetreat(p)) ? 0 : (activeCard?.retreatCost ?? 1);
  if (hasStatus(p.active, 'full') && !p.active.painless) {
    return {
      ok: false,
      cost,
      isFullLocked: true,
      reason: '🍔 満腹状態のためこの番は交代できません（回復カードで治癒可）'
    };
  }
  if (p.active.energy < cost) {
    return {
      ok: false,
      cost,
      reason: `交代するにはバトル場にエネルギーが ⚡${cost} 必要です（現在 ⚡${p.active.energy}）`
    };
  }
  return { ok: true, cost, reason: '' };
}

export function retreatActive(state, playerIndex, benchIndex) {
  state.lastEvents = [];
  const check = canRetreatActive(state, playerIndex);
  if (!check.ok) return { ok: false, error: check.reason };
  const p = state.players[playerIndex];
  if (!p.bench[benchIndex]) return { ok: false, error: '交代先がいません' };

  p.active.energy -= check.cost;
  clearStatuses(p.active);
  const oldActive = p.active;
  const nextActive = p.bench[benchIndex];
  p.active = nextActive;
  p.bench[benchIndex] = oldActive;

  addLog(state, `⇄ ${p.name}はエネルギーを${check.cost}消費して《${getCardById(nextActive.cardId).name}》と交代した！`, playerIndex, 'retreat');
  pushEvent(state, 'retreat', { player: playerIndex, uid: nextActive.uid, cost: check.cost });
  return { ok: true, cost: check.cost };
}

export function canUseMove(state, playerIndex, moveIndex) {
  if (state.phase !== 'main' || state.activePlayer !== playerIndex) return { ok: false, reason: '自分のターンではありません' };
  if (state.turn === 1) return { ok: false, reason: '先攻1ターン目は攻撃できません' };
  const p = state.players[playerIndex];
  const opp = state.players[1 - playerIndex];
  if (!p.active || !opp.active) return { ok: false, reason: '攻撃対象がいません' };
  if (p.active.sleepLocked && !p.active.painless) return { ok: false, reason: '😴 眠気状態のためこの番はワザが使えません' };
  const card = getCardById(p.active.cardId);
  const move = card?.moves?.[moveIndex];
  if (!move) return { ok: false, reason: 'ワザがありません' };
  const reqCost = getEffectiveMoveCost(p, move);
  if (p.active.energy < reqCost) return { ok: false, reason: `エネルギー不足（必要: ${reqCost}）` };
  if (move.gaugeCost && p.vitalGauge < move.gaugeCost) {
    return { ok: false, reason: `ZONEゲージ不足（必要: ${move.gaugeCost}）` };
  }
  return { ok: true, move };
}

export function useMove(state, playerIndex, moveIndex, options = {}) {
  state.lastEvents = [];
  const check = canUseMove(state, playerIndex, moveIndex);
  if (!check.ok) return { ok: false, error: check.reason };

  const p = state.players[playerIndex];
  const opp = state.players[1 - playerIndex];
  const card = getCardById(p.active.cardId);
  const targetCard = getCardById(opp.active.cardId);
  const move = check.move;

  if (move.gaugeCost) {
    p.vitalGauge = Math.max(0, p.vitalGauge - move.gaugeCost);
  }

  if (move.applySelfStatusBeforeDamage && move.selfStatus) {
    addStatus(p.active, move.selfStatus);
    const st = STATUS_INFO[move.selfStatus];
    addLog(state, `😈 《${card.name}》は自ら ${st?.icon || ''}${st?.name || move.selfStatus} 状態になった！`, playerIndex, 'status');
    pushEvent(state, 'inflict_status', { player: playerIndex, uid: p.active.uid, status: move.selfStatus });
  }
  if (move.grantPainless) {
    p.active.painless = true;
    p.active.sleepLocked = false;
    addLog(state, `✨ 《${card.name}》は無痛状態になった！（全状態異常のデメリット無効！）`, playerIndex, 'status');
    pushEvent(state, 'painless_on', { player: playerIndex, uid: p.active.uid });
  }

  const est = estimateMoveDamage(state, playerIndex, move);
  let coinBonus = 0;
  if (move.coinFlipBonus) {
    const isHeads = Math.random() < 0.5;
    if (isHeads) coinBonus = move.coinFlipBonus;
    pushEvent(state, 'coin_flip', {
      purpose: 'move_bonus',
      player: playerIndex,
      uid: p.active.uid,
      unitName: card.name,
      isHeads,
      title: `🪙 ワザ判定【${move.name}】`,
      subText: isHeads
        ? `表！コンボ成功でダメージ +${move.coinFlipBonus}！`
        : `裏…通常ダメージで攻撃！`
    });
    addLog(state, isHeads ? `🪙 コイン表！【${move.name}】追加ダメージ +${move.coinFlipBonus}！` : `🪙 コイン裏…追加ダメージなし`, playerIndex, 'attack');
  }

  const rawDamage = Math.max(0, est.total + coinBonus);

  let sleepGuard = 0;
  if (rawDamage > 0 && hasSleepGuard(opp.active)) {
    const guardAmount = targetCard?.sleepGuard || 30;
    const isHeads = Math.random() < 0.5;
    if (isHeads) sleepGuard = guardAmount;
    pushEvent(state, 'coin_flip', {
      purpose: 'sleep_guard',
      player: 1 - playerIndex,
      uid: opp.active.uid,
      unitName: targetCard.name,
      isHeads,
      title: `😴 眠気脱力ガード（${opp.name}）`,
      subText: isHeads
        ? `表！脱力回避で《${targetCard.name}》へのダメージ -${guardAmount} 軽減！`
        : `裏…ガード失敗、そのままダメージを受ける！`
    });
    addLog(
      state,
      isHeads
        ? `🪙 コイン表！😴眠気脱力ガード成功！《${targetCard.name}》へのダメージ -${guardAmount} 軽減！`
        : `🪙 コイン裏…😴眠気脱力ガード不発！`,
      1 - playerIndex,
      'status'
    );
  }

  const mitigated = Math.max(0, rawDamage - (opp.active.shieldNext || 0) - sleepGuard);

  opp.active.hp = Math.max(0, opp.active.hp - mitigated);
  const tagParts = [];
  if (est.isWeakness) tagParts.push('🔥弱点+20！');
  if (est.enemyStatusBonus > 0) tagParts.push(`✨異常特効+${est.enemyStatusBonus}！`);
  if (est.selfStatusBonus > 0) tagParts.push(`😈自異常+${est.selfStatusBonus}！`);
  if (est.benchBonus > 0) tagParts.push(`⚡連携+${est.benchBonus}！`);
  if (est.fullPenalty > 0) tagParts.push(`🍔満腹-${est.fullPenalty}`);
  if (opp.active.shieldNext > 0 && rawDamage > 0) tagParts.push(`🛡軽減-${opp.active.shieldNext}`);
  if (sleepGuard > 0) tagParts.push(`😴脱力-${sleepGuard}！`);
  addLog(
    state,
    `💥 ${p.name}の《${card.name}》【${move.name}】！${tagParts.join('')}《${targetCard.name}》に ${mitigated} ダメージ！`,
    playerIndex,
    'attack'
  );
  pushEvent(state, 'attack', {
    attacker: playerIndex,
    attackerUid: p.active.uid,
    attackerCardId: card.id,
    attackerName: card.name,
    targetPlayer: 1 - playerIndex,
    targetUid: opp.active.uid,
    targetName: targetCard.name,
    moveName: move.name,
    damage: mitigated,
    isWeakness: est.isWeakness,
    element: card.element,
    isCheat: card.element === 'cheat'
  });

  if (move.healSelf) {
    const before = p.active.hp;
    p.active.hp = Math.min(p.active.maxHp, p.active.hp + move.healSelf);
    if (p.active.hp > before) {
      addLog(state, `　→ HPを${p.active.hp - before}回復！`, playerIndex, 'attack');
      pushEvent(state, 'heal', { player: playerIndex, uid: p.active.uid, amount: p.active.hp - before });
    }
  }
  if (move.healAll) {
    [p.active, ...p.bench].filter(Boolean).forEach((u) => {
      const before = u.hp;
      u.hp = Math.min(u.maxHp, u.hp + move.healAll);
      if (u.hp > before) pushEvent(state, 'heal', { player: playerIndex, uid: u.uid, amount: u.hp - before });
    });
    addLog(state, `　→ 味方全員のHPを${move.healAll}回復！`, playerIndex, 'attack');
  }
  if (move.healBench && p.bench.length > 0) {
    const injured = [...p.bench].sort((a, b) => (b.maxHp - b.hp) - (a.maxHp - a.hp))[0];
    if (injured) {
      const before = injured.hp;
      injured.hp = Math.min(injured.maxHp, injured.hp + move.healBench);
      const healed = injured.hp - before;
      if (healed > 0) {
        addLog(state, `　→ ベンチの《${getCardById(injured.cardId).name}》のHPを${healed}回復！`, playerIndex, 'attack');
        pushEvent(state, 'heal', { player: playerIndex, uid: injured.uid, amount: healed });
      }
    }
  }
  if (move.addEnergyBench && p.bench.length > 0) {
    let targetBench = null;
    if (options?.benchEnergyTargetUid) {
      targetBench = p.bench.find((u) => u.uid === options.benchEnergyTargetUid) || null;
    }
    if (!targetBench) {
      targetBench = [...p.bench].sort((a, b) => {
        const ca = getCardById(a.cardId);
        const cb = getCardById(b.cardId);
        const maxCostA = Math.max(0, ...(ca?.moves || []).map((mv) => mv.cost || 0));
        const maxCostB = Math.max(0, ...(cb?.moves || []).map((mv) => mv.cost || 0));
        const needA = a.energy < maxCostA ? 1 : 0;
        const needB = b.energy < maxCostB ? 1 : 0;
        if (needA !== needB) return needB - needA;
        const prioA = (ca?.isEx ? 40 : 0) + (ca?.stage === 'stage1' ? 20 : 0) + a.maxHp * 0.2;
        const prioB = (cb?.isEx ? 40 : 0) + (cb?.stage === 'stage1' ? 20 : 0) + b.maxHp * 0.2;
        if (prioA !== prioB) return prioB - prioA;
        return a.energy - b.energy;
      })[0];
    }
    if (targetBench) {
      targetBench.energy += move.addEnergyBench;
      const targetName = getCardById(targetBench.cardId)?.name || 'ベンチ';
      addLog(state, `　→ ベンチの《${targetName}》にエネルギー+${move.addEnergyBench}加速！`, playerIndex, 'attack');
      pushEvent(state, 'energy', { player: playerIndex, uid: targetBench.uid, amount: move.addEnergyBench, targetName });
    }
  }
  if (move.nextTurnBuff) {
    p.nextTurnDamageBuff = (p.nextTurnDamageBuff || 0) + move.nextTurnBuff;
    addLog(state, `　→ 次の自分の番、ワザダメージ +${move.nextTurnBuff}！`, playerIndex, 'attack');
    pushEvent(state, 'buff', { player: playerIndex, uid: p.active.uid, amount: move.nextTurnBuff });
  }
  if (move.addGauge) {
    const maxZone = getMaxZoneGauge(p);
    if (maxZone > 0) {
      p.vitalGauge = Math.min(maxZone, p.vitalGauge + move.addGauge);
      addLog(state, `　→ ZONEゲージ+${move.addGauge}加速！`, playerIndex, 'attack');
    }
  }
  if (move.shieldNext) {
    p.active.shieldNext = Math.max(p.active.shieldNext, move.shieldNext);
    addLog(state, `　→ 次の相手の攻撃を -${move.shieldNext} 軽減！`, playerIndex, 'attack');
    pushEvent(state, 'shield', { player: playerIndex, uid: p.active.uid, amount: move.shieldNext });
  }
  if (move.draw) {
    const drawn = drawCards(p, move.draw);
    if (drawn.length) addLog(state, `　→ 山札から${drawn.length}枚ドロー！`, playerIndex, 'attack');
  }
  if (move.addEnergySelf) {
    p.active.energy += move.addEnergySelf;
    addLog(state, `　→ エネルギー+${move.addEnergySelf}加速！`, playerIndex, 'attack');
    pushEvent(state, 'energy', { player: playerIndex, uid: p.active.uid, amount: move.addEnergySelf });
  }
  if (move.benchDamage && opp.bench.length > 0) {
    const benchTarget = [...opp.bench].sort((a, b) => a.hp - b.hp)[0];
    benchTarget.hp = Math.max(0, benchTarget.hp - move.benchDamage);
    addLog(state, `　→ 相手ベンチの《${getCardById(benchTarget.cardId).name}》にも${move.benchDamage}ダメージ！`, playerIndex, 'attack');
    pushEvent(state, 'damage', { player: 1 - playerIndex, uid: benchTarget.uid, amount: move.benchDamage });
  }
  if (move.benchDamageAll && opp.bench.length > 0) {
    for (const u of opp.bench) {
      u.hp = Math.max(0, u.hp - move.benchDamageAll);
      pushEvent(state, 'damage', { player: 1 - playerIndex, uid: u.uid, amount: move.benchDamageAll });
    }
    addLog(state, `　→ 相手ベンチ全員にも${move.benchDamageAll}ダメージ！`, playerIndex, 'attack');
  }
  if (move.drainEnemyGauge) {
    const before = opp.vitalGauge;
    opp.vitalGauge = Math.max(0, opp.vitalGauge - move.drainEnemyGauge);
    const drained = before - opp.vitalGauge;
    if (drained > 0) {
      addLog(state, `　→ 相手リーダーのZONEゲージを -${drained}！`, playerIndex, 'attack');
      pushEvent(state, 'gauge_drain', { player: 1 - playerIndex, amount: drained });
    }
  }
  if (move.removeEnemyEnergy && opp.active && opp.active.energy > 0) {
    const removed = Math.min(opp.active.energy, move.removeEnemyEnergy);
    opp.active.energy -= removed;
    addLog(state, `　→ 相手バトル場のエネルギーを ${removed} 個除外した！`, playerIndex, 'attack');
    pushEvent(state, 'energy_break', { player: 1 - playerIndex, uid: opp.active.uid, amount: removed });
  }
  if (move.removeEnemyEnergyCoinFlip && opp.active && opp.active.hp > 0 && opp.active.energy > 0) {
    const isHeads = Math.random() < 0.5;
    const removed = isHeads ? Math.min(opp.active.energy, move.removeEnemyEnergyCoinFlip) : 0;
    pushEvent(state, 'coin_flip', {
      purpose: 'energy_break_coin',
      player: playerIndex,
      uid: opp.active.uid,
      unitName: targetCard.name,
      isHeads,
      title: `🪙 エネ除外判定【${move.name}】`,
      subText: isHeads
        ? `表！《${targetCard.name}》のエネルギーを ${removed} 個除外！`
        : `裏…エネルギー除外は不発！`
    });
    if (isHeads && removed > 0) {
      opp.active.energy -= removed;
      addLog(state, `🪙 コイン表！相手バトル場のエネルギーを ${removed} 個除外した！`, playerIndex, 'attack');
      pushEvent(state, 'energy_break', { player: 1 - playerIndex, uid: opp.active.uid, amount: removed });
    } else {
      addLog(state, `🪙 コイン裏…【${move.name}】のエネルギー除外は不発！`, playerIndex, 'attack');
    }
  }
  if (move.inflictStatus && opp.active && opp.active.hp > 0) {
    addStatus(opp.active, move.inflictStatus);
    const st = STATUS_INFO[move.inflictStatus];
    const guardActive = move.inflictStatus === 'sleepy' && hasSleepGuard(opp.active);
    addLog(state, `　→ 《${targetCard.name}》を ${st?.icon || ''}${st?.name || move.inflictStatus} 状態にした！${guardActive ? '（🛡コーチラグ脱力ガード有効！）' : ''}`, playerIndex, 'status');
    pushEvent(state, 'inflict_status', { player: 1 - playerIndex, uid: opp.active.uid, status: move.inflictStatus, sleepGuardActive: guardActive });
  }
  if (move.selfStatus && !move.applySelfStatusBeforeDamage && p.active && p.active.hp > 0) {
    addStatus(p.active, move.selfStatus);
    const st = STATUS_INFO[move.selfStatus];
    const guardActive = move.selfStatus === 'sleepy' && hasSleepGuard(p.active);
    addLog(state, `　→ 《${card.name}》は ${st?.icon || ''}${st?.name || move.selfStatus} 状態になった！${guardActive ? '（🛡脱力ガード有効！）' : ''}`, playerIndex, 'status');
    pushEvent(state, 'inflict_status', { player: playerIndex, uid: p.active.uid, status: move.selfStatus, sleepGuardActive: guardActive });
  }
  if (move.cureSelfStatus && p.active && (hasAnyStatus(p.active) || p.active.sleepLocked || p.active.painless)) {
    clearStatuses(p.active);
    addLog(state, `　→ 《${card.name}》の状態異常を回復した！`, playerIndex, 'status');
    pushEvent(state, 'status_cure', { player: playerIndex, uid: p.active.uid });
  }
  if (move.selfDamage) {
    if (p.nullifyRecoil) {
      addLog(state, `🛡 パワーガード！ワザの反動ダメージ（${move.selfDamage}）を無効化した！`, playerIndex, 'attack');
      pushEvent(state, 'recoil_blocked', { player: playerIndex, uid: p.active.uid, amount: move.selfDamage });
    } else {
      p.active.hp = Math.max(0, p.active.hp - move.selfDamage);
      addLog(state, `　→ 反動で自分に${move.selfDamage}ダメージ！`, playerIndex, 'attack');
      pushEvent(state, 'damage', { player: playerIndex, uid: p.active.uid, amount: move.selfDamage, isSelf: true });
    }
  }

  if (!move.gaugeCost) {
    const maxZone = getMaxZoneGauge(p);
    p.vitalGauge = Math.min(maxZone, p.vitalGauge + 1);
  }

  checkKnockouts(state);

  if (state.phase === 'main') {
    advanceTurn(state);
  } else if (state.phase === 'choose_active') {
    // 攻撃で相手バトル場または反動で自分バトル場が倒れ選出待ちになった場合、選出完了後に確実にターン交代する
    state.pendingAdvanceTurn = 'full';
  }
  return { ok: true, damage: mitigated };
}

function checkKnockouts(state) {
  for (let idx = 0; idx < 2; idx++) {
    const owner = state.players[idx];
    const scorer = state.players[1 - idx];

    for (let b = owner.bench.length - 1; b >= 0; b--) {
      if (owner.bench[b].hp <= 0) {
        const ko = owner.bench.splice(b, 1)[0];
        const koCard = getCardById(ko.cardId);
        // 倒されたバイタリアのカード基礎HP分をリーダーへ直撃（ダンジョンHPバフで損しない＆オーバーキル貫通なし）
        const leaderDamage = koCard?.hp ?? ko.maxHp;
        owner.discard.push(ko.cardId);
        owner.leaderHp = Math.max(0, owner.leaderHp - leaderDamage);
        scorer.koCount += 1;
        scorer.leaderDamageDealt += leaderDamage;
        owner.vitalGauge = Math.min(getMaxZoneGauge(owner), owner.vitalGauge + 2);
        addLog(
          state,
          `🏆 ${owner.name}のベンチ《${koCard.name}》がダウン！リーダーへ ${leaderDamage} 直撃！（残HP ${owner.leaderHp}/${owner.maxLeaderHp}）`,
          1 - idx,
          'ko'
        );
        pushEvent(state, 'ko', {
          loser: idx,
          scorer: 1 - idx,
          leaderDamage,
          leaderHpAfter: owner.leaderHp,
          leaderMaxHp: owner.maxLeaderHp,
          cardId: ko.cardId,
          cardName: koCard.name,
          uid: ko.uid
        });
      }
    }

    if (owner.active && owner.active.hp <= 0) {
      const ko = owner.active;
      owner.active = null;
      const koCard = getCardById(ko.cardId);
      const leaderDamage = koCard?.hp ?? ko.maxHp;
      owner.discard.push(ko.cardId);
      owner.leaderHp = Math.max(0, owner.leaderHp - leaderDamage);
      scorer.koCount += 1;
      scorer.leaderDamageDealt += leaderDamage;
      owner.vitalGauge = Math.min(getMaxZoneGauge(owner), owner.vitalGauge + 2);
      addLog(
        state,
        `🏆 ${owner.name}の《${koCard.name}》を撃破！リーダーへ ${leaderDamage} 直撃！（残HP ${owner.leaderHp}/${owner.maxLeaderHp}）`,
        1 - idx,
        'ko'
      );
      pushEvent(state, 'ko', {
        loser: idx,
        scorer: 1 - idx,
        leaderDamage,
        leaderHpAfter: owner.leaderHp,
        leaderMaxHp: owner.maxLeaderHp,
        cardId: ko.cardId,
        cardName: koCard.name,
        uid: ko.uid
      });
    }
  }

  const p0Down = state.players[0].leaderHp <= 0;
  const p1Down = state.players[1].leaderHp <= 0;
  if (p0Down && p1Down) {
    const winner = state.activePlayer;
    finishBattle(state, winner, winner === 0 ? '相打ちの末、攻撃側のあなたが勝利！' : '相打ちの末、攻撃側の相手が勝利…', 'tie_ko');
    return;
  }
  if (p1Down) {
    finishBattle(state, 0, '相手リーダーのHPを0にして勝利！', 'leader_hp_zero');
    return;
  }
  if (p0Down) {
    finishBattle(state, 1, '自分のリーダーHPが0になった…', 'leader_hp_zero');
    return;
  }

  if (state.phase === 'main' && !state.players[1].active) resolveMissingActive(state, 1);
  if (state.phase === 'main' && !state.players[0].active) resolveMissingActive(state, 0);
}

function resolveMissingActive(state, playerIndex) {
  const p = state.players[playerIndex];
  if (p.bench.length === 0) {
    const winner = 1 - playerIndex;
    finishBattle(
      state,
      winner,
      winner === 0 ? '相手の場のバイタリアを全滅させた！' : '自分の場のバイタリアがいなくなった…',
      'no_bench'
    );
    return;
  }
  const isHumanPlayer = state.mode === 'pvp' || playerIndex === 0;
  if (isHumanPlayer && p.bench.length > 1) {
    state.phase = 'choose_active';
    state.chooseForPlayer = playerIndex;
  } else {
    let bestIdx = 0;
    p.bench.forEach((u, i) => {
      if (u.hp > p.bench[bestIdx].hp) bestIdx = i;
    });
    const [promoted] = p.bench.splice(bestIdx, 1);
    p.active = promoted;
    addLog(state, `⚔️ ${p.name}はベンチから《${getCardById(promoted.cardId).name}》をバトル場へ出した！`, playerIndex, 'summon');
    pushEvent(state, 'summon', { player: playerIndex, cardId: promoted.cardId, uid: promoted.uid, zone: 'active' });
  }
}

export function chooseNewActive(state, playerIndex, benchIndex) {
  state.lastEvents = [];
  if (state.phase !== 'choose_active' || state.chooseForPlayer !== playerIndex) {
    return { ok: false, error: '選出タイミングではありません' };
  }
  const p = state.players[playerIndex];
  if (!p.bench[benchIndex]) return { ok: false, error: 'ベンチバイタリアが見つかりません' };
  const [promoted] = p.bench.splice(benchIndex, 1);
  p.active = promoted;
  addLog(state, `⚔️ ${p.name}は《${getCardById(promoted.cardId).name}》をバトル場へ送り出した！`, playerIndex, 'summon');
  pushEvent(state, 'summon', { player: playerIndex, cardId: promoted.cardId, uid: promoted.uid, zone: 'active' });
  state.phase = 'main';
  state.chooseForPlayer = null;

  // 相打ち・反動自滅でもう片方もバトル場不在だった場合は先にそちらの選出を解決する
  if (!state.players[0].active) resolveMissingActive(state, 0);
  if (state.phase === 'main' && !state.players[1].active) resolveMissingActive(state, 1);
  if (state.phase !== 'main') return { ok: true };

  const pending = state.pendingAdvanceTurn;
  state.pendingAdvanceTurn = null;
  if (pending === 'switch_only') {
    advanceTurn(state, true);
  } else if (pending === 'full' || state.activePlayer !== playerIndex) {
    advanceTurn(state, false);
  }
  return { ok: true };
}

export function endTurn(state, playerIndex) {
  state.lastEvents = [];
  if (state.phase !== 'main' || state.activePlayer !== playerIndex) return { ok: false };
  addLog(state, `⏭ ${state.players[playerIndex].name}はターンを終了した。`, playerIndex, 'end');
  advanceTurn(state);
  return { ok: true };
}

function advanceTurn(state, skipEndStatusTicks = false) {
  if (state.phase === 'ended') return;

  if (!skipEndStatusTicks) {
    const endingIdx = state.activePlayer;
    const endingPlayer = state.players[endingIdx];
    if (endingPlayer.active) {
      const activeUnit = endingPlayer.active;
      const unitName = getCardById(activeUnit.cardId)?.name || 'バイタリア';
      if (hasStatus(activeUnit, 'sore')) {
        if (activeUnit.painless) {
          addLog(state, `✨ 無痛状態！${endingPlayer.name}の《${unitName}》は筋肉痛のダメージを無効化した！`, endingIdx, 'status');
          pushEvent(state, 'painless_block', { player: endingIdx, uid: activeUnit.uid });
        } else {
          activeUnit.hp = Math.max(0, activeUnit.hp - 10);
          addLog(state, `💢 筋肉痛の痛み！${endingPlayer.name}の《${unitName}》に 10 ダメージ！`, endingIdx, 'status');
          pushEvent(state, 'status_tick', { player: endingIdx, uid: activeUnit.uid, status: 'sore', amount: 10 });
          checkKnockouts(state);
          if (state.phase === 'choose_active') {
            // ターン終了時の筋肉痛で自滅→選出後に確実にターン交代する
            state.pendingAdvanceTurn = 'switch_only';
            return;
          }
          if (state.phase !== 'main') return;
        }
      }
      if (endingPlayer.active && hasStatus(endingPlayer.active, 'full')) {
        removeStatus(endingPlayer.active, 'full');
        addLog(state, `✨ ${endingPlayer.name}の《${unitName}》の満腹状態が解消された。`, endingIdx, 'status');
      }
    }
  }

  state.pendingAdvanceTurn = null;
  state.turn += 1;
  state.activePlayer = 1 - state.activePlayer;
  startTurnInternal(state, state.activePlayer, false);
}

function formatWinReasonForPerspective(reasonCode, didViewerWin, fallbackReason = '') {
  if (reasonCode === 'leader_hp_zero') {
    return didViewerWin ? '相手リーダーのHPを0にして勝利！' : '自分のリーダーHPが0になった…';
  }
  if (reasonCode === 'tie_ko') {
    return didViewerWin ? '相打ちの末、攻撃側のあなたが勝利！' : '相打ちの末、攻撃側の相手が勝利…';
  }
  if (reasonCode === 'no_bench') {
    return didViewerWin ? '相手の場のバイタリアを全滅させた！' : '自分の場のバイタリアがいなくなった…';
  }
  if (reasonCode === 'surrender') {
    return didViewerWin ? '相手が降参したため勝利！' : '降参しました…';
  }
  if (reasonCode === 'disconnect') {
    return didViewerWin ? '相手との通信が切れたため勝利！' : '通信が切断されました…';
  }
  return fallbackReason || (didViewerWin ? 'バトルに勝利しました！' : 'バトルに敗北しました…');
}

function finishBattle(state, winnerIndex, reason, reasonCode = 'generic') {
  state.phase = 'ended';
  state.winner = winnerIndex;
  state.winReasonCode = reasonCode;
  state.winReason = reason;
  addLog(state, `🎉 バトル終了：${state.players[winnerIndex].name}の勝利！`, 'system', 'system');
  pushEvent(state, 'battle_end', { winner: winnerIndex, reason, reasonCode });
}

/** PvP用の降参・切断決着処理 */
export function forfeitBattle(state, loserIndex, reasonCode = 'surrender') {
  state.lastEvents = [];
  if (state.phase === 'ended') return { ok: false };
  const winnerIndex = 1 - loserIndex;
  const loserName = state.players[loserIndex]?.name || 'プレイヤー';
  const reason = reasonCode === 'disconnect'
    ? `${loserName}との通信が切断された`
    : `${loserName}が降参した`;
  addLog(state, `🏳️ ${reason}`, loserIndex, 'system');
  finishBattle(state, winnerIndex, formatWinReasonForPerspective(reasonCode, winnerIndex === 0, reason), reasonCode);
  return { ok: true, winner: winnerIndex };
}

function maskUnitForHiddenSetup(unit) {
  if (!unit) return null;
  return {
    uid: unit.uid,
    cardId: '__facedown__',
    baseId: '__facedown__',
    hp: 0,
    maxHp: 0,
    energy: 0,
    summonedTurn: 0,
    shieldNext: 0,
    status: null,
    statuses: [],
    sleepLocked: false,
    selfSleepGuard: false,
    painless: false
  };
}

function clonePlayerForView(player, hideSecrets = false, hideSetupUnits = false) {
  const cloned = {
    ...player,
    buffs: { ...(player.buffs || {}) },
    discard: [...(player.discard || [])],
    hand: hideSecrets ? Array(player.hand.length).fill('__hidden__') : [...player.hand],
    deck: hideSecrets ? Array(player.deck.length).fill('__hidden__') : [...player.deck],
    active: player.active
      ? (hideSetupUnits
        ? maskUnitForHiddenSetup(player.active)
        : { ...player.active, statuses: [...getUnitStatuses(player.active)] })
      : null,
    bench: (player.bench || []).map((u) => (
      hideSetupUnits
        ? maskUnitForHiddenSetup(u)
        : { ...u, statuses: [...getUnitStatuses(u)] }
    ))
  };
  return cloned;
}

/**
 * ホストの正バトル状態から viewerIndex (0 or 1) 専用の視点＆秘密情報マスク済み状態を生成する。
 * 返却される状態では常に players[0] が自分、players[1] が相手になる。
 */
export function createPerspectiveState(state, viewerIndex = 0) {
  const flip = (idx) => (idx === 0 || idx === 1 ? (viewerIndex === 0 ? idx : 1 - idx) : idx);
  const selfIdx = viewerIndex;
  const oppIdx = 1 - viewerIndex;
  const isSetup = state.phase === 'setup';
  const mappedWinner = state.winner === null || state.winner === undefined ? null : flip(state.winner);

  const mappedLog = (state.log || []).map((entry) => {
    const mappedActor = (entry.actor === 0 || entry.actor === 1) ? flip(entry.actor) : entry.actor;
    let text = entry.text;
    // セットアップ中は相手がどのベースを置いたかログから漏れないように伏せる
    if (isSetup && entry.kind === 'summon' && entry.actor === oppIdx) {
      text = `🌱 ${state.players[oppIdx]?.name || '相手'}は初期バイタリアを伏せて配置した！`;
    }
    return { ...entry, actor: mappedActor, text };
  });

  return {
    mode: state.mode || 'pvp',
    turn: state.turn,
    firstPlayer: flip(state.firstPlayer),
    activePlayer: flip(state.activePlayer),
    phase: state.phase,
    setupReady: [
      Boolean(state.setupReady?.[selfIdx]),
      Boolean(state.setupReady?.[oppIdx])
    ],
    chooseForPlayer: state.chooseForPlayer === null || state.chooseForPlayer === undefined
      ? null
      : flip(state.chooseForPlayer),
    pendingAdvanceTurn: state.pendingAdvanceTurn,
    winner: mappedWinner,
    winReasonCode: state.winReasonCode || '',
    winReason: mappedWinner === null
      ? ''
      : formatWinReasonForPerspective(state.winReasonCode, mappedWinner === 0, state.winReason),
    players: [
      clonePlayerForView(state.players[selfIdx], false, false),
      clonePlayerForView(state.players[oppIdx], true, isSetup)
    ],
    log: mappedLog,
    lastEvents: []
  };
}

/** 演出イベント列を viewerIndex (0 or 1) 視点へ変換（セットアップ中の相手カードIDも伏せる） */
export function remapEventsForViewer(events, viewerIndex = 0, phase = 'main') {
  const flip = (idx) => (idx === 0 || idx === 1 ? (viewerIndex === 0 ? idx : 1 - idx) : idx);
  const idxKeys = ['player', 'attacker', 'targetPlayer', 'loser', 'scorer', 'firstPlayer', 'winner'];
  return (events || []).map((ev) => {
    const copy = { ...ev };
    for (const k of idxKeys) {
      if (copy[k] === 0 || copy[k] === 1) {
        copy[k] = flip(copy[k]);
      }
    }
    if (phase === 'setup' && copy.type === 'summon' && copy.player === 1) {
      copy.cardId = '__facedown__';
      copy.isCheat = false;
    }
    return copy;
  });
}
