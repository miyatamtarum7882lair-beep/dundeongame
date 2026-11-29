// File: src/data/girlWebs4.js
// ステージ 3 の 15 人のスキルウェブ（docs/stage3/design.md。書き方は data/girlWebs.js の先頭と同じ）
//   charm = チャームポイント・cruel = 系統・tease = 固有。各ゾーンの 5 つ目はブリッジ（charm[4] 必殺技・cruel[4]・tease[4]）
//   2026-11-28：その子の特徴をとがらせる中身に書き直した。どのノードも、実際に効く（名前だけのノードは無い）。
//     効果は、なるべく汎用の効果（battle/skillTree.js の webCfg ほか）で書く：
//       cfg        その子のしくみの数値を変える（balance.js の girls[子のID]。data/stage3Girls.js の STAGE3_GIRL_CFG）
//       skillMul   その技の吸う量
//       meterGain  たまっていくもの（催眠・恋心 など）の溜まる量
//       meterDrain たまっていくものが多いほど、吸う量が増える
//       onHit      その子の技が当たると、主人公に一時状態（見とれ・脱力・骨抜き・吸われやすい・我慢のゆるみ・夢の霧）
//       flag       その子のしくみのコードが見る（大きなお尻のバニー・黒い粘液の子・くっつきバニー・清楚なシスター）
//   子を足すときは、STAGE3_TABLE に表を足して、ここに web(...) を 1 つ足し、data/skillTrees.js の SKILL_TREES に登録する
import { stage3Skills, STAGE3_TABLE } from './stage3Girls.js';

const mul = (key, value) => ({ kind: 'mul', key, value });
const skill = (id) => ({ kind: 'skill', id });
const flag = (id) => ({ kind: 'flag', id });
const cfgAdd = (path, add, lim = LIMITS[path]) => ({ kind: 'cfg', path, add, ...lim });
const cfgMul = (path, value, lim = LIMITS[path]) => ({ kind: 'cfg', path, mul: value, ...lim });
// 数値の範囲（周回で何度も重なっても、遊べる範囲から出ない）
const LIMITS = {
  'spill.chance': { max: 1 }, 'throw.everySec': { min: 0.9 }, 'throw.speedTiles': { max: 12 },
  'hypno.weakAt': { min: 10 }, 'hypno.closeAt': { min: 30 },
  'order.sec': { min: 2 }, 'order.obeyMp': { min: 0 },
  'melt.bindAt': { min: 20 }, 'melt.feastMax': { max: 3 }, 'craze.max': { min: 40 },
  'back.warnSec': { min: 0.8 }, 'love.attackCut': { max: 0.9 }, 'depend.healCutAtMax': { max: 0.95 }, 'depend.healRate': { min: 0.03 },
  'absorb.hitChance': { max: 0.9 }, 'absorb.bindChance': { max: 1 }, 'absorb.cageEverySec': { min: 1 },
  'ear.shake': { max: 8 }, 'ear.mpRate': { max: 0.08 }, 'ear.everyMul': { min: 0.5 },
  'cling.attackCut': { max: 0.85 }, 'cling.bigAfter': { min: 1 }, 'bet.everyTurns': { min: 6 }, 'bet.winMp': { min: 0.05 }
};
const cfgSet = (path, set) => ({ kind: 'cfg', path, set });
const skillMul = (skills, value) => ({ kind: 'skillMul', skills, value });
const meterGain = (meter, value) => ({ kind: 'meterGain', meter, value });
const meterDrain = (meter, per, max = 100) => ({ kind: 'meterDrain', meter, per, max });
const onHit = (skills, status, turns, chance) => ({ kind: 'onHit', skills, status, turns, chance });
/** ノード：[名前, 説明, ...効果] */
const N = (name, desc, ...effects) => ({ name, desc, effects });

/**
 * 表から、ウェブを作る。charm は 3 つ（1・2・4 段目）。3 段目は「ウェブで覚える技」、5 段目は必殺技（自動で入る）。cruel・tease は 5 つ
 */
function web(girlId, branchNames, favorite, { charm, cruel, tease }) {
  const s = stage3Skills(girlId);
  const nameOf = (id) => STAGE3_TABLE[girlId].skills.find((x) => x[0] === id)[1];
  const [c1, c2, c4] = charm;
  return {
    branchNames, favorite,
    charm: [c1, c2,
      N(nameOf(s.alt), `技「${nameOf(s.alt)}」を覚える`, skill(s.alt)),
      c4,
      N(nameOf(s.ult), `必殺技「${nameOf(s.ult)}」を覚える。絶頂の瞬間の吸い上げ ×1.3`, skill(s.ult), mul('climaxDrain', 1.3))],
    cruel, tease,
    complete: N(nameOf(s.center), `新しい技「${nameOf(s.center)}」を覚える。吸う量 ×1.5・絶頂の瞬間 ×1.5`, skill(s.center), mul('drain', 1.5), mul('climaxDrain', 1.5))
  };
}

