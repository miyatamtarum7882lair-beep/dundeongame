// File: src/battle/combatShots.js
// リアルタイムの遠距離攻撃（2026-11-29。data/girlShots.js）。投げキッスのバニーと同じ流れ：予告 → 飛ぶ → 当たり／外れ。
//   当たった向き（主人公の向きに対して、投げた子がどこにいるか。shotDir）：
//     正面：画面に残るキスマークが大きい／背後：経験値のまき散らしが多い／左右：「耳に弱い」・音がその耳に残る（残響）
//   連続ヒット（2026-12-01。前は「1 ターンに 5 回受けると、みんなが雫へ 1 歩」）：その子の弾が、その子ごとの回数（SHOTS の streak.need）つづけて当たると、
//     その子だけが決まった行動をする。つづけて当たるほど、その子は「よけない」と思って、溜めが長く・ハートが大きく・遅い弾を投げてくる（balance.shots.streak）
//   弾は、全体に遅め（balance.shots.speedMul）
//   スキルウェブで強くなる（battle/skillTree.js の webShot）
//   挟み撃ち（2026-11-29。balance.shots.cross）：反対側の 2 人の弾が、そろって当たる（左右：両耳キス・前後：キスマークとまき散らし）。反対側の子は、合わせて構える
//   2026-11-29 直し：正面・横から当たっても、hitSpillChance でこぼれる／撃つ子が何人もいると、構えの間を空ける（shots.multi）／
//     遠距離攻撃から耳拘束には移らない／当たった向きごとの演出（shotDirShow。正面・背後・左右で、画面の見え方が変わる。札の表示は、やめた）
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { ATTR_WEAKNESS } from '../data/weaknesses.js';
import { SHOTS, streakOf, shotDef } from '../data/girlShots.js';
import { chebyshev } from '../dungeon/gridMath.js';
import { reachOk } from '../dungeon/levels.js';
import { webShot } from './skillTree.js';
import { blownKissCfg, echoLead, hitPart, kissApproach, kissLeadIn, kissPitch } from './blownKiss.js';
import { pick, shuffle } from '../core/util.js';
import { TILE, DECO } from '../dungeon/tiles.js';

/** 小物を投げる子の弾（2026-12-30。水の都の 15 人。look.art）の、はじける粒：うしろに残るかけらと、そろえる。唇の印は出さない */
const BIT_SHAPES = { petal: ['petal', 'heart'], spark: ['star', 'dot'], drop: ['bubble', 'dot'], fluff: ['fluff', 'heart'], dust: ['dot', 'bubble'], crumb: ['dot', 'heart'] };
const shapesOf = (D, usual) => (D?.look?.art ? BIT_SHAPES[D.look.bit] ?? ['star', 'dot'] : usual);

/**
 * まっすぐ飛ぶ弾（2026-12-03）：ビーム・吐息。障害物（壁・家具・柵・格子など）に当たると、そこで止まる。
 *   投げキッス・ハートは、山なりに飛ぶので、越えてくる（描き方の弧も、ui/dungeonView.js の drawShots で同じ分け方）
 */
export const shotStraight = (D) => D?.kind === 'beam' || D?.kind === 'breath';
/** (fx,fy) → (tx,ty) の途中で、最初にさえぎるマス。無ければ null。{ x, y, stopX, stopY }：止まるのは、その手前のマス */
const LOW = new Set([DECO.WATER, DECO.LAKE, DECO.ONSEN, DECO.POOLW, DECO.FLOATLAMP, DECO.BOAT, DECO.VOID]);   // 歩けないが、床より低い（2026-12-31：前は堀だけ。水の都の運河・湖の上で、弾が消えていた）
export function shotBlockOnLine(map, fx, fy, tx, ty) {
  const blocks = (x, y) => map.tileAt(x, y) === TILE.WALL && !LOW.has(map.decoAt?.(x, y));   // 水・吹き抜けは低いので、越える
  const n = Math.ceil(Math.hypot(tx - fx, ty - fy) * 8);
  let px = fx;
  let py = fy;
  for (let k = 1; k < n; k++) {
    const x = Math.round(fx + ((tx - fx) * k) / n);
    const y = Math.round(fy + ((ty - fy) * k) / n);
    if (x === px && y === py) continue;
    // 斜めに角をかすめる（となり 2 つが、どちらも塞がっている）のも、さえぎる
    const corner = x !== px && y !== py && blocks(x, py) && blocks(px, y);
    if (blocks(x, y) || corner) return { x, y: corner ? py : y, stopX: px, stopY: py };
    px = x;
    py = y;
  }
  return null;
}

const OPP = { left: 'right', right: 'left', front: 'back', back: 'front' };
// 連続で当てている子：どうせ、よけないと思っている（2026-12-01）
const STREAK_TAUNT = ['どうせ、よけないでしょ？ ……じゃあ、もっとゆっくり、おっきいの', 'ずっと当たってくれるね♡ ……次は、もっと溜めてあげる', 'ふふ、もう、よける気ないんだ？', 'ほら、こんなにゆっくりなのに……♡', 'よけなきゃって思ってるのに、足が止まってるよ？', '何回めだっけ？ ……数えるの、もうやめちゃった♡', '待っててくれるんだ……やさしいね。じっくり狙うよ', 'ほんとは、当たりたくて立ってるんでしょ？'];
const STREAK_BROKE = ['あ……よけた？ ……ちょっと、くやしい', 'えー、よけちゃうんだ……♡ 次は当てるから', '油断しちゃった……', 'ふーん、まだ逃げる元気あったんだ', 'よけたのに、ちょっと残念そうな顔してる♡', 'せっかく続いてたのに……もう一回、最初から数えよっか'];

