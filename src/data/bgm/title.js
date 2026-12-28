// File: src/data/bgm/title.js
// タイトルと拠点の曲（2026-12-28：作り直し）。書き方は data/bgmSongs.js の頭
//   ゲーム全体の「誘惑の主題」：5 → 6 → 5 → 3（ソ・ラ・ソ・ミ）と上がって落ちる、ため息の形。次の小節で 6 が半音さがる（甘くて、少し陰る）
//   ほかのステージの主題（theme）も、この形を、その調・その拍子で言いかえたもの
const DREAM = [
  'Dbmaj9 | Gbm6/Db | Dbmaj9 | Abm7 Db7b9 | Gbmaj7 | Gbm6 | Fm7 Bb7b9 | Ebm9 Ab7sus4',
  'Ab4:3 Bb4 Ab4:2 F4:2 | A4:3 Ab4 Gb4:2 Eb4:2 | F4:2 Ab4:2 Db5:3 Eb5 | Eb5:2 Cb5:2 D5:2 Cb5:2 | Db5:3 Eb5 F5:2 Bb4:2 | Eb5:3 Db5 A4:2 Gb4:2 | C5:2 Eb5:2 D5:2 Cb5:2 | Bb4:2 Gb4 F4 Eb4:4'
];

export default {
  theme: { key: 'Db', 4: DREAM },
  main: 'main',
  maps: {
    // 変ニ長調。フェルトをかけたピアノがひとり、そこへ弦・ハープ・声が寄ってくる。夢の入り口の、遠い鼓動
    main: {
      bpm: 66, lead: 'felt', lead2: 'violin', ctr: 'cello', pad: 'strings', arp: ['harp', 'ripple'], bass: ['round', 'long'], drums: 'dream', room: 'hall', wet: 0.42, echo: 0.2, breath: 4,
      A: DREAM,
      B: [
        'Bbm9 | Ebm9 | Ab7sus4 | Dbmaj7 | Gbmaj7 | Gbm6 | Dbmaj7/Ab | Ab7sus4 Ab7',
        'Db5:2 F5:2 Ab5:3 Gb5 | F5:2 Gb5 F5 Bb4:4 | Bb4:2 Db5:2 Gb5:3 F5 | F5:3 Eb5 C5:4 | Db5:2 Bb5:2 Ab5:2 Gb5:2 | A5:3 Gb5 Eb5:2 Db5:2 | Ab5:2 F5:2 C5:2 Db5:2 | Eb5:4 C5:4'
      ],
      form: 'I1 A1 B2 A3 B4'
    }
  }
};

export const base = {
  theme: { key: 'Db', 4: DREAM },
  main: 'camp',
  maps: {
    // 拠点（夢の入り口）：ヘ長調。ビブラフォンとエレピ、ガットギター。針の音のする、くつろいだ夜。B のあとに、誘惑の主題
    camp: {
      bpm: 74, T: 'F', lead: 'vibes', lead2: 'felt', ctr: 'clarinet', pad: 'warm', arp: ['guitar', 'late'], comp: ['epiano', 'lazy'], bass: ['finger', 'lazy'], drums: 'camp', fill: 'brush', room: 'room', wet: 0.26, echo: 0.14, swing: 0.1,
      A: [
        'Fmaj9 | Em7 A7b9 | Dm9 | Cm7 F7 | Bbmaj7 | Bbm6 | Am7 D7b9 | Gm7 C7sus4',
        'A4:2 C5 E5 G5:3 E5 | D5:2 B4:2 C#5:2 E5:2 | F5:3 E5 C5:2 A4:2 | Bb4:2 Eb5:2 C5:2 A4:2 | D5:3 F5 A5:2 F5:2 | G5:3 F5 Db5:4 | C5:2 E5:2 Eb5:2 C5:2 | D5:2 Bb4:2 G4:4'
      ],
      B: [
        'Bbmaj7 | Am7 | Gm9 | C7 | Fmaj7 | E7 | Am9 D7 | Gm7 C7',
        'D5:2 F5:2 C6:3 Bb5 | A5:3 G5 E5:2 C5:2 | D5:2 F5:2 A5:3 Bb5 | G5:4 E5:2 C5:2 | A4:2 C5:2 E5:3 F5 | E5:2 D5:2 B4:2 G#4:2 | C5:2 B4 C5 F#5:2 A5:2 | G5:3 F5 E5:2 Bb4:2'
      ],
      form: 'A2 B3 T3 A3 B4 T2'
    }
  }
};
