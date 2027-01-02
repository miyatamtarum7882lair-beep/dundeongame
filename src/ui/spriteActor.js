// File: src/ui/spriteActor.js
// スプライトシートで動くキャラ1体。向き・歩き・1回再生のモーションを管理する。
import { B } from '../data/balance.js';
import { clamp } from '../core/util.js';
import { getSpriteSheet, spriteLoading, getIdleSheet, idleLoading, pickFrame, pickFrameOnce, drawFrame, isMirrored, spriteScale } from './spriteSheet.js';
import { closing, lower, opening } from './easeLid.js';
import { actionPose } from './profileStage.js';
import { updateActing, actingLife, actingFrame, leavingFrame, contactShadow } from './profileActing.js';
import { PROFILE, PROFILE_ACTING, PROFILE_MOOD } from '../data/balance/profile.js';
import { stepGreeting, idleClock, landingFrame, liftingHand } from './profileExpression.js';
import { LID, Life, readyLids } from './spriteLife.js';
import { standMove } from './standMove.js';
import { rimFrame } from './spriteRim.js';
import { moreFrame } from './swingFrames.js';

const HOLD_SEC = 0.25;      // 1回再生のモーションが、最後のコマで止まっている時間
const MISSING_SEC = 0.45;   // 絵が未作成のモーションを、仮の動きで見せる時間
const ATTACK_MISSING_SEC = 0.28;
const missingSec = (tag) => (tag.startsWith('attack') ? ATTACK_MISSING_SEC : MISSING_SEC);
/** 攻撃の 1 枚目（構え）を、a.swing 秒で切り上げたときの、コマの上での秒 */
const swungSec = (a, r) => a.swing == null ? a.elapsed : a.elapsed < a.swing ? 0 : a.elapsed - a.swing + 1 / (r.fps ?? 8) + 1e-6;
const SIDE_TAGS = /_side$|^flee$/;   // 右向きで描いてあり、左向きでは反転するモーション
const GAIT = B.gait;
// 拘束の絵を、相手のほうへ寄せる量（マスの割合。2026-12-07）。絵は、この位置で相手を抱き寄せるように描く（tools/sprite-pack.mjs の置き方の図）
export const BIND_PULL = B.render.bindPull;
const FACINGS = ['down', 'left', 'up', 'right'];
const SLASH_DIR = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

export class SpriteActor {
  constructor({ id, name, x, y, speed, color }) {
    this.id = id;
    this.greeting = id === PROFILE.id ? {} : null;
    this.acting = this.greeting ? {} : null;
    this.profileStop = null;
    this.name = name;
    this.x = x;                // 足元の中心（論理座標）
    this.y = y;
    this.speed = speed;        // 1秒あたりの移動量（px）
    this.color = color;        // シートが無いときの仮の色
    this.facing = 'down';      // 'down' | 'up' | 'left' | 'right'
    this.diag = null;          // 斜めを向いているとき 'down'（手前）| 'up'（奥）。facing は、横のまま（斜めの絵 walk_diag_* が無い子は、横の絵。2026-12-26）
    this.moving = false;
    this.climb = null;         // 梯子につかまっている・落ちている（2026-12-28。ui/view/vertMotion.js）：{ rung いくつめの横木か, air 宙にいるか }
    this.time = 0;
    this.walkTime = 0;
    this.gait = null;          // 歩き（gaitStep）：{ x, y いまの場所, leg 出している足 0/1, d この 1 歩で進んだマス, t この 1 歩の秒, rest 止まってからの秒 }
    this.action = null;        // { tag, elapsed, loop, missing, duration }
    this.previewIndex = -1;    // M / N で再生しているモーションの位置
    this.ai = {};              // 僧侶・kitten の動き用
    // 揺れ（2026-11-30）：jiggleK（0〜1。胸の大きい子ほど）・jiggleBand（揺れる帯）・jig（はずみ：強さと、経った秒）
    // idleSway（2026-12-22）：待機中の揺れの振幅（px）。歩行・はずみとは別に、止まっているときも柔らかく揺れる
    this.jiggleK = 0;
    this.jiggleBand = [0.33, 0.42, 0.5];
    this.idleSway = 0;
    this.jig = null;
    this.squash = null;        // 当たったときの弾み（2026-12-23）：{ power, age }
    this.heightK = 1;          // 身長の倍率（2026-12-08。data/spriteBody.js）
    this.life = new Life();    // まばたき・視線・髪の揺れ（2026-12-25。ui/spriteLife.js）
    this.look = null;          // 見ている相手の向き { x, y }（画面の右・下が ＋。−1〜1）。null なら、あちこちを見る（2026-12-31。ui/view/lookAt.js）
    this.still = false;        // 石像など：まばたきも、髪の揺れも無し
    this.stood = 0;            // 立ち止まってからの秒（立ち方の動きを、だんだん大きくする。2026-12-26。ui/standMove.js）
    this.easedAt = null;       // かわいいポーズが終わって、細めた目を開きはじめた時刻（2026-12-31。ui/easeLid.js）
    this.idleTag = 'idle';     // 止まっているときの絵（2026-12-04：仲間の穢れで idle_k2・idle_k4 に。絵が無ければ idle）
  }

