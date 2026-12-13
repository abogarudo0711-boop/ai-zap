// ローカルストレージ永続化（プライバシー完全保護：スマホ内完結）・日付/統計ヘルパー・JSONバックアップ

export const STORAGE_KEY = 'aizap_state_v1';

export function getTodayStr(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getMondayStr(date = new Date()) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = d.getDay(); // 0=Sun..6=Sat
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return getTodayStr(d);
}

export function getTodayDayIndex(date = new Date()) {
  const day = date.getDay();
  return day === 0 ? 6 : day - 1; // 0=月 .. 6=日
}

export function formatJPDate(dateStr) {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const w = ['日', '月', '火', '水', '木', '金', '土'][dt.getDay()];
  return `${m}/${d}（${w}）`;
}

export function createDefaultState() {
  return {
    version: 1,
    onboarded: false,
    profile: {
      nickname: '',
      ageGroup: '40-44',
      focusAreas: ['belly', 'shoulder'],
      primaryArea: 'belly',
      fitnessLevel: 'beginner',
      minutesPerDay: 10,
      daysPerWeek: 4,
      jointCare: ['none'],
      equipment: ['none'],
      customEquipment: '',
      dietGoal: 'lean', // 'lean' | 'cut' | 'bulk' | 'maintain'
      calorieTarget: null,
      proteinTarget: null,
      dietNote: '',
      targetWeight: null,
      targetWaist: null
    },
    settings: {
      aiMode: 'builtin', // 'builtin' | 'gas' | 'direct'
      gasUrl: '',
      passcode: '',
      apiKey: '',
      model: 'gemini-4-hydrogen',
      soundEnabled: true
    },
    currentWeek: null,
    weekHistory: [],
    workoutLogs: [],
    bodyLogs: [],
    mealLogs: [],
    lastMealSuggestions: null,
    coachChats: []
  };
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    const parsed = JSON.parse(raw);
    const def = createDefaultState();
    return {
      ...def,
      ...parsed,
      profile: { ...def.profile, ...(parsed.profile || {}) },
      settings: { ...def.settings, ...(parsed.settings || {}) },
      workoutLogs: Array.isArray(parsed.workoutLogs) ? parsed.workoutLogs : [],
      bodyLogs: Array.isArray(parsed.bodyLogs) ? parsed.bodyLogs : [],
      mealLogs: Array.isArray(parsed.mealLogs) ? parsed.mealLogs : [],
      weekHistory: Array.isArray(parsed.weekHistory) ? parsed.weekHistory : [],
      coachChats: Array.isArray(parsed.coachChats) ? parsed.coachChats : []
    };
  } catch (e) {
    console.error('Failed to load state:', e);
    return createDefaultState();
  }
}

export function saveState(state) {
  try {
    // localStorage容量圧迫を防ぐため、写真サムネは最新25件のみ保持（古い記録の数値・コメントはそのまま残す）
    if (Array.isArray(state.mealLogs) && state.mealLogs.length > 25) {
      state.mealLogs.forEach((m, idx) => {
        if (idx >= 25 && m.thumbDataUrl) delete m.thumbDataUrl;
      });
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    console.error('Failed to save state:', e);
  }
}

export function addMealLog(state, entry) {
  const now = new Date();
  const timeStr = entry.time || `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const log = {
    id: `meal_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    date: entry.date || getTodayStr(),
    time: timeStr,
    slot: entry.slot || guessMealSlot(now.getHours()),
    title: String(entry.title || '食事記録').trim(),
    calories: Math.max(0, Math.round(Number(entry.calories) || 0)),
    protein: Math.max(0, Math.round(Number(entry.protein) || 0)),
    fat: Math.max(0, Math.round(Number(entry.fat) || 0)),
    carbs: Math.max(0, Math.round(Number(entry.carbs) || 0)),
    items: Array.isArray(entry.items) ? entry.items : [],
    coachNote: entry.coachNote || '',
    thumbDataUrl: entry.thumbDataUrl || null,
    source: entry.source || '手入力'
  };
  state.mealLogs.unshift(log);
  state.mealLogs.sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
  return log;
}

export function deleteMealLog(state, mealId) {
  state.mealLogs = (state.mealLogs || []).filter((m) => m.id !== mealId);
}

export function guessMealSlot(hour = new Date().getHours()) {
  if (hour >= 5 && hour < 10) return 'breakfast';
  if (hour >= 10 && hour < 15) return 'lunch';
  if (hour >= 17 || hour < 4) return 'dinner';
  return 'snack';
}

