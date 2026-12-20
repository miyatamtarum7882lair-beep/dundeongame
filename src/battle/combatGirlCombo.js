// File: src/battle/combatGirlCombo.js
// Combat のメソッド群：女の子の組み合わせ（2026-11-28。data/girlCombos.js・docs/girls/combos.md）
//   ・組み合わせ技の効果（fx：start／hit／finish）と、果てるか（climax）・果てたときの専用イベント（event）
//   ・3 人組：3 人とも主人公の近くにいると、予告して組み合わせ技（combatCombo.js の comboAttack に third を足す）
//   ・組み合わせの AI（挟み撃ち・囮・護衛・追い込み・波状・待ち伏せ。2026-12-10：鎖・つけ回し・取り囲み・押しくら）
//   ・交代搾り・嫉妬・その組の癖（永続デバフ）・頭の上の「♥組」の札
//   数値は balance.js の girlCombo
import { chebyshev } from '../dungeon/gridMath.js';
import { reachOk } from '../dungeon/levels.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { SKILL_DEFS } from '../data/skills.js';
import { GIRL_COMBOS, COMBO_BY_ID2, combosWith } from '../data/girlCombos.js';
import { addMeter } from './girls/common.js';
import { spawnFoxClone } from './girls/stage4/foxClones.js';
import { weakMul } from './weakness.js';
import { treeMul, treeComplete, lapsDone, wantBranch } from './skillTree.js';
import { MANSION_ROOMS, MANSION_COMBOS, MANSION_ROOM_COMBO } from '../data/mansionRooms.js';
import { pick as pickOne } from '../core/util.js';
import { orbHeld } from './girls/academy/common.js';

// 組の子のひとこと（どの子が言ってもよい形）
const COPY_LINES = ['見てて……えいっ♡', 'わたしも、まねしちゃお♡ ……えいっ', 'さっきの技、こうでしょ？ ……それっ', 'お手本どおりに……えいっ♡'];
const RELAY_LINES = ['はい、交代♡ ……逃がさないよ', '抜けたと思った？ ……次は、わたし♡', 'おつかれさま。……ここからは、わたしの番', 'ひと息つく暇なんて、あげないよ♡'];
const LEASH_LINES = ['どこ行くの？ ……つながってるんだよ♡', 'そんなに離れたら、引っぱっちゃうよ？', 'ほら、鎖。……わたしから離れちゃだめ'];
const JEALOUS_LINES = ['ちょっと！ その子ばっかり、ずるい……！', 'その子ばっかり構って……わたしも見てよ！', 'むー……次は、わたしにしてよね', 'その子に夢中なの？ ……いいもん、もっと強くなるから'];
const SQUEEZE_IN_LINES = ['せまいから、逃げられないね♡', 'すきまがあったから、来ちゃった♡', 'ぎゅうぎゅう♡ ……もう、身動きとれないね'];
const alive = (c, u) => u && u.kind === 'enemy' && u.hp > 0 && c.exp.units.includes(u);
const PINCH_WORD = { bust: '胸', hip: 'お尻', foot: '足', hand: '手', mouth: '口' };

/** 組の絆の段ごとの効果（知らせの文） */
export const COMBO_BOND_TEXT = { 1: 'この組の技 ×1.1', 2: '相方を連れてきやすい', 3: 'この組の技を構えやすい', 4: '技の効果が強い（デバフ ×1.5・ターン +2）', 5: '絆の極み：果てない組も果てる・交代搾りは 2 回・技 ×1.25' };

