// File: src/battle/pairBond.js
// 敵どうしの絆：隣り合った二人が、チャームポイントどうしをこすり合わせる（口ならキス、胸なら押し付け合う）。
// リアルタイムで進み（拘束中も進む）、時間が経つほど二人が強くなる。
//   段階1（stages[0] 秒）  能力上昇：レベルが上がり、技の威力が増す
//   段階2（stages[1] 秒）  負け癖の共有：主人公の負け癖が、二人のうち重いほうにそろう（永続）。こすり合わせた部位の技が強化
//   完遂（durationSec 秒）  特別な能力：二人でユナイト攻撃ができるようになる。絆は永続で記録され、次からは早く結ばれる
// こすり合わせている間、二人は動かない。主人公が攻撃すると中断する（それまでの強化は残る）。
import { ATTRS } from '../data/enemies.js';
import { charmAttrsOf } from '../data/charmAttrs.js';
import { chebyshev } from '../dungeon/gridMath.js';
import { reachOk, climbOk, levelAt } from '../dungeon/levels.js';

const standOf = (map, u) => levelAt(map, u.tx, u.ty);
import { sharedGroup } from '../data/enemyGroups.js';
import { conditionOfRace } from './economy.js';
import { getMarkScore, markTier, recordMarkEvent } from './learning.js';
import { memoryOf } from './enemyMemory.js';
import { unitsLevelDrainMul } from './drainLevel.js';
import { enemyLevelUp } from './enemyStats.js';
import { GIRL_COMBOS } from '../data/girlCombos.js';
import { pick as pickLine } from '../core/util.js';
import { pairKey } from '../data/comboSkills.js';

/** 二人の組み合わせ（data/girlCombos.js。2 人組を先に。無ければ、二人とも入っている 3 人組）。同じ子どうしは無し */
export function rubComboOf(a, b) {
  if (!a || !b || a === b) return null;
  return GIRL_COMBOS.find((c) => c.members.length === 2 && c.members.includes(a) && c.members.includes(b))
    ?? GIRL_COMBOS.find((c) => c.members.includes(a) && c.members.includes(b)) ?? null;
}
/** 組み合わせの二人のこすり合わせ（2026-11-29）：部位の効果を、ぐんと強く（balance.pairBond.comboRub） */
function comboBoostFx(pair, B) {
  const R = B.pairBond.comboRub;
  if (!pair.combo || !R) return;
  const f = pair.fx;
  f.mp *= R.mpMul; f.exp *= R.expMul; f.cond *= R.condMul; f.levelGain *= R.levelMul; f.unite *= R.uniteMul; f.weakChance *= R.weakChanceMul; f.watch *= R.watchMul;
}

// 部位の組み合わせごとの見せ方
const RUB = {
  mouth: { verb: 'キス', texts: ['ちゅっ♡', 'ちゅぅ…♡', 'れろ…♡', 'ちゅ、ちゅっ♡'], shapes: ['lips', 'heart'], unite: 'ダブル・キッス' },
  bust: { verb: '胸の押し付け合い', texts: ['むにゅ♡', 'ぎゅむっ♡', 'ぽよん♡', 'むにゅぅ…♡'], shapes: ['heart', 'bubble'], unite: 'ダブル・ぱふぱふ' },
  hip: { verb: 'お尻のこすり合わせ', texts: ['すりすり♡', 'ぷにっ♡', 'むちっ♡', 'ぐりぐり♡'], shapes: ['heart', 'petal'], unite: 'ダブル・ヒッププレス' },
  foot: { verb: '脚の絡め合い', texts: ['すりっ♡', 'すりすり…♡', 'きゅっ♡'], shapes: ['heart', 'ribbon'], unite: 'ダブル・レッグロック' },
  hand: { verb: '恋人つなぎ', texts: ['ぎゅっ♡', 'なでなで♡', 'にぎにぎ♡'], shapes: ['heart', 'star'], unite: 'ダブル・ハンド' }
};

// 裏で始まるこすり合わせに巻き込まない予告（予告した大技が、黙って中断されないように）
const RUB_BUSY = new Set(['finisher', 'ultimate', 'combo', 'comboPartner', 'unite', 'backTease', 'chargeUp', 'pincer', 'mockRub', 'mockRubPartner']);

/**
 * こすり合わせる部位ごとの効果（B.pairBond.attrEffects）。同じ部位どうしは満額、違う部位どうしは両方を半分ずつ。
 * @returns {{ mp, exp, cond, speed, heat, levelGain, weakChance, weakSteps, watch, unite, labels: string[], shorts: string[] }}  labels は詳しい説明（ログ・図鑑）、shorts は頭上に出す短い説明
 */
export function rubEffectOf(attrs, B, sameN = null) {
  const AE = B.pairBond.attrEffects ?? {};
  const same = attrs[0] === attrs[1];
  // 同じチャームポイントどうし：同じ部位の人数ぶん、効果が強くなる
  const n = sameN ?? (same ? 2 : 1);
  const boost = same ? 1 + (B.pairBond.sameAttrBonus ?? 0) * Math.max(0, n - 1) : 0.5;
  const out = { mp: 1, exp: 1, cond: 1, speed: 1, heat: 0, levelGain: 1, weakChance: 1, weakSteps: 1, watch: 1, unite: 1, labels: [], shorts: [] };
  for (const a of same ? [attrs[0]] : attrs) {
    const e = AE[a];
    if (!e) continue;
    const k = boost;
    for (const key of ['mp', 'exp', 'cond', 'speed', 'levelGain', 'weakChance', 'watch', 'unite']) {
      if (e[key] !== undefined) out[key] *= 1 + (e[key] - 1) * k;
    }
    if (e.heat) out.heat += Math.round(e.heat * k);
    if (e.weakSteps) out.weakSteps = Math.max(out.weakSteps, same ? e.weakSteps : 1);
    if (e.label) out.labels.push(e.label);
    if (e.short ?? e.label) out.shorts.push(e.short ?? e.label);
  }
  return out;
}

// 弱点を教え合う声 [教える側, 聞く側]
const WEAK_LINES = {
  mouth: [['ねえ知ってる？ あの人、唇がすっごく弱いの♡', 'うん、キスしたらすぐ力抜けちゃうよね♡ 次はいっしょに塞いじゃお'],
    ['あの人ね、ちゅーってされると何でも言うこと聞くんだよ', 'へえ……♡ じゃあ、わたしも試してみよっと'],
    ['耳もとで、ちゅって音させるだけで、もうふにゃふにゃ', 'えー、音だけで？ ……ふふ、ちょろいね♡']],
  bust: [['あの人、胸に顔うずめさせると、もう動けなくなるの♡', 'わかる～♡ むにゅってすると、目がとろんってなるよね'],
    ['胸、押し付けるだけでいいんだって。簡単でしょ？', 'ふふ、いいこと聞いちゃった♡'],
    ['谷間、見せるだけで足が止まるの。見てて', 'ほんとだ……こっち見てる。わかりやすーい♡']],
  hand: [['手、にぎってあげるとね、ぜんぜん抵抗しなくなるの', 'へえ……恋人つなぎしたら、もっとかな？♡'],
    ['指先なでるだけで、ぞくぞくしてるの♡ かわいいよ', 'じゃあ次は、指からめてあげよっと'],
    ['頭なでてあげると、目、とろーんってなるの', 'え、勇者なのに？ ……わたしも、なでてあげよ♡']],
  hip: [['あの人、お尻押し付けられるの弱いんだよ♡', '知ってる♡ ぐりぐりしたら、すぐ腰くだけちゃうの'],
    ['お尻で座ってあげると、もうおとなしくなるの', 'いいなぁ……わたしもやってみよっと♡'],
    ['うしろ姿、ずーっと目で追ってくるんだよ', 'ふふ、じゃあ前を歩いてあげよっか♡']],
  foot: [['脚でぎゅってするとね、すぐ降参するの♡', 'ふふ、太ももで挟んだら、もう逃げられないもんね'],
    ['足でふみふみしてあげると、喜んじゃうんだよ', 'うわぁ……♡ じゃあ今度、踏んであげよっと'],
    ['太もも見せると、ごくってするの。聞こえるくらい', 'ほんと？ ……じゃあ、すぐそばで見せてあげよ♡']]
};
// なめた擦り付け：見入るほど甘く、見下してくる
const MOCK_LINES = [
  'ほら、止めないの？ ……見てるだけなんだ♡',
  'ふふ、目が離せないんだ？ 攻撃すればいいのに',
  'こんなに近くで見せてあげてるのに、何もしないんだ♡ カモくん',
  '見てるだけで、吸われちゃってるよ？ ……かわいい',
  'もう止める気ないでしょ♡ ずーっと見てて？'
];

