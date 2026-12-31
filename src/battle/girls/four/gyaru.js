// File: src/battle/girls/four/gyaru.js
// おっぱいギャルちゃん（淫魔の繁華街。2026-12-31。docs/four-girls.md）：悪いほうを選ぶようにそそのかして、感度を上げていく
//   看板「はい、チーズ」：写真の枠が光る。主人公は枠のふちにいるので、1 歩で外へ出られる。写ると、負け顔を見た子たちが元気になる
//   感度の魔法：当たるたびに 1 段。3 段めで「全身びんかん」（吸われやすい）になって、また 1 段めから
//   受けちゃえ♡：近くで、ほかの子の誘いに乗っても、感度が 1 段上がる。じゃんけん（誘い）は、かならず負ける
import { ENEMIES_BY_ID } from '../../../data/enemies.js';
import { chebyshev } from '../../../dungeon/gridMath.js';
import { say, waver, over, those, matesNear, canDodge, drawNear, preferSig, heroOf, distTo, kitOf, note, yes, afflict, weigh, sound, comeCloser, cheer } from './common.js';

const GA = 'gyaruAlly', SENSE = `${GA}.sense`;
/** その子の、誘いの技か */
const isAsk = (o, skillId) => Boolean(skillId) && ENEMIES_BY_ID[o?.speciesId]?.choiceSkill === skillId;

/** 感度を n 段上げる。3 段めで、全身びんかん（また 1 段めから）。line：その段の言葉も言う */
function raise(c, e, n = 1, { line = true } = {}) {
  const C = kitOf(c, GA), at = Math.min(3, c.meter(SENSE) + Math.max(1, Math.round(n)));
  c.setMeter(SENSE, at >= 3 ? 0 : at);
  c.addDensity(C.magicDensity, { noMpCut: true });
  note(c, at >= 3 ? '全身びんかん！' : `感度 ${at}／3`, c.theme(e).main, { size: at >= 3 ? 20 : 17 });
  if (at >= 3) afflict(c, e, 'weakExposed', C.weakTurns);
  else if (at === 2) afflict(c, e, 'gazeLocked', 1);
  sound(c, e, 'heartEyeSpell', 0.8);
  if (line) say(c, e, ['up', 'ears', 'all'][at - 1]);
  return at;
}

/** 写真の枠：3×3 マス。主人公は、ふちの真ん中（(dx, dy) の側へ広がる） */
const frameAt = (h, [dx, dy]) => { const out = []; for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) out.push({ x: h.tx + dx + x, y: h.ty + dy + y }); return out; };
/** 枠を広げる向き：見物の子が多いほう。1 歩で外へ出られる向きだけ。無ければ null */
function frameFor(c, e) {
  const h = heroOf(c), near = matesNear(c, e, kitOf(c, GA).photoR);
  const count = (tiles) => near.filter((u) => tiles.some((t) => t.x === u.tx && t.y === u.ty)).length;
  return [[0, -1], [1, 0], [0, 1], [-1, 0]].map((d) => frameAt(h, d)).filter((tiles) => canDodge(c, tiles)).map((tiles) => ({ tiles, n: count(tiles) })).sort((a, b) => b.n - a.n)[0]?.tiles ?? null;
}

export const gyaruAllyKit = {
  id: GA,
  // ---- 看板「はい、チーズ」 ----
  strikeReady(e) { return Boolean(frameFor(this, e)); },
  strikeTiles(e) { return frameFor(this, e) ?? []; },
  strikePop(e, k) {
    sound(this, e, 'selfieShutter', 1);   // 「パシャッ♡」の文字は、弾けたときに出る（data/strikeStyles.js）
    this.fx({ type: 'wash', color: '#ffffff', alpha: 0.16, mode: 'edge', life: 0.6, inSec: 0.04 });
    if (!k.hit) say(this, e, 'photoMiss');
  },
  /** 負け顔を、撮られた：近くの子が、見て元気になる */
  strikeHit(e) {
    const C = kitOf(this, GA), h = heroOf(this), from = { x: this.head(h).x, y: this.head(h).y };
    say(this, e, 'photo');
    for (const u of this.exp.units) {
      if (u.kind !== 'enemy' || !(u.hp > 0) || u.cloaked || u.lurking || chebyshev(u.tx, u.ty, h.tx, h.ty) > C.photoR) continue;
      cheer(this, u, C.photoTurns);
      this.fx({ type: 'flow', delay: 0.15, from, to: this.head(u), shapes: ['heart', 'star'], colors: [this.theme(e).main, '#ffffff'], count: 8, life: 0.6, spanSec: 0.25, arc: 40, size: [4, 7], glow: true });
    }
  },
  // ---- 技 ----
  skillHit(e, pl) {
    const C = kitOf(this, GA);
    if (pl.skillId === 'gyaMagic') raise(this, e, C.magicStep);
    else if (pl.skillId === 'gyaHeart') {   // 見とれているあいだに、ほかの子が近づく
      afflict(this, e, 'gazeLocked', 1, pl.skillId);
      comeCloser(this, e, { r: C.urgeR, n: 1, steps: C.heartSteps });
      say(this, e, 'heart');
    }
  },
  /** 受けちゃえ♡：近くで、ほかの子の誘いに乗った */
  otherHit(o, pl) {
    if (!isAsk(o, pl.skillId) || pl.ctx?.choiceAnswer === 'resist') return;
    const C = kitOf(this, GA), e = those(this, GA).filter((u) => u.noticed && distTo(this, u) <= C.urgeR).sort((a, b) => distTo(this, a) - distTo(this, b))[0];
    if (!e) return;
    over(this, e, '受けちゃえ♡', { delay: 0.4 });
    this.addDensity(C.urgeDensity, { noMpCut: true });
    this.later(0.9, () => { if (this.exp.units.includes(e) && e.hp > 0) { raise(this, e, 1, { line: false }); say(this, e, 'urge'); } });
  },
  /** そばの子に、誘わせる */
  allyWeights(o, actions) {
    if (those(this, GA).some((e) => e.noticed && chebyshev(e.tx, e.ty, o.tx, o.ty) <= kitOf(this, GA).urgeR)) weigh(actions, ENEMIES_BY_ID[o.speciesId]?.choiceSkill, 1.5);
  },
  // ---- じゃんけんしよ：手を変えられて、かならず負ける ----
  choice(e, skillId, answer) {
    if (skillId !== 'gyaAsk') return;
    if (answer === 'resist') { waver(this, e); return; }
    if (!yes(answer)) return;
    sound(this, e, 'dareJanken', 0.9);
    note(this, 'じゃんけん……負け！', this.theme(e).main, { size: 19 });
    say(this, e, 'cheat');
    this.addDensity(kitOf(this, GA).askDensity, { noMpCut: true });
    drawNear(this, e);
    this.later(1.0, () => { if (this.exp.units.includes(e) && e.hp > 0) raise(this, e, 1, { line: false }); });
  },
  bindEnd(e, _b, why) { if (why === 'escape') say(this, e, 'escape'); },
  killed() {},
  weights(e, actions, dist) {
    if (dist <= 4) preferSig(actions, 'gyaSig', 3);
    if (this.meter(SENSE) >= 2) weigh(actions, 'gyaMagic', 2);   // あと 1 段：仕上げたがる
  }
};
