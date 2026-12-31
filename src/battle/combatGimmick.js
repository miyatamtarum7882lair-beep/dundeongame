// File: src/battle/combatGimmick.js
// Combat のメソッド群：技の仕掛け（結界・場・罠・分身 など。技の定義の setup から）。数値は balance.js の gimmick。
//   結界（barrier）  主人公だけを通さないマス。ぶつかると叩いて壊せる（exploration.doMove）。exp.barriers
//   場・罠・投げキッス（zone / trap / missile）  exp.hazards。場は中にいるあいだ毎ターン、罠は踏むと、投げキッスは 1 マスずつ追ってくる
//   分身（decoy）    HP の無い偽物。どの攻撃でも消える。本体には目印（tell）。本体が倒れると消える
//   しーっ（silence）しばらく、敵の予告が見えない（src/app が予告を描かない）
//   入れ替え・リボン・守り・封印・双子（ステレオ・入れ替わり・起こしあい）
import { chebyshev } from '../dungeon/gridMath.js';
import { webOpenCount, WEB_NODE_TOTAL, lapsDone } from './skillTree.js';
import { SKILL_DEFS } from '../data/skills.js';
import { ENEMY_DIALOGUE } from '../data/enemyDialogue.js';
import { enemyLevelMpMul as mpLvMul } from './drainLevel.js';
import { TILE, DECO } from '../dungeon/tiles.js';
import { nowSec, pickLine } from '../core/util.js';
import { isCopy } from './unitQuery.js';
import { BARRIER_RISE } from '../data/domainLooks.js';

/**
 * 結界の壁が立ちはじめるまでの秒（1 枚ごと。2026-12-29）：その子にいちばん近い壁から、主人公のまわりを両回りに走って、反対側で閉じる。
 *   並んだ壁（退路をふさぐ・二人のあいだ）は、その子に近いほうから
 */
export function barrierWaits(e, hero, s, tiles) {
  if (tiles.length < 2) return tiles.map(() => 0);
  const span = (list) => { const lo = Math.min(...list), hi = Math.max(...list); return list.map((v) => (hi > lo ? (v - lo) / (hi - lo) : 0) * BARRIER_RISE.spread); };
  if (s.shape !== 'cage') return span(tiles.map((t) => Math.hypot(t.x - e.tx, t.y - e.ty)));
  const a0 = Math.atan2(e.ty - hero.ty, e.tx - hero.tx);
  return span(tiles.map((t) => { const d = Math.abs(Math.atan2(t.y - hero.ty, t.x - hero.tx) - a0) % (Math.PI * 2); return Math.min(d, Math.PI * 2 - d); }));
}

