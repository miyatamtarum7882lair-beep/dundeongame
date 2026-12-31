// File: src/battle/combatSkills.js
// Combat のメソッド群：スキル（押して使う技能。data/runSkills.js の active）。
//   ・消費魔力は balance.runSkills.active。支払いは combatMana.js
//   ・heroSkill(id)：使えなかったら理由の文字列、使えたら null（ターンは exploration が進める）
import { RUN_SKILLS_BY_ID, SKILL_POSE, activeSkillIds, skillParams } from '../data/runSkills.js';
import { manaCostMul } from './heroBonus.js';
import { chebyshev } from '../dungeon/gridMath.js';
import { attackTag } from './combatShared.js';
import { damageTakenMul } from './combatElite.js';
import { treeFlag } from './skillTree.js';
import { pamperHealMul } from './girls/stage3/pamperOnee.js';
import { TILE } from '../dungeon/tiles.js';
import { pickLine } from '../core/util.js';
import { isCopy } from './unitQuery.js';

// 専用の音があるスキル（SE の ID は hs_<ID>。data/seTable.js）。武器の攻撃技は、振る音・矢の音をそれぞれの技が鳴らす
const HERO_SKILL_SE = new Set(['vault', 'backstep', 'sprint', 'swap', 'stealth', 'blink', 'heal', 'coolSplash', 'mikiri', 'steadfast', 'barrier', 'flash', 'seal', 'thunder', 'seiken', 'hakkei']);

