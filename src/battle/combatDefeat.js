// File: src/battle/combatDefeat.js
// Combat のメソッド群：敗北（記録・吸い尽くし・敗北後の拘束演出・確定）。combat.js から Combat.prototype へ取り込む。
import { earnRp, rpTerms } from './rewardPoints.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { DEFEAT_SKILLS } from '../data/defeatSkills.js';
import { SKILL_DEFS } from '../data/skills.js';
import { recordDefeat } from './learning.js';
import { expNeeded } from './damage.js';
import { climaxDurationSec } from './climaxController.js';
import { loseHeroExp } from './expDrain.js';
import { SKILL_STAGES } from '../data/skillStages.js';
import { sceneLineFor } from '../data/enemyDialogue.js';
import { ENEMY_HINTS, GENERAL_HINTS } from '../data/enemyHints.js';
import { themeOf } from '../data/enemyThemes.js';
import { HARVEST_LINES, bindTag } from './combatShared.js';
import { WEAKNESSES } from '../data/weaknesses.js';
import { weakTo } from './weakness.js';
import { COMPANIONS } from '../data/companions.js';
import { reachOk } from '../dungeon/levels.js';
import { round1, pickLine } from '../core/util.js';

export const defeatMethods = {
  // 敗北の回想に出す内容（finalizeDefeat の中で集める）
  buildDefeatRecap(d) {
    const p = this.p;
    const rs = this.runStats();
    const name = ENEMIES_BY_ID[d.raceId]?.name ?? d.name;
    const hints = [ENEMY_HINTS[d.raceId], GENERAL_HINTS[p.stats.defeatCount % GENERAL_HINTS.length]].filter(Boolean);
    return {
      raceId: d.raceId,
      name,
      skill: DEFEAT_SKILLS[d.skillId]?.name ?? SKILL_STAGES[d.skillId]?.name ?? d.skillId,
      line: d.raceId ? sceneLineFor(d.raceId, 'defeat') : null,
      theme: d.raceId ? themeOf(d.raceId) : null,
      expLost: rs.expLost,
      climaxes: rs.climaxes,
      peakLevel: rs.peakLevel,
      level: this.hs.level,
      defeats: p.codex?.entries?.[d.raceId]?.defeats ?? 0,
      weakTo: d.raceId ? weakTo(p, d.raceId) : 1,
      harvest: this.harvest ? { ...this.harvest } : null,
      rpGain: this.lastRpGain ?? 0,
      companions: this.defeatCompanionLosses(),   // さらわれた仲間（2026-12-04）
      ledger: this.ledgerSummary?.() ?? null,   // 奪われたものの明細（2026-12-04。回想の 2 枚目）
      yielded: this.save.currentRun.yielded ?? 0,           // 自分から身を委ねた回数（2026-12-08。combatYield.js）
      yieldBacked: this.save.currentRun.yieldBackedTotal ?? 0,   // 迷って引き返した回数
      hints
    };
  },

  // 敵が経験値を受け取らないまき散らしでも、最後の 1 点を見落とさない。
  resolveExhaustion(enemy = null) {
    if (!this.exhausted || this.defeated) return;
    if (enemy && !this.exhaustedBy) this.exhaustedBy = enemy;
    if (!this.climax.isClimax() && !this.bound?.giveUp) this.exhaustDefeat(this.exhaustedBy);
  },

  exhaustedAtFinish() {
    if (this.defeated || this.bound?.defeatShow) return false;
    // 手動であきらめたときだけ、最後の拍の後で残りもすべて渡す。
    if (this.bound?.giveUp) this.loseMatchedExp(Number.MAX_SAFE_INTEGER, this.bound.binders[0]?.unit);
    return this.hs.level <= 1 && this.hs.exp <= 0;
  },

  /** Lv1 で経験値が尽きたときだけ。絶頂中は最後の演出まで待つ。 */
  exhaustDefeat(enemy) {
    if (this.defeated || this.hs.level > 1 || this.hs.exp > 0) return;
    const binders = this.climaxBinders();
    // 味方の技や床にこぼした分で尽きることもある。無関係な敵には敗北を記録しない。
    enemy ??= binders[0]?.unit ?? this.debuffFrom;
    if (this.climax.isClimax()) {
      this.exhausted = true;
      this.exhaustedBy ??= enemy;
      return;
    }
    this.exhausted = false;
    this.exhaustedBy = null;
    const binder = binders.find((b) => b.unit === enemy);
    const skillOf = (u) => ENEMIES_BY_ID[u.speciesId]?.bindSkills?.[0] ?? ENEMIES_BY_ID[u.speciesId]?.normalSkill;
    const skillId = enemy ? binder?.skillId ?? this.exhaustedSkill ?? skillOf(enemy) : null;
    this.exhaustedSkill = null;
    this.defeated = {
      raceId: enemy?.speciesId ?? null, name: enemy?.name ?? null, skillId, exhausted: true,
      attr: binder?.attr ?? this.solo?.attr ?? (enemy ? this.attrOf(enemy.speciesId) : null),
      binders: binders.map((b) => ({ unit: b.unit, raceId: b.unit.speciesId, attr: b.attr ?? this.solo?.attr, skillId: b.skillId ?? skillOf(b.unit), name: b.unit.name }))
    };
    this.treeDefeatGain([enemy, ...binders.map((b) => b.unit)], this.bound?.giveUp ? 'giveUp' : 'exhausted');
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    this.fx({ type: 'wash', color: '#3a0030', alpha: 0.5, mode: 'full', life: 2.2, inSec: 0.2 });
    this.fx({ type: 'callout', x: hb.x, y: hy - 120, text: '経験値を、すべて吸い尽くされた……', color: '#b85cff', size: 30, life: 2.4, rise: 10 });
    this.fx({ type: 'burst', x: hb.x, y: hy, shapes: ['heart', 'heartLine', 'dot'], colors: ['#b85cff', '#ff4fa3', '#ffd6ec'], count: 40, speed: [80, 260], size: [5, 11], life: 1.3, gravity: 60, glow: true });
    this.emit('se', { id: 'levelDown', mute: true });   // 光だけ（音は ui/drainAudio.js の 3 つの役。2026-12-31）
    this.emit('se', { id: 'drainLast', params: { a: this.defeated.attr ?? 'all' } });   // 2026-12-31：最後の一滴まで → 静けさ → ごくん（前は、レベルが下がる音の使い回し）
    this.fallSting(1);
    if (enemy) this.emit('log', 'expExhausted', { name: enemy.name });
    else this.emit('log', 'girlNote', { text: '経験値が尽きた……（レベル1・経験値0）' });
    if (enemy) this.later(0.5, () => { if (this.exp.units.includes(enemy)) this.speak(enemy, pickLine(['あれ……もう、なんにも残ってない♡ ぜーんぶ、わたしのものになっちゃったね', 'からっぽ♡ ……あなたの冒険、ぜんぶここに入ってるよ', 'ふふ、最後の一滴まで。……もう、何も出ないね♡'])); });
    if (this.solo) {
      this.solo = null;
      this.emit('soloSceneEnd', { defeated: true });
    }
    if (this.bound) {
      this.bound = null;
      this.emit('bindFormation', { formation: null });
      this.emit('boundEnd', { escaped: false, defeated: true });
      this.growthWins?.delete('bind');
      this.emit('se', { id: 'bindRelease', tx: hero.tx, ty: hero.ty });
    }
    this.emit('anim', { unit: hero, tag: 'down' });
    this.emit('persist');
  },

  // ---- 敗北 ----
  // 敗北の搾取：倒れた主人公から、まわりの敵が経験値を吸い尽くし、癖を刻み込む。
  // 演出の長さ（秒）を返す。finalizeDefeat はその後に呼ぶ
  // onDone：演出がすべて終わったら呼ぶ（拘束の演出は長さが決まらないため）。戻り値は、決まった長さのときの秒数（拘束の演出なら -1）
  defeatHarvest(onDone = null) {
    const d = this.defeated;
    if (!d || this.harvest) return 0;
    this.stage.clear();   // 並んでいた演出は取りやめ
    const { B, p, hs } = this;
    const H = B.defeatHarvest;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const near = (u) => Math.max(Math.abs(u.tx - hero.tx), Math.abs(u.ty - hero.ty));
    const present = this.exp.units
      .filter((u) => u.kind === 'enemy' && (this.exp.map.isVisible(u.tx, u.ty) || near(u) <= H.range))
      .sort((a, b) => near(a) - near(b))
      .slice(0, H.maxEnemies);
    const cause = present.find((u) => u.speciesId === d.raceId) ?? null;
    // 拘束していた子たち（とどめの子も含む）。みんなが吸い尽くしに加わり、代償も刻む
    const binderUnits = (d.binders ?? []).map((b) => b.unit).filter((u) => this.exp.units.includes(u));
    for (const u of binderUnits) if (!present.includes(u)) present.push(u);
    const culprits = [...new Set([...(cause ? [cause] : []), ...binderUnits])];
    // まき散らした経験値：まわりの子が回収していく（2026-11-29。combatSpill.spillHarvest）
    const nearAll = this.exp.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && near(u) <= (B.girls.soleImp?.spill?.harvest?.range ?? 12));
    this.spillHarvest?.([...new Set([...present, ...nearAll])]);
    const harvest = { expLost: 0, levelsLost: 0, debuffs: [], enemies: present.map((u) => u.name), gold: 0 };
    // 所持金は貢がされない（拠点に戻るときに、雪辱ポイントに換わる）
    this.harvest = harvest;
    this.clearChoice();
    this.director.clear();

    // 拘束していた子がいれば：もう一度抱きすくめられ、絶頂が終わるまで吸われ続ける
    //   まわりにいたほかの子（拘束の技を持つ子）も、群がってきて拘束に加わる（拘束していた子がいなくても）
    const joiners = H.bindShow ? present.filter((u) => !binderUnits.includes(u) && u.decoyOf == null && !u.npcHold && ENEMIES_BY_ID[u.speciesId]?.bindSkills?.length) : [];
    const showUnits = H.bindShow && d.raceId ? [...binderUnits, ...joiners].slice(0, B.bound.maxBinders) : [];
    // 暗転と、勝ち誇る声
    this.fx({ type: 'wash', color: '#3a0030', alpha: 0.45, mode: 'full', life: showUnits.length ? 2.4 : H.firstWaveSec + H.waves * H.waveGapSec + H.tailSec + 0.6, inSec: 0.4 });
    this.fx({ type: 'callout', delay: 0.2, x: hb.x, y: hy - 80, text: '敗北……', color: '#ff4fa3', size: 46, life: 2.2, rise: 10 });
    this.emit('se', { id: 'levelDown', mute: true });   // 光だけ（音は ui/drainAudio.js の 3 つの役。2026-12-31）
    if (!d.exhausted) this.emit('se', { id: 'drainLast', params: { a: d.attr ?? 'all' } });   // 吸い尽くされて負けたときは、もう鳴っている（exhaustDefeat）
    this.emit('se', { id: 'temptPrelude', delay: 0.3, gain: 0.8 });
    if (!d.raceId) {
      // 相手のいない敗北は結果に進み、架空の相手を図鑑や回想に残さない。
      this.drainDefeatWeb(null);
      this.later(H.tailSec, () => onDone?.());
      return H.tailSec;
    }
    const speaker = cause ?? present[0];
    if (speaker) this.later(0.6, () => this.speak(speaker, sceneLineFor(speaker.speciesId, 'defeat')));
    // 拘束していたほかの子たちも、順に勝ち誇る
    culprits.filter((u) => u !== speaker).forEach((u, i) => this.later(1.3 + 0.8 * i, () => { if (this.exp.units.includes(u)) this.speak(u, sceneLineFor(u.speciesId, 'defeat')); }));
    if (culprits.length > 1) this.fx({ type: 'callout', delay: 0.9, x: hb.x, y: hy - 120, text: `拘束していた ${culprits.length} 人が、群がってくる……`, color: '#ff4fa3', size: 24, life: 2.0 });

    if (showUnits.length) {
      this.later(H.bindShow.startDelaySec, () => this.startDefeatShow(showUnits, () => {
        this.drainDefeatWeb(speaker);
        this.defeatMarks(d, present, culprits, cause);
        this.later(H.tailSec, () => onDone?.());
      }));
      return -1;
    }

    // 吸い尽くす：何度かに分けて、全員で経験値を吸い上げる
    const waves = H.waves;
    const total = B.battle.expDrainBase * H.expRate * (1 + H.perEnemy * Math.max(0, present.length - 1));
    for (let w = 0; w < waves; w++) {
      this.later(H.firstWaveSec + w * H.waveGapSec, () => {
        this.drainDefeatWeb(present[w % present.length] ?? speaker, waves - w);
        const sc = this.stackedFallMul();   // 重なる堕落
        const res = loseHeroExp(hs, Math.round((total / waves) * sc), {
          needFn: (lv) => expNeeded(lv, B), levelUp: B.battle.levelUp, minLevel: 1
        });
        res.units = res.lost / sc;
        harvest.expLost += res.lost;
        harvest.levelsLost += res.levelsLost;
        if (res.lost > 0) this.emit('heroExpDrained', { amount: res.lost, levelsLost: res.levelsLost, level: hs.level });
        const takers = present.filter((u) => this.exp.units.includes(u));
        for (const u of takers) {
          const th = this.theme(u);
          const eb = this.body(u);
          this.fx({ type: 'flow', from: { x: hb.x, y: hb.y - 20 }, to: { x: eb.x, y: this.head(u).y + 20 },
            shapes: ['heart', 'dot', 'heartLine'], colors: ['#b85cff', th.main, '#ffd6ec'], count: 18, size: [5, 10], life: 0.8, spread: 30, glow: true });
          this.later(0.7, () => this.gainDrainExperience(u, (res.units * H.shareMul) / takers.length));
        }
        this.fx({ type: 'burst', x: hb.x, y: hy, shapes: ['heart', 'heartLine'], colors: ['#b85cff', '#ff4fa3', '#ffd6ec'],
          count: 20 + 6 * w, speed: [100, 260], size: [5, 11], life: 1.0, gravity: 60, glow: true });
        if (res.lost > 0) this.fx({ type: 'damage', x: hb.x + (w - 1) * 40, y: hy - 40 - w * 20, text: `EXP -${res.lost}`, style: 'exp', big: true });
        this.fx({ type: 'shake', power: 0.5 + 0.2 * w });
        if (!(res.lost > 0)) this.emit('se', { id: 'drainPull', gain: 0.9 + 0.06 * w, params: { s: Math.min(2, 1 + (w >> 1)), a: d.attr ?? 'all', n: Math.min(3, w) }, focus: 2 });   // 2026-12-31：波のたびに、深く。もう経験値が残っていなくても、吸われる
        this.emit('drainPulse', { strength: 1 });
        if (takers.length && w % 2 === 1) {
          const u = takers[Math.floor(Math.random() * takers.length)];
          this.speak(u, HARVEST_LINES[Math.min(HARVEST_LINES.length - 1, Math.floor((w / waves) * HARVEST_LINES.length))]);
        }
        if (w === waves - 1) this.fx({ type: 'callout', se: ['faintNo', 1], x: hb.x, y: hy - 130, text: 'ぜんぶ、吸い尽くされた……', color: '#b85cff', size: 30, life: 2.0, rise: 12 });
      });
    }

    // 癖を刻み込む：まわりにいた敵の負け癖・蓄積デバフ・チャームポイントの耐性
    const markAt = H.firstWaveSec + waves * H.waveGapSec + 0.2;
    this.later(markAt, () => this.defeatMarks(d, present, culprits, cause));
    this.later(markAt + H.tailSec, () => onDone?.());
    return markAt + H.tailSec;
  },

  // 敗北の演出：拘束していた子たちに、もう一度抱きすくめられる。絶頂が終わるまで、ふだんよりずっと深く吸われ続ける
  startDefeatShow(units, onEnd) {
    const { B } = this;
    const S = B.defeatHarvest.bindShow;
    const d = this.defeated;
    const hero = this.exp.hero;
    // 離れていた子は、主人公のまわりの空いたマスへ寄ってくる（空きが無ければ、加われない）
    const joined = [];
    const alive = units.filter((u) => {
      if (!this.exp.units.includes(u)) return false;
      if (Math.max(Math.abs(u.tx - hero.tx), Math.abs(u.ty - hero.ty)) <= 1) return true;
      const spot = this.defeatJoinSpot(u);
      if (!spot) return false;
      const from = this.body(u);
      this.walkUnitTo(u, spot.x, spot.y, { stepSec: 0.1, maxSec: 0.5 });   // 寄ってくる（2026-12-08：前は、パッと移っていた）
      const to = this.spot(spot.x, spot.y, 44);
      this.fx({ type: 'flow', from: { x: from.x, y: from.y - 20 }, to: { x: to.x, y: to.y - 20 }, shapes: ['heart', 'dot'], colors: [this.theme(u).main, '#ffd6ec'], count: 10, size: [4, 8], life: 0.4, glow: true });
      joined.push(u);
      return true;
    });
    if (!alive.length) { onEnd(); return; }
    const binders = alive.map((u) => {
      const bd = (d?.binders ?? []).find((x) => x.unit === u);
      const skillId = bd?.skillId ?? ENEMIES_BY_ID[u.speciesId]?.bindSkills?.[0];
      return { unit: u, skillId, attr: bd?.attr ?? SKILL_DEFS[skillId]?.attr ?? this.attrOf(u.speciesId) };
    });
    this.bound = {
      binders, defeatShow: true, onShowEnd: onEnd, isBackBind: false, elapsed: 0, sincePulse: 0, pulseTimer: 0, idleSec: 0,
      surrenderRate: 1, escapeProgress: 0, requiredClicks: 1, choiceDrainMul: S.drainMul, selfLocked: true
    };
    for (const b of binders) {
      b.unit.setDir(hero.tx - b.unit.tx, hero.ty - b.unit.ty);
      this.emit('anim', { unit: b.unit, tag: bindTag(hero.tx - b.unit.tx, hero.ty - b.unit.ty) });
    }
    this.emit('anim', { unit: hero, tag: 'bound' });
    this.emit('boundStart', { binder: binders[0].unit, skillId: binders[0].skillId, isBackBind: false, defeatShow: true });
    const hb = this.body(hero);
    const th = this.theme(binders[0].unit);
    this.fx({ type: 'wash', color: th.main, alpha: 0.4, mode: 'full', life: 1.2, inSec: 0.1 });
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 120, text: binders.length > 1 ? `${binders.length}人に抱きすくめられて……もう、終わるまで離してもらえない` : 'もう一度、抱きすくめられて……終わるまで、離してもらえない', color: th.main, size: 24, life: 2.2, rise: 10 });
    this.later(0.4, () => this.speak(binders[0].unit, pickLine(['まだ終わりじゃないよ？ ……最後に、いちばん深いところまで吸ってあげる♡', '倒れたって、離してあげない。……ここからが本番♡', 'もう逃げる力もないね？ ……じゃあ、ゆっくり、ぜんぶ'])));
    this.emit('log', 'defeatBindShow', { names: binders.map((b) => b.unit.name).join('と') });
    if (joined.length) {
      this.fx({ type: 'callout', se: ['gatherSteps', 1.1, { k: 1 }], delay: 0.5, x: hb.x, y: this.head(hero).y - 150, text: `まわりの ${joined.length} 人も、群がって抱きついてきた……`, color: '#ff4fa3', size: 22, life: 2.2 });
      joined.forEach((u, i) => this.later(1.0 + 0.6 * i, () => { if (this.exp.units.includes(u)) this.speak(u, sceneLineFor(u.speciesId, 'bind') ?? pickLine(['わたしも、まぜて♡', 'ずるい、わたしの分も残しておいて♡', 'みんなで、ぎゅー♡ ……もうほどけないね'])); }));
      this.exp.refresh?.();
    }
    // 絶頂。ふだんより長く
    this.climax.startForced(climaxDurationSec(this.save.currentRun.climaxCount ?? 0) * S.durationMul);
  },

  /** 敗北の拘束に加わる子の行き先：主人公のまわりの空いたマス（いちばん近いところ） */
  defeatJoinSpot(u) {
    const hero = this.exp.hero;
    let best = null;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const x = hero.tx + dx;
        const y = hero.ty + dy;
        if (!this.exp.walk(x, y) || this.exp.unitAt(x, y)) continue;
        if (!reachOk(this.exp.map, hero.tx, hero.ty, x, y)) continue;   // 2026-12-12：高台の上と下には、寄らない
        const d = Math.max(Math.abs(u.tx - x), Math.abs(u.ty - y));
        if (!best || d < best.d) best = { x, y, d };
      }
    }
    return best;
  },

  // 絶頂が終わった：離されて、倒れ込む
  endDefeatShow() {
    const bound = this.bound;
    if (!bound?.defeatShow) return;
    const onEnd = bound.onShowEnd;
    this.drainDefeatWeb(bound.binders[0]?.unit);
    this.bound = null;
    this.emit('bindFormation', { formation: null });
    this.emit('boundEnd', { escaped: false, defeated: true }); this.growthWins?.delete('bind');
    this.emit('anim', { unit: this.exp.hero, tag: 'down' });
    const hb = this.body(this.exp.hero);
    this.fx({ type: 'callout', x: hb.x, y: this.head(this.exp.hero).y - 130, text: 'ぜんぶ、吸い尽くされた……', color: '#b85cff', size: 30, life: 2.0, rise: 12 });
    this.emit('persist');
    onEnd?.();
  },

  // 敗北の代償を刻む（永続デバフ）。勇者のウェブは、この前の場面で、もう空になっている（combatGiveUp.js の drainDefeatWeb）
  defeatMarks(d, present, culprits, cause) {
    const { B, p } = this;
    const H = B.defeatHarvest;
    const harvest = this.harvest;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    {
      // 永続デバフ「◯◯に弱い」：とどめの部位（あきらめたなら、誘いにも）。回想にも並べる
      for (const ev of this.weaknessOnDefeat(d)) harvest.debuffs.push(`${WEAKNESSES[ev.id].label} ${round1(ev.before)}% → ${round1(ev.after)}%`);
      this.fx({ type: 'wash', color: '#c2006b', alpha: 0.35, mode: 'full', life: 1.4, inSec: 0.2 });
      this.fx({ type: 'glyph', x: hb.x, y: hb.y + 42, style: 'heart', color: '#ff2d86', sub: '#ffd6ec', r: 90, life: 2.0, spin: 1.5 });
      this.fx({ type: 'callout', delay: 0.15, x: hb.x, y: hy - 70, text: '弱いところが、刻まれていく……', color: '#ff4fa3', size: 26, life: 1.8, rise: 16 });
      this.emit('se', { id: 'debuffDeepen' });
      this.emit('se', { id: 'conditionPermanent', delay: 0.35 });
      this.emit('persist');
    }
  },

  /**
   * この冒険で、さらわれた仲間（2026-12-04。敗北の回想に出す）。[{ id, name, byName, status, text }]
   *   ABDUCTED・RESCUE：さらわれたまま（拠点に戻っても、もういない）／LOST：夢の奥へ連れ去られた
   */
  defeatCompanionLosses() {
    const cs = this.save.currentRun.companions ?? {};
    const out = [];
    for (const [id, s] of Object.entries(cs)) {
      if (!s || s.status === 'ACTIVE' || !COMPANIONS[id]) continue;
      const name = COMPANIONS[id].name;
      const by = s.byName ? `${s.byName}に` : '';
      const text = s.status === 'LOST' ? `${by}夢の奥へ連れ去られた……もう戻らない` : `${by}さらわれたまま……助けられなかった`;
      out.push({ id, name, byName: s.byName ?? null, status: s.status, text, color: COMPANIONS[id].ring ?? '#c9a6ff' });
    }
    return out;
  },

  /** 雪辱ポイントの倍率を控える。負けの場面はウェブを空にしてから精算するので、それまで効いていた分を使う */
  keepRpTerms() {
    return (this.rpKeep ??= rpTerms(this.p, this.B));
  },

  // 学習（カモ度・最後に負けた技）と、癖・耐性の悪化を記録する。ランのリセットは呼び出し側
  finalizeDefeat(cashOut = null) {
    const d = this.defeated;
    if (!d) return;
    const { B, p } = this;
    const run = this.save.currentRun;
    this.keepRpTerms();
    // 演出を飛ばした場合にも、敗北の結果を同じにする。通常は最後の拍ですでに空。
    this.drainDefeatWeb(this.exp.units.find((u) => u.kind === 'enemy' && u.speciesId === d.raceId));

    const present = this.exp.units
      .filter((u) => u.kind === 'enemy' && this.exp.map.isVisible(u.tx, u.ty))
      .map((u) => u.speciesId);
    if (d.raceId) this.emit('learning', recordDefeat(p, {
      causeRaceId: d.raceId,
      skillId: d.skillId,
      defeatType: 'beatenDown',
      presentRaceIds: present,
      run: p.runCount,
      floor: run.floor,
      stageId: run.stageId ?? null
    }, B));

    if (!this.harvest) this.weaknessOnDefeat(d);   // 吸い尽くしの演出が無かったとき（テストなど）は、ここで弱さを刻む
    p.stats.defeatCount += 1;
    // 拠点の強化に使う雪辱ポイント
    const rpGain = this.eco.rpForDefeat(run.floor, this.runStats().climaxes, this.rpKeep.fall);
    earnRp(this.save, rpGain);
    cashOut?.();
    this.lastRpGain = run.earnedRp;
    // 図鑑・回想部屋：どの技で何回負けたか
    const entry = p.codex.entries[d.raceId];
    if (entry && d.skillId) {
      entry.defeatsBySkill ??= {};
      entry.defeatsBySkill[d.skillId] = (entry.defeatsBySkill[d.skillId] ?? 0) + 1;
    }
    this.emit('defeatRecap', this.buildDefeatRecap(d));
    p.runCount += 1;
    this.defeated = null;
    this.harvest = null;
    this.rpKeep = null;
    this.webDrainGrown = 0;
    this.stunTurns = 0;
    this.clearChoice();
    this.director.clear();
    this.climax.reset();
    this.buffs.clear();
    this.flashback.reset();
    this.emit('persist');
  },
};
