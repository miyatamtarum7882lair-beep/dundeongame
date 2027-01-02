// File: src/ui/view/unitRows.js
// DungeonView のメソッド：キャラを、奥の行から順に描く。体の輪郭・小さくなった姿・待ちぶせの影・お茶の席
import { PROFILE_ACTING } from '../../data/balance/profile.js';
import { drawStatuePedestal, drawBaseProp } from '../basePropsView.js';
import { treeComplete } from '../../battle/skillTree.js';
import { drawCompleteAura, drawPerfectAura, drawEliteAura, eliteTint, drawGirlGlow, unitBox } from './unitAuras.js';
import { drawBellySlime, drawLipMarks, drawGoo, drawSlimeSpill } from './goo.js';
import { drawHeroOutline } from '../heroOutline.js';
import { persp } from '../perspective.js';
import { shadeBoxPersp } from '../levels3d.js';
import { liftAt, hasLevels, levelH, stairWalk, underAt } from '../../dungeon/levels.js';
import { glRaw2D, glFx, glInBox } from '../glScene.js';
import { spillBox, drawSpillGround, drawLevelMark, drawWarpColumn, drawWarpOrb } from './spills.js';
import { paintTile, drawBox } from '../district3d.js';
import { meltHole, MELT } from '../wallMelt.js';
import { meltLayer } from '../meltLayer.js';
import { cellBox } from '../cellBox.js';
import { drawHeroDollPersp, drawRitualCircle } from '../magic3d.js';
import { drawKissStatuePersp } from '../statue3d.js';
import { tileFeet } from '../../dungeon/gridMath.js';
import { WARP_OUT, WARP_IN } from '../../dungeon/unit.js';
import { viewZoom } from '../viewZoom.js';
import { TILE, DECO } from '../../dungeon/tiles.js';
import { canLight } from '../spriteRim.js';
import { rimAt } from '../life/lean.js';
import { nowSec } from '../../core/util.js';

/** 完全体（冒険者を吸収しきった子。2026-12-02）：足もとに金と桃色の二重の冠の輪・体のまわりに立ちのぼる光 */
export const MANSION_BOX = { mx: 1.25, back: 1.25, front: 1.25 };   // 屋敷の置き物：となりのマスへ少しはみ出す影・脚・布まで

