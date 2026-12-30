/**
 * gameStorage.js
 * VITALIA セーブデータ永続化（localStorage）・スターター配布・デイリーミッション・JSONバックアップ
 */
import { CARDS, RARITIES } from '../data/cards.js?v=68';
import { FREE_PACK_INTERVAL_MS, MAX_FREE_PACKS, refreshFreePacks } from './vitalBridge.js?v=71';

export const STORAGE_KEY = 'vitalia_tcg_state_v1';
export const MAX_DECK_SLOTS = 5;

// 2段階カード加工ルール（案A）
export const HOLO_UNLOCK_REQ = 5;
export const HOLO_UNLOCK_COST = 3;
export const PREMIER_UNLOCK_REQ = 10;
export const PREMIER_UNLOCK_COST = 5;

/** カードの加工「解放済み」最高段階を返す（0: 未解放 / 1: 🌈ホロ解放済 / 2: 💎プレミア虹色解放済） */
export function getUnlockedFlairTier(state, cardId) {
  const v = state?.flairs?.[cardId];
  if (v === 2) return 2;
  if (v === 1 || v === true) return 1;
  return 0;
}

/** カードの現在「表示に適用している」加工段階を返す（解放済み範囲内で任意にOFF/段階切替可） */
export function getFlairTier(state, cardId) {
  const unlocked = getUnlockedFlairTier(state, cardId);
  if (unlocked <= 0) return 0;
  const prefs = state?.flairPrefs;
  if (prefs && Object.prototype.hasOwnProperty.call(prefs, cardId)) {
    const pref = Number(prefs[cardId]);
    if (Number.isFinite(pref)) {
      return Math.max(0, Math.min(unlocked, Math.floor(pref)));
    }
  }
  return unlocked;
}

/** 解放済みカードの加工表示設定を保存する（0: 加工OFF / 1: 🌈ホロ / 2: 💎プレミア虹色） */
export function setEquippedFlairTier(state, cardId, tier) {
  const unlocked = getUnlockedFlairTier(state, cardId);
  const clamped = Math.max(0, Math.min(unlocked, Math.floor(Number(tier) || 0)));
  if (!state.flairPrefs || typeof state.flairPrefs !== 'object') {
    state.flairPrefs = {};
  }
  state.flairPrefs[cardId] = clamped;
  saveGameState(state);
  return clamped;
}

