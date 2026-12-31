// File: src/battle/comboShows.js
// 組み合わせ技の、組ごとの固有の演出（2026-12-01。data/girlCombos.js の show）。夢見の屋敷（ステージ 4）の組から
//   2026-12-02：一枚絵を左右から押し当てるのはやめた。動きの型（style。battle/comboStyles.js）の上に、組ならではの形・色・音を重ねる
//   start：連撃の前（構え）／hit(i, n, u)：一撃ごと（u：その拍の子）／finish：決め
//   画面は揺らさない・点滅させない（いつもの組み合わせ技の揺れは、固有の演出では止める）
import { pick } from '../core/util.js';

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
    style: 'pincer',
    start(c, combo) {
      orbit(c, ['drop', 'lips'], ['#9fdcff', '#ff4f7a', '#ffffff'], { r0: 140 });
      callout(c, '濡らして……挟む', '#9fdcff');
    },
    hit(c, combo, i, n) {
      const hb = c.body(c.exp.hero);
      if (i % 2 === 0) c.fx({ type: 'burst', x: hb.x, y: hb.y - 40, shapes: ['drop', 'bubble'], colors: ['#9fdcff', '#ffffff'], count: 14, speed: [60, 160], size: [3, 7], life: 0.7, gravity: 260 });
      else for (const s of [-1, 1]) c.fx({ type: 'flow', from: { x: hb.x + s * 140, y: hb.y - 10 }, to: { x: hb.x + s * 18, y: hb.y - 10 }, shapes: ['heart'], colors: ['#c9a0ff', '#ffd6ec'], count: 8, size: [5, 9], life: 0.35, arc: 0 });
      c.emit('se', { id: i % 2 === 0 ? 'wetSplash' : 'thighSquish', gain: 0.8 });
    },
    finish(c) { callout(c, '太ももの間に、ぜんぶ', '#c9a0ff', { size: 28 }); }
  },
  // お散歩と、お手：首輪から伸びるリードの線・肉球の足あと・ネコの手
  walkiesPaw: {
    style: 'tether',
    start(c, combo) {
      const hb = c.body(c.exp.hero);
      c.fx({ type: 'beam', from: c.head(combo.a), to: { x: hb.x, y: hb.y - 40 }, color: '#ffb020', width: 4, life: 1.2 });
      callout(c, 'はい、首輪……お散歩の時間', '#ffb020');
    },
    hit(c, combo, i, n) {
      const hb = c.body(c.exp.hero);
      for (let k = 0; k < 3; k++) c.fx({ type: 'burst', delay: 0.08 * k, x: hb.x - 60 + 60 * k, y: hb.y + 10, shapes: ['paw'], colors: ['#ffb020', '#ff9fd0'], count: 2, speed: [5, 20], size: [8, 11], life: 0.9 });
      c.emit('se', { id: i % 2 === 0 ? 'leashTug' : 'catPurr', gain: 0.7 });
    },
    finish(c) { callout(c, 'お手、上手にできました♡', '#ffb020', { size: 26 }); }
  },
  // ゆりかごと足置き：主人公が小さくなる（縮む輪）・上から足の裏・ゆりかごの揺れ
  cradleFootrest: {
    style: 'rain',
    start(c) {
      const hb = c.body(c.exp.hero);
      c.fx({ type: 'ring', x: hb.x, y: hb.y - 20, r: 160, color: '#ffc0d0', width: 5, alpha: 0.9, life: 0.9 });
      c.fx({ type: 'ring', delay: 0.2, x: hb.x, y: hb.y - 20, r: 60, color: '#ffc0d0', width: 3, alpha: 0.9, life: 0.7 });
      callout(c, 'ちいちゃくなぁれ……', '#ffc0d0');
      c.emit('se', { id: 'shrinkDown', gain: 0.9 });
    },
    hit(c, combo, i, n) {
      const hb = c.body(c.exp.hero);
      if (i % 2) c.fx({ type: 'flow', from: { x: hb.x, y: hb.y - 200 }, to: { x: hb.x, y: hb.y - 40 }, shapes: ['heart', 'star'], colors: ['#ff6fa8', '#ffffff'], count: 10, size: [5, 9], life: 0.35, arc: 0 });
      else orbit(c, ['moon', 'heart'], ['#ffc0d0', '#ffffff'], { r0: 70, r1: 40, count: 8, turns: 0.4, life: 0.8 });
      c.emit('se', { id: i % 2 ? 'soleStep' : 'pafuDrain', gain: 0.8 });
    },
    finish(c) { callout(c, 'ばぶばぶ……♡', '#ffc0d0', { size: 28 }); c.emit('se', { id: 'heartPop', gain: 0.7 }); }
  },
  // 懺悔と聖別：ステンドグラスの色の光の柱が、主人公を囲む。十字と宝石
  confessSanctify: {
    style: 'heartbeat',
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
      const hb = c.body(c.exp.hero);
      c.fx({ type: 'burst', x: hb.x, y: hb.y - 60, shapes: i % 2 ? ['star', 'heart'] : ['cross'], colors: i % 2 ? ['#b070e0', '#9fdcff', '#ffd36b'] : ['#ffe6a0', '#ffffff'], count: 10, speed: [30, 90], size: [6, 10], life: 0.9, gravity: -30 });
      c.emit('se', { id: i % 2 ? 'heartPop' : 'royalBell', gain: 0.6 });
    },
    finish(c) { callout(c, '罪は、スライムのごはんに', '#c9ff9f', { size: 28 }); c.emit('se', { id: 'slimeCrawl', gain: 0.8 }); }
  },
  // 二匹の狐のもみくちゃ：まわりに狐火、四方から胸（左右交互に大きく）
  foxPair: {
    style: 'spiral',
    start(c) {
      orbit(c, ['heart', 'petal'], ['#ffb36b', '#ff6a4a', '#ffd6ec'], { r0: 160, r1: 60, count: 20, turns: 1.6 });
      callout(c, 'どれが本物？', '#ffb36b');
      c.emit('se', { id: 'foxPoof', gain: 0.8 });
    },
    hit(c, combo, i, n) {
      const hb = c.body(c.exp.hero);
      const ang = (i / Math.max(1, n)) * Math.PI * 2;
      c.fx({ type: 'flow', from: { x: hb.x + Math.cos(ang) * 150, y: hb.y - 30 + Math.sin(ang) * 80 }, to: { x: hb.x, y: hb.y - 30 }, shapes: ['heart'], colors: ['#ffb36b', '#ffffff'], count: 10, size: [6, 10], life: 0.35, arc: 30, glow: true });
      c.emit('se', { id: 'pafuBounce', gain: 0.8 });
    },
    finish(c) { callout(c, 'もみくちゃ♡', '#ffb36b', { size: 30 }); }
  },
  // 千年のよしよし（2026-12-02。前は子守唄）：月と星がゆっくり降り、小さくされて、胸の重みで沈む（下敷き）
  thousandLullaby: {
    style: 'bloom',
    start(c) {
      const hb = c.body(c.exp.hero);
      for (let k = 0; k < 6; k++) c.fx({ type: 'flow', delay: 0.12 * k, from: { x: hb.x - 150 + 60 * k, y: hb.y - 260 }, to: { x: hb.x - 100 + 40 * k, y: hb.y - 40 }, shapes: ['moon', 'star'], colors: ['#fff6c8', '#ffc0d0'], count: 3, size: [6, 10], life: 1.0, arc: 0 });
      callout(c, 'よしよし……ちいちゃくなあれ', '#fff6c8');
      c.emit('se', { id: 'shrinkDown', gain: 0.8 });
    },
    hit(c, combo, i, n) {
      const hb = c.body(c.exp.hero);
      c.fx({ type: 'ring', x: hb.x, y: hb.y + 10, r: 50 + 10 * i, squash: 0.45, color: '#fff6c8', width: 3, alpha: 0.7, life: 0.9 });
      if (i === n - 1) c.emit('se', { id: 'bodyUnder', gain: 0.9 });
    },
    finish(c) { callout(c, '胸の下で、ばぶばぶ……', '#fff6c8', { size: 26 }); }
  },
  // 採点と谷間：赤ペンの「×」と点数のはんこが飛んで、爆乳サキュバスの谷間へ（2026-12-03）
  scoreSummon: {
    style: 'relay',
    start(c, combo) {
      callout(c, 'ざこ認定♡', '#c040c0', { size: 30 });
      c.emit('se', { id: 'smugBuzz', gain: 1 });
    },
    hit(c, combo, i, n) {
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
    style: 'waltz',
    start(c, combo) {
      const hb = c.body(c.exp.hero);
      for (const dx of [-30, 0, 30]) c.fx({ type: 'beam', from: { x: c.body(combo.a).x, y: c.head(combo.a).y }, to: { x: hb.x + dx, y: hb.y - 60 }, color: '#9a80e0', width: 2, life: 1.6 });
      callout(c, '……糸、つなぎました', '#9a80e0');
      c.emit('se', { id: 'latexSqueak', gain: 0.8 });
    },
    hit(c, combo, i, n) {
      orbit(c, ['ribbon', 'note'], ['#e0b060', '#9a80e0', '#ffffff'], { r0: 110, r1: 90, count: 10, turns: 0.5, life: 0.7 });
      c.emit('se', { id: 'domainSway', gain: 0.6 });
    },
    finish(c) { callout(c, 'しゃらん……♡ もう、わたしの拍で', '#e0b060', { size: 26 }); }
  },
  // お背中、お流しします：泡が立ちのぼり、湯気と水しぶき。泉へ運ぶ
  backWash: {
    style: 'bloom',
    start(c) {
      const hb = c.body(c.exp.hero);
      c.fx({ type: 'burst', x: hb.x, y: hb.y - 10, shapes: ['bubble'], colors: ['#ffffff', '#cfeaff', '#ffd6ec'], count: 40, speed: [40, 140], size: [5, 12], life: 1.4, gravity: -80 });
      callout(c, 'お湯の支度が、できております', '#cfeaff');
      c.emit('se', { id: 'fountainPlunge', gain: 0.8 });
    },
    hit(c, combo, i, n) {
      const hb = c.body(c.exp.hero);
      c.fx({ type: 'burst', x: hb.x + (i % 2 ? 40 : -40), y: hb.y - 30, shapes: ['bubble', 'heart'], colors: ['#ffffff', '#cfeaff', '#ff9fd0'], count: 12, speed: [30, 100], size: [4, 9], life: 0.9, gravity: -60 });
      c.emit('se', { id: i % 2 ? 'wetSplash' : 'rub', gain: 0.7 });
    },
    finish(c) { callout(c, 'きれいに、流れました', '#cfeaff', { size: 26 }); }
  },
  // 牡丹の舞台：牡丹の花びらの雨と、ヴェールが揺れる。主人公の足もとに花道
  peonyStage: {
    style: 'waltz',
    start(c) {
      const hb = c.body(c.exp.hero);
      for (let k = -3; k <= 3; k++) c.fx({ type: 'ring', delay: 0.05 * (k + 3), x: hb.x + k * 40, y: hb.y + 20, r: 14, squash: 0.5, color: '#ff6fa8', width: 3, alpha: 0.8, life: 1.2 });
      callout(c, '花道を、お通りなんし', '#ff6fa8');
    },
    hit(c, combo, i, n) {
      const hb = c.body(c.exp.hero);
      c.fx({ type: 'burst', x: hb.x, y: hb.y - 200, shapes: ['petal'], colors: ['#ff6fa8', '#ffc0d8', '#ffffff'], count: 16, speed: [20, 80], size: [5, 9], life: 1.4, gravity: 120 });
      c.emit('se', { id: 'domainSway', gain: 0.6 });
    },
    finish(c) { callout(c, '見とれたまま……', '#ff6fa8', { size: 26 }); }
  },
  // メイド総出のご奉仕：三人の一枚絵が、左・右・真ん中と順に。白いリボンとハートの縁取り
  maidService: {
    style: 'relay',
    start(c) {
      orbit(c, ['ribbon', 'heart'], ['#ffffff', '#8fa3c8', '#ff9fd0'], { r0: 150, r1: 40, count: 18, turns: 1 });
      callout(c, 'ご奉仕いたします', '#8fa3c8');
      c.emit('se', { id: 'maidChorus', gain: 0.9 });
    },
    hit(c, combo, i, n) {
      const units = [combo.a, combo.b, combo.c].filter(Boolean);
      const u = units[i % units.length];
      c.emit('se', { id: u === combo.b ? 'catPurr' : u === combo.c ? 'thighSquish' : 'pamperPat', gain: 0.7 });
    },
    finish(c) { callout(c, '……ご奉仕、完了です', '#8fa3c8', { size: 28 }); }
  },
  // 狐の嫁入り：狐火の行列（左から右へ流れる灯り）・花びら。三人の胸が順に
  foxWedding: {
    style: 'spiral',
    start(c) {
      const hb = c.body(c.exp.hero);
      for (let k = 0; k < 8; k++) c.fx({ type: 'flow', delay: 0.1 * k, from: { x: hb.x - 260, y: hb.y - 120 + (k % 2) * 20 }, to: { x: hb.x + 260, y: hb.y - 120 + (k % 2) * 20 }, shapes: ['heart'], colors: ['#ff8a3a', '#ffd36b'], count: 2, size: [7, 10], life: 1.4, arc: 0, glow: true });
      callout(c, '狐の嫁入りじゃ', '#ff8a3a', { size: 28 });
      c.emit('se', { id: 'foxTrick', gain: 0.8 });
    },
    hit(c) {
      const hb = c.body(c.exp.hero);
      c.fx({ type: 'burst', x: hb.x, y: hb.y - 180, shapes: ['petal'], colors: ['#ffffff', '#ffc0d8'], count: 10, speed: [20, 60], size: [4, 8], life: 1.2, gravity: 100 });
      c.emit('se', { id: 'pafuBounce', gain: 0.7 });
    },
    finish(c) { callout(c, '契り、完了……こーん♡', '#ff8a3a', { size: 30 }); }
  },

  // ---------------- ゲストとの組（2026-12-04） ----------------
  // 泡のぱふぱふ洗い：泡が主人公を包み、胸の柔らかさで左右に揺れる
  latherPafu: {
    style: 'bloom',
    start(c) {
      orbit(c, ['bubble', 'drop'], ['#ffffff', '#9fdcff', '#ffc0e0'], { r0: 150, r1: 50, count: 20 });
      callout(c, '泡で、ぱふぱふ……♡', '#9fdcff');
      c.emit('se', { id: 'wetSplash', gain: 0.8 });
    },
    hit(c, combo, i) {
      const hb = c.body(c.exp.hero);
      c.fx({ type: 'burst', x: hb.x + (i % 2 ? 40 : -40), y: hb.y - 50, shapes: ['bubble'], colors: ['#ffffff', '#cdeeff'], count: 12, speed: [20, 90], size: [4, 10], life: 1.0, gravity: -40 });
      c.emit('se', { id: i % 2 ? 'pafuBounce' : 'wetSplash', gain: 0.7 });
    },
    finish(c) { callout(c, '泡といっしょに、流しちゃった♡', '#9fdcff', { size: 28 }); }
  },
  // ふたりのママ：ふたつの月の輪が重なって、ゆりかごのように揺れる
  twoMamas: {
    style: 'rain',
    start(c) {
      const hb = c.body(c.exp.hero);
      for (const s of [-1, 1]) c.fx({ type: 'ring', x: hb.x + s * 40, y: hb.y - 30, r: 110, color: s < 0 ? '#ffc0d0' : '#ff9fd0', width: 4, alpha: 0.85, life: 1.1 });
      callout(c, 'どっちのママがいい？', '#ffc0d0');
      c.emit('se', { id: 'shrinkDown', gain: 0.8 });
    },
    hit(c, combo, i) {
      orbit(c, ['moon', 'heart'], ['#ffc0d0', '#ffffff'], { r0: 80, r1: 40, count: 8, turns: i % 2 ? 0.4 : -0.4, life: 0.8 });
      c.emit('se', { id: 'pamperPat', gain: 0.7 });
    },
    finish(c) { callout(c, 'ふたりで、よしよし……♡', '#ffc0d0', { size: 28 }); }
  },
  // 子猫のしつけ：リードの線と、肉球が左右から交互に
  kittenTraining: {
    style: 'tether',
    start(c, combo) {
      const hb = c.body(c.exp.hero);
      c.fx({ type: 'beam', from: c.head(combo.a), to: { x: hb.x, y: hb.y - 40 }, color: '#ffb020', width: 4, life: 1.2 });
      callout(c, 'しつけの時間……にゃ♡', '#ffb020');
      c.emit('se', { id: 'leashTug', gain: 0.8 });
    },
    hit(c, combo, i) {
      const hb = c.body(c.exp.hero);
      c.fx({ type: 'burst', x: hb.x + (i % 2 ? 50 : -50), y: hb.y - 20, shapes: ['paw'], colors: ['#ffb020', '#ffd6ec'], count: 3, speed: [5, 25], size: [8, 12], life: 0.9 });
      c.emit('se', { id: i % 2 ? 'catPurr' : 'leashTug', gain: 0.7 });
    },
    finish(c) { callout(c, '首輪を見ただけで、お手♡', '#ffb020', { size: 26 }); }
  },
  // 催眠の告解：揺れる十字架（左右に行き来する光）と、ゆっくり回る輪
  hypnoConfession: {
    style: 'heartbeat',
    start(c) {
      const hb = c.body(c.exp.hero);
      c.fx({ type: 'flow', from: { x: hb.x - 120, y: hb.y - 170 }, to: { x: hb.x + 120, y: hb.y - 170 }, shapes: ['cross'], colors: ['#ffe6a0', '#c9a0ff'], count: 6, size: [8, 12], life: 1.2, arc: 30, glow: true });
      callout(c, 'こちらの目を、見て……', '#c9a0ff');
      c.emit('se', { id: 'royalBell', gain: 0.7 });
    },
    hit(c, combo, i) {
      orbit(c, ['cross', 'heart'], ['#ffe6a0', '#c9a0ff'], { r0: 130, r1: 70, count: 10, turns: 0.3, life: 1.0 });
      if (i % 3 === 0) c.emit('se', { id: 'royalBell', gain: 0.5 });
    },
    finish(c) { callout(c, '……お許しします♡', '#ffe6a0', { size: 28 }); }
  },
  // 粘液の苗床：足もとから、透明と黒の泡が這いあがる
  slimeBed: {
    style: 'pincer',
    start(c) {
      const hb = c.body(c.exp.hero);
      c.fx({ type: 'ring', x: hb.x, y: hb.y + 10, r: 120, color: '#9fe8d8', width: 6, alpha: 0.8, life: 1.2 });
      callout(c, '苗床へ、ようこそ', '#9fe8d8');
      c.emit('se', { id: 'slimeCrawl', gain: 0.9 });
    },
    hit(c, combo, i) {
      const hb = c.body(c.exp.hero);
      c.fx({ type: 'flow', from: { x: hb.x + (i % 2 ? 70 : -70), y: hb.y + 30 }, to: { x: hb.x, y: hb.y - 40 }, shapes: ['bubble', 'drop'], colors: i % 2 ? ['#2a1830', '#6a3a7a'] : ['#c8fff0', '#9fe8d8'], count: 10, size: [4, 9], life: 0.5, arc: 20 });
      c.emit('se', { id: 'slimeCrawl', gain: 0.6 });
    },
    finish(c) { callout(c, 'とぷん……飲み込みました♡', '#9fe8d8', { size: 28 }); }
  },
  // 谷間の記録係：帳面の紙が舞い、視線の線が谷間へ吸い寄せられる
  secretaryLog: {
    style: 'relay',
    start(c, combo) {
      const hb = c.body(c.exp.hero);
      c.fx({ type: 'beam', from: { x: hb.x, y: hb.y - 60 }, to: c.body(combo.a), color: '#ff9fd0', width: 3, life: 1.0 });
      callout(c, 'ご予定です……谷間を見る時間♡', '#ff9fd0');
      c.emit('se', { id: 'loveLetter', gain: 0.8 });
    },
    hit(c, combo, i) {
      const hb = c.body(c.exp.hero);
      c.fx({ type: 'burst', x: hb.x, y: hb.y - 120, shapes: ['card'], colors: ['#ffffff', '#ffe6f2'], count: 4, speed: [20, 70], size: [6, 9], life: 1.0, gravity: 80 });
      c.emit('se', { id: i % 2 ? 'pafuBounce' : 'loveLetter', gain: 0.6 });
    },
    finish(c) { callout(c, '記録しました。……新記録です', '#9fb8ff', { size: 26 }); }
  },
  // 採点されるキスマーク：唇の形が星（点数）といっしょに降る
  scoredKisses: {
    style: 'rain',
    start(c) {
      callout(c, '採点をはじめまーす♡', '#ff4f7a');
      c.emit('se', { id: 'smugBuzz', gain: 0.8 });
    },
    hit(c, combo, i, n) {
      const hb = c.body(c.exp.hero);
      c.fx({ type: 'flow', from: { x: hb.x - 60 + 30 * (i % 5), y: hb.y - 220 }, to: { x: hb.x - 30 + 15 * (i % 5), y: hb.y - 50 }, shapes: ['lips', 'star'], colors: ['#ff4f7a', '#ffd36b'], count: 6, size: [6, 10], life: 0.4, arc: 0 });
      callout(c, `${(i + 1) * 10} 点♡`, '#ffd36b', { dy: -190, size: 18, life: 0.7 });
      c.emit('se', { id: 'heartPop', gain: 0.6 });
    },
    finish(c) { callout(c, '……赤点でーす♡', '#ff4f7a', { size: 30 }); }
  },
  // ヴェールと熱の二人舞：ヴェールのリボンが主人公を巻き、熱の桃色が上る
  veilFever: {
    style: 'waltz',
    start(c) {
      orbit(c, ['ribbon', 'heart'], ['#ffd6ec', '#ff6f9f', '#ffffff'], { r0: 160, r1: 60, count: 18, turns: 1.6 });
      callout(c, '一曲、いかが？', '#ff6f9f');
      c.emit('se', { id: 'domainSway', gain: 0.8 });
    },
    hit(c, combo, i) {
      orbit(c, ['ribbon'], ['#ffd6ec', '#ffb3d9'], { r0: 110, r1: 50, count: 8, turns: i % 2 ? 0.8 : -0.8, life: 0.7 });
      c.emit('se', { id: 'domainSway', gain: 0.5 });
    },
    finish(c) { callout(c, '踊りきっちゃったね♡', '#ff6f9f', { size: 28 }); }
  },
  // 小さな着せ替え人形：縮む輪と、リボンと星（着せ替え）
  dollhouse: {
    style: 'spiral',
    start(c) {
      const hb = c.body(c.exp.hero);
      c.fx({ type: 'ring', x: hb.x, y: hb.y - 20, r: 150, color: '#c070ff', width: 5, alpha: 0.9, life: 0.9 });
      c.fx({ type: 'ring', delay: 0.2, x: hb.x, y: hb.y - 20, r: 55, color: '#c070ff', width: 3, alpha: 0.9, life: 0.7 });
      callout(c, '……オキガエ、シマス', '#2a2a30');
      c.emit('se', { id: 'shrinkDown', gain: 0.9 });
    },
    hit(c, combo, i) {
      const hb = c.body(c.exp.hero);
      c.fx({ type: 'burst', x: hb.x, y: hb.y - 40, shapes: ['ribbon', 'star'], colors: ['#ff9fd0', '#ffffff', '#c070ff'], count: 8, speed: [30, 90], size: [5, 9], life: 0.8 });
      c.emit('se', { id: 'latexSqueak', gain: 0.6 });
    },
    finish(c) { callout(c, 'ふたりの、お人形さん♡', '#c070ff', { size: 28 }); }
  },
  // パンストと足裏の踏みこぼし：上から、左右の足の裏が交互に降りる
  stockingStomp: {
    style: 'pincer',
    start(c) {
      callout(c, 'ふたりの足で、ふみふみ♡', '#ff9fd0');
      c.emit('se', { id: 'soleStep', gain: 0.8 });
    },
    hit(c, combo, i) {
      const hb = c.body(c.exp.hero);
      const s = i % 2 ? 1 : -1;
      c.fx({ type: 'flow', from: { x: hb.x + s * 40, y: hb.y - 220 }, to: { x: hb.x + s * 20, y: hb.y - 50 }, shapes: ['heart'], colors: i % 2 ? ['#ffd6c0', '#ffffff'] : ['#5a3a48', '#ff9fd0'], count: 8, size: [6, 10], life: 0.3, arc: 0 });
      c.fx({ type: 'burst', delay: 0.3, x: hb.x, y: hb.y - 30, shapes: ['dot', 'heart'], colors: ['#ffd36b', '#ffffff'], count: 6, speed: [40, 120], size: [3, 6], life: 0.7, gravity: 200 });
      c.emit('se', { id: 'soleStep', gain: 0.7 });
    },
    finish(c) { callout(c, 'あーあ、ぜんぶ踏みこぼし♡', '#ff9fd0', { size: 28 }); }
  },
  // 狐とサキュバスの胸くらべ：左右から、狐火の色とサキュバスの桃色の胸のハートが押し寄せる
  bustContest: {
    style: 'pincer',
    start(c) {
      callout(c, 'どっちの胸が、大きい？', '#ff8a3a');
      c.emit('se', { id: 'foxPoof', gain: 0.8 });
    },
    hit(c, combo, i) {
      const hb = c.body(c.exp.hero);
      const s = i % 2 ? 1 : -1;
      c.fx({ type: 'flow', from: { x: hb.x + s * 160, y: hb.y - 40 }, to: { x: hb.x + s * 20, y: hb.y - 40 }, shapes: ['heart'], colors: i % 2 ? ['#ff4fa3', '#ffd6ec'] : ['#ff8a3a', '#ffd36b'], count: 10, size: [7, 12], life: 0.35, arc: 0 });
      c.emit('se', { id: 'pafuBounce', gain: 0.8 });
    },
    finish(c) { callout(c, '判定……引き分け♡', '#ff4fa3', { size: 28 }); }
  },
  // 千年と、いまのよしよし：膝の上に月と星が降り、やわらかい輪がゆっくり
  agelessLullaby: {
    style: 'bloom',
    start(c) {
      orbit(c, ['moon', 'star'], ['#ffe6a0', '#ffd6ec', '#ffffff'], { r0: 140, r1: 60, count: 14, turns: 0.6, life: 1.2 });
      callout(c, 'ほれ、膝においで……', '#ffe6a0');
      c.emit('se', { id: 'pamperPat', gain: 0.8 });
    },
    hit(c, combo, i) {
      const hb = c.body(c.exp.hero);
      c.fx({ type: 'ring', x: hb.x, y: hb.y - 30, r: 70 + (i % 3) * 20, color: i % 2 ? '#ffe6a0' : '#ffc0d0', width: 3, alpha: 0.7, life: 0.9 });
      c.emit('se', { id: i % 2 ? 'pamperPat' : 'bodyUnder', gain: 0.6 });
    },
    finish(c) { callout(c, 'もう、起きなくていいよ♡', '#ffe6a0', { size: 28 }); }
  }
};

