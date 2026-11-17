// File: tools/testFixtures.mjs
// テスト専用の仮の子。ゲームの名簿（src/data/enemies.js）には入れず、テストの最初に足す。
//   部位の組み合わせなど、仮の子 2 人（kissDevil・thiefChan）だけでは作れない場面を確かめるため
import { ENEMIES, ENEMIES_BY_ID } from '../src/data/enemies.js';

const FIXTURES = [
  { id: 'fixBust', name: 'テスト用（胸）', attr: 'bust', trial: true, spriteFallback: 'thiefChan.twin_tail',
    normalSkill: 'pafuAttack', bindSkills: ['onechanPafu'], skills: ['sexyPose'], advancedSkill: null, choiceSkill: null },
  { id: 'fixHand', name: 'テスト用（手）', attr: 'hand', trial: true, spriteFallback: 'thiefChan.straight',
    normalSkill: 'normalAttack', bindSkills: [], skills: ['sexyPose'], advancedSkill: null, choiceSkill: null },
  { id: 'fixMouth', name: 'テスト用（口）', attr: 'mouth', trial: true, spriteFallback: 'thiefChan.straight',
    normalSkill: 'kissAttack', bindSkills: ['levelDrainKiss'], skills: ['blowKiss'], advancedSkill: null, choiceSkill: null }
];

/** テスト用の子を名簿に足す（何度呼んでもよい） */
export function addFixtureGirls() {
  for (const f of FIXTURES) {
    if (ENEMIES_BY_ID[f.id]) continue;
    ENEMIES.push(f);
    ENEMIES_BY_ID[f.id] = f;
  }
}
