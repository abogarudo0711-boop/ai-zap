/**
 * stages.js
 * ソロバトル（CPU 5ステージ：新5属性コンセプト完全準拠＆禁断1枚ルール準拠）＆ バイタル・ダンジョン
 */

export const SOLO_STAGES = [
  {
    id: 'stage_1',
    name: '初級：ウォームアップ道場',
    subtitle: 'まずは基本の20枚バトル＆💧リカバリーの控え攻撃を体感しよう',
    difficulty: 1,
    difficultyLabel: '★☆☆☆☆ 初級',
    rewardVp: 80,
    firstClearBonusVp: 120,
    leaderId: 'ld_ai_sora',
    cpuSkill: 'easy',
    deck: [
      'u_flex_cygnet', 'u_flex_cygnet',
      'u_flex_swan', 'u_flex_swan',
      'u_sleep_owl', 'u_sleep_owl',
      'u_spa_turtle', 'u_spa_turtle',
      'u_chick_sprout', 'u_chick_sprout',
      'u_pump_cub', 'u_pump_cub',
      'sp_ai_advice', 'sp_ai_advice',
      'sp_water_charge', 'sp_water_charge',
      'gr_dumbell_set', 'gr_dumbell_set',
      'gr_foam_roller', 'gr_yoga_mat'
    ]
  },
  {
    id: 'stage_2',
    name: '中級：緑のPFCガーディアン',
    subtitle: '🌿ニュートリの高HP＆鉄壁回復！禁断の完全栄養フルコースに注意！',
    difficulty: 2,
    difficultyLabel: '★★☆☆☆ 中級',
    rewardVp: 100,
    firstClearBonusVp: 150,
    leaderId: 'ld_nutri_hana',
    cpuSkill: 'normal',
    deck: [
      'u_chick_sprout', 'u_chick_sprout',
      'u_chicken_valkyrie', 'u_chicken_valkyrie',
      'u_genmai_golem', 'u_genmai_golem',
      'u_genmai_titan', 'u_genmai_titan',
      'u_broccoli_guard', 'u_broccoli_guard',
      'u_salmon_knight', 'u_salmon_knight',
      'sp_ai_advice', 'sp_ai_advice',
      'sp_sunrise_stretch', 'sp_forbidden_fullcourse',
      'gr_protein_shaker', 'gr_protein_shaker',
      'gr_running_shoes', 'gr_dumbell_set'
    ]
  },
  {
    id: 'stage_3',
    name: '上級：紅蓮のパンプ・アリーナ',
    subtitle: '🔥パンプの反動高火力！パワーグリップ＆禁断スクワットの剛力連打！',
    difficulty: 3,
    difficultyLabel: '★★★☆☆ 上級',
    rewardVp: 120,
    firstClearBonusVp: 180,
    leaderId: 'ld_pump_gou',
    cpuSkill: 'normal',
    deck: [
      'u_pump_cub', 'u_pump_cub',
      'u_pump_leon', 'u_pump_leon',
      'u_pushup_wolf', 'u_pushup_wolf',
      'u_plank_golem', 'u_plank_golem',
      'u_abroller_beetle', 'u_sixpack_knight',
      'sp_limit_squat', 'sp_energy_break',
      'sp_ai_advice', 'sp_ai_advice',
      'sp_water_charge', 'sp_last_rep',
      'gr_power_grip', 'gr_power_grip',
      'gr_protein_shaker', 'gr_smart_watch'
    ]
  },
  {
    id: 'stage_4',
    name: '特級：疾風HIITサーキット',
    subtitle: '⚡メタボの交代0超速攻！レンの最軽量ZONE4・技エネ-1回転で怒涛の連撃！',
    difficulty: 4,
    difficultyLabel: '★★★★☆ 特級',
    rewardVp: 140,
    firstClearBonusVp: 200,
    leaderId: 'ld_sprint_ren',
    cpuSkill: 'hard',
    deck: [
      'u_sprint_fox', 'u_sprint_fox',
      'u_hiit_cheetah', 'u_hiit_cheetah',
      'u_swim_penguin', 'u_swim_penguin',
      'u_crawl_orca', 'u_crawl_orca',
      'u_caffeine_spark', 'u_caffeine_spark',
      'u_step_squirrel', 'u_step_squirrel',
      'sp_ai_advice', 'sp_ai_advice',
      'sp_forbidden_kaedama', 'sp_water_charge',
      'gr_smart_watch', 'gr_smart_watch',
      'gr_running_shoes', 'gr_protein_shaker'
    ]
  },
  {
    id: 'stage_5',
    isMaouSelector: true,
    name: '魔王級：全5属性 最強デッキ',
    subtitle: '5属性すべての最強ガチデッキ（🏆LR仕様）とランダム／属性指定で真剣勝負！',
    difficulty: 5,
    difficultyLabel: '★★★★★ 魔王級',
    rewardVp: 180,
    firstClearBonusVp: 300,
    leaderId: 'ld_cheat_kuro_ur',
    cpuSkill: 'hard',
    deck: [
      'u_sugar_imp', 'u_sugar_imp',
      'u_ramen_dragon_ur', 'u_ramen_dragon',
      'u_oversleep_ghost', 'u_oversleep_ghost',
      'u_snooze_phantom_ur', 'u_snooze_phantom',
      'u_enadori_imp', 'u_enadori_imp',
      'u_couch_lug',
      'sp_ai_advice_ar', 'sp_ai_advice',
      'sp_last_rep',
      'sp_golden_time',
      'sp_cheat_day_ur',
      'gr_sleep_mask', 'gr_sleep_mask',
      'gr_smart_watch',
      'gr_protein_shaker'
    ]
  }
];

