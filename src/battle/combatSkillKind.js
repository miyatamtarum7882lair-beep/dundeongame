// File: src/battle/combatSkillKind.js
// Combat のメソッド群：技の種類ごとの見せ方（2026-12-01。data/skillKinds.js・docs/skill-kinds.md）
//   ・技を構えたとき：その子の頭の上に、種類の札（【結界】【封印】など）と、種類の色の輪
//   ・封印（sealHero から）：鎖と札が主人公に巻きつき、錠が下りる。専用の音（sealLock）
//   ・結界（placeBarrier から）：壁のマスから光の柱が立ちのぼり、主人公のまわりに輪。専用の音（barrierRise）
//   ・多段の技（balance.multiHit）：当たりの途中でも、部位ごとの一時状態が付く（前は、技の終わりに 1 回だけ）
import { skillKindOf } from '../data/skillKinds.js';

// 多段の技の途中で付く一時状態（部位ごと。同じ技の中では、同じものは 2 度付けない）
const MID_POOL = {
  mouth: ['gazeLocked', 'manaLeak', 'weakExposed'],
  bust: ['gazeLocked', 'handLed', 'weakExposed'],
  hip: ['footTamed', 'gazeLocked', 'limp'],
  hand: ['manaLeak', 'handLed', 'weakExposed'],
  foot: ['footTamed', 'limp', 'handLed'],
  all: ['gazeLocked', 'manaLeak', 'handLed']
};
// マップの上で、技に使う部位の高さ（体の中心からの px。口は頭から）。charmPartFx
const PART_Y = { bust: -30, hip: -4, thigh: 8, foot: 22, hand: -14 };
// 部位ごとに、そこから立ちのぼる粒
const PART_SHAPES = { bust: ['heart', 'heart', 'star'], hip: ['heart', 'petal'], thigh: ['heart', 'star'], foot: ['star', 'heart'], hand: ['star', 'heart'], mouth: ['lips', 'heart'], all: ['heart', 'star', 'petal'] };

// 構えたときに札を出す種類（攻撃・ふつうの技は出さない）
const BADGE_KINDS = new Set(['barrier', 'domain', 'seal', 'tempt', 'drain', 'ranged', 'move', 'ultimate', 'clone', 'swap', 'place', 'call', 'stance', 'bless']);

