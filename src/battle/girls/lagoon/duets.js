// File: src/battle/girls/lagoon/duets.js
// 水の都の組み合わせ「重ね看板」（2026-12-30。docs/new-girls-3/combos.md・battle/combatLagoonDuo.js）で、いつもの看板と変わるところ
//   ready：重ねられる場面か（must：届くかどうかではなく、相手がいるか。いなければ、予告もしない）／tiles：光るマス／before：光らせる前に、すること／last：ほかの子のあとに弾ける
//   ここに無い子は、いつもの看板のまま（shore.js・bridge.js の strikeReady・strikeTiles）
//   どの関数も、this は Combat、e はその子、units は重ねる子たち（組の並び）
import { chebyshev } from '../../../dungeon/gridMath.js';
import { distTo, heroOf, kitOf, halfOf, rayTo } from './common.js';
import { crew, ribbonLine, tapeCatKit } from './bridge.js';
import { parasolSuccubusKit, rosesOf, nearMirror } from './shore.js';

/** まっすぐ（縦・横・ななめ）に並んでいるか */
const aligned = (c, e) => { const h = heroOf(c), dx = Math.abs(h.tx - e.tx), dy = Math.abs(h.ty - e.ty); return !dx || !dy || dx === dy; };
/** 出航の合図の届く子のうち、近い順に n 人（重ねる二人は除く） */
const boarding = (c, units, n) => {
  const cap = units.find((u) => u.speciesId === 'ferryCaptain');
  return cap ? crew(c, cap).filter((u) => !units.includes(u) && !u.dressed && !u.charging && !u.shore).sort((a, b) => distTo(c, a) - distTo(c, b)).slice(0, n) : [];
};

/** どの組でも同じ：採寸の猫メイドは、まっすぐに並んでいなくても、駆けぬけてくる */
const ANY = {
  tapeCat: {
    ready(e) { return distTo(this, e) <= kitOf(this, 'tapeCat').dashLen; },
    tiles(e) { return aligned(this, e) ? tapeCatKit.strikeTiles.call(this, e) : rayTo(this.exp.map, e, heroOf(this), kitOf(this, 'tapeCat').dashLen); }
  }
};

/** data/lagoonCombos.js の duet.twist ごと */
const TWIST = {
  // 贈り物の仕上げ：リボンが 2 本
  ribbons: { wrapBunny: { tiles() { return Array.from({ length: Math.max(2, kitOf(this, 'wrapBunny').ribbonN) }, (_, k) => ribbonLine(this, k)).flat(); } } },
  // おめかしして、ご乗船：船長の合図で詰めよる子が、みんなおめかし（次の番は、2 回動く）
  dress: {
    ferryCaptain: { last: true },   // 先に合図で動かすと、おめかしの光から出てしまう
    windupLady: {
      must: true,
      ready(_e, units) { return boarding(this, units, 1).length > 0; },
      tiles(e, units) {
        const list = boarding(this, units, this.duetCfg()?.dressN ?? 3);
        e.dressing = list.map((u) => u.id);
        return list.map((u) => ({ x: u.tx, y: u.ty }));
      }
    }
  },
  // ワゴンの踏み台：狼が、ワゴンを踏み台にして、遠くから跳ぶ
  far: { flowerWolf: { ready(e, _units, D) { const d = distTo(this, e); return d >= 2 && d <= (D.farLen ?? 6); } } },
  // 粉と花びら：薔薇がまだ咲いていなくても、花びらの帯が 3 本
  bands: { roseWitch: { before(e) { e.roses = Math.max(rosesOf(this, e), kitOf(this, 'roseWitch').roseMax); } } },
  // 夜会のしたく：手まねきの弧に、吸血鬼が待っている（水鏡のとなりは、自分が映らないので避ける）
  bite: {
    rougeVampire: {
      ready(e) { return distTo(this, e) <= 2 * kitOf(this, 'rougeVampire').flyLen; },
      tiles(_e, units) {
        const host = units.find((u) => u.speciesId === 'parasolSuccubus');
        return host ? parasolSuccubusKit.strikeTiles.call(this, host).filter((t) => !nearMirror(this.exp.map, t.x, t.y)) : [];
      }
    }
  },
  // 天蓋とヴェール：薄布のぶん、カーテンが 1 マス広い
  veil: {
    beddingOnee: {
      ready(e) { return distTo(this, e) <= kitOf(this, 'beddingOnee').reach + 1; },
      tiles(e) { return halfOf(e, heroOf(this), kitOf(this, 'beddingOnee').reach + 1); }
    }
  }
};

/** その子の、変わるところ（無ければ null） */
export const duetPartOf = (D, id) => TWIST[D?.twist]?.[id] ?? ANY[id] ?? null;
/** おめかしした子が、主人公のとなりまで来たか（合図だけの組「おめかしして、ご乗船」が決まったか） */
export const boarded = (c) => c.exp.units.some((u) => u.kind === 'enemy' && u.hp > 0 && u.dressed && chebyshev(u.tx, u.ty, heroOf(c).tx, heroOf(c).ty) <= 1);
