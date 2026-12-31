/**
 * cardRenderer.js
 * 方式A（イラスト＋プログラム自動合成）および将来の方式D（多層3D飛び出し）対応カード描画
 * - 絵文字アイコン画像を完全廃止し、全カードをイラスト表示へ統一
 * - リーダー / ベース / ビルド / APEX / サポート / ギア を最上部リボン＆専用枠色で明確に区別
 */
import { RARITIES, WEAKNESS_BONUS, getCardById, getCardVisualMeta, getWeaknessElement, isForbiddenCard } from '../data/cards.js?v=78';
import { buildVectorArt } from '../data/vectorArt.js';

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getCardKindInfo(card) {
  if (card.type === 'leader') {
    return { cls: 'vt-kind-leader', label: '👑 LEADER', short: 'リーダー', isHtmlLabel: false };
  }
  if (card.type === 'support') {
    return { cls: 'vt-kind-support', label: '📣 サポート', short: '1ターン1枚', isHtmlLabel: false };
  }
  if (card.type === 'gear') {
    return { cls: 'vt-kind-gear', label: '🔧 ギア', short: '何度でもOK', isHtmlLabel: false };
  }
  if (card.stage === 'stage1') {
    if (card.isEx) {
      return {
        cls: 'vt-kind-stage1',
        label: '<span class="vt-ex-badge">APEX</span><span class="vt-ribbon-stage">ビルド</span>',
        short: 'APEXバイタリア',
        isHtmlLabel: true
      };
    }
    return { cls: 'vt-kind-stage1', label: '⬆ ビルド', short: 'ビルドバイタリア', isHtmlLabel: false };
  }
  if (card.isEx) {
    return {
      cls: 'vt-kind-basic',
      label: '<span class="vt-ex-badge">APEX</span><span class="vt-ribbon-stage">ベース</span>',
      short: 'APEXバイタリア',
      isHtmlLabel: true
    };
  }
  return { cls: 'vt-kind-basic', label: 'ベース', short: 'ベースバイタリア', isHtmlLabel: false };
}

