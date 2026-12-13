// File: src/ui/hudSlots.js
// 左上の HUD の枠：スキル（武器技 2・汎用 2）・アイテム・レリック。押すとすぐ使う。カーソルを合わせると説明（2026-11-27 に main.js から切り出した）
//   レリックは同じ物をまとめて ×n、8 つで折り返し、16 種類を超えたら最後の枠を「+N」に
//   bottom：枠のいちばん下（堕ち度・濃さのゲージは、これより下に描く）
import { RUN_SKILLS_BY_ID } from '../data/runSkills.js';
import { ITEMS, ITEM_IDS } from '../data/shopCatalog.js';
import { heldRelics, relicDef } from '../battle/relicSystem.js';
import { FORCED_GEAR } from '../data/forcedGear.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';

/**
 * @param {object} o
 * @param {object} o.B
 * @param {object} o.save
 * @param {object} o.combat
 * @param {object} o.clock  clock.time（光の明滅）
 * @param {object} o.input  input.pointer（カーソル）
 * @param {() => boolean} o.isTitle  タイトル画面が出ているか
 * @param {() => boolean} o.atBase  拠点にいるか
 */
export function createHudSlots({ B, save, combat, clock, input, isTitle, atBase }) {
  const slots = [];
  let bottom = 0;

  const SLOT = { size: 28, gap: 6, x: 16, y: 74 };
  /** 必殺の枠（2026-12-13）：枠の中が下から満ちていく。満タンで光って脈打ち、角に「T」 */
  function drawFinSlot(g, x, y, o) {
    const size = SLOT.size;
    const k = Math.max(0, Math.min(1, o.k));
    const full = k >= 1;
    const pulse = full ? 0.5 + 0.5 * Math.sin(clock.time * 5) : 0;
    const col = o.fin.color;
    g.save();
    g.fillStyle = 'rgba(20, 14, 30, 0.9)';
    g.beginPath();
    g.roundRect(x, y, size, size, 7);
    g.fill();
    g.save();
    g.clip();
    const h = size * k;
    const grad = g.createLinearGradient(0, y + size, 0, y);
    grad.addColorStop(0, full ? col : 'rgba(255, 120, 190, 0.55)');
    grad.addColorStop(1, full ? '#ffffff' : col);
    g.globalAlpha = full ? 0.55 + 0.3 * pulse : 0.42;
    g.fillStyle = grad;
    g.fillRect(x, y + size - h, size, h);
    g.globalAlpha = 1;
    if (!full && h > 1) {   // 水面のゆらぎ
      g.strokeStyle = '#ffffff';
      g.globalAlpha = 0.55;
      g.lineWidth = 1.2;
      g.beginPath();
      for (let i = 0; i <= 10; i++) {
        const px = x + (size * i) / 10;
        const py = y + size - h + Math.sin(clock.time * 4 + i * 0.9) * 1.4;
        i ? g.lineTo(px, py) : g.moveTo(px, py);
      }
      g.stroke();
      g.globalAlpha = 1;
    }
    g.restore();
    g.strokeStyle = full ? col : 'rgba(200, 170, 210, 0.7)';
    g.lineWidth = o.hover ? 3 : full ? 2.5 : 2;
    g.shadowColor = col;
    g.shadowBlur = full ? 8 + 10 * pulse : 0;
    g.beginPath();
    g.roundRect(x, y, size, size, 7);
    g.stroke();
    g.shadowBlur = 0;
    g.font = `bold ${full ? 19 : 17}px ${B.ui.fontFamily}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = full ? '#ffffff' : 'rgba(255, 230, 245, 0.75)';
    g.fillText(o.fin.icon, x + size / 2, y + size / 2 + 1);
    g.font = `bold 10px ${B.ui.fontFamily}`;
    g.lineWidth = 3;
    g.strokeStyle = 'rgba(0, 0, 0, 0.85)';
    const tag = full ? 'T' : `${Math.floor(k * 100)}%`;
    g.textAlign = 'right';
    g.textBaseline = 'bottom';
    g.strokeText(tag, x + size - 3, y + size - 2);
    g.fillStyle = full ? col : '#ffd6ec';
    g.fillText(tag, x + size - 3, y + size - 2);
    if (o.sealed) {
      g.fillStyle = 'rgba(40, 20, 80, 0.6)';
      g.fillRect(x, y, size, size);
    }
    g.restore();
  }

  function drawSlot(g, x, y, o) {
    const size = SLOT.size;
    const ready = o.ready;
    const pulse = ready && o.glow ? 0.5 + 0.5 * Math.sin(clock.time * 3) : 0;
    g.save();
    g.fillStyle = o.chain ? 'rgba(60, 6, 20, 0.92)' : 'rgba(20, 14, 30, 0.9)';   // 付けられ物：暗い赤
    g.strokeStyle = ready ? o.color : 'rgba(160, 160, 190, 0.6)';
    g.lineWidth = o.hover ? 3 : 2;
    g.shadowColor = o.color;
    g.shadowBlur = ready && o.glow ? 6 + 6 * pulse : 0;
    g.beginPath();
    g.roundRect(x, y, size, size, 7);
    g.fill();
    g.stroke();
    g.shadowBlur = 0;
    if (o.chain) {   // 付けられ物：外側に、鎖の輪の点線
      g.save();
      g.setLineDash([4, 3]);
      g.lineWidth = 2;
      g.strokeStyle = 'rgba(255, 200, 210, 0.8)';
      g.beginPath();
      g.roundRect(x - 3, y - 3, size + 6, size + 6, 9);
      g.stroke();
      g.restore();
    }
    g.font = `bold 17px ${B.ui.fontFamily}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = ready ? o.color : 'rgba(200, 200, 220, 0.5)';
    g.fillText(o.icon, x + size / 2, y + size / 2 + 1);
    if (o.wait > 0) {
      // クールタイム：残りの割合だけ、扇形に暗く
      const f = o.wait / Math.max(1, o.cooldown);
      g.save();
      g.beginPath();
      g.roundRect(x, y, size, size, 7);
      g.clip();
      g.fillStyle = 'rgba(0, 0, 0, 0.55)';
      g.beginPath();
      g.moveTo(x + size / 2, y + size / 2);
      g.arc(x + size / 2, y + size / 2, size * 0.75, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * f);
      g.closePath();
      g.fill();
      g.restore();
      g.font = `bold 14px ${B.ui.fontFamily}`;
      g.lineWidth = 3;
      g.strokeStyle = 'rgba(0, 0, 0, 0.9)';
      g.strokeText(String(o.wait), x + size / 2, y + size / 2 + 1);
      g.fillStyle = '#ffffff';
      g.fillText(String(o.wait), x + size / 2, y + size / 2 + 1);
    }
    // 封印（お尻お姉さんの、おしりでふういん♡）：紫のハートの錠と、残りのターン
    if (o.sealed) {
      g.save();
      g.beginPath();
      g.roundRect(x, y, size, size, 7);
      g.clip();
      g.fillStyle = 'rgba(42, 15, 74, 0.72)';
      g.fillRect(x, y, size, size);
      g.strokeStyle = 'rgba(119, 85, 255, 0.9)';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(x + 4, y + 4); g.lineTo(x + size - 4, y + size - 4);
      g.moveTo(x + size - 4, y + 4); g.lineTo(x + 4, y + size - 4);
      g.stroke();
      g.restore();
      g.font = `bold 15px ${B.ui.fontFamily}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = '#d9c2ff';
      g.fillText('🔒', x + size / 2, y + size / 2 - 4);
      g.font = `bold 10px ${B.ui.fontFamily}`;
      g.fillStyle = '#ffffff';
      g.fillText(String(o.sealed), x + size / 2, y + size - 8);
    }
    // 右下：キー / 個数
    if (o.corner) {
      g.font = `bold 9px ${B.ui.fontFamily}`;
      g.textAlign = 'right';
      g.textBaseline = 'bottom';
      g.lineWidth = 2.5;
      g.strokeStyle = 'rgba(0, 0, 0, 0.9)';
      g.strokeText(o.corner, x + size - 2, y + size - 1);
      g.fillStyle = '#ffe3f2';
      g.fillText(o.corner, x + size - 2, y + size - 1);
    }
    g.restore();
  }

  function hover() {
    const p = input.pointer;
    if (!p.overCanvas || isTitle()) return null;
    return slots.find((r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) ?? null;
  }

  function draw(g) {
    const hov = hover();
    slots.length = 0;
    bottom = 0;
    if (atBase()) return;
    const { size, gap } = SLOT;
    const ids = combat.skillSlotIds();
    ids.forEach((id, i) => {
      const s = RUN_SKILLS_BY_ID[id];
      const x = SLOT.x + i * (size + gap);
      const r = { kind: 'skill', id, x, y: SLOT.y, w: size, h: size, key: i + 1 };
      slots.push(r);
      const taken = Boolean(save.currentRun.skillTaken?.[id]);   // 補習で取り上げられている（封印と同じ見た目）
      const wait = taken ? 0 : combat.skillWait(id);
      const sealed = (combat.heroSealed?.() ?? 0) || (taken ? 1 : 0);
      drawSlot(g, x, SLOT.y, { icon: s.icon, color: s.color ?? '#ffe066', ready: !wait && !sealed, glow: true, wait, cooldown: combat.skillCooldown(id), corner: String(i + 1), hover: hov?.kind === 'skill' && hov.id === id, sealed });
    });
    // 必殺技・必殺魔法（2026-12-13：必殺ゲージ。T キー）：スキルの列の最後に、少し離して。枠の中が、下から満ちていく
    const fin = combat.finDef?.();
    if (fin && combat.finCfg?.().enabled) {
      const x = SLOT.x + ids.length * (size + gap) + (ids.length ? 6 : 0);
      const wait = combat.finWait();
      const sealed = combat.heroSealed?.() ?? 0;
      slots.push({ kind: 'finisher', x, y: SLOT.y, w: size, h: size });
      drawFinSlot(g, x, SLOT.y, { fin, k: combat.finGauge() / combat.finNeed(), ready: !wait && !sealed, hover: hov?.kind === 'finisher', sealed });
    }
    // 深呼吸（2026-12-09。勇者のウェブで覚える。N キー。ターンを使わない）：スキルの列の最後に。拘束中も押せる
    const finOn = Boolean(fin && combat.finCfg?.().enabled);
    if (combat.breathKnown?.()) {
      const n = ids.length + (finOn ? 1 : 0);
      const x = SLOT.x + n * (size + gap) + (n ? 6 : 0);
      const bound = Boolean(combat.bound);
      const wait = bound ? 0 : combat.breathWait();
      const used = bound && combat.bound.breathUsed;
      const sealed = bound ? 0 : (combat.heroSealed?.() ?? 0);
      const mode = combat.breathMode?.() ?? 'calm';
      const color = mode === 'scent' || mode === 'bound' ? '#ff9fd0' : mode === 'limit' ? '#d9b8ff' : '#bfe8ff';
      slots.push({ kind: 'breath', x, y: SLOT.y, w: size, h: size });
      drawSlot(g, x, SLOT.y, { icon: '〜', color, ready: !wait && !sealed && !used, glow: true, wait, cooldown: combat.breathCooldown(), corner: 'N', hover: hov?.kind === 'breath', sealed: sealed || (used ? 1 : 0) });
    }
    // アイテム（持っている消耗品）
    const iy = ids.length || finOn || combat.breathKnown?.() ? SLOT.y + size + 6 : SLOT.y;
    const items = ITEM_IDS.filter((id) => !ITEMS[id].passive && (save.persistent.consumables?.[id] ?? 0) > 0);
    items.forEach((id, i) => {
      const x = SLOT.x + i * (size + gap);
      slots.push({ kind: 'item', id, x, y: iy, w: size, h: size });
      const n = save.persistent.consumables[id];
      drawSlot(g, x, iy, { icon: ITEMS[id].icon ?? '◇', color: '#ffb3d9', ready: combat.eco.canUseItem(id), glow: false, wait: 0, corner: `×${n}`, hover: hov?.kind === 'item' && hov.id === id, sealed: combat.heroSealed?.({ items: true }) ?? 0 });
    });
    // レリック（カーソルを合わせると、効き目と呪いの代償。クリックでステータス画面）。同じ物はまとめて ×n、8 つで折り返す
    let ry = items.length ? iy + size + 6 : iy;
    // 付けられ物（デメリット装備。2026-12-02）：レリックとは別の段に、赤い鎖の枠で。角に「あと何階で外れるか」
    const gears = (save.currentRun.relics ?? []).filter((r) => r.forced && FORCED_GEAR[r.id]);
    if (gears.length) {
      g.save();
      g.font = `bold 11px ${B.ui.fontFamily}`;
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.fillStyle = '#ff4f6a';
      g.fillText('⛓ 付けられている（デメリット）', SLOT.x, ry + 6);
      g.restore();
      ry += 14;
      const need = B.forcedGear?.floorsToLoosen ?? 2;
      gears.forEach((r, i) => {
        const def = FORCED_GEAR[r.id];
        const x = SLOT.x + (i % 8) * (size + gap);
        const y = ry + Math.floor(i / 8) * (size + 6);
        const left = Math.max(0, need - ((save.currentRun.floor ?? 1) - (r.floor ?? 1)));
        slots.push({ kind: 'gear', id: r.id, gear: r, x, y, w: size, h: size });
        drawSlot(g, x, y, { icon: def.icon ?? '⛓', color: '#ff4f6a', ready: true, glow: true, wait: 0, corner: `${left}階`, hover: hov?.kind === 'gear' && hov.gear === r, chain: true });
      });
      ry += Math.ceil(gears.length / 8) * (size + 6);
    }
    const held = heldRelics({ relics: (save.currentRun.relics ?? []).filter((r) => !r.forced) }, B);
    const RELIC_ROWS = 2;
    const cap = 8 * RELIC_ROWS;
    const shown = held.length > cap ? held.slice(0, cap - 1) : held;
    if (held.length > cap) {
      const i = cap - 1;
      const x = SLOT.x + (i % 8) * (size + gap);
      const y = ry + Math.floor(i / 8) * (size + 6);
      slots.push({ kind: 'relicMore', id: 'more', x, y, w: size, h: size, rest: held.slice(cap - 1) });
      drawSlot(g, x, y, { icon: `+${held.length - (cap - 1)}`, color: '#d9a6ff', ready: true, glow: false, wait: 0, corner: '', hover: hov?.kind === 'relicMore' });
    }
    shown.forEach((h, i) => {
      const def = h.def;
      const x = SLOT.x + (i % 8) * (size + gap);
      const y = ry + Math.floor(i / 8) * (size + 6);
      slots.push({ kind: 'relic', id: h.id, x, y, w: size, h: size });
      drawSlot(g, x, y, { icon: def.icon ?? '◇', color: def.cursed ? '#ff4fa3' : '#d9a6ff', ready: true, glow: Boolean(def.cursed), wait: 0, corner: def.cursed ? '☠' : h.n > 1 ? `×${h.n}` : '', hover: hov?.kind === 'relic' && hov.id === h.id });
    });
    for (const r of slots) bottom = Math.max(bottom, r.y + r.h);
  }

  // カーソルを合わせたスキル・アイテムの説明（いちばん前に描く）
  function drawTooltip(g) {
    const r = hover();
    if (!r) return;
    let title;
    let sub;
    let desc;
    let color;
    if (r.kind === 'skill') {
      const s = RUN_SKILLS_BY_ID[r.id];
      const wait = combat.skillWait(r.id);
      const cd = combat.skillCooldown(r.id);
      const slv = combat.skillLevel(r.id);
      title = `${s.icon} ${s.name}${s.max > 1 ? `  Lv${slv}` : ''}`;
      color = s.color ?? '#ffe066';
      sub = wait ? `あと ${wait} ターンで使える（クールダウン ${cd} ターン）` : `クリックか ${r.key} キーで使う（クールダウン ${cd} ターン）`;
      desc = s.desc(B.runSkills.values, { ...B.runSkills.active, [r.id]: combat.skillA(r.id) });
      const left = combat.techUsesLeft?.(r.id);
      if (left != null) desc += `。あと ${left} 回使うと Lv${slv + 1}`;   // 武器技は、使うほどレベルが上がる
    } else if (r.kind === 'finisher') {
      const f = combat.finDef();
      const F = combat.finCfg();
      const wait = combat.finWait();
      const bonus = save.currentRun.finBonus ?? 0;
      title = `${f.icon} ${f.kind}「${f.name}」`;
      color = f.color;
      sub = wait ? `必殺ゲージ ${combat.finGauge()}／${combat.finNeed()}（あと ${wait} ターンで満タン）` : `満タン！ クリックか T キーで放つ${bonus > 0 ? `（威力 +${Math.round(bonus * 100)}%）` : ''}`;
      desc = `必殺ゲージは 1 ターンに 1 たまり、${combat.finNeed()} ターンで満タン。満タンなら、${F.range} マス以内の見えている子すべてに、攻撃力 ×${F.mul} の一撃。満タンのあいだは、そばの子に誘われることがある（乗るとゲージが空に、振り切ると次の一撃が強くなる）`;
      const n = combat.imprintCount?.() ?? 0;
      if (n > 0) desc += `。刷り込み ×${n}：構えると、我慢が削れる`;
    } else if (r.kind === 'breath') {
      const D = B.deepBreath ?? {};
      const mode = combat.breathMode?.() ?? 'calm';
      const why = combat.breathBlocked?.();
      title = '〜 深呼吸';
      color = mode === 'scent' || mode === 'bound' ? '#ff9fd0' : '#bfe8ff';
      sub = why ? why : `クリックか N キーで使う（ターンを使わない。クールダウン ${combat.breathCooldown()} ターン）`;
      desc = `我慢が最大値の ${Math.round((D.mpRate ?? 0.15) * 100)}% 戻る。限界のあいだは、息が整わず何も戻らない。甘い香りの中や、拘束されているときに吸うと、香りを吸いこんでしまう（逆効果）`;
      if (mode === 'scent') desc += '。【いま】まわりが甘い香りでいっぱい……';
      else if (mode === 'bound') desc += '。【いま】あの子が、すぐそばに……';
      else if (mode === 'limit') desc += '。【いま】限界……';
    } else if (r.kind === 'relicMore') {
      title = `✦ ほかのレリック（${r.rest.length} 種類）`;
      color = '#d9a6ff';
      sub = 'すべては、ステータス画面で見られる';
      desc = r.rest.map((h) => `${h.def.icon} ${h.def.name}${h.n > 1 ? ` ×${h.n}` : ''}${h.def.cursed ? '（呪い）' : ''}`).join('・');
    } else if (r.kind === 'gear') {
      // 付けられ物（2026-12-02）：誰に付けられたか・どうすれば外れるか
      const def = FORCED_GEAR[r.id];
      const by = combat.exp?.units?.find((u) => u.id === r.gear.by && u.hp > 0);
      const name = by?.name ?? ENEMIES_BY_ID[r.gear.sp]?.name ?? '女の子';
      const need = B.forcedGear?.floorsToLoosen ?? 2;
      const left = Math.max(0, need - ((save.currentRun.floor ?? 1) - (r.gear.floor ?? 1)));
      title = `⛓ ${def.name}（付けられ物）`;
      color = '#ff4f6a';
      sub = `${name}に付けられた${by ? '（この階にいる）' : ''}`;
      desc = `【代償】${def.cost}。外し方：${name}を倒す／あと ${left} 階進むと、ゆるんで外れる（拠点に戻っても外れる）`;
    } else if (r.kind === 'relic') {
      const def = relicDef(r.id, B);
      const n = (save.currentRun.relics ?? []).filter((x) => x.id === r.id).length;
      title = `${def.icon ?? '◇'} ${def.name}${n > 1 ? ` ×${n}` : ''}${def.cursed ? '（呪い）' : ''}`;
      color = def.cursed ? '#ff4fa3' : '#d9a6ff';
      sub = def.cursed ? 'レリック・呪い（外せない）' : `レリック（拠点に戻ると、雪辱ポイントに換わる）`;
      desc = def.cursed ? `効き目：${def.desc}。【代償】${def.cost}` : `効き目：${def.desc}`;
    } else {
      const it = ITEMS[r.id];
      title = `${it.icon ?? '◇'} ${it.name}　×${save.persistent.consumables?.[r.id] ?? 0}`;
      color = '#ffb3d9';
      sub = combat.eco.canUseItem(r.id) ? 'クリックで使う（1 ターン）' : '今は使えない';
      desc = it.desc;
    }
    const MAXW = 300;
    g.save();
    g.font = `12px ${B.ui.fontFamily}`;
    const lines = [];
    let cur = '';
    for (const ch of String(desc)) {
      if (g.measureText(cur + ch).width > MAXW && cur) { lines.push(cur); cur = ''; }
      cur += ch;
    }
    if (cur) lines.push(cur);
    let w = 0;
    for (const l of lines) w = Math.max(w, g.measureText(l).width);
    w = Math.max(w, g.measureText(sub).width);
    g.font = `bold 14px ${B.ui.fontFamily}`;
    w = Math.max(w, g.measureText(title).width) + 20;
    const h = 46 + lines.length * 17;
    const x = Math.min(B.render.logicalWidth - 8 - w, r.x);
    const y = r.y + r.h + 6;
    g.fillStyle = 'rgba(24, 8, 26, 0.95)';
    g.strokeStyle = color;
    g.lineWidth = 1.5;
    g.beginPath();
    g.roundRect(x, y, w, h, 8);
    g.fill();
    g.stroke();
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillStyle = color;
    g.fillText(title, x + 10, y + 14);
    g.font = `12px ${B.ui.fontFamily}`;
    g.fillStyle = '#ffd6ec';
    g.fillText(sub, x + 10, y + 32);
    g.fillStyle = '#ffffff';
    lines.forEach((l, i) => g.fillText(l, x + 10, y + 50 + i * 17));
    g.restore();
  }

  /** その位置の枠（無ければ null） */
  function slotAt(x, y) {
    return slots.find((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) ?? null;
  }

  return {
    draw,
    drawTooltip,
    slotAt,
    get bottom() { return bottom; }
  };
}
