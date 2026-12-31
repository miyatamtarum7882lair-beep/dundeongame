// File: src/battle/combatIntents.js
// Combat のメソッド群：見て判断できる、新しい行動予告（数値は balance.js の intentPlus）。
//   位置で避ける：①突進の通り道（床に矢印。線から外れれば空振り）②範囲技の届くマス（床を塗る。外へ出れば外れる）
//                ③挟み撃ち（二人が左右・前後から挟むマス。間を抜ければ外れる）。挟み撃ちの効き目は、ここだけ（2026-12-01 にまとめた）
//                  挟み撃ちの相方（data/girlCombos.js で ai か syn が pincer の組・data/lineages.js の WEB_LINKS の pair）は、
//                  戦い方に関係なく、pairChance で狙う。決まると、その拘束は pairDrainMul 倍で吸う
//   割り込める  ：④溜めの大技（2 ターン溜めて大技。溜めの間に叩けば崩れる）⑤仲間を呼ぶ ⑥身じたく（どちらも、その番に叩けば止まる）
//   狙いが分かる：⑦ポーチを狙っている ⑧逃げようとしている（逃げきると回復）⑨かばう（弱った仲間への攻撃を、代わりに受ける）
import { chebyshev } from '../dungeon/gridMath.js';
import { evOutsider } from './girls/girlEvent.js';
import { climbOk, reachOk } from '../dungeon/levels.js';
import { earLickDamaged } from './girls/stage4/earLick.js';
import { slimeSleeveDamaged } from './girls/slimeSleeve.js';
import { SKILL_DEFS } from '../data/skills.js';
import { isIndirect } from '../data/indirectSkills.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { styleIdOf } from './enemyStyle.js';
import { combosWith } from '../data/girlCombos.js';
import { WEB_LINKS } from '../data/lineages.js';

/** 挟み撃ちの相方か（組の動き方・組の相乗効果・連携の二人） */
export function pincerMates(a, b) {
  if (!a?.speciesId || !b?.speciesId || a.speciesId === b.speciesId) return false;
  if (WEB_LINKS.some((l) => l.kind === 'pair' && ((l.a === a.speciesId && l.b === b.speciesId) || (l.b === a.speciesId && l.a === b.speciesId)))) return true;
  return combosWith(a.speciesId).some((E) => E.members.length === 2 && E.members.includes(b.speciesId) && (E.ai === 'pincer' || E.ai === 'surround' || E.syn?.includes('pincer')));
}
import { pick as pickOne } from '../core/util.js';
import { DOMAIN_INTENTS } from './combatDomainMulti.js';
import { TILE, DECO } from '../dungeon/tiles.js';

const sign = Math.sign;
// 予告した行動のひとこと（どの子が言ってもよい形）
const CHARGE_LINES = ['ふふ……ちょっと、待っててね。とっておき、溜めてるから♡', 'いまのうちに逃げる？ ……それとも、待っててくれる？', 'すごいの、いくからね。……じっとしてて♡', '溜めてるあいだに叩かれたら、困っちゃうな……叩けないよね？'];
const CALL_LINES = ['みんなー、こっちこっち♡ いいの、見つけたよ！', 'ねえみんな、ここにいるよー♡', 'ひとりじゃもったいない♡ ……みんな、おいで！'];
const PRIMP_LINES = ['じゃーん♡ ……ねえ、さっきより可愛いでしょ？', 'ほら、塗りなおしたの。……見とれてもいいよ？', 'これで、ばっちり♡ ……どこ見てるか、わかってるよ'];
const FLEE_LINES = ['や、やだ……来ないで……！', 'きゃっ、こ、こわい……！', 'ま、待って……いまは、だめ……！'];
const COVER_LINES = ['この子には、指一本……触れさせないんだから', 'その子をいじめるなら、先にわたしが相手だよ', 'だめ、この子はわたしが守るの'];

/** (x0,y0) から (x1,y1) へのマス（両端を含む） */
function lineTiles(x0, y0, x1, y1) {
  const out = [];
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  let x = x0;
  let y = y0;
  for (let i = 0; i < 64; i++) {
    out.push({ x, y });
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x += sx; }
    if (e2 <= dx) { err += dx; y += sy; }
  }
  return out;
}

/**
 * 範囲技の届くマス。shape：line（まっすぐ）・cone（扇）・blast（主人公のいたマスに、十字）
 *   どれも、1 歩動けば外へ出られる形にする（十字は斜めに、扇は横に）
 */
