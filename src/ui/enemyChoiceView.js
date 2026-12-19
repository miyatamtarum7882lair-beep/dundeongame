// File: src/ui/enemyChoiceView.js
// 敵の技に対する選択肢の画面。一枚絵を全画面に出し、台詞と2つの選択肢を表示する。
//
// 演出の流れ
//   登場     桃色の光が広がり、一枚絵が寄ってくる。台詞は1文字ずつ出る。選択肢は下から浮かぶ
//   待つ間   鼓動に合わせて画面の縁が脈打ち、下からハートが立ちのぼる。絵はじわじわ迫ってくる
//   3秒後    鼓動が速くなり、縁がピンクに染まってハートが増える。「受け入れる」が大きく光り、
//            「断る」は少しかすむ（誘惑に負けそうになる）
//   決めた後 受け入れ：ハートがはじけ、絵がさらに迫る / 断る：ハートの輪郭が散る
//
// 2026-12-11 作り直し：迷っているあいだに、誘いが深まる
//   ・振り払う（1）は、押し続けないと効かない（長さは、その子に負けてきたぶん長い）。受け入れる（2）は、ひと押し
//   ・押し続けているあいだ、その子がすがってくる。途中で離すと「ほら、やめた♡」
//   ・受け入れる側へ手（マウス）が寄ると、その子が気づいて、時間が速く流れる
//   ・時間とともに台詞が深まり（その子の台詞 → 気持ちの代弁 → とどめ）、画面の下に主人公の胸の内が浮かぶ
//   ・「わざと当たる」のボタンは外した。見とれる技は、答えられないまま時間が切れると、その場で当たる
// 光は点滅させず、ゆっくり強まって弱まる（明滅の刺激を避ける）。
import { registerWorldCover } from './worldCover.js';

const el = (tag, text = '') => {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  return node;
};

const style = (node, values) => Object.assign(node.style, values);
const DPR = () => Math.min(2, window.devicePixelRatio || 1);
const rand = (lo, hi) => lo + Math.random() * (hi - lo);
const easeOut = (t) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);

// 警告後に画面の縁に漂うハート
const EDGE_HEARTS = [
  { x: 0.07, y: 0.12, size: 0.084, phase: 0.2, outline: true },
  { x: 0.22, y: 0.08, size: 0.052, phase: 1.3 },
  { x: 0.47, y: 0.06, size: 0.044, phase: 2.5 },
  { x: 0.78, y: 0.10, size: 0.058, phase: 3.1, outline: true },
  { x: 0.94, y: 0.24, size: 0.070, phase: 0.9 },
  { x: 0.96, y: 0.51, size: 0.045, phase: 2.1, outline: true },
  { x: 0.91, y: 0.77, size: 0.058, phase: 3.8 },
  { x: 0.73, y: 0.93, size: 0.049, phase: 1.8, outline: true },
  { x: 0.28, y: 0.94, size: 0.055, phase: 4.4 },
  { x: 0.06, y: 0.78, size: 0.069, phase: 2.9, outline: true },
  { x: 0.04, y: 0.48, size: 0.051, phase: 5.2 },
  { x: 0.17, y: 0.66, size: 0.035, phase: 1.1 },
  { x: 0.84, y: 0.57, size: 0.038, phase: 4.9 },
  { x: 0.64, y: 0.05, size: 0.033, phase: 0.6 }
];

function heartPath(g, cx, cy, s) {
  g.beginPath();
  g.moveTo(cx, cy + s * 0.9);
  g.bezierCurveTo(cx - s * 1.3, cy + s * 0.1, cx - s * 0.9, cy - s * 0.9, cx, cy - s * 0.35);
  g.bezierCurveTo(cx + s * 0.9, cy - s * 0.9, cx + s * 1.3, cy + s * 0.1, cx, cy + s * 0.9);
  g.closePath();
}

function canvasContext(canvas) {
  const ratio = DPR();
  const width = window.innerWidth;
  const height = window.innerHeight;
  const pixelsWide = Math.max(1, Math.round(width * ratio));
  const pixelsHigh = Math.max(1, Math.round(height * ratio));
  if (canvas.width !== pixelsWide || canvas.height !== pixelsHigh) {
    canvas.width = pixelsWide;
    canvas.height = pixelsHigh;
  }
  const g = canvas.getContext('2d');
  g.setTransform(ratio, 0, 0, ratio, 0, 0);
  return { g, width, height };
}

