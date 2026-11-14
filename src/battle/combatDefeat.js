// File: src/battle/combatDefeat.js
// Combat のメソッド群：敗北（記録・吸い尽くし・敗北後の拘束演出・確定）。combat.js から Combat.prototype へ取り込む。
import { ENEMIES_BY_ID, ATTRS } from '../data/enemies.js';
import { DEFEAT_SKILLS } from '../data/defeatSkills.js';
import { SKILL_DEFS } from '../data/skills.js';
import { recordDefeat } from './learning.js';
import { expNeeded } from './damage.js';
import { climaxDurationSec } from './climaxController.js';
import { loseHeroExp } from './expDrain.js';
import { SKILL_STAGES } from '../data/skillStages.js';
import { sceneLineFor } from '../data/enemyDialogue.js';
import { ENEMY_HINTS, GENERAL_HINTS } from '../data/enemyHints.js';
import { CONDITIONS, condStageLabel } from '../data/conditioning.js';
import { themeOf } from '../data/enemyThemes.js';
import { charmAttrsOf } from '../data/charmAttrs.js';
import { perkMul, perkStep } from './enemyPerks.js';
import { HARVEST_LINES, bindTag } from './combatShared.js';

export const defeatMethods = {
  // 敗北の回想に出す内容（finalizeDefeat の中で集める）
  buildDefeatRecap(d, beforeLose) {
    const p = this.p;
    const rs = this.runStats();
    const name = ENEMIES_BY_ID[d.raceId]?.name ?? d.name;
    const hints = [ENEMY_HINTS[d.raceId], GENERAL_HINTS[p.stats.defeatCount % GENERAL_HINTS.length]].filter(Boolean);
    return {
      raceId: d.raceId,
      name,
      skill: DEFEAT_SKILLS[d.skillId]?.name ?? SKILL_STAGES[d.skillId]?.name ?? d.skillId,
      line: sceneLineFor(d.raceId, 'defeat'),
      theme: themeOf(d.raceId),
      expLost: rs.expLost,
      climaxes: rs.climaxes,
      peakLevel: rs.peakLevel,
      level: this.hs.level,
      defeats: p.codex?.entries?.[d.raceId]?.defeats ?? 0,
      loseHabit: { from: beforeLose, to: p.debuffs.loseHabit.byRace[d.raceId] ?? 0 },
      harvest: this.harvest ? { ...this.harvest } : null,
      rpGain: this.lastRpGain ?? 0,
      hints
    };
  },

  // 経験値を、すべて吸い尽くされた（レベル1・経験値0）：強制敗北
  exhaustDefeat(enemy) {
    if (this.defeated) return;
    this.exhausted = false;
    const binder = this.bound?.binders.find((b) => b.unit === enemy) ?? this.bound?.binders[0];
    const def = ENEMIES_BY_ID[enemy.speciesId];
    const skillId = binder?.skillId ?? def?.bindSkills?.[0] ?? def?.normalSkill;
    this.defeated = {
      raceId: enemy.speciesId, skillId, attr: binder?.attr ?? this.attrOf(enemy.speciesId), name: enemy.name, exhausted: true,
      binders: (this.bound?.binders ?? []).map((b) => ({ unit: b.unit, raceId: b.unit.speciesId, attr: b.attr, skillId: b.skillId, name: b.unit.name }))
    };
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    this.fx({ type: 'wash', color: '#3a0030', alpha: 0.5, mode: 'full', life: 2.2, inSec: 0.2 });
    this.fx({ type: 'callout', x: hb.x, y: hy - 120, text: '経験値を、すべて吸い尽くされた……', color: '#b85cff', size: 30, life: 2.4, rise: 10 });
    this.fx({ type: 'burst', x: hb.x, y: hy, shapes: ['heart', 'heartLine', 'dot'], colors: ['#b85cff', '#ff4fa3', '#ffd6ec'], count: 40, speed: [80, 260], size: [5, 11], life: 1.3, gravity: 60, glow: true });
    this.emit('se', { id: 'levelDown', gain: 1.2 });
    this.fallSting(1);
    this.emit('log', 'expExhausted', { name: enemy.name });
    this.later(0.5, () => { if (this.exp.units.includes(enemy)) this.speak(enemy, 'あれ……もう、なんにも残ってない♡ ぜーんぶ、わたしのものになっちゃったね'); });
    if (this.bound) {
      this.climax.abort?.();
      this.bound = null;
      this.emit('bindFormation', { formation: null });
      this.emit('boundEnd', { escaped: false, defeated: true });
    }
    this.emit('anim', { unit: hero, tag: 'down' });
    this.emit('persist');
  },

  // 絶頂開始時のHPドレインで倒れたとき
  defeatByClimax() {
    const binders = this.climaxBinders();   // 拘束役、または技で果てたシーンの子
    const soloAttr = this.solo?.attr;
    const first = binders[0];
    // 技の無いシーン（暴発など）で果てたときは、その子の拘束技（無ければ通常攻撃）で倒れたことにする
    const skillOf = (b) => b.skillId ?? ENEMIES_BY_ID[b.unit.speciesId]?.bindSkills?.[0] ?? ENEMIES_BY_ID[b.unit.speciesId]?.normalSkill;
    if (first && !this.defeated) {
      this.defeated = {
        raceId: first.unit.speciesId,
        skillId: skillOf(first),
        attr: first.attr ?? soloAttr,
        name: first.unit.name,
        binders: binders.map((b) => ({ unit: b.unit, raceId: b.unit.speciesId, attr: b.attr ?? soloAttr, skillId: skillOf(b), name: b.unit.name }))
      };
      const skillName = DEFEAT_SKILLS[this.defeated.skillId]?.name ?? this.defeated.skillId;
      this.emit('log', 'heroDefeated', { name: first.unit.name, skill: skillName });
    }
    this.emit('anim', { unit: this.exp.hero, tag: 'down' });
    if (this.solo) {
      this.solo = null;   // その子のシーンの最中に、果てて倒れた
      this.emit('soloSceneEnd', { defeated: true });
    }
    this.bound = null;
    this.emit('bindFormation', { formation: null });
    this.emit('boundEnd', { escaped: false, defeated: true });
    this.emit('se', { id: 'bindRelease', tx: this.exp.hero.tx, ty: this.exp.hero.ty });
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
    const harvest = { expLost: 0, levelsLost: 0, debuffs: [], enemies: present.map((u) => u.name), gold: 0 };
    // 所持金は貢がされない（拠点に戻るときに、雪辱ポイントに換わる）
    this.harvest = harvest;
    this.clearChoice();
    this.director.clear();

    // 拘束していた子がいれば：もう一度抱きすくめられ、絶頂が終わるまで吸われ続ける
    //   まわりにいたほかの子（拘束の技を持つ子）も、群がってきて拘束に加わる（拘束していた子がいなくても）
    const joiners = H.bindShow ? present.filter((u) => !binderUnits.includes(u) && u.decoyOf == null && ENEMIES_BY_ID[u.speciesId]?.bindSkills?.length) : [];
    const showUnits = H.bindShow ? [...binderUnits, ...joiners].slice(0, B.bound.maxBinders) : [];
    // 暗転と、勝ち誇る声
    this.fx({ type: 'wash', color: '#3a0030', alpha: 0.45, mode: 'full', life: showUnits.length ? 2.4 : H.firstWaveSec + H.waves * H.waveGapSec + H.tailSec + 0.6, inSec: 0.4 });
    this.fx({ type: 'callout', delay: 0.2, x: hb.x, y: hy - 80, text: '敗北……', color: '#ff4fa3', size: 46, life: 2.2, rise: 10 });
    this.emit('se', { id: 'levelDown', gain: 1.2 });
    this.emit('se', { id: 'temptPrelude', delay: 0.3, gain: 0.8 });
    const speaker = cause ?? present[0];
    if (speaker) this.later(0.6, () => this.speak(speaker, sceneLineFor(speaker.speciesId, 'defeat')));
    // 拘束していたほかの子たちも、順に勝ち誇る
    culprits.filter((u) => u !== speaker).forEach((u, i) => this.later(1.3 + 0.8 * i, () => { if (this.exp.units.includes(u)) this.speak(u, sceneLineFor(u.speciesId, 'defeat')); }));
    if (culprits.length > 1) this.fx({ type: 'callout', delay: 0.9, x: hb.x, y: hy - 120, text: `拘束していた ${culprits.length} 人が、群がってくる……`, color: '#ff4fa3', size: 24, life: 2.0 });
    // とどめを刺した子と、拘束していた子たちの永続能力が強くなる
    for (const u of culprits) this.growPerkOf(u);

    if (showUnits.length) {
      this.later(H.bindShow.startDelaySec, () => this.startDefeatShow(showUnits, () => {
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
        const sc = this.stackedFallMul();   // 重なる堕落
        const res = loseHeroExp(hs, Math.round((total / waves) * sc), {
          needFn: (lv) => expNeeded(lv, B), levelUp: B.battle.levelUp, minLevel: 1, keepHp: true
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
        this.emit('se', { id: 'expDrained', gain: 1 + 0.08 * w });
        this.emit('se', { id: 'expSquish', delay: 0.15, gain: 1.1 });
        this.emit('drainPulse', { strength: 1 });
        if (takers.length && w % 2 === 1) {
          const u = takers[Math.floor(Math.random() * takers.length)];
          this.speak(u, HARVEST_LINES[Math.min(HARVEST_LINES.length - 1, Math.floor((w / waves) * HARVEST_LINES.length))]);
        }
        if (w === waves - 1) this.fx({ type: 'callout', x: hb.x, y: hy - 130, text: 'ぜんぶ、吸い尽くされた……', color: '#b85cff', size: 30, life: 2.0, rise: 12 });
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
      u.moveTo(spot.x, spot.y);
      u.fromX = spot.x; u.fromY = spot.y;
      const to = this.body(u);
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
    this.later(0.4, () => this.speak(binders[0].unit, 'まだ終わりじゃないよ？ ……最後に、いちばん深いところまで吸ってあげる♡'));
    this.emit('log', 'defeatBindShow', { names: binders.map((b) => b.unit.name).join('と') });
    if (joined.length) {
      this.fx({ type: 'callout', delay: 0.5, x: hb.x, y: this.head(hero).y - 150, text: `まわりの ${joined.length} 人も、群がって抱きついてきた……`, color: '#ff4fa3', size: 22, life: 2.2 });
      joined.forEach((u, i) => this.later(1.0 + 0.6 * i, () => { if (this.exp.units.includes(u)) this.speak(u, sceneLineFor(u.speciesId, 'bind') ?? 'わたしも、まぜて♡'); }));
      this.exp.refresh?.();
    }
    // 絶頂（HP は減らない）。ふだんより長く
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
    this.bound = null;
    this.emit('bindFormation', { formation: null });
    this.emit('boundEnd', { escaped: false, defeated: true });
    this.emit('anim', { unit: this.exp.hero, tag: 'down' });
    const hb = this.body(this.exp.hero);
    this.fx({ type: 'callout', x: hb.x, y: this.head(this.exp.hero).y - 130, text: 'ぜんぶ、吸い尽くされた……', color: '#b85cff', size: 30, life: 2.0, rise: 12 });
    this.emit('persist');
    onEnd?.();
  },

  // 敗北の代償を刻む（負け癖・蓄積デバフ・耐性・拠点の強化）
  defeatMarks(d, present, culprits, cause) {
    const { B, p } = this;
    const H = B.defeatHarvest;
    const harvest = this.harvest;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    // 負け癖：無理やり負かされたときは上がらない。自分からあきらめたときだけ
    const voluntary = Boolean(this.save.currentRun.gaveUp);
    {
      const byRace = p.debuffs.loseHabit.byRace;
      const seenRace = new Set([d.raceId]);
      // その場にいただけの子（手を出していない子）は、負け癖が上がらない
      for (const u of present) {
        if (seenRace.has(u.speciesId)) continue;
        seenRace.add(u.speciesId);
        if (!voluntary) continue;
        if (!culprits.includes(u) && !u.hitHero) continue;   // 技を当てた子・拘束した子だけ
        if (Math.random() >= H.bystanderLoseChance) continue;
        const before = byRace[u.speciesId] ?? 0;
        if (before >= B.habit.loseMax) continue;
        byRace[u.speciesId] = before + 1;
        harvest.debuffs.push(`負け癖・${u.name} ${before} → ${before + 1}`);
        this.emit('log', 'loseHabitUp', { name: u.name, stage: before + 1 });
      }
      // 拘束していたほかの子たちも、負かした子と同じように刻む（負け癖・永続デバフ）
      for (const u of culprits) {
        if (u.speciesId === d.raceId) continue;
        const before = byRace[u.speciesId] ?? 0;
        const next = voluntary ? Math.min(B.habit.loseMax, before + 1 + (H.causeLoseExtra ?? 0)) : before;
        if (next > before) {
          byRace[u.speciesId] = next;
          harvest.debuffs.push(`負け癖・${u.name} ${before} → ${next}`);
          this.emit('log', 'loseHabitUp', { name: u.name, stage: next });
        }
        const cid = Object.keys(CONDITIONS).find((id) => CONDITIONS[id].source === u.speciesId);
        if (cid) {
          const ev = [];
          const n = (B.conditioning.defeatOnsets ?? 1) + perkStep(p, u.speciesId, 'deepMark');
          for (let k = 0; k < n; k++) ev.push(...this.conditions.markOnset(cid, `defeat:${p.runCount}:${u.speciesId}:${k}`));
          if (ev.length) {
            harvest.debuffs.push(`${condStageLabel(cid, this.conditions.stage(cid))}に悪化`);
            this.handleEvents(ev, u, null);
          }
        }
      }
      // 負かした敵の負け癖は、さらに深く
      if (H.causeLoseExtra && voluntary) {
        const before = byRace[d.raceId] ?? 0;
        const next = Math.min(B.habit.loseMax, before + H.causeLoseExtra);
        if (next > before) {
          byRace[d.raceId] = next;
          harvest.debuffs.push(`負け癖・${ENEMIES_BY_ID[d.raceId]?.name ?? d.raceId} ${before} → ${next}`);
          this.emit('log', 'loseHabitUp', { name: ENEMIES_BY_ID[d.raceId]?.name ?? d.raceId, stage: next });
        }
      }
      // まわりの敵の蓄積デバフが、どっと溜まる
      if (H.condFill) {
        const done = new Set();
        for (const u of present) {
          const cid = Object.keys(CONDITIONS).find((id) => CONDITIONS[id].source === u.speciesId);
          if (!cid || done.has(cid)) continue;
          done.add(cid);
          this.handleEvents(this.conditions.gain(cid, H.condFill, { floorKey: this.floorKey() }), u, null);
        }
      }
      // 雪辱ポイントで得た永続能力まで、吸われる
      for (let i = 0; i < (B.rpDrain.defeatCount ?? 0); i++) {
        const thief = (i === 0 ? cause : null) ?? present[i % Math.max(1, present.length)];
        const r = thief ? this.eco.drainBaseUpgrade(thief) : null;
        if (r) harvest.debuffs.push(`${r.name} ${r.before} → ${r.after}段（拠点の強化を吸われた）`);
      }
      // 負かした敵の蓄積デバフ：発症を1回ぶん刻む（永続段階へ近づく）
      const condId = Object.keys(CONDITIONS).find((id) => CONDITIONS[id].source === d.raceId);
      if (condId) {
        // 負かした子の蓄積デバフは、負けただけで永続段階が進むくらい深く刻まれる
        const events = [];
        const nMark = (B.conditioning.defeatOnsets ?? 1) + perkStep(p, d.raceId, 'deepMark');
        for (let k = 0; k < nMark; k++) events.push(...this.conditions.markOnset(condId, `defeat:${p.runCount}:${k}`));
        const st = this.conditions.stage(condId);
        harvest.debuffs.push(events.length
          ? `${condStageLabel(condId, st)}に悪化`
          : `${CONDITIONS[condId].name}が体に染みついた`);
        if (events.length && cause) this.handleEvents(events, cause, null);
      }
      // その場にいたほかの子の蓄積デバフにも、発症が刻まれる
      const marked = new Set([condId, ...culprits.map((u) => Object.keys(CONDITIONS).find((id) => CONDITIONS[id].source === u.speciesId))]);
      for (const u of present) {
        const cid = Object.keys(CONDITIONS).find((id) => CONDITIONS[id].source === u.speciesId);
        if (!cid || marked.has(cid)) continue;
        marked.add(cid);
        const ev = [];
        for (let k = 0; k < (B.conditioning.bystanderOnsets ?? 0); k++) ev.push(...this.conditions.markOnset(cid, `defeat:${p.runCount}:by:${k}`));
        if (ev.length) {
          harvest.debuffs.push(`${condStageLabel(cid, this.conditions.stage(cid))}に悪化`);
          this.handleEvents(ev, u, null);
        }
      }
      // まわりの敵のチャームポイントの耐性が、さらに下がる
      const attrs = new Set();
      for (const u of present) for (const a of charmAttrsOf(u.speciesId)) attrs.add(a);
      for (const attr of [...attrs].slice(0, H.maxResistAttrs)) {
        const cur = p.resistances[attr] ?? 0;
        const next = Math.max(B.resist.floor, cur - H.resistDrop);
        if (next === cur) continue;
        p.resistances[attr] = next;
        harvest.debuffs.push(`${ATTRS[attr].label}耐性 ${cur} → ${next}`);
      }
      this.fx({ type: 'wash', color: '#c2006b', alpha: 0.35, mode: 'full', life: 1.4, inSec: 0.2 });
      this.fx({ type: 'glyph', x: hb.x, y: hb.y + 42, style: 'heart', color: '#ff2d86', sub: '#ffd6ec', r: 90, life: 2.0, spin: 1.5 });
      this.fx({ type: 'callout', delay: 0.15, x: hb.x, y: hy - 70, text: '負け癖が刻まれていく……', color: '#ff4fa3', size: 26, life: 1.8, rise: 16 });
      this.emit('se', { id: 'debuffDeepen' });
      this.emit('se', { id: 'conditionPermanent', delay: 0.35 });
      this.emit('persist');
    }
  },

  // 学習（カモ度・最後に負けた技）と、癖・耐性の悪化を記録する。ランのリセットは呼び出し側
  finalizeDefeat() {
    const d = this.defeated;
    if (!d) return;
    const { B, p } = this;
    const run = this.save.currentRun;
    // 種族レベル：ゲームオーバーにした子と、そばにいた子
    {
      const killer = this.exp.units.find((u) => u.kind === 'enemy' && u.speciesId === d.raceId);
      this.raceGain(killer ?? d.raceId, B.raceLevel.gameOverPts);
      const others = new Set();
      for (const u of this.exp.units) {
        if (u.kind !== 'enemy' || u.speciesId === d.raceId || others.has(u.speciesId) || !this.exp.map.isVisible(u.tx, u.ty)) continue;
        others.add(u.speciesId);
        this.raceGain(u, B.raceLevel.gameOverOtherPts);
      }
    }

    const present = this.exp.units
      .filter((u) => u.kind === 'enemy' && this.exp.map.isVisible(u.tx, u.ty))
      .map((u) => u.speciesId);
    this.emit('learning', recordDefeat(p, {
      causeRaceId: d.raceId,
      skillId: d.skillId,
      defeatType: 'beatenDown',
      presentRaceIds: present,
      run: p.runCount,
      floor: run.floor
    }, B));

    const byRace = p.debuffs.loseHabit.byRace;
    const beforeLose = byRace[d.raceId] ?? 0;
    const gaveUp = Boolean(this.save.currentRun.gaveUp);   // 負け癖は、自分からあきらめたときだけ
    if (gaveUp) {
      byRace[d.raceId] = Math.min(B.habit.loseMax, (byRace[d.raceId] ?? 0) + 1 + perkStep(p, d.raceId, 'habitRoots'));
      this.emit('log', 'loseHabitUp', { name: d.name, stage: byRace[d.raceId] });
      this.deepenDebuff(`lose:${d.raceId}`, `負け癖・${d.name}`);
    }

    // 拘束していたほかの子たちへの負け癖・その部位の耐性も
    for (const bd of d.binders ?? []) {
      if (bd.raceId === d.raceId) continue;
      if (gaveUp) {
        byRace[bd.raceId] = Math.min(B.habit.loseMax, (byRace[bd.raceId] ?? 0) + 1 + perkStep(p, bd.raceId, 'habitRoots'));
        this.emit('log', 'loseHabitUp', { name: bd.name, stage: byRace[bd.raceId] });
      }
      const a2 = bd.attr === 'all' ? 'mouth' : bd.attr;
      if (a2 !== (d.attr === 'all' ? 'mouth' : d.attr) && p.resistances[a2] !== undefined) {
        const c2 = p.resistances[a2];
        p.resistances[a2] = Math.max(B.resist.floor, c2 - Math.round(B.battle.defeatResistDrop * perkMul(p, bd.raceId, 'resistBreak')));
        if (p.resistances[a2] !== c2) this.emit('log', 'resistDown', { attr: ATTRS[a2].label, from: c2, to: p.resistances[a2] });
      }
    }
    const attr = d.attr === 'all' ? 'mouth' : d.attr;
    const cur = p.resistances[attr] ?? 0;
    const next = Math.max(B.resist.floor, cur - Math.round(B.battle.defeatResistDrop * perkMul(p, d.raceId, 'resistBreak')));
    if (next !== cur) {
      p.resistances[attr] = next;
      this.emit('log', 'resistDown', { attr: ATTRS[attr].label, from: cur, to: next });
      this.deepenDebuff(`res_${attr}`, `${ATTRS[attr].label}耐性`);
    }

    p.stats.defeatCount += 1;
    // 拠点の強化に使う雪辱ポイント
    const rpGain = this.eco.rpForDefeat(run.floor, this.runStats().climaxes);
    p.rp = (p.rp ?? 0) + rpGain;
    this.lastRpGain = rpGain;
    // 図鑑・回想部屋：どの技で何回負けたか
    const entry = p.codex.entries[d.raceId];
    if (entry && d.skillId) {
      entry.defeatsBySkill ??= {};
      entry.defeatsBySkill[d.skillId] = (entry.defeatsBySkill[d.skillId] ?? 0) + 1;
    }
    this.emit('defeatRecap', this.buildDefeatRecap(d, beforeLose));
    p.runCount += 1;
    this.defeated = null;
    this.harvest = null;
    this.stunTurns = 0;
    this.clearChoice();
    this.director.clear();
    this.climax.reset();
    this.buffs.clear();
    this.flashback.reset();
    this.emit('persist');
  },
};