export function areaTiles(shape, ex, ey, hx, hy) {
  const d = { x: sign(hx - ex), y: sign(hy - ey) };
  const tiles = [];
  if (shape.shape === 'blast') {
    tiles.push({ x: hx, y: hy });
    for (let k = 1; k <= shape.r; k++) for (const [x, y] of [[k, 0], [-k, 0], [0, k], [0, -k]]) tiles.push({ x: hx + x, y: hy + y });
    return tiles;
  }
  // 範囲技（技の定義の area）
  if (shape.shape === 'ring') {
    // 自分のまわり r マス（外へ出れば外れる）
    for (let y = -shape.r; y <= shape.r; y++) for (let x = -shape.r; x <= shape.r; x++) if (x || y) tiles.push({ x: ex + x, y: ey + y });
    return tiles;
  }
  if (shape.shape === 'scatter') {
    // 主人公のいるマスと、まわり r マスのうち n マスに降る（降らないマスへ逃げる）
    tiles.push({ x: hx, y: hy });
    const cand = [];
    for (let y = -shape.r; y <= shape.r; y++) for (let x = -shape.r; x <= shape.r; x++) if (x || y) cand.push({ x: hx + x, y: hy + y });
    while (tiles.length < shape.n && cand.length) tiles.push(cand.splice(Math.floor(Math.random() * cand.length), 1)[0]);
    return tiles;
  }
  if (shape.shape === 'checker') {
    // 市松模様：主人公のいるマスと同じ色のマスすべて（縦か横に 1 歩で外れる）
    const par = (hx + hy) & 1;
    for (let y = -shape.r; y <= shape.r; y++) for (let x = -shape.r; x <= shape.r; x++) if (((hx + x + hy + y) & 1) === par) tiles.push({ x: hx + x, y: hy + y });
    return tiles;
  }
  if (shape.shape === 'column') {
    // 縦か横の一列（その子から見て、主人公の向こうまで）。横へずれれば外れる
    const vertical = Math.abs(hy - ey) >= Math.abs(hx - ex);
    for (let k = -shape.len; k <= shape.len; k++) tiles.push(vertical ? { x: hx, y: hy + k } : { x: hx + k, y: hy });
    return tiles;
  }
  if (shape.shape === 'line') {
    const far = { x: ex + (hx - ex) * 8, y: ey + (hy - ey) * 8 };
    return lineTiles(ex, ey, far.x, far.y).slice(1).filter((t) => chebyshev(t.x, t.y, ex, ey) <= shape.len);
  }
  // cone：向きに沿って、ゆっくり広がる細い扇（k マス先の横幅は 1 + 2 × floor((k-1)/2)）
  const diag = d.x && d.y;
  for (let k = 1; k <= shape.len; k++) {
    const half = Math.floor((k - 1) / 2);
    if (!diag) {
      const px = -d.y;
      const py = d.x;
      for (let s = -half; s <= half; s++) tiles.push({ x: ex + d.x * k + px * s, y: ey + d.y * k + py * s });
    } else {
      tiles.push({ x: ex + d.x * k, y: ey + d.y * k });
      for (let s = 1; s <= half; s++) tiles.push({ x: ex + d.x * k - d.x * s, y: ey + d.y * k }, { x: ex + d.x * k, y: ey + d.y * k - d.y * s });
    }
  }
  return tiles;
}

const has = (tiles, x, y) => tiles.some((t) => t.x === x && t.y === y);

/**
 * 大娼館：鏡張りの壁で、まっすぐ・扇の技が跳ね返る（2 回まで）。ふつうの壁では止まる
 *   walk(x, y)：通れるマスか／mirror(x, y)：鏡張りの壁か
 */
