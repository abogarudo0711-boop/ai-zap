/**
 * typeChartModal.js
 * 属性優越（5属性ループ・弱点+20）＆ 状態異常3種をアプリ内どこからでも即確認できるガイドUI
 */
import { ELEMENTS, STATUS_INFO, WEAKNESS_BONUS } from '../data/cards.js?v=76';
import { SFX } from './sound.js';

// 優越ループ順（左の属性が右の属性に対して有利：+20ダメージ）
// 🔥パンプ ▶ 😈チート ▶ 🌿ニュートリ ▶ ⚡メタボ ▶ 💧リカバリー ▶ 🔥パンプ
const ADVANTAGE_CYCLE = ['pump', 'cheat', 'nutri', 'metabo', 'recovery'];

/** バトルタブ・デッキ編成の上部に置く1行ミニ優越バー（クリックで詳細図モーダルを開く） */
export function buildTypeMiniStripHtml(id = 'openTypeMiniStrip') {
  return `
    <button class="type-mini-strip" id="${id}" type="button" title="タップで詳しい属性相性図を開く">
      <span class="tms-title">属性優越 +${WEAKNESS_BONUS}</span>
      <span class="tms-chain">
        <span style="color:#FB923C">🔥</span>▶<span style="color:#C084FC">😈</span>▶<span style="color:#34D399">🌿</span>▶<span style="color:#FBBF24">⚡</span>▶<span style="color:#22D3EE">💧</span>▶<span style="color:#FB923C">🔥</span>
      </span>
      <span class="tms-more">詳細 ▸</span>
    </button>
  `;
}

/** 五角形ループSVG図＋各属性の有利/弱点一覧＋状態異常早見表モーダル */
export function openTypeChartModal() {
  document.querySelector('.type-chart-modal')?.remove();

  // 五角形の5頂点座標（中心 160, 126 / 半径 86）
  const nodes = [
    { id: 'pump',     x: 160, y: 38 },
    { id: 'cheat',    x: 246, y: 100 },
    { id: 'nutri',    x: 213, y: 198 },
    { id: 'metabo',   x: 107, y: 198 },
    { id: 'recovery', x: 74,  y: 100 }
  ];

  // 各頂点から次の頂点へ向かう矢印セグメントを計算（円半径27px分だけ内側へオフセット）
  const arrowsSvg = nodes.map((from, idx) => {
    const to = nodes[(idx + 1) % nodes.length];
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const len = Math.hypot(dx, dy);
    const ux = dx / len;
    const uy = dy / len;
    const sx = from.x + ux * 31;
    const sy = from.y + uy * 31;
    const ex = to.x - ux * 34;
    const ey = to.y - uy * 34;
    const el = ELEMENTS[from.id];
    return `<line x1="${sx.toFixed(1)}" y1="${sy.toFixed(1)}" x2="${ex.toFixed(1)}" y2="${ey.toFixed(1)}" stroke="${el.color}" stroke-width="3.2" stroke-linecap="round" marker-end="url(#tcArrow)"/>`;
  }).join('');

  const nodesSvg = nodes.map((n) => {
    const el = ELEMENTS[n.id];
    return `
      <g>
        <circle cx="${n.x}" cy="${n.y}" r="27" fill="#0F172A" stroke="${el.color}" stroke-width="3"/>
        <text x="${n.x}" y="${n.y - 2}" text-anchor="middle" font-size="18">${el.icon}</text>
        <text x="${n.x}" y="${n.y + 15}" text-anchor="middle" font-size="9.5" font-weight="900" fill="${el.badge}">${el.name}</text>
      </g>
    `;
  }).join('');

  const rowsHtml = ADVANTAGE_CYCLE.map((id, idx) => {
    const el = ELEMENTS[id];
    const strongAgainst = ELEMENTS[ADVANTAGE_CYCLE[(idx + 1) % ADVANTAGE_CYCLE.length]];
    const weakTo = ELEMENTS[ADVANTAGE_CYCLE[(idx + ADVANTAGE_CYCLE.length - 1) % ADVANTAGE_CYCLE.length]];
    return `
      <div class="tc-row">
        <div class="tc-self" style="border-color:${el.color}66;background:${el.color}1F;color:${el.badge}">
          ${el.icon} ${el.name}
        </div>
        <div class="tc-rel">
          <span class="tc-strong">有利(+${WEAKNESS_BONUS})：<strong>${strongAgainst.icon}${strongAgainst.name}</strong></span>
          <span class="tc-weak">弱点(被+${WEAKNESS_BONUS})：<strong>${weakTo.icon}${weakTo.name}</strong></span>
        </div>
      </div>
    `;
  }).join('');

  const statusHtml = Object.values(STATUS_INFO).map((st) => `
    <div class="tc-status-row">
      <span class="tc-status-badge" style="color:${st.color};border-color:${st.color}66;background:${st.color}1C">${st.icon} ${st.name}</span>
      <span class="tc-status-desc">${st.desc}</span>
    </div>
  `).join('');

  const modal = document.createElement('div');
  modal.className = 'detail-modal type-chart-modal';
  modal.innerHTML = `
    <div class="detail-dialog type-chart-dialog">
      <button class="detail-close" id="tcCloseX">✕</button>
      <h2 class="section-title" style="margin-bottom:2px;">🔥 属性優越（相性）一覧</h2>
      <div class="section-sub" style="text-align:center;">矢印の先の属性へ攻撃すると <strong>弱点ダメージ +${WEAKNESS_BONUS}</strong>！</div>

      <div class="tc-diagram-wrap">
        <svg viewBox="0 0 320 240" width="100%" aria-label="5属性優越ループ図">
          <defs>
            <marker id="tcArrow" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#FDE047"/>
            </marker>
          </defs>
          <circle cx="160" cy="126" r="88" fill="none" stroke="rgba(148,163,184,0.14)" stroke-width="1.5" stroke-dasharray="4 4"/>
          <text x="160" y="122" text-anchor="middle" font-size="11" font-weight="900" fill="#FDE047">弱点攻撃</text>
          <text x="160" y="139" text-anchor="middle" font-size="15" font-weight="900" fill="#FFFFFF">+${WEAKNESS_BONUS} DMG</text>
          ${arrowsSvg}
          ${nodesSvg}
        </svg>
      </div>

      <div class="tc-table">
        ${rowsHtml}
        <div class="tc-row">
          <div class="tc-self" style="border-color:#FB718566;background:#FB718522;color:#FDA4AF">
            📣 サポート
          </div>
          <div class="tc-rel">
            <span class="tc-neutral">独立カテゴリ（属性なし・1ターンに1枚使用）</span>
          </div>
        </div>
        <div class="tc-row">
          <div class="tc-self" style="border-color:#38BDF866;background:#38BDF822;color:#7DD3FC">
            🔧 ギア道具
          </div>
          <div class="tc-rel">
            <span class="tc-neutral">独立カテゴリ（属性なし・1ターンに何度でも使用可）</span>
          </div>
        </div>
      </div>

      <div class="tc-status-box">
        <div class="tc-status-title">💫 状態異常 3種 早見表</div>
        ${statusHtml}
      </div>

      <button class="btn-secondary" id="tcCloseBtn">閉じる</button>
    </div>
  `;
  document.body.appendChild(modal);

  const close = () => {
    SFX.tap();
    modal.remove();
  };
  modal.querySelector('#tcCloseX').addEventListener('click', close);
  modal.querySelector('#tcCloseBtn').addEventListener('click', close);
  modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
}
