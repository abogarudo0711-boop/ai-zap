/**
 * collectionView.js
 * - 図鑑を「🃏 バトルカード図鑑」と「👑 リーダー図鑑」に明確分離
 * - 3D拡大プレビュー・全カード対応ホログラム加工解放＆プレビュー・フルアート鑑賞トグル・交換ptクラフト対応
 * - デッキビルダーのリーダー選択も本物のリーダーイラストカード表示へ刷新
 */
import {
  CARDS,
  ELEMENTS,
  RARITIES,
  WEAKNESS_BONUS,
  countForbiddenCards,
  getCardById,
  getCardDeckLimit,
  getCardVisualMeta,
  getWeaknessElement,
  isForbiddenCard,
  validateDeckCards
} from '../data/cards.js?v=77';
import {
  BUDDY_ELEMENT_DECK_PRESETS,
  HOLO_UNLOCK_COST,
  HOLO_UNLOCK_REQ,
  PREMIER_UNLOCK_COST,
  PREMIER_UNLOCK_REQ,
  addCardToCollection,
  applyBuddyElementDecks,
  ensureDeckSlots,
  getActiveDeck,
  getFlairTier,
  getUnlockedFlairTier,
  saveGameState,
  setActiveDeckId,
  setEquippedFlairTier
} from '../storage/gameStorage.js?v=77';
import { renderCardElement } from './cardRenderer.js?v=77';
import { SFX } from './sound.js';
import { buildTypeMiniStripHtml, openTypeChartModal } from './typeChartModal.js?v=77';

function getCategoryLabel(card) {
  if (card.type === 'leader') return '👑 リーダーカード';
  if (card.type === 'support') return '📣 サポートカード（1ターン1枚）';
  if (card.type === 'gear') return '🔧 ギア道具カード（何度でも使用可）';
  if (card.stage === 'stage1') {
    const pre = getCardById(card.evolvesFrom);
    return card.isEx
      ? `✦ APEXビルドバイタリア（${pre ? pre.name : 'ベース'}からビルド）`
      : `⬆ ビルドバイタリア（${pre ? pre.name : 'ベース'}からビルド）`;
  }
  return card.isEx
    ? '✦ APEXベースバイタリア（そのまま場に出せる）'
    : '🌱 ベースバイタリア（そのまま場に出せる）';
}

function getEquippedFlairLabel(tier) {
  if (tier >= 2) return '💎 プレミア虹色';
  if (tier === 1) return '🌈 ホロ加工';
  return '⬜ 加工なし（OFF）';
}

function buildFlairEquipSelectorHtml(unlockedTier, equippedTier) {
  if (unlockedTier <= 0) return '';
  return `
    <div class="flair-equip-box" data-flair-equip-box>
      <div class="flair-equip-head">
        <span>🎨 加工の見た目切替</span>
        <small>解放済みはいつでも無料でON/OFF可能</small>
      </div>
      <div class="flair-equip-btns">
        <button type="button" class="flair-equip-btn ${equippedTier === 0 ? 'active' : ''}" data-equip-tier="0">⬜ 加工なし (OFF)</button>
        <button type="button" class="flair-equip-btn is-holo ${equippedTier === 1 ? 'active' : ''}" data-equip-tier="1">🌈 ホロ加工</button>
        ${unlockedTier >= 2 ? `<button type="button" class="flair-equip-btn is-premier ${equippedTier === 2 ? 'active' : ''}" data-equip-tier="2">💎 プレミア虹</button>` : ''}
      </div>
    </div>
  `;
}

