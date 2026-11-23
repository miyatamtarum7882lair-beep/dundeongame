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

export const ENEMIES = [];

// ---- 新しい子（キャラ設計書は docs/girls/<子のID>.md、しくみは battle/girls/<子のID>.js）----
ENEMIES.push(
  { id: 'thiefChan', name: 'シーフちゃん', attr: 'bust', sourceAttrs: ['bust', 'mouth'], stage: 1,
    normalSkill: 'thiefPick', bindSkills: ['thiefBackHold'], skills: ['thiefKiss', 'thiefPeek', 'thiefSig'],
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
    normalSkill: 'soleTap', bindSkills: ['soleClamp'], skills: ['soleTrip', 'soleShow', 'soleNyukko', 'soleAsk', 'soleSig'],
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

export const ENEMIES_BY_ID = Object.fromEntries(ENEMIES.map((e) => [e.id, e]));