/**
 * 淫魔城（最後のステージ）の組の演出（2026-12-05）。動きの型の上に、組ならではの形・色・ことば・音を重ねる
 *   o：{ style, ring: [形], ringColors, start: 構えのことば, hit: [[形], [色]] の交互, se: [音, 音], finish: 決めのことば, color }
 */
function castleShow(o) {
  return {
    style: o.style,
    start(c) {
      orbit(c, o.ring, o.ringColors, { r0: o.r0 ?? 130 });
      callout(c, o.start, o.color);
    },
    hit(c, combo, i) {
      const hb = c.body(c.exp.hero);
      const [shapes, colors] = o.hit[i % o.hit.length];
      c.fx({ type: 'burst', x: hb.x, y: hb.y - 40, shapes, colors, count: 12, speed: [50, 140], size: [4, 8], life: 0.7, gravity: o.gravity ?? 60 });
      c.emit('se', { id: o.se[i % o.se.length], gain: 0.7 });
    },
    finish(c) { callout(c, o.finish, o.color, { size: 28 }); }
  };
}

Object.assign(COMBO_SHOWS, {
  // 玉座の足置き：爪で玉座の前へ引き、女王が踏む（金と黒、ヒールの音）
  throneFootrest: castleShow({ style: 'tether', ring: ['star', 'heart'], ringColors: ['#ffd36b', '#8020a0', '#c02060'], start: '玉座の前へ……跪いて', hit: [[['heart'], ['#c02060', '#ff9fd0']], [['star'], ['#ffd36b', '#8020a0']]], se: ['soleStep', 'royalBell'], finish: '二人の足の下', color: '#c02060' }),
  // 姉妹の添い寝：右と左から、月と羽（ゆっくり回る）
  hornBedtime: castleShow({ style: 'waltz', ring: ['moon', 'heart'], ringColors: ['#ff9fd0', '#b080ff', '#ffe6f6'], start: '右から、左から……おやすみ', hit: [[['heart'], ['#ff9fd0', '#ffd6ec']], [['moon'], ['#b080ff', '#e0d0ff']]], se: ['pamperPat', 'pafuBounce'], finish: 'すやすや……ぴゅっ', color: '#d090ff', gravity: 20 }),
  // 補習の実演：黒板の白い星と、失敗魔法の紫の光
  remedialDemo: castleShow({ style: 'spiral', ring: ['star', 'card'], ringColors: ['#ffffff', '#8a2040', '#b080ff'], start: 'では、実演します', hit: [[['star'], ['#ffffff', '#ffd36b']], [['heart'], ['#b080ff', '#ff9fd0']]], se: ['smugBuzz', 'shrinkDown'], finish: 'よく覚えましたね？', color: '#8a2040' }),
  // 淫紋と見せなめ：どくんと脈打つ淫紋（桃色の輪）と、唇
  crestTongue: castleShow({ style: 'heartbeat', ring: ['lips', 'heart'], ringColors: ['#ff40a0', '#ff9fd0', '#ffffff'], start: '見てて……想像して', hit: [[['heart'], ['#ff40a0', '#ffd6ec']], [['lips'], ['#ff4f7a', '#ff9fd0']]], se: ['heartPop', 'domainSway'], finish: '淫紋まで、光っちゃった', color: '#ff40a0' }),
  // 施しと清め：白い羽と金の光が咲く
  almsCleansing: castleShow({ style: 'bloom', ring: ['cross', 'heart'], ringColors: ['#ffffff', '#ffe6a0', '#c0c0ff'], start: '楽になって……清めてあげる', hit: [[['heart'], ['#ffe6a0', '#ffffff']], [['cross'], ['#c0c0ff', '#ffffff']]], se: ['pamperPat', 'royalBell'], finish: 'ちゃんと、いただきました', color: '#e0e0ff', gravity: 10 }),
  // 略奪と上納：金貨と首輪の鈴
  lootTribute: castleShow({ style: 'relay', ring: ['star', 'heart'], ringColors: ['#ffd36b', '#a02040', '#ff9fd0'], start: 'いただき♡ ……おすわり', hit: [[['star'], ['#ffd36b', '#fff0b0']], [['heart'], ['#a02040', '#ff9fd0']]], se: ['coinTribute', 'leashTug'], finish: 'ぜんぶ、あたいたちのもの', color: '#ffd36b', gravity: 200 }),
  // ないしょの雨宿り：雨粒と、しーっの唇
  secretShelter: castleShow({ style: 'rain', ring: ['drop', 'lips'], ringColors: ['#a0c0ff', '#ffb040', '#ffffff'], start: 'しーっ……傘の中で', hit: [[['drop'], ['#a0c0ff', '#ffffff']], [['lips'], ['#ffb040', '#ff9fd0']]], se: ['wetSplash', 'heartPop'], finish: 'ないしょ……ぴゅっ', color: '#a0c0ff', gravity: 240 }),
  // 香りの順番待ち：甘い香りの泡と、ずっしりのハート
  scentQueue: castleShow({ style: 'relay', ring: ['bubble', 'heart'], ringColors: ['#ffb0d0', '#c0c8e0', '#ffffff'], start: '次の方、どうぞ♡', hit: [[['bubble'], ['#ffb0d0', '#ffffff']], [['heart'], ['#c0c8e0', '#ff9fd0']]], se: ['bodyUnder', 'pafuBounce'], finish: '本日の主役でした♡', color: '#ffb0d0', gravity: 20 }),
  // 鈴の満員電車：鈴の音と、押しくらのハート
  bellRush: castleShow({ style: 'spiral', ring: ['star', 'heart'], ringColors: ['#ffd040', '#ff9fc8', '#ffffff'], start: 'ちりん♡ ……満員です', hit: [[['star'], ['#ffd040', '#fff0b0']], [['heart'], ['#ff9fc8', '#ffd6ec']]], se: ['royalBell', 'pafuBounce'], finish: '降りられないね', color: '#ffd040' }),
  // 宝物庫のちゅー（もと まねっこの宝物庫）：こぼれた光が、巣へ吸いこまれる
  hoardCopy: castleShow({ style: 'tether', ring: ['star', 'heart'], ringColors: ['#ff9a60', '#40a0ff', '#ffd36b'], start: 'ぜんぶ、置いていけ', hit: [[['star'], ['#ff9a60', '#ffd36b']], [['heart'], ['#40a0ff', '#c0e0ff']]], se: ['heartPop', 'smugBuzz'], finish: 'ぜんぶ、宝物庫へ', color: '#ff9a60' }),
  // 堕ちた聖堂の祈り：十字と、白と桃の光がゆっくり咲く
  fallenChapel: castleShow({ style: 'bloom', ring: ['cross', 'heart'], ringColors: ['#ffe6a0', '#ff9fd0', '#ffffff'], start: '祈りましょう……三人で', hit: [[['cross'], ['#ffe6a0', '#ffffff']], [['heart'], ['#ff9fd0', '#ffd6ec']]], se: ['royalBell', 'pamperPat'], finish: 'アーメン……♡', color: '#ffe6a0', gravity: 10 }),
  // 城の主たちの宴：玉座へ運び、三人で踏む
  castleLords: castleShow({ style: 'tether', ring: ['heart', 'star'], ringColors: ['#8020a0', '#c02060', '#ffd36b'], start: '宴の主役……玉座の前へ', hit: [[['heart'], ['#c02060', '#ff9fd0']], [['star'], ['#8020a0', '#ffd36b']]], se: ['soleStep', 'royalBell'], finish: '三人の下……献上♡', color: '#8020a0' }),
  // 放課後の居残り：白い星（黒板）と、反省文の札
  afterSchool: castleShow({ style: 'pincer', ring: ['card', 'star'], ringColors: ['#a0a0c0', '#8a2040', '#ffffff'], start: '居残りです', hit: [[['card'], ['#a0a0c0', '#ffffff']], [['star'], ['#8a2040', '#ffd36b']]], se: ['smugBuzz', 'shrinkDown'], finish: 'また明日も、残りなさい', color: '#a0a0c0' })
});

