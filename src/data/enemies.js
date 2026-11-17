// File: src/data/enemies.js
// 敵ロスター。作り直し（docs/rework-plan.md）で、いままでの 98 人は外した。
// 新しい子は、キャラ設計書（docs/girls/<子のID>.md）を作ってから一人ずつ足す。いまはステージ 1 の 5 人。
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
    advancedSkill: null, choiceSkill: 'sweetRest' }
);

export const ENEMIES_BY_ID = Object.fromEntries(ENEMIES.map((e) => [e.id, e]));
