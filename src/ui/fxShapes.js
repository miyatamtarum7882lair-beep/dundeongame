// File: src/ui/fxShapes.js
// 演出用の小さな図形。どれも原点を中心に、大きさ s（おおよその半径）で描く。
// 色は呼び出し側で fillStyle / strokeStyle に入れておく。

import { shapePath } from './drawnBox.js';
export const HEART = shapePath('M0 0.9 C-1.3 0.1 -0.9 -0.9 0 -0.35 C0.9 -0.9 1.3 0.1 0 0.9 Z');
const PETAL = shapePath('M0 -1 C0.62 -0.55 0.62 0.45 0 1 C-0.62 0.45 -0.62 -0.55 0 -1 Z');
const LIPS_TOP = shapePath('M-1 0 C-0.6 -0.55 -0.25 -0.6 0 -0.3 C0.25 -0.6 0.6 -0.55 1 0 C0.4 0.05 -0.4 0.05 -1 0 Z');
const LIPS_BOTTOM = shapePath('M-1 0 C-0.5 0.7 0.5 0.7 1 0 C0.4 0.12 -0.4 0.12 -1 0 Z');
const RIBBON = shapePath(
  'M0 0 C-0.35 -0.55 -1 -0.75 -1 -0.1 C-1 0.45 -0.4 0.3 0 0 Z '
  + 'M0 0 C0.35 -0.55 1 -0.75 1 -0.1 C1 0.45 0.4 0.3 0 0 Z '
  + 'M-0.12 0.05 L-0.45 0.95 L-0.2 0.85 L-0.05 1 Z M0.12 0.05 L0.45 0.95 L0.2 0.85 L0.05 1 Z'
);

function star4(g, s, inner = 0.28) {
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? s : s * inner;
    const a = (i * Math.PI) / 4 - Math.PI / 2;
    if (i === 0) g.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  g.closePath();
  g.fill();
}

function note(g, s) {
  g.beginPath();
  g.ellipse(-s * 0.35, s * 0.55, s * 0.42, s * 0.3, -0.45, 0, Math.PI * 2);
  g.fill();
  g.fillRect(-s * 0.02, -s * 0.95, s * 0.16, s * 1.5);
  g.beginPath();
  g.moveTo(s * 0.12, -s * 0.95);
  g.quadraticCurveTo(s * 0.75, -s * 0.6, s * 0.55, -s * 0.05);
  g.quadraticCurveTo(s * 0.5, -s * 0.45, s * 0.12, -s * 0.55);
  g.fill();
}

const FEATHER = shapePath('M0 -1 C0.5 -0.6 0.45 0.3 0.05 0.8 L0 1 L-0.05 0.8 C-0.45 0.3 -0.5 -0.6 0 -1 Z');
const DROP = shapePath('M0 -1 C0.15 -0.55 0.7 -0.05 0.7 0.35 C0.7 0.75 0.35 1 0 1 C-0.35 1 -0.7 0.75 -0.7 0.35 C-0.7 -0.05 -0.15 -0.55 0 -1 Z');
const BAT = shapePath('M0 -0.25 L0.15 -0.5 L0.22 -0.2 C0.5 -0.55 0.9 -0.5 1 -0.15 C0.8 -0.2 0.7 0 0.72 0.2 C0.55 0.05 0.4 0.15 0.35 0.35 C0.2 0.15 0.1 0.2 0 0.4 C-0.1 0.2 -0.2 0.15 -0.35 0.35 C-0.4 0.15 -0.55 0.05 -0.72 0.2 C-0.7 0 -0.8 -0.2 -1 -0.15 C-0.9 -0.5 -0.5 -0.55 -0.22 -0.2 L-0.15 -0.5 Z');
const MOON = shapePath('M0.3 -0.95 C-0.45 -0.95 -0.95 -0.4 -0.95 0.1 C-0.95 0.65 -0.45 1 0.1 1 C0.5 1 0.8 0.8 0.95 0.5 C0.2 0.75 -0.5 0.2 -0.35 -0.4 C-0.25 -0.75 0 -0.9 0.3 -0.95 Z');
const CROWN = shapePath('M-1 0.6 L-0.9 -0.5 L-0.45 0.05 L0 -0.8 L0.45 0.05 L0.9 -0.5 L1 0.6 Z');
const FLAME = shapePath('M0 -1 C0.3 -0.5 0.85 -0.2 0.7 0.4 C0.6 0.85 0.3 1 0 1 C-0.3 1 -0.6 0.85 -0.7 0.4 C-0.8 -0.05 -0.4 -0.2 -0.25 -0.55 C-0.15 -0.25 0 -0.2 0.05 -0.35 C0.1 -0.55 0 -0.8 0 -1 Z');
const FANG = shapePath('M-0.9 -0.6 L-0.15 -0.6 L-0.5 0.9 Z M0.15 -0.6 L0.9 -0.6 L0.5 0.9 Z');
const PAW_PAD = shapePath('M0 0.05 C0.45 0.05 0.65 0.45 0.55 0.7 C0.45 0.95 0.2 0.85 0 0.85 C-0.2 0.85 -0.45 0.95 -0.55 0.7 C-0.65 0.45 -0.45 0.05 0 0.05 Z');
const BELL = shapePath('M0 -0.85 C0.45 -0.85 0.6 -0.4 0.6 0 C0.6 0.35 0.8 0.5 0.9 0.6 L-0.9 0.6 C-0.8 0.5 -0.6 0.35 -0.6 0 C-0.6 -0.4 -0.45 -0.85 0 -0.85 Z');

