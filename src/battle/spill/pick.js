// File: src/battle/spill/pick.js
// 床の物を拾う・拾われる：勇者が拾う、女の子が拾いに行く、戻す
import { S, SPILL_LOOK, ALL_STAT_KINDS, ID, flag, isThief } from './common.js';
import { webPickMul, webCfg, webPickReach } from '../skillTree.js';
import { pick } from '../../core/util.js';
import { expNeeded } from '../damage.js';
import { evOutsider, evStepTo } from '../girls/girlEvent.js';
import { chebyshev } from '../../dungeon/gridMath.js';
import { RUN_SKILLS_BY_ID } from '../../data/runSkills.js';
import { heroNodeDef } from '../heroWeb.js';
import { RARE_SKILLS } from '../../data/rareSkills.js';

const STAT_LINES = {
  rp: ['悔しい？ ……その悔しさも、わたしがもらっちゃった♡', '見返してやるって気持ち、こぼれてたよ。拾っといたね', 'やり返す力、ぜんぶ飲んじゃった……次は、どうするの？'],
  mpMax: ['あなたの我慢、ひとくちもらっちゃった♡ ……もう、こらえきれないね', 'こらえる力、ちょっと減っちゃったね。前より早く負けちゃうよ？', '鍛えてきた我慢、こんなにおいしいんだ……ごちそうさま'],
  resist: ['耐える力も、もらっちゃった♡ ……もう、逃げられないね', '耐性、拾っちゃった。これからは、ぜんぶまともに効くよ', 'がんばって身につけたのに……わたしのになっちゃった'],
  guard: ['ここ、もう守れないね♡ ……弱いところ、ぜんぶ覚えちゃった', '守りが、ひとつ消えたね。そこ、次から狙うから', 'ここ、ずっと隠してたんだ……もう丸見えだよ']
};

function scalePts(pts, mul) {
  return Object.fromEntries(Object.entries(pts).map(([k, v]) => [k, v * mul]));
}

