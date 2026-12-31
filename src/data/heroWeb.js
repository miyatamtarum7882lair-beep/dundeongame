// File: src/data/heroWeb.js
// 勇者のウェブ。配置・段の順番は heroNodes.js にまとめる。
// セーブには強化ごとの段を持ち、ノードが閉じたら直前の段まで下げる。
//   ups：{ 強化の ID: その段まで }。icon：アイコンの種類（ui/webDraw.js の drawIcon）。cat：色分けの種類（HERO_CATS）
//   2026-12-29：守りの道（guard。G0〜G6）を、各ゾーンに 7 つずつ足した。防御力で軽くなるのは、削られる我慢だけ（docs/defense.md）
//   2026-12-16 作り直し：
//     ・吸われる量を減らすノード（拘束の耐え・我慢の耐え・心の鎧（耐性）・濃さの手綱・果ての耐え・こぼれ止め）はやめた。我慢の最大値は残す
//     ・必殺ゲージのノード（fin）を、各ゾーンに 3 つずつ足した（大きなノード 1 の横から。F0〜F2）。外周・深層にも必殺の強化を混ぜた
//     ・ノードを、効き目の種類ごとに色分け（cat）。ウェブの絵・こぼれた雫・抜き取られる光・濃さに溶けこむノードも、この色

const node = (name, desc, ups, icon = 'stat', cat = 'exp') => ({ name, desc, ups, icon, cat });

/** 色分け（2026-12-16）：ノードの効き目の種類 → 色 */
export const HERO_CATS = {
  weapon: { label: '武器・攻め', color: '#ff9a3c' },
  fin: { label: '必殺', color: '#ffd23f' },
  mana: { label: '魔力', color: '#bd9aff' },
  mp: { label: '我慢', color: '#4fb4ff' },
  def: { label: '守り', color: '#d3e0f2' },
  mind: { label: '心', color: '#b58cff' },
  exp: { label: '経験・実り', color: '#ff8fd0' },
  explore: { label: '探索・道具', color: '#7fe08a' },
  core: { label: '勇者の力', color: '#fff1b8' }
};

export const HERO_ZONES = {
  charm: { id: 'weapon', label: '武器', color: '#ffb36b' },
  cruel: { id: 'heart', label: '心（耐える）', color: '#9fe3ff' },
  tease: { id: 'tool', label: '道具と探索', color: '#b8f28f' }
};