export const shotMethods = {
  /** リアルタイム（girlRealtime から） */
  shotsUpdate(dt) {
    this.shotClock = (this.shotClock ?? 0) + dt;   // 挟み撃ちの「そろって」を見る時計
    this.shotHeatDecay(dt);   // 当たりすぎの熱（2026-12-13）：しばらく当たらなければ、冷めていく
    const hero = this.exp.hero;
    const shots = (this.exp.shots ??= []);
    // 飛んでいる弾
    for (const s of [...shots]) {
      if (!s.clipChecked) this.shotClip(s);   // まっすぐの弾は、障害物で止まる（2026-12-03）
      s.t += dt;
      const u = Math.min(1, s.t / s.dur);
      const D = shotDef(s.sp);
      // 追いかける（homing）：途中で、主人公のいまのマスへ曲がる（1 マスまで）
      //   蜜室の「よけられない」（2026-12-31）：どの弾も、着くまで何度でも曲がる（2 マスまで）
      const off = hero ? chebyshev(hero.tx, hero.ty, s.tx, s.ty) : 0, room = off && off <= 2 && u < 0.94 ? this.shotNoDodge(s) : null;
      if (room || (s.style === 'homing' && !s.homed && u >= 0.5 && hero && s.grow >= 0.5 && off === 1)) {
        const first = !s.homed;
        s.homed = true;
        s.tx = hero.tx;
        s.ty = hero.ty;
        s.clipChecked = false;
        if (first && this.exp.map.isVisible(hero.tx, hero.ty)) { const hb0 = this.body(hero); this.fx({ type: 'callout', x: hb0.x, y: this.head(hero).y - 50, text: '曲がった……♡', color: D?.look?.color ?? '#ff9fd0', size: 14, life: 0.8 }); }
      }
      const BK = blownKissCfg(this.B, D);   // 投げキッス（2026-12-25）：「ちゅっ」のかわりに、近づく合図
      if (BK) {
        kissApproach(this, BK, s, kissPitch(BK, D.se.pitch, s.size));
        s.hitId ??= pick(D.se.hit);   // 当たりの音を先に決めておく（「ひゅっ」を、着く前に鳴らすため）
        if (!s.leadIn && BK.hitLead?.[s.hitId]) {
          const from = this.exp.units.find((x) => x.id === s.owner && x.hp > 0) ?? null;
          const on = Boolean(hero) && chebyshev(hero.tx, hero.ty, s.tx, s.ty) <= (s.area ?? D.area ?? 0) && !this.bound && !this.defeated && !this.solo && !this.climax.isAfterglow?.();
          kissLeadIn(this, BK, s, { id: s.hitId, gain: this.shotHitGain(D, s, s.hitId) }, this.shotHitAt(from), on);
        }
      }
      else if (D?.se?.fly && !s.sfx && u >= 0.5) { s.sfx = true; this.emit('se', { id: D.se.fly, tx: s.fx + (s.tx - s.fx) * u, ty: s.fy + (s.ty - s.fy) * u, gain: 0.5 }); }
      if (s.t < s.dur) continue;
      shots.splice(shots.indexOf(s), 1);
      const owner = this.exp.units.find((x) => x.id === s.owner && x.hp > 0) ?? null;
      if (owner) this.girlHook?.('shotLand', owner, s);   // 弾が落ちた（2026-12-01：濡れたメイドの濡れた床）
      const near = hero && chebyshev(hero.tx, hero.ty, s.tx, s.ty) <= (s.area ?? D?.area ?? 0);
      const calm = this.climax.isAfterglow?.();   // 余韻（2026-11-30）：遠距離攻撃も効かない。ふわっと消える
      const held = near && (this.bound || this.defeated || this.solo);   // 2026-12-01：拘束・シーンの最中に届いた（よけたのではない）：連続は切らない
      if (s.blockAt) this.shotMiss(s, { blocked: true });   // 障害物にさえぎられた（2026-12-03）
      else if (near && !calm && !held) this.shotHit(owner, s.sp, s);
      else this.shotMiss(s, { calm: near && calm, held });
    }
    if (!hero || this.bound || this.solo || this.defeated || this.choice || this.sandwich || this.climax.isClimax() || this.climax.isAfterglow?.()) { this.shotHeldAt = this.shotClock; return; }
    // 2026-12-13：拘束・シーン・選択肢・絶頂 などが終わってから、firstAimSec 秒は構えない（すぐ撃たれない）
    const firstAim = this.B.shots?.firstAimSec ?? 0;
    const settled = this.shotClock - (this.shotHeldAt ?? -1e9) >= firstAim;
    // 撃てる子を集める（何人いるかで、間隔を空ける）
    const active = [];
    for (const e of this.exp.units) {
      const D = e.kind === 'enemy' && e.hp > 0 ? SHOTS[e.speciesId] : null;
      if (!D || e.bonding || e.dormant || e.seated || e.caged || this.huntQuiet?.(e)) continue;
      if (!this.exp.map.isVisible(e.tx, e.ty) || this.exp.map.peekAt?.(e.tx, e.ty) || chebyshev(e.tx, e.ty, hero.tx, hero.ty) > D.range + (e.sniper && e.perch ? this.B.relief?.sniper?.rangeAdd ?? 0 : 0)) { e.shotTimer = 0; e.shotAim = null; e.shotSeen = 0; continue; }   // 高台の狙撃：遠くまで届く
      e.shotSeen = (e.shotSeen ?? 0) + dt;   // 2026-12-13：射程に入ってからの秒
      active.push([e, D]);
    }
    // 2026-11-29：撃つ子が何人もいると、ひとりひとりの間隔が少し長くなり、だれかが構えてから gapSec は、ほかの子は構えない（挟み撃ちの構えは別）
    const M = this.B.shots?.multi ?? {};
    const crowd = Math.max(0, active.length - 1);
    const floorMul = this.floorCfg?.()?.shotEveryMul ?? 1;
    const crowdMul = Math.min(M.everyMax ?? 1, 1 + (M.everyPer ?? 0) * crowd);
    const gap = crowd ? (active.some(([, D]) => D.look?.art) ? M.crowdGap ?? M.gapSec ?? 0 : M.gapSec ?? 0) * floorMul : 0;   // 水の都：ほとんどの子が撃つので、間を長く（2026-12-30）
    for (const [e, D] of active) {
      const W = webShot(this.p, e.speciesId, this.B);
      if (e.shotAim != null) {
        e.shotAim -= dt;
        if (e.shotAim > 0) continue;
        e.shotAim = null;
        this.shotLaunch(e, D, W);
        continue;
      }
      if (!settled || e.shotSeen < firstAim) continue;   // 2026-12-13：射程に入って firstAimSec 秒たつまでは、構えない
      e.shotTimer = (e.shotTimer ?? Math.random() * D.everySec) + dt;
      if (e.shotTimer < D.everySec * W.every * floorMul * crowdMul) continue;   // 特別な階「投げキッスの雨」は、短い間隔
      if (gap && this.shotClock - (this.shotLastAimAt ?? -1e9) < gap) continue;   // ほかの子が構えたばかり：待つ（時計は、そのまま）
      this.shotLastAimAt = this.shotClock;
      e.shotTimer = 0;
      const SM = this.shotStreakMods(e);   // 連続ヒット（2026-12-01）：溜めが長く・大きく・遅く
      const aim = D.aimSec * SM.aimMul * (this.B.shots?.aimMul ?? 1);   // 2026-12-13：構えを全体に長く（aimMul）
      e.shotAim = aim;
      e.shotAimLen = aim;
      e.shotTarget = { x: hero.tx, y: hero.ty };
      // 予告：きらっと光る（ビームは、狙いの線）。連続で当たっているほど、大きく長く溜める
      const b = this.body(e);
      const col = D.look.color;
      this.fx({ type: 'ring', x: b.x, y: this.head(e).y + 8, r: 16 * (D.look.size ?? 1) * SM.sizeMul, color: col, width: 3 + SM.k, alpha: 0.9, life: aim });
      this.fx({ type: 'burst', x: b.x, y: this.head(e).y + 8, shapes: shapesOf(D, ['heart']), colors: [col, '#ffffff'], count: 6 + 4 * SM.k, speed: [20, 50], size: [4 * SM.sizeMul, 7 * SM.sizeMul], life: aim, glow: true });
      if (SM.k > 0) this.shotStreakTaunt(e, D, SM, aim);
      if (D.kind === 'beam') {
        const T = this.B.tile.size;
        this.fx({ type: 'telegraph', from: { x: b.x, y: this.head(e).y + 10 }, to: this.spot(hero.tx, hero.ty, 46), color: col, width: 4, alpha: 0.7, life: aim });
        if (D.se.aim) this.emit('se', { id: D.se.aim, tx: e.tx, ty: e.ty, gain: 0.7 });
      }
      this.shotCrossSync(e, D);   // 反対側の子が、合わせて構える（挟み撃ち）
    }
  },

  /** 挟み撃ちの構え（2026-11-29）：構えた子の反対側にいる、撃てる子が、syncChance で合わせて構える（同じころに当たるように）。予告を出す */
  shotCrossSync(e, D) {
    const C = this.B.shots?.cross;
    const hero = this.exp.hero;
    const de = this.shotDir(e);
    if (!C || !de || e.crossSynced || Math.random() >= C.syncChance) return null;
    const o = this.exp.units.find((u) => {
      const Do = u !== e && u.kind === 'enemy' && u.hp > 0 ? SHOTS[u.speciesId] : null;
      return Do && u.shotAim == null && !u.bonding && !u.dormant && !u.seated && !u.caged && this.exp.map.isVisible(u.tx, u.ty) && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= Do.range && this.shotDir(u) === OPP[de];
    });
    if (!o) return null;
    const Do = SHOTS[o.speciesId];
    const sm = this.B.shots?.speedMul ?? 1;   // 2026-12-01：遅くした弾・連続ヒットの溜めと遅さも合わせる
    const arrive = (e.shotAim ?? D.aimSec * (this.B.shots?.aimMul ?? 1)) + Math.max(1, Math.hypot(hero.tx - e.tx, hero.ty - e.ty)) / (D.speedTiles * sm * this.shotStreakMods(e).speedMul);
    o.shotAim = Math.max(0.15, arrive - Math.max(1, Math.hypot(hero.tx - o.tx, hero.ty - o.ty)) / (Do.speedTiles * sm * this.shotStreakMods(o).speedMul));
    o.shotAimLen = o.shotAim;   // 自分から当たったかの「棒立ち」は、この構えの長さで見る（2026-12-13）
    o.shotTimer = 0;
    o.shotTarget = { x: hero.tx, y: hero.ty };
    o.crossSynced = true;
    this.later(o.shotAim + 0.1, () => { o.crossSynced = false; });
    const hb = this.body(hero);
    const T = this.B.tile.size;
    const ob = this.body(o);
    const side = de === 'left' || de === 'right';
    this.fx({ type: 'ring', x: ob.x, y: this.head(o).y + 8, r: 16 * (Do.look.size ?? 1), color: Do.look.color, width: 3, alpha: 0.9, life: o.shotAim });
    for (const u of [e, o]) { const ub = this.body(u); this.fx({ type: 'telegraph', from: { x: ub.x, y: this.head(u).y + 10 }, to: this.spot(hero.tx, hero.ty, 46), color: '#ff4fa3', width: 3, alpha: 0.6, life: Math.min(1.2, o.shotAim + 0.2) }); }
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 120, text: side ? '挟み撃ち……左右から、狙われている' : '挟み撃ち……前と後ろから、狙われている', color: '#ff4fa3', size: 19, life: 1.4, wobble: 0.08 });
    this.emit('se', { id: 'warning', gain: 0.5 });
    if (Math.random() < 0.5) this.speak(o, side ? pick(['こっちからも♡ ……逃げ場、ないよ？', '右と左、どっちを見ても、わたしたち♡', '片方よけても、もう片方が当たるよ？', 'はさんであげる……耳、ふさいでも無駄だよ']) : pick(['うしろも、がら空き♡', '前ばっかり見てたでしょ？ ……うしろだよ', 'ふりむいたら、前から当たっちゃうね♡', '前とうしろ、どっちからほしい？']));
    return o;
  },

  /**
   * 挟み撃ち（2026-11-29。shotDirFx から）：反対側の別の子の弾が、windowSec 秒のうちに当たっていたら、挟み撃ち。
   * @returns {string|null} 'ears'（左右：両耳キス）・'frontBack'（前後）・null
   */
  shotCross(e, dir, kind) {
    const C = this.B.shots?.cross;
    if (!C || !e || !dir) return null;
    const now = this.shotClock ?? 0;
    const last = this.shotLastHit;
    this.shotLastHit = { dir, at: now, id: e.id };
    if (!last || last.id === e.id || now - last.at > C.windowSec || OPP[last.dir] !== dir) return null;
    this.shotLastHit = null;   // 1 組で 1 回
    const other = this.exp.units.find((u) => u.id === last.id && u.hp > 0) ?? null;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const S = this.B.shots ?? {};
    const ears = dir === 'left' || dir === 'right';
    const things = [e, other].some((u) => u && SHOTS[u.speciesId]?.look?.art);   // 小物を投げる子（水の都。2026-12-30）
    this.save.currentRun.crossHits = (this.save.currentRun.crossHits ?? 0) + 1;
    // 我慢を、多く吸う（2 人ぶん。果てない）
    for (const u of [e, other]) {
      const D = u ? SHOTS[u.speciesId] : null;
      if (u && D) this.gimmickDrain(u, D.mpRate * (C.drainMul - 1), D.attr, '挟み撃ち', { noFinish: true, soft: true });
    }
    this.fx({ type: 'wash', color: '#ff4fa3', alpha: 0.28, mode: 'edge', life: 1.4, inSec: 0.05 });
    this.fx({ type: 'shake', power: 1.2 });
    if (ears && things) {
      // 左右から、小物がそろって当たった：当てた部位どうしに、弱くなる
      for (const u of [e, other]) { const wid = u && ATTR_WEAKNESS[SHOTS[u.speciesId]?.attr]; if (wid) this.gainWeakness(wid, S.sideEarPct ?? 2, { delay: 0.5 }); }
      this.fx({ type: 'callout', delay: 0.2, x: hb.x, y: hy - 160, text: '左右から……挟み撃ち♡', color: '#ff4fa3', size: 28, life: 2.2, wobble: 0.12 });
      this.later(0.7, () => { if (this.exp.units.includes(e)) this.speak(e, pick(['はさみうち、大成功♡', '右も左も、わたしたち♡ ……どっちを見る？', 'ふたつとも受けとめるなんて、欲ばりさん♡'])); });
      this.emit('log', 'girlNote', { text: `挟み撃ち：${other?.name ?? 'だれか'}と${e.name}に、左右からそろって当てられた（我慢を多く吸われた）` });
    } else if (ears) {
      // 両耳キス：耳に、とても弱くなる・左右の耳に、かわるがわる音が残る
      this.gainWeakness('ear', (S.sideEarPct ?? 2) * C.earMul, { delay: 0.5 });
      for (let i = 0; i < 8; i++) this.emit('se', { id: 'lipSmack', ear: i % 2 ? 'R' : 'L', delay: 0.3 + 0.24 * i, gain: 0.7 / (1 + i * 0.35) });   // 左右の耳に、かわるがわる（その耳だけ）
      this.emit('se', { id: 'kissLayer', ear: 'L', delay: 0.1, gain: 0.9, params: { double: true } });
      this.emit('se', { id: 'kissLayer', ear: 'R', delay: 0.16, gain: 0.9, params: { double: true } });
      this.fx({ type: 'callout', x: hb.x - 80, y: hy - 30, text: '♡', color: '#ff4fa3', size: 34, life: 1.4, rise: 14 });
      this.fx({ type: 'callout', x: hb.x + 80, y: hy - 30, text: '♡', color: '#ff4fa3', size: 34, life: 1.4, rise: 14 });
      this.fx({ type: 'callout', delay: 0.2, x: hb.x, y: hy - 160, text: '両耳キス♡ ……左右から、挟まれた', color: '#ff4fa3', size: 28, life: 2.2, wobble: 0.12 });   // 耳拘束には移らない（2026-11-29）
      if (other) this.later(0.5, () => { if (this.exp.units.includes(other)) this.speak(other, pick(['こっちの耳にも、ちゅっ♡', 'はんぶんこ、ね……こっちの耳は、わたしの', '反対の耳も、とろけさせてあげる'])); });
      this.later(0.9, () => { if (this.exp.units.includes(e)) this.speak(e, pick(['こっちからも、ちゅっ♡ ……どっちの耳が、気持ちいい？', '左右で、音がまざってるでしょ？ ……頭の中、キスだらけ', '選べないよね？ どっちも、好きになっちゃったもんね'])); });
      this.emit('log', 'girlNote', { text: `挟み撃ち：${other?.name ?? 'だれか'}と${e.name}に、左右からそろって当てられた（両耳キス。耳にとても弱くなる・我慢を多く吸われた）` });
    } else {
      // 前後から：顔いっぱいのキスマークと、背中からのまき散らし
      if (!things) this.emit('screenKissMark', { n: 2, scale: C.markScale });
      if (this.limitOn?.() && this.spillOtherOk?.('ranged') !== false) this.spillFrom?.(e, C.spill, { label: '前と後ろから……挟まれて、こぼれた', log: `挟み撃ち：前と後ろから、そろって当てられて、経験値がこぼれた` });
      this.fx({ type: 'callout', delay: 0.2, x: hb.x, y: hy - 160, text: '前と後ろから……挟み撃ち♡', color: '#ff4fa3', size: 28, life: 2.2, wobble: 0.12 });
      this.later(0.7, () => { if (this.exp.units.includes(e)) this.speak(e, pick(['前も、うしろも……ぜんぶ、わたしたちの♡', 'はさまれて、こぼしちゃったね……拾うのは、わたしたち', '逃げる向き、もうどこにも無いでしょ？'])); });
      this.emit('log', 'girlNote', { text: `挟み撃ち：${other?.name ?? 'だれか'}と${e.name}に、前と後ろからそろって当てられた（${things ? '' : '大きなキスマーク・'}経験値がこぼれた）` });
    }
    void kind;
    return ears ? 'ears' : 'frontBack';
  },

  /** 撃つ（予告のあと。ビームは予告した場所へ、ほかは、いまの主人公のマスへ） */
  /** まっすぐの弾：途中の障害物の手前で止める（飛ぶ時間も、そのぶん短く） */
  shotClip(s) {
    s.clipChecked = true;
    s.blockAt = null;
    if (!shotStraight(shotDef(s.sp))) return;
    const b = shotBlockOnLine(this.exp.map, s.fx, s.fy, s.tx, s.ty);
    if (!b) return;
    const full = Math.max(0.01, Math.hypot(s.tx - s.fx, s.ty - s.fy));
    const part = Math.max(0.5, Math.hypot(b.stopX - s.fx, b.stopY - s.fy) + 0.5);   // 壁の手前の縁まで
    const k = Math.min(1, part / full);
    s.dur = Math.max(0.05, s.dur * k);
    s.tx = b.stopX;
    s.ty = b.stopY;
    s.blockAt = { x: b.x, y: b.y };
  },

  shotLaunch(e, D, W) {
    const hero = this.exp.hero;
    const to = D.kind === 'beam' && e.shotTarget ? e.shotTarget : { x: hero.tx, y: hero.ty };
    const g = W?.grow ?? 0;
    const style = D.grow;
    // 育ち方：大きさ・当たる範囲
    const SM = this.shotStreakMods(e);   // 連続ヒット（2026-12-01）：大きく・遅く
    const size = (style === 'size' ? 1 + 0.5 * g : 1) * SM.sizeMul;
    const area = (D.area ?? 0) + (style === 'size' && g >= 1.2 ? 1 : 0) + (style === 'area' ? 1 + (g >= 1 ? 1 : 0) : 0) * (g >= 0.3 ? 1 : 0);
    const shot = (tx, ty, side = false) => {
      const dist = Math.max(1, Math.hypot(tx - e.tx, ty - e.ty));
      (this.exp.shots ??= []).push({ owner: e.id, sp: e.speciesId, fx: e.tx, fy: e.ty, tx, ty, t: 0, dur: dist / (D.speedTiles * (this.B.shots?.speedMul ?? 1) * SM.speedMul), power: (W?.power ?? 1) * (e.sniper && e.perch ? this.B.relief?.sniper?.powerMul ?? 1 : 1), grow: g, style, size, area, streakK: SM.k,
        heroFrom: { x: hero.tx, y: hero.ty }, aimSec: e.shotAimLen ?? 0, side });   // 自分から当たりにいったかを見るため（2026-12-13。shotSelfHit）
    };
    shot(to.x, to.y);
    // 数が増える（volley）：2 つ目からは、主人公のまわりのマスへ
    if (style === 'volley') {
      const n = Math.min(3, 1 + Math.floor(g / 0.6));
      const around = [];
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && this.exp.map.isWalkable(to.x + dx, to.y + dy)) around.push({ x: to.x + dx, y: to.y + dy });
      shuffle(around, Math.random);
      for (let i = 1; i < n && around[i - 1]; i++) shot(around[i - 1].x, around[i - 1].y, true);   // 予告の無い、まわりの弾（よけた先で当たっても「自分から」にしない）
    }
    // 2 連射（double）：もう一度、すぐに構える（よけた先を狙い直す）
    if (style === 'double' && g >= 0.6 && !e.shotSecond) {
      e.shotSecond = true;
      e.shotAim = 0.6;
      e.shotAimLen = 0.6;
      this.later(0.05, () => { e.shotTarget = { x: hero.tx, y: hero.ty }; });
      const b = this.body(e);
      const T = this.B.tile.size;
      this.later(0.3, () => { if (this.exp.units.includes(e)) this.fx({ type: 'telegraph', from: { x: b.x, y: this.head(e).y + 10 }, to: this.spot(hero.tx, hero.ty, 46), color: D.look.color, width: 4, alpha: 0.7, life: 0.4 }); });
    } else e.shotSecond = false;
    const BK = blownKissCfg(this.B, D);
    this.emit('anim', { unit: e, tag: BK ? 'skill_blowKiss' : 'attack_down' });   // 2026-12-29：投げキッスは、手を振り下ろす絵ではなく、投げキッス（無い子はチャーム）の絵で
    this.emit('se', { id: D.se.throw, tx: e.tx, ty: e.ty, gain: 0.85, ...(BK ? { pitch: kissPitch(BK, D.se.pitch, size) } : {}) });   // 2026-12-25：投げキッスは、子と大きさで高さを変える
    if (Math.random() < 0.35 && D.lines?.throw) this.speak(e, pick(D.lines.throw));
  },

  /**
   * 遠距離攻撃を持つ子の移動を、控えめに（2026-11-29。balance.shots.move）：
   *   射程の内側（となりより遠い）：inRangeHold の確率で、その場にとどまって撃つ／射程の外：outRangeHold の確率で、その番は歩かない
   *   拘束に加わりに来る動き（拘束中の番）には効かない。true：この番は歩かない（主人公のほうを向く）
   */
  shooterRest(e, dist) {
    const D = SHOTS[e?.speciesId];
    const M = this.B.shots?.move;
    if (!D || !M || dist <= 1 || this.bound) return false;
    const hold = (dist <= D.range ? M.inRangeHold : M.outRangeHold) * (D.hold ?? 1);   // hold：近づいてくる子は、小さい（2026-12-30。data/lagoonShots.js）
    if (Math.random() >= hold) return false;
    e.setDir?.(this.exp.hero.tx - e.tx, this.exp.hero.ty - e.ty);
    return true;
  },

  /** 外れた：ふわっと消える */
  //   calm：余韻のあいだに届いた（2026-11-30）：主人公の手前で、ほどけて消える
  shotMiss(s, { calm = false, held = false, blocked = false } = {}) {
    const D = shotDef(s.sp);
    const T = this.B.tile.size;
    if (!calm && !held) this.shotStreakMiss(this.exp.units.find((u) => u.id === s.owner) ?? null);   // 連続ヒットが切れる（2026-12-01）
    if (s.sp === 'statueKiss' && !blocked && this.save?.currentRun) this.save.currentRun.statueStay = 0;   // 像の投げキッスを、よけた（2026-12-06。堕ち度）
    if (!this.exp.map.isVisible(s.tx, s.ty)) return;
    if (blocked) {   // 障害物で、はじけて消える（さえぎった側へ、半マス寄せて）
      const bx = (s.tx + (s.blockAt.x - s.tx) * 0.5) * T + T / 2;
      const by = (s.ty + (s.blockAt.y - s.ty) * 0.5) * T + T / 2;
      const col = D?.look?.color ?? '#ff7ab8';
      this.fx({ type: 'burst', x: bx, y: by - 20, shapes: shapesOf(D, ['heartLine', 'dot']), colors: [col, '#ffffff'], count: 12, speed: [30, 90], size: [3, 6], life: 0.5 });
      this.fx({ type: 'ring', x: bx, y: by - 20, r: 26, color: col, width: 2, alpha: 0.6, life: 0.4 });
      this.fx({ type: 'callout', x: bx, y: by - 60, text: 'さえぎられた', color: '#e8d8ff', size: 13, life: 0.8 });
      this.emit('se', { id: 'bubblePop', tx: s.tx, ty: s.ty, gain: 0.6 });   // 2026-12-11
      return;
    }
    if (calm) {
      const hb = this.body(this.exp.hero);
      this.fx({ type: 'burst', x: hb.x, y: hb.y - 40, shapes: ['dot', 'heart'], colors: ['#cfe6ff', '#ffffff'], count: 8, speed: [10, 40], size: [2, 5], life: 0.9, gravity: -20 });
      this.fx({ type: 'ring', x: hb.x, y: hb.y - 30, r: 40, color: '#cfe6ff', width: 2, alpha: 0.6, life: 0.6 });
      this.emit('se', { id: 'afterglowCalm', gain: 0.45 });   // 2026-12-11：余韻で、ふわっと消える
      return;
    }
    this.fx({ type: 'burst', ...this.spot(s.tx, s.ty), shapes: shapesOf(D, ['heart', 'dot']), colors: [D?.look?.color ?? '#ff7ab8', '#ffffff'], count: 8, speed: [20, 60], size: [3, 6], life: 0.5 });
    const BK = s.side ? null : blownKissCfg(this.B, D);   // 2026-12-25：投げキッスをよけた音は、はっきり（まわりに散った弾は、小さいまま）
    if (!held) this.emit('se', { id: 'missWhoosh', tx: s.tx, ty: s.ty, gain: BK?.missGain ?? 0.4 });   // 2026-12-11：よけた（拘束中に届いたものは鳴らさない）
  },

  /** 当たりの音の場所：左右からは、その耳からだけ（2026-11-29）。ほかは、投げた子の方向から */
  shotHitAt(e) {
    const ear = this.shotEarOf(e);
    return ear ? { ear } : e ? { tx: e.tx, ty: e.ty } : {};
  },

  /** 当たりの音の大きさ：大きい弾ほど大きく。投げキッスの、小さすぎる音は持ち上げる（2026-12-25） */
  shotHitGain(D, s, id) {
    return (0.85 + 0.15 * (D.look.size ?? 1) * (s?.size ?? 1)) * (blownKissCfg(this.B, D)?.hitGain[id] ?? 1);
  },

  /** 当たった：我慢（果てない）・演出・向きの効果・5 回で回収 */
  shotHit(e, sp, s) {
    const D = shotDef(sp);
    if (!D) return;
    // 千年の狐の分身の狐火は、偽物（2026-12-01）：当たっても、ふわっと消える
    if (e && this.girlHook?.('fakeShot', e)) {
      const hb0 = this.body(this.exp.hero);
      this.fx({ type: 'burst', x: hb0.x, y: this.head(this.exp.hero).y + 4, shapes: ['dot', 'heartLine'], colors: ['#ffffff', D.look.color], count: 8, speed: [20, 60], size: [3, 5], life: 0.5 });
      this.fx({ type: 'callout', x: hb0.x, y: this.head(this.exp.hero).y - 40, text: '……偽物の狐火', color: '#d0a030', size: 14, life: 0.9 });
      return;
    }
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const col = D.look.color;
    const S = this.B.shots ?? {};
    const streakK = e ? Math.min(this.B.shots?.love?.streakMax ?? 3, 1 + (this.B.shots?.love?.streakMpPer ?? 0.35) * (e.shotStreak ?? 0)) : 1;   // 連続で当たるほど重い（2026-12-01）
    const self = this.shotSelfHit(s, D);   // 2026-12-13：自分から当たりにいった（'into'：当たる場所へ歩いた／'still'：予告を見ても動かなかった）
    if (s) s.self = self;   // 2026-12-14：あとの処理（肖像画のキス）が見る
    const selfMul = self ? (self === 'into' ? S.self?.intoMul : S.self?.stillMul) ?? 1 : 1;
    if (e || D.ownerless) this.gimmickDrain(e, D.mpRate * (s?.power ?? 1) * streakK * selfMul, D.attr, D.label, { noFinish: true, soft: true });
    if (s?.finish && e && this.mpSpent?.()) this.gimmickFinish(e, D.label);   // 罠・像の弾（2026-12-01）：我慢が尽きたら、その子のシーン
    const big = (D.look.size ?? 1) * (s?.size ?? 1);
    const src = s?.src ? (s.h0 != null ? this.spot(s.src.x, s.src.y, 0, s.fdy ?? 0, s.h0) : this.spot(s.src.x, s.src.y, 24)) : e ? { x: this.body(e).x, y: this.head(e).y + 8 } : null;   // 罠・像の弾は、撃った場所から
    if (src && (!D.look.art || D.look.art === 'gem')) this.fx({ type: 'beam', from: src, to: { x: hb.x, y: hy + 6 }, color: col, width: D.kind === 'beam' ? 12 : 5, life: D.kind === 'beam' ? 0.5 : 0.3 });
    this.fx({ type: 'burst', x: hb.x, y: hy + 4, shapes: shapesOf(D, D.kind === 'kiss' ? ['lips', 'heart'] : D.kind === 'breath' ? ['bubble', 'dot', 'heart'] : ['heart', 'heartLine', 'star']), colors: [col, '#ffffff', D.look.trail], count: Math.round(16 * big), speed: [50, 150 * big], size: [5, 10 * big], life: 0.8, gravity: -40, glow: true });
    this.fx({ type: 'ring', x: hb.x, y: hy + 4, r: 34 * big, color: col, width: 4, alpha: 0.9, life: 0.6 });
    if (D.kind === 'breath') this.fx({ type: 'wash', color: col, alpha: 0.18, mode: 'full', life: 1.0, inSec: 0.1 });
    if (D.kind === 'breath') this.fx({ type: 'breathFog', k: 0.9 });   // 吐息の曇り（2026-11-30）
    if (D.kind === 'breath' && src) this.emit('breathPuff', { from: src, n: 4 });   // 吐息のかたまりが、顔へ（2026-12-15）
    if (D.kind === 'beam') this.fx({ type: 'flash', color: col, alpha: 0.25 });
    if (big >= 2) this.fx({ type: 'shake', power: 1.2 });
    const BK = blownKissCfg(this.B, D);
    const hitId = s?.hitId ?? pick(D.se.hit);
    this.emit('se', { ...this.shotHitAt(e), id: hitId, gain: this.shotHitGain(D, s, hitId), params: hitPart(BK, hitId) });
    if (e && Math.random() < 0.3 && D.lines?.hit) this.later(0.3, () => { if (this.exp.units.includes(e)) this.speak(e, pick(D.lines.hit)); });
    const dir = this.shotDirFx(e, D.kind, { seId: D.se.hit[0], seGain: BK?.hitGain[D.se.hit[0]] ?? 1, seLead: echoLead(BK, D.se.hit[0]), color: col, scale: s?.size ?? 1, echo: s?.style === 'echo' ? 1 + (s.grow ?? 0) : 1, shapes: D.look.art ? shapesOf(D) : null });
    // 2026-11-29：正面・横から当たっても、ときどき、こぼれる（背後は、shotDirFx で必ず多く）
    if (e && dir && dir !== 'back' && !this.defeated && this.limitOn?.() && Math.random() < (S.hitSpillChance ?? 0) && this.spillOtherOk?.('ranged') !== false) {   // 2026-12-01：こぼれるのは、限界のあいだだけ
      this.spillFrom?.(e, S.hitSpill ?? 1, { noCallout: true, log: `${D.label}が当たって、経験値がこぼれた` });
    }
    if (D.heavy && e && !this.defeated) this.shotHeavyHit(e, D, big);   // 一発が重い弾（2026-12-01：秘書の投げキッス）
    this.bodyShotHit?.(e, s);
    if (sp === 'statueKiss') this.statueKissHit?.(e, s);
    if (sp === 'shrinkOrb') this.shrinkOrbHit?.(e, s);   // ちいさくなあれ（2026-12-02。combatMagic.js）   // 口づけの像（2026-12-02）：痕・寄ってくる子
    if (e) this.girlHook?.('shotHit', e, s);   // 女の子ごとのしくみ（2026-12-01：濡れ度）   // はち切れた留め具（2026-12-01。combatBigBody.js）：当たるとこぼれる
    if (sp !== 'bodyButton') { this.shotStreakHit(e, sp); this.shotLoveHit?.(e, sp); }
    if (sp !== 'bodyButton' && !this.defeated && !this.bound && !this.solo) {
      if (self) this.shotSelfShow(self);
      this.shotDensity((s?.power ?? 1) * streakK * (self ? S.density?.selfMul ?? 1 : 1));   // 2026-12-13：当たるたびに、経験値が濃くなる
      if (e) this.shotHeatAdd(e, self ? S.overload?.selfHeat ?? 1.5 : 1, D.label);   // 当たりすぎると、果てる（2026-12-14：弾の威力（魔性で ×1.5〜2）は掛けない）
    }   // 連続ヒット・恋わずらい（2026-12-01）   // 連続ヒット（2026-12-01。前は shotCount：1 ターンに 5 回で、みんなが動いた）
  },

  /**
   * 自分から当たりにいったか（2026-12-13。balance.shots.self）
   *   'into'：撃たれたときは当たらない場所にいたのに、落ちる場所へ歩いてきた／'still'：構えから着弾まで、ずっと棒立ち（ターンも進めず、同じマス）
   */
  shotSelfHit(s, D) {
    const hero = this.exp.hero;
    if (!s || !hero || !s.heroFrom || s.ownerless) return null;
    if (s.homed) return null;   // 追いかけてきた弾：歩いた先へ曲がってきた（自分からではない）
    const area = s.area ?? D?.area ?? 0;
    if (chebyshev(s.heroFrom.x, s.heroFrom.y, s.tx, s.ty) > area) return s.side ? null : 'into';
    const need = (s.aimSec ?? 0) + (s.dur ?? 0) - (this.B.shots?.self?.stillSlack ?? 0.2);
    if (need > 0.5 && (this.heroStill ?? 0) >= need) return 'still';
    return null;
  },

  /** 自分から当たりにいった：一言と、小さな「自分から負けた」 */
  shotSelfShow(kind) {
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const y = this.head(hero).y;
    this.fx({ type: 'callout', delay: 0.2, x: hb.x, y: y - 92, text: kind === 'into' ? '自分から、当たりにいった……♡' : 'よけもせずに、受けとめた……♡', color: '#ff4f9a', size: 17, life: 1.4, wobble: 0.05 });
    this.fx({ type: 'hearts', delay: 0.2, x: hb.x, y: y - 20, count: 5, size: 0.9 });
    this.emit('log', 'girlNote', { text: kind === 'into' ? '遠距離攻撃の落ちる場所へ、自分から歩いていった（我慢が大きく減る）' : '予告を見ても動かずに、遠距離攻撃を受けた（我慢が多めに減る）' });
    this.fallSting?.(this.B.shots?.self?.fall ?? 0.25, 'selfHit');
  },

  /** 遠距離攻撃で、経験値が濃くなる（balance.shots.density。我慢が多くても濃くなる） */
  shotDensity(mul = 1, quiet = false) {
    const G = this.B.shots?.density;
    if (!G?.gain || !this.addDensity) return 0;
    const gain = this.addDensity(G.gain * mul, { noMpCut: true });
    if (!quiet && gain > 0) this.densityPopup?.(gain, mul);
    return gain;
  },

  /**
   * 当たりすぎの熱（balance.shots.overload）：熱が climaxAt に届くと、最後に当てた子のシーン（見とれて果てる）
   *   2026-12-14：熱がたまるのは、限界のあいだだけ（限界に入るときは 0 から。combatLimit.enterLimit）。
   *     前は限界の外でもたまり、限界に入った直後の 1 発で果てていた
   */
  shotHeatAdd(e, n, label = '', { quiet = false } = {}) {
    const O = this.B.shots?.overload;
    if (!O?.climaxAt || !(n > 0)) return;
    if (O.limitOnly !== false && !this.limitOn?.()) return;
    const before = this.shotHeat ?? 0;
    this.shotHeat = Math.min(O.climaxAt, before + n);
    this.shotHeatAt = this.shotClock ?? 0;
    const k = this.shotHeat / O.climaxAt;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const y = this.head(hero).y;
    if (!quiet || Math.floor(before) !== Math.floor(this.shotHeat)) this.fx({ type: 'callout', delay: 0.35, x: hb.x + 58, y: y - 30, text: `被弾 ♡${Math.floor(this.shotHeat)}/${O.climaxAt}`, color: k >= (O.warnAt ?? 0.6) ? '#ff2d86' : '#ffb0d6', size: 13 + Math.round(5 * k), life: 1.0, rise: 10 });
    if (before / O.climaxAt < (O.warnAt ?? 0.6) && k >= (O.warnAt ?? 0.6) && k < 1) {
      this.fx({ type: 'callout', delay: 0.5, x: hb.x, y: y - 128, text: '当たりすぎて……もう、あぶない……♡', color: '#ff2d86', size: 19, life: 1.8, wobble: 0.06 });
      this.fx({ type: 'wash', color: '#ff5fa8', alpha: 0.14, mode: 'edge', life: 1.2, inSec: 0.1 });
      this.emit('se', { id: 'heartPop', gain: 0.7 });
    }
    if (this.shotHeat >= O.climaxAt) this.shotOverload(e, label);
  },

  /** 熱が冷める：最後に当たってから holdSec 秒たつと、decaySec 秒に 1 ずつ */
  shotHeatDecay(dt) {
    const O = this.B.shots?.overload;
    if (!(this.shotHeat > 0) || !O) return;
    if ((this.shotClock ?? 0) - (this.shotHeatAt ?? 0) < (O.holdSec ?? 0)) return;
    this.shotHeat = Math.max(0, this.shotHeat - dt / Math.max(0.1, O.decaySec ?? 5));
  },

  /** 当たりすぎて、果てる（限界の決まりの外。その子が、見とれさせて果てさせる） */
  shotOverload(e, label = '') {
    if (!e || !this.exp.units.includes(e) || this.bound || this.solo || this.defeated || this.choice || this.climax?.isClimax?.()) return false;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const y = this.head(hero).y;
    this.shotHeat = 0;
    this.fx({ type: 'callout', x: hb.x, y: y - 140, text: '当たりすぎて……もう、我慢できない……♡', color: '#ff2d86', size: 24, life: 2.2, wobble: 0.08 });
    this.fx({ type: 'wash', color: '#ff5fa8', alpha: 0.3, mode: 'full', life: 1.2, inSec: 0.1 });
    this.fx({ type: 'burst', x: hb.x, y: y + 4, shapes: ['heart', 'heartLine'], colors: ['#ff2d86', '#ffd6ec', '#ffffff'], count: 30, speed: [60, 180], size: [5, 11], life: 1.0, gravity: -40, glow: true });
    this.emit('se', { id: 'heartPop', gain: 1.0 });
    this.emit('log', 'girlNote', { text: `遠距離攻撃に当たりすぎて、${e.name}の${label || '攻撃'}だけで果てた` });
    this.later(0.7, () => {
      if (!this.exp.units.includes(e) || this.bound || this.solo || this.defeated) return;
      const prev = this.begging;
      this.begging = true;   // 限界の決まりの外（当たりすぎて果てる）
      try { this.startSoloScene([e], { skillName: label || null, kind: 'gaze' }); } finally { this.begging = prev; }
    });
    return true;
  },

  /** 主人公の棒立ちの秒（2026-12-13）：同じマスにいて、ターンも進めていないあいだ増える。技を受けているあいだは 0 に戻る */
  heroStillTrack(dt, paused) {
    const h = this.exp?.hero;
    const at = this.heroStillAt;
    const turn = this.exp?.turnCount ?? 0;
    if (paused || !h || !at || at.x !== h.tx || at.y !== h.ty || at.turn !== turn) {
      this.heroStillAt = h ? { x: h.tx, y: h.ty, turn } : null;
      this.heroStill = 0;
      return;
    }
    this.heroStill = (this.heroStill ?? 0) + dt;
  },

  /** 一発が重い弾（D.heavy）：重い音・遅れて広がる輪・唇の印・よろける・一時状態 */
  shotHeavyHit(e, D, big = 1) {
    const H = D.heavy;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const col = D.look.color;
    if (D.se.heavy) this.emit('se', { tx: hero.tx, ty: hero.ty, id: D.se.heavy, gain: 1.0 });
    this.emit('anim', { unit: hero, tag: 'hit' });
    this.fx({ type: 'glyph', x: hb.x, y: hy + 6, style: 'heart', mark: 'lips', color: col, sub: '#ffd6ec', r: 30 * big, life: 1.1, spin: 0 });
    for (let i = 0; i < (H.rings ?? 3); i++) this.fx({ type: 'ring', delay: 0.12 + 0.14 * i, x: hb.x, y: hb.y - 20, r: 60 + 34 * i, squash: 0.5, color: i % 2 ? '#ffffff' : col, width: 6 - i, alpha: 0.85 - 0.2 * i, life: 0.5 });
    this.fx({ type: 'burst', delay: 0.1, x: hb.x, y: hb.y + 20, shapes: ['heart', 'dot'], colors: [col, '#ffd6ec'], count: 14, speed: [60, 160], size: [4, 8], life: 0.6, gravity: 300 });
    this.fx({ type: 'callout', delay: 0.15, x: hb.x + 64, y: hb.y + 6, text: 'ずしっ……♡', color: col, size: 20, life: 1.0, rise: 4 });   // 足もと（ほかの札と重ならない）
    if (H.status) this.handleEvents?.(this.conditions.addStatus(H.status, H.turns ?? 1), e, null);
  },

  /**
   * 当たった向きごとの演出（2026-11-29。札の表示のかわり）。文字は出さず、画面の見え方で、どこから当たったかを伝える
   *   正面：画面全体に桃色の光と集中線、顔いっぱいのハートと唇の輪（キスマークは shotDirFx）
   *   背後：画面の下から紫の気配・背中側から噴き出す粒・ぞくっと震える輪・揺れ・主人公がびくっ
   *   左右：その側の画面のふちだけ桃色に染まる・その耳の位置に唇の粒と、耳に残る音に合わせて広がる輪・その側にキスマーク
   */
  shotDirShow(e, dir, { color = '#ff4f7a', scale = 1, echo = 1, times = 3, shapes = null } = {}) {
    const hero = this.exp.hero;
    if (!hero || !dir) return;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const k = Math.min(1.6, scale);
    if (dir === 'front') {
      this.fx({ type: 'flash', color, alpha: 0.22 + 0.08 * k, life: 0.3 });
      this.fx({ type: 'speedLines', color: '#ffd6ec', count: 40, alpha: 0.5, life: 0.4 });
      this.fx({ type: 'wash', color, alpha: 0.14 + 0.05 * k, mode: 'full', life: 0.7, inSec: 0.03 });
      this.fx({ type: 'ring', x: hb.x, y: hy + 2, r: 90 * k, color, width: 7, alpha: 0.9, life: 0.45 });
      this.fx({ type: 'ring', delay: 0.08, x: hb.x, y: hy + 2, r: 150 * k, color: '#ffffff', width: 3, alpha: 0.6, life: 0.5 });
      this.fx({ type: 'burst', x: hb.x, y: hy + 2, shapes: shapes ?? ['lips', 'heart'], colors: [color, '#ffffff', '#ffd6ec'], count: Math.round(22 * k), speed: [120, 260], size: [7, 14], life: 0.7, gravity: 0, glow: true });
      this.fx({ type: 'shake', power: 0.7 });
    } else if (dir === 'back') {
      const d = hero.dir ?? { dx: 0, dy: 1 };
      const bx = hb.x - (d.dx || 0) * 34;
      const by = hb.y - 20 - (d.dy || 0) * 24;
      this.fx({ type: 'wash', color: '#8a3dff', alpha: 0.3, mode: 'bottom', life: 1.0, inSec: 0.04 });
      this.fx({ type: 'wash', color, alpha: 0.12, mode: 'edge', life: 0.8, inSec: 0.05 });
      this.fx({ type: 'burst', x: bx, y: by, shapes: ['heart', 'dot', 'bubble'], colors: [color, '#c070ff', '#ffffff'], count: Math.round(20 * k), speed: [90, 220], size: [4, 10], life: 0.75, gravity: 260, glow: true });
      for (let i = 0; i < 3; i++) this.fx({ type: 'ring', delay: 0.06 * i, x: hb.x, y: hb.y - 18, r: 40 + 22 * i, squash: 0.7, color: i % 2 ? '#c070ff' : color, width: 3, alpha: 0.8 - 0.2 * i, life: 0.35 });   // ぞくっ
      this.fx({ type: 'shake', power: 1.1 });
      this.emit('anim', { unit: hero, tag: 'hit' });
    } else {
      const ear = this.shotEarOf(e) ?? (dir === 'right' ? 'R' : 'L');
      const sx = ear === 'R' ? 1 : -1;
      const ex = hb.x + sx * 22;
      const ey = hy + 6;
      this.fx({ type: 'wash', color, alpha: 0.34, mode: ear === 'R' ? 'right' : 'left', life: 1.1, inSec: 0.03 });
      this.fx({ type: 'burst', x: ex, y: ey, shapes: shapes ?? ['lips', 'heart'], colors: [color, '#ffd6ec', '#ffffff'], count: Math.round(14 * k), speed: [40, 140], size: [5, 10], life: 0.7, gravity: -20, glow: true });
      for (let i = 0; i < times; i++) this.fx({ type: 'ring', delay: 0.35 + 0.38 * i, x: ex, y: ey, r: 26 + 10 * i * Math.min(1.5, echo), color, width: 3, alpha: 0.8 / (1 + 0.5 * i), life: 0.45 });   // 耳に残る音に合わせて
      if (!shapes) this.emit('earKissMark', { side: ear });   // その側の画面に、キスマーク
      this.fx({ type: 'shake', power: 0.5 });
    }
  },

    /** 左右から当たった：音を鳴らす耳（'L'・'R'。画面に見えている側。真上・真下なら、主人公の向きの左右）。前後なら null */
  shotEarOf(e) {
    const dir = this.shotDir(e);
    if (dir !== 'left' && dir !== 'right') return null;
    const hero = this.exp.hero;
    const sx = e && e.tx !== hero.tx ? Math.sign(e.tx - hero.tx) : dir === 'right' ? 1 : -1;
    return sx > 0 ? 'R' : 'L';
  },

  /**
   * 当たった向き：主人公の向きに対して、投げた子がどこにいるか（front・back・left・right）。e が無ければ null
   */
  shotDir(e) {
    const hero = this.exp.hero;
    if (!e || !hero) return null;
    const vx = e.tx - hero.tx;
    const vy = e.ty - hero.ty;
    const len = Math.hypot(vx, vy) || 1;
    const d = hero.dir ?? { dx: 0, dy: 1 };
    const dl = Math.hypot(d.dx, d.dy) || 1;
    const dot = (vx * d.dx + vy * d.dy) / (len * dl);
    if (dot > 0.5) return 'front';
    if (dot < -0.5) return 'back';
    return d.dx * vy - d.dy * vx > 0 ? 'right' : 'left';
  },

  /** 向きの効果（リアルタイムの遠距離攻撃・投げキッスのバニー） */
  //   shapes：小物を投げる子の弾（水の都）の、はじける粒。唇の印（画面・耳）は出さず、耳に残る音も 1 回だけ
  shotDirFx(e, kind, { seId = 'kissLayer', seGain = 1, seLead = 0, color = '#ff4f7a', scale = 1, echo = 1, shapes = null } = {}) {
    const S = this.B.shots ?? {};
    const dir = this.shotDir(e);
    if (!dir) return dir;
    let times = 0;
    if (dir === 'front') {
      // 正面：画面に、大きなキスマーク
      if (!shapes) this.emit('screenKissMark', { n: scale >= 1.5 ? 2 : 1, scale: (S.frontMarkScale ?? 1.8) * scale });   // 育って大きい唇は、さらに大きく・多く
    } else if (dir === 'back') {
      // 背後：まき散らしが多い
      if (this.limitOn?.() && this.spillOtherOk?.('ranged') !== false) this.spillFrom?.(e, S.backSpill ?? 2, { noCallout: true, log: `背後から${kind === 'beam' ? '撃たれて' : '当たって'}、経験値がこぼれた` });
    } else {
      // 左右：耳に弱い・音がその耳に残る（残響）
      this.gainWeakness('ear', (S.sideEarPct ?? 2) * echo, { delay: 0.6 });
      const ear = this.shotEarOf(e);   // 見えている側の耳から・その耳だけ（2026-11-29）
      times = shapes ? 1 : 3 + Math.round(2 * (echo - 1));   // 耳に残る（echo：悪魔の投げキッスは、もっと長く）
      for (let i = 0; i < times; i++) this.emit('se', { id: seId === 'kissLayer' ? 'lipSmack' : seId, ear, delay: 0.35 + 0.38 * i - seLead, gain: (0.55 * seGain) / (1 + i * 0.7) });
    }
    this.shotDirShow(e, dir, { color, scale, echo, times, shapes });   // 向きごとの演出（2026-11-29）
    this.shotCross(e, dir, kind);   // 挟み撃ち（2026-11-29）
    return dir;
  },

  // ---------------- 連続ヒット（2026-12-01） ----------------
  /** 連続の数による、次の弾の変わり方：k（0〜maxK）・溜めの倍率・大きさの倍率・速さの倍率 */
  shotStreakMods(e) {
    const S = this.B.shots?.streak ?? {};
    const k = Math.min(S.maxK ?? 4, e?.shotStreak ?? 0);
    return { k, aimMul: 1 + (S.aimPer ?? 0) * k, sizeMul: 1 + (S.sizePer ?? 0) * k, speedMul: 1 / (1 + (S.slowPer ?? 0) * k) };
  },

  /** 連続で当てている子が、ゆっくり大きく溜める：「どうせ、よけないでしょ？」 */
  shotStreakTaunt(e, D, SM, aim) {
    const b = this.body(e);
    const col = D?.look?.color ?? '#ff7ab8';
    this.fx({ type: 'swirl', x: b.x, y: this.head(e).y + 8, shapes: ['heart', 'dot'], colors: [col, '#ffffff'], count: 8 + 4 * SM.k, r0: 40 + 12 * SM.k, r1: 6, turns: 1, life: aim, size: [4, 6 + 2 * SM.k], glow: true });
    this.fx({ type: 'callout', se: ['chargeRise', 0.5], x: b.x, y: this.head(e).y - 40, text: `連続 ${SM.k}♡ ……溜めている`, color: col, size: 14 + 2 * SM.k, life: aim + 0.3, rise: 6 });
    if (Math.random() < 0.5) this.speak(e, pick(D?.lines?.taunt ?? STREAK_TAUNT));
  },

  /** 当たった：その子の連続が 1 つ増える。その子ごとの回数に届くと、その子だけの行動 */
  shotStreakHit(e, sp) {
    if (!e || !this.exp.units.includes(e)) return 0;
    const need = streakOf(sp)?.need ?? this.B.shots?.streak?.need ?? 4;
    e.shotStreak = (e.shotStreak ?? 0) + 1;
    const n = e.shotStreak;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    if (n >= 2) this.fx({ type: 'callout', delay: 0.15, x: hb.x - 60, y: this.head(hero).y - 64, text: `${n} 連続♡（${need} で……）`, color: SHOTS[sp]?.look?.color ?? '#ff7ab8', size: 14 + 2 * Math.min(4, n), life: 1.1, rise: 8 });
    if (n % need === 0) this.shotStreakAct(e, sp);   // 2026-12-01：規定の回数ごとに、毎回（連続は数え直さない。重さは積み上がる）
    return n;
  },

