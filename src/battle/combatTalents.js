// File: src/battle/combatTalents.js
// Combat のメソッド群：女の子の素質（2026-12-31。data/girlTalents.js・数値は B.talent・説明は docs/skill-web.md 1 章「素質」）
//   ウェブの大きなノードで身につく、見て分かる変化。どの素質も、働いた瞬間に、その子の上に短い言葉が出る
//   言葉は、その階で、その子が、はじめて使ったときだけ（毎ターン働く素質で、画面が文字だらけにならないように）。絵と音は、毎回
import { TALENTS, talentNums } from '../data/girlTalents.js';
import { webTalents } from './skillTree.js';
import { chebyshev } from '../dungeon/gridMath.js';
import { alive, isCopy } from './unitQuery.js';
import { ripples, rise, seen, thread, WHITE } from './indirectFx.js';

const turnOf = (c) => c.exp?.turnCount ?? 0;
const near = (a, b, r) => chebyshev(a.tx, a.ty, b.tx, b.ty) <= r;
/** 毎ターン働く素質：2 回めからは、音を小さく */
const EVERY_TURN = new Set(['swift', 'gather', 'heat']);
/** 手の空いている、ふつうの女の子（分身・眠っている子・檻の中の子は、数えない） */
const ready = (u) => u.kind === 'enemy' && u.hp > 0 && !isCopy(u) && !u.dormant && !u.caged;

