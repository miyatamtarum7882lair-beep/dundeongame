// File: src/battle/combatCastle.js
// Combat のメソッド群：淫魔城の部屋のしくみ（2026-12-05。data/castleRooms.js・docs/final-girls/castle-rooms.md）。数値は balance.stages.brothel.rooms
//   どれも「楽になる・得をする、と思わせて、収穫される」形。生々しい部屋（肉の回廊・胎内・搾りの間・嬌声の寝所）は、城そのものが吸ってくる
//   寝室：寝台に横になると、我慢が戻る。かわりに 1 ターン動けず、近くの子に気づかれる（夢見の屋敷のベッドと同じ）
//   宴の間：席に着くと、我慢が戻るが、近くの子が来て「あーん」
//   謁見の間：赤い絨毯の上で、女の子に見られていると、ひざまずかされる（1 つの階で 1 回）
//   衣装室：衣装掛けの前に立つと、小姓の衣装を着せられる（付けられ物）
//   宝物庫：金貨を拾える。かわりに、宝の番の子に気づかれる
//   地下牢：隠れた枷を踏むと、つながれる（動けない・近くの子が寄る）
//   魔導の教室：机に座ると、補習（動けない・経験値が濃くなる・生徒が見に来る）
//   堕ちた礼拝堂：祭壇の前で、懺悔させられる（弱みをさらされる）
//   淫魔の浴場・魔香の間：いるだけで、経験値が濃くなる
//   肉の回廊：肉の壁のとなりでは、壁に揉まれて我慢が削れる。肉の床に、ときどき足が沈む（動けない）
//   淫魔の胎内：いるだけで、どんどん濃くなる。まん中の芯に触れると、どろどろに（1 つの階で 1 回）
//   搾りの間：搾りの台に乗ると、つながれて、毎ターン経験値を搾られる。搾られた分は、城の蓄え（見せつけ。冒険じゅう数える）
//   嬌声の寝所：まわりの声で、見とれる・濃くなる
import { CASTLE_ROOMS, CASTLE_WINGS, CASTLE_COMBOS, CASTLE_ROOM_COMBO } from '../data/castleRooms.js';
import { BROTHEL_BY_ID } from '../data/brothelFloors.js';
import { GIRL_COMBOS } from '../data/girlCombos.js';
import { TILE } from '../dungeon/generate.js';
import { CASTLE_MAPS, CASTLE_MIXED_SOUND } from '../data/castleMaps.js';
import { chebyshev } from '../dungeon/gridMath.js';

const R = (c) => c.B.stages?.brothel?.rooms ?? {};
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const COMBO_NAME = Object.fromEntries(GIRL_COMBOS.map((q) => [q.id, q.name]));
// 部屋の床ごとの足音（1 階・主の間のまざった階は、いま立っている部屋の床で。2026-12-05）
const STEP_OF_KIND = { gate: 'stepMarble', bedchamber: 'stepCarpet', mirror: 'stepMarble', audience: 'stepCarpet', bath: 'stepWet', wardrobe: 'stepCarpet', banquet: 'stepMarble', treasury: 'stepCoin', dungeon: 'stepStone', incense: 'stepCarpet', classroom: 'stepWood', chapel: 'stepStone', flesh: 'stepFlesh', womb: 'stepFlesh', milking: 'stepGrate', moan: 'stepCarpet' };
const fmt = (n) => Math.round(n).toLocaleString('ja-JP');

