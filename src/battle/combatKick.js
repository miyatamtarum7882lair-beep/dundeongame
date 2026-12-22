// File: src/battle/combatKick.js
// Combat のメソッド群：金的（2026-12-15。数値は balance の kick・言葉は data/kickLines.js）。
//   足技の子（data/kickLines.js の KICKERS）が、となりにいると、ときどき襲うかわりに「金的の構え」をとる（予告）。
//     ・構えた番：主人公の足もとに「金的」の印。その子は、逃げるなら今だよ、と言う（主人公の、こわい／待ってしまう気持ちを代弁）
//     ・その子の次の番：まだとなりにいれば、蹴り上げる。離れていれば、空振り
//   蹴られると、濃さの管にぶら下がったレベルの宝石と勇者のウェブが揺れて、中身がこぼれる：
//     ・経験値が levels つぶん、まわりの床にこぼれる（踏みこぼしと同じ雫。踏めば拾い戻せる。女の子に拾われると、その子が育つ）
//     ・勇者のウェブのノードが nodes 個、床にこぼれる（拾われると戻らない）
//   印を見て、それでも同じマスにとどまったら、自分から蹴られにいった（堕ち度。fallSting）
//   見た目は、左下のレベルの宝石とウェブを、下から足で蹴り上げる（ui/kickFx.js）。画面は揺らさない
//   2026-12-16：4 種類（balance の kick.types・data/kickLines.js の KICK_TYPES）。子の型（KICK_STYLES）から、構えるときに選ぶ：
//     up 蹴り上げ／knee 膝ぐりぐり（濃さがたくさん上がる）／toe つま先ちょんちょん（3 回つつく）／heel かかとでぎゅむっ（上から押しつぶす。ウェブがよくこぼれる）
//   どれも、こぼすだけでなく、経験値の濃さも上がる（density）
//   2026-12-18 強化：当たったあと、蹴られた所がじんじんする（run.kickAche。ache.steps 歩のあいだ、歩くたびに濃さ +ache.density。膝は ×kneeMul 歩）
import { chebyshev } from '../dungeon/gridMath.js';
import { KICKERS, KICK_WINDUP_LINES, KICK_HIT_LINES, KICK_WHIFF_LINES, KICK_TYPES, KICK_STYLES, KICK_TYPE_LINES } from '../data/kickLines.js';
import { OTAMA_HIT_LINES } from '../data/otamaLines.js';
import { heroSpillLocked } from './heroUps.js';
import { pick } from '../core/util.js';
import { webArts } from './skillTree.js';
import { learnedStyle } from '../data/girlWebRim.js';

const K = (c) => c.B.kick ?? {};
/** その種類の数値（balance の kick.types。無ければ、いままでの 1 種類） */
const typeCfg = (c, type) => ({ levels: K(c).levels ?? 3, nodes: K(c).nodes ?? 1, density: 0, hits: 1, ...(K(c).types?.[type] ?? {}) });

