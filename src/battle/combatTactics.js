// File: src/battle/combatTactics.js
// 新しい女の子の手（2026-11-30。数値は balance.tactics）
//   抱えて運ぶ（carry）：力のある子。1 ターンの予告のあと、となりにいれば主人公を抱え上げ、仲間の子のそばまで数マス運ぶ
//   鈴をつける（bell）：主人公に鈴をつける。数ターン、歩くたびに鳴り、遠くの子まで気づいて寄ってくる
//   声真似（mimic）：予告は「様子見」のふり。仲間や冒険者の声で「助けて」と呼ぶ（その耳からだけ）。そちらを向くと、すっと背中を取られ、次の番に拘束
//   包囲（surround）：まわり 8 マスのうち surround.at 以上を女の子にふさがれると「包囲」。吸われる量・まき散らしが増え、画面が狭く暗くなる
import { chebyshev, bfsDistances, AROUND8 } from '../dungeon/gridMath.js';
import { climbOk, reachOk } from '../dungeon/levels.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { SKILL_DEFS } from '../data/skills.js';
import { pick, nowSec, pickLine } from '../core/util.js';

const T = (c) => c.B.girlTactics;
const has = (list, u) => Boolean(list?.includes?.(u?.speciesId));

export const tacticsMethods = {
  // ---------------- 予告・実行の入り口 ----------------
  /** 予告（planIntents から）。使うなら、その予告 */
  tacticIntent(e, dist) {
    const C = T(this);
    if (!C || this.bound || this.solo || e.decoyOf != null || e.bonding || e.dormant || e.seated || e.caged) return null;
    const turn = this.exp.turnCount ?? 0;
    if ((e.tacticCd ?? -1) > turn) return null;
    const sees = this.exp.map.isVisible(e.tx, e.ty);
    // （2026-12-02：雫の蹴り飛ばしは削除）
    // 2026-12-02：主人公を動かす手口は、1 つの番に 1 人まで（2 人目は空振りになっていた）
    const moving = this.exp.units.some((u) => u !== e && ['carry', 'push'].includes(u.tactic?.kind));
    // 突き落とし（2026-12-01。combatMansion.js）：屋敷の高台・回廊の縁
    const push = moving ? null : this.mansionPushIntent?.(e, dist);
    if (push) return push;
    // ドレインスライムの呪文（2026-12-01。combatDrainSlime.js）：魔女。見えていて、近い
    const sc = this.drainSlimeIntent?.(e, dist);
    if (sc) return sc;
    // 魔法（2026-12-02。combatMagic.js）：身代わり人形・ちいさくなあれ・堕落の儀式
    const mg = this.magicIntent?.(e, dist);
    if (mg) return mg;
    // 泉へ運ぶ（2026-12-01。combatFountain.js）：となり・この階に泉がある
    const fc = moving ? null : this.carryDestIntent?.(e, dist);   // 運ぶ先（泉・魔女の大釜。2026-12-01。combatCarryDest.js）
    if (fc) return fc;
    // 抱えて運ぶ：となり・ほかの子がいる
    if (!moving && has(C.carry.species, e) && dist <= 1 && this.carryTarget(e) && Math.random() < C.carry.chance) {
      e.tactic = { kind: 'carry', at: turn + 1 };
      const b = this.body(e);
      this.fx({ type: 'callout', delay: 0.2, x: b.x, y: this.head(e).y - 50, text: '「よいしょ……♡」抱え上げる構え', color: this.theme(e).main, size: 18, life: 1.6, wobble: 0, rise: 6 });
      this.emit('se', { id: 'warning', tx: e.tx, ty: e.ty, gain: 0.7 });
      return { kind: 'carry', sub: '次の番、抱えて、仲間の子のところへ運ばれる' };
    }
    // 鈴をつける
    const run = this.save.currentRun;
    if (has(C.bell.species, e) && sees && dist <= C.bell.range && !this.bellOn() && Math.random() < C.bell.chance) {
      e.tactic = { kind: 'bell' };
      return { kind: 'bell', sub: '鈴がつくと、歩くたびに鳴って、遠くの子まで気づく' };
    }
    // 声真似（予告は「様子見」のふり）
    if (has(C.mimic.species, e) && sees && dist >= 2 && dist <= C.mimic.range && !run.mimic && Math.random() < C.mimic.chance) {
      e.tactic = { kind: 'mimic' };
      return { kind: 'idle', feint: 'mimic' };
    }
    return null;
  },

  /**
   * 女の子ごとの状態（イベント・持ち逃げ）のあいだの予告（2026-11-30。planIntents から）。その状態の動きを、そのまま札にする。無ければ null
   *   その子のしくみ（girls/*.js の act）が、予告より先に動くため、札をそろえる
   */
  girlStateIntent(e) {
    if (this.kitStrikeHold(e)) return { kind: 'idle', label: '構えている', sub: '床の光が弾けるまで、動かない', hold: true };   // 水の都の子（2026-12-30。combatLagoon.js）
    if (this.shoreHolds(e)) return { kind: 'idle', label: '手まねきしている', sub: '持ち場から動かない', hold: true };   // 岸の子（combatShoreBloom.js）
    const own = this.girlHook?.('stateIntent', e) ?? this.schemeIntent?.(e);   // その子のしくみが決める札・企みの子の札（combatPlot.js）
    if (own) return own;
    if (e.hthLoot) return { kind: 'flee', label: '持ち逃げ中', sub: '離れていく（逃げきられると、次の階へ持ち越される）' };
    const hv = e.hthEvent?.phase;
    if (hv === 'flee' || hv === 'wait') return { kind: 'move', label: '追いかけっこ', sub: 'お尻を振って、逃げていく' };
    if (hv === 'hame' || hv === 'hameEnd' || hv === 'done') return { kind: 'idle', label: 'イベント中', sub: '' };
    const gv = e.gev?.phase;
    if (gv === 'come') return { kind: 'move', label: 'お願いしたそう', sub: '何かお願いしたそうに、寄ってくる' };
    if (gv === 'go') return { kind: 'move', label: 'お店を開きに行く', sub: '' };
    if (gv === 'open') return { kind: 'idle', label: 'お店を開いている', sub: '入ると、お客さんにされる' };
    if (gv === 'beg' || (gv && gv !== 'done')) return { kind: 'idle', label: 'イベント中', sub: '' };
    return this.stillIntent(e);
  },

  /**
   * この番、動けない・襲ってこない・待っているだけの子の札（2026-12-31）。前は、攻める札を出したまま、何もしなかった
   *   hold：挟み撃ち・輪・通せんぼ・連携の相手にも選ばない
   */
  stillIntent(e) {
    if (e.npcHold || this.domainNext?.id === e.id) return null;   // 冒険者を吸っている子・蜜室を予告する子
    if (e.stunTurns > 0 && !e.pendingSkill && !e.charging) return { kind: 'move', label: '動けない', sub: '', hold: true };
    if (this.huntQuiet(e)) return { kind: 'move', label: '襲ってこない', sub: '', hold: true };
    if (this.domainWaits(e)) return { kind: 'move', label: '待っている', sub: '蜜室の中へもどる', hold: true };
    return null;
  },

  /** 予告と手をそろえる（planIntents の最後）：予告があとで別のもの（連携待ち・こすり合わせ など）に変わった子は、手を取り消す */
  tacticSync() {
    for (const e of this.exp.units) {
      const t = e.tactic;
      if (!t || e.kind !== 'enemy') continue;
      const it = e.intent;
      const ok = t.kind === 'mimic' ? it?.feint === 'mimic' : it?.kind === t.kind;
      if (!ok) e.tactic = null;
    }
  },

  /** 実行（enemyDecide から）。undefined：何もしない（いつもの流れ） */
  tacticAct(e, dist) {
    const tac = e.tactic;
    if (!tac) return undefined;
    if (this.bound || this.defeated || this.solo) { e.tactic = null; return undefined; }
    const C = T(this);
    const turn = this.exp.turnCount ?? 0;
    if (tac.kind === 'carry') {
      if (turn < tac.at) { e.setDir?.(this.exp.hero.tx - e.tx, this.exp.hero.ty - e.ty); e.intent = null; return null; }
      e.tactic = null;
      e.intent = null;
      tac.done = dist <= 1;   // 運んだ（おねだりを断って抱え上げる途中なら、二度は運ばない。combatLimit.begRefuse）
      e.tacticCd = turn + C.carry.cdTurns;
      if (dist > 1) return 'move';   // 離れていた：寄ってくる
      if (tac.dest) this.carryDestAct(e, tac);   // 大釜（combatCarryDest.js）
      else if (tac.fountain) this.fountainCarry(e);   // 泉まで運んで、絞る
      else this.carryHero(e);
      this.actedThisTurn = true;
      return null;
    }
    if (tac.kind === 'doll' || tac.kind === 'shrinkOrb' || tac.kind === 'ritual') {   // 魔法（combatMagic.js）
      if (tac.kind !== 'ritual') e.tactic = null;
      e.intent = null;
      return this.magicAct(e, tac, dist);
    }
    if (tac.kind === 'slimeCurse') {
      e.tactic = null;
      e.intent = null;
      return this.drainSlimeAct(e, dist);
    }
    if (tac.kind === 'push') {
      e.tactic = null;
      e.intent = null;
      return this.mansionPushAct(e, tac);
    }
    if (tac.kind === 'dive') {   // 高台から飛び降りる（2026-12-03。combatLossEvents.js）
      if (turn < tac.at) { e.setDir?.(this.exp.hero.tx - e.tx, this.exp.hero.ty - e.ty); e.intent = null; return null; }
      e.tactic = null;
      e.intent = null;
      return this.diveAct(e, tac);
    }
    e.tactic = null;
    e.intent = null;
    e.tacticCd = turn + (C[tac.kind]?.cdTurns ?? 4);
    if (tac.kind === 'bell') {
      if (dist > C.bell.range) return 'move';
      this.bellAttach(e);
      return null;
    }
    if (tac.kind === 'mimic') {
      this.mimicCall(e);
      return null;
    }
    return undefined;
  },

  // ---------------- 抱えて運ぶ ----------------
  /** 運んでいく先の子（となりにいない、いちばん近い子） */
  carryTarget(e) {
    const hero = this.exp.hero;
    return this.exp.units.filter((u) => u !== e && u.kind === 'enemy' && u.hp > 0 && u.decoyOf == null && !u.dormant && chebyshev(u.tx, u.ty, hero.tx, hero.ty) > 1)   // 2026-12-01：距離の上限は無し
      .sort((a, b) => chebyshev(a.tx, a.ty, hero.tx, hero.ty) - chebyshev(b.tx, b.ty, hero.tx, hero.ty))[0] ?? null;
  },

  /** 主人公を抱え、仲間の子のそばまで運ぶ（2026-12-01：距離の上限は無し。1 マスずつ。長い道のりは速く歩く。女の子がそばについて歩く） */
  carryHero(e) {
    const C = T(this).carry;
    const ex = this.exp;
    const hero = ex.hero;
    const to = this.carryTarget(e);
    if (!to) return 0;
    const free = (x, y) => ex.walk(x, y) && (!ex.unitAt(x, y) || ex.unitAt(x, y) === hero);
    // 2026-12-12：段差は、段・梯子から（よじ登って運ばない）
    const dist = ex.climbDistances ? ex.climbDistances((x, y) => ex.walk(x, y), to.tx, to.ty) : bfsDistances(ex.map.w, ex.map.h, (x, y) => ex.walk(x, y), to.tx, to.ty);
    const at = (x, y) => dist[y * ex.map.w + x];
    const path = [];
    let cx = hero.tx;
    let cy = hero.ty;
    for (let i = 0; i < (C.steps ?? Infinity); i++) {
      let best = null;
      for (const [dx, dy] of AROUND8) {
        const nx = cx + dx;
        const ny = cy + dy;
        const d = at(nx, ny);
        if (d < 0 || !free(nx, ny) || (nx === e.tx && ny === e.ty)) continue;
        if (d >= at(cx, cy) || !climbOk(ex.map, cx, cy, nx, ny)) continue;
        if (!best || d < best.d) best = { x: nx, y: ny, d };
      }
      if (!best || best.d < 1) break;   // 仲間の子のとなりで止まる
      path.push(best);
      cx = best.x;
      cy = best.y;
    }
    if (!path.length) return 0;
    const step = Math.min(C.stepSec ?? 0.28, (C.maxSec ?? 4) / Math.max(1, path.length));
    const hb = this.body(hero);
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 120, text: '抱え上げられて……運ばれていく', color: this.theme(e).main, size: 22, life: 1.4 + step * path.length, wobble: 0 });
    this.emit('se', { id: 'carryLift', gain: 0.9 });
    this.speak(e, pick([`ほら、${to.name}のところに連れてってあげる♡ ……暴れないで？`, `${to.name}が待ってるの。おとなしく運ばれててね`, `かるーい♡ このまま${to.name}にお届けしまーす`, `じたばたしても、腕から落ちないよ？ ${to.name}のとこまで、ね`, `抱っこされて、ちょっとうれしそう……${to.name}にも見せてあげよ`]));
    ex.busyTotal = step * path.length + 0.2;
    ex.holdBusy(ex.busyTotal);
    this.heroCarry?.(ex.busyTotal + 0.4);   // 2026-12-13：運ばれているあいだは、選択肢を出さない
    path.forEach((p, i) => {
      this.later(step * i, () => {
        if (this.defeated || this.bound) return;
        const fx0 = hero.tx;
        const fy0 = hero.ty;
        const to1 = this.makeWay(p.x, p.y) ? p : { x: fx0, y: fy0 };   // 運ばれているあいだに、だれかが入ってきた：よけてもらう（よけられなければ、この 1 歩は待つ）
        hero.fromX = to1.x;
        hero.fromY = to1.y;
        hero.moveTo(to1.x, to1.y);
        hero.glide = { fx: fx0, fy: fy0, at: nowSec(), dur: step };
        // 女の子は、主人公がいたマスへ（そばについて歩く）
        if (ex.walk(fx0, fy0) && !ex.unitAt(fx0, fy0)) {
          const ex0 = e.tx;
          const ey0 = e.ty;
          e.fromX = fx0;
          e.fromY = fy0;
          e.moveTo(fx0, fy0);
          e.glide = { fx: ex0, fy: ey0, at: nowSec(), dur: step };
        }
        e.setDir?.(hero.tx - e.tx, hero.ty - e.ty);
        this.emit('se', { id: 'heelStep', tx: e.tx, ty: e.ty, gain: 0.8 });
        if (i === path.length - 1) {
          this.fx({ type: 'shake', power: 0.8 });
          this.speak(to, pick(['いらっしゃい♡ ……運ばれてきちゃったね', 'お届けもの、ちゃんと受け取りました♡', '自分の足じゃ来ないから、運んでもらったんだ？', '抱っこされて来るなんて、甘えんぼさん', 'おかえり……ううん、はじめましてかな？ ゆっくりしてって']));
          this.emit('log', 'girlNote', { text: `${e.name}に抱えられて、${to.name}のそばまで運ばれた` });
          ex.refresh?.();
          this.earLockFollow?.();
        }
      });
    });
    return path.length;
  },

  // ---------------- 鈴をつける ----------------
  bellOn() {
    const b = this.save.currentRun.bell;
    if (this.gearBell?.()) return true;   // 付けられ物「金の足輪」（2026-12-01。combatGear.js）
    return Boolean(b && b.until >= (this.exp.turnCount ?? 0));
  },

  bellAttach(e) {
    const C = T(this).bell;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.save.currentRun.bell = { until: (this.exp.turnCount ?? 0) + C.turns, by: e.id };
    this.fx({ type: 'flow', from: this.head(e), to: { x: hb.x, y: hb.y - 30 }, shapes: ['star', 'heart'], colors: ['#ffd36b', this.theme(e).main], count: 10, size: [3, 7], life: 0.5, glow: true });
    this.fx({ type: 'callout', delay: 0.3, x: hb.x, y: this.head(hero).y - 110, text: `鈴をつけられた……（${C.turns} ターン、歩くたびに鳴る）`, color: '#ffd36b', size: 19, life: 2.0, wobble: 0 });
    this.emit('se', { id: 'bellAttach', gain: 0.9 });
    this.later(0.4, () => { if (this.exp.units.includes(e)) this.speak(e, pick(['これで、どこにいても分かるね♡ ……ちりん、ちりん', 'かわいい音……歩くたびに、みんなを呼んじゃうね', '首輪みたいで似合ってる♡ 外しちゃだめだよ', 'こっそり逃げるの、もうできないね？', 'ちりんって鳴ったら、すぐ会いに行くから'])); });
    this.emit('log', 'girlNote', { text: `${e.name}に鈴をつけられた（${C.turns} ターン。歩くたびに鳴って、${C.hearRange} マス以内の子が気づく）` });
  },

  /** 主人公が 1 歩（sigHeroStepped から）：鈴が鳴り、まわりの子が気づく */
  bellStep() {
    if (!this.bellOn() || this.bound) return 0;
    const C = T(this).bell;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const turn = this.exp.turnCount ?? 0;
    this.emit('se', { id: 'heroBell', gain: 0.75 });
    this.fx({ type: 'ring', x: hb.x, y: hb.y - 30, r: 26, color: '#ffd36b', width: 2, alpha: 0.7, life: 0.4 });
    this.fx({ type: 'callout', x: hb.x + 26, y: this.head(hero).y - 20, text: 'ちりん♪', color: '#ffd36b', size: 13, life: 0.6, rise: 10, wobble: 0 });
    let n = 0;
    for (const u of this.exp.units) {
      if (u.kind !== 'enemy' || u.hp <= 0 || u.decoyOf != null || u.dormant) continue;
      if (chebyshev(u.tx, u.ty, hero.tx, hero.ty) > C.hearRange) continue;
      u.bellTurn = turn;   // 鈴の音を聞いた（exploration.actEnemy で、気づく）
      n += 1;
    }
    return n;
  },

  // ---------------- 声真似 ----------------
  /** 仲間や冒険者の声で「助けて」。左右どちらかの耳から（主人公の向きに対して横）。そちらを向くと、背中を取られる */
  mimicCall(e) {
    const C = T(this).mimic;
    const hero = this.exp.hero;
    const d = hero.dir ?? { dx: 0, dy: 1 };
    const sgn = (v) => Math.sign(v);
    const side = Math.random() < 0.5 ? 1 : -1;
    const fx = -sgn(d.dy) * side;   // 主人公の向きに直角
    const fy = sgn(d.dx) * side;
    const ear = fx ? (fx > 0 ? 'R' : 'L') : side > 0 ? 'R' : 'L';
    this.save.currentRun.mimic = { by: e.id, dx: fx, dy: fy, until: (this.exp.turnCount ?? 0) + C.turns, ear };
    const voice = pickLine(C.lines);
    const hb = this.body(hero);
    this.emit('se', { id: 'mimicCall', ear, gain: 1 });
    this.fx({ type: 'callout', x: hb.x + (ear === 'R' ? 170 : -170), y: this.head(hero).y - 40, text: voice, color: '#ffffff', size: 18, life: 1.8, wobble: 0, rise: 4 });
    this.emit('log', 'girlNote', { text: `${ear === 'R' ? '右' : '左'}のほうから、誰かの声が聞こえた……「${voice.replace(/[「」]/g, '')}」` });
    return ear;
  },

  /** 主人公が向きを変えた（heroFaced から）：声のほうを向いたら、背中を取られる */
  mimicFaced() {
    const run = this.save.currentRun;
    const m = run.mimic;
    if (!m) return false;
    const turn = this.exp.turnCount ?? 0;
    if (turn > m.until) { run.mimic = null; return false; }
    const hero = this.exp.hero;
    const d = hero.dir ?? { dx: 0, dy: 1 };
    if (Math.sign(d.dx) !== m.dx || Math.sign(d.dy) !== m.dy) return false;
    run.mimic = null;
    const e = this.exp.units.find((u) => u.id === m.by && u.hp > 0);
    if (!e || this.bound) return false;
    // 背中のマスへ、すっと
    const bx = hero.tx - m.dx;
    const by = hero.ty - m.dy;
    const cands = [[bx, by], [bx - m.dy, by + m.dx], [bx + m.dy, by - m.dx]];
    const spot = cands.find(([x, y]) => this.exp.walk(x, y) && !this.exp.unitAt(x, y) && reachOk(this.exp.map, hero.tx, hero.ty, x, y));   // 2026-12-12：高台の上と下には回り込まない
    const hb = this.body(hero);
    if (spot) {
      const b0 = this.body(e);
      this.fx({ type: 'burst', x: b0.x, y: b0.y - 20, shapes: ['heart', 'dot'], colors: [this.theme(e).main, '#ffffff'], count: 10, speed: [30, 80], size: [3, 6], life: 0.5 });
      e.fromX = spot[0];
      e.fromY = spot[1];
      e.moveTo(spot[0], spot[1]);
    }
    e.setDir?.(hero.tx - e.tx, hero.ty - e.ty);
    const bind = (ENEMIES_BY_ID[e.speciesId]?.bindSkills ?? []).find((id) => SKILL_DEFS[id]);
    if (bind && chebyshev(e.tx, e.ty, hero.tx, hero.ty) <= 1) this.armBind(e, bind);
    this.fx({ type: 'wash', color: '#8a3dff', alpha: 0.28, mode: 'bottom', life: 1.0, inSec: 0.05 });
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 120, text: '声真似……背中を、取られた', color: this.theme(e).main, size: 22, life: 1.8, wobble: 0 });
    this.emit('se', { id: 'noticeSting', gain: 0.8 });
    this.speak(e, pick(['ふふっ、今の声、わたしだよ♡ ……やさしいね、振り向いちゃうんだ', '助けを呼ぶ声には、弱いんだね？ ……背中、もらった', 'だまされちゃった♡ 声真似、上手だったでしょ', '振り向くと思った……そういうところ、好きだよ', 'だれもいないよ？ いるのは、うしろのわたしだけ']));
    this.emit('log', 'girlNote', { text: `${e.name}の声真似だった……振り向いたすきに、背中を取られた（次の番、拘束される）` });
    this.exp.refresh?.();
    return true;
  },

  // ---------------- 包囲 ----------------
  /** まわり 8 マスの、ふさいでいる女の子の数 */
  surroundCount() {
    const hero = this.exp?.hero;
    if (!hero) return 0;
    let n = 0;
    for (const [dx, dy] of AROUND8) {
      const u = this.exp.unitAt(hero.tx + dx, hero.ty + dy);
      if (u?.kind === 'enemy' && u.hp > 0 && u.decoyOf == null && !u.dormant && !u.seated) n += 1;
    }
    return n;
  },

  /** 包囲されているか（拘束中は数えない：拘束の人数のしくみがあるので） */
  surrounded() {
    const C = T(this)?.surround;
    if (!C || this.bound || this.defeated) return false;
    return this.surroundCount() >= C.at;
  },

  /** 包囲の倍率（吸われる量。combatWeakness.weakDrainMul から） */
  surroundDrainMul() {
    return this.surrounded() ? 1 + (T(this).surround.drainAdd ?? 0) : 1;
  },

  /** 包囲に入った・抜けた（敵の番のあと・主人公が歩いたあと）：知らせる */
  surroundCheck() {
    const now = this.surrounded();
    const run = this.save.currentRun;
    if (now && !run.surrounded) {
      const hero = this.exp.hero;
      const hb = this.body(hero);
      this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 140, text: `包囲された……（${this.surroundCount()} 人に、囲まれている）`, color: '#ff4fa3', size: 22, life: 2.0, wobble: 0 });
      this.fx({ type: 'shake', power: 0.8 });
      this.emit('se', { id: 'surroundSting', gain: 0.9 });
      const u = this.exp.units.find((x) => x.kind === 'enemy' && chebyshev(x.tx, x.ty, hero.tx, hero.ty) === 1);
      if (u) this.speak(u, pick(['もう、どこにも行けないね♡ ……みんなで、ゆっくり吸ってあげる', 'まわり、ぜんぶ女の子だね。どっち向いても、だれかと目が合うよ', 'すきま、もう無いよ？ 抜け出すなら、今のうちだけど', '囲まれて、ちょっとほっとした顔してない？', 'ひとりずつ順番に……ううん、みんないっしょに、ね']));
      this.emit('log', 'girlNote', { text: '包囲された：吸われる量が増え、まき散らしも増える（囲みから抜け出すまで）' });
    }
    run.surrounded = now;
    return now;
  }
};
