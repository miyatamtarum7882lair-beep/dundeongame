// File: src/battle/girls/stage4/brattyMaid.js
// 生意気なネコメイドのしくみ（2026-12-02：遠隔耳舐め魔法を中心に作り直し。前はご主人様ランク・横取り・おあずけ）。なめきって、耳をなめる
//   遠隔耳舐め魔法（girls/stage4/earLick.js）：見えていれば、遠くからずっと耳をなめ続ける。途切れても、かけ直す
//   耳とろけ（girlMeters 'brattyMaid.ear'。0〜100）：耳をなめられるほど、たまる。彼女の口の技・耳なめおさえこみでも、たまる
//     なめられていないと、ターンごとに decay ずつ戻る（彼女が見えないところにいれば、もっと早く）
//     limpAt（30）：骨抜き（拘束から抜けにくい）
//     bothAt（50）：両耳なめ（我慢が多く削られる）
//     zakoAt（70）：ざこ実況「このざこ、耳よわよわ～」。その階の子みんなに居場所を知られる。主人公の攻撃を、ひらりとよける
//     100（耳イキ）：我慢が尽きると、耳だけで果てる。得意技「耳イキさせ」が来る
//   吸う量：耳とろけ 1 ごとに +earDrain
//   力が抜ける：その階でなめられた秒数だけ、主人公の攻撃力が下がる（earLick.js の lickAttackMul。彼女がいる階のあいだ。次の階で戻る）
//   技：耳かして？（すぐに魔法が届く）・両耳なめ（もう片方の耳にも）・耳そうじの誘い（乗ると、両耳とも、すぐ）
import { webCfg } from '../../skillTree.js';
import { STAGE4_DIALOGUE } from '../../../data/dialogue/stage4.js';
import { pick } from '../common.js';
import { lickRealtime, lickEnd, lickAim, lickBoth, earOf, earUp, EAR, lickAttackMul } from './earLick.js';

const ID = 'brattyMaid';
const SYS = STAGE4_DIALOGUE[ID].sys;
const cfg = (c) => webCfg(c.p, ID, c.B)?.kit ?? {};   // スキルウェブの cfg を重ねた数値
const say = (c, e, key) => { if (SYS[key] && c.exp.units.includes(e)) c.speak(e, pick(SYS[key])); };

/** ざこ実況：その階の子みんなに知らせる（1 つの階で 1 回） */
function zakoCall(c, e) {
  const run = c.save.currentRun;
  if (run.bmZakoFloor === run.floor) return;
  run.bmZakoFloor = run.floor;
  for (const u of c.exp.units) if (u.kind === 'enemy' && u.hp > 0) { u.noticed = true; u.lured = true; }
  const hb = c.body(c.exp.hero);
  c.fx({ type: 'callout', x: hb.x, y: c.head(c.exp.hero).y - 110, text: '「みんなー、このざこ、耳よわよわだよ～♡」', color: '#ff5fa8', size: 19, life: 2.4, wobble: 0.06 });
  c.emit('se', { id: 'smugBuzz', gain: 0.9 });
  if (e) say(c, e, 'zako');
  c.emit('log', 'girlNote', { text: `${e?.name ?? '生意気なネコメイド'}に、耳がよわよわだと言いふらされた。その階の子みんなに、居場所を知られた` });
}

/** 耳とろけを足して、ざこ実況を見る */
function soften(c, e, n) {
  const before = earOf(c);
  earUp(c, n);
  if (before < (cfg(c).zakoAt ?? 70) && earOf(c) >= (cfg(c).zakoAt ?? 70)) zakoCall(c, e);
}

/** 耳そうじ・耳かして？：すぐに魔法が届く（両耳なら、そのまま両耳に） */
function lickNow(c, e, { both = false } = {}) {
  const cur = c.bmLick;
  if (cur?.phase === 'lick') {
    if (both || cur.owner !== e.id) lickBoth(c, c.exp.units.find((u) => u.id === cur.owner) ?? e);
    return;
  }
  lickAim(c, e, { fast: true });
  if (both) c.bmLick.wantBoth = true;
}

/** おあずけの雫（前のしくみ。2026-12-02 に無くした）：置かれたままの雫は、ふつうに戻る */
export function pickBrattyBait(c, pk) {
  if (pk.exp > 0) c.heroRegainExp?.(pk.exp);
}

