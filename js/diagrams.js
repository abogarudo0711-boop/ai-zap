// 高解像度 2コマ連続フォーム図解エンジン（全35種目対応）＆ 正面・背面アナトミカル筋肉マップ
import { MUSCLE_LABELS, EQUIPMENT_MAP } from './exercises.js';

// ==================== 人体パーツ描画ヘルパー ====================
// 奥の肢体と手前の肢体で明度差＋関節ジョイントを付け、立体感と姿勢角度を明確にする
const C_FRONT = '#f1f5f9';
const C_BACK = '#64748b';
const C_TORSO = '#cbd5e1';
const C_JOINT = '#0f172a';
const C_FLOOR = '#334155';
const C_GEAR = '#94a3b8';

function panelFrame(x, title, accent) {
  return `
    <rect x="${x}" y="8" width="238" height="176" rx="14" fill="#0d1629" stroke="rgba(148,163,184,0.22)" stroke-width="1.2"/>
    <rect x="${x + 10}" y="15" width="218" height="22" rx="11" fill="rgba(15,23,42,0.88)" stroke="${accent}" stroke-opacity="0.45" stroke-width="1"/>
    <text x="${x + 119}" y="30" fill="${accent}" font-size="11" font-weight="800" text-anchor="middle">${title}</text>
  `;
}

function floorLine(ox, y = 160) {
  return `<line x1="${ox + 16}" y1="${y}" x2="${ox + 222}" y2="${y}" stroke="${C_FLOOR}" stroke-width="2.2" stroke-linecap="round" stroke-dasharray="6 4"/>`;
}

function barRig(ox) {
  return `
    <line x1="${ox + 42}" y1="46" x2="${ox + 196}" y2="46" stroke="#cbd5e1" stroke-width="5" stroke-linecap="round"/>
    <line x1="${ox + 48}" y1="46" x2="${ox + 48}" y2="174" stroke="#334155" stroke-width="4"/>
    <line x1="${ox + 190}" y1="46" x2="${ox + 190}" y2="174" stroke="#334155" stroke-width="4"/>
  `;
}

function limb(x1, y1, x2, y2, w = 9, color = C_FRONT) {
  return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="${w}" stroke-linecap="round"/>`;
}

function torso(x1, y1, x2, y2, w = 17, color = C_TORSO) {
  return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="${w}" stroke-linecap="round"/>`;
}

function head(cx, cy, r = 11) {
  return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${C_FRONT}" stroke="#1e293b" stroke-width="1.5"/>`;
}

function joint(cx, cy, r = 3.2, color = '#2dd4bf') {
  return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${C_JOINT}" stroke="${color}" stroke-width="1.8"/>`;
}

function glow(cx, cy, rx, ry, accent, rot = 0) {
  const tf = rot ? ` transform="rotate(${rot} ${cx} ${cy})"` : '';
  return `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${accent}" fill-opacity="0.22" stroke="${accent}" stroke-width="1.8" stroke-dasharray="3 2"${tf}/>`;
}

function arrow(x1, y1, x2, y2, accent) {
  const ang = Math.atan2(y2 - y1, x2 - x1);
  const hl = 8;
  const ax1 = x2 - hl * Math.cos(ang - 0.55);
  const ay1 = y2 - hl * Math.sin(ang - 0.55);
  const ax2 = x2 - hl * Math.cos(ang + 0.55);
  const ay2 = y2 - hl * Math.sin(ang + 0.55);
  return `
    <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${accent}" stroke-width="2.6" stroke-linecap="round"/>
    <polyline points="${ax1.toFixed(1)},${ay1.toFixed(1)} ${x2},${y2} ${ax2.toFixed(1)},${ay2.toFixed(1)}" fill="none" stroke="${accent}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
  `;
}

