// File: src/battle/signature/charm.js
// 見せつけ・贈りもの・宣言
import { charmAttrsOf } from '../../data/charmAttrs.js';
import { ENEMIES_BY_ID } from '../../data/enemies.js';
import { CHARM_LOOK } from '../../data/signatures.js';
import { AWAKE_GOLD } from './common.js';
import { pickLine } from '../../core/util.js';

export const signatureCharmMethods = {
  // ---------- チャームポイント技 ----------
  /** その子のいちばんのチャームポイント */
  charmOf(e) {
    return charmAttrsOf(e?.speciesId)?.[0] ?? ENEMIES_BY_ID[e?.speciesId]?.attr ?? 'bust';
  },

  /**
   * チャームポイントの形のマス（主人公のまわり）。どれも 1 歩で抜けられる隙間がある
   *   口：唇（上唇の真ん中のくぼみ・口の両わきが隙間）／胸：ふたつのふくらみ（谷間が隙間）／尻：まるい桃（上の割れ目だけが隙間）
   *   足：その子から主人公へ、交互の足あと（足あとの無い横へ）／手：その子のほうから伸びる指（手もとへ寄れば抜けられる）
   */
  charmShape(attr, e, hero) {
    const hx = hero.tx;
    const hy = hero.ty;
    const at = (list) => list.map(([x, y]) => ({ x: hx + x, y: hy + y }));
    // その子から主人公への向き（縦横に丸める）と、その横
    const ax = hx - e.tx;
    const ay = hy - e.ty;
    const d = Math.abs(ax) >= Math.abs(ay) ? { x: Math.sign(ax) || 1, y: 0 } : { x: 0, y: Math.sign(ay) || 1 };
    const pp = { x: -d.y, y: d.x };
    const along = (k, side = 0) => [d.x * k + pp.x * side, d.y * k + pp.y * side];
    switch (attr) {
      case 'mouth': return at([[0, 0], [-2, 0], [2, 0], [-2, -1], [-1, -1], [1, -1], [2, -1], [-1, 1], [0, 1], [1, 1]]);
      case 'bust': return at([[0, 0], [-1, 0], [-2, 0], [-1, -1], [-1, 1], [1, 0], [2, 0], [1, -1], [1, 1]]);
      case 'hip': return at([[0, 0], [-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1], [-2, 0], [2, 0]]);
      case 'foot': return at([along(-2, 1), along(-1, 0), along(0, 0), along(1, -1), along(2, 0), along(3, 1), along(0, -1)]);
      case 'hand': return at([[0, 0], along(1, -1), along(1, 0), along(1, 1), along(2, -1), along(2, 0), along(2, 1), along(0, -1)]);
      default: return at([[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]);
    }
  },

  /** チャームポイントの余韻（当たったあと、部位ごとに残る） */
  sigCharmEffect(owner, attr, awake = false) {
    if (!owner || this.bound || this.defeated || this.solo) return;
    const C = this.B.signature.charm[attr];
    if (!C) return;
    const plus = awake ? 1 : 0;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const look = CHARM_LOOK[attr] ?? {};
    for (const st of C.statuses ?? []) this.handleEvents(this.conditions.addStatus(st.id, st.turns + plus), owner, null);
    if (C.pull) this.pullHeroToward(owner, C.pull + plus);
    this.fx({ type: 'callout', delay: 0.35, x: hb.x, y: this.head(hero).y - 74, text: `${look.icon ?? '♥'} ${C.label}`, color: awake ? AWAKE_GOLD : look.color ?? this.theme(owner).main, size: 18, life: 1.6 });
    this.fx({ type: 'burst', delay: 0.3, x: hb.x, y: this.head(hero).y + 10, shapes: [look.shape ?? 'heart', 'heart'], colors: [look.color ?? '#ff7ac8', '#ffffff'], count: awake ? 16 : 10, speed: [40, 140], size: [5, 10], life: 0.8, glow: true });
    this.emit('log', 'sigCharm', { name: owner.name, label: C.label });
  },

  /** チャームポイントの見せつけ：しばらく、叩くと必ずそこに触れてしまう */
  startPresent(e, s) {
    const attr = s.charm ?? this.charmOf(e);
    const turns = s.turns ?? this.B.signature.present.turns;
    e.presenting = { attr, until: this.exp.turnCount + turns, label: s.label ?? '見せつけ', mpRate: s.mpRate ?? this.B.signature.present.mpRate, awake: this.sigAwake(e) };
    const b = this.body(e);
    const th = this.theme(e);
    const look = CHARM_LOOK[attr] ?? {};
    this.emit('anim', { unit: e, tag: 'skill_sexyPose' });
    this.fx({ type: 'burst', x: b.x, y: this.head(e).y + 20, shapes: [look.shape ?? 'heart', 'heart', 'star'], colors: [th.main, look.color ?? '#ffffff', '#ffffff'], count: Math.round(18 * this.sigFxMul(e)), speed: [50, 160], size: [5, 10], life: 1.0, gravity: -30, glow: true });
    const hb = this.body(this.exp.hero);
    this.fx({ type: 'callout', delay: 0.25, x: hb.x, y: this.head(this.exp.hero).y - 84, text: `「${e.presenting.label}」${look.label ?? ''}を見せつけてくる――叩くと、触れてしまう（${turns} ターン）`, color: e.presenting.awake ? AWAKE_GOLD : th.main, size: 18, life: 2.0 });
    this.emit('se', { id: 'sigMark', tx: e.tx, ty: e.ty });
    this.emit('log', 'sigPresent', { name: e.name, part: look.label ?? '', turns });
    return true;
  },

  /** 見せつけている子を叩いた：必ず、そのチャームポイントに触れてしまう（combatHero の攻撃から）。触れたら true */
  sigPresentForce(enemy) {
    const pr = enemy?.presenting;
    if (!pr || pr.until < this.exp.turnCount) return false;
    this.touchAttr = pr.attr;
    return true;
  },

  /** 触れてしまった（combatHero の攻撃から）：見せつけている子なら、深く吸われて余韻が残る */
  sigPresentTouched(enemy) {
    const pr = enemy?.presenting;
    if (!pr || pr.until < this.exp.turnCount) return;
    enemy.presenting = null;   // 一度触れたら、おしまい
    const hb = this.body(this.exp.hero);
    const look = CHARM_LOOK[pr.attr] ?? {};
    this.fx({ type: 'wash', color: this.theme(enemy).main, alpha: pr.awake ? 0.35 : 0.22, mode: 'full', life: 0.9, inSec: 0.04 });
    this.fx({ type: 'callout', delay: 0.15, x: hb.x, y: this.head(this.exp.hero).y - 110, text: `見せつけられた${look.label ?? ''}に、手が……♡`, color: pr.awake ? AWAKE_GOLD : this.theme(enemy).main, size: 24, wobble: 0.1 });
    this.emit('se', { id: 'sigStrike', tx: enemy.tx, ty: enemy.ty, gain: 1 });
    this.gimmickDrain(enemy, pr.mpRate, pr.attr, `${pr.label}（触れてしまった）`);
    this.sigCharmEffect(enemy, pr.attr, pr.awake);
    this.declareTick(enemy);
  },

  // ---------- C 絶頂を誘う ----------
  startDeclare(e, s) {
    const D = this.B.signature.declare;
    if (this.declare) return false;
    const th = this.theme(e);
    const awake = this.sigAwake(e);
    this.declare = { owner: e.id, name: e.name, left: s.count ?? D.count, max: s.count ?? D.count, resist: 0, need: s.resistNeed ?? D.resistNeed, range: s.range ?? D.range, label: s.label ?? '絶頂の宣言', color: th.main, awake };
    const hb = this.body(this.exp.hero);
    this.fx({ type: 'wash', color: th.main, alpha: awake ? 0.35 : 0.2, mode: 'edge', life: 1.2, inSec: 0.1 });
    this.fx({ type: 'callout', delay: 0.2, x: hb.x, y: this.head(this.exp.hero).y - 96, text: `「${this.declare.label}」――あと ${this.declare.left} 回で、いかせてあげる♡`, color: awake ? AWAKE_GOLD : th.main, size: 22, wobble: 0.08, life: 2.4 });
    this.fx({ type: 'callout', delay: 0.6, x: hb.x, y: this.head(this.exp.hero).y - 66, text: `叩くか、${this.declare.range} マスより離れて耐える（${this.declare.need} 回）と抗える`, color: '#ffd6ec', size: 15, life: 2.2 });
    this.emit('se', { id: 'sigDeclare', tx: e.tx, ty: e.ty });
    this.emit('log', 'sigDeclare', { name: e.name, count: this.declare.left });
    if (this.exp.travel) this.exp.stopTravel?.('宣言');
    return true;
  },

  /** 宣言した子の攻めが当たった：あと 1 回減る */
  declareTick(owner) {
    const d = this.declare;
    if (!d || !owner || d.owner !== owner.id || this.bound || this.defeated || this.solo) return;
    // 焦らしの技の最中：宣言の最後の 1 回は、まだ使わない（焦らしでは果てさせない）
    if (d.left <= 1 && !d.begged && this.edgeHeldBy?.(owner)) return;   // おねだりした宣言（2026-12-22）は、数えたとおりに
    d.left -= 1;
    const hb = this.body(this.exp.hero);
    if (d.left > 0) {
      this.fx({ type: 'callout', delay: 0.3, x: hb.x, y: this.head(this.exp.hero).y - 110, text: `あと ${d.left} 回……♡`, color: d.awake ? AWAKE_GOLD : d.color, size: 26 + (d.max - d.left) * 3, wobble: 0.1 });
      this.emit('se', { id: 'sigTick', delay: 0.3, gain: 0.7 + 0.15 * (d.max - d.left) });
      this.emit('log', 'sigDeclareCount', { name: d.name, left: d.left });
      return;
    }
    this.declareFire(owner);
  },

  /** 宣言どおり：一気にとどめ */
  declareFire(owner) {
    const d = this.declare;
    this.declare = null;
    this.lastDeclareFire = this.exp.turnCount;   // 絶頂のしかた「宣言どおり」
    owner.declareCd = this.exp.turnCount + this.B.signature.declare.cooldown;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const th = this.theme(owner);
    const mul = this.sigFxMul(owner);
    this.fx({ type: 'wash', color: th.main, alpha: 0.5, mode: 'full', life: 1.3, inSec: 0.05 });
    this.fx({ type: 'swirl', x: hb.x, y: hb.y - 30, shapes: ['heart', 'heartLine', 'star'], colors: [th.main, '#ffffff', d.awake ? AWAKE_GOLD : th.glow], count: Math.round(30 * mul), r0: 160, r1: 10, turns: 1.6, life: 1.1, size: [6, 12], glow: true });
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 110, text: 'ほら……いっちゃえ♡', color: d.awake ? AWAKE_GOLD : th.main, size: 34, wobble: 0.12, life: 1.8 });
    this.emit('se', { id: 'sigDeclareFire', gain: d.awake ? 1.15 : 1 });
    this.emit('log', 'sigDeclareFire', { name: owner.name });
    this.speak(owner, pickLine(['宣言どおり、だね♡', 'ほら、言ったでしょ？ 我慢なんて、できないって', 'いい子……そのまま、ぜんぶ出しちゃお♡', 'ちゃんと数えたとおり。ぴったりだったね', '抗うって言ってたの、だれだっけ？', '離れれば逃げられたのに……待っててくれたんだ']));
    if (d.awake) this.sigAwakeFlourish(owner);
    const from = this.hs.mp;
    const mp = this.afterglowCut(this.mpRoom());
    if (mp > 0) {
      this.hs.mp -= mp;
      this.fx({ type: 'damage', delay: 0.2, x: hb.x, y: this.head(hero).y - 30, text: `我慢 -${mp}`, style: 'mp' });
      this.emit('drainPulse', { strength: 1 });
    }
    // 限界のとどめ（2026-12-22。combatLimit.js）：限界ゲージが 50 に届いているか、自分から数えてもらった宣言なら、拘束の外でも、宣言どおりに果てる
    const begged = Boolean(d.begged && this.limitOn?.());
    if (begged || this.limitFinishReady?.(from)) {
      this.later(0.6, () => {
        if (this.bound || this.solo || this.defeated || !this.exp.units.includes(owner) || !this.limitOn()) return;
        this.lastDeclareFire = this.exp.turnCount;
        const go = () => this.limitFinish(() => this.startSoloScene([owner], { skillName: d.label, kind: 'gaze' }));
        if (begged) this.begScene(go);
        else go();
      });
      return;
    }
    if (this.mpSpent()) this.gimmickFinish(owner, d.label);
  },

  /** 宣言に抗った（叩いた・離れて耐えた） */
  declareResist(why) {
    const d = this.declare;
    if (!d) return;
    d.resist += 1;
    const hb = this.body(this.exp.hero);
    if (d.resist < d.need) {
      this.fx({ type: 'callout', x: hb.x, y: this.head(this.exp.hero).y - 70, text: `宣言に抗った（${d.resist}/${d.need}）`, color: '#9fe3ff', size: 18 });
      this.emit('se', { id: 'sigTick', gain: 0.5 });   // 2026-12-11：SE（前は無音）
      return;
    }
    this.declare = null;
    const owner = this.ownerOf(d.owner);
    if (owner) owner.declareCd = this.exp.turnCount + this.B.signature.declare.cooldown;
    this.fx({ type: 'burst', x: hb.x, y: this.head(this.exp.hero).y, shapes: ['star', 'dot'], colors: ['#9fe3ff', '#ffffff'], count: 18, speed: [80, 200], size: [4, 8], life: 0.8 });
    this.fx({ type: 'callout', x: hb.x, y: this.head(this.exp.hero).y - 70, text: '宣言を、はねのけた！', color: '#9fe3ff', size: 24 });
    this.emit('se', { id: 'senseBreak', gain: 0.9 });   // 2026-12-11：SE（前は無音）
    this.emit('log', 'sigDeclareBroken', { name: d.name, why });
  }
};
