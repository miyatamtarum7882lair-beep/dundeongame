// File: src/ui/defeatRecapView.js
import { expText } from './expText.js';
// 敗北の回想。負けた直後に、勝った敵の一枚絵・勝ち誇った台詞・このランで奪われたもの・さらわれた仲間・次へのヒントを見せる。
// 表示中はゲームの時計を止める。クリックか Enter / Space で閉じる（出てから少しの間は閉じない）。
// 2026-12-04：ゲームオーバーの選択肢（悔しさを刻む など）は、やめた。さらわれた仲間（info.companions）を、札で出す
// 2026-12-04：2 枚目「奪われたもの」（info.ledger。battle/combatLossLedger.js）：この冒険で、誰に・何を奪われたか。いちばん奪った子の絵を大きく
import { isSpriteArt } from './girlArt.js';

export const el = (tag, text = '') => {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  return node;
};
export const style = (node, values) => Object.assign(node.style, values);

/** いちばん奪った子のひとこと（主人公の気持ちを、その子が代わりに言う） */
function pickLine(share) {
  const big = ['ほとんど、わたしの中だね♡ ……ねえ、悔しい？ 悔しいのに、気持ちよかったんでしょ♡', 'あなたが積み上げたもの、ぜーんぶ、わたしが飲んじゃった♡', '負けるたびに、わたしが強くなるの。……また来てね？ 吸いに行ってあげる♡'];
  const mid = ['わたしがいちばん、いっぱい吸ったんだって♡ ……覚えておいてね', 'ほかの子にも分けてあげたけど、いちばんおいしいところは、わたし♡', '我慢してる顔、ずっと見てたよ。……全然、我慢できてなかったけど♡'];
  const pool = share >= 0.5 ? big : mid;
  return pool[Math.floor(Math.random() * pool.length)];
}

/**
 * 絵を背景に貼る。一枚絵は画面いっぱいに。ドット絵（ui/girlArt.js。一枚絵の無い子）は、ぼかさず・引き伸ばさず、
 * 足元から立たせて、後ろに桃色の光（2026-12-08：前は一枚絵が無いと、右半分が空っぽだった）
 */
function paintPortrait(node, img, color) {
  // ImageBitmap にも対応するため、いったん canvas に描いてから背景にする
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  c.getContext('2d').drawImage(img, 0, 0);
  if (!isSpriteArt(img)) {
    node.style.backgroundImage = `url(${c.toDataURL('image/jpeg', 0.9)})`;
    return;
  }
  style(node, {
    backgroundImage: `url(${c.toDataURL('image/png')}), radial-gradient(ellipse 38% 46% at 55% 62%, ${color}55, transparent 70%)`,
    backgroundSize: 'auto 84%, 100% 100%', backgroundPosition: '55% 88%, center', backgroundRepeat: 'no-repeat',
    imageRendering: 'pixelated', filter: `drop-shadow(0 0 18px ${color}aa) saturate(1.1)`
  });
}

/** 「次は…」を、勝った子が言う（2026-12-08）。自分から委ねた・迷って逃げた・ふつう で変える */
const NEXT_LINES = {
  yielded: ['自分から来たこと、ちゃんと覚えておいてね♡ ……次も、そうしてくれるよね？', '迷ってたくせに、最後は自分から……♡ その顔、また見せて？', '「負けたくない」って顔のまま、来ちゃうんだもん♡ 次も、待ってる'],
  backed: ['一回は逃げたのに、結局こうなるんだね♡ 次は、迷わないで来て？', '引き返したとき、ちょっと残念そうな顔してたよ？♡ 次は、逃げないでね', '逃げても、ちゃんとつかまえてあげる♡ ……だから次は、迷わなくていいよ'],
  plain: ['次は、負けたくないって言いながら来てね？ ……その顔が、いちばん好き♡', 'また来るよね？ 来ないって言っても、夢で迎えに行くから♡', '次は、もっと上手に負けさせてあげる♡']
};
export function nextLineFor(info) {
  const pool = info.yielded > 0 ? NEXT_LINES.yielded : info.yieldBacked > 0 ? NEXT_LINES.backed : NEXT_LINES.plain;
  return pool[Math.floor(Math.random() * pool.length)];
}

