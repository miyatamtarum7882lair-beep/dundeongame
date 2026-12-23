// File: src/battle/dream.js
// 敗北後の夢：HP が 0 になって吸い尽くされたあと、拠点に戻る前に、負かした子が夢に出てくる。
// 三択に答えると、選んだ内容で次の冒険の始まりが少し変わる（どれを選んでも代償がある）。
//   persistent.dreamNext = { raceId, choice, mpMul?, gold? }  次の冒険の始まりに ui/stageFlow.js の enterStage が反映して消す
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { charmAttrsOf } from '../data/charmAttrs.js';
import { WEAKNESSES } from '../data/weaknesses.js';
import { addWeakness, easeWeakness, weakPct } from './weakness.js';

export const DREAM_CHOICES = {
  sweet: {
    label: '甘える',
    desc: '次の冒険は我慢の最大値 ×1.3 で始まる。そのかわり、永続デバフ「誘いに弱い」+7%',
    reply: 'ふふ……いい子♡ 起きても、ちゃんとわたしのこと思い出してね？'
  },
  refuse: {
    label: '拒む',
    desc: 'この子の部位への弱さ −7%（永続デバフが浅くなる）。そのかわり、この子の種族のレベル +2',
    reply: '……そっか。じゃあ次は、もっと強くなって会いに行くね。逃げられないくらいに♡'
  },
  again: {
    label: 'また会いたい',
    desc: '次の冒険は所持金 +150G・気付けの小瓶 ×2。そのかわり、この子に吸われる量 +20%（貢いだのと同じ）',
    reply: 'うれしい……♡ じゃあ、起きてもわたしのこと忘れないでね。次に会ったら、いっぱいもらうから'
  }
};

export const DREAM_INTRO = [
  '……ねえ、起きて？ 夢の中なら、もう少しだけ一緒にいられるよ♡',
  'あんなにたくさんもらっちゃった……♡ お礼に、夢の中まで来てあげたの',
  'まだ体、わたしのこと覚えてるでしょ？ ……ほら、こっち向いて',
  '負けちゃったね。……でも、夢の中なら、もう悔しくないでしょ？',
  'からっぽになっても、まだ会いたかったんだ？ ……ふふ、来ちゃった♡',
  'しー……ここは夢の中。いまだけは、甘えてもだれにもばれないよ'
];

/** 夢の選択を反映する。戻り値は表示用の説明 */
export function applyDream(p, B, raceId, choice) {
  const name = ENEMIES_BY_ID[raceId]?.name ?? raceId;
  const notes = [];
  p.dreamNext = { raceId, choice };
  if (choice === 'sweet') {
    const ev = addWeakness(p, B, 'tempt');
    p.dreamNext.mpMul = B.dream.sweetMpMul;
    notes.push(`誘いに弱い ${ev.before}% → ${ev.after}%`, `次の冒険は我慢の最大値 ×${B.dream.sweetMpMul}`);
  } else if (choice === 'refuse') {
    const attr = charmAttrsOf(raceId).find((a) => WEAKNESSES[a]) ?? 'mouth';
    const cur = weakPct(p, attr);
    easeWeakness(p, attr, B.weakness.step);
    // 次にダンジョンに入ったとき、その子の種族だけ強い（その冒険の間）
    p.dreamEnemyLevels ??= {};
    p.dreamEnemyLevels[raceId] = (p.dreamEnemyLevels[raceId] ?? 0) + B.dream.refuseEnemyLevel;
    notes.push(`${WEAKNESSES[attr].label} ${cur}% → ${weakPct(p, attr)}%`, `${name}の種族レベル +${B.dream.refuseEnemyLevel}`);
  } else if (choice === 'again') {
    p.dreamNext.gold = B.dream.againGold;
    p.consumables ??= {};
    p.consumables.manaVial = (p.consumables.manaVial ?? 0) + B.dream.againVials;
    // その子に貢いだのと同じだけ、吸われやすくなる
    p.tributes ??= {};
    p.tributes[raceId] = (p.tributes[raceId] ?? 0) + B.dream.againTribute;
    notes.push(`所持金 +${B.dream.againGold}G・気付けの小瓶 ×${B.dream.againVials}`, `${name}に吸われる量 +${Math.round(B.dream.againTribute * B.tribute.drainPerGold * 100)}%`);
  }
  return notes;
}

/** 次の冒険の始まりに反映して消す（ui/stageFlow.js の enterStage から。2026-12-23：前は冒険の終わりに反映して、入るときに作り直されて消えていた） */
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
