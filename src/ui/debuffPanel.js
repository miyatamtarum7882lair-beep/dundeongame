// 永続デバフの欄。負け癖（敵ごと）と耐性は、図鑑・メニューで確認する
import { CONDITIONS, STAGE5_NAMES, STATUSES } from '../data/conditioning.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';

const ALLY_NAMES = { mage: '魔法使い', priest: '僧侶' };
// 汎用デバフの 5 段階目（最終段階）の特別な名前
export const HABIT_STAGE5_NAMES = {
  fall: '腰砕けの常習',
  touch: '触れずにいられない手',
  beg: '命乞いの常連',
  ally_mage: '魔法使いを差し出す癖',
  ally_priest: '僧侶を差し出す癖',
  levelLeak: '零れ続ける経験',
  edge: '寸止め中毒',
  rubGaze: '見せつけの虜'
};
const DEEPEN_SEC = 2.4;
const deepened = new Map();   // デバフID → 深まった時刻（clock.time）

// 永続デバフが深まったことを、欄の演出で知らせる
export function markDebuffDeepen(id, time) {
  deepened.set(id, time);
}

// その瞬間に効いた（吸われた瞬間など）：一瞬強く光る。続けて効いているあいだは、光りっぱなし
const FIRE_SEC = 0.9;
const fired = new Map();   // デバフID → 効いた時刻（clock.time）
export function markDebuffFire(id, time) {
  const last = fired.get(id);
  if (last != null && time - last < 0.35) return;   // 毎フレーム来ても、光り直すのは少し間をあけて
  fired.set(id, time);
}