// ステージごとのゲストとの組（2026-12-05。data/stageGuests.js）：その子たちの形・色・音で
Object.assign(COMBO_SHOWS, {
  firstPractice: castleShow({ style: 'pincer', ring: ['heart', 'star'], ringColors: ['#ff6fb5', '#ff9fd0', '#ffffff'], start: 'はい、実習を始めます', hit: [[['heart'], ['#ff6fb5', '#ffd6ec']], [['star'], ['#ffffff', '#ff9fd0']]], se: ['pafuBounce', 'smugBuzz'], finish: '実習、合格♡', color: '#ff6fb5' }),
  maidTraining: castleShow({ style: 'relay', ring: ['paw', 'heart'], ringColors: ['#ffb3d9', '#c0c0d0', '#ffffff'], start: '……新人研修、はじめ', hit: [[['paw'], ['#ffb3d9', '#ffffff']], [['heart'], ['#c0c0d0', '#ff9fd0']]], se: ['pamperPat', 'heartPop'], finish: '……研修、おしまい', color: '#ffb3d9' }),
  collarDelivery: castleShow({ style: 'tether', ring: ['lips', 'heart'], ringColors: ['#ff4f7a', '#a02040', '#ffd36b'], start: 'お城から、お届けもの♡', hit: [[['lips'], ['#ff4f7a', '#ffd6ec']], [['heart'], ['#a02040', '#ffd36b']]], se: ['heartPop', 'leashTug'], finish: 'かちっ♡ ……お城で待ってる', color: '#ff4f7a' }),
  meadowNap: castleShow({ style: 'waltz', ring: ['petal', 'heart'], ringColors: ['#9fe39a', '#ffb3d9', '#ffffff'], start: 'おひるね、しよ♡', hit: [[['petal'], ['#9fe39a', '#ffffff']], [['heart'], ['#ffb3d9', '#ffd6ec']]], se: ['pamperPat', 'pafuBounce'], finish: 'もう、起きられないね', color: '#ffb3d9', gravity: 20 }),
  pastureMilk: castleShow({ style: 'bloom', ring: ['drop', 'heart'], ringColors: ['#ffffff', '#fff0d0', '#ff9fd0'], start: 'しぼりたて、どうぞ♡', hit: [[['drop'], ['#ffffff', '#fff0d0']], [['heart'], ['#ff9fd0', '#ffd6ec']]], se: ['pafuBounce', 'wetSplash'], finish: 'ごくん……♡', color: '#fff0d0', gravity: 120 }),
  grassSecret: castleShow({ style: 'heartbeat', ring: ['paw', 'petal'], ringColors: ['#ffb040', '#9fe39a', '#ffffff'], start: 'しーっ……草むらの中で', hit: [[['paw'], ['#ffb040', '#ffd6ec']], [['petal'], ['#9fe39a', '#ffffff']]], se: ['soleStep', 'heartPop'], finish: 'ないしょ、ね♡', color: '#ffb040' }),
  streetBell: castleShow({ style: 'spiral', ring: ['lips', 'star'], ringColors: ['#ff5fd2', '#ffd040', '#ffffff'], start: 'ちりんっ♡ 寄ってって', hit: [[['lips'], ['#ff5fd2', '#ffd6ec']], [['star'], ['#ffd040', '#fff0b0']]], se: ['royalBell', 'heartPop'], finish: 'お会計でーす♡', color: '#ff5fd2' }),
  pocketPlead: castleShow({ style: 'pincer', ring: ['heart', 'star'], ringColors: ['#ff9fd0', '#ffd36b', '#ff9a60'], start: 'お願い……ちょうだい？', hit: [[['heart'], ['#ff9fd0', '#ffd6ec']], [['star'], ['#ffd36b', '#fff0b0']]], se: ['heartPop', 'coinTribute'], finish: 'すっからかん♡', color: '#ffd36b', gravity: 200 }),
  lastTrain: castleShow({ style: 'relay', ring: ['heart', 'dot'], ringColors: ['#ff9fc8', '#c86bff', '#ffffff'], start: '揺れるね……ぎゅう', hit: [[['heart'], ['#ff9fc8', '#ffd6ec']], [['dot'], ['#c86bff', '#ffffff']]], se: ['bodyUnder', 'pafuBounce'], finish: '降りる駅、過ぎちゃったね', color: '#c86bff' }),
  collarHandover: castleShow({ style: 'tether', ring: ['paw', 'heart'], ringColors: ['#a02040', '#ffd36b', '#ff9fd0'], start: '引き渡しまーす♡', hit: [[['paw'], ['#a02040', '#ff9fd0']], [['heart'], ['#ffd36b', '#ffd6ec']]], se: ['leashTug', 'soleStep'], finish: '新しいご主人さまに、ごあいさつ', color: '#a02040' }),
  veiledConfession: castleShow({ style: 'bloom', ring: ['cross', 'heart'], ringColors: ['#b8a2d8', '#ffe6a0', '#ffffff'], start: '……告解なさい', hit: [[['cross'], ['#b8a2d8', '#ffffff']], [['heart'], ['#ffe6a0', '#ff9fd0']]], se: ['royalBell', 'heartPop'], finish: '……ゆるします♡', color: '#b8a2d8', gravity: 10 }),
  shrinkLesson: castleShow({ style: 'spiral', ring: ['star', 'heart'], ringColors: ['#b89bff', '#ff9fd0', '#ffffff'], start: 'ちいさくなろうか', hit: [[['star'], ['#b89bff', '#ffffff']], [['heart'], ['#ff9fd0', '#ffd6ec']]], se: ['shrinkDown', 'smugBuzz'], finish: '手のひらの上で、よくがんばったわね', color: '#b89bff' }),
  banquetDance: castleShow({ style: 'waltz', ring: ['ribbon', 'star'], ringColors: ['#ffd36b', '#ff9fd0', '#ffffff'], start: '宴の余興、はじまるよ', hit: [[['ribbon'], ['#ff9fd0', '#ffd6ec']], [['star'], ['#ffd36b', '#fff0b0']]], se: ['royalBell', 'heartPop'], finish: '拍手は？', color: '#ffd36b' }),
  milkSqueeze: castleShow({ style: 'heartbeat', ring: ['drop', 'heart'], ringColors: ['#ffffff', '#ff9fd0', '#ffd6ec'], start: 'お乳の時間よ♡', hit: [[['drop'], ['#ffffff', '#ffe6f2']], [['heart'], ['#ff9fd0', '#ffd6ec']]], se: ['wetSplash', 'pafuBounce'], finish: 'お乳と、交換ね', color: '#ff9fd0' }),
  jealousPamper: castleShow({ style: 'pincer', ring: ['heart', 'moon'], ringColors: ['#c86bff', '#ff9fd0', '#ffffff'], start: 'この子は、わたしの', hit: [[['heart'], ['#ff9fd0', '#ffd6ec']], [['moon'], ['#c86bff', '#e6c8ff']]], se: ['pamperPat', 'smugBuzz'], finish: 'ふたりのものね', color: '#c86bff' })
});

