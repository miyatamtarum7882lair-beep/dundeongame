// File: src/battle/combatAreas.js
// 2026-11-30：ステージの特別な区画（第 4 段。数値は balance.areas。地形は dungeon/districtTerrains.js）。Combat に mixin で取り込む。
//   地下のクラブ：大ステージ
//     ・ショータイム：ステージに女の子がいて、主人公が show.range マス以内にいると、show.every ターンごとに踊りを見せつける
//       （見とれ・我慢・経験値の濃さ。クラブじゅうの子が気づく）。ステージの上の子は、技が ×powerMul
//     ・舞台に上げられる：主人公がステージに上がると、スポットライトを浴びて、クラブじゅうの子が気づく。上にいるあいだ、こぼれやすく、技を受けやすい
//   雨の裏通り：粘液の溜まり場
//     ・踏むと、ぬちゃっと足を取られる（知らせだけ。動きは止めない）。上にいるターンの終わりに、我慢が削れ、ときどき経験値がこぼれる
//     ・溜まり場の上の子は、技が ×powerMul
//     ・はじめて近づくと、溜まり場から黒い粘液の子が這い出てくる（溜まり場ごとに 1 回）
import { chebyshev } from '../dungeon/gridMath.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { pick } from '../core/util.js';
import { DECO } from '../dungeon/tiles.js';

const SHOW_LINES = [
  'ショータイム♡ ……ほら、目を離しちゃだめ',
  'いちばん前の席だね♡ ……ちゃんと、見てて',
  'みんなが見てる前で、とろけちゃえ♡',
  '見るだけのつもりだったのに……もう、動けないね',
  'ほら、腰の振り、数えてて？ いち、に……♡',
  'お代は、あなたの我慢でいいよ♡',
  '目をそらそうとしたでしょ。……できなかったね'
];
const STAGE_LINES = [
  'あれ？ 舞台に上がっちゃったの？ ……みんな、見て見て♡',
  '主役は、あなた♡ ……みんなの前で、こぼしちゃおっか',
  'スポットライト、似合ってるよ。……恥ずかしい顔まで、よく見える',
  '降りたいなら、降りていいよ？ ……降りられるならね♡',
  'お客さんがいっぱい♡ ……ちゃんと、いいとこ見せてね',
  '自分から上がってきたんだ。……見られたかったの？'
];
const SLIME_LINES = [
  'ぬちゃって、いい音……♡ もう、足、抜けないね',
  'その粘液、わたしのだよ♡ ……ゆっくり、吸ってあげる',
  'ぷはっ♡ ……溜まり場の上で待ってたの、あなたのこと',
  'ねばねば、気持ちいいでしょ？ ……もっと深くまで、おいで',
  '足もとから、ちゅるちゅる吸われてるの、わかる？',
  'ここ、わたしのおうち♡ ……上にいるかぎり、逃がさないよ'
];
const A = (c) => c.B.areas;

