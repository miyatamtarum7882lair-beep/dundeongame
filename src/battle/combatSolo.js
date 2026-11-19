// File: src/battle/combatSolo.js
// Combat のメソッド群：技で果てる「その子のシーン」。
//   拘束の外で、必殺技・連携技・奥義によって MP が尽きたとき、その子ひとり（連携技なら二人）のシーンになる。
//   拘束で果てる（女の子たちに囲まれるハーレム）とは別に、その子の性格と好みを強く見せる。
//   流れ：startSoloScene → 画面（ui/soloSceneView.js）が「見抜き → 責め」を見せる → soloPeak（絶頂。ClimaxController を使う）
//        → 絶頂が終わる（climaxEnd）→ 画面が「余韻」を見せる → soloEnd
//   画面の無いとき（シミュレーター・テスト）は、すぐに絶頂して、絶頂が終わったら閉じる。
import { SKILL_DEFS } from '../data/skills.js';
import { soloSceneFor } from '../data/soloScenes.js';
import { cdLinesFor } from '../data/soloScenesCD.js';
import { conditionOfRace } from './economy.js';
import { unitsLevelDrainMul } from './drainLevel.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { charmAttrsOf } from '../data/charmAttrs.js';
import { drainLinesFor } from '../data/enemyDialogue.js';

