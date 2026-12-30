// File: src/battle/combatMeadowFloors.js
// Combat のメソッド群：ステージ 2（甘い香りの草原）だけの特別な階（2026-11-23。data/floorThemes.js の stages: ['meadow']）。
//   数値は balance.js の floorThemes.themes。combatFloor.js の floorStart / floorTurn / floorExit から呼ぶ
//   姫のお茶会：階段のそばに、お茶会の席。主（姫の分身）とお客の子が座って待っている。席のそばにいると、
//               毎ターン、まわりの子みんなに「お茶うけ」として少しずつ経験値を吸われる（品評される）
//   収穫祭：その階で主人公から搾った量を、女の子たちが競う。いちばんの子は「収穫の女王」（王冠・吸う量 +）。
//           ときどき収穫の鐘が鳴って、みんな集まってくる。階を出るとき、順位が発表され、女王のウェブが育ち、次の階まで追ってくる
//   夕暮れの野ばら：階に入ってから、だんだん日が暮れる。視界が狭くなり、濃いほど匂いで見つかる。野ばら（花）の香りも濃くなる
import { chebyshev, bfsDistances } from '../dungeon/gridMath.js';
import { pick, shuffle } from '../core/util.js';
import { TILE, DECO } from '../dungeon/tiles.js';
import { levelAt } from '../dungeon/levels.js';

const CFG = (c, id) => c.B.floorThemes.themes[id] ?? {};

// ---- 台詞（主人公はしゃべらない。女の子が、主人公の心の中を代わりに言う） ----
const TEA = {
  welcome: ['ようこそ、わたくしのお茶会へ♡ ……お茶うけは、あなたですわ', 'あら、ちょうどよいところに。お茶うけが、歩いてきましたわ♡', 'お席はご用意してありますの。……逃げるのは、お行儀が悪くてよ', 'まあ、震えていらっしゃるの？ 熱いお茶は、まだですわよ'],
  host: ['まあ、濃いお茶うけ。……もっと、召しあがれ？ いいえ、召しあがるのは、わたくしたちですわ♡', 'お行儀よく座っていなさいな。……ほら、またこぼれた♡', 'このお茶うけ、ずいぶん素直な味ですのね♡', '負けたくないお顔のまま、注がれていくのね。風流ですわ', 'みなさま、遠慮なさらずに。おかわりは、まだまだありますわ'],
  guest: ['ん〜♡ おいし。ちょっと薄いけど', 'ねえ、これおかわりある？ ……あ、本人に聞けばいっか♡', 'いい香り……ほら、自分から差し出してるよ？', 'みんなで少しずつ、ね♡ 一人じめはお行儀悪いもん', 'お茶より、こっちのほうが甘いね', '座ってるだけでいいんだよ？ 注いでくれるのは、自分だもん'],
  wake: ['あら、お客さま♡ どうぞ、お席へ', 'いらっしゃ〜い♡ お茶会、はじまるよ', 'あ、お茶うけが来た♡', 'お席、空いてるよ？ まんなかの、いちばんいいところ']
};
const HARVEST = {
  start: ['今日は収穫祭♡ いちばんたくさん搾った子が、女王さまね', 'みんな〜、収穫の時間だよ♡ 勝負ね？', '実りは、ひとりぶんだけ。早いもの勝ちだよ？', 'きみの経験値、誰がいちばん搾れるかな♡'],
  crown: ['やった、わたしがいちばん♡ ……ほら、もっと出して？ 女王さまのために', 'ぬいちゃった♡ きみ、わたしに搾られるのが、いちばん気持ちいいんでしょ？', 'ふふ、王冠はわたしのもの。……次も、わたしに出してね♡', 'みんな見てる？ この子、わたしでいちばん出すんだよ', 'きみ、負けたくないって顔して、いちばん出してたね'],
  lost: ['あっ、ぬかれた！ ……ねえ、わたしにも、もっとちょうだい', 'ずるい〜。きみ、あの子のほうがいいの？', 'ふーん、あの子にはいっぱい出すんだ……', '待ってて、すぐ取り返すから。……ね、きみ？', '王冠、返してもらうよ？ きみの経験値で'],
  bell: ['収穫の鐘♪ ……みんな、集まって〜♡', 'からーん♪ 実りの時間だよ♡', '鐘が鳴ったら、刈り入れだよ♡', 'みんな、刈り入れ〜♡ 実りは、ここ'],
  win: ['今日の収穫、わたしがいちばん♡ ……この子、次の階まで、わたしが連れてくね', '女王さまは、わたし♡ ごほうびに、この子はもらってくね', 'いちばん搾ったのは、わたし。きみも、分かってたでしょ？', '収穫祭は、おしまい♡ ……実りの残りは、次の階でね']
};
const DUSK = {
  steps: ['日が傾いてきた……野ばらの香りが、少し濃い', '夕暮れ……足もとが、見えにくくなってきた', '日が沈んだ……野ばらの香りに、包まれている'],
  smell: ['くんくん……♡ 暗くなってきたけど、匂いでわかるよ', '夕方の風に、きみの匂いがのってる♡', 'ばらの香りより、きみのほうが甘いよ？', '暗くても平気。どこにいるか、ちゃんと分かるから', '夜になったら、こっちの番だよ？']
};

