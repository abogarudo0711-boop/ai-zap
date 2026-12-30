/**
 * vitalBridge.js
 * VITALIA ポイント口座 & 将来の AIザップ（aizap_state_v1）自動連携ブリッジ
 *
 * - 単体モード：時間回復パック・ソロ勝利・ダンジョン報酬・デイリーミッションでVP獲得
 * - AIザップ統合時：同一ドメイン上の localStorage('aizap_state_v1') を安全に読み取り、
 *   未換算の筋トレ・ストレッチ・食事ログを自動で属性ポイント＆VPへ還元する
 */

const AIZAP_STORAGE_KEY = 'aizap_state_v1';

/** AIザップ（aizap_state_v1）との自動VP連携フラグ（一旦OFF：単独プレイモード） */
export const AIZAP_SYNC_ENABLED = false;

export const PACK_COST_VP = 100;
export const FREE_PACK_INTERVAL_MS = 4 * 60 * 60 * 1000; // 4時間ごとに1パック無料回復（テストしやすく快適）
export const MAX_FREE_PACKS = 2;

export function syncAiZapRewards(gameState) {
  if (!AIZAP_SYNC_ENABLED) {
    return { connected: false, disabled: true, earnedVp: 0, newWorkouts: 0, newMeals: 0 };
  }
  try {
    const raw = localStorage.getItem(AIZAP_STORAGE_KEY);
    if (!raw) {
      return { connected: false, earnedVp: 0, newWorkouts: 0, newMeals: 0 };
    }
    const aizap = JSON.parse(raw);
    if (!aizap || typeof aizap !== 'object') {
      return { connected: false, earnedVp: 0, newWorkouts: 0, newMeals: 0 };
    }

    const syncedIds = new Set(gameState.aiZapSync?.syncedLogIds || []);
    let earnedVp = 0;
    let newWorkouts = 0;
    let newMeals = 0;

    const workouts = Array.isArray(aizap.workoutLogs) ? aizap.workoutLogs : [];
    for (const log of workouts) {
      if (!log || !log.id || syncedIds.has(log.id)) continue;
      syncedIds.add(log.id);
      earnedVp += 100; // ワークアウト完了1回 = 1パック分(100VP)
      newWorkouts += 1;
    }

    const meals = Array.isArray(aizap.mealLogs) ? aizap.mealLogs : [];
    for (const log of meals) {
      if (!log || !log.id || syncedIds.has(log.id)) continue;
      syncedIds.add(log.id);
      earnedVp += 40; // 食事記録1回 = 40VP
      newMeals += 1;
    }

    if (earnedVp > 0) {
      gameState.vitalPoints += earnedVp;
      gameState.aiZapSync = {
        connected: true,
        lastSyncAt: Date.now(),
        syncedLogIds: Array.from(syncedIds).slice(-500),
        totalEarnedFromAiZap: (gameState.aiZapSync?.totalEarnedFromAiZap || 0) + earnedVp
      };
    } else {
      gameState.aiZapSync = {
        ...(gameState.aiZapSync || {}),
        connected: true,
        lastSyncAt: Date.now()
      };
    }

    return {
      connected: true,
      nickname: aizap.profile?.nickname || 'AIザップユーザー',
      earnedVp,
      newWorkouts,
      newMeals
    };
  } catch (err) {
    console.warn('AI-ZAP sync skipped:', err);
    return { connected: false, earnedVp: 0, newWorkouts: 0, newMeals: 0 };
  }
}

export function refreshFreePacks(gameState, now = Date.now()) {
  if (!gameState.packTimer) {
    gameState.packTimer = {
      freePacks: 3,
      nextRefillAt: now + FREE_PACK_INTERVAL_MS
    };
    return false;
  }
  let changed = false;
  if (gameState.packTimer.freePacks >= MAX_FREE_PACKS) {
    if (gameState.packTimer.nextRefillAt !== null) {
      gameState.packTimer.nextRefillAt = null;
      changed = true;
    }
    return changed;
  }

  if (!gameState.packTimer.nextRefillAt) {
    gameState.packTimer.nextRefillAt = now + FREE_PACK_INTERVAL_MS;
    changed = true;
  }

  while (
    gameState.packTimer.freePacks < MAX_FREE_PACKS &&
    gameState.packTimer.nextRefillAt <= now
  ) {
    gameState.packTimer.freePacks += 1;
    changed = true;
    if (gameState.packTimer.freePacks >= MAX_FREE_PACKS) {
      gameState.packTimer.nextRefillAt = null;
    } else {
      gameState.packTimer.nextRefillAt += FREE_PACK_INTERVAL_MS;
    }
  }
  return changed;
}

export function formatRemainingTime(ms) {
  if (!ms || ms <= 0) return '00:00';
  const totalSec = Math.ceil(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
