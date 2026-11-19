// File: src/battle/combatDuo.js
// Combat のメソッド群：二人の連携行動の段取り（data/duoPlays.js）。組み合わせ技（combatCombo.comboAttack）の前に演じる。
//   気を引く役が注意をそらし（胸を揺らす・お尻を振る・目隠し・足払い……）、その隙に本命が位置を取って責める。
//   成功させられる（決めまで届く）と、その段取りの永続デバフ（両耳疼き など）が 1 段刻まれる（最大 5 段）。
//   永続デバフ：その部位の子に吸われる量 +attrPer × 段（いちばん重いもの）／同じ段取りでは、さらに +samePer × 段
import { duoPlayOf, DUO_MARKS } from '../data/duoPlays.js';
import { charmAttrsOf } from '../data/charmAttrs.js';
import { rubAttrsOf } from './pairBond.js';

export const duoMethods = {
  /** 二人の段取りを決める（固有・まとまりの技でないとき）。lead／strike の役を割り当てる */
  duoPlayFor(a, b) {
    const attrs = a.bondAttrs ?? rubAttrsOf(a.speciesId, b.speciesId);
    const play = duoPlayOf(attrs[0], attrs[1]);
    if (!play) return null;
    // 役：気を引く役の部位を持つほうが lead（同じ部位どうしは a が lead）
    const leadIsA = play.lead === play.strike ? true : attrs[0] === play.lead;
    return { play, lead: leadIsA ? a : b, strike: leadIsA ? b : a };
  },

  /** 段取りの前振り（beats）を予約する。返り値：前振りの長さ（秒） */
  duoPrelude(combo) {
    const { play, lead, strike } = combo;
    let end = 0;
    for (const beat of play.beats) {
      end = Math.max(end, beat.at);
      this.later(beat.at, () => {
        if (this.defeated) return;
        const who = beat.who === 'lead' ? [lead] : beat.who === 'strike' ? [strike] : [lead, strike];
        if (beat.act) this.duoBeat(beat.act, beat.who === 'both' ? lead : who[0], combo);
        const talker = beat.who === 'both' ? lead : who[0];
        if (beat.say && this.exp.units.includes(talker)) this.speak(talker, beat.say);
      });
    }
    return end + 0.7;
  },

  // ---- 位置取り ----
  duoCells() {
    const hero = this.exp.hero;
    let { dx, dy } = hero.dir ?? { dx: 0, dy: 1 };
    if (!dx && !dy) dy = 1;
    return {
      front: { x: hero.tx + dx, y: hero.ty + dy },
      behind: { x: hero.tx - dx, y: hero.ty - dy },
      left: { x: hero.tx - dy, y: hero.ty + dx },
      right: { x: hero.tx + dy, y: hero.ty - dx }
    };
  },

  /** その子を、そのマスへ（空いていれば）。すっと滑る光の筋 */
  duoPlace(u, cell) {
    if (!u || !cell || !this.exp.units.includes(u)) return false;
    if (u.tx === cell.x && u.ty === cell.y) return true;
    if (!this.exp.map.isWalkable(cell.x, cell.y) || this.exp.unitAt(cell.x, cell.y)) return false;
    const from = this.body(u);
    u.moveTo(cell.x, cell.y);
    u.fromX = u.tx;
    u.fromY = u.ty;
    const hero = this.exp.hero;
    u.setDir(hero.tx - u.tx, hero.ty - u.ty);
    this.exp.refresh();
    const th = this.theme(u);
    this.fx({ type: 'flow', from, to: this.body(u), shape: 'streak', colors: [th.main, th.glow], count: 12, life: 0.3, spanSec: 0.12, arc: 30, size: [6, 11], glow: true });
    return true;
  },

  /** 段取りの一つの動き */
  duoBeat(act, u, combo) {
    if (!this.exp.units.includes(u)) return;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const th = this.theme(u);
    const ub = () => this.body(u);
    const cells = this.duoCells();
    const other = u === combo.lead ? combo.strike : combo.lead;
    const gazeTo = () => this.fx({ type: 'flow', from: { x: hb.x, y: hy }, to: this.head(u), shapes: ['eye', 'heartLine'], colors: [th.main, '#ffd6ec'], count: 6, life: 0.6, spanSec: 0.3, arc: 20, size: [6, 9], glow: true });
    switch (act) {
      case 'sway': {
        // 胸を揺らして、目を奪う
        const b = ub();
        for (let i = 0; i < 3; i++) this.fx({ type: 'ring', delay: i * 0.15, x: b.x + (i % 2 ? 10 : -10), y: b.y - 34, r: 28, squash: 0.6, color: th.main, width: 4, alpha: 0.8, life: 0.35 });
        this.fx({ type: 'burst', x: b.x, y: b.y - 34, shapes: ['bubble', 'heart'], colors: [th.main, th.glow, '#ffffff'], count: 14, speed: [40, 120], size: [5, 10], life: 0.8, gravity: -40, glow: true });
        this.fx({ type: 'callout', x: b.x, y: this.head(u).y - 30, text: 'ゆさっ♡', color: th.main, size: 24, life: 0.9, wobble: 0.15 });
        gazeTo();
        this.emit('se', { id: 'pafuBounce', tx: u.tx, ty: u.ty, gain: 0.7 });
        break;
      }
      case 'showHip': {
        const b = ub();
        this.fx({ type: 'callout', x: b.x + 20, y: b.y - 10, text: 'ふりっ♡', color: th.main, size: 22, life: 0.9, wobble: 0.15 });
        this.fx({ type: 'burst', x: b.x, y: b.y - 6, shapes: ['heart', 'petal'], colors: [th.main, th.glow], count: 12, speed: [40, 120], size: [5, 9], life: 0.8, gravity: -30, glow: true });
        gazeTo();
        this.emit('se', { id: 'hipBounce', tx: u.tx, ty: u.ty, gain: 0.7 });
        break;
      }
      case 'legShow': {
        const b = ub();
        this.fx({ type: 'callout', x: b.x, y: b.y + 10, text: 'すっ……♡', color: th.main, size: 20, life: 0.9 });
        this.fx({ type: 'burst', x: b.x, y: b.y + 20, shapes: ['ribbon', 'heart'], colors: [th.main, th.glow], count: 10, speed: [30, 90], size: [5, 9], life: 0.8, gravity: -20 });
        gazeTo();
        this.emit('se', { id: 'heelStep', tx: u.tx, ty: u.ty, gain: 0.7 });
        break;
      }
      case 'blowKiss':
        this.fx({ type: 'heartProjectile', from: this.head(u), to: { x: hb.x, y: hy }, durSec: 0.5, arcPx: 60, size: 1.2 });
        gazeTo();
        this.emit('se', { id: 'kissAir', tx: u.tx, ty: u.ty, gain: 0.7 });
        break;
      case 'wave':
        this.fx({ type: 'sparkle', x: ub().x, y: this.head(u).y, color: th.main });
        this.fx({ type: 'callout', x: ub().x, y: this.head(u).y - 30, text: 'おいで♡', color: th.main, size: 20, life: 0.9 });
        break;
      case 'behind':
        this.duoPlace(u, cells.behind) || this.duoPlace(u, cells.left) || this.duoPlace(u, cells.right);
        this.fx({ type: 'ring', delay: 0.2, x: hb.x, y: hb.y - 20, r: 60, squash: 0.6, color: th.main, width: 6, alpha: 0.7, life: 0.5 });
        this.emit('se', { id: 'backAttack', tx: u.tx, ty: u.ty, gain: 0.7 });
        break;
      case 'front':
        this.duoPlace(u, cells.front) || this.duoPlace(u, cells.left) || this.duoPlace(u, cells.right);
        break;
      case 'sides':
        this.duoPlace(combo.lead, cells.right);
        this.duoPlace(combo.strike, cells.left);
        break;
      case 'frontBack':
        this.duoPlace(combo.lead, cells.front);
        this.duoPlace(combo.strike, cells.behind);
        break;
      case 'blindfold':
        this.fx({ type: 'wash', color: '#0c0008', alpha: 0.55, mode: 'full', life: 2.6, inSec: 0.15 });
        this.fx({ type: 'callout', x: hb.x, y: hy - 70, text: 'だーれだ♡', color: th.main, size: 30, life: 1.4, wobble: 0.08 });
        this.emit('se', { id: 'whisperPosho', tx: u.tx, ty: u.ty, gain: 0.8 });
        break;
      case 'trip':
        this.fx({ type: 'impact', x: hb.x, y: hb.y + 24, size: 40 });
        this.fx({ type: 'callout', x: hb.x, y: hb.y + 10, text: 'すてんっ', color: '#ffd6ec', size: 20, life: 0.9 });
        this.fx({ type: 'shake', power: 1.0 });
        this.emit('anim', { unit: hero, tag: 'hit' });
        this.emit('se', { id: 'thud', tx: hero.tx, ty: hero.ty, gain: 0.7 });
        break;
      case 'grabHand':
        this.fx({ type: 'ring', x: hb.x, y: hb.y - 20, r: 26, color: th.main, width: 5, alpha: 0.9, life: 0.4 });
        this.fx({ type: 'flow', from: { x: hb.x, y: hb.y - 20 }, to: this.head(u), shapes: ['heart', 'dot'], colors: [th.main, '#ffd6ec'], count: 8, life: 0.5, size: [4, 7], glow: true });
        this.emit('se', { id: 'lockClick', tx: u.tx, ty: u.ty, gain: 0.7 });
        break;
      case 'bury':
        this.fx({ type: 'wash', color: th.main, alpha: 0.3, mode: 'full', life: 1.6, inSec: 0.2 });
        this.fx({ type: 'hearts', x: hb.x, y: hy, count: 10, size: 1.0 });
        this.emit('se', { id: 'pafuDrain', tx: u.tx, ty: u.ty, gain: 0.7 });
        break;
      case 'sit':
        this.fx({ type: 'impact', x: hb.x, y: hb.y - 10, size: 70 });
        this.fx({ type: 'speedLines', color: th.main, count: 50, alpha: 0.5 });
        this.fx({ type: 'shake', power: 1.4 });
        this.emit('se', { id: 'dokkan', tx: u.tx, ty: u.ty, gain: 0.7 });
        break;
      default:
        break;
    }
    void other;
  },

  // ---- 永続デバフ（連携に成功させられた） ----
  duoMarkStage(id) {
    return this.p.debuffs.duoMarks?.[id] ?? 0;
  },

  /** 前は「成功させられた段取りの永続デバフが深くなる」だった。永続デバフは果てたときだけ付くので、何もしない */
  duoMarkUp() {
    return 0;
  },

  duoMarkUpOld(play) {
    const D = this.B.duo;
    const d = this.p.debuffs;
    d.duoMarks ??= {};
    const before = d.duoMarks[play.id] ?? 0;
    if (before >= D.maxStage) return before;
    const stage = before + 1;
    d.duoMarks[play.id] = stage;
    const label = play.mark.label;
    this.emit('log', 'duoMarkUp', { label, stage, desc: play.mark.desc });
    this.deepenDebuff(`duo:${play.id}`, label);
    const hb = this.body(this.exp.hero);
    this.fx({ type: 'callout', delay: 0.8, x: hb.x, y: this.head(this.exp.hero).y - 90, text: `永続デバフ「${label}」${stage > 1 ? `が深まった（${stage} 段）` : 'を刻まれた'}`, color: '#ff4fa3', size: 22, life: 2.2, wobble: 0.06 });
    this.emit('persist');
    return stage;
  },

  /** その子に吸われる量の倍率（刻まれた連携の永続デバフのうち、その子の部位に当たる、いちばん重いもの） */
  duoAttrMul() {
    return 1;
  },

  duoAttrMulOld(u) {
    const D = this.B.duo;
    const marks = this.p?.debuffs?.duoMarks;
    if (!D || !marks || !u?.speciesId) return 1;
    const attrs = charmAttrsOf(u.speciesId);
    let best = 0;
    for (const [id, stage] of Object.entries(marks)) {
      const m = DUO_MARKS[id];
      if (m && stage > best && m.attrs.some((a) => attrs.includes(a))) best = stage;
    }
    return 1 + D.attrPer * best;
  }
};
