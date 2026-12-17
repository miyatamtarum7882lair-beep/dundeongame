// File: src/battle/combatBreath.js
// Combat のメソッド群：深呼吸（2026-12-09）。勇者のスキルウェブ（data/heroWeb.js の「深呼吸」。拠点の強化 deepBreath）で覚える。
//   ・ターンを使わずに、我慢が少し戻る。クールダウンは主人公のターン数（currentRun.skillCd.deepBreath。skillTick で減る）
//   ・限界のあいだも押せるが、息が整わず、何も戻らない（限界の決まりを壊さない）
//   ・甘い香りの中（看板の香りの霧・香りの領域・場の霧・魂の残り香）で吸うと、香りを胸いっぱいに吸いこんでしまう：
//     戻らず、我慢が削られ、濃くなり、ぼうっとする（誘惑）
//   ・拘束の最中に吸うと、あの子の匂いを吸いこんでしまう：戻らず、もがいた分が抜け、吸われる間隔が詰まる
//   数値は balance.deepBreath（仮）
import { chebyshev } from '../dungeon/gridMath.js';

const DB = (c) => c.B.deepBreath ?? {};
const pick = (a) => a[Math.floor(Math.random() * a.length)];

// 女の子の台詞（深呼吸を見とがめる）
const LINES = {
  scent: ['あ、深呼吸した♡ ……ぜんぶ、吸いこんじゃったね', 'ふふ、いい匂いでしょ？ もっと吸って♡', '落ち着こうとしたの？ ……逆効果だよ♡', '息、整えたかったんだよね？ ……ぜんぶ、わたしの香りなのに', 'すう〜って、深く吸ったね♡ ……顔、とろけてる', 'わかってて吸ったでしょ。……ほんとは、嗅ぎたかったんだ'],
  bound: ['深呼吸？ ……わたしの匂いで、胸いっぱいにしたいんだ♡', 'すう〜って……ふふ、首すじの匂い、おいしい？', 'ほら、もう一回吸って？ ……力、抜けちゃうね♡', 'こんなに近くで深呼吸したら……落ち着くわけ、ないのにね', '吸うたびに、わたしの匂いで、いっぱいになっていくね', 'はい、吐いて……吸って♡ ……どんどん、ゆるんでく']
};

