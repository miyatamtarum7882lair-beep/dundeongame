// File: src/battle/combatSignature.js
// Combat のメソッド群：女の子それぞれの「看板の攻め」の共通のしくみ。数値は balance.js の signature、種族の性質は data/signatures.js
//   技の setup（combatGimmick.applySetup から）
//     strike  … A 新しい予告。床に刻み、delay ターン後（主人公の番の終わり）に弾ける。そのマスにいなければ外れ
//                pattern：timed（3・2・1）/ predict（動く先を読む）/ safe（ハートの穴だけ安全）/ ripple（波紋が広がる）/
//                         rhythm（市松が交互に光る）/ bounce（壁で跳ね返る直線）/ feint（うその予告。本命にはしっぽの印）/
//                         landing（跳び上がって、2 ターン後に降ってくる）/ area（範囲の形 area をそのまま）
//     terrain … B 地形を変える。slick（ぬるぬる床）/ scent（漂う香り）/ sofa（座りこむ家具）/ light（寄ってくるスポットライト）/
//                stage（その子の舞台）/ fence（ハートの柵 = 主人公だけ通れない。叩いて壊せる）
//     push    … 押し出し（pull: true で引き寄せ）。壁に押しつけられると、壁ドン
//     dark    … 部屋を暗くする。遠くの子の予告が見えない
//     declare … C 絶頂の宣言。その子の技が count 回当たると、一気にとどめ。叩く・離れて耐えると抗える
//     present … チャームポイントの見せつけ。turns ターンのあいだ、その子を叩くと、必ずそのチャームポイントに触れてしまう
//   チャームポイント技：strike の pattern: 'charm' は、その子のチャームポイントの形（唇・胸・桃尻・足あと・手）に床が光る
//                       strike / terrain に charm: 部位 を書くと、当たったときに部位ごとの余韻が残る（balance.js の signature.charm）
//   種族の性質（data/signatures.js）：edge（寸止め）/ permit（許しのささやき）/ afterglowChase（余韻への追い打ち）/ sync（合わせ技）
//   スキルツリーが魔性の子：演出が豪華になり、setup.awake の数値に置き換わる
//   2026-12-03 作り直し：予告の技は、女の子ごとに見た目・弾け方・当たったときの効き目が違う（data/strikeStyles.js）。
//     高低差を見る（strikeTerrain）：床を伝う技は 2 段ちがう床・手すりを越えない／流れる技は高い床へ上らない／降る技は高台から広く。
//     段・梯子の上で当たると転げ落ちる。その子より 2 段以上低い所で当たると、見下ろされて強い
import { signatureBaseMethods } from './signature/base.js';
import { signatureStrikeMethods } from './signature/strikes.js';
import { signatureGroundMethods } from './signature/ground.js';
import { signatureCharmMethods } from './signature/charm.js';

export const signatureMethods = {
  ...signatureBaseMethods,   // 決め技の土台：始める・目覚め・強さ・番
  ...signatureStrikeMethods,   // 床に出る狙い（一撃）：場所・重なり・跳ね返り・当たり
  ...signatureGroundMethods,   // 床を変える・押す・暗くする
  ...signatureCharmMethods,   // 見せつけ・贈りもの・宣言
};