// ---- ウィッチサキュバス：こぼさせて、媚薬に変える ----
export const WCH_TREE = web('witchSuccubus', { charm: '谷間の道', cruel: 'サキュバスの道', tease: '媚薬の道' }, ['skill', 'bind'], {
  charm: [
    N('とろける谷間', '胸の技で、経験値の雫がこぼれる確率 +20%', cfgAdd('spill.chance', 0.2)),
    N('あふれる谷間', '胸の技でこぼれる雫 +1 つぶん', cfgAdd('spill.units', 1)),
    N('谷間の主', '谷間でぎゅっ・媚薬漬けの谷間・こぼれ搾りの吸う量 ×1.3', skillMul(['wchHug', 'wchBig', 'wchSpill'], 1.3))
  ],
  cruel: [
    N('濃い媚薬', '媚薬 1 つで下がる我慢の最大値 ×1.5', cfgMul('potion.mpMaxCut', 1.5)),
    N('煮詰め', '媚薬入りの雫が、湯気になるまで +4 秒（長く足もとに残る）', cfgAdd('potion.steamSec', 4)),
    N('湯気の毒', '湯気のそばで削れる我慢 ×2', cfgMul('potion.steamRate', 2)),
    N('大釜', '媚薬の大釜・淫夢の玉座の吸う量 ×1.2。絶頂の瞬間の吸い上げ ×1.25', skillMul(['wchUlt', 'wchCenter'], 1.2), mul('climaxDrain', 1.25)),
    N('媚薬の主', '胸の技で、必ず雫がこぼれる', cfgSet('spill.chance', 1))
  ],
  tease: [
    N('甘い唾液', '舌の呪文が当たると、半分の確率で見とれる（1 ターン）', onHit(['wchLick'], 'gazeLocked', 1, 0.5)),
    N('ねっとり舌', '舌の呪文・媚薬の通り道・誘いの吸う量 ×1.3', skillMul(['wchLick', 'wchRoad', 'wchAsk'], 1.3)),
    N('媚薬の香り', '谷間の技が当たると、3 割の確率で吸われやすくなる（2 ターン）', onHit(['wchHug', 'wchBig'], 'weakExposed', 2, 0.3)),
    N('媚薬漬け', '媚薬の重なりの上限 +2', cfgAdd('potion.stackMax', 2)),
    N('甘い中毒', '吸う量 ×1.15・絶頂の瞬間 ×1.1', mul('drain', 1.15), mul('climaxDrain', 1.1))
  ]
});

// ---- 投げキッスのバニー：キスの弾幕と、唇の跡 ----
export const KB_TREE = web('kissBunny', { charm: '唇の道', cruel: 'バニーの道', tease: 'キスマークの道' }, ['skill', 'gaze'], {
  charm: [
    N('ぷるぷる唇', 'キスの技が当たると、4 回に 1 回 見とれる（1 ターン）。投げキッスが当たると、画面にキスマークが残り、ハートが大きく弾ける', onHit(['kbPeck', 'kbRain', 'kbWink'], 'gazeLocked', 1, 0.25), flag('kb.markFx')),
    N('ねっとり舌', '舌なめずりの吸う量 ×1.3', skillMul(['kbLick'], 1.3)),
    N('唇の主', '舌を絡める深いキスの吸う量 ×1.3。耳から振りほどくのに要る振り向き +1', skillMul(['kbBig'], 1.3), cfgAdd('ear.shake', 1))
  ],
  cruel: [
    N('連投', '投げキッスの間隔 ×0.75（よく投げる）。耳拘束のキスし直しも速い（×0.8）', cfgMul('throw.everySec', 0.75), cfgMul('ear.everyMul', 0.8)),
    N('速いキス', '投げキッスの飛ぶ速さ +2 マス/秒（よけにくい）', cfgAdd('throw.speedTiles', 2)),
    N('遠投', '投げキッスの届く距離 +2 マス。吸いつく投げキッスの吸う量 ×1.3', cfgAdd('throw.range', 2), skillMul(['kbLatch'], 1.3)),
    N('キスの嵐', '唇の跡が多いほど、吸う量が増える（跡がいっぱいで ×1.3）', meterDrain('kissBunny.lips', 0.3, 5)),
    N('重いキス', '投げキッスが当たったときに削れる我慢 ×1.6', cfgMul('throw.mpRate', 1.6))
  ],
  tease: [
    N('キスマークのしるし', '唇の跡の上限 +1。投げキッスのキスマークが 2 つ・画面のふちが桃色に光る', cfgAdd('marksMax', 1), flag('kb.markFx2')),
    N('吸いつく跡', '唇の跡の付く量 ×1.5', meterGain('kissBunny.lips', 1.5)),
    N('跡なぞり', '舌なめずり・深いキスの吸う量 ×1.2。耳拘束のキスで削れる我慢 ×1.3', skillMul(['kbLick', 'kbBig'], 1.2), cfgMul('ear.mpRate', 1.3)),
    N('キスの雨', '投げキッスの雨・唇の弾幕の吸う量 ×1.3', skillMul(['kbRain', 'kbSig'], 1.3)),
    N('忘れられない唇', '吸う量 ×1.15', mul('drain', 1.15))
  ]
});

