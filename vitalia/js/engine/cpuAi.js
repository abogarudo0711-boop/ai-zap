/**
 * cpuAi.js
 * ソロステージ・バイタルダンジョン・プレイヤー側オート対戦 共通AI思考ロジック
 * - playerIndex (0: プレイヤー側オート / 1: CPU側) の両方に対応
 * - 新5属性コンセプト・複数状態異常・無痛状態・反動無効・2T技エネ割引・禁断5種に対応
 */
import { getCardById } from '../data/cards.js?v=77';
import {
  activateZone,
  attachEnergy,
  canPlayCard,
  canUseMove,
  canUseZone,
  endTurn,
  estimateMoveDamage,
  getEffectiveMoveCost,
  hasAnyStatus,
  playHandCard,
  useMove
} from './battleEngine.js?v=77';

export function executeNextAiStep(state, playerIndex = 1, skill = 'normal') {
  if (state.phase !== 'main' || state.activePlayer !== playerIndex) {
    return { done: true };
  }
  const me = state.players[playerIndex];
  const opp = state.players[1 - playerIndex];

  // 1. 進化できるカードがあれば最優先でビルドアップ！
  for (let i = 0; i < me.hand.length; i++) {
    const card = getCardById(me.hand[i]);
    if (card?.type === 'unit' && card.stage === 'stage1') {
      const check = canPlayCard(state, playerIndex, i);
      if (check.ok) {
        const activeTarget = check.targets.find((t) => t.zone === 'active') || check.targets[0];
        playHandCard(state, playerIndex, i, activeTarget.uid);
        return { done: false, action: 'evolve' };
      }
    }
  }

  // 2. ベンチに余裕があればたねユニットを展開
  if (me.bench.length < 3) {
    for (let i = 0; i < me.hand.length; i++) {
      const card = getCardById(me.hand[i]);
      if (card?.type === 'unit' && card.stage === 'basic') {
        const check = canPlayCard(state, playerIndex, i);
        if (check.ok) {
          playHandCard(state, playerIndex, i);
          return { done: false, action: 'summon' };
        }
      }
    }
  }

  const shouldUseZoneNow = () => {
    if (!canUseZone(state, playerIndex)) return false;
    if (skill === 'easy' && state.turn < 5) return false;
    const ld = getCardById(me.leaderId);
    const ze = ld?.zoneEffect || {};
    // 攻撃不可の先攻1Tに純粋な攻撃バフ・技エネ割引だけ無駄撃ちしない
    if (state.turn === 1 && !ze.draw && !ze.healAll && !ze.directEnemyDamage) return false;
    // ハナの回復ZONEは味方が誰も傷ついておらず状態異常もないときは温存
    if (ze.healAll && !ze.directEnemyDamage && !ze.draw && !ze.damageBuff && !ze.moveCostDiscount) {
      const units = [me.active, ...me.bench].filter(Boolean);
      const anyNeeds = units.some((u) => u.hp <= u.maxHp - 15 || hasAnyStatus(u));
      if (!anyNeeds) return false;
    }
    return true;
  };

  // 3. ZONE覚醒（技エネ割引のレンや、自異常付与のクロ、ドロー付きのソラは攻撃・サポート前に切ると強力！）
  if (shouldUseZoneNow()) {
    const ld = getCardById(me.leaderId);
    const earlyZone = Boolean(ld?.zoneEffect?.moveCostDiscount || ld?.zoneEffect?.selfStatuses || ld?.zoneEffect?.draw);
    if (earlyZone) {
      activateZone(state, playerIndex);
      return { done: false, action: 'zone' };
    }
  }

  // 4. サポート・ギアの活用（easyは少し控えめ、normal/hardは積極的）
  const spellChance = skill === 'easy' ? 0.55 : 1.0;
  if (Math.random() <= spellChance) {
    const activeCard = me.active ? getCardById(me.active.cardId) : null;
    const activeHasRecoilMove = Boolean(activeCard?.moves?.some((m) => m.selfDamage > 0));
    const hasGaugeCostUnit = (pl) => [pl.active, ...pl.bench].filter(Boolean).some((u) => {
      const c = getCardById(u.cardId);
      return Boolean(c?.moves?.some((m) => m.gaugeCost > 0));
    });
    const myLeader = getCardById(me.leaderId);
    const oppLeader = getCardById(opp.leaderId);
    const myNeedsGauge = (typeof myLeader?.zoneCost === 'number' ? myLeader.zoneCost : 6) > 0 || hasGaugeCostUnit(me);
    const oppNeedsGauge = (typeof oppLeader?.zoneCost === 'number' ? oppLeader.zoneCost : 6) > 0 || hasGaugeCostUnit(opp);

    for (let i = 0; i < me.hand.length; i++) {
      const card = getCardById(me.hand[i]);
      if (card && (card.type === 'support' || card.type === 'gear')) {
        const eff = card.effect || {};
        // バトル場回復系は傷ついていない時は温存（normal/hard／ベンチ回復付きはベンチが傷ついていれば使用可）
        if (skill !== 'easy' && (eff.healActive || eff.healActiveHalf) && !eff.energyActive && !eff.energyActiveCoinFlip && me.active) {
          const threshold = eff.healActiveHalf ? me.active.maxHp * 0.65 : me.active.maxHp - 10;
          const benchInjured = eff.healBenchOne && me.bench.some((u) => u.hp < u.maxHp - 10);
          if (me.active.hp > threshold && !hasAnyStatus(me.active) && !benchInjured) continue;
        }
        // 遮光アイマスク（自己眠気）はHPが半分以下の時だけ使用（✨無痛中ならワザ不可にならないので回復目的で早めに使用可）
        if (eff.selfStatus === 'sleepy' && me.active) {
          const threshold = me.active.painless ? me.active.maxHp - 20 : me.active.maxHp * 0.5;
          if (me.active.hp > threshold) continue;
        }
        // パワーグリップ（反動無効）は反動ワザ持ちのバトル場＆攻撃可能ターンのみ使用
        if (eff.nullifyRecoil && (state.turn === 1 || me.nullifyRecoil || !activeHasRecoilMove)) {
          continue;
        }
        // 可変式ダンベル（被ダメ-20＆自己筋肉痛）は既に同等以上のシールドがあるか、HP10以下（無痛なし）で自滅するなら温存
        if (eff.shieldActiveNext && me.active) {
          if ((me.active.shieldNext || 0) >= eff.shieldActiveNext) continue;
          if (eff.selfStatus === 'sore' && !me.active.painless && me.active.hp <= 10) continue;
        }
        // ベンチ全体回復は傷ついたベンチがいる時だけ使用
        if (eff.healBenchAll && !me.bench.some((u) => u.hp < u.maxHp - 10)) {
          continue;
        }
        // 相手ZONE削りは相手ゲージ0または既に不要なら温存（ドロー付きでもゲージ0の時は優先度低め）
        if (eff.drainEnemyGauge && (opp.vitalGauge <= 0 || !oppNeedsGauge)) {
          continue;
        }
        // 自分ZONEチャージは満タン時・またはZONE使用済み（gaugeCost持ち不在）なら温存
        if (eff.addGauge && !eff.searchBasic && !eff.healActive && !eff.freeRetreat) {
          const ld = getCardById(me.leaderId);
          const maxZ = typeof ld?.zoneCost === 'number' ? ld.zoneCost : 8;
          if (maxZ <= 0 || me.vitalGauge >= maxZ || !myNeedsGauge) continue;
        }
        // にげる0＋ZONE+1ギアは、すでに満タン・不要なら温存
        if (eff.freeRetreat && eff.addGauge && !eff.healAll) {
          const ld = getCardById(me.leaderId);
          const maxZ = typeof ld?.zoneCost === 'number' ? ld.zoneCost : 8;
          if (me.vitalGauge >= maxZ || !myNeedsGauge) continue;
        }
        // 強制スイッチ単体カードは先攻1T（攻撃不可ターン）には温存
        if (state.turn === 1 && eff.forceSwitchEnemy && !eff.directEnemyDamage) {
          continue;
        }
        // 手札マリガンは手札4枚以上なら温存
        if (eff.mulliganDraw && me.hand.length >= 4) {
          continue;
        }
        // 自傷サポートは自分が倒れるなら避ける
        if (eff.selfDamage && me.active && eff.selfDamage >= me.active.hp) {
          continue;
        }
        // ダメージバフ系は先攻1T（攻撃不可ターン）には温存
        if (state.turn === 1 && (eff.damageBuff || eff.elementDamageBuff) && !eff.healActive && !eff.draw && !eff.energyActive && !eff.energyActiveCoinFlip) {
          continue;
        }

        const check = canPlayCard(state, playerIndex, i);
        if (check.ok) {
          let targetUid = null;
          if ((eff.forceSwitchEnemy || eff.forceSwitchEnemyOptional) && check.enemyBenchTargets?.length) {
            // リーダーHP制：倒しやすく、倒したときのリーダー直撃（基礎HP）が大きい相手ベンチを優先
            const bestTarget = [...opp.bench].sort((a, b) => {
              const aBase = getCardById(a.cardId)?.hp ?? a.maxHp;
              const bBase = getCardById(b.cardId)?.hp ?? b.maxHp;
              return (a.hp - aBase * 0.35) - (b.hp - bBase * 0.35);
            })[0];
            targetUid = bestTarget?.uid || null;
          }
          playHandCard(state, playerIndex, i, targetUid);
          return { done: false, action: 'spell' };
        }
      }
    }
  }

  // 5. エネルギー付与（バトル場優先、既に最大ワザ分あるならベンチのエース候補へ）
  if (me.energyAvailable && me.active) {
    const activeCard = getCardById(me.active.cardId);
    const maxCost = Math.max(...(activeCard?.moves || [{ cost: 1 }]).map((m) => getEffectiveMoveCost(me, m)));
    let targetUid = me.active.uid;
    if (me.active.energy >= maxCost && me.bench.length > 0) {
      const benchScore = (u) => {
        const c = getCardById(u.cardId);
        const uMaxCost = Math.max(...(c?.moves || [{ cost: 1 }]).map((m) => getEffectiveMoveCost(me, m)));
        const hasBuildInHand = skill === 'hard' && me.hand.some((hid) => {
          const hc = getCardById(hid);
          return hc?.type === 'unit' && hc.stage === 'stage1' && hc.evolvesFrom === u.baseId;
        });
        const needsEnergy = u.energy < uMaxCost ? 40 : 0;
        return (c?.isEx ? 120 : 0) + (hasBuildInHand ? 90 : 0) + needsEnergy + u.maxHp * 0.4;
      };
      const bestBench = [...me.bench].sort((a, b) => benchScore(b) - benchScore(a))[0];
      targetUid = bestBench.uid;
    }
    attachEnergy(state, playerIndex, targetUid);
    return { done: false, action: 'energy' };
  }

  // 6. 残りのZONE覚醒が使えるなら発動！
  if (shouldUseZoneNow()) {
    activateZone(state, playerIndex);
    return { done: false, action: 'zone' };
  }

  // 7. 撃てるワザの中から最もダメージ＆効果スコアが高いワザを使用！
  if (me.active && opp.active) {
    const card = getCardById(me.active.cardId);
    const moves = card?.moves || [];
    let bestIdx = -1;
    let bestScore = -1;
    for (let i = 0; i < moves.length; i++) {
      const chk = canUseMove(state, playerIndex, i);
      if (!chk.ok) continue;
      const m = moves[i];
      const est = estimateMoveDamage(state, playerIndex, m);
      const estDmg = Math.max(0, est.total - (opp.active.shieldNext || 0));
      const effectiveSelfDmg = me.nullifyRecoil ? 0 : (m.selfDamage || 0);
      const oppBaseHp = getCardById(opp.active.cardId)?.hp ?? opp.active.maxHp;
      const meBaseHp = getCardById(me.active.cardId)?.hp ?? me.active.maxHp;
      const canKo = estDmg >= opp.active.hp;
      const isLethal = canKo && oppBaseHp >= opp.leaderHp;
      // 自傷で自分が倒れるワザはリーサルにならない限り避ける（特に自分のリーダーHPが0になる自爆敗北は厳禁）
      if (effectiveSelfDmg >= me.active.hp && !isLethal) {
        if (meBaseHp >= me.leaderHp) continue;
        if (skill === 'hard' && !canKo) continue;
      }
      const koScore = isLethal ? 320 : (canKo ? Math.max(80, oppBaseHp * 0.9) : 0);
      const score =
        estDmg +
        koScore +
        (m.coinFlipBonus ? m.coinFlipBonus * 0.5 : 0) +
        (m.healSelf || 0) * 0.5 +
        (m.healAll || 0) * 0.7 +
        (m.healBench || 0) * 0.4 +
        (m.benchDamage || 0) * 0.65 +
        (m.benchDamageAll || 0) * Math.max(1, opp.bench.length) * 0.65 +
        (m.addEnergySelf || 0) * 20 +
        (m.addEnergyBench && me.bench.length > 0 ? m.addEnergyBench * 18 : 0) +
        (m.removeEnemyEnergy || 0) * 22 +
        (m.removeEnemyEnergyCoinFlip && opp.active.energy > 0 ? m.removeEnemyEnergyCoinFlip * 12 : 0) +
        (m.grantPainless && !me.active.painless ? 20 : 0) +
        (m.inflictStatus ? 15 : 0) -
        effectiveSelfDmg * 0.35;
      if (score > bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }
    if (bestIdx >= 0) {
      useMove(state, playerIndex, bestIdx);
      return { done: true, action: 'attack' };
    }
  }

  // 8. 攻撃できなければターン終了
  endTurn(state, playerIndex);
  return { done: true, action: 'end' };
}

/** 既存CPU対戦用の互換ラッパー（playerIndex = 1） */
export function executeNextCpuStep(state, skill = 'normal') {
  return executeNextAiStep(state, 1, skill);
}
