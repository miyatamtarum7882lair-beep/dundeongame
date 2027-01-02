// File: src/battle/enemy/cues.js
// 敵の技の合図と声：合図の順番、技の名前の札、出会い・勝ちほこりのセリフ
import { PROFILE, PROFILE_MOOD } from '../../data/balance/profile.js';
import { SKILL_DEFS } from '../../data/skills.js';
import { STAGE_FX } from '../stageFx.js';
import { familiarLineFor } from '../../data/enemyDialogue.js';
import { DEFEAT_SKILLS } from '../../data/defeatSkills.js';
import { girlDomainOf, isDomainSkill } from '../../data/girlDomains.js';
import { SKILL_STAGES } from '../../data/skillStages.js';
import { isEvolved } from '../skillEvolution.js';
import { treeFlag, webTalents } from '../skillTree.js';
import { cuesFor } from '../skillStage.js';
import { hitSoundOf } from '../../data/skillSounds.js';

export const enemyCueMethods = {
  // 台本のキュー（at の指定は無視して全部）を、その場で流す
  runCueList(e, list, at = 'start', flags = {}) {
    if (!list?.length) return false;
    const hero = this.exp.hero;
    const context = {
      hero: { body: this.body(hero), head: this.head(hero) },
      enemy: { body: this.body(e), head: this.head(e) },
      dir: { dx: Math.sign(e.tx - hero.tx), dy: Math.sign(e.ty - hero.ty) },
      def: SKILL_DEFS[e.pendingSkill?.skillId] ?? {},
      attr: null, index: 0, count: 1, progress: at === 'end' ? 1 : 0,
      hpLoss: 0, mpLoss: 0, expLost: 0,
      theme: this.theme(e)
    };
    for (const cue of list) {
      if (!this.cueAllowed(cue, flags)) continue;
      const build = STAGE_FX[cue.id];
      if (!build) {
        console.warn(`Unknown skill stage effect: ${cue.id}`);
        continue;
      }
      for (const fx of build({ ...context, opts: cue })) {
        this.fx({ ...fx, delay: (fx.delay ?? 0) + (cue.delay ?? 0) });
      }
    }
    return true;
  },

  // when: 'accepted' / ['!resisted', 'evolved'] のような条件
  cueAllowed(cue, flags) {
    if (!cue.when) return true;
    const list = Array.isArray(cue.when) ? cue.when : [cue.when];
    return list.every((w) => (w.startsWith('!') ? !flags[w.slice(1)] : Boolean(flags[w])));
  },

  // 前に負けた敵と再会したとき：勝った記憶で煽ってくる。負けた回数が多いほど強く
  encounterTaunt(u) {
    const defeats = this.p.codex?.entries?.[u.speciesId]?.defeats ?? 0;
    if (defeats <= 0) return;
    const C = this.B.encounterTaunt;
    const tier = defeats >= C.tiers[2] ? 2 : defeats >= C.tiers[1] ? 1 : 0;
    const theme = this.theme(u);
    const b = this.body(u);
    const h = this.head(u);
    this.speak(u, familiarLineFor(u.speciesId, tier));
    const maid = u.speciesId === PROFILE.id;
    if (maid) this.emit('maidReaction', { unit: u, kind: 'return', tier });
    this.emit('log', 'enemyRemembers', { name: u.name, count: defeats });
    this.fx({ type: 'burst', x: h.x + (maid ? PROFILE_MOOD.heartSide : 0), y: h.y + (maid ? PROFILE_MOOD.heartDown : 0), shapes: ['heart', 'heartLine'], colors: [theme.main, theme.glow, theme.accent],
      count: 6 + tier * 8, speed: [40, 120 + tier * 60], size: [5, 9 + tier * 2], life: 1.0, gravity: -40, glow: tier > 0 });
    if (tier >= 1) this.fx({ type: 'glyph', x: b.x, y: b.y + 42, style: 'heart', color: theme.main, sub: theme.glow, r: 40 + tier * 12, life: 1.6 });
    if (tier >= 2) this.fx({ type: 'wash', color: theme.main, alpha: 0.18, life: 1.2 });
    this.emit('se', { id: tier >= 1 ? 'temptPrelude' : 'warning', tx: u.tx, ty: u.ty, gain: 0.6 + 0.2 * tier });
  },

  // 敵が強くなったときの演出
  celebrateEnemy(unit, text) {
    const theme = this.theme(unit);
    const b = this.body(unit);
    const h = this.head(unit);
    this.fx({ type: 'glyph', x: b.x, y: b.y + 42, style: 'heart', color: theme.main, sub: theme.glow, r: 58, life: 1.8, spin: 2 });
    this.fx({ type: 'burst', x: b.x, y: h.y, shapes: ['heart', 'heart', 'heartLine'], colors: [theme.main, theme.glow, theme.accent], count: 18, speed: [80, 220], size: [5, 10], life: 1.0, gravity: -40, glow: true });
    this.fx({ type: 'ring', x: b.x, y: b.y, r: 80, color: theme.main, width: 6, alpha: 0.7, life: 0.5 });
    this.fx({ type: 'callout', x: b.x, y: h.y - 30, text, color: theme.main, size: 26 });
    this.emit('anim', { unit, tag: 'skill_sexyPose' });
  },

  // 技名。進化済みの技は「・改」が付く
  skillLabel(skillId, unit = null) {
    const name = (isDomainSkill(skillId) && unit?.speciesId ? girlDomainOf(unit.speciesId).name : null) ?? DEFEAT_SKILLS[skillId]?.name ?? SKILL_STAGES[skillId]?.name ?? (isDomainSkill(skillId) ? '蜜室' : skillId);   // 蜜室の技は、その子の蜜室の名前（2026-12-30）
    const tag = unit ? this.girlHook?.('skillTag', unit, skillId) : null;   // 女の子のしくみ（見習いサキュバスの実習済み）
    const base = tag ? `${name}・${tag}` : name;
    const plus = unit?.speciesId && webTalents(this.p, unit.speciesId, this.B).plus.has(skillId) ? '＋' : '';   // ウェブで強くなった技（2026-12-31）
    return `${unit && (isEvolved(this.p, unit.speciesId, skillId) || this.ultKai(unit, skillId)) ? `${base}・改` : base}${plus}`;
  },

  /** ウェブの 2 周目のごほうび「必殺技・改」が開いていて、その技が必殺技か */
  ultKai(unit, skillId) {
    return Boolean(unit?.speciesId && SKILL_DEFS[skillId]?.ultimate && treeFlag(this.p, unit.speciesId, 'lap.kai', this.B));
  },

  shouldBanner(def, rawStage) {
    return rawStage?.banner ?? this.B.stage.bannerCategories.includes(def.category);
  },

  emitSkillName(e, skillId, holdSec) {
    const def = SKILL_DEFS[skillId];
    if (!def || !this.shouldBanner(def, SKILL_STAGES[skillId])) return;
    if (def.ultimate) {
      this.stage.note('ultimate');
      this.emit('skillName', { key: skillId, title: this.skillLabel(skillId, e), sub: e.name, attr: def.attr, color: this.theme(e).main, holdSec: Math.max(holdSec, 3.4), ultimate: true, raceId: e.speciesId });
      return;
    }
    this.emit('skillName', {
      key: skillId,
      title: this.skillLabel(skillId, e),
      sub: e.name,
      attr: def.attr ?? this.attrOf(e.speciesId),
      color: this.theme(e).main,
      holdSec
    });
  },

  stageContext(perf, index, progress, losses) {
    const { e, def, attr } = perf.payload;
    const hero = this.exp.hero;
    return {
      hero: { body: this.body(hero), head: this.head(hero) },
      enemy: { body: this.body(e), head: this.head(e) },
      dir: { dx: Math.sign(e.tx - hero.tx), dy: Math.sign(e.ty - hero.ty) },
      def, attr, index, count: perf.stage.hits.count, progress,
      theme: this.theme(e),
      ...losses
    };
  },

  runCues(perf, at, index, losses = { hpLoss: 0, mpLoss: 0, expLost: 0 }) {
    const { e, def } = perf.payload;
    const { stage } = perf;
    const count = stage.hits.count;
    const progress = at === 'start' ? 0 : at === 'end' ? 1 : count > 1 ? index / (count - 1) : 0;
    const context = this.stageContext(perf, index, progress, losses);
    const flags = perf.payload.flags ?? {};
    for (const cue of cuesFor(stage.fx, at, index, count)) {
      if (!this.cueAllowed(cue, flags)) continue;
      const build = STAGE_FX[cue.id];
      if (!build) {
        console.warn(`Unknown skill stage effect: ${cue.id}`);
        continue;
      }
      for (const fx of build({ ...context, opts: cue })) {
        this.fx({ ...fx, delay: (fx.delay ?? 0) + (cue.delay ?? 0) });
      }
    }
    for (const cue of cuesFor(stage.se, at, index, count)) {
      if (!this.cueAllowed(cue, flags)) continue;
      // 見せる技（ポーズ・魅了）は、警告音の代わりに、部位ごとの「見せる音」（2026-12-01。core/girlAttackSynth.js charmPose）
      const id = cue.id === '$skill' ? (def.se === 'warning' && def.fx === 'pose' ? 'charmPose' : hitSoundOf(perf.payload.skillId, def.se)) : cue.id;   // 2026-12-28：使い回しの多い音は、技ごとに振り分ける（data/skillSounds.js）
      if (!id) continue;
      const from = cue.gain ?? 1;
      const to = cue.gainEnd ?? from;
      this.emit('se', {
        id, tx: e.tx, ty: e.ty,
        gain: from + (to - from) * progress,
        delay: cue.delay ?? 0,
        // 技ごとの音の個性（同じ SE でも、敵と技で音色が変わる）
        params: { progress, attr: def.attr, variant: `${e.speciesId}:${perf.payload.skillId ?? ''}`, ...(cue.params ?? {}) }
      });
    }
  }
};
