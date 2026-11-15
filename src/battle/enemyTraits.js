// File: src/battle/enemyTraits.js
// 追加18体・後半10体（elite）の専用の仕組み。combat.js から呼ぶ。
//   魅了の連鎖（魔性のお嬢様）     魅了中に当たると、集中力低下・脱力・魔力漏出を連鎖で付ける
//   弱点学習（いじわる小悪魔ちゃん） 経験値を盗めた回数を覚え、経験値ドレインが強くなる（永続）
//   自信成長（控えめアイドル）       技が決まるたびに自信がつき、技が強くなる（永続）
//   甘い取引（堕落のお姉さん）       受け入れると、その場で回復する代わりに尻の耐性が永続で下がり、その子が育つ
//   吸収進化（桃髪サキュバス）       奪った MP の累計で、吸い方が段階的にうまくなる（永続）
//   視線ロック（むちむち小悪魔）     見つめるほど溜まり、最大で動けなくなる。目を逸らすと戻る（その階だけ）
//   丁寧な収奪（青髪プリンセス）     拘束が長いほど吸収が強くなる（拘束ごとに戻る）
//   重圧蓄積（黒衣のシスター）       拘束中に重圧が段階的に増し、吸収と脱出必要数が上がる（拘束ごとに戻る）
//   背面完全捕縛（白銀バニー）       背後へ回り込み、背面から拘束すると経験値も直接吸う
//   視線矯正（強引な桃髪メイド）     顔を逸らした回数を覚え、逸らしにくくなる（永続）
import { memoryOf } from './enemyMemory.js';
import { ENEMY_DIALOGUE } from '../data/enemyDialogue.js';

const clampLv = (n, max) => Math.max(0, Math.min(max, n));

/** 技の威力（吸収量）の倍率 */
export function powerMulFor(c, e, skillId, nums) {
  const { B, p } = c;
  const T = B.traits;
  const m = p.enemyMemory?.[e.speciesId] ?? {};
  let mul = 1;
  if (e.speciesId === 'shyIdol') mul *= 1 + T.confidenceMul * (m.confidence ?? 0);
  if (e.speciesId === 'pinkSuccubus') mul *= 1 + T.absorbMul * absorbStage(m, B);
  if (e.speciesId === 'mischievousDevil' && nums.expRate) mul *= 1 + T.weakLearnMul * (m.weakLearn ?? 0);
  if (nums.gazeBonus) mul *= 1 + nums.gazeBonus * (c.save.currentRun.gazeLock ?? 0);
  if (e.speciesId === APPRENTICE) mul *= T.apprentice.powerMul[apprenticeStage(p, B)] ?? 1;   // 見習いの自信
  return mul;
}

export function absorbStage(m, B) {
  return clampLv(Math.floor((m.absorbed ?? 0) / B.traits.absorbPerStage), B.memory.max);
}

/** 「断る」を選んだときの回避の上乗せの倍率（視線矯正で減る） */
export function resistBonusMulFor(c, e) {
  if (e.speciesId !== 'assertiveMaid') return 1;
  const n = c.p.enemyMemory?.[e.speciesId]?.faceAways ?? 0;
  return Math.max(0.2, 1 - c.B.traits.faceAwayCut * n);
}

/** 選択肢で断った：視線ロックが解ける・顔を逸らした回数を覚える */
export function onResist(c, e) {
  const run = c.save.currentRun;
  if (e.speciesId === 'curvyLittleDevil' && (run.gazeLock ?? 0) > 0) {
    run.gazeLock = 0;
    c.emit('log', 'gazeReset', {});
  }
  if (e.speciesId === APPRENTICE) apprenticeGain(c, e, -c.B.traits.apprentice.resist);   // 断られて、しょんぼり
  if (e.speciesId === 'assertiveMaid') {
    const m = memoryOf(c.p, e.speciesId);
    if ((m.faceAways ?? 0) < c.B.memory.max) {
      m.faceAways = (m.faceAways ?? 0) + 1;
      c.later(0.4, () => c.speak(e, 'あら。……そのお顔を逸らす癖、覚えておきますね'));
      c.emit('log', 'memoryFaceAway', { name: e.name });
    }
  }
}

