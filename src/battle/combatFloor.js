// File: src/battle/combatFloor.js
// Combat のメソッド群：特別な階（data/floorThemes.js）の効果。数値は balance.js の floorThemes。
//   メイド屋敷：メイドだけ・組み合わせ技が起きやすい・最奥にメイド長
//   バニーズのカジノ：ルーレットのマス（踏むと何かが起きる。当たれば雪辱ポイント）
//   組み合わせ技の試練：固有の二人組だけ。二人とも倒すと、図鑑に載る
//   寸止めの回廊：焦らしが長い。抜けると、焦らさせ癖が浅くなる
//   暗闇の階：視界が狭い。濃いほど、匂いで見つかる
//   ○の階：その部位の子だけ。その部位の耐性が下がる（脱出のクリック数は変えない）。抜けると少し戻る
//   大広間の宴：大広間ひとつ。こすり合わせが起きやすい
//   必殺技の印の床：踏むと近くの子の必殺技を食らう。踏んだ数だけ、帰りに雪辱ポイント
//   後ろを向いて♡の回廊：細い通路。何人かが後ろからついてくる。後ろからの技が来やすく、強い
//   先輩と後輩の道場：先輩と後輩の組。そばにいると、後輩が教わって強くなる
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { floorThemeLabel } from '../data/floorThemes.js';
import { COMBO_BY_ID } from '../data/comboSkills.js';
import { chebyshev } from '../dungeon/gridMath.js';
import { DECO } from '../dungeon/generate.js';
import { enemyLevelUp } from './enemyStats.js';
import { easeWeakness } from './weakness.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const ATTR_LABEL = { mouth: '口', bust: '胸', hip: '尻', foot: '足', hand: '手' };

