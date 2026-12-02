// File: src/battle/girls/stage4/domainGirls.js
// ステージ 4 の、領域・ワープを使う 6 人（docs/stage4/design.md 4-6〜4-10・4-13）のしくみ。領域とワープの土台は battle/combatDomain.js
//   トレーナー（tamer）：なつき度（'tamer.tame'）。満タンで「しつけ」（おすわり：吸われる／ふせ：こぼれる／お手：手に弱い のどれか）。
//     呼び戻し（ワープ。なつき度が高いほど遠くから）・ごほうびの罠（拾うと、その場で拘束）・同じ技ほど効く（条件反射）
//   秘書のサキュバス（secretarySucc）：封印の投げキッス（弾。2026-12-01 にラブレターから変えた）が当たると「唇の印」。印があれば呼び出し（ワープ）。転送：ほかの子の隣へ送る（ワープ）
//   ミルクのお姉さん（milkMama。2026-12-02 バブ化に特化。寝落ちは無くした）：バブ度（'milkMama.baby'）をためて、赤ちゃんにする。
//     ちいさくなあれ・赤ちゃん言葉・抱っこ・ひざ枕・ベビーサークル（領域）でたまる。小さいあいだは 1.5 倍。30 あまえんぼ／60 よちよち／100 バブ堕ち（ミルクのお時間）
//   ヴェールの踊り子（veilDancer）：舞台の領域（中では歩くと 2 ターン）・踊りの拍（胸・足が交互。拍の部位の技を選ぶ）・踊りの輪（まわりの雫を拾う）
//   ドレインスライムの魔女（glassSaint。2026-12-01 にステンドグラスの聖女から変えた）：ドレインスライムを植えて、育てて、咲かせる（下の説明）
//   パンストのお姉さん（hoseOnee。2026-12-01 作り直し。2026-12-02 地下室の番人）：地下室へご招待（抱えて地下室の牢へ。combatCellar.js）・
//     地下室では強い・牢の格子ごしに足の裏・足置き（顔に足を乗せて動けなくし、毎ターンこすってこぼす）・塗りこみ（足の裏にくっついた数だけ強い）・伝線（HP 半分で本気）
import { webCfg } from '../../skillTree.js';
import { STAGE4_DIALOGUE } from '../../../data/dialogue/stage4.js';
import { chebyshev } from '../../../dungeon/gridMath.js';
import { pick, addMeter } from '../common.js';

const turnOf = (c) => c.exp.turnCount ?? 0;
const say = (c, e, key) => { const l = STAGE4_DIALOGUE[e.speciesId]?.sys?.[key]; if (l && c.exp.units.includes(e)) c.speak(e, pick(l)); };
const cfg = (c, id) => webCfg(c.p, id, c.B)?.kit ?? {};   // スキルウェブの cfg を重ねた数値
/** となりの空いたマス（ワープの着く先） */
const besideOf = (c, e) => c.freeTilesAround?.(e.tx, e.ty, 1, 1, true)?.[0] ?? null;

// ---------------- トレーナー ----------------
const TM = 'tamer';
const TAME = `${TM}.tame`;
const tameUp = (c, n) => addMeter(c, TAME, n, { max: 100, label: 'なつき度', color: '#ffb020', popupAt: 8 });
/** しつけの 3 つ（どれを選んでも損。損の種類が違う） */
export const OBEY_OPTIONS = [
  { kind: 'sit', label: 'おすわり', desc: 'その場で吸われる' },
  { kind: 'down', label: 'ふせ', desc: '経験値がこぼれる（2 つぶん）' },
  { kind: 'paw', label: 'お手', desc: '手に弱くなる（永続 +2%）' }
];
/**
 * なつき度が満タン：しつけ。画面があれば（main.js が c.obeyUi を立てる）、主人公に 3 つから選ばせる（'tamerObey' を出す）。
 *   画面が無いとき（テスト・シミュレーター）は、ひとつを選ぶ
 */
