// File: src/battle/combatBigBody.js
// Combat のメソッド群：大きな胸・お尻（2026-12-01。docs/stage4/design.md 3-6）。数値は balance.bigBody、子ごとの部位は balance.girls[子].body
//   育つ      ：吸うたび・こぼれを拾うたびに、その子の胸・お尻が育つ（大きさ 1〜5）。大きいほど、吸う量が増える
//   はち切れ  ：大きさ 5 になると、予告のあと、留め具がハートになって飛び散る（リアルタイムの弾。当たるとこぼれる）。
//               そのあと burstTurns ターン、その子の技はどれもこぼれ技になり、吸う量も大きい
//   弾力      ：その子のチャームポイントの側（bounce：front 正面／back 背中）から叩くと、弾き返される。ダメージが減り、
//               主人公は 1 マス押し戻され、ときどきこぼれる（育つほど、こぼれやすい）
//   圧        ：胸・お尻の技で押しつけられるたびに、主人公に圧がたまる。満タンで、まとめてこぼれる（まわりの子の大きさの合計ぶん）。
//               まわりに胸・お尻の大きい子がいなければ、少しずつ抜ける
//   下敷き    ：大きなお尻で座られる・大きな胸でのしかかられる（UNDER の技）と、数ターン動けず、毎ターンこぼれる（まわりの子が拾う）。
//               のしかかっている子を叩くと、1 回ごとに 1 ターン短くなる
//   通路ふさぎ：block の子が幅 1 の通路にいると、どの向きから叩いても弾力で弾き返される（回り道するか、通路の外でたたく）
//   揺れの波紋：大きさ 3 以上の子のとなりにいると、揺れの波紋で見とれやすい（大きいほど）
//   谷間にしまう：胸の大きい子が拾った雫は、谷間にしまわれる（頭上に「谷間◯」）。その子を倒すと、まとめてこぼれ出る（拾い戻せる）
//   画面は揺らさない（揺れるのは、女の子の絵だけ）
import { chebyshev } from '../dungeon/gridMath.js';

const PARTS = ['bust', 'hip'];
// 下敷きにする技（お尻で座る・胸でのしかかる）
const UNDER = { mmWeight: 'bust', ofWeight: 'bust', mnSit: 'hip', mnUlt: 'hip', hmHip: 'hip', smCrush: 'hip' };
const PART_LABEL = { bust: '胸', hip: 'お尻' };
const C = (c) => c.B.bigBody ?? {};

