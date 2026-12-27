// File: src/ui/companionView.js
// 拠点の仲間（2026-12-03。data/companions.js）：話しかけた画面と、ステージに入る前の確認。
//   僧侶ちゃん：デバフの解除（冒険から戻るたびに 1 つ）・レベルの回復・同行のお願い
//   魔法使いちゃん：Q&A（ゲームの仕組み）・同行のお願い
//   2026-12-04：話しかけた画面を作り直し（立ち絵・選べることの札・台詞の窓。台詞は左から右へ文字送り）
//   ふたりとも、サキュバスの夢についていくのは気が進まない。……でも、勇者のお願いなら、承諾する（主人公は話さない。選ぶだけ）
import { COMPANIONS, COMPANION_IDS, kegareStage, AFTER_RUN_KEYS, COMPANION_MEMENTOS, FALLEN_OF } from '../data/companions.js';
import { FALLEN_WEBS, FALLEN_WEB_BRANCHES, fallenStageOf } from '../data/fallenWebs.js';
import { CONFESS_LINES, CHAT_TALKS, CHAT_NOTICED } from '../data/dialogue/companionEvents.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { stageLabel } from '../data/stages.js';
const ENEMY_ATTR = (sid) => ENEMIES_BY_ID[sid]?.attr ?? null;
import { getGirlLook, setGirlLook, hairStylesFor } from '../data/girlLooks.js';
import { HAIR_COLOR_PRESETS } from './hairTint.js';
import { WEAKNESSES } from '../data/weaknesses.js';
import { guideTopics } from './guideCatView.js';
import { getSpriteSheet, pickFrame, drawFrame } from './spriteSheet.js';
import { Life } from './spriteLife.js';
import { el, button, closeButton, typewriter, floatAnim, slideIn } from './uiKit.js';
import { MONK_COURSES, previewGain, applyTrain, trainReady } from '../battle/heroTrain.js';
import { gainLine } from './heroTrainView.js';
import { pickSafe } from '../core/util.js';