export function reflectArea(shape, ex, ey, hx, hy, walk, mirror) {
  const ray = (tx, ty, len) => {
    const pts = lineTiles(ex, ey, ex + (tx - ex) * 8, ey + (ty - ey) * 8).slice(1);
    const out = [];
    let px = ex;
    let py = ey;
    let dx = 0;
    let dy = 0;
    let i = 0;
    let free = false;
    let bounces = 0;
    for (let steps = 0, guard = 0; steps < len && guard < 64; guard++) {
      let nx;
      let ny;
      if (!free) {
        const t = pts[i++];
        if (!t) break;
        nx = t.x;
        ny = t.y;
        dx = nx - px;
        dy = ny - py;
      } else {
        nx = px + dx;
        ny = py + dy;
      }
      if (!walk(nx, ny)) {
        if (!mirror(nx, ny) || bounces >= 2) break;
        bounces += 1;
        const bx = dx && !walk(px + dx, py);
        const by = dy && !walk(px, py + dy);
        if (dx && dy && bx && !by) dx = -dx;
        else if (dx && dy && by && !bx) dy = -dy;
        else { dx = -dx; dy = -dy; }
        free = true;
        continue;
      }
      out.push({ x: nx, y: ny, reflected: bounces > 0 });
      px = nx;
      py = ny;
      steps += 1;
    }
    return out;
  };
  const seen = new Set();
  const out = [];
  const add = (list) => { for (const t of list) { const k = t.x + ',' + t.y; if (!seen.has(k)) { seen.add(k); out.push(t); } } };
  if (shape.shape === 'line') add(ray(hx, hy, shape.len));
  else {
    // 扇：いちばん遠い列の各マスへ、光線を引く
    const base = areaTiles(shape, ex, ey, hx, hy);
    const far = base.filter((t) => chebyshev(t.x, t.y, ex, ey) === shape.len);
    for (const t of far.length ? far : base) add(ray(t.x, t.y, shape.len));
  }
  return out;
}