/** 魔王級・全5属性 最強ガチデッキ（各20枚：ベース7・ビルド4・サポート5・ギア4・対応禁断1／🏆LRボス仕様） */
export const MAOU_DECKS = [
  {
    element: 'pump',
    clearId: 'stage_5_pump',
    title: '紅蓮リミットパンプ',
    name: '魔王級：紅蓮リミットパンプ',
    subtitle: '🔥パンプ最強構成！パンプレオン APEXの130火力＆筋肉痛シックスパック90を反動無効で連打する超火力魔王！',
    leaderId: 'ld_pump_gou_ur',
    deck: [
      'u_pump_cub', 'u_pump_cub',
      'u_pump_leon_ur', 'u_pump_leon',
      'u_abroller_beetle', 'u_abroller_beetle',
      'u_sixpack_knight', 'u_sixpack_knight',
      'u_kettlebell_spirit', 'u_kettlebell_spirit',
      'u_pushup_wolf',
      'sp_ai_advice_ar', 'sp_ai_advice',
      'sp_water_charge', 'sp_water_charge',
      'sp_limit_squat_ur',
      'gr_power_grip', 'gr_power_grip',
      'gr_smart_watch',
      'gr_protein_shaker'
    ]
  },
  {
    element: 'nutri',
    clearId: 'stage_5_nutri',
    title: '不沈PFC要塞',
    name: '魔王級：不沈PFC要塞',
    subtitle: '🌿ニュートリ最強構成！リーダーHP300＋ゲンマイ＆チキンAPEXの鉄壁耐久と完全栄養フルコースで崩れない要塞魔王！',
    leaderId: 'ld_nutri_hana_ur',
    deck: [
      'u_genmai_golem', 'u_genmai_golem',
      'u_genmai_titan_ur', 'u_genmai_titan',
      'u_chick_sprout', 'u_chick_sprout',
      'u_chicken_valkyrie_ur', 'u_chicken_valkyrie',
      'u_broccoli_guard', 'u_broccoli_guard',
      'u_salmon_knight',
      'sp_ai_advice_ar', 'sp_ai_advice',
      'sp_water_charge',
      'sp_golden_time',
      'sp_forbidden_fullcourse_ur',
      'gr_protein_shaker', 'gr_protein_shaker',
      'gr_foam_roller',
      'gr_running_shoes'
    ]
  },
  {
    element: 'recovery',
    clearId: 'stage_5_recovery',
    title: '蒼波ウェーブ制圧',
    name: '魔王級：蒼波ウェーブ制圧',
    subtitle: '💧リカバリー最強構成！イルカ加速からサウナAPEX＆フレックスワン＆ディープ・ウェーブ＆ソラZONEの全体波状攻撃魔王！',
    leaderId: 'ld_ai_sora_ur',
    deck: [
      'u_loyly_steam', 'u_loyly_steam',
      'u_sauna_phoenix_ur', 'u_sauna_phoenix',
      'u_flex_cygnet', 'u_flex_cygnet',
      'u_flex_swan_ar', 'u_flex_swan',
      'u_breath_dolphin', 'u_breath_dolphin',
      'u_aroma_butterfly',
      'sp_ai_advice_ar', 'sp_ai_advice',
      'sp_force_switch_ar',
      'sp_trainer_cheer',
      'sp_forbidden_deepwave_ur',
      'gr_smart_watch', 'gr_smart_watch',
      'gr_protein_shaker',
      'gr_body_scale'
    ]
  },
  {
    element: 'metabo',
    clearId: 'stage_5_metabo',
    title: '神速0コスHIIT',
    name: '魔王級：神速0コスHIIT',
    subtitle: '⚡メタボ最強構成！全員交代0＋最軽量ZONE4レン覚醒連発＆チーター・オルカAPEX＆替え玉3ドローの超速魔王！',
    leaderId: 'ld_sprint_ren_ur',
    deck: [
      'u_sprint_fox', 'u_sprint_fox',
      'u_hiit_cheetah_ur', 'u_hiit_cheetah',
      'u_swim_penguin', 'u_swim_penguin',
      'u_crawl_orca_ur', 'u_crawl_orca',
      'u_catechin_leaf', 'u_catechin_leaf',
      'u_step_squirrel',
      'sp_ai_advice_ar', 'sp_ai_advice',
      'sp_last_rep',
      'sp_force_switch_ar',
      'sp_forbidden_kaedama_ur',
      'gr_smart_watch', 'gr_smart_watch',
      'gr_protein_shaker',
      'gr_foam_roller'
    ]
  },
  {
    element: 'cheat',
    clearId: 'stage_5_cheat',
    title: '背徳の無痛ナイトメア',
    name: '魔王級：背徳の無痛ナイトメア',
    subtitle: '😈チート最強構成！エナドリ加速＆チートデイからラーメンドラゴン＆スヌーズAPEXの無痛覚醒＋眠気脱力ガードの背徳魔王！',
    leaderId: 'ld_cheat_kuro_ur',
    deck: [
      'u_sugar_imp', 'u_sugar_imp',
      'u_ramen_dragon_ur', 'u_ramen_dragon',
      'u_oversleep_ghost', 'u_oversleep_ghost',
      'u_snooze_phantom_ur', 'u_snooze_phantom',
      'u_enadori_imp', 'u_enadori_imp',
      'u_couch_lug',
      'sp_ai_advice_ar', 'sp_ai_advice',
      'sp_last_rep',
      'sp_golden_time',
      'sp_cheat_day_ur',
      'gr_sleep_mask', 'gr_sleep_mask',
      'gr_smart_watch',
      'gr_protein_shaker'
    ]
  }
];

