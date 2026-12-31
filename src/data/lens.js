// File: src/data/lens.js
// マップのレンズ（2026-12-24）：遠くのピントぼけと、灯りのにじみ。見た目だけの表（強さ・数値には関わらない）。描くのは ui/lens.js
//   はじめは草原の森と、繁華街の雨の裏通りだけの試作。いまは、全部のマップと拠点。マップの名前は、天候・時刻・光の表（data/atmosphere.js の ATMOS）と同じ
//   設定の「遠くのぼけと灯りのにじみ」（settings.mapLens）で切れる
//
//   far：主人公から、奥へ何マスまでを、くっきり描くか（そこから 1 マスで、ぼけ始める）
//   soft・deep：ぼけの強さ（画面の画素）。soft は、ぼけ始めの所・deep は、地平の近く
//   spark：遠くの灯りを、光の玉として残す強さ（0〜1）
//   bloom：灯りのにじみの強さ（0〜1）。gate：どれくらい明るい所から、にじむか（色を何回かけ合わせるか。多いほど、明るい所だけ）
//   vivid：色の濃い灯り（ネオン）も光らせる。無ければ、白っぽい明るさだけを見る（森の桃色の木は、光らせない）
//   wide：広いにじみの割合（狭いにじみに足す）
import { atmosKeyOf } from './atmosphere.js';

/** 外：空と遠くの景色が見える。6 マス先から、しっかりぼかす */
const OUT = { far: 6, soft: 2, deep: 3.6, spark: 0.4, bloom: 0.7, gate: 3, wide: 0.7 };
/** 部屋の中：奥の壁が近い。7 マス先から、うすくぼかす（奥の部屋の様子は、だいたい分かる） */
const IN = { far: 7, soft: 1.5, deep: 2.6, spark: 0.4, bloom: 0.6, gate: 3, wide: 0.7 };
const out = (o) => ({ ...OUT, ...o });
const inn = (o) => ({ ...IN, ...o });

/** ステージ → マップ（_ は、名前の無いマップ） */
export const LENS = {
  isle: { _: out({ far: 40, soft: 1, deep: 1, bloom: 0.35, gate: 4 }), gallery: inn({ far: 40, soft: 1, deep: 1, bloom: 0.35, gate: 4 }) },   // gallery：面影の間（像の顔は、奥の列まで、くっきり）。拠点の浮島：遠くはぼかさない（島の端の門まで、くっきり。2026-12-28）。灯りのにじみだけ
  dungeon: { _: inn(), stone: inn(), prison: inn(), bath: inn({ bloom: 0.5 }), library: inn(), aqueduct: inn({ far: 8, bloom: 0.65 }), fungus: inn({ far: 8, soft: 1.7, bloom: 0.8 }), boss: inn({ far: 8 }) },
  meadow: {
    _: out(), meadow: out(), forest: out({ soft: 2.2, deep: 4, spark: 0.35 }), riverside: out(), flowerField: out({ bloom: 0.6 }), windmill: out({ far: 8, soft: 1.8, deep: 3.2 }), ruins: out(), boss: out({ far: 7 })
  },
  district: {
    _: out(), plaza: out({ spark: 0.5, bloom: 0.75, vivid: true }), rain: out({ spark: 0.7, bloom: 1, gate: 2, wide: 0.8, vivid: true }), slum: out({ spark: 0.5 }), arcade: out({ far: 8, spark: 0.4, bloom: 0.65, vivid: true }), rooftop: out({ far: 8, spark: 0.6, bloom: 0.8, vivid: true }),
    club: inn({ spark: 0.6, bloom: 0.85, gate: 2, vivid: true }), tavern: inn({ bloom: 0.7 }), casino: inn({ far: 8, bloom: 0.7 })
  },
  mansion: {
    _: inn(), hall: inn(), bath: inn({ bloom: 0.5 }), shrine: out(), lab: inn({ bloom: 0.5 }), library: inn({ bloom: 0.5 }), garden: out(), greenhouse: inn({ bloom: 0.4 }),
    ballroom: inn(), music: inn(), chapel: inn({ bloom: 0.7 }), punish: inn({ bloom: 0.5 }), kitchen: inn({ bloom: 0.5 }), laundry: inn({ bloom: 0.5 }), portrait: inn(), clock: inn({ bloom: 0.5 }),
    dining: inn(), dorm: inn(), throne: inn({ far: 8 })
  },
  brothel: {
    _: inn(), gate: out(), servants: inn({ bloom: 0.5 }), academy: inn({ bloom: 0.5 }), greatHall: inn({ far: 8 }), gallery: inn({ bloom: 0.5 }), milkery: inn(), overlook: inn({ bloom: 0.5 }),
    corridor: inn(), mirrorHall: inn({ bloom: 0.5 }), throne: inn({ far: 8 })
  },
  east: { _: out(), onsen: out(), inn: inn({ bloom: 0.5 }), apothecary: out(), sakura: out({ bloom: 0.6 }), lakeside: out(), pavilion: out({ far: 7 }), bamboo: out({ bloom: 0.55 }), festival: out({ far: 7, bloom: 0.6 }) },
  academy: {
    _: out(), classWing: inn({ bloom: 0.5 }), clinicLab: inn({ bloom: 0.5 }), gymField: out(), poolBeach: out({ bloom: 0.6 }), canteen: inn({ bloom: 0.5 }), bookMusic: inn({ bloom: 0.5 }),
    dormShrine: out(), councilRoom: inn({ far: 8, bloom: 0.5 })
  },
  // 水の都：向こう岸の子と花が、いつもはっきり見えるように、遠くまでぼかさない（2026-12-30）
  lagoon: {
    _: out({ far: 12, bloom: 0.6 }),
    ...Object.fromEntries(['lilyGarden', 'floatMarket', 'canalRow', 'fountainCourt', 'glassHouse', 'boatInn'].map((id) => [id, out({ far: 12, bloom: 0.6 })])),
    moonPalace: out({ far: 14, bloom: 0.6 })
  }
};

/** そのマップのレンズ。無ければ null */
export function lensSpecOf(map) {
  const [st, id] = atmosKeyOf(map) ?? [];
  return st ? LENS[st]?.[id] ?? LENS[st]?._ ?? null : null;
}

/**
 * ぼかす行と、その強さ：[行, 濃さ] の一覧（奥から）。hy：主人公の行（歩いているあいだは小数）
 *   その行を描く直前に、それまで描いた物（奥の行）を、ぼかす。濃さは、行をまたいでも合わせて 1（歩いても、ぼけが急に変わらない）
 */
export function lensRows(spec, hy) {
  const at = hy - (spec.far + 1);
  const r0 = Math.floor(at);
  const f = at - r0;
  return f < 0.02 ? [[r0, 1]] : f > 0.98 ? [[r0 + 1, 1]] : [[r0, 1 - f], [r0 + 1, f]];
}
