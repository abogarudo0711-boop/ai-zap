// AIザップ AI連携モジュール
// 3モード対応: 'gas' (GAS AI仲介・プライバシー保護) | 'direct' (Gemini API直接) | 'builtin' (内蔵スマートエンジン)
import { EXERCISES, EXERCISE_MAP, AREA_MAP, EQUIPMENT_MAP } from './exercises.js';
import { getMondayStr, getTodayStr, getTodayDayIndex, getMealTotalsByDate } from './storage.js';
import {
  calculateNutritionTargets,
  estimateMealBuiltin,
  suggestMealsBuiltin,
  MEAL_SITUATIONS,
  MEAL_SLOT_MAP
} from './nutrition.js';

const DAY_LABELS = ['月', '火', '水', '木', '金', '土', '日'];

const SYSTEM_INSTRUCTION_COACH = `あなたは「AIザップ（AI-ZAP）」専属のAI相棒コーチ兼管理栄養パートナーです。
40代男性の身体の特徴（仕事や家庭の忙しさ、回復力の変化、腰・膝・肩への負担ケア、外食・コンビニ・晩酌との付き合い方、継続の大切さ）を深く理解し、
運動と食事の両面から、温かく・スマートに・根拠を持って伴走する頼れる相棒として自然な日本語で応答してください。
説教くさくならず、無理をさせず、小さな前進を具体的に褒めて次の行動へ導きます。`;

// ==================== 共通ヘルパー ====================
function getOwnedEquipment(profile) {
  return (profile.equipment || []).filter((e) => e && e !== 'none');
}

function formatEquipmentSummary(profile) {
  const owned = getOwnedEquipment(profile).map((id) => EQUIPMENT_MAP[id]?.label || id);
  const custom = (profile.customEquipment || '').trim();
  if (custom) owned.push(custom);
  return owned.length ? owned.join('、') : '特になし（自重のみ）';
}

function getSafeExercises(profile) {
  const joints = (profile.jointCare || []).filter((j) => j !== 'none');
  const owned = getOwnedEquipment(profile);
  const available = EXERCISES.filter((ex) => {
    const eqOk = !ex.equipment || ex.equipment === 'none' || owned.includes(ex.equipment);
    const jointOk = !ex.avoidIf.some((j) => joints.includes(j));
    return eqOk && jointOk;
  });
  if (available.length >= 6) return available;
  // 関節条件が厳しい場合でも持っていない道具は絶対に出さない
  return EXERCISES.filter((ex) => !ex.equipment || ex.equipment === 'none' || owned.includes(ex.equipment));
}

function buildCatalogPromptList(profile) {
  const safe = getSafeExercises(profile);
  return safe
    .map((e) => {
      const eqTag = e.equipment && e.equipment !== 'none' ? `/道具:${EQUIPMENT_MAP[e.equipment]?.short}` : '';
      return `- ${e.id}: ${e.name} [${AREA_MAP[e.area]?.short}/${e.kind === 'stretch' ? 'ストレッチ' : '筋トレ'}/${e.level}${eqTag}]`;
    })
    .join('\n');
}

function extractInteractionText(data) {
  if (!data) return '';
  if (typeof data.output_text === 'string') return data.output_text;
  if (Array.isArray(data.steps)) {
    const texts = [];
    for (const step of data.steps) {
      if (step && step.type === 'model_output' && Array.isArray(step.content)) {
        for (const c of step.content) {
          if (c && c.type === 'text' && typeof c.text === 'string') {
            texts.push(c.text);
          }
        }
      }
    }
    if (texts.length) return texts.join('');
  }
  if (Array.isArray(data.outputs)) {
    const last = data.outputs[data.outputs.length - 1];
    if (last && typeof last.text === 'string') return last.text;
  }
  return '';
}

async function callGeminiDirect({ apiKey, model, input, systemInstruction, responseSchema }) {
  const endpoint = 'https://generativelanguage.googleapis.com/v1beta/interactions';
  const body = {
    model: model || 'gemini-4-hydrogen',
    system_instruction: systemInstruction || SYSTEM_INSTRUCTION_COACH,
    input,
    store: false // プライバシー保護：サーバー側に会話履歴を残さない
  };
  if (responseSchema) {
    body.response_format = {
      type: 'text',
      mime_type: 'application/json',
      schema: responseSchema
    };
  }
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
      'Api-Revision': '2026-05-20'
    },
    body: JSON.stringify(body)
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = json?.error?.message || `Gemini APIエラー (HTTP ${res.status})`;
    throw new Error(msg);
  }
  const text = extractInteractionText(json);
  if (!text) throw new Error('AIから空の応答が返りました');
  return responseSchema ? JSON.parse(text) : text;
}