export const skillMethods = {
  /** 覚えているスキル（左上の枠の順） */
  skillSlotIds() {
    return activeSkillIds(this.save.currentRun, this.B.runSkills.maxActive);
  },

  hasSkill(id) {
    return this.skillSlotIds().includes(id);
  },

  /** スキルのレベル（覚えていなければ 1） */
  skillLevel(id) {
    return Math.max(1, this.save.currentRun.runSkills?.[id] ?? 1);
  },

  /** いまのレベルでのスキルの数値（balance.runSkills.active ＋ levels） */
  skillA(id) {
    return skillParams(this.B, id, this.skillLevel(id), manaCostMul(this.save, this.B, id, this.exp?.turnCount ?? 0), this.hs.maxMana);
  },

  /** 主人公のターンの終わり（magicTick から）：静かな呼吸・封印の残り */
  skillTurnEnd() {
    const run = this.save.currentRun;
    // 写し取りは敵から受ける制限。魔力が戻っても、残りターンまでは使えない。
    for (const id of Object.keys(run.skillCopied ?? {})) {
      if (--run.skillCopied[id] <= 0) delete run.skillCopied[id];
    }
    const breath = (run.runSkills?.calmBreath ?? 0) * this.B.runSkills.values.calmBreath;
    if (breath > 0 && !this.bound && !this.defeated) {
      const hs = this.hs;
      hs.mp = Math.min(hs.maxMp, hs.mp + Math.max(1, Math.round(hs.maxMp * breath)));
    }
    for (const u of this.exp.units ?? []) if (u.kind === 'enemy' && u.sealTurns > 0) u.sealTurns -= 1;
    this.heroSealTurnFx();
  },

  /**
   * 封印のあいだ、ターンの終わりごとに（2026-12-21）：主人公の頭の上に、小さな鎖と「封印（あと n）」。解けるターンには「封印が、解けた」と音
   */
  heroSealTurnFx() {
    const s = this.save.currentRun.heroSeal;
    const hero = this.exp?.hero;
    if (!s || s.ended || !hero) return;
    const left = this.heroSealed();   // つぎの行動で、まだ封じられているか（ターンの数は、行動のはじめに進んでいる）   // このターンが終わったあと、残るターン
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const col = '#b49bff';
    if (left > 0) {
      this.fx({ type: 'swirl', x: hb.x, y: hy - 6, shapes: ['chain', 'talisman'], colors: [col, '#e8dcff'], count: 6, r0: 30, r1: 12, turns: 0.6, life: 0.7, size: [5, 8], glow: true });
      this.fx({ type: 'callout', x: hb.x, y: hy - 34, text: `🔒 封印（あと ${left}）`, color: col, size: 13, life: 1.1, rise: 4 });
      return;
    }
    s.ended = true;
    this.fx({ type: 'burst', x: hb.x, y: hb.y - 24, shapes: ['chain', 'star', 'dot'], colors: [col, '#ffffff', '#ffe066'], count: 22, speed: [70, 200], size: [4, 9], life: 0.8, gravity: 120, glow: true });
    this.fx({ type: 'ring', x: hb.x, y: hb.y - 20, r: 80, color: '#ffe066', width: 5, alpha: 0.9, life: 0.5 });
    this.fx({ type: 'callout', x: hb.x, y: hy - 70, text: '🔓 封印が、解けた', color: '#ffe066', size: 22, life: 1.6, wobble: 0.04 });
    this.emit('se', { id: 'sealBreak', gain: 1 });
    this.emit('heroSealHud', { phase: 'off' });
    this.emit('log', 'girlNote', { text: '封印が解けた（スキルが、また使える）' });
  },

  /** 封印の印の的（射程内の、見えている、いちばん近い敵） */
  sealTarget() {
    const A = this.skillA('seal');
    const hero = this.exp.hero;
    let best = null;
    for (const u of this.visibleEnemies()) {
      const d = chebyshev(u.tx, u.ty, hero.tx, hero.ty);
      if (d <= A.range && (!best || d < best.d)) best = { u, d };
    }
    return best?.u ?? null;
  },

  // ---- 的 ----
  enemiesAround(range = 1, { visible = false } = {}) {
    const hero = this.exp.hero;
    return this.exp.units.filter((u) => u.kind === 'enemy' && u.hp > 0
      && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= range
      && (!visible || this.exp.map.isVisible(u.tx, u.ty)));
  },

  visibleEnemies() {
    return this.exp.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && this.exp.map.isVisible(u.tx, u.ty));
  },

  /** 瞬間移動の行き先（離れていて、近くに敵がいない床） */
  blinkCell() {
    const A = this.skillA('blink');
    const exp = this.exp;
    const w = exp.map.w;
    const enemies = exp.units.filter((u) => u.kind === 'enemy');
    const cells = [];
    let far = null;
    for (let y = 0; y < exp.map.h; y++) {
      for (let x = 0; x < w; x++) {
        const d = exp.heroDist?.[y * w + x] ?? -1;
        if (d < 0 || exp.map.tileAt(x, y) !== TILE.FLOOR || exp.unitAt(x, y)) continue;
        if (enemies.some((e) => chebyshev(e.tx, e.ty, x, y) <= A.safeRange)) continue;
        if (d >= A.minDist) cells.push({ x, y });
        if (!far || d > far.d) far = { x, y, d };
      }
    }
    if (cells.length) return cells[Math.floor(Math.random() * cells.length)];
    return far && far.d >= 3 ? far : null;
  },

  /** スキルを使えないなら、その理由（使えるなら null） */
  /**
   * スキルの封印（2026-11-23。お尻お姉さんの「おしりでふういん♡」）：turns ターンのあいだ、スキルが使えない。items：アイテムも
   *   save.currentRun.heroSeal = { until（このターンまで）, items, by, label, color }
   */
  sealHero({ turns, items = false, by = null, label = '封印', color = '#7755ff' }) {
    const now = this.exp?.turnCount ?? 0;
    const cur = this.save.currentRun.heroSeal;
    const until = Math.max(cur && cur.until >= now ? cur.until : -1, now + turns - 1);   // このターンから turns ターン
    this.save.currentRun.heroSeal = { until, items: Boolean(items || (cur && cur.until >= now && cur.items)), by: by?.name ?? null, label, color };
    this.sealFx?.({ turns, items: this.save.currentRun.heroSeal.items, color: '#b49bff' });   // 封印の演出と音（2026-12-01。combatSkillKind.js）
    this.emit('persist');
  },

  /** 封印されているか（items：アイテムの封印か）。残りのターン数（0 なら、されていない） */
  heroSealed({ items = false } = {}) {
    const s = this.save.currentRun.heroSeal;
    const now = this.exp?.turnCount ?? 0;
    if (!s || s.until < now) return 0;
    if (items && !s.items) return 0;
    return s.until - now + 1;
  },

  skillBlocked(id) {
    const s = RUN_SKILLS_BY_ID[id];
    if (!s?.active || !this.hasSkill(id)) return s ? `まだ「${s.name}」は使えない（階を進むか敵を倒して選ぶ）` : '使えない';
    if (this.bound || this.defeated) return '今は使えない';
    const sealed = this.heroSealed();
    if (sealed) return `${this.save.currentRun.heroSeal.label}で、スキルが使えない（あと ${sealed} ターン）`;
    const taken = this.save.currentRun.skillTaken?.[id];
    if (taken) return `「${s.name}」は、補習で${taken.name}に取り上げられている（倒すと戻る）`;
    const copied = this.save.currentRun.skillCopied?.[id];
    if (copied) return `「${s.name}」は写し取られている（あと ${copied} ターン）`;
    const lack = this.manaBlocked(id);
    if (lack) return lack;
    const ws = this.weaponSkillBlocked(id);   // 武器のスキル（combatWeaponSkills.js）
    if (ws !== undefined) return ws;
    switch (id) {
      case 'flash': return this.enemiesAround(this.skillA('flash').range, { visible: true }).length ? null : '近くに、見えている敵がいない';
      case 'seal': return this.sealTarget() ? null : '届くところに、見えている敵がいない';
      case 'thunder': return this.visibleEnemies().length ? null : '見えている敵がいない';
      case 'heal': return this.hs.mp < this.hs.maxMp ? null : '我慢は満タン';
      case 'pressSelf': return this.pressSelfTarget() ? null : '清楚なシスターが、隣にいない';
      case 'coolSplash': return (this.save.currentRun.expDensity ?? 0) > 0 ? null : '経験値は濃くなっていない';
      case 'blink': return this.blinkCell() ? null : '跳べる場所がない';
      default: return null;
    }
  },

  /**
   * スキルを使う。使えなかったら理由の文字列（ターンは進まない）、使えたら null
   */
  heroSkill(id) {
    const why = this.skillBlocked(id);
    if (why) return why;
    const s = RUN_SKILLS_BY_ID[id];
    const run = this.save.currentRun;
    const mana = this.spendMana(id);
    run.lastSkillTurn = this.exp.turnCount ?? 0;
    const V = this.B.runSkills.values;
    const push = run.runSkills?.lastPush && this.hs.mana <= this.hs.maxMana * V.lastPushAt;
    run.lastHeroSkill = id;   // 写し取り（combatEscalation.js）
    this.actedThisTurn = true;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    this.fx({ type: 'callout', x: hb.x, y: hy - 60, text: `${s.icon} ${s.name}`, color: s.color ?? '#ffe066', size: 26, life: 1.3, wobble: 0.06 });
    this.heroSkillCastFx?.(s, id, hero, hb, hy);   // 使った瞬間の演出（2026-12-13。heroSkillFx.js）
    if (HERO_SKILL_SE.has(id)) this.emit('se', { id: `hs_${id}` });   // スキルごとの音（2026-12-09。core/heroSkillSynth.js）
    this.voiceHeroSweet?.();   // 堕ちているほど、自分の技にも、甘い声が混じる（2026-12-28。battle/skillVoice.js）
    this.skillSeq = 0;   // 2026-12-21：何人にも当たるスキルは、1 人ずつ順番に当たる（skillHit が、当たるたびに間をあける）
    // 武器技も同じ入口を通る。かばった相手への多段は 1 人分、必殺はこの集合を作らない。
    const hits = this.skillTargets = new Set();
    try { this[`skill_${id}`]?.(s, hero, hb, hy); } finally {
      this.skillSeq = null;
      this.skillTargets = null;
    }
    this.finGain('skill', hits.size);
    if (push) for (const u of hits) {
      if (u.hp > 0 && this.exp.units.includes(u)) this.pushEnemy(u, Math.sign(u.tx - hero.tx), Math.sign(u.ty - hero.ty), V.lastPush);
    }
    this.heroSkillPose(id);
    this.emit('log', 'skillUse', { name: s.name, mana });
    this.tetherFire?.('skill');   // 紐付け：技を使うたびに、あの子の声（2026-12-05）
    if (s.weapon) this.techUsed(id);
    this.emit('persist');
    return null;
  },

  /** スキルの姿（2026-12-26。data/runSkills.js の SKILL_POSE）：絵のある動きと、跳ねる動き */
  heroSkillPose(id) {
    const P = SKILL_POSE[id];
    if (!P || this.bound || this.defeated) return;
    const hero = this.exp.hero;
    if (P.hop) this.emit('hop', { unit: hero, height: P.hop, sec: this.B.explore.combatSec });
    if (P.tag === 'attack') this.swingPose();
    else if (P.tag === 'flee') { if (hero.dir.dx) this.emit('anim', { unit: hero, tag: 'flee', sec: this.B.explore.combatSec }); }   // 走る絵は、横向きだけ。上下は、歩きの足
    else if (P.tag) this.emit('anim', { unit: hero, tag: P.tag, sec: P.sec ?? 0 });
  },

  /** 主人公が、向いているほう（dx, dy を渡せば、そのほう）へ、手を振る。前は、どこを向いていても横の絵だった（2026-12-26） */
  swingPose(dx = this.exp.hero.dir.dx, dy = this.exp.hero.dir.dy, out = this.swingTimes().out) {
    this.emit('anim', { unit: this.exp.hero, tag: attackTag(dx, dy), swing: out });
  },

  /**
   * 武器技を使った（2026-11-27）：使った回数が levels.useNeed に届くたびに、レベルが 1 上がる（weaponMax まで）
   *   回数は currentRun.techUses[id]（その冒険の合計。技能で上げたレベルとは別に数える）
   */
  techUsed(id) {
    const run = this.save.currentRun;
    const L = this.B.runSkills.levels;
    run.techUses ??= {};
    const n = (run.techUses[id] = (run.techUses[id] ?? 0) + 1);
    if (!L.useNeed?.includes(n) || (run.runSkills?.[id] ?? 0) >= L.weaponMax) return false;
    run.runSkills[id] += 1;
    const s = RUN_SKILLS_BY_ID[id];
    const lv = run.runSkills[id];
    const hero = this.exp.hero;
    if (hero) {
      const hb = this.body(hero);
      this.fx({ type: 'ring', delay: 0.5, x: hb.x, y: hb.y - 10, r: 80, color: s.color ?? '#ffe066', width: 6, alpha: 0.9, life: 0.8 });
      this.fx({ type: 'callout', delay: 0.5, x: hb.x, y: this.head(hero).y - 84, text: `${s.icon} ${s.name} Lv${lv}！（使いこなしてきた）`, color: s.color ?? '#ffe066', size: 24, life: 1.8, wobble: 0.06 });
    }
    this.emit('se', { id: 'hs_levelUp' });
    this.emit('log', 'runSkillGet', { name: s.name, stack: `Lv${lv}` });
    return true;
  },

  /** 武器技：次のレベルまで、あと何回使うか（もう上がらなければ null） */
  techUsesLeft(id) {
    const run = this.save.currentRun;
    const L = this.B.runSkills.levels;
    if (!RUN_SKILLS_BY_ID[id]?.weapon || (run.runSkills?.[id] ?? 0) >= L.weaponMax) return null;
    const n = run.techUses?.[id] ?? 0;
    const next = (L.useNeed ?? []).find((x) => x > n);
    return next == null ? null : next - n;
  },

  // 敵にダメージ（スキル）。倒したら killEnemy
  skillHit(u, dmg, delay = 0.25, color = '#ffe066') {
    u = this.coverFor(u);   // かばう
    let chain = 0;
    if (this.skillSeq != null) {   // 順番に当たる（2026-12-21）：2 人目からは、seqGap 秒ずつ遅れて当たる
      const H = this.B.hitStop ?? {};
      const n = this.skillSeq++;
      delay += Math.min(H.seqMax ?? 0.9, n * (H.seqGap ?? 0.12));
      chain = n;
    }
    const countered = this.checkCounter(u);   // 見せつけ返し：隣の子を技で叩こうとしても、手が止まる（離れていれば来ない）
    dmg *= damageTakenMul(this, u) * this.charmBurnMul(u) * (countered ? this.B.counter.damageMul : 1) * this.lagoonSoft(u);   // エリート・鉄壁・守護・目に焼き付いた子など
    dmg = Math.max(1, Math.round(dmg));
    if (chain > 0) this.emit('se', { id: 'hitChain', tx: u.tx, ty: u.ty, delay, params: { n: chain, w: this.hitWeight(u, dmg) } });
    const was = u.hp;
    u.hp = Math.max(0, u.hp - dmg);
    if (was > u.hp && !isCopy(u)) this.skillTargets?.add(u);
    this.onEnemyDamaged(u, dmg);   // 溜め・呼ぶ・おめかしは、崩れる
    this.bonds?.interrupt?.(u);
    const b = this.body(u);
    this.fx({ type: 'burst', delay, x: b.x, y: b.y - 20, shapes: ['star', 'dot'], colors: [color, '#ffffff'], count: 12, speed: [70, 180], size: [3, 7], life: 0.55 });
    this.fx({ type: 'damage', delay: delay + 0.02, x: b.x, y: this.head(u).y - 10, text: String(dmg), style: 'enemy' });
    this.skillHitFx?.(u, dmg, delay, color);   // 当たりの演出を強く（2026-12-13。heroSkillFx.js）
    const w = this.hitWeight(u, dmg);
    this.hitStopAt(delay, u.hp <= 0 ? 'skillKill' : 'skill', this.skillSeq > 1 ? Math.min(1, w) : w);
    this.hitSquashAt(u, delay, w, { big: u.hp <= 0 });
    if (u.hp > 0) this.emit('anim', { unit: u, tag: 'hit', delay });
    else this.killEnemy(u, delay + 0.1, was);
    if (countered && u.hp > 0) this.counterShowOff(u, delay + 0.1);
  },

  /** ヒットストップ（2026-12-13）：delay 秒後（演出の当たる瞬間）に、kind の長さだけ時間を止める（src/app が clock.hitStop へ） */
  //   scale（2026-12-23）：与えたダメージの重さ（hitWeight）
  hitStopAt(delay, kind = 'normal', scale = 1) {
    const H = this.B.hitStop;
    if (!H?.enabled || this.finSilent) return;
    const sec = (H[kind] ?? H.normal ?? 0) * scale;
    if (sec > 0) this.emit('hitStop', { delay: Math.max(0, delay), sec, kind });
  },

  /** 一撃の重さ（2026-12-23）：相手の最大 HP の何割を削ったかで、byDmg.min〜max */
  hitWeight(u, dmg) {
    const D = this.B.hitStop?.byDmg;
    if (!D) return 1;
    const k = Math.min(1, Math.max(0, dmg / Math.max(1, u.maxHp || dmg)) / D.full);
    return D.min + (D.max - D.min) * k;
  },

  /** 当たった子の体が、つぶれて伸びる（2026-12-23）。src/app が、その子の絵（ui/spriteActor.js）へ */
  hitSquashAt(u, delay, weight = 1, { big = false, splash = false } = {}) {
    const Q = this.B.hitSquash;
    if (!Q || this.finSilent) return;
    const power = Math.min(Q.max, (Q.amount * weight + (big ? Q.big : 0)) * (splash ? Q.splash : 1));
    this.emit('hitSquash', { unit: u, delay: Math.max(0, delay), power });
  },

  // 敵をひるませる（動けない）
  skillStun(u, turns, delay = 0.2, label = 'ひるんだ') {
    this.kitBreak(u);   // 看板の構え・着がえは、止まる（2026-12-30。combatLagoon.js）
    u.stunTurns = Math.max(u.stunTurns ?? 0, turns);
    const b = this.body(u);
    this.fx({ type: 'damage', delay, x: b.x, y: this.head(u).y - 24, text: label, style: 'heal' });
  },

  heroMpGain(n) {
    const hs = this.hs;
    n *= pamperHealMul(this);   // ひとりじめのお姉さん：依存が高いほど、ほかの回復は効きにくい
    n = Math.min(hs.maxMp - hs.mp, Math.max(0, Math.round(n)));
    hs.mp += n;
    const hero = this.exp.hero;
    this.fx({ type: 'damage', delay: 0.2, x: this.body(hero).x, y: this.head(hero).y - 18, text: `我慢 +${n}`, style: 'heal' });
    return n;
  },

  // ---- それぞれのスキル（汎用。動きのスキルは combatWeaponSkills.js） ----
  /** 押し付け自慰（負けの証）の相手：隣の清楚なシスター（ウェブ「押し付けの癖」なら 2 マス） */
  pressSelfTarget() {
    const hero = this.exp.hero;
    const far = treeFlag(this.p, 'hypnoSister', 'hyp.t5', this.B) ? 2 : 1;
    return this.exp.units.find((u) => u.kind === 'enemy' && u.speciesId === 'hypnoSister' && u.hp > 0
      && Math.max(Math.abs(u.tx - hero.tx), Math.abs(u.ty - hero.ty)) <= far) ?? null;
  },

  /** 押し付け自慰：自分から胸を押し付けて、経験値を出してしまう。彼女が汚れて（強くなって）、主人公には何も良いことがない */
  skill_pressSelf(s, hero, hb, hy) {
    const e = this.pressSelfTarget();
    if (!e) return;
    const A = this.skillA('pressSelf');
    this.drainAttr = 'bust';
    const res = this.drainHeroExp(A.expRate);
    this.drainAttr = null;
    if (res.units > 0) this.gainDrainExperience(e, res.units);
    e.girlBoost = (e.girlBoost ?? 1) * (1 + A.boost);
    const th = this.theme(e);
    this.fx({ type: 'flow', from: { x: hb.x, y: hb.y - 20 }, to: this.head(e), shapes: ['heart', 'dot'], colors: [th.main, '#ffffff'], count: 18, size: [4, 8], life: 0.6, glow: true });
    if (res.lost > 0) this.fx({ type: 'damage', delay: 0.2, x: hb.x, y: hy - 26, text: `EXP -${res.lost}`, style: 'exp', drain: e.id });
    this.fx({ type: 'callout', delay: 0.3, x: hb.x, y: hy - 90, text: '自分から、押し付けて……出してしまった', color: th.main, size: 20, life: 1.6 });
    this.speak(e, pickLine(['あら……また、自分から？', 'ふふ、わたしの胸が、汚れてしまいました♡', 'わたしは、何もしていませんよ？', '押しつけてきたのは、あなたのほうですからね', 'こんなことに、技を使ってしまうなんて……いけない人', '止めはしませんよ。お好きなだけ、どうぞ']));
    this.emit('log', 'girlNote', { text: `押し付け自慰：自分から${e.name}に押し付けて、経験値を出してしまった（${e.name}が少し強くなった）` });
  },

  skill_heal(s, hero, hb) {
    const A = this.skillA('heal');
    this.fx({ type: 'sparkle', x: hb.x, y: hb.y });
    this.fx({ type: 'ring', x: hb.x, y: hb.y - 10, r: 56, color: s.color, width: 4, alpha: 0.8, life: 0.6 });
    this.heroMpGain(this.hs.maxMp * A.mpRate);
  },

  skill_coolSplash(s, hero, hb) {
    const A = this.skillA('coolSplash');
    const run = this.save.currentRun;
    run.expDensity = Math.floor((run.expDensity ?? 0) * A.densityMul);
    this.fx({ type: 'burst', x: hb.x, y: this.head(hero).y, shapes: ['dot'], colors: ['#7fd0ff', '#ffffff'], count: 20, speed: [60, 160], size: [3, 6], life: 0.7 });
  },

  skill_flash(s, hero, hb) {
    const A = this.skillA('flash');
    this.fx({ type: 'ring', x: hb.x, y: hb.y - 20, r: 160, color: s.color, width: 10, alpha: 0.95, life: 0.5 });
    this.fx({ type: 'burst', x: hb.x, y: hb.y - 30, shapes: ['star'], colors: ['#ffffff', '#fff6a8'], count: 24, speed: [120, 280], size: [4, 8], life: 0.6 });
    for (const u of this.enemiesAround(A.range, { visible: true })) {
      this.bonds?.interrupt?.(u);
      this.skillStun(u, A.stun, 0.25, 'まぶしっ');
    }
  },

  skill_stealth(s, hero, hb) {
    const A = this.skillA('stealth');
    this.buffs.add('stealth', A.turns + 1);
    for (const u of this.exp.units) if (u.kind === 'enemy' && chebyshev(u.tx, u.ty, hero.tx, hero.ty) > 1) u.lured = false;   // 呼び寄せられていた子も、見失う
    this.fx({ type: 'burst', x: hb.x, y: hb.y - 20, shapes: ['dot'], colors: ['#b9a6ff', '#2a1f40'], count: 18, speed: [30, 90], size: [4, 8], life: 0.9 });
  },

  skill_blink(s, hero, hb) {
    const cell = this.blinkCell();
    this.fx({ type: 'burst', x: hb.x, y: hb.y - 20, shapes: ['star', 'dot'], colors: ['#9ff0ff', '#ffffff'], count: 18, speed: [60, 160], size: [3, 7], life: 0.6 });
    hero.tx = cell.x;
    hero.ty = cell.y;
    hero.fromX = cell.x;
    hero.fromY = cell.y;
    this.exp.travel = null;
    const nb = this.body(hero);
    this.fx({ type: 'ring', delay: 0.1, x: nb.x, y: nb.y - 10, r: 60, color: s.color, width: 5, alpha: 0.9, life: 0.5 });
  },

  skill_barrier(s, hero, hb) {
    const A = this.skillA('barrier');
    this.buffs.add('barrier', A.turns + 1, { drainTaken: A.drainMul, def: A.def });
    this.fx({ type: 'ring', x: hb.x, y: hb.y - 10, r: 64, color: s.color, width: 6, alpha: 0.9, life: 0.8 });
    this.fx({ type: 'sparkle', x: hb.x, y: hb.y });
  },

  skill_thunder(s, hero, hb) {
    const A = this.skillA('thunder');
    this.visibleEnemies().forEach((u, i) => {
      const b = this.body(u);
      const d = 0.1 + i * 0.06;
      this.fx({ type: 'flow', delay: d, from: { x: b.x, y: b.y - 200 }, to: { x: b.x, y: b.y - 20 }, shapes: ['star', 'dot'], colors: ['#c9a6ff', '#ffffff'], count: 10, size: [4, 8], life: 0.25, glow: true });
      this.skillHit(u, this.B.enemy.hpBase * A.rate, d + 0.25, s.color);
    });
  },

  skill_mikiri(s, hero, hb) {
    const A = this.skillA('mikiri');
    this.buffs.add('mikiri', A.turns + 1, { evadeAdd: A.evade });
    this.fx({ type: 'ring', x: hb.x, y: hb.y - 10, r: 52, color: s.color, width: 4, alpha: 0.9, life: 0.6 });
    this.fx({ type: 'burst', x: hb.x, y: this.head(hero).y, shapes: ['star', 'dot'], colors: ['#c8f0ff', '#ffffff'], count: 14, speed: [80, 180], size: [3, 6], life: 0.5 });
  },

  skill_seal(s, hero, hb) {
    const A = this.skillA('seal');
    const u = this.sealTarget();
    const tb = this.body(u);
    hero.setDir?.(Math.sign(u.tx - hero.tx), Math.sign(u.ty - hero.ty));
    u.sealTurns = Math.max(u.sealTurns ?? 0, A.turns + 1);   // このターンの終わりに 1 減るぶん
    u.intent = null;
    u.pendingSkill = null;
    this.kitBreak(u);
    this.bonds?.interrupt?.(u);
    this.fx({ type: 'flow', from: { x: hb.x, y: hb.y - 30 }, to: { x: tb.x, y: tb.y - 20 }, shapes: ['star', 'dot'], colors: ['#e0c0ff', '#ffffff'], count: 14, size: [4, 7], life: 0.4, glow: true });
    this.fx({ type: 'ring', delay: 0.35, x: tb.x, y: tb.y - 20, r: 44, color: s.color, width: 6, alpha: 0.95, life: 0.6 });
    this.fx({ type: 'damage', delay: 0.4, x: tb.x, y: this.head(u).y - 24, text: '封印', style: 'heal' });
  },

  skill_steadfast(s, hero, hb) {
    const A = this.skillA('steadfast');
    const st = this.save.currentRun.heroStatus;
    if (st) {
      this.conditions.clearStatuses();
      // 蓄積デバフのゲージも下げる（清めの息をまとめた。2026-11-24）。いまの段より下には下がらない
      const floor = this.conditions?.cfg?.stageFloor ?? 0;
      for (const k of Object.keys(st.gauges ?? {})) st.gauges[k] = Math.max((this.conditions?.stage?.(k) ?? 0) * floor, st.gauges[k] - (A.gaugeDrop ?? 0));
    }
    this.buffs.add('steadfast', A.turns + 1);
    this.fx({ type: 'ring', x: hb.x, y: hb.y - 10, r: 58, color: s.color, width: 7, alpha: 0.9, life: 0.8 });
    this.fx({ type: 'burst', x: hb.x, y: hb.y - 10, shapes: ['dot'], colors: ['#ffd6a0', '#ffffff'], count: 16, speed: [40, 110], size: [4, 7], life: 0.8 });
  }
};

