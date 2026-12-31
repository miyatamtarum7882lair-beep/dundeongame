import { stage3Skills } from './stage3Girls.js';
import { stage4Skills } from './stage4Girls.js';
import { stage5Skills, STAGE5_TABLE, GIRL5_TABLE } from './stage5Girls.js';
import { SUMMON_ENEMY } from './summonGirls.js';
import { EAST_ENEMY } from './eastGirls.js';
import { ACADEMY_ENEMY, ACADEMY_BOSS } from './academyGirls.js';
import { LAGOON_ENEMY } from './lagoonGirls.js';
import { FOUR_ENEMY } from './fourGirls.js';
// File: src/data/enemies.js
// 敵ロスター。作り直し（docs/rework-plan.md）で、いままでの 98 人は外した。
// 新しい子は、キャラ設計書（docs/girls/<子のID>.md）を作ってから一人ずつ足す。いまはステージ 1 の 10 人（うちユニーク 2 人）と、
// ステージ 2 の 10 人（うちユニーク 2 人・ボス 1 人。docs/stage2/design.md）。stage：その子が出るステージ（data/stages.js の spawnWeightsFor）
// skills ははじめから使う特殊攻撃（スキルツリーで覚える技は data/skillTrees.js）、bindSkills は拘束技（中身は data/skills.js）。
// その子だけのしくみは battle/girls/<子のID>.js。見た目（髪型・髪の色）は data/girlLooks.js

export const ATTRS = {
  mouth: { label: '口', color: '#e0314f', icon: '唇' },
  bust: { label: '胸', color: '#ff7bb5', icon: 'ハート' },
  hip: { label: '尻', color: '#a35cff', icon: '菱形' },
  foot: { label: '足', color: '#3fc9c0', icon: '靴' },
  hand: { label: '手', color: '#ff8a6b', icon: '手' },
  all: { label: '全', color: '#ffffff', icon: '星' }
};
export const RESIST_PARTS = Object.keys(ATTRS).filter((attr) => attr !== 'all');

export const ENEMIES = [];

// ---- 新しい子（キャラ設計書は docs/girls/<子のID>.md、しくみは battle/girls/<子のID>.js）----
ENEMIES.push(
  { id: 'thiefChan', name: 'シーフちゃん', attr: 'bust', sourceAttrs: ['bust', 'mouth'], stage: 1,
    normalSkill: 'thiefPick', bindSkills: ['thiefBackHold', 'thiefSpillHold'], skills: ['thiefKiss', 'thiefPeek', 'thiefSig'],
    advancedSkill: null, choiceSkill: 'thiefPeek' },
  { id: 'kissDevil', name: 'キス小悪魔', attr: 'mouth', stage: 1,
    normalSkill: 'kissPeck', bindSkills: ['kissHug'], skills: ['kissTriple', 'kissVacuum', 'kissRain'],
    advancedSkill: null, choiceSkill: 'kissAsk' },
  { id: 'peachGal', name: 'ももちゃん', attr: 'hip', stage: 1,
    normalSkill: 'peachRub', bindSkills: ['peachCushion'], skills: ['peachSwing', 'peachBeg', 'peachHurricane'],
    advancedSkill: null, choiceSkill: 'peachBeg' },
  { id: 'jitoMaid', name: 'メイドさん', attr: 'foot', sourceAttrs: ['foot', 'bust'], stage: 1, maid: true,
    normalSkill: 'maidStepOn', bindSkills: ['maidKnee'], skills: ['maidReport', 'maidZone', 'maidSig', 'maidDeclare'],
    advancedSkill: null, choiceSkill: 'maidZone' },
  { id: 'sweetOnee', name: '甘やかしお姉さん', attr: 'hand', stage: 1,
    normalSkill: 'sweetPat', bindSkills: ['sweetHold'], skills: ['sweetBeckon', 'sweetHeart', 'sweetDrain', 'sweetRest', 'sweetSig'],
    advancedSkill: null, choiceSkill: 'sweetRest' },
  // ---- ステージ 1 の後半の 5 人（2026-11-19。docs/girls/<ID>.md・data/stage1Girls.js）。unique：ユニーク（docs/girls/unique.md）----
  { id: 'fallenSister', name: '堕ちたシスター', attr: 'foot', stage: 1,
    normalSkill: 'sisterStep', bindSkills: ['sisterLegs'], skills: ['sisterDecree', 'sisterKneel', 'sisterJudge', 'sisterPray', 'sisterSig'],
    advancedSkill: null, choiceSkill: 'sisterPray' },
  { id: 'fallenDancer', name: '堕ちた踊り子', attr: 'hip', stage: 1,
    normalSkill: 'dancerHip', bindSkills: ['dancerSeat'], skills: ['dancerTurn', 'dancerBell', 'dancerShow', 'dancerAsk', 'dancerSig'],
    advancedSkill: null, choiceSkill: 'dancerAsk' },
  { id: 'pinkBreathImp', name: '桃色吐息小悪魔', attr: 'mouth', stage: 1,
    normalSkill: 'impPuff', bindSkills: ['impKiss'], skills: ['impRain', 'impRing', 'impOcean', 'impAsk', 'impSig'],
    advancedSkill: null, choiceSkill: 'impAsk' },
  { id: 'bustSuccubus', name: 'おっぱいサキュバス', attr: 'bust', stage: 1, unique: true,
    normalSkill: 'succPafu', bindSkills: ['succSqueeze'], skills: ['succShow', 'succPull', 'succWakarase', 'succAsk', 'succSig'],
    advancedSkill: null, choiceSkill: 'succAsk' },
  { id: 'plumpGal', name: 'むちむちギャル', attr: 'bust', sourceAttrs: ['bust', 'foot'], stage: 1, unique: true,
    normalSkill: 'plumpHug', bindSkills: ['plumpHold'], skills: ['plumpThigh', 'plumpCome', 'plumpWatch', 'plumpAsk', 'plumpSig'],
    advancedSkill: null, choiceSkill: 'plumpAsk' }
);

