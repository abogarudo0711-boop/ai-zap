// AIザップ メインアプリケーションコントローラー
import {
  AREAS,
  AREA_MAP,
  JOINT_CARE_OPTIONS,
  EQUIPMENT_OPTIONS,
  EQUIPMENT_MAP,
  EXERCISE_MAP
} from './exercises.js';
import { renderExerciseThumbnail, renderMultiViewDiagram } from './diagrams.js';
import {
  MEAL_SLOT_MAP,
  QUICK_MEAL_PRESETS,
  calculateNutritionTargets,
  compressMealImage
} from './nutrition.js';
import {
  loadState,
  saveState,
  resetState,
  getTodayStr,
  getTodayDayIndex,
  formatJPDate,
  calcStreak,
  getThisWeekDoneDates,
  getThisWeekDoneDayIndices,
  upsertBodyLog,
  addMealLog,
  deleteMealLog,
  guessMealSlot,
  getMealTotalsByDate,
  exportBackupJSON,
  parseBackupJSON,
  seedSampleHistory
} from './storage.js';
import {
  generateWeeklyPlan,
  generateWorkoutFeedback,
  askCoachQuestion,
  analyzeMealWithAI,
  suggestMealsWithAI,
  testAIConnection,
  buildLightRecoveryDay
} from './ai.js';
import { renderCalendar, renderBodyChart, renderAreaBalance, renderCalorieChart } from './charts.js';
import { WorkoutTimer } from './timer.js';

let state = loadState();
let selectedDayIndex = getTodayDayIndex();
let activeChartMetric = 'weight';
let calYear = new Date().getFullYear();
let calMonth = new Date().getMonth();
let activeWorkoutMeta = null;
let selectedFeeling = 'just_right';

// 食事タブ一時状態
let mealViewDate = getTodayStr();
let selectedMealSlot = guessMealSlot();
let selectedMealSituation = 'convenience';
let pendingPhoto = null; // { aiBase64, mimeType, previewDataUrl, thumbDataUrl }
let pendingAnalysis = null;

// オンボーディング一時状態
let obStep = 1;
let obAreas = [...state.profile.focusAreas];
let obPrimary = state.profile.primaryArea || 'belly';
let obJoints = [...state.profile.jointCare];
let obEquipment = [...(state.profile.equipment || ['none'])];

const timer = new WorkoutTimer({
  onComplete: (meta) => {
    activeWorkoutMeta = meta;
    selectedFeeling = 'just_right';
    document.querySelectorAll('#wk-feeling-group .feeling-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.val === 'just_right');
    });
    document.getElementById('wk-note-input').value = '';
  },
  getSoundEnabled: () => state.settings.soundEnabled !== false,
  onToggleSound: () => {
    state.settings.soundEnabled = !state.settings.soundEnabled;
    saveState(state);
    timer.syncSoundIcon();
  }
});

// ==================== ユーティリティUI ====================
let toastTimer = null;
function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 2800);
}

function setLoading(visible, title = 'AIがメニューを組み立て中...', sub = 'あなたの気になる部位と体調に合わせて最適化しています') {
  const el = document.getElementById('loading-overlay');
  document.getElementById('loading-title').textContent = title;
  document.getElementById('loading-sub').textContent = sub;
  el.classList.toggle('hidden', !visible);
}

function getTypeLabel(type) {
  return { strength: '筋トレ', stretch: 'ストレッチ', hybrid: '筋トレ＋ほぐし', recovery: 'リカバリー' }[type] || 'メニュー';
}

function getFeelingBadge(feeling) {
  return { easy: '😊 余裕', just_right: '💪 ちょうどいい', hard: '🥵 きつい', pain: '⚠️ 違和感' }[feeling] || '💪 完了';
}

// ==================== 初期化 ====================
function applyInviteLinkParams() {
  try {
    const params = new URLSearchParams(window.location.search);
    const gasParam = (params.get('gas') || '').trim();
    if (gasParam && gasParam.startsWith('https://script.google.com/')) {
      state.settings.aiMode = 'gas';
      state.settings.gasUrl = gasParam;
      saveState(state);
      // アドレスバーからクエリを綺麗に消去
      const cleanUrl = `${window.location.origin}${window.location.pathname}`;
      window.history.replaceState({}, document.title, cleanUrl);
      return true;
    }
  } catch {
    // ignore URL parse errors
  }
  return false;
}

async function copyTextSafe(text) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.focus();
  ta.select();
  document.execCommand('copy');
  ta.remove();
}

function init() {
  const invited = applyInviteLinkParams();
  bindOnboardingEvents();
  bindNavigationEvents();
  bindHomeEvents();
  bindPlanEvents();
  bindMealEvents();
  bindProgressEvents();
  bindSettingsEvents();
  bindModalEvents();
  bindVitaliaEvents();
  registerServiceWorker();

  if (!state.onboarded || !state.currentWeek) {
    showOnboarding();
    if (invited) {
      showToast('招待リンクからAI接続先をセットしました！STEP 4で合言葉だけ入力してください🔒');
    }
  } else {
    showMainApp();
    if (invited) {
      showToast('招待リンクからGAS URLを自動設定しました！設定タブで合言葉を入力してください🔒');
    }
    const openParam = new URLSearchParams(window.location.search).get('open');
    if (openParam === 'vitalia') {
      openVitaliaApp();
    }
  }
}