export const girlComboMethods = {
  /** その組み合わせ技の、女の子の組（データ）。汎用・まとまりの技なら null */
  comboEntry(combo) {
    return combo?.entry ?? (combo?.def?.id ? COMBO_BY_ID2[combo.def.id] ?? null : null);
  },

  /** 組の子たち（2 人組なら a・b、3 人組なら a・b・c）。並びはデータの members の順 */
  comboUnits(combo) {
    const list = [combo.a, combo.b, combo.c].filter(Boolean);
    const E = this.comboEntry(combo);
    if (!E) return list;
    return E.members.map((m) => list.find((u) => u.speciesId === m)).filter(Boolean);
  },

  /** 果てない組み合わせ技か（我慢 1 で止まる） */
  comboKeepsMp(combo) {
    const E = this.comboEntry(combo);
    return Boolean(E && !E.climax && this.comboBond(E.id) < 5);   // 絆の極み（5 段）：果てない組も果てる
  },

  /** その組の技の強さ：その組の癖（段ごと）・「組み合わせ技に弱い」 */
  comboExtraMul(combo) {
    const E = this.comboEntry(combo);
    const G = this.B.girlCombo;
    const stage = E ? this.p.debuffs?.comboMarks?.[E.id] ?? 0 : 0;
    let m = (1 + (G?.markPer ?? 0.2) * stage) * weakMul(this.p, 'combo') * (E ? G?.power ?? 1 : 1);
    if (!E) return m;
    // 組の絆（段 1・段 5）
    const bond = this.comboBond(E.id);
    if (bond >= 1) m *= G.bond.power1;
    if (bond >= 5) m *= G.bond.power5;
    // 組の子のスキルウェブ：「組み合わせ技」のノード（極み）・育ち（中央・周回）
    let grown = 0;
    for (const id of E.members) {
      m *= treeMul(this.p, id, 'combo', this.B);
      grown += lapsDone(this.p, id, this.B) + (treeComplete(this.p, id) ? 1 : 0);
    }
    return m * (1 + (G.webPer ?? 0) * grown);
  },

  /** 組の子のウェブを n 点進める（その子が伸ばしたがっているゾーンへ） */
  comboWebGain(u, n) {
    if (!u?.speciesId || !(n > 0)) return;
    const zone = wantBranch(this.p, u.speciesId, this.B) ?? 'charm';
    this.treeGain(u, { [zone]: n }, u);
  },

  // ---------------- 組の絆 ----------------
  /** その組の絆の段（0〜5） */
  comboBond(id) {
    const pts = this.p.comboBonds?.[id] ?? 0;
    return (this.B.girlCombo?.bond?.need ?? []).filter((n) => pts >= n).length;
  },

  /** 組の絆が深まる（kind：finish 技が決まった／event 専用イベントで果てた）。組の子のウェブも進む */
  comboBondGain(E, kind, units = []) {
    const G = this.B.girlCombo;
    if (!E || !G?.bond || this.save.sandboxBackup || this.exp?.arena) return;
    const before = this.comboBond(E.id);
    const b = (this.p.comboBonds ??= {});
    b[E.id] = (b[E.id] ?? 0) + (G.bond.gain[kind] ?? 0);
    const after = this.comboBond(E.id);
    for (const u of units) if (u?.speciesId) this.comboWebGain(u, G.webPts?.[kind] ?? 0);
    if (after > before) {
      const hero = this.exp.hero;
      const hb = this.body(hero);
      const what = COMBO_BOND_TEXT[after] ?? '';
      this.fx({ type: 'callout', delay: 1.8, x: hb.x, y: this.head(hero).y - 160, text: `組の絆「${E.name}」が深まった（${after} 段）……${what}`, color: '#ffd36b', size: 18, life: 2.6, wobble: 0.05 });
      this.emit('log', 'girlNote', { text: `${E.members.map((m) => ENEMIES_BY_ID[m]?.name ?? m).join('と')}の組の絆が深まった（${after} 段）：${what}` });
    }
    this.emit('persist');
  },

  // ---------------- 効果 ----------------
  /** at（start／hit／finish）の効果を、まとめて */
  comboFx(combo, at, i = 0) {
    const E = this.comboEntry(combo);
    if (!E) return;
    for (const f of E.fx ?? []) if ((f.at ?? 'finish') === at) this.comboAtom(combo, f, i);
  },

  comboAtom(combo, f0, i = 0) {
    if (this.defeated) return;
    const f = this.comboAtomBoost(combo, f0);   // 組の絆 4 段：効果が強い
    const units = this.comboUnits(combo);
    const who = (k) => units[k ?? 0] ?? units[0];
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const G = this.B.girlCombo;
    switch (f.do) {
      case 'status':
        this.handleEvents(this.conditions.addStatus(f.id, f.turns), units[0], null);
        break;
      case 'weak':
        this.gainWeakness(f.id, f.pct * (G?.weakMul ?? 1), { delay: 0.9 });
        break;
      case 'meter': {
        const u = units.find((x) => f.key.startsWith(`${x.speciesId}.`)) ?? units[0];
        const before = this.meter(f.key);
        addMeter(this, f.key, f.n, { max: Math.max(f.max ?? 100, before), label: null });
        if (u && this.meter(f.key) !== before) {
          const ub = this.body(u);
          this.fx({ type: 'callout', delay: 0.5, x: ub.x, y: this.head(u).y - 46, text: f.n > 0 ? '♡ 溜まった' : '♡ 早まった', color: this.theme(u).main, size: 15, life: 1.2 });
        }
        break;
      }
      case 'cage': this.comboCage(combo, f); break;
      case 'blind':
        this.exp.blindLeft = Math.max(this.exp.blindLeft ?? 0, f.turns + 1);
        this.exp.refresh?.();
        this.fx({ type: 'callout', x: hb.x, y: hy - 130, text: `だーれだ♡（${f.turns} ターン、目隠し）`, color: '#ffb36b', size: 22, life: 1.6 });
        break;
      case 'shrink': {
        const run = this.save.currentRun;
        run.shrinkUntil = Math.max(run.shrinkUntil ?? -1, (this.exp.turnCount ?? 0) + f.turns);
        this.fx({ type: 'callout', x: hb.x, y: hy - 130, text: `ちっちゃくなぁれ♡（${f.turns} ターン。こぼれやすい）`, color: '#c070ff', size: 22, life: 1.6 });
        break;
      }
      case 'spill': {
        if (f.chance != null && Math.random() >= f.chance) break;
        if (this.spillOtherOk?.('girlCombo') === false) break;   // 2026-12-06：こぼれ技以外のこぼれは、少なめに
        const n = f.n;   // 小さいあいだの ×2 は spillFrom
        this.spillFrom(who(i % units.length), n, { piece: Boolean(f.piece), web: Boolean(f.web), label: `${combo.def?.name ?? '組み合わせ技'}……こぼれた`, log: `${units.map((u) => u.name).join('と')}の組み合わせ技で、経験値がまわりにまき散らされた` });
        break;
      }
      case 'pick':
        for (const u of units) for (const s of [...this.spills()]) if (chebyshev(s.x, s.y, u.tx, u.ty) <= (f.range ?? 4)) this.spillPick(u, s);
        break;
      case 'swallow': {
        const u = who(f.who);
        let n = 0;
        for (const s of [...this.spills()]) if (s.kind !== 'exp' && chebyshev(s.x, s.y, u.tx, u.ty) <= (f.range ?? 4)) { this.spillPick(u, s); n += 1; }
        if (n) this.fx({ type: 'callout', delay: 0.4, x: this.body(u).x, y: this.head(u).y - 60, text: `こぼれた力を、${n} つ飲み込まれた……もう戻らない`, color: '#c070ff', size: 18, life: 2.0 });
        break;
      }
      case 'expTo':
        combo.expTo = who(f.who);
        break;
      case 'web':
        this.comboWebGain(who(f.who), f.points);
        break;
      case 'power': {
        const u = who(f.who);
        u.girlBoost = (u.girlBoost ?? 1) * f.mul;
        this.fx({ type: 'callout', delay: 0.6, x: this.body(u).x, y: this.head(u).y - 56, text: `浴びて、強くなった（吸う量 ×${f.mul}）`, color: this.theme(u).main, size: 16, life: 1.6 });
        break;
      }
      case 'steal': case 'gold': {
        const run = this.save.currentRun;
        const pct = f.goldPct ?? f.pct ?? 0.2;
        const g = Math.floor((run.gold ?? 0) * pct);
        if (g > 0) {
          run.gold -= g;
          this.fx({ type: 'damage', delay: 0.4, x: hb.x, y: hy - 60, text: `-${g}G`, style: 'mp' });
          this.fx({ type: 'callout', delay: 0.5, x: hb.x, y: hy - 150, text: f.do === 'steal' ? `お金を盗まれた（${g}G）……目の前で数えられている` : `お代を払わされた（${g}G）`, color: '#ffd36b', size: 18, life: 1.8 });
          this.emit('log', 'girlNote', { text: f.do === 'steal' ? `${units[0].name}に、お金を ${g}G 盗まれた` : `お代として、${g}G 払わされた` });
        }
        break;
      }
      case 'lure': {
        const u = who(f.who);
        this.later(1.2, () => { if (alive(this, u) && !this.bound && !this.solo && !this.defeated) this.showOff(u, { chained: true }); });
        break;
      }
      case 'earLock': {
        const u = who(f.who);
        this.later(0.9, () => { if (alive(this, u)) this.earLockTry?.(u, { def: { attr: 'mouth', category: 'special' } }, { force: true }); });
        break;
      }
      case 'relay':
        combo.relay = true;
        break;
      case 'copy': {
        const from = who(f.from);
        const to = who(f.to);
        const sk = ENEMIES_BY_ID[from.speciesId]?.skills?.findLast?.((id) => SKILL_DEFS[id] && SKILL_DEFS[id].category !== 'bind');
        if (!sk) break;
        this.later(1.4, () => {
          if (!alive(this, to) || this.bound || this.solo || this.defeated) return;
          this.speak(to, pickOne(COPY_LINES));
          this.fx({ type: 'callout', x: this.body(to).x, y: this.head(to).y - 60, text: `まねっこ：${this.skillLabel?.(sk, from) ?? sk}`, color: this.theme(to).main, size: 18, life: 1.6 });
          this.useSkill(to, sk, { choiceResolved: true });
        });
        break;
      }
      // 2026-12-01（屋敷の組）：運ぶ・付けられ物・下敷き・狐の分身
      case 'carry': {
        const u = who(f.who);
        if (!alive(this, u) || this.bound) break;
        this.later(0.2, () => {
          if (!alive(this, u) || this.bound || this.defeated) return;
          if (f.to === 'fountain' && this.fountain?.()) this.fountainCarry?.(u);
          else {
            // 相方（または、その子）のとなりへ、運ばれる／呼び出される
            // 2026-12-12：その子と、高さの上で触れ合えるマス
            const cell = this.freeTilesAround(u.tx, u.ty, 1, 1, true)?.filter((p) => reachOk(this.exp.map, u.tx, u.ty, p.x, p.y)).sort((p, q) => chebyshev(p.x, p.y, hero.tx, hero.ty) - chebyshev(q.x, q.y, hero.tx, hero.ty))[0];
            if (!cell) return;
            const from = this.body(hero);
            const fx0 = hero.tx;
            const fy0 = hero.ty;
            hero.moveTo(cell.x, cell.y);
            hero.fromX = cell.x;
            hero.fromY = cell.y;
            this.exp.refresh?.();
            const D = this.warpVisual?.(hero, fx0, fy0, from, { color: this.theme(u).main }) ?? 0;   // 2026-12-04：光に溶けて、その子のそばに現れる
            this.later(D * 0.62, () => this.fx({ type: 'callout', x: this.body(hero).x, y: this.head(hero).y - 100, text: `${u.name}のそばへ、連れていかれた`, color: this.theme(u).main, size: 18, life: 1.6 }));
            this.emit('se', { id: 'heroWarp', gain: 0.8 });
          }
        });
        break;
      }
      case 'gear': {
        const u = who(f.who);
        if (alive(this, u)) this.later(1.0, () => { if (alive(this, u)) this.gearPut?.(u, f.id); });
        break;
      }
      case 'under': {
        const u = who(f.who);
        if (!alive(this, u)) break;
        const turns = f.turns ?? 3;
        this.save.currentRun.bodyUnder = { by: u.id, until: (this.exp.turnCount ?? 0) + turns, part: f.part ?? 'bust' };
        this.fx({ type: 'callout', delay: 0.6, x: hb.x, y: hy - 96, text: `${f.part === 'hip' ? 'お尻' : '胸'}の下敷きに……（${turns} ターン動けない。叩くと早く抜ける）`, color: '#ff4fa3', size: 17, life: 2.0 });
        this.emit('se', { id: 'bodyUnder', delay: 0.5, gain: 0.9 });
        break;
      }
      case 'clone': {
        const u = who(f.who);
        if (!alive(this, u)) break;
        for (let k = 0; k < (f.n ?? 1); k++) if (alive(this, u)) spawnFoxClone(this, u, { hpMul: 0.3, max: 3 });   // 狐の分身（その子のぶん）
        break;
      }
      case 'density': {
        const dg = this.addDensity(f.n);
        this.densityPopup?.(dg, 2);
        break;
      }
      // 2026-12-04（部屋の地の利）：部屋のしくみと連動
      case 'roomMeter': this.mansionRoomMeter?.(f.key, f.n); break;
      case 'call': this.lureNearest?.(f.n ?? 2); break;   // 近くの子 n 人に、居場所を知られる
      case 'bell': this.mansionBell?.(); break;
      // 2026-12-10（組み合わせの改革）：鎖でつなぐ・匂いの跡
      case 'leash': {
        // その子と、鎖でつながる（turns ターン）。range マスより離れると、毎ターン引っぱられて我慢が減る（主人公は動かされない）
        const u = who(f.who);
        if (!u) break;
        this.exp.comboLeash = { owner: u.id, turns: f.turns ?? 8, range: f.range ?? 3, drain: f.drain ?? 0.04 };
        this.emit('se', { id: 'leashTug', gain: 0.8 });
        this.fx({ type: 'callout', delay: 0.4, x: hb.x, y: hy - 110, text: '鎖で、つながれた……♡', color: this.theme(u).main, size: 18, life: 1.6 });
        this.emit('log', 'girlNote', { text: `${u.name}に、鎖でつながれた（${f.turns ?? 8} ターン）。${f.range ?? 3} マスより離れると、引っぱられて我慢が減る。${u.name}を倒すと、ほどける` });
        break;
      }
      case 'pinch': this.duoPinchStart(combo, f); break;   // 2026-12-20：ふたりのチャームポイントで、濃さの管をはさむ
      case 'trail': {
        // 匂い・鈴の音が残る（turns ターン）：毎ターン、近くの子 n 人に、居場所を知られる
        this.exp.comboTrail = { turns: f.turns ?? 5, n: f.n ?? 1 };
        this.fx({ type: 'callout', delay: 0.5, x: hb.x, y: hy - 90, text: '甘い匂いが、残った……♡', color: '#ffb0d0', size: 16, life: 1.4 });
        this.emit('log', 'girlNote', { text: `甘い匂いと音が、体に残った（${f.turns ?? 5} ターン）。そのあいだ、まわりの子に居場所を知られる` });
        break;
      }
      default:
        break;
    }
  },

  /**
   * 部屋の地の利（2026-12-04。data/mansionRooms.js の MANSION_ROOM_COMBO）：屋敷で、その組の部屋（主人公か先導の子がいる部屋）で放つと、
   *   技が強くなり（balance.stages.mansion.comboRoom.mul）、部屋のしくみと連動した効果が足される。どの部屋か（id）を返す
   */
  comboRoomBonus(combo) {
    const E = this.comboEntry(combo);
    const m = this.exp?.mansion;
    if (E && !m?.kindMap && this.castle?.()) return this.castleComboRoom(combo, E);   // 淫魔城の部屋（2026-12-05。combatCastle.js）
    if (!E || !m?.kindMap) return null;
    const w = this.exp.map.w;
    const roomAt = (u) => { const k = u ? m.kindMap[u.ty * w + u.tx] : 0; return k ? MANSION_ROOMS[k - 1]?.id ?? null : null; };
    const room = [roomAt(this.exp.hero), roomAt(combo.a)].find((r) => r && MANSION_COMBOS[r]?.includes(E.id));
    const R = room && MANSION_ROOM_COMBO[room];
    if (!R) return null;
    const mul = this.B.stages?.mansion?.comboRoom?.mul ?? 1.25;
    combo.mul *= mul;
    combo.room = room;
    combo.tag = `♥ ${MANSION_ROOMS.find((q) => q.id === room)?.label ?? ''}の組み合わせ技 ♥`;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.fx({ type: 'callout', delay: 0.4, x: hb.x, y: this.head(hero).y - 175, text: `部屋の地の利：${R.text}（×${mul}）`, color: '#ffd36b', size: 18, life: 2.0 });
    this.emit('log', 'girlNote', { text: `${E.name}……${MANSION_ROOMS.find((q) => q.id === room)?.label ?? ''}は、${this.comboUnits(combo).map((u) => u.name).join('と')}の得意な部屋。${R.log}` });
    for (const f of R.fx) this.comboAtom(combo, f);
    return room;
  },

  /** 組の絆 4 段から：効果が強い（弱さ・値 ×fxMul、ターン・結界の硬さ・まき散らし +） */
  comboAtomBoost(combo, f) {
    const E = this.comboEntry(combo);
    const G = this.B.girlCombo?.bond;
    if (!E || !G || this.comboBond(E.id) < 4) return f;
    const x = { ...f };
    if (x.pct != null) x.pct *= G.fxMul;
    if (x.n != null && x.do === 'meter' && x.n > 0) x.n *= G.fxMul;
    if (x.do === 'spill') x.n += 1;
    if (x.turns != null) x.turns += G.fxAdd;
    if (x.hp != null) x.hp += G.fxAdd;
    if (x.goldPct != null) x.goldPct = Math.min(0.8, x.goldPct * G.fxMul);
    return x;
  },

  /** 小さくされているか（小さくする魔女・組み合わせ技） */
  shrunk() {
    return (this.save.currentRun.shrinkUntil ?? -1) >= (this.exp?.turnCount ?? 0);
  },

  /** ハートの檻：主人公のまわり 8 マスに、硬い結界。中にいるあいだ、組の子が毎ターン我慢を吸う */
  comboCage(combo, f) {
    const hero = this.exp.hero;
    const units = this.comboUnits(combo);
    const list = this.barriers();
    let n = 0;
    const R = 1 + (this.B.gimmick?.cageRadiusAdd ?? 0);   // 2026-11-29：ひとまわり大きく（輪の半径）
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== R) continue;
      const x = hero.tx + dx;
      const y = hero.ty + dy;
      if (!this.exp.map.isWalkable(x, y) || this.exp.unitAt(x, y) || list.some((b) => b.x === x && b.y === y)) continue;
      list.push({ x, y, turns: f.turns, hp: f.hp, maxHp: f.hp, owner: units[0].id, untilOwnerDies: true, heartCage: true, comboCage: true, color: this.theme(units[0]).main, sub: '#ffffff', label: 'ハートの檻' });
      n += 1;
    }
    this.exp.comboCage = { owners: units.map((u) => u.id), drain: f.drain, x: hero.tx, y: hero.ty, r: R, name: combo.def?.name };
    const hb = this.body(hero);
    this.fx({ type: 'ring', x: hb.x, y: hb.y - 10, r: 90 * R, color: this.theme(units[0]).main, width: 8, alpha: 0.95, life: 1.0 });
    this.emit('se', { id: 'girlClaim', gain: 0.9, params: { k: 0.7 } });   // 2026-12-07：音の足りなかった場面
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 140, text: `ハートの檻（${n} マス・硬さ ${f.hp}）……中にいるあいだ、毎ターン吸われる`, color: this.theme(units[0]).main, size: 20, life: 2.0 });
  },

  // ---------------- 果てる・果てない ----------------
  /** 決めのあと：果てる組なら専用のイベント／果てない組なら、我慢 1 で止まる */
  comboAfterFinish(combo) {
    const E = this.comboEntry(combo);
    if (!E) return this.soloAfterCombo(combo);
    if (!E.climax && this.comboBond(E.id) >= 5) return this.soloAfterCombo(combo);   // 絆の極み：果てない組も果てる（二人のシーン）
    if (!E.climax) {
      if (this.hs.mp <= 1) {
        const hb = this.body(this.exp.hero);
        this.fx({ type: 'callout', delay: 0.5, x: hb.x, y: this.head(this.exp.hero).y - 175, text: '……果てる寸前で、止められた（我慢 1）', color: '#ffd36b', size: 18, life: 1.8 });
      }
      return false;
    }
    if (this.bound || !this.mpSpent()) return false;
    const units = this.comboUnits(combo);
    const ev = E.event;
    const ok = this.startSoloScene(units, { skillName: ev?.title ?? E.name, kind: 'combo', lines: ev ? { see: ev.see, tease: ev.tease, peak: ev.peak, after: ev.after } : null, caption: ev ? `組み合わせ：${ev.title}` : null });
    if (ok && this.solo) this.solo.comboEntry = E;
    return ok;
  },

  /** 専用イベントで果てた（soloClimaxEnded から）：イベントの効果・その組の癖・「組み合わせ技に弱い」 */
  comboEventDone(s) {
    const E = s?.comboEntry;
    if (!E) return;
    const combo = { entry: E, def: { name: E.name }, a: s.units[0], b: s.units[1], c: s.units[2] };
    for (const f of E.event?.fx ?? []) this.comboAtom(combo, f);
    this.comboBondGain(E, 'event', s.units);
    this.gainWeakness('combo', this.B.girlCombo?.comboWeakPct ?? 10, { delay: 1.2 });
    const d = (this.p.debuffs ??= {});
    d.comboMarks ??= {};
    const max = this.B.girlCombo?.markMax ?? 5;
    const before = d.comboMarks[E.id] ?? 0;
    if (before < max && E.mark) {
      d.comboMarks[E.id] = before + 1;
      this.deepenDebuff(`combo:${E.id}`, E.mark);
      const hb = this.body(this.exp.hero);
      this.fx({ type: 'callout', delay: 1.6, x: hb.x, y: this.head(this.exp.hero).y - 120, text: `永続デバフ「${E.mark}」${before ? `が深まった（${before + 1} 段）` : 'を刻まれた'}……この組の技が強くなる`, color: '#ff4fa3', size: 20, life: 2.4, wobble: 0.06 });
      this.emit('log', 'girlNote', { text: `「${E.event?.title ?? E.name}」で果てた……永続デバフ「${E.mark}」（${before + 1} 段。${E.members.map((m) => ENEMIES_BY_ID[m]?.name ?? m).join('・')}の組み合わせ技が ${Math.round((this.B.girlCombo?.markPer ?? 0.2) * 100)}% ずつ強くなる）` });
    }
    this.emit('persist');
  },

  // ---------------- 交代搾り・ハートの檻・嫉妬（毎ターン） ----------------
  /** 連携拘束を抜けた瞬間（combatBind.escapeBound）：交代搾りの組なら、相方がすぐに拘束し直す（1 回） */
  comboRelay(bound, byClimax) {
    const cb = bound?.combo;
    const E = this.comboEntry(cb);
    const times = E && this.comboBond(E.id) >= 5 ? 2 : 1;   // 絆の極み：交代は 2 回
    if (byClimax || !cb?.relay || (cb.relayed ?? 0) >= times || this.defeated) return;
    const hero = this.exp.hero;
    const first = bound.binders[0]?.unit;
    const units = this.comboUnits(cb).filter((u) => alive(this, u));
    const next = units.find((u) => u !== first && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= 2) ?? units.find((u) => chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= 2);
    const skill = next ? ENEMIES_BY_ID[next.speciesId]?.bindSkills?.find((id) => SKILL_DEFS[id]) : null;
    if (!next || !skill) return;
    this.later(0.45, () => {
      if (this.bound || this.solo || this.defeated || !alive(this, next)) return;
      if (chebyshev(next.tx, next.ty, hero.tx, hero.ty) > 1) this.exp.stepToward?.(next);
      if (chebyshev(next.tx, next.ty, hero.tx, hero.ty) > 1) return;
      next.bindImmune = false;
      this.escapeInvulnTurns = 0;
      this.speak(next, pickOne(RELAY_LINES));
      const hb = this.body(hero);
      this.emit('se', { id: 'girlMock', gain: 0.75, params: { k: 0.4 } });   // 2026-12-07：音の足りなかった場面
      this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 140, text: '交代搾り……抜けた瞬間、すぐに捕まった', color: this.theme(next).main, size: 22, life: 1.8, wobble: 0.06 });
      this.startBound(next, skill, true, { answer: 'unite', drainMul: this.B.unite.bindDrainMul });
      if (this.bound) this.bound.combo = { ...cb, relayed: (cb.relayed ?? 0) + 1, chantT: this.B.combo.chantFirstSec, count: 0 };
    });
  },

  /** 主人公のターンの終わり：ハートの檻の吸い上げ・嫉妬・「♥組」の札 */
  comboTurn() {
    const ex = this.exp;
    const hero = ex?.hero;
    if (!hero) return;
    this.schemeTurn?.();   // 連携の企み（2026-12-07。combatPlot.js）
    // ハートの檻：檻の中（結界が残っていて、主人公が檻の真ん中）にいるあいだ
    const cg = ex.comboCage;
    if (cg) {
      const owners = cg.owners.map((id) => ex.units.find((u) => u.id === id)).filter((u) => alive(this, u));
      const inside = this.barriers().some((b) => b.comboCage) && Math.max(Math.abs(hero.tx - cg.x), Math.abs(hero.ty - cg.y)) < (cg.r ?? 1);   // 輪の内側
      if (!owners.length || !this.barriers().some((b) => b.comboCage)) ex.comboCage = null;
      else if (inside && !this.bound && !this.solo && !this.defeated) {
        for (const u of owners) this.gimmickDrain(u, cg.drain, this.attrOf?.(u.speciesId) ?? 'bust', 'ハートの檻');
      }
    }
    // 鎖（2026-12-10）：つないだ子から range マスより離れていると、引っぱられて我慢が減る
    const lk = ex.comboLeash;
    if (lk) {
      const u = ex.units.find((x) => x.id === lk.owner);
      lk.turns -= 1;
      if (!alive(this, u) || lk.turns <= 0) {
        ex.comboLeash = null;
        if (alive(this, u)) this.emit('log', 'girlNote', { text: `${u.name}の鎖が、ほどけた` });
      } else if (!this.bound && !this.solo && !this.defeated && chebyshev(u.tx, u.ty, hero.tx, hero.ty) > lk.range) {
        u.lured = true;
        this.gimmickDrain(u, lk.drain, this.attrOf?.(u.speciesId) ?? 'hand', '鎖');
        this.emit('se', { id: 'leashTug', gain: 0.6 });
        this.fx({ type: 'callout', x: this.body(hero).x, y: this.head(hero).y - 120, text: 'ぐいっ……鎖が、引っぱられる', color: this.theme(u).main, size: 17, life: 1.2 });
        if (Math.random() < 0.4) this.speak(u, pickOne(LEASH_LINES));
      }
    }
    // 匂いの跡（2026-12-10）：毎ターン、まわりの子に居場所を知られる
    const tr = ex.comboTrail;
    if (tr) {
      tr.turns -= 1;
      this.lureNearest?.(tr.n);
      if (tr.turns <= 0) ex.comboTrail = null;
    }
    this.duoPinchTurn();   // ふたりはさみ（2026-12-20）
    // 嫉妬：片方が叩かれていたら、もう片方が怒って強くなる
    for (const E of GIRL_COMBOS) {
      if (!E.jealous) continue;
      const us = E.members.map((m) => ex.units.find((u) => u.kind === 'enemy' && u.speciesId === m && u.hp > 0));
      if (us.some((u) => !u)) continue;
      for (const [k, u] of us.entries()) {
        const prev = u.comboHpSeen ?? u.hp;
        u.comboHpSeen = u.hp;
        if (u.hp >= prev) continue;
        const o = us[1 - k];
        o.jealousStack = Math.min(this.B.girlCombo?.jealousMax ?? 3, (o.jealousStack ?? 0) + 1);
        o.girlBoost = (o.girlBoost ?? 1) * (this.B.girlCombo?.jealousMul ?? 1.15);
        o.lured = true;
        this.speak(o, pickOne(JEALOUS_LINES));
        this.fx({ type: 'callout', x: this.body(o).x, y: this.head(o).y - 50, text: `嫉妬（${o.jealousStack}）……強くなった`, color: '#ff3f6e', size: 16, life: 1.4 });
      }
    }
    this.comboAfterTurn?.();   // 組み合わせ技の余韻のイベント（2026-12-04。combatComboScene.js）
    this.comboTags();
    this.schemeTags?.();
  },

  // ---------------- ふたりはさみ（2026-12-20。サキュバス学園の組。docs/academy/combos.md） ----------------
  /**
   * 組の子のチャームポイント（胸・お尻・足・手）が、濃さの管を左右からはさむ（口の子は、管の先をくわえる）。
   *   turns ターンのあいだ、毎ターン、こすって、濃さ +density（最後のターンは ×finalMul）。レベルも雫も取らない。
   *   はさんでいる子が 2 人、range マス以内にいるあいだ続く。離れる・倒すと、ほどける（かならず、ほどける）。
   *   効果：{ do: 'pinch', turns, density, finalMul, range, parts: [部位…]（省略：その子の部位）, tip: 管の先に回る子の番号（3 人組）, mode: 'alt' かわりばんこ・'sync' そろえて }
   *   HUD の演出へは 'duoPinch'（ui/duoPinchFx.js）
   */
  duoPinchStart(combo, f) {
    const E = this.comboEntry(combo);
    const ex = this.exp;
    const units = this.comboUnits(combo).filter((u) => alive(this, u));
    if (!E || units.length < 2 || ex.duoPinch || this.defeated) return false;
    if (orbHeld(this, 'level') || orbHeld(this, 'web')) return false;   // 学園の子が、管・オーブを押さえているあいだは、はさめない
    const S = units.map((u) => ({ id: u.speciesId, unit: u.id, name: u.name, part: f.parts?.[E.members.indexOf(u.speciesId)] ?? this.attrOf?.(u.speciesId, 'bust') ?? 'bust', color: this.theme(u).main }));
    // 置き方：管の先に回る子（tip。口・足・お尻）と、左右の 2 人。2 人組で片方が口なら、口が先・もう片方が、左右からはさむ
    const ti = f.tip != null ? S.findIndex((s) => s.id === E.members[f.tip]) : (S.length === 2 ? S.findIndex((s) => s.part === 'mouth') : -1);
    const tip = ti >= 0 ? S[ti] : null;
    const rest = S.filter((_, i) => i !== ti);
    const [left, right] = rest.length >= 2 ? rest : [rest[0], rest[0]];
    if (!left || left.part === 'mouth' || right.part === 'mouth') return false;   // 口は、横からは、はさめない
    const G = this.B.girlCombo?.pinch ?? {};
    const turns = f.turns ?? G.turns ?? 4;
    ex.duoPinch = { id: E.id, name: E.name, owners: [...new Set(S.filter((s) => s === tip || s === left || s === right).map((s) => s.unit))], turns, total: turns, n: 0,
      density: f.density ?? G.density ?? 6, finalMul: f.finalMul ?? G.finalMul ?? 1.5, range: f.range ?? G.range ?? 2, left, right, tip, mode: f.mode ?? 'alt', sum: 0 };
    this.emit('duoPinch', { phase: 'on', name: E.name, left, right, tip, turns, mode: f.mode ?? 'alt' });
    this.emit('se', { id: 'pafuBounce', gain: 0.8 });
    const hero = ex.hero;
    this.fx({ type: 'callout', delay: 0.3, x: this.body(hero).x, y: this.head(hero).y - 130, text: `${PINCH_WORD[left.part] ?? ''}と${PINCH_WORD[right.part] ?? ''}に、管をはさまれた……♡`, color: left.color, size: 18, life: 1.6 });
    this.emit('log', 'girlNote', { text: `${E.name}……${S.map((s) => s.name).join('と')}に、経験値の濃さの管をはさまれた（${turns} ターン）。こすられるたびに、濃くなる。2 人から ${ex.duoPinch.range} マスより離れるか、どちらかを倒すと、ほどける` });
    return true;
  },

  duoPinchTurn() {
    const ex = this.exp;
    const dp = ex?.duoPinch;
    if (!dp) return;
    const hero = ex.hero;
    const near = dp.owners.map((id) => ex.units.find((u) => u.id === id)).filter((u) => alive(this, u) && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= dp.range);
    if (this.defeated || near.length < 2) { this.duoPinchEnd(near.length ? 'away' : 'gone'); return; }
    dp.turns -= 1;
    dp.n += 1;
    const last = dp.turns <= 0;
    const gain = this.addDensity(dp.density * (last ? dp.finalMul : 1), { noMpCut: true }) ?? 0;
    dp.sum += gain;
    this.densityPopup?.(gain, 1);
    this.emit('duoPinch', { phase: 'rub', n: dp.n, left: dp.turns, gain, last });
    this.emit('se', { id: dp.n % 2 ? 'pafuBounce' : 'heartPop', gain: 0.6 });
    const E = COMBO_BY_ID2[dp.id];
    if (E?.chant?.length && (last || Math.random() < 0.5)) this.speak(pickOne(near), last ? E.finish : pickOne(E.chant));
    if (last) this.duoPinchEnd('done');
  },

  /** ほどける（why：'done' さいごまで・'away' 離れた・'gone' 倒した／いない） */
  duoPinchEnd(why = 'done') {
    const ex = this.exp;
    const dp = ex?.duoPinch;
    if (!dp) return;
    ex.duoPinch = null;
    this.emit('duoPinch', { phase: 'off', why });
    this.emit('log', 'girlNote', { text: why === 'done' ? `${dp.name}：はさんでいた管が、はなされた（濃さ +${Math.round(dp.sum)}）` : `${dp.name}：はさんでいた管が、ほどけた${why === 'away' ? '（離れた）' : ''}` });
  },

  /** 頭の上の「♥組」の札：その階に、組の相方がいる子（2026-12-01：相方は、生きていて・眠っていない子だけ。表示のたびにも確かめる：comboTagLive） */
  comboTags() {
    const ex = this.exp;
    const here = new Map();
    for (const u of ex.units) if (u.kind === 'enemy' && u.hp > 0 && u.decoyOf == null && !u.dormant) here.set(u.speciesId, u);
    for (const u of ex.units) {
      if (u.kind !== 'enemy') continue;
      const E = combosWith(u.speciesId).sort((p, q) => q.members.length - p.members.length).find((c) => c.members.every((m) => m === u.speciesId || here.has(m)));   // 3 人そろっていれば、3 人組を先に
      u.comboTag = E ? { text: `♥組・${E.name}`, color: this.theme(u).main, trio: E.members.length >= 3, members: E.members } : null;
    }
  },

  /** その子の「♥組」の札を、いま出してよいか（相方が、いまもこの階で生きている）。出せなければ札を消す */
  comboTagLive(u) {
    const tag = u?.comboTag;
    if (!tag) return null;
    if (u.hp <= 0) { u.comboTag = null; return null; }
    const ok = (tag.members ?? []).every((m) => m === u.speciesId || this.exp.units.some((o) => o !== u && o.kind === 'enemy' && o.hp > 0 && o.decoyOf == null && !o.dormant && o.speciesId === m));
    if (!ok) { u.comboTag = null; return null; }
    return tag;
  },

  // ---------------- 3 人組 ----------------
  /** その子を含む 3 人組で、残りの二人も主人公の近くにいるもの：{ entry, p, q } */
  trioReady(e, range) {
    const hero = this.exp.hero;
    const ok = (u) => alive(this, u) && !u.bonding && !(u.stunTurns > 0) && !u.dormant && !u.seated
      && (u.uniteReadyTurn ?? 0) <= this.exp.turnCount && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= range;
    for (const E of combosWith(e.speciesId)) {
      if (E.members.length < 3) continue;
      const others = E.members.filter((m) => m !== e.speciesId).map((m) => this.exp.units.find((u) => u.speciesId === m && ok(u)));
      if (others.every(Boolean)) return { entry: E, p: others[0], q: others[1] };
    }
    return null;
  },

  // ---------------- 狭い場所（2026-11-29） ----------------
  /** 主人公のまわりが狭い（通路・行き止まり）なら girlCombo.narrow を返す */
  comboNarrow() {
    const N = this.B.girlCombo?.narrow;
    const hero = this.exp?.hero;
    const map = this.exp?.map;
    if (!N || !hero || !map) return null;
    let open = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && map.isWalkable(hero.tx + dx, hero.ty + dy)) open += 1;
    return open <= N.openMax ? N : null;
  },

  /** 狭い場所で組み合わせ技が始まる：離れている相方が、主人公のそば（できれば背中側）へすべりこむ */
  comboSqueezeIn(u, lead) {
    const ex = this.exp;
    const hero = ex.hero;
    if (!u || chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= 1) return false;
    const dir = hero.dir ?? { dx: 0, dy: 1 };
    const cells = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const x = hero.tx + dx;
      const y = hero.ty + dy;
      if (!ex.map.isWalkable(x, y) || ex.unitAt(x, y)) continue;
      const back = -(dx * dir.dx + dy * dir.dy);   // 背中側ほど大きい
      cells.push({ x, y, back });
    }
    cells.sort((a, b) => b.back - a.back);
    const c = cells[0];
    if (!c) return false;   // 空きが無い：列のまま、後ろから押してくる
    this.walkUnitTo(u, c.x, c.y, { stepSec: 0.16, maxSec: 0.8 });   // すべりこむ（2026-12-08：前は、パッと移っていた）
    u.setDir?.(hero.tx - u.tx, hero.ty - u.ty);
    const hb = this.body(hero);
    this.emit('se', { id: 'girlClaim', gain: 0.85, params: { k: 0.6 } });   // 2026-12-07：音の足りなかった場面
    this.fx?.({ type: 'callout', delay: 0.05, x: hb.x, y: this.head(hero).y - 140, text: c.back > 0 ? '後ろから、すべりこんで……♡' : 'すきまから、もう一人……♡', color: '#ff9fd0', size: 20, life: 1.4 });
    if (lead && Math.random() < 0.5) this.later?.(0.3, () => { if (ex.units.includes(u)) this.speak(u, pickOne(SQUEEZE_IN_LINES)); });
    return true;
  },

  // ---------------- 組み合わせの AI ----------------
  /**
   * 敵の番（exploration.actEnemy から）：組の相方がそばにいれば、組ごとの動き方で 1 手。動いたら true
   *   近く（隣）にいるときは、いつもの判断（技・組み合わせ技）に任せる
   */
  /** 組の位置取りをする組と相方（いちばん先に見つかった、相方がそばにいる組）。狭い場所で待つ型なら null */
  comboPick(e) {
    const G = this.B.girlCombo;
    const ex = this.exp;
    for (const E of combosWith(e.speciesId)) {
      const mates = E.members.filter((m) => m !== e.speciesId).map((m) => ex.units.find((u) => u.speciesId === m && alive(this, u) && chebyshev(u.tx, u.ty, e.tx, e.ty) <= G.ai.mateRange));
      if (!mates.some(Boolean)) continue;
      // 狭い場所：待つ・下がる型はやめて、列になってでも詰める（組み合わせ技は、列の後ろからでも出せる）
      if (this.comboNarrow() && ['guard', 'wave', 'ambush', 'bait', 'pincer', 'stalk', 'surround'].includes(E.ai)) return null;
      return { E, mate: mates.find(Boolean), role: E.members.indexOf(e.speciesId) };
    }
    return null;
  },

  /**
   * 組の位置取りの予告の札（2026-12-10）：いつもの「接近」と違う動きをするときだけ、その動きを書く。いつもどおり詰めるなら null
   *   comboTactic の動き方と、同じ条件で決める
   */
  comboMoveLabel(e, { E, mate, role }) {
    const G = this.B.girlCombo;
    const hero = this.exp.hero;
    const d = chebyshev(e.tx, e.ty, hero.tx, hero.ty);
    const dir = hero.dir ?? { dx: 0, dy: 1 };
    const mn = mate?.name ?? '相方';
    switch (E.ai) {
      case 'pincer': return chebyshev(e.tx, e.ty, hero.tx * 2 - mate.tx, hero.ty * 2 - mate.ty) <= 1 ? null : { label: '挟み撃ちに回る', sub: `${mn}の反対側へ回りこむ（${E.name}）` };
      case 'bait': return role === 0 ? { label: '正面で見せつける', sub: `目の前で気を引く。そのあいだに、${mn}が背中へ（${E.name}）` } : { label: '背中へ回る', sub: `${mn}が気を引いているあいだに、後ろへ（${E.name}）` };
      case 'guard': return role === 0 ? { label: 'あいだに立つ', sub: `${mn}の前に立って、かばう（${E.name}）` } : d <= G.ai.keepAway ? { label: '少し離れて待つ', sub: `${mn}に守られて、出番を待つ（${E.name}）` } : null;
      case 'herd': return { label: '追い込む', sub: `開けたほうへ回って、壁ぎわへ押していく（${E.name}）` };
      case 'wave': return chebyshev(mate.tx, mate.ty, hero.tx, hero.ty) <= 1 && d <= G.ai.keepAway ? { label: '交代を待つ', sub: `${mn}が離れたら、入れかわりに来る（${E.name}）` } : null;
      case 'ambush': return role >= 1 && d > G.ai.ambushRange ? { label: '待ち伏せ', sub: `近づくまで、その場で待つ（${E.name}）` } : null;
      case 'leash': return role === 0 ? null : { label: '鎖でつながって歩く', sub: `${E.members[0] === mate?.speciesId ? mn : '先導の子'}のとなりから離れない（${E.name}）` };
      case 'stalk': return (e.tx - hero.tx) * dir.dx + (e.ty - hero.ty) * dir.dy > 0 ? { label: '背中へ回りこむ', sub: `正面を避けて、後ろからつけてくる（${E.name}）` } : null;
      case 'surround': return { label: '取り囲む', sub: `${E.members.length} 人で、まわりから囲む（${E.name}）` };
      case 'crowd': return chebyshev(mate.tx, mate.ty, hero.tx, hero.ty) <= 1 ? { label: '押しくら', sub: `${mn}と並んで、すきまなく押しよせる（${E.name}）` } : null;
      default: return null;
    }
  },

  /**
   * 予告を決めるとき（combatEnemy.planIntents から。2026-12-10）：予告が「接近」の子のうち、組の位置取りをする子を決めて、札にその動きを書く。
   *   前は、敵の番に確率で決めていたので、「接近」の札のまま、待ったり背中へ回ったりしていた
   */
  comboMovePlan() {
    const G = this.B.girlCombo;
    const ex = this.exp;
    const hero = ex?.hero;
    if (!G?.ai || !hero || this.bound || this.solo || this.defeated) return;
    for (const e of ex.units) {
      if (e.kind !== 'enemy' || e.hp <= 0 || !e.planned || e.intent?.kind !== 'move' || e.intent.label || e.pendingSkill || e.tactic) continue;
      if (e.dormant || e.seated || e.caged || e.decoyOf != null) continue;
      const d = chebyshev(e.tx, e.ty, hero.tx, hero.ty);
      if (d <= 1 || d > G.ai.range || !ex.map.isVisible(e.tx, e.ty)) continue;
      const pick = this.comboPick(e);
      if (!pick || Math.random() >= G.ai.chance) continue;
      const lab = this.comboMoveLabel(e, pick);
      if (lab) e.intent = { ...e.intent, ...lab, comboMove: pick.E.id, comboLabel: lab.label, showMove: true };   // showMove：「接近」の札でも、画面に出す
    }
  },

  comboTactic(e) {
    const G = this.B.girlCombo;
    if (!G?.ai || this.bound || this.solo || this.defeated || e.dormant || e.seated || e.caged) return false;
    // 2026-11-30：予告を守る。技・様子見・拾うなどを予告した子は、組の位置取りをしない（動くのは、予告が「接近」「連携待ち」の子と、予告の出ていない子だけ）
    if (e.planned && e.intent && !['move', 'comboPartner'].includes(e.intent.kind)) return false;
    // 2026-12-10：「接近」を予告した子は、予告で組の位置取りに決まった子だけ（札が、ほかのしくみで書きかわっていたら、そちら）
    const byPlan = e.planned && e.intent?.kind === 'move';
    if (byPlan && (!e.intent.comboMove || e.intent.label !== e.intent.comboLabel)) return false;
    const ex = this.exp;
    const hero = ex.hero;
    const d = chebyshev(e.tx, e.ty, hero.tx, hero.ty);
    if (d <= 1 || d > G.ai.range || !ex.map.isVisible(e.tx, e.ty)) return false;
    if (!byPlan && Math.random() >= G.ai.chance) return false;
    const pick = this.comboPick(e);
    if (!pick) return false;
    const { E, mate, role } = pick;
    const dir = hero.dir ?? { dx: 0, dy: 1 };
    const go = (x, y) => {
      const t = this.nearestFloor(x, y);
      return t ? ex.stepTowardTile(e, t.x, t.y) : false;
    };
    switch (E.ai) {
      case 'pincer': {
        // 相方の反対側へ回り込む
        const x = hero.tx * 2 - mate.tx;
        const y = hero.ty * 2 - mate.ty;
        return chebyshev(e.tx, e.ty, x, y) <= 1 ? false : go(hero.tx + Math.sign(x - hero.tx), hero.ty + Math.sign(y - hero.ty));
      }
      case 'bait':
        // 0 番：正面の少し先で見せつける／1 番：背中側へ
        if (role === 0) {
          const fx = hero.tx + dir.dx * 2;
          const fy = hero.ty + dir.dy * 2;
          if (e.tx === fx && e.ty === fy) { e.setDir?.(hero.tx - e.tx, hero.ty - e.ty); return true; }
          return go(fx, fy);
        }
        return go(hero.tx - dir.dx, hero.ty - dir.dy);
      case 'guard': {
        // 0 番：主人公と相方のあいだに立つ／ほかは、少し離れて待つ
        if (role === 0) return go(Math.round((hero.tx + mate.tx) / 2), Math.round((hero.ty + mate.ty) / 2));
        if (d <= G.ai.keepAway) { e.setDir?.(hero.tx - e.tx, hero.ty - e.ty); return true; }
        return false;
      }
      case 'herd': {
        // 主人公のまわりで、いちばん開けた側へ回る（壁ぎわ・行き止まりへ押していく）
        let best = null;
        let bn = -1;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const x = hero.tx + dx;
          const y = hero.ty + dy;
          if (!ex.map.isWalkable(x, y)) continue;
          let n = 0;
          for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (ex.map.isWalkable(x + i * 2, y + j * 2)) n += 1;
          if (n > bn) { bn = n; best = { x, y }; }
        }
        return best ? go(best.x, best.y) : false;
      }
      case 'wave': {
        // 相方が隣で攻めているあいだは、下がって待つ（交互に来る）
        if (chebyshev(mate.tx, mate.ty, hero.tx, hero.ty) <= 1 && d <= G.ai.keepAway) { e.setDir?.(hero.tx - e.tx, hero.ty - e.ty); return true; }
        return false;
      }
      case 'ambush':
        // 1 番：主人公が近づくまで、その場で待つ（0 番が誘い込む）
        if (role >= 1 && d > G.ai.ambushRange) return true;
        return false;
      // ---- 2026-12-10（組み合わせの改革）----
      case 'leash': {
        // 0 番が先導して、ほかの子は 0 番のとなりにくっついて歩く（鎖でつながった二人。主人公に近い側へ）
        if (role === 0) return false;
        const lead = ex.units.find((u) => u.speciesId === E.members[0] && alive(this, u));
        if (!lead) return false;
        let best = null;
        let bd = 1e9;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const x = lead.tx + dx;
          const y = lead.ty + dy;
          const self = x === e.tx && y === e.ty;
          if (!ex.map.isWalkable(x, y) || (!self && ex.unitAt(x, y))) continue;
          const s2 = chebyshev(x, y, hero.tx, hero.ty) * 10 + chebyshev(x, y, e.tx, e.ty);
          if (s2 < bd) { bd = s2; best = { x, y }; }
        }
        if (!best) return false;
        if (best.x === e.tx && best.y === e.ty) { e.setDir?.(hero.tx - e.tx, hero.ty - e.ty); return true; }
        return ex.stepTowardTile(e, best.x, best.y);
      }
      case 'stalk': {
        // 主人公の正面にいるあいだは、背中側へ回りこむ。背中側に入ったら、いつもの判断で詰める（ふりむくと、また回りこむ）
        const front = (e.tx - hero.tx) * dir.dx + (e.ty - hero.ty) * dir.dy > 0;
        if (!front) return false;
        return go(hero.tx - dir.dx * 2, hero.ty - dir.dy * 2);
      }
      case 'surround': {
        // 主人公のまわりに、等間隔で散らばる（0 番は背中側。3 人組なら三方から、2 人組なら前後から）
        const ring = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];
        const base = Math.max(0, ring.findIndex(([x, y]) => x === Math.sign(dir.dx) && y === Math.sign(dir.dy)));
        const k = (base + 4 + Math.round((role * 8) / E.members.length)) % 8;
        return go(hero.tx + ring[k][0], hero.ty + ring[k][1]);
      }
      case 'crowd': {
        // 相方が主人公のとなりにいれば、相方と並んで、すきまなく押しよせる（相方のとなりで、主人公のとなりのマスへ）
        if (chebyshev(mate.tx, mate.ty, hero.tx, hero.ty) > 1) return false;
        let best = null;
        let bd = 1e9;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const x = hero.tx + dx;
          const y = hero.ty + dy;
          if (!ex.map.isWalkable(x, y) || ex.unitAt(x, y)) continue;
          const s2 = chebyshev(x, y, mate.tx, mate.ty) * 10 + chebyshev(x, y, e.tx, e.ty);
          if (s2 < bd) { bd = s2; best = { x, y }; }
        }
        return best ? ex.stepTowardTile(e, best.x, best.y) : false;
      }
      default:
        return false;
    }
  },

  /** (x, y) か、そのいちばん近い歩ける床 */
  nearestFloor(x, y) {
    const map = this.exp.map;
    for (let r = 0; r <= 2; r++) {
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        if (map.isWalkable(x + dx, y + dy)) return { x: x + dx, y: y + dy };
      }
    }
    return null;
  }
};
