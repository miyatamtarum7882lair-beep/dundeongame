// File: src/battle/combatEvents.js
// Combat のメソッド群：イベント（data/events.js）と、目覚めた力（data/awakenings.js）。数値は balance.js の events・awaken
//   イベントの進み具合は persistent.events[id] = { n, seen, done }。達成すると、その敵の力が目覚める（persistent.awakened[id]）
//   進め方
//     見逃す（見習いサキュバス）…………………… HP を 0 にしたときの選択肢（eventSpareCheck・requestEventChoice）
//     見逃す（気まぐれ猫）……………………………… 階を降りるとき（eventsFloorLeave）
//     賭け・補習・写し身・味見（第6弾の仕組み）… combatWave10.js・combatGimmick.js から
//     秘伝書・検問 ……………………………………… 場所を踏む
//     場所（寝室・隠し金庫・狐の社）……………… 階の始めにときどき置かれる（eventsFloorStart）。踏むと起きる（eventsHeroMoved）
//     行商ちゃん？（化け狐）……………………… 格安の店で買う（fakeMerchantBuy）
//     採用面接の階（悪魔メイド長）………………… メイドに捕まる（eventsOnBound）
//   目覚めた子を倒す・その子の誘惑をはねのけると、雪辱ポイントが多めにもらえる（eventsOnKill・awakenResisted）
import { EVENTS } from '../data/events.js';
import { AWAKENINGS, awakeningsOf } from '../data/awakenings.js';
import { ENEMIES, ENEMIES_BY_ID } from '../data/enemies.js';
import { RELICS } from '../data/relics.js';
import { apprenticeGain } from './enemyTraits.js';
import { chebyshev, bfsDistances } from '../dungeon/gridMath.js';
import { collectDebuffs } from '../ui/debuffPanel.js';
import { shiftCorruption } from '../data/corruption.js';

const SPOT = {
  napRoom: { label: '寝室', color: '#c9b8ff' },
  thiefVault: { label: '金庫', color: '#ffd36b' },
  foxOmikuji: { label: '社', color: '#ff8fb0' },
  chinaScroll: { label: '秘伝書', color: '#ff6f6f' },
  policeCheck: { label: '検問', color: '#6fa8ff' },
  confession: { label: '懺悔室', color: '#e8d6ff' },
  witchPotion: { label: '調合台', color: '#9fffb8' }
};
// 見かけたら「新しいイベント」になる子
const SEEN_BY = { bedroomDevil: 'apprenticeDebut', whimCat: 'catAttach', casinoBunny: 'casinoBet', fallenTutor: 'tutorDetention', peachHorn: 'mirrorTwins', violetHorn: 'mirrorTwins', tasteAo: 'tasteTwins', tasteKii: 'tasteTwins', whisperTwins: 'whisperSecret', blondeMaid: 'doubleService', sweetCatMaid: 'doubleService' };
const MAID_PAIR = ['blondeMaid', 'sweetCatMaid'];
const CHOICE_SPOTS = new Set(['confession', 'witchPotion']);   // 踏むと選択肢が出る場所