function registerServiceWorker() {
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

// ==================== オンボーディング ====================
function showOnboarding() {
  document.getElementById('onboarding-view').classList.remove('hidden');
  document.getElementById('main-app').classList.add('hidden');
  obStep = 1;
  obAreas = state.profile.focusAreas?.length ? [...state.profile.focusAreas] : ['belly', 'shoulder'];
  obPrimary = state.profile.primaryArea || obAreas[0];
  obJoints = state.profile.jointCare?.length ? [...state.profile.jointCare] : ['none'];
  obEquipment = state.profile.equipment?.length ? [...state.profile.equipment] : ['none'];
  document.querySelectorAll('#ob-equipment-group .chip').forEach((c) => {
    c.classList.toggle('active', obEquipment.includes(c.dataset.val));
  });
  const customEqEl = document.getElementById('ob-custom-equipment');
  if (customEqEl) customEqEl.value = state.profile.customEquipment || '';

  // 招待リンク等でGAS設定済みの場合はSTEP 4へ自動反映
  const initAiMode = state.settings.aiMode || 'builtin';
  document.querySelectorAll('#ob-aimode-group .option-card').forEach((c) => {
    c.classList.toggle('active', c.dataset.val === initAiMode);
  });
  document.getElementById('ob-gas-fields').classList.toggle('hidden', initAiMode !== 'gas');
  document.getElementById('ob-direct-fields').classList.toggle('hidden', initAiMode !== 'direct');
  if (state.settings.gasUrl) {
    document.getElementById('ob-gas-url').value = state.settings.gasUrl;
  }

  renderOnboardingAreas();
  updateOnboardingStepUI();
}

function renderOnboardingAreas() {
  const grid = document.getElementById('ob-area-cards');
  grid.innerHTML = AREAS.map((a) => {
    const selected = obAreas.includes(a.id);
    const primary = obPrimary === a.id && selected;
    return `
      <div class="area-card ${selected ? 'selected' : ''} ${primary ? 'primary' : ''}" data-area="${a.id}" role="button" tabindex="0">
        <div class="area-head">
          <strong>${a.name}</strong>
          <button type="button" class="star-btn" data-star="${a.id}" title="最優先部位にする">${primary ? '★' : '☆'}</button>
        </div>
        <span>${a.desc}</span>
      </div>
    `;
  }).join('');

  // SVGボディマップ同期
  document.querySelectorAll('#ob-body-map .body-hotspot').forEach((g) => {
    const id = g.dataset.area;
    const selected = obAreas.includes(id);
    const primary = obPrimary === id && selected;
    g.classList.toggle('selected', selected);
    g.classList.toggle('primary', primary);
  });
}

function toggleObArea(areaId) {
  if (obAreas.includes(areaId)) {
    if (obAreas.length === 1) {
      showToast('気になる部位は1つ以上選んでください');
      return;
    }
    obAreas = obAreas.filter((a) => a !== areaId);
    if (obPrimary === areaId) obPrimary = obAreas[0];
  } else {
    obAreas.push(areaId);
  }
  renderOnboardingAreas();
}

function setObPrimary(areaId) {
  if (!obAreas.includes(areaId)) obAreas.push(areaId);
  obPrimary = areaId;
  renderOnboardingAreas();
}

function updateOnboardingStepUI() {
  document.querySelectorAll('.ob-step').forEach((el) => {
    el.classList.toggle('active', Number(el.dataset.step) === obStep);
  });
  document.querySelectorAll('#ob-step-dots .dot').forEach((d, idx) => {
    d.classList.toggle('active', idx + 1 === obStep);
    d.classList.toggle('done', idx + 1 < obStep);
  });
  document.getElementById('ob-step-label').textContent = `STEP ${obStep} / 4`;
  document.getElementById('ob-prev-btn').classList.toggle('hidden', obStep === 1);
  document.getElementById('ob-next-btn').textContent = obStep === 4 ? '⚡ AIザップを始める' : '次へ進む';
}

function bindOnboardingEvents() {
  // Chip single-select groups
  ['ob-age-group', 'ob-minutes-group', 'ob-days-group', 'ob-diet-group'].forEach((id) => {
    document.getElementById(id).addEventListener('click', (e) => {
      const btn = e.target.closest('.chip');
      if (!btn) return;
      document.querySelectorAll(`#${id} .chip`).forEach((c) => c.classList.remove('active'));
      btn.classList.add('active');
    });
  });

  // Level & AI mode option cards
  document.getElementById('ob-level-group').addEventListener('click', (e) => {
    const card = e.target.closest('.option-card');
    if (!card) return;
    document.querySelectorAll('#ob-level-group .option-card').forEach((c) => c.classList.remove('active'));
    card.classList.add('active');
  });

  document.getElementById('ob-aimode-group').addEventListener('click', (e) => {
    const card = e.target.closest('.option-card');
    if (!card) return;
    document.querySelectorAll('#ob-aimode-group .option-card').forEach((c) => c.classList.remove('active'));
    card.classList.add('active');
    const val = card.dataset.val;
    document.getElementById('ob-gas-fields').classList.toggle('hidden', val !== 'gas');
    document.getElementById('ob-direct-fields').classList.toggle('hidden', val !== 'direct');
  });

  // Equipment multi-select
  document.getElementById('ob-equipment-group').addEventListener('click', (e) => {
    const btn = e.target.closest('.chip');
    if (!btn) return;
    const val = btn.dataset.val;
    if (val === 'none') {
      obEquipment = ['none'];
    } else {
      obEquipment = obEquipment.filter((eq) => eq !== 'none');
      if (obEquipment.includes(val)) obEquipment = obEquipment.filter((eq) => eq !== val);
      else obEquipment.push(val);
      if (!obEquipment.length) obEquipment = ['none'];
    }
    document.querySelectorAll('#ob-equipment-group .chip').forEach((c) => {
      c.classList.toggle('active', obEquipment.includes(c.dataset.val));
    });
  });

  // Joint multi-select
  document.getElementById('ob-joint-group').addEventListener('click', (e) => {
    const btn = e.target.closest('.chip');
    if (!btn) return;
    const val = btn.dataset.val;
    if (val === 'none') {
      obJoints = ['none'];
    } else {
      obJoints = obJoints.filter((j) => j !== 'none');
      if (obJoints.includes(val)) obJoints = obJoints.filter((j) => j !== val);
      else obJoints.push(val);
      if (!obJoints.length) obJoints = ['none'];
    }
    document.querySelectorAll('#ob-joint-group .chip').forEach((c) => {
      c.classList.toggle('active', obJoints.includes(c.dataset.val));
    });
  });

  // Body map & area cards
  document.getElementById('ob-body-map').addEventListener('click', (e) => {
    const g = e.target.closest('.body-hotspot');
    if (g) toggleObArea(g.dataset.area);
  });

  document.getElementById('ob-area-cards').addEventListener('click', (e) => {
    const star = e.target.closest('.star-btn');
    if (star) {
      e.stopPropagation();
      setObPrimary(star.dataset.star);
      return;
    }
    const card = e.target.closest('.area-card');
    if (card) toggleObArea(card.dataset.area);
  });

  document.getElementById('ob-prev-btn').addEventListener('click', () => {
    if (obStep > 1) {
      obStep -= 1;
      updateOnboardingStepUI();
    }
  });

  document.getElementById('ob-next-btn').addEventListener('click', async () => {
    if (obStep < 4) {
      obStep += 1;
      updateOnboardingStepUI();
      return;
    }
    await completeOnboarding();
  });
}

async function completeOnboarding() {
  const nick = document.getElementById('ob-nickname').value.trim() || 'チャレンジャー';
  const ageGroup = document.querySelector('#ob-age-group .chip.active')?.dataset.val || '40-44';
  const weight = document.getElementById('ob-weight').value;
  const waist = document.getElementById('ob-waist').value;
  const fitnessLevel = document.querySelector('#ob-level-group .option-card.active')?.dataset.val || 'beginner';
  const minutesPerDay = Number(document.querySelector('#ob-minutes-group .chip.active')?.dataset.val || 10);
  const daysPerWeek = Number(document.querySelector('#ob-days-group .chip.active')?.dataset.val || 4);
  const dietGoal = document.querySelector('#ob-diet-group .chip.active')?.dataset.val || 'lean';
  const aiMode = document.querySelector('#ob-aimode-group .option-card.active')?.dataset.val || 'builtin';

  state.profile = {
    ...state.profile,
    nickname: nick,
    ageGroup,
    focusAreas: [...obAreas],
    primaryArea: obPrimary,
    fitnessLevel,
    minutesPerDay,
    daysPerWeek,
    dietGoal,
    jointCare: [...obJoints],
    equipment: [...obEquipment],
    customEquipment: (document.getElementById('ob-custom-equipment')?.value || '').trim()
  };
  state.settings = {
    ...state.settings,
    aiMode,
    gasUrl: document.getElementById('ob-gas-url').value.trim(),
    passcode: document.getElementById('ob-passcode').value.trim(),
    apiKey: document.getElementById('ob-api-key').value.trim()
  };
  upsertBodyLog(state, { weight, waist });

  setLoading(true, '第1週のAIメニューを作成中...', `${AREA_MAP[obPrimary]?.name || '気になる部位'}を中心に最適化しています`);
  try {
    state.currentWeek = await generateWeeklyPlan(state, { weekNumber: 1 });
    state.onboarded = true;
    saveState(state);
    if (state.currentWeek._error) {
      showToast(`AI接続に失敗したため内蔵AIで作成しました（${state.currentWeek._error}）`);
    } else {
      showToast('第1週プランが完成しました！');
    }
    showMainApp();
  } finally {
    setLoading(false);
  }
}

// ==================== メイン画面表示＆タブ切替 ====================
function showMainApp() {
  document.getElementById('onboarding-view').classList.add('hidden');
  document.getElementById('main-app').classList.remove('hidden');
  selectedDayIndex = getTodayDayIndex();
  renderAll();
}

function switchTab(tabName) {
  document.querySelectorAll('.tab-panel').forEach((p) => p.classList.toggle('active', p.id === `tab-${tabName}`));
  document.querySelectorAll('.bottom-nav .nav-item').forEach((b) => b.classList.toggle('active', b.dataset.tab === tabName));
  if (tabName === 'progress') renderProgressTab();
  if (tabName === 'settings') renderSettingsTab();
  if (tabName === 'plan') renderPlanTab();
  if (tabName === 'meal') renderMealTab();
  if (tabName === 'home') renderHomeTab();
  window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  document.documentElement.scrollTop = 0;
  document.body.scrollTop = 0;
}

function bindNavigationEvents() {
  document.querySelectorAll('.bottom-nav .nav-item').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });
  document.getElementById('header-ai-pill').addEventListener('click', () => switchTab('settings'));
}

function renderAll() {
  renderHeader();
  renderHomeTab();
  renderPlanTab();
  renderMealTab();
  renderProgressTab();
  renderSettingsTab();
}

function renderHeader() {
  const wk = state.currentWeek?.weekNumber || 1;
  document.getElementById('header-week-pill').textContent = `WEEK ${wk}`;
  const modeLabel = {
    builtin: '内蔵AI',
    gas: 'GAS AI',
    direct: 'Gemini 4'
  }[state.settings.aiMode] || '内蔵AI';
  document.getElementById('header-ai-label').textContent = modeLabel;
}