export function openCardDetailModal(card, gameState, onUpdated) {
  const owned = gameState.collection[card.id] || 0;
  const rar = RARITIES[card.rarity] || RARITIES.C;
  const el = getCardVisualMeta(card);
  const weakEl = card.type === 'unit' ? getWeaknessElement(card.element) : null;
  const unlockedTier = getUnlockedFlairTier(gameState, card.id);
  let equippedTier = getFlairTier(gameState, card.id);
  const canUnlockHolo = unlockedTier === 0 && owned >= HOLO_UNLOCK_REQ;
  const canUnlockPremier = unlockedTier === 1 && owned >= PREMIER_UNLOCK_REQ;
  const canCraft = gameState.packDust >= rar.craftCost;
  const isFullArtCard = card.art?.frameStyle === 'fullart' || card.art?.frameStyle === 'crown' || card.art?.frameStyle === 'ex' || card.type === 'leader';

  const modal = document.createElement('div');
  modal.className = 'detail-modal';
  modal.innerHTML = `
    <div class="detail-dialog">
      <button class="detail-close" id="detailCloseBtn">✕</button>
      <div class="detail-card-stage" id="detailCardStage"></div>
      <div class="detail-view-toggles">
        ${isFullArtCard ? `<button class="detail-toggle-chip" id="toggleArtOnlyBtn">🖼️ イラスト全面鑑賞</button>` : ''}
        ${owned > 0 && unlockedTier < 2 ? `<button class="detail-toggle-chip" id="toggleFlairPreviewBtn">✨ 未解放の加工をプレビュー</button>` : ''}
      </div>
      <div class="detail-tilt-hint">✨ カードをドラッグ／カーソル移動すると3D傾き＆虹色が輝きます</div>
      <div class="detail-info">
        <div class="detail-kind-banner">${getCategoryLabel(card)}</div>
        <div class="detail-meta-row">
          <span class="detail-pill" style="background:${el.color}22;color:${el.badge};border-color:${el.color}55">${el.icon} ${el.name}</span>
          ${card.type === 'leader' ? `<span class="detail-pill" style="background:rgba(250,204,21,0.18);color:#FEF08A;border-color:rgba(250,204,21,0.5)">👑 リーダーHP：${card.leaderHp ?? 280}</span>` : ''}
          ${isForbiddenCard(card) ? `<span class="detail-pill" style="background:rgba(126,34,206,0.28);color:#FEF08A;border-color:rgba(253,224,71,0.6)">🚫 禁断シリーズ（全種あわせてデッキ1枚）</span>` : ''}
          ${weakEl ? `<span class="detail-pill" style="color:#FCA5A5;border-color:rgba(248,113,113,0.45)">弱点：${weakEl.icon}${weakEl.name} +${WEAKNESS_BONUS}</span>` : ''}
          <span class="detail-pill" style="color:${rar.color}">${rar.symbol} ${rar.label}</span>
          <span class="detail-pill">所持：${owned}枚</span>
        </div>
        ${card.flavor ? `<p class="detail-flavor">${card.flavor}</p>` : ''}
        ${card.type === 'unit' ? `
          <div class="detail-moves-list">
            ${(card.moves || []).map((m) => `
              <div class="detail-move-box">
                <div class="dm-top"><span>${'⚡'.repeat(m.cost)} <strong>${m.name}</strong></span><strong style="color:#FBBF24">${m.damage}</strong></div>
                <div class="dm-desc">${m.desc || ''}</div>
              </div>
            `).join('')}
          </div>
        ` : card.type === 'leader' ? `
          <div class="detail-move-box">
            <div class="dm-top"><strong style="color:${card.isPassiveLeader || card.zoneCost === 0 ? '#5EEAD4' : '#FDE047'}">${card.isPassiveLeader || card.zoneCost === 0 ? '⚡ 常時特性' : '🌟 ZONE覚醒'}：${card.zoneName}</strong><span>${card.isPassiveLeader || card.zoneCost === 0 ? '常時発動（ZONE溜めなし）' : `ゲージ ${card.zoneCost ?? 6}（何回でも可・1T1回）`}</span></div>
            <div class="dm-desc">${card.zoneDesc}</div>
          </div>
        ` : `
          <div class="detail-move-box">
            <div class="dm-top"><strong>効果</strong></div>
            <div class="dm-desc">${card.desc}</div>
          </div>
        `}
        ${buildFlairEquipSelectorHtml(unlockedTier, equippedTier)}
        <div class="detail-actions">
          ${unlockedTier >= 2
            ? `<div class="flair-done-badge is-premier" id="detailFlairStatusBadge">💎 プレミア虹色加工 解放済み（表示：${getEquippedFlairLabel(equippedTier)}）</div>`
            : unlockedTier === 1
              ? `
                <div class="flair-done-badge" id="detailFlairStatusBadge">🌈 ホログラム加工 解放済み（表示：${getEquippedFlairLabel(equippedTier)}）</div>
                ${canUnlockPremier
                  ? `<button class="btn-premier" id="unlockPremierBtn">💎 ダブり${PREMIER_UNLOCK_COST}枚でプレミア虹色加工へアップグレード！（${PREMIER_UNLOCK_REQ}枚〜）</button>`
                  : `<button class="btn-secondary" disabled>💎 プレミア虹色加工（${PREMIER_UNLOCK_REQ}枚以上で${PREMIER_UNLOCK_COST}枚消費：現在 ${owned}/${PREMIER_UNLOCK_REQ}枚）</button>`}
              `
              : canUnlockHolo
                ? `<button class="btn-gold" id="unlockFlairBtn">🌈 ダブり${HOLO_UNLOCK_COST}枚でホログラム加工を解放（${HOLO_UNLOCK_REQ}枚〜）</button>`
                : `<button class="btn-secondary" disabled>🌈 ホログラム加工（${HOLO_UNLOCK_REQ}枚以上で${HOLO_UNLOCK_COST}枚消費：現在 ${owned}/${HOLO_UNLOCK_REQ}枚）</button>`}
          <button class="btn-secondary" id="craftCardBtn" ${!canCraft ? 'disabled' : ''}>
            ✨ 交換ptで入手（${rar.craftCost} pt / 所持 ${gameState.packDust}）
          </button>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(modal);

  const stage = modal.querySelector('#detailCardStage');
  const cardEl = renderCardElement(card, {
    size: 'lg',
    locked: owned === 0,
    tilt: gameState.settings.tiltEnabled,
    flairTier: equippedTier
  });
  stage.appendChild(cardEl);

  const applyCardVisualTier = (tier) => {
    cardEl.classList.toggle('has-flair', tier === 1);
    cardEl.classList.toggle('has-premier', tier >= 2);
  };

  modal.querySelector('#toggleArtOnlyBtn')?.addEventListener('click', (e) => {
    SFX.tap();
    const active = cardEl.classList.toggle('is-art-only');
    e.currentTarget.classList.toggle('active', active);
    e.currentTarget.textContent = active ? '🖼️ 文字を表示に戻す' : '🖼️ イラスト全面鑑賞';
  });

  let previewTier = equippedTier;
  const previewBtn = modal.querySelector('#toggleFlairPreviewBtn');
  previewBtn?.addEventListener('click', (e) => {
    SFX.tap();
    previewTier = previewTier >= 2 ? equippedTier : Math.max(unlockedTier + 1, previewTier + 1);
    if (previewTier > 2) previewTier = equippedTier;
    applyCardVisualTier(previewTier);
    const isPreviewing = previewTier !== equippedTier;
    e.currentTarget.classList.toggle('active', isPreviewing);
    e.currentTarget.textContent = isPreviewing
      ? (previewTier === 2 ? '💎 プレビュー中：プレミア虹色' : '🌈 プレビュー中：ホロ加工')
      : '✨ 未解放の加工をプレビュー';
  });

  modal.querySelectorAll('[data-equip-tier]').forEach((btn) => {
    btn.addEventListener('click', () => {
      SFX.tap();
      const targetTier = Number(btn.dataset.equipTier);
      equippedTier = setEquippedFlairTier(gameState, card.id, targetTier);
      previewTier = equippedTier;
      applyCardVisualTier(equippedTier);
      if (previewBtn) {
        previewBtn.classList.remove('active');
        previewBtn.textContent = '✨ 未解放の加工をプレビュー';
      }
      modal.querySelectorAll('[data-equip-tier]').forEach((b) => {
        b.classList.toggle('active', Number(b.dataset.equipTier) === equippedTier);
      });
      const badge = modal.querySelector('#detailFlairStatusBadge');
      if (badge) {
        badge.textContent = unlockedTier >= 2
          ? `💎 プレミア虹色加工 解放済み（表示：${getEquippedFlairLabel(equippedTier)}）`
          : `🌈 ホログラム加工 解放済み（表示：${getEquippedFlairLabel(equippedTier)}）`;
      }
      onUpdated?.();
    });
  });

  const close = () => modal.remove();
  modal.querySelector('#detailCloseBtn').addEventListener('click', close);
  modal.addEventListener('click', (e) => { if (e.target === modal) close(); });

  modal.querySelector('#unlockFlairBtn')?.addEventListener('click', () => {
    if ((gameState.collection[card.id] || 0) < HOLO_UNLOCK_REQ || getUnlockedFlairTier(gameState, card.id) >= 1) return;
    gameState.collection[card.id] -= HOLO_UNLOCK_COST;
    gameState.flairs[card.id] = 1;
    setEquippedFlairTier(gameState, card.id, 1);
    SFX.rareReveal(5);
    close();
    onUpdated?.();
    openCardDetailModal(card, gameState, onUpdated);
  });

  modal.querySelector('#unlockPremierBtn')?.addEventListener('click', () => {
    if ((gameState.collection[card.id] || 0) < PREMIER_UNLOCK_REQ || getUnlockedFlairTier(gameState, card.id) !== 1) return;
    gameState.collection[card.id] -= PREMIER_UNLOCK_COST;
    gameState.flairs[card.id] = 2;
    setEquippedFlairTier(gameState, card.id, 2);
    SFX.rareReveal(6);
    close();
    onUpdated?.();
    openCardDetailModal(card, gameState, onUpdated);
  });

  modal.querySelector('#craftCardBtn')?.addEventListener('click', () => {
    if (gameState.packDust < rar.craftCost) return;
    gameState.packDust -= rar.craftCost;
    addCardToCollection(gameState, card.id, 1);
    saveGameState(gameState);
    SFX.rareReveal(rar.rank);
    close();
    onUpdated?.();
    openCardDetailModal(card, gameState, onUpdated);
  });
}

/**
 * 条件を満たしている一括加工対象カードを収集する
 * - mode: 'all'（2段階連続昇格含む最大まで）| 'holo'（第1段階🌈ホロのみ）| 'premier'（第2段階💎プレミアのみ）
 */
function collectBatchFlairPlan(gameState, mode = 'all') {
  const plan = [];
  for (const card of CARDS) {
    const owned = gameState.collection[card.id] || 0;
    const curTier = getUnlockedFlairTier(gameState, card.id);
    if (curTier >= 2 || owned < HOLO_UNLOCK_REQ) continue;

    let nextTier = curTier;
    let remain = owned;
    let cost = 0;

    if (curTier === 0 && remain >= HOLO_UNLOCK_REQ && (mode === 'all' || mode === 'holo')) {
      remain -= HOLO_UNLOCK_COST;
      cost += HOLO_UNLOCK_COST;
      nextTier = 1;
    }
    if (nextTier === 1 && remain >= PREMIER_UNLOCK_REQ && (mode === 'all' || mode === 'premier')) {
      remain -= PREMIER_UNLOCK_COST;
      cost += PREMIER_UNLOCK_COST;
      nextTier = 2;
    }

    if (nextTier > curTier) {
      plan.push({
        card,
        fromTier: curTier,
        toTier: nextTier,
        owned,
        cost,
        remain
      });
    }
  }
  return plan;
}

function openBatchFlairModal(gameState, onDone) {
  const allPlan = collectBatchFlairPlan(gameState, 'all');
  if (allPlan.length === 0) return;

  const holoOnlyPlan = collectBatchFlairPlan(gameState, 'holo');
  const premierOnlyPlan = collectBatchFlairPlan(gameState, 'premier');
  const totalCostAll = allPlan.reduce((acc, x) => acc + x.cost, 0);
  const toPremierCount = allPlan.filter((x) => x.toTier === 2).length;
  const toHoloCount = allPlan.filter((x) => x.toTier === 1).length;

  const tierLabel = (t) => (t >= 2 ? '💎プレミア' : t === 1 ? '🌈ホロ' : '通常');

  const modal = document.createElement('div');
  modal.className = 'detail-modal';
  modal.innerHTML = `
    <div class="detail-dialog">
      <button class="detail-close" id="batchFlairCloseX">✕</button>
      <h3 class="section-title" style="margin-bottom:2px;">✨ 条件達成カードの一括加工</h3>
      <div class="section-sub">ダブり枚数を消費してまとめて加工します（手元に最低2〜5枚残るためデッキは安全です）</div>
      <div class="batch-flair-summary">
        <span>対象：<strong>${allPlan.length} 種</strong></span>
        ${toHoloCount > 0 ? `<span class="bfs-chip is-holo">🌈ホロ ${toHoloCount}種</span>` : ''}
        ${toPremierCount > 0 ? `<span class="bfs-chip is-premier">💎プレミア ${toPremierCount}種</span>` : ''}
        <span>消費計：<strong>${totalCostAll} 枚</strong></span>
      </div>
      <div class="batch-flair-list">
        ${allPlan.map((item) => {
          const rar = RARITIES[item.card.rarity] || RARITIES.C;
          return `
            <div class="batch-flair-row">
              <div class="bfr-main">
                <span class="bfr-rar" style="color:${rar.color}">${rar.symbol}</span>
                <span class="bfr-name">${item.card.name}</span>
              </div>
              <div class="bfr-meta">
                <span class="bfr-step ${item.toTier >= 2 ? 'is-premier' : 'is-holo'}">${tierLabel(item.fromTier)} → ${tierLabel(item.toTier)}</span>
                <span class="bfr-qty">${item.owned}枚 → <strong>${item.remain}枚</strong>(-${item.cost})</span>
              </div>
            </div>
          `;
        }).join('')}
      </div>
      <div class="detail-actions">
        <button class="btn-premier" id="execBatchAllBtn">
          ✨ すべてまとめて一括加工する！（${allPlan.length}種 / -${totalCostAll}枚）
        </button>
        ${holoOnlyPlan.length > 0 && holoOnlyPlan.length < allPlan.length ? `
          <button class="btn-gold" id="execBatchHoloBtn">
            🌈 ホロ加工（第1段階）のみ一括（${holoOnlyPlan.length}種 / -${holoOnlyPlan.reduce((a, x) => a + x.cost, 0)}枚）
          </button>
        ` : ''}
        ${premierOnlyPlan.length > 0 && premierOnlyPlan.length < allPlan.length ? `
          <button class="btn-primary" id="execBatchPremierBtn">
            💎 プレミア虹ホロのみ一括（${premierOnlyPlan.length}種 / -${premierOnlyPlan.reduce((a, x) => a + x.cost, 0)}枚）
          </button>
        ` : ''}
        <button class="btn-secondary" id="batchFlairCancelBtn">キャンセル</button>
      </div>
    </div>
  `;
  document.body.appendChild(modal);

  const close = () => modal.remove();
  modal.querySelector('#batchFlairCloseX').addEventListener('click', close);
  modal.querySelector('#batchFlairCancelBtn').addEventListener('click', close);
  modal.addEventListener('click', (e) => { if (e.target === modal) close(); });

  const executePlan = (mode) => {
    const plan = collectBatchFlairPlan(gameState, mode);
    if (plan.length === 0) {
      close();
      return;
    }
    let holoDone = 0;
    let premierDone = 0;
    for (const item of plan) {
      gameState.collection[item.card.id] -= item.cost;
      gameState.flairs[item.card.id] = item.toTier;
      if (!gameState.flairPrefs || typeof gameState.flairPrefs !== 'object') {
        gameState.flairPrefs = {};
      }
      gameState.flairPrefs[item.card.id] = item.toTier;
      if (item.toTier >= 2) premierDone += 1;
      else holoDone += 1;
    }
    saveGameState(gameState);
    SFX.rareReveal(premierDone > 0 ? 6 : 5);
    close();

    document.querySelector('.toast-global')?.remove();
    const toast = document.createElement('div');
    toast.className = 'toast-global';
    const parts = [];
    if (holoDone > 0) parts.push(`🌈ホロ ${holoDone}種`);
    if (premierDone > 0) parts.push(`💎プレミア ${premierDone}種`);
    toast.textContent = `✨ 一括加工完了！（${parts.join(' ／ ')}）`;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 2600);

    onDone?.();
  };

  modal.querySelector('#execBatchAllBtn')?.addEventListener('click', () => executePlan('all'));
  modal.querySelector('#execBatchHoloBtn')?.addEventListener('click', () => executePlan('holo'));
  modal.querySelector('#execBatchPremierBtn')?.addEventListener('click', () => executePlan('premier'));
}

export function renderCollectionTab(container, gameState, filterState, onStateChanged) {
  if (!filterState.book) filterState.book = 'battle'; // 'battle' | 'leader'
  if (!filterState.kind) filterState.kind = 'all';    // 'all' | 'basic' | 'stage1' | 'support' | 'gear'

  const leaderCards = CARDS.filter((c) => c.type === 'leader');
  const battleCards = CARDS.filter((c) => c.type !== 'leader');
  const isLeaderBook = filterState.book === 'leader';

  const targetPool = isLeaderBook ? leaderCards : battleCards;
  const ownedLeaderCount = leaderCards.filter((c) => (gameState.collection[c.id] || 0) > 0).length;
  const ownedBattleCount = battleCards.filter((c) => (gameState.collection[c.id] || 0) > 0).length;
  const uniqueOwned = isLeaderBook ? ownedLeaderCount : ownedBattleCount;
  const pct = Math.round((uniqueOwned / targetPool.length) * 100);

  const filtered = targetPool.filter((c) => {
    if (!isLeaderBook) {
      if (filterState.kind === 'basic' && !(c.type === 'unit' && c.stage === 'basic')) return false;
      if (filterState.kind === 'stage1' && !(c.type === 'unit' && c.stage === 'stage1')) return false;
      if (filterState.kind === 'support' && c.type !== 'support') return false;
      if (filterState.kind === 'gear' && c.type !== 'gear') return false;
    }
    if (filterState.element !== 'all' && c.element !== filterState.element) return false;
    if (filterState.onlyOwned && !(gameState.collection[c.id] > 0)) return false;
    return true;
  });

  const batchPlan = collectBatchFlairPlan(gameState, 'all');
  const batchHoloCount = batchPlan.filter((x) => x.toTier === 1).length;
  const batchPremierCount = batchPlan.filter((x) => x.toTier >= 2).length;
  const batchSummaryParts = [];
  if (batchHoloCount > 0) batchSummaryParts.push(`🌈ホロ ${batchHoloCount}種`);
  if (batchPremierCount > 0) batchSummaryParts.push(`💎プレミア ${batchPremierCount}種`);

  container.innerHTML = `
    <div class="book-switch-bar">
      <button class="book-switch-btn ${!isLeaderBook ? 'active' : ''}" data-book="battle">
        🃏 バトルカード図鑑 <small>${ownedBattleCount}/${battleCards.length}</small>
      </button>
      <button class="book-switch-btn is-leader-tab ${isLeaderBook ? 'active' : ''}" data-book="leader">
        👑 リーダー図鑑 <small>${ownedLeaderCount}/${leaderCards.length}</small>
      </button>
    </div>

    <div class="section-header-card">
      <div>
        <h2 class="section-title">${isLeaderBook ? '👑 リーダー図鑑' : '📖 バトルカード図鑑'}</h2>
        <div class="section-sub">コンプリート率 ${uniqueOwned} / ${targetPool.length} 種（${pct}%）</div>
      </div>
      <div class="dust-pill">✨ 交換pt: ${gameState.packDust}</div>
    </div>
    <div class="progress-bar-wrap"><div class="progress-bar-fill" style="width:${pct}%"></div></div>

    <div class="batch-flair-bar">
      <button class="batch-flair-trigger ${batchPlan.length > 0 ? 'is-ready' : ''}" id="openBatchFlairBtn" ${batchPlan.length === 0 ? 'disabled' : ''}>
        ${batchPlan.length > 0
          ? `✨ 条件達成カードを一括加工！（計 ${batchPlan.length} 種：${batchSummaryParts.join(' ／ ')}）`
          : '✨ 一括加工：対象なし（5枚〜🌈ホロ / 10枚〜💎プレミア）'}
      </button>
    </div>

    ${!isLeaderBook ? `
      <div class="filter-bar" id="colKindBar">
        <button class="filter-chip ${filterState.kind === 'all' ? 'active' : ''}" data-kind="all">全種別</button>
        <button class="filter-chip ${filterState.kind === 'basic' ? 'active' : ''}" data-kind="basic">🌱 ベース</button>
        <button class="filter-chip ${filterState.kind === 'stage1' ? 'active' : ''}" data-kind="stage1">⬆ ビルド</button>
        <button class="filter-chip ${filterState.kind === 'support' ? 'active' : ''}" data-kind="support">📣 サポート</button>
        <button class="filter-chip ${filterState.kind === 'gear' ? 'active' : ''}" data-kind="gear">🔧 ギア道具</button>
      </div>
    ` : ''}

    <div class="filter-bar" id="colFilterBar">
      <button class="filter-chip ${filterState.element === 'all' ? 'active' : ''}" data-el="all">全属性</button>
      ${Object.values(ELEMENTS).map((el) => `
        <button class="filter-chip ${filterState.element === el.id ? 'active' : ''}" data-el="${el.id}">${el.icon} ${el.name}</button>
      `).join('')}
      <button class="filter-chip ${filterState.onlyOwned ? 'active' : ''}" data-owned="toggle">所持のみ</button>
    </div>

    <div class="${isLeaderBook ? 'leader-book-grid' : 'collection-grid'}" id="collectionGrid"></div>
  `;

  container.querySelector('#openBatchFlairBtn')?.addEventListener('click', () => {
    SFX.tap();
    openBatchFlairModal(gameState, () => {
      onStateChanged?.();
      renderCollectionTab(container, gameState, filterState, onStateChanged);
    });
  });

  container.querySelectorAll('.book-switch-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      SFX.tap();
      filterState.book = btn.dataset.book;
      filterState.element = 'all';
      renderCollectionTab(container, gameState, filterState, onStateChanged);
    });
  });

  container.querySelectorAll('#colKindBar .filter-chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      SFX.tap();
      filterState.kind = btn.dataset.kind;
      // サポート・ギアは属性を持たない独立カテゴリのため属性フィルタを自動リセット
      if (filterState.kind === 'support' || filterState.kind === 'gear') {
        filterState.element = 'all';
      }
      renderCollectionTab(container, gameState, filterState, onStateChanged);
    });
  });

  container.querySelectorAll('#colFilterBar .filter-chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      SFX.tap();
      if (btn.dataset.owned) {
        filterState.onlyOwned = !filterState.onlyOwned;
      } else {
        filterState.element = btn.dataset.el;
        // 5属性を選んだ時はサポート/ギア絞り込みを解除して該当属性ユニットを即表示
        if (filterState.element !== 'all' && (filterState.kind === 'support' || filterState.kind === 'gear')) {
          filterState.kind = 'all';
        }
      }
      renderCollectionTab(container, gameState, filterState, onStateChanged);
    });
  });

  const grid = container.querySelector('#collectionGrid');
  filtered.forEach((card) => {
    const qty = gameState.collection[card.id] || 0;
    const cell = document.createElement('div');
    cell.className = 'collection-cell';
    const cardEl = renderCardElement(card, {
      size: isLeaderBook ? 'md' : 'sm',
      locked: qty === 0,
      tilt: false,
      flairTier: getFlairTier(gameState, card.id)
    });
    cell.appendChild(cardEl);

    const qtyBadge = document.createElement('span');
    qtyBadge.className = `qty-badge ${qty === 0 ? 'is-zero' : ''}`;
    qtyBadge.textContent = qty > 0 ? `×${qty}` : '未所持';
    cell.appendChild(qtyBadge);

    cell.addEventListener('click', () => {
      SFX.tap();
      openCardDetailModal(card, gameState, onStateChanged);
    });
    grid.appendChild(cell);
  });
}

/**
 * デッキ編成専用：カード詳細拡大＋デッキへの追加／削除／リーダー切替モーダル
 */
function openDeckCardDetailModal(card, gameState, onStateChanged) {
  const modal = document.createElement('div');
  modal.className = 'detail-modal';
  document.body.appendChild(modal);

  const close = () => modal.remove();

  const renderModal = () => {
    const deck = getActiveDeck(gameState);
    const owned = gameState.collection[card.id] || 0;
    const rar = RARITIES[card.rarity] || RARITIES.C;
    const el = getCardVisualMeta(card);
    const weakEl = card.type === 'unit' ? getWeaknessElement(card.element) : null;
    const unlockedTier = getUnlockedFlairTier(gameState, card.id);
    let flairTier = getFlairTier(gameState, card.id);

    const isLeader = card.type === 'leader';
    const isCurrentLeader = isLeader && deck.leaderId === card.id;
    const isFullArtCard = card.art?.frameStyle === 'fullart' || card.art?.frameStyle === 'crown' || isLeader;

    let inDeck = 0;
    let baseTotal = 0;
    if (!isLeader) {
      deck.cards.forEach((cid) => {
        if (cid === card.id) inDeck += 1;
        const c = getCardById(cid);
        if (c && c.baseId === card.baseId) baseTotal += 1;
      });
    }

    let addDisabledReason = '';
    const deckLimit = getCardDeckLimit(card);
    const forbidden = isForbiddenCard(card);
    const forbiddenTotal = countForbiddenCards(deck.cards);
    if (!isLeader) {
      if (deck.cards.length >= 20) addDisabledReason = 'デッキ満員 (20/20)';
      else if (forbidden && forbiddenTotal >= 1) addDisabledReason = '禁断シリーズ（全種合計1枚まで）';
      else if (baseTotal >= deckLimit) addDisabledReason = `同名${deckLimit}枚上限`;
      else if (inDeck >= owned) addDisabledReason = '所持枚数上限';
    }
    const canAdd = !isLeader && !addDisabledReason;
    const canRemove = !isLeader && inDeck > 0;

    modal.innerHTML = `
      <div class="detail-dialog">
        <button class="detail-close" id="deckDetailCloseX">✕</button>
        <div class="detail-card-stage" id="deckDetailCardStage"></div>
        <div class="detail-view-toggles">
          ${isFullArtCard ? `<button class="detail-toggle-chip" id="deckToggleArtOnlyBtn">🖼️ イラスト全面鑑賞</button>` : ''}
          ${owned > 0 && unlockedTier < 2 ? `<button class="detail-toggle-chip" id="deckToggleFlairPreviewBtn">✨ 未解放の加工をプレビュー</button>` : ''}
        </div>
        <div class="detail-tilt-hint">✨ カードをドラッグ／カーソル移動すると3D傾き＆虹色が輝きます</div>
        <div class="detail-info">
          <div class="detail-kind-banner">${getCategoryLabel(card)}</div>
          <div class="detail-meta-row">
            <span class="detail-pill" style="background:${el.color}22;color:${el.badge};border-color:${el.color}55">${el.icon} ${el.name}</span>
            ${isLeader ? `<span class="detail-pill" style="background:rgba(250,204,21,0.18);color:#FEF08A;border-color:rgba(250,204,21,0.5)">👑 リーダーHP：${card.leaderHp ?? 280}</span>` : ''}
            ${forbidden ? `<span class="detail-pill" style="background:rgba(126,34,206,0.28);color:#FEF08A;border-color:rgba(253,224,71,0.6)">🚫 禁断シリーズ（全種あわせてデッキ1枚）</span>` : ''}
            ${weakEl ? `<span class="detail-pill" style="color:#FCA5A5;border-color:rgba(248,113,113,0.45)">弱点：${weakEl.icon}${weakEl.name} +${WEAKNESS_BONUS}</span>` : ''}
            <span class="detail-pill" style="color:${rar.color}">${rar.symbol} ${rar.label}</span>
            <span class="detail-pill">所持：${owned}枚</span>
            ${!isLeader ? `<span class="detail-pill" style="color:#5EEAD4;border-color:rgba(20,184,166,0.5)">デッキ内：${inDeck} / ${Math.min(deckLimit, owned)}（計 ${deck.cards.length}/20）</span>` : ''}
          </div>
          ${card.flavor ? `<p class="detail-flavor">${card.flavor}</p>` : ''}
          ${card.type === 'unit' ? `
            <div class="detail-moves-list">
              ${(card.moves || []).map((m) => `
                <div class="detail-move-box">
                  <div class="dm-top"><span>${'⚡'.repeat(m.cost)} <strong>${m.name}</strong></span><strong style="color:#FBBF24">${m.damage}</strong></div>
                  <div class="dm-desc">${m.desc || ''}</div>
                </div>
              `).join('')}
            </div>
          ` : card.type === 'leader' ? `
            <div class="detail-move-box">
              <div class="dm-top"><strong style="color:${card.isPassiveLeader || card.zoneCost === 0 ? '#5EEAD4' : '#FDE047'}">${card.isPassiveLeader || card.zoneCost === 0 ? '⚡ 常時特性' : '🌟 ZONE覚醒'}：${card.zoneName}</strong><span>${card.isPassiveLeader || card.zoneCost === 0 ? '常時発動（ZONE溜めなし）' : `ゲージ ${card.zoneCost ?? 6}（何回でも可・1T1回）`}</span></div>
              <div class="dm-desc">${card.zoneDesc}</div>
            </div>
          ` : `
            <div class="detail-move-box">
              <div class="dm-top"><strong>効果</strong></div>
              <div class="dm-desc">${card.desc}</div>
            </div>
          `}
          ${buildFlairEquipSelectorHtml(unlockedTier, flairTier)}
          <div class="detail-actions">
            ${isLeader ? `
              <button class="btn-gold" id="deckSetLeaderBtn" ${isCurrentLeader ? 'disabled' : ''}>
                ${isCurrentLeader ? '✓ 現在の出撃リーダーです' : '👑 このリーダーで出撃する！'}
              </button>
            ` : `
              <button class="btn-primary" id="deckAddOneBtn" ${!canAdd ? 'disabled' : ''}>
                ${canAdd ? `➕ デッキに1枚追加（${inDeck} → ${inDeck + 1}枚）` : `➕ 追加不可（${addDisabledReason}）`}
              </button>
              <button class="btn-gold" id="deckRemoveOneBtn" ${!canRemove ? 'disabled' : ''}>
                ${canRemove ? `➖ デッキから1枚外す（${inDeck} → ${inDeck - 1}枚）` : '➖ デッキに入っていません'}
              </button>
            `}
            <button class="btn-secondary" id="deckDetailCloseBtn">閉じる</button>
          </div>
        </div>
      </div>
    `;

    const stage = modal.querySelector('#deckDetailCardStage');
    const deckCardEl = renderCardElement(card, {
      size: 'lg',
      locked: owned === 0,
      tilt: gameState.settings.tiltEnabled,
      flairTier
    });
    stage.appendChild(deckCardEl);

    modal.querySelector('#deckToggleArtOnlyBtn')?.addEventListener('click', (e) => {
      SFX.tap();
      const active = deckCardEl.classList.toggle('is-art-only');
      e.currentTarget.classList.toggle('active', active);
      e.currentTarget.textContent = active ? '🖼️ 文字を表示に戻す' : '🖼️ イラスト全面鑑賞';
    });

    let deckPreviewTier = flairTier;
    const deckPreviewBtn = modal.querySelector('#deckToggleFlairPreviewBtn');
    deckPreviewBtn?.addEventListener('click', (e) => {
      SFX.tap();
      deckPreviewTier = deckPreviewTier >= 2 ? flairTier : Math.max(unlockedTier + 1, deckPreviewTier + 1);
      if (deckPreviewTier > 2) deckPreviewTier = flairTier;
      deckCardEl.classList.toggle('has-flair', deckPreviewTier === 1);
      deckCardEl.classList.toggle('has-premier', deckPreviewTier >= 2);
      const isPreviewing = deckPreviewTier !== flairTier;
      e.currentTarget.classList.toggle('active', isPreviewing);
      e.currentTarget.textContent = isPreviewing
        ? (deckPreviewTier === 2 ? '💎 プレビュー中：プレミア虹色' : '🌈 プレビュー中：ホロ加工')
        : '✨ 未解放の加工をプレビュー';
    });

    modal.querySelectorAll('[data-equip-tier]').forEach((btn) => {
      btn.addEventListener('click', () => {
        SFX.tap();
        const targetTier = Number(btn.dataset.equipTier);
        flairTier = setEquippedFlairTier(gameState, card.id, targetTier);
        deckPreviewTier = flairTier;
        deckCardEl.classList.toggle('has-flair', flairTier === 1);
        deckCardEl.classList.toggle('has-premier', flairTier >= 2);
        if (deckPreviewBtn) {
          deckPreviewBtn.classList.remove('active');
          deckPreviewBtn.textContent = '✨ 未解放の加工をプレビュー';
        }
        modal.querySelectorAll('[data-equip-tier]').forEach((b) => {
          b.classList.toggle('active', Number(b.dataset.equipTier) === flairTier);
        });
        onStateChanged?.();
      });
    });

    modal.querySelector('#deckDetailCloseX').addEventListener('click', close);
    modal.querySelector('#deckDetailCloseBtn').addEventListener('click', () => {
      SFX.tap();
      close();
    });

    modal.querySelector('#deckSetLeaderBtn')?.addEventListener('click', () => {
      SFX.evolve();
      deck.leaderId = card.id;
      saveGameState(gameState);
      onStateChanged?.();
      close();
    });

    modal.querySelector('#deckAddOneBtn')?.addEventListener('click', () => {
      if (!canAdd) return;
      SFX.tap();
      deck.cards.push(card.id);
      saveGameState(gameState);
      onStateChanged?.();
      renderModal();
    });

    modal.querySelector('#deckRemoveOneBtn')?.addEventListener('click', () => {
      if (!canRemove) return;
      SFX.flip();
      const idx = deck.cards.indexOf(card.id);
      if (idx >= 0) deck.cards.splice(idx, 1);
      saveGameState(gameState);
      onStateChanged?.();
      renderModal();
    });
  };

  modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
  renderModal();
}

const ELEMENT_ORDER = { pump: 1, nutri: 2, recovery: 3, metabo: 4, cheat: 5, gear: 6 };
const TYPE_ORDER = { unit: 1, support: 2, gear: 3, leader: 4 };

/** ポケポケ流デッキ自動整列：属性→進化ラインペア（たねの直後に1進化）→サポート→ギア */
function sortDeckCardIds(cardIds) {
  return [...cardIds].sort((aId, bId) => {
    const a = getCardById(aId);
    const b = getCardById(bId);
    if (!a || !b) return 0;
    const tDiff = (TYPE_ORDER[a.type] || 9) - (TYPE_ORDER[b.type] || 9);
    if (tDiff !== 0) return tDiff;
    if (a.type === 'unit') {
      const eDiff = (ELEMENT_ORDER[a.element] || 9) - (ELEMENT_ORDER[b.element] || 9);
      if (eDiff !== 0) return eDiff;
      const lineA = a.evolvesFrom || a.baseId;
      const lineB = b.evolvesFrom || b.baseId;
      if (lineA !== lineB) return lineA.localeCompare(lineB);
      const stDiff = (a.stage === 'basic' ? 0 : 1) - (b.stage === 'basic' ? 0 : 1);
      if (stDiff !== 0) return stDiff;
    }
    return a.id.localeCompare(b.id);
  });
}

export function renderDeckTab(container, gameState, filterState, onStateChanged) {
  if (typeof filterState === 'function') {
    onStateChanged = filterState;
    filterState = { kind: 'all', element: 'all', onlyInDeck: false };
  }
  if (!filterState) filterState = { kind: 'all', element: 'all', onlyInDeck: false };
  if (!filterState.kind) filterState.kind = 'all';
  if (!filterState.element) filterState.element = 'all';

  ensureDeckSlots(gameState);
  const deck = getActiveDeck(gameState);
  const activeSlotIndex = Math.max(0, gameState.decks.findIndex((d) => d.id === deck.id));
  const ownedLeaders = CARDS.filter((c) => c.type === 'leader' && (gameState.collection[c.id] || 0) > 0);
  const playableCards = CARDS.filter((c) => c.type !== 'leader' && (gameState.collection[c.id] || 0) > 0);

  const baseCounts = {};
  const cardCounts = {};
  deck.cards.forEach((cid) => {
    const c = getCardById(cid);
    if (!c) return;
    baseCounts[c.baseId] = (baseCounts[c.baseId] || 0) + 1;
    cardCounts[cid] = (cardCounts[cid] || 0) + 1;
  });

  const filteredPlayable = playableCards.filter((c) => {
    if (filterState.kind === 'basic' && !(c.type === 'unit' && c.stage === 'basic')) return false;
    if (filterState.kind === 'stage1' && !(c.type === 'unit' && c.stage === 'stage1')) return false;
    if (filterState.kind === 'support' && c.type !== 'support') return false;
    if (filterState.kind === 'gear' && c.type !== 'gear') return false;
    if (filterState.element !== 'all' && c.element !== filterState.element) return false;
    if (filterState.onlyInDeck && !(cardCounts[c.id] > 0)) return false;
    return true;
  });

  const basicCount = deck.cards.filter((cid) => {
    const c = getCardById(cid);
    return c && c.type === 'unit' && c.stage === 'basic';
  }).length;
  const stage1Count = deck.cards.filter((cid) => {
    const c = getCardById(cid);
    return c && c.type === 'unit' && c.stage === 'stage1';
  }).length;
  const supportCount = deck.cards.filter((cid) => getCardById(cid)?.type === 'support').length;
  const gearCount = deck.cards.filter((cid) => getCardById(cid)?.type === 'gear').length;

  const validation = validateDeckCards(deck.cards);
  const isValid = validation.ok;
  const currentLeader = getCardById(deck.leaderId) || ownedLeaders[0];
  const sortedDeckIds = sortDeckCardIds(deck.cards);

  const escapeAttr = (str) => String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  container.innerHTML = `
    <div class="section-header-card">
      <div>
        <h2 class="section-title">🃏 デッキ編成（最大5デッキ保存）</h2>
        <div class="section-sub">リーダー1枚 ＋ 20枚（同名2枚まで／🚫禁断は全種計1枚・自動保存）</div>
      </div>
      <div class="deck-header-actions">
        <button class="btn-ghost-sm btn-buddy-decks" id="buddy5DecksBtn" title="バディ厳選の5属性デッキをD1〜D5へ一括保存">🤖 5属性</button>
        <button class="btn-gold-sm" id="autoDeckBtn">✨ おまかせ</button>
      </div>
    </div>

    <div class="deck-slots-panel">
      <div class="deck-slots-grid" id="deckSlotsGrid">
        ${gameState.decks.map((d, idx) => {
          const ld = getCardById(d.leaderId);
          const elIcon = ELEMENTS[ld?.element]?.icon || '👑';
          const v = validateDeckCards(d.cards);
          const isCur = d.id === deck.id;
          return `
            <button class="deck-slot-tab ${isCur ? 'is-active' : ''} ${v.ok ? 'is-ready' : ''}" data-deck-id="${d.id}" title="${escapeAttr(d.name)}">
              <div class="dst-top">
                <span class="dst-num">D${idx + 1}</span>
                <span class="dst-icon">${elIcon}</span>
              </div>
              <div class="dst-name">${escapeAttr(d.name)}</div>
              <div class="dst-count ${v.ok ? 'is-ok' : ''}">${d.cards.length}/20${v.ok ? ' ✓' : ''}</div>
            </button>
          `;
        }).join('')}
      </div>

      <div class="deck-manage-row">
        <input class="deck-name-input" id="deckNameInput" value="${escapeAttr(deck.name)}" maxlength="14" placeholder="デッキ名を入力…">
        <button class="btn-ghost-sm" id="saveDeckNameBtn" title="デッキ名を保存">💾 保存</button>
        <button class="btn-ghost-sm" id="copyDeckBtn" title="別スロットへコピー">📋 複製</button>
        <button class="btn-ghost-sm is-danger-ghost" id="clearDeckBtn" title="このデッキを空にする">🗑 空に</button>
      </div>
    </div>

    <div class="deck-status-bar ${isValid ? 'is-valid' : 'is-invalid'}">
      <span>スロット${activeSlotIndex + 1}：<strong>${deck.cards.length} / 20</strong>（ベース ${basicCount}枚）</span>
      <span>${isValid ? '✅ バトル出撃OK' : `⚠ ${validation.reason}`}</span>
    </div>

    ${buildTypeMiniStripHtml('deckTabTypeStrip')}

    <div class="deck-block-title">👑 リーダーカード選択（タップで詳細確認＆切替）</div>
    <div class="leader-card-picker-grid" id="leaderPickerRow"></div>

    <div class="deck-block-title">📦 編成中のデッキ（5×4＝20枠・左クリックで詳細 ／ 右クリックで即除外）</div>
    <div class="deck-breakdown-row">
      <span class="deck-breakdown-pill">🌱 ベース ${basicCount}</span>
      <span class="deck-breakdown-pill">⬆ ビルド ${stage1Count}</span>
      <span class="deck-breakdown-pill">📣 サポート ${supportCount}</span>
      <span class="deck-breakdown-pill">🔧 ギア ${gearCount}</span>
    </div>
    <div class="deck-board-20" id="currentDeckBoard"></div>

    <div class="deck-block-title">➕ 所持カード一覧（${filteredPlayable.length} / ${playableCards.length} 種・クリックで詳細 ／ ダブルクリックで即追加 ／ 右クリックで除外）</div>
    <div class="filter-bar" id="deckKindBar">
      <button class="filter-chip ${filterState.kind === 'all' ? 'active' : ''}" data-kind="all">全種別</button>
      <button class="filter-chip ${filterState.kind === 'basic' ? 'active' : ''}" data-kind="basic">🌱 ベース</button>
      <button class="filter-chip ${filterState.kind === 'stage1' ? 'active' : ''}" data-kind="stage1">⬆ ビルド</button>
      <button class="filter-chip ${filterState.kind === 'support' ? 'active' : ''}" data-kind="support">📣 サポート</button>
      <button class="filter-chip ${filterState.kind === 'gear' ? 'active' : ''}" data-kind="gear">🔧 ギア道具</button>
      <button class="filter-chip ${filterState.onlyInDeck ? 'active' : ''}" data-indeck="toggle">✅ 採用中</button>
    </div>
    <div class="filter-bar" id="deckElementBar">
      <button class="filter-chip ${filterState.element === 'all' ? 'active' : ''}" data-el="all">全属性</button>
      ${Object.values(ELEMENTS).map((el) => `
        <button class="filter-chip ${filterState.element === el.id ? 'active' : ''}" data-el="${el.id}">${el.icon} ${el.name}</button>
      `).join('')}
    </div>
    <div class="collection-grid" id="deckPoolGrid"></div>
  `;

  const showDeckToast = (msg) => {
    document.querySelector('.toast-global')?.remove();
    const toast = document.createElement('div');
    toast.className = 'toast-global';
    toast.textContent = msg;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 1700);
  };

  // 5デッキスロット切替・名前保存・複製コピー・空にする
  container.querySelectorAll('#deckSlotsGrid .deck-slot-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetId = btn.dataset.deckId;
      if (!targetId || targetId === deck.id) return;
      SFX.tap();
      setActiveDeckId(gameState, targetId);
      const nextDeck = getActiveDeck(gameState);
      showDeckToast(`🗂️ 《${nextDeck.name}》に切り替えました`);
      onStateChanged?.();
    });
  });

  const commitDeckName = (notify = true) => {
    const input = container.querySelector('#deckNameInput');
    if (!input) return;
    const trimmed = input.value.trim() || `マイデッキ ${activeSlotIndex + 1}`;
    if (deck.name !== trimmed) {
      deck.name = trimmed;
      saveGameState(gameState);
      onStateChanged?.();
    }
    if (notify) showDeckToast(`💾 デッキ名を《${trimmed}》で保存しました`);
  };

  container.querySelector('#saveDeckNameBtn')?.addEventListener('click', () => {
    SFX.tap();
    commitDeckName(true);
  });
  container.querySelector('#deckNameInput')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      SFX.tap();
      commitDeckName(true);
    }
  });
  container.querySelector('#deckNameInput')?.addEventListener('blur', () => {
    commitDeckName(false);
  });

  container.querySelector('#copyDeckBtn')?.addEventListener('click', () => {
    SFX.tap();
    const modal = document.createElement('div');
    modal.className = 'detail-modal';
    modal.innerHTML = `
      <div class="detail-dialog">
        <button class="detail-close" id="copyModalCloseX">✕</button>
        <h3 class="section-title" style="margin-bottom:4px;">📋 デッキを別スロットへ複製</h3>
        <div class="section-sub">《${escapeAttr(deck.name)}》（${deck.cards.length}枚）のコピー先を選んでください（上書きされます）</div>
        <div class="copy-slot-list">
          ${gameState.decks.map((d, idx) => {
            const isSelf = d.id === deck.id;
            const ld = getCardById(d.leaderId);
            return `
              <button class="copy-slot-btn ${isSelf ? 'is-self' : ''}" data-copy-to="${d.id}" ${isSelf ? 'disabled' : ''}>
                <span><strong>D${idx + 1}</strong> ${ELEMENTS[ld?.element]?.icon || '👑'} ${escapeAttr(d.name)}</span>
                <small>${isSelf ? 'コピー元' : `${d.cards.length}/20枚 → ここへ上書き`}</small>
              </button>
            `;
          }).join('')}
        </div>
        <button class="btn-secondary" id="copyModalCancel">キャンセル</button>
      </div>
    `;
    document.body.appendChild(modal);
    const close = () => modal.remove();
    modal.querySelector('#copyModalCloseX').addEventListener('click', close);
    modal.querySelector('#copyModalCancel').addEventListener('click', close);
    modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
    modal.querySelectorAll('[data-copy-to]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const dest = gameState.decks.find((d) => d.id === btn.dataset.copyTo);
        if (!dest) return;
        SFX.evolve();
        dest.leaderId = deck.leaderId;
        dest.cards = [...deck.cards];
        if (/^マイデッキ \d+$/.test(dest.name)) {
          dest.name = `${deck.name.slice(0, 11)}コピー`;
        }
        gameState.activeDeckId = dest.id;
        saveGameState(gameState);
        close();
        showDeckToast(`📋 《${dest.name}》へ複製して切り替えました！`);
        onStateChanged?.();
      });
    });
  });

  container.querySelector('#clearDeckBtn')?.addEventListener('click', () => {
    if (deck.cards.length === 0) {
      showDeckToast('すでに空のデッキです');
      return;
    }
    if (!confirm(`《${deck.name}》のカード（${deck.cards.length}枚）をすべて外して空にしますか？`)) return;
    SFX.flip();
    deck.cards = [];
    saveGameState(gameState);
    showDeckToast(`🗑 《${deck.name}》を空にしました`);
    onStateChanged?.();
  });

  container.querySelector('#deckTabTypeStrip')?.addEventListener('click', () => {
    SFX.tap();
    openTypeChartModal();
  });

  container.querySelectorAll('#deckKindBar .filter-chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      SFX.tap();
      if (btn.dataset.indeck) {
        filterState.onlyInDeck = !filterState.onlyInDeck;
      } else {
        filterState.kind = btn.dataset.kind;
        if (filterState.kind === 'support' || filterState.kind === 'gear') {
          filterState.element = 'all';
        }
      }
      renderDeckTab(container, gameState, filterState, onStateChanged);
    });
  });

  container.querySelectorAll('#deckElementBar .filter-chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      SFX.tap();
      filterState.element = btn.dataset.el;
      if (filterState.element !== 'all' && (filterState.kind === 'support' || filterState.kind === 'gear')) {
        filterState.kind = 'all';
      }
      renderDeckTab(container, gameState, filterState, onStateChanged);
    });
  });

  container.querySelector('#buddy5DecksBtn')?.addEventListener('click', () => {
    SFX.tap();
    const modal = document.createElement('div');
    modal.className = 'detail-modal';
    modal.innerHTML = `
      <div class="detail-dialog">
        <button class="detail-close" id="buddyPresetCloseX">✕</button>
        <h3 class="section-title" style="margin-bottom:2px;">🤖 バディ厳選 5属性デッキ</h3>
        <div class="section-sub" style="text-align:center;">D1〜D5の5スロットへ各属性の最適構成20枚を一括保存します（所持中のLR/SP・加工済みを自動優先！）</div>
        <div class="buddy-preset-list">
          ${BUDDY_ELEMENT_DECK_PRESETS.map((p, idx) => {
            const el = ELEMENTS[p.element];
            const ld = getCardById(p.leaderBaseId);
            return `
              <div class="buddy-preset-row">
                <div class="bpr-head">
                  <span class="bpr-slot" style="border-color:${el.color}77;color:${el.badge};background:${el.color}22">D${idx + 1} ${el.icon} ${el.name}</span>
                  <strong class="bpr-name">${escapeAttr(p.name)}</strong>
                </div>
                <div class="bpr-leader">👑 ${escapeAttr(ld?.name || '')}</div>
                <div class="bpr-concept">${escapeAttr(p.concept)}</div>
              </div>
            `;
          }).join('')}
        </div>
        <div class="detail-actions" style="width:100%;">
          <button class="btn-gold" id="buddyPresetApplyBtn">💾 5スロットすべてへ一括保存する</button>
          <button class="btn-secondary" id="buddyPresetCancelBtn">キャンセル</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
    const close = () => modal.remove();
    modal.querySelector('#buddyPresetCloseX').addEventListener('click', close);
    modal.querySelector('#buddyPresetCancelBtn').addEventListener('click', close);
    modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
    modal.querySelector('#buddyPresetApplyBtn').addEventListener('click', () => {
      SFX.evolve();
      applyBuddyElementDecks(gameState, { save: true });
      close();
      showDeckToast('🤖 各属性のバディ厳選5デッキをD1〜D5へ保存しました！');
      onStateChanged?.();
    });
  });

  container.querySelector('#autoDeckBtn').addEventListener('click', () => {
    SFX.evolve();
    const sorted = [...playableCards].sort((a, b) => (RARITIES[b.rarity]?.rank || 1) - (RARITIES[a.rarity]?.rank || 1));
    const nextCards = [];
    const usedBase = {};
    let forbiddenUsed = 0;

    const tryAdd = (c, limit = getCardDeckLimit(c)) => {
      if (nextCards.length >= 20) return false;
      const owned = gameState.collection[c.id] || 0;
      const alreadySameId = nextCards.filter((id) => id === c.id).length;
      const alreadyBase = usedBase[c.baseId] || 0;
      const effectiveLimit = Math.min(limit, getCardDeckLimit(c));
      if (isForbiddenCard(c) && forbiddenUsed >= 1) return false;
      if (alreadySameId >= owned || alreadyBase >= effectiveLimit) return false;
      nextCards.push(c.id);
      usedBase[c.baseId] = alreadyBase + 1;
      if (isForbiddenCard(c)) forbiddenUsed += 1;
      return true;
    };

    for (const c of sorted.filter((x) => x.type === 'unit' && x.stage === 'stage1')) {
      const pre = playableCards.find((x) => x.baseId === c.evolvesFrom);
      if (pre) {
        tryAdd(pre, 2);
        tryAdd(c, 2);
      }
    }
    for (const c of sorted.filter((x) => x.type === 'unit' && x.stage === 'basic')) {
      if (nextCards.filter((id) => getCardById(id)?.stage === 'basic').length >= 8) break;
      tryAdd(c, 2);
      tryAdd(c, 2);
    }
    for (const c of sorted) {
      tryAdd(c, 2);
      tryAdd(c, 2);
    }

    deck.cards = nextCards;
    saveGameState(gameState);
    onStateChanged?.();
  });

  // リーダー選択：クリックで詳細確認＆切替モーダル！
  const leaderRow = container.querySelector('#leaderPickerRow');
  ownedLeaders.forEach((ld) => {
    const wrap = document.createElement('div');
    wrap.className = `leader-pick-slot ${ld.id === currentLeader?.id ? 'is-selected' : ''}`;
    const cardEl = renderCardElement(ld, {
      size: 'sm',
      tilt: false,
      flairTier: getFlairTier(gameState, ld.id)
    });
    wrap.appendChild(cardEl);
    if (ld.id === currentLeader?.id) {
      const selTag = document.createElement('span');
      selTag.className = 'leader-selected-badge';
      selTag.textContent = '✓ 出撃中';
      wrap.appendChild(selTag);
    }
    wrap.addEventListener('click', () => {
      SFX.tap();
      openDeckCardDetailModal(ld, gameState, onStateChanged);
    });
    leaderRow.appendChild(wrap);
  });

  const removeOneByRightClick = (card) => {
    const idx = deck.cards.indexOf(card.id);
    if (idx < 0) return;
    SFX.flip();
    deck.cards.splice(idx, 1);
    saveGameState(gameState);
    showDeckToast(`➖ 《${card.name}》を除外（${deck.cards.length}/20）`);
    onStateChanged?.();
  };

  const addOneByDoubleClick = (card) => {
    const ownedNow = gameState.collection[card.id] || 0;
    const limit = getCardDeckLimit(card);
    const forbidden = isForbiddenCard(card);
    let inDeckNow = 0;
    let baseNow = 0;
    deck.cards.forEach((cid) => {
      if (cid === card.id) inDeckNow += 1;
      const c = getCardById(cid);
      if (c && c.baseId === card.baseId) baseNow += 1;
    });
    if (deck.cards.length >= 20) {
      showDeckToast('⚠ 追加不可：デッキ満員 (20/20)');
      return;
    }
    if (forbidden && countForbiddenCards(deck.cards) >= 1) {
      showDeckToast('⚠ 追加不可：🚫 禁断シリーズは全種あわせて1枚まで');
      return;
    }
    if (baseNow >= limit) {
      showDeckToast(`⚠ 追加不可：《${card.name}》は同名${limit}枚まで`);
      return;
    }
    if (inDeckNow >= ownedNow) {
      showDeckToast(`⚠ 追加不可：所持枚数上限（${ownedNow}枚）`);
      return;
    }
    SFX.tap();
    deck.cards.push(card.id);
    saveGameState(gameState);
    showDeckToast(`➕ 《${card.name}》を追加（${deck.cards.length}/20）`);
    onStateChanged?.();
  };

  // ポケポケ式 5列×4行（20枠）ビジュアルデッキボード！
  const board = container.querySelector('#currentDeckBoard');
  for (let slotIdx = 0; slotIdx < 20; slotIdx++) {
    const cid = sortedDeckIds[slotIdx];
    if (!cid) {
      const empty = document.createElement('div');
      empty.className = 'deck-slot-empty';
      empty.textContent = `${slotIdx + 1}`;
      board.appendChild(empty);
      continue;
    }
    const c = getCardById(cid);
    if (!c) continue;
    const slot = document.createElement('div');
    slot.className = 'deck-slot-card';
    slot.title = `${c.name}（左クリックで詳細 ／ 右クリックで除外）`;
    const cardEl = renderCardElement(c, {
      size: 'xs',
      tilt: false,
      flairTier: getFlairTier(gameState, c.id)
    });
    slot.appendChild(cardEl);
    slot.addEventListener('click', () => {
      SFX.tap();
      openDeckCardDetailModal(c, gameState, onStateChanged);
    });
    slot.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      removeOneByRightClick(c);
    });
    board.appendChild(slot);
  }

  // 所持カード一覧：絞り込み反映＆上限到達カードも含めすべてクリックで詳細確認＆追加・削除モーダル！
  const poolGrid = container.querySelector('#deckPoolGrid');
  if (filteredPlayable.length === 0) {
    poolGrid.innerHTML = `
      <div style="grid-column:1 / -1;text-align:center;padding:18px 12px;color:#94A3B8;font-size:12px;">
        条件に一致する所持カードがありません
        <div style="margin-top:8px;">
          <button class="btn-ghost-sm" id="deckFilterResetBtn">絞り込みを解除</button>
        </div>
      </div>
    `;
    poolGrid.querySelector('#deckFilterResetBtn')?.addEventListener('click', () => {
      SFX.tap();
      filterState.kind = 'all';
      filterState.element = 'all';
      filterState.onlyInDeck = false;
      renderDeckTab(container, gameState, filterState, onStateChanged);
    });
  } else {
    const forbiddenInDeck = countForbiddenCards(deck.cards);
    filteredPlayable.forEach((card) => {
      const owned = gameState.collection[card.id] || 0;
      const inDeck = cardCounts[card.id] || 0;
      const baseTotal = baseCounts[card.baseId] || 0;
      const limit = getCardDeckLimit(card);
      const blockedByForbidden = isForbiddenCard(card) && forbiddenInDeck >= 1;
      const canAdd = deck.cards.length < 20 && inDeck < owned && baseTotal < limit && !blockedByForbidden;

      const cell = document.createElement('div');
      cell.className = `collection-cell ${!canAdd ? 'is-capped' : ''}`;
      cell.title = `${card.name}（クリックで詳細 ／ ダブルクリックで即追加 ／ 右クリックで除外）`;
      const el = renderCardElement(card, {
        size: 'sm',
        tilt: false,
        flairTier: getFlairTier(gameState, card.id)
      });
      cell.appendChild(el);

      const badge = document.createElement('span');
      badge.className = 'qty-badge';
      badge.textContent = `${inDeck} / ${Math.min(limit, owned)}`;
      cell.appendChild(badge);

      let clickTimer = null;
      cell.addEventListener('click', () => {
        if (clickTimer) {
          clearTimeout(clickTimer);
          clickTimer = null;
          addOneByDoubleClick(card);
          return;
        }
        clickTimer = setTimeout(() => {
          clickTimer = null;
          SFX.tap();
          openDeckCardDetailModal(card, gameState, onStateChanged);
        }, 220);
      });
      cell.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        if (clickTimer) {
          clearTimeout(clickTimer);
          clickTimer = null;
        }
        removeOneByRightClick(card);
      });
      poolGrid.appendChild(cell);
    });
  }
}
