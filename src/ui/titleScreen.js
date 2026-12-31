// File: src/ui/titleScreen.js
// タイトル画面（2026-12-15 作り直し）。
//   後ろ：動く絵（拠点「星空の浮島」の空と雲海＝isle/titleSky.js・ゆっくり回るハートの紋・月の光の筋・ふわふわ昇るハート・ぼやけた光の粒・花びら）
//         足もとの白い石のふちには、女の子たちのドット絵が並んで待っている（ときどき、頭の上にハート）
//   前：題字（桃色の光）・ひとこと・これまでの記録（雪辱ポイント・負けた回数・出会った子・開いたステージ）・ボタン
//   Enter で、いちばん上のボタン（冒険を始める）
import { el } from './uiKit.js';
import { registerWorldCover } from './worldCover.js';
import { installRichTheme } from './richTheme.js';
import { loadSpriteSheet, getSpriteSheet, pickFrame, drawFrame, spriteScale } from './spriteSheet.js';
import { Life } from './spriteLife.js';
import { ENEMIES } from '../data/enemies.js';
import { STAGES } from '../data/stages.js';
import { drawTitleLedge, drawTitleMoon, drawTitlePetals, drawTitleSky, titleFloor, titleMoon } from './isle/titleSky.js';

const PARADE = 9;   // 足もとに並ぶ子の数
const LOW = 720;    // 窓がこれより低いときは、題字とボタンを全体に縮める（足もとの女の子に、かぶらないように）

/**
 * @param {{ B, save, title: string, subtitle: string, buttons: Array<[string, Function, boolean?, string?]>, onKeyStart?: boolean }} o
 *   buttons：[名前, 押したとき, いちばん押してほしいもの, 名前の下のひとこと（どこからの続きか・失うもの）]
 * @returns {{ root: HTMLElement, close: () => void }}
 */
