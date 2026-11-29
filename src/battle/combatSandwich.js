// File: src/battle/combatSandwich.js
// こすり合わせの、二人の間（2026-11-29。battle/pairBond.js）。
//   こすり合わせている二人の、両方の隣の空いた床に「間に入る♡」の印。主人公が自分からそこへ歩くと、
//   イベント「プレイヤーを挟んでこすり合わせ」：二人に前後から挟まれて、こすり合わせの真ん中にされる（果てない）。
//   ・こすり合わせが一気に進み、そのまま完遂。二人はふつうより大きく強くなる（組み合わせの二人は、さらに）
//   ・組み合わせの二人（data/girlCombos.js）は、その組の効果（デバフ・しくみ・まき散らし など）がかかる
//   ・組み合わせでない二人は、こすり合わせた部位ごとの効果（口：魅了・胸：依存・尻：動けない・脚：まき散らし・手：弱点の共有）
//   誘いに乗るのは、損しかない（主人公はしゃべらない。気持ちは女の子が代わりに言う）
import { ENEMIES_BY_ID, ATTRS } from '../data/enemies.js';
import { chebyshev } from '../dungeon/gridMath.js';
import { membersOf, rubLabelOf, rubComboOf } from './pairBond.js';
import { enemyLevelUp } from './enemyStats.js';


// 組み合わせの効果のうち、挟まれているときにかけるもの（場所の要るもの・拘束しなおすものは除く）
const SAFE = new Set(['status', 'weak', 'meter', 'spill', 'shrink', 'pick', 'swallow', 'expTo', 'web', 'power', 'density', 'gold', 'steal', 'blind']);
// 組み合わせでない二人：部位ごとの効果
const ATTR_FX = {
  mouth: { status: 'charmed', text: '唇で両側から……魅了された' },
  bust: { status: 'dependent', text: '胸に挟まれて……依存' },
  hip: { status: 'pinned', text: 'お尻に挟まれて……動けない' },
  foot: { spill: 2, text: '脚に絡めとられて……こぼれた' },
  hand: { status: 'feinted', text: '指をからめられて……目が離せない' }
};
const LINES = {
  in: ['あ、自分から来た♡ ……真ん中、空けといてあげたの', 'いらっしゃい♡ 二人の間、あったかいでしょ？'],
  beat: ['ほら、前からも♡', 'うしろからも♡', '真ん中、とけちゃいそう？', '挟まれて、うれしいんだ♡', 'もっと、ぎゅってしてあげる', '二人ぶん、感じて？'],
  out: ['……ふふ、果てさせてあげない♡ ぜんぶ、わたしたちのものにしただけ', 'ありがと♡ おかげで、二人とも、こんなに強くなっちゃった']
};