// ---- 清楚なシスター：揺れる胸で、催眠に沈める ----
export const HYP_TREE = web('hypnoSister', { charm: '胸の祈りの道', cruel: '堕落の道', tease: '催眠の道' }, ['bind', 'selfAccept'], {
  charm: [
    N('ゆれる胸', '揺れるペンダント・おっぱい催眠の催眠 +5', cfgAdd('hypno.sway', 5), cfgAdd('hypno.bustHypno', 5)),
    N('やわらかな祈り', '胸の中のお祈り（拘束）で溜まる催眠 ×2', cfgMul('hypno.bind', 2)),
    N('胸の主', '清らかな搾り・おっぱい催眠の吸う量 ×1.3', skillMul(['hypBig', 'hypBustHypno'], 1.3))
  ],
  cruel: [
    N('見つめる祈り', 'ペンダントが揺れる瞬間に見ていると溜まる催眠 ×1.5', cfgMul('hypno.seeingPerSec', 1.5)),
    N('堕ちた信仰', '催眠が高いほど、吸う量が増える（催眠 100 で ×1.3）', meterDrain('hypnoSister.hypno', 0.3)),
    N('早い暗示', '「力を抜いて」「目を閉じて」の暗示が、催眠 10 早くかかる', cfgAdd('hypno.weakAt', -10), cfgAdd('hypno.closeAt', -10)),
    N('救いの手', '堕ちる祈り・清らかな堕落の吸う量 ×1.2。絶頂の瞬間 ×1.25', skillMul(['hypUlt', 'hypCenter'], 1.2), mul('climaxDrain', 1.25)),
    N('導き手', '催眠の溜まる量 ×1.3', meterGain('hypnoSister.hypno', 1.3))
  ],
  tease: [
    N('ささやきの暗示', '耳元の暗示・まどろみの暗示が当たると、半分の確率で夢の霧（2 ターン）', onHit(['hypWhisper', 'hypSleep'], 'dreamFog', 2, 0.5)),
    N('深い祈り', '誘い（お祈りの時間です）を受けたときの催眠 +15', cfgAdd('hypno.ask', 15)),
    N('甘い戒め', '祈りの抱擁が当たると、脱力（1 ターン）', onHit(['hypHug'], 'handLed', 1, 1)),
    N('まどろみの祈り', '耳元の暗示・まどろみの暗示の吸う量 ×1.3', skillMul(['hypWhisper', 'hypSleep'], 1.3)),
    N('押し付けの癖', '押し付け自慰が、隣でなくても光る（2 マス）', flag('hyp.t5'))
  ]
});

// ---- ささやきの双子（甘いほう）：甘い命令と、しつけ。数値は、妹のウェブと重なる（二人で一つのしくみ） ----
export const TWA_TREE = web('twinAngel', { charm: 'ささやきの道', cruel: '小悪魔の道', tease: 'しつけの道' }, ['bind', 'selfAccept'], {
  charm: [
    N('甘い吐息', '耳ふーが当たると、3 割の確率で見とれる（1 ターン）', onHit(['twaBlow'], 'gazeLocked', 1, 0.3)),
    N('とろける声', '耳元で子守唄・ささやきの子守唄の吸う量 ×1.3', skillMul(['twaBind', 'twaHum'], 1.3)),
    N('ささやきの主', '両耳とろかしの吸う量 ×1.3', skillMul(['twaBig'], 1.3))
  ],
  cruel: [
    N('急かす声', '命令の時間 -1 秒', cfgAdd('order.sec', -1)),
    N('ほめ上手', '従ったときのしつけ +5', cfgAdd('order.train', 5)),
    N('きびしいお姉ちゃん', '従わなかったときに削れる我慢 ×1.5', cfgMul('order.disobeyMp', 1.5)),
    N('しつけの成果', 'しつけが高いほど、吸う量が増える（しつけ 100 で ×1.3）', meterDrain('twinAngel.train', 0.3)),
    N('寄りそい', '耳拘束のキスで削れる我慢 ×1.3', cfgMul('ear.mpRate', 1.3))
  ],
  tease: [
    N('しつけの声', 'しつけの溜まる量 ×1.3', meterGain('twinAngel.train', 1.3)),
    N('ごほうびは少しだけ', '従ったときに戻る我慢 ×0.5', cfgMul('order.obeyMp', 0.5)),
    N('甘い命令', '甘い命令の吸う量 ×1.3', skillMul(['twaOrder', 'twaSig'], 1.3)),
    N('いい子の印', 'ほめほめが当たると、半分の確率で脱力（2 ターン）', onHit(['twaPraise'], 'handLed', 2, 0.5)),
    N('声のとりこ', '吸う量 ×1.15', mul('drain', 1.15))
  ]
});

// ---- ささやきの双子（意地悪なほう）：逆さの命令と、両耳いじめ ----
export const TWD_TREE = web('twinDevil', { charm: '耳舐めの道', cruel: 'メイドの道', tease: 'いたずらの道' }, ['bind', 'skill'], {
  charm: [
    N('とがった八重歯', '耳かみが当たると、3 割の確率で見とれる（1 ターン）', onHit(['twdBite'], 'gazeLocked', 1, 0.3)),
    N('手袋の手', '手で耳をふさいでの吸う量 ×1.3', skillMul(['twdBind'], 1.3)),
    N('耳舐めの主', '両耳いじめ・耳舐めの吸う量 ×1.3', skillMul(['twdBig', 'twdLick'], 1.3))
  ],
  cruel: [
    N('耳かみ上手', '耳かみ・耳舐めが当たると、3 割の確率で我慢のゆるみ（2 ターン）', onHit(['twdBite', 'twdLick'], 'manaLeak', 2, 0.3)),
    N('図星', '意地悪な囁きが当たると、4 割の確率で吸われやすい（2 ターン）', onHit(['twdTease'], 'weakExposed', 2, 0.4)),
    N('ないしょ上手', 'ないしょ話の吸う量 ×1.3', skillMul(['twdSecret', 'twdSig'], 1.3)),
    N('いじわるメイド', '悪魔のないしょ話・悪魔のご奉仕の吸う量 ×1.2。絶頂の瞬間 ×1.25', skillMul(['twdUlt', 'twdCenter'], 1.2), mul('climaxDrain', 1.25)),
    N('回りこみ', '耳から振りほどくのに要る振り向き +1', cfgAdd('ear.shake', 1))
  ],
  tease: [
    N('くすくす', '意地悪な囁きの吸う量 ×1.3', skillMul(['twdTease'], 1.3)),
    N('ひっかけ', '命令の時間 -0.5 秒（逆さの命令を見分ける暇がない）', cfgAdd('order.sec', -0.5)),
    N('意地悪な罰', '従わなかったときに削れる我慢 ×1.3', cfgMul('order.disobeyMp', 1.3)),
    N('両耳いじめ', '耳舐め（耳拘束）で削れる我慢 ×1.3', cfgMul('ear.mpRate', 1.3)),
    N('とりこの耳', '吸う量 ×1.15', mul('drain', 1.15))
  ]
});

