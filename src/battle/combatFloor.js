// File: src/battle/combatFloor.js
// Combat のメソッド群：特別な階（data/floorThemes.js）の効果。数値は balance.js の floorThemes。
import { earnRp } from './rewardPoints.js';
//   メイド屋敷：メイドだけ・組み合わせ技が起きやすい・最奥にメイド頭（屋敷のボスの「メイド長」とは別の子）
//   バニーズのカジノ：ルーレットのマス（踏むと何かが起きる。当たれば雪辱ポイント）
//   組み合わせ技の試練：固有の二人組だけ。二人とも倒すと、図鑑に載る
//   寸止めの回廊：焦らしが長い。抜けると、焦らさせ癖が浅くなる
//   暗闇の階：視界が狭い。濃いほど、匂いで見つかる
//   ○の階：その部位の子だけ。その部位の耐性が下がる（脱出のクリック数は変えない）。抜けると少し戻る
//   大広間の宴：大広間ひとつ。こすり合わせが起きやすい
//   必殺技の印の床：踏むと近くの子の必殺技を食らう。踏んだ数だけ、帰りに雪辱ポイント
//   後ろを向いて♡の回廊：細い通路。何人かが後ろからついてくる。後ろからの技が来やすく、強い
//   先輩と後輩の道場：先輩と後輩の組。そばにいると、後輩が教わって強くなる
import { floorThemeLabel } from '../data/floorThemes.js';
import { LINEAGES } from '../data/lineages.js';
import { COMBO_BY_ID } from '../data/comboSkills.js';
import { chebyshev } from '../dungeon/gridMath.js';
import { reachOk } from '../dungeon/levels.js';
import { enemyLevelUp } from './enemyStats.js';
import { easeWeakness } from './weakness.js';
import { heroFloorGifts } from './heroUps.js';
import { castleHeads } from './castleCall.js';
import { pick } from '../core/util.js';
import { DECO } from '../dungeon/tiles.js';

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

  /** 勇者のウェブの深層（2026-12-07）：階を降りたとき、我慢が戻る（2 階から）。入ってすぐは捕まらない */
  deepFloorGifts() {
    const g = heroFloorGifts(this.p, this.B);
    const hs = this.hs;
    const floor = this.save.currentRun.floor ?? 1;
    const got = [];
    if (floor > 1 && g.mp > 0 && !this.limitOn?.() && hs.mp < hs.maxMp) { const n = Math.min(hs.maxMp - hs.mp, Math.round(hs.maxMp * g.mp)); hs.mp += n; if (n > 0) got.push(`我慢 +${n}`); }
    if (g.quiet > 0) { this.escapeInvulnTurns = Math.max(this.escapeInvulnTurns ?? 0, g.quiet); got.push(`${g.quiet} ターン捕まらない`); }
    if (got.length) this.emit('log', 'note', { text: `勇者のウェブの深層：${got.join('・')}` });
  },

  /** 前の階から続いているものを、片づける（1）。セーフティルーム（combatHaven.js）でも */
  floorLinger() {
    this.earLockFloorStart?.();   // 耳拘束：階を移ると、ほどける
    this.spillFloorStart?.();   // 踏みこぼし：拾われなかった加護は戻り、こぼれ経験値は消える
    this.escalateFloorStart?.();   // 書き換えられたノードが戻る・約束や印が消える（combatEscalation.js）
    this.aphroClear?.();        // 媚薬が抜ける（ウィッチサキュバス）
    this.stage3FloorStart?.();  // ステージ 3：吸い込まれたノードの行方・縮みぐせ（combatWeakness.js）
    this.syncMarkMp?.();        // 負けの証「媚薬漬け」：我慢の最大値
  },

  /** 前の階から続いているものを、片づける（2）：女の子ごとのしくみ */
  floorLingerGirls() {
    this.kneadFloorStart?.();   // もみほぐしは、階をまたがない（2026-12-15）
    this.kickFloorStart?.();   // 金的の構えも（2026-12-15）
    this.finSuckFloorStart?.();   // 必殺ゲージに吸いつくのも（2026-12-16）
    this.tentacleFloorStart?.();   // 触手の吸いつきも（2026-12-17）
    this.lagoonReset?.();   // 塗りたての爪・紅の跡も、階をまたがない（2026-12-30。combatLagoon.js）
    this.academyFloorStart?.();   // 学園の子の続いている搾り取りも、階をまたがない（2026-12-18）
    this.eastFloorStart?.();   // おあずけの札・鈴の札・指わっか・堕ちるおくすりも（おくすりは残る。2026-12-15）
  },

  // 階に入った（exploration.startFloor から。敵を置いたあと）
  floorStart(theme) {
    this.floorLinger();
    const run = this.save.currentRun;
    run.finGauge ??= this.finGauge();   // 備えの構えは冒険の最初だけ。命中前に失っても開始分は残す。
    this.deepFloorGifts();      // 勇者のウェブの深層：旅の極意・階の癒し・静かな足取り（2026-12-07）
    run.floorTheme = theme ?? null;
    run.floorMarkRp = 0;
    this.meadowFloorStart?.(theme);   // ステージ 2 だけの特別な階（お茶会・収穫祭・夕暮れ）
    this.huntFloorStart?.(theme);   // 誘惑して狩る：狩人が狩られる夜・お腹を空かせた子（2026-12-07。combatHunt.js）
    this.summonFloorStart?.();   // 召喚の子：深い階にたまに出る・持ち越し（2026-12-12。combatSummon.js）
    this.floorLingerGirls();
    this.refFloorStart?.();   // 契約の子・鍵の持ち主が会いに来る。鍵と禁断症状は階をまたがない（2026-12-12。combatRefTricks.js）
    const heads = run.stageId === 'brothel' && run.floor === 1 ? castleHeads(this.p, this.B) : [];   // 淫魔城：だれが集まっているか（2026-12-31）
    if (heads.length) this.emit('log', 'castleArrive', { names: heads.join('・') });
    if (!theme) return;
    const cfg = this.floorCfg();
    const label = floorThemeLabel(theme);
    const enemies = this.exp.units.filter((u) => u.kind === 'enemy');
    if (theme.id === 'maidManor') {
      // メイド頭：階段にいちばん近いメイド
      const st = this.exp.map.stairs;
      const chief = enemies.filter((u) => LINEAGES.maid.members.includes(u.speciesId)).sort((a, b) => chebyshev(a.tx, a.ty, st.x, st.y) - chebyshev(b.tx, b.ty, st.x, st.y))[0];
      if (chief) {
        chief.level += cfg.chiefLevel;
        chief.toughMul = (chief.toughMul ?? 1) / cfg.chiefHpMul;   // 女中頭は硬い（受けるダメージが減る）
        chief.name = `メイド頭・${chief.name}`;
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
        if (Math.random() < 0.5) this.speak(u, pick(['くんくん……♡ 暗くても、わかるよ', 'あっちから、濃い匂い……♡', '見えなくても、匂いでわかっちゃう♡', '暗いところに隠れても、むだだよ？ ……こんなに匂うもん', 'ふふ、濃くなってる。……どこにいるか、まるわかり']));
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
          this.fx({ type: 'callout', x: h.x, y: h.y - 40, text: `教わって、${this.growWord(j.speciesId)}`, color: '#9fe3ff', size: 16, life: 1.4, rise: 12 });
          this.emit('se', { id: 'girlGrowTick', tx: j.tx, ty: j.ty, gain: 0.7 });   // 2026-12-11：SE（前は無音）
          this.speak(s, pick(['ほら、こうやって吸うの♡', 'よく見てて？ ……ここが弱いの', 'もっと、ねっとり……そう、上手♡', 'あせらないで。……じっくり焦らしたほうが、たくさん出るの', 'ほら、この顔。……効いてるときの顔、覚えておいてね']));
        }
        this.emit('log', 'dojoTeach', { senior: s.name, junior: j.name });
      }
    }
  },

  // 主人公が1歩動いた（探索から）：特別なマス
  floorStep(x, y) {
    this.flowerStep(x, y);   // 草原の花畑（屋敷の庭園の花壇も）
    this.mansionStep?.(x, y);   // 夢見の屋敷の部屋（2026-12-01。combatMansion.js）
    this.castleStep?.(x, y);   // 淫魔城の部屋（2026-12-05。combatCastle.js）
    const tiles = this.exp.specialTiles;
    const tile = tiles?.find((t) => t.x === x && t.y === y);
    if (!tile) return;
    this.exp.specialTiles = tiles.filter((t) => t !== tile);
    if (tile.kind === 'roulette') this.casinoSpin();
    if (tile.kind === 'lureMark') this.floorLureMark(tile);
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
    // 2026-12-31：1 歩ぶんが 1 に満たない花（お花畑）は、たまって 1 以上になったときだけ、字を出す（前は、1 歩ごとに「濃さ +0」と出た）
    const sum = (this.scentSum ?? 0) + dg, dens = Math.floor(sum);
    this.scentSum = sum - dens;
    if (dens > 0 || mp > 0) this.fx({ type: 'callout', se: ['breathScent', 0.5], x: hb.x, y: hy - 40, text: `甘い香り……${mp > 0 ? `　我慢 +${mp}` : ''}${dens > 0 ? `　濃さ +${dens}` : ''}`, color: '#ffb3d9', size: 16, life: 1.2 });
    let lured = 0;
    for (const u of this.exp.units) {
      if (u.kind !== 'enemy' || u.hp <= 0 || u.lured) continue;
      if (Math.max(Math.abs(u.tx - x), Math.abs(u.ty - y)) > F.lureRange || Math.random() >= F.lureChance) continue;
      u.lured = true;
      lured += 1;
    }
    if (dens > 0 || mp > 0) this.emit('log', 'flowerScent', { mp, density: dens, lured });
    else if (lured) this.emit('log', 'girlNote', { text: `花の甘い香りに、${lured} 人が気づいた` });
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
        earnRp(this.save, n);
        text = outcome === 'jackpot' ? '大当たり♡' : '当たり♡';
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
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 90, text: `印を、踏んでしまった……♡`, color: '#ffd36b', size: 20, life: 1.8 });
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
        if ((dx || dy) && ex.walk(hero.tx + dx, hero.ty + dy) && !ex.unitAt(hero.tx + dx, hero.ty + dy) && reachOk(ex.map, hero.tx, hero.ty, hero.tx + dx, hero.ty + dy)) { spot = { x: hero.tx + dx, y: hero.ty + dy }; break; }   // 2026-12-12：高台の上と下は除く
      }
      if (!spot) return;
      e.moveTo(spot.x, spot.y);
    }
    // この敵ターンに、印に乗った主人公へ必殺技（自分から食らいに行ったことになる）
    e.intent = { kind: 'finisher', skillId, mark: { x: hero.tx, y: hero.ty }, volunteered: true };
    e.pendingSkill = null;
    this.speak(e, pick(['印、踏んじゃったね♡ ……じゃあ、本気でいくよ', '自分から踏んだよね？ ……必殺、いくよ♡', 'わざと踏んだでしょ。……お望みどおり、本気で♡', '踏むってことは、されたいってことだよね？']));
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
    earnRp(this.save, cfg.codexRp);
    const name = COMBO_BY_ID[e.comboId]?.name ?? e.comboId;
    const hb = this.body(this.exp.hero);
    this.fx({ type: 'callout', x: hb.x, y: this.head(this.exp.hero).y - 120, text: `${first ? '図鑑に載った♡ ' : ''}「${name}」`, color: '#ffd36b', size: 22, life: 2.2 });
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
      earnRp(this.save, run.floorMarkRp);
    }
    run.floorMarkRp = 0;
    run.floorTheme = null;
    this.emit('persist');
  },

};
