// File: src/data/kiwami12.js
// ステージ 1・2 の子の、周回の 3 周目「極み」（2026-11-28。data/skillTrees.js の lapReward）。
//   前は共通の中身（吸う量・絶頂の瞬間 ×1.3）だった。その子のいちばんの特徴がきわまる中身にする。
//   どれも汎用の効果（battle/skillTree.js）だけで書く。どの極みにも「組み合わせ技 ×1.25」が付く（その子の入った組の技。battle/combatGirlCombo.js）
//     skillMul   その技の吸う量
//     meterGain  たまっていくもの（カモ・唇の印 など）の溜まる量
//     meterDrain たまっていくものが多いほど、吸う量が増える
//     onHit      その子の技が当たると、主人公に一時状態
//     mul        drain（吸う量）・climaxDrain（絶頂の瞬間）・combo（その子の組み合わせ技）

const skillMul = (skills, value) => ({ kind: 'skillMul', skills, value });
const meterGain = (meter, value) => ({ kind: 'meterGain', meter, value });
const meterDrain = (meter, per, max = 100) => ({ kind: 'meterDrain', meter, per, max });
const onHit = (skills, status, turns, chance) => ({ kind: 'onHit', skills, status, turns, chance });
const mul = (key, value) => ({ kind: 'mul', key, value });
const COMBO = mul('combo', 1.25);
const N = (name, desc, ...effects) => ({ name, desc: `${desc}。組み合わせ技 ×1.25`, effects: [...effects, COMBO] });