// ---- とろけバニー（2026-11-29 に作り直し）：お尻の熱でとろけさせて、こぼれ拘束。そのあいだ、まわりの子が拾って強くなる ----
export const MLT_TREE = web('meltBunny', { charm: '熱いお尻の道', cruel: 'こぼれ拘束の道', tease: 'とろけの宴の道' }, ['bind', 'gaze'], {
  charm: [
    N('ほてったお尻', 'すりっのとろけ +5', cfgAdd('melt.hit', 5)),
    N('熱い体温', 'お尻の熱のとろけ +10', cfgAdd('melt.heat', 10)),
    N('お尻の主', 'お尻の熱・とろけ座りの吸う量 ×1.3', skillMul(['mltHeat', 'mltSig', 'mltBig'], 1.3))
  ],
  cruel: [
    N('流し目', '振り返りが当たると、半分の確率で見とれる（1 ターン）', onHit(['mltLook'], 'gazeLocked', 1, 0.5)),
    N('座りこみ', 'こぼれ拘束「お尻でとろとろ」が 4 秒長く続く', cfgAdd('melt.bindSecAdd', 4)),
    N('とろとろの床', 'こぼれ拘束でこぼれる量 +1 つぶん', cfgAdd('melt.spillAdd', 1)),
    N('早くとろける', 'こぼれ拘束を選びやすくなる・とろけが 40 から（-10）', cfgAdd('melt.bindAt', -10)),
    N('とろけさせ', 'とろけが深いほど、吸う量が増える（100 で ×1.35）', meterDrain('meltBunny.melt', 0.35, 100))
  ],
  tease: [
    N('呼び声', 'こぼれ拘束のあいだ、6 マス遠くの子まで、雫を拾いに呼ぶ', cfgAdd('melt.callRange', 6)),
    N('とろけの宴', '雫を拾った子が強くなる量 +3%（1 回ごと）', cfgAdd('melt.feastPer', 0.03)),
    N('とろけさせ上手', 'とろけの溜まる量 ×1.3', meterGain('meltBunny.melt', 1.3)),
    N('宴の主', '宴で強くなる上限 +0.4', cfgAdd('melt.feastMax', 0.4)),
    N('とろけのとりこ', '吸う量 ×1.15', mul('drain', 1.15))
  ]
});

// ---- 大きなお尻のバニー：押して、座って、夢中にさせる ----
export const BH_TREE = web('bigHipBunny', { charm: '大きなお尻の道', cruel: 'バニーの道', tease: '夢中の道' }, ['bind', 'gaze'], {
  charm: [
    N('まんまるお尻', 'お尻で押すが当たると、3 割の確率で見とれる（1 ターン）', onHit(['bhPush'], 'gazeLocked', 1, 0.3)),
    N('重たいお尻', '振り下ろしの吸う量 ×1.3', skillMul(['bhDrop'], 1.3)),
    N('お尻の主', '大きなお尻の下での吸う量 ×1.3', skillMul(['bhBig'], 1.3))
  ],
  cruel: [
    N('押し出し', 'お尻で押すのが 2 マス', flag('bh.r1')),
    N('どこでも座る', '壁際でなくても、お尻で座る（拘束）', flag('bh.r2')),
    N('ずっしり', '壁際のお尻座り（拘束）の吸う量 ×1.3', skillMul(['bhBind'], 1.3)),
    N('お尻自慢', '夢中が高いほど、吸う量が増える（夢中 100 で ×1.3）', meterDrain('bigHipBunny.craze', 0.3)),
    N('大きな影', '大きなお尻の影・お尻ふりふりの吸う量 ×1.3', skillMul(['bhSig', 'bhShake'], 1.3))
  ],
  tease: [
    N('ふりふり上手', 'お尻の技の夢中 +5', cfgAdd('craze.hit', 5)),
    N('見せつけ', '揺れるお尻を見ているあいだ溜まる夢中 ×1.5', cfgMul('craze.perSec', 1.5)),
    N('釘付け', '夢中の溜まる量 ×1.25', meterGain('bigHipBunny.craze', 1.25)),
    N('夢中の一撃', '夢中 80 で、避けられない大きな一撃（前は 100）', cfgAdd('craze.max', -20)),
    N('お尻のとりこ', '吸う量 ×1.15', mul('drain', 1.15))
  ]
});