// ---- ステージ 2（甘い香りの草原）の 10 人（2026-11-21。docs/stage2/design.md・data/stage2Girls.js）----
//   boss：ボス（ふつうの階には分身 cloneSpawn として出る。本体は最後の階だけ。battle/girls/princess.js）
ENEMIES.push(
  { id: 'nekoMaid', name: 'ねこみみメイド', attr: 'hand', sourceAttrs: ['hand', 'mouth', 'bust'], stage: 2,
    normalSkill: 'nekoPunch', bindSkills: ['nekoRub'], skills: ['nekoSnatch', 'nekoLick', 'nekoAll', 'nekoAsk', 'nekoSig'],
    advancedSkill: null, choiceSkill: 'nekoAsk' },
  { id: 'soleImp', name: 'あしうら小悪魔', attr: 'foot', stage: 2,
    normalSkill: 'soleTap', bindSkills: ['soleClamp', 'soleSpillBind'], skills: ['soleTrip', 'soleShow', 'soleNyukko', 'soleAsk', 'soleSig'],
    advancedSkill: null, choiceSkill: 'soleAsk' },
  { id: 'sexyBunny', name: 'セクシーバニー', attr: 'bust', stage: 2, unique: true,
    normalSkill: 'bunnyBow', bindSkills: ['bunnyEscort'], skills: ['bunnyBeam', 'bunnyPull', 'bunnyZero', 'bunnyAsk', 'bunnySig'],
    advancedSkill: null, choiceSkill: 'bunnyAsk' },
  { id: 'traineeSuccubus', name: '見習いサキュバス', attr: 'hand', sourceAttrs: ['hand', 'bust'], stage: 2,
    normalSkill: 'trnTouch', bindSkills: ['trnHold'], skills: ['trnStudy', 'trnShow', 'trnFirst', 'trnAsk', 'trnSig'],
    advancedSkill: null, choiceSkill: 'trnAsk' },
  { id: 'bustOnee', name: 'おっぱいお姉さん', attr: 'bust', stage: 2,
    normalSkill: 'boPat', bindSkills: ['boPillow'], skills: ['boLullaby', 'boHug', 'boPafu', 'boAsk', 'boSig'],
    advancedSkill: null, choiceSkill: 'boAsk' },
  { id: 'hipOnee', name: 'お尻お姉さん', attr: 'hip', stage: 2, unique: true,
    normalSkill: 'hoBump', bindSkills: ['hoSit'], skills: ['hoStance', 'hoShow', 'hoCounter', 'hoPunish', 'hoAsk', 'hoSig', 'hoSeal'],
    advancedSkill: null, choiceSkill: 'hoAsk' },
  { id: 'hipThief', name: 'お尻シーフ', attr: 'hip', stage: 2, lurksDeadEnd: true,   // 行き止まりで待ち伏せ（exploration.lurkAtDeadEnds）
    normalSkill: 'hthPush', bindSkills: ['hthBlock'], skills: ['hthLure', 'hthSwap', 'hthWall', 'hthAsk', 'hthSig'],
    advancedSkill: null, choiceSkill: 'hthAsk' },
  { id: 'nigiIdol', name: 'にぎにぎアイドル', attr: 'hand', stage: 2,
    normalSkill: 'idolShake', bindSkills: ['idolNigi'], skills: ['idolHold', 'idolWhisper', 'idolFansa', 'idolAsk', 'idolSig'],
    advancedSkill: null, choiceSkill: 'idolAsk' },
  { id: 'thighBunny', name: 'むちももバニー', attr: 'foot', stage: 2,
    normalSkill: 'tbTouch', bindSkills: ['tbPillow'], skills: ['tbSqueeze', 'tbShow', 'tbCarve', 'tbAsk', 'tbSig'],
    advancedSkill: null, choiceSkill: 'tbAsk' },
  { id: 'princess', name: 'おひめさま', attr: 'mouth', sourceAttrs: ['mouth'], stage: 2, boss: true, cloneSpawn: true,   // 2026-11-23：口がチャームポイント（拘束も口）
    normalSkill: 'himeKiss', bindSkills: ['himeEmbrace'], skills: ['himeSplit', 'himeSwap', 'himeVacuum', 'himeAsk', 'himeFeast', 'himeSig'],
    advancedSkill: null, choiceSkill: 'himeAsk' }
);