export const kickMethods = {
  /** その子が、金的をする子か */
  kicker(e) {
    return Boolean(e && e.kind === 'enemy' && (KICKERS[e.speciesId] || webArts(this.p, e.speciesId, this.B).learned.has('kick')));   // 2026-12-20：スキルウェブの縁で、習った子も
  },

  /** その子の金的の型（もとからの子は data/kickLines.js。習った子は、その子に合った型） */
  kickStyleOf(e) {
    return KICKERS[e.speciesId] ?? learnedStyle(e.speciesId, 'kick');
  },

  /** スキルウェブの「金的」の強さ（効き目 power・出やすさ speed） */
  kickArt(e) {
    return webArts(this.p, e.speciesId, this.B).kick;
  },

  /** 構えている子（予告が出ている） */
  kickReadyUnits() {
    return (this.exp?.units ?? []).filter((u) => u.kickReady != null && u.hp > 0);
  },

  /** 金的が使えない場面 */
  kickBlocked() {
    return Boolean(this.bound || this.solo || this.defeated || this.choice || this.encore || this.climax?.isClimax?.() || this.exp?.arena);
  },

  // ================= 敵の番（exploration.actEnemy から）。構えた・蹴った・空振りしたら true =================
  kickAct(e, boundPhase = false) {
    if (boundPhase || !this.kicker(e) || e.hp <= 0) return false;
    const turn = this.exp?.turnCount ?? 0;
    if (e.kickReady != null) {
      // 構えたあとの番：蹴る（場面が変わっていたら、やめる）
      if (this.kickBlocked() || turn - e.kickReady > (K(this).staleTurns ?? 2)) { this.kickCancel(e); return false; }
      return this.kickResolve(e);
    }
    if (this.kickBlocked()) return false;
    if (e.greeter && !e.greeterFree) return false;
    if (e.intent?.skillId) return false;   // 予告した技は、そのまま使う
    const C = K(this);
    if ((e.kickAt ?? -Infinity) + (this.girlHook?.('kickCooldown', e) ?? C.cooldown ?? 8) > turn) return false;   // 水泳部は、間隔が短い（2026-12-19）
    const hero = this.exp.hero;
    if (chebyshev(e.tx, e.ty, hero.tx, hero.ty) > 1) return false;
    if (this.kickReadyUnits().length) return false;   // 構えるのは、ひとりずつ
    if (Math.random() >= (C.chance ?? 0.2) * this.kickArt(e).speed) return false;
    this.kickWindup(e);
    return true;
  },

  /** 構え：主人公の足もとに印。次のその子の番に蹴る。forceType：技の回想で、種類を決めて出す（2026-12-18） */
  kickWindup(e, forceType = null) {
    const hero = this.exp.hero;
    const turn = this.exp?.turnCount ?? 0;
    const color = this.theme(e)?.main ?? '#ff6fb5';
    const style = this.kickStyleOf(e);
    const type = KICK_TYPES[forceType] ? forceType : pick(KICK_STYLES[style] ?? ['up']);
    e.kickType = type;
    e.kickReady = turn;
    e.kickAt = turn;
    e.kickFrom = { x: hero.tx, y: hero.ty };
    e.setDir?.(Math.sign(hero.tx - e.tx), Math.sign(hero.ty - e.ty));
    this.warnTile({ x: hero.tx, y: hero.ty, color, label: KICK_TYPES[type]?.name ?? '金的', owner: `kick${e.id}`, turns: 1 });
    this.fx({ type: 'callout', x: this.body(e).x, y: this.head(e).y - 70, text: KICK_TYPES[type]?.windup ?? '金的の構え……♡', color, size: 21, life: 1.6, wobble: 0.04 });
    this.speak?.(e, pick(KICK_WINDUP_LINES[this.kickStyleOf(e)] ?? KICK_WINDUP_LINES.imp));
    this.emit('se', { id: 'kickWindup', gain: 0.9 });
    this.emit('log', 'girlNote', { text: `${e.name}が、構えた……（次の番に、金的「${KICK_TYPES[type]?.name ?? '蹴り上げ'}」。となりから離れれば、よけられる）` });
    this.emit('kickWindup', { color, name: e.name, by: e.id, type });
  },

  kickCancel(e) {
    if (e.kickReady == null) return;
    e.kickReady = null;
    e.kickFrom = null;
    e.kickTypeNow = e.kickType;
    this.clearWarnTiles?.(`kick${e.id}`);
    this.emit('kickCancel', { by: e.id });
  },

  /** 構えたあとの番 */
  kickResolve(e) {
    const hero = this.exp.hero;
    const from = e.kickFrom;
    this.kickCancel(e);
    if (chebyshev(e.tx, e.ty, hero.tx, hero.ty) > 1) {
      this.fx({ type: 'callout', x: this.body(e).x, y: this.head(e).y - 70, text: 'すかっ……', color: '#cfc4dc', size: 18, life: 1.2 });
      this.speak?.(e, pick(KICK_WHIFF_LINES));
      this.emit('se', { id: 'missWhoosh', gain: 0.8 });
      this.emit('log', 'girlNote', { text: `${e.name}の金的を、よけた` });
      this.emit('kickWhiff', { by: e.id, type: e.kickTypeNow ?? 'up' });
      return true;
    }
    this.kickHit(e, Boolean(from && from.x === hero.tx && from.y === hero.ty));
    return true;
  },

  /**
   * 金的が当たる：レベル（経験値）とウェブのノードが床にこぼれ、濃さも上がる。stayed：印を見て、同じマスにとどまった
   *   type：up・knee・toe・heel（2026-12-16）。toe は hits 回つつく（拍ごとにこぼれる）
   */
  kickHit(e, stayed = false, type = e.kickTypeNow ?? e.kickType ?? 'up') {
    const C = K(this);
    const T = typeCfg(this, type);
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const color = this.theme(e)?.main ?? '#ff6fb5';
    const info = KICK_TYPES[type] ?? KICK_TYPES.up;
    e.setDir?.(Math.sign(hero.tx - e.tx), Math.sign(hero.ty - e.ty));
    this.emit('anim', { unit: e, tag: 'attack' });
    this.emit('kick', { color, name: e.name, by: e.id, swell: this.otamaSwell?.() ?? 1, type });   // 左下の宝石とウェブを（ui/kickFx.js）
    this.emit('se', { id: 'kickUp', gain: type === 'toe' ? 0.55 : 1.0 });
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 80, text: info.hit, color, size: 26, life: 1.4, wobble: 0.1 });
    this.fx({ type: 'burst', x: hb.x, y: hb.y - 6, shapes: ['heart', 'star', 'dot'], colors: [color, '#ffffff', '#ffd6ec'], count: 14, speed: [60, 150], size: [3, 8], life: 0.8, gravity: 120 });
    const swollen = this.otamaKickBonus?.() ?? { levels: 0, nodes: 0 };   // おたま肥大魔法でふくらんでいると、よけいにこぼれる（combatOtama.js）
    const loose = this.girlHook?.('kickBonus', e, type) ?? null;   // 水泳部の「ほぐし蹴り」（2026-12-19）：ほぐれのハートがはじけて、そのぶん多くこぼれる { levels, nodes, ache }
    const big = swollen.levels > 0;
    const style = this.kickStyleOf(e);
    const lines = big ? OTAMA_HIT_LINES : Math.random() < 0.5 && KICK_TYPE_LINES[type] ? KICK_TYPE_LINES[type] : KICK_HIT_LINES[style] ?? KICK_HIT_LINES.imp;
    this.speak?.(e, pick(lines));
    const hits = Math.max(1, T.hits ?? 1);
    const gap = 0.32;   // つま先：ちょん、ちょん、ちょんっ（ui/kickFx.js の拍と同じ）
    const result = { made: 0, nodes: 0 };
    const lockNodes = heroSpillLocked(this.save) || this.afterglowShield?.();
    const one = (i) => {
      const last = i === hits - 1;
      // 経験値が、まわりにこぼれる（ふくらんでいるぶんは、最後に）
      const artLv = (T.levels ?? 3) * this.kickArt(e).power;   // スキルウェブ：効き目のぶん、多くこぼれる（端数は、確率）
      const levels = Math.floor(artLv) + (Math.random() < artLv - Math.floor(artLv) ? 1 : 0) + (last ? swollen.levels + (loose?.levels ?? 0) : 0);
      const made = this.spillFrom(e, levels, {
        label: `${info.name}……こぼれちゃった`, noCallout: !last,
        log: `金的「${info.name}」：${e.name}に、経験値が まわりにこぼれた（踏めば拾い戻せる。女の子に拾われると、その子が育つ）`
      });
      result.made += made ?? 0;
      // ウェブのノードも、こぼれる（こぼれぬ器・余韻の守りがあれば、こぼれない）
      const nn = (T.nodes ?? 0) + (last ? (T.lastNodes ?? 0) + swollen.nodes + (loose?.nodes ?? 0) : 0);
      if (!lockNodes) {
        for (let k = 0; k < nn; k++) {
          const t = this.spillTiles(1)[0];
          if (!t) break;
          if (this.spillPiece(e, t, { nodeOnly: true, force: true })) result.nodes += 1;
        }
      }
      // 濃さも上がる（2026-12-16 強化。我慢に余裕があっても）
      if ((T.density ?? 0) > 0) this.addDensity(T.density * this.kickArt(e).power, { noMpCut: true });
      if (i > 0) this.emit('se', { id: 'kickUp', gain: last ? 0.8 : 0.5 });
      if (last) {
        if (!result.made && !result.nodes) this.emit('log', 'girlNote', { text: `${e.name}に、金的された……（何もこぼれなかった）` });
        this.emit('kickLanded', { by: e.id, made: result.made, nodes: result.nodes, type });
        this.kickAcheStart(type, color, loose?.ache ?? 0);
        this.emit('persist');
      }
    };
    for (let i = 0; i < hits; i++) {
      if (i === 0) one(0);
      else this.later(gap * i, () => { if (!this.defeated) one(i); });
    }
    if (stayed) this.fallSting?.(C.stayFall ?? 0.4, 'choice');   // 印を見て、逃げなかった
    return result;
  },

  /** じんじん（2026-12-18）：蹴られた所が、しばらく うずく。歩くたびに濃くなる */
  kickAcheStart(type = 'up', color = '#ff6fb5', extra = 0) {
    const A = K(this).ache;
    const run = this.save?.currentRun;
    if (!A || !run || !(A.steps > 0)) return;
    const steps = Math.round(A.steps * (type === 'knee' ? A.kneeMul ?? 1 : 1)) + Math.max(0, extra);   // extra：ほぐし蹴りは、当たりがやわらかく深い（水泳部）
    run.kickAche = { steps: Math.max(run.kickAche?.steps ?? 0, steps), color };
    this.emit('kickAche', { steps: run.kickAche.steps, color, start: true });
  },

  /** 主人公が 1 歩あるいた（exploration.tryMove から）：じんじんして、濃くなる */
  kickAcheStep() {
    const run = this.save?.currentRun;
    const a = run?.kickAche;
    if (!a) return 0;
    if (this.bound || this.defeated || this.climax?.isClimax?.()) return 0;
    const gain = this.addDensity(K(this).ache?.density ?? 4, { noMpCut: true });
    a.steps -= 1;
    if (a.steps <= 0) { run.kickAche = null; this.emit('kickAche', { end: true }); }
    else this.emit('kickAche', { steps: a.steps, color: a.color, gain });
    return gain;
  },

  /** 階をまたがない（構えも、じんじんも） */
  kickFloorStart() {
    for (const u of this.exp?.units ?? []) if (u.kickReady != null) this.kickCancel(u);
    if (this.save?.currentRun?.kickAche) { this.save.currentRun.kickAche = null; this.emit('kickAche', { end: true }); }
  }
};