// ---- おねだりバニー：お願いが、少しずつ大きくなる ----
export const PLD_TREE = web('pleadBunny', { charm: '指先の道', cruel: 'アイドルの道', tease: 'おねだりの道' }, ['selfAccept', 'skill'], {
  charm: [
    N('やわらかな指', '指をからめるが当たると、4 割の確率で脱力（1 ターン）', onHit(['pldHold'], 'handLed', 1, 0.4)),
    N('ちゅぱ', '指をくわえて・指ちゅぱの吸う量 ×1.3', skillMul(['pldBind', 'pldSuck'], 1.3)),
    N('指先の主', 'さいごのおねだりの吸う量 ×1.3', skillMul(['pldBig'], 1.3))
  ],
  cruel: [
    N('いじらしさ', '断ったときの「行かないで」の結界 +3 ターン', cfgAdd('plead.barrierTurns', 3)),
    N('上目づかい', 'おねだりが当たると、半分の確率で見とれる（1 ターン）', onHit(['pldPlead'], 'gazeLocked', 1, 0.5)),
    N('涙目', '「行かないで」の吸う量 ×1.4', skillMul(['pldStay'], 1.4)),
    N('もっと', 'お願いの段が高いほど、吸う量が増える（5 段で ×1.4）', meterDrain('pleadBunny.plead', 0.4, 5)),
    N('断れない子', 'おねだり・「行かないで」が当たると、4 割の確率で吸われやすい（2 ターン）', onHit(['pldPlead', 'pldStay'], 'weakExposed', 2, 0.4))
  ],
  tease: [
    N('おねだり上手', 'おねだり・おねがいの吸う量 ×1.3', skillMul(['pldPlead', 'pldSig'], 1.3)),
    N('約束の指', '指をからめるが当たると、3 割の確率で我慢のゆるみ（2 ターン）', onHit(['pldHold'], 'manaLeak', 2, 0.3)),
    N('ねだり上手', '吸う量 ×1.1', mul('drain', 1.1)),
    N('さいごまで', 'もっと、おねがい・おねだりの舞台の吸う量 ×1.2。絶頂の瞬間 ×1.2', skillMul(['pldUlt', 'pldCenter'], 1.2), mul('climaxDrain', 1.2)),
    N('ずっとお願い', '吸う量 ×1.15', mul('drain', 1.15))
  ]
});

// ---- 背後のバニー：背中に胸、力が抜けたら手で ----
export const BK_TREE = web('backBunny', { charm: '背中の道', cruel: 'バニーの道', tease: 'うしろの道' }, ['bind', 'skill'], {
  charm: [
    N('やわらかな胸', '背中にぴとっが当たると、4 割の確率で脱力（1 ターン）', onHit(['bkPress'], 'handLed', 1, 0.4)),
    N('しなやかな指', '手のしごきの吸う量 ×1.3', skillMul(['bkStroke'], 1.3)),
    N('背中の主', '背中ごしのとどめの吸う量 ×1.3', skillMul(['bkBig'], 1.3))
  ],
  cruel: [
    N('気配を消す', '「うしろ！」の振り向く時間 -0.7 秒', cfgAdd('back.warnSec', -0.7)),
    N('背中の甘さ', '背後からの技の倍率 +0.5', cfgAdd('back.mul', 0.5)),
    N('脱力の胸', 'すり抜け・うしろの気配が当たると、半分の確率で脱力（2 ターン）', onHit(['bkSlip', 'bkSig'], 'handLed', 2, 0.5)),
    N('しごき上手', '脱力しているところへの手の技の倍率 +0.5', cfgAdd('back.limpMul', 0.5)),
    N('うしろの檻', '背中の甘い檻・うしろの舞・うしろから抱きしめの吸う量 ×1.2。絶頂の瞬間 ×1.15', skillMul(['bkUlt', 'bkCenter', 'bkBind'], 1.2), mul('climaxDrain', 1.15))
  ],
  tease: [
    N('またね', '「またね」の吸う量 ×1.4', skillMul(['bkWave'], 1.4)),
    N('ふり向かせない', '「うしろ！」の振り向く時間 -0.5 秒', cfgAdd('back.warnSec', -0.5)),
    N('背中ごし', '手のしごきが当たると、3 割の確率で骨抜き（1 ターン）', onHit(['bkStroke'], 'limp', 1, 0.3)),
    N('背中の記憶', '背中にぴとっ・すり抜けが当たると、3 割の確率で吸われやすい（2 ターン）', onHit(['bkPress', 'bkSlip'], 'weakExposed', 2, 0.3)),
    N('背中のとりこ', '吸う量 ×1.15', mul('drain', 1.15))
  ]
});

// ---- 両想いのバニー：恋心で、叩けなくなる ----
export const LV_TREE = web('loveBunny', { charm: 'ハートの道', cruel: 'アイドルの道', tease: '恋心の道' }, ['selfAccept', 'bind'], {
  charm: [
    N('大きなハート', 'ハートのポーズの恋心 +5', cfgAdd('love.heart', 5)),
    N('ハートの谷間', '谷間に引き寄せ・ぎゅーの吸う量 ×1.3', skillMul(['lvBind', 'lvHug'], 1.3)),
    N('ハートの主', '両想いの抱擁の吸う量 ×1.3', skillMul(['lvBig'], 1.3))
  ],
  cruel: [
    N('見つめあい', 'ハートを作る瞬間に見ていると溜まる恋心 ×1.5', cfgMul('love.seePerSec', 1.5)),
    N('一途', '告白を断られても、恋心が 70 に戻る（前は 50）', cfgAdd('love.rejectBack', 20)),
    N('叩けない', '恋心 100 で、彼女への攻撃 さらに -20%', cfgAdd('love.attackCut', 0.2)),
    N('両想い', '恋心が高いほど、吸う量が増える（恋心 100 で ×1.3）', meterDrain('loveBunny.love', 0.3)),
    N('胸が痛い', '彼女を叩いたときに削れる我慢 ×1.5', cfgMul('love.hurtMp', 1.5))
  ],
  tease: [
    N('照れ屋', '照れ笑いが当たると、半分の確率で見とれる（1 ターン）', onHit(['lvBlush'], 'gazeLocked', 1, 0.5)),
    N('すき、すき', '恋心の溜まる量 ×1.25', meterGain('loveBunny.love', 1.25)),
    N('上目づかい', '上目づかいが当たると、半分の確率で脱力（1 ターン）', onHit(['lvGaze'], 'handLed', 1, 0.5)),
    N('はやい告白', '恋心 90 で告白する（前は 100）', cfgSet('love.confessAt', 90)),
    N('恋のとりこ', '吸う量 ×1.15', mul('drain', 1.15))
  ]
});

