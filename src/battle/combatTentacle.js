// File: src/battle/combatTentacle.js
// Combat のメソッド群：触手で、レベルのオーブ・ウェブのオーブに吸いつく（2026-12-17。数値は balance の tentacle・言葉は data/tentacleLines.js）。
//   触手を使う子（data/tentacles.js の TENTACLE_OF）が、reach マス以内にいると、ときどき襲うかわりに、触手で狙う（予告）。
//     ・構えた番：左下の、狙った玉（レベルの宝石・勇者のウェブ）のそばに、その子の色の魔法陣が開く
//     ・その子の次の番：まだ reach マス以内にいれば、魔法陣から触手が伸びて、玉に吸いつく。離れていれば、届かない
//   吸いついたあいだ（その子の番ごとに 1 回。turns 回まで）：
//     ・宝石：レベルが levels 段ずつ吸われる（ぐぽっ。こぶになって、触手を上っていく）
//     ・ウェブ：次に果てたとき、濃さに溶けこんで吸われるノードが +1（1 回の吸いつきで webMax まで。果てるか、拠点で消える）
//     ・どちらも、経験値の濃さが density 上がる
//   reach マスより離れれば、外れる。吸われているのに同じマスにとどまったら、自分から吸わせた（堕ち度。fallSting stayFall）
//   見た目は ui/tentacleFx.js（触手の絵は ui/statSqueezeFx.js の drawTailSuck を使う）。触手は、女の子の絵からは伸ばさない
import { chebyshev } from '../dungeon/gridMath.js';
import { tentacleOf } from '../data/tentacles.js';
import { ONOMA_TENTACLE } from '../data/onomatopoeia.js';
import { TENTACLE_WINDUP_LINES, TENTACLE_LATCH_LINES, TENTACLE_PULSE_LINES, TENTACLE_STAY_LINES, TENTACLE_WHIFF_LINES, TENTACLE_END_LINES } from '../data/tentacleLines.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const T = (c) => c.B.tentacle ?? {};

