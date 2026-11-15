// File: src/battle/combatWave10.js
// Combat のメソッド群：強敵・第6弾（data/skillsWave10.js）の独特な行動。数値は balance.js の wave10。
//   双子（pair）       二人一組で出る。鎖・リード／体力の共有／交互に動いて味見の印をためる
//   お尻のずっしり      お尻の子（妖精姫を除く）の技で「尻の重み」がたまる。重いほど吸われやすく、足が動かないことがある。
//                       その子たちが近くにいる間は抜けない。離れても 1 歩よけいに詰めてくる（しつこい）
//   特性               生配信（いいね）・変わり身・奪った武器を持って逃げる・ビート・密着・見とれ・ふわり・罪・ツケ・眠気・指揮
//   仕掛け（setup）     リード・賭け・武器を奪う・残業・点穴・化かし・煙玉・抜き打ちテスト・告解・懺悔・ツケ・子守歌・指揮・配膳・いいね
//   既存の子との組み合わせ：組み合わせ技の相方（companion）が、一緒に出てくることがある
import { chebyshev } from '../dungeon/gridMath.js';
import { canStep } from '../dungeon/gridMath.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { SKILL_DEFS } from '../data/skills.js';
import { CONDITIONS } from '../data/conditioning.js';

const SEAL_LABEL = { attack: '攻撃', move: '移動', item: '道具' };

