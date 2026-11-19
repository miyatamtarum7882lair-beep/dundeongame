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
      node('杖の開放', '杖を持っていけるようになる（直線の先で弾ける。1 発ごとに MP）', { unlockStaff: 1 }, 'weapon')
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
      node('魔力の器 I', '最大 MP +150', { maxMp: 3 }),
      node('魔力の器 II', '最大 MP +300 に', { maxMp: 6 }),
      node('経験の心得', '敵を倒したときの経験値 +24%', { expBonus: 3 }),
      node('満ちる器', '最大 MP +500・経験値 +40% に', { maxMp: 10, expBonus: 5 })
    ]
  },
  // 道具と探索：索敵（ミニマップに敵が映る範囲）・階段の気配・補充の心得（拠点の補充の箱）が柱。行商ちゃん・落とし物などを添える
  tease: {
    major: [
      node('索敵 I', 'ミニマップに、まわり 8 マスの敵が映る（はじめは、見えている敵だけ）', { searchSense: 1 }, 'passive'),
      node('補充の心得 I', '補充の箱で、魔力の小瓶 2・浄めの雫 1 まで補充できる。冒険に小瓶を 1 つ持っていく', { refill: 1, startVial: 1 }, 'item'),
      node('索敵 II', 'ミニマップに、まわり 16 マスの敵が映る。行商ちゃんが店を開いている確率 +30%', { searchSense: 2, merchantLuck: 3 }, 'passive'),
      node('索敵 III', 'ミニマップに、階のすべての敵が映る。寄り道の選択肢 +1・力を呼び戻す量 +30%', { searchSense: 3, detourPlus: 1, restoreUp: 3 }, 'passive')
    ],
    minor: [
      node('階段の気配 I', '階段の場所が分かるまで 120 ターン（-40）。床に装備が落ちている確率 +36%', { stairSense: 1, pickupLuck: 3 }),
      node('補充の心得 II', '補充の箱で、身代わりのお守り 1 も補充できる。行商ちゃんの値段 -15%', { refill: 2, merchantDiscount: 3 }, 'item'),
      node('階段の気配 II', '階段の場所が分かるまで 80 ターン（-80）。床の装身具の呪いを見抜けることがある（+90%）', { stairSense: 2, appraise: 3 }),
      node('補充の心得 III', '補充の箱で、小瓶 3・雫 2・お守り 2・誘惑の香水 1 まで。行商ちゃんの値段 -30%', { refill: 3, merchantDiscount: 6 }, 'item')
    ]
  },
  // ブリッジ（隣り合う 2 つのゾーンの、いちばん外の大きなノードが両方あると開ける）
  bridges: {
    charm: node('剣の極意', '剣のスキル・能力がすべて候補に出る・技能を選べるまでの撃破数 -2', { mastery_sword: 2, battleSense: 2 }, 'ult'),
    cruel: node('夢の選び手', 'ダンジョンに入るときのスキルを、3 つの候補から選べる', { entryPick: 2 }, 'ult'),
    tease: node('持ち込みの達人', 'お守りを 3 つ・小瓶を 3 つ持っていく', { amulet: 3, startVial: 3 }, 'ult')
  },
  // 中央（何度でも）
  center: { name: '勇者の力の解放', desc: 'ダンジョンに入るときのレベル +100（何度でも開ける）', up: 'heroPower', icon: 'core' }
};
