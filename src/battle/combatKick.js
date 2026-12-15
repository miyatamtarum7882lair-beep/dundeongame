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
import { chebyshev } from '../dungeon/gridMath.js';
import { KICKERS, KICK_WINDUP_LINES, KICK_HIT_LINES, KICK_WHIFF_LINES } from '../data/kickLines.js';
import { OTAMA_HIT_LINES } from '../data/otamaLines.js';
import { heroSpillLocked } from './heroUps.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const K = (c) => c.B.kick ?? {};

export const kickMethods = {
  /** その子が、金的をする子か */
  kicker(e) {
    return Boolean(e && e.kind === 'enemy' && KICKERS[e.speciesId]);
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
    if ((e.kickAt ?? -Infinity) + (C.cooldown ?? 8) > turn) return false;
    const hero = this.exp.hero;
    if (chebyshev(e.tx, e.ty, hero.tx, hero.ty) > 1) return false;
    if (this.kickReadyUnits().length) return false;   // 構えるのは、ひとりずつ
    if (Math.random() >= (C.chance ?? 0.2)) return false;
    this.kickWindup(e);
    return true;
  },

  /** 構え：主人公の足もとに印。次のその子の番に蹴る */
  kickWindup(e) {
    const hero = this.exp.hero;
    const turn = this.exp?.turnCount ?? 0;
    const color = this.theme(e)?.main ?? '#ff6fb5';
    e.kickReady = turn;
    e.kickAt = turn;
    e.kickFrom = { x: hero.tx, y: hero.ty };
    e.setDir?.(Math.sign(hero.tx - e.tx), Math.sign(hero.ty - e.ty));
    this.warnTile({ x: hero.tx, y: hero.ty, color, label: '金的', owner: `kick${e.id}`, turns: 1 });
    this.fx({ type: 'callout', x: this.body(e).x, y: this.head(e).y - 70, text: '金的の構え……♡', color, size: 21, life: 1.6, wobble: 0.04 });
    this.speak?.(e, pick(KICK_WINDUP_LINES[KICKERS[e.speciesId]] ?? KICK_WINDUP_LINES.imp));
    this.emit('se', { id: 'kickWindup', gain: 0.9 });
    this.emit('log', 'girlNote', { text: `${e.name}が、足を引いて構えた……（次の番に、金的。となりから離れれば、よけられる）` });
    this.emit('kickWindup', { color, name: e.name, by: e.id });
  },

  kickCancel(e) {
    if (e.kickReady == null) return;
    e.kickReady = null;
    e.kickFrom = null;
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
      this.emit('kickWhiff', { by: e.id });
      return true;
    }
    this.kickHit(e, Boolean(from && from.x === hero.tx && from.y === hero.ty));
    return true;
  },

  /** 蹴り上げる：レベル（経験値）とウェブのノードが、床にこぼれる。stayed：印を見て、同じマスにとどまった */
  kickHit(e, stayed = false) {
    const C = K(this);
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const color = this.theme(e)?.main ?? '#ff6fb5';
    e.setDir?.(Math.sign(hero.tx - e.tx), Math.sign(hero.ty - e.ty));
    this.emit('anim', { unit: e, tag: 'attack' });
    this.emit('kick', { color, name: e.name, by: e.id, swell: this.otamaSwell?.() ?? 1 });   // 左下の宝石とウェブを、下から蹴り上げる（ui/kickFx.js）
    this.emit('se', { id: 'kickUp', gain: 1.0 });
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 80, text: '金的♡', color, size: 26, life: 1.4, wobble: 0.1 });
    this.fx({ type: 'burst', x: hb.x, y: hb.y - 6, shapes: ['heart', 'star', 'dot'], colors: [color, '#ffffff', '#ffd6ec'], count: 14, speed: [60, 150], size: [3, 8], life: 0.8, gravity: 120 });
    const swollen = this.otamaKickBonus?.() ?? { levels: 0, nodes: 0 };   // おたま肥大魔法でふくらんでいると、よけいにこぼれる（combatOtama.js）
    const big = swollen.levels > 0;
    this.speak?.(e, pick(big ? OTAMA_HIT_LINES : KICK_HIT_LINES[KICKERS[e.speciesId]] ?? KICK_HIT_LINES.imp));
    // 経験値が、まわりにこぼれる
    const levels = (C.levels ?? 3) + swollen.levels;
    const made = this.spillFrom(e, levels, {
      label: '金的……こぼれちゃった',
      log: `金的：${e.name}に蹴り上げられて、経験値が ${levels} つぶん、まわりにこぼれた（踏めば拾い戻せる。女の子に拾われると、その子が育つ）`
    });
    // ウェブのノードも、こぼれる（こぼれぬ器・余韻の守りがあれば、こぼれない）
    let nodes = 0;
    if (!heroSpillLocked(this.save) && !this.afterglowShield?.()) {
      for (let i = 0; i < (C.nodes ?? 1) + swollen.nodes; i++) {
        const t = this.spillTiles(1)[0];
        if (!t) break;
        if (this.spillPiece(e, t, { nodeOnly: true, force: true })) nodes += 1;
      }
    }
    if (!made && !nodes) this.emit('log', 'girlNote', { text: `${e.name}に、金的された……（何もこぼれなかった）` });
    if (stayed) this.fallSting?.(C.stayFall ?? 0.4, 'choice');   // 印を見て、逃げなかった
    this.emit('kickLanded', { by: e.id, made, nodes });
    this.emit('persist');
    return { made, nodes };
  },

  /** 階をまたがない */
  kickFloorStart() {
    for (const u of this.exp?.units ?? []) if (u.kickReady != null) this.kickCancel(u);
  }
};