// ==================== 全35種目の2コマ（開始 → 動作）図解 ====================
function getPosePair(pose, accent) {
  const L = 8;   // 左パネル原点X
  const R = 274; // 右パネル原点X

  const map = {
    // 1. ドローイン
    supine_belly: {
      step1: '① 仰向けで鼻から吸う',
      step2: '② 7秒吐いてお腹を薄く',
      tip: '腰の隙間を床に軽く押し当て、肩の力を抜いて下腹だけを引き込む',
      left: `
        ${floorLine(L)}
        ${head(L + 46, 146)}
        ${torso(L + 60, 150, L + 132, 150, 16)}
        ${limb(L + 132, 150, L + 166, 118, 9, C_BACK)}${limb(L + 166, 118, L + 188, 155, 8, C_BACK)}
        ${limb(L + 132, 150, L + 172, 114, 10, C_FRONT)}${limb(L + 172, 114, L + 196, 155, 9, C_FRONT)}
        ${limb(L + 74, 150, L + 116, 146, 7, C_FRONT)}
        ${glow(L + 106, 143, 20, 10, '#38bdf8')}
        ${arrow(L + 106, 134, L + 106, 116, '#38bdf8')}
      `,
      right: `
        ${floorLine(R)}
        ${head(R + 46, 146)}
        ${torso(R + 60, 152, R + 132, 152, 14)}
        ${limb(R + 132, 152, R + 166, 118, 9, C_BACK)}${limb(R + 166, 118, R + 188, 155, 8, C_BACK)}
        ${limb(R + 132, 152, R + 172, 114, 10, C_FRONT)}${limb(R + 172, 114, R + 196, 155, 9, C_FRONT)}
        ${glow(R + 106, 150, 22, 8, accent)}
        ${arrow(R + 106, 122, R + 106, 142, accent)}
      `
    },

    // 2. デッドバグ
    dead_bug: {
      step1: '① 手足を90度に浮かせる',
      step2: '② 対角の手足をゆっくり伸ばす',
      tip: '伸ばす瞬間も「腰が床から浮かない」位置で止めるのが鉄則',
      left: `
        ${floorLine(L)}
        ${head(L + 52, 146)}
        ${torso(L + 66, 150, L + 136, 150, 16)}
        ${limb(L + 80, 148, L + 80, 102, 8, C_FRONT)}
        ${limb(L + 136, 150, L + 138, 112, 10, C_FRONT)}${limb(L + 138, 112, L + 174, 112, 9, C_FRONT)}
        ${joint(L + 138, 112, 3, accent)}
        ${glow(L + 108, 150, 18, 8, accent)}
      `,
      right: `
        ${floorLine(R)}
        ${head(R + 60, 146)}
        ${torso(R + 74, 150, R + 144, 150, 16)}
        ${limb(R + 88, 148, R + 88, 104, 7, C_BACK)}
        ${limb(R + 88, 148, R + 34, 134, 8, accent)}
        ${limb(R + 144, 150, R + 146, 114, 9, C_BACK)}${limb(R + 146, 114, R + 178, 114, 8, C_BACK)}
        ${limb(R + 144, 150, R + 216, 138, 9, accent)}
        ${glow(R + 112, 150, 20, 8, accent)}
        ${arrow(R + 190, 120, R + 218, 128, accent)}
      `
    },

    // 3. プランク
    plank: {
      step1: '① 肩の真下に肘をセット',
      step2: '② 頭〜かかと一直線キープ',
      tip: '腰が落ちたりお尻が上がりすぎない一直線。きつい日は膝つきでOK',
      left: `
        ${floorLine(L)}
        ${head(L + 54, 108)}
        ${torso(L + 68, 116, L + 144, 132, 16)}
        ${limb(L + 144, 132, L + 202, 154, 10, C_FRONT)}
        ${limb(L + 74, 120, L + 70, 155, 9, C_FRONT)}${limb(L + 70, 155, L + 98, 155, 8, C_FRONT)}
        ${joint(L + 74, 120, 3.2, accent)}${joint(L + 70, 155, 3.2, accent)}
        <line x1="${L + 72}" y1="112" x2="${L + 72}" y2="158" stroke="${accent}" stroke-width="1.5" stroke-dasharray="3 2"/>
      `,
      right: `
        ${floorLine(R)}
        <line x1="${R + 50}" y1="96" x2="${R + 212}" y2="144" stroke="${accent}" stroke-width="2" stroke-dasharray="5 3"/>
        ${head(R + 54, 106)}
        ${torso(R + 68, 114, R + 144, 132, 16)}
        ${limb(R + 144, 132, R + 206, 154, 10, C_FRONT)}
        ${limb(R + 74, 118, R + 70, 155, 9, C_FRONT)}${limb(R + 70, 155, R + 98, 155, 8, C_FRONT)}
        ${glow(R + 114, 126, 26, 10, accent, 14)}
        ${arrow(R + 116, 150, R + 116, 136, accent)}
      `
    },

    // 4. サイドプランク
    side_plank: {
      step1: '① 横向きで肘を肩の下に',
      step2: '② 下の脇腹を持ち上げキープ',
      tip: '両膝を曲げた姿勢で頭〜膝まで一直線。途中で左右入れ替え',
      left: `
        ${floorLine(L)}
        ${head(L + 58, 116)}
        ${torso(L + 72, 126, L + 148, 152, 15)}
        ${limb(L + 148, 152, L + 196, 154, 10, C_FRONT)}
        ${limb(L + 76, 130, L + 72, 155, 8, C_FRONT)}
      `,
      right: `
        ${floorLine(R)}
        ${head(R + 58, 96)}
        ${torso(R + 72, 106, R + 150, 128, 16)}
        ${limb(R + 150, 128, R + 196, 154, 10, C_FRONT)}
        ${limb(R + 76, 110, R + 72, 155, 9, C_FRONT)}${limb(R + 72, 155, R + 96, 155, 7, C_FRONT)}
        ${glow(R + 116, 122, 22, 9, accent, 15)}
        ${arrow(R + 116, 152, R + 116, 132, accent)}
      `
    },

    // 5. 肩甲骨はがし W-Y
    scapula_wy: {
      step1: '① 両腕をY字にバンザイ',
      step2: '② 肘を引き下げW字で寄せる',
      tip: '耳と肩を離したまま、左右の肩甲骨でペンを挟むイメージ',
      left: `
        ${head(L + 119, 68, 12)}
        ${torso(L + 119, 86, L + 119, 154, 24)}
        ${limb(L + 106, 92, L + 70, 56, 9, C_FRONT)}
        ${limb(L + 132, 92, L + 168, 56, 9, C_FRONT)}
        ${arrow(L + 74, 72, L + 86, 94, accent)}
        ${arrow(L + 164, 72, L + 152, 94, accent)}
      `,
      right: `
        ${head(R + 119, 68, 12)}
        ${torso(R + 119, 86, R + 119, 154, 24)}
        ${limb(R + 106, 92, R + 78, 118, 9, accent)}${limb(R + 78, 118, R + 68, 86, 8, accent)}
        ${limb(R + 132, 92, R + 160, 118, 9, accent)}${limb(R + 160, 118, R + 170, 86, 8, accent)}
        ${glow(R + 119, 102, 22, 14, accent)}
        ${arrow(R + 94, 102, R + 110, 102, accent)}${arrow(R + 144, 102, R + 128, 102, accent)}
      `
    },

    // 6. 胸椎オープン
    thoracic_open: {
      step1: '① 横向きで両膝90度・両手合わせ',
      step2: '② 上の腕を大きく反対側へ開く',
      tip: '膝が床から浮かない範囲で胸と背骨をしなやかにひねる',
      left: `
        ${floorLine(L)}
        ${head(L + 76, 136)}
        ${torso(L + 88, 140, L + 152, 144, 15)}
        ${limb(L + 152, 144, L + 178, 124, 9, C_FRONT)}${limb(L + 178, 124, L + 202, 148, 8, C_FRONT)}
        ${limb(L + 102, 138, L + 146, 120, 8, C_FRONT)}
      `,
      right: `
        ${floorLine(R)}
        ${head(R + 82, 138)}
        ${torso(R + 94, 142, R + 154, 146, 15)}
        ${limb(R + 154, 146, R + 180, 126, 9, C_BACK)}${limb(R + 180, 126, R + 202, 150, 8, C_BACK)}
        ${limb(R + 106, 140, R + 148, 124, 7, C_BACK)}
        ${limb(R + 106, 140, R + 50, 96, 9, accent)}
        <path d="M ${R + 142} 112 Q ${R + 102} 66 ${R + 58} 88" fill="none" stroke="${accent}" stroke-width="2.4" stroke-dasharray="4 3"/>
        ${glow(R + 102, 130, 18, 12, accent)}
      `
    },

    // 7. ウォールエンジェル
    wall_angel: {
      step1: '① 後頭部・背中・お尻を壁へ',
      step2: '② 手の甲を壁に沿わせ上下',
      tip: '腰が反らないように軽くお腹を締めて、壁をなぞるようにスライド',
      left: `
        <line x1="${L + 82}" y1="46" x2="${L + 82}" y2="168" stroke="#475569" stroke-width="5"/>
        ${head(L + 100, 64, 11)}
        ${torso(L + 100, 80, L + 100, 128, 16)}
        ${limb(L + 100, 128, L + 114, 164, 10, C_FRONT)}
        ${limb(L + 100, 92, L + 126, 96, 8, C_FRONT)}${limb(L + 126, 96, L + 126, 70, 8, C_FRONT)}
      `,
      right: `
        <line x1="${R + 82}" y1="46" x2="${R + 82}" y2="168" stroke="#475569" stroke-width="5"/>
        ${head(R + 100, 64, 11)}
        ${torso(R + 100, 80, R + 100, 128, 16)}
        ${limb(R + 100, 128, R + 114, 164, 10, C_FRONT)}
        ${limb(R + 100, 92, R + 118, 70, 8, accent)}${limb(R + 118, 70, R + 122, 48, 8, accent)}
        ${glow(R + 100, 94, 14, 16, accent)}
        ${arrow(R + 148, 98, R + 148, 56, accent)}
      `
    },

    // 8. 首・大胸筋リセット
    neck_stretch: {
      step1: '① 片手を後ろへ・背筋伸ばす',
      step2: '② 頭を斜めへやさしく傾ける',
      tip: '強く引っ張らず、頭の重み＋長い吐息で首筋〜鎖骨をゆるめる',
      left: `
        ${head(L + 119, 70, 14)}
        ${torso(L + 119, 90, L + 119, 158, 26)}
        ${limb(L + 104, 98, L + 98, 142, 9, C_FRONT)}
        ${limb(L + 134, 98, L + 140, 142, 9, C_FRONT)}
      `,
      right: `
        ${head(R + 132, 74, 14)}
        ${torso(R + 119, 92, R + 119, 158, 26)}
        ${limb(R + 104, 100, R + 108, 142, 9, C_BACK)}
        ${limb(R + 134, 100, R + 160, 86, 8, C_FRONT)}${limb(R + 160, 86, R + 142, 64, 8, C_FRONT)}
        ${glow(R + 110, 84, 14, 10, accent, -25)}
        ${arrow(R + 148, 54, R + 168, 70, accent)}
      `
    },

    // 9. キャット＆カウ
    cat_cow: {
      step1: '① 吐きながら背中を高く丸める',
      step2: '② 吸いながら胸を前へ開く',
      tip: '呼吸に合わせて背骨を1節ずつ動かすイメージでゆっくり8往復',
      left: `
        ${floorLine(L)}
        ${head(L + 66, 120, 10)}
        <path d="M ${L + 78} 114 Q ${L + 118} 76 ${L + 162} 116" fill="none" stroke="${accent}" stroke-width="15" stroke-linecap="round"/>
        ${limb(L + 80, 116, L + 78, 156, 8, C_FRONT)}
        ${limb(L + 160, 118, L + 160, 156, 9, C_FRONT)}${limb(L + 160, 156, L + 186, 156, 8, C_FRONT)}
        ${arrow(L + 119, 104, L + 119, 74, accent)}
      `,
      right: `
        ${floorLine(R)}
        ${head(R + 66, 96, 10)}
        <path d="M ${R + 78} 106 Q ${R + 120} 130 ${R + 162} 112" fill="none" stroke="${C_TORSO}" stroke-width="15" stroke-linecap="round"/>
        ${limb(R + 80, 108, R + 78, 156, 8, C_FRONT)}
        ${limb(R + 160, 114, R + 160, 156, 9, C_FRONT)}${limb(R + 160, 156, R + 186, 156, 8, C_FRONT)}
        ${glow(R + 120, 118, 26, 10, accent)}
        ${arrow(R + 120, 92, R + 120, 114, accent)}
      `
    },

    // 10. バードドッグ
    bird_dog: {
      step1: '① 四つんばいで体幹を固定',
      step2: '② 対角の手足を遠くへ伸ばす',
      tip: '高く上げるより「遠くへ真っすぐ」。骨盤が左右に傾かないように',
      left: `
        ${floorLine(L)}
        ${head(L + 72, 102, 10)}
        ${torso(L + 84, 110, L + 158, 110, 15)}
        ${limb(L + 88, 112, L + 86, 156, 8, C_FRONT)}
        ${limb(L + 156, 112, L + 156, 156, 9, C_FRONT)}${limb(L + 156, 156, L + 182, 156, 8, C_FRONT)}
      `,
      right: `
        ${floorLine(R)}
        ${head(R + 84, 100, 10)}
        ${torso(R + 96, 108, R + 158, 108, 15)}
        ${limb(R + 98, 108, R + 36, 104, 8, accent)}
        ${limb(R + 158, 108, R + 220, 104, 9, accent)}
        ${limb(R + 100, 110, R + 98, 156, 8, C_BACK)}
        ${limb(R + 156, 112, R + 156, 156, 9, C_BACK)}${limb(R + 156, 156, R + 178, 156, 8, C_BACK)}
        ${glow(R + 128, 108, 22, 10, accent)}
        ${arrow(R + 54, 90, R + 30, 90, accent)}${arrow(R + 196, 90, R + 220, 90, accent)}
      `
    },

    // 11. ヒップリフト
    hip_lift: {
      step1: '① 仰向けで膝を立てる',
      step2: '② お尻を締め肩〜膝一直線',
      tip: '腰を反らせすぎず、お尻の筋肉をキュッと締めて頂点で2秒静止',
      left: `
        ${floorLine(L)}
        ${head(L + 46, 146, 10)}
        ${torso(L + 60, 150, L + 132, 150, 15)}
        ${limb(L + 132, 150, L + 168, 114, 10, C_FRONT)}${limb(L + 168, 114, L + 190, 155, 9, C_FRONT)}
      `,
      right: `
        ${floorLine(R)}
        <line x1="${R + 60}" y1="142" x2="${R + 174}" y2="100" stroke="${accent}" stroke-width="2" stroke-dasharray="4 3"/>
        ${head(R + 46, 146, 10)}
        ${torso(R + 62, 148, R + 134, 114, 15)}
        ${limb(R + 134, 114, R + 170, 110, 10, C_FRONT)}${limb(R + 170, 110, R + 188, 155, 9, C_FRONT)}
        ${glow(R + 132, 120, 18, 12, accent)}
        ${arrow(R + 132, 150, R + 132, 130, accent)}
      `
    },

    // 12. チャイルドポーズ
    child_pose: {
      step1: '① 正座から膝を少し開く',
      step2: '② 両手を遠くへ伸ばし脱力',
      tip: '背中へ深く息を入れ、吐きながら腰と肩の緊張を手放す',
      left: `
        ${floorLine(L)}
        ${head(L + 126, 76, 11)}
        ${torso(L + 126, 92, L + 126, 134, 16)}
        ${limb(L + 126, 134, L + 98, 154, 10, C_FRONT)}${limb(L + 98, 154, L + 146, 154, 9, C_FRONT)}
      `,
      right: `
        ${floorLine(R)}
        ${head(R + 74, 144, 10)}
        <path d="M ${R + 86} 138 Q ${R + 126} 112 ${R + 166} 134" fill="none" stroke="${C_TORSO}" stroke-width="16" stroke-linecap="round"/>
        ${limb(R + 166, 134, R + 142, 155, 10, C_FRONT)}${limb(R + 142, 155, R + 190, 155, 9, C_FRONT)}
        ${limb(R + 86, 140, R + 32, 153, 8, accent)}
        ${glow(R + 128, 124, 28, 12, accent)}
        ${arrow(R + 66, 124, R + 36, 134, accent)}
      `
    },

    // 13. 腸腰筋ストレッチ
    lunge_stretch: {
      step1: '① 片膝立ちで骨盤を立てる',
      step2: '② 重心を前へ・付け根を伸ばす',
      tip: '腰を反らさずお尻を軽く締めたまま前へスライドすると激効き',
      left: `
        ${floorLine(L)}
        ${head(L + 114, 62, 10)}
        ${torso(L + 114, 76, L + 114, 118, 15)}
        ${limb(L + 114, 118, L + 154, 118, 10, C_FRONT)}${limb(L + 154, 118, L + 154, 156, 9, C_FRONT)}
        ${limb(L + 114, 118, L + 110, 155, 10, C_BACK)}${limb(L + 110, 155, L + 74, 155, 9, C_BACK)}
      `,
      right: `
        ${floorLine(R)}
        ${head(R + 132, 62, 10)}
        ${torso(R + 132, 76, R + 130, 118, 15)}
        ${limb(R + 130, 118, R + 174, 118, 10, C_FRONT)}${limb(R + 174, 118, R + 176, 156, 9, C_FRONT)}
        ${limb(R + 130, 118, R + 92, 155, 10, accent)}${limb(R + 92, 155, R + 58, 155, 9, C_BACK)}
        ${glow(R + 116, 126, 14, 14, accent)}
        ${arrow(R + 146, 92, R + 176, 92, accent)}
      `
    },

    // 14. 4の字お尻ストレッチ
    figure_four: {
      step1: '① 片足首を反対の膝に乗せる',
      step2: '② 太もも裏を胸へ引き寄せる',
      tip: '頭と肩は床につけたままリラックス。お尻の奥がじんわり伸びる',
      left: `
        ${floorLine(L)}
        ${head(L + 48, 146, 10)}
        ${torso(L + 62, 150, L + 130, 150, 15)}
        ${limb(L + 130, 150, L + 164, 116, 10, C_BACK)}${limb(L + 164, 116, L + 186, 155, 9, C_BACK)}
        ${limb(L + 130, 150, L + 154, 126, 9, accent)}${limb(L + 154, 126, L + 166, 116, 8, accent)}
      `,
      right: `
        ${floorLine(R)}
        ${head(R + 48, 146, 10)}
        ${torso(R + 62, 150, R + 130, 150, 15)}
        ${limb(R + 130, 150, R + 146, 106, 10, C_FRONT)}${limb(R + 146, 106, R + 182, 106, 9, C_FRONT)}
        ${limb(R + 130, 150, R + 148, 122, 9, accent)}${limb(R + 148, 122, R + 156, 108, 8, accent)}
        ${limb(R + 82, 148, R + 138, 118, 7, C_TORSO)}
        ${glow(R + 132, 142, 16, 12, accent)}
        ${arrow(R + 146, 90, R + 114, 96, accent)}
      `
    },

    // 15. スロースクワット
    squat: {
      step1: '① 肩幅より少し広く立つ',
      step2: '② 3秒かけお尻を後ろへ引く',
      tip: '後ろの椅子に座るイメージ。膝がつま先より前に出すぎない位置',
      left: `
        ${floorLine(L)}
        ${head(L + 119, 54, 11)}
        ${torso(L + 119, 70, L + 119, 112, 16)}
        ${limb(L + 119, 112, L + 119, 156, 10, C_FRONT)}
        ${limb(L + 119, 80, L + 144, 104, 8, C_FRONT)}
      `,
      right: `
        ${floorLine(R)}
        ${head(R + 120, 74, 11)}
        ${torso(R + 116, 88, R + 94, 124, 16)}
        ${limb(R + 94, 124, R + 144, 124, 11, accent)}${limb(R + 144, 124, R + 138, 156, 10, C_FRONT)}
        ${limb(R + 116, 94, R + 162, 98, 8, C_FRONT)}
        ${glow(R + 114, 126, 26, 13, accent)}
        ${arrow(R + 74, 100, R + 74, 132, accent)}
      `
    },

    // 16. カーフレイズ
    calf_raise: {
      step1: '① 壁に手を添えて立つ',
      step2: '② かかとを高く上げ1秒静止',
      tip: '親指の付け根で床を押し、下ろすときは床ギリギリで止める',
      left: `
        ${floorLine(L)}
        <line x1="${L + 172}" y1="48" x2="${L + 172}" y2="160" stroke="#475569" stroke-width="5"/>
        ${head(L + 116, 56, 10)}
        ${torso(L + 116, 70, L + 116, 114, 16)}
        ${limb(L + 116, 114, L + 116, 156, 10, C_FRONT)}
        ${limb(L + 116, 80, L + 168, 84, 8, C_FRONT)}
      `,
      right: `
        ${floorLine(R)}
        <line x1="${R + 172}" y1="48" x2="${R + 172}" y2="160" stroke="#475569" stroke-width="5"/>
        ${head(R + 116, 46, 10)}
        ${torso(R + 116, 60, R + 116, 104, 16)}
        ${limb(R + 116, 104, R + 116, 144, 10, accent)}${limb(R + 116, 144, R + 128, 156, 8, C_FRONT)}
        ${limb(R + 116, 70, R + 168, 76, 8, C_FRONT)}
        ${glow(R + 116, 134, 11, 16, accent)}
        ${arrow(R + 86, 150, R + 86, 122, accent)}
      `
    },

    // 17. 壁・机プッシュアップ
    pushup_incline: {
      step1: '① 机や壁に手をつき一直線',
      step2: '② 胸を近づけて2秒で押す',
      tip: '脇を45度に閉じると肩を痛めず大胸筋へピンポイントで効く',
      left: `
        ${floorLine(L)}
        <rect x="${L + 166}" y="102" width="46" height="58" rx="6" fill="#1e293b" stroke="#475569" stroke-width="2"/>
        ${head(L + 132, 68, 10)}
        ${torso(L + 122, 80, L + 86, 118, 15)}
        ${limb(L + 86, 118, L + 48, 156, 10, C_FRONT)}
        ${limb(L + 120, 86, L + 170, 104, 8, C_FRONT)}
      `,
      right: `
        ${floorLine(R)}
        <rect x="${R + 166}" y="102" width="46" height="58" rx="6" fill="#1e293b" stroke="#475569" stroke-width="2"/>
        ${head(R + 150, 80, 10)}
        ${torso(R + 138, 92, R + 94, 124, 15)}
        ${limb(R + 94, 124, R + 48, 156, 10, C_FRONT)}
        ${limb(R + 136, 96, R + 152, 114, 8, accent)}${limb(R + 152, 114, R + 170, 104, 8, accent)}
        ${glow(R + 138, 94, 16, 12, accent)}
        ${arrow(R + 118, 66, R + 144, 82, accent)}
      `
    },

    // 18. 膝つきプッシュアップ
    pushup_knee: {
      step1: '① 膝つきで体幹を一直線',
      step2: '② 胸を床近くまでゆっくり下ろす',
      tip: 'お尻が後ろに残らないよう、頭〜膝まで真っすぐ保つ',
      left: `
        ${floorLine(L)}
        ${head(L + 62, 86, 10)}
        ${torso(L + 74, 96, L + 148, 134, 15)}
        ${limb(L + 148, 134, L + 178, 155, 10, C_FRONT)}${limb(L + 178, 155, L + 206, 138, 8, C_FRONT)}
        ${limb(L + 78, 102, L + 74, 155, 9, C_FRONT)}
      `,
      right: `
        ${floorLine(R)}
        ${head(R + 62, 118, 10)}
        ${torso(R + 74, 126, R + 152, 146, 15)}
        ${limb(R + 152, 146, R + 178, 155, 10, C_FRONT)}${limb(R + 178, 155, R + 206, 138, 8, C_FRONT)}
        ${limb(R + 78, 130, R + 96, 136, 8, accent)}${limb(R + 96, 136, R + 76, 155, 8, accent)}
        ${glow(R + 82, 126, 16, 11, accent)}
        ${arrow(R + 96, 94, R + 96, 120, accent)}
      `
    },

    // 19. 椅子ディップス
    tricep_dip: {
      step1: '① 椅子の縁へ後ろ手でつかまる',
      step2: '② 肘を真後ろへ浅く曲げて押す',
      tip: '下げすぎると肩に負担。肘90度手前の浅い可動域で二の腕に集中',
      left: `
        ${floorLine(L)}
        <rect x="${L + 36}" y="106" width="54" height="54" rx="6" fill="#1e293b" stroke="#475569" stroke-width="2"/>
        ${head(L + 114, 70, 10)}
        ${torso(L + 114, 84, L + 114, 122, 15)}
        ${limb(L + 114, 122, L + 158, 122, 10, C_FRONT)}${limb(L + 158, 122, L + 168, 156, 9, C_FRONT)}
        ${limb(L + 112, 92, L + 88, 108, 8, C_FRONT)}
      `,
      right: `
        ${floorLine(R)}
        <rect x="${R + 36}" y="106" width="54" height="54" rx="6" fill="#1e293b" stroke="#475569" stroke-width="2"/>
        ${head(R + 118, 86, 10)}
        ${torso(R + 118, 100, R + 118, 138, 15)}
        ${limb(R + 118, 138, R + 162, 124, 10, C_FRONT)}${limb(R + 162, 124, R + 172, 156, 9, C_FRONT)}
        ${limb(R + 114, 106, R + 98, 120, 8, accent)}${limb(R + 98, 120, R + 88, 108, 8, accent)}
        ${glow(R + 104, 114, 14, 12, accent)}
        ${arrow(R + 144, 92, R + 144, 114, accent)}
      `
    },

    // 20. タオルプルダウン
    towel_row: {
      step1: '① タオルを左右へ張り頭上へ',
      step2: '② 張ったまま鎖骨へ引き下げ',
      tip: '常に左右へ引っ張り続けることで背中の中央がギュッと締まる',
      left: `
        ${head(L + 119, 80, 11)}
        ${torso(L + 119, 96, L + 119, 158, 22)}
        ${limb(L + 106, 102, L + 82, 58, 8, C_FRONT)}
        ${limb(L + 132, 102, L + 156, 58, 8, C_FRONT)}
        <line x1="${L + 72}" y1="56" x2="${L + 166}" y2="56" stroke="${accent}" stroke-width="5" stroke-linecap="round"/>
      `,
      right: `
        ${head(R + 119, 76, 11)}
        ${torso(R + 119, 92, R + 119, 158, 22)}
        ${limb(R + 106, 98, R + 78, 122, 8, C_FRONT)}${limb(R + 78, 122, R + 78, 92, 8, C_FRONT)}
        ${limb(R + 132, 98, R + 160, 122, 8, C_FRONT)}${limb(R + 160, 122, R + 160, 92, 8, C_FRONT)}
        <line x1="${R + 70}" y1="92" x2="${R + 168}" y2="92" stroke="${accent}" stroke-width="5" stroke-linecap="round"/>
        ${glow(R + 119, 110, 22, 14, accent)}
        ${arrow(R + 60, 92, R + 42, 92, accent)}${arrow(R + 178, 92, R + 196, 92, accent)}
      `
    },

    // 21. 深呼吸
    breathing: {
      step1: '① 4秒鼻から吸う（2秒止める）',
      step2: '② 6秒かけて細く長く吐く',
      tip: '吐く時間を長くすると自律神経が整い、疲労回復と快眠に効く',
      left: `
        ${head(L + 119, 68, 12)}
        ${torso(L + 119, 86, L + 119, 154, 24)}
        <circle cx="${L + 119}" cy="116" r="24" fill="rgba(56,189,248,0.18)" stroke="#38bdf8" stroke-width="2"/>
        ${arrow(L + 84, 116, L + 100, 116, '#38bdf8')}${arrow(L + 154, 116, L + 138, 116, '#38bdf8')}
      `,
      right: `
        ${head(R + 119, 68, 12)}
        ${torso(R + 119, 86, R + 119, 154, 24)}
        <circle cx="${R + 119}" cy="116" r="18" fill="${accent}" fill-opacity="0.2" stroke="${accent}" stroke-width="2"/>
        <circle cx="${R + 119}" cy="116" r="34" fill="none" stroke="${accent}" stroke-width="1.5" stroke-dasharray="4 3" opacity="0.7"/>
        ${arrow(R + 102, 116, R + 80, 116, accent)}${arrow(R + 136, 116, R + 158, 116, accent)}
      `
    },

    // 22. ハムストリングス伸ばし
    hamstring: {
      step1: '① 片脚を伸ばし背筋を立てる',
      step2: '② 股関節から胸を前へ傾ける',
      tip: '背中を丸めず「おへそを太ももへ近づける」と太もも裏がよく伸びる',
      left: `
        ${floorLine(L)}
        ${head(L + 84, 78, 10)}
        ${torso(L + 84, 92, L + 84, 148, 15)}
        ${limb(L + 84, 148, L + 186, 152, 10, C_FRONT)}
        ${limb(L + 84, 102, L + 112, 134, 8, C_FRONT)}
      `,
      right: `
        ${floorLine(R)}
        ${head(R + 124, 92, 10)}
        ${torso(R + 116, 104, R + 84, 148, 15)}
        ${limb(R + 84, 148, R + 190, 152, 10, accent)}
        ${limb(R + 114, 110, R + 162, 138, 8, C_FRONT)}
        ${glow(R + 138, 152, 32, 9, accent)}
        ${arrow(R + 136, 86, R + 164, 106, accent)}
      `
    },

    // 23. 仰向けツイスト
    supine_twist: {
      step1: '① 仰向けで両腕をT字に開く',
      step2: '② 片膝を反対側へ倒し脱力',
      tip: '肩が床から浮かない範囲でOK。ねじった先でゆっくり3回深呼吸',
      left: `
        ${floorLine(L)}
        ${head(L + 52, 146, 10)}
        ${torso(L + 66, 150, L + 136, 150, 15)}
        ${limb(L + 136, 150, L + 198, 154, 9, C_BACK)}
        ${limb(L + 136, 150, L + 150, 112, 10, C_FRONT)}${limb(L + 150, 112, L + 178, 112, 9, C_FRONT)}
      `,
      right: `
        ${floorLine(R)}
        ${head(R + 52, 146, 10)}
        ${torso(R + 66, 150, R + 136, 150, 15)}
        ${limb(R + 136, 150, R + 204, 154, 9, C_BACK)}
        ${limb(R + 136, 150, R + 168, 128, 10, accent)}${limb(R + 168, 128, R + 192, 154, 9, accent)}
        <path d="M ${R + 144} 102 Q ${R + 174} 96 ${R + 186} 122" fill="none" stroke="${accent}" stroke-width="2.4" stroke-dasharray="4 3"/>
        ${glow(R + 138, 144, 20, 12, accent)}
      `
    },

    // 24. 全身のびストレッチ
    full_stretch: {
      step1: '① 手を組み頭上へセット',
      step2: '② 上下へ10秒伸び→一気に脱力',
      tip: '手先とかかとで引っ張り合うように全身を縦にリセット',
      left: `
        ${floorLine(L)}
        ${head(L + 72, 146, 10)}
        ${torso(L + 86, 150, L + 146, 150, 15)}
        ${limb(L + 146, 150, L + 198, 152, 10, C_FRONT)}
        ${limb(L + 92, 148, L + 60, 134, 8, C_FRONT)}
      `,
      right: `
        ${floorLine(R)}
        ${head(R + 82, 146, 10)}
        ${torso(R + 94, 150, R + 150, 150, 15)}
        ${limb(R + 150, 150, R + 214, 152, 10, accent)}
        ${limb(R + 94, 150, R + 26, 148, 8, accent)}
        ${arrow(R + 64, 124, R + 28, 124, accent)}${arrow(R + 176, 124, R + 214, 124, accent)}
        ${glow(R + 122, 148, 34, 10, accent)}
      `
    },

    // ===== 道具活用11種目の2コマ図解 =====
    // 25. デッドハング（懸垂バー）
    dead_hang: {
      step1: '① 肩幅より少し広くバーを握る',
      step2: '② 脱力して背骨を縦に伸ばす',
      tip: '最初はつま先を床につけた半体重ぶら下がりでも肩・腰が激変！',
      left: `
        ${barRig(L)}
        ${head(L + 119, 88, 10)}
        ${torso(L + 119, 102, L + 119, 140, 16)}
        ${limb(L + 108, 104, L + 92, 48, 8, C_FRONT)}${limb(L + 130, 104, L + 146, 48, 8, C_FRONT)}
        ${limb(L + 114, 140, L + 112, 170, 8, C_FRONT)}${limb(L + 124, 140, L + 126, 170, 8, C_FRONT)}
      `,
      right: `
        ${barRig(R)}
        ${head(R + 119, 96, 10)}
        ${torso(R + 119, 110, R + 119, 148, 16)}
        ${limb(R + 108, 112, R + 92, 48, 8, accent)}${limb(R + 130, 112, R + 146, 48, 8, accent)}
        ${limb(R + 114, 148, R + 114, 172, 8, C_FRONT)}${limb(R + 124, 148, R + 124, 172, 8, C_FRONT)}
        ${glow(R + 119, 122, 22, 18, accent)}
        ${arrow(R + 74, 102, R + 74, 146, accent)}${arrow(R + 164, 102, R + 164, 146, accent)}
      `
    },

    // 26. 肩甲骨プルアップ（懸垂バー）
    scapula_pullup: {
      step1: '① 肘を伸ばして脱力ぶら下がり',
      step2: '② 肘を曲げず肩甲骨だけ下げる',
      tip: '耳と肩の距離をギュッと離すと背中（広背筋）にスイッチが入る',
      left: `
        ${barRig(L)}
        ${head(L + 119, 98, 10)}
        ${torso(L + 119, 112, L + 119, 148, 16)}
        ${limb(L + 108, 110, L + 94, 48, 8, C_FRONT)}${limb(L + 130, 110, L + 144, 48, 8, C_FRONT)}
        ${limb(L + 115, 148, L + 115, 172, 8, C_FRONT)}${limb(L + 123, 148, L + 123, 172, 8, C_FRONT)}
      `,
      right: `
        ${barRig(R)}
        ${head(R + 119, 82, 10)}
        ${torso(R + 119, 98, R + 119, 136, 17)}
        ${limb(R + 108, 100, R + 94, 48, 8, C_FRONT)}${limb(R + 130, 100, R + 144, 48, 8, C_FRONT)}
        ${limb(R + 115, 136, R + 115, 164, 8, C_FRONT)}${limb(R + 123, 136, R + 123, 164, 8, C_FRONT)}
        ${glow(R + 119, 108, 22, 14, accent)}
        ${arrow(R + 74, 128, R + 74, 96, accent)}${arrow(R + 164, 128, R + 164, 96, accent)}
      `
    },

    // 27. スロー懸垂（懸垂バー）
    pullup: {
      step1: '① 肩甲骨を下げて構える',
      step2: '② 胸をバーへ引き上げ3秒下げ',
      tip: '上がれない日はトップ姿勢から3〜5秒かけてゆっくり下ろすだけで抜群！',
      left: `
        ${barRig(L)}
        ${head(L + 119, 92, 10)}
        ${torso(L + 119, 106, L + 119, 144, 16)}
        ${limb(L + 108, 108, L + 90, 48, 8, C_FRONT)}${limb(L + 130, 108, L + 148, 48, 8, C_FRONT)}
        ${limb(L + 115, 144, L + 115, 170, 8, C_FRONT)}${limb(L + 123, 144, L + 123, 170, 8, C_FRONT)}
      `,
      right: `
        ${barRig(R)}
        ${head(R + 119, 44, 10)}
        ${torso(R + 119, 62, R + 119, 108, 18)}
        ${limb(R + 108, 66, R + 82, 84, 8, accent)}${limb(R + 82, 84, R + 92, 48, 8, accent)}
        ${limb(R + 130, 66, R + 156, 84, 8, accent)}${limb(R + 156, 84, R + 146, 48, 8, accent)}
        ${limb(R + 115, 108, R + 115, 152, 8, C_FRONT)}${limb(R + 123, 108, R + 123, 152, 8, C_FRONT)}
        ${glow(R + 119, 82, 24, 16, accent)}
        ${arrow(R + 68, 124, R + 68, 76, accent)}
      `
    },

    // 28. ハンギング・ニーレイズ（懸垂バー）
    hanging_knee: {
      step1: '① ぶら下がり体幹を安定',
      step2: '② 骨盤を丸め両膝を引き上げ',
      tip: '反動で振らず、息を吐き切りながらおへそを丸める意識で下腹直撃',
      left: `
        ${barRig(L)}
        ${head(L + 119, 84, 10)}
        ${torso(L + 119, 98, L + 119, 134, 15)}
        ${limb(L + 119, 98, L + 119, 48, 8, C_FRONT)}
        ${limb(L + 119, 134, L + 119, 170, 9, C_FRONT)}
      `,
      right: `
        ${barRig(R)}
        ${head(R + 110, 84, 10)}
        ${torso(R + 110, 98, R + 116, 132, 15)}
        ${limb(R + 110, 98, R + 110, 48, 8, C_FRONT)}
        ${limb(R + 116, 132, R + 154, 114, 10, accent)}${limb(R + 154, 114, R + 150, 144, 9, accent)}
        ${glow(R + 118, 124, 16, 13, accent)}
        ${arrow(R + 156, 158, R + 168, 118, accent)}
      `
    },

    // 29. ワンハンド・ダンベルロウ
    dumbbell_row: {
      step1: '① 背中を真っすぐ前傾して構え',
      step2: '② ダンベルを腰骨へ引き上げる',
      tip: '真上ではなく「ポケットへ引く」軌道にすると広背筋にガツンと効く',
      left: `
        ${floorLine(L)}
        <rect x="${L + 42}" y="110" width="44" height="50" rx="6" fill="#1e293b" stroke="#475569" stroke-width="2"/>
        ${head(L + 96, 86, 10)}
        ${torso(L + 108, 92, L + 162, 102, 16)}
        ${limb(L + 110, 94, L + 80, 112, 8, C_BACK)}
        ${limb(L + 162, 102, L + 178, 156, 10, C_FRONT)}
        ${limb(L + 114, 96, L + 114, 140, 8, C_FRONT)}
        <rect x="${L + 102}" y="138" width="24" height="9" rx="3" fill="${accent}"/>
      `,
      right: `
        ${floorLine(R)}
        <rect x="${R + 42}" y="110" width="44" height="50" rx="6" fill="#1e293b" stroke="#475569" stroke-width="2"/>
        ${head(R + 96, 86, 10)}
        ${torso(R + 108, 92, R + 162, 102, 16)}
        ${limb(R + 110, 94, R + 80, 112, 8, C_BACK)}
        ${limb(R + 162, 102, R + 178, 156, 10, C_FRONT)}
        ${limb(R + 114, 96, R + 144, 76, 8, accent)}${limb(R + 144, 76, R + 148, 106, 8, accent)}
        <rect x="${R + 136}" y="104" width="24" height="9" rx="3" fill="${accent}"/>
        ${glow(R + 136, 94, 22, 12, accent)}
        ${arrow(R + 124, 138, R + 146, 114, accent)}
      `
    },

    // 30. ゴブレットスクワット
    goblet_squat: {
      step1: '① 胸の前でダンベルを縦持ち',
      step2: '② 胸を張ってお尻を後ろへ',
      tip: '前で重りを持つと自然に背筋が立ち、腰にやさしく下半身へ効く',
      left: `
        ${floorLine(L)}
        ${head(L + 119, 54, 10)}
        ${torso(L + 119, 68, L + 119, 112, 16)}
        ${limb(L + 119, 112, L + 119, 156, 10, C_FRONT)}
        ${limb(L + 119, 78, L + 138, 86, 8, C_FRONT)}
        <rect x="${L + 134}" y="76" width="12" height="22" rx="3" fill="${accent}"/>
      `,
      right: `
        ${floorLine(R)}
        ${head(R + 122, 74, 10)}
        ${torso(R + 118, 88, R + 96, 124, 16)}
        ${limb(R + 96, 124, R + 144, 124, 11, accent)}${limb(R + 144, 124, R + 138, 156, 10, C_FRONT)}
        ${limb(R + 118, 94, R + 140, 100, 8, C_FRONT)}
        <rect x="${R + 136}" y="90" width="12" height="22" rx="3" fill="${accent}"/>
        ${glow(R + 118, 126, 26, 13, accent)}
        ${arrow(R + 74, 98, R + 74, 130, accent)}
      `
    },

    // 31. フロア・ダンベルプレス
    floor_press: {
      step1: '① 仰向けで肘を床に軽くつける',
      step2: '② 胸を意識し天井へ押し上げ',
      tip: '床がストッパーになり肩を守りつつ厚い胸板を作れる40代向け種目',
      left: `
        ${floorLine(L)}
        ${head(L + 50, 146, 10)}
        ${torso(L + 64, 150, L + 134, 150, 16)}
        ${limb(L + 134, 150, L + 168, 118, 10, C_FRONT)}${limb(L + 168, 118, L + 190, 155, 9, C_FRONT)}
        ${limb(L + 84, 148, L + 86, 122, 8, C_FRONT)}
        <rect x="${L + 74}" y="114" width="24" height="9" rx="3" fill="${accent}"/>
      `,
      right: `
        ${floorLine(R)}
        ${head(R + 50, 146, 10)}
        ${torso(R + 64, 150, R + 134, 150, 16)}
        ${limb(R + 134, 150, R + 168, 118, 10, C_FRONT)}${limb(R + 168, 118, R + 190, 155, 9, C_FRONT)}
        ${limb(R + 84, 148, R + 84, 92, 8, accent)}
        <rect x="${R + 72}" y="84" width="24" height="9" rx="3" fill="${accent}"/>
        ${glow(R + 86, 144, 18, 10, accent)}
        ${arrow(R + 108, 124, R + 108, 92, accent)}
      `
    },

    // 32. チューブ・プルアパート
    band_pull: {
      step1: '① 胸の前でチューブを肩幅に持つ',
      step2: '② 左右へ引き開き肩甲骨を寄せる',
      tip: '肘を軽く伸ばしたまま胸を張ると、巻き肩と猫背が一気に改善',
      left: `
        ${head(L + 119, 68, 11)}
        ${torso(L + 119, 84, L + 119, 154, 24)}
        ${limb(L + 106, 94, L + 92, 104, 8, C_FRONT)}
        ${limb(L + 132, 94, L + 146, 104, 8, C_FRONT)}
        <line x1="${L + 90}" y1="104" x2="${L + 148}" y2="104" stroke="${accent}" stroke-width="5" stroke-linecap="round"/>
      `,
      right: `
        ${head(R + 119, 68, 11)}
        ${torso(R + 119, 84, R + 119, 154, 24)}
        ${limb(R + 106, 94, R + 54, 98, 8, C_FRONT)}
        ${limb(R + 132, 94, R + 184, 98, 8, C_FRONT)}
        <line x1="${R + 50}" y1="98" x2="${R + 188}" y2="98" stroke="${accent}" stroke-width="5" stroke-linecap="round"/>
        ${glow(R + 119, 100, 22, 12, accent)}
        ${arrow(R + 74, 82, R + 46, 82, accent)}${arrow(R + 164, 82, R + 192, 82, accent)}
      `
    },

    // 33. 腹筋ローラー（膝コロ）
    ab_roller: {
      step1: '① おへそを見て背中を丸める',
      step2: '② 猫背のまま前へ転がし戻す',
      tip: '壁をストッパーにして腰が反る手前で引き戻すのが40代安全フォーム',
      left: `
        ${floorLine(L)}
        ${head(L + 106, 92, 10)}
        <path d="M ${L + 116} 98 Q ${L + 142} 88 ${L + 164} 118" fill="none" stroke="${C_TORSO}" stroke-width="15" stroke-linecap="round"/>
        ${limb(L + 164, 118, L + 162, 155, 9, C_FRONT)}${limb(L + 162, 155, L + 192, 155, 8, C_FRONT)}
        ${limb(L + 118, 102, L + 110, 146, 8, C_FRONT)}
        <circle cx="${L + 110}" cy="150" r="10" fill="none" stroke="${accent}" stroke-width="4"/>
      `,
      right: `
        ${floorLine(R)}
        <line x1="${R + 30}" y1="68" x2="${R + 30}" y2="160" stroke="#475569" stroke-width="4"/>
        ${head(R + 74, 114, 10)}
        <path d="M ${R + 86} 118 Q ${R + 124} 110 ${R + 166} 134" fill="none" stroke="${C_TORSO}" stroke-width="15" stroke-linecap="round"/>
        ${limb(R + 166, 134, R + 172, 155, 9, C_FRONT)}${limb(R + 172, 155, R + 202, 155, 8, C_FRONT)}
        ${limb(R + 88, 120, R + 46, 146, 8, accent)}
        <circle cx="${R + 46}" cy="150" r="10" fill="none" stroke="${accent}" stroke-width="4"/>
        ${glow(R + 124, 126, 26, 10, accent)}
        ${arrow(R + 94, 96, R + 54, 112, accent)}
      `
    },

    // 34. フォームローラー胸椎ほぐし
    roller_back: {
      step1: '① 肩甲骨の下にローラーを当てる',
      step2: '② 胸を開きながら上下へ転がす',
      tip: '腰は避け、ガチガチの背中上部〜肩甲骨だけをじんわりほぐす',
      left: `
        ${floorLine(L)}
        ${head(L + 60, 114, 10)}
        ${torso(L + 72, 122, L + 136, 148, 15)}
        ${limb(L + 136, 148, L + 170, 118, 10, C_FRONT)}${limb(L + 170, 118, L + 190, 155, 9, C_FRONT)}
        <circle cx="${L + 94}" cy="146" r="12" fill="rgba(45,212,191,0.22)" stroke="${accent}" stroke-width="3"/>
      `,
      right: `
        ${floorLine(R)}
        ${head(R + 54, 126, 10)}
        <path d="M ${R + 66} 126 Q ${R + 98} 114 ${R + 138} 136" fill="none" stroke="${C_TORSO}" stroke-width="15" stroke-linecap="round"/>
        ${limb(R + 138, 136, R + 172, 116, 10, C_FRONT)}${limb(R + 172, 116, R + 192, 155, 9, C_FRONT)}
        <circle cx="${R + 102}" cy="146" r="12" fill="rgba(45,212,191,0.28)" stroke="${accent}" stroke-width="3"/>
        ${glow(R + 96, 122, 22, 12, accent)}
        ${arrow(R + 82, 98, R + 122, 98, accent)}
      `
    },

    // 35. バランスボール・プランク
    ball_plank: {
      step1: '① ボールに前腕を乗せて安定',
      step2: '② 一直線キープで揺れを制御',
      tip: '微細な揺れをお腹の奥で止めることでインナーマッスルが総動員！',
      left: `
        ${floorLine(L)}
        <circle cx="${L + 72}" cy="134" r="24" fill="rgba(56,189,248,0.16)" stroke="#38bdf8" stroke-width="2.5"/>
        ${head(L + 68, 86, 10)}
        ${torso(L + 80, 96, L + 150, 128, 15)}
        ${limb(L + 150, 128, L + 198, 155, 10, C_FRONT)}
        ${limb(L + 84, 100, L + 72, 114, 8, C_FRONT)}
      `,
      right: `
        ${floorLine(R)}
        <circle cx="${R + 72}" cy="134" r="24" fill="rgba(45,212,191,0.18)" stroke="${accent}" stroke-width="2.5"/>
        <line x1="${R + 64}" y1="76" x2="${R + 206}" y2="146" stroke="${accent}" stroke-width="2" stroke-dasharray="5 3"/>
        ${head(R + 68, 84, 10)}
        ${torso(R + 80, 94, R + 150, 126, 15)}
        ${limb(R + 150, 126, R + 202, 155, 10, C_FRONT)}
        ${limb(R + 84, 98, R + 70, 114, 8, accent)}
        ${glow(R + 120, 114, 24, 10, accent, 22)}
      `
    }
  };

  return map[pose] || map.full_stretch;
}