async function callGasProxy({ gasUrl, passcode, model, action, payload }) {
  const cleanUrl = String(gasUrl || '').trim();
  if (cleanUrl.includes('googleusercontent.com')) {
    throw new Error('リダイレクト後のURLになっています。GASの「デプロイを管理」にある末尾 /exec のURLを貼ってください');
  }
  if (!cleanUrl.startsWith('https://script.google.com/')) {
    throw new Error('GAS URLは https://script.google.com/macros/s/.../exec 形式で入力してください');
  }
  // CORSプリフライト回避のため text/plain でJSON文字列をPOSTする（GAS WebAppの定番確実方式）
  const res = await fetch(cleanUrl, {
    method: 'POST',
    redirect: 'follow',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      passcode: passcode || '',
      model: model || 'gemini-4-hydrogen',
      action,
      payload
    })
  });
  const text = await res.text();
  let json = {};
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error('GASの応答がJSONではありません。「アクセスできるユーザー：全員」でデプロイされているか確認してください');
  }
  if (!res.ok || json.ok === false) {
    throw new Error(json.error || `GAS接続エラー (HTTP ${res.status})`);
  }
  return json.data;
}

// 構造化出力スキーマ（週次プラン）
const WEEKLY_PLAN_SCHEMA = {
  type: 'object',
  properties: {
    theme: { type: 'string', description: '今週の短いテーマ（20文字以内）' },
    coachSummary: { type: 'string', description: '40代男性へ寄り添う今週の戦略コメント（90〜140文字）' },
    days: {
      type: 'array',
      description: '月曜(0)から日曜(6)までの7日分',
      items: {
        type: 'object',
        properties: {
          dayIndex: { type: 'integer' },
          type: { type: 'string', enum: ['strength', 'stretch', 'hybrid', 'recovery'] },
          title: { type: 'string' },
          estMinutes: { type: 'integer' },
          exercises: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                exerciseId: { type: 'string' },
                sets: { type: 'integer' },
                durationSec: { type: 'integer' },
                restSec: { type: 'integer' },
                note: { type: 'string' }
              },
              required: ['exerciseId', 'sets', 'durationSec']
            }
          }
        },
        required: ['dayIndex', 'type', 'title', 'estMinutes', 'exercises']
      }
    }
  },
  required: ['theme', 'coachSummary', 'days']
};

function normalizeWeekPlan(rawPlan, profile, weekNumber, sourceLabel) {
  const safeList = getSafeExercises(profile);
  const fallbackPool = safeList.map((e) => e.id);
  const days = [];

  for (let i = 0; i < 7; i++) {
    const found = (rawPlan?.days || []).find((d) => Number(d.dayIndex) === i) || rawPlan?.days?.[i];
    const exItems = (found?.exercises || [])
      .map((item, idx) => {
        const validId = EXERCISE_MAP[item.exerciseId]
          ? item.exerciseId
          : fallbackPool[(i * 3 + idx) % fallbackPool.length];
        const ex = EXERCISE_MAP[validId];
        return {
          exerciseId: validId,
          sets: Math.min(3, Math.max(1, Number(item.sets) || ex.sets || 1)),
          durationSec: Math.min(60, Math.max(20, Number(item.durationSec) || ex.durationSec || 35)),
          restSec: Math.min(30, Math.max(5, Number(item.restSec) || ex.restSec || 12)),
          reps: ex.reps || null,
          note: typeof item.note === 'string' ? item.note : ''
        };
      })
      .slice(0, 5);

    if (!exItems.length) {
      const fb = safeList[i % safeList.length];
      exItems.push({
        exerciseId: fb.id,
        sets: 1,
        durationSec: fb.durationSec,
        restSec: 10,
        reps: fb.reps,
        note: '今日は無理せず呼吸重視で'
      });
    }

    const type = ['strength', 'stretch', 'hybrid', 'recovery'].includes(found?.type)
      ? found.type
      : i === 6 ? 'recovery' : 'hybrid';

    days.push({
      dayIndex: i,
      label: DAY_LABELS[i],
      type,
      title: found?.title || `${DAY_LABELS[i]}曜日のコンディショニング`,
      estMinutes: Math.max(4, Math.min(25, Number(found?.estMinutes) || profile.minutesPerDay || 10)),
      exercises: exItems
    });
  }

  return {
    weekNumber,
    startDate: getMondayStr(),
    source: sourceLabel,
    theme: rawPlan?.theme || `第${weekNumber}週 コンディショニング週`,
    coachSummary: rawPlan?.coachSummary || '無理なく続けられるペースで、気になる部位へコツコツ効かせていきましょう。',
    days
  };
}

