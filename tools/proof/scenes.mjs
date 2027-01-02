// File: tools/proof/scenes.mjs
// 撮り直せる確認の、場面の一覧（2026-12-21）。ひとつの場面 ＝ まっさらなページから始めて、決まった時刻に、決まった絵を撮る。
//   { id, title, stage（入るステージ。null なら拠点のまま）, clip（撮る範囲。無ければ全画面）, scale, run(p) }
//   p の道具は tools/proof/harness.mjs の open を見る。ページの中の式は、頭に p.G（g・ex・c）を付ける。
//   足し方：この配列に 1 つ足すだけ。時刻は p.step(秒) で進める（本物の時間で待たない）。

import { rimScene } from './rim.mjs';

/** 主人公のまわりに、動かない相手を置く（敵のターンは、飛ばす） */
const ring = (cells, { freeze = true, species = 'fallenSister' } = {}) => `
  const h = ex.hero; const sp = ${JSON.stringify(species)};   // 階の顔ぶれに左右されないよう、相手は決めておく
  ex.units = ex.units.filter((u) => u.kind === 'hero');
  ${freeze ? 'ex.enemiesAct = (a, done) => done?.();' : ''}
  for (const [dx, dy, hp] of ${JSON.stringify(cells)}) { const e = ex.spawnEnemy(sp, h.tx + dx, h.ty + dy, 1); e.dormant = ${freeze}; e.noticed = true; if (hp) { e.hp = hp; e.maxHp = Math.max(hp, e.maxHp); } }
  return sp;`;
const BIG = 1e9;

/**
 * 「札を出して、0.6 秒後にシーン」の 4 か所（2026-12-22）：札・吹き出しと、シーンの始まりが、重ならないか。
 *   window.__mark（合図の時刻）から、offsets 秒後を撮る。0.55 秒ではまだシーンでなく、0.7 秒ではシーンになっているかも確かめる（ちがえば problems）
 */
const markOn = (re, then = '') => `window.__mark = null; const fx0 = c.fx.bind(c);
  c.fx = (o, ...r) => { if (window.__mark == null && o?.type === 'callout' && ${re}.test(o.text ?? '')) { window.__mark = window.__vt.now; ${then} } return fx0(o, ...r); };`;
const SCENE_AT = [0, 0.3, 0.55, 0.7, 1.0, 1.6];
async function shotsAfterMark(p, id, { maxSec = 20 } = {}) {
  let ok = await p.run('return window.__mark != null;');
  for (let i = 0; i < maxSec * 60 && !ok; i++) { await p.step(1 / 60); ok = await p.run('return window.__mark != null;'); }
  if (!ok) { p.problems.push({ kind: '場面', text: `${id}：合図の札が出なかった` }); return; }
  const late = await p.run('return (window.__vt.now - window.__mark) / 1000;');   // 見つけたのは、札のあと 1 コマ以内
  let t = late;
  for (const sec of SCENE_AT) {
    if (sec > t) { await p.step(sec - t); t = sec; }
    const solo = await p.run(`${p.G} return Boolean(c.solo);`);
    if (sec === 0.55 && solo) p.problems.push({ kind: '場面', text: `${id}：0.55 秒で、もうシーンになっている` });
    if (sec === 0.7 && !solo) p.problems.push({ kind: '場面', text: `${id}：0.7 秒で、まだシーンになっていない` });
    await p.shot(String(Math.round(sec * 100)).padStart(3, '0'));
  }
}
const HERO = { x: 660, y: 380, width: 600, height: 480 };   // 主人公のまわり
const WIDE = { x: 310, y: 300, width: 1300, height: 560 };   // 主人公のまわり（札・吹き出しが切れない広さ）
const HUD_TOP = { x: 0, y: 0, width: 520, height: 150 };     // 左上：魔力・スキルの枠
const HUD_TUBE = { x: 0, y: 460, width: 700, height: 620 };  // 左下：濃さの管・オーブ

