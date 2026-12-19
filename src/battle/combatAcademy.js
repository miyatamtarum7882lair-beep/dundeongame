// File: src/battle/combatAcademy.js
// サキュバス学園の子（2026-12-18。docs/academy/design.md）：看板のしくみ ＝ 続いている搾り取り。
//   1 つのしくみに、続いている状態が 1 つ（this.acaStates[key]。key：hipSway 腰振り・crest 淫紋・cleavage 谷間の夜・kissMark 吸い口・toePick 足指つまみ・padlock 愛の南京錠・
//     heartHands ハートのお手々・hipDrop ヒップドロップ・lickUp 舐めあげ・candy 飴玉・stocking ストッキングでこす・flick でこぴん・
//     fanService ファンサ・bustPress 乳圧・pafu ぱふぱふ・thighPinch 太ももではさむ・heartbeat 心音のポンプ・stringPull 糸引き・
//     scale 胸の天秤・loosen ほぐれ（ほぐし蹴り）・bosom 懐のぬくもり・thighClamp 太もも挟み・lift リフティング）。
//   それぞれの中身は battle/girls/academy/<子>.js の Mech（turn・end・climaxOpen・climaxEnd・webMelt・climaxMul・nodeTaker・harvester・status・methods）。
//   ここは、そのまとめ役：主人公のターンの終わり・階を移る・拠点・彼女が倒れた・果てた、を、それぞれの Mech へ配る。
//   HUD の演出へは 'aca' を 1 本だけ出す（{ key, phase, ... }。ui/academyFx.js）。
//   決まり：どの状態も、かならず終わる（ターン・離れる・見えない所へ・彼女を倒す・階を移る・拠点 のどれか）。
import { ACADEMY_MECHS } from './girls/academy/index.js';

const turnOf = (c) => c.exp?.turnCount ?? 0;
const floorOf = (c) => c.save?.currentRun?.floor ?? 1;
const mechOf = (key) => ACADEMY_MECHS[key] ?? null;
const call = (c, st, name, ...args) => mechOf(st.key)?.[name]?.call(c, st, ...args);
const liveUnit = (c, u) => Boolean(u && u.hp > 0 && c.exp?.units.includes(u));