// ---- ひとりじめのお姉さん：彼女にしか、癒やされなくなる ----
export const PMP_TREE = web('pamperOnee', { charm: 'ぬくもりの道', cruel: 'おねえさんの道', tease: '依存の道' }, ['bind', 'selfAccept'], {
  charm: [
    N('やわらかな胸', 'よしよしの依存 +2', cfgAdd('depend.hit', 2)),
    N('あたたかな太もも', '太ももで挟むの吸う量 ×1.3', skillMul(['pmpThigh'], 1.3)),
    N('ぬくもりの主', '膝枕の子守唄の吸う量 ×1.3', skillMul(['pmpBig'], 1.3))
  ],
  cruel: [
    N('甘やかし上手', '抱きしめて癒やすの依存 +5', cfgAdd('depend.heal', 5)),
    N('わたしだけ', '依存 100 で、ほかの回復 さらに -20%', cfgAdd('depend.healCutAtMax', 0.2)),
    N('さみしがり', '彼女が見えないあいだに削れる我慢 ×1.5', cfgMul('depend.lonelyPerSec', 1.5)),
    N('ひとりじめ', '依存が高いほど、吸う量が増える（依存 100 で ×1.3）', meterDrain('pamperOnee.depend', 0.3)),
    N('見守り', 'あやし声・おいでが当たると、4 割の確率で骨抜き（2 ターン）', onHit(['pmpCoo', 'pmpSig'], 'limp', 2, 0.4))
  ],
  tease: [
    N('癒やしの罠', '抱きしめて戻る我慢 ×0.7（依存は同じだけ溜まる）', cfgMul('depend.healRate', 0.7)),
    N('甘えさせ', '依存の溜まる量 ×1.25', meterGain('pamperOnee.depend', 1.25)),
    N('あやし声', 'あやし声が当たると、4 割の確率で夢の霧（1 ターン）', onHit(['pmpCoo'], 'dreamFog', 1, 0.4)),
    N('膝枕の約束', '膝枕の誘い・膝枕の子守唄の吸う量 ×1.2', skillMul(['pmpAsk', 'pmpBig'], 1.2)),
    N('離れられない', '吸う量 ×1.15', mul('drain', 1.15))
  ]
});

// ---- 小さくする魔女：小さくして、大きなお尻の下に ----
export const SHR_TREE = web('shrinkWitch', { charm: 'お尻の魔法の道', cruel: 'サキュバスの道', tease: '縮める道' }, ['bind', 'gaze'], {
  charm: [
    N('大きなお尻', 'お尻でつぶすが当たると、3 割の確率で見とれる（1 ターン）', onHit(['shrSquash'], 'gazeLocked', 1, 0.3)),
    N('重さの魔法', 'お尻の下（拘束）・お尻でつぶすの吸う量 ×1.3', skillMul(['shrBind', 'shrSquash'], 1.3)),
    N('お尻の主', 'お尻の下の世界の吸う量 ×1.3', skillMul(['shrBig'], 1.3))
  ],
  cruel: [
    N('縮み薬', '小さくなるターン +1', cfgAdd('shrink.turns', 1)),
    N('女王さま', '小さいあいだ、まわりの子の吸う量 さらに +10%', cfgAdd('shrink.drainUp', 0.1)),
    N('見下ろし上手', '見下ろし・見下ろす影が当たると、半分の確率で見とれる（1 ターン）', onHit(['shrLook', 'shrSig'], 'gazeLocked', 1, 0.5)),
    N('小さな体', '小さくなるターン +1。絶頂の瞬間 ×1.2', cfgAdd('shrink.turns', 1), mul('climaxDrain', 1.2)),
    N('魔女の檻', '巨大なお尻の檻・見下ろす魔女の吸う量 ×1.2', skillMul(['shrUlt', 'shrCenter'], 1.2))
  ],
  tease: [
    N('ちいさな椅子', 'ちょこんと座るの吸う量 ×1.3', skillMul(['shrSit'], 1.3)),
    N('縮める魔法', '縮める魔法の吸う量 ×1.3', skillMul(['shrShrink'], 1.3)),
    N('ずっと小さく', '小さいあいだ、まわりの子の吸う量 さらに +10%', cfgAdd('shrink.drainUp', 0.1)),
    N('見上げる景色', 'ちょこんと座る・お尻の下の世界が当たると、4 割の確率で骨抜き（1 ターン）', onHit(['shrSit', 'shrBig'], 'limp', 1, 0.4)),
    N('縮みのとりこ', '吸う量 ×1.15', mul('drain', 1.15))
  ]
});