export function getMealTotalsByDate(mealLogs, dateStr = getTodayStr()) {
  const list = (mealLogs || []).filter((m) => m.date === dateStr);
  return list.reduce(
    (acc, m) => {
      acc.calories += Number(m.calories) || 0;
      acc.protein += Number(m.protein) || 0;
      acc.fat += Number(m.fat) || 0;
      acc.carbs += Number(m.carbs) || 0;
      acc.count += 1;
      return acc;
    },
    { calories: 0, protein: 0, fat: 0, carbs: 0, count: 0, meals: list }
  );
}

export function resetState() {
  localStorage.removeItem(STORAGE_KEY);
  return createDefaultState();
}

export function calcStreak(workoutLogs) {
  if (!workoutLogs.length) return 0;
  const doneDates = new Set(workoutLogs.map((l) => l.date));
  const today = new Date();
  let cur = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (!doneDates.has(getTodayStr(cur))) {
    cur.setDate(cur.getDate() - 1);
    if (!doneDates.has(getTodayStr(cur))) return 0;
  }
  let streak = 0;
  while (doneDates.has(getTodayStr(cur))) {
    streak += 1;
    cur.setDate(cur.getDate() - 1);
  }
  return streak;
}

export function getThisWeekDoneDates(state) {
  const monday = getMondayStr();
  const set = new Set();
  for (const log of state.workoutLogs) {
    if (log.date >= monday) {
      set.add(log.date);
    }
  }
  return set;
}

export function getThisWeekDoneDayIndices(state) {
  const monday = getMondayStr();
  const set = new Set();
  for (const log of state.workoutLogs) {
    if (log.date >= monday) {
      if (typeof log.dayIndex === 'number') {
        set.add(log.dayIndex);
      } else {
        const [y, m, d] = log.date.split('-').map(Number);
        set.add(getTodayDayIndex(new Date(y, m - 1, d)));
      }
    }
  }
  return set;
}

export function upsertBodyLog(state, { date = getTodayStr(), weight, waist }) {
  const wVal = weight !== '' && weight != null && !Number.isNaN(Number(weight)) ? Number(weight) : null;
  const waVal = waist !== '' && waist != null && !Number.isNaN(Number(waist)) ? Number(waist) : null;
  if (wVal === null && waVal === null) return false;

  const idx = state.bodyLogs.findIndex((b) => b.date === date);
  if (idx >= 0) {
    if (wVal !== null) state.bodyLogs[idx].weight = wVal;
    if (waVal !== null) state.bodyLogs[idx].waist = waVal;
  } else {
    state.bodyLogs.push({ date, weight: wVal, waist: waVal });
  }
  state.bodyLogs.sort((a, b) => a.date.localeCompare(b.date));
  return true;
}

