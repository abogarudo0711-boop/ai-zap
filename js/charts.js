// 完全オフライン対応・高解像度SVGチャート、継続カレンダー、部位別バランス可視化
import { AREAS, AREA_MAP } from './exercises.js';
import { getTodayStr } from './storage.js';

export function renderCalendar(gridEl, titleEl, year, month, workoutLogs) {
  titleEl.textContent = `${year}年${month + 1}月`;
  const doneMap = new Map();
  for (const l of workoutLogs) {
    doneMap.set(l.date, (doneMap.get(l.date) || 0) + 1);
  }

  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  const startOffset = firstDay.getDay() === 0 ? 6 : firstDay.getDay() - 1; // 月曜始まり
  const todayStr = getTodayStr();

  const cells = [];
  for (let i = 0; i < startOffset; i++) {
    cells.push('<div class="cal-cell empty"></div>');
  }
  for (let d = 1; d <= lastDay.getDate(); d++) {
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const isToday = dateStr === todayStr;
    const isDone = doneMap.has(dateStr);
    const cls = ['cal-cell', isToday ? 'today' : '', isDone ? 'done' : ''].filter(Boolean).join(' ');
    cells.push(`<div class="${cls}" title="${dateStr}${isDone ? ' 達成' : ''}">${d}</div>`);
  }
  gridEl.innerHTML = cells.join('');
}

