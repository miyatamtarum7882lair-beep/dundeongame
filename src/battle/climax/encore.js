// File: src/battle/climax/encore.js
// 絶頂のあとの「おかわり」の誘い：出す・待つ・答える
//   2026-12-27 作り直し：3 段で寄ってくる（見せびらかし → 寄り添い → とどめ）。受け入れるのは 1 回で、離れるのは、段が進むほど、何度もふりきる
//   画面は ui/screen/encore.js（ui/encore/）、台詞は data/dialogue/encoreLines.js
import {
  ENCORE_AFTER, ENCORE_AMOUNT, ENCORE_BEATS, ENCORE_CHIME, ENCORE_CLING, ENCORE_HOVER_NO, ENCORE_HOVER_YES, ENCORE_INNER, ENCORE_INVITE,
  ENCORE_INVITE_AGAIN, ENCORE_REFUSE, ENCORE_TIMEOUT, ENCORE_WAVER, ENCORE_YES
} from '../../data/dialogue/encoreLines.js';
import { weakStageTo } from '../weakness.js';
import { decisionSpeed } from '../../core/timeMode.js';
import { pick } from '../../core/util.js';
import { chebyshev } from '../../dungeon/gridMath.js';
import { ENEMIES_BY_ID } from '../../data/enemies.js';
import { SKILL_DEFS } from '../../data/skills.js';

