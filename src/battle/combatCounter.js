// File: src/battle/combatCounter.js
// Combat のメソッド群：見せつけ返し（カウンター）。
//   見せつけは、自分の番に勝手に誘ってくる行動ではなく、主人公が攻撃した瞬間に返してくるものになった。
//   ・主人公の番の始め（planIntents）に、近くの子が「見せつけ返し」を構える（頭上に印。戦い方で構えやすさが違う）。構えた子は、その番は動かない
//   ・構えている子を近くから攻撃すると、チャームポイントを見せつけられて手が止まり、攻撃を躊躇ってしまう（威力が大きく落ちる）
//     その部位が目に焼き付き（一時状態「目に焼き付いた」。画面の端に、その部位の残像が残る）、MP が抜け、その子の蓄積デバフが溜まる
//     そのあと「触って？」の誘い（乗れば損をするだけ）
//   ・避け方：背後から攻撃する／魔法などで離れて攻撃する／その子への攻撃を 1 ターン待つ
import { chebyshev } from '../dungeon/gridMath.js';
import { charmAttrsOf } from '../data/charmAttrs.js';
import { ATTRS } from '../data/enemies.js';
import { styleIdOf } from './enemyStyle.js';
import { pickLine } from '../core/util.js';

// 手を止められたときの、その子の声（主人公の気持ちを、その子が代わりに言う）
export const COUNTER_LINES = {
  bust: ['ほら、手が止まった♡ ……胸、見ちゃったら、叩けないよね', 'あれぇ？ 振りかぶったのに……おっぱいに負けちゃった？', 'いいよ、そのまま見てて。……目に焼き付けて、忘れられなくしてあげる♡'],
  hip: ['……ふふ、お尻を向けたら、手が止まっちゃった♡', '叩くつもりだったんでしょ？ ……このお尻を見たら、無理だよね', 'ほら、焼き付いた。……目を閉じても、浮かんできちゃうよ♡'],
  mouth: ['ちゅっ♡ ……ほら、唇を見たら、動けなくなった', '叩く前に、この唇のこと考えちゃったんだ？', 'ふふ、まぶたの裏まで、わたしの唇でいっぱい♡'],
  foot: ['……脚、見ちゃった？ 手、止まってるよ♡', 'この脚に踏まれるところ、想像しちゃったんだ', 'ほら、焼き付いた。……歩くたびに、思い出しちゃうね♡'],
  hand: ['この指に、見とれちゃったね♡ ……手が止まってる', '握ってほしいって、顔に書いてあるよ', 'ふふ、この指、もう目から離れないでしょ♡'],
  all: ['ほら、手が止まった♡', '叩けないよね。……だって、見とれちゃったもん']
};