// ボタンの脈動などの CSS アニメーション（1度だけ登録する）
function ensureStyles() {
  if (document.getElementById('enemy-choice-style')) return;
  const css = el('style');
  css.id = 'enemy-choice-style';
  css.textContent = `
@keyframes ecv-accept-glow {
  0%, 100% { box-shadow: 0 0 18px 2px rgba(255, 79, 163, .55), inset 0 0 18px rgba(255, 200, 230, .25); }
  50% { box-shadow: 0 0 34px 8px rgba(255, 79, 163, .85), inset 0 0 26px rgba(255, 220, 240, .45); }
}
@keyframes ecv-ribbon-shine {
  0% { background-position: -200% 0; }
  100% { background-position: 200% 0; }
}
.ecv-btn { transition: transform .35s ease, opacity .35s ease, filter .35s ease; }
.ecv-btn:hover { transform: translateY(-2px) scale(1.02); filter: brightness(1.12); }
.ecv-accept { animation: ecv-accept-glow 1.1s ease-in-out infinite; }
.ecv-warn .ecv-accept { animation-duration: .65s; transform: scale(1.05); }
.ecv-warn .ecv-resist { opacity: .72; transform: scale(.96); filter: saturate(.6); }
.ecv-resist.ecv-holding { transform: scale(.98) !important; opacity: 1 !important; filter: none !important; }
@keyframes ecv-inner-in { 0% { opacity: 0; transform: translateY(8px); letter-spacing: .3em; } 100% { opacity: 1; transform: translateY(0); letter-spacing: .08em; } }
@keyframes ecv-nudge { 0% { transform: translateY(0) scale(1); } 35% { transform: translateY(3px) scale(1.012); } 100% { transform: translateY(0) scale(1); } }
.ecv-nudge { animation: ecv-nudge .5s ease-out; }
`;
  document.head.append(css);
}

export class EnemyChoiceView {
  /**
   * @param {object} o
   * @param {object} o.cfg B.temptation
   * @param {string} o.fontFamily
   * @param {(id:string) => Promise<HTMLImageElement|null>} o.loadPortrait
   * @param {(answer:string) => void} o.onChoose
   * @param {() => void} [o.onWarning] 3秒経過
   * @param {(strength:number) => void} [o.onBeat] 鼓動のたび（音を鳴らす）
   * @param {() => boolean} [o.isReduced] 演出を控えめにする設定
   * @param {() => number} [o.timerSpeed] 制限時間が減る速さ（設定「選択肢の制限時間」。0 なら止まる。2026-12-09）
   */
  constructor({ cfg, fontFamily, loadPortrait, onChoose, onWarning = () => {}, onBeat = () => {}, onWhisper = () => {}, isReduced = () => false, timerSpeed = () => 1 }) {
    this.onWhisper = onWhisper;
    this.cfg = cfg;
    this.timerSpeed = timerSpeed;
    this.fontFamily = fontFamily;
    this.loadPortrait = loadPortrait;
    this.onChoose = onChoose;
    this.onWarning = onWarning;
    this.onBeat = onBeat;
    this.isReduced = isReduced;
    this.current = null;
    window.addEventListener('keydown', (event) => {
      if (!this.current || this.current.answer) return;
      if (event.key === '1' || event.key === 'ArrowLeft') { if (!event.repeat) this.holdStart('key'); }
      else if (event.key === '2' || event.key === 'ArrowRight') this.choose('accept');
      else return;
      event.preventDefault();
    });
    window.addEventListener('keyup', (event) => {
      if (event.key === '1' || event.key === 'ArrowLeft') this.holdEnd('key');
    });
    window.addEventListener('pointerup', () => this.holdEnd('pointer'));
  }

  active() {
    return Boolean(this.current);
  }

