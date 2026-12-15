// File: src/ui/guideCatView.js
// 拠点の案内猫：ゲームの仕組みの Q&A。左の話題を選ぶと、猫が答える（主人公は話さない。話題を選ぶだけ）。
//   数値は balance.js から読むので、調整しても答えがずれない。Esc で閉じる
import { CORRUPTION } from '../data/corruption.js';
import { PINK, el, button } from './uiKit.js';

const pc = (v) => `${Math.round(v * 100)}%`;

/** 話題と答え（B から数値を入れる） */
export function guideTopics(B) {
  const F = B.fall;
  const names = CORRUPTION.names.slice(1).join(' → ');
  return [
    { id: 'base', q: 'ここはどこ？', a: [
      'ここは夢の入り口にゃ。上の扉からステージへ行けるにゃ。',
      '姿見でステータス、本棚で図鑑、回想の水晶で回想部屋、オルゴールで設定。武器の棚で、持っていく武器を選ぶにゃ。',
      '下に並んでる女の子に話しかけると、その子のチャームポイントを調整できるにゃ。'
    ] },
    // 2026-12-09：マウスだけで遊べる操作の説明（攻撃のしかたを知る手段が、隣の敵をクリックしたときの一言しかなかった）
    { id: 'controls', q: '戦い方（マウス）', a: [
      '歩くのは、行きたい場所をクリックにゃ。自分をクリックすると、その場で 1 ターン待つにゃ（階段の上なら、上り下り）。',
      '攻撃は、攻撃したい方向へ素早くなぞる（フリック）にゃ。押して、さっと動かして、離すだけにゃ。',
      `じっくり狙いたいときは、その場で長押しにゃ。輪が満ちると時間が止まって、当たるマスが見えるにゃ。マウスを向けた方向へ、離すと攻撃するにゃ。`,
      'スキルは、左上の枠をクリックにゃ。時間が止まるから、マウスで向きを選んで、もう一度クリックで発動にゃ。右クリックで取り消せるにゃ。',
      '右クリックは、その方向を向くだけにゃ。敵の上で右ボタンを長押しすると、その子のことを調べられるにゃ。',
      '右下の ▶▶ で早送り、上の「♥ ステータス」（M）でアイテム・能力・永続デバフ・ログ・地図。アイテムは、ステータスで押すか数字キーで、すぐ使えるにゃ。設定の「画面・操作」で、長押しの長さや選択肢の制限時間も変えられるにゃ。'
    ] },
    { id: 'fall', q: '堕ち度', a: [
      `ダンジョンに入るたびに 0 から。絶頂するたびに 1 段深くなるにゃ（${names}）。`,
      `1 段ごとに、吸われる経験値が +${pc(F.drainPerLevel)}、削られる我慢が +${pc(F.mpPerLevel)}。一度に吸われる上限も増えるにゃ。`,
      `絶頂で減る HP も、段が深いほど増えるにゃ（最大HPの ${pc(F.climaxHp[0])}〜${pc(F.climaxHp[CORRUPTION.max])}）。HP が 0 になったら、負けにゃ。`,
      '深く堕ちた冒険ほど、雪辱ポイントは多めにもらえるにゃ。……ほどほどにするにゃ？'
    ] },
    { id: 'hp', q: 'HP と我慢', a: [
      'HP が減るのは、絶頂したときだけにゃ。ふつうに攻められても、減るのは我慢と経験値にゃ。絶頂を重ねて HP が 0 になると、負けにゃ。',
      '我慢は、責められるたびに削られていくにゃ。拘束されたまま我慢が尽きると、焦らされたあとで絶頂させられるにゃ。経験値を吸う技（大技など）は、我慢とは別に、経験値を直接吸ってくるにゃ。',
      '経験値を吸われてレベルが 1 まで下がっても、負けにゃ。'
    ] },
    { id: 'density', q: '経験値の濃さ', a: [
      '誘惑されたり、責められたりするほど、体の中の経験値が「濃く」なるにゃ。濃いほど、絶頂のときにたくさん吸われるにゃ。',
      `階段を降りると、頭が少し冷えて ${pc(B.expDensity.floorKeep)} だけ残るにゃ。`,
      '絶頂の最後には、残った濃さをまとめて吸われる「最後のドレイン」があるにゃ。'
    ] },
    { id: 'bind', q: '拘束されたら', a: [
      'クリックを連打すると、少しずつ抜け出せるにゃ。抜け出すまで、その子に吸われ続けるにゃ。',
      '女の子が増えるほど、抜け出すのに必要な回数が増えるにゃ。',
      'チャームポイントの上をクリックすると……触れてしまうにゃ。気持ちいいけど、損しかしないにゃ。'
    ] },
    { id: 'tempt', q: '誘惑に乗ると', a: [
      '誘惑を受け入れるのは、ぜんぶ損にゃ。そのぶん吸われやすくなるし、負け癖もつきやすいにゃ。',
      '……でも、受け入れた分だけ、その子は覚えていてくれるにゃ。'
    ] },
    { id: 'debuff', q: '永続デバフ', a: [
      '負けたり、同じ子に何度もやられたりすると、体に刻まれて残るのが永続デバフにゃ。冒険が終わっても消えないにゃ。',
      '負け癖：その子に吸われる量が増えて、攻撃が鈍るにゃ。蓄積デバフ：その子の色に染まるゲージが溜まって、段階が進むにゃ。',
      '女の子どうしの連携行動を成功させられても、両耳疼き などが刻まれるにゃ。'
    ] },
    { id: 'duo', q: '連携行動', a: [
      'チャームポイントの組み合わせごとに、二人で段取りを組んでくるにゃ。胸の子が揺らして気を引いて、手の子が後ろから……みたいににゃ。',
      `成功させられると、その組み合わせの永続デバフが 1 段刻まれるにゃ（最大 ${B.duo.maxStage} 段）。同じ連携ほど効くようになるにゃ。`
    ] },
    { id: 'elite', q: 'エリート', a: [
      '名前の上に「エリート」と出ている子は、特別な能力を持っているにゃ。深い階ほど、能力が 2 つ 3 つと増えるにゃ。',
      'メロメロボディ・隠れんぼ・女王蜂……能力は名札に全部出ているから、近づく前によく見るにゃ。',
      '次の階まで追ってくる子は、必ずエリートの能力を持ってくるにゃ。'
    ] },
    { id: 'pursuer', q: '追ってくる子', a: [
      'その階でたくさん吸った子は、階段を降りても追いかけてくることがあるにゃ。',
      '追ってきた子は、エリートの能力を 1 つ身につけているにゃ。'
    ] },
    { id: 'equip', q: '装備', a: [
      '装備は 武器・防具 の 2 枠にゃ。どれも、その冒険のあいだだけにゃ。',
      '武器と防具は、床に落ちている物を拾ったときにだけ持ち替えられるにゃ。拾う画面で、ステータスがどう変わるか見てから決めるにゃ。',
      '防具は、拘束されるたびに責められた部位から溶かされていくにゃ。',
      '宝箱を開けると、レリックを 1 つ選べるにゃ。数に上限は無くて、拠点に戻ると雪辱ポイントに換わるにゃ。'
    ] },
    { id: 'curse', q: '呪いのレリック', a: [
      '宝箱には、ときどき呪いのレリックが混ざっているにゃ。大きな得と、重い代償。選んだら、自分では外せないにゃ。',
      '代償は、選ぶ前から見えているにゃ。いらなければ、選ばなければいいにゃ。'
    ] },
    { id: 'skill', q: '技能', a: [
      `敵を ${B.runSkills.everyKills} 体倒すごとに、その冒険だけの技能を 1 つ選べるにゃ。ステータス画面の「次の技能まで」が目安にゃ。`,
      '押して使うスキルは 4 枠にゃ。武器技 2 つ（固有技と範囲技。はじめから持っていて、使うほど・技能を選ぶほどレベルが上がる）と、汎用スキル 2 つにゃ。'
    ] },
    { id: 'rp', q: '雪辱ポイント', a: [
      '負けたとき・ステージをクリアしたときにもらえるにゃ。冒険で余ったお金も、雪辱ポイントに換わるにゃ。',
      '雪辱の祭壇で、我慢の最大値や耐性などを強化できるにゃ。武器の棚で、新しい武器の開放にも使うにゃ。'
    ] },
    { id: 'merchant', q: '行商ちゃん', a: [
      'ダンジョンのどこかに、行商ちゃんがいることがあるにゃ。道具を買ったり、吸われた力を少し呼び戻してもらえたりするにゃ。',
      '盗まれた道具の買い戻しもしてくれるにゃ。お金は大事にするにゃ。'
    ] },
    { id: 'detour', q: '寄り道', a: [
      '階段を降りるとき、寄り道の部屋を選べることがあるにゃ。宝物の間、静かな回廊、甘い誘惑の部屋……',
      '得をする部屋ほど、どこかに罠があるにゃ。'
    ] },
    { id: 'codex', q: '図鑑と回想', a: [
      '本棚の図鑑には、出会った子のチャームポイントや技、あなたから吸った経験値が書いてあるにゃ。',
      '回想の水晶では、負けた技をもう一度受けたり、好きな子と模擬戦したりできるにゃ。結果は残らないから、安心するにゃ。'
    ] }
  ];
}

