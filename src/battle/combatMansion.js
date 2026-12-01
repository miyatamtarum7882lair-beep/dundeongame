// File: src/battle/combatMansion.js
// Combat のメソッド群：ステージ 4「夢見の屋敷」の部屋のしくみ（2026-12-01。data/mansionRooms.js・docs/new-stage4/plan.md 2 章）。数値は balance.stages.mansion.rooms
//   どれも「楽になる・得をする、と思わせて、収穫される」形
//   大浴場：湯気の床で「のぼせ」がたまる（湯気から出ると、少しずつ下がる）。満タンで、湯あたり（動けない）・近くの子が寄ってくる。真ん中は源泉（捧げの泉）
//   魔女の研究室：魔法陣を踏むと、体が変わる（くじ：小さくなる・弱いところが見える・魅了・我慢がゆるむ・経験値が濃くなる）
//   狐の社：鳥居を踏むと、もう 1 つの鳥居へ飛ぶ。狐がいれば、ときどき狐のそばへ化かされる
//   客室：ベッドに横になると、我慢が戻る。かわりに、そのまま 1 ターン動けず、近くの子に気づかれる
//   庭園：花壇の甘い香り（草原の花畑と同じ。balance.stages.mansion.flowers）。真ん中は噴水（捧げの泉）
//   （2 回目）玄関ホール：はじめて入ると、メイドたちの「お帰りなさいませ」。メイドの子みんなに知られ、ひとりに見とれる
//   大食堂：椅子に座ると、我慢が戻るが、近くの子が来て「あーん」（口から吸われ、1 ターン動けない）
//   書庫：本棚が、shelfEvery ターンごとに 1 マスずれる（道が変わる。人や雫のいるマスは動かない）
//   肖像画の回廊：肖像画が、口づけの像と同じく、まっすぐ並ぶとウインク（combatTrapHarvest の kissStatues に入る）
//   厨房：クリームの床（ぬるぬる床。滑ると、おっぱいダイブ）
//   洗濯場：シーツのとなりを歩くと、ときどき、シーツの陰から抱きつかれて、くるまれる（動けない・近くの子が寄る）
//   舞踏室：ダンスフロアで、となりの子に手を取られると、くるりと回されて、その子のまわりへ（見とれる）
//   音楽室：部屋にいるあいだ、子守歌で眠くなる（歩かないと、たまる）。たまると寝落ち
//   礼拝堂：告解室に入ると、懺悔が終わるまで出られない。堕ちた冒険者の子が、聞きに来る
//   お仕置き部屋：ハートの檻と引き寄せの鎖の罠が、床に隠れている
//   メイドの寮：衣装棚の前に立つと、メイド服を着せられる（付けられ物）
//   時計塔：振り子の床にいると、時間がゆっくり（近くの子が 1 歩寄る）。鐘が鳴ると、階じゅうに知られる
//   温室：蔓の床で、足に巻きつかれる。花の香り
//   ※ 屋敷ぜんたいのしくみ（おもてなし・お屋敷の決まり・メイドの巡回・主の鍵）は、あとで
import { DECO, TILE } from '../dungeon/generate.js';
import { lineageOf } from '../data/lineages.js';
import { MANSION_ROOMS, MANSION_WINGS } from '../data/mansionRooms.js';
import { chebyshev } from '../dungeon/gridMath.js';

const R = (c) => c.B.stages?.mansion?.rooms ?? {};
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const FOXES = new Set(['bustFox', 'peonyFox', 'oldFox']);