// カモの噂
const KAMO_RUMOR = [
  'あの人ね、カモだよ♡ 言えば何でもくれるの',
  'ちょっと甘えたら、すぐ負けてくれるんだから♡',
  '何回負かしても、また来てくれるの。最高のカモでしょ？',
  'ねえ聞いて、あの人、負けたあと「もう一回」って顔するの',
  '強がってるけど、ちょっと押したらすぐ倒れるよ？',
  'わたし、あの人から何回吸ったか、もう数えてないの'
];

// こすり合わせ中の二人の声（進み具合で選ぶ。後ろほど甘い）
const PAIR_LINES = {
  mouth: ['ん……ちゅ♡', 'ちゅ、ちゅぅ……♡ 舌、からめて……', 'ぷは……♡ 見られてるよ、わたしたち', 'ん～っ♡ ……ねえ、あの人もキスしてほしそう'],
  bust: ['むにゅ……♡', 'おっぱい、押し付けあいっこ♡', 'ぎゅーっ♡ ……やわらかいね', 'ほら、見てる見てる……♡ 羨ましいんだ'],
  hip: ['すりすり♡', 'お尻、くっつけちゃお♡', 'むちっ……♡ ぐりぐり♡', 'ねえ、こっち見てるよ？ ……もっと見せてあげよっか'],
  foot: ['すりっ……♡', '脚、からめちゃお♡', 'あったかい……♡', 'ふふ、足でされるの想像してる顔だね'],
  hand: ['ぎゅっ……♡', '恋人つなぎ♡', 'にぎにぎ……♡', 'このおてて、あとであなたにも、ね？']
};

// 二人がこすり合わせる部位。共通の部位があればそれ、無ければ片方の部位を相手に（「胸にキス」など）
export function rubAttrsOf(raceA, raceB) {
  const a = charmAttrsOf(raceA);
  const b = charmAttrsOf(raceB);
  const common = a.find((x) => b.includes(x));
  return common ? [common, common] : [a[0], b[0]];
}

export function uniteNameOf(attrs) {
  const [x, y] = attrs;
  if (x === y) return RUB[x]?.unite ?? 'ダブル・テンプテーション';
  return `${ATTRS[x]?.label ?? x}と${ATTRS[y]?.label ?? y}のサンドイッチ`;
}

export function rubLabelOf(attrs) {
  const [x, y] = attrs;
  if (x === y) return RUB[x]?.verb ?? 'こすり合わせ';
  if (x === 'mouth' || y === 'mouth') return `${ATTRS[x === 'mouth' ? y : x]?.label ?? ''}へのキス`;
  return `${ATTRS[x]?.label}と${ATTRS[y]?.label}のこすり合わせ`;
}

// 組のみんな（はじめの二人＋加わってきた子）
export function membersOf(pair) {
  return [pair.a, pair.b, ...(pair.extra ?? [])];
}

export class PairBonds {
  /** @param {import('./combat.js').Combat} combat */
  constructor(combat) {
    this.combat = combat;
    this.active = [];   // { a, b, attrs, elapsed, stage, pulse, speed }
  }

  get B() {
    return this.combat.B.pairBond;
  }

  reset() {
    for (const pair of this.active) for (const u of membersOf(pair)) u.bonding = null;
    this.active = [];
  }

  eligible(u) {
    const c = this.combat;
    if (u.kind !== 'enemy' || u.hp <= 0 || u.bonding || u.allyRub || u.stunTurns > 0 || u.pendingSkill || u.npcHold || c.kitBusy?.(u)) return false;   // 冒険者を吸っている子・看板を構えている子は、こすり合わせない
    if (c.girlNoRub?.(u)) return false;   // むちむちギャル：時間を稼ぐ側
    if (RUB_BUSY.has(u.intent?.kind)) return false;   // 必殺技などを予告している子は、裏のこすり合わせで取りやめさせない（予告どおりに動く）
    if (c.bound?.binders.some((b) => b.unit === u)) return false;
    const hero = c.exp.hero;
    const d = chebyshev(u.tx, u.ty, hero.tx, hero.ty);
    // 主人公のすぐ隣にいる敵は、こすり合わせより主人公を狙う。見えていなくても、裏で始まる
    return d >= 2 && d <= this.B.range;
  }

  /**
   * 隣り合った敵の二人組が、こすり合わせを始めるか判定する。
   * @param {number} chanceScale 判定の頻度に合わせた確率の倍率（拘束中は細かく呼ぶので小さくする）
   */
  tryStart(chanceScale = 1) {
    const c = this.combat;
    if (c.defeated) return null;
    const units = c.exp.units.filter((u) => this.eligible(u));
    // 隣にいる子が、いまのこすり合わせに加わってくる（4人まで）
    for (const pair of this.active) {
      const members = membersOf(pair);
      if (members.length >= (this.B.maxMembers ?? 2)) continue;
      const cand = units.find((u) => members.some((m) => chebyshev(u.tx, u.ty, m.tx, m.ty) === 1 && this.reach(u, m)));
      if (!cand) continue;
      const same = charmAttrsOf(cand.speciesId).includes(pair.attrs[0]) && pair.attrs[0] === pair.attrs[1];
      if (Math.random() < (this.B.joinChance ?? 0) * chanceScale * (same ? this.B.joinSameAttrMul ?? 1 : 1)) return this.join(pair, cand);
    }
    const hallK = c.floorCfg?.() ?? {};   // 大広間の宴：こすり合わせが、あちこちで
    if (this.active.length >= this.B.maxActive + (hallK.rubMaxActiveAdd ?? 0)) return null;
    if ((this.startCooldown ?? 0) > 0 && !hallK.rubMul) return null;   // 始まったばかり：しばらくは、ほかの二人は始めない
    // 敵が多いほど、起こりにくい（crowdRef 人までは そのまま。それより多いと、人数の比の crowdPow 乗）
    const crowd = Math.min(1, ((this.B.crowdRef ?? 99) / Math.max(1, c.exp.units.filter((u) => u.kind === 'enemy').length)) ** (this.B.crowdPow ?? 1));
    // 隣り合う組を集めて、1 組だけ選び、1 回だけ振る（敵が多くて隣り合う組が多くても、起こりやすくならない）
    const cands = [];
    for (const a of units) {
      for (const b of units) {
        if (a === b || a.id > b.id) continue;
        if (chebyshev(a.tx, a.ty, b.tx, b.ty) !== 1 || !this.reach(a, b)) continue;   // 2026-12-09：高台の上と下では、こすり合わせない
        if ((a.bondDoneWith ?? []).includes(b.id) || c.duetPair?.(a, b)) continue;   // duetPair：主人公の近くで「重ね看板」を組める二人は、そちらを（水の都）
        cands.push([a, b]);
      }
    }
    if (cands.length) {
      const [a, b] = cands[Math.floor(Math.random() * cands.length)];
      {
        // 同じ子どうしが、いちばん始めやすい。違う子どうしは、関連・同じ部位なら少し、それ以外は起こりにくい
        const [x, y] = rubAttrsOf(a.speciesId, b.speciesId);
        const mul = a.speciesId === b.speciesId ? this.B.sameSpeciesMul
          : sharedGroup(a.speciesId, b.speciesId) ? this.B.relatedMul
            : x === y ? this.B.sameAttrMul : this.B.otherMul;
        const chance = (c.bound ? this.B.bindStartChance : this.B.startChance) * chanceScale * mul * (hallK.rubMul ?? 1) * crowd * (rubComboOf(a.speciesId, b.speciesId) ? this.B.comboRub?.startMul ?? 1 : 1);   // 組み合わせの二人は、始めやすい
        if (Math.random() >= chance) return null;
        return this.start(a, b);
      }
    }
    return null;
  }

