// File: src/battle/combatDungeonTerrain.js
// Combat のメソッド群：ステージ 1 の地形のしくみ（2026-11-23。dungeon/dungeonTerrains.js・docs/stage1/design.md 1 章）
//   牢獄の区画：閉じた牢には女の子が入れられている（exploration.cagePrisoners）。主人公が牢の格子の隣を通ると、
//               格子の間から手が伸びてきて、少し吸われる。ときどき、つかまれて足が止まる（1 ターン）
import { chebyshev } from '../dungeon/gridMath.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const GRAB = ['ねえ、こっち……♡ 格子のすきまから、さわらせて？', 'つかまえた♡ ……ちょっとだけ、ちょうだい', 'ここから出られないの……だから、きみが来て？', 'ふふ、逃げないで。指先だけでいいから♡', 'ずっとひとりで退屈だったの……遊んでくれるよね？', '格子ごしでも、届いちゃった♡ ……もうちょっと、こっち', '近くを通るから、いけないんだよ？'];

export const dungeonTerrainMethods = {
  /** 主人公のターンの終わり：地形のしくみ */
  terrainTurn() {
    if (this.bound || this.defeated || this.solo || this.climax?.isClimax?.()) return;
    const map = this.exp?.map;
    if (map?.terrain === 'prison') this.prisonGrab();
    this.districtTurn?.();   // ステージ 3 の街区・賭けのイベント（combatDistrict.js）
  },

  /** 牢の格子の手：閉じた牢のうち、格子が主人公の隣にある牢の子（1 ターンに 1 人） */
  prisonGrab() {
    const T = this.B.stages?.dungeon?.terrains?.prison;
    const cells = this.exp.prisonCells ?? [];
    if (!T || !cells.length) return;
    const hero = this.exp.hero;
    const cand = [];
    for (const c of cells) {
      if (c.open) continue;
      if (!c.bars.some((b) => chebyshev(b.x, b.y, hero.tx, hero.ty) <= 1)) continue;
      const u = this.exp.units.find((x) => x.kind === 'enemy' && x.hp > 0 && x.caged && c.inside.some((p) => p.x === x.tx && p.y === x.ty));
      if (u) cand.push(u);
    }
    if (!cand.length) return;
    const u = pick(cand);
    const attr = this.attrOf?.(u.speciesId) ?? 'hand';
    const mp = this.gimmickDrain(u, T.grabMpRate, attr, '格子の手');
    const hb = this.body(hero);
    const ub = this.body(u);
    this.fx({ type: 'flow', from: { x: ub.x, y: ub.y - 10 }, to: { x: hb.x, y: hb.y - 10 }, shapes: ['heart', 'dot'], colors: [this.theme(u).main, '#ffffff'], count: 8, size: [3, 6], life: 0.35 });
    if (Math.random() < 0.5) this.speak(u, pick(GRAB));
    if (Math.random() < T.grabStop) {
      this.handleEvents(this.conditions.addStatus('pinned', 1), u, null);
      this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 90, text: '格子の手に、つかまれた……（1 ターン動けない）', color: '#c9a2ff', size: 17, life: 1.8 });
    }
    this.emit('log', 'girlNote', { text: `${u.name}が、牢の格子から手を伸ばしてきた${mp > 0 ? `（我慢 -${mp}）` : ''}` });
  }
};