export function renderCardElement(card, options = {}) {
  const {
    size = 'md',        // 'sm' | 'md' | 'lg'
    locked = false,
    tilt = false,
    hasFlair = false,
    flairTier = null,
    hpOverride = null,
    maxHpOverride = null,
    badgeText = ''
  } = options;

  const resolvedFlair = flairTier !== null
    ? Number(flairTier) || 0
    : (hasFlair === true ? 1 : Number(hasFlair) || 0);

  const el = getCardVisualMeta(card);
  const rar = RARITIES[card.rarity] || RARITIES.C;
  const kind = getCardKindInfo(card);
  const isExUnit = card.type === 'unit' && Boolean(card.isEx);
  const art = card.art || { mode: 'single', holoStyle: 'none', frameStyle: 'standard' };
  const frameStyle = art.frameStyle || 'standard';
  const holoStyle = art.holoStyle || 'none';
  const colorClass = card.type === 'support'
    ? 'vt-el-support'
    : card.type === 'gear'
      ? 'vt-el-gear'
      : `vt-el-${card.element || 'gear'}`;

  const root = document.createElement('div');
  root.className = [
    'vt-card',
    `size-${size}`,
    kind.cls,
    colorClass,
    isExUnit ? 'vt-is-ex' : '',
    `vt-frame-${frameStyle}`,
    `vt-holo-${holoStyle}`,
    locked ? 'is-locked' : '',
    !locked && resolvedFlair === 1 ? 'has-flair' : '',
    !locked && resolvedFlair >= 2 ? 'has-premier' : ''
  ].filter(Boolean).join(' ');
  root.dataset.cardId = card.id;
  root.dataset.artMode = art.mode || 'single';

  // --- 背景アート層（全カードイラスト表示 ＋ Phase 2 方式D 多層レイヤー対応） ---
  let bgHtml = '';
  let subjectHtml = '';
  let fxHtml = '';

  if (art.mode === 'layered' && art.layers) {
    bgHtml = art.layers.bg ? `<img class="vt-art-img" src="${art.layers.bg}" alt="">` : buildVectorArt(card);
    if (art.layers.subject) subjectHtml = `<img class="vt-art-img" src="${art.layers.subject}" alt="${escapeHtml(card.name)}">`;
    if (art.layers.fx) fxHtml = `<img class="vt-art-img" src="${art.layers.fx}" alt="">`;
  } else if (art.mode === 'single' && art.image) {
    bgHtml = `<img class="vt-art-img" src="${art.image}" alt="${escapeHtml(card.name)}" loading="lazy">`;
  } else {
    bgHtml = buildVectorArt(card);
  }

  // --- リボン右端（バイタリアはHP、リーダーはリーダーHP、サポート/ギアは使用回数） ---
  const displayHp = hpOverride !== null ? `${hpOverride}/${maxHpOverride || card.hp}` : card.hp;
  let ribbonRight = kind.short;
  if (card.type === 'unit') {
    ribbonRight = `HP ${displayHp}`;
  } else if (card.type === 'leader') {
    ribbonRight = `HP ${card.leaderHp ?? 280}`;
  }

  // --- カード表示名（APEXバイタリアは末尾のAPEXを独立メタリックロゴへ分離して省略を防止！） ---
  const displayName = isExUnit
    ? String(card.name || '').replace(/\s*(APEX|EX)$/, '')
    : card.name;
  const nameExMarkHtml = isExUnit ? '<span class="vt-name-ex-mark">APEX</span>' : '';

  // --- ビルド元ラベル（ビルドバイタリアは誰からビルドするか明記！） ---
  let evolveBarHtml = '';
  if (card.type === 'unit' && card.stage === 'stage1' && card.evolvesFrom) {
    const pre = getCardById(card.evolvesFrom);
    if (pre) {
      evolveBarHtml = isExUnit
        ? `<div class="vt-evolve-from-bar">✦ APEXビルド元：${escapeHtml(pre.name)}</div>`
        : `<div class="vt-evolve-from-bar">ビルド元：${escapeHtml(pre.name)}</div>`;
    }
  }

  // --- 下部テキスト領域 ---
  let bodyHtml = '';
  if (card.type === 'unit') {
    const moves = (card.moves || []).slice(0, size === 'sm' ? 1 : 2);
    bodyHtml = moves.map((m) => `
      <div class="vt-move-row">
        <span class="vt-move-cost">${m.cost === 0 ? '⚡0' : '⚡'.repeat(m.cost)}</span>
        <span class="vt-move-name">${escapeHtml(m.name)}</span>
        <span class="vt-move-dmg">${m.damage}</span>
      </div>
    `).join('');
  } else if (card.type === 'leader') {
    const isPassive = Boolean(card.isPassiveLeader || card.zoneCost === 0);
    bodyHtml = `
      <div class="vt-card-desc">
        <strong style="color:${isPassive ? '#5EEAD4' : '#FDE047'};">${isPassive ? '⚡ 常時' : '🌟'} ${escapeHtml(card.zoneName)}</strong><br>
        ${escapeHtml(card.zoneDesc)}
      </div>
    `;
  } else {
    bodyHtml = `<div class="vt-card-desc">${escapeHtml(card.desc)}</div>`;
  }

  const weakEl = card.type === 'unit' ? getWeaknessElement(card.element) : null;
  const forbidden = isForbiddenCard(card);
  const retCost = card.type === 'unit' ? (card.retreatCost ?? 1) : null;
  const retreatTagHtml = retCost !== null ? `<span class="vt-retreat-tag">交代⚡${retCost}</span>` : '';
  const footRight = badgeText
    ? escapeHtml(badgeText)
    : card.type === 'leader'
      ? `ZONE ${card.zoneCost ?? 6}`
      : forbidden
        ? `<span class="vt-forbidden-tag">🚫禁断・1枚制限</span>`
        : weakEl
          ? `<span class="vt-foot-pills">${retreatTagHtml}<span class="vt-weak-tag">弱${weakEl.icon}+${WEAKNESS_BONUS}</span></span>`
          : kind.short;

  const ribbonLeftHtml = kind.isHtmlLabel
    ? `<span class="vt-ribbon-left">${kind.label}</span>`
    : `<span>${escapeHtml(kind.label)}</span>`;

  root.innerHTML = `
    <div class="vt-card-inner">
      <div class="vt-layer-bg">${bgHtml}</div>
      <div class="vt-layer-subject">${subjectHtml}</div>
      <div class="vt-layer-fx">${fxHtml}</div>
      ${isExUnit ? '<div class="vt-layer-ex-frame"></div>' : ''}
      <div class="vt-layer-holo"></div>
      <div class="vt-layer-premier">
        <span class="vt-pr-spectrum"></span>
        <span class="vt-pr-sheen"></span>
      </div>
      <div class="vt-layer-holo-craft">
        <span class="vt-hc-shard vt-hc-a"></span>
        <span class="vt-hc-shard vt-hc-b"></span>
        <span class="vt-hc-shard vt-hc-c"></span>
        <span class="vt-hc-lines"></span>
      </div>
      <div class="vt-layer-ui">
        <div class="vt-card-top">
          <div class="vt-kind-ribbon">
            ${ribbonLeftHtml}
            <span class="vt-ribbon-right">${escapeHtml(ribbonRight)}</span>
          </div>
          <div class="vt-card-head">
            <div class="vt-card-title-wrap">
              <span class="vt-el-dot">${el.icon}</span>
              <span class="vt-card-name">${escapeHtml(displayName)}</span>
              ${nameExMarkHtml}
            </div>
          </div>
          ${evolveBarHtml}
        </div>
        <div class="vt-card-body">
          ${bodyHtml}
          <div class="vt-card-foot">
            <span class="vt-rarity-tag" style="color:${rar.color};">${rar.symbol}</span>
            <span class="vt-stage-tag">${footRight}</span>
          </div>
        </div>
      </div>
    </div>
  `;

  if (tilt && !locked) {
    attachCardTilt(root);
  }
  return root;
}

