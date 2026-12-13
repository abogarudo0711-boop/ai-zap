// 40代男性向け 栄養目標（カロリー＆PFC）計算・写真軽量圧縮・クイック定番食・内蔵食事AIエンジン

export const DIET_GOALS = [
  { id: 'lean', label: 'ゆる引き締め（おすすめ）', desc: '筋肉を守りながらお腹周りの体脂肪をムリなく落とす', calOffset: -250, pPerKg: 1.6, fRatio: 0.25 },
  { id: 'cut', label: 'しっかり減量', desc: '脂質と夜の糖質を抑えて体重・ウエストを本気で絞る', calOffset: -450, pPerKg: 1.8, fRatio: 0.22 },
  { id: 'bulk', label: '筋肉・体力アップ', desc: '筋トレ・懸垂の効果を最大化する高タンパク設計', calOffset: +200, pPerKg: 1.9, fRatio: 0.25 },
  { id: 'maintain', label: '現状維持・健康重視', desc: '疲れにくい体と健康診断の数値改善を両立', calOffset: 0, pPerKg: 1.4, fRatio: 0.27 }
];

export const DIET_GOAL_MAP = Object.fromEntries(DIET_GOALS.map((g) => [g.id, g]));

export const MEAL_SLOTS = [
  { id: 'breakfast', label: '朝食', icon: '🌅' },
  { id: 'lunch', label: '昼食', icon: '☀️' },
  { id: 'dinner', label: '夕食', icon: '🌙' },
  { id: 'snack', label: '間食・晩酌', icon: '🥃' }
];

export const MEAL_SLOT_MAP = Object.fromEntries(MEAL_SLOTS.map((s) => [s.id, s]));

export const MEAL_SITUATIONS = [
  { id: 'convenience', label: 'コンビニで買う', icon: '🏪' },
  { id: 'home', label: '簡単自炊・家飯', icon: '🍳' },
  { id: 'eating_out', label: '外食・居酒屋', icon: '🍽' },
  { id: 'late_night', label: '帰宅が遅い夜', icon: '🌙' }
];

// 40代男性のリアルなワンタップ定番クイック登録
export const QUICK_MEAL_PRESETS = [
  { title: 'ホエイプロテイン（水割り1杯）', calories: 120, protein: 22, fat: 2, carbs: 4, slot: 'snack' },
  { title: 'コンビニ・サラダチキン', calories: 115, protein: 24, fat: 1, carbs: 1, slot: 'lunch' },
  { title: 'ゆで卵 2個', calories: 150, protein: 13, fat: 10, carbs: 1, slot: 'breakfast' },
  { title: 'サバ水煮缶（1/2缶）', calories: 180, protein: 17, fat: 12, carbs: 0, slot: 'dinner' },
  { title: '鮭おにぎり 1個', calories: 180, protein: 5, fat: 1, carbs: 38, slot: 'lunch' },
  { title: '納豆ご飯＋味噌汁', calories: 410, protein: 18, fat: 9, carbs: 64, slot: 'breakfast' },
  { title: '焼き魚定食（ご飯並・味噌汁）', calories: 630, protein: 35, fat: 16, carbs: 82, slot: 'lunch' },
  { title: 'ハイボール 1杯（糖質ゼロ）', calories: 70, protein: 0, fat: 0, carbs: 0, slot: 'snack' }
];

/**
 * ユーザーの体格・目標から1日の推奨カロリー＆PFCを算出
 */
export function calculateNutritionTargets(state) {
  const p = state.profile || {};
  const goal = DIET_GOAL_MAP[p.dietGoal] || DIET_GOAL_MAP.lean;
  const latestWeight = state.bodyLogs?.length
    ? [...state.bodyLogs].reverse().find((b) => b.weight)?.weight
    : null;
  const weightKg = Number(latestWeight) || 72;

  // 40代男性の現実的な維持カロリー目安（体重 × 29〜31kcal）
  const activityFactor = p.fitnessLevel === 'active' ? 31 : p.fitnessLevel === 'moderate' ? 30 : 29;
  const ageAdjust = p.ageGroup === '50+' ? -80 : p.ageGroup === '30s' ? +60 : 0;
  const maintCal = Math.round(weightKg * activityFactor + ageAdjust);

  const autoCal = Math.max(1550, Math.min(2800, Math.round((maintCal + goal.calOffset) / 50) * 50));
  const calories = p.calorieTarget ? Number(p.calorieTarget) : autoCal;

  const autoProtein = Math.max(85, Math.min(180, Math.round((weightKg * goal.pPerKg) / 5) * 5));
  const protein = p.proteinTarget ? Number(p.proteinTarget) : autoProtein;

  const fat = Math.max(38, Math.round((calories * goal.fRatio) / 9));
  const carbs = Math.max(80, Math.round((calories - protein * 4 - fat * 9) / 4));

  return {
    calories,
    protein,
    fat,
    carbs,
    goalLabel: goal.label,
    weightBasis: weightKg,
    isAuto: !p.calorieTarget
  };
}