function obedience(c, e) {
  if (c.obeyUi) {
    c.pendingObey = e.id;
    c.emit('tamerObey', { unit: e, options: OBEY_OPTIONS });
    return;
  }
  obeyApply(c, e, OBEY_OPTIONS[Math.floor(Math.random() * OBEY_OPTIONS.length)].kind);
}
/** しつけの画面で選んだ（main.js から）。kind が無ければ、ひとつを選ぶ */
export function tamerObeyChoose(c, kind = null) {
  const e = c.exp.units.find((u) => u.id === c.pendingObey && u.hp > 0);
  c.pendingObey = null;
  if (!e) return;
  obeyApply(c, e, kind ?? OBEY_OPTIONS[Math.floor(Math.random() * OBEY_OPTIONS.length)].kind);
}
function obeyApply(c, e, k) {
  const hb = c.body(c.exp.hero);
  const text = { sit: 'おすわり♡（吸われる）', down: 'ふせ♡（こぼれる）', paw: 'お手♡（手に弱くなる）' }[k];
  c.fx({ type: 'callout', x: hb.x, y: c.head(c.exp.hero).y - 100, text: `しつけ……${text}`, color: '#ffb020', size: 20, life: 2.0, wobble: 0.06 });
  c.emit('anim', { unit: c.exp.hero, tag: 'down' });
  c.emit('se', { id: 'obeyCommand' });
  if (k === 'sit') c.gimmickDrain(e, cfg(c, TM).sitMp ?? 0.08, 'hip', 'おすわり');
  if (k === 'down') c.spillFrom?.(e, 2, { label: 'ふせ……こぼれた', log: 'しつけの「ふせ」で、経験値がこぼれた' });
  if (k === 'paw') c.gainWeakness?.('hand', 2, { delay: 0.5 });
  c.setMeter(TAME, cfg(c, TM).afterObey ?? 40);
  say(c, e, 'obey');
  c.emit('log', 'girlNote', { text: `なつき度が満タンになって、しつけられた（${text}）` });
}
export const tamerKit = {
  id: TM,
  skillHit(e, pl) {
    const run = this.save.currentRun;
    run.tmTrain ??= {};
    run.tmTrain[pl.skillId] = (run.tmTrain[pl.skillId] ?? 0) + 1;   // 条件反射：同じ技ほど効く
    if (['tmPat', 'tmRub', 'tmSit', 'tmLap', 'tmPush'].includes(pl.skillId)) {
      if (tameUp(this, cfg(this, TM).tamePer ?? 12) >= 100) obedience(this, e);
    }
    if (pl.skillId === 'tmCall') {
      const t = besideOf(this, e);
      if (t) this.warpArm(e, t, { label: '呼び戻し', delay: 1, color: '#ffb020' });
    }
    if (pl.skillId === 'tmTreat') {
      const t = this.freeTilesAround?.(this.exp.hero.tx, this.exp.hero.ty, 1, 2, true)?.[0];
      if (t) { (this.exp.pickups ??= []).push({ x: t.x, y: t.y, kind: 'treat', by: e.id }); this.exp.refresh?.(); }
    }
  },
  choice(e, skillId, answer) {
    if (answer === 'accept' && tameUp(this, 25) >= 100) obedience(this, e);
  },
  drainMul(e, skillId) {
    const n = this.save.currentRun.tmTrain?.[skillId] ?? 0;
    return 1 + Math.min(cfg(this, TM).trainMax ?? 0.3, (cfg(this, TM).trainPer ?? 0.05) * n);
  },
  weights(e, actions, dist) {
    const tame = this.meter(TAME);
    const reach = 3 + Math.floor(tame / 20);
    for (const a of actions) {
      if (a.skillId === 'tmCall') a.weight = dist >= 3 && dist <= reach && !this.save.currentRun.warp ? a.weight * 2 : 0;
      if (a.skillId === 'tmBig') a.weight = tame >= 80 ? a.weight * 3 : a.weight * 0.3;
    }
  }
};
/** ごほうびを拾った（exploration.checkPickup から）：なつき度が上がり、その場で「よしよし」の拘束 */
export function pickTreat(c, pk) {
  const e = c.exp.units.find((u) => u.id === pk.by && u.hp > 0);
  const hb = c.body(c.exp.hero);
  c.fx({ type: 'callout', x: hb.x, y: c.head(c.exp.hero).y - 80, text: 'ごほうび……？（なつき度が上がった）', color: '#ffb020', size: 17, life: 1.6 });
  c.emit('se', { id: 'treatPick' });
  tameUp(c, 20);
  if (e && chebyshev(e.tx, e.ty, c.exp.hero.tx, c.exp.hero.ty) <= 2 && !c.bound) {
    say(c, e, 'treat');
    c.later(0.3, () => { if (c.exp.units.includes(e) && !c.bound) c.startBound(e, 'tmLap', true, { answer: 'charge', drainMul: 1 }); });
  }
}