export const counterMethods = {
  /** 主人公の番の始め：近くの子が、見せつけ返しを構える（予告の印） */
  rollCounters() {
    const { B, p } = this;
    const C = B.counter;
    const run = this.save.currentRun;
    const hero = this.exp.hero;
    for (const u of this.exp.units) {
      if (u.kind !== 'enemy') continue;
      u.counterReady = false;
      u.counterSpent = false;
      if (u.timed) u.timed.left = Math.max(0, u.timed.fireTurn - this.exp.turnCount);   // 時限の印の残り（頭上の札）
      if (u.loan) u.loan.left = Math.max(0, u.loan.dueTurn - this.exp.turnCount);       // 貸し付けの残り
    }
    return;   // 2026-12-02：見せつけ返しは削除（どの子とも相性が良くなかった）。ここから下は使わない
    // eslint-disable-next-line no-unreachable
    if (!C?.enabled || this.bound || this.defeated) return;
    const chain = Math.min(B.showOff.chainMax, run.inviteChain ?? 0);
    // 技を構えている子・連携に入っている子・誘いの印を出している子は、見せつけ返しを構えない
    const busy = (u) => u.pendingSkill || u.charging || ['combo', 'comboPartner', 'unite', 'finisher', 'backTease', 'npcHunt', 'npcDrain', 'pincer', 'cover', 'chargeUp', 'callAllies', 'primp', 'flee', 'snatch',
      'kick', 'carry', 'bell', 'spillPick'].includes(u.intent?.kind)   // 2026-11-30：蹴り飛ばし・抱えて運ぶ・鈴・拾う（combatTactics・combatSpite）
      || Boolean(u.intent?.feint) || u.sealTurns > 0 || Boolean(this.earLockActs?.(u));   // 声真似のふり・封じられた子・耳に吸い付いている子
    const cands = this.exp.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && !u.bonding && !u.npcHold && !busy(u)
      && this.exp.map.isVisible(u.tx, u.ty) && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= C.maxDist
      && (u.showOffCooldown ?? -Infinity) <= this.exp.turnCount)
      .sort((a, b) => chebyshev(a.tx, a.ty, hero.tx, hero.ty) - chebyshev(b.tx, b.ty, hero.tx, hero.ty));
    let ready = 0;
    // 抜け出した・おかわりを断った直後：いちばん近い子が、必ず構える
    if (this.showOffPriority && cands[0]) {
      cands[0].counterReady = true;
      ready += 1;
      this.showOffPriority = false;
    }
    for (const u of cands) {
      if (ready >= C.maxReady) break;
      if (u.counterReady) continue;
      const burned = run.charmBurn?.speciesId === u.speciesId && this.conditions.has('charmBurn');
      const chance = C.chance * (C.styleMul[styleIdOf(u.speciesId)] ?? 1) * this.tuning().showFreq
        * (1 + B.showOff.chainChancePer * chain)
        * (this.stage5Of(u.speciesId) ? B.conditioning.stage5.showOffMul : 1) * (burned ? C.burnedMul : 1);
      if (Math.random() < chance) {
        u.counterReady = true;
        ready += 1;
      }
    }
    this.holdCounterStance();
  },

  /** 構えた子は、その番は動かない（予告も「見せつけ返し」の印だけ） */
  holdCounterStance() {
    for (const u of this.exp.units) if (u.kind === 'enemy' && u.counterReady) u.intent = null;
  },

  /** 主人公が背後にいる（その子の向きの反対側）：見せつけ返しは来ない */
  heroBehind(e) {
    const hero = this.exp.hero;
    const d = e.dir ?? { dx: 0, dy: 1 };
    return (hero.tx - e.tx) * d.dx + (hero.ty - e.ty) * d.dy < 0;
  },

  /**
   * 攻撃しようとした：見せつけ返しが来るか（来るなら true。威力は B.counter.damageMul 倍に）
   *   1 回の行動で 1 人まで。離れたところから（2 マス以上）・背後からは来ない
   */
  checkCounter(e) {
    return false;   // 2026-12-02：見せつけ返しは削除
    // eslint-disable-next-line no-unreachable
    const C = this.B.counter;
    if (!C?.enabled || !e?.counterReady || e.hp <= 0 || this.bound || this.solo || this.defeated) return false;
    if (chebyshev(e.tx, e.ty, this.exp.hero.tx, this.exp.hero.ty) > C.reach) return false;
    if (this.heroBehind(e)) return false;
    if (this.counterTurn === this.exp.turnCount) return false;
    this.counterTurn = this.exp.turnCount;
    e.counterReady = false;
    e.counterSpent = true;   // 見せつけ返したこの番は、もう動かない
    return true;
  },

  /** 見せつけ返し：手が止まり、チャームポイントが目に焼き付く。そのあと「触って？」の誘い */
  counterShowOff(e, delay = 0) {
    const { B } = this;
    const C = B.counter;
    const hero = this.exp.hero;
    const attrs = charmAttrsOf(e.speciesId);
    const attr = attrs[Math.floor(Math.random() * attrs.length)] ?? this.attrOf(e.speciesId);
    const label = ATTRS[attr]?.label ?? '';
    const th = this.theme(e);
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    e.setDir(hero.tx - e.tx, hero.ty - e.ty);
    // 振りかぶった手が、止まる
    this.fx({ type: 'wash', delay, color: th.main, alpha: 0.3, mode: 'full', life: 0.9, inSec: 0.05 });
    this.fx({ type: 'callout', delay, x: hb.x, y: hb.y + 64, text: '――攻撃を、躊躇ってしまった', color: '#ffd6ec', size: 20, life: 2.0, rise: 4 });
    this.fx({ type: 'ring', delay, x: this.body(e).x, y: this.body(e).y, r: 60, color: th.main, width: 6, alpha: 0.9, life: 0.5 });
    this.emit('se', { id: 'temptPrelude', tx: e.tx, ty: e.ty, gain: 1.0, delay, params: { variant: `${e.speciesId}:counter` } });
    this.later(delay + 0.15, () => this.speak(e, pickLine(COUNTER_LINES[attr]) ?? COUNTER_LINES.all[0]));
    // 目に焼き付く：一時状態と、画面の端の残像
    const run = this.save.currentRun;
    run.charmBurn = { speciesId: e.speciesId, attr, name: e.name };
    this.handleEvents(this.conditions.addStatus('charmBurn', C.burnTurns), e, null);
    // 部位のアップ（見せつけのフラッシュバック）が引いたあと、画面の端に残像が焼き付く
    this.emit('charmBurn', { unit: e, attr, turns: C.burnTurns, delay: delay + C.burnDelaySec });
    this.emit('log', 'counterShowOff', { name: e.name, attr: label });
    // そのまま見せつけ（MP が抜け、蓄積デバフ、「触って？」の誘い）
    this.later(delay + 0.4, () => {
      if (this.defeated || this.bound || !this.exp.units.includes(e)) return;
      this.showOff(e, { counter: true, attr });
    });
  },

  /** 目に焼き付いた子への攻撃は、ためらいが残る（威力の倍率） */
  charmBurnMul(e) {
    const run = this.save.currentRun;
    return run.charmBurn?.speciesId === e.speciesId && this.conditions.has('charmBurn') ? this.B.counter.burnDamageMul : 1;
  }
};
