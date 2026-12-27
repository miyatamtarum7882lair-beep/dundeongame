// File: src/ui/screen/density.js
// 経験値の濃さと、吸われる光：体のまわりの光・ささやき・キスの跡
import { drawDensityAura, densityTierOf } from '../densityAura.js';
import { markStacks } from '../../battle/defeatMarks.js';

const DENSITY_MURMURS = ['（濃くなりすぎてる……次に捕まったら……）', '（体の奥が、どろっとして……熱い……）', '（だめ……今、捕まったら、ぜんぶ……）', '（匂い、きっと漏れてる……）'];
const DENSITY_SNIFFS = ['くんくん……♡ すっごく濃い匂い', 'あっちから、どろっどろの匂いがする♡', 'ねえ、そんなに濃くして……誘ってるの？♡', 'いま捕まえたら、すっごいことになりそ♡'];

/** 経験値の濃さと、吸われる光：体のまわりの光・ささやき・キスの跡 */
export function createDensityMood({ B, save, combat, exploration, battleFx, clock, isTitle }) {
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

  return { drawMarkLips, drawHeroDensityAura, updateDensityMood, drawDrainAuras };
}
