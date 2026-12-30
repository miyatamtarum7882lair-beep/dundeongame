// File: src/battle/combatDistrict.js
// Combat のメソッド群：ステージ 3（淫魔の繁華街）の街区のしくみと、賭けのイベント（2026-11-28。docs/stage3/district.md）
//   街区（exp.district.terrain）
//     噴水の広場：噴水のふちに立つと、我慢が戻る。広場じゅうの子が気づいて集まる
//     地下のクラブ：スポットライト（リアルタイムで回る光の輪）に入ると、フロアじゅうの子に見つかる
//     雨の裏通り：水たまりを踏むと、音で気づかれる（見通しは dungeon/floorMap.js）
//     酒場：席に座っている子は、隣を通るまで動かない。隣を通ると、立ち上がって誘う（見せつけ）
//     スラム街：がれきの壁を崩す（dungeon/exploration.js の smashRubble）。音で気づかれる（districtNoise）
//   賭けのイベント（exp.district.gambles）：うたた寝の子・囮の金貨・見せつけの舞台・封じられた宝箱
//   カジノの館：ボスの賭けの種類（run.casinoBet。girls/stage3/casinoBunny.js）
import { chebyshev } from '../dungeon/gridMath.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { GIRL_KITS } from './girls/index.js';
import { stageCfg } from '../data/stages.js';
import { SHOOTERS, shotDef } from '../data/girlShots.js';
import { pick, shuffle } from '../core/util.js';
import { DECO } from '../dungeon/tiles.js';

const SEAT_INVITE = ['ねえ、そこのきみ……♡ となり、空いてるよ？', '一杯だけ、付き合って？ ……ね♡', 'あ、目が合った♡ 座って座って', 'ひとりで飲むの、さみしくて……♡', 'ねえ、素通りなんてひどくない？ ……座ってって♡', 'ここ、あったかいよ？ ……肩、くっつけちゃお'];
const DOZE_WAKE = ['んぅ……？ ……あ、泥棒さんだ♡', 'ふぁ……起こしたの、だぁれ？ ……おしおき、ね♡', 'ねぼけてないよ？ ……ずっと、待ってたの♡', 'それ、わたしのだよ？ ……返してくれないなら、きみのをもらうね♡', 'んん……あったかい手。……つかまえた♡'];
const SHOW_LINES = ['ちゃんと見ててね……♡ 目、そらしちゃだめ', 'ほら、もっと近くで……♡', 'いい子……最後まで、見てて♡', 'ほら、見たいでしょ？ ……もうちょっとだけ♡', 'まばたき禁止だよ？ ……ふふ', 'こっち、見てるの知ってるよ♡'];
const SHOW_LEFT = ['あーあ、行っちゃうんだ……♡ 続きは、つかまえてから', 'え～、ここからがいいところだったのに♡', '見たくなかったの？ ……ふーん。うそつき♡', '行っちゃうの？ ……じゃあ、追いかけて見せてあげる'];
const SHOW_DONE = ['最後まで見てくれたね……♡ はい、ごほうび', 'ふふ、見とれてたね♡ ……お代は、あとでもらうから', 'さいごまで、目、そらさなかったね♡ えらいえらい', 'ちゃんと見てくれたお礼♡ ……また、見に来てね'];

