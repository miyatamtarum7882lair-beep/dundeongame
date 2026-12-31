// File: src/ui/drainAudio.js
// 吸われる音の順番（2026-12-31。docs/se-master.md「ドレイン：3 つの役」）
//   吸われた知らせ（heroExpDrained）を、ひと続きにまとめて、① 吸い上げ → ② その子に届く → ③ 主人公が失う の順に、1 つずつ鳴らす
//   なぜ：前は、吸われるたびに 3〜5 つの音（ぐにっ・吸われた・レベルが下がった・飲みこんだ …）が同じ瞬間に重なり、どれも聞こえなかった
//     ・続けて吸われるあいだは、①だけを、だんだん深く。つぎが来なくなったら（または、ひと続きが長くなったら）、②と③
//     ・ひと続きをくり返すほど、つぎは深い所から始まる。いちばん深い所（n = 3）では、離れずに吸いっぱなしの長い音に変わる
//     ・大きさ（0〜3）は、ひと続きで下がったレベルの割合（data/drainSounds.js の drainTier）。大きいほど、ほかの音がよける（core/seFocus.js）
//   絶頂の拍は、部位ごとの吸い上げ（climaxDrain〜）が①、レベルが下がったときの録音（climaxLevelDown）が③の役。ここは、たまの②と、大きな吸い上げの①だけ
//   画面のことは知らない（鳴らし方・時計・向きは、渡されたもの）。数は balance/audio.js の drain
import { DRAIN_LEN, drainTier, pullLen } from '../data/drainSounds.js';
import { girlBreathOf } from '../data/skillSounds.js';

/** ①と同じ仕事をする、技の側の音 */
const TWIN_PULL = new Set(['bindSuck', 'suctionSwell', 'drainPulse', 'drainGulp']);
/** 敗北の一声のあいだは、鳴らさない：「ひと呼吸の静けさ → ごくん」に、重なる（drainPull は、もう経験値が残っていないのに吸われる波の分） */
const HUSH = new Set(['temptPrelude', 'ultimateCharge', 'girlMock', 'lowMpHeartbeat', 'drainPull']);
const NEVER = -1e9;

export class DrainAudio {
  /**
   * @param {object} o
   * @param {object} o.B
   * @param {(id: string, opts?: object) => void} o.play 音を鳴らす（audio.playSE）
   * @param {(sec: number, fn: () => void) => void} o.later
   * @param {() => number} o.now 秒
   * @param {(unit: object) => object} o.where その子の音の向き（左右・後ろ・距離）
   */
  constructor({ B, play, later, now, where }) {
    Object.assign(this, { B, play, later, now, where });
    this.reset();
  }

  reset() {
    this.P = null;            // いまのひと続き
    this.deep = 0;            // くり返しの深まり（つぎの①が、どの深さから始まるか）
    this.last = NEVER;        // 最後に吸われた時刻
    this.lastHit = NEVER;     // 最後に数えた 1 回
    this.bellAt = NEVER;      // ノードを失った音（webWither。沈む鐘が入っている）の時刻
    this.feastUntil = NEVER;  // ノードを吸った音（webFeast・webWither。3 つの役が、ぜんぶ入っている）が言いきるまで：小さな吸い取りは「ぐにっ」だけ
    this.job = null;          // 鳴らす直前の①（大きさは、鳴る瞬間に決まる）
    this.lastPull = NEVER;
    this.longUntil = NEVER;   // いちばん深い、長い①が鳴り終わる時刻（それまで、つぎの①は「ぐにっ」だけ）
    this.lastTake = NEVER;
    this.restUntil = NEVER;   // ②③が鳴っているあいだは、小さな①は「ぐにっ」だけ
    this.loseUntil = NEVER;
    this.bigUntil = NEVER;    // 大きなドレインの最中（技の側の吸う音は、鳴らさない）
    this.lastMana = NEVER;
    this.overUntil = NEVER;   // 敗北の一声が鳴り終わるまで（そのあいだは、何も鳴らさない）
  }

  get conf() { return this.B.audio.drain; }

