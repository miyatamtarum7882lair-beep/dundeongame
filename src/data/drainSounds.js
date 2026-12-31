// File: src/data/drainSounds.js
// 吸われる音の設計（2026-12-31。docs/se-master.md「ドレイン：3 つの役」）
//   1 回のドレインは、3 つの役だけで鳴らす。時刻と高さをずらして、重ねない：
//     ① pull 吸い上げ（いまの「ぐにっ」を、そのまま → 丸い吸い上げ。だんだん速く・高く。大きいほど長く太い）
//     ② take その子に届く（80〜400 Hz の「ごくっ」と、満ちる和音。その子のいる方から・近い）
//     ③ lose 主人公が失う（細い音がしぼんで、乾いた粒がこぼれる。大・特大は、低く沈む鐘がひとつ。小さい）
//   大きさは 4 段（0 小・1 中・2 大・3 特大）。いまのレベルに対して、何割の段が下がったかで決める
//     （前は、吸われた経験値の量で決めていて、チート勇者の大きな数では、いつも最大だった）
//   鳴らす順番と間は ui/drainAudio.js、音は core/drainSynth.js、数は balance/audio.js の drain

/** 音の id → 役（道具 tools/se-scene.mjs の色分け・テスト tools/test-drain-sound.mjs でも使う） */
export const DRAIN_ROLE = {
  drainPull: 'pull', drainTake: 'take', drainLose: 'lose', drainLast: 'take', manaPull: 'pull',
  // 絶頂の拍：部位ごとの吸い上げが①、録音（レベルが下がった音）が③
  climaxDrainSuck: 'pull', climaxDrainSmother: 'pull', climaxDrainPound: 'pull', climaxDrainGrind: 'pull', climaxDrainMilk: 'pull', climaxLevelDown: 'lose',
  // こぼれた物を飲まれる・勇者のウェブを吸われる
  spillPick: 'pull', spillGulp: 'take', webFeast: 'take', webWither: 'lose'
};

/** 長さ（秒）。take は「③が始まるまで」。合成（core/drainSynth.js）と、順番（ui/drainAudio.js）の両方が、ここを見る */
export const DRAIN_LEN = {
  pull: [0.32, 0.44, 0.66, 0.92],
  take: [0.3, 0.58, 0.95, 1.2],
  lose: [0.26, 0.46, 0.9, 2.1]
};

/** 吸い付き（いまの「ぐにっ」）が、ひと呼吸だけ先に聞こえる長さ。吸い上げは、そのうしろから */
export const PULL_LATCH = 0.1;

/** 続けて吸われたときの、①の長さ（吸い付きも入れて）：深いほど（n：0〜3）長い */
export const pullLen = (s, n = 0) => DRAIN_LEN.pull[s] * (1 + 0.1 * Math.min(3, n));

/**
 * 吸われた大きさの段（0〜3）
 * @param {number} lost 下がったレベル @param {number} before 下がる前のレベル @param {{ tierAt: number[], oneLevelMax: number }} D balance.audio.drain
 */
export function drainTier(lost, before, D) {
  if (!(lost > 0)) return 0;
  const share = lost / Math.max(1, before);
  const s = D.tierAt.filter((x) => share >= x).length;
  return lost === 1 ? Math.min(D.oneLevelMax, s) : s;   // 1 段だけなら、レベルが低くても、特大にはしない
}