// ==================== TAB 1: ホーム ====================
function buildHomeCoachGreeting() {
  const hr = new Date().getHours();
  const timeGreet = hr < 11 ? 'おはようございます' : hr < 18 ? 'お疲れさまです' : '今日もお疲れさまでした';
  const nick = state.profile.nickname ? `${state.profile.nickname}さん、` : '';
  const streak = calcStreak(state.workoutLogs);
  const doneToday = state.workoutLogs.some((l) => l.date === getTodayStr());
  const primaryName = AREA_MAP[state.profile.primaryArea]?.short || '体幹';

  if (doneToday) {
    return {
      badge: '本日クリア達成🎉',
      msg: `${nick}今日のトレーニングはすでに達成済みです！素晴らしい継続力ですね。今夜はしっかり水分と睡眠をとって体を回復させましょう。`
    };
  }
  if (streak >= 3) {
    return {
      badge: `${streak}日連続継続中🔥`,
      msg: `${nick}${timeGreet}！${streak}日連続のナイスリズムです。今日も「${primaryName}」を中心に、気持ちよく体のスイッチを入れましょう。`
    };
  }
  return {
    badge: `WEEK ${state.currentWeek?.weekNumber || 1}`,
    msg: `${nick}${timeGreet}！40代の体づくりは「100点より継続の60点」。今日は約${state.currentWeek?.days?.[selectedDayIndex]?.estMinutes || state.profile.minutesPerDay}分、自分のペースで動いてみましょう💪`
  };
}

function renderHomeTab() {
  const { badge, msg } = buildHomeCoachGreeting();
  document.getElementById('home-greeting-badge').textContent = badge;
  document.getElementById('home-coach-message').textContent = msg;

  const streak = calcStreak(state.workoutLogs);
  const weekDone = getThisWeekDoneDates(state).size;
  document.getElementById('home-streak').textContent = streak;
  document.getElementById('home-week-done').textContent = weekDone;
  document.getElementById('home-week-target').textContent = state.profile.daysPerWeek || 4;
  document.getElementById('home-total-workouts').textContent = state.workoutLogs.length;

  const week = state.currentWeek;
  if (!week) return;

  const todayIdx = getTodayDayIndex();
  const doneDayIndices = getThisWeekDoneDayIndices(state);
  const pillsEl = document.getElementById('home-day-pills');
  pillsEl.innerHTML = week.days
    .map((d) => {
      const cls = [
        'day-pill',
        d.dayIndex === selectedDayIndex ? 'active' : '',
        d.dayIndex === todayIdx ? 'is-today' : '',
        doneDayIndices.has(d.dayIndex) ? 'has-done' : ''
      ]
        .filter(Boolean)
        .join(' ');
      return `<button type="button" class="${cls}" data-day="${d.dayIndex}"><span>${d.label}</span><span class="dp-dot"></span></button>`;
    })
    .join('');

  const dayPlan = week.days[selectedDayIndex] || week.days[0];
  const isTodaySelected = selectedDayIndex === todayIdx;
  document.getElementById('today-date-label').textContent = isTodaySelected
    ? `今日 ${formatJPDate(getTodayStr())} のメニュー`
    : `${dayPlan.label}曜日のメニュー（プレビュー）`;
  document.getElementById('today-menu-title').textContent = dayPlan.title;

  const typeBadge = document.getElementById('today-type-badge');
  typeBadge.className = `type-badge ${dayPlan.type}`;
  typeBadge.textContent = getTypeLabel(dayPlan.type);

  document.getElementById('today-duration-chip').textContent = `⏱ 約${dayPlan.estMinutes}分`;
  document.getElementById('today-count-chip').textContent = `📋 ${dayPlan.exercises.length}種目`;
  document.getElementById('today-done-chip').classList.toggle('hidden', !doneDayIndices.has(dayPlan.dayIndex));

  const listEl = document.getElementById('today-exercise-list');
  listEl.innerHTML = dayPlan.exercises.map((item) => renderExercisePreviewRow(item)).join('');

  // ホームの今日の食事・カロリー進捗ミニカード更新
  const targets = calculateNutritionTargets(state);
  const mealTotals = getMealTotalsByDate(state.mealLogs, getTodayStr());
  const remCal = targets.calories - mealTotals.calories;
  const calPct = Math.min(100, Math.round((mealTotals.calories / Math.max(1, targets.calories)) * 100));
  const remBadge = document.getElementById('home-meal-rem-badge');
  remBadge.textContent = remCal >= 0 ? `あと ${remCal} kcal` : `+${Math.abs(remCal)} kcal 超過`;
  remBadge.className = `delta-badge ${remCal >= 0 ? 'good' : ''}`;
  document.getElementById('home-meal-cal-text').textContent = `${mealTotals.calories} / ${targets.calories} kcal`;
  document.getElementById('home-meal-p-text').textContent = `タンパク質 ${mealTotals.protein} / ${targets.protein}g`;
  const fillEl = document.getElementById('home-meal-cal-fill');
  fillEl.style.width = `${calPct}%`;
  fillEl.classList.toggle('over', remCal < 0);

  // クイック体重・ウエスト入力欄へ最新値をプレースホルダ表示
  const latestBody = state.bodyLogs[state.bodyLogs.length - 1];
  const firstBody = state.bodyLogs[0];
  const deltaEl = document.getElementById('home-body-delta');
  if (latestBody) {
    if (latestBody.weight) document.getElementById('quick-weight').placeholder = latestBody.weight.toFixed(1);
    if (latestBody.waist) document.getElementById('quick-waist').placeholder = latestBody.waist.toFixed(1);
    if (state.bodyLogs.length >= 2 && latestBody.weight && firstBody.weight) {
      const diff = Number((latestBody.weight - firstBody.weight).toFixed(1));
      deltaEl.textContent = `初回比 ${diff > 0 ? `+${diff}` : diff}kg`;
      deltaEl.className = `delta-badge ${diff <= 0 ? 'good' : ''}`;
    } else {
      deltaEl.textContent = `最新 ${latestBody.date.slice(5).replace('-', '/')}`;
      deltaEl.className = 'delta-badge';
    }
  } else {
    deltaEl.textContent = '未記録';
    deltaEl.className = 'delta-badge';
  }
}

function renderExercisePreviewRow(item) {
  const ex = EXERCISE_MAP[item.exerciseId] || Object.values(EXERCISE_MAP)[0];
  const area = AREA_MAP[ex.area]?.short || '全身';
  const kind = ex.kind === 'stretch' ? 'ストレッチ' : '筋トレ';
  const eqBadge = ex.equipment && ex.equipment !== 'none'
    ? `<span class="ex-gear-badge">🏋️ ${EQUIPMENT_MAP[ex.equipment]?.short}</span>`
    : '';
  const sub = item.note ? `${area}・${item.note}` : `${area} / ${kind}`;
  return `
    <div class="ex-row" data-ex-id="${ex.id}" role="button" tabindex="0">
      <div class="ex-thumb">${renderExerciseThumbnail(ex)}</div>
      <div class="ex-info">
        <strong>${ex.name}${eqBadge}</strong>
        <span>${sub}</span>
      </div>
      <div class="ex-prescription">${item.durationSec}秒<br><small>${item.sets}セット</small></div>
    </div>
  `;
}

