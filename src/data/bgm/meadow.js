// File: src/data/bgm/meadow.js
// ステージ 2：甘い香りの草原の曲（2026-12-28）。主題はト長調。明るくのどか。けれど 6 小節目で、ふっと甘く陰る
export default {
  theme: {
    key: 'G',
    4: ['Gmaj7 | Em7 | Cmaj7 | D7sus4 | Gmaj7 | Cm6 | G/D | D7', 'D5:3 E5 D5:2 B4:2 | G5:3 F#5 E5:4 | E5:3 F#5 G5:2 E5:2 | A5:4 D5:4 | B5:3 C6 B5:2 G5:2 | G5:3 Eb5 C5:4 | D5:2 G5:2 B5:3 A5 | A5:2 F#5:2 D5:4'],
    3: ['G | Em | C | D7 | G/B | Cm6 | G/D | D7', 'D5:3 E5 D5 B4 | G5:3 F#5 E5:2 | E5:3 F#5 G5 E5 | A5:4 D5:2 | B5:3 C6 B5 G5 | G5:3 Eb5 C5:2 | D5:2 G5 A5 B5:2 | A5:3 F#5 D5:2']
  },
  main: 'meadow',
  like: { windmill: 'meadow', ruins: 'forest' },   // 曲を借りる（2026-12-31）：風車の丘＝風の吹く草原の曲／苔むした遺跡＝オカリナの森の曲
  maps: {
    // 草原：フルートとギターのストローク。風が吹いて、だれかが手をふっている
    meadow: {
      bpm: 104, lead: 'flute', lead2: 'violin', ctr: 'cello', pad: 'strings', arp: ['harp', 'high'], comp: ['guitar', 'strum'], bass: ['round', 'bounce'], drums: 'meadow', fill: 'hands', room: 'open', wet: 0.24, echo: 0.14, mix: { arp: -5, pad: -2 },
      A: ['G | Cadd9 | G/B | Am7 D7 | Em7 | Cmaj7 | Am7 | D7sus4 D7', 'B4 D5 G5:2 A5 B5:3 | G5:2 E5 G5 D5:4 | B5:2 A5 G5 D5:2 G5:2 | E5:2 G5:2 F#5:2 A5:2 | B5:3 D6 B5:2 G5:2 | E5 G5 C6:3 B5 G5:2 | A5:3 G5 E5:2 C5:2 | D5:2 G5:2 F#5:4'],
      B: ['Em7 | Bm7 | Cmaj7 | G/B | Am7 | Bm7 Em7 | Am7 | D7', 'G5:2 B5:2 E6:3 D6 | B5:2 F#5:2 D5:4 | E5:2 G5:2 C6:3 B5 | D6:2 B5:2 G5:4 | C6:3 B5 A5:2 E5:2 | D5:2 F#5:2 G5:2 B5:2 | A5:2 C6:2 E6:3 C6 | A5:4 F#5:2 D5:2'],
      form: 'I1 A2 B3 T3 A3 B4'
    },
    // 森：イ短調の、ゆれる 3 拍子。オカリナと木の音。だれかの笑い声が、木の間を動く
    forest: {
      meter: 3, bpm: 96, T: 'C', lead: 'ocarina', lead2: 'clarinet', ctr: 'cello', pad: 'air', arp: ['harp', 'turn'], bass: ['pizzB', 'half'], drums: 'forest', fill: 'block', room: 'hall', wet: 0.34, echo: 0.22,
      A: ['Am | D/A | Am | G | Fmaj7 | C/E | Dm7 | E7', 'E5:2 A5 B5 C6:2 | A5:3 F#5 D5:2 | E5:2 C5 D5 E5:2 | D5:3 B4 G4:2 | A4:2 C5:2 E5:2 | G5:3 E5 C5:2 | D5:2 F5 E5 D5:2 | B4:2 D5:2 G#4:2'],
      B: ['F | G | Am | Am/G | F | Dm6 | E7sus4 | E7b9', 'C6:3 A5 F5:2 | B5:3 G5 D5:2 | C6:2 B5 A5 E5:2 | A5:4 E5:2 | F5:2 A5:2 C6:2 | B5:2 A5 F5 D5:2 | E5:2 A5:2 B5:2 | G#5:3 F5 E5:2'],
      form: 'I1 A2 B2 A3 T3 B4'
    },
    // 川べり：ニ長調。ギターの分散和音が、水のように流れつづける。クラリネットとバイオリン
    riverside: {
      bpm: 88, T: 'D', lead: 'clarinet', lead2: 'violin', ctr: 'cello', pad: 'strings', arp: ['guitar', 'wave'], bass: ['finger', 'half'], drums: 'river', fill: 'hands', room: 'open', wet: 0.28, echo: 0.16, mix: { arp: 1 },
      A: ['Dadd9 | Dmaj7/C# | Bm7 | Gmaj7 | D/F# | Em7 | A7sus4 | A7', 'F#5:3 E5 D5:2 A4:2 | C#5:2 D5 E5 F#5:4 | D5:2 F#5:2 B5:3 A5 | G5:3 F#5 D5:4 | A5:3 F#5 D5:2 E5:2 | G5:2 B5:2 D6:3 B5 | A5:3 G5 E5:2 D5:2 | C#5:4 E5:4'],
      B: ['Gmaj7 | A/G | F#m7 | Bm7 | Em7 | Gm6 | D/A | A7', 'B5:3 A5 F#5:2 D5:2 | C#6:3 B5 A5:2 E5:2 | A5:2 C#6:2 E6:3 C#6 | D6:3 C#6 B5:2 F#5:2 | E5:2 G5:2 B5:3 D6 | Bb5:3 G5 E5:2 D5:2 | F#5:2 A5:2 D6:4 | C#6:2 A5:2 G5:2 E5:2'],
      form: 'I1 A2 B3 A3 T3 B4'
    },
    // お花畑：変ロ長調のワルツ。オーボエとチェレスタ。香りに酔って、くるくる回る
    flowerField: {
      meter: 3, bpm: 132, T: 'Bb', lead: 'oboe', lead2: 'celesta', oct2: 12, ctr: 'cello', pad: 'strings', arp: ['harp', 'spark'], comp: ['pizz', 'waltz'], bass: ['pizzB', 'waltz'], drums: 'waltz', fill: 'soft', room: 'hall', wet: 0.28, echo: 0.12,
      A: ['Bb | Gm | Cm7 | F7 | Bbmaj7 | G7b9 | Cm7 | F7', 'F5:3 G5 F5 D5 | Bb5:4 G5:2 | G5:3 A5 G5 Eb5 | C6:4 A5:2 | A5:2 Bb5:2 D6:2 | Ab5:3 G5 F5:2 | Eb5:2 G5:2 Bb5:2 | A5:2 F5:2 C5:2'],
      B: ['Ebmaj7 | Ebm6 | Bb/D | Dbdim7 | Cm7 | F7b9 | Bb | F7sus4', 'D6:3 C6 Bb5:2 | C6:3 Bb5 Gb5:2 | F5:2 Bb5:2 D6:2 | E6:3 Db6 Bb5:2 | Eb6:2 C6:2 G5:2 | Gb5:3 A5 C6:2 | Bb5:6 | F5:2 C6:2 Eb5:2'],
      form: 'I1 A2 B2 A3 B3 T3 A4 B4'
    }
  },
  // 姫の舞踏会：ト短調の速いワルツ。振り回される
  boss: {
    meter: 3, bpm: 160, T: 'Bb', lead: 'violin', lead2: 'brass', ctr: 'cello', pad: 'trem', comp: ['spicc', 'waltz'], arp: ['harpsi', 'turn'], bass: ['arco', 'waltz'], drums: 'ball', timp: 'soft', fill: 'taiko', room: 'hall', wet: 0.28, echo: 0.06,
    A: ['Gm | Gm/F | Eb | D7 | Gm | Cm | A7b9 | D7', 'D5:2 G5 A5 Bb5 D6 | C6:3 Bb5 G5:2 | G5:2 Bb5:2 Eb6:2 | D6:3 C6 A5:2 | Bb5:2 G5 Bb5 D6:2 | Eb6:3 D6 C6:2 | C#6:2 Bb5:2 G5:2 | A5:4 F#5:2'],
    B: ['Bb | F | Cm | Gm | Eb | Bb/D | Cm6 | D7b9', 'D6:3 F6 D6 Bb5 | C6:3 A5 F5:2 | Eb6:3 D6 C6 G5 | D6:4 Bb5:2 | G6:3 F6 Eb6:2 | F6:2 D6:2 Bb5:2 | C6:2 Eb6 D6 C6 A5 | F#5:2 A5:2 Eb6:2'],
    form: 'A3 B3 A3 T3 B4 A4 T4'
  }
};