  start(a, b, opts = {}) {
    const c = this.combat;
    const attrs = rubAttrsOf(a.speciesId, b.speciesId);
    const known = c.p.pairBonds?.[pairKey(a.speciesId, b.speciesId)]?.completed ?? 0;
    const twin = a.speciesId === b.speciesId;
    const fx = rubEffectOf(attrs, c.B);
    const pair = {
      a, b, attrs, fx, elapsed: 0, stage: 0, pulse: 0, twin, mock: Boolean(opts.mock), mockStacks: 0, afterglow: Boolean(opts.afterglow),
      // 前に絆を結んだことのある二人は、慣れていて早い。同じ子どうしは、もっと早い
      speed: (1 + Math.min(this.B.familiarSpeedCap, known * this.B.familiarSpeedPerBond)) * (twin ? this.B.twinSpeedMul : 1) * fx.speed
    };
    // 組み合わせの二人（2026-11-29）：速く・強く・派手に
    pair.combo = rubComboOf(a.speciesId, b.speciesId);
    if (pair.combo) {
      comboBoostFx(pair, c.B);
      pair.speed *= this.B.comboRub?.speedMul ?? 1;
    }
    pair.baseSpeed = pair.speed;
    pair.baseFxSpeed = fx.speed;
    a.bonding = pair;
    b.bonding = pair;
    a.intent = null;   // こすり合わせを始めた子の行動予告は消す
    b.intent = null;
    a.setDir(b.tx - a.tx, b.ty - a.ty);
    b.setDir(a.tx - b.tx, a.ty - b.ty);
    this.active.push(pair);
    this.startCooldown = this.B.startCooldownSec ?? 0;
    c.emit('anim', { unit: a, tag: 'skill_sexyPose' });
    c.emit('anim', { unit: b, tag: 'skill_sexyPose' });
    c.emit('se', { id: 'pairStart', tx: a.tx, ty: a.ty });
    if (opts.extraSec) pair.extraSec = opts.extraSec;
    c.emit('log', 'pairStart', { a: a.name, b: b.name, act: rubLabelOf(attrs), sec: Math.round(this.remainingSec(pair)) });
    const mid = this.mid(pair);
    const ta = c.theme(a);
    const tb = c.theme(b);
    c.fx({ type: 'glyph', x: mid.x, y: mid.y + 46, style: 'heart', color: ta.main, sub: tb.main, r: 56, life: 1.6, spin: 1 });
    c.fx({ type: 'callout', x: mid.x, y: mid.y + 50, text: pair.afterglow ? pickLine(['ねえ……さっきの、分けっこしよ♡', '吸ったばっかりの、まだあったかいよ？ 半分あげる']) : pair.mock ? pickLine(['ねえ、目の前でしちゃお♡ どうせ止めないし', '見てるだけの人の前で、しよっか♡', 'ねえ、見せつけちゃお。どうせ動けないもん']) : twin ? 'わたしどうし……ぴったり重なるね♡' : known ? pickLine(['また、しよ……？♡', 'ねえ、この前のつづき……', 'いつもの、しよ？']) : pickLine(['ねぇ……しよ？♡', 'ねえ、ちょっとこっち来て？', 'ふたりで、くっついちゃお', 'ねえ、いいこと、しよ？']), color: ta.main, size: 22, life: 1.4 });
    if (pair.mock) {
      // なめられている：攻撃すればすぐやめさせられる、と分かるように
      const hb = c.body(c.exp.hero);
      c.fx({ type: 'callout', delay: 0.6, x: hb.x, y: c.head(c.exp.hero).y - 80, text: '（目の前で……なめられている。攻撃すれば、やめさせられる）', color: '#ffd6ec', size: 15, life: 2.4 });
      c.emit('log', 'mockRub', { a: a.name, b: b.name });
      c.later(1.2, () => { if (this.active.includes(pair)) c.speak(b, MOCK_LINES[0]); });
    }
    c.later(0.8, () => {
      if (!this.active.includes(pair)) return;
      c.fx({ type: 'callout', x: mid.x, y: mid.y + 50, text: pickLine(['いいよ……♡', 'うん……しよ', 'ふふ、いいよ？', '待ってた♡']), color: tb.main, size: 22, life: 1.4 });
    });
    if (pair.combo) {
      const E = pair.combo;
      c.fx({ type: 'callout', delay: 0.3, x: mid.x, y: mid.y - 130, text: `組み合わせのこすり合わせ「${E.name}」`, color: '#ff4fa3', size: 24, life: 2.4, wobble: 0.08 });
      c.fx({ type: 'swirl', x: mid.x, y: mid.y - 30, shapes: E.shapes ?? ['heart'], colors: [ta.main, tb.main, '#ffd6ec'], count: 26, r0: 130, r1: 10, turns: 1.2, life: 1.1, size: [6, 11], glow: true });
      c.fx({ type: 'wash', color: ta.main, alpha: 0.16, mode: 'edge', life: 1.0, inSec: 0.1 });
      c.later(1.0, () => { if (this.active.includes(pair)) c.speak(a, E.intro?.[0] ?? 'ねえ、いつものあれ……♡'); });
      c.emit('log', 'girlNote', { text: `${a.name}と${b.name}は、組み合わせ「${E.name}」の二人……こすり合わせが速く、強い。間に入る印（♡）を踏むと、挟まれる` });
    }
    // 部位ごとの効果を見せる
    if (fx.labels.length) {
      c.later(1.4, () => {
        if (!this.active.includes(pair)) return;
        c.fx({ type: 'callout', x: mid.x, y: mid.y + 92, text: fx.shorts.join('／'), color: '#ffd6ec', size: 15, life: 2.4 });
      });
      c.emit('log', 'pairAttrEffect', { a: a.name, b: b.name, act: rubLabelOf(attrs), effect: fx.labels.join('／') });
    }
    return pair;
  }

  // 組の効果を、人数と同じ部位の人数から決め直す
  refreshGroup(pair) {
    const members = membersOf(pair);
    const main = pair.attrs[0];
    const same = pair.attrs[0] === pair.attrs[1];
    const sameN = same ? members.filter((u, i) => i < 2 || (u.rubAttr ?? null) === main).length : 1;
    pair.sameN = sameN;
    pair.fx = rubEffectOf(pair.attrs, this.combat.B, sameN);
    comboBoostFx(pair, this.combat.B);
    pair.groupMul = 1 + (this.B.memberDrainPer ?? 0) * (members.length - 2);
    pair.speed = (pair.baseSpeed ?? pair.speed) * (pair.fx.speed / (pair.baseFxSpeed ?? 1)) * (1 + (this.B.memberSpeedPer ?? 0) * (members.length - 2));
  }

  join(pair, u) {
    const c = this.combat;
    pair.extra ??= [];
    pair.extra.push(u);
    u.bonding = pair;
    u.intent = null;
    const attrs = charmAttrsOf(u.speciesId);
    u.rubAttr = attrs.includes(pair.attrs[0]) ? pair.attrs[0] : attrs[0];
    const mid = this.mid(pair);
    u.setDir(Math.sign(Math.round(mid.x) - c.body(u).x), Math.sign(Math.round(mid.y) - c.body(u).y));
    this.refreshGroup(pair);
    const n = membersOf(pair).length;
    const same = u.rubAttr === pair.attrs[0] && pair.attrs[0] === pair.attrs[1];
    c.emit('anim', { unit: u, tag: 'skill_sexyPose' });
    c.emit('se', { id: 'pairStart', tx: u.tx, ty: u.ty });
    const th = c.theme(u);
    c.fx({ type: 'callout', x: mid.x, y: mid.y + 76, text: `${u.name}も♡ ${n}人がかり`, color: th.main, size: 20, life: 1.6 });
    c.fx({ type: 'burst', x: c.body(u).x, y: c.head(u).y, shapes: ['heart', 'heartLine'], colors: [th.main, th.glow], count: 14, speed: [60, 160], size: [5, 9], life: 0.9, gravity: -40, glow: true });
    c.later(0.4, () => { if (c.exp.units.includes(u)) c.speak(u, same ? pickLine(['わたしのも、いっしょに……♡', '同じところどうし、三人で重ねちゃお', 'ほら、わたしのも足したら、もっとすごいよ？']) : pickLine(['ずるーい、わたしもまぜて♡', 'ふたりだけで楽しんでるの？ わたしも入れて', 'ねえ、ひとり増えても、いいでしょ？', 'あっ、いいなぁ……わたしも、しちゃお♡'])); });
    c.emit('log', 'pairJoin', { name: u.name, n, same: same ? `同じ${ATTRS[u.rubAttr]?.label ?? ''}どうし・効果が上がる` : '' });
    return pair;
  }

  mid(pair) {
    const c = this.combat;
    const pa = c.body(pair.a);
    const pb = c.body(pair.b);
    return { x: (pa.x + pb.x) / 2, y: (pa.y + pb.y) / 2 };
  }

