// File: src/data/bgm/east.js
// 東洋の町の曲（2026-12-28）。主題はイの都節。湯けむりと提灯、だれかの三味線
export default {
  theme: {
    key: 'A',
    4: ['Am | Fmaj7 | Dm7 | E7sus4 | Am | Bbmaj7 | Dm7 | E7sus4', 'E5:3 F5 E5:2 C5:2 | A5:3 F5 E5:4 | D5:2 F5:2 A5:3 C6 | B5:3 A5 E5:4 | C6:3 B5 A5:2 E5:2 | F5:3 A5 D5:4 | A5:2 F5:2 D5:2 C5:2 | B4:2 D5:2 E5:4'],
    3: ['Am | F | Dm | E7sus4 | Am | Bbmaj7 | Dm7 | E7sus4', 'E5:3 F5 E5 C5 | A5:3 F5 C5:2 | D5:2 F5:2 A5:2 | B5:3 A5 E5:2 | C6:3 B5 A5 E5 | F5:3 A5 D5:2 | A5:2 F5:2 C5:2 | B4:2 D5:2 E5:2']
  },
  main: 'onsen',
  like: { bamboo: 'inn', festival: 'sakura' },   // 曲を借りるマップ（2026-12-31。core/bgm/arrange.js）
  maps: {
    // 温泉街：箏と尺八。桶の音、湯の音。つい、長湯
    onsen: {
      bpm: 80, lead: 'koto', lead2: 'shaku', ctr: 'cello', pad: 'warm', arp: ['harp', 'koto'], bass: ['round', 'half'], drums: 'onsen', fill: 'taiko', room: 'open', wet: 0.34, echo: 0.2,
      A: ['Am | Dm7 | Fmaj7 | E7sus4 | Am | Gm7 | Fmaj7 | E7sus4', 'A4:2 E5:3 F5 E5:2 | D5:2 F5:2 A5:4 | C6:3 A5 F5:2 E5:2 | E5:3 D5 B4:4 | C5:2 E5:2 A5:3 B5 | Bb5:3 A5 G5:2 D5:2 | A5:2 F5 E5 C5:4 | B4:3 D5 E5:4'],
      B: ['Dm | C | Bbmaj7 | Am | Dm7 | Gm7 | Am | E7sus4', 'A5:3 Bb5 A5:2 F5:2 | G5:3 A5 G5:2 E5:2 | F5:3 G5 A5:2 D5:2 | E5:6 C5:2 | D6:3 C6 A5:2 F5:2 | D6:2 Bb5:2 G5:4 | A5:2 C6:2 E5:4 | D5:2 E5:2 B4:4'],
      form: 'I1 A2 B3 T3 A3 B4'
    },
    // 宿：ニ短調。三味線の爪びき。障子のむこうに、影
    inn: {
      bpm: 72, T: 'D', lead: 'shamisen', lead2: 'shaku', ctr: 'cello', pad: 'oo', arp: ['koto', 'sparse'], bass: ['round', 'rest'], drums: 'inn', fill: 'none', room: 'room', wet: 0.32, echo: 0.18, breath: 4,
      A: ['Dm7 | Bbmaj7 | Gm7 | A7sus4 | Dm7 | C | Bbmaj7 | A7sus4', 'D5 r F5 E5 D5:2 A4:2 | Bb4 r D5:2 F5:4 | G5 r F5 D5 Bb4:4 | A4:3 Bb4 A4:4 | A5:2 G5 F5 D5:2 F5:2 | E5:3 D5 C5:4 | D5 r F5:2 A5:4 | G5:2 E5:2 A4:4'],
      B: ['Gm7 | C7 | Fmaj7 | Bbmaj7 | Em7b5 | A7b9 | Dm | A7sus4', 'Bb5:2 A5 G5 F5:2 D5:2 | E5:2 G5:2 Bb5:4 | A5:3 G5 E5:2 C5:2 | D5:2 F5:2 A5:4 | G5:2 E5:2 D5:2 Bb4:2 | C#5:2 E5:2 G5:3 E5 | F5:4 D5:4 | E5:4 A4:4'],
      form: 'I1 A2 B2 T3 A3 B3'
    },
    // 薬種の路地：ホの、あやしい調べ。尺八と木魚、薬びんの澄んだ音
    apothecary: {
      bpm: 66, T: 'E', lead: 'shaku', lead2: 'glass', ctr: 'cello', pad: 'air', arp: ['koto', 'late'], arpOct: -12, bass: ['round', 'long'], drums: 'herbs', fill: 'taiko', room: 'cave', wet: 0.36, echo: 0.24,
      A: ['Em | Fmaj7#11 | Em | Am6 | Fmaj7#11 | Dm7 | Bm7b5 | E7sus4', 'B4:4 E5:3 F5 | E5:6 C5:2 | B4:2 E5 G5 B5:4 | A5:3 F#5 E5:4 | A5:2 B5:2 E5:4 | F5:3 E5 D5:2 A4:2 | D5:2 F5:2 A5:3 F5 | E5:4 B4:4'],
      B: ['Cmaj7 | Bm7 | Am7 | G6 | Fmaj7 | Em7 | Dm7 | E7b9', 'B5:3 C6 B5:2 G5:2 | A5:3 B5 A5:2 F#5:2 | G5:3 A5 G5:2 E5:2 | D5:6 E5:2 | C6:3 A5 E5:4 | B5:3 G5 D5:4 | A5:2 F5:2 C5:2 D5:2 | G#4:4 B4:4'],
      form: 'I1 A2 B2 A3 T3 B3'
    },
    // 桜並木：ト長調の 3 拍子。笛と箏。花びらの下で、手まねき
    sakura: {
      meter: 3, bpm: 90, T: 'E', lead: 'flute', lead2: 'koto', ctr: 'cello', pad: 'strings', arp: ['koto', 'lilt'], bass: ['round', 'waltz'], drums: 'petals', fill: 'taiko', room: 'open', wet: 0.32, echo: 0.18,
      A: ['G | Em | Cmaj7 | D | G/B | Am7 | Em7 | D7sus4', 'D5:3 E5 G5:2 | B5:3 A5 G5:2 | E5:3 G5 B4:2 | D5:4 A4:2 | B4:2 D5:2 G5:2 | A5:3 G5 E5:2 | G5:2 B5:2 D6:2 | A5:4 D5:2'],
      B: ['Cmaj7 | D/C | Bm7 | Em7 | Am7 | D7 | G | Cm6', 'E6:3 D6 B5:2 | D6:3 A5 F#5:2 | B5:3 A5 F#5:2 | G5:2 B5:2 E5:2 | C6:3 B5 A5:2 | F#5:2 A5:2 C6:2 | B5:4 G5:2 | A5:3 G5 Eb5:2'],
      form: 'I1 A2 B3 A3 T3 B4'
    },
    // 湖畔：ロ短調。胡弓のようなバイオリン。夕日が、水にとける
    lakeside: {
      bpm: 72, T: 'B', lead: 'violin', lead2: 'koto', ctr: 'cello', pad: 'strings', arp: ['harp', 'wave'], bass: ['arco', 'half'], drums: 'lake', fill: 'soft', room: 'open', wet: 0.36, echo: 0.18, mix: { arp: -1 },
      A: ['Bm7 | Gmaj7 | Em7 | F#7sus4 | Bm7 | D | C#m7b5 | F#7', 'F#5:3 G5 F#5:2 D5:2 | B5:3 A5 F#5:4 | G5:3 F#5 E5:2 B4:2 | C#5:6 E5:2 | D5:2 F#5:2 B5:3 C#6 | D6:3 A5 F#5:4 | E5:2 G5:2 B5:2 G5:2 | F#5:4 C#5:4'],
      B: ['Gmaj7 | A | F#m7 | Bm7 | Em7 | A7 | Dmaj7 | F#7', 'D6:3 B5 G5:2 F#5:2 | C#6:3 A5 E5:4 | E6:3 C#6 A5:4 | D6:3 C#6 B5:4 | G5:2 B5:2 D6:2 B5:2 | C#6:3 B5 G5:2 E5:2 | F#5:3 A5 C#6:4 | A#5:4 C#5:4'],
      form: 'I1 A2 B3 A3 T3 B4'
    }
  },
  // 楼閣の庭：ニ短調。大太鼓と箏の早弾き
  boss: {
    bpm: 134, T: 'D', lead: 'flute', lead2: 'shamisen', ctr: 'cello', pad: 'trem', arp: ['koto', 'gallop'], bass: ['round', 'drive'], drums: 'taiko', fill: 'taiko', room: 'hall', wet: 0.28, echo: 0.08,
    A: ['Dm | C | Bbmaj7 | A7sus4 | Dm | F | Gm7 | A7sus4', 'A5:2 D5 E5 F5:2 A5:2 | G5:3 E5 C5:4 | D5:2 F5:2 A5:3 Bb5 | A5:4 E5:4 | D6:3 C6 A5:2 F5:2 | C6:3 A5 F5:2 C5:2 | D5:2 G5:2 Bb5:3 A5 | G5:2 E5:2 D5:4'],
    B: ['Bb | C | Dm | Am7 | Bb | C | Dm | A7', 'D6:3 F6 D6:2 Bb5:2 | E6:3 G6 E6:2 C6:2 | F6:3 E6 D6:2 A5:2 | C6:4 E5:2 G5:2 | F5:2 Bb5:2 D6:4 | G5:2 C6:2 E6:4 | F6:2 E6 D6 A5:4 | G5:2 E5:2 C#5:4'],
    form: 'A3 B3 T3 A4 B4 T4'
  }
};