function scaled(g, s, fn) {
  g.save();
  g.scale(s, s);
  fn();
  g.restore();
}

export const SHAPES = {
  dot(g, s) {
    g.beginPath();
    g.arc(0, 0, s, 0, Math.PI * 2);
    g.fill();
  },
  heart(g, s) {
    g.save();
    g.scale(s, s);
    g.fill(HEART);
    g.restore();
  },
  heartLine(g, s) {
    g.save();
    g.scale(s, s);
    g.lineWidth = 0.22;
    g.stroke(HEART);
    g.restore();
  },
  star(g, s) {
    star4(g, s);
  },
  petal(g, s) {
    g.save();
    g.scale(s * 0.7, s);
    g.fill(PETAL);
    g.restore();
  },
  note(g, s) {
    note(g, s);
  },
  ribbon(g, s) {
    g.save();
    g.scale(s, s);
    g.fill(RIBBON);
    g.restore();
  },
  lips(g, s) {
    g.save();
    g.scale(s, s);
    g.fill(LIPS_TOP);
    g.fill(LIPS_BOTTOM);
    g.restore();
  },
  bubble(g, s) {
    g.lineWidth = Math.max(1, s * 0.16);
    g.beginPath();
    g.arc(0, 0, s, 0, Math.PI * 2);
    g.stroke();
    g.globalAlpha *= 0.8;
    g.beginPath();
    g.arc(-s * 0.35, -s * 0.35, s * 0.22, 0, Math.PI * 2);
    g.fill();
  },
  // ふわっとした毛玉・煙。中心が濃く、外へ薄れる
  fluff(g, s, color) {
    const grad = g.createRadialGradient(0, 0, 0, 0, 0, s);
    grad.addColorStop(0, color);
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.beginPath();
    g.arc(0, 0, s, 0, Math.PI * 2);
    g.fill();
  },
  // ---- 必殺技の演出用（その子らしさ）----
  // 金貨（盗む・徴収する子）
  coin(g, s) {
    g.beginPath();
    g.ellipse(0, 0, s, s * 0.82, 0, 0, Math.PI * 2);
    g.fill();
    g.globalAlpha *= 0.55;
    g.lineWidth = Math.max(1, s * 0.16);
    g.strokeStyle = '#7a4a00';
    g.beginPath();
    g.ellipse(0, 0, s * 0.62, s * 0.5, 0, 0, Math.PI * 2);
    g.stroke();
  },
  // 羽根（天使・シスター）
  feather(g, s) {
    scaled(g, s, () => g.fill(FEATHER));
  },
  // 十字（シスター・看護師）
  cross(g, s) {
    g.fillRect(-s * 0.2, -s, s * 0.4, s * 2);
    g.fillRect(-s * 0.7, -s * 0.5, s * 1.4, s * 0.4);
  },
  // しずく（舌・吸血・汗）
  drop(g, s) {
    scaled(g, s, () => g.fill(DROP));
  },
  // こうもり（吸血鬼・悪魔）
  bat(g, s) {
    scaled(g, s, () => g.fill(BAT));
  },
  // 三日月（夢・子守唄）
  moon(g, s) {
    scaled(g, s, () => g.fill(MOON));
  },
  // お札（キョンシー）
  talisman(g, s) {
    g.fillRect(-s * 0.42, -s, s * 0.84, s * 2);
    g.globalAlpha *= 0.7;
    g.fillStyle = '#c0102a';
    g.fillRect(-s * 0.08, -s * 0.8, s * 0.16, s * 1.6);
    g.fillRect(-s * 0.3, -s * 0.45, s * 0.6, s * 0.12);
  },
  // 瞳（魔眼・視線）
  eye(g, s) {
    g.beginPath();
    g.moveTo(-s, 0);
    g.quadraticCurveTo(0, -s * 0.9, s, 0);
    g.quadraticCurveTo(0, s * 0.9, -s, 0);
    g.fill();
    g.globalAlpha *= 0.8;
    g.fillStyle = '#2a0820';
    g.beginPath();
    g.arc(0, 0, s * 0.32, 0, Math.PI * 2);
    g.fill();
  },
  // 薔薇（花びらを重ねる）
  rose(g, s) {
    for (let i = 0; i < 5; i++) {
      g.save();
      g.rotate((i * Math.PI * 2) / 5);
      g.translate(0, -s * 0.42);
      g.scale(s * 0.42, s * 0.6);
      g.fill(PETAL);
      g.restore();
    }
    g.globalAlpha *= 0.6;
    g.fillStyle = '#5a0018';
    g.beginPath();
    g.arc(0, 0, s * 0.28, 0, Math.PI * 2);
    g.fill();
  },
  // 王冠（お嬢様・王女）
  crown(g, s) {
    scaled(g, s, () => g.fill(CROWN));
  },
  // 鎖の輪（独占・拘束）
  chain(g, s) {
    g.lineWidth = Math.max(1.5, s * 0.28);
    g.beginPath();
    g.ellipse(-s * 0.4, 0, s * 0.55, s * 0.32, 0, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.ellipse(s * 0.4, 0, s * 0.55, s * 0.32, 0, 0, Math.PI * 2);
    g.stroke();
  },
  // 肉球（猫の子）
  paw(g, s) {
    scaled(g, s, () => {
      g.fill(PAW_PAD);
      for (const [x, y] of [[-0.62, -0.15], [-0.22, -0.55], [0.22, -0.55], [0.62, -0.15]]) {
        g.beginPath();
        g.arc(x, y, 0.2, 0, Math.PI * 2);
        g.fill();
      }
    });
  },
  // トランプ（ずるっこ）
  card(g, s) {
    g.fillRect(-s * 0.62, -s * 0.9, s * 1.24, s * 1.8);
    g.globalAlpha *= 0.85;
    g.fillStyle = '#d0104f';
    g.save();
    g.scale(s * 0.42, s * 0.42);
    g.fill(HEART);
    g.restore();
  },
  // 鐘（審判・ご奉仕の呼び鈴）
  bell(g, s) {
    scaled(g, s, () => {
      g.fill(BELL);
      g.beginPath();
      g.arc(0, 0.75, 0.18, 0, Math.PI * 2);
      g.fill();
    });
  },
  // 牙（八重歯・吸血）
  fang(g, s) {
    scaled(g, s, () => g.fill(FANG));
  },
  // 炎（黒ミサ・魔女の儀式）
  flame(g, s) {
    scaled(g, s, () => g.fill(FLAME));
  },
  // 2026-12-03：桃（お尻）・足の裏・手（予告の技の印。data/strikeStyles.js）
  peach(g, s) {
    scaled(g, s, () => {
      g.beginPath();
      g.arc(-0.42, 0.15, 0.62, 0, Math.PI * 2);
      g.arc(0.42, 0.15, 0.62, 0, Math.PI * 2);
      g.fill();
      g.globalAlpha *= 0.6;
      g.beginPath();
      g.ellipse(0.25, -0.72, 0.32, 0.14, -0.5, 0, Math.PI * 2);
      g.fill();
    });
  },
  sole(g, s) {
    scaled(g, s, () => {
      g.beginPath();
      g.ellipse(0, 0.2, 0.42, 0.72, 0, 0, Math.PI * 2);
      g.fill();
      for (const [x, y, r] of [[-0.34, -0.66, 0.16], [-0.12, -0.8, 0.14], [0.1, -0.82, 0.13], [0.3, -0.74, 0.12], [0.46, -0.6, 0.1]]) {
        g.beginPath();
        g.arc(x, y, r, 0, Math.PI * 2);
        g.fill();
      }
    });
  },
  hand(g, s) {
    scaled(g, s, () => {
      g.beginPath();
      g.ellipse(0, 0.3, 0.5, 0.48, 0, 0, Math.PI * 2);
      g.fill();
      for (const [x, h] of [[-0.36, 0.62], [-0.12, 0.78], [0.12, 0.76], [0.35, 0.6]]) {
        g.beginPath();
        g.roundRect(x - 0.1, 0.1 - h, 0.2, h, 0.1);
        g.fill();
      }
      g.beginPath();
      g.ellipse(-0.58, 0.18, 0.12, 0.32, -0.7, 0, Math.PI * 2);
      g.fill();
    });
  },
  // 速さの向きに伸びた光の筋（rotate は呼び出し側で速度の向きに合わせる）
  streak(g, s) {
    g.beginPath();
    g.moveTo(-s * 1.6, 0);
    g.lineTo(0, -s * 0.18);
    g.lineTo(s * 0.5, 0);
    g.lineTo(0, s * 0.18);
    g.closePath();
    g.fill();
  }
};

export function drawShape(g, shape, s, color) {
  const fn = SHAPES[shape] ?? SHAPES.dot;
  g.fillStyle = color;
  g.strokeStyle = color;
  fn(g, s, color);
}

// 粒子用（2026-12-08）：m（外側の変換）× 平行移動 × 回転 を一度に入れて描く。粒ごとに save/restore をしない。
//   呼ぶ側は、最初に m = g.getTransform() を取り、外側で save/restore しておく
export function drawShapeAt(g, m, shape, x, y, rot, s, color) {
  const c = Math.cos(rot);
  const sn = Math.sin(rot);
  g.setTransform(m.a * c + m.c * sn, m.b * c + m.d * sn, m.c * c - m.a * sn, m.d * c - m.b * sn, m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f);
  drawShape(g, shape, s, color);
}

// 魔法陣の中心に描く紋様
export function drawGlyphCore(g, style, r) {
  g.save();
  switch (style) {
    case 'heart':
      g.scale(r * 0.42, r * 0.42);
      g.lineWidth = 0.09;
      g.stroke(HEART);
      g.scale(0.6, 0.6);
      g.stroke(HEART);
      break;
    case 'ribbon':
      g.scale(r * 0.45, r * 0.45);
      g.lineWidth = 0.08;
      g.stroke(RIBBON);
      break;
    case 'fox': {
      // 狐の耳と、渦を巻く尻尾
      g.lineWidth = Math.max(1.5, r * 0.035);
      g.beginPath();
      g.moveTo(-r * 0.42, r * 0.1);
      g.lineTo(-r * 0.28, -r * 0.42);
      g.lineTo(-r * 0.08, -r * 0.05);
      g.moveTo(r * 0.42, r * 0.1);
      g.lineTo(r * 0.28, -r * 0.42);
      g.lineTo(r * 0.08, -r * 0.05);
      g.stroke();
      g.beginPath();
      for (let i = 0; i <= 40; i++) {
        const t = i / 40;
        const a = t * Math.PI * 3.2;
        const rr = r * 0.4 * (1 - t * 0.85);
        const x = Math.cos(a) * rr;
        const y = r * 0.2 + Math.sin(a) * rr * 0.5;
        if (i === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.stroke();
      break;
    }
    case 'cross':
    case 'eye':
    case 'moon':
    case 'crown':
    case 'rose':
    case 'bell':
    case 'coin':
    case 'paw':
    case 'talisman':
    case 'chain':
    case 'flame':
    case 'bat':
    case 'lips':
    case 'peach':
    case 'sole':
    case 'hand':
    case 'star':
    case 'drop':
    case 'feather':
    case 'note':
    case 'card':
    case 'petal':
    case 'fang': {
      // 必殺技の紋様：その子らしい形を、魔法陣の中心に薄く
      g.globalAlpha *= 0.55;
      g.fillStyle = g.strokeStyle;
      SHAPES[style](g, r * 0.4, g.strokeStyle);
      break;
    }
    default: {
      g.lineWidth = Math.max(1.5, r * 0.03);
      g.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = (i * 4 * Math.PI) / 5 - Math.PI / 2;
        const x = Math.cos(a) * r * 0.6;
        const y = Math.sin(a) * r * 0.6;
        if (i === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.closePath();
      g.stroke();
    }
  }
  g.restore();
}
