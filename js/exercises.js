// 40代男性向け 気になる部位・関節ケア・所持トレーニング道具マスター & 厳選35種目ライブラリ

export const AREAS = [
  { id: 'belly', name: 'お腹・体幹', short: 'お腹', desc: 'ぽっこりお腹・内臓脂肪ケア', color: '#14b8a6' },
  { id: 'shoulder', name: '肩・首', short: '肩・首', desc: '肩こり・巻き肩・猫背リセット', color: '#38bdf8' },
  { id: 'back', name: '腰・背中', short: '腰・背中', desc: '腰痛予防・背中の張り緩和・姿勢UP', color: '#818cf8' },
  { id: 'hip', name: '股関節・下半身', short: '股関節・脚', desc: '硬さ解消・基礎代謝＆下半身強化', color: '#f59e0b' },
  { id: 'upper', name: '胸・腕', short: '胸・腕', desc: 'Tシャツの似合う厚い胸板と腕', color: '#fb7185' },
  { id: 'recovery', name: '全身リカバリー', short: '全身回復', desc: '疲労回復・呼吸改善・ぐっすり睡眠', color: '#34d399' }
];

export const AREA_MAP = Object.fromEntries(AREAS.map((a) => [a.id, a]));

export const JOINT_CARE_OPTIONS = [
  { id: 'none', label: '特になし' },
  { id: 'lower_back', label: '腰に不安' },
  { id: 'knee', label: '膝に不安' },
  { id: 'shoulder', label: '肩に痛み' },
  { id: 'neck', label: '首の張り' }
];

export const EQUIPMENT_OPTIONS = [
  { id: 'none', label: '道具なし（自重のみ）', short: '自重' },
  { id: 'pullup_bar', label: '懸垂バー・ぶら下がり器', short: '懸垂バー' },
  { id: 'dumbbell', label: 'ダンベル', short: 'ダンベル' },
  { id: 'band', label: 'トレーニングチューブ', short: 'チューブ' },
  { id: 'ab_roller', label: '腹筋ローラー', short: '腹筋ローラー' },
  { id: 'foam_roller', label: 'フォームローラー', short: 'ローラー' },
  { id: 'balance_ball', label: 'バランスボール', short: 'ボール' }
];

export const EQUIPMENT_MAP = Object.fromEntries(EQUIPMENT_OPTIONS.map((e) => [e.id, e]));

// 筋肉部位コード（正面・背面アナトミカル図のハイライトに使用）
// abs, obliques, chest, shoulders, biceps, quads, hip_flexors, calves,
// upper_back, lats, lower_back, glutes, hamstrings, triceps, neck
export const MUSCLE_LABELS = {
  abs: '腹直筋・腹横筋（お腹）',
  obliques: '腹斜筋（わき腹）',
  chest: '大胸筋（胸）',
  shoulders: '三角筋（肩）',
  biceps: '上腕二頭筋（力こぶ）',
  triceps: '上腕三頭筋（二の腕）',
  quads: '大腿四頭筋（太もも前）',
  hip_flexors: '腸腰筋（股関節前）',
  calves: '下腿三頭筋（ふくらはぎ）',
  upper_back: '僧帽筋・菱形筋（肩甲骨）',
  lats: '広背筋（背中）',
  lower_back: '脊柱起立筋（腰・体幹背）',
  glutes: '大臀筋・中臀筋（お尻）',
  hamstrings: 'ハムストリングス（太もも裏）',
  neck: '首・胸鎖乳突筋'
};