  /**
   * 経験値を吸われた。scene：'start' 絶頂の瞬間の大きな吸い上げ・'final' 最後のドレイン／climax：絶頂の最中／quiet：音を立てない減り（レベルが下がったときだけ、③）
   * @param {{ levelsLost?: number, level?: number, attr?: string, sound?: string, quiet?: boolean, scene?: string|null, climax?: boolean }} info
   */
  drained(info) {
    const D = this.conf, t = this.now();
    const lost = info.levelsLost ?? 0;
    if (!D?.enabled || (info.quiet && !lost) || t < this.overUntil) return;
    if (t - this.last > D.forgetSec) this.deep = 0;
    if (!this.busy(t)) this.P = null;          // 終わりの合図が来なかったひと続き（階を移ったときなど）は、引きつがない
    this.last = t;
    const before = (info.level ?? 1) + lost;
    const P = this.P ??= { t0: t, hits: 0, levels: 0, before, tier: 0, who: null, attr: 'all', climax: false, scene: null, pullEnd: t, quiet: true, room: false };
    //   吸った子が得た分まで、主人公の経験値が、同じ瞬間にもう一度減る（音を立てない減り）：1 回と数えて、鳴らす直前の①の大きさに足す
    const twin = P.hits > 0 && t - this.lastHit < 0.012, job = twin && this.job?.P === P ? this.job : null;
    if (!twin) { P.hits += 1; this.lastHit = t; }
    P.levels += lost;
    P.attr = info.sound ?? info.attr ?? P.attr;
    P.climax ||= Boolean(info.climax);
    if (info.soft != null) P.soft = Math.round(info.soft * 3) / 3;   // 柔らかさ（「ぐにっ」の、むにゅ〜きゅっ）。4 通りにまとめる（作り置きを増やしすぎない）
    P.room ||= (info.room ?? 1) > 1;             // 蜜室の中：部屋ごと、いっしょに飲む（②に、低い残りが付く）
    P.quiet &&= Boolean(info.quiet);
    P.scene = info.scene ?? P.scene;
    const S = D.scene[P.scene] ?? null;
    const own = Math.max(drainTier(lost, before, D), info.scene ? S?.tier ?? 0 : 0);   // この 1 回の大きさ
    P.tier = Math.max(P.tier, own, drainTier(P.levels, P.before, D));                  // ひと続きの大きさ
    const over = !S && P.hits > 1 && t - P.t0 >= D.phraseSec;   // ひと続きが長くなった：この拍で、飲みこむ
    if (job) { job.levels += lost; this.grow(job, Math.max(job.s, drainTier(job.levels, job.before, D))); } else if (!over) this.pull(P, own, t, lost, before);
    const wait = Math.max(over ? 0 : S ? S.wait - (t - P.t0) : D.waitSec, P.pullEnd - t);   // ①が鳴り終わってから
    P.due = t + wait;
    const token = P.token = {};
    this.later(wait, () => { if (this.P === P && P.token === token) this.close(); });
  }

  /** ひと続きの最中か */
  busy(t) {
    return Boolean(this.P) && t <= (this.P.due ?? Infinity) + 0.5;
  }

  /** ①の大きさ（と、鳴り終わる時刻） */
  grow(job, s) {
    const L = pullLen(s, job.n);
    Object.assign(job, { s, L });
    this.longUntil = job.n >= 3 ? job.t + L * 0.85 : NEVER;
    job.P.pullEnd = job.t + L * 0.95;
    if (s >= 2) this.bigUntil = Math.max(this.bigUntil, job.P.pullEnd);
  }

  /** ① 吸い上げ */
  pull(P, s, t, levels = P.levels, before = P.before) {
    const D = this.conf;
    if (P.quiet) return;                       // じーっと減っていく分は、音を立てない
    if (P.climax && s < 2) return;             // 絶頂の拍：部位ごとの吸い上げの音（climaxDrain〜）が、①の役
    if (t - this.lastPull < D.pullGapSec) return;
    this.lastPull = t;
    const soft = P.soft == null ? {} : { soft: P.soft };
    if (s < 2 && (t < this.restUntil || t < this.longUntil || t < this.feastUntil)) {   // ②③の最中・吸いっぱなしの最中・ノードを吸われている最中：吸い上げは足さず、いまの「ぐにっ」だけ（吸われた間隔が、そのまま聞こえる）
      this.later(0.012, () => !P.dead && this.play('expSquish', { gain: D.gain.squish, params: { attr: P.attr, big: 0.3, ...soft }, focus: 0 }));
      return;
    }
    const n = Math.min(3, this.deep + P.hits - 1), job = this.job = { P, t, n, levels, before };
    this.grow(job, s);
    // 吸った子は、この知らせのすぐあとに分かる（taker）ので、ひと呼吸だけ待つ
    this.later(0.012, () => {
      if (this.job === job) this.job = null;
      if (!P.dead) this.play('drainPull', { ...this.at(P.who), gain: D.gain.pull[job.s], params: { s: job.s, a: P.attr, n, ...soft, ...(P.climax ? { c: 1 } : {}) }, focus: job.s, hold: job.L });
    });
  }

  /** だれが吸ったか（その子のいる方から鳴らす） */
  taker(unit) {
    if (this.P && unit) this.P.who = unit;
  }

  /** 音を立てない減りが、じつは、この子が吸った分だった（レベルが、その子へ移った） */
  claim(unit, attr = null) {
    const P = this.P, t = this.now();
    if (!P || !unit) return;
    P.who = unit;
    if (attr) P.attr = attr;
    if (!P.quiet) return;
    P.quiet = false;
    this.pull(P, P.tier, t);
  }

