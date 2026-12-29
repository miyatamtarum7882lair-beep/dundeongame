// File: src/battle/combatScheme.js
// 敵の意地悪な作戦（2026-11-29）：戦闘のしくみを、わざと主人公に損な形で使う。行動の重み（combatEnemy.enemyActions）に掛ける。
//   1. こぼれのとどめ（spillFinish）：こぼれ技を持つ子は、我慢が finishAt 以下になったら、こぼれ技でとどめを狙う
//        （こぼれ技で果てると、絶頂のドレインのたびに、大きくまき散らす：combatSpill.spillClimaxPulse）
//   2. 濃さを育てる（densityGrow）：決まった子は、経験値の濃さが growUntil に届くまで、果てさせる技を控えて焦らしを増やす。届いたら、果てさせる技を選びやすい
//   3. こぼし続ける（spillKeep）：こぼれ技を持つ子は、我慢が keepBelow 以下（finishAt より上）のあいだ、果てさせる技を控えて、こぼれ技を連発する
//        （こぼれ技は我慢を 3% までしか削らない：果てさせずに、経験値・能力だけを床にこぼし続ける。まわりの子が拾う）
//   作戦を切りかえたとき、その子が一言（その階で、作戦ごとに 1 回）
//   数値：balance.scheme。濃さを育てる子：GROWERS
import { pickLine } from '../core/util.js';
import { isIndirect } from '../data/indirectSkills.js';   // 直接は攻めない技は、どの作戦にも入れない（2026-12-29）
const GROWERS = new Set(['witchSuccubus', 'hypnoSister', 'sweetOnee', 'pamperOnee', 'twinAngel', 'kissDevil', 'meltBunny', 'bustSuccubus', 'pinkBreathImp', 'bustOnee', 'fallenSister']);
const LINES = {
  spillFinish: ['最後は……こぼしながら、ね♡', 'もう 1 滴も残ってないね。……じゃあ、こぼして果てて？', 'こぼれるたびに、軽くなってくね。……最後の一滴まで', 'とどめは、こぼれた分でいいの。ほら、もう少し', '床にこぼして、空っぽで果てる。……いちばん情けないね'],
  spillKeep: ['まだ果てさせてあげない♡ こぼすだけ', '果てるより、こぼれるほうが恥ずかしいでしょ？', '拾われる分、ちゃんと見ててね？', 'こぼれた経験値、みんなで分けちゃうね', '果てさせないよ？ ずーっと、こぼれっぱなし'],
  densityGrow: ['まだ薄いの。もっと濃くなってから……ね', 'じっくり煮詰めてあげる♡', 'まだ摘まない。……熟すまで、待っててね', '焦らすほど、濃くなるの。知ってた？', '今出したら、もったいないよ？ もっと溜めて'],
  densityRipe: ['……うん、とろとろ。そろそろ、いただくね♡', 'いい濃さ♡ ぜんぶ、ちょうだい', '待ったかいがあった。……いい色', '熟れごろだね。ぜんぶ、摘みとってあげる', 'こんなに濃くなるまで、我慢したんだ。えらいね']
};

/** その子が、濃さを育てる作戦を持っているか */
export const growsDensity = (speciesId) => GROWERS.has(speciesId);

export const schemeMethods = {
  /** 行動の重みに、作戦を掛ける（enemyActions の最後） */
  schemeWeights(e, actions, dist) {
    const S = this.B.scheme;
    if (!S || this.bound || this.solo || this.defeated || !e || !actions?.length) return;
    const hs = this.hs;
    const mpR = hs.mp / Math.max(1, hs.maxMp);
    const spillable = actions.filter((a) => a.skillId && this.spillSkillOf?.(e, a.skillId));
    const finishing = (a) => a.skillId && (a.category === 'special' || a.category === 'attack') && !isIndirect(a.skillId) && !this.spillSkillOf?.(e, a.skillId) && !this.isEdgeSkill?.(e, a.skillId);
    let tactic = null;
    if (spillable.length && mpR <= S.finishAt) {
      // 1. こぼれのとどめ
      for (const a of actions) if (spillable.includes(a)) a.weight *= S.finishMul; else if (a.category === 'special' || a.category === 'bind') a.weight *= S.finishOtherMul;
      tactic = 'spillFinish';
    } else if (spillable.length && mpR <= S.keepBelow) {
      // 3. こぼし続ける
      for (const a of actions) if (spillable.includes(a)) a.weight *= S.keepMul; else if (finishing(a)) a.weight *= S.keepOtherMul;
      tactic = 'spillKeep';
    }
    if (growsDensity(e.speciesId) && mpR > S.finishAt) {
      // 2. 濃さを育てる
      const ripe = this.expDensity?.() >= S.growUntil;
      for (const a of actions) {
        if (!a.skillId || a.category === 'bind') continue;
        if (finishing(a)) a.weight *= ripe ? S.ripeFinishMul : S.growFinishMul;
        else if (!ripe && !isIndirect(a.skillId) && (a.category === 'special' || a.category === 'attack')) a.weight *= S.growEdgeMul;
      }
      tactic ??= ripe ? 'densityRipe' : 'densityGrow';
    }
    if (tactic) this.schemeSay(e, tactic, dist);
  },

  /** 作戦を切りかえた：一言（その階で、作戦ごとに 1 回。見えていて、近いとき） */
  schemeSay(e, tactic, dist) {
    if (dist > 5 || !this.exp.map.isVisible(e.tx, e.ty)) return;
    const key = this.floorKey?.() ?? '';
    e.schemeSaid ??= {};
    if (e.schemeSaid[tactic] === key) return;
    e.schemeSaid[tactic] = key;
    const lines = LINES[tactic] ?? [];
    if (lines.length) this.speak(e, pickLine(lines));
    const b = this.body(e);
    const label = { spillFinish: '作戦：こぼれのとどめ', spillKeep: '作戦：こぼし続ける', densityGrow: '作戦：濃さを育てる', densityRipe: '作戦：熟したら、いただく' }[tactic];
    this.fx({ type: 'callout', delay: 0.4, x: b.x, y: this.head(e).y - 70, text: label, color: '#ffb3e0', size: 15, life: 1.8 });
    this.emit('log', 'girlNote', { text: `${e.name}の${label}` });
  }
};