/** その種類だけの階の入り口（ひとこと・その階の音・舞うもの） */
const THEME_INTRO = {
  bedchamber: { line: 'どの扉の向こうも、天蓋の寝台。甘い寝息が、廊下まで', se: 'lullaby', fx: { shapes: ['heart', 'fluff'], colors: ['#ff9fd0', '#ffffff'], gravity: -20 } },
  mirror: { line: '右も左も、魔鏡。……映っているのは、情けない顔の自分', se: 'heartPop', fx: { shapes: ['sparkle', 'heart'], colors: ['#c9b8ff', '#ffffff'] } },
  bath: { line: '湯けむりで、前が見えない。肌に、しずくが落ちてくる', se: 'wetSplash', fx: { shapes: ['dot', 'heart'], colors: ['#9fe3ff', '#ffffff'], gravity: -30 } },
  treasury: { line: '金貨の山が、どの部屋にも。……ぜんぶ、城に貢がれたもの', se: 'coinTribute', fx: { shapes: ['dot', 'sparkle'], colors: ['#ffe08a', '#c9a24a'], gravity: 80 } },
  dungeon: { line: '鎖の音。檻の中の淫魔たちが、こちらを見て笑っている', se: 'leashTug', fx: { shapes: ['dot'], colors: ['#8a7a9a', '#ff4fa3'], gravity: 60 } },
  incense: { line: '甘い煙が、肺の奥まで。……吸うたびに、頭がとろける', se: 'domainSway', fx: { shapes: ['fluff', 'heart'], colors: ['#ff8fc0', '#ffd6ec'], gravity: -40 } },
  classroom: { line: '教室の机が、ずらりと並ぶ。黒板には、今日の実習の題目', se: 'royalBell', fx: { shapes: ['sparkle', 'heart'], colors: ['#b89bff', '#ffffff'] } },
  flesh: { line: '壁も床も、脈打つ桃色の肉。……ぬるりと、足首を舐められた', se: 'fleshPulse', fx: { shapes: ['dot', 'heart'], colors: ['#ff6f9a', '#ffd6e4'], gravity: 60 } },
  garden: { line: '芝と花壇の向こうに、淫魔の城がそびえている。……門の前で、侍女たちが手をふっている', se: 'heartPop', fx: { shapes: ['heart', 'sparkle'], colors: ['#9fe39f', '#ff8fc0', '#ffffff'] } },
  banquet: { line: '宴の卓が、ずらりと。……客の淫魔たちが、いっせいにこちらを見た', se: 'royalBell', fx: { shapes: ['sparkle', 'heart'], colors: ['#ffb020', '#ff8fc0', '#ffffff'] } },
  milking: { line: '搾りの台が、並んでいる。あちこちの台から、かすれた声', se: 'pumpSuck', fx: { shapes: ['dot', 'heart'], colors: ['#ffb3d9', '#ffffff'], gravity: 50 } }
};