export class DefeatRecapView {
  constructor({ fontFamily, loadPortrait, onClose, minShowSec = 1.2 }) {
    this.fontFamily = fontFamily;
    this.loadPortrait = loadPortrait;
    this.onClose = onClose;
    this.minShowSec = minShowSec;
    this.current = null;
    window.addEventListener('keydown', (event) => {
      if (!this.current) return;
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        this.tryClose();
      }
    });
  }

  active() {
    return Boolean(this.current);
  }

  show(info) {
    this.clear();
    const theme = info.theme ?? { main: '#ff4fa3', glow: '#ffd6ec' };
    const root = el('div');
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-label', info.raceId ? `${info.name}に敗北` : '敗北');
    style(root, {
      position: 'fixed', inset: '0', zIndex: '720', overflow: 'hidden', cursor: 'pointer',
      fontFamily: this.fontFamily, color: '#fff',
      background: 'radial-gradient(ellipse at 70% 40%, rgba(90, 10, 60, .92), rgba(12, 2, 14, .97))',
      opacity: '0', transition: 'opacity .6s ease'
    });
    const portrait = el('div');
    style(portrait, {
      position: 'absolute', right: '0', top: '0', bottom: '0', width: '62%',
      backgroundSize: 'cover', backgroundPosition: 'center 20%',
      maskImage: 'linear-gradient(to right, transparent 0%, #000 35%)',
      WebkitMaskImage: 'linear-gradient(to right, transparent 0%, #000 35%)',
      transform: 'scale(1.08)', transition: 'transform 6s ease-out', filter: 'saturate(1.1)'
    });
    const panel = el('section');
    style(panel, {
      position: 'absolute', left: 'clamp(16px, 5vw, 64px)', top: '50%', transform: 'translateY(-50%)',
      width: 'min(580px, 88vw)', maxHeight: '92vh', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '12px'
    });
    if (!info.raceId) style(panel, { left: '50%', transform: 'translate(-50%, -50%)' });
    const title = el('div', '敗北');
    style(title, {
      fontSize: 'clamp(42px, 7vw, 76px)', fontWeight: '900', letterSpacing: '.18em', color: theme.main,
      textShadow: `0 0 24px ${theme.main}, 0 4px 0 rgba(40, 0, 25, .9)`
    });
    const who = el('div', info.raceId ? `${info.name}の「${info.skill}」に屈した` : '経験値が尽きた');
    style(who, { fontSize: '18px', color: theme.glow, fontWeight: 'bold' });
    const line = el('p', info.line ? `「${info.line}」` : '');
    style(line, {
      margin: '2px 0', padding: '16px 20px', borderRadius: '16px', fontSize: 'clamp(19px, 2.6vw, 26px)',
      fontWeight: 'bold', lineHeight: '1.5', background: 'rgba(30, 6, 30, .75)', border: `2px solid ${theme.main}`,
      boxShadow: `0 0 22px ${theme.main}66`
    });

    // 奪われたもの：見出しつきの札
    const card = (head, color) => {
      const box = el('div');
      style(box, {
        padding: '10px 14px 12px', borderRadius: '14px', background: 'rgba(30, 6, 30, .72)',
        border: `1px solid ${color}66`, boxShadow: `inset 0 0 18px ${color}18`
      });
      const h = el('div', head);
      style(h, { fontSize: '13px', fontWeight: 'bold', color, letterSpacing: '.08em', marginBottom: '6px' });
      box.append(h);
      return box;
    };
    const lost = card('奪われたもの', '#ff9fd0');
    const stats = el('div');
    style(stats, { display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '5px 18px', fontSize: '15px' });
    const row = (label, value, color = '#fff0f7') => {
      const a = el('div', label);
      style(a, { color: '#d9b3ce' });
      const b = el('div', value);
      style(b, { color, fontWeight: 'bold' });
      stats.append(a, b);
    };
    row('経験値', expText(info.expLost), '#c08bff');
    row('絶頂させられた回数', `${info.climaxes} 回`, '#ff9fd0');
    row('到達レベル', `Lv${info.peakLevel} → Lv${info.level}`);
    if (info.raceId) row(`${info.name}に負けた回数`, `${info.defeats} 回`, theme.main);
    if (info.weakTo > 1.0001) row(`${info.name}への弱さ`, `吸われる量 ×${info.weakTo.toFixed(2)}`, '#ff4fa3');
    // 倒れたあとの搾取
    const hv = info.harvest;
    if (hv) {
      if (hv.expLost > 0) row('倒れたあと吸い尽くされた', `経験値 ${expText(hv.expLost)}（${hv.enemies.length} 人がかり）`, '#c08bff');
      for (const text of hv.debuffs) row('刻まれた癖', text, '#ff4fa3');
      if (hv.gold > 0) row('貢がされたお金', `${hv.gold.toLocaleString()} G`, '#ffd36b');
    }
    if (info.yielded > 0) row('自分から委ねた', `${info.yielded} 回${info.yieldBacked > 0 ? `（そのまえに ${info.yieldBacked} 回、迷って逃げた）` : ''}`, '#ff4fa3');
    if (info.rpGain > 0) row('雪辱ポイント', `+${info.rpGain}`, '#9fe3ff');
    if (info.gate) {
      row('淫魔城の門', info.gate.lines[0]);
      row(info.gate.opened ? '門が開いた！' : '', info.gate.lines[1], '#ffd36b');
    }
    lost.append(stats);

    // さらわれた仲間（2026-12-04）
    const comps = info.companions ?? [];
    const taken = comps.length ? card('連れ去られた仲間', '#ff6a8f') : null;
    for (const c of comps) {
      const r = el('div');
      style(r, {
        display: 'flex', alignItems: 'center', gap: '10px', padding: '7px 10px', marginTop: '4px', borderRadius: '10px',
        background: 'rgba(255, 45, 106, .12)'
      });
      const n = el('div', c.name);
      style(n, { fontWeight: 'bold', fontSize: '16px', color: c.color, whiteSpace: 'nowrap' });
      const t = el('div', c.text);
      style(t, { fontSize: '14px', color: '#ffe3f2', lineHeight: '1.4' });
      r.append(n, t);
      taken.append(r);
    }
    if (taken) {
      const note = el('div', '拠点に戻っても、もう、いない');
      style(note, { fontSize: '12px', color: '#d9b3ce', marginTop: '6px' });
      taken.append(note);
    }

    const hints = el('div');
    style(hints, {
      padding: '10px 14px', borderRadius: '12px', background: 'rgba(255, 255, 255, .06)',
      border: '1px solid rgba(255, 190, 225, .35)', fontSize: '14px', lineHeight: '1.6', color: '#ffe3f2'
    });
    // 次は…：勝った子の声で。攻略のヒントは、その下に小さく（2026-12-08）
    const said = el('div', `${info.name}「${info.nextLine ?? nextLineFor(info)}」`);
    style(said, { fontWeight: 'bold', color: theme.glow ?? '#ffd6ec', fontSize: '15px' });
    if (info.raceId) hints.append(said);
    for (const h of info.hints ?? []) {
      const t = el('div', h);
      style(t, { fontSize: '12px', color: '#d9b3ce', marginTop: '2px' });
      hints.append(t);
    }
    const next = el('div', 'クリック / Enter で続ける');
    style(next, { marginTop: '4px', fontSize: '13px', color: '#d9b3ce', opacity: '0', transition: 'opacity .5s ease' });
    panel.append(title, who, ...(info.line ? [line] : []), lost, ...(taken ? [taken] : []), hints, next);
    root.append(portrait, panel);
    document.body.append(root);
    root.addEventListener('click', () => this.tryClose());

    const entry = { root, age: 0, next, info, page: 1 };
    this.current = entry;
    requestAnimationFrame(() => {
      root.style.opacity = '1';
      portrait.style.transform = 'scale(1)';
    });
    if (info.raceId) void this.loadPortrait(info.raceId).then((img) => {
      if (this.current !== entry || !img) return;
      paintPortrait(portrait, img, theme.main);
    }).catch(() => {});
  }

  update(dt) {
    const entry = this.current;
    if (!entry) return;
    entry.age += dt;
    if (entry.age >= this.minShowSec) entry.next.style.opacity = '1';
  }

  tryClose() {
    const entry = this.current;
    if (!entry || entry.age < this.minShowSec) return;
    if (entry.page === 1 && entry.info?.ledger?.girls?.length) { this.showLedger(entry.info); return; }
    this.clear();
    this.onClose();
  }

  /** 2 枚目：奪われたもの（誰に・何を） */
  showLedger(info) {
    const L = info.ledger;
    this.clear();
    const top = L.girls[0];
    const col = top?.color ?? '#ff4fa3';
    const root = el('div');
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-label', '奪われたもの');
    style(root, {
      position: 'fixed', inset: '0', zIndex: '720', overflow: 'hidden', cursor: 'pointer',
      fontFamily: this.fontFamily, color: '#fff',
      background: 'radial-gradient(ellipse at 72% 45%, rgba(110, 12, 70, .93), rgba(14, 2, 16, .97))',
      opacity: '0', transition: 'opacity .5s ease'
    });
    const portrait = el('div');
    style(portrait, {
      position: 'absolute', right: '0', top: '0', bottom: '0', width: '55%',
      backgroundSize: 'cover', backgroundPosition: 'center 20%',
      maskImage: 'linear-gradient(to right, transparent 0%, #000 40%)', WebkitMaskImage: 'linear-gradient(to right, transparent 0%, #000 40%)',
      transform: 'scale(1.06)', transition: 'transform 6s ease-out', opacity: '.9'
    });
    const panel = el('section');
    style(panel, {
      position: 'absolute', left: 'clamp(16px, 5vw, 64px)', top: '50%', transform: 'translateY(-50%)',
      width: 'min(600px, 90vw)', maxHeight: '92vh', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '10px'
    });
    const title = el('div', '奪われたもの');
    style(title, { fontSize: 'clamp(30px, 5vw, 52px)', fontWeight: '900', letterSpacing: '.12em', color: '#ff9fd0', textShadow: '0 0 20px #ff4fa3, 0 3px 0 rgba(40, 0, 25, .9)' });
    const sub = el('div', 'この冒険で、誰に、何を差し出したか');
    style(sub, { fontSize: '15px', color: '#ffd6ec' });
    panel.append(title, sub);
    if (top && L.total > 0) {
      const head = el('div', `いちばん多く奪ったのは、${top.name}（吸われた経験値の ${Math.round(top.share * 100)}%）`);
      style(head, { fontSize: '17px', fontWeight: 'bold', color: col, textShadow: `0 0 12px ${col}88` });
      const line = el('p', `「${pickLine(top.share)}」`);
      style(line, { margin: '0', padding: '10px 16px', borderRadius: '14px', fontSize: 'clamp(16px, 2.2vw, 21px)', fontWeight: 'bold', lineHeight: '1.5', background: 'rgba(30, 6, 30, .75)', border: `2px solid ${col}`, boxShadow: `0 0 18px ${col}55` });
      panel.append(head, line);
    }
    // 女の子ごと（多い順に 6 人。残りはまとめる）
    const list = el('div');
    style(list, { display: 'flex', flexDirection: 'column', gap: '6px', padding: '10px 12px', borderRadius: '14px', background: 'rgba(30, 6, 30, .72)', border: '1px solid #ff9fd066' });
    const chip = (text, color) => {
      const c = el('span', text);
      style(c, { display: 'inline-block', margin: '2px 6px 0 0', padding: '1px 8px', borderRadius: '999px', fontSize: '12px', color, border: `1px solid ${color}88`, background: `${color}18` });
      return c;
    };
    const shown = L.girls.slice(0, 6);
    for (const g of shown) {
      const r = el('div');
      style(r, { padding: '6px 8px', borderRadius: '10px', background: 'rgba(255, 79, 163, .08)' });
      const line1 = el('div');
      style(line1, { display: 'flex', alignItems: 'baseline', gap: '10px', flexWrap: 'wrap' });
      const n = el('span', g.name);
      style(n, { fontWeight: 'bold', fontSize: '16px', color: g.color });
      const ex = el('span', g.exp > 0 ? `経験値 ${expText(g.exp)}` : '');
      style(ex, { fontSize: '14px', color: '#e0c4ff', fontWeight: 'bold' });
      const cl = el('span', g.climaxes > 0 ? `果てさせられた ${g.climaxes} 回` : '');
      style(cl, { fontSize: '13px', color: '#ff9fd0' });
      line1.append(n, ex, cl);
      r.append(line1);
      if (g.exp > 0 && L.total > 0) {
        const bar = el('div');
        style(bar, { height: '6px', marginTop: '4px', borderRadius: '3px', background: 'rgba(255, 255, 255, .08)', overflow: 'hidden' });
        const fill = el('div');
        style(fill, { height: '100%', width: `${Math.max(2, Math.round(g.share * 100))}%`, background: `linear-gradient(90deg, ${g.color}, #ffd6ec)`, boxShadow: `0 0 8px ${g.color}` });
        bar.append(fill);
        r.append(bar);
      }
      const chips = el('div');
      for (const x of g.stats ?? []) chips.append(chip(`${x.label} -${x.amt}${x.unit}`, '#9fe3ff'));
      for (const it of g.items ?? []) chips.append(chip(it, '#ffd36b'));
      if (chips.childNodes.length) r.append(chips);
      list.append(r);
    }
    if (L.girls.length > shown.length) {
      const rest = L.girls.slice(shown.length);
      const more = el('div', `ほか ${rest.length} 人に、経験値 ${rest.reduce((a, g) => a + g.exp, 0).toLocaleString()}`);
      style(more, { fontSize: '13px', color: '#d9b3ce', paddingLeft: '8px' });
      list.append(more);
    }
    panel.append(list);
    // 刻まれた弱さ・失った能力（この冒険の合計）
    if (L.weak.length || L.stats.length) {
      const box = el('div');
      style(box, { padding: '8px 12px 10px', borderRadius: '14px', background: 'rgba(30, 6, 30, .72)', border: '1px solid #ff4fa366' });
      if (L.weak.length) {
        const h = el('div', 'この冒険で刻まれた弱さ');
        style(h, { fontSize: '13px', fontWeight: 'bold', color: '#ff4fa3', margin: '2px 0 2px' });
        const w = el('div');
        for (const x of L.weak.slice(0, 10)) w.append(chip(`${x.label} +${Math.round(x.pct * 10) / 10}%`, x.color));
        box.append(h, w);
      }
      if (L.stats.length) {
        const h = el('div', '失った能力（戻らない）');
        style(h, { fontSize: '13px', fontWeight: 'bold', color: '#9fe3ff', margin: '8px 0 2px' });
        const w = el('div');
        for (const x of L.stats) w.append(chip(`${x.label} -${x.amt}${x.unit ?? ''}`, '#9fe3ff'));
        box.append(h, w);
      }
      panel.append(box);
    }
    const next = el('div', 'クリック / Enter で続ける');
    style(next, { marginTop: '2px', fontSize: '13px', color: '#d9b3ce', opacity: '0', transition: 'opacity .5s ease' });
    panel.append(next);
    root.append(portrait, panel);
    document.body.append(root);
    root.addEventListener('click', () => this.tryClose());
    const entry = { root, age: 0, next, info, page: 2 };
    this.current = entry;
    requestAnimationFrame(() => { root.style.opacity = '1'; portrait.style.transform = 'scale(1)'; });
    if (top) void this.loadPortrait(top.id).then((img) => {
      if (this.current !== entry || !img) return;
      paintPortrait(portrait, img, col);
    }).catch(() => {});
  }

  clear() {
    this.current?.root.remove();
    this.current = null;
  }
}