// ==================== 内蔵スマートAIエンジン（オフライン＆即体験用） ====================
function generateBuiltinWeekPlan(profile, weekNumber, review = null) {
  const focus = profile.focusAreas?.length ? [...profile.focusAreas] : ['belly', 'shoulder'];
  const primary = profile.primaryArea && focus.includes(profile.primaryArea) ? profile.primaryArea : focus[0];
  const safeAll = getSafeExercises(profile);
  const mins = Number(profile.minutesPerDay) || 10;
  const targetDays = Number(profile.daysPerWeek) || 4;

  const loadAdj = review?.loadPref || 'keep'; // 'easier' | 'keep' | 'harder'
  const durationScale = loadAdj === 'harder' ? 1.15 : loadAdj === 'easier' ? 0.85 : 1.0;
  const exCountBase = mins <= 5 ? 2 : mins <= 10 ? 3 : mins <= 15 ? 4 : 5;
  const setBonus = loadAdj === 'harder' || profile.fitnessLevel === 'active' ? 1 : 0;

  const byArea = (areaId, kind = null) => {
    const list = safeAll.filter((e) => e.area === areaId && (!kind || e.kind === kind));
    if (list.length) return list;
    return safeAll.filter((e) => !kind || e.kind === kind);
  };

  // 所持トレーニング道具を使う種目を抽出（優先的にメニューへ組み込む！）
  const ownedEq = getOwnedEquipment(profile);
  const gearExercises = ownedEq.length
    ? safeAll.filter((e) => e.equipment && e.equipment !== 'none' && ownedEq.includes(e.equipment))
    : [];
  const gearStretches = gearExercises.filter((e) => e.kind === 'stretch');
  const gearStrengths = gearExercises.filter((e) => e.kind === 'strength');

  // 週の目標日数に応じてアクティブ日とリカバリー日を配置
  const activeDaySlots = {
    3: [0, 2, 4],
    4: [0, 1, 3, 5],
    5: [0, 1, 2, 4, 5],
    7: [0, 1, 2, 3, 4, 5, 6]
  }[targetDays] || [0, 1, 3, 5];

  const days = DAY_LABELS.map((label, idx) => {
    const isActive = activeDaySlots.includes(idx);
    const isSunday = idx === 6;

    if (!isActive || (isSunday && targetDays < 7)) {
      const recPool = [...gearStretches, ...byArea('recovery', 'stretch'), ...byArea(primary, 'stretch')];
      const chosen = pickUnique(recPool, Math.min(3, Math.max(2, exCountBase - 1)), weekNumber + idx);
      return {
        dayIndex: idx,
        label,
        type: 'recovery',
        title: isSunday ? '日曜リカバリー＆深呼吸リセット' : gearStretches.length ? '道具ほぐし＆疲労抜きケア' : 'ゆるめストレッチ＆疲労抜き',
        estMinutes: Math.max(4, Math.round(mins * 0.6)),
        exercises: chosen.map((ex) => ({
          exerciseId: ex.id,
          sets: 1,
          durationSec: Math.round(ex.durationSec * 0.95),
          restSec: 8,
          reps: ex.reps,
          note: ex.equipment && ex.equipment !== 'none'
            ? `お持ちの${EQUIPMENT_MAP[ex.equipment]?.short}で心地よく脱力`
            : '休養日でも3分ほぐすと翌日が軽くなります'
        }))
      };
    }

    const activeOrder = activeDaySlots.indexOf(idx);
    const targetArea = activeOrder % 2 === 0 ? primary : focus[(activeOrder + weekNumber - 1) % focus.length];
    const secondaryArea = focus[(focus.indexOf(targetArea) + 1) % focus.length] || 'recovery';

    const wantStretchHeavy = (review?.request || '').includes('ストレッチ') || loadAdj === 'easier' || activeOrder % 3 === 1;
    const type = wantStretchHeavy ? 'stretch' : activeOrder % 2 === 0 ? 'strength' : 'hybrid';

    // 所持道具にマッチする種目があれば最優先枠で1〜2種目を混ぜ込む
    const preferredGear = (type === 'stretch' ? (gearStretches.length ? gearStretches : gearExercises) : (gearStrengths.length ? gearStrengths : gearExercises));
    const pool = [
      ...preferredGear.filter((e) => e.area === targetArea || focus.includes(e.area)),
      ...preferredGear,
      ...byArea(targetArea, type === 'stretch' ? 'stretch' : null),
      ...byArea(secondaryArea),
      ...byArea('recovery', 'stretch')
    ];

    // 道具種目を先頭に確実に入れつつ、残りを多様に選出
    const chosen = [];
    if (preferredGear.length) {
      const gPick = preferredGear[(weekNumber + idx) % preferredGear.length];
      chosen.push(gPick);
    }
    const restPicked = pickUnique(
      pool.filter((e) => !chosen.some((c) => c.id === e.id)),
      Math.max(1, exCountBase - chosen.length),
      weekNumber * 3 + idx
    );
    chosen.push(...restPicked);

    const areaName = AREA_MAP[targetArea]?.short || '全身';
    const hasGearToday = chosen.some((e) => e.equipment && e.equipment !== 'none');
    const gearPrefix = hasGearToday && ownedEq.length === 1 ? `${EQUIPMENT_MAP[ownedEq[0]]?.short}活用・` : '';
    const titleTemplates = {
      strength: [`${gearPrefix}${areaName}引き締め＆代謝スイッチ`, `${gearPrefix}${areaName}集中コア＆筋力アップ`],
      stretch: [`${areaName}ほぐし＆姿勢リセット`, `${areaName}柔軟性アップ＆疲労ケア`],
      hybrid: [`${gearPrefix}${areaName}筋トレ＋ストレッチMIX`, `${areaName}＆体幹コンディショニング`]
    };
    const title = titleTemplates[type][(weekNumber + idx) % 2];

    return {
      dayIndex: idx,
      label,
      type,
      title,
      estMinutes: mins,
      exercises: chosen.map((ex) => {
        const sets = ex.kind === 'stretch' ? 1 : Math.min(3, Math.max(1, (ex.sets || 2) + (mins >= 15 ? setBonus : 0) - (mins <= 5 ? 1 : 0)));
        return {
          exerciseId: ex.id,
          sets,
          durationSec: Math.round(ex.durationSec * durationScale),
          restSec: ex.restSec || 12,
          reps: ex.reps,
          note: ex.equipment && ex.equipment !== 'none' ? `${EQUIPMENT_MAP[ex.equipment]?.short}を活用してフォーム重視で！` : ''
        };
      })
    };
  });

  const primaryName = AREA_MAP[primary]?.name || '全身';
  const themes = [
    `${primaryName}の土台づくり＆ほぐし週`,
    `${primaryName}へ効かせるフォーム定着週`,
    `${primaryName}引き締め＆柔軟性アップ週`,
    `疲れにくい体へ！${primaryName}仕上げ週`
  ];
  const loadMsg =
    loadAdj === 'harder'
      ? '先週の手応えを踏まえ、少しだけ刺激をレベルアップさせました！'
      : loadAdj === 'easier'
      ? '無理なく続けられるよう、呼吸とストレッチ重視の軽め設計に調整しました。'
      : '40代の体に負担をかけず、筋トレとストレッチをバランスよく組んでいます。';

  const jointNames = (profile.jointCare || []).filter((j) => j !== 'none');
  const jointNote = jointNames.length ? '気になる関節に負担がかかる種目は自動で除外済みです。' : '';
  const gearSummary = ownedEq.length || (profile.customEquipment || '').trim()
    ? `お持ちの【${formatEquipmentSummary(profile)}】をしっかり活かせるメニューを組み込みました！`
    : '';

  return {
    weekNumber,
    startDate: getMondayStr(),
    source: '内蔵スマートAI',
    theme: themes[(weekNumber - 1) % themes.length],
    coachSummary: `${profile.nickname || 'あなた'}さんの最優先「${primaryName}」を中心に、1回${mins}分・週${targetDays}日ペースで組みました。${gearSummary}${loadMsg}${jointNote}`,
    days
  };
}

