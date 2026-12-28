// File: src/data/bgm/brothel.js
// ステージ 5：淫魔城の曲（2026-12-28）。主題はニ短調。上の階へ行くほど、重く、甘く、逃げ場がなくなる
export default {
  theme: {
    key: 'D',
    3: ['Dm | Gm6 | A7 | Dm | Bb | Gm | Em7b5 | A7', 'A4:3 Bb4 A4 F4 | E5:3 D5 Bb4:2 | C#5:3 D5 E5:2 | F5:4 D5:2 | D5:3 F5 Bb5:2 | G5:3 F5 D5:2 | Bb4:2 D5:2 G5:2 | E5:3 D5 C#5:2'],
    4: ['Dm9 | Bbmaj7 | Gm7 | A7b9 | Dm9 | Fmaj7 | Gm6 | A7sus4 A7', 'A4:3 Bb4 A4:2 F4:2 | D5:3 C5 A4:4 | Bb4:3 C5 D5:2 G4:2 | C#5:3 D5 E5:4 | A5:3 Bb5 A5:2 F5:2 | E5:3 D5 C5:2 A4:2 | D5:2 E5:2 G5:3 E5 | E5:4 C#5:4']
  },
  main: 'gate',
  maps: {
    // 城門前の庭：3 拍子。バイオリンとハープ、遠い鐘。門は、内がわからひらく
    gate: {
      meter: 3, bpm: 66, lead: 'violin', lead2: 'aria', ctr: 'cello', pad: 'strings', arp: ['harp', 'eighths'], bass: ['arco', 'long'], drums: 'castle', fill: 'soft', room: 'hall', wet: 0.4, echo: 0.14, breath: 4,
      A: ['Dm | Dm/C | Bb | F/A | Gm | Dm/F | Em7b5 | A7', 'D5:2 F5:2 A5:2 | A5:3 G5 F5:2 | F5:2 D5:2 Bb4:2 | C5:3 D5 F5:2 | G5:3 A5 Bb5:2 | A5:3 F5 D5:2 | E5:3 F5 G5:2 | E5:4 C#5:2'],
      B: ['F | C | Gm7 | Dm | Bb | F/A | Gm6 | A7b9', 'A5:3 Bb5 C6:2 | G5:4 E5:2 | Bb5:3 A5 G5:2 | F5:2 A5:2 D6:2 | D6:3 C6 Bb5:2 | C6:3 A5 F5:2 | E5:2 G5:2 Bb5:2 | A5:2 G5 E5 C#5:2'],
      form: 'I1 A2 B2 T3 A3 B4'
    },
    // 使用人の区画：ト短調の、きびきびした行進。オーボエとチェンバロ。お仕事の時間です
    servants: {
      bpm: 104, T: 'G', lead: 'oboe', lead2: 'harpsi', ctr: 'cello', pad: 'strings', comp: ['pizz', 'march'], bass: ['pizzB', 'oct'], drums: 'maids', fill: 'snare', room: 'chamber', wet: 0.28, echo: 0.08, mix: { pad: -2 },
      A: ['Gm | D7/F# | Gm/F | C7/E | Eb | Bb/D | Cm6 | D7', 'D5 D5 G5:2 Bb5:2 G5:2 | A5 F#5 D5:2 C5:4 | Bb4 D5 G5:2 D6:3 Bb5 | C6:3 Bb5 G5:2 E5:2 | G5 G5 Bb5:2 Eb6:2 Bb5:2 | F5:3 D5 Bb4:4 | C5:2 Eb5:2 G5:2 A5:2 | F#5:4 D5:4'],
      B: ['Eb | F | Bb | Gm | Cm | F7 | Bbmaj7 Ebmaj7 | Am7b5 D7', 'Bb5:3 G5 Eb5:2 G5:2 | C6:3 A5 F5:2 A5:2 | D6:3 C6 Bb5:4 | D6:2 Bb5:2 G5:4 | Eb6:3 D6 C6:2 G5:2 | A5:2 C6:2 Eb6:4 | D6:2 A5:2 G5:2 Bb5:2 | C6:2 G5:2 F#5:4'],
      form: 'A2 B3 A3 T3 B4 A4'
    },
    // 魔法の教室：ロ短調。チェレスタとフルート。星がまわり、文字がうかぶ
    academy: {
      bpm: 86, T: 'B', lead: 'celesta', lead2: 'flute', ctr: 'cello', pad: 'air', arp: ['harp', 'up'], bass: ['round', 'rest'], drums: 'magic', fill: 'soft', room: 'cathedral', wet: 0.36, echo: 0.26, mix: { arp: -2 },
      A: ['Bm | Gm | Bm | Fmaj7 | Em7 | F#7 | Gmaj7 | F#7sus4 F#7', 'F#5:2 B5:2 D6:3 C#6 | D6:2 Bb5:2 G5:4 | F#5:2 B5:2 F#6:3 E6 | E6:2 C6:2 A5:4 | G5:2 B5:2 E6:3 D6 | C#6:3 A#5 F#5:4 | B5:2 D6:2 F#6:2 D6:2 | C#6:4 A#5:4'],
      B: ['D | A/C# | Bm7 | F#m7 | G | D/F# | Em7 | F#7b9', 'A5:3 B5 A5:2 F#5:2 | E5:2 A5:2 C#6:4 | D6:3 C#6 B5:2 A5:2 | C#6:3 A5 E5:4 | B5:3 C#6 D6:2 G5:2 | A5:2 F#5:2 D6:4 | E6:3 D6 B5:2 G5:2 | C#6:2 E6:2 G5:2 A#5:2'],
      form: 'I1 A2 B2 A3 T3 B4'
    },
    // 大広間：ホルンとオルガン、ティンパニ。大階段の上から、見おろされる
    greatHall: {
      bpm: 72, lead: 'brass', lead2: 'violin', ctr: 'cello', pad: 'organ', arp: ['harp', 'ripple'], bass: ['pedal', 'half'], drums: 'majesty', timp: 'soft', fill: 'toms', room: 'cathedral', wet: 0.4, echo: 0.08, mix: { arp: -3 },
      A: ['Dm | Bb | F | C | Gm | Dm/A | Bb C | Dm', 'D5:3 E5 F5:2 D5:2 | F5:4 Bb4:4 | A4:2 C5:2 F5:3 G5 | E5:4 C5:4 | G5:3 A5 Bb5:2 G5:2 | A5:3 F5 D5:4 | F5:2 D5:2 E5:2 G5:2 | F5:3 E5 D5:4'],
      B: ['Bbmaj7 | C7 | Am7 | Dm7 | Gm7 | C7sus4 | Fmaj7 | A7', 'D6:3 C6 A5:2 F5:2 | Bb5:3 A5 G5:2 E5:2 | C6:3 A5 E5:2 G5:2 | A5:4 F5:2 D5:2 | Bb5:2 D6:2 F6:3 D6 | C6:4 G5:2 F5:2 | A5:2 C6:2 E6:3 C6 | C#6:4 A5:2 E5:2'],
      form: 'I1 A2 B3 T3 A3 B4'
    },
    // 飾りの間：嬰ヘ短調の 3 拍子。グラスハーモニカ。飾られているのは、こちら
    gallery: {
      meter: 3, bpm: 80, T: 'F#', lead: 'glass', lead2: 'violin', ctr: 'cello', pad: 'oo', arp: ['celesta', 'turn'], bass: ['pizzB', 'swayF'], drums: 'gallery', fill: 'soft', room: 'hall', wet: 0.38, echo: 0.24,
      A: ['F#m9 | Dmaj7 | Bm7 | C#7b9 | F#m9 | Amaj7 | G#m7b5 | C#7', 'C#5:2 F#5 G#5 A5:2 | F#5:3 A5 C#5:2 | D5:2 F#5:2 B5:2 | B5:3 G#5 F5:2 | A5:3 G#5 E5:2 | E5:2 A5:2 C#6:2 | D6:3 B5 F#5:2 | G#5:2 F5:2 C#5:2'],
      B: ['Dmaj7 | Dm6 | A/C# | Cdim7 | Bm7 | E7 | Amaj7 | C#7', 'C#6:3 A5 F#5:2 | B5:3 A5 F5:2 | E5:2 A5:2 C#6:2 | Eb6:3 C6 A5:2 | D6:3 B5 F#5:2 | E5:2 G#5:2 B5:2 | G#5:3 A5 C#6:2 | B5:3 G#5 F5:2'],
      form: 'I1 A2 B3 A3 T3 B4'
    },
    // 搾乳室：変ニ長調の子守唄。オルゴールとハミング。あまやかされて、力が抜ける
    milkery: {
      meter: 3, bpm: 68, T: 'Bb', lead: 'musicBox', lead2: 'hum', ctr: 'cello', pad: 'warm', arp: ['harp', 'broken'], bass: ['round', 'waltz'], drums: 'milk', fill: 'none', room: 'chamber', wet: 0.36, echo: 0.2, breath: 4,
      A: ['Db | Gbm6/Db | Db | Ab7 | Bbm7 | Ebm7 | Ab7sus4 | Db', 'Ab5:3 Bb5 Ab5 F5 | A5:3 Gb5 Eb5:2 | F5:2 Ab5:2 Db6:2 | C6:3 Bb5 Gb5:2 | Ab5:2 F5 Db5 F5:2 | Gb5:3 F5 Eb5:2 | Eb5:2 Ab5:2 Gb5:2 | F5:4 r:2'],
      B: ['Gbmaj7 | Gbm6 | Fm7 | Bb7b9 | Ebm7 | Ab7 | Db | Ab7', 'Db6:3 Bb5 F5:2 | Db6:3 A5 Gb5:2 | C6:3 Ab5 Eb5:2 | Cb6:3 Ab5 D5:2 | Gb5:2 Bb5:2 Db6:2 | C6:3 Eb6 Gb5:2 | F5:2 Ab5:2 Db5:2 | Eb5:4 C5:2'],
      form: 'I1 A1 B2 A3 T2 B3'
    },
    // 見晴らしの回廊：ホ短調。フルートとハープ、風。遠くに、帰れない町のあかり
    overlook: {
      bpm: 70, T: 'E', lead: 'flute', lead2: 'violin', ctr: 'cello', pad: 'strings', arp: ['harp', 'climb'], bass: ['arco', 'half'], drums: 'wind', fill: 'toms', room: 'hall', wet: 0.4, echo: 0.22,
      A: ['Em9 | Cmaj7 | G/B | Am9 | Em9 | D | Cmaj7 | B7sus4 B7', 'B5:3 A5 G5:2 F#5:2 | E5:6 G5:2 | D5:2 G5:2 B5:3 C6 | B5:3 A5 E5:4 | G5:2 B5:2 E6:3 D6 | D6:3 A5 F#5:4 | G5:3 B5 E5:4 | F#5:4 D#5:4'],
      B: ['C | D | Em | Bm7 | C | D | Gmaj7 | F#m7b5 B7', 'E6:3 D6 C6:2 G5:2 | D6:3 B5 A5:2 F#5:2 | B5:4 G5:2 E5:2 | D5:2 F#5:2 A5:3 B5 | C6:3 B5 G5:2 E5:2 | A5:2 D6:2 F#6:4 | D6:3 B5 G5:4 | C6:2 A5:2 F#5:2 D#5:2'],
      form: 'I1 A2 B3 T3 A3 B4'
    },
    // 赤い廊下：ハ短調。弱音器のトランペットと、忍び足の低音。扉のすきまから、ため息
    corridor: {
      bpm: 78, T: 'C', lead: 'mute', lead2: 'violin', ctr: 'cello', pad: 'warm', arp: ['harp', 'sparse'], comp: ['epiano', 'tango'], bass: ['upright', 'tango'], drums: 'corridor', fill: 'brush', room: 'hall', wet: 0.34, echo: 0.18, breath: 2,
      A: ['Cm6 | Fm7 | Bb7 | Ebmaj7 | Abmaj7 | Dm7b5 | G7b9 | Cm6', 'G4:2 C5 D5 Eb5:3 D5 | C5:3 Ab4 F5:4 | D5:2 F5 G5 Ab5:3 G5 | G5:3 F5 D5:2 Bb4:2 | C5:2 Eb5 G5 C6:3 Bb5 | Ab5:3 F5 D5:4 | F5:3 D5 B4:2 Ab4:2 | G4:4 r C5 Eb5 G5'],
      B: ['Fm6 | Cm/Eb | D7b9 | G7 | Fm6 | Cm/Eb | Ab7 | G7', 'D5:2 F5:2 Ab5:3 G5 | G5:3 Eb5 C5:4 | F#5:2 A5:2 C6:2 Eb6:2 | D6:3 B5 G5:2 F5:2 | Ab5:3 G5 F5:2 D5:2 | Eb5:2 G5:2 C6:4 | Gb5:3 Eb5 C5:2 Eb5:2 | D5:4 B4:4'],
      form: 'I1 A2 B3 A3 T3 B4'
    },
    // 鏡の間：イ短調。節が、半拍おくれて自分を追いかける（こだま）。どれが、ほんとうの自分
    mirrorHall: {
      bpm: 80, T: 'A', lead: 'celesta', lead2: 'glass', ctr: 'cello', pad: 'oo', arp: ['harp', 'late'], bass: ['round', 'pulse'], drums: 'mirror', fill: 'soft', room: 'hall', wet: 0.36, echo: 0.46, echoAt: 8, mix: { arp: -2 },
      A: ['Am | Am | Dm | Dm | E7 | E7 | Am | E7sus4', 'A4:2 C5:2 E5:2 A5:2 | E5:2 C6:2 A5:4 | F5:2 A5:2 D6:2 A5:2 | F5:2 D5:2 A4:4 | E5:2 G#5:2 B5:2 D6:2 | B5:2 G#5:2 E5:4 | C6:2 A5:2 E5:2 C5:2 | B4:4 E5:4'],
      B: ['Fmaj7 | C/E | Dm7 | Am/C | Bm7b5 | E7b9 | Am | E7', 'C6:3 A5 E5:2 F5:2 | G5:3 E5 C5:4 | A5:3 F5 C5:2 D5:2 | E5:3 C5 A4:4 | D5:2 F5:2 A5:2 B5:2 | G#5:3 B5 F5:2 D5:2 | C5:2 E5:2 A5:4 | G#5:2 E5:2 B4:4'],
      form: 'I1 A2 B2 A3 T3 B4'
    }
  },
  // 玉座：ニ短調。聖歌隊とオルガンの低音、走る弦。城のあるじ
  boss: {
    bpm: 144, lead: 'violin', lead2: 'brass', ctr: 'cello', pad: 'choir', arp: ['spicc', 'gallop'], bass: ['arco', 'drive'], drums: 'throne', timp: 'war', fill: 'taiko', room: 'cathedral', wet: 0.26, echo: 0.05, mix: { pad: 2 },
    A: ['Dm | Dm/F | Gm | A7 | Bb | F/A | Gm6 | A7', 'D5:2 F5:2 A5:2 D6:2 | D6:3 C6 A5:2 F5:2 | Bb5:3 A5 G5:2 D5:2 | E5:2 G5:2 C#6:4 | D6:3 F6 D6:2 Bb5:2 | C6:3 A5 F5:4 | E6:3 D6 Bb5:2 G5:2 | A5:4 C#6:2 E6:2'],
    B: ['Dm | C | Bb | A | Gm | Dm/F | Em7b5 | A7b9', 'F6:3 E6 D6:4 | E6:3 D6 C6:4 | D6:3 C6 Bb5:2 F5:2 | C#6:4 E5:2 A5:2 | Bb5:2 D6:2 G6:3 F6 | F6:2 D6:2 A5:4 | G5:2 Bb5:2 E6:3 D6 | C#6:2 E6:2 Bb5:2 G5:2'],
    form: 'A3 B3 T3 A4 B4 T4'
  }
};
