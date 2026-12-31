// File: tools/proof/sweeps.mjs
// コマ数の総ざらい（tools/fps-sweep.mjs）の、調べる場面（2026-12-22）。
//   ひとつの場面 ＝ 女の子を置いて、しくみを始めて、同じゲーム内の秒だけ進める。30 コマ/秒と 120 コマ/秒で、セーブの数字の変わり方を比べる。
//   { id, title, setup（ページの中の式。g・ex・c が使える）, turns（true：1 秒ごとにターンを送る。女の子が技を使う）, mp（我慢を、この値にしておく） }
//   我慢は、ふつうは大きくしておく（尽きると絶頂に入って、比べるものが変わる）

/** 主人公から (dx, dy) に、その子を置く（起きていて、気づいている） */
const put = (id, dx, dy, extra = '') => `{ const h = ex.hero; const p = ex.freeNear(h.tx + ${dx}, h.ty + ${dy}); const e = ex.spawnEnemy(${JSON.stringify(id)}, p.x, p.y, 20); e.dormant = false; e.noticed = true; ${extra} }`;
/** まわりの子を消して、ひとりで始める */
const alone = 'ex.units = ex.units.filter((u) => u.kind === \'hero\');';
const near = (u) => `ex.units.find((x) => x.speciesId === ${JSON.stringify(u)})`;

// 毎コマ動く、女の子ごとのしくみ（battle/girls/*.js の realtime）
const REALTIME = ['plumpGal', 'soleImp', 'sexyBunny', 'traineeSuccubus', 'hipThief', 'witchSuccubus', 'kissBunny', 'hypnoSister', 'twinAngel', 'bigHipBunny', 'backBunny', 'loveBunny', 'pamperOnee', 'gooGirl'];
// 遠隔耳舐め（battle/girls/stage4/earLick.js）
const LICK = ['brattyMaid', 'smugAngel', 'kissDevil', 'lickOnee', 'heartbeatLibrarian', 'tongueFiend'];
// 遠隔スライム（battle/girls/slimeSleeve.js）
const SLIME = ['glassSaint', 'shrinkWitch'];
// 遠くからの技（data/girlShots.js の SHOTS）
const SHOOT = ['thiefChan', 'pinkBreathImp', 'kissmarkCheer', 'fanserviceIdol', 'peonyFox', 'dragonMiko'];
// ターンで動く技（女の子が、自分の番に使う）
const TURN = ['sweetOnee', 'nekoMaid', 'headMaid', 'pressChemist', 'pafuMaid', 'cleavageWitch', 'bustPresident', 'hipDropNurse', 'hipSwayDancer', 'hornNun', 'maidAlly', 'gyaruAlly', 'chinaAlly', 'loverAlly'];   // 後ろの 4 人は、2026-12-31 に敵になった子（docs/four-girls.md）

export const SWEEPS = [
  { id: 'control', title: '主人公ひとり（くらべる元）', setup: alone },
  ...REALTIME.map((id) => ({ id: `rt-${id}`, title: `毎コマのしくみ：${id}`, setup: `${alone} ${put(id, 3, 0)}` })),
  ...LICK.map((id) => ({ id: `lick-${id}`, title: `耳舐め：${id}`, setup: `${alone} ${put(id, 3, 0)}` })),
  { id: 'lick-duo', title: '耳舐め：ふたり（左右）', setup: `${alone} ${put('brattyMaid', 3, 0)} ${put('smugAngel', -3, 0)}` },
  ...SLIME.map((id) => ({ id: `slime-${id}`, title: `遠隔スライム：${id}`, setup: `${alone} ${put(id, 3, 0)}` })),
  ...SHOOT.map((id) => ({ id: `shot-${id}`, title: `遠くからの技：${id}`, setup: `${alone} ${put(id, 4, 0)}` })),
  {
    id: 'bound', title: '拘束（我慢が残っている）',
    setup: `${alone} ${put('fallenSister', 1, 0, 'e.hp = e.maxHp = 1e9;')} c.startBound(${near('fallenSister')}, 'kissHug', true, { answer: 'resist', drainMul: 1 });`
  },
  {
    id: 'climax', title: '拘束 → 我慢が尽きて、ためる → 絶頂', mp: 0,
    setup: `${alone} ${put('fallenSister', 1, 0, 'e.hp = e.maxHp = 1e9;')} c.addDensity?.(600); c.startBound(${near('fallenSister')}, 'kissHug', true, { answer: 'resist', drainMul: 1 });`
  },
  ...TURN.map((id) => ({ id: `turn-${id}`, title: `ターンの技：${id}`, turns: true, setup: `${alone} ${put(id, 1, 0, 'e.hp = e.maxHp = 1e9;')}` }))
];
