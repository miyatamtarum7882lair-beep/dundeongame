// File: src/ui/hudSlots.js
// 左上の HUD の枠：スキル（武器技 2・汎用 2）・必殺ゲージ・深呼吸・付けられ物・レリック。押すとすぐ使う。カーソルを合わせると説明
//   2026-12-27：スキルの枠を、28px → 48px に。下に名前、左上に数字キー。合わせると、白いふちで大きくなり、当たるマスが、マップに出る（src/app/draw/mapMarks.js）
//     大きさは、設定の「文字の大きさ」に従う（uiKit の hudScaleOf）。枠を描くのは hud/slotIcon.js・説明は hud/slotTips.js
//   レリックは同じ物をまとめて ×n、8 つで折り返し、16 種類を超えたら最後の枠を「+N」に
//   bottom：枠のいちばん下（連続絶頂の残りなどは、これより下に描く）
import { nowSec } from '../core/util.js';
import { RUN_SKILLS_BY_ID } from '../data/runSkills.js';
import { keyName } from '../data/keys.js';
import { heldRelics } from '../battle/relicSystem.js';
import { FORCED_GEAR } from '../data/forcedGear.js';
import { FinGauge } from './finGauge.js';
import { hudScaleOf } from './uiKit.js';
import { HERO_BARS_BOTTOM } from './hud/heroBars.js';
import { drawSlotIcon } from './hud/slotIcon.js';
import { createSlotTips, gearFloorsLeft } from './hud/slotTips.js';
import { drawTip } from './hud/tip.js';

const X = 16;
const Y = HERO_BARS_BOTTOM + 12;   // 魔力と武器の下
const SKILL = 48;        // スキルの枠（文字の大きさ「標準」のとき）
const SMALL = 30;        // レリック・付けられ物の枠
const NAME_H = 18;       // スキルの枠の下の、名前の分
const FIN = { w: 172, h: 36 };   // 必殺ゲージ（2026-12-16：横長のカプセル。ui/finGauge.js）
const PER_ROW = 8;
const RELIC_MAX = PER_ROW * 2;
const BREATH_COLORS = { scent: '#ff9fd0', bound: '#ff9fd0', limit: '#d9b8ff' };

/**
 * @param {object} o
 * @param {object} o.B
 * @param {object} o.save
 * @param {object} o.combat
 * @param {object} o.clock  clock.time（光の明滅）
 * @param {object} o.input  input.pointer（カーソル）
 * @param {() => boolean} o.isTitle  タイトル画面が出ているか
 * @param {() => boolean} o.atBase  拠点にいるか
 * @param {(slot: object) => void} [o.onHover]  別の枠に合わせた（音）
 */
