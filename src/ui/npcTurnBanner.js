// File: src/ui/npcTurnBanner.js
// NPC が捕まっているあいだの「あなたの番」帯（2026-12-04）：NPC はリアルタイムで吸われ続ける（battle/combatAdventurer.adventurerUpdate）。
//   迷っているあいだにも吸われていくこと・いまは主人公の番であることを、画面の上のまん中に小さな帯で出す（主人公には重ねない）
//   ・見出し：動ける間は「♥ あなたの番」（番が戻った瞬間にハートが弾む・小さな音）。女の子たちが動いている間は「女の子たちの番……」
//   ・捕まっている子ごとに 1 行：吸われた割合のバー・残り（冒険者は秒・仲間はターン）・捧げの儀式（連れていかれる先・あと N ターン）
//   ・鼓動の音（npcTurnTick）：吸われるほど速く。動かずに迷っていると、さらに速く（idleSec をこえると、見出しの下に一言）
const IDLE_SEC = 2.5;
const MAX_ROWS = 3;

export function createNpcTurnBanner({ B, combat, audio, canAct, isTitle, isHidden = () => false }) {
  const st = { fade: 0, wasAct: false, pop: 0, idle: 0, tickT: 0.6, chimeAt: -9, time: 0, list: [] };

  function update(dt) {
    st.time += dt;
    const off = isTitle() || combat.bound || combat.defeated || isHidden();
    st.list = off ? [] : (combat.npcBindStatus?.() ?? []);
    const active = st.list.length > 0;
    st.fade = Math.max(0, Math.min(1, st.fade + (active ? dt * 4 : -dt * 3)));
    const act = active && canAct();
    if (act && !st.wasAct) {   // 番が戻ってきた
      st.pop = 1;
      st.idle = 0;
      if (st.time - st.chimeAt > 0.9) { st.chimeAt = st.time; audio.playSE('npcYourTurn', { gain: 0.5 }); }
    }
    st.wasAct = act;
    st.pop = Math.max(0, st.pop - dt * 3.5);
    st.idle = act ? st.idle + dt : 0;
    if (!active) { st.tickT = 0.6; return; }
    // 鼓動：いちばん吸われている子に合わせて速く。儀式・迷いで、さらに速く
    const k = Math.max(...st.list.map((r) => r.prog));
    const rite = st.list.some((r) => r.rite?.phase === 'rite');
    st.tickT -= dt;
    if (st.tickT <= 0) {
      st.tickT = (1.35 - 0.8 * k) * (rite ? 0.75 : 1) * (st.idle > IDLE_SEC ? 0.75 : 1);
      audio.playSE('npcTurnTick', { gain: 0.32 + 0.3 * k + (st.idle > IDLE_SEC ? 0.1 : 0), params: { k } });
    }
  }

  function draw(g) {
    if (st.fade <= 0.01 || !st.list.length) return;
    const font = B.ui.fontFamily;
    const lw = B.render.logicalWidth;
    const rows = st.list.slice(0, MAX_ROWS);
    const idle = st.idle > IDLE_SEC;
    const w = 470;
    const x = Math.round(lw / 2 + 80 - w / 2);   // 上のまん中（左上の HUD・右上のミニマップと重ならない）
    const y = 10;
    const rowH = 24;
    const h = 34 + rows.length * rowH + (idle ? 18 : 0) + 6;
    const act = st.wasAct;
    const beat = 0.5 + 0.5 * Math.sin(st.time * (4 + 6 * Math.max(...rows.map((r) => r.prog))));
    g.save();
    g.globalAlpha = st.fade;
    // 枠
    g.fillStyle = 'rgba(28, 4, 22, 0.78)';
    g.strokeStyle = act ? `rgba(255, 79, 163, ${0.6 + 0.4 * beat})` : 'rgba(180, 120, 170, 0.6)';
    g.lineWidth = 2 + 2 * st.pop;
    g.shadowColor = '#ff4fa3';
    g.shadowBlur = act ? 8 + 10 * st.pop : 0;
    roundRect(g, x, y, w, h, 10);
    g.fill();
    g.stroke();
    g.shadowBlur = 0;
    // 見出し
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    const hs = 1 + 0.35 * st.pop;
    g.save();
    g.translate(x + 22, y + 18);
    g.scale(hs, hs);
    g.font = `900 20px ${font}`;
    g.fillStyle = act ? '#ff4fa3' : '#b98ab0';
    g.fillText('♥', -8, 0);
    g.restore();
    g.font = `900 17px ${font}`;
    g.fillStyle = act ? '#ffe3f2' : '#c9a6c0';
    g.fillText(act ? 'あなたの番' : '女の子たちの番……', x + 38, y + 18);
    g.font = `600 12px ${font}`;
    g.fillStyle = '#ffb3d6';
    g.textAlign = 'right';
    g.fillText(act ? '動くまで、時間は待ってくれない' : '', x + w - 14, y + 18);
    // 行
    rows.forEach((r, i) => {
      const ry = y + 34 + i * rowH + rowH / 2;
      g.textAlign = 'left';
      g.font = `700 13px ${font}`;
      g.fillStyle = '#ffd6ec';
      g.fillText(clip(r.name, 7), x + 14, ry);
      if (r.absorb) { const nw = Math.min(g.measureText(clip(r.name, 7)).width, 80); g.font = `900 10px ${font}`; g.fillStyle = '#ff2d6a'; g.fillText(`吸収中・叩く×${r.absorb.hitsLeft}`, x + 14 + nw + 4, ry - 9); }
      // バー
      const bx = x + 118;
      const bw = 170;
      g.fillStyle = 'rgba(255, 255, 255, 0.12)';
      roundRect(g, bx, ry - 6, bw, 12, 6);
      g.fill();
      const grad = g.createLinearGradient(bx, 0, bx + bw, 0);
      grad.addColorStop(0, r.absorb ? '#c45cff' : '#ff9fd0');   // 吸収（2026-12-13）：紫から赤へ
      grad.addColorStop(1, '#ff2d6a');
      g.fillStyle = grad;
      roundRect(g, bx, ry - 6, Math.max(6, bw * r.prog), 12, 6);
      g.fill();
      g.font = `700 11px ${font}`;
      g.fillStyle = '#ffffff';
      g.textAlign = 'center';
      g.fillText(`${Math.round(r.prog * 100)}%`, bx + bw / 2, ry + 0.5);
      // 残り・儀式
      g.textAlign = 'left';
      g.font = `700 12px ${font}`;
      let t = r.absorb ? `吸収 あと約 ${r.sec} 秒` : r.lv != null ? `Lv${r.lv}・果てるまで約 ${r.sec ?? r.turns} 秒` : r.sec != null ? `あと約 ${r.sec} 秒` : `あと ${r.turns} ターン`;   // 仲間（2026-12-06）：レベルと、果てるまでのターン
      let c = r.absorb ? (beat > 0.5 ? '#ff2d6a' : '#ff9fd0') : '#ffd6ec';
      if (r.rite?.phase === 'rite') { t = r.riteLoss != null ? `捧げの絶頂まで ${r.rite.left}（Lv−${r.riteLoss}）` : `捧げまで あと ${r.rite.left} ターン`; c = beat > 0.5 ? '#ff2d6a' : '#ff7ab8'; }
      else if (r.rite) { t = `${r.rite.label}へ連行中`; c = '#ff7ab8'; }
      g.fillStyle = c;
      g.fillText(t, bx + bw + 12, ry);
    });
    if (idle) {
      g.textAlign = 'center';
      g.font = `600 12px ${font}`;
      g.fillStyle = `rgba(255, 159, 208, ${0.6 + 0.4 * beat})`;
      g.fillText('迷っているあいだにも、吸われていく……', x + w / 2, y + h - 14);
    }
    g.restore();
  }

  return { update, draw };
}

function clip(s, n) {
  return s.length > n ? `${s.slice(0, n)}…` : s;
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