export const meadowFloorMethods = {
  // ---------------- 階の始まり ----------------
  meadowFloorStart(theme) {
    this.teaTable = null;
    this.harvestFest = null;
    if (this.exp.map) { this.exp.map.duskR = null; this.exp.map.duskK = 0; }
    if (!theme) return;
    if (theme.id === 'teaParty') this.teaSetup();
    if (theme.id === 'harvestFest') this.harvestSetup();
    if (theme.id === 'duskRoses') this.duskStep(true);
  },

  meadowFloorTurn() {
    const t = this.floorTheme();
    if (!t) return;
    if (t.id === 'teaParty') this.teaTurn();
    if (t.id === 'harvestFest') this.harvestTurn();
    if (t.id === 'duskRoses') this.duskStep(false);
  },

  meadowFloorExit() {
    const t = this.floorTheme();
    if (t?.id === 'harvestFest') this.harvestResult();
    this.teaTable = null;
    this.harvestFest = null;
  },

  // ---------------- 姫のお茶会 ----------------
  /** 階段のそばの、まわり 8 マスが床のマスに、お茶会の席（通れない・向こうは見える）。そのまわりに、主とお客の子 */
  teaSetup() {
    const C = CFG(this, 'teaParty');
    const map = this.exp.map;
    const st = map.stairs;
    if (!st) return;
    const w = map.w;
    const walk = (x, y) => map.isWalkable(x, y);
    const fromStairs = bfsDistances(w, map.h, walk, st.x, st.y);
    const [dMin, dMax] = C.stairsDist ?? [3, 7];
    const open8 = (x, y) => {
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if ((dx || dy) && (!walk(x + dx, y + dy) || this.exp.unitAt(x + dx, y + dy) || (x + dx === st.x && y + dy === st.y))) return false;
        // 2026-12-31：机と席は、平らな地面に、何も無い所だけ（台へ上がる口をふさいだり、泉や宝箱の上に机が乗ったりしていた）
        if (levelAt(map, x + dx, y + dy) !== 0 || this.exp.spotTaken(x + dx, y + dy) || (this.exp.floorTraps ?? []).some((t) => t.x === x + dx && t.y === y + dy)) return false;
      }
      return !this.exp.unevenAt(x, y);
    };
    const cands = [];
    const find = (far) => {
      for (let y = 2; y < map.h - 2; y++) for (let x = 2; x < w - 2; x++) {
        const d = fromStairs[y * w + x];
        if (d < dMin || d > far || this.exp.unitAt(x, y) || !open8(x, y)) continue;
        cands.push({ x, y });
      }
    };
    find(dMax);
    if (!cands.length) find(C.stairsFar ?? 12);   // 段や木の多いマップ：もう少し先まで
    const hero = this.exp.hero;
    for (const c of shuffle(cands, Math.random)) {
      const k = c.y * w + c.x;
      const before = [map.tiles[k], map.deco[k]];
      map.tiles[k] = TILE.WALL;
      map.deco[k] = DECO.TABLE;
      const dist = bfsDistances(w, map.h, walk, hero.tx, hero.ty);
      if (dist[st.y * w + st.x] < 0) { map.tiles[k] = before[0]; map.deco[k] = before[1]; continue; }   // 階段に行けなくなる：やめる
      map.computeEdges?.();
      this.teaTable = { x: c.x, y: c.y, welcomed: false };
      break;
    }
    if (!this.teaTable) return;
    // 席：主（姫の分身。強い）と、お客の子
    const T = this.teaTable;
    const seats = [[0, -1], [-1, 0], [1, 0], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]].map(([dx, dy]) => ({ x: T.x + dx, y: T.y + dy }));
    const n = Math.min(seats.length, C.seats ?? 3);
    for (let i = 0; i < n; i++) {
      const s = seats[i];
      const sp = i === 0 ? 'princess' : this.exp.randomSpecies?.();
      const u = sp ? this.exp.spawnEnemy(sp, s.x, s.y) : null;
      if (!u) continue;
      u.teaSeat = { x: s.x, y: s.y };
      u.setDir?.(T.x - s.x, T.y - s.y);
      if (i === 0) {
        u.level += C.hostLevel ?? 0;
        u.toughMul = (u.toughMul ?? 1) / (C.hostHpMul ?? 1);
        u.name = `お茶会の主・${u.name}`;
        u.teaHost = true;
      }
    }
    this.emit('log', 'girlNote', { text: '階段のそばに、お茶会の席がある……座っている子たちが、こちらを待っている' });
  },

  /** お茶会の子（席についている・席のそばにいる） */
  teaGirls() {
    const T = this.teaTable;
    if (!T) return [];
    return this.exp.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && u.teaSeat && chebyshev(u.tx, u.ty, T.x, T.y) <= 3);
  },

  /** 席についている子は、主人公が来るまで動かない（enemyDecide から。true なら、何もしない） */
  teaSeated(e) {
    if (!e.teaSeat || e.teaAwake) return false;
    const hero = this.exp.hero;
    const T = this.teaTable;
    const near = T && chebyshev(hero.tx, hero.ty, T.x, T.y) <= (CFG(this, 'teaParty').wakeR ?? 2);
    if (near || e.hp < e.maxHp) {
      e.teaAwake = true;
      if (Math.random() < 0.5) this.speak(e, pick(TEA.wake));
      return false;
    }
    e.intent = null;
    e.pendingSkill = null;
    return true;
  },

  /** 毎ターン：席のそばにいると、まわりの子みんなに「お茶うけ」として吸われる */
  teaTurn() {
    const T = this.teaTable;
    if (!T || this.bound || this.defeated || this.climax.isClimax()) return;
    const C = CFG(this, 'teaParty');
    const hero = this.exp.hero;
    const d = chebyshev(hero.tx, hero.ty, T.x, T.y);
    if (!T.welcomed && d <= 4) {
      T.welcomed = true;
      const host = this.teaGirls().find((u) => u.teaHost) ?? this.teaGirls()[0];
      if (host) this.speak(host, pick(TEA.welcome));
      const hb = this.body(hero);
      this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 100, text: '♡ 姫のお茶会 ♡', color: '#ffb3d9', size: 26, life: 2.0, wobble: 0.06 });
      this.emit('se', { id: 'holyChime', gain: 0.6 });
    }
    if (d > (C.teaR ?? 2)) return;
    const girls = this.teaGirls();
    if (!girls.length) return;
    const lv = Math.max(1, Math.round((this.hs.level ?? 1) * (C.teaLevelRate ?? 0.004)));
    let total = 0;
    girls.forEach((u, i) => {
      const res = this.drainHeroExp(0, { exact: this.expForLevels(lv), quiet: true });
      if (!(res?.lost > 0)) return;
      this.expLedger = Math.max(0, (this.expLedger ?? 0) - res.lost);
      total += res.lost;
      const ub = this.body(u);
      this.fx({ type: 'flow', delay: 0.12 * i, from: this.body(hero), to: { x: ub.x, y: ub.y - 20 }, shapes: ['heart', 'dot'], colors: ['#ffb3d9', '#ffffff', this.theme(u).main], count: 8, size: [3, 6], life: 0.5, glow: true });
      this.fx({ type: 'damage', delay: 0.12 * i + 0.2, x: ub.x, y: this.head(u).y - 20, text: `EXP -${res.lost}`, style: 'exp', drain: u.id });
      this.later(0.12 * i + 0.3, () => this.gainDrainExperience(u, res.units, { fromHero: false, shown: res.lost }));
      if (C.teaPoints) this.treeGain(u, C.teaPoints, u);
    });
    if (!total) return;
    this.emit('se', { id: 'chupo', gain: 0.7 });
    this.emit('se', { id: 'expLeak', delay: 0.2, gain: 0.7, params: { k: Math.min(1, 0.3 + 0.15 * girls.length) } });
    const talker = Math.random() < 0.5 ? girls.find((u) => u.teaHost) : pick(girls);
    if (talker && Math.random() < 0.6) this.speak(talker, pick(talker.teaHost ? TEA.host : TEA.guest));
    this.emit('log', 'girlNote', { text: `お茶うけ：お茶会の ${girls.length} 人に、少しずつ吸われた（EXP -${total}）` });
  },

  // ---------------- 収穫祭 ----------------
  harvestSetup() {
    this.harvestFest = { by: new Map(), queen: null, bellAt: this.exp.turnCount + (CFG(this, 'harvestFest').bellEvery ?? 12) };
    const girls = this.exp.units.filter((u) => u.kind === 'enemy' && u.hp > 0);
    if (girls.length) this.later(1.2, () => { const g = pick(girls); if (g.hp > 0) this.speak(g, pick(HARVEST.start)); });
  },

  /** 吸われた（gainDrainExperience から）：その子の収穫に足す。いちばんが替わったら、王冠が移る */
  harvestTrack(u, amount) {
    const H = this.harvestFest;
    if (!H || !u || u.kind !== 'enemy' || !(amount > 0)) return;
    H.by.set(u, (H.by.get(u) ?? 0) + amount);
    let top = null;
    for (const [g, n] of H.by) if (g.hp > 0 && (!top || n > top.n)) top = { g, n };
    if (!top || top.g === H.queen) return;
    const prev = H.queen;
    if (prev) { prev.harvestCrown = false; prev.harvestMul = 1; }
    H.queen = top.g;
    top.g.harvestCrown = true;
    top.g.harvestMul = CFG(this, 'harvestFest').crownMul ?? 1.25;
    const b = this.body(top.g);
    this.fx({ type: 'callout', x: b.x, y: this.head(top.g).y - 60, text: `♛ 収穫の女王：${top.g.name}`, color: '#ffd36b', size: 20, life: 1.8, wobble: 0.06 });
    this.fx({ type: 'burst', x: b.x, y: this.head(top.g).y - 30, shapes: ['star', 'heart'], colors: ['#ffd36b', '#ffb3d9', '#ffffff'], count: 14, speed: [40, 110], size: [3, 7], life: 0.8, glow: true });
    this.emit('se', { id: 'countHeart', gain: 0.7 });
    if (Math.random() < (CFG(this, 'harvestFest').taunt ?? 0.6)) this.speak(top.g, pick(HARVEST.crown));
    if (prev && prev.hp > 0 && Math.random() < 0.4) this.later(0.9, () => this.speak(prev, pick(HARVEST.lost)));
    this.emit('log', 'girlNote', { text: `収穫祭：${top.g.name}が、いちばん搾った（王冠が移った。吸う量 +${Math.round(((top.g.harvestMul ?? 1) - 1) * 100)}%）` });
  },

  /** 収穫の鐘：ときどき、まわりの子がみんな集まってくる */
  harvestTurn() {
    const H = this.harvestFest;
    if (!H || this.bound || this.defeated) return;
    const C = CFG(this, 'harvestFest');
    if (this.exp.turnCount < H.bellAt) return;
    H.bellAt = this.exp.turnCount + (C.bellEvery ?? 12);
    const hero = this.exp.hero;
    let n = 0;
    for (const u of this.exp.units) {
      if (u.kind !== 'enemy' || u.hp <= 0 || u.teaSeat) continue;
      if (chebyshev(u.tx, u.ty, hero.tx, hero.ty) > (C.bellR ?? 14)) continue;
      u.lured = true;
      n += 1;
    }
    const hb = this.body(hero);
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 110, text: '♪ 収穫の鐘 ♪', color: '#ffd36b', size: 24, life: 1.8 });
    this.fx({ type: 'wash', color: '#ffd36b', alpha: 0.12, mode: 'edge', life: 0.9, inSec: 0.05 });
    this.emit('se', { id: 'holyChime', gain: 0.8 });
    const g = this.exp.units.find((u) => u.kind === 'enemy' && u.hp > 0 && this.exp.map.isVisible(u.tx, u.ty));
    if (g) this.speak(g, pick(HARVEST.bell));
    this.emit('log', 'girlNote', { text: `収穫の鐘が鳴った……${n} 人が、こちらへ集まってくる` });
  },

  /** 階を出る：順位の発表。女王はウェブが育ち、次の階まで追ってくる */
  harvestResult() {
    const H = this.harvestFest;
    if (!H?.by.size) return;
    const C = CFG(this, 'harvestFest');
    const rank = [...H.by].filter(([g]) => g.hp > 0 || g === H.queen).sort((a, b) => b[1] - a[1]).slice(0, 3);
    if (!rank.length) return;
    const total = [...H.by.values()].reduce((s, n) => s + n, 0);
    const lines = rank.map(([g, n], i) => `${['♛ 1 位', '2 位', '3 位'][i]}：${g.name}（EXP ${Math.round(n)}）`);
    this.emit('log', 'girlNote', { text: `収穫祭の結果……搾られた経験値は、ぜんぶで ${Math.round(total)}。${lines.join('／')}` });
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 120, text: `収穫祭の女王：${rank[0][0].name}`, color: '#ffd36b', size: 26, life: 2.6, wobble: 0.06 });
    const queen = rank[0][0];
    if (C.winPoints) this.treeGain(queen, C.winPoints, queen);
    // 女王は、次の階まで追ってくる（いちばん吸った子として）
    const maxD = Math.max(0, ...this.exp.units.filter((u) => u.kind === 'enemy').map((u) => u.floorDrained ?? 0));
    queen.floorDrained = Math.max(queen.floorDrained ?? 0, maxD + 1, this.B.pursuer?.minDrain ?? 0);
    if (queen.hp > 0) this.speak(queen, pick(HARVEST.win));
    this.emit('se', { id: 'countHeart', gain: 0.8 });
  },

  /** 収穫の女王の、吸う量の倍率（girlUnitMul から） */
  harvestUnitMul(u) {
    return this.harvestFest && u?.harvestCrown ? u.harvestMul ?? 1 : 1;
  },

  // ---------------- 夕暮れの野ばら ----------------
  /** 日の傾き 0〜1（階に入ってからのターン） */
  duskK() {
    const C = CFG(this, 'duskRoses');
    return Math.max(0, Math.min(1, (this.exp.floorTurns?.() ?? 0) / (C.turns ?? 60)));
  },

  duskStep(first) {
    const C = CFG(this, 'duskRoses');
    const map = this.exp.map;
    if (!map) return;
    const k = first ? 0 : this.duskK();
    const base = map.dcfg?.fovRadius ?? this.B.dungeon.fovRadius;
    const r = Math.max(C.minFov ?? 3, Math.round(base - (base - (C.minFov ?? 3)) * k));
    const changed = map.duskR !== r;
    map.duskR = r;
    map.duskK = k;
    if (changed && !first) this.exp.refresh?.();
    // 日の傾きの知らせ（3 回）
    const step = k >= 1 ? 3 : k >= 0.66 ? 2 : k >= 0.33 ? 1 : 0;
    this.duskShown ??= 0;
    if (first) this.duskShown = 0;
    if (step > this.duskShown) {
      this.duskShown = step;
      const hero = this.exp.hero;
      const hb = this.body(hero);
      const text = DUSK.steps[step - 1];
      this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 100, text, color: step >= 3 ? '#c9a2ff' : '#ffb36b', size: 18, life: 2.0 });
      this.emit('log', 'girlNote', { text });
    }
    if (first || this.bound || this.defeated) return;
    // 濃いほど、暗くても匂いで見つかる（日が沈むほど、遠くまで）
    const hero = this.exp.hero;
    const sr = Math.min(C.smellMax ?? 12, ((C.smellBase ?? 2) + this.expDensity() * (C.smellPerDensity ?? 0.01)) * (0.4 + 0.6 * k));
    for (const u of this.exp.units) {
      if (u.kind !== 'enemy' || u.hp <= 0 || u.lured || u.teaSeat) continue;
      if (chebyshev(u.tx, u.ty, hero.tx, hero.ty) > sr) continue;
      u.lured = true;
      if (Math.random() < 0.4) this.speak(u, pick(DUSK.smell));
    }
  },

  /** 野ばらの香り：日が傾くほど、花を踏んだときの濃さが大きい（flowerStep から） */
  duskFlowerMul() {
    if (this.floorTheme()?.id !== 'duskRoses') return 1;
    return 1 + (CFG(this, 'duskRoses').roseMul ?? 1) * this.duskK();
  }
};