function bindHomeEvents() {
  document.getElementById('home-day-pills').addEventListener('click', (e) => {
    const btn = e.target.closest('.day-pill');
    if (!btn) return;
    selectedDayIndex = Number(btn.dataset.day);
    renderHomeTab();
  });

  document.getElementById('today-exercise-list').addEventListener('click', (e) => {
    const row = e.target.closest('.ex-row');
    if (row) openExerciseDetailModal(row.dataset.exId);
  });

  document.getElementById('btn-start-today').addEventListener('click', () => {
    const dayPlan = state.currentWeek?.days?.[selectedDayIndex];
    if (dayPlan) timer.start(dayPlan);
  });

  document.getElementById('btn-quick-light').addEventListener('click', () => {
    const lightDay = buildLightRecoveryDay(state.profile, selectedDayIndex);
    showToast('今日は無理せず5分リカバリーでいきましょう🌿');
    timer.start(lightDay);
  });

  document.getElementById('btn-save-body').addEventListener('click', () => {
    const w = document.getElementById('quick-weight').value;
    const wa = document.getElementById('quick-waist').value;
    if (!upsertBodyLog(state, { weight: w, waist: wa })) {
      showToast('体重またはウエストの数値を入力してください');
      return;
    }
    saveState(state);
    document.getElementById('quick-weight').value = '';
    document.getElementById('quick-waist').value = '';
    showToast('今日のからだ記録を保存しました📈');
    renderHomeTab();
    renderProgressTab();
  });

  document.getElementById('btn-open-coach-chat').addEventListener('click', openCoachChatModal);
  document.getElementById('btn-home-photo-meal').addEventListener('click', () => {
    mealViewDate = getTodayStr();
    switchTab('meal');
  });
  document.getElementById('btn-home-suggest-meal').addEventListener('click', () => {
    mealViewDate = getTodayStr();
    switchTab('meal');
    setTimeout(() => {
      document.querySelector('.meal-suggest-card')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 120);
  });
}

// ==================== TAB 2: 週メニュー ====================
function renderPlanTab() {
  const week = state.currentWeek;
  if (!week) return;
  const doneDayIndices = getThisWeekDoneDayIndices(state);
  const todayIdx = getTodayDayIndex();

  document.getElementById('plan-week-range').textContent = `WEEK ${week.weekNumber} プラン（${week.startDate}〜）`;
  document.getElementById('plan-week-theme').textContent = week.theme;
  document.getElementById('plan-source-badge').textContent = week.source || 'AI提案';
  document.getElementById('plan-coach-summary').textContent = week.coachSummary;

  const tagsEl = document.getElementById('plan-focus-tags');
  const areaTags = (state.profile.focusAreas || [])
    .map((id) => `<span class="focus-tag">${id === state.profile.primaryArea ? '★ ' : ''}${AREA_MAP[id]?.name || id}</span>`);
  const eqTags = (state.profile.equipment || [])
    .filter((id) => id !== 'none')
    .map((id) => `<span class="gear-pill">🏋️ ${EQUIPMENT_MAP[id]?.short || id}</span>`);
  if ((state.profile.customEquipment || '').trim()) {
    eqTags.push(`<span class="gear-pill">🏋️ ${escapeHTML(state.profile.customEquipment.trim())}</span>`);
  }
  tagsEl.innerHTML = [...areaTags, ...eqTags].join('');

  const listEl = document.getElementById('plan-days-list');
  listEl.innerHTML = week.days
    .map((d) => {
      const isToday = d.dayIndex === todayIdx;
      const isDone = doneDayIndices.has(d.dayIndex);
      return `
        <div class="plan-day-card ${isToday ? 'today-highlight' : ''} ${isDone ? 'done' : ''}" data-day="${d.dayIndex}">
          <button type="button" class="plan-day-head" data-toggle-day="${d.dayIndex}">
            <div class="plan-day-left">
              <div class="day-circle">${isDone ? '✓' : d.label}</div>
              <div class="plan-day-titles">
                <strong>${d.title}</strong>
                <span>${d.label}曜日${isToday ? '（今日）' : ''} ・ 約${d.estMinutes}分 ・ ${d.exercises.length}種目</span>
              </div>
            </div>
            <span class="type-badge ${d.type}">${getTypeLabel(d.type)}</span>
          </button>
          <div class="plan-day-body ${isToday ? '' : 'hidden'}">
            ${d.exercises.map((item) => renderExercisePreviewRow(item)).join('')}
            <button type="button" class="btn btn-teal btn-sm btn-block" data-run-day="${d.dayIndex}">▶ この日のメニューを開始</button>
          </div>
        </div>
      `;
    })
    .join('');
}

function bindPlanEvents() {
  document.getElementById('plan-days-list').addEventListener('click', (e) => {
    const runBtn = e.target.closest('[data-run-day]');
    if (runBtn) {
      const idx = Number(runBtn.dataset.runDay);
      const dayPlan = state.currentWeek?.days?.[idx];
      if (dayPlan) timer.start(dayPlan);
      return;
    }
    const exRow = e.target.closest('.ex-row');
    if (exRow) {
      openExerciseDetailModal(exRow.dataset.exId);
      return;
    }
    const toggleBtn = e.target.closest('[data-toggle-day]');
    if (toggleBtn) {
      const card = toggleBtn.closest('.plan-day-card');
      card.querySelector('.plan-day-body').classList.toggle('hidden');
    }
  });

  document.getElementById('btn-open-next-week').addEventListener('click', openNextWeekModal);

  document.getElementById('btn-regenerate-week').addEventListener('click', async () => {
    const wk = state.currentWeek?.weekNumber || 1;
    setLoading(true, `第${wk}週のメニューを再作成中...`, '現在のプロフィールと気になる部位で組み直しています');
    try {
      state.currentWeek = await generateWeeklyPlan(state, { weekNumber: wk });
      saveState(state);
      renderAll();
      showToast(`第${wk}週メニューを作り直しました！`);
    } finally {
      setLoading(false);
    }
  });
}

function openNextWeekModal() {
  const nextNum = (state.currentWeek?.weekNumber || 1) + 1;
  const doneCount = getThisWeekDoneDates(state).size;
  const target = state.profile.daysPerWeek || 4;
  document.getElementById('nw-title').textContent = `第${nextNum}週のメニューをAI生成`;
  document.getElementById('nw-summary-box').innerHTML = `
    <strong>今週の実績：</strong> ${doneCount}日達成 ／ 目標${target}日（達成率 ${Math.min(100, Math.round((doneCount / target) * 100))}%）<br>
    <strong>最優先部位：</strong> ${AREA_MAP[state.profile.primaryArea]?.name || '全身'}
  `;
  document.getElementById('nw-request').value = '';
  document.getElementById('next-week-modal').classList.remove('hidden');
}

// ==================== TAB 3: 食事・栄養（AIカロリー＆提案） ====================
function shiftMealDate(deltaDays) {
  const [y, m, d] = mealViewDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d + deltaDays);
  const nextStr = getTodayStr(dt);
  if (nextStr > getTodayStr()) return;
  mealViewDate = nextStr;
  renderMealTab();
}

function renderMealTab() {
  const todayStr = getTodayStr();
  const isToday = mealViewDate === todayStr;
  const targets = calculateNutritionTargets(state);
  const totals = getMealTotalsByDate(state.mealLogs, mealViewDate);
  const remCal = targets.calories - totals.calories;
  const calPct = Math.min(100, Math.round((totals.calories / Math.max(1, targets.calories)) * 100));

  document.getElementById('meal-date-eyebrow').textContent = isToday
    ? `今日 ${formatJPDate(mealViewDate)} の栄養バランス`
    : `${formatJPDate(mealViewDate)} の食事記録`;
  document.getElementById('meal-cal-now').textContent = totals.calories;
  document.getElementById('meal-cal-target').textContent = targets.calories;

  const barEl = document.getElementById('meal-cal-bar-fill');
  barEl.style.width = `${calPct}%`;
  barEl.classList.toggle('over', remCal < 0);

  document.getElementById('meal-cal-remaining').innerHTML =
    remCal >= 0
      ? `あと <strong>${remCal} kcal</strong> 目安`
      : `目標より <strong class="accent-amber">+${Math.abs(remCal)} kcal</strong>`;
  document.getElementById('meal-goal-pill').textContent = targets.goalLabel.replace('（おすすめ）', '');

  // PFC バー
  const setPFC = (key, now, target) => {
    const pct = Math.min(100, Math.round((now / Math.max(1, target)) * 100));
    document.getElementById(`pfc-${key}-val`).textContent = `${now}/${target}g`;
    document.getElementById(`pfc-${key}-bar`).style.width = `${pct}%`;
  };
  setPFC('p', totals.protein, targets.protein);
  setPFC('f', totals.fat, targets.fat);
  setPFC('c', totals.carbs, targets.carbs);

  // スロット＆クイックプリセット
  document.querySelectorAll('#meal-slot-group .chip').forEach((c) => {
    c.classList.toggle('active', c.dataset.slot === selectedMealSlot);
  });

  const presetWrap = document.getElementById('meal-quick-presets');
  if (presetWrap && !presetWrap.dataset.rendered) {
    presetWrap.dataset.rendered = '1';
    presetWrap.innerHTML = QUICK_MEAL_PRESETS.map(
      (pr, idx) => `
      <button type="button" class="preset-chip" data-preset-idx="${idx}">
        <span>${pr.title}</span>
        <small>${pr.calories}kcal・P${pr.protein}g</small>
      </button>
    `
    ).join('');
  }

  // 直近AI提案キャッシュがあれば表示
  renderMealSuggestionsBox(state.lastMealSuggestions);

  // 食事ログ一覧
  document.getElementById('meal-list-heading').textContent = isToday
    ? `今日の食事記録（${totals.count}件）`
    : `${formatJPDate(mealViewDate)} の食事記録（${totals.count}件）`;

  const listEl = document.getElementById('meal-log-list');
  if (!totals.meals.length) {
    listEl.innerHTML = `
      <div class="chart-empty">
        <p>まだ記録がありません。<br>上の「📷 カメラで撮る」やテキスト入力、または定番クイック追加からサクッと記録できます🍽</p>
      </div>
    `;
  } else {
    listEl.innerHTML = totals.meals
      .map((m) => {
        const slot = MEAL_SLOT_MAP[m.slot] || { label: '食事', icon: '🍽' };
        const thumb = m.thumbDataUrl
          ? `<img class="meal-thumb" src="${m.thumbDataUrl}" alt="${escapeHTML(m.title)}" />`
          : `<div class="meal-thumb-placeholder" aria-hidden="true">${slot.icon}</div>`;
        return `
          <div class="meal-log-item">
            <div class="meal-log-main">
              ${thumb}
              <div class="meal-log-info">
                <div class="meal-log-top">
                  <strong>${escapeHTML(m.title)}</strong>
                  <button type="button" class="meal-del-btn" data-del-meal="${m.id}" title="削除">✕</button>
                </div>
                <div class="meal-log-meta">${slot.label} ・ ${m.time || ''} ・ <strong>${m.calories} kcal</strong></div>
                <div class="meal-log-macros">P ${m.protein}g / F ${m.fat}g / C ${m.carbs}g</div>
              </div>
            </div>
            ${m.coachNote ? `<p class="history-feedback">${escapeHTML(m.coachNote)}</p>` : ''}
          </div>
        `;
      })
      .join('');
  }
}