/** キャラと、体のまわりの物 */
export const unitRowMethods = {
  /** キャラの体：オーラ・絵（透明化・残像・小さくされた主人公）・胸元の光。v.x, v.y は足もと（いまの座標） */
  drawUnitBody(g, d, v, exp, time, options = null) {
    const B = this.B;
    // 2026-12-20：捧げの泉の中・部位の祭壇の上の子は、ここでは描かない。泉・祭壇の絵（ui/worldOverlays.js。キャラの上の層）が、
    //   水に浸かった姿・寝台に乗った姿で、描き直す（ここでも描くと、二重に見える）
    if (exp && !d.unit.cloaked && exp.map?.isVisible?.(d.unit.tx, d.unit.ty)) {
      const fo = exp.fountain;
      if ((fo && fo.x === d.unit.tx && fo.y === d.unit.ty) || exp.partAltars?.some((p) => p.x === d.unit.tx && p.y === d.unit.ty)) return;
    }
    const fx = v.x;
    const fy = v.y;
    if (d.unit.fallK > 0) {   // 倒した子（2026-12-22）：横へふくらんで、白く光りながら、弾けて消える
      const k = Math.min(1, d.unit.fallK);
      const e = 1 - (1 - k) * (1 - k);
      g.save();
      g.translate(fx, fy);
      if (!v.rigid) g.scale(1 + 0.3 * e, 1 + 0.16 * e);   // 横向きは、ふくらまず、光って消える
      g.translate(-fx, -fy);
      g.globalAlpha *= 1 - e;
      v.draw(g);
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha *= 0.8;
      v.draw(g);
      g.restore();
      return;
    }
    if (d.unit.kind === 'statue') drawStatuePedestal(g, fx, fy, d.unit.color);
    // 透明化しているあいだは、オーラも出さない（場所がばれないように）
    const elite = d.unit.kind === 'enemy' && d.unit.elite && !d.unit.cloaked;
    const complete = d.unit.kind === 'enemy' && !d.unit.cloaked && treeComplete(exp.save?.persistent, d.unit.speciesId);   // スキルウェブの中央まで開いた子
    if (complete) drawCompleteAura(g, fx, fy, B.tile.spriteH, time, d.unit.id, false);
    if (d.unit.kind === 'enemy' && d.unit.perfect && !d.unit.cloaked) drawPerfectAura(g, fx, fy, B.tile.spriteH, time, d.unit.id);   // 冒険者を吸収しきった完全体（2026-12-02）
    if (elite) drawEliteAura(g, fx, fy, B.tile.spriteH, time, d.unit.id, false, eliteTint(d.unit));
    // 強敵の分身：残像（ghost）は半透明
    if (d.unit.cloaked) {
      // 透明化（シーフちゃんの「ないしょの透明化」）：ほとんど見えない。空気のゆらぎだけ
      g.save();
      g.globalAlpha = 0.1 + 0.06 * Math.sin(time * 5 + d.unit.id);
      v.draw(g);
      g.restore();
    } else if (d.unit.decoyLook === 'ghost') {
      g.save();
      g.globalAlpha = 0.55 + 0.1 * Math.sin(time * 6 + d.unit.id);
      v.draw(g);
      g.restore();
    } else if (d.unit.kind === 'adventurer' && d.unit.adv?.absorb) {
      // 吸収されている冒険者（2026-12-02）：だんだん透けて、ゆらいでいく
      const ab = d.unit.adv.absorb;
      const k = Math.max(0, Math.min(1, (ab.sec ?? 0) / Math.max(0.01, ab.total ?? 1)));   // 2026-12-13：秒で進む
      g.save();
      g.globalAlpha = Math.max(0.2, 1 - 0.75 * k) * (0.85 + 0.15 * Math.sin(time * 9 + d.unit.id));
      v.draw(g);
      g.restore();
    } else if (d.unit.kind === 'hero' && this.heroShrinkK(exp) !== 1) {
      // 小さくする魔女：主人公が小さい（足元を中心に、0.6 倍）。ミルクのお姉さんのバブ度が高いと、もっと小さい（2026-12-02）
      const sc = this.heroShrinkK(exp);
      g.save();
      g.translate(fx, fy);
      g.scale(sc, sc);
      g.translate(-fx, -fy);
      v.draw(g, options);
      g.restore();
    } else v.draw(g, options);
    // お腹のドレインスライム（2026-12-02）：主人公のお腹に、育っていくゼリー（小さくされていれば、いっしょに小さく）
    if (d.unit.kind === 'hero') {
      const sl = exp.save?.currentRun?.drainSlime;
      if (sl && !sl.burst) {
        g.save();
        const sc = this.heroShrinkK(exp);
        if (sc !== 1) { g.translate(fx, fy); g.scale(sc, sc); g.translate(-fx, -fy); }
        drawBellySlime(g, fx, fy, sl, time);
        g.restore();
      }
      const run0 = exp.save?.currentRun;
      const lm = run0?.statueMark && run0.statueMark.floor === run0.floor ? run0.statueMark.n : 0;
      if (lm > 0) drawLipMarks(g, fx, fy, lm, time);   // 口づけの像の痕（2026-12-02）
    }
    if (d.unit.kind === 'enemy' && !d.unit.cloaked) drawGirlGlow(g, d.unit, fx, fy, exp.save?.currentRun, time, B);   // 胸元の金庫 など
    if (elite) drawEliteAura(g, fx, fy, B.tile.spriteH, time, d.unit.id, true, eliteTint(d.unit));
    if (complete) drawCompleteAura(g, fx, fy, B.tile.spriteH, time, d.unit.id, true);

  },

  /** 手前の子に隠れた主人公の、輪郭（2026-12-22。ui/heroOutline.js）。拘束・シーンの最中は出さない（わざと重ねて描いている） */
  heroOutlinePass(g, exp, unitM) {
    const c = exp.combat;
    if (!unitM || !exp.hero || c?.bound || c?.solo || c?.defeated || c?.sandwich) return;
    const d = this._drawn?.find((x) => x.unit === exp.hero);
    if (!d) return;
    g.save();
    g.setTransform(unitM);
    drawHeroOutline(g, { ...d, k: this.heroShrinkK(exp) }, this._drawn, this.B);
    g.restore();
  },

  /** 小さくされた主人公の倍率（小さくする魔女・ミルクのお姉さん）。ふつうは 1 */
  heroShrinkK(exp) {
    if (!((exp.save?.currentRun?.shrinkUntil ?? -1) >= (exp.turnCount ?? 0))) return 1;
    const baby = exp.save?.currentRun?.girlMeters?.['milkMama.baby'] ?? 0;
    const MK = this.B.girls?.milkMama?.kit ?? {};
    return MK.smallScale?.[baby >= (MK.fallAt ?? 100) ? 2 : baby >= (MK.toddleAt ?? 60) ? 1 : 0] ?? 0.6;
  },

  /**
   * 挟み撃ちの通路の予告（2026-12-02。exploration.checkAmbush）：主人公が近くにいるあいだ、通路の両端に、桃色の影がちらつく。
   *   影は立った人の形（奥ほど小さい）。ときどき消える（気のせいかもしれない、くらいに）
   */
  ambushShadowsPersp(g, exp, row, camX, camY, time) {
    const list = exp.ambushes;
    const h = exp.hero;
    if (!list?.length || !h) return;
    const T = this.B.tile.size;
    const tell = this.B.relief?.ambush?.tell ?? 7;
    for (const [k, a] of list.entries()) {
      if (!a.armed) continue;
      if (!a.tiles.some((t) => Math.max(Math.abs(t.x - h.tx), Math.abs(t.y - h.ty)) <= tell)) continue;
      for (const [j, e] of [a.a, a.b].entries()) {
        if (e.y !== row || !exp.map.explored?.[e.y * exp.map.w + e.x]) continue;
        const flick = Math.sin(time * 5.3 + k * 2 + j * 3.1) + Math.sin(time * 2.1 + j);
        if (flick < 0.2) continue;
        const al = Math.min(0.55, (flick - 0.2) * 0.5);
        const q = persp.ground(e.x * T + T / 2 - camX + Math.sin(time * 1.7 + j) * 6, e.y * T + T * 0.75 - camY);
        const sc = q.s;
        g.save();
        g.globalAlpha = al;
        g.fillStyle = '#3a0a2a';
        g.beginPath(); g.ellipse(q.x, q.y, 16 * sc, 5 * sc, 0, 0, Math.PI * 2); g.fill();
        const grd = g.createLinearGradient(0, q.y - 96 * sc, 0, q.y);
        grd.addColorStop(0, 'rgba(255,79,163,0.9)');
        grd.addColorStop(1, 'rgba(60,8,40,0.95)');
        g.fillStyle = grd;
        g.beginPath();   // 体（裾の広がった影）と頭・髪
        g.moveTo(q.x - 14 * sc, q.y);
        g.quadraticCurveTo(q.x - 12 * sc, q.y - 50 * sc, q.x - 7 * sc, q.y - 70 * sc);
        g.lineTo(q.x + 7 * sc, q.y - 70 * sc);
        g.quadraticCurveTo(q.x + 12 * sc, q.y - 50 * sc, q.x + 14 * sc, q.y);
        g.closePath();
        g.fill();
        g.beginPath(); g.arc(q.x, q.y - 80 * sc, 11 * sc, 0, Math.PI * 2); g.fill();
        g.fillStyle = 'rgba(255,170,210,0.9)';   // 目の光
        g.fillRect(q.x - 5 * sc, q.y - 82 * sc, 2.5 * sc, 2 * sc);
        g.fillRect(q.x + 2.5 * sc, q.y - 82 * sc, 2.5 * sc, 2 * sc);
        g.restore();
      }
    }
  },

  /** 遠近：その行のこぼれ（経験値の雫・ドレインスライム）の本体を、立つものとして描く（2026-12-02）。奥ほど小さい */
  spillBodiesPersp(gg, exp, row, camX, camY, time) {
    const list = exp.spills ?? [];
    if (!list.length) return;
    const T = this.B.tile.size;
    for (const [i, s] of list.entries()) {
      if (s.y !== row || !exp.map.explored?.[s.y * exp.map.w + s.x]) continue;
      const ax = s.x * T + T / 2;
      const ay = s.y * T + T * 0.7;
      const lift = liftAt(exp.map, s.x, s.y, this.B.render.persp);   // 高い床・段・低い床の上のこぼれ
      const q = persp.ground(ax - camX, ay - camY, lift);
      // 2026-12-19：雫は、線と塗りを何十回も重ねる。包み（glLazy2D）を外して、じかに描く。
      //   ためた壁が、雫の四角（spillBox）にかかっているときだけ、先に貼る（前は、雫のある行ごとに貼っていた。大娼館の乱戦で 1 コマ 6 回）
      const g = glRaw2D(gg, spillBox(q, T, lift !== 0));
      if (lift !== 0) {   // 2026-12-17：高さのある床の水たまり：その床の高さに、寝かせて描く（床の絵の層は高さ 0 なので、そこには描かない）
        const q1 = persp.ground(ax - camX, ay - 1 - camY, lift);
        const ky = Math.max(0.05, (q.y - q1.y) / Math.max(0.001, q.s));
        g.save();
        g.translate(q.x, q.y);
        g.scale(q.s, q.s * ky);
        g.translate(-ax, -ay);
        drawSpillGround(g, s, T, time, i);
        g.restore();
      }
      g.save();
      g.translate(q.x, q.y);
      g.scale(q.s, q.s);
      g.translate(-ax, -ay);
      drawGoo(g, s, T, time, i, 'body');
      if (s.slime) drawSlimeSpill(g, s, T, time, i, 'body');
      g.restore();
    }
  },

  /** 遠近：姫のお茶会の席（2026-12-02）。白いクロスの低い台。上面は、いままでの真上からの絵（ティーポットとカップ） */
  teaTablePersp(g, map, x, y, cam, time, alpha = 1, dim = false) {
    const T = this.B.tile.size;
    const cap = paintTile(T, x, y, (gs) => this.drawTeaTable(gs, x, y, time, true), 'cap');
    const same = (dx, dy) => map.decoAt?.(x + dx, y + dy) === DECO.TABLE && map.tileAt(x + dx, y + dy) === TILE.WALL;
    g.save();
    if (alpha < 1) g.globalAlpha = alpha;
    drawBox(g, persp, x * T - cam.x, y * T - cam.y, T, T * 0.48, { cap, faceColor: '#f4ecf0', sideColor: '#d6c6d0', showW: !same(-1, 0), showE: !same(1, 0), showS: !same(0, 1), inset: 3 });
    if (dim) shadeBoxPersp(g, persp, x * T - cam.x, y * T - cam.y, (x + 1) * T - cam.x, (y + 1) * T - cam.y, 0, T * 0.48, 'rgba(0,0,0,0.45)');
    g.restore();
  },

  /** キャラの足もとの高さ（2026-12-03）：歩いているあいだは、前のマスと次のマスの高さのあいだを、なめらかに。d：{ unit, feet } */
  unitLift(map, d) {
    if (d.pose) return d.pose.lift;   // 梯子の途中・落ちている途中（view/vertMotion.js）
    const u0 = d.unit;
    const T0 = this.B.tile.size;
    const PCq = this.B.render.persp;
    const rx = d.feet.x / T0 - 0.5;
    const ry = d.feet.y / T0 - 1;
    if (u0.fromX == null || (u0.fromX === u0.tx && u0.fromY === u0.ty) || !map.height) return liftAt(map, Math.round(rx), Math.round(ry), PCq);
    const ddx = u0.tx - u0.fromX;
    const ddy = u0.ty - u0.fromY;
    const k = Math.max(0, Math.min(1, ((rx - u0.fromX) * ddx + (ry - u0.fromY) * ddy) / (ddx * ddx + ddy * ddy)));
    const l0 = liftAt(map, u0.fromX, u0.fromY, PCq);
    const l1 = liftAt(map, u0.tx, u0.ty, PCq);
    const rim = stairWalk(map, u0.fromX, u0.fromY, u0.tx, u0.ty);   // 段：足もとは、段の坂のとおり（平らな所では、上がり下がりしない。2026-12-28）
    if (rim != null) { const lb = rim * levelH(map, PCq); return k < 0.5 ? l0 + (lb - l0) * k * 2 : lb + (l1 - lb) * (k * 2 - 1); }
    return l1 >= l0 ? l0 + (l1 - l0) * Math.min(1, k * 1.6) : l0 + (l1 - l0) * k * k;   // 上るときは早めに、飛び降りるときは落ちるように
  },

  /**
   * 手前の壁の穴（2026-12-24。ui/wallMelt.js）：主人公のまわり（広く）・主人公の体（台や置き物は、体にかかる所だけ）・
   *   すぐ奥の薄い壁・見えている女の子や仲間（主人公に近い順）。姿をくらましている子には、開けない（居場所が分かってしまう）
   */
  meltHoles(map, rows, camX, camY) {
    const T = this.B.tile.size;
    const out = [];
    const units = [], high = hasLevels(map);
    let hero = null;
    for (const list of rows.values()) for (const d of list) {
      if (d.unit.kind === 'prop' || d.unit.cloaked) continue;
      const lift = high ? this.unitLift(map, d) : 0;
      const at = persp.ground(d.feet.x - camX, d.feet.y - camY, lift);
      if (!(at.z > 40)) continue;
      const h = { at, row: d.feet.y / T - 1, lv: high ? lift / levelH(map, this.B.render.persp) : null };
      if (d.unit.kind === 'hero') hero = h;
      else units.push(h);
    }
    if (hero) out.push(meltHole(MELT.hero, hero.at, hero.row, 0), meltHole(MELT.body, hero.at, hero.row, 2, 1, hero.lv), meltHole(MELT.ahead, hero.at, hero.row - 4, 3));
    const c = hero?.at ?? { x: persp.SX, y: persp.SY };
    units.sort((a, b) => Math.hypot(a.at.x - c.x, a.at.y - c.y) - Math.hypot(b.at.x - c.x, b.at.y - c.y));
    for (const u of units) out.push(meltHole(MELT.unit, u.at, u.row, 2, 1, u.lv));
    return out;
  },

  /** 遠近：その行のキャラ・置き物を描く（奥から手前へ）。名札の位置も集める */
  /** その行のキャラ（2026-12-06：遠くの端の行は、薄く。drawPersp の farFade） */
  unitsPersp(g, exp, list, camX, camY, time, row = null) {
    glFx();   // キャラは、手前の壁の穴を受けない
    const ff = row != null ? this._farFade?.(row) ?? 1 : 1;
    if (ff >= 1) return this.unitsPersp0(g, exp, list, camX, camY, time, row);
    if (ff <= 0) return undefined;
    g.save();
    g.globalAlpha *= ff;
    try { return this.unitsPersp0(g, exp, list, camX, camY, time, row); } finally { g.restore(); }
  },

  unitsPersp0(g, exp, list, camX, camY, time, row = null) {
    const camYt = camY - (persp.tileShift ?? 0);   // マスの絵のカメラ（2026-12-03：こぼれ・影は、マスの真ん中に）
    if (row != null) this.spillBodiesPersp(g, exp, row, camX, camYt, time);
    if (row != null) this.ambushShadowsPersp(g, exp, row, camX, camYt, time);   // 挟み撃ちの通路の予告（2026-12-02）
    if (!list) return;
    list.sort((a2, b2) => a2.feet.y + this.bindFront(a2.unit) - (b2.feet.y + this.bindFront(b2.unit)));
    const map = exp.map;
    const PCq = this.B.render.persp;
    // 2026-12-11：高さの違う床にいる子は、足もとに枠と、名札に「▼下・▲上」（高い所から見ると、下の床の子が同じ床に立って見えた）。
    //   拘束している子は、主人公と同じ高さに描く（自分のマスの高さのままだと、主人公に重なる絵が浮いたり沈んだりした）
    const levels = hasLevels(map);
    const heroLift = levels && exp.hero ? this.heroLift ?? 0 : 0;   // 段の途中でも、見えている高さ
    const RH = levels ? levelH(map, PCq) : 1;
    const binders = exp.combat?.bound?.binders;
    for (const d of list) {
      // 高い床・段・低い床の上に立つ。2026-12-03：歩いているあいだは、前のマスと次のマスの高さのあいだを、なめらかに（段の途中で、ぱっと跳ねない）
      const u0 = d.unit;
      let lift = this.unitLift(map, d);
      const bindLink = levels && Boolean(binders?.some((b) => b.unit === u0));
      if (bindLink) lift = heroLift;
      const lvD = levels && u0.kind === 'enemy' && !bindLink ? (liftAt(map, u0.tx, u0.ty, PCq) - heroLift) / RH : 0;
      const lvDiff = Math.abs(lvD) < 0.75 ? 0 : Math.sign(lvD) * Math.round(Math.abs(lvD));   // 段の途中（半段）は、同じ床とみる
      const q = persp.ground(d.feet.x - camX, d.feet.y - camY, lift);
      // 2026-12-09：高台の上の子が手前（カメラの近く）へ来ると、遠近で大きくなりすぎて画面をふさぐ：大きさに上限・近いほど少し透ける
      let nearFade = 1;
      if (lift > heroLift + 0.5 && u0 !== exp.hero) {
        const sRef = persp.F / persp.L;   // 主人公の足もと（見る先）の大きさ
        const k = q.s / sRef;
        const from = PCq.nearFadeFrom ?? 1.1;
        const capK = PCq.nearScaleMax ?? 1.25;
        if (k > from) nearFade = 1 - (1 - (PCq.nearFadeAlpha ?? 0.5)) * Math.min(1, (k - from) / Math.max(0.05, capK + 0.35 - from));
        if (k > capK) q.s = sRef * capK;
        // 段・台で、主人公のすぐうしろ（手前）の、高い所にいる子：主人公の姿に重なるので、薄く（2026-12-29。階段を下りると、ついて来る仲間が主人公を隠した）
        const hp = this.heroPos, back = d.feet.y / this.B.tile.size - 1 - hp.y, off = Math.abs(d.feet.x / this.B.tile.size - 0.5 - hp.x);
        if (back > 0.2) nearFade *= 1 - 0.7 * Math.max(0, Math.min(1, 1.5 - off)) * Math.max(0, Math.min(1, 3.5 - back)) * Math.min(1, (lift - heroLift) / RH);
        nearFade = Math.max(PCq.nearFadeMin ?? 0.35, nearFade);   // 2026-12-31：重ねて掛かると 0.15 まで下がり、名札だけが残っていた
      }
      if (u0.kind === 'statue') {   // 面影の間：主人公より手前の立ち姿は、薄く（見に来たのは奥の子。主人公をすっかり隠していた。2026-12-31。ui/tilePick.js の inFront と同じ広さ）
        const hp = this.heroPos, back = u0.ty - hp.y, off = Math.abs(u0.tx - hp.x);
        if (back > 0.2) nearFade *= 1 - 0.75 * Math.max(0, Math.min(1, 2.5 - off)) * Math.max(0, Math.min(1, 3.5 - back));
      }
      if (this.cellarK < 0.5 && lift < heroLift - RH * 2.5 && !bindLink && underAt(map, u0.tx, u0.ty)) nearFade *= Math.max(map.peek?.has(u0.ty * map.w + u0.tx) || !map.isVisible(u0.tx, u0.ty) ? 0 : 0.35, this.cellarK * 2);   // 地上から見た、地下の子：床を突き抜けて見えない（2026-12-29）
      if (d.unit.kind === 'prop' && d.unit.prop?.doll) {   // 身代わり人形（2026-12-02。ui/magic3d.js）
        const u = d.unit;
        if (!map.explored?.[u.ty * map.w + u.tx]) continue;
        drawHeroDollPersp(g, q, time, { hp: u.prop.hp, maxHp: this.B.magic?.doll?.hp ?? 2, visible: map.isVisible(u.tx, u.ty) });
        continue;
      }
      if (d.unit.ritual || d.unit.rescueRitual) {   // 堕落の儀式・救出の儀式（2026-12-03）の魔法陣（足もと）
        const r = d.unit.ritual ?? d.unit.rescueRitual;
        drawRitualCircle(g, persp, d.feet.x - camX, d.feet.y - camY - this.B.tile.size * 0.25, this.B.tile.size, 1 - r.left / Math.max(1, r.total), time, lift);
      }
      if (d.unit.kind === 'prop' && d.unit.prop?.kissStatue) {   // 口づけの像：台座と柱の立体（2026-12-02。ui/statue3d.js）
        const T = this.B.tile.size;
        const u = d.unit;
        if (!map.explored?.[u.ty * map.w + u.tx]) continue;
        const box = cellBox(persp, u.tx, u.ty, T, camX, camYt, { mx: 0.8, back: 0.7, front: 0.7, h0: lift - 10, h1: lift + 210 });
        meltLayer(g, box, u.ty, 1, (gg) => drawKissStatuePersp(gg, persp, u, u.tx * T + T / 2 - camX, u.ty * T + T / 2 - camYt, T, time, { lift, visible: map.isVisible(u.tx, u.ty), maxHp: this.B.trapHarvest?.statue?.hp ?? 5 }));   // 2026-12-31：すぐ北に立つ子が、像に隠れて頭しか見えなかった
        continue;
      }
      if (d.unit.kind === 'prop' && map.camp && d.unit.prop?.fx3d) continue;   // 拠点の置き物は、立体で（2026-12-11。ui/baseFixtures3d.js。camp3d が行ごとに描く）
      if (d.unit.kind === 'prop') {
        g.save();
        g.translate(q.x, q.y); g.scale(q.s, q.s); g.translate(-q.x, -q.y);
        drawBaseProp(g, d.unit, q.x, q.y, exp.save.persistent, time);
        g.restore();
        continue;
      }
      const v = this.viewFor(d.unit);
      v.x = q.x;
      v.y = q.y;
      if (d.pose && !u0.cloaked) this.vertShadow(g, d, camX, camY);
      this._drawn?.push({ unit: u0, v, q: { x: q.x, y: q.y, s: q.s } });
      if (u0 === exp.hero) this._heroBox = { x: q.x, y: q.y, s: q.s, row: Math.round(d.feet.y / this.B.tile.size - 1), lift };   // 2026-12-18：主人公の姿の窓（手前の行の段・壁が隠さないように。heroWindowDraw）
      if (lvDiff && !d.unit.cloaked && map.isVisible(d.unit.tx, d.unit.ty)) glInBox(unitBox(d.unit, q, this.B), () => drawLevelMark(g, q, lvDiff, time, this.B.tile.size));
      // 2026-12-04：ワープ（光に溶けて消える → 光から現れる）・滑る床（体が後ろへ傾く）の見た目
      const wf = d.unit.warpFx;
      const nowS = nowSec();
      const wk = wf ? (nowS - wf.at) / wf.dur : -1;
      const gl = d.unit.glide?.slide ? d.unit.glide : null;
      const sk = gl ? (nowS - gl.at) / gl.dur : -1;
      // 途中から出てきた子（分身・召喚・物の陰・草・水・天井……。battle/combatAppear.js）
      const af = d.unit.appearFx;
      const ak = af ? (nowS - af.at) / af.dur : -1;
      if (af && ak >= 1) d.unit.appearFx = null;
      if (ak >= 0 && ak < 1 && af.kind === 'split') {
        // 2026-12-17：分身（battle/combatAppear.js）：本体の足もとから、残像を引きながら、となりのマスへすべり出て、ぽんっと着地する
        const T1 = this.B.tile.size;
        const fo = tileFeet(af.from.x, af.from.y, T1);
        const q0 = persp.ground(fo.x - camX, fo.y - camY, liftAt(map, af.from.x, af.from.y, PCq));
        const mv = Math.max(0, Math.min(1, (ak - 0.04) / 0.74));
        const ease = (u) => 1 - (1 - u) ** 3;
        const at = (u) => { const e2 = ease(u); return { x: q0.x + (q.x - q0.x) * e2, y: q0.y + (q.y - q0.y) * e2 - 16 * Math.sin(Math.PI * e2), s: q0.s + (q.s - q0.s) * e2 }; };
        const solid = Math.max(0, Math.min(1, (ak - 0.55) / 0.35));
        // 残像（うしろほど薄い）
        for (let i = 3; i >= 1; i--) {
          const u = Math.max(0, mv - 0.09 * i);
          if (mv >= 1 && ak > 0.9) break;
          const p2 = at(u);
          g.save();
          g.globalAlpha *= (0.26 - 0.06 * i) * (1 - solid) * nearFade;
          g.globalCompositeOperation = 'lighter';
          g.translate(p2.x, p2.y); g.scale(p2.s, p2.s); g.translate(-q.x, -q.y);
          this.drawUnitBody(g, d, v, exp, time);
          g.restore();
        }
        const p1 = at(mv);
        g.save();
        g.globalAlpha *= (0.45 + 0.55 * solid) * nearFade;
        g.translate(p1.x, p1.y); g.scale(p1.s, p1.s); g.translate(-q.x, -q.y);
        this.drawUnitBody(g, d, v, exp, time);
        if (solid < 1) {   // 分かれたばかりは、本体の色の光をまとう
          g.globalCompositeOperation = 'lighter';
          g.globalAlpha = 0.35 * (1 - solid) * nearFade;
          this.drawUnitBody(g, d, v, exp, time);
        }
        g.restore();
      } else if (ak >= 0 && ak < 1) this.drawEntrance(g, d, v, q, af, ak, exp, time, camX, camY, lift, nearFade);   // 途中から出てきた子（2026-12-28。ui/view/enterMotion.js）
      else if (wk >= 0 && wk < 1) {
        // 2026-12-13：〜WARP_OUT：細く・薄く・浮きあがって消える／あいだ：光の玉になって飛ぶ（ハートの尾）／WARP_IN〜：光の柱の中から、細い姿が戻る
        const fly = wk >= WARP_OUT && wk < WARP_IN;
        const m = fly ? 1 : wk < WARP_OUT ? Math.min(1, wk / (WARP_OUT * 0.9)) : Math.min(1, (1 - wk) / ((1 - WARP_IN) * 0.85));
        if (fly) drawWarpOrb(g, q, wf.color ?? '#ff9fd0', (wk - WARP_OUT) / (WARP_IN - WARP_OUT), time);
        else drawWarpColumn(g, q, wf.color ?? '#ff9fd0', m, time);
        if (m < 1 && !fly) {
          g.save();
          g.globalAlpha *= Math.max(0, 1 - m);
          g.translate(q.x, q.y); g.scale(q.s * (v.rigid ? 1 : Math.max(0.02, 1 - m * m)), q.s * (v.rigid ? 1 : 1 + 0.35 * m)); g.translate(-q.x, -q.y - 26 * m);   // 横向きは、細くせず、うすれて浮く
          this.drawUnitBody(g, d, v, exp, time);
          g.restore();
        }
      } else {
        if (v.trail && !d.unit.cloaked) this.drawTrail(g, d, v, exp, time, camX, camY, lift, nearFade);   // 残像（2026-12-29。view/rushMotion.js）
        const rush = v.rigid ? null : this.rushLean(d.unit);   // 横向きの体は、傾けない・伸び縮みさせない（ui/spriteActor.js の rigid）
        glInBox(unitBox(d.unit, q, this.B), () => {
        // 2026-12-19：ふつうに立っている・歩いている姿は、決まった四角（unitBox）に収まる。GPU にためた壁・木が、そこにかかっていなければ、貼らずに描く（ui/glScene.js の glInBox）
        g.save();
        if (nearFade < 1) g.globalAlpha *= nearFade;
        g.translate(q.x, q.y); g.scale(q.s, q.s);
        if (sk >= 0 && sk < 1 && !v.rigid) {
          const lean = (1 - sk) * (1 - sk);   // 速いうちほど、大きく傾く
          g.rotate(-Math.sign(gl.slide.dx) * 0.28 * lean);
          if (gl.slide.dy && !gl.slide.dx) g.scale(1 + 0.06 * lean, 1 - 0.08 * lean);   // 縦に滑る：少し沈みこむ
        } else if (rush) { g.rotate(rush.rot); g.scale(rush.x, rush.y); }   // 走る・突進：前のめり
        g.translate(-q.x, -q.y);
        // ここだけが本体。残像・鏡・輪郭用の別描画に灯りを持ち越さない。
        const light = rimAt(u0, time);
        this.drawUnitBody(g, d, v, exp, time, light && canLight(u0, g.globalAlpha, exp.units) ? { rimLight: light } : null);
        g.restore();
        // 2026-12-17：分身の術（battle/combatSkillOwn.js）：本体の姿が、ゆらっと左右にぶれる（薄い姿が 2 つ、ずれては戻る）
        const sh = d.unit.cloneShimmer;
        const shk = sh ? (nowS - sh.at) / sh.dur : 1;
        if (sh && shk >= 1) d.unit.cloneShimmer = null;
        if (shk >= 0 && shk < 1) {
          const amp = 14 * Math.sin(Math.PI * shk) * q.s;
          for (const side of [-1, 1]) {
            g.save();
            g.globalAlpha *= 0.32 * Math.sin(Math.PI * shk) * nearFade;
            g.globalCompositeOperation = 'lighter';
            g.translate(q.x + side * amp * (0.7 + 0.3 * Math.sin(time * 9 + side)), q.y); g.scale(q.s, q.s); g.translate(-q.x, -q.y);
            this.drawUnitBody(g, d, v, exp, time);
            g.restore();
          }
        }
        });
      }
      const o = lift ? viewZoom.zoomOnly(q) : viewZoom.apply({ x: d.feet.x - camX, y: d.feet.y - camY });   // 高い床の上：名札も持ち上げる
      const gap = v.acting && !v.still ? PROFILE_ACTING.labelGap : 0;
      const oh = (this.B.tile.spriteH + gap) * q.s * (viewZoom.k ?? 1);   // 2026-12-06：画面での背の高さ（遠近で、奥の子は小さい。前は、どの子も同じ高さで札を置いていて、奥の子・手前の子の札がずれていた）
      if (d.unit.kind === 'enemy' && !d.unit.cloaked && !(d.unit.fallK > 0)) this.overlays.push({ unit: d.unit, x: o.x, y: o.y, s: q.s, h: oh, lvDiff });   // lvDiff：主人公から見た床の高さの差（段。名札の「▼下・▲上」）・s：遠近の大きさ（ui/spriteClear.js）
      else if (d.unit.kind === 'adventurer') this.advOverlays.push({ unit: d.unit, x: o.x, y: o.y, s: q.s, h: oh });
      else if (d.unit.kind === 'hero') this.heroSpot = { x: o.x, y: o.y, h: oh };   // 名札が、主人公の顔にかからないように（layoutOverlays。2026-12-22）
    }
  }
};