export const brattyMaidKit = {
  id: ID,

  /** リアルタイム：遠隔耳舐め魔法（なめるたびに、耳とろけ。ざこ実況を見る） */
  realtime(dt) {
    lickRealtime(this, dt, (c, e) => {
      if (c.bmLick?.wantBoth) { c.bmLick.wantBoth = false; lickBoth(c, e); }
      if (earOf(c) >= (cfg(c).zakoAt ?? 70)) zakoCall(c, e);
    });
  },

  skillHit(e, pl) {
    const C = cfg(this);
    const n = C.earHit?.[pl.skillId] ?? 0;
    if (n > 0) soften(this, e, n);
    if (pl.skillId === 'bmBait') lickNow(this, e);
    if (pl.skillId === 'bmTail' || pl.skillId === 'bmUlt' || pl.skillId === 'bmCenter') lickNow(this, e, { both: true });
    if (pl.skillId === 'bmBig') {
      // 耳イキさせ：耳とろけを使い切る（そのあと、少しだけ残る）
      if (earOf(this) > (C.bigKeep ?? 40)) this.setMeter(EAR, C.bigKeep ?? 40);
    }
  },

  /** 誘い（耳そうじ、してあげよっか？）に乗った：耳とろけが大きくたまり、両耳とも、すぐになめられる */
  choice(e, skillId, answer) {
    if (answer !== 'accept') return;
    soften(this, e, cfg(this).askEar ?? 30);
    const hb = this.body(this.exp.hero);
    this.fx({ type: 'callout', delay: 0.3, x: hb.x, y: this.head(this.exp.hero).y - 96, text: '耳を、差し出してしまった……', color: '#ff5fa8', size: 19, life: 1.8, wobble: 0.05 });
    this.later(0.5, () => { if (this.exp.units.includes(e)) lickNow(this, e, { both: true }); });
    this.later(0.7, () => say(this, e, 'askYes'));
  },

  /** 耳なめおさえこみ：拘束のあいだ、1 秒ごとに耳とろけ */
  bindSecond(e, b) {
    if (b?.skillId === 'bmPin') soften(this, e, cfg(this).bindEar ?? 4);
  },

  /** 叩かれた：耳舐めの魔法は途切れる（またかけ直してくる） */
  damaged(e) {
    if (this.bmLick?.owner === e.id) lickEnd(this, e, 'hit');
  },

  killed(e) {
    if (this.bmLick?.owner === e.id) lickEnd(this, e, 'hit');
  },

  /** なめられていないと、耳とろけが戻る */
  turnEnd() {
    if (this.bmLick?.phase === 'lick' || earOf(this) <= 0) return;
    const seen = this.exp.units.some((u) => u.speciesId === ID && u.hp > 0 && this.exp.map.isVisible(u.tx, u.ty));
    earUp(this, -(cfg(this).decay ?? 3) * (seen ? 1 : 2));
  },

  /** 耳とろけ zakoAt から：主人公の攻撃を、ひらりとよける */
  defendSelf(e) {
    const C = cfg(this);
    const soft = earOf(this);
    if (soft < (C.zakoAt ?? 70) || Math.random() >= (C.dodge ?? 0.3)) return null;
    const b = this.body(e);
    this.fx({ type: 'callout', x: b.x, y: this.head(e).y - 40, text: pick(['耳とろとろで、当たんないよ～ｗ', 'よけた～♡', 'ふらふらじゃん、ざこ♡']), color: '#ff5fa8', size: 18, life: 1.0, rise: 12 });
    return { dodge: true };
  },

  /** 力が抜ける：耳をなめられた秒数だけ、だれを叩いても弱い（彼女がいる階のあいだ） */
  defendOther() {
    const m = lickAttackMul(this);
    return m < 1 ? { mul: m } : null;
  },

  /** 耳とろけが高いほど、吸う量が増える */
  drainMul() {
    return 1 + (cfg(this).earDrain ?? 0.006) * earOf(this);
  },

  weights(e, actions, dist) {
    const soft = earOf(this);
    const licking = this.bmLick?.phase === 'lick';
    for (const a of actions) {
      if (a.skillId === 'bmBait') a.weight = licking ? 0 : a.weight * (dist >= 2 ? 4 : 1);
      if (a.skillId === 'bmSnatch') a.weight *= licking ? 2 : 1;
      if (a.skillId === 'bmBig') a.weight = soft >= 100 ? a.weight * 6 : soft >= 80 ? a.weight : 0;
    }
  }
};