  show({ enemyId, name, skillName, choice, theme = null, notes = null, tempt = null }) {
    this.clear();
    ensureStyles();
    const main = theme?.main ?? '#ff7ac0';
    const glow = theme?.glow ?? '#ffe3f2';
    const root = el('div');
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', `${name}の${skillName}`);
    style(root, {
      position: 'fixed', inset: '0', zIndex: '700', overflow: 'hidden',
      color: '#fff', fontFamily: this.fontFamily, background: '#180d26'
    });

    const portrait = el('canvas');
    style(portrait, {
      position: 'absolute', inset: '0', width: '100%', height: '100%',
      opacity: String(this.cfg.portraitAlpha), pointerEvents: 'none'
    });
    const shade = el('div');
    style(shade, {
      position: 'absolute', inset: '0', pointerEvents: 'none',
      background: 'linear-gradient(to bottom, rgba(12, 4, 24, .68), rgba(14, 5, 22, .08) 36%, rgba(17, 5, 27, .12) 58%, rgba(10, 4, 20, .83))'
    });
    const fx = el('canvas');
    style(fx, { position: 'absolute', inset: '0', width: '100%', height: '100%', pointerEvents: 'none' });

    const foreground = el('section');
    style(foreground, {
      position: 'relative', zIndex: '1', display: 'flex', flexDirection: 'column',
      justifyContent: 'space-between', alignItems: 'center', gap: '20px',
      width: '100%', height: '100%', maxHeight: '100dvh', overflowY: 'auto',
      boxSizing: 'border-box', padding: 'clamp(18px, 3.5vw, 48px)'
    });

    const speech = el('div');
    style(speech, {
      position: 'relative', width: 'min(820px, 100%)', padding: '30px 26px 16px', boxSizing: 'border-box',
      background: 'linear-gradient(180deg, rgba(40, 10, 40, .5), rgba(18, 6, 28, .42))',   // 後ろの一枚絵が透けて見えるように
      border: `2px solid ${main}`, borderRadius: '18px',
      boxShadow: `0 12px 38px rgba(0, 0, 0, .45), 0 0 26px ${main}66, inset 0 0 22px ${main}22`,
      backdropFilter: 'blur(1.5px)',
      transform: 'translateY(-24px)', opacity: '0', transition: 'transform .45s cubic-bezier(.2,1.4,.4,1), opacity .35s ease'
    });
    // 技名のリボン
    const ribbon = el('div', `♥ ${skillName} ♥`);
    style(ribbon, {
      position: 'absolute', left: '50%', top: '-18px', transform: 'translateX(-50%)',
      padding: '6px 26px', borderRadius: '999px', whiteSpace: 'nowrap',
      fontSize: 'clamp(15px, 2.1vw, 21px)', fontWeight: '900', letterSpacing: '.04em', color: '#fff',
      textShadow: '0 1px 3px rgba(80, 0, 40, .9)',
      background: `linear-gradient(100deg, ${main} 0%, ${glow} 45%, ${main} 55%, ${main} 100%)`,
      backgroundSize: '200% 100%', animation: 'ecv-ribbon-shine 2.4s linear infinite',
      boxShadow: `0 0 18px ${main}aa, 0 3px 10px rgba(0, 0, 0, .4)`, border: '2px solid rgba(255, 240, 250, .85)'
    });
    const speaker = el('div', name);
    style(speaker, { color: glow, fontSize: '15px', fontWeight: 'bold', letterSpacing: '.06em' });
    const line = el('p', '');
    style(line, {
      margin: '10px 0 12px', minHeight: '1.45em', fontSize: 'clamp(20px, 3.1vw, 31px)', fontWeight: 'bold',
      lineHeight: '1.45', textShadow: `0 2px 4px #210c21, 0 0 14px ${main}88`
    });
    // 残り時間：ハートの付いたゲージ
    const timerRow = el('div');
    style(timerRow, { display: 'flex', alignItems: 'center', gap: '10px' });
    const timerTrack = el('div');
    style(timerTrack, {
      position: 'relative', flex: '1', height: '10px', borderRadius: '999px',
      background: 'rgba(0, 0, 0, .55)', border: '1px solid rgba(255, 190, 225, .45)', overflow: 'visible'
    });
    const timerFill = el('div');
    style(timerFill, {
      position: 'absolute', left: '0', top: '0', bottom: '0', width: '100%', borderRadius: '999px',
      background: `linear-gradient(90deg, ${main}, ${glow})`, boxShadow: `0 0 10px ${main}`
    });
    const timerHeart = el('div', '♥');
    style(timerHeart, {
      position: 'absolute', top: '50%', left: '100%', transform: 'translate(-50%, -54%)',
      fontSize: '22px', color: '#fff0f7', textShadow: `0 0 8px ${main}, 0 0 2px #000`
    });
    timerTrack.append(timerFill, timerHeart);
    const timer = el('div', `${this.cfg.timeoutSec.toFixed(1)}`);
    style(timer, { color: '#ffd1e7', fontSize: '14px', fontWeight: 'bold', minWidth: '44px', textAlign: 'right' });
    timerRow.append(timerTrack, timer);
    speech.append(ribbon, speaker, line, timerRow);

    const buttons = el('div');
    style(buttons, {
      display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '14px',
      width: 'min(780px, 100%)', padding: '14px', borderRadius: '16px',
      boxSizing: 'border-box', background: 'rgba(12, 6, 22, .5)', backdropFilter: 'blur(6px)',
      transform: 'translateY(40px)', opacity: '0', transition: 'transform .5s cubic-bezier(.2,1.3,.4,1) .15s, opacity .4s ease .15s'
    });
    const makeButton = (label, answer, note = '') => {
      const button = el('button', '');
      const title = el('div', label);
      button.append(title);
      if (note) {
        const sub = el('div', note);
        style(sub, { marginTop: '5px', font: `600 clamp(11px, 1.5vw, 13px) ${this.fontFamily}`, lineHeight: '1.35', opacity: '.92', whiteSpace: 'normal' });
        button.append(sub);
      }
      button.type = 'button';
      button.className = `ecv-btn ${answer === 'resist' ? 'ecv-resist' : 'ecv-accept'}`;
      style(button, { position: 'relative', overflow: 'hidden' });
      style(button, {
        flex: '1 1 230px', minHeight: '64px', padding: '13px 20px',
        border: answer === 'resist' ? '2px solid rgba(220, 200, 230, .7)' : '2px solid rgba(255, 220, 240, .95)',
        borderRadius: '14px',
        background: answer === 'resist'
          ? 'linear-gradient(180deg, rgba(70, 64, 92, .92), rgba(38, 34, 56, .92))'
          : `linear-gradient(180deg, ${main}, #b0005a)`,
        color: '#fff', cursor: 'pointer', font: `bold clamp(17px, 2.6vw, 22px) ${this.fontFamily}`,
        textShadow: '0 1px 3px rgba(0, 0, 0, .6)'
      });
      if (answer === 'resist') {
        // 押し続けて振り払う：中を白い光が満ちていく
        button.addEventListener('pointerdown', (ev) => { ev.preventDefault(); this.holdStart('pointer'); });
        button.addEventListener('pointerleave', () => this.holdEnd('pointer'));
      } else {
        button.addEventListener('click', () => this.choose(answer));
        button.addEventListener('pointerenter', () => this.hoverAccept(true));
        button.addEventListener('pointerleave', () => this.hoverAccept(false));
      }
      return button;
    };
    const resistBtn = makeButton(`1  ${choice.resistLabel}`, 'resist', notes?.resist ?? '');
    const holdFill = el('div');
    style(holdFill, { position: 'absolute', left: '0', top: '0', bottom: '0', width: '0%', pointerEvents: 'none',
      background: 'linear-gradient(90deg, rgba(255, 255, 255, .05), rgba(235, 225, 255, .42))', boxShadow: 'inset -3px 0 8px rgba(255, 255, 255, .6)' });
    const holdHint = el('div', '押し続けて、振り払う');
    style(holdHint, { position: 'absolute', right: '10px', top: '6px', font: `600 11px ${this.fontFamily}`, opacity: '.75', pointerEvents: 'none' });
    resistBtn.prepend(holdFill);
    resistBtn.append(holdHint);
    const acceptBtn = makeButton(`2  ♥ ${choice.acceptLabel}`, 'accept', notes?.accept ?? '');
    buttons.append(resistBtn, acceptBtn);
    // いやな予感（2026-12-12。契約の誘い）：受ける札の上に、その子の一言
    if (notes?.warn) {
      const warn = el('div', `⚠ ${notes.warn}`);
      style(warn, { width: '100%', textAlign: 'center', color: '#ff7ab8', font: `700 clamp(13px, 1.9vw, 17px) ${this.fontFamily}`, letterSpacing: '.06em', textShadow: '0 0 8px rgba(255, 45, 134, .8), 0 2px 3px rgba(0, 0, 0, .8)' });
      buttons.prepend(warn);
    }
    // どんな技か・答えないとどうなるか
    if (notes) {
      const info = el('div', `技：${notes.skill}　／　${notes.timeout}`);
      style(info, { width: '100%', textAlign: 'center', color: '#ffd6ec', font: `600 clamp(11px, 1.5vw, 13px) ${this.fontFamily}`, lineHeight: '1.4' });
      buttons.prepend(info);
    }
    // 主人公の胸の内（台詞ではなく、地の文。主人公はしゃべらない）
    const inner = el('div', '');
    style(inner, {
      minHeight: '1.5em', marginTop: 'auto', marginBottom: '-8px', textAlign: 'center', color: '#ffd9ee',
      font: `600 clamp(15px, 2.2vw, 20px) ${this.fontFamily}`, letterSpacing: '.08em',
      textShadow: '0 0 10px rgba(255, 79, 163, .9), 0 2px 3px rgba(0, 0, 0, .8)', pointerEvents: 'none'
    });
    foreground.append(speech, inner, buttons);
    root.append(portrait, shade, fx, foreground);
    document.body.append(root);
    registerWorldCover(root);   // 透けない・画面いっぱい：下のマップを描かない（2026-12-19）

    const entry = {
      root, portrait, fx, line, timer, timerFill, timerHeart, buttons, speech, name, image: null, choice,
      main, glow, elapsed: 0, answer: null, replyLeft: 0, answerAge: 0,
      fullText: `「${choice.intro}」`, typed: 0,
      particles: [], spawnAcc: 0, beatAt: 0.35, beatAge: 9, warned: false,
      tempt, inner, resistBtn, acceptBtn, holdFill, holdHint,
      hold: 0, holding: null, pleaded: false, slipped: false, hovering: false, hoverSaid: false, hoverAge: 0,
      pushStage: 0, innerStage: -1, lean: 0
    };
    this.current = entry;
    requestAnimationFrame(() => {
      if (this.current !== entry) return;
      speech.style.transform = 'translateY(0)';
      speech.style.opacity = '1';
      buttons.style.transform = 'translateY(0)';
      buttons.style.opacity = '1';
    });
    this.paint(entry);
    void this.loadPortrait(enemyId).then((image) => {
      if (this.current !== entry) return;
      entry.image = image;
      this.paint(entry);
    }).catch((error) => console.error('敵の会話画像を読み込めませんでした', error));
  }

