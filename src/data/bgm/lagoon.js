// File: src/data/bgm/lagoon.js
// 花ひらく水の都の曲（2026-12-30）。主題はニ長調の舟歌：ソ–ラ–ソ–ミが、水面で明るくほどける。灯籠と、岸の笑い声
export default {
  theme: {
    key: 'D',
    4: ['Dmaj7 | Bm7 | Gmaj7 | A7sus4 | Dmaj7 | F#m7 | Em7 | A7sus4', 'A5:3 B5 A5:2 F#5:2 | D5:2 F#5:2 B5:4 | B5:3 C#6 B5:2 G5:2 | E5:6 r:2 | F#5:2 A5:2 D6:3 C#6 | C#6:3 A5 F#5:4 | G5:2 B5:2 E5:2 G5:2 | A5:4 D5:4'],
    3: ['Dmaj7 | Bm7 | Gmaj7 | A7sus4 | Dmaj7 | F#m7 | Em7 | A7sus4', 'A5:3 B5 A5 F#5 | D5:2 F#5:2 B5:2 | B5:3 C#6 B5 G5 | E5:4 r:2 | F#5:2 A5:2 D6:2 | C#6:3 A5 F#5:2 | G5:2 B5:2 E5:2 | A5:3 G5 D5:2']
  },
  main: 'lilyGarden',
  maps: {
    // 睡蓮の庭：ニ長調。グラスハーモニカとオーボエ。葉の上の、しずくの音
    lilyGarden: {
      bpm: 68, T: 'D', lead: 'glass', lead2: 'oboe', ctr: 'cello', pad: 'strings', arp: ['harp', 'wave'], bass: ['round', 'long'], drums: 'lilies', fill: 'soft', room: 'open', wet: 0.36, echo: 0.2,
      A: ['Dmaj7 | Gmaj7 | Dmaj7 | Gmaj7 | Bm7 | F#m7 | Em7 | A7sus4', 'A5:3 F#5 E5:2 D5:2 | B4:2 D5:2 G5:4 | F#5:3 G5 A5:2 C#6:2 | B5:6 A5:2 | D6:3 C#6 B5:2 F#5:2 | A5:3 B5 C#6:4 | B5:2 G5:2 E5:4 | D5:2 E5:2 A4:4'],
      B: ['Em7 | A7 | Dmaj7 | Bm7 | Gmaj7 | Gm6 | Dmaj7 | A7sus4', 'G5:3 A5 B5:2 E6:2 | C#6:3 B5 A5:2 E5:2 | F#5:2 A5:2 D6:3 C#6 | B5:6 F#5:2 | D6:3 B5 G5:2 A5:2 | Bb5:3 A5 G5:4 | F#5:4 A5:4 | G5:2 E5:2 D5:4'],
      form: 'I1 A2 B2 T3 A3 B4'
    },
    // 浮かぶ市：ト長調。オカリナとアコーディオン。舟から舟へ、声をかけあう朝市の足どり
    floatMarket: {
      bpm: 96, T: 'G', lead: 'ocarina', lead2: 'accordion', ctr: 'clarinet', pad: 'warm', comp: ['guitar', 'strum'], bass: ['pizzB', 'two'], drums: 'market', fill: 'hands', room: 'open', wet: 0.26, echo: 0.12,
      A: ['G | Em7 | Cmaj7 | D | G | Em7 | Am7 | D7sus4', 'D5:2 G5 A5 B5:2 D6:2 | B5:3 A5 G5:2 E5:2 | E5:2 G5:2 C6:3 B5 | A5:6 F#5:2 | B5:2 D6:2 G6:3 F#6 | E6:3 D6 B5:4 | C6:2 B5 A5 G5:2 E5:2 | A5:4 D5:4'],
      B: ['Cmaj7 | D/C | Bm7 | Em7 | Am7 | D7 | G | D7', 'G5:3 E5 G5:2 C6:2 | A5:3 F#5 A5:2 D6:2 | B5:3 A5 F#5:4 | G5:2 B5:2 E6:4 | E6:3 D6 C6:2 A5:2 | C6:3 A5 F#5:4 | G5:2 B5:2 D6:4 | A5:3 B5 A5:2 F#5:2'],
      form: 'I1 A2 B3 A3 T3 B4'
    },
    // 運河の家並み：ヘ長調の 3 拍子の舟歌。窓ごとの、レースの向こうの灯り。櫂が、ゆっくり水をかく
    canalRow: {
      meter: 3, bpm: 88, T: 'F', lead: 'clarinet', lead2: 'violin', ctr: 'cello', pad: 'strings', arp: ['guitar', 'lilt'], bass: ['arco', 'half'], drums: 'gondola', fill: 'soft', room: 'open', wet: 0.32, echo: 0.16,
      A: ['F | Dm7 | Bbmaj7 | C7sus4 | F | Am7 | Gm7 | C7', 'C6:3 D6 C6 A5 | F5:3 A5 D6:2 | D6:3 C6 Bb5 F5 | G5:4 F5:2 | A5:2 C6:2 F6:2 | E6:3 D6 C6 A5 | Bb5:2 D6:2 G5:2 | Bb5:2 G5:2 E5:2'],
      B: ['Dm7 | Gm7 | C7 | Fmaj7 | Bbmaj7 | Em7b5 | A7 | C7sus4', 'A5:3 G5 F5 D5 | Bb5:3 A5 G5 D5 | E6:3 D6 C6 Bb5 | A5:4 C6:2 | F6:3 D6 Bb5 A5 | D6:3 Bb5 G5 E5 | C#6:2 E6:2 G5:2 | F5:3 G5 C5:2'],
      form: 'I1 A2 B3 A3 T3 B4'
    },
    // 噴水の宮：ホ長調。チェレスタとフルート。噴水のしぶきのように、ハープがくり返し落ちてくる
    fountainCourt: {
      bpm: 76, T: 'E', lead: 'celesta', lead2: 'flute', ctr: 'cello', pad: 'strings', arp: ['harp', 'fall'], bass: ['pizzB', 'half'], drums: 'court', fill: 'soft', room: 'hall', wet: 0.32, echo: 0.14,
      A: ['E | C#m7 | Amaj7 | B7sus4 | E | G#m7 | F#m7 | B7sus4', 'B5:3 C#6 B5:2 G#5:2 | E5:2 G#5:2 C#6:4 | C#6:3 B5 A5:2 E5:2 | F#5:6 B4:2 | G#5:2 B5:2 E6:3 D#6 | D#6:3 B5 F#5:4 | A5:2 C#6:2 E6:2 C#6:2 | B5:3 A5 F#5:4'],
      B: ['Amaj7 | B | G#m7 | C#m7 | F#m7 | Am6 | E | B7sus4', 'E6:3 C#6 A5:2 G#5:2 | D#6:3 B5 F#5:4 | B5:2 D#6:2 F#6:3 D#6 | E6:6 C#6:2 | A5:3 G#5 F#5:2 C#6:2 | C6:3 A5 E5:4 | G#5:2 B5:2 E6:4 | F#5:4 B4:4'],
      form: 'I1 A2 B3 T3 A3 B4'
    },
    // 硝子の温室：嬰ヘ短調。オーボエとグラスハーモニカ。甘い湿り気。カリンバが、葉からこぼれる
    glassHouse: {
      bpm: 64, T: 'A', lead: 'oboe', lead2: 'glass', ctr: 'cello', pad: 'air', arp: ['kalimba', 'drops'], bass: ['round', 'rest'], drums: 'glasshouse', fill: 'soft', room: 'hall', wet: 0.38, echo: 0.22,
      A: ['F#m7 | Dmaj7 | Bm7 | C#7sus4 | F#m7 | E | Dmaj7 | C#7sus4', 'C#5:2 F#5:2 A5:4 | C#6:3 A5 F#5:4 | D5:2 F#5:2 B5:3 A5 | G#5:6 F#5:2 | A5:3 B5 C#6:2 E6:2 | B5:3 G#5 E5:4 | F#5:2 A5:2 D6:3 C#6 | B5:2 G#5:2 C#5:4'],
      B: ['Amaj7 | E/G# | F#m7 | C#m7 | Dmaj7 | A | Bm7 | C#7b9', 'E6:3 D6 C#6:2 A5:2 | B5:3 C#6 B5:2 G#5:2 | A5:3 G#5 F#5:4 | E5:2 G#5:2 B5:4 | D6:3 C#6 A5:2 F#5:2 | C#6:4 E5:4 | D5:2 F#5:2 A5:2 B5:2 | G#5:4 F5:4'],
      form: 'I1 A2 B2 A3 T3 B3'
    },
    // 舟の宿：変ホ長調の 3 拍子の子守唄。フェルトのピアノとハミング。舟が、ゆっくりゆれる
    boatInn: {
      meter: 3, bpm: 66, T: 'Eb', lead: 'felt', lead2: 'hum', ctr: 'cello', pad: 'warm', arp: ['musicBox', 'sparse'], bass: ['round', 'long'], drums: 'cabin', fill: 'soft', room: 'room', wet: 0.32, echo: 0.16, breath: 8,
      A: ['Eb | Cm7 | Abmaj7 | Bb7sus4 | Eb | Gm7 | Fm7 | Bb7sus4', 'Bb5:3 C6 Bb5 G5 | Eb5:2 G5:2 C6:2 | C6:3 Bb5 Ab5 Eb5 | F5:4 r:2 | G5:2 Bb5:2 Eb6:2 | D6:3 Bb5 G5:2 | Ab5:2 C6:2 F5:2 | Ab5:2 F5:2 Bb4:2'],
      B: ['Abmaj7 | Bb | Gm7 | Cm7 | Fm7 | Abm6 | Eb | Bb7sus4', 'Eb6:3 C6 Ab5 G5 | D6:3 Bb5 F5:2 | Bb5:2 D6:2 F6:2 | Eb6:4 C6:2 | C6:3 Ab5 F5 G5 | B5:3 Ab5 Eb5:2 | G5:2 Bb5:2 Eb5:2 | F5:4 Bb4:2'],
      form: 'I1 A2 B2 T3 A3 B3'
    }
  },
  // 月の水殿：ロ短調。バイオリンと歌声。満月の下、水ぜんぶが花になる
  boss: {
    bpm: 128, T: 'D', lead: 'violin', lead2: 'aria', ctr: 'cello', pad: 'trem', arp: ['harp', 'gallop'], bass: ['arco', 'drive'], drums: 'moonrise', fill: 'taiko', room: 'hall', wet: 0.3, echo: 0.1,
    A: ['Bm | G | Em7 | F#7sus4 | Bm | D | Em7 | F#7', 'F#5:3 G5 F#5:2 D5:2 | B5:3 A5 G5:4 | E5:2 G5:2 B5:2 D6:2 | C#6:6 B5:2 | D6:3 C#6 B5:2 F#5:2 | A5:3 B5 A5:2 F#5:2 | G5:3 F#5 E5:2 B5:2 | A#5:4 C#6:4'],
    B: ['G | A | F#m7 | Bm7 | Em7 | A7 | Dmaj7 | F#7', 'D6:3 E6 D6:2 B5:2 | C#6:3 D6 C#6:2 A5:2 | A5:3 C#6 E6:4 | D6:3 B5 F#5:4 | G5:2 B5:2 E6:3 D6 | C#6:3 A5 E5:4 | F#5:2 A5:2 D6:2 F#6:2 | E6:2 C#6:2 A#5:4'],
    form: 'A3 B3 T3 A4 B4 T4'
  }
};