export const KIWAMI12 = {
  // ---- ステージ 1 ----
  thiefChan: N('カモの極み', 'カモ度の溜まる量 ×1.5。カモ度が高いほど、さらに吸う（100 で ×1.3）。背面ホールド・胸の目隠しスリの吸う量 ×1.3',
    meterGain('thiefChan.kamo', 1.5), meterDrain('thiefChan.kamo', 0.3), skillMul(['thiefBackHold', 'thiefSig'], 1.3)),
  kissDevil: N('唇の印の極み', '唇の印の溜まる量 ×1.5。印が多いほど、さらに吸う（いっぱいで ×1.4）。深吸いバキュームキス・降りそそぐキスの雨 ×1.3',
    meterGain('kissDevil.mark', 1.5), meterDrain('kissDevil.mark', 0.4, 5), skillMul(['kissVacuum', 'kissRain'], 1.3)),
  peachGal: N('甘い匂いの極み', 'とろけの溜まる量 ×1.5。とろけているほど、さらに吸う（100 で ×1.3）。ももの香りの大旋風が当たると、半分の確率で夢の霧（2 ターン）',
    meterGain('peachGal.melt', 1.5), meterDrain('peachGal.melt', 0.3), onHit(['peachHurricane', 'peachSwing'], 'dreamFog', 2, 0.5)),
  jitoMaid: N('記録の極み', '観察の溜まる量 ×1.5。弱点の観察記録・本日の弱点・果てる宣言の吸う量 ×1.35',
    meterGain('jitoMaid.watch', 1.5), skillMul(['maidReport', 'maidSig', 'maidDeclare'], 1.35)),
  sweetOnee: N('甘やかしの極み', '安心の溜まる量 ×1.5。安心が高いほど、さらに吸う（100 で ×1.3）。とろとろ甘やかしドレインが当たると、骨抜き（2 ターン）',
    meterGain('sweetOnee.relief', 1.5), meterDrain('sweetOnee.relief', 0.3), onHit(['sweetDrain', 'sweetSig'], 'limp', 2, 1)),
  fallenSister: N('審判の極み', '審判の踏みしめ・終課の鐘・宣告の吸う量 ×1.4。審判の踏みしめが当たると、見とれる（1 ターン）',
    skillMul(['sisterJudge', 'sisterSig', 'sisterDecree'], 1.4), onHit(['sisterJudge'], 'gazeLocked', 1, 1)),
  fallenDancer: N('熱狂の極み', '熱狂の溜まる量 ×1.5。熱狂が高いほど、さらに吸う（100 で ×1.3）。腰振り搾りの舞・熱砂の舞台 ×1.3',
    meterGain('fallenDancer.fever', 1.5), meterDrain('fallenDancer.fever', 0.3), skillMul(['dancerShow', 'dancerSig'], 1.3)),
  pinkBreathImp: N('吐息の極み', 'とろとろ吐息の海・桃色吐息の嵐・吐息のリングの吸う量 ×1.4。吐息が当たると、3 割の確率で我慢がゆるむ（2 ターン）',
    skillMul(['impOcean', 'impSig', 'impRing'], 1.4), onHit(['impPuff', 'impKiss', 'impRain'], 'manaLeak', 2, 0.3)),
  bustSuccubus: N('わからせの極み', 'おっぱい中毒の溜まる量 ×1.5。中毒が高いほど、さらに吸う（100 で ×1.4）。わからせぱふぱふ ×1.3',
    meterGain('bustSuccubus.addict', 1.5), meterDrain('bustSuccubus.addict', 0.4), skillMul(['succWakarase', 'succSig'], 1.3)),
  plumpGal: N('特等席の極み', 'ときめきの溜まる量 ×1.5。ときめきが高いほど、さらに吸う（100 で ×1.3）。むちむちプレス・全身ホールド ×1.3',
    meterGain('plumpGal.thrill', 1.5), meterDrain('plumpGal.thrill', 0.3), skillMul(['plumpSig', 'plumpHold'], 1.3)),
  // ---- ステージ 2 ----
  nekoMaid: N('つまみ食いの極み', 'つまみ食いの溜まる量 ×1.5。ぜんぶもらうにゃ・ねこの手のいたずら ×1.35。ざらざら舌が当たると、脱力（2 ターン）',
    meterGain('nekoMaid.snack', 1.5), skillMul(['nekoAll', 'nekoSig'], 1.35), onHit(['nekoLick'], 'handLed', 2, 1)),
  soleImp: N('ほぐしの極み', 'ほぐれの溜まる量 ×1.5。ほぐれているほど、さらに吸う（100 で ×1.3）。にゅっこにゅっこ按摩 ×1.3',
    meterGain('soleImp.loose', 1.5), meterDrain('soleImp.loose', 0.3), skillMul(['soleNyukko', 'soleSig'], 1.3)),
  sexyBunny: N('ビームの極み', 'セクシービーム・ゼロ距離セクシービーム・胸元の照準の吸う量 ×1.4。ビームが当たると、見とれる（1 ターン）',
    skillMul(['bunnyBeam', 'bunnyZero', 'bunnySig'], 1.4), onHit(['bunnyBeam', 'bunnyZero'], 'gazeLocked', 1, 1)),
  traineeSuccubus: N('成長の極み', '自信の溜まる量 ×1.5。自信が高いほど、さらに吸う（100 で ×1.4）',
    meterGain('traineeSuccubus.conf', 1.5), meterDrain('traineeSuccubus.conf', 0.4)),
  bustOnee: N('ねんねの極み', '甘えの溜まる量 ×1.5。甘えているほど、さらに吸う（100 で ×1.3）。ぱふぱふ子守唄が当たると、骨抜き（2 ターン）',
    meterGain('bustOnee.amae', 1.5), meterDrain('bustOnee.amae', 0.3), onHit(['boPafu', 'boSig'], 'limp', 2, 1)),
  hipOnee: N('お仕置きの極み', 'お尻カウンター・お仕置き尻圧・お尻のお仕置きの吸う量 ×1.4。カウンターが当たると、吸われやすくなる（2 ターン）',
    skillMul(['hoCounter', 'hoPunish', 'hoSig'], 1.4), onHit(['hoCounter'], 'weakExposed', 2, 1)),
  hipThief: N('行き止まりの極み', '壁ぎわお尻ばさみ・お尻で通せんぼの吸う量 ×1.4。入れ替えが当たると、見とれる（1 ターン）',
    skillMul(['hthWall', 'hthSig', 'hthBlock'], 1.4), onHit(['hthSwap'], 'gazeLocked', 1, 1)),
  nigiIdol: N('握手会の極み', '観察の溜まる量 ×1.5。観察が多いほど、さらに吸う（100 で ×1.3）。ファンサの握手会 ×1.3',
    meterGain('nigiIdol.watch', 1.5), meterDrain('nigiIdol.watch', 0.3), skillMul(['idolFansa', 'idolSig'], 1.3)),
  thighBunny: N('太ももの極み', '刻みの溜まる量 ×1.5。刻みの太ももしぼり・むちもものおひざの吸う量 ×1.35',
    meterGain('thighBunny.mark', 1.5), skillMul(['tbCarve', 'tbSig'], 1.35)),
  princess: N('姫の極み', 'バキュームキス・姫の大饗宴の吸う量 ×1.4。姫の口づけが当たると、見とれる（1 ターン）',
    skillMul(['himeVacuum', 'himeFeast'], 1.4), onHit(['himeKiss', 'himeSig'], 'gazeLocked', 1, 1))
};
