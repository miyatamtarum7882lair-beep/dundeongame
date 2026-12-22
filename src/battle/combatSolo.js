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
import { drainLinesFor } from '../data/enemyDialogue.js';
import { BURST_MOCK, BURST_MOCK_BY_GIRL } from '../data/burstMock.js';
import { chebyshev } from '../dungeon/gridMath.js';
import { flowFor, flowFriendsOf } from '../data/climaxFlows.js';
import { releaseFlowFor } from '../data/burstRelease.js';
import { climaxDurationSec } from './climaxController.js';

const pickOf = (a) => a[Math.floor(Math.random() * a.length)];

export const soloMethods = {
  /** シーンを始められるか（拘束・絶頂・余韻・敗北・ほかのシーンの最中は不可） */
  canSoloScene() {
    return !this.solo && !this.bound && !this.defeated && !this.climax.isClimax() && !this.climax.blocksBinding() && !this.choice && !this.encore
      && (!this.limitOn?.() || Boolean(this.begging))
      && (!this.padlockOn?.() || Boolean(this.begging))   // 愛の南京錠（2026-12-18）も
      && (!this.sealOn?.() || Boolean(this.begging));   // おあずけの札（2026-12-15）：技のとどめでも果てない   // 限界のあいだは、おねだりのときだけ（女の子はとどめを刺せない。2026-12-01）
  },

  /**
   * @param {object[]} units その子（連携技なら二人。先頭が主役）
   * @param {{ skillId?: string, skillName?: string, kind?: 'skill'|'combo'|'ultimate'|'gaze'|'burst' }} o
   *   gaze：見とれて果てる（C）／burst：暴発（D）。どちらも「責め」は無く、いきなり果てる
   */
  startSoloScene(units, { skillId = null, skillName = null, kind = 'skill', lines: fixedLines = null, caption: fixedCaption = null } = {}) {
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
    const own = fixedLines ?? this.girlHook?.('soloLines', lead, { skillId, kind }) ?? null;   // fixedLines：組み合わせの専用イベント（combatGirlCombo.js）   // 女の子のしくみ（お尻シーフのハメハメ：回ごとの台詞）
    // 流れの型（2026-11-22。data/climaxFlows.js）：その子ならではの「濃くしていく段」。型と台詞のある子だけ
    const release = kind === 'release' ? releaseFlowFor(lead.speciesId, this.B) : null;   // 出しきりの誘い（combatRelease.js）
    const friend = !own && !sudden && !release && units.length === 1 ? this.flowFriend(lead) : null;   // 加勢（まれ）：仲のいい子が、そばにいれば
    const flow = release ?? (!own && !sudden ? flowFor(lead.speciesId, this.B, { friend }) : null);
    if (flow?.friend) this.flowFriendJoin(lead, flow.friend);
    const lines = own ?? (sudden ? cdLinesFor(lead.speciesId, farCaption ? 'burst' : kind) : flow ? flow.lines : soloSceneFor(lead.speciesId, attr));
    const partner = sudden ? null : units[1] ?? null;
    if (sudden) units = [lead];
    this.solo = { units, skillId, kind, attr, phase: 'scene', begged: Boolean(this.begWish),   // begged：自分から頼んで（絶頂のしかたに「自分から」が重なる。2026-12-22。combatLimit.begScene）
      auto: !this.handlers.get('soloScene')?.size,
      flow: flow ? { type: flow.type, beats: flow.steps, done: 0, climaxMul: release ? 1 : null } : null };
    // 相手の子は、勇者の前に向き直る
    for (const u of units) u.setDir?.(this.exp.hero.tx - u.tx, this.exp.hero.ty - u.ty);
    const logKind = kind === 'gaze' ? 'soloGazeStart' : kind === 'burst' ? 'soloBurstStart' : 'soloSceneStart';
    this.emit('log', logKind, { name: units.map((u) => u.name).join('と'), skill: skillName ?? (skillId ? this.skillLabel(skillId, lead) : '') });
    this.emit('soloScene', {
      units, kind, attr,
      attrs: units.map((u, i) => (i === 0 ? attr : this.attrOf(u.speciesId))),   // 連携技の相方は、その子自身の部位
      skillName: skillName ?? (skillId ? this.skillLabel(skillId, lead) : ''),
      lines: { ...lines, drain: lines.drain ?? drainLinesFor(lead.speciesId), after: partner ? soloSceneFor(partner.speciesId, this.attrOf(partner.speciesId)).after : lines.after },
      partnerLines: partner ? soloSceneFor(partner.speciesId, this.attrOf(partner.speciesId)) : null,
      caption: fixedCaption ?? (release ? '出しきりの誘い' : farCaption),
      steps: flow?.steps ?? null, flow: flow?.type ?? null,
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
    this.walkUnitTo(u, spot.x, spot.y, { stepSec: 0.1, maxSec: 0.5 });   // 寄ってくる（2026-12-08：前は、パッと移っていた）
    u.setDir?.(hero.tx - u.tx, hero.ty - u.ty);
    const to = this.spot(spot.x, spot.y, 44);
    this.fx({ type: 'flow', from: { x: from.x, y: from.y - 20 }, to: { x: to.x, y: to.y - 20 }, shapes: ['heart', 'dot'], colors: [this.theme(u).main, '#ffd6ec'], count: 12, size: [4, 8], life: 0.4, glow: true });
    this.exp.refresh?.();
    return true;
  },

  /** 絶頂の瞬間（画面の「責め」が終わったところで呼ぶ） */
  soloPeak() {
    const s = this.solo;
    if (!s || s.phase !== 'scene') return false;
    if (s.flow) this.soloFlowBeat(s.flow.beats.length - 1);   // 飛ばした段（画面の無いときは全部）も、濃くしてから
    s.phase = 'climax';
    this.hs.mp = 0;
    // 拘束の絶頂と同じ仕組み（HP を失う・毎秒吸われる・余韻）。bound は「始めてよい」の印
    const burst = s.kind === 'burst';
    const F = this.B.solo.flow;
    const base = climaxDurationSec(this.climax.getCount?.() ?? 0);
    const started = this.climax.tryStart({ bound: true, mp: 0, durationMul: burst ? this.B.solo.burstSecMul ?? 1 : s.flow ? s.flow.climaxMul ?? F.climaxMul : 1, minSec: s.flow ? F.minSec ?? 1 : 1, afterglowTurns: burst ? this.B.burst.afterglowTurns : null });   // 暴発は短く、一気に。余韻は 2 ターン
    if (s.flow) s.flow.fm = Math.min(1, (this.climax.duration ?? base) / Math.max(1, base));   // 短くした割合（1 秒あたりを、そのぶん濃く）
    if (!started) {
      s.phase = 'after';
      if (s.auto) this.soloEnd();
    }
    return started;
  },

  /** 加勢してくれる子：主役と仲のいい子が、そばにいれば（まれ） */
  flowFriend(lead) {
    const A = this.B.solo.flow.assist;
    const ids = flowFriendsOf(lead.speciesId);
    if (!ids.length || Math.random() >= A.chance) return null;
    const hero = this.exp.hero;
    const near = this.exp.units.filter((u) => u.kind === 'enemy' && u !== lead && u.hp > 0 && ids.includes(u.speciesId) && !u.decoyOf && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= A.dist);
    return near[0] ?? null;
  },

  /** 加勢：その子が駆け寄ってくる（主役の横に）。居場所も、ばれる */
  flowFriendJoin(lead, friend) {
    const hero = this.exp.hero;
    const spot = chebyshev(friend.tx, friend.ty, hero.tx, hero.ty) <= 1 ? null : this.defeatJoinSpot?.(friend);
    if (spot) {
      const from = this.body(friend);
      friend.moveTo(spot.x, spot.y);
      friend.setDir?.(hero.tx - friend.tx, hero.ty - friend.ty);
      const to = this.body(friend);
      this.fx({ type: 'flow', from: { x: from.x, y: from.y - 20 }, to: { x: to.x, y: to.y - 20 }, shapes: ['heart', 'dot'], colors: [this.theme(friend).main, '#ffd6ec'], count: 12, size: [4, 8], life: 0.4, glow: true });
    }
    friend.lured = true;
    this.emit('log', 'girlNote', { text: `${friend.name}が、${lead.name}に加勢してきた……！` });
  },

  /**
   * 流れの型の段（i 番目まで）：まだの段の分だけ、経験値が濃くなる（技の dens 回分 ＋ いまの濃さの pct）。
   * @returns {{ gain: number, mul: number }|null} 濃くなった量と、いまの倍率（画面に出す）
   */
  soloFlowBeat(i) {
    const s = this.solo;
    const f = s?.flow;
    if (!f || s.phase !== 'scene') return null;
    const D = this.B.expDensity;
    const F = this.B.solo.flow;
    let gain = 0;
    while (f.done <= i && f.done < f.beats.length) {
      const b = f.beats[f.done++];
      gain += this.addDensity((D.hitGain * (b.dens ?? 0) + (b.pct ?? 0) * this.expDensity()) * (F.densMul ?? 1), { full: true });
    }
    return gain > 0 ? { gain, mul: this.densityExpMul() } : null;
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
    this.comboEventDone?.(s);   // 組み合わせの専用イベントで果てた：イベントの効果・その組の癖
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
    if (this.afterState?.shifted && !this.defeated) this.afterClimaxAct(null);   // 主人公の力の、その子ならではの使い道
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
    const fm = s.flow ? s.flow.fm ?? S.flow.climaxMul : 1;   // 流れの型：絶頂は短く、そのぶん一度に濃く（吸う量はそのまま）
    const rate = S.expPerSec * drainMult * unitsLevelDrainMul(units, B) * (S.kindMul?.[s.kind] ?? 1) / fm;
    // 暴発：吸い上げは、絶頂の瞬間の 1 回だけ（climaxStartDrain）。そのあとの秒は、何も吸わない
    if (s.kind === 'burst') return;
    // 1 秒を何回かに分けて吸う。そのたびに経験値のポップアップ。音は吸われるたびの音（main の heroExpDrained）と、レベルが下がれば射精音（drainHeroExp）
    const n = Math.max(1, S.pulsesPerSec ?? 1);
    for (let i = 0; i < n; i++) {
      this.later(i / n, () => {
        if (this.solo !== s || this.defeated || this.climax.holding()) return;   // 最後のドレインの溜めに入ったら、吸わない
        const res = this.drainHeroExp(rate / n, { pulseSec: (S.capPulseSec ?? 1 / n) / fm });   // 1 回の上限は、拘束のリズムより大きめに
        if (!(res.lost > 0)) return;
        // 経験値のポップアップは、吸った子の一枚絵の上に（連携技なら、二人で分けて）
        for (const u of units) this.emit('soloDrainPopup', { unit: u, amount: Math.round(res.lost / units.length) });
        units.forEach((u, k) => this.climaxDrainHit?.(u, s.attrs?.[k] ?? this.attrOf(u.speciesId), res, { idx: k, loss: k === 0 }));   // 2026-12-04：直接吸われる演出（デバフ・能力は、1 回に 1 つ。combatClimaxDrain.js）
        if (s.offer) this.carryOfferPulse?.(s.offer, res);   // 運ばれた先で果てた：泉・大釜に捧げる（2026-12-02。combatCarryDest.js）
        else for (const u of units) if (res.units > 0) this.gainDrainExperience(u, (res.units * S.shareMul) / units.length);
        this.emit('soloPulse', { progress, lost: res.lost, levelsLost: res.levelsLost });
        this.spillClimaxPulse?.(units[i % units.length]);   // まき散らしの技を受けたあと：吸われるのに合わせて、まき散らす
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

  /** （2026-11-20 に外した）前は、焦らされたまま逃げると「凝縮」が残り、何かが当たると暴発した。いまの暴発は tryBurst */
  condenseAfterEscape(bound) {
    return;
    // eslint-disable-next-line no-unreachable
    if (!bound?.edged) return;
    this.handleEvents(this.conditions.addStatus('condensed', this.B.solo.burstTurns), bound.binders[0]?.unit ?? null, null);
    this.save.currentRun.condenseBy = bound.binders.map((b) => b.unit.speciesId);
    this.emit('log', 'condensedEscape', {});
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.emit('se', { id: 'girlMock', gain: 0.8, params: { k: 0.5 } });   // 2026-12-07：音の足りなかった場面
    this.fx({ type: 'callout', delay: 0.5, x: hb.x, y: this.head(hero).y - 100, text: '焦らされたまま、溜まっている……', color: '#ff2d86', size: 22, life: 2.0, rise: 10 });
  },

  /**
   * D：暴発（2026-11-20）。経験値の濃さが ×burst.minMul 以上で、ふつうの攻撃を受けると、burst.chance で暴発する。
   *   当てた子のシーン（いきなり果てる。吸い上げは 1 回）。まわりの子が嘲笑い、しばらく「なめられ」になる
   */
  tryBurst(hitter, skillId = null) {
    //   2026-11-22：暴発させる子の軽い技（握手・ぺろっ・指一本）なら、低い濃さから。負けぐせが多いほど、起きやすい（combatRelease.js）
    const odds = this.burstOddsOf(hitter, skillId);
    if (!odds || !this.canSoloScene()) return false;
    if (this.densityExpMul() < odds.minMul || Math.random() >= odds.chance) return false;
    if (!this.startSoloScene([hitter], { skillId, kind: 'burst' })) return false;
    this.burstMock(hitter);
    this.afterBurst(hitter);   // 負けぐせ +1・出しきりの誘いの予約
    return true;
  },

  /** 暴発した：当てた子とまわりの子が嘲笑う。しばらく「なめられ」（焦らしが増え、焦らしの最中は抜けられない） */
  burstMock(hitter) {
    const P = this.B.burst;
    const hero = this.exp.hero;
    this.save.currentRun.mockTurns = P.mockTurns;
    this.emit('log', 'burstMocked', { name: hitter.name, turns: P.mockTurns });
    this.emit('se', { id: 'insultGiggle', tx: hitter.tx, ty: hitter.ty });
    this.later(0.4, () => { if (this.exp.units.includes(hitter)) this.speak(hitter, BURST_MOCK_BY_GIRL[hitter.speciesId] ?? pickOf(BURST_MOCK.laugh)); });
    const near = this.exp.units.filter((u) => u.kind === 'enemy' && u !== hitter && u.hp > 0 && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= 6);
    near.forEach((u, i) => {
      this.later(0.8 + 0.35 * i, () => {
        if (!this.exp.units.includes(u)) return;
        const h = this.head(u);
        this.fx({ type: 'callout', x: h.x, y: h.y - 26, text: pickOf(BURST_MOCK.giggle), color: this.theme(u).main, size: 18, life: 1.4, rise: 12, wobble: 0.1 });
        this.fx({ type: 'burst', x: h.x, y: h.y - 10, shapes: ['heart', 'dot'], colors: [this.theme(u).main, '#ffffff'], count: 6, speed: [30, 80], size: [3, 6], life: 0.7, gravity: -40 });
        this.emit('se', { id: 'insultGiggle', tx: u.tx, ty: u.ty, gain: 0.6 });
        u.lured = true;   // 居場所も、ばれている
      });
    });
    const hb = this.body(hero);
    this.fx({ type: 'wash', delay: 0.5, color: '#ff9fd0', alpha: 0.2, mode: 'edge', life: 1.6, inSec: 0.1 });
    this.fx({ type: 'ring', delay: 0.5, x: hb.x, y: hb.y - 10, r: 150, color: '#ff9fd0', width: 3, alpha: 0.6, life: 1.2 });
  },

  /** なめられているか（暴発のあと） */
  mocked() {
    return (this.save.currentRun.mockTurns ?? 0) > 0;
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
