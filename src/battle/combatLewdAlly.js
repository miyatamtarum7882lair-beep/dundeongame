// File: src/battle/combatLewdAlly.js
// Combat のメソッド群：エロ味方（2026-12-10。data/lewdAllies.js・数値は balance.lewdAllies・docs/lewd-allies.md）
//   冒険者のしくみ（kind 'adventurer'・adv.lewdAlly = 子の ID）で、主人公のそばについて歩く。女の子には狙われない（あちら側だから）。
//   戦いでは助けない。連れていくと損しかない：
//     ・そばで誘惑する（胸を当てる・ささやく・敵の子と組む・捕まったら後ろから押さえる）。我慢は削るが、自分では果てさせない（生殺し）
//     ・その子の誘い（選択肢）：メイドのお世話・ギャルの胸・チャイナのマッサージ。受けると我慢が少し戻るかわりに、印が重なる
//       （甘やかされ・敏感・ほぐれ：吸われる量が増える。ほぐれは振りほどきにくく）。メイドは「帰りましょう」で、冒険をあきらめさせる
//     ・ギャルの感度の魔法：勝手に敏感にする（耳が弱い・耳なめの魔法）
//     ・敵の女の子とのこすり合わせ（特別な演出）：その子が大きく強くなる。ステージごとの相性のいい子とは、組み合わせ技も
//   誘惑するたびに、その子のウェブに点が入り、冒険をまたいで育つ（育つほど、拠点が浸食される。data/lewdAllies.js の INVASION）
//   2026-12-11 強化：子ごとのしくみは combatLewdAllyMaid.js（ご奉仕のフルコース・やきもち・帰りましょう）・
//     combatLewdAllyGyaru.js（おっぱいの段・感度の魔法の段・そそのかし）・combatLewdAllyChina.js（マッサージの段・点穴・雑あつかい）
//   2026-12-12：4 人目「恋人ねこちゃん」（combatLewdAllyLover.js：恋人の段・浮気のやきもち・キスマーク・うしろからぎゅー・泥棒猫・デート・仲間への悪い影響）
//   2026-12-11 強化（2）：その子の技（combatLewdAllyTech.js：ご報告・代弁・お茶会／自撮り・ハート目・ゲーム／足払い・気の吸い出し・稽古）・
//     ウェブ 4 本 × 5 段・ウェブが深いと台詞が深くなる（〜Deep）・ステージごとの階の始まりの台詞・登場と歩くときの演出
import { chebyshev } from '../dungeon/gridMath.js';
import {
  LEWD_ALLIES, LEWD_ALLY_IDS, ALLY_AFFINITY, ALLY_COURSES, availableLewdAllies, lewdAllyState, lewdWebAdd, lewdWebFx, lewdWebOpen, invasionOf
} from '../data/lewdAllies.js';
import { lewdTechMethods, fillLine } from './combatLewdAllyTech.js';
import { lewdMaidMethods } from './combatLewdAllyMaid.js';
import { lewdGyaruMethods } from './combatLewdAllyGyaru.js';
import { lewdChinaMethods } from './combatLewdAllyChina.js';
import { lewdLoverMethods } from './combatLewdAllyLover.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { enemyLevelUp } from './enemyStats.js';
import { weakMul } from './weakness.js';
import { pickSafe } from '../core/util.js';
import { bindSkillOf } from './unitQuery.js';

const LB = (c) => c.B.lewdAllies ?? {};
const COURSE_OF = { maidAlly: 'maidCourse', gyaruAlly: 'gyaruCourse', chinaAlly: 'chinaCourse', loverAlly: 'loverCourse' };
const RESIST_KEY = { maidAlly: 'careResist', gyaruAlly: 'bustResist', chinaAlly: 'massResist', loverAlly: 'loveResist' };
const TIMEOUT_KEY = { maidAlly: 'careTimeout', gyaruAlly: 'bustTimeout', chinaAlly: 'massTimeout', loverAlly: 'loveTimeout' };
const SIGN_ASK = { maidAlly: 'allyCareAsk', gyaruAlly: 'allyBustAsk', chinaAlly: 'allyMassageAsk', loverAlly: 'allyLoveAsk' };
const SIGN_CFG = { maidAlly: 'maid', gyaruAlly: 'gyaru', chinaAlly: 'china', loverAlly: 'lover' };
const STACK_OF = { maidAlly: 'doting', gyaruAlly: 'sense', chinaAlly: 'relax', loverAlly: 'love' };
/** 冒険の中の印の、はじめの形 */
const EMPTY_STACKS = () => ({ doting: 0, sense: 0, relax: 0, love: 0 });
/** 行い → ウェブの枝 */
const BRANCH_OF = {
  maidAlly: { press: 'care', whisper: 'doting', collude: 'doting', sign: 'care', home: 'doting', rub: 'rub' },
  gyaruAlly: { press: 'bust', whisper: 'sense', collude: 'bust', sign: 'bust', magic: 'sense', rub: 'rub' },
  chinaAlly: { press: 'massage', whisper: 'tease', collude: 'tease', sign: 'massage', taunt: 'tease', rub: 'rub' },
  loverAlly: { press: 'love', whisper: 'love', collude: 'jealous', sign: 'love', shoo: 'jealous', rub: 'rub' }
};
// こすり合わせの見せ方（部位ごと）
const RUB_LOOK = {
  mouth: { verb: 'キス', texts: ['ちゅっ♡', 'ちゅぅ…♡', 'れろ…♡'], shapes: ['lips', 'heart'] },
  bust: { verb: '胸の押し付け合い', texts: ['むにゅ♡', 'ぎゅむっ♡', 'ぽよん♡'], shapes: ['heart', 'bubble'] },
  hip: { verb: 'お尻のこすり合わせ', texts: ['すりすり♡', 'むちっ♡', 'ぐりぐり♡'], shapes: ['heart', 'petal'] },
  foot: { verb: '脚の絡め合い', texts: ['すりっ♡', 'きゅっ♡', 'すりすり…♡'], shapes: ['heart', 'ribbon'] },
  hand: { verb: 'ほぐしっこ', texts: ['もみもみ♡', 'ぎゅっ♡', 'なでなで♡'], shapes: ['heart', 'star'] }
};

