// File: src/battle/unitQuery.js
// 戦いのしくみ（combat*.js・girls/*.js）が、何度も聞く小さな問い。c は Combat
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { SKILL_DEFS } from '../data/skills.js';

/** その女の子が、いまも階にいて、倒れていないか */
export const alive = (c, u) => Boolean(u && u.kind === 'enemy' && u.hp > 0 && c.exp?.units.includes(u));

/**
 * 戦いの中で分かれた分身・幻か：狐の分身（foxCloneOf）・満員のお姉さんの人混み（crowdOf）・聖女の幻（shadeOf）・舞踏会のおひめさまの分身（clone）
 *   ふつうの階のおひめさまは、分身の姿で出るが、本人（fieldClone）。decoyOf は、もう無い前の分身の印（いまは、だれにも付かない）
 */
export const isCopy = (u) => Boolean(u && (u.foxCloneOf != null || u.crowdOf != null || u.shadeOf != null || u.decoyOf != null || (u.clone && !u.fieldClone)));

/** その子の拘束技（無ければ null） */
export const bindSkillOf = (u) => (ENEMIES_BY_ID[u?.speciesId]?.bindSkills ?? []).find((id) => SKILL_DEFS[id]) ?? null;
