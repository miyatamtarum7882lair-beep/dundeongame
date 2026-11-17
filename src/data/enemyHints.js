// File: src/data/enemyHints.js
// 敗北後の回想で出す、敵ごとの対抗手段のヒント。
// mdungeon_pack/BALANCE_MATRIX.csv の「対抗手段」と、初期3体の YAML の counterplay から。
export const ENEMY_HINTS = {};

export const GENERAL_HINTS = [
  '囲まれる前に、広い場所から通路へ下がると拘束に加わる敵を減らせる',
  '左右や前後から同時に拘束されると、陣形の効果でドレインが強まる',
  '拘束中の「おねだり」を断ると吸われる量は増えるが、脱出の進みは守れる'
];