export const floorMethods = {
  floorTheme() {
    return this.save.currentRun.floorTheme ?? null;
  },

  floorCfg() {
    const t = this.floorTheme();
    return t ? this.B.floorThemes.themes[t.id] ?? {} : {};
  },

  /** その部位の耐性が、この階でどれだけ下がっているか */
  floorResistDrop(attr) {
    const t = this.floorTheme();
    return t?.id === 'attrFloor' && t.attr === attr ? this.floorCfg().resistDrop ?? 0 : 0;
  },

  // 階に入った（exploration.startFloor から。敵を置いたあと）
  floorStart(theme) {
    this.earLockFloorStart?.();   // 耳拘束：階を移ると、ほどける
    this.spillFloorStart?.();   // 踏みこぼし：拾われなかった加護は戻り、こぼれ経験値は消える
    this.aphroClear?.();        // 媚薬が抜ける（ウィッチサキュバス）
    this.stage3FloorStart?.();  // ステージ 3：吸い込まれたノードの行方・縮みぐせ（combatWeakness.js）
    this.syncMarkMp?.();        // 負けの証「媚薬漬け」：我慢の最大値
    const run = this.save.currentRun;
    run.floorTheme = theme ?? null;
    run.floorMarkRp = 0;
    this.meadowFloorStart?.(theme);   // ステージ 2 だけの特別な階（お茶会・収穫祭・夕暮れ）
    if (!theme) return;
    const cfg = this.floorCfg();
    const label = floorThemeLabel(theme);
    const enemies = this.exp.units.filter((u) => u.kind === 'enemy');
    if (theme.id === 'maidManor') {
      // メイド長：階段にいちばん近いメイド
      const st = this.exp.map.stairs;
      const chief = enemies.filter((u) => ENEMIES_BY_ID[u.speciesId]?.maid).sort((a, b) => chebyshev(a.tx, a.ty, st.x, st.y) - chebyshev(b.tx, b.ty, st.x, st.y))[0];
      if (chief) {
        chief.level += cfg.chiefLevel;
        chief.toughMul = (chief.toughMul ?? 1) / cfg.chiefHpMul;   // 女中頭は硬い（受けるダメージが減る）
        chief.name = `メイド長・${chief.name}`;
        chief.chief = true;
      }
    }
    if (theme.id === 'dojo') {
      for (const u of enemies) {
        if (u.dojoRole === 'senior') {
          u.level += cfg.seniorLevel;
          u.toughMul = (u.toughMul ?? 1) / (1 + 0.1 * cfg.seniorLevel);   // 先輩は硬い
          u.name = `先輩・${u.name}`;
        } else if (u.dojoRole === 'junior') {
          u.name = `後輩・${u.name}`;
        }
      }
    }
    if (theme.id === 'backCorridor') for (const u of enemies) if (Math.random() < cfg.followChance) u.lured = true;   // 何人かが、後ろからついてくる
    this.emit('floorTheme', { ...label, id: theme.id });
    this.emit('log', 'floorTheme', { name: label.name, desc: label.desc });
    if (theme.id === 'attrFloor') this.emit('log', 'floorResistDrop', { attr: ATTR_LABEL[theme.attr] ?? theme.attr, n: cfg.resistDrop });
  },

  // 自分のターンの終わり（combat.endTurn から）
  floorTurn() {
    const t = this.floorTheme();
    if (!t || this.bound || this.defeated) return;
    const cfg = this.floorCfg();
    const hero = this.exp.hero;
    this.meadowFloorTurn?.();
    if (t.id === 'darkness') {
      // 濃いほど、匂いが遠くまで届く
      const r = Math.min(cfg.smellMax, cfg.smellBase + this.expDensity() * cfg.smellPerDensity);
      for (const u of this.exp.units) {
        if (u.kind !== 'enemy' || u.hp <= 0 || u.lured) continue;
        if (chebyshev(u.tx, u.ty, hero.tx, hero.ty) > r) continue;
        u.lured = true;
        if (Math.random() < 0.5) this.speak(u, pick(['くんくん……♡ 暗くても、わかるよ', 'あっちから、濃い匂い……♡', '見えなくても、匂いでわかっちゃう♡']));
        this.emit('log', 'darkSmell', { name: u.name });
      }
    }
    if (t.id === 'dojo') {
      // 先輩のそばにいる後輩が、教わって強くなる
      this.dojoT = (this.dojoT ?? 0) + 1;
      if (this.dojoT % cfg.teachEveryTurns !== 0) return;
      for (const j of this.exp.units) {
        if (j.kind !== 'enemy' || j.dojoRole !== 'junior' || j.hp <= 0) continue;
        const s = this.exp.units.find((u) => u.dojoRole === 'senior' && u.dojoPack === j.dojoPack && u.hp > 0 && chebyshev(u.tx, u.ty, j.tx, j.ty) <= cfg.teachRange);
        if (!s) continue;
        enemyLevelUp(j, cfg.teachLevel, this.B);
        if (this.exp.map.isVisible(j.tx, j.ty)) {
          const h = this.head(j);
          this.fx({ type: 'flow', from: this.head(s), to: h, shapes: ['heart', 'star'], colors: [this.theme(s).main, '#ffd36b'], count: 10, size: [4, 7], life: 0.7, glow: true });
          this.fx({ type: 'callout', x: h.x, y: h.y - 40, text: `教わって、強くなった♡ Lv${j.level}`, color: '#9fe3ff', size: 16, life: 1.4, rise: 12 });
          this.speak(s, pick(['ほら、こうやって吸うの♡', 'よく見てて？ ……ここが弱いの', 'もっと、ねっとり……そう、上手♡']));
        }
        this.emit('log', 'dojoTeach', { senior: s.name, junior: j.name, level: j.level });
      }
    }
  },

  // 主人公が1歩動いた（探索から）：特別なマス
  floorStep(x, y) {
    this.flowerStep(x, y);   // 草原の花畑
    const tiles = this.exp.specialTiles;
    const tile = tiles?.find((t) => t.x === x && t.y === y);
    if (!tile) return;
    this.exp.specialTiles = tiles.filter((t) => t !== tile);
    if (tile.kind === 'roulette') this.casinoSpin();
    if (tile.kind === 'lureMark') this.floorLureMark(tile);
    if (tile.kind === 'neon') this.neonStep(tile);
    if (tile.kind === 'wake') this.wakeStep(tile);
    if (tile.kind === 'fakeExit') this.fakeExitStep(tile);
    if (tile.kind === 'altar') this.altarStep(tile);
    if (tile.kind === 'soulScent') this.soulScentStep(tile);   // エリートの魂の残り香
  },

  // 祭壇：触れると、その階の全域が見える（代償は無し）
  altarStep() {
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.exp.revealWholeMap?.();
    this.fx({ type: 'ring', x: hb.x, y: hb.y - 20, r: 160, color: '#fff6c8', width: 8, alpha: 0.9, life: 0.9 });
    this.fx({ type: 'burst', x: hb.x, y: hb.y - 40, shapes: ['star', 'dot'], colors: ['#fff6c8', '#ffffff', '#ffd36b'], count: 26, speed: [80, 220], size: [3, 7], life: 1.0, gravity: -40, glow: true });
    this.emit('se', { id: 'holyChime', gain: 0.9 });
    this.emit('log', 'altarRevealed', {});
    this.emit('persist');
  },

  // 夢魔の寝室：目覚めのしるし（鈴の音で、少しだけ意識が戻る）
  wakeStep() {
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.fx({ type: 'ring', x: hb.x, y: hb.y - 20, r: 120, color: '#fff6c8', width: 6, alpha: 0.9, life: 0.8 });
    this.fx({ type: 'burst', x: hb.x, y: this.head(hero).y, shapes: ['star', 'dot'], colors: ['#ffffff', '#fff6c8', '#9fe3ff'], count: 18, speed: [60, 170], size: [3, 7], life: 0.8 });
    this.emit('se', { id: 'buffGain', gain: 1 });
    this.exp.onWake?.();
  },

  // 偽の出口：「起きた……と思った？♡」
  fakeExitStep() {
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.fx({ type: 'wash', color: '#d68cff', alpha: 0.45, mode: 'full', life: 1.2, inSec: 0.1 });
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 60, text: '起きた……と思った？♡', color: '#ff8fe0', size: 30, life: 1.8, wobble: 0.08 });
    this.emit('se', { id: 'debuffDeepen' });
    this.exp.onFakeExit?.();
  },

  // 繁華街のネオン看板：看板の子の部位に見とれて、その部位の耐性が少しのあいだ下がる。看板の下には、お金
  neonStep(tile) {
    const N = this.B.stages?.[this.exp.map.stageId]?.neon;
    if (!N) return;
    const run = this.save.currentRun;
    run.neonGaze = { attr: tile.attr, turns: N.turns, drop: N.resistDrop };
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const label = ATTR_LABEL[tile.attr] ?? tile.attr;
    this.fx({ type: 'burst', x: hb.x, y: hb.y - 30, shapes: ['heart', 'heartLine'], colors: ['#ff5fd2', '#b46bff', '#ffffff'], count: 16, speed: [60, 160], size: [4, 8], life: 0.8, glow: true });
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 50, text: `（${label}の看板に、見とれちゃった……♡）`, color: '#ff5fd2', size: 18, life: 1.5 });
    this.emit('se', { id: 'heartPop' });
    this.eco.gainGold(N.gold * Math.max(1, run.floor), hb.x, this.head(hero).y - 20);
    this.emit('log', 'neonGaze', { attr: label, n: N.resistDrop, turns: N.turns });
  },

  /** ネオン看板で下がっている耐性（その部位） */
  neonResistDrop(attr) {
    const g = this.save.currentRun.neonGaze;
    return g && g.turns > 0 && g.attr === attr ? g.drop : 0;
  },

  // 草原の花畑：甘い香り。MP が少し戻る代わりに、経験値が濃くなり、近くの子が香りに気づく
  flowerStep(x, y) {
    const map = this.exp.map;
    if (!map?.decoAt || map.decoAt(x, y) !== DECO.FLOWER) return;
    const F0 = this.B.stages?.[map.stageId]?.flowers;
    if (!F0) return;
    const F = { ...F0, ...(this.B.stages[map.stageId].terrains?.[map.terrain]?.flowerStep ?? {}) };   // お花畑：1 歩ずつは弱い
    const hs = this.hs;
    const mp = Math.min(hs.maxMp - hs.mp, Math.round(hs.maxMp * F.mpHeal));
    if (mp > 0) hs.mp += mp;
    const dg = this.addDensity(F.density * (this.duskFlowerMul?.() ?? 1));   // 夕暮れの野ばら：日が傾くほど、香りが濃い
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    this.fx({ type: 'burst', x: hb.x, y: hb.y + 20, shapes: ['petal', 'heart'], colors: ['#ffb3d9', '#fff3a0', '#ffffff'], count: 10, speed: [30, 90], size: [3, 6], life: 0.9, gravity: -40 });
    this.fx({ type: 'callout', x: hb.x, y: hy - 40, text: `甘い香り……${mp > 0 ? `　我慢 +${mp}` : ''}　濃さ +${Math.round(dg)}`, color: '#ffb3d9', size: 16, life: 1.2 });
    let lured = 0;
    for (const u of this.exp.units) {
      if (u.kind !== 'enemy' || u.hp <= 0 || u.lured) continue;
      if (Math.max(Math.abs(u.tx - x), Math.abs(u.ty - y)) > F.lureRange || Math.random() >= F.lureChance) continue;
      u.lured = true;
      lured += 1;
    }
    this.emit('log', 'flowerScent', { mp, density: Math.round(dg), lured });
  },

  // カジノのルーレット
  casinoSpin() {
    const { B, hs } = this;
    const cfg = this.floorCfg();
    const p = this.p;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    this.fx({ type: 'swirl', x: hb.x, y: hb.y - 10, shapes: ['star', 'heart'], colors: ['#ffd36b', '#ff4fa3', '#ffffff'], count: 24, r0: 110, r1: 20, turns: 2, life: 0.9, size: [5, 9], glow: true });
    this.fx({ type: 'callout', x: hb.x, y: hy - 90, text: 'ルーレット、スタート♡', color: '#ffd36b', size: 24, life: 1.0 });
    this.emit('se', { id: 'idolSparkle', gain: 0.9 });
    const roll = Math.random();
    let acc = 0;
    const outcome = cfg.outcomes.find((o) => (acc += o.w) > roll * cfg.outcomes.reduce((s, o) => s + o.w, 0))?.id ?? 'small';
    this.later(0.8, () => {
      let text = '';
      let color = '#ffd36b';
      if (outcome === 'jackpot' || outcome === 'small') {
        const n = outcome === 'jackpot' ? cfg.rpJackpot : cfg.rpSmall;
        p.rp = (p.rp ?? 0) + n;
        text = outcome === 'jackpot' ? `大当たり♡ 雪辱ポイント +${n}` : `当たり♡ 雪辱ポイント +${n}`;
        this.fx({ type: 'hearts', x: hb.x, y: hy, count: outcome === 'jackpot' ? 30 : 12, size: 1.3 });
      } else if (outcome === 'density') {
        const g = this.addDensity(Math.max(cfg.densityMin, this.expDensity() * cfg.densityPct));
        text = `はずれ♡ 経験値が濃くなる +${Math.round(g)}`;
        color = '#ff9a5c';
      } else if (outcome === 'heal') {
        const n = Math.round(hs.maxMp * cfg.healMp);
        hs.mp = Math.min(hs.maxMp, hs.mp + n);
        text = `我慢回復 +${n}`;
        color = '#9fe3ff';
      } else if (outcome === 'rush') {
        for (const u of this.exp.units) if (u.kind === 'enemy' && u.hp > 0) u.lured = true;
        text = 'はずれ♡ バニーが、みんな寄ってくる！';
        color = '#ff4fa3';
      } else {
        this.handleEvents(this.conditions.addStatus('charmed', 1), null, null);
        text = 'はずれ♡ うっとりして、動けない……';
        color = '#ff4fa3';
      }
      this.fx({ type: 'callout', x: hb.x, y: hy - 120, text, color, size: 26, life: 2.0, wobble: 0.1 });
      this.emit('log', 'casinoSpin', { text });
      this.emit('persist');
    });
  },

  // 必殺技の印の床：近くの子が駆け寄ってきて、必殺技を食らう。帰りに雪辱ポイント
  floorLureMark(tile) {
    const cfg = this.floorCfg();
    const run = this.save.currentRun;
    const hero = this.exp.hero;
    run.floorMarkRp = (run.floorMarkRp ?? 0) + cfg.rpPerMark;
    const hb = this.body(hero);
    this.fx({ type: 'ring', x: hb.x, y: hb.y + 30, r: 70, squash: 0.45, color: '#ffd36b', width: 6, alpha: 0.9, life: 0.8 });
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 90, text: `印を、踏んでしまった……♡（帰りに雪辱ポイント +${cfg.rpPerMark}）`, color: '#ffd36b', size: 20, life: 1.8 });
    this.emit('se', { id: 'heartPop', gain: 0.9 });
    if (this.bound || this.climax.isClimax()) return;
    const e = this.exp.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && !u.bonding && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= cfg.rushRange)
      .sort((a, b) => chebyshev(a.tx, a.ty, hero.tx, hero.ty) - chebyshev(b.tx, b.ty, hero.tx, hero.ty))[0];
    if (!e) return;
    const skillId = this.finisherSkillOf(e);
    if (!skillId) return;
    if (chebyshev(e.tx, e.ty, hero.tx, hero.ty) > 1) {
      const ex = this.exp;
      let spot = null;
      for (let dy = -1; dy <= 1 && !spot; dy++) for (let dx = -1; dx <= 1; dx++) {
        if ((dx || dy) && ex.walk(hero.tx + dx, hero.ty + dy) && !ex.unitAt(hero.tx + dx, hero.ty + dy)) { spot = { x: hero.tx + dx, y: hero.ty + dy }; break; }
      }
      if (!spot) return;
      e.moveTo(spot.x, spot.y);
    }
    // この敵ターンに、印に乗った主人公へ必殺技（自分から食らいに行ったことになる）
    e.intent = { kind: 'finisher', skillId, mark: { x: hero.tx, y: hero.ty }, volunteered: true };
    e.pendingSkill = null;
    this.speak(e, '印、踏んじゃったね♡ ……じゃあ、本気でいくよ');
    this.emit('log', 'floorLureMark', { name: e.name });
  },

  // 敵を倒した（combatHero.killEnemy から）
  floorOnKill(e) {
    const t = this.floorTheme();
    if (t?.id !== 'comboTrial' || !e.comboId) return;
    const left = this.exp.units.some((u) => u !== e && u.hp > 0 && u.comboId === e.comboId && u.comboPack === e.comboPack);
    if (left) return;
    const p = this.p;
    p.comboCodex ??= {};
    const first = !p.comboCodex[e.comboId];
    p.comboCodex[e.comboId] = (p.comboCodex[e.comboId] ?? 0) + 1;
    const cfg = this.floorCfg();
    p.rp = (p.rp ?? 0) + cfg.codexRp;
    const name = COMBO_BY_ID[e.comboId]?.name ?? e.comboId;
    const hb = this.body(this.exp.hero);
    this.fx({ type: 'callout', x: hb.x, y: this.head(this.exp.hero).y - 120, text: `${first ? '図鑑に載った♡ ' : ''}「${name}」　雪辱ポイント +${cfg.codexRp}`, color: '#ffd36b', size: 22, life: 2.2 });
    this.emit('log', 'comboCodex', { name, first: first ? '（はじめて）' : '', rp: cfg.codexRp });
    this.emit('persist');
  },

  // 階を出た（降りた）：抜けたご褒美
  floorExit() {
    const t = this.floorTheme();
    const run = this.save.currentRun;
    if (!t) return;
    this.meadowFloorExit?.();   // 収穫祭の結果
    const cfg = this.floorCfg();
    const p = this.p;
    if (t.id === 'edgeCorridor') {
      // 焦らしの廊下を抜けた：焦らしへの弱さが浅くなる（step × exitEdgeHabit）
      if (easeWeakness(p, 'edge', cfg.exitEdgeHabit * this.B.weakness.step)) {
        this.emit('log', 'floorEdgeRelief', { stage: Math.round(p.weak?.edge ?? 0) });
      }
    }
    if (t.id === 'attrFloor' && easeWeakness(p, t.attr, cfg.exitRecover)) {   // その部位への弱さが、少し浅くなる（%）
      this.emit('log', 'floorResistRecover', { attr: ATTR_LABEL[t.attr] ?? t.attr, n: cfg.exitRecover });
    }
    if (t.id === 'lureFloor' && run.floorMarkRp > 0) {
      p.rp = (p.rp ?? 0) + run.floorMarkRp;
      this.emit('log', 'floorMarkRp', { n: run.floorMarkRp });
    }
    run.floorMarkRp = 0;
    run.floorTheme = null;
    this.emit('persist');
  },

  /** 図鑑：見つけた組み合わせ技 */
  comboCodexOf() {
    return this.p.comboCodex ?? {};
  }
};