export const EXERCISES = [
  // ===== お腹・体幹 (belly) =====
  {
    id: 'draw_in',
    name: '仰向けドローイン呼吸',
    area: 'belly',
    kind: 'stretch',
    level: 'beginner',
    equipment: 'none',
    avoidIf: [],
    durationSec: 35,
    reps: null,
    sets: 2,
    restSec: 12,
    pose: 'supine_belly',
    muscles: ['abs', 'lower_back'],
    image: null,
    breath: '鼻から3秒吸い、口から7秒かけておへそを背骨へ薄く引き込む',
    cues: [
      '仰向けで両膝を90度に立て、腰の隙間を軽く埋める',
      '息を吐き切りながら下腹をぺたんこにする意識でキープ',
      '肩や首には力を入れず、お腹の奥（腹横筋）だけを使う'
    ],
    safety: '腰に負担がほぼかからない最強のインナー体幹トレ。腰痛持ちの方でも安心です。'
  },
  {
    id: 'dead_bug',
    name: 'スロー・デッドバグ',
    area: 'belly',
    kind: 'strength',
    level: 'beginner',
    equipment: 'none',
    avoidIf: [],
    durationSec: 40,
    reps: '左右交互8回',
    sets: 2,
    restSec: 15,
    pose: 'dead_bug',
    muscles: ['abs', 'hip_flexors'],
    image: null,
    breath: '手足を伸ばすときに細く吐き、戻すときに吸う',
    cues: [
      '仰向けで両腕を天井へ、膝と股関節を90度に浮かせる',
      '右手と左脚を床ギリギリまでゆっくり伸ばす（反対側も交互に）',
      '動作中ずっと腰が床から浮かないようにお腹で押さえる'
    ],
    safety: '腰が反る場合は足を伸ばす角度を高め（斜め上45度）にして負荷を調整しましょう。'
  },
  {
    id: 'plank_knee',
    name: '体幹プランク（膝つき可）',
    area: 'belly',
    kind: 'strength',
    level: 'moderate',
    equipment: 'none',
    avoidIf: ['shoulder'],
    durationSec: 35,
    reps: null,
    sets: 2,
    restSec: 20,
    pose: 'plank',
    muscles: ['abs', 'obliques', 'glutes', 'shoulders'],
    image: './images/ex_plank.jpg',
    imageCaption: '左：側面（頭〜かかと一直線） ／ 右：斜め前（肘の位置と体幹固定）',
    breath: '息を止めず、一定リズムで鼻吸い・口吐きを続ける',
    cues: [
      '肩の真下に肘を置き、頭からかかと（または膝）まで一直線に',
      'お尻を軽く締め、おへそを天井側へ引き上げるイメージ',
      'きつくなったら膝を床につけてフォームを優先する'
    ],
    safety: '腰が下に落ちると腰痛の原因になります。一直線を保てる秒数で止めてOKです。'
  },
  {
    id: 'side_plank',
    name: '膝つきサイドプランク',
    area: 'belly',
    kind: 'strength',
    level: 'moderate',
    equipment: 'none',
    avoidIf: ['shoulder'],
    durationSec: 30,
    reps: '左右各15〜20秒',
    sets: 2,
    restSec: 15,
    pose: 'side_plank',
    muscles: ['obliques', 'abs', 'glutes'],
    image: null,
    breath: '脇腹が締まるのを感じながらゆっくり呼吸',
    cues: [
      '横向きになり、肩の真下に肘、両膝を曲げて重ねる',
      '下側の脇腹を持ち上げ、頭〜膝が一直線になる位置でキープ',
      '半分（15秒）で反対側に入れ替えて左右均等に刺激'
    ],
    safety: 'わき腹の浮き輪肉に直撃します。肩に違和感がある日はドローインに切り替えましょう。'
  },

  // ===== 肩・首 (shoulder) =====
  {
    id: 'scapula_squeeze',
    name: '肩甲骨はがし W-Y リフト',
    area: 'shoulder',
    kind: 'stretch',
    level: 'beginner',
    equipment: 'none',
    avoidIf: [],
    durationSec: 40,
    reps: 'ゆっくり10回',
    sets: 2,
    restSec: 10,
    pose: 'scapula_wy',
    muscles: ['upper_back', 'shoulders', 'lats'],
    image: './images/ex_scapula.jpg',
    imageCaption: '左：両腕をY字に伸ばす ／ 右：肘を引き下げW字で肩甲骨を寄せる（背面図）',
    breath: '肘を引いて胸を開くときに深く吸う',
    cues: [
      '背筋を伸ばし両手をバンザイ（Y字）にする',
      '肘を背中側へ引き下げてW字を作り、肩甲骨をギュッと寄せる',
      '肩がすくまないよう、耳と肩の距離を離したまま動かす'
    ],
    safety: 'デスクワークで固まった肩甲骨と巻き肩をリセット。座ったままでも実施できます。'
  },
  {
    id: 'thoracic_open',
    name: '胸椎オープンストレッチ',
    area: 'shoulder',
    kind: 'stretch',
    level: 'beginner',
    equipment: 'none',
    avoidIf: [],
    durationSec: 45,
    reps: '左右各5回',
    sets: 1,
    restSec: 10,
    pose: 'thoracic_open',
    muscles: ['chest', 'upper_back', 'obliques'],
    image: null,
    breath: '腕を開きながら息を長く吐き出し、胸の伸びを感じる',
    cues: [
      '横向きに寝て両膝を90度に曲げ、両手を前で合わせる',
      '上の腕を大きな半円を描くように反対側の床へ開く',
      '目線も指先を追いかけ、膝が床から浮かないようキープ'
    ],
    safety: '背骨のしなやかさが戻ると肩こり・腰痛の両方がグッと楽になります。'
  },
  {
    id: 'wall_angel',
    name: 'ウォールエンジェル（猫背矯正）',
    area: 'shoulder',
    kind: 'strength',
    level: 'beginner',
    equipment: 'none',
    avoidIf: [],
    durationSec: 40,
    reps: 'ゆっくり8回',
    sets: 2,
    restSec: 12,
    pose: 'wall_angel',
    muscles: ['upper_back', 'shoulders', 'chest'],
    image: './images/ex_scapula.jpg',
    imageCaption: '肩甲骨の動きイメージ：Y字⇄W字の軌道で背中中央へ寄せる',
    breath: '腕を上げるときに吐き、下げるときに吸う',
    cues: [
      '壁に後頭部・背中・お尻をつけ、足は壁から15cm前へ',
      '肘と手の甲を壁に軽く沿わせたまま上下にスライド',
      '腰が反らないよう軽くお腹に力を入れ続ける'
    ],
    safety: '腕が上がらなくてもOK！無理のない範囲で肩甲骨周りをじんわり温めましょう。'
  },
  {
    id: 'neck_chest_release',
    name: '首・大胸筋リセットストレッチ',
    area: 'shoulder',
    kind: 'stretch',
    level: 'beginner',
    equipment: 'none',
    avoidIf: [],
    durationSec: 40,
    reps: '左右各20秒',
    sets: 1,
    restSec: 10,
    pose: 'neck_stretch',
    muscles: ['neck', 'shoulders', 'chest'],
    image: null,
    breath: '吐く息に合わせて肩の力をストンと抜く',
    cues: [
      '片手を背中側へ回し、反対の手で頭を斜め前へやさしく傾ける',
      '首筋〜鎖骨のあたりが心地よく伸びる角度で20秒キープ',
      '絶対に勢いをつけず、痛気持ちいい手前で止める'
    ],
    safety: '首の張りがある日は手で押さず、頭の重みだけで傾けるようにしてください。'
  },

  // ===== 腰・背中 (back) =====
  {
    id: 'cat_cow',
    name: 'キャット＆カウ（背骨ほぐし）',
    area: 'back',
    kind: 'stretch',
    level: 'beginner',
    equipment: 'none',
    avoidIf: [],
    durationSec: 45,
    reps: 'ゆっくり8往復',
    sets: 1,
    restSec: 10,
    pose: 'cat_cow',
    muscles: ['lower_back', 'upper_back', 'abs'],
    image: null,
    breath: '背中を丸めるときに吐き、反らすときに吸う',
    cues: [
      '四つんばいで肩の真下に手首、股関節の真下に膝を置く',
      '息を吐きながらおへそを覗き込み、背中を高く丸める',
      '息を吸いながら胸を前へ開き、腰は反りすぎず緩やかに伸ばす'
    ],
    safety: '朝一番や長時間の座り仕事の後に最適。腰の詰まりをやさしくほどきます。'
  },
  {
    id: 'bird_dog',
    name: 'バードドッグ（体幹＆背中安定）',
    area: 'back',
    kind: 'strength',
    level: 'beginner',
    equipment: 'none',
    avoidIf: ['knee'],
    durationSec: 45,
    reps: '左右交互8回',
    sets: 2,
    restSec: 15,
    pose: 'bird_dog',
    muscles: ['lower_back', 'glutes', 'abs', 'shoulders'],
    image: null,
    breath: '手足を遠くへ伸ばすときに息を吐く',
    cues: [
      '四つんばいから右手と左脚を床と平行になるまで真っすぐ伸ばす',
      '高く上げるより「遠くへ伸ばす」意識で3秒キープ',
      '骨盤が傾かないよう、背中にコップを乗せたイメージで安定させる'
    ],
    safety: '膝が当たる場合はタオルやマットを敷くと快適です。腰痛予防の王道トレーニング。'
  },
  {
    id: 'hip_lift',
    name: 'ヒップリフト（お尻＆腰守り）',
    area: 'back',
    kind: 'strength',
    level: 'beginner',
    equipment: 'none',
    avoidIf: [],
    durationSec: 40,
    reps: 'ゆっくり12回',
    sets: 2,
    restSec: 15,
    pose: 'hip_lift',
    muscles: ['glutes', 'hamstrings', 'lower_back'],
    image: './images/ex_hip_back.jpg',
    imageCaption: '左：膝を立てて準備 ／ 右：お尻を締めて肩〜膝を一直線に持ち上げる',
    breath: 'お尻を持ち上げるときに吐き、下ろすときに吸う',
    cues: [
      '仰向けで両膝を立て、足は腰幅・かかとをお尻から足1個分離す',
      'お尻をキュッと締めながら肩〜膝が一直線になるまで持ち上げる',
      '頂点で2秒止めてから、背骨を上から順にゆっくり下ろす'
    ],
    safety: '腰を反らせすぎず「お尻の筋肉で持ち上げる」のがコツ。40代の腰痛対策に抜群です。'
  },
  {
    id: 'child_pose',
    name: 'チャイルドポーズ（腰・背中脱力）',
    area: 'back',
    kind: 'stretch',
    level: 'beginner',
    equipment: 'none',
    avoidIf: ['knee'],
    durationSec: 40,
    reps: null,
    sets: 1,
    restSec: 10,
    pose: 'child_pose',
    muscles: ['lower_back', 'lats', 'shoulders'],
    image: null,
    breath: '背中に空気を入れるイメージで深く鼻呼吸',
    cues: [
      '正座から両膝を少し開き、お尻をかかとに乗せたまま上体を前へ倒す',
      '両手を前へ遠く伸ばし、額を床（または重ねた手）に預ける',
      '腰から脇の下までじんわり伸びるのを感じながら完全脱力'
    ],
    safety: '膝に不安がある場合は仰向けで両膝を抱えるポーズに代替できます。'
  },

  // ===== 股関節・下半身 (hip) =====
  {
    id: 'hip_flexor_stretch',
    name: '腸腰筋ストレッチ（股関節前側）',
    area: 'hip',
    kind: 'stretch',
    level: 'beginner',
    equipment: 'none',
    avoidIf: ['knee'],
    durationSec: 45,
    reps: '左右各22秒',
    sets: 1,
    restSec: 10,
    pose: 'lunge_stretch',
    muscles: ['hip_flexors', 'quads', 'glutes'],
    image: null,
    breath: '吐く息で骨盤を少しだけ前へスライド',
    cues: [
      '片膝立ちになり、後ろ足の付け根（そけい部）をじんわり伸ばす',
      '腰を反らせず、お尻を軽く締めて骨盤を立てたまま前へ体重移動',
      '後ろ足側の腕を軽く上げるとさらに伸びが深まる'
    ],
    safety: 'デスクワークで縮んだ腸腰筋をほぐすと、ぽっこりお腹や反り腰の改善に直結します。'
  },
  {
    id: 'figure_four',
    name: '仰向け4の字お尻ストレッチ',
    area: 'hip',
    kind: 'stretch',
    level: 'beginner',
    equipment: 'none',
    avoidIf: [],
    durationSec: 45,
    reps: '左右各22秒',
    sets: 1,
    restSec: 10,
    pose: 'figure_four',
    muscles: ['glutes', 'lower_back'],
    image: null,
    breath: 'お尻の奥がほどけるように長く吐く',
    cues: [
      '仰向けで右足首を左膝の上に乗せて「4の字」を作る',
      '左太ももの裏を両手で抱え、胸のほうへやさしく引き寄せる',
      '頭と肩は床につけたままリラックスしてキープ'
    ],
    safety: '膝・腰への負担が少なく、坐骨神経周りの硬さや股関節の詰まりを安全に解消します。'
  },
  {
    id: 'slow_squat',
    name: 'スロースクワット（代謝エンジン）',
    area: 'hip',
    kind: 'strength',
    level: 'moderate',
    equipment: 'none',
    avoidIf: ['knee'],
    durationSec: 45,
    reps: '3秒下げ×10回',
    sets: 2,
    restSec: 20,
    pose: 'squat',
    muscles: ['quads', 'glutes', 'hamstrings', 'abs'],
    image: './images/ex_squat.jpg',
    imageCaption: '左：側面（お尻を後ろへ引き背筋を保つ） ／ 右：正面（膝とつま先を同じ向きに）',
    breath: 'しゃがむときに吸い、立ち上がるときに吐く',
    cues: [
      '足を肩幅より少し広めに開き、つま先は軽く外向きに',
      '後ろの椅子に座るイメージでお尻を引きながら3秒かけて下ろす',
      '膝がつま先と同じ方向を向くようにし、反動を使わず立ち上がる'
    ],
    safety: '下半身は全身の筋肉の約7割。膝が痛む日は浅めのハーフスクワットで十分効きます。'
  },
  {
    id: 'calf_raise',
    name: '壁サポート・カーフレイズ',
    area: 'hip',
    kind: 'strength',
    level: 'beginner',
    equipment: 'none',
    avoidIf: [],
    durationSec: 35,
    reps: 'ゆっくり15回',
    sets: 2,
    restSec: 12,
    pose: 'calf_raise',
    muscles: ['calves'],
    image: null,
    breath: 'かかとを上げるときに吐き、下ろすときに吸う',
    cues: [
      '壁や椅子に軽く手を添え、背筋を伸ばして立つ',
      '母指球（親指の付け根）で床を押し、かかとを高く上げる',
      '頂点で1秒止めて、床につくギリギリまでゆっくり下ろす'
    ],
    safety: 'ふくらはぎは「第二の心臓」。血流・むくみ改善と膝負担ゼロの基礎代謝アップに最適。'
  },

  // ===== 胸・腕 (upper) =====
  {
    id: 'wall_pushup',
    name: 'インクライン／壁プッシュアップ',
    area: 'upper',
    kind: 'strength',
    level: 'beginner',
    equipment: 'none',
    avoidIf: ['shoulder'],
    durationSec: 40,
    reps: 'ゆっくり10〜12回',
    sets: 2,
    restSec: 15,
    pose: 'pushup_incline',
    muscles: ['chest', 'triceps', 'shoulders'],
    image: null,
    breath: '胸を近づけるときに吸い、押し戻すときに吐く',
    cues: [
      '壁や頑丈なテーブルに肩幅より少し広めに手をつく',
      '脇を45度ほど閉じ、頭〜かかとを一直線のまま胸を近づける',
      '胸の筋肉を意識しながら2秒かけて押し戻す'
    ],
    safety: '40代は床の腕立てより壁・机の斜め腕立てから始めると肩を痛めず胸板に効きます。'
  },
  {
    id: 'knee_pushup',
    name: '膝つきスロー・プッシュアップ',
    area: 'upper',
    kind: 'strength',
    level: 'moderate',
    equipment: 'none',
    avoidIf: ['shoulder', 'knee'],
    durationSec: 40,
    reps: 'ゆっくり8〜10回',
    sets: 2,
    restSec: 20,
    pose: 'pushup_knee',
    muscles: ['chest', 'triceps', 'shoulders', 'abs'],
    image: null,
    breath: '下ろすときに吸い、押し上げるときに吐く',
    cues: [
      '両膝を床につき、胸の真横ラインに肩幅よりやや広く手を置く',
      'お尻が上がったり腰が反ったりしないよう体幹を固定',
      '肘をやや斜め後ろへ引きながらゆっくり胸を下ろす'
    ],
    safety: '回数よりフォームの丁寧さが命。肩の前側に痛みが出たら即中止してストレッチへ。'
  },
  {
    id: 'chair_dips',
    name: 'リバース・プッシュ（二の腕引き締め）',
    area: 'upper',
    kind: 'strength',
    level: 'moderate',
    equipment: 'none',
    avoidIf: ['shoulder'],
    durationSec: 35,
    reps: '浅めに10回',
    sets: 2,
    restSec: 18,
    pose: 'tricep_dip',
    muscles: ['triceps', 'shoulders'],
    image: null,
    breath: '体を押し上げるときに息を吐く',
    cues: [
      '安定した椅子やソファの縁に後ろ手でつかまり、膝を曲げて座る位置から少し前へ',
      '肘を真後ろに軽く曲げてお尻を少し下げ、二の腕の裏で押し戻す',
      '肩をすくめず、浅めの可動域で丁寧に効かせる'
    ],
    safety: '深く下げすぎると肩関節に負担がかかるため、肘90度手前の浅い角度が40代流です。'
  },
  {
    id: 'towel_row',
    name: 'タオル・プルダウン（広背筋＆腕）',
    area: 'upper',
    kind: 'strength',
    level: 'beginner',
    equipment: 'none',
    avoidIf: [],
    durationSec: 40,
    reps: 'ゆっくり12回',
    sets: 2,
    restSec: 15,
    pose: 'towel_row',
    muscles: ['lats', 'upper_back', 'biceps'],
    image: null,
    breath: 'タオルを鎖骨へ引き下げるときに吐く',
    cues: [
      'フェイスタオルの両端を持ち、常に左右へ引っ張り合いながら頭上へ',
      '左右へのテンションを保ったまま、肘を脇腹へ引き下ろす',
      '背中の中央がギュッと締まる感覚を2秒キープして戻す'
    ],
    safety: '器具なしで背中と腕を引き締め、姿勢もシャキッとする万能種目です。'
  },

  // ===== 全身リカバリー (recovery) =====
  {
    id: 'box_breathing',
    name: '自律神経リセット・深呼吸',
    area: 'recovery',
    kind: 'stretch',
    level: 'beginner',
    equipment: 'none',
    avoidIf: [],
    durationSec: 45,
    reps: null,
    sets: 1,
    restSec: 5,
    pose: 'breathing',
    muscles: ['abs', 'chest'],
    image: null,
    breath: '4秒吸う → 2秒止める → 6秒ゆっくり吐き出す',
    cues: [
      '楽な姿勢で座るか仰向けになり、片手を胸・片手をお腹に置く',
      '吐く時間を吸う時間より長くすることで副交感神経を優位に',
      '仕事の緊張や肩の力みを吐く息と一緒に手放すイメージ'
    ],
    safety: '睡眠の質を高め、翌日の疲労抜けと脂肪燃焼ホルモン分泌をサポートします。'
  },
  {
    id: 'hamstring_stretch',
    name: '太もも裏（ハムストリングス）伸ばし',
    area: 'recovery',
    kind: 'stretch',
    level: 'beginner',
    equipment: 'none',
    avoidIf: [],
    durationSec: 45,
    reps: '左右各22秒',
    sets: 1,
    restSec: 10,
    pose: 'hamstring',
    muscles: ['hamstrings', 'calves', 'lower_back'],
    image: null,
    breath: '息を吐きながら背筋を伸ばしたまま少しだけ前傾',
    cues: [
      '床に座り片脚を伸ばし、もう片脚は軽く曲げる（椅子でもOK）',
      '背中を丸めず、股関節から折り曲げる意識で胸を太ももへ近づける',
      'つま先に手が届かなくてもOK。太もも裏の心地よい伸びを味わう'
    ],
    safety: '太もも裏が柔らかくなると骨盤が立ち、慢性的な腰痛や猫背の予防になります。'
  },
  {
    id: 'supine_twist',
    name: '仰向けツイスト（腰・背中ゆるめ）',
    area: 'recovery',
    kind: 'stretch',
    level: 'beginner',
    equipment: 'none',
    avoidIf: [],
    durationSec: 45,
    reps: '左右各22秒',
    sets: 1,
    restSec: 10,
    pose: 'supine_twist',
    muscles: ['lower_back', 'glutes', 'obliques'],
    image: null,
    breath: 'ねじった先でゆっくり深呼吸を3回ずつ',
    cues: [
      '仰向けで両腕をT字に広げ、片膝を反対側の床へゆっくり倒す',
      '両肩が床から離れすぎない範囲で、お尻〜腰の伸びを感じる',
      '反動は使わず、重力にまかせてじんわりほぐす'
    ],
    safety: '寝る前に行うと腰の張りがスッと抜けて寝つきが良くなります。'
  },
  {
    id: 'full_stretch',
    name: 'バンザイ全身のびストレッチ',
    area: 'recovery',
    kind: 'stretch',
    level: 'beginner',
    equipment: 'none',
    avoidIf: [],
    durationSec: 35,
    reps: '3回×10秒',
    sets: 1,
    restSec: 5,
    pose: 'full_stretch',
    muscles: ['lats', 'abs', 'shoulders', 'calves'],
    image: null,
    breath: '吸いながら上下へ伸び切り、吐いて一気に脱力',
    cues: [
      '仰向けまたは立位で両手を組み、手のひらを返して頭上へ伸ばす',
      '手先とかかとで引っ張り合うように全身を縦に長く伸ばす',
      '10秒伸ばしたら「はぁーっ」と息を吐いて全身の力を抜く'
    ],
    safety: 'どんなに疲れた日でもこれだけやればOK！継続の火を消さない最強のお守り種目。'
  },

  // ===== 道具活用種目：懸垂バー (pullup_bar) =====
  {
    id: 'dead_hang',
    name: 'デッドハング（ぶら下がり背骨ほぐし）',
    area: 'shoulder',
    kind: 'stretch',
    level: 'beginner',
    equipment: 'pullup_bar',
    avoidIf: ['shoulder'],
    durationSec: 30,
    reps: '20〜30秒キープ',
    sets: 2,
    restSec: 20,
    pose: 'dead_hang',
    muscles: ['lats', 'shoulders', 'upper_back', 'lower_back'],
    image: './images/ex_hanging.jpg',
    imageCaption: '左：デッドハング（全身を真っすぐ縦に伸ばす） ／ 右：ニーレイズ応用フォーム',
    breath: '息を吐くたびに背骨と肩甲骨がストンと縦に伸びる感覚',
    cues: [
      '肩幅よりやや広めにバーを握り、重力にまかせて静かにぶら下がる',
      '最初はつま先を床に軽くつけた半体重ぶら下がりでも効果抜群',
      '肋骨と背骨の隙間が広がり、巻き肩・猫背・腰の詰まりを一気に解放'
    ],
    safety: '40代に最強のぶら下がりコンディショニング。握力がつらい日は15秒×2セットでOKです。'
  },
  {
    id: 'scapula_pullup',
    name: '肩甲骨プルアップ（懸垂の基礎）',
    area: 'back',
    kind: 'strength',
    level: 'beginner',
    equipment: 'pullup_bar',
    avoidIf: ['shoulder'],
    durationSec: 35,
    reps: 'ゆっくり8〜10回',
    sets: 2,
    restSec: 20,
    pose: 'scapula_pullup',
    muscles: ['lats', 'upper_back', 'shoulders'],
    image: './images/ex_pullup.jpg',
    imageCaption: '左：肘を伸ばしたまま肩甲骨を引き下げる基礎ポジション（背面斜めアングル）',
    breath: '肩甲骨を下げて胸をバーへ少し近づけるときに吐く',
    cues: [
      '肘を伸ばしたままぶら下がり、耳と肩を離すように肩甲骨だけ引き下げる',
      '体が数cmフッと浮き上がる感覚を1秒キープしてゆっくり戻す',
      '腕の力ではなく「背中の下側」で引く感覚を養う'
    ],
    safety: '懸垂の回数を伸ばす最短ルートであり、肩こり改善と逆三角形の背中づくりに直結します。'
  },
  {
    id: 'assisted_pullup',
    name: 'スロー懸垂（ネガティブ／逆手可）',
    area: 'upper',
    kind: 'strength',
    level: 'moderate',
    equipment: 'pullup_bar',
    avoidIf: ['shoulder'],
    durationSec: 40,
    reps: '3秒下げ×5〜8回',
    sets: 2,
    restSec: 25,
    pose: 'pullup',
    muscles: ['lats', 'upper_back', 'biceps', 'abs'],
    image: './images/ex_pullup.jpg',
    imageCaption: '左：開始（肩甲骨を下げる） ／ 右：胸をバーへ引き上げるフィニッシュ',
    breath: '引き上げるときに吐き、3秒かけて下ろしながら吸う',
    cues: [
      '順手（背中重視）または逆手（腕・胸も効く）でバーを握る',
      '1回上がるのがきつい日は、台からジャンプしてトップ姿勢から3〜5秒かけてゆっくり下ろす',
      '胸をバーに近づける意識で、反動を使わず丁寧にコントロール'
    ],
    safety: 'ネガティブ（ゆっくり下ろす動き）は通常懸垂に匹敵する筋肥大効果！肩が痛い日は中止を。'
  },
  {
    id: 'hanging_knee_raise',
    name: 'ハンギング・ニーレイズ（ぶら下がり腹筋）',
    area: 'belly',
    kind: 'strength',
    level: 'moderate',
    equipment: 'pullup_bar',
    avoidIf: ['shoulder', 'lower_back'],
    durationSec: 35,
    reps: '反動なし8〜10回',
    sets: 2,
    restSec: 20,
    pose: 'hanging_knee',
    muscles: ['abs', 'hip_flexors', 'obliques'],
    image: './images/ex_hanging.jpg',
    imageCaption: '左：ぶら下がり開始姿勢 ／ 右：骨盤を丸めて膝を胸へ引き上げる',
    breath: '膝を胸へ引き上げるときに息を吐き切る',
    cues: [
      'バーにぶら下がり、体が前後に揺れないよう体幹を軽く固定する',
      '太ももではなく「骨盤を丸める」意識で両膝をおへそより高く引き上げる',
      '下ろすときもストンと落とさず、2秒かけてコントロールする'
    ],
    safety: 'ぽっこり下腹に直撃する懸垂バー最強の腹筋種目！腰が反らない範囲で行いましょう。'
  },

  // ===== 道具活用種目：ダンベル (dumbbell) =====
  {
    id: 'dumbbell_row',
    name: 'ワンハンド・ダンベルロウ',
    area: 'back',
    kind: 'strength',
    level: 'moderate',
    equipment: 'dumbbell',
    avoidIf: ['lower_back'],
    durationSec: 45,
    reps: '左右各10回',
    sets: 2,
    restSec: 18,
    pose: 'dumbbell_row',
    muscles: ['lats', 'upper_back', 'biceps'],
    image: null,
    breath: 'ダンベルを腰骨へ引き上げるときに吐く',
    cues: [
      '椅子や膝に片手をつき、背中をまっすぐ保って前傾する',
      'ダンベルを「真上」ではなく「ポケット（腰骨）」に向かって引く',
      '肘が背中の後ろへ抜ける位置で1秒止め、ゆっくり下ろす'
    ],
    safety: '背中が丸まらない重さからスタート。厚く頼もしい背中と姿勢改善に抜群です。'
  },
  {
    id: 'goblet_squat',
    name: 'ダンベル・ゴブレットスクワット',
    area: 'hip',
    kind: 'strength',
    level: 'moderate',
    equipment: 'dumbbell',
    avoidIf: ['knee'],
    durationSec: 45,
    reps: 'ゆっくり10回',
    sets: 2,
    restSec: 20,
    pose: 'goblet_squat',
    muscles: ['quads', 'glutes', 'abs'],
    image: './images/ex_squat.jpg',
    imageCaption: '胸の前でダンベルを抱え、同じスクワット軌道（背筋真っすぐ＆膝の向き）で実施',
    breath: 'しゃがむときに吸い、立ち上がるときに吐く',
    cues: [
      'ダンベル1個を胸の前で縦に抱え、肘を軽く締める',
      '胸を張ったままお尻を後ろへ引き、太ももが床と平行手前まで下ろす',
      'かかと〜足裏全体で床を押して力強く立ち上がる'
    ],
    safety: '前で重りを持つことで自然に背筋が伸び、40代でも腰を痛めにくい王道スクワットです。'
  },
  {
    id: 'dumbbell_press',
    name: 'フロア・ダンベルプレス（胸板強化）',
    area: 'upper',
    kind: 'strength',
    level: 'moderate',
    equipment: 'dumbbell',
    avoidIf: ['shoulder'],
    durationSec: 40,
    reps: 'ゆっくり10〜12回',
    sets: 2,
    restSec: 20,
    pose: 'floor_press',
    muscles: ['chest', 'triceps', 'shoulders'],
    image: null,
    breath: '押し上げるときに吐き、下ろすときに吸う',
    cues: [
      '床に仰向けになり両膝を立て、肩甲骨を軽く寄せて胸を張る',
      '肘を胴体から45度ほど開き、天井へまっすぐ押し上げる',
      '肘が床にコツンと触れる位置で止めて切り返す'
    ],
    safety: '床がストッパーになるため肩が下がりすぎず、ベンチなしでも安全に大胸筋へ効きます。'
  },

  // ===== 道具活用種目：チューブ (band) =====
  {
    id: 'band_pull_apart',
    name: 'チューブ・プルアパート（巻き肩矯正）',
    area: 'shoulder',
    kind: 'strength',
    level: 'beginner',
    equipment: 'band',
    avoidIf: [],
    durationSec: 40,
    reps: 'ゆっくり12〜15回',
    sets: 2,
    restSec: 12,
    pose: 'band_pull',
    muscles: ['upper_back', 'shoulders'],
    image: null,
    breath: 'チューブを左右へ開いて胸を張るときに吐く',
    cues: [
      '胸の前でチューブを肩幅に持ち、肘を軽く伸ばしたまま左右へ引き開く',
      'チューブが胸に触れる位置で肩甲骨をギュッと寄せて1秒キープ',
      '肩がすくまないよう首を長く保ったままゆっくり戻す'
    ],
    safety: 'デスクワークの巻き肩と背中の丸まりを速攻リセットする名作コンディショニング種目。'
  },

  // ===== 道具活用種目：腹筋ローラー (ab_roller) =====
  {
    id: 'ab_roller_knee',
    name: '膝コロ（壁ストッパー推奨）',
    area: 'belly',
    kind: 'strength',
    level: 'moderate',
    equipment: 'ab_roller',
    avoidIf: ['lower_back', 'knee', 'shoulder'],
    durationSec: 40,
    reps: '腰を丸めて6〜10回',
    sets: 2,
    restSec: 20,
    pose: 'ab_roller',
    muscles: ['abs', 'lats', 'shoulders'],
    image: null,
    breath: '前に転がしながら吸い、引き戻すときに吐く',
    cues: [
      '膝の下にタオルを敷き、おへそを覗き込んで「猫背」をキープしたまま前へ転がす',
      '最初は壁から70〜90cmの距離で行い、壁に当てて戻すと安全で確実',
      '腰が反る手前で必ず引き戻す（可動域よりフォーム重視！）'
    ],
    safety: '腰を反らせると一気に腰痛リスクが上がります。常に「おへそを見る」を徹底してください。'
  },

  // ===== 道具活用種目：フォームローラー (foam_roller) =====
  {
    id: 'roller_thoracic',
    name: 'フォームローラー胸椎ほぐし',
    area: 'back',
    kind: 'stretch',
    level: 'beginner',
    equipment: 'foam_roller',
    avoidIf: [],
    durationSec: 45,
    reps: 'ゆっくり10往復',
    sets: 1,
    restSec: 10,
    pose: 'roller_back',
    muscles: ['upper_back', 'chest', 'lats'],
    image: null,
    breath: '胸を開く瞬間に深く息を吐いて脱力',
    cues: [
      '肩甲骨の下あたりにローラーを横向きに当て、両手で頭をやさしく支える',
      'お尻を軽く浮かせ、肩甲骨の上下をゆっくり転がしてほぐす',
      '腰（肋骨より下）は直接ゴリゴリ当てず、背中上部〜肩甲骨に集中'
    ],
    safety: '凝り固まった背中と胸が一瞬で開きます。翌朝の呼吸の深さが変わります。'
  },

  // ===== 道具活用種目：バランスボール (balance_ball) =====
  {
    id: 'ball_plank',
    name: 'バランスボール・プランク',
    area: 'belly',
    kind: 'strength',
    level: 'moderate',
    equipment: 'balance_ball',
    avoidIf: ['shoulder'],
    durationSec: 35,
    reps: '30〜35秒キープ',
    sets: 2,
    restSec: 20,
    pose: 'ball_plank',
    muscles: ['abs', 'obliques', 'shoulders'],
    image: null,
    breath: '揺れを止めようと息を止めず、一定のリズムで呼吸',
    cues: [
      'バランスボールの上部に前腕を置き、頭〜かかと（または膝）を一直線に保つ',
      'お尻を軽く締め、ボールの微細な揺れをお腹の奥でコントロール',
      'きつい日は膝つき姿勢で十分体幹に効きます'
    ],
    safety: '床のプランクより体幹のインナーマッスル動員率が大幅アップ！無理せず一直線を優先。'
  }
];

export const EXERCISE_MAP = Object.fromEntries(EXERCISES.map((e) => [e.id, e]));