  /** はずむ（技・誘い・当たったとき。power 0〜1） */
  bounce(power = 1) {
    if (!(this.jiggleK > 0)) return;
    const left = this.jig ? this.jig.power * Math.exp(-this.jig.age * 3) : 0;
    this.jig = { power: Math.max(left, power), age: 0 };
  }

  /** 攻撃が当たった：足もとを止めたまま、つぶれて、伸びて、戻る（power：つぶれる割合） */
  hitSquash(power) {
    if (power > 0) { this.squash = { power, age: 0 }; this.hairHit(); }
  }

  // 動きに反応する髪（2026-12-31。ui/hairSwing.js）。画面の右が ＋
  /** 体の、画面での横の向き（右 1・左 −1・手前と奥 0。斜めは、その間） */
  get sideways() { return this.facing === 'right' ? (this.diag ? 0.7 : 1) : this.facing === 'left' ? (this.diag ? -0.7 : -1) : 0; }

  /**
   * 横を向いている（斜めも）。横向きの体は、伸び縮みも、傾きもさせない（2026-12-31、利用者の決定。docs/sprite-life.md の 8）。
   *   前は、立っているときの頭と腰の揺れ・胸の帯・当たったときのつぶれ・走るときの前のめりを、横向きにもかけていて、体がゆがんで見えた。動くのは、髪と目と、描いてあるコマだけ
   */
  get rigid() { return this.facing === 'left' || this.facing === 'right'; }

  hairKick(px, push = false) { if (!this.still) this.life.hair.kick(this.time, px, push); }

  /** 当たった：体は押されて、髪は、その場に残る（向いているほうへ流れる）。正面・後ろ姿は、左右どちらかへ */
  hairHit() {
    if (this.time - (this.hairHitAt ?? -9) < 0.12) return;   // つぶれる弾みと、のけぞりの絵が、続けて来る
    this.hairHitAt = this.time;
    this.hairKick(B.render.spriteLife.hairSwing.hit * (Math.sign(this.sideways) || (this.hairSide = -(this.hairSide ?? (this.life.seed < 0.5 ? 1 : -1)))), true);
  }

  /** 歩いて止まった：うしろへ流れていた髪が、前へ振れて、戻る。手前や奥へ歩いていたときは、出した足のほうへ、小さく */
  hairStop(quick) {
    if (this.greeting && !this.still) this.profileStop = { at: this.time, leg: this.gait.leg, facing: this.facing, diag: this.diag };
    const S = B.render.spriteLife.hairSwing, x = this.sideways;
    this.hairKick(x ? -x * (quick ? S.run : S.walk) : S.front * (this.gait.leg ? 1 : -1));
  }

