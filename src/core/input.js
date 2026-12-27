// File: src/core/input.js
// キー入力とマウス入力を、アクション名のキューにして渡す。
// 1フレームに1回、drain() で受け取る。
const REPEATABLE = new Set([
  'up', 'down', 'left', 'right', 'upLeft', 'upRight', 'downLeft', 'downRight'
]);

const now = () => (globalThis.performance?.now?.() ?? Date.now());

function isTypingTarget(target) {
  if (!(target instanceof HTMLElement)) return false;
  return ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable;
}

/** 押した所からのずれ (vx, vy) が、3×3 のます目の、どのますか（dx・dy は −1・0・1。まん中は 0, 0）。size：1 ますの大きさ */
export function padCell(vx, vy, size) {
  const c = (v) => Math.max(-1, Math.min(1, Math.round(v / size)));
  return { dx: c(vx), dy: c(vy) };
}

export class Input {
  constructor(target = window) {
    this.target = target;
    this.codeToActions = new Map();
    this.actionToCodes = new Map();
    this.heldCodes = new Set();
    this.ctrlHeld = false;   // Ctrl を押している間（演出の早送り）
    this.queue = [];      // { action, shift, repeat, source, x?, y? }
    this.rawQueue = [];   // 押された瞬間のキーコード（デバッグキー用。再割り当ての対象外）
    this.pointer = { x: 0, y: 0 };
    this.mapPointer = (x, y) => ({ x, y });
    this.attached = false;
    this.rightPress = null;   // 右ボタンを押している間：{ x, y, t, maxD, done }
    // 2026-12-08：左クリックの身ぶり（探索中だけ。src/app が gestures を立てる）
    //   押してなぞる＝フリック（離したとき、その方向へ攻撃。速さは問わない）／動かさずに離す＝クリック（移動）／長押し＝攻撃準備（src/app が press.aim を立てる）
    this.gestures = false;
    this.gesture = { flickPx: 26, padPx: 0 };   // padPx（2026-12-21）：0 より大きいと、押した所の 3×3 のます目で向きを決める（1 ますの大きさ）
    this.press = null;   // { x, y, t, aim, pick }
    this.pickAt = null;  // 2026-12-25：(x, y) → 押した瞬間に、そこにあったマス（src/app が入れる）。離すまでに画面が動いても、押したマスへ歩く

    this.onKeyDown = this.onKeyDown.bind(this);
    this.onKeyUp = this.onKeyUp.bind(this);
    this.onBlur = this.onBlur.bind(this);
    this.onPointerMove = this.onPointerMove.bind(this);
    this.onPointerDown = this.onPointerDown.bind(this);
    this.onPointerUp = this.onPointerUp.bind(this);
    this.onPointerCancel = this.onPointerCancel.bind(this);
    this.onContextMenu = (e) => { if (!isTypingTarget(e.target)) e.preventDefault(); };
  }

  // bindings: { アクション名: [キーコード, ...] }
  setBindings(bindings) {
    this.codeToActions.clear();
    this.actionToCodes.clear();
    for (const [action, codes] of Object.entries(bindings)) {
      this.actionToCodes.set(action, codes);
      for (const code of codes) {
        if (!this.codeToActions.has(code)) this.codeToActions.set(code, []);
        this.codeToActions.get(code).push(action);
      }
    }
  }

  // (clientX, clientY) → 論理座標
  setPointerMapper(fn) {
    this.mapPointer = fn;
  }

  attach() {
    if (this.attached) return;
    this.target.addEventListener('keydown', this.onKeyDown);
    this.target.addEventListener('keyup', this.onKeyUp);
    this.target.addEventListener('blur', this.onBlur);
    this.target.addEventListener('pointermove', this.onPointerMove);
    this.target.addEventListener('pointerdown', this.onPointerDown);
    this.target.addEventListener('contextmenu', this.onContextMenu);
    this.target.addEventListener('pointerup', this.onPointerUp);
    // 2026-12-09：押したまま取りこぼす（ウィンドウの外で離す・タッチの中断・捕まえが外れる）と、長押しの攻撃準備が残ったままになる
    this.target.addEventListener('pointercancel', this.onPointerCancel);
    this.target.addEventListener('lostpointercapture', this.onPointerCancel);
    this.attached = true;
  }