export function renderBodyChart(containerEl, summaryEl, bodyLogs, metric = 'weight', targetVal = null) {
  const unit = metric === 'weight' ? 'kg' : 'cm';
  const color = metric === 'weight' ? '#2dd4bf' : '#fbbf24';
  const points = (bodyLogs || [])
    .filter((b) => b[metric] != null && !Number.isNaN(Number(b[metric])))
    .slice(-14);

  if (!points.length) {
    summaryEl.innerHTML = `<span class="chart-pill">まだ${metric === 'weight' ? '体重' : 'ウエスト'}記録がありません</span>`;
    containerEl.innerHTML = `
      <div class="chart-empty">
        <p>ホーム画面の「今日の体重・ウエスト記録」から数値を入力すると、ここに推移グラフが描かれます📈</p>
      </div>
    `;
    return;
  }

  const first = Number(points[0][metric]);
  const latest = Number(points[points.length - 1][metric]);
  const diffFirst = Number((latest - first).toFixed(1));
  const diffStr = diffFirst > 0 ? `+${diffFirst}${unit}` : `${diffFirst}${unit}`;
  const isDown = diffFirst < 0;

  let summaryHTML = `<span class="chart-pill">最新 <strong>${latest.toFixed(1)}${unit}</strong></span>`;
  if (points.length >= 2) {
    summaryHTML += `<span class="chart-pill ${isDown ? 'down' : ''}">初回比 ${diffStr}</span>`;
  }
  if (targetVal) {
    const remain = Number((latest - Number(targetVal)).toFixed(1));
    summaryHTML += `<span class="chart-pill">目標まで ${remain > 0 ? `あと${remain}` : '達成🎉'}${remain > 0 ? unit : ''}</span>`;
  }
  summaryEl.innerHTML = summaryHTML;

  // SVG dimensions
  const W = 380;
  const H = 185;
  const padL = 42;
  const padR = 18;
  const padT = 18;
  const padB = 30;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;

  const vals = points.map((p) => Number(p[metric]));
  if (targetVal) vals.push(Number(targetVal));
  let minV = Math.min(...vals);
  let maxV = Math.max(...vals);
  const spread = Math.max(1.5, maxV - minV);
  minV = Math.floor((minV - spread * 0.25) * 2) / 2;
  maxV = Math.ceil((maxV + spread * 0.25) * 2) / 2;
  if (maxV === minV) maxV = minV + 2;

  const xOf = (idx) => (points.length === 1 ? padL + innerW / 2 : padL + (innerW * idx) / (points.length - 1));
  const yOf = (val) => padT + innerH - ((val - minV) / (maxV - minV)) * innerH;

  // Horizontal grid lines (3 levels)
  const ticks = [minV, (minV + maxV) / 2, maxV];
  const gridSVG = ticks
    .map((t) => {
      const y = yOf(t).toFixed(1);
      return `
        <line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="rgba(148,163,184,0.16)" stroke-dasharray="3 3"/>
        <text x="${padL - 7}" y="${Number(y) + 4}" fill="#64748b" font-size="10" text-anchor="end">${t.toFixed(1)}</text>
      `;
    })
    .join('');

  // Target line
  let targetSVG = '';
  if (targetVal && Number(targetVal) >= minV && Number(targetVal) <= maxV) {
    const ty = yOf(Number(targetVal)).toFixed(1);
    targetSVG = `
      <line x1="${padL}" y1="${ty}" x2="${W - padR}" y2="${ty}" stroke="#f59e0b" stroke-width="1.4" stroke-dasharray="5 4" opacity="0.8"/>
      <text x="${W - padR}" y="${Number(ty) - 4}" fill="#fbbf24" font-size="10" font-weight="700" text-anchor="end">目標 ${Number(targetVal).toFixed(1)}</text>
    `;
  }

  const coords = points.map((p, i) => ({ x: xOf(i), y: yOf(Number(p[metric])), p }));
  const linePath = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ');
  const areaPath =
    coords.length >= 2
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padT + innerH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padT + innerH).toFixed(1)} Z`
      : '';

  const dotsSVG = coords
    .map((c, idx) => {
      const isLast = idx === coords.length - 1;
      const showLabel = idx === 0 || isLast || (points.length <= 7 && idx % 2 === 0);
      const md = c.p.date.slice(5).replace('-', '/');
      return `
        <circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="${isLast ? 5 : 3.5}" fill="${isLast ? '#ffffff' : color}" stroke="${color}" stroke-width="${isLast ? 2.5 : 1.5}"/>
        ${isLast ? `<text x="${Math.min(W - 22, c.x).toFixed(1)}" y="${Math.max(12, c.y - 9).toFixed(1)}" fill="#f8fafc" font-size="10.5" font-weight="800" text-anchor="middle">${Number(c.p[metric]).toFixed(1)}</text>` : ''}
        ${showLabel ? `<text x="${c.x.toFixed(1)}" y="${H - 8}" fill="#94a3b8" font-size="10" text-anchor="middle">${md}</text>` : ''}
      `;
    })
    .join('');

  const gradId = `chartGrad_${metric}`;
  containerEl.innerHTML = `
    <svg viewBox="0 0 ${W} ${H}" width="100%" height="185" role="img" aria-label="${metric === 'weight' ? '体重' : 'ウエスト'}推移グラフ">
      <defs>
        <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${color}" stop-opacity="0.32"/>
          <stop offset="100%" stop-color="${color}" stop-opacity="0.0"/>
        </linearGradient>
      </defs>
      ${gridSVG}
      ${targetSVG}
      ${areaPath ? `<path d="${areaPath}" fill="url(#${gradId})"/>` : ''}
      ${coords.length >= 2 ? `<path d="${linePath}" fill="none" stroke="${color}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>` : ''}
      ${dotsSVG}
    </svg>
  `;
}

export function renderAreaBalance(containerEl, workoutLogs, focusAreas = []) {
  const counts = Object.fromEntries(AREAS.map((a) => [a.id, 0]));
  for (const log of workoutLogs) {
    for (const a of log.areas || []) {
      if (counts[a] !== undefined) counts[a] += 1;
    }
  }
  const maxCount = Math.max(1, ...Object.values(counts));
  const sorted = [...AREAS].sort((a, b) => {
    const af = focusAreas.includes(a.id) ? 1 : 0;
    const bf = focusAreas.includes(b.id) ? 1 : 0;
    return counts[b.id] - counts[a.id] || bf - af;
  });

  containerEl.innerHTML = sorted
    .map((area) => {
      const cnt = counts[area.id];
      const pct = Math.round((cnt / maxCount) * 100);
      const isFocus = focusAreas.includes(area.id);
      return `
        <div class="area-bar-row">
          <div class="area-bar-labels">
            <span>${area.name} ${isFocus ? '<small class="accent-teal">★目標</small>' : ''}</span>
            <span>${cnt}回</span>
          </div>
          <div class="area-bar-track">
            <div class="area-bar-fill" style="width:${cnt === 0 ? 4 : pct}%; background:${area.color}"></div>
          </div>
        </div>
      `;
    })
    .join('');
}

export function getAreaShortLabel(id) {
  return AREA_MAP[id]?.short || id;
}

/**
 * 直近7日間の摂取カロリー推移バーチャート（目標ライン付き）
 */
export function renderCalorieChart(containerEl, summaryEl, mealLogs, targetCal = 1950, targetProtein = 115) {
  const today = new Date();
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const dt = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const d = String(dt.getDate()).padStart(2, '0');
    const dateStr = `${y}-${m}-${d}`;
    const list = (mealLogs || []).filter((ml) => ml.date === dateStr);
    const cal = list.reduce((s, x) => s + (Number(x.calories) || 0), 0);
    const p = list.reduce((s, x) => s + (Number(x.protein) || 0), 0);
    days.push({ dateStr, label: `${Number(m)}/${Number(d)}`, cal, p });
  }

  const recorded = days.filter((d) => d.cal > 0);
  if (!recorded.length) {
    summaryEl.innerHTML = `<span class="chart-pill">目標目安 ${targetCal} kcal / 日</span>`;
    containerEl.innerHTML = `
      <div class="chart-empty">
        <p>「🍽 食事」タブから写真やテキストで食事を記録すると、直近7日間のカロリー＆タンパク質推移が表示されます📊</p>
      </div>
    `;
    return;
  }

  const avgCal = Math.round(recorded.reduce((s, d) => s + d.cal, 0) / recorded.length);
  const avgP = Math.round(recorded.reduce((s, d) => s + d.p, 0) / recorded.length);
  summaryEl.innerHTML = `
    <span class="chart-pill ${avgCal <= targetCal ? 'down' : ''}">平均 <strong>${avgCal}kcal</strong> / 目標${targetCal}</span>
    <span class="chart-pill">平均タンパク質 <strong>${avgP}g</strong> / 目標${targetProtein}g</span>
  `;

  const W = 380;
  const H = 175;
  const padL = 42;
  const padR = 14;
  const padT = 18;
  const padB = 28;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;

  const maxV = Math.max(targetCal * 1.2, ...days.map((d) => d.cal), 1600);
  const yOf = (v) => padT + innerH - (v / maxV) * innerH;
  const barStep = innerW / 7;
  const barW = Math.min(28, barStep * 0.56);

  const ty = yOf(targetCal).toFixed(1);
  const barsSVG = days
    .map((d, i) => {
      const cx = padL + barStep * i + barStep / 2;
      const x = cx - barW / 2;
      const y = yOf(d.cal);
      const h = Math.max(d.cal > 0 ? 4 : 0, padT + innerH - y);
      const over = d.cal > targetCal * 1.05;
      const fill = d.cal === 0 ? 'rgba(148,163,184,0.12)' : over ? '#f59e0b' : '#2dd4bf';
      return `
        <rect x="${x.toFixed(1)}" y="${(d.cal ? y : padT + innerH - 3).toFixed(1)}" width="${barW.toFixed(1)}" height="${(d.cal ? h : 3).toFixed(1)}" rx="5" fill="${fill}" opacity="${d.cal ? 0.9 : 0.4}"/>
        ${d.cal > 0 ? `<text x="${cx.toFixed(1)}" y="${Math.max(12, y - 4).toFixed(1)}" fill="#cbd5e1" font-size="9.5" font-weight="700" text-anchor="middle">${d.cal}</text>` : ''}
        <text x="${cx.toFixed(1)}" y="${H - 8}" fill="#94a3b8" font-size="9.5" text-anchor="middle">${d.label}</text>
      `;
    })
    .join('');

  containerEl.innerHTML = `
    <svg viewBox="0 0 ${W} ${H}" width="100%" height="175" role="img" aria-label="直近7日間の摂取カロリー推移">
      <line x1="${padL}" y1="${padT + innerH}" x2="${W - padR}" y2="${padT + innerH}" stroke="rgba(148,163,184,0.2)"/>
      <line x1="${padL}" y1="${ty}" x2="${W - padR}" y2="${ty}" stroke="#fbbf24" stroke-width="1.5" stroke-dasharray="5 4"/>
      <text x="${padL - 5}" y="${Number(ty) + 3.5}" fill="#fbbf24" font-size="9.5" font-weight="700" text-anchor="end">${targetCal}</text>
      ${barsSVG}
    </svg>
  `;
}