// ---- ステージ 3（淫魔の繁華街）の 15 人（2026-11-27。docs/stage3/design.md・data/stage3Girls.js）----
//   技の並びは data/stage3Girls.js の表から。boss：最後の階（カジノ）だけに出る（ふつうの階には出ない）
const S3 = (id, name, attr, sourceAttrs, extra = {}) => {
  const s = stage3Skills(id);
  return { id, name, attr, sourceAttrs, stage: 3, normalSkill: s.normalSkill, bindSkills: s.bindSkills, skills: s.skills, advancedSkill: null, choiceSkill: s.choiceSkill, ...extra };
};
ENEMIES.push(
  S3('witchSuccubus', 'ウィッチサキュバス', 'bust', ['bust', 'mouth']),
  S3('kissBunny', '投げキッスのバニー', 'mouth', ['mouth']),
  S3('hypnoSister', '清楚なシスター', 'bust', ['bust', 'mouth'], { unique: true }),
  S3('twinAngel', 'ささやきの双子', 'mouth', ['mouth']),
  S3('twinDevil', 'ささやきの双子（妹）', 'mouth', ['mouth', 'hand']),
  S3('meltBunny', 'とろけバニー', 'hip', ['hip']),
  S3('bigHipBunny', '大きなお尻のバニー', 'hip', ['hip']),
  S3('pleadBunny', 'おねだりバニー', 'hand', ['hand', 'mouth']),
  S3('backBunny', '背後のバニー', 'bust', ['bust', 'hand']),
  S3('loveBunny', '両想いのバニー', 'bust', ['bust']),
  S3('pamperOnee', 'ひとりじめのお姉さん', 'bust', ['bust', 'foot']),
  S3('shrinkWitch', '小さくする魔女', 'hip', ['hip']),
  S3('gooGirl', '黒い粘液の子', 'bust', ['bust', 'mouth'], { unique: true }),
  S3('clingBunny', 'くっつきバニー', 'bust', ['bust', 'hand']),
  S3('casinoBunny', 'カジノのバニー', 'bust', ['bust', 'hand'], { boss: true })
);