export const areaMethods = {
  /** いまの街区と、その区画の情報 */
  areaState() {
    const { d } = this.districtCfg?.() ?? {};
    return d ?? null;
  },

  /** ステージの上か（地下のクラブ） */
  onClubStage(x, y) {
    return this.exp.map?.decoAt?.(x, y) === DECO.CSTAGE;
  },

  /** 粘液の溜まり場の上か（雨の裏通り） */
  onSlime(x, y) {
    return this.exp.map?.decoAt?.(x, y) === DECO.SLIME;
  },

  /** 区画の上にいる子の技の倍率（escalateMul から） */
  areaPowerMul(e) {
    const S = A(this);
    if (!S || !e || e.kind !== 'enemy') return 1;
    let m = 1;
    if (this.onClubStage(e.tx, e.ty)) m *= S.club.show.powerMul;
    if (this.onSlime(e.tx, e.ty)) m *= S.rain.slime.powerMul;
    const hero = this.exp.hero;
    if (hero && this.onClubStage(hero.tx, hero.ty)) m *= S.club.onStage.takenMul;   // 舞台に上げられている：技を受けやすい
    return m;
  },

  /** こぼれる量の上乗せ（spillFrom から） */
  areaSpillAdd() {
    const S = A(this);
    const hero = this.exp.hero;
    if (!S || !hero) return 0;
    if (this.onClubStage(hero.tx, hero.ty)) return S.club.onStage.spillAdd;
    if (this.onSlime(hero.tx, hero.ty)) return S.rain.slime.spillAdd;
    return 0;
  },

  /** 主人公が歩いた（districtStep から） */
  areaStep(x, y) {
    const S = A(this);
    const d = this.areaState();
    if (!S || !d) return;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    if (this.onSlime(x, y)) {
      const p = this.body({ tx: x, ty: y });
      this.fx({ type: 'burst', x: p.x, y: p.y - 4, shapes: ['dot', 'bubble'], colors: ['#3a1236', '#ff4fa3', '#1c0a1a'], count: 12, speed: [40, 110], size: [3, 7], life: 0.6, gravity: 300 });
      this.fx({ type: 'ring', x: p.x, y: p.y - 2, r: 26, squash: 0.45, color: '#ff4fa3', width: 3, alpha: 0.7, life: 0.5 });
      this.emit('se', { id: 'spillSplat', tx: x, ty: y, gain: 0.7, params: { size: 3 } });
      if (!d.slimeWarned) {
        d.slimeWarned = true;
        this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 90, text: '粘液の溜まり場……ぬちゃっ', color: '#ff6fb8', size: 20, life: 1.8 });
        this.emit('log', 'girlNote', { text: '粘液の溜まり場：上にいるターンの終わりに我慢が削れ、ときどき経験値がこぼれる。上にいる子は、技が強い' });
      }
    }
    if (this.onClubStage(x, y) && !d.stageOn) {
      d.stageOn = true;
      this.fx({ type: 'beam', from: { x: hb.x, y: hb.y - 300 }, to: { x: hb.x, y: hb.y }, color: '#fff2a8', width: 30, life: 1.0 });
      this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 100, text: '舞台に、上げられた……', color: '#ff5fd2', size: 22, life: 2.0, wobble: 0.08 });
      this.fx({ type: 'wash', color: '#fff2a8', alpha: 0.18, mode: 'full', life: 0.8, inSec: 0.05 });
      this.emit('se', { id: 'idolSparkle', gain: 0.9 });
      const n = this.districtNoise?.(x, y, S.club.onStage.notice) ?? 0;
      this.emit('log', 'girlNote', { text: `ステージに上がった……スポットライトを浴びて、${n} 人が気づいた（上にいるあいだ、こぼれやすく、技を受けやすい）` });
      const g = this.exp.units.find((u) => u.kind === 'enemy' && u.hp > 0 && chebyshev(u.tx, u.ty, x, y) <= 6);
      if (g) this.later(0.6, () => { if (this.exp.units.includes(g)) this.speak(g, pick(STAGE_LINES)); });
    } else if (!this.onClubStage(x, y)) d.stageOn = false;
  },

  /** ターンごと（districtTurn から） */
  areaTurn() {
    const S = A(this);
    const d = this.areaState();
    if (!S || !d || this.defeated || this.bound) return;
    if (d.terrain === 'club') this.clubShowTurn(d);
    if (d.terrain === 'rain') this.slimeTurn(d);
  },

  /** 大ステージのショータイム */
  clubShowTurn(d) {
    const C = A(this).club.show;
    const st = d.info?.club?.stage;
    const hero = this.exp.hero;
    if (!st) return;
    const cx = st.x + Math.floor(st.w / 2);
    const cy = st.y + Math.floor(st.h / 2);
    if (chebyshev(cx, cy, hero.tx, hero.ty) > C.range) { d.showT = 0; return; }
    const dancers = this.exp.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && this.onClubStage(u.tx, u.ty));
    if (!dancers.length) return;
    d.showT = (d.showT ?? 0) + 1;
    if (d.showT < C.every) {
      if (d.showT === C.every - 1) this.fx({ type: 'callout', x: this.body(dancers[0]).x, y: this.head(dancers[0]).y - 50, text: 'ショータイムまで、あと 1 ターン♪', color: '#ff5fd2', size: 16, life: 1.2 });
      return;
    }
    d.showT = 0;
    const T = this.B.tile.size;
    for (const u of dancers) {
      const b = this.body(u);
      this.fx({ type: 'beam', from: { x: b.x, y: b.y - 280 }, to: { x: b.x, y: b.y }, color: '#fff2a8', width: 24, life: 1.0 });
      this.fx({ type: 'burst', x: b.x, y: b.y - 30, shapes: ['heart', 'star', 'heartLine'], colors: [this.theme(u).main, '#fff2a8', '#ffffff'], count: 18, speed: [60, 170], size: [4, 9], life: 1.0, gravity: -30, glow: true });
      this.emit('anim', { unit: u, tag: 'skill_sexyPose' });
    }
    void T;
    const hb = this.body(hero);
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 120, text: `ショータイム♡（${dancers.length} 人の踊り）`, color: '#ff5fd2', size: 24, life: 2.0, wobble: 0.08 });
    this.fx({ type: 'wash', color: '#ff5fd2', alpha: 0.2, mode: 'edge', life: 1.2, inSec: 0.1 });
    this.emit('se', { id: 'idolSparkle', gain: 1 });
    this.handleEvents(this.conditions.addStatus('gazeLocked', C.gazeTurns), dancers[0], null);
    const mp = Math.min(this.mpRoom(), this.afterglowCut(Math.round(this.hs.maxMp * C.mpRate * dancers.length * this.defMul({ soft: true }))));
    if (mp > 0) { this.hs.mp -= mp; this.fx({ type: 'damage', delay: 0.3, x: hb.x, y: this.head(hero).y - 20, text: `我慢 -${mp}`, style: 'mp' }); }
    this.addDensity?.(C.density * dancers.length);
    const n = this.districtNoise?.(cx, cy, C.notice) ?? 0;
    this.later(0.5, () => { if (this.exp.units.includes(dancers[0])) this.speak(dancers[0], pick(SHOW_LINES)); });
    this.emit('log', 'girlNote', { text: `大ステージのショータイム：${dancers.map((u) => u.name).join('・')}の踊りに見とれた（我慢 -${mp}${n ? `・${n} 人が気づいた` : ''}）` });
  },

  /** 粘液の溜まり場：上にいると削られる・近づくと粘液の子が這い出てくる */
  slimeTurn(d) {
    const R = A(this).rain.slime;
    const hero = this.exp.hero;
    if (this.onSlime(hero.tx, hero.ty)) {
      const hb = this.body(hero);
      const mp = Math.min(this.mpRoom(), this.afterglowCut(Math.round(this.hs.maxMp * R.mpRate * this.defMul())));
      if (mp > 0) { this.hs.mp -= mp; this.fx({ type: 'damage', x: hb.x, y: this.head(hero).y - 20, text: `我慢 -${mp}`, style: 'mp' }); }
      this.fx({ type: 'burst', x: hb.x, y: hb.y - 4, shapes: ['bubble', 'dot'], colors: ['#ff4fa3', '#3a1236'], count: 8, speed: [20, 60], size: [3, 6], life: 0.7, gravity: -40 });
      this.emit('se', { id: 'spillSplat', gain: 0.5, params: { size: 2 } });
      if (Math.random() < R.spillChance && this.spillOtherOk?.('area') !== false) this.spillFrom(null, 1, { label: '粘液に吸われて、こぼれた……', log: '粘液の溜まり場に吸われて、経験値がこぼれた' });
    }
    for (const p of d.info?.rain?.pools ?? []) {
      if (p.spawned || chebyshev(p.x, p.y, hero.tx, hero.ty) > R.spawnRange || !this.exp.map.isVisible(p.x, p.y)) continue;
      p.spawned = true;
      if (!ENEMIES_BY_ID[R.spawn]) continue;
      const cells = (p.tiles ?? [{ x: p.x, y: p.y }]).filter((c) => !this.exp.unitAt(c.x, c.y) && !(c.x === hero.tx && c.y === hero.ty));
      if (!cells.length) continue;
      const c = cells.sort((a, b) => chebyshev(b.x, b.y, hero.tx, hero.ty) - chebyshev(a.x, a.y, hero.tx, hero.ty))[0];
      const u = this.exp.spawnEnemy(R.spawn, c.x, c.y);
      if (!u) continue;
      u.enter = { how: 'ooze' };   // 溜まり場から、かたちになって、起き上がる
      u.aware = true;
      const b = this.body(u);
      this.fx({ type: 'burst', x: b.x, y: b.y - 10, shapes: ['bubble', 'dot', 'heart'], colors: ['#3a1236', '#ff4fa3', '#1c0a1a'], count: 22, speed: [40, 150], size: [4, 9], life: 0.9, gravity: 200 });
      this.fx({ type: 'callout', x: b.x, y: this.head(u).y - 50, text: '溜まり場から、這い出てきた……', color: '#ff6fb8', size: 20, life: 1.8, wobble: 0.06 });
      this.emit('se', { id: 'spillSplat', tx: c.x, ty: c.y, gain: 1.0, params: { size: 4 } });
      this.later(0.6, () => { if (this.exp.units.includes(u)) this.speak(u, pick(SLIME_LINES)); });
      this.emit('log', 'girlNote', { text: `粘液の溜まり場から、${u.name}が這い出てきた` });
      this.exp.refresh?.();
    }
  }
};