  // 一枚絵：登場で寄ってきて、待つ間じわじわ迫る。鼓動に合わせてわずかに脈打つ
  paintPortrait(entry) {
    const { g, width, height } = canvasContext(entry.portrait);
    g.clearRect(0, 0, width, height);
    g.fillStyle = '#25132c';
    g.fillRect(0, 0, width, height);
    const image = entry.image;
    if (!image) {
      g.fillStyle = '#ffc5e2';
      g.font = `bold ${Math.min(56, Math.max(26, width * 0.06))}px ${this.fontFamily}`;
      g.textAlign = 'center';
      g.fillText(entry.name, width / 2, height / 2);
      return;
    }
    const reduced = this.isReduced();
    const enter = 1.05 - 0.05 * easeOut(entry.elapsed / 0.7);
    // 待つほど、迫ってくる。受け入れる側へ手が寄ると、さらに寄ってくる
    const creep = 0.07 * Math.pow(Math.min(1, entry.elapsed / this.cfg.timeoutSec), 1.4) + 0.035 * entry.lean;
    const beat = reduced ? 0 : 0.006 * this.beatEnvelope(entry);
    const after = entry.answer && entry.answer !== 'resist' ? 0.05 * easeOut(entry.answerAge / 0.5) : 0;
    const zoom = (reduced ? 1 : enter) + creep + beat + after;
    // 背景：同じ絵を画面いっぱいに広げて、ぼかして暗くする
    const cover = Math.max(width / image.width, height / image.height) * 1.08;
    g.save();
    g.filter = 'blur(18px) brightness(0.55) saturate(1.2)';
    g.drawImage(image, (width - image.width * cover) / 2, (height - image.height * cover) / 2, image.width * cover, image.height * cover);
    g.restore();
    // 本体：全身が見えるように、画面に収める（上下の文字・ボタンの分だけ少し余白を取る）
    const scale = Math.min(width / image.width, (height * 0.98) / image.height) * zoom;
    const w = image.width * scale;
    const h = image.height * scale;
    g.drawImage(image, (width - w) / 2, (height - h) / 2, w, h);
  }