export function exportBackupJSON(state) {
  // セキュリティ配慮：APIキー・合言葉は明示的に除外せずバックアップするが、ユーザーが確認しやすいファイル名で保存
  const payload = {
    app: 'AI-ZAP',
    exportedAt: new Date().toISOString(),
    data: state
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `aizap-backup-${getTodayStr()}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function parseBackupJSON(text) {
  const parsed = JSON.parse(text);
  const data = parsed && parsed.data ? parsed.data : parsed;
  if (!data || !data.profile || !Array.isArray(data.workoutLogs)) {
    throw new Error('AIザップのバックアップ形式ではありません');
  }
  return data;
}

// グラフやカレンダーをすぐ確認できる2週間分のリアルなサンプルデータ投入
export function seedSampleHistory(state) {
  const today = new Date();
  const latestW = state.bodyLogs.length && state.bodyLogs[state.bodyLogs.length - 1].weight
    ? state.bodyLogs[state.bodyLogs.length - 1].weight
    : 75.0;
  const latestWa = state.bodyLogs.length && state.bodyLogs[state.bodyLogs.length - 1].waist
    ? state.bodyLogs[state.bodyLogs.length - 1].waist
    : 86.5;
  const baseWeight = latestW + 1.3;
  const baseWaist = latestWa + 1.8;
  const areas = state.profile.focusAreas.length ? state.profile.focusAreas : ['belly', 'shoulder'];
  const sampleTitles = [
    'お腹引き締め＆体幹スイッチ',
    '肩甲骨リセット＆姿勢ケア',
    '股関節ほぐし＆代謝アップ',
    '全身リカバリー＆深呼吸'
  ];
  const sampleFeedbacks = [
    'ナイス継続です！呼吸を意識できた日はインナーマッスルへの効きが段違いですよ。',
    '仕事終わりにしっかり体をほぐせて最高です。今夜はぐっすり眠れそうですね！',
    '無理のないペースで素晴らしい！40代の体づくりはこの積み重ねが一番効きます。'
  ];

  const existingWorkoutDates = new Set(state.workoutLogs.map((l) => l.date));
  const offsets = [13, 12, 10, 9, 7, 6, 4, 3, 2, 1];

  offsets.forEach((daysAgo, i) => {
    const dt = new Date(today.getFullYear(), today.getMonth(), today.getDate() - daysAgo);
    const dStr = getTodayStr(dt);
    if (!existingWorkoutDates.has(dStr)) {
      state.workoutLogs.push({
        id: `sample_${dStr}`,
        date: dStr,
        weekNumber: state.currentWeek ? state.currentWeek.weekNumber : 1,
        dayIndex: getTodayDayIndex(dt),
        title: sampleTitles[i % sampleTitles.length],
        durationMin: state.profile.minutesPerDay || 10,
        feeling: i % 4 === 0 ? 'easy' : 'just_right',
        areas: [areas[i % areas.length], areas[(i + 1) % areas.length]].filter((v, idx, arr) => arr.indexOf(v) === idx),
        exerciseCount: 4,
        coachFeedback: sampleFeedbacks[i % sampleFeedbacks.length]
      });
    }
    const progress = (14 - daysAgo) / 14;
    const wobble = Math.sin(i * 1.4) * 0.25;
    const w = Number((baseWeight - progress * 1.3 + wobble).toFixed(1));
    const wa = Number((baseWaist - progress * 1.8 + wobble * 0.6).toFixed(1));
    upsertBodyLog(state, { date: dStr, weight: w, waist: wa });
  });

  // 直近7日間のサンプル食事ログも投入（カロリーグラフ検証用）
  const existingMealDates = new Set((state.mealLogs || []).map((m) => m.date));
  const sampleDays = [
    { off: 6, meals: [['オートミール＆ゆで卵2個', 'breakfast', '07:45', 360, 22, 11, 42], ['焼き魚定食（玄米）', 'lunch', '12:20', 640, 36, 15, 84], ['鶏むねソテー＆味噌汁・冷奴', 'dinner', '19:40', 610, 48, 16, 52]] },
    { off: 5, meals: [['プロテイン＆バナナ', 'breakfast', '08:00', 240, 24, 3, 30], ['コンビニ・サラダチキン＆鮭おにぎり2個', 'lunch', '12:30', 510, 34, 8, 76], ['居酒屋（刺身・焼鳥塩・枝豆・ハイボール2杯）', 'dinner', '20:10', 890, 52, 26, 48]] },
    { off: 4, meals: [['納豆ご飯＆味噌汁', 'breakfast', '07:50', 410, 18, 9, 64], ['そば＆鶏天1個', 'lunch', '12:15', 560, 24, 14, 82], ['サバ塩焼き＆ブロッコリー・豆腐サラダ', 'dinner', '19:30', 590, 42, 24, 36]] },
    { off: 3, meals: [['ギリシャヨーグルト＆プロテイン', 'breakfast', '08:10', 280, 32, 4, 24], ['牛丼並（つゆ抜き）＆生卵・味噌汁', 'lunch', '12:40', 760, 28, 26, 98], ['豚しゃぶサラダ＆ご飯小', 'dinner', '19:50', 640, 38, 22, 62]] },
    { off: 2, meals: [['全粒粉トースト＆目玉焼き2個', 'breakfast', '07:40', 420, 21, 16, 44], ['大戸屋風・しまほっけ定食', 'lunch', '12:25', 670, 41, 20, 78], ['鶏鍋（野菜たっぷり）＆雑炊少し', 'dinner', '19:20', 580, 44, 14, 58]] },
    { off: 1, meals: [['プロテイン＆ゆで卵2個', 'breakfast', '07:55', 270, 35, 11, 8], ['コンビニ・グリルチキン弁当＆海藻サラダ', 'lunch', '12:30', 620, 39, 17, 74], ['赤身ステーキ150g＆サラダ・スープ', 'dinner', '19:45', 660, 46, 24, 42]] }
  ];
  sampleDays.forEach(({ off, meals }) => {
    const dt = new Date(today.getFullYear(), today.getMonth(), today.getDate() - off);
    const dStr = getTodayStr(dt);
    if (!existingMealDates.has(dStr)) {
      meals.forEach(([title, slot, time, calories, protein, fat, carbs]) => {
        addMealLog(state, {
          date: dStr,
          time,
          slot,
          title,
          calories,
          protein,
          fat,
          carbs,
          coachNote: '高タンパク＆40代に理想的なバランスです！',
          source: 'サンプル記録'
        });
      });
    }
  });

  state.workoutLogs.sort((a, b) => b.date.localeCompare(a.date));
}
