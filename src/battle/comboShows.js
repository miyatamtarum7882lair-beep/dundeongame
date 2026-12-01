// File: src/battle/comboShows.js
// 組み合わせ技の、組ごとの固有の演出（2026-12-01。data/girlCombos.js の show）。夢見の屋敷（ステージ 4）の組から
//   どの組も、その子たちのチャームポイントの一枚絵（charmStrike）を、左右に並べて押し当てる。拍ごとに、組ならではの形・色・動きを重ねる
//   start：連撃の前（構え）／hit(i, n, u)：一撃ごと（u：その拍の子）／finish：決め
//   画面は揺らさない・点滅させない（いつもの組み合わせ技の揺れは、固有の演出では止める）
const pick = (a) => a[Math.floor(Math.random() * a.length)];

/** 左右に、二人のチャームポイントを並べて押し当てる（拍ごとに、その子の側が大きく） */
function strikePair(c, combo, i, n, { a = 'bust', b = 'bust', motionA = 'pop', motionB = 'pop', size = 400 } = {}) {
  const u = i % 2 === 0 ? combo.a : combo.b;
  const side = i % 2 === 0 ? 'left' : 'right';
  const attr = i % 2 === 0 ? a : b;
  c.charmStrike?.(u, attr, { beats: 1, size: size + 30 * (i === n - 1 ? 1 : 0), firstBeat: 0.12, side, sound: false, power: i === n - 1 ? 3 : 2, motion: i % 2 === 0 ? motionA : motionB });
}

/** 主人公のまわりに、形を輪にして回す */
function orbit(c, shapes, colors, { r0 = 120, r1 = 20, count = 16, turns = 1.2, life = 0.9, delay = 0 } = {}) {
  const hb = c.body(c.exp.hero);
  c.fx({ type: 'swirl', delay, x: hb.x, y: hb.y - 30, shapes, colors, count, r0, r1, turns, life, size: [5, 10], glow: true });
}

function callout(c, text, color, { dy = -150, size = 24, delay = 0, life = 1.4 } = {}) {
  const hero = c.exp.hero;
  const hb = c.body(hero);
  c.fx({ type: 'callout', delay, x: hb.x, y: c.head(hero).y + dy, text, color, size, life, wobble: 0.05 });
}