const lewdCommonMethods = {
  // ================= 状態 =================
  /** この冒険に、ついてきている子 { id: 状態 } */
  lewdRuns() {
    const r = this.save.currentRun?.lewdAllies ?? {};
    return Object.fromEntries(Object.entries(r).filter(([, s]) => s?.status === 'ACTIVE'));
  },
  lewdRun(id) {
    const s = this.save.currentRun?.lewdAllies?.[id];
    return s?.status === 'ACTIVE' ? s : null;
  },
  /** 階にいる、エロ味方 */
  lewdAllyUnits() {
    return this.exp?.units?.filter((u) => u.kind === 'adventurer' && u.adv?.lewdAlly) ?? [];
  },
  lewdAllyUnit(id) {
    return this.lewdAllyUnits().find((u) => u.adv.lewdAlly === id) ?? null;
  },
  lewdFx(id) {
    return lewdWebFx(this.p, id, this.B);
  },
  /** 冒険の中の印（甘やかされ・敏感・ほぐれ） */
  lewdStacks() {
    const run = this.save.currentRun;
    run.lewdStacks ??= EMPTY_STACKS();
    run.lewdStacks.love ??= 0;
    return run.lewdStacks;
  },
  /** その子の台詞を言う。ウェブが深いと、〜Deep の台詞が半分ほど混ざる。vars：{g}・{p}・{n} を埋める */
  lewdSay(a, key, vars = null) {
    const id = a?.adv?.lewdAlly;
    const L = LEWD_ALLIES[id]?.lines;
    let pool = L?.[key];
    const deep = L?.[`${key}Deep`];
    if (deep?.length && this.lewdDeep(id) && (!pool?.length || Math.random() < 0.5)) pool = deep;
    let line = pickSafe(pool);
    if (line) line = fillLine(line, vars ?? {});
    if (line && a) this.speak(a, line, { bubble: this.exp.map.isVisible(a.tx, a.ty) });
    return line;
  },
  /** 開いたウェブの数 */
  lewdOpenCount(id) {
    return id ? lewdWebOpen(this.p, id, this.B).length : 0;
  },
  /** ウェブが深いか（台詞が深くなる） */
  lewdDeep(id) {
    return this.lewdOpenCount(id) >= (LB(this).tech?.deepAt ?? 10);
  },

  /** 印のぶん、吸われる量が増える（combatWeakness.weakDrainMul から） */
  lewdDrainMul() {
    const st = this.save.currentRun?.lewdStacks;
    if (!st) return 1;
    const S = LB(this).sign ?? {};
    let m = 1;
    for (const id of LEWD_ALLY_IDS) {
      const n = st[STACK_OF[id]] ?? 0;
      if (n <= 0) continue;
      const per = (S[SIGN_CFG[id]]?.drain ?? 0.04) + (this.lewdFx(id).stackDrain ?? 0);
      m *= 1 + n * per;
    }
    if (this.gyaruHot?.()) m *= LB(this).sign?.gyaru?.hotMul ?? 1.3;   // ギャル：全身びんかんの最中
    return m;
  },
  /** ほぐれのぶん、振りほどくのに要る回数が増える（combatBind.getRequiredClicks から） */
  lewdEscapeAdd() {
    const n = this.save.currentRun?.lewdStacks?.relax ?? 0;
    const per = (LB(this).sign?.china?.escape ?? 1) + (this.lewdFx('chinaAlly').escapePer ?? 0);
    return Math.round(Math.max(0, n) * per) + (this.chinaEscapeExtra?.() ?? 0);   // ツボ押しの最中・ほぐしっこした子
  },
  /** 印を足す（上限まで） */
  lewdStackAdd(id, n = 1) {
    const st = this.lewdStacks();
    const key = STACK_OF[id];
    const max = (LB(this).sign?.max ?? 5) + (this.lewdFx(id).stackMax ?? 0);
    const before = st[key] ?? 0;
    st[key] = Math.min(max, before + n);
    const mid = LB(this).stackMid ?? 3;
    const milestone = st[key] >= max && before < max ? 'stackMax' : st[key] >= mid && before < mid ? 'stackMid' : null;
    const a = milestone && this.lewdAllyUnit(id);
    if (a) {
      const C = LEWD_ALLIES[id];
      const hero = this.exp.hero;
      this.later(1.6, () => { if (this.exp.units.includes(a)) this.lewdSay(a, milestone); });
      this.fx({ type: 'callout', delay: 1.2, x: this.body(hero).x, y: this.head(hero).y - 150, text: `♥ ${C.sign.stackLabel} ${st[key]}${milestone === 'stackMax' ? '（いちばん上）' : ''} ♥`, color: C.ring, size: 21, life: 2.0, wobble: 0.04 });
      this.emit('se', { id: 'debuffDeepen', delay: 1.2, gain: 0.7 });
    }
    return st[key] - before;
  },

  // ================= 冒険の始まり・階の始まり・終わり =================
  /** 冒険に入る（main.enterStage）：連れていく子が、ついてくる。戻り値：ついてきた子の ID */
  lewdAllyStartRun() {
    const run = this.save.currentRun;
    run.lewdAllies = {};
    run.lewdStacks = EMPTY_STACKS();
    run.lewdInvasionDone = false;
    run.loverVow = false;
    run.gyaruPhotosRun = 0;
    run.chinaLeakUntil = -1;
    const p = this.p;
    const went = [];
    for (const id of availableLewdAllies(p, this.B)) {
      const s = lewdAllyState(p, id);
      if (!s.met || !s.join) continue;
      run.lewdAllies[id] = { status: 'ACTIVE', t: 0, signT: 0, magicT: 0 };
      s.runs += 1;
      const start = this.lewdFx(id).startStack ?? 0;
      if (start > 0) this.lewdStackAdd(id, start);
      went.push(id);
    }
    return went;
  },

  /** 冒険の始まりに、拠点の浸食がかかる（連れていかなくても。1 回だけ） */
  lewdInvasionStart() {
    const run = this.save.currentRun;
    if (run.lewdInvasionDone) return null;
    run.lewdInvasionDone = true;
    const inv = invasionOf(this.p, this.B);
    if (!inv.lv) return null;
    const f = inv.fx ?? {};
    const hs = this.hs;
    if (f.startMpPct) hs.mp = Math.max(1, Math.round(hs.mp - hs.maxMp * f.startMpPct));
    if (f.startDensity) this.addDensity?.(f.startDensity);
    if (f.startTempt) this.handleEvents?.(this.conditions.addStatus('tempted', f.startTempt), null, null);
    this.emit('log', 'girlNote', { text: `拠点の浸食「${inv.name}」：${inv.desc}` });
    return inv;
  },

  /** 階の始まり（exploration.startFloor）：ついてきた子が、主人公のとなりに出る・相性のいい子を呼ぶ・メイドの「帰りましょう」 */
  lewdAllyFloorStart() {
    const ex = this.exp;
    if (ex.base || ex.arena || !ex.hero) return [];
    this.lewdInvasionStart();
    const inv = invasionOf(this.p, this.B);
    if (inv.fx?.girlBoost) for (const u of ex.units) if (u.kind === 'enemy') u.girlBoost = (u.girlBoost ?? 1) * inv.fx.girlBoost;
    const out = [];
    for (const id of Object.keys(this.lewdRuns())) {
      const spot = ex.freeNear(ex.hero.tx, ex.hero.ty);
      if (!spot || (spot.x === ex.hero.tx && spot.y === ex.hero.ty)) continue;
      const a = this.lewdAllySpawn(id, spot.x, spot.y);
      if (!a) continue;
      out.push(a);
      const s = this.lewdRun(id);
      s.rub = null; s.rubTarget = null; s.boundSeen = null; s.lowMpSaid = false; s.techT = 0;
      this.lewdEntrance(a);
      const stageLines = LEWD_ALLIES[id].lines.floorStage?.[this.save.currentRun?.stageId];
      if (Math.random() < 0.6) this.later(0.9 + out.length * 0.7, () => { if (ex.units.includes(a)) { if (stageLines?.length && Math.random() < 0.5) this.speak(a, pickSafe(stageLines), { bubble: true }); else this.lewdSay(a, 'floor'); } });
      this.lewdCallAffinity(a);
    }
    // ギャル：ウェブ「拡散希望」：この冒険で撮られた写真が、この階の女の子にも回っている
    const photos = this.save.currentRun?.gyaruPhotosRun ?? 0;
    if (photos > 0 && this.lewdRun('gyaruAlly') && this.lewdFx('gyaruAlly').spread) {
      const T = LB(this).tech?.gyaru?.selfie ?? {};
      const m = 1 + Math.min(T.spreadMax ?? 0.15, (T.spreadPer ?? 0.03) * photos);
      for (const u of ex.units) if (u.kind === 'enemy') u.girlBoost = (u.girlBoost ?? 1) * m;
      this.emit('log', 'girlNote', { text: `この階の女の子たちも、勇者のとろけた写真（${photos} 枚）を見ている（吸う量 ×${m.toFixed(2)}）` });
    }
    const maid = out.find((a) => a.adv.lewdAlly === 'maidAlly');
    if (maid && ((ex.floor ?? 1) >= 2 || this.lewdRun('maidAlly')?.homeForce)) this.later(2.4, () => { if (ex.units.includes(maid)) this.maidHomeAsk(maid, { force: Boolean(this.lewdRun('maidAlly')?.homeForce) }); });
    return out;
  },

  lewdAllySpawn(id, x, y) {
    const C = LEWD_ALLIES[id];
    const def = { id, name: C.name, sex: 'girl', rank: 'companion', vigor: 1, lewdAlly: true };
    const a = this.exp.spawnAdventurer(def, x, y);
    if (!a) return null;
    a.spriteId = C.spriteId;
    a.color = C.color;
    a.adv.lewdAlly = id;
    a.adv.met = true;
    a.setDir?.(0, 1);
    return a;
  },

  /** 冒険の終わり（拠点に戻る）。戻り値：ついてきていた子の ID */
  lewdAllySettle() {
    const run = this.save.currentRun;
    const went = Object.keys(run?.lewdAllies ?? {});
    const loverInfluence = this.loverSettle?.(went) ?? 0;   // 恋人ねこちゃん：仲間の心を、少しずつ染める（2026-12-12。連れていかなくても）
    if (run) { run.lewdAllies = {}; run.lewdStacks = EMPTY_STACKS(); run.loverVow = false; }
    // 拠点の浸食：残っている仲間が、少しずつ染まる
    const inv = invasionOf(this.p, this.B);
    const k = inv.fx?.kegare ?? 0;
    if (k > 0) for (const [cid, c] of Object.entries(this.p.companions ?? {})) if (c && !c.lost && cid) c.kegare = Math.min(100, (c.kegare ?? 0) + k);
    void loverInfluence;
    return went;
  },

  /** 相性のいい子が、この階にいなければ、ときどき呼んでくる */
  lewdCallAffinity(a) {
    const ex = this.exp;
    const aff = ALLY_AFFINITY[a.adv.lewdAlly]?.[this.save.currentRun?.stageId];
    if (!aff || !ENEMIES_BY_ID[aff.girl]) return null;
    if (ex.units.some((u) => u.kind === 'enemy' && u.speciesId === aff.girl)) return null;
    if (Math.random() >= (LB(this).affinity?.callChance ?? 0.35)) return null;
    const hero = ex.hero;
    for (let i = 0; i < 60; i++) {
      const x = Math.floor(Math.random() * ex.map.w);
      const y = Math.floor(Math.random() * ex.map.h);
      const d = chebyshev(x, y, hero.tx, hero.ty);
      if (d < 6 || d > 14 || !ex.map.isWalkable(x, y) || ex.unitAt(x, y)) continue;
      const hid = ex.hiddenSpawnCell?.(6, 16);   // 2026-12-28：見えない所から（前は、目の前に、ぱっと現れることがあった）
      const e = ex.spawnEnemy(aff.girl, hid?.x ?? x, hid?.y ?? y);
      if (!e) continue;
      this.callOutFx(a, [e], { word: `${e.name}〜♡` });
      this.later(1.6, () => { if (ex.units.includes(a)) this.speak(a, ({ maidAlly: `${e.name}さま〜、こちらです♡ ご主人様が、お待ちですよ`, chinaAlly: `お〜い、${e.name}〜。こっち、ほぐしがいある子いるよ〜`, loverAlly: `${e.name}ちゃ〜ん、こっち♡ ……ダーリンに、見せつけよ？` })[a.adv.lewdAlly] ?? `${e.name}ちゃ〜ん、こっちこっち♡`, { bubble: true }); });
      this.emit('log', 'girlNote', { text: `${a.name}が、なかよしの${e.name}を呼んだ（この階のどこかにいる。そろうと、組み合わせ技「${aff.name}」）` });
      return e;
    }
    return null;
  },

  // ================= 番ごと（exploration.adventurersAct） =================
  lewdAllyTurn(a, skip = null) {
    const ex = this.exp;
    const hero = ex.hero;
    const id = a.adv.lewdAlly;
    const s = this.lewdRun(id);
    if (!s || !hero) return;
    const L = LB(this);
    const fx = this.lewdFx(id);
    const turn = ex.turnCount ?? 0;
    s.t = (s.t ?? 0) + 1;
    s.signT = (s.signT ?? 0) + 1;
    s.magicT = (s.magicT ?? 0) + 1;
    s.techT = (s.techT ?? 0) + 1;
    s.techAskT = (s.techAskT ?? 99) + 1;
    if (s.rubCd > 0) s.rubCd -= 1;
    if (id === 'chinaAlly') this.chinaQiLeak();   // ウェブ「内功」：吸い出されたあと、我慢がしみ出す
    if (s.comboCd > 0) s.comboCd -= 1;
    // こすり合わせの最中：その場で
    if (s.rub) { this.lewdRubTick(a, s, fx); return; }
    if (this.safeLoungeAct?.(a, skip)) return;   // セーフティルーム：部屋でくつろぐ・誘い（2026-12-14。combatSafeLounge.js）
    if (!this.lewdCanTease()) { this.lewdFollow(a, skip); return; }
    this.allyBanterTurn?.(a);   // 仲間との掛け合い（2026-12-11。combatAllyBanter.js）
    const d = chebyshev(a.tx, a.ty, hero.tx, hero.ty);
    // 我慢がぎりぎり：ひとこと（階に 1 回）
    if (!s.lowMpSaid && this.hs.mp <= this.hs.maxMp * (L.lowMpPct ?? 0.25)) {
      s.lowMpSaid = true;
      this.lewdSay(a, 'lowMp');
      this.addDensity?.(L.press?.density ?? 6);
    }
    // メイド：やきもちがたまりきった（選べない、上書きのお世話）
    if (id === 'maidAlly' && s.jealousPending && this.maidJealousBurst(a)) { s.t = 0; return; }
    const girls = ex.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && !u.decoyOf && !u.hiding && !u.allyRub && ex.map.isVisible(u.tx, u.ty))
      .sort((p, q) => chebyshev(p.tx, p.ty, hero.tx, hero.ty) - chebyshev(q.tx, q.ty, hero.tx, hero.ty));
    // こっそり出しちゃお（我慢が減ったとき。ほかの技より先に。combatLewdAllyTech.js）
    if (this.lewdReleaseTry(a, s, d)) { s.t = 0; return; }
    // 相性のいい子と、組み合わせ技
    if (this.lewdComboTry(a, s, fx, girls)) return;
    // ギャルちゃん：感度の魔法（勝手にかかる）
    if (id === 'gyaruAlly' && s.magicT >= Math.max(2, (L.sign?.gyaru?.magicEvery ?? 7) - (fx.signCut ?? 0) - (fx.magicCut ?? 0)) && d <= 3) {
      s.magicT = 0;
      this.gyaruMagic(a, fx);
      if (d <= 1) return;
    }
    // その子の技（2026-12-11。combatLewdAllyTech.js）
    if (this.lewdTechTry(a, s, fx, girls, d)) { s.t = 0; if (d <= 1 || a === skip || this.choice) return; }
    const every = Math.max(1, (L.every ?? 4) - (fx.everyCut ?? 0));
    if (s.t >= every) {
      let act = null;
      // その子の誘い（選択肢）：となりにいるとき
      if (d <= 1 && s.signT >= Math.max(3, (L.sign?.every ?? 9) - (fx.signCut ?? 0)) && this.lewdSignAsk(a)) { s.signT = 0; act = 'sign'; }
      // 敵の女の子とこすり合わせに行く
      if (!act && !(s.rubCd > 0) && !s.rubTarget) {
        const R = L.rub ?? {};
        const aff = ALLY_AFFINITY[id]?.[this.save.currentRun?.stageId];
        const range = (R.range ?? 6) + (fx.rubRange ?? 0);
        const cand = girls.filter((u) => chebyshev(u.tx, u.ty, a.tx, a.ty) <= range && this.lewdRubOk(u));
        const target = cand.find((u) => u.speciesId === aff?.girl) ?? cand[0];
        if (target && Math.random() < Math.min(0.95, (R.chance ?? 0.35) * (fx.rubChance ?? 1) * (target.speciesId === aff?.girl ? 2 : 1))) {
          s.rubTarget = target.id;
          act = 'rubGo';
          this.lewdSay(a, 'rubStart');
        }
      }
      if (!act && girls.length && Math.random() < (L.collude?.chance ?? 0.4)) act = this.lewdCollude(a, girls, fx) ? 'collude' : null;
      if (!act && d <= 1) act = this.lewdPress(a, girls, fx) ? 'press' : null;
      if (!act && d <= (L.whisper?.range ?? 2)) act = this.lewdWhisper(a, girls, fx) ? 'whisper' : null;
      if (act) {
        s.t = 0;
        if (act === 'press' || act === 'whisper') this.allyBanterOnTempt?.(a, 'tempt');   // そばの仲間が声をあげる（2026-12-11）
        if (act !== 'rubGo') this.lewdWebPoint(a, { [BRANCH_OF[id][act]]: 1 });
        if (act !== 'rubGo' && (d <= 1 || a === skip)) return;
      }
    }
    // こすり合わせの相手のところへ
    if (s.rubTarget != null) {
      const g = ex.units.find((u) => u.id === s.rubTarget);
      if (!g || g.hp <= 0 || !this.lewdRubOk(g)) s.rubTarget = null;
      else if (chebyshev(a.tx, a.ty, g.tx, g.ty) <= 1) { this.lewdRubStart(a, s, g, fx); return; }
      else { ex.stepTowardUnit(a, g); return; }
    }
    this.lewdFollow(a, skip, turn, s);
  },

  /** 主人公について歩く */
  lewdFollow(a, skip, turn = this.exp.turnCount ?? 0, s = this.lewdRun(a.adv.lewdAlly)) {
    const hero = this.exp.hero;
    if (a === skip) return;
    if (chebyshev(a.tx, a.ty, hero.tx, hero.ty) > 1) { this.exp.stepTowardUnit(a, hero); this.lewdAura(a); return; }
    a.setDir?.(hero.tx - a.tx, hero.ty - a.ty);
    if (this.lewdGesture(a, s, turn)) return;   // しぐさ（2026-12-11）
    if (s && Math.random() < 0.12 && turn - (s.idleTurn ?? -99) >= 8) { s.idleTurn = turn; this.lewdSay(a, Math.random() < (LB(this).compareChance ?? 0.3) ? 'compare' : 'idle'); }
  },

  /** 誘惑できるときか（主人公が捕まっている・果てている・シーンの最中・負けた・選択肢の最中は、しない） */
  lewdCanTease() {
    return !this.defeated && !this.bound && !this.solo && !this.encore && !this.choice && !this.climax?.isClimax?.() && !this.exp.defeatSeq;
  },

  /**
   * 我慢を削る（吸わない。消えるだけ）。自分では果てさせない：minMpPct までしか削らない（生殺し）
   *   戻り値 { mp, edge }：edge は、ぎりぎりで止めた
   */
  lewdErode(amount, { delay = 0.4, touch = false } = {}) {
    const hs = this.hs;
    const floor = Math.max(1, Math.round(hs.maxMp * (LB(this).minMpPct ?? 0.02)));
    const want = Math.max(0, Math.round(amount * this.defMul({ soft: touch ? false : true })));
    const room = Math.max(0, hs.mp - floor);
    const mp = Math.min(want, room);
    const hero = this.exp.hero;
    if (mp > 0) {
      hs.mp -= mp;
      const hb = this.body(hero);
      this.fx({ type: 'damage', delay, x: hb.x, y: this.head(hero).y - 30, text: `我慢 -${mp}`, style: 'mp' });
      this.emit('drainPulse', { strength: 0.35 });
    }
    return { mp, edge: want > room };
  },

  /** 我慢を戻す（誘いを受けたときの、えさ） */
  lewdHeal(pct) {
    const hs = this.hs;
    const add = Math.max(0, Math.min(hs.maxMp - hs.mp, Math.round(hs.maxMp * pct)));
    if (add <= 0) return 0;
    hs.mp += add;
    const hb = this.body(this.exp.hero);
    this.fx({ type: 'damage', delay: 0.3, x: hb.x, y: this.head(this.exp.hero).y - 30, text: `我慢 +${add}`, style: 'heal' });
    return add;
  },

  /** 胸を当てる（わざとらしく） */
  lewdPress(a, girls, fx) {
    const L = LB(this);
    const C = LEWD_ALLIES[a.adv.lewdAlly];
    const s = this.lewdRun(a.adv.lewdAlly);
    const hero = this.exp.hero;
    const id = a.adv.lewdAlly;
    const pout = s?.pout > 0 ? (id === 'gyaruAlly' ? L.sign?.gyaru?.poutMul ?? 1.5 : 1.5) : 1;
    if (s?.pout > 0) s.pout -= 1;
    const sayKey = pout > 1 && id === 'gyaruAlly' ? 'pressPout' : id === 'maidAlly' && (s?.jealous ?? 0) > 0 ? 'pressJealous' : null;
    const mul = (fx.pressMul ?? 1) * (fx.allMul ?? 1) * pout;
    a.setDir?.(hero.tx - a.tx, hero.ty - a.ty);
    this.emit('anim', { unit: a, tag: 'skinship' });
    const ab = this.body(a);
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    this.fx({ type: 'burst', x: (ab.x + hb.x) / 2, y: hb.y - 30, shapes: ['heart', 'heartLine'], colors: [C.ring, C.glow, '#ffffff'], count: 14, speed: [30, 90], size: [4, 8], life: 0.9, gravity: -30, glow: true });
    this.fx({ type: 'callout', delay: 0.15, x: hb.x, y: hy - 96, text: pout > 1 ? '（すねたぶん、もっと強く……むにゅうっ）' : '（むにゅ……っ♡ 腕に、やわらかいのが……）', color: C.color, size: 17, life: 1.5, rise: 8 });
    this.emit('se', { id: 'muchiPress', tx: a.tx, ty: a.ty, gain: 0.9, ally: true });
    this.emit('charmGlimpse', { speciesId: a.adv.lewdAlly, attr: 'bust', kind: 'glimpse', tx: a.tx, ty: a.ty });
    const r = this.lewdErode(this.hs.maxMp * (L.press?.mpPct ?? 0.05) * mul, { touch: true });
    if (L.press?.density) this.addDensity?.(L.press.density);
    if (fx.pressTempt) this.handleEvents?.(this.conditions.addStatus('tempted', fx.pressTempt), null, null);   // ギャル：ウェブ「おっぱいの国」
    this.later(0.35, () => { if (this.exp.units.includes(a)) this.lewdSay(a, r.edge ? 'pressEdge' : sayKey ?? 'press'); });
    this.emit('log', 'girlNote', { text: `${C.name}が、わざとらしく胸を当ててきた（我慢 -${r.mp}${r.edge ? '・ぎりぎりで止められた' : ''}）` });
    return true;
  },

  /** 耳元でささやく（ギャルちゃんは耳なめの魔法・チャイナは耳なめ） */
  lewdWhisper(a, girls, fx) {
    const L = LB(this);
    const W = L.whisper ?? {};
    const id = a.adv.lewdAlly;
    const C = LEWD_ALLIES[id];
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const G = L.sign?.gyaru ?? {};
    const lick = id === 'gyaruAlly' && (fx.earLick || (this.lewdStacks().sense ?? 0) >= (G.lickAt ?? 3));
    a.setDir?.(hero.tx - a.tx, hero.ty - a.ty);
    this.fx({ type: 'flow', from: this.head(a), to: { x: hb.x, y: hy - 4 }, shapes: lick ? ['lips', 'heartLine'] : ['heartLine', 'dot'], colors: [C.ring, C.glow], count: 10, life: 0.6, spanSec: 0.4, arc: 20, size: [3, 6], glow: true });
    this.emit('se', { id: lick ? 'kissLayer' : 'whisperPosho', tx: a.tx, ty: a.ty, gain: 0.8, ally: true });
    this.emit('charmGlimpse', { speciesId: id, attr: 'mouth', kind: 'glimpse', tx: a.tx, ty: a.ty });
    const lickMul = lick ? (fx.earLick ? 1.5 : G.lickMul ?? 1.2) * weakMul(this.p, 'ear') : 1;
    const r = this.lewdErode(this.hs.maxMp * (W.mpPct ?? 0.03) * (fx.whisperMul ?? 1) * (fx.allMul ?? 1) * lickMul);
    const turns = (W.temptTurns ?? 1) + (fx.temptAdd ?? 0);
    if (turns > 0) this.handleEvents?.(this.conditions.addStatus('tempted', turns), null, null);
    const voice = Math.random() < 0.35;
    this.later(0.2, () => { if (this.exp.units.includes(a)) this.lewdSay(a, lick ? 'earLick' : voice ? 'voice' : 'whisper'); });
    if (voice) this.addDensity?.((L.press?.density ?? 6));
    this.emit('log', 'girlNote', { text: `${C.name}が、${lick ? '魔法で耳をなめてくる' : '耳元でささやいてくる'}（我慢 -${r.mp}・ぼうっとする ${turns} ターン）` });
    return true;
  },

  /** 女の子と組む：羽交い締め・呼び寄せ・弱点を教える */
  lewdCollude(a, girls, fx) {
    const ex = this.exp;
    const hero = ex.hero;
    const L = LB(this);
    const C0 = L.collude ?? {};
    const C = LEWD_ALLIES[a.adv.lewdAlly];
    const near = girls[0];
    const dHero = chebyshev(a.tx, a.ty, hero.tx, hero.ty);
    const nearD = near ? chebyshev(near.tx, near.ty, hero.tx, hero.ty) : 99;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    // チャイナ：点穴（女の子がすぐそば・自分は主人公のとなり）
    if (a.adv.lewdAlly === 'chinaAlly' && this.chinaTenketsu(a, near, fx)) return true;
    // 羽交い締め（ウェブ hold を持つ子）
    if (fx.hold && a.adv.lewdAlly !== 'chinaAlly' && near && nearD <= 2 && dHero <= 1) {
      this.emit('anim', { unit: a, tag: 'skinship' });
      this.handleEvents?.(this.conditions.addStatus('pinned', C0.holdTurns ?? 1), near, null);
      this.fx({ type: 'ring', x: hb.x, y: hb.y - 20, r: 48, squash: 0.55, color: C.ring, width: 5, alpha: 0.9, life: 0.7 });
      this.fx({ type: 'callout', delay: 0.1, x: hb.x, y: hy - 100, text: '（腕をからめ取られて……動けない……）', color: C.color, size: 18, life: 1.6, rise: 8 });
      this.emit('se', { id: 'squeezeHug', tx: a.tx, ty: a.ty, gain: 0.9, ally: true });
      this.later(0.3, () => { if (ex.units.includes(a)) this.lewdSay(a, 'hold'); });
      this.emit('log', 'girlNote', { text: `${C.name}に、腕をからめ取られた（${C0.holdTurns ?? 1} ターン動けない。${near.name}が来る）` });
      return true;
    }
    if (!near) return false;
    // 弱点を教える：いちばん近い子が、強くなる
    near.girlBoost = (near.girlBoost ?? 1) * (C0.boostMul ?? 1.1);
    this.showOffPriority = true;
    const nb = this.body(near);
    this.fx({ type: 'flow', from: this.head(a), to: { x: nb.x, y: nb.y - 30 }, shapes: ['heart', 'heartLine'], colors: [C.ring, '#ffffff'], count: 12, life: 0.6, arc: 36, size: [4, 8], glow: true });
    this.emit('se', { id: 'insultGiggle', tx: a.tx, ty: a.ty, gain: 0.7, ally: true });
    this.lewdSay(a, 'collude');
    this.emit('log', 'girlNote', { text: `${C.name}が、${near.name}に勇者の弱いところを教えた（${near.name}の吸う量 ×${(C0.boostMul ?? 1.1).toFixed(2)}）` });
    return true;
  },

  // ================= その子の誘い（選択肢）：受けるたびに次の段へ =================
  /** いまの段（0 から。いちばん上の段のあとは、いちばん上のまま） */
  lewdCourseStep(id) {
    const n = ALLY_COURSES[id]?.length ?? 1;
    return Math.min(n - 1, this.lewdRun(id)?.step ?? 0);
  },

  /** 誘いを出す（となりにいるとき）。戻り値：出せたか */
  lewdSignAsk(a) {
    const id = a.adv.lewdAlly;
    const skillId = SIGN_ASK[id];
    const lines = LEWD_ALLIES[id].lines;
    const course = ALLY_COURSES[id][this.lewdCourseStep(id)];
    a.choiceCooldown = 0;
    this.lewdAskPending = { skillId, allyId: id, intro: pickSafe(course.intro), acceptLine: pickSafe(course.accept), resistLine: pickSafe(lines[RESIST_KEY[id]]), timeoutLine: pickSafe(lines[TIMEOUT_KEY[id]]) };
    if (!this.offerChoice(a, skillId, (res) => this.lewdSignAnswer(a, res))) { this.lewdAskPending = null; return false; }
    return true;
  },

  /** 選択肢の説明（combatChoice.choiceNotes から） */
  lewdChoiceNotes(a, skillId) {
    const id = a.adv.lewdAlly;
    const C = LEWD_ALLIES[id];
    const S = LB(this).sign ?? {};
    const n = this.lewdStacks()[STACK_OF[id]] ?? 0;
    if (skillId === 'allyLoungeAsk') return this.safeLoungeNotes(a);   // セーフティルーム（2026-12-14。combatSafeLounge.js）
    const tech = this.lewdTechNotes(a, skillId);
    if (tech) return tech;
    if (skillId === 'allyHomeAsk') {
      const k = this.lewdRun('maidAlly')?.homeRefused ?? 0;
      return { skill: `${C.name}の「もう、帰りましょう」${k ? `（${k + 1} 回目）` : ''}`, resist: 'まだ帰らない（すねる・我慢が少し削れる。次は、もっと甘く誘ってくる）', accept: 'この冒険をやめて、拠点へ帰る（手に入れた物はそのまま）。自分からあきらめた：堕ち度が上がる', deliberate: null, timeout: '答えないと、まだ冒険を続ける' };
    }
    const step = this.lewdCourseStep(id);
    const list = ALLY_COURSES[id];
    const course = list[step];
    const heal = S[SIGN_CFG[id]]?.courseHeal?.[step] ?? S.heal ?? 0.05;
    const resist = { maidAlly: '断る（むくれて、次に胸を当てるのが強くなる）', gyaruAlly: '断る（すねて、次に胸を当てるのが強くなる）', chinaAlly: '断る（からかわれて、我慢が削れる）', loverAlly: '断る（泣きそうになって、次に胸を当てるのが強くなる）' }[id];
    return {
      skill: `${C.name}の${C.sign.label}「${course.name}」（${step + 1}／${list.length} 段目。受けるたびに、次の段へ）`,
      resist,
      accept: `我慢が ${Math.round(heal * 100)}% 戻る。かわりに「${C.sign.stackLabel}」が重なり（いま ${n}：吸われる量が増える${id === 'chinaAlly' ? '・振りほどきにくい' : ''}）、${course.desc}。自分から甘えた：堕ち度が上がる`,
      deliberate: null,
      timeout: '答えないと、されるがまま（堕ち度は上がらない）'
    };
  },

  /** 誘いの答え。受けた（黙っていた）：我慢が少し戻るかわりに、印が重なり、その段のことをされる。断った：すねる・からかう */
  lewdSignAnswer(a, { answer }) {
    this.lewdAskPending = null;
    const id = a.adv.lewdAlly;
    const C = LEWD_ALLIES[id];
    const S = LB(this).sign ?? {};
    const fx = this.lewdFx(id);
    const s = this.lewdRun(id);
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const lines = C.lines;
    if (answer === 'resist') {
      this.speak(a, pickSafe(lines[RESIST_KEY[id]]), { bubble: true });
      if (s) s.pout = 2;
      if (id === 'chinaAlly') this.chinaTaunt(a);
      else this.emit('se', { id: 'sulkySigh', tx: a.tx, ty: a.ty, gain: 0.8, ally: true });
      return;
    }
    const step = this.lewdCourseStep(id);
    const course = ALLY_COURSES[id][step];
    this.speak(a, answer === 'timeout' ? pickSafe(lines[TIMEOUT_KEY[id]]) : pickSafe(course.accept), { bubble: true });
    const heal = this.lewdHeal((S[SIGN_CFG[id]]?.courseHeal?.[step] ?? S.heal ?? 0.05) * (fx.courseHealMul ?? 1));
    const added = this.lewdStackAdd(id, 1 + (fx.stackAdd ?? 0));
    this.fx({ type: 'swirl', x: hb.x, y: hy + 10, shapes: ['heart', 'dot'], colors: [C.ring, C.glow, '#ffffff'], count: 18, r0: 90, r1: 8, turns: 1.1, life: 1.0, size: [3, 7], glow: true });
    const extra = this[COURSE_OF[id]]?.(a, step, fx) ?? '';
    const stack = this.lewdStacks()[STACK_OF[id]];
    this.fx({ type: 'callout', delay: 0.9, x: hb.x, y: hy - 124, text: `${C.sign.stackLabel} ${stack}・吸われる量 ×${this.lewdDrainMul().toFixed(2)}`, color: C.ring, size: 16, life: 2.0, rise: 8 });
    if (s) s.step = Math.min(ALLY_COURSES[id].length - 1, step + 1);
    if (fx.buffDelay && (id === 'maidAlly' || id === 'loverAlly')) for (const c of Object.values(this.save.currentRun?.companions ?? {})) if (c?.status === 'ACTIVE') c.buffT = (c.buffT ?? 0) - fx.buffDelay;
    // メイド：ウェブ「あの方の飾り」：そばの仲間も、甘い匂いに染まる
    if (fx.careKegare && id === 'maidAlly') for (const [cid, c] of Object.entries(this.save.currentRun?.companions ?? {})) if (c?.status === 'ACTIVE') this.companionKegareAdd?.(cid, fx.careKegare, 'メイドのお世話');
    if (answer === 'accept') this.fallSting?.(0.5 + step * 0.1);
    this.allyBanterOnTempt?.(a, 'accept');   // 見ていた仲間（2026-12-11）
    this.lewdWebPoint(a, { [BRANCH_OF[id].sign]: 1 + (answer === 'accept' ? 1 : 0) });
    this.emit('log', 'girlNote', { text: `${C.name}の${C.sign.label}「${course.name}」を${answer === 'accept' ? '受けた' : '断れなかった'}（我慢 +${heal}・${C.sign.stackLabel} +${added}${extra ? `・${extra}` : ''}）` });
  },

  /** 敵の子の誘いが出た（combatChoice.offerChoice から）：ギャルのそそのかし */
  lewdChoiceOffered(enemy, info) {
    if (enemy?.adv?.lewdAlly) return;
    this.gyaruChoiceOffered?.(enemy, info);
  },

  /** 敵の子の誘いに答えた（combatChoice.resolveChoice から）：メイドはやきもち・ギャルは「受けちゃえ」／すねる・チャイナはからかう */
  lewdOnEnemyChoice(enemy, answer) {
    if (enemy?.adv?.lewdAlly) return;
    const maid = this.lewdRun('maidAlly') && this.lewdAllyUnit('maidAlly');
    if (maid) {
      if (answer !== 'resist') this.maidJealous(1, `${enemy?.name ?? 'ほかの子'}の誘いに乗った`);
      else if (Math.random() < 0.5) this.later(0.8, () => { if (this.exp.units.includes(maid)) this.lewdSay(maid, 'enemyResist'); });
    }
    this.gyaruOnEnemyChoice?.(answer);
    this.loverOnEnemyChoice?.(enemy, answer);   // 恋人ねこちゃん：浮気のやきもち（2026-12-12）
    const china = this.lewdRun('chinaAlly') && this.lewdAllyUnit('chinaAlly');
    if (china) {
      if (answer === 'resist' && Math.random() < 0.6) this.chinaTaunt(china, { key: 'enemyResist' });
      else if (answer !== 'resist' && Math.random() < 0.4) this.later(0.9, () => { if (this.exp.units.includes(china)) this.lewdSay(china, 'enemyAccept'); });
    }
  },

  /** 拘束から抜けた（combatBind.escapeBound から）：チャイナはからかう・ほかの子もひとこと */
  lewdOnEscape() {
    this.chinaOnEscape?.();
    for (const id of ['maidAlly', 'gyaruAlly', 'loverAlly']) {
      const a = this.lewdRun(id) && this.lewdAllyUnit(id);
      if (a && Math.random() < 0.5) this.later(1.2, () => { if (this.exp.units.includes(a)) this.lewdSay(a, 'heroEscape'); });
    }
  },

  // ================= 敵の女の子とのこすり合わせ（特別） =================
  lewdRubOk(u) {
    if (!u || u.kind !== 'enemy' || u.hp <= 0 || u.bonding || u.allyRub || u.npcHold || u.pendingSkill || u.dormant) return false;
    if (this.bound?.binders?.some((b) => b.unit === u)) return false;
    return true;
  },
  lewdRubLook(a, g) {
    const attr = ENEMIES_BY_ID[g.speciesId]?.attr ?? 'bust';
    const mine = LEWD_ALLIES[a.adv.lewdAlly].charmAttrs;
    const at = mine.includes(attr) ? attr : mine[0];
    const look = { attr: at, ...(RUB_LOOK[at] ?? RUB_LOOK.bust) };
    // ギャル × 胸の子：おっぱい比べ（強くなる量 ×1.3）
    if (a.adv.lewdAlly === 'gyaruAlly' && attr === 'bust') return { ...look, verb: 'おっぱい比べ', texts: ['むにゅんっ♡', 'ぽよんっ♡', 'どっちが大きい？♡'], compare: 1.3 };
    if (a.adv.lewdAlly === 'chinaAlly' && at === 'hand') return { ...look, verb: 'ほぐしっこ', texts: ['もみもみ♡', 'ぐ〜っ♡', 'とろ〜ん♡'] };
    if (a.adv.lewdAlly === 'maidAlly') return { ...look, shapes: [...look.shapes, 'ribbon'] };
    return look;
  },

  lewdRubStart(a, s, g, fx) {
    const R = LB(this).rub ?? {};
    const id = a.adv.lewdAlly;
    const C = LEWD_ALLIES[id];
    const aff = ALLY_AFFINITY[id]?.[this.save.currentRun?.stageId];
    const look = this.lewdRubLook(a, g);
    s.rubTarget = null;
    s.rub = { girlId: g.id, t: 0, need: Math.max(2, (R.turns ?? 4) - (fx.rubSpeed ?? 0)), affinity: g.speciesId === aff?.girl, look };
    g.allyRub = { allyId: id, unitId: a.id };
    a.adv.rubbing = true;
    g.intent = null;
    g.telegraph = null;
    a.setDir?.(g.tx - a.tx, g.ty - a.ty);
    g.setDir?.(a.tx - g.tx, a.ty - g.ty);
    this.emit('anim', { unit: a, tag: 'skinship' });
    this.emit('anim', { unit: g, tag: 'skill_sexyPose' });
    const ab = this.body(a);
    const gb = this.body(g);
    const mid = { x: (ab.x + gb.x) / 2, y: (ab.y + gb.y) / 2 };
    const th = this.theme(g);
    // 特別な演出：味方と敵の、こすり合わせ（札・金とピンクの二重の印・画面のふち）
    this.emit('skillName', { key: 'allyRub', title: `味方と敵の、${look.verb}`, sub: `${C.name} × ${g.name}${s.rub.affinity ? '（なかよし）' : ''}`, attr: look.attr, color: C.ring, holdSec: 1.6 });
    this.fx({ type: 'glyph', x: mid.x, y: mid.y + 46, style: 'heart', color: C.ring, sub: th.main, r: 70, life: 2.0, spin: 1 });
    this.fx({ type: 'glyph', delay: 0.2, x: mid.x, y: mid.y + 46, style: 'heart', color: '#ffd36b', sub: C.glow, r: 42, life: 1.8, spin: -1 });
    this.fx({ type: 'swirl', x: mid.x, y: mid.y - 30, shapes: look.shapes, colors: [C.ring, th.main, '#ffd36b'], count: 30, r0: 140, r1: 10, turns: 1.4, life: 1.2, size: [6, 11], glow: true });
    this.fx({ type: 'wash', color: C.ring, alpha: 0.18, mode: 'edge', life: 1.2, inSec: 0.1 });
    this.fx({ type: 'callout', delay: 0.5, x: mid.x, y: mid.y - 140, text: `（味方のはずの${C.name}が、${g.name}を強くしていく……）`, color: '#ffd6ec', size: 16, life: 2.4 });
    this.emit('se', { id: 'pairStart', tx: g.tx, ty: g.ty });
    const partnerLine = pickSafe(C.lines.rubPartner) ?? 'いいよ……♡ 勇者くんに、見せつけちゃお';
    this.later(0.9, () => { if (this.exp.units.includes(g)) this.speak(g, partnerLine, { bubble: true }); });
    if (look.compare) this.later(1.8, () => { if (this.exp.units.includes(a)) this.lewdSay(a, 'rubCompare'); });
    this.lewdWebPoint(a, { rub: 1 });
    this.emit('log', 'girlNote', { text: `${C.name}と${g.name}が、${look.verb}を始めた（${s.rub.need} ターンで、${g.name}が大きく強くなる。${g.name}を攻撃すれば、やめさせられる）` });
  },

  lewdRubTick(a, s, fx) {
    const ex = this.exp;
    const R = LB(this).rub ?? {};
    const g = ex.units.find((u) => u.id === s.rub.girlId);
    if (!g || g.hp <= 0 || chebyshev(a.tx, a.ty, g.tx, g.ty) > 1) { this.lewdRubStop(g, 'gone', a); return; }
    if (this.bound) return;   // 捕まっているあいだは、止まって待つ
    const id = a.adv.lewdAlly;
    const C = LEWD_ALLIES[id];
    s.rub.t += 1;
    const mul = (fx.rubBoost ?? 1) * (fx.allMul ?? 1) * (s.rub.affinity ? LB(this).affinity?.rubMul ?? 1.5 : 1) * (s.rub.look.compare ?? 1);
    enemyLevelUp(g, Math.max(1, Math.round((R.levelPer ?? 3) * mul)), this.B);
    g.girlBoost = (g.girlBoost ?? 1) * (1 + (R.boostPer ?? 0.06) * mul);
    g.hp = Math.min(g.maxHp ?? g.hp, g.hp + Math.round((g.maxHp ?? 0) * 0.15));
    const ab = this.body(a);
    const gb = this.body(g);
    const mid = { x: (ab.x + gb.x) / 2, y: (ab.y + gb.y) / 2 };
    const th = this.theme(g);
    this.emit('anim', { unit: a, tag: 'skinship' });
    this.fx({ type: 'burst', x: mid.x, y: mid.y - 40, shapes: s.rub.look.shapes, colors: [C.ring, th.main, '#ffd36b'], count: 16, speed: [40, 120], size: [5, 9], life: 0.9, gravity: -40, glow: true });
    this.fx({ type: 'ring', x: mid.x, y: mid.y - 20, r: 70, color: C.ring, width: 4, alpha: 0.8, life: 0.6 });
    this.fx({ type: 'callout', x: mid.x, y: mid.y - 96, text: pickSafe(s.rub.look.texts), color: th.main, size: 22, life: 1.0, rise: 14 });
    this.fx({ type: 'callout', delay: 0.3, x: gb.x, y: this.head(g).y - 30, text: this.growWord(g.speciesId), color: '#ffd36b', size: 15, life: 1.0, rise: 10 });
    this.emit('se', { id: 'pairRub', tx: g.tx, ty: g.ty, gain: 0.8 });
    // 見せつけ：見えていると、我慢が削れる（自分では果てさせない）
    if (ex.map.isVisible(g.tx, g.ty)) {
      this.lewdErode(this.hs.maxMp * (R.watchMpPct ?? 0.02) * (fx.rubWatch ?? 1), { delay: 0.3 });
      this.addDensity?.(R.density ?? 5);
    }
    if (s.rub.t >= s.rub.need) this.lewdRubDone(a, s, g, fx, mul);
  },

  lewdRubDone(a, s, g, fx, mul) {
    const R = LB(this).rub ?? {};
    const id = a.adv.lewdAlly;
    const C = LEWD_ALLIES[id];
    const look = s.rub.look;
    const affinity = s.rub.affinity;
    enemyLevelUp(g, Math.round((R.doneLevels ?? 10) * mul), this.B);
    g.girlBoost = (g.girlBoost ?? 1) * (1 + ((R.doneBoost ?? 1.3) - 1) * mul);
    g.hp = g.maxHp ?? g.hp;
    g.allyBlessed = id;
    g.allyRub = null;
    a.adv.rubbing = false;
    s.rub = null;
    s.rubCd = R.cooldownTurns ?? 6;
    if (affinity) s.comboReady = true;
    if (fx.rubDoneStack) this.lewdStackAdd(id, fx.rubDoneStack);   // ウェブ（なかよしの 5 段目）
    const gb = this.body(g);
    const th = this.theme(g);
    this.emit('skillName', { key: 'allyRubDone', title: `${look.verb}の完遂`, sub: `${g.name}が、${C.name}の力をもらった${this.webWord(g.speciesId) ? `（${this.webWord(g.speciesId)}）` : ''}`, attr: look.attr, color: '#ffd36b', holdSec: 1.6 });
    this.fx({ type: 'burst', x: gb.x, y: this.head(g).y, shapes: ['heart', 'star'], colors: [th.main, C.ring, '#ffd36b', '#ffffff'], count: 30, speed: [80, 220], size: [5, 10], life: 1.1, glow: true });
    this.fx({ type: 'ring', x: gb.x, y: gb.y - 10, r: 110, color: '#ffd36b', width: 6, alpha: 0.9, life: 0.8 });
    this.emit('se', { id: 'pairComplete', tx: g.tx, ty: g.ty });
    this.later(0.5, () => { if (this.exp.units.includes(a)) this.lewdSay(a, 'rubDone'); });
    this.lewdWebPoint(a, { rub: 1 });
    this.emit('log', 'girlNote', { text: `${C.name}と${g.name}の${look.verb}が、終わってしまった（${g.name}：吸う力 ×${(g.girlBoost ?? 1).toFixed(2)}${affinity ? '。なかよしの二人：次は組み合わせ技が来る' : ''}）` });
  },

  /** こすり合わせをやめる（主人公の攻撃：pairBond.interrupt から・相手がいなくなった） */
  lewdRubStop(g, reason = 'interrupted', a = null) {
    const ally = a ?? (g?.allyRub ? this.exp.units.find((u) => u.id === g.allyRub.unitId) : null);
    if (g) g.allyRub = null;
    if (ally?.adv) ally.adv.rubbing = false;
    const s = ally ? this.lewdRun(ally.adv?.lewdAlly) : null;
    if (s) { s.rub = null; s.rubCd = LB(this).rub?.cooldownTurns ?? 6; }
    if (reason === 'interrupted' && g && ally) {
      const gb = this.body(g);
      this.fx({ type: 'callout', x: gb.x, y: this.head(g).y - 50, text: 'こすり合わせを、やめさせた', color: '#d9c8e0', size: 17, life: 1.2, rise: 10 });
      this.emit('se', { id: 'scoldSnap', tx: g.tx, ty: g.ty, gain: 0.7 });   // 2026-12-11：SE（前は無音）
      this.later(0.4, () => { if (this.exp.units.includes(ally)) this.lewdSay(ally, 'rubStop'); });
    }
  },

  // ================= 相性のいい子との、組み合わせ技 =================
  lewdComboTry(a, s, fx, girls) {
    const ex = this.exp;
    const hero = ex.hero;
    const K = LB(this).combo ?? {};
    const id = a.adv.lewdAlly;
    const aff = ALLY_AFFINITY[id]?.[this.save.currentRun?.stageId];
    if (!aff || s.comboCd > 0 || this.bound || this.choice) return false;
    const g = girls.find((u) => u.speciesId === aff.girl && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= 1);
    if (!g || chebyshev(a.tx, a.ty, hero.tx, hero.ty) > 3) return false;
    if (!s.comboReady && Math.random() >= (K.chance ?? 0.6)) return false;
    if (!this.stage?.canStart?.('unite')) return false;
    const skill = bindSkillOf(g);
    if (!skill) return false;
    s.comboCd = K.cooldownTurns ?? 10;
    s.comboReady = false;
    const C = LEWD_ALLIES[id];
    // 味方が、主人公の後ろへすべりこむ
    if (chebyshev(a.tx, a.ty, hero.tx, hero.ty) > 1) {
      const cells = [];
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const x = hero.tx + dx;
        const y = hero.ty + dy;
        if ((dx || dy) && ex.map.isWalkable(x, y) && !ex.unitAt(x, y)) cells.push({ x, y, d: chebyshev(x, y, g.tx, g.ty) });
      }
      cells.sort((p, q) => q.d - p.d);
      if (cells[0]) this.walkUnitTo?.(a, cells[0].x, cells[0].y, { stepSec: 0.16, maxSec: 0.6 });
    }
    a.setDir?.(hero.tx - a.tx, hero.ty - a.ty);
    const hb = this.body(hero);
    this.emit('skillName', { key: 'allyCombo', title: `組み合わせ技「${aff.name}」`, sub: `${C.name} × ${g.name}`, attr: ENEMIES_BY_ID[g.speciesId]?.attr ?? 'bust', color: C.ring, holdSec: 1.8 });
    this.fx({ type: 'wash', color: C.ring, alpha: 0.22, mode: 'edge', life: 1.4, inSec: 0.1 });
    this.fx({ type: 'swirl', x: hb.x, y: hb.y - 20, shapes: ['heart', 'heartLine', 'star'], colors: [C.ring, this.theme(g).main, '#ffd36b'], count: 30, r0: 150, r1: 12, turns: 1.4, life: 1.2, size: [6, 11], glow: true });
    this.speak(g, aff.line, { bubble: true });
    this.later(0.8, () => { if (ex.units.includes(a)) this.lewdSay(a, 'comboCall'); });
    this.emit('se', { id: 'girlClaim', gain: 0.9, params: { k: 0.7 } });
    this.escapeInvulnTurns = 0;
    g.bindImmune = false;
    this.startBound(g, skill, true, { answer: 'unite', drainMul: (K.drainMul ?? 1.5) * (fx.comboMul ?? 1) * (fx.allMul ?? 1) });
    if (this.bound) {
      this.bound.allyCombo = { allyId: id, name: aff.name };
      this.lewdComboFinish(a, this.bound, g);
    }
    this.lewdWebPoint(a, { rub: 1 });
    this.emit('log', 'girlNote', { text: `${C.name}と${g.name}の組み合わせ技「${aff.name}」（味方が後ろから押さえて、${g.name}が捕まえる）` });
    return true;
  },

  /** 組み合わせ技の仕上げ（子ごと）：メイドは甘やかし・ギャルは感度・チャイナは関節 */
  lewdComboFinish(a, bound, g) {
    const id = a.adv.lewdAlly;
    const C = LEWD_ALLIES[id];
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    let text = '';
    if (id === 'maidAlly') {
      this.lewdStackAdd(id, 1);
      bound.surrenderRate = Math.min(1, (bound.surrenderRate ?? 0) + 0.1);
      this.fx({ type: 'burst', delay: 0.6, x: hb.x, y: hy, shapes: ['ribbon', 'heart'], colors: ['#ffffff', C.ring], count: 18, speed: [40, 120], size: [5, 9], life: 1.1, glow: true });
      text = '甘やかされ +1・はじめから、あきらめに傾く';
    } else if (id === 'gyaruAlly') {
      this.lewdStackAdd(id, 1);
      this.gainWeakness?.('ear', LB(this).sign?.gyaru?.earWeak ?? 0.3, { quiet: true, delay: 1.0 });
      this.fx({ type: 'glyph', delay: 0.4, x: hb.x, y: hb.y + 30, style: 'star', color: C.color, sub: C.ring, r: 52, life: 1.6, spin: 1.2 });
      text = '敏感 +1・耳が弱くなる';
    } else if (id === 'loverAlly') {
      this.lewdStackAdd(id, 1);
      this.gainWeakness?.('mouth', LB(this).sign?.lover?.kissWeak ?? 0.3, { quiet: true, delay: 1.0 });
      this.fx({ type: 'burst', delay: 0.6, x: hb.x, y: hy, shapes: ['heart', 'lips'], colors: [C.ring, C.glow, '#ffffff'], count: 18, speed: [40, 120], size: [5, 9], life: 1.1, glow: true });
      text = '恋心 +1・唇に弱くなる';
    } else {
      this.lewdStackAdd(id, 1);
      this.fx({ type: 'ring', delay: 0.4, x: hb.x, y: hy + 4, r: 50, color: C.ring, width: 5, alpha: 0.9, life: 0.7 });
      text = 'ほぐれ +1・振りほどく回数が増える';
    }
    this.refreshBoundRequirement?.();
    this.fx({ type: 'callout', delay: 1.0, x: hb.x, y: hy - 130, text: `「${bound.allyCombo?.name ?? ''}」：${text}`, color: C.ring, size: 17, life: 2.2, rise: 6 });
    this.later(3.2, () => { if (this.bound === bound && this.exp.units.includes(a)) this.lewdSay(a, 'comboDone'); });
    void g;
  },

  // ================= ウェブ =================
  /** 誘惑したぶん、ウェブに点。新しい段が開いたら知らせる */
  lewdWebPoint(a, points) {
    const p = this.p;
    const id = a?.adv?.lewdAlly;
    if (!id) return [];
    const C = LEWD_ALLIES[id];
    lewdAllyState(p, id).teases += 1;
    const before = invasionOf(p, this.B).lv;
    const opened = lewdWebAdd(p, id, points, this.B);
    if (!opened.length) return opened;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    for (const [i, x] of opened.entries()) {
      this.fx({ type: 'callout', delay: 1.0 + i * 0.8, x: hb.x, y: this.head(hero).y - 140, text: `♥ ${C.name}のウェブ：「${x.node.name}」 ♥`, color: C.ring, size: 20, life: 2.2, wobble: 0.04 });
      this.emit('se', { id: 'enemyWebBloom', delay: 1.0 + i * 0.8, gain: 0.7 });   // 2026-12-11：SE（前は無音）
      this.emit('log', 'girlNote', { text: `${C.name}のウェブが育った：「${x.node.name}」（${x.node.desc}）` });
    }
    const inv = invasionOf(p, this.B);
    if (inv.lv > before) this.emit('log', 'girlNote', { text: `拠点の浸食が進んだ：「${inv.name}」（${inv.desc}）` });
    if (this.exp.units.includes(a)) this.later(1.4, () => { if (this.exp.units.includes(a)) this.lewdSay(a, 'webGrow'); });
    this.emit('persist');
    return opened;
  },

  // ================= リアルタイム（adventurerUpdate のおわり） =================
  /** 主人公が捕まった：後ろから押さえる（1 回の拘束に 1 度・子ごと）。果てた：見ていて、からかう */
  lewdAllyTick() {
    const runs = this.lewdRuns();
    const ids = Object.keys(runs);
    if (!ids.length) return;
    const bound = this.bound;
    const cl = Boolean(this.climax?.isClimax?.());
    for (const id of ids) {
      const s = runs[id];
      const a = this.lewdAllyUnit(id);
      if (!a) continue;
      if (bound && s.boundSeen !== bound && !bound.defeatShow && !cl && !this.defeated) {
        s.boundSeen = bound;
        if (id === 'chinaAlly') this.chinaBonelessBind(bound);
        if (id === 'maidAlly' && !bound.allyCombo) this.maidJealous(1, 'ほかの子に捕まった');
        this.later(0.8 + ids.indexOf(id) * 0.6, () => { if (this.bound === bound && this.exp.units.includes(a)) this.lewdBoundJoin(a, bound); });
      }
      if (!bound) s.boundSeen = null;
      if (cl && !s.seenClimax) {
        s.seenClimax = true;
        if (this.lewdReleasing?.id === id) continue;   // 自分の手で果てさせた（こっそり出しちゃお）：お片付け・やきもちはしない。点は lewdReleaseEnd で
        if (id === 'maidAlly') this.later(1.2, () => { if (this.exp.units.includes(a)) this.maidCleanUp(a); });
        else this.later(1.2 + Math.random() * 0.6, () => { if (this.exp.units.includes(a)) this.lewdSay(a, 'heroClimax'); });
        if (ids.indexOf(id) === 0) this.allyBanterOnClimax?.(a);   // 見ていた仲間と、追い打ち（2026-12-11）
        const n = LB(this).climaxPts ?? 1;
        this.lewdWebPoint(a, Object.fromEntries(Object.values(BRANCH_OF[id]).map((b) => [b, n])));
      }
      if (!cl) s.seenClimax = false;
    }
  },

  /** 捕まった主人公を、後ろから押さえる（チャイナは、ついでにツボを押す） */
  lewdBoundJoin(a, bound) {
    const L = LB(this);
    const J = L.boundJoin ?? {};
    const id = a.adv.lewdAlly;
    const C = LEWD_ALLIES[id];
    const fx = this.lewdFx(id);
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    bound.escapeProgress = Math.floor((bound.escapeProgress ?? 0) * (fx.boundMore ? J.escapeKeepMore ?? 0.3 : J.escapeKeep ?? 0.6));
    bound.surrenderRate = Math.min(1, (bound.surrenderRate ?? 0) + (J.surrender ?? 0.06) * (fx.allMul ?? 1));
    for (const b of bound.binders ?? []) b.surgeSec = Math.max(b.surgeSec ?? 0, J.surgeSec ?? 2);
    if (id === 'chinaAlly') this.lewdStackAdd(id, 1);   // ついでに、ほぐす
    this.refreshBoundRequirement?.();
    const r = this.lewdErode(this.hs.maxMp * (J.mpPct ?? 0.04) * (fx.allMul ?? 1), { delay: 0.3, touch: true });
    this.emit('anim', { unit: a, tag: 'skinship' });
    this.fx({ type: 'swirl', x: hb.x, y: hy - 4, shapes: ['heart', 'dot'], colors: [C.ring, '#ffffff'], count: 16, r0: 80, r1: 6, turns: 1.0, life: 0.8, size: [3, 7], glow: true });
    this.fx({ type: 'callout', delay: 0.2, x: hb.x, y: hy - 110, text: id === 'chinaAlly' ? '（うしろから、ツボを押されて……力が、抜ける……）' : '（うしろからも……ふたりがかりで、押さえられて……）', color: C.color, size: 18, life: 1.8, rise: 8 });
    this.emit('se', { id: 'squeezeHug', tx: a.tx, ty: a.ty, gain: 1.0, ally: true });
    this.lewdSay(a, 'boundJoin');
    this.emit('log', 'girlNote', { text: `${C.name}が、後ろから押さえてくる（もがいた分が抜けた・我慢 -${r.mp}${id === 'chinaAlly' ? '・ほぐれ +1' : ''}）` });
    this.lewdWebPoint(a, { [BRANCH_OF[id].collude]: 1 });
  }
};

export const lewdAllyMethods = { ...lewdCommonMethods, ...lewdMaidMethods, ...lewdGyaruMethods, ...lewdChinaMethods, ...lewdLoverMethods, ...lewdTechMethods };