  detach() {
    this.target.removeEventListener('keydown', this.onKeyDown);
    this.target.removeEventListener('keyup', this.onKeyUp);
    this.target.removeEventListener('blur', this.onBlur);
    this.target.removeEventListener('pointermove', this.onPointerMove);
    this.target.removeEventListener('pointerdown', this.onPointerDown);
    this.target.removeEventListener('contextmenu', this.onContextMenu);
    this.target.removeEventListener('pointerup', this.onPointerUp);
    this.target.removeEventListener('pointercancel', this.onPointerCancel);
    this.target.removeEventListener('lostpointercapture', this.onPointerCancel);
    this.attached = false;
  }

  onKeyDown(e) {
    if (e.key === 'Control') this.ctrlHeld = true;
    if (isTypingTarget(e.target)) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;   // ブラウザのショートカットを邪魔しない

    const actions = this.codeToActions.get(e.code);
    if (actions || e.code === 'F3') e.preventDefault();

    if (!e.repeat) this.rawQueue.push(e.code);
    this.heldCodes.add(e.code);
    if (!actions) return;

    for (const action of actions) {
      if (e.repeat && !REPEATABLE.has(action)) continue;
      this.queue.push({ action, shift: e.shiftKey, repeat: e.repeat, source: 'key' });
    }
  }

  onKeyUp(e) {
    if (e.key === 'Control') this.ctrlHeld = false;
    this.heldCodes.delete(e.code);
  }

  onPointerUp(e) {
    if (e.button === 2) { this.pointer.rightDown = false; this.rightPress = null; }
    if (e.button !== 0 || !this.press) return;
    if (this.press.id != null && e.pointerId != null && e.pointerId !== this.press.id) return;
    const pr = this.press;
    this.press = null;
    const p = this.mapPointer(e.clientX, e.clientY);
    const vx = p.x - pr.x;
    const vy = p.y - pr.y;
    const dist = Math.hypot(vx, vy);
    const G = this.gesture;
    if (pr.aim) this.queue.push({ action: 'aimRelease', shift: false, repeat: false, source: 'pointer', x: p.x, y: p.y, moved: (pr.maxD ?? dist) >= G.flickPx / 2, heldMs: now() - (pr.aimAt ?? 0), pick: pr.pick });   // heldMs：攻撃準備に入ってからの長さ
    else if (G.padPx > 0) {
      // 3×3 のます目（2026-12-21）：離した所のますの向きへ攻撃。まん中のますで離す：いちど外へ出ていれば「やめる」・出ていなければ、ふつうのクリック
      const c = padCell(vx, vy, G.padPx);
      if (c.dx || c.dy) this.queue.push({ action: 'flick', shift: false, repeat: false, source: 'pointer', x: pr.x, y: pr.y, vx: c.dx, vy: c.dy });
      else if ((pr.maxD ?? 0) >= G.padPx / 2) this.queue.push({ action: 'flickCancel', shift: false, repeat: false, source: 'pointer', x: pr.x, y: pr.y });
      else for (const action of ['click', 'struggle']) this.queue.push({ action, shift: e.shiftKey, repeat: false, source: 'pointer', x: pr.x, y: pr.y, pick: pr.pick });
    }
    else if (dist >= G.flickPx) this.queue.push({ action: 'flick', shift: false, repeat: false, source: 'pointer', x: pr.x, y: pr.y, vx, vy });
    else for (const action of ['click', 'struggle']) this.queue.push({ action, shift: e.shiftKey, repeat: false, source: 'pointer', x: pr.x, y: pr.y, pick: pr.pick });
  }

  // 押していた指・ボタンを、離したと分からないまま失った：長押しの攻撃準備は取り消す（撃たない）
  onPointerCancel(e) {
    if (e?.type === 'pointercancel') { this.pointer.rightDown = false; this.rightPress = null; }
    const pr = this.press;
    if (!pr) return;   // ふつうに離したあと（pointerup の後の lostpointercapture）は、もう消えている
    if (pr.id != null && e?.pointerId != null && e.pointerId !== pr.id) return;
    this.dropPress();
  }