/**
   * 恋わずらい（2026-12-01。数値は balance.shots.love）：その子の弾に当たるたび +1。よけても消えない（その階のあいだ。e.shotLove）。
   *   その子のどの技でも吸われやすい（drainPer × 恋わずらい。max まで：shotLoveMul）。2 連続目からは、こぼれやすい（spillPer × (連続 - 1)。spillMax まで）
   *   gazeAt で見とれ・weakAt でその部位に弱く（weakPct。ずっと残る）・captureAt で「とりこ」（その子のもとへ引き寄せられて、捕まる）
   */
  shotLoveHit(e, sp) {
    const L = this.B.shots?.love;
    if (!L || !e || !this.exp.units.includes(e) || this.defeated) return;
    e.shotLove = (e.shotLove ?? 0) + 1;
    const n = e.shotLove;
    const D = SHOTS[sp] ?? {};
    const col = D.look?.color ?? this.theme(e).main;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.fx({ type: 'callout', delay: 0.3, x: hb.x + 60, y: this.head(hero).y - 40, text: `恋わずらい ${'♥'.repeat(Math.min(5, n))}${n > 5 ? `×${n}` : ''}（吸われやすさ +${Math.round((this.shotLoveMul(e) - 1) * 100)}%）`, color: col, size: 13, life: 1.1, rise: 8 });
    // 連続で当たるほど、こぼれやすい
    const streak = e.shotStreak ?? 0;
    if (streak >= 2 && Math.random() < Math.min(L.spillMax ?? 0.8, (L.spillPer ?? 0.2) * (streak - 1)) && this.spillOtherOk?.('ranged') !== false) {   // 2026-12-06：遠くからの弾のこぼれは、少なめに（spill.other.ranged）
      this.spillFrom?.(e, 1, { near: true, noCallout: true, label: '続けて当たって、こぼれた', log: `${e.name}の弾に続けて当たって、経験値がこぼれた（${streak} 連続）` });
    }
    const status = (id, turns) => this.handleEvents(this.conditions.addStatus(id, turns), e, null);
    const own = (i, lines) => (D.lines?.love?.[i] ? [D.lines.love[i]] : lines);   // 水の都の子は、その子の声で（2026-12-30）
    if (n === (L.gazeAt ?? 3)) {
      status('gazeLocked', 2);
      this.emit('log', 'girlNote', { text: `${e.name}への恋わずらいが、つのってきた……（見とれ。${e.name}のどの技でも、吸われやすい）` });
      this.later(0.4, () => { if (this.exp.units.includes(e)) this.speak(e, pick(own(0, ['ねえ、よけないの？ ……わたしの、好きになってきた？', 'ふふ、目で追ってるの、ばれてるよ♡', '飛んでくるの、待ってる顔してるよ？', 'よけたら損って、思いはじめてるでしょ', 'わたしのだけ、ちゃんと受けとめてくれるんだね']))); });
    }
    if (n === (L.weakAt ?? 6)) {
      const wid = ATTR_WEAKNESS[D.attr];
      if (wid) this.gainWeakness?.(wid, L.weakPct ?? 2, { delay: 0.6 });
      this.emit('log', 'girlNote', { text: `${e.name}への恋わずらいが、体に刻まれた（ずっと残る）` });
      this.later(0.4, () => { if (this.exp.units.includes(e)) this.speak(e, pick(own(1, ['もう、わたしの弾じゃないと、だめでしょ？', 'こんなに当たってくれるなんて……刻んであげる♡', 'この感じ、からだが覚えちゃったね。もう消えないよ', 'ほかの子のじゃ、物足りなくなっちゃうかもね', 'よけなかったぶん、ちゃんと残しておいてあげる']))); });
    }
    if (n >= (L.captureAt ?? 10) && !e.shotCaptured && !this.bound && !this.solo && !(this.escapeInvulnTurns > 0) && !e.bindImmune) {
      e.shotCaptured = true;   // その階で 1 回
      this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 120, text: `とりこ……${e.name}のもとへ、引き寄せられる`, color: col, size: 22, life: 2.2, wobble: 0.06 });
      this.emit('log', 'girlNote', { text: `${e.name}の弾に当たり続けて「とりこ」……そのもとへ引き寄せられて、捕まった` });
      this.pullHeroToward?.(e, 99);
      const bind = ENEMIES_BY_ID[e.speciesId]?.bindSkills?.[0];
      this.later(0.6, () => {
        if (this.bound || this.defeated || !this.exp.units.includes(e) || !bind) return;
        if (Math.max(Math.abs(e.tx - hero.tx), Math.abs(e.ty - hero.ty)) <= 1) this.startBound(e, bind, true, { answer: 'accept', drainMul: L.captureDrainMul ?? 1.3 });
      });
      this.later(0.4, () => { if (this.exp.units.includes(e)) this.speak(e, pick(own(2, ['やっと、来てくれた♡ ……ずっと、わたしの弾を待ってたんだよね', 'つかまえた♡ よけなかったの、あなただよ？', '遠くから眺めるの、もうおしまい。ここからは近くでね', '自分の足で来たみたいな顔してる……かわいい', '何回も当たってくれたもんね。ごほうび、あげる']))); });
    }
  },

  /** 恋わずらいのぶん、その子のどの技でも吸われやすい（combatEnemy の mpMul・拘束から） */
  shotLoveMul(e) {
    const L = this.B.shots?.love;
    return L && e?.shotLove ? 1 + Math.min(L.max ?? 0.9, (L.drainPer ?? 0.06) * e.shotLove) : 1;
  },

  /** 外れた（よけられた）：連続が切れる（恋わずらいは残る） */
  shotStreakMiss(e) {
    if (!e) return;
    if ((e.shotStreak ?? 0) >= 2 && this.exp.units.includes(e) && Math.random() < 0.6) this.speak(e, pick(SHOTS[e.speciesId]?.lines?.miss ?? STREAK_BROKE));
    e.shotStreak = 0;
  },

  /** 連続ヒットの行動：当てた子だけが、その子ならではのことをする（SHOTS の streak.act） */
  shotStreakAct(e, sp) {
    const D = SHOTS[sp] ?? {};
    const st = streakOf(sp) ?? { act: 'kissStorm', label: '連続ヒット', need: this.B.shots?.streak?.need ?? 4 };
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const th = this.theme(e);
    const b = this.body(e);
    const col = D.look?.color ?? th.main;
    this.fx({ type: 'callout', x: b.x, y: this.head(e).y - 60, text: `${st.label}♡`, color: col, size: 22, life: 1.8, wobble: 0.08 });
    this.fx({ type: 'wash', color: col, alpha: 0.22, mode: 'edge', life: 1.0, inSec: 0.05 });
    this.emit('se', { id: 'heartPop', tx: e.tx, ty: e.ty, gain: 1 });
    this.emit('log', 'girlNote', { text: `${e.name}の遠距離攻撃が ${st.need} 回つづけて当たった……「${st.label}」` });
    const status = (id, turns) => this.handleEvents(this.conditions.addStatus(id, turns), e, null);
    switch (st.act) {
      case 'snatch': {   // 飛びついてスリ：主人公の隣へ跳んで、こぼさせる（スキルかノードも）
        const p = this.exp.freeNear?.(hero.tx, hero.ty);
        if (p && Math.max(Math.abs(p.x - hero.tx), Math.abs(p.y - hero.ty)) <= 1 && reachOk(this.exp.map, p.x, p.y, hero.tx, hero.ty)) {   // 2026-12-12：高台の上と下には跳ばない
          const x0 = e.tx, y0 = e.ty;
          e.moveTo(p.x, p.y);
          this.girlLeap(e, x0, y0, { sec: 0.4 });   // 飛びついてくる（2026-12-28）
          e.setDir?.(hero.tx - e.tx, hero.ty - e.ty);
        }
        if (this.spillOtherOk?.('ranged') !== false) this.spillFrom?.(e, 2, { piece: true, label: '飛びつかれて、こぼれた……', log: `${e.name}に飛びつかれて、こぼれた` });
        this.speak(e, st.line ?? 'いただき♡ ……よけないんだもん');
        break;
      }
      case 'fog':   // 吐息の霧：画面が曇り、見とれる。甘い匂いの霧が残る
        this.fx({ type: 'breathFog', k: 1 });
        this.later(0.6, () => this.fx({ type: 'breathFog', k: 1 }));
        status('gazeLocked', 2);
        this.placeTerrain?.(e, { terrain: 'scent', label: st.line ? st.label : '桃色の霧' });
        this.speak(e, st.line ?? 'ふぅ～……♡ もう、霧の中だね');
        break;
      case 'fullBurst':   // 全力のビーム：見とれ・胸に弱い・大きく吸う
        this.fx({ type: 'flash', color: col, alpha: 0.4 });
        this.fx({ type: 'beam', from: { x: b.x, y: this.head(e).y + 8 }, to: { x: hb.x, y: this.head(hero).y + 6 }, color: col, width: 22, life: 0.8 });
        status('gazeLocked', 2);
        this.gainWeakness(D.attr ?? 'bust', 1);
        this.gimmickDrain(e, (D.mpRate ?? 0.05) * 2, D.attr ?? 'bust', st.line ? st.label : '全力のビーム', { noFinish: true, soft: true });
        this.speak(e, st.line ?? '全力、いっくよー♡ ……目、そらさないでね');
        break;
      case 'pull':   // 両想いの引き寄せ：主人公を、その子のほうへ引き寄せる（女の子が動かす）
        this.pullHeroToward?.(e, 2);
        status('charmed', 1);
        this.speak(e, st.line ?? 'こっち来て？ ……両想いだもんね♡');
        break;
      case 'own':   // その子だけの行動（2026-12-30。battle/girls/lagoon/shots.js の shotStreak）
        this.girlHook?.('shotStreak', e);
        if (st.line) this.speak(e, st.line);
        break;
      case 'kissStorm':   // キスの嵐：画面がキスマークだらけ・唇に弱い・吸う
        this.emit('screenKissMark', { n: 4, scale: 1.3 });
        this.gainWeakness('mouth', 1);
        this.gimmickDrain(e, (D.mpRate ?? 0.03) * 2, D.attr ?? 'mouth', 'キスの嵐', { noFinish: true, soft: true });
        this.speak(e, 'ちゅっ、ちゅっ、ちゅー♡ ……ぜんぶ当たっちゃったね');
        break;
      case 'callTwin': {   // 妹を呼ぶ：双子のもう片方と、そろって 2 歩ずつ迫る
        const twin = this.exp.units.find((u) => u !== e && u.kind === 'enemy' && u.hp > 0 && u.speciesId === 'twinDevil');
        for (const u of [e, twin].filter(Boolean)) for (let i = 0; i < 2; i++) { if (this.exp.stepTowardUnit?.(u, hero)) { u.fromX = u.tx; u.fromY = u.ty; } }
        this.speak(e, '妹ちゃん、こっち♡ ……二人で、ね');
        break;
      }
      case 'earWhisper':   // 耳元のいじわる：耳に弱い・スキルの封印
        this.gainWeakness('ear', 2);
        this.sealHero?.({ turns: 1, by: e, label: `${e.name}のいじわる`, color: col });
        this.speak(e, 'ねえ、ずっと当たってるよ？ ……ばーか♡');
        break;
      case 'lipsRain':   // 唇の雨：吸われやすい・画面のキスマーク・こぼれる
        this.emit('screenKissMark', { n: 5, scale: 1.4 });
        status('weakExposed', 2);
        if (this.spillOtherOk?.('ranged') !== false) this.spillFrom?.(e, 2, { label: '唇の雨で、こぼれた', log: `${e.name}の唇の雨で、こぼれた` });
        this.speak(e, 'ぜんぶ、受け止めてくれたね♡ ……ごほうびの、唇の雨');
        break;
      default: break;
    }
    this.exp.refresh?.();
  }

};