// 組み合わせの改革（2026-12-10。docs/combo-reform.md）：書き直した組・ゲストとの組・新しい組
Object.assign(COMBO_SHOWS, {
  bustPrison: castleShow({ style: 'pincer', ring: ['heart','bubble'], ringColors: ['#ff6fb5','#a07060','#ffffff'], start: '牢屋の中で、むにゅっ', hit: [[['heart'],['#ff6fb5','#ffd6ec']], [['bubble'],['#ffffff','#ffc0d8']]], se: ['pafuBounce','bodyUnder'], finish: 'おっぱいの牢屋、出られないね', color: '#ff6fb5' }),
  blindBreath: castleShow({ style: 'heartbeat', ring: ['heartLine','bubble'], ringColors: ['#ffb3e0','#ff6fb8','#ffffff'], start: 'だーれだ♡', hit: [[['bubble'],['#ffb3e0','#ffffff']], [['heartLine'],['#ff6fb8','#ffd6ec']]], se: ['pamperPat','heartPop'], finish: '見えないまま、とろとろ', color: '#ffb3e0', gravity: 20 }),
  lipRain: castleShow({ style: 'rain', ring: ['lips','heart'], ringColors: ['#ff4f7a','#ff9fd0','#ffffff'], start: 'ほら、舌、見てて', hit: [[['lips'],['#ff4f7a','#ffd6ec']], [['heart'],['#ff9fd0','#ffffff']]], se: ['heartPop','wetSplash'], finish: '跡だらけ♡', color: '#ff4f7a', gravity: 200 }),
  sleepEar: castleShow({ style: 'waltz', ring: ['moon','lips'], ringColors: ['#b8a2ff','#ffb3e0','#ffffff'], start: 'ねむれ、ねむれ', hit: [[['moon'],['#b8a2ff','#e6dcff']], [['lips'],['#ffb3e0','#ffffff']]], se: ['pamperPat','heartPop'], finish: 'おやすみ……ぴゅっ', color: '#b8a2ff', gravity: 20 }),
  spillPick: castleShow({ style: 'relay', ring: ['star','heart'], ringColors: ['#ffd36b','#ffb3d9','#ffffff'], start: 'こぼして、拾って♡', hit: [[['star'],['#ffd36b','#fff0b0']], [['heart'],['#ffb3d9','#ffffff']]], se: ['coinTribute','heartPop'], finish: 'ぜんぶ、拾っちゃった', color: '#ffd36b', gravity: 200 }),
  hypnoBell: castleShow({ style: 'spiral', ring: ['cross','heart'], ringColors: ['#e0d0ff','#ff9fd0','#ffffff'], start: 'りーん……ごおーん', hit: [[['cross'],['#e0d0ff','#ffffff']], [['heart'],['#ff9fd0','#ffd6ec']]], se: ['royalBell','domainSway'], finish: '鐘の音で、とろけた', color: '#e0d0ff' }),
  fallenClergy: castleShow({ style: 'bloom', ring: ['cross','ribbon'], ringColors: ['#e0d0ff','#ff9fd0','#ffd36b'], start: '三人で、お祈りを', hit: [[['cross'],['#e0d0ff','#ffffff']], [['ribbon'],['#ff9fd0','#ffd36b']]], se: ['royalBell','pamperPat'], finish: '堕ちた祈りの、いけにえ', color: '#c8a0ff', gravity: 10 }),
  prisonKeepers: castleShow({ style: 'tether', ring: ['star','lips'], ringColors: ['#a07060','#ffd36b','#ff4f7a'], start: '見回りの時間でーす', hit: [[['star'],['#ffd36b','#fff0b0']], [['lips'],['#ff4f7a','#ffd6ec']]], se: ['leashTug','coinTribute'], finish: 'ぜんぶ、牢番のもの', color: '#a07060' }),
  bathLick: castleShow({ style: 'rain', ring: ['bubble','lips'], ringColors: ['#c0e8ff','#ff9fd0','#ffffff'], start: 'ちゃぷ……見てて', hit: [[['bubble'],['#c0e8ff','#ffffff']], [['lips'],['#ff9fd0','#ffd6ec']]], se: ['wetSplash','pamperPat'], finish: 'のぼせちゃったね', color: '#9fd8ff', gravity: 60 }),
  bookWhisper: castleShow({ style: 'spiral', ring: ['heartLine','star'], ringColors: ['#b080ff','#ffb3e0','#ffffff'], start: 'しーっ……実験しよ', hit: [[['heartLine'],['#b080ff','#e0d0ff']], [['star'],['#ffb3e0','#ffffff']]], se: ['smugBuzz','heartPop'], finish: '実験、大成功', color: '#b080ff' }),
  tripSit: castleShow({ style: 'relay', ring: ['heart','star'], ringColors: ['#ff9fc8','#9fe39a','#ffffff'], start: 'えいっ、足払い', hit: [[['heart'],['#ff9fc8','#ffd6ec']], [['star'],['#9fe39a','#ffffff']]], se: ['soleStep','bodyUnder'], finish: '草原の座布団', color: '#ff9fc8' }),
  secretHands: castleShow({ style: 'heartbeat', ring: ['paw','heartLine'], ringColors: ['#ffb040','#ff9fd0','#ffffff'], start: 'しーっ……にぎにぎ', hit: [[['paw'],['#ffb040','#ffd6ec']], [['heartLine'],['#ff9fd0','#ffffff']]], se: ['heartPop','pamperPat'], finish: 'ないしょ、ね', color: '#ffb040' }),
  stompPotion: castleShow({ style: 'bloom', ring: ['dot','heart'], ringColors: ['#c86bff','#9fe39a','#ffffff'], start: '練習、はじめ！', hit: [[['dot'],['#c86bff','#e6c8ff']], [['heart'],['#9fe39a','#ffffff']]], se: ['soleStep','wetSplash'], finish: '練習の材料、ありがと', color: '#c86bff', gravity: 120 }),
  peachRain: castleShow({ style: 'rain', ring: ['heart','dot'], ringColors: ['#ffa0b8','#ffd36b','#ffffff'], start: 'おやつは、きみ♡', hit: [[['heart'],['#ffa0b8','#ffd6ec']], [['dot'],['#ffd36b','#ffffff']]], se: ['wetSplash','coinTribute'], finish: 'お尻の雨、やまないね', color: '#ffa0b8', gravity: 240 }),
  bustSea: castleShow({ style: 'waltz', ring: ['heart','bubble'], ringColors: ['#ff6fb5','#ffffff','#ffd6ec'], start: 'おっぱいの海へ', hit: [[['bubble'],['#ffffff','#ffe6f2']], [['heart'],['#ff6fb5','#ffd6ec']]], se: ['pafuBounce','wetSplash'], finish: '溺れちゃった', color: '#ff6fb5', gravity: 20 }),
  hipWall: castleShow({ style: 'pincer', ring: ['heart','star'], ringColors: ['#ff8fb0','#ffa0b8','#ffffff'], start: 'お尻の部屋へ、ようこそ', hit: [[['heart'],['#ff8fb0','#ffd6ec']], [['star'],['#ffa0b8','#ffffff']]], se: ['bodyUnder','pafuBounce'], finish: 'ぺちゃんこ♡', color: '#ff8fb0' }),
  spillParade: castleShow({ style: 'spiral', ring: ['star','heart'], ringColors: ['#ffd040','#ff9fc8','#ffffff'], start: 'わっしょい♡', hit: [[['star'],['#ffd040','#fff0b0']], [['heart'],['#ff9fc8','#ffd6ec']]], se: ['soleStep','coinTribute'], finish: 'お祭り、大成功', color: '#ffd040', gravity: 200 }),
  watchedCling: castleShow({ style: 'heartbeat', ring: ['heart','star'], ringColors: ['#ffb040','#ff9fd0','#ffffff'], start: '特等席で、見てるね', hit: [[['heart'],['#ff9fd0','#ffd6ec']], [['star'],['#ffb040','#fff0b0']]], se: ['heartPop','bodyUnder'], finish: 'ぜんぶ、見ちゃった', color: '#ffb040' }),
  flowerHide: castleShow({ style: 'bloom', ring: ['petal','paw'], ringColors: ['#ffb0d0','#9fe39a','#ffffff'], start: 'みーつけた', hit: [[['petal'],['#ffb0d0','#ffffff']], [['paw'],['#9fe39a','#ffd6ec']]], se: ['heartPop','pamperPat'], finish: '匂いのほうへ、ついてきちゃった', color: '#ffb0d0', gravity: 10 }),
  pastureShow: castleShow({ style: 'tether', ring: ['star','drop'], ringColors: ['#ffd040','#ffffff','#ff9fd0'], start: '品評会、はじまるよ', hit: [[['star'],['#ffd040','#fff0b0']], [['drop'],['#ffffff','#ff9fd0']]], se: ['royalBell','leashTug'], finish: '一等賞♡', color: '#ffd040', gravity: 120 }),
  drunkDance: castleShow({ style: 'waltz', ring: ['ribbon','heart'], ringColors: ['#ff9a60','#ff9fd0','#ffffff'], start: 'とろけの舞、ご覧あれ', hit: [[['ribbon'],['#ff9a60','#ffd6ec']], [['heart'],['#ff9fd0','#ffffff']]], se: ['domainSway','heartPop'], finish: 'ばらまいちゃった', color: '#ff9a60', gravity: 120 }),
  drunkPamper: castleShow({ style: 'bloom', ring: ['heart','bubble'], ringColors: ['#ffb3d9','#ffd36b','#ffffff'], start: 'もう一杯、どうぞ♡', hit: [[['bubble'],['#ffd36b','#ffffff']], [['heart'],['#ffb3d9','#ffd6ec']]], se: ['pamperPat','wetSplash'], finish: '酔って、甘えて', color: '#ffb3d9', gravity: 20 }),
  pamperRelay: castleShow({ style: 'relay', ring: ['heart','moon'], ringColors: ['#ff9fd0','#ffe6a0','#ffffff'], start: 'こんどは、わたしの番', hit: [[['heart'],['#ff9fd0','#ffd6ec']], [['moon'],['#ffe6a0','#ffffff']]], se: ['pamperPat','pafuBounce'], finish: 'もう、ひとりじゃいられない', color: '#ff9fd0' }),
  pamperHell: castleShow({ style: 'pincer', ring: ['heart','moon'], ringColors: ['#ff9fd0','#ffe6a0','#c86bff'], start: '三人で、よしよし', hit: [[['heart'],['#ff9fd0','#ffd6ec']], [['moon'],['#ffe6a0','#c86bff']]], se: ['pamperPat','bodyUnder'], finish: '甘やかし地獄へ、ようこそ', color: '#ff9fd0' }),
  deadEndHips: castleShow({ style: 'pincer', ring: ['heart','star'], ringColors: ['#c86bff','#ff8fb0','#ffffff'], start: '通りまーす……行き止まり', hit: [[['heart'],['#ff8fb0','#ffd6ec']], [['star'],['#c86bff','#ffffff']]], se: ['bodyUnder','pafuBounce'], finish: '壁とお尻で、ぺちゃんこ', color: '#c86bff' }),
  gooSwallow: castleShow({ style: 'heartbeat', ring: ['bubble','star'], ringColors: ['#402040','#ffd36b','#ff9fd0'], start: 'こぼしたら、のむ', hit: [[['bubble'],['#402040','#a070a0']], [['star'],['#ffd36b','#fff0b0']]], se: ['wetSplash','coinTribute'], finish: 'ごくん……山分け', color: '#a070a0', gravity: 120 }),
  pafuBottle: castleShow({ style: 'rain', ring: ['drop','heart'], ringColors: ['#a0c0ff','#ff9fd0','#ffffff'], start: '雨、やむまで', hit: [[['drop'],['#a0c0ff','#ffffff']], [['heart'],['#ff9fd0','#ffd6ec']]], se: ['wetSplash','pafuBounce'], finish: '瓶が、いっぱい', color: '#a0c0ff', gravity: 240 }),
  expFeast: castleShow({ style: 'bloom', ring: ['heart','bubble'], ringColors: ['#c86bff','#60d0a0','#ffffff'], start: '宴の始まりよ', hit: [[['bubble'],['#60d0a0','#ffffff']], [['heart'],['#c86bff','#ffd6ec']]], se: ['wetSplash','royalBell'], finish: 'かんぱい♡', color: '#c86bff', gravity: 60 }),
  catMaids: castleShow({ style: 'relay', ring: ['paw','heart'], ringColors: ['#ffb3d9','#ffd36b','#ffffff'], start: 'ご奉仕するにゃ', hit: [[['paw'],['#ffb3d9','#ffffff']], [['heart'],['#ffd36b','#ffd6ec']]], se: ['pamperPat','coinTribute'], finish: 'お代は、あとで', color: '#ffb3d9' }),
  tinyPillow: castleShow({ style: 'waltz', ring: ['moon','heart'], ringColors: ['#ff9fd0','#b89bff','#ffffff'], start: 'ちっちゃくなぁれ', hit: [[['moon'],['#b89bff','#e6dcff']], [['heart'],['#ff9fd0','#ffd6ec']]], se: ['shrinkDown','pafuBounce'], finish: 'ちいさな抱き枕', color: '#ff9fd0', gravity: 20 }),
  tinyToy: castleShow({ style: 'spiral', ring: ['star','heart'], ringColors: ['#b89bff','#ff6f9f','#ffffff'], start: '没収します', hit: [[['star'],['#b89bff','#ffffff']], [['heart'],['#ff6f9f','#ffd6ec']]], se: ['shrinkDown','smugBuzz'], finish: 'おもちゃ、こわれちゃった？', color: '#b89bff' }),
  disciplineCopy: castleShow({ style: 'tether', ring: ['card','heart'], ringColors: ['#a0a0c0','#ff6f9f','#ffffff'], start: '服装違反です', hit: [[['card'],['#a0a0c0','#ffffff']], [['heart'],['#ff6f9f','#ffd6ec']]], se: ['smugBuzz','leashTug'], finish: '反省文は、体で', color: '#a0a0c0' }),
  dragonClaw: castleShow({ style: 'pincer', ring: ['star','heart'], ringColors: ['#ff9a60','#8020a0','#ffd36b'], start: '見つけた……狩りの時間', hit: [[['star'],['#ff9a60','#ffd36b']], [['heart'],['#8020a0','#ff9fd0']]], se: ['soleStep','smugBuzz'], finish: '獲物は、宝物庫へ', color: '#ff9a60' }),
  crestSeal: castleShow({ style: 'tether', ring: ['heart','star'], ringColors: ['#ff40a0','#8020a0','#ffd36b'], start: 'ひざまずきなさい', hit: [[['heart'],['#ff40a0','#ffd6ec']], [['star'],['#8020a0','#ffd36b']]], se: ['soleStep','domainSway'], finish: '刻印、完了', color: '#ff40a0' })
});

