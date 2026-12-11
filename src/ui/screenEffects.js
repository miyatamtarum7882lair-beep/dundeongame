// File: src/ui/screenEffects.js
// 画面の演出（2026-11-27 に main.js から切り出した）：敗北の暗転・一時停止の文字・拘束のゲージと陣形・濃さのオーラと気配・
//   吸われているオーラ・同じ部位の紋章・やわらかさの縁・自分から押し付けている縁取り・おかわりの誘い・
//   攻撃の届くマスと予告・ターンの帯・カーソルのマス・見つめる輪
//   main.js の状態は、関数で受け取る（getEmblem / clearEmblem：同じ部位の紋章、getBindFormation：拘束の陣形）
import { clamp } from '../core/util.js';
import { viewZoom } from './viewZoom.js';
import { drawDensityAura, densityTierOf } from './densityAura.js';
import { ATTRS } from '../data/enemies.js';
import { markStacks } from '../battle/defeatMarks.js';
import { stairsVerb } from '../data/stages.js';

export function createScreenEffects({ B, save, combat, exploration, battleFx, clock, input, boundCharm, isTitle, canExplore, getEmblem, clearEmblem, getBindFormation }) {
  // ---- 敗北の暗転：倒れたらだんだん暗くなり、吸い尽くされたあと真っ暗になってから回想へ ----
  const blackout = { a: 0, target: 0, rate: 0, hold: 0, then: null };
  exploration.on('defeatStart', () => {
    Object.assign(blackout, { target: 0.5, rate: 0.5 / 6, then: null });   // 吸われている間は、まだ見える暗さまで
  });
  exploration.defeatFade = (fn) => {
    Object.assign(blackout, { target: 1, rate: Math.max(0.2, 1 - blackout.a) / 2.4, hold: 0.6, then: fn });
  };
  function liftBlackout(sec = 1.2) {
    Object.assign(blackout, { target: 0, rate: Math.max(0.05, blackout.a) / sec, then: null });
  }
  function updateBlackout(dt) {
    const b = blackout;
    if (b.a < b.target) b.a = Math.min(b.target, b.a + b.rate * dt);
    else if (b.a > b.target) b.a = Math.max(b.target, b.a - b.rate * dt);
    if (b.then && b.a >= 1) {
      b.hold -= dt;
      if (b.hold <= 0) { const fn = b.then; b.then = null; fn(); }
    }
  }
  function drawBlackout(g) {
    if (blackout.a <= 0) return;
    g.save();
    g.globalAlpha = Math.min(1, blackout.a);
    g.fillStyle = '#000000';
    g.fillRect(0, 0, B.render.logicalWidth, B.render.logicalHeight);
    g.restore();
  }

  function drawPauseText(g) {
    g.save();
    g.font = `bold 40px ${B.ui.fontFamily}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.lineWidth = 6;
    g.strokeStyle = 'rgba(0, 0, 0, 0.9)';
    g.fillStyle = '#ffffff';
    const x = B.render.logicalWidth / 2;
    const y = B.render.logicalHeight / 2;
    g.strokeText('ポーズ（ESC か ▶再開 で戻る）', x, y);   // 暗転は使わない（3.4）
    g.fillText('ポーズ（ESC か ▶再開 で戻る）', x, y);
    g.font = `bold 18px ${B.ui.fontFamily}`;
    g.strokeText('M：メニュー（ステータス・図鑑・回想部屋・設定）', x, y + 44);
    g.fillText('M：メニュー（ステータス・図鑑・回想部屋・設定）', x, y + 44);
    g.restore();
  }

  // 脱出ゲージ：細い棒と「脱出 ◯%」だけ。もがいていない間は、だんだん透けていく（もがくと、また濃くなる）
  const boundGaugeFade = { bound: null, last: 0, at: 0 };
  function drawBoundGauge(g) {
    const bound = combat.bound;
    if (!bound) return;
    const now = clock.time;
    const F = boundGaugeFade;
    if (F.bound !== bound) { F.bound = bound; F.last = bound.escapeProgress; F.at = now; }
    if (bound.escapeProgress > F.last + 1e-6) F.at = now;   // もがいた
    F.last = bound.escapeProgress;
    const idle = now - F.at;
    const alpha = Math.max(0.12, 1 - Math.max(0, idle - 0.8) / 1.6);   // 0.8 秒もがかないと、1.6 秒かけて透けていく
    const width = 360;
    const height = 10;
    const x = (B.render.logicalWidth - width) / 2;
    const y = B.render.logicalHeight - 40;
    const ratio = bound.requiredClicks > 0 ? clamp(bound.escapeProgress / bound.requiredClicks, 0, 1) : 0;
    const limitLock = Boolean(combat.limitOn?.() && !bound.giveUp);   // 限界（2026-12-01）：もがけない
    const locked = combat.climax.escapeLocked() || Boolean(bound.selfLocked) || limitLock;
    const esc = combat.bindEscalation(bound);
    g.save();
    g.globalAlpha = alpha;
    g.fillStyle = 'rgba(10, 4, 14, 0.7)';
    g.beginPath();
    g.roundRect(x - 2, y - 2, width + 4, height + 4, 7);
    g.fill();
    if (ratio > 0) {
      const grad = g.createLinearGradient(x, 0, x + width, 0);
      grad.addColorStop(0, locked ? '#6b4a5c' : '#ff9fd0');
      grad.addColorStop(1, locked ? '#8d6379' : '#ff4fa3');
      g.fillStyle = grad;
      g.beginPath();
      g.roundRect(x, y, Math.max(height, width * ratio), height, 5);
      g.fill();
    }
    g.font = `bold 13px ${B.ui.fontFamily}`;
    g.textAlign = 'center';
    g.textBaseline = 'bottom';
    g.lineWidth = 3;
    g.strokeStyle = 'rgba(20, 0, 16, 0.85)';
    const label = (limitLock ? '限界：もがけない（おねだりで、早く果てさせてもらえる）' : locked ? '脱出できない' : `脱出 ${Math.round(ratio * 100)}%`) + (esc > 1.05 ? `　吸われる量 ×${esc.toFixed(1)}` : '');
    g.strokeText(label, B.render.logicalWidth / 2, y - 4);
    g.fillStyle = esc >= 2 ? '#ff9fd0' : '#fff2f8';
    g.fillText(label, B.render.logicalWidth / 2, y - 4);
    // 自分から押し付けている（右クリック長押し）：これだけは、はっきり見せる
    if (bound.pressing) {
      g.globalAlpha = 1;
      const mul = Math.max(...bound.binders.map((u) => combat.selfPress.drainMulFor(u.unit)));
      const beat = 0.5 + 0.5 * Math.sin(clock.time * 14);
      g.shadowColor = '#ff4fa3';
      g.shadowBlur = 8 + 10 * beat;
      g.font = `bold 15px ${B.ui.fontFamily}`;
      g.fillStyle = '#ff9fd0';
      const left = Math.max(0, B.selfPress.lockSec - (bound.holdSec ?? 0));
      g.fillText(bound.selfLocked
        ? `♥ もう離れられない……絶頂するまで（吸われる量 ×${mul.toFixed(1)}）`
        : `♥ 自分から押し付けている……（×${mul.toFixed(1)}・あと ${left.toFixed(1)} 秒で離れられなくなる）`, B.render.logicalWidth / 2, y - 24);
      g.shadowBlur = 0;
    }
    g.restore();
  }

  // 拘束の陣形：ふさがれた側の画面の縁が、鼓動のようにピンクに脈打つ。脱出ゲージの上に陣形の名前を出す
  function drawBindFormation(g) {
    const f = getBindFormation();
    if (!f || !combat.bound) return;
    const { logicalWidth: lw, logicalHeight: lh } = B.render;
    const beat = 0.5 + 0.5 * Math.pow(Math.max(0, Math.sin(clock.time * 5.2)), 3);
    const color = f.active[f.active.length - 1].color;
    const depth = 150;
    const edges = {
      left: [0, 0, depth, 0, 0, 0, depth, lh],
      right: [lw, 0, lw - depth, 0, lw - depth, 0, depth, lh],
      top: [0, 0, 0, depth, 0, 0, lw, depth],
      bottom: [0, lh, 0, lh - depth, 0, lh - depth, lw, depth]
    };
    g.save();
    for (const side of f.edges) {
      const [x0, y0, x1, y1, rx, ry, rw, rh] = edges[side];
      const grad = g.createLinearGradient(x0, y0, x1, y1);
      grad.addColorStop(0, `${color}${Math.round((0.35 + 0.25 * beat) * 255).toString(16).padStart(2, '0')}`);
      grad.addColorStop(1, `${color}00`);
      g.fillStyle = grad;
      g.fillRect(rx, ry, rw, rh);
    }
    g.font = `bold 15px ${B.ui.fontFamily}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    const labels = f.active.map((a) => `【${a.name}】`).join(' ');
    const y = lh - 100;
    g.lineWidth = 4;
    g.strokeStyle = 'rgba(40, 0, 25, 0.9)';
    g.shadowColor = color;
    g.shadowBlur = 10 + 8 * beat;
    g.fillStyle = '#ffe3f2';
    g.strokeText(labels, lw / 2, y);
    g.fillText(labels, lw / 2, y);
    g.restore();
  }

  // 吸われた経験値の行き先：あなたからたくさん吸った子ほど、足元のオーラが濃い
  // 経験値の濃さが、主人公の見た目に出る（ui/densityAura.js）
  function drawHeroDensityAura(g) {
    if (isTitle()) return;
    const hero = exploration.hero;
    if (!hero) return;
    const bx = combat.body(hero).x;
    const feet = battleFx.toScreen(bx, combat.feetY(hero) - 4);
    const head = battleFx.toScreen(bx, combat.head(hero).y);
    drawDensityAura(g, { x: feet.x, feetY: feet.y, headY: head.y, density: combat.expDensity(), time: clock.time, B });
  }

  // 濃いとき（熟れごろから）：主人公がつぶやき、近くの子が匂いに気づいて寄ってくる
  const densityMood = { murmurT: 4, sniffT: 3 };
  const DENSITY_MURMURS = ['（濃くなりすぎてる……次に捕まったら……）', '（体の奥が、どろっとして……熱い……）', '（だめ……今、捕まったら、ぜんぶ……）', '（匂い、きっと漏れてる……）'];
  const DENSITY_SNIFFS = ['くんくん……♡ すっごく濃い匂い', 'あっちから、どろっどろの匂いがする♡', 'ねえ、そんなに濃くして……誘ってるの？♡', 'いま捕まえたら、すっごいことになりそ♡'];
  function updateDensityMood(dt) {
    if (isTitle() || clock.paused || combat.defeated) return;
    const A = B.densityAura;
    const tier = densityTierOf(combat.expDensity(), B);
    if (tier < A.dangerTier || combat.bound) return;
    const hero = exploration.hero;
    densityMood.murmurT -= dt;
    if (densityMood.murmurT <= 0) {
      densityMood.murmurT = A.murmurEverySec;
      const hb = combat.body(hero);
      combat.fx({ type: 'callout', x: hb.x, y: combat.head(hero).y - 70, text: DENSITY_MURMURS[Math.floor(Math.random() * DENSITY_MURMURS.length)], color: '#ff8fc4', size: 17, life: 2.2, rise: 6 });
    }
    densityMood.sniffT -= dt;
    if (densityMood.sniffT <= 0) {
      densityMood.sniffT = A.sniffEverySec;
      const near = exploration.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && exploration.map.isVisible(u.tx, u.ty)
        && Math.max(Math.abs(u.tx - hero.tx), Math.abs(u.ty - hero.ty)) <= A.sniffRange);
      const u = near[Math.floor(Math.random() * near.length)];
      if (u) {
        u.lured = true;   // 匂いをたどって、寄ってくる
        combat.speak(u, DENSITY_SNIFFS[Math.floor(Math.random() * DENSITY_SNIFFS.length)]);
        combat.emit('log', 'densityMurmur', { name: u.name });
      }
    }
  }

  function drawDrainAuras(g) {
    const tiers = B.drainedBy.tiers;
    const drained = save.persistent.drainedBy ?? {};
    for (const u of exploration.units) {
      if (u.kind !== 'enemy' || u.cloaked || !exploration.map.isVisible(u.tx, u.ty)) continue;   // 透明化しているあいだは出さない
      const n = drained[u.speciesId] ?? 0;
      const tier = tiers.filter((t) => n >= t).length;
      if (!tier) continue;
      const th = combat.theme(u);
      const f = battleFx.toScreen(combat.body(u).x, combat.feetY(u) - 4);
      const beat = 0.5 + 0.5 * Math.sin(clock.time * (2 + tier) + u.id);
      g.save();
      const r = 22 + 8 * tier + 4 * beat;
      const grad = g.createRadialGradient(f.x, f.y, 2, f.x, f.y, r);
      grad.addColorStop(0, th.main);
      grad.addColorStop(1, 'rgba(184, 92, 255, 0)');
      g.globalAlpha = 0.25 + 0.15 * tier + 0.1 * beat;
      g.fillStyle = grad;
      g.beginPath();
      g.ellipse(f.x, f.y, r, r * 0.4, 0, 0, Math.PI * 2);
      g.fill();
      if (tier >= 3) {
        // あなたで育った子：小さな紫のハートが立ちのぼる
        for (let i = 0; i < 3; i++) {
          const ph = (clock.time * 0.6 + i / 3 + u.id * 0.13) % 1;
          g.globalAlpha = (1 - ph) * 0.8;
          g.fillStyle = i % 2 ? '#b85cff' : th.main;
          g.font = `bold ${10 + i * 2}px ${B.ui.fontFamily}`;
          g.textAlign = 'center';
          g.fillText('♥', f.x + Math.sin(ph * 6 + i) * 14, f.y - 20 - ph * 60);
        }
      }
      g.restore();
    }
  }

  // 重ね責めの紋章：同じ部位を責める子の数だけ、その部位の色のハートが回る。名前と効果を出し、パルスで光る
  function drawSameAttrEmblem(g) {
    const em = getEmblem();
    const ct = combat.bound ? combat.charmTierOf() : null;
    if (!em || !ct?.tier || ct.attr !== em.attr) {
      clearEmblem();
      return;
    }
    em.age += clock.realDtSec;
    em.flash = Math.max(0, em.flash - clock.realDtSec * 2.5);
    const color = ATTRS[em.attr]?.color ?? '#ff2d86';
    const x = B.render.logicalWidth / 2;
    const y = 122;
    const appear = Math.min(1, em.age / 0.4);
    const t = clock.time;
    const n = ct.count;
    const r = 34 + 4 * n;
    g.save();
    g.globalAlpha = appear;
    // 背の光
    const glow = g.createRadialGradient(x, y, 4, x, y, r * 2.2);
    glow.addColorStop(0, `rgba(255, 45, 134, ${0.35 + 0.4 * em.flash})`);
    glow.addColorStop(1, 'rgba(255, 45, 134, 0)');
    g.fillStyle = glow;
    g.fillRect(x - r * 2.4, y - r * 2.4, r * 4.8, r * 4.8);
    // 回るハート（人数ぶん）
    g.font = `bold ${20 + 6 * em.flash}px ${B.ui.fontFamily}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (let i = 0; i < n; i++) {
      const a = t * 1.6 + (i / n) * Math.PI * 2;
      g.fillStyle = i % 2 ? color : '#ff2d86';
      g.shadowColor = color;
      g.shadowBlur = 10 + 14 * em.flash;
      g.fillText('♥', x + Math.cos(a) * r, y + Math.sin(a) * r * 0.55);
    }
    g.shadowBlur = 0;
    // 輪
    g.strokeStyle = color;
    g.lineWidth = 2 + 3 * em.flash;
    g.beginPath();
    g.ellipse(x, y, r, r * 0.55, 0, 0, Math.PI * 2);
    g.stroke();
    // 名前と効果
    g.lineJoin = 'round';
    g.font = `900 ${26 + 4 * em.flash}px ${B.ui.fontFamily}`;
    g.lineWidth = 6;
    g.strokeStyle = 'rgba(40, 0, 25, 0.9)';
    g.strokeText(`${em.name}♡`, x, y);
    g.fillStyle = '#ffe3f2';
    g.fillText(`${em.name}♡`, x, y);
    g.font = `bold 13px ${B.ui.fontFamily}`;
    g.lineWidth = 4;
    g.strokeText(`${ATTRS[em.attr]?.label}×${n}　${em.effect}`, x, y + r * 0.55 + 18);
    g.fillStyle = color;
    g.fillText(`${ATTRS[em.attr]?.label}×${n}　${em.effect}`, x, y + r * 0.55 + 18);
    g.restore();
  }

  // ③ 柔らかい子に吸われるたびに、画面の縁がとろけるように染まる。波打ちながら、上の縁から蜜が垂れるように広がり、離れてもしばらく残る
  const softEdge = { level: 0, color: '255, 79, 163' };
  function softEdgeOnPulse(soft, theme) {
    const E = B.softness.edge;
    if (soft * 100 < E.minSoft) return;
    const k = (soft * 100 - E.minSoft) / (100 - E.minSoft);   // 0〜1
    softEdge.level = Math.min(1, softEdge.level + E.gainPerPulse * (0.4 + 0.6 * k));
    const m = /^#([0-9a-f]{6})$/i.exec(theme?.main ?? '');
    if (m) softEdge.color = [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16)).join(', ');
  }
  /** ささやきの双子の命令（2026-11-27）：画面の左右の端に、二人のささやき（逆の命令のときは、意地悪なほうがくすくす笑う） */
  function drawTwinOrder(g) {
    const o = save.currentRun?.twinOrder;
    if (!o || isTitle()) return;
    const { logicalWidth: lw, logicalHeight: lh } = B.render;
    const k = Math.max(0, Math.min(1, o.sec / Math.max(0.1, o.total ?? o.sec)));
    const text = o.kind === 'still' ? 'じっとして……' : 'こっちを向いて……';
    const sides = [
      { x: 280, color: '#9fd0ff', line: text, name: '甘いほう' },   // 左のゲージ・右の欄を避けて、少し内側
      { x: lw - 280, color: '#ff5c9d', line: o.reversed ? 'くすくす……♡' : 'ないしょ……', name: '意地悪なほう' }
    ];
    g.save();
    for (const s of sides) {
      const grad = g.createRadialGradient(s.x, lh / 2, 10, s.x, lh / 2, 220);
      grad.addColorStop(0, `${s.color}55`);
      grad.addColorStop(1, `${s.color}00`);
      g.fillStyle = grad;
      g.fillRect(s.x - 220, lh / 2 - 220, 440, 440);
      g.font = 'bold 22px sans-serif';
      g.textAlign = 'center';
      g.fillStyle = s.color;
      g.globalAlpha = 0.6 + 0.4 * Math.sin(clock.time * 6);
      g.fillText(s.line, s.x, lh / 2);
      g.globalAlpha = 1;
      g.font = '13px sans-serif';
      g.fillStyle = '#ffffff';
      g.fillText(`（${s.name}）`, s.x, lh / 2 + 24);
    }
    // 残りの時間（下の帯）
    g.fillStyle = 'rgba(0,0,0,0.5)';
    g.fillRect(lw / 2 - 160, lh - 70, 320, 10);
    g.fillStyle = '#9fd0ff';
    g.fillRect(lw / 2 - 160, lh - 70, 320 * k, 10);
    g.restore();
  }

  /** 負けの証「唇の跡」（投げキッスのバニー）：画面のふちに、唇の跡が残る（重なりの数だけ） */
  function drawMarkLips(g) {
    const n = markStacks(save.persistent, 'kissBunny');
    if (!n || isTitle()) return;
    const { logicalWidth: lw, logicalHeight: lh } = B.render;
    const spots = [[0.93, 0.42, 0.4], [0.95, 0.72, 0.5], [0.72, 0.07, -0.3], [0.86, 0.93, -0.2], [0.18, 0.62, 0.2]];   // HUD（左上・右上・ログ）を避ける
    g.save();
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.globalAlpha = 0.5;
    g.font = 'bold 54px sans-serif';
    for (let i = 0; i < Math.min(n, spots.length); i++) {
      const [x, y, r] = spots[i];
      g.save();
      g.translate(lw * x, lh * y);
      g.rotate(r);
      g.fillText('💋', 0, 0);
      g.restore();
    }
    g.restore();
  }

  function drawSoftEdge(g, dt) {
    const E = B.softness.edge;
    if (softEdge.level <= 0.001) { softEdge.level = 0; return; }
    softEdge.level = Math.max(0, softEdge.level - dt / (combat.bound ? E.decayBoundSec : E.decayFreeSec));
    const { logicalWidth: lw, logicalHeight: lh } = B.render;
    const t = clock.time;
    const lv = softEdge.level;
    const a = E.maxAlpha * lv;
    const c = softEdge.color;
    g.save();
    // 縁：ゆっくり波打つ
    const wave = 0.04 * Math.sin(t * 1.3) + 0.025 * Math.sin(t * 2.9 + 1);
    const grad = g.createRadialGradient(lw / 2, lh / 2, lh * (0.5 - 0.12 * lv + wave), lw / 2, lh / 2, lh * 0.92);
    grad.addColorStop(0, `rgba(${c}, 0)`);
    grad.addColorStop(1, `rgba(${c}, ${a})`);
    g.fillStyle = grad;
    g.fillRect(0, 0, lw, lh);
    // 上の縁から、蜜が垂れるように（長さは濃さしだい。ゆっくり揺れる）
    const n = 9;
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) * lw / n + Math.sin(t * 0.7 + i * 2.1) * 18;
      const len = lh * (0.06 + 0.16 * lv) * (0.6 + 0.4 * Math.sin(t * 0.9 + i * 1.7) ** 2);
      const w = 26 + 14 * Math.sin(i * 3.3) ** 2;
      const dg = g.createLinearGradient(0, 0, 0, len);
      dg.addColorStop(0, `rgba(${c}, ${a * 0.9})`);
      dg.addColorStop(1, `rgba(${c}, 0)`);
      g.fillStyle = dg;
      g.beginPath();
      g.moveTo(x - w / 2, 0);
      g.quadraticCurveTo(x - w * 0.35, len * 0.7, x, len);
      g.quadraticCurveTo(x + w * 0.35, len * 0.7, x + w / 2, 0);
      g.closePath();
      g.fill();
    }
    g.restore();
  }

  // 自分から押し付けている間：画面のふちが、鼓動に合わせてピンクに脈打つ（離れられなくなると濃く）
  // 限界（2026-12-01。combatLimit.js）：画面のふちが、鼓動に合わせて桃色に脈打つ。上のまんなかに「限界」の札と、絶頂ゲージの残り
  function drawLimitFrame(g) {
    if (isTitle() || !combat.limitOn?.()) return;
    const { logicalWidth: lw, logicalHeight: lh } = B.render;
    const t = clock.time;
    const beat = Math.pow(Math.max(0, Math.sin(t * 5.2)), 6) + 0.6 * Math.pow(Math.max(0, Math.sin(t * 5.2 - 0.9)), 6);   // どくん、どくん
    g.save();
    const grad = g.createRadialGradient(lw / 2, lh / 2, lh * (0.5 - 0.05 * beat), lw / 2, lh / 2, lh * 0.98);
    grad.addColorStop(0, 'rgba(255, 45, 134, 0)');
    grad.addColorStop(0.7, `rgba(255, 45, 134, ${0.1 + 0.12 * beat})`);
    grad.addColorStop(1, `rgba(200, 0, 90, ${0.34 + 0.2 * beat})`);
    g.fillStyle = grad;
    g.fillRect(0, 0, lw, lh);
    // ふちの細い線
    g.strokeStyle = `rgba(255, 79, 163, ${0.45 + 0.4 * beat})`;
    g.lineWidth = 4 + 3 * beat;
    g.strokeRect(2, 2, lw - 4, lh - 4);
    // 上の札
    const hs = combat.hs;
    const pct = Math.max(0, Math.round((hs.mp / Math.max(1, hs.maxMp)) * 100));
    const s = 1 + 0.05 * beat;
    g.translate(lw / 2, 34);
    g.scale(s, s);
    g.font = `bold 24px ${B.ui.fontFamily}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const main = '♡ 限界 ♡';
    const sub = combat.bound ? `絶頂ゲージ ${pct}%　もがけない` : `絶頂ゲージ ${pct}%　歩くと 2 ターン`;
    g.font = `bold 13px ${B.ui.fontFamily}`;
    const w = Math.max(170, g.measureText(sub).width + 36);
    g.fillStyle = 'rgba(40, 0, 22, 0.82)';
    g.strokeStyle = '#ff4fa3';
    g.lineWidth = 2;
    g.shadowColor = '#ff2d86';
    g.shadowBlur = 12 + 10 * beat;
    g.beginPath();
    g.roundRect(-w / 2, -24, w, 50, 14);
    g.fill();
    g.stroke();
    g.shadowBlur = 0;
    g.font = `bold 24px ${B.ui.fontFamily}`;
    g.lineJoin = 'round';
    g.lineWidth = 5;
    g.strokeStyle = 'rgba(60, 0, 30, 0.9)';
    g.strokeText(main, 0, -8);
    g.fillStyle = '#ff8fc8';
    g.fillText(main, 0, -8);
    g.font = `bold 13px ${B.ui.fontFamily}`;
    g.fillStyle = '#ffd6ec';
    g.fillText(sub, 0, 14);
    g.restore();
  }

  function drawSelfPressVignette(g) {
    if (!combat.bound) {
      boundCharm.press = 0;
      return;
    }
    const k = boundCharm.press ?? 0;
    if (k <= 0.01) return;
    const { logicalWidth: lw, logicalHeight: lh } = B.render;
    const locked = Boolean(combat.bound?.selfLocked);
    const beat = Math.pow(Math.max(0, Math.sin(clock.time * (locked ? 9 : 6.5))), 3);
    const kick = boundCharm.pressKick ?? 0;
    g.save();
    const grad = g.createRadialGradient(lw / 2, lh / 2, lh * (0.42 - 0.08 * kick), lw / 2, lh / 2, lh * 0.95);
    grad.addColorStop(0, 'rgba(255, 45, 134, 0)');
    grad.addColorStop(1, `rgba(255, 45, 134, ${(0.28 + 0.2 * beat + 0.18 * kick + (locked ? 0.15 : 0)) * k})`);
    g.fillStyle = grad;
    g.fillRect(0, 0, lw, lh);
    // 画面中央に、うっすら「自分から……」
    g.globalAlpha = (0.25 + 0.35 * beat) * k;
    g.font = `900 ${46 + 10 * kick}px ${B.ui.fontFamily}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#ffd6ec';
    g.fillText(locked ? '……もう、離れられない' : '自分から……♡', lw / 2, lh * 0.22);
    g.restore();
  }

  // おかわりの誘い：画面の下に、誘いの言葉と答え方。
  // 2026-12-11 作り直し：段（見せびらかし → 寄り添い → とどめ）ごとに、台詞・胸の内・答えのボタンが変わっていく
  //   受け入れる側は段ごとに大きく甘く、離れる側は小さくかすんでいく。受け入れる側へ手が寄ると、その子が気づく
  let encoreHits = [];
  const ENCORE_ACCEPT = ['1 もう一回……♡', '1 ……もう一回だけ♡', '1 ♥ 自分から、抱きつく ♥'];
  const ENCORE_REFUSE_LABEL = ['2 離れる', '2 ……離れる', '2 ふりきって、離れる'];
  function drawEncore(g) {
    const enc = combat.encore;
    encoreHits = [];
    if (!enc) return;
    const theme = combat.theme(enc.unit);
    const { logicalWidth: lw, logicalHeight: lh } = B.render;
    const left = Math.max(0, 1 - enc.age / enc.timeoutSec);
    const appear = Math.min(1, enc.age / 0.3);
    const beatN = enc.beat ?? 0;
    const pulse = Math.pow(Math.max(0, Math.sin(clock.time * (5 + 1.5 * beatN))), 3);
    const fresh = Math.max(0, 1 - (enc.beatAge ?? 9) / 0.6);
    g.save();
    g.globalAlpha = appear;
    // 画面のふちが甘く染まる（段ごとに濃く、下から桃色のもや）
    const vig = g.createRadialGradient(lw / 2, lh / 2, lh * (0.38 - 0.05 * beatN), lw / 2, lh / 2, lh * 0.95);
    vig.addColorStop(0, 'rgba(255, 79, 163, 0)');
    vig.addColorStop(1, `rgba(255, 79, 163, ${0.22 + 0.1 * beatN + 0.12 * pulse})`);
    g.fillStyle = vig;
    g.fillRect(0, 0, lw, lh);
    const mist = g.createLinearGradient(0, lh, 0, lh * (0.6 - 0.08 * beatN));
    mist.addColorStop(0, `rgba(255, 90, 170, ${0.12 + 0.09 * beatN})`);
    mist.addColorStop(1, 'rgba(255, 90, 170, 0)');
    g.fillStyle = mist;
    g.fillRect(0, 0, lw, lh);
    g.textBaseline = 'middle';
    // 枠（段が変わるたび、ふわっと膨らむ）
    const w = 680;
    const h = 142;
    const x = (lw - w) / 2;
    const y = lh - 262 - 6 * fresh;
    g.fillStyle = 'rgba(30, 6, 30, 0.9)';
    g.beginPath();
    g.roundRect(x, y, w, h, 16);
    g.fill();
    g.lineWidth = 2 + beatN;
    g.strokeStyle = theme.main;
    g.shadowColor = theme.main;
    g.shadowBlur = 14 + 10 * pulse + 18 * fresh;
    g.stroke();
    g.shadowBlur = 0;
    g.textAlign = 'left';
    g.font = `bold 13px ${B.ui.fontFamily}`;
    g.fillStyle = theme.glow;
    g.fillText(`♡ ${enc.unit.name}の、おかわりの誘い`, x + 16, y + 17);
    // 段の印（ハートが満ちていく）
    for (let i = 0; i < 3; i++) {
      g.font = `bold ${14 + (i === beatN ? 4 * pulse : 0)}px ${B.ui.fontFamily}`;
      g.fillStyle = i <= beatN ? '#ff4fa3' : 'rgba(255, 200, 230, 0.3)';
      g.textAlign = 'center';
      g.fillText('♥', x + w - 70 + i * 22, y + 17);
    }
    g.textAlign = 'left';
    g.font = `bold ${18 + beatN}px ${B.ui.fontFamily}`;
    g.fillStyle = '#fff0f7';
    g.fillText(`「${enc.line}」`, x + 16, y + 48, w - 32);
    // 主人公の胸の内（台詞ではなく、地の文）
    if (enc.inner) {
      g.font = `600 14px ${B.ui.fontFamily}`;
      g.fillStyle = `rgba(255, 170, 215, ${0.6 + 0.4 * (1 - fresh)})`;
      g.fillText(enc.inner, x + 16, y + 74, w - 32);
    }
    // 答え：受け入れる側は段ごとに大きく、離れる側は小さくかすむ
    const mp = input.pointer;
    let hoverAccept = false;
    const answers = [
      ['accept', ENCORE_ACCEPT[beatN], 15 + 3 * beatN, 1],
      ['refuse', ENCORE_REFUSE_LABEL[beatN], 15 - 1.5 * beatN, 1 - 0.22 * beatN]
    ];
    let ax = x + 16;
    for (const [answer, label, size, alpha] of answers) {
      g.font = `bold ${size}px ${B.ui.fontFamily}`;
      const tw = g.measureText(label).width;
      const bh = size + 14;
      const r = { answer, x: ax - 8, y: y + 104 - bh / 2, w: tw + 16, h: bh };
      encoreHits.push(r);
      const hover = mp.x >= r.x && mp.x <= r.x + r.w && mp.y >= r.y && mp.y <= r.y + r.h;
      if (answer === 'accept') hoverAccept = hover;
      g.globalAlpha = appear * alpha;
      if (answer === 'accept') {
        g.shadowColor = '#ff4fa3';
        g.shadowBlur = 10 + 12 * pulse + (hover ? 10 : 0);
      }
      g.fillStyle = answer === 'accept' ? (hover ? 'rgba(255, 79, 163, 0.75)' : `rgba(255, 79, 163, ${0.35 + 0.15 * beatN})`) : (hover ? 'rgba(220, 210, 240, 0.25)' : 'rgba(255, 255, 255, 0.06)');
      g.beginPath();
      g.roundRect(r.x, r.y, r.w, r.h, 8);
      g.fill();
      g.shadowBlur = 0;
      g.fillStyle = answer === 'accept' ? '#fff0f7' : '#cbbbd6';
      g.fillText(label, ax, y + 104);
      ax += tw + 34;
    }
    g.globalAlpha = appear;
    combat.encoreHover?.(hoverAccept);
    // 残り時間：減っていくハートの帯
    const bx = x + w - 196;
    g.fillStyle = 'rgba(0, 0, 0, 0.6)';
    g.beginPath();
    g.roundRect(bx, y + 99, 176, 10, 5);
    g.fill();
    g.fillStyle = theme.main;
    g.beginPath();
    g.roundRect(bx, y + 99, Math.max(2, 176 * left), 10, 5);
    g.fill();
    g.font = `11px ${B.ui.fontFamily}`;
    g.fillStyle = '#cbbbd0';
    g.fillText(enc.hover ? '見とれて、時間が……' : '答えないと、そのまま……', bx, y + 121);
    if (enc.lingerLost > 0) {
      g.fillStyle = '#9fd0ff';
      g.fillText(`迷っているあいだに 我慢 -${enc.lingerLost}`, x + 16, y + 131);
    }
    g.restore();
  }


  // マウスの位置（論理座標）→ マス。キャラの絵（足元より上）を押しても、そのキャラのマスにする
  // 2026-12-06：カーソルの下の子の選び方を直した。前は、絵の枠に入った子のうち、いちばん手前の子を選んでいたので、
  //   奥の子を指していても、手前の子・置き物の枠に吸われていた。いまは：
  //   ・選べるのは、女の子・行商ちゃん・冒険者・仲間だけ（置き物・像は、絵の枠では選ばない。そのマスを指せば選べる）
  //   ・枠は細め（からだの幅）。枠に入った子のうち、からだの中心にいちばん近い子（手前かどうかは問わない）
  //   ・指しているマスにいる子は、少し有利（足もとを指していれば、その子）
  /** カーソルの下のマス。人の体の上なら、その人のマス。self：主人公の体も見る（攻撃準備の向きは、床だけで決めるので false） */
  function tileAtPointer(x, y, { self = true } = {}) {
    const T = B.tile.size;
    const ground = groundTileAt(x, y);
    let best = null;
    for (const u of exploration.units) {
      if (!exploration.map.isVisible(u.tx, u.ty) || (!self && u === exploration.hero)) continue;
      // 2026-12-09：主人公（自分をクリック＝足踏み）・拠点の仲間・立ち姿も、体のどこを押しても、その子のマス。
      //   前は足もとの床しか見ていなかったので、頭や胸を押すと 1 つ北のマスになり、足踏みのつもりが北へ歩いていた
      if (u.kind !== 'enemy' && u.kind !== 'npc' && u.kind !== 'adventurer' && u !== exploration.hero && u.kind !== 'buddy' && u.kind !== 'statue') continue;
      // 2026-12-11：主人公の体は、すぐ奥（1〜2 マス北）の床に重なって見える。そこを指したら、主人公ではなく、その床へ歩く
      //   主人公を選ぶのは、指した床が主人公のマスか、歩けない・だれかがいる所のときだけ（足踏み・自分を指すのは、足もとで）。拠点では、主人公は選ばない
      if (u === exploration.hero) {
        if (exploration.base) continue;
        if (ground && !(ground.tx === u.tx && ground.ty === u.ty) && exploration.map.isWalkable(ground.tx, ground.ty) && !exploration.unitAt(ground.tx, ground.ty)) continue;
      }
      const fw = combat.feetAt(u);   // 足もと（高い床・段の上なら、その上。2026-12-03：前は、台の上の子を押しても当たらなかった）
      const f = battleFx.toScreen(fw.x, fw.y);
      const sc = viewZoom.scaleAt(battleFx.toScreenRaw(fw.x, fw.y)) * viewZoom.k;   // 遠近：奥ほど小さい（2026-12-02）
      const hw = T * 0.3 * sc;
      const hh = B.tile.spriteH * 0.85 * sc;
      if (x < f.x - hw || x > f.x + hw || y < f.y - hh || y > f.y + 6 * sc) continue;
      const nx = (x - f.x) / hw;
      const ny = (y - (f.y - hh * 0.5)) / (hh * 0.5);
      let d = nx * nx + ny * ny;
      if (ground && ground.tx === u.tx && ground.ty === u.ty) d *= 0.5;
      if (!best || d < best.d) best = { tx: u.tx, ty: u.ty, d };
    }
    if (best) return { tx: best.tx, ty: best.ty };
    return ground;
  }

  /** カーソルの下の床のマス（人は見ない） */
  function groundTileAt(x, y) {
    const T = B.tile.size;
    const o = battleFx.toScreenRaw(0, 0);   // 限界の寄り（2026-12-01）：寄った画面 → 寄っていない画面へ戻してから
    if (viewZoom.persp.on && viewZoom.pickTile) {   // 2026-12-03：高い床・段の上も、その高さで選ぶ（dungeonView.pickTile）
      const t = viewZoom.pickTile(x, y);
      if (t) return t;
    }
    const q = viewZoom.invert({ x, y });
    const sh = viewZoom.persp.on ? viewZoom.persp.tileShift ?? 0 : 0;   // マスの絵は半マス南（2026-12-03）
    return { tx: Math.floor((q.x - o.x) / T), ty: Math.floor((q.y - o.y - sh) / T) };
  }

  // 自分のターン（接敵中）：いま攻撃できるマスを緑で示す（剣は正面と斜め前の 3 マス、拳は正面）
  function drawAttackTiles(g) {
    if (isTitle() || !canExplore() || exploration.phaseBusy() || combat.bound || combat.defeated) return;
    if (!exploration.engaged()) return;
    const hero = exploration.hero;
    const T = B.tile.size;
    const tiles = combat.attackTiles(hero.dir.dx, hero.dir.dy);
    const pulse = 0.5 + 0.5 * Math.sin(clock.time * 5);
    const g0 = g;
    g = viewZoom.groundBegin(g0, B.render.logicalWidth, B.render.logicalHeight);   // 地面のマス：寄り・傾き・遠近（2026-12-02）
    const previews = [];
    const lifted = [];
    for (const t of tiles) {
      if (!exploration.map.isWalkable(t.tx, t.ty) && !exploration.unitAt(t.tx, t.ty)) continue;
      const u = exploration.unitAt(t.tx, t.ty);
      const foe = u?.kind === 'enemy';
      if (foe && u.hp > 0 && exploration.map.isVisible(t.tx, t.ty)) previews.push({ u, t });
      const s = battleFx.toScreenRaw(t.tx * T, t.ty * T);
      const lift = viewZoom.persp.on ? combat.liftOf({ tx: t.tx, ty: t.ty }) : 0;   // 高い床・段・地下のマス：その高さに（2026-12-03）
      if (lift) lifted.push({ s, foe, lift });
      if (lift) continue;
      g.globalAlpha = foe ? 0.32 + 0.18 * pulse : 0.16;
      g.fillStyle = foe ? '#4dff88' : '#7dffaa';
      g.beginPath();
      g.roundRect(s.x + 4, s.y + 4, T - 8, T - 8, 8);
      g.fill();
      g.globalAlpha = foe ? 0.9 : 0.45;
      g.lineWidth = foe ? 2.5 : 1.5;
      g.strokeStyle = '#3dff7a';
      g.stroke();
    }
    viewZoom.groundEnd(g0, g);
    g = g0;
    for (const { s, foe, lift } of lifted) {
      g.save();
      viewZoom.liftedRectPath(g, s.x + 4, s.y + 4, T - 8, T - 8, lift);
      g.globalAlpha = foe ? 0.32 + 0.18 * pulse : 0.16;
      g.fillStyle = foe ? '#4dff88' : '#7dffaa';
      g.fill();
      g.globalAlpha = foe ? 0.9 : 0.45;
      g.lineWidth = foe ? 2.5 : 1.5;
      g.strokeStyle = '#3dff7a';
      g.stroke();
      g.restore();
    }
    // 予想ダメージと、さわり率（拳）：攻撃できる子のマスの下に
    for (const { u, t } of previews) { const pw = combat.spot(t.tx, t.ty); const pb = battleFx.toScreen(pw.x, pw.y); drawAttackPreview(g, u, { x: pb.x - T / 2, y: pb.y - T }, T); }   // 札は、傾いたマスの下に
  }

  /**
   * マスを塗る（攻撃準備：ui/aimMode.js。2026-12-08）。tiles：[{ tx, ty, a?, w?, color? }]（a：塗りの濃さ・w：縁の太さ）
   *   地面の傾き・遠近・高い床（drawAttackTiles と同じ）
   */
  function drawTiles(g, tiles, { color = '#3dff7a', fillA = 0.2, lineA = 0.8, width = 2, inset = 4 } = {}) {
    if (!tiles.length) return;
    const T = B.tile.size;
    const g0 = g;
    g = viewZoom.groundBegin(g0, B.render.logicalWidth, B.render.logicalHeight);
    const lifted = [];
    const paint = (gg, path, t) => {
      path();
      gg.globalAlpha = t.a ?? fillA;
      gg.fillStyle = t.color ?? color;
      gg.fill();
      gg.globalAlpha = t.la ?? lineA;
      gg.lineWidth = t.w ?? width;
      gg.strokeStyle = t.color ?? color;
      gg.stroke();
    };
    for (const t of tiles) {
      const s = battleFx.toScreenRaw(t.tx * T, t.ty * T);
      const lift = viewZoom.persp.on ? combat.liftOf({ tx: t.tx, ty: t.ty }) : 0;
      if (lift) { lifted.push({ s, lift, t }); continue; }
      paint(g, () => { g.beginPath(); g.roundRect(s.x + inset, s.y + inset, T - inset * 2, T - inset * 2, 8); }, t);
    }
    g.globalAlpha = 1;
    viewZoom.groundEnd(g0, g);
    g = g0;
    for (const { s, lift, t } of lifted) {
      g.save();
      paint(g, () => viewZoom.liftedRectPath(g, s.x + inset, s.y + inset, T - inset * 2, T - inset * 2, lift), t);
      g.restore();
    }
  }

  // 攻撃できる子に添える札：「⚔ 予想 120〜150」「♡ さわり 5%」（倒せそうなら「撃破」）
  function drawAttackPreview(g, u, s, T) {
    const pv = combat.damagePreview(u);
    if (!pv) return;
    const touch = combat.touchRateFor(u);
    const lines = [{ text: `⚔ ${pv.min}〜${pv.max}${pv.kill ? ' 撃破' : ''}`, color: pv.kill ? '#ffe066' : '#ffffff' }];
    if (touch != null) lines.push({ text: `♡ さわり ${Math.round(touch * 100)}%`, color: touch >= 0.08 ? '#ff4f9a' : '#ffb3d9' });
    g.save();
    g.font = `bold 12px ${B.ui.fontFamily}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    const w = Math.max(...lines.map((l) => g.measureText(l.text).width)) + 12;
    const h = lines.length * 15 + 6;
    const x = s.x + T / 2;
    const y = s.y + T + 2;
    g.globalAlpha = 0.9;
    g.fillStyle = 'rgba(10, 30, 18, 0.82)';
    g.strokeStyle = '#3dff7a';
    g.lineWidth = 1.2;
    g.beginPath();
    g.roundRect(x - w / 2, y, w, h, 6);
    g.fill();
    g.stroke();
    g.globalAlpha = 1;
    lines.forEach((l, i) => {
      g.lineWidth = 3;
      g.strokeStyle = 'rgba(0, 0, 0, 0.85)';
      g.strokeText(l.text, x, y + 10 + i * 15);
      g.fillStyle = l.color;
      g.fillText(l.text, x, y + 10 + i * 15);
    });
    g.restore();
  }

  // 「自分のターン」「連撃！」の表示
  function drawTurnBanner(g) {
    const sec = exploration.turnBannerSec ?? 0;
    if (sec <= 0 || isTitle()) return;
    const total = B.turn.bannerSec;
    const t = 1 - sec / total;
    const a = Math.min(1, t / 0.15, sec / 0.25);
    const { logicalWidth: lw } = B.render;
    const y = 150;
    const combo = (exploration.turnLabel ?? '').startsWith('連撃');
    g.save();
    g.globalAlpha = a;
    const grad = g.createLinearGradient(0, y - 26, 0, y + 26);
    grad.addColorStop(0, combo ? 'rgba(90, 60, 0, 0)' : 'rgba(0, 60, 30, 0)');
    grad.addColorStop(0.5, combo ? 'rgba(90, 60, 0, 0.75)' : 'rgba(0, 60, 30, 0.75)');
    grad.addColorStop(1, combo ? 'rgba(90, 60, 0, 0)' : 'rgba(0, 60, 30, 0)');
    g.fillStyle = grad;
    g.fillRect(0, y - 26, lw, 52);
    g.font = `900 ${30 + 6 * Math.max(0, 1 - t * 4)}px ${B.ui.fontFamily}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.lineWidth = 6;
    g.strokeStyle = 'rgba(0, 20, 10, 0.9)';
    const text = exploration.turnLabel ?? '自分のターン';
    g.strokeText(text, lw / 2, y);
    g.fillStyle = combo ? '#ffe066' : '#7dffaa';
    g.fillText(text, lw / 2, y);
    g.restore();
  }

  // マウスの下のマスを、ハートの枠で示す（敵なら攻撃、行商ちゃんなら話す、遠くなら歩く）
  function drawPointerTile(g) {
    if (isTitle() || !canExplore() || exploration.phaseBusy()) return;
    const p = input.pointer;
    const { logicalWidth: lw, logicalHeight: lh } = B.render;
    if (p.x <= 0 || p.y <= 0 || p.x >= lw || p.y >= lh) return;
    const tile = tileAtPointer(p.x, p.y);
    const map = exploration.map;
    if (tile.tx < 0 || tile.ty < 0 || tile.tx >= map.w || tile.ty >= map.h) return;
    if (!map.explored[tile.ty * map.w + tile.tx]) return;
    const hero = exploration.hero;
    const unit = exploration.unitAt(tile.tx, tile.ty);
    const self = tile.tx === hero.tx && tile.ty === hero.ty;
    if (!self && !map.isWalkable(tile.tx, tile.ty)) return;
    const d = Math.max(Math.abs(tile.tx - hero.tx), Math.abs(tile.ty - hero.ty));
    let label = '';
    let color = '#ffd6ec';
    if (self) label = exploration.onStairs ? `階段を${stairsVerb(save.currentRun?.stageId)}` : '足踏み';
    else if (unit?.kind === 'enemy') {
      label = combat.gaze.locked && combat.gaze.target === unit ? '目が離せない……' : `${unit.name}に${d === 1 ? '攻撃' : '近づく'}`;   // 2026-12-06：だれを選んでいるか、名前で
      color = PINK_HOVER;
      drawGazeRing(g, unit);
      drawTargetMark(g, unit);
    }
    else if (unit?.kind === 'npc') { label = d === 1 ? '話す' : '近づく'; color = '#ffd36b'; }
    else if (exploration.travel && exploration.travel.tx === tile.tx && exploration.travel.ty === tile.ty) label = '移動中';
    const T = B.tile.size;
    const s = battleFx.toScreenRaw(tile.tx * T, tile.ty * T);
    const pulse = 0.55 + 0.25 * Math.sin(clock.time * 6);
    const g0 = g;
    // 2026-12-03：高い床・段・地下のマスは、その高さに（床の重ね描きは高さ 0 なので、台の上を指しても、枠が下の床に出ていた）
    const lift = viewZoom.persp.on ? combat.liftOf({ tx: tile.tx, ty: tile.ty }) : 0;
    g = lift ? g0 : viewZoom.groundBegin(g0, B.render.logicalWidth, B.render.logicalHeight);   // 地面のマス：寄り・傾き・遠近（2026-12-02）
    if (lift) g.save();
    g.lineWidth = 2.5;
    g.strokeStyle = color;
    g.globalAlpha = pulse;
    g.shadowColor = color;
    g.shadowBlur = 10;
    if (lift) viewZoom.liftedRectPath(g, s.x + 3, s.y + 3, T - 6, T - 6, lift);
    else { g.beginPath(); g.roundRect(s.x + 3, s.y + 3, T - 6, T - 6, 10); }
    g.stroke();
    g.globalAlpha = 1;
    g.shadowBlur = 0;
    if (label) {
      g.font = `bold 12px ${B.ui.fontFamily}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineJoin = 'round';
      g.lineWidth = 4;
      g.strokeStyle = 'rgba(40, 0, 25, 0.9)';
      const lb = `♡ ${label}`;
      const put = (gc, px, py) => {   // 文字はまっすぐ
        gc.font = `bold 12px ${B.ui.fontFamily}`; gc.textAlign = 'center'; gc.textBaseline = 'middle'; gc.lineJoin = 'round'; gc.lineWidth = 4;
        gc.strokeStyle = 'rgba(40, 0, 25, 0.9)';
        gc.strokeText(lb, px, py);
        gc.fillStyle = color;
        gc.fillText(lb, px, py);
      };
      if (lift) { const q = viewZoom.liftedAt(s.x + T / 2, s.y + T - 10, lift); put(g, q.x, q.y); }
      else viewZoom.textAt(g, s.x + T / 2, s.y + T - 10, put);
    }
    if (lift) g.restore();
    else viewZoom.groundEnd(g0, g);
  }
  const PINK_HOVER = '#ff4fa3';

  /**
   * 選んでいる子の印（2026-12-06）：足もとの楕円・頭の上の下向きの矢じりと名前。手前に人や置き物がいても、だれを選んでいるか分かるように
   *   絵の上に描く（足もとの楕円も、ほかの子の絵の上に出る）
   */
  function drawTargetMark(g, unit) {
    const th = combat.theme(unit);
    const fw = combat.feetAt(unit);
    const f = battleFx.toScreen(fw.x, fw.y);
    const sc = viewZoom.scaleAt(battleFx.toScreenRaw(fw.x, fw.y)) * viewZoom.k;
    const h = battleFx.toScreen(combat.body(unit).x, combat.head(unit).y - 46);
    const beat = 0.5 + 0.5 * Math.sin(clock.time * 6);
    const T = B.tile.size;
    g.save();
    // 足もとの楕円
    g.lineWidth = 3;
    g.strokeStyle = 'rgba(30, 0, 20, 0.6)';
    g.beginPath(); g.ellipse(f.x, f.y - 2 * sc, T * 0.42 * sc + 2, T * 0.15 * sc + 2, 0, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = th.main;
    g.shadowColor = th.main;
    g.shadowBlur = 8 + 6 * beat;
    g.setLineDash([8, 5]);
    g.lineDashOffset = -clock.time * 20;
    g.beginPath(); g.ellipse(f.x, f.y - 2 * sc, T * 0.42 * sc, T * 0.15 * sc, 0, 0, Math.PI * 2); g.stroke();
    g.setLineDash([]);
    // 頭の上の矢じり（上下にゆれる）
    const ay = h.y - 4 * beat;
    g.fillStyle = th.main;
    g.strokeStyle = 'rgba(40, 0, 25, 0.9)';
    g.lineWidth = 2;
    g.beginPath(); g.moveTo(h.x - 9, ay - 10); g.lineTo(h.x + 9, ay - 10); g.lineTo(h.x, ay + 2); g.closePath();
    g.stroke(); g.fill();
    // 名前
    g.shadowBlur = 0;
    g.font = `bold 13px ${B.ui.fontFamily}`;
    g.textAlign = 'center';
    g.textBaseline = 'bottom';
    g.lineJoin = 'round';
    g.lineWidth = 4;
    g.strokeStyle = 'rgba(40, 0, 25, 0.9)';
    g.strokeText(unit.name, h.x, ay - 13);
    g.fillStyle = '#ffe3f2';
    g.fillText(unit.name, h.x, ay - 13);
    g.restore();
  }

  // 見つめている敵の頭上に、溜まっていく輪（満ちると「目が離せない」）
  function drawGazeRing(g, unit) {
    const gz = combat.gaze;
    if (gz.target !== unit || gz.sec <= 0) return;
    const th = combat.theme(unit);
    const h = battleFx.toScreen(combat.body(unit).x, combat.head(unit).y - 30);
    const k = Math.min(1, gz.sec / B.gaze.startSec);
    const beat = 0.5 + 0.5 * Math.sin(clock.time * (6 + 6 * gz.intensity()));
    g.save();
    g.lineWidth = 3;
    g.strokeStyle = 'rgba(0, 0, 0, 0.5)';
    g.beginPath();
    g.arc(h.x, h.y, 11, 0, Math.PI * 2);
    g.stroke();
    g.strokeStyle = th.main;
    g.shadowColor = th.main;
    g.shadowBlur = 8 + 8 * beat;
    g.beginPath();
    g.arc(h.x, h.y, 11, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k);
    g.stroke();
    g.font = `bold ${gz.locked ? 14 + 3 * beat : 12}px ${B.ui.fontFamily}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = gz.locked ? th.main : '#ffd6ec';
    g.fillText('♥', h.x, h.y + 1);
    g.restore();
  }


  // ずるっこ悪魔ちゃんの罠：足元に、脈打つハートの魔法陣（見えているマスだけ）
  // 特別な階のマス：カジノのルーレット（金の輪と、回る星）・必殺技の印（金のハート）
  // 繁華街：夕暮れから夜へ、画面が紫に沈んでいく（夜はネオンの桃色が縁ににじむ）

  /** おかわりの誘いのボタン（クリックの当たり判定） */
  function getEncoreHits() {
    return encoreHits;
  }

  return { drawLimitFrame, drawMarkLips, drawTwinOrder, blackout, liftBlackout, updateBlackout, drawBlackout, drawPauseText, drawBoundGauge, drawBindFormation, drawHeroDensityAura, updateDensityMood, drawDrainAuras, drawSameAttrEmblem, softEdgeOnPulse, drawSoftEdge, drawSelfPressVignette, drawEncore, tileAtPointer, drawAttackTiles, drawTiles, drawTurnBanner, drawPointerTile, getEncoreHits };
}