/**
 * 食事写真をブラウザ内Canvasで自動リサイズ＆JPEG軽量圧縮（プライバシー保護＆高速送信）
 */
export function compressMealImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('写真の読み込みに失敗しました'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('画像ファイルとして読み込めませんでした'));
      img.onload = () => {
        try {
          // 1. AI解析用（長辺最大768px）
          const aiDataUrl = drawResized(img, 768, 0.78);
          const aiBase64 = aiDataUrl.split(',')[1] || '';

          // 2. ローカル保存サムネ用（長辺最大220px、約12KB）
          const thumbDataUrl = drawResized(img, 220, 0.62);

          resolve({
            aiBase64,
            mimeType: 'image/jpeg',
            previewDataUrl: aiDataUrl,
            thumbDataUrl
          });
        } catch (err) {
          reject(err);
        }
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function drawResized(img, maxSide, quality) {
  const ratio = Math.min(1, maxSide / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * ratio));
  const h = Math.max(1, Math.round(img.height * ratio));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#0b1120';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  return canvas.toDataURL('image/jpeg', quality);
}

// ==================== 内蔵スマートAI：テキスト・写真デモ推定 ====================
const FOOD_DICTIONARY = [
  { keys: ['ラーメン', 'らーめん', 'つけ麺', '家系'], name: 'ラーメン', cal: 780, p: 24, f: 28, c: 96 },
  { keys: ['牛丼', '豚丼'], name: '牛丼（並）', cal: 690, p: 22, f: 22, c: 98 },
  { keys: ['カツ丼', 'かつ丼', 'とんかつ', 'トンカツ'], name: 'とんかつ・カツ丼', cal: 890, p: 32, f: 36, c: 102 },
  { keys: ['カレー', 'かれー'], name: 'カレーライス', cal: 760, p: 18, f: 24, c: 112 },
  { keys: ['パスタ', 'スパゲティ', 'ナポリタン', 'カルボナーラ'], name: 'パスタ', cal: 680, p: 22, f: 22, c: 92 },
  { keys: ['うどん', 'そば', '蕎麦'], name: 'そば・うどん', cal: 410, p: 15, f: 4, c: 76 },
  { keys: ['焼き魚', '焼魚', '焼き鮭', '焼鮭', '塩鮭', 'サバ塩', 'さば塩', 'ほっけ', '定食'], name: '焼き魚定食', cal: 620, p: 35, f: 16, c: 82 },
  { keys: ['刺身', '海鮮丼', '寿司', 'すし'], name: '刺身・海鮮', cal: 520, p: 32, f: 11, c: 68 },
  { keys: ['唐揚げ', 'からあげ', 'から揚げ', 'フライ'], name: '唐揚げ', cal: 420, p: 24, f: 26, c: 22 },
  { keys: ['焼肉', 'ステーキ', 'ハンバーグ'], name: '肉メイン料理', cal: 640, p: 36, f: 34, c: 38 },
  { keys: ['サラダチキン', '鶏むね', 'とりむね', '蒸し鶏'], name: 'サラダチキン', cal: 120, p: 24, f: 2, c: 2 },
  { keys: ['おにぎり', 'おむすび'], name: 'おにぎり', cal: 185, p: 5, f: 2, c: 38 },
  { keys: ['サラダ', '野菜', 'ブロッコリー'], name: 'サラダ・野菜', cal: 85, p: 3, f: 4, c: 9 },
  { keys: ['味噌汁', 'みそ汁', 'スープ'], name: '味噌汁・スープ', cal: 55, p: 3, f: 1, c: 7 },
  { keys: ['卵', 'たまご', '玉子', 'ゆで卵', '目玉焼き'], name: '卵料理', cal: 90, p: 7, f: 6, c: 1 },
  { keys: ['納豆'], name: '納豆', cal: 100, p: 8, f: 5, c: 6 },
  { keys: ['豆腐', '冷奴'], name: '豆腐', cal: 95, p: 8, f: 5, c: 3 },
  { keys: ['ご飯', 'ごはん', '白米', '玄米'], name: 'ご飯（並）', cal: 250, p: 4, f: 1, c: 56 },
  { keys: ['パン', 'トースト', 'サンドイッチ'], name: 'パン・サンドイッチ', cal: 290, p: 10, f: 10, c: 40 },
  { keys: ['プロテイン'], name: 'プロテイン', cal: 120, p: 22, f: 2, c: 4 },
  { keys: ['ヨーグルト', 'オイコス'], name: 'ヨーグルト', cal: 100, p: 10, f: 1, c: 12 },
  { keys: ['バナナ', 'りんご'], name: 'フルーツ', cal: 90, p: 1, f: 0, c: 22 },
  { keys: ['焼き鳥', 'やきとり'], name: '焼き鳥（3本）', cal: 260, p: 26, f: 14, c: 4 },
  { keys: ['枝豆'], name: '枝豆', cal: 110, p: 9, f: 5, c: 7 },
  { keys: ['ビール', '生ビール', '缶ビール'], name: 'ビール（1杯）', cal: 145, p: 1, f: 0, c: 11 },
  { keys: ['ハイボール', '焼酎', 'レモンサワー'], name: 'ハイボール・蒸留酒', cal: 75, p: 0, f: 0, c: 1 },
  { keys: ['餃子', 'ぎょうざ'], name: '餃子（5個）', cal: 290, p: 11, f: 15, c: 28 },
  { keys: ['弁当', '幕の内'], name: 'お弁当', cal: 720, p: 26, f: 22, c: 102 }
];