function pickUnique(pool, count, seed) {
  const seen = new Set();
  const unique = [];
  for (const ex of pool) {
    if (!seen.has(ex.id)) {
      seen.add(ex.id);
      unique.push(ex);
    }
  }
  if (!unique.length) return [];
  const rotated = unique.slice(seed % unique.length).concat(unique.slice(0, seed % unique.length));
  return rotated.slice(0, Math.min(count, rotated.length));
}

// ==================== 公開API関数 ====================

/**
 * 週次メニュー生成（初回＆翌週更新）
 */
export async function generateWeeklyPlan(state, { weekNumber = 1, review = null } = {}) {
  const { profile, settings } = state;

  if (settings.aiMode === 'builtin') {
    return generateBuiltinWeekPlan(profile, weekNumber, review);
  }

  const focusNames = (profile.focusAreas || []).map((id) => AREA_MAP[id]?.name || id).join('、');
  const primaryName = AREA_MAP[profile.primaryArea]?.name || focusNames;
  const joints = (profile.jointCare || []).filter((j) => j !== 'none').join(', ') || 'なし';
  const catalogText = buildCatalogPromptList(profile);

  const reviewText = review
    ? `\n【先週の振り返り】\n- 達成日数: ${review.doneCount}日 / 目標${profile.daysPerWeek}日\n- 負荷希望: ${review.loadPref}\n- ユーザーからのリクエスト: ${review.request || '特になし'}`
    : '\n【初回プラン】無理なく始められて成功体験を積める第1週のプランにしてください。';

  const prompt = `以下の40代男性ユーザー向けに、第${weekNumber}週の7日間（月0〜日6）の筋トレ＆ストレッチ計画をJSONで作成してください。

【ユーザー条件】
- ニックネーム: ${profile.nickname || 'ユーザー'}（年代: ${profile.ageGroup}）
- 気になる部位: ${focusNames}（最優先: ${primaryName}）
- 運動レベル: ${profile.fitnessLevel}
- 1回の目安時間: 約${profile.minutesPerDay}分
- 週の目標アクティブ日数: 週${profile.daysPerWeek}日（それ以外の曜日はtype="recovery"で軽いストレッチ2種目程度に）
- 所持トレーニング道具: ${formatEquipmentSummary(profile)}
- 配慮すべき関節: ${joints}${reviewText}

【必ず以下の種目カタログIDのみから exerciseId を選んでください】
${catalogText}

【作成ルール】
- 1日あたり ${profile.minutesPerDay <= 5 ? '2〜3' : profile.minutesPerDay <= 10 ? '3〜4' : '4〜5'} 種目。
- ユーザーが所持道具を登録している場合、[道具:...]付きの種目を週全体で積極的に組み込み、その他の自由入力道具があればnoteで活用アドバイスも触れてください。
- 筋トレとストレッチを40代向けにバランスよく組み合わせ、noteにはその人への短いコツ（25文字以内）を入れてください。`;

  try {
    if (settings.aiMode === 'gas') {
      if (!settings.gasUrl) throw new Error('GAS URLが設定されていません');
      const raw = await callGasProxy({
        gasUrl: settings.gasUrl,
        passcode: settings.passcode,
        model: settings.model,
        action: 'weekly_plan',
        payload: { prompt, schema: WEEKLY_PLAN_SCHEMA }
      });
      return normalizeWeekPlan(raw, profile, weekNumber, 'Gemini AI (GAS)');
    }

    if (settings.aiMode === 'direct') {
      if (!settings.apiKey) throw new Error('Gemini APIキーが設定されていません');
      const raw = await callGeminiDirect({
        apiKey: settings.apiKey,
        model: settings.model,
        input: prompt,
        responseSchema: WEEKLY_PLAN_SCHEMA
      });
      return normalizeWeekPlan(raw, profile, weekNumber, `Gemini AI (${settings.model})`);
    }
  } catch (err) {
    console.warn('AI週次プラン生成フォールバック:', err);
    const fallback = generateBuiltinWeekPlan(profile, weekNumber, review);
    fallback.source = '内蔵AI（接続エラー時代替）';
    fallback._error = err.message;
    return fallback;
  }

  return generateBuiltinWeekPlan(profile, weekNumber, review);
}