export function attachCardTilt(cardEl) {
  const maxDeg = 16;

  const update = (clientX, clientY) => {
    const rect = cardEl.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const px = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const py = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    const ry = (px - 0.5) * 2 * maxDeg;
    const rx = (0.5 - py) * 2 * maxDeg;
    const hue = Math.round(((px - 0.5) * 260) + ((py - 0.5) * 140));
    const strength = Math.min(1, Math.hypot(px - 0.5, py - 0.5) * 2.1);
    cardEl.classList.add('is-tilting');
    cardEl.style.setProperty('--rx', `${rx.toFixed(2)}deg`);
    cardEl.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
    cardEl.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
    cardEl.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
    cardEl.style.setProperty('--tilt-hue', `${hue}deg`);
    cardEl.style.setProperty('--tilt-strength', strength.toFixed(2));
  };

  const reset = () => {
    cardEl.classList.remove('is-tilting');
    cardEl.style.setProperty('--rx', '0deg');
    cardEl.style.setProperty('--ry', '0deg');
    cardEl.style.setProperty('--mx', '50%');
    cardEl.style.setProperty('--my', '50%');
    cardEl.style.setProperty('--tilt-hue', '0deg');
    cardEl.style.setProperty('--tilt-strength', '0');
  };

  cardEl.addEventListener('pointermove', (e) => update(e.clientX, e.clientY));
  cardEl.addEventListener('pointerleave', reset);
  cardEl.addEventListener('pointercancel', reset);
}
