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
//   肖像画の回廊：肖像画が、口づけの像と同じく、まっすぐ並ぶとウインク（combatTrapHarvest の kissStatues に入る）
//   厨房：クリームの床（ぬるぬる床。滑ると、おっぱいダイブ）
//   洗濯場：シーツのとなりを歩くと、ときどき、シーツの陰から抱きつかれて、くるまれる（動けない・近くの子が寄る）
//   舞踏室：ダンスフロアで、となりの子に手を取られると、くるりと回されて、その子のまわりへ（見とれる）
//   音楽室：部屋にいるあいだ、子守歌で眠くなる（歩かないと、たまる）。たまると寝落ち
//   礼拝堂：告解室に入ると、懺悔が終わるまで出られない。堕ちた冒険者の子が、聞きに来る
//   お仕置き部屋：ハートの檻と引き寄せの鎖の罠が、床に隠れている
//     （2026-12-03）独房の扉：子のいる独房に入ると、入口に結界が閉じる。お仕置きの札：廊下に隠れていて、踏むと子のいる独房へ連れていかれる
//   （2026-12-03）ゲストと組み合わせ：階の始めに、組んでいる子と、ほかのステージから来た子を知らせる
//   メイドの寮：衣装棚の前に立つと、メイド服を着せられる（付けられ物）
//   時計塔：振り子の床にいると、時間がゆっくり（近くの子が 1 歩寄る）。鐘が鳴ると、階じゅうに知られる
//   温室：蔓の床で、足に巻きつかれる。花の香り
//   ※ 屋敷ぜんたいのしくみ（おもてなし・お屋敷の決まり・メイドの巡回・主の鍵）は、あとで
import { DECO, TILE } from '../dungeon/generate.js';
import { lineageOf } from '../data/lineages.js';
import { MANSION_ROOMS, MANSION_WINGS } from '../data/mansionRooms.js';
import { GIRL_COMBOS } from '../data/girlCombos.js';
import { STAGES_BY_ID } from '../data/stages.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { charmAttrsOf } from '../data/charmAttrs.js';
import { chebyshev } from '../dungeon/gridMath.js';
import { climbOk, reachOk } from '../dungeon/levels.js';