/**
 * トレーニング完了後のAIトレーナー声かけ生成
 */
export async function generateWorkoutFeedback(state, { title, durationMin, feeling, note, streak }) {
  const { profile, settings } = state;
  const feelingMap = {
    easy: '余裕だった',
    just_right: 'ちょうどいい負荷だった',
    hard: 'きつかった',
    pain: '少し違和感・痛みがあった'
  };
  const feelingJa = feelingMap[feeling] || 'ちょうどいい';

  const builtinFeedback = () => {
    const nick = profile.nickname ? `${profile.nickname}さん、` : '';
    const streakText = streak >= 3 ? `${streak}日連続の積み上げ、本当にお見事です！` : '今日の一歩が確実に1ヶ月後の体を変えます。';
    if (feeling === 'pain') {
      return `${nick}違和感に気づいて報告してくれたのが一番のファインプレーです！40代の体づくりは「痛みを我慢しない」が鉄則。今夜は湯船で温めて、明日はリカバリーストレッチだけに切り替えましょう。`;
    }
    if (feeling === 'hard') {
      return `${nick}「${title}」を最後までやり切りましたね！きつく感じたのは筋肉にしっかりスイッチが入った証拠。今夜は水分とタンパク質を少し意識して、ゆっくり体を回復させましょう。`;
    }
    if (feeling === 'easy') {
      return `${nick}余裕をもってクリアできましたね！${streakText} フォームが安定してきている証拠なので、来週メニューを作るときに少しレベルアップしても良さそうです💪`;
    }
    return `${nick}「${title}」（約${durationMin}分）お疲れさまでした！ちょうどいい刺激で終えられたのが理想です。${streakText}`;
  };

  if (settings.aiMode === 'builtin') return builtinFeedback();

  const prompt = `${profile.nickname || 'ユーザー'}さん（${profile.ageGroup}）が今日のメニュー「${title}」（約${durationMin}分）を完了しました。
- 体感: ${feelingJa}
- ひとことメモ: ${note || 'なし'}
- 現在の連続継続日数: ${streak}日
40代男性の頼れる相棒コーチとして、温かく具体的で前向きなフィードバックを90〜130文字の日本語で返してください。違和感がある場合は無理しないアドバイスを最優先にしてください。`;

  try {
    if (settings.aiMode === 'gas' && settings.gasUrl) {
      const data = await callGasProxy({
        gasUrl: settings.gasUrl,
        passcode: settings.passcode,
        model: settings.model,
        action: 'feedback',
        payload: { prompt }
      });
      return typeof data === 'string' ? data : data?.text || builtinFeedback();
    }
    if (settings.aiMode === 'direct' && settings.apiKey) {
      return await callGeminiDirect({
        apiKey: settings.apiKey,
        model: settings.model,
        input: prompt
      });
    }
  } catch (err) {
    console.warn('AIフィードバック代替:', err);
  }
  return builtinFeedback();
}

/**
 * AIコーチひとこと相談（運動 × 食事 トータル連携版）
 */