/** 穢れのゲージ（2026-12-03） */
function kegareBar(v = 0, w = 160) {
  const s = kegareStage(v);
  const wrap = el('div', '', { display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px' });
  const bar = el('div', '', { width: `${w}px`, height: '8px', borderRadius: '4px', background: 'rgba(255,255,255,.12)', overflow: 'hidden' });
  bar.append(el('div', '', { width: `${Math.min(100, v)}%`, height: '100%', background: `linear-gradient(90deg, #ffd6ec, ${s.color})` }));
  wrap.append(el('span', '穢れ', { color: '#d8c8e0' }), bar, el('span', `${s.label}（${Math.round(v)}）`, { color: s.color, fontWeight: 'bold' }));
  return wrap;
}

/** 仲間の顔（ドット絵の待機の 1 コマ）。絵が無ければ、色の丸 */
function faceOf(id, size = 84) {
  const C = COMPANIONS[id];
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  Object.assign(cv.style, { width: `${size}px`, height: `${size}px`, imageRendering: 'pixelated', borderRadius: '14px', background: `${C.ring}22`, border: `2px solid ${C.ring}` });
  const g = cv.getContext('2d');
  g.imageSmoothingEnabled = false;
  const sheet = getSpriteSheet(C.spriteId);
  if (sheet) {
    g.save();
    g.translate(size / 2, size + size * 0.55);
    g.scale(1.5, 1.5);
    drawFrame(g, sheet, pickFrame(sheet, 'idle', 0), 0, 0);
    g.restore();
  } else {
    g.fillStyle = C.color;
    g.beginPath();
    g.arc(size / 2, size / 2, size * 0.32, 0, Math.PI * 2);
    g.fill();
  }
  return cv;
}

/** 魔法使いちゃんの Q&A：案内猫の答えを、魔法使いちゃんの口調に */
export function mageTopics(B) {
  const voice = (t) => t
    .replace(/にゃ？/g, 'わよ？')
    .replace(/……ほどほどにするわよ？/g, '……ほどほどにしなさいよ？')
    .replace(/安心するにゃ。/g, '安心しなさい。')
    .replace(/大事にするにゃ。/g, '大事にしなさいよ。')
    .replace(/見るにゃ。/g, '見ておきなさい。')
    .replace(/決めるにゃ。/g, '決めなさい。')
    .replace(/にゃ。/g, 'わ。')
    .replace(/にゃ/g, 'わ');
  return guideTopics(B).map((t) => ({ ...t, a: t.a.map(voice) }))
    .map((t) => (t.id === 'base' ? { ...t, a: ['ここは夢の入り口。北の夢の門からステージへ行けるわ。この夢から抜け出すには、ステージを攻略していくしかないの。', '門の手前で支度しなさい。姿見でステータス、武器の棚で持っていく武器、補充の箱で道具。迷ったら旅の掲示板を見るの。いまできることが、まとめてあるわ。', '雪辱ポイントは、西の雪辱の祠で使うの。勇者のウェブで強くなって、織り直しの祭壇で弱さを消す。となりの柱で鍛錬もできるわ。オルゴールは勇者のテントの横よ。', '僧侶ちゃんは、弱さを清めたり、吸われたレベルを戻したりしてくれるわ。……わたしたちを連れていくなら、ちゃんと守りなさいよね。', '南西の魔法陣から面影の間へ行けるわ。並んでる女の子に話しかけると、その子のチャームポイントを調整できる。回想の水晶と図鑑の書架も、あっちよ。'] } : t));
}

/** 立ち絵（ドット絵の待機を 4 倍で。ゆっくり上下に浮かぶ）。stop() で止める */
export function figureOf(id, scale = 4, C = COMPANIONS[id]) {   // C：仲間でない子（淫魔のおねえさん。2026-12-09）は、色と spriteId を渡す
  const cv = document.createElement('canvas');
  let fw = 0, fh = 0;
  const fit = (meta) => {   // ワールドの大きさ（細かいシートでも 64×96）。絵を、あとから読めたときも合わせる（2026-12-27）
    const w = (meta?.frameW ?? 64) / (meta?.scale ?? 1), h = (meta?.frameH ?? 96) / (meta?.scale ?? 1);
    if (w === fw && h === fh) return;
    fw = w; fh = h;
    cv.width = fw * scale;
    cv.height = fh * scale;
    Object.assign(cv.style, { width: `${fw * scale}px`, height: `${fh * scale}px` });
    cv.getContext('2d').imageSmoothingEnabled = false;   // 大きさを変えると、戻ってしまう
  };
  fit(getSpriteSheet(C.spriteId)?.meta);
  Object.assign(cv.style, { maxHeight: '46vh', objectFit: 'contain', imageRendering: 'pixelated', filter: `drop-shadow(0 0 18px ${C.ring}88)` });
  const g = cv.getContext('2d');
  let raf = 0;
  const t0 = performance.now();
  const life = new Life();   // まばたきと髪の揺れ（2026-12-25）
  const draw = () => {
    g.clearRect(0, 0, cv.width, cv.height);
    const sheet = getSpriteSheet(C.spriteId);   // 見た目を変えたら、すぐ替わる（2026-12-04）
    if (sheet) fit(sheet.meta);
    if (sheet) {
      g.save();
      g.scale(scale, scale);
      const k = figureOf.kegareOf?.(id) ?? 0;   // 穢れで、待機の絵が乱れる（絵があれば）
      const tag = k >= 80 && sheet.meta.tags.idle_k4 ? 'idle_k4' : k >= 40 && sheet.meta.tags.idle_k2 ? 'idle_k2' : 'idle';
      const t = (performance.now() - t0) / 1000;
      drawFrame(g, sheet, pickFrame(sheet, tag, t), fw / 2, fh, { life: life.at(t) });
      g.restore();
    } else {
      g.fillStyle = C.color;
      g.beginPath();
      g.arc(cv.width / 2, cv.height * 0.4, cv.width * 0.3, 0, Math.PI * 2);
      g.fill();
    }
    raf = requestAnimationFrame(draw);
  };
  draw();
  floatAnim(cv, 3.2);
  return { node: cv, stop: () => cancelAnimationFrame(raf) };
}

/** 選べることの札（アイコン・名前・説明） */
export function choiceCard(icon, title, desc, onClick, { color = '#ffb9dc', disabled = false, primary = false, delay = 0 } = {}) {
  const b = el('button', '', {
    display: 'grid', gridTemplateColumns: '40px 1fr', alignItems: 'center', gap: '12px', width: '100%', textAlign: 'left',
    padding: '10px 14px', borderRadius: '14px', font: 'inherit', color: '#fff', cursor: disabled ? 'default' : 'pointer', opacity: disabled ? '0.5' : '1',
    background: primary ? `linear-gradient(100deg, ${color}44, rgba(40,16,48,.9) 70%)` : 'linear-gradient(100deg, rgba(255,255,255,.08), rgba(40,16,48,.85) 70%)',
    border: `1px solid ${primary ? color : `${color}66`}`, boxShadow: primary ? `0 0 16px ${color}44` : 'none', transition: 'transform .12s ease, box-shadow .12s ease'
  });
  b.type = 'button';
  b.disabled = disabled;
  b.append(el('div', icon, { width: '40px', height: '40px', borderRadius: '12px', display: 'grid', placeItems: 'center', fontSize: '20px', color, background: 'rgba(0,0,0,.35)', border: `1px solid ${color}55` }));
  const txt = el('div', '', { display: 'flex', flexDirection: 'column', gap: '2px', minWidth: '0' });
  txt.append(el('div', title, { fontSize: '15px', fontWeight: 'bold', color: disabled ? '#bba' : '#fff6fb' }));
  if (desc) txt.append(el('div', desc, { fontSize: '12px', color: '#d8c8e0', lineHeight: '1.4', whiteSpace: 'pre-line' }));
  b.append(txt);
  if (!disabled) {
    b.addEventListener('pointerenter', () => { b.style.transform = 'translateX(4px)'; b.style.boxShadow = `0 0 18px ${color}55`; });
    b.addEventListener('pointerleave', () => { b.style.transform = 'none'; b.style.boxShadow = primary ? `0 0 16px ${color}44` : 'none'; });
    b.addEventListener('click', onClick);
  }
  slideIn(b, delay);
  return b;
}

/**
 * 話しかけた画面（2026-12-04：作り直し。左に立ち絵・右に選べること・下に台詞の窓。台詞は左から右へ文字送り）
 * @param {{ B, save, id, playSE?, purify?: (weakId) => object, levelBack?: () => object, levelInfo?: () => { drained:number, before:number, after:number }, onChange?, onClose? }} o
 */
export function openCompanionTalk({ B, save, id, playSE = () => {}, purify = null, cleanse = null, levelBack = null, levelInfo = null, confess = null, onChange = null, onClose = null }) {
  const C = COMPANIONS[id];
  const p = save.persistent;
  p.companions ??= {};
  p.companions[id] ??= { join: false, lost: false };
  const st = p.companions[id];
  const root = el('div', '', {
    position: 'fixed', inset: '0', zIndex: '940', fontFamily: B.ui.fontFamily, color: '#fff', overflow: 'hidden',
    background: `radial-gradient(ellipse at 24% 45%, ${C.ring}2e, transparent 55%), radial-gradient(ellipse at center, rgba(40, 20, 50, 0.86), rgba(8, 5, 12, 0.96))`, backdropFilter: 'blur(6px)'
  });
  // 上：閉じる
  const close = closeButton(() => finish());
  Object.assign(close.style, { position: 'absolute', top: '18px', right: '22px' });
  // 左：立ち絵と名札
  const left = el('div', '', { position: 'absolute', left: '4vw', top: '4vh', bottom: '30vh', width: '34vw', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', gap: '10px' });
  const fig = figureOf(id);
  const plate = el('div', '', { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px', padding: '10px 18px', borderRadius: '14px', background: 'rgba(20,8,26,.78)', border: `1px solid ${C.ring}88`, boxShadow: `0 0 18px ${C.ring}33` });
  const badge = el('div', '', { fontSize: '12px', fontWeight: 'bold', padding: '3px 10px', borderRadius: '999px' });
  plate.append(el('div', C.role, { fontSize: '12px', color: '#d8c8e0', textAlign: 'center', maxWidth: '30vw' }), kegareBar(st.kegare ?? 0, 140), badge);
  left.append(fig.node, plate);
  // 右：選べること
  const right = el('div', '', { position: 'absolute', right: '4vw', top: '9vh', bottom: '31vh', width: 'min(520px, 52vw)', display: 'flex', flexDirection: 'column', gap: '10px', overflowY: 'auto', paddingRight: '4px', scrollbarColor: `${C.ring}88 transparent`, scrollbarWidth: 'thin' });
  const menuHead = el('div', '', { fontSize: '14px', fontWeight: 'bold', color: C.ring, letterSpacing: '.1em' });
  const acts = el('div', '', { display: 'flex', flexDirection: 'column', gap: '8px' });
  const sub = el('div', '', { display: 'flex', flexDirection: 'column', gap: '8px' });
  right.append(menuHead, acts, sub);
  // 下：台詞の窓（名札つき）。クリックで文字送りを飛ばす
  const win = el('div', '', {
    position: 'absolute', left: '4vw', right: '4vw', bottom: '4vh', minHeight: '20vh', boxSizing: 'border-box', padding: '28px 34px 22px', borderRadius: '20px', cursor: 'pointer',
    background: 'linear-gradient(180deg, rgba(38,14,46,.94), rgba(16,6,22,.97))', border: `2px solid ${C.ring}aa`, boxShadow: `0 0 30px ${C.ring}33, inset 0 0 40px rgba(255,120,190,.06)`
  });
  const tag = el('div', C.name, {
    position: 'absolute', left: '26px', top: '-18px', padding: '5px 18px', borderRadius: '12px', fontSize: '18px', fontWeight: 'bold', color: '#2a0d24',
    background: `linear-gradient(180deg, ${C.glow ?? '#fff'}, ${C.ring})`, boxShadow: `0 0 14px ${C.ring}88`
  });
  const text = el('div', '', { fontSize: '19px', lineHeight: '1.85', color: '#fff6fb', minHeight: '3.4em', maxHeight: '19vh', overflowY: 'auto', scrollbarColor: `${C.ring}88 transparent`, scrollbarWidth: 'thin' });
  const note = el('div', '', { fontSize: '13px', color: '#ffd6ec', marginTop: '6px', minHeight: '1.2em' });
  const more = floatAnim(el('div', '♡', { position: 'absolute', right: '26px', bottom: '14px', fontSize: '18px', color: C.ring, opacity: '0', transition: 'opacity .3s' }), 1.6);
  win.append(tag, text, note, more);
  root.append(left, right, win, close);

  let tw = null;
  const speak = (line, extra = '') => {
    more.style.opacity = '0';
    note.textContent = '';
    tw?.skip();
    tw = typewriter(text, `「${line ?? ''}」`, { onDone: () => { more.style.opacity = '1'; if (extra) note.textContent = extra; } });
  };
  const say = (key, extra = '') => speak(pickSafe(C.lines[key]), extra);
  win.addEventListener('click', () => tw?.skip());

  function render() {
    acts.textContent = '';
    sub.textContent = '';
    menuHead.textContent = '― どうする？';
    badge.textContent = st.join ? '♥ 次の冒険に同行する' : '次の冒険には、ついてこない';
    Object.assign(badge.style, st.join ? { color: '#2a0d24', background: C.ring } : { color: '#d8c8e0', background: 'rgba(255,255,255,.08)' });
    let d = 0;
    const add = (...a) => { acts.append(choiceCard(...a.slice(0, 4), { ...(a[4] ?? {}), delay: (d += 0.05) })); };
    if (id === 'priest') {
      const tired = st.purifyReady === false;
      add('✚', 'デバフ・穢れを清めてもらう', tired ? 'お祈りの力が戻っていない（冒険から戻ると、またお願いできる）' : '「◯◯に弱い」か、仲間の穢れを、ひとつ消してもらう', () => showPurify(), { color: '#ffd36b', disabled: !purify });
      const li = levelInfo?.();
      const cr = st.confessReady !== false;
      add('✟', '告解する', cr ? 'この冒険で受けた負けを、僧侶ちゃんが読み上げる（勇者さまは、うなずくだけ）。いちばん強い弱さが薄れ、僧侶ちゃんが代わりに背負う' : '冒険から戻ると、また告解できる', () => showConfess(), { color: '#c9a6ff', disabled: !cr });
      add('↺', 'レベルを戻してもらう', li?.can ? `Lv${li.before.toLocaleString()} → Lv${li.after.toLocaleString()}` : 'いまは、吸われたレベルは無い', () => doLevel(), { color: '#9fe3ff', disabled: !levelBack });
    }
    if (id === 'mage') add('？', 'この夢のことを聞く', 'ゲームの仕組みを、魔法使いちゃんが教えてくれる（Q&A）', () => showQA(), { color: '#b9a2ff' });
    if (id === 'monk') {   // 稽古（2026-12-12）：1 周に 1 回。型を選ぶと、いくつもの値がいっしょに上がる（battle/heroTrain.js）
      const ready = trainReady(p);
      add('✊', '稽古をつけてもらう', ready ? '伸ばす方向（型）を選ぶと、耐性・攻撃力・会心・我慢などが、いくつもいっしょに上がる（1 周に 1 回）' : 'この周回は、もう稽古した（冒険から戻ると、また）', () => showTrain(), { color: '#ff8a2a', primary: ready });
    }
    if (hairStylesFor(id).length) add('✂', '見た目を変える', '髪型・髪の色（夢の奥で堕ちても、同じ見た目のまま）', () => showLooks(), { color: '#ffd6ec' });
    if (st.join) add('⌂', '今回は、待っていてもらう', '次の冒険には連れていかない', () => { st.join = false; playSE('tick'); say('stay'); onChange?.(); render(); }, { color: '#d8c8e0' });
    else add('♥', 'いっしょに来てほしいと頼む', '攻撃には加わらないが、支えてくれる。守りきれないと、さらわれる', () => askJoin(), { color: '#ff6fb8', primary: true });
  }

  function showTrain() {
    sub.textContent = '';
    if (!trainReady(p)) {
      playSE('tick');
      speak(pickSafe(['今日は、もうおしまい！ 鍛えすぎは、からだに毒だよ。……次の冒険から戻ったら、また、ね', 'えへへ、あたしもくたくた……。また今度ね、ゆうしゃくん']), 'この周回は、もう稽古した（冒険から戻ると、また）');
      return;
    }
    playSE('heartPop');
    speak(pickSafe(['よーし、稽古しよ！ 今日は、どこを伸ばしたい？', 'ゆうしゃくん、どの型にする？ あたし、なんでも教えるよ！']));
    acts.textContent = '';
    menuHead.textContent = '― どの型で、稽古する？（1 周に 1 回）';
    let d = 0;
    for (const c of MONK_COURSES) {
      const rows = previewGain(p, B, c.gain);
      sub.append(choiceCard(c.icon, c.name, `${c.desc}\n${rows.length ? rows.map(gainLine).join('・') : 'もう伸びない'}`, () => {
        const got = applyTrain(p, B, c.gain);
        if (!got.length) return;
        playSE('learn');
        speak(pickSafe(c.lines), `鍛えた：${got.map(gainLine).join('・')}`);
        onChange?.();
        render();
      }, { color: c.color, disabled: !rows.length, delay: (d += 0.04) }));
    }
    sub.append(choiceCard('…', 'やっぱり、やめておく', '', () => { sub.textContent = ''; render(); }, { color: '#d8c8e0', delay: (d += 0.04) }));
  }

  function askJoin() {
    playSE('heartPop');
    say('ask');
    acts.textContent = '';
    sub.textContent = '';
    menuHead.textContent = '― それでも、頼む？';
    sub.append(
      choiceCard('♥', 'それでも、お願いする', `${C.name}が同行する（${C.role}）`, () => {
        st.join = true;
        playSE('holyChime');
        say('accept', `${C.name}が、同行してくれることになった（攻撃には加わらない。守りきれないと、さらわれる）`);
        onChange?.();
        render();
      }, { color: '#ff6fb8', primary: true }),
      choiceCard('…', '……やめておく', '', () => { say('stay'); render(); }, { color: '#d8c8e0', delay: 0.05 })
    );
  }

  function showPurify() {
    sub.textContent = '';
    if (st.purifyReady === false) { say('purifyTired'); return; }
    const list = Object.entries(p.weak ?? {}).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).slice(0, 10);
    const kegs = COMPANION_IDS.filter((cid) => !p.companions?.[cid]?.lost && (p.companions?.[cid]?.kegare ?? 0) > 0);
    if (!list.length && !kegs.length) { say('nothing'); return; }
    speak('どの穢れを、清めましょうか……？ いまのわたしでは、ひとつだけです');
    acts.textContent = '';
    menuHead.textContent = '― どれを清めてもらう？（ひとつだけ）';
    let d = 0;
    // 仲間の穢れ（2026-12-03）
    for (const cid of kegs) {
      const v = p.companions[cid].kegare;
      sub.append(choiceCard('✧', `${cid === 'priest' ? '僧侶ちゃん自身' : COMPANIONS[cid].name}の穢れ`, `${kegareStage(v).label}（${Math.round(v)}）`, () => {
        const r = cleanse?.(cid);
        if (!r) return;
        st.purifyReady = false;
        playSE('holyChime');
        say(cid === 'priest' ? 'selfCleansed' : 'cleansed', `穢れ ${Math.round(r.before)} → ${Math.round(r.after)}（冒険から戻ると、またお願いできる）`);
        onChange?.();
        render();
      }, { color: kegareStage(v).color, delay: (d += 0.04) }));
    }
    for (const [wid, v] of list) {
      const label = WEAKNESSES[wid]?.label ?? wid;
      sub.append(choiceCard('♡', label, `いま ${Math.round(v)}%`, () => {
        const r = purify?.(wid);
        if (!r) return;
        st.purifyReady = false;
        playSE('holyChime');
        say('purified', `「${label}」が消えた（冒険から戻ると、またお願いできる）`);
        onChange?.();
        render();
      }, { color: '#ff9fd0', delay: (d += 0.04) }));
    }
    sub.append(choiceCard('←', 'もどる', '', () => { say('greet'); render(); }, { color: '#d8c8e0', delay: (d += 0.04) }));
  }

  // 13 告解（2026-12-05）：この冒険の負けを、僧侶ちゃんが読み上げる。勇者さまは話さず、うなずくだけ。穢れの濃い僧侶ちゃんは、くわしく聞きたがる
  function showConfess() {
    const E = B.companions?.events?.confess ?? {};
    const L = CONFESS_LINES;
    const run = save.currentRun ?? {};
    const girls = Object.entries(run.lossLedger?.girls ?? {}).map(([sid, g]) => ({ sid, ...g })).filter((g) => g.exp > 0 || g.climaxes > 0).sort((a, b) => b.exp - a.exp);
    const accepts = Object.values(run.temptMemory ?? {}).reduce((n, m) => n + (m?.accept ?? 0), 0);
    acts.textContent = '';
    sub.textContent = '';
    menuHead.textContent = '― 告解';
    if (!girls.length && !accepts) { speak(pickSafe(L.none)); sub.append(choiceCard('←', 'もどる', '', () => { say('greet'); render(); }, { color: '#d8c8e0' })); return; }
    const tier = () => ((st.kegare ?? 0) >= 60 ? 'lewd' : (st.kegare ?? 0) >= 30 ? 'mid' : 'pure');
    const fill = (t, g) => t.replaceAll('{girl}', g?.name ?? 'あの子').replaceAll('{n}', String(g?.climaxes ?? 0)).replaceAll('{exp}', Math.round(g?.exp ?? 0).toLocaleString('ja-JP'));
    const steps = [pickSafe(L.intro)];
    for (const g of girls.slice(0, 3)) {
      if (g.climaxes > 0) steps.push(fill(pickSafe(L.climax), g));
      if (g.exp > 0) steps.push(fill(pickSafe(L.exp), g));
    }
    if (accepts > 0) steps.push(pickSafe(L.accept));
    const climaxes = girls.reduce((n, g) => n + (g.climaxes ?? 0), 0);
    let i = 0;
    const next = () => {
      sub.textContent = '';
      if (i < steps.length) {
        const line = steps[i];
        speak(line, i > 0 ? pickSafe(L.react[tier()]) : '');
        i += 1;
        sub.append(choiceCard('…', '……うなずく', i === 1 ? '勇者さまは、何も言わない' : '', () => { playSE('tick'); next(); }, { color: '#c9a6ff', primary: true }));
        return;
      }
      if ((st.kegare ?? 0) >= (E.detailAt ?? 50) && girls[0]) return askDetail();
      absolve();
    };
    const askDetail = () => {
      const g = girls[0];
      speak(fill(L.detailAsk, g));
      sub.append(
        choiceCard('♡', '……うなずく（思い出して、話してしまう）', `僧侶ちゃんの穢れ +${E.detailKegare ?? 5}・${WEAKNESSES[ENEMY_ATTR(g.sid)]?.label ?? 'その子の部位への弱さ'} +${E.detailWeak ?? 2}%`, () => {
          playSE('heartPop');
          st.kegare = Math.min(100, (st.kegare ?? 0) + (E.detailKegare ?? 5));
          const w = ENEMY_ATTR(g.sid);
          if (WEAKNESSES[w]) { p.weak ??= {}; p.weak[w] = Math.round(((p.weak[w] ?? 0) + (E.detailWeak ?? 2)) * 100) / 100; }
          confess?.({ detail: true });
          speak(pickSafe(L.detailYes), `思い出してしまった……（${WEAKNESSES[w]?.label ?? '弱さ'}が深まった）`);
          sub.textContent = '';
          sub.append(choiceCard('…', '……うなずく', '', () => absolve(), { color: '#c9a6ff', primary: true }));
        }, { color: '#ff6fb8' }),
        choiceCard('…', '首を振る', '', () => { speak(pickSafe(L.detailNo)); sub.textContent = ''; sub.append(choiceCard('…', '……うなずく', '', () => absolve(), { color: '#c9a6ff', primary: true })); }, { color: '#d8c8e0', delay: 0.05 })
      );
    };
    const absolve = () => {
      sub.textContent = '';
      const top = Object.entries(p.weak ?? {}).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1])[0];
      let extra = '';
      if (top) {
        const [wid, v] = top;
        const after = Math.round(v * (1 - (E.cut ?? 0.5)) * 100) / 100;
        if (after > 0.01) p.weak[wid] = after; else delete p.weak[wid];
        extra = `「${WEAKNESSES[wid]?.label ?? wid}」${Math.round(v)}% → ${Math.round(after)}%`;
      }
      const add = (E.kegare ?? 6) + climaxes * (E.perClimax ?? 0.5);
      st.kegare = Math.min(100, (st.kegare ?? 0) + add);
      st.confessReady = false;
      confess?.({ absolved: true });
      playSE('holyChime');
      speak(pickSafe(L.absolve), `${extra ? extra + '・' : ''}僧侶ちゃんの穢れ +${Math.round(add)}（勇者さまの罪を、代わりに背負った）`);
      onChange?.();
      sub.append(choiceCard('←', 'もどる', '', () => render(), { color: '#d8c8e0' }));
    };
    next();
  }

  function doLevel() {
    const r = levelBack?.();
    if (!r) return;
    if (r.can) { playSE('learn'); say('leveled', `Lv${r.before.toLocaleString()} → Lv${r.after.toLocaleString()}`); }
    else { playSE('tick'); speak('いまは、吸われた力はありません。……よかった'); }
    onChange?.();
    render();
  }

  function showLooks() {
    acts.textContent = '';
    sub.textContent = '';
    menuHead.textContent = '― 見た目（髪型・髪の色）';
    const look = getGirlLook(p, id);
    let d = 0;
    for (const sty of hairStylesFor(id)) {
      sub.append(choiceCard(look.style === sty.id ? '●' : '○', `髪型：${sty.label}`, look.style === sty.id ? 'いまの髪型' : '', () => { setGirlLook(p, id, { style: sty.id }); playSE('tick'); onChange?.(); showLooks(); }, { color: '#ffd6ec', delay: (d += 0.03), primary: look.style === sty.id }));
    }
    for (const c of HAIR_COLOR_PRESETS.filter((x) => x.hex)) {
      sub.append(choiceCard('■', `髪の色：${c.label}`, look.hairColor === c.hex ? 'いまの色' : '', () => { setGirlLook(p, id, { hairColor: c.hex }); playSE('tick'); onChange?.(); showLooks(); }, { color: c.hex, delay: (d += 0.02), primary: look.hairColor === c.hex }));
    }
    sub.append(choiceCard('↺', '髪の色：はじめの色', '', () => { setGirlLook(p, id, { hairColor: null }); if (p.girlLooks?.[id]) p.girlLooks[id].hairColor = null; playSE('tick'); onChange?.(); showLooks(); }, { color: '#d8c8e0', delay: (d += 0.02) }));
    sub.append(choiceCard('←', 'もどる', '', () => { say('greet'); render(); }, { color: '#d8c8e0', delay: (d += 0.03) }));
  }

  function showQA() {
    const topics = mageTopics(B);
    say('qaIntro');
    acts.textContent = '';
    sub.textContent = '';
    menuHead.textContent = '― なにを聞く？';
    let d = 0;
    for (const t of topics) {
      sub.append(choiceCard('？', t.q, '', () => {
        playSE('tick');
        // 答えは、台詞の窓に。長いものは、つなげて
        speak(t.a.join('\n'));
      }, { color: '#b9a2ff', delay: (d += 0.03) }));
    }
    sub.append(choiceCard('←', 'もどる', '', () => { say('greet'); render(); }, { color: '#d8c8e0', delay: (d += 0.03) }));
  }

  // 帰ってからの会話（2026-12-04）：その冒険で見たこと・されたことを、はじめに 1 回だけ
  const memo = st.memo;
  if (memo) {
    const key = AFTER_RUN_KEYS.find(([k]) => (memo[k] ?? 0) > 0)?.[1] ?? 'afterCalm';
    say(key);
    st.memo = null;
    onChange?.();
  } else say('greet');
  render();
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    fig.stop();
    tw?.skip();
    window.removeEventListener('keydown', onKey, true);
    root.remove();
    onClose?.();
  };
  const onKey = (ev) => {
    if (ev.code === 'Escape') { ev.preventDefault(); ev.stopPropagation(); finish(); }
    else if (ev.code === 'Enter' || ev.code === 'Space') { if (tw?.skip()) { ev.preventDefault(); ev.stopPropagation(); } }
  };
  window.addEventListener('keydown', onKey, true);
  document.body.append(root);
  return { root, close: finish };
}

/**
 * ステージに入る前の確認：連れていく仲間（いる子だけ）。ここでも切り替えられる
 * @param {{ B, save, stage: { no, name, color }, onGo: () => void, onCancel?: () => void, onChange?, playSE? }} o
 */
export function openStageConfirm({ B, save, stage, onGo, onCancel = null, onChange = null, playSE = () => {} }) {
  const p = save.persistent;
  p.companions ??= {};
  const ids = COMPANION_IDS.filter((id) => !p.companions[id]?.lost);
  const root = el('div', '', {
    position: 'fixed', inset: '0', zIndex: '945', display: 'grid', placeItems: 'center', fontFamily: B.ui.fontFamily, color: '#fff',
    background: 'radial-gradient(ellipse at center, rgba(40, 20, 50, 0.5), rgba(8, 5, 12, 0.82))', backdropFilter: 'blur(3px)'
  });
  const panel = el('div', '', {
    display: 'flex', flexDirection: 'column', gap: '14px', padding: '20px 24px', width: 'min(640px, 94vw)', boxSizing: 'border-box',
    borderRadius: '18px', background: 'linear-gradient(160deg, rgba(60,30,70,.96), rgba(20,10,26,.98))', border: `2px solid ${stage.color ?? '#ffb9dc'}`, boxShadow: '0 0 26px #ffb9dc44'
  });
  root.append(panel);
  panel.append(el('div', `${stageLabel(stage)}「${stage.name ?? ''}」へ`, { fontSize: '22px', fontWeight: 'bold', color: stage.color ?? '#ffd6ec' }));
  panel.append(el('div', '連れていく仲間（攻撃には加わらない。守りきれないと、さらわれる。次の階で助けられなければ、もう戻らない）', { fontSize: '13px', color: '#d8c8e0' }));
  const rows = el('div', '', { display: 'flex', flexDirection: 'column', gap: '8px' });
  panel.append(rows);
  const line = el('div', '', { fontSize: '15px', minHeight: '24px', color: '#fff6fb' });
  function render() {
    rows.textContent = '';
    for (const id of ids) {
      const C = COMPANIONS[id];
      const st = (p.companions[id] ??= { join: false, lost: false });
      const r = el('div', '', { display: 'flex', alignItems: 'center', gap: '12px', padding: '8px 10px', borderRadius: '12px', background: st.join ? `${C.ring}22` : 'rgba(255,255,255,.04)', border: `1px solid ${st.join ? C.ring : 'rgba(255,255,255,.12)'}` });
      const info = el('div', '', { flex: '1', display: 'flex', flexDirection: 'column', gap: '4px' });
      info.append(el('div', `${C.name}\n${C.role}`, { whiteSpace: 'pre-wrap', fontSize: '14px', color: C.color }), kegareBar(st.kegare ?? 0, 120));
      r.append(faceOf(id, 56), info,
        button(st.join ? '同行する ✓' : '待っている', () => {
          st.join = !st.join;
          line.textContent = `${C.name}「${pickSafe(C.lines[st.join ? 'accept' : 'stay'])}」`;
          playSE(st.join ? 'holyChime' : 'tick');
          onChange?.();
          render();
        }, { small: true, primary: st.join }));
      rows.append(r);
    }
  }
  render();
  const going = ids.filter((id) => p.companions[id]?.join);
  line.textContent = going.length ? `${COMPANIONS[going[0]].name}「${pickSafe(COMPANIONS[going[0]].lines.confirmGo)}」` : 'だれも連れていかない（ひとりで行く）';
  panel.append(line);
  const btns = el('div', '', { display: 'flex', gap: '10px', justifyContent: 'flex-end' });
  btns.append(button('やめる（Esc）', () => finish(false)), button('このまま出発（Enter）', () => finish(true), { primary: true }));
  panel.append(btns);
  let done = false;
  const finish = (go) => {
    if (done) return;
    done = true;
    window.removeEventListener('keydown', onKey, true);
    root.remove();
    if (go) onGo?.();
    else onCancel?.();
  };
  const onKey = (ev) => {
    if (ev.code === 'Escape') { ev.preventDefault(); ev.stopPropagation(); finish(false); }
    else if (ev.code === 'Enter' || ev.code === 'NumpadEnter') { ev.preventDefault(); ev.stopPropagation(); finish(true); }
  };
  window.addEventListener('keydown', onKey, true);
  document.body.append(root);
  return { root, close: () => finish(false) };
}

/**
 * 拠点の空いた場所（2026-12-04）：さらわれて戻らなかった子の、残していった物。調べると、最後のことば
 * @param {{ B, save, id, playSE?, onClose? }} o
 */
export function openMementoView({ B, save, id, playSE = () => {}, onClose = null }) {
  const C = COMPANIONS[id];
  const M = COMPANION_MEMENTOS[id];
  const st = save.persistent.companions?.[id] ?? {};
  const root = el('div', '', {
    position: 'fixed', inset: '0', zIndex: '940', display: 'grid', placeItems: 'center', fontFamily: B.ui.fontFamily, color: '#fff', cursor: 'pointer',
    background: `radial-gradient(ellipse at center, ${C.ring}22, rgba(8, 5, 12, 0.94) 70%)`, backdropFilter: 'blur(5px)'
  });
  const panel = el('div', '', { display: 'flex', flexDirection: 'column', gap: '12px', alignItems: 'center', width: 'min(820px, 94vw)', maxHeight: '94vh', overflowY: 'auto', padding: '22px 28px', borderRadius: '20px',
    background: 'linear-gradient(180deg, rgba(38,14,46,.94), rgba(16,6,22,.97))', border: `2px solid ${C.ring}66`, boxShadow: `0 0 30px ${C.ring}22` });
  const face = faceOf(id, 96);
  face.style.filter = 'grayscale(0.85) brightness(0.8)';
  face.style.opacity = '0.75';
  const text = el('div', '', { fontSize: '19px', lineHeight: '1.9', color: '#fff6fb', minHeight: '3.6em', textAlign: 'center' });
  panel.append(
    el('div', M?.name ?? C.name, { fontSize: '20px', fontWeight: 'bold', color: C.ring, letterSpacing: '.08em' }),
    face,
    el('div', M?.desc ?? '', { fontSize: '14px', color: '#d8c8e0', textAlign: 'center' }),
    el('div', `――${C.name}の、最後のことば`, { fontSize: '13px', color: '#c9a6ff', marginTop: '6px' }),
    text,
    el('div', st.lostBy ? `${st.lostBy}に、夢の奥へ連れ去られた。……いまは、あちら側にいる` : '夢の奥へ連れ去られた。……いまは、あちら側にいる', { fontSize: '13px', color: '#ff9fd0' }),
    el('div', (st.fallenMet ?? 0) > 0 ? `夢の中で、${st.fallenMet} 回、会った。${(st.fallenBeaten ?? 0) > 0 ? `${st.fallenBeaten} 回、退けた。` : ''}` : '夢の中で、また会うことになるかもしれない', { fontSize: '12px', color: '#9a8aa0' }),
    fallenWebPanel(B, st, FALLEN_OF[id], C),
    el('div', 'クリック・Esc で閉じる', { fontSize: '12px', color: '#9a8aa0', marginTop: '4px' })
  );
  root.append(panel);
  playSE('fallSting');
  const tw = typewriter(text, `「${st.lastWords ?? '……'}」`, {});
  let done = false;
  const finish = () => {
    if (done) return;
    if (tw?.skip()) return;
    done = true;
    window.removeEventListener('keydown', onKey, true);
    root.remove();
    onClose?.();
  };
  const onKey = (ev) => { if (['Escape', 'Enter', 'Space', 'KeyE'].includes(ev.code)) { ev.preventDefault(); ev.stopPropagation(); finish(); } };
  root.addEventListener('click', finish);
  window.addEventListener('keydown', onKey, true);
  document.body.append(root);
  return { root, close: () => { done = true; window.removeEventListener('keydown', onKey, true); root.remove(); onClose?.(); } };
}

/**
 * 10 仲間どうしの会話（2026-12-05）：話しかけようとしたら、ふたりがひそひそ話していた。立ち聞きしてしまう
 *   話し手（穢れの濃い子）が、聞き手に、女の子の話をする。最後に気づかれる。穢れが、うつる
 * @param {{ B, save, speaker:string, listener:string, playSE?, onClose? }} o
 */
export function openCompanionChat({ B, save, speaker, listener, playSE = () => {}, onClose = null }) {
  const E = B.companions?.events?.chat ?? {};
  const p = save.persistent;
  const S = COMPANIONS[speaker];
  const Lc = COMPANIONS[listener];
  const ls = p.companions?.[listener] ?? {};
  const ks = p.companions?.[speaker]?.kegare ?? 0;
  const girl = Object.values(save.currentRun?.lossLedger?.girls ?? {}).sort((x, y) => (y.exp ?? 0) - (x.exp ?? 0))[0]?.name ?? 'あの子';
  const fill = (t) => t.replaceAll('{girl}', girl).replaceAll('{s}', S.name).replaceAll('{l}', Lc.name);
  const talk = pickSafe(CHAT_TALKS[speaker] ?? []) ?? [];
  const lines = [...talk.map(([w, t]) => ({ who: w === 's' ? speaker : listener, text: fill(t) })), { who: listener, text: pickSafe(CHAT_NOTICED[listener]), noticed: true }, { who: speaker, text: pickSafe(CHAT_NOTICED[speaker]), noticed: true }];
  const root = el('div', '', {
    position: 'fixed', inset: '0', zIndex: '940', fontFamily: B.ui.fontFamily, color: '#fff', cursor: 'pointer',
    background: `radial-gradient(ellipse at 30% 40%, ${S.ring}22, transparent 50%), radial-gradient(ellipse at 70% 40%, ${Lc.ring}22, transparent 50%), rgba(8,5,12,.9)`, backdropFilter: 'blur(5px)'
  });
  const head = el('div', '……ふたりが、ひそひそ話している（立ち聞きしてしまった）', { position: 'absolute', top: '5vh', left: '0', right: '0', textAlign: 'center', fontSize: '15px', color: '#c9a6ff' });
  const faces = el('div', '', { position: 'absolute', top: '12vh', left: '0', right: '0', display: 'flex', justifyContent: 'center', gap: '18vw' });
  const fS = figureOf(speaker);
  const fL = figureOf(listener);
  faces.append(fS.node, fL.node);
  const win = el('div', '', { position: 'absolute', left: '6vw', right: '6vw', bottom: '5vh', minHeight: '18vh', padding: '26px 32px 20px', borderRadius: '20px', boxSizing: 'border-box',
    background: 'linear-gradient(180deg, rgba(38,14,46,.94), rgba(16,6,22,.97))', border: '2px solid #c9a6ff88' });
  const tag = el('div', '', { position: 'absolute', left: '26px', top: '-18px', padding: '5px 18px', borderRadius: '12px', fontSize: '18px', fontWeight: 'bold', color: '#2a0d24' });
  const text = el('div', '', { fontSize: '19px', lineHeight: '1.85', color: '#fff6fb', minHeight: '3.4em' });
  const note = el('div', '', { fontSize: '13px', color: '#ffd6ec', marginTop: '6px', minHeight: '1.2em' });
  win.append(tag, text, note);
  root.append(head, faces, win);
  document.body.append(root);
  playSE('heartPop');
  let i = 0;
  let tw = null;
  let done = false;
  let applied = null;
  const show = () => {
    const ln = lines[i];
    const C = COMPANIONS[ln.who];
    tag.textContent = C.name;
    tag.style.background = `linear-gradient(180deg, ${C.glow ?? '#fff'}, ${C.ring})`;
    fS.node.style.opacity = ln.who === speaker ? '1' : '0.55';
    fL.node.style.opacity = ln.who === listener ? '1' : '0.55';
    if (ln.noticed && !applied) {
      head.textContent = '……気づかれた';
      // 穢れが、うつる
      const before = ls.kegare ?? 0;
      const add = Math.max(E.min ?? 2, Math.round(Math.max(0, ks - before) * (E.spread ?? 0.3)));
      ls.kegare = Math.min(100, before + add);
      applied = { before, after: ls.kegare };
      playSE('fallSting');
    }
    tw = typewriter(text, `「${ln.text ?? '……'}」`, { onDone: () => { if (applied && i === lines.length - 1) note.textContent = `${Lc.name}の穢れ ${Math.round(applied.before)} → ${Math.round(applied.after)}（${S.name}から、うつった）`; } });
  };
  const finish = () => {
    if (done) return;
    if (tw?.skip()) return;
    if (i < lines.length - 1) { i += 1; show(); return; }
    done = true;
    fS.stop();
    fL.stop();
    window.removeEventListener('keydown', onKey, true);
    root.remove();
    onClose?.(applied);
  };
  const onKey = (ev) => { if (['Escape', 'Enter', 'Space', 'KeyE'].includes(ev.code)) { ev.preventDefault(); ev.stopPropagation(); finish(); } };
  root.addEventListener('click', finish);
  window.addEventListener('keydown', onKey, true);
  show();
  return { root, close: () => { done = true; fS.stop(); fL.stop(); window.removeEventListener('keydown', onKey, true); root.remove(); onClose?.(applied); } };
}

/** 堕ちた子のウェブ（2026-12-05。data/fallenWebs.js）：献上で開いたノード。開いていないノードは名前だけ、うすく */
function fallenWebPanel(B, st, fid, C) {
  const def = FALLEN_WEBS[fid];
  const box = el('div', '', { width: '100%', display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '4px', paddingTop: '10px', borderTop: '1px solid rgba(255,255,255,.1)' });
  if (!def) return box;
  const w = st.fallenWeb ?? { pts: {}, offers: 0 };
  const need = B.companions?.fallen?.webNeed ?? [2, 3, 4, 5];
  box.append(el('div', `――あちら側で、育ったもの（献上 ${w.offers ?? 0} 回）`, { fontSize: '13px', color: '#ff9fd0', textAlign: 'center' }));
  if (st.mistress && ENEMIES_BY_ID[st.mistress]) box.append(el('div', `いまのご主人さま：${ENEMIES_BY_ID[st.mistress].name}`, { fontSize: '12px', color: '#ffd6ec', textAlign: 'center' }));
  if (!(w.offers > 0)) box.append(el('div', `まだ、何も捧げていない。……${C.name}が勇者さまから吸うと、それを、ご主人さまに献上しに行く`, { fontSize: '12px', color: '#9a8aa0', textAlign: 'center' }));
  const cols = el('div', '', { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' });
  for (const b of FALLEN_WEB_BRANCHES) {
    const pts = w.pts?.[b] ?? 0;
    const open = fallenStageOf(pts, need);
    const col = el('div', '', { display: 'flex', flexDirection: 'column', gap: '5px' });
    col.append(el('div', `${def.labels[b]}（${open}/${def[b].length}）`, { fontSize: '13px', fontWeight: 'bold', color: C.ring, textAlign: 'center' }));
    def[b].forEach((n, i) => {
      const on = i < open;
      const card = el('div', '', { padding: '5px 8px', borderRadius: '8px', border: `1px solid ${on ? '#ff4fa3' : 'rgba(255,255,255,.1)'}`, background: on ? 'rgba(255,79,163,.14)' : 'rgba(255,255,255,.03)', opacity: on ? '1' : '0.45' });
      card.append(el('div', `${on ? '♥' : '♡'} ${n.name}`, { fontSize: '13px', color: on ? '#ffd6ec' : '#c8b8d0' }), el('div', n.desc, { fontSize: '11px', color: '#b8a8c0', lineHeight: '1.4' }));
      col.append(card);
    });
    cols.append(col);
  }
  box.append(cols);
  const core = el('div', '', { padding: '6px 10px', borderRadius: '10px', textAlign: 'center', border: `1px solid ${w.core ? '#ffd36b' : 'rgba(255,255,255,.1)'}`, opacity: w.core ? '1' : '0.45', background: w.core ? 'rgba(255,211,107,.12)' : 'transparent' });
  core.append(el('div', `${w.core ? '★' : '☆'} ${def.core.name}`, { fontSize: '14px', color: w.core ? '#ffd36b' : '#c8b8d0' }), el('div', def.core.desc, { fontSize: '11px', color: '#b8a8c0' }));
  box.append(core);
  return box;
}

/** 立ち絵の穢れ（src/app がセーブを見て決める） */
export function setCompanionKegareOf(fn) {
  figureOf.kegareOf = fn;
}
