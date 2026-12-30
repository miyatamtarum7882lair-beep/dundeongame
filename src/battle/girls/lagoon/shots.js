// File: src/battle/girls/lagoon/shots.js
// 水の都の子が投げた小物が、当たったとき（2026-12-30。弾の表は data/lagoonShots.js。飛ばす・当てるしくみは battle/combatShots.js）
//   どの弾も、我慢を減らして濃くするのは同じ。ここは、その子だけの「おまけ」。いつもの性質か、看板とつながるものを 1 つだけ
//   長い演出・数えるもの・選ぶものは足さない（この都の決まり。data/lagoonGirls.js の頭）
import { climbOk } from '../../../dungeon/levels.js';
import { LAGOON_SHOT_FX as FX } from '../../../data/lagoonShots.js';
import { behindHero } from '../common.js';
import { say, over, busy, healGirl, turnOf, heroOf, distTo, kitOf, note, rayTo, openFor } from './common.js';
import { paint, bloom, setRouge } from './shore.js';
import { callCrew } from './bridge.js';

export const LAGOON_SHOT_HOOKS = {
  /** マカロン：甘さで、さらに濃くなる */
  sweetsBunny: { shotHit() { this.addDensity(FX.sweetsBunny.density, { noMpCut: true }); } },

  /** 靴：背中から当たると、いつもの性質と同じだけ、重い */
  shoeCat: {
    shotHit(e, s) {
      if (!behindHero(this, e)) return;
      this.gimmickDrain(e, FX.shoeCat.mpRate * (kitOf(this, 'shoeCat').backMul - 1) * (s?.power ?? 1), 'foot', '靴とばし', { noFinish: true, soft: true });
      over(this, e, '……うしろ、がら空き', { size: 14 });
    }
  },

  /** ひつじ：ふかふかで、力が抜ける */
  beddingOnee: { shotHit(e) { this.handleEvents(this.conditions.addStatus('limp', FX.beddingOnee.limp), e, null); } },

  /** パフ：落ちた所に、粉が残る（当たっても、外れても。看板の粉と同じもの） */
  powderImp: { shotLand(e, s) { if (!s.blockAt) this.lagoonMark(e, 'powder', [{ x: s.tx, y: s.ty }], FX.powderImp.dustTurns); } },

  /** 宝石の光：照らした先へ、つぎは宝石が落ちてくる（看板を選びやすくなる） */
  jewelSeer: { shotHit(e) { e.seerUntil = turnOf(this) + FX.jewelSeer.turns; } },

  /** こうもり：紅の跡がつく（もう付いていれば、のびる）。彼女も、少し治る */
  rougeVampire: {
    shotHit(e) {
      setRouge(this, e, FX.rougeVampire.turns);
      healGirl(this, e, FX.rougeVampire.heal);
    }
  },

  /** 巻き尺：巻きとりながら、彼女のほうが近づいてくる */
  tapeCat: {
    shotHit(e) {
      const h = heroOf(this), map = this.exp.map;
      if (busy(this) || distTo(this, e) <= 1 || e.stunTurns > 0) return;
      let to = null, x = e.tx, y = e.ty;
      for (const t of rayTo(map, e, h, FX.tapeCat.steps)) {
        if (!openFor(this, e, t.x, t.y) || !climbOk(map, x, y, t.x, t.y)) break;
        to = t; x = t.x; y = t.y;
      }
      if (to) this.walkUnitTo(e, to.x, to.y, { stepSec: 0.09, maxSec: 0.3 });
    }
  },

  /** ボタン：彼女のほうを向かされる */
  windupLady: {
    shotHit(e) {
      const h = heroOf(this), dx = Math.sign(e.tx - h.tx), dy = Math.sign(e.ty - h.ty);
      if (busy(this) || !(dx || dy) || (h.dir?.dx === dx && h.dir?.dy === dy)) return;
      h.setDir(dx, dy);
      note(this, 'こちらを、向かされた', this.theme(e).main);
    }
  },

  /** マニキュア：塗りたてが、1 回ぶん増える（看板と同じもの。上限も同じ） */
  nailArtist: { shotHit(e) { paint(this, e, Math.min(kitOf(this, 'nailArtist').wetHits, (this.nailWet?.left ?? 0) + FX.nailArtist.hits)); } },

  /** うきわ：目印になる。合図の届く子のうち、いちばん近い 1 人が詰めよる。つづけて当たると、2 人が 2 歩ずつ */
  ferryCaptain: {
    shotHit(e) { if (!busy(this)) callCrew(this, e, FX.ferryCaptain.steps, 1); },
    shotStreak(e) { if (!busy(this) && callCrew(this, e, FX.ferryCaptain.streakSteps, FX.ferryCaptain.streakN)) say(this, e, 'depart'); }
  },

  /** 薔薇：受けとると、帽子の薔薇が 1 輪ふえる */
  roseWitch: { shotHit(e) { bloom(this, e, FX.roseWitch.roses); } },

  /** ブーケ：受けとった手が、弱くなる */
  wrapBunny: { shotHit() { this.gainWeakness('hand', FX.wrapBunny.weakPct, { delay: 0.5 }); } },

  /** ウインク：目が合って、見とれる */
  railingGal: { shotHit(e) { this.handleEvents(this.conditions.addStatus('gazeLocked', FX.railingGal.gaze), e, null); } },

  /** 花まり：匂いがついて、しばらく足が速い */
  flowerWolf: { shotHit(e) { e.keenUntil = turnOf(this) + FX.flowerWolf.turns; } },

  /** 月の輪：彼女のほうへ、1 マス引き寄せられる（看板の手まねきの、小さいもの） */
  parasolSuccubus: { shotHit(e) { if (!busy(this) && distTo(this, e) > 1) this.pullHeroToward(e, FX.parasolSuccubus.pull); } }
};
