// File: src/battle/combatWeakness.js
// Combat のメソッド群：永続デバフ「◯◯に弱い」（data/weaknesses.js・battle/weakness.js）。
//   付く：果てるたびに、その果て方と、果てさせた部位の弱さが step% ずつ（weaknessOnClimax）。負けたら、とどめの部位（weaknessOnDefeat）
//   効く：吸われる量 ×（部位の弱さ）×（いまの場面の弱さ）×（すべてのドレインの倍率）（weakDrainMul）
//   子ごとのしくみ・スキルウェブからは gainWeakness(id, pct) で足す（投げキッスが当たるたびに「唇に弱い」+3% など）
import { WEAKNESSES, CLIMAX_KIND_WEAKNESS } from '../data/weaknesses.js';
import { heroWeakGainMul } from './heroUps.js';
const BEAM_SKILLS = new Set(['bunnyBeam', 'bunnyWide', 'bunnyZero', 'bunnyUltFull', 'bunnyUltCenter']);   // セクシービーム（専用デバフ「セクシービームに弱い」）
import { addWeakness, attrWeakMul, weakMul, weakPct, globalWeakMul } from './weakness.js';
import { addMark, markMul, markAdd } from './defeatMarks.js';
import { webCfg } from './skillTree.js';
import { EAR_SKILLS } from '../data/kissSounds.js';
import { MARK_PLACES } from '../data/defeatMarks.js';
import { hasCharmAttr } from '../data/charmAttrs.js';
import { relicEff } from './heroBonus.js';
import { rareOn } from './rareSkill.js';
import { guardDrainMul } from './heroTrain.js';
import { tentacleOf } from '../data/tentacles.js';   // 触手（2026-12-17）
const ATTR_LABEL = { mouth: '口', bust: '胸', hip: '尻', foot: '足', hand: '手' };

