// File: src/ui/overlays/heroMarks.js
// 主人公・女の子にかさねる印：頭の上の札・吸われる光・付けられ物・耳の鍵・二人の絆
import { FORCED_GEAR } from '../../data/forcedGear.js';
import { heartPath, hexA } from './shapes.js';

const DRAIN_GLOW_SEC = 2.2;

/** 主人公・女の子にかさねる印：頭の上の札・吸われる光・付けられ物・耳の鍵・二人の絆 */
export function createHeroMarks({ battleFx, B, save, combat, exploration, clock, isTitle }) {
  // 主人公の頭の上の札（2026-11-23。data/stage1Rework.js の HERO_BADGES）：女の子の内部値（唇の印・カモ度・審判まで など）
  function drawHeroBadges(g) {
    if (isTitle() || !exploration.map || exploration.base) return;
    const run = save.currentRun;
    const meters = run.girlMeters ?? {};
    // 2026-12-15：女の子の内部値（安心・カモ度・とろけ など）の札は出さない。宣言・付けられ物・封印だけ
    const list = [];
    // 果てる宣言（メイドさん など）：あと何回か・抗った回数を、いちばん上に
    const d = combat.declare;
    if (d) list.unshift({ label: '宣言', color: d.color ?? '#9fe3ff', count: true, declare: d, max: () => d.max });
    // 付けられ物（デメリット装備。2026-12-02）：付けられているあいだ、いつも札を出す
    const gears = (run.relics ?? []).filter((r) => r.forced && FORCED_GEAR[r.id]);
    if (gears.length) list.unshift({ label: '付けられ物', color: '#ff4f6a', gear: gears, max: () => 1 });
    const sealLeft = combat.heroSealed?.() ?? 0;   // お尻の封印
    if (sealLeft) list.unshift({ label: '封印', color: run.heroSeal.color ?? '#7755ff', seal: { left: sealLeft, items: run.heroSeal.items }, max: () => sealLeft });
    if (!list.length) return;
    const hero = exploration.hero;
    const T = B.tile.size;
    const top = battleFx.toScreen(combat.body(hero).x, combat.feetY(hero) - T * 1.55);
    g.save();
    g.font = `bold 13px ${B.ui.fontFamily}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    list.slice(0, 4).forEach((b, i) => {
      const v = b.gear ? 1 : b.declare ? b.declare.left : b.seal ? b.seal.left : meters[b.key] ?? 0;
      const max = b.max(B);
      const full = b.gear ? true : b.seal ? true : b.declare ? v <= 1 : b.countdown ? v <= 1 : v >= max;
      const text = b.gear ? `⛓ ${b.gear.map((r) => FORCED_GEAR[r.id].icon + FORCED_GEAR[r.id].name).join('・')}` : b.seal ? `🔒 封印：${b.seal.items ? 'スキル・アイテム' : 'スキル'}（あと ${v}）` : b.declare ? `宣言：あと ${v} 回（抗い ${b.declare.resist}/${b.declare.need}）` : b.count ? `${b.label} ${Math.floor(v)}${b.countdown ? '' : `/${max}`}` : full && b.full ? b.full : `${b.label} ${Math.round(v)}`;
      const w = Math.max(70, g.measureText(text).width + 18);
      const x = top.x - w / 2;
      const y = top.y - 22 * (i + 1);
      const pulse = full ? 0.6 + 0.4 * Math.sin(clock.time * 6) : 1;
      g.globalAlpha = 0.9;
      g.fillStyle = 'rgba(24, 8, 30, 0.82)';
      g.beginPath();
      g.roundRect?.(x, y - 9, w, 18, 9);
      g.fill();
      g.strokeStyle = b.color;
      g.lineWidth = full ? 2.5 : 1.5;
      g.globalAlpha = pulse;
      g.stroke();
      // 満ちぐあい（数えるものは、残りの少なさ）
      const k = b.countdown || b.declare ? 1 - v / max : Math.min(1, v / max);
      g.globalAlpha = 0.35;
      g.fillStyle = b.color;
      g.fillRect(x + 3, y + 5, (w - 6) * k, 2);
      g.globalAlpha = 1;
      g.fillStyle = full ? b.color : '#ffe9f4';
      g.fillText(text, top.x, y);
    });
    g.restore();
  }

  /**
   * 付けた子の印（2026-12-02）：付けられ物を付けた子の頭の上に「⛓ 倒すと外れる」。首輪とリードは、その子まで紐を描く
   */
  /**
   * 吸った子の合図（2026-12-20。参考用です：吸っている瞬間、目が光って、舌なめずり。体から、色のついた気が、立ちのぼる）。
   *   経験値を吸った子（combat の 'enemyExperience'）の、目もとに光・体から桃色の気とハート・頭の横に「ぺろっ」。2 秒ほどで消える。続けて吸うと、のびる。
   *   主人公は覆わない（その子の体の上だけ）。画面は揺らさない・点滅させない
   */
  const drainGlow = new Map();   // 子 → { t0（始まった時刻）, until, big, lick（ぺろっ、を出した時刻） }

  function noteDrain(u, big = false) {
    if (!u) return;
    const now = clock.time;
    const cur = drainGlow.get(u);
    if (cur && cur.until > now) { cur.until = now + DRAIN_GLOW_SEC; cur.big ||= big; return; }
    drainGlow.set(u, { t0: now, until: now + DRAIN_GLOW_SEC, big, seed: Math.random() * 10 });
  }

  function drawDrainGlow(g) {
    if (!drainGlow.size) return;
    if (isTitle() || !exploration.map) { drainGlow.clear(); return; }
    const now = clock.time;
    g.save();
    for (const [u, s] of drainGlow) {
      if (s.until <= now || !exploration.units.includes(u) || !(u.hp > 0)) { drainGlow.delete(u); continue; }
      if (u.cloaked || !exploration.map.isVisible(u.tx, u.ty)) continue;
      const age = now - s.t0;
      const k = Math.min(1, age / 0.25) * Math.min(1, (s.until - now) / 0.6);
      const body = battleFx.toScreen(combat.body(u).x, combat.body(u).y);
      const head = battleFx.toScreen(combat.body(u).x, combat.head(u).y);
      const h = Math.max(24, body.y - head.y);
      const col = combat.theme?.(u)?.main ?? '#ff7ac0';
      // 立ちのぼる気：体の両わきから、ゆらゆらと、頭の上へ
      g.lineCap = 'round';
      const n = s.big ? 7 : 5;
      for (let i = 0; i < n; i++) {
        const ph = (now * 0.55 + i / n + s.seed) % 1;
        const side = i % 2 ? 1 : -1;
        const bx = body.x + side * h * (0.28 + 0.22 * ((i * 0.37) % 1));
        const y0 = body.y + h * 0.5 - ph * h * 2.1;
        const len = h * 0.42;
        g.globalAlpha = k * 0.85 * Math.sin(Math.PI * ph);
        g.strokeStyle = i % 3 ? hexA(col, 0.95) : 'rgba(255, 236, 246, 0.95)';
        g.shadowColor = col;
        g.shadowBlur = 6;
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(bx + Math.sin(now * 3 + i) * 3, y0);
        g.quadraticCurveTo(bx + side * 5 + Math.sin(now * 3 + i + 1) * 4, y0 - len * 0.5, bx + Math.sin(now * 3 + i + 2) * 3, y0 - len);
        g.stroke();
      }
      g.shadowBlur = 0;
      // 小さなハートが、体から上へ
      for (let i = 0; i < 4; i++) {
        const ph = (now * 0.7 + i / 4 + s.seed * 0.3) % 1;
        g.globalAlpha = k * 0.85 * Math.sin(Math.PI * ph);
        g.fillStyle = i % 2 ? '#ffd6ea' : col;
        heartPath(g, body.x + Math.sin(i * 2.4 + s.seed) * h * 0.4 + Math.sin(now * 2 + i) * 3, body.y - ph * h * 1.9, 3.2 + (s.big ? 1 : 0));
        g.fill();
      }
      // 目もとの光：吸いはじめの 1.2 秒。きらっ、と 2 つ
      const eye = Math.max(0, 1 - age / 1.2);
      if (eye > 0.01) {
        const ey = head.y + h * 0.26;
        const r = (3.5 + 2.5 * Math.sin(Math.min(1, age / 0.3) * Math.PI)) * (s.big ? 1.25 : 1);
        g.globalAlpha = k * eye;
        g.shadowColor = col;
        g.shadowBlur = 8;
        for (const ex of [head.x - h * 0.09, head.x + h * 0.09]) {
          // 色のついた光の玉の上に、白いきらめき（白い髪・明るい肌の上でも見えるように）
          const halo = g.createRadialGradient(ex, ey, 0, ex, ey, r * 1.7);
          halo.addColorStop(0, hexA(col, 0.85));
          halo.addColorStop(1, hexA(col, 0));
          g.fillStyle = halo;
          g.beginPath();
          g.arc(ex, ey, r * 1.7, 0, Math.PI * 2);
          g.fill();
          g.fillStyle = '#ffffff';
          g.beginPath();
          g.moveTo(ex, ey - r * 2);
          g.quadraticCurveTo(ex, ey, ex + r * 2, ey);
          g.quadraticCurveTo(ex, ey, ex, ey + r * 2);
          g.quadraticCurveTo(ex, ey, ex - r * 2, ey);
          g.quadraticCurveTo(ex, ey, ex, ey - r * 2);
          g.fill();
        }
        g.shadowBlur = 0;
      }
      // 舌なめずり：頭の横に「ぺろっ」
      if (age > 0.25 && age < 1.5) {
        const u2 = (age - 0.25) / 1.25;
        g.globalAlpha = k * Math.min(1, u2 * 5) * Math.min(1, (1 - u2) * 3);
        g.font = `bold ${s.big ? 15 : 13}px ${B.ui.fontFamily}`;
        g.textAlign = 'left';
        g.textBaseline = 'middle';
        g.lineWidth = 3;
        g.strokeStyle = 'rgba(70, 10, 45, 0.85)';
        const tx = head.x + h * 0.34;
        const ty = head.y + h * 0.3 - u2 * 6;
        g.strokeText('ぺろっ♥', tx, ty);
        g.fillStyle = '#ffd6ea';
        g.fillText('ぺろっ♥', tx, ty);
      }
    }
    g.restore();
  }

  function drawGearOwners(g) {
    if (isTitle() || !exploration.map || exploration.base) return;
    const gears = (save.currentRun.relics ?? []).filter((r) => r.forced && FORCED_GEAR[r.id]);
    if (!gears.length) return;
    const hero = exploration.hero;
    const t = clock.time;
    g.save();
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const byOwner = new Map();
    for (const r of gears) byOwner.set(r.by, [...(byOwner.get(r.by) ?? []), r]);
    for (const [id, list] of byOwner) {
      const u = exploration.units.find((x) => x.id === id && x.hp > 0);
      if (!u || !exploration.map.isVisible(u.tx, u.ty)) continue;
      const head = battleFx.toScreen(combat.body(u).x, combat.head(u).y - 58);
      const text = `⛓ ${list.map((r) => FORCED_GEAR[r.id].icon).join('')} 倒すと外れる`;
      g.font = `bold 12px ${B.ui.fontFamily}`;
      const w = g.measureText(text).width + 14;
      g.globalAlpha = 0.92;
      g.fillStyle = 'rgba(60, 6, 20, 0.88)';
      g.beginPath();
      g.roundRect(head.x - w / 2, head.y - 9, w, 18, 9);
      g.fill();
      g.strokeStyle = '#ff4f6a';
      g.lineWidth = 1.5;
      g.stroke();
      g.globalAlpha = 1;
      g.fillStyle = '#ffd6e0';
      g.fillText(text, head.x, head.y);
      // 首輪とリード：主人公の首から、その子の手まで、たるんだ紐
      if (list.some((r) => FORCED_GEAR[r.id].eff?.leash) && hero) {
        const a = battleFx.toScreen(combat.body(hero).x, combat.head(hero).y + 22);
        const b2 = battleFx.toScreen(combat.body(u).x, combat.body(u).y - 10);
        const sag = 30 + 6 * Math.sin(t * 2);
        g.strokeStyle = 'rgba(255, 79, 106, 0.85)';
        g.lineWidth = 2.5;
        g.setLineDash([6, 4]);
        g.beginPath();
        g.moveTo(a.x, a.y);
        g.quadraticCurveTo((a.x + b2.x) / 2, (a.y + b2.y) / 2 + sag, b2.x, b2.y);
        g.stroke();
        g.setLineDash([]);
      }
    }
    g.restore();
  }

  // 敵どうしの絆：二人の間に、ハートのゲージと残り秒数。完遂した二人は、ハートの糸でつながって見える
  /**
   * 耳拘束（2026-11-28。battle/combatEarLock.js）：吸い付いている子に、ひと目で分かる演出。
   *   足もとの脈打つ輪・体を包む光・唇から主人公の耳へ流れるハートの鎖・頭の上の札（どちらの耳か・振りほどきの進み）。
   *   主人公の耳の側には、脈打つハート。我慢が尽きていれば、主人公の頭の上に「耳キスで果てるまで あと N 秒」
   */
  function drawEarLocks(g) {
    const locks = combat.earLocks?.() ?? [];
    if (!locks.length || isTitle()) return;
    const t = clock.time;
    const hero = exploration.hero;
    const hh = combat.head(hero);
    g.save();
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const lock of locks) {
      const e = exploration.units.find((u) => u.id === lock.id);
      if (!e) continue;
      const C = combat.earCfgOf(e) ?? B.earLock;
      const col = combat.theme(e).main;
      const b = battleFx.toScreen(combat.body(e).x, combat.body(e).y);
      const h = battleFx.toScreen(combat.head(e).x, combat.head(e).y);
      const sx = lock.side === 'R' ? 1 : -1;
      const ear = battleFx.toScreen(hh.x + (Math.sign(e.tx - hero.tx) || sx) * 14, hh.y + 18);
      const pulse = 0.5 + 0.5 * Math.sin(t * 6 + lock.id);
      // 足もとの輪と、体を包む光
      g.globalAlpha = 0.55 + 0.35 * pulse;
      g.strokeStyle = col;
      g.lineWidth = 3;
      g.beginPath();
      g.ellipse(b.x, b.y + 40, 26 + 6 * pulse, 9 + 2 * pulse, 0, 0, Math.PI * 2);
      g.stroke();
      const glow = g.createRadialGradient(b.x, b.y, 6, b.x, b.y, 46);
      glow.addColorStop(0, `${col}55`);
      glow.addColorStop(1, `${col}00`);
      g.globalAlpha = 0.6 + 0.4 * pulse;
      g.fillStyle = glow;
      g.fillRect(b.x - 50, b.y - 50, 100, 100);
      // 唇から耳へ流れるハートの鎖
      const from = { x: h.x, y: h.y + 26 };
      const n = 6;
      for (let i = 0; i < n; i++) {
        const u = ((t * 1.2 + i / n) % 1);
        const x = from.x + (ear.x - from.x) * u;
        const y = from.y + (ear.y - from.y) * u - Math.sin(u * Math.PI) * 8;
        g.globalAlpha = 0.85 * Math.sin(u * Math.PI);
        g.fillStyle = i % 2 ? '#ffd6ec' : col;
        g.font = `bold ${10 + Math.round(4 * Math.sin(u * Math.PI))}px sans-serif`;
        g.fillText('♥', x, y);
      }
      // 主人公の耳の側の、脈打つハート
      g.globalAlpha = 0.6 + 0.4 * pulse;
      g.fillStyle = col;
      g.font = `bold ${14 + Math.round(4 * pulse)}px sans-serif`;
      g.fillText('♥', ear.x, ear.y);
      // 札：どちらの耳か・振りほどきの進み（彼女の方を向く）。頭の上は名前と台詞で混むので、主人公と反対の横に
      const label = `♡${lock.side === 'R' ? '右耳' : '左耳'}に吸い付き中`;
      const pips = '●'.repeat(lock.shake) + '○'.repeat(Math.max(0, C.shake - lock.shake));
      g.globalAlpha = 0.95;
      g.font = `bold 12px ${B.ui.fontFamily}`;
      const w = Math.max(g.measureText(label).width, 150) + 16;
      const away = Math.sign(e.tx - hero.tx) || sx;
      const SW = B.render.logicalWidth;
      let lx = b.x + away * (w / 2 + 30);
      if (lx - w / 2 < 8 || lx + w / 2 > SW - 8) lx = b.x - away * (w / 2 + 30);   // 画面からはみ出す側なら、反対の横へ
      lx = Math.max(w / 2 + 8, Math.min(SW - w / 2 - 8, lx));
      const ly = b.y - 6;
      g.fillStyle = 'rgba(30, 6, 30, 0.85)';
      g.beginPath();
      g.roundRect(lx - w / 2, ly - 17, w, 34, 8);
      g.fill();
      g.strokeStyle = col;
      g.lineWidth = 1.5;
      g.stroke();
      g.fillStyle = '#ffd6ec';
      g.fillText(label, lx, ly - 8);
      g.fillStyle = '#9fe3ff';
      g.font = `bold 11px ${B.ui.fontFamily}`;
      g.fillText(`振りほどく ${pips}（こちらを向く）`, lx, ly + 8);
    }
    // 我慢が尽きている：耳キスで果てるまでの残り（主人公の番に何もしないと減る）
    const left = combat.earClimaxLeft?.();
    if (left != null) {
      const hb = combat.body(hero);
      const p = battleFx.toScreen(hb.x, hb.y + 66);   // 足もとの下（頭の上は、札や台詞で混むので）
      const urgent = left <= 5;
      g.globalAlpha = urgent ? 0.7 + 0.3 * Math.sin(t * 10) : 0.95;
      g.font = `bold ${urgent ? 16 : 14}px ${B.ui.fontFamily}`;
      g.lineWidth = 3;
      g.strokeStyle = 'rgba(0, 0, 0, 0.85)';
      const text = `耳キスで果てるまで あと ${Math.ceil(left)} 秒（動けば数え直し）`;
      g.strokeText(text, p.x, p.y);
      g.fillStyle = urgent ? '#ff4fd2' : '#ffb3e6';
      g.fillText(text, p.x, p.y);
    }
    g.restore();
  }

  function drawPairBonds(g) {
    const bonds = combat.bonds;
    const t = clock.time;
    g.save();
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const pair of bonds.active) {
      if (!exploration.map.isVisible(pair.a.tx, pair.a.ty) && !exploration.map.isVisible(pair.b.tx, pair.b.ty)) continue;
      const mid = bonds.mid(pair);
      const p = battleFx.toScreen(mid.x, mid.y - 112);
      const k = bonds.progress(pair);
      const ta = combat.theme(pair.a);
      const tb = combat.theme(pair.b);
      const beat = 1 + 0.08 * Math.pow(Math.max(0, Math.sin(t * (4 + 4 * k))), 4);
      const r = 17 * beat;
      // ハートの外枠と、下から満ちていく中身
      const heart = () => {
        g.beginPath();
        g.moveTo(0, r * 0.9);
        g.bezierCurveTo(-r * 0.2, r * 0.7, -r * 1.1, r * 0.1, -r * 1.05, -r * 0.35);
        g.bezierCurveTo(-r * 1.0, -r * 1.0, -r * 0.2, -r * 1.05, 0, -r * 0.45);
        g.bezierCurveTo(r * 0.2, -r * 1.05, r * 1.0, -r * 1.0, r * 1.05, -r * 0.35);
        g.bezierCurveTo(r * 1.1, r * 0.1, r * 0.2, r * 0.7, 0, r * 0.9);
        g.closePath();
      };
      g.save();
      g.translate(p.x, p.y);
      g.fillStyle = 'rgba(30, 6, 30, 0.75)';
      heart();
      g.fill();
      g.save();
      heart();
      g.clip();
      const grad = g.createLinearGradient(-r, 0, r, 0);
      grad.addColorStop(0, ta.main);
      grad.addColorStop(1, tb.main);
      g.fillStyle = grad;
      g.fillRect(-r * 1.2, r * 0.95 - r * 1.95 * k, r * 2.4, r * 1.95 * k);
      g.restore();
      g.lineWidth = 2;
      g.strokeStyle = '#ffe3f2';
      g.shadowColor = ta.main;
      g.shadowBlur = 8 + 8 * k;
      heart();
      g.stroke();
      g.shadowBlur = 0;
      g.font = `bold 13px ${B.ui.fontFamily}`;
      g.lineJoin = 'round';
      g.lineWidth = 3;
      g.strokeStyle = 'rgba(40, 0, 25, 0.9)';
      const label = `${Math.ceil(bonds.remainingSec(pair))}s`;
      g.fillStyle = '#ffffff';
      g.strokeText(label, 0, r + 12);
      g.fillText(label, 0, r + 12);
      // 段階の印（♡ が満ちるごとに増える）
      const marks = '♥'.repeat(pair.stage) + '♡'.repeat(B.pairBond.stages.length + 1 - pair.stage);
      g.font = `bold 11px ${B.ui.fontFamily}`;
      g.fillStyle = ta.glow;
      g.strokeText(marks, 0, -r - 10);
      g.fillText(marks, 0, -r - 10);
      g.restore();
    }
    g.restore();
  }

  return { noteDrain, drawDrainGlow, drawEarLocks, drawHeroBadges, drawGearOwners, drawPairBonds };
}
