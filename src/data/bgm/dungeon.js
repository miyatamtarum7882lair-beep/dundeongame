// File: src/data/bgm/dungeon.js
// ステージ 1：桃色の地下迷宮の曲（2026-12-28）。主題はホ短調。石の廊下のしずくと、奥から聞こえる甘い声
export default {
  theme: {
    key: 'E',
    4: ['Em9 | Cmaj7 | Am7 | B7b9 | Em9 | Fmaj7#11 | Am6 | B7sus4 B7', 'B4:3 C5 B4:2 G4:2 | E5:3 D5 B4:4 | C5:3 D5 C5:2 A4:2 | F#5:3 E5 D#5:4 | B5:3 A5 G5:2 E5:2 | A5:3 G5 E5:2 C5:2 | F#5:2 E5:2 C5:2 A4:2 | B4:4 D#5:2 F#5:2'],
    3: ['Em | C | Am7 | B7 | Em/G | Fmaj7 | Am6 | B7', 'B4:3 C5 B4 G4 | E5:3 D5 B4:2 | C5:3 D5 C5 A4 | F#5:3 E5 D#5:2 | B5:3 A5 G5:2 | A5:2 E5:2 C5:2 | F#5:2 E5 C5 A4:2 | B4:4 D#5:2']
  },
  main: 'stone',
  like: { aqueduct: 'stone', fungus: 'bath' },   // 曲を借りる（2026-12-31）：地下水路＝しずくの響く石の迷宮の曲／光るきのこの洞＝ふわふわと溶ける浴場の曲
  maps: {
    // 石の迷宮：グラスハーモニカとハープ、しずく。ひんやりして、奥へ誘う
    stone: {
      bpm: 72, lead: 'glass', lead2: 'violin', ctr: 'cello', pad: 'warm', arp: ['harp', 'ripple'], bass: ['round', 'rest'], drums: 'cave', fill: 'toms', room: 'cave', wet: 0.4, echo: 0.24,
      A: ['Em9 | Em9/D | Cmaj7 | B7sus4 B7 | Em9 | Gmaj7 | Fmaj7#11 | B7b9', 'B4:2 E5:2 F#5:3 G5 | F#5:3 E5 D5:4 | E5:2 G5:2 B5:3 A5 | F#5:4 D#5:2 B4:2 | G5:3 F#5 E5:2 B4:2 | D5:2 G5 A5 B5:4 | A5:3 B5 A5:2 E5:2 | F#5:3 A5 D#5:4'],
      B: ['Cmaj7 | D6 | Bm7 | Em7 | Am7 | Bm7 | Cmaj7 Am6 | B7sus4 B7', 'G5:3 A5 G5:2 E5:2 | F#5:3 G5 F#5:2 D5:2 | D5:2 F#5 A5 B5:4 | G5:3 F#5 E5:4 | C6:3 B5 A5:2 G5:2 | B5:3 A5 F#5:2 D5:2 | E5:2 G5:2 F#5:2 E5:2 | E5:4 D#5:4'],
      form: 'I1 A2 T3 B3 A3 T4'
    },
    // 牢獄：ロ短調。格子の向こうで、オルゴールとフェルトのピアノ。鎖の音。閉じこめられて、子守唄
    prison: {
      bpm: 62, T: 'B', lead: 'felt', lead2: 'hum', ctr: 'cello', pad: 'oo', arp: ['musicBox', 'drops'], bass: ['arco', 'long'], drums: 'prison', fill: 'toms', room: 'cave', wet: 0.42, echo: 0.2, breath: 4,
      A: ['Bm9 | Gmaj7 | Em7 | F#7b9 | Bm9 | A6 | Gmaj7 | F#7sus4 F#7', 'F#4:2 B4:2 D5:3 C#5 | B4:6 A4:2 | G4:2 B4:2 E5:3 D5 | C#5:4 A#4:4 | D5:3 E5 F#5:2 D5:2 | E5:3 C#5 A4:4 | B4:2 D5 F#5 G5:3 F#5 | C#5:4 A#4:2 F#4:2'],
      B: ['Em9 | A7 | Dmaj7 | Gmaj7 | C#m7b5 | F#7b9 | Bm7 | Bm7/A', 'G5:3 F#5 E5:2 B4:2 | C#5:2 E5:2 G5:4 | F#5:3 E5 D5:2 A4:2 | B4:2 D5:2 F#5:4 | E5:3 D5 C#5:2 G4:2 | A#4:2 C#5:2 E5:2 G5:2 | F#5:4 D5:4 | B4:6 C#5:2'],
      form: 'I1 A1 B2 T3 A2 B3'
    },
    // 浴場：イ長調の 3 拍子。湯気にゆれるビブラフォン、泡とハープ。のぼせて、とける
    bath: {
      meter: 3, bpm: 84, T: 'F#', lead: 'vibes', lead2: 'flute', ctr: 'cello', pad: 'air', arp: ['harp', 'wave'], bass: ['round', 'waltz'], drums: 'pool', fill: 'soft', room: 'cathedral', wet: 0.4, echo: 0.24,
      A: ['Amaj7 | B/A | Amaj7 | C#m7 | Dmaj7 | E/D | F#m9 | E7sus4', 'E5:2 C#5:2 G#5:2 | F#5:3 E5 D#5:2 | E5:2 A5 G#5 E5:2 | G#4:2 B4:2 E5:2 | F#5:3 E5 C#5:2 | B4:2 E5:2 G#5:2 | A5:3 G#5 E5:2 | B4:4 D5:2'],
      B: ['Dmaj7 | Dm6 | C#m7 | F#7b9 | Bm9 | E7b9 | Amaj7 | E7sus4', 'A5:3 F#5 D5:2 | B5:3 A5 F5:2 | G#5:2 E5:2 B4:2 | C#5:2 G5 F#5 E5:2 | D5:2 F#5:2 C#6:2 | B5:3 G#5 F5:2 | E5:6 | D5:2 B4:2 E5:2'],
      form: 'I1 A2 B3 A3 T3 B4'
    },
    // 書庫：ト短調の 3 拍子。古い時計とピアノ、ピチカート。だれかが、本の陰で待っている
    library: {
      meter: 3, bpm: 80, T: 'G', lead: 'felt', lead2: 'violin', ctr: 'cello', pad: 'strings', comp: ['pizz', 'waltz'], bass: ['pizzB', 'waltz'], arp: ['celesta', 'bells'], arpOct: 12, drums: 'study', fill: 'brush', room: 'chamber', wet: 0.32, echo: 0.12,
      A: ['Gm | D7/F# | Gm/F | Em7b5 | Ebmaj7 | Cm6 | D7sus4 | D7', 'D5:2 Bb4:2 G4:2 | A4:3 Bb4 C5:2 | Bb4:2 D5:2 G5:2 | G5:3 F5 E5:2 | D5:2 Eb5 F5 G5:2 | A5:3 G5 Eb5:2 | D5:2 G5:2 C5:2 | A4:3 C5 F#4:2'],
      B: ['Bb | F/A | Gm7 | Cm7 | F7 | Bbmaj7 | Am7b5 | D7b9', 'F5:3 G5 F5:2 | C5:2 F5:2 A5:2 | Bb5:3 A5 G5:2 | Eb5:2 G5:2 Bb5:2 | A5:3 G5 F5:2 | D5:2 F5:2 A5:2 | G5:3 Eb5 C5:2 | F#5:2 Eb5:2 D5:2'],
      form: 'I1 A2 B3 T3 A3 B4'
    }
  },
  // 迷宮の主：ニ短調。はずむ弦と大太鼓
  boss: {
    bpm: 140, T: 'D', lead: 'violin', lead2: 'brass', ctr: 'cello', pad: 'trem', arp: ['spicc', 'gallop'], bass: ['arco', 'drive'], drums: 'abyss', timp: 'war', fill: 'taiko', room: 'hall', wet: 0.28, echo: 0.06,
    A: ['Dm | Dm/C | Bbmaj7 | A7b9 | Dm | F | Gm6 | A7', 'A4:2 D5:2 F5:3 E5 | D5:2 F5:2 A5:4 | Bb5:3 A5 F5:2 D5:2 | C#5:2 E5:2 G5:2 Bb5:2 | A5:3 G5 F5:2 D5:2 | C6:3 A5 F5:4 | D6:2 Bb5:2 E5:2 G5:2 | E5:4 C#5:2 A4:2'],
    B: ['Bb | C | Dm | Dm/F | Gm7 | Bb | Em7b5 | A7b9', 'D6:3 C6 Bb5:2 F5:2 | E6:3 D6 C6:2 G5:2 | F6:3 E6 D6:4 | D6:2 A5:2 F5:2 A5:2 | Bb5:3 D6 G5:2 Bb5:2 | F5:2 Bb5:2 D6:4 | E6:3 D6 Bb5:2 G5:2 | A5:2 C#6:2 E6:4'],
    form: 'A3 B3 T3 A4 B4 T4'
  }
};