export const encoreMethods = {
  // ---- 絶頂のあと：おかわりの誘い ----
  // 解放した子たちがこちらを向いたまま余韻を見せつけ、少しして「もう一回……♡」と誘ってくる
  startEncore(units, boundInfo = null) {
    const E = this.B.encore;
    const alive = units.filter((u) => this.exp.units.includes(u));
    if (!alive.length) return;
    this.stage.begin('encore', { hold: true });   // 拘束解除 → おかわり：ほかの演出より先
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    // 余韻：みんながこちらを向いて、甘いハートが漂ってくる
    alive.forEach((u, i) => {
      const th = this.theme(u);
      this.emit('anim', { unit: u, tag: i % 2 ? 'skill_blowKiss' : 'skill_sexyPose', delay: 0.2 + 0.2 * i });
      this.fx({ type: 'flow', delay: 0.3 + 0.2 * i, from: this.head(u), to: { x: hb.x, y: hy + 4 }, shapes: ['heart', 'heartLine'], colors: [th.main, '#ffd6ec'], count: 12, size: [4, 8], life: 1.0, glow: true });
      this.later(0.5 + 0.7 * i, () => { if (this.exp.units.includes(u)) this.speak(u, pick(ENCORE_AFTER)); });
    });
    this.later(E.delaySec, () => {
      if (this.bound || this.defeated) { this.stage.end('encore'); return; }
      const unit = alive.find((u) => this.exp.units.includes(u));
      if (!unit) { this.stage.end('encore'); return; }
      // 構えていた技や、出かけていた選択肢は取りやめる（誘いを邪魔しない）
      for (const u of this.exp.units) if (u.kind === 'enemy') u.pendingSkill = null;
      this.clearChoice();
      // いちばんたくさん吸い取った子が、それを見せびらかしながら誘ってくる
      const taken = boundInfo?.taken ?? new Map();
      const showy = [...alive].filter((u) => this.exp.units.includes(u)).sort((a, b) => (taken.get(b) ?? 0) - (taken.get(a) ?? 0))[0] ?? unit;
      const binder = boundInfo?.binders.find((b) => b.unit === showy);
      const again = this.p.stats?.encoreCount ?? 0;   // これまでに、自分から応じた回数
      this.encore = {
        unit: showy, units: alive.filter((u) => this.exp.units.includes(u)), age: 0, timeoutSec: E.timeoutSec,
        line: this.encoreVoice(showy, again > 0 && Math.random() < 0.6 ? ENCORE_INVITE_AGAIN : ENCORE_INVITE, { n: again }),
        attr: binder?.attr ?? this.attrOf(showy.speciesId),
        amount: Math.round(taken.get(showy) ?? 0),
        total: this.p.drainedBy?.[showy.speciesId] ?? 0,
        // 2026-12-11：答えずにいるあいだ、段ごとに迫ってくる（0 見せびらかし → 1 寄り添い → 2 とどめ）
        beat: 0, inner: pick(ENCORE_INNER[0]), hover: null, hoverSaid: false, lingerLost: 0,
        pushed: 0, pushAge: null,   // 離れようとした回数・さいごにふりきろうとしてから
        flips: 0, lastHover: null,   // 答えのあいだを、行ったり来たりした回数
        wait: 0, thumps: 0
      };
      // 見せびらかしの台詞（量に触れる）：はじめのひとことを、読み終わったころに
      this.later(1.9, () => { if (this.encore?.unit === showy && this.encore.beat === 0 && this.encore.amount > 0) this.encoreSay(ENCORE_AMOUNT); });
      this.speak(showy, this.encore.line, { bubble: false });
      this.emit('se', { id: 'temptPrelude', tx: showy.tx, ty: showy.ty, gain: 0.8 });
      this.emit('se', { id: 'snatchUse', delay: 0.3, tx: showy.tx, ty: showy.ty, gain: 0.8 });
      this.emit('encoreStart', { encore: this.encore });
    });
  },

  // おかわりの誘いが来る確率：その子への弱さ・その子の永続デバフ・誘いに乗った回数で上がる
  encoreChance(units) {
    const C = this.B.encore.chance;
    const lose = Math.max(0, ...units.map((u) => weakStageTo(this.p, u.speciesId, this.B)));
    const invite = this.save.currentRun.inviteChain ?? 0;
    return Math.min(C.max, C.base + C.perLose * lose + C.perInvite * invite);
  },

  // ---- 台詞 ----
  /** 台詞をひとつ選んで、数を入れる（{n}・{exp}）。その子の口ぐせ（カモくん など）も通す */
  encoreVoice(u, pool, { n = 0, exp = 0 } = {}) {
    const line = pick(pool).replaceAll('{n}', n.toLocaleString()).replaceAll('{exp}', exp.toLocaleString());
    return this.girlHook?.('voice', u, line) ?? line;
  },

  /** 誘っている子の台詞を、画面の帯に出す（頭の上の吹き出しは出さない） */
  encoreSay(pool) {
    const enc = this.encore;
    if (!enc || !this.exp.units.includes(enc.unit)) return;
    enc.line = this.encoreVoice(enc.unit, pool, { n: this.p.stats?.encoreCount ?? 0, exp: enc.amount });
    this.speak(enc.unit, enc.line, { bubble: false });
  },

  // 毎フレーム（探索中）。答えないと、受け入れたことになる
  //   2026-12-11：答えずにいるあいだ、段ごとに迫ってくる。受け入れる側へ手（マウス）が寄ると、時間が速く流れる
  //   2026-12-27：離れる側へ寄っているあいだは、ゆっくり。制限時間を止めていても、段は進む（答えるまで待つ・我慢は減らない）
  encoreUpdate(dt) {
    const enc = this.encore;
    if (!enc) return;
    const E = this.B.encore;
    if (enc.beatAge != null) enc.beatAge += dt;
    if (enc.pushAge != null) enc.pushAge += dt;
    if (enc.chime) enc.chime.age += dt;
    this.encoreLean?.(enc, dt);
    const speed = decisionSpeed(this.save.settings, this.B);   // 設定「選択肢の制限時間」（0 なら待ってくれる）
    const hover = enc.hover === 'accept' ? E.hoverTimeMul ?? 1.5 : enc.hover === 'refuse' ? E.hoverNoMul ?? 1 : 1;
    if (speed > 0) enc.age += dt * speed * hover;
    else enc.age = Math.max(enc.age, Math.min(enc.timeoutSec * (E.holdAt ?? 0), enc.age + dt));
    const next = (enc.beat ?? 0) + 1;
    if (next < 3 && enc.age >= enc.timeoutSec * (E.beatAt?.[next - 1] ?? next / 3)) this.encoreBeat?.(enc, next);
    this.encoreThump?.(enc, dt);
    if (enc.age >= enc.timeoutSec) this.answerEncore('timeout');
  },

  /** 段が進むほど、となりから身を寄せてくる（見た目だけ。ふりきろうとすると、少し離れる） */
  encoreLean(enc, dt) {
    const u = enc.unit;
    const hero = this.exp.hero;
    if (chebyshev(u.tx, u.ty, hero.tx, hero.ty) > 1) return;
    const k = [0, 0.13, 0.24][enc.beat] * (enc.hover === 'refuse' ? 0.7 : 1);
    u.lean ??= { x: 0, y: 0 };
    const a = 1 - Math.exp(-4 * dt);
    u.lean.x += ((hero.tx - u.tx) * k - u.lean.x) * a;
    u.lean.y += ((hero.ty - u.ty) * k * 0.6 - u.lean.y) * a;
  },

  /** 胸の音：段が進むほど、速く（待たせすぎたら、やめる） */
  encoreThump(enc, dt) {
    enc.wait = (enc.wait ?? 0) - dt;
    if (enc.wait > 0 || (enc.thumps ?? 0) >= 24) return;
    enc.wait = [1.15, 0.9, 0.66][enc.beat] ?? 1;
    enc.thumps = (enc.thumps ?? 0) + 1;
    this.emit('se', { id: 'heartThump', gain: 0.45 + 0.2 * enc.beat });
  },

  /** おかわりの誘いの段（1：寄り添って耳もとへ / 2：触れて、とどめのおねだり） */
  encoreBeat(enc, beat) {
    enc.beat = beat;
    enc.thumps = 0;
    const E = this.B.encore;
    const u = enc.unit;
    if (!this.exp.units.includes(u)) return;
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const th = this.theme(u);
    enc.inner = pick(ENCORE_INNER[beat]);
    enc.beatAge = 0;
    u.setDir(hero.tx - u.tx, hero.ty - u.ty);
    if (beat === 1 && chebyshev(u.tx, u.ty, hero.tx, hero.ty) > 1) this.pullToward(u, false);   // すり寄ってくる
    this.emit('anim', { unit: u, tag: beat === 1 ? 'skill_blowKiss' : 'skill_sexyPose' });
    this.encoreSay(ENCORE_BEATS[beat]);
    // まわりの子が、口をはさむ
    const other = enc.units.find((o) => o !== u && this.exp.units.includes(o));
    if (other) this.later(1.8, () => {
      if (this.encore !== enc || !this.exp.units.includes(other)) return;
      const line = this.encoreVoice(other, ENCORE_CHIME);
      enc.chime = { name: other.name, line, age: 0, color: this.theme(other).main };   // 帯の下の行に（頭の上の吹き出しは、主人公の顔をかくす）
      this.speak(other, line, { bubble: false });
    });
    this.emit('se', { id: beat === 1 ? 'sweetWhisper' : 'closeBreath', tx: u.tx, ty: u.ty, gain: 0.85 });
    if (beat === 2) this.emit('se', { id: 'kissAir', delay: 0.35, tx: u.tx, ty: u.ty, gain: 0.7 });
    this.fx({ type: 'flow', from: this.head(u), to: { x: hb.x, y: hy + 4 }, shapes: ['heart', 'heartLine'], colors: [th.main, '#ffd6ec'], count: 10 + 8 * beat, size: [4, 9], life: 0.9, glow: true });
    // 余韻を撫でられて、戻った我慢が少しずつ抜けていく（迷っているほど損をする）
    const timed = decisionSpeed(this.save.settings, this.B) > 0;   // 制限時間を止めている人からは、迷っていても取らない
    const cut = timed ? Math.min(this.hs.mp, Math.round(this.hs.maxMp * (E.lingerMpRate ?? 0.06) * beat)) : 0;
    if (cut > 0) {
      this.hs.mp -= cut;
      enc.lingerLost += cut;
      this.fx({ type: 'damage', delay: 0.5, x: hb.x, y: hy - 30, text: `我慢 -${cut}`, style: 'mp' });
    }
  },

  /**
   * おかわりの誘い：どちらの答えに、手が寄っているか（画面から毎フレーム）
   * @param {'accept'|'refuse'|null} which
   */
  encoreHover(which) {
    const enc = this.encore;
    if (!enc) return;
    if (which && enc.lastHover && which !== enc.lastHover) enc.flips += 1;
    if (which) enc.lastHover = which;
    const changed = which !== enc.hover;
    enc.hover = which;
    if (!which || !changed || enc.age < 0.6 || !this.exp.units.includes(enc.unit)) return;
    const say = enc.flips >= 3 && !enc.waverSaid ? ['waverSaid', ENCORE_WAVER] : which === 'accept' ? ['hoverSaid', ENCORE_HOVER_YES] : ['hoverNoSaid', ENCORE_HOVER_NO];
    if (enc[say[0]]) return;   // それぞれ、1 度だけ気づく
    enc[say[0]] = true;
    this.encoreSay(say[1]);
    this.emit('se', { id: 'kissAir', tx: enc.unit.tx, ty: enc.unit.ty, gain: 0.6 });
  },

  /** 離れるのに、何回ふりきるか（段が進むほど、多い） */
  encoreNeed(enc = this.encore) {
    return 1 + Math.round((enc?.beat ?? 0) * (this.B.encore.pushPerBeat ?? 0));
  },

  /** 答えの札に書くこと：受け入れると失うもの・離れると残るもの */
  encoreStakes() {
    const E = this.B.encore;
    const mp = this.hs.mp;
    const glow = this.climax.afterglowLeft > 0;
    return {
      accept: [`我慢 ${mp.toLocaleString()} → ${Math.round(mp * E.mpKeep).toLocaleString()}`, `深く吸われる（×${E.drainMul}）`, glow ? '余韻の守りを、捨てる' : '堕ち度が、進む'],
      refuse: [`我慢 ${mp.toLocaleString()} のまま`, glow ? '余韻の守りが、残る' : 'なにも、失わない']
    };
  },

  /** 答えを押した（画面・キー）。受け入れるのは 1 回で。離れるのは、必要な回数だけふりきる */
  pressEncore(answer) {
    const enc = this.encore;
    if (!enc) return false;
    if (answer !== 'refuse') return this.answerEncore('accept');
    enc.pushed += 1;
    if (enc.pushed >= this.encoreNeed(enc)) return this.answerEncore('refuse');
    // まだ、袖をつかまれている：少しだけ、時間を取りもどす
    enc.pushAge = 0;
    enc.age = Math.max(0, enc.age - (this.B.encore.pushBackSec ?? 0));
    this.encoreSay(ENCORE_CLING);
    const u = enc.unit;
    this.emit('anim', { unit: u, tag: 'skill_blowKiss' });
    this.emit('se', { id: 'closeBreath', tx: u.tx, ty: u.ty, gain: 0.7 });
    return false;
  },

  // accept：自分から、もう一回 / timeout：答えられないまま流される / refuse：離れる
  answerEncore(answer) {
    const enc = this.encore;
    if (!enc) return false;
    this.encore = null;
    const pendRub = this.pendingAfterRub;   // おかわりを断ったら、絶頂のあとのこすり合わせへ
    this.pendingAfterRub = null;
    this.stage.end('encore');
    const E = this.B.encore;
    const u = enc.unit;
    u.unlean?.();
    const line = this.encoreVoice(u, answer === 'refuse' ? ENCORE_REFUSE[Math.min(2, enc.beat)] : answer === 'accept' ? ENCORE_YES : ENCORE_TIMEOUT);   // 断ったときは、迷ったぶん、未練の残る声
    this.speak(u, line, { bubble: false });   // 終わりの絵のあいだ、帯に出す
    this.emit('encoreEnd', { answer, name: u.name, line });
    const hero = this.exp.hero;
    const hb = this.body(hero);
    const hy = this.head(hero).y;
    const th = this.theme(u);
    if (answer === 'refuse') {
      this.emit('log', 'encoreRefused', { name: u.name });
      this.showOffPriority = true;   // おかわりを断ったら、次は見せつけ
      if (pendRub) this.later(0.8, () => { if (!this.bound && !this.defeated) this.afterClimaxAct(pendRub); });   // その子ならではの使い道（無ければ、こすり合わせ）
      return true;
    }
    // もう一回：余韻の守りを捨て、戻った MP も差し出して、自分から抱かれにいく
    const p = this.p;
    this.climax.afterglowLeft = 0;
    this.hs.mp = Math.round(this.hs.mp * E.mpKeep);
    if (answer === 'accept') {
      p.stats.encoreCount = (p.stats.encoreCount ?? 0) + 1;
    }
    this.fallSting(answer === 'accept' ? 1 : 0.7);
    this.emit('se', { id: 'girlMock', gain: 0.9, params: { k: 0.7 } });   // 2026-12-07：音の足りなかった場面
    this.fx({ type: 'wash', color: th.main, alpha: 0.3, mode: 'edge', life: 1.4, inSec: 0.1 });
    this.fx({ type: 'flow', from: { x: hb.x, y: hb.y - 10 }, to: this.head(u), shapes: ['heart', 'heart', 'heartLine'], colors: ['#ff2d86', th.main, '#ffd6ec'], count: 26, size: [5, 10], life: 0.8, glow: true });
    this.emit('log', 'encoreAccepted', { name: u.name });
    this.exp.holdBusy?.(E.joinSec);   // 終わりの絵のあいだは、動けない
    this.later(E.joinSec, () => {
      if (this.bound || this.defeated || !this.exp.units.includes(u)) return;
      u.bindImmune = false;
      if (chebyshev(u.tx, u.ty, hero.tx, hero.ty) > 1 || this.bindReachOk?.(u) === false) this.pullToward(u, true);   // 2026-12-12：隣でも、高台の上と下なら詰め直す
      const bindId = ENEMIES_BY_ID[u.speciesId]?.bindSkills?.find((id) => SKILL_DEFS[id]);
      if (!bindId) return;
      this.startBound(u, bindId, true, { answer: 'accept', drainMul: E.drainMul });
      // さっきまで一緒だった子たちも、また加わる
      for (const o of enc.units) {
        if (o === u || !this.exp.units.includes(o) || !this.bound) continue;
        o.bindImmune = false;
        if (chebyshev(o.tx, o.ty, hero.tx, hero.ty) > 1 || this.bindReachOk?.(o) === false) this.pullToward(o, true);   // 2026-12-12：隣でも、高台の上と下なら詰め直す
        const id = ENEMIES_BY_ID[o.speciesId]?.bindSkills?.find((x) => SKILL_DEFS[x]);
        if (id && chebyshev(o.tx, o.ty, hero.tx, hero.ty) <= 1) this.addBoundBinder(o, id);
      }
    });
    return true;
  },

  // 誘いを断った（触れずにやり過ごした）：そのターンは、もう誘ってこない。連鎖も途切れる
  refuseInvite(unit) {
    this.showOffRefusedTurn = this.exp.turnCount;
    this.inviteSequence = null;
    this.temptStreak = null;
    if (unit && this.exp.units.includes(unit)) this.speak(unit, ['ふーん……触らないんだ。……つまんないの', 'がまんできたね。……今回は、ね♡', '見るだけで帰るの？ ……目は、まだこっち見てるけど'][Math.floor(Math.random() * 3)]);
    this.emit('log', 'inviteRefused', { name: unit?.name ?? '' });
  },

  // 誘いに乗った：ターンを使わず、すぐに次の見せつけが来る（同じ子か、見えているほかの子）。その間、ほかの子は動かない
  continueInvite(unit) {
    const SO = this.B.showOff;
    this.sweetBreath();   // 触れて誘いに乗った
    if (this.temptCapturePending) return;   // 3回続けて乗った：次の見せつけではなく、そのまま捕まる
    this.inviteSequence = { last: unit };
    this.stage.begin('invite', { hold: true });
    this.later(SO.chainDelaySec, () => {
      if (!this.inviteSequence || this.defeated || this.bound) { this.stage.end('invite'); return; }
      const hero = this.exp.hero;
      const near = (u) => u.kind === 'enemy' && u.hp > 0 && this.exp.units.includes(u) && this.exp.map.isVisible(u.tx, u.ty)
        && chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= SO.maxDist && !u.bonding;
      const next = near(unit) ? unit : this.exp.units.find(near);
      if (!next) {
        this.inviteSequence = null;
        this.stage.end('invite');
        return;
      }
      this.showOff(next, { chained: true });
    });
  }
};