  /** いまの弾み：つぶれた割合（＋ つぶれ・− 伸び）。当たった瞬間がいちばん大きいので、ヒットストップのあいだは、つぶれたまま止まる */
  squashNow() {
    const q = this.squash;
    if (!q || this.rigid) return 0;
    const S = B.hitSquash;
    return q.power * Math.exp(-q.age * S.decay) * Math.cos(q.age * S.freq);
  }

  /** 横向きで当たったとき：つぶれる代わりに、形はそのまま、うしろへ押されて戻る（px） */
  pushNow() {
    const q = this.squash;
    return q && this.rigid ? -Math.sign(this.sideways) * q.power * B.hitSquash.pushPx * Math.exp(-q.age * B.hitSquash.decay) : 0;
  }

  /** いまの揺れ（px）：はずみ（減っていく揺れ）＋歩きの揺れ＋待機の柔らかい揺れ */
  jiggleNow() {
    if (this.rigid) return 0;
    let d = 0;
    if (this.jiggleK > 0) {
      if (this.moving) d = Math.sin(this.walkTime * 13) * 0.9;
      const j = this.jig;
      if (j) d += j.power * 3.2 * Math.exp(-j.age * 3.2) * Math.sin(j.age * 17);
      d *= this.jiggleK;
    }
    if (!this.moving && this.idleSway > 0) {
      // 待機の揺れ（2026-12-22）：ゆったりした主波（周期 約2秒）に、小さな余韻の波を重ねる。振幅の上限は idleSway（px）
      const t = this.time;
      d += this.idleSway * (Math.sin(t * 3.1) + 0.3 * Math.sin(t * 5.9 + 1.2)) / 1.3;
    }
    return d;
  }

  get sheet() {
    return this.still ? getIdleSheet(this.id) : getSpriteSheet(this.id);   // 像は、立ち姿の絵だけで足りる（2026-12-27）
  }

  // 1回再生のモーション中は、動けない
  get busy() {
    return Boolean(this.action && !this.action.loop);
  }

  turn() {
    this.facing = FACINGS[(FACINGS.indexOf(this.facing) + 1) % FACINGS.length];
  }

  face(dx, dy) {
    if (dx === 0 && dy === 0) return;
    const was = this.facing, x = this.sideways;
    if (Math.abs(dx) >= Math.abs(dy)) this.facing = dx < 0 ? 'left' : 'right';
    else this.facing = dy < 0 ? 'up' : 'down';
    this.diag = Math.abs(dx) === Math.abs(dy) ? (dy < 0 ? 'up' : 'down') : null;
    if (this.facing !== was && this.stood > 0) {   // 立ったまま向きを変えた：髪は、遅れてついてくる
      const by = this.sideways - x;
      this.hairKick(-(Math.sign(by) || (this.life.seed < 0.5 ? 1 : -1)) * B.render.spriteLife.hairSwing.turn * (Math.abs(by) > 1 ? 1.5 : 1));
    }
  }

  /**
   * 歩き（2026-12-26）：見た目の場所（マス）が動いたぶんだけ、足を出す。1 歩ごとに、右足・左足を替える。
   *   1 マスだけ動くときも、すぐ足が出る。次の 1 マスでは、反対の足
   *   walks：自分の足で歩いているか（運ばれる・滑る・ワープは false。場所だけ覚える）・quick：走っている（足を、速く替える。2026-12-29）
   */
  gaitStep(x, y, dt, walks = true, quick = false) {
    const g = (this.gait ??= { x, y, leg: 1, d: 0, t: 0, rest: 0 });
    const d = Math.max(Math.abs(x - g.x), Math.abs(y - g.y));   // 斜めの 1 マスも、1 マス
    g.x = x;
    g.y = y;
    const rode = g.rode;   // 前のコマまで、運ばれていた：着く時の、わずかな残りは、歩きに数えない
    g.rode = !walks;
    if (!walks || d > GAIT.jump || (rode && d < 0.3)) { this.moving = false; return; }
    if (d > 1e-4) {
      if (this.actionTail()) this.action = null;
      // 足を替えるのは、次に動いたとき（1 歩の終わりで替えると、ちょうど止まる所で、反対の足が一瞬だけ出る）
      if (!this.moving || (g.d >= GAIT.tiles - 1e-6 && g.t + (this.acting ? 1e-7 : 0) >= (g.sec ?? GAIT.sec))) { this.moving = true; g.leg = 1 - g.leg; g.d = 0; g.t = 0; g.sec = quick ? GAIT.quick : GAIT.sec; }
      g.d += d;
      g.t += dt;
      g.rest = 0;
    } else if (this.moving) {
      g.rest += dt;
      if (g.rest > GAIT.restSec) { this.moving = false; this.hairStop(g.sec === GAIT.quick); }
    }
  }