// サキュバス学園の組（2026-12-20。data/academyCombos.js・docs/academy/combos.md）：その子たちの形・色・音で。
//   ふたりはさみの、管をはさむ HUD の演出は、2026-12-21 に消した
Object.assign(COMBO_SHOWS, {
  // 実験台と診察台：左から胸・右からお尻（泡とハート）
  bustHipPress: castleShow({style: 'pincer',ring: ['heart','bubble'],ringColors: ['#ff9fd0','#a0e0d0','#ffffff'],start: '左から胸、右からお尻',hit: [[['bubble'],['#a0e0d0','#ffffff']],[['heart'],['#ff9fd0','#ffd6ec']]],se: ['pafuBounce','bodyUnder'],finish: '実験成功……♡',color: '#ff9fd0'}),
  // 太ももの関所：左右から閉じる帯
  thighGate: castleShow({style: 'pincer',ring: ['heartLine','heart'],ringColors: ['#c9a0ff','#ff9a60','#ffffff'],start: 'ここは、太ももの関所',hit: [[['heartLine'],['#c9a0ff','#ffffff']],[['heart'],['#ff9a60','#ffd6ec']]],se: ['bodyUnder','pafuBounce'],finish: '関所は、開きません♡',color: '#c9a0ff'}),
  // 応援と味見：キスマークと、舌の雫
  cheerTasting: castleShow({style: 'heartbeat',ring: ['lips','heart'],ringColors: ['#ff4f7a','#ffd040','#ffffff'],start: 'フレー、フレー♡',hit: [[['lips'],['#ff4f7a','#ffd6ec']],[['drop'],['#ffd6ec','#ffffff']]],se: ['heartPop','wetSplash'],finish: '負けるほうを、応援♡',color: '#ff4f7a'}),
  // おかえりなさいませの二人：リボンとハート
  cafeWelcome: castleShow({style: 'bloom',ring: ['ribbon','heart'],ringColors: ['#ffb3d9','#ffffff','#ff6fb5'],start: 'おかえりなさいませ♡',hit: [[['heart'],['#ff6fb5','#ffd6ec']],[['ribbon'],['#ffb3d9','#ffffff']]],se: ['pafuBounce','heartPop'],finish: 'おいしくなぁれ♡',color: '#ff6fb5'}),
  // 鍵と糸の宿題：鍵の音と、のびる糸
  lockString: castleShow({style: 'tether',ring: ['heartLine','star'],ringColors: ['#ff5f9f','#c0c0e0','#ffffff'],start: 'かちゃ。……宿題です',hit: [[['heartLine'],['#ff5f9f','#ffd6ec']],[['star'],['#c0c0e0','#ffffff']]],se: ['leashTug','smugBuzz'],finish: '鍵は、また明日♡',color: '#ff5f9f'}),
  // 舞台と最前列：星のライトと、ハート
  stageFront: castleShow({style: 'waltz',ring: ['star','heart'],ringColors: ['#ffd36b','#ff6fb5','#ffffff'],start: '最前列へ、どうぞ♡',hit: [[['star'],['#ffd36b','#fff0b0']],[['heart'],['#ff6fb5','#ffd6ec']]],se: ['domainSway','heartPop'],finish: 'アンコール♡',color: '#ffd36b'}),
  // 部活のはしご：星（でこぴん）と、水しぶき
  clubHopping: castleShow({style: 'relay',ring: ['star','drop'],ringColors: ['#ffb040','#80c8ff','#ffffff'],start: '一本目、いくよ',hit: [[['star'],['#ffb040','#fff0b0']],[['drop'],['#80c8ff','#ffffff']]],se: ['smugBuzz','wetSplash'],finish: 'はしご、完走！',color: '#ffb040',gravity: 220}),
  // 浜辺のつま先あそび：泡と、はずむハート
  beachJuggle: castleShow({style: 'rain',ring: ['bubble','heart'],ringColors: ['#80e0ff','#ffb040','#ffffff'],start: 'いくよー、ぽーん♡',hit: [[['bubble'],['#80e0ff','#ffffff']],[['heart'],['#ffb040','#ffd6ec']]],se: ['soleStep','pafuBounce'],finish: 'ないすー♡',color: '#80e0ff'}),
  // 谷間の調合実習：紫の泡と、採点の星
  potionCleavage: castleShow({style: 'spiral',ring: ['bubble','star'],ringColors: ['#b080ff','#60d0a0','#ffffff'],start: '材料は、あなた♡',hit: [[['bubble'],['#b080ff','#e0d0ff']],[['star'],['#60d0a0','#ffffff']]],se: ['pafuBounce','soleStep'],finish: '調合、完成♡',color: '#b080ff'}),
  // 静かなお社：月と、ゆっくりの鼓動
  quietBosom: castleShow({style: 'heartbeat',ring: ['moon','heart'],ringColors: ['#ffe0a0','#ff9fd0','#ffffff'],start: 'しー……おいで',hit: [[['heart'],['#ff9fd0','#ffd6ec']],[['moon'],['#ffe0a0','#ffffff']]],se: ['pamperPat','heartPop'],finish: '……静かに、濃く♡',color: '#ffe0a0'}),
  // お習字と飴玉：墨の点と、くちびる
  inkCandy: castleShow({style: 'spiral',ring: ['dot','lips'],ringColors: ['#503060','#ff9fd0','#ffffff'],start: '筆を入れますよ',hit: [[['dot'],['#503060','#c080d0']],[['lips'],['#ff9fd0','#ffd6ec']]],se: ['domainSway','heartPop'],finish: 'はらい……♡',color: '#c080d0'}),
  // 保健室の居残り：白いカーテンと、ハート
  infirmaryStay: castleShow({style: 'pincer',ring: ['heart','cross'],ringColors: ['#ffffff','#ff9fd0','#c9a0ff'],start: 'カーテン、閉めますね',hit: [[['heart'],['#ff9fd0','#ffd6ec']],[['heartLine'],['#c9a0ff','#ffffff']]],se: ['bodyUnder','pamperPat'],finish: '今日は、お泊まり♡',color: '#ff9fd0'}),
  // 文化祭のメイド喫茶：リボン・ハート・鍵の音
  maidFestival: castleShow({style: 'bloom',ring: ['ribbon','heart'],ringColors: ['#ffb3d9','#ff5f9f','#ffffff'],start: 'いらっしゃいませ♡',hit: [[['heart'],['#ff6fb5','#ffd6ec']],[['ribbon'],['#ffb3d9','#ffffff']],[['heartLine'],['#ff5f9f','#ffffff']]],se: ['pafuBounce','heartPop','leashTug'],finish: '閉店です♡ お帰りには、なれません',color: '#ff6fb5'}),
  // 体育祭の三人四脚：星・水しぶき・足あと
  sportsDay: castleShow({style: 'relay',ring: ['star','drop'],ringColors: ['#ffb040','#80c8ff','#ff9fd0'],start: '位置について！',hit: [[['star'],['#ffb040','#fff0b0']],[['drop'],['#80c8ff','#ffffff']],[['heart'],['#ff9fd0','#ffd6ec']]],se: ['smugBuzz','wetSplash','soleStep'],finish: 'ゴール！',color: '#ffb040',gravity: 220}),
  // 職員室の三者面談：採点の札と、くちびる
  facultyMeeting: castleShow({style: 'pincer',ring: ['card','lips'],ringColors: ['#c9a0ff','#ff9fd0','#ffffff'],start: '面談を始めます',hit: [[['heartLine'],['#c9a0ff','#ffffff']],[['heart'],['#ff9fd0','#ffd6ec']],[['lips'],['#ff4f7a','#ffd6ec']]],se: ['bodyUnder','pafuBounce','heartPop'],finish: '成績表：よく濃くなりました',color: '#c9a0ff'}),
  // 風紀と優等生の服装検査：違反の札と、星
  dressCheck: castleShow({style: 'pincer',ring: ['card','star'],ringColors: ['#a0a0c0','#60d0a0','#ffffff'],start: '服装検査です',hit: [[['card'],['#a0a0c0','#ffffff']],[['star'],['#60d0a0','#ffffff']]],se: ['smugBuzz','soleStep'],finish: '違反の数だけ、濃く',color: '#a0a0c0'}),
  // 先輩魔女の谷間の手ほどき：黒板の星と、紫の泡
  witchLesson: castleShow({style: 'pincer',ring: ['star','bubble'],ringColors: ['#ffffff','#b080ff','#8a2040'],start: 'では、実演します',hit: [[['star'],['#ffffff','#ffd36b']],[['bubble'],['#b080ff','#e0d0ff']]],se: ['pafuBounce','smugBuzz'],finish: '合格です♡',color: '#b080ff'}),
  // 図書室の補習：月と、失敗魔法の星
  libraryTutor: castleShow({style: 'waltz',ring: ['moon','star'],ringColors: ['#ffe0a0','#b080ff','#ffffff'],start: '……静かにね',hit: [[['moon'],['#ffe0a0','#ffffff']],[['star'],['#b080ff','#e0d0ff']]],se: ['heartPop','shrinkDown'],finish: '……鼓動、聴いてて',color: '#ffe0a0'}),
  // 保健室の教育実習：ハートと、実習の星
  nurseIntern: castleShow({style: 'relay',ring: ['heart','star'],ringColors: ['#ff9fd0','#ff6fb5','#ffffff'],start: '見本を見せるわね♡',hit: [[['heart'],['#ff9fd0','#ffd6ec']],[['star'],['#ffffff','#ff9fd0']]],se: ['bodyUnder','smugBuzz'],finish: '実習、合格♡',color: '#ff9fd0'}),
  // 放課後のアイドルユニット：星のライトと、握手のハート
  idolUnit: castleShow({style: 'waltz',ring: ['star','heart'],ringColors: ['#ffd36b','#ff5fd2','#80e0ff'],start: 'ふたりで握手会♡',hit: [[['star'],['#ffd36b','#fff0b0']],[['heart'],['#ff5fd2','#ffd6ec']]],se: ['heartPop','pamperPat'],finish: 'きみだけ、延長♡',color: '#ff5fd2'}),
  // 見回りの三人：違反の札・キスマーク・星
  patrolTrio: castleShow({style: 'spiral',ring: ['card','lips'],ringColors: ['#a0a0c0','#ff4f7a','#ffb040'],start: 'そこ、止まりなさい',hit: [[['card'],['#a0a0c0','#ffffff']],[['lips'],['#ff4f7a','#ffd6ec']],[['star'],['#ffb040','#fff0b0']]],se: ['smugBuzz','heartPop','soleStep'],finish: '印、つけおわりました',color: '#ff4f7a'}),
  // 生徒会の計量：金の星と、ハート
  councilWeigh: castleShow({style: 'heartbeat',ring: ['star','heart'],ringColors: ['#ffd36b','#ff9fd0','#ffffff'],start: '計量を始めます',hit: [[['heart'],['#ff9fd0','#ffd6ec']],[['star'],['#ffd36b','#fff0b0']]],se: ['pafuBounce','royalBell'],finish: '計量、完了♡',color: '#ffd36b'}),
  // 生徒会の監査：金の星・はんこの札・鼓動
  councilAudit: castleShow({style: 'pincer',ring: ['star','card'],ringColors: ['#ffd36b','#60d0a0','#ff9fd0'],start: '監査を行います',hit: [[['star'],['#ffd36b','#fff0b0']],[['card'],['#60d0a0','#ffffff']],[['heart'],['#ff9fd0','#ffd6ec']]],se: ['royalBell','soleStep','heartPop'],finish: '全額、没収ですわ',color: '#ffd36b'}),
});