export const weaknessMethods = {
  /**
   * 負けの証を刻む（data/defeatMarks.js）。拠点に戻っても残る。大きな文字と、ログ
   * @returns {{ id, before, after, def }|null}
   */
  gainMark(id, n = 1, { delay = 0.8 } = {}) {
    const ev = addMark(this.p, id, n);
    if (!ev) return null;
    const { def } = ev;
    this.debuffEpoch = (this.debuffEpoch ?? 0) + 1;
    const hero = this.exp.hero;
    if (hero) {
      const hb = this.body(hero);
      this.fx({ type: 'callout', delay, x: hb.x, y: this.head(hero).y - 160, text: `負けの証：${def.text}`, color: def.color, size: 26, life: 3.2, wobble: 0.06 });
      this.fx({ type: 'callout', delay: delay + 0.5, x: hb.x, y: this.head(hero).y - 126, text: `${def.debuff.name}（${def.debuff.desc}）`, color: '#ffd6ec', size: 16, life: 3.0 });
      this.fx({ type: 'wash', delay, color: def.color, alpha: 0.32, mode: 'edge', life: 1.8, inSec: 0.1 });
    }
    this.emit('se', { id: 'debuffDeepen', delay, gain: 1.15 });
    this.emit('log', 'girlNote', { text: `負けの証が刻まれた：${def.text}（${MARK_PLACES[def.place] ?? ''}）。${def.debuff.name}：${def.debuff.desc}${ev.after > 1 ? `（${ev.after} つ目）` : ''}` });
    this.emit('defeatMark', { id, stacks: ev.after });
    this.syncMarkMp();   // 媚薬漬け：我慢の最大値
    this.emit('persist');
    return ev;
  },

  /** 負けの証の、我慢の最大値（媚薬漬け）。hero.markMpCut に下げた分を覚えて、何度呼んでも二重には下げない */
  syncMarkMp() {
    const hs = this.hs;
    const had = hs.markMpCut ?? 0;
    const base = hs.maxMp + had;
    const want = Math.round(base * (1 - markMul(this.p, 'maxMp')));
    if (want === had) return 0;
    hs.maxMp = Math.max(1, base - want);
    hs.mp = Math.min(hs.mp, hs.maxMp);
    hs.markMpCut = want;
    return want - had;
  },

  /**
   * 階を移った（ステージ 3 の子のしくみ。2026-11-27）
   *   ・黒い粘液の子の体の中にあったノード（run.gooHeld）：取り戻せなかったので、永久になくなる。負けの証「粘液の染み」（1 つごと）
   *   ・負けの証「縮みぐせ」：冒険のはじめの 1 階のあいだ、小さいまま
   */
  stage3FloorStart() {
    const run = this.save.currentRun;
    // 前の階の子を指す状態は、ここで片付ける（新しい階で、同じ番号の別の子に引き継がれないように）
    run.cling = null; run.loveConfess = null; run.hypnoEventPending = null; run.twinSleepPending = false; run.twinOrder = null; run.twinTrick = false;
    if (this.exp) { this.exp.kbKisses = []; this.exp.kbLips = []; this.exp.witchSteam = []; }
    const held = run.gooHeld ?? [];
    if (held.length) {
      run.gooHeld = [];
      const p = this.p;
      p.gooLost = [...(p.gooLost ?? []), ...held.map((n) => n.id)];
      this.emit('log', 'girlNote', { text: `黒い粘液の子に吸い込まれたまま、階を移った……勇者のウェブの「${held.map((n) => n.name).join('・')}」は、もう戻らない` });
      this.gainMark('gooGirl', held.length, { delay: 0.8 });
    }
    if ((run.floor ?? 1) <= 1 && markAdd(this.p, 'shrinkTurns') > 0) run.shrinkUntil = (this.exp?.turnCount ?? 0) + 9999;   // 1 階のあいだ小さいまま
    else if (run.shrinkFromMark) run.shrinkUntil = -1;
    run.shrinkFromMark = (run.floor ?? 1) <= 1 && markAdd(this.p, 'shrinkTurns') > 0;
  },


  /** 証のデバフの倍率・足す数（battle/defeatMarks.js） */
  markMul(key) {
    return markMul(this.p, key);
  },
  markAdd(key) {
    return markAdd(this.p, key);
  },

  /**
   * 弱さを足す。pct（%）が無ければ step。見せる：quiet でなければ、頭上とログに出す
   * @returns {{ id, before, after }|null}
   */
  gainWeakness(id, pct = this.B.weakness.step, { quiet = false, delay = 0.6 } = {}) {
    if (!WEAKNESSES[id]?.special) pct *= heroWeakGainMul(this.p, this.B);   // 勇者のウェブの外周「弱さの壁」（専用デバフは決まった値）
    const ev = addWeakness(this.p, this.B, id, pct);
    if (!ev) return null;
    this.ledgerWeak?.(id, ev.after - ev.before);   // 奪われたものの台帳
    const def = WEAKNESSES[id];
    this.debuffEpoch = (this.debuffEpoch ?? 0) + 1;
    if (ev.special) {   // イベントの専用デバフ：刻まれる（大きく・金の縁）
      const hero = this.exp.hero;
      if (hero) {
        const hb = this.body(hero);
        this.fx({ type: 'callout', delay, x: hb.x, y: this.head(hero).y - 150, text: `【専用】${def.label}が刻まれた`, color: '#ffd36b', size: 26, life: 3.0, wobble: 0.06, ...(this.debuffAnchor?.() ?? {}) });
        this.fx({ type: 'wash', delay, color: def.color, alpha: 0.3, mode: 'edge', life: 1.6, inSec: 0.1 });
      }
      this.deepenDebuff?.(`weak:${id}`, `【専用】${def.label}`);
      this.emit('se', { id: 'debuffDeepen', delay, gain: 1.1 });
      this.emit('log', 'girlNote', { text: `専用の永続デバフ「${def.label}」が刻まれた（${def.desc} +${ev.after}%）` });
      this.emit('persist');
      return ev;
    }
    // 静かな上乗せ（quiet。いちゃいちゃ・魔性の刻印など、こまめに入るもの）：画面の演出は出さず、右上の欄だけ光らせる（2026-12-01）
    if (quiet) this.emit('debuffDeepen', { id: `weak:${id}`, label: `${def.label} +${Math.round(ev.after)}%` });
    else this.deepenDebuff?.(`weak:${id}`, `${def.label} +${Math.round(ev.after)}%`);
    const marked = !quiet && this.climaxMark?.(`${def.label} +${round1(ev.after - ev.before)}%（${round1(ev.after)}%）`, def.color);
    if (!quiet) {
      const hero = this.exp.hero;
      if (hero && !marked) {
        const hb = this.body(hero);
        this.fx({ type: 'callout', delay, x: hb.x + 60, y: this.head(hero).y - 140, text: `${def.label} +${round1(ev.after - ev.before)}%（${round1(ev.after)}%）`, color: def.color, size: 18, life: 2.0, rise: 14, ...(this.debuffAnchor?.() ?? {}) });
      }
      this.emit('log', 'weaknessUp', { label: def.label, add: round1(ev.after - ev.before), pct: round1(ev.after) });
    }
    this.emit('persist');
    return ev;
  },

  /** 果てた：その果て方の弱さと、果てさせた子たちの部位の弱さ（同じ部位は 1 回） */
  weaknessOnClimax(ck) {
    this.refOnClimax?.();   // スイッチ・慣れきった子の数え・鍵が外れる・「せっかく応援したのに」（2026-12-12。combatRefTricks.js）
    const out = [];
    let kindWeak = CLIMAX_KIND_WEAKNESS[ck?.kind];
    // 二人以上に拘束されて果てた：果て方が「拘束で果てる」でも、囲まれると弱い
    if (!kindWeak && (this.bound?.binders?.length ?? 0) >= 2) kindWeak = 'crowd';
    if (kindWeak) out.push(this.gainWeakness(kindWeak, undefined, { delay: 0.8 }));
    const subWeak = CLIMAX_KIND_WEAKNESS[ck?.sub];   // 重なった 2 つめの果て方（2026-12-22）：半分だけ
    if (subWeak && subWeak !== kindWeak) out.push(this.gainWeakness(subWeak, this.B.weakness.step * this.B.climaxPair.weak, { delay: 0.95 }));
    const attrs = new Set();
    for (const b of this.climaxBinders()) {
      const a = b.attr === 'all' ? null : (b.attr ?? this.solo?.attr ?? null);
      if (a && WEAKNESSES[a]) attrs.add(a);
    }
    let i = 0;
    for (const a of attrs) out.push(this.gainWeakness(a, undefined, { delay: 1.1 + 0.3 * i++ }));
    return out.filter(Boolean);
  },

  /** 負けた：とどめの部位。あきらめて身を任せたなら、誘いの弱さも */
  weaknessOnDefeat(d) {
    const out = [];
    const a = d?.attr === 'all' ? 'mouth' : d?.attr;
    if (a && WEAKNESSES[a]) out.push(this.gainWeakness(a, undefined, { quiet: true }));
    if (this.save.currentRun.gaveUp) out.push(this.gainWeakness('tempt', undefined, { quiet: true }));
    return out.filter(Boolean);
  },

  /**
   * 吸われる量の倍率（MP・経験値の両方）：部位の弱さ × いまの場面の弱さ × すべてのドレインの倍率。
   * attr：吸っている部位（無ければ 1）。pl：技の当たり（誘いを受けた・必殺技か を見る）
   */
  /**
   * 失った能力を、アイコンつきでポップアップ（2026-11-30。ui/battleFx の damage・STYLE_ICON）
   *   kind：'maxMp'（我慢の最大値）・'guard'（部位への抵抗。attr）・'resist'（耐性。attr）・'rp'（雪辱ポイント）・'mp'・'exp'
   */
  //   tail（2026-12-12）：しっぽで吸う型（heart・devil・cat・wolf・maw）。省くと、その子の表の tail（召喚の子。data/summonGirls.js）。null ならしっぽを使わない
  //   fx（2026-12-12）：false なら、搾る演出・数字を出さない（まとめてどっぴゅん♡など、呼んだ側がまとめて見せる）。台帳と音はそのまま
  //   atkBefore・atkAfter：攻撃力（鍛錬）を吸われたときの、攻撃力の倍率の前後（攻撃力のゲージを搾る演出）
  //   tier（2026-12-13）：搾り取りの大・中・小（'small'・'mid'・'big'）。shownBefore：奪われる前の、HUD に出ていた耐性
  lossPopup(kind, amount, { attr = null, delay = 0.25, unit = null, by = null, tail, fx = true, atkBefore = null, atkAfter = null, tier = null, shownBefore = null } = {}) {
    const hero = this.exp?.hero;
    if (!hero || !(amount > 0)) return;
    const hb = this.body(unit ?? hero);
    const label = { maxMp: '我慢の最大値', guard: `${attr ? (ATTR_LABEL[attr] ?? attr) : ''}への抵抗`, resist: `${attr ? (ATTR_LABEL[attr] ?? attr) : ''}の耐性`, rp: '雪辱ポイント', mp: '我慢', exp: 'EXP', atk: '攻撃力', critRate: '会心率', critMul: '会心の威力', escape: '振りほどく力' }[kind] ?? kind;
    const unitTxt = kind === 'guard' ? '%' : ['atk', 'critRate', 'critMul', 'escape'].includes(kind) ? ' 段' : '';
    if (kind !== 'mp' && kind !== 'exp') this.ledgerStat?.(label, Math.round(amount), unitTxt, by);   // 奪われたものの台帳（2026-12-04。combatLossLedger.js）
    // 2026-12-12：女の子に耐性を奪われた：HUD の耐性のゲージを取り出して、その子のチャームポイントで搾る（ui/statSqueezeFx.js）。数字のポップアップの代わり
    if (!fx) { /* 呼んだ側がまとめて見せる */ }
    else if (kind === 'atk' && atkBefore > 0 && by && by.kind === 'enemy') {
      const tl = tail === undefined ? tentacleOf(by.speciesId) : tail;
      this.emit('statSqueeze', { kind: 'atk', part: tl ? 'tail' : this.attrOf?.(by.speciesId) ?? 'bust', tail: tl, before: 1, after: Math.max(0.05, atkAfter / atkBefore), by, tier });
    } else if (kind === 'resist' && attr && by && by.kind === 'enemy') {
      // 2026-12-13：HUD と同じ値（防具・技能・階の分も入れた耐性）で見せる（前は、もとの耐性だけを見せていて、HUD と数字がずれていた）
      const after = this.eco?.resistanceOf?.(attr) ?? this.p.resistances?.[attr] ?? 0;
      const before = shownBefore ?? Math.min(this.B.resist?.cap ?? 100, after + amount);
      const tl = tail === undefined ? tentacleOf(by.speciesId) : tail;
      this.emit('statSqueeze', { kind: 'resist', attr, part: tl ? 'tail' : attr, tail: tl, before, after, by, tier });
    } else {
      this.lossSeq = ((this.lossSeq ?? 0) + 1) % 4;
      this.fx({ type: 'damage', delay: delay + 0.14 * this.lossSeq, x: hb.x + 46, y: this.head(unit ?? hero).y - 6 - 74 * this.lossSeq, text: `${label} -${Math.round(amount)}${unitTxt}`, style: kind, attr, big: true });
    }
    // 2026-12-11：戻らない能力を奪われた音（core/lossSynth.js の statStolen。能力ごとに壊れ方が違う）。続けて奪われたときは、0.6 秒に 1 回まで
    if (kind !== 'mp' && kind !== 'exp') {
      const now = Date.now();
      if (now - (this.statStolenAt ?? 0) > 600) {
        this.statStolenAt = now;
        this.emit('se', { id: 'statStolen', delay: delay + 0.14 * this.lossSeq, params: { kind, k: kind === 'maxMp' ? 0.7 : 0.5 } });
      }
    }
  },

  weakDrainMul(attr = null, pl = null) {
    const p = this.p;
    let m = globalWeakMul(p, this.B);
    if (attr) m *= attrWeakMul(p, attr);
    if (attr) m *= guardDrainMul(p, attr, this.B);   // 鍛えた部位への抵抗（2026-11-29。battle/heroTrain.js）
    m *= this.surroundDrainMul?.() ?? 1;   // 包囲（2026-11-30。combatTactics.js）
    if (attr === 'mouth') m *= markMul(p, 'mouthDrain');
    if ((this.save.currentRun.shrinkUntil ?? -1) >= (this.exp?.turnCount ?? 0)) m *= 1 + (webCfg(this.p, 'shrinkWitch', this.B)?.shrink?.drainUp ?? 0);   // 小さくする魔女：小さいあいだ   // 負けの証「唇の跡」（投げキッスのバニー）
    if (attr === 'bust') m *= weakMul(p, 'bustSlave') * this.bustAddictMul();   // おっぱいサキュバス：専用の永続デバフ・おっぱい中毒
    if (pl?.skillId && BEAM_SKILLS.has(pl.skillId)) m *= weakMul(p, 'showBeam');
    if (pl?.skillId && EAR_SKILLS.has(pl.skillId)) m *= weakMul(p, 'ear');   // 耳への攻め：永続デバフ「耳が弱い」（耳拘束）   // セクシーバニー：専用の永続デバフ「セクシービームに弱い」
    if (attr === 'hip') {   // お尻シーフ：専用の永続デバフ「お尻にハメられ癖」（壁ぎわ・行き止まりでは倍）
      const hm = weakMul(p, 'hipHame');
      m *= hm > 1 && this.heroAtWall?.() ? 1 + (hm - 1) * 2 : hm;
    }
    if (this.bound?.binders?.length >= 2) m *= weakMul(p, 'crowd');
    m *= this.pactDrainMul?.(attr, weakMul) ?? 1;   // 契約した子の部位に逆らえない（2026-12-12。combatRefTricks.js）
    m *= this.lewdDrainMul?.() ?? 1;   // エロ味方の印（甘やかされ・敏感・ほぐれ。2026-12-10。combatLewdAlly.js）
    const fh = weakMul(p, 'foxHidden');   // 神隠し癖（もみくちゃの狐）：となりに 2 人以上で効く。4 人なら倍
    if (fh > 1) {
      const hero = this.exp?.hero;
      const n = hero ? this.exp.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && Math.max(Math.abs(u.tx - hero.tx), Math.abs(u.ty - hero.ty)) <= 1).length : 0;
      if (n >= 2) m *= 1 + (fh - 1) * (n >= 4 ? 2 : 1);
    }
    if (this.climax?.isAfterglow?.()) m *= weakMul(p, 'afterglow');
    const run = this.save.currentRun;
    const CK = this.B.climaxKinds;
    if (run.sisterCounting && (this.meter?.('fallenSister.count') ?? 99) <= CK.counted.weakAt) m *= weakMul(p, 'count');   // 数えられると弱い
    if (run.trapCaught && (this.exp?.turnCount ?? 0) - run.trapCaught.turn <= CK.trapped.withinTurns) m *= weakMul(p, 'trap');   // 罠に弱い
    const finisher = Boolean(this.solo) || Boolean(pl?.lureStyle) || pl?.ctx?.lure === 'finisher';
    if (finisher) m *= weakMul(p, 'finisher');
    const tempt = Boolean(pl?.flags?.accepted) || Boolean(this.bound?.giveUp) || Boolean(this.bound?.pressing);
    if (tempt) m *= weakMul(p, 'tempt');
    const gazing = Boolean(this.gaze?.target) || this.solo?.kind === 'gaze' || Boolean(this.girlAny?.('watching'));   // むちむちギャルに見物されている
    if (gazing) m *= weakMul(p, 'gaze');
    const seal = rareOn(this.save, 'rareSeal') ? this.B.rareSkills.sealMul : 1;   // レアスキル「弱さの封印」：弱さで増えた分が半分
    const reason = rareOn(this.save, 'rareReason') ? this.B.rareSkills.reasonMul : 1;   // レアスキル「鋼の理性」
    return (1 + (m - 1) * relicEff(this.save).debuffMul * seal) * reason;   // 呪い「堕落の烙印」：弱さで増えた分が ×1.5
  },

  /** おっぱい中毒（その冒険のあいだ）：だれの胸の攻めでも、中毒 100 で +50%（彼女がいない階でも） */
  bustAddictMul() {
    const n = this.meter?.('bustSuccubus.addict') ?? 0;
    return 1 + Math.min(1, n / 100) * (this.B.girls.bustSuccubus?.bustAll ?? 0);
  },

  /** 「おっぱいに逆らえない」：胸の子を叩くと、% の半分の確率で胸に触れてしまう（無ければ null） */
  weakTouch(enemy) {
    if (!enemy || !hasCharmAttr(enemy.speciesId, 'bust')) return null;
    const chance = Math.min(0.5, weakPct(this.p, 'bustSlave') / 200);
    return chance > 0 && Math.random() < chance ? 'bust' : null;
  },

  /** 焦らしの間に濃くなる量の倍率 */
  weakEdgeMul() {
    return weakMul(this.p, 'edge');
  }
};

function round1(v) {
  return Math.round(v * 10) / 10;
}