export function estimateMealBuiltin(description = '', hasPhoto = false) {
  const text = String(description || '').trim();
  const matched = [];
  let cal = 0, p = 0, f = 0, c = 0;

  for (const item of FOOD_DICTIONARY) {
    if (item.keys.some((k) => text.includes(k))) {
      // 「2個」「2杯」などの個数掛け算を簡易認識
      let mult = 1;
      for (const k of item.keys) {
        const re = new RegExp(`${k}[^0-9０-９]{0,3}([2-4２-４])`);
        const m = text.match(re);
        if (m) {
          mult = Number(m[1].replace(/[２-４]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))) || 1;
          break;
        }
      }
      cal += item.cal * mult;
      p += item.p * mult;
      f += item.f * mult;
      c += item.c * mult;
      matched.push(`${item.name}${mult > 1 ? `×${mult}` : ''}（約${item.cal * mult}kcal）`);
    }
  }

  if (!matched.length) {
    cal = hasPhoto ? 580 : 520;
    p = 26;
    f = 18;
    c = 66;
    matched.push(hasPhoto ? '写真から仮推定（数値は自由に微調整できます）' : '標準的な1食として推定');
  }

  let coachNote = '';
  if (hasPhoto) {
    coachNote = '内蔵AIモードのため仮推定で表示しています。設定タブでGASまたはGemini APIキーを繋ぐと、写真に写った料理・量・食材を自動で高精度解析します📷';
  } else if (p >= 28 && f <= 22) {
    coachNote = '高タンパク＆脂質ひかえめの素晴らしい選択です！筋肉を守りながらお腹を引き締める理想的な食事ですね💪';
  } else if (f >= 28) {
    coachNote = '少し脂質が高めですが問題なし！次の食事で「魚・鶏むね・豆腐・汁物」を選ぶと1日トータルで綺麗に整います👍';
  } else if (p < 18) {
    coachNote = 'タンパク質がやや少なめなので、ゆで卵・サラダチキン・プロテイン・納豆を1品足すと40代の代謝がグッと上がります！';
  } else {
    coachNote = 'バランスの良い食事です！ゆっくり噛んで食べると満腹感も続いて夜の食べすぎを防げますよ。';
  }

  return {
    title: text || (hasPhoto ? '写真で記録した食事' : '食事記録'),
    calories: Math.round(cal),
    protein: Math.round(p),
    fat: Math.round(f),
    carbs: Math.round(c),
    items: matched,
    coachNote,
    source: hasPhoto ? '内蔵AI（仮推定）' : '内蔵スマートAI'
  };
}

/**
 * 状況別・残りカロリー＆運動連動の内蔵食事提案
 */