function renderMealSuggestionsBox(suggestion) {
  const outEl = document.getElementById('meal-suggest-output');
  if (!suggestion || !Array.isArray(suggestion.options) || !suggestion.options.length) {
    outEl.classList.add('hidden');
    return;
  }
  outEl.classList.remove('hidden');
  outEl.innerHTML = `
    <p class="suggest-summary">${escapeHTML(suggestion.summary || '')}</p>
    ${suggestion.options
      .map(
        (opt, idx) => `
      <div class="suggest-option-card">
        <div class="suggest-opt-top">
          <strong>${escapeHTML(opt.name)}</strong>
          <span class="suggest-cal-pill">${opt.calories} kcal</span>
        </div>
        <div class="suggest-macros">タンパク質 ${opt.protein}g ・ 脂質 ${opt.fat}g ・ 炭水化物 ${opt.carbs}g</div>
        <p class="suggest-reason">${escapeHTML(opt.reason || '')}</p>
        <button type="button" class="btn btn-teal btn-sm" data-log-suggest="${idx}">＋ この提案を食事記録に追加</button>
      </div>
    `
      )
      .join('')}
  `;
}

function clearPendingPhoto() {
  pendingPhoto = null;
  document.getElementById('meal-photo-preview-wrap').classList.add('hidden');
  document.getElementById('meal-photo-preview-img').src = '';
  document.getElementById('meal-camera-input').value = '';
  document.getElementById('meal-gallery-input').value = '';
}