export function getTodayStr(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const STARTER_LEADER_ID = 'ld_ai_sora';

export const STARTER_DECK_CARDS = [
  'u_chick_sprout', 'u_chick_sprout',
  'u_chicken_valkyrie',
  'u_broccoli_guard', 'u_broccoli_guard',
  'u_pump_cub', 'u_pump_cub',
  'u_pump_leon',
  'u_flex_cygnet', 'u_flex_cygnet',
  'u_sprint_fox', 'u_sprint_fox',
  'sp_ai_advice', 'sp_ai_advice',
  'sp_limit_squat', 'sp_water_charge',
  'gr_protein_shaker', 'gr_protein_shaker',
  'gr_dumbell_set', 'gr_foam_roller'
];

/** バディ厳選：現行全120種カード環境の各属性ガチ構成5デッキ（D1〜D5） */
export const BUDDY_ELEMENT_DECK_PRESETS = [
  {
    id: 'deck_buddy_pump',
    element: 'pump',
    name: '紅蓮リミットパンプ',
    leaderBaseId: 'ld_pump_gou',
    concept: 'パンプレオン APEXの130火力＆筋肉痛シックスパック90打点を、パワーグリップとゴウZONEの反動無効で連打する超火力型！',
    cardBaseIds: [
      'u_pump_cub', 'u_pump_cub',
      'u_pump_leon', 'u_pump_leon',
      'u_abroller_beetle', 'u_abroller_beetle',
      'u_sixpack_knight', 'u_sixpack_knight',
      'u_kettlebell_spirit', 'u_kettlebell_spirit',
      'u_pushup_wolf',
      'sp_ai_advice', 'sp_ai_advice',
      'sp_water_charge', 'sp_water_charge',
      'sp_limit_squat',
      'gr_power_grip', 'gr_power_grip',
      'gr_smart_watch',
      'gr_protein_shaker'
    ]
  },
  {
    id: 'deck_buddy_nutri',
    element: 'nutri',
    name: '不沈PFC要塞',
    leaderBaseId: 'ld_nutri_hana',
    concept: 'リーダーHP300＋ゲンマイ・タイタン APEX(HP170)＆チキン・ヴァルキリー APEX(HP150)を完全栄養フルコースと全体回復で絶対に落とさない鉄壁耐久型！',
    cardBaseIds: [
      'u_genmai_golem', 'u_genmai_golem',
      'u_genmai_titan', 'u_genmai_titan',
      'u_chick_sprout', 'u_chick_sprout',
      'u_chicken_valkyrie', 'u_chicken_valkyrie',
      'u_broccoli_guard', 'u_broccoli_guard',
      'u_salmon_knight',
      'sp_ai_advice', 'sp_ai_advice',
      'sp_water_charge',
      'sp_golden_time',
      'sp_forbidden_fullcourse',
      'gr_protein_shaker', 'gr_protein_shaker',
      'gr_foam_roller',
      'gr_running_shoes'
    ]
  },
  {
    id: 'deck_buddy_recovery',
    element: 'recovery',
    name: '蒼波ウェーブ制圧',
    leaderBaseId: 'ld_ai_sora',
    concept: 'ドルフィンのベンチ加速からサウナ・フェニックス APEX＆フレックスワン＆ディープ・ウェーブ＆ソラZONEの全体波状攻撃で盤面ごと制圧！',
    cardBaseIds: [
      'u_loyly_steam', 'u_loyly_steam',
      'u_sauna_phoenix', 'u_sauna_phoenix',
      'u_flex_cygnet', 'u_flex_cygnet',
      'u_flex_swan', 'u_flex_swan',
      'u_breath_dolphin', 'u_breath_dolphin',
      'u_aroma_butterfly',
      'sp_ai_advice', 'sp_ai_advice',
      'sp_force_switch',
      'sp_trainer_cheer',
      'sp_forbidden_deepwave',
      'gr_smart_watch', 'gr_smart_watch',
      'gr_protein_shaker',
      'gr_body_scale'
    ]
  },
  {
    id: 'deck_buddy_metabo',
    element: 'metabo',
    name: '神速0コスHIIT',
    leaderBaseId: 'ld_sprint_ren',
    concept: '全バイタリア交代0＋最軽量ZONE4のレン覚醒を何度でも回転！チーター APEX＆オルカ APEX＆替え玉3ドローで超速決着を狙う疾風速攻型！',
    cardBaseIds: [
      'u_sprint_fox', 'u_sprint_fox',
      'u_hiit_cheetah', 'u_hiit_cheetah',
      'u_swim_penguin', 'u_swim_penguin',
      'u_crawl_orca', 'u_crawl_orca',
      'u_catechin_leaf', 'u_catechin_leaf',
      'u_step_squirrel',
      'sp_ai_advice', 'sp_ai_advice',
      'sp_last_rep',
      'sp_force_switch',
      'sp_forbidden_kaedama',
      'gr_smart_watch', 'gr_smart_watch',
      'gr_protein_shaker',
      'gr_foam_roller'
    ]
  },
  {
    id: 'deck_buddy_cheat',
    element: 'cheat',
    name: '背徳の無痛ナイトメア',
    leaderBaseId: 'ld_cheat_kuro',
    concept: 'エナドリ加速＆チートデイからラーメンドラゴン APEX・スヌーズ APEXの✨無痛覚醒へ！無痛×遮光アイマスク50回復やコーチラグの眠気脱力ガード、異常特効で制圧するコンボ型！',
    cardBaseIds: [
      'u_sugar_imp', 'u_sugar_imp',
      'u_ramen_dragon', 'u_ramen_dragon',
      'u_oversleep_ghost', 'u_oversleep_ghost',
      'u_snooze_phantom', 'u_snooze_phantom',
      'u_enadori_imp', 'u_enadori_imp',
      'u_couch_lug',
      'sp_ai_advice', 'sp_ai_advice',
      'sp_last_rep',
      'sp_golden_time',
      'sp_cheat_day',
      'gr_sleep_mask', 'gr_sleep_mask',
      'gr_dumbell_set',
      'gr_smart_watch'
    ]
  }
];

/** 所持している同一baseIdカードの中から最高レア（UR>AR>EX>R>U>C）＆加工済み優先でIDを選択 */
function resolveBestOwnedVariant(state, baseId, usedCounts) {
  const collection = state?.collection || {};
  const variants = CARDS
    .filter((c) => c.baseId === baseId)
    .sort((a, b) => {
      const rankDiff = (RARITIES[b.rarity]?.rank || 1) - (RARITIES[a.rarity]?.rank || 1);
      if (rankDiff !== 0) return rankDiff;
      return getFlairTier(state, b.id) - getFlairTier(state, a.id);
    });

  for (const v of variants) {
    const owned = collection[v.id] || 0;
    const used = usedCounts[v.id] || 0;
    if (owned > used) {
      usedCounts[v.id] = used + 1;
      return v.id;
    }
  }
  return baseId;
}

/** 5デッキスロット（D1〜D5）すべてにバディ厳選の5属性デッキを保存する（所持UR/ARを自動優先） */
export function applyBuddyElementDecks(state, { save = true } = {}) {
  if (!state) return [];
  if (Array.isArray(state.decks) && state.decks.length > 0 && !state.previousDecksBackup) {
    state.previousDecksBackup = state.decks.map((d) => ({
      id: d.id,
      name: d.name,
      leaderId: d.leaderId,
      cards: Array.isArray(d.cards) ? [...d.cards] : []
    }));
  }

  const prevIndex = Math.max(0, (state.decks || []).findIndex((d) => d.id === state.activeDeckId));
  state.decks = BUDDY_ELEMENT_DECK_PRESETS.map((preset) => {
    const leaderUsed = {};
    const cardUsed = {};
    return {
      id: preset.id,
      name: preset.name,
      leaderId: resolveBestOwnedVariant(state, preset.leaderBaseId, leaderUsed),
      cards: preset.cardBaseIds.map((baseId) => resolveBestOwnedVariant(state, baseId, cardUsed))
    };
  });

  state.activeDeckId = state.decks[Math.min(prevIndex, state.decks.length - 1)]?.id || state.decks[0].id;
  state.buddyFiveDecksV1Applied = true;
  if (save) saveGameState(state);
  return state.decks;
}

export function createDailyMissions(todayStr) {
  return {
    date: todayStr,
    items: [
      { id: 'm_pack', title: 'パックを1回開封する', target: 1, progress: 0, rewardVp: 60, claimed: false },
      { id: 'm_battle', title: 'バトルで1回勝利する', target: 1, progress: 0, rewardVp: 80, claimed: false },
      { id: 'm_zone', title: 'ZONE覚醒を1回発動する', target: 1, progress: 0, rewardVp: 60, claimed: false }
    ]
  };
}

export function ensureDeckSlots(state) {
  if (!Array.isArray(state.decks)) state.decks = [];
  if (state.decks.length === 0) {
    state.decks.push({
      id: 'deck_starter',
      name: 'スターター・バランス',
      leaderId: STARTER_LEADER_ID,
      cards: [...STARTER_DECK_CARDS]
    });
  }
  const fallbackLeader = state.decks[0]?.leaderId || STARTER_LEADER_ID;
  while (state.decks.length < MAX_DECK_SLOTS) {
    const num = state.decks.length + 1;
    state.decks.push({
      id: `deck_slot_${num}`,
      name: `マイデッキ ${num}`,
      leaderId: fallbackLeader,
      cards: []
    });
  }
  if (state.decks.length > MAX_DECK_SLOTS) {
    state.decks = state.decks.slice(0, MAX_DECK_SLOTS);
  }
  if (!state.decks.some((d) => d.id === state.activeDeckId)) {
    state.activeDeckId = state.decks[0].id;
  }
  return state.decks;
}

export function createDefaultState() {
  const today = getTodayStr();
  const collection = {
    [STARTER_LEADER_ID]: 1,
    ld_pump_gou: 1
  };
  for (const cardId of STARTER_DECK_CARDS) {
    collection[cardId] = (collection[cardId] || 0) + 1;
  }

  const defaultState = {
    version: 1,
    playerName: 'チャレンジャー',
    vitalPoints: 10000, // テスト用スタートボーナス（100パック分）
    testBonus10000Applied: true,
    packDust: 0,      // ダブり還元・パック開封ポイント（欲しいカード交換用）
    packTimer: {
      freePacks: 3,   // 初回無料パック×3本プレゼント！
      nextRefillAt: null
    },
    collection,
    flairs: {},       // ダブり解放のキラ・オーラ装飾（解放済み最大ランク） { cardId: 1 | 2 }
    flairPrefs: {},   // 解放済みカードの任意着せ替え設定 { cardId: 0 | 1 | 2 }（未設定時は解放済み最大を使用）
    decks: [
      {
        id: 'deck_starter',
        name: 'スターター・バランス',
        leaderId: STARTER_LEADER_ID,
        cards: [...STARTER_DECK_CARDS]
      }
    ],
    activeDeckId: 'deck_starter',
    clearedStages: [],
    stats: {
      packsOpened: 0,
      battlesPlayed: 0,
      battlesWon: 0,
      zoneUsed: 0
    },
    dungeon: {
      bestStreak: 0,
      currentStreak: 0,
      active: false,
      activeBuffs: []
    },
    dailyMissions: createDailyMissions(today),
    settings: {
      soundEnabled: true,
      tiltEnabled: true,
      skipEffects: false
    },
    aiZapSync: {
      connected: false,
      lastSyncAt: null,
      syncedLogIds: [],
      totalEarnedFromAiZap: 0
    }
  };
  ensureDeckSlots(defaultState);
  applyBuddyElementDecks(defaultState, { save: false });
  return defaultState;
}

export function loadGameState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    const parsed = JSON.parse(raw);
    const def = createDefaultState();
    const merged = {
      ...def,
      ...parsed,
      packTimer: { ...def.packTimer, ...(parsed.packTimer || {}) },
      collection: { ...(parsed.collection || def.collection) },
      flairs: { ...(parsed.flairs || {}) },
      flairPrefs: { ...(parsed.flairPrefs || {}) },
      decks: Array.isArray(parsed.decks) && parsed.decks.length ? parsed.decks : def.decks,
      clearedStages: Array.isArray(parsed.clearedStages) ? parsed.clearedStages : [],
      stats: { ...def.stats, ...(parsed.stats || {}) },
      dungeon: { ...def.dungeon, ...(parsed.dungeon || {}) },
      settings: { ...def.settings, ...(parsed.settings || {}) },
      aiZapSync: { ...def.aiZapSync, ...(parsed.aiZapSync || {}) }
    };

    // リーダーAR→UR統一・マスターAI→レン統合・バイタリアAPEXの旧AR廃止に伴う既存セーブ自動引き継ぎ
    const idMigrations = {
      ld_pump_gou_ar: 'ld_pump_gou_ur',
      ld_nutri_hana_ar: 'ld_nutri_hana_ur',
      ld_master_zap: 'ld_sprint_ren',
      ld_master_zap_ur: 'ld_sprint_ren_ur',
      u_chicken_valkyrie_ar: 'u_chicken_valkyrie',
      u_genmai_titan_ar: 'u_genmai_titan',
      u_pump_leon_ar: 'u_pump_leon',
      u_pullup_kong_ar: 'u_pullup_kong',
      u_sauna_phoenix_ar: 'u_sauna_phoenix',
      u_hiit_cheetah_ar: 'u_hiit_cheetah',
      u_crawl_orca_ar: 'u_crawl_orca',
      u_ramen_dragon_ar: 'u_ramen_dragon',
      u_snooze_phantom_ar: 'u_snooze_phantom'
    };
    let migratedAny = false;
    for (const [oldId, newId] of Object.entries(idMigrations)) {
      if (merged.collection[oldId]) {
        merged.collection[newId] = (merged.collection[newId] || 0) + merged.collection[oldId];
        delete merged.collection[oldId];
        migratedAny = true;
      }
      if (merged.flairs[oldId]) {
        merged.flairs[newId] = Math.max(Number(merged.flairs[newId] || 0), merged.flairs[oldId] === true ? 1 : Number(merged.flairs[oldId] || 0));
        delete merged.flairs[oldId];
        migratedAny = true;
      }
      if (Object.prototype.hasOwnProperty.call(merged.flairPrefs, oldId)) {
        if (!Object.prototype.hasOwnProperty.call(merged.flairPrefs, newId)) {
          merged.flairPrefs[newId] = merged.flairPrefs[oldId];
        }
        delete merged.flairPrefs[oldId];
        migratedAny = true;
      }
      const migrateDeckList = (deckList) => {
        if (!Array.isArray(deckList)) return;
        for (const d of deckList) {
          if (!d) continue;
          if (d.leaderId === oldId) {
            d.leaderId = newId;
            migratedAny = true;
          }
          if (Array.isArray(d.cards) && d.cards.includes(oldId)) {
            d.cards = d.cards.map((cid) => (cid === oldId ? newId : cid));
            migratedAny = true;
          }
        }
      };
      migrateDeckList(merged.decks);
      migrateDeckList(merged.previousDecksBackup);
    }

    // 旧バージョン（禁断1枚ルール導入前）のスターターデッキに sp_limit_squat が2枚残っていた場合の自動救済
    const starterDeck = merged.decks.find((d) => d.id === 'deck_starter');
    if (starterDeck && Array.isArray(starterDeck.cards)) {
      let squatSeen = 0;
      let fixedStarter = false;
      starterDeck.cards = starterDeck.cards.map((cid) => {
        if (cid === 'sp_limit_squat') {
          squatSeen += 1;
          if (squatSeen >= 2) {
            fixedStarter = true;
            return 'sp_water_charge';
          }
        }
        return cid;
      });
      if (fixedStarter && (merged.collection.sp_water_charge || 0) < 1) {
        merged.collection.sp_water_charge = 1;
      }
    }

    if (!merged.testBonus10000Applied) {
      merged.vitalPoints = Math.max(merged.vitalPoints || 0, 10000);
      merged.testBonus10000Applied = true;
    }

    if (!parsed.buddyFiveDecksV1Applied) {
      applyBuddyElementDecks(merged, { save: true });
    }

    const today = getTodayStr();
    if (!merged.dailyMissions || merged.dailyMissions.date !== today) {
      merged.dailyMissions = createDailyMissions(today);
    }
    ensureDeckSlots(merged);
    refreshFreePacks(merged);
    if (migratedAny) {
      saveGameState(merged);
    }
    return merged;
  } catch (err) {
    console.error('loadGameState failed:', err);
    return createDefaultState();
  }
}