export const castleMethods = {
  /** その階の城の部屋（淫魔城でなければ null） */
  castle() {
    return this.exp?.brothel?.castle ?? null;
  },

  /** そのマスの部屋（CASTLE_ROOMS の項目。廊下なら null） */
  castleRoomAt(x, y) {
    const c = this.castle();
    if (!c) return null;
    const k = c.kindMap?.[y * this.exp.map.w + x] ?? 0;
    return k ? CASTLE_ROOMS[k - 1] : null;
  },

  /** そのマスの部屋の種類。廊下は、その階の種類（2026-12-05：その種類だけの階は、廊下も同じ） */
  castleKindAt(x, y) {
    const c = this.castle();
    return this.castleRoomAt(x, y) ?? (c?.corridor ? CASTLE_ROOMS.find((q) => q.id === c.corridor) ?? null : null);
  },

  /** そのマスの印（寝台・絨毯・机など） */
  castleMarkAt(x, y) {
    return this.castle()?.marks?.find((m) => m.x === x && m.y === y && !m.gone) ?? null;
  },

  /** 主人公の近くの女の子（見える・生きている） */
  castleGirlsNear(x, y, r) {
    return this.exp.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && !u.decoyOf && chebyshev(u.tx, u.ty, x, y) <= r);
  },

  /** その階の音（data/castleMaps.js）。2〜6 階はマップごと、1 階・主の間はまざった階の音 */
  castleSound() {
    const c = this.castle();
    if (!c) return null;
    return (c.theme && CASTLE_MAPS[c.theme]) || CASTLE_MIXED_SOUND;
  },

  /** 主人公の足音の SE（main.js の unitStep から）。淫魔城でなければ null（ふつうの足音） */
  castleStepSe() {
    const c = this.castle();
    if (!c) return null;
    const hero = this.exp.hero;
    const k = hero ? this.castleKindAt(hero.tx, hero.ty)?.id : null;
    return (k && STEP_OF_KIND[k]) || this.castleSound()?.step || null;
  },

  /** その階の環境音（リアルタイム。main.js から毎フレーム）：数秒おきに、小さく */
  castleAmbientTick(dt) {
    const amb = this.castleSound()?.ambient;
    if (!amb || !(dt > 0) || this.defeated) return;
    const run = this.save.currentRun;
    if (!run) return;
    const [lo, hi] = amb.every;
    run.castleAmbT = (run.castleAmbT ?? lo * 0.5) - dt;
    if (run.castleAmbT > 0) return;
    run.castleAmbT = lo + Math.random() * (hi - lo);
    this.emit('se', { id: amb.se, gain: 0.6 + Math.random() * 0.25 });
  },

  /** 階の始め（exploration.startFloor から）：棟と部屋の知らせ */
  castleFloorStart() {
    const c = this.castle();
    if (!c) return;
    const run = this.save.currentRun;
    Object.assign(run, { castleKneel: false, castleCore: false, castleSeen: {}, pumpUntil: -1, pumpBy: null, castleBeat: 0, castleAmbT: null });
    const kinds = [...new Set(c.rooms.map((r) => r.kind))].map((id) => CASTLE_ROOMS.find((q) => q.id === id)?.label).filter(Boolean);
    const V = BROTHEL_BY_ID[c.wing];
    const hero = this.exp.hero;
    const hb = this.body(hero);
    if (c.theme) {
      // その種類だけの階（2026-12-05）：入った瞬間に、その階と分かる（大きな名前・ひとこと・その階の音）
      const T = THEME_INTRO[c.theme] ?? {};
      run.castleSeen[c.theme] = true;
      for (const r of c.rooms) run.castleSeen[r.kind] = run.castleSeen[r.kind] || r.kind === c.theme;
      this.fx({ type: 'callout', delay: 1.7, x: hb.x, y: this.head(hero).y - 120, text: `――${V?.name ?? ''}`, color: V?.color ?? '#ff8fc0', size: 30, life: 2.8, wobble: 0.03 });
      if (T.line) this.fx({ type: 'callout', delay: 2.3, x: hb.x, y: this.head(hero).y - 82, text: T.line, color: '#ffffff', size: 18, life: 2.6 });
      if (T.fx) this.fx({ type: 'burst', delay: 0.6, x: hb.x, y: hb.y - 40, shapes: T.fx.shapes, colors: T.fx.colors, count: 22, speed: [40, 140], size: [4, 8], life: 1.3, gravity: T.fx.gravity ?? 0 });
      if (T.se) this.emit('se', { id: T.se, delay: 0.5, gain: 0.75 });
    } else {
      // まざった階（2026-12-05 作り直し：使用人の区画・楽士の桟敷・見下ろしの桟敷）も、階の名前は大きく
      if (V) this.fx({ type: 'callout', delay: 1.7, x: hb.x, y: this.head(hero).y - 120, text: `――${V.name}`, color: V.color ?? '#ff8fc0', size: 30, life: 2.8, wobble: 0.03 });
      this.emit('log', 'girlNote', { text: `この階の部屋：${kinds.join('・')}` });
    }
    if (V?.raw) {
      this.fx({ type: 'callout', delay: 3.4, x: hb.x, y: this.head(hero).y - 50, text: '……城が、脈打っている', color: '#ff6f9a', size: 20, life: 2.4, wobble: 0.05 });
      this.emit('log', 'girlNote', { text: `${V.name}：壁も床も、生きている。ここで搾られた分は、城の蓄えになる（これまでの蓄え：${fmt(run.castleTank ?? 0)}）` });
    }
    // 部屋の組（得意な部屋に、そろって湧いた組）
    const packs = new Map();
    for (const u of this.exp.units) if (u.kind === 'enemy' && u.comboId && (u.comboPack ?? 0) >= 950) packs.set(`${u.comboId}|${u.comboPack}`, [...(packs.get(`${u.comboId}|${u.comboPack}`) ?? []), u]);
    for (const [key, us] of packs) if (us.length >= 2) this.emit('log', 'girlNote', { text: `この階では、${us.map((u) => u.name).join('と')}が組んでいる（組み合わせ技「${COMBO_NAME[key.split('|')[0]] ?? ''}」）` });
  },

  /** 主人公が 1 歩（combatFloor.floorStep から） */
  castleStep(x, y) {
    const c = this.castle();
    if (!c || this.bound || this.defeated || this.solo) return;
    const run = this.save.currentRun;
    const room = this.castleRoomAt(x, y);
    // はじめて入った部屋：部屋の名前（生々しい部屋は、ひとこと）
    if (room && !run.castleSeen?.[room.id]) {
      (run.castleSeen ??= {})[room.id] = true;
      const hero = this.exp.hero;
      const RAW_LINE = { flesh: '壁が……ぬるりと、動いた', womb: 'あたたかい……城の、おなかの中', milking: '台がいくつも並んでいる。……何を、搾る台？', moan: 'あちこちの寝台から、声がする' };
      this.fx({ type: 'callout', x: this.body(hero).x, y: this.head(hero).y - 110, text: `――${room.label}${RAW_LINE[room.id] ? `。${RAW_LINE[room.id]}` : ''}`, color: room.line, size: 18, life: 1.8, wobble: 0.03 });
      if (room.raw) this.emit('se', { id: room.id === 'womb' ? 'wombThrob' : room.id === 'moan' ? 'moanRoom' : 'fleshPulse', gain: 0.7 });
    }
    const m = this.castleMarkAt(x, y);
    if (m) {
      switch (m.id) {
        case 'bed': this.castleBed(x, y); break;
        case 'chair': this.castleChair(x, y); break;
        case 'carpet': this.castleKneel(x, y); break;
        case 'dress': this.castleDress(m); break;
        case 'coins': this.castleCoins(m); break;
        case 'shackle': this.castleShackle(m); break;
        case 'desk': this.castleDesk(m); break;
        case 'altar': this.castleAltar(m); break;
        case 'core': this.castleCore(m); break;
        case 'pump': this.castlePump(m); break;
        default: break;
      }
    }
    // 肉の床：ときどき、足が沈む
    if (this.castleKindAt(x, y)?.id === 'flesh' && !this.bound && Math.random() < (R(this).fleshStick ?? 0.12)) {
      this.handleEvents(this.conditions.addStatus('pinned', 1), null, null);
      const hero = this.exp.hero;
      const hb = this.body(hero);
      this.fx({ type: 'burst', x: hb.x, y: hb.y + 8, shapes: ['dot', 'heart'], colors: ['#ff6f9a', '#ffd6e4', '#c02050'], count: 12, speed: [20, 70], size: [3, 6], life: 0.8, gravity: 60 });
      this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 60, text: '肉の床に、足が沈んだ……（1 ターン動けない）', color: '#ff6f9a', size: 16, life: 1.5 });
      this.emit('se', { id: 'fleshPulse', gain: 0.6 });
    }
  },

  /** 1 ターンごと（combatEnemy から）：部屋にいるだけで効くもの・搾りの台 */
  castleTurn() {
    const c = this.castle();
    if (!c) return;
    const C = R(this);
    const run = this.save.currentRun;
    const turn = this.exp.turnCount ?? 0;
    const hero = this.exp.hero;
    if ((run.pumpUntil ?? -1) >= turn) this.castlePumpTurn();
    if (this.bound || this.solo || this.defeated) return;
    const id = this.castleKindAt(hero.tx, hero.ty)?.id ?? null;
    if (id === 'bath') this.addDensity?.(C.bathDensity ?? 6);
    if (id === 'incense') this.addDensity?.(C.incenseDensity ?? 10);
    if (id === 'flesh') this.castleFleshWall();
    if (id === 'womb') {
      const dg = this.addDensity?.(C.wombDensity ?? 14);
      run.castleBeat = (run.castleBeat ?? 0) + 1;
      if (run.castleBeat % (C.wombBeat ?? 3) === 0) {
        this.densityPopup?.(dg, 1);
        const hb = this.body(hero);
        this.fx({ type: 'ring', x: hb.x, y: hb.y - 10, r: 120, color: '#ff4f8a', width: 6, alpha: 0.5, life: 0.9 });
        this.emit('se', { id: 'wombThrob', gain: 0.6 });
      }
    }
    if (id === 'moan') {
      this.addDensity?.(C.moanDensity ?? 8);
      if (turn % (C.moanEvery ?? 4) === 0) {
        this.emit('se', { id: 'moanRoom', gain: 0.6 });
        if (Math.random() < (C.moanCharm ?? 0.25)) {
          this.handleEvents(this.conditions.addStatus('charmed', 1), null, null);
          const hb = this.body(hero);
          this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 70, text: 'となりの寝台の声に、聞き入ってしまった……', color: '#ff5fa0', size: 16, life: 1.6 });
        }
      }
    }
  },

  // ---- 寝室：寝台（夢見の屋敷のベッドと同じ） ----
  castleBed(x, y) {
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
    this.fx({ type: 'burst', x: hb.x, y: hb.y - 10, shapes: ['heart', 'fluff'], colors: ['#ff9fd0', '#ffffff'], count: 14, speed: [30, 90], size: [4, 8], life: 0.9, gravity: -30 });
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 70, text: `天蓋の寝台……横になってしまった（我慢 +${mp}・1 ターン動けない）`, color: '#ff9fd0', size: 17, life: 1.8 });
    this.emit('se', { id: 'lullaby', gain: 0.6 });
    const near = this.castleGirlsNear(x, y, 8);
    if (near.length && Math.random() < 0.5) this.speak(pick(near), pick(['あら、わたしの寝台で♡ ……そのまま、お待ちになって', 'おやすみなさい♡ ……起きたら、もう、わたしのもの', 'ふかふかでしょう？ ……もう、起き上がりたくないわね♡', '寝顔、見せて？ ……すぐ、となりへ行くから']));
  },

  // ---- 宴の間：席に着くと「あーん」 ----
  castleChair(x, y) {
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
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 70, text: `宴の席に着いた……（我慢 +${mp}）`, color: '#ffb020', size: 16, life: 1.4 });
    const e = this.castleGirlsNear(x, y, C.chairRange ?? 6).sort((a, b) => chebyshev(a.tx, a.ty, x, y) - chebyshev(b.tx, b.ty, x, y))[0];
    if (!e) return;
    const cell = this.freeTilesAround(x, y, 1, 1, true)?.sort((a, b) => chebyshev(a.x, a.y, e.tx, e.ty) - chebyshev(b.x, b.y, e.tx, e.ty))[0];
    const walk = cell && chebyshev(e.tx, e.ty, x, y) > 1 ? this.walkUnitTo(e, cell.x, cell.y) : 0;   // 2026-12-08：歩いて来る（前は、隣へパッと現れた）
    e.setDir?.(x - e.tx, y - e.ty);
    this.handleEvents(this.conditions.addStatus('pinned', 1), e, null);
    if (walk) this.exp.holdBusy?.(walk + 0.4);
    this.later(0.3 + walk, () => {
      if (!this.exp.units.includes(e)) return;
      this.speak(e, pick(['宴のごちそう♡ はい、あーん', '城の葡萄酒よ。……口移しで、いかが？', 'お客さま、お口が留守ですよ♡ あーん', 'ひと口ごとに、力が抜けるでしょう？ ……はい、もうひと口♡', '残さず召し上がれ。……お代は、あとでからだでいただくわ']));
      this.gimmickDrain(e, C.chairMpRate ?? 0.08, 'mouth', 'あーん');
      this.emit('se', { id: 'kissAir', tx: e.tx, ty: e.ty, gain: 0.8 });
    });
    this.emit('log', 'girlNote', { text: `宴の席に着くと、${e.name}が来て「あーん」された（1 ターン動けない）` });
  },

  // ---- 謁見の間：絨毯の上で、ひざまずかされる ----
  castleKneel(x, y) {
    const C = R(this);
    const run = this.save.currentRun;
    if (run.castleKneel) return;
    const e = this.castleGirlsNear(x, y, C.kneelRange ?? 6).filter((u) => this.exp.map.isVisible?.(u.tx, u.ty) ?? true).sort((a, b) => (b.elite ? 1 : 0) - (a.elite ? 1 : 0))[0];
    if (!e) return;
    run.castleKneel = true;
    this.handleEvents(this.conditions.addStatus('pinned', 1), e, null);
    this.handleEvents(this.conditions.addStatus('weakExposed', 2), e, null);
    const dg = this.addDensity?.(C.kneelDensity ?? 20);
    this.densityPopup?.(dg, 1);
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.fx({ type: 'burst', x: hb.x, y: hb.y + 6, shapes: ['heart', 'dot'], colors: ['#ffd36b', '#ff5fb0'], count: 12, speed: [20, 60], size: [3, 6], life: 0.8 });
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 80, text: `絨毯の上で、${e.name}の前に、ひざまずいてしまった`, color: '#ffd36b', size: 17, life: 1.8 });
    this.later(0.4, () => { if (this.exp.units.includes(e)) this.speak(e, pick(['頭が高いわ。……そう、そのまま', 'よくできました♡ 謁見の作法は、ちゃんと覚えてるのね', 'ひざまずいた顔、とっても似合ってる', 'その高さから見上げるの、いい眺めでしょう？', '立ちたい？ ……許可は、まだ出していないわ'])); });
    this.emit('log', 'girlNote', { text: `謁見の間の絨毯で、${e.name}にひざまずかされた（1 ターン動けない・弱いところを見られる）` });
  },

  // ---- 衣装室：小姓の衣装 ----
  castleDress(m) {
    const run = this.save.currentRun;
    if (run.castleDressFloor === run.floor) return;
    run.castleDressFloor = run.floor;
    const owner = this.castleGirlsNear(m.x, m.y, 99).sort((a, b) => chebyshev(a.tx, a.ty, m.x, m.y) - chebyshev(b.tx, b.ty, m.x, m.y))[0];
    const hero = this.exp.hero;
    const hb = this.body(hero);
    if (!owner || !this.gearPut?.(owner, 'pageCostume')) {
      this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 70, text: '衣装掛けに、小さな小姓の衣装が並んでいる……', color: '#ff7ac8', size: 15, life: 1.4 });
      return;
    }
    owner.lured = true;
    this.fx({ type: 'burst', x: hb.x, y: hb.y - 30, shapes: ['ribbon', 'heart'], colors: ['#2a0d24', '#ff7ac8', '#ffd36b'], count: 18, speed: [40, 120], size: [4, 8], life: 0.9 });
    this.later(0.5, () => { if (this.exp.units.includes(owner)) this.speak(owner, pick(['新しい小姓ね♡ ……ほら、よく似合ってる。今日から、お城のおもちゃ', 'まあ、かわいい小姓さん♡ ……お城のみんなに、見せびらかしましょう', '小姓の服、ぴったりね。……今日から、わたしたちのお世話係よ'])); });
  },

  // ---- 宝物庫：金貨 ----
  castleCoins(m) {
    const C = R(this);
    const run = this.save.currentRun;
    m.gone = true;
    const g = Math.round((C.coinGold ?? 12) * Math.max(1, run.floor ?? 1));
    run.gold = (run.gold ?? 0) + g;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.fx({ type: 'damage', x: hb.x, y: this.head(hero).y - 40, text: `+${g}G`, style: 'heal' });
    this.emit('se', { id: 'coinTribute', gain: 0.7 });
    this.lureNearest?.(C.coinLure ?? 3);
    this.fx({ type: 'callout', delay: 0.3, x: hb.x, y: this.head(hero).y - 90, text: '金貨の音で、宝の番に気づかれた……', color: '#ffe08a', size: 16, life: 1.6 });
    this.emit('log', 'girlNote', { text: `宝物庫の金貨を拾った（+${g}G）。……音を聞きつけて、まわりの子が寄ってくる` });
  },

  // ---- 地下牢：隠れた枷 ----
  castleShackle(m) {
    const C = R(this);
    m.hidden = false;
    m.gone = true;
    this.handleEvents(this.conditions.addStatus('pinned', C.shackleTurns ?? 2), null, null);
    this.lureNearest?.(C.shackleLure ?? 2);
    const dg = this.addDensity?.(C.shackleDensity ?? 20);
    this.densityPopup?.(dg, 1);
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.fx({ type: 'burst', x: hb.x, y: hb.y + 4, shapes: ['dot', 'heart'], colors: ['#8a7a9a', '#ff4fa3'], count: 14, speed: [30, 80], size: [3, 6], life: 0.8 });
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 70, text: `床の枷に、足首をつながれた（${C.shackleTurns ?? 2} ターン動けない）`, color: '#c9b8ff', size: 17, life: 1.8 });
    this.emit('se', { id: 'leashTug', gain: 0.8 });
    this.emit('log', 'girlNote', { text: '地下牢の床に隠れていた枷に、つながれた。……鎖の音で、牢番の子たちが来る' });
  },

  // ---- 魔導の教室：机に座ると、補習 ----
  castleDesk(m) {
    const C = R(this);
    if (m.used) return;
    m.used = true;
    this.handleEvents(this.conditions.addStatus('pinned', 1), null, null);
    const dg = this.addDensity?.(C.deskDensity ?? 40);
    this.densityPopup?.(dg, 1);
    this.lureNearest?.(C.deskLure ?? 2);
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 70, text: '机に座ったら……補習が、始まった（1 ターン動けない）', color: '#b89bff', size: 17, life: 1.8 });
    this.emit('se', { id: 'royalBell', gain: 0.5 });
    const t = this.castleGirlsNear(m.x, m.y, 10).sort((a, b) => (a.speciesId === 'seniorWitch' ? -1 : 0) - (b.speciesId === 'seniorWitch' ? -1 : 0))[0];
    if (t) this.later(0.4, () => { if (this.exp.units.includes(t)) this.speak(t, pick(['はい、席に着いたわね。……今日の実習台は、あなた', '居残りね♡ 先生が、つきっきりで見てあげる', 'ノートは要らないわ。……からだで、覚えなさい', '黒板の題目、読める？ ……「今日の実習台」。あなたのことよ'])); });
  },

  // ---- 堕ちた礼拝堂：祭壇 ----
  castleAltar(m) {
    const C = R(this);
    const run = this.save.currentRun;
    if (run.castleAltarFloor === run.floor) return;
    run.castleAltarFloor = run.floor;
    this.handleEvents(this.conditions.addStatus('weakExposed', C.altarTurns ?? 3), null, null);
    this.handleEvents(this.conditions.addStatus('pinned', 1), null, null);
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.fx({ type: 'swirl', x: hb.x, y: hb.y - 30, shapes: ['heart', 'sparkle'], colors: ['#ffe6a0', '#ff9fd0', '#ffffff'], count: 16, r0: 60, r1: 10, turns: 1.1, life: 1.1, size: [3, 6] });
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 80, text: '祭壇の前で……弱いところを、ぜんぶ告白させられた', color: '#ffe6a0', size: 17, life: 1.9 });
    this.emit('log', 'girlNote', { text: `堕ちた礼拝堂の祭壇で、懺悔させられた（弱いところを見られる ${C.altarTurns ?? 3} ターン・1 ターン動けない）` });
  },

  // ---- 肉の回廊：肉の壁に揉まれる ----
  castleFleshWall() {
    const C = R(this);
    const ex = this.exp;
    const hero = ex.hero;
    const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => ex.map.tileAt(hero.tx + dx, hero.ty + dy) === TILE.WALL);
    if (!near) return;
    // 2026-12-05：我慢は削らない（いるだけで我慢が減り続けるのをやめた）。壁に揉まれて、経験値が濃くなるだけ
    this.addDensity?.(C.fleshDensity ?? 6);
    const hb = this.body(hero);
    if ((ex.turnCount ?? 0) % 3 === 0) {
      this.fx({ type: 'burst', x: hb.x, y: hb.y - 20, shapes: ['dot', 'heart'], colors: ['#ff6f9a', '#ffd6e4'], count: 8, speed: [20, 60], size: [3, 5], life: 0.7 });
      this.emit('se', { id: 'fleshPulse', gain: 0.5 });
    }
  },

  // ---- 淫魔の胎内：芯 ----
  castleCore(m) {
    const C = R(this);
    const run = this.save.currentRun;
    if (run.castleCore) return;
    run.castleCore = true;
    const dg = this.addDensity?.(C.coreDensity ?? 80);
    this.densityPopup?.(dg, 2);
    this.gainWeakness?.('afterglow', C.corePct ?? 6, { delay: 0.8 });
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.fx({ type: 'ring', x: hb.x, y: hb.y - 10, r: 200, color: '#ff4f8a', width: 10, alpha: 0.8, life: 1.2 });
    this.fx({ type: 'burst', x: hb.x, y: hb.y - 20, shapes: ['heart'], colors: ['#ff4f8a', '#ffb3d9', '#ffffff'], count: 26, speed: [40, 140], size: [5, 10], life: 1.2 });
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 100, text: '胎内の芯に、触れてしまった……からだの中まで、どろどろに', color: '#ff4f8a', size: 19, life: 2.2, wobble: 0.05 });
    this.emit('se', { id: 'wombThrob', gain: 0.9 });
    const near = this.castleGirlsNear(m.x, m.y, 8);
    if (near.length) this.later(0.8, () => { const u = pick(near); if (this.exp.units.includes(u)) this.speak(u, pick(['お城に、抱かれてる顔ね♡', 'そこ、お城のいちばん奥。……もう、出たくないでしょう？', 'あーあ、芯に触っちゃった。……からだの奥まで、とろとろね♡', 'お城の鼓動、聞こえる？ ……あなたの鼓動と、そろってきたわ'])); });
    this.emit('log', 'girlNote', { text: '淫魔の胎内の芯に触れた。経験値が、どろどろに濃くなった（余韻に弱くなる）' });
  },

  // ---- 搾りの間：搾りの台 ----
  castlePump(m) {
    const C = R(this);
    const run = this.save.currentRun;
    const turn = this.exp.turnCount ?? 0;
    if ((run.pumpUntil ?? -1) >= turn) return;
    const turns = C.pumpTurns ?? 3;
    run.pumpUntil = turn + turns;
    run.pumpAt = { x: m.x, y: m.y };
    this.handleEvents(this.conditions.addStatus('pinned', turns), null, null);
    this.lureNearest?.(C.pumpLure ?? 3);
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.fx({ type: 'ring', x: hb.x, y: hb.y - 10, r: 70, color: '#ffb3d9', width: 6, alpha: 0.9, life: 0.9 });
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 90, text: `搾りの台に、つながれた（${turns} ターン、搾られる）`, color: '#ffb3d9', size: 18, life: 2.0 });
    this.emit('se', { id: 'pumpSuck', gain: 0.8 });
    const watcher = this.castleGirlsNear(m.x, m.y, 10)[0];
    if (watcher) this.later(0.6, () => { if (this.exp.units.includes(watcher)) this.speak(watcher, pick(['あら、自分から台に？ ……いい子♡ ぜんぶ、お城に納めましょうね', '見ててあげる。……どのくらい搾れるか、みんなで数えるわ', 'ほら、目盛りが上がっていく♡ あなたの、ぶん', 'となりの台の人たちと、同じ顔になってきたわね♡', '降りたいのに、台から離れられないのね。……分かるわ'])); });
    this.emit('log', 'girlNote', { text: `搾りの台につながれた。……搾られた分は、城の蓄えになる（まわりの子が、見物に来る）` });
  },

  /** つながれているあいだ：毎ターン、経験値を搾られる */
  castlePumpTurn() {
    const C = R(this);
    const run = this.save.currentRun;
    const hero = this.exp.hero;
    if (!run.pumpAt || hero.tx !== run.pumpAt.x || hero.ty !== run.pumpAt.y) { run.pumpUntil = -1; return; }
    const res = this.drainHeroExp?.(C.pumpRate ?? 0.5, { focus: true }) ?? { lost: 0 };
    const cut = Math.min(this.mpRoom(), this.afterglowCut(Math.round(this.hs.maxMp * (C.pumpMp ?? 0.04))));
    if (cut > 0) this.hs.mp -= cut;
    run.castleTank = (run.castleTank ?? 0) + (res.lost ?? 0);
    const hb = this.body(hero);
    this.fx({ type: 'flow', from: { x: hb.x, y: hb.y - 20 }, to: { x: hb.x, y: hb.y - 160 }, shapes: ['heart', 'dot'], colors: ['#ffb3d9', '#ffffff'], count: 10, life: 0.6, spanSec: 0.3, arc: 10, size: [3, 6], glow: true });
    if (res.lost > 0) this.fx({ type: 'callout', delay: 0.3, x: hb.x, y: this.head(hero).y - 140, text: `城の蓄え：${fmt(run.castleTank)}`, color: '#ffb3d9', size: 16, life: 1.3 });
    this.emit('se', { id: 'pumpSuck', gain: 0.7 });
    if (this.mpSpent?.()) { const w = this.castleGirlsNear(hero.tx, hero.ty, 10).sort((a, b) => chebyshev(a.tx, a.ty, hero.tx, hero.ty) - chebyshev(b.tx, b.ty, hero.tx, hero.ty))[0]; if (w) this.gimmickFinish?.(w, '搾りの台'); }
  },

  /**
   * 部屋の地の利（combatGirlCombo.comboRoomBonus から）：淫魔城で、その組の部屋で放つと、技が強くなり、部屋の効果が足される
   *   どの部屋か（id）を返す
   */
  castleComboRoom(combo, E) {
    const c = this.castle();
    if (!c || !E) return null;
    const roomAt = (u) => (u ? this.castleRoomAt(u.tx, u.ty)?.id ?? null : null);
    const room = [roomAt(this.exp.hero), roomAt(combo.a)].find((r) => r && CASTLE_COMBOS[r]?.includes(E.id));
    const RC = room && CASTLE_ROOM_COMBO[room];
    if (!RC) return null;
    const mul = this.B.stages?.brothel?.comboRoom?.mul ?? 1.25;
    const label = CASTLE_ROOMS.find((q) => q.id === room)?.label ?? '';
    combo.mul *= mul;
    combo.room = room;
    combo.tag = `♥ ${label}の組み合わせ技 ♥`;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.fx({ type: 'callout', delay: 0.4, x: hb.x, y: this.head(hero).y - 175, text: `部屋の地の利：${RC.text}（×${mul}）`, color: '#ffd36b', size: 18, life: 2.0 });
    this.emit('log', 'girlNote', { text: `${E.name}……${label}は、${this.comboUnits(combo).map((u) => u.name).join('と')}の得意な部屋。${RC.log}` });
    for (const f of RC.fx) this.comboAtom(combo, f);
    return room;
  }
};

export { CASTLE_WINGS };
