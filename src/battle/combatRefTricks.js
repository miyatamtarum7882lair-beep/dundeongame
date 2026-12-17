// File: src/battle/combatRefTricks.js
// Combat のメソッド群：新しい参考資料からのしかけ（2026-12-12。data/refTricks.js・docs/girls/ref-tricks.md）。数値は balance の refTricks
//   A いやな予感の誘い と 誓いの契約：弱った強い子（エリート・召喚の子）が「好きになっちゃった」。とどめ／キス。
//     キス＝契約（この冒険のあいだ）。階ごとに、その子が命令しに来る（お金・我慢・耐性・ひざまずく）。断ると契約違反で、その子の部位に弱い。
//     契約が 3 つ重なると、ずっと消えない「契約した子の部位に逆らえない」
//   C 「イけ／イクな」二人のささやき（台詞だけ）：二人以上に拘束されているとき、左の子は「負けるな」、右の子は「出しちゃえ」。果てると「せっかく応援したのに」
//   D おあずけ（鍵）：支配的な子の技で、鍵をかけられる。鍵のあいだは、拘束されても果てられない（濃さだけが溜まる）。
//     鍵の持ち主の「開けてほしい？」：受けると、溜まったぶん一気に吸われる。断ると禁断症状（その階のあいだ、我慢の最大値が下がる）。
//     開けてもらったら、次の階から、その子が貢ぎ物をねだりに来る（お金 → 装備 → 土下座 → レベル）
//     ずっと果てられない、を作らない：鍵は ①決まったターンで切れる ②階を移ると切れる ③持ち主が倒れる・いなくなると切れる
//       ④負け・冒険の終わりで切れる ⑤拘束の中で我慢が底についたまま releaseSec 秒たつと、その子が開ける（そのまま果てる）。
//       mpFloor は lockOn()（副作用なしの判定）だけを見るので、片付けが遅れても、切れた鍵が床を上げつづけることはない
//   F 慣れきった子のあしらい（何度も果てさせた子は、もがく・断るたびに雑にあしらい、抜け出しにくい）・搾りの時間（予告して ×1.5）・
//     スイッチ（同じ部位で何度も果てると、その部位に触れられただけで我慢がもれる）・部位ごとに吸うもの（キス＝技の封印、しっぽ＝レベル。「捕食中」の札）
import { chebyshev } from '../dungeon/gridMath.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { SKILL_DEFS } from '../data/skills.js';
import { SUMMON_TABLE } from '../data/summonGirls.js';
import { GEAR_BY_GIRL } from '../data/forcedGear.js';
import { levelTransfer } from './girls/summon/index.js';
import { PACT, PACT_ORDERS, PACT_BREACH, PACT_SLAVE, CHEER, LOCK, TRIBUTE, TRIBUTE_REFUSE, VETERAN, MILK_TIME, SWITCH_PART, SWITCH_ON, PREY } from '../data/refTricks.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const alive = (c, u) => Boolean(u && u.kind === 'enemy' && u.hp > 0 && c.exp?.units.includes(u));
const R = (c) => c.B.refTricks ?? {};
const turnOf = (c) => c.exp?.turnCount ?? 0;
const bindSkillOf = (u) => (ENEMIES_BY_ID[u?.speciesId]?.bindSkills ?? []).find((id) => SKILL_DEFS[id]) ?? null;
const partOf = (a) => SWITCH_PART[a] ?? 'その部位';

/** このしかけの誘い（combatChoice：前置きで振り払っても、断ったことにする） */
export const REF_ASKS = new Set(['pactAsk', 'pactOrder', 'lockAsk', 'lockTribute']);