export const spillPickMethods = {
  /** 主人公が、こぼれたものの床を踏んだ（sigHeroStepped から）：拾い戻す */
  spillHeroStep(x, y) {
    if (this.defeated) return false;
    // 2026-11-30：拾い戻せるのは、そのマスに乗ったときだけ（「拾い戻しの手」のまわり 1 マスは、なくした）
    const fo = this.fountain?.();
    if (fo && fo.x === x && fo.y === y) return false;   // 泉に落ちた雫は、拾い戻せない（泉が飲む。2026-12-01）
    const list = this.spills().filter((q) => q.x === x && q.y === y && !this.spillLocked(q));
    if (!list.length) return false;
    for (const s of list) this.spillPick(this.exp.hero, s, { hero: true });
    return true;
  },

  /** 拾う：その床に立っている子（となりのマスからは拾わない）。主人公が立っていれば、主人公が拾い戻す。古いこぼれ経験値は、しみこんで消える */
  spillPickTurn() {
    const list = this.spills();
    if (!list.length) return;
    const life = S(this).lifeTurns ?? Infinity;
    const old = list.filter((s) => (s.kind === 'exp' || s.kind === 'npc') && (this.exp.turnCount ?? 0) - (s.born ?? 0) >= life);
    if (old.length) {
      this.exp.spills = list.filter((s) => !old.includes(s));
      this.emit('log', 'girlNote', { text: `こぼれ経験値 ${old.length} つが、床にしみこんで消えた` });
      this.emit('se', { id: 'expSoak', gain: 0.6 + 0.1 * Math.min(4, old.length) });   // 2026-12-11：もう取り戻せない音
      this.exp.refresh?.();
      return this.spillPickTurn();
    }
    for (const s of [...list]) {
      const u = this.exp.unitAt(s.x, s.y);
      if (this.spillLocked(s) && u?.id !== s.lockedBy) continue;   // 太ももの間（2026-12-01。たくし上げのメイド）：持ち主のほかは拾えない
      if (u === this.exp.hero) this.spillPick(u, s, { hero: true });
      else if (u?.kind === 'enemy' && u.hp > 0 && !u.decoyOf) this.spillPick(u, s);
    }
  },

  /** 拾った：女の子なら、その子が育つ（経験値・スキルウェブ）。主人公なら、こぼした分が戻る */
  spillPick(u, s, { hero = false } = {}) {
    const C = S(this);
    const list = this.spills();
    const i = list.indexOf(s);
    if (i < 0) return;
    list.splice(i, 1);
    // 口移し（2026-11-29）：拾った子が、隣の子へ渡す。渡された子が ×mouthPass.mul で育つ
    let passMul = 1;
    if (!hero) {
      const v = this.spillMouthPass(u, s);
      if (v) { u = v; passMul = C.mouthPass?.mul ?? 2; }
      this.bodyOnPick?.(u, s);   // 拾った雫でも、胸・お尻が育つ（2026-12-01。combatBigBody.js）
    }
    // 冒険者からこぼれた水色の雫（2026-11-30。combatSenseShare.js）：主人公なら冒険者に戻し、女の子なら育つ
    if (s.kind === 'npc') {
      this.npcSpillPick?.(u, s, { hero, mul: passMul });
      if (!hero) {
        this.emit('se', { id: 'spillPick', tx: u.tx, ty: u.ty, params: { kind: 'exp' } });
        if (!this.spillGulpQuiet) this.emit('se', { id: 'spillGulp', delay: 0.18, gain: 1.2, params: { size: 2, web: false } });
      }
      this.exp.refresh?.();
      return;
    }
    const L = SPILL_LOOK[s.kind];
    const T = this.B.tile.size;
    const at = this.spot(s.x, s.y);
    const to = this.body(u);
    if (hero) {
      this.spillReturn(s);
      if (s.potion) this.aphroGain(1);   // 媚薬入り：経験値は戻るが、媚薬が溜まる（ウィッチサキュバス）
      this.fx({ type: 'flow', from: at, to: { x: to.x, y: to.y - 20 }, shapes: ['dot', 'star'], colors: [L.color, '#ffffff'], count: 12, size: [3, 7], life: 0.4, glow: true });
      this.fx({ type: 'callout', x: to.x, y: this.head(u).y - 50, text: s.kind === 'exp' ? '拾い戻した' : ALL_STAT_KINDS.includes(s.kind) ? `${s.name.replace(' -', ' +')}（拾い戻した）` : `「${s.name}」を拾い戻した`, color: L.color, size: s.kind === 'exp' ? 16 : 20, life: 1.6 });
      this.emit('se', { id: 'spillRegain', params: { kind: s.kind } });
      this.emit('log', 'girlNote', { text: s.kind === 'exp' ? `こぼれ経験値を拾い戻した（EXP +${s.exp}）` : `こぼれた「${s.name}」を拾い戻した` });
      this.exp.refresh?.();
      return;
    }
    if (s.potion) {   // 媚薬入りを踏んだ子は、しばらく発情して強くなる（ウィッチサキュバス）
      u.aphroHeatUntil = (this.exp.turnCount ?? 0) + 3;
      this.fx({ type: 'callout', x: to.x, y: this.head(u).y - 62, text: '発情♡', color: '#ff5fb0', size: 16, life: 1.2 });
    }
    const self = u.speciesId === ID;
    const hugeMul = s.kind === 'exp' && (s.size ?? 1) >= 4 ? C.hugeMul ?? 1 : 1;   // 特大の雫（2026-11-29）：よく育つ
    const mul = (self ? C.pick.selfMul * (flag(this, 'snack') ? 1.5 : 1) : 1) * (isThief(u) ? C.pick.thiefMul : 1) * passMul * hugeMul * webPickMul(this.p, u.speciesId, this.B);   // ウェブの外周「拾い」
    const th = this.theme(u);
    if (this.bound?.spill) u.spillPickedSec = this.bound.spill.sec;   // こぼれ拘束のセリフ（拾ったばかり）
    // こぼれ拘束のあいだに拾った：拘束している子のしくみ（とろけバニー：とろけの宴で強くなる）
    if (this.bound?.spill) { const by = this.bound.binders.find((b) => b.unit.id === this.bound.spill.by)?.unit; if (by) this.girlHook('spillFeast', by, u, s); }
    if (s.kind === 'exp') {
      this.ledgerExp?.(u, s.exp);   // 奪われたものの台帳：こぼれを拾われた（主人公の EXP の量）
      this.gainDrainExperience(u, s.units * mul, { fromHero: false, shown: Math.round(s.exp * mul) });
      this.treeGain(u, scalePts(C.pick.points, mul), u);
      if (!this.spillGulpQuiet) this.fx({ type: 'callout', x: to.x, y: this.head(u).y - 40, text: isThief(u) ? 'いただき〜♡' : self ? 'こぼれた分、いただき♡' : 'ひろった♡', color: th.main, size: 16, life: 1.2 });   // 倒れたあとの回収では、何粒かに 1 回
      if (self && flag(this, 'snack')) u.hp = Math.min(u.maxHp, u.hp + Math.round(u.maxHp * 0.2));   // 拾い食い（ウェブ）
    } else if (ALL_STAT_KINDS.includes(s.kind)) {
      // 能力を拾われた：なくなる。飲み込んだ子が育つ（量に応じて）
      this.spillForget(s);
      const R = C.stat?.[s.kind] ?? {};
      const shown = s.name.replace(/ -/, ' ');
      this.ledgerItem?.(u, s.name);
      this.gainDrainExperience(u, this.B.rpDrain.expPerLevel * Math.min(R.expMax ?? 4, s.amt / (R.expPer ?? 20)) * mul, { fromHero: false });
      this.treeGain(u, scalePts(C.pick.points, (R.webMul ?? 3) * mul), u);
      this.fx({ type: 'callout', x: to.x, y: this.head(u).y - 50, text: `${shown}を、拾われた……`, color: L.color, size: 20, life: 2.2, wobble: 0.08 });
      this.later(0.4, () => { if (this.exp.units.includes(u)) this.speak(u, pick(STAT_LINES[s.kind])); });
      this.emit('log', 'girlNote', { text: `${u.name}が、こぼれた${shown}を拾った（もう戻らない。${u.name}が育つ）` });
      this.emit('persist');
    } else if (s.kind === 'rare') {
      this.ledgerItem?.(u, `「${s.name}」`);
      this.spillForget(s);   // 拾われた：もう戻らない（ウェブで開き直す）
      this.heroWebLoss([`r:${s.id}`], null, 'taken', u);
      this.spillRareTaken(u, s);
      this.girlSocketTake(u, s);   // 奪った力の枠に宿る（2026-11-29）
    } else {
      this.ledgerItem?.(u, `「${s.name}」`);
      this.spillForget(s);   // 拾われた：もう戻らない
      if (s.kind === 'node') this.heroWebLoss([s.id], null, 'taken', u);
      this.girlSocketTake(u, s);   // 奪った力の枠に宿る（2026-11-29）
      this.gainDrainExperience(u, this.B.rpDrain.expPerLevel * mul, { fromHero: false });
      this.treeGain(u, scalePts(C.pick.webPoints, mul), u);
      this.fx({ type: 'callout', x: to.x, y: this.head(u).y - 50, text: `「${s.name}」を拾われた……`, color: L.color, size: 20, life: 2.2, wobble: 0.08 });
      this.fx({ type: 'wash', color: L.color, alpha: 0.22, mode: 'edge', life: 1.0, inSec: 0.05 });
      this.emit('log', 'girlNote', { text: `${u.name}が、こぼれた${s.kind === 'skill' ? 'スキル' : 'ノード'}「${s.name}」を拾った（もう戻らない。${u.name}のウェブが大きく進む）` });
    }
    this.fx({ type: 'flow', from: at, to: { x: to.x, y: to.y - 20 }, shapes: ['dot', 'heart', 'star'], colors: [L.color, '#ffffff', th.main], count: 12, size: [3, 8], life: 0.45, glow: true });
    this.emit('se', { id: 'spillPick', tx: u.tx, ty: u.ty, params: { kind: s.kind } });
    // 2026-11-28：女の子が飲み込んだ：ゴクッ。雫が大きいほど大きく、深く（主人公の耳もとで聞かせる。場所で小さくしない）
    const big = s.kind !== 'exp' ? 3 : Math.min(4, s.size ?? 1);   // 4：特大（ゴクッ、ゴクッ……ゴクン）
    if (!this.spillGulpQuiet) this.emit('se', { id: 'spillGulp', delay: 0.18, gain: 0.7 + 0.35 * big, params: { size: big, web: s.kind !== 'exp' } });
    if (!this.spillGulpQuiet) this.fx({ type: 'callout', delay: 0.2, x: to.x + 56, y: this.head(u).y + 14, text: big >= 4 ? 'ゴクッ、ゴクッ……ゴクン♡♡' : big >= 3 ? 'ゴクッ……ゴクン♡' : big >= 2 ? 'ゴクッ♡' : 'こくっ', color: th.main, size: 14 + 4 * big, life: 1.0, rise: 12, wobble: 0.06 });
    this.exp.refresh?.();
  },

  /** 主人公のもとへ戻す（拾い戻した） */
  spillReturn(s) {
    if (s.kind === 'exp') { this.heroRegainExp(s.exp); return; }
    this.spillForget(s);
    if (ALL_STAT_KINDS.includes(s.kind)) { this.spillStatGive(s.kind, s.attr, s.amt); this.emit('persist'); return; }
    if (s.kind === 'skill') this.restoreSpilledSkill(s.id);
    else if (s.kind === 'rare') this.restoreSpilledRare(s.id, s.equipped);
    else this.restoreSpilledNode(s.prev);
  },

  /** 戻す予定の一覧から外す */
  spillForget(s) {
    const L = s.kind === 'skill' ? this.save.currentRun.spillPending ?? [] : s.kind === 'node' ? this.p.spillNodePending ?? [] : s.kind === 'rare' ? this.p.spillRarePending ?? [] : ALL_STAT_KINDS.includes(s.kind) ? this.p.spillStatPending ?? [] : [];
    const k = L.findIndex((x) => x.id === s.id);
    if (k >= 0) L.splice(k, 1);
  },

  /** こぼれたレアスキルが戻る（拾い戻した・階を移った）。持っていたものなら、持ち直す */
  restoreSpilledRare(id, equipped = false) {
    const p = this.p;
    p.rareSkills ??= {};
    p.rareSkills[id] = true;
    if (equipped && !p.rareEquip) p.rareEquip = id;
  },

  restoreSpilledSkill(id) {
    const run = this.save.currentRun;
    run.runSkills ??= {};
    run.runSkills[id] = (run.runSkills[id] ?? 0) + 1;
    run.skillSlots ??= [];
    if (!run.skillSlots.includes(id)) run.skillSlots.push(id);
  },

  restoreSpilledNode(prev) {
    const p = this.p;
    for (const [up, lv] of Object.entries(prev ?? {})) {
      const cur = p.baseUpgrades[up] ?? 0;
      if (lv <= cur) continue;
      p.baseUpgrades[up] = lv;
      if (up === 'maxMp') this.hs.maxMp += (lv - cur) * this.B.baseUpgradeValues.maxMp;
    }
  },

  /**
   * 媚薬が溜まる（ウィッチサキュバスの媚薬入りの雫を踏んだ。2026-11-27）：1 つごとに我慢の最大値 -mpMaxCut、
   *   一時状態「媚薬」（吸われやすい）。絶頂が終わる・階を移ると、抜ける（aphroClear）
   */
  aphroGain(n = 1) {
    const P = webCfg(this.p, 'witchSuccubus', this.B)?.potion;   // スキルウェブで変わる（媚薬の重なりの上限 など）
    if (!P) return 0;
    const run = this.save.currentRun;
    const a = (run.aphro ??= { stacks: 0, cut: 0 });
    const max = P.stackMax;
    const add = Math.max(0, Math.min(n, max - a.stacks));
    if (!add) return 0;
    const hs = this.hs;
    const cut = Math.max(1, Math.round((hs.maxMp + a.cut) * P.mpMaxCut * add));
    hs.maxMp = Math.max(1, hs.maxMp - cut);
    hs.mp = Math.min(hs.mp, hs.maxMp);
    a.cut += cut;
    a.stacks += add;
    this.handleEvents(this.conditions.addStatus('aphro', 99), null, null);
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.fx({ type: 'callout', se: ['meterTick', 1, { n: Math.min(12, a.stacks) }], x: hb.x, y: this.head(hero).y - 74, text: `媚薬 ×${a.stacks}（我慢の最大値 -${cut}）`, color: '#ff5fb0', size: 18, life: 1.8, wobble: 0.06 });
    this.fx({ type: 'wash', color: '#ff5fb0', alpha: 0.18, mode: 'edge', life: 1.0, inSec: 0.05 });
    this.emit('log', 'girlNote', { text: `媚薬入りの雫を踏んで、媚薬が溜まった（${a.stacks} つ。我慢の最大値 -${a.cut}・吸われやすい。絶頂が終わるか、階を移ると抜ける）` });
    this.emit('persist');
    return add;
  },

  /** 媚薬が抜ける（絶頂が終わった・階を移った）：下がっていた我慢の最大値が戻る */
  aphroClear() {
    const run = this.save.currentRun;
    const a = run.aphro;
    if (!a?.stacks) return;
    this.hs.maxMp += a.cut;
    run.aphro = null;
    this.conditions.consume?.('aphro');
    this.emit('log', 'girlNote', { text: '媚薬が抜けた（我慢の最大値が戻った）' });
  },

  /** 経験値が戻る（レベルも上がる。上がっても HP は回復しない） */
  heroRegainExp(amount) {
    const { B, hs } = this;
    hs.exp += Math.max(0, Math.round(amount));
    while (hs.level < B.battle.heroLevelMax && hs.exp >= expNeeded(hs.level, B)) {
      hs.exp -= expNeeded(hs.level, B);
      hs.level += 1;
      hs.hpLevel = Math.max(hs.hpLevel ?? hs.level - 1, hs.level - 1);
      if (hs.level > hs.hpLevel) { hs.maxHp += B.battle.levelUp.hp; hs.hpLevel = hs.level; }
      hs.maxMp += B.battle.levelUp.mp;
    }
    this.emit('persist');
  },

  /**
   * 拾いに行く（敵の番）：近くにこぼれがあれば、そちらへ 1 歩。歩いたら true
   *   シーフ系統の子：何より先に、遠くからでも（主人公の隣にいても）。あしうら小悪魔もよく拾いに行く
   */
  spillSeek(e, dist) {
    const list = this.spills();
    if (!list.length || e.decoyOf || evOutsider(this, e)) return false;
    const C = S(this).seek;
    const thief = isThief(e);
    const self = e.speciesId === ID;
    const reach = webPickReach(this.p, e.speciesId, this.B);   // ウェブの外周「拾い」：遠くのこぼれにも気づく（拾いに来やすい）
    const br = this.brainSeek?.(e) ?? { mul: 1, range: 0 };   // その子の AI（2026-12-02。combatBrain.js）：拾い屋・収穫の時間・横取り
    const range = (thief ? C.thief : self ? C.self : flag(this, 'gather') ? C.othersUp : C.others) + reach + br.range;
    const chance = Math.min(0.95, (thief ? C.thiefChance : self ? C.selfChance : flag(this, 'gather') ? C.chanceUp : C.chance) * br.mul);
    if (dist <= 1 && !thief) return false;   // 主人公の隣にいる子は、まず主人公（あしうら小悪魔も。シーフだけは、こぼれが先）
    const t = list.filter((s) => (s.x !== e.tx || s.y !== e.ty) && chebyshev(s.x, s.y, e.tx, e.ty) <= range)   // 足もとの雫は目標にしない（2026-12-04：着いているので動けず、番を空費していた）
      .sort((a, b) => (b.kind !== 'exp' && b.kind !== 'npc') - (a.kind !== 'exp' && a.kind !== 'npc') || chebyshev(a.x, a.y, e.tx, e.ty) - chebyshev(b.x, b.y, e.tx, e.ty))[0];   // スキル・ノードを先に
    if (!t || Math.random() >= chance) return false;
    const moved = evStepTo(this, e, t);
    if (moved) { e.fromX = e.tx; e.fromY = e.ty; this.actedThisTurn = true; this.spillPickTurn(); }
    return moved;
  },

  /**
   * 予告の時点で、雫を拾いに行くか決める（2026-11-30。combatEnemy.planIntents から）。拾いに行くなら、その雫のマス。
   *   前は、敵の番の最初に確率で拾いに行き、予告を消していた → 予告と違う動きになり、こぼれ技の予告も雫拾いにすり替わって、連続でこぼしてこなかった。
   *   いまは予告「こぼれを拾う」として先に見せ、行動はそれに従う。
   *   技・拘束・組み合わせなどを予告している子は、拾いに行かない（シーフ系統だけは拾うのが先。ただし、こぼれ技を予告していれば、こぼしに来る）
   */
  spillSeekPlan(e, dist, intent) {
    const list = this.spills();
    if (!list.length || e.decoyOf || this.bound || evOutsider(this, e)) return null;
    const thief = isThief(e);
    if (intent?.skillId && this.spillSkillOf(e, intent.skillId)) return null;   // こぼれ技を構えている：拾わずに、もう一度こぼしに来る
    const plain = !intent || intent.kind === 'move' || intent.kind === 'idle' || intent.kind === 'attack';
    // 2026-12-02：シーフ系統でも、組み合わせ技・連携・大技・誘い・手口などの予告は、雫拾いで上書きしない（前は上書きして、予告が消えていた）
    const KEEP = ['combo', 'unite', 'ultimate', 'finisher', 'tempt', 'mockRub', 'showOff', 'pincer', 'cover', 'comboPartner', 'carry', 'bell', 'slimeCurse', 'doll', 'shrinkOrb', 'ritual', 'push', 'dive', 'squeeze', 'npcHunt', 'npcDrain'];
    if (!plain && (!thief || KEEP.includes(intent?.kind))) return null;
    const C = S(this).seek;
    const self = e.speciesId === ID;
    const reach = webPickReach(this.p, e.speciesId, this.B);
    const range = (thief ? C.thief : self ? C.self : flag(this, 'gather') ? C.othersUp : C.others) + reach;
    const chance = thief ? C.thiefChance : self ? C.selfChance : flag(this, 'gather') ? C.chanceUp : C.chance;
    if (dist <= 1 && !thief) return null;
    const t = list.filter((s) => (s.x !== e.tx || s.y !== e.ty) && chebyshev(s.x, s.y, e.tx, e.ty) <= range)   // 足もとの雫は目標にしない（2026-12-04：着いているので動けず、番を空費していた）
      .sort((a, b) => (this.spiteDenyKey?.(a) ?? 0) - (this.spiteDenyKey?.(b) ?? 0) || (b.kind !== 'exp' && b.kind !== 'npc') - (a.kind !== 'exp' && a.kind !== 'npc') || chebyshev(a.x, a.y, e.tx, e.ty) - chebyshev(b.x, b.y, e.tx, e.ty))
      .slice(0, 4).find((s) => evStepTo(this, e, s, { dry: true }));   // 2026-12-12：1 歩も寄れない雫（段差の上・ふさがっている）は予告しない（予告して、拾いに行けなかった）
    if (!t || Math.random() >= Math.max(chance, (this.spiteDenyKey?.(t) ?? 1) === 0 ? this.B.spite?.denyChance ?? 0 : 0)) return null;   // 主人公が拾いに来ている雫は、横取りしに行きやすい（2026-11-30）
    return { x: t.x, y: t.y };
  },

  /** 予告「こぼれを拾う」の番：その雫へ 1 歩（無くなっていれば、近いほかの雫へ）。歩いたら true */
  spillPickAct(e, tile) {
    const list = this.spills();
    const t = list.find((s) => s.x === tile.x && s.y === tile.y)
      ?? null;
    const near = list.filter((s) => (s.x !== e.tx || s.y !== e.ty) && chebyshev(s.x, s.y, e.tx, e.ty) <= 3).sort((a, b) => chebyshev(a.x, a.y, e.tx, e.ty) - chebyshev(b.x, b.y, e.tx, e.ty));
    // 2026-12-12：決めた雫へ寄れない（ふさがれた など）なら、寄れるほかの近い雫へ
    const go = (t && evStepTo(this, e, t, { dry: true })) ? t : near.find((s) => evStepTo(this, e, s, { dry: true }));
    if (!go) return false;
    const moved = evStepTo(this, e, go);
    if (moved) { e.fromX = e.tx; e.fromY = e.ty; this.actedThisTurn = true; this.spillPickTurn(); }
    return moved;
  },

  /** シーフ系統は、自分のしくみ（盗んで逃げる など）より先に、こぼれを拾いに行く（exploration の敵の番のはじめ） */
  //   2026-11-30：予告を決めた子（planned）は、予告に従う（予告「こぼれを拾う」は enemyDecide が動かす）
  spillFirst(e, dist) {
    if (e.planned || !isThief(e) || this.bound || !this.spills().length) return false;
    return this.spillSeek(e, dist);
  },

  /** 階を移る（floorStart）：拾われなかったスキル・ノードは戻り、こぼれ経験値は消える */
  spillFloorStart() {
    const left = (this.exp.spills ?? []).filter((s) => s.kind === 'exp').length;
    this.exp.spills = [];
    const run = this.save.currentRun;
    const p = this.p;
    const names = [];
    for (const x of run.spillPending ?? []) { this.restoreSpilledSkill(x.id); names.push(RUN_SKILLS_BY_ID[x.id]?.name ?? x.id); }
    run.spillPending = [];
    for (const x of p.spillNodePending ?? []) { this.restoreSpilledNode(x.prev); names.push(heroNodeDef(x.id)?.name ?? x.id); }
    p.spillNodePending = [];
    for (const x of p.spillRarePending ?? []) { this.restoreSpilledRare(x.id, x.equipped); names.push(RARE_SKILLS[x.id]?.name ?? x.id); }
    p.spillRarePending = [];
    for (const x of p.spillStatPending ?? []) { this.spillStatGive(x.kind, x.attr, x.amt); names.push(this.spillStatName(x.kind, x.attr, x.amt).replace(' -', ' ')); }
    p.spillStatPending = [];
    // 前の作りの残り（拠点の強化の段がひとつ）
    for (const id of p.spillWebPending ?? []) p.baseUpgrades[id] = (p.baseUpgrades[id] ?? 0) + 1;
    p.spillWebPending = [];
    if (names.length) this.emit('log', 'girlNote', { text: `拾われなかったものが、戻ってきた（${names.join('・')}）` });
    if (left) this.emit('log', 'girlNote', { text: `こぼれ経験値 ${left} つは、拾われないまま消えた` });
  }
};
