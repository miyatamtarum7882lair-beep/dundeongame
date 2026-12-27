// File: src/dungeon/explore/stageRules.js
// Exploration のメソッド（2026-12-27。dungeon/exploration.js から分けた）：ステージごとの決まり（娼館の部屋と鏡・歓楽街の夜と隠れ家・瓦礫）
import { stageCfg } from '../../data/stages.js';
import { ENEMIES_BY_ID } from '../../data/enemies.js';
import { ADVENTURERS, pickAdventurer } from '../../data/adventurers.js';
import { pick as pickLine } from '../../core/util.js';
import { chebyshev, bfsDistances } from '../gridMath.js';
import { pickTerrain } from '../meadowTerrains.js';
import { TILE, DECO } from '../tiles.js';

/** ステージごとの決まり（娼館の部屋と鏡・歓楽街の夜と隠れ家・瓦礫） */
export const stageRuleMethods = {
  // ---- 大娼館（data/brothelFloors.js）----
  /** 扉の札・格子・館の場・お出迎えの列・囚われの客・指名ナンバーワン */
  setupBrothel(gen, V) {
    const G = gen.brothel;
    this.brothel = { ...G, mirrorHits: {} };
    const c = this.combat;
    const S = stageCfg(this.B, this.save.currentRun.stageId);
    const rooms = this.map.rooms;
    const inside = (idx) => {
      const r = rooms[idx];
      return r ? this.units.filter((u) => u.kind === 'enemy' && u.tx >= r.x && u.tx < r.x + r.w && u.ty >= r.y && u.ty < r.y + r.h) : [];
    };
    // 格子見世：扉の代わりに、壊せる格子。中の子は、格子が壊れるまで出てこない
    for (const d of G.doors.filter((x) => x.kind === 'lattice')) {
      c.barriers().push({ x: d.x, y: d.y, turns: 99999, hp: 3, maxHp: 3, owner: null, color: '#ff4f9a', sub: '#ffd6ec', label: '魔力の檻', latticeRoom: d.room });
    }
    for (const [idx, kind] of Object.entries(G.kinds)) {
      if (kind === 'lattice') for (const u of inside(+idx)) { u.caged = true; u.cageRoom = +idx; }
    }
    // 館の場（湯けむり・お香）
    for (const z of G.zones) {
      c.hazards().push({ kind: 'zone', zone: z.zone, cx: z.x, cy: z.y, r: z.r, turns: 99999, follow: false, owner: null,
        color: z.zone === 'wet' ? '#9fe3ff' : '#ff8fc0', sub: '#ffffff', label: z.zone === 'wet' ? '湯けむり' : '魔香', attr: null });
    }
    // お出迎えの列（ロビー）
    for (const g of G.greeters) {
      let sp = null;
      for (let i = 0; i < 12; i++) {
        sp = this.randomSpecies();
        if (!ENEMIES_BY_ID[sp]?.strong) break;
      }
      const at = this.unitAt(g.x, g.y) ? this.freeNear(g.x, g.y) : g;   // 2026-12-25：先に出てきた相方の子がいるマスに、重ねない
      const e = this.spawnEnemy(sp, at.x, at.y);
      if (e) { e.greeter = true; e.setDir?.(0, 1); }
    }
    // 囚われの客の間：接客中の部屋で、冒険者（NPC）が吸われている。助けると、お礼
    if (V.captives) {
      const busy = Object.entries(G.kinds).filter(([, k]) => k === 'busy').map(([i]) => +i).sort(() => Math.random() - 0.5);
      let n = V.captives[0] + Math.floor(Math.random() * (V.captives[1] - V.captives[0] + 1));
      const used = new Set(this.units.filter((u) => u.kind === 'adventurer').map((u) => u.speciesId));
      for (const idx of busy) {
        if (n <= 0) break;
        const e = inside(idx).find((u) => !u.npcHold);
        if (!e) continue;
        const spot = this.freeNear(e.tx, e.ty);
        if (spot.x === e.tx && spot.y === e.ty) continue;
        const pool = ADVENTURERS.filter((a) => !used.has(a.id));
        const def = pickAdventurer(pool, this.B);
        if (!def) break;
        used.add(def.id);
        const a = this.spawnAdventurer(def, spot.x, spot.y);
        c.adventurerBind(e, a, { force: true });   // はじめから捕まっている
        n -= 1;
      }
    }
    // 貴賓室：結界を張る強敵が「指名ナンバーワン」（エリート）
    if (V.vip) {
      const want = S.strong?.guarantee ?? [];
      const e = this.units.find((u) => u.kind === 'enemy' && u.decoyOf == null && want.includes(u.speciesId));
      if (e) {
        c.makeElite(e);
        e.name = `指名No.1・${e.name}`;
        e.vip = true;
      }
    }
    c.emit('log', 'brothelFloor', { name: V.name, desc: V.desc });
  },

  /** 大娼館：鏡張りの壁か（大きな姿見も） */
  isMirrorPane(x, y) {
    return Boolean(this.brothel && this.map && !this.base && this.map.tileAt(x, y) === TILE.WALL && this.map.decoAt(x, y) === DECO.MIRROR);
  },

  /** 鏡張りの壁に体当たり：1 回目はひび、2 回目で割れて曇る（技が跳ね返らなくなり、映った結界も消える）。弁償代を払う（ターンを使う） */
  smashMirror(x, y) {
    const S = stageCfg(this.B, this.save.currentRun.stageId);
    const c = this.combat;
    const map = this.map;
    const k = y * map.w + x;
    const gm = this.brothel.grandMirror;
    const grand = Boolean(gm && gm.x === x && gm.y === y);
    const floor = this.save.currentRun.floor ?? 1;
    const fee = Math.round((grand ? S.grandMirrorFee : S.mirrorFee) * floor);
    if (this.travel) this.stopTravel('鏡');
    this.beginTurn();
    const hits = (this.brothel.mirrorHits[k] = (this.brothel.mirrorHits[k] ?? 0) + 1);
    const p = c.body({ tx: x, ty: y });
    c.swingPose?.(x - this.hero.tx, y - this.hero.ty);
    c.emit('se', { id: 'thud', tx: x, ty: y });
    if (hits < (S.mirrorHits ?? 2)) {
      c.fx({ type: 'impact', x: p.x, y: p.y - 20, size: 40, color: '#e8e0ff' });
      c.fx({ type: 'callout', x: p.x, y: p.y - 80, text: `ピシッ……（もう一度で割れる・弁償 ${fee}G）`, color: '#e8e0ff', size: 20 });
      c.emit('log', 'mirrorCracked', { fee });
    } else {
      if (grand) {
        for (let i = 0; i < map.deco.length; i++) if (map.deco[i] === DECO.MIRROR) map.deco[i] = DECO.NONE;
        map.tiles[k] = TILE.FLOOR;   // 大きな姿見は、割れると通れる
        this.brothel.grandMirror = null;
        c.exp.barriers = c.barriers().filter((b) => b.mirrorKey == null);
      } else {
        map.deco[k] = DECO.NONE;
        c.exp.barriers = c.barriers().filter((b) => b.mirrorKey !== k);
      }
      map.computeEdges();
      const run = this.save.currentRun;
      const paid = Math.min(run.gold ?? 0, fee);
      run.gold = (run.gold ?? 0) - paid;
      const short = fee - paid;
      const hb = c.body(this.hero);
      if (paid > 0) c.fx({ type: 'damage', delay: 0.3, x: hb.x, y: c.head(this.hero).y - 50, text: `弁償 -${paid}G`, style: 'mp' });
      if (short > 0) {
        const mp = Math.min(c.mpRoom(), short * 2);
        c.hs.mp -= mp;
        c.fx({ type: 'callout', delay: 0.4, x: hb.x, y: c.head(this.hero).y - 90, text: `お金が足りない……体で払う（我慢 -${mp}）`, color: '#ff7ac8', size: 20 });
      }
      c.fx({ type: 'impact', x: p.x, y: p.y - 20, size: 60, color: '#e8e0ff' });
      c.fx({ type: 'burst', x: p.x, y: p.y - 30, shapes: ['star', 'dot', 'heartLine'], colors: ['#ffffff', '#c9b8ff', '#ffd6ec'], count: grand ? 40 : 24, speed: [100, 280], size: [3, 8], life: 0.8, gravity: 260 });
      c.fx({ type: 'callout', x: p.x, y: p.y - 80, text: grand ? 'パリーン！ ……この階の魔鏡が、ぜんぶ曇った' : 'パリーン！ 魔鏡が曇った', color: '#e8e0ff', size: 22 });
      c.emit('log', grand ? 'grandMirrorBroken' : 'mirrorBroken', { fee: paid, short });
    }
    c.actedThisTurn = true;
    this.endHeroAction(null);
    return true;
  },

  doorAt(x, y) {
    return this.brothel?.doors.find((d) => d.x === x && d.y === y) ?? null;
  },

  /** 個室の扉を開ける（主人公が入った・敵が通った）。札に書いてあったとおりのことが起きる */
  openRoomDoor(x, y, byHero = false) {
    const d = this.doorAt(x, y);
    if (!d || d.opened || d.kind === 'lattice') return false;
    this.combat.emit('se', { id: 'doorCreak', tx: x, ty: y, gain: 0.8 });   // 2026-12-11：SE（前は無音）
    for (const o of this.brothel.doors) {
      if (o.room !== d.room || o.kind === 'lattice') continue;
      o.opened = true;
      this.map.deco[o.y * this.map.w + o.x] = DECO.NONE;
    }
    if (!byHero) return true;
    const r = this.map.rooms[d.room];
    const inside = r ? this.units.filter((u) => u.kind === 'enemy' && u.tx >= r.x && u.tx < r.x + r.w && u.ty >= r.y && u.ty < r.y + r.h) : [];
    const c = this.combat;
    const hb = c.body(this.hero);
    const hy = c.head(this.hero).y;
    const S = stageCfg(this.B, this.save.currentRun.stageId);
    if (d.kind === 'vacant' || !inside.length) {
      c.fx({ type: 'callout', x: hb.x, y: hy - 60, text: '空き部屋', color: '#bcd6ff', size: 20 });
      c.emit('log', 'doorVacant', {});
      return true;
    }
    for (const u of inside) u.lured = true;
    if (d.kind === 'nominate') {
      // 指名待ち：手招きに乗ってしまった。見とれて動けず、経験値も濃くなる（得るものは無い）
      c.handleEvents(c.conditions.addStatus('charmed', 1), inside[0], null);
      c.addDensity?.(S.nominateDensity ?? 30);
      c.fx({ type: 'wash', color: '#ff4f9a', alpha: 0.25, mode: 'full', life: 1.0 });
      c.fx({ type: 'callout', x: hb.x, y: hy - 60, text: 'お待ちかねだった……♡', color: '#ff4f9a', size: 24, wobble: 0.1 });
      c.later(0.3, () => c.speak(inside[0], pickLine(['いらっしゃいませ♡ ご指名、ありがとうございます', '来てくれると思ってた♡ さ、となりにどうぞ', 'ご指名ありがとう。今夜は、帰さないからね？', '扉、自分で開けちゃったね♡ いらっしゃいませ', 'お待ちしてました。……ずっと、手招きしてたんだよ？'])));
      c.emit('log', 'doorNominate', { name: inside[0].name });
    } else {
      c.fx({ type: 'callout', x: hb.x, y: hy - 60, text: 'お邪魔虫……！', color: '#ff9fd0', size: 22 });
      c.later(0.3, () => c.speak(inside[0], pickLine(['あら……のぞき見？ いけないお客さん♡', 'こら、順番は守らなきゃ。……でも、気になる？', 'のぞきに来たの？ 次は、あなたの番にしてあげる', 'ふふ、見ちゃった？ 内緒にしてあげるね♡', 'いま取りこみ中……あとで、ちゃんと相手してあげる'])));
      c.emit('log', 'doorBusy', { name: inside[0].name });
    }
    return true;
  },

  /** 呼び鈴：近くの子が集まってくる。代わりに、ボーイさんのお世話（MP 回復・チップ・階段の場所） */
  ringBell(x, y) {
    const b = this.brothel?.bells.find((o) => o.x === x && o.y === y && !o.used);
    if (!b) return false;
    b.used = true;
    const S = stageCfg(this.B, this.save.currentRun.stageId).bell ?? { noise: 10, mpHeal: 0.15, tip: 20 };
    const V = this.brothelVariant ?? {};
    const c = this.combat;
    let heard = 0;
    for (const u of this.units) {
      if (u.kind !== 'enemy' || u.caged || chebyshev(u.tx, u.ty, x, y) > S.noise) continue;
      if (!u.lured) heard += 1;
      u.lured = true;
    }
    const hs = c.hs;
    const mp = Math.min(hs.maxMp - hs.mp, Math.round(hs.maxMp * S.mpHeal));
    hs.mp += mp;
    const floor = this.save.currentRun.floor ?? 1;
    const tip = Math.round(S.tip * floor * (V.bellTipMul ?? 1));
    const hb = c.body(this.hero);
    c.eco.gainGold(tip, hb.x, c.head(this.hero).y - 40);
    // 階段の場所を教えてもらう
    for (let i = 0; i < this.map.tiles.length; i++) if (this.map.tiles[i] === TILE.STAIRS) this.map.explored[i] = 1;
    this.stairsRevealed = !this.bossGateShut();
    c.emit('se', { id: 'holyChime', tx: x, ty: y });
    c.fx({ type: 'ring', x: hb.x, y: hb.y - 20, r: 120, color: '#ffd36b', width: 5, alpha: 0.8, life: 0.9 });
    if (mp > 0) c.fx({ type: 'damage', delay: 0.2, x: hb.x, y: c.head(this.hero).y - 20, text: `我慢 +${mp}`, style: 'heal' });
    c.fx({ type: 'callout', x: hb.x, y: c.head(this.hero).y - 80, text: `チリーン♪ 召使いの小悪魔がお世話（${heard} 人が気づいた）`, color: '#ffd36b', size: 20, life: 1.8 });
    c.emit('log', 'bellRung', { count: heard, mp, gold: tip });
    return true;
  },

  /** 格子が壊れた：中の子が出てくる */
  onLatticeBroken(room) {
    for (const u of this.units) {
      if (u.kind !== 'enemy' || u.cageRoom !== room || !u.caged) continue;
      u.caged = false;
      u.lured = true;
      this.combat.speak(u, pickLine(['やっと、出られた……♡ 待ってたのよ？', '開けてくれたの？ ありがと。お礼、たっぷりしなきゃね', 'ずっと格子ごしに見てたの。……やっと、さわれる', '自分で檻を壊しちゃうなんて、やさしいんだ♡', 'ふふ、出してくれたってことは……そういうこと、だよね？']));
    }
  },

  /** 主人公の番の終わり：扉の上に立った子は、扉を開ける */
  tickBrothel() {
    if (!this.brothel) return;
    for (const u of this.units) if (u.kind === 'enemy') this.openRoomDoor(u.tx, u.ty, false);
  },

  /** 札の街区ごとに、出口の条件をくじで（繁華街でなければ null） */
  exitOptions(terrains) {
    const SC = stageCfg(this.B, this.save.currentRun.stageId);
    if (!SC?.exits || !terrains?.length) return null;
    return Object.fromEntries(terrains.map((t) => [t, pickTerrain(SC.exits, Math.random)]));
  },

  setupDistrict(gen) {
    const SC = stageCfg(this.B, this.save.currentRun.stageId);
    this.district = null;
    if (!SC.night || this.map.dcfg?.layout !== 'district') return;
    const run = this.save.currentRun;
    const casino = gen.terrain === 'casino';
    const exit = this.bossGate ? 'boss' : casino ? 'lamp' : SC.exits?.[run.nextExit] ? run.nextExit : pickTerrain(SC.exits ?? { night: {} }, Math.random) ?? 'night';
    run.nextExit = null;
    const s = gen.stairs;
    this.night = { turns: 0, at: (exit === 'boss' ? SC.boss.exit.nightTurns : SC.exits?.[exit]?.nightTurns) ?? SC.night.turns, fallen: false, stairs: { x: s.x, y: s.y }, exit };
    this.district = { terrain: gen.terrain, exit, info: gen.district ?? {}, gambles: [], open: exit === 'lamp' };
    if (exit === 'lamp') this.map.explored[s.y * this.map.w + s.x] = 1;   // 遠くの灯り：出口は、はじめから見えている
    else if (exit !== 'boss') this.map.tiles[s.y * this.map.w + s.x] = TILE.FLOOR;   // 夜（または鍵）までは、ただの道。ボスが守る出口は、階の準備のおわりに消す（bossGate.js）
    if (exit === 'key') {
      // 鍵を持つ子：出口に近いほうの半分から、くじで 1 人（ボス・ユニーク・エリートは持たない）
      const toExit = bfsDistances(this.map.w, this.map.h, (x, y) => this.map.isWalkable(x, y) || (x === s.x && y === s.y), s.x, s.y);
      const dist = toExit.map((v) => (v < 0 ? 9999 : -v));
      const all = this.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && !u.boss);
      const plain = all.filter((u) => !u.unique && !u.elite);
      const cand = (plain.length ? plain : all).sort((p, q) => (dist[q.ty * this.map.w + q.tx] ?? 0) - (dist[p.ty * this.map.w + p.tx] ?? 0));
      const u = cand[Math.floor(Math.random() * Math.max(1, Math.ceil(cand.length / 2)))];
      if (u) {
        u.keyHolder = true;
        u.eventMark = { text: '🔑 出口の鍵を持っている', color: '#ffd36b' };
      } else this.revealDistrictExit(null);
    }
    this.combat.districtSetup?.(gen);   // 街区のしくみ・賭けのイベント（combatDistrict.js）
    const X = SC.exits?.[exit];
    if (X) this.emit('log', 'girlNote', { text: `出口：${X.icon} ${X.label}……${X.desc}` });
  },

  /** 繁華街の出口を開ける（鍵を手に入れた・鍵の子がいなくなった）。by：鍵を持っていた子 */
  revealDistrictExit(by) {
    const d = this.district;
    if (!d || d.open || !this.night) return;
    d.open = true;
    const { x, y } = this.night.stairs;
    this.map.tiles[y * this.map.w + x] = TILE.STAIRS;
    this.map.explored[y * this.map.w + x] = 1;
    this.emit('districtExit', { x, y, by: by?.name ?? null });
    if (this.hero) this.refresh();
  },

  /** スラム街のがれきの壁か */
  isRubble(x, y) {
    return Boolean(this.district && this.map && this.map.tileAt(x, y) === TILE.WALL && this.map.decoAt(x, y) === DECO.RUBBLE);
  },

  /** がれきの壁を叩く：hits 回で崩れて通れる。音で、まわりの子が気づく（ターンを使う） */
  smashRubble(x, y) {
    const R = stageCfg(this.B, this.save.currentRun.stageId).terrains?.slum?.rubble ?? { hits: 2, noise: 9 };
    const c = this.combat;
    const map = this.map;
    const k = y * map.w + x;
    if (this.travel) this.stopTravel('がれき');
    this.beginTurn();
    this.district.rubbleHits ??= {};
    const hits = (this.district.rubbleHits[k] = (this.district.rubbleHits[k] ?? 0) + 1);
    const p = c.body({ tx: x, ty: y });
    c.swingPose?.(x - this.hero.tx, y - this.hero.ty);
    c.emit('se', { id: 'thud', tx: x, ty: y });
    if (hits < R.hits) {
      c.fx({ type: 'impact', x: p.x, y: p.y - 20, size: 40, color: '#c8a27a' });
      c.fx({ type: 'callout', x: p.x, y: p.y - 80, text: 'ガラッ……（もう一度で崩れる）', color: '#e8d2b0', size: 20 });
    } else {
      map.tiles[k] = TILE.FLOOR;
      map.deco[k] = DECO.DEBRIS;
      map.computeEdges();
      c.fx({ type: 'impact', x: p.x, y: p.y - 20, size: 60, color: '#c8a27a' });
      c.fx({ type: 'burst', x: p.x, y: p.y - 24, shapes: ['dot', 'star'], colors: ['#c8a27a', '#8a6a4a', '#ffd6ec'], count: 22, speed: [80, 240], size: [3, 7], life: 0.8, gravity: 300 });
      const n = c.districtNoise?.(x, y, R.noise) ?? 0;
      c.fx({ type: 'callout', x: p.x, y: p.y - 80, text: n ? `ガラガラッ……近道ができた（音で ${n} 人が気づいた）` : 'ガラガラッ……近道ができた', color: '#e8d2b0', size: 20 });
      this.emit('log', 'girlNote', { text: `がれきの壁を崩して、近道を作った${n ? `……崩れる音で、${n} 人が気づいた` : ''}` });
    }
    c.actedThisTurn = true;
    this.endHeroAction(null);
    return true;
  },

  /** 夜まであと何ターンか（繁華街でなければ null。もう夜なら 0） */
  nightLeft() {
    if (!this.night) return null;
    return this.night.fallen ? 0 : Math.max(0, this.night.at - this.night.turns);
  },

  tickNight() {
    const n = this.night;
    if (!n || n.fallen) return;
    n.turns += 1;
    if (n.turns < n.at) return;
    const SC = stageCfg(this.B, this.save.currentRun.stageId);
    if (!SC.night) { this.night = null; return; }   // 冒険が終わって、別のステージに戻った
    n.fallen = true;
    const { x, y } = n.stairs;
    const exit = n.exit ?? 'night';
    if (exit === 'night') {
      this.map.tiles[y * this.map.w + x] = TILE.STAIRS;
      this.map.explored[y * this.map.w + x] = 1;
      if (this.district) this.district.open = true;
    }
    // 鍵を持つ子：夜になると、自分から来る
    if (exit === 'key') for (const u of this.units) if (u.keyHolder) u.lured = true;
    // 夜は、街の子たちが元気になる
    for (const u of this.units) if (u.kind === 'enemy') u.level += SC.night.levelAdd;
    this.emit('nightFall', { x, y, levelAdd: SC.night.levelAdd, exit });
    this.refresh();
  }
};
