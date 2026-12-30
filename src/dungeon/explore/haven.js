// File: src/dungeon/explore/haven.js
// Exploration のメソッド（2026-12-30。docs/safe-room.md）：ボス戦の前のセーフティルーム（星空の小島。地図は dungeon/havenMap.js）
//   ボスのいるステージで、最後の階の手前の階段を使うと、まずここに着く。北の門（階段あつかい）を通ると、ボスの階が始まる。もどる道は無い
//   階の数には入れない（run.floor は、手前の階のまま）。女の子はいない。援軍・長居の圧・追ってくる子も、ここでは止まる（this.haven）
//   着くと、HP と我慢がいっぱいまで戻り、限界も解ける。ボスの階の「息をととのえる」（bossGate.js の catchBreath）は、ここを通ったときは、もうしない
//     （ここでエロ味方の誘いに乗って、我慢をほどかれたまま行くのも、選べるように）
//   できること：レベルもどし薬・武器の棚・補充の箱（ぶつかる・クリック・E。用事は app/wire/haven.js）・行商ちゃんの店・エロ味方のくつろぎ（battle/combatSafeLounge.js）
//   run.haven：いまいる（控えにも入るので、「続きから」も、ここから）・run.havenDone：ここを通って着いた階
import { havenOf } from '../../data/havens.js';
import { stageDungeon, stageOf } from '../../data/stages.js';
import { FloorMap } from '../floorMap.js';
import { generateHavenMap, HAVEN_ROOM, HAVEN_SHOP } from '../havenMap.js';
import { BASE_PROPS, EXTRA_PROPS } from '../baseMap.js';

export const havenMethods = {
  /** その階の前に、セーフティルームがあるか（ボスのいる最後の階だけ） */
  havenBefore(floor) {
    const B = this.B.haven;
    return Boolean(B?.enabled && !this.arena && havenOf(this.save.currentRun.stageId) && this.stageBossDef(floor));
  },

  /** 次の階へ：ボスの階なら、その前にセーフティルームへ */
  goFloor(floor) {
    if (this.havenBefore(floor)) this.startHaven(floor);
    else this.startFloor(floor);
  },

  /** セーフティルームを始める。next：門の先の階 */
  startHaven(next) {
    const { B, save, combat } = this;
    const run = save.currentRun;
    run.haven = next;
    this.emit('floorKeep', { floor: next });   // 続きから遊べるように（run.haven が残っているので、ここから始まる。ui/stageFlow.js）
    this.floorSetup = true;
    combat.companionLeaveFloor?.();   // 捕まったままの仲間を置いてきた：さらわれる（助けに行くのは、門の先の階）
    this.resetFloorState();
    const stage = stageOf(run.stageId);
    const boss = this.stageBossDef(next);
    this.haven = { next, bossId: boss?.id ?? null, boss: boss?.name ?? '', heard: false };
    run.brothelFloorName = null;   // 淫魔城：前の階の名前・決まりを、持ちこまない
    this.brothelVariant = null;
    this.floorBoost = {};

    const gen = generateHavenMap({ mood: havenOf(run.stageId), gate: { color: stage.color, stageId: stage.id } });
    gen.dcfg = { ...stageDungeon(B, run.stageId), fovRadius: 99, roomLit: true, layout: null };
    this.map = new FloorMap(gen);
    this.map.explored.fill(1);   // 小さな島なので、はじめから全部見えている
    this.walk = (x, y) => this.map.isWalkable(x, y);
    this.units = [];
    combat.resetFloor();
    this.hero = this.spawn({ kind: 'hero', speciesId: 'hero', name: '主人公', spriteId: 'hero', color: '#4da3ff' }, gen.start.x, gen.start.y);
    this.hero.setDir(0, -1);   // 門のほうを向く
    for (const p of gen.props) {
      const u = this.spawn({ kind: 'prop', speciesId: p.kind, name: BASE_PROPS[p.kind]?.name ?? EXTRA_PROPS[p.kind]?.name ?? p.kind, spriteId: null, color: '#ffd36b' }, p.x, p.y);
      u.prop = { ...p, fx3d: true };   // 立体の絵（ui/baseFixtures3d.js）
      this.map.camp.fixtures.push(u.prop);
    }
    this.merchant = this.spawn({ kind: 'npc', speciesId: 'merchant', name: '行商ちゃん', spriteId: 'gyousyoumaid', color: '#ffd36b' }, HAVEN_SHOP.x, HAVEN_SHOP.y);
    this.clearHavenFloor(gen);
    combat.havenFloorStart?.();   // 前の階から残っているものを片づけて、仲間とエロ味方を出す（battle/combatHaven.js）
    this.buffer = null;
    this.busySec = 0;
    this.holdSec = 0;
    this.onStairs = false;
    this.bannerSec = 0;
    this.refresh();
    this.camera.snap(this.heroFeet(), this.map);
    this.floorSetup = false;
    const rest = this.havenRest();
    this.emit('havenStart', { next, stageId: run.stageId, boss: this.haven.boss, ...rest });
  },

  /** この部屋には無いもの（前の階の値が残らないように） */
  clearHavenFloor(gen) {
    Object.assign(this, {
      specialTiles: [], pickups: [], floorTraps: [], traps: [], halls: [], structures: [], cellar: null, mansion: null, fountain: null,
      partAltars: [], bareRooms: [], ambushes: [], prisonCells: [], pendingPursuer: null, castWeights: null
    });
    this.floorStart = { x: gen.start.x, y: gen.start.y };
    this.stairsRevealed = true;
    this.safeRoom = { ...HAVEN_ROOM };   // エロ味方が、くつろぐ所（battle/combatSafeLounge.js）
  },

  /** 着いた：HP と我慢を、いっぱいまで。限界も解ける。戻り値：戻した量 */
  havenRest() {
    const hs = this.save.currentRun.hero;
    const limit = Boolean(this.save.currentRun.limit);
    if (limit) this.combat.exitLimit?.();
    const hp = Math.max(0, hs.maxHp - hs.hp);
    const mp = Math.max(0, hs.maxMp - hs.mp);
    hs.hp += hp;
    hs.mp += mp;
    return { hp, mp, limit };
  },

  /** 門を通った（descend から）：ボスの階へ。ここにいなければ、何もせず false */
  leaveHaven() {
    const H = this.haven;
    if (!H || this.arena) return false;
    const run = this.save.currentRun;
    run.haven = null;
    run.havenDone = H.next;
    this.emit('havenLeave', { stageId: run.stageId });
    this.startFloor(H.next);
    return true;
  },

  /** 歩いたあと：門に近づくと、向こうからボスの声（1 回だけ） */
  havenStep() {
    const H = this.haven;
    const g = this.map?.stairs;
    if (!H || H.heard || !g || Math.max(Math.abs(this.hero.tx - g.x), Math.abs(this.hero.ty - g.y)) > (this.B.haven?.voiceRange ?? 3)) return;
    H.heard = true;
    this.emit('havenVoice', { x: g.x, y: g.y, boss: H.boss, stageId: this.save.currentRun.stageId });
  },

  /** 向いている先の、用事のある置き物（E キー） */
  havenFacing() {
    const h = this.hero;
    const u = this.haven ? this.unitAt(h.tx + h.dir.dx, h.ty + h.dir.dy) : null;
    return u && (u.prop?.haven || u.kind === 'npc') ? u : null;
  },

  /** 用事をする：ぶつかった・クリックで着いた・E（ターンは進まない） */
  havenUse(u) {
    if (this.travel) this.stopTravel();
    this.emit(u.kind === 'npc' ? 'merchant' : 'havenUse', u);
    return false;
  }
};