export const tentacleMethods = {
  /** その子が、触手を使う子か */
  tentacler(e) {
    return Boolean(e && e.kind === 'enemy' && tentacleOf(e.speciesId));
  },

  tentacleBlocked() {
    return Boolean(this.bound || this.solo || this.defeated || this.choice || this.encore || this.climax?.isClimax?.() || this.exp?.arena || this.exp?.base);
  },

  /** いま吸いついている・構えている（HUD 用。副作用なし） */
  tentacleView() {
    const s = this.tentacleState;
    return s ? { phase: s.phase, target: s.target, type: s.type, color: s.color, left: s.left, name: s.name } : null;
  },

  /** 勇者のウェブに入った触手の吸いつき（次の絶頂で、溶けこむノード +N） */
  tentacleWeb() {
    return this.save.currentRun?.tentacleWeb ?? 0;
  },

  // ================= 敵の番（exploration.actEnemy から）。構えた・吸いついた・吸ったら true =================
  tentacleAct(e, boundPhase = false) {
    if (boundPhase || !this.tentacler(e) || e.hp <= 0) return false;
    const C = T(this);
    const hero = this.exp?.hero;
    if (!hero) return false;
    const st = this.tentacleState;
    const reach = C.reach ?? 3;
    if (st && st.by === e.id) {
      if (this.tentacleBlocked()) { this.tentacleEnd('cancel'); return false; }
      const far = chebyshev(e.tx, e.ty, hero.tx, hero.ty) > reach;
      if (st.phase === 'windup') {
        if (far) { this.tentacleEnd('whiff'); return true; }
        this.tentacleLatch(e);
        return true;
      }
      if (far) { this.tentacleEnd('escape'); return false; }   // 離れた：外れる（その子は、ふつうに動く）
      this.tentaclePulse(e);
      return true;
    }
    if (st || this.tentacleBlocked()) return false;
    if (e.greeter && !e.greeterFree) return false;
    if (e.intent?.skillId) return false;   // 予告した技は、そのまま使う
    const turn = this.exp?.turnCount ?? 0;
    if ((e.tentacleAt ?? -Infinity) + (C.cooldown ?? 8) > turn) return false;
    if (chebyshev(e.tx, e.ty, hero.tx, hero.ty) > reach) return false;
    if (Math.random() >= (C.chance ?? 0.24)) return false;
    this.tentacleWindup(e);
    return true;
  },

  /** 構え：狙った玉のそばに、魔法陣が開く。次のその子の番に吸いつく */
  tentacleWindup(e, target = Math.random() < (T(this).webChance ?? 0.4) ? 'web' : 'level') {
    const hero = this.exp.hero;
    const color = this.theme(e)?.main ?? '#ff6fb5';
    e.tentacleAt = this.exp?.turnCount ?? 0;
    e.setDir?.(Math.sign(hero.tx - e.tx), Math.sign(hero.ty - e.ty));
    this.tentacleState = { phase: 'windup', by: e.id, name: e.name, color, target, type: tentacleOf(e.speciesId), left: T(this).turns ?? 3, total: 0, web: 0, at: null };
    const what = target === 'web' ? 'ウェブのオーブ' : 'レベルのオーブ';
    this.fx({ type: 'callout', x: this.body(e).x, y: this.head(e).y - 70, text: `触手が、${what}を狙ってる……♡`, color, size: 20, life: 1.7, wobble: 0.04 });
    this.speak?.(e, pick(TENTACLE_WINDUP_LINES[target]));
    this.emit('se', { id: 'tentacleOut', gain: 0.9 });
    this.emit('log', 'girlNote', { text: `${e.name}の魔法陣が、${what}のそばに開いた……（次の番に、触手が吸いつく。${T(this).reach ?? 3} マスより離れれば、届かない）` });
    this.emit('tentacle', { phase: 'windup', target, color, type: this.tentacleState.type, by: e.id });
  },

  /** 吸いつく（最初のひと吸いも） */
  tentacleLatch(e) {
    const st = this.tentacleState;
    const hero = this.exp.hero;
    st.phase = 'latch';
    st.at = { x: hero.tx, y: hero.ty };
    this.emit('anim', { unit: e, tag: 'attack' });
    this.fx({ type: 'callout', x: this.body(e).x, y: this.head(e).y - 70, text: st.target === 'web' ? 'ウェブに、ぐぽっ♡' : 'オーブに、ぐぽっ♡', color: st.color, size: 22, life: 1.5, wobble: 0.05 });
    this.speak?.(e, pick(TENTACLE_LATCH_LINES[st.target]));
    this.emit('se', { id: 'tentacleGupo', gain: 1.0 });
    this.emit('log', 'girlNote', { text: `${e.name}の触手が、${st.target === 'web' ? 'ウェブのオーブ' : 'レベルのオーブ'}に吸いついた……（${T(this).reach ?? 3} マスより離れれば、外れる）` });
    this.emit('tentacle', { phase: 'latch', target: st.target, color: st.color, type: st.type, by: e.id });
    this.tentaclePulse(e, true);
  },

  /** ひと吸い */
  tentaclePulse(e, first = false) {
    const C = T(this);
    const st = this.tentacleState;
    const hero = this.exp.hero;
    st.left -= 1;
    let lost = 0;
    if (st.target === 'level') {
      const res = this.drainHeroExp(0, { exact: this.expForLevels(C.levels ?? 1), focus: true });
      lost = res?.levelsLost ?? 0;
      st.total += lost;
      if (res?.lost > 0) this.gainDrainExperience?.(e, res.units ?? res.lost);
    } else {
      const run = this.save.currentRun;
      const max = C.webMax ?? 2;
      if (st.web < max) {
        st.web += 1;
        run.tentacleWeb = Math.min(C.webCap ?? 4, (run.tentacleWeb ?? 0) + 1);
        st.total += 1;
      }
    }
    if ((C.density ?? 0) > 0) this.addDensity?.(C.density, { noMpCut: true });
    // 吸われているのに、同じマスにとどまった：自分から吸わせた（最初のひと吸いは、まだ選んでいない）
    const stayed = !first && st.at && st.at.x === hero.tx && st.at.y === hero.ty;
    st.at = { x: hero.tx, y: hero.ty };
    if (stayed) {
      this.fallSting?.(C.stayFall ?? 0.3, 'choice');
      if (Math.random() < 0.5) this.speak?.(e, pick(TENTACLE_STAY_LINES));
    } else if (!first && Math.random() < 0.55) this.speak?.(e, pick(TENTACLE_PULSE_LINES));
    const hb = this.body(hero);
    this.fx({ type: 'onoma', text: pick(ONOMA_TENTACLE), x: hb.x + 46, y: this.head(hero).y - 18, size: 22 });
    this.emit('se', { id: 'tentacleGupo', gain: 0.95 });
    this.emit('tentacle', { phase: 'pulse', target: st.target, color: st.color, type: st.type, by: e.id, lost });
    this.emit('log', 'girlNote', { text: st.target === 'web'
      ? `${e.name}の触手に、ウェブを吸われた（次に果てたとき、溶けこむノード +${this.tentacleWeb()}）`
      : `${e.name}の触手に、レベルを吸われた（−${lost}）` });
    this.emit('persist');
    if (st.left <= 0) this.tentacleEnd('done');
  },

  /** 離れる。why：done 吸いきった・escape 離れて外れた・whiff 届かなかった・cancel 場面が変わった */
  tentacleEnd(why = 'cancel') {
    const st = this.tentacleState;
    if (!st) return;
    this.tentacleState = null;
    const e = this.exp?.units?.find((u) => u.id === st.by);
    const alive = e && e.hp > 0;
    if (why === 'whiff' || why === 'escape') {
      if (alive) {
        this.speak?.(e, pick(TENTACLE_WHIFF_LINES));
        this.fx({ type: 'callout', x: this.body(e).x, y: this.head(e).y - 70, text: why === 'whiff' ? 'すかっ……' : 'ちゅぽんっ', color: '#cfc4dc', size: 18, life: 1.2 });
      }
      this.emit('log', 'girlNote', { text: why === 'whiff' ? `${st.name}の触手は、届かなかった` : `${st.name}の触手が、外れた` });
    } else if (why === 'done') {
      if (alive) this.speak?.(e, pick(TENTACLE_END_LINES));
      this.emit('se', { id: 'statVacuumGulp', gain: 0.9 });
      this.emit('log', 'girlNote', { text: st.target === 'web'
        ? `${st.name}の触手が、ちゅぽんっと離れた……（次に果てたとき、溶けこむノード +${this.tentacleWeb()}）`
        : `${st.name}の触手が、ちゅぽんっと離れた……（レベル ぜんぶで −${st.total}）` });
    }
    this.emit('tentacle', { phase: 'end', why, target: st.target, color: st.color, type: st.type, by: st.by });
  },

  /** 絶頂の溜めを開いた（combatDensity.openClimaxPool）：ウェブに入った吸いつきは、使いきる */
  tentacleWebSpent() {
    if (this.save.currentRun) this.save.currentRun.tentacleWeb = 0;
  },

  /** 階をまたがない（ウェブに入った分は、果てるか拠点まで残る） */
  tentacleFloorStart() {
    if (this.tentacleState) this.tentacleEnd('cancel');
  }
};
