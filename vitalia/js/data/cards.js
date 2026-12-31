/**
 * cards.js
 * VITALIA 第1弾カードマスタ（全111種：5属性リーダー10種＋バトルカード101種／APEXバイタリアは★APEX・🏆LRの2段階構成）
 *
 * V4 全体バランス調整＆10単位統一済み：
 * - 全カードのHP・ダメージ・反動・回復を10単位に統一
 * - 5属性コンセプト完全差別化：
 *   🔥パンプ    ：全属性No.1火力・やや多エネ・反動あり(10/20)・やや高HP(たね70〜100/EX150)・逃げ普通
 *   🌿ニュートリ：低〜中火力・反動なし・軽減と回復を分離した堅実耐久・最高HP(たね70〜100/EX150〜170)・逃げ高め
 *   💧リカバリー：バトル場＆控え同時攻撃（適正総打点）・反動なし・普通HP(たね60〜80/EX140)・逃げ軽め(0〜1)
 *   ⚡メタボ    ：全逃げ0・超軽量1〜2エネ速攻＆加速＆コイン連撃・低めHP(たね50〜70/EX110〜120)
 *   😈チート    ：反動ダメージ完全廃止・EX無痛状態＆自💢筋肉痛+10・相手状態異常特効・コーチラグ固有の😴眠気脱力ガード
 * - 🚫 禁断シリーズ全5種（5属性対応・すべてR/AR/UR完備・全種あわせてデッキ合計1枚制限）
 * - 🔧 ギア道具全10種（攻撃力アップ完全廃止＆回復量適正化）
 */

// バイタリア・リーダー専用の5属性（サポート・ギアは独立カテゴリのため属性を持たない）
export const ELEMENTS = {
  pump:     { id: 'pump',     name: 'パンプ',     icon: '🔥', color: '#F97316', bg: 'linear-gradient(135deg,#7C2D12,#EA580C)', badge: '#FB923C' },
  nutri:    { id: 'nutri',    name: 'ニュートリ', icon: '🌿', color: '#10B981', bg: 'linear-gradient(135deg,#064E3B,#10B981)', badge: '#34D399' },
  recovery: { id: 'recovery', name: 'リカバリー', icon: '💧', color: '#06B6D4', bg: 'linear-gradient(135deg,#164E63,#06B6D4)', badge: '#22D3EE' },
  metabo:   { id: 'metabo',   name: 'メタボ',     icon: '⚡', color: '#F59E0B', bg: 'linear-gradient(135deg,#78350F,#F59E0B)', badge: '#FBBF24' },
  cheat:    { id: 'cheat',    name: 'チート',     icon: '😈', color: '#A855F7', bg: 'linear-gradient(135deg,#4C1D95,#9333EA)', badge: '#C084FC' }
};

export const CARD_CATEGORY_META = {
  support: { id: 'support', name: 'サポート', icon: '📣', color: '#FB7185', bg: 'linear-gradient(135deg,#881337,#E11D48)', badge: '#FDA4AF' },
  gear:    { id: 'gear',    name: 'ギア道具', icon: '🔧', color: '#38BDF8', bg: 'linear-gradient(135deg,#0C4A6E,#0284C7)', badge: '#7DD3FC' }
};

/** カードの表示用カラー・アイコン・ラベル（バイタリア/リーダーは5属性、サポート/ギアは独立カテゴリ） */
export function getCardVisualMeta(card) {
  if (!card) return CARD_CATEGORY_META.gear;
  if (card.type === 'support') return CARD_CATEGORY_META.support;
  if (card.type === 'gear') return CARD_CATEGORY_META.gear;
  return ELEMENTS[card.element] || CARD_CATEGORY_META.gear;
}

/** 「禁断の〇〇」シリーズ判定（全禁断あわせてデッキ合計1枚制限） */
export function isForbiddenCard(card) {
  return Boolean(card && (card.isForbidden || card.deckLimit === 1 || String(card.name || '').startsWith('禁断の')));
}

/** 同一カード（baseId）のデッキ投入上限枚数（通常2枚／禁断シリーズ1枚） */
export function getCardDeckLimit(card) {
  if (!card) return 2;
  if (typeof card.deckLimit === 'number') return card.deckLimit;
  return isForbiddenCard(card) ? 1 : 2;
}

/** デッキ内の「禁断シリーズ」合計枚数をカウント */
export function countForbiddenCards(cardIds) {
  let count = 0;
  for (const cid of (Array.isArray(cardIds) ? cardIds : [])) {
    if (isForbiddenCard(getCardById(cid))) count += 1;
  }
  return count;
}

/** デッキ20枚の妥当性チェック（枚数・たね2枚以上・同名2枚上限・全禁断シリーズ合計1枚制限） */
export function validateDeckCards(cardIds) {
  const list = Array.isArray(cardIds) ? cardIds : [];
  let basicCount = 0;
  let forbiddenTotal = 0;
  const baseCounts = {};
  let limitViolation = null;

  for (const cid of list) {
    const c = getCardById(cid);
    if (!c) continue;
    if (c.type === 'unit' && c.stage === 'basic') basicCount += 1;
    if (isForbiddenCard(c)) forbiddenTotal += 1;
    baseCounts[c.baseId] = (baseCounts[c.baseId] || 0) + 1;
    const limit = getCardDeckLimit(c);
    if (baseCounts[c.baseId] > limit && !isForbiddenCard(c)) {
      limitViolation = c.name;
    }
  }

  if (forbiddenTotal > 1) {
    return { ok: false, basicCount, reason: '🚫 禁断シリーズは全種あわせて1枚まで' };
  }
  if (limitViolation) {
    return { ok: false, basicCount, reason: `《${limitViolation}》は同名2枚まで` };
  }
  if (list.length !== 20 || basicCount < 2) {
    return { ok: false, basicCount, reason: '20枚＆ベース2枚以上必要' };
  }
  return { ok: true, basicCount, reason: '' };
}

// 5属性の弱点ループ（弱点を突くとダメージ +20）
// 🔥パンプ ▶ 😈チート ▶ 🌿ニュートリ ▶ ⚡メタボ ▶ 💧リカバリー ▶ 🔥パンプ
export const WEAKNESS_BONUS = 20;
export const WEAKNESS_MAP = {
  pump: 'recovery',
  recovery: 'metabo',
  metabo: 'nutri',
  nutri: 'cheat',
  cheat: 'pump'
};

export function getWeaknessElement(elementId) {
  const weakId = WEAKNESS_MAP[elementId];
  return weakId ? ELEMENTS[weakId] : null;
}

export function isWeakAgainst(defenderElement, attackerElement) {
  return Boolean(defenderElement && attackerElement && WEAKNESS_MAP[defenderElement] === attackerElement);
}

// 健康テーマの状態異常（厳選3種・複数同時付与対応）
export const STATUS_INFO = {
  sore:   { id: 'sore',   icon: '💢', name: '筋肉痛', desc: 'ターン終了ごとに10ダメージ（✨無痛中ならデメリット無効／交代・回復で治癒）', color: '#FB923C' },
  sleepy: { id: 'sleepy', icon: '😴', name: '眠気',   desc: 'ターン開始時50%で表が出ないとワザ不可（✨無痛中は行動可）。※コーチラグのみ眠気中（相手付与も可）に被弾時コイン表で脱力ガード-30軽減！', color: '#60A5FA' },
  full:   { id: 'full',   icon: '🍔', name: '満腹',   desc: '次の番、交代不可＆ワザダメージ-10（✨無痛中ならデメリット無効／1ターン経過・回復で治癒）', color: '#C084FC' }
};

export const RARITIES = {
  C:  { id: 'C',  symbol: 'C',     label: 'コモン',       rank: 1, dust: 10,  craftCost: 35,  color: '#94A3B8' },
  U:  { id: 'U',  symbol: 'U',     label: 'アンコモン',   rank: 2, dust: 20,  craftCost: 70,  color: '#38BDF8' },
  R:  { id: 'R',  symbol: 'R',     label: 'レア',         rank: 3, dust: 40,  craftCost: 150, color: '#34D399' },
  EX: { id: 'EX', symbol: '★APEX', label: 'アペックス',   rank: 4, dust: 100, craftCost: 400, color: '#F59E0B' },
  AR: { id: 'AR', symbol: '★★SP',  label: 'スペシャル',   rank: 5, dust: 180, craftCost: 700, color: '#EC4899' },
  UR: { id: 'UR', symbol: '🏆LR',  label: 'レジェンド',   rank: 6, dust: 400, craftCost: 1500, color: '#FDE047' }
};

export const PACKS = [
  {
    id: 'pack_vol1_origin',
    vol: 'Vol.1',
    editionLabel: '第1弾パック',
    name: 'バイタル・オリジン',
    subtitle: '全属性バランス収録・VITALIA 記念すべき第1弾！',
    badge: '第1弾 Vol.1',
    accent: '#14B8A6',
    gradient: 'linear-gradient(155deg, #091326 0%, #0D4A4E 52%, #14B8A6 100%)',
    coverImage: 'images/cards/chicken_valkyrie.jpg',
    focusElements: null
  }
];

export const PACK_RATES = [
  { slot: '1〜3枚目（通常枠）', rates: [
    { rarity: 'C', pct: 65 },
    { rarity: 'U', pct: 35 }
  ]},
  { slot: '4枚目（チャンス枠）', rates: [
    { rarity: 'U', pct: 50 },
    { rarity: 'R', pct: 36 },
    { rarity: 'EX', pct: 10 },
    { rarity: 'AR', pct: 4 }
  ]},
  { slot: '5枚目（レア確定・大当たり枠）', rates: [
    { rarity: 'R', pct: 60 },
    { rarity: 'EX', pct: 24 },
    { rarity: 'AR', pct: 12 },
    { rarity: 'UR', pct: 4 }
  ]}
];

function imgArt(filename, holoStyle = 'none', frameStyle = 'standard') {
  return {
    mode: 'single',
    image: `images/cards/${filename}`,
    layers: null,
    holoStyle,
    frameStyle
  };
}

function pendingAiArt(filename, vectorKey, holoStyle = 'none', frameStyle = 'standard') {
  return {
    mode: 'vector',
    image: null,
    plannedImage: `images/cards/${filename}`,
    vectorKey,
    layers: null,
    holoStyle,
    frameStyle
  };
}

