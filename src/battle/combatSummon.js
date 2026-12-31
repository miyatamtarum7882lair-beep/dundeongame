// File: src/battle/combatSummon.js
// Combat のメソッド群：召喚の子 7 人の出かた（2026-12-12。docs/summon-girls/design.md 2・3 章）。数値は balance.summon（仮）
//   1 吸われた経験値で召喚：この冒険で吸われた経験値が「召喚の器」に溜まる（大きさは、入ったときの経験値の合計の vesselRate。右下の状態一覧。girlMeters の 'summon.vessel'）。
//     満ちると、主人公から 6〜10 マス先に魔法陣が開き、3 ターンの予告のあと、7 人のうちの 1 人が出る。屋敷の「大釜の召喚」もこの 7 人を呼ぶ
//   2 召喚陣の罠：踏むと、見えない所に 1 人（居場所は知られている。combatFloorTraps.js・combatTrapHarvest.js）
//   3 女の子が召喚する：魔女・サキュバスなど、詠唱する子が「召喚の詠唱」を宣言する（3 ターン）。詠唱中に叩くと崩せる。崩せなければ、となりに 1 人
//   4 深い階にたまに出る：各ステージの後半の階（ボスの階は除く）に deepChance で、はじめから遠くにいる
//   2026-12-28：召喚の子が出るのは、冒険のはじめのくじ（runChance）に当たったときだけ（3 回に 1 回くらい。前は、ほぼ毎回出ていた）
//   どれも、1 つの階に 1 人まで・1 回の冒険で maxPerRun 人まで。ボス級（レベル +levelAdd・HP ×hpMul・エリートの能力 traits 個）。
//   倒すと、レアスキル（開いていなければ大きなお金）。器は空になる。階をまたいで追ってこない（exploration.rememberPursuer）
import { SUMMON_IDS, isSummonGirl } from '../data/summonGirls.js';
import { STAGE5_DIALOGUE } from '../data/dialogue/stage5.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { lineageOf } from '../data/lineages.js';
import { chebyshev } from '../dungeon/gridMath.js';
import { expTotal } from './damage.js';
import { webCfg } from './skillTree.js';
import { rareChestCandidates } from './rareSkill.js';
import { pick } from '../core/util.js';

const VESSEL = 'summon.vessel';   // 0〜100（%）
const FULL = 100;
const S = (c) => c.B.summon ?? {};
/** 詠唱する子（魔女・サキュバス・魔導師・聖女など） */
export const isSummonCaster = (id) => !isSummonGirl(id) && !ENEMIES_BY_ID[id]?.npcOnly && (lineageOf(id) === 'succubus' || /witch|Witch|Mage|Saint|Succ/.test(id));

