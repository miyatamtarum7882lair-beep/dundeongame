// File: src/dungeon/unit.js （全体を置き換え）
// マスの上にいるキャラ（主人公・仲間・敵）。見た目のアニメは ui/dungeonView.js が受け持つ。
import { lerp, nowSec } from '../core/util.js';
import { rushAt, lungeAt } from '../data/approach.js';
/** ワープの見た目の区切り（2026-12-13）：ここまで消える／ここから現れる（あいだは、光の玉が飛ぶ） */
export const WARP_OUT = 0.38;
export const WARP_IN = 0.62;

export class Unit {
  constructor({ id, kind, speciesId, name, spriteId, color, tx, ty, level = 1, maxHp = 0, advancedSkill = null }) {
    this.id = id;
    this.kind = kind;            // 'hero' | 'ally' | 'enemy'
    this.speciesId = speciesId;
    this.name = name;
    this.spriteId = spriteId;
    this.color = color;          // シートが無いときの仮の色
    this.tx = tx;                // いるマス
    this.ty = ty;
    this.fromX = tx;             // 今のターンの開始位置（移動の見た目に使う）
    this.fromY = ty;
    this.dir = { dx: 0, dy: 1 };
    this.level = level;
    this.maxHp = maxHp;          // 敵のHP。主人公・仲間は save 側の値を使う
    this.hp = maxHp;
    this.advancedSkill = advancedSkill;
    this.advancedSkillUnlocked = false;
    this.drainExp = 0;
    this.exp = 0;
    this.pendingSkill = null;
    this.bindImmune = false;
    this.cooldown = 0;           // 仲間の技の再使用までのターン数
    this.choiceCooldown = 0;     // 敵: 次に選択肢を出せるまでのターン数
    this.stunTurns = 0;          // 敵: ひるんで動けないターン数（力比べで押し返されたなど）
    this.comboNext = null;       // 敵: 次の行動で優先する連携技
    this.encountered = false;    // 敵: 図鑑に登録済みか
  }

  setDir(dx, dy) {
    if (dx || dy) this.dir = { dx: Math.sign(dx), dy: Math.sign(dy) };
  }

  beginTurn() {
    this.fromX = this.tx;
    this.fromY = this.ty;
  }

  moveTo(x, y) {
    this.setDir(x - this.tx, y - this.ty);
    this.tx = x;
    this.ty = y;
    this.warpFx = null;   // ワープの見た目（2026-12-04）も、ふつうに動いたら消す
    this.lunge = null;    // 踏みこみ（2026-12-29。data/approach.js）
    this.glide = null;   // ゆっくり歩く見た目は、動くたびに消す（拾いに来る子は、動いたあとで付け直す。2026-11-29）
  }

  /**
   * 道すじに沿って歩く（2026-12-08）：path は [いまのマス, …, 着くマス]。いる場所は、すぐ着いたマスになり、見た目だけ stepSec 秒ずつ歩く。
   *   ターンの外で、離れた子が寄ってくるとき（パッと消えて現れない）
   */
  walkAlong(path, stepSec = 0.15) {
    if (!path || path.length < 2) return 0;
    const last = path[path.length - 1];
    const prev = path[path.length - 2];
    this.moveTo(last.x, last.y);
    this.setDir(last.x - prev.x, last.y - prev.y);
    this.fromX = last.x;
    this.fromY = last.y;
    const dur = stepSec * (path.length - 1);
    this.glide = { path: path.map((p) => ({ x: p.x, y: p.y })), fx: path[0].x, fy: path[0].y, at: nowSec(), dur };
    return dur;
  }

  // p: 0〜1。移動の途中の位置（マス座標、小数）
  //   glide（2026-11-29。こぼれ拘束で拾いに来る子）：{ fx, fy, at, dur }。全体の補間とは別に、dur 秒かけて、ゆっくり歩く
  //   glide.ease（2026-12-04）：'out' は、はじめ速く・だんだん遅く（滑る床）
  //   warpFx（2026-12-04。ワープ）：{ fx, fy, at, dur }。前半は元のマス（光に溶けて消える）・後半は着いたマス（光から現れる）。見た目は ui/dungeonView.js
  renderTile(p) {
    const w = this.warpFx;
    if (w) {
      const k = (nowSec() - w.at) / w.dur;
      // 2026-12-13：消える（〜0.38）→ 光の玉になって、元のマスから着いたマスへ飛ぶ（〜0.62。カメラもついていく）→ 現れる
      if (k >= 0 && k < WARP_OUT) return { x: w.fx, y: w.fy };
      if (k >= WARP_OUT && k < WARP_IN) {
        const t = (k - WARP_OUT) / (WARP_IN - WARP_OUT);
        const e = t * t * (3 - 2 * t);
        const side = w.arc ? w.arc * Math.sin(Math.PI * e) : 0, dx = this.tx - w.fx, dy = this.ty - w.fy, l = Math.hypot(dx, dy) || 1;   // arc：まっすぐでなく、わきを回りこむ（すり抜け。2026-12-29）
        return { x: lerp(w.fx, this.tx, e) - (dy / l) * side, y: lerp(w.fy, this.ty, e) + (dx / l) * side };
      }
      if (k >= 1 || k < 0) this.warpFx = null;
    }
    const g = this.glide;
    if (g) {
      const k = (nowSec() - g.at) / g.dur;
      // 道すじ（2026-12-08。walkAlong）：マスを 1 つずつ、同じ速さで歩く（壁をすり抜けない）
      if (g.path && k < 1 && k >= 0) {
        const n = g.path.length - 1;
        const t = g.rush ? rushAt(g.rush, k, n) : k * n;   // rush（2026-12-29）：走る・突進の、速さの変わり方
        const i = Math.max(0, Math.min(n - 1, Math.floor(t)));
        const a = g.path[i]; const b = g.path[i + 1];
        return { x: lerp(a.x, b.x, t - i), y: lerp(a.y, b.y, t - i) };
      }
      if (k < 1 && k >= 0) { const e = g.ease === 'out' ? 1 - (1 - k) * (1 - k) : k * k * (3 - 2 * k); return { x: lerp(g.fx, this.tx, e), y: lerp(g.fy, this.ty, e) }; }
      this.glide = null;
      // 2026-12-01：ゆっくり歩き終えたら、いまのマスに留める（ターンの外の移動のあと、見た目の進み具合が巻き戻ると「前のマス」へ戻って見えた。運ばれたあとなど）
      this.fromX = this.tx;
      this.fromY = this.ty;
    }
    const at = { x: lerp(this.fromX, this.tx, p), y: lerp(this.fromY, this.ty, p) };
    const q = this.lunge;
    if (q) {   // となりの相手へ、踏みこんでいる（見た目だけ）
      const v = lungeAt(q.kind, nowSec() - q.at, q.hits);
      if (v == null) this.lunge = null; else return { x: at.x + q.dx * v, y: at.y + q.dy * v };
    }
    return this.lean ? { x: at.x + this.lean.x, y: at.y + this.lean.y } : at;   // 身を寄せている（おかわりの誘い。見た目だけ）
  }

  /** 身を寄せるのをやめて、マスのまん中へ戻る（見た目だけ） */
  unlean(sec = 0.35) {
    if (!this.lean) return;
    this.glide = { fx: this.tx + this.lean.x, fy: this.ty + this.lean.y, at: nowSec(), dur: sec };
    this.lean = null;
  }
}