export const CARDS = [
  // ======================== リーダーカード（5属性×1名＝全5キャラ10種／UR完備・ゲージ満タンで何度でも発動可） ========================
  {
    id: 'ld_ai_sora',
    baseId: 'ld_ai_sora',
    name: 'AIトレーナー・ソラ',
    type: 'leader',
    element: 'recovery',
    rarity: 'R',
    leaderHp: 280,
    zoneCost: 6,
    zoneName: 'オプティマル・ガイド',
    zoneDesc: '相手のバトル場とベンチ全員に10ダメージを与え、山札から1枚ドロー＆このターン交代コスト0！',
    zoneEffect: { directEnemyDamage: 10, benchDamageAll: 10, draw: 1, freeRetreat: true },
    flavor: '「今日のコンディションは絶好調。全体を見渡して最適解でいこう！」',
    art: imgArt('leader_ai_trainer.jpg', 'foil', 'standard')
  },
  {
    id: 'ld_ai_sora_ur',
    baseId: 'ld_ai_sora',
    name: 'AIトレーナー・ソラ',
    type: 'leader',
    element: 'recovery',
    rarity: 'UR',
    leaderHp: 280,
    zoneCost: 6,
    zoneName: 'オプティマル・ガイド',
    zoneDesc: '相手のバトル場とベンチ全員に10ダメージを与え、山札から1枚ドロー＆このターン交代コスト0！',
    zoneEffect: { directEnemyDamage: 10, benchDamageAll: 10, draw: 1, freeRetreat: true },
    flavor: '「限界のその先へ——AIと君の最強タッグで盤面を制圧しよう。」',
    art: imgArt('leader_ai_trainer.jpg', 'gold', 'crown')
  },
  {
    id: 'ld_pump_gou',
    baseId: 'ld_pump_gou',
    name: '熱血パンプコーチ・ゴウ',
    type: 'leader',
    element: 'pump',
    rarity: 'R',
    leaderHp: 280,
    zoneCost: 6,
    zoneName: 'リミット・パンプ',
    zoneDesc: 'このターン、バトル場のワザダメージ+20＆自分のワザの反動ダメージをすべて0にする！',
    zoneEffect: { damageBuff: 20, nullifyRecoil: true },
    flavor: '「反動なんか恐れるな！あと2回、限界をぶち破れ！！」',
    art: imgArt('leader_pump_coach.jpg', 'foil', 'standard')
  },
  {
    id: 'ld_pump_gou_ur',
    baseId: 'ld_pump_gou',
    name: '熱血パンプコーチ・ゴウ',
    type: 'leader',
    element: 'pump',
    rarity: 'UR',
    leaderHp: 280,
    zoneCost: 6,
    zoneName: 'リミット・パンプ',
    zoneDesc: 'このターン、バトル場のワザダメージ+20＆自分のワザの反動ダメージをすべて0にする！',
    zoneEffect: { damageBuff: 20, nullifyRecoil: true },
    flavor: '「黄金の鋼筋で限界を超えたその1レップが、お前を伝説に変える！！」',
    art: imgArt('leader_pump_coach.jpg', 'gold', 'crown')
  },
  {
    id: 'ld_nutri_hana',
    baseId: 'ld_nutri_hana',
    name: '管理栄養士・ハナ',
    type: 'leader',
    element: 'nutri',
    rarity: 'EX',
    leaderHp: 300,
    zoneCost: 6,
    zoneName: 'パーフェクトPFC',
    zoneDesc: '味方全員のHPを20回復し、味方全員の状態異常をすべて治癒する！',
    zoneEffect: { healAll: 20, cureAllStatus: true },
    flavor: '「食べたものが、揺るがない鉄壁のあなたを作ります。」',
    art: imgArt('leader_nutri_hana.jpg', 'foil', 'ex')
  },
  {
    id: 'ld_nutri_hana_ur',
    baseId: 'ld_nutri_hana',
    name: '管理栄養士・ハナ',
    type: 'leader',
    element: 'nutri',
    rarity: 'UR',
    leaderHp: 300,
    zoneCost: 6,
    zoneName: 'パーフェクトPFC',
    zoneDesc: '味方全員のHPを20回復し、味方全員の状態異常をすべて治癒する！',
    zoneEffect: { healAll: 20, cureAllStatus: true },
    flavor: '「黄金比のバランスが、しなやかで揺るがない最強の体を育みます。」',
    art: imgArt('leader_nutri_hana.jpg', 'gold', 'crown')
  },
  {
    id: 'ld_sprint_ren',
    baseId: 'ld_sprint_ren',
    name: '疾風トレーナー・レン',
    type: 'leader',
    element: 'metabo',
    rarity: 'EX',
    leaderHp: 250,
    zoneCost: 4,
    zoneName: 'ハイパー・シンクロ',
    zoneDesc: 'このターン、自分のワザ必要エネルギーをすべて-1（最小0）！',
    zoneEffect: { moveCostDiscount: 1, moveCostDiscountTurns: 1 },
    flavor: '「立ち止まるな！神速の加速で何度でも一気に畳みかけるぞ！」',
    art: imgArt('leader_sprint_ren.jpg', 'foil', 'ex')
  },
  {
    id: 'ld_sprint_ren_ur',
    baseId: 'ld_sprint_ren',
    name: '疾風トレーナー・レン',
    type: 'leader',
    element: 'metabo',
    rarity: 'UR',
    leaderHp: 250,
    zoneCost: 4,
    zoneName: 'ハイパー・シンクロ',
    zoneDesc: 'このターン、自分のワザ必要エネルギーをすべて-1（最小0）！',
    zoneEffect: { moveCostDiscount: 1, moveCostDiscountTurns: 1 },
    flavor: '「黄金の疾風となれ！神速の加速で全てを置き去りにする！」',
    art: imgArt('leader_sprint_ren.jpg', 'gold', 'crown')
  },
  {
    id: 'ld_cheat_kuro',
    baseId: 'ld_cheat_kuro',
    name: '誘惑の夜食魔・クロ',
    type: 'leader',
    element: 'cheat',
    rarity: 'EX',
    leaderHp: 270,
    zoneCost: 6,
    zoneName: '禁断の深夜解放',
    zoneDesc: '相手バトル場に10ダメージ！自分のバトル場を✨無痛状態にし、相手と自分のバトル場をどちらも🍔満腹＆💢筋肉痛にする！',
    zoneEffect: { directEnemyDamage: 10, grantPainless: true, inflictEnemyStatuses: ['full', 'sore'], selfStatuses: ['full', 'sore'] },
    flavor: '「今日は頑張っただろ？……お前も相手も、背徳の夜へ引きずり込んでやる。」',
    art: imgArt('leader_cheat_kuro.jpg', 'prism', 'ex')
  },
  {
    id: 'ld_cheat_kuro_ur',
    baseId: 'ld_cheat_kuro',
    name: '誘惑の夜食魔・クロ',
    type: 'leader',
    element: 'cheat',
    rarity: 'UR',
    leaderHp: 270,
    zoneCost: 6,
    zoneName: '禁断の深夜解放',
    zoneDesc: '相手バトル場に10ダメージ！自分のバトル場を✨無痛状態にし、相手と自分のバトル場をどちらも🍔満腹＆💢筋肉痛にする！',
    zoneEffect: { directEnemyDamage: 10, grantPainless: true, inflictEnemyStatuses: ['full', 'sore'], selfStatuses: ['full', 'sore'] },
    flavor: '「黄金に輝く背徳の夜へようこそ。満腹も痛みも、すべて力に変えろ。」',
    art: imgArt('leader_cheat_kuro.jpg', 'gold', 'crown')
  },

  // ======================== 🌿ニュートリ（鉄壁耐久・回復型：低〜中火力・反動なし・最高HP・逃げ高め） ========================
  {
    id: 'u_chick_sprout',
    baseId: 'u_chick_sprout',
    name: 'ささみヒヨコ',
    type: 'unit',
    stage: 'basic',
    element: 'nutri',
    rarity: 'C',
    hp: 70,
    retreatCost: 2,
    moves: [
      { name: 'ピュアつつき', cost: 1, damage: 20, healSelf: 10, desc: '自分のHPを10回復。高タンパクな粘りの一撃。' }
    ],
    flavor: '「高タンパク・低脂質の小さな原石。」',
    art: imgArt('chick_sprout.jpg', 'none', 'standard')
  },
  {
    id: 'u_chicken_valkyrie',
    baseId: 'u_chicken_valkyrie',
    name: '純白翼のチキン・ヴァルキリー APEX',
    type: 'unit',
    stage: 'stage1',
    evolvesFrom: 'u_chick_sprout',
    isEx: true,
    element: 'nutri',
    rarity: 'EX',
    hp: 150,
    retreatCost: 2,
    moves: [
      { name: 'プロテイン光波', cost: 1, damage: 30, healSelf: 20, desc: '自分のHPを20回復。' },
      { name: '白翼ノヴァ', cost: 3, damage: 80, healAll: 20, desc: '味方全員のHPを20回復！' }
    ],
    flavor: '「純粋なるタンパク質が翼となり、あらゆる疲労を浄化する。」',
    art: imgArt('chicken_valkyrie.jpg', 'foil', 'ex')
  },
  {
    id: 'u_chicken_valkyrie_ur',
    baseId: 'u_chicken_valkyrie',
    name: '純白翼のチキン・ヴァルキリー APEX',
    type: 'unit',
    stage: 'stage1',
    evolvesFrom: 'u_chick_sprout',
    isEx: true,
    element: 'nutri',
    rarity: 'UR',
    hp: 150,
    retreatCost: 2,
    moves: [
      { name: 'プロテイン光波', cost: 1, damage: 30, healSelf: 20, desc: '自分のHPを20回復。' },
      { name: '白翼ノヴァ', cost: 3, damage: 80, healAll: 20, desc: '味方全員のHPを20回復！' }
    ],
    flavor: '「黄金の結晶を纏いし、栄養界の頂点に君臨する伝説。」',
    art: imgArt('chicken_valkyrie.jpg', 'gold', 'crown')
  },
  {
    id: 'u_broccoli_guard',
    baseId: 'u_broccoli_guard',
    name: '緑樹の精霊 ブロッコリア',
    type: 'unit',
    stage: 'basic',
    element: 'nutri',
    rarity: 'U',
    hp: 90,
    retreatCost: 2,
    moves: [
      { name: 'ビタミンバリア', cost: 1, damage: 10, shieldNext: 20, desc: '次の相手の攻撃ダメージを-20軽減。' },
      { name: 'クロロフィル打撃', cost: 2, damage: 40, healSelf: 20, desc: '自分のHPを20回復。' }
    ],
    flavor: '「マッチョたちが最も信頼を寄せる緑の守護者。」',
    art: imgArt('broccoli_guardian.jpg', 'none', 'standard')
  },
  {
    id: 'u_salmon_knight',
    baseId: 'u_salmon_knight',
    name: 'オメガ騎士 サーモンナイト',
    type: 'unit',
    stage: 'basic',
    element: 'nutri',
    rarity: 'R',
    hp: 100,
    retreatCost: 2,
    moves: [
      { name: '良質脂質の斬撃', cost: 2, damage: 50, healSelf: 20, desc: '自分のHPを20回復。鉄壁の回復騎士。' }
    ],
    flavor: '「良質なオメガ3が、しなやかで錆びない体を創る。」',
    art: imgArt('salmon_knight.jpg', 'foil', 'standard')
  },
  {
    id: 'u_genmai_golem',
    baseId: 'u_genmai_golem',
    name: '玄米ゴレム',
    type: 'unit',
    stage: 'basic',
    element: 'nutri',
    rarity: 'C',
    hp: 90,
    retreatCost: 2,
    moves: [
      { name: 'じわじわ吸収', cost: 1, damage: 10, shieldNext: 10, desc: '次の相手の攻撃ダメージを-10軽減。' }
    ],
    flavor: '「ゆっくり満たされる低GIの力が、ぶれない土台を築く。」',
    art: imgArt('genmai_golem.jpg', 'none', 'standard')
  },
  {
    id: 'u_genmai_titan',
    baseId: 'u_genmai_titan',
    name: '低GI守護神 ゲンマイ・タイタン APEX',
    type: 'unit',
    stage: 'stage1',
    evolvesFrom: 'u_genmai_golem',
    isEx: true,
    element: 'nutri',
    rarity: 'EX',
    hp: 170,
    retreatCost: 3,
    moves: [
      { name: 'ホールグレイン・ガード', cost: 2, damage: 40, shieldNext: 20, desc: '次の相手の攻撃ダメージを-20軽減。' },
      { name: '悠久の玄米ハンマー', cost: 3, damage: 80, healSelf: 30, desc: '自分のHPを30回復！' }
    ],
    flavor: '「豊穣の稲穂を背負い、あらゆる猛攻を受け切る不動の巨神。」',
    art: imgArt('genmai_titan.jpg', 'foil', 'ex')
  },
  {
    id: 'u_genmai_titan_ur',
    baseId: 'u_genmai_titan',
    name: '低GI守護神 ゲンマイ・タイタン APEX',
    type: 'unit',
    stage: 'stage1',
    evolvesFrom: 'u_genmai_golem',
    isEx: true,
    element: 'nutri',
    rarity: 'UR',
    hp: 170,
    retreatCost: 3,
    moves: [
      { name: 'ホールグレイン・ガード', cost: 2, damage: 40, shieldNext: 20, desc: '次の相手の攻撃ダメージを-20軽減。' },
      { name: '悠久の玄米ハンマー', cost: 3, damage: 80, healSelf: 30, desc: '自分のHPを30回復！' }
    ],
    flavor: '「黄金の実りを宿す、ニュートリ界最硬の伝説巨神。」',
    art: imgArt('genmai_titan.jpg', 'gold', 'crown')
  },
  {
    id: 'u_egg_boy',
    baseId: 'u_egg_boy',
    name: 'たまごボーイ',
    type: 'unit',
    stage: 'basic',
    element: 'nutri',
    rarity: 'C',
    hp: 80,
    retreatCost: 2,
    moves: [
      { name: 'つるんアタック', cost: 1, damage: 10, healSelf: 10, desc: '自分のHPを10回復。' }
    ],
    flavor: '「アミノ酸スコア100の小さな元気玉。」',
    art: imgArt('egg_boy.jpg', 'none', 'standard')
  },
  {
    id: 'u_egg_paladin',
    baseId: 'u_egg_paladin',
    name: '完全栄養王 エッグ・パラディン',
    type: 'unit',
    stage: 'stage1',
    evolvesFrom: 'u_egg_boy',
    element: 'nutri',
    rarity: 'R',
    hp: 130,
    retreatCost: 2,
    moves: [
      { name: 'アミノ・ヒール', cost: 1, damage: 20, healSelf: 20, cureSelfStatus: true, desc: '自分のHP20回復＆状態異常をすべて回復。' },
      { name: 'パーフェクト・シェル', cost: 2, damage: 50, healAll: 10, desc: '味方全員のHPを10回復！' }
    ],
    flavor: '「鉄壁の殻と完全栄養の輝きで仲間を守り抜く白銀の騎士王。」',
    art: imgArt('egg_paladin.jpg', 'foil', 'standard')
  },
  {
    id: 'u_natto_slime',
    baseId: 'u_natto_slime',
    name: 'なっとうスライム',
    type: 'unit',
    stage: 'basic',
    element: 'nutri',
    rarity: 'C',
    hp: 80,
    retreatCost: 2,
    moves: [
      { name: 'ねばねば回復', cost: 1, damage: 10, healSelf: 20, desc: '自分のHPを20回復。驚異の粘りで序盤を支える！' }
    ],
    flavor: '「かき混ぜるほど粘り強く、腸内環境も盤面も支配する。」',
    art: imgArt('natto_slime.jpg', 'none', 'standard')
  },
  {
    id: 'u_natto_general',
    baseId: 'u_natto_general',
    name: '発酵将軍 ナットウ・ネバラス',
    type: 'unit',
    stage: 'stage1',
    evolvesFrom: 'u_natto_slime',
    element: 'nutri',
    rarity: 'U',
    hp: 130,
    retreatCost: 3,
    moves: [
      { name: '発酵ネバロック', cost: 2, damage: 40, healSelf: 20, inflictStatus: 'full', desc: '自分のHP20回復＆相手を🍔満腹にして交代を封じる！' }
    ],
    flavor: '「千の発酵糸で敵の足を止め、粘り勝ちを収める老獪な名将。」',
    art: imgArt('natto_general.jpg', 'none', 'standard')
  },
  {
    id: 'u_avocado_fairy',
    baseId: 'u_avocado_fairy',
    name: 'アボカド・フェアリー',
    type: 'unit',
    stage: 'basic',
    element: 'nutri',
    rarity: 'U',
    hp: 90,
    retreatCost: 2,
    moves: [
      { name: '森のバター恵み', cost: 1, damage: 10, healBench: 30, desc: '傷ついた自分のベンチ1体のHPを30回復！' }
    ],
    flavor: '「良質な不飽和脂肪酸の雫が、控えの仲間をやさしく癒やす。」',
    art: imgArt('avocado_fairy.jpg', 'none', 'standard')
  },

  // ======================== 🔥パンプ（全属性No.1火力・反動あり・やや多エネ・やや高HP・逃げ普通） ========================
  {
    id: 'u_pump_cub',
    baseId: 'u_pump_cub',
    name: 'ダンベル・カブ',
    type: 'unit',
    stage: 'basic',
    element: 'pump',
    rarity: 'C',
    hp: 70,
    retreatCost: 1,
    moves: [
      { name: 'ウォームアップ', cost: 1, damage: 20, desc: '基礎から叩き込む力強い一撃。' }
    ],
    flavor: '「今日も1セット目から全力で吠える小さな獅子。」',
    art: imgArt('pump_cub.jpg', 'none', 'standard')
  },
  {
    id: 'u_pump_leon',
    baseId: 'u_pump_leon',
    name: '鋼筋の守護獣 パンプレオン APEX',
    type: 'unit',
    stage: 'stage1',
    evolvesFrom: 'u_pump_cub',
    isEx: true,
    element: 'pump',
    rarity: 'EX',
    hp: 150,
    retreatCost: 2,
    moves: [
      { name: 'スクワット・スタンプ', cost: 2, damage: 70, selfDamage: 10, desc: '自分に10反動。大地を揺るがす剛撃。' },
      { name: 'マックス・ベンチブレイク', cost: 3, damage: 130, selfDamage: 20, desc: '自分に20反動。全属性トップの最大火力！' }
    ],
    flavor: '「鍛え抜かれた鋼の筋繊維は、あらゆる言い訳を粉砕する。」',
    art: imgArt('squat_titan.jpg', 'foil', 'ex')
  },
  {
    id: 'u_pump_leon_ur',
    baseId: 'u_pump_leon',
    name: '鋼筋の守護獣 パンプレオン APEX',
    type: 'unit',
    stage: 'stage1',
    evolvesFrom: 'u_pump_cub',
    isEx: true,
    element: 'pump',
    rarity: 'UR',
    hp: 150,
    retreatCost: 2,
    moves: [
      { name: 'スクワット・スタンプ', cost: 2, damage: 70, selfDamage: 10, desc: '自分に10反動。大地を揺るがす剛撃。' },
      { name: 'マックス・ベンチブレイク', cost: 3, damage: 130, selfDamage: 20, desc: '自分に20反動。全属性トップの最大火力！' }
    ],
    flavor: '「黄金の鋼筋を纏いし、パンプ界の頂点に君臨する伝説の獅子。」',
    art: imgArt('squat_titan.jpg', 'gold', 'crown')
  },
  {
    id: 'u_chinning_monkey',
    baseId: 'u_chinning_monkey',
    name: 'チンニング・モンキー',
    type: 'unit',
    stage: 'basic',
    element: 'pump',
    rarity: 'C',
    hp: 70,
    retreatCost: 1,
    moves: [
      { name: 'ぶらさがりキック', cost: 1, damage: 30, selfDamage: 10, desc: '自分に10反動。鉄棒から放つ鋭い一撃。' }
    ],
    flavor: '「自分の体重を引き上げるたび、背中に炎の翼が芽生える。」',
    art: imgArt('chinning_monkey.jpg', 'none', 'standard')
  },
  {
    id: 'u_pullup_kong',
    baseId: 'u_pullup_kong',
    name: '広背翼 プルアップ・コング APEX',
    type: 'unit',
    stage: 'stage1',
    evolvesFrom: 'u_chinning_monkey',
    isEx: true,
    element: 'pump',
    rarity: 'EX',
    hp: 150,
    retreatCost: 2,
    moves: [
      { name: 'ラットプル・クラッシュ', cost: 2, damage: 60, selfDamage: 10, removeEnemyEnergyCoinFlip: 1, desc: '自分に10反動。コイン表なら相手バトル場のエネルギーを1個除外！' },
      { name: '広背翼ブレイク', cost: 3, damage: 120, selfDamage: 20, desc: '自分に20反動。炎の広背翼で叩き込む剛腕フィニッシュ！' }
    ],
    flavor: '「鍛え抜かれた広背筋は翼となり、大空すらも握り潰す。」',
    art: imgArt('pullup_kong.jpg', 'foil', 'ex')
  },
  {
    id: 'u_pullup_kong_ur',
    baseId: 'u_pullup_kong',
    name: '広背翼 プルアップ・コング APEX',
    type: 'unit',
    stage: 'stage1',
    evolvesFrom: 'u_chinning_monkey',
    isEx: true,
    element: 'pump',
    rarity: 'UR',
    hp: 150,
    retreatCost: 2,
    moves: [
      { name: 'ラットプル・クラッシュ', cost: 2, damage: 60, selfDamage: 10, removeEnemyEnergyCoinFlip: 1, desc: '自分に10反動。コイン表なら相手バトル場のエネルギーを1個除外！' },
      { name: '広背翼ブレイク', cost: 3, damage: 120, selfDamage: 20, desc: '自分に20反動。炎の広背翼で叩き込む剛腕フィニッシュ！' }
    ],
    flavor: '「黄金の広背翼を広げ、すべての限界を粉砕する伝説の剛王。」',
    art: imgArt('pullup_kong.jpg', 'gold', 'crown')
  },
  {
    id: 'u_plank_golem',
    baseId: 'u_plank_golem',
    name: '体幹要塞 プランクゴーレム',
    type: 'unit',
    stage: 'basic',
    element: 'pump',
    rarity: 'U',
    hp: 100,
    retreatCost: 2,
    moves: [
      { name: 'アイアンコア', cost: 2, damage: 50, shieldNext: 20, desc: '次の相手の攻撃ダメージを-20。パンプの頼れる盾役。' }
    ],
    flavor: '「60秒の静止が、揺るがぬ体幹を築き上げる。」',
    art: imgArt('plank_golem.jpg', 'none', 'standard')
  },
  {
    id: 'u_pushup_wolf',
    baseId: 'u_pushup_wolf',
    name: '腕立狼 プッシュウルフ',
    type: 'unit',
    stage: 'basic',
    element: 'pump',
    rarity: 'R',
    hp: 80,
    retreatCost: 1,
    moves: [
      { name: '連撃プッシュ', cost: 1, damage: 20, desc: 'テンポよく打ち込む軽快な一撃。' },
      { name: '追い込みラッシュ', cost: 2, damage: 60, selfDamage: 10, inflictStatus: 'sore', desc: '自分に10反動。相手を💢筋肉痛にする。' }
    ],
    flavor: '「自重こそ最強の武器。床さえあればそこがジムだ。」',
    art: imgArt('pushup_wolf.jpg', 'foil', 'standard')
  },
  {
    id: 'u_abroller_beetle',
    baseId: 'u_abroller_beetle',
    name: 'アブローラー・ビートル',
    type: 'unit',
    stage: 'basic',
    element: 'pump',
    rarity: 'C',
    hp: 70,
    retreatCost: 1,
    moves: [
      { name: 'コロコロ体幹撃', cost: 1, damage: 20, inflictStatus: 'sore', desc: '相手を💢筋肉痛にする。' }
    ],
    flavor: '「立ちコロの向こう側に、割れた腹筋の真理がある。」',
    art: imgArt('abroller_beetle.jpg', 'none', 'standard')
  },
  {
    id: 'u_sixpack_knight',
    baseId: 'u_sixpack_knight',
    name: 'シックスパック・ナイト',
    type: 'unit',
    stage: 'stage1',
    evolvesFrom: 'u_abroller_beetle',
    element: 'pump',
    rarity: 'R',
    hp: 130,
    retreatCost: 1,
    moves: [
      { name: '腹筋ブレイド', cost: 1, damage: 40, desc: '研ぎ澄まされた体幹の斬撃。' },
      { name: 'シックス・パニッシャー', cost: 2, damage: 60, selfDamage: 10, bonusIfEnemyStatus: { status: 'sore', bonus: 30 }, desc: '自分に10反動。相手が💢筋肉痛なら+30ダメージ（計90）！' }
    ],
    flavor: '「彫刻のごとき6つの鎧が、筋肉痛の敵を容赦なく打ち抜く。」',
    art: imgArt('sixpack_knight.jpg', 'foil', 'standard')
  },
  {
    id: 'u_deadlift_bear',
    baseId: 'u_deadlift_bear',
    name: 'デッドリフト・ベア',
    type: 'unit',
    stage: 'basic',
    element: 'pump',
    rarity: 'U',
    hp: 100,
    retreatCost: 2,
    moves: [
      { name: 'ウォームアップ引き', cost: 2, damage: 50, selfDamage: 10, desc: '自分に10反動。背筋を温める重量級の一撃。' },
      { name: 'マックス・デッドリフト', cost: 3, damage: 110, selfDamage: 20, desc: '自分に20反動。圧倒的パワーで叩き伏せる！' }
    ],
    flavor: '「200キロのバーベルを軽々と持ち上げる森のパワーリフター。」',
    art: imgArt('deadlift_bear.jpg', 'none', 'standard')
  },
  {
    id: 'u_kettlebell_spirit',
    baseId: 'u_kettlebell_spirit',
    name: 'ケトルベル・スピリット',
    type: 'unit',
    stage: 'basic',
    element: 'pump',
    rarity: 'U',
    hp: 80,
    retreatCost: 1,
    moves: [
      { name: 'スイング・チャージ', cost: 1, damage: 20, nextTurnBuff: 20, desc: '次の自分の番、自分のワザダメージ+20！' }
    ],
    flavor: '「遠心力で溜めた熱量が、次の一撃を倍増させる。」',
    art: imgArt('kettlebell_spirit.jpg', 'none', 'standard')
  },

  // ======================== 💧リカバリー（万能・バトル場＆控え同時攻撃・反動なし・普通HP・逃げ軽め） ========================
  {
    id: 'u_flex_cygnet',
    baseId: 'u_flex_cygnet',
    name: 'のびのび白鳥',
    type: 'unit',
    stage: 'basic',
    element: 'recovery',
    rarity: 'C',
    hp: 60,
    retreatCost: 0,
    moves: [
      { name: '深呼吸ブリーズ', cost: 1, damage: 10, benchDamage: 10, desc: '相手ベンチ1体にも10ダメージ。交代コスト0。' }
    ],
    flavor: '「肩甲骨をほぐせば、相手ベンチまで見渡す視界が開ける。」',
    art: imgArt('flex_cygnet.jpg', 'none', 'standard')
  },
  {
    id: 'u_flex_swan',
    baseId: 'u_flex_swan',
    name: '静寂の舞姫 フレックスワン',
    type: 'unit',
    stage: 'stage1',
    evolvesFrom: 'u_flex_cygnet',
    element: 'recovery',
    rarity: 'R',
    hp: 110,
    retreatCost: 1,
    moves: [
      { name: 'しなやか流し', cost: 1, damage: 30, benchDamage: 10, desc: '相手ベンチ1体にも10ダメージ。' },
      { name: 'リカバリー・ウェーブ', cost: 2, damage: 50, benchDamageAll: 10, desc: '相手ベンチ全員にも10ダメージ！' }
    ],
    flavor: '「しなやかな波紋が、バトル場から控えの奥まで余さず届く。」',
    art: imgArt('stretch_swan.jpg', 'foil', 'standard')
  },
  {
    id: 'u_flex_swan_ar',
    baseId: 'u_flex_swan',
    name: '静寂の舞姫 フレックスワン',
    type: 'unit',
    stage: 'stage1',
    evolvesFrom: 'u_flex_cygnet',
    element: 'recovery',
    rarity: 'AR',
    hp: 110,
    retreatCost: 1,
    moves: [
      { name: 'しなやか流し', cost: 1, damage: 30, benchDamage: 10, desc: '相手ベンチ1体にも10ダメージ。' },
      { name: 'リカバリー・ウェーブ', cost: 2, damage: 50, benchDamageAll: 10, desc: '相手ベンチ全員にも10ダメージ！' }
    ],
    flavor: '「水面を滑るように、関節と呼吸がひとつに溶け合う。」',
    art: imgArt('stretch_swan.jpg', 'prism', 'fullart')
  },
  {
    id: 'u_sleep_owl',
    baseId: 'u_sleep_owl',
    name: '熟睡フクロウ レムオウル',
    type: 'unit',
    stage: 'basic',
    element: 'recovery',
    rarity: 'U',
    hp: 80,
    retreatCost: 1,
    moves: [
      { name: '8時間の静寂', cost: 2, damage: 30, benchDamage: 10, inflictStatus: 'sleepy', desc: '相手ベンチ1体にも10ダメージ＆相手を😴眠気にする。' }
    ],
    flavor: '「静かな羽音が戦場全体を包み込み、控えにも波紋を広げる。」',
    art: imgArt('sleep_owl.jpg', 'none', 'standard')
  },
  {
    id: 'u_loyly_steam',
    baseId: 'u_loyly_steam',
    name: 'ロウリュ・スチーム',
    type: 'unit',
    stage: 'basic',
    element: 'recovery',
    rarity: 'C',
    hp: 70,
    retreatCost: 1,
    moves: [
      { name: 'あったかスチーム', cost: 1, damage: 20, benchDamage: 10, desc: '相手ベンチ1体にも10ダメージ。' }
    ],
    flavor: '「熱した石に水をかければ、蒸気が戦場全体へ広がる。」',
    art: imgArt('loyly_steam.jpg', 'none', 'standard')
  },
  {
    id: 'u_sauna_phoenix',
    baseId: 'u_sauna_phoenix',
    name: 'ととのい精霊 サウナ・フェニックス APEX',
    type: 'unit',
    stage: 'stage1',
    evolvesFrom: 'u_loyly_steam',
    isEx: true,
    element: 'recovery',
    rarity: 'EX',
    hp: 140,
    retreatCost: 1,
    moves: [
      { name: '熱波ロウリュ', cost: 2, damage: 40, benchDamage: 20, cureSelfStatus: true, desc: '相手ベンチ1体にも20ダメージ＆自分の状態異常回復！' },
      { name: '極上ととのいフェニックス', cost: 3, damage: 70, benchDamageAll: 20, healAll: 10, desc: '相手ベンチ全員にも20ダメージ＆味方全員のHP10回復！' }
    ],
    flavor: '「温冷交代浴の熱波が敵陣全体を貫き、味方をととのえる不死鳥。」',
    art: imgArt('sauna_phoenix.jpg', 'foil', 'ex')
  },
  {
    id: 'u_sauna_phoenix_ur',
    baseId: 'u_sauna_phoenix',
    name: 'ととのい精霊 サウナ・フェニックス APEX',
    type: 'unit',
    stage: 'stage1',
    evolvesFrom: 'u_loyly_steam',
    isEx: true,
    element: 'recovery',
    rarity: 'UR',
    hp: 140,
    retreatCost: 1,
    moves: [
      { name: '熱波ロウリュ', cost: 2, damage: 40, benchDamage: 20, cureSelfStatus: true, desc: '相手ベンチ1体にも20ダメージ＆自分の状態異常回復！' },
      { name: '極上ととのいフェニックス', cost: 3, damage: 70, benchDamageAll: 20, healAll: 10, desc: '相手ベンチ全員にも20ダメージ＆味方全員のHP10回復！' }
    ],
    flavor: '「黄金の蒸気と永遠の再生を司る、至高のととのい神鳥。」',
    art: imgArt('sauna_phoenix.jpg', 'gold', 'crown')
  },
  {
    id: 'u_spa_turtle',
    baseId: 'u_spa_turtle',
    name: 'ホット・スパタートル',
    type: 'unit',
    stage: 'basic',
    element: 'recovery',
    rarity: 'C',
    hp: 80,
    retreatCost: 1,
    moves: [
      { name: 'ほっこり湯波', cost: 1, damage: 10, benchDamage: 10, shieldNext: 10, desc: '相手ベンチ1体にも10ダメージ＆次の被ダメ-10。' }
    ],
    flavor: '「ぬるめの湯船に15分。広がる波紋が控えの敵まで揺らす。」',
    art: imgArt('spa_turtle.jpg', 'none', 'standard')
  },
  {
    id: 'u_onsen_tortoise',
    baseId: 'u_onsen_tortoise',
    name: '秘湯守護神 オンセン・トータス',
    type: 'unit',
    stage: 'stage1',
    evolvesFrom: 'u_spa_turtle',
    element: 'recovery',
    rarity: 'R',
    hp: 120,
    retreatCost: 1,
    moves: [
      { name: '源泉スプラッシュ', cost: 1, damage: 20, benchDamage: 10, desc: '相手ベンチ1体にも10ダメージ。' },
      { name: '湯けむり子守唄', cost: 2, damage: 40, benchDamageAll: 10, inflictStatus: 'sleepy', desc: '相手ベンチ全員にも10ダメージ＆相手を😴眠気にする！' }
    ],
    flavor: '「背中に湧き出る極上の源泉が、敵陣全体を包み込む。」',
    art: imgArt('onsen_tortoise.jpg', 'foil', 'standard')
  },
  {
    id: 'u_yoga_cat',
    baseId: 'u_yoga_cat',
    name: 'ヨガ・キャット',
    type: 'unit',
    stage: 'basic',
    element: 'recovery',
    rarity: 'U',
    hp: 70,
    retreatCost: 0,
    moves: [
      { name: 'キャット＆カウ', cost: 1, damage: 10, benchDamage: 10, cureSelfStatus: true, desc: '相手ベンチ1体にも10ダメージ＆自分の状態異常回復。交代0。' }
    ],
    flavor: '「背骨を丸めて伸ばせば、どんな不調もスッと抜けていくニャ。」',
    art: imgArt('yoga_cat.jpg', 'none', 'standard')
  },
  {
    id: 'u_aroma_butterfly',
    baseId: 'u_aroma_butterfly',
    name: 'アロマ・バタフライ',
    type: 'unit',
    stage: 'basic',
    element: 'recovery',
    rarity: 'U',
    hp: 60,
    retreatCost: 0,
    moves: [
      { name: 'ラベンダー鱗粉', cost: 1, damage: 10, benchDamage: 10, inflictStatus: 'sleepy', desc: '相手ベンチ1体にも10ダメージ＆相手を😴眠気にする。交代0。' }
    ],
    flavor: '「心地よい精油の香りが敵陣へ漂い、眠りへ誘う。」',
    art: imgArt('aroma_butterfly.jpg', 'none', 'standard')
  },
  {
    id: 'u_breath_dolphin',
    baseId: 'u_breath_dolphin',
    name: 'ディープブレス・ドルフィン',
    type: 'unit',
    stage: 'basic',
    element: 'recovery',
    rarity: 'R',
    hp: 80,
    retreatCost: 1,
    moves: [
      { name: '酸素チャージ波', cost: 1, damage: 10, benchDamage: 10, addEnergyBench: 1, desc: '相手ベンチ1体にも10ダメージ＆味方ベンチ1体にエネ+1加速！' }
    ],
    flavor: '「深く吸い込んだ酸素の波が敵控えを打ち、味方のエースを目覚めさせる。」',
    art: imgArt('breath_dolphin.jpg', 'foil', 'standard')
  },

  // ======================== ⚡メタボ（超軽量・速攻＆加速・全逃げ0・低めHP） ========================
  {
    id: 'u_sprint_fox',
    baseId: 'u_sprint_fox',
    name: 'ジョグ・フォックス',
    type: 'unit',
    stage: 'basic',
    element: 'metabo',
    rarity: 'C',
    hp: 60,
    retreatCost: 0,
    moves: [
      { name: 'ライトラン', cost: 1, damage: 30, desc: '交代コスト0の軽快な1エネ速攻。' }
    ],
    flavor: '「1日20分の早歩きが、燃える体質への第一歩。」',
    art: imgArt('sprint_fox.jpg', 'none', 'standard')
  },
  {
    id: 'u_hiit_cheetah',
    baseId: 'u_hiit_cheetah',
    name: '疾風の代謝獣 HIITチーター APEX',
    type: 'unit',
    stage: 'stage1',
    evolvesFrom: 'u_sprint_fox',
    isEx: true,
    element: 'metabo',
    rarity: 'EX',
    hp: 110,
    retreatCost: 0,
    moves: [
      { name: 'インターバル連撃', cost: 1, damage: 50, desc: '1エネで放つ超速バースト。交代コスト0！' },
      { name: 'バーン・スプリント', cost: 2, damage: 70, coinFlipBonus: 30, desc: 'コインを1回投げ、表なら+30ダメージ（計100）！' }
    ],
    flavor: '「わずか4分の全力疾走が、24時間の脂肪燃焼スイッチを入れる。」',
    art: imgArt('hiit_cheetah.jpg', 'foil', 'ex')
  },
  {
    id: 'u_hiit_cheetah_ur',
    baseId: 'u_hiit_cheetah',
    name: '疾風の代謝獣 HIITチーター APEX',
    type: 'unit',
    stage: 'stage1',
    evolvesFrom: 'u_sprint_fox',
    isEx: true,
    element: 'metabo',
    rarity: 'UR',
    hp: 110,
    retreatCost: 0,
    moves: [
      { name: 'インターバル連撃', cost: 1, damage: 50, desc: '1エネで放つ超速バースト。交代コスト0！' },
      { name: 'バーン・スプリント', cost: 2, damage: 70, coinFlipBonus: 30, desc: 'コインを1回投げ、表なら+30ダメージ（計100）！' }
    ],
    flavor: '「光速の黄金閃光。脂肪も迷いも一瞬で置き去りにする。」',
    art: imgArt('hiit_cheetah.jpg', 'gold', 'crown')
  },
  {
    id: 'u_swim_penguin',
    baseId: 'u_swim_penguin',
    name: 'スイム・ペンギン',
    type: 'unit',
    stage: 'basic',
    element: 'metabo',
    rarity: 'C',
    hp: 60,
    retreatCost: 0,
    moves: [
      { name: 'ドルフィンキック', cost: 1, damage: 20, draw: 1, desc: '山札から1枚ドロー！交代コスト0。' }
    ],
    flavor: '「水の抵抗を味方に変える、全身有酸素の小さな魚雷。」',
    art: imgArt('swim_penguin.jpg', 'none', 'standard')
  },
  {
    id: 'u_crawl_orca',
    baseId: 'u_crawl_orca',
    name: '蒼海泳者 クロール・オルカ APEX',
    type: 'unit',
    stage: 'stage1',
    evolvesFrom: 'u_swim_penguin',
    isEx: true,
    element: 'metabo',
    rarity: 'EX',
    hp: 120,
    retreatCost: 0,
    moves: [
      { name: 'ジェットストリーム', cost: 1, damage: 40, addGauge: 1, desc: '自分のZONEゲージ+1加速！交代コスト0。' },
      { name: 'ハイドロ・バースト', cost: 2, damage: 60, bonusPerOwnBench: 10, desc: '自分のベンチのバイタリア数×10ダメージ追加（最大90）！' }
    ],
    flavor: '「雷電の水流を纏い、仲間との高速連携で一気に駆け抜ける。」',
    art: imgArt('crawl_orca.jpg', 'foil', 'ex')
  },
  {
    id: 'u_crawl_orca_ur',
    baseId: 'u_crawl_orca',
    name: '蒼海泳者 クロール・オルカ APEX',
    type: 'unit',
    stage: 'stage1',
    evolvesFrom: 'u_swim_penguin',
    isEx: true,
    element: 'metabo',
    rarity: 'UR',
    hp: 120,
    retreatCost: 0,
    moves: [
      { name: 'ジェットストリーム', cost: 1, damage: 40, addGauge: 1, desc: '自分のZONEゲージ+1加速！交代コスト0。' },
      { name: 'ハイドロ・バースト', cost: 2, damage: 60, bonusPerOwnBench: 10, desc: '自分のベンチのバイタリア数×10ダメージ追加（最大90）！' }
    ],
    flavor: '「黄金の海流を統べる、音速を超えた伝説の海神シャチ。」',
    art: imgArt('crawl_orca.jpg', 'gold', 'crown')
  },
  {
    id: 'u_caffeine_spark',
    baseId: 'u_caffeine_spark',
    name: '覚醒精霊 カフェインボルト',
    type: 'unit',
    stage: 'basic',
    element: 'metabo',
    rarity: 'U',
    hp: 60,
    retreatCost: 0,
    moves: [
      { name: 'ブラックチャージ', cost: 1, damage: 20, addEnergySelf: 1, cureSelfStatus: true, desc: '自分にエネ+1＆状態異常を回復。交代0。' },
      { name: 'サンダー・エスプレッソ', cost: 3, damage: 70, desc: '蓄えた覚醒エネルギーを一気に放つ高圧電撃！交代0。' }
    ],
    flavor: '「トレーニング30分前の無糖コーヒーが集中力を研ぎ澄ます。」',
    art: imgArt('caffeine_spark.jpg', 'none', 'standard')
  },
  {
    id: 'u_rope_rabbit',
    baseId: 'u_rope_rabbit',
    name: 'ロープ・ラビット',
    type: 'unit',
    stage: 'basic',
    element: 'metabo',
    rarity: 'C',
    hp: 50,
    retreatCost: 0,
    moves: [
      { name: '軽快ジャンプ', cost: 1, damage: 20, coinFlipBonus: 10, desc: 'コイン表なら+10ダメージ（計30）！交代0。' }
    ],
    flavor: '「リズミカルな縄跳びは、短時間で全身を燃やす最強の有酸素。」',
    art: imgArt('rope_rabbit.jpg', 'none', 'standard')
  },
  {
    id: 'u_jumprope_hare',
    baseId: 'u_jumprope_hare',
    name: '超跳躍 ジャンプロープ・ヘア',
    type: 'unit',
    stage: 'stage1',
    evolvesFrom: 'u_rope_rabbit',
    element: 'metabo',
    rarity: 'R',
    hp: 100,
    retreatCost: 0,
    moves: [
      { name: '二重跳びコンボ', cost: 1, damage: 30, coinFlipBonus: 30, desc: 'コインを1回投げ、表なら+30ダメージ（計60）！交代0。' }
    ],
    flavor: '「音速の二重跳びが、1エネから怒涛のコンボを叩き出す！」',
    art: imgArt('jumprope_hare.jpg', 'foil', 'standard')
  },
  {
    id: 'u_catechin_leaf',
    baseId: 'u_catechin_leaf',
    name: 'カテキン・リーフ',
    type: 'unit',
    stage: 'basic',
    element: 'metabo',
    rarity: 'U',
    hp: 60,
    retreatCost: 0,
    moves: [
      { name: '代謝ブースト茶', cost: 1, damage: 20, addEnergyBench: 1, desc: '自分のベンチ1体にエネルギー+1加速！交代0。' }
    ],
    flavor: '「濃い緑茶のカテキンパワーで、仲間の代謝とエネを一気に加速！」',
    art: imgArt('catechin_leaf.jpg', 'none', 'standard')
  },
  {
    id: 'u_cycle_hawk',
    baseId: 'u_cycle_hawk',
    name: 'サイクル・ホーク',
    type: 'unit',
    stage: 'basic',
    element: 'metabo',
    rarity: 'U',
    hp: 70,
    retreatCost: 0,
    moves: [
      { name: 'エアロ・ペダル', cost: 2, damage: 50, desc: '交代コスト0の高速有酸素アタッカー。' }
    ],
    flavor: '「風を切り裂くペダリングで、盤面を自在に駆け抜ける。」',
    art: imgArt('cycle_hawk.jpg', 'none', 'standard')
  },
  {
    id: 'u_step_squirrel',
    baseId: 'u_step_squirrel',
    name: 'ステップ・リス',
    type: 'unit',
    stage: 'basic',
    element: 'metabo',
    rarity: 'C',
    hp: 50,
    retreatCost: 0,
    moves: [
      { name: 'リズム・ステップ', cost: 1, damage: 10, addGauge: 1, desc: '自分のリーダーZONEゲージ+1加速！交代0。' }
    ],
    flavor: '「1日1万歩の積み重ねが、気づけば覚醒ゲージを満たしている。」',
    art: imgArt('step_squirrel.jpg', 'none', 'standard')
  },

  // ======================== 😈チート（反動ダメージ完全廃止・仕込みコンボ＆EX無痛状態＆自💢筋肉痛+10） ========================
  {
    id: 'u_sugar_imp',
    baseId: 'u_sugar_imp',
    name: '夜食インプ ドーナツ',
    type: 'unit',
    stage: 'basic',
    element: 'cheat',
    rarity: 'C',
    hp: 50,
    retreatCost: 1,
    moves: [
      {
        name: '甘いささやき',
        cost: 1,
        damage: 10,
        selfStatus: 'sore',
        applySelfStatusBeforeDamage: true,
        bonusIfSelfStatus: { status: 'sore', bonus: 10 },
        inflictStatus: 'full',
        desc: '自分を💢筋肉痛にしてダメージ+10（計20）＆相手を🍔満腹にする！'
      }
    ],
    flavor: '「一口だけならバレないよ？……痛みごと甘さに溶かしてあげる。」',
    art: imgArt('sugar_imp.jpg', 'none', 'standard')
  },
  {
    id: 'u_ramen_dragon',
    baseId: 'u_ramen_dragon',
    name: '深夜の誘惑 ラーメンドラゴン APEX',
    type: 'unit',
    stage: 'stage1',
    evolvesFrom: 'u_sugar_imp',
    isEx: true,
    element: 'cheat',
    rarity: 'EX',
    hp: 150,
    retreatCost: 3,
    moves: [
      {
        name: '背脂の無痛覚醒',
        cost: 1,
        damage: 30,
        grantPainless: true,
        inflictStatus: 'full',
        desc: '自分を✨無痛状態（全状態異常のデメリット無効）にし、相手を🍔満腹にする！'
      },
      {
        name: '禁断の替え玉ブレス',
        cost: 3,
        damage: 70,
        bonusIfSelfStatus: { status: 'sore', bonus: 10 },
        bonusIfEnemyAnyStatus: 30,
        desc: '反動なし！自分が💢筋肉痛なら+10、相手が状態異常ならさらに+30（最大110）！'
      }
    ],
    flavor: '「午前1時の湯気は痛みさえ忘れさせ、理性を甘い闇へ溶かし尽くす。」',
    art: imgArt('ramen_dragon.jpg', 'foil', 'ex')
  },
  {
    id: 'u_ramen_dragon_ur',
    baseId: 'u_ramen_dragon',
    name: '深夜の誘惑 ラーメンドラゴン APEX',
    type: 'unit',
    stage: 'stage1',
    evolvesFrom: 'u_sugar_imp',
    isEx: true,
    element: 'cheat',
    rarity: 'UR',
    hp: 150,
    retreatCost: 3,
    moves: [
      {
        name: '背脂の無痛覚醒',
        cost: 1,
        damage: 30,
        grantPainless: true,
        inflictStatus: 'full',
        desc: '自分を✨無痛状態（全状態異常のデメリット無効）にし、相手を🍔満腹にする！'
      },
      {
        name: '禁断の替え玉ブレス',
        cost: 3,
        damage: 70,
        bonusIfSelfStatus: { status: 'sore', bonus: 10 },
        bonusIfEnemyAnyStatus: 30,
        desc: '反動なし！自分が💢筋肉痛なら+10、相手が状態異常ならさらに+30（最大110）！'
      }
    ],
    flavor: '「全てのダイエッターが畏れる、黄金に輝く夜の帝王。」',
    art: imgArt('ramen_dragon.jpg', 'gold', 'crown')
  },
  {
    id: 'u_sloth_slime',
    baseId: 'u_sloth_slime',
    name: '三日坊主スライム',
    type: 'unit',
    stage: 'basic',
    element: 'cheat',
    rarity: 'R',
    hp: 90,
    retreatCost: 1,
    moves: [
      { name: '明日から本気', cost: 1, damage: 20, drainEnemyGauge: 1, desc: '相手のリーダーZONEゲージを-1する。' },
      { name: 'やる気ドレイン', cost: 2, damage: 30, removeEnemyEnergyCoinFlip: 1, bonusIfEnemyAnyStatus: 20, desc: '相手が状態異常なら+20（計50）。コイン表なら相手バトル場のエネを1個除外！' }
    ],
    flavor: '「『今日は雨だから休もう』と囁く、最も身近な強敵。」',
    art: imgArt('sloth_slime.jpg', 'foil', 'standard')
  },
  {
    id: 'u_oversleep_ghost',
    baseId: 'u_oversleep_ghost',
    name: '二度寝ゴースト',
    type: 'unit',
    stage: 'basic',
    element: 'cheat',
    rarity: 'C',
    hp: 50,
    retreatCost: 1,
    moves: [
      { name: 'あと5分のささやき', cost: 1, damage: 10, inflictStatus: 'sleepy', desc: '相手を😴眠気にする。' }
    ],
    flavor: '「アラームを止めた瞬間、甘美な二度寝の魔法が始まる。」',
    art: imgArt('oversleep_ghost.jpg', 'none', 'standard')
  },
  {
    id: 'u_snooze_phantom',
    baseId: 'u_snooze_phantom',
    name: '永遠の布団王 スヌーズ・ファントム APEX',
    type: 'unit',
    stage: 'stage1',
    evolvesFrom: 'u_oversleep_ghost',
    isEx: true,
    element: 'cheat',
    rarity: 'EX',
    hp: 130,
    retreatCost: 1,
    moves: [
      {
        name: '悪夢のスヌーズ',
        cost: 1,
        damage: 20,
        grantPainless: true,
        inflictStatus: 'sleepy',
        drainEnemyGauge: 1,
        desc: '自分を✨無痛状態（全状態異常のデメリット無効）にし、相手を😴眠気＆相手ZONE-1！'
      },
      {
        name: '永遠のまどろみ',
        cost: 2,
        damage: 50,
        bonusIfSelfStatus: { status: 'sore', bonus: 10 },
        bonusIfEnemyAnyStatus: 30,
        desc: '自分が💢筋肉痛なら+10、相手が状態異常ならさらに+30ダメージ（最大90）！'
      }
    ],
    flavor: '「二度寝の果てに君臨する幻王。痛みすら夢の霧へ溶かし込む。」',
    art: imgArt('snooze_phantom.jpg', 'foil', 'ex')
  },
  {
    id: 'u_snooze_phantom_ur',
    baseId: 'u_snooze_phantom',
    name: '永遠の布団王 スヌーズ・ファントム APEX',
    type: 'unit',
    stage: 'stage1',
    evolvesFrom: 'u_oversleep_ghost',
    isEx: true,
    element: 'cheat',
    rarity: 'UR',
    hp: 130,
    retreatCost: 1,
    moves: [
      {
        name: '悪夢のスヌーズ',
        cost: 1,
        damage: 20,
        grantPainless: true,
        inflictStatus: 'sleepy',
        drainEnemyGauge: 1,
        desc: '自分を✨無痛状態（全状態異常のデメリット無効）にし、相手を😴眠気＆相手ZONE-1！'
      },
      {
        name: '永遠のまどろみ',
        cost: 2,
        damage: 50,
        bonusIfSelfStatus: { status: 'sore', bonus: 10 },
        bonusIfEnemyAnyStatus: 30,
        desc: '自分が💢筋肉痛なら+10、相手が状態異常ならさらに+30ダメージ（最大90）！'
      }
    ],
    flavor: '「黄金の三日月冠を戴く、夢界と二度寝の絶対皇帝。」',
    art: imgArt('snooze_phantom.jpg', 'gold', 'crown')
  },
  {
    id: 'u_chips_gremlin',
    baseId: 'u_chips_gremlin',
    name: 'ポテチ・グレムリン',
    type: 'unit',
    stage: 'basic',
    element: 'cheat',
    rarity: 'C',
    hp: 60,
    retreatCost: 1,
    moves: [
      {
        name: 'パリパリ誘惑',
        cost: 1,
        damage: 10,
        selfStatus: 'sore',
        applySelfStatusBeforeDamage: true,
        bonusIfSelfStatus: { status: 'sore', bonus: 10 },
        desc: '自分を💢筋肉痛にしてダメージ+10（計20）！'
      }
    ],
    flavor: '「袋を開けた瞬間、最後の一欠片まで手が止まらない小悪魔。」',
    art: imgArt('chips_gremlin.jpg', 'none', 'standard')
  },
  {
    id: 'u_chips_golem',
    baseId: 'u_chips_golem',
    name: '止まらぬ塩魔 ポテチ・ゴーレム',
    type: 'unit',
    stage: 'stage1',
    evolvesFrom: 'u_chips_gremlin',
    element: 'cheat',
    rarity: 'R',
    hp: 120,
    retreatCost: 2,
    moves: [
      { name: 'うすしおの魔手', cost: 1, damage: 30, inflictStatus: 'full', desc: '相手を🍔満腹にする。' },
      { name: '大袋クラッシュ', cost: 2, damage: 40, bonusIfSelfStatus: { status: 'sore', bonus: 10 }, bonusIfEnemyAnyStatus: 30, desc: '自分が💢筋肉痛なら+10、相手が状態異常なら+30（最大80）！' }
    ],
    flavor: '「深夜の映画とビッグサイズ。塩分と脂質の重圧が襲いかかる。」',
    art: imgArt('chips_golem.jpg', 'foil', 'standard')
  },
  {
    id: 'u_midnight_ice',
    baseId: 'u_midnight_ice',
    name: 'ミッドナイト・アイスクリーム',
    type: 'unit',
    stage: 'basic',
    element: 'cheat',
    rarity: 'U',
    hp: 60,
    retreatCost: 1,
    moves: [
      { name: '深夜の甘氷', cost: 1, damage: 20, bonusIfSelfAnyStatus: 20, inflictStatus: 'sleepy', desc: '反動なし！自分が状態異常なら+20（計40）＆相手を😴眠気にする！' }
    ],
    flavor: '「風呂上がりの冷凍庫から囁く、冷たくて危険な甘美。」',
    art: imgArt('midnight_ice.jpg', 'none', 'standard')
  },
  {
    id: 'u_enadori_imp',
    baseId: 'u_enadori_imp',
    name: 'エナドリ・インプ',
    type: 'unit',
    stage: 'basic',
    element: 'cheat',
    rarity: 'U',
    hp: 50,
    retreatCost: 0,
    moves: [
      { name: 'カフェイン・オーバー', cost: 1, damage: 10, selfStatus: 'sore', addEnergyBench: 2, desc: '反動なし！自分を💢筋肉痛にする代わり、味方ベンチ1体にエネ+2超加速！' }
    ],
    flavor: '「明日の体力を前借りして、今この瞬間に翼を授ける！」',
    art: imgArt('enadori_imp.jpg', 'none', 'standard')
  },
  {
    id: 'u_couch_lug',
    baseId: 'u_couch_lug',
    name: 'ソファの魔物 コーチラグ',
    type: 'unit',
    stage: 'basic',
    element: 'cheat',
    rarity: 'U',
    hp: 110,
    retreatCost: 3,
    sleepGuard: 30,
    moves: [
      { name: 'ぬくぬく沈み込み', cost: 2, damage: 40, inflictStatus: 'sore', selfStatus: 'sleepy', desc: '相手を💢筋肉痛にし、自分は😴眠気にする。【固有】😴眠気中（相手付与も可）は被弾時コイン表で-30軽減！' }
    ],
    flavor: '「ふかふかの背もたれに沈めば、どんな攻撃も寝ぼけていなしてしまう。」',
    art: imgArt('couch_lug.jpg', 'none', 'standard')
  },

  // ======================== サポートカード（独立カテゴリ・属性なし／1ターン1枚） ========================
  {
    id: 'sp_ai_advice',
    baseId: 'sp_ai_advice',
    name: 'AIトレーナーの最適アドバイス',
    type: 'support',
    element: null,
    rarity: 'U',
    desc: '山札からカードを2枚引く。',
    effect: { draw: 2 },
    flavor: '「データに基づいた一言が、迷いを一瞬で晴らしてくれる。」',
    art: imgArt('support_ai_advice.jpg', 'none', 'standard')
  },
  {
    id: 'sp_ai_advice_ar',
    baseId: 'sp_ai_advice',
    name: 'AIトレーナーの最適アドバイス',
    type: 'support',
    element: null,
    rarity: 'AR',
    desc: '山札からカードを2枚引く。',
    effect: { draw: 2 },
    flavor: '「最適解は、いつもあなたの中に。さあ次の一手へ！」',
    art: imgArt('support_ai_advice.jpg', 'prism', 'fullart')
  },
  {
    id: 'sp_ai_advice_ur',
    baseId: 'sp_ai_advice',
    name: 'AIトレーナーの最適アドバイス',
    type: 'support',
    element: null,
    rarity: 'UR',
    desc: '山札からカードを2枚引く。',
    effect: { draw: 2 },
    flavor: '「黄金のデータが示す、揺るぎなき必勝の一手。」',
    art: imgArt('support_ai_advice.jpg', 'gold', 'crown')
  },
  {
    id: 'sp_sunrise_stretch',
    baseId: 'sp_sunrise_stretch',
    name: '朝のサンライズ・ストレッチ',
    type: 'support',
    element: null,
    rarity: 'U',
    desc: '自分の全バイタリアのHP20回復＆状態異常を治癒。このターン交代コスト0。',
    effect: { healAll: 20, freeRetreat: true, cureAllStatus: true },
    flavor: '「朝の5分が、1日のパフォーマンスを劇的に変える。」',
    art: imgArt('sunrise_stretch.jpg', 'none', 'standard')
  },
  {
    id: 'sp_water_charge',
    baseId: 'sp_water_charge',
    name: 'こまめな水分補給',
    type: 'support',
    element: null,
    rarity: 'C',
    desc: '山札から1枚引き、バトル場にエネルギーを1個付与する。',
    effect: { draw: 1, energyActive: 1 },
    flavor: '「1日2リットルの水が、代謝のエンジンを回し続ける。」',
    art: imgArt('water_charge.jpg', 'none', 'standard')
  },
  {
    id: 'sp_force_switch',
    baseId: 'sp_force_switch',
    name: '強制ポジション・スイッチ',
    type: 'support',
    element: null,
    rarity: 'U',
    desc: '相手のバトル場バイタリアを、選んだ相手ベンチバイタリアと強制的に入れ替える！',
    effect: { forceSwitchEnemy: true },
    flavor: '「逃げたエースを逃さない。戦術的スイッチで主導権を握れ！」',
    art: imgArt('support_force_switch.jpg', 'none', 'standard')
  },
  {
    id: 'sp_force_switch_ar',
    baseId: 'sp_force_switch',
    name: '強制ポジション・スイッチ',
    type: 'support',
    element: null,
    rarity: 'AR',
    desc: '相手のバトル場バイタリアを、選んだ相手ベンチバイタリアと強制的に入れ替える！',
    effect: { forceSwitchEnemy: true },
    flavor: '「一瞬のポジション転換が、戦局を鮮やかに塗り替える。」',
    art: imgArt('support_force_switch.jpg', 'prism', 'fullart')
  },
  {
    id: 'sp_force_switch_ur',
    baseId: 'sp_force_switch',
    name: '強制ポジション・スイッチ',
    type: 'support',
    element: null,
    rarity: 'UR',
    desc: '相手のバトル場バイタリアを、選んだ相手ベンチバイタリアと強制的に入れ替える！',
    effect: { forceSwitchEnemy: true },
    flavor: '「黄金の号令のもと、盤面の支配権を完全に掌握する。」',
    art: imgArt('support_force_switch.jpg', 'gold', 'crown')
  },
  {
    id: 'sp_energy_break',
    baseId: 'sp_energy_break',
    name: 'インターバル・ブレイク',
    type: 'support',
    element: null,
    rarity: 'R',
    desc: '相手のバトル場バイタリアに付いているエネルギーを1個除外する！',
    effect: { removeEnemyEnergy: 1 },
    flavor: '「相手のリズムを断ち切り、大技の発動を封じ込める一撃。」',
    art: imgArt('support_energy_break.jpg', 'foil', 'standard')
  },
  {
    id: 'sp_digital_detox',
    baseId: 'sp_digital_detox',
    name: 'ディープ・デトックス',
    type: 'support',
    element: null,
    rarity: 'R',
    desc: '相手のリーダーZONEゲージを2減らし、自分は山札から1枚引く！',
    effect: { drainEnemyGauge: 2, draw: 1 },
    flavor: '「相手の集中を静かに解きほぐし、覚醒の芽を摘み取る。」',
    art: imgArt('support_digital_detox.jpg', 'foil', 'standard')
  },
  {
    id: 'sp_weekly_reset',
    baseId: 'sp_weekly_reset',
    name: '週次メニュー見直し',
    type: 'support',
    element: null,
    rarity: 'U',
    desc: '自分の手札をすべて山札に戻してシャッフルし、新しく4枚引く！',
    effect: { mulliganDraw: 4 },
    flavor: '「週に一度の振り返りが、停滞期を打ち破る新たな手札を呼ぶ。」',
    art: imgArt('support_weekly_reset.jpg', 'none', 'standard')
  },
  {
    id: 'sp_golden_time',
    baseId: 'sp_golden_time',
    name: 'プロテイン・ゴールデンタイム',
    type: 'support',
    element: null,
    rarity: 'R',
    desc: '山札からランダムな「⬆ ビルドバイタリア」1枚を手札に加える！',
    effect: { searchStage1: 1 },
    flavor: '「トレ後30分の黄金タイミングが、エースのビルドを一気に引き寄せる！」',
    art: imgArt('support_golden_time.jpg', 'foil', 'standard')
  },
  {
    id: 'sp_last_rep',
    baseId: 'sp_last_rep',
    name: '追い込みのラスト1レップ',
    type: 'support',
    element: null,
    rarity: 'U',
    desc: 'このターン、バトル場のワザダメージ+20＆相手バトル場を💢筋肉痛にする！',
    effect: { damageBuff: 20, inflictEnemyStatus: 'sore' },
    flavor: '「もう上がらない…そこから先の1回が勝負を決める！」',
    art: imgArt('support_last_rep.jpg', 'none', 'standard')
  },
  {
    id: 'sp_morning_walk',
    baseId: 'sp_morning_walk',
    name: '早朝ウォーキング',
    type: 'support',
    element: null,
    rarity: 'C',
    desc: 'バトル場にエネルギー+1し、状態異常をすべて回復する！',
    effect: { energyActive: 1, cureStatus: true },
    flavor: '「朝日を浴びて15分歩くだけで、体内時計とエネルギーが整う。」',
    art: imgArt('support_morning_walk.jpg', 'none', 'standard')
  },
  {
    id: 'sp_trainer_cheer',
    baseId: 'sp_trainer_cheer',
    name: 'トレーナーの熱血声援',
    type: 'support',
    element: null,
    rarity: 'U',
    desc: '自分のリーダーZONEゲージを+2チャージする！',
    effect: { addGauge: 2 },
    flavor: '「ナイスファイト！その調子で一気にZONE覚醒へ駆け上がれ！」',
    art: imgArt('support_trainer_cheer.jpg', 'none', 'standard')
  },

  // ======================== 🚫 禁断シリーズ 全5種（5属性対応・全種あわせてデッキ合計1枚制限／R・AR・UR完備） ========================
  // 1. 🔥パンプ向け：禁断の限界突破スクワット
  {
    id: 'sp_limit_squat',
    baseId: 'sp_limit_squat',
    name: '禁断の限界突破スクワット',
    type: 'support',
    element: null,
    isForbidden: true,
    deckLimit: 1,
    rarity: 'R',
    desc: 'このターン、自分のバトル場バイタリアのワザダメージを+30！（ノーリスク）',
    effect: { damageBuff: 30 },
    flavor: '「太ももが燃えるその瞬間、常識を超える一撃が生まれる。」',
    art: imgArt('limit_squat.jpg', 'foil', 'standard')
  },
  {
    id: 'sp_limit_squat_ar',
    baseId: 'sp_limit_squat',
    name: '禁断の限界突破スクワット',
    type: 'support',
    element: null,
    isForbidden: true,
    deckLimit: 1,
    rarity: 'AR',
    desc: 'このターン、自分のバトル場バイタリアのワザダメージを+30！（ノーリスク）',
    effect: { damageBuff: 30 },
    flavor: '「紅蓮の闘気が脚を貫く——禁断の1セットが勝敗を断つ。」',
    art: imgArt('limit_squat.jpg', 'prism', 'fullart')
  },
  {
    id: 'sp_limit_squat_ur',
    baseId: 'sp_limit_squat',
    name: '禁断の限界突破スクワット',
    type: 'support',
    element: null,
    isForbidden: true,
    deckLimit: 1,
    rarity: 'UR',
    desc: 'このターン、自分のバトル場バイタリアのワザダメージを+30！（ノーリスク）',
    effect: { damageBuff: 30 },
    flavor: '「黄金の鋼脚が大地を砕く。ただ1枚のみ許されし最強の火力の極み。」',
    art: imgArt('limit_squat.jpg', 'gold', 'crown')
  },
  // 2. 🌿ニュートリ向け：禁断の完全栄養フルコース
  {
    id: 'sp_forbidden_fullcourse',
    baseId: 'sp_forbidden_fullcourse',
    name: '禁断の完全栄養フルコース',
    type: 'support',
    element: null,
    isForbidden: true,
    deckLimit: 1,
    rarity: 'R',
    desc: '自分のバトル場バイタリアの最大HPの半分を回復し、状態異常をすべて治癒する！',
    effect: { healActiveHalf: true, cureStatus: true },
    flavor: '「完璧なPFCバランスの一皿が、瀕死の守護神を一瞬で蘇らせる。」',
    art: imgArt('support_forbidden_fullcourse.jpg', 'foil', 'standard')
  },
  {
    id: 'sp_forbidden_fullcourse_ar',
    baseId: 'sp_forbidden_fullcourse',
    name: '禁断の完全栄養フルコース',
    type: 'support',
    element: null,
    isForbidden: true,
    deckLimit: 1,
    rarity: 'AR',
    desc: '自分のバトル場バイタリアの最大HPの半分を回復し、状態異常をすべて治癒する！',
    effect: { healActiveHalf: true, cureStatus: true },
    flavor: '「翡翠のテーブルに並ぶ至高の栄養——あらゆる不調を光へ還す。」',
    art: imgArt('support_forbidden_fullcourse.jpg', 'prism', 'fullart')
  },
  {
    id: 'sp_forbidden_fullcourse_ur',
    baseId: 'sp_forbidden_fullcourse',
    name: '禁断の完全栄養フルコース',
    type: 'support',
    element: null,
    isForbidden: true,
    deckLimit: 1,
    rarity: 'UR',
    desc: '自分のバトル場バイタリアの最大HPの半分を回復し、状態異常をすべて治癒する！',
    effect: { healActiveHalf: true, cureStatus: true },
    flavor: '「黄金の食器に盛られし究極の再生。ただ1枚のみ許されし不沈の饗宴。」',
    art: imgArt('support_forbidden_fullcourse.jpg', 'gold', 'crown')
  },
  // 3. 💧リカバリー向け：禁断のディープ・ウェーブ
  {
    id: 'sp_forbidden_deepwave',
    baseId: 'sp_forbidden_deepwave',
    name: '禁断のディープ・ウェーブ',
    type: 'support',
    element: null,
    isForbidden: true,
    deckLimit: 1,
    rarity: 'R',
    desc: '相手のバトル場とベンチ全員に20ダメージを与え、さらに相手バトル場とベンチを強制入れ替え！',
    effect: { directEnemyDamage: 20, benchDamageAll: 20, forceSwitchEnemyOptional: true },
    flavor: '「深層筋まで届く衝撃波が敵陣すべてを揺らし、布陣を完全に崩す。」',
    art: imgArt('support_forbidden_deepwave.jpg', 'foil', 'standard')
  },
  {
    id: 'sp_forbidden_deepwave_ar',
    baseId: 'sp_forbidden_deepwave',
    name: '禁断のディープ・ウェーブ',
    type: 'support',
    element: null,
    isForbidden: true,
    deckLimit: 1,
    rarity: 'AR',
    desc: '相手のバトル場とベンチ全員に20ダメージを与え、さらに相手バトル場とベンチを強制入れ替え！',
    effect: { directEnemyDamage: 20, benchDamageAll: 20, forceSwitchEnemyOptional: true },
    flavor: '「蒼い波動が戦場の隅々まで響き渡り、勝機を一気に引き寄せる。」',
    art: imgArt('support_forbidden_deepwave.jpg', 'prism', 'fullart')
  },
  {
    id: 'sp_forbidden_deepwave_ur',
    baseId: 'sp_forbidden_deepwave',
    name: '禁断のディープ・ウェーブ',
    type: 'support',
    element: null,
    isForbidden: true,
    deckLimit: 1,
    rarity: 'UR',
    desc: '相手のバトル場とベンチ全員に20ダメージを与え、さらに相手バトル場とベンチを強制入れ替え！',
    effect: { directEnemyDamage: 20, benchDamageAll: 20, forceSwitchEnemyOptional: true },
    flavor: '「黄金の波動が全盤面を支配する。ただ1枚のみ許されし究極の制圧波。」',
    art: imgArt('support_forbidden_deepwave.jpg', 'gold', 'crown')
  },
  // 4. ⚡メタボ向け：禁断の替え玉オーダー
  {
    id: 'sp_forbidden_kaedama',
    baseId: 'sp_forbidden_kaedama',
    name: '禁断の替え玉オーダー',
    type: 'support',
    element: null,
    isForbidden: true,
    deckLimit: 1,
    isCheatStyle: true,
    rarity: 'R',
    desc: 'バトル場に30ダメージ受ける代わり、山札から一気に3枚ドロー！',
    effect: { selfDamage: 30, draw: 3 },
    flavor: '「『バリカタでもう一杯！』——超速展開を呼ぶ驚異の3枚ドロー。」',
    art: imgArt('support_forbidden_kaedama.jpg', 'foil', 'standard')
  },
  {
    id: 'sp_forbidden_kaedama_ar',
    baseId: 'sp_forbidden_kaedama',
    name: '禁断の替え玉オーダー',
    type: 'support',
    element: null,
    isForbidden: true,
    deckLimit: 1,
    isCheatStyle: true,
    rarity: 'AR',
    desc: 'バトル場に30ダメージ受ける代わり、山札から一気に3枚ドロー！',
    effect: { selfDamage: 30, draw: 3 },
    flavor: '「深夜の湯気が立ち上る瞬間、運命の3枚が舞い降りる。」',
    art: imgArt('support_forbidden_kaedama.jpg', 'prism', 'fullart')
  },
  {
    id: 'sp_forbidden_kaedama_ur',
    baseId: 'sp_forbidden_kaedama',
    name: '禁断の替え玉オーダー',
    type: 'support',
    element: null,
    isForbidden: true,
    deckLimit: 1,
    isCheatStyle: true,
    rarity: 'UR',
    desc: 'バトル場に30ダメージ受ける代わり、山札から一気に3枚ドロー！',
    effect: { selfDamage: 30, draw: 3 },
    flavor: '「黄金の丼に刻まれし禁断の契約。勝利へ導く究極の3枚。」',
    art: imgArt('support_forbidden_kaedama.jpg', 'gold', 'crown')
  },
  // 5. 😈チート向け：禁断のチートデイ
  {
    id: 'sp_cheat_day',
    baseId: 'sp_cheat_day',
    name: '禁断のチートデイ',
    type: 'support',
    element: null,
    isForbidden: true,
    deckLimit: 1,
    isCheatStyle: true,
    rarity: 'R',
    desc: '自分のバトル場を💢筋肉痛にする代わり、エネルギー+2＆1枚ドロー！',
    effect: { selfStatus: 'sore', energyActive: 2, draw: 1 },
    flavor: '「計画的な解放は、痛みごと力に変える最強のガソリンになる。」',
    art: imgArt('cheat_day.jpg', 'foil', 'standard')
  },
  {
    id: 'sp_cheat_day_ar',
    baseId: 'sp_cheat_day',
    name: '禁断のチートデイ',
    type: 'support',
    element: null,
    isForbidden: true,
    deckLimit: 1,
    isCheatStyle: true,
    rarity: 'AR',
    desc: '自分のバトル場を💢筋肉痛にする代わり、エネルギー+2＆1枚ドロー！',
    effect: { selfStatus: 'sore', energyActive: 2, draw: 1 },
    flavor: '「今日だけはすべてを解き放て——禁断の宴が幕を開ける。」',
    art: imgArt('cheat_day.jpg', 'prism', 'fullart')
  },
  {
    id: 'sp_cheat_day_ur',
    baseId: 'sp_cheat_day',
    name: '禁断のチートデイ',
    type: 'support',
    element: null,
    isForbidden: true,
    deckLimit: 1,
    isCheatStyle: true,
    rarity: 'UR',
    desc: '自分のバトル場を💢筋肉痛にする代わり、エネルギー+2＆1枚ドロー！',
    effect: { selfStatus: 'sore', energyActive: 2, draw: 1 },
    flavor: '「黄金に輝く背徳の至福。ただ1枚のみ許されし究極の解放。」',
    art: imgArt('cheat_day.jpg', 'gold', 'crown')
  },

  // ======================== ギア／道具カード（独立カテゴリ・属性なし／何回でも可・攻撃力アップ完全廃止） ========================
  {
    id: 'gr_protein_shaker',
    baseId: 'gr_protein_shaker',
    name: 'バイタル・プロテインシェイカー',
    type: 'gear',
    element: null,
    rarity: 'U',
    desc: '自分のバトル場のHPを20回復し、傷ついたベンチ1体のHPも20回復する！',
    effect: { healActive: 20, healBenchOne: 20 },
    flavor: '「ゴールデンタイムの1杯が、傷ついた筋繊維と集中力を満たす。」',
    art: imgArt('gear_protein_shaker.jpg', 'none', 'standard')
  },
  {
    id: 'gr_dumbell_set',
    baseId: 'gr_dumbell_set',
    name: '可変式ダンベル',
    type: 'gear',
    element: null,
    rarity: 'C',
    desc: '次の相手の番、自分のバトル場バイタリアが受けるダメージを-20軽減し、自分のバトル場を💢筋肉痛にする。',
    effect: { shieldActiveNext: 20, selfStatus: 'sore' },
    flavor: '「日々の鍛錬と心地よい筋肉痛が、あらゆる衝撃を受け止める鎧となる。」',
    art: imgArt('gear_dumbell.jpg', 'none', 'standard')
  },
  {
    id: 'gr_foam_roller',
    baseId: 'gr_foam_roller',
    name: 'フォームローラー',
    type: 'gear',
    element: null,
    rarity: 'C',
    desc: '自分のバトル場バイタリアのHPを30回復し、状態異常を治癒する。',
    effect: { healActive: 30, cureStatus: true },
    flavor: '「最初は痛気持ちいい。翌朝の軽さに驚くはず。」',
    art: imgArt('gear_roller.jpg', 'none', 'standard')
  },
  {
    id: 'gr_smart_watch',
    baseId: 'gr_smart_watch',
    name: 'バイタル・スマートウォッチ',
    type: 'gear',
    element: null,
    rarity: 'R',
    desc: '山札からランダムなベースバイタリア1枚を手札に加え、ZONEゲージ+1。',
    effect: { searchBasic: 1, addGauge: 1 },
    flavor: '「心拍も歩数も、すべて可視化すればゲームになる。」',
    art: imgArt('gear_watch.jpg', 'foil', 'standard')
  },
  {
    id: 'gr_body_scale',
    baseId: 'gr_body_scale',
    name: 'デジタル体組成計',
    type: 'gear',
    element: null,
    rarity: 'U',
    desc: '山札からランダムな「📣 サポートカード」1枚を手札に加える！',
    effect: { searchSupport: 1 },
    flavor: '「毎朝の計測が、その日いちばん必要な戦略を教えてくれる。」',
    art: imgArt('gear_body_scale.jpg', 'none', 'standard')
  },
  {
    id: 'gr_bcaa_drink',
    baseId: 'gr_bcaa_drink',
    name: 'BCAAドリンク',
    type: 'gear',
    element: null,
    rarity: 'R',
    desc: 'バトル場の状態異常を回復し、コイン表ならバトル場にエネルギー+1を付与する！',
    effect: { cureStatus: true, energyActiveCoinFlip: 1 },
    flavor: '「トレ中の1口が筋分解を防ぎ、もうひと踏ん張りの力を注ぐ。」',
    art: imgArt('gear_bcaa_drink.jpg', 'foil', 'standard')
  },
  {
    id: 'gr_running_shoes',
    baseId: 'gr_running_shoes',
    name: '高反発ランニングシューズ',
    type: 'gear',
    element: null,
    rarity: 'C',
    desc: 'このターン、交代コスト0＆自分のバトル場のHPを10回復する！',
    effect: { freeRetreat: true, healActive: 10 },
    flavor: '「カーボンプレートの反発が、フットワークも覚醒スピードも引き上げる。」',
    art: imgArt('gear_running_shoes.jpg', 'none', 'standard')
  },
  {
    id: 'gr_power_grip',
    baseId: 'gr_power_grip',
    name: 'パワーグリップ',
    type: 'gear',
    element: null,
    rarity: 'U',
    desc: 'このターン、自分のバトル場バイタリアのワザによる反動ダメージをすべて0にする！',
    effect: { nullifyRecoil: true },
    flavor: '「握力の負担を完全に逃がし、フルパワーの剛撃をノーダメージで叩き込む！」',
    art: imgArt('gear_power_grip.jpg', 'none', 'standard')
  },
  {
    id: 'gr_sleep_mask',
    baseId: 'gr_sleep_mask',
    name: '遮光アイマスク',
    type: 'gear',
    element: null,
    rarity: 'U',
    desc: '自分のバトル場のHPを50大回復する（自分を😴眠気にする）。',
    effect: { healActive: 50, selfStatus: 'sleepy' },
    flavor: '「光を完全に遮断すれば、極上の深い眠りで体力が一気に蘇る。」',
    art: imgArt('gear_sleep_mask.jpg', 'none', 'standard')
  },
  {
    id: 'gr_yoga_mat',
    baseId: 'gr_yoga_mat',
    name: 'ヨガマット',
    type: 'gear',
    element: null,
    rarity: 'C',
    desc: '自分のベンチにいるバイタリア全員のHPを20回復する！',
    effect: { healBenchAll: 20 },
    flavor: '「控えの仲間たちがマットの上でゆっくり呼吸を整える。」',
    art: imgArt('gear_yoga_mat.jpg', 'none', 'standard')
  }
];