export async function askCoachQuestion(state, userMessage) {
  const { profile, settings } = state;
  const todayStr = getTodayStr();
  const mealTotals = getMealTotalsByDate(state.mealLogs, todayStr);
  const targets = calculateNutritionTargets(state);
  const remCal = targets.calories - mealTotals.calories;
  const remP = targets.protein - mealTotals.protein;
  const todayPlan = state.currentWeek?.days?.[getTodayDayIndex()];
  const doneToday = (state.workoutLogs || []).some((l) => l.date === todayStr);

  const builtinReply = (msg) => {
    if (msg.includes('夕飯') || msg.includes('夜ご飯') || msg.includes('コンビニ') || msg.includes('何食べ') || msg.includes('食事')) {
      return `今日のここまでの摂取は ${mealTotals.calories}kcal（タンパク質 ${mealTotals.protein}g）で、残り目安は約${Math.max(0, remCal)}kcal・タンパク質あと${Math.max(0, remP)}g です！${doneToday ? '今日はすでに運動クリア済みなので、' : 'これから動く分も考えて、'}「鶏むね・焼き魚・刺身・豆腐・具だくさん味噌汁」を中心にすると体脂肪が落ちやすくなります。「🍽 食事」タブのAI献立提案も試してみてください！`;
    }
    if (msg.includes('タンパク質') || msg.includes('プロテイン')) {
      return `40代の体づくりでは1日 ${targets.protein}g くらいのタンパク質が理想です（今日は現在 ${mealTotals.protein}g）。食事だけで足りない分は「サラダチキン（24g）」「プロテイン1杯（22g）」「ゆで卵2個（13g）」「サバ缶半分（17g）」をパズルみたいに足すとストレスゼロで達成できますよ💪`;
    }
    if (msg.includes('懸垂') || msg.includes('ぶら下が')) {
      return '懸垂バーをお持ちなのは最強のアドバンテージです🔥 まずは「デッドハング（20秒ぶら下がり）」で背骨と肩をほぐし、「肩甲骨プルアップ」→「ネガティブ懸垂（上から3秒かけて下ろす）」の順に進めると、40代でも肩を痛めずグングン回数と背中の厚みが増えますよ！';
    }
    if (msg.includes('腰')) {
      return '腰が張っている日は、腹筋やスクワットはお休みしてOKです！仰向けの「ドローイン呼吸」や「仰向けツイスト」「4の字お尻ストレッチ」など、お尻と股関節をゆるめるだけで腰の張りがスッと軽くなりますよ。';
    }
    if (msg.includes('5分') || msg.includes('時間') || msg.includes('疲')) {
      return '忙しい日・疲れた日はホーム画面の「🌿 今日は軽めにする」を使ってください！3〜5分の深呼吸と肩甲骨はがしだけでも、血流が上がって睡眠の質がグッと変わります。ゼロにしないのが一番の勝ちパターンです。';
    }
    if (msg.includes('飲み会') || msg.includes('外食') || msg.includes('酒')) {
      return '40代は付き合いも大事ですよね！飲み会の日は「①最初の1杯のあと水を同量飲む ②枝豆・焼き鳥（塩）・刺身などタンパク質を先に食べる ③締めの炭水化物を控え、翌朝は汁物＋ゆで卵で軽く整える」の3つで十分リカバリーできます🍺';
    }
    if (msg.includes('お腹') || msg.includes('ぽっこり')) {
      return '40代のぽっこりお腹は「体脂肪（食事）」と「反り腰・体幹ゆるみ（運動）」のダブル対策が最短ルート！食事は1日目標カロリー（目安' + targets.calories + 'kcal）＋高タンパクを意識しつつ、ドローイン・スクワット・懸垂系を組み合わせると2〜3週間でベルト穴が変わってきますよ！';
    }
    return `ご相談ありがとうございます！${profile.nickname || 'あなた'}さんの今日の摂取は ${mealTotals.calories}/${targets.calories}kcal・運動は${doneToday ? '実施済み🎉' : `「${todayPlan?.title || 'コンディショニング'}」予定`}です。運動も食事も完璧を目指さず「今日できる一歩」を一緒に積み上げましょう💪`;
  };

  if (settings.aiMode === 'builtin') {
    return builtinReply(userMessage);
  }

  const focusNames = (profile.focusAreas || []).map((id) => AREA_MAP[id]?.name || id).join('、');
  const todayMealsText = mealTotals.meals.length
    ? mealTotals.meals.map((m) => `${MEAL_SLOT_MAP[m.slot]?.label || ''}:${m.title}(${m.calories}kcal/P${m.protein}g)`).join(' / ')
    : 'まだ未記録';

  const prompt = `【ユーザー状況（運動×食事トータル）】
- ユーザー: ${profile.nickname || '40代男性'}（${profile.ageGroup}）、気になる部位「${focusNames}」、所持道具「${formatEquipmentSummary(profile)}」、配慮関節「${(profile.jointCare || []).join(', ')}」
- 食事方針: ${targets.goalLabel}（1日目標 ${targets.calories}kcal / P:${targets.protein}g F:${targets.fat}g C:${targets.carbs}g）${profile.dietNote ? ` / 食事メモ:${profile.dietNote}` : ''}
- 今日の運動: ${doneToday ? '実施済み' : '未実施'}（予定メニュー: ${todayPlan?.title || 'コンディショニング'}）
- 今日の食事: ${todayMealsText}（合計 ${mealTotals.calories}kcal / P${mealTotals.protein}g / 残り ${remCal}kcal・Pあと${remP}g）

【ユーザーからの相談】
「${userMessage}」

運動と食事の両方の視点から、40代男性の頼れるAI相棒コーチとして具体的ですぐ実践できるアドバイスを160〜240文字の自然な日本語で返答してください。`;

  try {
    if (settings.aiMode === 'gas' && settings.gasUrl) {
      const data = await callGasProxy({
        gasUrl: settings.gasUrl,
        passcode: settings.passcode,
        model: settings.model,
        action: 'chat',
        payload: { prompt }
      });
      return typeof data === 'string' ? data : data?.text || builtinReply(userMessage);
    }
    if (settings.aiMode === 'direct' && settings.apiKey) {
      return await callGeminiDirect({
        apiKey: settings.apiKey,
        model: settings.model,
        input: prompt
      });
    }
  } catch (err) {
    return `（AI接続エラー: ${err.message}）\n\n` + builtinReply(userMessage);
  }
  return builtinReply(userMessage);
}