export const breathMethods = {
  /** 覚えているか（勇者のウェブ「深呼吸」） */
  breathKnown() {
    return (this.p?.baseUpgrades?.deepBreath ?? 0) > 0;
  },

  /** いま吸うと、どうなるか：'bound'・'scent'・'limit'・'calm'（ふつう） */
  breathMode() {
    if (this.bound) return 'bound';
    if (this.breathScent()) return 'scent';
    if (this.limitOn?.()) return 'limit';
    return 'calm';
  },

  /** 主人公のまわりの甘い香り（{ owner, color, label }。無ければ null） */
  breathScent() {
    const hero = this.exp?.hero;
    if (!hero) return null;
    const own = (id) => this.exp.units.find((u) => u.id === id && u.kind === 'enemy' && u.hp > 0) ?? null;
    for (const t of this.terrain?.() ?? []) {
      const scent = t.kind === 'scent' || (t.kind === 'domain' && t.domain === 'scent');
      if (scent && t.cx != null && chebyshev(t.cx, t.cy, hero.tx, hero.ty) <= (t.r ?? 1)) return { owner: own(t.owner), color: t.color ?? '#ff9fd0', label: t.label ?? '甘い香り' };
    }
    for (const h of this.hazards?.() ?? []) {
      if (h.kind === 'zone' && h.zone === 'mist' && this.zoneContains?.(h, hero.tx, hero.ty)) return { owner: own(h.owner), color: h.color ?? '#ff9fd0', label: h.label ?? '甘い霧' };
    }
    const tile = (this.exp.specialTiles ?? []).find((s) => s.kind === 'soulScent' && s.x === hero.tx && s.y === hero.ty && (s.untilTurn ?? Infinity) >= (this.exp.turnCount ?? 0));
    if (tile) return { owner: null, color: tile.color ?? '#ff7ac0', label: `${tile.name}の残り香` };
    return null;
  },

  /** あと何ターンで吸えるか */
  breathWait() {
    return Math.max(0, this.save.currentRun?.skillCd?.deepBreath ?? 0);
  },

  breathCooldown() {
    return Math.max(1, Math.round(DB(this).cooldown ?? 12));
  },

  /** 吸えないなら、その理由（吸えるなら null）。限界・香り・拘束では、吸える（効き目が違うだけ） */
  breathBlocked() {
    if (!this.breathKnown()) return 'まだ「深呼吸」を覚えていない（拠点の祭壇・勇者のウェブで開く）';
    if (!this.exp?.hero || this.exp.base) return '今は使えない';
    if (this.defeated || this.exp.defeatSeq) return '今は使えない';
    if (this.climax?.isClimax?.()) return '果てている最中は、息を整えられない';
    if (this.solo || this.encore) return '今は使えない';
    const bound = this.bound;
    if (bound) {
      if (bound.defeatShow) return '今は使えない';
      if (bound.breathUsed) return 'この拘束では、もう深呼吸した';
    } else {
      const sealed = this.heroSealed?.() ?? 0;
      if (sealed) return `${this.save.currentRun.heroSeal.label}で、スキルが使えない（あと ${sealed} ターン）`;
      const wait = this.breathWait();
      if (wait > 0) return `深呼吸は、あと ${wait} ターンで使える`;
      if (this.breathMode() === 'calm' && this.hs.mp >= this.hs.maxMp) return '我慢は満タン';
    }
    return null;
  },

  /**
   * 深呼吸（ターンを使わない）。吸えなかったら理由の文字列、吸えたら null。
   *   呼ぶ側（main.js）は、主人公の番（敵の番・演出の最中ではない）か、拘束の最中にだけ呼ぶ
   */
  heroBreath() {
    const why = this.breathBlocked();
    if (why) return why;
    const run = this.save.currentRun;
    const mode = this.breathMode();
    run.skillCd ??= {};
    run.skillCd.deepBreath = this.breathCooldown();
    if (this.bound) this.bound.breathUsed = true;   // 拘束 1 回につき 1 度（拘束のあいだは、ターンが進まないので）
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    this.fx({ type: 'callout', x: hb.x, y: hy - 56, text: '〜 深呼吸', color: '#bfe8ff', size: 20, life: 1.0, wobble: 0.04 });
    if (mode === 'bound') this.breathBound(hero, hb, hy);
    else if (mode === 'scent') this.breathInScent(hero, hb, hy, this.breathScent());
    else if (mode === 'limit') this.breathLimit(hero, hb, hy);
    else this.breathCalm(hero, hb, hy);
    this.emit('log', 'girlNote', { text: { calm: '深呼吸：息を整えた', limit: '深呼吸：……息が、整わない（何も戻らなかった）', scent: '深呼吸：甘い香りを、胸いっぱいに吸いこんでしまった', bound: '深呼吸：あの子の匂いを、胸いっぱいに吸いこんでしまった' }[mode] });
    this.emit('breath', { mode });
    this.emit('persist');
    return null;
  },

  /** ふつう：吸って、吐く。我慢が戻る */
  breathCalm(hero, hb, hy) {
    const D = DB(this);
    this.fx({ type: 'ring', x: hb.x, y: hb.y - 20, r: 26, color: '#bfe8ff', width: 3, alpha: 0.8, life: 0.7 });
    this.fx({ type: 'ring', delay: 0.55, x: hb.x, y: hb.y - 20, r: 70, color: '#e6f6ff', width: 5, alpha: 0.7, life: 0.9 });
    this.fx({ type: 'swirl', x: hb.x, y: hy - 4, shapes: ['dot'], colors: ['#e6f6ff', '#bfe8ff'], count: 14, r0: 70, r1: 6, turns: 0.6, life: 0.55, size: [2, 4] });   // 吸う
    this.fx({ type: 'burst', delay: 0.6, x: hb.x, y: hy - 4, shapes: ['dot'], colors: ['#ffffff', '#bfe8ff'], count: 12, speed: [30, 90], size: [2, 4], life: 0.8, gravity: -20 });   // 吐く
    this.fx({ type: 'callout', delay: 0.3, x: hb.x, y: hy - 84, text: '（すう……はぁ……）', color: '#dff3ff', size: 16, life: 1.3, rise: 8 });
    this.emit('se', { id: 'breathCalm' });
    this.heroMpGain(this.hs.maxMp * (D.mpRate ?? 0.15));
  },

  /** 限界：吸おうとしても、息が震えて整わない。何も戻らない */
  breathLimit(hero, hb, hy) {
    this.fx({ type: 'ring', x: hb.x, y: hb.y - 20, r: 30, color: '#ff9fd0', width: 3, alpha: 0.7, life: 0.5 });
    this.fx({ type: 'burst', delay: 0.25, x: hb.x, y: hy - 4, shapes: ['heart', 'dot'], colors: ['#ff9fd0', '#ffd6ec'], count: 7, speed: [20, 60], size: [3, 6], life: 0.9, gravity: -10 });
    this.fx({ type: 'callout', delay: 0.25, x: hb.x, y: hy - 84, text: '（すう……っ、は……ぁ……息が、整わない……）', color: '#ffb3d9', size: 16, life: 1.6, rise: 6 });
    this.fx({ type: 'damage', delay: 0.5, x: hb.x, y: hy - 26, text: '我慢 +0', style: 'mp' });
    this.emit('se', { id: 'breathFail' });
  },

  /** 香りの中：甘い香りを、胸いっぱいに吸いこんでしまう */
  breathInScent(hero, hb, hy, sc) {
    const S = DB(this).scent ?? {};
    const color = sc?.color ?? '#ff9fd0';
    this.fx({ type: 'wash', color, alpha: 0.28, mode: 'full', life: 1.4, inSec: 0.35 });
    this.fx({ type: 'swirl', x: hb.x, y: hy - 4, shapes: ['heart', 'heartLine', 'dot'], colors: [color, '#ffd6ec', '#ffffff'], count: 26, r0: 130, r1: 4, turns: 1.1, life: 0.9, size: [3, 8], glow: true });   // 香りが、鼻と口へ吸いこまれる
    this.fx({ type: 'cloud', from: { x: hb.x, y: hb.y - 30 }, colors: [color, '#ffd6ec'], count: 12, r: [18, 56], life: 1.4 });
    this.fx({ type: 'burst', delay: 0.9, x: hb.x, y: hy - 10, shapes: ['heart'], colors: [color, '#ffffff'], count: 10, speed: [40, 110], size: [5, 10], life: 1.0, gravity: -40, glow: true });
    this.fx({ type: 'callout', delay: 0.5, x: hb.x, y: hy - 86, text: '（すう〜…………♡ あまい……頭の奥まで、香りが……）', color, size: 17, life: 1.9, rise: 8 });
    this.emit('se', { id: 'breathScent' });
    this.emit('drainPulse', { strength: 0.5 });
    if (S.density) this.addDensity?.(S.density);
    if (S.temptTurns) this.handleEvents?.(this.conditions.addStatus('tempted', S.temptTurns), sc?.owner ?? null, null);
    const owner = sc?.owner && this.exp.units.includes(sc.owner) ? sc.owner : null;
    if (owner) {
      this.speak?.(owner, pick(LINES.scent));
      this.webDeed?.(owner, 'accept');   // 自分から吸いこんだ：その子のウェブが進む
    }
    this.gimmickDrain?.(owner, S.mpRate ?? 0.06, null, sc?.label ?? '甘い香り', { noFinish: !owner });
    this.fallSting?.(0.3, 'choice');   // 分かっていて吸った：少しだけ堕ちる
  },

  /** 拘束の最中：あの子の匂いを、胸いっぱいに吸いこんでしまう */
  breathBound(hero, hb, hy) {
    const S = DB(this).bound ?? {};
    const bound = this.bound;
    const b = bound.binders[0];
    const u = b?.unit;
    const color = u ? this.theme(u).main : '#ff9fd0';
    this.fx({ type: 'wash', color, alpha: 0.32, mode: 'full', life: 1.6, inSec: 0.3 });
    if (u) this.fx({ type: 'flow', from: this.head(u), to: { x: hb.x, y: hy - 4 }, shapes: ['heart', 'heartLine', 'dot'], colors: [color, '#ffd6ec', '#ffffff'], count: 22, life: 0.8, spanSec: 0.6, arc: 30, size: [3, 8], glow: true });
    this.fx({ type: 'swirl', x: hb.x, y: hy - 4, shapes: ['heart', 'dot'], colors: [color, '#ffffff'], count: 18, r0: 90, r1: 4, turns: 1.2, life: 0.9, size: [3, 7], glow: true });
    this.fx({ type: 'callout', delay: 0.45, x: hb.x, y: hy - 90, text: '（すう……っ♡ あの子の匂いで、胸がいっぱいに……力が、抜けて……）', color, size: 17, life: 2.0, rise: 8 });
    this.emit('se', { id: 'breathBound' });
    this.emit('drainPulse', { strength: 0.7 });
    // もがいた分が抜ける・あきらめに傾く・吸われる間隔が詰まる
    bound.escapeProgress = Math.floor((bound.escapeProgress ?? 0) * (S.escapeKeep ?? 0.4));
    bound.surrenderRate = Math.min(1, (bound.surrenderRate ?? 0) + (S.surrender ?? 0.1));
    for (const x of bound.binders) x.surgeSec = Math.max(x.surgeSec ?? 0, S.surgeSec ?? 3);
    this.refreshBoundRequirement?.();
    if (u) {
      this.speak?.(u, pick(LINES.bound));
      this.webDeed?.(u, 'accept');
    }
    this.fallSting?.(0.4, 'choice');
  }
};
