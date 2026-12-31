// File: src/battle/heroSkillFx.js
// Combat のメソッド群：主人公のスキル・必殺の演出を強く（2026-12-13）
//   ・使った瞬間（heroSkillCastFx）：足もとの魔法陣・立ちのぼる光の柱・スキルの色の輪。種類ごとに重ねる
//       攻め（武器技）：集中線・前へ弾ける衝撃。まわり（area）は大きな衝撃波
//       移動：残像の煙と、流れる線
//       守り・回復・ほか：主人公のまわりを渦巻く星とハート・ふちの淡い色
//   ・当たった瞬間（skillHitFx）：衝撃・輪・火花・星とハート（ヒットストップは combatSkills.hitStopAt）
//   ・必殺（finFireFx）：画面いっぱいの閃光・集中線・大きな魔法陣・天からの光の柱が、範囲の子それぞれに落ちる
//   画面は揺らさない。主人公にかぶる大きな絵は出さない（足もとと、まわりだけ）

/** まわりへ振る刃の絵があるので、大きな輪は重ねない（2026-12-31） */
const BLADE_AREA = new Set(['whirl', 'sweep']);
const isAttack = (s) => Boolean(s?.weapon && s.tech);
const isMove = (s) => Boolean(s?.move);

export const heroSkillFxMethods = {
  /** スキルを使った瞬間の演出（combatSkills.heroSkill から。そのスキル自身の演出の前に） */
  heroSkillCastFx(s, id, hero, hb, hy) {
    if (!hero || !s) return;
    const col = s.color ?? '#ffe066';
    // 共通：足もとの魔法陣・光の柱・輪
    this.fx({ type: 'glyph', x: hb.x, y: hb.y + 26, style: 'star', color: col, sub: '#ffffff', r: 62, life: 0.9, spin: 2.8, alpha: 0.9 });
    this.fx({ type: 'beam', from: { x: hb.x, y: hb.y + 22 }, to: { x: hb.x, y: hy - 70 }, color: col, width: 16, life: 0.35 });
    this.fx({ type: 'ring', x: hb.x, y: hb.y + 18, r: 44, squash: 0.45, color: '#ffffff', width: 3, alpha: 0.9, life: 0.35 });
    this.fx({ type: 'ring', delay: 0.06, x: hb.x, y: hb.y + 18, r: 86, squash: 0.45, color: col, width: 5, alpha: 0.85, life: 0.5 });
    if (isAttack(s)) {
      const d = hero.dir ?? { dx: 0, dy: 1 }, { out } = this.swingTimes();   // 腕が出る瞬間に（2026-12-31）
      this.fx({ type: 'speedLines', x: hb.x, y: hb.y - 20, color: col, count: 40, alpha: 0.4, life: 0.32 });
      this.fx({ type: 'flash', color: col, alpha: 0.1, life: 0.18 });
      this.fx({ type: 'impact', delay: out, x: hb.x + d.dx * 30, y: hb.y - 16 + d.dy * 18, size: 46, color: col, life: 0.24 });
      this.fx({ type: 'burst', delay: out, x: hb.x + d.dx * 24, y: hb.y - 20 + d.dy * 14, shapes: ['star', 'dot'], colors: [col, '#ffffff'], count: 14, speed: [120, 260], size: [3, 6], life: 0.4 });
      if (s.tech === 'area' && !BLADE_AREA.has(id)) {
        this.fx({ type: 'ring', delay: 0.08, x: hb.x, y: hb.y + 10, r: 150, squash: 0.5, color: col, width: 9, alpha: 0.9, life: 0.45 });
        this.fx({ type: 'ring', delay: 0.16, x: hb.x, y: hb.y + 10, r: 190, squash: 0.5, color: '#ffffff', width: 3, alpha: 0.7, life: 0.45 });
      }
      return;
    }
    if (isMove(s)) {
      this.fx({ type: 'poof', x: hb.x, y: hb.y });
      this.fx({ type: 'speedLines', x: hb.x, y: hb.y - 20, color: col, count: 26, alpha: 0.3, life: 0.28 });
      this.fx({ type: 'burst', x: hb.x, y: hb.y - 16, shapes: ['dot', 'star'], colors: [col, '#ffffff'], count: 16, speed: [60, 160], size: [3, 6], life: 0.5, gravity: -20 });
      return;
    }
    // 守り・回復・そのほか：まわりを渦巻く星とハート、立ちのぼる光
    this.fx({ type: 'swirl', x: hb.x, y: hb.y - 20, shapes: ['star', 'heart', 'dot'], colors: [col, '#ffffff', '#ffd6ec'], count: 22, r0: 90, r1: 12, turns: 1.3, life: 0.8, size: [3, 7], glow: true });
    this.fx({ type: 'burst', delay: 0.2, x: hb.x, y: hy - 10, shapes: ['star', 'heart'], colors: [col, '#ffffff'], count: 14, speed: [40, 120], size: [3, 7], life: 0.9, gravity: -80, glow: true });
    this.fx({ type: 'wash', color: col, alpha: 0.1, mode: 'edge', life: 0.6, inSec: 0.06 });
  },

  /**
   * 武器の攻撃が当たった瞬間（combatHero.heroAttack から。2026-12-21）：武器の向きの衝撃・輪・粒。会心は集中線、倒した一撃は大きな輪と星
   *   画面ぜんたいは光らせない・揺らさない（当たった子のまわりだけ）
   */
  heroHitFx(u, { td, out, crit, kill, splash, weapon, dx, dy, w = 1 }) {
    const b = this.body(u);
    const col = { sword: '#ffe9a8', spear: '#bfe8ff', fist: '#ffc48a', bow: '#c8f7a8', staff: '#d9b8ff' }[weapon] ?? '#ffe9a8';
    const k = splash ? 0.6 : 1;
    const sx = Math.sign(dx);
    const sy = Math.sign(dy);
    // 振り抜く線：主人公から、その子へ（拳だけ。剣と槍は、刃の絵がある。2026-12-31）
    if (!splash && weapon === 'fist') {
      const hb = this.body(this.exp.hero);
      this.fx({ type: 'flow', delay: Math.max(0, out - 0.03), from: { x: hb.x + sx * 10, y: hb.y - 22 + sy * 6 }, to: { x: b.x, y: b.y - 18 }, shapes: ['dot', 'star'], colors: [col, '#ffffff'], count: 8, size: [2, 5], life: 0.14, spread: 6, glow: true });
    }
    this.fx({ type: 'impact', delay: td, x: b.x, y: b.y - 16, size: (crit ? 58 : 42) * k, color: col, life: 0.22 });
    this.fx({ type: 'ring', delay: td, x: b.x, y: b.y - 14, r: (crit ? 62 : 44) * k, color: col, width: crit ? 6 : 4, alpha: 0.9, life: 0.28 });
    this.fx({ type: 'burst', delay: td + 0.01, x: b.x + sx * 8, y: b.y - 20 + sy * 6, shapes: ['star', 'dot'], colors: [col, '#ffffff'], count: Math.round((crit ? 14 : 8) * k), speed: [80, crit ? 260 : 190], size: [2, crit ? 7 : 5], life: 0.4, glow: true });
    this.fx({ type: 'ring', delay: td + 0.04, x: b.x, y: b.y + 18, r: 56 * k, squash: 0.45, color: '#ffffff', width: 2.5, alpha: 0.6, life: 0.34 });   // 足もとの波
    if (crit) this.fx({ type: 'speedLines', delay: td, x: b.x, y: b.y - 16, color: col, count: 26, alpha: 0.55, life: 0.3 });
    if (kill) {
      this.fx({ type: 'ring', delay: td + 0.06, x: b.x, y: b.y - 14, r: 104, color: col, width: 7, alpha: 0.85, life: 0.45 });
      this.fx({ type: 'burst', delay: td + 0.05, x: b.x, y: b.y - 22, shapes: ['star', 'heart', 'dot'], colors: [col, '#ffffff', '#ff9bd0'], count: 20, speed: [110, 300], size: [3, 8], life: 0.7, glow: true });
      this.emit('se', { id: 'killBlow', tx: u.tx, ty: u.ty, delay: td, params: { w } });
    } else if (!splash) this.emit('se', { id: 'hitBody', tx: u.tx, ty: u.ty, delay: td, gain: crit ? 1 : 0.8, params: { w, weapon } });
  },

  /** スキルが子に当たった瞬間（combatSkills.skillHit から） */
  skillHitFx(u, dmg, delay, color) {
    const b = this.body(u);
    const col = color ?? '#ffe066';
    this.fx({ type: 'impact', delay, x: b.x, y: b.y - 18, size: 52, color: col, life: 0.26 });
    this.fx({ type: 'ring', delay, x: b.x, y: b.y - 14, r: 52, color: col, width: 5, alpha: 0.9, life: 0.32 });
    this.fx({ type: 'ring', delay: delay + 0.05, x: b.x, y: b.y + 18, r: 70, squash: 0.45, color: '#ffffff', width: 3, alpha: 0.7, life: 0.4 });
    this.fx({ type: 'sparks', delay: delay + 0.02, x: b.x, y: b.y - 10, color: col, count: 14 });
    this.fx({ type: 'burst', delay: delay + 0.03, x: b.x, y: b.y - 26, shapes: ['star', 'heart'], colors: [col, '#ffffff', '#ff9bd0'], count: 10, speed: [90, 220], size: [3, 7], life: 0.5, glow: true });
    if (u.hp <= 0) this.fx({ type: 'ring', delay: delay + 0.08, x: b.x, y: b.y - 14, r: 110, color: col, width: 7, alpha: 0.85, life: 0.5 });
  },

  /** 必殺を放つ（combatHeroFinisher.finFire から）。targets：当たる子。R：範囲（マス） */
  finFireFx(f, targets, R) {
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const col = f.color;
    // 構え：画面のふち・集中線・閃光
    this.fx({ type: 'wash', color: col, alpha: 0.18, mode: 'full', life: 0.8, inSec: 0.05 });
    this.fx({ type: 'flash', color: '#ffffff', alpha: 0.2, life: 0.18 });
    this.fx({ type: 'speedLines', x: hb.x, y: hb.y - 20, color: col, count: 72, alpha: 0.7, life: 0.7 });
    // 足もとの大きな魔法陣と、天を突く柱（2026-12-23：柱は頭の上から。細く、うすく。前は、足もとからの太い白い柱が、主人公をほとんど隠していた）
    this.fx({ type: 'glyph', x: hb.x, y: hb.y + 26, style: 'star', color: col, sub: '#ffffff', r: 70 + 36 * R, life: 1.6, spin: 3.2 });
    this.fx({ type: 'beam', from: { x: hb.x, y: hy - 14 }, to: { x: hb.x, y: hy - 260 }, color: col, width: 14, alpha: 0.5, life: 0.6 });
    for (let k = 0; k < 4; k++) this.fx({ type: 'ring', delay: 0.1 + 0.1 * k, x: hb.x, y: hb.y + 10, r: 60 + 48 * k + 20 * R, squash: 0.5, color: k % 2 ? '#ffffff' : col, width: 9 - k * 1.5, alpha: 0.9, life: 0.6 });
    this.fx({ type: 'burst', x: hb.x, y: hb.y - 20, shapes: ['star', 'heart', 'dot'], colors: [col, '#ffffff', '#ff9bd0'], count: 44, speed: [140, 360], size: [5, 11], life: 1.1, glow: true });
    // 範囲の子それぞれに、天から光が落ちる（2026-12-23：順番に当たる時刻に合わせて、ひとりずつ。頭の上まで。細く、うすく）
    const H = this.B.hitStop ?? {};
    for (const [i, u] of targets.entries()) {
      const b = this.body(u);
      const d = 0.33 + Math.min(H.seqMax ?? 0.9, i * (H.seqGap ?? 0.12));
      this.fx({ type: 'beam', delay: d, from: { x: b.x, y: b.y - 300 }, to: { x: b.x, y: this.head(u).y - 4 }, color: col, width: 10, alpha: 0.55, life: 0.35 });
      this.fx({ type: 'impact', delay: d + 0.12, x: b.x, y: b.y - 16, size: 78, color: col, life: 0.32 });
      this.fx({ type: 'glyph', delay: d, x: b.x, y: b.y + 24, style: 'star', color: col, sub: '#ffffff', r: 50, life: 0.9, spin: 4 });
    }
  }
};