// ==================== 食事写真＆テキスト AIカロリー解析 ====================
const MEAL_ANALYZE_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string', description: 'わかりやすい料理名（28文字以内）' },
    calories: { type: 'integer', description: '推定総カロリー(kcal)' },
    protein: { type: 'integer', description: '推定タンパク質(g)' },
    fat: { type: 'integer', description: '推定脂質(g)' },
    carbs: { type: 'integer', description: '推定炭水化物(g)' },
    items: {
      type: 'array',
      description: '写っている/含まれる主な食材と目安カロリー（最大5件）',
      items: { type: 'string' }
    },
    coachNote: { type: 'string', description: '40代男性向けの温かい栄養評価と次の食事での調整ワンポイント（80〜120文字）' }
  },
  required: ['title', 'calories', 'protein', 'fat', 'carbs', 'items', 'coachNote']
};

export async function analyzeMealWithAI(state, { imageBase64 = '', mimeType = 'image/jpeg', description = '', slot = 'lunch' }) {
  const { settings, profile } = state;
  const targets = calculateNutritionTargets(state);

  if (settings.aiMode === 'builtin') {
    return estimateMealBuiltin(description, Boolean(imageBase64));
  }

  const slotLabel = MEAL_SLOT_MAP[slot]?.label || '食事';
  const prompt = `この${slotLabel}${imageBase64 ? 'の写真' : 'の内容'}から、料理名・推定カロリー(kcal)・PFC(タンパク質/脂質/炭水化物 g)・主な食材内訳・40代男性への栄養アドバイスをJSONで出力してください。
${description ? `【ユーザー補足メモ】${description}` : ''}
【ユーザーの食事方針】${targets.goalLabel}（1日目標 ${targets.calories}kcal / タンパク質 ${targets.protein}g）${profile.dietNote ? ` / 嗜好・制約:${profile.dietNote}` : ''}
※日本の一般的な1人前サイズを基準に、極端に過小/過大にならず実用的な推定値にしてください。`;

  try {
    if (settings.aiMode === 'gas') {
      if (!settings.gasUrl) throw new Error('GAS URLが未設定です');
      const raw = await callGasProxy({
        gasUrl: settings.gasUrl,
        passcode: settings.passcode,
        model: settings.model,
        action: 'meal_analyze',
        payload: { prompt, imageBase64, mimeType, schema: MEAL_ANALYZE_SCHEMA }
      });
      return normalizeMealAnalysis(raw, imageBase64 ? 'Gemini写真解析 (GAS)' : 'Gemini AI (GAS)');
    }
    if (settings.aiMode === 'direct') {
      if (!settings.apiKey) throw new Error('Gemini APIキーが未設定です');
      const inputPayload = imageBase64
        ? [
            { type: 'text', text: prompt },
            { type: 'image', data: imageBase64, mime_type: mimeType }
          ]
        : prompt;
      const raw = await callGeminiDirect({
        apiKey: settings.apiKey,
        model: settings.model,
        input: inputPayload,
        responseSchema: MEAL_ANALYZE_SCHEMA
      });
      return normalizeMealAnalysis(raw, imageBase64 ? `Gemini写真解析 (${settings.model})` : `Gemini AI (${settings.model})`);
    }
  } catch (err) {
    console.warn('食事AI解析フォールバック:', err);
    const fb = estimateMealBuiltin(description, Boolean(imageBase64));
    fb.source = '内蔵AI（接続エラー時代替）';
    fb._error = err.message;
    return fb;
  }

  return estimateMealBuiltin(description, Boolean(imageBase64));
}

function normalizeMealAnalysis(raw, source) {
  return {
    title: String(raw?.title || '食事記録').slice(0, 40),
    calories: Math.max(0, Math.min(3500, Math.round(Number(raw?.calories) || 500))),
    protein: Math.max(0, Math.min(200, Math.round(Number(raw?.protein) || 20))),
    fat: Math.max(0, Math.min(200, Math.round(Number(raw?.fat) || 15))),
    carbs: Math.max(0, Math.min(400, Math.round(Number(raw?.carbs) || 60))),
    items: Array.isArray(raw?.items) ? raw.items.slice(0, 6).map(String) : [],
    coachNote: String(raw?.coachNote || '記録お疲れさまです！この調子で見える化を続けましょう。'),
    source
  };
}

// ==================== 運動×残りカロリー連動 AI食事提案 ====================
const MEAL_SUGGEST_SCHEMA = {
  type: 'object',
  properties: {
    summary: { type: 'string', description: '今日の運動と残りカロリーを踏まえた食事戦略まとめ（80〜130文字）' },
    options: {
      type: 'array',
      description: '具体的な食事メニュー提案3パターン',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string', description: '具体的なメニュー名' },
          calories: { type: 'integer' },
          protein: { type: 'integer' },
          fat: { type: 'integer' },
          carbs: { type: 'integer' },
          reason: { type: 'string', description: '40代男性に効く理由とちょっとした工夫（55〜90文字）' }
        },
        required: ['name', 'calories', 'protein', 'fat', 'carbs', 'reason']
      }
    }
  },
  required: ['summary', 'options']
};