/** 技が当たった（防がれず、無害でもない）あと */
export function onLand(c, pl) {
  const { B, p } = c;
  const T = B.traits;
  const { e, def, flags = {}, total } = pl;
  const hero = c.exp.hero;
  const hb = c.body(hero);
  const hy = c.head(hero).y;
  const th = c.theme(e);
  const m = memoryOf(p, e.speciesId);
  e.hitHero = true;
  // 負け癖：自分から選んで受けたときだけ（誘いを受け入れた・印に乗った・わざと当たった）
  const LO = B.habit.loseOn;
  const ctx = pl.ctx ?? {};
  const chance = ctx.lure ? LO.lure : flags.deliberate ? LO.deliberate : (flags.accepted && !flags.timeout) ? LO.accept : 0;
  if (chance > 0 && Math.random() < chance) voluntaryLose(c, e, ctx.lure ? 'lure' : flags.deliberate ? 'deliberate' : 'accept');

  // 盗賊：当たるたびに盗む
  if (def.steal) thiefSteal(c, e, def.steal);
  // 見習いの自信
  apprenticeOnLand(c, pl);
  // 自信成長
  if (e.speciesId === 'shyIdol' && def.category === 'special' && (m.confidence ?? 0) < B.memory.max) {
    m.confidence = (m.confidence ?? 0) + 1;
    c.fx({ type: 'callout', delay: 0.3, x: c.body(e).x, y: c.head(e).y - 40, text: `自信 ${'★'.repeat(m.confidence)}`, color: th.main, size: 18 });
    if (m.confidence === 3) c.later(0.6, () => c.speak(e, '私、そんなにサドじゃなかった筈なのに……♡ 先輩のせいですよ？'));
    c.emit('log', 'idolConfidence', { name: e.name, stage: m.confidence });
  }
  // 吸収進化
  if (e.speciesId === 'pinkSuccubus' && total.mp > 0) {
    const before = absorbStage(m, B);
    m.absorbed = (m.absorbed ?? 0) + total.mp;
    const after = absorbStage(m, B);
    if (after > before) {
      c.celebrateEnemy(e, `吸収進化 ${after}段`);
      c.emit('log', 'absorbEvolve', { name: e.name, stage: after });
    }
  }
  // 弱点学習
  if (e.speciesId === 'mischievousDevil' && total.exp > 0 && (m.weakLearn ?? 0) < B.memory.max) {
    m.weakLearn = (m.weakLearn ?? 0) + 1;
    c.emit('log', 'weakLearn', { name: e.name, count: m.weakLearn });
  }
  // 魅了の連鎖
  if (def.charmChain && c.conditions.has('charmed')) {
    T.charmChainStatuses.forEach((id, i) => {
      c.handleEvents(c.conditions.addStatus(id, 2), e, pl.skillId);
      c.fx({ type: 'callout', delay: 0.2 + i * 0.25, x: hb.x + (i - 1) * 70, y: hy - 30 - i * 10, text: ['集中できない', '力が抜ける', '魔力が漏れる'][i], color: th.main, size: 18 });
    });
    c.fx({ type: 'swirl', x: hb.x, y: hy, shapes: ['heart', 'heartLine'], colors: [th.main, th.sub], count: 18, r0: 70, r1: 10, turns: 1.6, life: 1.0, size: [5, 9], glow: true });
    c.emit('log', 'charmChain', { name: e.name });
  }
  // 視線ロック
  if (def.gaze) {
    const run = c.save.currentRun;
    run.gazeLock = (run.gazeLock ?? 0) + 1;
    c.fx({ type: 'callout', delay: 0.3, x: hb.x, y: hy - 50, text: `視線ロック ${'●'.repeat(run.gazeLock)}${'○'.repeat(Math.max(0, T.gazeMax - run.gazeLock))}`, color: th.main, size: 18 });
    if (run.gazeLock >= T.gazeMax) {
      run.gazeLock = 0;
      c.handleEvents(c.conditions.addStatus('pinned', B.rework?.curvy?.pinTurns ?? 1), e, pl.skillId);
      c.later(0.9, () => c.curvyLunge?.(e));   // 動けない隙に、隣へ寄ってヒップアタック
      c.fx({ type: 'wash', color: th.main, alpha: 0.35, mode: 'full', life: 1.2 });
      c.fx({ type: 'callout', delay: 0.5, x: hb.x, y: hy - 80, text: '目が離せない……動けない！', color: th.main, size: 28, wobble: 0.08 });
      c.emit('log', 'gazeLockMax', { name: e.name });
    }
  }
  // 背後へ回り込む
  if (def.backstep) {
    const bx = hero.tx - Math.sign(hero.dir.dx);
    const by = hero.ty - Math.sign(hero.dir.dy);
    if ((bx !== hero.tx || by !== hero.ty) && c.exp.walk(bx, by) && !c.exp.unitAt(bx, by)) {
      c.fx({ type: 'burst', x: c.body(e).x, y: c.body(e).y, shapes: ['star', 'heart'], colors: [th.sub, th.main], count: 10, speed: [40, 120], size: [4, 8], life: 0.6 });
      e.moveTo(bx, by);
      e.fromX = e.tx;
      e.fromY = e.ty;
      e.setDir(hero.tx - e.tx, hero.ty - e.ty);
      c.exp.refresh?.();
      c.fx({ type: 'callout', delay: 0.2, x: hb.x, y: hy - 60, text: '背後を取られた…', color: th.sub, size: 22 });
    }
  }
  // 顔を向けさせる
  if (def.forceFace) hero.setDir(e.tx - hero.tx, e.ty - hero.ty);
  // 自分から差し出す
  if (flags.accepted && def.giveMp) {
    const hs = c.hs;
    const give = Math.min(c.mpRoom(), c.afterglowCut(Math.round(c.B.battle.mpDrainBase * def.giveMp)));
    if (give > 0) {
      hs.mp -= give;
      c.fx({ type: 'damage', delay: 0.3, x: hb.x, y: hy - 44, text: `MP -${give}`, style: 'mp', big: true });
      c.fx({ type: 'flow', from: { x: hb.x, y: hb.y - 20 }, to: c.head(e), shapes: ['dot', 'heart'], colors: [th.sub, th.main], count: 20, size: [4, 8], life: 0.7, glow: true });
      c.gainDrainExperience(e, give * T.giveMpGrow);
      c.emit('log', 'giveMp', { name: e.name, amount: give });
    }
  }
  // 甘い取引
  if (flags.accepted && def.sweetDeal) {
    const D = T.sweetDeal;
    const hs = c.hs;
    const mp = Math.round(hs.maxMp * D.mp);
    hs.mp = Math.min(hs.maxMp, hs.mp + mp);
    hs.hp = Math.min(hs.maxHp, hs.hp + Math.round(hs.maxHp * D.hp));
    const cur = p.resistances.hip ?? 0;
    p.resistances.hip = Math.max(B.resist.floor, cur - D.resistDrop);
    c.gainDrainExperience(e, D.grow);
    c.fx({ type: 'damage', delay: 0.3, x: hb.x, y: hy - 44, text: `MP +${mp}`, style: 'heal', big: true });
    c.fx({ type: 'callout', delay: 0.8, x: hb.x, y: hy - 80, text: '楽になった……代わりに、何かを失った', color: th.sub, size: 20, life: 2.0 });
    c.emit('log', 'sweetDeal', { name: e.name, from: cur, to: p.resistances.hip });
  }
}