// ---- 黒い粘液の子：スキルウェブを吸い込む ----
export const GOO_TREE = web('gooGirl', { charm: '粘液の道', cruel: 'サキュバスの道', tease: '吸い込みの道' }, ['bind', 'skill'], {
  charm: [
    N('ぬるぬるの体', 'ぬるっと抱きつくが当たると、4 割の確率で我慢のゆるみ（2 ターン）', onHit(['gooHug'], 'manaLeak', 2, 0.4)),
    N('ねっとり舌', '舌で舐め取るの吸う量 ×1.3', skillMul(['gooLick'], 1.3)),
    N('粘液の主', 'ぜんぶ飲みこむの吸う量 ×1.3', skillMul(['gooBig'], 1.3))
  ],
  cruel: [
    N('とろける檻', '粘液の檻が、1.5 倍の速さで満ちる', flag('goo.r1')),
    N('固い膜', '粘液の檻を壊すのに、1 回多く叩く', flag('goo.r2')),
    N('底なし', '体の中のノードの上限 +1', flag('goo.r3')),
    N('飲みこみ上手', '檻の中でノードを吸い込む間隔 ×0.75。絶頂の瞬間 ×1.25', cfgMul('absorb.cageEverySec', 0.75), mul('climaxDrain', 1.25)),
    N('待ちぶせ', '粘液の檻の吸う量 ×1.3', skillMul(['gooCage', 'gooSig'], 1.3))
  ],
  tease: [
    N('吐き出さない', '叩かれても、ノードを吐き出す確率 ×0.5', flag('goo.t1')),
    N('舐め上手', '技が当たったときに、ノードを吸い込む確率 ×1.5', flag('goo.t2')),
    N('沈める', '粘液に沈める（拘束）で、ノードを吸い込む確率 +25%', cfgAdd('absorb.bindChance', 0.25)),
    N('ごちそうさま', '舐め取る・飲みこむが当たると、半分の確率で吸われやすい（2 ターン）', onHit(['gooLick', 'gooBig'], 'weakExposed', 2, 0.5)),
    N('黒い沼', '吸う量 ×1.15', mul('drain', 1.15))
  ]
});

// ---- くっつきバニー：腕を谷間に挟んで、離れない ----
export const CL_TREE = web('clingBunny', { charm: 'くっつきの道', cruel: 'ギャルの道', tease: '甘えんぼの道' }, ['bind', 'selfAccept'], {
  charm: [
    N('やわらか胸', '腕を谷間に・ぎゅっの吸う量 ×1.3', skillMul(['clArm', 'clHug'], 1.3)),
    N('絡みつく指', '指を絡めるの吸う量 ×1.3', skillMul(['clFingers'], 1.3)),
    N('くっつきの主', 'ずっといっしょの吸う量 ×1.3', skillMul(['clBig'], 1.3))
  ],
  cruel: [
    N('離れない', '振りほどくのに払う我慢 ×1.5', flag('cl.r1')),
    N('甘えんぼ', 'くっついているあいだ、毎ターン削れる我慢 ×1.5', cfgMul('cling.perTurnMp', 1.5)),
    N('腕まくら', 'くっついているあいだ、主人公の攻撃 さらに -15%', cfgAdd('cling.attackCut', 0.15)),
    N('べったり', '得意技「ずっといっしょ」が、くっついて 2 ターン早く使える。絶頂の瞬間 ×1.2', cfgAdd('cling.bigAfter', -2), mul('climaxDrain', 1.2)),
    N('すりすり', 'すりすりが当たると、半分の確率で見とれる（1 ターン）', onHit(['clRub'], 'gazeLocked', 1, 0.5))
  ],
  tease: [
    N('にぎにぎ', '指を絡めるが当たると、4 割の確率で脱力（1 ターン）', onHit(['clFingers'], 'handLed', 1, 0.4)),
    N('ぎゅっ', '腕を谷間に・ぎゅっが当たると、3 割の確率で骨抜き（1 ターン）', onHit(['clHug', 'clArm'], 'limp', 1, 0.3)),
    N('甘え上手', '誘い・つかまえたの吸う量 ×1.3', skillMul(['clAsk', 'clSig'], 1.3)),
    N('ずっといっしょ', '離れられない腕・くっつき大会の吸う量 ×1.2', skillMul(['clUlt', 'clCenter'], 1.2)),
    N('くっつきのとりこ', '吸う量 ×1.15', mul('drain', 1.15))
  ]
});

// ---- カジノのバニー（ボス）：賭けに誘い、勝たせてから、総取り ----
export const CAS_TREE = web('casinoBunny', { charm: '勝負の胸の道', cruel: 'バニーの道', tease: '賭けの道' }, ['bind', 'skill'], {
  charm: [
    N('魅せる胸', '賭け金の上乗せが当たると、4 割の確率で見とれる（1 ターン）', onHit(['casRaise'], 'gazeLocked', 1, 0.4)),
    N('手袋の手さばき', '手袋のシャッフルが当たると、半分の確率で夢の霧（1 ターン）', onHit(['casShuffle'], 'dreamFog', 1, 0.5)),
    N('勝負の主', '総取りの吸う量 ×1.3', skillMul(['casBig'], 1.3))
  ],
  cruel: [
    N('ハウスの掟', '賭けに負けたときの倍率 +0.5', cfgAdd('bet.loseMul', 0.5)),
    N('ツキの流れ', '賭けが 5 ターン早く来る', cfgAdd('bet.everyTurns', -5)),
    N('渋い払い戻し', '賭けに勝って戻る我慢 ×0.6', cfgMul('bet.winMp', 0.6)),
    N('総取り', 'ハウスの勝ち・夜のカジノ・総取りの吸う量 ×1.2。絶頂の瞬間 ×1.2', skillMul(['casUlt', 'casCenter', 'casBig'], 1.2), mul('climaxDrain', 1.2)),
    N('上乗せ', '賭け金の上乗せの吸う量 ×1.4', skillMul(['casRaise'], 1.4))
  ],
  tease: [
    N('勝負の札', '勝負の札・ひと勝負の吸う量 ×1.3', skillMul(['casSig', 'casBet'], 1.3)),
    N('もう一回だけ', '誘いが当たると、半分の確率で吸われやすい（2 ターン）', onHit(['casAsk'], 'weakExposed', 2, 0.5)),
    N('大勝負', '賭けに負けたときの倍率 +0.5', cfgAdd('bet.loseMul', 0.5)),
    N('胸でお支払い', '胸でお支払い（拘束）の吸う量 ×1.3', skillMul(['casBind'], 1.3)),
    N('ハウスの客', '吸う量 ×1.15', mul('drain', 1.15))
  ]
});