export const gimmickMethods = {
  // ---------- 状態 ----------
  /** 階の始め：仕掛けを片づける */
  resetGimmicks() {
    if (this.exp) {
      this.exp.barriers = [];
      this.exp.hazards = [];
    }
    this.silenceTurns = 0;
    this.sigReset?.();   // 看板の攻め：予告・地形・宣言
  },

  barriers() {
    return this.exp?.barriers ?? (this.exp ? (this.exp.barriers = []) : []);
  },

  hazards() {
    return this.exp?.hazards ?? (this.exp ? (this.exp.hazards = []) : []);
  },

  /** 双子の片割れ（生きていれば） */
  twinOf(e) {
    if (e?.twinId == null) return null;
    return this.exp.units.find((u) => u.id === e.twinId && u.kind === 'enemy' && u.hp > 0) ?? null;
  },

  gimmickLine(e, skillId, key = 'use') {
    return pickLine(ENEMY_DIALOGUE[e.speciesId]?.skillLines?.[skillId]?.[key]) ?? null;
  },

  // ---------- 技の選び方 ----------
  /** この技を、いま選べないか（仕掛けの連発・分身の仕掛け・相方のいない双子技） */
  gimmickSkillBlocked(e, skillId) {
    const def = SKILL_DEFS[skillId];
    if (!def) return false;
    if (!def.setup) return false;
    if (isCopy(e)) return true;   // 分身は、仕掛け・得意技を使わない
    if ((e.gimmickCd?.[skillId] ?? -1) > this.exp.turnCount) return true;
    const turn = this.exp.turnCount;
    for (const s of Array.isArray(def.setup) ? def.setup : [def.setup]) {
      switch (s.kind) {
        case 'barrier':
          if (this.barriers().some((b) => b.owner === e.id)) return true;
          if (s.shape === 'line') {
            const sib = this.twinOf(e);
            if (!sib || chebyshev(sib.tx, sib.ty, e.tx, e.ty) < 2) return true;
          }
          break;
        case 'shield':
          if ((e.shield?.until ?? -1) >= turn) return true;
          break;
        default:
          if (this.sigSetupBlocked?.(e, s)) return true;   // 看板の攻め（combatSignature.js）
          break;
      }
    }
    return false;
  },

  // ---------- 仕掛けを置く ----------
  /** 仕掛けの技を使う（useSkill から）。当てて吸う技の流れには乗らない */
  castSetup(e, skillId) {
    const def = SKILL_DEFS[skillId];
    this.later?.(0.9, () => { if (this.exp.units.includes(e)) this.escalateAfterSetup?.(e); });   // 看板の技にも、段 2 の副次効果（combatEscalation.js）
    const hero = this.exp.hero;
    const th = this.theme(e);
    e.setDir?.(hero.tx - e.tx, hero.ty - e.ty);
    this.emit('anim', { unit: e, tag: def.motion ?? 'skill_sexyPose', alt: def.motionAlt });
    this.emit('se', { id: def.se ?? 'warning', tx: e.tx, ty: e.ty });
    this.voiceCast?.(e, skillId, { at: 0.7 });   // 技に重ねる音（battle/skillVoice.js）
    this.castingId = skillId;   // 床の予告が、どの技のものか（弾けたときに、同じ気分の音で鳴る。signature/strikes.js）
    if (!this.duetCasting) this.emitSkillName(e, skillId, 0.9);   // 重ね看板：名前・せりふ・記録は、二人ぶんを 1 つにまとめて（combatLagoonDuo.duetShow）
    const eb = this.body(e);
    this.fx({ type: 'swirl', x: eb.x, y: eb.y - 14, shapes: ['heart', 'heartLine', 'star'], colors: [th.main, th.glow, th.accent], count: 14, r0: 20, r1: 90, turns: 0.8, life: 0.8, size: [4, 8], glow: true });
    let ok = false;
    for (const s of Array.isArray(def.setup) ? def.setup : [def.setup]) {
      try {
        ok = this.applySetup(e, s, skillId) || ok;
      } catch (err) {
        console.warn('setup failed', skillId, err);
      }
    }
    this.castingId = null;
    const said = this.girlHook?.('setupCast', e, skillId, ok);   // 女の子ごとのしくみ（見せつけの延長・舞台 など）
    (e.gimmickCd ??= {})[skillId] = this.exp.turnCount + (this.B.skills[skillId]?.cooldown ?? 6);
    const line = ok && !this.duetCasting && said !== 'said' ? this.gimmickLine(e, skillId) : null;
    if (line && this.exp.map.isVisible?.(e.tx, e.ty)) this.later(0.3, () => this.speak(e, line));
    if (!ok) this.fx({ type: 'callout', x: eb.x, y: this.head(e).y - 30, text: 'あれ……？', color: th.glow, size: 18 });
    if (!this.duetCasting) this.emit('log', ok ? 'gimmickSet' : 'gimmickFailed', { name: e.name, skill: this.skillLabel(skillId, e) });
    this.actedThisTurn = true;
    this.exp.refresh?.();
    this.emit('persist');
  },

  applySetup(e, s, skillId) {
    switch (s.kind) {
      case 'barrier': return this.placeBarrier(e, s);
      case 'shield': {
        e.shield = { mul: s.mul, until: this.exp.turnCount + s.turns };
        const b = this.body(e);
        this.fx({ type: 'ring', x: b.x, y: b.y - 20, r: 64, color: this.theme(e).main, width: 6, alpha: 0.85, life: 0.9 });
        this.fx({ type: 'callout', x: b.x, y: this.head(e).y - 46, text: `${s.label ?? '守り'}（HP ×${(1 / s.mul).toFixed(1)}）`, color: this.theme(e).main, size: 18, life: 1.6 });
        return true;
      }
      case 'sealRelic': {
        // 2026-11-24：レリック封印の一時状態は、作り直しでまとめた（付かない）。今の女の子は使っていない
        return false;
      }
      case 'status':
        this.handleEvents(this.conditions.addStatus(s.id, s.turns), e, skillId);
        return true;
      default:
        return this.sigSetup?.(e, s, skillId) ?? false;   // 看板の攻め（combatSignature.js）・強敵・第6弾（combatWave10.js）
    }
  },

  // ---------- 結界（次のステージの子が使う予定。2026-11-27）----------
  barrierTiles(e, s) {
    const hero = this.exp.hero;
    const hx = hero.tx;
    const hy = hero.ty;
    const out = [];
    const add = (x, y) => { if (!out.some((t) => t.x === x && t.y === y)) out.push({ x, y }); };
    // 敵から主人公への向き。重なっているときは、主人公の向きの逆
    let dx = Math.sign(hx - e.tx);
    let dy = Math.sign(hy - e.ty);
    if (!dx && !dy) { dx = -(hero.dir?.dx ?? 0); dy = -(hero.dir?.dy ?? 1); }
    if (s.shape === 'behind' || s.shape === 'sides') {
      const bx = hx + dx;
      const by = hy + dy;
      add(bx, by);
      if (dx && dy) { add(hx + dx, hy); add(hx, hy + dy); } else { add(bx - dy, by + dx); add(bx + dy, by - dx); }
      if (s.shape === 'sides') {
        if (dx && dy) { add(hx - dx, hy + dy); add(hx + dx, hy - dy); } else { add(hx - dy, hy + dx); add(hx + dy, hy - dx); }
      }
    } else if (s.shape === 'cage') {
      const r = (s.r ?? 1) + (this.B.gimmick?.cageRadiusAdd ?? 0);   // 2026-11-29：ひとまわり大きく
      const gap = (x, y) => s.gaps?.some(([gx, gy]) => x === gx * r && y === gy * r);   // 空けておく向き（ウィッチの媚薬の通り道）
      for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (Math.max(Math.abs(x), Math.abs(y)) === r && !gap(x, y)) add(hx + x, hy + y);
    } else if (s.shape === 'line') {
      const sib = this.twinOf(e);
      if (!sib) return [];
      const n = Math.max(Math.abs(sib.tx - e.tx), Math.abs(sib.ty - e.ty));
      for (let i = 1; i < n; i++) add(Math.round(e.tx + (sib.tx - e.tx) * i / n), Math.round(e.ty + (sib.ty - e.ty) * i / n));
    }
    const map = this.exp.map;
    return out.filter((t) => map.isWalkable(t.x, t.y) && !this.exp.unitAt(t.x, t.y) && !(t.x === hx && t.y === hy));
  },

  /** 主人公が、その持ち主の囲い（label）の内側にいるか（2026-11-29：結界が大きくなったので、中心と半径で見る） */
  insideCage(ownerId, label) {
    const hero = this.exp.hero;
    return this.barriers().some((b) => b.owner === ownerId && b.label === label && b.cr != null && Math.max(Math.abs(hero.tx - b.cx), Math.abs(hero.ty - b.cy)) < b.cr);
  },

  /** 結界を張る子のウェブの強さ（2026-11-29。balance.barrierWeb）：{ k, laps } */
  barrierWebK(e) {
    const W = this.B.barrierWeb;
    if (!W || !e?.speciesId) return { k: 0, laps: 0 };
    const open = webOpenCount(this.p, e.speciesId, this.B) / WEB_NODE_TOTAL;
    const laps = lapsDone(this.p, e.speciesId, this.B);
    return { k: Math.min(W.max, open * W.openK + laps * W.lapK), laps };
  },

  placeBarrier(e, s0) {
    // ウェブが進んだ子ほど、硬く・長く・（周を重ねると）大きく。締めつけも
    const W = this.B.barrierWeb ?? {};
    const { k, laps } = this.barrierWebK(e);
    const s = k > 0 ? { ...s0, hp: Math.ceil((s0.hp ?? 1) * (1 + k)), turns: s0.turns + Math.round(3 * k), r: s0.shape === 'cage' ? (s0.r ?? 1) + (laps >= (W.radiusAtLaps ?? Infinity) ? 1 : 0) : s0.r } : s0;
    const snare = s.shape === 'cage' && k >= (W.bindFrom ?? Infinity) ? Math.min(W.bindMax ?? 1, (W.bindPer ?? 0) * k) : 0;   // 中にいると、足をとられる確率（2026-12-29：前は、毎ターン我慢が減っていた）
    const tiles = this.barrierTiles(e, s);
    if (!tiles.length) return false;
    const th = this.theme(e);
    const list = this.barriers();
    const waits = barrierWaits(e, this.exp.hero, s, tiles);
    const last = Math.max(...waits), now = nowSec() + (this.leadSec ?? 0);
    for (const [i, t] of tiles.entries()) {
      const old = list.findIndex((b) => b.x === t.x && b.y === t.y);
      if (old >= 0) list.splice(old, 1);
      list.push({ x: t.x, y: t.y, rise: now + waits[i], turns: s.turns, hp: s.hp ?? 1, maxHp: s.hp ?? 1, owner: e.id, color: th.main, sub: th.glow, label: s.label ?? '', heartCage: Boolean(s.heartCage), untilOwnerDies: Boolean(s.untilOwnerDies || s.chain), chain: Boolean(s.chain),
        ...(s.shape === 'cage' ? { cx: this.exp.hero.tx, cy: this.exp.hero.ty, cr: (s.r ?? 1) + (this.B.gimmick?.cageRadiusAdd ?? 0), snare } : {}) });   // 囲いの中心と半径（中にいるかを見る）・足をとられる確率
      const p = this.body({ tx: t.x, ty: t.y });
      this.fx({ type: 'glyph', delay: waits[i], x: p.x, y: p.y + 42, style: 'heart', color: th.main, sub: th.glow, r: 28, life: 0.7 });
    }
    this.barrierFx?.(e, s, tiles, waits);   // 結界の演出と音（2026-12-01。combatSkillKind.js）
    this.mirrorBarrier(e, s, tiles);   // 大娼館：鏡のそばなら、結界が鏡に映ってもう 1 組
    if (k >= 0.3) {
      const hb0 = this.body(this.exp.hero);
      this.fx({ type: 'callout', delay: 0.7, x: hb0.x, y: this.head(this.exp.hero).y - 110, text: `ウェブで強くなった結界（硬さ ${s.hp}・${s.turns} ターン${snare ? '・足をとられる' : ''}）`, color: th.main, size: 16, life: 2.0 });
    }
    const hb = this.body(this.exp.hero);
    const what = s.shape === 'cage' ? '囲まれた' : s.shape === 'line' ? '道をふさがれた' : '退路をふさがれた';
    if (!this.calmCast) this.fx({ type: 'callout', delay: 0.3, x: hb.x, y: this.head(this.exp.hero).y - 80, text: `${s.label ? `「${s.label}」の結界に、` : '結界に、'}${what}`, color: th.main, size: 20, life: 1.8 });
    this.emit('se', { id: 'lockClick', tx: this.exp.hero.tx, ty: this.exp.hero.ty, delay: 0.1 + last });   // 最後の 1 枚が立って、閉じる
    this.emit('log', 'barrierSet', { name: e.name, count: tiles.length, turns: s.turns });
    return true;
  },

  /**
   * 大娼館：主人公の近く（barrierMirrorRange マス以内）に鏡張りの壁があると、結界が鏡に映って、主人公をはさんだ反対側にもう 1 組できる
   *   囲い（cage）は、ひとまわり大きな輪。その鏡を割れば、映った結界は消える（exploration.smashMirror）
   */
  mirrorBarrier(e, s, tiles) {
    if (!this.exp.brothel) return 0;
    const map = this.exp.map;
    const hero = this.exp.hero;
    const R = this.B.stages?.brothel?.barrierMirrorRange ?? 3;
    let key = null;
    let best = Infinity;
    for (let y = hero.ty - R; y <= hero.ty + R; y++) {
      for (let x = hero.tx - R; x <= hero.tx + R; x++) {
        if (map.tileAt(x, y) !== TILE.WALL || map.decoAt(x, y) !== DECO.MIRROR) continue;
        const d = chebyshev(x, y, hero.tx, hero.ty);
        if (d < best) { best = d; key = { k: y * map.w + x, x, y }; }
      }
    }
    if (!key) return 0;
    let extra;
    if (s.shape === 'cage') {
      const r = (s.r ?? 1) + 1;
      extra = [];
      for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (Math.max(Math.abs(x), Math.abs(y)) === r) extra.push({ x: hero.tx + x, y: hero.ty + y });
    } else extra = tiles.map((t) => ({ x: 2 * hero.tx - t.x, y: 2 * hero.ty - t.y }));
    const list = this.barriers();
    extra = extra.filter((t) => map.isWalkable(t.x, t.y) && !this.exp.unitAt(t.x, t.y) && !(t.x === hero.tx && t.y === hero.ty) && !list.some((b) => b.x === t.x && b.y === t.y));
    if (!extra.length) return 0;
    const from = this.body({ tx: key.x, ty: key.y });
    for (const t of extra) {
      list.push({ x: t.x, y: t.y, rise: nowSec() + (this.leadSec ?? 0) + 0.6, turns: s.turns, hp: s.hp ?? 1, maxHp: s.hp ?? 1, owner: e.id, color: '#c9b8ff', sub: '#ffffff', label: '鏡の結界', untilOwnerDies: Boolean(s.untilOwnerDies), mirrorKey: key.k });
      this.fx({ type: 'flow', from: { x: from.x, y: from.y - 30 }, to: this.body({ tx: t.x, ty: t.y }), shapes: ['heartLine', 'star'], colors: ['#c9b8ff', '#ffffff'], count: 4, life: 0.35, spanSec: 0.15, arc: 20, size: [4, 7] });
    }
    const hb = this.body(hero);
    this.fx({ type: 'callout', se: ['mirrorOut', 0.8], delay: 0.6, x: hb.x, y: this.head(hero).y - 110, text: '結界が鏡に映った……！（その鏡を割れば消える）', color: '#c9b8ff', size: 20, life: 2.0 });
    this.emit('log', 'barrierMirrored', { count: extra.length });
    return extra.length;
  },

  /** 大娼館のお代：果てるたびに、持っているお金のいくらか（combatClimax から） */

  /** 大娼館のお代：果てるたびに、持っているお金のいくらか（combatClimax から） */
  brothelClimaxFee() {
    const S = this.B.stages?.[this.save.currentRun.stageId];
    if (!S?.climaxFee || !this.exp?.brothel) return 0;
    const run = this.save.currentRun;
    const fee = Math.floor((run.gold ?? 0) * S.climaxFee);
    if (fee <= 0) return 0;
    run.gold -= fee;
    const hb = this.body(this.exp.hero);
    this.fx({ type: 'damage', delay: 0.6, x: hb.x, y: this.head(this.exp.hero).y - 60, text: `貢ぎ物 -${fee}G`, style: 'mp', big: true });
    this.emit('se', { id: 'girlMock', gain: 0.85, params: { k: 0.7 } });   // 2026-12-07：音の足りなかった場面
    this.later(0.8, () => this.fx({ type: 'callout', x: hb.x, y: this.head(this.exp.hero).y - 100, text: '城への貢ぎ物、いただきますね♡', color: '#ff6fae', size: 22 }));
    this.emit('log', 'climaxFee', { amount: fee });
    return fee;
  },

  barrierAt(x, y) {
    return this.barriers().find((b) => b.x === x && b.y === y) ?? null;
  },

  /** 主人公が結界にぶつかった：叩いて、ひびを入れる（壊れたら消える） */
  hitBarrier(x, y) {
    const b = this.barrierAt(x, y);
    if (!b) return false;
    b.hp -= 1;
    const p = this.body({ tx: x, ty: y });
    this.swingPose(x - this.exp.hero.tx, y - this.exp.hero.ty);
    this.emit('se', { id: 'thud', tx: x, ty: y });
    this.fx({ type: 'impact', x: p.x, y: p.y - 10, size: 40, color: b.color });
    if (b.hp <= 0) {
      this.exp.barriers = this.barriers().filter((o) => o !== b);
      if (b.latticeRoom != null) this.exp.onLatticeBroken?.(b.latticeRoom);
      const owner = this.ownerOf?.(b.owner);
      if (owner) this.girlHook?.('barrierBroken', owner, b);   // 女の子ごとのしくみ（2026-12-01：聖女のガラスの結界）   // 格子見世：中の子が出てくる
      this.fx({ type: 'burst', x: p.x, y: p.y - 10, shapes: ['heartLine', 'heart', 'dot'], colors: [b.color, '#ffffff', b.sub], count: 18, speed: [80, 220], size: [4, 9], life: 0.7 });
      this.fx({ type: 'callout', x: p.x, y: p.y - 60, text: 'パリンッ', color: '#ffffff', size: 22 });
      this.emit('log', 'barrierBroken', {});
    } else {
      this.fx({ type: 'callout', x: p.x, y: p.y - 60, text: `ピシッ（あと ${b.hp}）`, color: '#ffd6ec', size: 18 });
    }
    this.actedThisTurn = true;
    return true;
  },

  // ---------- 空いているマス ----------
  freeTilesAround(cx, cy, rMin, rMax, avoidHero = true) {
    const out = [];
    const hero = this.exp.hero;
    for (let r = rMin; r <= rMax; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          const x = cx + dx;
          const y = cy + dy;
          if (!this.exp.map.isWalkable(x, y) || this.exp.unitAt(x, y)) continue;
          if (avoidHero && x === hero.tx && y === hero.ty) continue;
          if (this.barrierAt(x, y)) continue;
          out.push({ x, y });
        }
      }
    }
    return out;
  },

  // ---------- 場 ----------

  zoneContains(z, x, y) {
    return chebyshev(z.cx, z.cy, x, y) <= z.r;
  },

  /** 主人公が入っている場（kind を指定すると、その種類だけ） */
  heroZones(kind = null) {
    const hero = this.exp.hero;
    return this.hazards().filter((h) => h.kind === 'zone' && (!kind || h.zone === kind) && this.zoneContains(h, hero.tx, hero.ty));
  },

  /** 主人公が、そのマスへ歩いた（exploration.doMove）。投げキッスを踏みつぶす・罠を踏む */
  /**
   * 仕掛けで吸う（場・罠・投げキッス）。MP が尽きたら、その子のシーンへ
   */
  //   noFinish：我慢が尽きても、果てさせない（投げキッスのバニーのリアルタイムの投げキッス。2026-11-28）
  //   quiet：「我慢 -N」の数字を出さない（遠距離攻撃は、札にまとめて出す。2026-11-29）
  gimmickDrain(owner, rate, attr = null, label = '', { noFinish = false, quiet = false, soft = false } = {}) {
    if (!(rate > 0) || this.bound || this.solo || this.defeated) return 0;
    const { B, hs } = this;
    let mp = Math.round(B.battle.mpDrainBase * rate * (owner ? mpLvMul(owner.level, B) : 1) * this.weakDrainMul(attr) * this.wetMul() * this.defMul({ soft, e: owner }));
    mp = Math.min(this.mpRoom(), this.afterglowCut(mp));
    const held = this.edgeHeldBy(owner);   // 焦らしの技のあいだ：その子の吸い上げでも果てさせない
    if (held) mp = Math.min(mp, this.edgeMpRoom());
    const hero = this.exp.hero;
    const hb = this.body(hero);
    if (mp > 0) {
      hs.mp -= mp;
      if (owner && this.exp.units.includes(owner)) {
        const th = this.theme(owner);
        this.fx({ type: 'flow', from: { x: hb.x, y: hb.y - 30 }, to: this.head(owner), shapes: ['dot', 'heart'], colors: ['#c08bff', th.main], count: 8, life: 0.5, spanSec: 0.25, arc: 26, size: [3, 6], glow: true });
      }
      if (!quiet) this.fx({ type: 'damage', delay: 0.15, x: hb.x, y: this.head(hero).y - 30, text: `我慢 -${mp}`, style: 'mp' });
      this.emit('drainPulse', { strength: 0.4 });
      if (!quiet) this.emit('se', { id: 'drainPulse', tx: owner?.tx, ty: owner?.ty, gain: 0.4 });   // 2026-12-11：場・罠・格子の手で吸われた（前は、絵だけで無音）
      this.emit('log', 'gimmickDrained', { label, amount: mp });
    }
    if (this.mpSpent() && !held && !noFinish) this.gimmickFinish(owner, label);
    return mp;
  },

  /** その子が、このターン焦らしの技を使っている（果てさせない） */
  edgeHeldBy(owner) {
    const h = this.edgeHold;
    return Boolean(owner && h && h.owner === owner.id && h.turn === this.exp.turnCount && !this.bound);
  },

  /** 仕掛けで MP が尽きた：仕掛けた子のシーン（見とれて果てる） */
  gimmickFinish(owner, label = '') {
    if (!owner || this.bound || this.solo || this.defeated || !this.exp.units.includes(owner)) return false;
    this.later(0.6, () => {
      if (this.bound || this.solo || this.defeated || !this.exp.units.includes(owner) || !this.mpSpent()) return;
      this.startSoloScene([owner], { skillName: label || null, kind: 'gaze' });
    });
    return true;
  },

  // ---------- 技の威力 ----------
  /** 濡れた床にいると、受ける吸い上げが重い */
  wetMul() {
    return this.heroZones('wet').length ? this.B.gimmick.zone.wet.drainMul : 1;
  },

  /** 技の威力に掛かる、仕掛けの倍率（useSkill から） */
  gimmickPowerMul(e, def, flags = {}) {
    const G = this.B.gimmick;
    let mul = 1;
    mul *= this.wetMul();
    mul *= this.witchPowerMul?.(e) ?? 1;   // 魔女と魔法使いちゃんの共鳴・吸い上げた魔力（2026-12-03。combatCompanion.js）
    mul *= this.synergyPowerMul?.(e, def, flags) ?? 1;
    mul *= this.sigPowerMul?.(e, def) ?? 1;   // 看板の攻め：舞台・寸止め・許し・余韻・合わせ技
    mul *= this.statuePowerMul?.(e) ?? 1;   // 口づけの像のまわり（2026-12-01。combatTrapHarvest.js）
    if (e?.sniper && e.perch) mul *= this.B.relief?.sniper?.powerMul ?? 1;   // 高台からの狙い撃ち（2026-12-02）
    return mul;
  },

  /** 主人公の攻撃の倍率：ラブハート結界の中では、強く叩ける（閉じ込めた子を押し切れ） */
  heroGimmickAttackMul() {
    const hero = this.exp.hero;
    return this.barriers().some((b) => b.heartCage && chebyshev(b.x, b.y, hero.tx, hero.ty) <= 1) ? this.B.gimmick.heartCageAttackMul : 1;
  },

  /** 守りの硬さ（HP の倍率の逆数）。combatElite.toughMulOf から */
  gimmickShieldMul(u) {
    return u?.shield && u.shield.until >= this.exp.turnCount ? u.shield.mul : 1;
  },

  /** 技が当たったあと（applySkillEffects から）：飛びかかって着地する */
  gimmickAfterHit(pl) {
    const { e, def } = pl;
    if (def?.landAfter && this.exp.units.includes(e)) this.pullToward(e, true);
    this.synergyAfterHit?.(pl);   // 相乗効果：癖の上塗り・味比べ
    this.sigAfterHit?.(pl);   // 看板の攻め：寸止めの積もり・絶頂の宣言
  },

  /** 敵が倒れた（killEnemy の最後）：分身・結界・場を片づけ、双子は起こしあう */
  gimmickOnKill(enemy) {
    this.exp.barriers = this.barriers().filter((b) => !((b.owner === enemy.id || b.owners?.includes(enemy.id)) && b.untilOwnerDies));
    this.exp.hazards = this.hazards().filter((h) => !(h.owner === enemy.id && (h.follow || h.kind === 'zone')));
    this.synergyOnKill?.(enemy);   // 相乗効果：仇討ち・支えあい
    this.sigOnKill?.(enemy);   // 看板の攻め：その子の予告・地形・宣言を片づける
    this.girlHook?.('killed', enemy);   // 女の子ごとのしくみ
    this.summonOnKill?.(enemy);   // 召喚の子：倒すと、レアスキルか大きなお金（2026-12-12）
  },

  // ---------- ターンの終わり ----------
  /** 主人公のターンの終わり（combat.endTurn から）：仕掛けが進む */
  gimmickTurn() {
    const turn = this.exp.turnCount;
    const hero = this.exp.hero;
    const busy = Boolean(this.bound || this.solo || this.defeated);
    const alive = (id) => this.exp.units.some((u) => u.id === id && u.kind === 'enemy' && u.hp > 0);
    // 結界：時間で消える
    const bs = this.barriers();
    // ウェブが進んだ子の囲い：中にいると、ときどき足をとられる（2026-11-29 は我慢が減っていた。2026-12-29：結界は、我慢も経験値も減らさない）
    if (!busy) {
      const sn = bs.filter((b) => b.snare > 0 && b.cr != null && Math.max(Math.abs(hero.tx - b.cx), Math.abs(hero.ty - b.cy)) < b.cr);
      const p = sn.length ? Math.max(...sn.map((b) => b.snare)) : 0;
      if (p > 0 && !this.conditions.has('footTamed') && Math.random() < p) {
        const hb = this.body(hero), foot = this.spot(hero.tx, hero.ty), c = sn[0].color ?? '#ff4fa3';
        this.handleEvents(this.conditions.addStatus('footTamed', 1), this.ownerOf?.(sn[0].owner) ?? null, null);
        this.fx({ type: 'ring', x: foot.x, y: foot.y, r: 90, r1: 26, shrink: true, squash: 0.45, color: c, width: 4, alpha: 0.85, life: 0.6 });
        this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 70, text: '結界に、足をとられた……', color: c, size: 16, life: 1.2 });
      }
    }
    for (const b of bs) b.turns -= 1;
    this.exp.barriers = bs.filter((b) => b.turns > 0 && (!b.untilOwnerDies || (alive(b.owner) && (!b.owners || b.owners.every(alive)))));
    // 場・罠・投げキッス
    const keep = [];
    for (const h of this.hazards()) {
      h.turns -= 1;
      if (h.kind === 'zone') {
        const owner = this.exp.units.find((u) => u.id === h.owner && u.kind === 'enemy');
        if (h.follow) {
          if (!owner) continue;
          h.cx = owner.tx;
          h.cy = owner.ty;
        }
        if (!busy && this.zoneContains(h, hero.tx, hero.ty)) this.applyZone(h, owner);
      }
      if (h.turns > 0) keep.push(h);
    }
    this.exp.hazards = keep;
    this.synergyTurn?.();   // 敵どうしの相乗効果
    this.sigTurn?.();   // 看板の攻め：予告が弾ける・地形が漂う・宣言
    this.talentTurn?.();   // 素質：こぼれを集める・濃くなっていく（2026-12-31）
    this.exp.refresh?.();
  },

  /** 場の効き目（主人公が中にいる） */
  applyZone(z, owner) {
    const Z = this.B.gimmick.zone;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    switch (z.zone) {
      case 'sun':
        this.handleEvents(this.conditions.addStatus('slowed', 2), owner, null);
        this.fx({ type: 'burst', x: hb.x, y: hb.y - 40, shapes: ['star', 'dot'], colors: ['#fff3c0', z.color], count: 6, speed: [20, 50], size: [3, 6], life: 1.0, gravity: -30 });
        this.gimmickDrain(owner, Z.sun.mpRate, z.attr, z.label, { soft: true });
        break;
      case 'mist':
        this.addDensity?.(Z.mist.density);
        this.gimmickDrain(owner, Z.mist.mpRate, z.attr, z.label, { soft: true });
        break;
      case 'domain':
        if (Math.random() < Z.domain.kneelChance) {
          this.handleEvents(this.conditions.addStatus('pinned', 1), owner, null);
          this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 60, text: '膝が、勝手に……', color: z.color, size: 20 });
        }
        this.gimmickDrain(owner, Z.domain.mpRate, z.attr, z.label, { soft: true });
        break;
      case 'heavy':
        if (owner && chebyshev(owner.tx, owner.ty, hero.tx, hero.ty) <= 1) {
          this.emit('anim', { unit: owner, tag: 'skill_sexyPose' });
          this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 50, text: 'むぎゅっ♡', color: z.color, size: 22 });
          this.emit('se', { id: 'muchiPress', tx: owner.tx, ty: owner.ty, gain: 0.7 });   // 2026-12-11：SE（前は無音）
          if (Math.random() < Z.heavy.statusChance) this.handleEvents(this.conditions.addStatus('cornered', 2), owner, null);
          this.gimmickDrain(owner, Z.heavy.mpRate, z.attr ?? 'bust', z.label);
        }
        break;
      default:
        break;
    }
  },

  /** 予告を隠すか（しーっ……） */
  intentsHidden() {
    return false;   // しーっ（第5弾の強敵）は無くなった
  }
};