/**
 * @param {{ B: object, save: object, onClose: () => void }} o
 */
export function openGuideCatView({ B, onClose }) {
  const topics = guideTopics(B);
  let cur = null;
  const root = el('div', '', {
    position: 'fixed', inset: '0', zIndex: '940', display: 'grid', placeItems: 'center', fontFamily: B.ui.fontFamily, color: '#fff',
    background: 'radial-gradient(ellipse at center, rgba(40, 20, 50, 0.5), rgba(8, 5, 12, 0.8))', backdropFilter: 'blur(3px)'
  });
  const panel = el('div', '', {
    display: 'grid', gridTemplateColumns: '220px 1fr', gap: '16px', padding: '18px 22px', width: 'min(900px, 94vw)', height: 'min(560px, 90vh)', boxSizing: 'border-box',
    borderRadius: '18px', background: 'linear-gradient(160deg, rgba(60,30,70,.96), rgba(20,10,26,.98))', border: '2px solid #ffb9dc', boxShadow: '0 0 26px #ffb9dc55'
  });
  root.append(panel);
  const list = el('div', '', { display: 'flex', flexDirection: 'column', gap: '5px', overflowY: 'auto', paddingRight: '4px' });
  const right = el('div', '', { display: 'flex', flexDirection: 'column', gap: '12px', minWidth: '0' });
  panel.append(list, right);

  const head = el('div', '', { display: 'flex', alignItems: 'center', gap: '12px' });
  const face = el('div', '🐈', { fontSize: '44px', lineHeight: '1' });
  head.append(face, el('div', '案内猫', { fontSize: '22px', fontWeight: 'bold', color: '#ffd6ec' }), el('div', '', { flex: '1' }), button('閉じる（Esc）', () => finish(), { small: true }));
  const bubble = el('div', '', {
    flex: '1', overflowY: 'auto', padding: '16px 18px', borderRadius: '16px', background: 'rgba(255,255,255,.06)', border: '1px solid rgba(255,190,225,.3)',
    fontSize: '16px', lineHeight: '1.8', color: '#fff0f7'
  });
  right.append(head, bubble);

  const btns = new Map();
  for (const t of topics) {
    const b = el('button', t.q, {
      textAlign: 'left', padding: '8px 12px', borderRadius: '10px', cursor: 'pointer', font: 'inherit', fontSize: '14px', fontWeight: 'bold',
      color: '#fff', background: 'rgba(255,255,255,.06)', border: '1px solid rgba(255,190,225,.2)'
    });
    b.type = 'button';
    b.addEventListener('click', () => show(t.id));
    list.append(b);
    btns.set(t.id, b);
  }

  function show(id) {
    cur = id;
    const t = topics.find((x) => x.id === id);
    for (const [k, b] of btns) {
      b.style.background = k === id ? `${PINK}55` : 'rgba(255,255,255,.06)';
      b.style.borderColor = k === id ? PINK : 'rgba(255,190,225,.2)';
    }
    bubble.textContent = '';
    bubble.append(el('div', t.q, { fontSize: '18px', fontWeight: 'bold', color: '#ffb9dc', marginBottom: '8px' }));
    for (const line of t.a) bubble.append(el('p', line, { margin: '0 0 10px' }));
  }

  bubble.append(el('p', 'にゃ。ここの仕組みで分からないことがあったら、左から選ぶにゃ。', { margin: '0' }));

  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    window.removeEventListener('keydown', onKey, true);
    root.remove();
    onClose?.();
  };
  const onKey = (ev) => {
    if (ev.code === 'Escape') { ev.preventDefault(); ev.stopPropagation(); finish(); return; }
    // ↑↓ で話題を選ぶ
    if (ev.code === 'ArrowDown' || ev.code === 'ArrowUp') {
      ev.preventDefault();
      ev.stopPropagation();
      const i = topics.findIndex((x) => x.id === cur);
      const n = ev.code === 'ArrowDown' ? i + 1 : i - 1;
      show(topics[(n + topics.length) % topics.length].id);
    }
  };
  root.addEventListener('pointerdown', (ev) => { if (ev.target === root) finish(); });
  window.addEventListener('keydown', onKey, true);
  document.body.append(root);
  return { root, close: finish };
}
