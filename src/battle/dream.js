// File: src/battle/dream.js
// 敗北後の夢：HP が 0 になって吸い尽くされたあと、拠点に戻る前に、負かした子が夢に出てくる。
// 三択に答えると、選んだ内容で次の冒険の始まりが少し変わる（どれを選んでも代償がある）。
//   persistent.dreamNext = { raceId, choice, mpMul?, gold? }  次の冒険の始まりに economy.applyNewRun が反映して消す
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { giftName, SLOTS } from '../data/shopCatalog.js';
import { charmAttrsOf } from '../data/charmAttrs.js';

export const DREAM_CHOICES = {
  sweet: {
    label: '甘える',
    desc: '次の冒険は最大MP ×1.3 で始まる。そのかわり、この子への負け癖 +1',
    reply: 'ふふ……いい子♡ 起きても、ちゃんとわたしのこと思い出してね？'
  },
  refuse: {
    label: '拒む',
    desc: 'この子の部位への耐性 +4（永続）。そのかわり、この子の種族のレベル +2',
    reply: '……そっか。じゃあ次は、もっと強くなって会いに行くね。逃げられないくらいに♡'
  },
  again: {
    label: 'また会いたい',
    desc: '次の冒険は所持金 +150G・魔力の小瓶 ×2。そのかわり、この子の贈り物を着けたまま目覚める',
    reply: 'うれしい……♡ じゃあこれ、着けたまま起きてね。どこにいても、わたしの匂いがするように'
  }
};

export const DREAM_INTRO = [
  '……ねえ、起きて？ 夢の中なら、もう少しだけ一緒にいられるよ♡',
  'あんなにたくさんもらっちゃった……♡ お礼に、夢の中まで来てあげたの',
  'まだ体、わたしのこと覚えてるでしょ？ ……ほら、こっち向いて'
];

/** 夢の選択を反映する。戻り値は表示用の説明 */
export function applyDream(p, B, raceId, choice) {
  const name = ENEMIES_BY_ID[raceId]?.name ?? raceId;
  const notes = [];
  p.dreamNext = { raceId, choice };
  if (choice === 'sweet') {
    const byRace = p.debuffs.loseHabit.byRace;
    const before = byRace[raceId] ?? 0;
    byRace[raceId] = Math.min(B.habit.loseMax, before + 1);
    p.dreamNext.mpMul = B.dream.sweetMpMul;
    notes.push(`${name}への負け癖 ${before} → ${byRace[raceId]}`, `次の冒険は最大MP ×${B.dream.sweetMpMul}`);
  } else if (choice === 'refuse') {
    const attr = charmAttrsOf(raceId).find((a) => p.resistances[a] !== undefined) ?? 'mouth';
    const cur = p.resistances[attr] ?? 0;
    p.resistances[attr] = Math.min(100, cur + B.dream.refuseResist);
    // 次にダンジョンに入ったとき、その子の種族だけ強い（その冒険の間）
    p.dreamEnemyLevels ??= {};
    p.dreamEnemyLevels[raceId] = (p.dreamEnemyLevels[raceId] ?? 0) + B.dream.refuseEnemyLevel;
    notes.push(`耐性 ${cur} → ${p.resistances[attr]}`, `${name}の種族レベル +${B.dream.refuseEnemyLevel}`);
  } else if (choice === 'again') {
    p.dreamNext.gold = B.dream.againGold;
    p.consumables ??= {};
    p.consumables.manaVial = (p.consumables.manaVial ?? 0) + B.dream.againVials;
    // その子の贈り物を、着けたまま目覚める
    const attr = ENEMIES_BY_ID[raceId]?.attr;
    const slot = SLOTS.includes(attr) ? attr : 'mouth';
    p.equipment ??= { slots: {}, bag: [] };
    const cur = p.equipment.slots[slot];
    if (cur?.kind === 'gift' && cur.raceId === raceId) cur.level = Math.min(B.gifts.maxLevel, cur.level + 1);
    else {
      if (cur) p.equipment.bag.push(cur);
      p.equipment.slots[slot] = { kind: 'gift', id: `gift:${raceId}:${slot}`, slot, raceId, name: giftName(raceId, slot), level: 1 };
    }
    notes.push(`所持金 +${B.dream.againGold}G・魔力の小瓶 ×${B.dream.againVials}`, `${p.equipment.slots[slot].name}を着けたまま目覚めた`);
  }
  return notes;
}

/** 次の冒険の始まりに反映して消す（economy.applyNewRun から） */
export function applyDreamToRun(p, run) {
  const d = p.dreamNext;
  if (!d) return null;
  if (d.mpMul) {
    const add = Math.round(run.hero.maxMp * (d.mpMul - 1));
    run.hero.tempMaxMp = (run.hero.tempMaxMp ?? 0) + add;   // この冒険だけ
    run.hero.maxMp += add;
    run.hero.mp = run.hero.maxMp;
  }
  if (d.gold) run.gold = (run.gold ?? 0) + d.gold;
  delete p.dreamNext;
  return d;
}
