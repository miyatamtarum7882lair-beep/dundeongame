// File: src/battle/signature/base.js
// 決め技の土台：始める・目覚め・強さ・番
import { treeComplete } from '../skillTree.js';
import { AWAKE_GOLD } from './common.js';
import { chebyshev } from '../../dungeon/gridMath.js';
import { signatureTraitsOf } from '../../data/signatures.js';
import { eventHostOf } from '../girls/girlEvent.js';
import { pickLine } from '../../core/util.js';

const SIG_KINDS = new Set(['strike', 'terrain', 'push', 'dark', 'declare', 'present']);

export const signatureBaseMethods = {
  // ---------- 状態 ----------
  /** 階の始め（resetGimmicks から） */
  sigReset() {
    if (this.exp) {
      this.exp.strikes = [];
      this.exp.terrain = [];
    }
    this.declare = null;
    this.darkTurns = 0;
  },

  /** その子の力が目覚めているか（演出が豪華になる） */
  sigAwake(e) {
    return Boolean(e && e.kind === 'enemy' && treeComplete(this.p, e.speciesId));   // スキルツリーの魔性
  },

  /** 目覚めた子なら、setup.awake の数値に置き換える */
  sigResolve(e, s) {
    return this.sigAwake(e) && s.awake ? { ...s, ...s.awake } : s;
  },

  /** 演出の濃さ（目覚めた子は fxMul 倍） */
  sigFxMul(e) {
    return this.sigAwake(e) ? this.B.signature.awake.fxMul : 1;
  },

  /** 目覚めた子の上乗せ演出：金色の冠と、もう一枚の和音 */
  sigAwakeFlourish(e, text = null) {
    if (!this.sigAwake(e)) return;
    const b = this.body(e);
    const th = this.theme(e);
    this.fx({ type: 'ring', x: b.x, y: b.y + 30, r: 110, squash: 0.45, color: AWAKE_GOLD, width: 7, alpha: 0.9, life: 1.1, glow: true });
    this.fx({ type: 'burst', x: b.x, y: this.head(e).y - 10, shapes: ['star', 'heart'], colors: [AWAKE_GOLD, th.main, '#ffffff'], count: 26, speed: [80, 240], size: [5, 10], life: 1.1, gravity: -30, glow: true });
    this.fx({ type: 'wash', color: th.main, alpha: 0.22, mode: 'edge', life: 0.9, inSec: 0.05 });
    if (text) this.fx({ type: 'callout', delay: 0.15, x: b.x, y: this.head(e).y - 78, text, color: AWAKE_GOLD, size: 17, life: 1.6 });
    this.emit('se', { id: 'sigAwake', tx: e.tx, ty: e.ty, delay: 0.1 });
  },

  ownerOf(id) {
    return this.exp.units.find((u) => u.id === id && u.kind === 'enemy' && u.hp > 0) ?? null;
  },

  /** 主人公が立てる空きマスか（女の子・結界が無い） */
  sigFree(x, y) {
    return this.exp.map.isWalkable(x, y) && !this.exp.unitAt(x, y) && !this.barrierAt?.(x, y);
  },

  // ---------- 技の setup ----------
  /** この仕掛けを、いま使えないか（gimmickSkillBlocked から）。知らない種類は false */
  sigSetupBlocked(e, s) {
    if (!SIG_KINDS.has(s.kind)) return false;
    const S = this.B.signature;
    const hero = this.exp.hero;
    switch (s.kind) {
      case 'strike': {
        if (!this.duetCasting && this.duetLit?.()) return true;   // 重ね看板が光っているあいだは、ほかの子は光を足さない（よけるマスが、なくならないように）
        const groups = new Set(this.strikes().filter((k) => k.owner === e.id).map((k) => k.group));
        return groups.size >= S.strike.maxPerOwner || (s.pattern === 'kit' && this.girlHook('strikeReady', e) === false);   // 届かない・相手がいないときは使わない（水の都の子）
      }
      case 'terrain':
        return this.terrain().some((t) => t.owner === e.id && t.kind === s.terrain);
      case 'push':
        return chebyshev(e.tx, e.ty, hero.tx, hero.ty) > (s.range ?? 1);
      case 'dark':
        return (this.darkTurns ?? 0) > 0;
      case 'declare':
        return Boolean(this.declare) || (e.declareCd ?? -1) > this.exp.turnCount;
      case 'present':
        return (e.presenting?.until ?? -1) >= this.exp.turnCount || chebyshev(e.tx, e.ty, hero.tx, hero.ty) > (s.range ?? 3);
      default:
        return false;
    }
  },

  /** 仕掛けを置く（applySetup から）。知らない種類は null（ほかへ回す） */
  sigSetup(e, s0) {
    if (!SIG_KINDS.has(s0.kind)) return null;
    const s = this.sigResolve(e, s0);
    let ok = false;
    switch (s.kind) {
      case 'strike': ok = this.placeStrike(e, s) > 0; break;
      case 'terrain': ok = this.placeTerrain(e, s) > 0; break;
      case 'push': ok = this.sigPush(e, s); break;
      case 'dark': ok = this.startDark(e, s); break;
      case 'declare': ok = this.startDeclare(e, s); break;
      case 'present': ok = this.startPresent(e, s); break;
      default: break;
    }
    if (ok) this.sigAwakeFlourish(e, '目覚めた力で――♡');
    return ok;
  },

  // ---------- 種族の性質 ----------
  /** 技の威力（gimmickPowerMul から） */
  sigPowerMul(e, def) {
    if (!e || e.kind !== 'enemy') return 1;
    const L = this.B.signature.lure;
    const tr = signatureTraitsOf(e.speciesId);
    let mul = 1;
    if (this.heroOnStage(e)) mul *= this.terrain().find((t) => t.kind === 'stage' && t.owner === e.id)?.powerMul ?? this.B.signature.terrain.stage.powerMul;
    if (def?.category === 'bind') return mul;
    if (tr.edge) {
      if ((e.edge ?? 0) >= L.edgeMax) { e.edgeRelease = true; mul *= 1 + L.edgeReleasePer * L.edgeMax; }
      else mul *= L.edgeHoldMul;
    }
    if (tr.permit) mul *= 1 + L.permitPer * (1 - this.hs.mp / Math.max(1, this.hs.maxMp));
    if (tr.afterglowChase && this.climax?.isAfterglow?.()) mul *= L.afterglowMul;
    if (tr.sync && this.syncReady(e)) mul *= L.syncMul;
    return mul;
  },

  /** 寸止めの子が、まだ溜めている（この技は焦らすだけで、果てさせない）。溜めきって解放する技は false */
  sigEdgeHolding(e) {
    if (!e || !signatureTraitsOf(e.speciesId).edge) return false;
    return (e.edge ?? 0) < this.B.signature.lure.edgeMax && !e.edgeRelease;
  },

  /** 合わせ技：同じ性質の子と二人で、主人公の隣にいる */
  syncReady(e) {
    const hero = this.exp.hero;
    if (chebyshev(e.tx, e.ty, hero.tx, hero.ty) > 1) return false;
    return this.exp.units.some((u) => u !== e && u.kind === 'enemy' && u.hp > 0 && signatureTraitsOf(u.speciesId).sync && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= 1);
  },

  /** 技が当たったあと（gimmickAfterHit から）：寸止めの積もり・絶頂の宣言 */
  sigAfterHit(pl) {
    const { e, def } = pl;
    if (!e || !def || pl.blocked || this.defeated) return;
    const tr = signatureTraitsOf(e.speciesId);
    if (tr.edge && def.category !== 'bind') {
      const L = this.B.signature.lure;
      const b = this.body(e);
      const th = this.theme(e);
      if (e.edgeRelease) {
        e.edgeRelease = false;
        e.edge = 0;
        const hb = this.body(this.exp.hero);
        this.fx({ type: 'wash', color: th.main, alpha: 0.35, mode: 'full', life: 0.9, inSec: 0.04 });
        this.fx({ type: 'callout', x: hb.x, y: this.head(this.exp.hero).y - 100, text: 'がまん、おしまい――解放♡', color: this.sigAwake(e) ? AWAKE_GOLD : th.main, size: 28, wobble: 0.1 });
        this.emit('se', { id: 'sigDeclareFire', gain: 0.8 });
        this.emit('log', 'sigEdgeRelease', { name: e.name });
        this.sigAwakeFlourish(e);
      } else {
        e.edge = Math.min(L.edgeMax, (e.edge ?? 0) + 1);
        this.fx({ type: 'callout', delay: 0.3, x: b.x, y: this.head(e).y - 50, text: `焦らし ${'♥'.repeat(e.edge)}${'♡'.repeat(L.edgeMax - e.edge)}`, color: th.main, size: 15 });
      }
    }
    this.declareTick(e);
  },

  /** 叩かれた（onEnemyDamaged から）：焦らしが 1 つ抜ける・宣言に抗う */
  sigDamaged(e) {
    if (!e) return;
    if ((e.edge ?? 0) > 0) { e.edge -= 1; e.edgeRelease = false; }
    if (this.declare && this.declare.owner === e.id) this.declareResist('hit');
  },

  /** 倒れた（gimmickOnKill から）：その子の予告・地形・宣言を片づける */
  sigOnKill(enemy) {
    if (!this.exp) return;
    this.duetBreak?.(enemy);   // 重ね看板の 1 人が倒れた：みんなの光が消える（combatLagoonDuo.js）
    this.exp.strikes = this.strikes().filter((k) => k.owner !== enemy.id);
    this.exp.terrain = this.terrain().filter((t) => t.owner !== enemy.id || t.kind === 'slick' || t.kind === 'sofa');
    if (this.declare?.owner === enemy.id) this.declare = null;
  },

  /** 敵の番（exploration.actEnemy から）。動いたら true */
  sigAct(e) {
    // 跳び上がっている：降りてくるまで動かない
    if (e.sigCrouch) {
      if (this.strikes().some((k) => k.group === e.sigCrouch.group)) return true;
      e.sigCrouch = null;
    }
    const tr = signatureTraitsOf(e.speciesId);
    if (tr.afterglowChase && this.climax?.isAfterglow?.() && !this.bound && !this.defeated) {
      const hero = this.exp.hero;
      const d = chebyshev(e.tx, e.ty, hero.tx, hero.ty);
      const turn = this.exp.turnCount;
      if (d >= 2 && d <= 3 && (e.chaseReady ?? -Infinity) <= turn && this.exp.map.isVisible?.(e.tx, e.ty)) {
        const spot = this.defeatJoinSpot?.(e);
        if (spot) {
          e.chaseReady = turn + this.B.signature.lure.afterglowDashEvery;
          const from = this.body(e);
          this.walkUnitTo(e, spot.x, spot.y, { stepSec: 0.07, maxSec: 0.25 });   // 駆け寄る（2026-12-08：前は、パッと移っていた）
          e.setDir?.(hero.tx - e.tx, hero.ty - e.ty);
          const th = this.theme(e);
          this.fx({ type: 'flow', from, to: this.spot(spot.x, spot.y, 40), shapes: ['heart', 'dot'], colors: [th.main, '#ffffff'], count: 10, life: 0.3, spanSec: 0.12, arc: 0, size: [4, 8], glow: true });
          this.fx({ type: 'callout', x: this.body(e).x, y: this.head(e).y - 34, text: pickLine(['まだ余韻、残ってるよね……？ もう一回♡', '休ませてあげない……まだ、ふわふわしてるうちに', 'いまなら、すぐとろけちゃうでしょ？', 'ふらふらのうちに、追いついちゃった']), color: this.sigAwake(e) ? AWAKE_GOLD : th.main, size: 18 });
          this.emit('se', { id: 'warning', tx: e.tx, ty: e.ty, gain: 0.7 });
          return true;
        }
      }
    }
    return false;
  },

  // ---------- ターンの終わり ----------
  /** 主人公のターンの終わり（gimmickTurn から）：予告が進んで弾ける・地形が漂う・宣言 */
  sigTurn() {
    if (!this.exp) return;
    const busy = Boolean(this.bound || this.solo || this.defeated);
    const hero = this.exp.hero;
    // 予告
    const fire = [];
    const keep = [];
    // 敵の番に刻まれた予告・置かれた地形は、その番の終わりには進まない（主人公が 1 回動いてから数え始める）
    const turn = this.exp.turnCount;
    const host = eventHostOf(this);   // ほかの子のイベントの最中は、その子以外の予告は止まって待つ（2026-11-23）
    for (const k of this.strikes()) {
      if (!this.ownerOf(k.owner)) continue;
      if (k.born === turn || (host && k.owner !== host.id)) { keep.push(k); continue; }
      k.delay -= 1;
      if (k.delay <= 0) fire.push(k);
      else keep.push(k);
    }
    this.exp.strikes = keep;
    for (const k of fire) this.fireStrike(k, Boolean(this.bound || this.solo || this.defeated));   // 1 つごとに見る：先に弾けた光で捕まったら、残りは当たらない
    if (fire.length) this.exp.strikes = this.strikes().filter((k) => !fire.includes(k));
    if (fire.length) this.duetSettle?.(fire, busy);   // 重ね看板：二人とも当たったか
    // 跳んだままの子（予告が消えた）は降りる
    for (const u of this.exp.units) if (u.sigCrouch && !this.strikes().some((k) => k.group === u.sigCrouch.group)) u.sigCrouch = null;
    // 地形
    const T = this.B.signature.terrain;
    const tl = [];
    for (const t of this.terrain()) {
      if (t.born === turn) { tl.push(t); continue; }
      t.turns -= 1;
      if (t.turns <= 0) { if (t.domain) this.domainCloseFx?.(t); continue; }
      tl.push(t);
      if (!t.cloud) continue;
      if (t.fixed) { if (t.domain) this.domainTurn?.(t, busy); continue; }   // 領域（2026-12-01。combatDomain.js）：漂わない
      // 漂う：中心が主人公へ 1 マス
      const sp = t.kind === 'light' ? T.light.speed : 1;
      for (let i = 0; i < sp; i++) {
        const nx = t.cx + Math.sign(hero.tx - t.cx);
        const ny = t.cy + Math.sign(hero.ty - t.cy);
        if (this.exp.map.isWalkable(nx, ny)) { t.cx = nx; t.cy = ny; }
      }
      if (busy || chebyshev(t.cx, t.cy, hero.tx, hero.ty) > t.r) continue;
      const owner = this.ownerOf(t.owner);
      if (!owner) continue;
      const hb = this.body(hero);
      if (t.kind === 'scent') {
        this.fx({ type: 'cloud', from: { x: hb.x, y: hb.y - 30 }, colors: [t.color, '#ffd6ec'], count: 8, r: [14, 46], life: 1.0 });
        if (Math.random() < (t.temptChance ?? T.scent.temptChance)) {
          this.handleEvents(this.conditions.addStatus('tempted', T.scent.temptTurns), owner, null);
          this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 56, text: pickLine(['いい匂いでしょ……頭、ぼうっとしてきた？', 'ほら、深く吸って……ぼうっとしちゃえ♡', 'においで、とろんってなってる']), color: t.color, size: 17 });
        }
        this.addDensity?.(T.scent.density ?? 0);   // 2026-12-29：霧の中にいるだけでは、我慢も経験値も減らない。体が熱くなって、濃くなる
      } else if (t.kind === 'light') {
        this.handleEvents(this.conditions.addStatus('gazeLocked', T.light.gazeTurns), owner, null);
        this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 56, text: `ライトの中……${owner.name}から、目が離せない`, color: t.awake ? AWAKE_GOLD : '#fff3c0', size: 17 });
        if (t.charm && Math.random() < 0.5) this.sigCharmEffect(owner, t.charm, t.awake);
      }
    }
    this.exp.terrain = tl;
    // 暗闇
    if ((this.darkTurns ?? 0) > 0 && this.darkBorn !== turn) {
      this.darkTurns -= 1;
      if (!this.darkTurns) this.emit('log', 'sigDarkEnd', {});
    }
    // 絶頂の宣言：宣言した子がいない → 消える。離れて耐えた → 抗う
    const d = this.declare;
    if (d && !busy) {
      const owner = this.ownerOf(d.owner);
      if (!owner) this.declare = null;
      else if (chebyshev(owner.tx, owner.ty, hero.tx, hero.ty) > d.range) this.declareResist('far');
    }
  }
};
