// File: src/ui/view/isleView.js
// DungeonView のメソッド：拠点「星空の浮島」の床・空・行（2026-12-28。map.look === 'isle'）。部品は ui/isle/
//   床は 1 枚の絵（ui/isle/floor.js）を GPU に置いたままにして、遠近で貼るだけ（マスごとの絵は描かない）。島の端まで、いつも全部見える（frame.js の ISLE_AHEAD）
//   壁を描かないので、GPU の立体（ui/glScene.js）は使わない（F.gl = false）
import { persp } from '../perspective.js';
import { gpuEpoch } from '../gpuReset.js';
import { glowAt } from '../camp3dKit.js';
import { isleFloor, poolRect } from '../isle/floor.js';
import { isleShape } from '../isle/shape.js';
import { drawIsleSky } from '../isle/sky.js';
import { drawCliffs, drawBridgeSides, drawRailRow, drawIsleFoot, drawSkirtMist } from '../isle/rim.js';
import { isleLook, lifted, setIsleMood } from '../isle/tint.js';
import { tileHash } from '../mapRealism.js';
import { drawFixture } from '../baseFixtures3d.js';

export const isleViewMethods = {
  /** 空・雲海・崖・床 */
  isleGround(F) {
    const { g, map, A, T, lw, lh, camX, camYt, time } = F;
    const inv = map.camp?.invasion ?? 0;
    setIsleMood(map.camp?.mood);   // ボス戦の前のセーフティルーム：ステージごとの空の色（data/havens.js）
    const L = F.isleLook = isleLook(inv);
    const S = F.isleShape = isleShape(map, T, (map.camp?.gaps ?? []).map((q) => q.map((v) => v * T)));
    const G = F.isleG = (wx, wy, h = 0) => persp.ground(wx - camX, wy - camYt, h);
    F.hzY = 0;
    this._orb = F.orb = drawIsleSky(g, L, A, { P: persp, camX, camY: camYt, lw, lh, time });
    const eyeX = persp.tx + camX, eyeY = persp.ty + persp.D + camYt;
    const rgb = (c) => lifted(A, c).map(Math.round).join(',');
    drawIsleFoot(g, G, L, S, this._orb.hz, glowAt, rgb);
    drawCliffs(g, G, L, map, S, T, eyeX, eyeY);
    drawBridgeSides(g, G, L, S, eyeX);
    drawSkirtMist(g, G, L, S, time, glowAt, rgb(L.cloudLit));
    const fl = isleFloor(map, T, inv, S);
    g.imageSmoothingEnabled = true;
    persp.projectGround(g, fl.c, -camX, -camYt, fl.k, lw, lh, { still: `${fl.ver}:${gpuEpoch()}` });
    this.islePool(F, G);
    g.imageSmoothingEnabled = false;
  },

  /** 水鏡：映った星の、ゆっくりしたきらめき */
  islePool(F, G) {
    const { g, map, T, time } = F;
    const R = map._islePool ??= poolRect(map, T);
    if (!R) return;
    this.poolGates(F, R);
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 16; i++) {
      const u = (time * 0.05 + tileHash(i, 1, 7901)) % 1;
      const p = G(R.x + 8 + tileHash(i, 2, 7901) * (R.w - 16), R.y + 10 + tileHash(i, 3, 7901) * (R.h - 16));
      const a = Math.sin(u * Math.PI) ** 2;
      g.fillStyle = i % 4 ? `rgba(220,230,255,${(0.75 * a).toFixed(2)})` : `rgba(255,190,226,${(0.8 * a).toFixed(2)})`;
      g.beginPath(); g.ellipse(p.x, p.y, (4 + 5 * a) * p.s, 1.3 * p.s, 0, 0, Math.PI * 2); g.fill();
    }
    g.restore();
  },

  /** 水鏡に、奥の門と置き物が、さかさに映る（2026-12-31）：高さ h の点 → 高さ −h の点 */
  poolGates(F, R) {
    const { g, map, T, camX, camYt, time } = F;
    const list = (map.camp?.fixtures ?? []).filter((f) => (f.y + 1) * T <= R.y + 8 && f.y * T > R.y - T * 4 && (f.x + 2) * T > R.x && (f.x - 1) * T < R.x + R.w);
    if (!list.length) return;
    const P = [[R.x, R.y], [R.x + R.w, R.y], [R.x + R.w, R.y + R.h], [R.x, R.y + R.h]].map(([x, y]) => persp.ground(x - camX, y - camYt));
    if (P.some((p) => p.z != null && p.z <= 1)) return;
    const M = (wx, wy, h = 0) => persp.ground(wx - camX + 1.4 * Math.sin(time * 1.1 + h * 0.06), wy - camYt, -h);
    M.camX = camX;
    M.camX0 = persp.tx + camX;
    g.save();
    g.beginPath(); P.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.closePath(); g.clip();
    g.globalAlpha *= 0.3;
    for (const f of list) drawFixture(g, M, f, T, time);
    g.restore();
  },

  /** 1 行：手すり → 飾り・置き物・魔法陣 → キャラ */
  isleRow(F, y) {
    const { gm, exp, T, camX, camY, time } = F;
    drawRailRow(gm, F.isleG, F.isleLook, F.isleShape, T, y);
    this.landmarkRow(F, y);
    this.unitsPersp(gm, exp, F.rows.get(y), camX, camY, time, y);
  }
};
