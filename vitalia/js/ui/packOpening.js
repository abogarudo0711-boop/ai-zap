/**
 * packOpening.js
 * ポケポケ風「スワイプでビリッと開封 → 1枚ずつめくる（10連は高レアハイライト＋スキップ可） → リザルト」体験
 */
import { PACKS, RARITIES, rollPack } from '../data/cards.js?v=76';
import {
  addCardToCollection,
  consumeMultiPackCost,
  consumePackCost,
  getFlairTier,
  recordMissionProgress,
  saveGameState
} from '../storage/gameStorage.js?v=76';
import { PACK_COST_VP } from '../storage/vitalBridge.js?v=76';
import { renderCardElement } from './cardRenderer.js?v=76';
import { SFX } from './sound.js';

export function startPackOpeningOverlay({ state, packId, useFree, packCount = 1, onComplete, onInspectCard }) {
  const pack = PACKS.find((p) => p.id === packId) || PACKS[0];
  const isMulti = packCount > 1;

  if (isMulti) {
    if (!consumeMultiPackCost(state, packCount)) return false;
  } else {
    if (!consumePackCost(state, useFree)) return false;
  }

  // 全パック分を抽選し、1枚ずつ正確にNEW判定＆3枚目以降のダブり交換pt還元を算出
  const pulledItems = [];
  let earnedDust = 0;
  for (let p = 0; p < packCount; p++) {
    const cards = rollPack(pack.id);
    for (const c of cards) {
      const prevOwned = state.collection[c.id] || 0;
      const isNew = prevOwned === 0;
      addCardToCollection(state, c.id, 1);
      if (prevOwned >= 2) {
        earnedDust += RARITIES[c.rarity]?.dust || 10;
      }
      pulledItems.push({
        card: c,
        isNew,
        rank: RARITIES[c.rarity]?.rank || 1
      });
    }
  }

  state.packDust += earnedDust;
  state.stats.packsOpened += packCount;
  recordMissionProgress(state, 'm_pack', packCount);
  saveGameState(state);

  const highestRank = Math.max(...pulledItems.map((x) => x.rank));

  // 1連は全5枚を順番にめくり、10連は「EX以上（AR/UR含む）」を豪華ハイライト演出（0枚なら上位NEWか最高レア3枚をピックアップ）
  const revealQueue = !isMulti
    ? pulledItems
    : (() => {
        const highRare = pulledItems.filter((x) => x.rank >= 4);
        if (highRare.length > 0) {
          return [...highRare].sort((a, b) => a.rank - b.rank);
        }
        const fallback = pulledItems.filter((x) => x.isNew || x.rank >= 3).slice(0, 3);
        return fallback.length > 0 ? fallback : pulledItems.slice(0, 3);
      })();

  // 全画面オーバーレイ生成
  const overlay = document.createElement('div');
  overlay.className = 'pack-overlay';
  document.body.appendChild(overlay);

  const renderRipStage = () => {
    const glowClass = highestRank >= 6
      ? 'pack-glow-gold'
      : highestRank >= 5
        ? 'pack-glow-rainbow'
        : highestRank >= 4
          ? 'pack-glow-amber'
          : '';
    overlay.innerHTML = `
      <div class="pack-stage">
        <div class="pack-hint">
          ${isMulti
            ? `🔥 ${packCount}連パック（計${pulledItems.length}枚）！上部スワイプまたはタップで一気開封！`
            : 'パック上部を横にスワイプ（またはタップ）して開封！'}
        </div>
        <div class="pack-stack-wrap ${isMulti ? 'is-multi' : ''}">
          ${isMulti ? `<div class="pack-stack-shadow s2" style="background:${pack.gradient}"></div><div class="pack-stack-shadow s1" style="background:${pack.gradient}"></div>` : ''}
          <div class="pack-foil ${glowClass}" style="background:${pack.gradient}">
            <div class="pack-top-tear" id="packTearLine">
              <span class="tear-scissors">✂</span>
              <span class="tear-dashes"></span>
              <span class="tear-label">${isMulti ? `${packCount}x SWIPE ▶` : 'SWIPE TO OPEN ▶'}</span>
            </div>
            <div class="pack-foil-body">
              <div class="pack-foil-badge">${isMulti ? `🔥 ${packCount}連パック` : pack.badge}</div>
              <div class="pack-foil-art-wrap">
                <img src="${pack.coverImage}" alt="${pack.name}" onerror="this.src='${pack.fallbackCover || 'images/cards/chicken_valkyrie.jpg'}'">
              </div>
              <div class="pack-foil-title">${pack.name}</div>
              <div class="pack-foil-sub">${isMulti ? `${pulledItems.length} CARDS INSIDE` : '5 CARDS INSIDE'}</div>
            </div>
          </div>
        </div>
        <button class="btn-secondary pack-quick-btn" id="packTapOpenBtn">
          ${isMulti ? `🔥 ${packCount}連を一気に開封する` : 'ワンタップで開封する'}
        </button>
      </div>
    `;

    const foil = overlay.querySelector('.pack-foil');
    const tearLine = overlay.querySelector('#packTearLine');
    const quickBtn = overlay.querySelector('#packTapOpenBtn');
    let opened = false;
    let startX = null;

    const triggerOpen = () => {
      if (opened) return;
      opened = true;
      SFX.ripPack();
      foil.classList.add('is-ripping');
      setTimeout(() => {
        renderRevealStage(0);
      }, 520);
    };

    tearLine.addEventListener('pointerdown', (e) => {
      startX = e.clientX;
      tearLine.setPointerCapture?.(e.pointerId);
    });
    tearLine.addEventListener('pointermove', (e) => {
      if (startX === null) return;
      if (Math.abs(e.clientX - startX) > 48) {
        startX = null;
        triggerOpen();
      }
    });
    tearLine.addEventListener('pointerup', () => { startX = null; });
    foil.addEventListener('click', triggerOpen);
    quickBtn.addEventListener('click', triggerOpen);
  };

  const renderRevealStage = (index) => {
    if (index >= revealQueue.length) {
      renderSummaryStage();
      return;
    }
    const { card, isNew } = revealQueue[index];
    const rar = RARITIES[card.rarity] || RARITIES.C;

    if (rar.rank >= 4) {
      SFX.rareReveal(rar.rank);
    } else {
      SFX.flip();
    }

    const flashClass = rar.rank >= 6 ? 'flash-gold' : rar.rank >= 5 ? 'flash-rainbow' : rar.rank >= 4 ? 'flash-ex' : '';
    overlay.innerHTML = `
      <div class="pack-reveal-stage ${flashClass}">
        <div class="reveal-progress">
          ${isMulti ? `🌟 高レアハイライト ${index + 1} / ${revealQueue.length}` : `${index + 1} / ${revealQueue.length}`}
        </div>
        <div class="reveal-badges">
          ${isNew ? '<span class="badge-new">NEW!</span>' : '<span class="badge-owned">所持済</span>'}
          <span class="badge-rarity" style="color:${rar.color}">${rar.symbol} ${rar.label}</span>
        </div>
        <div class="reveal-card-slot" id="revealCardSlot"></div>
        <div class="reveal-flavor">${card.flavor || ''}</div>
        <div class="reveal-actions">
          <button class="btn-primary" id="revealNextBtn">
            ${index === revealQueue.length - 1 ? `結果一覧を見る（全${pulledItems.length}枚）` : '次のカードへ ▶'}
          </button>
          ${isMulti ? `<button class="btn-ghost-sm reveal-skip-btn" id="revealSkipBtn">⏩ スキップして全${pulledItems.length}枚を見る</button>` : ''}
        </div>
      </div>
    `;

    const slot = overlay.querySelector('#revealCardSlot');
    const cardEl = renderCardElement(card, {
      size: 'lg',
      tilt: state.settings.tiltEnabled,
      flairTier: getFlairTier(state, card.id)
    });
    cardEl.classList.add('card-pop-in');
    slot.appendChild(cardEl);

    const next = () => renderRevealStage(index + 1);
    overlay.querySelector('#revealNextBtn').addEventListener('click', next);
    overlay.querySelector('#revealSkipBtn')?.addEventListener('click', () => {
      SFX.tap();
      renderSummaryStage();
    });
    slot.addEventListener('click', (e) => {
      if (e.target.closest('.vt-card')) next();
    });
  };

  let summaryFilter = 'all'; // 'all' | 'high' | 'new'

  const renderSummaryStage = () => {
    const canOpenAgainFree = state.packTimer.freePacks > 0;
    const canOpenAgainVp = state.vitalPoints >= PACK_COST_VP;
    const canOpenAgain10 = state.vitalPoints >= PACK_COST_VP * 10;

    const urCount = pulledItems.filter((x) => x.card.rarity === 'UR').length;
    const arCount = pulledItems.filter((x) => x.card.rarity === 'AR').length;
    const exCount = pulledItems.filter((x) => x.card.rarity === 'EX').length;
    const newCount = pulledItems.filter((x) => x.isNew).length;

    const sortedItems = isMulti
      ? [...pulledItems].sort((a, b) => (b.rank - a.rank) || ((b.isNew ? 1 : 0) - (a.isNew ? 1 : 0)))
      : pulledItems;

    const filteredItems = sortedItems.filter((x) => {
      if (summaryFilter === 'high') return x.rank >= 4;
      if (summaryFilter === 'new') return x.isNew;
      return true;
    });

    overlay.innerHTML = `
      <div class="pack-summary-stage ${isMulti ? 'is-multi' : ''}">
        <h2 class="summary-title">${isMulti ? `🔥 10連開封結果（計${pulledItems.length}枚）` : `開封結果（${pack.name}）`}</h2>
        <div class="summary-stats-pills">
          ${urCount > 0 ? `<span class="ssp-pill is-ur">🏆LR ×${urCount}</span>` : ''}
          ${arCount > 0 ? `<span class="ssp-pill is-ar">★★SP ×${arCount}</span>` : ''}
          ${exCount > 0 ? `<span class="ssp-pill is-ex">★APEX ×${exCount}</span>` : ''}
          ${newCount > 0 ? `<span class="ssp-pill is-new">🆕 NEW ×${newCount}</span>` : ''}
          ${earnedDust > 0 ? `<span class="ssp-pill is-dust">✨ 還元 +${earnedDust} pt</span>` : ''}
        </div>
        ${isMulti ? `
          <div class="summary-filter-bar">
            <button class="filter-chip ${summaryFilter === 'all' ? 'active' : ''}" data-sf="all">すべて (${pulledItems.length})</button>
            <button class="filter-chip ${summaryFilter === 'high' ? 'active' : ''}" data-sf="high">🌟 高レア (${urCount + arCount + exCount})</button>
            <button class="filter-chip ${summaryFilter === 'new' ? 'active' : ''}" data-sf="new">🆕 NEW (${newCount})</button>
          </div>
        ` : ''}
        <div class="summary-grid ${isMulti ? 'is-multi-grid' : ''}" id="summaryGrid"></div>
        <div class="summary-actions">
          ${isMulti
            ? (canOpenAgain10
                ? `<button class="btn-gold" id="openAgain10Btn">🔥 もう10連開封する（${PACK_COST_VP * 10} VP / 残 ${state.vitalPoints} VP）</button>`
                : `<button class="btn-secondary" disabled>10連には ${PACK_COST_VP * 10} VP 必要（残 ${state.vitalPoints} VP）</button>`)
            : (canOpenAgainFree
                ? `<button class="btn-primary" id="openAgainFreeBtn">もう1パック開封（無料 残り${state.packTimer.freePacks}）</button>`
                : canOpenAgainVp
                  ? `<button class="btn-primary" id="openAgainVpBtn">もう1パック開封（${PACK_COST_VP} VP）</button>`
                  : '')}
          <button class="btn-secondary" id="closePackBtn">閉じる</button>
        </div>
      </div>
    `;

    overlay.querySelectorAll('[data-sf]').forEach((btn) => {
      btn.addEventListener('click', () => {
        SFX.tap();
        summaryFilter = btn.dataset.sf;
        renderSummaryStage();
      });
    });

    const grid = overlay.querySelector('#summaryGrid');
    if (filteredItems.length === 0) {
      grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;color:#94A3B8;font-size:12px;padding:18px 0;">該当するカードはありません</div>`;
    } else {
      filteredItems.forEach(({ card, isNew }) => {
        const wrap = document.createElement('div');
        wrap.className = 'summary-item';
        if (isNew) {
          const tag = document.createElement('span');
          tag.className = 'mini-new-tag';
          tag.textContent = 'NEW';
          wrap.appendChild(tag);
        }
        const el = renderCardElement(card, {
          size: 'sm',
          tilt: false,
          flairTier: getFlairTier(state, card.id)
        });
        el.addEventListener('click', () => onInspectCard?.(card));
        wrap.appendChild(el);
        grid.appendChild(wrap);
      });
    }

    const close = () => {
      overlay.remove();
      onComplete?.();
    };
    overlay.querySelector('#closePackBtn').addEventListener('click', close);
    overlay.querySelector('#openAgainFreeBtn')?.addEventListener('click', () => {
      overlay.remove();
      onComplete?.();
      startPackOpeningOverlay({ state, packId, useFree: true, packCount: 1, onComplete, onInspectCard });
    });
    overlay.querySelector('#openAgainVpBtn')?.addEventListener('click', () => {
      overlay.remove();
      onComplete?.();
      startPackOpeningOverlay({ state, packId, useFree: false, packCount: 1, onComplete, onInspectCard });
    });
    overlay.querySelector('#openAgain10Btn')?.addEventListener('click', () => {
      overlay.remove();
      onComplete?.();
      startPackOpeningOverlay({ state, packId, useFree: false, packCount: 10, onComplete, onInspectCard });
    });
  };

  renderRipStage();
  return true;
}