export const SCENES = [
  rimScene,
  {
    id: 'iris', title: '階に入ったときの幕', stage: null,
    async run(p) {
      await p.seed();
      await p.run(`${p.G} g.enterStage('dungeon'); return 1;`);
      for (const [i, sec] of [0.1, 0.2, 0.2, 0.2, 0.3].entries()) { await p.step(sec); await p.shot(`${i}`); }
    }
  },
  {
    id: 'pad', title: '攻撃のます目（出る・向き・やめる）', stage: 'dungeon', clip: { x: 460, y: 220, width: 480, height: 400 }, scale: 1,
    async run(p) {
      await p.run(`${p.G} ${ring([[1, 0, BIG], [0, -1, BIG]])}`);
      await p.step(0.2);
      const [x, y] = [700, 420];
      await p.move(x, y, false); await p.press(x, y); await p.step(0.15); await p.shot('0-open');
      await p.move(x + 44, y); await p.step(0.1); await p.shot('1-right');
      await p.move(x + 44, y - 44); await p.step(0.1); await p.shot('2-upright');
      await p.move(x + 2, y + 2); await p.step(0.1); await p.shot('3-cancel');
      await p.release(x + 2, y + 2); await p.step(0.3); await p.shot('4-released');
    }
  },
  {
    id: 'cast', title: '主人公・行商ちゃんの姿（向き・歩き・攻撃・捕まった姿・逃げる。となりの子と、大きさを比べる。2026-12-23）', stage: 'dungeon', clip: HERO, scale: 1,
    async run(p) {
      await p.run(`${p.G} ${ring([[1, 0, BIG]], { species: 'jitoMaid' })}`);
      await p.run(`${p.G} const h = ex.hero; ex.spawn({ kind: 'npc', speciesId: 'merchant', name: '行商ちゃん', spriteId: 'gyousyoumaid', color: '#ffd36b' }, h.tx - 1, h.ty); return 1;`);
      await p.step(0.6);
      for (const [name, x, y] of [['down', 0, 1], ['right', 1, 0], ['up', 0, -1], ['left', -1, 0]]) {
        await p.run(`${p.G} ex.hero.setDir(${x}, ${y}); return 1;`);
        await p.step(0.1); await p.shot(`0-${name}`);
      }
      await p.run(`${p.G} ex.hero.setDir(0, 1); return 1;`);
      for (const tag of ['attack_side', 'attack_up', 'guard', 'hit', 'bound', 'flee', 'down']) {
        await p.run(`${p.G} c.emit('anim', { unit: ex.hero, tag: ${JSON.stringify(tag)} }); return 1;`);
        await p.step(0.2); await p.shot(`1-${tag}`);
        await p.run(`${p.G} c.emit('anim', { unit: ex.hero, tag: 'stop' }); return 1;`);
        await p.step(0.1);
      }
    }
  },
  {
    id: 'merchant', title: '行商ちゃんの引き止め：何も買わずに店を閉じる → 座りこんで、両手を合わせる（2026-12-23）', stage: 'dungeon', clip: HERO,
    async run(p) {
      await p.run(`${p.G} for (const u of [...ex.units]) if (u.kind === 'enemy') ex.removeUnit(u); g.save.currentRun.gold = 9999; const h = ex.hero; window.__m = ex.spawn({ kind: 'npc', speciesId: 'merchant', name: '行商ちゃん', spriteId: 'gyousyoumaid', color: '#ffd36b' }, h.tx - 1, h.ty); return 1;`);
      await p.step(0.6); await p.shot('0-before');
      await p.run(`${p.G} ex.emit('merchant', window.__m); return 1;`);
      await p.step(0.3); await p.shot('1-shop', { clip: { x: 0, y: 0, width: 1920, height: 1080 }, scale: 0.4 });
      await p.key('Escape', 'Escape', 27);
      for (const [i, sec] of [0.2, 0.3, 1.2, 1.4].entries()) { await p.step(sec); await p.shot(`2-${i}`); }
    }
  },
  {
    id: 'hit', title: '通常攻撃の当たり・とどめ', stage: 'dungeon', clip: HERO, scale: 1,
    async run(p) {
      await p.run(`${p.G} ${ring([[1, 0, BIG], [0, -1, 1]])}`);
      await p.step(0.2);
      await p.run(`${p.G} c.heroAttackDir(1, 0); return 1;`);
      for (const [i, sec] of [0.08, 0.08, 0.1, 0.15, 0.3].entries()) { await p.step(sec); await p.shot(`hit-${i}`); }
      await p.step(0.8);
      await p.run(`${p.G} c.heroAttackDir(0, -1); return 1;`);
      for (const [i, sec] of [0.08, 0.08, 0.1, 0.15, 0.3].entries()) { await p.step(sec); await p.shot(`kill-${i}`); }
    }
  },
  {
    id: 'whirl', title: 'スキルが順番に当たる（旋風斬り）', stage: 'dungeon', clip: HERO, scale: 1,
    async run(p) {
      await p.run(`${p.G} ${ring([[1, 0, BIG], [1, -1, BIG], [0, -1, BIG], [-1, 0, BIG], [0, 1, BIG]])}`);
      await p.step(0.2);
      await p.run(`${p.G} c.restoreMana(c.hs.maxMana); return String(c.heroSkill('whirl'));`);
      for (let i = 0; i < 8; i++) { await p.step(0.12); await p.shot(`${i}`); }
    }
  },
  {
    id: 'front', title: '手前に立っている子と、主人公の顔（名札・予告は足もとへ／小さくされたら、頭の輪郭。2026-12-22）', stage: 'dungeon', clip: { ...HERO, height: HERO.height + 90 }, scale: 1,
    async run(p) {
      await p.run(`${p.G} ${ring([[0, 1, 9999]])}`);
      await p.step(0.3);
      await p.shot('1south');
      await p.run(`${p.G} c.planIntents?.(); return '';`);
      await p.step(0.3);
      await p.shot('2intent');
      await p.run(`${p.G} ${ring([[0, 1, 9999], [1, 1, 9999], [-1, 1, 9999], [0, -1, 9999]])}`);
      await p.step(0.3);
      await p.shot('3three');
      await p.run(`${p.G} g.save.currentRun.shrinkUntil = 9999; return '';`);
      await p.step(0.3);
      await p.shot('4small');
    }
  },
  {
    id: 'mow', title: '旋風斬りで、5 人をまとめて倒す（当たる順に、弾けて消える。2026-12-22）', stage: 'dungeon', clip: HERO, scale: 1,
    async run(p) {
      await p.run(`${p.G} ${ring([[1, 0, 1], [1, -1, 1], [0, -1, 1], [-1, 0, 1], [0, 1, 1]])}`);
      await p.step(0.2);
      await p.run(`${p.G} c.restoreMana(c.hs.maxMana); return String(c.heroSkill('whirl'));`);
      for (let i = 0; i < 12; i++) { await p.step(0.12); await p.shot(String(i).padStart(2, '0')); }
    }
  },
  {
    id: 'seal', title: '封印（かかる・押す・あと n・解ける）', stage: 'dungeon',
    async run(p) {
      await p.run(`${p.G} ${ring([[2, 0, BIG]])}`);
      await p.step(0.2);
      await p.run(`${p.G} c.sealHero({ turns: 2, label: '封印のキス', color: '#ff7fb8' }); return 1;`);
      for (const [i, sec] of [0.3, 0.3, 0.3, 0.4].entries()) { await p.step(sec); await p.shot(`on-${i}-hud`, { clip: HUD_TOP, scale: 1 }); await p.shot(`on-${i}-hero`, { clip: HERO, scale: 1 }); }
      await p.key('1', 'Digit1', 49);
      for (const [i, sec] of [0.05, 0.05, 0.08].entries()) { await p.step(sec); await p.shot(`deny-${i}-hud`, { clip: HUD_TOP, scale: 1 }); }
      for (let n = 0; n < 3; n++) {
        await p.step(0.6);
        await p.run(`${p.G} ex.endHeroAction(null); return 1;`);
        await p.step(0.5);
        await p.shot(`turn-${n}-hud`, { clip: HUD_TOP, scale: 1 }); await p.shot(`turn-${n}-hero`, { clip: HERO, scale: 1 });
      }
    }
  },
  {
    id: 'climax', title: '絶頂：射精音の拍で、管から、ぴゅっ', stage: 'dungeon', clip: HUD_TUBE, scale: 1,
    async run(p) {
      await p.run(`${p.G} ${ring([[1, 0, BIG]], { freeze: false })}`);
      await p.run(`${p.G} c.addDensity?.(600);
        window.__beats = []; const a = g.audio; const o = a.playSE.bind(a);
        a.playSE = (id, ...r) => { if (/climax(Burst|LevelDown)/.test(id)) window.__beats.push(Math.round(window.__vt.now)); return o(id, ...r); };
        const e = ex.units.find((u) => u.kind === 'enemy');
        c.startBound(e, 'kissHug', true, { answer: 'resist', drainMul: 1 });   // 選択肢を飛ばして、すぐ拘束
        return Boolean(c.bound);`);
      // 我慢を 0 にして、絶頂に入るまで待つ
      let on = false;
      for (let i = 0; i < 120 && !on; i++) {
        await p.run(`${p.G} if (!c.climax.isClimax()) c.hs.mp = 0; return 1;`);
        await p.step(0.25);
        on = await p.run(`${p.G} return c.climax.isClimax();`);
      }
      if (!on) { p.problems.push({ kind: '場面', text: `climax：絶頂に入らなかった ${await p.run(`${p.G} return JSON.stringify([c.hs.mp, ex.turnCount, Boolean(ex.enemyPhase), Boolean(c.bound), ex.units.length]);`)}` }); return; }
      // 射精音が鳴るたび、その 0.20・0.30・0.40・0.55 秒後を撮る（山は 0.30 秒）
      let seen = await p.run('return window.__beats.length;');
      let n = 0;
      for (let i = 0; i < 400 && n < 3; i++) {
        await p.step(1 / 60);
        const k = await p.run('return window.__beats.length;');
        if (k === seen) continue;
        seen = k;
        for (const [name, sec] of [['a020', 0.2], ['b030', 0.1], ['c040', 0.1], ['d055', 0.15]]) { await p.step(sec); await p.shot(`beat${n}-${name}`); }
        seen = await p.run('return window.__beats.length;');
        n++;
      }
    }
  },
  {
    id: 'webbeat', title: '絶頂の拍ごとに、その子のスキルウェブが進む（2026-12-22）', stage: 'dungeon', clip: { x: 60, y: 200, width: 620, height: 330 }, scale: 1,
    async run(p) {
      await p.run(`${p.G} ${ring([[1, 0, BIG]], { freeze: false })}`);
      await p.run(`${p.G} c.addDensity?.(600);
        const e = ex.units.find((u) => u.kind === 'enemy');
        (g.save.persistent.skillTrees ??= {})[e.speciesId] = { pts: { charm: 12, cruel: 12, tease: 12 }, complete: false };
        window.__web = 0; const t = g.densityFeed; const o = t.launch.bind(t); t.launch = (...a) => { window.__web += 1; return o(...a); };
        c.startBound(e, 'kissHug', true, { answer: 'resist', drainMul: 1 });
        return Boolean(c.bound);`);
      let on = false;
      for (let i = 0; i < 120 && !on; i++) {
        await p.run(`${p.G} if (!c.climax.isClimax()) c.hs.mp = 0; return 1;`);
        await p.step(0.25);
        on = await p.run(`${p.G} return c.climax.isClimax();`);
      }
      if (!on) { p.problems.push({ kind: '場面', text: 'webbeat：絶頂に入らなかった' }); return; }
      await p.step(2.4);
      await p.shot('00before');
      let seen = await p.run('return window.__web;');
      let n = 0;
      const counts = [];
      for (let i = 0; i < 20 * 14 && n < 9; i++) {   // 拍ごとに：届いて咲くところ（0.45 秒後）
        await p.step(0.05);
        const k = await p.run('return window.__web;');
        if (k === seen) continue;
        seen = k;
        n += 1;
        await p.step(0.45);
        await p.shot(`beat${n}`);
        counts.push(await p.run(`${p.G} return g.densityFeed.panel?.track?.count ?? 0;`));
      }
      for (let i = 0; i < 40 && on; i++) { await p.step(0.2); on = await p.run(`${p.G} return c.climax.isClimax();`); }
      await p.step(0.5);
      await p.shot('90end');
      if (!(counts.at(-1) > counts[0])) p.problems.push({ kind: '場面', text: `webbeat：拍ごとに進まなかった（${counts.join('・')}）` });
      await p.step(2.5);
      await p.shot('91after');
    }
  },
  // ---- 2026-12-22：札を出して、0.6 秒後にシーン（4 か所） ----
  {
    id: 'sleeve', title: 'スライムの筒だけで果てる（札 → 0.6 秒でシーン）', stage: 'dungeon',
    async run(p) {
      // 筒の魔法の子を、2 マス先に。かけ直しの時計（recastSec）で、ひとりでに唱える
      await p.run(`${p.G} ${ring([[2, 0, BIG]], { freeze: false, species: 'glassSaint' })}`);
      // 筒が動きだしたら：とろみ 100・限界で絶頂ゲージが底（ゲームでは、ここで果てる）。限界は、札が出るまでのあいだだけ
      await p.run(`${p.G} ${markOn('/スライムの筒だけで/', 'delete c.limitOn; delete c.limitAtFloor;')} return 1;`);
      let pump = false;
      for (let i = 0; i < 20 * 60 && !pump; i++) { await p.step(1 / 60); pump = await p.run(`${p.G} return c.slSleeve?.phase === 'pump';`); }
      await p.run(`${p.G} g.save.currentRun.slimeMelt = 100; c.limitOn = () => true; c.limitAtFloor = () => true; return 1;`);
      await shotsAfterMark(p, 'sleeve', { maxSec: 3 });
    }
  },
  {
    id: 'drainSlime', title: 'お腹のスライムだけで果てる（札 → 0.6 秒でシーン）', stage: 'dungeon',
    async run(p) {
      await p.run(`${p.G} ${ring([[1, 0, BIG]])}`);
      await p.step(0.2);
      // 限界のあいだのターン（drainSlimeLimitTurn）を、その場で 1 回。限界は、この呼び出しのあいだだけ
      await p.run(`${p.G} ${markOn('/お腹のスライムだけで/')}
        const e = ex.units.find((u) => u.kind === 'enemy');
        g.save.currentRun.slimeClimaxAt = null;
        c.limitOn = () => true; c.limitFloor = () => 0; c.hs.mp = 1;
        try { c.drainSlimeLimitTurn({ by: e.id }); } finally { delete c.limitOn; delete c.limitFloor; }
        return 1;`);
      await shotsAfterMark(p, 'drainSlime', { maxSec: 1 });
    }
  },
  {
    id: 'gimmick', title: '仕掛けで我慢が尽きる（数字 → 0.6 秒で見とれるシーン）', stage: 'dungeon',
    async run(p) {
      await p.run(`${p.G} ${ring([[1, 0, BIG]])}`);
      await p.step(0.2);
      // 拘束の外では、我慢は 1 より下がらない（限界になる）。果てるのは、おねだり・イベントのとき（limitBypass）
      await p.run(`${p.G} const e = ex.units.find((u) => u.kind === 'enemy'); c.limitBypass = true; c.hs.mp = 3; window.__mark = window.__vt.now; c.gimmickDrain(e, 1, 'hand', '格子の手'); return 1;`);
      await shotsAfterMark(p, 'gimmick', { maxSec: 1 });
    }
  },
  {
    id: 'release', title: '出しきりの誘いを受ける（台詞 → 0.6 秒でシーン）', stage: 'dungeon',
    async run(p) {
      await p.run(`${p.G} ${ring([[1, 0, BIG]], { species: 'nekoMaid' })}`);
      await p.step(0.2);
      await p.run(`${p.G} const e = ex.units.find((u) => u.kind === 'enemy'); window.__mark = window.__vt.now; c.releaseAnswer(e, { answer: 'accept' }); return 1;`);
      await shotsAfterMark(p, 'release', { maxSec: 1 });
    }
  },
  {
    id: 'gauge', title: '管の縁・我慢 30%・限界 0／50／70／99・絶頂と復帰', scale: 1,
    async run(p) {
      const run = (code) => p.run(p.G + code);
      const size = await run('return innerWidth / 1280;');
      const clip = { x: 0, y: 280 * size, width: 370 * size, height: 440 * size };
      const frames = {};
      const frame = async (name, code, sec = 0.65) => {
        await run(code + ' return 1;');
        await p.step(sec, { fps: 30 });
        await p.shot(name, { clip });
        frames[name] = await run(`const { clusterAt } = await import('/src/app/draw/gaugeCluster.js');
          const at = clusterAt(), t = at.tube, o = at.level;
          const T = c.B.tubeGauge;
          const distance = Math.hypot(t.x + T.corner - o.x, t.y + t.h - T.corner - o.y);
          return { x: o.x, y: o.y, wx: at.web.x, wy: at.web.y, w: t.w, h: t.h,
            gap: distance - o.r - T.ring - T.corner - T.rim - T.stroke / 2, limit: c.limitReading(), density: c.expDensity() };`);
      };
      await run(`${ring([])}`);
      await frame('full', 'c.hs.mp = c.hs.maxMp;');
      await frame('hit', 'c.hs.mp -= 120;', 0.1);
      await frame('hit2', 'c.hs.mp -= 80;', 0.15);
      await frame('large', 'c.hs.mp = Math.floor(c.hs.maxMp * 0.3); g.save.currentRun.expDensity = c.B.expDensity.layer * 0.62;', 1.45);
      await frame('start', 'c.enterLimit();', 1.4);
      // 各段で同じ技 10 回ぶんをまとめて加え、限界に合わせて濃くなる量も比べる。
      const gain = 'c.addLimitDensity(c.B.limit.density * 10);';
      await frame('half', 'c.hs.mp = c.hs.maxMp / 2;' + gain, 1.4);
      await frame('outside', 'c.hs.mp = c.limitFloor();' + gain, 1.4);
      await frame('near', 'c.hs.mp = Math.round(c.hs.maxMp * 0.01);' + gain, 1.4);
      await frame('peak', 'c.hs.mp = 0; c.climax.tryStart({ bound: true, mp: 0 });');
      await frame('after', 'c.climax.finish();', 1.4);
      const { full, large, start, half, outside, near, peak, after } = frames;
      const d50 = half.density - start.density, d70 = outside.density - half.density, d99 = near.density - outside.density;
      const ok = d50 > 0 && d50 < d70 && d70 < d99 && start.limit === 0 && half.limit === 50 && outside.limit === 70 && near.limit === 99 && peak.limit === 100 &&
        start.gap > half.gap && half.gap > outside.gap && outside.gap > near.gap && near.gap < 3 && peak.gap > 0 &&
        start.x === full.x && after.x === full.x && after.y === full.y && after.w === full.w && large.w === start.w &&
        Object.values(frames).every((v) => v.wx === full.wx && v.wy === full.wy);
      if (!ok) p.problems.push({ kind: '場面', text: '管とオーブの間隔・復帰・濃さ・ウェブの位置 ' + JSON.stringify(frames) });
    }
  },
  {
    id: 'brink', title: '限界のとどめ：管の目盛り・「あと、ひと押し」・「受けると、果てる」の予告（2026-12-22）', stage: 'dungeon',
    async run(p) {
      await p.run(`${p.G} ${ring([[1, 0, BIG], [-1, 0, BIG]], { species: 'plumpGal' })}`);
      await p.run(`${p.G} c.enterLimit(); return 1;`);
      await p.step(3);
      await p.run(`${p.G} c.hs.mp = Math.round(c.hs.maxMp * 0.7); return 1;`);
      await p.step(0.6);
      await p.shot('1line-hud', { clip: HUD_TOP, scale: 1 });
      await p.run(`${p.G} c.hs.mp = Math.round(c.hs.maxMp * 0.45); return 1;`);
      for (const [name, sec] of [['2a', 0.3], ['2b', 0.5], ['2c', 0.9]]) { await p.step(sec); await p.shot(`${name}-hud`, { clip: HUD_TOP, scale: 1 }); await p.shot(`${name}-hero`, { clip: WIDE, scale: 0.8 }); }
      const ok = await p.run(`${p.G} return Boolean(g.save.currentRun.limit?.brink);`);
      if (!ok) p.problems.push({ kind: '場面', text: 'brink：「あと、ひと押し」が出なかった' });
      await p.step(3);
      // 連携の構え：札に「受けると、果てる」
      await p.run(`${p.G} const [a, b] = ex.units.filter((u) => u.kind === 'enemy'); a.intent = { kind: 'combo', partnerId: b.id, mark: null, comboName: c.comboOf(a, b).def.name, unique: true }; c.markIntentEdge?.(a); return Boolean(a.intent.finish);`);
      await p.step(0.3);
      await p.shot('3intent', { clip: WIDE, scale: 0.8 });
    }
  },
  {
    id: 'again', title: 'もう一度、寸止め（2 回め）→ 決壊（〈寸止めの決壊〉。2026-12-22）', stage: 'dungeon',
    async run(p) {
      await p.run(`${p.G} ${ring([[1, 0, BIG]], { species: 'plumpGal' })}`);
      // くじは、1 回だけ、かならず当てる
      await p.run(`${p.G} const e = ex.units.find((u) => u.kind === 'enemy'); e.dormant = false;
        const o = c.edgeAgain.bind(c); let used = false; window.__mark = null;
        c.edgeAgain = () => { if (used) return false; used = true; const r = Math.random; Math.random = () => 0; try { const ok = o(); if (ok) window.__mark = window.__vt.now; return ok; } finally { Math.random = r; } };
        c.enterLimit(); c.startBound(e, 'plumpHold', true, { answer: 'resist', drainMul: 1 }); return Boolean(c.bound);`);
      await p.step(2.5);
      await p.run(`${p.G} c.hs.mp = 5; return 1;`);
      let ok = false;
      for (let i = 0; i < 60 * 14 && !ok; i++) { await p.step(1 / 60); ok = await p.run('return window.__mark != null;'); }
      if (!ok) { p.problems.push({ kind: '場面', text: 'again：もう一度の寸止めが、起きなかった' }); return; }
      for (const [name, sec] of [['1a', 0.1], ['1b', 0.4], ['1c', 0.7], ['1d', 1.0]]) { await p.step(sec); await p.shot(name); }
      let kind = null;
      for (let i = 0; i < 60 * 16 && !kind; i++) { await p.step(1 / 60); kind = await p.run(`${p.G} return c.climax.isClimax() ? JSON.stringify(c.climaxKind) : null;`); }
      if (!/edgeBreak/.test(kind ?? '')) p.problems.push({ kind: '場面', text: `again：名乗りが ${kind}` });
      for (const [name, sec] of [['2a', 0.5], ['2b', 2.7], ['2c', 0.6]]) { await p.step(sec); await p.shot(name); }   // 溜めの 3 秒のあと、弾けた瞬間に名乗る
    }
  },
  {
    id: 'beg', title: 'おねだりの 5 択 → 「ふたりで」 → 〈連携で・自分から〉（2026-12-22）', stage: 'dungeon',
    async run(p) {
      await p.run(`${p.G} ${ring([[1, 0, BIG]], { species: 'plumpGal' })}`);
      await p.run(`${p.G} const T = await import('/src/battle/skillTree.js'); T.addTreePoints(g.save.persistent, 'plumpGal', { charm: 60, cruel: 60, tease: 60 }, c.B);
        const m = ex.spawnEnemy('bustSuccubus', ex.hero.tx - 1, ex.hero.ty, 1); m.noticed = true; m.hp = m.maxHp = 1e9;
        for (const u of ex.units) u.dormant = false;   // 眠っている子には、おねだりできない（敵の番は、飛ばしてある）
        ex.hero.setDir(1, 0); c.enterLimit(); return 1;`);
      await p.step(3);
      const n = await p.run(`${p.G} return c.begOptions(c.begTarget()).length;`);
      if (n !== 5) p.problems.push({ kind: '場面', text: `beg：選択肢が ${n} つ（5 つのはず）` });
      await p.key('b', 'KeyB', 66);
      await p.step(0.3);
      await p.shot('1panel');
      await p.key('5', 'Digit5', 53);
      await p.step(1.5);
      await p.shot('2answer');
      await p.key('Enter', 'Enter', 13);
      let on = false;
      for (let i = 0; i < 40 && !on; i++) { await p.step(0.35); await p.key('Enter', 'Enter', 13); on = await p.run(`${p.G} return Boolean(c.climaxKind);`); }   // 台詞を送って、果てるまで
      if (!on) p.problems.push({ kind: '場面', text: 'beg：果てなかった' });
      const label = await p.run(`${p.G} return JSON.stringify(c.climaxKind);`);
      if (!/combo/.test(label ?? '') || !/selfAccept/.test(label ?? '')) p.problems.push({ kind: '場面', text: `beg：名乗りが ${label}` });
      for (const [name, sec] of [['3a', 0.3], ['3b', 0.5], ['3c', 1.0], ['3d', 0.7], ['3e', 0.7], ['3f', 0.7], ['3g', 0.7]]) { await p.step(sec); await p.shot(name); }
    }
  },
  {
    id: 'encore', title: 'おかわりの誘い（段ごと・カーソル・答え。2026-12-27）', stage: 'dungeon',
    async run(p) {
      const start = `${p.G} const h = ex.hero; ex.units = ex.units.filter((u) => u.kind === 'hero'); ex.enemiesAct = (a, done) => done?.();
        const us = [['kissDevil', 1, 0], ['thiefChan', -1, 1]].map(([id, dx, dy]) => { const e = ex.spawnEnemy(id, h.tx + dx, h.ty + dy, 3); e.noticed = true; e.setDir(-dx, -dy); return e; });
        c.hs.maxMp = 200; c.hs.mp = 160; c.climax.afterglowLeft = 5; c.p.drainedBy = { kissDevil: 5230 };
        c.startEncore(us, { taken: new Map([[us[0], 340]]), binders: [] }); return 1;`;
      await p.run(start);
      await p.step(0.8); await p.shot('0-after');
      await p.step(1.4); await p.shot('1-beat0');
      await p.step(3.8); await p.shot('2-beat1');
      await p.step(3.2); await p.shot('3-beat2');
      const at = (a) => p.run(`${p.G} for (let y = 0; y < 720; y += 6) for (let x = 0; x < 1280; x += 6) if (g.effects.encoreHitAt(x, y) === '${a}') return [(x + 40) * 1.5, (y + 20) * 1.5]; return null;`);
      const yes = await at('accept');
      if (!yes) { p.problems.push({ kind: '場面', text: 'encore：答えが見つからない' }); return; }
      await p.move(yes[0], yes[1], false); await p.step(0.25); await p.shot('4-hover-yes');
      const no = await at('refuse');
      if (no) { await p.move(no[0], no[1], false); await p.step(0.25); await p.shot('5-hover-no'); }
      await p.key('2', 'Digit2', 50); await p.step(0.3); await p.shot('6-cling');
      await p.key('2', 'Digit2', 50); await p.step(0.2); await p.key('2', 'Digit2', 50);
      await p.step(0.25); await p.shot('7-refused');
      if (await p.run(`${p.G} return Boolean(c.encore);`)) p.problems.push({ kind: '場面', text: 'encore：3 回ふりきっても、離れられない' }); await p.step(0.6); await p.shot('7-refused2');
      await p.step(2.5);
      await p.run(start);
      await p.step(2.4); await p.run(`${p.G} c.answerEncore('accept'); return 1;`);
      await p.step(0.25); await p.shot('8-accepted'); await p.step(0.5); await p.shot('8-accepted2'); await p.step(1.0); await p.shot('8-accepted3');
    }
  },
  {
    id: 'finisher', title: '必殺技が、ひとりずつ順番に当たる', stage: 'dungeon', clip: HERO, scale: 1,
    async run(p) {
      await p.run(`${p.G} ${ring([[1, 0, BIG], [1, -1, BIG], [0, -1, BIG], [-1, 0, BIG], [0, 1, BIG]])}`);
      await p.step(0.2);
      const n = await p.run(`${p.G} g.save.currentRun.finGauge = c.finNeed(); window.__hits = []; const o = c.skillHit.bind(c);
        c.skillHit = (u, ...r) => { window.__hits.push([u.tx - ex.hero.tx, u.ty - ex.hero.ty, Math.round(window.__vt.now)]); return o(u, ...r); };
        c.finFire(); return window.__hits.length;`);
      if (n < 5) p.problems.push({ kind: '場面', text: `finisher：当たったのが ${n} 人（5 人のはず）` });
      for (let i = 0; i < 14; i++) { await p.step(0.1); await p.shot(String(i).padStart(2, '0')); }   // 必殺の止め（0.45 秒）のあと、0.1 秒ずつ 5 人
    }
  }
];