  /** 攻撃・構え・座る・うなだれる姿の、余韻（最後のコマで止まっているあいだ）か。歩き出したら、そこで終わる（2026-12-26。前は、殴った姿のまま、滑っていた）。のけぞり（hit）は、押されて動くことがあるので、そのまま */
  actionTail() {
    const a = this.action;
    if (!a || a.loop || a.missing || !/^(attack|guard|down|bound)/.test(a.tag)) return false;
    const r = this.sheet?.meta.tags[a.tag];
    return Boolean(r) && a.elapsed >= (r.to - r.from + 1) / (r.fps ?? 8);
  }

  /** 跳ねる（2026-12-26）：足もとの影を残して、体が弧を描く。height px・sec 秒 */
  hop(height, sec) {
    if (height > 0 && sec > 0) this.leap = { height, sec, age: 0 };
  }

  /** いまの向きの、歩きのモーション（立ち姿も、この 1 枚目） */
  walkTag(tags) {
    if (this.facing === 'up') return 'walk_up';
    if (this.facing === 'down') return 'walk_down';
    const diag = this.diag && `walk_diag_${this.diag}`;
    return diag && tags[diag] ? diag : 'walk_side';
  }

  /** 歩きのコマ：足を出した絵（右・左）か、立ち姿。跳んでいるあいだは、足を開いたまま */
  walkFrame(sheet) {
    const tags = sheet.meta.tags;
    const tag = this.walkTag(tags);
    const g = this.gait;
    const r = tags[tag];
    const profile = sheet.meta.profile;
    const poses = profile?.cycles?.[tag];
    if (poses && !this.leap) {
      if (!g) return poses[Math.floor(this.walkTime * profile.walkFps) % poses.length];
      // 1 歩で半周期。経過時間と移動距離の遅い方に合わせ、足を戻してから止める。
      const half = poses.length / 2;
      const phase = Math.min(1, g.d / GAIT.tiles, g.t / (g.sec ?? GAIT.sec));
      // 描画は移動のあと。ちょうど 1/8 歩の時点で最初の姿勢を飛ばさない。
      const step = Math.max(1, Math.ceil(half * phase - 1e-7));
      return poses[(g.leg * half + step) % poses.length];
    }
    if (!g || !r) return pickFrame(sheet, tag, this.walkTime);
    const out = this.leap || g.d < GAIT.tiles * GAIT.out || g.t < (g.sec ?? GAIT.sec) * GAIT.out;
    return out ? this.strideFrame(sheet, tag, g.leg ? 3 : 1) : r.from;
  }

  /** 足を開いた絵（which：1 右足・3 左足）。4 枚の歩きは 2・4 枚め。なめらかな歩きは、1 周の 1/4・3/4（立体から書き出した絵で、はしごと跳ぶ時だけ、前の手描きの絵に戻っていた。2027-01-02） */
  strideFrame(sheet, tag, which) {
    const r = sheet.meta.tags[tag], poses = sheet.meta.profile?.cycles?.[tag];
    return poses ? poses[Math.floor((poses.length * which) / 4)] : Math.min(r.to, r.from + which);
  }

