// File: src/data/standPoses.js
// 立ち方（2026-12-26）：立っているときの足の置き方と、小さな動きを、性格で決める。全員を同じ立ち方にしない。
//   prim  きちんと（両脚をそろえる。脚と腰は止まったまま、上半身と頭がゆっくり傾く）
//   one   片脚に体重（腰が、体重を乗せた脚のほうへ寄って戻る）
//   open  足を開く（体重が、左右の脚へゆっくり移る）
//   toe   片足のつま先を立てる（落ち着きがない。小さく速く揺れる）
//   sleepy 眠そう（頭がゆっくり傾いて、はっと戻る）
// 背の高さは変えない（上下に動かさない。docs/sprite-motion-plan.md）。足の置き方の絵（stand_side・stand_up）は tools/sprite-stand.mjs が、いまの絵から作る。
//   ここに無い子は、前のまま（まばたきと髪の揺れだけ）

/** 動き。画素は、シートの画素（身長 180 くらいの絵で）。head 頭が左右へ動く幅・hip 腰が動く幅・per 1 往復の秒 */
export const STAND_KINDS = {
  prim: { head: 3.5, hip: 0, per: 6 },
  one: { head: 0, hip: 3, per: 4.4 },
  open: { head: 1.5, hip: 3, per: 5 },
  toe: { head: 3, hip: 1.5, per: 2.8 },
  sleepy: { head: 6, hip: 0, per: 6.5, nod: true }
};

/** 子ごとの立ち方。tempo：速さの倍率（大きいほど速い） */
export const STAND_OF = {
  // ステージ 1（2026-12-26、利用者が案を見て決めた）
  thiefChan: { kind: 'open', tempo: 1.1 },
  bustSuccubus: { kind: 'open', tempo: 0.85 },
  fallenDancer: { kind: 'toe', tempo: 0.8 },
  fallenSister: { kind: 'prim', tempo: 0.8 },
  jitoMaid: { kind: 'prim', tempo: 1 },
  kissDevil: { kind: 'toe', tempo: 1.1 },
  peachGal: { kind: 'one', tempo: 1.15 },
  pinkBreathImp: { kind: 'sleepy', tempo: 1 },
  plumpGal: { kind: 'one', tempo: 0.9 },
  sweetOnee: { kind: 'prim', tempo: 0.75 }
};