export const mansionMethods = {
  /** その階の屋敷の情報（屋敷でなければ null） */
  mansion() {
    return this.exp?.mansion ?? null;
  },

  /** そのマスの部屋（MANSION_ROOMS の項目。廊下なら null） */
  mansionRoomAt(x, y) {
    const m = this.mansion();
    if (!m) return null;
    const k = m.kindMap?.[y * this.exp.map.w + x] ?? 0;
    return k ? MANSION_ROOMS[k - 1] : null;
  },

  /** 階の始め（exploration.startFloor から）：棟と部屋の知らせ */
  mansionFloorStart() {
    const m = this.mansion();
    if (!m) return;
    const run = this.save.currentRun;
    Object.assign(run, { nobose: 0, drowse: 0, hallGreeted: false, clockTurn: 0 });
    // 厨房のクリーム：消えないぬるぬる床
    const list = this.terrain();
    for (const c of m.cream ?? []) list.push({ kind: 'slick', owner: null, x: c.x, y: c.y, turns: 99999, born: this.exp.turnCount ?? 0, label: 'クリームの床', color: '#fff3e0', ready: 0 });
    // 肖像画：口づけの像と同じしくみ（壊せない）
    m.portraitUnits = (m.portraits ?? []).map((p) => ({ tx: p.x, ty: p.y, kind: 'portrait', prop: { kissStatue: true, portrait: true, hp: Infinity, t: Math.random() * 2, aim: null } }));
    // お仕置き部屋の罠
    for (const t of m.traps ?? []) if (!(this.exp.floorTraps ?? []).some((q) => q.x === t.x && q.y === t.y)) (this.exp.floorTraps ??= []).push({ x: t.x, y: t.y, id: t.id, revealed: false });
    const kinds = [...new Set(m.rooms.map((r) => r.kind))].map((id) => MANSION_ROOMS.find((q) => q.id === id)?.label).filter(Boolean);
    if (m.theme) {
      const R0 = MANSION_ROOMS.find((q) => q.id === m.theme);
      const hb = this.body(this.exp.hero);
      this.fx({ type: 'callout', delay: 0.6, x: hb.x, y: this.head(this.exp.hero).y - 130, text: `――${R0?.label ?? '屋敷'}の階`, color: '#e8d8ff', size: 26, life: 2.4, wobble: 0.03 });
      this.emit('log', 'girlNote', { text: `この階：${R0?.label ?? '屋敷'}の階（どの部屋も${R0?.label ?? ''}）` });
    } else this.emit('log', 'girlNote', { text: `この階：${MANSION_WINGS[m.wing]?.label ?? '屋敷'}（${kinds.join('・')}）` });
  },

  /** 主人公が 1 歩（combatFloor.floorStep から） */
  mansionStep(x, y) {
    const m = this.mansion();
    if (!m || this.bound || this.defeated || this.solo) return;
    const d = this.exp.map.decoAt?.(x, y);
    if (d === DECO.STEAM) this.mansionSteam();
    else if (d === DECO.RUNE) this.mansionRune(x, y);
    else if (d === DECO.TORII) this.mansionTorii(x, y);
    else if (d === DECO.BED) this.mansionBed(x, y);
    else if (d === DECO.CHAIR) this.mansionChair(x, y);
    else if (d === DECO.CONFESS) this.mansionConfess(x, y);
    else if (d === DECO.DRESS) this.mansionDress(x, y);
    else if (d === DECO.VINE) this.mansionVine(x, y);
    const room = this.mansionRoomAt(x, y);
    if (room?.id === 'hall') this.mansionGreet();
    if (room?.id === 'laundry') this.mansionSheet(x, y);
    if (room?.id !== 'music') this.save.currentRun.drowse = 0;
  },

  /** 1 ターンごと（planIntents から）：湯気の外では、のぼせが下がる */
  mansionTurn() {
    if (!this.mansion()) return;
    const run = this.save.currentRun;
    const hero = this.exp.hero;
    if ((run.nobose ?? 0) > 0 && this.exp.map.decoAt?.(hero.tx, hero.ty) !== DECO.STEAM) run.nobose = Math.max(0, run.nobose - (R(this).noboseCool ?? 1));
    if (this.bound || this.solo || this.defeated) return;
    const room = this.mansionRoomAt(hero.tx, hero.ty);
    if (room?.id === 'music') this.mansionMusic();
    if (room?.id === 'ballroom') this.mansionDance();
    if (this.exp.map.decoAt?.(hero.tx, hero.ty) === DECO.PENDULUM) this.mansionPendulum();
    this.mansionClock();
    this.horseTurn?.();   // お仕置き部屋の木馬の上（combatCarryDest.js）
    this.mansionShelfTurn();
  },

  // ---- 玄関ホール：お出迎え ----
  mansionGreet() {
    const run = this.save.currentRun;
    if (run.hallGreeted) return;
    run.hallGreeted = true;
    const maids = this.exp.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && lineageOf(u.speciesId) === 'maid');
    for (const u of maids) u.lured = true;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 120, text: '「お帰りなさいませ、ご主人さま♡」', color: '#ffd6ec', size: 24, life: 2.2 });
    this.emit('se', { id: 'maidChorus', gain: 0.8 });
    if (maids.length) {
      const m = pick(maids);
      this.handleEvents(this.conditions.addStatus('gazeLocked', 1), m, null);
      this.later(0.6, () => { if (this.exp.units.includes(m)) this.speak(m, 'お帰りなさいませ♡ ……今日は、どこからお世話しましょうか'); });
      this.emit('log', 'girlNote', { text: `玄関ホールで、お出迎え……この階のメイド ${maids.length} 人に、帰ってきたことを知られた` });
    }
  },

  // ---- 大食堂：あーん ----
  mansionChair(x, y) {
    const C = R(this);
    const run = this.save.currentRun;
    const turn = this.exp.turnCount ?? 0;
    if ((run.chairReady ?? -1) > turn) return;
    run.chairReady = turn + (C.chairCool ?? 5);
    const hs = this.hs;
    const mp = Math.min(hs.maxMp - hs.mp, Math.round(hs.maxMp * (C.chairHeal ?? 0.06)));
    if (mp > 0) hs.mp += mp;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const e = this.exp.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && !u.decoyOf && chebyshev(u.tx, u.ty, x, y) <= (C.chairRange ?? 6))
      .sort((a, b) => chebyshev(a.tx, a.ty, x, y) - chebyshev(b.tx, b.ty, x, y))[0];
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 70, text: `席に着いた……（我慢 +${mp}）`, color: '#ffd6ec', size: 16, life: 1.4 });
    if (!e) return;
    // その子が、となりへ来て「あーん」
    const cell = this.freeTilesAround(x, y, 1, 1, true)?.sort((a, b) => chebyshev(a.x, a.y, e.tx, e.ty) - chebyshev(b.x, b.y, e.tx, e.ty))[0];
    if (cell && chebyshev(e.tx, e.ty, x, y) > 1) { e.moveTo(cell.x, cell.y); e.fromX = cell.x; e.fromY = cell.y; this.exp.refresh?.(); }
    e.setDir?.(x - e.tx, y - e.ty);
    this.handleEvents(this.conditions.addStatus('pinned', 1), e, null);
    this.later(0.3, () => {
      if (!this.exp.units.includes(e)) return;
      this.speak(e, pick(['はい、あーん♡ ……おいしい？', 'お口、あけて？ ……あーん♡', 'ちゃんと食べて♡ ……ほら、あーん']));
      this.gimmickDrain(e, C.chairMpRate ?? 0.08, 'mouth', 'あーん');
      this.emit('se', { id: 'kissAir', tx: e.tx, ty: e.ty, gain: 0.8 });
      this.charmPartFx?.(e, 'mouth', { big: true });
    });
    this.emit('log', 'girlNote', { text: `大食堂の席に着くと、${e.name}が来て「あーん」された（1 ターン動けない）` });
  },

  // ---- 書庫：動く本棚 ----
  mansionShelfTurn() {
    const m = this.mansion();
    const C = R(this);
    const turn = this.exp.turnCount ?? 0;
    if (!m?.libraries?.length || turn <= 0 || turn % (C.shelfEvery ?? 8) !== 0) return;
    const ex = this.exp;
    const map = ex.map;
    const busy = (x, y) => ex.unitAt(x, y) || (this.spills?.() ?? []).some((s) => s.x === x && s.y === y) || (map.stairs && map.stairs.x === x && map.stairs.y === y);
    let moved = 0;
    for (const L of m.libraries) {
      const from = L.phase ? L.b : L.a;
      const to = L.phase ? L.a : L.b;
      if (to.some((p) => busy(p.x, p.y) || map.tiles[p.y * map.w + p.x] === TILE.WALL && map.deco[p.y * map.w + p.x] !== DECO.SHELF)) continue;
      const undo = [];
      const set = (p, t, d) => { const k = p.y * map.w + p.x; undo.push([k, map.tiles[k], map.deco[k]]); map.tiles[k] = t; map.deco[k] = d; };
      for (const p of from) if (map.deco[p.y * map.w + p.x] === DECO.SHELF) set(p, TILE.FLOOR, DECO.NONE);
      for (const p of to) if (map.tiles[p.y * map.w + p.x] !== TILE.WALL) set(p, TILE.WALL, DECO.SHELF);
      if (!this.mansionConnected()) { for (let i = undo.length - 1; i >= 0; i--) { const [k, t, d] = undo[i]; map.tiles[k] = t; map.deco[k] = d; } continue; }
      L.phase = 1 - L.phase;
      moved += 1;
    }
    if (!moved) return;
    map.computeEdges?.();
    ex.refresh?.();
    if (this.mansionRoomAt(ex.hero.tx, ex.hero.ty)?.id === 'library' || m.libraries.some((L) => map.isVisible?.(L.room.x + 1, L.room.y + 1))) {
      const hb = this.body(ex.hero);
      this.fx({ type: 'callout', x: hb.x, y: this.head(ex.hero).y - 80, text: 'ごご……と、本棚が動いた（道が変わった）', color: '#d8b48a', size: 16, life: 1.6 });
      this.emit('se', { id: 'statueCrack', gain: 0.5 });
    }
  },

  /** 床が、ぜんぶつながっているか（動く本棚） */
  mansionConnected() {
    const map = this.exp.map;
    const hero = this.exp.hero;
    const seen = new Uint8Array(map.w * map.h);
    const q = [hero.ty * map.w + hero.tx];
    seen[q[0]] = 1;
    let n = 1;
    for (let i = 0; i < q.length; i++) {
      const x = q[i] % map.w;
      const y = (q[i] - x) / map.w;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx;
        const ny = y + dy;
        const k = ny * map.w + nx;
        if (nx < 0 || ny < 0 || nx >= map.w || ny >= map.h || seen[k] || map.tiles[k] === TILE.WALL) continue;
        seen[k] = 1;
        n += 1;
        q.push(k);
      }
    }
    let total = 0;
    for (let k = 0; k < map.tiles.length; k++) if (map.tiles[k] !== TILE.WALL) total += 1;
    return n === total;
  },

  // ---- 洗濯場：シーツの陰 ----
  mansionSheet(x, y) {
    const C = R(this);
    const map = this.exp.map;
    const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => map.decoAt?.(x + dx, y + dy) === DECO.SHEET);
    if (!near || Math.random() >= (C.sheetChance ?? 0.25)) return;
    const e = this.exp.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && !u.decoyOf && chebyshev(u.tx, u.ty, x, y) <= (C.sheetRange ?? 7))
      .sort((a, b) => chebyshev(a.tx, a.ty, x, y) - chebyshev(b.tx, b.ty, x, y))[0];
    if (!e) return;
    this.handleEvents(this.conditions.addStatus('pinned', 1), e, null);
    this.callNearest?.(C.sheetPull ?? 3);
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.fx({ type: 'burst', x: hb.x, y: hb.y - 30, shapes: ['fluff', 'heart'], colors: ['#ffffff', '#c9d6e0', this.theme(e).main], count: 20, speed: [40, 120], size: [4, 9], life: 0.9 });
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 100, text: 'シーツの陰から抱きつかれて……くるまれた', color: '#e8f0f8', size: 19, life: 1.8 });
    this.emit('se', { id: 'skirtLift', gain: 0.9 });
    this.later(0.4, () => { if (this.exp.units.includes(e)) this.speak(e, 'つかまえた♡ ……洗いたてのシーツで、ぐるぐる巻き'); });
  },

  // ---- 舞踏室：ダンス ----
  mansionDance() {
    const C = R(this);
    const hero = this.exp.hero;
    if (this.exp.map.decoAt?.(hero.tx, hero.ty) !== DECO.DANCE || Math.random() >= (C.danceChance ?? 0.35)) return;
    const e = this.exp.units.find((u) => u.kind === 'enemy' && u.hp > 0 && !u.decoyOf && chebyshev(u.tx, u.ty, hero.tx, hero.ty) === 1);
    if (!e) return;
    // その子のまわりを、くるりと（反対側へ）
    const to = { x: e.tx + (e.tx - hero.tx), y: e.ty + (e.ty - hero.ty) };
    const cell = this.exp.walk(to.x, to.y) && !this.exp.unitAt(to.x, to.y) ? to : pick(this.freeTilesAround(e.tx, e.ty, 1, 1, true) ?? []);
    if (!cell) return;
    const fx0 = hero.tx;
    const fy0 = hero.ty;
    hero.fromX = fx0;
    hero.fromY = fy0;
    hero.moveTo(cell.x, cell.y);
    hero.glide = { fx: fx0, fy: fy0, at: (globalThis.performance?.now?.() ?? Date.now()) / 1000, dur: 0.4 };
    e.setDir?.(hero.tx - e.tx, hero.ty - e.ty);
    this.handleEvents(this.conditions.addStatus('gazeLocked', 1), e, null);
    const hb = this.body(hero);
    this.fx({ type: 'swirl', x: this.body(e).x, y: this.body(e).y - 20, shapes: ['heart', 'note'], colors: [this.theme(e).main, '#ffd36b'], count: 14, r0: 60, r1: 10, turns: 1, life: 0.7, size: [4, 8], glow: true });
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 80, text: `${e.name}に手を取られて、くるりと回された……`, color: '#ffd36b', size: 17, life: 1.6 });
    this.emit('se', { id: 'domainSway', gain: 0.8 });
    this.exp.refresh?.();
  },

  // ---- 音楽室：子守歌 ----
  mansionMusic() {
    const C = R(this);
    const run = this.save.currentRun;
    const waited = this.exp.lastWaitTurn != null && (this.exp.turnCount ?? 0) - this.exp.lastWaitTurn <= 1;
    run.drowse = (run.drowse ?? 0) + (waited ? 2 : 1);
    const max = C.drowseMax ?? 6;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    if (run.drowse < max) {
      this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 46, text: `♪ 眠気 ${run.drowse} / ${max}`, color: '#d8b8ff', size: 13, life: 0.9, rise: 6 });
      return;
    }
    run.drowse = 0;
    this.handleEvents(this.conditions.addStatus('charmed', C.drowseTurns ?? 2), null, null);
    this.lureNearest?.(2);
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 110, text: '子守歌で、寝落ちしてしまった……', color: '#d8b8ff', size: 22, life: 2.0 });
    this.emit('se', { id: 'lullaby', gain: 0.9 });
  },

  // ---- 時計塔：振り子と鐘 ----
  mansionPendulum() {
    this.callNearest?.(1);
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.fx({ type: 'ring', x: hb.x, y: hb.y + 10, r: 40, squash: 0.5, color: '#c9a24a', width: 2, alpha: 0.6, life: 0.6 });
  },
  mansionClock() {
    const m = this.mansion();
    const C = R(this);
    if (!m?.rooms?.some((r) => r.kind === 'clock')) return;
    const run = this.save.currentRun;
    run.clockTurn = (run.clockTurn ?? 0) + 1;
    if (run.clockTurn % (C.clockEvery ?? 24) !== 0) return;
    for (const u of this.exp.units) if (u.kind === 'enemy' && u.hp > 0) u.lured = true;
    const hb = this.body(this.exp.hero);
    this.fx({ type: 'callout', x: hb.x, y: this.head(this.exp.hero).y - 130, text: 'ゴーン……ゴーン……（時計塔の鐘。階じゅうに、居場所を知られた）', color: '#c9a24a', size: 19, life: 2.2 });
    this.emit('se', { id: 'royalBell', gain: 1 });
  },

  // ---- 礼拝堂：告解室 ----
  mansionConfess(x, y) {
    const C = R(this);
    const run = this.save.currentRun;
    const turn = this.exp.turnCount ?? 0;
    if ((run.confessReady ?? -1) > turn) return;
    run.confessReady = turn + (C.confessCool ?? 12);
    const n = C.confessTurns ?? 3;
    this.handleEvents(this.conditions.addStatus('pinned', n), null, null);
    let called = 0;
    for (const u of this.exp.units) if (u.kind === 'enemy' && u.hp > 0 && lineageOf(u.speciesId) === 'fallen') { u.lured = true; called += 1; }
    this.lureNearest?.(1);
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.fx({ type: 'glyph', x: hb.x, y: hb.y + 40, style: 'heart', color: '#ffe6a0', sub: '#ffffff', r: 70, life: 1.4, spin: 1 });
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 110, text: `告解室……懺悔が終わるまで、出られない（${n} ターン）`, color: '#ffe6a0', size: 20, life: 2.0 });
    this.emit('se', { id: 'barrierRise', gain: 0.8 });
    this.emit('log', 'girlNote', { text: `礼拝堂の告解室に入った（${n} ターン出られない）。${called ? 'シスターたちが、懺悔を聞きに来る' : '近くの子が、聞き耳を立てている'}` });
  },

  // ---- メイドの寮：メイド服 ----
  mansionDress(x, y) {
    const run = this.save.currentRun;
    if (run.dressFloor === run.floor) return;
    run.dressFloor = run.floor;
    const girls = this.exp.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && !u.decoyOf);
    const owner = girls.find((u) => lineageOf(u.speciesId) === 'maid') ?? girls.sort((a, b) => chebyshev(a.tx, a.ty, x, y) - chebyshev(b.tx, b.ty, x, y))[0];
    const hero = this.exp.hero;
    const hb = this.body(hero);
    if (!owner || !this.gearPut?.(owner, 'maidDress')) {
      this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 70, text: '衣装棚に、メイド服が並んでいる……', color: '#e8c8a8', size: 15, life: 1.4 });
      return;
    }
    owner.lured = true;
    this.fx({ type: 'burst', x: hb.x, y: hb.y - 30, shapes: ['ribbon', 'heart'], colors: ['#1e1a2a', '#ffffff', '#ff9fd0'], count: 18, speed: [40, 120], size: [4, 8], life: 0.9 });
    this.later(0.5, () => { if (this.exp.units.includes(owner)) this.speak(owner, 'あら、新人さん？ ……よく似合ってるわ♡ 今日から、いっしょにご奉仕ね'); });
  },

  // ---- 温室：蔓 ----
  mansionVine(x, y) {
    const C = R(this);
    this.addDensity?.(C.vineDensity ?? 15);
    if (Math.random() >= (C.vineChance ?? 0.35)) return;
    this.handleEvents(this.conditions.addStatus('pinned', 1), null, null);
    this.lureNearest?.(1);
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.fx({ type: 'burst', x: hb.x, y: hb.y + 10, shapes: ['petal', 'dot'], colors: ['#6fb04f', '#ffb3d9', '#ffffff'], count: 14, speed: [30, 90], size: [3, 6], life: 0.8 });
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 60, text: '蔓が、足に巻きついた……（1 ターン動けない）', color: '#8fd06a', size: 16, life: 1.4 });
  },

  // ---- 大浴場：のぼせ ----
  mansionSteam() {
    const C = R(this);
    const run = this.save.currentRun;
    const max = C.noboseMax ?? 6;
    run.nobose = (run.nobose ?? 0) + 1;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    if (run.nobose < max) {
      this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 50, text: `のぼせ ${run.nobose} / ${max}`, color: run.nobose >= max - 2 ? '#ff4fa3' : '#ff9fd0', size: 14, life: 0.9, rise: 8 });
      if (run.nobose === 1) this.emit('log', 'girlNote', { text: `大浴場の湯気で、のぼせがたまる（${max} で湯あたり：動けなくなり、近くの子が寄ってくる。湯気から出ると、少しずつ下がる）` });
      return;
    }
    run.nobose = 0;
    this.handleEvents(this.conditions.addStatus('pinned', C.noboseTurns ?? 2), null, null);
    this.lureNearest?.(C.noboseLure ?? 2);
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 120, text: `湯あたり……（${C.noboseTurns ?? 2} ターン動けない）`, color: '#ff4fa3', size: 26, life: 2.0, wobble: 0.05 });
    this.fx({ type: 'burst', x: hb.x, y: hb.y - 30, shapes: ['bubble', 'heart', 'dot'], colors: ['#ffd6ec', '#ff9fd0', '#ffffff'], count: 26, speed: [40, 120], size: [4, 9], life: 1.0, gravity: -60 });
    this.emit('se', { id: 'fountainPlunge', gain: 0.8 });
    this.emit('log', 'girlNote', { text: '大浴場で、湯あたりした（動けない。近くの子に気づかれた）' });
  },

  // ---- 魔女の研究室：魔法陣 ----
  mansionRune(x, y) {
    const C = R(this);
    const run = this.save.currentRun;
    const turn = this.exp.turnCount ?? 0;
    if ((run.runeReady ?? -1) > turn) return;
    run.runeReady = turn + (C.runeCool ?? 3);
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const st = (id, n) => this.handleEvents(this.conditions.addStatus(id, n), null, null);
    const effects = [
      ['小さくなった……', () => { run.shrinkUntil = Math.max(run.shrinkUntil ?? -1, turn + (C.runeShrink ?? 4)); }],
      ['弱いところが、透けて見える……', () => st('weakExposed', 4)],
      ['くらっとする……', () => st('charmed', 1)],
      ['我慢が、ゆるんでいく……', () => st('manaLeak', 4)],
      ['経験値が、濃くなった……', () => this.addDensity?.(C.runeDensity ?? 60, { full: true })]
    ];
    const [text, fn] = pick(effects);
    fn();
    this.fx({ type: 'glyph', x: hb.x, y: hb.y + 40, style: 'heart', color: '#9b6bff', sub: '#ffffff', r: 80, life: 1.3, spin: 2 });
    this.fx({ type: 'burst', x: hb.x, y: hb.y - 20, shapes: ['star', 'heart', 'dot'], colors: ['#c9a6ff', '#ff9fd0', '#ffffff'], count: 24, speed: [50, 150], size: [3, 8], life: 0.9, gravity: -40, glow: true });
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 110, text: `魔法陣……${text}`, color: '#c9a6ff', size: 22, life: 2.0, wobble: 0.05 });
    this.emit('se', { id: 'shrinkDown', gain: 0.8 });
    this.emit('log', 'girlNote', { text: `魔女の研究室の魔法陣を踏んだ：${text}` });
  },

  // ---- 狐の社：鳥居 ----
  mansionTorii(x, y) {
    const m = this.mansion();
    const C = R(this);
    const ex = this.exp;
    const hero = ex.hero;
    const other = (m.torii ?? []).find((t) => t.x !== x || t.y !== y);
    const foxes = ex.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && FOXES.has(u.speciesId));
    let to = other ? { x: other.x, y: other.y } : null;
    let tricked = null;
    if (foxes.length && Math.random() < (C.toriiFoxChance ?? 0.4)) {
      const f = pick(foxes);
      const cell = pick(this.freeTilesAround(f.tx, f.ty, 1, 1, true) ?? []);
      if (cell) { to = cell; tricked = f; }
    }
    if (!to || ex.unitAt(to.x, to.y)) return;
    const from = this.body(hero);
    this.fx({ type: 'burst', x: from.x, y: from.y - 20, shapes: ['petal', 'star'], colors: ['#ff6a4a', '#ffd36b', '#ffffff'], count: 18, speed: [50, 140], size: [3, 7], life: 0.7 });
    hero.moveTo(to.x, to.y);
    hero.fromX = to.x;
    hero.fromY = to.y;
    ex.refresh?.();
    ex.camera?.snap?.(ex.heroFeet(), ex.map);
    const hb = this.body(hero);
    this.fx({ type: 'ring', x: hb.x, y: hb.y + 10, r: 70, squash: 0.5, color: '#ff6a4a', width: 5, alpha: 0.9, life: 0.8 });
    this.emit('se', { id: tricked ? 'foxTrick' : 'heroWarp', gain: 0.9 });
    if (tricked) {
      tricked.lured = true;
      this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 110, text: `鳥居で、化かされた……（${tricked.name}のそば）`, color: '#ffb36b', size: 22, life: 2.0, wobble: 0.05 });
      this.later(0.5, () => { if (ex.units.includes(tricked)) this.speak(tricked, 'こんこん♡ ……鳥居は、わらわの通り道じゃ'); });
    } else this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 100, text: '鳥居をくぐって……別の鳥居へ', color: '#ffb36b', size: 19, life: 1.6 });
  },

  // ---- 客室：ベッド ----
  mansionBed(x, y) {
    const C = R(this);
    const run = this.save.currentRun;
    const turn = this.exp.turnCount ?? 0;
    if ((run.bedReady ?? -1) > turn) return;
    run.bedReady = turn + (C.bedCool ?? 6);
    const hs = this.hs;
    const mp = Math.min(hs.maxMp - hs.mp, Math.round(hs.maxMp * (C.bedHeal ?? 0.08)));
    if (mp > 0) hs.mp += mp;
    this.handleEvents(this.conditions.addStatus('pinned', 1), null, null);
    this.lureNearest?.(C.bedLure ?? 1);
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.fx({ type: 'burst', x: hb.x, y: hb.y - 10, shapes: ['heart', 'fluff'], colors: ['#ffc6dc', '#ffffff'], count: 14, speed: [30, 90], size: [4, 8], life: 0.9, gravity: -30 });
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 70, text: `ふかふかのベッド……横になってしまった（我慢 +${mp}・1 ターン動けない）`, color: '#ffc6dc', size: 17, life: 1.8 });
    this.emit('se', { id: 'lullaby', gain: 0.6 });
    const near = this.exp.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && chebyshev(u.tx, u.ty, x, y) <= 8);
    if (near.length && Math.random() < 0.5) this.speak(pick(near), 'あら、お休みですか♡ ……添い寝して、さしあげましょうか');
  },

  // ---- 高さ：突き落とし（2026-12-01。数値は balance.mansionHeight.push） ----
  /** 主人公が高い所（高台・回廊・段）にいて、となりに低い床があれば、突き落とす先（彼女と反対側を優先） */
  mansionPushSpot(e) {
    const ex = this.exp;
    const m = ex.map;
    const hero = ex.hero;
    if (!m.height) return null;
    const h0 = m.heightAt(hero.tx, hero.ty);
    if (h0 <= 0 && !m.onBalcony?.(hero.tx, hero.ty)) return null;
    const away = { dx: Math.sign(hero.tx - e.tx), dy: Math.sign(hero.ty - e.ty) };
    const dirs = [[away.dx, away.dy], [away.dx, 0], [0, away.dy], [1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => dx || dy);
    for (const [dx, dy] of dirs) {
      const x = hero.tx + dx;
      const y = hero.ty + dy;
      if (m.isWalkable(x, y) && !ex.unitAt(x, y) && m.heightAt(x, y) < h0 && (x !== e.tx || y !== e.ty)) return { dx, dy };
    }
    return null;
  },

  /** 予告（tacticIntent から）：となりにいて、主人公が段差の縁にいる */
  mansionPushIntent(e, dist) {
    const P = this.B.mansionHeight?.push;
    if (!P || dist > 1 || !this.mansion() || Math.random() >= (P.chance ?? 0.35)) return null;
    const d = this.mansionPushSpot(e);
    if (!d) return null;
    const hero = this.exp.hero;
    e.tactic = { kind: 'push', dx: d.dx, dy: d.dy, hx: hero.tx, hy: hero.ty };
    const b = this.body(e);
    this.fx({ type: 'callout', delay: 0.2, x: b.x, y: this.head(e).y - 50, text: '「落ちちゃえ♡」突き落とす構え', color: this.theme(e).main, size: 18, life: 1.8, rise: 6 });
    const p = this.body({ tx: hero.tx + d.dx, ty: hero.ty + d.dy });
    this.fx({ type: 'tileMark', x: p.x, y: p.y + 42, color: this.theme(e).main, life: 2.2, alpha: 0.8 });
    this.emit('se', { id: 'warning', tx: e.tx, ty: e.ty, gain: 0.7 });
    return { kind: 'push', sub: '次の番、段差の下へ突き落とされる（動けず、こぼれる。上るのは段からだけ）。縁から離れれば、外れる' };
  },

  /** 突き落とす（tacticAct から）。主人公が動いていれば、外れる */
  mansionPushAct(e, tac) {
    const P = this.B.mansionHeight?.push ?? {};
    const ex = this.exp;
    const hero = ex.hero;
    e.tacticCd = (ex.turnCount ?? 0) + (P.cdTurns ?? 6);
    if (hero.tx !== tac.hx || hero.ty !== tac.hy || chebyshev(e.tx, e.ty, hero.tx, hero.ty) > 1 || this.bound) return undefined;
    const m = ex.map;
    let x = hero.tx;
    let y = hero.ty;
    for (let i = 0; i < (P.dist ?? 2); i++) {
      const nx = x + tac.dx;
      const ny = y + tac.dy;
      if (!m.isWalkable(nx, ny) || ex.unitAt(nx, ny) || m.heightAt(nx, ny) > m.heightAt(x, y)) break;
      x = nx;
      y = ny;
    }
    if (x === hero.tx && y === hero.ty) return undefined;
    const from = this.body(hero);
    e.setDir?.(hero.tx - e.tx, hero.ty - e.ty);
    this.emit('anim', { unit: e, tag: 'attack' });
    hero.fromX = hero.tx;
    hero.fromY = hero.ty;
    const fx0 = hero.tx;
    const fy0 = hero.ty;
    hero.moveTo(x, y);
    hero.glide = { fx: fx0, fy: fy0, at: (globalThis.performance?.now?.() ?? Date.now()) / 1000, dur: 0.35 };
    ex.refresh?.();
    const to = this.body(hero);
    this.fx({ type: 'flow', from, to, shapes: ['heart', 'dot'], colors: [this.theme(e).main, '#ffffff'], count: 10, size: [3, 6], life: 0.35 });
    this.fx({ type: 'ring', delay: 0.3, x: to.x, y: to.y + 10, r: 50, squash: 0.5, color: '#e8d8ff', width: 4, alpha: 0.8, life: 0.5 });
    this.fx({ type: 'callout', delay: 0.3, x: to.x, y: this.head(hero).y - 80, text: '突き落とされた……（下から上るのは、段からだけ）', color: this.theme(e).main, size: 18, life: 1.8, wobble: 0.04 });
    this.emit('se', { id: 'hipBounce', delay: 0.3, gain: 0.9 });
    this.emit('anim', { unit: hero, tag: 'hit' });
    this.handleEvents(this.conditions.addStatus('pinned', P.pinTurns ?? 1), e, null);
    this.later(0.4, () => { if (!this.defeated) this.spillFrom?.(e, P.spill ?? 1, { near: true, noCallout: true, label: '落ちた拍子に、こぼれた', log: '突き落とされた拍子に、経験値がこぼれた' }); });
    this.later(0.6, () => { if (ex.units.includes(e)) this.speak(e, pick(['あはっ、落ちちゃった♡ ……上がってこれる？', 'そこから見上げる顔、かわいい♡', '下で待ってて。……みんな来るから'])); });
    this.emit('log', 'girlNote', { text: `${e.name}に、段差の下へ突き落とされた（上るのは、段からだけ）` });
    this.actedThisTurn = true;
    return null;
  }

};