export async function suggestMealsWithAI(state, { situation = 'convenience', extraRequest = '' }) {
  const { settings, profile } = state;
  const todayStr = getTodayStr();
  const mealTotals = getMealTotalsByDate(state.mealLogs, todayStr);
  const targets = calculateNutritionTargets(state);
  const remainingCal = Math.max(0, targets.calories - mealTotals.calories);
  const remainingProtein = Math.max(0, targets.protein - mealTotals.protein);
  const todayPlan = state.currentWeek?.days?.[getTodayDayIndex()];
  const todayWorkoutType = todayPlan?.type || 'hybrid';

  if (settings.aiMode === 'builtin') {
    return suggestMealsBuiltin(state, { situation, remainingCal, remainingProtein, todayWorkoutType });
  }

  const sitLabel = MEAL_SITUATIONS.find((s) => s.id === situation)?.label || situation;
  const focusNames = (profile.focusAreas || []).map((id) => AREA_MAP[id]?.name || id).join('、');

  const prompt = `40代男性の「次の1食」として、状況「${sitLabel}」ですぐ用意できる具体的な食事メニューを3パターンJSONで提案してください。

【ユーザーの現在の状態】
- 気になる部位: ${focusNames}
- 食事方針: ${targets.goalLabel}（1日目標 ${targets.calories}kcal / タンパク質 ${targets.protein}g）${profile.dietNote ? ` / 食事の好み・制限: ${profile.dietNote}` : ''}
- 今日の運動メニュー: 「${todayPlan?.title || 'コンディショニング'}」（種別: ${todayWorkoutType}）
- 今日の摂取済み: ${mealTotals.calories}kcal / P:${mealTotals.protein}g F:${mealTotals.fat}g C:${mealTotals.carbs}g
- 今日の残り目安: 約${remainingCal}kcal / タンパク質あと${remainingProtein}g
- 追加リクエスト: ${extraRequest || '特になし'}

【提案ルール】
- 日本のコンビニ・スーパー・定食屋・家庭でリアルに手に入る具体的メニュー名にしてください。
- 残りカロリーに無理なく収まり、40代の筋肉維持と体脂肪ケアに効く高タンパク設計を優先してください。`;

  try {
    if (settings.aiMode === 'gas') {
      if (!settings.gasUrl) throw new Error('GAS URLが未設定です');
      const raw = await callGasProxy({
        gasUrl: settings.gasUrl,
        passcode: settings.passcode,
        model: settings.model,
        action: 'meal_suggest',
        payload: { prompt, schema: MEAL_SUGGEST_SCHEMA }
      });
      return {
        situation,
        summary: raw?.summary || '',
        options: Array.isArray(raw?.options) ? raw.options.slice(0, 3) : [],
        source: 'Gemini AI (GAS)'
      };
    }
    if (settings.aiMode === 'direct') {
      if (!settings.apiKey) throw new Error('Gemini APIキーが未設定です');
      const raw = await callGeminiDirect({
        apiKey: settings.apiKey,
        model: settings.model,
        input: prompt,
        responseSchema: MEAL_SUGGEST_SCHEMA
      });
      return {
        situation,
        summary: raw?.summary || '',
        options: Array.isArray(raw?.options) ? raw.options.slice(0, 3) : [],
        source: `Gemini AI (${settings.model})`
      };
    }
  } catch (err) {
    console.warn('食事提案フォールバック:', err);
    const fb = suggestMealsBuiltin(state, { situation, remainingCal, remainingProtein, todayWorkoutType });
    fb.source = '内蔵AI（接続エラー時代替）';
    fb._error = err.message;
    return fb;
  }

  return suggestMealsBuiltin(state, { situation, remainingCal, remainingProtein, todayWorkoutType });
}

/**
 * 接続テスト
 */
export async function testAIConnection(settings) {
  if (settings.aiMode === 'builtin') {
    return { ok: true, message: '内蔵スマートAIは正常に動作中です（オフライン利用OK）' };
  }
  if (settings.aiMode === 'gas') {
    if (!settings.gasUrl) return { ok: false, message: 'GAS ウェブアプリURLを入力してください' };
    try {
      const data = await callGasProxy({
        gasUrl: settings.gasUrl,
        passcode: settings.passcode,
        model: settings.model,
        action: 'ping',
        payload: {}
      });
      return { ok: true, message: `GAS接続OK！（モデル: ${data?.model || settings.model}）` };
    } catch (e) {
      return { ok: false, message: e.message };
    }
  }
  if (settings.aiMode === 'direct') {
    if (!settings.apiKey) return { ok: false, message: 'Gemini APIキーを入力してください' };
    try {
      const text = await callGeminiDirect({
        apiKey: settings.apiKey,
        model: settings.model,
        input: '「接続OK」とだけ短く返答してください。'
      });
      return { ok: true, message: `Gemini API接続OK！（応答: ${text.slice(0, 24)}）` };
    } catch (e) {
      return { ok: false, message: e.message };
    }
  }
  return { ok: false, message: '不明な接続モードです' };
}

/**
 * 今日の軽めリカバリーメニューを即時生成
 */
export function buildLightRecoveryDay(profile, dayIndex) {
  const safe = getSafeExercises(profile);
  const stretches = safe.filter((e) => e.kind === 'stretch');
  const picked = stretches.slice(0, 3);
  return {
    dayIndex,
    label: DAY_LABELS[dayIndex] || '今日',
    type: 'recovery',
    title: '今日の軽めリカバリー（5分ケア）',
    estMinutes: 5,
    exercises: picked.map((ex) => ({
      exerciseId: ex.id,
      sets: 1,
      durationSec: 30,
      restSec: 8,
      reps: ex.reps,
      note: 'お疲れの日はこれだけで100点満点！'
    }))
  };
}