export const summonMethods = {
  summonState() {
    const run = this.save.currentRun;
    run.summon ??= { count: 0, used: [], seenLost: this.runStats?.().expLost ?? 0 };
    run.summon.open ??= Math.random() < (S(this).runChance ?? 1);   // この冒険に、召喚の子が出るか
    return run.summon;
  },

  /** いま階にいる召喚の子 */
  summonAlive() {
    return this.exp.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && u.summonGirl);
  },

  /** 召喚できるか（くじに当たった冒険だけ・1 つの階に 1 人・1 回の冒険で maxPerRun 人まで。練習では出ない） */
  summonCanSpawn() {
    if (!this.exp || this.exp.arena || this.defeated) return false;
    const st = this.summonState();
    if (!st.open || st.count >= (S(this).maxPerRun ?? 3)) return false;
    if (this.summonFloor?.spawned || this.summonAlive().length) return false;
    return true;
  },

  /** 7 人のうちの 1 人（この冒険でまだ出ていない子から） */
  summonPickId() {
    const used = new Set(this.summonState().used);
    const fresh = SUMMON_IDS.filter((id) => !used.has(id));
    return pick(fresh.length ? fresh : SUMMON_IDS);
  },

  /** 主人公から min〜max マスの、空いた床 */
  summonCell(min, max, { hidden = false } = {}) {
    const ex = this.exp;
    const h = ex.hero;
    const map = ex.map;
    const cells = [];
    for (let y = 1; y < map.h - 1; y++) for (let x = 1; x < map.w - 1; x++) {
      const d = chebyshev(x, y, h.tx, h.ty);
      if (d < min || d > max || !ex.walk(x, y) || ex.unitAt(x, y) || !ex.walkableFromHero(x, y)) continue;   // 閉じた牢の中には出さない（2026-12-31）
      if (hidden && map.isVisible?.(x, y)) continue;
      cells.push({ x, y });
    }
    return cells.length ? pick(cells) : null;
  },

  /**
   * 召喚の子を出す（ボス級）。via：vessel・trap・chant・deep・cauldron。aware：はじめから居場所を知っている
   *   fx：出てくる演出（大釜は自分の演出を使うので false）。count：上限に数えるか（尾に呑まれたまま運ばれたときは数えない）
   */
  summonSpawn(x, y, { id = null, via = 'vessel', aware = true, fx = true, count = true } = {}) {
    const C = S(this);
    const ex = this.exp;
    id ??= this.summonPickId();
    if (!ENEMIES_BY_ID[id]) return null;
    // レベル：その階のふつうの子 ＋ ボスと同じ上乗せ
    const girls = ex.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && u.decoyOf == null && !u.summonGirl);
    const base = Math.max(1, ...girls.map((u) => u.level ?? 1));
    const u = ex.spawnEnemy(id, x, y, base + (C.levelAdd ?? 8));
    if (!u) return null;
    u.maxHp = Math.round(u.maxHp * (C.hpMul ?? 3));
    u.hp = u.maxHp;
    u.summonGirl = true;
    u.summoned = true;
    u.summonVia = via;
    if (aware) { u.lured = true; u.noticed = true; }
    for (let i = 0; i < 6 && (u.elite?.traits?.length ?? 0) < (C.traits ?? 3); i++) {
      if (!u.elite) this.makeElite?.(u, null);
      else this.addEliteTrait?.(u);
    }
    if (count) {
      const st = this.summonState();
      st.count += 1;
      st.used.push(id);
      this.summonFloor = { ...(this.summonFloor ?? {}), spawned: true };
    }
    if (fx) this.summonFx(u, via);
    const line = STAGE5_DIALOGUE[id]?.speech;
    if (line) this.later?.(fx ? 1.3 : 0.4, () => { if (ex.units.includes(u)) this.speak(u, Array.isArray(line) ? pick(line) : line); });
    this.emit('log', 'girlNote', { text: via === 'deep' ? 'なにか、とても強い気配がする……' : `${u.name}が、召喚された（ボス級）……` });
    this.emit('persist');
    ex.refresh?.();
    return u;
  },

  /** 召喚の演出：魔法陣がひらき、光の柱の中から現れる */
  summonFx(u, via) {
    const rp = this.spot(u.tx, u.ty);
    const th = this.theme(u);
    const quiet = via === 'deep';
    this.fx({ type: 'glyph', x: rp.x, y: rp.y + 30, style: 'heart', color: th.main, sub: '#ffd36b', r: quiet ? 90 : 130, life: 2.2, spin: 3 });
    if (!quiet) {
      for (let k = 0; k < 3; k++) this.fx({ type: 'ring', delay: 0.2 + 0.15 * k, x: rp.x, y: rp.y + 20, r: 70 + 50 * k, squash: 0.5, color: k % 2 ? '#ffd36b' : th.main, width: 6 - k, alpha: 0.9, life: 1.0 });
      this.fx({ type: 'beam', delay: 0.5, from: { x: rp.x, y: rp.y + 20 }, to: { x: rp.x, y: rp.y - 320 }, color: th.main, width: 40, life: 1.4 });
      this.fx({ type: 'beam', delay: 0.6, from: { x: rp.x, y: rp.y + 20 }, to: { x: rp.x, y: rp.y - 320 }, color: '#ffffff', width: 14, life: 1.2 });
      this.fx({ type: 'burst', delay: 0.7, x: rp.x, y: rp.y - 30, shapes: ['star', 'heart'], colors: ['#ffd36b', th.main, '#ffffff'], count: 40, speed: [100, 280], size: [5, 12], life: 1.2, gravity: 60, glow: true });
      this.fx({ type: 'callout', delay: 0.7, x: rp.x, y: rp.y - 116, text: `${u.name}が、召喚された――！`, color: th.main, size: 28, life: 2.4, wobble: 0.05 });
      this.emit('se', { id: 'ultimateCharge', tx: u.tx, ty: u.ty, gain: 0.9 });
    } else {
      const h = this.exp.hero;
      const hb = this.body(h);
      this.fx({ type: 'callout', delay: 0.4, x: hb.x, y: this.head(h).y - 110, text: 'なにか、とても強い気配がする……', color: th.main, size: 20, life: 2.6 });
      this.emit('se', { id: 'sigMark', gain: 0.7 });
    }
  },

  // ---------- 1 召喚の器 ----------
  /** 器の大きさ（経験値）：冒険に入ったときの経験値の合計の、vesselRate */
  summonVesselNeed() {
    const C = S(this);
    const h = this.save.currentRun.entryHero ?? this.hs;
    const base = (this.summonState().base ??= expTotal(h.level, h.exp, this.B));
    return Math.max(1, (C.vesselRate ?? 0.6) * Math.max(base, expTotal(C.vesselMinLevel ?? 15, 0, this.B)));
  },

  // ---------- 階のはじまり ----------
  summonFloorStart() {
    const run = this.save.currentRun;
    const st = this.summonState();
    st.seenLost = this.runStats?.().expLost ?? st.seenLost;
    this.summonFloor = { spawned: false, circle: null };
    // 薔薇園の花嫁：彼女で果てていなければ、メロメロは階で消える（果てていれば、次の階まで残る）
    if (run.rbKeep) {
      run.rbKeep = false;
      const n = this.meter('roseBride.mero');
      if (n > 0) this.handleEvents?.(this.conditions.addStatus('weakExposed', Math.min(5, Math.ceil(n / 2))), null, null);
    } else if (this.meter('roseBride.mero') > 0) this.setMeter('roseBride.mero', 0);
    // 月夜の狼：前の冒険で撮られた写しが、残っている
    if (this.p.moonWolfPhotos > 0 && !run.mwLoaded) {
      this.setMeter('moonWolf.photo', this.p.moonWolfPhotos);
      this.p.moonWolfPhotos = 0;
      run.mwLoaded = true;
      this.emit('log', 'girlNote', { text: '前の冒険で撮られた写しが、出回っている……（階の子が少し強い）' });
    }
    if (!this.exp || this.exp.arena) return;
    // 尾の口のサキュバス：呑まれたまま、次の階へ運ばれてきた
    if (run.tmCarry) {
      run.tmCarry = false;
      const h = this.exp.hero;
      const c = this.exp.freeNear?.(h.tx, h.ty);
      const u = c && (c.x !== h.tx || c.y !== h.ty) ? this.summonSpawn(c.x, c.y, { id: 'tailMaw', via: 'carry', fx: false, count: false }) : null;
      if (u) this.later?.(1.0, () => { if (this.exp.units.includes(u) && !this.bound) this.startBound(u, 'tmwKiss', true); });
    }
    // 4 深い階にたまに出る：後半の階（ボスの階は除く）
    const last = this.exp.dcfg?.floorsPerDungeon ?? 99;
    const f = run.floor ?? 1;
    if (f > last / 2 && f < last && Math.random() < (S(this).deepChance ?? 0.08) && this.summonCanSpawn()) {
      const c = this.summonCell(10, 99, { hidden: true }) ?? this.summonCell(7, 99);
      if (c) this.summonSpawn(c.x, c.y, { via: 'deep', aware: false });
    }
  },

  // ---------- ターンの終わり ----------
  summonTurn() {
    if (!this.exp || this.exp.arena) return;
    const C = S(this);
    const st = this.summonState();
    // 器：この冒険で吸われた経験値（runStats.expLost）の増えた分
    const lost = this.runStats?.().expLost ?? 0;
    const d = lost - (st.seenLost ?? lost);
    st.seenLost = lost;
    if (d > 0 && st.open && st.count < (C.maxPerRun ?? 3)) {
      if (!st.told) {   // この冒険には、器がある（はじめて吸われたとき、1 回だけ知らせる）
        st.told = true;
        this.emit('log', 'girlNote', { text: '吸われた経験値の一部が、どこかの「召喚の器」へ流れていく……（満ちると、とても強い子が呼ばれる）' });
      }
      // ゲージは 0.01 きざみなので、それより小さい分は、次まで取っておく
      st.rest = (st.rest ?? 0) + FULL * d / this.summonVesselNeed();
      if (st.rest >= 0.01) { this.setMeter(VESSEL, Math.min(FULL, this.meter(VESSEL) + st.rest)); st.rest = 0; }
    }
    const fl = (this.summonFloor ??= { spawned: false, circle: null });
    // 器が満ちた：魔法陣が開く（3 ターンの予告）
    if (!fl.circle && this.meter(VESSEL) >= FULL && this.summonCanSpawn() && !this.bound && !this.solo) {
      const c = this.summonCell(C.circleMin ?? 6, C.circleMax ?? 10);
      if (c) {
        fl.circle = { x: c.x, y: c.y, left: C.circleTurns ?? 3 };
        const h = this.exp.hero;
        this.fx({ type: 'callout', x: this.body(h).x, y: this.head(h).y - 110, text: `召喚の器が満ちた……魔法陣が開く（あと ${fl.circle.left} ターン）`, color: '#ff4fa3', size: 20, life: 2.4 });
        this.emit('se', { id: 'sigMark', tx: c.x, ty: c.y });
        this.emit('log', 'girlNote', { text: '吸われた経験値で、召喚の器が満ちた……どこかで、魔法陣が開いた' });
        this.summonCircleFx(fl.circle);
      }
    } else if (fl.circle) {
      fl.circle.left -= 1;
      if (fl.circle.left > 0) this.summonCircleFx(fl.circle);
      else {
        const c = fl.circle;
        fl.circle = null;
        const at = this.exp.walk(c.x, c.y) && !this.exp.unitAt(c.x, c.y) ? c : this.exp.freeNear?.(c.x, c.y);   // 2026-12-31：蜜室の床が閉じて、水の上に立つことがあった
        if (at && this.summonSpawn(at.x, at.y, { via: 'vessel' })) this.setMeter(VESSEL, 0);
      }
    }
    this.summonChantTurn();
    // 月夜の狼の写し：写しの数だけ、階の子が少し強い（写しが残っていれば、彼女がいなくても）
    const ph = this.meter('moonWolf.photo');
    if (ph > 0) {
      const mul = 1 + (webCfg(this.p, 'moonWolf', this.B)?.kit?.photoBoost ?? 0.02) * ph;
      for (const u of this.exp.units) {
        if (u.kind !== 'enemy' || u.hp <= 0 || u.speciesId === 'moonWolf' || u.decoyOf != null) continue;
        const was = u.mwBoost ?? 1;
        if (Math.abs(was - mul) < 1e-6) continue;
        u.girlBoost = ((u.girlBoost ?? 1) / was) * mul;
        u.mwBoost = mul;
      }
    }
  },

  /** 魔法陣の予告：その場所に光の輪と、あと何ターン */
  summonCircleFx(c) {
    const p = this.spot(c.x, c.y);
    this.fx({ type: 'glyph', x: p.x, y: p.y + 30, style: 'heart', color: '#ff4fa3', sub: '#ffd36b', r: 70, life: 1.6, spin: 2 });
    this.fx({ type: 'callout', x: p.x, y: p.y - 70, text: `召喚の魔法陣：あと ${c.left} ターン`, color: '#ff4fa3', size: 16, life: 1.5 });
  },

  // ---------- 3 女の子が召喚する ----------
  summonChantTurn() {
    const C = S(this);
    const ex = this.exp;
    const h = ex.hero;
    const caster = ex.units.find((u) => u.kind === 'enemy' && u.hp > 0 && u.summonChant);
    if (caster) {
      caster.summonChant.left -= 1;
      const cb = this.body(caster);
      if (caster.summonChant.left > 0) {
        this.fx({ type: 'callout', x: cb.x, y: this.head(caster).y - 60, text: `召喚の詠唱：あと ${caster.summonChant.left} ターン（叩けば崩せる）`, color: '#ff4fa3', size: 16, life: 1.5 });
        this.emit('se', { id: 'sigTick', gain: 0.6 });
        return;
      }
      caster.summonChant = null;
      if (!this.summonCanSpawn()) return;
      const at = ex.freeNear?.(caster.tx, caster.ty);
      if (at && (at.x !== caster.tx || at.y !== caster.ty)) this.summonSpawn(at.x, at.y, { via: 'chant' });
      return;
    }
    if (this.bound || this.solo || !this.summonCanSpawn() || this.summonFloor?.circle) return;
    if (Math.random() >= (C.chantChance ?? 0.03)) return;
    const list = ex.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && u.decoyOf == null && isSummonCaster(u.speciesId) && u.noticed && chebyshev(u.tx, u.ty, h.tx, h.ty) <= (C.chantRange ?? 8));
    if (!list.length) return;
    const e = pick(list);
    e.summonChant = { left: C.chantTurns ?? 3 };
    const eb = this.body(e);
    this.fx({ type: 'glyph', x: eb.x, y: eb.y + 30, style: 'heart', color: '#ff4fa3', sub: '#ffd36b', r: 60, life: 1.8, spin: 2 });
    this.fx({ type: 'callout', x: eb.x, y: this.head(e).y - 70, text: `「召喚の詠唱」――あと ${e.summonChant.left} ターン（叩けば崩せる）`, color: '#ff4fa3', size: 18, life: 2.2 });
    this.speak(e, pick(['来なさい……とびきりの子♡', 'ふふ、もっと強い子を呼んであげる', 'いでよ……♡', 'わたしじゃ物足りない？ ……じゃあ、呼んであげる', '魔法陣、ひらいちゃうね……♡ 止めるなら、いまのうち', '叩かないの？ ……ふふ、もうすぐ来ちゃうよ', 'とっておきの子、呼んじゃお♡']));
    this.emit('se', { id: 'sigDeclare', tx: e.tx, ty: e.ty });
    this.emit('log', 'girlNote', { text: `${e.name}が、召喚の詠唱を始めた（${e.summonChant.left} ターン。叩けば崩せる）` });
  },

  /** 詠唱中の子を叩いた：崩れる（combatIntents.onEnemyDamaged） */
  summonChantBreak(e) {
    if (!e?.summonChant) return false;
    e.summonChant = null;
    const eb = this.body(e);
    this.fx({ type: 'burst', x: eb.x, y: this.head(e).y, shapes: ['star', 'dot'], colors: ['#9fe3ff', '#ffffff'], count: 16, speed: [80, 200], size: [4, 8], life: 0.8 });
    this.fx({ type: 'callout', x: eb.x, y: this.head(e).y - 60, text: '召喚の詠唱を、崩した！', color: '#9fe3ff', size: 20 });
    this.emit('se', { id: 'senseBreak', gain: 0.9 });
    this.emit('log', 'girlNote', { text: `${e.name}の召喚の詠唱を崩した` });
    return true;
  },

  // ---------- 2 召喚陣の罠 ----------
  /** 罠で呼ぶ：召喚の子を出せれば、その子（出せなければ null。罠はいつもの子を呼ぶ） */
  summonByTrap() {
    if (!this.summonCanSpawn()) return null;
    const c = this.exp.hiddenSpawnCell?.(3, 7) ?? this.summonCell(3, 7);
    return c ? this.summonSpawn(c.x, c.y, { via: 'trap', aware: true }) : null;
  },

  // ---------- 倒した ----------
  /** 倒すと、レアスキル（開いていなければ、大きなお金）。器は空になる */
  summonOnKill(e) {
    if (!e?.summonGirl) return;
    const C = S(this);
    const run = this.save.currentRun;
    this.setMeter(VESSEL, 0);
    const h = this.exp.hero;
    const hb = this.body(h);
    this.fx({ type: 'callout', x: hb.x, y: this.head(h).y - 120, text: `${e.name}を、倒した――！`, color: '#ffd36b', size: 26, life: 2.2 });
    const picks = rareChestCandidates(this.p, this.B.rareSkills?.offer ?? 3);
    if (picks.length && this.openRareReward) {
      this.later?.(1.0, () => this.openRareReward());
      this.emit('log', 'girlNote', { text: `${e.name}を倒した……レアスキルを 1 つ選べる` });
      return;
    }
    const g = Math.round((C.goldReward?.base ?? 300) + (C.goldReward?.perFloor ?? 60) * (run.floor ?? 1));
    run.gold = (run.gold ?? 0) + g;
    this.fx({ type: 'callout', delay: 0.4, x: hb.x, y: this.head(h).y - 90, text: `お金 +${g}`, color: '#ffd36b', size: 22, life: 2.0 });
    this.emit('se', { id: 'coinTribute', gain: 1 });
    this.emit('log', 'girlNote', { text: `${e.name}を倒した……お金 +${g}` });
  }
};
