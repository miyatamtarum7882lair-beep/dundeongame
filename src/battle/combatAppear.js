// File: src/battle/combatAppear.js
// Combat のメソッド群：女の子が、いきなり現れた（2026-12-17）。
//   分身・召喚・呼ばれて駆けつけた子・罠から出てきた子など、階の途中で出てきた子に、約 2 秒の登場の演出と音をつける。
//   ・見た目（ui/dungeonView.js の appearFx）：床にハートの魔法陣が灯る → 光の柱が立つ → 柱の中で、細い姿から、ふわっと結ばれる
//   ・演出：魔法陣の輪・集まるハート・結ばれた瞬間のハートの弾け・名前の札（分身♡／召喚♡／〇〇が現れた♡）
//   ・音：girlAppear（core/enemySynth.js）
//   見えていない所で出た子（隠れた場所から駆けつける子）は、出さない。階の始まり（置かれた子）にも出さない（dungeon/exploration.js）
const APPEAR_SEC = 2.0;
const SPLIT_SEC = 0.95;   // 分身が分かれ出る（2026-12-17）
const CLONE_LEASH = 10;   // 分身が、本体からこのマス数以上離れると消える（2026-12-17）

export const appearMethods = {
  /** 出てきた子に、登場の演出をつける（exploration.spawnEnemy から）。呼んだ側が分身・召喚の印をつけ終わってから、演出を選ぶ */
  girlAppear(u) {
    if (!u || this.exp?.base) return;
    u.appearFx = { at: (globalThis.performance?.now?.() ?? Date.now()) / 1000, dur: APPEAR_SEC, color: '#ff7ac0' };
    queueMicrotask(() => this.girlAppearFx(u));
  },

  girlAppearFx(u) {
    const ex = this.exp;
    if (!ex?.units?.includes(u) || !(u.hp > 0)) { u.appearFx = null; return; }
    if (u.cloaked || u.lurking || !ex.map?.isVisible?.(u.tx, u.ty)) { u.appearFx = null; return; }   // 見えない所：ふつうに歩いて来る
    const th = this.theme(u);
    const color = th?.main ?? '#ff7ac0';
    if (u.appearFx) u.appearFx.color = color;
    const rp = this.spot(u.tx, u.ty);
    // 分身（2026-12-17）：魔法陣と光の柱ではなく、本体の足もとから、残像を引いて分かれ出る（ui/dungeonView.js の split）
    const oid = u.foxCloneOf ?? u.decoyOf ?? null;
    const origin = oid != null ? ex.units.find((x) => x.id === oid && x.hp > 0) : null;
    const from = origin ? { x: origin.tx, y: origin.ty } : u.cloneFrom ?? null;
    if (from && (from.x !== u.tx || from.y !== u.ty)) { this.cloneSplitFx(u, from, color, origin); return; }
    const clone = u.decoyOf != null || u.foxCloneOf != null;
    const summoned = Boolean(u.summonGirl || u.summoned);
    // 床の魔法陣（はじめから、2 秒）と、外から内へすぼまる輪
    this.fx({ type: 'glyph', x: rp.x, y: rp.y + 30, style: 'heart', color, sub: '#ffd6ec', r: 50, life: APPEAR_SEC, spin: 1.6, alpha: 0.8 });
    for (let k = 0; k < 3; k++) this.fx({ type: 'ring', delay: 0.1 + 0.28 * k, x: rp.x, y: rp.y + 24, r: 84, r1: 20, shrink: true, squash: 0.45, color: k % 2 ? '#ffd6ec' : color, width: 4, alpha: 0.75, life: 0.55 });
    // ハートが、まわりから集まって、柱を上る
    this.fx({ type: 'swirl', delay: 0.25, x: rp.x, y: rp.y - 20, shapes: ['heart', 'heartLine'], colors: [color, '#ffd6ec', '#ffffff'], count: 18, r0: 120, r1: 6, turns: 1.1, life: 0.9, size: [4, 8], glow: true });
    // 姿が結ばれた瞬間：ぽわん♡
    this.fx({ type: 'heartBurst', delay: 1.15, x: rp.x, y: rp.y - 60, size: 140, life: 0.8, alpha: 0.85 });
    this.fx({ type: 'sparkle', delay: 1.2, x: rp.x, y: rp.y - 50, color });
    this.fx({ type: 'ring', delay: 1.15, x: rp.x, y: rp.y + 24, r: 90, squash: 0.45, color, width: 5, alpha: 0.7, life: 0.6 });
    // 名前の札（召喚の子は、召喚の演出が名前を出すので、ここでは出さない）
    if (!(summoned && u.summonGirl)) {
      const text = clone ? '分身♡' : summoned ? `${u.name}が、呼び出された♡` : `${u.name}が、現れた♡`;
      this.fx({ type: 'callout', delay: 0.35, x: rp.x, y: this.head(u).y - 46, text, color, size: clone ? 22 : 20, life: 1.7, wobble: 0.04, pace: false });
    }
    this.emit('se', { id: 'girlAppear', tx: u.tx, ty: u.ty, gain: 0.95 });
  },

  /**
   * 分身が、本体から分かれ出る（約 0.9 秒）：残像を引いて、となりのマスへすべり出る → 着地で、ぽんっ（輪・ハート・「分身♡」）。
   *   本体が分身の術を使っていれば（battle/combatSkillOwn.js）、本体がぶれる演出と音は、もう出ている
   */
  cloneSplitFx(u, from, color, origin = null) {
    const dur = SPLIT_SEC;
    u.appearFx = { at: (globalThis.performance?.now?.() ?? Date.now()) / 1000, dur, color, kind: 'split', from };
    const rp = this.spot(u.tx, u.ty);
    const land = dur * 0.78;
    this.fx({ type: 'ring', delay: land, x: rp.x, y: rp.y + 24, r: 70, squash: 0.45, color, width: 4, alpha: 0.75, life: 0.5 });
    this.fx({ type: 'burst', delay: land, x: rp.x, y: rp.y - 30, shapes: ['heart', 'star'], colors: [color, '#ffd6ec', '#ffffff'], count: 10, speed: [30, 90], size: [3, 7], life: 0.6 });
    this.fx({ type: 'callout', delay: land, x: rp.x, y: this.head(u).y - 40, text: '分身♡', color, size: 20, life: 1.2, wobble: 0.04, pace: false });
    const shimmering = origin?.cloneShimmer && (globalThis.performance?.now?.() ?? Date.now()) / 1000 - origin.cloneShimmer.at < 0.5;
    if (!shimmering) {
      if (origin) origin.cloneShimmer = { at: (globalThis.performance?.now?.() ?? Date.now()) / 1000, dur: 0.7 };
      this.emit('se', { id: 'cloneSplit', tx: u.tx, ty: u.ty, gain: 0.9 });
    }
  },

  /**
   * 分身のつなぎ（2026-12-17）：本体から CLONE_LEASH マス以上離れた分身は、ふっと消える（毎ターンの終わり。combat.endTurn）。
   *   分身：狐・東洋の町の子の分身（u.foxCloneOf）と、ボスの階のおひめさまの分身（本体がいる階だけ）。本体のいない分身は、そのまま
   *   主人公を拘束している分身は、拘束が終わるまで消さない
   */
  cloneLeash() {
    const ex = this.exp;
    if (!ex?.units || ex.base) return 0;
    const R = this.B.clones?.leash ?? CLONE_LEASH;
    const binders = new Set((this.bound?.binders ?? []).map((b) => b.unit));
    const gone = [];
    for (const u of ex.units) {
      if (u.kind !== 'enemy' || !(u.hp > 0) || binders.has(u)) continue;
      let main = null;
      if (u.foxCloneOf != null) main = ex.units.find((x) => x.id === u.foxCloneOf && x.hp > 0) ?? null;
      else if (u.clone && u.speciesId === 'princess') main = ex.units.find((x) => x.kind === 'enemy' && x.speciesId === 'princess' && !x.clone && x.hp > 0) ?? null;
      if (!main) continue;
      if (Math.max(Math.abs(u.tx - main.tx), Math.abs(u.ty - main.ty)) >= R) gone.push({ u, main });
    }
    for (const { u, main } of gone) {
      if (ex.map?.isVisible?.(u.tx, u.ty)) {
        const b = this.body(u);
        const col = this.theme(main)?.main ?? '#ff7ac0';
        this.fx({ type: 'burst', x: b.x, y: b.y - 20, shapes: ['heart', 'dot'], colors: [col, '#ffffff'], count: 10, speed: [30, 90], size: [3, 6], life: 0.6 });
        this.fx({ type: 'callout', x: b.x, y: this.head(u).y - 30, text: 'ふっ……', color: col, size: 15, life: 0.9, rise: 14 });
      }
      u.hp = 0;
      ex.removeUnit(u);
    }
    if (gone.length) {
      const names = [...new Set(gone.map((g) => g.main.name))].join('・');
      this.emit('log', 'girlNote', { text: `${names}の分身が、本体から離れすぎて消えた（${gone.length} 体）` });
      ex.refresh?.();
    }
    return gone.length;
  }
};