// ---------------- 秘書のサキュバス ----------------
const SC = 'secretarySucc';
export const secretaryKit = {
  id: SC,
  /** 封印の投げキッスが当たった：唇の印（いつでも呼び出される） */
  shotHit(e) {
    const run = this.save.currentRun;
    if (run.scCard === e.id) return;
    run.scCard = e.id;
    const hb = this.body(this.exp.hero);
    this.fx({ type: 'callout', delay: 0.9, x: hb.x, y: this.head(this.exp.hero).y - 124, text: '💋 唇の印（近くにいると、呼び出される）', color: '#ff4fa3', size: 16, life: 1.8 });
    this.emit('se', { id: 'lipSmack' });
    this.emit('log', 'girlNote', { text: `${e.name}の封印の投げキッスで、唇の印を押されてしまった。${e.name}は、近くにいれば、主人公を呼び出せる（倒せば消える）` });
  },
  skillHit(e, pl) {
    if (pl.skillId === 'scCall' && this.save.currentRun.scCard === e.id) {
      const t = besideOf(this, e);
      if (t) this.warpArm(e, t, { label: '呼び出し', delay: 1 });
    }
    if (pl.skillId === 'scSend' || pl.skillId === 'scBig') {
      // 転送：ほかの子（いちばん強い子）の隣へ
      const others = this.exp.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && u !== e && u.foxCloneOf == null);
      // 2026-12-02：遠くの子のところへは飛ばさない（主人公の近くの子から。いなければ、その子自身のとなり）
      const hero = this.exp.hero;
      const md = this.B.warp?.maxDist ?? 5;
      const to = others.filter((u) => Math.max(Math.abs(u.tx - hero.tx), Math.abs(u.ty - hero.ty)) <= md).sort((a, b) => b.level - a.level)[0] ?? e;
      const t = besideOf(this, to);
      if (t) this.warpArm(e, t, { label: pl.skillId === 'scBig' ? '重役会議への転送' : '転送', delay: 1 });
      if (pl.skillId === 'scBig') for (const u of others) { u.noticed = true; u.lured = true; }
    }
  },
  killed(e) {
    if (this.save.currentRun.scCard === e.id) this.save.currentRun.scCard = null;
  },
  weights(e, actions, dist) {
    const card = this.save.currentRun.scCard === e.id;
    for (const a of actions) {
      if (a.skillId === 'scCall') a.weight = card && dist >= 3 && !this.save.currentRun.warp ? a.weight * 3 : 0;
      if (a.skillId === 'scSend') a.weight = dist <= 3 && !this.save.currentRun.warp ? a.weight : 0;
      if (a.skillId === 'scBig') a.weight = card ? a.weight * 2 : a.weight * 0.2;
    }
  }
};

// ---------------- ミルクのお姉さん（2026-12-02：バブ化に特化。寝落ちは無くした） ----------------
//   バブ度（'milkMama.baby'。0〜100）：赤ちゃんにされていく度合い。彼女の技・抱っこ・ひざ枕・ベビーサークルでたまる（小さいあいだは smallMul 倍）
//     彼女から離れて、小さくもないと、ターンごとに decay ずつ戻る
//     fussAt（30）あまえんぼ：彼女に吸われる量が増える（drainPer × バブ度）
//     toddleAt（60）よちよち：小さいあいだ、主人公の攻撃が smallAttack 倍（おててが、ちいちゃい）。ドット絵がもっと小さい
//     fallAt（100）バブ堕ち：うんと小さくされ、得意技「ミルクのお時間」が来る。そのあと fallKeep まで戻る
const MM = 'milkMama';
const BABY = `${MM}.baby`;
const babyOf = (c) => c.meter(BABY);
/** バブ度の段：0 ふつう／1 あまえんぼ／2 よちよち／3 バブ堕ち */
export function babyStageOf(n, C) {
  return n >= (C.fallAt ?? 100) ? 3 : n >= (C.toddleAt ?? 60) ? 2 : n >= (C.fussAt ?? 30) ? 1 : 0;
}
const STAGE_TEXT = [null, 'あまえんぼ……（ミルクのお姉さんに、吸われやすい）', 'よちよち……（おててが、ちいちゃい。攻撃が弱い）', 'バブ堕ち……♡'];
const STAGE_KEY = [null, 'fuss', 'toddle', 'fall'];

