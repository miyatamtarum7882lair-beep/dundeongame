// File: src/data/heroWeb.js
// プレイヤー（勇者）のスキルウェブ（docs/skill-web.md 4 章）。拠点の「雪辱の祭壇」で、雪辱ポイントを払って開く。
//   形は敵のウェブと同じくもの巣（ui/webDraw.js）。ゾーンの置き場所：武器 ← 上（charm の位置）・心 ← 右下（cruel）・道具と探索 ← 左下（tease）
//   中央：勇者の力の解放（何度でも。1 回ごとに開始レベル +100）。ここから糸をたどって開いていく
//   ノードの効き目は、拠点の強化（data/shopCatalog.js の BASE_UPGRADES）の段を、その値まで上げること。
//   持っているかどうかも、拠点の強化の段から決まる（敵に吸われて段が下がると、ノードも閉じる）。値段は、上げる段の値段の合計
//   ups：{ 強化の ID: その段まで }。icon：アイコンの種類（ui/webDraw.js の drawIcon）

const node = (name, desc, ups, icon = 'stat') => ({ name, desc, ups, icon });

export const HERO_ZONES = {
  charm: { id: 'weapon', label: '武器', color: '#ffb36b' },
  cruel: { id: 'heart', label: '心（耐える）', color: '#9fe3ff' },
  tease: { id: 'tool', label: '道具と探索', color: '#b8f28f' }
};