/** 拘束中の吸収の倍率（拘束役ごと） */
export function bindDrainMulFor(c, binder, bound) {
  const T = c.B.traits;
  const id = binder.unit.speciesId;
  if (id === 'bluePrincess') return 1 + T.princessMul * Math.min(T.princessMax, Math.floor((bound.elapsed ?? 0) / T.princessEverySec));
  if (id === 'blackSister') return 1 + T.pressureDrainMul * (bound.pressure ?? 0);
  return 1;
}

/** 拘束中の経験値の吸収の倍率 */
export function bindExpMulFor(c, binder, bound) {
  return binder.unit.speciesId === 'silverBunny' && bound.isBackBind ? c.B.traits.backBindExpMul : 1;
}

/** 黒衣のシスターの重圧を、時間で1段ずつ上げる。上がったら true */
export function tickPressure(c, bound) {
  const T = c.B.traits;
  const sister = bound.binders.find((b) => b.unit.speciesId === 'blackSister');
  if (!sister) return false;
  const next = Math.min(T.pressureMax, Math.floor((bound.elapsed ?? 0) / T.pressureEverySec));
  if (next <= (bound.pressure ?? 0)) return false;
  bound.pressure = next;
  const hb = c.body(c.exp.hero);
  c.fx({ type: 'ring', x: hb.x, y: hb.y + 40, r: 80 + next * 10, squash: 0.4, color: '#8a2d6e', width: 6, alpha: 0.8 });
  c.fx({ type: 'callout', x: hb.x, y: c.head(c.exp.hero).y - 60, text: `重圧 ${next}段`, color: '#d0307a', size: 24 });
  c.emit('se', { id: 'repentToll', gain: 0.8 });
  c.emit('log', 'pressureUp', { name: sister.unit.name, stage: next });
  return true;
}

/** 脱出必要数の倍率（重圧） */
export function escapeMulForBound(c, bound) {
  return 1 + c.B.traits.pressureEscapeMul * (bound.pressure ?? 0);
}

