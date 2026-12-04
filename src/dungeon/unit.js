// File: src/dungeon/unit.js （全体を置き換え）
// マスの上にいるキャラ（主人公・仲間・敵）。見た目のアニメは ui/dungeonView.js が受け持つ。
import { lerp } from '../core/util.js';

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
    this.walkLinger = 0;         // 歩きのアニメを続ける残り時間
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
    this.walkLinger = 0.1;
    this.warpFx = null;   // ワープの見た目（2026-12-04）も、ふつうに動いたら消す
    this.glide = null;   // ゆっくり歩く見た目は、動くたびに消す（拾いに来る子は、動いたあとで付け直す。2026-11-29）
  }

  // p: 0〜1。移動の途中の位置（マス座標、小数）
  //   glide（2026-11-29。こぼれ拘束で拾いに来る子）：{ fx, fy, at, dur }。全体の補間とは別に、dur 秒かけて、ゆっくり歩く
  //   glide.ease（2026-12-04）：'out' は、はじめ速く・だんだん遅く（滑る床）
  //   warpFx（2026-12-04。ワープ）：{ fx, fy, at, dur }。前半は元のマス（光に溶けて消える）・後半は着いたマス（光から現れる）。見た目は ui/dungeonView.js
  renderTile(p) {
    const w = this.warpFx;
    if (w) {
      const k = ((globalThis.performance?.now?.() ?? Date.now()) / 1000 - w.at) / w.dur;
      if (k >= 0 && k < 0.5) return { x: w.fx, y: w.fy };
      if (k >= 1 || k < 0) this.warpFx = null;
    }
    const g = this.glide;
    if (g) {
      const k = ((globalThis.performance?.now?.() ?? Date.now()) / 1000 - g.at) / g.dur;
      if (k < 1 && k >= 0) { const e = g.ease === 'out' ? 1 - (1 - k) * (1 - k) : k * k * (3 - 2 * k); return { x: lerp(g.fx, this.tx, e), y: lerp(g.fy, this.ty, e) }; }
      this.glide = null;
      // 2026-12-01：ゆっくり歩き終えたら、いまのマスに留める（ターンの外の移動のあと、見た目の進み具合が巻き戻ると「前のマス」へ戻って見えた。運ばれたあとなど）
      this.fromX = this.tx;
      this.fromY = this.ty;
    }
    return { x: lerp(this.fromX, this.tx, p), y: lerp(this.fromY, this.ty, p) };
  }
}