function babyShrink(c, turns) {
  const run = c.save.currentRun;
  run.shrinkUntil = Math.max(run.shrinkUntil ?? -1, turnOf(c) + turns);
  c.exp.refresh?.();
}

/** バブ度を足す（n が負なら戻る）。段が上がったら、知らせる */
function babyUp(c, e, n, why = null) {
  const C = cfg(c, MM);
  if (n > 0) n *= (C.babyMul ?? 1) * (c.shrunk?.() ? C.smallMul ?? 1.5 : 1);
  const before = babyStageOf(babyOf(c), C);
  addMeter(c, BABY, n, { max: 100, label: 'バブ度', color: '#ffc0d0', popupAt: 4 });
  const after = babyStageOf(babyOf(c), C);
  if (after > before) babyStageUp(c, e, after);
  if (why && n > 0) c.emit('log', 'girlNote', { text: `${why}（バブ度 ${Math.round(babyOf(c))}）` });
}

function babyStageUp(c, e, stage) {
  const hero = c.exp.hero;
  const hb = c.body(hero);
  const hy = c.head(hero).y;
  c.fx({ type: 'swirl', x: hb.x, y: hb.y - 20, shapes: ['heart', 'star'], colors: ['#ffc0d0', '#fff0c0', '#ffffff'], count: 14 + 6 * stage, r0: 90, r1: 8, turns: 1.1, life: 0.9, size: [4, 8], glow: true });
  c.fx({ type: 'callout', x: hb.x, y: hy - 96, text: STAGE_TEXT[stage], color: '#ff9fc8', size: 18 + 2 * stage, life: 2.0, wobble: 0.06 });
  c.emit('se', { id: stage >= 3 ? 'shrinkDown' : 'heartPop', gain: 0.9 });
  if (e) c.later(0.5, () => say(c, e, STAGE_KEY[stage]));
  if (stage >= 3) {
    babyShrink(c, (cfg(c, MM).shrinkTurns ?? 4) * 2);   // うんと小さく
    c.emit('log', 'girlNote', { text: 'ミルクのお姉さんに、バブ堕ちさせられた。うんと小さくされ、「ミルクのお時間」が来る' });
  }
}