  // (dirX, dirY) の向きへ1フレーム進む。0,0 なら止まる
  step(dirX, dirY, dt, bounds) {
    const len = Math.hypot(dirX, dirY);
    this.moving = len > 0;
    if (!this.moving) return;
    this.x = clamp(this.x + (dirX / len) * this.speed * dt, bounds.left, bounds.right);
    this.y = clamp(this.y + (dirY / len) * this.speed * dt, bounds.top, bounds.bottom);
    this.face(dirX, dirY);
  }

  /** 絵が読めていないうちに始まったモーション（2026-12-27）：読めたら、その絵で続ける。見せる秒を決められた姿（playAnim の sec）は、その秒のまま */
  catchUp(sheet) {
    const a = this.action, r = sheet.meta.tags[a.tag];
    a.late = false;
    if (!r) return;
    a.missing = false;
    if (a.duration === missingSec(a.tag)) a.duration = (r.to - r.from + 1) / (r.fps ?? 8) + HOLD_SEC;
  }

  // シートのタグ名でモーションを再生する。無いタグは仮の動きで見せる
  //   swing（2026-12-31）：1 枚目（構え）を見せる秒。そのあと、腕が出る（攻撃。battle/heroBlade.js の swingTimes）。同じ瞬間に続けて頼まれたら（何人もに当たるとき・スキルの姿）、はじめの秒のまま
  play(tag, { once = false, swing = null } = {}) {
    const was = this.action;
    if (swing !== null && was?.tag === tag && was.elapsed === 0 && was.swing !== null) return;
    const range = this.sheet?.meta.tags[tag];
    const count = range ? range.to - range.from + 1 : 0;
    this.action = {
      tag,
      elapsed: 0,
      swing: range ? swing : null,
      loop: !once && Boolean(range?.loop),
      missing: !range,
      late: !this.sheet,   // 絵を読んでいる途中に始まった（読めたら、その絵で続ける。catchUp）
      duration: range
        ? (swing === null ? count : count - 1) / (range.fps ?? 8) + (swing ?? 0) + HOLD_SEC
        : missingSec(tag)
    };
    if (this.acting && !this.still && /^cute_[ab](_diag)?$/.test(tag)) {
      const kind = tag.startsWith('cute_a') ? 'beckon' : 'tea';
      const count = this.acting[kind] ?? 0;
      if (count % 2 === 0) {
        this.action.offer = kind;
        this.action.afterCall = this.time - (this.acting.called ?? -Infinity) < PROFILE_MOOD.line;
      }
      this.acting[kind] = count + 1;
    }
    if (tag === 'hit') this.hairHit();
  }

  /** 1 枚の絵のポーズを、sec 秒見せる。替わる前に、立ったまま目を細める（ui/easeLid.js）。目が見えていないとき（後ろ姿・歩いている）は、すぐに替わる */
  playEased(tag, sec) {
    this.play(tag, { once: true });
    const a = this.action, sheet = this.sheet;
    a.duration = sec;
    a.eased = Boolean(B.render.spriteLife?.enabled && !this.still && !a.missing);
    if (a.eased && !this.moving && !this.climb && sheet.meta.eyes?.[this.standingFrame(sheet)]?.length) a.elapsed = -B.render.spriteLife.easeLid.close;   // 0 になるまでは、立ち姿
  }

  /** まだ替わっていない（目を細めている）あいだは、立ち姿のうち */
  get shown() { return this.action && this.action.elapsed >= 0 ? this.action : null; }

