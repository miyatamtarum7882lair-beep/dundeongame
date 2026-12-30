// File: src/dungeon/explore/spawns.js
// Exploration のメソッド（2026-12-27。dungeon/exploration.js から分けた）：敵を置く・足す（階の始めの顔ぶれ・待ち伏せ・援軍・強敵の上限）
import { ENEMIES_BY_ID, ATTRS } from '../../data/enemies.js';
import { stageCfg, spawnWeightsFor } from '../../data/stages.js';
import { enemyLevel } from '../../battle/enemyStats.js';
import { floorHpMul, relicEff } from '../../battle/heroBonus.js';
import { makeBoss, makeClone } from '../../battle/girls/princess.js';
import { syncToughHp } from '../../battle/combatElite.js';
import { bfsDistances, chebyshev } from '../gridMath.js';
import { Unit } from '../unit.js';
import { TILE, DECO } from '../tiles.js';
import { speciesPicker } from '../floor/spawns.js';
import { terrainCastOf } from '../../data/terrainCast.js';

/** 敵を置く・足す（階の始めの顔ぶれ・待ち伏せ・援軍・強敵の上限） */
export const spawnMethods = {
  // 行商ちゃん（商人）：始まりの部屋と大広間以外の部屋の真ん中あたりに、ときどき店を開いている
  spawnMerchant(gen, force = false) {
    // 拠点の強化「行商ちゃんとの縁」で出やすくなる。force：必ず
    const chance = force ? 1 : this.B.merchant.floorChance + this.B.baseUpgradeValues.merchantLuck * (this.save.persistent.baseUpgrades?.merchantLuck ?? 0);
    if (Math.random() >= chance) return null;
    const rooms = (gen.rooms ?? []).filter((r) => !r.hall && !r.noFixture
      && !(gen.start.x >= r.x && gen.start.x < r.x + r.w && gen.start.y >= r.y && gen.start.y < r.y + r.h));
    const onStairs = (x, y) => this.map.stairs && this.map.stairs.x === x && this.map.stairs.y === y;
    // 2026-12-01：捧げの泉（屋敷の源泉など、先に決まっている泉）と重ならない（2 マスあける）
    const fz = gen.mansion?.fountain;
    const nearFountain = (x, y) => fz && Math.max(Math.abs(fz.x - x), Math.abs(fz.y - y)) <= 2;
    for (const r of rooms.sort(() => Math.random() - 0.5)) {
      const x = r.x + Math.floor(r.w / 2);
      const y = r.y + Math.floor(r.h / 2);
      if (!this.map.isWalkable(x, y) || this.unitAt(x, y) || onStairs(x, y) || nearFountain(x, y)) continue;   // 2026-12-01：階段の上には店を開かない（道がふさがる）・泉のそばにも
      if (this.sealsFloor(x, y)) continue;   // 2026-12-19：奥の床を閉じこめる所には、店を開かない
      this.merchant = this.spawn({ kind: 'npc', speciesId: 'merchant', name: '行商ちゃん', spriteId: 'gyousyoumaid', color: '#ffd36b' }, x, y);
      return this.merchant;
    }
    // 必ず出すときは、部屋の真ん中が空いていなくても、どこかの部屋で店を開く
    if (force) {
      for (const r of [...rooms, ...(gen.rooms ?? []).filter((q) => !q.noFixture)]) {   // 大広間しか無い階なら、大広間でも
        for (let y = r.y; y < r.y + r.h; y++) {
          for (let x = r.x; x < r.x + r.w; x++) {
            if (!this.map.isWalkable(x, y) || this.unitAt(x, y) || onStairs(x, y) || nearFountain(x, y) || this.sealsFloor(x, y)) continue;
            this.merchant = this.spawn({ kind: 'npc', speciesId: 'merchant', name: '行商ちゃん', spriteId: 'gyousyoumaid', color: '#ffd36b' }, x, y);
            return this.merchant;
          }
        }
      }
    }
    return null;
  },

  spawnEnemy(speciesId, x, y, levelOverride = null) {
    const { B, save } = this;
    const def = ENEMIES_BY_ID[speciesId];
    if (!def) return null;
    if (save.persistent?.debugSettings?.noEnemies && !this.arena) return null;   // デバッグの立て札「敵を出現させない」（2026-12-03）
    const SCx = stageCfg(B, save.currentRun.stageId);
    const level = levelOverride ?? enemyLevel(def.kitOf ?? def.id, save.currentRun.floor, save.persistent, B) + (SCx.enemyLevelAdd ?? 0) + (this.night?.fallen ? SCx.night?.levelAdd ?? 0 : 0);   // 先のステージほど強い。繁華街の夜は、さらに
    const enemy = this.spawn(
      {
        kind: 'enemy', speciesId: def.id, name: def.name, spriteId: def.id,
        color: ATTRS[def.attr].color, level, maxHp: Math.round(B.enemy.hpBase * floorHpMul(this.dcfg, save.currentRun.floor)),
        advancedSkill: def.advancedSkill ?? null
      },
      x, y
    );
    // 逃げたことを覚えているヤンデレちゃんは、最初から居場所を知っている
    if ((save.persistent.enemyMemory?.[def.id]?.escapes ?? 0) > 0) enemy.lured = true;
    if (def.unique) {   // ユニーク：HP ×1.3（docs/girls/unique.md）
      enemy.unique = true;
      enemy.maxHp = Math.round(enemy.maxHp * (B.unique?.hpMul ?? 1));
      enemy.hp = enemy.maxHp;
    }
    // 生まれつきのエリート（2026-12-05。最後のステージの子。docs/final-girls/design.md 1 章）：決まった能力 + 深い階ほど、くじでもう 1 つ
    if (def.native?.length && this.combat?.makeElite) {
      this.combat.makeElite(enemy, def.native);
      const C = B.elite.traitCount;
      if (Math.random() < C.third + C.perFloor * ((save.currentRun.floor ?? 1) - 1)) this.combat.addEliteTrait(enemy);
      enemy.elite.native = true;
    }
    // ボス（おひめさま）：ふつうは分身として出る。本体は最後の階だけ（placeStageBoss）
    // ボス（分身を出さない子）：最後の階の本体。HP は、ふつうの子の hpMul 倍（balance.stages[id].boss.hpMul）
    if (this.spawningBoss && !def.cloneSpawn) {
      enemy.boss = true;
      enemy.maxHp = Math.round(enemy.maxHp * (stageCfg(B, save.currentRun.stageId).boss?.hpMul ?? 3));
      enemy.hp = enemy.maxHp;
    }
    if (def.cloneSpawn) {
      if (this.spawningBoss) makeBoss(B, enemy, save.currentRun);
      else makeClone(B, enemy, null, { field: !this.units.some((u) => u.kind === 'enemy' && u.boss && u.hp > 0) });   // 本体のいない階：ふつうの階の分身（強め）
    }
    syncToughHp(this.combat, enemy);   // 硬さ（しぶとさ・戦い方など）は、HP で
    //   2026-12-17：階の途中で出てきた子（分身・召喚・呼ばれて来た子など）は、約 2 秒かけて現れる（battle/combatAppear.js）。階の始まりに置かれた子は、そのまま
    if (!this.floorSetup && !this.arena && this.turnCount !== this.floorStartTurn) this.combat?.girlAppear?.(enemy);
    return enemy;
  },

  /**
   * ステージのボス：そのステージの子にボス（boss）がいれば、最後の階に本体を 1 体置く（主人公から離れた、見えない所）
   *   いまはステージ 2 のおひめさま（battle/girls/princess.js）
   */
  placeStageBoss(floor) {
    const def = this.stageBossDef(floor);
    if (!def || this.units.some((u) => u.kind === 'enemy' && u.speciesId === def.id && u.boss)) return null;
    if (this.hero) this.heroDist = bfsDistances(this.map.w, this.map.h, this.walk, this.hero.tx, this.hero.ty);   // 階のはじめは、距離の地図がまだ無い（前の階のまま）ので作り直す
    const spot = this.map?.bossSpot;   // ボスの庭園：玉座
    // 2026-12-09：ふつうの子・冒険者が先に玉座のマスに立っていたら、となりへどいてもらう（前は、ボスが玉座でない所に置かれた）
    const sitter = spot ? this.unitAt(spot.x, spot.y) : null;
    if (sitter && sitter !== this.hero && !sitter.boss) {   // ふつうの子・捕まっている冒険者
      const f = this.freeNear(spot.x, spot.y);
      if (f.x !== spot.x || f.y !== spot.y) {
        sitter.tx = sitter.fromX = f.x;
        sitter.ty = sitter.fromY = f.y;
      }
    }
    const cell = (spot && !this.unitAt(spot.x, spot.y) ? spot : null) ?? this.hiddenSpawnCell(10) ?? this.hiddenSpawnCell(5) ?? this.farthestFreeCell();   // 見えない所が無ければ、いちばん遠い床
    if (!cell) return null;
    this.spawningBoss = true;
    const u = this.spawnEnemy(def.id, cell.x, cell.y);
    this.spawningBoss = false;
    if (u && !this.bossGate) this.emit('log', 'girlNote', { text: `この階のどこかに、${u.name}（ボス）がいる……` });
    return u;
  },

  /** 地下室の番人（パンストのお姉さん。2026-12-02）：一人は、地下室の階段の下で待っている */
  placeCellarKeeper() {
    const bm = this.cellar;
    const hose = bm?.cells?.length && this.units.find((u) => u.kind === 'enemy' && u.speciesId === 'hoseOnee' && !u.caged && !u.cellarHome);   // 2026-12-18：牢のある地下だけ（牢の無い地下室・水槽室などでは待たない）
    if (!hose) return;
    const last = bm.steps[bm.steps.length - 1];
    const spot = (bm.tiles ?? []).filter((p) => this.map.heightAt(p.x, p.y) <= -bm.depth && !this.unitAt(p.x, p.y) && this.map.isWalkable(p.x, p.y))
      .sort((a, b) => Math.max(Math.abs(a.x - last.x), Math.abs(a.y - last.y)) - Math.max(Math.abs(b.x - last.x), Math.abs(b.y - last.y)))[0];
    if (!spot) return;
    hose.moveTo(spot.x, spot.y);
    hose.fromX = spot.x;
    hose.fromY = spot.y;
    hose.cellarHome = true;
  },

  /** 主人公が、狙撃台の子と同じ高さ（か上）にいる・段にいる：降りてきて、ふつうに戦う */
  perchReleased(e) {
    const m = this.map;
    const h = this.hero;
    if (m.onBalcony?.(h.tx, h.ty) || m.decoAt(h.tx, h.ty) === DECO.STEPS) return true;
    return Boolean(m.height && m.heightAt(e.tx, e.ty) > 0 && m.heightAt(h.tx, h.ty) >= m.heightAt(e.tx, e.ty));
  },

  /**
   * 挟み撃ちの通路（2026-12-02）：近づくと、奥で影がちらつく（予告。ログ 1 回）。まん中まで来ると、両端に 1 人ずつ現れて、はさむ
   */
  checkAmbush() {
    const h = this.hero;
    if (!h || !this.ambushes?.length || this.base) return;
    const R = this.B.relief?.ambush ?? {};
    for (const a of this.ambushes) {
      if (!a.armed) continue;
      const near = a.tiles.some((t) => Math.max(Math.abs(t.x - h.tx), Math.abs(t.y - h.ty)) <= (R.tell ?? 7));
      if (near && !a.told && (this.map.isVisible(a.a.x, a.a.y) || this.map.isVisible(a.b.x, a.b.y))) {
        a.told = true;
        this.combat.emit('log', 'girlNote', { text: '細い通路の奥で、桃色の影がちらついた……（まん中まで入ると、はさまれる）' });
      }
      if (!a.mid.some((t) => t.x === h.tx && t.y === h.ty)) continue;
      a.armed = false;
      const ends = [a.a, a.b];
      const spawned = [];
      for (const end of ends) {
        if (Math.max(Math.abs(end.x - h.tx), Math.abs(end.y - h.ty)) < 2) continue;
        const p = this.unitAt(end.x, end.y) ? this.freeNear(end.x, end.y) : end;
        if (!p) continue;
        const sp = this.randomSpecies();
        const u = sp ? this.spawnEnemy(sp, p.x, p.y) : null;
        if (!u) continue;
        u.enter = { how: 'shadow', from: { x: u.tx + Math.sign(u.tx - h.tx), y: u.ty + Math.sign(u.ty - h.ty) }, quiet: true };   // ちらついていた影が、前へ出てくる（2026-12-28）
        u.lured = true;
        u.setDir?.(Math.sign(h.tx - u.tx), Math.sign(h.ty - u.ty));
        spawned.push(u);
      }
      if (!spawned.length) continue;
      const c = this.combat;
      const hb = c.body(h);
      c.fx({ type: 'callout', x: hb.x, y: c.head(h).y - 70, text: '前と後ろから――はさまれた', color: '#ff4fa3', size: 24, life: 1.8, wobble: 0.06 });
      c.fx({ type: 'wash', color: '#ff4fa3', alpha: 0.22, mode: 'edge', life: 1.2, inSec: 0.1 });
      for (const u of spawned) {
        const b = c.body(u);
        c.fx({ type: 'burst', x: b.x, y: c.head(u).y, shapes: ['heart', 'dot'], colors: ['#ff4fa3', '#2a0a20', '#ffffff'], count: 18, speed: [40, 140], size: [4, 9], life: 0.9, glow: true });
        c.fx({ type: 'ring', x: b.x, y: b.y + 24, r: 56, squash: 0.45, color: '#ff4fa3', width: 5, alpha: 0.9, life: 0.8 });
      }
      spawned.forEach((u, i) => c.later(0.3 + 0.5 * i, () => { if (this.units.includes(u)) c.speak(u, (R.lines ?? ['はい、通せんぼ♡'])[Math.floor(Math.random() * (R.lines?.length ?? 1))]); }));
      c.emit('se', { id: 'sigAwake', gain: 0.9 });
      c.emit('log', 'girlNote', { text: `挟み撃ちの通路：${spawned.map((u) => u.name).join('と')}が、通路の両端から現れた` });
      this.refresh?.();
    }
  },

  /** お尻シーフ（行き止まりの子）：階に行き止まりがあれば、奥で待ち伏せる（主人公から離れた、空いた行き止まり） */
  lurkAtDeadEnds(gen) {
    if (!gen.deadEnds?.length) return;
    const dist = bfsDistances(this.map.w, this.map.h, this.walk, gen.start.x, gen.start.y);   // 階の入口から（階の始めは、まだ主人公の距離の地図が無い）
    const ends = gen.deadEnds.filter((d) => !this.unitAt(d.x, d.y) && dist[d.y * this.map.w + d.x] >= (this.dcfg.enemyMinDistance ?? 6));
    for (const u of this.units) {
      if (u.kind !== 'enemy' || !ENEMIES_BY_ID[u.speciesId]?.lurksDeadEnd || !ends.length) continue;
      const d = ends.splice(Math.floor(Math.random() * ends.length), 1)[0];
      u.moveTo(d.x, d.y);
      u.fromX = d.x;
      u.fromY = d.y;
      u.lurking = true;
    }
  },

  /** 主人公から歩いていちばん遠い、空いた床（見えていてもよい）。無ければ null */
  farthestFreeCell() {
    const w = this.map.w;
    let best = null;
    let bd = -1;
    for (let y = 0; y < this.map.h; y++) {
      for (let x = 0; x < w; x++) {
        const d = this.heroDist?.[y * w + x];
        if (!(d >= 2) || !Number.isFinite(d) || d <= bd) continue;
        if (this.map.tileAt(x, y) !== TILE.FLOOR || this.unitAt(x, y)) continue;
        best = { x, y };
        bd = d;
      }
    }
    return best;
  },

  // 主人公から見えない、歩いて minDist〜maxDist マスの空いた床をひとつ選ぶ
  hiddenSpawnCell(minDist, maxDist = Infinity) {
    if (!this.heroDist) return null;   // まだ主人公の距離の地図が無い（階の作りはじめ）
    const w = this.map.w;
    const cells = [];
    for (let y = 0; y < this.map.h; y++) {
      for (let x = 0; x < w; x++) {
        const d = this.heroDist[y * w + x];
        if (d < minDist || d > maxDist) continue;
        if (this.map.tileAt(x, y) !== TILE.FLOOR || this.map.isVisible(x, y) || this.unitAt(x, y)) continue;
        cells.push({ x, y });
      }
    }
    return cells.length ? cells[Math.floor(Math.random() * cells.length)] : null;
  },

  enemyCount() {
    return this.units.filter((u) => u.kind === 'enemy').length;
  },

  /** 出会った回数を数える（永続。練習・お試しでは数えない） */
  countSpawnSeen(sp) {
    if (!sp || this.arena || this.save.sandboxBackup) return;
    const p = this.save.persistent;
    p.spawnSeen ??= {};
    p.spawnSeen[sp] = (p.spawnSeen[sp] ?? 0) + 1;
  },

  randomSpecies() {
    const run = this.save.currentRun;
    // 援軍も、設定の出現率（ステージのよく出る子・デバッグのステージごとの頻度を含む）だけで選ぶ
    const W = this.castWeights ?? spawnWeightsFor(this.save.persistent, this.B, run.stageId);
    const T = run.stageId === 'lagoon' ? terrainCastOf(run.stageId, this.map?.terrain) : null;   // 水の都だけ：持ち場の無い岸の子は、援軍では、めったに来ない（階の始めと同じ重み。2026-12-30）
    const picker = speciesPicker(run.floor, this.B, T ? Object.fromEntries(this.B.dungeon.enemySpecies.map((id) => [id, (Number(W[id] ?? this.B.dungeon.defaultSpawnWeight ?? 1) || 0) * (T[id] ?? 1)])) : W);
    const here = {};
    for (const u of this.units ?? []) if (u.kind === 'enemy' && u.hp > 0) here[u.speciesId] = (here[u.speciesId] ?? 0) + 1;
    let sp = picker.pickVaried(Math.random, here);   // いま階にいる種族は、出にくい
    // 強敵は、浅い階・もう強敵がいる階には、援軍で来ない（選び直す。強敵しか出ない設定なら、そのまま）
    const S = this.strongCfg();
    const strongHere = (this.units ?? []).filter((u) => u.kind === 'enemy' && u.decoyOf == null && ENEMIES_BY_ID[u.speciesId]?.strong).length >= S.maxPerFloor;
    for (let i = 0; i < 12 && ENEMIES_BY_ID[sp]?.strong && ((run.floor ?? 1) < S.minFloor || strongHere); i++) sp = picker.pick(Math.random);
    this.countSpawnSeen(sp);   // 援軍も、出会った回数に数える
    return sp;
  },

  /** 階の敵のうち、強敵を数える：浅い階では出さず、1 階に maxPerFloor 体まで（ほかは、ふつうの子に選び直す） */
  /** 強敵の出かた（ステージで変わる：鏡の迷宮は 1 階から 2 体まで、結界を張る子が必ず） */
  strongCfg() {
    return { ...this.B.strongEnemy, ...(stageCfg(this.B, this.save.currentRun.stageId).strong ?? {}) };
  },

  limitStrongSpawns(spawns, floor) {
    const S = this.strongCfg();
    const weights = this.castWeights ?? spawnWeightsFor(this.save.persistent, this.B, this.save.currentRun.stageId);
    const picker = speciesPicker(floor, this.B, weights);
    let n = 0;
    for (const s of spawns) {
      if (!ENEMIES_BY_ID[s.species]?.strong) continue;
      if (s.shore) continue;   // 水の都の岸の子：選び直さない（橋になる花が咲かなくなる）
      if (s.comboId || s.role) { n += 1; continue; }   // 特別な階の二人組は、そのまま（数には入れる）
      if (floor >= S.minFloor && n < S.maxPerFloor) { n += 1; continue; }
      for (let i = 0; i < 12; i++) {
        const sp = picker.pick(Math.random);
        if (!ENEMIES_BY_ID[sp]?.strong) { s.species = sp; break; }
      }
    }
    // 必ず出る強敵（鏡の迷宮の、結界を張る子）：まだいなければ、ひとりを入れ替える
    const want = (S.guarantee ?? []).filter((id) => ENEMIES_BY_ID[id] && (weights[id] ?? 1) > 0);
    if (want.length && floor >= S.minFloor && !spawns.some((s) => want.includes(s.species)) && (this.brothelVariant?.vip || Math.random() < (S.guaranteeChance ?? 1))) {   // 貴賓室は、指名ナンバーワンのために必ず
      // 強敵がまだ上限に届いていなければ、ふつうの子と入れ替える。届いていれば、強敵どうしで入れ替える
      const free = (s) => !s.comboId && !s.role && !s.shore;
      const slot = n < S.maxPerFloor
        ? [...spawns].reverse().find((s) => free(s) && !ENEMIES_BY_ID[s.species]?.strong)
        : [...spawns].reverse().find((s) => free(s) && ENEMIES_BY_ID[s.species]?.strong);
      // その中でも、出会いの少ない子ほど選ばれやすい（満遍なく）
      const tot = want.reduce((x, id) => x + (weights[id] ?? 1), 0);
      let roll = Math.random() * tot;
      const pick = want.find((id) => (roll -= (weights[id] ?? 1)) < 0) ?? want[want.length - 1];
      if (slot) slot.species = pick;
      else if (spawns.length && n < S.maxPerFloor) spawns.push({ x: spawns.at(-1).x, y: spawns.at(-1).y, species: pick, extra: true });   // 入れ替えられる子がいない階（道場など）は、ひとり増やす
    }
  },

/**
   * 階の敵の数を budget にそろえる：双子の相方・組み合わせの相方が増えた分だけ、ふつうの子（ひとりで来た子）を帰す。
   * 強敵・双子・相方・特別な階の二人組・相方を連れてきた子は残す。主人公から遠い子から
   */
  trimFloorEnemies(budget, protectRooms = null) {
    const inProtected = (u) => protectRooms && this.map.rooms.some((r, i) => protectRooms.has(i) && u.tx >= r.x && u.tx < r.x + r.w && u.ty >= r.y && u.ty < r.y + r.h);
    const enemies = this.units.filter((u) => u.kind === 'enemy');
    let extra = enemies.length - budget;
    if (extra <= 0) return 0;
    const brought = new Set(enemies.map((u) => u.companionOf).filter((x) => x != null));
    const free = enemies.filter((u) => !ENEMIES_BY_ID[u.speciesId]?.strong && u.twinId == null && u.companionOf == null && !brought.has(u.id) && !u.comboId && !u.dojoRole && !u.shore && !inProtected(u))
      .sort((a, b) => chebyshev(b.tx, b.ty, this.hero.tx, this.hero.ty) - chebyshev(a.tx, a.ty, this.hero.tx, this.hero.ty));
    // 特別な階（道場・組み合わせの試練）で、帰せるふつうの子がいなければ：一緒に来た相方 → 自動で出た双子の相方 の順に帰す
    const far = (a, b) => chebyshev(b.tx, b.ty, this.hero.tx, this.hero.ty) - chebyshev(a.tx, a.ty, this.hero.tx, this.hero.ty);
    const companions = enemies.filter((u) => u.companionOf != null).sort((a, b) => (a.sisterOf != null) - (b.sisterOf != null) || far(a, b));   // 姉妹（双子）は最後まで残す
    const partners = enemies.filter((u) => u.pairSpawned && u.companionOf == null).sort(far);
    let n = 0;
    for (const u of [...free, ...companions, ...partners]) {
      if (extra <= 0) break;
      if (!this.units.includes(u) || inProtected(u)) continue;
      const sib = u.twinId != null ? this.units.find((o) => o.id === u.twinId) : null;
      if (sib) sib.twinId = null;
      this.removeUnit(u);
      extra -= 1;
      n += 1;
    }
    return n;
  },

  // 時間がたつと、見えない所から敵が増える
  tickReinforce() {
    if (this.arena) return;
    if (this.waveQueue?.length && !this.floorSurged) return;   // 段階的に出す子が待っているあいだは、援軍は来ない（floorWaves.js。長居して敵がよく湧きはじめたら、別に来る）
    const R = this.dcfg.reinforce;
    this.reinforceTurns += 1;
    // 繁華街の夜は、援軍が早い
    const base = this.night?.fallen ? stageCfg(this.B, this.save.currentRun.stageId).night?.reinforceEvery ?? R.everyTurns : R.everyTurns;
    const F = this.B.floorPressure;
    const surge = this.floorTurns() >= F.surgeTurn * this.pressureMul();
    let every = Math.max(1, Math.round(base * (surge ? F.surgeMul : F.calmMul) * relicEff(this.save).spawnMul));   // 長居するまでは抑える・長居すると早い
    const boss = this.bossFloorCfg();   // ボスの階：援軍は少なく（2026-12-28）
    if (boss) every = Math.round(every * boss.reinforceMul);
    const cap = boss ? boss.maxEnemies : R.maxEnemies + (surge ? F.surgeMaxAdd : 0);
    if (this.reinforceTurns < every || this.enemyCount() >= cap) return;
    this.reinforceTurns = 0;
    const cell = this.hiddenSpawnCell(R.minPathDist);
    const species = this.randomSpecies();
    if (!cell || !species) return;
    const e = this.spawnEnemy(species, cell.x, cell.y);
    this.combat.rollReinforceElite(e);   // まれに、エリート個体
    this.emit('reinforce', { crowd: [e] });
  },

  // 拘束されたとき：声を聞きつけた敵が、見えない所から近づいてくる
  callToBind() {
    const C = this.dcfg.bindCall;
    if (this.arena || this.base) return;
    // めったに来ない：chance のときだけ。来たら cooldownTurns は来ない
    if (this.turnCount < (this.bindCallReadyTurn ?? 0) || Math.random() >= (C.chance ?? 1)) return;
    this.bindCallReadyTurn = this.turnCount + (C.cooldownTurns ?? 0);
    const n = C.min + Math.floor(Math.random() * (C.max - C.min + 1));
    let came = 0;
    const crowd = [];
    for (let i = 0; i < n && this.enemyCount() < (this.bossFloorCfg() ?? this.dcfg.reinforce).maxEnemies; i++) {
      const cell = this.hiddenSpawnCell(C.minPathDist, C.maxPathDist);
      const species = this.randomSpecies();
      if (!cell || !species) break;
      const e = this.spawnEnemy(species, cell.x, cell.y);
      if (e) {
        e.lured = true;
        came += 1;
        crowd.push(e);
        this.combat.rollReinforceElite(e);
      }
    }
    this.adventurersWithCrowd(crowd);
    if (came > 0) this.emit('lured', { count: came, crowd });
  },

  // エリートの呼び声：見えない所から、仲間が駆けつける（主人公の居場所を知っている）
  eliteCall(caller, [min, max]) {
    const C = this.dcfg.bindCall;
    const n = min + Math.floor(Math.random() * (max - min + 1));
    const crowd = [];
    for (let i = 0; i < n && this.enemyCount() < (this.bossFloorCfg() ?? this.dcfg.reinforce).maxEnemies; i++) {
      const cell = this.hiddenSpawnCell(C.minPathDist, C.maxPathDist);
      const species = this.randomSpecies();
      if (!cell || !species) break;
      const e = this.spawnEnemy(species, cell.x, cell.y);
      if (e) { e.lured = true; crowd.push(e); }
    }
    this.adventurersWithCrowd(crowd);
    if (crowd.length) this.emit('lured', { count: crowd.length, crowd, caller });
    return crowd.length;
  },

  spawn(opts, tx, ty) {
    const unit = new Unit({ id: this.nextUnitId++, ...opts, tx, ty });
    this.units.push(unit);
    return unit;
  }
};
