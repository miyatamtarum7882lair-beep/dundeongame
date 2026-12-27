// File: src/battle/unitQuery.js
// 戦いのしくみ（combat*.js・girls/*.js）が、何度も聞く小さな問い。c は Combat
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { SKILL_DEFS } from '../data/skills.js';

/** その女の子が、いまも階にいて、倒れていないか */
export const alive = (c, u) => Boolean(u && u.kind === 'enemy' && u.hp > 0 && c.exp?.units.includes(u));

/** その子の拘束技（無ければ null） */
export const bindSkillOf = (u) => (ENEMIES_BY_ID[u?.speciesId]?.bindSkills ?? []).find((id) => SKILL_DEFS[id]) ?? null;