// ---- 周回の 3 周目「極み」（2026-11-28。data/skillTrees.js の lapReward）：その子のいちばんの特徴が、きわまる ----
//   2 周目は、どの子も「必殺技・改」（必殺技の吸う量 ×1.4・名前に「・改」）
const KIWAMI = {
  witchSuccubus: N('媚薬の極み', '媚薬の重なりの上限 +3・胸の技でこぼれる雫 +1 つぶん。吸う量 ×1.2', cfgAdd('potion.stackMax', 3), cfgAdd('spill.units', 1), mul('drain', 1.2)),
  kissBunny: N('唇の極み', '投げキッスの間隔 ×0.7・唇の跡の上限 +2。跡が多いほど、さらに吸う（いっぱいで ×1.3）。投げキッスのキスマークが 3 つ', cfgMul('throw.everySec', 0.7), cfgAdd('marksMax', 2), meterDrain('kissBunny.lips', 0.3, 5), flag('kb.markFx3')),
  hypnoSister: N('催眠の極み', '「自分から出す」が、1 つの階で 2 回まで起きる。催眠の溜まる量 ×1.3', flag('hyp.kiwami'), meterGain('hypnoSister.hypno', 1.3)),
  twinAngel: N('しつけの極み', '命令の時間 -1 秒・従ったときのしつけ +10。しつけが高いほど、さらに吸う（100 で ×1.3）', cfgAdd('order.sec', -1), cfgAdd('order.train', 10), meterDrain('twinAngel.train', 0.3)),
  twinDevil: N('両耳の極み', '耳舐め（耳拘束）で削れる我慢 ×1.5・振りほどくのに要る振り向き +1。吸う量 ×1.2', cfgMul('ear.mpRate', 1.5), cfgAdd('ear.shake', 1), mul('drain', 1.2)),
  meltBunny: N('とろけの極み', 'こぼれ拘束でこぼれる量 +1・拾った子が強くなる量 +3%。とろけが深いほど、さらに吸う（100 で ×1.3）', cfgAdd('melt.spillAdd', 1), cfgAdd('melt.feastPer', 0.03), meterDrain('meltBunny.melt', 0.3, 100)),
  bigHipBunny: N('お尻の極み', '夢中の大きな一撃が 20 早く来る。振り下ろし・大きなお尻の下での吸う量 ×1.3', cfgAdd('craze.max', -20), skillMul(['bhDrop', 'bhBig'], 1.3)),
  pleadBunny: N('おねだりの極み', 'お願いの段が高いほど、さらに吸う（5 段で ×1.5）。「行かないで」の結界 +4 ターン', meterDrain('pleadBunny.plead', 0.5, 5), cfgAdd('plead.barrierTurns', 4)),
  backBunny: N('背後の極み', '背後からの技の倍率 +1・「うしろ！」の振り向く時間 -0.5 秒', cfgAdd('back.mul', 1), cfgAdd('back.warnSec', -0.5)),
  loveBunny: N('恋の極み', '恋心 100 で、彼女への攻撃 さらに -10%。恋心の溜まる量 ×1.3', cfgAdd('love.attackCut', 0.1), meterGain('loveBunny.love', 1.3)),
  pamperOnee: N('依存の極み', '依存 100 で、ほかの回復 さらに -20%。依存が高いほど、さらに吸う（100 で ×1.3）', cfgAdd('depend.healCutAtMax', 0.2), meterDrain('pamperOnee.depend', 0.3)),
  shrinkWitch: N('縮みの極み', '小さくなるターン +2・小さいあいだ、まわりの子の吸う量 さらに +20%', cfgAdd('shrink.turns', 2), cfgAdd('shrink.drainUp', 0.2)),
  gooGirl: N('沼の極み', '体の中のノードの上限 +2・技が当たったときに吸い込む確率 ×1.5', cfgAdd('absorb.max', 2), cfgMul('absorb.hitChance', 1.5)),
  clingBunny: N('くっつきの極み', 'くっついているあいだ、主人公の攻撃 さらに -15%・毎ターン削れる我慢 ×1.5', cfgAdd('cling.attackCut', 0.15), cfgMul('cling.perTurnMp', 1.5)),
  casinoBunny: N('ハウスの極み', '賭けに負けたときの倍率 +1・賭けが 5 ターン早く来る', cfgAdd('bet.loseMul', 1), cfgAdd('bet.everyTurns', -5))
};
for (const [id, tree] of Object.entries({ witchSuccubus: WCH_TREE, kissBunny: KB_TREE, hypnoSister: HYP_TREE, twinAngel: TWA_TREE, twinDevil: TWD_TREE, meltBunny: MLT_TREE, bigHipBunny: BH_TREE, pleadBunny: PLD_TREE, backBunny: BK_TREE, loveBunny: LV_TREE, pamperOnee: PMP_TREE, shrinkWitch: SHR_TREE, gooGirl: GOO_TREE, clingBunny: CL_TREE, casinoBunny: CAS_TREE })) {
  // 2026-11-28：どの極みにも「組み合わせ技 ×1.25」（その子の入った組の技。battle/combatGirlCombo.js）
  const k = KIWAMI[id];
  tree.laps = { 3: { ...k, desc: `${k.desc}。組み合わせ技 ×1.25`, effects: [...k.effects, mul('combo', 1.25)] } };
}