export const COMBO_SHOWS = {
  // 濡れた太ももの檻：唇の投げキッスで濡らし（水しぶき）、太ももで閉じる（左右から迫る帯）
  wetThighCage: {
    start(c, combo) {
      orbit(c, ['drop', 'lips'], ['#9fdcff', '#ff4f7a', '#ffffff'], { r0: 140 });
      callout(c, '濡らして……挟む', '#9fdcff');
    },
    hit(c, combo, i, n) {
      strikePair(c, combo, i, n, { a: 'mouth', b: 'foot', motionA: 'kiss', motionB: 'press' });
      const hb = c.body(c.exp.hero);
      if (i % 2 === 0) c.fx({ type: 'burst', x: hb.x, y: hb.y - 40, shapes: ['drop', 'bubble'], colors: ['#9fdcff', '#ffffff'], count: 14, speed: [60, 160], size: [3, 7], life: 0.7, gravity: 260 });
      else for (const s of [-1, 1]) c.fx({ type: 'flow', from: { x: hb.x + s * 140, y: hb.y - 10 }, to: { x: hb.x + s * 18, y: hb.y - 10 }, shapes: ['heart'], colors: ['#c9a0ff', '#ffd6ec'], count: 8, size: [5, 9], life: 0.35, arc: 0 });
      c.emit('se', { id: i % 2 === 0 ? 'wetSplash' : 'thighSquish', gain: 0.8 });
    },
    finish(c) { callout(c, '太ももの間に、ぜんぶ', '#c9a0ff', { size: 28 }); }
  },
  // お散歩と、お手：首輪から伸びるリードの線・肉球の足あと・ネコの手
  walkiesPaw: {
    start(c, combo) {
      const hb = c.body(c.exp.hero);
      c.fx({ type: 'beam', from: c.head(combo.a), to: { x: hb.x, y: hb.y - 40 }, color: '#ffb020', width: 4, life: 1.2 });
      callout(c, 'はい、首輪……お散歩の時間', '#ffb020');
    },
    hit(c, combo, i, n) {
      strikePair(c, combo, i, n, { a: 'hip', b: 'hand', motionA: 'sway', motionB: 'caress' });
      const hb = c.body(c.exp.hero);
      for (let k = 0; k < 3; k++) c.fx({ type: 'burst', delay: 0.08 * k, x: hb.x - 60 + 60 * k, y: hb.y + 10, shapes: ['paw'], colors: ['#ffb020', '#ff9fd0'], count: 2, speed: [5, 20], size: [8, 11], life: 0.9 });
      c.emit('se', { id: i % 2 === 0 ? 'leashTug' : 'catPurr', gain: 0.7 });
    },
    finish(c) { callout(c, 'お手、上手にできました♡', '#ffb020', { size: 26 }); }
  },
  // ゆりかごと足置き：主人公が小さくなる（縮む輪）・上から足の裏・ゆりかごの揺れ
  cradleFootrest: {
    start(c) {
      const hb = c.body(c.exp.hero);
      c.fx({ type: 'ring', x: hb.x, y: hb.y - 20, r: 160, color: '#ffc0d0', width: 5, alpha: 0.9, life: 0.9 });
      c.fx({ type: 'ring', delay: 0.2, x: hb.x, y: hb.y - 20, r: 60, color: '#ffc0d0', width: 3, alpha: 0.9, life: 0.7 });
      callout(c, 'ちいちゃくなぁれ……', '#ffc0d0');
      c.emit('se', { id: 'shrinkDown', gain: 0.9 });
    },
    hit(c, combo, i, n) {
      strikePair(c, combo, i, n, { a: 'bust', b: 'foot', motionA: 'smother', motionB: 'press' });
      const hb = c.body(c.exp.hero);
      if (i % 2) c.fx({ type: 'flow', from: { x: hb.x, y: hb.y - 200 }, to: { x: hb.x, y: hb.y - 40 }, shapes: ['heart', 'star'], colors: ['#ff6fa8', '#ffffff'], count: 10, size: [5, 9], life: 0.35, arc: 0 });
      else orbit(c, ['moon', 'heart'], ['#ffc0d0', '#ffffff'], { r0: 70, r1: 40, count: 8, turns: 0.4, life: 0.8 });
      c.emit('se', { id: i % 2 ? 'soleStep' : 'pafuDrain', gain: 0.8 });
    },
    finish(c) { callout(c, 'ねんね……♡', '#ffc0d0', { size: 28 }); c.emit('se', { id: 'lullaby', gain: 0.7 }); }
  },
  // 懺悔と聖別：ステンドグラスの色の光の柱が、主人公を囲む。十字と宝石
  confessSanctify: {
    start(c) {
      const hb = c.body(c.exp.hero);
      const cols = ['#ff7aa8', '#7ab8ff', '#ffd36b', '#b070e0'];
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2;
        c.fx({ type: 'beam', delay: 0.1 * k, from: { x: hb.x + Math.cos(a) * 90, y: hb.y - 220 }, to: { x: hb.x + Math.cos(a) * 90, y: hb.y + 10 }, color: cols[k], width: 10, life: 1.2 });
      }
      callout(c, '告解室へ……', '#ffe6a0');
    },
    hit(c, combo, i, n) {
      strikePair(c, combo, i, n, { a: 'hip', b: 'bust', motionA: 'grind', motionB: 'hypno' });
      const hb = c.body(c.exp.hero);
      c.fx({ type: 'burst', x: hb.x, y: hb.y - 60, shapes: i % 2 ? ['star', 'heart'] : ['cross'], colors: i % 2 ? ['#b070e0', '#9fdcff', '#ffd36b'] : ['#ffe6a0', '#ffffff'], count: 10, speed: [30, 90], size: [6, 10], life: 0.9, gravity: -30 });
      c.emit('se', { id: i % 2 ? 'heartPop' : 'royalBell', gain: 0.6 });
    },
    finish(c) { callout(c, '罪は、スライムのごはんに', '#c9ff9f', { size: 28 }); c.emit('se', { id: 'slimeCrawl', gain: 0.8 }); }
  },
  // 二匹の狐のもみくちゃ：まわりに狐火、四方から胸（左右交互に大きく）
  foxPair: {
    start(c) {
      orbit(c, ['heart', 'petal'], ['#ffb36b', '#ff6a4a', '#ffd6ec'], { r0: 160, r1: 60, count: 20, turns: 1.6 });
      callout(c, 'どれが本物？', '#ffb36b');
      c.emit('se', { id: 'foxPoof', gain: 0.8 });
    },
    hit(c, combo, i, n) {
      strikePair(c, combo, i, n, { a: 'bust', b: i % 3 === 2 ? 'hip' : 'bust', motionA: 'smother', motionB: 'sway' });
      const hb = c.body(c.exp.hero);
      const ang = (i / Math.max(1, n)) * Math.PI * 2;
      c.fx({ type: 'flow', from: { x: hb.x + Math.cos(ang) * 150, y: hb.y - 30 + Math.sin(ang) * 80 }, to: { x: hb.x, y: hb.y - 30 }, shapes: ['heart'], colors: ['#ffb36b', '#ffffff'], count: 10, size: [6, 10], life: 0.35, arc: 30, glow: true });
      c.emit('se', { id: 'pafuBounce', gain: 0.8 });
    },
    finish(c) { callout(c, 'もみくちゃ♡', '#ffb36b', { size: 30 }); }
  },
  // 千年の子守唄：月と星がゆっくり降り、胸の重みで沈む（下敷き）
  thousandLullaby: {
    start(c) {
      const hb = c.body(c.exp.hero);
      for (let k = 0; k < 6; k++) c.fx({ type: 'flow', delay: 0.12 * k, from: { x: hb.x - 150 + 60 * k, y: hb.y - 260 }, to: { x: hb.x - 100 + 40 * k, y: hb.y - 40 }, shapes: ['moon', 'star'], colors: ['#fff6c8', '#ffc0d0'], count: 3, size: [6, 10], life: 1.0, arc: 0 });
      callout(c, 'ねんねん、ころり……', '#fff6c8');
      c.emit('se', { id: 'lullaby', gain: 0.8 });
    },
    hit(c, combo, i, n) {
      strikePair(c, combo, i, n, { a: 'bust', b: 'bust', motionA: 'smother', motionB: 'smother', size: 430 });
      const hb = c.body(c.exp.hero);
      c.fx({ type: 'ring', x: hb.x, y: hb.y + 10, r: 50 + 10 * i, squash: 0.45, color: '#fff6c8', width: 3, alpha: 0.7, life: 0.9 });
      if (i === n - 1) c.emit('se', { id: 'bodyUnder', gain: 0.9 });
    },
    finish(c) { callout(c, '胸の下で、すやすや……', '#fff6c8', { size: 26 }); }
  },
  // 採点と呼び出し：赤ペンの「×」と点数のはんこ・名刺が飛んで、秘書のもとへ
  scoreSummon: {
    start(c, combo) {
      callout(c, 'ざこ認定♡', '#c040c0', { size: 30 });
      c.emit('se', { id: 'smugBuzz', gain: 1 });
    },
    hit(c, combo, i, n) {
      strikePair(c, combo, i, n, { a: 'mouth', b: 'bust', motionA: 'kiss', motionB: 'whisper' });
      const hero = c.exp.hero;
      const hb = c.body(hero);
      if (i % 2 === 0) c.fx({ type: 'callout', x: hb.x + (Math.random() - 0.5) * 120, y: c.head(hero).y - 40 - Math.random() * 40, text: pick(['−10', '−5', '×', 'ざこ']), color: '#ff3355', size: 30, life: 0.8, rise: 4 });
      else c.fx({ type: 'flow', from: c.head(combo.b), to: { x: hb.x, y: hb.y - 30 }, shapes: ['card'], colors: ['#ffffff', '#ff4fa3'], count: 3, size: [9, 12], life: 0.4, arc: 50 });
      c.emit('se', { id: i % 2 ? 'loveLetter' : 'smugBuzz', gain: 0.6 });
    },
    finish(c) { callout(c, '補習室へ、どうぞ', '#ff4fa3', { size: 26 }); }
  },
  // 操り糸の舞：人形から伸びる糸（光の線）・踊り子のヴェールと音符が回る
  puppetDance: {
    start(c, combo) {
      const hb = c.body(c.exp.hero);
      for (const dx of [-30, 0, 30]) c.fx({ type: 'beam', from: { x: c.body(combo.a).x, y: c.head(combo.a).y }, to: { x: hb.x + dx, y: hb.y - 60 }, color: '#9a80e0', width: 2, life: 1.6 });
      callout(c, '……糸、つなぎました', '#9a80e0');
      c.emit('se', { id: 'latexSqueak', gain: 0.8 });
    },
    hit(c, combo, i, n) {
      strikePair(c, combo, i, n, { a: 'bust', b: i % 2 ? 'foot' : 'bust', motionA: 'hypno', motionB: 'sway' });
      orbit(c, ['ribbon', 'note'], ['#e0b060', '#9a80e0', '#ffffff'], { r0: 110, r1: 90, count: 10, turns: 0.5, life: 0.7 });
      c.emit('se', { id: 'domainSway', gain: 0.6 });
    },
    finish(c) { callout(c, 'しゃらん……♡ もう、わたしの拍で', '#e0b060', { size: 26 }); }
  },
  // お背中、お流しします：泡が立ちのぼり、湯気と水しぶき。泉へ運ぶ
  backWash: {
    start(c) {
      const hb = c.body(c.exp.hero);
      c.fx({ type: 'burst', x: hb.x, y: hb.y - 10, shapes: ['bubble'], colors: ['#ffffff', '#cfeaff', '#ffd6ec'], count: 40, speed: [40, 140], size: [5, 12], life: 1.4, gravity: -80 });
      callout(c, 'お湯の支度が、できております', '#cfeaff');
      c.emit('se', { id: 'fountainPlunge', gain: 0.8 });
    },
    hit(c, combo, i, n) {
      strikePair(c, combo, i, n, { a: 'bust', b: 'bust', motionA: 'caress', motionB: 'grind' });
      const hb = c.body(c.exp.hero);
      c.fx({ type: 'burst', x: hb.x + (i % 2 ? 40 : -40), y: hb.y - 30, shapes: ['bubble', 'heart'], colors: ['#ffffff', '#cfeaff', '#ff9fd0'], count: 12, speed: [30, 100], size: [4, 9], life: 0.9, gravity: -60 });
      c.emit('se', { id: i % 2 ? 'wetSplash' : 'rub', gain: 0.7 });
    },
    finish(c) { callout(c, 'きれいに、流れました', '#cfeaff', { size: 26 }); }
  },
  // 牡丹の舞台：牡丹の花びらの雨と、ヴェールが揺れる。主人公の足もとに花道
  peonyStage: {
    start(c) {
      const hb = c.body(c.exp.hero);
      for (let k = -3; k <= 3; k++) c.fx({ type: 'ring', delay: 0.05 * (k + 3), x: hb.x + k * 40, y: hb.y + 20, r: 14, squash: 0.5, color: '#ff6fa8', width: 3, alpha: 0.8, life: 1.2 });
      callout(c, '花道を、お通りなんし', '#ff6fa8');
    },
    hit(c, combo, i, n) {
      strikePair(c, combo, i, n, { a: 'bust', b: i % 2 ? 'foot' : 'bust', motionA: 'sway', motionB: 'sway' });
      const hb = c.body(c.exp.hero);
      c.fx({ type: 'burst', x: hb.x, y: hb.y - 200, shapes: ['petal'], colors: ['#ff6fa8', '#ffc0d8', '#ffffff'], count: 16, speed: [20, 80], size: [5, 9], life: 1.4, gravity: 120 });
      c.emit('se', { id: 'domainSway', gain: 0.6 });
    },
    finish(c) { callout(c, '見とれたまま……', '#ff6fa8', { size: 26 }); }
  },
  // メイド総出のご奉仕：三人の一枚絵が、左・右・真ん中と順に。白いリボンとハートの縁取り
  maidService: {
    start(c) {
      orbit(c, ['ribbon', 'heart'], ['#ffffff', '#8fa3c8', '#ff9fd0'], { r0: 150, r1: 40, count: 18, turns: 1 });
      callout(c, 'ご奉仕いたします', '#8fa3c8');
      c.emit('se', { id: 'maidChorus', gain: 0.9 });
    },
    hit(c, combo, i, n) {
      const units = [combo.a, combo.b, combo.c].filter(Boolean);
      const u = units[i % units.length];
      const side = ['center', 'left', 'right'][i % 3];
      const attr = u === combo.a ? ['hand', 'bust', 'hip', 'mouth', 'foot'][Math.floor(i / 3) % 5] : u === combo.b ? 'hand' : 'foot';
      c.charmStrike?.(u, attr, { beats: 1, size: 400 + (i === n - 1 ? 40 : 0), firstBeat: 0.12, side, sound: false, power: i === n - 1 ? 3 : 2, motion: u === combo.c ? 'press' : 'caress' });
      c.emit('se', { id: u === combo.b ? 'catPurr' : u === combo.c ? 'thighSquish' : 'pamperPat', gain: 0.7 });
    },
    finish(c) { callout(c, '……ご奉仕、完了です', '#8fa3c8', { size: 28 }); }
  },
  // 狐の嫁入り：狐火の行列（左から右へ流れる灯り）・花びら。三人の胸が順に
  foxWedding: {
    start(c) {
      const hb = c.body(c.exp.hero);
      for (let k = 0; k < 8; k++) c.fx({ type: 'flow', delay: 0.1 * k, from: { x: hb.x - 260, y: hb.y - 120 + (k % 2) * 20 }, to: { x: hb.x + 260, y: hb.y - 120 + (k % 2) * 20 }, shapes: ['heart'], colors: ['#ff8a3a', '#ffd36b'], count: 2, size: [7, 10], life: 1.4, arc: 0, glow: true });
      callout(c, '狐の嫁入りじゃ', '#ff8a3a', { size: 28 });
      c.emit('se', { id: 'foxTrick', gain: 0.8 });
    },
    hit(c, combo, i, n) {
      const units = [combo.a, combo.b, combo.c].filter(Boolean);
      const u = units[i % units.length];
      c.charmStrike?.(u, u === combo.c && i % 2 ? 'hip' : 'bust', { beats: 1, size: 410 + (i === n - 1 ? 40 : 0), firstBeat: 0.12, side: ['center', 'left', 'right'][i % 3], sound: false, power: i === n - 1 ? 4 : 2, motion: 'smother' });
      const hb = c.body(c.exp.hero);
      c.fx({ type: 'burst', x: hb.x, y: hb.y - 180, shapes: ['petal'], colors: ['#ffffff', '#ffc0d8'], count: 10, speed: [20, 60], size: [4, 8], life: 1.2, gravity: 100 });
      c.emit('se', { id: 'pafuBounce', gain: 0.7 });
    },
    finish(c) { callout(c, '契り、完了……こーん♡', '#ff8a3a', { size: 30 }); }
  }
};