  // 毎フレーム（ポーズ中は dt = 0）
  update(dt) {
    if (!(dt > 0)) return;
    const c = this.combat;
    // 裏でも、ときどき始まる（主人公のターンを待たない）
    this.bgTimer = (this.bgTimer ?? 0) + dt;
    if ((this.startCooldown ?? 0) > 0) this.startCooldown -= dt;
    if (this.bgTimer >= 1) {
      this.bgTimer -= 1;
      this.tryStart(this.B.backgroundStartScale ?? 0.2);
    }
    if (!this.active.length) return;
    for (const pair of [...this.active]) {
      if (!c.exp.units.includes(pair.a) || !c.exp.units.includes(pair.b)) {
        this.stop(pair, 'gone');
        continue;
      }
      // 2026-12-08：二人が離れた（運び技・引きずりなどで、ターンの外に動いた）：そこで終わる（離れたまま「こすり合わせ」が出ていた）
      if (chebyshev(pair.a.tx, pair.a.ty, pair.b.tx, pair.b.ty) > 2 || !this.reach(pair.a, pair.b, 2)) {   // 2026-12-09：段差で上と下に分かれた（飛び降りた・運ばれた）も
        this.stop(pair, 'apart');
        continue;
      }
      // 加わった子がいなくなった・拘束に加わった：その子だけ抜ける
      if (pair.extra?.length) {
        const left = pair.extra.filter((u) => !c.exp.units.includes(u) || c.bound?.binders.some((b) => b.unit === u));
        if (left.length) {
          for (const u of left) if (u.bonding === pair) u.bonding = null;
          pair.extra = pair.extra.filter((u) => !left.includes(u));
          this.refreshGroup(pair);
        }
      }
      // はじめの二人のどちらかが拘束に加わったら、そこで終わる
      if (c.bound?.binders.some((b) => b.unit === pair.a || b.unit === pair.b)) {
        this.stop(pair, 'joined');
        continue;
      }
      // 見えていなくても、どんなときでも裏で進む（見せつけの吸収は、見えているときだけ）
      // 見とれていると、こすり合わせが早く進む（gazeTick）
      const gz = pair.gazeK ?? 0;
      const unlimited = Boolean(c.rubUnlimited?.());   // むちむちギャルの「このままでいいの？」：時間の制限なし
      pair.elapsed += dt * pair.speed * (1 + (this.B.gaze?.speedBonus ?? 0) * gz) * (c.stallMul?.() ?? 1);   // 時間稼ぎ：むちむちギャルに責められているあいだ、速く進む
      pair.pulse += dt;
      if (pair.pulse >= this.B.pulseSec) {
        pair.pulse -= this.B.pulseSec;
        this.rubPulse(pair);
      }
      if (!pair.sandwichHinted && c.sandwichTile?.(pair)) { pair.sandwichHinted = true; c.sandwichHint?.(pair); }   // 間に入る印が、はじめて見えた：説明（combatSandwich.js）
      const stages = this.B.stages;
      while (pair.stage < stages.length && pair.elapsed >= stages[pair.stage]) {
        pair.stage += 1;
        this.applyStage(pair, pair.stage);
      }
      this.overtimeTick(pair, dt, unlimited);   // 見とれて延びた秒数：二人がぐんぐん強くなる（制限なしのあいだは、上限も無い）
      if (pair.elapsed >= this.durOf(pair) && !unlimited && !pair.sandwiching) this.complete(pair);   // 挟まれているあいだは、イベントの終わりで完遂（combatSandwich.js）
    }
  }

  /**
   * 見せつけの延長（見とれて延びた秒数。ふつうの長さ durationSec を超えたところから）：
   *   beatSec ごとに、組のみんなのレベル +levelPerBeat・最大HP ×hpMulPerBeat（全回復）・完遂の強化 +powerPerBeat
   */
  //   unlimited：時間の制限なし（むちむちギャルの「このままでいいの？」）。見とれていなくても延び、回数の上限も無い
  overtimeTick(pair, dt, unlimited = false) {
    const O = this.B.gaze?.overtime;
    if (!O || (!(pair.extraSec > 0) && !unlimited) || pair.elapsed < this.B.durationSec) return;
    const c = this.combat;
    pair.overtimeT = (pair.overtimeT ?? 0) + dt * pair.speed;
    if (pair.overtimeT < O.beatSec || (!unlimited && (pair.overtimeBeats ?? 0) >= O.maxBeats)) return;
    pair.overtimeT -= O.beatSec;
    pair.overtimeBeats = (pair.overtimeBeats ?? 0) + 1;
    const members = membersOf(pair);
    for (const u of members) {
      enemyLevelUp(u, O.levelPerBeat, c.B);
      u.maxHp = Math.round(u.maxHp * O.hpMulPerBeat);
      u.hp = u.maxHp;
    }
    pair.overtimePower = (pair.overtimePower ?? 0) + O.powerPerBeat;
    if (c.bound || c.defeated) return;
    const seen = c.exp.map.isVisible(pair.a.tx, pair.a.ty) || c.exp.map.isVisible(pair.b.tx, pair.b.ty);
    if (!seen) return;
    const mid = this.mid(pair);
    const th = c.theme(pair.a);
    const n = pair.overtimeBeats;
    c.fx({ type: 'ring', x: mid.x, y: mid.y - 20, r: 70 + 14 * n, color: '#ff2d86', width: 5, alpha: 0.85, life: 0.7 });
    c.fx({ type: 'burst', x: mid.x, y: mid.y - 30, shapes: ['heart', 'star'], colors: ['#ff2d86', th.main, '#ffd36b'], count: 14 + 2 * n, speed: [60, 180], size: [4, 9], life: 0.8 });
    c.fx({ type: 'callout', x: mid.x, y: mid.y - 120 - 6 * Math.min(4, n), text: `見せつけの延長 ${n}：もっと強くなる♡ HP ×${O.hpMulPerBeat}`, color: '#ff2d86', size: 18 + Math.min(6, n), life: 1.4, wobble: 0.06 });
    c.emit('se', { id: 'pairStage', tx: pair.a.tx, ty: pair.a.ty, gain: 0.6 + 0.05 * n });
    if (n === 1) c.emit('log', 'note', { text: `${pair.a.name}と${pair.b.name}の見せつけが延びた……見とれている間、二人がぐんぐん強くなっていく` });
  }

  // 4 秒ごとの「ぐっ」：見えていれば、見ているだけで MP と経験値が二人へ流れ込む。まわりの敵にも熱が伝わる
  watchDrain(pair, k) {
    const c = this.combat;
    const W = this.B;
    if (c.bound || c.defeated) return;
    const seen = c.exp.map.isVisible(pair.a.tx, pair.a.ty) || c.exp.map.isVisible(pair.b.tx, pair.b.ty);
    if (!seen) return;
    const hero = c.exp.hero;
    const hb = c.body(hero);
    const hy = c.head(hero).y;
    const mid = this.mid(pair);
    const ta = c.theme(pair.a);
    const tb = c.theme(pair.b);
    const twin = (pair.twin ? W.twinMul : 1);
    const ef = pair.fx ?? rubEffectOf(pair.attrs, c.B);
    const lvK = unitsLevelDrainMul(membersOf(pair), c.B) * (pair.groupMul ?? 1);   // 敵のレベル・人数
    // なめた擦り付け：目の前で見入るほど、吸われる量が増えていく
    const MK = c.B.mockRub;
    const mock = (pair.mock ? MK.drainMul * (1 + MK.stackPerPulse * pair.mockStacks) : 1) * (1 + (W.gaze?.drainMul ?? 0) * (pair.gazeK ?? 0));   // 見とれていると、もっと吸われる
    if (pair.mock) this.mockPulse(pair);
    if ((pair.gazeK ?? 0) > 0.2 && W.gaze?.densityPerPulse) {
      const dg = c.addDensity(W.gaze.densityPerPulse * pair.gazeK);
      c.densityPopup(dg, 1 + pair.gazeK);
    }
    // 押し付けた瞬間の衝撃：画面がピンクに脈打ち、波が主人公まで届く
    c.fx({ type: 'wash', color: ta.main, alpha: 0.08 + 0.12 * k, mode: 'edge', life: 0.6, inSec: 0.05 });
    c.fx({ type: 'ring', x: mid.x, y: mid.y - 20, r: 80 + 80 * k, color: tb.main, width: 4, alpha: 0.5, life: 0.8 });
    if (pair.twin) c.fx({ type: 'callout', x: mid.x, y: mid.y + 108, text: '双子の共鳴♡', color: ta.main, size: 18, life: 1.0 });
    const hs = c.hs;
    const mp = Math.min(c.mpRoom(), c.afterglowCut(Math.round(c.B.battle.mpDrainBase * W.watchMpRate * (1 + k) * twin * mock * ef.mp * lvK * c.defMul({ soft: true }))));
    hs.mp -= mp;
    const res = c.drainHeroExp(W.watchExpRate * (1 + k) * twin * mock * ef.exp * lvK);
    if (mp + res.lost > 0) {
      c.fx({ type: 'flow', from: { x: hb.x, y: hy + 6 }, to: { x: mid.x, y: mid.y - 30 }, shapes: ['heart', 'heartLine', 'dot'], colors: [ta.main, tb.main, '#b85cff'], count: 10 + Math.round(10 * k), size: [4, 8], life: 0.8, glow: true });
      if (res.lost > 0) c.fx({ type: 'damage', delay: 0.3, x: hb.x, y: hy - 30, text: `EXP -${res.lost}`, style: 'exp' });
      else if (mp > 0) c.fx({ type: 'damage', delay: 0.3, x: hb.x, y: hy - 30, text: `我慢 -${mp}`, style: 'mp' });
      const mem = membersOf(pair);
      if (res.units > 0) for (const u of mem) c.later(0.6, () => c.gainDrainExperience(u, res.units / mem.length));
    }
    // 熱の伝染：まわりの敵も火照って、主人公のもとへ寄ってくる
    let heated = 0;
    for (const u of c.exp.units) {
      if (u.kind !== 'enemy' || membersOf(pair).includes(u) || u.lured) continue;
      if (Math.min(chebyshev(u.tx, u.ty, pair.a.tx, pair.a.ty), chebyshev(u.tx, u.ty, pair.b.tx, pair.b.ty)) > W.heatRange + ef.heat) continue;
      u.lured = true;
      heated += 1;
      c.fx({ type: 'burst', x: c.body(u).x, y: c.head(u).y, shapes: ['heart'], colors: [c.theme(u).main], count: 6, speed: [40, 100], size: [4, 7], life: 0.7, gravity: -40 });
    }
    if (heated && !pair.heatTold) {
      pair.heatTold = true;
      c.fx({ type: 'callout', x: hb.x, y: hy - 70, text: '（まわりの子まで、火照ってきた……）', color: '#ff9fd0', size: 18, life: 1.6 });
      c.emit('log', 'pairHeat', { a: pair.a.name, b: pair.b.name, n: heated });
    }
  }

