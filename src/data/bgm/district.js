// File: src/data/bgm/district.js
// ステージ 3：淫魔の繁華街の曲（2026-12-28）。主題はハ短調のジャズ。ネオンの下で、声をかけられる
export default {
  theme: {
    key: 'C',
    4: ['Cm9 | Abmaj7 | Dm7b5 | G7b9 | Cm9 | F13 | Abmaj7 Db7 | G7sus4 G7', 'G4:3 Ab4 G4:2 Eb4:2 | C5:3 Bb4 G4:4 | F5:3 Eb5 D5:2 C5:2 | B4:2 D5 F5 Ab5:4 | G5:3 Ab5 G5:2 Eb5:2 | D5:3 Eb5 D5:2 A4:2 | C5:2 Eb5:2 F5:2 B4:2 | C5:4 B4:2 D5:2']
  },
  main: 'plaza',
  like: { arcade: 'plaza', rooftop: 'rain' },   // 曲を借りるマップ（2026-12-31）：アーケード通りは広場の曲・屋上は雨の街の曲
  maps: {
    // 広場：サックスと歩くウッドベース。夜の街の、まん中
    plaza: {
      bpm: 108, swing: 0.32, lead: 'sax', lead2: 'vibes', ctr: 'mute', pad: null, comp: ['epiano', 'jazz'], bass: ['upright', 'walk'], drums: 'swing', fill: 'brush', room: 'room', wet: 0.26, echo: 0.1, keepGroove: true,
      A: ['Cm9 | Fm9 | Bb13 | Ebmaj7 | Abmaj7 | Dm7b5 | G7b9 | Cm7 G7#9', 'r G4 Bb4 D5 Eb5:3 D5 | C5:2 Ab4 C5 G5:4 | F5:2 D5 F5 G5:3 F5 | D5:3 Bb4 G4:4 | r C5 Eb5 G5 C6:3 Bb5 | Ab5:2 F5 D5 C5:4 | B4 D5 F5 Ab5 G5:2 F5:2 | Eb5:2 C5:2 B4:2 D5:2'],
      B: ['Fm9 | Bb7 | Ebmaj7 | Abmaj7 | Dm7b5 | G7b9 | Cm9 | C7b9', 'Ab5:3 G5 F5:2 C5:2 | D5:2 F5:2 Ab5:3 G5 | G5:2 Bb5:2 D6:3 Bb5 | C6:3 Bb5 G5:4 | F5:2 Ab5 C6 Ab5:2 F5:2 | F5:2 D5:2 B4:2 Ab4:2 | G4:2 C5 D5 Eb5:4 | E5:2 G5:2 Db5:2 Bb4:2'],
      form: 'A2 B3 T3 A3 B4 T3'
    },
    // クラブ：イ短調の 4 つ打ち。低音に体がゆれて、考えがほどける
    club: {
      bpm: 122, T: 'A', lead: 'synth', lead2: 'aria', ctr: null, pad: 'super', arp: ['pluckSyn', 'triple'], comp: ['epiano', 'stab'], bass: ['sub', 'house'], drums: 'house', fill: 'clap', pump: 0.55, room: 'room', wet: 0.24, echo: 0.3, keepGroove: true, mix: { pad: 1, drums: 1 },
      A: ['Am9 | Am9 | Fmaj7 | Fmaj7 | Dm9 | Dm9 | Em7 | E7#9', 'E5 r E5 D5 C5:2 A4:2 | B4:3 C5 B4:2 G4:2 | E5 r E5 D5 C5:2 A4:2 | C5:4 r:4 | F5 r F5 E5 D5:2 C5:2 | A4:3 C5 D5:4 | E5 r D5 B4 G4:4 | G#4:2 B4:2 D5:2 E5:2'],
      B: ['Fmaj7 | G6 | Em7 | Am7 | Fmaj7 | G6 | Am9 | Am9/G', 'A5:3 G5 E5:2 C5:2 | B5:3 A5 G5:2 D5:2 | D6:3 B5 G5:4 | C6:3 B5 A5:2 E5:2 | A5:2 C6:2 E6:3 C6 | D6:2 B5:2 G5:4 | E5:2 A5:2 B5:3 C6 | B5:4 A5:4'],
      form: 'I1 A2 A3 B3 T2 A3 B4 A4'
    },
    // 雨の街：変ホ長調。ぬれた石だたみと、窓のあかり。ピアノと、弱音器のトランペット
    rain: {
      bpm: 70, swing: 0.16, T: 'C', lead: 'felt', lead2: 'mute', ctr: 'cello', pad: 'warm', arp: ['guitar', 'sparse'], comp: ['epiano', 'lazy'], bass: ['finger', 'lazy'], drums: 'rain', fill: 'brush', room: 'chamber', wet: 0.34, echo: 0.18, breath: 4,
      A: ['Ebmaj9 | G7b9 | Cm9 | Bbm7 Eb7 | Abmaj9 | Abm6 | Gm7 C7b9 | Fm9 Bb7sus4', 'G4:2 Bb4:2 D5:3 C5 | B4:2 D5:2 F5:2 Ab5:2 | G5:3 F5 D5:2 Eb5:2 | Db5:2 F5:2 Eb5:2 Bb4:2 | C5:3 Eb5 G5:2 Bb5:2 | Ab5:3 F5 Cb5:4 | Bb4:2 D5:2 E5:2 Db5:2 | C5:2 Ab4:2 F4:4'],
      B: ['Abmaj7 | Bb/Ab | Gm7 | Cm7 | Fm7 | Bb7 | Ebmaj7 | Bb7sus4', 'Eb5:2 C5:2 G5:3 F5 | F5:3 D5 Bb4:4 | D5:2 F5:2 Bb5:3 Ab5 | G5:4 Eb5:4 | Ab5:3 G5 F5:2 C5:2 | D5:2 F5:2 Ab5:2 C6:2 | Bb5:3 G5 D5:4 | Eb5:4 F5:4'],
      form: 'I1 A2 B3 A3 T3 B4'
    },
    // 酒場：ニ短調の、ギターがズンチャと刻む踊りの曲。アコーディオンとクラリネット。おごってもらった酒
    tavern: {
      bpm: 116, swing: 0.2, T: 'D', lead: 'accordion', lead2: 'clarinet', ctr: 'cello', pad: null, comp: ['guitar', 'pompe'], bass: ['upright', 'two'], drums: 'pompe', fill: 'block', room: 'room', wet: 0.2, echo: 0.06, keepGroove: true,
      A: ['Dm6 | Gm6 | A7b9 | Dm6 | Dm6 | E7b9 | A7 | A7b9', 'A4 D5 F5 E5 F5:2 D5:2 | E5 G5 Bb5 A5 G5:2 E5:2 | C#5:2 E5 G5 Bb5:3 A5 | F5:3 E5 D5:4 | A5:2 B5 A5 F5:2 D5:2 | G#5:2 F5 E5 D5:2 B4:2 | C#5 E5 A5 G5 E5:4 | Bb5:2 G5:2 E5:2 C#5:2'],
      B: ['Gm6 | Dm6 | A7 | D7 | Gm6 | Dm6 | E7 | A7', 'Bb5:3 A5 G5:2 D5:2 | A5:3 G5 F5:2 D5:2 | G5:3 F5 E5:2 C#5:2 | F#5:2 A5:2 C6:4 | Bb5 A5 G5 E5 D5:2 G5:2 | A5 G5 F5 D5 A4:4 | B4 D5 E5 G#5 B5:4 | A5:2 G5:2 E5:4'],
      form: 'A2 B3 A3 T3 B4 A4'
    },
    // 路地裏：ホ短調の、足をひきずるブルース。ハーモニカとギター
    slum: {
      bpm: 84, swing: 0.3, T: 'E', lead: 'harmonica', lead2: 'guitar', ctr: null, pad: 'warm', comp: ['guitar', 'back'], bass: ['finger', 'shuffle'], drums: 'shuffle', fill: 'toms', room: 'room', wet: 0.28, echo: 0.16, keepGroove: true, mix: { pad: -3 },
      A: ['Em7 | Em7 | Am7 | Em7 | Em7 | C7 | B7#9 | Em7 B7', 'B4:2 D5 E5 G5:4 | r E5 D5 B4 G4:2 E4:2 | C5:2 E5 G5 A5:3 G5 | E5:4 D5:2 B4:2 | G5:2 A5 G5 E5:2 D5:2 | Bb5:3 G5 E5:2 C5:2 | A5:2 F#5:2 D5:2 B4:2 | E5:4 D#5:2 F#5:2'],
      B: ['Am7 | Am7 | Em7 | Em7 | C7 | B7 | Em7 | Em7', 'C6:3 A5 G5:2 E5:2 | r E5 G5 A5 C6:4 | B5:3 A5 G5:2 E5:2 | D5 E5 G5:2 B4:4 | E5:2 G5 Bb5 C6:3 Bb5 | A5:3 F#5 D#5:4 | G5 A5 B5:2 D6:3 B5 | G5:2 D5:2 E5:4'],
      form: 'I1 A2 B3 T3 A3 B4'
    },
    // カジノ：変ロ長調の、はずむスウィング。クラリネットとピアノ。財布がひらく
    casino: {
      bpm: 144, swing: 0.28, T: 'G', lead: 'clarinet', lead2: 'vibes', ctr: 'mute', pad: null, comp: ['piano', 'charles'], bass: ['upright', 'walk'], drums: 'bigband', fill: 'snare', room: 'room', wet: 0.24, echo: 0.08, keepGroove: true,
      A: ['Bbmaj7 G7b9 | Cm7 F7 | Dm7 G7b9 | Cm7 F7 | Bb7 | Ebmaj7 Ebm6 | Dm7 G7b9 | Cm7 F7', 'F5 D5 Bb4 D5 F5:2 Ab5:2 | G5 Eb5 C5 Eb5 A5:4 | A5 F5 D5 F5 B5:2 Ab5:2 | G5:2 Eb5:2 C5:2 A4:2 | Bb4 D5 F5 Ab5 Bb5:3 Ab5 | G5:3 Bb5 Gb5:2 C6:2 | F5 D5 F5 A5 Ab5:2 F5:2 | Eb5:2 G5:2 F5:4'],
      B: ['D7 | D7 | G7 | G7 | C7 | C7 | F7 | F7', 'F#5:3 G5 A5:2 C6:2 | A5 F#5 D5 F#5 A5:4 | B5:3 A5 F5:2 D5:2 | F5 D5 B4 D5 G5:4 | E5:3 F5 G5:2 Bb5:2 | G5 E5 C5 E5 Bb5:4 | A5:3 G5 F5:2 C5:2 | Eb5 C5 A4 C5 F5:2 r:2'],
      form: 'A2 A3 B3 A3 T3 B4 A4'
    }
  },
  // 館の主：ハ短調。ホーンの刻みと、走る低音。街じゅうが、こちらを見ている
  boss: {
    bpm: 132, lead: 'sax', lead2: 'brass', ctr: 'cello', pad: 'trem', comp: ['brass', 'stab'], arp: ['epiano', 'gallop'], bass: ['finger', 'eight'], drums: 'nightBoss', fill: 'snare', room: 'room', wet: 0.24, echo: 0.08, mix: { comp: -1 },
    A: ['Cm | Ab7 | Fm7 | G7b9 | Cm | Ebdim7 | Dm7b5 | G7', 'G5:2 r C5 Eb5 G5 F5 Eb5 | Gb5:3 Eb5 C5:4 | Ab5:2 r F5 Ab5 C6 Bb5 Ab5 | B5:3 Ab5 F5:2 D5:2 | Eb6:3 D6 C6:2 G5:2 | C6:2 A5 Gb5 Eb5:4 | F5:2 Ab5:2 C6:2 D6:2 | B5:4 G5:4'],
    B: ['Fm7 | Bb7 | Ebmaj7 | Abmaj7 | Dm7b5 | G7b9 | Cm | Cm/Bb', 'C6:3 Bb5 Ab5:2 F5:2 | D6:3 C6 Bb5:2 Ab5:2 | G5:2 Bb5:2 D6:2 Eb6:2 | C6:4 Eb6:4 | F6:3 Eb6 D6:2 Ab5:2 | B5:2 D6:2 F6:4 | Eb6:3 D6 C6:2 G5:2 | C6:4 G5:2 Bb5:2'],
    form: 'A3 B3 T3 A4 B4 T4'
  }
};