export const intentPlusMethods = {
  /** 予告のくじの前に：この子だけの新しい予告（溜め・仲間を呼ぶ・身じたく・ポーチ・逃げる）。無ければ null */
  rollPlusIntent(e, dist, sees) {
    const { B } = this;
    const I = B.intentPlus;
    const style = styleIdOf(e.speciesId);
    if (e.charging) return { kind: 'chargeUp', skillId: e.charging.skillId, step: I.chargeUp.turns - e.charging.left + 1, of: I.chargeUp.turns, range: this.chargeRangeOf(e, e.charging.skillId) };
    if (!sees) return null;
    // 逃げようとしている：恥ずかしがりは弱ると、ほかの子もひどく弱ると、ときどき
    const hpRate = e.hp / Math.max(1, e.maxHp);
    if (!e.fled && style !== 'tank' && (e.fleeAt ?? -9) < this.exp.turnCount - 1 && ((style === 'shy' && hpRate < I.flee.shyHp) || (hpRate < I.flee.anyHp && Math.random() < I.flee.anyChance))) {
      e.fleeAt = this.exp.turnCount;   // 続けては逃げない：1 回に 2 マス離れるので、毎ターン逃げると、かならず逃げきって全快していた（2026-12-31）
      return { kind: 'flee' };
    }
    // 溜めの大技：届く必殺技があるとき
    if (I.chargeUp.styles.includes(style) && Math.random() < I.chargeUp.chance) {
      const sk = (ENEMIES_BY_ID[e.speciesId]?.skills ?? []).filter((id) => SKILL_DEFS[id]?.category === 'special' && !SKILL_DEFS[id]?.timed && !SKILL_DEFS[id]?.setup && !isIndirect(id) && dist <= this.skillRangeOf(e, id));
      if (sk.length) { const id = sk[Math.floor(Math.random() * sk.length)]; return { kind: 'chargeUp', skillId: id, step: 0, of: I.chargeUp.turns, range: this.chargeRangeOf(e, id) }; }
    }
    // 仲間を呼ぶ
    if (I.callAllies.styles.includes(style) && dist >= 2 && (e.calledTurn ?? -99) + I.callAllies.cooldownTurns <= this.exp.turnCount && Math.random() < I.callAllies.chance) {
      return { kind: 'callAllies' };
    }
    // 身じたく（化粧を直して、技が強くなる。2026-12-30：「おめかし」から改名。水の都の着せかえの令嬢の看板と、名前が重なっていた）
    if (I.primp.styles.includes(style) && (e.primpCount ?? 0) < I.primp.max && dist >= 2 && Math.random() < I.primp.chance) {
      return { kind: 'primp' };
    }
    return null;
  },

  /** 予告を決めたあと：二人の予告（挟み撃ち・かばう）と、床に出す予告（突進の通り道・範囲技） */
  planPlusIntents() {
    const { B } = this;
    const I = B.intentPlus;
    const hero = this.exp.hero;
    // 個別の予告で除外した子を、挟み撃ち・かばうの相方に選び直さない。
    const units = this.exp.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && !u.bonding && !u.npcHold && !evOutsider(this, u));
    const free = (u) => !u.pendingSkill && !u.charging && (!u.intent || ['move', 'attack', 'bind', 'idle'].includes(u.intent.kind)) && !u.counterReady && !u.intent?.hold && !this.kitBusy(u) && !this.shoreHolds(u);
    // ⑨かばう：弱った仲間の隣にいる群れたがりの子
    for (const u of units) {
      if (!free(u) || !I.cover.styles.includes(styleIdOf(u.speciesId)) || Math.random() >= I.cover.chance) continue;
      const ally = units.find((o) => o !== u && o.hp < o.maxHp * I.cover.allyHp && chebyshev(o.tx, o.ty, u.tx, u.ty) <= 1 && chebyshev(o.tx, o.ty, hero.tx, hero.ty) <= I.cover.heroDist && !units.some((x) => x.covering === o.id));
      if (!ally) continue;
      u.intent = { kind: 'cover', allyId: ally.id, allyName: ally.name };
      u.covering = ally.id;
    }
    // ③挟み撃ち：二人で、主人公の左右（前後）の空いたマスへ。どちらも 1 歩で届く
    const sides = [[[-1, 0], [1, 0]], [[0, -1], [0, 1]]];
    const used = new Set();
    for (const a of units) {
      if (used.has(a.id) || !free(a) || chebyshev(a.tx, a.ty, hero.tx, hero.ty) > 2) continue;
      const mates = units.filter((b) => b !== a && pincerMates(a, b));
      const byStyle = I.pincer.styles.includes(styleIdOf(a.speciesId));
      if (!mates.length && !byStyle) continue;
      if (Math.random() >= (mates.length ? I.pincer.pairChance ?? I.pincer.chance : I.pincer.chance)) continue;
      let done = false;
      // 相方がいれば、相方とだけ組む
      for (const b of mates.length ? mates : units) {
        if (done || b === a || used.has(b.id) || !free(b) || chebyshev(b.tx, b.ty, hero.tx, hero.ty) > 2) continue;
        for (const [s1, s2] of sides) {
          for (const [p, q] of [[s1, s2], [s2, s1]]) {
            const ta = { x: hero.tx + p[0], y: hero.ty + p[1] };
            const tb = { x: hero.tx + q[0], y: hero.ty + q[1] };
            const okTile = (t, u) => this.exp.map.isWalkable(t.x, t.y) && (!this.exp.unitAt(t.x, t.y) || this.exp.unitAt(t.x, t.y) === u) && chebyshev(t.x, t.y, u.tx, u.ty) <= 1
              && climbOk(this.exp.map, u.tx, u.ty, t.x, t.y) && reachOk(this.exp.map, hero.tx, hero.ty, t.x, t.y);   // 2026-12-12：段差をよじ登らない・主人公に届くマス
            if (!okTile(ta, a) || !okTile(tb, b)) continue;
            const heroAt = { x: hero.tx, y: hero.ty };
            const pair = pincerMates(a, b);
            a.intent = { kind: 'pincer', tile: ta, partnerId: b.id, heroAt, pair };
            b.intent = { kind: 'pincer', tile: tb, partnerId: a.id, heroAt, pair };
            used.add(a.id).add(b.id);
            done = true;
            break;
          }
          if (done) break;
        }
      }
    }
    // ①②床に出す予告：突進の通り道・範囲技の届くマス
    for (const u of units) {
      const it = u.intent;
      // 構えた技・溜めている技の予告は、構えたときの位置のまま（主人公に合わせて動き直さない）
      const locked = Boolean(it?.pending || (it?.kind === 'chargeUp' && u.charging));
      if (locked && u.telegraph?.locked && u.telegraph.skillId === it.skillId) continue;
      u.telegraph = null;
      if (!it?.skillId || !['special', 'ranged', 'tempt', 'ultimate', 'chargeUp'].includes(it.kind)) continue;
      const def = SKILL_DEFS[it.skillId];
      if (!def) continue;
      const sure = Boolean(this.escIsBig?.(it.skillId, def));   // 溜めて当てる大技（2026-11-30。combatEscalation.js）：範囲から出ても外れない
      if (def.pull || def.chargeBind) {
        const tiles = lineTiles(u.tx, u.ty, hero.tx, hero.ty).slice(1);
        if (tiles.length >= 2) u.telegraph = { skillId: it.skillId, kind: 'path', tiles, locked, sure };
      } else if (def.area) {
        // 壁や部屋の外は塗らない（主人公のいるマスは残す）
        const map = this.exp.map;
        const bounce = this.exp.brothel && (def.area.shape === 'line' || def.area.shape === 'cone');   // 大娼館：鏡で跳ね返る
        const tiles = (bounce
          ? reflectArea(def.area, u.tx, u.ty, hero.tx, hero.ty, (x, y) => map.isWalkable(x, y), (x, y) => map.tileAt(x, y) === TILE.WALL && map.decoAt(x, y) === DECO.MIRROR)
          : areaTiles(def.area, u.tx, u.ty, hero.tx, hero.ty))
          .filter((t) => (t.x === hero.tx && t.y === hero.ty) || this.exp.map.isWalkable(t.x, t.y));
        if (has(tiles, hero.tx, hero.ty)) u.telegraph = { skillId: it.skillId, kind: 'area', tiles, locked, sure };
      }
      // 溜め技（範囲でも突進でもない）：解放したときに届くマス。外に出れば届かない
      if (!u.telegraph && it.kind === 'chargeUp') {
        const r = it.range ?? this.chargeRangeOf(u, it.skillId);
        const map = this.exp.map;
        const tiles = [];
        for (let y = u.ty - r; y <= u.ty + r; y++) for (let x = u.tx - r; x <= u.tx + r; x++) if ((x !== u.tx || y !== u.ty) && map.isWalkable(x, y)) tiles.push({ x, y });
        u.telegraph = { skillId: it.skillId, kind: 'reach', tiles, locked, range: r };
      }
    }
  },

  /** 技を出す前：床の予告から外れていれば、空振り（true を返すと、技はここで終わり） */
  telegraphDodged(e, skillId, ctx) {
    const t = e.telegraph;
    if (!t || t.skillId !== skillId || ctx?.lure || ctx?.timedFire || t.kind === 'reach') return false;   // 溜め技の届く範囲は、解放のときに距離で見る
    e.telegraph = null;
    const hero = this.exp.hero;
    if (has(t.tiles, hero.tx, hero.ty)) return false;
    if (t.kind === 'path') {
      // 突進の空振り：通り道を走り抜けて、つんのめる（1 ターン動けない）
      let last = null;
      for (const p of t.tiles) {
        if (!this.exp.map.isWalkable(p.x, p.y) || this.exp.unitAt(p.x, p.y)) break;
        if (!climbOk(this.exp.map, last?.x ?? e.tx, last?.y ?? e.ty, p.x, p.y)) break;   // 2026-12-12：段差の上へは、駆け上がらない
        last = p;
      }
      const from = this.body(e);
      if (last) {
        e.moveTo(last.x, last.y);
        e.fromX = e.tx;
        e.fromY = e.ty;
        this.exp.refresh?.();
      }
      const th = this.theme(e);
      this.fx({ type: 'flow', from, to: this.body(e), shape: 'streak', colors: [th.main, th.glow], count: 18, life: 0.25, spanSec: 0.12, arc: 0, wobble: 10, size: [8, 14], glow: true });
      this.emit('se', { id: 'missWhoosh', gain: 0.9 });   // 2026-12-07：音の足りなかった場面
      this.fx({ type: 'callout', x: this.body(e).x, y: this.head(e).y - 30, text: 'きゃっ……！？', color: th.main, size: 22, life: 1.2 });
      e.stunTurns = Math.max(e.stunTurns ?? 0, this.B.intentPlus.chargeLine.whiffStun);
      this.emit('log', 'chargeWhiff', { name: e.name, skill: this.skillLabel(skillId, e) });
      this.actedThisTurn = true;
      return true;
    }
    this.missSkill(e, skillId, false);
    this.emit('log', 'areaWhiff', { name: e.name, skill: this.skillLabel(skillId, e) });
    return true;
  },

  /** 予告どおりの行動（新しい予告）。扱ったら undefined 以外を返す（'move' / null） */
  resolvePlusIntent(e, intent, dist) {
    if (!intent) return undefined;
    const { B } = this;
    const I = B.intentPlus;
    const hero = this.exp.hero;
    const th = this.theme(e);
    const say = (text) => { if (this.exp.map.isVisible?.(e.tx, e.ty)) this.speak(e, text); };
    switch (intent.kind) {
      case 'chargeUp': {
        // 溜め始め（溜めの続きは continueCharge）
        if (e.charging) return null;
        e.charging = { skillId: intent.skillId, left: I.chargeUp.turns, dealt: 0, need: Math.max(1, Math.round(e.maxHp * I.chargeUp.breakRate)) };
        this.actedThisTurn = true;
        this.emit('anim', { unit: e, tag: 'skill_sexyPose' });
        this.fx({ type: 'swirl', x: this.body(e).x, y: this.body(e).y - 10, shapes: ['heart', 'heartLine'], colors: [th.main, th.glow], count: 16, r0: 90, r1: 10, turns: 1.4, life: 0.9, size: [5, 9], glow: true });
        say(pickOne(CHARGE_LINES));
        this.fx({ type: 'callout', delay: 0.2, x: this.body(e).x, y: this.head(e).y - 60, text: `溜め：「${this.skillLabel(intent.skillId, e)}」 届く ${this.chargeRangeOf(e, intent.skillId)} マス`, color: '#ffb020', size: 18, life: 2.2 });
        this.emit('log', 'chargeUpStart', { name: e.name, skill: this.skillLabel(intent.skillId, e), turns: I.chargeUp.turns });
        return null;
      }
      case 'callAllies': {
        this.actedThisTurn = true;
        if (e.intentBroken) {
          this.fx({ type: 'callout', x: this.body(e).x, y: this.head(e).y - 30, text: '呼び声が、途切れた', color: '#9fe3ff', size: 18 });
          this.emit('log', 'intentInterrupted', { name: e.name, what: '仲間を呼ぶ' });
          return null;
        }
        e.calledTurn = this.exp.turnCount;
        this.emit('anim', { unit: e, tag: 'skill_blowKiss' });
        let n = 0;
        for (const u of this.exp.units) {
          if (n >= I.callAllies.maxCall || u === e || u.kind !== 'enemy' || u.hp <= 0 || u.npcHold || this.kitBusy(u)) continue;
          if (chebyshev(u.tx, u.ty, e.tx, e.ty) > I.callAllies.range || chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= 2) continue;
          u.lured = true;
          for (let i = 0; i < 2; i++) this.exp.stepToward?.(u);
          n += 1;
        }
        if (n < I.callAllies.maxCall) n += this.exp.eliteCall?.(e, I.callAllies.spawn) ?? 0;
        say(pickOne(CALL_LINES));
        this.fx({ type: 'ring', x: this.body(e).x, y: this.body(e).y, r: 90, color: th.main, width: 5, alpha: 0.8, life: 0.8 });
        this.emit('se', { id: 'warning', tx: e.tx, ty: e.ty });
        this.emit('log', 'alliesCalled', { name: e.name, count: n });
        return null;
      }
      case 'primp': {
        this.actedThisTurn = true;
        if (e.intentBroken) {
          this.fx({ type: 'callout', x: this.body(e).x, y: this.head(e).y - 30, text: '身じたく、台無し……', color: '#9fe3ff', size: 18 });
          this.emit('log', 'intentInterrupted', { name: e.name, what: '身じたく' });
          return null;
        }
        e.primpCount = (e.primpCount ?? 0) + 1;
        e.bondPower = Math.min(I.primp.cap, (e.bondPower ?? 1) * I.primp.mul);
        this.emit('anim', { unit: e, tag: 'skill_sexyPose' });
        this.fx({ type: 'burst', x: this.body(e).x, y: this.head(e).y, shapes: ['star', 'heart'], colors: ['#ffffff', th.main, '#ffd36b'], count: 20, speed: [60, 180], size: [4, 8], life: 1.0, gravity: -40, glow: true });
        this.fx({ type: 'callout', x: this.body(e).x, y: this.head(e).y - 34, text: '身じたく完了♡', color: th.main, size: 22 });
        say(pickOne(PRIMP_LINES));
        this.emit('log', 'primped', { name: e.name });
        return null;
      }
      case 'flee': {
        this.actedThisTurn = true;
        for (let i = 0; i < I.flee.steps; i++) this.exp.fleeStep?.(e, [hero]);
        e.setDir?.(e.tx - hero.tx, e.ty - hero.ty);
        if (chebyshev(e.tx, e.ty, hero.tx, hero.ty) >= I.flee.escapeDist) {
          // 逃げきった：物陰で回復して、また来る
          e.fled = true;
          const heal = Math.round(e.maxHp * I.flee.healRate) - e.hp;
          e.hp = Math.min(e.maxHp, e.hp + Math.max(0, heal));
          if (heal > 0) this.fx({ type: 'damage', delay: 0.3, x: this.body(e).x, y: this.head(e).y - 10, text: `HP +${heal}`, style: 'heal' });
          this.emit('log', 'enemyFled', { name: e.name });
        } else say(pickOne(FLEE_LINES));
        return null;
      }
      case 'cover': {
        this.actedThisTurn = true;
        e.setDir?.(hero.tx - e.tx, hero.ty - e.ty);
        say(pickOne(COVER_LINES));
        return null;
      }
      case 'pincer': {
        const partner = this.exp.units.find((u) => u.id === intent.partnerId);
        // 主人公が動いた・相方がいない：挟み撃ちはやめて、近づく
        if (hero.tx !== intent.heroAt.x || hero.ty !== intent.heroAt.y || !partner || partner.hp <= 0) return dist > 1 ? 'move' : undefined;
        const t = intent.tile;
        if ((e.tx !== t.x || e.ty !== t.y) && this.exp.map.isWalkable(t.x, t.y) && !this.exp.unitAt(t.x, t.y)) {
          e.moveTo(t.x, t.y);
          this.emit('unitStep', e);
        }
        e.setDir?.(hero.tx - e.tx, hero.ty - e.ty);
        e.pincerPhase = this.phaseSerial;
        this.actedThisTurn = true;
        const ready = (u) => u.pincerPhase === this.phaseSerial && Math.abs(u.tx - hero.tx) + Math.abs(u.ty - hero.ty) === 1;
        if (ready(e) && ready(partner) && !this.bound && this.escapeInvulnTurns <= 0) {
          const bindOf = (u) => ENEMIES_BY_ID[u.speciesId]?.bindSkills?.[0];
          this.emit('log', 'pincerBind', { a: partner.name, b: e.name });
          this.fx({ type: 'callout', x: this.body(hero).x, y: this.head(hero).y - 90, text: intent.pair ? `息ぴったりに、挟まれた――！（${partner.name}と${e.name}）` : '挟まれた――！', color: th.main, size: 26 });
          const pb = bindOf(partner);
          const eb = bindOf(e);
          if (pb) this.startBound(partner, pb, false, { answer: 'charge', drainMul: intent.pair ? this.B.intentPlus.pincer.pairDrainMul ?? 1 : 1 });   // 挟み撃ちの相方：強く吸う
          if (eb && this.bound) this.addBoundBinder(e, eb);
        }
        return null;
      }
      default:
        return undefined;
    }
  },

  /** 溜め技の届く範囲（ふだんの射程 ＋ rangeAdd） */
  chargeRangeOf(e, skillId) {
    return this.skillRangeOf(e, skillId) + (this.B.intentPlus.chargeUp.rangeAdd ?? 0);
  },

  /** 溜めの続き（exploration.actEnemy から。溜めている子は、ほかの行動をしない）。動いたら true */
  continueCharge(e) {
    const ch = e.charging;
    if (!ch) return false;
    const I = this.B.intentPlus.chargeUp;
    ch.left -= 1;
    const hero = this.exp.hero;
    const th = this.theme(e);
    if (ch.left > 0) {
      this.fx({ type: 'swirl', x: this.body(e).x, y: this.body(e).y - 10, shapes: ['heart'], colors: [th.main, th.glow], count: 12, r0: 70, r1: 8, turns: 1.2, life: 0.8, size: [5, 9], glow: true });
      return true;
    }
    e.charging = null;
    const dist = this.exp.enemyDist?.(e) ?? chebyshev(e.tx, e.ty, hero.tx, hero.ty);
    // 2026-11-30：溜めのあいだに離れても、外れない（溜めた子が、一気に詰め寄ってくる）
    if (dist > this.chargeRangeOf(e, ch.skillId)) {
      this.pullToward(e, true);
      this.fx({ type: 'callout', x: this.body(e).x, y: this.head(e).y - 30, text: '逃がさない♡', color: th.main, size: 20 });
    }
    e.setDir(hero.tx - e.tx, hero.ty - e.ty);
    this.fx({ type: 'callout', x: this.body(e).x, y: this.head(e).y - 40, text: '溜め、解放♡', color: th.main, size: 30, wobble: 0.1, life: 1.4 });
    this.fx({ type: 'wash', color: th.main, alpha: 0.3, mode: 'full', life: 0.8, inSec: 0.05 });
    this.emit('se', { id: 'flashback', gain: 0.8 });
    this.useSkill(e, ch.skillId, { chargedUp: true, preFlashed: false });
    // 溜めの余波：しばらく、とろけて動けない・目が離せない
    if (I.statusTurns > 0 && !this.bound && !this.defeated) this.handleEvents(this.conditions.addStatus('gazeLocked', I.statusTurns), e, null);
    return true;
  },

  /** 主人公の攻撃が当たった：溜め・呼ぶ・身じたくの子は、崩れる */
  onEnemyDamaged(e, dmg) {
    if (dmg > 0) earLickDamaged(this, e);   // 遠隔耳舐め（2026-12-03）：叩くと途切れる
    if (dmg > 0) slimeSleeveDamaged(this, e);   // 遠隔スライム操作魔法（2026-12-20）：叩くと、筒がほどける
    if (!(dmg > 0) || !e) return;
    e.hitByHero = true;
    this.escDamaged?.(e);   // 予約を取り消す（combatEscalation.js）
    this.sigDamaged?.(e);            // 看板の攻め：焦らしが抜ける・宣言に抗う
    this.summonChantBreak?.(e);      // 召喚の詠唱を崩す（2026-12-12。combatSummon.js）
    this.duetBreak?.(e);   // 重ね看板（水の都）：だれか 1 人を叩けば、みんなの光が消える（combatLagoonDuo.js）
    this.talentHurt?.(e);   // 素質「攻撃が通りにくい」（2026-12-31。combatTalents.js）
    this.girlHook?.('damaged', e, dmg);   // 女の子ごとのしくみ（透明化が解ける など）
    this.girlOtherDamaged?.(e, dmg);   // ほかの子のしくみ（風紀委員長：女の子を叩いた、は違反）
    this.ritualDamaged?.(e);   // 堕落の儀式：叩けば途切れる（2026-12-02。combatMagic.js）
    this.npcAbsorbDamaged?.(e);   // 冒険者の吸収：breakHits 回叩けば止まる（2026-12-02。combatNpcAbsorb.js）
    this.spillFinaleBreak?.(e);   // こぼれ連鎖の大技：叩けば止まる（combatSpill.js）
    if (this.exp.map.domains) this.domainHurt(e);   // 蜜室が縮む（2026-12-30。combatGirlDomain.js）
    const it = e.intent;
    if (it && (it.kind === 'callAllies' || it.kind === 'primp' || DOMAIN_INTENTS.has(it.kind))) e.intentBroken = true;   // 蜜室の予告も（2026-12-30）
    const ch = e.charging;
    if (ch) {
      ch.dealt += dmg;
      if (ch.dealt >= ch.need) {
        e.charging = null;
        e.intent = null;
        e.stunTurns = Math.max(e.stunTurns ?? 0, 1);
        const b = this.body(e);
        this.fx({ type: 'burst', x: b.x, y: b.y - 20, shapes: ['star', 'dot'], colors: ['#9fe3ff', '#ffffff'], count: 16, speed: [80, 200], size: [4, 8], life: 0.7 });
        this.fx({ type: 'callout', x: b.x, y: this.head(e).y - 34, text: '溜めが崩れた！', color: '#9fe3ff', size: 24 });
        this.emit('se', { id: 'senseBreak', tx: e.tx, ty: e.ty, gain: 0.8 });   // 2026-12-11：SE（前は無音）
        this.emit('log', 'chargeUpBroken', { name: e.name });
      }
    }
  },

  /** かばう：弱った仲間への攻撃を、隣でかばっている子が代わりに受ける */
  coverFor(enemy) {
    const guard = this.exp.units.find((u) => u !== enemy && u.kind === 'enemy' && u.hp > 0 && u.covering === enemy.id && chebyshev(u.tx, u.ty, enemy.tx, enemy.ty) <= 1);
    if (!guard) return enemy;
    const b = this.body(guard);
    this.fx({ type: 'callout', se: ['autoGuard', 0.9], x: b.x, y: this.head(guard).y - 30, text: 'かばった！', color: this.theme(guard).main, size: 22 });
    this.emit('log', 'enemyCovered', { name: guard.name, ally: enemy.name });
    return guard;
  },

  /** 主人公の番の始めに、前の番の予告の名残を消す */
  clearPlusIntentState() {
    for (const u of this.exp.units) {
      if (u.kind !== 'enemy') continue;
      u.covering = null;
      u.intentBroken = false;
    }
  }
};
