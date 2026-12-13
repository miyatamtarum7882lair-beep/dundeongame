// File: src/ui/adventurerLabels.js
// 冒険者（味方の NPC）の足元の表示（高解像度層）。名前・レベルと、残りの精（吸われるほど減る水色のバー）。
// 捕まっているときは「捕まっている！」、吸い尽くされたら「空っぽ」。
import { clamp01 } from '../core/util.js';
import { COMPANIONS, kegareStage } from '../data/companions.js';
import { LEWD_ALLIES, LEWD_ALLY_IDS } from '../data/lewdAllies.js';
import { viewZoom } from './viewZoom.js';

/** 見られている目（2026-12-04）：主人公が捕まっている・果てているのを、仲間が見ている。仲間の頭の上に（主人公の上には出さない） */
function drawWatchEye(g, x, y, color, time) {
  const open = 0.55 + 0.45 * Math.abs(Math.sin(time * 1.3));   // ゆっくり、まばたき
  const w = 15;
  const h = 8 * open;
  g.save();
  g.globalAlpha = 0.92;
  g.fillStyle = 'rgba(30, 8, 28, 0.78)';
  g.beginPath();
  g.ellipse(x, y, w + 5, 12, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = color;
  g.lineWidth = 2;
  g.stroke();
  g.fillStyle = '#fff6fb';
  g.beginPath();
  g.moveTo(x - w, y);
  g.quadraticCurveTo(x, y - h * 1.6, x + w, y);
  g.quadraticCurveTo(x, y + h * 1.6, x - w, y);
  g.fill();
  g.fillStyle = '#ff4fa3';
  g.beginPath();
  g.arc(x, y, Math.max(1.5, 4.5 * open), 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#2a0d24';
  g.beginPath();
  g.arc(x, y, Math.max(1, 2 * open), 0, Math.PI * 2);
  g.fill();
  g.restore();
}

/** 穢れの見た目（2026-12-04）：染まりかけから、ピンクの小さなハートが、ふわっと立ちのぼる */
function drawKegareHearts(g, x, y, k, color, time, seed) {
  const n = k >= 80 ? 4 : k >= 60 ? 3 : 2;
  g.save();
  g.font = 'bold 12px sans-serif';
  g.textAlign = 'center';
  for (let i = 0; i < n; i++) {
    const p = (time * 0.35 + i / n + seed * 0.13) % 1;
    g.globalAlpha = Math.sin(p * Math.PI) * (k >= 80 ? 0.85 : 0.6);
    g.fillStyle = i % 2 ? '#ff9fd0' : color;
    g.fillText('♥', x + Math.sin((p + i) * 6.3) * 14 + (i - (n - 1) / 2) * 10, y - 40 - p * 60);
  }
  g.restore();
}

// view.advOverlays は DungeonView.draw が作る（各冒険者の足元の画面座標）
export function drawAdventurerLabels(g, view, B, time = 0) {
  const list = view.advOverlays ?? [];
  if (!list.length) return;
  g.save();
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.lineJoin = 'round';
  g.lineWidth = 3;
  for (const o of list) {
    const u = o.unit;
    const st = u.adv;
    if (!st) continue;
    if (st.lewdAlly) {   // エロ味方（2026-12-10）：その子の色の輪と名札だけ（精のゲージ・助ける条件は無い）
      const LA = LEWD_ALLIES[st.lewdAlly] ?? LEWD_ALLIES.maidAlly;
      g.save();
      g.globalAlpha = 0.7 + 0.15 * Math.sin(time * 1.6);
      g.strokeStyle = LA.ring;
      g.lineWidth = 3;
      g.beginPath();
      g.ellipse(o.x, o.y - 6, 26, 9, 0, 0, Math.PI * 2);
      g.stroke();
      g.restore();
      // 3 人が並ぶと名札が重なるので、子ごとに段をずらし、短く（2026-12-10）
      const text = `♥ ${LA.short ?? u.name}${st.rubbing ? '・こすり合わせ中' : ''}`;
      const ty = Math.round(o.y + 4) + 18 + 14 * Math.max(0, LEWD_ALLY_IDS.indexOf(st.lewdAlly));
      g.font = `bold 12px ${B.ui.fontFamily}`;
      g.strokeStyle = 'rgba(0, 0, 0, 0.85)';
      g.strokeText(text, o.x, ty);
      g.fillStyle = LA.color;
      g.fillText(text, o.x, ty);
      continue;
    }
    // 足元の下に出す（隣の敵の頭上の表示と重ならないように）
    const bw = 52;
    const bx = Math.round(o.x - bw / 2);
    const by = Math.round(o.y + 4);
    const caught = st.binders.length > 0 && !(st.down > 0);
    const comp = st.companion ? COMPANIONS[st.companion] : null;   // 仲間（2026-12-03）：敵と見分けがつくよう、その子の色の名札と、足もとの輪
    if (comp) {
      const kv = view.kegareOf?.(st.companion) ?? 0;
      if (kv >= 40 && !caught) drawKegareHearts(g, o.x, o.y, kv, kegareStage(kv).color, time, u.id ?? 0);
      if (view.watchingOf?.(u)) drawWatchEye(g, o.x, o.y - 128 * viewZoom.k, comp.ring, time);
      g.save();
      g.globalAlpha = 0.75 + 0.2 * Math.sin(time * 3);
      g.strokeStyle = caught ? '#ff4fa3' : kv >= 60 ? kegareStage(kv).color : comp.ring;
      g.lineWidth = 3;
      g.beginPath();
      g.ellipse(o.x, o.y - 6, 26, 9, 0, 0, Math.PI * 2);
      g.stroke();
      g.restore();
    }
    // 残りの精
    g.fillStyle = 'rgba(0, 0, 0, 0.65)';
    g.fillRect(bx - 1, by - 1, bw + 2, 6);
    const pulse = caught ? 0.6 + 0.4 * Math.sin(time * 8) : 1;
    g.globalAlpha = pulse;
    g.fillStyle = caught ? '#ff9fd0' : '#9fe3ff';
    g.fillRect(bx, by, bw * clamp01(st.vigor), 4);
    g.globalAlpha = 1;

    const lv = Math.max(1, Math.round(st.level0 * st.vigor));
    const text = comp ? `◆ ${u.name} Lv${Math.max(1, st.level0 ?? 1)}` : `${u.name} Lv${lv}`;   // 仲間：果てるたびに下がる（2026-12-03）
    g.font = `bold 13px ${B.ui.fontFamily}`;
    g.strokeStyle = 'rgba(0, 0, 0, 0.85)';
    g.strokeText(text, o.x, by + 18);
    g.fillStyle = comp ? comp.color : st.def.sex === 'girl' ? '#ffd6ec' : '#d6f2ff';
    g.fillText(text, o.x, by + 18);

    // 助ける条件の表示：捕まっている → 吸っている子を叩く／狙われている → 追い払う／そばに来て → 安心まで あと N ターン
    const R = B.adventurer.rescue;
    const left = Math.max(1, R.safeTurns - (st.safe ?? 0));
    const ab = st.absorb;   // 吸収されている（2026-12-02）
    const kg = comp ? kegareStage(view.kegareOf?.(st.companion) ?? 0) : null;   // 穢れの段（2026-12-03）
    const tag = comp ? (caught ? [st.rescue ? `取り戻して！（儀式 あと ${st.binders.find((b) => b.rescueRitual)?.rescueRitual.left ?? '?'} ターン・さらった子を叩く）` : 'さらわれる！（吸っている子を叩くと放す）', '#ff4fa3'] : st.stun > 0 ? ['ふらふら', '#ffffff'] : kg && kg.at > 0 ? [`穢れ：${kg.label}`, kg.color] : null)
      : ab ? [`吸収されている！（${ab.by?.name ?? '吸っている子'}を あと ${Math.max(1, (B.npcAbsorb?.breakHits ?? 3) - ab.hits)} 回叩けば止まる）`, '#ff2d6a']   // 2026-12-13：残りの秒は頭上の表示（ui/npcBindView.js）
      : st.down > 0 ? ['空っぽ……', '#c9a6ff']
      : caught ? [`捕まっている！（${st.binders[0]?.name ?? '吸っている子'}を叩くと放す）`, '#ff4fa3']   // 2026-12-13：だれを叩けばいいか、名前で
        : st.stun > 0 ? ['ふらふら', '#ffffff']
          : st.danger && st.threatNear ? ['助けて！（まわりの女の子を追い払って）', '#ffb36b']
            : st.danger && !st.heroNear ? [`そばに来て……（${R.rescueRange} マス以内）`, '#9fe3ff']
              : st.danger ? [`安心まで あと ${left} ターン`, '#9fffb8'] : null;
    if (tag) {
      g.font = `bold 12px ${B.ui.fontFamily}`;
      g.strokeText(tag[0], o.x, by + 34);
      g.fillStyle = tag[1];
      g.fillText(tag[0], o.x, by + 34);
    }
  }
  g.restore();
}