export function suggestMealsBuiltin(state, { situation = 'convenience', remainingCal = 650, remainingProtein = 40, todayWorkoutType = 'strength' }) {
  const isTrainingDay = todayWorkoutType === 'strength' || todayWorkoutType === 'hybrid';
  const lowCal = remainingCal < 480;

  const bank = {
    convenience: [
      {
        name: 'サラダチキン＋鮭おにぎり＋具だくさん豚汁',
        calories: lowCal ? 410 : 530,
        protein: 34,
        fat: 10,
        carbs: lowCal ? 45 : 72,
        reason: isTrainingDay ? '筋トレ後の筋合成に効く高タンパク＋吸収のよい糖質の鉄板コンビニセット！' : '脂質を抑えつつ温かい汁物で満足感バツグンの定番組み合わせ。'
      },
      {
        name: 'サバの塩焼きパック＋豆腐そうめん風＋ゆで卵',
        calories: 460,
        protein: 36,
        fat: 21,
        carbs: 28,
        reason: '40代の血管と内臓脂肪ケアに効く青魚の良質脂質（EPA/DHA）＆糖質控えめ構成。'
      },
      {
        name: 'グリルチキン弁当（ご飯少し残す）＋海藻サラダ',
        calories: 560,
        protein: 35,
        fat: 15,
        carbs: 68,
        reason: 'ガッツリ食べた満足感をキープしながら1食600kcal以下に収められます。'
      }
    ],
    home: [
      {
        name: '鶏むね肉のネギ塩ソテー＋具だくさん味噌汁＋ご飯小',
        calories: lowCal ? 440 : 560,
        protein: 42,
        fat: 12,
        carbs: lowCal ? 42 : 66,
        reason: 'フライパン1つで10分！タンパク質40g超えで懸垂や筋トレの成果を底上げします。'
      },
      {
        name: 'サバ水煮缶とキムチの納豆豆腐丼（ご飯軽め）',
        calories: 510,
        protein: 34,
        fat: 17,
        carbs: 54,
        reason: '火を使わず3分で完成！発酵食品×青魚で腸内環境と代謝をダブルサポート。'
      },
      {
        name: '豚しゃぶ＆たっぷり温野菜（ポン酢）＋冷奴',
        calories: 430,
        protein: 32,
        fat: 18,
        carbs: 26,
        reason: '豚肉のビタミンB1が40代の疲労回復を強力に後押し。夜でも重くならない神メニュー。'
      }
    ],
    eating_out: [
      {
        name: '大戸屋・定食系：しまほっけ／鮭の塩焼き定食（五穀米少なめ）',
        calories: 610,
        protein: 38,
        fat: 18,
        carbs: 72,
        reason: '外食で迷ったら「焼き魚定食」一択！揚げ物を避けるだけで400kcal以上セーブできます。'
      },
      {
        name: '居酒屋モード：刺身盛り＋焼き鳥（塩3本）＋枝豆＋ハイボール',
        calories: 590,
        protein: 46,
        fat: 19,
        carbs: 24,
        reason: '付き合いを楽しみながら太らない黄金オーダー！締めのラーメンだけ控えれば完璧です🍺'
      },
      {
        name: 'そば屋・ファスト系：肉そば or かけそば＋温泉卵＋鶏天1個',
        calories: 540,
        protein: 24,
        fat: 13,
        carbs: 78,
        reason: 'ラーメンをそばに変えるだけで脂質を半分以下にカットできます。'
      }
    ],
    late_night: [
      {
        name: '豆腐と卵の鶏ガラスープ＋サラダチキンほぐし',
        calories: 290,
        protein: 34,
        fat: 9,
        carbs: 14,
        reason: '21時以降の帰宅でも胃に負担ゼロ＆脂肪になりにくい！温まって睡眠の質もUP。'
      },
      {
        name: 'おでん（大根・卵・牛すじ・ちくわぶ抜き・こんにゃく）',
        calories: 320,
        protein: 24,
        fat: 8,
        carbs: 28,
        reason: '深夜のコンビニ最強の味方。高タンパク＆低脂質で翌朝の胃もたれゼロ！'
      },
      {
        name: 'ギリシャヨーグルト（オイコス等）＋プロテインor素焼きナッツ少量',
        calories: 240,
        protein: 26,
        fat: 7,
        carbs: 18,
        reason: '疲れて何も作りたくない夜の最終兵器。寝ている間の筋肉分解を防ぎます。'
      }
    ]
  };

  const sitLabel = MEAL_SITUATIONS.find((s) => s.id === situation)?.label || 'おすすめ';
  const summary =
    remainingCal <= 100
      ? `今日の目標カロリーにほぼ到達しています。ここからは温かい汁物や高タンパク・超低脂質の軽めメニューで整えましょう！（残りタンパク質目安 ${Math.max(0, remainingProtein)}g）`
      : `今日の残り目安は 約${remainingCal}kcal・タンパク質あと${Math.max(0, remainingProtein)}g です。${isTrainingDay ? '筋トレ日なのでタンパク質多めを意識した' : 'コンディショニング日に合う'}「${sitLabel}」3案を選びました！`;

  return {
    situation,
    summary,
    options: bank[situation] || bank.convenience,
    source: '内蔵スマートAI'
  };
}
