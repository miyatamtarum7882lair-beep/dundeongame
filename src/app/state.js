// File: src/app/state.js
// 画面をまたいで変わる値（2026-12-27。src/main.js から切り出し）。1 つのファイルの中だけで変わる値は、そのファイルに置く
export const app = {
  lastStruggleAt: -Infinity,
  releaseGuardEnd: -Infinity,   // 捨てるのは、ここまで（2026-12-25：前は、続けて押しているかぎり捨てつづけて、逃げようとしたクリックまで消えていた）
  skillGuardUntil: -Infinity,   // おかわりの誘いに答えた直後：スキルのキーを捨てる（1・2 の連打）
  releaseGuardUntil: -Infinity,   // 拘束から抜けた直後：脱出の連打を、移動にしない（balance.bound.releaseGuard）
  // 敵を調べる（右ボタンの長押し・中クリック・Shift＋右クリック・V キー）。開いている間はゲームの時間を止める
  inspectOpen: false,
  runEndTitle: null,   // 冒険の終わり方（スキルウェブの全体図の見出し。showWebRecapIfAny）
  boundPortraitLoading: false,
  titleActive: false,
  closeTitle: () => {},   // タイトル画面を閉じる（showTitleScreen が差し替える）
  gameMenu: null,
  // 危険度（2026-11-29。battle/combatThreat.js）：なめらかにして、鼓動・ふち・BGM・画面の外の気配へ
  threatLevel: 0,
  surroundK: 0,   // 包囲（2026-11-30。combatTactics.js）：画面が狭く暗くなる度合い（なめらかに）
  choiceWait: null,   // { info, t }
  gaugeMouth: null,   // 管の口（画面の座標。毎フレーム、描くところで決める）
  hudClusterRight: 0,   // 左下の、レベル・濃さ・ウェブの右はし（画面の座標。ログはこの右から）
  feedPanelAt: null,   // ぴゅっぴゅの行き先の、相手のウェブを出す所（勇者のウェブの右。2026-12-15）
  feedLead: null,   // ぴゅっぴゅをかける相手（濃さが使われた瞬間の、正面 → 後ろ → 横・シーンの主役）
  spurtSid: null,   // ノードを抜き取った子（そのぴゅっは、この子のウェブへ。2026-12-15）
  spurtBloom: 0,   // そのぴゅっで、その子のウェブに咲かせるノードの数
  // 重ね責め：紋章を出し、同じ部位のパルスで光らせる
  sameAttrEmblem: null,
  // 複数方向からの拘束の陣形：音のこもりと、画面の縁・表示
  bindFormation: null,
  // 足音。主人公は左右の足で少し高さを変え、敵は近くて見えているときだけヒールの音を鳴らす
  stepAlt: false,
  // ---- 仲間（2026-12-03。ui/companionView.js・battle/combatCompanion.js）：僧侶ちゃん・魔法使いちゃん ----
  pendingConsole: false,
  holdCue: null,   // 長押しの輪（2026-12-09）：{ x, y, k }。k が 1 になると時間が止まる
  inspectCue: null,   // 右の長押しで調べるときの輪（2026-12-09）：{ x, y, k, color }
  rubGaze: null,   // こすり合わせに見とれている { pair, k, sec }
};
