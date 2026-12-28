// File: src/battle/casino.js
// カジノのゲーム（2026-11-28。docs/stage3/design.md 6 章）。繁華街の最後の階「カジノの館」の台（スロット・ルーレット・ハイ＆ロー）。
//   画面は ui/casinoView.js。ここは、チップの出し入れと、勝ち負けの判定・効き目だけ（combat を c として受け取る）
//   チップ（run.casino.chips）：お金か、経験値（レベル）で買う。経験値で買うほうが割が良い（誘い）。帰るとき、残ったチップはお金に替わる
//   ツケ（run.casino.debt）：チップが無くても「ツケで遊べますよ♡」。勝ったチップは、まずツケに回る。
//     ツケが残ったまま台を離れると、取り立て：我慢が削れ、階の女の子たちが追ってくる
//   負けたとき：その絵柄（チャームポイント）・その色の子に、責められる（我慢が削れる。その子が階にいれば、寄ってくる）
//   数値は balance.js の casino
import { pickLine } from '../core/util.js';

export const SLOT_SYMBOLS = ['bust', 'hip', 'foot', 'hand', 'mouth', 'heart'];

/** 負けたときに、取り立てに来た子のひとこと（どの子が言ってもよい形） */
const PUNISH_LINES = [
  'ハズレ♡ ……お支払いは、こっちでね',
  '負けた分、ちゃんと払ってもらうね♡',
  'はい、取り立ての時間。……じっとしてて？',
  '次こそ当たるって思った？ ……ざんねん♡',
  'また負けたの？ ……ほんとは、負けたかったんでしょ',
  '賭けたのはチップだけじゃないよ？ ……我慢も、もらうね',
  '負けたのに、ちょっとうれしそう♡'
];
export const SYMBOL_LOOK = {
  bust: { label: '胸', color: '#ff7ab8' },
  hip: { label: '尻', color: '#ff9f6b' },
  foot: { label: '足', color: '#c58bff' },
  hand: { label: '手', color: '#ffd36b' },
  mouth: { label: '唇', color: '#ff4f7a' },
  heart: { label: '♥', color: '#ff2d86' }
};

export const casinoCfg = (c) => c.B.casino;

/** その冒険のカジノの状態 */
export function casinoState(c) {
  return (c.save.currentRun.casino ??= { chips: 0, debt: 0, plays: 0, won: 0 });
}

/** チップを買う：method 'gold'（1 枚 chipGold）／'exp'（1 レベルで expChips 枚） */
export function buyChips(c, method, n) {
  const C = casinoCfg(c);
  const st = casinoState(c);
  n = Math.max(1, Math.floor(n));
  if (method === 'gold') {
    const cost = n * C.chipGold;
    const run = c.save.currentRun;
    if ((run.gold ?? 0) < cost) return { ok: false, message: 'お金が足りない' };
    run.gold -= cost;
    addChips(c, n);
    return { ok: true, message: `チップを ${n} 枚買った（${cost}G）` };
  }
  // 経験値：n 枚ぶんのレベル（切り上げ）を差し出す
  const levels = Math.ceil(n / C.expChips);
  if (c.hs.level - levels < 2) return { ok: false, message: 'もう、差し出せるレベルが無い' };
  const res = c.drainHeroExp(0, { exact: c.expForLevels(levels), quiet: true });
  c.expLedger = Math.max(0, (c.expLedger ?? 0) - (res?.lost ?? 0));   // ハウスに払った分（女の子が吸ったのではない）
  addChips(c, levels * C.expChips);
  return { ok: true, message: `経験値（${levels} レベル）で、チップを ${levels * C.expChips} 枚もらった`, levels };
}

/** チップが増える：まずツケに回る */
export function addChips(c, n) {
  const st = casinoState(c);
  const pay = Math.min(st.debt, n);
  st.debt -= pay;
  st.chips += n - pay;
  return n - pay;
}

/** 賭ける：チップが足りなければ、ツケ（debtMax まで）。賭けられなければ false */
export function placeBet(c, bet) {
  const C = casinoCfg(c);
  const st = casinoState(c);
  if (bet <= st.chips) { st.chips -= bet; st.plays += 1; return true; }
  const lack = bet - st.chips;
  if (st.debt + lack > C.debtMax) return false;
  st.chips = 0;
  st.debt += lack;
  st.plays += 1;
  return true;
}

/** 負けた：その部位の子に、責められる（我慢が削れる。その子が階にいれば、すぐそばへ寄ってくる）。bet が大きいほど深い */
export function punish(c, { attr = null, girlId = null, bet = 1, text = '' } = {}) {
  const C = casinoCfg(c);
  const hs = c.hs;
  const lose = Math.min(c.mpRoom(), Math.round(hs.maxMp * C.loseMpPerChip * bet));
  hs.mp -= lose;
  const girls = c.exp.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && !u.boss
    && (girlId ? u.speciesId === girlId : attr ? (c.attrOf?.(u.speciesId) === attr) : true));
  const g = girls[Math.floor(Math.random() * girls.length)] ?? null;
  if (g) {
    g.lured = true;   // 取り立てに来る
    const spot = c.defeatJoinSpot?.(g);
    if (spot && Math.random() < C.comeChance) c.walkUnitTo?.(g, spot.x, spot.y);   // 取り立てに歩いて来る（2026-12-08：前は、パッと隣へ）
    c.speak?.(g, pickLine(PUNISH_LINES));
  }
  c.emit('log', 'girlNote', { text: `カジノ：${text}負けた……${g ? `${g.name}に` : ''}責められて、我慢 -${lose}` });
  if (c.mpSpent?.() && g && !c.bound) c.gimmickFinish?.(g, 'カジノの負け');
  return { lose, girl: g };
}