  update(dt) {
    this.time += dt;
    if (this.greeting) {
      const front = this.facing === 'down' || (this.rigid && this.diag === 'down');
      const stop = this.profileStop;
      if (stop && !stop.cancelled && (this.facing !== stop.facing || this.diag !== stop.diag || this.moving || this.shown || this.leap || this.climb)) stop.cancelled = true;
      const ready = front && !liftingHand(this.time, stop) && !this.still && !this.moving && !this.climb && !this.shown && !this.leap && this.idleTag === 'idle';
      this.reaction = stepGreeting(this.greeting, this.time, this.look, ready, this.life.seed, this.acting);
      updateActing(this.acting, this.time, {
        ready: ready && !this.action && !!B.render.spriteLife?.enabled,
        facing: this.facing + '-' + this.diag, look: this.look, range: this.profileRange,
        moving: this.moving, hit: this.shown?.tag === 'hit', seed: this.life.seed, stood: this.stood
      });
    }
    this.walkTime = this.moving ? this.walkTime + dt : 0;
    if (this.jig) { this.jig.age += dt; if (this.jig.age > 2) this.jig = null; }
    if (this.leap && (this.leap.age += dt) >= this.leap.sec) this.leap = null;
    if (this.squash) { this.squash.age += dt; if (this.squash.age > B.hitSquash.sec) this.squash = null; }
    const a = this.action;
    this.stood = this.moving || this.shown ? 0 : this.stood + dt;
    if (!a) return;
    if (a.elapsed < 0 && a.elapsed + dt >= 0 && a.bounce) this.bounce(a.bounce);   // 胸・お尻がはずむのは、ポーズに替わったとき
    a.elapsed += dt;
    if (!a.loop && a.elapsed >= a.duration) { if (a.eased) this.easedAt = this.time; this.action = null; }
  }

  // 止まっているときのコマ。向きに応じて、立ち方の絵（stand_side・stand_up。tools/sprite-stand.mjs）か、歩きの立ち姿のコマを使う
  standingFrame(sheet) {
    const tags = sheet.meta.tags;
    const profile = sheet.meta.profile;
    if (profile?.cycles && !this.still && this.idleTag === 'idle') {
      const key = this.facing === 'down' ? 'idle' : this.walkTag(tags).replace('walk_', 'stand_');
      const poses = profile.cycles[key];
      const gesture = actingFrame(this.acting, this.time, profile, key);
      if (gesture != null && !this.action && !this.moving) return gesture;
      const phase = this.acting?.returnAt != null ? Math.max(0, this.time - this.acting.returnAt) : idleClock(this.time, this.profileStop, profile);
      if (poses) return landingFrame(this.time, this.profileStop, profile, key) ?? poses[Math.floor(phase * poses.length / profile.idleSec) % poses.length];
    }
    if (this.facing !== 'down') {
      const drawn = this.facing !== 'up' && this.diag && tags[`stand_diag_${this.diag}`];   // 斜めの歩きがまだ無い子でも、斜めの立ち姿があれば使う（2026-12-27）
      const tag = this.walkTag(tags), own = drawn || (tags[tag.replace('walk_', 'stand_')] ?? tags[tag]);
      if (own) return own.from;
    }
    return pickFrame(sheet, tags[this.idleTag] ? this.idleTag : 'idle', this.time);
  }

  currentTag() {
    if (!this.sheet) return 'シートなし';
    const a = this.action;
    if (a) return a.missing ? `${a.tag}（未作成）` : a.tag;
    if (!this.moving) return 'idle';
    return this.walkTag(this.sheet.meta.tags);
  }

  /** まばたき・視線・髪の揺れ（2026-12-25。ui/spriteLife.js）。立っているあいだと、抱きつきのように、同じ姿が続くあいだだけ（抱きつきは、絵の視線のまま） */
  lifeNow() {
    const a = this.shown, E = B.render.spriteLife?.easeLid;
    if (this.still || this.moving || this.climb) return null;
    if (a?.eased) return { lid: a.elapsed < E.open ? opening(a.elapsed / E.open) : closing(1 - (a.duration - a.elapsed) / E.close) };   // かわいいポーズ：細めた目から開いて、終わる前に、また細める
    if (a?.tag === 'hit') return this.life.hairOnly(this.time);   // のけぞった絵：髪だけ
    if (a && !(a.loop && a.tag.startsWith('bind_'))) return null;
    const life = this.life.at(this.time, a ? false : this.look);
    if (life && !a && this.action) life.lid = lower(closing(1 + this.action.elapsed / E.close), life.lid);
    else if (life && !a && this.easedAt !== null && this.time - this.easedAt < E.open) life.lid = lower(opening((this.time - this.easedAt) / E.open), life.lid);
    if (life && this.rigid) life.turn = 0;   // 横顔は、頭が倒れて見えるので、目だけで見る
    return life;
  }