export const districtMethods = {
  /** 繁華街の設定（街区ごと） */
  districtCfg() {
    const SC = stageCfg(this.B, this.save.currentRun.stageId);
    // 冒険が終わって、別のステージに戻ったあとは、何もしない
    const d = SC?.gambles ? this.exp?.district ?? null : null;
    return { d, SC, T: d ? SC.terrains?.[d.terrain] ?? null : null, G: SC?.gambles ?? null };
  },

  /** 階の始め（exploration.setupDistrict のあと）：賭けのイベント・酒場の席・カジノの賭け */
  districtSetup(gen) {
    const { d, SC, T, G } = this.districtCfg();
    if (!d) return;
    this.districtClock = 0;
    d.lights = (d.info.club?.lights ?? []).map((l) => ({ ...l, x: l.cx, y: l.cy }));
    d.spotReady = 0;
    d.noticed = new Set();
    // 酒場：席に座らせる（階の子の share。ボス・鍵の子・エリートは座らない）
    if (d.terrain === 'tavern' && d.info.seats?.length && T?.seated) {
      const seats = d.info.seats.filter((s) => !this.exp.unitAt(s.x, s.y) && chebyshev(s.x, s.y, gen.start.x, gen.start.y) >= 6);
      const girls = this.exp.units.filter((u) => u.kind === 'enemy' && !u.boss && !u.elite && !u.keyHolder && u.hp > 0);
      const n = Math.round(girls.length * (T.seated.share ?? 0.5));
      for (const u of girls.slice(0, n)) {
        if (!seats.length) break;
        const s = seats.splice(Math.floor(Math.random() * seats.length), 1)[0];
        u.tx = s.x; u.ty = s.y; u.fromX = s.x; u.fromY = s.y;
        u.seated = true;
        u.setDir?.(0, 1);
      }
    }
    // 賭けのイベント
    for (const spot of d.info.gambles ?? []) {
      const K = G?.kinds?.[spot.kind];
      if (!K) continue;
      const g = { kind: spot.kind, x: spot.x, y: spot.y, label: K.label, done: false, progress: 0 };
      if (spot.kind === 'doze' || spot.kind === 'show') {
        const sp = this.dormantSpecies();
        const at = this.exp.unitAt(spot.x, spot.y) ? null : spot;
        const u = sp && at ? this.exp.spawnEnemy(sp, at.x, at.y) : null;
        if (!u) continue;
        u.dormant = spot.kind;
        u.lured = false;
        u.eventMark = { text: spot.kind === 'doze' ? '💤 うたた寝（レリックを抱いている）' : '♪ 見せつけの舞台', color: spot.kind === 'doze' ? '#b8a8ff' : '#ff8fe0' };
        g.unitId = u.id;
        if (spot.kind === 'doze') { g.adj = 0; u.setDir?.(0, 1); }
        else {
          g.seat = spot.seat;
          u.setDir?.(Math.sign(spot.seat.x - u.tx), Math.sign(spot.seat.y - u.ty));
        }
      } else if (spot.kind === 'bait') {
        const P = this.B.pickups;
        const floor = this.save.currentRun.floor ?? 1;
        const amount = Math.round((P.gold.base + P.gold.perFloor * floor) * (K.goldMul ?? 5));
        this.exp.pickups = this.exp.pickups.filter((p) => !(p.x === spot.x && p.y === spot.y));
        this.exp.pickups.push({ x: spot.x, y: spot.y, kind: 'gold', amount, bait: true });
        g.amount = amount;
      } else if (spot.kind === 'seal') {
        this.exp.pickups = this.exp.pickups.filter((p) => !(p.x === spot.x && p.y === spot.y));
        const list = this.barriers();
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const x = spot.x + dx;
          const y = spot.y + dy;
          if (!this.exp.map.isWalkable(x, y)) continue;
          const u = this.exp.unitAt(x, y);
          if (u && u.kind === 'enemy') { const f = this.exp.freeNear(x + dx * 2, y + dy * 2); this.walkUnitTo(u, f.x, f.y); }   // 封印からよける（2026-12-08：歩いて）
          list.push({ x, y, turns: 99999, hp: K.barrierHp ?? 2, maxHp: K.barrierHp ?? 2, owner: null, color: '#ffd36b', sub: '#ffffff', label: '宝箱の封印', sealChest: true });
        }
      }
      d.gambles.push(g);
    }
    // カジノの館：ボスの賭けの種類（くじ）
    if (d.terrain === 'casino') {
      const kinds = Object.keys(this.B.girls?.casinoBunny?.bet?.kinds ?? {});
      this.save.currentRun.casinoBet = kinds.length ? pick(kinds) : null;
      const K = this.B.girls?.casinoBunny?.bet?.kinds?.[this.save.currentRun.casinoBet];
      if (K) this.emit('log', 'girlNote', { text: `今夜のカジノのバニーの賭けは「${K.label}」……${K.desc}` });
    }
  },

  /** 眠らせる・踊らせる子：ターンを待たずに動くしくみ（realtime）の無い子から */
  dormantSpecies() {
    for (let i = 0; i < 30; i++) {
      const sp = this.exp.randomSpecies();
      if (sp && !GIRL_KITS[sp]?.realtime && !ENEMIES_BY_ID[sp]?.boss) return sp;
    }
    return null;
  },

  /** 音・光で気づかれる：(x, y) から range マス以内の子が、主人公を追ってくる（座っている子は立たない）。気づいた数 */
  districtNoise(x, y, range) {
    let n = 0;
    for (const u of this.exp.units) {
      if (u.kind !== 'enemy' || u.hp <= 0 || u.dormant || u.seated || u.lured) continue;
      if (chebyshev(u.tx, u.ty, x, y) > range) continue;
      u.lured = true;
      n += 1;
      const b = this.body(u);
      this.fx({ type: 'callout', se: ['noticeSting', 0.6], x: b.x, y: this.head(u).y - 30, text: '♡！', color: this.theme(u).main, size: 20, life: 0.9 });
    }
    return n;
  },

  /** 敵の番：座っている・眠っている・踊っている子は動かない（動かないなら true） */
  districtAct(e, boundPhase) {
    if (!this.districtCfg().d) return false;
    const hero = this.exp.hero;
    if (e.seated) {
      if (e.hp < e.maxHp || e.lured) { e.seated = false; return false; }
      if (chebyshev(e.tx, e.ty, hero.tx, hero.ty) > 1) return true;
      // 隣を通った：立ち上がって、誘ってくる
      e.seated = false;
      e.lured = true;
      e.setDir?.(Math.sign(hero.tx - e.tx), Math.sign(hero.ty - e.ty));
      this.speak(e, pick(SEAT_INVITE));
      if (!boundPhase && !this.bound && this.stage?.canStart?.('showOff') !== false) this.showOff(e);
      return true;
    }
    if (e.dormant === 'doze') {
      if (e.hp < e.maxHp) { this.dozeWake(e, false); return false; }
      return true;
    }
    if (e.dormant === 'show') {
      if (e.hp < e.maxHp) { this.showEnd(e, false, true); return false; }
      return true;
    }
    return false;
  },

  /** 主人公が歩いた（exploration.doMove）：水たまり */
  districtStep(x, y) {
    this.areaStep?.(x, y);   // 特別な区画：粘液の溜まり場・大ステージ（combatAreas.js）
    const { d, T } = this.districtCfg();
    if (!d || d.terrain !== 'rain' || this.exp.map.decoAt(x, y) !== DECO.PUDDLE) return;
    const p = this.body({ tx: x, ty: y });
    this.fx({ type: 'ring', x: p.x, y: p.y - 4, r: 30, color: '#9fc8ff', width: 3, alpha: 0.8, life: 0.5 });
    this.fx({ type: 'burst', x: p.x, y: p.y - 6, shapes: ['dot'], colors: ['#cfe6ff', '#9fc8ff'], count: 10, speed: [60, 140], size: [2, 4], life: 0.45, gravity: 400 });
    this.emit('se', { id: 'tick', tx: x, ty: y });
    const n = this.districtNoise(x, y, T?.puddle?.noise ?? 8);
    if (n) {
      this.fx({ type: 'callout', x: p.x, y: p.y - 70, text: `ぱしゃっ……（音で ${n} 人が気づいた）`, color: '#cfe6ff', size: 18, life: 1.4 });
      this.emit('log', 'girlNote', { text: `水たまりを踏んだ……ぱしゃっという音で、${n} 人が気づいた` });
    }
  },

  /** 囮の金貨を拾った（exploration.checkPickup）：まわりの物陰から、女の子が飛び出してくる */
  districtBait(pk) {
    const { d, G } = this.districtCfg();
    const g = d?.gambles.find((o) => o.kind === 'bait' && !o.done && o.x === pk.x && o.y === pk.y);
    if (!g) return;
    g.done = true;
    const K = G.kinds.bait;
    const [lo, hi] = K.ambush ?? [2, 3];
    const want = lo + Math.floor(Math.random() * (hi - lo + 1));
    const ex = this.exp;
    const cells = [];
    for (let dy = -K.range; dy <= K.range; dy++) for (let dx = -K.range; dx <= K.range; dx++) {
      const x = pk.x + dx;
      const y = pk.y + dy;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 2 || !ex.map.isWalkable(x, y) || ex.unitAt(x, y)) continue;
      cells.push({ x, y, hidden: !ex.map.isVisible(x, y) });
    }
    shuffle(cells, Math.random).sort((a, b) => Number(b.hidden) - Number(a.hidden));
    const spawned = [];
    for (const c of cells.slice(0, want)) {
      const u = ex.spawnEnemy(ex.randomSpecies(), c.x, c.y);
      if (!u) continue;
      u.lured = true;
      spawned.push(u);
    }
    ex.adventurersWithCrowd?.(spawned);
    const hb = this.body(ex.hero);
    this.fx({ type: 'callout', delay: 0.3, x: hb.x, y: this.head(ex.hero).y - 110, text: `囮の金貨だった……！ ${spawned.length} 人に囲まれた`, color: '#ff8fc4', size: 24, life: 2.0, wobble: 0.05 });
    if (spawned[0]) this.speak(spawned[0], 'ひろった～♡ ……じゃあ、こんどは、きみが拾われる番');
    this.emit('se', { id: 'heartPop' });
    this.emit('log', 'girlNote', { text: `お金の山は、囮だった……物陰から ${spawned.length} 人が飛び出してきた` });
    ex.refresh();
  },

  /** 主人公のターンの終わり（terrainTurn）：街区のしくみ・賭けのイベントの進み */
  districtTurn() {
    const { d, T, G } = this.districtCfg();
    if (!d) return;
    const ex = this.exp;
    const hero = ex.hero;
    // 賭けのイベントに近づいた：得るものと危険を見せる（1 回）
    for (const g of d.gambles) {
      if (g.done || d.noticed.has(g)) continue;
      if (chebyshev(g.x, g.y, hero.tx, hero.ty) > (G.noticeRange ?? 3) || !ex.map.isVisible(g.x, g.y)) continue;
      d.noticed.add(g);
      const K = G.kinds[g.kind];
      const hb = this.body(hero);
      this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 120, text: `【${K.label}】${K.reward}`, color: '#ffd36b', size: 18, life: 3.2 });
      this.fx({ type: 'callout', delay: 0.5, x: hb.x, y: this.head(hero).y - 92, text: `⚠ ${K.risk}`, color: '#ff9fc8', size: 15, life: 3.2 });
      this.emit('se', { id: 'choiceAppear', gain: 0.6 });   // 2026-12-11：SE（前は無音）
      this.emit('log', 'girlNote', { text: `【${K.label}】${K.reward}。⚠ ${K.risk}` });
    }
    // 噴水のふちで休む
    if (d.terrain === 'plaza' && T?.fountain && d.info.fountain) {
      const F = d.info.fountain;
      const onRim = F.rim.some((p) => p.x === hero.tx && p.y === hero.ty);
      if (onRim) {
        const add = Math.min(this.hs.maxMp - this.hs.mp, Math.round(this.hs.maxMp * T.fountain.restMp));
        const hb = this.body(hero);
        if (add > 0) {
          this.hs.mp += add;
          this.fx({ type: 'damage', x: hb.x, y: this.head(hero).y - 30, text: `我慢 +${add}`, style: 'heal' });
          this.fx({ type: 'burst', x: hb.x, y: hb.y - 10, shapes: ['dot'], colors: ['#bfeaff', '#ffffff'], count: 8, speed: [30, 90], size: [2, 4], life: 0.6, gravity: -60 });
        }
        const n = this.districtNoise(F.x, F.y, T.fountain.callRange ?? 14);
        if (n) this.emit('log', 'girlNote', { text: `噴水のふちで休んだ${add ? `（我慢 +${add}）` : ''}……広場の ${n} 人が、こちらに気づいた` });
      }
    }
    this.areaTurn?.();   // 特別な区画：ショータイム・粘液の溜まり場（combatAreas.js）
    this.gambleTurn();
  },

  /** 賭けのイベント：うたた寝の子・見せつけの舞台・封じられた宝箱（その場にいるターンを数える） */
  gambleTurn() {
    const { d, G } = this.districtCfg();
    if (!d?.gambles.length || this.bound || this.solo || this.defeated) return;
    const ex = this.exp;
    const hero = ex.hero;
    for (const g of d.gambles) {
      if (g.done) continue;
      const K = G.kinds[g.kind];
      if (g.kind === 'doze') {
        const u = ex.units.find((x) => x.id === g.unitId);
        if (!u || u.dormant !== 'doze') { g.done = true; continue; }
        if (chebyshev(u.tx, u.ty, hero.tx, hero.ty) > 1) continue;
        g.adj += 1;
        const chance = K.wake[Math.min(g.adj - 1, K.wake.length - 1)];
        if (Math.random() < chance) { this.dozeWake(u, true); g.done = true; continue; }
        const ub = this.body(u);
        if (g.adj < 2) {
          this.fx({ type: 'callout', x: ub.x, y: this.head(u).y - 30, text: 'すぅ……すぅ……（もう 1 ターン、そっと待つ）', color: '#b8a8ff', size: 16, life: 1.6, wobble: 0, rise: 6 });   // 大事な知らせ：揺らさない（2026-11-30）
          continue;
        }
        // そっと、レリックを抜き取った
        g.done = true;
        u.eventMark = { text: '💤 すやすや……', color: '#b8a8ff' };
        this.fx({ type: 'callout', x: ub.x, y: this.head(u).y - 40, text: 'そっと、レリックを抜き取った……', color: '#ffd36b', size: 20, life: 2.0, wobble: 0, rise: 6 });
        this.emit('log', 'girlNote', { text: `うたた寝の子から、そっとレリックを抜き取った（${u.name}は、まだ眠っている）` });
        this.openChest('うたた寝の子のレリックを 1 つ選ぶ');
      } else if (g.kind === 'show') {
        const u = ex.units.find((x) => x.id === g.unitId);
        if (!u || u.dormant !== 'show') { g.done = true; continue; }
        const onSeat = hero.tx === g.seat.x && hero.ty === g.seat.y;
        if (!onSeat) {
          if (g.progress > 0) this.showEnd(u, false);
          continue;
        }
        g.progress += 1;
        u.setDir?.(Math.sign(hero.tx - u.tx), Math.sign(hero.ty - u.ty));
        const ub = this.body(u);
        this.fx({ type: 'burst', x: ub.x, y: ub.y - 40, shapes: ['heart', 'heartLine'], colors: [this.theme(u).main, '#ffffff'], count: 10, speed: [40, 120], size: [4, 8], life: 0.8 });
        this.speak(u, pick(SHOW_LINES));
        this.addDensity?.(K.density ?? 10);
        const left = K.turns - g.progress;
        this.fx({ type: 'callout', x: ub.x, y: this.head(u).y - 50, text: left > 0 ? `見せつけの舞台……あと ${left} ターン（離れると、何ももらえない）` : '……最後まで、見届けた', color: '#ff8fe0', size: 16, life: 1.4 });
        this.gimmickDrain(u, K.mpRate, this.attrOf?.(u.speciesId) ?? 'bust', '見せつけの舞台', { soft: true });
        if (left <= 0 && !this.bound && !this.solo && !this.defeated) this.showEnd(u, true);
      } else if (g.kind === 'seal') {
        const on = hero.tx === g.x && hero.ty === g.y;
        if (!on) {
          if (g.progress > 0) {
            g.progress = 0;
            const hb = this.body(hero);
            this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 80, text: '宝箱の封印が、また閉じた……', color: '#ffd36b', size: 16, life: 1.4 });
          }
          continue;
        }
        if (g.progress === 0) {
          const n = this.districtNoise(g.x, g.y, K.callRange ?? 16);
          this.emit('se', { id: 'ultimateCharge', gain: 0.5 });
          this.emit('log', 'girlNote', { text: `封じられた宝箱の封印を解きはじめた……封印の音が鳴り響いて、${n} 人が気づいた` });
        }
        g.progress += 1;
        const p = this.body({ tx: g.x, ty: g.y });
        const left = K.turns - g.progress;
        this.fx({ type: 'ring', x: p.x, y: p.y - 10, r: 40 + g.progress * 8, color: '#ffd36b', width: 4, alpha: 0.85, life: 0.7 });
        this.fx({ type: 'callout', x: p.x, y: p.y - 100, text: left > 0 ? `封印を解いている……あと ${left} ターン（動くと、やり直し）` : '封印が解けた！', color: '#ffd36b', size: 17, life: 1.4 });
        if (left > 0) continue;
        g.done = true;
        this.exp.barriers = this.barriers().filter((b) => !(b.sealChest && chebyshev(b.x, b.y, g.x, g.y) <= 1));
        if (Math.random() < (K.rpChance ?? 0.4)) {
          const rp = K.rp ?? 40;
          this.p.rp = (this.p.rp ?? 0) + rp;
          this.fx({ type: 'callout', delay: 0.3, x: p.x, y: p.y - 130, text: `雪辱ポイント +${rp}`, color: '#7ff0ff', size: 24, life: 2.0 });
          this.emit('log', 'girlNote', { text: `封じられた宝箱を開けた……雪辱ポイント +${rp}` });
          this.emit('persist');
        } else {
          this.emit('log', 'girlNote', { text: '封じられた宝箱を開けた……中には、レリック' });
          this.openChest('封じられた宝箱：レリックを 1 つ選ぶ');
        }
      }
    }
  },

  /** うたた寝の子が起きた（close：隣で起こした＝すぐに拘束）。その階のあいだ、強くなる */
  dozeWake(u, close) {
    const { G } = this.districtCfg();
    const K = G?.kinds?.doze ?? {};
    const g = this.exp.district?.gambles.find((o) => o.unitId === u.id);
    if (g) g.done = true;
    u.dormant = null;
    u.eventMark = null;
    u.lured = true;
    u.level += K.levelAdd ?? 8;
    if (!u.elite) this.makeElite?.(u);
    const ub = this.body(u);
    this.speak(u, pick(DOZE_WAKE));
    this.fx({ type: 'callout', x: ub.x, y: this.head(u).y - 50, text: '起きてしまった……！（この階のあいだ、強くなる）', color: '#ff6fb5', size: 22, life: 2.0, wobble: 0.06 });
    this.emit('se', { id: 'heartPop' });
    this.emit('log', 'girlNote', { text: `うたた寝の子（${u.name}）が起きてしまった……この階のあいだ、強くなる（Lv +${K.levelAdd ?? 8}・エリート）` });
    const hero = this.exp.hero;
    if (!close || chebyshev(u.tx, u.ty, hero.tx, hero.ty) > 1 || this.bound || this.solo || this.defeated) return;
    const bind = ENEMIES_BY_ID[u.speciesId]?.bindSkills?.[0];
    if (bind) this.later(0.6, () => { if (!this.bound && !this.solo && !this.defeated && this.exp.units.includes(u)) this.startBound(u, bind); });
  },

  /** 見せつけの舞台が終わった（done：最後まで見届けた／hit：叩いて止めた） */
  showEnd(u, done, hit = false) {
    const g = this.exp.district?.gambles.find((o) => o.unitId === u.id);
    if (g) g.done = true;
    u.dormant = null;
    u.eventMark = null;
    u.lured = true;
    const ub = this.body(u);
    if (done) {
      this.speak(u, pick(SHOW_DONE));
      this.fx({ type: 'callout', x: ub.x, y: this.head(u).y - 50, text: '最後まで見届けた……ごほうびに、レアスキル', color: '#7ff0ff', size: 20, life: 1.8 });
      this.emit('log', 'girlNote', { text: `見せつけの舞台を、最後まで見届けた……${u.name}から、ごほうび` });
      this.openGoldChest();
      return;
    }
    this.speak(u, hit ? 'いったぁい……♡ 舞台の上の子を叩くなんて、ひどい人' : pick(SHOW_LEFT));
    this.emit('log', 'girlNote', { text: `見せつけの舞台を、途中で離れた……何ももらえない（${u.name}が、追ってくる）` });
  },

  /** リアルタイム（毎フレーム）：地下のクラブのスポットライト */
  districtRealtime(dt) {
    const d = this.exp?.district?.lights?.length ? this.districtCfg().d : null;
    if (!d?.lights?.length || !(dt > 0)) return;
    this.districtClock = (this.districtClock ?? 0) + dt;
    const t = this.districtClock;
    for (const l of d.lights) {
      const a = l.phase + l.speed * t;
      l.x = l.cx + Math.cos(a) * l.rx;
      l.y = l.cy + Math.sin(a * 1.3) * l.ry;
    }
    if (this.bound || this.solo || this.defeated || this.choice || this.climax?.isClimax?.() || this.director?.busy?.()) return;
    if (t < (d.spotReady ?? 0)) return;
    const hero = this.exp.hero;
    if (!hero) return;
    const hx = hero.tx + 0.5;
    const hy = hero.ty + 0.5;
    const lit = d.lights.find((l) => Math.hypot(l.x - hx, l.y - hy) <= l.r);
    if (!lit) return;
    const S = this.districtCfg().T?.spot ?? {};
    d.spotReady = t + (S.cooldownSec ?? 5);
    const n = this.districtNoise(hero.tx, hero.ty, S.callRange ?? 18);
    this.addDensity?.(S.density ?? 6);
    const hb = this.body(hero);
    this.fx({ type: 'ring', x: hb.x, y: hb.y - 10, r: 70, color: '#fff2a8', width: 5, alpha: 0.9, life: 0.7 });
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 100, text: n ? `スポットライトに照らされた……${n} 人の視線が集まる` : 'スポットライトに照らされた……', color: '#fff2a8', size: 20, life: 1.6 });
    this.emit('se', { id: 'heartPop' });
    this.emit('log', 'girlNote', { text: `スポットライトに照らされた……フロアの ${n} 人に見つかった` });
    this.clubStageCall();   // ステージに、遠距離攻撃の子が現れる（2026-11-29）
  },

  /** 地下のクラブのステージ（2026-11-29）：スポットライトに照らされると、遠距離攻撃をする子が何人か、ステージに現れる（1 つの階で max 回まで） */
  clubStageCall() {
    const { d, T } = this.districtCfg();
    const st = d?.info?.club?.stage;
    const C = T?.stageCall;
    if (!st || !C) return 0;
    d.stageCalls ??= 0;
    if (d.stageCalls >= C.max) return 0;
    const pool = [...SHOOTERS].filter((id) => ENEMIES_BY_ID[id] && !ENEMIES_BY_ID[id].boss && !shotDef(id)?.look?.art);   // 水の都の子は、よその舞台には出ない（2026-12-30）
    const cells = [];
    for (let y = st.y; y < st.y + st.h; y++) for (let x = st.x; x < st.x + st.w; x++) if (this.exp.map.isWalkable(x, y) && !this.exp.unitAt(x, y)) cells.push({ x, y });
    if (!pool.length || !cells.length) return 0;
    d.stageCalls += 1;
    shuffle(cells, Math.random);
    const k = Math.min(cells.length, C.n[0] + Math.floor(Math.random() * (C.n[1] - C.n[0] + 1)));
    const T2 = this.B.tile.size;
    const made = [];
    for (let i = 0; i < k; i++) {
      const sp = pool[Math.floor(Math.random() * pool.length)];
      const u = this.exp.spawnEnemy(sp, cells[i].x, cells[i].y);
      if (!u) continue;
      u.enter = { how: 'lift' };   // 舞台の、せり上がり（2026-12-28）
      u.lured = true;
      made.push(u);
      const x = cells[i].x * T2 + T2 / 2;
      const y = cells[i].y * T2 + T2 / 2;
      this.fx({ type: 'beam', from: { x, y: y - 260 }, to: { x, y }, color: '#fff2a8', width: 22, life: 0.8 });
      this.fx({ type: 'burst', x, y: y - 30, shapes: ['heart', 'star'], colors: ['#ff5fd2', '#fff2a8', '#ffffff'], count: 20, speed: [60, 180], size: [5, 10], life: 1.0, gravity: -40, glow: true });
    }
    if (!made.length) return 0;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.fx({ type: 'callout', delay: 0.4, x: hb.x, y: this.head(hero).y - 140, text: `ステージに、${made.length} 人が上がった……♡`, color: '#ff5fd2', size: 22, life: 2.2, wobble: 0.08 });
    this.emit('se', { id: 'idolSparkle', gain: 1 });
    this.later(0.8, () => { if (this.exp.units.includes(made[0])) this.speak(made[0], 'スポットライト、浴びちゃったね♡ ……ここから、みんなで狙ってあげる'); });
    this.emit('log', 'girlNote', { text: `スポットライトに照らされて、ステージに ${made.map((u) => u.name).join('・')}が上がった（遠くから撃ってくる）` });
    this.exp.refresh?.();
    return made.length;
  }
};