export function renderTwoStepFormSVG(ex) {
  const accent = ex.kind === 'stretch' ? '#2dd4bf' : '#fbbf24';
  const pair = getPosePair(ex.pose, accent);
  return `
    <svg viewBox="0 0 520 218" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${ex.name} 2ステップフォーム図解">
      ${panelFrame(8, pair.step1, '#38bdf8')}
      ${pair.left}
      <circle cx="260" cy="96" r="12" fill="#172440" stroke="${accent}" stroke-width="1.5"/>
      <path d="M256 96 L264 96 M261 92 L265 96 L261 100" fill="none" stroke="${accent}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
      ${panelFrame(274, pair.step2, accent)}
      ${pair.right}
      <rect x="8" y="190" width="504" height="24" rx="8" fill="rgba(20,184,166,0.1)" stroke="rgba(45,212,191,0.22)" stroke-width="1"/>
      <text x="260" y="206" fill="#e2e8f0" font-size="11.5" font-weight="700" text-anchor="middle">POINT：${pair.tip}</text>
    </svg>
  `;
}

// ==================== 正面・背面アナトミカル筋肉マップ ====================
export function renderAnatomyMapSVG(ex) {
  const active = new Set(ex.muscles || []);
  const accent = ex.kind === 'stretch' ? '#2dd4bf' : '#fbbf24';
  const hi = (m) => (active.has(m) ? accent : '#1e293b');
  const hiOp = (m) => (active.has(m) ? '0.88' : '0.9');
  const hiStroke = (m) => (active.has(m) ? '#ffffff' : '#334155');

  const frontMuscles = `
    <g transform="translate(22, 12)">
      <text x="95" y="12" fill="#94a3b8" font-size="11" font-weight="800" text-anchor="middle">正面（FRONT）</text>
      <!-- ベース輪郭 -->
      <circle cx="95" cy="34" r="13" fill="#1e293b" stroke="#475569" stroke-width="1.5"/>
      <!-- 首 -->
      <rect x="89" y="46" width="12" height="10" rx="3" fill="${hi('neck')}" stroke="${hiStroke('neck')}" stroke-width="1.2" opacity="${hiOp('neck')}"/>
      <!-- 肩 -->
      <ellipse cx="67" cy="64" rx="11" ry="9" fill="${hi('shoulders')}" stroke="${hiStroke('shoulders')}" stroke-width="1.2" opacity="${hiOp('shoulders')}"/>
      <ellipse cx="123" cy="64" rx="11" ry="9" fill="${hi('shoulders')}" stroke="${hiStroke('shoulders')}" stroke-width="1.2" opacity="${hiOp('shoulders')}"/>
      <!-- 大胸筋 -->
      <path d="M74 58 Q95 54 116 58 L113 80 Q95 84 77 80 Z" fill="${hi('chest')}" stroke="${hiStroke('chest')}" stroke-width="1.2" opacity="${hiOp('chest')}"/>
      <!-- 力こぶ（上腕二頭筋） -->
      <rect x="57" y="72" width="11" height="32" rx="5" fill="${hi('biceps')}" stroke="${hiStroke('biceps')}" stroke-width="1.2" opacity="${hiOp('biceps')}"/>
      <rect x="122" y="72" width="11" height="32" rx="5" fill="${hi('biceps')}" stroke="${hiStroke('biceps')}" stroke-width="1.2" opacity="${hiOp('biceps')}"/>
      <!-- 前腕 -->
      <rect x="54" y="104" width="9" height="24" rx="4" fill="#1e293b" stroke="#334155" stroke-width="1"/>
      <rect x="127" y="104" width="9" height="24" rx="4" fill="#1e293b" stroke="#334155" stroke-width="1"/>
      <!-- 腹斜筋 -->
      <path d="M76 82 L84 82 L83 114 L76 110 Z" fill="${hi('obliques')}" stroke="${hiStroke('obliques')}" stroke-width="1" opacity="${hiOp('obliques')}"/>
      <path d="M106 82 L114 82 L114 110 L107 114 Z" fill="${hi('obliques')}" stroke="${hiStroke('obliques')}" stroke-width="1" opacity="${hiOp('obliques')}"/>
      <!-- 腹直筋・腹横筋 -->
      <rect x="85" y="82" width="20" height="34" rx="6" fill="${hi('abs')}" stroke="${hiStroke('abs')}" stroke-width="1.2" opacity="${hiOp('abs')}"/>
      <!-- 腸腰筋（股関節前） -->
      <path d="M77 115 L94 126 L79 130 Z" fill="${hi('hip_flexors')}" stroke="${hiStroke('hip_flexors')}" stroke-width="1.1" opacity="${hiOp('hip_flexors')}"/>
      <path d="M113 115 L96 126 L111 130 Z" fill="${hi('hip_flexors')}" stroke="${hiStroke('hip_flexors')}" stroke-width="1.1" opacity="${hiOp('hip_flexors')}"/>
      <!-- 太もも前（大腿四頭筋） -->
      <rect x="75" y="128" width="17" height="36" rx="7" fill="${hi('quads')}" stroke="${hiStroke('quads')}" stroke-width="1.2" opacity="${hiOp('quads')}"/>
      <rect x="98" y="128" width="17" height="36" rx="7" fill="${hi('quads')}" stroke="${hiStroke('quads')}" stroke-width="1.2" opacity="${hiOp('quads')}"/>
      <!-- すね・ふくらはぎ -->
      <rect x="78" y="166" width="13" height="30" rx="5" fill="${hi('calves')}" stroke="${hiStroke('calves')}" stroke-width="1" opacity="${hiOp('calves')}"/>
      <rect x="99" y="166" width="13" height="30" rx="5" fill="${hi('calves')}" stroke="${hiStroke('calves')}" stroke-width="1" opacity="${hiOp('calves')}"/>
    </g>
  `;

  const backMuscles = `
    <g transform="translate(278, 12)">
      <text x="95" y="12" fill="#94a3b8" font-size="11" font-weight="800" text-anchor="middle">背面（BACK）</text>
      <circle cx="95" cy="34" r="13" fill="#1e293b" stroke="#475569" stroke-width="1.5"/>
      <!-- 首後ろ -->
      <rect x="89" y="46" width="12" height="10" rx="3" fill="${hi('neck')}" stroke="${hiStroke('neck')}" stroke-width="1.2" opacity="${hiOp('neck')}"/>
      <!-- 肩後ろ -->
      <ellipse cx="67" cy="64" rx="11" ry="9" fill="${hi('shoulders')}" stroke="${hiStroke('shoulders')}" stroke-width="1.2" opacity="${hiOp('shoulders')}"/>
      <ellipse cx="123" cy="64" rx="11" ry="9" fill="${hi('shoulders')}" stroke="${hiStroke('shoulders')}" stroke-width="1.2" opacity="${hiOp('shoulders')}"/>
      <!-- 僧帽筋・肩甲骨 -->
      <path d="M76 56 L114 56 L106 82 L84 82 Z" fill="${hi('upper_back')}" stroke="${hiStroke('upper_back')}" stroke-width="1.2" opacity="${hiOp('upper_back')}"/>
      <!-- 広背筋 -->
      <path d="M74 72 L86 82 L84 106 L76 98 Z" fill="${hi('lats')}" stroke="${hiStroke('lats')}" stroke-width="1.2" opacity="${hiOp('lats')}"/>
      <path d="M116 72 L104 82 L106 106 L114 98 Z" fill="${hi('lats')}" stroke="${hiStroke('lats')}" stroke-width="1.2" opacity="${hiOp('lats')}"/>
      <!-- 腰・脊柱起立筋 -->
      <rect x="86" y="84" width="18" height="28" rx="6" fill="${hi('lower_back')}" stroke="${hiStroke('lower_back')}" stroke-width="1.2" opacity="${hiOp('lower_back')}"/>
      <!-- 二の腕（上腕三頭筋） -->
      <rect x="57" y="72" width="11" height="32" rx="5" fill="${hi('triceps')}" stroke="${hiStroke('triceps')}" stroke-width="1.2" opacity="${hiOp('triceps')}"/>
      <rect x="122" y="72" width="11" height="32" rx="5" fill="${hi('triceps')}" stroke="${hiStroke('triceps')}" stroke-width="1.2" opacity="${hiOp('triceps')}"/>
      <!-- 前腕 -->
      <rect x="54" y="104" width="9" height="24" rx="4" fill="#1e293b" stroke="#334155" stroke-width="1"/>
      <rect x="127" y="104" width="9" height="24" rx="4" fill="#1e293b" stroke="#334155" stroke-width="1"/>
      <!-- お尻（大臀筋） -->
      <rect x="75" y="112" width="19" height="22" rx="9" fill="${hi('glutes')}" stroke="${hiStroke('glutes')}" stroke-width="1.2" opacity="${hiOp('glutes')}"/>
      <rect x="96" y="112" width="19" height="22" rx="9" fill="${hi('glutes')}" stroke="${hiStroke('glutes')}" stroke-width="1.2" opacity="${hiOp('glutes')}"/>
      <!-- 太もも裏（ハムストリングス） -->
      <rect x="76" y="135" width="17" height="30" rx="7" fill="${hi('hamstrings')}" stroke="${hiStroke('hamstrings')}" stroke-width="1.2" opacity="${hiOp('hamstrings')}"/>
      <rect x="97" y="135" width="17" height="30" rx="7" fill="${hi('hamstrings')}" stroke="${hiStroke('hamstrings')}" stroke-width="1.2" opacity="${hiOp('hamstrings')}"/>
      <!-- ふくらはぎ -->
      <rect x="78" y="166" width="13" height="30" rx="5" fill="${hi('calves')}" stroke="${hiStroke('calves')}" stroke-width="1.2" opacity="${hiOp('calves')}"/>
      <rect x="99" y="166" width="13" height="30" rx="5" fill="${hi('calves')}" stroke="${hiStroke('calves')}" stroke-width="1.2" opacity="${hiOp('calves')}"/>
    </g>
  `;

  const tags = (ex.muscles || [])
    .map((m) => `<span class="muscle-chip">${MUSCLE_LABELS[m] || m}</span>`)
    .join('');

  return `
    <div class="anatomy-wrap">
      <svg viewBox="0 0 490 214" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${ex.name} 効く筋肉マップ">
        <line x1="245" y1="18" x2="245" y2="202" stroke="rgba(148,163,184,0.18)" stroke-dasharray="4 4"/>
        ${frontMuscles}
        ${backMuscles}
      </svg>
      <div class="muscle-chips-row">${tags}</div>
    </div>
  `;
}