function bindMealEvents() {
  document.getElementById('meal-day-prev').addEventListener('click', () => shiftMealDate(-1));
  document.getElementById('meal-day-next').addEventListener('click', () => shiftMealDate(1));
  document.getElementById('btn-meal-open-chat').addEventListener('click', openCoachChatModal);

  document.getElementById('meal-slot-group').addEventListener('click', (e) => {
    const btn = e.target.closest('.chip');
    if (!btn) return;
    selectedMealSlot = btn.dataset.slot;
    document.querySelectorAll('#meal-slot-group .chip').forEach((c) => c.classList.toggle('active', c === btn));
  });

  const handlePhotoFile = async (file) => {
    if (!file) return;
    setLoading(true, '写真を最適化中...', 'スマホ内で軽量リサイズしています');
    try {
      pendingPhoto = await compressMealImage(file);
      document.getElementById('meal-photo-preview-img').src = pendingPhoto.previewDataUrl;
      document.getElementById('meal-photo-preview-wrap').classList.remove('hidden');
      showToast('写真をセットしました！「⚡ AIでカロリー・PFCを自動計算」を押してください📷');
    } catch (err) {
      showToast(`写真エラー: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  document.getElementById('meal-camera-input').addEventListener('change', (e) => handlePhotoFile(e.target.files?.[0]));
  document.getElementById('meal-gallery-input').addEventListener('change', (e) => handlePhotoFile(e.target.files?.[0]));
  document.getElementById('meal-photo-clear').addEventListener('click', clearPendingPhoto);

  // AIカロリー解析実行
  document.getElementById('btn-analyze-meal').addEventListener('click', async () => {
    const desc = document.getElementById('meal-text-input').value.trim();
    if (!pendingPhoto && !desc) {
      showToast('食事写真を選ぶか、食べたものを文字で入力してください');
      return;
    }
    setLoading(
      true,
      pendingPhoto ? '写真からカロリー・PFCを解析中...' : '食事内容からカロリー・PFCを計算中...',
      '食材とバランスをチェックしています'
    );
    try {
      const result = await analyzeMealWithAI(state, {
        imageBase64: pendingPhoto?.aiBase64 || '',
        mimeType: pendingPhoto?.mimeType || 'image/jpeg',
        description: desc,
        slot: selectedMealSlot
      });
      pendingAnalysis = result;
      document.getElementById('meal-res-source').textContent = result.source || 'AI解析';
      document.getElementById('res-meal-title').value = result.title;
      document.getElementById('res-meal-cal').value = result.calories;
      document.getElementById('res-meal-p').value = result.protein;
      document.getElementById('res-meal-f').value = result.fat;
      document.getElementById('res-meal-c').value = result.carbs;
      document.getElementById('res-meal-items').innerHTML = (result.items || [])
        .map((it) => `<span class="muscle-chip">${escapeHTML(it)}</span>`)
        .join('');
      document.getElementById('res-meal-coach-note').textContent = result.coachNote || '';
      document.getElementById('meal-analysis-result').classList.remove('hidden');
      if (result._error) {
        showToast(`AI接続エラーのため内蔵推定に切り替えました（${result._error}）`);
      }
    } finally {
      setLoading(false);
    }
  });

  // 解析結果を保存
  document.getElementById('btn-save-analyzed-meal').addEventListener('click', () => {
    const title = document.getElementById('res-meal-title').value.trim() || '食事記録';
    const calories = Number(document.getElementById('res-meal-cal').value) || 0;
    const protein = Number(document.getElementById('res-meal-p').value) || 0;
    const fat = Number(document.getElementById('res-meal-f').value) || 0;
    const carbs = Number(document.getElementById('res-meal-c').value) || 0;

    addMealLog(state, {
      date: mealViewDate,
      slot: selectedMealSlot,
      title,
      calories,
      protein,
      fat,
      carbs,
      items: pendingAnalysis?.items || [],
      coachNote: pendingAnalysis?.coachNote || '',
      thumbDataUrl: pendingPhoto?.thumbDataUrl || null,
      source: pendingAnalysis?.source || 'AI解析'
    });
    saveState(state);

    document.getElementById('meal-analysis-result').classList.add('hidden');
    document.getElementById('meal-text-input').value = '';
    clearPendingPhoto();
    pendingAnalysis = null;
    renderAll();
    showToast(`「${title}」（${calories}kcal）を記録しました🍽`);
  });

  document.getElementById('btn-cancel-analyzed-meal').addEventListener('click', () => {
    document.getElementById('meal-analysis-result').classList.add('hidden');
    pendingAnalysis = null;
  });

  // ワンタップ定番クイック登録
  document.getElementById('meal-quick-presets').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-preset-idx]');
    if (!btn) return;
    const pr = QUICK_MEAL_PRESETS[Number(btn.dataset.presetIdx)];
    if (!pr) return;
    addMealLog(state, {
      date: mealViewDate,
      slot: selectedMealSlot || pr.slot,
      title: pr.title,
      calories: pr.calories,
      protein: pr.protein,
      fat: pr.fat,
      carbs: pr.carbs,
      coachNote: 'ナイス選択！定番の高効率メニューで手軽に記録できました👍',
      source: 'クイック登録'
    });
    saveState(state);
    renderAll();
    showToast(`「${pr.title}」（${pr.calories}kcal）を追加しました！`);
  });

  // 状況別AI食事提案
  document.getElementById('meal-situation-group').addEventListener('click', (e) => {
    const btn = e.target.closest('.chip');
    if (!btn) return;
    selectedMealSituation = btn.dataset.sit;
    document.querySelectorAll('#meal-situation-group .chip').forEach((c) => c.classList.toggle('active', c === btn));
  });

  document.getElementById('btn-suggest-meals').addEventListener('click', async () => {
    const extraRequest = document.getElementById('meal-suggest-extra').value.trim();
    setLoading(true, 'AIが次の食事を提案中...', '今日の運動メニューと残りカロリー・タンパク質に合わせて考えています');
    try {
      const suggestion = await suggestMealsWithAI(state, {
        situation: selectedMealSituation,
        extraRequest
      });
      state.lastMealSuggestions = suggestion;
      saveState(state);
      renderMealSuggestionsBox(suggestion);
      if (suggestion._error) {
        showToast(`AI接続エラーのため内蔵提案を表示しました（${suggestion._error}）`);
      } else {
        showToast('あなた専用の食事3案を作成しました🥗');
      }
    } finally {
      setLoading(false);
    }
  });

  // 提案メニューをそのままワンタップ記録
  document.getElementById('meal-suggest-output').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-log-suggest]');
    if (!btn) return;
    const opt = state.lastMealSuggestions?.options?.[Number(btn.dataset.logSuggest)];
    if (!opt) return;
    addMealLog(state, {
      date: mealViewDate,
      slot: selectedMealSlot,
      title: opt.name,
      calories: opt.calories,
      protein: opt.protein,
      fat: opt.fat,
      carbs: opt.carbs,
      coachNote: opt.reason || 'AI提案メニューを実践！完璧なチョイスです👏',
      source: 'AI提案から記録'
    });
    saveState(state);
    renderAll();
    showToast(`提案メニュー「${opt.name}」を記録しました！`);
  });

  // 食事ログ削除
  document.getElementById('meal-log-list').addEventListener('click', (e) => {
    const delBtn = e.target.closest('[data-del-meal]');
    if (!delBtn) return;
    deleteMealLog(state, delBtn.dataset.delMeal);
    saveState(state);
    renderAll();
    showToast('食事記録を削除しました');
  });
}

// ==================== TAB 4: 記録・グラフ ====================
function renderProgressTab() {
  const streak = calcStreak(state.workoutLogs);
  const totalCount = state.workoutLogs.length;
  const totalMin = state.workoutLogs.reduce((sum, l) => sum + (Number(l.durationMin) || 0), 0);
  const weekDone = getThisWeekDoneDates(state).size;
  const weekRate = Math.min(100, Math.round((weekDone / (state.profile.daysPerWeek || 4)) * 100));

  document.getElementById('prog-streak').textContent = streak;
  document.getElementById('prog-total-count').textContent = totalCount;
  document.getElementById('prog-total-min').textContent = totalMin;
  document.getElementById('prog-week-rate').textContent = weekRate;

  renderCalendar(
    document.getElementById('progress-calendar'),
    document.getElementById('calendar-month-title'),
    calYear,
    calMonth,
    state.workoutLogs
  );

  const targetVal = activeChartMetric === 'weight' ? state.profile.targetWeight : state.profile.targetWaist;
  renderBodyChart(
    document.getElementById('body-chart-container'),
    document.getElementById('body-chart-summary'),
    state.bodyLogs,
    activeChartMetric,
    targetVal
  );

  const nutTargets = calculateNutritionTargets(state);
  renderCalorieChart(
    document.getElementById('cal-chart-container'),
    document.getElementById('cal-chart-summary'),
    state.mealLogs,
    nutTargets.calories,
    nutTargets.protein
  );

  renderAreaBalance(
    document.getElementById('area-balance-bars'),
    state.workoutLogs,
    state.profile.focusAreas
  );

  const histEl = document.getElementById('workout-history-list');
  if (!state.workoutLogs.length) {
    histEl.innerHTML = '<div class="chart-empty"><p>トレーニングを完了すると、ここに日々の記録とAIコーチからのフィードバックが貯まります💪</p></div>';
  } else {
    histEl.innerHTML = state.workoutLogs
      .slice(0, 12)
      .map(
        (l) => `
      <div class="history-item">
        <div class="history-top">
          <strong>${l.title}</strong>
          <span class="history-date">${formatJPDate(l.date)}</span>
        </div>
        <div class="history-meta">${getFeelingBadge(l.feeling)} ・ 約${l.durationMin}分 ・ ${l.exerciseCount || 3}種目</div>
        ${l.coachFeedback ? `<p class="history-feedback">${l.coachFeedback}</p>` : ''}
      </div>
    `
      )
      .join('');
  }
}

function bindProgressEvents() {
  document.getElementById('cal-prev').addEventListener('click', () => {
    calMonth -= 1;
    if (calMonth < 0) {
      calMonth = 11;
      calYear -= 1;
    }
    renderProgressTab();
  });
  document.getElementById('cal-next').addEventListener('click', () => {
    calMonth += 1;
    if (calMonth > 11) {
      calMonth = 0;
      calYear += 1;
    }
    renderProgressTab();
  });
  document.getElementById('chart-metric-switch').addEventListener('click', (e) => {
    const btn = e.target.closest('.seg-btn');
    if (!btn) return;
    activeChartMetric = btn.dataset.metric;
    document.querySelectorAll('#chart-metric-switch .seg-btn').forEach((b) => b.classList.toggle('active', b === btn));
    renderProgressTab();
  });
}

// ==================== TAB 4: 設定 ====================
function renderSettingsTab() {
  const p = state.profile;
  const s = state.settings;

  document.getElementById('set-nickname').value = p.nickname || '';
  document.getElementById('set-age').value = p.ageGroup || '40-44';
  document.getElementById('set-level').value = p.fitnessLevel || 'beginner';
  document.getElementById('set-minutes').value = String(p.minutesPerDay || 10);
  document.getElementById('set-days').value = String(p.daysPerWeek || 4);
  document.getElementById('set-target-weight').value = p.targetWeight ?? '';
  document.getElementById('set-target-waist').value = p.targetWaist ?? '';
  document.getElementById('set-diet-goal').value = p.dietGoal || 'lean';
  document.getElementById('set-cal-target').value = p.calorieTarget ?? '';
  document.getElementById('set-protein-target').value = p.proteinTarget ?? '';
  document.getElementById('set-diet-note').value = p.dietNote || '';

  document.getElementById('set-areas-group').innerHTML = AREAS.map(
    (a) => `<button type="button" class="chip ${p.focusAreas.includes(a.id) ? 'active' : ''}" data-area="${a.id}">${a.short}</button>`
  ).join('');

  document.getElementById('set-equipment-group').innerHTML = EQUIPMENT_OPTIONS.map(
    (eq) => `<button type="button" class="chip ${(p.equipment || ['none']).includes(eq.id) ? 'active' : ''}" data-eq="${eq.id}">${eq.label}</button>`
  ).join('');
  document.getElementById('set-custom-equipment').value = p.customEquipment || '';

  document.getElementById('set-joint-group').innerHTML = JOINT_CARE_OPTIONS.map(
    (j) => `<button type="button" class="chip ${(p.jointCare || ['none']).includes(j.id) ? 'active' : ''}" data-joint="${j.id}">${j.label}</button>`
  ).join('');

  document.getElementById('set-ai-mode').value = s.aiMode || 'builtin';
  document.getElementById('set-gas-url').value = s.gasUrl || '';
  document.getElementById('set-passcode').value = s.passcode || '';
  document.getElementById('set-api-key').value = s.apiKey || '';
  document.getElementById('set-model').value = s.model || 'gemini-4-hydrogen';
  document.getElementById('set-sound-toggle').checked = s.soundEnabled !== false;
  syncSettingsAIFields();
}

function syncSettingsAIFields() {
  const mode = document.getElementById('set-ai-mode').value;
  document.getElementById('set-gas-fields').classList.toggle('hidden', mode !== 'gas');
  document.getElementById('set-direct-fields').classList.toggle('hidden', mode !== 'direct');
  document.getElementById('set-model-field').classList.toggle('hidden', mode === 'builtin');
}

function bindSettingsEvents() {
  document.getElementById('set-areas-group').addEventListener('click', (e) => {
    const btn = e.target.closest('.chip');
    if (!btn) return;
    const id = btn.dataset.area;
    if (state.profile.focusAreas.includes(id)) {
      if (state.profile.focusAreas.length === 1) {
        showToast('気になる部位は1つ以上選んでください');
        return;
      }
      state.profile.focusAreas = state.profile.focusAreas.filter((a) => a !== id);
      if (state.profile.primaryArea === id) state.profile.primaryArea = state.profile.focusAreas[0];
    } else {
      state.profile.focusAreas.push(id);
    }
    btn.classList.toggle('active');
  });

  document.getElementById('set-equipment-group').addEventListener('click', (e) => {
    const btn = e.target.closest('.chip');
    if (!btn) return;
    const id = btn.dataset.eq;
    let eqs = [...(state.profile.equipment || ['none'])];
    if (id === 'none') {
      eqs = ['none'];
    } else {
      eqs = eqs.filter((item) => item !== 'none');
      if (eqs.includes(id)) eqs = eqs.filter((item) => item !== id);
      else eqs.push(id);
      if (!eqs.length) eqs = ['none'];
    }
    state.profile.equipment = eqs;
    document.querySelectorAll('#set-equipment-group .chip').forEach((c) => c.classList.toggle('active', eqs.includes(c.dataset.eq)));
  });

  document.getElementById('set-joint-group').addEventListener('click', (e) => {
    const btn = e.target.closest('.chip');
    if (!btn) return;
    const id = btn.dataset.joint;
    let joints = [...(state.profile.jointCare || ['none'])];
    if (id === 'none') {
      joints = ['none'];
    } else {
      joints = joints.filter((j) => j !== 'none');
      if (joints.includes(id)) joints = joints.filter((j) => j !== id);
      else joints.push(id);
      if (!joints.length) joints = ['none'];
    }
    state.profile.jointCare = joints;
    document.querySelectorAll('#set-joint-group .chip').forEach((c) => c.classList.toggle('active', joints.includes(c.dataset.joint)));
  });

  const applySettingsProfile = () => {
    state.profile.nickname = document.getElementById('set-nickname').value.trim() || 'チャレンジャー';
    state.profile.ageGroup = document.getElementById('set-age').value;
    state.profile.fitnessLevel = document.getElementById('set-level').value;
    state.profile.minutesPerDay = Number(document.getElementById('set-minutes').value);
    state.profile.daysPerWeek = Number(document.getElementById('set-days').value);
    const tw = document.getElementById('set-target-weight').value;
    const twa = document.getElementById('set-target-waist').value;
    const ct = document.getElementById('set-cal-target').value;
    const pt = document.getElementById('set-protein-target').value;
    state.profile.targetWeight = tw ? Number(tw) : null;
    state.profile.targetWaist = twa ? Number(twa) : null;
    state.profile.dietGoal = document.getElementById('set-diet-goal').value || 'lean';
    state.profile.calorieTarget = ct ? Number(ct) : null;
    state.profile.proteinTarget = pt ? Number(pt) : null;
    state.profile.dietNote = (document.getElementById('set-diet-note')?.value || '').trim();
    state.profile.customEquipment = (document.getElementById('set-custom-equipment')?.value || '').trim();
    saveState(state);
  };

  document.getElementById('btn-save-profile').addEventListener('click', () => {
    applySettingsProfile();
    renderAll();
    showToast('プロフィール・所持道具を保存しました！');
  });

  document.getElementById('btn-save-and-rebuild').addEventListener('click', async () => {
    applySettingsProfile();
    const wk = state.currentWeek?.weekNumber || 1;
    setLoading(true, `第${wk}週のメニューを更新中...`, '登録した気になる部位と所持道具に合わせて組み直しています');
    try {
      state.currentWeek = await generateWeeklyPlan(state, { weekNumber: wk });
      saveState(state);
      renderAll();
      showToast('所持道具と目標を反映してメニューを更新しました🔥');
    } finally {
      setLoading(false);
    }
  });

  document.getElementById('set-ai-mode').addEventListener('change', syncSettingsAIFields);

  document.getElementById('btn-save-ai').addEventListener('click', () => {
    state.settings.aiMode = document.getElementById('set-ai-mode').value;
    state.settings.gasUrl = document.getElementById('set-gas-url').value.trim();
    state.settings.passcode = document.getElementById('set-passcode').value.trim();
    state.settings.apiKey = document.getElementById('set-api-key').value.trim();
    state.settings.model = document.getElementById('set-model').value;
    saveState(state);
    renderHeader();
    showToast('AI接続設定を保存しました');
  });

  document.getElementById('btn-test-ai').addEventListener('click', async () => {
    const tempSettings = {
      aiMode: document.getElementById('set-ai-mode').value,
      gasUrl: document.getElementById('set-gas-url').value.trim(),
      passcode: document.getElementById('set-passcode').value.trim(),
      apiKey: document.getElementById('set-api-key').value.trim(),
      model: document.getElementById('set-model').value
    };
    setLoading(true, 'AI接続をテスト中...', 'レスポンスを確認しています');
    try {
      const res = await testAIConnection(tempSettings);
      showToast(res.ok ? `✅ ${res.message}` : `⚠️ ${res.message}`);
    } finally {
      setLoading(false);
    }
  });

  document.getElementById('btn-copy-invite').addEventListener('click', async () => {
    const gasUrl = (document.getElementById('set-gas-url').value || state.settings.gasUrl || '').trim();
    if (!gasUrl || !gasUrl.startsWith('https://script.google.com/')) {
      showToast('先に「GAS AI仲介サーバー」で /exec のGAS URLを入力・保存してください');
      return;
    }
    const baseUrl = `${window.location.origin}${window.location.pathname}`;
    const inviteUrl = `${baseUrl}?gas=${encodeURIComponent(gasUrl)}`;
    try {
      await copyTextSafe(inviteUrl);
      const isLocal = /^(localhost|127\.0\.0\.1|192\.168\.|10\.)/.test(window.location.hostname);
      showToast(
        isLocal
          ? '招待リンクをコピーしました（※外部シェアはネット公開後に押すと公開URLで生成されます）'
          : '🔗 招待リンクをコピーしました！合言葉だけ別で伝えて送ってください🔒'
      );
    } catch {
      prompt('以下の招待リンクをコピーしてください：', inviteUrl);
    }
  });

  document.getElementById('set-sound-toggle').addEventListener('change', (e) => {
    state.settings.soundEnabled = e.target.checked;
    saveState(state);
    timer.syncSoundIcon();
  });

  document.getElementById('btn-export-data').addEventListener('click', () => {
    exportBackupJSON(state);
    showToast('バックアップJSONを書き出しました');
  });

  document.getElementById('input-import-data').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const imported = parseBackupJSON(text);
      state = imported;
      saveState(state);
      renderAll();
      showToast('バックアップからデータを復元しました！');
    } catch (err) {
      showToast(`復元エラー: ${err.message}`);
    }
    e.target.value = '';
  });

  document.getElementById('btn-seed-demo').addEventListener('click', () => {
    seedSampleHistory(state);
    saveState(state);
    renderAll();
    showToast('2週間分のサンプル記録を投入しました！「記録」タブでグラフを確認できます📊');
  });

  document.getElementById('btn-reset-data').addEventListener('click', () => {
    if (!confirm('スマホ内の全データ（記録・プロフィール・設定）を初期化しますか？')) return;
    state = resetState();
    showToast('全データを初期化しました');
    showOnboarding();
  });
}

// ==================== モーダル群 ====================
function openExerciseDetailModal(exId) {
  const ex = EXERCISE_MAP[exId];
  if (!ex) return;
  const eqText = ex.equipment && ex.equipment !== 'none' ? ` ・ 🏋️ ${EQUIPMENT_MAP[ex.equipment]?.short}` : '';
  document.getElementById('exd-meta').textContent = `${AREA_MAP[ex.area]?.name || '全身'} / ${ex.kind === 'stretch' ? 'ストレッチ' : '筋トレ'}${eqText}`;
  document.getElementById('exd-name').textContent = ex.name;
  renderMultiViewDiagram(ex, document.getElementById('exd-diagram'));
  document.getElementById('exd-breath').textContent = `🌬 呼吸：${ex.breath}`;
  document.getElementById('exd-cues').innerHTML = ex.cues.map((c) => `<li>${c}</li>`).join('');
  document.getElementById('exd-safety').textContent = `💡 40代ケアポイント：${ex.safety}`;
  document.getElementById('exercise-detail-modal').classList.remove('hidden');
}

function openCoachChatModal() {
  const box = document.getElementById('coach-chat-messages');
  if (!state.coachChats.length) {
    state.coachChats.push({
      role: 'ai',
      text: `${state.profile.nickname || 'あなた'}さん、体調や今日の予定に合わせて何でも聞いてください！上のクイック相談ボタンも使えますよ💪`
    });
  }
  renderCoachChatMessages();
  document.getElementById('coach-chat-modal').classList.remove('hidden');
}

function renderCoachChatMessages() {
  const box = document.getElementById('coach-chat-messages');
  box.innerHTML = state.coachChats
    .slice(-12)
    .map((m) => `<div class="chat-bubble ${m.role}">${escapeHTML(m.text)}</div>`)
    .join('');
  box.scrollTop = box.scrollHeight;
}

function escapeHTML(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

async function sendCoachMessage(text) {
  const msg = text.trim();
  if (!msg) return;
  state.coachChats.push({ role: 'user', text: msg });
  renderCoachChatMessages();
  document.getElementById('coach-chat-input').value = '';

  state.coachChats.push({ role: 'ai', text: '考え中...' });
  renderCoachChatMessages();

  const reply = await askCoachQuestion(state, msg);
  state.coachChats[state.coachChats.length - 1] = { role: 'ai', text: reply };
  state.coachChats = state.coachChats.slice(-20);
  saveState(state);
  renderCoachChatMessages();
}

function bindModalEvents() {
  // 共通閉じるボタン＆バックドロップ
  document.querySelectorAll('[data-close]').forEach((el) => {
    el.addEventListener('click', () => {
      document.getElementById(el.dataset.close).classList.add('hidden');
    });
  });

  // ワークアウトタイマー操作
  document.getElementById('wk-close-btn').addEventListener('click', () => {
    timer.stop();
    document.getElementById('workout-modal').classList.add('hidden');
  });
  document.getElementById('wk-sound-btn').addEventListener('click', () => {
    state.settings.soundEnabled = !state.settings.soundEnabled;
    saveState(state);
    timer.syncSoundIcon();
  });
  document.getElementById('wk-play-btn').addEventListener('click', () => timer.togglePause());
  document.getElementById('wk-plus-btn').addEventListener('click', () => timer.addSeconds(10));
  document.getElementById('wk-next-btn').addEventListener('click', () => timer.next());
  document.getElementById('wk-prev-btn').addEventListener('click', () => timer.prev());

  // 完了時の体感選択＆記録保存
  document.getElementById('wk-feeling-group').addEventListener('click', (e) => {
    const btn = e.target.closest('.feeling-btn');
    if (!btn) return;
    selectedFeeling = btn.dataset.val;
    document.querySelectorAll('#wk-feeling-group .feeling-btn').forEach((b) => b.classList.toggle('active', b === btn));
  });

  document.getElementById('wk-finish-save-btn').addEventListener('click', async () => {
    const dayPlan = activeWorkoutMeta?.dayPlan || state.currentWeek?.days?.[selectedDayIndex];
    const durationMin = activeWorkoutMeta?.durationMin || dayPlan?.estMinutes || 10;
    const note = document.getElementById('wk-note-input').value.trim();

    const areas = Array.from(
      new Set((dayPlan?.exercises || []).map((item) => EXERCISE_MAP[item.exerciseId]?.area).filter(Boolean))
    );

    const tempLog = {
      id: `log_${Date.now()}`,
      date: getTodayStr(),
      weekNumber: state.currentWeek?.weekNumber || 1,
      dayIndex: dayPlan?.dayIndex ?? selectedDayIndex,
      title: dayPlan?.title || 'コンディショニング',
      durationMin,
      feeling: selectedFeeling,
      note,
      areas,
      exerciseCount: dayPlan?.exercises?.length || 3,
      coachFeedback: ''
    };

    state.workoutLogs.unshift(tempLog);
    const streak = calcStreak(state.workoutLogs);

    setLoading(true, 'AI相棒コーチがメッセージを作成中...', '今日の頑張りを記録しています');
    try {
      const feedback = await generateWorkoutFeedback(state, {
        title: tempLog.title,
        durationMin,
        feeling: selectedFeeling,
        note,
        streak
      });
      tempLog.coachFeedback = feedback;
      saveState(state);
      document.getElementById('wk-feeling-card').classList.add('hidden');
      document.getElementById('wk-feedback-text').textContent = feedback;
      document.getElementById('wk-feedback-card').classList.remove('hidden');
      renderAll();
    } finally {
      setLoading(false);
    }
  });

  document.getElementById('wk-done-close-btn').addEventListener('click', () => {
    document.getElementById('workout-modal').classList.add('hidden');
    switchTab('home');
  });

  // 翌週生成モーダル
  document.getElementById('nw-load-group').addEventListener('click', (e) => {
    const chip = e.target.closest('.chip');
    if (!chip) return;
    document.querySelectorAll('#nw-load-group .chip').forEach((c) => c.classList.remove('active'));
    chip.classList.add('active');
  });

  document.getElementById('btn-confirm-next-week').addEventListener('click', async () => {
    const loadPref = document.querySelector('#nw-load-group .chip.active')?.dataset.val || 'keep';
    const request = document.getElementById('nw-request').value.trim();
    const doneCount = getThisWeekDoneDates(state).size;
    const nextNum = (state.currentWeek?.weekNumber || 1) + 1;

    document.getElementById('next-week-modal').classList.add('hidden');
    setLoading(true, `第${nextNum}週のAIメニューを作成中...`, '今週の達成度とリクエストを反映しています');
    try {
      if (state.currentWeek) state.weekHistory.push(state.currentWeek);
      state.currentWeek = await generateWeeklyPlan(state, {
        weekNumber: nextNum,
        review: { doneCount, loadPref, request }
      });
      saveState(state);
      renderAll();
      showToast(`第${nextNum}週の新しいメニューが完成しました✨`);
    } finally {
      setLoading(false);
    }
  });

  // コーチ相談モーダル
  document.getElementById('chat-quick-chips').addEventListener('click', (e) => {
    const chip = e.target.closest('.chip');
    if (chip) sendCoachMessage(chip.dataset.msg);
  });
  document.getElementById('coach-chat-send').addEventListener('click', () => {
    sendCoachMessage(document.getElementById('coach-chat-input').value);
  });
  document.getElementById('coach-chat-input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') sendCoachMessage(e.target.value);
  });
}

// ==================== VITALIA カードゲーム統合（単独モード・連携OFF） ====================
function openVitaliaApp() {
  const overlay = document.getElementById('vitalia-overlay');
  const iframe = document.getElementById('vitalia-iframe');
  if (!overlay || !iframe) return;
  if (!iframe.dataset.loaded) {
    iframe.src = './vitalia/index.html?embed=aizap&v=78';
    iframe.dataset.loaded = '1';
  }
  overlay.classList.remove('hidden');
  document.body.classList.add('vitalia-open');
}

function closeVitaliaApp() {
  const overlay = document.getElementById('vitalia-overlay');
  if (!overlay) return;
  overlay.classList.add('hidden');
  document.body.classList.remove('vitalia-open');
}

function bindVitaliaEvents() {
  document.getElementById('btn-open-vitalia-header')?.addEventListener('click', openVitaliaApp);
  document.getElementById('btn-open-vitalia-home')?.addEventListener('click', openVitaliaApp);

  window.addEventListener('message', (e) => {
    if (e.origin && e.origin !== window.location.origin) return;
    if (e.data && e.data.type === 'VITALIA_CLOSE') {
      closeVitaliaApp();
    }
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && document.body.classList.contains('vitalia-open')) {
      closeVitaliaApp();
    }
  });
}

document.addEventListener('DOMContentLoaded', init);
