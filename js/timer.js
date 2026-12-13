// Web Audio効果音付き 没入型ワークアウト・タイマーコントローラー
import { EXERCISE_MAP, AREA_MAP, EQUIPMENT_MAP } from './exercises.js';
import { renderMultiViewDiagram } from './diagrams.js';

const RING_CIRCUMFERENCE = 2 * Math.PI * 76; // r=76 => ~477.52

export class WorkoutTimer {
  constructor({ onComplete, getSoundEnabled, onToggleSound }) {
    this.onComplete = onComplete;
    this.getSoundEnabled = getSoundEnabled;
    this.onToggleSound = onToggleSound;

    this.audioCtx = null;
    this.intervalId = null;
    this.queue = [];
    this.stepIndex = 0;
    this.phase = 'prep'; // 'prep' | 'work' | 'rest'
    this.remaining = 0;
    this.phaseTotal = 1;
    this.paused = false;
    this.dayPlan = null;
    this.startedAt = null;
  }

  _ensureAudio() {
    if (!this.getSoundEnabled()) return null;
    try {
      if (!this.audioCtx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) this.audioCtx = new AudioCtx();
      }
      if (this.audioCtx && this.audioCtx.state === 'suspended') {
        this.audioCtx.resume();
      }
      return this.audioCtx;
    } catch {
      return null;
    }
  }

  beep(freq = 660, duration = 0.11, type = 'sine', gainPeak = 0.14) {
    const ctx = this._ensureAudio();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(gainPeak, ctx.currentTime + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + duration + 0.02);
    } catch {
      // ignore audio errors
    }
  }

  playStartCue() {
    this.beep(880, 0.18, 'triangle', 0.18);
    if (navigator.vibrate) navigator.vibrate(60);
  }

  playRestCue() {
    this.beep(523.25, 0.14, 'sine', 0.14);
    setTimeout(() => this.beep(659.25, 0.18, 'sine', 0.14), 120);
  }

  playFinishFanfare() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      setTimeout(() => this.beep(f, 0.22, 'triangle', 0.16), idx * 110);
    });
    if (navigator.vibrate) navigator.vibrate([80, 50, 120]);
  }

  start(dayPlan) {
    this.stop();
    this.dayPlan = dayPlan;
    this.startedAt = Date.now();
    this.queue = [];

    (dayPlan.exercises || []).forEach((item, exIdx) => {
      const ex = EXERCISE_MAP[item.exerciseId] || Object.values(EXERCISE_MAP)[0];
      const sets = Math.max(1, Number(item.sets) || ex.sets || 1);
      for (let s = 1; s <= sets; s++) {
        this.queue.push({
          exIdx,
          totalEx: dayPlan.exercises.length,
          setNum: s,
          totalSets: sets,
          ex,
          durationSec: Math.max(15, Number(item.durationSec) || ex.durationSec || 35),
          reps: item.reps || ex.reps || null,
          restSec: Math.max(5, Number(item.restSec) || ex.restSec || 12),
          note: item.note || ''
        });
      }
    });

    if (!this.queue.length) return;

    this.stepIndex = 0;
    this.paused = false;
    const dbox = document.getElementById('wk-diagram-box');
    if (dbox) dbox.dataset.renderedExId = '';
    this._showActiveStage();
    this._enterPhase('prep', 4);
    this._startTicker();
  }

  stop() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }

  _startTicker() {
    this.stop();
    this.intervalId = setInterval(() => {
      if (this.paused) return;
      this.remaining -= 1;
      if (this.remaining > 0 && this.remaining <= 3) {
        this.beep(520, 0.08, 'sine', 0.1);
      }
      if (this.remaining <= 0) {
        this._advancePhase();
      } else {
        this._renderTimerUI();
      }
    }, 1000);
  }

  _enterPhase(phase, seconds) {
    this.phase = phase;
    this.phaseTotal = Math.max(1, seconds);
    this.remaining = seconds;
    this._renderStepUI();
    this._renderTimerUI();
  }

  _advancePhase() {
    const cur = this.queue[this.stepIndex];
    if (!cur) {
      this._finishAll();
      return;
    }
    if (this.phase === 'prep') {
      this.playStartCue();
      this._enterPhase('work', cur.durationSec);
    } else if (this.phase === 'work') {
      if (this.stepIndex < this.queue.length - 1) {
        this.playRestCue();
        this._enterPhase('rest', cur.restSec);
      } else {
        this._finishAll();
      }
    } else if (this.phase === 'rest') {
      this.stepIndex += 1;
      if (this.stepIndex >= this.queue.length) {
        this._finishAll();
      } else {
        this.playStartCue();
        this._enterPhase('work', this.queue[this.stepIndex].durationSec);
      }
    }
  }

  togglePause() {
    this.paused = !this.paused;
    const playBtn = document.getElementById('wk-play-btn');
    if (playBtn) playBtn.textContent = this.paused ? '再開する' : '一時停止';
  }

  addSeconds(sec = 10) {
    this.remaining += sec;
    this.phaseTotal = Math.max(this.phaseTotal, this.remaining);
    this._renderTimerUI();
  }

  next() {
    if (this.phase === 'prep') {
      this.playStartCue();
      this._enterPhase('work', this.queue[this.stepIndex].durationSec);
      return;
    }
    if (this.stepIndex < this.queue.length - 1) {
      this.stepIndex += 1;
      this.playStartCue();
      this._enterPhase('prep', 3);
    } else {
      this._finishAll();
    }
  }

  prev() {
    if (this.stepIndex > 0) {
      this.stepIndex -= 1;
      this._enterPhase('prep', 3);
    } else {
      this._enterPhase('prep', 4);
    }
  }

  _showActiveStage() {
    document.getElementById('workout-modal').classList.remove('hidden');
    document.getElementById('wk-active-stage').classList.remove('hidden');
    document.getElementById('wk-complete-stage').classList.add('hidden');
    document.getElementById('wk-feeling-card').classList.remove('hidden');
    document.getElementById('wk-feedback-card').classList.add('hidden');
    const playBtn = document.getElementById('wk-play-btn');
    if (playBtn) playBtn.textContent = '一時停止';
    this.syncSoundIcon();
  }

  syncSoundIcon() {
    const btn = document.getElementById('wk-sound-btn');
    if (btn) btn.textContent = this.getSoundEnabled() ? '🔊' : '🔇';
  }

  _renderStepUI() {
    const cur = this.queue[this.stepIndex];
    if (!cur) return;
    const nextItem = this.queue[this.stepIndex + 1];
    const displayItem = this.phase === 'rest' && nextItem ? nextItem : cur;
    const ex = displayItem.ex;
    const areaName = AREA_MAP[ex.area]?.name || '全身';
    const kindLabel = ex.kind === 'stretch' ? 'ストレッチ' : '筋トレ';

    const pct = Math.round(((this.stepIndex + (this.phase === 'rest' ? 0.8 : 0.2)) / this.queue.length) * 100);
    document.getElementById('wk-progress-fill').style.width = `${Math.min(100, pct)}%`;

    document.getElementById('wk-step-counter').textContent =
      `種目 ${displayItem.exIdx + 1} / ${displayItem.totalEx} ・ セット ${displayItem.setNum} / ${displayItem.totalSets}`;

    const badge = document.getElementById('wk-phase-badge');
    badge.className = 'wk-phase-badge';
    if (this.phase === 'prep') {
      badge.textContent = '姿勢を準備';
    } else if (this.phase === 'work') {
      badge.textContent = ex.kind === 'stretch' ? 'じんわり伸ばす' : 'トレーニング中';
      badge.classList.add('work');
    } else {
      badge.textContent = '休憩・次を準備';
      badge.classList.add('rest');
    }

    document.getElementById('wk-ex-name').textContent =
      this.phase === 'rest' && nextItem ? `次：${ex.name}` : ex.name;
    const eqText = ex.equipment && ex.equipment !== 'none' ? ` ・ 🏋️ ${EQUIPMENT_MAP[ex.equipment]?.short}` : '';
    document.getElementById('wk-ex-sub').textContent =
      `${areaName} / ${kindLabel}${eqText}${displayItem.reps ? ` ・ 目安 ${displayItem.reps}` : ''}`;

    const diagramBox = document.getElementById('wk-diagram-box');
    if (diagramBox.dataset.renderedExId !== ex.id) {
      diagramBox.dataset.renderedExId = ex.id;
      renderMultiViewDiagram(ex, diagramBox);
    }
    document.getElementById('wk-breath-guide').textContent = `🌬 呼吸：${ex.breath}`;

    const cuesEl = document.getElementById('wk-cues-list');
    const cues = displayItem.note ? [displayItem.note, ...ex.cues] : ex.cues;
    cuesEl.innerHTML = cues.slice(0, 3).map((c) => `<li>${c}</li>`).join('');
  }

  _renderTimerUI() {
    const mins = Math.floor(Math.max(0, this.remaining) / 60);
    const secs = Math.max(0, this.remaining) % 60;
    document.getElementById('wk-timer-digits').textContent =
      `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

    const cur = this.queue[this.stepIndex];
    const subEl = document.getElementById('wk-timer-sub');
    if (this.phase === 'prep') {
      subEl.textContent = 'まもなくスタート';
    } else if (this.phase === 'rest') {
      subEl.textContent = '水分＆呼吸を整える';
    } else {
      subEl.textContent = cur?.reps ? `目安 ${cur.reps}` : 'フォームを意識して';
    }

    const ring = document.getElementById('wk-ring-progress');
    const ringClasses = ['ring-progress'];
    if (this.phase === 'prep') ringClasses.push('prep');
    if (this.phase === 'rest') ringClasses.push('rest');
    ring.setAttribute('class', ringClasses.join(' '));

    const ratio = Math.max(0, Math.min(1, this.remaining / this.phaseTotal));
    ring.style.strokeDasharray = `${RING_CIRCUMFERENCE}`;
    ring.style.strokeDashoffset = `${RING_CIRCUMFERENCE * (1 - ratio)}`;
  }

  _finishAll() {
    this.stop();
    this.playFinishFanfare();
    document.getElementById('wk-progress-fill').style.width = '100%';
    document.getElementById('wk-active-stage').classList.add('hidden');
    document.getElementById('wk-complete-stage').classList.remove('hidden');

    const elapsedMin = Math.max(1, Math.round((Date.now() - this.startedAt) / 60000));
    const estMin = this.dayPlan?.estMinutes || elapsedMin;
    document.getElementById('wk-complete-summary').textContent =
      `「${this.dayPlan?.title || '今日のメニュー'}」（${this.dayPlan?.exercises?.length || 0}種目・約${estMin}分）をやり切りました！`;

    if (this.onComplete) {
      this.onComplete({
        dayPlan: this.dayPlan,
        durationMin: estMin
      });
    }
  }
}