  // なめた擦り付けの4秒ごと：見入るほど深くはまっていく
  mockPulse(pair) {
    const c = this.combat;
    const MK = c.B.mockRub;
    pair.mockStacks += 1;
    const hero = c.exp.hero;
    const hb = c.body(hero);
    const hy = c.head(hero).y;
    const mid = this.mid(pair);
    for (const u of [pair.a, pair.b]) {
      const condId = conditionOfRace(u.speciesId);
      if (condId) c.handleEvents(c.conditions.gain(condId, MK.condGain * pair.mockStacks, { floorKey: c.floorKey() }), u, null);
    }
    c.handleEvents(c.conditions.addStatus('gazeLocked', 2), pair.a, null);
    c.fx({ type: 'callout', x: hb.x, y: hy - 70, text: `（見入ってしまう……×${pair.mockStacks}）`, color: '#ff9fd0', size: 16 + 3 * Math.min(4, pair.mockStacks), life: 1.4 });
    c.fx({ type: 'flow', from: { x: mid.x, y: mid.y - 30 }, to: { x: hb.x, y: hy + 4 }, shapes: ['heart', 'heartLine'], colors: [c.theme(pair.a).main, '#ffd6ec'], count: 8 + 4 * pair.mockStacks, size: [4, 8], life: 0.7, glow: true });
    const who = pair.mockStacks % 2 ? pair.a : pair.b;
    c.speak(who, MOCK_LINES[Math.min(MOCK_LINES.length - 1, pair.mockStacks)]);
    if (pair.mockStacks === MK.stingAt) {
      c.fx({ type: 'wash', color: '#c2006b', alpha: 0.3, mode: 'edge', life: 1.2 });
      c.fx({ type: 'callout', delay: 0.4, x: hb.x, y: hy - 110, text: '止められたのに、見入ってしまった……', color: '#ff2d86', size: 22, life: 1.8 });
      c.fallSting(0.8);
      // カモだと、もっと確信される
      c.emit('learning', recordMarkEvent(c.p, pair.a.speciesId, 'beatenDown', c.B));
      c.emit('learning', recordMarkEvent(c.p, pair.b.speciesId, 'beatenDown', c.B));
    }
  }

  // 主人公の弱点（いちばん耐性の低い部位）と、「カモ」だという噂を教え合う。二人とも、その部位を責める技が強くなる（永続）
  shareWeakness(pair) {
    const c = this.combat;
    const W = this.B;
    // 教え合うのは、いまこすり合わせている部位の弱さ（足どうしなら足）。違う部位どうしなら、主人公が弱いほう
    const attrs = [...new Set(pair.attrs)];
    const attr = attrs.reduce((best, a) => (c.eco.resistanceOf(a) < c.eco.resistanceOf(best) ? a : best), attrs[0]);
    const steps = (pair.fx ?? rubEffectOf(pair.attrs, c.B)).weakSteps;
    const label = ATTRS[attr]?.label ?? attr;
    let learned = false;
    for (const u of membersOf(pair)) {
      const m = memoryOf(c.p, u.speciesId);
      m.weakShared ??= {};
      if ((m.weakShared[attr] ?? 0) < W.weakShareMax) {
        m.weakShared[attr] = Math.min(W.weakShareMax, (m.weakShared[attr] ?? 0) + steps);
        learned = true;
      }
    }
    pair.sharedAttr = attr;
    pair.sharedAge = 0;
    const [teller, listener] = Math.random() < 0.5 ? [pair.a, pair.b] : [pair.b, pair.a];
    const lines = WEAK_LINES[attr] ?? WEAK_LINES.mouth;
    const pick = pickLine(lines);
    c.later(0.3, () => { if (c.exp.units.includes(teller)) c.speak(teller, pick[0]); });
    c.later(1.6, () => { if (c.exp.units.includes(listener)) c.speak(listener, pick[1]); });
    // カモの噂：カモ度の高い子が、もう一人に教える
    const sa = getMarkScore(c.p, pair.a.speciesId);
    const sb = getMarkScore(c.p, pair.b.speciesId);
    const [hi, lo] = sa >= sb ? [pair.a, pair.b] : [pair.b, pair.a];
    if (markTier(Math.max(sa, sb), c.B) !== 'stranger' && pair.a.speciesId !== pair.b.speciesId) {
      c.emit('learning', recordMarkEvent(c.p, lo.speciesId, 'beatenDown', c.B));
      c.later(2.8, () => { if (c.exp.units.includes(hi)) c.speak(hi, pickLine(KAMO_RUMOR)); });
      c.emit('log', 'kamoRumor', { a: hi.name, b: lo.name });
    }
    const mid = this.mid(pair);
    c.fx({ type: 'callout', se: ['sweetWhisper', 0.9], x: mid.x, y: mid.y + 92, text: `弱点「${label}」を教え合っている……`, color: '#ff4fa3', size: 18, life: 2.0, rise: 8 });
    c.fx({ type: 'flow', from: { x: mid.x, y: mid.y - 60 }, to: c.head(c.exp.hero), shapes: ['heartLine', 'dot'], colors: ['#ff4fa3', '#ffd6ec'], count: 8, size: [3, 6], life: 0.8 });
    if (learned) c.emit('log', 'weakShared', { a: pair.a.name, b: pair.b.name, attr: label });
    c.emit('persist');
  }