export const sandwichMethods = {
  /** 二人の間に入れるマス：二人の両方の隣・空いた床（主人公にいちばん近いもの）。主人公から遠ければ null */
  sandwichTile(pair) {
    const S = this.B.pairBond?.sandwich;
    if (!S || !pair || pair.mock || pair.afterglow || this.bound || this.solo || this.defeated) return null;
    const { a, b } = pair;
    const hero = this.exp.hero;
    if (Math.min(chebyshev(a.tx, a.ty, hero.tx, hero.ty), chebyshev(b.tx, b.ty, hero.tx, hero.ty)) > S.markRange) return null;
    const map = this.exp.map;
    let best = null;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const x = a.tx + dx;
      const y = a.ty + dy;
      if ((!dx && !dy) || chebyshev(x, y, b.tx, b.ty) !== 1) continue;
      if (!map.isWalkable(x, y) || (this.exp.unitAt(x, y) && !(x === hero.tx && y === hero.ty))) continue;
      const st = map.stairs;
      if (st && st.x === x && st.y === y) continue;
      const d = chebyshev(x, y, hero.tx, hero.ty);
      if (!best || d < best.d) best = { x, y, d };
    }
    return best;
  },

  /** 間に入る印が、はじめて見えた：印の上に「ここへ歩くと」・ログに説明（2026-11-29） */
  sandwichHint(pair) {
    const t = this.sandwichTile(pair);
    if (!t || !this.exp.map.isVisible(t.x, t.y)) return;
    const T = this.B.tile.size;
    const x = t.x * T + T / 2;
    const y = t.y * T + T / 2;
    this.fx({ type: 'ring', x, y: y + 10, r: 34, squash: 0.45, color: '#ff4fa3', width: 4, alpha: 0.9, life: 1.2 });
    this.fx({ type: 'callout', x, y: y - 70, text: 'ここへ歩くと、二人の間に入る♡', color: '#ffd6ec', size: 17, life: 3.0 });
    this.emit('log', 'girlNote', { text: `${pair.a.name}と${pair.b.name}のあいだに「間に入る♡」の印。自分からそのマスへ歩くと、二人に挟まれる（果てないが、二人が強くなり、デバフがつく）` });
  },

  /** 主人公が歩いた（combatSignature.sigHeroStepped から）：間のマスなら、イベント */
  sandwichStep(x, y) {
    if (this.sandwich || this.bound || this.solo || this.defeated) return false;
    for (const pair of this.bonds?.active ?? []) {
      const t = this.sandwichTile(pair);
      if (t && t.x === x && t.y === y) return this.startSandwich(pair);
    }
    return false;
  },

  /** イベント「プレイヤーを挟んでこすり合わせ」（果てない） */
  startSandwich(pair) {
    const S = this.B.pairBond.sandwich;
    const { a, b } = pair;
    const E = pair.combo ?? null;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const ta = this.theme(a);
    const tb = this.theme(b);
    this.sandwich = { pair, beat: 0 };
    pair.sandwiching = true;
    a.setDir(hero.tx - a.tx, hero.ty - a.ty);
    b.setDir(hero.tx - b.tx, hero.ty - b.ty);
    hero.setDir(a.tx - hero.tx, a.ty - hero.ty);
    this.addLure?.(a, 'combo');
    this.addLure?.(b, 'combo');
    this.emit('anim', { unit: a, tag: 'skill_sexyPose' });
    this.emit('anim', { unit: b, tag: 'skill_sexyPose' });
    this.fx({ type: 'wash', color: ta.main, alpha: 0.3, mode: 'full', life: 1.4, inSec: 0.1 });
    this.fx({ type: 'callout', x: hb.x, y: hy - 190, text: 'プレイヤーを挟んでこすり合わせ', color: '#ff4fa3', size: 30, life: 2.6, wobble: 0.08 });
    this.fx({ type: 'callout', delay: 0.3, x: hb.x, y: hy - 152, text: E ? `組み合わせ「${E.name}」の、真ん中に……` : `${rubLabelOf(pair.attrs)}の、真ん中に……`, color: ta.main, size: 20, life: 2.4 });
    this.fx({ type: 'swirl', x: hb.x, y: hb.y - 30, shapes: E?.shapes ?? ['heart', 'heartLine'], colors: [ta.main, tb.main, '#ffd6ec'], count: 32, r0: 150, r1: 12, turns: 1.4, life: 1.2, size: [6, 11], glow: true });
    this.emit('se', { id: 'pairStart', tx: hero.tx, ty: hero.ty, gain: 1.2 });
    this.later(0.4, () => this.speak(a, E?.intro?.[0] ?? LINES.in[0]));
    this.later(1.0, () => this.speak(b, E?.intro?.[1] ?? LINES.in[1]));
    this.emit('log', 'girlNote', { text: `自分から、${a.name}と${b.name}のこすり合わせの間に入った……「プレイヤーを挟んでこすり合わせ」${E ? `（組み合わせ「${E.name}」）` : ''}` });
    for (let i = 0; i < S.beats; i++) this.later(1.2 + i * S.beatSec, () => this.sandwichBeat(pair, i));
    this.later(1.2 + S.beats * S.beatSec + 0.3, () => this.endSandwich(pair));
    return true;
  },

  /** 挟まれて、こすり合わされる 1 拍：前後から押し付けられ、我慢が少し削れ、濃くなる。こすり合わせが進む（果てない） */
  sandwichBeat(pair, i) {
    if (this.sandwich?.pair !== pair || this.defeated) return;
    const S = this.B.pairBond.sandwich;
    const E = pair.combo ?? null;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const mem = membersOf(pair).filter((u) => this.exp.units.includes(u));
    const k = (i + 1) / S.beats;
    this.sandwich.beat = i + 1;
    mem.slice(0, 2).forEach((u, j) => this.charmStrike?.(u, pair.attrs[j] ?? pair.attrs[0], { beats: 1, size: 1 + 0.3 * k, delay: j * 0.12, power: 1 + k, motion: 'smother' }));
    const ta = this.theme(pair.a);
    const tb = this.theme(pair.b);
    this.fx({ type: 'burst', x: hb.x, y: hb.y - 30, shapes: E?.shapes ?? ['heart', 'heartLine'], colors: [ta.main, tb.main, '#ffd6ec', '#ffffff'], count: 18 + Math.round(20 * k), speed: [80, 200 + 120 * k], size: [5, 10 + 4 * k], life: 1.0, gravity: -40, glow: true });
    this.fx({ type: 'ring', x: hb.x, y: hb.y - 20, r: 60 + 70 * k, squash: 0.7, color: i % 2 ? ta.main : tb.main, width: 5, alpha: 0.85, life: 0.6 });
    this.fx({ type: 'wash', color: i % 2 ? ta.main : tb.main, alpha: 0.12 + 0.12 * k, mode: 'edge', life: 0.5, inSec: 0.04 });
    if (i >= S.beats - 2) this.fx({ type: 'shake', power: 0.8 + k });
    const words = E?.texts ?? ['むにゅ♡', 'ぎゅっ♡', 'すりすり♡', 'ちゅっ♡', 'ぐりぐり♡'];
    this.fx({ type: 'callout', x: hb.x + (i % 2 ? 60 : -60), y: hy - 60 - 6 * i, text: words[i % words.length], color: i % 2 ? ta.main : tb.main, size: 22 + 8 * k, life: 1.2, wobble: 0.1 });
    this.emit('se', { id: 'pairRub', tx: hero.tx, ty: hero.ty, gain: 0.8 + 0.5 * k, params: { attr: pair.attrs[i % 2] ?? pair.attrs[0], progress: k } });
    // 果てない：我慢は、最大値の mpKeep より下がらない
    const keep = Math.max(this.mpFloor() + 1, Math.ceil(this.hs.maxMp * S.mpKeep));
    const loss = Math.max(0, Math.min(Math.round(this.hs.maxMp * S.mpPerBeat * (E ? S.comboMul : 1)), this.hs.mp - keep));
    if (loss > 0) {
      this.hs.mp -= loss;
      this.fx({ type: 'damage', delay: 0.15, x: hb.x, y: hy - 30, text: `我慢 -${loss}`, style: 'mp' });
    }
    const dg = this.addDensity?.(S.densityPerBeat * (E ? S.comboMul : 1));
    if (dg) this.densityPopup?.(dg, 1 + k);
    pair.elapsed += S.rubSecPerBeat;   // こすり合わせが、一気に進む
    if (i % 2 === 1 || i === S.beats - 1) {
      const lines = E?.chant?.length ? [...E.chant, ...LINES.beat] : LINES.beat;
      const u = mem[i % mem.length];
      if (u) this.speak(u, lines[Math.floor(Math.random() * lines.length)]);
    }
  },

  /** 挟み終わり：こすり合わせは完遂（ふつうより強く）。組み合わせの効果・部位ごとの効果。主人公は誘いに乗った（損だけ） */
  endSandwich(pair) {
    if (this.sandwich?.pair !== pair) return;
    const S = this.B.pairBond.sandwich;
    const E = pair.combo ?? null;
    this.sandwich = null;
    pair.sandwiching = false;
    if (this.defeated) return;
    const mem = membersOf(pair).filter((u) => this.exp.units.includes(u));
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const ta = this.theme(pair.a);
    // 二人が、ぐんと強くなる（組み合わせの二人は、さらに）
    const mul = E ? S.comboMul : 1;
    const gain = Math.round(S.levelGain * mul);
    for (const u of mem) {
      enemyLevelUp(u, gain, this.B);
      u.bondPower = Math.max(u.bondPower ?? 1, S.powerMul * mul);
      u.hp = u.maxHp;
    }
    pair.sandwichPower = S.powerMul * mul;
    while (pair.stage < (this.B.pairBond.stages?.length ?? 0)) { pair.stage += 1; this.bonds.applyStage(pair, pair.stage); }
    if (this.bonds.active.includes(pair)) this.bonds.complete(pair);
    // その組の効果
    const notes = [];
    if (E) {
      const combo = { entry: E, def: { name: E.name }, a: pair.a, b: pair.b, c: null };
      for (const f of E.fx ?? []) if (SAFE.has(f.do)) this.comboAtom(combo, f);
      this.comboBondGain?.(E, 'finish', mem);
      notes.push(`組み合わせ「${E.name}」の効果`);
    } else {
      for (const attr of new Set(pair.attrs)) {
        const A = ATTR_FX[attr];
        if (!A) continue;
        if (A.status) this.handleEvents(this.conditions.addStatus(A.status, S.statusTurns), pair.a, null);
        if (A.spill) this.spillFrom?.(pair.a, A.spill, { label: A.text });
        this.gainWeakness(attr, S.weakPct, { delay: 0.8 });
        notes.push(A.text);
      }
    }
    this.gainWeakness('tempt', S.temptPct, { delay: 1.2 });   // 自分から間に入った：誘惑に弱い
    this.fx({ type: 'callout', x: hb.x, y: hy - 175, text: `挟まれたまま、二人が強くなった……Lv+${gain}`, color: '#ffd36b', size: 22, life: 2.4, wobble: 0.06 });
    if (notes.length) this.fx({ type: 'callout', delay: 0.6, x: hb.x, y: hy - 140, text: notes.join('／'), color: ta.main, size: 17, life: 2.6 });
    this.later(0.5, () => { if (this.exp.units.includes(pair.a)) this.speak(pair.a, LINES.out[0]); });
    this.later(1.4, () => { if (this.exp.units.includes(pair.b)) this.speak(pair.b, LINES.out[1]); });
    this.emit('log', 'girlNote', { text: `「プレイヤーを挟んでこすり合わせ」が終わった（果てていない）。${mem.map((u) => u.name).join('と')}が Lv+${gain}・強さ ×${(S.powerMul * mul).toFixed(2)}。${notes.join('・')}` });
    this.emit('persist');
  },

  /** 組み合わせの二人のこすり合わせ：始めやすさの倍率（pairBond.tryStart から） */
  rubComboStartMul(a, b) {
    return rubComboOf(a.speciesId, b.speciesId) ? this.B.pairBond?.comboRub?.startMul ?? 1 : 1;
  },

  /** 主人公の名前の部位（ログ用） */
  attrLabel(attr) { return ATTRS[attr]?.label ?? attr; },
  /** その子の名前 */
  girlName(id) { return ENEMIES_BY_ID[id]?.name ?? id; }
};