export const academyMethods = {
  /** そのしくみの、続いている状態（無ければ null） */
  aca(key) {
    return this.acaStates?.[key] ?? null;
  },

  acaList() {
    return Object.values(this.acaStates ?? {});
  },

  /** その状態を始めた子（倒れている・いなければ null） */
  acaUnit(st) {
    if (!st) return null;
    return this.exp?.units.find((u) => u.id === st.by && u.kind === 'enemy' && u.hp > 0) ?? null;
  },

  /** 状態を始める（同じしくみの状態が残っていれば、先に終える） */
  acaStart(key, e, data = {}) {
    this.acaStates ??= {};
    if (this.acaStates[key]) this.acaEnd(key, 'replace');
    const st = { key, by: e.id, name: e.name, speciesId: e.speciesId, color: this.theme(e)?.main ?? '#ff6fb5', floor: floorOf(this), at: turnOf(this), ...data };
    this.acaStates[key] = st;
    return st;
  },

  /**
   * 状態を終える。why：done ターンがたった・away / unseen / snap 離れた・killed 彼女が倒れた・floor 階を移った・climax / harvest / wash 果てた など。
   *   その Mech の end が、HUD の 'off' と、知らせを出す
   */
  acaEnd(key, why = 'done') {
    const st = this.acaStates?.[key];
    if (!st) return false;
    delete this.acaStates[key];
    try { mechOf(key)?.end?.call(this, st, why); } catch (err) { console.error(err); this.emit('aca', { key, phase: 'off', why }); }
    return true;
  },

  /** 終わったあとの、見た目だけの名残（谷間から浮かんだオーブが、しばらく小さい など）。turns ターンで戻る（HUD へ 'restore'） */
  acaLinger(key, turns) {
    this.acaLingers ??= {};
    this.acaLingers[key] = turnOf(this) + Math.max(0, turns);
  },

  acaLingerClear(key) {
    if (this.acaLingers?.[key] == null) return;
    delete this.acaLingers[key];
    this.emit('aca', { key, phase: 'restore' });
  },

  // ================= 主人公のターンの終わり・階・拠点・彼女が倒れた =================
  academyTurn() {
    for (const [key, until] of Object.entries(this.acaLingers ?? {})) if (turnOf(this) >= until) this.acaLingerClear(key);
    for (const st of this.acaList()) {
      if (this.acaStates[st.key] !== st) continue;   // 先の Mech が終わらせた
      if (floorOf(this) !== st.floor) { this.acaEnd(st.key, 'floor'); continue; }
      const girl = this.acaUnit(st);
      if (!girl) { this.acaEnd(st.key, 'killed'); continue; }
      if (this.defeated) continue;
      call(this, st, 'turn', girl);
    }
  },

  /** 階を移った：続いている搾り取りは、持ちこまない */
  academyFloorStart() {
    for (const st of this.acaList()) this.acaEnd(st.key, 'floor');
    for (const key of Object.keys(this.acaLingers ?? {})) this.acaLingerClear(key);
  },

  /** 拠点：ぜんぶ持ちこまない */
  academyBaseReset() {
    this.acaStates = {};
    this.acaLingers = {};
    this.emit('aca', { clear: true });
  },

  /** 彼女が倒れた（その子の Kit の killed から）：その子の状態は、ぜんぶ終わる */
  academyKilled(e) {
    for (const st of this.acaList()) if (st.by === e?.id) this.acaEnd(st.key, 'killed');
  },

  // ================= 果てた =================
  /** 絶頂で吸われるノードの上乗せ（淫紋の画数ぶん。combatDensity.climaxWebCount から） */
  academyWebMelt() {
    let n = 0;
    for (const st of this.acaList()) n += Math.max(0, call(this, st, 'webMelt') ?? 0);
    return n;
  },

  /**
   * 果てた瞬間（combatDensity.openClimaxPool から。溜めを作った直後）：
   *   倍率（完成した淫紋）・溶けたウェブの行き先（淫紋・あいた南京錠）・収穫の行き先（あいた南京錠）を溜めに書いて、それぞれの Mech へ知らせる
   */
  academyClimaxOpen(pool) {
    const list = this.acaList();
    if (!pool || !list.length) return;
    for (const st of list) {
      const mul = call(this, st, 'climaxMul') ?? 1;
      if (mul > 0 && mul !== 1) { pool.mul *= mul; pool.acaMul = (pool.acaMul ?? 1) * mul; }
      const taker = call(this, st, 'nodeTaker');
      if (liveUnit(this, taker)) pool.nodeTaker = taker;
      const harv = call(this, st, 'harvester');
      if (liveUnit(this, harv)) pool.harvester = harv;
    }
    for (const st of list) if (this.acaStates[st.key] === st) call(this, st, 'climaxOpen');
    const h = pool.harvester;
    if (h && !(this.climaxBinders?.() ?? []).some((b) => b.unit === h)) {
      // 拘束している子ではない所から：主人公から、鍵の彼女へ流れていく
      const hero = this.exp.hero;
      const hb = this.body(hero);
      for (let w = 0; w < 3; w++) {
        this.fx({ type: 'flow', delay: 0.3 + 0.5 * w, from: { x: hb.x, y: hb.y - 20 }, to: { x: this.body(h).x, y: this.head(h).y + 20 }, shapes: ['heart', 'dot', 'heartLine'], colors: ['#ff2d86', this.theme(h).main, '#ffd6ec'], count: 22, size: [5, 11], life: 1.0, spread: 26, glow: true });
      }
    }
  },

  /** 果て終わった（combatClimax の climaxEnd から） */
  academyClimaxEnd() {
    for (const st of this.acaList()) if (this.acaStates[st.key] === st) call(this, st, 'climaxEnd');
  },

  /** あいた南京錠・ハートのお手々：この絶頂の収穫は、ぜんぶ その彼女へ（combatBind.gainDrainExperience から）。ふだんは null */
  academyHarvester(enemy) {
    const h = this.climaxPool?.harvester;
    return h && h !== enemy && liveUnit(this, h) ? h : null;
  },

  // ================= 技の回想・状態異常の管理 =================
  /** 続いている状態の一覧（battle/fxLab.js） */
  academyStatus() {
    return this.acaList().map((st) => {
      const s = mechOf(st.key)?.status?.call(this, st) ?? {};
      return { key: st.key, label: s.label ?? mechOf(st.key)?.name ?? st.key, detail: [st.name, s.detail].filter(Boolean).join('・'), color: st.color };
    });
  },

  // それぞれの子のしくみ（hipSwayStart・crestStroke・cleavageSink・kissMarkAdd・toePickStart・padlockStart など）
  ...Object.assign({}, ...Object.values(ACADEMY_MECHS).map((m) => m.methods ?? {}))
};