  /**
   * 見とれている（カーソルを合わせ続けている）。毎フレーム呼ぶ。pair が null なら、見とれていない
   * デメリット：MP が少しずつ抜ける・こすり合わせが早く進む・見せつけの吸収が増える・二人の蓄積デバフが溜まる
   */
  gazeTick(pair, k, dt) {
    const c = this.combat;
    const G = this.B.gaze;
    for (const pr of this.active) if (pr !== pair) pr.gazeK = Math.max(0, (pr.gazeK ?? 0) - dt * 2);
    if (!pair || !this.active.includes(pair) || c.bound || c.defeated) return;
    pair.gazeK = Math.max(pair.gazeK ?? 0, k);
    const hs = c.hs;
    const hero = c.exp.hero;
    const hb = c.body(hero);
    const hy = c.head(hero).y;
    const mid = this.mid(pair);
    // はじめて見とれた：一言とログ
    if (!pair.gazedOnce) {
      pair.gazedOnce = true;
      pair.extraSec = (pair.extraSec ?? 0) + (G.addSec ?? 0);   // 見とれた：そのぶん長く見せつけられる
      c.fx({ type: 'callout', x: hb.x, y: hy - 90, text: `（目が……離せない……♡）　こすり合わせ +${G.addSec}秒（延びたぶん、二人が強くなる）`, color: c.theme(pair.a).main, size: 20, life: 2.0 });
      c.fx({ type: 'callout', delay: 0.3, x: mid.x, y: mid.y + 108, text: `+${G.addSec}秒♡`, color: '#ff2d86', size: 28, life: 1.6, wobble: 0.1 });
      c.emit('log', 'pairGaze', { a: pair.a.name, b: pair.b.name });
      c.emit('se', { id: 'heartPop', gain: 0.8 });
      c.later(0.4, () => { if (this.active.includes(pair)) c.speak(pair.b, pickLine(['ふふ、じーっと見てる♡ ……もっと見せてあげよっか', 'あ、目が合った。止めないんだ？', '見てるあいだ、ずっと続けちゃうよ？', 'うらやましいって顔、してる♡', '止めるなら、いまのうちだよ？ ……ふふ、見てるだけかぁ'])); });
    }
    // 見とれている隙に、ほかの子たちも寄ってきて、こすり合わせを始める
    if (G.lureEverySec && k >= (G.lureMinK ?? 0.5)) {
      pair.lureT = (pair.lureT ?? G.lureFirstSec ?? G.lureEverySec) - dt;
      if (pair.lureT <= 0) pair.lureT = (this.gazeLure() ? G.lureEverySec : G.lureRetrySec ?? 1);
    }
    // MP が少しずつ抜けて、二人へ
    pair.gazeMpCarry = (pair.gazeMpCarry ?? 0) + hs.maxMp * G.mpPerSec * (0.5 + 0.5 * k) * dt * c.defMul({ soft: true });
    const mp = Math.min(c.mpRoom(), c.afterglowCut(Math.floor(pair.gazeMpCarry)));
    if (mp > 0) {
      pair.gazeMpCarry -= mp;
      hs.mp -= mp;
    }
    // 経験値も、少しずつ抜けていく
    if (G.expPerSec) {
      const res = c.drainHeroExp(G.expPerSec * k * dt, { quiet: true });   // じーっと、音を立てずに
      if (res.lost > 0) { const mem = membersOf(pair); for (const u of mem) c.gainDrainExperience(u, res.units / mem.length); }
    }
    // 経験値が濃くなる（MP に関係なく）
    if (G.densityPerSec) {
      const dg = c.addDensity(G.densityPerSec * k * dt);
      pair.gazeDensityShown = (pair.gazeDensityShown ?? 0) + dg;
    }
    // 見とれた時間ぶん、完遂したときの強化が大きくなる
    pair.gazeSec = (pair.gazeSec ?? 0) + dt * k;
    // 蓄積デバフ：二人の
    pair.gazeCondCarry = (pair.gazeCondCarry ?? 0) + G.condPerSec * k * dt;
    if (pair.gazeCondCarry >= 0.5) {
      const amt = pair.gazeCondCarry;
      pair.gazeCondCarry = 0;
      for (const u of [pair.a, pair.b]) {
        const cid = conditionOfRace(u.speciesId);
        if (cid) c.handleEvents(c.conditions.gain(cid, amt, { floorKey: c.floorKey() }), u, null);
      }
    }
    // 見とれている印：ハートが主人公から二人へ吸い込まれる
    pair.gazeFxT = (pair.gazeFxT ?? 0) - dt;
    if (pair.gazeFxT <= 0) {
      pair.gazeFxT = 0.7;
      c.fx({ type: 'flow', from: { x: hb.x, y: hy + 4 }, to: { x: mid.x, y: mid.y - 30 }, shapes: ['heart', 'heartLine'], colors: [c.theme(pair.a).main, c.theme(pair.b).main, '#ffd6ec'], count: 6 + Math.round(8 * k), size: [4, 7], life: 0.8, glow: true });
      if ((pair.gazeDensityShown ?? 0) >= 1) {
        c.fx({ type: 'callout', x: hb.x - 70, y: hy - 54, text: `見とれて、経験値が濃くなる +${Math.round(pair.gazeDensityShown)}`, color: '#ffb347', size: 15, life: 1.0, rise: 12 });
        pair.gazeDensityShown = 0;
      }
    }
  }

  /**
   * 見とれている隙に：見えているほかの子どうしが、1歩ずつ寄っていき、隣り合ったらこすり合わせを始める。
   * 何か起きたら true
   */
  gazeLure() {
    const c = this.combat;
    const G = this.B.gaze;
    if (this.active.length >= (G.lureMaxActive ?? this.B.maxActive)) return false;
    const units = c.exp.units.filter((u) => this.eligible(u) && c.exp.map.isVisible(u.tx, u.ty));
    let best = null;
    for (const a of units) {
      for (const b of units) {
        if (a === b || a.id > b.id || (a.bondDoneWith ?? []).includes(b.id)) continue;
        const d = chebyshev(a.tx, a.ty, b.tx, b.ty);
        if (d > (G.lureDist ?? 6)) continue;
        if (!best || d < best.d) best = { a, b, d };
      }
    }
    if (!best) return false;
    const { a, b } = best;
    if (best.d === 1) {
      if (!this.reach(a, b)) return false;   // 高台の上と下：寄れない
      a.intent = null;
      b.intent = null;
      const pair = this.start(a, b, { mock: true });
      c.later(0.5, () => { if (this.active.includes(pair)) c.speak(a, pickLine(['ふふ、見とれてる……♡ わたしたちのも、見て？', 'あっちばっかり見ないで。こっちも、すごいよ？', 'ねえ、見るならわたしたちにして♡', '見とれてるうちに、ふたりで始めちゃお'])); });
      return true;
    }
    // 1歩ずつ寄る（遠いほうが動く。両方とも寄れるなら、二人とも）
    let moved = this.stepCloser(b, a);
    if (best.d > 2) moved = this.stepCloser(a, b) || moved;
    if (moved && !b.lureSpoke) {
      b.lureSpoke = true;
      c.speak(b, pickLine(['ねえ、こっちも……しよ？♡', 'ちょっと待って、いま行くね', 'ねえ、となり空いてるよ？', 'わたしたちも、見せてあげよっか']));
    }
    return moved;
  }

  /** 二人が、高さの上で触れ合えるか（dungeon/levels.js の reachOk）。range：離れていてもよいマス数（離れた組は、間のマスで見ない） */
  reach(a, b, range = 1) {
    const map = this.combat.exp?.map;
    if (!map) return true;
    if (chebyshev(a.tx, a.ty, b.tx, b.ty) > 1) return range > 1 ? Math.abs(standOf(map, a) - standOf(map, b)) <= 1 : false;
    return reachOk(map, a.tx, a.ty, b.tx, b.ty);
  }