export const soloMethods = {
  /** シーンを始められるか（拘束・絶頂・余韻・敗北・ほかのシーンの最中は不可） */
  canSoloScene() {
    return !this.solo && !this.bound && !this.defeated && !this.climax.isClimax() && !this.climax.blocksBinding() && !this.choice && !this.encore;
  },

  /**
   * @param {object[]} units その子（連携技なら二人。先頭が主役）
   * @param {{ skillId?: string, skillName?: string, kind?: 'skill'|'combo'|'ultimate'|'gaze'|'burst' }} o
   *   gaze：見とれて果てる（C）／burst：暴発（D）。どちらも「責め」は無く、いきなり果てる
   */
  startSoloScene(units, { skillId = null, skillName = null, kind = 'skill' } = {}) {
    units = units.filter((u) => u && this.exp.units.includes(u));
    if (!units.length || !this.canSoloScene()) return false;
    const lead = units[0];
    const def = skillId ? SKILL_DEFS[skillId] : null;
    const attr = def?.attr ?? this.attrOf(lead.speciesId);
    // 遠くからの技で果てた：その子が、すぐそばまで寄ってくる（体で責める台詞と合うように）。
    //   寄れる場所が無ければ、触れられないまま果てた（暴発と同じ描き方）
    let farCaption = null;
    let sudden = kind === 'gaze' || kind === 'burst';
    if (!sudden && !this.soloApproach(lead)) {
      sudden = true;
      farCaption = '触れられてもいないのに、遠くから……';
    }
    const lines = sudden ? cdLinesFor(lead.speciesId, farCaption ? 'burst' : kind) : soloSceneFor(lead.speciesId, attr);
    const partner = sudden ? null : units[1] ?? null;
    if (sudden) units = [lead];
    this.solo = { units, skillId, kind, attr, phase: 'scene', auto: !this.handlers.get('soloScene')?.size };
    // 相手の子は、勇者の前に向き直る
    for (const u of units) u.setDir?.(this.exp.hero.tx - u.tx, this.exp.hero.ty - u.ty);
    const logKind = kind === 'gaze' ? 'soloGazeStart' : kind === 'burst' ? 'soloBurstStart' : 'soloSceneStart';
    this.emit('log', logKind, { name: units.map((u) => u.name).join('と'), skill: skillName ?? (skillId ? this.skillLabel(skillId, lead) : '') });
    this.emit('soloScene', {
      units, kind, attr,
      attrs: units.map((u, i) => (i === 0 ? attr : this.attrOf(u.speciesId))),   // 連携技の相方は、その子自身の部位
      skillName: skillName ?? (skillId ? this.skillLabel(skillId, lead) : ''),
      lines: { ...lines, drain: drainLinesFor(lead.speciesId), after: partner ? soloSceneFor(partner.speciesId, this.attrOf(partner.speciesId)).after : lines.after },
      partnerLines: partner ? soloSceneFor(partner.speciesId, this.attrOf(partner.speciesId)) : null,
      caption: farCaption,
      theme: this.theme(lead)
    });
    if (this.solo.auto) this.soloPeak();
    return true;
  },

  /**
   * 離れたところから果てさせた子が、勇者のすぐそばへ寄ってくる。
   * @returns {boolean} そばにいる（もともと隣・寄ってこられた）なら true。空いたマスが無ければ false
   */
  soloApproach(u) {
    const hero = this.exp.hero;
    if (Math.max(Math.abs(u.tx - hero.tx), Math.abs(u.ty - hero.ty)) <= 1) return true;
    const spot = this.defeatJoinSpot(u);
    if (!spot) return false;
    const from = this.body(u);
    u.moveTo(spot.x, spot.y);
    u.fromX = spot.x; u.fromY = spot.y;
    u.setDir?.(hero.tx - u.tx, hero.ty - u.ty);
    const to = this.body(u);
    this.fx({ type: 'flow', from: { x: from.x, y: from.y - 20 }, to: { x: to.x, y: to.y - 20 }, shapes: ['heart', 'dot'], colors: [this.theme(u).main, '#ffd6ec'], count: 12, size: [4, 8], life: 0.4, glow: true });
    this.exp.refresh?.();
    return true;
  },

  /** 絶頂の瞬間（画面の「責め」が終わったところで呼ぶ） */
  soloPeak() {
    const s = this.solo;
    if (!s || s.phase !== 'scene') return false;
    s.phase = 'climax';
    this.hs.mp = 0;
    // 拘束の絶頂と同じ仕組み（HP を失う・毎秒吸われる・余韻）。bound は「始めてよい」の印
    const burst = s.kind === 'burst';
    const started = this.climax.tryStart({ bound: true, mp: 0, durationMul: burst ? this.B.solo.burstSecMul ?? 1 : 1, afterglowMul: burst ? this.B.solo.burstAfterglowMul ?? 1 : 1 });   // 暴発は短く、一気に。余韻も少なめ
    if (!started) {
      s.phase = 'after';
      if (s.auto) this.soloEnd();
    }
    return started;
  },

  /** 絶頂が終わった（onClimaxEvent の climaxEnd から） */
  soloClimaxEnded() {
    const s = this.solo;
    if (!s || s.phase !== 'climax') return;
    s.phase = 'after';
    // 果て方の記録（その子の技で果てた回数）。敵の反応と永続デバフは、あとの段階で使う
    const p = this.p;
    p.soloClimax ??= {};
    for (const u of s.units) {
      const rec = (p.soloClimax[u.speciesId] ??= { skill: 0, combo: 0, ultimate: 0 });
      rec[s.kind] = (rec[s.kind] ?? 0) + 1;
    }
    this.emit('soloClimaxEnd', { units: s.units });
    if (s.auto) this.soloEnd();
  },


  /** シーンを閉じる（画面の「余韻」が終わったところで呼ぶ） */
  soloEnd() {
    const s = this.solo;
    if (!s) return;
    if (s.phase === 'scene') return;   // まだ絶頂していない（画面を飛ばされた）：絶頂させてから
    if (s.phase === 'climax') return;  // 絶頂の最中は閉じない
    this.solo = null;
    this.emit('soloSceneEnd', {});
    this.emit('persist');
  },

  /** 絶頂の主役たち（拘束役、またはシーンの子）。{ unit, skillId } の形 */
  climaxBinders() {
    if (this.bound) return this.bound.binders;
    if (this.solo) return this.solo.units.map((unit) => ({ unit, skillId: this.solo.skillId }));
    return [];
  },

  /** シーンの絶頂中、毎秒：その子が吸い続ける（拘束役の吸い上げの代わり） */
  soloClimaxSecond({ drainMult, progress }) {
    const { B } = this;
    const s = this.solo;
    if (!s) return;
    const S = B.solo;
    const units = s.units.filter((u) => this.exp.units.includes(u));
    if (!units.length) return;
    const rate = S.expPerSec * drainMult * unitsLevelDrainMul(units, B) * (S.kindMul?.[s.kind] ?? 1);
    // 1 秒を何回かに分けて吸う。そのたびに経験値のポップアップ。音は吸われるたびの音（main の heroExpDrained）と、レベルが下がれば射精音（drainHeroExp）
    const n = Math.max(1, S.pulsesPerSec ?? 1);
    for (let i = 0; i < n; i++) {
      this.later(i / n, () => {
        if (this.solo !== s || this.defeated) return;
        const res = this.drainHeroExp(rate / n, { pulseSec: S.capPulseSec ?? 1 / n });   // 1 回の上限は、拘束のリズムより大きめに
        if (!(res.lost > 0)) return;
        // 経験値のポップアップは、吸った子の一枚絵の上に（連携技なら、二人で分けて）
        for (const u of units) this.emit('soloDrainPopup', { unit: u, amount: Math.round(res.lost / units.length) });
        for (const u of units) if (res.units > 0) this.gainDrainExperience(u, (res.units * S.shareMul) / units.length);
        this.emit('soloPulse', { progress, lost: res.lost, levelsLost: res.levelsLost });
      });
    }
    for (const u of units) {
      const cid = conditionOfRace(u.speciesId);
      if (cid) this.handleEvents(this.conditions.gain(cid, B.conditioning.bindGainPerSec * B.conditioning.climaxGainMul, { floorKey: this.floorKey() }), u, null);
    }
    this.emit('se', { id: 'climaxPulse', tx: units[0].tx, ty: units[0].ty, params: { progress } });
    this.emit('drainPulse', { strength: 0.6 });
    this.emit('persist');
  },

  /** とどめの技の果て方：奥義 → ultimate、攻撃とも言えない誘い・おねだり（gentle の技）→ gaze（C）、ほかの必殺技 → skill（B） */
  soloKindOf(skillId) {
    const def = skillId ? SKILL_DEFS[skillId] : null;
    if (def?.ultimate) return 'ultimate';
    if (def?.gentle) return 'gaze';
    return 'skill';
  },

  /** D：焦らされたまま拘束から逃げた。しばらく「凝縮」が残り、何かが当たると暴発する */
  condenseAfterEscape(bound) {
    if (!bound?.edged) return;
    this.handleEvents(this.conditions.addStatus('condensed', this.B.solo.burstTurns), bound.binders[0]?.unit ?? null, null);
    this.save.currentRun.condenseBy = bound.binders.map((b) => b.unit.speciesId);
    this.emit('log', 'condensedEscape', {});
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.fx({ type: 'callout', delay: 0.5, x: hb.x, y: this.head(hero).y - 100, text: '焦らされたまま、溜まっている……', color: '#ff2d86', size: 22, life: 2.0, rise: 10 });
  },

  /** D：凝縮しているところに、何かが当たった。焦らしていた子がいれば、その子のシーン */
  tryBurst(hitter, skillId = null) {
    if (!this.conditions.has('condensed') || !this.canSoloScene()) return false;
    const by = this.save.currentRun.condenseBy ?? [];
    const hero = this.exp.hero;
    const edger = this.exp.units
      .filter((u) => u.kind === 'enemy' && by.includes(u.speciesId))
      .sort((a, b) => Math.hypot(a.tx - hero.tx, a.ty - hero.ty) - Math.hypot(b.tx - hero.tx, b.ty - hero.ty))[0];
    this.conditions.consume('condensed');
    this.save.currentRun.condenseBy = null;
    return this.startSoloScene([edger ?? hitter], { skillId, kind: 'burst' });
  },

  /** 敵の通常の流れで、とどめが技だったか（拘束技・普通の攻撃以外） */
  soloFinisherSkill(def) {
    return Boolean(def) && def.category === 'special';
  },

  /** 連携技の締めで MP が尽きた */
  soloAfterCombo(combo) {
    if (this.bound || !this.mpSpent()) return false;
    return this.startSoloScene([combo.a, combo.b], { skillName: combo.def?.name, kind: 'combo' });
  }
};