export function createHudSlots({ B, save, combat, clock, input, isTitle, atBase, onHover = null }) {
  const font = B.ui.fontFamily;
  const slots = [];        // このコマの枠（{ kind, x, y, w, h, … }）
  const finGauge = new FinGauge({ font });
  const tipOf = createSlotTips({ B, save, combat });
  const sealAt = { slam: -9, deny: -9, open: -9 };   // 封印の見た目（2026-12-21）：錠が落ちてくる・押しても開かない・解けた。秒は実時間
  let bottom = 0;
  let k = 1;               // 大きさ
  let hov = null;          // 合わせている枠
  let hovKey = '';

  const px = (n) => Math.round(n * k);
  const run = () => save.currentRun;

  function sealEvent({ phase, delay = 0 } = {}) {
    const key = phase === 'on' ? 'slam' : phase === 'off' ? 'open' : phase === 'deny' ? 'deny' : null;
    if (key) sealAt[key] = nowSec() + delay;
  }

  /** その位置の枠（無ければ null） */
  function slotAt(x, y) {
    return slots.find((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) ?? null;
  }
  function hover() {
    const p = input.pointer;
    return p.overCanvas && !isTitle() ? slotAt(p.x, p.y) : null;
  }
  const same = (kind, id) => hov?.kind === kind && (id === undefined || hov.id === id);

  /** 枠を 1 つ：当たりの四角を覚えて、描く */
  function put(g, slot, x, y, s, look) {
    slots.push({ ...slot, x, y, w: s, h: s });
    const now = nowSec();
    drawSlotIcon(g, x, y, s, look, { font, time: clock.time, seal: { slam: now - sealAt.slam, deny: now - sealAt.deny, open: now - sealAt.open } });
  }

  // ---- いちばん上の段：スキル・必殺ゲージ・深呼吸 ----
  function drawSkill(g, id, i, x, s) {
    const S = RUN_SKILLS_BY_ID[id];
    const taken = Boolean(run().skillTaken?.[id]);   // 補習で取り上げられている（封印と同じ見た目）
    const mana = combat.skillMana(id);
    const sealed = (combat.heroSealed?.() ?? 0) || run().skillCopied?.[id] || (taken ? 1 : 0);
    put(g, { kind: 'skill', id, key: i + 1 }, x, Y, s, {
      icon: S.icon, color: S.color ?? '#ffe066', name: S.name, key: keyName(`skill${i + 1}`, { short: true }), ready: run().hero.mana >= mana && !sealed, glow: true, mana, sealed, hover: same('skill', id)
    });
  }
  /** 必殺技・必殺魔法（2026-12-13：必殺ゲージ。T キー） */
  function drawFinisher(g, x, s) {
    const w = px(FIN.w);
    const h = px(FIN.h);
    const y = Y + Math.round((s - h) / 2);
    const sealed = combat.heroSealed?.() ?? 0;
    slots.push({ kind: 'finisher', x, y, w, h });
    finGauge.draw(g, x, y, w, h, { fin: combat.finDef(), value: combat.finGauge(), max: combat.finNeed(), k: combat.finGauge() / combat.finNeed(), ready: !combat.finWait() && !sealed, hover: same('finisher'), sealed, time: clock.time });
    return x + w + px(12);
  }
  /** 深呼吸（2026-12-09。勇者のウェブで覚える。N キー。ターンを使わない）：拘束中も押せる */
  function drawBreath(g, x, s) {
    const bound = Boolean(combat.bound);
    const used = bound && combat.bound.breathUsed;
    const mana = combat.skillMana('deepBreath');
    const sealed = (bound ? 0 : combat.heroSealed?.() ?? 0) || (used ? 1 : 0);
    put(g, { kind: 'breath' }, x, Y, s, {
      icon: '〜', color: BREATH_COLORS[combat.breathMode?.()] ?? '#bfe8ff', name: '深呼吸', key: keyName('breath', { short: true }), ready: run().hero.mana >= mana && !sealed, glow: true, mana, sealed, hover: same('breath')
    });
  }
  /** 上の段を描いて、次の段の y を返す */
  function drawTopRow(g) {
    const s = px(SKILL);
    const gap = px(12);
    let x = X;
    combat.skillSlotIds().forEach((id, i) => { drawSkill(g, id, i, x, s); x += s + gap; });
    if (save.persistent.baseUpgrades?.finForm && combat.finDef?.() && combat.finCfg?.().enabled) x = drawFinisher(g, x, s);
    if (combat.breathKnown?.()) { drawBreath(g, x, s); x += s + gap; }
    return x > X ? Y + s + px(NAME_H) + 4 : Y;
  }

  // ---- 下の段：付けられ物・レリック ----
  /** 小さい枠を、8 つずつ並べる。次の段の y を返す */
  function drawSmallRows(g, y, list, look) {
    const s = px(SMALL);
    const step = s + px(6);
    list.forEach((it, i) => put(g, it.slot, X + (i % PER_ROW) * step, y + Math.floor(i / PER_ROW) * step, s, look(it)));
    return y + Math.ceil(list.length / PER_ROW) * step;
  }
  /** 付けられ物（デメリット装備。2026-12-02）：レリックとは別の段に、赤い鎖の枠で。角に「あと何階で外れるか」 */
  function drawGears(g, y) {
    const gears = (run().relics ?? []).filter((r) => r.forced && FORCED_GEAR[r.id]);
    if (!gears.length) return y;
    g.save();
    g.font = `bold ${px(12)}px ${font}`;
    g.textAlign = 'left';
    g.textBaseline = 'top';
    g.fillStyle = '#ff7f93';
    g.fillText('⛓ 付けられている（デメリット）', X, y);
    g.restore();
    return drawSmallRows(g, y + px(17), gears.map((r) => ({ slot: { kind: 'gear', id: r.id, gear: r } })), ({ slot }) => ({
      icon: FORCED_GEAR[slot.id].icon ?? '⛓', color: '#ff4f6a', ready: true, glow: true, corner: `${gearFloorsLeft(B, run(), slot.gear)}階`, chain: true, hover: hov?.kind === 'gear' && hov.gear === slot.gear
    }));
  }
  function drawRelics(g, y) {
    const held = heldRelics({ relics: (run().relics ?? []).filter((r) => !r.forced) }, B);
    const many = held.length > RELIC_MAX;
    const list = (many ? held.slice(0, RELIC_MAX - 1) : held).map((h) => ({ slot: { kind: 'relic', id: h.id }, h }));
    if (many) list.push({ slot: { kind: 'relicMore', id: 'more', rest: held.slice(RELIC_MAX - 1) } });
    return drawSmallRows(g, y, list, ({ slot, h }) => (h
      ? { icon: h.def.icon ?? '◇', color: h.def.cursed ? '#ff4fa3' : '#d9a6ff', ready: true, glow: Boolean(h.def.cursed), corner: h.def.cursed ? '☠' : h.n > 1 ? `×${h.n}` : '', hover: same('relic', slot.id) }
      : { icon: `+${slot.rest.length}`, color: '#d9a6ff', ready: true, hover: same('relicMore') }));
  }

  function draw(g) {
    k = hudScaleOf(save);
    hov = hover();
    const key = hov ? `${hov.kind}:${hov.id ?? ''}` : '';
    if (key && key !== hovKey) onHover?.(hov);
    hovKey = key;
    slots.length = 0;
    bottom = 0;
    if (atBase()) return;
    drawRelics(g, drawGears(g, drawTopRow(g)));
    for (const r of slots) bottom = Math.max(bottom, r.y + r.h + (r.kind === 'skill' ? px(NAME_H) : 0));
  }

  /** カーソルを合わせた枠の説明（いちばん前に描く） */
  function drawTooltip(g) {
    const r = hover();
    const tip = r && tipOf(r);
    if (!tip) return;
    const named = r.kind === 'skill' || r.kind === 'breath';   // 名前の下から
    drawTip(g, { ...tip, font, k, width: B.render.logicalWidth, at: { x: r.x, y: r.y, w: r.w, h: r.h + (named ? px(NAME_H) : 0) } });
  }

  return {
    draw,
    drawTooltip,
    slotAt,
    slotsOf: (kind) => slots.filter((s) => s.kind === kind),
    /** カーソルの下の枠（カーソルの形・当たるマスの下見に） */
    hovered: hover,
    /** 必殺ゲージに吸いつかれた（battle/combatFinSuck.js の 'finSuck'） */
    finSuck: (ev) => finGauge.event(ev),
    /** 封印の見た目（'heroSealHud'：on 錠が落ちる・off 解けた・deny 押しても開かない） */
    sealEvent,
    get bottom() { return bottom; }
  };
}
