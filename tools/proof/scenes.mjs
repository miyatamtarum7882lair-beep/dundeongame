// File: tools/proof/scenes.mjs
// 撮り直せる確認の、場面の一覧（2026-12-21）。ひとつの場面 ＝ まっさらなページから始めて、決まった時刻に、決まった絵を撮る。
//   { id, title, stage（入るステージ。null なら拠点のまま）, clip（撮る範囲。無ければ全画面）, scale, run(p) }
//   p の道具は tools/proof/harness.mjs の open を見る。ページの中の式は、頭に p.G（g・ex・c）を付ける。
//   足し方：この配列に 1 つ足すだけ。時刻は p.step(秒) で進める（本物の時間で待たない）。

/** 主人公のまわりに、動かない相手を置く（敵のターンは、飛ばす） */
const ring = (cells, { freeze = true, species = 'fallenSister' } = {}) => `
  const h = ex.hero; const sp = ${JSON.stringify(species)};   // 階の顔ぶれに左右されないよう、相手は決めておく
  ex.units = ex.units.filter((u) => u.kind === 'hero');
  ${freeze ? 'ex.enemiesAct = (a, done) => done();' : ''}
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
const HUD_TOP = { x: 0, y: 0, width: 520, height: 150 };     // 左上：HP・我慢・スキルの枠
const HUD_TUBE = { x: 0, y: 460, width: 700, height: 620 };  // 左下：濃さの管・オーブ

export const SCENES = [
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
      await p.run(`${p.G} g.save.currentRun.skillCd = {}; return String(c.heroSkill('whirl'));`);
      for (let i = 0; i < 8; i++) { await p.step(0.12); await p.shot(`${i}`); }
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