export const milkMamaKit = {
  id: MM,
  skillHit(e, pl) {
    const C = cfg(this, MM);
    if (pl.skillId === 'mmShrink') {
      babyShrink(this, C.shrinkTurns ?? 4);
      const hb = this.body(this.exp.hero);
      this.fx({ type: 'swirl', x: hb.x, y: hb.y - 20, shapes: ['heart', 'star'], colors: ['#ffc0d0', '#ffffff'], count: 16, r0: 80, r1: 6, turns: 1.2, life: 0.8, size: [4, 8], glow: true });
      this.fx({ type: 'callout', x: hb.x, y: this.head(this.exp.hero).y - 70, text: `ちいちゃくなっちゃった……（${C.shrinkTurns ?? 4} ターン）`, color: '#ffc0d0', size: 18, life: 1.8 });
      this.emit('se', { id: 'shrinkDown' });
    }
    if (pl.skillId === 'mmCradle') this.domainPlace(e, 'cradle', { r: 2, turns: C.cradleTurns ?? 6, label: 'ベビーサークル', color: '#ffc0d0' });
    if (pl.skillId === 'mmBaby') {
      const hb = this.body(this.exp.hero);
      this.fx({ type: 'burst', x: hb.x, y: this.head(this.exp.hero).y, shapes: ['heart', 'bubble'], colors: ['#ffc0d0', '#fff0c0', '#ffffff'], count: 12, speed: [30, 80], size: [4, 8], life: 0.9, gravity: -30 });
      this.fx({ type: 'callout', x: hb.x + 40, y: this.head(this.exp.hero).y - 40, text: 'ばぶ……', color: '#ffc0d0', size: 16, life: 1.2, rise: 10 });
    }
    const n = C.babyHit?.[pl.skillId] ?? 0;
    if (n > 0) babyUp(this, e, n);
    if (pl.skillId === 'mmBig') {
      // ミルクのお時間のあと：少しだけ戻る（すぐには大きくなれない）
      const keep = C.fallKeep ?? 35;
      if (babyOf(this) > keep) this.setMeter(BABY, keep);
    }
  },
  /** ひざ枕（誘い）に乗った：バブ度が大きくたまり、小さくされる */
  choice(e, skillId, answer) {
    if (answer !== 'accept') return;
    const C = cfg(this, MM);
    babyShrink(this, C.shrinkTurns ?? 4);
    babyUp(this, e, C.askBaby ?? 25, 'ひざ枕に甘えて、赤ちゃんにされていく');
  },
  /** 抱っこされているあいだ：1 秒ごとにバブ度 */
  bindSecond(e, b) {
    const C = cfg(this, MM);
    const n = b?.skillId === 'mmMelt' ? C.meltSec ?? 5 : b?.skillId === 'mmHold' ? C.bindSec ?? 3 : 0;
    if (n > 0) babyUp(this, e, n);
  },
  /** ベビーサークルの中：小さいまま戻らず、バブ度がたまり、少し吸われる（休んでも、寝落ちはしない） */
  domainTurn(e, d, inside) {
    if (d.domain !== 'cradle' || !inside) return;
    const C = cfg(this, MM);
    if (this.shrunk?.()) babyShrink(this, 1);
    babyUp(this, e, C.roomBaby ?? 8);
    this.gimmickDrain(e, C.restMp ?? 0.04, 'bust', 'ベビーサークル');
    if (Math.random() < 0.35) say(this, e, 'room');
  },
  /** 彼女から離れて、小さくもないと、少しずつ戻る */
  turnEnd() {
    const hero = this.exp.hero;
    const near = this.exp.units.some((u) => u.speciesId === MM && u.hp > 0 && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= 3);
    if (!near && !this.shrunk?.() && babyOf(this) > 0) addMeter(this, BABY, -(cfg(this, MM).decay ?? 3), { max: 100 });
  },
  /** あまえんぼから：吸われる量が増える */
  drainMul() {
    const C = cfg(this, MM);
    const n = babyOf(this);
    return n >= (C.fussAt ?? 30) ? 1 + (C.drainPer ?? 0.004) * n : 1;
  },
  /** よちよち：小さいあいだ、おててがちいちゃい（だれを叩いても弱い） */
  defendOther() {
    const C = cfg(this, MM);
    if (!this.shrunk?.() || babyStageOf(babyOf(this), C) < 2) return null;
    return { mul: C.smallAttack ?? 0.6 };
  },
  weights(e, actions) {
    const C = cfg(this, MM);
    const small = this.shrunk?.();
    const stage = babyStageOf(babyOf(this), C);
    for (const a of actions) {
      if (a.skillId === 'mmMelt') a.weight = small ? a.weight * 3 : 0;
      if (a.skillId === 'mmShrink') a.weight = small ? 0 : a.weight * 5;   // 2026-12-02：1.5 → 5（小さくするのが、この子のはじまり。前はほとんど選ばれなかった）
      if (a.skillId === 'mmBaby') a.weight *= small ? 2 : 1;
      if (a.skillId === 'mmBig') a.weight = stage >= 3 ? a.weight * 8 : 0;   // バブ堕ちしたときだけ
    }
  }
};