// ======================================================================
// 追加キャラ・第3弾の専用の仕組み
//   盗賊（ゴーグルの盗賊お姉さん）   技が当たるたびに雪辱ポイントを盗む。倒すと多めに取り返せる（その子が持っている分）
//   見習いの自信（見習いサキュバス） はじめはよく失敗する。決まる・受け入れてもらう・絶頂させる・ほかの子の技を見る・
//                                     先輩に教わる、で自信がつき（永続）、段階ごとに威力が上がって失敗しなくなる
// ======================================================================
/** 自分から選んだことで、その子の負け癖が 1 段上がる */
export function voluntaryLose(c, unit, reason = '') {
  const byRace = c.p.debuffs.loseHabit.byRace;
  const before = byRace[unit.speciesId] ?? 0;
  if (before >= c.B.habit.loseMax) return false;
  byRace[unit.speciesId] = before + 1;
  c.emit('log', 'loseHabitUp', { name: unit.name, stage: before + 1, reason });
  return true;
}

const APPRENTICE = 'bedroomDevil';
const APPRENTICE_LABELS = ['おどおど', 'ちょっと慣れた', '自信がついてきた', 'ノリノリ', '一人前のサキュバス'];
const pickOne = (a) => (a?.length ? a[Math.floor(Math.random() * a.length)] : null);

/** 盗む：技の steal 倍。盗んだ量を返す */
export function thiefSteal(c, e, mul = 1) {
  const p = c.p;
  const T = c.B.traits.thief;
  if (!(mul > 0) || !((p.rp ?? 0) > 0)) return 0;
  const deep = c.awakenOf?.(e, 'fence_mercenary') ? c.B.awaken.mercLoot : 1;   // 目覚めた力：根こそぎの盗賊
  mul *= deep;
  const room = Math.max(0, T.maxLoot * deep - (e.loot ?? 0));
  const n = Math.min(p.rp, room, Math.max(T.rpMin, Math.round(p.rp * T.rpPct * mul)));
  if (!(n > 0)) return 0;
  p.rp -= n;
  e.loot = (e.loot ?? 0) + n;
  const hb = c.body(c.exp.hero);
  const th = c.theme(e);
  c.fx({ type: 'flow', from: { x: hb.x, y: hb.y - 20 }, to: c.head(e), shapes: ['star', 'dot'], colors: ['#ffd36b', th.main], count: 10, size: [4, 7], life: 0.6, glow: true });
  c.fx({ type: 'callout', delay: 0.25, x: c.body(e).x, y: c.head(e).y - 40, text: `いただき♡ 雪辱ポイント -${n}`, color: '#ffd36b', size: 18 });
  c.emit('se', { id: 'thiefSwipe', gain: 0.6 });
  c.emit('log', 'thiefSteal', { name: e.name, amount: n, loot: e.loot });
  return n;
}

/** 倒した：盗まれていた分を、多めに取り返す */
export function thiefReturn(c, e) {
  if (!(e.loot > 0)) return 0;
  const n = Math.round(e.loot * c.B.traits.thief.returnMul * (c.awakenOf?.(e, 'fence_mercenary') ? c.B.awaken.mercReturnMul : 1));   // 根こそぎの盗賊：半分しか戻らない
  e.loot = 0;
  c.p.rp = (c.p.rp ?? 0) + n;
  const b = c.body(e);
  c.fx({ type: 'burst', x: b.x, y: b.y - 20, shapes: ['star', 'heart'], colors: ['#ffd36b', '#fff3c0'], count: 16, speed: [60, 180], size: [4, 8], life: 0.8 });
  c.fx({ type: 'callout', delay: 0.3, x: b.x, y: c.head(e).y - 50, text: `取り返した！ 雪辱ポイント +${n}`, color: '#ffd36b', size: 20 });
  c.emit('se', { id: 'coinTribute', gain: 0.8 });
  c.emit('log', 'thiefReturn', { name: e.name, amount: n });
  return n;
}

/** 見習いの自信：いまの段階（0〜） */
export function apprenticeStage(p, B) {
  const A = B.traits.apprentice;
  const pts = p.enemyMemory?.[APPRENTICE]?.apprentice ?? 0;
  let s = 0;
  for (let i = 0; i < A.points.length; i++) if (pts >= A.points[i]) s = i;
  return s;
}

export function apprenticeLabel(stage) {
  return APPRENTICE_LABELS[Math.max(0, Math.min(APPRENTICE_LABELS.length - 1, stage))];
}

