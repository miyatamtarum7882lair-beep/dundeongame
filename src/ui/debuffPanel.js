// 永続デバフの欄：「◯◯に弱い」（data/weaknesses.js・battle/weakness.js）。上限は無く、弱さ（%）で並ぶ
import { listWeaknesses, globalWeakMul, weakTotal } from '../battle/weakness.js';
import { listMarks } from '../battle/defeatMarks.js';
import { COMBO_BY_ID2 } from '../data/girlCombos.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { onGpuReset } from './gpuReset.js';   // 2026-12-18：GPU が戻ったら、覚えた絵を捨てる
import { round1 } from '../core/util.js';

const deepened = new Map();   // デバフID → 深まった時刻（clock.time）

// 永続デバフが深まったことを、欄の演出で知らせる
export function markDebuffDeepen(id, time) {
  deepened.set(id, time);
  panelVer += 1;
}

// その瞬間に効いた（吸われた瞬間など）：一瞬強く光る。続けて効いているあいだは、光りっぱなし
const fired = new Map();   // デバフID → 効いた時刻（clock.time）
export function markDebuffFire(id, time) {
  const last = fired.get(id);
  if (last != null && time - last < 0.35) return;   // 毎フレーム来ても、光り直すのは少し間をあけて
  fired.set(id, time);
  panelVer += 1;
}
let panelVer = 0;   // 演出の印が変わった回数（覚えた欄の絵を、すぐ描き直す）

// 永続デバフの詳細（カーソルを合わせたときに出す）。何が増えるか・どう付くか
export function debuffDesc(persistent, B, w) {
  const W = B.weakness;
  if (w.special) return [`【専用】${w.desc} +${round1(w.pct)}%`, `${w.from}で刻まれた`];
  return [
    `${w.desc} +${round1(w.pct)}%`,
    `${W.step}% ごとに、すべてのドレインも +${W.globalPer}%`
  ];
}

/** 欄に並べるもの。stage：弱さを step ごとの段に直したもの（ハートの数）。上限は無い */
export function collectDebuffs(persistent, B) {
  const W = B.weakness;
  // 2026-11-24：ハート 1 つ = step%。端数はハートが下から満ちる（+1% なら 7 分の 1）。5 つを超えたら、周回（×2・×3）
  const hearts = (pct) => {
    const units = pct / W.step;
    const full = Math.floor(units + 1e-9);
    const part = units - full;
    const lap = Math.floor(full / 5);
    const inLap = full - lap * 5;
    if (inLap === 0 && part < 1e-6 && lap > 0) return { stage: 5, partial: 0, lap };
    return { stage: inLap, partial: part, lap: lap > 0 ? lap + 1 : 0 };
  };
  const list = listWeaknesses(persistent).filter((w) => !w.special).map((w) => {
    const h = hearts(w.pct);
    return {
      id: `weak:${w.id}`, weakId: w.id, label: `${w.label} +${round1(w.pct)}%`, glyph: w.icon, pct: w.pct, stage: h.stage, partial: h.partial, lap: h.lap, max: 5, final: false,
      strength: Math.min(1, w.pct / (W.step * 10)), color: w.color, desc: debuffDesc(persistent, B, w)
    };
  });
  // すべてのドレインの倍率（弱さの合計で決まる）
  const total = weakTotal(persistent);
  if (total > 0) {
    const mul = globalWeakMul(persistent, B);
    list.push({
      id: 'weakAll', glyph: '全', label: `すべてのドレイン +${round1((mul - 1) * 100)}%`, stage: Math.min(5, Math.max(1, Math.round(total / W.step))), max: 5, final: false,
      strength: Math.min(1, (mul - 1) * 2), desc: [`永続デバフの合計 ${round1(total)}%`, `${W.step}% ごとに +${W.globalPer}%`]
    });
  }
  const sorted = list.sort((a, b) => (b.strength - a.strength));
  const max = B.debuffPanel.maxRows;
  const out = Number.isFinite(max) ? sorted.slice(0, max) : sorted;
  // イベントの専用デバフ：いちばん前に、特別な枠で
  const specials = listWeaknesses(persistent).filter((w) => w.special).map((w) => ({
    id: `weak:${w.id}`, weakId: w.id, label: `【専用】${w.label} +${round1(w.pct)}%`, glyph: w.icon, pct: w.pct, special: true, color: w.color, strength: 1, desc: debuffDesc(persistent, B, w)
  }));
  // 負けの証（2026-11-27）：専用デバフと同じ、特別な枠で
  const marks = listMarks(persistent).map((m) => ({
    id: `mark:${m.id}`, markId: m.id, label: `証・${m.def.debuff.name}${m.stacks > 1 ? ` ×${m.stacks}` : ''}`, glyph: m.def.icon, special: true, color: m.def.color, strength: 1,
    desc: [m.def.text, m.def.debuff.desc]
  }));
  // その組の癖（2026-11-28。battle/combatGirlCombo.js）：組の専用イベントで果てるたびに 1 段（5 段まで）。段ごとに、その組の技が強くなる
  const G = B.girlCombo ?? {};
  const combos = Object.entries(persistent.debuffs?.comboMarks ?? {}).filter(([id, n]) => n > 0 && COMBO_BY_ID2[id]).map(([id, n]) => {
    const E = COMBO_BY_ID2[id];
    const names = E.members.map((m) => ENEMIES_BY_ID[m]?.name ?? m).join('・');
    return {
      id: `combo:${id}`, comboId: id, label: `組の癖・${E.mark}`, glyph: E.members.length >= 3 ? '③' : '組', stage: Math.min(5, n), partial: 0, lap: 0, max: G.markMax ?? 5, final: n >= (G.markMax ?? 5),
      color: '#ff4fa3', strength: Math.min(1, n / 5),
      desc: [`「${E.name}」（${names}）の組み合わせ技 +${Math.round((G.markPer ?? 0.2) * n * 100)}%`, `${n} / ${G.markMax ?? 5} 段`, '敵のデータを消すと、いっしょに消える']
    };
  });
  return [...marks, ...specials, ...combos, ...out];
}

function drawHeart(g, x, y, size, color) {
  g.save();
  g.translate(x, y);
  g.scale(size / 18, size / 18);
  g.beginPath();
  g.moveTo(0, 7);
  g.bezierCurveTo(-2, 5, -9, 0, -9, -4);
  g.bezierCurveTo(-9, -10, -2, -11, 0, -5);
  g.bezierCurveTo(2, -11, 9, -10, 9, -4);
  g.bezierCurveTo(9, 0, 2, 5, 0, 7);
  g.closePath();
  g.shadowColor = 'rgba(255, 40, 175, 0.65)';
  g.shadowBlur = 4;
  g.fillStyle = color;
  g.fill();
  g.shadowBlur = 0;
  g.strokeStyle = 'rgba(255, 235, 248, 0.68)';
  g.lineWidth = 0.8;
  g.stroke();
  g.restore();
}

// 軽いものは枠だけが透けて見え、重くなるほどピンクが濃くなり、縁から色がにじみ出す
// 永続デバフ1つ：小さな四角いアイコン。重いほど濃い紅のゼリー。名前の1文字目と、段階のハート（下に小さく）

/** アイコンの欄の幅（右下の状態アイコンも、この幅に収める） */
export function debuffPanelWidth(B) {
  const c = B.debuffPanel;
  return c.perRow * c.iconSize + (c.perRow - 1) * c.iconGap;
}

const panelCache = { cv: null, sig: '', q: -1, hits: [] };
onGpuReset(() => { panelCache.sig = ''; panelCache.q = -1; });