// ---- スロット ----
/** リールの帯（絵柄の並び）：ハートは少ない。ハウスがすこし有利 */
export function reelStrip(c) {
  return casinoCfg(c).slot.strip;
}

/** 3 つの止まった絵柄から、結果 */
export function slotOutcome(c, syms) {
  const S = casinoCfg(c).slot;
  const [a, b, d] = syms;
  if (a === b && b === d) return a === 'heart' ? { kind: 'jackpot', mult: S.jackpotMul } : { kind: 'triple', mult: S.tripleMul, attr: a };
  if (a === b || b === d || a === d) return { kind: 'pair', mult: S.pairMul, attr: a === b ? a : d };
  return { kind: 'miss', mult: 0, attr: syms[1] };
}

/** スロットの払い戻し。ジャックポットは、チップ ＋ 宝箱（レリック） */
export function settleSlot(c, syms, bet) {
  const o = slotOutcome(c, syms);
  const st = casinoState(c);
  if (o.kind === 'miss') {
    const p = punish(c, { attr: o.attr === 'heart' ? null : o.attr, bet, text: `スロットで（${SYMBOL_LOOK[o.attr].label}）` });
    return { ...o, win: 0, ...p };
  }
  const win = Math.round(bet * o.mult);
  addChips(c, win);
  st.won += win;
  if (o.kind === 'jackpot') c.openChest?.('カジノのジャックポット');
  c.emit('log', 'girlNote', { text: `カジノ：スロット ${o.kind === 'jackpot' ? 'ジャックポット！' : o.kind === 'triple' ? `${SYMBOL_LOOK[o.attr].label}がそろった！` : '2 つそろった'}（チップ +${win}）` });
  return { ...o, win };
}

// ---- ルーレット ----
/** ルーレットの色（その階にいる子。いなければ、ステージの子）。最大 maxSectors */
export function rouletteSectors(c, roster) {
  const C = casinoCfg(c).roulette;
  const here = [...new Set(c.exp.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && !u.boss).map((u) => u.speciesId))];
  const ids = [...here, ...roster.filter((id) => !here.includes(id))].slice(0, C.maxSectors);
  return ids;
}

/** ルーレットの結果：当たれば bet × 色の数、外れれば、止まった色の子に責められる */
export function settleRoulette(c, pickId, landedId, sectors, bet) {
  const st = casinoState(c);
  if (pickId === landedId) {
    const win = Math.round(bet * sectors * casinoCfg(c).roulette.payRate);
    addChips(c, win);
    st.won += win;
    c.emit('log', 'girlNote', { text: `カジノ：ルーレットが当たった！（チップ +${win}）` });
    return { win };
  }
  return { win: 0, ...punish(c, { girlId: landedId, bet, text: 'ルーレットで' }) };
}

// ---- ハイ＆ロー ----
export function drawCard() {
  return 1 + Math.floor(Math.random() * 13);
}

/**
 * 次のカードが、いまより上（high）か下（low）か。同じ数はハウスの勝ち。
 * @returns {{ next, win }}
 */
export function highLow(cur, guess) {
  const next = drawCard();
  const win = guess === 'high' ? next > cur : next < cur;
  return { next, win };
}

/** ハイ＆ローで負けた：それまでの勝ち（pot）がすべて消え、ディーラーの胸で払わされる（pot が大きいほど深い） */
export function loseHighLow(c, pot, bet) {
  return punish(c, { girlId: null, bet: Math.max(bet, Math.round(pot / 2)), text: 'ハイ＆ローで' });
}

/** やめた：pot をもらう */
export function collectHighLow(c, pot) {
  const st = casinoState(c);
  addChips(c, pot);
  st.won += pot;
  c.emit('log', 'girlNote', { text: `カジノ：ハイ＆ローを、勝ち逃げした（チップ +${pot}）` });
}

/** 台を離れる：残ったチップはお金に。ツケが残っていれば、取り立て（我慢が削れ、階の子たちが追ってくる） */
export function leaveTable(c) {
  const C = casinoCfg(c);
  const st = casinoState(c);
  const run = c.save.currentRun;
  const out = { gold: 0, debt: st.debt, lose: 0 };
  if (st.chips > 0) {
    out.gold = Math.floor(st.chips * C.cashRate * C.chipGold);
    run.gold = (run.gold ?? 0) + out.gold;
    st.chips = 0;
  }
  if (st.debt > 0) {
    const hs = c.hs;
    out.lose = Math.min(c.mpRoom(), Math.round(hs.maxMp * C.debtMpPerChip * st.debt));
    hs.mp -= out.lose;
    for (const u of c.exp.units) if (u.kind === 'enemy' && u.hp > 0) u.lured = true;   // 取り立てに、みんなが追ってくる
    st.debt = 0;   // 取り立てた
    c.emit('log', 'girlNote', { text: `カジノ：ツケ ${out.debt} 枚を残して、台を離れた……取り立てで我慢 -${out.lose}。カジノの子たちが追ってくる` });
  }
  if (out.gold > 0) c.emit('log', 'girlNote', { text: `カジノ：残ったチップを、お金に替えた（+${out.gold}G）` });
  c.emit('persist');
  return out;
}