/** 見習いの自信を増やす（マイナスで減らす）。e はその子（いなくても、永続の値は増える） */
export function apprenticeGain(c, e, pts) {
  const { B, p } = c;
  const A = B.traits.apprentice;
  if (!pts) return 0;
  const m = memoryOf(p, APPRENTICE);
  const before = apprenticeStage(p, B);
  m.apprentice = Math.max(0, Math.min(A.max, (m.apprentice ?? 0) + pts));
  const after = apprenticeStage(p, B);
  const unit = e && c.exp.units.includes(e) ? e : null;
  if (after > before) {
    const lines = ENEMY_DIALOGUE[APPRENTICE]?.apprentice?.up ?? [];
    if (unit) {
      c.celebrateEnemy?.(unit, `自信 ${'★'.repeat(after)}`);
      const line = lines[after];
      if (line) c.later(0.5, () => { if (c.exp.units.includes(unit)) c.speak(unit, line); });
    }
    c.emit('log', 'apprenticeUp', { name: unit?.name ?? '見習いサキュバス', label: `${apprenticeLabel(after)}・★${after}` });
  } else if (after < before) {
    c.emit('log', 'apprenticeDown', { name: unit?.name ?? '見習いサキュバス' });
  }
  return after - before;
}

/** 見習いサキュバスの失敗。失敗したら true（技は出ない） */
export function apprenticeFumble(c, e, skillId, def, flags) {
  if (e.speciesId !== APPRENTICE || def.category === 'bind' || flags.accepted || def.ultimate) return false;
  if (c.awakenOf?.(e, 'apprenticeDebut')) return false;   // 目覚めた力：一人前のサキュバス（もう失敗しない）
  const A = c.B.traits.apprentice;
  const chance = A.fumble[apprenticeStage(c.p, c.B)] ?? 0;
  if (!(Math.random() < chance)) return false;
  const th = c.theme(e);
  c.emit('anim', { unit: e, tag: def.motion ?? 'skill_sexyPose' });
  c.emit('se', { id: 'missWhoosh', tx: e.tx, ty: e.ty, gain: 0.5 });
  c.fx({ type: 'burst', x: c.body(e).x, y: c.head(e).y - 10, shapes: ['heartLine', 'dot'], colors: [th.main, '#ffffff'], count: 6, speed: [30, 90], size: [3, 6], life: 0.6, gravity: 80 });
  c.fx({ type: 'callout', delay: 0.15, x: c.body(e).x, y: c.head(e).y - 36, text: 'しっぱい……', color: th.main, size: 20 });
  const line = pickOne(ENEMY_DIALOGUE[APPRENTICE]?.apprentice?.fumble);
  if (line) c.speak(e, line);
  c.emit('log', 'apprenticeFumble', { name: e.name, skill: skillId });
  c.actedThisTurn = true;
  return true;
}

/** 技が決まった：見習いは自信がつく。近くで見ていた見習いも、少し自信がつく */
function apprenticeOnLand(c, pl) {
  const { B } = c;
  const A = B.traits.apprentice;
  const { e, def, flags = {} } = pl;
  if (e.speciesId === APPRENTICE) {
    apprenticeGain(c, e, (def.category === 'bind' ? A.gain.bind : A.gain.land) + (flags.accepted ? A.gain.accept : 0));
    return;
  }
  for (const u of c.exp.units) {
    if (u.kind !== 'enemy' || u.speciesId !== APPRENTICE || u.hp <= 0) continue;
    if (Math.max(Math.abs(u.tx - e.tx), Math.abs(u.ty - e.ty)) > A.watchRange) continue;
    if (Math.random() < 0.35) {
      const line = pickOne(ENEMY_DIALOGUE[APPRENTICE]?.apprentice?.learn);
      if (line) c.later(0.8, () => { if (c.exp.units.includes(u)) c.speak(u, line); });
    }
    apprenticeGain(c, u, A.gain.watch);
  }
}

/** 先輩に教わった（combatTeach.teachEffect から） */
export function apprenticeTaught(c, junior, k = 1) {
  if (junior?.speciesId !== APPRENTICE) return;
  apprenticeGain(c, junior, Math.round(c.B.traits.apprentice.gain.taught * k));
}

/** 絶頂させた（拘束していた見習いは、大きく自信がつく） */
export function apprenticeClimax(c) {
  const b = c.bound?.binders?.find((x) => x.unit.speciesId === APPRENTICE);
  if (b) apprenticeGain(c, b.unit, c.B.traits.apprentice.gain.climax);
}
