// File: src/data/weaknesses.js
// 永続デバフ「◯◯に弱い」（2026-11 の作り直し。docs/debuffs.md）。すべての女の子で共通。
//   果てる・負けるたびに、その果て方・部位の「弱さ」が balance.weakness.step（%）ずつ増える。上限は無い。
//   弱さの % は、その攻めで吸われる量の倍率になる（14% なら ×1.14）。
//   そのほか、弱さが step 増えるたびに、すべてのドレインが globalPer（%）増える。
//   行商ちゃんの「癖ほどき」などで、浅くできる（battle/weakness.js の easeWeakness）。
//   子によっては、特定の技が当たるたびに弱さを少しずつ足す（スキルウェブ。combat.gainWeakness(id, pct)）。
//
//   kind  attr：その部位の攻め（技・拘束）で吸われる量
//         edge：焦らしの間に濃くなる量 / gaze：見とれ・見せつけの間に吸われる量 / tempt：誘いを受けた・あきらめたときに吸われる量
//         crowd：二人以上に拘束されているときに吸われる量 / afterglow：余韻の間に吸われる量 / finisher：必殺技・最上位技・その子のシーンで吸われる量
export const WEAKNESSES = {
  bust: { kind: 'attr', attr: 'bust', label: '胸に弱い', icon: '胸', color: '#ff6fb5', desc: '胸の攻めで吸われる量' },
  mouth: { kind: 'attr', attr: 'mouth', label: '唇に弱い', icon: '唇', color: '#ff4f9a', desc: '唇の攻め（キス・吐息）で吸われる量' },
  hip: { kind: 'attr', attr: 'hip', label: 'お尻に弱い', icon: '尻', color: '#ff9fc8', desc: 'お尻の攻めで吸われる量' },
  foot: { kind: 'attr', attr: 'foot', label: '足に弱い', icon: '足', color: '#c58bff', desc: '足の攻めで吸われる量' },
  hand: { kind: 'attr', attr: 'hand', label: '手に弱い', icon: '手', color: '#ffb36b', desc: '手の攻めで吸われる量' },
  // 耳拘束（2026-11-28）：吸い付かれたまま長くいると、キスのたびに少しずつ溜まる
  ear: { kind: 'ear', label: '耳が弱い', icon: '耳', color: '#d9a0ff', desc: '耳への攻め（耳拘束のキス・耳元の技）で削られる我慢' },
  edge: { kind: 'edge', label: '焦らしに弱い', icon: '焦', color: '#ffd36b', desc: '焦らしの間に、経験値が濃くなる量' },
  gaze: { kind: 'gaze', label: '見とれ癖', icon: '見', color: '#ff9fd0', desc: '見とれている間・見せつけで吸われる量' },
  tempt: { kind: 'tempt', label: '誘いに弱い', icon: '誘', color: '#ff2d86', desc: '誘いを受け入れた・あきらめたときに吸われる量' },
  crowd: { kind: 'crowd', label: '囲まれると弱い', icon: '囲', color: '#c86bff', desc: '二人以上に拘束されているときに吸われる量' },
  afterglow: { kind: 'afterglow', label: '余韻に弱い', icon: '余', color: '#ff5fa8', desc: '余韻の間に吸われる量' },
  finisher: { kind: 'finisher', label: '必殺技に弱い', icon: '技', color: '#ffd36b', desc: '必殺技・その子のシーンで吸われる量' },
  // 組み合わせ技に弱い（2026-11-28。battle/combatGirlCombo.js）：組み合わせの専用イベントで果てるたびに溜まる
  combo: { kind: 'combo', label: '組み合わせ技に弱い', icon: '組', color: '#ff4fa3', desc: '二人・三人の組み合わせ技（連撃・連携拘束）で吸われる量' },
  // 果て方の弱さ（2026-11-20）：数えられて果てる・罠にかかって果てる
  count: { kind: 'count', label: '数えられると弱い', icon: '数', color: '#9a7bff', desc: '審判のカウントが 2 以下のあいだに吸われる量' },
  trap: { kind: 'trap', label: '罠に弱い', icon: '罠', color: '#ff6f91', desc: '悪い罠を踏んでから 12 ターンのあいだに吸われる量' },
  // おっぱいサキュバス専用（スキルウェブ「おっぱいの刻印」で付く）。「胸に弱い」と重なる
  bustSlave: { kind: 'bustSlave', label: 'おっぱいに逆らえない', icon: '乳', color: '#ff3355', desc: 'だれの胸の攻めでも吸われる量。胸の子を叩くと、% の半分の確率で胸に触れてしまう' },
  // ---- イベントの専用デバフ（2026-11-24）：special。一度付いたら、もう溜まらない（fixedPct で固定）。効果は大きい。欄では、特別な枠に出す。
  //   すべてのドレイン（weakTotal）には数えない
  // お尻シーフのイベント「お尻を追いかけて」の「おしりでハメハメ」で付く
  hipHame: { kind: 'hipHame', label: 'お尻にハメられ癖', icon: '嵌', color: '#ff9933', special: true, fixedPct: 40, from: 'お尻シーフ「お尻を追いかけて」',
    desc: 'だれのお尻の攻めでも吸われる量。壁ぎわ・行き止まりでは、その倍' },
  // セクシーバニーのイベント「ショータイム」で付く：セクシービームだけに、ひどく弱くなる
  showBeam: { kind: 'showBeam', label: 'セクシービームに弱い', icon: '光', color: '#ff3355', special: true, fixedPct: 80, from: 'セクシーバニー「ショータイム」',
    desc: 'セクシービーム（ゼロ距離・拡散・全力・最終公演も）で吸われる量' },
  // あしうら小悪魔のイベント「あしうら按摩屋さん」で付く：経験値をまき散らしやすい体に
  spillHabit: { kind: 'spillHabit', label: 'こぼれ癖', icon: '零', color: '#9966ff', special: true, fixedPct: 100, from: 'あしうら小悪魔「按摩屋さん」',
    desc: '踏みこぼしで、こぼれる経験値が 1 つ多い。スキル・ノードもこぼれやすい（×2）。踏みこぼしの技を受けると、必ずこぼれる', noDrain: true },
  // もみくちゃの狐の即死技「神隠しもみくちゃ」で付く（2026-12-03）：囲まれると、ひどく弱い
  foxHidden: { kind: 'foxHidden', label: '神隠し癖', icon: '狐', color: '#ff5fae', special: true, fixedPct: 60, from: 'もみくちゃの狐「神隠しもみくちゃ」',
    desc: 'となりに女の子が 2 人以上いると、吸われる量（4 人なら、その倍）' },
  // 運ばれた先の刻印（2026-12-04。battle/combatCarryDest.js）：はじめて運ばれた先で刻まれる。そこへ、また連れていかれやすくなり、着いた先は、もっとひどい
  fountainMark: { kind: 'fountainMark', label: '泉の捧げ癖', icon: '泉', color: '#ff7ab8', special: true, fixedPct: 50, from: '捧げの泉', noDrain: true,
    desc: '泉へ運ばれやすい（×1.5）。泉の 2 マス以内にいると、毎ターン経験値が泉へしたたる。泉の絞りが 2 回多い' },
  cauldronMark: { kind: 'cauldronMark', label: '大釜の味を覚えた体', icon: '釜', color: '#9b6bff', special: true, fixedPct: 50, from: '魔女の大釜', noDrain: true,
    desc: '大釜へ運ばれやすい（×1.5）。材料がひとつ多く入れられ、小さくされる時間が倍。大釜が満ちるのが早い（×0.7）' },
  // 誓いの契約が 3 つ重なった（2026-12-12。battle/combatRefTricks.js）：契約した子たちの部位（persistent.pactAttrs）に、ずっと逆らえない
  pactSlave: { kind: 'pactSlave', label: '契約した子の部位に逆らえない', icon: '契', color: '#ff2d86', special: true, fixedPct: 40, from: '誓いの契約（3 つ）',
    desc: '契約した子たちの部位の攻めで、だれに吸われても増える量' },
  altarMark: { kind: 'altarMark', label: '祭壇の寝床癖', icon: '壇', color: '#ff4fa3', special: true, fixedPct: 50, from: '部位の祭壇', noDrain: true,
    desc: '祭壇へ運ばれやすい（×1.5）。祭壇の責めが 2 回多く、祭壇で刻まれる弱さが倍' }
};

export const ATTR_WEAKNESS = { bust: 'bust', mouth: 'mouth', hip: 'hip', foot: 'foot', hand: 'hand' };

// 果て方（data/climaxKinds.js）→ 付く弱さ。拘束で果てた（bind）は、部位の弱さだけ
export const CLIMAX_KIND_WEAKNESS = {
  edgeBreak: 'edge',
  burst: 'edge',
  gaze: 'gaze',
  showTouch: 'gaze',
  selfAccept: 'tempt',
  crowd: 'crowd',
  combo: 'crowd',
  afterglow: 'afterglow',
  skill: 'finisher',
  ultimate: 'finisher',
  declared: 'finisher',
  counted: 'count',
  trapped: 'trap',
  beamed: 'finisher',
  countered: 'tempt',
  cornered: 'crowd',
  cloned: 'finisher'
};