export function saveGameState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.error('saveGameState failed:', err);
  }
}

export function getActiveDeck(state) {
  ensureDeckSlots(state);
  return state.decks.find((d) => d.id === state.activeDeckId) || state.decks[0];
}

export function setActiveDeckId(state, deckId) {
  ensureDeckSlots(state);
  if (state.decks.some((d) => d.id === deckId)) {
    state.activeDeckId = deckId;
    saveGameState(state);
    return true;
  }
  return false;
}

export function addCardToCollection(state, cardId, qty = 1) {
  state.collection[cardId] = (state.collection[cardId] || 0) + qty;
}

export function recordMissionProgress(state, missionId, amount = 1) {
  const today = getTodayStr();
  if (!state.dailyMissions || state.dailyMissions.date !== today) {
    state.dailyMissions = createDailyMissions(today);
  }
  const item = state.dailyMissions.items.find((m) => m.id === missionId);
  if (item && !item.claimed) {
    item.progress = Math.min(item.target, item.progress + amount);
  }
}

export function consumePackCost(state, useFree = true) {
  refreshFreePacks(state);
  if (useFree && state.packTimer.freePacks > 0) {
    const wasAtCap = state.packTimer.freePacks >= MAX_FREE_PACKS;
    state.packTimer.freePacks -= 1;
    if (state.packTimer.freePacks < MAX_FREE_PACKS && (wasAtCap || !state.packTimer.nextRefillAt)) {
      state.packTimer.nextRefillAt = Date.now() + FREE_PACK_INTERVAL_MS;
    }
    return true;
  }
  if (state.vitalPoints >= 100) {
    state.vitalPoints -= 100;
    return true;
  }
  return false;
}

export function consumeMultiPackCost(state, packCount = 10) {
  const totalCost = 100 * packCount;
  if (state.vitalPoints >= totalCost) {
    state.vitalPoints -= totalCost;
    return true;
  }
  return false;
}

export function exportSaveJson(state) {
  return JSON.stringify(state, null, 2);
}

export function importSaveJson(rawText) {
  const parsed = JSON.parse(rawText);
  if (!parsed || typeof parsed !== 'object' || !parsed.collection) {
    throw new Error('VITALIAのセーブデータ形式ではありません');
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
  return loadGameState();
}
