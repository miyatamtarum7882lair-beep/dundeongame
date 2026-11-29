// File: src/data/spillSkills.js
// こぼれ技（2026-11-29。battle/combatSpill.js の spillSkillDone）：主人公の経験値・能力を、床にまき散らす技。
//   我慢は最大値の spillSkill.mpCap までしか削らない（経験値も、直接は吸わない）。代わりに、必ずこぼれる。
//   予告の札には「（こぼれ）」が付く（ui/intentBadges.js）
//   どれがこぼれ技か：あしうら小悪魔（spill.perHit）・押しつぶしでこぼさせる子（spill.by）・ウィッチサキュバスの胸の技
import { B } from './balance.js';

const WITCH = ['wchHug', 'wchBig', 'wchSpill', 'wchUlt', 'wchCenter'];
const SP = B.girls.soleImp.spill;

// こぼれ拘束（2026-11-29。battle/combatSpill.js の spillBindStart）：果てない拘束。抜け出さないと、こぼれ続け、まわりの子が拾いに来る。
//   web：スキルウェブのノードもこぼれる（黒い粘液の子のウェブの中央の技。粘液に沈めてから、こぼれ拘束になる）
export const SPILL_BINDS = {
  soleSpillBind: { line: 'このまま、ぜーんぶ踏みこぼしちゃお♡ ……ほら、みんな拾いに来たよ？' },
  wchSpillBind: { line: '一滴残らず、こぼしなさい♡ 拾うのは、あの子たちだけど' },
  bhSpillBind: { line: 'お尻の下で、ぎゅーっ♡ ぜんぶ押し出されちゃうね' },
  pmpSpillBind: { line: '太ももの間で、とろとろ……みんなに、分けてあげましょうね' },
  gooCenter: { web: true, line: '覚えたこと、ぜんぶ、こぼして。……みんなで、分けてあげる' }
};
export const isSpillBind = (id) => Boolean(SPILL_BINDS[id]);

export const SPILL_SKILLS = new Set([...Object.keys(SP.perHit ?? {}), ...Object.keys(SP.by ?? {}), ...WITCH, ...Object.keys(SPILL_BINDS)]);

export function isSpillSkill(id) {
  return SPILL_SKILLS.has(id);
}
