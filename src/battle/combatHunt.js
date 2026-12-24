// File: src/battle/combatHunt.js
// Combat のメソッド群：誘惑して狩る（2026-12-07。シチュエーション.txt から。data/huntTricks.js・docs/girls/hunt-tricks.md）
//   A 狩人が狩られる夜（特別な階 huntedNight）：抑制の香が効いているあいだ、女の子は怖がって逃げる。
//     逃げる先には「通りすがりの罠」（縄）。踏むと動けなくなり、まわりの子が振り返る。香が切れると、みんなで狩りに来る
//   B 降参のふり：追いつめた子が「見逃して」。見逃して近づくと抱きつかれて、そのまま吸われる（全部うそ）。とどめを刺せば、何も起きない
//   C 介抱の罠：果てたあと、そばの子が看病してくる。休めば HP・我慢が戻るが、撫でられて堕ちていく。歩けば起きて離れられる。
//     休みつづけると「お礼」に捕まる／お腹を空かせた子：経験値を分けると、目覚めて強い狩人になる
//   約束のお守り：仲間が、誘惑に負けない約束をくれる（1 回の冒険に 1 度）。誘いを断ると我慢が少し戻る。誘いに乗ると砕ける
//   数値は balance.js の huntTricks（特別な階は floorThemes.themes.huntedNight）
import { chebyshev, canStep } from '../dungeon/gridMath.js';
import { climbOk } from '../dungeon/levels.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { SKILL_DEFS } from '../data/skills.js';
import { HUNT_LINES, SURRENDER, NURSE, HUNGRY, PROMISE } from '../data/huntTricks.js';
import { enemyLevelUp } from './enemyStats.js';
import { expNeeded } from './damage.js';
import { pick } from '../core/util.js';

const DIRS8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const alive = (c, u) => u && u.kind === 'enemy' && u.hp > 0 && c.exp.units.includes(u);
const bindSkillOf = (u) => (ENEMIES_BY_ID[u?.speciesId]?.bindSkills ?? []).find((id) => SKILL_DEFS[id]) ?? null;
// 役目のある子（その役目を、お腹を空かせた子で上書きしない）
const ROLE_KEYS = ['caged', 'seated', 'dormant', 'perch', 'chief', 'dojoRole', 'comboId', 'greeter', 'vip', 'watchPost', 'sosHide', 'sniper', 'pursuer',
  'lurking', 'keyHolder', 'castleClimb', 'ambushPounce', 'eventMark', 'prop', 'stairsGuard', 'rescueGuard', 'huntFleeing', 'npcOnly', 'decoyOf', 'pairSpawned', 'bait', 'baitHide'];
const isGirl = (u) => u.kind === 'enemy' && u.hp > 0 && u.decoyOf == null && !u.npcOnly && !ENEMIES_BY_ID[u.speciesId]?.boss;