// ---- ステージ 4（2026-12-01。docs/stage4/design.md。表は data/stage4Girls.js、しくみは battle/girls/stage4/）----
const S4 = (id, name, attr, sourceAttrs, extra = {}) => {
  const s = stage4Skills(id);
  return { id, name, attr, sourceAttrs, stage: 4, normalSkill: s.normalSkill, bindSkills: s.bindSkills, skills: s.skills, advancedSkill: null, choiceSkill: s.choiceSkill, ...extra };
};
ENEMIES.push(
  S4('headMaid', 'メイド長', 'all', ['mouth', 'bust', 'hand', 'hip', 'foot'], { boss: true }),
  S4('brattyMaid', '生意気なネコメイド', 'mouth', ['mouth', 'bust']),   // 2026-12-02：口（遠隔耳舐め魔法）が中心。2026-12-03：チャームポイントは口と胸だけ（間合いを保ち、近づくと胸でためらわせる）
  S4('wetMaid', '濡れたメイド', 'mouth', ['bust', 'mouth']),
  S4('skirtMaid', 'たくし上げのメイド', 'foot', ['foot', 'bust']),
  S4('maskedNun', 'マスクのシスター', 'hip', ['hip']),
  S4('glassSaint', 'ドレインスライムの魔女', 'bust', ['bust', 'mouth'], { unique: true }),   // 2026-12-01：ステンドグラスの聖女から変えた（id はそのまま）
  S4('tamer', 'なつかせ上手のトレーナー', 'hip', ['hip']),
  S4('hoseOnee', 'パンストのお姉さん', 'foot', ['foot']),
  S4('milkMama', 'ミルクのお姉さん', 'bust', ['bust']),
  S4('secretarySucc', '爆乳サキュバス', 'bust', ['bust']),   // 2026-12-03：秘書から作り直し。おっぱいだけ
  S4('latexDoll', 'ラバースーツの人形', 'bust', ['bust']),
  S4('smugAngel', '小生意気な天使', 'mouth', ['bust', 'mouth']),
  S4('veilDancer', 'ヴェールの踊り子', 'bust', ['bust', 'foot']),
  S4('bustFox', 'もみくちゃの狐', 'bust', ['bust']),
  S4('peonyFox', '牡丹の狐', 'bust', ['bust']),   // 2026-12-01：お尻を外した
  S4('oldFox', '千年の狐', 'bust', ['bust'], { unique: true })
);

// ---- 最後のステージ（2026-12-05。docs/final-girls/design.md。表は data/stage5Girls.js）----
//   全員、生まれつきのエリート（native：STAGE5_TABLE の native。dungeon/exploration.js の spawnEnemy）
const S5 = (id, name, attr, sourceAttrs) => {
  const s = stage5Skills(id);
  const t = STAGE5_TABLE[id];
  return { id, name, attr, sourceAttrs, stage: 5, normalSkill: s.normalSkill, bindSkills: s.bindSkills, skills: s.skills, advancedSkill: null, choiceSkill: s.choiceSkill,
    native: t.native, ...(t.unique ? { unique: true } : {}), ...(t.boss ? { boss: true } : {}), ...(t.final ? { finalBoss: true } : {}) };
};
ENEMIES.push(
  S5('queenSucc', '女王さまサキュバス', 'foot', ['foot']),
  S5('hushCat', 'ないしょの猫娘', 'mouth', ['mouth', 'bust']),
  S5('dragonMiko', 'はだしの竜娘', 'bust', ['bust']),
  S5('lickOnee', '見せなめのお姉さん', 'mouth', ['mouth']),
  S5('dropoutMage', '落ちこぼれ魔導師', 'bust', ['bust']),
  S5('crestGal', '淫紋ギャル', 'bust', ['bust']),
  S5('fallingAngel', '堕ちかけの天使', 'bust', ['bust']),
  S5('scentBunny', '香りのバニー', 'bust', ['bust']),
  S5('squatBunny', 'しゃがみバニーメイド', 'hip', ['hip']),
  S5('whiteSucc', '純白のサキュバス', 'bust', ['bust']),
  S5('bellGirl', '鈴の子', 'bust', ['bust']),
  S5('crowdOnee', '満員のお姉さん', 'hip', ['hip']),   // 2026-12-06：お尻だけ
  S5('copyImp', 'まねっこ小悪魔', 'mouth', ['mouth', 'bust']),   // 2026-12-06：口・胸（まねっこのしくみは無くした）
  S5('prefect', '風紀委員長', 'mouth', ['mouth', 'bust']),   // 2026-12-06：口・胸
  S5('clawFiend', '爪の大悪魔', 'bust', ['bust', 'foot']),
  S5('collarImp', '首輪の小悪魔', 'mouth', ['mouth']),
  S5('rainOnee', '雨宿りのお姉さん', 'bust', ['bust']),
  S5('pirate', '女海賊', 'hand', ['hand']),
  S5('seniorWitch', '魔法学園の上級生', 'bust', ['bust']),
  S5('bully', 'いじめっ子', 'bust', ['bust', 'hand']),
  S5('peachHorn', '寝室の姉サキュバス', 'mouth', ['mouth', 'bust']),
  S5('violetHorn', '寝室の妹サキュバス', 'bust', ['bust', 'hand']),
  S5('pinkSaint', '慈愛の聖女', 'bust', ['bust', 'mouth'])   // 2026-12-06：胸・口
);