export function openTitleScreen({ B, save, title, subtitle, buttons }) {
  installRichTheme();
  const font = B.ui.fontFamily;
  const root = el('main', '', {
    position: 'fixed', inset: '0', zIndex: '900', overflow: 'hidden', color: '#fff', fontFamily: font,
    background: 'radial-gradient(ellipse at 50% 38%, #3a1640 0%, #1a0b22 55%, #07040b 100%)'
  });
  root.classList.add('rich-backdrop');
  const cv = el('canvas', '', { position: 'absolute', inset: '0', width: '100%', height: '100%' });
  root.append(cv);

  // ---- 前：題字とボタン ----
  const front = el('div', '', {
    position: 'absolute', inset: '0', paddingBottom: 'min(31vh, 300px)', boxSizing: 'border-box',   // 下は、並んでいる女の子の高さ（2026-12-31：ボタンが、顔をふさいでいた）
    display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center'
  });
  front.classList.add('rich-panel');
  root.append(front);
  front.append(el('div', '― ♡ ―', { color: '#ff9dcc', letterSpacing: '.6em', fontSize: '14px', opacity: '.85', marginBottom: '6px', textShadow: '0 0 10px #ff4fa3' }));
  const logo = el('h1', title, {
    margin: '0', fontSize: 'clamp(40px, 7vw, 78px)', fontWeight: '900', letterSpacing: '.1em', lineHeight: '1.1',
    background: 'linear-gradient(180deg, #ffffff 0%, #ffe1f0 38%, #ff8cc6 72%, #c25ad6 100%)',
    WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent',
    filter: 'drop-shadow(0 0 14px rgba(255,79,163,.65)) drop-shadow(0 4px 2px rgba(40,0,30,.9))'
  });
  front.append(logo);
  const sub = el('div', '', { margin: '14px 0 0', display: 'flex', alignItems: 'center', gap: '12px', color: '#f3d2e6', fontSize: '17px', letterSpacing: '.18em' });
  const line = () => el('span', '', { width: '64px', height: '1px', background: 'linear-gradient(90deg, transparent, #ff9dcc, transparent)' });
  sub.append(line(), el('span', subtitle), line());
  front.append(sub);

  // これまでの記録（はじめて遊ぶときは出さない）
  const chips = recordChips(save);
  if (chips.length) {
    const row = el('div', '', { display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'center', marginTop: '18px' });
    for (const [label, value, color] of chips) {
      const c = el('div', '', {
        padding: '5px 12px', borderRadius: '999px', fontSize: '13px', background: 'rgba(30,12,36,.72)',
        border: `1px solid ${color}88`, boxShadow: `0 0 12px ${color}33`, backdropFilter: 'blur(4px)'
      });
      c.append(el('span', `${label} `, { color: '#d9b3ce' }), el('b', value, { color }));
      row.append(c);
    }
    front.append(row);
  }

  const list = el('div', '', { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', width: 'min(360px, 80vw)', marginTop: chips.length ? '22px' : '30px' });
  const small = buttons.filter((x) => !x[2] && !x[3] && x[0] !== 'はじめから');   // ひとことの無いボタン（設定・ゲームを終了）は、横に 2 つずつ
  for (const [label, action, primary, note] of buttons) {
    const b = el('button', '', {
      gridColumn: primary || note || label === 'はじめから' || (small.length % 2 && label === small.at(-1)[0]) ? '1 / -1' : 'auto',
      padding: primary ? '16px 20px' : '12px 18px', cursor: 'pointer', color: '#fff', borderRadius: '999px',
      font: `${primary ? 800 : 600} ${primary ? 19 : 15}px ${font}`, letterSpacing: '.12em',
      border: primary ? '1px solid #ffb6dc' : '1px solid rgba(255,190,225,.35)',
      background: primary ? 'linear-gradient(135deg, #e0559c, #a3419a 50%, #6a3a9c)' : 'rgba(34,22,42,.72)',
      backdropFilter: 'blur(4px)'
    });
    if (label === 'はじめから') Object.assign(b.style, { padding: '6px 16px', fontSize: '14px', justifySelf: 'center', minWidth: '168px' });
    b.type = 'button';
    b.classList.add('rich-btn');
    if (primary) {
      b.classList.add('rich-title');
      const h = el('span', '♥', { marginRight: '10px', color: '#ffe3f2' });
      b.append(h);
    }
    b.append(document.createTextNode(label));
    if (note) b.append(el('div', note, { marginTop: '4px', fontSize: '13px', fontWeight: '600', letterSpacing: '.04em', color: primary ? '#ffe3f2' : '#d9b3ce' }));
    b.addEventListener('click', () => action(root));
    list.append(b);
  }
  front.append(list);
  root.append(el('div', `Enter：${(buttons.find((x) => x[2]) ?? buttons[0])?.[0] ?? ''}`, {
    position: 'absolute', right: '18px', bottom: '8px', fontSize: '12px', color: '#f3e2f4', letterSpacing: '.08em', textShadow: '0 0 4px #1a0b22, 0 1px 3px #1a0b22'
  }));

  const onKey = (ev) => {
    if (ev.key !== 'Enter' || ev.repeat || root.inert || !root.isConnected) return;
    if (document.activeElement && document.activeElement.tagName === 'BUTTON' && root.contains(document.activeElement)) return;   // ボタンに合わせた Enter は、そのボタン
    const first = buttons.find((x) => x[2]) ?? buttons[0];
    if (!first) return;
    ev.preventDefault();
    first[1](root);
  };
  window.addEventListener('keydown', onKey);
  const fit = () => {
    const withKeep = buttons.some((b) => b[0] === '拠点から始める');
    front.style.zoom = String(Math.min(1, window.innerHeight / (withKeep ? LOW + 90 : LOW)));
  };
  fit();
  window.addEventListener('resize', fit);
  document.body.append(root);
  registerWorldCover(root);   // 透けない・画面いっぱい：下のマップを描かない（2026-12-19）

  // ---- 後ろの動く絵 ----
  const scene = createBackdrop(cv);
  let raf = 0;
  let last = performance.now();
  const tick = (now) => {
    if (!root.isConnected) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    scene.frame(dt);
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  void pickParade(save).then((ids) => scene.setParade(ids));

  return {
    root,
    close() {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', fit);
      root.remove();
    }
  };
}

/** タイトルの記録の札：[見出し, 値, 色] */
function recordChips(save) {
  const p = save?.persistent ?? {};
  const out = [];
  const seen = Object.values(p.codex?.entries ?? {}).filter((e) => e?.seen).length;
  const defeats = p.stats?.defeatCount ?? 0;
  const cleared = STAGES.filter((s) => !s.planned && (p.stageClears?.[s.id] ?? 0) > 0).length;
  const total = STAGES.filter((s) => !s.planned).length;
  if (!seen && !defeats && !cleared) return out;
  out.push(['出会った子', `${seen} / ${ENEMIES.length}`, '#ffb9dc']);
  out.push(['負けた回数', `${defeats.toLocaleString()} 回`, '#ff6fb5']);
  out.push(['クリアしたステージ', `${cleared} / ${total}`, '#c9a5ff']);
  return out;
}

/** 足もとに並べる子：出会った子から（足りなければ、ほかの子も）。ドット絵が読めた子だけ */
async function pickParade(save) {
  const seen = new Set(Object.entries(save?.persistent?.codex?.entries ?? {}).filter(([, e]) => e?.seen).map(([id]) => id));
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const order = [...shuffle(ENEMIES.filter((e) => seen.has(e.id))), ...shuffle(ENEMIES.filter((e) => !seen.has(e.id)))].map((e) => e.id);
  const out = [];
  for (const id of order) {
    if (out.length >= PARADE) break;
    try {
      await loadSpriteSheet(id);
      if (getSpriteSheet(id)?.image) out.push(id);
    } catch { /* 読めない子は飛ばす */ }
  }
  return out;
}

function createBackdrop(cv) {
  const g = cv.getContext('2d');
  let W = 0;
  let H = 0;
  let t = 0;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const bokeh = Array.from({ length: 12 }, () => ({ x: Math.random(), y: Math.random(), r: 20 + Math.random() * 70, v: 0.004 + Math.random() * 0.01, ph: Math.random() * 6.28, hue: Math.random() < 0.6 ? '255,110,180' : '180,120,255' }));
  const hearts = [];
  let heartT = 0;
  let parade = [];

  const resize = () => {
    const w = cv.clientWidth || window.innerWidth;
    const h = cv.clientHeight || window.innerHeight;
    if (w === W && h === H) return;
    W = w;
    H = h;
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
  };

  const heartPath = (x, y, s) => {
    g.beginPath();
    g.moveTo(x, y + s * 0.35);
    g.bezierCurveTo(x - s * 0.6, y - s * 0.1, x - s * 0.35, y - s * 0.6, x, y - s * 0.25);
    g.bezierCurveTo(x + s * 0.35, y - s * 0.6, x + s * 0.6, y - s * 0.1, x, y + s * 0.35);
  };

  function frame(dt) {
    resize();
    t += dt;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    const cx = W / 2;
    const cy = H * 0.42;
    drawTitleSky(g, W, H, t);
    // 題字とボタンのうしろだけ、桃色がかった夜の色を重ねる（白い字が読める。空は、ふちまで見える）
    const veil = g.createRadialGradient(cx, cy, 0, cx, cy, Math.max(W, H) * 0.5);
    veil.addColorStop(0, 'rgba(48,14,58,.6)');
    veil.addColorStop(0.5, 'rgba(42,14,56,.32)');
    veil.addColorStop(1, 'rgba(30,12,50,0)');
    g.fillStyle = veil;
    g.fillRect(0, 0, W, H);

    // 月からの光の筋（2026-12-31：1 本を 3 枚に分けて、ふちをなだらかに。前は、定規で切った三角形に見えた）
    g.save();
    g.globalCompositeOperation = 'lighter';
    const { x: mx, y: my } = titleMoon(W, H), far = Math.hypot(W, H);
    for (let i = 0; i < 5; i++) {
      const a = 0.12 + i * 0.3 + Math.sin(t * 0.25 + i) * 0.04, dx = -Math.sin(a), dy = Math.cos(a);
      const k = 0.032 + 0.012 * Math.sin(t * 0.6 + i * 1.7);
      const grd = g.createLinearGradient(mx, my, mx + dx * far * 0.72, my + dy * far * 0.72);
      grd.addColorStop(0, `rgba(255,190,228,${k})`);
      grd.addColorStop(1, 'rgba(255,170,220,0)');
      g.fillStyle = grd;
      for (const half of [0.09, 0.06, 0.03]) {
        g.beginPath();
        g.moveTo(mx, my);
        g.lineTo(mx - Math.sin(a - half) * far, my + Math.cos(a - half) * far);
        g.lineTo(mx - Math.sin(a + half) * far, my + Math.cos(a + half) * far);
        g.fill();
      }
    }
    g.restore();
    drawTitleMoon(g, W, H);

    // ぼやけた光の粒
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (const b of bokeh) {
      b.y -= b.v * dt * 6;
      if (b.y < -0.15) { b.y = 1.15; b.x = Math.random(); }
      const x = (b.x + Math.sin(t * 0.2 + b.ph) * 0.02) * W;
      const y = b.y * H;
      const a = 0.05 + 0.04 * Math.sin(t * 0.8 + b.ph);
      const grd = g.createRadialGradient(x, y, 0, x, y, b.r);
      grd.addColorStop(0, `rgba(${b.hue},${a * 2})`);
      grd.addColorStop(0.6, `rgba(${b.hue},${a})`);
      grd.addColorStop(1, `rgba(${b.hue},0)`);
      g.fillStyle = grd;
      g.beginPath();
      g.arc(x, y, b.r, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();

    // ゆっくり回るハートの紋（題字の後ろ）
    g.save();
    g.translate(cx, cy);
    const beat = 1 + 0.025 * Math.max(0, Math.sin(t * 2.4)) ** 6;
    g.scale(beat, beat);
    const R = Math.min(W, H) * 0.36;
    const halo = g.createRadialGradient(0, 0, R * 0.1, 0, 0, R * 1.2);
    halo.addColorStop(0, 'rgba(255,79,163,.22)');
    halo.addColorStop(1, 'rgba(255,79,163,0)');
    g.fillStyle = halo;
    g.beginPath();
    g.arc(0, 0, R * 1.2, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(255,170,215,.20)';
    g.lineWidth = 1.5;
    g.beginPath();
    g.arc(0, 0, R, 0, Math.PI * 2);
    g.stroke();
    g.setLineDash([2, 10]);
    g.beginPath();
    g.arc(0, 0, R * 0.86, 0, Math.PI * 2);
    g.stroke();
    g.setLineDash([]);
    g.rotate(t * 0.06);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      g.save();
      g.rotate(a);
      g.translate(0, -R);
      g.fillStyle = i % 3 === 0 ? 'rgba(255,120,190,.45)' : 'rgba(255,190,225,.22)';
      heartPath(0, 0, i % 3 === 0 ? 16 : 9);
      g.fill();
      g.restore();
    }
    g.restore();

    // 昇るハート
    heartT -= dt;
    if (heartT <= 0) {
      heartT = 0.22 + Math.random() * 0.3;
      hearts.push({ x: Math.random() * W, y: H + 20, s: 8 + Math.random() * 16, v: 26 + Math.random() * 40, ph: Math.random() * 6.28, life: 0 });
    }
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (let i = hearts.length - 1; i >= 0; i--) {
      const h = hearts[i];
      h.life += dt;
      h.y -= h.v * dt;
      if (h.y < -30) { hearts.splice(i, 1); continue; }
      const x = h.x + Math.sin(h.life * 1.4 + h.ph) * 18;
      const a = Math.min(1, h.life / 1.2) * Math.min(1, h.y / (H * 0.6)) * 0.55;
      g.shadowColor = 'rgba(255,79,163,.9)';
      g.shadowBlur = 12;
      g.fillStyle = `rgba(255,140,200,${Math.max(0, a)})`;
      heartPath(x, h.y, h.s);
      g.fill();
    }
    g.restore();

    drawTitleLedge(g, W, H);
    drawParade();
    drawTitlePetals(g, W, H, t);

    // ふちを暗く
    const vg = g.createRadialGradient(cx, H * 0.45, Math.min(W, H) * 0.5, cx, H * 0.45, Math.max(W, H) * 0.8);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(4,1,8,.55)');
    g.fillStyle = vg;
    g.fillRect(0, 0, W, H);
  }

  function drawParade() {
    if (!parade.length) return;
    const floorY = titleFloor(H);
    const n = parade.length;
    const span = Math.min(W * 0.92, n * 150);
    const k = Math.max(1.2, Math.min(2.1, H / 430));
    for (let i = 0; i < n; i++) {
      const P = parade[i];
      const sheet = getSpriteSheet(P.id);
      if (!sheet?.image) continue;
      const fx = W / 2 - span / 2 + span * ((i + 0.5) / n);
      const fy = floorY;   // 2026-12-31：足は床に。息の動きは、絵のほう（Life）に入っている（前は、影ごと上下に滑っていた）
      // 足もとの影
      g.fillStyle = 'rgba(52,34,92,.42)';
      g.beginPath();
      g.ellipse(fx, fy, 30 * k * 0.6, 7 * k * 0.6, 0, 0, Math.PI * 2);
      g.fill();
      const tag = sheet.meta.tags?.idle ? 'idle' : Object.keys(sheet.meta.tags ?? {})[0];
      const frame = pickFrame(sheet, tag, t + P.ph), look = { flip: fx > W / 2, life: (P.life ??= new Life()).at(t) };
      const shown = Math.min(1, (t - P.born) * 1.5);
      for (const [dir, a] of [[-1, 0.13], [1, 1]]) {   // みがいた石に、うすく映る（ふちの手前まで）→ 本人
        g.save();
        if (dir < 0) { g.beginPath(); g.rect(fx - 90 * k, fy, 180 * k, H * 0.0115); g.clip(); }
        g.translate(fx, fy);
        g.scale(k, k * dir);
        g.imageSmoothingEnabled = spriteScale(sheet) > 1;
        g.globalAlpha = shown * a;
        drawFrame(g, sheet, frame, 0, 0, look);
        g.restore();
      }
      // ときどき頭の上にハート
      const beat = (t * 0.35 + P.ph) % 4;
      if (beat < 1) {
        const a = Math.sin(beat * Math.PI);
        g.save();
        g.globalAlpha = a * 0.9;
        g.fillStyle = '#ff6fb5';
        g.shadowColor = '#ff4fa3';
        g.shadowBlur = 10;
        heartPath(fx + 8 * k, fy - 100 * k - beat * 18, 12);
        g.fill();
        g.restore();
      }
    }
  }

  return {
    frame,
    setParade(ids) {
      parade = ids.map((id, i) => ({ id, ph: Math.random() * 4, born: t + i * 0.12 }));
    }
  };
}