export const talentMethods = {
  /** その子の、その素質の段（0：持っていない・1〜3） */
  talentLv(e, id) {
    return e?.kind === 'enemy' && !isCopy(e) && e.speciesId ? webTalents(this.p, e.speciesId, this.B).lv[id] ?? 0 : 0;
  },
  /** その段の数値（持っていなければ null） */
  talentOf(e, id) {
    const lv = this.talentLv(e, id);
    return lv ? talentNums(id, lv, this.B) : null;
  },

  /** 素質が働いた：その子の上に、短い言葉。always：いつも出す（たまにしか起きない素質）／seDelay：音だけの遅れ（文字の時刻は delay のまま） */
  talentPop(e, id, { always = false, text = null, delay = 0, seDelay = delay } = {}) {
    if (!alive(this, e) || !seen(this, e)) return;
    const key = this.floorKey?.() ?? '', said = (e.talentSaid ??= {});
    const first = said[id] !== key;
    said[id] = key;
    const T = TALENTS[id];
    if (T.se) this.emit('se', { id: T.se, tx: e.tx, ty: e.ty, delay: seDelay, gain: first ? 1 : EVERY_TURN.has(id) ? 0.5 : 0.8 });   // 2026-12-31：前は、立ちなおる だけ音があった
    if (!first && !always) return;
    if (text !== '') this.fx({ type: 'callout', delay, x: this.body(e).x, y: this.head(e).y - 46, text: text ?? T.pop, color: this.theme(e).main, size: 18, life: 1.4, rise: 10 });
    if (first) this.emit('log', 'girlNote', { text: `${e.name}の素質「${T.name}」` });
  },

  // ---------------- 動く ----------------
  /** もう 1 歩、寄ってくるか（dungeon/explore/enemyMoves.js の styleMove から。1 歩めのあと） */
  talentStep(e) {
    const N = this.talentOf(e, 'swift');
    if (!N || near(e, this.exp.hero, N.from - 1) || turnOf(this) - (e.swiftAt ?? -Infinity) < N.every) return false;
    e.swiftAt = turnOf(this);
    const from = { x: e.tx, y: e.ty };
    this.later(0.02, () => {
      if (!alive(this, e) || !seen(this, e) || (e.tx === from.x && e.ty === from.y)) return;
      thread(this, this.spot(from.x, from.y), this.spot(e.tx, e.ty), this.theme(e).main, 0, 0.5);
    });
    this.talentPop(e, 'swift');
    return true;
  },
  /** 次の番に、2 回動くか（enemiesAct から。1 回だけ） */
  talentTwice(e) {
    if (!e.againNext) return false;
    e.againNext = false;
    return true;
  },

  // ---------------- 届く・当たる ----------------
  /** 技の射程（enemy/intents.js の skillRangeOf から）：となりでしか使えない技が、離れても届く */
  talentRange(e, r) {
    const N = r === 1 ? this.talentOf(e, 'reach') : null;
    return N ? r + N.add : r;
  },
  /** よけたはずの技が、曲がって当たるか（useSkill.skillResisted から） */
  talentSure(e) {
    const N = this.talentOf(e, 'sure');
    if (!N || turnOf(this) - (e.sureAt ?? -Infinity) < N.every) return false;
    e.sureAt = turnOf(this);
    const hero = this.exp.hero, b = this.body(hero);
    ripples(this, this.spot(hero.tx, hero.ty), this.theme(e).main, { n: 2, r: 62, step: -22, gap: 0.08, life: 0.5, width: 5 });
    this.fx({ type: 'callout', x: b.x, y: this.head(hero).y - 56, text: TALENTS.sure.pop, color: this.theme(e).main, size: 20, life: 1.3, rise: 8 });
    this.talentPop(e, 'sure', { text: 'こっちだよ♡' });
    return true;
  },

  /** 技が当たった（enemy/stageHits.js から） */
  talentSkillHit(e, pl) {
    if (!alive(this, e) || this.defeated || pl.flags?.gentle) return;
    const got = (pl.total?.exp ?? 0) > 0, main = this.theme(e).main;
    const mend = got ? this.talentOf(e, 'mend') : null;
    if (mend && this.talentHeal(e, mend.hpRate)) this.talentPop(e, 'mend');
    const share = got ? this.talentOf(e, 'share') : null;
    if (share) {
      const list = this.exp.units.filter((u) => u !== e && ready(u) && near(u, e, share.r)).slice(0, 4);
      for (const u of list) {
        this.talentHeal(u, share.hpRate);
        u.cheerUntil = Math.max(u.cheerUntil ?? -1, turnOf(this) + share.turns);
        if (seen(this, u)) thread(this, this.upAt(e, 40), this.upAt(u, 40), main, 0.1, 0.7);
      }
      if (list.length) {
        this.talentPop(e, 'share', { always: true });
        if (e.speciesId === 'bustOnee') this.emit('maidReaction', { unit: e, kind: 'share' });
      }
    }
    const mana = this.talentOf(e, 'mana');
    if (mana && this.loseManaFraction(mana.rate, e) > 0) this.talentPop(e, 'mana');
    const again = this.bound || e.againNext ? null : this.talentOf(e, 'again');
    if (again && Math.random() < again.chance) {
      e.againNext = true;
      this.talentPop(e, 'again', { always: true, text: '次は、2 回♡', delay: 0.5 });
    }
  },
  /** その子の HP を戻す（数字と、立ちのぼる粒）。戻った量 */
  talentHeal(u, rate) {
    const n = Math.min(u.maxHp - u.hp, Math.max(1, Math.round(u.maxHp * rate)));
    if (!(n > 0)) return 0;
    u.hp += n;
    if (seen(this, u)) {
      this.fx({ type: 'damage', delay: 0.15, x: this.body(u).x, y: this.head(u).y, text: `+${n}`, style: 'heal' });
      rise(this, u.tx, u.ty, this.theme(u).main, { count: 6 });
    }
    return n;
  },

  // ---------------- 捕まえる ----------------
  /** ほどくのに要る力（combatBind.getRequiredClicks から）。蜜室の「ほどきにくい」とは、大きいほうだけ */
  talentHold(binders) {
    return Math.max(1, ...binders.map((b) => this.talentOf(b.unit, 'hold')?.mul ?? 1));
  },
  /** 捕まった（startBound の終わりから） */
  talentBindStart(e) {
    if (!this.bound || !alive(this, e)) return;
    const hero = this.exp.hero, main = this.theme(e).main;
    if (this.talentLv(e, 'hold')) {
      const f = this.upAt(hero, 26);
      for (let i = 0; i < 2; i++) this.fx({ type: 'ring', delay: 0.18 + 0.12 * i, x: f.x, y: f.y - 14 * i, r: 104 - 12 * i, r1: 40, shrink: true, squash: 0.42, color: i % 2 ? WHITE : main, width: 5, alpha: 0.8, life: 0.55 });
      this.talentPop(e, 'hold', { always: true, seDelay: 0.3 });   // 捕まった音のあと、輪が締まりきるところで
    }
    const call = this.talentOf(e, 'call');
    if (!call) return;
    const list = this.exp.units.filter((u) => u !== e && ready(u) && !u.npcHold && !u.bonding && !u.charging && !this.kitBusy(u) && near(u, hero, call.r) && !near(u, hero, 1)).slice(0, 4);   // 冒険者を吸っている子・看板や大技を構えている子は、そのまま
    for (const u of list) {
      u.lured = true;
      u.noticed = true;
      for (let k = 0; k < call.steps && !near(u, hero, 1); k++) this.exp.stepTowardUnit?.(u, hero);
      u.setDir?.(hero.tx - u.tx, hero.ty - u.ty);
    }
    if (!list.length) return;
    this.exp.refresh?.();
    this.callOutFx(e, list, { word: TALENTS.call.pop, delay: 0.3 });
    this.talentPop(e, 'call', { text: '' });
  },

  // ---------------- 叩かれる ----------------
  /** 主人公の攻撃の通りやすさ（combatElite.damageTakenMul から。予想ダメージも、同じ数で出る） */
  talentGuardMul(u) {
    const N = this.talentOf(u, 'guard');
    return N && (u.guardHits ?? 0) < N.hits ? N.mul : 1;
  },
  /** 「攻撃が通りにくい」の、残りの回数（combatHero.hitsToKill から） */
  talentGuardLeft(u) {
    const N = this.talentOf(u, 'guard');
    return N ? Math.max(0, N.hits - (u.guardHits ?? 0)) : 0;
  },
  /** まだ立ちなおれる子の、立ちなおったあとの HP（立ちなおらないなら 0） */
  talentRiseHp(u) {
    const N = u?.rose ? null : this.talentOf(u, 'rise');
    return N ? Math.max(1, Math.round(u.maxHp * N.hpRate)) : 0;
  },
  /** 叩かれた（onEnemyDamaged から）：「はじめの◯回」を数える */
  talentHurt(e) {
    if (this.talentGuardMul(e) === 1) return;
    e.guardHits = (e.guardHits ?? 0) + 1;
    const b = this.body(e), main = this.theme(e).main;
    this.fx({ type: 'ring', x: b.x, y: b.y - 6, r: 40, r1: 60, color: main, width: 7, alpha: 0.8, life: 0.45 });
    this.fx({ type: 'ring', delay: 0.05, x: b.x, y: b.y - 6, r: 30, r1: 48, color: WHITE, width: 3, alpha: 0.7, life: 0.4 });
    this.talentPop(e, 'guard', { always: true });
  },
  /** 倒れるところだった（killEnemy から）：1 回だけ、立ちなおる。true：倒れない */
  talentRise(e, delay = 0) {
    const back = this.talentRiseHp(e);
    if (!back) return false;
    e.rose = true;
    e.hp = back;
    const b = this.body(e), f = this.spot(e.tx, e.ty), main = this.theme(e).main;
    ripples(this, f, main, { n: 3, r: 40, step: 26, delay: delay + 0.1, gap: 0.12, life: 0.7, width: 5 });
    rise(this, e.tx, e.ty, main, { delay: delay + 0.1, shapes: ['heart', 'petal', 'dot'], count: 16, life: 1.3 });
    this.fx({ type: 'damage', delay: delay + 0.25, x: b.x, y: this.head(e).y, text: `+${e.hp}`, style: 'heal' });
    this.talentPop(e, 'rise', { always: true, delay: delay + 0.2 });
    return true;
  },

  // ---------------- ターンの終わり・果てたあと ----------------
  /** ターンの終わりに 1 回（combatGimmick から）：こぼれを集める・濃くなっていく */
  talentTurn() {
    if (this.bound || this.solo || this.defeated) return;
    const hero = this.exp.hero;
    for (const e of [...this.exp.units]) {
      if (!ready(e) || !near(e, hero, 12)) continue;
      const G = this.talentOf(e, 'gather');
      if (G) {
        const s = (this.spills?.() ?? []).filter((x) => x.kind !== 'mana' && !this.spillLocked?.(x) && chebyshev(x.x, x.y, e.tx, e.ty) <= G.r).sort((a, b) => chebyshev(a.x, a.y, e.tx, e.ty) - chebyshev(b.x, b.y, e.tx, e.ty))[0];
        if (s) {
          if (seen(this, e)) thread(this, this.spot(s.x, s.y), this.upAt(e, 30), this.theme(e).main, 0, 0.5);
          this.spillPick(e, s);
          this.talentPop(e, 'gather');
        }
      }
      const H = near(e, hero, 1) ? this.talentOf(e, 'heat') : null;
      if (H) {
        this.addDensity?.(H.density);
        const b = this.body(hero);
        this.fx({ type: 'cloud', from: { x: b.x, y: b.y - 10 }, colors: [this.theme(e).main, '#ffd6ec'], count: 5, r: [14, 40], life: 1.1, alpha: 0.28 });
        this.talentPop(e, 'heat');
      }
    }
  },
  /** 果て終わった（combatWebCore.webCoreClimaxEnd から。e：果てさせた子） */
  talentClimaxEnd(e) {
    const N = alive(this, e) && !this.defeated ? this.talentOf(e, 'pluck') : null;
    if (!N || Math.random() >= N.chance || !this.absorbHeroNode(e, { talk: 0 })) return;
    this.talentPop(e, 'pluck', { always: true });
  }
};