// 大きなノード（major）4 つ・小さなノード（minor）4 つ・必殺のノード（fin）3 つ。i 番目どうしは隣り合う
export const HERO_WEB = {
  basic: {
    manaCycle: node('魔力の巡り', '毎ターン魔力が戻る', { manaCycle: 1 }, 'stat', 'mana'),
    finForm: node('必殺の型', '必殺技を撃てる', { finForm: 1 }, 'ult', 'fin'),
    itemUse: node('道具の心得', 'アイテムを使える', { itemUse: 1 }, 'item', 'explore'),
    mapReading: node('地図の心得', 'ミニマップを見られる', { mapReading: 1 }, 'link', 'explore'),
    skillMemory: node('技の記憶', '冒険中に新しい技能を選べる', { skillMemory: 1 }, 'skill', 'mind')
  },
  charm: {
    major: [
      node('拳の開放', '拳を持っていけるようになる（正面の 1 マス。一撃が重い）', { unlockFist: 1 }, 'weapon', 'weapon'),
      node('槍の開放', '槍を持っていけるようになる（前 3 マス ＋ 2 マス先。間合いを保つ）', { unlockSpear: 1 }, 'weapon', 'weapon'),
      node('弓の開放', '弓を持っていけるようになる（直線の遠くまで。寄られると弱い）', { unlockBow: 1 }, 'weapon', 'weapon'),
      node('杖の開放', '杖を持っていけるようになる（直線の先で弾ける）', { unlockStaff: 1 }, 'weapon', 'weapon')
    ],
    minor: [
      node('拳の熟練', '拳のスキル・能力が、すべて候補に出る', { mastery_fist: 2 }, 'passive', 'weapon'),
      node('槍の熟練', '槍のスキル・能力が、すべて候補に出る', { mastery_spear: 2 }, 'passive', 'weapon'),
      node('弓の熟練', '弓のスキル・能力が、すべて候補に出る', { mastery_bow: 2 }, 'passive', 'weapon'),
      node('杖の熟練', '杖のスキル・能力が、すべて候補に出る', { mastery_staff: 2 }, 'passive', 'weapon')
    ],
    // 守り（2026-12-29。docs/defense.md）：G0〜G2 は内がわ・G3〜G4 は外周・G5〜G6 は深層。武器の道は「身構え・勢い」
    guard: [
      node('身構えの型 I', '身構えているあいだの防御力 +40', { defGuard: 2 }, 'passive', 'def'),
      node('身構えの型 II', '身構えているあいだの防御力 +80 に', { defGuard: 4 }, 'passive', 'def'),
      node('勝ちの勢い I', '敵を倒すと、6 ターンのあいだ防御力 +20', { defWin: 1 }, 'passive', 'def'),
      node('身構えの型 III', '身構えているあいだの防御力 +100 に', { defGuard: 5 }, 'passive', 'def'),
      node('勝ちの勢い II', '敵を倒すと、6 ターンのあいだ防御力 +40 に', { defWin: 2 }, 'passive', 'def'),
      node('身構えの型 IV', '身構えているあいだの防御力 +120 に', { defGuard: 6 }, 'passive', 'def'),
      node('攻めの守り', '身構えているあいだの防御力 +160・敵を倒したあとの防御力 +60 に', { defGuard: 8, defWin: 3 }, 'ult', 'def')
    ],
    fin: [
      node('必殺の心得 I', '必殺の威力 +20%', { finPower: 2 }, 'ult', 'fin'),
      node('必殺の間合い I', '必殺の届く範囲 +1 マス', { finRange: 1 }, 'ult', 'fin'),
      node('必殺の心得 II', '必殺の威力 +40% に', { finPower: 4 }, 'ult', 'fin')
    ]
  },
  cruel: {
    major: [
      node('魔力の器 I', '最大魔力 +15', { maxMana: 3 }, 'stat', 'mana'),
      node('我慢の器 I', '我慢の最大値 +100', { maxMp: 2 }, 'stat', 'mp'),
      node('魔力の器 II', '最大魔力 +30 に', { maxMana: 6 }, 'stat', 'mana'),
      node('折れない心', '最大魔力 +50・永続デバフの溜まり方 -8%', { maxMana: 10, heartWard: 1 }, 'passive', 'mana')
    ],
    minor: [
      node('深呼吸', 'スキル「深呼吸」を覚える（魔力を使ってターンを進めずに我慢を戻す。香りの中・拘束中は逆効果）', { deepBreath: 1 }, 'passive', 'mp'),
      node('我慢の器 II', '我慢の最大値 +300 に', { maxMp: 6 }, 'stat', 'mp'),
      node('経験の心得', '敵を倒したときの経験値 +24%', { expBonus: 3 }, 'stat', 'exp'),
      node('満ちる器', '我慢の最大値 +500・経験値 +40% に', { maxMp: 10, expBonus: 5 }, 'stat', 'mp')
    ],
    // 守り：心の道は「素の守り・立てなおし」
    guard: [
      node('守りの心得 I', '旅の服の防御力が有効になり、さらに防御力 +12', { defUp: 2 }, 'passive', 'def'),
      node('守りの心得 II', '防御力 +24 に', { defUp: 4 }, 'passive', 'def'),
      node('立てなおし I', '守りくずれが 1 つ戻るまで -1 ターン', { defFirm: 1 }, 'passive', 'def'),
      node('守りの心得 III', '防御力 +36 に', { defUp: 6 }, 'passive', 'def'),
      node('動じない心', '一時状態（見とれ・骨抜きなど）で下がる防御力 -50%', { defSteady: 2 }, 'passive', 'def'),
      node('守りの心得 IV', '防御力 +48 に・守りくずれが 1 つ戻るまで -2 ターン に', { defUp: 8, defFirm: 2 }, 'passive', 'def'),
      node('土壇場の守り', '我慢が最大値の 25% を切っているあいだ、防御力 +40・いつもの防御力 +60 に', { defLast: 1, defUp: 10 }, 'ult', 'def')
    ],
    fin: [
      node('溜めの呼吸 I', '武器・スキル命中時の必殺ゲージ +10%', { finCharge: 2 }, 'ult', 'fin'),
      node('振り切る心 I', '満タンの誘いを振り切ったとき、次の必殺の上乗せ +25%', { finResist: 1 }, 'ult', 'fin'),
      node('溜めの呼吸 II', '武器・スキル命中時の必殺ゲージ +20% に', { finCharge: 4 }, 'ult', 'fin')
    ]
  },
  // 道具と探索：索敵（ミニマップに敵が映る範囲）・階段の気配・補充の心得（拠点の補充の箱）が柱。行商ちゃん・落とし物などを添える
  tease: {
    major: [
      node('索敵 I', 'ミニマップに、まわり 8 マスの敵が映る（はじめは、見えている敵だけ）', { searchSense: 1 }, 'passive', 'explore'),
      node('補充の心得 I', '補充の箱で、気付けの小瓶 2・浄めの雫 1 まで補充できる。冒険に小瓶を 1 つ持っていく', { refill: 1, startVial: 1 }, 'item', 'explore'),
      node('索敵 II', 'ミニマップに、まわり 16 マスの敵が映る。行商ちゃんが店を開いている確率 +30%', { searchSense: 2, merchantLuck: 3 }, 'passive', 'explore'),
      node('索敵 III', 'ミニマップに、階のすべての敵が映る。行商ちゃんが戻してくれるレベル +30%', { searchSense: 3, restoreUp: 3 }, 'passive', 'explore')
    ],
    minor: [
      node('階段の気配 I', '階段の場所が分かるまで 120 ターン（-40）。床に装備が落ちている確率 +36%', { stairSense: 1, pickupLuck: 3 }, 'stat', 'explore'),
      node('補充の心得 II', '補充の箱で、夢の地図 1 も補充できる。行商ちゃんの値段 -15%', { refill: 2, merchantDiscount: 3 }, 'item', 'explore'),
      node('階段の気配 II', '階段の場所が分かるまで 80 ターン（-80）。宝箱が置かれている確率 +30%', { stairSense: 2, chestLuck: 3 }, 'stat', 'explore'),
      node('補充の心得 III', '補充の箱で、小瓶 3・雫 2・夢の地図 2 まで。行商ちゃんの値段 -30%', { refill: 3, merchantDiscount: 6 }, 'item', 'explore')
    ],
    // 守り：道具の道は「防具の手入れ」
    guard: [
      node('防具の手入れ I', '着ている防具の防御力 +20%', { defGear: 2 }, 'passive', 'def'),
      node('防具の手入れ II', '着ている防具の防御力 +40% に', { defGear: 4 }, 'passive', 'def'),
      node('ほころび直し I', '防具が傷んでも、防御力が下がりにくい（いちばん傷んだときに残る割合 40% → 70%）', { defMend: 1 }, 'item', 'def'),
      node('防具の手入れ III', '着ている防具の防御力 +50% に', { defGear: 5 }, 'passive', 'def'),
      node('着こなし', 'レリック・武器で下がる防御力が半分', { defFit: 1 }, 'item', 'def'),
      node('防具の手入れ IV', '着ている防具の防御力 +60% に', { defGear: 6 }, 'passive', 'def'),
      node('仕立て直し', '着ている防具の防御力 +80% に・傷んでも防御力が下がらない', { defGear: 8, defMend: 2 }, 'ult', 'def')
    ],
    fin: [
      node('備えの構え I', '冒険の始めから、必殺ゲージが 20% 溜まっている', { finStart: 1 }, 'ult', 'fin'),
      node('残り火 I', '必殺を撃ったあと、ゲージが 25% 残る', { finKeep: 1 }, 'ult', 'fin'),
      node('備えの構え II', '冒険の始めから、必殺ゲージが 40% 溜まっている', { finStart: 2 }, 'ult', 'fin')
    ]
  },
  // ---- 外周（2026-11-29）：各ゾーンの先に、大きなノード 4 つ（outer：X0〜X3）と小さなノード 4 つ（outerMinor：Y0〜Y3）。
  //   ゾーンのいちばん外の大きなノード（M3）から X0 へ。X3 の先に、外周のレアスキルが 2 つ（data/rareSkills.js の outer）
  outer: {
    charm: {
      major: [
        node('攻めの心得 I', '攻撃のダメージ +12%', { attackUp: 2 }, 'weapon', 'weapon'),
        node('必殺の冴え I', '必殺の威力 +50% に', { finPower: 5 }, 'ult', 'fin'),
        node('攻めの心得 II', '攻撃のダメージ +24% に', { attackUp: 4 }, 'weapon', 'weapon'),
        node('勇者の一撃', '攻撃のダメージ +36%・必殺の威力 +60% に', { attackUp: 6, finPower: 6 }, 'ult', 'weapon')
      ],
      minor: [
        node('経験の心得 II', '敵を倒したときの経験値 +48% に', { expBonus: 6 }, 'stat', 'exp'),
        node('必殺の間合い II', '必殺の届く範囲 +2 マス に', { finRange: 2 }, 'ult', 'fin'),
        node('経験の心得 III', '敵を倒したときの経験値 +56% に', { expBonus: 7 }, 'stat', 'exp'),
        node('剣と心', '攻撃のダメージ +30%・永続デバフの溜まり方 -16% に', { attackUp: 5, heartWard: 2 }, 'passive', 'weapon')
      ]
    },
    cruel: {
      major: [
        node('魔力の器 III', '最大魔力 +65 に', { maxMana: 13 }, 'stat', 'mana'),
        node('癒しの心得', '自然に戻る我慢 +25%', { regenUp: 1 }, 'passive', 'mp'),
        node('魔力の器 IV', '最大魔力 +80 に', { maxMana: 16 }, 'stat', 'mana'),
        node('揺るがぬ心', '最大魔力 +100・永続デバフの溜まり方 -32% に', { maxMana: 20, heartWard: 4 }, 'ult', 'mana')
      ],
      minor: [
        node('我慢の器 III', '我慢の最大値 +650 に', { maxMp: 13 }, 'stat', 'mp'),
        node('弱さの壁 I', '永続デバフの溜まり方 -24% に', { heartWard: 3 }, 'passive', 'mind'),
        node('我慢の器 IV', '我慢の最大値 +800 に', { maxMp: 16 }, 'stat', 'mp'),
        node('澄んだ器', '我慢の最大値 +1000・永続デバフの溜まり方 -40% に', { maxMp: 20, heartWard: 5 }, 'passive', 'mp')
      ]
    },
    tease: {
      major: [
        node('小瓶の持ち込み II', '冒険に、気付けの小瓶を 2 つ持っていく', { startVial: 2 }, 'item', 'explore'),
        node('残り火 II', '必殺を撃ったあと、ゲージが 50% 残る', { finKeep: 2 }, 'ult', 'fin'),
        node('小瓶の心得 I', '気付けの小瓶で戻る我慢 +10%', { vialUp: 1 }, 'item', 'explore'),
        node('備えの極意', '冒険の始めから、必殺ゲージが 60%・浄めの雫を 1 つ持っていく', { finStart: 3, startDrop: 1 }, 'ult', 'fin')
      ],
      minor: [
        node('金運 I', '拾うお金 +24%', { goldSense: 2 }, 'stat', 'exp'),
        node('雪辱の心得 I', '持ち帰りから換わる雪辱ポイント +16%', { rpBonus: 2 }, 'stat', 'exp'),
        node('金運 II', '拾うお金 +48% に', { goldSense: 4 }, 'stat', 'exp'),
        node('経験の極意', '敵を倒したときの経験値 +64%・雪辱ポイント +32% に', { expBonus: 8, rpBonus: 4 }, 'stat', 'exp')
      ]
    }
  },
  // ブリッジ（隣り合う 2 つのゾーンの、いちばん外の大きなノードが両方あると開ける）
  bridges: {
    charm: node('剣の極意', '剣のスキル・能力がすべて候補に出る・スキルを選べるまでの撃破数 -2', { mastery_sword: 2, battleSense: 2 }, 'ult', 'weapon'),
    cruel: node('夢の選び手', 'ダンジョンに入るときのスキルを、3 つの候補から選べる', { entryPick: 2 }, 'ult', 'mind'),
    tease: node('持ち込みの達人', '小瓶を 3 つ・浄めの雫を 2 つ持っていく', { startVial: 3, startDrop: 2 }, 'ult', 'explore')
  },
  // ---- 深層（2026-12-07）：外周のいちばん外（X3）の先に、大きなノード 6 つ（deep：Z0〜Z5）と、小さなノード 6 つ（deepMinor：W0〜W5）。
  //   Z5 は要石（そのゾーンにしかない、強い効き目）。隣のゾーンとは、深層の橋（V0）で結ばれる（どちらの側からでも開ける）
  deep: {
    charm: {
      major: [
        node('攻めの心得 III', '攻撃のダメージ +42% に', { attackUp: 7 }, 'weapon', 'weapon'),
        node('狩りの心得 I', 'エリート・強敵への攻撃のダメージ +16%', { eliteHunt: 2 }, 'weapon', 'weapon'),
        node('必殺の冴え II', '必殺の威力 +80% に', { finPower: 8 }, 'ult', 'fin'),
        node('攻めの心得 IV', '攻撃のダメージ +48%・エリート・強敵へ +24% に', { attackUp: 8, eliteHunt: 3 }, 'weapon', 'weapon'),
        node('狩りの心得 II', '攻撃のダメージ +54%・エリート・強敵へ +40% に', { attackUp: 9, eliteHunt: 5 }, 'weapon', 'weapon'),
        node('勇者の覚醒', '攻撃の 15% が会心（ダメージ ×2）になる・必殺の威力 +100% に', { keyBlade: 1, finPower: 10 }, 'ult', 'fin')
      ],
      minor: [
        node('スキルの目利き', '撃破やお礼で選べるスキルの候補 +1', { skillOffer: 1 }, 'passive', 'weapon'),
        node('経験の心得 IV', '敵を倒したときの経験値 +72% に', { expBonus: 9 }, 'stat', 'exp'),
        node('宝の目利き', '宝箱のレリックの候補 +1（3 つ → 4 つ）', { relicOffer: 1 }, 'item', 'explore'),
        node('経験の心得 V', '敵を倒したときの経験値 +80% に', { expBonus: 10 }, 'stat', 'exp'),
        node('狩りの勘', 'エリート・強敵への攻撃のダメージ +32% に', { eliteHunt: 4 }, 'weapon', 'weapon'),
        node('経験の心得 VI', '敵を倒したときの経験値 +88% に', { expBonus: 11 }, 'stat', 'exp')
      ]
    },
    cruel: {
      major: [
        node('魔力の器 V', '最大魔力 +115 に', { maxMana: 23 }, 'stat', 'mana'),
        node('惑わされぬ心 I', '一時状態（魅了・油断など）のターン -1', { statusWard: 1 }, 'passive', 'mind'),
        node('魔力の器 VI', '最大魔力 +130 に', { maxMana: 26 }, 'stat', 'mana'),
        node('溜めの呼吸 III', '武器・スキル命中時の必殺ゲージ +30% に', { finCharge: 6 }, 'ult', 'fin'),
        node('惑わされぬ心 II', '一時状態のターン -2・永続デバフの溜まり方 -48% に', { statusWard: 2, heartWard: 6 }, 'passive', 'mind'),
        node('鋼の心', '果て終わったあとの余韻 +1 ターン・最大魔力 +150 に', { keyHeart: 1, maxMana: 30 }, 'ult', 'mana')
      ],
      minor: [
        node('我慢の器 V', '我慢の最大値 +1050 に', { maxMp: 21 }, 'stat', 'mp'),
        node('我慢の器 VI', '我慢の最大値 +1150 に', { maxMp: 23 }, 'stat', 'mp'),
        node('振り切る心 II', '満タンの誘いを振り切ったときの上乗せ +50% に', { finResist: 2 }, 'ult', 'fin'),
        node('弱さの壁 II', '永続デバフの溜まり方 -56% に', { heartWard: 7 }, 'passive', 'mind'),
        node('我慢の器 VII', '我慢の最大値 +1350 に', { maxMp: 27 }, 'stat', 'mp'),
        node('揺らがぬ器', '我慢の最大値 +1500・自然に戻る我慢 +75% に', { maxMp: 30, regenUp: 3 }, 'passive', 'mp')
      ]
    },
    tease: {
      major: [
        node('癒しの息吹 I', '自然に戻る我慢 +50%', { regenUp: 2 }, 'passive', 'mp'),
        node('小瓶の心得 I', '気付けの小瓶で戻る我慢 +20%', { vialUp: 2 }, 'item', 'explore'),
        node('夢の深み I', '最大魔力 +10', { dreamDepth: 2 }, 'stat', 'exp'),
        node('癒しの息吹 II', '自然に戻る我慢 +100%・小瓶 +40% に', { regenUp: 4, vialUp: 4 }, 'passive', 'mp'),
        node('夢の深み II', '最大魔力 +20・冒険の始めから、必殺ゲージが 80% に', { dreamDepth: 4, finStart: 4 }, 'stat', 'fin'),
        node('旅の極意', '階を降りるたびに、我慢が最大値の 20% 戻る・最大魔力 +30 に', { keyRoad: 1, dreamDepth: 6 }, 'ult', 'mp')
      ],
      minor: [
        node('金運 III', '拾うお金 +60% に', { goldSense: 5 }, 'stat', 'exp'),
        node('雪辱の心得 II', '雪辱ポイント +40% に', { rpBonus: 5 }, 'stat', 'exp'),
        node('必殺の間合い III', '必殺の届く範囲 +3 マス に', { finRange: 3 }, 'ult', 'fin'),
        node('金運 IV', '拾うお金 +72% に', { goldSense: 6 }, 'stat', 'exp'),
        node('雪辱の心得 III', '雪辱ポイント +48% に', { rpBonus: 6 }, 'stat', 'exp'),
        node('経験の極み', '敵を倒したときの経験値 +96% に', { expBonus: 12 }, 'stat', 'exp')
      ]
    }
  },
  // 深層の橋（2026-12-07）：ゾーン z と、その隣（charm → cruel → tease → charm）の深層を結ぶ。どちらの側の深層からでも開ける
  deepBridges: {
    charm: node('抜け出しの間合い', '拘束から抜け出したあと、捕まらないターン +1', { escapeGrace: 1 }, 'ult', 'mind'),
    cruel: node('階の癒し', '階を降りるたびに、我慢が最大値の 20% 戻る', { floorMend: 1 }, 'ult', 'mp'),
    tease: node('静かな足取り', '階に入ってから 3 ターンのあいだ、捕まらない', { quietStep: 1 }, 'ult', 'explore')
  },
  // 中央の紋章は能力の数に含めない
  center: { name: '勇者の力', desc: '本来のレベルは 9999', icon: 'core', cat: 'core' }
};