// ---- 2026-12-10：出るステージの付け替え（docs/enemy-restage.md）----
//   ステージの舞台に合わせて、子の出るステージを変えた。人数もならした（10・10・15・16・23 → 14・14・15・16・15）
//   強さと組み合わせは考えない。マップごとの出やすさは data/terrainCast.js・mansionRooms.js（屋敷）・castleCast.js（城）
export const RESTAGE = {
  // 迷宮へ：牢獄の首輪・霧の浴場の見せなめ・崩れた書庫の失敗魔法と、棚の陰のささやき
  collarImp: 1, lickOnee: 1, dropoutMage: 1, twinAngel: 1, twinDevil: 1,
  // 草原へ：お花畑の香り・草むらのないしょ・牧場のミルク・お散歩のトレーナー・どこまでもついてくる鈴
  scentBunny: 2, hushCat: 2, milkMama: 2, tamer: 2, bellGirl: 2,
  // 繁華街へ：雨の裏通り・満員の人混み・酒場の海賊
  rainOnee: 3, crowdOnee: 3, pirate: 3,
  // 屋敷へ：メイドのお屋敷（メイド長の下）
  jitoMaid: 4, nekoMaid: 4,
  // 2026-12-31：淫魔城は、ウェブのいちばん育った子たちが来るステージになった（利用者の決定。battle/castleCall.js）。
  //   城にしか出なかった 14 人は、それぞれに合うステージへ。城には、育てば、だれでも来る
  queenSucc: 1, clawFiend: 1,                                               // 迷宮：地の底の女王と、その奥の大悪魔
  squatBunny: 3, crestGal: 3,                                               // 繁華街：夜の店のバニーメイド・淫紋のギャル
  dragonMiko: 6, shrinkWitch: 6, copyImp: 6, peachHorn: 6, violetHorn: 6,   // 東洋の町：社の竜娘・薬屋の魔女・縁日の小悪魔・宿の姉妹
  prefect: 7, seniorWitch: 7, bully: 7,                                     // 学園：風紀委員長・上級生・いじめっ子
  whiteSucc: 8, fallingAngel: 8                                             // 水の都：白い都の純白と、舞いおりた天使
};
// ---- 2026-12-10：ユニーク（特別な敵。HP・吸う量 ×1.3・倒すと雪辱ポイント・金の飾り）を、一度やめた ----
//   UNIQUE_ON を true に戻すと、元のユニーク（wasUnique）が戻る。しくみのコード（battle/combatUnique.js など）は残してある
export const UNIQUE_ON = false;
for (const e of ENEMIES) {
  if (RESTAGE[e.id]) { e.homeStage = e.stage; e.stage = RESTAGE[e.id]; }
  if (e.unique) { e.wasUnique = true; if (!UNIQUE_ON) delete e.unique; }
}

// ---- 召喚の子 7 人（2026-12-12。docs/summon-girls/design.md・data/summonGirls.js）----
//   召喚でだけ出る（battle/combatSummon.js）。ふだんの出現・組み合わせ・混ざりには入らない（npcOnly・summonOnly）。ボス級
for (const [id, [name, attr, sourceAttrs]] of Object.entries(SUMMON_ENEMY)) {
  const s = stage5Skills(id);
  ENEMIES.push({ id, name, attr, sourceAttrs, stage: 98, npcOnly: true, summonOnly: true, normalSkill: s.normalSkill, bindSkills: s.bindSkills, skills: s.skills, advancedSkill: null, choiceSkill: s.choiceSkill,
    native: GIRL5_TABLE[id].native });
}

// ---- 東洋の町の子 6 人（2026-12-15。docs/new-girls-2/design.md・data/eastGirls.js）----
//   ステージ「東洋の町」（ステージ 6）の子。生まれつきのエリートではない（エリートは、ふつうの子と同じ割合）
for (const [id, [name, attr, sourceAttrs]] of Object.entries(EAST_ENEMY)) {
  const s = stage5Skills(id);
  ENEMIES.push({ id, name, attr, sourceAttrs, stage: 6, normalSkill: s.normalSkill, bindSkills: s.bindSkills, skills: s.skills, advancedSkill: null, choiceSkill: s.choiceSkill });
}

