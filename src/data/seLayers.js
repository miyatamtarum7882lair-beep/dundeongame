// File: src/data/seLayers.js
// 演出の強化：大事な音が鳴ったとき、別の音を重ね、画面を揺らし・光らせる（ui/gameAudio.js の combat.on('se')）。
//   layers：[音の ID, 音量, 遅れ（秒）]／shake：画面の揺れ（倍率）／flash：画面の光 [色, 濃さ]
//   主人公から遠く（near マスより先）で鳴った音には、揺れと光は付けない
export const SE_LAYER_NEAR = 8;
export const SE_LAYERS = {
  // 絶頂・レベルが下がる：重く、甘く沈む
  climaxStart: { layers: [['impactBoom', 1, 0], ['heartBurst', 0.9, 0.05], ['girlMock', 0.7, 1.3]], shake: 1.6, flash: ['#ff2d86', 0.28] },   // 2026-12-07：果てたあと、くすくす笑われる
  climaxPulse: { layers: [['heartBurst', 0.6, 0]], shake: 0.6 },
  climaxLevelDown: { layers: [['impactBoom', 0.9, 0], ['sparkleFall', 0.8, 0.1]], shake: 1.2, flash: ['#b85cff', 0.22] },
  levelDown: { layers: [['descendSweep', 0.45, 0]], flash: ['#8a3dff', 0.18] },
  expDrained: { layers: [['sparkleFall', 0.7, 0]] },
  // 拘束・のしかかる・押しつぶす
  // 2026-12-07：捕まった瞬間には、いつも同じ合図「捕まえた♡」（core/girlMotifSynth.girlClaim）。聞いただけで、捕まったと分かるように
  bind: { layers: [['heartBurst', 0.7, 0.02], ['girlClaim', 0.85, 0.1]], shake: 0.8 },
  bindHeavy: { layers: [['impactBoom', 0.7, 0]], shake: 1.0 },
  dokkan: { layers: [['impactBoom', 0.8, 0]], shake: 1.2 },
  wallPress: { layers: [['impactBoom', 0.6, 0]], shake: 0.8 },
  muchiPress: { layers: [['impactBoom', 0.5, 0.03]], shake: 0.7 },
  foxHipAttack: { layers: [['impactBoom', 0.6, 0]], shake: 0.9 },
  footPress: { layers: [['impactBoom', 0.4, 0]], shake: 0.5 },
  // 吸う技：吸い上げのうねり
  bindSuck: { layers: [['suctionSwell', 0.5, 0]] },
  vacuumKiss: { layers: [['suctionSwell', 0.7, 0.05]], shake: 0.4 },
  deepDrainKiss: { layers: [['suctionSwell', 0.8, 0.05]], shake: 0.5, flash: ['#ff4fa3', 0.12] },
  succubusSuck: { layers: [['suctionSwell', 0.9, 0.05]], shake: 0.6, flash: ['#ff4fa3', 0.14] },
  pafuDrain: { layers: [['suctionSwell', 0.6, 0.05]] },
  levelDrainKiss: { layers: [['suctionSwell', 0.8, 0.05], ['sparkleFall', 0.6, 0.3]], flash: ['#b85cff', 0.12] },
  // 大技
  ultimateCharge: { shake: 0.8 },
  skillEvolve: { layers: [['impactBoom', 0.6, 0.5]], flash: ['#8a3dff', 0.16] },
  unite: { layers: [['heartBurst', 0.8, 0], ['girlClaim', 0.9, 0.12]], shake: 0.8, flash: ['#ff7ac0', 0.16] },
  // 2026-12-07：誘いに乗った・自分から負けた → 合図と、くすくす
  temptAccept: { layers: [['girlClaim', 0.7, 0.25]] },
  fallSting: { layers: [['girlMock', 0.65, 0.7]] },
  // 主人公の攻撃が当たった（敵を倒したときの音は、攻撃の音に乗る）
  thud: { shake: 0.35 }
};