  // 鼓動の強さ（0〜1）。拍の直後に強く、なめらかに弱まる
  beatEnvelope(entry) {
    const a = entry.beatAge;
    if (a < 0.08) return a / 0.08;
    return Math.max(0, 1 - (a - 0.08) / 0.4);
  }

  paintFx(entry) {
    const { g, width, height } = canvasContext(entry.fx);
    g.clearRect(0, 0, width, height);
    const reduced = this.isReduced();
    const warn = entry.elapsed >= this.cfg.warningSec;
    const beat = this.beatEnvelope(entry);
    const unit = Math.min(width, height);

    // 登場の桃色の光（ゆっくり広がって消える）
    if (entry.elapsed < 0.7) {
      const k = entry.elapsed / 0.7;
      const grad = g.createRadialGradient(width / 2, height / 2, 0, width / 2, height / 2, Math.max(width, height) * (0.3 + 0.7 * k));
      grad.addColorStop(0, `rgba(255, 140, 200, ${(0.5 * (1 - k)).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(255, 79, 163, 0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, width, height);
    }

    // 縁の脈動。警告後はピンクに染まって強くなる
    const base = warn ? 0.32 : 0.14;
    const edge = base + (reduced ? 0 : (warn ? 0.22 : 0.1) * beat);
    const vignette = g.createRadialGradient(width / 2, height / 2, unit * 0.32, width / 2, height / 2, Math.hypot(width, height) * 0.6);
    vignette.addColorStop(0, 'rgba(255, 60, 160, 0)');
    vignette.addColorStop(1, `rgba(255, 60, 160, ${edge.toFixed(3)})`);
    g.fillStyle = vignette;
    g.fillRect(0, 0, width, height);

    // 下から桃色のもやが満ちていく（待つほど濃い。受け入れる側へ手が寄ると、さらに）
    const mist = Math.min(1, entry.elapsed / this.cfg.timeoutSec) * 0.32 + 0.1 * (entry.lean ?? 0);
    if (mist > 0.01) {
      const mg = g.createLinearGradient(0, height, 0, height * (0.55 - 0.25 * mist));
      mg.addColorStop(0, `rgba(255, 90, 170, ${mist.toFixed(3)})`);
      mg.addColorStop(1, 'rgba(255, 90, 170, 0)');
      g.fillStyle = mg;
      g.fillRect(0, 0, width, height);
    }
    // 振り払おうと力をこめているあいだ：縁が少し冷める
    if (entry.holding && entry.hold > 0) {
      g.fillStyle = `rgba(200, 210, 255, ${(0.12 * entry.hold).toFixed(3)})`;
      g.fillRect(0, 0, width, height);
    }

    // 立ちのぼるハート
    g.lineJoin = 'round';
    for (const p of entry.particles) {
      const k = p.age / p.life;
      const x = p.x * width + Math.sin(p.age * p.swayHz + p.phase) * p.sway;
      const y = p.y * height - p.rise * easeOut(k) * height;
      const s = unit * p.size * (p.burst ? 1 - 0.4 * k : 0.8 + 0.2 * Math.sin(k * Math.PI));
      const a = Math.min(1, k / 0.15, (1 - k) / 0.35);
      if (a <= 0) continue;
      heartPath(g, x + (p.vx ?? 0) * p.age, y + (p.vy ?? 0) * p.age, s);
      g.shadowColor = 'rgba(255, 87, 178, .85)';
      g.shadowBlur = 14;
      if (p.outline) {
        g.strokeStyle = `rgba(255, 225, 245, ${(0.9 * a).toFixed(3)})`;
        g.lineWidth = Math.max(2, s * 0.12);
        g.stroke();
      } else {
        g.fillStyle = `${p.color}${Math.round(a * 200).toString(16).padStart(2, '0')}`;
        g.fill();
      }
    }
    g.shadowBlur = 0;

    // 警告後：縁に漂う大きなハート
    if (warn) {
      const age = entry.elapsed - this.cfg.warningSec;
      const appear = Math.min(1, age / 0.55);
      for (const heart of EDGE_HEARTS) {
        const x = width * heart.x + Math.sin(age * 0.65 + heart.phase) * 10;
        const y = height * heart.y - Math.min(age, 3) * 7 + Math.cos(age * 0.52 + heart.phase) * 7;
        const size = unit * heart.size * (1 + (reduced ? 0 : 0.08 * beat));
        heartPath(g, x, y, size);
        g.shadowColor = 'rgba(255, 87, 178, .85)';
        g.shadowBlur = 18;
        g.fillStyle = `rgba(255, 195, 230, ${((heart.outline ? 0.11 : 0.4) * appear).toFixed(3)})`;
        g.strokeStyle = `rgba(255, 220, 244, ${(0.85 * appear).toFixed(3)})`;
        g.lineWidth = Math.max(3, size * 0.075);
        g.fill();
        g.stroke();
      }
      g.shadowBlur = 0;
    }

    // 決めた瞬間の光（受け入れ：濃いピンク / 断る：白）
    if (entry.answer && entry.answerAge < 0.6) {
      const k = entry.answerAge / 0.6;
      const color = entry.answer === 'resist' ? '255, 240, 250' : '255, 60, 160';
      g.fillStyle = `rgba(${color}, ${(0.35 * (1 - k) * (1 - k)).toFixed(3)})`;
      g.fillRect(0, 0, width, height);
    }
  }

  paint(entry) {
    this.paintPortrait(entry);
    this.paintFx(entry);
  }

  spawnRising(entry) {
    const warn = entry.elapsed >= this.cfg.warningSec;
    entry.particles.push({
      x: rand(0.04, 0.96), y: rand(1.0, 1.08), rise: rand(0.35, 0.7),
      size: rand(0.012, warn ? 0.034 : 0.026), life: rand(2.2, 3.4), age: 0,
      sway: rand(8, 22), swayHz: rand(1.2, 2.4), phase: rand(0, 6),
      color: Math.random() < 0.5 ? '#ff4fa3' : '#ffb3d9', outline: Math.random() < 0.3
    });
  }

  // 決めた瞬間に、画面の中央からハートがはじける
  spawnBurst(entry, answer) {
    const resist = answer === 'resist';
    const count = this.isReduced() ? 10 : resist ? 22 : 40;
    for (let i = 0; i < count; i++) {
      const a = rand(0, Math.PI * 2);
      const sp = rand(220, resist ? 520 : 720);
      entry.particles.push({
        x: 0.5, y: 0.55, rise: 0, burst: true,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        size: rand(0.014, resist ? 0.03 : 0.045), life: rand(0.6, 1.0), age: 0,
        sway: 0, swayHz: 0, phase: 0,
        color: resist ? '#ffd6ec' : Math.random() < 0.6 ? '#ff2d86' : '#ff9fd0', outline: resist
      });
    }
  }

  // ---- 迷い（2026-12-11） ----
  /** その子の台詞を差し替える（1文字ずつ打ち直す）。kind は音の種類 */
  say(entry, text, kind) {
    if (!text || entry.answer) return;
    entry.fullText = `「${text}」`;
    entry.typed = 0;
    entry.line.textContent = '';
    entry.speech.classList.remove('ecv-nudge');
    void entry.speech.offsetWidth;
    entry.speech.classList.add('ecv-nudge');
    this.onWhisper(kind);
  }

  showInner(entry, i) {
    const text = entry.tempt?.inner?.[i];
    if (!text || entry.innerStage >= i) return;
    entry.innerStage = i;
    entry.inner.textContent = text;
    entry.inner.style.animation = 'none';
    void entry.inner.offsetWidth;
    entry.inner.style.animation = 'ecv-inner-in .9s ease-out forwards';
  }

  holdSec(entry) {
    const base = entry.tempt?.holdSec ?? 0.45;
    return (this.isReduced() ? 0.6 : 1) * base * (entry.warned ? (entry.tempt?.warnHoldMul ?? 1.35) : 1);
  }

  holdStart(src) {
    const entry = this.current;
    if (!entry || entry.answer || entry.holding) return;
    entry.holding = src;
    entry.resistBtn.classList.add('ecv-holding');
    // はじめて力をこめたとき：すがってくる
    if (!entry.pleaded && entry.tempt?.plea) {
      entry.pleaded = true;
      this.say(entry, entry.tempt.plea[Math.floor(Math.random() * entry.tempt.plea.length)], 'plea');
    }
  }

  holdEnd(src) {
    const entry = this.current;
    if (!entry || entry.holding !== src) return;
    entry.holding = null;
    entry.resistBtn.classList.remove('ecv-holding');
    // 振り払いかけて、手を止めた
    if (!entry.answer && !entry.slipped && entry.hold > 0.3 && entry.tempt?.slip) {
      entry.slipped = true;
      this.say(entry, entry.tempt.slip[Math.floor(Math.random() * entry.tempt.slip.length)], 'slip');
      this.showInner(entry, Math.max(1, entry.innerStage));
    }
  }

  hoverAccept(on) {
    const entry = this.current;
    if (!entry || entry.answer) return;
    entry.hovering = on;
    if (on && !entry.hoverSaid && entry.tempt?.hover && entry.elapsed > 0.6) {
      entry.hoverSaid = true;
      this.say(entry, entry.tempt.hover[Math.floor(Math.random() * entry.tempt.hover.length)], 'hover');
    }
  }

  choose(answer) {
    const entry = this.current;
    if (!entry || entry.answer) return;
    entry.holding = null;
    entry.answer = answer;
    entry.answerAge = 0;
    entry.replyLeft = this.cfg.replySec;
    entry.buttons.style.opacity = '0';
    entry.buttons.style.transform = answer === 'resist' ? 'translateY(30px)' : 'scale(1.08)';
    entry.buttons.style.pointerEvents = 'none';
    entry.timer.parentElement.style.visibility = 'hidden';
    if (answer === 'timeout' && entry.tempt?.entrance) entry.inner.textContent = '（見とれたまま、動けない……）';
    const line = answer === 'timeout' ? entry.choice.timeoutLine
      : answer === 'resist' ? entry.choice.resistLine : entry.choice.acceptLine;
    entry.fullText = `「${line}」`;
    entry.typed = 0;
    entry.line.textContent = '';
    this.spawnBurst(entry, answer);
    if (answer !== 'resist') this.onBeat(1);
  }

  update(dtSec) {
    const entry = this.current;
    if (!entry) return;
    const dt = Math.max(0, dtSec);
    const warn = entry.elapsed >= this.cfg.warningSec;

    // 台詞を1文字ずつ
    if (entry.typed < entry.fullText.length) {
      entry.typed = Math.min(entry.fullText.length, entry.typed + dt * 34);
      entry.line.textContent = entry.fullText.slice(0, Math.ceil(entry.typed));
    }
    // 鼓動。警告後は速くなる
    entry.beatAge += dt;
    entry.beatAt -= dt;
    if (entry.beatAt <= 0 && !entry.answer) {
      entry.beatAt += warn ? this.cfg.beatWarnSec : this.cfg.beatSec;
      entry.beatAge = 0;
      this.onBeat(warn ? 1 : 0.6);
    }
    // 立ちのぼるハート
    entry.spawnAcc += dt * (this.isReduced() ? 2 : warn ? 14 : 6);
    while (entry.spawnAcc >= 1) {
      entry.spawnAcc -= 1;
      this.spawnRising(entry);
    }
    for (const p of entry.particles) p.age += dt;
    entry.particles = entry.particles.filter((p) => p.age < p.life);

    if (entry.answer) {
      entry.answerAge += dt;
      entry.replyLeft -= dt;
      this.paint(entry);
      if (entry.replyLeft <= 0) {
        const answer = entry.answer;
        this.clear();
        this.onChoose(answer);
      }
      return;
    }
    // 押し続けて振り払う。離すと、溜めた分が戻っていく
    if (entry.holding) {
      entry.hold += dt / Math.max(0.1, this.holdSec(entry));
      if (entry.hold >= 1) {
        entry.holdFill.style.width = '100%';
        this.choose('resist');
        return;
      }
    } else {
      entry.hold = Math.max(0, entry.hold - dt * (this.cfg.resistHold?.decayPerSec ?? 1.2));
    }
    entry.holdFill.style.width = `${(entry.hold * 100).toFixed(1)}%`;
    // 受け入れる側へ手が寄っているあいだ、時間が速く流れ、絵が寄ってくる
    entry.lean += ((entry.hovering ? 1 : 0) - entry.lean) * Math.min(1, dt * 3);
    const speed = Math.max(0, this.timerSpeed() ?? 1) * (entry.hovering ? (this.cfg.hoverTimeMul ?? 1.5) : 1);
    entry.elapsed += dt * speed;
    // 時間とともに、誘いが深まる（台詞・胸の内）
    const T = this.cfg.timeoutSec;
    const steps = [0.3 * T, this.cfg.warningSec, 0.8 * T];
    const pushes = entry.tempt?.pushes ?? [];
    while (entry.pushStage < steps.length && entry.elapsed >= steps[entry.pushStage]) {
      const i = entry.pushStage++;
      if (!entry.holding) this.say(entry, pushes[i], i === 2 ? 'last' : 'push');
      this.showInner(entry, i);
    }
    // 振り払う側は、だんだん重く、かすんでいく（押し続けているあいだは、はっきり）
    const k = Math.min(1, entry.elapsed / T);
    if (!entry.holding) {
      entry.resistBtn.style.opacity = (1 - 0.4 * k).toFixed(3);
      entry.resistBtn.style.filter = `saturate(${(1 - 0.6 * k).toFixed(2)}) blur(${(0.9 * k * k).toFixed(2)}px)`;
    }
    entry.acceptBtn.style.transform = `scale(${(1 + 0.07 * k + 0.03 * entry.lean).toFixed(3)})`;
    if (entry.elapsed >= this.cfg.warningSec && !entry.warned) {
      entry.warned = true;
      entry.root.classList.add('ecv-warn');
      this.onWarning();
    }
    const left = Math.max(0, this.cfg.timeoutSec - entry.elapsed);
    const ratio = left / this.cfg.timeoutSec;
    entry.timerFill.style.width = `${(ratio * 100).toFixed(1)}%`;
    entry.timerHeart.style.left = `${(ratio * 100).toFixed(1)}%`;
    entry.timer.textContent = speed === 0 ? '待ってくれる' : `${entry.tempt?.entrance ? '見とれるまで ' : ''}${left.toFixed(1)}`;
    this.paint(entry);
    if (speed > 0 && entry.elapsed >= this.cfg.timeoutSec) this.choose('timeout');
  }

  clear() {
    this.current?.root.remove();
    this.current = null;
  }
}
