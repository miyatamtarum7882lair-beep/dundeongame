// File: src/battle/combatWebCore.js
// Combat のメソッド群：スキルウェブの中央「魔性の力」（2026-12-01。data/webCores.js・数値は balance.webCore）
//   中央が開いた（魔性の）子だけが使う。その子の魅力・収穫のしかた・主人公に屈辱を味わわせる方法
import { treeEffects } from './skillTree.js';
import { ENEMIES_BY_ID, ATTRS } from '../data/enemies.js';
import { SKILL_DEFS } from '../data/skills.js';
import { ATTR_WEAKNESS } from '../data/weaknesses.js';
import { GEAR_BY_GIRL } from '../data/forcedGear.js';
import { lineageOf, LINEAGES } from '../data/lineages.js';
import { chebyshev } from '../dungeon/gridMath.js';
import { pick } from '../core/util.js';
import { alive, isCopy } from './unitQuery.js';

const W = (c) => c.B.webCore ?? {};

export const webCoreMethods = {
  /** その子の魔性の力（中央が開いていなければ null） */
  webCoreOf(e) {
    if (!e?.speciesId || isCopy(e)) return null;   // 素質と同じく、分身は持たない
    return treeEffects(this.p, e.speciesId, this.B).find((x) => x.kind === 'core') ?? null;
  },

  /** 力の名前の札と台詞（{n} は回数） */
  webCoreShow(e, core, n = null, sub = '') {
    if (!alive(this, e)) return;
    const b = this.body(e);
    const th = this.theme(e);
    this.fx({ type: 'callout', x: b.x, y: this.head(e).y - 58, text: `✦ 魔性の力「${core.name}」`, color: '#ffd36b', size: 15, life: 1.6, rise: 6 });
    this.emit('se', { id: 'glyphHum', tx: e.tx, ty: e.ty, gain: 0.45 });   // 2026-12-11：SE（前は無音）
    if (sub) {
      const hb = this.body(this.exp.hero);
      this.fx({ type: 'callout', delay: 0.3, x: hb.x, y: this.head(this.exp.hero).y - 120, text: sub, color: th.main, size: 20, life: 2.2, wobble: 0.05 });
    }
    const line = pick(core.lines ?? []);
    if (line) this.later(0.4, () => { if (alive(this, e)) this.speak(e, line.replace('{n}', String(n ?? ''))); });
  },

  /** 吸う量の倍率（useSkill の mpMul から）：呼び名・見物の数（戦利品の回数は、暴発の負けぐせ combatRelease.burstHabitDrainMul に任せる） */
  webCoreDrainMul(e) {
    const C = W(this);
    let m = 1;
    const nick = this.save.currentRun?.nickname;
    if (nick && nick.floor === this.save.currentRun.floor && (lineageOf(e.speciesId) === nick.lineage || e.speciesId === nick.sp)) m *= C.nickname?.mul ?? 1.15;
    const aud = this.bound?.audience;
    if (aud && this.bound.binders.some((b) => b.unit === e)) m *= 1 + Math.min(C.audience?.max ?? 0.4, (C.audience?.per ?? 0.08) * aud.watchers.length);
    return m;
  },

  /** 技が当たった（combatEnemy から）：呼び名・根こそぎ・部位の刻印 */
  webCoreSkillHit(e, pl) {
    const core = this.webCoreOf(e);
    if (!core || this.defeated) return;
    const C = W(this);
    const run = this.save.currentRun;
    const hero = this.exp.hero;
    if (core.type === 'nickname' && Math.random() < (C.nickname?.chance ?? 0.35)) {
      const fresh = run.nickname?.sp !== e.speciesId || run.nickname?.floor !== run.floor;
      run.nickname = { sp: e.speciesId, by: e.name, name: core.nick, lineage: lineageOf(e.speciesId), floor: run.floor };
      if (fresh) {
        this.webCoreShow(e, core, null, `「${core.nick}」と呼ばれるようになった……`);
        this.emit('log', 'girlNote', { text: `${e.name}に「${core.nick}」と呼ばれるようになった（この階のあいだ、${LINEAGES[lineageOf(e.speciesId)]?.name ?? e.name}の子みんなに、強く吸われる）` });
      } else {
        const hb = this.body(hero);
        this.fx({ type: 'callout', x: hb.x + 50, y: this.head(hero).y - 40, text: `「${core.nick}」`, color: this.theme(e).main, size: 16, life: 1.0, rise: 10 });
      }
    }
    if (core.type === 'harvest' && (pl.total?.exp ?? 0) > 0 && Math.random() < (C.harvest?.chance ?? 0.5)) {
      const before = new Set(this.spills?.() ?? []);
      this.spillFrom?.(e, C.harvest?.spill ?? 1, { near: true, noCallout: true, quiet: true });
      const made = (this.spills?.() ?? []).filter((s) => !before.has(s));
      const pickers = this.exp.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && !u.decoyOf && chebyshev(u.tx, u.ty, e.tx, e.ty) <= (C.harvest?.allyRange ?? 3));
      for (const s of made) { const u = pickers.sort((a, b) => chebyshev(a.tx, a.ty, s.x, s.y) - chebyshev(b.tx, b.ty, s.x, s.y))[0]; if (u) this.spillPick(u, s); }
      if (made.length) this.webCoreShow(e, core, null, '吸われた分が、もうひと粒こぼれて……目の前で拾われた');
    }
    if (core.type === 'charmMark') {
      const def = ENEMIES_BY_ID[e.speciesId];
      const a = SKILL_DEFS[pl.skillId]?.attr;
      const mine = def?.attr === 'all' || a === def?.attr || def?.sourceAttrs?.includes(a);
      const wid = ATTR_WEAKNESS[a];
      if (mine && wid && Math.random() < (C.charmMark?.chance ?? 0.5)) {
        this.gainWeakness?.(wid, C.charmMark?.pct ?? 1.5, { delay: 0.7, quiet: true });
        this.webCoreShow(e, core, null, `${ATTRS[a]?.label ?? ''}に、その子の形を刻まれた……`);
      }
    }
  },

  /** 捕まった（startBound の終わりから）：見物 */
  webCoreBindStart(e) {
    const core = this.webCoreOf(e);
    if (!core || !this.bound) return;
    const C = W(this).audience ?? {};
    if (core.type === 'audience') {
      const hero = this.exp.hero;
      const watchers = this.exp.units.filter((u) => u !== e && u.kind === 'enemy' && u.hp > 0 && !u.decoyOf && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= (C.range ?? 8));
      for (const u of watchers) {
        u.lured = true;
        for (let k = 0; k < (C.steps ?? 2) && chebyshev(u.tx, u.ty, hero.tx, hero.ty) > 2; k++) this.exp.stepTowardUnit?.(u, hero);
        u.setDir?.(hero.tx - u.tx, hero.ty - u.ty);
      }
      this.bound.audience = { by: e.id, watchers: watchers.map((u) => u.id) };
      this.exp.refresh?.();
      this.webCoreShow(e, core, null, watchers.length ? `${watchers.length} 人に、見物されている……` : 'だれかに、見られている気がする……');
      for (const u of watchers.slice(0, 4)) this.later(0.5 + 0.3 * watchers.indexOf(u), () => { if (alive(this, u)) this.speak(u, pick(['わぁ……♡', 'みんなで見てるよ♡', 'あんな顔、するんだ', 'ねえ、恥ずかしくないの？', '見られてるのに、止まらないんだ？', 'あとで、わたしにも同じ顔して見せてね♡', 'ふふ、捕まってるとこ、特等席で見ちゃお'])); });
    }
    if (core.type === 'tribute') this.webCoreShow(e, core, null, '捕まっているあいだ、お金を取られていく……');
  },

  /** 捕まっているあいだ（1 秒ごと。bindSecond から）：貢がせ */
  webCoreBindSecond(e) {
    const core = this.webCoreOf(e);
    if (core?.type !== 'tribute') return;
    const C = W(this).tribute ?? {};
    const run = this.save.currentRun;
    const g = Math.floor((run.gold ?? 0) * (C.perSec ?? 0.02));
    if (g <= 0) return;
    run.gold -= g;
    e.tributeGold = (e.tributeGold ?? 0) + g;
    const hb = this.body(this.exp.hero);
    this.fx({ type: 'damage', x: hb.x + (Math.random() - 0.5) * 60, y: this.head(this.exp.hero).y - 30, text: `-${g}G`, style: 'mp' });
  },

  /** 拘束が終わった：見ていた子は、見て覚える（ウェブが進む） */
  webCoreBindEnd(bound) {
    const aud = bound?.audience;
    if (!aud) return;
    const C = W(this).audience ?? {};
    for (const id of aud.watchers) {
      const u = this.exp.units.find((x) => x.id === id && x.hp > 0);
      if (u) this.treeGain?.(u, { charm: C.web ?? 3, cruel: C.web ?? 3, tease: C.web ?? 3 }, u);
    }
  },

  /** 果てた瞬間（climaxStart）：果てさせた子を覚えておく */
  webCoreClimaxStart() {
    this.webCoreBy = this.climaxBinders?.()[0]?.unit ?? this.climaxBy ?? this.solo?.units?.[0] ?? null;
  },

  /** 果て終わった（climaxEnd のあと）：戦利品・首輪・貢がせ・余韻の収穫 */
  webCoreClimaxEnd() {
    const e = this.webCoreBy;
    this.webCoreBy = null;
    this.talentClimaxEnd(e);   // 素質「もうひと粒」（2026-12-31）
    const core = this.webCoreOf(e);
    if (!core || !alive(this, e) || this.defeated) return;
    const C = W(this);
    const run = this.save.currentRun;
    if (core.type === 'trophy') {
      const t = (this.p.webTrophies ??= {});
      t[e.speciesId] = (t[e.speciesId] ?? 0) + 1;
      const n = t[e.speciesId];
      this.webCoreShow(e, core, n, `${e.name}で果てた回数：${n} 回`);
      this.emit('log', 'girlNote', { text: `${e.name}の「${core.name}」：${n} 回目` });
      this.addBurstHabit?.(e);   // 回数を刻まれるたびに、その子への負けぐせ（吸われやすさ・暴発しやすさは、そちらで 1 本）
      this.emit('persist');
    }
    if (core.type === 'collar') {
      const id = core.gear ?? GEAR_BY_GIRL[e.speciesId]?.gear ?? 'loserCollar';
      if (this.gearPut?.(e, id)) this.webCoreShow(e, core);
    }
    if (core.type === 'tribute') {
      const g = Math.floor((run.gold ?? 0) * (C.tribute?.climax ?? 0.2));
      if (g > 0) {
        run.gold -= g;
        const total = (e.tributeGold ?? 0) + g;
        e.tributeGold = 0;
        this.webCoreShow(e, core, null, `お金を ${total}G 取られて、目の前で数えられた……`);
      }
    }
    if (core.type === 'afterglow') {
      const hero = this.exp.hero;
      let n = 0;
      for (const s of [...(this.spills?.() ?? [])]) if (!this.spillLocked?.(s) && chebyshev(s.x, s.y, hero.tx, hero.ty) <= (C.afterglow?.range ?? 4)) { this.spillPick(e, s); n += 1; }
      this.addDensity?.(C.afterglow?.density ?? 60);
      this.webCoreShow(e, core, null, n ? `こぼれたものを、${n} つ、ぜんぶ拾われた……` : '余韻のまま、抱きしめられている……');
    }
  }
};
