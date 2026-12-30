// File: src/dungeon/explore/fixtures.js
// Exploration のメソッド（2026-12-27。dungeon/exploration.js から分けた）：階の仕掛けを置く（高低差・吹き抜け・泉・祭壇・像・カジノ・牢）
import { bfsDistances } from '../gridMath.js';
import { stageCfg } from '../../data/stages.js';
import { isShooter } from '../../data/girlShots.js';
import { ENEMIES_BY_ID } from '../../data/enemies.js';
import { charmAttrsOf } from '../../data/charmAttrs.js';
import { ALTAR_ATTRS } from '../../battle/combatPartAltar.js';
import { TILE, DECO } from '../tiles.js';

/** 階の仕掛けを置く（高低差・吹き抜け・泉・祭壇・像・カジノ・牢） */
export const fixtureMethods = {
  /**
   * カジノの台（2026-11-28。battle/casino.js・ui/casinoView.js）：繁華街の最後の階「カジノの館」に、3 台。ぶつかると、台の画面が開く
   *   主人公から 4〜16 歩の、空いた床（たがいに 4 マス以上はなす）
   */
  placeCasinoTables(floor) {
    const run = this.save.currentRun;
    if (run.stageId !== 'district' || floor < (this.dcfg.floorsPerDungeon ?? Infinity)) return [];
    if (this.hero) this.heroDist = bfsDistances(this.map.w, this.map.h, this.walk, this.hero.tx, this.hero.ty);
    // 3 種類から、tables 台（くじ）
    const all = [['casinoSlot', 'スロットの台'], ['casinoRoulette', 'ルーレットの台'], ['casinoHighLow', 'ハイ＆ローの台']].sort(() => Math.random() - 0.5);
    const kinds = all.slice(0, stageCfg(this.B, run.stageId).casino?.tables ?? 3);
    const cells = [];
    for (let y = 1; y < this.map.h - 1; y++) for (let x = 1; x < this.map.w - 1; x++) {
      const d = this.heroDist?.[y * this.map.w + x];
      if (!(d >= 4 && d <= 16) || this.map.tileAt(x, y) !== TILE.FLOOR || this.unitAt(x, y)) continue;
      const st = this.map.stairs;
      if (st && st.x === x && st.y === y) continue;
      cells.push({ x, y });
    }
    const out = [];
    for (const [kind, name] of kinds) {
      const ok = cells.filter((p) => out.every((u) => Math.max(Math.abs(u.tx - p.x), Math.abs(u.ty - p.y)) >= 4));
      const p = ok[Math.floor(Math.random() * ok.length)];
      if (!p) break;
      const u = this.spawn({ kind: 'prop', speciesId: kind, name, spriteId: null, color: '#ffd36b' }, p.x, p.y);
      u.prop = { kind, casino: true };
      out.push(u);
    }
    if (out.length) this.emit('log', 'girlNote', { text: `カジノの館……${out.map((u) => u.name.replace('の台', '')).join('・')}の台がある（ぶつかると遊べる。チップは、お金か経験値で買う）` });
    return out;
  },

  /**
   * 狩り場の起伏（2026-12-02。dungeon/terrainRelief.js）
   *   高台の狙撃：台の手前のふちに、遠くから撃てる子（perch・sniper）。主人公が台に上がってくるまで、降りてこない
   *   挟み撃ちの通路：覚えておく（checkAmbush）
   */
  setupRelief(gen) {
    const R = this.B.relief ?? {};
    const S = R.sniper ?? {};
    const ranged = (sp) => isShooter(sp) || (ENEMIES_BY_ID[sp]?.skills ?? []).some((id) => (this.B.skills[id]?.range ?? 1) >= 2);
    let fromPool = false;   // 階の子の種族から選んだ（randomSpecies と違い、まだ数えていない）
    const pickSp = () => {
      const pool = (gen.enemySpawns ?? []).map((s) => s.species).filter((sp) => ranged(sp) && !ENEMIES_BY_ID[sp]?.unique && !ENEMIES_BY_ID[sp]?.boss);
      fromPool = pool.length > 0;
      if (pool.length) return pool[Math.floor(Math.random() * pool.length)];
      for (let i = 0; i < 40; i++) { const sp = this.randomSpecies(); if (sp && ranged(sp)) return sp; }
      return null;
    };
    // 大娼館の扉のある部屋（個室）の子は、動かさない
    const doorRooms = (gen.brothel?.doors ?? []).map((d) => gen.rooms?.[d.room]).filter(Boolean);
    const inDoorRoom = (u) => doorRooms.some((r) => u.tx >= r.x && u.tx < r.x + r.w && u.ty >= r.y && u.ty < r.y + r.h);
    for (const d of gen.relief.daises ?? []) {
      if (Math.random() >= (S.chance ?? 0.75)) continue;
      const spots = d.perch.filter((p) => !this.unitAt(p.x, p.y) && Math.max(Math.abs(p.x - gen.start.x), Math.abs(p.y - gen.start.y)) >= 5).sort(() => Math.random() - 0.5);
      const n = (S.min ?? 1) + Math.floor(Math.random() * ((S.max ?? 2) - (S.min ?? 1) + 1));
      for (const p of spots.slice(0, n)) {
        // その階にいる、遠くから撃てる子を台へ（階の子の数は変えない）。いなければ、新しく
        let u = this.units.find((x) => x.kind === 'enemy' && !x.perch && !x.shore && !x.decoyOf && !x.caged && !x.seated && !x.dojoRole && !x.lurking && !inDoorRoom(x) && !ENEMIES_BY_ID[x.speciesId]?.lurksDeadEnd && !ENEMIES_BY_ID[x.speciesId]?.unique && !ENEMIES_BY_ID[x.speciesId]?.boss && ranged(x.speciesId) && Math.max(Math.abs(x.tx - this.hero.tx), Math.abs(x.ty - this.hero.ty)) >= 5);
        if (u) { u.moveTo(p.x, p.y); u.fromX = p.x; u.fromY = p.y; }
        else if (!this.bossGate) {   // ボスの階では、新しく足さない（まわりの子は bossFloor.guards 人まで。2026-12-29）
          const sp = pickSp();
          u = sp ? this.spawnEnemy(sp, p.x, p.y) : null;
          if (u && fromPool) this.countSpawnSeen(u.speciesId);   // randomSpecies は、もう数えている
        }
        if (u) { u.perch = true; u.sniper = true; u.setDir?.(0, 1); }
      }
    }
    this.ambushes = (gen.relief.ambushes ?? []).map((a) => ({ ...a, armed: true, told: false }));
    // 地下室の牢（2026-12-02）：はじめは空（だれも閉じこめられていない）
  },

  /**
   * 吹き抜けの大広間（2026-11-23）：2 階の回廊に、遠くの技を持つ子（perch。上から撃つだけ）。1 階に、ふつうの子
   */
  setupAtrium(gen) {
    const C = stageCfg(this.B, this.save.currentRun.stageId)?.bossMap;
    if (!C) return;
    const ri = (r) => r.min + Math.floor(Math.random() * (r.max - r.min + 1));
    const ranged = (sp) => (ENEMIES_BY_ID[sp]?.skills ?? []).some((id) => (this.B.skills[id]?.range ?? 1) >= 2);
    const pickSp = (want) => {
      for (let i = 0; i < 40; i++) {
        const sp = this.randomSpecies();
        if (sp && (!want || ranged(sp))) return sp;
      }
      return null;
    };
    const take = (list) => list.splice(Math.floor(Math.random() * list.length), 1)[0];
    const perch = gen.atrium.perch.filter((p) => this.walk(p.x, p.y) && !this.unitAt(p.x, p.y));   // 柱の立ったマスは除く（2026-12-29。前は、柱の中に女の子がいることがあった）
    for (let i = 0, n = ri(C.perch); i < n && perch.length; i++) {
      const p = take(perch);
      const sp = pickSp(true);
      const u = sp ? this.spawnEnemy(sp, p.x, p.y) : null;
      if (u) { u.perch = true; u.setDir?.(this.hero.tx - u.tx, this.hero.ty - u.ty); }
    }
    const far = gen.atrium.ground.filter((p) => this.walk(p.x, p.y) && !this.unitAt(p.x, p.y) && Math.max(Math.abs(p.x - gen.start.x), Math.abs(p.y - gen.start.y)) >= 6);
    for (let i = 0, n = ri(C.ground); i < n && far.length; i++) {
      const p = take(far);
      const sp = pickSp(false);
      if (sp) this.spawnEnemy(sp, p.x, p.y);
    }
    this.emit('log', 'girlNote', { text: '吹き抜けの大広間……2 階の回廊から、女の子たちが見下ろしている（上がる階段は、西と東の 2 つだけ）' });
  },

  /** 牢獄の区画（2026-11-23）：閉じた牢のいくつかに、女の子を入れる（牢から出られない。格子の隣を通ると、手を伸ばしてくる） */
  cagePrisoners(gen) {
    this.prisonCells = gen.cells ?? [];   // 地下室の牢も入る（はじめは空）
    const T = stageCfg(this.B, this.save.currentRun.stageId)?.terrains?.prison;
    if (gen.terrain !== 'prison' || !T || !this.prisonCells.length) return;
    const closed = this.prisonCells.filter((c) => !c.open).sort(() => Math.random() - 0.5);
    const n = Math.min(closed.length, T.prisoners.min + Math.floor(Math.random() * (T.prisoners.max - T.prisoners.min + 1)));
    for (const c of closed.slice(0, n)) {
      const p = c.inside.find((q) => !this.unitAt(q.x, q.y));
      const sp = p ? this.randomSpecies() : null;
      const u = sp ? this.spawnEnemy(sp, p.x, p.y) : null;
      if (!u) continue;
      u.caged = true;
      u.setDir?.(0, c.bars[0].y > p.y ? 1 : -1);
    }
  },

  // ---- 捧げの泉（2026-12-01。battle/combatFountain.js）：女の子に捧げるための泉。主人公には損しかない ----
  placeFountain(gen) {
    const C = this.B.fountain;
    const bm = gen.relief?.basement;   // 地下室（2026-12-02）：あれば、必ずそのまん中に
    if (C && bm) {
      this.combat.emit('log', 'girlNote', { text: bm.note ?? 'この階には地下室がある……細い階段の下から、捧げの泉の水音と、牢の鎖の音が聞こえる' });   // 地下の種類ごと（2026-12-18）
      return { x: bm.cx, y: bm.cy, offered: 0, basement: true };
    }
    if (!C || Math.random() >= (C.chance ?? 0)) return null;
    const st = this.map.stairs;
    const rooms = (gen.rooms ?? []).filter((r) => r.w >= 3 && r.h >= 3 && !r.noFixture && !(gen.start.x >= r.x && gen.start.x < r.x + r.w && gen.start.y >= r.y && gen.start.y < r.y + r.h));
    for (const r of rooms.sort(() => Math.random() - 0.5)) {
      const x = r.x + Math.floor(r.w / 2);
      const y = r.y + Math.floor(r.h / 2);
      if (this.map.tileAt(x, y) !== TILE.FLOOR || this.unitAt(x, y) || this.specialTiles.some((t) => t.x === x && t.y === y)) continue;
      if (this.pickups?.some((p) => p.x === x && p.y === y) || (st && Math.max(Math.abs(st.x - x), Math.abs(st.y - y)) <= 1)) continue;
      const m = this.merchant;   // 2026-12-01：行商ちゃんの店と重ならない（2 マスあける）
      if (m && Math.max(Math.abs(m.tx - x), Math.abs(m.ty - y)) <= 2) continue;
      if (this.sealsFloor(x, y)) continue;   // 2026-12-19：奥の床を閉じこめる所には、置かない
      return { x, y, offered: 0 };
    }
    return null;
  },

  // ---- 部位の祭壇（2026-12-03。battle/combatPartAltar.js）：おっぱい・足・お尻・唇・おてて。その階の子の部位から選ぶ ----
  placePartAltars(gen) {
    const C = this.B.partAltar;
    if (!C || Math.random() >= (C.chance ?? 0)) return [];
    // その階の子の部位の数（多い部位ほど選ばれやすい）
    const cnt = new Map();
    for (const u of this.units) if (u.kind === 'enemy' && !u.decoyOf) for (const a of charmAttrsOf(u.speciesId)) if (ALTAR_ATTRS.includes(a)) cnt.set(a, (cnt.get(a) ?? 0) + 1);
    const n = 1 + Math.floor(Math.random() * (C.max ?? 1));
    const kinds = [];
    while (kinds.length < n) {
      const pool = ALTAR_ATTRS.filter((a) => !kinds.includes(a)).map((a) => [a, (cnt.get(a) ?? 0) + 0.3]);
      if (!pool.length) break;
      let r = Math.random() * pool.reduce((s, [, w]) => s + w, 0);
      kinds.push((pool.find(([, w]) => (r -= w) < 0) ?? pool[0])[0]);
    }
    const inStart = (r) => gen.start.x >= r.x && gen.start.x < r.x + r.w && gen.start.y >= r.y && gen.start.y < r.y + r.h;
    const rooms = (gen.rooms ?? []).filter((r) => r.w >= 4 && r.h >= 4 && !r.noFixture && !inStart(r));
    const st = this.map.stairs;
    const out = [];
    const ok = (x, y) => {
      if (this.map.tileAt(x, y) !== TILE.FLOOR || !this.walk(x, y) || this.unitAt(x, y)) return false;
      if (this.map.deco?.[y * this.map.w + x] === DECO.STEPS) return false;
      if (this.specialTiles.some((t) => t.x === x && t.y === y) || this.pickups?.some((p) => p.x === x && p.y === y)) return false;
      if (st && Math.max(Math.abs(st.x - x), Math.abs(st.y - y)) <= 1) return false;
      const far = (o, d) => !o || Math.max(Math.abs(o.x - x), Math.abs(o.y - y)) > d;
      if (!far(this.fountain, 2) || !far(this.merchant && { x: this.merchant.tx, y: this.merchant.ty }, 2)) return false;
      return out.every((a) => far(a, 6));
    };
    for (const r of rooms.sort(() => Math.random() - 0.5)) {
      if (out.length >= kinds.length) break;
      const cands = [];
      for (let y = r.y + 1; y < r.y + r.h - 1; y++) for (let x = r.x + 1; x < r.x + r.w - 1; x++) if (ok(x, y)) cands.push({ x, y, d: Math.abs(x - (r.x + r.w / 2)) + Math.abs(y - (r.y + r.h / 2)) });
      const c = cands.sort((a, b) => a.d - b.d)[0];
      if (c) out.push({ x: c.x, y: c.y, attr: kinds[out.length], offered: 0 });
    }
    if (out.length) this.combat.emit('log', 'girlNote', { text: `この階には、${out.map((a) => this.combat.altarLook?.(a.attr)?.label ?? a.attr).join('と')}がある……その部位の子に、運ばれるかもしれない` });
    return out;
  },

  // ---- 口づけの像（2026-12-01。battle/combatTrapHarvest.js）：部屋に立つ像。まっすぐ並ぶと投げキッス。まわりの子の技が強い ----
  placeKissStatues(gen) {
    const S = this.B.trapHarvest?.statue;
    if (!S || Math.random() >= (S.chance ?? 0)) return [];
    const n = 1 + Math.floor(Math.random() * (S.max ?? 1));
    const rooms = (gen.rooms ?? []).filter((r) => r.w >= 4 && r.h >= 4 && !r.noFixture && !(gen.start.x >= r.x && gen.start.x < r.x + r.w && gen.start.y >= r.y && gen.start.y < r.y + r.h));
    const st = this.map.stairs;
    const out = [];
    for (const r of rooms.sort(() => Math.random() - 0.5)) {
      if (out.length >= n) break;
      const x = r.x + 1 + Math.floor(Math.random() * (r.w - 2));
      const y = r.y + 1 + Math.floor(Math.random() * (r.h - 2));
      if (this.map.tileAt(x, y) !== TILE.FLOOR || this.unitAt(x, y) || this.specialTiles.some((t) => t.x === x && t.y === y)) continue;
      if (this.pickups?.some((p) => p.x === x && p.y === y) || (st && Math.max(Math.abs(st.x - x), Math.abs(st.y - y)) <= 1)) continue;
      if (this.fountain && this.fountain.x === x && this.fountain.y === y) continue;
      if (this.sealsFloor(x, y)) continue;   // 2026-12-19：奥の床を閉じこめる所には、立てない
      const u = this.spawn({ kind: 'prop', speciesId: 'kissStatue', name: '口づけの像', spriteId: null, color: '#ff4f7a' }, x, y);
      u.prop = { kind: 'kissStatue', kissStatue: true, hp: S.hp ?? 3, t: Math.random() * (S.every ?? 2.4), aim: null };
      out.push(u);
    }
    return out;
  },

  /** 置き物（部位の祭壇・捧げの泉・置き物・行商ちゃん）のマスか、置き物を置かない部屋（noFixture）の中か。床の罠を置かない所（2026-12-22：あとから置く罠も、ここで避ける） */
  fixtureAt(x, y) {
    if ((this.partAltars ?? []).some((a) => a.x === x && a.y === y)) return true;
    if (this.fountain && this.fountain.x === x && this.fountain.y === y) return true;
    if (this.units.some((u) => (u.kind === 'prop' || u.kind === 'npc') && u.tx === x && u.ty === y)) return true;
    return (this.bareRooms ?? []).some((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
  },

  // ---- 祭壇：調べる（上に乗る）と、その階の全域が見える ----
  placeAltar(gen) {
    if (Math.random() >= (this.B.altar?.chance ?? 0)) return null;
    const rooms = (gen.rooms ?? []).filter((r) => !r.noFixture && !(gen.start.x >= r.x && gen.start.x < r.x + r.w && gen.start.y >= r.y && gen.start.y < r.y + r.h));
    for (const r of rooms.sort(() => Math.random() - 0.5)) {
      const x = r.x + Math.floor(r.w / 2);
      const y = r.y + 1 + Math.floor(Math.random() * Math.max(1, r.h - 2));
      if (this.map.tileAt(x, y) !== TILE.FLOOR || this.unitAt(x, y) || this.specialTiles.some((t) => t.x === x && t.y === y)) continue;
      if (this.pickups?.some((p) => p.x === x && p.y === y)) continue;
      const tile = { x, y, kind: 'altar' };
      this.specialTiles.push(tile);
      return tile;
    }
    return null;
  }
};