// ---------------- ヴェールの踊り子 ----------------
const VD = 'veilDancer';
const beatOf = (c) => (Math.floor(turnOf(c) / 2) % 2 === 0 ? 'bust' : 'foot');
const FOOT_BEAT = new Set(['vdLegs', 'vdStep', 'vdCircle', 'vdSig']);
const BUST_BEAT = new Set(['vdSleeve', 'vdStage', 'vdBig', 'vdVeil', 'vdUlt', 'vdCenter', 'vdAsk']);
export const veilDancerKit = {
  id: VD,
  skillHit(e, pl) {
    if (pl.skillId === 'vdStage') this.domainPlace(e, 'stage', { r: 2, turns: cfg(this, VD).stageTurns ?? 6, label: '舞台', color: '#e0b060' });
    if (pl.skillId === 'vdCircle') {
      let n = 0;
      for (const s of [...(this.spills?.() ?? [])]) if (!this.spillLocked?.(s) && chebyshev(s.x, s.y, e.tx, e.ty) <= 2) { this.spillPick(e, s); n += 1; }
      if (n) this.emit('log', 'girlNote', { text: `踊りの輪の中の雫 ${n} つが、${e.name}のものになった` });
    }
  },
  /** 踊りの拍：胸・足の拍が 2 ターンずつ交互。拍の部位の技を選ぶ（頭上に拍を出す） */
  weights(e, actions) {
    const beat = beatOf(this);
    for (const a of actions) {
      if (!a.skillId) continue;
      if ((beat === 'foot' ? FOOT_BEAT : BUST_BEAT).has(a.skillId)) a.weight *= 2;
    }
    if (this.exp.map.isVisible?.(e.tx, e.ty) && e.vdBeatShown !== turnOf(this)) {
      e.vdBeatShown = turnOf(this);
      const b = this.body(e);
      this.fx({ type: 'callout', x: b.x, y: this.head(e).y - 40, text: beat === 'bust' ? '♪ 胸の拍' : '♪ 足の拍', color: '#e0b060', size: 13, life: 1.0, rise: 6 });
    }
  }
};

// ---------------- ドレインスライムの魔女（2026-12-01。前はステンドグラスの聖女。id は glassSaint のまま） ----------------
//   ドレインスライムの呪文（combatDrainSlime.js）の使い手。よく唱え（balance.drainSlime.casterChance）、植えたら育てて、咲かせる
//   育てる：技が当たる（feedHit）・抱擁の 1 秒ごと（bindFeedPerSec）・子守歌（lullFeed）・お腹なでの誘い（askFeed）。スライムが無ければ、誘いで植える
//   苗床の母：自分のスライムが育っているあいだ、吸う量 +slimeDrain。倒されると解けるので、近づかれると keepAway の確率で距離をとる
//   早咲きの儀（得意技）：残りが earlyAt 以下なら、予告のあと、その場で大噴出。スライムの宴（必殺技）：噴き出したスライムを、みんなのもとへ這わせる
//   中央の技：スライムが無ければ、すぐに植え直す（replantTurns）
const GS = 'glassSaint';
const mySlime = (c, e) => { const sl = c.drainSlime?.(); return sl && !sl.burst && sl.by === e.id ? sl : null; };
const growing = (c) => { const sl = c.drainSlime?.(); return sl && !sl.burst ? sl : null; };
export const glassSaintKit = {
  id: GS,
  skillHit(e, pl) {
    const C = cfg(this, GS);
    const sl = growing(this);
    switch (pl.skillId) {
      case 'gsTouch': case 'gsDrip': case 'gsSpread': case 'gsSlime':
        if (sl) this.drainSlimeFeed?.('witch', C.feedHit ?? 3);
        break;
      case 'gsLull':
        if (sl) { this.drainSlimeFeed?.('witch', C.lullFeed ?? 8); say(this, e, 'lull'); }
        break;
      case 'gsBig':
        if (sl && sl.left <= (C.earlyAt ?? 40)) { say(this, e, 'early'); this.drainSlimeBurst?.(); }
        break;
      case 'gsUlt': {
        const after = this.drainSlime?.();
        if (after?.burst) for (let k = 0; k < 3; k++) this.drainSlimeCrawl?.();   // 噴き出したスライムを、みんなのもとへ
        else if (sl) this.drainSlimeFeed?.('witch', C.ultFeed ?? 15);
        break;
      }
      case 'gsCenter':
        if (!this.drainSlime?.() || this.drainSlime()?.burst) { if (this.drainSlime()?.burst) this.save.currentRun.drainSlime = null; this.drainSlimePlant?.(e, { left: C.replantTurns ?? 60 }); say(this, e, 'replant'); }
        else if (sl) this.drainSlimeFeed?.('witch', C.centerFeed ?? 20);
        break;
      default: break;
    }
  },
  /** お腹なでの誘いに乗った：スライムが無ければ植えられる。あれば、ぐんと育つ */
  choice(e, skillId, answer) {
    if (answer !== 'accept') return;
    if (!this.drainSlime?.()) this.drainSlimePlant?.(e);
    else if (growing(this)) this.drainSlimeFeed?.('witch', cfg(this, GS).askFeed ?? 10);
  },
  /** 抱擁のあいだ、毎秒育つ */
  bindSecond(e, b) {
    if (b?.skillId === 'gsHug' && growing(this)) this.drainSlimeFeed?.('witch', cfg(this, GS).bindFeedPerSec ?? 1);
  },
  /** スライムの投げ雫が当たった：育つ */
  shotHit() {
    if (growing(this)) this.drainSlimeFeed?.('witch', 2);
  },
  /** 苗床の母：自分のスライムがあるあいだ、近づかれると距離をとる（倒されると解けるので） */
  act(e) {
    if (!mySlime(this, e) || this.bound) return false;
    const hero = this.exp.hero;
    if (chebyshev(e.tx, e.ty, hero.tx, hero.ty) > 2 || Math.random() >= (cfg(this, GS).keepAway ?? 0.5)) return false;
    this.exp.fleeStep?.(e, [hero]);
    if (Math.random() < 0.4) say(this, e, 'away');
    return true;
  },
  drainMul(e) {
    return mySlime(this, e) ? 1 + (cfg(this, GS).slimeDrain ?? 0.2) : 1;
  },
  weights(e, actions) {
    const C = cfg(this, GS);
    const sl = growing(this);
    for (const a of actions) {
      if (a.skillId === 'gsLull') a.weight = sl ? a.weight * 3 : 0;
      if (a.skillId === 'gsBig') a.weight = sl && sl.left <= (C.earlyAt ?? 40) ? a.weight * 6 : 0;
      if (a.skillId === 'gsUlt') a.weight = sl || this.drainSlime?.()?.burst ? a.weight : a.weight * 0.2;
    }
  }
};