export const wave10Methods = {
  w10Def(e) {
    return e ? ENEMIES_BY_ID[e.speciesId] ?? null : null;
  },

  w10Run() {
    return this.conditions.run;   // save.currentRun.heroStatus（ラン中の状態）
  },

  w10Alive(id) {
    return this.exp.units.find((u) => u.id === id && u.kind === 'enemy' && u.hp > 0) ?? null;
  },

  w10Busy() {
    return Boolean(this.bound || this.solo || this.defeated);
  },

  w10Callout(text, color = '#ff7ac0', dy = 80, delay = 0) {
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.fx({ type: 'callout', delay, x: hb.x, y: this.head(hero).y - dy, text, color, size: 20, life: 1.8 });
  },

  w10Log(text, minor = false) {
    this.emit('log', minor ? 'w10minor' : 'w10', { text });
  },

  /** 階の始め：第6弾の状態を片づける（奪われた武器は戻ってくる） */
  resetWave10() {
    const run = this.save.currentRun;
    if (run?.hero?.stolenBy != null) {
      delete run.hero.stolenBy;
      this.w10Log('奪われていた武器が、手もとに戻ってきた');
    }
    if (this.exp) this.exp.w10 = { alt: {} };
    const hs = run?.heroStatus;
    if (hs) {
      hs.hipLoad = 0;
      hs.hipQuiet = 0;
      hs.taste = 0;
      hs.drowsy = 0;
      hs.tab = 0;
    }
    this.leash = null;
    this.pointSeal = null;
    this.w10Quiz = null;
  },

  w10State() {
    return this.exp.w10 ?? (this.exp.w10 = { alt: {} });
  },

  // ---------- 出てきたとき ----------
  /** exploration.spawnEnemy から：双子の相方・組み合わせ技の相方を出す */
  w10Spawned(e) {
    const def = this.w10Def(e);
    if (!def?.wave10) return;
    const W = this.B.wave10;
    if (def.kawarimi) e.kawarimiLeft = W.kawarimi.perFloor;
    if (def.pair) {
      this.w10SpawnPair(e, def);
      return;
    }
    if (!def.companion || !this.exp.floorSpawning || Math.random() >= W.companionChance) return;   // 相方が来るのは、階の始めだけ（援軍では来ない）
    const cdef = ENEMIES_BY_ID[def.companion];
    if (!cdef || cdef.npcOnly) return;   // 相方が強敵（しーっの猫お姉さん・角の女帝さま・悪魔メイド）でも、一緒に来る
    if (this.exp.units.some((u) => u.kind === 'enemy' && u.speciesId === def.companion)) return;
    // 強敵の相方は、その階の強敵が多すぎないときだけ（特別な階の二人組などで、すでに多いなら来ない）
    if (cdef.strong && this.exp.units.filter((u) => u.kind === 'enemy' && u.decoyOf == null && ENEMIES_BY_ID[u.speciesId]?.strong).length > (this.exp.strongCfg?.().maxPerFloor ?? 1) + 1) return;
    const spot = this.exp.freeNear(e.tx, e.ty);
    if (spot.x === e.tx && spot.y === e.ty) return;
    this.exp.noTwin = true;
    try {
      const c = this.exp.spawnEnemy(def.companion, spot.x, spot.y);
      if (c) { c.lured = e.lured; c.companionOf = e.id; }
    } finally {
      this.exp.noTwin = false;
    }
  },

  w10SpawnPair(e, def) {
    // 相方がもう階にいて、ひとりなら、その子と組む（二組にはならない）
    const lone = this.exp.units.find((u) => u !== e && u.kind === 'enemy' && u.hp > 0 && u.decoyOf == null && u.speciesId === def.pair.with && !this.twinOf(u));
    if (lone) {
      e.twinId = lone.id;
      lone.twinId = e.id;
      e.twinName = def.pair.names[0];
      lone.twinName = def.pair.names[1];
      if (def.pair.share) { const hp = Math.max(e.maxHp, lone.maxHp); e.maxHp = hp; e.hp = hp; lone.maxHp = hp; lone.hp = hp; }
      return lone;
    }
    const spot = this.exp.freeNear(e.tx, e.ty);
    if (spot.x === e.tx && spot.y === e.ty) return null;
    this.exp.noTwin = true;
    let sib = null;
    try {
      sib = this.exp.spawnEnemy(def.pair.with, spot.x, spot.y, e.level);
    } finally {
      this.exp.noTwin = false;
    }
    if (!sib) return null;
    e.twinId = sib.id;
    sib.twinId = e.id;
    e.twinName = def.pair.names[0];
    sib.twinName = def.pair.names[1];
    sib.lured = e.lured;
    sib.pairSpawned = true;
    if (def.pair.share) {
      // 体力は 1 本：二人とも、同じ最大値・同じ残り
      const hp = Math.max(e.maxHp, sib.maxHp);
      e.maxHp = hp; e.hp = hp; sib.maxHp = hp; sib.hp = hp;
    }
    return sib;
  },

/** 階の敵が出そろった：組み合わせ技の試練で双子が二人とも出たなら、その二人で組み、自動で出た相方は帰す */
  w10FloorReady() {
    const units = this.exp.units.filter((u) => u.kind === 'enemy' && u.comboId != null);
    for (const e of units) {
      const def = this.w10Def(e);
      if (!def?.pair) continue;
      const mate = units.find((u) => u !== e && u.speciesId === def.pair.with && u.comboId === e.comboId && u.comboPack === e.comboPack);
      if (!mate || e.twinId === mate.id) continue;
      for (const x of [this.twinOf(e), this.twinOf(mate)]) if (x && x.pairSpawned && x !== e && x !== mate) this.exp.removeUnit(x);
      e.twinId = mate.id;
      mate.twinId = e.id;
      e.twinName = def.pair.names[0];
      mate.twinName = def.pair.names[1];
      if (def.pair.share) { const hp = Math.max(e.maxHp, mate.maxHp); e.maxHp = hp; e.hp = hp; mate.maxHp = hp; mate.hp = hp; }
    }
  },

  // ---------- 技の選び方 ----------
  /** 第6弾の仕掛けを、いま使えないか（gimmickSkillBlocked の続き） */
  w10SetupBlocked(e, s) {
    const turn = this.exp.turnCount;
    const run = this.save.currentRun;
    const hero = this.exp.hero;
    const d = chebyshev(e.tx, e.ty, hero.tx, hero.ty);
    switch (s.kind) {
      case 'leash': return Boolean(this.leash && this.leash.until > turn);
      case 'wager': return Boolean(e.wager);
      case 'steal': return run.hero?.stolenBy != null || d > (s.range ?? 1) + (this.awakenOf?.(e, 'fence_whimCat') ? this.B.awaken.catStealRange : 0);   // くわえ取り（目覚めた猫は、さらに遠くから）
      case 'overtime': return !this.exp.units.some((u) => u !== e && u.kind === 'enemy' && u.hp > 0 && u.decoyOf == null && chebyshev(u.tx, u.ty, e.tx, e.ty) <= s.range);
      case 'pointSeal': return Boolean(this.pointSeal && this.pointSeal.until > turn) || d > 1;
      case 'foxTrick': return this.hazards().some((h) => h.kind === 'fakeStairs' && h.owner === e.id);
      case 'quiz': return Boolean(this.w10Quiz);
      case 'tab': return Boolean(e.tabOpen);
      case 'command': return (e.commanding ?? -1) > turn;
      case 'serve': return !this.exp.units.some((u) => u.kind === 'enemy' && u.hp > 0 && u.decoyOf == null && u.hp < u.maxHp && chebyshev(u.tx, u.ty, e.tx, e.ty) <= s.range);
      case 'kneel': return (run.sins ?? 0) < 2;
      case 'smoke': return (this.exp.blindLeft ?? 0) > 0;
      default: return false;
    }
  },

  // ---------- 仕掛けを置く ----------
  w10Setup(e, s) {
    s = this.awakenSetup?.(e, s) ?? s;   // 目覚めた力：完璧な采配・狐の神託
    const W = this.B.wave10;
    const turn = this.exp.turnCount;
    const run = this.save.currentRun;
    const hero = this.exp.hero;
    const th = this.theme(e);
    switch (s.kind) {
      case 'leash': {
        this.leash = { owner: e.id, r: s.r, until: turn + s.turns };
        this.handleEvents(this.conditions.addStatus('leashed', s.turns), e, null);
        this.w10Callout(`首輪がついた……（${s.turns} ターン、${e.twinName ?? e.name}から ${s.r} マスより遠くへ行けない）`, th.main);
        this.emit('se', { id: 'lockClick', tx: hero.tx, ty: hero.ty, delay: 0.2 });
        this.w10Log(`${e.name}に、おさんぽリードをつけられた`);
        return true;
      }
      case 'buzz':
        this.w10AddLikes(e, s.likes ?? 30);
        return true;
      case 'smoke': {
        this.exp.blindLeft = W.smoke.blind + 1;
        this.fx({ type: 'wash', color: '#f0e6f0', alpha: 0.55, mode: 'full', life: 1.2, inSec: 0.1 });
        this.blinkBehind?.(e);
        this.w10Callout(`煙玉！ ……${W.smoke.blind} ターン、まわりがよく見えない`, '#ffd6ec');
        this.w10Log(`${e.name}の煙玉で、視界がふさがれた`);
        return true;
      }
      case 'wager': {
        e.wager = { until: turn + (s.turns ?? W.wager.turns) };
        this.w10Callout(`賭け成立：${s.turns ?? W.wager.turns} ターン以内に倒せば倍のお金。倒せなければ倍の MP`, th.main);
        this.w10Log(`${e.name}と賭けをした（${s.turns ?? W.wager.turns} ターン）`);
        return true;
      }
      case 'steal': {
        if (run.hero?.stolenBy != null) return false;
        run.hero.stolenBy = e.id;
        e.holding = true;
        e.lured = true;
        const eb = this.body(e);
        this.fx({ type: 'flow', from: this.body(hero), to: { x: eb.x, y: eb.y - 30 }, shapes: ['star', 'paw', 'heart'], colors: [th.main, '#ffffff'], count: 12, life: 0.4, spanSec: 0.2, arc: 40, size: [5, 9], glow: true });
        this.w10Callout('武器を取られた！（素手になった。取り返すには、捕まえて倒す）', th.main);
        this.w10Log(`${e.name}に、武器を奪われた`);
        this.exp.refresh?.();
        return true;
      }
      case 'overtime': {
        let n = 0;
        for (const u of this.exp.units) {
          if (u === e || u.kind !== 'enemy' || u.hp <= 0 || u.decoyOf != null || chebyshev(u.tx, u.ty, e.tx, e.ty) > s.range) continue;
          u.rushUntil = turn + s.turns;
          u.rushMul = W.overtime.mul;
          this.fx({ type: 'callout', delay: 0.08 * n, x: this.body(u).x, y: this.head(u).y - 30, text: '残業♡（1 歩多く・技 ×1.2）', color: th.main, size: 15 });
          n += 1;
        }
        if (n) this.w10Log(`${e.name}の残業命令：まわりの ${n} 人が急かされた`);
        return n > 0;
      }
      case 'pointSeal': {
        const order = W.seal.order;
        const kind = order[(e.sealIdx ?? 0) % order.length];
        e.sealIdx = (e.sealIdx ?? 0) + 1;
        this.pointSeal = { kind, until: turn + (s.turns ?? 3), owner: e.id };
        this.handleEvents(this.conditions.addStatus('pointSealed', s.turns ?? 3), e, null);
        this.w10Callout(`点穴！ ${s.turns ?? 3} ターン、「${SEAL_LABEL[kind]}」ができない`, th.main);
        this.w10Log(`${e.name}の点穴で、「${SEAL_LABEL[kind]}」を封じられた`);
        return true;
      }
      case 'foxTrick': {
        const map = this.exp.map;
        map.explored?.fill?.(0);
        // にせの階段：主人公から 4〜18 マスの、空いた床
        const cands = [];
        for (let y = hero.ty - 18; y <= hero.ty + 18; y++) {
          for (let x = hero.tx - 18; x <= hero.tx + 18; x++) {
            if (chebyshev(x, y, hero.tx, hero.ty) < 4 || !map.isWalkable(x, y) || this.exp.unitAt(x, y)) continue;
            if (map.stairs && x === map.stairs.x && y === map.stairs.y) continue;
            cands.push({ x, y });
          }
        }
        let n = 0;
        for (let i = 0; i < 20 && n < (s.n ?? 2) && cands.length; i++) {
          const c = cands.splice(Math.floor(Math.random() * cands.length), 1)[0];
          if (this.hazards().some((h) => h.x === c.x && h.y === c.y)) continue;
          this.hazards().push({ kind: 'fakeStairs', x: c.x, y: c.y, turns: 999, owner: e.id, color: th.main, label: '階段？' });
          if (map.explored) map.explored[c.y * map.w + c.x] = 1;
          n += 1;
        }
        this.fx({ type: 'wash', color: '#ffb3c8', alpha: 0.35, mode: 'full', life: 1.0, inSec: 0.2 });
        this.w10Callout(`化かされた……！ 地図が消えて、階段が ${n + 1} つに見える`, th.main);
        this.w10Log(`${e.name}に化かされた（地図が消え、にせの階段が ${n} つ）`);
        return true;
      }
      case 'quiz': return this.w10StartQuiz(e, s);
      case 'confess': {
        const adv = this.w10AdvancePerm(e, 'onset');
        run.sins = (run.sins ?? 0) + 1;
        this.w10Callout(adv ? `告解：体に刻まれた癖が、また深くなる（${adv} つ）` : '告解：罪が、ひとつ増えた', th.main);
        return true;
      }
      case 'kneel': {
        const sins = run.sins ?? 0;
        run.sins = 0;
        this.handleEvents(this.conditions.addStatus('pinned', 1), e, null);
        this.w10Callout(`ひざまずかされた……罪 ${sins} は消えた。代わりに、たっぷり吸われる`, th.main);
        this.w10Log(`${e.name}の前で懺悔した（罪 ${sins} が消えた）`);
        this.gimmickDrain(e, W.kneel.mpRate * (1 + sins * W.sins.per), 'hip', '懺悔');
        return true;
      }
      case 'tab':
        e.tabOpen = true;
        this.w10Callout('ツケが始まった……（見られている間、たまっていく）', th.main);
        this.w10Log(`${e.name}が、ツケをつけ始めた`);
        return true;
      case 'drowsy':
        this.w10AddDrowsy(s.amount ?? 30, e);
        return true;
      case 'command': {
        e.commanding = turn + s.turns;
        let n = 0;
        for (const u of this.exp.units) {
          if (u === e || u.kind !== 'enemy' || u.hp <= 0 || u.decoyOf != null) continue;
          u.lured = true;
          u.rushUntil = turn + s.turns;
          u.rushMul = s.mul ?? 1.2;
          n += 1;
        }
        this.hazards().push({ kind: 'mark', x: hero.tx, y: hero.ty, turns: s.turns, owner: e.id, color: th.main, label: '指揮' });
        this.w10Callout(`「皆さん、おもてなしを」……階じゅうの ${n} 人が集まってくる`, th.main);
        this.w10Log(`${e.name}の指揮で、${n} 人が集まってくる`);
        return true;
      }
      case 'serve': {
        let n = 0;
        for (const u of this.exp.units) {
          if (u.kind !== 'enemy' || u.hp <= 0 || u.decoyOf != null || chebyshev(u.tx, u.ty, e.tx, e.ty) > s.range) continue;
          const heal = Math.round(u.maxHp * s.heal);
          u.hp = Math.min(u.maxHp, u.hp + heal);
          u.shield = { mul: s.mul, until: turn + s.turns };
          this.fx({ type: 'damage', delay: 0.08 * n, x: this.body(u).x, y: this.head(u).y, text: `+${heal}`, style: 'heal' });
          n += 1;
        }
        if (n) this.w10Log(`${e.name}の配膳：${n} 人が回復して、守りを固めた`);
        return n > 0;
      }
      default:
        return false;
    }
  },

  // ---------- 抜き打ちテスト ----------
  w10StartQuiz(e, s) {
    const hero = this.exp.hero;
    const cells = this.freeTilesAround(hero.tx, hero.ty, 1, 1).filter((c) => !this.hazards().some((h) => h.x === c.x && h.y === c.y));
    if (cells.length < 3) return false;
    cells.sort(() => Math.random() - 0.5);
    const floor = this.save.currentRun.floor ?? 1;
    const hs = this.hs;
    const half = hs.mp > hs.maxMp / 2;
    const Q = [
      { q: 'いまは、何階？', right: `${floor}階`, wrong: [`${floor + 1}階`, `${Math.max(1, floor - 1) === floor ? floor + 2 : floor - 1}階`] },
      { q: '先生のチャームポイントは？', right: 'お尻', wrong: ['胸', '口'] },
      { q: 'いまの MP は、半分より……？', right: half ? '多い' : '少ない', wrong: [half ? '少ない' : '多い', 'ちょうど'] }
    ];
    const pick = Q[Math.floor(Math.random() * Q.length)];
    const answers = [{ label: pick.right, correct: true }, ...pick.wrong.map((label) => ({ label, correct: false }))].sort(() => Math.random() - 0.5);
    const th = this.theme(e);
    const tiles = answers.map((a, i) => ({ ...a, x: cells[i].x, y: cells[i].y }));
    for (const t of tiles) this.hazards().push({ kind: 'quiz', x: t.x, y: t.y, turns: 999, owner: e.id, color: th.main, label: t.label, correct: t.correct });
    this.w10Quiz = { owner: e.id, until: this.exp.turnCount + (s.turns ?? 2), q: pick.q };
    this.w10Callout(`抜き打ちテスト！「${pick.q}」答えのマスに立ちなさい（${s.turns ?? 2} ターン）`, th.main, 96);
    this.w10Log(`${e.name}の抜き打ちテスト：「${pick.q}」`);
    return true;
  },

  w10EndQuiz(correct) {
    const qz = this.w10Quiz;
    if (!qz) return;
    this.w10Quiz = null;
    this.exp.hazards = this.hazards().filter((h) => h.kind !== 'quiz');
    const owner = this.w10Alive(qz.owner);
    const W = this.B.wave10.quiz;
    if (correct) {
      if (owner) {
        owner.stunTurns = Math.max(owner.stunTurns ?? 0, W.rightStun);
        this.speak(owner, 'あら……正解。よくできました');
      }
      this.w10Callout(`正解！ 先生が ${W.rightStun} ターンひるんだ`, '#9fe3ff');
      this.w10Log('抜き打ちテストに正解した');
      return;
    }
    if (!owner) return;
    const strict = this.awakenOf?.(owner, 'tutorDetention');   // 目覚めた力：居残り補習
    this.placeBarrier(owner, { kind: 'barrier', shape: 'cage', r: 1, turns: W.cageTurns + (strict ? this.B.awaken.tutorCage : 0), hp: 2, label: '補習', untilOwnerDies: true });
    this.speak(owner, 'はい、不正解。……補習ね♡');
    this.w10Log('抜き打ちテストに間違えて、補習に閉じこめられた');
    this.gimmickDrain(owner, W.wrongMpRate * (strict ? this.B.awaken.tutorWrongMul : 1), 'hip', '補習');
    this.eventAdvance?.('tutorDetention');   // イベント「補習」
  },

  // ---------- 主人公が動く ----------
  /** exploration.doMove から（歩く前）：'wait'（ターンを使って動けない）・'block'（動けない・ターンは使わない）・{ dx, dy }（流された） */
  w10MoveCheck(dx, dy) {
    const hero = this.exp.hero;
    const W = this.B.wave10;
    const turn = this.exp.turnCount;
    if (this.pointSeal?.kind === 'move' && this.pointSeal.until > turn) {
      this.w10Callout('ツボを突かれて、足が動かない（点穴：移動）', '#ff6f8f');
      return 'block';
    }
    if (this.conditions.has('shadowSewn')) {
      this.w10Callout('影が縫いとめられて、歩けない（攻撃はできる）', '#ff9f6b');
      return 'block';
    }
    if (this.leash) {
      const owner = this.w10Alive(this.leash.owner);
      if (!owner || this.leash.until <= turn) this.leash = null;
      else if (chebyshev(hero.tx + dx, hero.ty + dy, owner.tx, owner.ty) > this.leash.r) {
        this.w10Callout('くいっ♡ ……リードで引き戻された', this.theme(owner).main);
        this.emit('anim', { unit: hero, tag: 'hit' });
        this.gimmickDrain(owner, W.leash.mpRate, 'mouth', 'おさんぽリード');
        return 'wait';
      }
    }
    const n = this.w10Run().hipLoad ?? 0;
    if (n > 0 && Math.random() < W.hip.stuckPer * n) {
      this.w10Callout(`お尻の重みが、まだ腰に……（尻の重み ×${n}）`, '#a35cff');
      this.emit('anim', { unit: hero, tag: 'hit' });
      return 'wait';
    }
    if (this.conditions.has('fairyDust') && Math.random() < 0.5) {
      const opts = dx && dy ? [[dx, 0], [0, dy]] : [[-dy, dx], [dy, -dx]];
      const ok = opts.filter(([a, b]) => canStep(this.exp.walk, hero.tx, hero.ty, a, b) && !this.exp.unitAt(hero.tx + a, hero.ty + b) && !this.barrierAt(hero.tx + a, hero.ty + b));
      if (ok.length) {
        const [a, b] = ok[Math.floor(Math.random() * ok.length)];
        this.w10Callout('ふわっ……（妖精の粉で、流された）', '#e6c8ff');
        return { dx: a, dy: b };
      }
    }
    return null;
  },

  /** 歩いたあと：密着している子がついてくる・テストの答え・にせの階段 */
  w10HeroMoved(fromX, fromY) {
    const hero = this.exp.hero;
    for (const u of this.exp.units) {
      if (u.kind !== 'enemy' || u.hp <= 0 || !u.clinging || !this.w10Def(u)?.cling) continue;
      if (chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= 1) continue;
      if (chebyshev(u.tx, u.ty, fromX, fromY) > 2 || this.exp.unitAt(fromX, fromY)) { u.clinging = false; continue; }
      u.moveTo(fromX, fromY);
      u.setDir?.(hero.tx - u.tx, hero.ty - u.ty);
      if (Math.random() < 0.35) this.fx({ type: 'callout', x: this.body(u).x, y: this.head(u).y - 20, text: 'ぴったり♡', color: this.theme(u).main, size: 16 });
      break;
    }
    this.eventsHeroMoved?.();   // イベントの場所（寝室・隠し金庫・狐の社）
    const qz = this.w10Quiz && this.hazards().find((h) => h.kind === 'quiz' && h.x === hero.tx && h.y === hero.ty);
    if (qz) this.w10EndQuiz(qz.correct);
    const fake = this.hazards().find((h) => h.kind === 'fakeStairs' && h.x === hero.tx && h.y === hero.ty);
    if (fake) {
      this.exp.hazards = this.hazards().filter((h) => h !== fake);
      const owner = this.w10Alive(fake.owner);
      if (owner) {
        const spot = this.exp.freeNear(owner.tx, owner.ty);
        if (!(spot.x === owner.tx && spot.y === owner.ty)) {
          hero.moveTo(spot.x, spot.y);
          hero.fromX = hero.tx; hero.fromY = hero.ty;
        }
        this.handleEvents(this.conditions.addStatus('charmed', this.B.wave10.fox.charmTurns), owner, null);
        this.speak(owner, 'おや、おかえり。……その階段は、わらわの前に続いておったのじゃ');
      }
      this.w10Callout('にせの階段……！ 化かされて、巫女さまの前へ', '#ff7a9a');
      this.w10Log('にせの階段に乗って、狐の巫女さまの前へ飛ばされた');
      this.exp.refresh?.();
    }
  },

  /** 攻撃できないか（点穴） */
  w10AttackBlocked() {
    return this.pointSeal?.kind === 'attack' && this.pointSeal.until > this.exp.turnCount ? 'ツボを突かれて、腕が上がらない（点穴：攻撃）' : null;
  },

  w10ItemBlocked() {
    return this.pointSeal?.kind === 'item' && this.pointSeal.until > this.exp.turnCount ? 'ツボを突かれて、指が動かない（点穴：道具）' : null;
  },

  // ---------- 主人公の攻撃 ----------
  /** heroAttack から（触れていないとき）：よける・押しつける・密着で鈍る */
  w10DefendMod(enemy, { weapon, splash = false } = {}) {
    const W = this.B.wave10;
    const def = this.w10Def(enemy);
    const hero = this.exp.hero;
    const out = { mul: 1, dodge: false, press: false, kawarimi: false };
    // 密着されている間、武器（拳以外）は半分しか効かない
    if (weapon !== 'fist' && this.exp.units.some((u) => u.kind === 'enemy' && u.hp > 0 && u.clinging && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= 1)) out.mul *= W.cling.weaponMul;
    if (!def?.wave10 || splash) return out;
    if (def.kawarimi && (enemy.kawarimiLeft ?? 0) > 0) {
      enemy.kawarimiLeft -= 1;
      out.dodge = true;
      out.kawarimi = true;
      return out;
    }
    if (def.evasive && chebyshev(enemy.tx, enemy.ty, hero.tx, hero.ty) <= 1 && Math.random() < W.evasive.dodge) out.dodge = true;
    if (def.thief && this.save.currentRun.hero?.stolenBy === enemy.id && Math.random() < (this.awakenOf?.(enemy, 'fence_whimCat') ? this.B.awaken.catPress : W.steal.pressChance)) out.press = true;
    return out;
  },

  /** heroAttack のあと：罪を数える・拍がずれる・変わり身・押しつけ */
  w10AfterHeroAttack(enemy, { touched = false, dmg = 0, mod = null } = {}) {
    const run = this.save.currentRun;
    if (touched) run.sins = (run.sins ?? 0) + 1;
    const def = this.w10Def(enemy);
    if (!def?.wave10 || !this.exp.units.includes(enemy)) return;
    if (def.beat && dmg > 0 && (enemy.beat ?? 0) > 0) {
      enemy.beat = 0;
      this.fx({ type: 'callout', x: this.body(enemy).x, y: this.head(enemy).y - 30, text: '拍がずれた！', color: '#ffe14f', size: 16 });
    }
    if (mod?.kawarimi) {
      this.later(0.2, () => {
        const b = this.body(enemy);
        this.fx({ type: 'burst', x: b.x, y: b.y - 30, shapes: ['star', 'dot'], colors: ['#c08b5a', '#ffffff'], count: 14, speed: [60, 180], size: [4, 8], life: 0.6 });
        this.fx({ type: 'callout', x: b.x, y: this.head(enemy).y - 30, text: '変わり身の術♡（丸太）', color: this.theme(enemy).main, size: 20 });
        this.blinkBehind?.(enemy);
        this.speak(enemy, 'ざんねん、丸太でした♡ ……うしろだよ');
      });
      this.w10Log(`${enemy.name}の変わり身の術！ 一撃をかわして背後へ回った`);
    }
    if (mod?.press) {
      const th = this.theme(enemy);
      const hb = this.body(this.exp.hero);
      this.emit('anim', { unit: enemy, tag: 'skill_sexyPose' });
      this.emit('se', { id: 'pafuBounce', tx: enemy.tx, ty: enemy.ty });
      this.fx({ type: 'burst', x: hb.x, y: hb.y - 30, shapes: ['heart', 'bubble'], colors: [th.main, '#ffffff'], count: 14, speed: [40, 140], size: [5, 10], life: 0.8, glow: true });
      this.fx({ type: 'callout', x: hb.x, y: this.head(this.exp.hero).y - 60, text: '取り返そうとしたら……むにゅうっ♡（胸を押しつけられた）', color: th.main, size: 20, life: 1.8 });
      this.later(0.3, () => this.speak(enemy, ['とりかえしたい？ ……でも、こっちのほうがいいでしょ♡', 'むにゅっ♡ 手、止まっちゃったね', 'やわらかいでしょ。……武器より、好きでしょ？'][Math.floor(Math.random() * 3)]));
      this.handleEvents(this.conditions.addStatus('flustered', 2), enemy, null);
      const cond = SKILL_DEFS[def.normalSkill]?.cond;
      if (cond) this.handleEvents(this.conditions.gain(cond.id, 1, { floorKey: this.floorKey() }), enemy, null);
      this.gimmickDrain(enemy, this.B.wave10.steal.pressMpRate * (this.awakenOf?.(enemy, 'catAttach') ? this.B.awaken.catPressMp : 1) * (this.awakenOf?.(enemy, 'fence_whimCat') ? this.B.awaken.catFencePressMul : 1), 'bust', 'やわらか押しつけ');   // 目覚めた力：なつき猫の甘え
      this.w10Log(`${enemy.name}に、胸を押しつけられて取り返せなかった`);
    }
  },

  /** 敵が受けるダメージ（onEnemyDamaged から）：体力を分け合う双子 */
  w10Damaged(e, dmg) {
    if (!(dmg > 0) || e?.decoyOf != null) return;
    const def = this.w10Def(e);
    if (!def?.pair?.share) return;
    const sib = this.twinOf(e);
    if (!sib) return;
    sib.hp = Math.max(0, Math.min(sib.hp, e.hp));
    e.hp = sib.hp;
  },

  /** 敵が倒れた（gimmickOnKill から） */
  w10OnKill(enemy) {
    const def = this.w10Def(enemy);
    if (!def?.wave10) return;
    const run = this.save.currentRun;
    if (run.hero?.stolenBy === enemy.id) {
      delete run.hero.stolenBy;
      this.w10Callout('武器を取り返した！', '#9fe3ff');
      this.w10Log('奪われた武器を取り返した');
    }
    if (enemy.wager) {
      const W = this.B.wave10.wager;
      const gold = Math.round((W.goldBase + W.goldPerFloor * (run.floor ?? 1)) * 2);
      enemy.wager = null;
      const b = this.body(enemy);
      this.eco?.gainGold?.(gold, b.x, this.head(enemy).y - 10);
      this.w10Callout(`賭けに勝った！ ${gold}G`, '#ffd36b');
      this.w10Log(`${enemy.name}との賭けに勝った（${gold}G）`);
    }
    if (this.leash?.owner === enemy.id) {
      this.leash = null;
      this.conditions.consume('leashed');
    }
    if (this.w10Quiz?.owner === enemy.id) {
      this.w10Quiz = null;
      this.exp.hazards = this.hazards().filter((h) => h.kind !== 'quiz');
    }
    if (this.pointSeal?.owner === enemy.id) {
      this.pointSeal = null;
      this.conditions.consume('pointSealed');
    }
    this.exp.hazards = this.hazards().filter((h) => !(h.kind === 'fakeStairs' && h.owner === enemy.id));
    const sib = this.twinOf(enemy);
    // 手錠の鎖は、二人で持っている：どちらが倒れても消える
    if (def.pair) this.exp.barriers = this.barriers().filter((b) => !(b.chain && (b.owner === enemy.id || b.owner === sib?.id)));
    if (sib && def.pair) {
      if (def.pair.share && sib.hp > 0) {
        // 体力は 1 本：片方が倒れたら、もう片方も
        sib.twinId = null;
        sib.hp = 0;
        this.later(0.3, () => { if (this.exp.units.includes(sib)) this.killEnemy(sib, 0.1); });
      } else if (def.pair.alternate) {
        if (enemy.speciesId === 'tasteKii') {
          sib.tasteFrenzy = true;
          this.later(0.5, () => this.speak(sib, '……きい。……かわりに、いっぱい、しるしつける'));
        } else this.later(0.5, () => this.speak(sib, 'お姉ちゃん！？ ……いいもん、印なしでも、食べちゃうから'));
      } else {
        sib.ribbonBuff = { mul: 1.3, until: this.exp.turnCount + 6, from: enemy.id };
        this.later(0.5, () => this.speak(sib, `${enemy.twinName ?? ''}を……！ ……許さないから`));
      }
    }
  },

  // ---------- 技の威力 ----------
  w10PowerMul(e, def, flags = {}) {
    const W = this.B.wave10;
    const run = this.save.currentRun;
    const hs = this.w10Run();
    const turn = this.exp.turnCount;
    let mul = 1;
    const hip = hs.hipLoad ?? 0;
    if (hip > 0) mul *= 1 + W.hip.drainPer * hip;   // お尻が重いほど、吸われやすい
    if ((e.rushUntil ?? -1) > turn) mul *= e.rushMul ?? 1;
    if ((e.buzzUntil ?? -1) > turn) mul *= W.stream.buzzMul;
    if (e.unmasked) mul *= W.beat.unmaskMul;
    if (def?.sinScale) mul *= Math.min(W.sins.cap, 1 + W.sins.per * (run.sins ?? 0));
    if (def?.tasteFeast) {
      const n = hs.taste ?? 0;
      if (n > 0) {
        const per = W.taste.perMark + (this.awakenOf?.(e, 'tasteTwins') ? this.B.awaken.tastePerMarkAdd : 0);   // 目覚めた力：おかわり自由
        mul *= 1 + per * n;
        hs.taste = 0;
        flags.tasteFeast = n;
        this.w10Callout(`味見の印 ${n} つ、ぜーんぶおかわり♡（×${(1 + per * n).toFixed(2)}）`, this.theme(e).main, 96, 0.2);
      }
    }
    return mul;
  },

  /** 技が当たったあと（applySkillEffects から） */
  w10AfterHit(pl) {
    const { e, def, flags = {} } = pl;
    if (!def || !e) return;
    const guarded = flags.resisted && def.resist === 'guard';
    const run = this.save.currentRun;
    if (flags.accepted) run.sins = (run.sins ?? 0) + 1;   // 誘いに乗った
    if (guarded) return;
    if (def.hipLoad && this.w10Def(e)?.heavyHip) this.w10AddHip(def.hipLoad, e);
    if (def.tasteMark) this.w10AddTaste(def.tasteMark + (e.tasteFrenzy ? this.B.wave10.taste.frenzyAdd : 0), e);
    if (def.drowsy) this.w10AddDrowsy(def.drowsy, e);
    if (def.tabCollect) this.w10CollectTab(e);
    if (def.advancePerm) this.w10AdvancePerm(e, 'stage');
    if (this.w10Def(e)?.stream) this.w10AddLikes(e, this.B.wave10.stream.perDrain);
    if (this.w10Def(e)?.cling && chebyshev(e.tx, e.ty, this.exp.hero.tx, this.exp.hero.ty) <= 1) e.clinging = true;
  },

  // ---------- たまるもの ----------
  w10AddHip(n, e) {
    const W = this.B.wave10.hip;
    const hs = this.w10Run();
    const before = hs.hipLoad ?? 0;
    hs.hipLoad = Math.min(W.max, before + n);
    hs.hipQuiet = 0;
    if (hs.hipLoad > before) {
      this.w10Callout(`ずっしり……尻の重み ×${hs.hipLoad}（吸われやすく、足が動かないことがある）`, '#a35cff', 110, 0.5);
      if (hs.hipLoad >= W.max && before < W.max) this.w10Log('お尻の重みが、いっぱいまで溜まった');
    }
  },

  w10AddTaste(n, e) {
    const W = this.B.wave10.taste;
    const hs = this.w10Run();
    const max = W.max + (this.awakenOf?.(e, 'tasteTwins') ? this.B.awaken.tasteMaxAdd : 0);   // 目覚めた力：おかわり自由
    hs.taste = Math.min(max, (hs.taste ?? 0) + n);
    if (hs.taste >= W.max) this.eventsTasteFull?.();   // イベント「食べ比べ」
    this.w10Callout(`味見の印 ×${hs.taste}`, this.theme(e).main, 110, 0.5);
  },

  w10AddDrowsy(n, e) {
    const W = this.B.wave10.drowsy;
    const hs = this.w10Run();
    hs.drowsy = Math.min(W.max, (hs.drowsy ?? 0) + n);
    if (hs.drowsy >= W.max) {
      hs.drowsy = 0;
      this.handleEvents(this.conditions.addStatus('asleep', W.sleepTurns), e, null);
      this.fx({ type: 'wash', color: '#2a2040', alpha: 0.45, mode: 'full', life: 1.4, inSec: 0.3 });
      this.w10Callout('まぶたが……落ちた。（眠ってしまった）', '#c9c9e8', 96, 0.3);
      this.w10Log('眠気がいっぱいになって、眠ってしまった');
    } else this.w10Callout(`眠気 ${Math.round(hs.drowsy)}%`, '#c9c9e8', 110, 0.4);
  },

  w10AddLikes(e, n) {
    const W = this.B.wave10.stream;
    e.likes = (e.likes ?? 0) + n;
    if (e.likes < W.buzzAt) return;
    e.likes = 0;
    const turn = this.exp.turnCount;
    let k = 0;
    for (const u of this.exp.units) {
      if (u.kind !== 'enemy' || u.hp <= 0 || u.decoyOf != null) continue;
      u.lured = true;
      u.buzzUntil = turn + W.buzzTurns;
      k += 1;
    }
    this.fx({ type: 'wash', color: '#ff7ac8', alpha: 0.3, mode: 'full', life: 1.2, inSec: 0.1 });
    this.w10Callout(`バズった！ ♥ 階じゅうの ${k} 人が、見に集まってくる（技 ×${W.buzzMul}）`, this.theme(e).main, 96);
    this.speak(e, 'バズったー♡ みんな、ゲストくんのとこ集合～！');
    this.w10Log(`${e.name}の配信がバズった（${k} 人が集まってくる）`);
  },

  /** ツケの取り立て：お金から。足りない分は、お尻の重み */
  w10CollectTab(e) {
    const hs = this.w10Run();
    const run = this.save.currentRun;
    const tab = Math.round(hs.tab ?? 0);
    if (tab <= 0) return;
    const paid = Math.min(tab, Math.floor(run.gold ?? 0));
    run.gold = (run.gold ?? 0) - paid;
    hs.tab = 0;
    const short = tab - paid;
    this.w10Callout(`ツケのお会計：${paid}G${short > 0 ? `（足りない ${short}G 分は、お尻で）` : ''}`, this.theme(e).main, 96, 0.3);
    this.w10Log(`${e.name}にツケを取り立てられた（${paid}G）`);
    if (short > 0) this.w10AddHip(Math.max(1, Math.ceil(short / 40)), e);
  },

  /** 告解：いまある永続デバフ（段階 1 以上）を進める。mode='onset' は発症 1 回分、'stage' は段階を 1 つ */
  w10AdvancePerm(e, mode) {
    const c = this.B.conditioning;
    const ids = Object.keys(CONDITIONS).filter((id) => this.conditions.stage(id) > 0 && this.conditions.stage(id) < c.maxStage);
    if (!ids.length) return 0;
    if (mode === 'stage') {
      const id = ids.sort((a, b) => this.conditions.stage(b) - this.conditions.stage(a))[0];
      const st = this.conditions.perm(id);
      st.stage += 1;
      st.onsetKeys = [];
      st.recovery = 0;
      this.handleEvents([{ kind: 'condPermanent', id, stage: st.stage }], e, null);
      return 1;
    }
    let n = 0;
    for (const id of ids) {
      const evs = this.conditions.markOnset(id, `confess:${this.exp.turnCount}:${Math.random()}`);
      this.handleEvents(evs, e, null);
      n += 1;
    }
    this.w10Log(`${e.name}の告解：体に刻まれた癖が ${n} つ、深まった`);
    return n;
  },

  // ---------- 敵の番 ----------
  /** exploration.actEnemy から（拘束中でない番）。true なら、その番は終わり */
  w10Act(e) {
    const def = this.w10Def(e);
    if (!def?.wave10 && !((e.rushUntil ?? -1) > this.exp.turnCount)) return false;
    const hero = this.exp.hero;
    const turn = this.exp.turnCount;
    const d = chebyshev(e.tx, e.ty, hero.tx, hero.ty);
    // 味見の双子：交互にしか動かない
    if (def?.pair?.alternate && e.decoyOf == null) {
      const sib = this.twinOf(e);
      if (sib) {
        const key = [e.id, sib.id].sort().join('|');
        const alt = this.w10State().alt;
        alt[key] ??= { next: e.id, turn: -1 };
        const st = alt[key];
        if (st.turn !== turn) {
          if (st.next !== e.id) { e.setDir?.(hero.tx - e.tx, hero.ty - e.ty); return true; }
          st.next = sib.id;
          st.turn = turn;
        } else if (st.next === e.id) { e.setDir?.(hero.tx - e.tx, hero.ty - e.ty); return true; }
      }
    }
    // メイド長：指揮している間は、動かない
    if ((e.commanding ?? -1) > turn) { e.setDir?.(hero.tx - e.tx, hero.ty - e.ty); return true; }
    // 気まぐれ猫：武器を持っている間は逃げる（追い詰められると、押しつけてくる）
    if (def?.thief && this.save.currentRun.hero?.stolenBy === e.id) {
      if (this.whimRests?.(e)) return true;   // 武器をくわえたまま、ひと休み（2 ターンに 1 回しか動かない）
      if (d <= 1 && Math.random() < 0.5) return false;
      if (d <= this.B.wave10.steal.fleeRange) {
        this.exp.fleeStep(e, [hero]);
        return true;
      }
      return true;
    }
    // 急かされている（残業・指揮・バズり）・お尻の子はしつこい：離れていても、1 歩よけいに詰める
    if (d === 2 && (((e.rushUntil ?? -1) > turn) || def?.heavyHip)) this.exp.stepToward(e);
    else if (d > 2 && (e.rushUntil ?? -1) > turn) this.exp.stepToward(e);
    return false;
  },

  /** 主人公のターンの終わり（gimmickTurn の最後） */
  w10Turn() {
    const W = this.B.wave10;
    const hero = this.exp.hero;
    const hs = this.w10Run();
    const busy = this.w10Busy();
    const turn = this.exp.turnCount;
    const enemies = this.exp.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && u.decoyOf == null);
    const near = (u, r) => chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= r;
    // お尻の重み：お尻の子が近くにいる間は抜けない
    if ((hs.hipLoad ?? 0) > 0) {
      if (enemies.some((u) => this.w10Def(u)?.heavyHip && near(u, W.hip.nearRange))) hs.hipQuiet = 0;
      else {
        hs.hipQuiet = (hs.hipQuiet ?? 0) + 1;
        if (hs.hipQuiet >= W.hip.decayTurns) {
          hs.hipQuiet = 0;
          hs.hipLoad -= 1;
          if (hs.hipLoad <= 0) this.w10Log('お尻の重みが、やっと抜けた', true);
        }
      }
    }
    if (this.leash && (this.leash.until <= turn || !this.w10Alive(this.leash.owner))) this.leash = null;
    if (this.pointSeal && (this.pointSeal.until <= turn || !this.w10Alive(this.pointSeal.owner))) this.pointSeal = null;
    if (this.w10Quiz && (this.w10Quiz.until <= turn || !this.w10Alive(this.w10Quiz.owner))) {
      if (this.w10Alive(this.w10Quiz.owner) && !busy) this.w10EndQuiz(false);
      else { this.w10Quiz = null; this.exp.hazards = this.hazards().filter((h) => h.kind !== 'quiz'); }
    }
    for (const e of enemies) {
      const def = this.w10Def(e);
      if (!def?.wave10) continue;
      const seen = this.exp.map.isVisible?.(e.tx, e.ty);
      // 写し身：離れていると回復（体力は 1 本）
      if (def.pair?.share) {
        const sib = this.twinOf(e);
        if (sib && e.id < sib.id && chebyshev(e.tx, e.ty, sib.tx, sib.ty) >= W.share.apart && e.hp < e.maxHp) {
          const hp = Math.min(e.maxHp, e.hp + Math.round(e.maxHp * W.share.regenRate));
          e.hp = hp; sib.hp = hp;
          if (seen) this.fx({ type: 'damage', x: this.body(e).x, y: this.head(e).y, text: `+${Math.round(e.maxHp * W.share.regenRate)}`, style: 'heal' });
        }
      }
      // 密着：となりにいると、くっつく。離されたら離れる
      if (def.cling) e.clinging = near(e, 1) ? (e.clinging || Math.random() < 0.6) : false;
      if (busy) continue;
      // 生配信：見られている間、いいねが増える
      if (def.stream && seen && near(e, W.stream.range)) this.w10AddLikes(e, W.stream.perTurn + (this.actedThisTurn ? W.stream.perAttack : 0));
      // ビート：4 拍目でドロップ
      if (def.beat && near(e, W.beat.range)) {
        if (!e.unmasked && e.hp < e.maxHp * W.beat.unmaskAt) {
          e.unmasked = true;
          this.speak(e, '……マスク、外すね');
          this.w10Log(`${e.name}がマスクを外した（技が強くなる）`);
        }
        e.beat = (e.beat ?? 0) + 1;
        if (e.beat >= 4) {
          e.beat = 0;
          const crew = enemies.filter((u) => near(u, W.beat.dropRange));
          this.fx({ type: 'wash', color: '#ffe14f', alpha: 0.25, mode: 'full', life: 0.6, inSec: 0.05 });
          this.w10Callout(`ドロップ♪ ……まわりの ${crew.length} 人が、いっせいに`, '#ffe14f', 96);
          this.emit('se', { id: 'muchiPress', tx: hero.tx, ty: hero.ty });
          if (crew.length) this.gimmickDrain(e, W.beat.dropMpRate * crew.length, 'bust', 'ドロップ');
        } else if (seen) this.fx({ type: 'callout', x: this.body(e).x, y: this.head(e).y - 24, text: `♪${e.beat}`, color: '#ffe14f', size: 15 });
      }
      // 見とれ：近くで、彼女の方を向いたまま
      if (def.gazeTrap && seen && near(e, W.gazeTrap.range)) {
        const fx = Math.sign(e.tx - hero.tx);
        const fy = Math.sign(e.ty - hero.ty);
        const facing = (hero.dir?.dx ?? 0) * fx + (hero.dir?.dy ?? 0) * fy > 0;
        if (facing) {
          this.w10Callout('目が離せない……（背を向ければ防げる）', this.theme(e).main);
          if (Math.random() < W.gazeTrap.lockChance) this.handleEvents(this.conditions.addStatus('gazeLocked', 2), e, null);
          this.gimmickDrain(e, W.gazeTrap.mpRate, 'hip', '見とれ');
        }
      }
      // ツケ：見られている間
      if (def.tab && e.tabOpen && seen && near(e, W.tab.range)) hs.tab = (hs.tab ?? 0) + W.tab.perTurn;
      // 眠気：近くにいると
      if (def.drowsyAura) {
        const deep = this.awakenOf?.(e, 'napRoom');   // 目覚めた力：深い眠りへの誘い
        if (near(e, W.drowsy.auraRange + (deep ? this.B.awaken.napRange : 0))) this.w10AddDrowsy(W.drowsy.aura * (deep ? this.B.awaken.napAura : 1), e);
      }
      // 賭けの期限
      if (e.wager && e.wager.until <= turn) {
        e.wager = null;
        this.speak(e, '時間切れ。……お客様の負けですわ');
        this.w10Callout('賭けに負けた……倍の MP と、お尻の重み', this.theme(e).main, 96);
        this.w10Log(`${e.name}との賭けに負けた`);
        this.w10AddHip(W.wager.loseHip, e);
        this.gimmickDrain(e, W.wager.loseMpRate * (this.awakenOf?.(e, 'casinoBet') ? this.B.awaken.casinoLoseMul : 1), 'hip', '賭けの負け');   // 目覚めた力：仕組まれた賭け
        this.eventAdvance?.('casinoBet');   // イベント「裏カジノ」
      }
    }
  },

  /** 果てた（combatClimax から）：罪がひとつ */
  w10OnClimax() {
    const run = this.save.currentRun;
    run.sins = (run.sins ?? 0) + 1;
  }
};