export const eventMethods = {
  // ---- 進み具合 ----
  eventState(id) {
    const p = this.p;
    p.events ??= {};
    return (p.events[id] ??= { n: 0, seen: false, done: false });
  },

  /** イベントを見つけた（はじめてのときだけ知らせる） */
  /** イベントが動かないとき（回想・模擬戦） */
  eventsOff() {
    return Boolean(this.save.sandboxBackup || this.exp?.arena);
  },

  eventSeen(id) {
    if (this.eventsOff()) return;
    const st = this.eventState(id);
    if (st.seen || st.done) return;
    st.seen = true;
    this.w10Log(`新しいイベント「${EVENTS[id].name}」（進め方は、ステータス画面（M）の「イベント」で）`);
  },

  /** イベントが進んだ。達成したら、力が目覚める */
  eventAdvance(id) {
    const ev = EVENTS[id];
    const st = this.eventState(id);
    if (!ev || st.done || this.eventsOff()) return false;
    st.seen = true;
    st.n = Math.min(ev.goal, st.n + 1);
    const hero = this.exp.hero;
    if (hero) {
      const hb = this.body(hero);
      this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 120, text: `${ev.icon} イベントが進んだ：${ev.name}（${st.n} / ${ev.goal}）`, color: '#ffd6ec', size: 20, life: 2.4 });
    }
    this.emit('se', { id: 'eventProgress' });
    this.w10Log(`イベント「${ev.name}」が進んだ（${st.n} / ${ev.goal}）……${ev.steps[st.n - 1] ?? ''}`);
    if (st.n >= ev.goal) {
      st.done = true;
      this.awaken(id);
    }
    this.emit('persist');
    return true;
  },

  // ---- 目覚めた力 ----
  awakened(id) {
    return Boolean(this.p.awakened?.[id]);
  },

  /** その子に、その力が目覚めているか */
  awakenOf(e, id) {
    const a = AWAKENINGS[id];
    return Boolean(e && a && (a.enemy === e.speciesId || a.also?.includes(e.speciesId)) && this.awakened(id));
  },

  /** 力が目覚める（特別な音と、大きな演出） */
  awaken(id) {
    const a = AWAKENINGS[id];
    if (!a || this.awakened(id)) return false;
    this.p.awakened ??= {};
    this.p.awakened[id] = true;
    const name = ENEMIES_BY_ID[a.enemy]?.name ?? '';
    const hero = this.exp.hero;
    if (hero) {
      const hb = this.body(hero);
      const hy = this.head(hero).y;
      this.fx({ type: 'wash', color: '#5a0f3f', alpha: 0.45, mode: 'full', life: 2.2, inSec: 0.25 });
      this.fx({ type: 'swirl', x: hb.x, y: hb.y - 30, shapes: ['heart', 'heartLine', 'star'], colors: ['#ff2d86', '#ff9fd0', '#ffd36b'], count: 40, r0: 220, r1: 10, turns: 1.6, life: 1.6, size: [5, 11], glow: true });
      this.fx({ type: 'callout', delay: 0.3, x: hb.x, y: hy - 150, text: `${name}の力が目覚めた……「${a.name}」`, color: '#ff4fa3', size: 26, life: 3.2, wobble: 0.05 });
      this.fx({ type: 'callout', delay: 0.9, x: hb.x, y: hy - 118, text: a.desc, color: '#ffd6ec', size: 15, life: 3.0 });
    }
    this.emit('se', { id: 'awakenUnlock' });
    this.w10Log(`${name}の力が目覚めた：「${a.name}」${a.desc}（永続。倒すと雪辱ポイントが多めにもらえる）`);
    for (const u of this.exp.units ?? []) if (u.kind === 'enemy' && this.awakenOf(u, id)) this.awakenSpawned(u, id);
    this.emit('persist');
    return true;
  },

  /** 湧いた（exploration.spawnEnemy から）。only：その力だけ（目覚めた瞬間） */
  awakenSpawned(e, only = null) {
    const A = this.B.awaken;
    if ((!only || only === 'thiefVault') && this.awakenOf(e, 'thiefVault') && !e.vaultHp) {
      e.vaultHp = true;
      e.maxHp = Math.round(e.maxHp * A.vaultHp);
      e.hp = Math.round(e.hp * A.vaultHp);
    }
  },

  /** 技の威力（gimmickPowerMul から） */
  awakenPowerMul(e) {
    const A = this.B.awaken;
    let m = 1;
    if (this.awakenOf(e, 'apprenticeDebut')) m *= A.apprenticeMul;
    if (this.awakenOf(e, 'fence_thiefGirl') && this.lootOf?.(e).length) m *= A.thiefLootMul;   // 大怪盗の手口：盗品を持っている間
    if (this.awakenOf(e, 'thiefVault')) m *= 1 + Math.min(A.vaultMax, (e.loot ?? 0) / A.vaultLootPer);
    if (this.awakenOf(e, 'foxOmikuji') && this.hazards().some((h) => h.kind === 'fakeStairs' && h.owner === e.id)) m *= A.foxMul;
    if (this.awakenOf(e, 'mirrorTwins') && (e.mirrorBoost ?? -1) >= this.exp.turnCount) m *= A.mirrorMul;
    if (this.awakenOf(e, 'confession')) m *= A.sisterMul;
    if (this.awakenOf(e, 'whisperSecret') && this.stereoReady?.(e)) m *= A.whisperMul;
    return m;
  },

  /** 主人公の攻撃をかわす（combatHero から）：化け狐の変化 */
  awakenDodges(e) {
    if (!this.awakenOf(e, 'fakeMerchant') || Math.random() >= this.B.awaken.foxDodge) return false;
    this.fx({ type: 'callout', x: this.body(e).x, y: this.head(e).y - 30, text: '化かされた♡', color: this.theme(e).main, size: 16 });
    return true;
  },

  /** 強敵・第6弾の仕掛けの数値を、目覚めた力で強くする（w10Setup から） */
  awakenSetup(e, s) {
    const A = this.B.awaken;
    if (s.kind === 'command' && this.awakenOf(e, 'maidInterview')) return { ...s, turns: (s.turns ?? 4) + A.commandTurns, mul: A.commandMul };
    if (s.kind === 'foxTrick' && this.awakenOf(e, 'foxOmikuji')) return { ...s, n: (s.n ?? 2) + A.foxStairs };
    if (s.kind === 'wager' && this.awakenOf(e, 'casinoBet')) return { ...s, turns: Math.max(2, (s.turns ?? this.B.wave10.wager.turns) - A.casinoTurns) };
    return s;
  },

  /** 目覚めた子の雪辱ポイント（力の数 × per） */
  awakenRp(e, per) {
    const n = awakeningsOf(this.p, e?.speciesId).length;
    return n * per;
  },

  awakenGiveRp(e, n, text) {
    if (!(n > 0) || this.eventsOff()) return 0;
    this.p.rp = (this.p.rp ?? 0) + n;
    const b = this.body(e);
    this.fx({ type: 'callout', delay: 0.4, x: b.x, y: this.head(e).y - 64, text: `${text} 雪辱ポイント +${n}`, color: '#9fe3ff', size: 19, life: 1.8 });
    this.w10Log(`${text}：雪辱ポイント +${n}`, true);
    return n;
  },

  /** 倒した（gimmickOnKill から）：目覚めた子なら、雪辱ポイントが多め */
  eventsOnKill(e) {
    this.awakenGiveRp(e, this.awakenRp(e, this.B.awaken.rpKill), '目覚めた子を打ち倒した！');
  },

  /** 目覚めた子の誘惑をはねのけた（技をかわした・力比べに勝った・中断した） */
  awakenResisted(e) {
    this.awakenGiveRp(e, this.awakenRp(e, this.B.awaken.rpResist), '誘惑をはねのけた！');
  },

  // ---- 階の始め：イベントの場所 ----
  eventsFloorStart() {
    const exp = this.exp;
    const E = this.B.events;
    exp.eventFloor = { interview: false, interviewCaught: false, tasteDone: false, whisperTurns: 0, whisperDone: false, serviceDone: false };
    this.pendingEventChoice = null;   // 前の階で選びかけていた選択肢は、もう無い
    if (exp.base || this.eventsOff()) return null;
    const floor = this.save.currentRun.floor ?? 1;
    if (floor < E.minFloor || Math.random() >= E.floorChance) return null;
    const run = this.save.currentRun;
    const pool = Object.entries(E.weights).filter(([id]) => {
      if (this.eventState(id).done && id !== 'thiefVault') return false;
      if (id === 'thiefVault') return (run.fencedGear ?? []).length > 0 || (this.p.stolenItems ?? []).length > 0;
      return true;
    });
    if (!pool.length) return null;
    let r = Math.random() * pool.reduce((s, [, w]) => s + w, 0);
    const id = pool.find(([, w]) => (r -= w) < 0)?.[0] ?? pool[0][0];
    const cell = id === 'policeCheck' ? this.eventCellNearStairs() ?? this.eventCell() : this.eventCell();
    if (!cell) return null;
    if (SPOT[id]) {
      this.hazards().push({ kind: 'eventSpot', ev: id, x: cell.x, y: cell.y, turns: 999, owner: null, color: SPOT[id].color, label: SPOT[id].label });
      this.w10Log(`この階のどこかに、「${SPOT[id].label}」がある……（イベント「${EVENTS[id].name}」）`);
    } else if (id === 'fakeMerchant') {
      const u = exp.spawn({ kind: 'npc', speciesId: 'merchant', name: '行商ちゃん？', spriteId: 'gyousyoumaid', color: '#ffd36b' }, cell.x, cell.y);
      u.fakeMerchant = true;
      this.w10Log('この階には、行商ちゃんが……ふたり？');
    } else if (id === 'maidInterview') {
      const maids = ENEMIES.filter((d) => d.maid && !d.npcOnly && d.id !== 'headMaid').map((d) => d.id);
      exp.noTwin = true;
      try {
        const boss = exp.spawnEnemy('headMaid', cell.x, cell.y);
        if (boss) { boss.interviewer = true; boss.eventSpawn = true; }
        for (let i = 0; i < E.interview.maids && maids.length; i++) {
          const c = exp.freeNear(cell.x, cell.y);
          const m = exp.spawnEnemy(maids[Math.floor(Math.random() * maids.length)], c.x, c.y);
          if (m) m.eventSpawn = true;   // イベントで増えた子（階の敵の数には数えない）
        }
      } finally { exp.noTwin = false; }
      exp.eventFloor.interview = true;
      this.w10Log('「採用面接の階」……悪魔メイド長が、面接官として待っている');
    }
    this.eventSeen(id);
    return id;
  },

  /** イベントの場所：始まりの部屋でない部屋の、空いた床 */
  eventCell() {
    const exp = this.exp;
    const hero = exp.hero;
    const reach = this.eventReach();
    const rooms = (exp.map.rooms ?? []).filter((r) => !(hero.tx >= r.x && hero.tx < r.x + r.w && hero.ty >= r.y && hero.ty < r.y + r.h));
    for (const r of rooms.sort(() => Math.random() - 0.5)) {
      for (let k = 0; k < 12; k++) {
        const x = r.x + 1 + Math.floor(Math.random() * Math.max(1, r.w - 2));
        const y = r.y + 1 + Math.floor(Math.random() * Math.max(1, r.h - 2));
        if (!exp.map.isWalkable(x, y) || exp.unitAt(x, y) || this.hazards().some((h) => h.x === x && h.y === y)) continue;
        if (!(reach(x, y) >= 0)) continue;   // 歩いて行けない（格子・閉じた部屋の奥など）
        if (exp.map.stairs && exp.map.stairs.x === x && exp.map.stairs.y === y) continue;
        return { x, y };
      }
    }
    return null;
  },

  /** 検問の場所：階段の手前（2〜3 マス） */
  eventCellNearStairs() {
    const exp = this.exp;
    const st = exp.map.stairs;
    if (!st) return null;
    const reach = this.eventReach();
    const cands = [];
    for (let y = st.y - 3; y <= st.y + 3; y++) {
      for (let x = st.x - 3; x <= st.x + 3; x++) {
        const d = chebyshev(x, y, st.x, st.y);
        if (d < 1 || d > 3 || !exp.map.isWalkable(x, y) || exp.unitAt(x, y) || this.hazards().some((h) => h.x === x && h.y === y)) continue;
        if (!(reach(x, y) >= 0)) continue;
        cands.push({ x, y });
      }
    }
    return cands.length ? cands[Math.floor(Math.random() * cands.length)] : null;
  },

  /** 主人公から歩いて何歩か（行けなければ -1）。ほかの子は通れるものとして数える */
  eventReach() {
    const exp = this.exp;
    const w = exp.map.w;
    const dist = bfsDistances(w, exp.map.h, (x, y) => exp.map.isWalkable(x, y), exp.hero.tx, exp.hero.ty);
    return (x, y) => dist[y * w + x];
  },

  // ---- 主人公が動いた（w10HeroMoved から）：イベントの場所を踏んだ ----
  eventsHeroMoved() {
    const hero = this.exp.hero;
    const spot = this.hazards().find((h) => h.kind === 'eventSpot' && h.x === hero.tx && h.y === hero.ty);
    if (!spot) return false;
    if (CHOICE_SPOTS.has(spot.ev)) {
      // 懺悔室・調合台：選択肢。選び終わるまで（立ち去ったら、そのまま）場所は残る
      if (this.pendingEventChoice) return false;
      if (spot.ev === 'confession') this.eventConfessionOffer(spot);
      else this.eventPotionOffer(spot);
      return true;
    }
    this.exp.hazards = this.hazards().filter((h) => h !== spot);
    if (spot.ev === 'napRoom') this.eventNap(spot);
    else if (spot.ev === 'thiefVault') this.eventVault(spot);
    else if (spot.ev === 'foxOmikuji') this.eventOmikuji(spot);
    else if (spot.ev === 'chinaScroll') this.eventScroll(spot);
    else if (spot.ev === 'policeCheck') this.eventCheckpoint(spot);
    this.exp.refresh?.();
    this.emit('persist');
    return true;
  },

  /** 近くに湧かせる（双子の相方は連れてこない） */
  eventSpawnNear(speciesId, x, y) {
    const exp = this.exp;
    const c = exp.freeNear(x, y);
    exp.noTwin = true;
    try {
      const u = exp.spawnEnemy(speciesId, c.x, c.y);
      if (u) {
        u.lured = true;
        const b = this.body(u);
        this.fx({ type: 'burst', x: b.x, y: b.y - 20, shapes: ['heart', 'star'], colors: [this.theme(u).main, '#ffffff'], count: 16, speed: [60, 160], size: [4, 8], life: 0.7 });
      }
      return u;
    } finally { exp.noTwin = false; }
  },

  // 寝室：全回復。眠気が溜まり、添い寝メイドがやって来る
  eventNap(spot) {
    const E = this.B.events.napRoom;
    const hs = this.hs;
    const hero = this.exp.hero;
    hs.hp = hs.maxHp;
    hs.mp = hs.maxMp;
    const hb = this.body(hero);
    this.fx({ type: 'wash', color: '#2a2050', alpha: 0.5, mode: 'full', life: 1.8, inSec: 0.4 });
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 90, text: 'ふかふかのベッド……HP・MP が全回復した', color: '#c9b8ff', size: 20, life: 2.0 });
    this.emit('se', { id: 'harpLullaby', tx: hero.tx, ty: hero.ty });
    const n = E.maids[0] + (Math.random() < 0.5 ? E.maids[1] - E.maids[0] : 0);
    let maid = null;
    for (let i = 0; i < n; i++) maid = this.eventSpawnNear('nappingMaid', spot.x, spot.y) ?? maid;
    if (maid) {
      this.speak(maid, 'おはようございます……いえ、まだ、おやすみの時間ですよ♡');
      this.w10AddDrowsy?.(E.drowsy, maid);
    }
    this.eventAdvance('napRoom');
  },

  // 隠し金庫：盗品がぜんぶ戻る。盗賊お姉さんが帰ってくる
  eventVault(spot) {
    const run = this.save.currentRun;
    const p = this.p;
    const gear = run.fencedGear ?? [];
    const items = p.stolenItems ?? [];
    const names = [];
    for (const g of gear) { this.fenceReturn(g); names.push(g.item?.name ?? RELICS[g.id]?.name ?? '装備'); }
    for (const it of items) { p.consumables[it.id] = (p.consumables[it.id] ?? 0) + 1; names.push('アイテム'); }
    run.fencedGear = [];
    p.stolenItems = [];
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.fx({ type: 'burst', x: hb.x, y: hb.y - 20, shapes: ['star', 'dot'], colors: ['#ffd36b', '#fff2b0', '#ffffff'], count: 30, speed: [80, 220], size: [4, 9], life: 0.9 });
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 90, text: names.length ? `隠し金庫を開けた！ 盗品が戻ってきた（${names.length} 個）` : '隠し金庫を開けた……空っぽだ', color: '#ffd36b', size: 20, life: 2.0 });
    this.emit('se', { id: 'coinTribute', tx: hero.tx, ty: hero.ty });
    const m = this.eventSpawnNear('mercenary', spot.x, spot.y);
    if (m) this.speak(m, 'ちょっと。……それ、あたしの金庫なんだけど？');
    this.w10Log(`隠し金庫から、盗品を取り返した${names.length ? `（${names.length} 個）` : ''}。……盗賊お姉さんが帰ってきた`);
    this.eventAdvance('thiefVault');
  },

  // 狐の社：おみくじ。凶・大凶で、イベントが進む
  eventOmikuji(spot) {
    const O = this.B.events.omikuji;
    const hero = this.exp.hero;
    const hs = this.hs;
    const hb = this.body(hero);
    let r = Math.random() * Object.values(O.weights).reduce((s, w) => s + w, 0);
    const lot = Object.entries(O.weights).find(([, w]) => (r -= w) < 0)?.[0] ?? 'kichi';
    const label = { daikichi: '大吉', kichi: '吉', kyou: '凶', daikyou: '大凶' }[lot];
    let text = '';
    if (lot === 'daikichi') {
      hs.hp = hs.maxHp;
      hs.mp = hs.maxMp;
      this.buffs.add('focus', O.focusTurns + 1, { damage: this.B.runSkills.active.focus.damageMul });
      text = `大吉！ HP・MP 全回復、${O.focusTurns} ターン攻撃が強くなる`;
    } else if (lot === 'kichi') {
      hs.mp = Math.min(hs.maxMp, hs.mp + Math.round(hs.maxMp * O.kichiMp));
      text = `吉。MP が少し戻った`;
    } else if (lot === 'kyou') {
      const f = this.eventSpawnNear('pinkFox', spot.x, spot.y);
      if (f) this.handleEvents(this.conditions.addStatus('careless', 3), f, null);
      text = '凶……狐の子が、くすくす笑いながら現れた';
    } else {
      this.addDensity?.(O.daikyouDensity);
      const f = this.eventSpawnNear('foxMiko', spot.x, spot.y);
      if (f) {
        this.handleEvents(this.conditions.addStatus('charmed', O.charmTurns), f, null);
        this.speak(f, 'ふふ……大凶じゃな。今日のそなたは、わらわのものじゃ♡');
      }
      text = '大凶……！ 経験値が濃くなり、狐の巫女さまが現れた';
    }
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 100, text: `おみくじ：${label}`, color: lot.startsWith('dai') ? '#ff4fa3' : '#ffd6ec', size: 26, life: 2.0, wobble: 0.06 });
    this.fx({ type: 'callout', delay: 0.5, x: hb.x, y: this.head(hero).y - 70, text, color: '#ffd6ec', size: 16, life: 2.2 });
    this.emit('se', { id: lot === 'daikichi' || lot === 'kichi' ? 'buffGain' : 'talismanSlap', tx: hero.tx, ty: hero.ty });
    this.w10Log(`狐の社のおみくじ：${label}。${text}`);
    if (lot === 'kyou' || lot === 'daikyou') this.eventAdvance('foxOmikuji');
    return lot;
  },

  // 秘伝書：スキルをひとつ覚える。持ち主が取り返しに来る
  eventScroll(spot) {
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.fx({ type: 'burst', x: hb.x, y: hb.y - 30, shapes: ['star', 'dot'], colors: ['#ff6f6f', '#ffd36b', '#ffffff'], count: 22, speed: [60, 180], size: [4, 8], life: 0.8 });
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 90, text: '秘伝書を読んだ……技をひとつ覚えられる', color: '#ff9f6f', size: 20, life: 2.0 });
    this.emit('se', { id: 'skillEvolve', tx: hero.tx, ty: hero.ty });
    this.offerRunSkill?.('☯ 秘伝書から、技をひとつ覚える ☯');
    const g = this.eventSpawnNear('demonicChinaGirl', spot.x, spot.y);
    if (g) this.speak(g, 'それ、わたしの秘伝書ネ。……読んだぶん、体で払ってもらうヨ♡');
    this.w10Log('秘伝書を読んだ。……魔性のチャイナ娘が、取り返しに来た');
    this.eventAdvance('chinaScroll');
  },

  // 検問：呪いの装飾品が見つかると、押収されて外れる。代わりに、取り締まり婦警に捕まる
  eventCheckpoint(spot) {
    const run = this.save.currentRun;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const cursedOn = (run.relics ?? []).findIndex((r) => RELICS[r.id]?.cursed);
    const cursedBag = (run.relicBag ?? []).findIndex((r) => RELICS[r.id]?.cursed);
    if (cursedOn < 0 && cursedBag < 0) {
      const gold = 10 + 5 * (run.floor ?? 1);
      run.gold = (run.gold ?? 0) + gold;
      this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 90, text: `検問：問題なし。「ご協力ありがとう♡」（+${gold} G）`, color: '#9fc8ff', size: 19, life: 2.0 });
      this.emit('se', { id: 'coinTribute', tx: hero.tx, ty: hero.ty });
      this.w10Log(`検問を通った。持ち物に問題はなかった（+${gold} G）`);
      return false;
    }
    const taken = cursedOn >= 0 ? run.relics.splice(cursedOn, 1)[0] : run.relicBag.splice(cursedBag, 1)[0];
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 100, text: `検問：「${RELICS[taken.id].name}」……はい、押収♡`, color: '#6fa8ff', size: 21, life: 2.2 });
    this.emit('se', { id: 'lockClick', tx: hero.tx, ty: hero.ty });
    const p = this.eventSpawnNear('teisatu', hero.tx, hero.ty);
    if (p) {
      const bind = ENEMIES_BY_ID.teisatu.bindSkills?.[0];
      if (bind) p.pendingSkill = { skillId: bind, category: 'bind', ctx: {} };   // 次の番に、そのまま捕まえに来る
      this.speak(p, 'こういうの持ち歩いちゃ、ダメでしょ？ ……詳しく、取り調べるね♡');
    }
    this.w10Log(`検問で「${RELICS[taken.id].name}」が見つかって押収された（呪いが外れた）。……取り締まり婦警に捕まりそうだ`);
    this.eventAdvance('policeCheck');
    return true;
  },

  // 懺悔室：懺悔する・しない
  eventConfessionOffer(spot) {
    const st = this.eventState('confession');
    this.requestEventChoice({
      id: 'confession', title: 'シスターさんの懺悔室',
      text: `薄暗い小部屋。格子の向こうから、甘い声がする。「迷える方……罪を、打ち明けてごらんなさい」（イベント ${st.n} / ${EVENTS.confession.goal}）`,
      options: [
        { id: 'confess', label: '懺悔する', desc: `永続デバフがひとつ浅くなる。代わりに堕ち度が 1 段上がり、シスターさんが現れる。イベントが進む（${EVENTS.confession.goal} 回で「${AWAKENINGS.confession.name}」に目覚める）` },
        { id: 'leave', label: '立ち去る', desc: '何も起きない' }
      ],
      defaultId: 'leave', ctx: { x: spot.x, y: spot.y }
    });
  },

  /** 選んだ場所を片づける（懺悔した・飲んだ） */
  eventSpotUsed(ctx, ev) {
    this.exp.hazards = this.hazards().filter((h) => !(h.kind === 'eventSpot' && h.ev === ev && h.x === ctx.x && h.y === ctx.y));
    this.exp.refresh?.();
  },

  eventConfession(ctx, pick) {
    if (pick !== 'confess') {
      this.w10Log('懺悔室を、そっと離れた（もう一度踏めば、また入れる）', true);
      return;
    }
    this.eventSpotUsed(ctx, 'confession');
    const p = this.p;
    const deb = collectDebuffs({ ...p }, { ...this.B, debuffPanel: { ...this.B.debuffPanel, maxRows: Infinity } });
    const d = deb.length ? deb[Math.floor(Math.random() * deb.length)] : null;
    if (d) this.eco.cureDebuff(d.id);
    shiftCorruption(p, 1);
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.fx({ type: 'wash', color: '#3a1f4f', alpha: 0.4, mode: 'full', life: 1.6, inSec: 0.3 });
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 100, text: d ? `懺悔した……「${d.label}」が浅くなった。代わりに、堕ち度が上がった` : '懺悔した……軽くなった気がする。代わりに、堕ち度が上がった', color: '#e8d6ff', size: 19, life: 2.4 });
    this.emit('se', { id: 'buffGain', tx: hero.tx, ty: hero.ty });
    const s = this.eventSpawnNear('darkSister', ctx.x, ctx.y);
    if (s) this.speak(s, '告白してくれて、うれしいわ。……罪の味、わたしにも分けて？');
    this.w10Log(`シスターさんの懺悔室で懺悔した${d ? `（「${d.label}」が浅くなった）` : ''}。堕ち度が上がった`);
    this.eventAdvance('confession');
  },

  // 調合台：怪しい薬を飲む・飲まない
  eventPotionOffer(spot) {
    const st = this.eventState('witchPotion');
    this.requestEventChoice({
      id: 'witchPotion', title: 'とろけ舌のエルフ魔女の調合台',
      text: `ぐつぐつと煮える、桃色の薬。「ご自由にどうぞ♡ ……効き目は、保証しないけど」と書いてある（イベント ${st.n} / ${EVENTS.witchPotion.goal}）`,
      options: [
        { id: 'drink', label: '飲む', desc: `良い薬なら MP 全回復と攻撃強化。悪い薬なら、魅了されて魔女が来る。どちらでもイベントが進む（${EVENTS.witchPotion.goal} 回で「${AWAKENINGS.witchPotion.name}」に目覚める）` },
        { id: 'leave', label: '飲まない', desc: '何も起きない' }
      ],
      defaultId: 'leave', ctx: { x: spot.x, y: spot.y }
    });
  },

  eventPotion(ctx, pick) {
    if (pick !== 'drink') {
      this.w10Log('怪しい薬には、手を出さなかった（もう一度踏めば、また選べる）', true);
      return null;
    }
    this.eventSpotUsed(ctx, 'witchPotion');
    const W = this.B.events.witchPotion;
    const hs = this.hs;
    const run = this.save.currentRun;
    let r = Math.random() * Object.values(W.weights).reduce((s, w) => s + w, 0);
    const kind = Object.entries(W.weights).find(([, w]) => (r -= w) < 0)?.[0] ?? 'odd';
    let text;
    if (kind === 'good') {
      hs.mp = hs.maxMp;
      this.buffs.add('focus', W.goodTurns + 1, { damage: this.B.runSkills.active.focus.damageMul });
      text = `甘くて、体が軽い……MP 全回復、${W.goodTurns} ターン攻撃が強い`;
    } else if (kind === 'odd') {
      run.expDensity = Math.floor((run.expDensity ?? 0) * W.oddDensityMul);
      text = 'すうっと頭が冷えた……経験値の濃さが下がった';
    } else {
      this.addDensity?.(W.badDensity);
      const m = this.eventSpawnNear('majo', ctx.x, ctx.y);
      if (m) {
        this.handleEvents(this.conditions.addStatus('charmed', W.badCharm), m, null);
        this.speak(m, 'あら、飲んじゃった？ ……それ、惚れ薬の試作品なの♡');
      }
      text = '舌がとろける……魅了されて、経験値が濃くなった。魔女が様子を見に来た';
    }
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.fx({ type: 'burst', x: hb.x, y: this.head(hero).y, shapes: ['bubble', 'heart'], colors: ['#9fffb8', '#ff9fd0', '#ffffff'], count: 20, speed: [40, 140], size: [4, 9], life: 1.0, gravity: -60 });
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 100, text, color: kind === 'bad' ? '#ff8fc8' : '#9fffb8', size: 19, life: 2.4 });
    this.emit('se', { id: kind === 'bad' ? 'cursed' : 'buffGain', tx: hero.tx, ty: hero.ty });
    this.w10Log(`調合台の薬を飲んだ：${text}`);
    this.eventAdvance('witchPotion');
    return kind;
  },

  // ---- 技が当たったあと（gimmickAfterHit から）：秘伝の点穴・押収 ----
  eventsAfterHit(pl) {
    const e = pl?.e;
    if (!e || pl.blocked) return;
    const A = this.B.awaken;
    const turn = this.exp.turnCount;
    if (this.awakenOf(e, 'chinaScroll')) {
      const kinds = ['attack', 'move', 'item'];
      const kind = kinds[Math.floor(Math.random() * kinds.length)];
      this.pointSeal = { kind, until: turn + A.chinaSealTurns, owner: e.id };
      this.handleEvents(this.conditions.addStatus('pointSealed', A.chinaSealTurns), e, null);
      this.w10Callout?.(`秘伝の点穴：${A.chinaSealTurns} ターン、「${{ attack: '攻撃', move: '移動', item: 'アイテム' }[kind]}」ができない`, this.theme(e).main, 100, 0.3);
    }
    if (this.awakenOf(e, 'fence_amaamaOtete')) {
      const run = this.save.currentRun;
      const gold = Math.min(run.gold ?? 0, Math.max(1, Math.round((run.gold ?? 0) * A.oteteGoldRate)));
      if (gold > 0) {
        run.gold -= gold;
        this.p.tributes[e.speciesId] = (this.p.tributes[e.speciesId] ?? 0) + gold;
        this.w10Callout?.(`七つの海の手癖：-${gold}G`, '#ffd36b', 96, 0.3);
        this.emit('se', { id: 'coinTribute', tx: e.tx, ty: e.ty, gain: 0.6 });
      }
    }
    if (this.awakenOf(e, 'witchPotion') && Math.random() < A.witchCharm) {
      this.handleEvents(this.conditions.addStatus('charmed', A.witchCharmTurns), e, null);
      this.w10Callout?.('惚れ薬の香り……魅了された', this.theme(e).main, 100, 0.3);
    }
    if (this.awakenOf(e, 'policeCheck') && Math.random() < A.policeSeize) {
      const run = this.save.currentRun;
      const idx = (run.relics ?? []).findIndex((r) => !RELICS[r.id]?.cursed);
      if (idx >= 0) {
        const r = run.relics.splice(idx, 1)[0];
        run.fencedGear ??= [];
        run.fencedGear.push({ kind: 'relic', id: r.id, item: null, raceId: e.speciesId });
        this.w10Callout?.(`「${RELICS[r.id].name}」を押収された……（行商ちゃんの買い戻しへ）`, '#6fa8ff', 100, 0.3);
        this.w10Log(`${e.name}に「${RELICS[r.id].name}」を押収された`);
      }
    }
  },

  // ---- 敵が叩かれた（onEnemyDamaged から）：写し身を叩いてしまった ----
  eventsEnemyHit(u) {
    if (!u || u.hp <= 0) return;
    const mark = this.hazards().find((h) => h.kind === 'mark' && h.label === '入れ替わりの跡' && h.x === u.tx && h.y === u.ty && h.owner !== u.id && !h.fooled);
    if (!mark || this.twinOf?.(u)?.id !== mark.owner) return;
    mark.fooled = true;
    this.fx({ type: 'callout', x: this.body(u).x, y: this.head(u).y - 40, text: 'ざんねん、こっちは写し身♡', color: this.theme(u).main, size: 18, life: 1.6 });
    this.eventAdvance('mirrorTwins');
  },

  /** 味見の印が最大になった（w10AddTaste から。1 つの階で 1 回） */
  eventsTasteFull() {
    const f = this.exp.eventFloor ?? (this.exp.eventFloor = {});
    if (f.tasteDone) return;
    f.tasteDone = true;
    this.eventAdvance('tasteTwins');
  },

  // ---- 選択肢（見逃す・とどめをさす など）----
  /**
   * イベントの選択肢を出す。画面（main.js の eventChoice）が無いとき（確かめ・自動プレイ）は、defaultId をすぐ選ぶ
   * spec = { id, title, text, options: [{ id, label, desc }], defaultId, ctx }
   */
  requestEventChoice(spec) {
    if (this.pendingEventChoice) return false;   // 一度にひとつ（呼んだ側で、ふつうに続ける）
    this.pendingEventChoice = spec;
    if (!this.handlers.get('eventChoice')?.size) return this.resolveEventChoice(spec.defaultId);
    this.emit('eventChoice', spec);
    return null;
  },

  resolveEventChoice(optionId) {
    const spec = this.pendingEventChoice;
    if (!spec) return null;
    this.pendingEventChoice = null;
    const pick = spec.options.some((o) => o.id === optionId) ? optionId : spec.defaultId;
    if (spec.id === 'apprenticeSpare') this.apprenticeSpareResolve(spec.ctx, pick);
    else if (spec.id === 'confession') this.eventConfession(spec.ctx, pick);
    else if (spec.id === 'witchPotion') this.eventPotion(spec.ctx, pick);
    this.emit('persist');
    return pick;
  },

  /** 見習いサキュバスの HP が 0 になった（killEnemy の始め）：見逃すか、とどめをさすか。選択肢を出したら true（まだ倒さない） */
  eventSpareCheck(e) {
    if (e?.speciesId !== 'bedroomDevil' || e.spareAsked || this.defeated || this.exp.arena || this.save.sandboxBackup) return false;
    if (this.eventState('apprenticeDebut').done || this.pendingEventChoice || this.eventsOff()) return false;
    e.spareAsked = true;
    e.hp = 1;
    e.stunTurns = Math.max(e.stunTurns ?? 0, 99);   // 選び終わるまで、へたりこんでいる
    e.intent = null;
    e.pendingSkill = null;
    const b = this.body(e);
    this.fx({ type: 'callout', x: b.x, y: this.head(e).y - 40, text: 'へたっ……', color: this.theme(e).main, size: 20, life: 1.6 });
    this.speak(e, 'う、うぅ……ま、待って……！ まだ、見習いなの……');
    this.eventSeen('apprenticeDebut');
    const st = this.eventState('apprenticeDebut');
    this.requestEventChoice({
      id: 'apprenticeSpare',
      title: '見習いサキュバスの初仕事',
      text: `へたりこんだ見習いサキュバスが、涙目でこちらを見上げている……（イベント ${st.n} / ${EVENTS.apprenticeDebut.goal}）`,
      options: [
        { id: 'spare', label: '見逃す', desc: `経験値は手に入らない。イベントが進み、自信がつく（${EVENTS.apprenticeDebut.goal} 回で「${AWAKENINGS.apprenticeDebut.name}」に目覚める）` },
        { id: 'finish', label: 'とどめをさす', desc: 'ふつうに倒す（経験値が手に入る）' }
      ],
      defaultId: 'finish',
      ctx: { unitId: e.id }
    });
    return true;
  },

  apprenticeSpareResolve(ctx, pick) {
    const e = this.exp.units.find((u) => u.id === ctx.unitId && u.kind === 'enemy');
    if (!e) return;
    if (pick === 'finish') {
      e.stunTurns = 0;
      e.hp = 0;
      this.killEnemy(e, 0);
      return;
    }
    const b = this.body(e);
    this.fx({ type: 'burst', x: b.x, y: b.y - 20, shapes: ['heart', 'heartLine', 'dot'], colors: [this.theme(e).main, '#ffffff'], count: 18, speed: [40, 140], size: [4, 8], life: 0.8 });
    this.fx({ type: 'poof', delay: 0.5, x: b.x, y: b.y });
    this.speak(e, 'あ、ありがと……！ つ、次は……ちゃんと吸ってあげるんだから……！');
    this.later?.(0.6, () => { if (this.exp.units.includes(e)) this.exp.removeUnit(e); this.exp.refresh?.(); });
    this.w10Log('見習いサキュバスを見逃した。……ふらふらと、どこかへ飛んでいった');
    apprenticeGain(this, null, this.B.events.apprenticeGain);
    this.eventAdvance('apprenticeDebut');
  },

  // ---- 行商ちゃん？（化け狐）：格安の品。買うと、呪いの装飾品をつかまされる ----
  fakeMerchantOffers(npc) {
    if (!npc.fakeOffers) {
      const ids = Object.keys(RELICS).filter((id) => !RELICS[id].cursed).sort(() => Math.random() - 0.5).slice(0, this.B.events.fakeMerchant.offers);
      npc.fakeOffers = ids.map((id) => ({ id, name: RELICS[id].name, desc: RELICS[id].desc, icon: RELICS[id].icon ?? '◇', price: this.B.events.fakeMerchant.price }));
    }
    return npc.fakeOffers;
  },

  fakeMerchantBuy(npc, index) {
    const offer = this.fakeMerchantOffers(npc)[index];
    if (!offer) return { ok: false, message: 'もう無い' };
    const run = this.save.currentRun;
    if ((run.gold ?? 0) < offer.price) return { ok: false, message: 'お金が足りない' };
    run.gold -= offer.price;
    const cursed = Object.keys(RELICS).filter((id) => RELICS[id].cursed);
    const id = cursed[Math.floor(Math.random() * cursed.length)];
    const got = this.eco.gainRelic({ id, known: true });
    // 正体を現す
    const x = npc.tx;
    const y = npc.ty;
    this.exp.removeUnit(npc);
    const fox = this.eventSpawnNear('foxMiko', x, y);
    if (fox) this.speak(fox, 'まいどあり♪ ……ふふ、狐に化かされるのは、気持ちよかろう？');
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.fx({ type: 'wash', color: '#ffb3c8', alpha: 0.35, mode: 'full', life: 1.0, inSec: 0.2 });
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 100, text: `化かされた……！「${offer.name}」は「${RELICS[id].name}」だった`, color: '#ff8fb0', size: 20, life: 2.4 });
    this.emit('se', { id: 'cursed' });
    this.w10Log(`行商ちゃんは、狐の巫女さまの化けた姿だった。${got.message}`);
    this.eventAdvance('fakeMerchant');
    this.exp.refresh?.();
    this.emit('persist');
    return { ok: true, fox: true, message: got.message };
  },

  // ---- 拘束された（startBound から）：採用面接の階で、メイドに捕まった ----
  eventsOnBound(e) {
    const f = this.exp.eventFloor;
    if (!f?.interview || f.interviewCaught || !ENEMIES_BY_ID[e?.speciesId]?.maid) return;
    f.interviewCaught = true;
    const boss = this.exp.units.find((u) => u.interviewer && u.hp > 0);
    if (boss) this.later?.(0.6, () => { if (this.exp.units.includes(boss)) this.speak(boss, 'はい、合格です。……素直な方は、好きですよ'); });
    this.eventAdvance('maidInterview');
  },

  // ---- 主人公のターンの終わり（gimmickTurn から）：見かけた子を覚えておく ----
  eventsTurn() {
    const map = this.exp.map;
    for (const u of this.exp.units ?? []) {
      if (u.kind !== 'enemy' || u.hp <= 0 || u.everSeen || !map?.isVisible?.(u.tx, u.ty)) continue;
      u.everSeen = true;
      if (SEEN_BY[u.speciesId]) this.eventSeen(SEEN_BY[u.speciesId]);
    }
    this.eventsWhisperTurn();
    this.eventsServiceTurn();
  },

  /** 内緒話：双子に左右から挟まれたまま、whisperTurns ターン（1 つの階で 1 回） */
  eventsWhisperTurn() {
    const f = this.exp.eventFloor ?? (this.exp.eventFloor = {});
    if (f.whisperDone) return;
    const twin = (this.exp.units ?? []).find((u) => u.kind === 'enemy' && u.hp > 0 && u.speciesId === 'whisperTwins' && this.stereoReady?.(u));
    f.whisperTurns = twin ? (f.whisperTurns ?? 0) + 1 : 0;
    if (twin && f.whisperTurns >= this.B.events.whisperTurns) {
      f.whisperDone = true;
      this.eventAdvance('whisperSecret');
    }
  },

  /** ダブルご奉仕：二人同時に拘束された（1 つの階で 1 回）。ご奉仕の連携：相方が拘束している間、もう一人が急かされる */
  eventsServiceTurn() {
    const binders = (this.bound?.binders ?? []).map((b) => b.unit?.speciesId);
    const f = this.exp.eventFloor ?? (this.exp.eventFloor = {});
    if (!f.serviceDone && MAID_PAIR.every((id) => binders.includes(id))) {
      f.serviceDone = true;
      this.eventAdvance('doubleService');
    }
    if (!this.awakened('doubleService') || !binders.some((id) => MAID_PAIR.includes(id))) return;
    const turn = this.exp.turnCount;
    for (const u of this.exp.units ?? []) {
      if (u.kind !== 'enemy' || u.hp <= 0 || !MAID_PAIR.includes(u.speciesId) || this.bound.binders.some((b) => b.unit === u)) continue;
      u.rushUntil = turn + 2;   // 1 歩よけいに詰める（combatWave10 の w10Act）・技 ×rushMul（w10PowerMul）
      u.rushMul = this.B.awaken.maidMul;
      u.lured = true;
    }
  },

  // ---- 階を降りる（exploration.startFloor の始め）：見逃した子 ----
  eventsFloorLeave(units) {
    if (this.save.sandboxBackup) return;
    const alive = (units ?? []).filter((u) => u.kind === 'enemy' && u.hp > 0 && u.everSeen);
    if (alive.some((u) => u.speciesId === 'whimCat' && !u.hitByHero)) this.eventAdvance('catAttach');
  }
};

