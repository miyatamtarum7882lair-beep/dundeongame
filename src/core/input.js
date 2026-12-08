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
    // 2026-12-08：左クリックの身ぶり（探索中だけ。main.js が gestures を立てる）
    //   押してなぞる＝フリック（離したとき、その方向へ攻撃。速さは問わない）／動かさずに離す＝クリック（移動）／長押し＝攻撃準備（main.js が press.aim を立てる）
    this.gestures = false;
    this.gesture = { flickPx: 26 };
    this.press = null;   // { x, y, t, aim }

    this.onKeyDown = this.onKeyDown.bind(this);
    this.onKeyUp = this.onKeyUp.bind(this);
    this.onBlur = this.onBlur.bind(this);
    this.onPointerMove = this.onPointerMove.bind(this);
    this.onPointerDown = this.onPointerDown.bind(this);
    this.onPointerUp = this.onPointerUp.bind(this);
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
    this.attached = true;
  }

  detach() {
    this.target.removeEventListener('keydown', this.onKeyDown);
    this.target.removeEventListener('keyup', this.onKeyUp);
    this.target.removeEventListener('blur', this.onBlur);
    this.target.removeEventListener('pointermove', this.onPointerMove);
    this.target.removeEventListener('pointerdown', this.onPointerDown);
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
    if (e.button === 2) this.pointer.rightDown = false;
    if (e.button !== 0 || !this.press) return;
    const pr = this.press;
    this.press = null;
    const p = this.mapPointer(e.clientX, e.clientY);
    const vx = p.x - pr.x;
    const vy = p.y - pr.y;
    const dist = Math.hypot(vx, vy);
    const G = this.gesture;
    if (pr.aim) this.queue.push({ action: 'aimRelease', shift: false, repeat: false, source: 'pointer', x: p.x, y: p.y, moved: dist >= G.flickPx });
    else if (dist >= G.flickPx) this.queue.push({ action: 'flick', shift: false, repeat: false, source: 'pointer', x: pr.x, y: pr.y, vx, vy });
    else for (const action of ['click', 'struggle']) this.queue.push({ action, shift: e.shiftKey, repeat: false, source: 'pointer', x: pr.x, y: pr.y });
  }

  onBlur() {
    this.ctrlHeld = false;
    this.press = null;
    this.pointer.rightDown = false;
    this.heldCodes.clear();
  }

  onPointerMove(e) {
    this.ctrlHeld = e.ctrlKey;   // 離したのを取りこぼしても、マウスを動かせば直る
    const p = this.mapPointer(e.clientX, e.clientY);
    this.pointer.x = p.x;
    this.pointer.y = p.y;
    if (this.press) this.press.maxD = Math.max(this.press.maxD ?? 0, Math.hypot(p.x - this.press.x, p.y - this.press.y));   // なぞり始めたか（長押しと分ける）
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
    // 身ぶりを見るとき：離したときに、クリック・フリック・攻撃準備のどれかにする
    if (this.gestures && (typeof HTMLCanvasElement === 'undefined' || e.target instanceof HTMLCanvasElement)) {
      this.press = { x: p.x, y: p.y, t: now(), aim: false };
      return;
    }
    // 左クリックは、決定（click）と脱出連打（struggle）の両方として届く
    for (const action of ['click', 'struggle']) {
      this.queue.push({ action, shift: e.shiftKey, repeat: false, source: 'pointer', x: p.x, y: p.y });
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