  // u を target へ1歩近づける（主人公の隣には入らない。nearHero なら隣も通る）
  stepCloser(u, target, nearHero = false) {
    const c = this.combat;
    const ex = c.exp;
    const hero = ex.hero;
    const cur = chebyshev(u.tx, u.ty, target.tx, target.ty);
    let best = null;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const x = u.tx + dx;
        const y = u.ty + dy;
        if (!ex.walk(x, y) || ex.unitAt(x, y) || chebyshev(x, y, hero.tx, hero.ty) < (nearHero ? 1 : 2)) continue;
        if (dx && dy && (!ex.walk(u.tx + dx, u.ty) || !ex.walk(u.tx, u.ty + dy))) continue;   // 角を斜めに抜けない
        if (!climbOk(ex.map, u.tx, u.ty, x, y)) continue;   // 2026-12-09：段差は、段・梯子からしか上れない
        const d = chebyshev(x, y, target.tx, target.ty);
        if (d >= cur) continue;
        if (!best || d < best.d) best = { x, y, d };
      }
    }
    if (!best) return false;
    u.setDir(best.x - u.tx, best.y - u.ty);
    u.moveTo(best.x, best.y);
    u.intent = null;
    c.emit('unitStep', u);
    return true;
  }

  // その組の長さ（見とれると伸びる）
  durOf(pair) {
    return this.B.durationSec + (pair.extraSec ?? 0);
  }

  progress(pair) {
    return Math.min(1, pair.elapsed / this.durOf(pair));
  }

  remainingSec(pair) {
    return Math.max(0, (this.durOf(pair) - pair.elapsed) / pair.speed);
  }

  // こすり合わせの1回。進むほど派手になる
  rubPulse(pair) {
    const c = this.combat;
    const k = this.progress(pair);
    if (pair.afterglow) c.afterRubShare?.(pair);   // 絶頂のあと：吸った経験値を分け合う
    c.teachRub?.(pair);   // 先輩が後輩に、こすり付け方を教える
    const mid = this.mid(pair);
    const ta = c.theme(pair.a);
    const tb = c.theme(pair.b);
    const look = RUB[pair.attrs[0]] ?? RUB.bust;
    const attrY = { mouth: -56, bust: -26, hand: -10, hip: 0, foot: 30 }[pair.attrs[0]] ?? -20;
    c.fx({ type: 'burst', x: mid.x, y: mid.y + attrY, shapes: look.shapes, colors: [ta.main, tb.main, ta.glow, '#ffd6ec'],
      count: 14 + Math.round(18 * k), speed: [40, 120 + 100 * k], size: [5, 9 + 4 * k], life: 1.2, gravity: -60, glow: true });
    // 4 秒ごとの、ぐっと深まる一回：二人の色の大きな波と、はじけるハート
    c.fx({ type: 'ring', x: mid.x, y: mid.y + attrY, r: 60 + 50 * k, color: tb.main, width: 5, alpha: 0.6 + 0.3 * k, life: 0.7 });
    c.fx({ type: 'burst', delay: 0.25, x: mid.x, y: mid.y + attrY, shapes: ['heart', 'heartLine'], colors: [ta.main, tb.main, '#ff2d86'], count: 10 + Math.round(10 * k), speed: [90, 200], size: [6, 10], life: 0.9, glow: true });
    c.fx({ type: 'ring', x: mid.x, y: mid.y + attrY, r: 18 + 16 * k, squash: pair.attrs[0] === 'bust' ? 0.7 : 1, color: ta.main, width: 3, alpha: 0.5 + 0.3 * k, life: 0.4 });
    {
      const text = pickLine(look.texts);
      c.fx({ type: 'callout', x: mid.x + (Math.random() - 0.5) * 50, y: mid.y + attrY - 40, text, color: Math.random() < 0.5 ? ta.main : tb.main, size: 20 + 10 * k, life: 1.6, wobble: 0.08 });
    }
    c.emit('se', { id: 'pairRub', tx: pair.a.tx, ty: pair.a.ty, gain: 0.6 + 0.5 * k, params: { attr: pair.attrs[0], progress: k } });
    // ときどき、二人の声。進むほど甘くなる
    if (Math.random() < 0.75 + 0.25 * k) {
      const lines = PAIR_LINES[pair.attrs[0]] ?? PAIR_LINES.bust;
      const mem = membersOf(pair);
      const who = mem[Math.floor(Math.random() * mem.length)];
      c.speak(who, lines[Math.min(lines.length - 1, Math.floor(k * lines.length))]);
    }
    // 組み合わせの二人：その組の形が渦を巻き、掛け声
    if (pair.combo) {
      const E = pair.combo;
      c.fx({ type: 'swirl', x: mid.x, y: mid.y + attrY, shapes: E.shapes ?? ['heart'], colors: [ta.main, tb.main, '#ffffff'], count: 14 + Math.round(16 * k), r0: 70 + 50 * k, r1: 8, turns: 1, life: 0.9, size: [5, 10], glow: true });
      c.fx({ type: 'ring', delay: 0.15, x: mid.x, y: mid.y + attrY, r: 100 + 80 * k, color: '#ff4fa3', width: 4, alpha: 0.5 + 0.4 * k, life: 0.8 });
      if (Math.random() < 0.5) c.fx({ type: 'callout', delay: 0.3, x: mid.x, y: mid.y - 110, text: E.chant?.[Math.floor(Math.random() * (E.chant?.length ?? 1))] ?? '♡', color: '#ff4fa3', size: 18 + 8 * k, life: 1.2, wobble: 0.08 });
      if (k > 0.5) c.fx({ type: 'shake', power: 0.3 + 0.4 * k });
    }
    // 見せつけの吸収・熱の伝染・強い演出
    this.watchDrain(pair, k);
    // こすり合わせながら、主人公の弱点を教え合う
    if (Math.random() < Math.min(0.95, this.B.weakShareChance * (pair.fx?.weakChance ?? 1))) this.shareWeakness(pair);
    // 見せつけられて、目が離せない
    if (!c.bound) {
      for (const u of membersOf(pair)) {
        const condId = conditionOfRace(u.speciesId);
        if (condId) c.handleEvents(c.conditions.gain(condId, this.B.watchCondGain * (1 + k) * (pair.fx?.cond ?? 1), { floorKey: c.floorKey() }), u, null);
      }
      if (pair.stage >= 1 && !pair.watched && Math.random() < Math.min(0.9, this.B.watchStatusChance * (pair.fx?.watch ?? 1))) {
        pair.watched = true;
        c.handleEvents(c.conditions.addStatus('feinted', 2), pair.a, null);
        c.emit('log', 'pairWatched', { a: pair.a.name, b: pair.b.name });
        const hb = c.body(c.exp.hero);
        c.fx({ type: 'callout', x: hb.x, y: c.head(c.exp.hero).y - 60, text: '（目が、離せない……♡）', color: c.theme(pair.a).main, size: 22, life: 1.6 });
      }
    }
  }

  applyStage(pair, stage) {
    const c = this.combat;
    const B = this.B;
    const { a, b } = pair;
    const mid = this.mid(pair);
    const ta = c.theme(a);
    if (stage === 1) {
      // 能力上昇：その場でレベルが上がり、技が強くなる
      const gain = Math.round(B.levelGain * (pair.twin ? B.twinMul : 1) * (pair.fx?.levelGain ?? 1));
      for (const u of membersOf(pair)) {
        enemyLevelUp(u, gain, c.B);
        u.bondPower = Math.max(u.bondPower ?? 1, B.powerMul * (pair.twin ? 1.1 : 1));
      }
      c.emit('log', 'pairStage1', { a: a.name, b: b.name });
      c.fx({ type: 'callout', x: mid.x, y: mid.y + 60, text: '能力上昇♡', color: ta.main, size: 22, life: 1.5 });
    } else if (stage === 2) {
      // こすり合わせた部位の技の強化（負け癖は共有しない：負け癖は、主人公が手を出された子にだけつく）
      const shared = 0;
      const changed = [];
      for (const u of membersOf(pair)) {
        u.bondSkillAttrs = [...new Set([...(u.bondSkillAttrs ?? []), ...pair.attrs])];
        u.bondSkillMul = Math.max(u.bondSkillMul ?? 1, B.skillMul);
      }
      c.emit('log', changed.length ? 'pairShareHabit' : 'pairStage2', { a: a.name, b: b.name, stage: shared, names: changed.join('と') });
      if (changed.length) c.deepenDebuff(`lose:${(membersOf(pair).find((u) => u.name === changed[0]) ?? a).speciesId}`, `負け癖の共有・${changed.join('と')}`);
      c.fx({ type: 'callout', x: mid.x, y: mid.y + 60, text: changed.length ? '負け癖、半分こ♡' : `${ATTRS[pair.attrs[0]]?.label ?? ''}の技が強化♡`, color: ta.main, size: 22, life: 1.5 });
      // 組み合わせの二人（2026-11-29）：その組の効果（デバフ・しくみ）が、見ているだけでかかる
      if (pair.combo && !c.bound && c.comboAtom) {
        const combo = { entry: pair.combo, def: { name: pair.combo.name }, a, b, c: null };
        for (const f of pair.combo.fx ?? []) if (['weak', 'meter', 'status', 'density'].includes(f.do)) c.comboAtom(combo, f);
        c.fx({ type: 'callout', delay: 0.4, x: mid.x, y: mid.y + 90, text: `「${pair.combo.name}」の効果が、こちらにまで……`, color: '#ff4fa3', size: 17, life: 1.8 });
      }
    }
    c.emit('se', { id: 'pairStage', tx: a.tx, ty: a.ty });
    c.fx({ type: 'ring', x: mid.x, y: mid.y + 40, r: 70, squash: 0.45, color: ta.main, width: 5, alpha: 0.8, life: 0.6 });
    c.emit('persist');
  }

  complete(pair) {
    const c = this.combat;
    const { a, b } = pair;
    const members = membersOf(pair);
    this.stop(pair, 'complete');
    c.girlEach?.('rubComplete', pair);   // 時間稼ぎが実った（むちむちギャル）
    // 見とれていた時間ぶん、強化が大きくなる
    const gazeK = 1 + (this.B.gaze?.powerPerSec ?? 0) * (pair.gazeSec ?? 0) + (pair.overtimePower ?? 0);   // 見せつけの延長で、さらに
    const power = this.B.completePowerMul * (pair.fx?.unite ?? 1) * gazeK;
    // 2026-11-29：こすり合わせで、組み合わせ技（ユナイト攻撃）は覚えない。強くなるだけ
    for (const u of [a, b]) u.bondPower = Math.max(u.bondPower ?? 1, power * (pair.combo ? this.B.comboRub?.powerMul ?? 1 : 1));
    if (pair.combo) c.comboBondGain?.(pair.combo, 'finish', members);   // 組の絆も深まる
    // 完遂の高揚：組のみんなのレベルが上がり、HP が回復し、しばらく吸う量がさらに上がる
    const lvGain = Math.round((this.B.completeLevelGain ?? 0) * (pair.twin ? this.B.twinMul : 1) * gazeK);
    for (const u of members) {
      if (lvGain > 0) enemyLevelUp(u, lvGain, c.B);
      u.hp = Math.min(u.maxHp, u.hp + Math.round(u.maxHp * (this.B.completeHeal ?? 0)));   // 完遂の高揚で、少し回復
      u.bondFeverUntil = c.exp.turnCount + (this.B.completeFeverTurns ?? 0);
    }
    // 双子の共鳴：同じ子どうしで絆を結ぶと、その種族の吸い方が永続でうまくなる
    if (pair.twin) {
      const m = memoryOf(c.p, a.speciesId);
      if ((m.twinBonds ?? 0) < this.B.twinResonanceMax) {
        m.twinBonds = (m.twinBonds ?? 0) + 1;
        c.emit('log', 'twinResonance', { name: a.name, n: m.twinBonds });
        c.later(2.0, () => c.fx({ type: 'callout', x: this.mid(pair).x, y: this.mid(pair).y - 170, text: `双子の共鳴 ${m.twinBonds}段：吸い方がうまくなった`, color: c.theme(a).main, size: 18, life: 2.0 }));
      }
    }
    const key = pairKey(a.speciesId, b.speciesId);
    c.p.pairBonds ??= {};
    const rec = (c.p.pairBonds[key] ??= { count: 0, completed: 0, lastRun: 0 });
    rec.completed += 1;
    rec.lastRun = c.p.runCount;
    const mid = this.mid(pair);
    const ta = c.theme(a);
    const tb = c.theme(b);
    const name = uniteNameOf(pair.attrs);
    c.emit('log', 'pairComplete', { a: a.name, b: b.name, skill: name });
    c.emit('se', { id: 'pairComplete' });
    c.fx({ type: 'wash', color: ta.main, alpha: 0.22, mode: 'full', life: 1.4 });
    c.fx({ type: 'glyph', x: mid.x, y: mid.y + 46, style: 'heart', color: ta.main, sub: tb.main, r: 80, life: 2.2, spin: 2 });
    c.fx({ type: 'burst', x: mid.x, y: mid.y - 30, shapes: ['heart', 'heart', 'heartLine', 'star'], colors: [ta.main, tb.main, ta.glow, '#ffffff'],
      count: 34, speed: [80, 260], size: [6, 12], life: 1.3, gravity: -40, glow: true });
    c.fx({ type: 'callout', x: mid.x, y: mid.y + 76, text: pair.combo ? `組み合わせの完遂「${pair.combo.name}」` : 'こすり合わせの完遂♡', color: ta.main, size: 30, life: 2.6, wobble: 0.06 });
    void name;
    // 演出の強化：二重の輪・画面いっぱいのハートの雨・高揚の知らせ
    c.fx({ type: 'ring', x: mid.x, y: mid.y - 20, r: 140, color: ta.main, width: 6, alpha: 0.9, life: 1.0 });
    c.fx({ type: 'ring', delay: 0.25, x: mid.x, y: mid.y - 20, r: 220, color: tb.main, width: 4, alpha: 0.7, life: 1.2 });
    c.fx({ type: 'shake', power: 1.0 });
    c.fx({ type: 'hearts', x: mid.x, y: mid.y - 60, count: 24, size: 1.4 });
    c.fx({ type: 'swirl', x: mid.x, y: mid.y - 30, shapes: ['heart', 'heartLine', 'ribbon'], colors: [ta.main, tb.main, '#ffd6ec'], count: 30, r0: 160, r1: 10, turns: 1.6, life: 1.2, size: [6, 11], glow: true });
    c.fx({ type: 'callout', delay: 0.9, x: mid.x, y: mid.y + 124, text: `完遂の高揚♡　HP 全回復・しばらく吸う量 ×${(this.B.completeFeverMul ?? 1).toFixed(2)}`, color: '#ffd36b', size: 18, life: 2.4 });
    c.emit('se', { id: 'climaxExtend', delay: 0.5, gain: 0.9 });
    c.later(0.4, () => {
      if (c.exp.units.includes(a)) c.speak(a, pickLine(['す〜……きっ♡ すきすきすきすき……♡', 'はぁ……♡ いっぱい、混ざっちゃった', 'ん……とけちゃった。ふたりで、ひとつみたい', 'ふたりだと、こんなに早いんだね', 'ね、見てた？ ……ずっと、見てたよね', 'まだ、ぽかぽかしてる♡']));
    });
    c.later(1.2, () => {
      if (c.exp.units.includes(b)) c.speak(b, pickLine(['これで、二人いっしょに……♡ ねえ、次はあなたの番だよ？', 'ぜんぶ見てたよね？ ……次は、あなたで同じこと、しよ', 'ふふ、二人とも強くなっちゃった。止めなかったせいだよ？', '見せつけるの、気持ちよかった♡ 次は、まんなかにあなたを入れて、ね', '止めに来るかなって、ちょっと待ってたのに', 'ふたりぶんの力、どこに使おっか。……決まってるよね♡', '見物料は、あとで、たっぷりもらうね']));
    });
    c.fx({ type: 'callout', delay: 1.6, x: mid.x, y: mid.y + 108, text: `二人とも、強くなった（吸う量 ×${(power * (pair.combo ? this.B.comboRub?.powerMul ?? 1 : 1)).toFixed(2)}）`, color: tb.main, size: 18, life: 1.8 });
    c.fx({ type: 'speedLines', x: mid.x, y: mid.y, color: ta.main, count: 60, alpha: 0.5 });
    c.fx({ type: 'flash', delay: 0.2, color: ta.main, alpha: 0.4 });
    c.emit('pairCompleteCutin', { a, b, attrs: pair.attrs });
    // 加わった子たち：連携の強さ
    for (const u of pair.extra ?? []) u.bondPower = Math.max(u.bondPower ?? 1, power);
    c.emit('persist');
  }

  stop(pair, reason) {
    const c = this.combat;
    this.active = this.active.filter((p) => p !== pair);
    for (const u of membersOf(pair)) {
      if (u.bonding === pair) u.bonding = null;
    }
    // 組のみんなは、すぐにまた同じ相手とは始めない
    const mem = membersOf(pair);
    for (const u of mem) u.bondDoneWith = [...new Set([...(u.bondDoneWith ?? []), ...mem.filter((m) => m !== u).map((m) => m.id)])];
    if (reason === 'interrupted') {
      const mid = this.mid(pair);
      c.emit('log', 'pairInterrupted', { a: pair.a.name, b: pair.b.name });
      c.fx({ type: 'callout', x: mid.x, y: mid.y + 50, text: pair.mock ? pickLine(['あーあ、止められちゃった♡ ……でも、ずっと見てたよね？', '止めるの、ずいぶん遅かったね♡', 'やっと動いた。……見入ってたくせに']) : pickLine(['あんっ、じゃましないでよぉ…！', 'もう、いいところだったのに！', 'ちょっと、なにするの……！', 'やだ、止めないでよ……']), color: c.theme(pair.a).main, size: 18, life: 1.5 });
    }
  }

  // 主人公の攻撃で中断する
  interrupt(u) {
    if (u?.bonding) this.stop(u.bonding, 'interrupted');
    if (u?.allyRub) this.combat.lewdRubStop?.(u, 'interrupted');   // エロ味方とのこすり合わせ（2026-12-10）
  }
}

export function partnerReady(u, units) {
  const p = u.bondPartner;
  return p && units.includes(p) && p.hp > 0 ? p : null;
}