export const refTricksMethods = {
  refBusy() {
    return Boolean(this.bound || this.solo || this.defeated || this.choice || this.encore || this.climax?.isClimax?.() || this.exp?.arena);
  },

  refAttrOf(u) {
    return this.attrOf?.(u.speciesId) ?? ENEMIES_BY_ID[u.speciesId]?.attr ?? 'bust';
  },

  refNote(u, text, color = null, size = 18, life = 2.0) {
    const hero = this.exp.hero;
    const at = u && this.exp.units.includes(u) ? u : hero;
    this.fx({ type: 'callout', x: this.body(at).x, y: this.head(at).y - 96, text, color: color ?? (u ? this.theme(u).main : '#ff7ab8'), size, life, wobble: 0.04 });
  },

  // ================= 階の始め（combatFloor.floorStart から） =================
  refFloorStart() {
    const hs = this.hs;
    if (hs.lockMpCut > 0) { hs.maxMp += hs.lockMpCut; hs.lockMpCut = 0; }   // 禁断症状は、その階だけ
    this.lock = null;   // 鍵は、階をまたがない
    this.lockFloorUsed = 0;
    this.envoy = null;
    const ex = this.exp;
    if (!ex || ex.arena) return;
    const run = this.save.currentRun;
    const f = run.floor ?? 1;
    // 1 つの階に、会いに来るのは 1 人：鍵を開けてもらった子の貢ぎ物 → 契約の子の命令
    if (run.lockTribute && (run.lockTribute.floor ?? 0) < f) this.envoySpawn('tribute', run.lockTribute);
    else if (run.pacts?.length) this.envoySpawn('pact', pick(run.pacts));
  },

  /** 契約の子・鍵の持ち主が、主人公のもとへ会いに来る */
  envoySpawn(kind, info) {
    const ex = this.exp;
    if (!info?.sp || !ENEMIES_BY_ID[info.sp] || !ex.spawnEnemy) return null;
    const c = this.summonCell?.(4, 7) ?? this.summonCell?.(3, 12);
    if (!c) return null;
    const girls = ex.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && u.decoyOf == null);
    const lv = Math.max(info.level ?? 1, ...girls.map((u) => u.level ?? 1));
    const u = ex.spawnEnemy(info.sp, c.x, c.y, lv);
    if (!u) return null;
    u.refEnvoy = kind;
    u.pactAsked = true;
    u.surrenderDone = true;
    u.lured = true;
    u.noticed = true;
    this.envoy = { id: u.id, kind, info, turns: 0 };
    const rp = this.spot?.(u.tx, u.ty) ?? this.body(u);
    const th = this.theme(u);
    this.fx({ type: 'glyph', x: rp.x, y: rp.y + 30, style: 'heart', color: th.main, sub: '#ffd36b', r: 80, life: 1.8, spin: 2 });
    this.fx({ type: 'burst', x: rp.x, y: rp.y - 20, shapes: ['heart', 'heartLine'], colors: [th.main, '#ffd6ec'], count: 18, speed: [60, 160], size: [4, 8], life: 0.9, glow: true });
    this.emit('se', { id: 'temptPrelude', tx: u.tx, ty: u.ty });
    this.emit('log', 'girlNote', { text: kind === 'pact' ? `契約した${u.name}が、命令しに来た……` : `鍵を開けてくれた${u.name}が、会いに来た……貢ぎ物を、ねだりに` });
    ex.refresh?.();
    return u;
  },

  envoyUnit() {
    const v = this.envoy;
    return v ? this.exp.units.find((u) => u.id === v.id && u.hp > 0) ?? null : null;
  },

  envoyLeave(u, line = null) {
    this.envoy = null;
    if (!alive(this, u)) return;
    u.refLeaving = true;   // 2026-12-12：去るまでのあいだも、襲わない（前は、ふつうの子に戻って拘束・弾をしてきた）。拘束中なら、ターンの終わりに去る
    if (line) this.speak(u, line);
    this.later?.(line ? 1.2 : 0, () => {
      if (!alive(this, u) || this.bound?.binders?.some((b) => b.unit === u)) return;
      this.fx({ type: 'poof', x: this.body(u).x, y: this.body(u).y });
      this.exp.removeUnit(u);
      this.exp.refresh?.();
    });
  },

  // ================= 敵の番（exploration.actEnemy から）。動いたら true =================
  refAct(e, boundPhase = false) {
    if (!e || e.kind !== 'enemy' || this.defeated || this.exp?.arena) return false;
    const ex = this.exp;
    const d = chebyshev(e.tx, e.ty, ex.hero.tx, ex.hero.ty);
    // 会いに来た子：襲わない（ほかの子の拘束にも加わらない）。となりまで来て、命令する／ねだる
    if (e.refLeaving || e.pactLeaving) return true;   // 去っていく子：何もしない（2026-12-12）
    if (this.envoy?.id === e.id) {
      if (boundPhase || this.bound || this.solo) return true;
      if (d > 1) { ex.stepToward(e); return true; }
      // 誘いを出せない（その種族がすねている など）：待たずに去る
      if (!this.refBusy() && this.stage.canStart('choice') && !this.envoyAsk(e) && !this.choice) this.envoyLeave(e, pick(['ふうん……今日は、いいや♡', 'やっぱり、またにするね。……覚えておいて', '今日は顔を見に来ただけ。……ふふ、残念そう', 'お願いは、次の階まで取っておくね']));
      return true;
    }
    if (boundPhase) return false;
    // 鍵の持ち主：拘束の外では寄ってきて、「開けてほしい？」
    const L = this.lockOn() ? this.lock : null;
    if (L && L.id === e.id && !this.bound && !this.solo) {
      if (d > 1 && d <= 10) { ex.stepToward(e); return true; }
      if (d <= 1 && (L.askT ?? 0) >= (R(this).lock?.askEvery ?? 3) && !this.refBusy() && this.stage.canStart('choice') && this.lockOffer(e)) return true;
    }
    return false;
  },

  /** 弾を撃たない子（combatHunt.huntQuiet から） */
  refQuiet(e) {
    return Boolean((this.envoy && this.envoy.id === e?.id) || e?.refLeaving || e?.pactLeaving);
  },

  // ================= 主人公のターンの終わり（combat.endTurn から） =================
  refTurn() {
    const ex = this.exp;
    if (!ex || ex.arena || this.defeated) return;
    // 会いに来た子：倒れた・来られない
    if (this.envoy) {
      const u = this.envoyUnit();
      if (!u) this.envoy = null;
      else if (++this.envoy.turns > (R(this).pact?.envoyTurns ?? 25) && !this.choice) this.envoyLeave(u, pick(['もう……来てくれないなら、いいもん♡', 'ずっと逃げてたね。……次は、逃がさないから', '待ちくたびれちゃった。今日は帰るね', '避けても無駄だよ？ 次の階にも、また来るから']));
    }
    // 契約したのに、拘束などで去りそびれた子
    if (!this.bound && !this.solo) for (const u of ex.units.filter((x) => ((x.pactLeaving && !x.refEnvoy) || x.refLeaving) && x.kind === 'enemy' && x.hp > 0)) {
      this.fx({ type: 'poof', x: this.body(u).x, y: this.body(u).y });
      ex.removeUnit(u);
    }
    this.lockTurn();
    if (!this.refBusy()) this.pactTurn();
    this.milkTimeTurn();
  },

  // ================= A いやな予感の誘い と 誓いの契約 =================
  pactTurn() {
    const P = R(this).pact ?? {};
    const ex = this.exp;
    if (!this.stage.canStart('choice')) return false;
    const host = ex.units.find((u) => u.kind === 'enemy' && u.hp > 0 && (u.elite || u.summonGirl) && !u.pactAsked && !u.refEnvoy && u.decoyOf == null
      && !ENEMIES_BY_ID[u.speciesId]?.boss && u.hp < u.maxHp * (P.hpAt ?? 0.3)
      && chebyshev(u.tx, u.ty, ex.hero.tx, ex.hero.ty) <= 1 && (ex.map.isVisible?.(u.tx, u.ty) ?? true));
    if (!host) return false;
    host.pactAsked = true;   // 1 人 1 回
    if (!(Math.random() < (P.chance ?? 0.7))) return false;
    return this.pactOffer(host);
  },

  pactOffer(host) {
    const P = R(this).pact ?? {};
    const run = this.save.currentRun;
    const part = partOf(this.refAttrOf(host));
    host.choiceCooldown = 0;
    host.setDir?.(this.exp.hero.tx - host.tx, this.exp.hero.ty - host.ty);
    const n = (run.pacts?.length ?? 0) + 1;
    this.refAskPending = {
      skillId: 'pactAsk', intro: pick(PACT.intro), acceptLabel: PACT.acceptLabel, resistLabel: PACT.resistLabel,
      acceptLine: PACT.acceptLine, resistLine: PACT.resistLine, timeoutLine: PACT.timeoutLine,
      notes: {
        skill: '弱った子の、告白', resist: 'とどめを刺す（大きな一撃）',
        accept: `誓いの契約（${n} つ目）：この冒険のあいだ、階ごとに${host.name}が命令しに来る。断ると契約違反で「${part}に弱い」。契約が ${P.slaveAt ?? 3} つ重なると、ずっと消えない弱さ`,
        timeout: '答えないと、キスしたことになる', warn: PACT.warn
      }
    };
    if (!this.offerChoice(host, 'pactAsk', (res) => this.pactAnswer(host, res))) { this.refAskPending = null; return false; }
    this.emit('anim', { unit: host, tag: 'hit' });
    this.emit('log', 'girlNote', { text: PACT.log(host.name) });
    this.emit('huntEvent', { k: '契約の誘い' });
    return true;
  },

  pactAnswer(host, { answer }) {
    const P = R(this).pact ?? {};
    this.refAskPending = null;
    if (!alive(this, host)) return;
    this.emit('huntEvent', { k: `契約:${answer}` });
    if (answer === 'resist') {
      this.skillSay(host, PACT.resistLine, 2.0);
      const dmg = Math.max(1, Math.round(host.maxHp * (P.finishPct ?? 0.6)));
      host.hp = Math.max(0, host.hp - dmg);
      this.onEnemyDamaged?.(host, dmg);
      const b = this.body(host);
      this.fx({ type: 'slash', delay: 0.2, x: b.x, y: b.y, dx: 1, dy: 0 });
      this.fx({ type: 'damage', delay: 0.3, x: b.x, y: this.head(host).y, text: `とどめ ${dmg}`, style: 'enemy', big: true });
      this.emit('se', { id: 'critHit', tx: host.tx, ty: host.ty, delay: 0.25 });
      if (host.hp <= 0 && this.exp.units.includes(host)) this.killEnemy(host, 0.4);
      return;
    }
    // キス：誓いの契約
    const run = this.save.currentRun;
    const attr = this.refAttrOf(host);
    run.pacts ??= [];
    run.pacts.push({ sp: host.speciesId, name: host.name, attr, level: host.level ?? 1 });
    this.skillSay(host, answer === 'timeout' ? PACT.timeoutLine : PACT.acceptLine, 2.6);
    if (answer === 'accept') this.fallSting(P.fall ?? 1.0);
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const th = this.theme(host);
    this.fx({ type: 'kiss', delay: 0.3 });
    this.fx({ type: 'heartBurst', delay: 0.35, x: hb.x, y: this.head(hero).y, size: 240, life: 1.0 });
    this.fx({ type: 'flow', from: this.head(host), to: { x: hb.x, y: this.head(hero).y + 6 }, shapes: ['heart', 'heart', 'heartLine'], colors: [th.main, '#ff2d86', '#ffd6ec'], count: 24, life: 0.7, spanSec: 0.8, arc: 30, size: [5, 10], glow: true });
    this.fx({ type: 'glyph', delay: 0.5, x: hb.x, y: hb.y + 30, style: 'heart', color: th.main, sub: '#7a0050', r: 80, life: 2.2, spin: 1 });
    this.fx({ type: 'callout', delay: 0.6, x: hb.x, y: this.head(hero).y - 130, text: `♡ 誓いの契約（${run.pacts.length}）♡`, color: '#ff4fa3', size: 26, life: 2.6, wobble: 0.06 });
    this.emit('se', { id: 'vacuumKiss', tx: host.tx, ty: host.ty, gain: 0.9 });
    this.emit('se', { id: 'sigMark', delay: 0.6 });
    this.emit('log', 'girlNote', { text: `${host.name}とキスをして、誓いの契約を結んだ（${run.pacts.length} つ目）。この冒険のあいだ、階ごとに命令しに来る` });
    // 3 つ重なると、消えない弱さ
    if (run.pacts.length >= (P.slaveAt ?? 3)) {
      const p = this.p;
      p.pactAttrs = [...new Set([...(p.pactAttrs ?? []), ...run.pacts.map((x) => x.attr)])];
      const ev = this.gainWeakness('pactSlave', undefined, { delay: 1.4 });
      if (ev) this.emit('log', 'girlNote', { text: PACT_SLAVE(p.pactAttrs.map(partOf).join('・')) });
    }
    this.emit('persist');
    this.envoyLeaveAfterPact(host);
  },

  /** キスのあと、契約した子は、いったん去っていく（次の階で、命令しに来る） */
  envoyLeaveAfterPact(host) {
    host.pactLeaving = true;   // 拘束などで去れなかったら、ターンの終わりに去る（refTurn）
    this.later?.(1.8, () => {
      if (!alive(this, host) || this.bound) return;
      this.speak(host, PACT.leave);
      this.later?.(1.2, () => {
        if (!alive(this, host) || this.bound) return;
        this.fx({ type: 'poof', x: this.body(host).x, y: this.body(host).y });
        this.exp.removeUnit(host);
        this.exp.refresh?.();
      });
    });
  },

  /** 会いに来た子の命令・おねだり */
  envoyAsk(e) {
    const v = this.envoy;
    if (!v) return false;
    e.choiceCooldown = 0;
    e.setDir?.(this.exp.hero.tx - e.tx, this.exp.hero.ty - e.ty);
    return v.kind === 'pact' ? this.pactOrderOffer(e) : this.tributeOffer(e);
  },

  pactOrderPick() {
    const run = this.save.currentRun;
    const ids = Object.keys(PACT_ORDERS).filter((id) => id !== 'gold' || (run.gold ?? 0) > 0);
    return pick(ids);
  },

  pactOrderOffer(e) {
    const P = R(this).pact ?? {};
    const run = this.save.currentRun;
    const hs = this.hs;
    const id = this.pactOrderPick();
    const O = PACT_ORDERS[id];
    const attr = this.envoy.info.attr ?? this.refAttrOf(e);
    const part = partOf(attr);
    const amt = id === 'gold' ? Math.min(run.gold ?? 0, Math.max(P.goldMin ?? 100, Math.round((run.gold ?? 0) * (P.goldPct ?? 0.15))))
      : id === 'mp' ? Math.round(hs.maxMp * (P.mpPct ?? 0.35))
        : id === 'resist' ? (P.resistAmt ?? 6) : (P.kneelTurns ?? 3);
    this.refAskPending = {
      skillId: 'pactOrder', intro: O.intro, acceptLabel: O.acceptLabel, resistLabel: O.resistLabel,
      acceptLine: O.acceptLine, resistLine: pick(PACT_BREACH), timeoutLine: O.acceptLine,
      notes: { skill: `${e.name}との契約の、命令`, resist: `契約違反：「${part}に弱い」+${P.breachWeak ?? 2}%`, accept: O.note(amt, part), timeout: '答えないと、従ったことになる' },
      order: { id, amt, attr }
    };
    if (!this.offerChoice(e, 'pactOrder', (res) => this.envoyAnswer(e, res))) { this.refAskPending = null; return false; }
    this.emit('huntEvent', { k: '契約の命令' });
    return true;
  },

  tributeOffer(e) {
    const info = this.envoy.info;
    const T = TRIBUTE[Math.min(TRIBUTE.length - 1, info.step ?? 0)];
    const L = R(this).lock ?? {};
    const run = this.save.currentRun;
    const gold = Math.min(run.gold ?? 0, Math.max(L.tributeGoldMin ?? 150, Math.round((run.gold ?? 0) * (L.tributeGoldPct ?? 0.2))));
    const accept = { gold: `${gold} G を差し出す`, gear: `${e.name}のしるしを付けられる（付けられ物）`, kneel: `土下座して、おねだりする：「誘いに弱い」+2%・弱点まる見え ${L.kneelTurns ?? 3} ターン`, level: `レベルを ${L.tributeLevels ?? 2} 差し出す（${e.name}のものになる）` }[T.id];
    this.refAskPending = {
      skillId: 'lockTribute', intro: T.intro, acceptLabel: T.acceptLabel, resistLabel: T.resistLabel,
      acceptLine: T.acceptLine, resistLine: pick(TRIBUTE_REFUSE), timeoutLine: T.acceptLine,
      notes: { skill: `鍵を開けてくれた${e.name}への、貢ぎ物（${(info.step ?? 0) + 1}／${TRIBUTE.length}）`, resist: '断る（もう、ねだりに来なくなる）', accept, timeout: '答えないと、差し出したことになる' },
      tribute: { id: T.id, gold }
    };
    if (!this.offerChoice(e, 'lockTribute', (res) => this.envoyAnswer(e, res))) { this.refAskPending = null; return false; }
    this.emit('huntEvent', { k: `貢ぎ物:${T.id}` });
    return true;
  },

  envoyAnswer(e, { answer }) {
    const P = this.refAskPending;
    this.refAskPending = null;
    const v = this.envoy;
    if (!v || !P) return;
    const run = this.save.currentRun;
    if (v.kind === 'pact') {
      const C = R(this).pact ?? {};
      const o = P.order;
      if (answer === 'resist') {
        this.gainWeakness(o.attr, C.breachWeak ?? 2, { delay: 0.6 });
        this.refNote(null, `契約違反……${partOf(o.attr)}が、うずく`, '#ff4fa3', 22, 2.2);
        this.emit('se', { id: 'debuffDeepen', gain: 1.0 });
        this.envoyLeave(e, P.resistLine);
        return;
      }
      this.pactOrderApply(e, o);
      if (answer === 'accept') this.fallSting(C.orderFall ?? 0.4);
      this.envoyLeave(e, answer === 'timeout' ? P.timeoutLine : P.acceptLine);
      return;
    }
    // 貢ぎ物
    if (answer === 'resist') {
      run.lockTribute = null;
      this.envoyLeave(e, P.resistLine);
      return;
    }
    this.tributeApply(e, P.tribute);
    if (answer === 'accept') this.fallSting(R(this).lock?.tributeFall ?? 0.6);
    const step = (v.info.step ?? 0) + 1;
    run.lockTribute = step >= TRIBUTE.length ? null : { ...v.info, step, floor: run.floor ?? 1 };
    this.envoyLeave(e, answer === 'timeout' ? P.timeoutLine : P.acceptLine);
    this.emit('persist');
  },

  pactOrderApply(e, o) {
    const run = this.save.currentRun;
    const hs = this.hs;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    if (o.id === 'gold') {
      const g = Math.min(run.gold ?? 0, o.amt);
      if (g > 0) {
        run.gold -= g;
        this.fx({ type: 'damage', delay: 0.3, x: hb.x, y: this.head(hero).y - 60, text: `-${g}G`, style: 'mp' });
        this.emit('se', { id: 'coinTribute', tx: e.tx, ty: e.ty });
        this.emit('log', 'girlNote', { text: `契約の命令：${e.name}に ${g} G を貢いだ` });
      }
    } else if (o.id === 'mp') {
      const n = Math.min(this.mpRoom(), o.amt);
      if (n > 0) {
        hs.mp -= n;
        this.fx({ type: 'flow', from: { x: hb.x, y: hb.y - 20 }, to: this.head(e), shapes: ['heart', 'heartLine'], colors: [this.theme(e).main, '#ffd6ec'], count: 14, size: [4, 8], life: 0.8, glow: true });
        this.fx({ type: 'damage', delay: 0.3, x: hb.x, y: this.head(hero).y - 26, text: `我慢 -${n}`, style: 'mp' });
        this.emit('se', { id: 'succubusSuck', tx: e.tx, ty: e.ty, gain: 0.7 });
      }
    } else if (o.id === 'resist') {
      // 2026-12-12：下限に着いていたら、搾らない（前は、減っていないのに「−6」と搾る演出が出た）
      const room = (this.p.resistances?.[o.attr] ?? 0) - (this.B.resist?.floor ?? -100);
      if (room > 0) this.harvestTake?.(e, 'resist', o.attr, Math.min(o.amt, room));
    } else {
      this.handleEvents(this.conditions.addStatus('weakExposed', o.amt), e, null);
      this.emit('anim', { unit: hero, tag: 'down' });
      this.refNote(null, '（ひざまずいた……）', '#ffd6ec', 16, 1.8);
    }
    this.emit('persist');
  },

  tributeApply(e, t) {
    const L = R(this).lock ?? {};
    const run = this.save.currentRun;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    if (t.id === 'gold') {
      const g = Math.min(run.gold ?? 0, t.gold);
      if (g > 0) {
        run.gold -= g;
        this.fx({ type: 'damage', delay: 0.3, x: hb.x, y: this.head(hero).y - 60, text: `-${g}G`, style: 'mp' });
        this.emit('se', { id: 'coinTribute', tx: e.tx, ty: e.ty });
      }
    } else if (t.id === 'gear') {
      const id = GEAR_BY_GIRL[e.speciesId]?.gear ?? 'petCollar';
      if (!this.gearPut?.(e, id)) this.gainWeakness('tempt', 2, { delay: 0.6 });
    } else if (t.id === 'kneel') {
      this.emit('anim', { unit: hero, tag: 'down' });
      this.refNote(null, '（土下座して、おねだりした……）', '#ffd6ec', 18, 2.2);
      this.handleEvents(this.conditions.addStatus('weakExposed', L.kneelTurns ?? 3), e, null);
      this.gainWeakness('tempt', 2, { delay: 0.9 });
    } else if (t.id === 'level') {
      levelTransfer(this, e, L.tributeLevels ?? 2, '貢ぎ物のレベル');
    }
    this.emit('log', 'girlNote', { text: `${e.name}に、貢ぎ物を差し出した` });
  },

  // ================= D おあずけ（鍵） =================
  /** 鍵がかかっているか（副作用なし。mpFloor から呼ぶ）：切れた・持ち主がいない・階が違う・負けた なら false */
  lockOn() {
    const L = this.lock;
    if (!L || this.defeated) return false;
    if (turnOf(this) > L.until) return false;
    if ((this.save.currentRun.floor ?? 1) !== L.floor) return false;
    return Boolean(this.exp?.units.some((u) => u.id === L.id && u.hp > 0));
  },

  lockHolder() {
    const L = this.lock;
    return L ? this.exp.units.find((u) => u.id === L.id && u.hp > 0) ?? null : null;
  },

  lockStart(e) {
    const C = R(this).lock ?? {};
    const turns = C.maxTurns ?? 10;
    this.lock = { id: e.id, sp: e.speciesId, name: e.name, attr: this.refAttrOf(e), until: turnOf(this) + turns, floor: this.save.currentRun.floor ?? 1, askT: 0, stuck: 0 };
    this.lockFloorUsed = (this.lockFloorUsed ?? 0) + 1;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const th = this.theme(e);
    this.fx({ type: 'glyph', x: hb.x, y: hb.y + 10, style: 'heart', color: th.main, sub: '#ffd36b', r: 46, life: 1.6, spin: 0.5 });
    this.fx({ type: 'ring', delay: 0.15, x: hb.x, y: hb.y + 6, r: 30, color: '#ffd36b', width: 5, alpha: 0.95, life: 0.6 });
    this.fx({ type: 'callout', delay: 0.2, x: hb.x, y: this.head(hero).y - 118, text: LOCK.callout(turns), color: '#ffd36b', size: 21, life: 2.6, wobble: 0.05 });
    this.emit('se', { id: 'cageLock', gain: 0.9 });
    this.later?.(0.4, () => { if (alive(this, e)) this.speak(e, pick(LOCK.start)); });
    this.emit('log', 'girlNote', { text: LOCK.log(e.name, turns) });
    this.emit('huntEvent', { k: '鍵' });
  },

  /** 鍵が外れる（why：expire・broken・open・accept・climax） */
  lockClear(why) {
    if (!this.lock) return;
    this.lock = null;
    if (why === 'climax' || why === 'accept') return;
    const hero = this.exp?.hero;
    if (!hero) return;
    const hb = this.body(hero);
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 110, text: `🔓 ${why === 'broken' ? LOCK.broken : LOCK.expire}`, color: '#ffd36b', size: 18, life: 2.0 });
    this.emit('se', { id: 'hs_flash', gain: 0.6 });
    this.emit('log', 'girlNote', { text: why === 'broken' ? LOCK.broken : LOCK.expire });
  },

  /** 拘束の中で、我慢が底についたまま：その子が開ける。そのまま果てる */
  lockOpen() {
    const C = R(this).lock ?? {};
    const L = this.lock;
    if (!L) return;
    const holder = this.lockHolder();
    this.lock = null;
    this.addDensity?.(C.openDensity ?? 30);
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.fx({ type: 'callout', x: hb.x, y: this.head(hero).y - 120, text: '🔓 鍵が、開けられた……', color: '#ffd36b', size: 24, life: 2.2, wobble: 0.06 });
    this.fx({ type: 'wash', color: '#ff4fa3', alpha: 0.3, mode: 'edge', life: 1.2, inSec: 0.1 });
    this.fx({ type: 'heartBurst', x: hb.x, y: hb.y - 30, size: 260, life: 1.0 });
    this.emit('se', { id: 'cageLock', gain: 0.8 });
    if (holder) this.skillSay(holder, LOCK.open, 2.4);
    this.emit('log', 'girlNote', { text: `${L.name}が、おあずけの鍵を開けた。溜まっていたぶんが、どっとあふれる` });
    this.emit('huntEvent', { k: '鍵:底で開いた' });
    if (this.bound) this.hs.mp = 0;   // 我慢は底についている。そのまま果てる（次の確かめで）
  },

  lockTurn() {
    const L = this.lock;
    if (!L) return;
    if (!this.lockOn()) {
      const gone = !this.lockHolder();
      this.lockClear(gone ? 'broken' : 'expire');
      return;
    }
    L.askT = (L.askT ?? 0) + 1;
    const left = L.until - turnOf(this);
    if (!this.bound && [5, 3, 1].includes(left)) {
      const hero = this.exp.hero;
      this.fx({ type: 'callout', x: this.body(hero).x, y: this.head(hero).y - 70, text: `🔒 おあずけ あと ${left}`, color: '#ffd36b', size: 15, life: 1.2 });
    }
  },

  lockOffer(e) {
    const C = R(this).lock ?? {};
    const L = this.lock;
    if (!L) return false;
    L.askT = 0;
    e.choiceCooldown = 0;
    e.setDir?.(this.exp.hero.tx - e.tx, this.exp.hero.ty - e.ty);
    this.refAskPending = {
      skillId: 'lockAsk', intro: LOCK.intro, acceptLabel: LOCK.acceptLabel, resistLabel: LOCK.resistLabel,
      acceptLine: LOCK.acceptLine, resistLine: LOCK.resistLine, timeoutLine: LOCK.timeoutLine,
      notes: {
        skill: '鍵の持ち主の、「開けてほしい？」',
        resist: `こらえる：禁断症状で、我慢の最大値 -${Math.round((C.withdrawPct ?? 0.08) * 100)}%（この階のあいだ）。鍵はそのまま（あと ${Math.max(0, L.until - turnOf(this))} ターン）`,
        accept: `鍵が開く。経験値の濃さ +${C.acceptDensity ?? 40}、そのまま抱かれて吸われる（×${C.acceptDrainMul ?? 1.5}）。次の階から、${e.name}が貢ぎ物をねだりに来る`,
        timeout: '答えないと、開けてもらったことになる'
      }
    };
    if (!this.offerChoice(e, 'lockAsk', (res) => this.lockAnswer(e, res))) { this.refAskPending = null; return false; }
    this.emit('huntEvent', { k: '鍵:開けてほしい？' });
    return true;
  },

  lockAnswer(e, { answer }) {
    const C = R(this).lock ?? {};
    this.refAskPending = null;
    const hs = this.hs;
    if (answer === 'resist') {
      if (alive(this, e)) this.skillSay(e, LOCK.resistLine, 2.2);
      const cut = Math.max(1, Math.round(hs.maxMp * (C.withdrawPct ?? 0.08)));
      hs.maxMp = Math.max(1, hs.maxMp - cut);
      hs.lockMpCut = (hs.lockMpCut ?? 0) + cut;
      hs.mp = Math.min(hs.mp, hs.maxMp);
      this.lossPopup?.('maxMp', cut, { delay: 0.4 });
      this.refNote(null, LOCK.withdraw, '#ff9fd0', 16, 2.2);
      this.emit('se', { id: 'debuffDeepen', gain: 0.9 });
      return;
    }
    // 開けてもらう
    this.lockClear('accept');
    this.addDensity?.(C.acceptDensity ?? 40);
    if (alive(this, e)) this.skillSay(e, answer === 'timeout' ? LOCK.timeoutLine : LOCK.acceptLine, 2.4);
    if (answer === 'accept') this.fallSting(C.fall ?? 0.8);
    const run = this.save.currentRun;
    run.lockTribute = { sp: e.speciesId, name: e.name, attr: this.refAttrOf(e), step: 0, floor: run.floor ?? 1, level: e.level ?? 1 };
    const hero = this.exp.hero;
    this.fx({ type: 'callout', x: this.body(hero).x, y: this.head(hero).y - 120, text: '🔓 開けてもらった……', color: '#ffd36b', size: 22, life: 2.0 });
    this.emit('se', { id: 'cageLock', gain: 0.8 });
    this.emit('persist');
    this.later?.(1.2, () => {
      if (!alive(this, e) || this.bound || this.defeated) return;
      const p = this.exp.freeNear?.(hero.tx, hero.ty);
      if (chebyshev(e.tx, e.ty, hero.tx, hero.ty) > 1 && p) e.moveTo(p.x, p.y);
      const bind = bindSkillOf(e);
      this.escapeInvulnTurns = 0;
      e.bindImmune = false;
      if (bind) this.startBound(e, bind, true, { answer: 'accept', drainMul: C.acceptDrainMul ?? 1.5 });
      else this.startSoloScene?.([e], { skillId: null, skillName: '鍵あけ', kind: 'skill' });
    });
  },

  // ================= 技が当たった（combatEnemy から）：鍵・スイッチ・部位ごとに吸うもの =================
  refSkillHit(e, pl) {
    if (!e?.speciesId || this.defeated) return;
    const T = R(this);
    const attr = SKILL_DEFS[pl?.skillId]?.attr ?? this.refAttrOf(e);
    // D おあずけ：支配的な子の技
    const C = T.lock ?? {};
    if (!this.lock && (C.girls ?? []).includes(e.speciesId) && (this.lockFloorUsed ?? 0) < (C.perFloor ?? 1) && !this.climax?.isClimax?.() && Math.random() < (C.chance ?? 0.25)) this.lockStart(e);
    // F スイッチ：その部位に触れられただけで、我慢がもれる
    this.switchLeak(e, attr);
    // F 部位ごとに吸うもの：キスは技の封印、しっぽはレベル
    const Y = T.prey ?? {};
    if (attr === 'mouth' && !this.heroSealed?.() && Math.random() < (Y.kissChance ?? 0.12)) {
      this.sealHero?.({ turns: Y.sealTurns ?? 2, by: e, label: PREY.kissSeal, color: this.theme(e).main });
    }
    if (SUMMON_TABLE[e.speciesId]?.tail && Math.random() < (Y.tailChance ?? 0.15)) levelTransfer(this, e, 1, PREY.tailLv);
  },

  switchLeak(e, attr) {
    const S = R(this).switch ?? {};
    if (!this.p.partSwitch?.[attr]) return;
    const hs = this.hs;
    const n = Math.min(this.mpRoom(), Math.max(1, Math.round(hs.maxMp * (S.mpPct ?? 0.05))));
    if (n <= 0) return;
    hs.mp -= n;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    this.fx({ type: 'callout', x: hb.x - 50, y: this.head(hero).y - 84, text: `スイッチ（${partOf(attr)}）♡`, color: '#ff4fa3', size: 17, life: 1.3, rise: 10 });
    this.fx({ type: 'damage', delay: 0.15, x: hb.x, y: this.head(hero).y - 26, text: `我慢 -${n}`, style: 'mp' });
    this.fx({ type: 'burst', x: hb.x, y: hb.y - 20, shapes: ['heart'], colors: ['#ff4fa3', '#ffd6ec'], count: 8, speed: [40, 110], size: [3, 6], life: 0.6, glow: true });
  },

  // ================= 拘束のはじめ（combatBind.startBound から） =================
  refBindStart(e, skillId) {
    const bound = this.bound;
    if (!bound || !e) return;
    const T = R(this);
    const attr = SKILL_DEFS[skillId]?.attr ?? this.refAttrOf(e);
    // F 慣れきった子：抜け出しにくい
    const V = T.veteran ?? {};
    if (this.refVeteran(e)) {
      bound.vetEscapeMul = V.escapeMul ?? 1.15;
      this.refreshBoundRequirement?.();
      if (Math.random() < 0.5) this.later?.(0.7, () => { if (this.bound && alive(this, e)) this.speak(e, pick(VETERAN.bind)); });
    }
    this.switchLeak(e, attr);
    // F 捕食中：口・しっぽで捕まった
    if (attr === 'mouth' || SUMMON_TABLE[e.speciesId]?.tail) {
      const hero = this.exp.hero;
      this.fx({ type: 'callout', delay: 0.25, x: this.body(hero).x, y: this.head(hero).y - 150, text: PREY.label, color: '#ff3366', size: 24, life: 2.0, wobble: 0.08 });
    }
  },

  /** 拘束の 1 秒（combatBind.boundSecond の終わりから）：鍵の見張り・二人のささやき */
  refBindSecond() {
    const bound = this.bound;
    if (!bound || this.climax?.isClimax?.()) return;
    // D 鍵：拘束の中で、我慢が底についたまま
    if (this.lockOn()) {
      const C = R(this).lock ?? {};
      const L = this.lock;
      this.addDensity?.(C.densityPerSec ?? 2);
      if (this.hs.mp <= this.mpFloor()) {
        L.stuck = (L.stuck ?? 0) + 1;
        const holder = this.lockHolder();
        if (L.stuck % 2 === 1 && holder && bound.binders.some((b) => b.unit === holder)) this.speak(holder, pick(LOCK.held));
        if (L.stuck >= (C.releaseSec ?? 6)) this.lockOpen();
      } else L.stuck = 0;
    }
    // C 二人のささやき（台詞だけ）
    this.cheerSecond(bound);
  },

  cheerSecond(bound) {
    const H = R(this).cheer ?? {};
    if ((bound.binders?.length ?? 0) < 2) { bound.cheer = null; return; }
    bound.cheerSec = (bound.cheerSec ?? 0) + 1;
    if (bound.cheerSec < (H.everySec ?? 3)) return;
    bound.cheerSec = 0;
    const has = (u) => bound.binders.some((b) => b.unit === u);
    if (!bound.cheer || !has(bound.cheer.hold) || !has(bound.cheer.go)) {
      const sides = this.binderSides?.() ?? [];
      let hi = sides.indexOf('left');
      let gi = sides.indexOf('right');
      if (hi < 0 || gi < 0) { hi = 0; gi = 1; }
      bound.cheer = { hold: bound.binders[hi].unit, go: bound.binders[gi].unit, turn: 0 };
    }
    const ch = bound.cheer;
    const who = ch.turn % 2 === 0 ? 'hold' : 'go';
    ch.turn += 1;
    ch.said = true;
    this.speak(ch[who], pick(CHEER[who]));
  },

  /** もがいた（combatBind.struggle から）：慣れきった子は、雑にあしらう */
  refStruggle() {
    const bound = this.bound;
    if (!bound) return;
    const V = R(this).veteran ?? {};
    const vet = bound.binders.find((b) => this.refVeteran(b.unit))?.unit;
    if (!vet || Math.random() >= (V.lineChance ?? 0.25)) return;
    const key = `${turnOf(this)}:${bound.elapsed ?? 0}`;
    if (bound.vetSaidAt === key) return;
    bound.vetSaidAt = key;
    this.speak(vet, pick(VETERAN.struggle));
  },

  /** 誘いの答え（combatChoice.resolveChoice から）：慣れきった子は、断られても雑にあしらう */
  refOnChoice(enemy, answer, skillId) {
    if (answer !== 'resist' || !enemy || REF_ASKS.has(skillId) || !this.refVeteran(enemy)) return;
    this.later?.(0.9, () => { if (alive(this, enemy)) this.speak(enemy, pick(VETERAN.refuse)); });
  },

  /** 何度も果てさせた子か（この子の種族で、果てた回数） */
  refVeteran(u) {
    const V = R(this).veteran ?? {};
    return Boolean(u?.speciesId) && (this.p.climaxBySp?.[u.speciesId] ?? 0) >= (V.at ?? 5);
  },

  // ================= 果てた（combatWeakness.weaknessOnClimax の始めから） =================
  refOnClimax() {
    const p = this.p;
    const S = R(this).switch ?? {};
    this.eastOnClimax?.();   // おあずけの札も（2026-12-15。combatEast.js）
    if (this.lock) this.lockClear('climax');   // 鍵は、果てたら外れる（イベントなど、鍵の外で果てたとき）
    const binders = this.climaxBinders?.() ?? [];
    const sps = new Set();
    const attrs = new Set();
    for (const b of binders) {
      if (b.unit?.speciesId) sps.add(b.unit.speciesId);
      const a = b.attr === 'all' ? null : (b.attr ?? this.solo?.attr ?? null);
      if (a && SWITCH_PART[a]) attrs.add(a);
    }
    p.climaxBySp ??= {};
    for (const sp of sps) p.climaxBySp[sp] = (p.climaxBySp[sp] ?? 0) + 1;
    // F スイッチ
    p.partClimax ??= {};
    let i = 0;
    for (const a of attrs) {
      p.partClimax[a] = (p.partClimax[a] ?? 0) + 1;
      if (p.partClimax[a] >= (S.at ?? 6) && !p.partSwitch?.[a]) {
        p.partSwitch = { ...(p.partSwitch ?? {}), [a]: true };
        const hero = this.exp?.hero;
        if (hero) this.fx({ type: 'callout', delay: 1.6 + 0.4 * i++, x: this.body(hero).x, y: this.head(hero).y - 170, text: SWITCH_ON(partOf(a)), color: '#ff4fa3', size: 20, life: 2.8, wobble: 0.05 });
        this.emit('se', { id: 'debuffDeepen', delay: 1.6, gain: 1.0 });
        this.emit('log', 'girlNote', { text: `${SWITCH_ON(partOf(a))}（永続：${partOf(a)}の攻めが当たるたび、我慢が最大の ${Math.round((S.mpPct ?? 0.05) * 100)}% もれる）` });
      }
    }
    // C せっかく応援したのに
    const ch = this.bound?.cheer;
    if (ch?.said) {
      this.later?.(1.4, () => { if (alive(this, ch.hold)) this.speak(ch.hold, pick(CHEER.betray)); });
      this.later?.(2.8, () => { if (alive(this, ch.go)) this.speak(ch.go, pick(CHEER.win)); });
    }
  },

  // ================= F 搾りの時間 =================
  milkTimeTurn() {
    const M = R(this).milkTime ?? {};
    const girls = M.girls ?? [];
    if (!girls.length || this.climax?.isClimax?.()) return;
    const ex = this.exp;
    const now = turnOf(this);
    const every = M.every ?? 8;
    for (const u of ex.units) {
      if (u.kind !== 'enemy' || u.hp <= 0 || !girls.includes(u.speciesId) || u.refEnvoy) continue;
      if (chebyshev(u.tx, u.ty, ex.hero.tx, ex.hero.ty) > (M.range ?? 8)) continue;
      if ((u.milkUntil ?? -1) === now) this.speak(u, MILK_TIME.end);
      if ((u.milkUntil ?? -1) >= now) continue;
      u.milkClock = (u.milkClock ?? 0) + 1;
      if (u.milkClock === every - 1) {   // 予告（1 ターン前）
        this.speak(u, pick(MILK_TIME.warn));
        this.fx({ type: 'callout', x: this.body(u).x, y: this.head(u).y - 70, text: '次のターン：搾りの時間', color: this.theme(u).main, size: 16, life: 1.8 });
        this.emit('se', { id: 'warning', tx: u.tx, ty: u.ty, gain: 0.7 });
      } else if (u.milkClock >= every) {
        u.milkClock = 0;
        u.milkUntil = now + (M.turns ?? 3);
        this.speak(u, pick(MILK_TIME.start));
        const b = this.body(u);
        this.fx({ type: 'callout', x: b.x, y: this.head(u).y - 80, text: `🍼 搾りの時間（×${M.mul ?? 1.5}・${M.turns ?? 3} ターン）`, color: '#ff9fc8', size: 19, life: 2.2, wobble: 0.04 });
        this.fx({ type: 'glyph', x: b.x, y: b.y + 30, style: 'heart', color: this.theme(u).main, sub: '#fff0c0', r: 60, life: 1.6, spin: 1 });
        this.emit('se', { id: 'sigDeclare', tx: u.tx, ty: u.ty, gain: 0.8 });
      }
    }
  },

  /** 吸う量の倍率（combatGirls.girlDrainMul から）：搾りの時間 */
  refDrainMul(e) {
    const M = R(this).milkTime ?? {};
    return e && (e.milkUntil ?? -1) >= turnOf(this) ? (M.mul ?? 1.5) : 1;
  },

  /** 「契約した子の部位に逆らえない」（combatWeakness.weakDrainMul から） */
  pactDrainMul(attr, weakMulFn) {
    return attr && this.p.pactAttrs?.includes(attr) ? weakMulFn(this.p, 'pactSlave') : 1;
  }
};