  /** 立ち方の、頭と腰の動き（2026-12-26。ui/standMove.js）。立って、何もしていないあいだだけ */
  leanNow() {
    if (this.still || this.moving || this.climb || this.shown || this.leap || this.rigid) return null;
    return standMove(this.id, this.facing === 'up' ? 'up' : 'front', this.time, this.stood, this.life.seed);
  }

  // ドット層（gPixel）に描く
  draw(g, options) {
    const fx = Math.round(this.x);
    const fy = Math.round(this.y);

    if (!this.noShadow && !this.climb) {   // noShadow：水たまり・鏡に映った姿（2026-12-17。ui/dungeonRealism.js）には、足もとの影を描かない
      g.save();
      g.fillStyle = 'rgba(0, 0, 0, 0.3)';
      g.beginPath();
      g.ellipse(fx, fy - 2, 18, 6, 0, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }

    const sheet = this.sheet;
    if (!sheet && (this.still ? idleLoading : spriteLoading)(this.id)) return;   // 読んでいる途中（0.05 秒ほど。2026-12-27）：仮の四角は出さない
    if (sheet && this.action?.late) this.catchUp(sheet);
    if (!sheet) {
      g.fillStyle = this.color;
      g.fillRect(fx - B.tile.anchorX, fy - B.tile.anchorY, B.tile.spriteW, B.tile.spriteH);
      g.fillStyle = '#ffffff';
      g.fillRect(fx - 2, fy - 2, 4, 4);
      return;
    }

    const a = this.shown;
    if (this.action && !a) readyLids(sheet, sheet.meta.tags[this.action.tag].from);
    const faceFlip = this.facing === 'left';
    let frame;
    let flip = faceFlip;
    let offX = 0;
    let offY = 0;

    if (a && !a.missing) {
      frame = a.loop ? pickFrame(sheet, a.tag, a.elapsed) : moreFrame(sheet.meta.tags, a) ?? pickFrameOnce(sheet, a.tag, swungSec(a, sheet.meta.tags[a.tag]));
      flip = SIDE_TAGS.test(a.tag) && faceFlip;
      if (this.acting && !this.still && B.render.spriteLife?.enabled) {
        const diagonal = a.tag.endsWith('_diag') || (this.rigid && this.diag === 'down');
        const pose = actionPose(a, sheet.meta.profile, diagonal);
        if (pose != null) { frame = pose; flip = diagonal && faceFlip; }
      }
      // 拘束の絵（2026-12-07）：相手のほうへ寄せて描く（隣のマスに立ったままだと、抱き寄せが届かない）。寄り切るまで少しかけて
      const pull = BIND_PULL[a.tag];
      if (pull) {
        const k = Math.min(1, a.elapsed / 0.25) * pull * B.tile.size;
        if (a.tag === 'bind_side') offX = Math.round(faceFlip ? -k : k);
        else offY = Math.round(a.tag === 'bind_up' ? -k : k);
      }
    } else if (a) {
      // 未作成のモーションの仮の動き。被弾は横に揺れ、攻撃・技・拘束は前へ踏み込む
      frame = this.standingFrame(sheet);
      const p = Math.min(1, a.elapsed / a.duration);
      if (a.tag === 'hit') {
        offX = Math.round(Math.sin(a.elapsed * 70) * 3 * (1 - p));
      } else if (/^(attack|skill|bind)/.test(a.tag)) {
        const [dx, dy] = SLASH_DIR[this.facing];
        const k = Math.sin(p * Math.PI) * 10;
        offX = Math.round(dx * k);
        offY = Math.round(dy * k);
      } else {
        offY = -Math.round(Math.sin(p * Math.PI) * 8);
      }
    } else if (this.climb) {   // 横木を 1 本上がるごとに、手足を替える。落ちるあいだは、足を開いたまま
      const tag = this.walkTag(sheet.meta.tags);
      frame = sheet.meta.tags[tag] ? this.strideFrame(sheet, tag, this.climb.air || this.climb.rung % 2 ? 1 : 3) : this.standingFrame(sheet);
      offX = ((sheet.meta.walkDx?.[frame] ?? 0) / spriteScale(sheet)) * this.heightK * (faceFlip !== isMirrored(sheet, frame) ? -1 : 1) + (this.climb.air ? 0 : this.climb.rung % 2 ? 1.5 : -1.5);
    } else if (this.moving) {
      const depart = !this.leap && B.render.spriteLife?.enabled
        ? leavingFrame(this.acting, this.time, sheet.meta.profile, this.walkTag(sheet.meta.tags), this.gait?.leg ?? 0) : null;
      frame = depart ?? this.walkFrame(sheet);
      offX = ((sheet.meta.walkDx?.[frame] ?? 0) / spriteScale(sheet)) * this.heightK * (faceFlip !== isMirrored(sheet, frame) ? -1 : 1);   // コマごとの左右のずれを戻す（tools/sprite-walk.mjs）
    } else {
      frame = this.standingFrame(sheet);
    }

    offX += Math.round(this.pushNow());
    if (this.leap) offY -= Math.sin((this.leap.age / this.leap.sec) * Math.PI) * this.leap.height;
    // 立体で揺れを付けた待機・歩行には、行を伸び縮みする処理を重ねない。
    const d = sheet.meta.profile?.cycles && !a && !this.climb ? 0 : this.jiggleNow();
    const q = this.squashNow();
    if (q) {
      g.save();
      g.translate(fx + offX, fy + offY);
      g.scale(1 + q * 0.8, 1 - q);
      g.translate(-(fx + offX), -(fy + offY));
    }
    const light = options?.rimLight;
    const rim = light && rimFrame(sheet, frame, light, !a && sheet.meta.tags[this.walkTag(sheet.meta.tags)]);
    let life = this.lifeNow();
    if (life && this.reaction && this.look && !a && sheet.meta.profile?.greeting?.[frame]) {
      life.smile = this.reaction.smile;
      life.mood = this.reaction.mood;
      if (this.reaction.wide && life.lid === LID.open) {
        if (sheet.meta.profile?.paint?.offsets) life.mood = 'notice';
        else life.lid = LID.wide;
      }
    }
    if (this.acting && !this.still && !this.climb && !this.leap && B.render.spriteLife?.enabled && sheet.meta.profile?.paint) {
      life = actingLife(this.acting, this.time, life, this.look, a, this.moving);
    }
    if (this.acting && !a && !this.noShadow && !this.climb && !this.leap) {
      contactShadow(g, sheet, frame, fx + offX, fy, this.heightK, flip !== isMirrored(sheet, frame));
    }
    drawFrame(g, sheet, frame, fx + offX, fy + offY, { flip, rim, jiggle: d ? { d, band: this.jiggleBand } : null, size: this.heightK, life, lean: this.leanNow() });
    if (q) g.restore();
  }

  // 高解像度層（gHires）に描く。名前と、いま再生中のモーション名
  drawLabel(g, selected) {
    const x = Math.round(this.x);
    const top = Math.round(this.y) - B.tile.spriteH - 10 - (this.acting ? PROFILE_ACTING.labelGap : 0);
    g.save();
    g.font = `13px ${B.ui.fontFamily}`;
    g.textAlign = 'center';
    g.textBaseline = 'bottom';
    g.lineJoin = 'round';
    g.lineWidth = 3;
    g.strokeStyle = 'rgba(0, 0, 0, 0.85)';
    g.fillStyle = selected ? '#ffe66b' : '#ffffff';
    const text = `${this.name}｜${this.currentTag()}`;
    g.strokeText(text, x, top);
    g.fillText(text, x, top);
    if (selected) {
      g.strokeText('▼', x, top - 16);
      g.fillText('▼', x, top - 16);
    }
    g.restore();
  }
}