// 相手のいなかった子の組（2026-12-31。data/townCombos.js）：その子たちの色・道具の音で
Object.assign(COMBO_SHOWS, {
  // かつぎこみ診療：聖騎士からナースへ、受け渡す。注射と、お大事にの手
  carriedIn: castleShow({ style: 'relay', ring: ['cross', 'heart'], ringColors: ['#ffd36b', '#ff5fc8', '#ffffff'], start: '急患です♡', hit: [[['cross'], ['#ffd36b', '#fff8e0']], [['heart'], ['#ff5fc8', '#ffe6f6']]], se: ['pamperPat', 'needlePrick'], finish: '入院、決定♡', color: '#ff5fc8', gravity: 40 }),
  // おあずけのお膳：札を貼る音と、湯のみ
  waitService: castleShow({ style: 'heartbeat', ring: ['card', 'bubble'], ringColors: ['#ffe08a', '#ff8fd8', '#9fd0ff'], start: 'お膳に、おあずけの札♡', hit: [[['card'], ['#ffe08a', '#ffffff']], [['bubble'], ['#9fd0ff', '#f0f8ff']]], se: ['talismanSlap', 'teacupClink'], finish: '「よし」は、まだ♡', color: '#ff8fd8', gravity: 20 }),
  // 浜辺の旗とり：両がわから引っぱりあう。ネイルと、金貨
  flagRace: castleShow({ style: 'pincer', ring: ['star', 'drop'], ringColors: ['#ffc23a', '#40c8e0', '#ffffff'], start: 'よーい……どん♡', hit: [[['star'], ['#ffc23a', '#fff4d0']], [['drop'], ['#40c8e0', '#ffffff']]], se: ['nailScratch', 'coinTribute'], finish: '引き分け～♡', color: '#ff6fa8', gravity: 180 }),
  // 見つめる懺悔室：ひとつずつ数える声と、鼓動
  confessGaze: castleShow({ style: 'waltz', ring: ['moon', 'heart'], ringColors: ['#d9b8ff', '#ff4fa3', '#ffffff'], start: '目を、そらさないで', hit: [[['moon'], ['#d9b8ff', '#fff6d6']], [['heart'], ['#ff4fa3', '#ffe3f2']]], se: ['coldTick', 'heartPop'], finish: 'ぜんぶ、聞こえました♡', color: '#ff8fc8', gravity: 10 })
});
// もと仲間の 4 人の組（2026-12-31。data/fourCombos.js）：その子たちの色・音で
Object.assign(COMBO_SHOWS, {
  // お世話の当番表：お茶の音と、ベル。交代で、ハートを渡していく
  careShift: castleShow({ style: 'relay', ring: ['heart', 'card'], ringColors: ['#ff8fbe', '#ffffff', '#c0c0d0'], start: '本日の当番は、ふたりです♡', hit: [[['heart'], ['#ff8fbe', '#ffe9f3']], [['card'], ['#ffffff', '#c0c0d0']]], se: ['teaPour', 'maidBell'], finish: '当番は、朝まで♡', color: '#ff8fbe', gravity: 30 }),
  // ふたりじめ：左右から、なでる手と、むくれたため息
  bothMine: castleShow({ style: 'pincer', ring: ['heart', 'ribbon'], ringColors: ['#ff8fbe', '#c86bff', '#ffffff'], start: 'わたしの、ご主人様です', hit: [[['heart'], ['#ff8fbe', '#ffe9f3']], [['ribbon'], ['#c86bff', '#e6c8ff']]], se: ['pamperPat', 'sulkySigh'], finish: 'ふたりで、ひとりじめ♡', color: '#ff8fbe' }),
  // 敏感投げキッス：指先の魔法の星と、唇
  tunedKiss: castleShow({ style: 'rain', ring: ['star', 'lips'], ringColors: ['#ffc85a', '#ff4f7a', '#ffffff'], start: '感度、あげといた♡', hit: [[['star'], ['#ffc85a', '#fff2cc']], [['lips'], ['#ff4f7a', '#ffd6ec']]], se: ['heartEyeSpell', 'kissLayer'], finish: '一発で、とろとろ♡', color: '#ffc85a' }),
  // 茶館の足つぼ：足音と、気の流れ
  footParlor: castleShow({ style: 'heartbeat', ring: ['star', 'bubble'], ringColors: ['#d06bff', '#9fd0ff', '#ffffff'], start: 'はい、足、出して〜', hit: [[['star'], ['#d06bff', '#f1e6ff']], [['bubble'], ['#9fd0ff', '#ffffff']]], se: ['soleStep', 'qiFlow'], finish: '立てる？ ……無理か笑', color: '#d06bff', gravity: 20 }),
  // 恋人は、どの子でしょう：狐の煙と、鈴。まわりを回る
  whichDarling: castleShow({ style: 'spiral', ring: ['paw', 'heart'], ringColors: ['#ff5f92', '#8fc8ff', '#ffffff'], start: '恋人は、ど〜れだ♡', hit: [[['paw'], ['#8fc8ff', '#ffffff']], [['heart'], ['#ff5f92', '#ffe6e2']]], se: ['foxPoof', 'heroBell'], finish: 'はずれ♡', color: '#ff5f92' }),
  // やきもち按摩：さする手と、むくれたため息
  jealousMassage: castleShow({ style: 'tether', ring: ['heart', 'dot'], ringColors: ['#d06bff', '#ff5f92', '#ffffff'], start: 'もむよ〜。……後ろ、こわいけど笑', hit: [[['dot'], ['#d06bff', '#f1e6ff']], [['heart'], ['#ff5f92', '#ffe6e2']]], se: ['stroke', 'sulkySigh'], finish: 'まんなかで、ふにゃふにゃ♡', color: '#d06bff' })
});
