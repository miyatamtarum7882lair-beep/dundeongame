// File: src/data/bgm/mansion.js
// ステージ 4：夢見の屋敷の曲（2026-12-28）。主題はト短調のメヌエット。部屋ごとに、だれかが違う楽器で同じ節を弾いている
export default {
  theme: {
    key: 'G',
    3: ['Gm | D7/F# | Gm | Eb | Cm | Gm/D | D7sus4 | D7', 'D5:3 Eb5 D5 Bb4 | A4:3 Bb4 C5:2 | Bb4:2 D5:2 G5:2 | G5:3 F5 Eb5:2 | Eb5:3 F5 G5:2 | D5:3 C5 Bb4:2 | A4:2 D5:2 G4:2 | A4:3 C5 F#4:2'],
    4: ['Gm | D7/F# | Gm/F | Ebmaj7 | Cm7 | Gm/D | Am7b5 | D7', 'D5:3 Eb5 D5:2 Bb4:2 | A4:3 Bb4 C5:4 | Bb4:2 D5:2 G5:3 F5 | G5:3 F5 Eb5:2 D5:2 | Eb5:3 F5 G5:2 Bb5:2 | D5:3 C5 Bb4:4 | C5:2 Eb5:2 G5:3 Eb5 | D5:4 C5:2 F#4:2']
  },
  main: 'hall',
  maps: {
    // 玄関と広間：変ロ長調のメヌエット。チェンバロと弦。「おかえりなさいませ」
    hall: {
      meter: 3, bpm: 92, lead: 'harpsi', lead2: 'violin', ctr: 'cello', pad: 'strings', comp: ['pizz', 'waltz'], bass: ['pizzB', 'swayF'], drums: 'minuet', fill: 'soft', room: 'hall', wet: 0.32, echo: 0.1,
      A: ['Bb | Eb/Bb | Bb | F7 | Gm | Cm7 | F7sus4 | F7', 'D5 F5 Bb5:2 F5:2 | G5:3 Bb5 Eb5:2 | F5 D5 Bb4 D5 F5:2 | Eb5:3 C5 A4:2 | D5 G5 Bb5:2 G5:2 | C6:3 Bb5 G5:2 | F5:2 Bb5:2 C6:2 | A5:4 F5:2'],
      B: ['Gm | D7 | Gm | Gm/F | Eb | Cm7 | D7 | F7', 'Bb5:3 A5 G5 D5 | C6:3 A5 F#5:2 | G5 A5 Bb5:2 D6:2 | D6:3 Bb5 G5:2 | Eb6:3 D6 Bb5:2 | G5:2 C6 Bb5 G5:2 | F#5:2 A5:2 C6:2 | C6:3 A5 Eb5:2'],
      form: 'A2 B2 T3 A3 B4 T3'
    },
    // 書斎：ハ短調。クラリネットとピアノの、低い声の話。時計だけが進む
    library: {
      bpm: 64, T: 'C', lead: 'clarinet', lead2: 'felt', ctr: 'cello', pad: 'strings', arp: ['felt', 'broken'], bass: ['arco', 'half'], drums: 'hush', fill: 'none', room: 'chamber', wet: 0.32, echo: 0.1, breath: 4,
      A: ['Cm9 | Abmaj7 | Fm7 | G7sus4 G7 | Cm9 | Ebmaj7 | Dm7b5 | G7b9', 'Eb5:3 D5 C5:2 G4:2 | C5:4 Eb5:3 D5 | C5:2 Ab4 C5 F5:4 | D5:4 B4:2 D5:2 | G5:3 F5 Eb5:2 D5:2 | Bb4:2 D5:2 G5:3 F5 | F5:3 D5 C5:2 Ab4:2 | B4:6 r:2'],
      B: ['Abmaj7 | Bb7 | Gm7 | Cm7 | Fm7 | Bb7sus4 | Ebmaj7 | G7', 'Eb5:3 F5 G5:2 C5:2 | F5:3 G5 Ab5:2 D5:2 | Bb5:3 Ab5 F5:2 D5:2 | G5:6 Eb5:2 | Ab5:3 G5 F5:2 Eb5:2 | F5:2 Eb5:2 Bb4:4 | G4:2 Bb4:2 D5:3 Eb5 | D5:4 F5:2 B4:2'],
      form: 'I1 A2 B2 T3 A3 B3'
    },
    // 礼拝堂：ニ短調。パイプオルガンと、ひとりの歌声。鐘。ゆるしを乞う
    chapel: {
      bpm: 60, T: 'D', lead: 'aria', lead2: 'violin', ctr: 'cello', pad: 'organ', arp: ['harp', 'eighths'], bass: ['pedal', 'long'], drums: 'chapel', fill: 'soft', room: 'cathedral', wet: 0.46, echo: 0.12, breath: 4,
      A: ['Dm | Bb | F/A | Gm6 | Dm/A | Bbmaj7 | Gm7 | A7sus4 A7', 'D5:4 F5:3 E5 | D5:6 C5:2 | C5:2 F5:2 A5:4 | G5:3 E5 D5:4 | F5:3 G5 A5:2 D5:2 | D6:3 C6 A5:2 F5:2 | Bb5:3 A5 G5:2 D5:2 | E5:4 C#5:4'],
      B: ['Bb | C | Am7 | Dm | Gm7 | C7sus4 | Fmaj7 | A7', 'F5:3 G5 F5:2 D5:2 | G5:3 A5 G5:2 E5:2 | C6:3 A5 G5:2 E5:2 | F5:4 D5:4 | Bb5:3 A5 G5:2 F5:2 | G5:4 F5:2 C5:2 | A5:3 G5 E5:2 C5:2 | C#5:4 E5:4'],
      form: 'I1 A1 B2 A3 T3 B4'
    },
    // 時計の間：イ短調。歯車とオルゴール。正確に、少しずつ、時間を取られていく
    clock: {
      bpm: 100, T: 'A', lead: 'pizz', lead2: 'celesta', oct2: 12, ctr: 'clarinet', pad: 'warm', arp: ['musicBox', 'broken'], bass: ['pizzB', 'pulse'], drums: 'clock', fill: 'block', room: 'chamber', wet: 0.28, echo: 0.2, mix: { lead: 1 },
      A: ['Am | E7/G# | Am/G | D7/F# | Fmaj7 | C/E | Dm6 | E7', 'A4 C5 E5 C5 A5:2 E5:2 | B4 D5 E5 D5 G#5:2 E5:2 | A4 C5 E5 A5 G5:2 E5:2 | A4 C5 D5 F#5 A5:4 | A5 G5 F5 E5 C5:2 A4:2 | G5 E5 C5 E5 G5:4 | F5 D5 B4 D5 A5:2 F5:2 | E5:2 G#5:2 B5:2 r:2'],
      B: ['Dm7 | G7 | Cmaj7 | Fmaj7 | Bm7b5 | E7b9 | Am | E7sus4 E7', 'D5 F5 A5 C6 A5:2 F5:2 | B5 G5 D5 F5 B4:4 | C5 E5 G5 B5 G5:2 E5:2 | A5 C6 A5 E5 F5:4 | B4 D5 F5 A5 F5:2 D5:2 | G#5:3 F5 E5:2 D5:2 | C5:2 E5:2 A5:4 | B5:2 A5:2 G#5:4'],
      form: 'I1 A2 B3 A3 T3 B4'
    },
    // 食堂：ヘ長調の、食事の四重奏。銀のさじが鳴る。食べられるのは、どちら
    dining: {
      meter: 3, bpm: 112, T: 'D', lead: 'violin', lead2: 'oboe', ctr: 'cello', pad: 'strings', comp: ['pizz', 'waltz'], bass: ['arco', 'waltz'], drums: 'dinner', fill: 'brush', room: 'hall', wet: 0.28, echo: 0.06, mix: { pad: -2 },
      A: ['F | C7/E | Dm | Bb | F/C | Gm7 | C7 | F', 'C5:2 F5 G5 A5:2 | Bb5:3 A5 G5:2 | A5:2 F5 E5 D5:2 | D5:2 F5:2 Bb5:2 | A5:3 Bb5 C6:2 | Bb5:2 G5:2 D5:2 | E5 G5 Bb5:2 G5:2 | F5:4 r:2'],
      B: ['Dm | A7/C# | Dm/C | G7/B | Bb | F/A | G7 | C7', 'F5:3 E5 D5:2 | G5:3 F5 E5:2 | A5:2 D6:2 C6:2 | B5:3 A5 G5:2 | Bb5:2 D6 C6 Bb5:2 | A5:3 G5 F5:2 | G5:2 B5 D6 F5:2 | E5:3 D5 C5:2'],
      form: 'A2 B3 A3 T3 B4 A4'
    },
    // 肖像の廊下：嬰ヘ短調。バイオリンとチェンバロ。絵の中の目が、ついてくる
    portrait: {
      meter: 3, bpm: 74, T: 'F#', lead: 'violin', lead2: 'glass', ctr: 'cello', pad: 'oo', arp: ['harpsi', 'broken'], bass: ['pizzB', 'long'], drums: 'dolls', fill: 'soft', room: 'hall', wet: 0.36, echo: 0.18,
      A: ['F#m | C#7/F | F#m/E | D#m7b5 | Dmaj7 | Bm6 | C#7sus4 | C#7', 'C#5:3 D5 C#5 A4 | G#4:3 A4 B4:2 | A4:2 C#5:2 F#5:2 | A5:3 F#5 D#5:2 | F#5:3 E5 C#5:2 | D5:2 B4:2 G#4:2 | F#4:2 C#5:2 B4:2 | F4:4 G#4:2'],
      B: ['D | A/C# | Bm7 | F#m | Dmaj7 | E7 | A | C#7', 'A5:3 F#5 D5:2 | E5:2 A5:2 C#6:2 | B5:3 A5 F#5:2 | C#5:2 F#5:2 A5:2 | F#5:2 A5 C#6 D6:2 | B5:3 G#5 E5:2 | A5:4 E5:2 | G#5:2 F5:2 C#5:2'],
      form: 'I1 A2 B3 A3 T3 B4'
    },
    // 大浴場：変イ長調。クラリネットとビブラフォン、湯気の向こうの笑い声
    bath: {
      bpm: 78, T: 'F', lead: 'clarinet', lead2: 'vibes', ctr: 'cello', pad: 'air', arp: ['harp', 'wave'], comp: ['epiano', 'charles'], bass: ['finger', 'lazy'], drums: 'bath', fill: 'brush', room: 'hall', wet: 0.38, echo: 0.2, mix: { arp: -2 },
      A: ['Abmaj7 | Dbm6/Ab | Abmaj7 | Eb7sus4 Eb7 | Fm9 | Bbm7 | Dbmaj7 Dbm6 | Ab/Eb Eb7', 'C5:3 Db5 C5:2 Eb5:2 | Bb4:3 Ab4 E5:4 | G5:3 F5 Eb5:2 C5:2 | Db5:4 G4:2 Bb4:2 | C5:2 F5 G5 Ab5:4 | F5:3 Db5 Bb4:4 | Ab4:2 C5:2 Bb4:2 E5:2 | Eb5:4 Db5:2 G4:2'],
      B: ['Dbmaj7 | Eb/Db | Cm7 | Fm7 | Bbm7 | Eb7 | Abmaj7 | Eb7sus4', 'F5:3 Eb5 C5:2 Ab4:2 | G5:3 F5 Eb5:2 Bb4:2 | Bb5:3 G5 Eb5:4 | Ab5:2 C6:2 Ab5:4 | Db6:3 Bb5 F5:2 Ab5:2 | G5:4 Db5:2 Bb4:2 | C5:2 Eb5:2 G5:4 | Ab5:4 Bb4:4'],
      form: 'I1 A2 B3 A3 T2 B4'
    },
    // 狐の社：イの都節。箏と尺八、鈴。化かされているのに、離れられない
    shrine: {
      bpm: 72, T: 'A', lead: 'koto', lead2: 'shaku', ctr: 'cello', pad: 'warm', arp: ['koto', 'koto'], arpOct: -12, bass: ['round', 'rest'], drums: 'shrine', fill: 'taiko', room: 'hall', wet: 0.36, echo: 0.2,
      A: ['Am | Fmaj7 | Am/E | E7sus4 | Dm6 | Am | Fmaj7 | E7sus4', 'E5:2 A5:2 B5 C6 B5:2 | A5:3 F5 E5:4 | C5:2 B4 C5 E5:4 | B4:3 C5 B4:2 A4:2 | F5:2 A5 B5 F5:4 | E5:3 C5 A4:4 | A4:2 C5:2 E5:2 F5:2 | E5:6 r:2'],
      B: ['Fmaj7 | G6 | Am | C | Dm7 | Am/C | Bm7b5 | E7sus4', 'C6:3 B5 A5:2 F5:2 | B5:3 A5 G5:2 E5:2 | A5:2 C6:2 E6:4 | E6:3 D6 C6:2 G5:2 | F5:2 A5:2 D6:3 C6 | C6:2 A5:2 E5:4 | F5:3 E5 D5:2 B4:2 | E5:4 B4:4'],
      form: 'I1 A2 B3 T3 A3 B4'
    },
    // 調合室：嬰ハ短調。マリンバと泡。へんな拍で、体がうずく
    lab: {
      bpm: 96, T: 'C#', lead: 'marimba', lead2: 'glass', ctr: 'clarinet', pad: 'air', arp: ['celesta', 'late'], arpOct: 12, comp: ['epiano', 'charles'], bass: ['finger', 'tango'], drums: 'lab', fill: 'block', room: 'chamber', wet: 0.3, echo: 0.24,
      A: ['C#m7 | A7 | C#m7 | Cmaj7#11 | F#m7 | G#7b9 | C#m7 A7 | G#7', 'G#4 C#5 E5 D#5 E5:2 B4:2 | G5 E5 C#5 E5 A4:4 | G#4 C#5 E5 G#5 F#5:2 E5:2 | F#5:3 E5 B4:4 | A5 F#5 C#5 F#5 E5:2 C#5:2 | C5:2 D#5 F#5 A5:4 | G#5:2 E5:2 G5:2 C#5:2 | F#5:2 D#5:2 C5:4'],
      B: ['F#m9 | B7 | Emaj7 | Amaj7 | D#m7b5 | G#7 | C#m9 | C#m9/B', 'A5:3 G#5 E5:2 C#5:2 | F#5:3 A5 D#5:4 | G#5:2 B5:2 D#6:3 B5 | C#6:3 B5 G#5:2 E5:2 | A5 F#5 D#5 F#5 C#6:4 | C6:3 D#6 G#5:4 | E5 G#5 B5 D#6 E6:4 | C#6:2 G#5:2 D#5:4'],
      form: 'I1 A2 B2 A3 T3 B4'
    },
    // 温室：ニのリディア。フルートとマリンバ、葉のしずく。むせかえる花の息
    greenhouse: {
      bpm: 88, T: 'B', lead: 'flute', lead2: 'oboe', ctr: 'cello', pad: 'air', arp: ['marimba', 'eighths'], comp: ['guitar', 'bossa'], bass: ['finger', 'pop'], drums: 'green', fill: 'hands', room: 'chamber', wet: 0.3, echo: 0.18, mix: { comp: -3 },
      A: ['Dmaj7 | E/D | Dmaj7 | E/D | Bm9 | C#m7 | Gmaj7#11 | A7sus4', 'A5:3 G#5 F#5:2 C#5:2 | B4:2 E5:2 G#5:4 | F#5:2 A5:2 C#6:3 B5 | G#5:3 F#5 E5:4 | D5:2 F#5:2 C#6:3 A5 | B5:3 G#5 E5:4 | F#5:3 G5 B5:2 C#6:2 | A5:4 D5:2 E5:2'],
      B: ['Gmaj7 | F#m7 | Em9 | A7 | Gmaj7 | Gm6 | F#m7 B7b9 | Em7 A7', 'B5:3 D6 B5:2 F#5:2 | A5:3 C#6 A5:2 E5:2 | G5:2 B5:2 F#5:4 | C#6:3 B5 A5:2 G5:2 | D6:3 B5 G5:4 | Bb5:3 A5 G5:2 E5:2 | C#6:2 A5:2 C6:2 A5:2 | B5:2 G5:2 E5:4'],
      form: 'I1 A2 B3 A3 T3 B4'
    },
    // 舞踏の間：変ホ長調の大ワルツ。手を取られて、目が回るまで
    ballroom: {
      meter: 3, bpm: 170, T: 'C', lead: 'violin', lead2: 'brass', ctr: 'cello', pad: 'strings', arp: ['harp', 'spark'], comp: ['spicc', 'waltz'], bass: ['arco', 'waltz'], drums: 'ball', timp: 'soft', fill: 'snare', room: 'hall', wet: 0.32, echo: 0.05,
      A: ['Eb | Eb/D | Cm | Gm | Ab | Eb/G | Fm7 | Bb7', 'Bb4:2 Eb5:2 G5:2 | G5:4 F5:2 | Eb5:2 G5:2 C6:2 | Bb5:4 G5:2 | C6:3 Bb5 Ab5:2 | Bb5:3 Ab5 G5:2 | Ab5:3 G5 F5:2 | F5:2 D5:2 Bb4:2'],
      B: ['Cm | G7/B | Cm/Bb | F7/A | Abm6 | Eb/G | F7 | Bb7', 'G5:3 F5 Eb5:2 | F5:3 Eb5 D5:2 | G5:2 C6:2 Eb6:2 | Eb6:3 C6 A5:2 | Eb6:3 Cb6 Ab5:2 | G5:2 Bb5:2 Eb6:2 | C6:3 A5 F5:2 | D6:2 Bb5:2 Ab5:2'],
      C: ['Ab | Bb7/Ab | Gm7 | Cm7 | Fm7 | Bb7 | Eb | Bb7', 'Eb6:3 Db6 C6:2 | D6:3 C6 Bb5:2 | Bb5:2 D6:2 F6:2 | Eb6:4 C6:2 | Ab5:2 C6:2 Eb6:2 | D6:3 Eb6 F6:2 | Eb6:4 Bb5:2 | Ab5:2 F5:2 D5:2'],
      form: 'I1 A2 B2 A3 C3 T3 A4 C4 B3'
    },
    // 音楽室：ハ短調。ピアノの弾き語りに、弦がからむ。聞きほれて、動けない
    music: {
      bpm: 92, T: 'C', lead: 'piano', lead2: 'violin', ctr: 'cello', pad: 'strings', arp: ['piano', 'wave'], arpOct: -12, bass: ['arco', 'half'], drums: 'recital', fill: 'soft', room: 'hall', wet: 0.32, echo: 0.08,
      A: ['Cm | Cm/Bb | Abmaj7 | Fm6 | G7 | Cm | Dm7b5 | G7b9', 'G5:3 Ab5 G5:2 C5:2 | G5:3 Ab5 G5:2 Eb5:2 | C6:3 Bb5 G5:2 Eb5:2 | D5:2 F5:2 Ab5:4 | G5:3 F5 D5:2 B4:2 | C5:2 Eb5:2 G5:4 | Ab5:3 F5 D5:2 C5:2 | B4:4 D5:2 F5:2'],
      B: ['Ebmaj7 | Bb/D | Cm7 | Gm7 | Abmaj7 | Eb/G | Fm7 | G7', 'Bb5:3 C6 Bb5:2 G5:2 | F5:2 Bb5:2 D6:3 C6 | Eb6:3 D6 C6:2 G5:2 | Bb5:4 D5:2 G5:2 | C6:3 Eb6 G5:4 | Bb5:2 G5:2 Eb5:4 | Ab5:2 G5 F5 C6:3 Ab5 | B5:2 G5:2 F5:2 D5:2'],
      form: 'I1 A2 B3 A3 T3 B4'
    },
    // おしおき部屋：ヘ短調のハバネラ。チェロとカスタネット。うなじに、ふっと息がかかる
    punish: {
      bpm: 84, T: 'F', lead: 'cello', oct: -12, lead2: 'violin', ctr: 'mute', pad: 'strings', comp: ['pizz', 'tango'], bass: ['pizzB', 'tango'], drums: 'habanera', fill: 'block', room: 'chamber', wet: 0.3, echo: 0.12, breath: 4,
      A: ['Fm | Fm | C7b9 | Fm | Bbm6 | Fm/C | G7b9 | C7', 'F5:3 E5 Eb5:2 D5 Db5 | C5:4 Ab4:2 F4:2 | Db5:3 C5 Bb4:2 G4:2 | Ab4:4 C5:4 | Db5:3 Eb5 F5:2 G5:2 | Ab5:3 G5 F5:2 C5:2 | B4:2 D5:2 F5:2 Ab5:2 | G5:4 E5:4'],
      B: ['Dbmaj7 | Eb7 | Abmaj7 | Fm7 | Bbm7 | C7b9 | Fm | C7', 'Ab5:3 F5 C5:2 F5:2 | Bb5:3 G5 Db5:4 | C6:3 Bb5 G5:2 Eb5:2 | Ab5:4 F5:2 C5:2 | Db6:3 C6 Bb5:2 F5:2 | G5:2 E5:2 Db5:2 C5:2 | F5:3 G5 Ab5:4 | G5:2 E5:2 C5:4'],
      form: 'I1 A2 B3 A3 T3 B4'
    },
    // 厨房：ハ長調の、どたばたした曲。クラリネットと木の実の音。つまみ食い
    kitchen: {
      bpm: 126, T: 'A', lead: 'clarinet', lead2: 'oboe', ctr: 'cello', pad: null, arp: ['glock', 'bells'], arpOct: 12, comp: ['pizz', 'march'], bass: ['pizzB', 'two'], drums: 'kitchen', fill: 'block', room: 'room', wet: 0.22, echo: 0.06, mix: { arp: -4 },
      A: ['C | A7 | Dm | G7 | C | C7 | F Fm | C G7', 'G4 C5 E5 C5 G5:2 E5:2 | C#5 E5 G5 E5 A5:4 | F5 D5 A4 D5 F5:2 A5:2 | G5 F5 D5 B4 G4:2 r:2 | E5 r G5 r C6:2 G5:2 | Bb5:3 G5 E5:4 | A5:2 C6:2 Ab5:2 F5:2 | G5:2 E5:2 D5 B4 G4:2'],
      B: ['Am | E7 | Am | D7 | F | C/E | D7 | G7', 'A5 G#5 A5 E5 C5:2 A4:2 | B4 D5 E5 G#5 B5:4 | C6 B5 A5 E5 A5:4 | F#5 A5 C6 A5 D5:4 | A5:3 G5 F5:2 C5:2 | G5:3 F5 E5:2 C5:2 | F#5 D5 F#5 A5 C6:2 A5:2 | B5:2 G5:2 D5:2 F5:2'],
      form: 'A2 B3 A3 T3 B4 A4'
    },
    // 洗濯場：ト長調の、はずむ 3 拍子。親指ピアノとしゃぼん玉
    laundry: {
      meter: 3, bpm: 120, T: 'E', lead: 'kalimba', lead2: 'flute', ctr: 'clarinet', pad: 'warm', arp: ['marimba', 'turn'], comp: ['guitar', 'sway'], bass: ['pizzB', 'half'], drums: 'laundry', fill: 'hands', room: 'room', wet: 0.26, echo: 0.16, mix: { comp: -3 },
      A: ['G | Em7 | Am7 | D7 | G/B | Cmaj7 | A7 | D7sus4', 'B4 D5 G5:2 D5:2 | E5 G5 B5:2 G5:2 | C6:2 A5 G5 E5:2 | F#5:2 A5:2 D5:2 | G5 B5 D6:2 B5:2 | C6:3 B5 G5:2 | C#6:2 A5 G5 E5:2 | G5:2 A5:2 D5:2'],
      B: ['Cmaj7 | G/B | Am7 | G | Em7 | A7 | Cm6 | D7', 'E5:3 G5 B5:2 | D5:3 G5 B5:2 | C5:3 E5 A5:2 | B4:4 D5:2 | G5:3 F#5 E5:2 | C#5:2 E5:2 G5:2 | Eb5:2 G5:2 A5:2 | A5:2 F#5:2 C5:2'],
      form: 'I1 A2 B3 A3 T3 B4 A4'
    },
    // 中庭：ロ短調。オーボエとハープ。月の下の、ふたりきり
    garden: {
      bpm: 78, T: 'B', lead: 'oboe', lead2: 'violin', ctr: 'cello', pad: 'strings', arp: ['harp', 'ripple'], bass: ['round', 'rest'], drums: 'green', fill: 'soft', room: 'open', wet: 0.32, echo: 0.16, mix: { arp: -2, drums: -3 },
      A: ['Bm7 | Em9 | A7 | Dmaj7 | Gmaj7 | C#m7b5 | F#7b9 | Bm7', 'F#5:3 E5 D5:2 B4:2 | G5:3 F#5 E5:4 | C#5:2 E5:2 A5:3 G5 | F#5:4 A4:4 | B4:2 D5:2 G5:3 F#5 | E5:3 D5 C#5:2 G4:2 | A#4:2 C#5:2 E5:2 G5:2 | F#5:6 r:2'],
      B: ['Gmaj7 | A7 | F#m7 | Bm7 | Em7 | A7sus4 | Dmaj7 | F#7', 'D6:3 B5 F#5:2 G5:2 | C#6:3 A5 E5:2 G5:2 | A5:3 C#6 E5:4 | D6:3 C#6 B5:2 F#5:2 | B5:3 A5 G5:2 E5:2 | A5:4 D5:2 E5:2 | F#5:3 E5 C#5:4 | A#4:4 C#5:2 E5:2'],
      form: 'I1 A2 B3 A3 T3 B4'
    }
  },
  // 主の間（狐の庭）：イ短調。大太鼓と箏、笛と弦
  boss: {
    bpm: 136, T: 'A', lead: 'flute', lead2: 'violin', ctr: 'cello', pad: 'trem', arp: ['koto', 'gallop'], bass: ['round', 'drive'], drums: 'taiko', fill: 'taiko', room: 'hall', wet: 0.28, echo: 0.08,
    A: ['Am | Fmaj7 | G | Am | Dm7 | Am/C | Bbmaj7 | E7sus4 E7', 'A4:2 C5:2 E5:3 F5 | A5:3 F5 E5:4 | B5:2 A5 G5 D5:4 | E5:3 D5 C5:2 A4:2 | F5:2 A5:2 D6:3 C6 | A5:2 E5:2 C6:4 | D6:3 Bb5 F5:4 | E5:4 G#5:2 B5:2'],
    B: ['F | G | Am | Em7 | F | G | Bm7b5 | E7b9', 'C6:3 D6 C6:2 A5:2 | D6:3 E6 D6:2 B5:2 | E6:3 D6 C6:2 A5:2 | B5:4 G5:4 | A5:2 C6:2 F6:4 | G6:3 F6 D6:2 B5:2 | F6:2 D6:2 A5:2 B5:2 | G#5:2 B5:2 E6:4'],
    form: 'A3 B3 T3 A4 B4 T4'
  }
};
