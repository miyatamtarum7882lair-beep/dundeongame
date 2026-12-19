// File: src/data/bgmSongs.js
// BGM の楽譜（2026-12-15：全部の曲を 1 から作り直し）。鳴らすのは core/bgm.js、読み方は core/bgmTheory.js。
//   どの曲も、桃色と甘さ・少しの妖しさ。ステージごとに、調・拍子・楽器・ノリを分ける
//
//   meter：1 小節の拍（4 か 3）／bpm：{ explore（探索）, bound（拘束中） }
//   lead・counter：旋律・対旋律の楽器 { inst, gain, pan }
//   pad：和音をのばす { inst: strings | warm | choir | organ, gain（1 音あたり） }
//   arp：分散和音 { inst, gain, oct（上げる半音）, pattern：16 分ごとの和音の何番目の音（'r' 休み。和音の数より大きいと上のオクターブ） }
//   comp：和音の刻み { inst, gain, at：16 分の位置, len：長さ（16 分）, strum：ずらす秒 }
//   bass：{ inst: round | upright | pizz | synth | organ, gain, pattern: [[16 分の位置, 'r' 根音 | 'f' 5 度 | 'o' 上の根音 | 't' 3 度 | 'walk' 歩く | 'app' 次の根音へ寄る, 長さ]] }
//   drums：{ style, gain }（core/bgm.js の drumStep）／swing：裏の 8 分を遅らせる割合／reverb：響きの量／echo：旋律のこだま（拍）
//   sections：{ 部分: { chords: '和音 | 和音 | ...', melody, counter, play: [鳴らす役] } }／form：部分の順／loopFrom：くり返しの始まり
//   bound：拘束中の編曲の上書き（core/bgm.js の boundSong が、同じ和音から、鼓動と吐息の曲にする）

const ALL = ['lead', 'counter', 'pad', 'arp', 'comp', 'bass', 'drums', 'extra'];