export const skillKindMethods = {
  /** その技で、チャームポイントの絵（押し当て・絵の上の数字）を出すか（結界は出さない） */
  skillShowsCharm(skillId) {
    return skillKindOf(skillId).charm !== false;
  },

  /**
   * 技を出した（onStageStart。2026-12-01）：その子の、技に使う部位がふわっと光る（マップの上のドット絵で、どこで責めてくるかが分かる）。
   *   部位の位置に、その子の色の輪と、やわらかい光・立ちのぼる粒。結界の技（チャームポイントを出さない技）では出さない。点滅はさせない
   */
  charmPartFx(e, attr, { big = false } = {}) {
    if (!e || !attr || !this.exp?.map?.isVisible?.(e.tx, e.ty)) return;
    const b = this.body(e);
    const th = this.theme(e);
    const parts = attr === 'all' ? ['bust', 'hip', 'mouth'] : [attr];
    parts.forEach((p, i) => {
      const x = b.x + (attr === 'all' ? (i - 1) * 6 : 0);
      const y = p === 'mouth' ? this.head(e).y + 10 : b.y + (PART_Y[p] ?? -10);
      const d = 0.08 * i;
      this.fx({ type: 'ring', delay: d, x, y, r: big ? 32 : 22, squash: 0.75, color: th.main, width: 3, alpha: 0.85, life: 0.7, glow: true });
      this.fx({ type: 'ring', delay: d, x, y, r: big ? 18 : 12, color: '#fff0f7', fill: true, alpha: 0.45, life: 0.65, glow: true });
      this.fx({ type: 'burst', delay: d + 0.05, x, y, shapes: PART_SHAPES[p] ?? ['heart'], colors: [th.main, '#ffffff', th.glow ?? '#ffd6ec'], count: big ? 10 : 6, speed: [20, 60], size: [3, big ? 7 : 5], life: 0.75, glow: true });
    });
  },

  /** 技を構えた（onStageStart）：種類の札と輪。結界・封印は、専用の前触れと音 */
  skillKindFx(e, skillId) {
    const k = skillKindOf(skillId);
    if (!e || !BADGE_KINDS.has(k.id) || !this.exp?.map?.isVisible?.(e.tx, e.ty)) return;
    const b = this.body(e);
    const hy = this.head(e).y;
    const life = k.id === 'stance' ? 0.7 : 1.3;   // 構え：すぐあとに出る「構え（あと n ターン）」の札と重ならないように、早く消す
    this.fx({ type: 'callout', x: b.x, y: hy - 58, text: `【${k.label}】`, color: k.color, size: k.id === 'barrier' || k.id === 'seal' ? 20 : 15, life, rise: 6 });
    this.fx({ type: 'ring', x: b.x, y: b.y + 26, r: 34, squash: 0.45, color: k.color, width: 3, alpha: 0.85, life: 0.7 });
    if (k.id === 'barrier') {
      // 結界：足もとに水色の魔法陣が開き、光の粒が上へ
      this.fx({ type: 'glyph', x: b.x, y: b.y + 30, r: 52, color: k.color, sub: '#ffffff', mark: 'heartLine', spin: 2.2, life: 1.2 });
      this.fx({ type: 'burst', x: b.x, y: b.y + 10, shapes: ['dot', 'heartLine'], colors: [k.color, '#ffffff'], count: 14, speed: [30, 90], size: [3, 6], life: 1.0, gravity: -120, glow: true });
      this.emit('se', { id: 'barrierRise', tx: e.tx, ty: e.ty, gain: 0.55, params: { pre: true } });
    } else if (k.id === 'seal') {
      // 封印：その子の手もとに、札と鎖が浮かぶ
      this.fx({ type: 'glyph', x: b.x, y: b.y + 30, r: 46, color: k.color, sub: '#ffffff', mark: 'talisman', spin: -1.6, life: 1.2 });
      this.fx({ type: 'swirl', x: b.x, y: hy + 10, shapes: ['chain', 'talisman'], colors: [k.color, '#ffffff'], count: 8, r0: 50, r1: 18, turns: 0.8, life: 0.9, size: [6, 9], glow: true });
    }
  },

  /** 封印された（sealHero から）：鎖と札が巻きつき、錠が下りる */
  sealFx({ turns, items = false, color = '#b49bff' } = {}) {
    const hero = this.exp?.hero;
    if (!hero) return;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const now = this.exp.turnCount ?? 0;
    if (this.sealFxTurn === now) return;   // 同じターンに重ねて封じられても、演出は 1 回
    this.sealFxTurn = now;
    this.fx({ type: 'wash', color: '#5a2d9c', alpha: 0.3, mode: 'edge', life: 1.2, inSec: 0.05 });
    this.fx({ type: 'swirl', x: hb.x, y: hb.y - 24, shapes: ['chain', 'chain', 'talisman'], colors: [color, '#e8dcff', '#ffffff'], count: 18, r0: 150, r1: 16, turns: 1.2, life: 0.8, size: [7, 11], glow: true });
    this.fx({ type: 'glyph', delay: 0.5, x: hb.x, y: hb.y + 30, r: 70, color, sub: '#ffffff', mark: 'talisman', spin: -0.8, life: 1.8 });
    this.fx({ type: 'ring', delay: 0.6, x: hb.x, y: hb.y - 20, r: 70, color, width: 6, alpha: 0.95, life: 0.5 });
    this.fx({ type: 'burst', delay: 0.62, x: hb.x, y: hb.y - 24, shapes: ['chain', 'dot'], colors: [color, '#ffffff'], count: 12, speed: [40, 110], size: [5, 8], life: 0.6, glow: true });
    this.fx({ type: 'callout', delay: 0.55, x: hb.x, y: hy - 96, text: '封 印', color, size: 40, life: 1.6, wobble: 0.05 });
    this.fx({ type: 'callout', delay: 0.8, x: hb.x, y: hy - 60, text: `${items ? 'スキルとアイテム' : 'スキル'}が使えない（${turns} ターン）`, color: '#e8dcff', size: 16, life: 1.8 });
    this.fx({ type: 'shake', delay: 0.6, power: 0.5 });
    this.emit('se', { id: 'sealLock', gain: 1 });
    this.emit('anim', { unit: hero, tag: 'guard', delay: 0.6, sec: 0.7 });   // 鎖で、腕を固められる（2026-12-26）
    // 2026-12-21：もっと分かりやすく。鎖が四方から主人公へ走る・紫の輪が 3 つ・スキルの枠に錠が落ちる（HUD。src/app の 'heroSealHud'）
    for (const [i, [ax, ay]] of [[-1, -1], [1, -1], [-1, 1], [1, 1]].entries()) {
      this.fx({ type: 'flow', delay: 0.08 * i, from: { x: hb.x + ax * 190, y: hb.y - 24 + ay * 120 }, to: { x: hb.x, y: hb.y - 24 }, shapes: ['chain', 'chain', 'dot'], colors: [color, '#e8dcff'], count: 10, size: [6, 10], life: 0.45, spread: 4, glow: true });
    }
    for (let i = 0; i < 3; i++) this.fx({ type: 'ring', delay: 0.62 + 0.12 * i, x: hb.x, y: hb.y - 20, r: 46 + 26 * i, color: i === 1 ? '#ffffff' : color, width: 5 - i, alpha: 0.9 - 0.2 * i, life: 0.5 });
    this.fx({ type: 'wash', delay: 0.6, color: '#5a2d9c', alpha: 0.34, mode: 'edge', life: 1.6, inSec: 0.05 });
    this.emit('se', { id: 'sealSlam', delay: 0.6, gain: 1 });
    this.emit('heroSealHud', { phase: 'on', turns, delay: 0.6 });
  },

  /** 結界が張られた（placeBarrier から）：壁のマスから、順に光が立ちのぼる（waits：1 枚ごとの秒。壁の絵も同じ順に伸びる。ui/gimmickView.js）・主人公のまわりの輪 */
  barrierFx(e, s, tiles, waits = []) {
    const hero = this.exp?.hero;
    if (!hero || !tiles?.length) return;
    const th = this.theme(e);
    const col = '#9fe3ff';
    const T = this.B.tile.size;
    const hb = this.body(hero);
    tiles.forEach((t, i) => {
      const p = this.body({ tx: t.x, ty: t.y });
      this.fx({ type: 'burst', delay: waits[i] ?? 0.05 * i, x: p.x, y: p.y + 20, shapes: ['dot', 'heartLine'], colors: [col, th.main, '#ffffff'], count: 8, speed: [10, 40], size: [3, 6], life: 1.1, gravity: -260, glow: true });
    });
    const last = Math.max(0, ...waits);
    const r = s.shape === 'cage' ? ((s.r ?? 1) + (this.B.gimmick?.cageRadiusAdd ?? 0) + 0.5) * T : T * 1.2;
    this.fx({ type: 'ring', delay: 0.15, x: hb.x, y: hb.y + 20, r, squash: 0.5, color: col, width: 6, alpha: 0.9, life: 1.0 });
    this.fx({ type: 'ring', delay: 0.15 + last, x: hb.x, y: hb.y + 20, r: r * 1.12, squash: 0.5, color: th.main, width: 4, alpha: 0.8, life: 0.8 });   // 閉じた
    this.fx({ type: 'wash', color: col, alpha: 0.18, mode: 'edge', life: 1.1, inSec: 0.08 });
    this.fx({ type: 'callout', delay: 0.1, x: hb.x, y: this.head(hero).y - 120, text: '結 界', color: col, size: 40, life: 1.5, wobble: 0.04 });
    this.emit('se', { id: 'barrierRise', tx: hero.tx, ty: hero.ty, gain: 1 });
  },

  /**
   * 多段の技（stageHitBody から）：当たりの途中でも、部位ごとの一時状態が付く。
   *   技の当たりを perHits 回ごとに区切った節目（最後の当たりは除く。最後は攻撃の向きの効果）で、chance の確率。1 回の技で maxPerSkill まで
   */
  multiHitDebuff(e, pl, index, count) {
    const M = this.B.multiHit;
    if (!M || count < (M.minHits ?? 4) || index >= count - 1 || !e) return false;
    if (pl.blocked || pl.flags?.gentle || this.bound || this.defeated || this.solo || this.climax?.isClimax?.()) return false;
    const n = Math.min(M.maxPerSkill ?? 2, Math.floor(count / (M.perHits ?? 3)));
    if (n <= 0) return false;
    const marks = Array.from({ length: n }, (_, j) => Math.round(count * (j + 1) / (n + 1)) - 1);
    if (!marks.includes(index) || Math.random() >= (M.chance ?? 0.45)) return false;
    const pool = MID_POOL[pl.attr] ?? MID_POOL.all;
    pl.midDebuffs ??= [];
    const left = pool.filter((id) => !pl.midDebuffs.includes(id) && !this.conditions.has(id));
    const id = left.length ? left[Math.floor(Math.random() * left.length)] : null;
    if (!id) return false;
    pl.midDebuffs.push(id);
    this.handleEvents(this.conditions.addStatus(id, M.turns ?? 1), e, pl.skillId);
    const hb = this.body(this.exp.hero);
    this.fx({ type: 'ring', x: hb.x, y: this.head(this.exp.hero).y + 4, r: 26, color: this.theme(e).main, width: 3, alpha: 0.8, life: 0.4 });
    return true;
  }
};