export const bigBodyMethods = {
  /** その子の大きな部位の設定（balance.girls[子].body）。無ければ null */
  bodyCfg(e) {
    return (e?.kind === 'enemy' && this.B.girls?.[e.speciesId]?.body) || null;
  },

  /** 部位の大きさ（1〜5）。その部位を持たない子は 0 */
  bodySize(e, part) {
    const b = this.bodyCfg(e);
    if (!b?.[part]) return 0;
    return e.bodySize?.[part] ?? 1;
  },

  /** いちばん大きい部位の大きさ */
  bodyMax(e) {
    return Math.max(0, ...PARTS.map((p) => this.bodySize(e, p)));
  },

  /** 頭上の札（ui/enemyLabels.js）：「胸3 尻2」。はち切れの予告・はち切れたあとは、それも */
  bodyTagOf(e) {
    const b = this.bodyCfg(e);
    if (!b) return null;
    const parts = PARTS.filter((p) => b[p]).map((p) => `${p === 'bust' ? '胸' : '尻'}${this.bodySize(e, p)}`);
    const turn = this.exp?.turnCount ?? 0;
    const state = e.bodyBurstAt != null ? 'はち切れそう' : (e.bodyBurstUntil ?? -1) >= turn ? 'はち切れた' : null;
    const cl = (e.cleaveN ?? 0) > 0 ? ` 谷間${e.cleaveN}` : '';
    return { text: parts.join(' ') + cl, state, max: this.bodyMax(e) >= (C(this).max ?? 5) };
  },

  /** 育つ（吸った・拾った）。pts は育ちの点。大きさが上がったら、知らせる */
  bodyGrow(e, pts) {
    const G = C(this);
    const b = this.bodyCfg(e);
    if (!b || !(pts > 0) || e.hp <= 0) return;
    e.bodyPts = (e.bodyPts ?? 0) + pts;
    const size = Math.min(G.max ?? 5, 1 + Math.floor(e.bodyPts / (G.growNeed ?? 5)));
    e.bodySize ??= {};
    for (const p of PARTS) {
      if (!b[p]) continue;
      const before = e.bodySize[p] ?? 1;
      if (size <= before) continue;
      e.bodySize[p] = size;
      if (this.exp?.map?.isVisible?.(e.tx, e.ty)) {
        const eb = this.body(e);
        const th = this.theme(e);
        this.fx({ type: 'callout', x: eb.x, y: this.head(e).y - 46, text: `${PART_LABEL[p]}が育った（${size}）`, color: th.main, size: 15, life: 1.3, rise: 8 });
        this.fx({ type: 'burst', x: eb.x, y: eb.y - (p === 'bust' ? 30 : 6), shapes: ['heart'], colors: [th.main, '#ffffff'], count: 6 + size * 2, speed: [30, 90], size: [4, 7], life: 0.6, glow: true });
        this.emit('anim', { unit: e, tag: 'charm' });
        this.emit('se', { id: 'bodyGrow', tx: e.tx, ty: e.ty, gain: 0.5 + 0.08 * size });
      }
      if (size >= (G.max ?? 5) && e.bodyBurstAt == null && !((e.bodyBurstUntil ?? -1) >= (this.exp?.turnCount ?? 0))) this.bodyBurstArm(e, p);
    }
  },

  /** 吸った（gainDrainExperience から） */
  bodyOnDrain(e) {
    this.bodyGrow(e, C(this).drainPts ?? 1);
  },

  /** こぼれを拾った（spillPick から）：拾った雫でも育つ */
  bodyOnPick(u, s = null) {
    this.bodyGrow(u, C(this).pickPts ?? 2);
    // 谷間にしまう：胸の大きい子が拾った経験値の雫（倒すと、まとめてこぼれ出る）
    if (s?.kind === 'exp' && (s.exp ?? 0) > 0 && this.bodySize(u, 'bust') >= (C(this).cleaveAt ?? 2)) {
      u.cleaveExp = (u.cleaveExp ?? 0) + s.exp;
      u.cleaveN = (u.cleaveN ?? 0) + 1;
      this.emit('se', { id: 'cleaveStash', tx: u.tx, ty: u.ty, delay: 0.15, gain: 0.8 });
    }
  },

  /** 倒れた（killEnemy から）：谷間にしまった雫が、まとめてこぼれ出る。下敷きも解ける */
  bodyOnKill(enemy) {
    if ((enemy.cleaveExp ?? 0) > 0 && this.exp?.map) {
      this.spillDrop?.({ x: enemy.tx, y: enemy.ty }, enemy.cleaveExp, enemy.cleaveN ?? 1, 0);
      this.emit('log', 'girlNote', { text: `${enemy.name}の谷間から、しまわれていた雫が ${enemy.cleaveN ?? 1} つぶんこぼれ出た（拾い戻せる）` });
      enemy.cleaveExp = 0;
      enemy.cleaveN = 0;
      this.exp.refresh?.();
    }
    if (this.save.currentRun.bodyUnder?.by === enemy.id) this.save.currentRun.bodyUnder = null;
  },

  // ---------------- 下敷き ----------------
  /** 下敷きになっているか（のしかかっている子） */
  bodyUnderOwner() {
    const u = this.save.currentRun.bodyUnder;
    if (!u || u.until < (this.exp?.turnCount ?? 0)) return null;
    return this.exp.units.find((x) => x.id === u.by && x.hp > 0) ?? null;
  },

  /** 下敷きの技が当たった（onStageEnd から） */
  bodyUnderOnHit(e, pl) {
    const part = UNDER[pl?.skillId];
    if (!part || this.bound || this.defeated || !this.bodySize(e, part)) return;
    const G = C(this);
    const turns = (G.underTurns ?? 2) + Math.floor(this.bodySize(e, part) / 2);
    this.save.currentRun.bodyUnder = { by: e.id, until: (this.exp.turnCount ?? 0) + turns, part };
    const hb = this.body(this.exp.hero);
    this.fx({ type: 'callout', x: hb.x, y: this.head(this.exp.hero).y - 96, text: `${part === 'hip' ? 'お尻' : '胸'}の下敷きに……（${turns} ターン動けない。叩くと早く抜ける）`, color: '#ff4fa3', size: 17, life: 2.0, wobble: 0.05 });
    this.emit('se', { id: 'bodyUnder', gain: 0.9 });
    this.emit('log', 'girlNote', { text: `${e.name}の${part === 'hip' ? 'お尻' : '胸'}の下敷きになった（${turns} ターン動けず、毎ターンこぼれる。${e.name}を叩くと 1 ターンずつ短くなる）` });
  },

  /** 歩こうとした（exploration.doMove から）：下敷きのあいだは動けない（ターンは進む） */
  bodyMoveCheck() {
    const e = this.bodyUnderOwner();
    if (!e || this.bound) return null;
    const hb = this.body(this.exp.hero);
    this.fx({ type: 'callout', x: hb.x, y: this.head(this.exp.hero).y - 60, text: '重くて、動けない……', color: '#ff9fd0', size: 15, life: 0.9, rise: 6 });
    this.emit('se', { id: 'bodyStruggle', gain: 0.8 });
    return 'wait';
  },

  /** のしかかっている子を叩いた（heroAttack から）：1 ターン短くなる */
  bodyUnderHit(enemy) {
    const u = this.save.currentRun.bodyUnder;
    if (!u || u.by !== enemy.id) return;
    u.until -= 1;
    if (u.until < (this.exp.turnCount ?? 0)) {
      this.save.currentRun.bodyUnder = null;
      const hb = this.body(this.exp.hero);
      this.fx({ type: 'callout', x: hb.x, y: this.head(this.exp.hero).y - 70, text: '下敷きから、抜け出した', color: '#9fe3ff', size: 16, life: 1.4 });
      this.emit('se', { id: 'bodyEscape' });
    }
  },

  /** 吸う量の倍率（useSkill から）：大きいほど・はち切れたあとは、さらに */
  bodyDrainMul(e) {
    const G = C(this);
    const m = this.bodyMax(e);
    if (!m) return 1;
    const burst = (e.bodyBurstUntil ?? -1) >= (this.exp?.turnCount ?? 0) ? G.burstDrainMul ?? 1.3 : 1;
    return (1 + (G.drainPer ?? 0.06) * (m - 1)) * burst;
  },

  /** はち切れたあとは、その子の技はどれもこぼれ技（combatSpill.spillSkillOf から） */
  bodyBurstSpill(e) {
    return Boolean(e && (e.bodyBurstUntil ?? -1) >= (this.exp?.turnCount ?? 0));
  },

  // ---------------- はち切れ ----------------
  /** はち切れの予告（次のターンに飛び散る） */
  bodyBurstArm(e, part) {
    e.bodyBurstAt = (this.exp?.turnCount ?? 0) + 1;
    e.bodyBurstPart = part;
    if (!this.exp?.map?.isVisible?.(e.tx, e.ty)) return;
    const eb = this.body(e);
    this.fx({ type: 'callout', x: eb.x, y: this.head(e).y - 64, text: `${PART_LABEL[part]}が、服からはち切れそう……（次のターン）`, color: '#ff4fa3', size: 16, life: 2.0, wobble: 0.06 });
    this.fx({ type: 'ring', x: eb.x, y: eb.y - 20, r: 40, color: '#ff4fa3', width: 4, alpha: 0.9, life: 0.8 });
    this.emit('se', { id: 'bodyStrain', tx: e.tx, ty: e.ty, gain: 0.9 });
    this.emit('log', 'girlNote', { text: `${e.name}の${PART_LABEL[part]}が育ちきって、服がはち切れそう……。次のターン、留め具が飛び散る（当たると、こぼれる）` });
  },

  /** はち切れ：留め具がハートになって飛び散る。そのあと、その子の技はこぼれ技になる */
  bodyBurstFire(e) {
    const G = C(this);
    const hero = this.exp.hero;
    e.bodyBurstAt = null;
    e.bodyBurstUntil = (this.exp.turnCount ?? 0) + (G.burstTurns ?? 3);
    e.bodySize = { ...(e.bodySize ?? {}), [e.bodyBurstPart ?? 'bust']: G.afterBurst ?? 3 };
    e.bodyPts = ((G.afterBurst ?? 3) - 1) * (G.growNeed ?? 5);
    const eb = this.body(e);
    const th = this.theme(e);
    this.fx({ type: 'burst', x: eb.x, y: eb.y - 30, shapes: ['heart', 'heartLine', 'star'], colors: [th.main, '#ffffff', '#ffd36b'], count: 28, speed: [80, 220], size: [5, 10], life: 0.9, glow: true });
    this.fx({ type: 'callout', x: eb.x, y: this.head(e).y - 70, text: 'はち切れた♡', color: '#ff4fa3', size: 22, life: 1.6, wobble: 0.08 });
    this.emit('anim', { unit: e, tag: 'skill_signature' });
    this.emit('se', { id: 'buttonPop', tx: e.tx, ty: e.ty, gain: 1 });
    this.emit('se', { id: 'heartBurst', tx: e.tx, ty: e.ty, delay: 0.1, gain: 0.5 });
    this.speak(e, pick(['あら……はち切れちゃった♡', 'もう、服に収まらない♡', 'ボタン、飛んじゃった♡ ……当たった？', 'あなたから吸ったぶん、ここに詰まってるの', 'ほら、見て。……あなたのせいで、こんなに育っちゃった', 'しばらくは、わたしのどの技でも……こぼれちゃうよ♡']));
    // 留め具が、主人公とそのまわりへ飛ぶ（リアルタイムの弾。combatShots の弾と同じ）
    const n = G.burstShots ?? 4;
    const spots = [{ x: hero.tx, y: hero.ty }];
    for (let dy = -1; dy <= 1 && spots.length < n; dy++) for (let dx = -1; dx <= 1 && spots.length < n; dx++) if ((dx || dy) && this.exp.map.isWalkable(hero.tx + dx, hero.ty + dy)) spots.push({ x: hero.tx + dx, y: hero.ty + dy });
    spots.forEach((t, i) => {
      const dist = Math.max(1, Math.hypot(t.x - e.tx, t.y - e.ty));
      (this.exp.shots ??= []).push({ owner: e.id, sp: 'bodyButton', fx: e.tx, fy: e.ty, tx: t.x, ty: t.y, t: -0.12 * i, dur: dist / (G.buttonSpeed ?? 4), power: 1, grow: 0, style: null, size: 1, area: 0, streakK: 0 });
    });
    this.emit('log', 'girlNote', { text: `${e.name}の服がはち切れた。${G.burstTurns ?? 3} ターンのあいだ、${e.name}の技はどれも、経験値がこぼれる` });
  },

  /** はち切れの留め具が当たった（combatShots.shotHit から）：こぼれる */
  bodyShotHit(e, s) {
    if (s?.sp !== 'bodyButton' || !e) return;
    this.spillFrom?.(e, 1, { noCallout: true, label: 'はち切れた留め具で、こぼれた', log: `${e.name}のはち切れた留め具が当たって、経験値がこぼれた` });
  },

  // ---------------- 弾力 ----------------
  /** 主人公の攻撃が、その子の弾力の側からか（combatHero.heroAttack の守りの変化） */
  bodyDefendMod(enemy) {
    const b = this.bodyCfg(enemy);
    if (!b || this.bound) return null;
    if (b.block && this.bodyInCorridor(enemy)) { enemy.bodyBounced = true; enemy.bodyBlock = true; return { mul: C(this).bounceMul ?? 0.5 }; }   // 通路ふさぎ
    if (!b.bounce) return null;
    const hero = this.exp.hero;
    const d = enemy.dir ?? { dx: 0, dy: 1 };
    const fx = Math.sign(hero.tx - enemy.tx);
    const fy = Math.sign(hero.ty - enemy.ty);
    const facing = fx * (d.dx ?? 0) + fy * (d.dy ?? 0);   // 正：その子の正面側に主人公
    const front = facing > 0;
    const back = facing < 0;
    if ((b.bounce === 'front' && !front) || (b.bounce === 'back' && !back)) return null;
    enemy.bodyBounced = true;
    return { mul: C(this).bounceMul ?? 0.5 };
  },

  /** 弾き返された（heroAttack のあと）：1 マス押し戻され、ときどきこぼれる */
  bodyBounceAfter(enemy, delay = 0) {
    if (!enemy?.bodyBounced) return;
    enemy.bodyBounced = false;
    const G = C(this);
    const b = this.bodyCfg(enemy);
    const blocking = Boolean(enemy.bodyBlock);
    enemy.bodyBlock = false;
    const part = blocking || b.bounce === 'back' ? 'hip' : 'bust';
    const size = Math.max(1, this.bodySize(enemy, part) || this.bodyMax(enemy));
    const eb = this.body(enemy);
    this.fx({ type: 'ring', delay, x: eb.x, y: eb.y - (part === 'bust' ? 30 : 6), r: 30 + 6 * size, color: this.theme(enemy).main, width: 4, alpha: 0.9, life: 0.45 });
    this.fx({ type: 'callout', delay: delay + 0.05, x: eb.x, y: this.head(enemy).y - 24, text: part === 'bust' ? 'ぽよん♡（胸に弾かれた）' : 'ぷるん♡（お尻に弾かれた）', color: '#ff9fd0', size: 15, life: 1.0, rise: 8 });
    this.emit('se', { id: part === 'hip' ? 'hipBounce' : 'pafuBounce', tx: enemy.tx, ty: enemy.ty, delay, gain: 0.8 });
    this.emit('anim', { unit: enemy, tag: 'charm', delay });
    this.later(delay + 0.1, () => this.knockHero(enemy, 1));
    const chance = (G.bounceSpill ?? 0.25) + (G.bounceSpillPer ?? 0.08) * (size - 1);
    if (Math.random() < chance) this.later(delay + 0.2, () => this.spillFrom?.(enemy, 1, { noCallout: true, label: '弾かれて、こぼれた', log: `${enemy.name}の${PART_LABEL[part]}に弾き返されて、経験値がこぼれた` }));
    if (blocking && !this.save.currentRun.bodyBlockNoted) {
      this.save.currentRun.bodyBlockNoted = true;
      this.emit('log', 'girlNote', { text: `通路ふさぎ：${enemy.name}は、狭い通路では、どの向きから叩いてもお尻で弾き返す（回り道するか、通路の外で叩く）` });
    }
    if (!blocking && !this.save.currentRun.bodyBounceNoted) {
      this.save.currentRun.bodyBounceNoted = true;
      this.emit('log', 'girlNote', { text: `弾力：${enemy.name}は${b.bounce === 'back' ? '背中' : '正面'}から叩くと、${PART_LABEL[part]}で弾き返される（ダメージが減り、こぼれることも）。横から叩けば、ふつうに当たる` });
    }
  },

  /** 幅 1 の通路にいるか（左右か上下の両側が壁） */
  bodyInCorridor(e) {
    const w = (x, y) => this.exp.map.isWalkable(x, y);
    const x = e.tx;
    const y = e.ty;
    return (!w(x - 1, y) && !w(x + 1, y) && (w(x, y - 1) || w(x, y + 1))) || (!w(x, y - 1) && !w(x, y + 1) && (w(x - 1, y) || w(x + 1, y)));
  },

  // ---------------- 圧 ----------------
  /** いまの圧（0〜100） */
  bodyPress() {
    return this.save.currentRun.bodyPress ?? 0;
  },

  /** 技が当たった（onStageEnd から）：胸・お尻の技で押しつけられると、圧がたまる */
  bodyPressOnHit(e, pl) {
    const G = C(this);
    const attr = pl?.attr ?? pl?.def?.attr;
    const part = attr === 'bust' ? 'bust' : attr === 'hip' ? 'hip' : null;
    const size = part ? this.bodySize(e, part) : 0;
    if (!size || this.defeated || this.climax?.isClimax?.()) return;
    const run = this.save.currentRun;
    run.bodyPress = Math.min(100, (run.bodyPress ?? 0) + (G.pressPer ?? 7) * size);
    if (run.bodyPress < 100) return;
    run.bodyPress = 0;
    // 圧のこぼれ：まわりの子の胸・お尻の大きさの合計ぶん
    const hero = this.exp.hero;
    const near = this.exp.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= 2);
    const total = near.reduce((a, u) => a + this.bodySize(u, 'bust') + this.bodySize(u, 'hip'), 0);
    const n = 1 + Math.floor(total / (G.pressSpillDiv ?? 3));
    const hb = this.body(hero);
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 96, text: '圧に押し出されて……こぼれる', color: '#ff4fa3', size: 20, life: 1.6, wobble: 0.06 });
    this.fx({ type: 'burst', x: hb.x, y: hb.y - 24, shapes: ['heart', 'drop'], colors: ['#ff9fd0', '#ffffff'], count: 16, speed: [60, 160], size: [4, 8], life: 0.8, glow: true });
    this.emit('se', { id: 'pafuDrain', gain: 0.9 });
    this.spillFrom?.(e, n, { label: `圧のこぼれ（${n}）`, log: `胸とお尻の圧に押し出されて、経験値が ${n} つぶんこぼれた` });
    this.speak(e, pick(['押し出されちゃったね♡', 'ぎゅーってしたら、出ちゃった♡', 'やわらかいでしょ？ ……ほら、こぼれた', '重たいでしょ。……あなたのぶんで、育ったんだよ', 'はさまれただけで、こぼしちゃうんだ', 'もうちょっと押したら、もっと出るかな？']));
  },

  // ---------------- 毎ターン（planIntents から） ----------------
  bodyTurn() {
    if (!this.exp?.hero) return;
    const G = C(this);
    const turn = this.exp.turnCount ?? 0;
    const hero = this.exp.hero;
    let near = false;
    for (const u of this.exp.units) {
      if (u.kind !== 'enemy' || u.hp <= 0 || !this.bodyCfg(u)) continue;
      if (u.bodyBurstAt != null && turn >= u.bodyBurstAt && !this.bound && !this.solo && !this.defeated) this.bodyBurstFire(u);
      if (chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= 1 && this.bodyMax(u) >= 2) near = true;
    }
    const run = this.save.currentRun;
    if (!near && (run.bodyPress ?? 0) > 0) run.bodyPress = Math.max(0, run.bodyPress - (G.pressDecay ?? 12));
    if (this.bound || this.solo || this.defeated) return;
    // 下敷き：毎ターン、こぼれる（まわりの子が拾いに来る）
    const under = this.bodyUnderOwner();
    if (under) this.spillFrom?.(under, 1, { near: true, noCallout: true, label: '下敷きで、こぼれた', log: `${under.name}の下敷きで、経験値がこぼれた` });
    // 揺れの波紋：大きさ 3 以上の子のとなりにいると、見とれやすい
    for (const u of this.exp.units) {
      if (u.kind !== 'enemy' || u.hp <= 0 || !this.bodyCfg(u)) continue;
      const m = this.bodyMax(u);
      if (m < (G.rippleAt ?? 3) || chebyshev(u.tx, u.ty, hero.tx, hero.ty) > 1) continue;
      if (this.exp.map.isVisible?.(u.tx, u.ty)) {
        const b = this.body(u);
        this.fx({ type: 'ring', x: b.x, y: b.y + 26, r: 30 + 8 * m, squash: 0.45, color: this.theme(u).main, width: 2, alpha: 0.6, life: 0.8 });
      }
      if (Math.random() < (G.ripplePer ?? 0.12) * (m - 2)) {
        this.handleEvents(this.conditions.addStatus('gazeLocked', 1), u, null);
        const hb = this.body(hero);
        this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 50, text: `揺れに、目が離せない……（${u.name}）`, color: this.theme(u).main, size: 14, life: 1.0 });
        this.emit('se', { id: 'jiggleSway', tx: u.tx, ty: u.ty, gain: 0.8 });
        break;
      }
    }
  }
};

const pick = (a) => a[Math.floor(Math.random() * a.length)];
