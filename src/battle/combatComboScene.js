// File: src/battle/combatComboScene.js
// Combat のメソッド群：組み合わせ技の場面（2026-12-04。data/comboScenes.js）
//   技の最中：一撃ごとに増える数（泡・罪・熱……）と、場面を進める掛け合い
//   技のあと：余韻のイベント（数ターン。足もとの床が光って残る・ターンごとの効果・台詞）。exp.comboAfters
//   主人公はしゃべらない・勝手に歩かせない（寄ってくるのは女の子）。画面は揺らさない・点滅させない
import { chebyshev } from '../dungeon/gridMath.js';
import { COMBO_SCENES } from '../data/comboScenes.js';
import { COMBO_BY_ID2 } from '../data/girlCombos.js';

const alive = (c, u) => u && u.kind === 'enemy' && u.hp > 0 && c.exp.units.includes(u);

export const comboSceneMethods = {
  /** その組み合わせ技の場面（無ければ null） */
  comboScene(combo) {
    const id = this.comboEntry?.(combo)?.id;
    return id ? COMBO_SCENES[id] ?? null : null;
  },

  /** 技の始まり：画面のふちの色・数を 0 から */
  comboSceneStart(combo) {
    const S = this.comboScene(combo);
    if (!S) return;
    combo.scene = { n: S.counter?.start ?? 0, a: 0, b: 0 };
    this.emit('se', { id: 'girlClaim', gain: 1, params: { k: 0.8 } });   // 2026-12-07：音の足りなかった場面
    if (S.edge) this.fx({ type: 'wash', color: S.edge, alpha: 0.18, mode: 'edge', life: 2.6, inSec: 0.4 });
  },

  /** 一撃ごと：数が増える（主人公の頭の上に、小さく）・掛け合いの台詞 */
  comboSceneHit(combo, i) {
    const S = this.comboScene(combo);
    const st = combo.scene;
    if (!S || !st) return;
    const units = this.comboUnits(combo);
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const C = S.counter;
    if (C) {
      let text;
      if (C.duel) {   // 胸くらべ：交互に点が入る
        if (i % 2) st.b += C.per; else st.a += C.per;
        text = C.text.replace('{a}', st.a).replace('{b}', st.b);
      } else {
        st.n = Math.min(C.max ?? Infinity, st.n + C.per);
        text = C.text.replace('{n}', C.fixed != null ? st.n.toFixed(C.fixed) : Math.round(st.n));
      }
      this.fx({ type: 'callout', delay: 0.15, x: hb.x, y: this.head(hero).y - 70, text, color: S.edge ?? '#ffd6ec', size: 16, life: 0.8, rise: 6 });
    }
    const line = S.lines?.[i];
    if (line) {
      const u = units[line[0]] ?? units[0];
      this.later(0.2, () => { if (alive(this, u)) this.speak(u, line[1]); });
    }
  },

  /** 決めのあと：余韻のイベントが始まる（同じ組の余韻は、重ねずに延ばす） */
  comboSceneFinish(combo) {
    const S = this.comboScene(combo);
    const A = S?.after;
    if (!A || this.defeated) return;
    const E = this.comboEntry(combo);
    const units = this.comboUnits(combo);
    const ex = this.exp;
    const hero = ex.hero;
    ex.comboAfters = (ex.comboAfters ?? []).filter((q) => q.id !== E.id);
    const tiles = [];
    if (A.r != null) {
      for (let dy = -A.r; dy <= A.r; dy++) for (let dx = -A.r; dx <= A.r; dx++) {
        const x = hero.tx + dx;
        const y = hero.ty + dy;
        if (ex.map.isWalkable(x, y)) tiles.push({ x, y });
      }
    }
    ex.comboAfters.push({ id: E.id, name: A.name, color: A.color, tiles, owners: units.map((u) => u.id), left: A.turns, turn: 0 });
    const hb = this.body(hero);
    this.later(1.4, () => {
      this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 205, text: `――${A.name}（${A.turns} ターン）`, color: A.color, size: 20, life: 2.2, wobble: 0.03 });
      const [w, t] = A.start ?? [];
      const u = units[w ?? 0];
      if (t && alive(this, u)) this.speak(u, t);
      this.emit('log', 'girlNote', { text: `${E.name}の余韻：「${A.name}」が ${A.turns} ターン続く` });
    });
  },

  /** 余韻のイベント：ターンごと（comboTurn から） */
  comboAfterTurn() {
    const ex = this.exp;
    const list = ex?.comboAfters;
    if (!list?.length) return;
    const hero = ex.hero;
    for (const af of [...list]) {
      const S = COMBO_SCENES[af.id];
      const A = S?.after;
      const units = af.owners.map((id) => ex.units.find((u) => u.id === id));
      if (!A || !units.some((u) => alive(this, u))) { ex.comboAfters = ex.comboAfters.filter((q) => q !== af); continue; }
      af.left -= 1;
      af.turn += 1;
      if (!this.bound && !this.solo && !this.defeated) {
        const inZone = af.tiles.some((t) => t.x === hero.tx && t.y === hero.ty);
        for (const f of A.each ?? []) this.comboAfterEffect(af, f, units, inZone);
        const line = A.lines?.[(af.turn - 1) % (A.lines.length || 1)];
        if (line) {
          const u = this.comboAfterWho(af, line[0], units);
          if (alive(this, u)) this.speak(u, line[1]);
        }
      }
      if (af.left <= 0) {
        ex.comboAfters = ex.comboAfters.filter((q) => q !== af);
        const [w, t] = A.end ?? [];
        const u = units[w ?? 0];
        if (t && alive(this, u)) this.speak(u, t);
        this.emit('log', 'girlNote', { text: `「${A.name}」が終わった` });
      }
    }
  },

  /** who：番号か 'alt'（ターンごとに交代）。その子が倒れていたら、もう一人 */
  comboAfterWho(af, who, units) {
    const k = who === 'alt' ? af.turn % units.length : who ?? 0;
    const u = units[k];
    return alive(this, u) ? u : units.find((q) => alive(this, q)) ?? null;
  },

  comboAfterEffect(af, f, units, inZone) {
    if (f.inZone && !inZone) return;
    if (f.chance != null && Math.random() >= f.chance) return;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const say = (text, color = af.color) => text && this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 120, text, color, size: 17, life: 1.6 });
    const combo = { entry: COMBO_BY_ID2[af.id], def: { name: af.name }, a: units[0], b: units[1] };
    switch (f.do) {
      case 'drain': {
        const u = this.comboAfterWho(af, f.who, units);
        if (u) this.gimmickDrain(u, f.rate, f.attr ?? null, af.name);
        say(f.text);
        break;
      }
      case 'atom':
        this.comboAtom(combo, f.f);
        say(f.text);
        break;
      case 'approach': {
        const u = this.comboAfterWho(af, f.who, units);
        if (!u) break;
        u.lured = true;
        for (let k = 0; k < (f.steps ?? 2) && chebyshev(u.tx, u.ty, hero.tx, hero.ty) > 1; k++) this.exp.stepTowardUnit?.(u, hero);
        this.exp.refresh?.();
        say(f.text);
        break;
      }
      case 'lureNear': {
        let n = 0;
        for (const u of this.exp.units) if (u.kind === 'enemy' && u.hp > 0 && !u.lured && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= (f.range ?? 5)) { u.lured = true; n += 1; }
        if (n) say(f.text);
        break;
      }
      case 'swallowZone': {
        const u = this.comboAfterWho(af, f.who, units);
        if (!u) break;
        let n = 0;
        for (const s of [...(this.spills?.() ?? [])]) if (af.tiles.some((t) => t.x === s.x && t.y === s.y)) { this.spillPick(u, s); n += 1; }
        if (n) this.fx({ type: 'callout', x: this.body(u).x, y: this.head(u).y - 60, text: `床のこぼれを、${n} つ飲み込まれた……もう戻らない`, color: af.color, size: 16, life: 1.6 });
        if (n) this.emit('se', { id: 'spillGulp', tx: u.tx, ty: u.ty, gain: 0.8 });   // 2026-12-11：SE（前は無音）
        break;
      }
      case 'obey': {
        const t = this.exp.turnCount ?? 0;
        const waited = this.exp.lastWaitTurn != null && t - this.exp.lastWaitTurn <= 1;
        for (const g of (waited ? f.good : f.bad) ?? []) this.comboAfterEffect(af, g, units, inZone);
        say(waited ? f.goodText : f.badText, waited ? '#ffd36b' : '#ff4f7a');
        break;
      }
      default:
        break;
    }
  }
};