  /** ひと続きの終わり：② → ③ */
  close() {
    const D = this.conf, P = this.P, t = this.now();
    this.P = null;
    if (!P) return;
    const s = P.tier, whole = s >= 2 || t >= this.feastUntil;   // whole：②③を鳴らすか（ノードを吸われている最中の、小さな分は、あちらにまかせる）
    const gulp = P.hits >= D.longHits ? Math.max(1, s) : s;   // ②：長く吸ったあとは、量が少なくても、しっかり飲みこむ
    let after = 0;
    const gap = P.climax ? D.climaxTakeSec : gulp >= 1 ? 0 : D.smallTakeSec;
    if (whole && P.who && !P.quiet && (s >= 2 || t - this.lastTake >= gap)) {
      this.lastTake = t;
      after = DRAIN_LEN.take[gulp];
      this.play('drainTake', { ...this.at(P.who), gain: D.gain.take[gulp], params: { s: gulp, b: girlBreathOf(P.who.speciesId), ...(P.room ? { r: 1 } : {}) }, focus: gulp, hold: after });
    }
    //   ③：レベルが下がったときだけ。絶頂のあいだは、射精音の録音（climaxLevelDown）が③の役（同じ高さなので、重ねない）。最後のドレインだけは、録音が鳴り終わったあとに
    if (whole && P.levels > 0 && (!P.climax || P.scene === 'final') && t + after >= this.loseUntil) {
      const L = DRAIN_LEN.lose[s];
      this.loseUntil = t + after + L * 0.9;
      //   沈む鐘は、いつも 1 つ：ノードを失った鐘が鳴っている所では、こちらは鳴らさない
      this.later(after, () => this.play('drainLose', { gain: D.gain.lose[s], dry: true, params: { s, ...(s >= 2 && this.now() - this.bellAt < 3.4 ? { mute: 1 } : {}) }, focus: Math.max(1, s), hold: L * 0.8 }));
      this.restUntil = t + after + L * 0.5;
    } else this.restUntil = t + after * 0.7;
    if (s >= 2) this.bigUntil = Math.max(this.bigUntil, t + after);
    this.deep = Math.min(2, this.deep + 1);
  }

  /** 魔力を吸われた。share：最大魔力のうち、どれだけ（0〜1） */
  mana(unit, share) {
    const D = this.conf, t = this.now();
    if (!D?.enabled || t - this.lastMana < D.manaGapSec || t < this.overUntil) return;
    this.lastMana = t;
    const k = share < 0.08 ? 0 : share < 0.2 ? 1 : share < 0.4 ? 2 : 3;
    //   絶頂の瞬間は、大きな吸い上げが、すぐあとに始まる：主役はそちらなので、魔力のほうが小さくなる
    this.later(0.06, () => { const under = this.now() < this.bigUntil; this.play('manaPull', { ...this.at(unit), gain: D.gain.mana[k] * (under ? D.gain.manaUnder : 1), params: { k }, focus: under ? 0 : Math.min(2, k) }); });
  }

  /** ほかの所から来た音の大きさ（0：鳴らさない）。同じ役の音を、2 つ重ねない */
  gate(id) {
    const t = this.now();
    if (id === 'webWither') this.bellAt = t;
    if (id === 'webFeast' && t > this.feastUntil - 0.9) this.feastUntil = t + 1.9;   // 1 秒以内につづく分は、鳴らない（ui/gameAudio.js の MIN_GAP）
    if (!this.conf?.enabled) return 1;
    if (id === 'drainLast') {   // 敗北の一声：ひと続きは、ここで終わり（この音の中に、3 つの役がぜんぶ入っている）
      if (this.P) this.P.dead = true;
      this.P = null;
      this.bigUntil = this.overUntil = t + 2.4;
      return 1;
    }
    if (t < this.overUntil && HUSH.has(id)) return 0;
    if (id === 'megaDrain') {   // どっと吸う奥義の「ごくっ、ごくっ」：②と同じ仕事なので、②を「大」にして、飲みこむのは 1 回だけ
      if (this.busy(t) && !this.P.quiet) { this.P.tier = Math.max(this.P.tier, 2); return 0; }
      return t < this.restUntil ? 0 : 1;
    }
    if (id.startsWith('climaxDrain')) return t < this.bigUntil ? 0 : 1;
    if (TWIN_PULL.has(id)) return this.busy(t) || t < this.restUntil || t < this.bigUntil || t - this.lastPull < 0.3 ? 0 : 1;   // ひと続きの最中と、②③のあいだは、休む
    if (id === 'expLeak') return this.busy(t) ? 0 : 1;   // 体から漏れる音：吸われているあいだは、③にまかせる（ぜんぶ、うもれていた）
    return 1;
  }

  /** その子のいる方から。遠くても、はっきり（届いたことは、いつも聞こえる） */
  at(unit) {
    if (!unit) return { pan: 0 };
    const p = this.where(unit) ?? {};
    return { ...p, behind: false, dist: p.dist == null ? null : Math.min(p.dist, 2), near: Math.max(p.near ?? 0, 0.25) };
  }
}