const R = (c) => c.B.stages?.mansion?.rooms ?? {};
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const FOXES = new Set(['bustFox', 'peonyFox', 'oldFox']);
// 鳥居で化かしたときの、狐ごとのひとこと（2026-12-16：口調をその子に合わせた）
const TORII_FOX_LINE = { bustFox: 'こんこん♡ ……鳥居は、うちの通り道じゃ', peonyFox: 'こんこん♡ ……鳥居は、わっちの通り道でありんす', oldFox: 'こんこん♡ ……鳥居は、わらわの通り道じゃ' };
const CELL = (c) => c.B.stages?.mansion?.cell ?? {};
const COMBO_NAME = Object.fromEntries(GIRL_COMBOS.map((q) => [q.id, q.name]));
const RULES = ['廊下を走った', 'お客さまなのに、勝手に歩き回った', 'メイドに、ご挨拶をしなかった', '寄り道をした', 'お仕置き部屋の前で、きょろきょろした', '呼ばれていないのに、奥へ入った'];
const inRect = (r, x, y) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;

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
    // 2026-12-04：肖像画に描かれているのは、口がチャームポイントの子（その階にいる子を先に。いなければ、ほかの口の子から）
    const mouthOf = (id) => charmAttrsOf(id)[0] === 'mouth';
    const here = [...new Set(this.exp.units.filter((u) => u.kind === 'enemy' && mouthOf(u.speciesId)).map((u) => u.speciesId))];
    const pool = (here.length ? here : Object.keys(ENEMIES_BY_ID).filter(mouthOf)).sort(() => Math.random() - 0.5);
    m.portraitUnits = (m.portraits ?? []).map((p, i) => ({ tx: p.x, ty: p.y, kind: 'portrait', prop: { kissStatue: true, portrait: true, girl: pool.length ? pool[i % pool.length] : null, hp: Infinity, t: Math.random() * 2, aim: null } }));
    // お仕置き部屋の罠
    for (const t of m.traps ?? []) if (!(this.exp.floorTraps ?? []).some((q) => q.x === t.x && q.y === t.y)) (this.exp.floorTraps ??= []).push({ x: t.x, y: t.y, id: t.id, revealed: false });
    m.cellReady = {};
    m.cellIn = null;
    m.tags = this.mansionPlaceTags();
    this.mansionMixNotes();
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
    if (!room && (m.tags ?? []).some((t) => t.x === x && t.y === y)) { this.mansionTag(x, y); return; }
    if (room?.id === 'punish') this.mansionCell(x, y); else m.cellIn = null;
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
  },

  // ---- ゲストと組み合わせ（2026-12-03）：階の始めの知らせ ----
  mansionMixNotes() {
    const foes = this.exp.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && u.decoyOf == null);
    const packs = new Map();
    for (const u of foes) if (u.comboId && (u.comboPack ?? 0) >= 900) packs.set(`${u.comboId}|${u.comboPack}`, [...(packs.get(`${u.comboId}|${u.comboPack}`) ?? []), u]);
    for (const [key, us] of packs) {
      if (us.length < 2) continue;
      const id = key.split('|')[0];
      this.emit('log', 'girlNote', { text: `この階では、${us.map((u) => u.name).join('と')}が組んでいる（組み合わせ技「${COMBO_NAME[id] ?? id}」。そばにいると、相乗効果）` });
    }
    const no = STAGES_BY_ID[this.save.currentRun.stageId]?.no ?? 4;
    const guests = [...new Set(foes.filter((u) => !u.dojoRole && (ENEMIES_BY_ID[u.speciesId]?.stage ?? 1) !== no).map((u) => u.name))];
    if (guests.length) this.emit('log', 'girlNote', { text: `ほかの場所から、迷いこんだ子がいる：${guests.join('・')}` });
  },

  // ---- お仕置き部屋：独房の扉・お仕置きの札（2026-12-03。数値は balance.stages.mansion.cell） ----
  /** そのマスの独房（お仕置き部屋の、部屋の並びの番号と、部屋） */
  mansionCellAt(x, y) {
    const rooms = this.mansion()?.rooms ?? [];
    const i = rooms.findIndex((r) => r.kind === 'punish' && r.w * r.h <= (CELL(this).maxArea ?? 110) && inRect(r, x, y));   // 大階段の広間は、独房にしない
    return i < 0 ? null : { i, r: rooms[i] };
  },
  /** 独房の入口（部屋のすぐ外の、歩ける床） */
  mansionCellDoors(r) {
    const map = this.exp.map;
    const out = [];
    const seen = new Set();
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) {
      if (!map.isWalkable(x, y)) continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        const k = ny * map.w + nx;
        if (inRect(r, nx, ny) || seen.has(k) || !map.isWalkable(nx, ny)) continue;
        seen.add(k);
        out.push({ x: nx, y: ny });
      }
    }
    return out;
  },
  /** 独房の中の子 */
  mansionCellGirls(r) {
    return this.exp.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && u.decoyOf == null && !u.caged && inRect(r, u.tx, u.ty));
  },
  /** 扉を閉める（owner：中の子。倒すと開く。いなければ、ターンで開く） */
  mansionLockCell(cell, owner, { carried = false } = {}) {
    const m = this.mansion();
    const C = CELL(this);
    const turn = this.exp.turnCount ?? 0;
    m.cellReady[cell.i] = turn + (C.doorCool ?? 30);
    const doors = this.mansionCellDoors(cell.r).filter((d) => !this.barrierAt?.(d.x, d.y));
    if (!doors.length) return false;
    const list = (this.exp.barriers ??= []);
    for (const d of doors) list.push({ x: d.x, y: d.y, turns: C.doorTurns ?? 9, hp: C.doorHp ?? 3, maxHp: C.doorHp ?? 3, owner: owner?.id ?? null, color: '#ff4fa3', sub: '#ffd6ec', label: '独房の扉', heartCage: false, untilOwnerDies: Boolean(owner), chain: false, cellDoor: true });
    for (const u of this.mansionCellGirls(cell.r)) u.lured = true;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    for (const d of doors) {
      const p = this.body({ tx: d.x, ty: d.y });
      this.fx({ type: 'burst', x: p.x, y: p.y - 20, shapes: ['heartLine', 'heart'], colors: ['#ff4fa3', '#ffd6ec', '#ffffff'], count: 10, speed: [30, 90], size: [3, 7], life: 0.7, glow: true });
    }
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 120, text: `ガチャン……独房の扉が、閉まった（${C.doorTurns ?? 9} ターン）`, color: '#ff4fa3', size: 22, life: 2.2, wobble: 0.05 });
    this.emit('se', { id: 'sealLock', gain: 0.9 });
    this.emit('log', 'girlNote', { text: `お仕置き部屋の独房に、閉じこめられた（扉は ${C.doorTurns ?? 9} ターンで開く。${C.doorHp ?? 3} 回叩くと壊れる${owner ? `。${owner.name}を倒しても開く` : ''}）` });
    if (owner) this.later(carried ? 0.9 : 0.5, () => { if (this.exp.units.includes(owner)) this.speak(owner, pick(['ふふ……鍵、かけちゃった♡ ここからは、お仕置きの時間', 'いらっしゃい。……この部屋、外からは開かないの', '決まりを破った子は、ここで反省するのよ？ ……たっぷり、ね', '扉が開くまで、ふたりきり♡ ……反省の時間は、長いわよ', '出たいなら、わたしを倒せばいいの。……できるならね♡'])); });
    return true;
  },
  /** 主人公が独房に入った：中に子がいれば、扉が閉まる */
  mansionCell(x, y) {
    const m = this.mansion();
    const cell = this.mansionCellAt(x, y);
    if (!cell) { m.cellIn = null; return; }
    if (m.cellIn === cell.i) return;
    m.cellIn = cell.i;
    if ((m.cellReady[cell.i] ?? -1) > (this.exp.turnCount ?? 0)) return;
    const girls = this.mansionCellGirls(cell.r);
    if (!girls.length) return;
    const owner = girls.sort((a, b) => chebyshev(a.tx, a.ty, x, y) - chebyshev(b.tx, b.ty, x, y))[0];
    this.mansionLockCell(cell, owner);
  },
  /** お仕置きの札を置く（廊下。階の始め）：お仕置き部屋の階は多く、お仕置き部屋がある階は少し */
  mansionPlaceTags() {
    const m = this.mansion();
    const n0 = m.rooms.filter((r) => r.kind === 'punish').length;
    if (!n0) return [];
    const C = CELL(this);
    const T = C.tags ?? { min: 3, max: 5 };
    const n = m.theme === 'punish' ? T.min + Math.floor(Math.random() * (T.max - T.min + 1)) : Math.min(2, n0);
    const map = this.exp.map;
    const hero = this.exp.hero;
    const bm = this.exp.cellar;
    const st = map.stairs;
    const spots = [];
    for (let y = 1; y < map.h - 1; y++) for (let x = 1; x < map.w - 1; x++) {
      if (!map.isWalkable(x, y) || (m.kindMap?.[y * map.w + x] ?? 0)) continue;
      if (chebyshev(x, y, hero.tx, hero.ty) < 6 || (st && chebyshev(x, y, st.x, st.y) < 3)) continue;
      if (bm && x >= bm.x - 2 && x < bm.x + bm.w + 2 && y >= bm.y - 2 && y < bm.y + bm.h + 2) continue;
      if ((map.heightAt?.(x, y) ?? 0) !== 0) continue;
      spots.push({ x, y });
    }
    const out = [];
    while (out.length < n && spots.length) {
      const p = spots.splice(Math.floor(Math.random() * spots.length), 1)[0];
      if (out.every((q) => chebyshev(q.x, q.y, p.x, p.y) >= 8)) out.push(p);
    }
    if (out.length) this.emit('log', 'girlNote', { text: `この階の廊下には、お仕置きの札が隠れている（踏むと「決まり違反」。子のいる独房へ連れていかれる）` });
    return out;
  },
  /** お仕置きの札を踏んだ：決まり違反。子のいる独房へ運ばれ、扉が閉まる */
  mansionTag(x, y) {
    const m = this.mansion();
    m.tags = (m.tags ?? []).filter((t) => t.x !== x || t.y !== y);
    const ex = this.exp;
    const hero = ex.hero;
    const rule = pick(RULES);
    const hb0 = this.body(hero);
    this.fx({ type: 'burst', x: hb0.x, y: hb0.y - 10, shapes: ['heart', 'dot'], colors: ['#ff4fa3', '#ffd6ec'], count: 14, speed: [40, 110], size: [3, 7], life: 0.7 });
    this.fx({ type: 'callout', x: hb0.x, y: this.head(hero).y - 100, text: `お仕置きの札……決まり違反：${rule}`, color: '#ff4fa3', size: 20, life: 2.0, wobble: 0.04 });
    this.emit('se', { id: 'maidBell', gain: 0.8 });
    const rooms = m.rooms.map((r, i) => ({ i, r })).filter((q) => q.r.kind === 'punish' && q.r.w * q.r.h <= (CELL(this).maxArea ?? 110));
    const withGirl = rooms.map((q) => ({ ...q, g: this.mansionCellGirls(q.r) })).filter((q) => q.g.length);
    const cell = withGirl.length ? withGirl.sort((a, b) => chebyshev(a.r.x, a.r.y, x, y) - chebyshev(b.r.x, b.r.y, x, y))[0] : rooms.length ? pick(rooms) : null;
    if (!cell) return;
    const owner = cell.g?.[0] ?? null;
    const inside = (p) => inRect(cell.r, p.x, p.y) && ex.map.isWalkable(p.x, p.y) && !ex.unitAt(p.x, p.y) && !this.barrierAt?.(p.x, p.y);
    let to = owner ? (this.freeTilesAround(owner.tx, owner.ty, 1, 2, true) ?? []).filter(inside) : [];
    if (!to.length) { to = []; for (let yy = cell.r.y; yy < cell.r.y + cell.r.h; yy++) for (let xx = cell.r.x; xx < cell.r.x + cell.r.w; xx++) if (inside({ x: xx, y: yy })) to.push({ x: xx, y: yy }); }
    if (!to.length) return;
    const dst = to.sort((a, b) => (owner ? chebyshev(a.x, a.y, owner.tx, owner.ty) - chebyshev(b.x, b.y, owner.tx, owner.ty) : 0))[0];
    if (ex.travel) ex.stopTravel?.('お仕置き');
    this.later(0.5, () => {
      if (this.bound || this.solo || this.defeated || ex.unitAt(dst.x, dst.y)) return;
      hero.moveTo(dst.x, dst.y);
      hero.fromX = dst.x;
      hero.fromY = dst.y;
      ex.refresh?.();
      ex.camera?.snap?.(ex.heroFeet(), ex.map);
      m.cellIn = cell.i;
      const hb = this.body(hero);
      this.fx({ type: 'ring', x: hb.x, y: hb.y + 10, r: 70, squash: 0.5, color: '#ff4fa3', width: 5, alpha: 0.9, life: 0.8 });
      this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 70, text: owner ? `${owner.name}に、独房へ連れていかれた……` : '独房へ、放りこまれた……', color: '#ffd6ec', size: 18, life: 1.8 });
      this.emit('log', 'girlNote', { text: `お仕置きの札（${rule}）：${owner ? `${owner.name}に、` : ''}お仕置き部屋の独房へ連れていかれた` });
      if (!owner) this.lureNearest?.(CELL(this).tagLure ?? 1);
      this.mansionLockCell(cell, owner, { carried: true });
    });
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
      this.later(0.6, () => { if (this.exp.units.includes(m)) this.speak(m, pick(['お帰りなさいませ♡ ……今日は、どこからお世話しましょうか', 'お待ちしておりました♡ ……みんな、ご主人さまのお世話がしたくて', 'お帰りなさいませ♡ ……お疲れでしょう？ 我慢なんて、置いていってくださいね', 'おかえりなさいませ♡ ……さあ、どなたのお部屋から参ります？'])); });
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
    const walk = cell && chebyshev(e.tx, e.ty, x, y) > 1 ? this.walkUnitTo(e, cell.x, cell.y) : 0;   // 2026-12-08：歩いて来る（前は、隣へパッと現れた）
    e.setDir?.(x - e.tx, y - e.ty);
    this.handleEvents(this.conditions.addStatus('pinned', 1), e, null);
    if (walk) this.exp.holdBusy?.(walk + 0.4);
    this.later(0.3 + walk, () => {
      if (!this.exp.units.includes(e)) return;
      this.speak(e, pick(['はい、あーん♡ ……おいしい？', 'お口、あけて？ ……あーん♡', 'ちゃんと食べて♡ ……ほら、あーん', 'こぼしちゃだめですよ？ ……はい、もうひと口♡', 'ひと口ごとに、力が抜けていきますね♡ ……あーん']));
      this.gimmickDrain(e, C.chairMpRate ?? 0.08, 'mouth', 'あーん');
      this.emit('se', { id: 'kissAir', tx: e.tx, ty: e.ty, gain: 0.8 });
      this.charmPartFx?.(e, 'mouth', { big: true });
    });
    this.emit('log', 'girlNote', { text: `大食堂の席に着くと、${e.name}が来て「あーん」された（1 ターン動けない）` });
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
    this.later(0.4, () => { if (this.exp.units.includes(e)) this.speak(e, pick(['つかまえた♡ ……洗いたてのシーツで、ぐるぐる巻き', 'はい、くるくる～♡ ……干したての、いい匂いでしょ？', 'シーツの中で、じっとしてて♡ ……いま、みんなを呼んだから'])); });
  },

  // ---- 舞踏室：ダンス ----
  mansionDance() {
    const C = R(this);
    const hero = this.exp.hero;
    if (this.exp.map.decoAt?.(hero.tx, hero.ty) !== DECO.DANCE || Math.random() >= (C.danceChance ?? 0.35)) return;
    const map = this.exp.map;
    const e = this.exp.units.find((u) => u.kind === 'enemy' && u.hp > 0 && !u.decoyOf && chebyshev(u.tx, u.ty, hero.tx, hero.ty) === 1 && reachOk(map, u.tx, u.ty, hero.tx, hero.ty));   // 2026-12-12：高台の上と下では、手を取れない
    if (!e) return;
    // その子のまわりを、くるりと（反対側へ）。2026-12-12：着く所も、その子と高さの上で触れ合えるマス
    const to = { x: e.tx + (e.tx - hero.tx), y: e.ty + (e.ty - hero.ty) };
    const near = (p) => reachOk(map, e.tx, e.ty, p.x, p.y);
    const cell = this.exp.walk(to.x, to.y) && !this.exp.unitAt(to.x, to.y) && near(to) ? to : pick((this.freeTilesAround(e.tx, e.ty, 1, 1, true) ?? []).filter(near));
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
    this.mansionBell();
  },
  /** 時計塔の鐘（時刻の鐘・時計塔の組の地の利）：階じゅうの子に、居場所を知られる */
  mansionBell() {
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
    this.later(0.5, () => { if (this.exp.units.includes(owner)) this.speak(owner, pick(['あら、新人さん？ ……よく似合ってるわ♡ 今日から、いっしょにご奉仕ね', 'まあ、かわいい♡ ……メイド服、ぴったりじゃない', 'その格好なら、ご奉仕する側ね。……まずは、わたしたちにご奉仕して？'])); });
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

  /** 部屋の値（nobose：のぼせ・drowse：眠気）を n 進める（組み合わせ技の地の利。満タンなら、いつもの湯あたり・寝落ち） */
  mansionRoomMeter(key, n) {
    const run = this.save.currentRun;
    if (key !== 'nobose' && key !== 'drowse') return;
    run[key] = Math.max(0, (run[key] ?? 0) + n - 1);
    if (key === 'nobose') this.mansionSteam();
    else {
      const last = this.exp.lastWaitTurn;
      this.exp.lastWaitTurn = null;   // 待ったぶんの上乗せは、ここでは無し
      this.mansionMusic();
      this.exp.lastWaitTurn = last;
    }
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
    const fx0 = hero.tx;
    const fy0 = hero.ty;
    hero.moveTo(to.x, to.y);
    hero.fromX = to.x;
    hero.fromY = to.y;
    ex.refresh?.();
    const D = this.warpVisual?.(hero, fx0, fy0, from, { color: '#ff6a4a' }) ?? 0;   // 2026-12-04：鳥居の光に溶けて、別の鳥居から現れる
    this.emit('se', { id: tricked ? 'foxTrick' : 'heroWarp', gain: 0.9 });
    if (tricked) tricked.lured = true;
    this.later(D * 0.62, () => {
      const hb = this.body(hero);
      if (tricked) {
        this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 110, text: `鳥居で、化かされた……（${tricked.name}のそば）`, color: '#ffb36b', size: 22, life: 2.0, wobble: 0.05 });
        this.later(0.5, () => { if (ex.units.includes(tricked)) this.speak(tricked, TORII_FOX_LINE[tricked.speciesId] ?? 'こんこん♡ ……鳥居は、狐の通り道じゃ'); });
      } else this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 100, text: '鳥居をくぐって……別の鳥居へ', color: '#ffb36b', size: 19, life: 1.6 });
    });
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
    if (near.length && Math.random() < 0.5) this.speak(pick(near), pick(['あら、お休みですか♡ ……添い寝して、さしあげましょうか', 'ふかふかでしょう？ ……しばらく、起き上がれないわね♡', 'そのまま、横になってて？ ……すぐ、そっちへ行くから']));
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
    if (this.bindReachOk?.(e) === false) return null;   // 2026-12-12：高台の上と下からは、手が届かない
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
    if (this.bindReachOk?.(e) === false) return undefined;   // 2026-12-12：高台の上と下からは、突き落とせない
    const m = ex.map;
    let x = hero.tx;
    let y = hero.ty;
    for (let i = 0; i < (P.dist ?? 2); i++) {
      const nx = x + tac.dx;
      const ny = y + tac.dy;
      if (!m.isWalkable(nx, ny) || ex.unitAt(nx, ny) || m.heightAt(nx, ny) > m.heightAt(x, y) || !climbOk(m, x, y, nx, ny)) break;   // 2026-12-12：段の決まりでも、上へは押さない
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
    this.later(0.6, () => { if (ex.units.includes(e)) this.speak(e, pick(['あはっ、落ちちゃった♡ ……上がってこれる？', 'そこから見上げる顔、かわいい♡', '下で待ってて。……みんな来るから', '上がりたいなら、段まで歩いておいで？ ……遠いけど♡', 'ほら、下の子たちが手を振ってるよ♡'])); });
    this.emit('log', 'girlNote', { text: `${e.name}に、段差の下へ突き落とされた（上るのは、段からだけ）` });
    this.actedThisTurn = true;
    return null;
  }

};