// 大きなノード（major）4 つ・小さなノード（minor）4 つ。i 番目どうしは隣り合う
export const HERO_WEB = {
  charm: {
    major: [
      node('拳の開放', '拳を持っていけるようになる（正面の 1 マス。一撃が重い）', { unlockFist: 1 }, 'weapon'),
      node('槍の開放', '槍を持っていけるようになる（前 3 マス ＋ 2 マス先。間合いを保つ）', { unlockSpear: 1 }, 'weapon'),
      node('弓の開放', '弓を持っていけるようになる（直線の遠くまで。寄られると弱い）', { unlockBow: 1 }, 'weapon'),
      node('杖の開放', '杖を持っていけるようになる（直線の先で弾ける）', { unlockStaff: 1 }, 'weapon')
    ],
    minor: [
      node('拳の熟練', '拳のスキル・能力が、すべて候補に出る', { mastery_fist: 2 }, 'passive'),
      node('槍の熟練', '槍のスキル・能力が、すべて候補に出る', { mastery_spear: 2 }, 'passive'),
      node('弓の熟練', '弓のスキル・能力が、すべて候補に出る', { mastery_bow: 2 }, 'passive'),
      node('杖の熟練', '杖のスキル・能力が、すべて候補に出る', { mastery_staff: 2 }, 'passive')
    ]
  },
  cruel: {
    major: [
      node('体力の器 I', '最大 HP +30（絶頂で倒れにくくなる）', { maxHp: 3 }),
      node('心の鎧', 'すべてのチャームポイントへの耐性 +12', { resistAll: 4 }, 'passive'),
      node('体力の器 II', '最大 HP +60 に', { maxHp: 6 }),
      node('折れない心', '最大 HP +100・耐性 +24 に', { maxHp: 10, resistAll: 8 }, 'passive')
    ],
    minor: [
      node('深呼吸', 'スキル「深呼吸」を覚える（N キー・ターンを使わずに我慢が戻る。香りの中・拘束中は逆効果）・我慢の最大値 +150', { maxMp: 3, deepBreath: 1 }, 'passive'),
      node('我慢の器 II', '我慢の最大値 +300 に', { maxMp: 6 }),
      node('経験の心得', '敵を倒したときの経験値 +24%', { expBonus: 3 }),
      node('満ちる器', '我慢の最大値 +500・経験値 +40% に', { maxMp: 10, expBonus: 5 })
    ]
  },
  // 道具と探索：索敵（ミニマップに敵が映る範囲）・階段の気配・補充の心得（拠点の補充の箱）が柱。行商ちゃん・落とし物などを添える
  tease: {
    major: [
      node('索敵 I', 'ミニマップに、まわり 8 マスの敵が映る（はじめは、見えている敵だけ）', { searchSense: 1 }, 'passive'),
      node('補充の心得 I', '補充の箱で、気付けの小瓶 2・浄めの雫 1 まで補充できる。冒険に小瓶を 1 つ持っていく', { refill: 1, startVial: 1 }, 'item'),
      node('索敵 II', 'ミニマップに、まわり 16 マスの敵が映る。行商ちゃんが店を開いている確率 +30%', { searchSense: 2, merchantLuck: 3 }, 'passive'),
      node('索敵 III', 'ミニマップに、階のすべての敵が映る。寄り道の選択肢 +1・力を呼び戻す量 +30%', { searchSense: 3, detourPlus: 1, restoreUp: 3 }, 'passive')
    ],
    minor: [
      node('階段の気配 I', '階段の場所が分かるまで 120 ターン（-40）。床に装備が落ちている確率 +36%', { stairSense: 1, pickupLuck: 3 }),
      node('補充の心得 II', '補充の箱で、罠見の水晶 1 も補充できる。行商ちゃんの値段 -15%', { refill: 2, merchantDiscount: 3 }, 'item'),
      node('階段の気配 II', '階段の場所が分かるまで 80 ターン（-80）。宝箱が置かれている確率 +30%', { stairSense: 2, chestLuck: 3 }),
      node('補充の心得 III', '補充の箱で、小瓶 3・雫 2・水晶 2 まで。行商ちゃんの値段 -30%', { refill: 3, merchantDiscount: 6 }, 'item')
    ]
  },
  // ---- 外周（2026-11-29）：各ゾーンの先に、大きなノード 4 つ（outer：X0〜X3）と小さなノード 4 つ（outerMinor：Y0〜Y3）。
  //   ゾーンのいちばん外の大きなノード（M3）から X0 へ。X3 の先に、外周のレアスキルが 2 つ（data/rareSkills.js の outer）
  outer: {
    charm: {
      major: [
        node('攻めの心得 I', '攻撃のダメージ +12%', { attackUp: 2 }, 'weapon'),
        node('拘束の耐え I', '拘束されているあいだに吸われる経験値 -10%', { bindGuard: 2 }, 'passive'),
        node('攻めの心得 II', '攻撃のダメージ +24% に', { attackUp: 4 }, 'weapon'),
        node('勇者の一撃', '攻撃のダメージ +36%・拘束中に吸われる経験値 -20% に', { attackUp: 6, bindGuard: 4 }, 'ult')
      ],
      minor: [
        node('経験の心得 II', '敵を倒したときの経験値 +48% に', { expBonus: 6 }),
        node('拘束の耐え II', '拘束中に吸われる経験値 -15% に', { bindGuard: 3 }, 'passive'),
        node('経験の心得 III', '敵を倒したときの経験値 +56% に', { expBonus: 7 }),
        node('剣と心', '攻撃のダメージ +30%・すべての耐性 +30 に', { attackUp: 5, resistAll: 10 }, 'passive')
      ]
    },
    cruel: {
      major: [
        node('体力の器 III', '最大 HP +130 に', { maxHp: 13 }),
        node('果ての耐え I', '絶頂で失う HP -16%', { climaxGuard: 2 }, 'passive'),
        node('体力の器 IV', '最大 HP +160・絶頂で失う HP -24% に', { maxHp: 16, climaxGuard: 3 }),
        node('揺るがぬ心', '最大 HP +200・すべての耐性 +42・絶頂で失う HP -40% に', { maxHp: 20, resistAll: 14, climaxGuard: 5 }, 'ult')
      ],
      minor: [
        node('我慢の器 III', '我慢の最大値 +650 に', { maxMp: 13 }),
        node('弱さの壁 I', '永続デバフの溜まり方 -16%', { heartWard: 2 }, 'passive'),
        node('我慢の器 IV', '我慢の最大値 +800・永続デバフの溜まり方 -24% に', { maxMp: 16, heartWard: 3 }),
        node('澄んだ器', '我慢の最大値 +1000・永続デバフの溜まり方 -40%・濃くなり方 -18% に', { maxMp: 20, heartWard: 5, densityCool: 3 }, 'passive')
      ]
    },
    tease: {
      major: [
        node('こぼれ止め I', 'まき散らされる経験値が、1 つぶんごとに 12% の確率でこぼれない', { spillGuard: 1 }, 'passive'),
        node('拾い戻しの手', '（効果なし。2026-11-30：拾い戻せるのは、こぼれたマスに乗ったときだけになった）', { reclaim: 1 }, 'item'),   // 段（reclaim）は、ウェブの開き閉じのために残す。効き目は heroUps.heroReclaimRange で 0
        node('こぼれ止め II', 'こぼれない確率 36% に', { spillGuard: 3 }, 'passive'),
        node('濃さの手綱', '経験値の濃くなり方 -30%・こぼれない確率 48% に', { densityCool: 5, spillGuard: 4 }, 'ult')
      ],
      minor: [
        node('金運 I', '拾うお金 +24%', { goldSense: 2 }),
        node('雪辱の心得 I', '持ち帰りから換わる雪辱ポイント +16%', { rpBonus: 2 }),
        node('金運 II', '拾うお金 +48% に', { goldSense: 4 }),
        node('経験の極意', '敵を倒したときの経験値 +64%・雪辱ポイント +32% に', { expBonus: 8, rpBonus: 4 })
      ]
    }
  },
  // ブリッジ（隣り合う 2 つのゾーンの、いちばん外の大きなノードが両方あると開ける）
  bridges: {
    charm: node('剣の極意', '剣のスキル・能力がすべて候補に出る・技能を選べるまでの撃破数 -2', { mastery_sword: 2, battleSense: 2 }, 'ult'),
    cruel: node('夢の選び手', 'ダンジョンに入るときのスキルを、3 つの候補から選べる', { entryPick: 2 }, 'ult'),
    tease: node('持ち込みの達人', '小瓶を 3 つ・浄めの雫を 2 つ持っていく', { startVial: 3, startDrop: 2 }, 'ult')
  },
  // ---- 深層（2026-12-07）：外周のいちばん外（X3）の先に、大きなノード 6 つ（deep：Z0〜Z5）と、小さなノード 6 つ（deepMinor：W0〜W5）。
  //   Z5 は要石（そのゾーンにしかない、強い効き目）。隣のゾーンとは、深層の橋（V0）で結ばれる（どちらの側からでも開ける）
  //   数値は仮（balance.baseUpgradeValues・heroWebDeep）
  deep: {
    charm: {
      major: [
        node('攻めの心得 III', '攻撃のダメージ +42% に', { attackUp: 7 }, 'weapon'),
        node('狩りの心得 I', 'エリート・強敵への攻撃のダメージ +16%', { eliteHunt: 2 }, 'weapon'),
        node('拘束の耐え III', '拘束中に吸われる経験値 -35% に', { bindGuard: 7 }, 'passive'),
        node('攻めの心得 IV', '攻撃のダメージ +48%・エリート・強敵へ +24% に', { attackUp: 8, eliteHunt: 3 }, 'weapon'),
        node('狩りの心得 II', '攻撃のダメージ +54%・エリート・強敵へ +40% に', { attackUp: 9, eliteHunt: 5 }, 'weapon'),
        node('勇者の覚醒', '攻撃の 15% が会心（ダメージ ×2）になる・拘束中に吸われる経験値 -40% に', { keyBlade: 1, bindGuard: 8 }, 'ult')
      ],
      minor: [
        node('技能の目利き', '技能を選ぶときの候補 +1（3 つ → 4 つ）', { skillOffer: 1 }, 'passive'),
        node('経験の心得 IV', '敵を倒したときの経験値 +72% に', { expBonus: 9 }),
        node('宝の目利き', '宝箱のレリックの候補 +1（3 つ → 4 つ）', { relicOffer: 1 }, 'item'),
        node('経験の心得 V', '敵を倒したときの経験値 +80% に', { expBonus: 10 }),
        node('狩りの勘', 'エリート・強敵への攻撃のダメージ +32% に', { eliteHunt: 4 }, 'weapon'),
        node('経験の心得 VI', '敵を倒したときの経験値 +88% に', { expBonus: 11 })
      ]
    },
    cruel: {
      major: [
        node('体力の器 V', '最大 HP +230 に', { maxHp: 23 }),
        node('惑わされぬ心 I', '一時状態（魅了・油断など）のターン -1', { statusWard: 1 }, 'passive'),
        node('果ての耐え III', '絶頂で失う HP -48%・最大 HP +260 に', { climaxGuard: 6, maxHp: 26 }, 'passive'),
        node('心の鎧 II', 'すべてのチャームポイントへの耐性 +51 に', { resistAll: 17 }, 'passive'),
        node('惑わされぬ心 II', '一時状態のターン -2・永続デバフの溜まり方 -48% に', { statusWard: 2, heartWard: 6 }, 'passive'),
        node('鋼の心', '果て終わったあとの余韻 +1 ターン・最大 HP +300・耐性 +60 に', { keyHeart: 1, maxHp: 30, resistAll: 20 }, 'ult')
      ],
      minor: [
        node('我慢の耐え I', '吸われる我慢 -8%', { patienceWard: 2 }, 'passive'),
        node('我慢の器 V', '我慢の最大値 +1150 に', { maxMp: 23 }),
        node('我慢の耐え II', '吸われる我慢 -16% に', { patienceWard: 4 }, 'passive'),
        node('弱さの壁 II', '永続デバフの溜まり方 -56% に', { heartWard: 7 }, 'passive'),
        node('我慢の器 VI', '我慢の最大値 +1300・吸われる我慢 -20% に', { maxMp: 26, patienceWard: 5 }),
        node('揺らがぬ器', '我慢の最大値 +1500・絶頂で失う HP -56% に', { maxMp: 30, climaxGuard: 7 }, 'passive')
      ]
    },
    tease: {
      major: [
        node('癒しの息吹 I', '自然に戻る HP・我慢 +50%', { regenUp: 2 }, 'passive'),
        node('小瓶の心得 I', '気付けの小瓶で戻る我慢 +20%', { vialUp: 2 }, 'item'),
        node('夢の深み I', 'ダンジョンに入るときのレベル +100', { dreamDepth: 2 }),
        node('癒しの息吹 II', '自然に戻る HP・我慢 +100%・小瓶 +40% に', { regenUp: 4, vialUp: 4 }, 'passive'),
        node('夢の深み II', '入るときのレベル +200・経験値の濃くなり方 -36% に', { dreamDepth: 4, densityCool: 6 }),
        node('旅の極意', '階を降りるたびに、我慢が最大値の 20% 戻る・入るときのレベル +300 に', { keyRoad: 1, dreamDepth: 6 }, 'ult')
      ],
      minor: [
        node('金運 III', '拾うお金 +60% に', { goldSense: 5 }),
        node('雪辱の心得 II', '雪辱ポイント +40% に', { rpBonus: 5 }),
        node('濃さの手綱 II', '経験値の濃くなり方 -42% に', { densityCool: 7 }, 'passive'),
        node('金運 IV', '拾うお金 +72% に', { goldSense: 6 }),
        node('雪辱の心得 III', '雪辱ポイント +48% に', { rpBonus: 6 }),
        node('経験の極み', '敵を倒したときの経験値 +96% に', { expBonus: 12 })
      ]
    }
  },
  // 深層の橋（2026-12-07）：ゾーン z と、その隣（charm → cruel → tease → charm）の深層を結ぶ。どちらの側の深層からでも開ける
  deepBridges: {
    charm: node('抜け出しの間合い', '拘束から抜け出したあと、捕まらないターン +1', { escapeGrace: 1 }, 'ult'),
    cruel: node('階の癒し', '階を降りるたびに、HP が最大値の 20% 戻る', { floorMend: 1 }, 'ult'),
    tease: node('静かな足取り', '階に入ってから 3 ターンのあいだ、捕まらない', { quietStep: 1 }, 'ult')
  },
  // 中央（何度でも）
  center: { name: '勇者の力の解放', desc: 'ダンジョンに入るときのレベル +100（何度でも開ける）', up: 'heroPower', icon: 'core' }
};