  dropPress() {
    const pr = this.press;
    this.press = null;
    if (pr?.aim) this.queue.push({ action: 'aimCancel', shift: false, repeat: false, source: 'pointer' });
  }

  /** そのアクションに割り当てたキーか（キー設定から読む。直書きのキーを減らす） */
  is(action, code) {
    return (this.actionToCodes.get(action) ?? []).includes(code);
  }

  onBlur() {
    this.ctrlHeld = false;
    this.dropPress();
    this.pointer.rightDown = false;
    this.rightPress = null;
    this.heldCodes.clear();
  }

  onPointerMove(e) {
    this.ctrlHeld = e.ctrlKey;   // 離したのを取りこぼしても、マウスを動かせば直る
    const p = this.mapPointer(e.clientX, e.clientY);
    this.pointer.x = p.x;
    this.pointer.y = p.y;
    if (this.press) this.press.maxD = Math.max(this.press.maxD ?? 0, Math.hypot(p.x - this.press.x, p.y - this.press.y));   // なぞり始めたか（長押しと分ける）
    if (this.rightPress) {
      // 右ボタンを離したのを取りこぼした（ウィンドウの外で離した）：動かしたときに気づく
      if (e.buttons != null && !(e.buttons & 2)) this.rightPress = null;
      else this.rightPress.maxD = Math.max(this.rightPress.maxD ?? 0, Math.hypot(p.x - this.rightPress.x, p.y - this.rightPress.y));
    }
    // ゲーム画面（キャンバス）の上にいるか。メニューなどの上では見つめない
    this.pointer.overCanvas = typeof HTMLCanvasElement !== 'undefined' && e.target instanceof HTMLCanvasElement;
  }

  onPointerDown(e) {
    // ゲーム画面（キャンバス）を押したときだけ。メニュー・ボタンなど DOM の上は別扱い
    if (typeof HTMLCanvasElement !== 'undefined' && !(e.target instanceof HTMLCanvasElement)) return;
    if (e.button === 2) {
      this.pointer.rightDown = true;   // 拘束中の長押し：自分から押し付ける
      // 右クリック：その方向を向く（ターンは進まない）
      const q = this.mapPointer(e.clientX, e.clientY);
      this.queue.push({ action: 'look', shift: e.shiftKey, repeat: false, source: 'pointer', x: q.x, y: q.y });
      // 右の長押し（2026-12-09）：敵の上なら、調べる（app/aiming.js の inspectHoldFrame が見る）。拘束中は押し付けなので使わない
      this.rightPress = { x: q.x, y: q.y, t: now(), maxD: 0, done: false };
      return;
    }
    if (e.button === 1) {
      const q = this.mapPointer(e.clientX, e.clientY);
      this.queue.push({ action: 'inspect', shift: false, repeat: false, source: 'pointer', x: q.x, y: q.y });
      return;
    }
    if (e.button !== 0) return;
    const p = this.mapPointer(e.clientX, e.clientY);
    this.pointer.x = p.x;
    this.pointer.y = p.y;
    const pick = this.pickAt?.(p.x, p.y) ?? null;
    // 身ぶりを見るとき：離したときに、クリック・フリック・攻撃準備のどれかにする
    if (this.gestures && (typeof HTMLCanvasElement === 'undefined' || e.target instanceof HTMLCanvasElement)) {
      this.press = { x: p.x, y: p.y, t: now(), aim: false, id: e.pointerId, pick };
      // 離すまで、このキャンバスが受け取る（ウィンドウの外で離しても pointerup が届く）
      try { e.target.setPointerCapture?.(e.pointerId); } catch { /* 捕まえられない環境では、そのまま */ }
      return;
    }
    // 左クリックは、決定（click）と脱出連打（struggle）の両方として届く
    for (const action of ['click', 'struggle']) {
      this.queue.push({ action, shift: e.shiftKey, repeat: false, source: 'pointer', x: p.x, y: p.y, pick });
    }
  }

  isDown(action) {
    const codes = this.actionToCodes.get(action) ?? [];
    return codes.some((code) => this.heldCodes.has(code));
  }

  drain() {
    const q = this.queue;
    this.queue = [];
    return q;
  }

  drainRaw() {
    const q = this.rawQueue;
    this.rawQueue = [];
    return q;
  }
}