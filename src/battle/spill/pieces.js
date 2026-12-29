// File: src/battle/spill/pieces.js
// 経験値のほかに、こぼれる物：能力・スキル・勇者のウェブの点
import { isSpillSkill } from '../../data/spillSkills.js';
import { isIndirect } from '../../data/indirectSkills.js';
import { webSpillSkills, webSpillAdd, treeLap, lapsDone } from '../skillTree.js';
import { S, flag, ownedHeroNodes, ALL_STAT_KINDS, SPILL_LOOK } from './common.js';
import { RUN_SKILLS_BY_ID } from '../../data/runSkills.js';
import { RARE_SKILLS } from '../../data/rareSkills.js';
import { rareOwned } from '../rareSkill.js';
import { heroSpillLocked } from '../heroUps.js';
import { trainLv, TRAIN_PARTS, setTrainLv } from '../heroTrain.js';
import { ATTRS } from '../../data/enemies.js';
import { heroNodeDef, heroWebView, heroNodeColor } from '../heroWeb.js';
import { tentacleOf } from '../../data/tentacles.js';
import { charmAttrsOf } from '../../data/charmAttrs.js';
import { pick } from '../../core/util.js';

export const spillPieceMethods = {
  /** こぼれ技か（数値で決まっているもの・こぼれ拘束・ウェブの外周でこぼれ技になったもの） */
  spillSkillOf(e, skillId) {
    if (!skillId || isIndirect(skillId)) return false;   // 直接は攻めない技は、こぼさせない（2026-12-29）
    if (this.bodyBurstSpill?.(e)) return true;   // はち切れたあと（2026-12-01。combatBigBody.js）：どの技もこぼれ技
    if (isSpillSkill(skillId)) return true;
    return Boolean(e?.speciesId && webSpillSkills(this.p, e.speciesId, this.B).has(skillId));
  },

  /** ウェブの外周「こぼし上手」：こぼれる量の上乗せ（端数は確率） */
  spillWebAdd(e) {
    const a = e?.speciesId ? webSpillAdd(this.p, e.speciesId, this.B) : 0;
    return Math.floor(a) + (Math.random() < a - Math.floor(a) ? 1 : 0);
  },

  /** こぼれ技が連鎖しているあいだ：こぼれ技を選びやすい（×1 + weightPer × 連鎖） */
  spillChainWeights(e, actions) {
    const K = S(this).spillSkill;
    const chain = this.spillChainNow();
    if (!K) return;
    // 続けて使うと決めた子（2026-12-06。spillRepeatPlan）：その技が届くなら、その技だけ（1 回きり）
    const R = e.spillRepeat;
    if (R) {
      e.spillRepeat = null;
      const hit = (this.exp.turnCount ?? 0) - R.turn <= 2 ? actions.find((a) => a.skillId === R.skillId) : null;
      if (hit) {
        const total = actions.reduce((s, a) => s + (a.weight > 0 ? a.weight : 0), 0);
        for (const a of actions) if (a !== hit) a.weight = 0;
        hit.weight = Math.max(1, total);
        return;
      }
    }
    if (chain <= 0) return;
    for (const a of actions) if (a.skillId && this.spillSkillOf(e, a.skillId)) a.weight *= 1 + (K.weightPer ?? 0) * chain;
  },

  /**
   * 倒れた（2026-11-29。combatDefeat.defeatHarvest から）：床にまき散らした経験値を、まわりの子が回収していく。
   *   近い子から、いちばん近い雫へ。tickSec ごとに perTick 粒。ゴクッの音は gulpEvery 粒に 1 回（うるさくならないように）
   * @returns {number} 回収にかかる秒数
   */
  spillHarvest(units) {
    const H = S(this).harvest ?? { range: 12, tickSec: 0.18, perTick: 2, gulpEvery: 3 };
    const girls = (units ?? []).filter((u) => u && u.kind === 'enemy' && u.hp > 0 && this.exp.units.includes(u));
    const pool = this.spills().filter((s) => girls.some((u) => Math.max(Math.abs(u.tx - s.x), Math.abs(u.ty - s.y)) <= H.range));
    if (!girls.length || !pool.length) return 0;
    const ticks = Math.ceil(pool.length / H.perTick);
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.emit('se', { id: 'girlMock', gain: 0.85, params: { k: 0.6 } });   // 2026-12-07：音の足りなかった場面
    this.fx({ type: 'callout', delay: 0.3, x: hb.x, y: this.head(hero).y - 160, text: `まき散らした経験値を、${girls.length} 人が回収していく……`, color: '#ff7ab8', size: 22, life: 2.4, wobble: 0.05 });
    this.emit('log', 'girlNote', { text: `倒れたまわりで、まき散らした経験値（${pool.length} つ）を、${girls.map((u) => u.name).join('・')}が回収していく……` });
    let k = 0;
    for (let t = 0; t < ticks; t++) {
      this.later(0.6 + t * H.tickSec, () => {
        for (let j = 0; j < H.perTick; j++) {
          const list = this.spills();
          const live = girls.filter((u) => this.exp.units.includes(u));
          if (!list.length || !live.length) return;
          // いちばん近い子と雫の組
          let best = null;
          for (const s of list) for (const u of live) {
            const d = Math.max(Math.abs(u.tx - s.x), Math.abs(u.ty - s.y));
            if (d <= H.range && (!best || d < best.d)) best = { s, u, d };
          }
          if (!best) return;
          k += 1;
          this.spillGulpQuiet = k % (H.gulpEvery ?? 3) !== 1;   // ゴクッは、何粒かに 1 回
          this.spillPick(best.u, best.s);
          this.spillGulpQuiet = false;
        }
      });
    }
    return 0.6 + ticks * H.tickSec;
  },

  /**
   * スキルかノードがひとつこぼれる（その階で perFloor まで）。どちらを持っているかで選ぶ（両方なら、くじ）
   * @returns {object|null} 床に落ちたもの
   */
  //   force：その階の上限（perFloor）を越えても、こぼす（こぼれ連鎖の大技・こぼれ拘束）。nodeOnly：スキルウェブのノードだけ
  spillPiece(e, t, { force = false, nodeOnly = false } = {}) {
    const C = S(this).web;
    const run = this.save.currentRun;
    const key = this.floorKey();
    if (!t) return null;
    if (run.spillWebFloor?.key !== key) run.spillWebFloor = { key, n: 0 };
    if (!force && run.spillWebFloor.n >= C.perFloor + (flag(this, 'blessing') ? 1 : 0)) return null;
    if (nodeOnly) {
      const ns = ownedHeroNodes(this.p);
      if (!ns.length) return null;
      const s = this.spillNode(ns[Math.floor(Math.random() * ns.length)], t);
      run.spillWebFloor.n += 1;
      this.spillFlowFx(this.body(this.exp.hero), t, s.kind, 0.35);
      return s;
    }
    const skills = Object.entries(run.runSkills ?? {}).filter(([id, lv]) => lv > (RUN_SKILLS_BY_ID[id]?.weapon ? 1 : 0)).map(([id]) => id).filter((id) => RUN_SKILLS_BY_ID[id]?.active);   // レリックの技能はこぼれない   // 武器技は Lv1 より下がらない
    const nodes = ownedHeroNodes(this.p);
    const rares = Object.keys(RARE_SKILLS).filter((id) => rareOwned(this.p, id));   // 2026-11-29：開いたレアスキルも、まれにこぼれる
    const pickSkill = skills.length && (!nodes.length || Math.random() < C.skillShare);
    let s = null;
    if (rares.length && Math.random() < (C.rareShare ?? 0)) s = this.spillRare(rares[Math.floor(Math.random() * rares.length)], t);
    else if (pickSkill) s = this.spillSkill(skills[Math.floor(Math.random() * skills.length)], t);
    else if (nodes.length) s = this.spillNode(nodes[Math.floor(Math.random() * nodes.length)], t);
    if (!s) return null;
    run.spillWebFloor.n += 1;
    this.spillFlowFx(this.body(this.exp.hero), t, s.kind, 0.35);
    return s;
  },

  /**
   * 能力がこぼれる（2026-11-29。spillFrom から。balance.girls.soleImp.spill.stat[kind]）：
   *   rp：雪辱ポイント／mpMax：鍛えた我慢の最大値（段）／guard：鍛えた部位への抵抗（段。持っている部位から 1 つ）
   *   経験値がこぼれた回の chance（とどめのドレインのまき散らしは quietChance）で、いまの量の rate（最低 min）が、ひとかたまりで床に落ちる。
   *   1 つの階で perFloor 回まで（種類ごと）。踏めば拾い戻せる。女の子に拾われると、なくなる（その子が育つ）。拾われなければ、階を移ると戻る。
   *   勇者のウェブ「こぼれぬ器」があれば、こぼれない
   */
  spillStatTry(kind, quiet = false, near = false) {
    const R = S(this).stat?.[kind];
    const p = this.p;
    if (!R || heroSpillLocked(this.save)) return null;
    // いまの量（無ければ、こぼれない）
    let attr = null;
    let have = 0;
    if (kind === 'rp') have = p.rp ?? 0;
    else if (kind === 'mpMax') have = trainLv(p, 'maxMp');
    else {
      const parts = TRAIN_PARTS.filter((a) => trainLv(p, `guard.${a}`) > 0);
      if (!parts.length) return null;
      attr = parts[Math.floor(Math.random() * parts.length)];
      have = trainLv(p, `guard.${attr}`);
    }
    if (have <= 0) return null;
    const run = this.save.currentRun;
    const key = this.floorKey();
    if (run.spillStatFloor?.key !== key) run.spillStatFloor = { key, n: {} };
    if ((run.spillStatFloor.n[kind] ?? 0) >= R.perFloor) return null;
    if (Math.random() >= (quiet ? R.quietChance ?? R.chance : R.chance)) return null;
    const amt = Math.min(have, Math.max(R.min, Math.round(have * R.rate)));
    const s = this.spillStatDrop(kind, attr, amt, { quiet, near });
    if (s) run.spillStatFloor.n[kind] = (run.spillStatFloor.n[kind] ?? 0) + 1;
    return s;
  },

  /**
   * 能力を amt だけ減らして、ひとかたまりで床に落とす（2026-11-30。spillStatTry・搾り出し から）。確率や、階ごとの上限は見ない
   * @returns {object|null} 床に落ちた雫
   */
  spillStatDrop(kind, attr, amt, { quiet = false, near = false } = {}) {
    const p = this.p;
    if (!(amt > 0)) return null;
    const t = this.spillTiles(1, near)[0];
    if (!t) return null;
    this.spillStatTake(kind, attr, amt);
    const id = `${kind}${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;
    const name = this.spillStatName(kind, attr, amt);
    const s = { x: t.x, y: t.y, kind, id, attr, name, amt, born: this.exp.turnCount, seed: Math.random() * 10 };
    this.spills().push(s);
    (p.spillStatPending ??= []).push({ id, kind, attr, amt });
    this.spillFlowFx(this.body(this.exp.hero), t, kind, 0.3);
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const tail = kind === 'rp' ? '悔しさまで、こぼれた' : kind === 'mpMax' ? 'こらえる力まで、こぼれた' : kind === 'resist' ? '耐える力まで、こぼれた' : '守りまで、こぼれた';
    // 2026-12-02：量はアイコンつきのポップアップ（右）で出すので、ここは一言だけ・主人公の左に（同じ所に出て、ポップアップを隠していた）
    this.fx({ type: 'callout', delay: 0.45 + 0.25 * ALL_STAT_KINDS.indexOf(kind), x: hb.x - 150, y: this.head(hero).y - 40 - 34 * ALL_STAT_KINDS.indexOf(kind), text: tail, color: SPILL_LOOK[kind].color, size: quiet ? 15 : 17, wobble: 0.06, life: 2.0 });
    this.emit('se', { id: 'spillNode', delay: 0.3, gain: 0.8 });
    this.emit('log', 'girlNote', { text: `${name}がこぼれた（踏めば拾い戻せる。女の子に拾われると、なくなる。拾われなければ、階を移ると戻る）` });
    this.emit('persist');
    return s;
  },

  /** こぼれた能力の名前（「雪辱ポイント -60」「我慢の最大値 -120」「口への抵抗 -6%」） */
  spillStatName(kind, attr, amt) {
    const T = this.B.heroTrain ?? {};
    if (kind === 'rp') return `雪辱ポイント -${amt}`;
    if (kind === 'mpMax') return `我慢の最大値 -${amt * (T.maxMp?.per ?? 1)}`;
    if (kind === 'resist') return `${ATTRS[attr]?.label ?? attr}の耐性 -${amt}`;
    return `${ATTRS[attr]?.label ?? attr}への抵抗 -${amt * (T.guard?.per ?? 1)}%`;
  },

  /** 能力を、こぼした分だけ減らす（mpMax は、いまの我慢の最大値にもすぐ効く） */
  spillStatTake(kind, attr, amt) {
    const p = this.p;
    const T = this.B.heroTrain ?? {};
    if (kind === 'rp') { p.rp = Math.max(0, (p.rp ?? 0) - amt); this.lossPopup?.('rp', amt); }
    else if (kind === 'mpMax') { setTrainLv(p, 'maxMp', trainLv(p, 'maxMp') - amt); this.eco?.applyBaseStats?.(); this.lossPopup?.('maxMp', amt * (T.maxMp?.per ?? 1)); }
    else if (kind === 'resist') { p.resistances ??= {}; p.resistances[attr] = Math.max(this.B.resist?.floor ?? -100, (p.resistances[attr] ?? 0) - amt); this.lossPopup?.('resist', amt, { attr }); }
    else { setTrainLv(p, `guard.${attr}`, trainLv(p, `guard.${attr}`) - amt); this.lossPopup?.('guard', amt * (T.guard?.per ?? 1), { attr }); }
  },

  /** こぼれた能力が、主人公に戻る（拾い戻した・階を移った） */
  spillStatGive(kind, attr, amt) {
    const p = this.p;
    if (kind === 'rp') p.rp = (p.rp ?? 0) + amt;
    else if (kind === 'mpMax') { setTrainLv(p, 'maxMp', trainLv(p, 'maxMp') + amt); this.eco?.applyBaseStats?.(); }
    else if (kind === 'resist') { p.resistances ??= {}; p.resistances[attr] = Math.min(this.B.resist?.cap ?? 100, (p.resistances[attr] ?? 0) + amt); }
    else setTrainLv(p, `guard.${attr}`, trainLv(p, `guard.${attr}`) + amt);
  },

  /** スキルが 1 段こぼれる（1 段なら、なくなる） */
  spillSkill(id, t) {
    const run = this.save.currentRun;
    const lv = run.runSkills[id];
    if (lv <= 1) {
      delete run.runSkills[id];
      run.skillSlots = (run.skillSlots ?? []).filter((x) => x !== id);
    } else run.runSkills[id] = lv - 1;
    const name = RUN_SKILLS_BY_ID[id]?.name ?? id;
    const s = { x: t.x, y: t.y, kind: 'skill', id, name, born: this.exp.turnCount, seed: Math.random() * 10 };
    this.spills().push(s);
    (run.spillPending ??= []).push({ kind: 'skill', id });
    this.spillPieceFx('skill', `スキル「${name}」がこぼれた！`);
    this.emit('log', 'girlNote', { text: `踏みこぼし：スキル「${name}」がこぼれた（踏めば拾い戻せる。女の子に拾われると、なくなる。拾われなければ、階を移ると戻る）` });
    return s;
  },

  /**
   * スキルウェブのノードを閉じる（拠点の強化の段を下げる）。戻すための prev を返す。閉じられなければ null
   *   o.mode・o.by（2026-12-11）：左に出る「自分のウェブが無くなった」演出の形と、相手。
   *   spill こぼれた・absorb 吸われた・rewrite 書き換えられた
   */
  closeHeroNode(id, o = {}) {
    const p = this.p;
    const def = heroNodeDef(id);
    if (!def?.ups) return null;
    const before = heroWebView(p);
    const prev = {};
    p.baseUpgrades ??= {};
    for (const [up, lv] of Object.entries(def.ups)) {
      prev[up] = p.baseUpgrades[up] ?? 0;
      const next = Math.min(prev[up], lv - 1);
      p.baseUpgrades[up] = next;
      if (up === 'maxMp') { this.hs.maxMp = Math.max(1, this.hs.maxMp - (prev[up] - next) * this.B.baseUpgradeValues.maxMp); this.hs.mp = Math.min(this.hs.mp, this.hs.maxMp); this.lossPopup?.('maxMp', (prev[up] - next) * this.B.baseUpgradeValues.maxMp, { delay: 0.5 }); }
    }
    this.heroWebLoss([id], before, o.mode ?? 'spill', o.by ?? null);
    return prev;
  },

  /** 自分のウェブが無くなった：左の演出へ（by：その子。色と名前。force：回想の中でも見せる＝技の回想 battle/fxLab.js。2026-12-18） */
  heroWebLoss(ids, before, mode, by = null, { force = false } = {}) {
    if (this.save.sandboxBackup && !force) return;
    const names = ids.map((id) => heroNodeDef(id)?.name ?? (id.startsWith('r:') ? RARE_SKILLS[id.slice(2)]?.name : null)).filter(Boolean);
    // 2026-12-13：搾る部位：吸った子のチャームポイント（しっぽの子は口）。こぼれた（相手のいない）ときは、拘束している子（正面 → 後ろ → 横）・シーンの主役
    const lead = by ? null : this.squeezeLead?.();
    const who = by ?? lead?.unit ?? null;
    const part = who ? (tentacleOf(who.speciesId) ? 'mouth' : [charmAttrsOf(who.speciesId)?.[0]].find((a) => a && a !== 'all' && ATTRS[a]) ?? 'bust') : null;
    this.emit('heroWebLoss', { ids, before, mode, names, part, partColor: who ? this.theme(who)?.main ?? '#ff4fa3' : null, by: by ? { name: by.name, color: this.theme(by)?.main ?? '#ff4fa3', speciesId: by.speciesId } : null });
  },

  /** スキルウェブのノードがひとつこぼれる（そのノードは閉じる） */
  spillNode(id, t) {
    const def = heroNodeDef(id);
    const prev = this.closeHeroNode(id);
    const s = { x: t.x, y: t.y, kind: 'node', id, name: def.name, color: heroNodeColor(id), prev, born: this.exp.turnCount, seed: Math.random() * 10 };   // color：ノードの色分け（2026-12-16）
    this.spills().push(s);
    (this.p.spillNodePending ??= []).push({ id, prev });
    this.spillNodeBatchFx(def.name);   // 2026-12-13：同じときにこぼれた分は、知らせを 1 つに
    this.spillNodeFlightFx(t);
    return s;
  },

  /**
   * レアスキルがこぼれる（2026-11-29）：勇者のウェブのレアスキルが閉じて、床に落ちる。
   *   踏めば拾い戻せる。女の子に拾われると、もう戻らない（ウェブで開き直す）。その子のスキルウェブが 1 周分進む。拾われなければ、階を移ると戻る
   */
  spillRare(id, t) {
    const p = this.p;
    const def = RARE_SKILLS[id];
    const wasEquipped = p.rareEquip === id;
    const before = heroWebView(p);
    p.rareSkills[id] = false;
    this.heroWebLoss([`r:${id}`], before, 'spill');
    if (wasEquipped) p.rareEquip = null;
    const s = { x: t.x, y: t.y, kind: 'rare', id, name: def.name, equipped: wasEquipped, born: this.exp.turnCount, seed: Math.random() * 10 };
    this.spills().push(s);
    (p.spillRarePending ??= []).push({ id, equipped: wasEquipped });
    this.spillRareFx(t, def.name);
    this.emit('log', 'girlNote', { text: `レアスキル「${def.name}」がこぼれた！（踏めば拾い戻せる。女の子に拾われると、もう戻らない。拾った子のウェブが 1 周分進む。拾われなければ、階を移ると戻る）` });
    return s;
  },

  /**
   * ノードがこぼれた（2026-12-11）：胸から、ウェブのかけらが糸を引きちぎって飛び出し、弧を描いて床へ落ちる。
   *   胸のところで糸がはじけ（細い光の線が四方へ）、落ちた所に水色の輪と、くもの巣の紋がひろがる
   */
  spillNodeFlightFx(t) {
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const chest = { x: hb.x, y: hb.y - 34 };
    const to = this.spot(t.x, t.y);
    const T = this.B.tile.size;
    const COL = ['#7fd8ff', '#ffffff', '#ff2a3d'];
    this.fx({ type: 'burst', delay: 0.2, x: chest.x, y: chest.y, shapes: ['heartLine', 'dot', 'star'], colors: COL, count: 22, speed: [120, 260], size: [3, 8], life: 0.6, gravity: 120, glow: true });   // 糸がはじける
    this.fx({ type: 'ring', delay: 0.2, x: chest.x, y: chest.y, r: 46, color: '#7fd8ff', width: 4, alpha: 0.95, life: 0.45 });
    this.fx({ type: 'flow', delay: 0.28, from: chest, to: { x: to.x, y: to.y - 8 }, shapes: ['star', 'dot', 'heart'], colors: COL, count: 16, size: [3, 8], life: 0.55, arc: 110, spread: 10, glow: true });   // 弧を描いて床へ
    this.fx({ type: 'beam', delay: 0.3, from: chest, to: { x: to.x, y: to.y - 8 }, color: '#7fd8ff', width: 5, life: 0.45 });   // ちぎれた糸のなごり
    this.fx({ type: 'ring', delay: 0.82, x: to.x, y: to.y + 6, r: 44, squash: 0.45, color: '#7fd8ff', width: 5, alpha: 0.95, life: 0.6 });
    this.fx({ type: 'ring', delay: 0.95, x: to.x, y: to.y + 6, r: 70, squash: 0.45, color: '#ffffff', width: 2, alpha: 0.7, life: 0.7 });
    this.fx({ type: 'glyph', delay: 0.85, x: to.x, y: to.y + 6, style: 'heart', color: '#7fd8ff', sub: '#ff2a3d', r: 52, life: 1.4, spin: 1.5 });
    this.fx({ type: 'tileMark', delay: 0.85, x: to.x, y: to.y + 4, size: T * 1.2, color: '#7fd8ff', alpha: 0.9, life: 2.6 });
    this.fx({ type: 'burst', delay: 0.85, x: to.x, y: to.y - 6, shapes: ['star', 'dot'], colors: ['#7fd8ff', '#ffffff'], count: 18, speed: [50, 150], size: [3, 6], life: 0.8, gravity: -60, glow: true });
  },

  /** レアスキルがこぼれた：虹色の光の柱・画面のふち・大きな文字・重い鈴 */
  spillRareFx(t, name) {
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const T = this.B.tile.size;
    const to = this.spot(t.x, t.y);
    const RAINBOW = ['#7ff0ff', '#ffd36b', '#ff8fe0', '#b8a8ff', '#9fffb8'];
    this.fx({ type: 'wash', delay: 0.2, color: '#7ff0ff', alpha: 0.35, mode: 'full', life: 1.6, inSec: 0.05 });
    this.fx({ type: 'flash', delay: 0.2, color: '#ffffff', alpha: 0.4, life: 0.3 });
    this.fx({ type: 'beam', delay: 0.3, from: { x: hb.x, y: hb.y - 30 }, to, color: '#7ff0ff', width: 18, life: 0.9 });
    for (let k = 0; k < 3; k++) this.fx({ type: 'ring', delay: 0.6 + k * 0.18, x: to.x, y: to.y + 6, r: 50 + k * 30, squash: 0.45, color: RAINBOW[k], width: 6, alpha: 0.95, life: 0.8 });
    this.fx({ type: 'burst', delay: 0.6, x: to.x, y: to.y - 10, shapes: ['star', 'heart', 'dot'], colors: RAINBOW, count: 46, speed: [80, 300], size: [4, 11], life: 1.3, gravity: -40, glow: true });
    this.fx({ type: 'tileMark', delay: 0.6, x: to.x, y: to.y + 4, size: T * 1.4, color: '#7ff0ff', alpha: 1, life: 3.5 });
    this.fx({ type: 'callout', delay: 0.4, x: hb.x, y: this.head(hero).y - 170, text: `◆ レアスキル「${name}」がこぼれた！ ◆`, color: '#7ff0ff', size: 32, wobble: 0.12, life: 3.0 });
    this.fx({ type: 'callout', delay: 1.1, x: hb.x, y: this.head(hero).y - 132, text: '女の子に拾われたら、もう戻らない……', color: '#ffd6ec', size: 18, life: 2.6 });
    this.fx({ type: 'shake', delay: 0.4, power: 1.6 });
    this.emit('se', { id: 'spillNode', delay: 0.3, gain: 1.3 });
    this.emit('se', { id: 'ultimateCharge', delay: 0.5, gain: 0.8 });
  },

  /** レアスキルを女の子に拾われた：その子のスキルウェブが 1 周分進む（3 つのゾーンすべてに、いまの周 1 周分の点） */
  spillRareTaken(u, s) {
    const B = this.B;
    const lap = treeLap(this.p, u.speciesId, B);
    const total = B.skillTree.stageNeed.reduce((a, b) => a + b, 0) * (B.skillTree.laps?.needMul?.[lap - 1] ?? 1);
    this.treeGain(u, { charm: total, cruel: total, tease: total }, u);
    const to = this.body(u);
    const th = this.theme(u);
    const RAINBOW = ['#7ff0ff', '#ffd36b', '#ff8fe0', '#b8a8ff', '#9fffb8'];
    this.fx({ type: 'wash', color: th.main, alpha: 0.4, mode: 'full', life: 1.8, inSec: 0.1 });
    this.fx({ type: 'beam', from: { x: to.x, y: to.y + 20 }, to: { x: to.x, y: to.y - 260 }, color: '#ffd36b', width: 26, life: 1.4 });
    for (let k = 0; k < 4; k++) this.fx({ type: 'ring', delay: k * 0.15, x: to.x, y: to.y - 20, r: 60 + k * 40, color: RAINBOW[k], width: 7, alpha: 0.95, life: 0.9 });
    this.fx({ type: 'burst', x: to.x, y: this.head(u).y, shapes: ['star', 'heart'], colors: RAINBOW, count: 50, speed: [100, 320], size: [5, 12], life: 1.4, gravity: -60, glow: true });
    this.fx({ type: 'callout', delay: 0.2, x: to.x, y: this.head(u).y - 70, text: `レアスキル「${s.name}」を、飲み込まれた……`, color: '#7ff0ff', size: 26, life: 2.8, wobble: 0.1 });
    const done = lapsDone(this.p, u.speciesId, B);
    this.fx({ type: 'callout', delay: 0.9, x: to.x, y: this.head(u).y - 38, text: `${u.name}のウェブが、1 周分進んだ（${done} 周 回り終えた）`, color: '#ffd36b', size: 20, life: 2.8 });
    this.fx({ type: 'shake', power: 1.4 });
    this.emit('se', { id: 'ultimateBoom', gain: 0.9 });
    this.speak(u, pick(['これ、すっごく大事なものだったんでしょ？ ……もう、わたしのだよ♡', 'こんなにきれいなの、こぼしちゃうんだ……返さないよ', '飲みこんじゃった。あなたの切り札、わたしが使ってあげる']));
    this.emit('log', 'girlNote', { text: `${u.name}が、こぼれたレアスキル「${s.name}」を拾った（もう戻らない。勇者のウェブで開き直す）。${u.name}のウェブが 1 周分進んだ` });
  },

  /** スキル・ノードがこぼれた：大きく知らせる（画面のふち・文字・その種類の音） */
  /** スキルウェブのノードがこぼれた知らせ：同じときに 2 つ以上こぼれたら、まとめて 1 つ（2026-12-13） */
  spillNodeBatchFx(name) {
    const b = (this.nodeSpillBatch ??= { names: [], armed: false });
    b.names.push(name);
    if (b.armed) return;
    b.armed = true;
    this.later(0.05, () => {
      const names = b.names.splice(0);
      b.armed = false;
      if (!names.length) return;
      const list = names.map((nm) => `「${nm}」`).join('');
      this.emit('log', 'girlNote', { text: `踏みこぼし：勇者のウェブのノード${list}${names.length > 1 ? `（${names.length} つ）` : ''}がこぼれて、閉じた（踏めば拾い戻せる。女の子に拾われると、なくなる。拾われなければ、階を移ると戻る）` });
      this.spillPieceFx('node', names.length > 1 ? `勇者のウェブのノードが ${names.length} つ、こぼれた！` : `ノード「${names[0]}」がこぼれた！`);
    });
  },

  spillPieceFx(kind, text) {
    const L = SPILL_LOOK[kind];
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.fx({ type: 'wash', delay: 0.3, color: L.color, alpha: 0.3, mode: 'edge', life: 1.4, inSec: 0.05 });
    this.fx({ type: 'flash', delay: 0.3, color: '#ffffff', alpha: 0.25, life: 0.25 });
    this.fx({ type: 'callout', delay: 0.35, x: hb.x, y: this.head(hero).y - 120, text, color: L.color, size: 20, wobble: 0.08, life: 2.2 });   // 2026-12-13：小さく・揺らさない
    this.emit('se', { id: kind === 'skill' ? 'spillSkill' : 'spillNode', delay: 0.3, gain: 1.1 });
  },

  /** 拾えない雫か（たくし上げのメイドの、太ももの間。持ち主が倒れたら、ふつうの雫） */
  spillLocked(s) {
    if (s?.lockedBy == null) return false;
    if (this.exp.units.some((u) => u.id === s.lockedBy && u.hp > 0)) return true;
    s.lockedBy = null;
    return false;
  }
};
