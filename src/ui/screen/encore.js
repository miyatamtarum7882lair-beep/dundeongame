// File: src/ui/screen/encore.js
// 「おかわりの誘い」の画面（2026-12-27 作り直し）：舞台（ui/encore/stage.js）・札（panel.js）・終わり（ending.js）を、組み立てる
//   しくみ（段・ふりきる回数・台詞）は battle/climax/encore.js
import { clamp01 } from '../../core/util.js';
import { cardRects, drawAnswer, drawTug, drawVoice } from '../encore/panel.js';
import { ENDING_SEC, drawEncoreEnding } from '../encore/ending.js';
import { drawEncoreStage, drawSpotlight } from '../encore/stage.js';

const CPS = 26;   // 1 秒に出す字の数

export function createEncoreScreen({ B, combat, clock, input, battleFx, playSE = null }) {
  let hits = [];
  let shown = { line: '', at: 0 };   // いま出している台詞と、出しはじめた時刻
  let pull = 0;                      // 糸の張り（-1 離れようとしている 〜 1 応じようとしている）
  let hovered = null;
  let ending = null;
  let last = null;                   // 誘いが終わる前の、二人の場所（終わりの絵に使う）

  const T = B.tile.size;
  /** ワールドの点 → 画面（身を寄せているぶんも） */
  const screenAt = (u, p) => battleFx.toScreen(p.x + (u.lean?.x ?? 0) * T, p.y + (u.lean?.y ?? 0) * T);
  /** まわりの子の、ひとこと（出て、読めるだけ残って、消える） */
  const chimeOf = (enc) => (enc.chime && enc.chime.age < 3.2 ? { ...enc.chime, k: Math.min(clamp01(enc.chime.age / 0.3), clamp01((3.2 - enc.chime.age) / 0.4)) } : null);
  const heatOf = (enc) => clamp01(enc.age / enc.timeoutSec);
  const pulseOf = (enc) => Math.max(0, 1 - (([1.15, 0.9, 0.66][enc.beat] ?? 1) - (enc.wait ?? 1)) / 0.35);

  /** 二人と、まわりの暗がり（HUD の下に描く） */
  function drawStage(g) {
    const enc = combat.encore;
    const { logicalWidth: w, logicalHeight: h } = B.render;
    if (!enc) {
      if (ending) drawSpotlight(g, { w, h, at: { x: (last.girl.x + last.hero.x) / 2, y: (last.girl.y + last.hero.y) / 2 }, heat: 0, alpha: 1 - clamp01((clock.time - ending.t0 - 0.5) / 0.8) });
      return;
    }
    const girl = screenAt(enc.unit, combat.body(enc.unit));
    const hero = screenAt(combat.exp.hero, combat.body(combat.exp.hero));
    last = { girl, hero, head: screenAt(enc.unit, combat.head(enc.unit)), color: combat.theme(enc.unit).main };
    const want = enc.hover === 'accept' ? 1 : enc.hover === 'refuse' ? -1 : 0;
    pull += (want - pull) * Math.min(1, clock.realDtSec * 6);
    drawEncoreStage(g, { w, h, girl, hero, heat: heatOf(enc), pull, pluck: enc.pushAge, time: clock.time, color: last.color, alpha: clamp01(enc.age / 0.5) });
  }

  /** 札（HUD の上に描く）。medal：吸った経験値の見せびらかし（ui/encoreShowView.js） */
  function drawEncore(g, medal = null) {
    const enc = combat.encore;
    hits = [];
    medal?.();
    if (!enc) { hovered = null; drawEnding(g); return; }
    const font = B.ui.fontFamily;
    const theme = combat.theme(enc.unit);
    const beat = enc.beat ?? 0;
    const pulse = pulseOf(enc);
    if (shown.line !== enc.line) shown = { line: enc.line, at: clock.time };
    g.save();
    g.globalAlpha = clamp01(enc.age / 0.35);
    const age = enc.beatAge ?? enc.age;
    drawVoice(g, {
      font, name: enc.unit.name, line: enc.line, shown: Math.ceil((clock.time - shown.at) * CPS), inner: enc.inner, innerK: clamp01((age - 0.5) / 0.6),
      color: theme.main, tail: last?.head ?? { x: 640 }, chime: chimeOf(enc), fresh: Math.max(0, 1 - (clock.time - shown.at) / 0.5)
    });
    const rects = cardRects(beat);
    const p = input.pointer;
    const on = rects.find((r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h)?.answer ?? null;
    if (on && on !== hovered) playSE?.('uiHover');
    hovered = on;
    combat.encoreHover?.(on);
    const note = enc.lingerLost > 0 && !on ? `迷っているあいだに、我慢 -${enc.lingerLost}` : on === 'accept' ? '……時間が、速く過ぎていく' : on === 'refuse' ? 'ふりきるなら、いまのうち' : '答えないと、そのまま……';
    drawTug(g, { font, k: heatOf(enc), marks: B.encore.beatAt, beat, pulse, note, color: theme.main });
    const stakes = combat.encoreStakes();
    for (const r of rects) {
      drawAnswer(g, r, { font, rows: stakes[r.answer], pushed: enc.pushed ?? 0, need: combat.encoreNeed(enc), hover: on === r.answer, dim: Boolean(on) && on !== r.answer, pulse, beat });
      hits.push(r);
    }
    g.restore();
  }

  function drawEnding(g) {
    if (!ending) return;
    const t = clock.time - ending.t0;
    if (t > ENDING_SEC[ending.answer]) { ending = null; return; }
    const font = B.ui.fontFamily;
    drawEncoreEnding(g, { ...ending, ...last, t, font });
    // さいごのひとことは、帯に残す
    g.save();
    g.globalAlpha = 1 - clamp01((t - (ENDING_SEC[ending.answer] - 0.3)) / 0.3);
    drawVoice(g, { font, name: ending.name, line: ending.line, shown: Math.ceil(t * CPS * 1.6), inner: '', innerK: 0, color: last.color, tail: last.head, fresh: Math.max(0, 1 - t / 0.5) });
    g.restore();
  }

  /** 答えが出た（combat の encoreEnd） */
  function encoreEnded({ answer, name, line }) {
    if (!last) return;
    const n = combat.p.stats?.encoreCount ?? 0;
    const [title, sub] = answer === 'accept' ? ['おかわり♡', `自分から……これで ${n + 1} 回め`] : answer === 'timeout' ? ['流された……', '答えられないまま、また'] : ['ふりきった', `我慢 ${combat.hs.mp.toLocaleString()} を、守った`];
    ending = { answer, name, line, t0: clock.time, title, sub };
    pull = 0;
  }

  /** その位置の答え（'accept'・'refuse'。無ければ null） */
  function encoreHitAt(x, y) {
    return hits.find((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h)?.answer ?? null;
  }

  return { encoreEnding: () => Boolean(ending), drawEncoreStage: drawStage, drawEncore, encoreEnded, encoreHitAt };
}
