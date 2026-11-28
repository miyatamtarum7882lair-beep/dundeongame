// File: src/battle/girls/stage3/casinoBunny.js
// カジノのバニー（docs/stage3/design.md 5-15。ステージ 3 のボス）のしくみ。最後の階（カジノの館）の奥にいる（負けの証は付けない）
//   賭け（bet.everyTurns ターンに 1 回。彼女が 10 マス以内）：イベントの選択肢「ひと勝負、いかがです？」（技 casWager）
//     受ける：コインが回って決まる（半々。勝ち続けるほど、勝ちにくい）
//       勝つ：我慢が bet.winMp 戻る。すぐに「もう一回だけ♡」（やめるには断る）。勝ち続けるほど、負けたときが大きい
//       負ける：胸で払わされる（我慢が大きく削れ、経験値も吸われる。×loseMul × 勝ち越しの数）。出口の階段が、結界で閉じる
//     断る：何も起きない（次は 20 ターン後）
//   置き場所：combatWeakness.stage3FloorStart（繁華街の最後の階）
import { STAGE3_DIALOGUE } from '../../../data/dialogue/stage3.js';
import { webCfg } from '../../skillTree.js';
import { chebyshev } from '../../../dungeon/gridMath.js';
import { enemyLevelDrainMul as lvMul } from '../../drainLevel.js';
import { pick } from '../common.js';

const ID = 'casinoBunny';
const SYS = STAGE3_DIALOGUE[ID].sys;
const cfg = (c) => webCfg(c.p, ID, c.B).bet;   // スキルウェブの cfg の効果を重ねた数値（battle/skillTree.js）

function offerBet(c, e) {
  const run = c.save.currentRun;
  run.casinoNextTurn = (c.exp.turnCount ?? 0) + cfg(c).everyTurns;
  e.choiceCooldown = 0;
  c.useSkill(e, 'casWager', {});
}

/** 賭けの結果 */
function settle(c, e) {
  const C = cfg(c);
  const run = c.save.currentRun;
  const streak = run.casinoStreak ?? 0;
  // 賭けの種類（コイン・サイコロ・カード。カジノの館に入るたび、くじ）
  const K = C.kinds?.[run.casinoBet] ?? { win: 0.5, streakDrop: 0.05, winMul: 1, loseMul: 1 };
  const win = Math.random() < Math.max(0.15, K.win - K.streakDrop * streak);
  const hero = c.exp.hero;
  const hb = c.body(hero);
  const hy = c.head(hero).y;
  const spin = { dice: '……サイコロが、転がる', card: '……カードが、めくられる' }[run.casinoBet] ?? '……コインが、回る';
  c.fx({ type: 'callout', x: c.body(e).x, y: c.head(e).y - 40, text: spin, color: '#ffd36b', size: 18, life: 1.2 });
  if (win) {
    run.casinoStreak = streak + 1;
    const add = Math.min(c.hs.maxMp - c.hs.mp, Math.round(c.hs.maxMp * C.winMp * K.winMul));
    c.hs.mp += add;
    c.fx({ type: 'callout', delay: 0.8, x: hb.x, y: hy - 90, text: `勝った（我慢 +${add}）……もう一回？`, color: '#ffd36b', size: 22, life: 1.8 });
    c.speak(e, pick(SYS.win));
    run.casinoNextTurn = (c.exp.turnCount ?? 0) + 1;   // すぐに「もう一回だけ♡」
    c.emit('log', 'girlNote', { text: `カジノのバニーとの賭けに勝った（${run.casinoStreak} 連勝）。……すぐに「もう一回だけ♡」と誘われる（勝ち続けるほど、負けたときが大きい）` });
    return;
  }
  run.casinoStreak = 0;
  const mul = C.loseMul * K.loseMul * (1 + streak);
  const lose = Math.min(c.mpRoom(), Math.round(c.hs.maxMp * 0.12 * mul));
  c.hs.mp -= lose;
  c.drainAttr = 'bust';
  const res = c.drainHeroExp(0.03 * mul * lvMul(e.level, c.B));
  c.drainAttr = null;
  if (res.units > 0) c.gainDrainExperience(e, res.units);
  c.fx({ type: 'callout', delay: 0.8, x: hb.x, y: hy - 90, text: 'あら、また負け♡ ……お支払いは、胸で', color: '#ff5f9f', size: 22, life: 1.8, wobble: 0.06 });
  if (lose > 0) c.fx({ type: 'damage', delay: 1.0, x: hb.x, y: hy - 26, text: `我慢 -${lose}`, style: 'mp', big: true, drain: e.id });
  if (res.lost > 0) c.fx({ type: 'damage', delay: 1.1, x: hb.x, y: hy - 52, text: `EXP -${res.lost}`, style: 'exp', drain: e.id });
  c.speak(e, pick(SYS.lose));
  // 出口の階段を、結界で閉じる
  const st = c.exp.map.stairs;
  if (st) {
    const list = c.barriers();
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const x = st.x + dx;
      const y = st.y + dy;
      if (!c.exp.map.isWalkable(x, y) || c.exp.unitAt(x, y) || list.some((b) => b.x === x && b.y === y)) continue;
      list.push({ x, y, turns: 12, hp: 2, maxHp: 2, owner: e.id, color: '#ffd36b', sub: '#ffffff', label: 'ハウスの結界' });
    }
  }
  c.emit('log', 'girlNote', { text: `カジノのバニーとの賭けに負けた……胸で払わされ（我慢 -${lose}・経験値 -${res.lost}）、出口の階段が結界で閉じた（12 ターン）` });
  if (c.mpSpent()) c.gimmickFinish?.(e, '賭けの負け');
}

export const casinoBunnyKit = {
  id: ID,

  /** ひと勝負（casBet）・勝負の札：カジノの区画を、結界で仕切る（主人公の両わきと後ろ） */
  skillHit(e, pl) {
    if ((pl.skillId === 'casBet' || pl.skillId === 'casSig') && !this.bound) {
      this.placeBarrier(e, { shape: 'sides', turns: 8, hp: 2, label: 'ハウスの仕切り' });
    }
  },

  /** 賭けは、選択肢だけ（技そのものは何もしない） */
  skillGate(e, skillId) {
    return skillId === 'casWager' ? false : undefined;
  },

  choice(e, skillId, answer) {
    if (skillId !== 'casWager') return;
    if (answer === 'resist') {
      if ((this.save.currentRun.casinoStreak ?? 0) > 0) this.speak(e, 'あら、賢明ですこと。……勝ち逃げ、ですね');
      this.save.currentRun.casinoStreak = 0;
      return;
    }
    settle(this, e);
  },

  /** ターンの終わり：賭けの時間（20 ターンに 1 回。勝ったあとは、すぐ） */
  turnEnd() {
    const run = this.save.currentRun;
    const hero = this.exp.hero;
    if (!hero || this.bound || this.solo || this.choice || this.climax.isClimax() || this.defeated) return;
    const e = this.exp.units.find((u) => u.kind === 'enemy' && u.speciesId === ID && u.hp > 0 && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= 10);
    if (!e) return;
    run.casinoNextTurn ??= (this.exp.turnCount ?? 0) + 3;
    if ((this.exp.turnCount ?? 0) < run.casinoNextTurn) return;
    offerBet(this, e);
  },

  killed(e) {
    this.speak(e, SYS.killed);
  }
};