export const CARD_MAP = Object.fromEntries(CARDS.map((c) => [c.id, c]));

export function getCardById(id) {
  return CARD_MAP[id] || null;
}

export function getCardsByType(type) {
  return CARDS.filter((c) => c.type === type);
}

/**
 * パック開封の5枚抽選（ポケポケ風のラスト2枚高レア枠あり！）
 */
export function rollPack(packId = 'pack_vol1_origin') {
  const pack = PACKS.find((p) => p.id === packId) || PACKS[0];
  const poolFor = (rarityList) => {
    const base = CARDS.filter((c) => rarityList.includes(c.rarity));
    if (!pack.focusElements) return base;
    const weighted = [];
    for (const c of base) {
      weighted.push(c);
      if (pack.focusElements.includes(c.element)) {
        weighted.push(c, c);
      }
    }
    return weighted;
  };

  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

  const result = [];
  for (let i = 0; i < 3; i++) {
    const r = Math.random();
    const pool = r < 0.65 ? poolFor(['C']) : poolFor(['U']);
    result.push(pick(pool));
  }
  {
    const r = Math.random();
    let pool;
    if (r < 0.04) pool = poolFor(['AR']);
    else if (r < 0.14) pool = poolFor(['EX']);
    else if (r < 0.50) pool = poolFor(['R']);
    else pool = poolFor(['U']);
    result.push(pick(pool));
  }
  {
    const r = Math.random();
    let pool;
    if (r < 0.04) pool = poolFor(['UR']);
    else if (r < 0.16) pool = poolFor(['AR']);
    else if (r < 0.40) pool = poolFor(['EX']);
    else pool = poolFor(['R']);
    result.push(pick(pool));
  }
  return result;
}