// ---- サキュバス学園の子（2026-12-18。docs/academy/design.md・data/academyGirls.js）----
//   ステージ「サキュバス学園」（ステージ 7）の子。ステージは、まだ無い（いまは、技の回想・模擬戦から）。生まれつきのエリートではない
//   ボスは、胸の天秤の生徒会長（ACADEMY_BOSS。ステージができたら、最後の階にだけ出る：exploration.placeStageBoss）
for (const [id, [name, attr, sourceAttrs]] of Object.entries(ACADEMY_ENEMY)) {
  const s = stage5Skills(id);
  ENEMIES.push({ id, name, attr, sourceAttrs, stage: 7, normalSkill: s.normalSkill, bindSkills: s.bindSkills, skills: s.skills, advancedSkill: null, choiceSkill: s.choiceSkill,
    ...(id === ACADEMY_BOSS ? { boss: true } : {}) });
}

// ---- 花ひらく水の都の子 15 人（2026-12-30。docs/new-girls-3/・data/lagoonGirls.js）----
//   ステージ「花ひらく水の都」（ステージ 8）の子。生まれつきのエリートではない。ボスは、まだいない
for (const [id, [name, attr, sourceAttrs]] of Object.entries(LAGOON_ENEMY)) {
  const s = stage5Skills(id);
  ENEMIES.push({ id, name, attr, sourceAttrs, stage: 8, normalSkill: s.normalSkill, bindSkills: s.bindSkills, skills: s.skills, advancedSkill: null, choiceSkill: s.choiceSkill });
}

// ---- もとは連れて歩ける仲間だった 4 人（2026-12-31。docs/four-girls.md・data/fourGirls.js）----
//   メイドちゃんは夢見の屋敷・ギャルちゃんは淫魔の繁華街・チャイナのおねえさんとねこちゃんは東洋の町の、ふつうの子として出る
for (const [id, [name, attr, sourceAttrs, stage]] of Object.entries(FOUR_ENEMY)) {
  const s = stage5Skills(id);
  ENEMIES.push({ id, name, attr, sourceAttrs, stage, normalSkill: s.normalSkill, bindSkills: s.bindSkills, skills: s.skills, advancedSkill: null, choiceSkill: s.choiceSkill });
}

export const ENEMIES_BY_ID = Object.fromEntries(ENEMIES.map((e) => [e.id, e]));

// ---- 堕ちた仲間（2026-12-04。data/companions.js の FALLEN_OF・台詞は data/dialogue/fallenCompanions.js）----
//   さらわれて戻らなかった仲間が、あとの冒険で女の子として出てくる（battle/combatCompanion.js の companionFallenFloor）。ふだんの出現には入らない（npcOnly）
//   技は、似た子から借りる（kitOf：その子のしくみ・技の表）。見た目（ドット絵・髪型・髪の色）は、元の仲間と同じ。一枚絵は、拠点の立ち姿から設定できる
const FALLEN = (id, name, fallenOf, kitOf, attr, sourceAttrs) => {
  const k = ENEMIES_BY_ID[kitOf];
  return { id, name, attr, sourceAttrs, stage: 99, npcOnly: true, fallenOf, kitOf, normalSkill: k.normalSkill, bindSkills: [...k.bindSkills], skills: [...k.skills], advancedSkill: null, choiceSkill: k.choiceSkill };
};
for (const e of [
  FALLEN('fallenPriest', '堕ちた僧侶ちゃん', 'priest', 'bustOnee', 'bust', ['bust', 'mouth']),
  FALLEN('fallenMage', '堕ちた魔法使いちゃん', 'mage', 'thighBunny', 'foot', ['foot', 'hip']),
  FALLEN('fallenMonk', '堕ちた武闘家ちゃん', 'monk', 'plumpGal', 'bust', ['bust', 'foot'])
]) { ENEMIES.push(e); ENEMIES_BY_ID[e.id] = e; }

/** 技・しくみの持ち主（借りている子は、借りた先） */
export function kitIdOf(speciesId) {
  return ENEMIES_BY_ID[speciesId]?.kitOf ?? speciesId;
}