// ---------------- パンストのお姉さん ----------------
//   2026-12-01 作り直し
//   足置き（hsRest）：彼女が座って、主人公の顔に足を乗せる（restTurns ターン）。最初の pinTurns ターンは動けない。
//     足置きのあいだ、毎ターン、足の裏でこすられて 1 つこぼれ、雫は足の裏にくっつく（hsSole）。歩いても、こすられる
//   パンストの跡（hsTrace）：主人公のまわりに、小さな「足裏の領域」（跡。traceR マス・traceTurns ターン）。跡の上を歩くとこぼれて、足の裏にくっつく。
//     足裏の領域の中では、彼女の技が soleDomainMul 倍
//   塗りこみ（hsBig）：足の裏にくっついた数だけ強い（solePer）
//   伝線：HP が runAt を切ると一度だけ「伝線」。本気になって、吸う量 ×runMul・塗りこみの 1 つごと +runSolePer
const HS = 'hoseOnee';
const footrestOwner = (c) => {
  const f = c.save.currentRun.footrest;
  if (!f || f.until < turnOf(c)) return null;
  return c.exp.units.find((u) => u.id === f.by && u.hp > 0) ?? null;
};
/** こすられて 1 つこぼれ、足の裏にくっつく */
function soleRub(c, e, label) {
  const s0 = c.spills?.().length ?? 0;
  c.spillFrom?.(e, 1, { near: true, noCallout: true, quiet: true, label });
  for (const s of (c.spills?.() ?? []).slice(s0)) { c.spillPick(e, s); e.hsSole = (e.hsSole ?? 0) + 1; }
  const hb = c.body(c.exp.hero);
  c.fx({ type: 'callout', x: hb.x + 30, y: c.head(c.exp.hero).y - 30, text: `すりっ……（足の裏に ${e.hsSole ?? 0}）`, color: '#ff6fa8', size: 13, life: 0.8, rise: 8 });
  c.emit('se', { id: 'soleStep' });
}
export const hoseOneeKit = {
  id: HS,
  skillHit(e, pl) {
    const C = cfg(this, HS);
    if (pl.skillId === 'hsRest') {
      this.save.currentRun.footrest = { by: e.id, until: turnOf(this) + (C.restTurns ?? 4) };
      this.handleEvents(this.conditions.addStatus('pinned', C.pinTurns ?? 2), e, null);
      const hb = this.body(this.exp.hero);
      this.fx({ type: 'callout', x: hb.x, y: this.head(this.exp.hero).y - 96, text: '顔に、足を乗せられた……（足置き。こすられるたび、こぼれる）', color: '#ff6fa8', size: 17, life: 2.2, wobble: 0.04 });
      this.emit('se', { id: 'footPress', gain: 0.9 });
      say(this, e, 'rest');
    }
    if (pl.skillId === 'hsTrace') {
      // 地下室へご招待（2026-12-02）：空いた牢があれば、抱えて地下室の牢へ。無ければ、パンストの跡
      if (this.cellarCanCarry?.() && chebyshev(e.tx, e.ty, this.exp.hero.tx, this.exp.hero.ty) <= 1) this.later(0.4, () => { if (this.exp.units.includes(e) && !this.bound && !this.defeated) this.cellarCarry(e); });
      else {
        this.domainPlace(e, 'sole', { r: C.traceR ?? 1, turns: C.traceTurns ?? 5, label: 'パンストの跡', color: '#ff6fa8' });
        say(this, e, 'trace');
      }
    }
    if (pl.skillId === 'hsUlt') this.domainPlace(e, 'sole', { r: this.inCellar?.(e) ? 3 : 2, turns: 6, label: this.inCellar?.(e) ? '地下のおしおき部屋' : '足裏の領域', color: '#ff6fa8' });
    if (pl.skillId === 'hsBig') e.hsSole = 0;   // 塗りこみ：くっついた雫を、ぜんぶ使った
  },
  /** 足置き：毎ターン、こすられる */
  turnEnd() {
    const e = footrestOwner(this);
    if (e && !this.bound) soleRub(this, e, '足の裏で、こすられて……こぼれた');
  },
  /** 歩いた：足置きのあいだ・跡（足裏の領域）の上では、こすられる */
  heroStep() {
    if (this.bound) return;
    const e = footrestOwner(this) ?? (this.heroDomain?.('sole') ? this.ownerOf?.(this.heroDomain('sole').owner) : null);
    if (e && e.speciesId === HS) soleRub(this, e, '踏まれて、こぼれた');
  },
  /** 伝線：HP が半分を切ると、一度だけ本気になる */
  damaged(e) {
    const C = cfg(this, HS);
    if (e.hsRun || e.hp <= 0 || e.hp > e.maxHp * (C.runAt ?? 0.5)) return;
    e.hsRun = true;
    const b = this.body(e);
    this.fx({ type: 'callout', x: b.x, y: this.head(e).y - 50, text: '伝線……本気、出しちゃおっか♡', color: '#ff6fa8', size: 19, life: 1.8, wobble: 0.06 });
    this.emit('se', { id: 'warning', tx: e.tx, ty: e.ty, gain: 0.7 });
    say(this, e, 'run');
  },
  drainMul(e, skillId) {
    const C = cfg(this, HS);
    let m = e.hsRun ? C.runMul ?? 1.3 : 1;
    if (skillId === 'hsBig') m *= 1 + ((C.solePer ?? 0.2) + (e.hsRun ? C.runSolePer ?? 0.1 : 0)) * (e.hsSole ?? 0);
    if (this.heroDomain?.('sole')) m *= C.soleDomainMul ?? 1.3;
    if (this.inCellar?.(e)) m *= C.homeMul ?? 1.4;   // 地下室の番人：地下では強い（2026-12-02）
    return m;
  },
  weights(e, actions) {
    for (const a of actions) {
      if (a.skillId === 'hsBig') a.weight = (e.hsSole ?? 0) >= 3 ? a.weight * 4 : a.weight * 0.2;
      if (a.skillId === 'hsRest') a.weight = footrestOwner(this) ? 0 : a.weight * 1.5;
      if (a.skillId === 'hsTrace') {
        const near = chebyshev(e.tx, e.ty, this.exp.hero.tx, this.exp.hero.ty) <= 1;
        if (this.cellLocked?.()) a.weight = 0;   // もう牢の中
        else if (this.cellarCanCarry?.()) a.weight = near ? a.weight * 6 : 0;   // 地下室がある：となりに来たら、運ぶ
        else a.weight = this.heroDomain?.('sole') ? a.weight * 0.3 : a.weight * 1.5;
      }
      if (this.cellLocked?.() && a.category === 'move') a.weight *= 2;   // 牢の前へ
    }
  }
};
