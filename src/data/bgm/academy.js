// File: src/data/bgm/academy.js
// サキュバス学園の曲（2026-12-28）。主題はヘ長調。放課後のチャイムの節が、どこかの教室からいつも聞こえる
export default {
  theme: {
    key: 'F',
    4: ['Fmaj7 | Bbmaj7 | Gm7 | C7sus4 | Fmaj7 | Bbm6 | F/C Dm7 | Gm7 C7', 'C5:3 D5 C5:2 A4:2 | F5:3 E5 D5:4 | D5:3 E5 F5:2 G5:2 | G5:4 C5:4 | A5:3 Bb5 A5:2 F5:2 | G5:3 F5 Db5:4 | C5:2 F5:2 A5:2 F5:2 | D5:2 Bb4:2 G4:2 E5:2'],
    3: ['F | Bb | Gm7 | C7 | F/A | Bbm6 | F/C | C7', 'C5:3 D5 C5 A4 | F5:3 E5 D5:2 | D5:3 E5 F5 G5 | G5:4 E5:2 | A5:3 Bb5 A5 F5 | G5:3 F5 Db5:2 | C5:2 F5 G5 A5:2 | G5:3 E5 C5:2']
  },
  main: 'classWing',
  maps: {
    // 教室棟：チャイムの節をオルゴールで。エレピとゆるい太鼓。居残りの放課後
    classWing: {
      bpm: 94, swing: 0.1, lead: 'musicBox', lead2: 'clarinet', ctr: 'cello', pad: 'warm', arp: ['guitar', 'late'], comp: ['epiano', 'push'], bass: ['finger', 'pop'], drums: 'school', fill: 'brush', room: 'room', wet: 0.28, echo: 0.18, mix: { arp: -3 },
      A: ['Fmaj7 | Am7 | Bbmaj7 | C7 | Dm7 | Am7 | Bbmaj7 | C7sus4', 'A5:2 F5:2 G5:2 C5:2 | C5:2 G5:2 A5:2 E5:2 | F5:2 D5 F5 A5:3 Bb5 | G5:3 E5 C5:4 | A5:2 F5:2 D5:2 F5:2 | G5:2 E5:2 C5:2 E5:2 | D5:3 F5 A5:2 Bb5:2 | C6:4 G5:4'],
      B: ['Gm7 | C7 | Am7 | Dm7 | Gm7 | Bbm6 | Fmaj7 | C7sus4 C7', 'Bb5:3 A5 G5:2 D5:2 | Bb5:2 G5:2 E5:4 | C6:3 A5 G5:2 E5:2 | A5:4 F5:4 | D5:2 F5:2 Bb5:3 D6 | Db6:3 Bb5 G5:4 | A5:2 C6:2 E5:4 | F5:4 E5:4'],
      form: 'I1 A2 B3 T3 A3 B4'
    },
    // 保健室・理科室：ニ長調。脈をはかる音とエレピ。「じっとしててね」
    clinicLab: {
      bpm: 76, T: 'D', lead: 'epiano', lead2: 'flute', ctr: 'cello', pad: 'air', arp: ['celesta', 'drops'], arpOct: 12, bass: ['sub', 'half'], drums: 'ward', fill: 'none', room: 'chamber', wet: 0.34, echo: 0.24, breath: 4,
      A: ['Dmaj7 | Bbmaj7 | Dmaj7 | Bbmaj7 | Gmaj7 | Gm6 | F#m7 B7b9 | Em7 A7sus4', 'F#5:3 E5 C#5:2 A4:2 | D5:3 F5 A5:4 | A5:3 F#5 C#5:4 | F5:2 A5:2 D6:4 | B5:3 A5 F#5:2 D5:2 | Bb5:3 G5 E5:4 | A5:2 E5:2 D#5:2 F#5:2 | G5:2 B4:2 D5:2 E5:2'],
      B: ['Em9 | A7 | F#m7 | Bm7 | Em7 | Gm6 | Dmaj7 | A7sus4', 'G5:2 F#5 G5 B5:3 D6 | C#6:3 B5 G5:4 | A5:2 C#6:2 E6:4 | D6:3 B5 F#5:4 | B5:3 G5 E5:2 D5:2 | E5:2 G5:2 Bb5:4 | A5:4 C#5:2 F#5:2 | E5:4 D5:4'],
      form: 'I1 A2 B2 A3 T2 B3'
    },
    // 体育館と校庭：イ長調の応援歌。ホルンと小太鼓。走らされて、息があがる
    gymField: {
      bpm: 132, T: 'A', lead: 'brass', lead2: 'clarinet', ctr: 'cello', pad: 'strings', comp: ['piano', 'eight'], bass: ['finger', 'eight'], drums: 'pep', fill: 'snare', room: 'open', wet: 0.24, echo: 0.06, mix: { comp: -4, pad: -2 },
      A: ['A | F#m | D | E | A/C# | D | Bm7 | E7', 'E5 E5 A5:2 C#6:2 A5:2 | C#6:3 B5 A5:2 F#5:2 | F#5 F#5 A5:2 D6:2 A5:2 | B5:3 A5 G#5:2 E5:2 | E5 A5 C#6:2 E6:2 C#6:2 | D6:3 C#6 A5:2 F#5:2 | F#5:2 B5:2 D6:3 B5 | G#5:2 B5:2 E5:4'],
      B: ['D | E | C#m7 | F#m | D | Dm6 | A/E | E7', 'A5:3 B5 A5:2 F#5:2 | B5:3 C#6 B5:2 G#5:2 | B5:2 G#5 B5 E6:4 | C#6:4 A5:2 F#5:2 | D6:3 C#6 D6:2 F#5:2 | D6:3 B5 F5:4 | E5:2 A5:2 C#6:4 | B5:3 G#5 E5:4'],
      form: 'A2 B3 A3 T3 B4 A4'
    },
    // プールと浜辺：ニ長調のボサノバ。口笛のような笛とマリンバ。オイル、塗ってくれる
    poolBeach: {
      bpm: 112, T: 'D', lead: 'ocarina', lead2: 'marimba', ctr: 'flute', pad: 'warm', comp: ['guitar', 'bossa'], bass: ['finger', 'bossa'], drums: 'bossa', fill: 'hands', room: 'open', wet: 0.24, echo: 0.14, keepGroove: true, mix: { comp: 1 },
      A: ['Dmaj7 | B7b9 | Em7 | A7 | Dmaj7 | D7 | Gmaj7 Gm6 | F#m7 A7', 'A5:3 F#5 r C#5 E5 F#5 | A5:3 F#5 D#5:4 | G5:3 E5 r B4 D5 E5 | G5:3 E5 C#5:4 | F#5:3 A5 r F#5 A5 B5 | C6:3 A5 F#5:4 | B5:2 D6:2 Bb5:2 G5:2 | A5:2 E5:2 C#5:4'],
      B: ['Gmaj7 | A7 | F#m7 | Bm7 | Em7 | A7 | Dmaj7 | A7sus4', 'D6:2 B5 D6 F#5:4 | C#6:2 A5 C#6 E5:4 | C#6:3 A5 E5:2 A5:2 | B5:3 A5 F#5:4 | G5 A5 B5:2 D6:3 B5 | C#6:2 G5:2 E5:4 | F#5:3 E5 A4:4 | D5:2 E5:2 G5:4'],
      form: 'A2 B3 A3 T3 B4 A4'
    },
    // 学食：ハ長調のラグタイム。ピアノとクラリネット。「あーん、して？」
    canteen: {
      bpm: 120, swing: 0.16, T: 'C', lead: 'piano', lead2: 'clarinet', ctr: 'cello', pad: null, comp: ['pizz', 'march'], bass: ['upright', 'two'], drums: 'rag', fill: 'block', room: 'room', wet: 0.2, echo: 0.05, keepGroove: true,
      A: ['C | C/E | F | F#dim7 | C/G | A7 | D7 | G7', 'E5 G5 r E5 G5 C6 G5:2 | E5 C5 r E5 G5:4 | A5 F5 r A5 C6:2 A5:2 | A5 C6 r A5 Eb5:4 | G5 E5 r G5 C6 E6 C6:2 | C#6 A5 r G5 E5:4 | F#5 A5 r C6 A5 F#5 D5:2 | G5:2 F5 D5 B4:4'],
      B: ['F | C/E | D7 | G7 | E7 | Am | D7 | G7sus4 G7', 'A5:3 C6 A5:2 F5:2 | G5:3 C6 G5:2 E5:2 | F#5:3 A5 C6:2 A5:2 | B5:4 G5:2 D5:2 | B5:3 G#5 E5:2 D5:2 | C5 E5 A5:2 C6:4 | A5 F#5 D5 F#5 A5 C6 A5:2 | C6:4 B5:2 G5:2'],
      form: 'A2 B3 A3 T3 B4 A4'
    },
    // 図書室と音楽室：変ホ長調の 3 拍子。チェロとピアノ。となりの席に、だれかが座る
    bookMusic: {
      meter: 3, bpm: 84, T: 'Eb', lead: 'cello', oct: -12, lead2: 'flute', ctr: 'clarinet', pad: 'strings', arp: ['piano', 'turn'], bass: ['round', 'long'], drums: 'reading', fill: 'brush', room: 'hall', wet: 0.32, echo: 0.1,
      A: ['Eb | Bb/D | Cm | Gm | Ab | Eb/G | Fm7 | Bb7', 'G5:3 F5 Eb5:2 | F5:3 D5 Bb4:2 | Eb5:2 G5:2 C6:2 | Bb5:4 G5:2 | Ab5:3 Bb5 C6:2 | Bb5:2 G5:2 Eb5:2 | C5:2 F5:2 Ab5:2 | F5:4 D5:2'],
      B: ['Cm | G/B | Bb | F/A | Abmaj7 | Abm6 | Eb/Bb | Bb7', 'C6:3 D6 Eb6:2 | D6:3 B5 G5:2 | D6:3 C6 Bb5:2 | C6:3 A5 F5:2 | Eb5:2 Ab5:2 C6:2 | Cb6:3 Ab5 F5:2 | G5:2 Bb5:2 Eb5:2 | F5:3 Ab5 D5:2'],
      form: 'I1 A2 B3 A3 T3 B4'
    },
    // 寮と裏の社：変ロ短調の夜。グラスハーモニカとギター、虫の声。消灯のあとの、ひそひそ声
    dormShrine: {
      bpm: 68, T: 'Db', lead: 'glass', lead2: 'musicBox', ctr: 'cello', pad: 'oo', arp: ['guitar', 'eighths'], bass: ['round', 'long'], drums: 'curfew', fill: 'none', room: 'open', wet: 0.36, echo: 0.22, breath: 4,
      A: ['Bbm9 | Gbmaj7 | Ebm7 | F7sus4 F7 | Bbm9 | Dbmaj7 | Gbmaj7 | F7b9', 'F5:3 Gb5 F5:2 Db5:2 | Bb4:2 Db5:2 F5:4 | Gb5:3 F5 Eb5:2 Bb4:2 | C5:4 A4:4 | Db5:2 F5:2 Ab5:3 Bb5 | Ab5:3 F5 C5:4 | Db5:2 F5:2 Bb5:3 Ab5 | Gb5:3 Eb5 C5:4'],
      B: ['Ebm7 | Ab7 | Dbmaj7 | Gbmaj7 | Cm7b5 | F7 | Bbm | Bbm/Ab', 'Bb5:3 Ab5 Gb5:2 Eb5:2 | C6:3 Bb5 Gb5:4 | F5:2 Ab5:2 C6:4 | Bb5:3 F5 Db5:4 | Eb5:2 Gb5:2 Bb5:2 Gb5:2 | A4:2 C5:2 Eb5:4 | Db5:3 C5 Bb4:4 | F5:4 Db5:4'],
      form: 'I1 A1 B2 T3 A3 B3'
    }
  },
  // 生徒会室：ト短調。バイオリンとチェンバロの早弾き。気位の高い、生徒会長
  boss: {
    bpm: 140, T: 'Bb', lead: 'violin', lead2: 'oboe', ctr: 'cello', pad: 'strings', arp: ['harpsi', 'gallop'], bass: ['arco', 'drive'], drums: 'council', timp: 'soft', fill: 'snare', room: 'hall', wet: 0.26, echo: 0.05,
    A: ['Gm | D/F# | Gm/F | C/E | Eb | Bb/D | Cm7 | D7', 'G5:2 D5 G5 Bb5:2 A5 G5 | A5:3 F#5 D5:4 | Bb5:2 G5 Bb5 D6:3 C6 | C6:2 G5:2 E5:4 | Bb5:2 Eb6:2 G6:3 F6 | F6:2 D6:2 Bb5:4 | Eb6:3 D6 C6:2 G5:2 | A5:2 C6:2 F#5:4'],
    B: ['Eb | F | D7/F# | Gm | Cm7 | F7 | Bb | D7', 'G6:3 F6 Eb6:2 Bb5:2 | A5:2 C6:2 F6:4 | F#6:3 D6 C6:2 A5:2 | D6:3 C6 Bb5:2 G5:2 | Eb6:2 C6:2 G5:2 Bb5:2 | Eb6:3 C6 A5:4 | Bb5:2 D6:2 F6:4 | F#5:2 A5:2 C6:2 D6:2'],
    form: 'A3 B3 T3 A4 B4 T4'
  }
};