/** 魔王級の出撃ステージを解決（'random' なら5属性最強デッキからランダム選出、属性指定なら該当属性を出撃） */
export function resolveMaouStage(selection = 'random') {
  const baseStage = SOLO_STAGES.find((s) => s.id === 'stage_5') || SOLO_STAGES[SOLO_STAGES.length - 1];
  const isRandom = !selection || selection === 'random';
  const picked = isRandom
    ? MAOU_DECKS[Math.floor(Math.random() * MAOU_DECKS.length)]
    : (MAOU_DECKS.find((d) => d.element === selection) || MAOU_DECKS[0]);

  return {
    ...baseStage,
    id: 'stage_5',
    subClearId: picked.clearId,
    maouElement: picked.element,
    maouTitle: picked.title,
    maouSelection: isRandom ? 'random' : picked.element,
    name: picked.name,
    subtitle: picked.subtitle,
    leaderId: picked.leaderId,
    deck: [...picked.deck]
  };
}

export const DUNGEON_BUFFS = [
  { id: 'buff_atk', icon: '🔥', name: '超回復パンプ', desc: '全バトルで自分のワザダメージ常時 +10', effect: { bonusDamage: 10 } },
  { id: 'buff_hp',  icon: '💚', name: '高タンパク体質', desc: '自分の全バイタリアの最大HP +20', effect: { bonusHp: 20 } },
  { id: 'buff_gauge', icon: '⚡', name: 'ゾーン・ブースト', desc: 'バトル開始時のZONEゲージ +2', effect: { startGauge: 2 } },
  { id: 'buff_draw', icon: '📘', name: '朝のルーティン', desc: '初期手札 +1枚（6枚スタート）', effect: { bonusOpeningDraw: 1 } }
];

export function getDungeonEncounter(floor) {
  const idx = (floor - 1) % SOLO_STAGES.length;
  const base = SOLO_STAGES[idx].id === 'stage_5'
    ? resolveMaouStage('random')
    : SOLO_STAGES[idx];
  return {
    ...base,
    id: `dungeon_f${floor}`,
    subClearId: null,
    name: `バイタル塔 ${floor}F：${base.name.split('：')[1] || base.name}`,
    rewardVp: 70 + floor * 25,
    cpuSkill: floor >= 3 ? 'hard' : 'normal'
  };
}