export const huntMethods = {
  huntCfg() {
    return this.B.huntTricks ?? {};
  },

  /** 狩りのしかけが止まっている場面 */
  huntBusy() {
    return Boolean(this.bound || this.solo || this.defeated || this.choice || this.encore || this.climax?.isClimax?.() || this.exp?.arena);
  },

  /** 起きたこと（シミュレーターの集計用） */
  huntNote(k) {
    this.emit('huntEvent', { k });
  },

  /** 女の子の上に、短い札を出す */
  huntCallout(u, text, color = null, size = 16, life = 1.6) {
    if (!this.exp.map.isVisible?.(u.tx, u.ty)) return;
    this.fx({ type: 'callout', x: this.body(u).x, y: this.head(u).y - 56, text, color: color ?? this.theme(u).main, size, life });
  },

  // ================= 階の始め =================
  /** exploration.startFloor → combatFloor.floorStart から（特別な階かどうかに関わらず） */
  huntFloorStart(theme) {
    const ex = this.exp;
    ex.huntNight = null;
    ex.nurse = null;
    ex.huntSurrenders = 0;
    this.buffs.items = this.buffs.items.filter((b) => b.id !== 'huntIncense');   // 香は、その階だけ
    this.promiseWardSync();
    this.milkFloorStart?.();   // ママのミルク：においが薄れる（2026-12-08。combatMilk.js）
    this.heelFloorStart?.();   // ヒールの音の印が薄れる（2026-12-08）
    if (ex.arena) return;
    if (theme?.id === 'huntedNight') this.huntNightStart();
  },

  /** 階の子の役目（見張り・お出迎え・牢 など）と仲間がそろったあと（exploration.startFloor から）：お腹を空かせた子・約束のお守り */
  huntFloorLate() {
    if (this.exp.arena) return;
    this.hungryFloorStart();
    this.baitFloorLate?.();   // 弱そうな子（2026-12-08。combatBait.js）
    this.later?.(1.6, () => this.promiseGive());
  },

  // ================= A 狩人が狩られる夜 =================
  huntNightStart() {
    const cfg = this.floorCfg();
    const ex = this.exp;
    ex.huntNight = { expired: false };
    this.buffs.add('huntIncense', cfg.incenseTurns ?? 30);
    for (const u of ex.units) if (isGirl(u)) { u.huntFleeing = true; u.lured = false; }
    this.huntPlaceSnares(cfg.snares ?? 6);
    const hb = this.body(ex.hero);
    this.later?.(0.8, () => {
      this.fx({ type: 'callout', x: hb.x, y: this.head(ex.hero).y - 120, text: HUNT_LINES.start, color: '#c58bff', size: 22, life: 2.6 });
      this.emit('se', { id: 'incenseHuff' });
      this.emit('log', 'girlNote', { text: `${HUNT_LINES.start}（抑制の香：${cfg.incenseTurns} ターン。女の子は怖がって逃げる……逃げた先には、通りすがりの誰かの罠）` });
    });
  },

  /** 通りすがりの罠：通路・出入り口に、階段のそばと来た場所を避けて置く（踏むまで見えない。そばに来ると見える） */
  huntPlaceSnares(n) {
    const ex = this.exp;
    const map = ex.map;
    const start = ex.floorStart ?? { x: ex.hero.tx, y: ex.hero.ty };
    const st = map.stairs;
    const taken = new Set([...(ex.floorTraps ?? []), ...(ex.pickups ?? [])].map((t) => `${t.x},${t.y}`));
    const cells = [];
    for (let y = 1; y < map.h - 1; y++) for (let x = 1; x < map.w - 1; x++) {
      if (!map.isWalkable(x, y) || ex.unitAt(x, y) || taken.has(`${x},${y}`)) continue;
      if (ex.fixtureAt?.(x, y)) continue;   // 部位の祭壇・泉・置き物の上、置き物を置かない部屋には置かない（2026-12-22）
      if (Math.abs(x - start.x) + Math.abs(y - start.y) < 6) continue;
      if (st && Math.abs(x - st.x) + Math.abs(y - st.y) < 3) continue;
      const ways = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => map.isWalkable(x + dx, y + dy)).length;
      cells.push({ x, y, w: ways <= 2 ? 4 : 1 });
    }
    ex.floorTraps ??= [];
    const placed = [];
    for (let k = 0; k < n && cells.length; k++) {
      let r = Math.random() * cells.reduce((t, c) => t + c.w, 0);
      let i = 0;
      for (; i < cells.length - 1; i++) { r -= cells[i].w; if (r <= 0) break; }
      const c = cells[i];
      // 罠どうしは離す
      for (let j = cells.length - 1; j >= 0; j--) if (chebyshev(cells[j].x, cells[j].y, c.x, c.y) <= 3) cells.splice(j, 1);
      placed.push(c);
      ex.floorTraps.push({ x: c.x, y: c.y, id: 'snare', revealed: false });
    }
    return placed.length;
  },

  huntIncenseLeft() {
    return this.buffs.items.find((b) => b.id === 'huntIncense')?.turnsLeft ?? 0;
  },

  /** 香が効いていて、その子が逃げている */
  huntIsFleeing(e) {
    return Boolean(e.huntFleeing && this.exp.huntNight && !this.exp.huntNight.expired && this.buffs.has('huntIncense'));
  },

  /** 逃げる子の 1 歩：主人公から遠ざかる。罠が近くにあれば、罠の向こうへ誘う。動けなければ false */
  huntFleeStep(e) {
    const cfg = this.floorCfg();
    const ex = this.exp;
    const hero = ex.hero;
    const d0 = chebyshev(e.tx, e.ty, hero.tx, hero.ty);
    // 誘う：主人公が近いとき、近くの罠のほうへ（罠を踏ませる）
    if (d0 <= (cfg.lureRange ?? 4)) {
      const snare = (ex.floorTraps ?? []).filter((t) => t.id === 'snare' && chebyshev(t.x, t.y, e.tx, e.ty) <= 5
        && chebyshev(t.x, t.y, hero.tx, hero.ty) >= 1)
        .sort((a, b) => chebyshev(a.x, a.y, e.tx, e.ty) - chebyshev(b.x, b.y, e.tx, e.ty))[0];
      // 罠より主人公の側にいるうちは、罠へ向かう（罠を越えたら、ふつうに逃げる）
      if (snare && chebyshev(snare.x, snare.y, hero.tx, hero.ty) > chebyshev(e.tx, e.ty, hero.tx, hero.ty) - 1 && !(snare.x === e.tx && snare.y === e.ty)) {
        if (ex.stepTowardTile(e, snare.x, snare.y)) {
          e.huntLured = true;
          if (Math.random() < 0.3) this.speak(e, pick(HUNT_LINES.lure));
          return true;
        }
      }
    }
    if (d0 > (cfg.fleeRange ?? 6)) return false;
    let best = null;
    for (const [dx, dy] of DIRS8) {
      const nx = e.tx + dx;
      const ny = e.ty + dy;
      if (!canStep(ex.walk, e.tx, e.ty, dx, dy) || ex.unitAt(nx, ny)) continue;
      if (!climbOk(ex.map, e.tx, e.ty, nx, ny)) continue;   // 2026-12-12：段差をよじ登って逃げない
      const d = chebyshev(nx, ny, hero.tx, hero.ty);
      if (d < d0) continue;
      const score = d * 10 + Math.abs(nx - hero.tx) + Math.abs(ny - hero.ty) + Math.random();
      if (!best || score > best.score) best = { nx, ny, dx, dy, d, score };
    }
    if (!best || best.d <= d0 && d0 <= 1) return false;   // 追いつめられた
    e.moveTo(best.nx, best.ny);
    e.setDir?.(best.dx, best.dy);
    ex.emit?.('unitStep', e);
    if (d0 <= 2 && Math.random() < 0.25) this.speak(e, pick(HUNT_LINES.flee));
    return true;
  },

  /** 罠を踏んだ（combatFloorTraps.triggerFloorTrap の 'snare'） */
  huntSnareTrigger() {
    const cfg = this.B.floorThemes?.themes?.huntedNight ?? {};
    const ex = this.exp;
    const hero = ex.hero;
    this.handleEvents(this.conditions.addStatus('pinned', cfg.snareTurns ?? 4), null, null);
    this.emit('log', 'girlNote', { text: HUNT_LINES.snareText });
    this.huntNote('罠にかかった');
    const hb = this.body(hero);
    this.fx({ type: 'burst', x: hb.x, y: hb.y + 10, shapes: ['heart', 'dot'], colors: ['#c58bff', '#ff9bd0'], count: 16, speed: [40, 120], size: [3, 7], life: 0.8 });
    this.emit('se', { id: 'snareSnap', delay: 0.05 });
    const near = ex.units.filter((u) => isGirl(u) && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= (cfg.callRange ?? 10))
      .sort((a, b) => chebyshev(a.tx, a.ty, hero.tx, hero.ty) - chebyshev(b.tx, b.ty, hero.tx, hero.ty));
    for (const u of near) { u.huntFleeing = false; u.lured = true; u.noticed = true; }
    const first = near[0];
    if (first) {
      this.later?.(0.7, () => { if (alive(this, first)) this.skillSay(first, pick(HUNT_LINES.snared), 3); });
      this.fx({ type: 'callout', delay: 0.5, x: hb.x, y: this.head(hero).y - 150, text: `動けない……${near.length} 人が、振り返った`, color: '#c58bff', size: 22, life: 2.2, wobble: 0.05 });
    }
  },

  /** 香が切れた：逃げていた子が、みんな振り返る */
  huntExpire() {
    const cfg = this.floorCfg();
    const ex = this.exp;
    ex.huntNight.expired = true;
    this.huntNote('香が切れた');
    const hero = ex.hero;
    const turned = ex.units.filter((u) => isGirl(u) && u.huntFleeing);
    for (const u of turned) {
      u.huntFleeing = false;
      u.lured = true;
      u.noticed = true;
      u.girlBoost = (u.girlBoost ?? 1) * (cfg.expireBoost ?? 1.2);
    }
    const hb = this.body(hero);
    this.fx({ type: 'wash', color: '#c58bff', alpha: 0.2, mode: 'edge', life: 1.2, inSec: 0.1 });
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 130, text: HUNT_LINES.expireCallout, color: '#ff7ab8', size: 22, life: 2.6, wobble: 0.05 });
    this.emit('se', { id: 'huntTurnback' });
    const seen = turned.filter((u) => ex.map.isVisible(u.tx, u.ty)).slice(0, 2);
    seen.forEach((u, i) => this.later?.(0.8 + i * 1.2, () => { if (alive(this, u)) this.skillSay(u, pick(HUNT_LINES.expire), 2.6); }));
    this.emit('log', 'girlNote', { text: `抑制の香が切れた。逃げていた ${turned.length} 人が、振り返って狩りに来る（強さ ×${cfg.expireBoost}）` });
  },

  // ================= 敵の番（exploration.actEnemy から）。動いたら true =================
  huntAct(e) {
    const ex = this.exp;
    if (!e || e.kind !== 'enemy' || this.defeated || ex.arena) return false;
    // 看病している子：そばで撫でつづける（動かない）
    if (ex.nurse?.id === e.id) return true;
    if (this.bound || this.solo) return false;
    // 逃げる子
    if (this.huntIsFleeing(e)) {
      if (this.huntFleeStep(e)) return true;
      // 追いつめられた：降参のふり（香の夜は、いつもより起きやすい）
      if (chebyshev(e.tx, e.ty, ex.hero.tx, ex.hero.ty) <= 1 && this.surrenderOffer(e, { cornered: true })) return true;
      return true;   // 逃げる子は、襲わない
    }
    // お腹を空かせた子：そばに来て、ねだる（襲わない）
    if (e.hungry && !e.hungry.awake && !e.hungry.gaveUp) {
      const H = this.huntCfg().hungry ?? {};
      const d = chebyshev(e.tx, e.ty, ex.hero.tx, ex.hero.ty);
      if (d > 1) {
        if (d <= 8 && ex.map.isVisible(e.tx, e.ty)) ex.stepToward(e);
        return true;
      }
      e.hungry.t = (e.hungry.t ?? 0) + 1;
      if (e.hungry.t >= (H.askEvery ?? 4) && !this.huntBusy() && this.hungryOffer(e)) {
        e.hungry.t = 0;   // 出せなかったら、次の番にまた頼む
      } else if (Math.random() < 0.2) this.speak(e, pick(HUNGRY.follow));
      return true;
    }
    return false;
  },

  /** 弾を撃たない子（combatShots から）：逃げている子・看病している子・お腹を空かせた子 */
  huntQuiet(e) {
    return Boolean(this.huntIsFleeing(e) || this.exp.nurse?.id === e.id || e.hungry && !e.hungry.awake && !e.hungry.gaveUp || this.baitQuiet?.(e) || this.refQuiet?.(e));
  },

  // ================= 主人公のターンの終わり（combat.endTurn から） =================
  huntTurn() {
    const ex = this.exp;
    if (!ex || ex.arena || this.defeated) return;
    // 香の残り
    if (ex.huntNight && !ex.huntNight.expired) {
      const left = this.huntIncenseLeft();
      if (left <= 0) this.huntExpire();
      else if ([10, 5, 3, 2, 1].includes(left)) {
        const hb = this.body(ex.hero);
        this.fx({ type: 'callout', x: hb.x, y: this.head(ex.hero).y - 70, text: HUNT_LINES.left(left), color: left <= 3 ? '#ff7ab8' : '#c58bff', size: 15, life: 1.2 });
      }
      // 罠のそばに来ると、見える
      const R = this.floorCfg().revealRange ?? 1;
      for (const t of ex.floorTraps ?? []) if (t.id === 'snare' && !t.revealed && chebyshev(t.x, t.y, ex.hero.tx, ex.hero.ty) <= R) t.revealed = true;
    }
    this.nurseTick();
    this.baitTurn?.();   // 弱そうな子：巣まで追いかけたら、正体（2026-12-08）
    if (!this.huntBusy()) this.surrenderTurn();
    this.milkTurn?.();   // ママのミルク：差し出す・恋しさ・収穫（2026-12-08）
    this.promiseTaunt();
  },

  // ================= B 降参のふり =================
  /** 追いつめて弱らせた子が、そばにいる（ターンの終わり） */
  surrenderTurn() {
    const S = this.huntCfg().surrender ?? {};
    const ex = this.exp;
    if ((ex.huntSurrenders ?? 0) >= (S.perFloor ?? 2) || !this.stage.canStart('choice')) return false;
    const host = ex.units.find((u) => isGirl(u) && !u.surrenderDone && !u.hungry && u.hp < u.maxHp * (S.hpAt ?? 0.35)
      && chebyshev(u.tx, u.ty, ex.hero.tx, ex.hero.ty) <= 1 && ex.map.isVisible(u.tx, u.ty));
    if (!host) return false;
    host.surrenderDone = true;   // 1 人 1 回（降参しなかった子も、もうしない）
    if (!(Math.random() < (S.chance ?? 0.4))) return false;
    return this.surrenderOffer(host);
  },

  surrenderOffer(host, { cornered = false } = {}) {
    const ex = this.exp;
    if (this.huntBusy() || !this.stage.canStart('choice')) return false;
    if (cornered) {
      if (host.surrenderDone || (ex.huntSurrenders ?? 0) >= (this.huntCfg().surrender?.perFloor ?? 2)) return false;
      host.surrenderDone = true;
    }
    host.choiceCooldown = 0;
    host.setDir?.(ex.hero.tx - host.tx, ex.hero.ty - host.ty);
    this.surrenderPending = { intro: pick(SURRENDER.intro) };
    if (!this.offerChoice(host, 'surrenderAsk', (res) => this.surrenderAnswer(host, res))) { this.surrenderPending = null; return false; }
    ex.huntSurrenders = (ex.huntSurrenders ?? 0) + 1;
    this.huntNote(cornered ? '降参（追いつめ）' : '降参');
    this.emit('anim', { unit: host, tag: 'hit' });
    this.emit('log', 'girlNote', { text: SURRENDER.log(host.name) });
    return true;
  },

  surrenderAnswer(host, { answer }) {
    const S = this.huntCfg().surrender ?? {};
    this.surrenderPending = null;
    if (!alive(this, host)) return;
    this.huntNote(`降参:${answer}`);
    if (answer === 'resist') {
      this.skillSay(host, SURRENDER.resistLine, 2.2);
      host.huntFleeing = false;
      return;
    }
    // 見逃した：抱きつかれる。全部うそ
    this.skillSay(host, answer === 'timeout' ? SURRENDER.timeoutLine : SURRENDER.acceptLine, 2.2);
    if (answer === 'accept') this.fallSting(S.fall ?? 0.8);
    host.huntFleeing = false;
    host.lured = true;
    const hero = this.exp.hero;
    this.later?.(1.4, () => {
      if (!alive(this, host) || this.bound || this.defeated) return;
      const hb = this.body(hero);
      this.skillSay(host, pick(SURRENDER.lie), 3);
      this.emit('se', { id: 'girlLie', tx: host.tx, ty: host.ty });
      this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 130, text: '降参は、うそだった……', color: this.theme(host).main, size: 24, life: 2.2, wobble: 0.06 });
      this.emit('log', 'girlNote', { text: `${host.name}の降参は、全部うそだった。見逃して近づいたところを、抱きつかれた（吸われる量 ×${S.drainMul}）` });
      const p = this.exp.freeNear?.(hero.tx, hero.ty);
      if ((chebyshev(host.tx, host.ty, hero.tx, hero.ty) > 1 || this.bindReachOk?.(host) === false) && p) host.moveTo(p.x, p.y);   // 2026-12-12：隣でも、高台の上と下なら寄り直す
      const bind = bindSkillOf(host);
      this.escapeInvulnTurns = 0;
      host.bindImmune = false;
      if (bind) this.startBound(host, bind, true, { answer: 'accept', drainMul: S.drainMul ?? 1.4 });
      else this.startSoloScene([host], { skillId: null, skillName: '降参のふり', kind: 'skill' });
    });
  },

  // ================= C 介抱の罠 =================
  /** 果て終わったとき（combatClimax の climaxEnd から） */
  nurseOnClimaxEnd() {
    const N = this.huntCfg().nurse ?? {};
    const ex = this.exp;
    if (!ex || ex.arena || this.defeated || this.bound || this.solo || ex.nurse) return false;
    if (!(Math.random() < (N.chance ?? 0.35))) return false;
    const hero = ex.hero;
    const girl = ex.units.filter((u) => isGirl(u) && !u.hungry && !ROLE_KEYS.some((k) => k !== 'huntFleeing' && u[k]) && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= (N.range ?? 6))
      .sort((a, b) => chebyshev(a.tx, a.ty, hero.tx, hero.ty) - chebyshev(b.tx, b.ty, hero.tx, hero.ty))[0];
    if (!girl) return false;
    if (chebyshev(girl.tx, girl.ty, hero.tx, hero.ty) > 1 || this.bindReachOk?.(girl) === false) {   // 2026-12-12：隣でも、高台の上と下なら寄り直す
      const p = ex.freeNear?.(hero.tx, hero.ty);
      if (!p || chebyshev(p.x, p.y, hero.tx, hero.ty) > 1) return false;
      girl.moveTo(p.x, p.y);
    }
    girl.setDir?.(hero.tx - girl.tx, hero.ty - girl.ty);
    girl.huntFleeing = false;
    ex.nurse = { id: girl.id, turns: 0, hp: girl.hp };
    ex.refresh?.();
    this.emit('anim', { unit: hero, tag: 'down', hold: true });
    this.skillSay(girl, pick(NURSE.start), 3);
    this.emit('se', { id: 'nurseCoo', tx: girl.tx, ty: girl.ty });
    const hb = this.body(hero);
    this.fx({ type: 'callout', delay: 0.4, x: hb.x, y: this.head(hero).y - 120, text: NURSE.callout(girl.name), color: this.theme(girl).main, size: 18, life: 3.0 });
    this.emit('log', 'girlNote', { text: NURSE.log(girl.name) });
    this.huntNote('看病');
    return true;
  },

  nurseGirl() {
    const n = this.exp?.nurse;
    return n ? this.exp.units.find((u) => u.id === n.id) ?? null : null;
  },

  /** 看病が終わる（起きた・叩いた・ほかの子に捕まった） */
  nurseEnd(why = null) {
    const ex = this.exp;
    const g = this.nurseGirl();
    ex.nurse = null;
    if (!this.bound) this.emit('anim', { unit: ex.hero, tag: 'stop' });
    if (g && alive(this, g) && why) this.skillSay(g, why === 'hit' ? NURSE.hit : NURSE.leave, 2.4);
    if (g && alive(this, g)) g.lured = true;
  },

  /** 歩こうとした（exploration.doMove）：起き上がって離れる（この番は起きるだけ） */
  nurseMoveCheck() {
    if (!this.exp?.nurse || this.bound) return null;
    this.huntNote(`看病:起きた(${this.exp.nurse.turns})`);
    this.nurseEnd('leave');
    const hero = this.exp.hero;
    this.fx({ type: 'callout', x: this.body(hero).x, y: this.head(hero).y - 60, text: '振りきって、起き上がった', color: '#e8d8ff', size: 16, life: 1.4 });
    return 'wait';
  },

  /** 看病のあいだ（ターンの終わり）：休んだぶん回復し、堕ちていく。休みつづけると、お礼に捕まる */
  nurseTick() {
    const N = this.huntCfg().nurse ?? {};
    const ex = this.exp;
    const n = ex.nurse;
    if (!n) return;
    const g = this.nurseGirl();
    if (!alive(this, g) || this.bound || this.defeated) { this.nurseEnd(null); return; }   // 倒れたままにしない
    if (g.hp < n.hp) { this.nurseEnd('hit'); return; }   // 叩いた
    if (chebyshev(g.tx, g.ty, ex.hero.tx, ex.hero.ty) > 1) { this.nurseEnd(null); return; }
    n.turns += 1;
    const hs = this.hs;
    const hero = ex.hero;
    const hb = this.body(hero);
    if (n.turns >= (N.maxTurns ?? 5)) {
      // お礼
      ex.nurse = null;
      this.huntNote('看病:お礼');
      this.skillSay(g, NURSE.payoff, 3);
      this.emit('se', { id: 'girlClaim', tx: g.tx, ty: g.ty, params: { k: 0.8 } });
      this.emit('log', 'girlNote', { text: `${g.name}の看病に甘えつづけた。……お礼を、取りたてられる（吸われる量 ×${N.drainMul}）` });
      this.fallSting(N.fall ?? 0.25, 'giveUp');
      this.later?.(1.2, () => {
        if (!alive(this, g) || this.bound || this.defeated) { this.emit('anim', { unit: hero, tag: 'stop' }); return; }
        const bind = bindSkillOf(g);
        this.escapeInvulnTurns = 0;
        g.bindImmune = false;
        if (bind) this.startBound(g, bind, true, { answer: 'accept', drainMul: N.drainMul ?? 1.3 });
        else this.startSoloScene([g], { skillId: null, skillName: '看病のお礼', kind: 'skill' });
      });
      return;
    }
    const mp = Math.min(hs.maxMp - hs.mp, Math.round(hs.maxMp * (N.mpHeal ?? 0.06)));
    const hp = Math.min(hs.maxHp - hs.hp, Math.round(hs.maxHp * (N.hpHeal ?? 0.04)));
    if (mp > 0) hs.mp += mp;
    if (hp > 0) hs.hp += hp;
    const parts = [hp > 0 ? `HP +${hp}` : null, mp > 0 ? `我慢 +${mp}` : null].filter(Boolean);
    if (parts.length) this.fx({ type: 'damage', x: hb.x, y: this.head(hero).y - 30, text: parts.join(' '), style: 'heal' });
    this.fx({ type: 'flow', from: this.head(g), to: this.head(hero), shapes: ['heart'], colors: [this.theme(g).main, '#ffd0e8'], count: 6, size: [4, 7], life: 0.6, glow: true });
    this.fx({ type: 'callout', delay: 0.3, x: hb.x, y: this.head(hero).y - 80, text: `撫でられて、堕ちていく……（お礼まで あと ${(N.maxTurns ?? 5) - n.turns}）`, color: this.theme(g).main, size: 14, life: 1.3 });
    if (Math.random() < 0.6) this.speak(g, pick(NURSE.stay));
    this.emit('se', { id: 'nurseCoo', tx: g.tx, ty: g.ty, gain: 0.6 });
    this.fallSting(N.fall ?? 0.25, 'giveUp');
    this.emit('anim', { unit: hero, tag: 'down', hold: true });
  },

  // ---------- お腹を空かせた子 ----------
  hungryFloorStart() {
    const H = this.huntCfg().hungry ?? {};
    const ex = this.exp;
    if (!(Math.random() < (H.chance ?? 0.3))) return null;
    const list = ex.units.filter((u) => isGirl(u) && !u.elite && !ROLE_KEYS.some((k) => u[k]));
    const u = list[Math.floor(Math.random() * list.length)];
    if (!u) return null;
    u.hungry = { asks: 0, t: (H.askEvery ?? 4) - 1, awake: false, gaveUp: false };
    u.huntFleeing = false;
    u.name = `${HUNGRY.prefix}${u.name}`;
    this.huntNote('お腹を空かせた子');
    u.hp = Math.max(1, Math.round(u.hp * (H.hpMul ?? 0.5)));
    u.maxHp = Math.max(1, Math.round(u.maxHp * (H.hpMul ?? 0.5)));
    return u;
  },

  hungryOffer(host) {
    if (!this.stage.canStart('choice')) return false;
    host.choiceCooldown = 0;
    host.setDir?.(this.exp.hero.tx - host.tx, this.exp.hero.ty - host.ty);
    this.hungryPending = { intro: pick(HUNGRY.intro) };
    if (!this.offerChoice(host, 'hungryAsk', (res) => this.hungryAnswer(host, res))) { this.hungryPending = null; return false; }
    this.emit('log', 'girlNote', { text: HUNGRY.log(host.name) });
    return true;
  },

  hungryAnswer(host, { answer }) {
    const H = this.huntCfg().hungry ?? {};
    this.hungryPending = null;
    if (!alive(this, host) || !host.hungry) return;
    this.huntNote(`おねだり:${answer}`);
    if (answer === 'resist') {
      host.hungry.asks += 1;
      if (host.hungry.asks >= (H.asks ?? 3)) {
        host.hungry.gaveUp = true;
        this.skillSay(host, HUNGRY.giveUp, 2.6);
        host.name = host.name.replace(HUNGRY.prefix, '');
        host.lured = false;
      } else this.skillSay(host, HUNGRY.resistLine, 2.4);
      return;
    }
    // 分けてあげた：目覚める
    this.skillSay(host, answer === 'timeout' ? HUNGRY.timeoutLine : HUNGRY.acceptLine, 2.4);
    if (answer === 'accept') this.fallSting(H.fall ?? 0.7);
    const res = this.drainHeroExp(0, { exact: Math.round(expNeeded(this.hs.level ?? 1, this.B) * (H.expPct ?? 0.12)), quiet: true });
    if (res?.lost > 0) this.gainDrainExperience(host, res.lost);
    host.hungry.awake = true;
    enemyLevelUp(host, H.awakeLevels ?? 8, this.B);
    host.girlBoost = (host.girlBoost ?? 1) * (H.awakeBoost ?? 1.35);
    host.name = host.name.replace(HUNGRY.prefix, HUNGRY.awakePrefix);
    host.lured = true;
    host.noticed = true;
    const h = this.head(host);
    const th = this.theme(host);
    this.later?.(1.2, () => {
      if (!alive(this, host)) return;
      this.fx({ type: 'burst', x: h.x, y: h.y, shapes: ['heart', 'star'], colors: [th.main, '#ffffff', '#ff7ab8'], count: 24, speed: [60, 180], size: [4, 9], life: 0.9, glow: true });
      this.fx({ type: 'ring', x: h.x, y: h.y + 20, r: 90, color: th.main, width: 6, alpha: 0.9, life: 0.6 });
      this.fx({ type: 'callout', x: h.x, y: h.y - 70, text: `目覚めた……♡ ${this.webWord(host.speciesId)}`.trim(), color: '#ff7ab8', size: 22, life: 2.4, wobble: 0.05 });
      this.skillSay(host, pick(HUNGRY.awake), 3);
      this.emit('se', { id: 'hungryAwake', tx: host.tx, ty: host.ty });
      this.emit('log', 'girlNote', { text: HUNGRY.awakeLog(host.name) });
    });
  },

  // ================= 約束のお守り =================
  /** 仲間が、約束をくれる（1 回の冒険に 1 度。同行する仲間が起きているとき） */
  promiseGive() {
    const run = this.save.currentRun;
    if (!run || run.promise || run.promiseBroken || this.defeated) return false;
    const a = (this.companionsAwake?.() ?? [])[0];
    if (!a) return false;
    const id = a.adv?.companion ?? 'default';
    run.promise = { id, name: a.name };
    this.huntNote('約束');
    this.promiseWardSync();
    const lines = PROMISE.give[id] ?? PROMISE.give.default;
    this.speak(a, lines[0]);
    this.later?.(2.4, () => {
      this.speak(a, lines[1]);
      const hb = this.body(this.exp.hero);
      this.fx({ type: 'flow', from: this.head(a), to: this.head(this.exp.hero), shapes: ['star', 'heart'], colors: ['#ffe9a8', '#ffffff'], count: 12, size: [3, 6], life: 0.8, glow: true });
      this.fx({ type: 'callout', delay: 0.6, x: hb.x, y: this.head(this.exp.hero).y - 110, text: PROMISE.label(a.name), color: '#ffe9a8', size: 20, life: 2.4 });
      this.emit('se', { id: 'promiseGive' });
    });
    this.emit('log', 'girlNote', { text: `${a.name}と約束した。${PROMISE.label(a.name)}：${PROMISE.desc}` });
    return true;
  },

  /** 状態の欄のお守り（本体は run.promise。階を移っても消えないように、合わせる） */
  promiseWardSync() {
    const held = this.promiseHeld();
    const has = this.buffs.items.some((b) => b.id === 'promiseWard');
    if (held && !has) this.buffs.items.push({ id: 'promiseWard', turnsLeft: 999, keep: true });
    if (!held && has) this.buffs.items = this.buffs.items.filter((b) => b.id !== 'promiseWard');
    if (held !== has && this.save.currentRun) this.save.currentRun.buffs = this.buffs.serialize();
  },

  promiseHeld() {
    const run = this.save.currentRun;
    return Boolean(run?.promise && !run.promiseBroken);
  },

  /** 誘いに答えた（combatChoice.resolveChoice から） */
  promiseOnChoice(enemy, answer) {
    if (!this.promiseHeld()) return;
    const P = this.huntCfg().promise ?? {};
    if (answer === 'resist') {
      const hs = this.hs;
      const n = Math.min(hs.maxMp - hs.mp, Math.round(hs.maxMp * (P.resistMp ?? 0.04)));
      if (n > 0) {
        hs.mp += n;
        const hero = this.exp.hero;
        this.fx({ type: 'damage', delay: 0.3, x: this.body(hero).x, y: this.head(hero).y - 30, text: `我慢 +${n}`, style: 'heal' });
      }
      const a = this.promiseCompanion();
      if (a && Math.random() < 0.35) this.later?.(1.0, () => this.speak(a, pick(PROMISE.hold)));
      return;
    }
    if (answer === 'accept') this.promiseBreak(enemy);
  },

  promiseCompanion() {
    const id = this.save.currentRun?.promise?.id;
    return (this.companionsAwake?.() ?? []).find((a) => a.adv?.companion === id) ?? null;
  },

  /** 約束が砕ける：仲間が深く傷つき、堕ちる */
  promiseBreak(enemy = null) {
    if (!this.promiseHeld()) return false;
    const P = this.huntCfg().promise ?? {};
    const run = this.save.currentRun;
    const pr = run.promise;
    run.promiseBroken = true;
    this.huntNote('約束:砕けた');
    this.promiseWardSync();
    if (pr.id && pr.id !== 'default') this.companionKegareAdd?.(pr.id, P.kegare ?? 25, '約束を、破られた');
    this.fallSting(P.fall ?? 1.2, 'promise');
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.fx({ type: 'burst', delay: 0.5, x: hb.x, y: hb.y - 30, shapes: ['star', 'dot'], colors: ['#ffe9a8', '#ffffff'], count: 20, speed: [60, 200], size: [3, 7], life: 0.8 });
    this.fx({ type: 'callout', delay: 0.6, x: hb.x, y: this.head(hero).y - 140, text: PROMISE.shatter, color: '#ffe9a8', size: 22, life: 2.4, wobble: 0.05 });
    this.emit('se', { id: 'promiseShatter', delay: 0.45 });
    const a = this.promiseCompanion();
    const lines = PROMISE.broken[pr.id] ?? PROMISE.broken.default;
    if (a) {
      this.later?.(1.6, () => this.speak(a, lines[0]));
      if (lines[1]) this.later?.(4.0, () => this.speak(a, lines[1]));
    }
    this.emit('log', 'girlNote', { text: `${pr.name}との約束を、破った。${PROMISE.shatter}${enemy ? `（${enemy.name}の誘いに乗った）` : ''}` });
    return true;
  },

  /** お守りを持っていると、ときどき女の子がからかう */
  promiseTaunt() {
    if (!this.promiseHeld() || this.huntBusy() || !(Math.random() < 0.04)) return;
    const hero = this.exp.hero;
    const g = this.exp.units.find((u) => isGirl(u) && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= 3 && this.exp.map.isVisible(u.tx, u.ty) && !this.huntIsFleeing(u));
    if (g) { this.speak(g, pick(PROMISE.taunt)); this.emit('se', { id: 'girlMock', tx: g.tx, ty: g.ty, gain: 0.6, params: { k: 0.2 } }); }
  }
};