// ==================== サムネイル用（種目リストの左アイコン） ====================
export function renderExerciseThumbnail(ex) {
  const accent = ex.kind === 'stretch' ? '#2dd4bf' : '#fbbf24';
  const pair = getPosePair(ex.pose, accent);
  // 右パネル（フィニッシュ姿勢）だけを切り出して見やすいサムネに！
  return `
    <svg viewBox="276 26 234 156" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      ${pair.right}
    </svg>
  `;
}

// ==================== 多角ビュー切替ウィジェット（ワークアウト＆詳細モーダル共通） ====================
export function renderMultiViewDiagram(ex, containerEl) {
  const hasPhoto = Boolean(ex.image);
  const initialMode = hasPhoto ? 'illust' : 'twostep';
  const eqShort = ex.equipment && ex.equipment !== 'none' ? EQUIPMENT_MAP[ex.equipment]?.short : null;

  const tabsHTML = `
    <div class="diagram-toolbar">
      <div class="diagram-tabs" role="tablist">
        ${hasPhoto ? `<button type="button" class="d-tab ${initialMode === 'illust' ? 'active' : ''}" data-dmode="illust">🎨 多角イラスト</button>` : ''}
        <button type="button" class="d-tab ${initialMode === 'twostep' ? 'active' : ''}" data-dmode="twostep">📐 2コマ動作図</button>
        <button type="button" class="d-tab" data-dmode="anatomy">🧍 効く筋肉</button>
      </div>
      ${eqShort ? `<span class="gear-pill">🏋️ ${eqShort}</span>` : ''}
    </div>
    <div class="diagram-canvas"></div>
  `;

  containerEl.innerHTML = tabsHTML;
  const canvas = containerEl.querySelector('.diagram-canvas');

  const showMode = (mode) => {
    containerEl.querySelectorAll('.d-tab').forEach((b) => b.classList.toggle('active', b.dataset.dmode === mode));
    if (mode === 'illust' && hasPhoto) {
      canvas.innerHTML = `
        <div class="illust-frame">
          <img src="${ex.image}" alt="${ex.name} 多角アングル図解" class="illust-img" />
          ${ex.imageCaption ? `<div class="illust-caption">${ex.imageCaption}</div>` : ''}
        </div>
      `;
      const img = canvas.querySelector('img');
      img.addEventListener('error', () => {
        showMode('twostep');
      });
    } else if (mode === 'anatomy') {
      canvas.innerHTML = renderAnatomyMapSVG(ex);
    } else {
      canvas.innerHTML = renderTwoStepFormSVG(ex);
    }
  };

  containerEl.querySelector('.diagram-tabs').addEventListener('click', (e) => {
    const btn = e.target.closest('.d-tab');
    if (!btn) return;
    showMode(btn.dataset.dmode);
  });

  showMode(initialMode);
}