function parseHex(hex) {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mixHex(a, b, t) {
  const from = parseHex(a);
  const to = parseHex(b);
  return `rgb(${from.map((value, i) => Math.round(value + (to[i] - value) * t)).join(', ')})`;
}

// 永続デバフの詳細（カーソルを合わせたときに出す）。どう溜まるか・いまの効き目
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V'];
const pct = (v) => `${Math.round(v * 100)}%`;
import { stackedFallInfo } from '../battle/stackedFall.js';
import { groupCarves } from '../battle/debuffSynergy.js';
import { DUO_MARKS } from '../data/duoPlays.js';

export function debuffDesc(persistent, B, id, stage, max) {
  const H = B.habit;
  if (id.startsWith('cond:')) {
    const cid = id.slice(5);
    const def = CONDITIONS[cid];
    const C = B.conditioning;
    if (!def) return [];
    const src = ENEMIES_BY_ID[def.source]?.name ?? def.source;
    const st = STATUSES[def.onsetStatus];
    const lines = [
      `${src}の技を受けると溜まる蓄積デバフが、刻まれたもの（永続 ${ROMAN[stage] ?? stage}）`,
      `ゲージが ${pct((C.stageGainMul ?? 0) * stage)} 溜まりやすく、${(C.stageFloor ?? 0) * stage} より下がらない`,
      `発症すると「${st?.name ?? def.onsetStatus}」（${def.onsetTurns}ターン）。発症中は ${src}に吸われやすく、抜け出しにくい`
    ];
    if (stage >= 5) lines.push(`最終段階：MP がじわじわ漏れ、見せつけが ${C.stage5?.showOffMul ?? 2} 倍起こる`);
    return lines;
  }
  if (id === 'edge') {
    const st = persistent.debuffs.edgeHabit ?? { progress: 0, stage };
    const need = H.edgeNeedBase + H.edgeNeedPer * stage;
    return [
      '経験値が濃くなるほど溜まる',
      `焦らしが ${pct(H.edgeSecPer * stage)} 長く、MP が ${pct(H.edgeAtPer * stage)} 多くても焦らされ始め、焦らしの間 ${pct(H.edgeDensityPer * stage)} 濃くなりやすい`,
      stage < max ? `次の段まで：濃さ あと ${Math.max(0, Math.ceil(need - (st.progress ?? 0)))}` : '最終段階'
    ];
  }
  if (id === 'rubGaze') {
    const st = persistent.debuffs.rubGazeHabit ?? { progress: 0, stage };
    const need = H.rubGazeNeedBase + H.rubGazeNeedPer * stage;
    return [
      '擦り付け合いに見とれるほど溜まる',
      `見とれている間 経験値が ${pct(H.rubGazeDensityPer * stage)} 濃くなりやすく、MP が ${pct(H.rubGazeMpPer * stage)} 抜けやすく、ほかの子が ${pct(H.rubGazeLurePer * stage)} 速く寄ってくる`,
      stage < max ? `次の段まで：見とれる あと ${Math.max(0, Math.ceil(need - (st.progress ?? 0)))} 秒` : '最終段階'
    ];
  }
  if (id === 'levelLeak') return ['レベルが下がるたびに溜まる', `吸われる経験値 +${pct(H.levelLeakExpPerStage * stage)}`];
  if (id === 'touch') return ['チャームポイントに触れるたびに溜まる', 'いまは記録のみ（能力への影響はない）'];
  if (id === 'fall') return ['堕ちた記録', 'いまは記録のみ（能力への影響はない）'];
  if (id === 'beg') return ['命乞いをした記録', 'いまは記録のみ（能力への影響はない）'];
  if (id.startsWith('ally_')) return ['仲間が「カモ」として狙われていく記録', 'いまは記録のみ（能力への影響はない）'];
  return [];
}

export function collectDebuffs(persistent, B) {
  const d = persistent.debuffs;
  const H = B.habit;
  const list = [];
  // stage / max：ハートを重ねて、何段階までいったか見せる。最終段階（5）は特別な表示
  const push = (id, label, stage, max) => {
    if (!(stage > 0)) return;
    const final = stage >= 5 && stage >= max;
    const name = final && HABIT_STAGE5_NAMES[id] ? HABIT_STAGE5_NAMES[id] : label;
    list.push({ id, label: name, stage, max, final, strength: Math.min(1, stage / max), desc: debuffDesc(persistent, B, id, stage, max) });
  };

  // 敵ごとの負け癖は図鑑・回想部屋で、属性の耐性はメニューの「ステータス」で確認する（この欄には出さない）
  push('fall', '転倒癖', d.fallHabit.stage, H.fallMax);
  push('touch', '接触の記憶', d.touchHabit.stage, H.touchMax);
  push('beg', '命乞い癖', d.beggingHabit.stage, H.beggingMax);
  push('levelLeak', 'レベル漏れ癖', d.levelLeakHabit?.stage ?? 0, H.levelLeakMax);
  push('edge', '焦らさせ癖', d.edgeHabit?.stage ?? 0, H.edgeMax);
  push('rubGaze', '見とれ癖', d.rubGazeHabit?.stage ?? 0, H.rubGazeMax);
  for (const [id, stage] of Object.entries(d.allyTarget)) {
    push(`ally_${id}`, `${ALLY_NAMES[id] ?? id}狙われ癖`, stage, H.allyTargetMax);
  }
  // 蓄積デバフの永続段階（I〜V。V はその子ならではの名前）
  for (const [id, st] of Object.entries(persistent.conditioning ?? {})) {
    if (!CONDITIONS[id] || !(st?.stage > 0)) continue;
    push(`cond:${id}`, st.stage >= 5 ? (STAGE5_NAMES[id] ?? CONDITIONS[id].name) : CONDITIONS[id].name, st.stage, B.conditioning.maxStage);
  }
  // 連携行動の永続デバフ（battle/combatDuo.js）：両耳疼き など
  const DU = B.duo;
  for (const [id, stage] of Object.entries(d.duoMarks ?? {})) {
    const m = DUO_MARKS[id];
    if (!m || !(stage > 0) || !DU) continue;
    const parts = [...new Set(m.attrs)].map((a) => ({ mouth: '口', bust: '胸', hip: '尻', foot: '足', hand: '手' }[a] ?? a)).join('・');
    list.push({
      id: `duo:${id}`, label: m.label, stage, max: DU.maxStage, final: stage >= DU.maxStage, strength: Math.min(1, stage / DU.maxStage),
      desc: [m.desc, `${parts}の子に吸われる量 +${Math.round(DU.attrPer * stage * 100)}%`, `同じ連携を受けると、さらに +${Math.round(DU.samePer * stage * 100)}%`]
    });
  }
  // 女の子どうしの相乗効果（battle/debuffSynergy.js）：虜の名・系統の共鳴
  const S = B.debuffSynergy;
  if (S) {
    for (const g of Object.values(groupCarves(persistent))) {
      if (g.girls.length >= S.thrallAt) {
        list.push({
          id: `thrall:${g.id}`, label: `${g.name}の虜`, stage: Math.min(5, g.girls.length), max: 5, final: false, strength: Math.min(1, g.girls.length / 5),
          desc: [`${g.name}の ${g.girls.length} 人に刻まれた`, `${g.name}の子すべてが、吸う量 ×${S.thrallMul}`]
        });
      }
      if (g.count >= S.resonanceAt) {
        const add = Math.min(S.resonanceCap, S.resonancePer * (g.count - S.resonanceAt + 1));
        list.push({
          id: `resonance:${g.id}`, label: `共鳴：${g.name}`, stage: Math.min(5, g.count - S.resonanceAt + 1), max: 5, final: false, strength: Math.min(1, add / S.resonanceCap),
          desc: [`${g.name}から刻まれた永続デバフが ${g.count} 個、響き合っている`, `${g.name}の子が吸う量 +${Math.round(add * 100)}%`, '（重なる堕落の数には入らない）']
        });
      }
    }
  }
  // 重なる堕落：ここまでに並んだ永続デバフの数で深まる（吸われる経験値が大きくなる）
  if (B.stackedFall) {
    const sf = stackedFallInfo(persistent, B, list);
    if (sf.stage > 0) {
      list.push({
        id: 'stackedFall', label: sf.stage >= sf.max ? '底なしの堕落' : '重なる堕落', stage: sf.stage, max: sf.max, final: sf.stage >= sf.max,
        strength: sf.stage / sf.max,
        desc: [`永続デバフが ${sf.count} 個重なっている`, `吸われる経験値 ×${sf.mul}`, sf.next ? `あと ${sf.next - sf.count} 個で、さらに深まる` : 'これ以上は深まらない']
      });
    }
  }
  const sorted = list.sort((a, b) => (b.final - a.final) || (b.strength - a.strength));
  const max = B.debuffPanel.maxRows;
  return Number.isFinite(max) ? sorted.slice(0, max) : sorted;
}

function roundedRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.lineTo(x + w - r, y);
  g.quadraticCurveTo(x + w, y, x + w, y + r);
  g.lineTo(x + w, y + h - r);
  g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  g.lineTo(x + r, y + h);
  g.quadraticCurveTo(x, y + h, x, y + h - r);
  g.lineTo(x, y + r);
  g.quadraticCurveTo(x, y, x + r, y);
  g.closePath();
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

function drawHeartOutline(g, x, y, size, color) {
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
  g.strokeStyle = color;
  g.lineWidth = 1.6;
  g.stroke();
  g.restore();
}

// 軽いものは枠だけが透けて見え、重くなるほどピンクが濃くなり、縁から色がにじみ出す
// 永続デバフ1つ：小さな四角いアイコン。重いほど濃い紅のゼリー。名前の1文字目と、段階のハート（下に小さく）
function drawDebuffIcon(g, item, x, y, size, index, font, time, animate, active = false) {
  const w = size;
  const h = size;
  const s = item.strength;
  const t = animate ? time : 0;
  const fireAt = fired.get(item.id);
  const fireK = fireAt != null && time - fireAt >= 0 && time - fireAt <= FIRE_SEC ? 1 - (time - fireAt) / FIRE_SEC : 0;
  if (fireAt != null && time - fireAt > FIRE_SEC) fired.delete(item.id);
  const ease = s * s * (3 - 2 * s);
  const since = deepened.has(item.id) ? time - deepened.get(item.id) : Infinity;
  if (since > DEEPEN_SEC) deepened.delete(item.id);
  const hit = since >= 0 && since <= DEEPEN_SEC ? since / DEEPEN_SEC : null;

  g.save();
  if (hit !== null) {
    // 深まった瞬間：ふくらみ、光の輪が外へ広がる
    const pop = 1 + 0.3 * Math.max(0, 1 - since / 0.35) * Math.sin(Math.min(1, since / 0.35) * Math.PI);
    g.translate(x + w / 2, y + h / 2);
    g.scale(pop, pop);
    g.translate(-(x + w / 2), -(y + h / 2));
    g.save();
    g.globalAlpha = 0.8 * (1 - hit);
    g.strokeStyle = '#ff2d86';
    g.shadowColor = '#ff2d86';
    g.shadowBlur = 14;
    g.lineWidth = 2.5;
    const grow = 3 + 16 * (1 - Math.pow(1 - hit, 2));
    roundedRect(g, x - grow, y - grow, w + grow * 2, h + grow * 2, 8);
    g.stroke();
    g.restore();
  }
  // 最終段階（V）：金色がかった光の縁と、立ちのぼる小さなハート
  if (item.final) {
    const pulse = 0.5 + 0.5 * Math.sin(t * 3 + index);
    g.save();
    g.shadowColor = `rgba(255, 200, 120, ${(0.5 + 0.4 * pulse).toFixed(2)})`;
    g.shadowBlur = 8 + 8 * pulse;
    roundedRect(g, x - 1.5, y - 1.5, w + 3, h + 3, 7);
    g.lineWidth = 1.6;
    g.strokeStyle = `rgba(255, 214, 150, ${(0.7 + 0.3 * pulse).toFixed(2)})`;
    g.stroke();
    g.restore();
    const ph = (t * 0.6 + index * 0.13) % 1;
    g.save();
    g.globalAlpha = 0.7 * (1 - ph);
    drawHeart(g, x + w * 0.75, y - ph * 10, 5 + 2 * (1 - ph), '#ffb3d9');
    g.restore();
  }
  // 発動中：ピンクの光がゆっくり脈打つ（ずっと）。効いた瞬間：白く強く光り、輪が広がる
  if (active || fireK > 0) {
    const pulse = 0.5 + 0.5 * Math.sin(time * 6 + index);
    const k = Math.max(active ? 0.55 + 0.45 * pulse : 0, fireK);
    g.save();
    g.shadowColor = fireK > 0.5 ? '#ffffff' : '#ff4fb0';
    g.shadowBlur = 10 + 16 * k;
    g.globalAlpha = 0.5 + 0.5 * k;
    g.fillStyle = 'rgba(255, 79, 176, 0.35)';
    roundedRect(g, x - 3, y - 3, w + 6, h + 6, 8);
    g.fill();
    g.lineWidth = 2 + 1.5 * k;
    g.strokeStyle = fireK > 0 ? mixHex('#ff4fb0', '#ffffff', fireK) : '#ff7ac8';
    roundedRect(g, x - 2, y - 2, w + 4, h + 4, 8);
    g.stroke();
    g.restore();
    if (fireK > 0) {
      g.save();
      g.globalAlpha = 0.9 * fireK;
      g.strokeStyle = '#ffe3f2';
      g.shadowColor = '#ff2d86';
      g.shadowBlur = 12;
      g.lineWidth = 2;
      const grow = 2 + 14 * (1 - fireK);
      roundedRect(g, x - grow, y - grow, w + grow * 2, h + grow * 2, 9);
      g.stroke();
      g.restore();
    }
  }
  // 本体
  const top = item.final ? '#c2006b' : mixHex('#ff9cd0', '#e0007a', ease);
  const bottom = item.final ? '#3d0024' : mixHex('#ff7ab8', '#7a0040', ease);
  g.shadowColor = `rgba(255, 0, 140, ${(0.15 + 0.55 * ease).toFixed(2)})`;
  g.shadowBlur = 2 + 8 * ease;
  g.fillStyle = 'rgba(20, 8, 22, 0.8)';
  roundedRect(g, x, y, w, h, 6);
  g.fill();
  const gradient = g.createLinearGradient(x, y, x, y + h);
  gradient.addColorStop(0, top);
  gradient.addColorStop(1, bottom);
  g.globalAlpha = 0.25 + 0.7 * ease;
  g.fillStyle = gradient;
  roundedRect(g, x, y, w, h, 6);
  g.fill();
  g.shadowBlur = 0;
  // 重いものは、液面がゆっくり波打つ
  if (s > 0.35) {
    g.save();
    roundedRect(g, x, y, w, h, 6);
    g.clip();
    g.globalAlpha = 0.25 + 0.45 * ease;
    g.fillStyle = mixHex('#ff4fa3', '#b0005a', ease);
    g.beginPath();
    const level = y + h * (0.6 - 0.35 * ease);
    g.moveTo(x, y + h);
    for (let px = 0; px <= w; px += 4) g.lineTo(x + px, level + Math.sin(px * 0.2 + t * 2.2 + index) * (1 + 1.5 * ease));
    g.lineTo(x + w, y + h);
    g.closePath();
    g.fill();
    g.restore();
  }
  // 枠
  g.globalAlpha = 0.45 + 0.55 * ease;
  g.lineWidth = 1 + 1.2 * ease;
  g.strokeStyle = item.final ? '#ffd696' : mixHex('#ffc2e0', '#ff2d8f', ease);
  roundedRect(g, x, y, w, h, 6);
  g.stroke();
  // 効いた瞬間の照り
  if (fireK > 0) {
    g.globalAlpha = 0.45 * fireK;
    g.fillStyle = '#ffe3f2';
    roundedRect(g, x, y, w, h, 6);
    g.fill();
  }
  // 深まった瞬間の白い照り
  if (hit !== null && since < 0.6) {
    g.globalAlpha = 0.55 * (1 - since / 0.6);
    g.fillStyle = '#ffe3f2';
    roundedRect(g, x, y, w, h, 6);
    g.fill();
  }
  // 名前の1文字目
  g.globalAlpha = 1;
  g.font = `bold ${Math.round(size * 0.46)}px ${font}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.lineWidth = 2.5;
  g.strokeStyle = 'rgba(40, 6, 28, 0.85)';
  const glyph = String(item.label ?? '').replace(/^♥/, '').slice(0, 1);
  g.strokeText(glyph, x + w / 2, y + h * 0.42);
  g.fillStyle = item.final ? '#ffe6c4' : '#fff0fa';
  g.fillText(glyph, x + w / 2, y + h * 0.42);
  // 段階：下に小さなハートを並べる（まだの段階は薄い輪郭）
  const max = Math.max(1, item.max ?? 5);
  const stage = Math.min(max, item.stage ?? Math.ceil(s * max));
  const hs = Math.max(3, size * 0.16);
  const step = Math.min(hs * 1.05, (w - 6) / max);
  const hx0 = x + w / 2 - ((max - 1) * step) / 2;
  const hy = y + h - hs * 0.9 - 1;
  for (let i = 0; i < max; i += 1) {
    if (i >= stage) {
      drawHeartOutline(g, hx0 + i * step, hy, hs * 0.9, 'rgba(255, 214, 236, 0.5)');
      continue;
    }
    const col = item.final ? (i === max - 1 ? '#ffffff' : '#ff6fb5') : mixHex('#ffd6ec', '#ff6fb5', (i + 1) / max);
    drawHeart(g, hx0 + i * step, hy, hs, col);
  }
  g.restore();
}

/**
 * 永続デバフの欄（右上）。アイコンで並べる。数に上限なし（多ければ下へ行を足す）
 * @returns {{x:number,y:number,w:number,h:number,item:object}[]} カーソルの当たり判定
 */
export function drawDebuffPanel(g, persistent, B, { top = 24, time = 0, animate = true, active = null } = {}) {
  const hits = [];
  const items = collectDebuffs(persistent, B);
  if (items.length === 0) return hits;
  const cfg = B.debuffPanel;
  const size = cfg.iconSize;
  const gap = cfg.iconGap;
  const right = B.render.logicalWidth - 16;
  const font = B.ui.fontFamily;
  items.forEach((item, index) => {
    const col = index % cfg.perRow;
    const row = Math.floor(index / cfg.perRow);
    const x = right - size - col * (size + gap);
    const y = top + row * (size + gap);
    hits.push({ x, y, w: size, h: size, item });
    drawDebuffIcon(g, item, x, y, size, index, font, time, animate, Boolean(active?.has(item.id)));
  });
  return hits;
}

/** アイコンの欄の幅（右下の状態アイコンも、この幅に収める） */
export function debuffPanelWidth(B) {
  const c = B.debuffPanel;
  return c.perRow * c.iconSize + (c.perRow - 1) * c.iconGap;
}