export const BGM_SONGS = {
  // ---- タイトル：甘い誘惑の待つダンジョンへ。変ニ長調、チェレスタの旋律・弦・ハープ。夢の中へ誘われる ----
  title: {
    meter: 4, bpm: { explore: 72, bound: 72 },
    lead: { inst: 'celesta', gain: 0.17, pan: 0.12 },
    counter: { inst: 'strings', gain: 0.05, pan: -0.3 },
    pad: { inst: 'strings', gain: 0.016 },
    arp: { inst: 'harp', gain: 0.05, oct: 0, pattern: [0, 'r', 1, 'r', 2, 'r', 3, 'r', 4, 'r', 3, 'r', 2, 'r', 1, 'r'] },
    bass: { inst: 'round', gain: 0.09, pattern: [[0, 'r', 12], [12, 'f', 4]] },
    drums: { style: 'heart', gain: 0.5 },
    reverb: 0.5, echo: { time: 1.5, fb: 0.3, wet: 0.3 }, breath: true,
    sections: {
      I: { chords: 'Dbmaj9 | Gbmaj7/Db', melody: 'r:8 | r:8', play: ['pad', 'arp'] },
      A: {
        chords: 'Dbmaj9 | Bbm9 | Gbmaj7 | Ab7sus4 Ab7 | Fm7 | Bbm7 | Ebm9 | Ab7sus4 Ab7',
        melody: 'Ab5:3 F5 Eb5:2 Db5:2 | F5:2 Ab5:2 C6:3 Bb5 | Bb5:4 Ab5:2 Gb5:2 | F5:2 Eb5:2 C5:2 Eb5:2 | C5:2 F5:2 Ab5:3 Bb5 | Db6:4 C6:2 Bb5:2 | Gb5:3 F5 Eb5:2 Gb5:2 | F5:3 Gb5 Eb5:4',
        play: ['lead', 'pad', 'arp', 'bass']
      },
      B: {
        chords: 'Gbmaj7 | F7 | Bbm9 | Abm7 Db7 | Gbmaj7 | Gbm6 | Dbmaj7/F | Ebm7 Ab7',
        melody: 'Db6:2 Bb5:2 F6:3 Eb6 | Eb6:2 C6:2 A5:4 | Bb5:3 C6 Db6:2 F6:2 | Eb6:2 Cb6:2 Ab5:2 F5:2 | Gb5:3 Ab5 Bb5:2 Db6:2 | Eb6:4 Db6:2 A5:2 | Ab5:3 Gb5 F5:2 Db5:2 | Eb5:2 Gb5:2 F5:3 C5',
        counter: 'Bb4:8 | A4:8 | Db5:8 | Cb5:4 Cb5:4 | Bb4:8 | A4:8 | Ab4:8 | Gb4:4 Gb4:4',
        play: ALL
      }
    },
    form: ['I', 'A', 'B', 'A', 'B'], loopFrom: 1
  },

  // ---- 拠点（夢の入り口）：ヘ長調、ゆったりした、くつろげる曲。エレピの和音・ガットギターの分散和音・ビブラフォンの旋律 ----
  base: {
    meter: 4, bpm: { explore: 70, bound: 92 },
    lead: { inst: 'vibes', gain: 0.15, pan: 0.15 },
    pad: { inst: 'warm', gain: 0.012 },
    comp: { inst: 'epiano', gain: 0.03, at: [0, 10], len: 10 },
    arp: { inst: 'guitar', gain: 0.04, oct: 0, pattern: ['r', 'r', 2, 'r', 1, 'r', 3, 'r', 'r', 'r', 2, 'r', 4, 'r', 3, 'r'] },
    bass: { inst: 'round', gain: 0.08, pattern: [[0, 'r', 6], [6, 'f', 2], [8, 'o', 4], [14, 'app', 2]] },
    drums: { style: 'lofi', gain: 0.55 },
    reverb: 0.32, echo: { time: 0.75, fb: 0.2, wet: 0.18 },
    sections: {
      A: {
        chords: 'Fmaj9 | Em7 A7 | Dm9 | Cm7 F7 | Bbmaj7 | Bbm6 | Am7 D7 | Gm7 C7sus4',
        melody: 'C5:2 E5 G5 A5:3 G5 | E5:2 D5 E5 C#5:2 A4:2 | D5:4 F5 E5 D5 C5 | Eb5:2 D5 C5 A4:2 C5:2 | D5:3 F5 A5:2 G5 F5 | Db5:4 F5:2 G5:2 | E5:2 C5:2 F#5:2 A5:2 | G5:3 F5 D5:2 C5:2',
        play: ['lead', 'comp', 'arp', 'bass', 'drums']
      },
      B: {
        chords: 'Bbmaj7 | C/Bb | Am7 | Dm9 | Gm9 | C7 | Fmaj7 | Gm7 C7',
        melody: 'F5:2 A5:2 D6:3 C6 | Bb5:2 G5:2 E5:4 | C6:3 B5 A5:2 E5:2 | F5:4 E5:2 D5:2 | D5:2 F5:2 A5:3 Bb5 | G5:4 E5:2 Bb4:2 | A4:2 C5:2 E5:2 F5:2 | G5:3 F5 E5:4',
        play: ALL
      }
    },
    form: ['A', 'B']
  },

  // ---- ステージ 1：桃色の地下迷宮。ホ短調（フリギアのヘ音で妖しく）、ハープの細かい分散和音・グラスハーモニカの旋律・チェロ。ときどき水滴 ----
  dungeon: {
    meter: 4, bpm: { explore: 74, bound: 100 },
    lead: { inst: 'glass', gain: 0.065, pan: 0.1 },
    counter: { inst: 'cello', gain: 0.06, pan: -0.25 },
    pad: { inst: 'warm', gain: 0.011 },
    arp: { inst: 'harp', gain: 0.038, oct: 0, pattern: [0, 1, 2, 3, 4, 3, 2, 1, 0, 2, 4, 2, 3, 1, 2, 1] },
    bass: { inst: 'round', gain: 0.09, pattern: [[0, 'r', 10], [10, 'f', 6]] },
    drums: { style: 'cave', gain: 0.55 },
    reverb: 0.48, echo: { time: 1.5, fb: 0.35, wet: 0.32 }, drip: 0.18,
    sections: {
      A: {
        chords: 'Em9 | Cmaj7 | Am9 | B7sus4 B7 | Em9 | Fmaj7#11 | Am9 | B7b9',
        melody: 'B4:2 E5 F#5 G5:3 F#5 | E5:4 r:2 G5 B5 | C6:3 B5 A5:2 E5:2 | E5:2 F#5:2 D#5:4 | G5:2 B5 C6 B5:2 G5:2 | A5:3 G5 F5:2 E5:2 | E5:2 A5 B5 C6:2 B5:2 | A5:2 F#5 D#5 B4:4',
        play: ['lead', 'pad', 'arp', 'bass', 'extra']
      },
      B: {
        chords: 'Cmaj7 | D6 | Bm7 | Em9 | Am7 | D7 | Gmaj7 | F#m7b5 B7',
        melody: 'G5:3 E5 B5:4 | A5:2 F#5:2 D5:4 | F#5:3 E5 D5:2 B4:2 | G5:6 F#5:2 | E5:2 A5:2 C6:3 B5 | A5:4 F#5:2 C6:2 | B5:3 A5 G5:2 D5:2 | C6:2 A5:2 D#5:2 F#5:2',
        counter: 'E3:8 | F#3:8 | D3:8 | G3:4 E3:4 | C3:8 | C3:4 D3:4 | B2:8 | A2:4 B2:4',
        play: ALL
      }
    },
    form: ['A', 'B'],
    bound: { arp: { inst: 'harp', gain: 0.05, oct: 0, pattern: [0, 2, 4, 2, 1, 3, 4, 3, 0, 2, 4, 6, 4, 3, 2, 1] } }
  },

  // ---- ステージ 2：甘い香りの草原。ト長調、明るくのどか。フルートの旋律・ギターのストローク・シェイカーとタンバリン ----
  meadow: {
    meter: 4, bpm: { explore: 96, bound: 112, boss: 150 },
    lead: { inst: 'flute', gain: 0.07, pan: 0.15 },
    pad: { inst: 'warm', gain: 0.009 },
    comp: { inst: 'guitar', gain: 0.022, at: [0, 4, 6, 10, 12, 14], len: 3, strum: 0.012 },
    arp: { inst: 'harp', gain: 0.025, oct: 12, pattern: ['r', 'r', 'r', 'r', 'r', 'r', 'r', 'r', 0, 'r', 1, 'r', 2, 'r', 3, 'r'] },
    bass: { inst: 'round', gain: 0.06, pattern: [[0, 'r', 3], [3, 'r', 1], [4, 'f', 4], [8, 'r', 3], [11, 't', 1], [12, 'f', 4]] },
    drums: { style: 'meadow', gain: 0.6 },
    reverb: 0.28, echo: { time: 0.75, fb: 0.22, wet: 0.2 },
    sections: {
      A: {
        chords: 'Gmaj7 | Cadd9 | Em7 | D/F# | Cmaj7 | Bm7 | Am7 | D7sus4 D7',
        melody: 'D5:2 G5 A5 B5:3 A5 | G5:2 E5:2 D5:4 | E5 F#5 G5:2 B5:3 A5 | A5:4 F#5:2 D5:2 | E5:2 G5 A5 B5:2 C6:2 | D6:3 B5 A5:2 F#5:2 | E5:2 G5:2 C6:3 B5 | A5:2 G5:2 F#5:4',
        play: ['lead', 'pad', 'comp', 'bass', 'drums']
      },
      B: {
        chords: 'Em7 | Cmaj7 | G/B | Cmaj7 D | Em7 | A7 | Cmaj7 | D7sus4 D7',
        melody: 'B5:3 A5 G5:2 E5:2 | G5:2 E5 G5 C6:4 | B5:3 A5 G5:2 D5:2 | E5:2 G5:2 F#5:2 A5:2 | B5:2 E6:2 D6:3 B5 | C#6:4 A5:2 E5:2 | G5:2 E5:2 C5:2 E5:2 | G5:4 F#5:2 A5:2',
        play: ALL
      }
    },
    form: ['A', 'B'],
    // ボスの階：姫の舞踏会。ト短調の速いワルツ（ズン・チャッ・チャ）、バイオリンの旋律
    boss: {
      meter: 3,
      lead: { inst: 'violin', gain: 0.085, pan: 0.1 },
      counter: null,
      pad: { inst: 'strings', gain: 0.016 },
      comp: { inst: 'pizz', gain: 0.08, at: [4, 8], len: 3 },
      arp: { inst: 'harp', gain: 0.04, oct: 12, pattern: ['r', 'r', 0, 'r', 1, 'r', 2, 'r', 1, 'r', 0, 'r'] },
      bass: { inst: 'pizz', gain: 0.28, pattern: [[0, 'r', 4]] },
      drums: { style: 'waltz', gain: 0.6 },
      reverb: 0.35, echo: null,
      sections: {
        A: {
          chords: 'Gm | Cm | D7/F# | Gm | Ebmaj7 | Cm7 | Am7b5 | D7',
          melody: 'D5:2 G5 A5 Bb5:2 | C6:3 Bb5 G5:2 | A5:2 F#5 G5 A5:2 | G5:4 D5:2 | Bb5:2 Eb6 D6 Bb5:2 | G5:3 F5 Eb5:2 | Eb5:2 G5:2 C6:2 | F#5:4 A5:2',
          play: ALL
        },
        B: {
          chords: 'Bb | F/A | Gm | Dm | Eb | Bb/D | Cm6 | D7',
          melody: 'D6:3 C6 Bb5:2 | C6:2 A5:2 F5:2 | Bb5:2 D6:2 G6:2 | F6:3 E6 D6:2 | Eb6:2 Bb5:2 G5:2 | F5:2 Bb5:2 D6:2 | C6:2 A5:2 Eb5:2 | D5:3 F#5 A5 C6',
          play: ALL
        }
      },
      form: ['A', 'B']
    }
  },

  // ---- ステージ 3：淫魔の繁華街。ハ短調のジャズ、夜のラウンジ。サックスの旋律・エレピの刻み・歩くウッドベース・ブラシとスウィング ----
  district: {
    meter: 4, bpm: { explore: 104, bound: 124 },
    lead: { inst: 'sax', gain: 0.07, pan: 0.15 },
    pad: { inst: 'warm', gain: 0.006 },
    comp: { inst: 'epiano', gain: 0.022, at: [0, 6, 12], len: 3 },
    bass: { inst: 'upright', gain: 0.15, pattern: [[0, 'walk', 4], [4, 'walk', 4], [8, 'walk', 4], [12, 'walk', 4]] },
    drums: { style: 'swing', gain: 0.65 }, swing: 0.33,
    reverb: 0.25, echo: { time: 0.75, fb: 0.15, wet: 0.14 },
    sections: {
      A: {
        chords: 'Cm9 | Fm9 | Dm7b5 G7b9 | Cm9 C7b9 | Fm9 | Bb13 | Ebmaj7 Abmaj7 | Dm7b5 G7b9',
        melody: 'G4 Bb4 D5:2 Eb5:3 D5 | C5:2 Ab4 C5 Eb5:4 | F5:2 Ab5:2 G5 F5 D5 B4 | C5:4 r Bb4 Db5 E5 | F5:3 G5 Ab5:2 C6:2 | G5:4 F5 D5 Ab4:2 | Bb4:2 D5:2 C5:2 Eb5:2 | D5:3 F5 Ab5 G5 F5 B4',
        play: ['lead', 'comp', 'bass', 'drums']
      },
      B: {
        chords: 'Abmaj7 | Db9 | Gm7 | C7b9 | Fm9 | Bb7 | Ebmaj7 | Dm7b5 G7b9',
        melody: 'Eb5:2 G5:2 C6:3 Bb5 | Ab5:2 F5 Eb5 Cb5:4 | Bb4:2 D5:2 F5:3 G5 | E5:2 Db5:2 Bb4:4 | Ab5:3 G5 F5:2 C5:2 | D5:2 F5:2 Ab5:4 | G5:3 F5 Eb5:2 D5:2 | F5:2 D5:2 B4:2 G4:2',
        play: ALL
      }
    },
    form: ['A', 'B'],
    bound: { keepGroove: true }
  },

  // ---- ステージ 4：夢見の屋敷。変ロ長調 → ト短調の 3 拍子のメヌエット。チェンバロの旋律・弦の和音・ピチカートの低音・オルゴール ----
  mansion: {
    meter: 3, bpm: { explore: 84, bound: 104 },
    lead: { inst: 'harpsi', gain: 0.3, pan: 0.1 },
    counter: { inst: 'musicBox', gain: 0.06, pan: -0.3 },
    pad: { inst: 'strings', gain: 0.018 },
    comp: { inst: 'pizz', gain: 0.1, at: [4, 8], len: 2 },
    bass: { inst: 'pizz', gain: 0.32, pattern: [[0, 'r', 4]] },
    drums: { style: 'minuet', gain: 1.6 },
    reverb: 0.38, echo: { time: 1, fb: 0.2, wet: 0.18 },
    sections: {
      A: {
        chords: 'Bb | F/A | Gm | Eb | Cm7 | F | Bb/D:2 Eb:1 | F7',
        melody: 'F5:2 D5 Eb5 F5:2 | C6:3 A5 F5:2 | G5:2 Bb5:2 D6:2 | Eb6:4 D6 C6 | C6:2 Bb5 G5 Eb5:2 | F5:2 A5:2 C6:2 | Bb5:2 D6:2 Eb6 G5 | F5:2 A5 C6 Eb6:2',
        play: ['lead', 'pad', 'comp', 'bass', 'drums']
      },
      B: {
        chords: 'Gm | D/F# | Gm/F | Ebmaj7 | Cm6 | D7 | Gm | D7sus4:2 D7:1',
        melody: 'D6:3 C6 Bb5:2 | A5:2 F#5:2 D5:2 | G5:2 Bb5 A5 G5:2 | G5:3 Bb5 D6:2 | Eb6:2 C6:2 A5:2 | F#5:2 A5:2 C6:2 | Bb5:3 A5 G5:2 | G5:2 A5:2 F#5:2',
        counter: 'G6:6 | F#6:6 | D6:6 | Bb6:6 | A6:6 | F#6:6 | D6:6 | D6:4 C6:2',
        play: ALL
      }
    },
    form: ['A', 'B']
  },

  // ---- ステージ 5：淫魔城。ニ短調のゆっくりした 3 拍子。オルガンと聖歌隊・バイオリンの旋律・チェロ・ティンパニと遠い鐘。妖しく、重たく ----
  brothel: {
    meter: 3, bpm: { explore: 63, bound: 92 },
    lead: { inst: 'violin', gain: 0.075, pan: 0.12 },
    counter: { inst: 'cello', gain: 0.06, pan: -0.25 },
    pad: { inst: 'organ', gain: 0.011 },
    arp: { inst: 'harp', gain: 0.02, oct: -12, pattern: [0, 'r', 'r', 'r', 1, 'r', 'r', 'r', 2, 'r', 'r', 'r'] },
    bass: { inst: 'organ', gain: 0.04, pattern: [[0, 'r', 12]] },
    drums: { style: 'castle', gain: 0.6 },
    reverb: 0.55, echo: { time: 1, fb: 0.25, wet: 0.22 }, breath: true,
    sections: {
      A: {
        chords: 'Dm | Bb | Gm/Bb | A7 | Dm/A | Gm6/Bb | Bbmaj7 | A7sus4:2 A7:1',
        melody: 'A5:3 F5 D5:2 | D6:2 Bb5:2 F5:2 | G5:2 Bb5 A5 G5:2 | E5:4 C#5:2 | F5:2 A5:2 D6:2 | E6:3 D6 Bb5:2 | A5:2 F5:2 D5:2 | D5:4 C#5:2',
        counter: 'F3:6 | F3:6 | D3:6 | C#3:6 | A3:6 | Bb3:6 | F3:6 | E3:6',
        play: ['lead', 'counter', 'pad', 'bass', 'drums', 'extra']
      },
      B: {
        chords: 'F | C/E | Dm | Am/C | Bb | Gm7 | Em7b5 | A7',
        melody: 'C6:3 A5 F5:2 | G5:2 E5:2 C6:2 | F6:3 E6 D6:2 | E6:4 C6:2 | D6:2 F6:2 Bb5:2 | Bb5:3 A5 G5:2 | G5:2 Bb5:2 E5:2 | C#6:3 A5 E5:2',
        counter: 'A3:6 | G3:6 | F3:6 | E3:6 | D3:6 | D3:6 | Bb2:6 | C#3:6',
        play: ALL
      }
    },
    form: ['A', 'B']
  },

  // ---- エクストラ：東洋の町（2026-12-15）。イ短調の都節（ラ・シ♭・レ・ミ・ファ）、ゆったりした 4 拍子。箏の旋律・尺八のような笛・遠い太鼓と拍子木。湯けむりと提灯の夜 ----
  east: {
    meter: 4, bpm: { explore: 78, bound: 96, boss: 128 },
    lead: { inst: 'koto', gain: 0.26, pan: 0.12 },
    counter: { inst: 'flute', gain: 0.045, pan: -0.28 },
    pad: { inst: 'warm', gain: 0.01 },
    arp: { inst: 'koto', gain: 0.05, oct: -12, pattern: [0, 'r', 1, 'r', 2, 'r', 'r', 'r', 1, 'r', 2, 'r', 3, 'r', 'r', 'r'] },
    bass: { inst: 'round', gain: 0.07, pattern: [[0, 'r', 8], [8, 'f', 8]] },
    drums: { style: 'east', gain: 0.6 },
    reverb: 0.42, echo: { time: 0.75, fb: 0.25, wet: 0.22 },
    sections: {
      A: {
        chords: 'Am | Fmaj7 | Dm7 | E7sus4 | Am | Gm/Bb | Fmaj7 | E7sus4',
        melody: 'E5:2 A5:2 A5 Bb5 A5:2 | F5:3 E5 D5:2 E5:2 | A5:2 F5 E5 D5:4 | E5:3 D5 A4:4 | C5:2 E5:2 A5:3 Bb5 | Bb5:2 A5 G5 F5:2 D5:2 | E5:2 F5:2 A5:2 C6:2 | B5:3 A5 E5:4',
        play: ['lead', 'pad', 'arp', 'bass', 'drums']
      },
      B: {
        chords: 'Dm | Bbmaj7 | Am | Am/G | Fmaj7 | Gm7 | Dm/F | E7sus4',
        melody: 'D6:3 Bb5 A5:2 F5:2 | F5:2 Bb5:2 D6:2 A5:2 | E6:3 D6 C6:2 A5:2 | C6:3 Bb5 A5:2 E5:2 | A5:2 C6:2 F6:3 E6 | D6:2 Bb5:2 G5:2 F5:2 | A5:3 F5 E5:2 D5:2 | E5:4 A4:2 B4:2',
        counter: 'A4:8 | F4:8 | E4:8 | E4:8 | C5:8 | D5:8 | A4:8 | B4:8',
        play: ALL
      }
    },
    form: ['A', 'B'],
    // 楼閣の庭（最後の階）：ニ短調の速い 4 拍子。笛の旋律・箏の速い分散和音・大きな太鼓
    boss: {
      lead: { inst: 'flute', gain: 0.075, pan: 0.1 },
      counter: null,
      pad: { inst: 'strings', gain: 0.014 },
      arp: { inst: 'koto', gain: 0.07, oct: 0, pattern: [0, 1, 2, 1, 0, 1, 2, 3, 0, 1, 2, 1, 3, 2, 1, 0] },
      bass: { inst: 'round', gain: 0.08, pattern: [[0, 'r', 3], [3, 'r', 3], [6, 'f', 2], [8, 'r', 4], [12, 'f', 4]] },
      drums: { style: 'taiko', gain: 0.7 },
      reverb: 0.34, echo: null,
      sections: {
        A: {
          chords: 'Dm | Bbmaj7 | Gm7 | A7sus4 | Dm | Fmaj7 | Gm7 | A7sus4',
          melody: 'D5:2 F5:2 A5:3 G5 | A5:2 F5:2 D5:4 | G5:2 Bb5:2 A5 G5 F5:2 | E5:3 D5 A4:4 | A5:2 D6:2 E6 F6 E6:2 | C6:2 A5:2 F5:2 E5:2 | D5:2 F5:2 G5:2 Bb5:2 | A5:6 E5:2',
          play: ALL
        },
        B: {
          chords: 'Bbmaj7 | C | Dm | Am/C | Bbmaj7 | Gm7 | Gm/Bb | A7sus4',
          melody: 'D6:3 C6 Bb5:2 A5:2 | G5:2 C6:2 E6:4 | F6:3 E6 D6:4 | C6:2 A5:2 E5:4 | F5:2 Bb5:2 D6:2 F6:2 | G6:3 F6 D6:2 Bb5:2 | D6:2 Bb5:2 G5:2 A5:2 | A5:8',
          play: ALL
        }
      },
      form: ['A', 'B']
    }
  },
  // ---- サキュバス学園（エクストラ 2。2026-12-19）：放課後の校舎。ヘ長調、オルゴールがチャイムの節（ラ・ファ・ソ・ド）を鳴らし、エレピとゆるい太鼓。少しさみしく、甘い ----
  academy: {
    meter: 4, bpm: { explore: 88, bound: 104, boss: 132 },
    lead: { inst: 'musicBox', gain: 0.15, pan: 0.1 },
    counter: { inst: 'flute', gain: 0.04, pan: -0.28 },
    pad: { inst: 'warm', gain: 0.008 },
    comp: { inst: 'epiano', gain: 0.02, at: [0, 6, 10], len: 3 },
    bass: { inst: 'round', gain: 0.07, pattern: [[0, 'r', 6], [6, 'f', 2], [8, 'r', 4], [12, 'app', 4]] },
    drums: { style: 'lofi', gain: 0.55 },
    reverb: 0.4, echo: { time: 0.75, fb: 0.22, wet: 0.2 },
    sections: {
      A: {
        chords: 'Fmaj7 | Dm7 | Bbmaj7 | C7sus4 | Fmaj7 | Am7 | Bbmaj7 | C7',
        melody: 'A5:2 F5:2 G5:2 C5:2 | C5:2 G5:2 A5:2 F5:2 | D5:2 F5 A5 Bb5:3 A5 | G5:3 F5 E5:2 C5:2 | A5:2 F5:2 G5:2 C6:2 | C6:2 A5:2 E5:2 G5:2 | F5:2 Bb5:2 D6:3 C6 | C6:2 Bb5 A5 G5:2 E5:2',
        play: ['lead', 'pad', 'comp', 'bass', 'drums']
      },
      B: {
        chords: 'Dm7 | Bbmaj7 | Gm7 | C7 | Am7 | Dm7 | Gm7 | C7sus4 C7',
        melody: 'F5:3 E5 D5:2 A5:2 | Bb5:2 A5 G5 F5:2 D5:2 | G5:2 Bb5:2 D6:3 C6 | Bb5:2 G5:2 E5:4 | E5:2 A5:2 C6:3 A5 | A5:2 F5:2 D5:2 F5:2 | G5:2 Bb5:2 D6:2 F6:2 | E6:3 D6 C6:4',
        counter: 'A4:8 | D5:8 | Bb4:8 | G4:8 | C5:8 | A4:8 | Bb4:8 | G4:4 E4:4',
        play: ALL
      }
    },
    form: ['A', 'B'],
    // 生徒会室（最後の階）：ト短調の速い 4 拍子。バイオリンの旋律・チェンバロの速い分散和音。気位の高い、生徒会長の曲
    boss: {
      lead: { inst: 'violin', gain: 0.07, pan: 0.1 },
      counter: null,
      pad: { inst: 'strings', gain: 0.014 },
      comp: null,
      arp: { inst: 'harpsi', gain: 0.07, oct: 0, pattern: [0, 1, 2, 1, 3, 2, 1, 2, 0, 1, 2, 1, 3, 2, 1, 0] },
      bass: { inst: 'round', gain: 0.08, pattern: [[0, 'r', 3], [3, 'r', 3], [6, 'f', 2], [8, 'r', 4], [12, 'f', 4]] },
      drums: { style: 'castle', gain: 0.6 },
      reverb: 0.32, echo: null,
      sections: {
        A: {
          chords: 'Gm | Ebmaj7 | Cm7 | D7sus4 | Gm | Bb | Cm7 | D7',
          melody: 'G5:2 Bb5:2 D6:3 C6 | D6:2 Bb5:2 G5:4 | C6:2 Eb6:2 D6 C6 Bb5:2 | A5:3 G5 D5:4 | D6:2 G6:2 A6 Bb6 A6:2 | F6:2 D6:2 Bb5:2 A5:2 | G5:2 Bb5:2 C6:2 Eb6:2 | D6:6 A5:2',
          play: ALL
        },
        B: {
          chords: 'Ebmaj7 | F | Gm | Dm/F | Ebmaj7 | Cm7 | Cm/Eb | D7sus4',
          melody: 'G6:3 F6 Eb6:2 D6:2 | C6:2 F6:2 A6:4 | Bb6:3 A6 G6:4 | F6:2 D6:2 A5:4 | Bb5:2 Eb6:2 G6:2 Bb6:2 | G6:3 Eb6 C6:2 G5:2 | G6:2 Eb6:2 C6:2 D6:2 | D6:8',
          play: ALL
        }
      },
      form: ['A', 'B']
    }
  }
};
