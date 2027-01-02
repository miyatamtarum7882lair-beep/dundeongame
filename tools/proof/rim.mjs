// File: tools/proof/rim.mjs
// 屋内の縁の光。燭台とカメラを動かさず、左・手前・右に立つ人を順に入れ替える。

// この関数だけを確認用のページに送る。歩きと計測にも、同じ壁・同じ灯りを使う。
async function setup(mode) {
  const { plainFloor } = await import('/tools/testFixtures.mjs');
  const { FloorMap } = await import('/src/dungeon/floorMap.js');
  const { TILE } = await import('/src/dungeon/tiles.js');
  const { rimLight, rimAt } = await import('/src/ui/life/lean.js');
  rimLight.enabled = true;   // 時計を止める前に両方の描画で使う絵を用意する
  const g = window.__game, ex = g.exploration, h = ex.hero, view = g.dungeonView;
  const x = 17, y = 8;   // (17, 6) の壁に燭台が付く。stone/walls.js の torchAt
  plainFloor(ex);
  ex.castWeights = null;
  ex.units = [h];
  ex.enemiesAct = (a, done) => done?.();
  ex.traps = [];
  ex.fountain = null;
  ex.partAltars = [];
  view.fallen = [];
  // 階の柱・段・橋や、ほかの部屋のシャンデリアを残さない。
  const { w, h: rows, stageId, dcfg, stairs } = ex.map;
  const tiles = new Uint8Array(w * rows).fill(TILE.FLOOR);
  tiles.fill(TILE.WALL, 0, (y - 1) * w);
  const m = ex.map = new FloorMap({ w, h: rows, tiles, stageId, dcfg, terrain: 'stone', rooms: [], start: { x, y }, stairs });
  m.explored.fill(1);
  m.visible.fill(1);
  m.isVisible = () => true;

  // 画面のまん中の燭台だけを残す。壁の光と床の光だまりは本番のまま。
  const lights = view.lightsPersp.bind(view);
  view.lightsPersp = (...args) => lights(...args).filter(L =>
    !L.own && (!L.ry || L.ry < L.r) && Math.abs(L.x - g.B.render.logicalWidth / 2) < 1);
  if (mode === 'bench') {
    // 画面端の 2 人も光を受けるよう、計測のときだけ光だまりを広げる。
    const center = view.lightsPersp;
    view.lightsPersp = (...args) => center(...args).map(L => ({ ...L, r: L.r * 1.25, ry: L.ry * 1.25 }));
  }
  view.unitLights = () => {};
  const follow = view.followHero.bind(view), pose = view.poseOf.bind(view);
  let camera = false;
  view.followHero = F => {
    camera = true;
    try { follow(F); } finally { camera = false; }
  };
  // 歩くときだけ、主人公を実際の速さで横切らせる。足を出すリズムはゲームに任せる。
  let walkX = x - 3;
  view.poseOf = (u, p, map) => {
    if (camera && u === h) return { x, y };
    if (mode === 'walk' && u === h) return { x: walkX, y };
    return pose(u, p, map);
  };

  const put = (u, dx, dy = 0) => {
    u.moveTo(x + dx, y + dy);
    u.beginTurn();
    u.setDir(0, 1);
  };
  put(h, mode === 'walk' ? -3 : 0);
  const people = [h];
  const count = mode === 'bench' ? 10 : mode === 'walk' ? 0 : 2;
  for (let i = 0; i < count; i++) {
    const dx = (i % 2 ? 1 : -1) * (1 + Math.floor(i / 2));
    const e = ex.spawnEnemy(i % 2 ? 'thiefChan' : 'headMaid', x + dx, y, 1);
    Object.assign(e, { dormant: false, noticed: true, elite: false, cloaked: false, appearFx: null });
    put(e, dx);
    people.push(e);
  }
  const arrange = turn => people.forEach((u, i) => put(u, 2 * (((i + turn) % 3) - 1)));
  if (mode === 'still') arrange(0);
  if (mode === 'walk') h.setDir(1, 0);

  window.__rim = {
    arrange,
    walk(sec) { walkX = x - 3 + Math.max(0, Math.min(6, sec / g.B.explore.moveSec)); },
    render(enabled) {
      rimLight.enabled = enabled;
      g.renderOnce();
    },
    info() {
      return {
        ms: performance.now(), moveSec: g.B.explore.moveSec, lamps: view._lamps,
        units: view._drawn.map(({ unit, q }) => ({ kind: unit.kind, id: unit.speciesId, ...q, rim: rimAt(unit, performance.now() / 1000) }))
      };
    }
  };
  return true;
}

export async function prepareRim(p, mode = 'still') {
  const ready = await p.run(`return await (${setup.toString()})(${JSON.stringify(mode)});`);
  if (!ready) throw new Error(JSON.stringify(p.problems));
  await p.step(2);
}

export const rimScene = {
  id: 'rim', title: '縁の光。燭台の左・手前・右に立つ主人公と白い服・暗い服の子', stage: 'dungeon',
  clip: { x: 540, y: 358, width: 840, height: 480 }, scale: 1,
  async run(p) {
    await prepareRim(p);
    for (let turn = 0; turn < 3; turn++) {
      if (turn) {
        await p.run(`window.__rim.arrange(${turn});`);
        await p.step(2);   // 前の位置の影の向きが落ち着くまで
      }
      const info = await p.run('return window.__rim.info();');
      if (info?.lamps?.length !== 1 || info?.units?.length !== 3) throw new Error('燭台と 3 人がそろわない ' + JSON.stringify(info));
      for (const enabled of [false, true]) {
        // この間、時計は進めない。髪や目の絵・燭台のゆらぎも同じコマで比べる。
        await p.run(`window.__rim.render(${enabled});`);
        await p.shot(`${turn}-${enabled ? 'on' : 'off'}`);
      }
    }
  }
};
